// g2 개별 장면 검증: node tools/scen-g2.mjs [이름필터]
import fs from 'node:fs';
import * as E from '../engine/core.js';
const root = new URL('..', import.meta.url);
const cards = JSON.parse(fs.readFileSync(new URL('data/cards.json', root)));
const effects = JSON.parse(fs.readFileSync(new URL('data/effects.json', root)));
Object.assign(effects, JSON.parse(fs.readFileSync(new URL('tools/fixes/g2.json', root))));
const db = { cards: new Map(cards.map(c => [c.no, c])), effects, list: cards };
const V = n => cards.find(x => x.type === 'character' && !x.text && x.cost === n && !x.parallel).no;
const fill = (n, no = V(3)) => Array(n).fill(no);

function scene(spec, ai = [false, false]) {
  const base = p => ({ leader: p ? 'ST02-001' : 'ST01-001', chars: [], hand: [], deck: fill(20), life: 4, trash: [], donActive: 6, donRested: 0, donDeck: 4 });
  const players = [0, 1].map(p => ({ ...base(p), ...(spec.players?.[p] || {}) }));
  const G = E.createScenario({ players, active: spec.active ?? 0, turn: spec.turn ?? 5, ai, sandbox: false }, db);
  for (const [p, n] of Object.entries(spec.leaderDon || {})) G.cards[G.players[p].leader].don = n;
  G.events = [];
  const all = [];
  const keep = () => { all.push(...(G.events || [])); G.events = []; };
  const A = (p, a) => { E.apply(G, db, p, a); keep(); };
  const settle = (answers = []) => { for (let k = 0; k < 60 && G.pending && G.winner === null; k++) { const pend = G.pending; const ans = answers.length ? (typeof answers[0] === 'function' && answers.length === 1 ? answers[0] : answers.shift()) : null; const a = ans ? (typeof ans === 'function' ? ans(G, pend) : ans) : E.aiRespond(G, db, pend.p); if (pend.type === 'manual') all.push({ t: 'MANUAL', text: pend.text }); A(pend.p, a); } };
  const uid = (no, p = 0, zones = ['hand', 'chars', 'stage', 'leader', 'life', 'trash', 'deck']) => Object.values(G.cards).find(x => x.owner === p && x.no === no && zones.includes(x.zone))?.uid;
  return { G, A, settle, uid, all, fired: (u, timing) => all.some(e => e.t === 'ability' && e.uid === u && (!timing || e.timing === timing)), manual: () => all.filter(e => e.t === 'MANUAL').map(e => e.text) };
}
const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok, detail }); };
const filter = process.argv[2];
const T = (name, fn) => { if (filter && !name.includes(filter)) return; try { fn(); } catch (e) { check(name, false, 'EXC ' + e.message); } };

