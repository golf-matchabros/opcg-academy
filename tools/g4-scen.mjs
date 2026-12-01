// g4 확장 효과 개별 장면 확인: node tools/g4-scen.mjs
import fs from 'node:fs';
import * as E from '../engine/core.js';
const root = new URL('..', import.meta.url);
const cards = JSON.parse(fs.readFileSync(new URL('data/cards.json', root)));
const effects = JSON.parse(fs.readFileSync(new URL('data/effects.json', root)));
Object.assign(effects, JSON.parse(fs.readFileSync(new URL('tools/fixes/g4.json', root))));
const db = { cards: new Map(cards.map(c => [c.no, c])), effects, list: cards };
const V3 = 'ST01-005', V2 = 'ST01-004';
let fails = 0;
const check = (name, ok, info = '') => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (info ? ' · ' + info : '')); };
function scen(me, op, active = 0) {
  const G = E.createScenario({ players: [{ leader: 'ST01-001', deck: Array(10).fill(V3), life: 4, donActive: 10, ...me }, { leader: 'ST02-001', deck: Array(10).fill(V3), life: 4, donActive: 3, donDeck: 5, ...op }], active, turn: 3, ai: [false, false], sandbox: false }, db);
  return G;
}
const uid = (G, no, p = 0) => Object.values(G.cards).find(x => x.no === no && x.owner === p && ['hand', 'chars', 'leader', 'stage'].includes(x.zone))?.uid;
const finish = (G, picker = {}) => { for (let k = 0; k < 40 && G.pending; k++) { const p = G.pending; const a = picker[p.type]?.(p) ?? E.aiRespond(G, db, p.p); E.apply(G, db, p.p, a); } };

// 1) 코스트 선언 적중 (OP11-081: 상대 덱 위 코스트 3, 선언 3 → 원래 코스트 8 이하 KO)
{ const G = scen({ hand: ['OP11-081'] }, { chars: [{ no: V3 }], deck: Array(10).fill(V3) });
  E.apply(G, db, 0, { type: 'play', uid: uid(G, 'OP11-081') });
  finish(G, { option: p => ({ type: 'option', index: 3 }) });
  check('OP11-081 선언 적중 시 KO', G.players[1].chars.length === 0); }
{ const G = scen({ hand: ['OP11-081'] }, { chars: [{ no: V3 }], deck: Array(10).fill(V3) });
  E.apply(G, db, 0, { type: 'play', uid: uid(G, 'OP11-081') });
  finish(G, { option: p => ({ type: 'option', index: 5 }) });
  check('OP11-081 빗나가면 KO 없음', G.players[1].chars.length === 1); }
// 2) 상대가 트래시 이벤트 3장을 덱 아래로 (OP11-091)
{ const G = scen({ hand: ['OP11-091'] }, { trash: ['ST01-014', 'ST01-015', 'ST01-016', V3] });
  E.apply(G, db, 0, { type: 'play', uid: uid(G, 'OP11-091') }); finish(G);
  check('OP11-091 상대 트래시 이벤트 3장 → 덱 아래', G.players[1].trash.length === 1 && G.players[1].deck.length === 13); }
// 3) 레일리에게 두웅!! 2장 부여 → 블로커 발동 불가 (OP12-016)
{ const G = scen({ leader: 'OP12-001', hand: ['OP12-016'] }, { chars: [{ no: 'ST01-006' }] });
  E.apply(G, db, 0, { type: 'play', uid: uid(G, 'OP12-016') }); finish(G);
  const L = G.players[0].leader;
  check('OP12-016 레일리 두웅!! 2장 부여', G.cards[L].don === 2, 'don=' + G.cards[L].don);
  check('OP12-016 블로커 봉쇄 부여', E.hasKw(G, db, L, 'blockerDisabled')); }
// 4) 상대 캐릭터 또는 두웅!! 합계 2장 레스트 (OP12-037)
{ const G = scen({ hand: ['OP12-037'] }, { chars: [{ no: V3 }], donActive: 3 });
  E.apply(G, db, 0, { type: 'play', uid: uid(G, 'OP12-037') });
  finish(G, { option: p => ({ type: 'option', index: 1 }) });
  const c = G.cards[G.players[1].chars[0]];
  check('OP12-037 캐릭터 1 + 두웅!! 1 레스트', c.rested && G.players[1].donRested === 1, `donRested=${G.players[1].donRested}`); }
// 5) 3장 뽑고 2장 덱 위/아래 (OP11-054)
{ const G = scen({ leader: 'OP11-041', hand: ['OP11-054', V2] }, {});
  const hand0 = G.players[0].hand.length;
  E.apply(G, db, 0, { type: 'play', uid: uid(G, 'OP11-054') }); finish(G);
  check('OP11-054 3장 뽑고 2장 되돌림', G.players[0].hand.length === hand0 - 1 + 3 - 2, `hand=${G.players[0].hand.length}`); }
// 6) 덱 위 공개 후 등장 + 속공 (OP12-058)
{ const G = scen({ leader: 'OP02-001', hand: ['OP12-058'], deck: ['OP02-004', V3, V3] }, {});
  E.apply(G, db, 0, { type: 'play', uid: uid(G, 'OP12-058') }); finish(G, { option: p => ({ type: 'option', index: 1 }) });
  const u = G.players[0].chars.find(x => G.cards[x].no === 'OP02-004');
  check('OP12-058 공개한 흰 수염 캐릭터 등장', !!u);
  check('OP12-058 속공 부여', u && E.hasKw(G, db, u, 'rush')); }
// 7) 상대 코스트 4 이하 등장 (OP13-119: 바운스한 경우)
{ const G = scen({ hand: ['OP13-119'] }, { chars: [{ no: V3 }], hand: ['ST02-004'] });
  E.apply(G, db, 0, { type: 'play', uid: uid(G, 'OP13-119') }); finish(G);
  check('OP13-119 바운스 후 상대가 패에서 등장', G.players[1].chars.length === 1, 'oppChars=' + G.players[1].chars.map(u => G.cards[u].no)); }
// 8) 상대 효과로 KO 당했을 때 (OP11-035, OP11-051) — 사건 기반 발동 확인
// (OP11-035·051은 파워 7000이라 고무고무 JET 총(6000 이하 KO) 대상이 아니다. 같은 타이밍은 OP11-024로 확인)
for (const no of ['OP11-024']) {
  const G = E.createScenario({ players: [{ leader: 'OP11-001', chars: [{ no }], hand: ['OP11-035', V2], deck: Array(10).fill('OP11-035'), life: 4, donActive: 4 }, { leader: 'ST01-001', hand: ['ST01-015'], deck: Array(10).fill(V3), life: 4, donActive: 10 }], active: 1, turn: 4, ai: [false, false], sandbox: false }, db);
  const ev = [];
  E.apply(G, db, 1, { type: 'play', uid: uid(G, 'ST01-015', 1) }); ev.push(...G.events);
  for (let k = 0; k < 20 && G.pending; k++) { const p = G.pending; E.apply(G, db, p.p, E.aiRespond(G, db, p.p)); ev.push(...G.events); }
  const fired = ev.some(e => e.t === 'ability' && e.no === no);
  const kod = ev.some(e => e.t === 'move' && e.no === no && e.to === 'trash');
  check(no + ' 상대 효과 KO 시 발동', fired, `KO=${kod}`);
}
console.log(fails ? `${fails}건 실패` : '모두 통과');
