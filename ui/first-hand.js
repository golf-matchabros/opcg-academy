import { startFirstHand } from './first-hand-model.js';

const DON = 'ui/art/turn-don.png';
const steps = ['play', 'refresh', 'attach', 'defend', 'done'];
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
const repeat = (n, fn) => Array.from({length:n}, (_, i) => fn(i)).join('');
const button = (action, label, cls = 'fh-action') => `<button type="button" class="${cls}" data-fh-action="${action}">${label}</button>`;
const zone = (title, content, cls = '') => `<div class="fh-zone ${cls}"><span class="fh-label">${title}</span>${content}</div>`;

export function mountFirstHand(main, db) {
  let lesson = startFirstHand(db), quiet = false;
  const root = document.createElement('section');
  root.className = 'first-hand';
  main.replaceChildren(root);

  function draw(focus = false) {
    const v = lesson.view, { phase } = v;
    const battle = phase === 'defend' || phase === 'done';
    const card = no => db.cards.get(no) || {};
    const sanji = card(v.sanjiNo), leader = card(v.leaderNo), counter = card(v.counterNo);
    const illustration = no => `<img class="fh-face" src="img/m/${encodeURIComponent(no)}.webp" alt="${esc(card(no).name || no)}" draggable="false">`;
    const piece = (no, caption, cls = '') => `<figure class="fh-piece ${cls}"><span class="fh-card">${illustration(no)}</span><figcaption>${caption}</figcaption></figure>`;
    const don = rest => `<span class="fh-don${rest ? ' fh-rested' : ''}"><img src="${DON}" alt="" draggable="false"></span>`;
    const life = `<div class="fh-life" aria-hidden="true">${repeat(v.life, () => '<i></i>')}</div>`;
    const instructions = {
      play: ['손패의 상디를 내 보자', `후공 첫 턴이야. 두웅!!은 카드를 내는 데 쓰는 자원이야. 상디 왼쪽 위의 ${esc(sanji.cost)}가 필요한 장수야.`],
      refresh: ['상디가 필드에 등장했어', '코스트로 쓴 두웅!!은 누워 있어. 상대 턴을 건너뛰고 다음 내 턴을 보자.'],
      attach: ['다음 내 턴, 두웅!!이 다시 섰어', '두웅!! 2장이 더 들어왔어. 세워진 1장을 루피에게 붙이면 내 턴 동안 파워가 1000 올라가.'],
      defend: ['5000 공격을 어떻게 받을까?', '공격과 방어가 같으면 공격이 통해. 손패를 쓸지, 라이프를 받을지 선택해.'],
      done: v.branch === 'counter' ? ['카운터로 라이프를 지켰어', `${esc(counter.name)} 카드를 트래시로 보냈어. 이번 배틀은 방어 ${esc(Number(leader.power) + Number(counter.counter))}이 공격 5000보다 높아서 막았어.`] : ['라이프 1장을 손패로 받았어', '카운터 카드는 아꼈고, 대신 남은 라이프가 1장 줄었어.']
    };
    let mat, controls = '', result = '';
    if (!battle) {
      const hand = phase === 'play' ? button('play', `${illustration(v.sanjiNo)}<b>상디 내기</b>`, 'fh-play-card') : '<span class="fh-empty">상디는 필드에</span>';
      const field = phase === 'play' ? '<span class="fh-outline" aria-hidden="true"></span>' : piece(v.sanjiNo, `${esc(sanji.name)} · ${esc(sanji.power)}`);
      const dons = `<div class="fh-dons" aria-label="액티브 ${v.active}장, 레스트 ${v.rested}장">${repeat(v.active, () => don(false))}${repeat(v.rested, () => don(true))}</div><span class="fh-note">${v.active ? `세로 ${v.active}장` : ''}${v.active && v.rested ? ' · ' : ''}${v.rested ? `가로 ${v.rested}장` : ''}</span>`;
      mat = `<div class="fh-row">${zone('내 리더', piece(v.leaderNo, `파워 ${esc(v.power)}`))}${zone('캐릭터 필드', field)}</div><div class="fh-row fh-lower">${zone('코스트 영역', dons)}${zone('내 손패', hand)}</div>`;
      if (phase === 'refresh') controls = button('refresh','내 턴 끝내고 다음 내 턴 보기');
      if (phase === 'attach') controls = button('attach','루피에게 두웅!! 1장 붙이기');
    } else {
      if (phase === 'defend') result = `<div class="fh-recap"><span class="fh-pair" aria-hidden="true"><img src="${DON}" alt="">${illustration(v.leaderNo)}</span><span><small>앞 장면 · 내 턴 결과</small><b>루피 + 두웅!! ${v.attached}장 = 파워 ${v.power}</b></span></div>`;
      const delta = Number(counter.counter);
      const choices = phase === 'defend' ? button('counter',`손패 1장으로 카운터 +${esc(delta)}`, 'fh-choice') + button('take','라이프 1장 잃고 손패로 받기','fh-choice') : '';
      const counterUsed = phase === 'done' && v.branch === 'counter';
      const received = phase === 'done' && v.branch === 'take' ? '<span class="fh-received">라이프에서 온 카드 1장</span>' : '';
      mat = `<div class="fh-row fh-duel">${zone('상대 리더', piece(v.opponentNo, '공격 5000', 'fh-attacker'))}<span class="fh-arrow" aria-hidden="true">→</span>${zone('내 리더', piece(v.leaderNo, `기본 파워 ${esc(leader.power)}`))}</div><div class="fh-row fh-lower">${zone(counterUsed ? '트래시' : '내 손패', piece(v.counterNo, `카운터 +${esc(delta)}`) + received)}${zone('내 라이프', `${life}<strong>${v.life}장</strong>`)}</div>`;
      controls = choices || `<a class="fh-action" href="#/play">다음: AI와 연습 대전</a>`;
    }
    const [title, hint] = instructions[phase];
    const step = Math.min(4, steps.indexOf(phase) + 1);
    root.dataset.phase = phase;
    root.innerHTML = `<div class="fh-topline"><span>카드 연습실 <i>/</i> 첫 패 체험</span><b>${phase === 'done' ? '완료' : `${step} / 4`}</b></div>
      <div class="fh-layout"><div class="fh-guide"><div class="fh-kicker">${battle ? '별도 연습 · 상대 턴에 방어하기' : '내 턴 · 상디 등장부터 두웅!! 부착까지'}</div><h1 tabindex="-1">${title}</h1>${!quiet || phase === 'done' ? `<p class="fh-hint">${hint}</p>` : ''}${result}<div class="fh-controls">${controls}</div></div>
      <div class="fh-mat" role="group" aria-label="${battle ? '방어 연습' : '내 턴 연습'} 플레이 매트">${mat}</div></div>
      <div class="fh-footer">${phase === 'done' ? button('replay','힌트 없이 다시 하기','fh-link') : ''}<a href="#/primer">전체 규칙 42장면 보기</a></div>`;
    if (focus) root.querySelector('h1').focus({preventScroll:true});
  }
  function click(event) {
    const el = event.target.closest('[data-fh-action]');
    if (!el || !root.contains(el)) return;
    const action = el.dataset.fhAction, before = lesson.view.phase;
    if (action === 'replay' && before === 'done') { quiet = true; lesson = startFirstHand(db); }
    else {
      lesson.act(action);
      if (before === lesson.view.phase) return;
      if (before === 'defend' && lesson.view.phase === 'done' && lesson.view.branch === action) {
        try { localStorage.setItem('academy-first-hand-done','1'); } catch { /* Private or unavailable storage. */ }
      }
    }
    draw(true);
  }
  root.addEventListener('click', click);
  draw();
  return () => { root.removeEventListener('click', click); root.remove(); };
}
