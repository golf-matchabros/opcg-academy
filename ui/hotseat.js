// 같은 기기 2인 대전: 한 화면을 번갈아 보며 사람끼리 겨룬다. 서버가 필요 없다.
import * as E from '../engine/core.js?v=202612012300';
import { Board, LocalMatch } from './board.js?v=202612012300';
import { validateDeck } from '../engine/rules.js?v=202612012300';
import { recordGame } from './progress.js?v=202612012300';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const decider = G => G.winner !== null ? null : G.pending ? G.pending.p : G.active;

export function mountHotseat(main, db, { deckOptions, getDeck, defaultDeckId, showCard }) {
  const names = JSON.parse(localStorage.getItem('hotseat-names') || '["플레이어 1","플레이어 2"]');
  main.innerHTML = `<section class="hs-setup"><header class="hs-head"><small>VERSUS · 같은 기기</small><h1>사람과 대결하기</h1><p>옆 사람과 한 기기로 번갈아 플레이하거나, 멀리 있는 친구에게 방 코드를 보내 대결해.</p></header>
    <div class="hs-ways"><a href="#/room" class="hs-way"><b>친구 초대 (온라인)</b><span>방 코드를 만들어 친구에게 보내면 인터넷으로 1:1 대결. 서버 없이 바로 연결돼.</span></a><a href="#/online" class="hs-way"><b>빠른 매칭 · 랭크</b><span>대전 서버가 켜져 있을 때 모르는 상대와 매칭돼.</span></a></div>
    <form class="hs-form"><h2>한 기기로 2인 대전</h2>
      <div class="hs-players">${[0, 1].map(p => `<fieldset><legend>${p + 1}P</legend><label>이름 <input name="n${p}" value="${esc(names[p])}" maxlength="12"></label><label>덱 <select name="d${p}">${deckOptions(defaultDeckId(p))}</select></label></fieldset>`).join('')}</div>
      <label class="hs-opt"><input type="checkbox" name="hide" ${localStorage.getItem('hotseat-hide') === '0' ? '' : 'checked'}> 차례가 바뀔 때 화면 가리기 <small>(서로의 패를 숨겨. 같이 배우는 중이라면 꺼도 좋아)</small></label>
      <p class="hs-err" role="alert"></p><button type="submit" class="hs-start">대결 시작 →</button></form></section><div id="bd"></div>`;
  const form = main.querySelector('.hs-form');
  let board, match, cover;
  const cleanup = () => { match?.stop(); board?.destroy(); cover?.remove(); match = board = cover = null; };
  form.onsubmit = e => {
    e.preventDefault();
    const fd = new FormData(form);
    const nm = [0, 1].map(p => (fd.get('n' + p) || '').toString().trim() || `플레이어 ${p + 1}`);
    const decks = [0, 1].map(p => getDeck(fd.get('d' + p)));
    const bad = decks.map(d => d ? validateDeck(db, db.reg, d) : '덱을 골라 줘').find(Boolean);
    if (bad) { form.querySelector('.hs-err').textContent = bad; return; }
    const hide = !!fd.get('hide');
    localStorage.setItem('hotseat-names', JSON.stringify(nm)); localStorage.setItem('hotseat-hide', hide ? '1' : '0');
    start(nm, decks, hide);
  };
  function showCover(p, G, then) {
    cover?.remove();
    cover = document.createElement('div'); cover.className = 'hs-cover'; cover.setAttribute('role', 'dialog'); cover.setAttribute('aria-modal', 'true');
    const why = G.pending?.type === 'block' ? '상대가 어택했어. 막을지 정해 줘.' : G.pending?.type === 'counter' ? '카운터를 쓸지 정해 줘.' : G.pending?.type === 'mulligan' ? '첫 패를 확인하고 다시 뽑을지 정해 줘.' : G.pending?.type === 'trigger' ? '라이프에서 나온 카드의 트리거를 쓸지 정해 줘.' : G.pending ? '효과 처리를 골라 줘.' : '네 턴이야.';
    cover.innerHTML = `<div class="hs-cover-box"><small>기기를 넘겨 줘</small><h2>${esc(G.players[p].name)} 차례</h2><p>${esc(why)}</p><button type="button" class="hs-ready">준비됐어, 화면 보기</button></div>`;
    document.body.append(cover);
    const b = cover.querySelector('.hs-ready'); b.focus();
    b.onclick = () => { cover.remove(); cover = null; then?.(); };
  }
  function start(nm, decks, hide) {
    cleanup();
    main.querySelector('.hs-setup').hidden = true;
    const first = Math.random() < 0.5 ? 0 : 1;
    const G = E.createGame({ decks, names: nm, first, ai: [false, false], sandbox: false }, db);
    const note = document.createElement('div'); note.className = 'hs-note'; note.setAttribute('role', 'status');
    note.innerHTML = `동전 던지기 결과 <b>${esc(nm[first])}</b> 선공 · <a href="#/hotseat">설정으로</a>`;
    main.querySelector('#bd').before(note);
    let seat = decider(G) ?? first;
    board = new Board(main.querySelector('#bd'), db, { me: seat, mode: 'hotseat', onCardInfo: no => showCard(no), onRestart: () => start(nm, decks, hide),
      onGameOver: (g) => recordGame({ kind: 'hotseat', winner: g.winner }), nextStep: { href: '#/learn', label: '배우기 로드맵' } });
    match = new LocalMatch(board, db, G, { onEvents: () => {
      const d = decider(G);
      if (d === null || d === seat) return;
      seat = d; board.o.me = d;
      if (hide) showCover(d, G);
    } });
    if (hide) showCover(seat, G, () => match.start()); else match.start();
  }
  return { cleanup };
}
