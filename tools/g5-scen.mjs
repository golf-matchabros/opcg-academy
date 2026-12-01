// g5 개별 시나리오 검증: tools/fixes/g5.json을 덮어쓴 효과로 실제 동작을 확인한다.
import fs from 'node:fs';
import * as E from '../engine/core.js';
const root = new URL('..', import.meta.url);
const cards = JSON.parse(fs.readFileSync(new URL('data/cards.json', root)));
const effects = JSON.parse(fs.readFileSync(new URL('data/effects.json', root)));
Object.assign(effects, JSON.parse(fs.readFileSync(new URL('tools/fixes/g5.json', root))));
const db = { cards: new Map(cards.map(c => [c.no, c])), effects, list: cards };
const V = 'ST02-004'; // 1코스트 바닐라급 캐릭터
let fails = 0;
function scen(name, spec, act, check) {
  const G = E.createScenario({ ai: [false, false], sandbox: false, turn: 3, active: 0, ...spec }, db);
  const all = []; const A = (p, a) => { E.apply(G, db, p, a); all.push(...G.events); };
  const uid = (no, p = 0) => Object.values(G.cards).find(x => x.no === no && x.owner === p && ['hand', 'chars', 'leader', 'stage', 'trash'].includes(x.zone))?.uid;
  try {
    act(G, A, uid);
    for (let k = 0; k < 40 && G.pending; k++) { if (G.pending.type === 'manual') { all.push({ t: 'MANUAL', text: G.pending.text }); A(G.pending.p, { type: 'manualDone' }); continue; } A(G.pending.p, E.aiRespond(G, db, G.pending.p)); }
    const r = check(G, uid, all);
    console.log(r === true ? 'PASS' : 'FAIL', name, r === true ? '' : r); if (r !== true) fails++;
  } catch (e) { console.log('FAIL', name, 'ERR', e.message); fails++; }
}
const P = (o) => ({ leader: 'OP15-001', chars: [], hand: [], deck: Array(20).fill(V), life: 4, donActive: 6, donRested: 2, donDeck: 2, trash: [V, V], ...o });
const O = (o) => ({ leader: 'ST01-001', chars: [{ no: V }, { no: 'ST01-013' }], hand: [V, V, V], deck: Array(20).fill(V), life: 4, donActive: 2, donRested: 3, donDeck: 5, trash: [V, 'ST01-013'], ...o });

scen('OP15-015 상대 레스트 두웅!! 부여 후 -1000', { players: [P({ hand: ['OP15-015'] }), O()] },
  (G, A, u) => A(0, { type: 'play', uid: u('OP15-015') }),
  (G) => { const c = G.players[1].chars.map(x => G.cards[x]); const d = c.reduce((s, x) => s + x.don, 0); return d === 1 && G.players[1].donRested === 2 ? true : `don=${d} rested=${G.players[1].donRested}`; });
scen('OP15-010 주인의 레스트 두웅!! 부여', { players: [P({ chars: [{ no: 'OP15-010' }] }), O()] },
  (G, A, u) => { const i = E.effectsOf(db, 'OP15-010').abilities.findIndex(a => a.timing === 'activateMain'); A(0, { type: 'activate', uid: u('OP15-010'), i }); },
  (G) => { const side = p => [G.players[p].leader, ...G.players[p].chars].reduce((s, x) => s + G.cards[x].don, 0); const ok = (side(0) === 1 && G.players[0].donRested === 1) || (side(1) === 1 && G.players[1].donRested === 2); return ok ? true : `mine=${side(0)} opp=${side(1)}`; });
scen('OP15-003 비용(상대에게 부여) → 효과(주인 두웅!! 부여)', { players: [P({ chars: [{ no: 'OP15-003' }] }), O()] },
  (G, A, u) => { const i = E.effectsOf(db, 'OP15-003').abilities.findIndex(a => a.timing === 'activateMain'); A(0, { type: 'activate', uid: u('OP15-003'), i }); },
  (G) => { const opp = G.players[1].chars.reduce((s, x) => s + G.cards[x].don, 0); const mine = [G.players[0].leader, ...G.players[0].chars].reduce((s, x) => s + G.cards[x].don, 0); return opp === 1 && mine === 1 ? true : `opp=${opp} mine=${mine}`; });
scen('OP15-018 두웅!! 붙은 3000 이하 KO', { players: [P({ chars: [{ no: 'OP15-018' }] }), O({ chars: [{ no: V, don: 1 }, { no: 'ST01-013' }] })] },
  (G, A, u) => A(0, { type: 'attack', uid: u('OP15-018'), target: G.players[1].leader }),
  (G) => G.players[1].chars.length === 1 && G.players[1].trash.length === 3 ? true : `chars=${G.players[1].chars.length}`);
