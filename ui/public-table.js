import {readTableKit} from './table-cosmetics.js?v=202612020300';
// Public rooms use the same local identity as the ranked/casual queue.
function guestId() {
  const key = 'academy.rank.guest.v1';
  let id = localStorage.getItem(key);
  if (!/^[a-f0-9]{64}$/.test(id || '')) {
    id = Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2, '0')).join('');
    localStorage.setItem(key, id);
  }
  return id;
}

export function mountPublicTable(root, {intent, code = '', roomTitle = '', decks = [], activeDeckId, chooser, openOpening, createBoard, onExit}) {
  const creating = intent === 'create';
  const view = document.createElement('div');
  view.className = 'pt-view';
  view.innerHTML = `<section class="pt-panel">
    <header class="pt-head"><div><small class="pt-kicker">대전방</small><h1></h1></div><span class="pt-stamp"></span></header>
    <form class="pt-form"><label class="pt-title-field">방 제목<input name="title" maxlength="32" placeholder="예: 스타터 덱 한 판" autocomplete="off"></label>
      <label class="pt-pw-field">비밀번호 <em>(선택 · 비워두면 누구나 입장)</em><input name="pw" maxlength="12" placeholder="4자 이상" autocomplete="off"></label>
      <label>플레이어 이름<input name="player" maxlength="18" placeholder="게스트" autocomplete="off"></label>
      <div class="pt-deck-field"><span class="pt-lbl">대전 덱</span><select name="deck" hidden></select><button type="button" class="pt-deckbtn" aria-label="대전 덱 선택"></button></div><button class="pt-primary" type="submit"></button></form>
    <div class="pt-wait" hidden><div class="pt-invite"><span>친구에게 알려줄 방 코드</span><b class="pt-code"></b><button type="button" class="pt-copy">코드 복사</button></div><div class="pt-seats"></div><button class="pt-primary" type="button"></button></div>
    <footer><p class="pt-status" role="status" aria-atomic="true"></p><button class="pt-exit" type="button">로비로 돌아가기</button></footer>
    <div class="pt-confirm" hidden><span>지금 나가면 이 대전에 다시 들어올 수 없어.</span><button type="button">계속 플레이</button><button type="button">나가기</button></div>
  </section><div class="pt-board"></div>`;
  root.replaceChildren(view);
  const $ = s => view.querySelector(s);
  const form = $('.pt-form'), pw = form.elements.pw, title = form.elements.title, player = form.elements.player, deck = form.elements.deck;
  const head = $('h1'), stamp = $('.pt-stamp'), submit = $('[type=submit]'), wait = $('.pt-wait'), control = $('.pt-wait > button.pt-primary');
  const status = $('.pt-status'), exit = $('.pt-exit'), confirm = $('.pt-confirm'), mount = $('.pt-board');
  const seats = [0, 1].map(i => {
    const seat = document.createElement('div');
    seat.className = 'pt-seat';
    seat.innerHTML = '<small></small><strong></strong><span></span>';
    const av = document.createElement('img'); av.alt = ''; av.className = 'pt-av'; av.src = i === 0 ? 'img/ico/deck.png' : 'img/ico/learn.png'; seat.prepend(av);
    seat.children[1].textContent = i === 0 ? '방장' : '참가자';
    $('.pt-seats').append(seat);
    if (i === 0) { const vs = document.createElement('div'); vs.className = 'pt-vs'; vs.textContent = 'VS'; $('.pt-seats').append(vs); }
    return seat;
  });
  let stage = 'form', ws = null, room = null, pending = false, board = null, ack = null, lastOpening = null, timer;
  const isPlaying = () => stage === 'opening' || stage === 'game';
  const settle = () => { const done = ack; ack = null; done?.(); };
  head.textContent = creating ? '방 만들기' : (roomTitle || '방 입장');
  stamp.textContent = creating ? '2인 대전방' : `방 코드 ${code}`;
  $('.pt-title-field').hidden = !creating;
  pw.placeholder = creating ? '4자 이상 · 비워두면 공개방' : '비밀번호가 걸린 방일 때만';
  title.value = creating ? roomTitle : '';
  try { player.value = localStorage.getItem('academy.rank.name') || ''; } catch {}
  decks.forEach((d, i) => deck.add(new Option(d.name, String(i))));
  if (decks.length) deck.selectedIndex = Math.max(0, decks.findIndex(d => d.id === activeDeckId));
  const deckBtn = $('.pt-deckbtn');
  function paintDeck() {
    const d = decks[deck.selectedIndex], inf = d && chooser?.info?.(d.id);
    if (!d) { deckBtn.textContent = '사용할 수 있는 덱이 없어'; return; }
    deckBtn.innerHTML = (inf?.img ? '<img alt="" src="' + inf.img.replace(/"/g, '&quot;') + '">' : '') + '<span class="pt-dk-txt"><small>내 덱 보관함</small><b></b><em>' + (inf?.no ? inf.no + ' · ' : '') + '덱 변경</em></span>';
    deckBtn.querySelector('b').textContent = d.name;
  }
  deckBtn.onclick = () => {
    if (deck.disabled || !chooser?.pick) return;
    chooser.pick(decks[deck.selectedIndex]?.id, id => { const i = decks.findIndex(x => x.id === id); if (i >= 0) { deck.selectedIndex = i; paintDeck(); } });
  };
  paintDeck();
  submit.textContent = creating ? '방 만들기' : '입장하기';

  function showForm(message) {
    stage = 'form';
    form.hidden = false;
    wait.hidden = true;
    title.disabled = player.disabled = deck.disabled = pw.disabled = false;
    submit.disabled = !decks.length || (!creating && !code);
    status.textContent = message || (!decks.length ? '사용할 수 있는 덱이 없어.' : !creating && !code ? '방 코드가 없어. 로비에서 다시 선택해.' : '친선전 결과는 랭킹에 반영되지 않아.');
    exit.textContent = '로비로 돌아가기';
  }
  function renderRoom(message) {
    stage = 'waiting';
    const [host, guest] = room.players;
    form.hidden = true; wait.hidden = false;
    head.textContent = (room.locked ? '🔒 ' : '') + room.title;
    stamp.textContent = '대기실';
    $('.pt-kicker').textContent = `방 번호 ${room.code}`;
    $('.pt-code').textContent = room.code;
    seats.forEach((seat, i) => {
      const p = room.players[i];
      seat.dataset.empty = String(!p);
      seat.dataset.ready = String(i === 1 && !!p?.ready);
      seat.children[1].textContent = (i === 0 ? '방장' : '참가자') + (i === room.you ? ' · 나' : '');
      seat.children[2].textContent = p ? p.name : '빈자리';
      seat.children[3].textContent = !p ? '친구를 기다리는 중…' : i === 0 ? '방장 · 시작 대기' : p.ready ? '준비 완료!' : '준비 전';
    });
    const mine = room.you === 0;
    control.textContent = mine ? '게임 시작' : guest?.ready ? '준비 취소' : '준비하기';
    control.disabled = pending || !host || !guest || (mine && !guest.ready);
    exit.textContent = '방 나가기 (로비로)';
    status.textContent = message || (!guest ? '다른 플레이어를 기다리고 있어.' : guest.ready ? mine ? '참가자가 준비됐어. 대전을 시작할 수 있어.' : '방장이 대전을 시작하면 선후공을 정해.' : mine ? '참가자가 준비하면 시작할 수 있어.' : '준비되면 준비하기를 눌러.');
  }
  function send(msg) {
    if (ws?.readyState !== WebSocket.OPEN) return false;
    try { ws.send(JSON.stringify(msg)); return true; } catch { return false; }
  }
  function disconnect() {
    clearTimeout(timer);
    const old = ws; ws = null;
    if (old) { old.onopen = old.onmessage = old.onclose = old.onerror = null; old.close(); }
    settle();
  }
  function end(label, message) {
    disconnect(); stage = 'end';
    form.hidden = wait.hidden = confirm.hidden = true;
    head.textContent = label; status.textContent = message; exit.textContent = '로비로 돌아가기';
    board?.destroy(); board = null; mount.replaceChildren();
    if (!room) stamp.textContent = '친선전';
  }
  function lost() {
    if (stage === 'connecting') { disconnect(); showForm('서버에 연결하지 못했어. 연결을 확인하고 다시 시도해.'); }
    else end('연결 종료', '서버와의 연결이 끊겼어. 로비로 돌아가 다시 참가해.');
  }
  function destroy() {
    if (stage === 'closed') return;
    if (stage === 'waiting') send({t:'pubLeave'});
    stage = 'closed'; disconnect(); board?.destroy(); board = null; view.remove();
  }
  function leave() { if (stage !== 'closed') { destroy(); onExit?.(); } }
  $('.pt-copy').onclick = async e => { try { await navigator.clipboard.writeText(room.code); e.target.textContent = '복사됨!'; setTimeout(() => e.target.textContent = '코드 복사', 1500); } catch { e.target.textContent = room.code; } };
  exit.onclick = () => {
    if (!isPlaying()) return leave();
    confirm.hidden = false; confirm.querySelector('button').focus();
  };
  confirm.children[1].onclick = () => { confirm.hidden = true; exit.focus(); };
  confirm.children[2].onclick = leave;
  control.onclick = () => {
    if (stage !== 'waiting' || pending || !room.players[1]) return;
    const host = room.you === 0, ready = room.players[1].ready === true;
    if (host && !ready) return;
    pending = true;
    if (!send(host ? {t:'pubStart'} : {t:'pubReady', ready:!ready})) return lost();
    renderRoom('서버 응답을 기다리는 중…');
  };
  function act(action) {
    if (stage !== 'game' || ack) return Promise.resolve();
    return new Promise(resolve => { ack = resolve; if (!send({t:'act', action})) lost(); });
  }
  function drawOpening(sock, msg) {
    openOpening(mount, {...msg, view:{...msg.view, coach:false}}, action => {
      if (ws === sock && stage === 'opening' && !send({t:'opening', action})) lost();
    });
  }
  async function receive(sock, msg) {
    switch (msg.t) {
      case 'pubRoom':
        if (stage !== 'connecting' && stage !== 'waiting') return;
        clearTimeout(timer); room = msg; pending = false; renderRoom(); break;
      case 'pubLeft': end('방이 종료됐어', msg.message || '로비에서 다른 방을 선택해.'); break;
      case 'opening':
        stage = 'opening'; pending = false; lastOpening = msg;
        wait.hidden = form.hidden = true; exit.textContent = '대전 나가기';
        status.textContent = '가위바위보로 선후공을 정해.';
        drawOpening(sock, msg); break;
      case 'state':
        stage = 'game'; lastOpening = null; wait.hidden = form.hidden = true; exit.textContent = '대전 나가기';
        status.textContent = msg.names.join(' vs ') + ' · 친선 대전';
        if (!board) { mount.replaceChildren(); board = createBoard(mount, msg, act); }
        await board.update(msg.state, msg.events || []);
        if (ws === sock) settle(); break;
      case 'rankEnd':
        end(msg.winner == null ? '대전 종료' : msg.winner === msg.you ? '승리' : '패배', [msg.reason, '친선전 · 전적 미반영'].filter(Boolean).join(' · ')); break;
      case 'error': {
        const message = msg.message || '요청을 처리하지 못했어.';
        settle(); pending = false;
        if (stage === 'connecting') { disconnect(); showForm(message); }
        else if (stage === 'waiting') renderRoom(message);
        else { status.textContent = message; if (lastOpening) drawOpening(sock, lastOpening); }
        break;
      }
    }
  }
  form.onsubmit = e => {
    e.preventDefault();
    const selected = decks[deck.selectedIndex];
    if (stage !== 'form' || !selected || (!creating && !code)) return;
    const name = player.value.trim() || '게스트', deckData = {leader:selected.leader, cards:selected.cards};
    const pwv = pw.value.trim();
    if (creating && pwv && pwv.length < 4) { status.textContent = '비밀번호는 4자 이상으로 하거나, 비워 두세요.'; pw.focus(); return; }
    const command = creating ? {t:'pubCreate', title:title.value.trim() || `${name}의 방`, pw:pwv} : {t:'pubJoin', code, pw:pwv};
    let sock;
    try {
      command.guest = guestId(); localStorage.setItem('academy.rank.name', name);
      sock = ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host);
    } catch { showForm('연결을 시작하지 못했어. 브라우저 저장 공간과 서버 주소를 확인해.'); return; }
    stage = 'connecting'; title.disabled = player.disabled = deck.disabled = pw.disabled = submit.disabled = true;
    status.textContent = creating ? '방을 만드는 중…' : '방에 들어가는 중…';
    timer = setTimeout(() => { if (ws === sock && stage === 'connecting') lost(); }, 15000);
    sock.onopen = () => { if (ws === sock && !send({...command, name, kit:readTableKit(), deck:deckData})) lost(); };
    // Preserve arrival order even while board animations are running; never revive a destroyed route.
    let chain = Promise.resolve();
    sock.onmessage = e => { chain = chain.then(() => { if (ws === sock) return receive(sock, JSON.parse(e.data)); }).catch(() => {
      if (ws === sock) end('대전 종료', '대전 화면을 불러오지 못했어. 로비에서 다시 참가해.');
    }); };
    sock.onclose = () => { chain.then(() => { if (ws === sock) lost(); }); };
    sock.onerror = () => {}; // Browser dispatches close after a transport error.
  };
  showForm();
  return {destroy};
}
