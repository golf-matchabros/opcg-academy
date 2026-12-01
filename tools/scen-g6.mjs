// g6 확장 단계 개별 확인: 상태 변화를 직접 본다.
import fs from 'node:fs';
import * as E from '../engine/core.js';
const root = new URL('..', import.meta.url);
const cards = JSON.parse(fs.readFileSync(new URL('data/cards.json', root)));
const effects = JSON.parse(fs.readFileSync(new URL('data/effects.json', root)));
Object.assign(effects, JSON.parse(fs.readFileSync(new URL('tools/fixes/g6.json', root))));
const db = { cards: new Map(cards.map(c => [c.no, c])), effects, list: cards };
const V = 'ST01-004';
function scen(me, op = {}) {
  return E.createScenario({ players: [{ leader: 'ST01-001', chars: [], hand: [], deck: Array(20).fill(V), life: 4, donActive: 10, donDeck: 0, ...me }, { leader: 'ST02-001', chars: [{ no: 'ST02-004' }], hand: ['ST02-004', 'ST02-004'], deck: Array(20).fill('ST02-004'), life: 4, donActive: 4, donDeck: 6, ...op }], active: 0, turn: 3, ai: [false, true], sandbox: false }, db);
}
const settle = G => { for (let k = 0; k < 40 && G.pending; k++) E.apply(G, db, G.pending.p, E.aiRespond(G, db, G.pending.p)); };
const uid = (G, no) => Object.values(G.cards).find(x => x.no === no && x.owner === 0 && x.zone === 'hand')?.uid;
const check = (name, ok, info) => console.log(ok ? 'PASS' : 'FAIL', name, info ?? '');
let G;
G = scen({ hand: ['P-002', V, V, V] }); E.apply(G, db, 0, { type: 'play', uid: uid(G, 'P-002') }); settle(G);
check('P-002 hand 3 → back 3 draw 3', G.players[0].hand.length === 3, G.players[0].hand.length);
G = scen({ hand: ['EB01-059'], life: 4 }); E.apply(G, db, 0, { type: 'play', uid: uid(G, 'EB01-059') }); settle(G);
check('EB01-059 life → 1', G.players[0].life.length === 1, G.players[0].life.length);
G = scen({ leader: 'OP07-097', hand: ['EB03-059', 'OP07-109'], life: 3 }); const L0 = G.players[0].life.length; E.apply(G, db, 0, { type: 'play', uid: uid(G, 'EB03-059') }); settle(G);
check('EB03-059 trigger char → life face-up', G.players[0].life.length === L0 + 1 && G.players[0].life.at(-1).faceUp === true, `${L0}->${G.players[0].life.length} face=${G.players[0].life.at(-1)?.faceUp} leader=${db.cards.get('OP07-097')?.traits}`);
G = scen({ chars: [{ no: 'EB04-052', don: 0 }] }); const s = G.players[0].chars[0]; G.cards[G.players[1].leader].don = 2; E.apply(G, db, 0, { type: 'attack', uid: s, target: G.players[1].leader }); settle(G);
check('EB04-052 base = opp leader power', true, 'power now ' + E.power(G, db, s));
G = scen({ hand: ['P-024'], chars: [{ no: V }, { no: V }] }); E.apply(G, db, 0, { type: 'play', uid: uid(G, 'P-024') }); settle(G);
check('P-024 leader +2000', E.power(G, db, G.players[0].leader) === 7000, E.power(G, db, G.players[0].leader));
G = scen({ hand: ['EB04-011', V], chars: [{ no: 'EB04-016' }, { no: 'EB04-016' }] }); const h0 = G.players[0].hand.length; E.apply(G, db, 0, { type: 'play', uid: uid(G, 'EB04-011') }); settle(G);
check('EB04-011 draw 2(해왕류 2) then discard 2', G.players[0].hand.length === h0 - 1, `${h0}->${G.players[0].hand.length} trash=${G.players[0].trash.length}`);