scen('OP15-027 두웅!! 붙은 캐릭터 레스트', { players: [P({ hand: ['OP15-027'] }), O({ chars: [{ no: 'ST01-013', don: 1 }] })] },
  (G, A, u) => A(0, { type: 'play', uid: u('OP15-027') }),
  (G) => G.cards[G.players[1].chars[0]].rested ? true : 'not rested');
scen('OP14-054 턴 종료 시 패 5장으로', { players: [P({ chars: [{ no: 'OP14-054' }], hand: Array(8).fill(V) }), O()] },
  (G, A) => A(0, { type: 'endTurn' }),
  (G) => G.players[0].hand.length === 5 ? true : `hand=${G.players[0].hand.length}`);
scen('OP14-048 바운스 후 패 전부 버리기', { players: [P({ hand: ['OP14-048', V, V], donActive: 8, donDeck: 0 }), O()] },
  (G, A, u) => A(0, { type: 'play', uid: u('OP14-048') }),
  (G) => G.players[0].hand.length === 0 && G.players[1].chars.length === 1 ? true : `hand=${G.players[0].hand.length} oppChars=${G.players[1].chars.length}`);
scen('OP14-062 KO 시: 두웅!!-1 후 KO 또는 레스트', { active: 1, turn: 4, players: [P({ chars: [{ no: 'OP14-062', rested: true }] }), O({ leader: 'ST01-001', chars: [{ no: V }] })] },
  (G, A, u) => { G.cards[G.players[1].leader].don = 5; A(1, { type: 'attack', uid: G.players[1].leader, target: u('OP14-062') }); },
  (G, u, all) => all.some(e => e.t === 'ability' && e.no === 'OP14-062') && !all.some(e => e.t === 'MANUAL') ? true : 'not fired/manual');
scen('OP15-048 상대 턴 KO 시 상대 패 1장 덱 아래', { active: 1, turn: 4, players: [P({ chars: [{ no: 'OP15-048', rested: true }] }), O()] },
  (G, A, u) => { G.cards[G.players[1].leader].don = 5; A(1, { type: 'attack', uid: G.players[1].leader, target: u('OP15-048') }); },
  (G) => G.players[1].hand.length === 2 ? true : `oppHand=${G.players[1].hand.length}`);
scen('OP15-091 상대 트래시 1장 덱 아래', { players: [P({ hand: ['OP15-091'] }), O()] },
  (G, A, u) => A(0, { type: 'play', uid: u('OP15-091') }),
  (G) => G.players[1].trash.length === 1 ? true : `oppTrash=${G.players[1].trash.length}`);
scen('OP14-002 파워 5000 이상이면 드로우+KO', { players: [P({ leader: 'OP14-001', chars: [{ no: 'OP14-002', don: 3 }] }), O({ chars: [{ no: V }] })] },
  (G, A, u) => A(0, { type: 'attack', uid: u('OP14-002'), target: G.players[1].leader }),
  (G, u, all) => all.some(e => e.t === 'draw' || (e.t === 'move' && e.to === 'hand')) && G.players[1].chars.length === 0 ? true : `oppChars=${G.players[1].chars.length}`);
scen('OP14-105 리더와 모든 캐릭터에 1장씩', { players: [P({ leader: 'OP14-001', chars: [{ no: 'OP14-105' }, { no: V }], hand: ['OP14-105', 'OP14-105', 'OP14-105'], donRested: 5 }), O()] },
  (G, A, u) => { const i = E.effectsOf(db, 'OP14-105').abilities.findIndex(a => a.timing === 'activateMain'); A(0, { type: 'activate', uid: G.players[0].chars.find(x => G.cards[x].no === 'OP14-105'), i }); },
  (G) => { const d = [G.players[0].leader, ...G.players[0].chars].map(x => G.cards[x].don); return d.every(x => x === 1) ? true : 'don=' + d.join(','); });
scen('OP14-001 리더: 원래 파워 맞바꾸기', { players: [P({ leader: 'OP14-001', chars: [{ no: 'OP14-002' }, { no: 'OP14-012' }] }), O()] },
  (G, A) => A(0, { type: 'activate', uid: G.players[0].leader, i: 0 }),
  (G) => { const [x, y] = G.players[0].chars; const px = E.power(G, db, x), py = E.power(G, db, y); const bx = db.cards.get(G.cards[x].no).power, by = db.cards.get(G.cards[y].no).power; return px === by && py === bx ? true : `px=${px} py=${py} base=${bx},${by}`; });
scen('OP14-017 상대 원래 파워 맞바꾸기', { players: [P({ hand: ['OP14-017'] }), O()] },
  (G, A, u) => A(0, { type: 'play', uid: u('OP14-017') }),
  (G) => { const [x, y] = G.players[1].chars; return E.power(G, db, x) === 5000 && E.power(G, db, y) === 1000 ? true : `${E.power(G, db, x)},${E.power(G, db, y)}`; });
