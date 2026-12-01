// g3 수정 검증용 개별 시나리오
import fs from 'node:fs';
import * as E from '../engine/core.js';
const root = new URL('..', import.meta.url);
const cards = JSON.parse(fs.readFileSync(new URL('data/cards.json', root)));
const effects = JSON.parse(fs.readFileSync(new URL('data/effects.json', root)));
Object.assign(effects, JSON.parse(fs.readFileSync(new URL('tools/fixes/g3.json', root))));
const db = { cards: new Map(cards.map(c => [c.no, c])), effects, list: cards };
const C = no => db.cards.get(no);
for (const no of ['OP08-028', 'OP08-079', 'OP09-092', 'OP10-058']) console.log(no, C(no).name, C(no).cost, '|', C(no).text.replace(/\n/g, ' ').slice(0, 120));
const filler = 'OP08-004';
function scene(me, op) { const G = E.createScenario({ players: [me, op], active: 0, turn: 5, ai: [false, true], sandbox: false }, db); G.events = []; return G; }
const all = []; const A = (G, p, a) => { E.apply(G, db, p, a); all.push(...G.events); for (let k = 0; k < 40 && G.pending; k++) { const r = E.aiRespond(G, db, G.pending.p); E.apply(G, db, G.pending.p, r); all.push(...G.events); } };
const uid = (G, no) => Object.values(G.cards).find(x => x.no === no && x.owner === 0 && ['hand', 'chars'].includes(x.zone)).uid;
// 1) OP08-028: 상대 레스트 카드 7장 이상 (레스트 캐릭터 2 + 레스트 두웅!! 5)
{
  const G = scene({ leader: 'OP08-001', hand: ['OP08-028'], deck: Array(20).fill(filler), life: 4, donActive: 10 }, { leader: 'ST02-001', chars: [{ no: 'ST02-004', rested: true }, { no: 'ST02-012', rested: true }], deck: Array(20).fill('ST02-004'), life: 4, donRested: 5 });
  all.length = 0; A(G, 0, { type: 'play', uid: uid(G, 'OP08-028') });
  console.log('OP08-028 fired:', all.some(e => e.t === 'ability'), 'condFalse:', all.some(e => /조건 불충족/.test(e.text || '')), all.filter(e => e.by).map(e => e.t).join(','));
}
// 2) OP08-079: 등장한 턴에만 기동 가능
{
  const G = scene({ leader: 'OP08-001', hand: ['OP08-079', 'OP08-004'], deck: Array(20).fill(filler), life: 4, donActive: 10 }, { leader: 'ST02-001', chars: [{ no: 'ST02-004' }], deck: Array(20).fill('ST02-004'), life: 4 });
  A(G, 0, { type: 'play', uid: uid(G, 'OP08-079') });
  const u = uid(G, 'OP08-079'); const L = E.legalMain(G, db, 0);
  console.log('OP08-079 activatable on play turn:', L.activate.some(x => x.uid === u));
  G.turn += 2; const L2 = E.legalMain(G, db, 0);
  console.log('OP08-079 activatable later turn:', L2.activate.some(x => x.uid === u));
}
// 3) OP09-092: 내 패가 상대보다 3장 이상 적을 때
{
  const G = scene({ leader: 'OP09-081', chars: [{ no: 'OP09-092' }], hand: [], deck: Array(20).fill(filler), life: 4, donActive: 10 }, { leader: 'ST02-001', hand: Array(4).fill('ST02-004'), deck: Array(20).fill('ST02-004'), life: 4 });
  const u = uid(G, 'OP09-092');
  console.log('OP09-092 activatable (hand 0 vs 4):', E.legalMain(G, db, 0).activate.some(x => x.uid === u));
}
