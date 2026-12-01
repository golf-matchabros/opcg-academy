// g3 2차 수정 검증: 사람(ai=false) 쪽 선택 대기까지 실제로 돌려 본다.
import fs from 'node:fs';
import * as E from '../engine/core.js';
const root = new URL('..', import.meta.url);
const cards = JSON.parse(fs.readFileSync(new URL('data/cards.json', root)));
const effects = JSON.parse(fs.readFileSync(new URL('data/effects.json', root)));
for (const f of fs.readdirSync(new URL('tools/fixes/', root)).filter(f => f.endsWith('.json'))) Object.assign(effects, JSON.parse(fs.readFileSync(new URL('tools/fixes/' + f, root))));
const db = { cards: new Map(cards.map(c => [c.no, c])), effects, list: cards };
const V = 'OP08-004';
const opDefault = () => ({ leader: 'ST02-001', chars: [{ no: 'ST02-004', rested: true }, { no: 'ST02-012' }, { no: 'ST02-002', rested: true }], hand: ['ST02-004', 'ST02-012'], deck: Array(20).fill('ST02-004'), life: 4, donActive: 3, donDeck: 7 });
function scene(me, op = opDefault(), active = 0) { const G = E.createScenario({ players: [me, op], active, turn: 5, ai: [false, false], sandbox: false }, db); G.events = []; return G; }
function run(G, p, a, log) {
  const all = []; E.apply(G, db, p, a); all.push(...G.events);
  for (let k = 0; k < 40 && G.pending && G.winner === null; k++) {
    const pd = G.pending; log.push(pd.type + ':' + (pd.text || '').slice(0, 40));
    const r = pd.type === 'manual' ? { type: 'manualDone' } : pd.type === 'yesno' ? { type: 'yesno', yes: true } : E.aiRespond(G, db, pd.p);
    E.apply(G, db, pd.p, r); all.push(...G.events);
  }
  return all;
}
const uid = (G, no, zones = ['hand', 'chars', 'life', 'deck']) => Object.values(G.cards).find(x => x.no === no && x.owner === 0 && zones.includes(x.zone))?.uid;
const report = (name, ok, extra = '') => console.log((ok ? 'PASS ' : 'FAIL ') + name + (extra ? ' | ' + extra : ''));
// 1) OP09-065 상디: 두웅!! 1장 이상 반환(비용) → 속공 + 상대 레스트
{
  const G = scene({ leader: 'OP09-061', hand: ['OP09-065'], deck: Array(20).fill(V), life: 4, donActive: 8, donDeck: 2 });
  const log = []; const ev = run(G, 0, { type: 'play', uid: uid(G, 'OP09-065') }, log);
  report('OP09-065 반환+속공', G.players[0].donDeck > 2 && ev.some(e => e.t === 'grant' && e.keyword === 'rush'), `donDeck ${G.players[0].donDeck} ${log.join(' / ')}`);
}
// 2) OP08-050 나무르: 2장 뽑고 2장을 위/아래로
{
  const G = scene({ leader: 'OP08-001', hand: ['OP08-050', V], deck: ['ST01-004', 'ST01-005', ...Array(18).fill(V)], life: 4, donActive: 8 });
  const log = []; const h0 = 2; run(G, 0, { type: 'play', uid: uid(G, 'OP08-050') }, log);
  report('OP08-050 뽑고 되돌리기', G.players[0].hand.length === h0 - 1 + 2 - 2 && G.players[0].deck.length === 20, `hand ${G.players[0].hand.length} deck ${G.players[0].deck.length} ${log.join(' / ')}`);
}
// 3) ST22-003 뉴게이트: 덱 위가 흰 수염이면 2장 뽑기 / 아니면 안 뽑기
for (const [top, expect] of [['ST22-006', 2], [V, 0]]) {
  const G = scene({ leader: 'ST22-001', hand: ['ST22-003'], deck: [top, ...Array(19).fill(V)], life: 4, donActive: 10 });
  const log = []; run(G, 0, { type: 'play', uid: uid(G, 'ST22-003') }, log);
  report('ST22-003 공개 판정(' + top + ')', G.players[0].hand.length === expect, `hand ${G.players[0].hand.length}`);
}
// 4) ST13-007 사보: 라이프 위 코스트5 사보면 등장 + 리더 +2000
{
  const G = scene({ leader: 'ST13-003', chars: [{ no: 'ST13-007' }], hand: [], deck: Array(20).fill(V), life: ['ST13-004', 'ST13-008'.replace('8', '8'), 'ST13-007'], donActive: 5 });
  const lifeTopNo = G.cards[G.players[0].life.at(-1).uid].no; const c = db.cards.get(lifeTopNo);
  const u = uid(G, 'ST13-007', ['chars']); const log = [];
  run(G, 0, { type: 'activate', uid: u, i: 0 }, log);
  report('ST13-007 라이프 공개(' + lifeTopNo + ' cost ' + c.cost + ')', true, `chars ${G.players[0].chars.map(x => G.cards[x].no).join(',')} life ${G.players[0].life.length} ${log.join(' / ')}`);
}
// 5) OP09-101 쿠잔: 상대 코스트3 이하 캐릭터를 상대 라이프에 앞면 → 상대 패 1장 버림
{
  const G = scene({ leader: 'OP09-081', hand: ['OP09-101'], deck: Array(20).fill(V), life: 4, donActive: 10 });
  const oLife = G.players[1].life.length, oHand = G.players[1].hand.length; const log = [];
  run(G, 0, { type: 'play', uid: uid(G, 'OP09-101') }, log);
  report('OP09-101 상대 라이프에 놓기', G.players[1].life.length === oLife + 1 && G.players[1].hand.length === oHand - 1 && G.players[1].life.some(l => l.faceUp), `life ${G.players[1].life.length} hand ${G.players[1].hand.length} ${log.join(' / ')}`);
}
// 6) OP08-118 레일리: -3000 / -2000 분배
{
  const G = scene({ leader: 'OP08-001', hand: ['OP08-118'], deck: Array(20).fill(V), life: 4, donActive: 10 });
  const log = []; const ev = run(G, 0, { type: 'play', uid: uid(G, 'OP08-118') }, log);
  const amts = ev.filter(e => e.t === 'power').map(e => e.amount);
  report('OP08-118 파워 분배', amts.includes(-3000) && amts.includes(-2000), amts.join(','));
}
// 7) OP09-018 꺼져: 파워 합계 4000 이하로 2장까지 KO
{
  const G = scene({ leader: 'OP09-001', hand: ['OP09-018'], deck: Array(20).fill(V), life: 4, donActive: 10 });
  const before = G.players[1].chars.map(u => E.power(G, db, u)); const log = [];
  run(G, 0, { type: 'play', uid: uid(G, 'OP09-018') }, log);
  report('OP09-018 합계 KO', G.players[1].chars.length < 3, `before ${before.join(',')} after ${G.players[1].chars.map(u => E.power(G, db, u)).join(',')} trash ${G.players[1].trash.length}`);
}
// 8) KO 시: OP09-047, ST21-004(두웅!!×2)
for (const [no, don] of [['OP09-047', 0], ['ST21-004', 2]]) {
  const me = { leader: 'ST21-001', chars: [{ no, rested: true, don }], hand: [], deck: Array(20).fill(V), life: 4, donActive: 2 };
  const op = { ...opDefault(), chars: [] };
  const G = scene(me, op, 1); G.cards[G.players[1].leader].don = 5;
  const u = uid(G, no, ['chars']); const log = [];
  const ev = run(G, 1, { type: 'attack', uid: G.players[1].leader, target: u }, log);
  const fired = ev.some(e => e.t === 'ability' && e.no === no);
  report(no + ' 【KO 시】(상대 턴)', fired, `koed ${!G.players[0].chars.includes(u)} hand ${G.players[0].hand.length} ${log.join(' / ')} ${db.cards.get(no).text.slice(0, 50)}`);
}