scen('OP15-008 등장 시 상대에 3장 부여 → 기동 시 1장당 -1000', { players: [P({ hand: ['OP15-008'], donActive: 8, donDeck: 0 }), O()] },
  (G, A, u) => { A(0, { type: 'play', uid: u('OP15-008') }); for (let k = 0; k < 10 && G.pending; k++) A(G.pending.p, E.aiRespond(G, db, G.pending.p)); const c = G.players[1].chars.find(x => G.cards[x].don === 3); G._g5c = c; G._g5before = c ? E.power(G, db, c) : null; const i = E.effectsOf(db, 'OP15-008').abilities.findIndex(a => a.timing === 'activateMain'); A(0, { type: 'activate', uid: u('OP15-008'), i }); },
  (G) => { const c = G._g5c; if (!c) return 'no 3 don'; return E.power(G, db, c) === G._g5before - 3000 ? true : `power=${E.power(G, db, c)} before=${G._g5before}`; });
// ---- 2차 ----
const WB = (() => { const c = cards.find(x => !x.parallel && x.type === 'character' && x.traits.some(t => t.includes('흰 수염 해적단'))); return c.no; })();
scen('OP14-044 덱 위가 흰 수염이면 2장 드로우 1장 버림', { players: [P({ donActive: 8, donDeck: 0, hand: ['OP14-044'], deck: [WB, V, V, V, V, V] }), O()] },
  (G, A, u) => A(0, { type: 'play', uid: u('OP14-044') }),
  (G) => G.players[0].hand.length === 1 && G.players[0].trash.length === 3 ? true : `hand=${G.players[0].hand.length} trash=${G.players[0].trash.length}`);
scen('OP14-044 덱 위가 아니면 아무 일 없음', { players: [P({ donActive: 8, donDeck: 0, hand: ['OP14-044'], deck: [V, V, V] }), O()] },
  (G, A, u) => A(0, { type: 'play', uid: u('OP14-044') }),
  (G) => G.players[0].hand.length === 0 ? true : `hand=${G.players[0].hand.length}`);
scen('OP15-065 덱 위 코스트 2 이하면 두웅!! 레스트 추가', { players: [P({ hand: ['OP15-065'], deck: [V, V], donDeck: 2 }), O()] },
  (G, A, u) => A(0, { type: 'play', uid: u('OP15-065') }),
  (G) => G.players[0].donDeck === 1 ? true : `donDeck=${G.players[0].donDeck}`);
scen('OP14-024 등장 후 playBan 플래그', { players: [P({ hand: ['OP14-024'], donActive: 8, donDeck: 0 }), O()] },
  (G, A, u) => A(0, { type: 'play', uid: u('OP14-024') }),
  (G) => G.playBan && G.playBan.p === 0 && G.playBan.turn === G.turn ? true : 'no flag');
scen('OP14-060 상대 어택 대상을 바꾼다', { active: 1, turn: 4, players: [P({ leader: 'OP14-060', chars: [{ no: 'OP14-068' }] }), O()] },
  (G, A, u) => { G.cards[G.players[1].leader].don = 2; A(1, { type: 'attack', uid: G.players[1].leader, target: G.players[0].leader }); },
  (G, u, all) => all.some(e => e.t === 'retarget') ? true : 'no retarget');
scen('OP14-115 상대 턴 KO 시 라이프 +1 후 1 대미지', { active: 1, turn: 4, players: [P({ chars: [{ no: 'OP14-115', rested: true }], life: 2 }), O()] },
  (G, A, u) => { G.cards[G.players[1].leader].don = 5; A(1, { type: 'attack', uid: G.players[1].leader, target: u('OP14-115') }); },
  (G, u, all) => G.players[0].life.length === 2 && all.some(e => e.t === 'damage' && e.p === 0) ? true : `life=${G.players[0].life.length}`);
scen('OP15-031 코스트 = 부여 두웅!! 수면 KO', { players: [P({ hand: ['OP15-031'], donActive: 8, donDeck: 0 }), O({ chars: [{ no: V, rested: true, don: 1 }] })] },
  (G, A, u) => A(0, { type: 'play', uid: u('OP15-031') }),
  (G) => G.players[1].chars.length === 0 ? true : 'not KO');
scen('OP15-059 상대가 되돌리지 않으면 -2000', { active: 1, turn: 4, players: [P({ chars: [{ no: 'OP15-059' }] }), O({ donActive: 0 })] },
  (G, A, u) => { G.cards[G.players[1].leader].don = 1; A(1, { type: 'attack', uid: G.players[1].leader, target: G.players[0].leader }); },
  (G, u, all) => all.some(e => e.t === 'power' && e.amount === -2000) ? true : 'no -2000');