T('OP05-007 파워 합계 4000 이하 KO', () => {
  const s = scene({ players: [{ hand: ['OP05-007'], donActive: 10 }, { chars: [{ no: 'OP06-066' }, { no: 'OP06-064' }, { no: 'OP05-010' }] }] });
  s.A(0, { type: 'play', uid: s.uid('OP05-007') }); s.settle();
  const pw = s.G.players[1].trash.map(u => db.cards.get(s.G.cards[u].no).power);
  check('OP05-007', pw.length >= 1 && pw.reduce((a, b) => a + b, 0) <= 4000, 'KO 파워 ' + pw.join('+'));
});
T('OP05-058 서로 패 5장', () => {
  const s = scene({ players: [{ hand: ['OP05-058', ...fill(8)], donActive: 10 }, { hand: fill(7) }] });
  s.A(0, { type: 'play', uid: s.uid('OP05-058') }); s.settle();
  check('OP05-058', s.G.players[0].hand.length === 5 && s.G.players[1].hand.length === 5, `패 ${s.G.players[0].hand.length}/${s.G.players[1].hand.length}`);
});
T('ST07-010 상대 선택(사람: 라이프 트래시)', () => {
  const s = scene({ players: [{ hand: ['ST07-010'], donActive: 10 }, {}] });
  s.A(0, { type: 'play', uid: s.uid('ST07-010') }); s.settle([{ type: 'option', index: 0 }]);
  check('ST07-010 opt0', s.G.players[1].life.length === 3 && s.G.players[0].life.length === 4, `라이프 ${s.G.players[0].life.length}/${s.G.players[1].life.length}`);
  const t = scene({ players: [{ hand: ['ST07-010'], donActive: 10 }, {}] });
  t.A(0, { type: 'play', uid: t.uid('ST07-010') }); t.settle([{ type: 'option', index: 1 }]);
  check('ST07-010 opt1', t.G.players[0].life.length === 5 && t.G.players[1].life.length === 4, `라이프 ${t.G.players[0].life.length}/${t.G.players[1].life.length}`);
});
T('OP06-035 캐릭터·두웅!! 합계 2장 레스트', () => {
  const s = scene({ players: [{ hand: ['OP06-035'], donActive: 10 }, { chars: [{ no: V(2) }], donActive: 3 }] });
  s.A(0, { type: 'play', uid: s.uid('OP06-035') }); s.settle([{ type: 'option', index: 0 }, { type: 'option', index: 0 }]);
  const O = s.G.players[1]; const restedChars = O.chars.filter(u => s.G.cards[u].rested).length;
  check('OP06-035', restedChars + O.donRested === 2 && s.G.players[0].hand.length >= 1, `캐릭터 ${restedChars}, 두웅!! ${O.donRested}`);
});
T('OP07-053 2장 뽑고 2장 덱으로', () => {
  const s = scene({ players: [{ hand: ['OP07-053', V(1)], donActive: 10 }, {}] });
  s.A(0, { type: 'play', uid: s.uid('OP07-053') }); s.settle();
  check('OP07-053', s.G.players[0].hand.length === 1, '패 ' + s.G.players[0].hand.length);
});
T('OP05-080 트래시 20장 비용', () => {
  const s = scene({ players: [{ chars: [{ no: 'OP05-080' }], trash: fill(22) }, {}] });
  const u = s.uid('OP05-080');
  s.A(0, { type: 'attack', uid: u, target: s.G.players[1].leader }); s.settle([{ type: 'yesno', yes: true }]);
  check('OP05-080', s.fired(u) && s.G.players[0].trash.length === 2 && E.power(s.G, db, u) >= 15000 && E.hasKw(s.G, db, u, 'doubleAttack') || s.G.players[1].life.length <= 2, `트래시 ${s.G.players[0].trash.length}, 상대 라이프 ${s.G.players[1].life.length}`);
});
T('OP06-062 트래시 제르마 이름 다르게 4장', () => {
  const s = scene({ players: [{ hand: ['OP06-062', V(1), V(1)], trash: ['OP06-060', 'OP06-064', 'OP06-066', 'OP06-066', 'OP06-068'], donActive: 10 }, {}] });
  s.A(0, { type: 'play', uid: s.uid('OP06-062') }); s.settle([{ type: 'yesno', yes: true }, (G, p) => p.type === 'target' && p.max === 4 ? { type: 'choose', uids: ['OP06-060', 'OP06-064', 'OP06-066', 'OP06-068'].map(n => s.uid(n, 0, ['trash'])) } : E.aiRespond(G, db, p.p)]);
  const names = s.G.players[0].chars.map(u => db.cards.get(s.G.cards[u].no).name);
  check('OP06-062', names.length === 5 && new Set(names).size === 5, names.join(','));
});
T('OP07-048 덱 위 칠무해 레스트 등장', () => {
  const s = scene({ players: [{ chars: [{ no: 'OP07-048' }], deck: ['EB01-023', ...fill(10)], donActive: 6 }, {}] });
  const u = s.uid('OP07-048'); const i = E.effectsOf(db, 'OP07-048').abilities.findIndex(a => a.timing === 'activateMain');
  s.A(0, { type: 'activate', uid: u, i }); s.settle([{ type: 'yesno', yes: true }, { type: 'option', index: 0 }]);
  const w = s.G.players[0].chars.find(x => s.G.cards[x].no === 'EB01-023');
  check('OP07-048', !!w && s.G.cards[w].rested, w ? '등장(레스트)' : '등장 안 함');
});
T('OP07-097 패의 에그헤드 → 라이프/등장', () => {
  const s = scene({ players: [{ leader: 'OP07-097', hand: ['EB04-026'], donActive: 6 }, {}] });
  const L = s.G.players[0].leader; const i = E.effectsOf(db, 'OP07-097').abilities.findIndex(a => a.timing === 'activateMain');
  s.A(0, { type: 'activate', uid: L, i }); s.settle([{ type: 'yesno', yes: true }, { type: 'choose', uids: [s.uid('EB04-026')] }, { type: 'option', index: 0 }]);
  check('OP07-097', s.G.players[0].life.length === 5, '라이프 ' + s.G.players[0].life.length);
});
T('ST03-007 덱에서 파시피스타', () => {
  const s = scene({ players: [{ chars: [{ no: 'ST03-007', don: 1 }], deck: [...fill(5), 'ST03-012', ...fill(5)], donActive: 6 }, {}] });
  const u = s.uid('ST03-007');
  s.A(0, { type: 'activate', uid: u, i: 0 }); s.settle([{ type: 'yesno', yes: true }]);
  check('ST03-007', s.G.players[0].chars.some(x => s.G.cards[x].no === 'ST03-012'), '파시피스타 ' + s.G.players[0].chars.map(x => s.G.cards[x].no).join(','));
});
T('OP06-086 트래시 2장 등장(1 액티브 1 레스트)', () => {
  const s = scene({ players: [{ hand: ['OP06-086'], trash: [V(4), V(2)], donActive: 10 }, {}] });
  s.A(0, { type: 'play', uid: s.uid('OP06-086') }); s.settle();
  const c = s.G.players[0].chars.filter(x => s.G.cards[x].no !== 'OP06-086');
  check('OP06-086', c.length === 2 && c.filter(x => s.G.cards[x].rested).length === 1, c.map(x => s.G.cards[x].rested ? 'R' : 'A').join(''));
});
T('OP06-009 원래 파워 = 상대 리더', () => {
  const s = scene({ players: [{ chars: [{ no: 'OP06-009' }] }, {}], leaderDon: { 1: 0 } });
  const u = s.uid('OP06-009');
  s.A(0, { type: 'attack', uid: u, target: s.G.players[1].leader }); s.settle();
  check('OP06-009', s.fired(u) && E.power(s.G, db, u) === E.power(s.G, db, s.G.players[1].leader), `파워 ${E.power(s.G, db, u)}`);
});
T('ST05-017 카운터 캐릭터 대상이면 KO 불가', () => {
  const s = scene({ active: 1, players: [{ chars: [{ no: 'OP06-008', rested: true }], hand: ['ST05-017'], donActive: 6 }, { chars: [{ no: V(5) }] }] });
  const me = s.uid('OP06-008');
  s.A(1, { type: 'attack', uid: s.G.players[1].leader, target: me });
  s.settle([(G, p) => p.type === 'block' ? { type: 'block', uid: null } : { type: 'counter', uid: s.uid('ST05-017') }, (G, p) => ({ type: 'choose', uids: [me] })]);
  check('ST05-017', E.hasKw(s.G, db, me, 'cannotBeKOdByEffect') && s.G.players[0].chars.includes(me), '');
});
T('ST07-003 내 라이프 맨 위 → 아래', () => {
  const s = scene({ players: [{ hand: ['ST07-003'], life: [V(1), V(2), 'ST07-010'], donActive: 10 }, {}] });
  s.A(0, { type: 'play', uid: s.uid('ST07-003') }); s.settle([{ type: 'option', index: 0 }, { type: 'option', index: 1 }]);
  const L = s.G.players[0].life; check('ST07-003', s.G.cards[L[0].uid].no === 'ST07-010', '맨 아래 ' + s.G.cards[L[0].uid].no);
});
T('OP07-001 붙은 두웅!! 옮기기', () => {
  const s = scene({ players: [{ leader: 'OP07-001', chars: [{ no: V(3) }] }, {}], leaderDon: { 0: 3 } });
  const L = s.G.players[0].leader, c = s.G.players[0].chars[0];
  s.A(0, { type: 'activate', uid: L, i: 0 }); s.settle([{ type: 'choose', uids: [c] }, { type: 'option', index: 2 }]);
  check('OP07-001', s.G.cards[c].don === 2 && s.G.cards[L].don === 1, `캐릭터 ${s.G.cards[c].don}, 리더 ${s.G.cards[L].don}`);
});
// ---------- 사건 기반 타이밍 ----------
T('onDonReturned 계열', () => {
  for (const no of ['OP05-074', 'OP06-042', 'OP06-076', 'ST10-007', 'ST10-011', 'ST10-014']) {
    const s = scene({ players: [{ chars: [{ no }, { no: 'OP06-062' }], hand: fill(2, V(1)), donActive: 6 }, { chars: [{ no: V(2), rested: true }], donActive: 3 }] });
    const z = s.uid('OP06-062'); const i = E.effectsOf(db, 'OP06-062').abilities.findIndex(a => a.timing === 'activateMain');
    s.A(0, { type: 'activate', uid: z, i }); s.settle([{ type: 'yesno', yes: true }]);
    check(no + ' onDonReturned', s.fired(s.uid(no), 'onDonReturned'), s.manual().join(';'));
  }
});
T('OP05-107 라이프가 패로', () => {
  const s = scene({ players: [{ chars: [{ no: 'OP05-107' }], hand: ['OP06-017'], donActive: 6 }, {}] });
  s.A(0, { type: 'play', uid: s.uid('OP06-017') }); s.settle([{ type: 'yesno', yes: true }]);
  check('OP05-107 onLifeToHand', s.fired(s.uid('OP05-107'), 'onLifeToHand'), '라이프 ' + s.G.players[0].life.length);
});
T('OP05-053 드로우 페이즈 밖 드로우', () => {
  const s = scene({ players: [{ chars: [{ no: 'OP05-053' }], hand: ['OP07-053'], donActive: 10 }, {}] });
  s.A(0, { type: 'play', uid: s.uid('OP07-053') }); s.settle();
  check('OP05-053 onDrawOutsideDrawPhase', s.fired(s.uid('OP05-053')), '');
});
T('트리거 발동 계열', () => {
  for (const [no, where] of [['OP05-109', 'field'], ['ST09-002', 'life']]) {
    const me = where === 'field' ? { chars: [{ no }], life: [V(1), V(1), 'ST09-009'] } : { life: [V(1), V(1), no] };
    const s = scene({ active: 1, players: [me, { chars: [{ no: V(2) }] }], leaderDon: { 1: 3 } });
    s.A(1, { type: 'attack', uid: s.G.players[1].leader, target: s.G.players[0].leader });
    s.settle([(G, p) => p.type === 'block' ? { type: 'block', uid: null } : p.type === 'counter' ? { type: 'counter', uid: null } : p.type === 'trigger' ? { type: 'trigger', use: true } : E.aiRespond(G, db, p.p)]);
    const u = s.uid(no, 0, ['chars', 'hand', 'trash', 'life']);
    if (process.env.DBG) console.log(no, u, s.all.map(e => JSON.stringify(e).slice(0, 140)).join('\n'));
    check(no + ' trigger', s.fired(u), s.manual().join(';') + ' 손 ' + s.G.players[0].hand.length);
  }
});
T('ST11-002 턴 종료 시 이벤트 버리고 FILM 액티브', () => {
  const s = scene({ players: [{ leader: 'ST11-001', chars: [{ no: 'ST11-002' }, { no: 'OP06-008', rested: true }], hand: ['EB03-020'] }, {}] });
  s.A(0, { type: 'endTurn' }); s.settle([{ type: 'yesno', yes: true }]);
  const f = s.uid('OP06-008');
  check('ST11-002 endOfYourTurn', s.fired(s.uid('ST11-002')) && !s.G.cards[f].rested, '');
});
T('ST10-006 상대 블로커 사용', () => {
  const s = scene({ players: [{ chars: [{ no: 'ST10-006' }] }, { chars: [{ no: 'EB01-017' }, { no: V(5) }] }], leaderDon: { 0: 2 } });
  s.A(0, { type: 'attack', uid: s.G.players[0].leader, target: s.G.players[1].leader });
  s.settle([(G, p) => p.type === 'block' ? { type: 'block', uid: s.uid('EB01-017', 1) } : E.aiRespond(G, db, p.p)]);
  check('ST10-006 onBlockerUsed', s.fired(s.uid('ST10-006')), '');
});
T('ST08-001 캐릭터 KO', () => {
  const s = scene({ players: [{ leader: 'ST08-001', chars: [{ no: V(5) }] }, { chars: [{ no: V(1), rested: true }] }] });
  s.A(0, { type: 'attack', uid: s.G.players[0].chars[0], target: s.G.players[1].chars[0] }); s.settle();
  check('ST08-001 onCharKO', s.fired(s.G.players[0].leader), '');
});
T('OP06-044 상대 이벤트 사용', () => {
  const s = scene({ players: [{ chars: [{ no: 'OP06-044' }, { no: V(5) }] }, { hand: ['ST01-014'], donActive: 3 }] });
  s.A(0, { type: 'attack', uid: s.G.players[0].chars[1], target: s.G.players[1].leader });
  s.settle([(G, p) => p.type === 'block' ? { type: 'block', uid: null } : p.type === 'counter' ? { type: 'counter', uid: s.uid('ST01-014', 1) } : E.aiRespond(G, db, p.p)]);
  check('OP06-044 onEventCardUsed', s.fired(s.uid('OP06-044')), '');
});
T('OP06-048 상대 블로커/이벤트', () => {
  const s = scene({ players: [{ leader: 'OP03-021', chars: [{ no: 'OP06-048' }, { no: V(5) }] }, { chars: [{ no: 'EB01-017' }] }] });
  s.A(0, { type: 'attack', uid: s.G.players[0].chars[1], target: s.G.players[1].leader });
  s.settle([(G, p) => p.type === 'block' ? { type: 'block', uid: s.uid('EB01-017', 1) } : E.aiRespond(G, db, p.p)]);
  check('OP06-048 onEvent', s.fired(s.uid('OP06-048')), '');
});
T('OP07-031 자신의 효과로 레스트', () => {
  const s = scene({ players: [{ chars: [{ no: 'OP07-031' }], hand: ['ST02-017'], donActive: 6 }, { chars: [{ no: V(2) }] }] });
  s.A(0, { type: 'play', uid: s.uid('ST02-017') }); s.settle();
  check('OP07-031 onEvent', s.fired(s.uid('OP07-031')), '');
});
T('OP07-038 자신의 효과로 필드 이탈', () => {
  const s = scene({ players: [{ chars: [{ no: 'OP07-038' }], hand: ['OP05-010'], donActive: 6 }, { chars: [{ no: V(1) }] }] });
  s.A(0, { type: 'play', uid: s.uid('OP05-010') }); s.settle();
  check('OP07-038 onEvent', s.fired(s.uid('OP07-038')), '');
});
T('OP05-001 상대 턴 파워 5000 이상 KO 대체', () => {
  const s = scene({ active: 1, players: [{ leader: 'OP05-001', chars: [{ no: V(5), rested: true }] }, {}], leaderDon: { 0: 1, 1: 5 } });
  const c = s.G.players[0].chars[0];
  s.A(1, { type: 'attack', uid: s.G.players[1].leader, target: c }); s.settle();
  check('OP05-001 onEvent', s.fired(s.G.players[0].leader) && s.G.players[0].chars.includes(c), s.G.players[0].chars.includes(c) ? '생존' : 'KO됨');
});
for (const r of results) console.log((r.ok ? 'OK  ' : 'FAIL') + ' ' + r.name + (r.detail ? ' — ' + r.detail : ''));
console.log('pass', results.filter(r => r.ok).length, '/', results.length);
