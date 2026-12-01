import fs from 'node:fs';
const root = new URL('..', import.meta.url);
const e = JSON.parse(fs.readFileSync(new URL('data/effects.json', root)));
Object.assign(e, JSON.parse(fs.readFileSync(new URL('tools/fixes/g3.json', root))));
const cards = new Map(JSON.parse(fs.readFileSync(new URL('data/cards.json', root))).map(c => [c.no, c]));
for (const no of process.argv.slice(2)) {
  const c = cards.get(no);
  console.log('### ' + no + ' ' + c.name + ' | ' + (c.text || '').replace(/\n/g, ' ') + (c.trigger ? ' || ' + c.trigger : ''));
  (e[no]?.abilities || []).forEach((a, i) => { const s = JSON.stringify({ t: a.timing, cost: a.cost, cond: a.condition, steps: a.steps }); if (/manual|raw/.test(s)) console.log(' [' + i + '] ' + s.slice(0, 900)); });
}