scen('OP15-001 상대 턴 이스트 블루뿐이면 상대 전체 -2000', { active: 1, turn: 4, players: [P({ chars: [{ no: 'OP15-026' }] }), O()] },
  (G) => { G.cards[G.players[0].leader].don = 1; },
  (G) => { const c = G.players[1].chars[0]; const base = db.cards.get(G.cards[c].no).power; return E.power(G, db, c) === base - 2000 ? true : `power=${E.power(G, db, c)} base=${base}`; });
// ---- 사건 기반 ----
const EV = (() => cards.find(x => !x.parallel && x.type === 'event' && x.cost <= 1).no)();
scen('OP14-041 상대 턴에 내 캐릭터 등장 → 1장 드로우 (트리거 등장)', { active: 1, turn: 4, players: [P({ chars: [{ no: 'OP14-041' }], life: ['OP14-105', 'OP14-018'], hand: ['ST01-006'] }), O()] },
  (G, A) => { G.cards[G.players[1].leader].don = 5; A(1, { type: 'attack', uid: G.players[1].leader, target: G.players[0].leader }); },
  (G, u, all) => all.some(e => e.t === 'ability' && e.no === 'OP14-041') ? true : 'OP14-041 미발동');
scen('OP14-045 효과로 패 버림 → 속공', { players: [P({ chars: [{ no: 'OP14-045' }], hand: ['OP14-048', V, V], donActive: 8, donDeck: 0 }), O()] },
  (G, A, u) => A(0, { type: 'play', uid: u('OP14-048') }),
  (G, u) => E.hasKw(G, db, u('OP14-045'), 'rush') ? true : 'no rush');
scen('OP14-051 두웅!!×2 KO 시 드로우', { active: 1, turn: 4, players: [P({ chars: [{ no: 'OP14-051', rested: true, don: 2 }] }), O()] },
  (G, A, u) => { G.cards[G.players[1].leader].don = 9; A(1, { type: 'attack', uid: G.players[1].leader, target: u('OP14-051') }); },
  (G, u, all) => all.some(e => e.t === 'ability' && e.no === 'OP14-051') ? true : 'OP14-051 미발동(KO 때 부여 두웅!! 판정)');
scen('OP14-068 상대 턴 두웅!! 되돌려지면 레스트 추가', { active: 1, turn: 4, players: [P({ leader: 'OP14-060', chars: [{ no: 'OP14-068' }], donActive: 3, donDeck: 2 }), O()] },
  (G, A) => { G.cards[G.players[1].leader].don = 2; A(1, { type: 'attack', uid: G.players[1].leader, target: G.players[0].leader }); },
  (G, u, all) => all.some(e => e.t === 'ability' && e.no === 'OP14-068') ? true : 'OP14-068 미발동');
scen('OP14-120 KO 시 패 1장 버리고 트래시에서 등장', { active: 1, turn: 4, players: [P({ chars: [{ no: 'OP14-120', rested: true }], hand: [V] }), O()] },
  (G, A, u) => { G.cards[G.players[1].leader].don = 9; A(1, { type: 'attack', uid: G.players[1].leader, target: u('OP14-120') }); },
  (G) => G.players[0].chars.some(x => G.cards[x].no === 'OP14-120') ? true : 'not replayed');
scen('OP15-045 등장 시 이벤트 버리고 2장 드로우', { players: [P({ hand: ['OP15-045', EV], donActive: 8, donDeck: 0 }), O()] },
  (G, A, u) => A(0, { type: 'play', uid: u('OP15-045') }),
  (G) => G.players[0].hand.length === 2 ? true : `hand=${G.players[0].hand.length}`);
scen('OP15-057 스테이지: 상대 어택 시 +2000', { active: 1, turn: 4, players: [P({ stage: 'OP15-057', hand: [EV] }), O()] },
  (G, A) => { G.cards[G.players[1].leader].don = 2; A(1, { type: 'attack', uid: G.players[1].leader, target: G.players[0].leader }); },
  (G, u, all) => all.some(e => e.t === 'ability' && e.no === 'OP15-057') ? true : 'OP15-057 미발동');
scen('OP15-119 상대가 블로커 사용 → 라이프 공개 파워+', { players: [P({ chars: [{ no: 'OP15-119' }], life: [V, 'ST01-013'] }), O({ chars: [{ no: 'ST01-006' }] })] },
  (G, A, u) => { A(0, { type: 'attack', uid: u('OP15-119'), target: G.players[1].leader }); if (G.pending?.type === 'block') A(1, { type: 'block', uid: G.pending.options[0] }); },
  (G, u, all) => all.some(e => e.t === 'ability' && e.no === 'OP15-119') ? true : 'OP15-119 미발동');
console.log('fails', fails);
