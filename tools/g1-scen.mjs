// g1 수정 카드 개별 확인: 덱 등장/서치, 두 대상 KO/바운스가 실제로 일어나는지
import fs from 'node:fs';
import * as E from '../engine/core.js';
const root = new URL('..', import.meta.url);
const cards = JSON.parse(fs.readFileSync(new URL('data/cards.json', root)));
const effects = JSON.parse(fs.readFileSync(new URL('data/effects.json', root)));
Object.assign(effects, JSON.parse(fs.readFileSync(new URL('tools/fixes/g1.json', root))));
const db = { cards: new Map(cards.map(c => [c.no, c])), effects, list: cards };
const byName = n => cards.find(c => c.name === n && !c.parallel)?.no;
function play(no, me = {}, op = {}) {
  const G = E.createScenario({ players: [{ leader: 'OP01-001', chars: [], hand: [no], deck: Array(10).fill('ST01-004'), life: 4, donActive: 10, ...me }, { leader: 'ST02-001', chars: [], hand: [], deck: Array(10).fill('ST02-004'), life: 4, ...op }], active: 0, turn: 3, ai: [true, true], sandbox: false }, db);
  const uid = Object.values(G.cards).find(x => x.no === no && x.zone === 'hand').uid;
  E.apply(G, db, 0, { type: 'play', uid });
  for (let k = 0; k < 30 && G.pending; k++) E.apply(G, db, G.pending.p, E.aiRespond(G, db, G.pending.p));
  return G;
}
const names = (G, p, z) => G.players[p][z].map(u => db.cards.get(G.cards[u].no).name);
let G = play('OP01-098', { deck: [...Array(8).fill('ST01-004'), byName('인조 악마의 열매 SMILE')] });
console.log('OP01-098 hand:', names(G, 0, 'hand'));
G = play('OP01-096', { donActive: 10 }, { chars: [{ no: 'ST02-004' }, { no: 'ST02-003' }, { no: 'ST02-002' }] });
console.log('OP01-096 opp chars left:', names(G, 1, 'chars'), 'opp trash:', names(G, 1, 'trash'));
G = play('OP04-044', {}, { chars: [{ no: 'ST02-009' }, { no: 'ST02-004' }] });
console.log('OP04-044 opp chars left:', names(G, 1, 'chars'), 'opp hand:', names(G, 1, 'hand'));
// OP01-069: KO 시 덱에서 스마일리
const sm = byName('스마일리');
G = E.createScenario({ players: [{ leader: 'OP01-001', chars: [{ no: 'OP01-069', rested: true }], hand: [], deck: [...Array(5).fill('ST01-004'), sm], life: 4, donActive: 2 }, { leader: 'ST02-001', chars: [], hand: [], deck: Array(10).fill('ST02-004'), life: 4, donActive: 5 }], active: 1, turn: 4, ai: [true, true], sandbox: false }, db);
G.cards[G.players[1].leader].don = 5;
const tgt = G.players[0].chars[0];
E.apply(G, db, 1, { type: 'attack', uid: G.players[1].leader, target: tgt });
for (let k = 0; k < 30 && G.pending; k++) E.apply(G, db, G.pending.p, E.aiRespond(G, db, G.pending.p));
console.log('OP01-069 my chars:', names(G, 0, 'chars'), 'smiley in deck:', G.players[0].deck.some(u => G.cards[u].no === sm));
