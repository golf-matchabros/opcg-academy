// AI끼리 실제 덱으로 끝까지 대전시켜 예외·멈춤이 없는지 본다. 사용: node tools/sim-games.mjs [판수]
import fs from 'node:fs';
import * as E from '../engine/core.js';
import { practiceStep } from '../engine/practice-ai.js';
import { validateDeck } from '../engine/rules.js';
const root = new URL('..', import.meta.url);
const cards = JSON.parse(fs.readFileSync(new URL('data/cards.json', root)));
const db = { cards: new Map(cards.map(c => [c.no, c])), effects: JSON.parse(fs.readFileSync(new URL('data/effects.json', root))), list: cards };
const reg = JSON.parse(fs.readFileSync(new URL('data/regulation.json', root)));
const decks = JSON.parse(fs.readFileSync(new URL('data/decks.json', root))).filter(d => d.krLegal !== false && !validateDeck(db, reg, d));
const N = +(process.argv[2] || 40);
const res = { done: 0, over: 0, crash: [], stuck: [], turns: [] };
for (let g = 0; g < N; g++) {
  const d0 = decks[(g * 7) % decks.length], d1 = decks[(g * 13 + 5) % decks.length];
  const G = E.createGame({ decks: [d0, d1], names: ['A', 'B'], seed: 1000 + g, first: g % 2, ai: [true, true], sandbox: false }, db);
  let steps = 0, err = null;
  try {
    while (G.winner === null && steps < 4000) {
      let acted = false;
      for (const p of [0, 1]) {
        const a = (p ? practiceStep : E.aiStep)(G, db, p);
        if (!a) continue;
        E.apply(G, db, p, a); G.events = []; acted = true; steps++; break;
      }
      if (!acted) break;
    }
  } catch (e) { err = e.message + ' @turn ' + G.turn; }
  if (err) res.crash.push(`${d0.id} vs ${d1.id}: ${err}`);
  else if (G.winner === null) res.stuck.push(`${d0.id} vs ${d1.id}: turn ${G.turn} phase ${G.phase} pending ${G.pending?.type}`);
  else { res.over++; res.turns.push(G.turn); }
  res.done++;
}
console.log('games', res.done, 'finished', res.over, 'avg turns', (res.turns.reduce((a, b) => a + b, 0) / Math.max(1, res.turns.length)).toFixed(1));
console.log('crash', res.crash.length, res.crash.slice(0, 10).join('\n'));
console.log('stuck', res.stuck.length, res.stuck.slice(0, 10).join('\n'));
