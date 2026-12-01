import fs from 'node:fs';
const root = new URL('..', import.meta.url);
const cards = JSON.parse(fs.readFileSync(new URL('data/cards.json', root)));
const eff = JSON.parse(fs.readFileSync(new URL('data/effects.json', root)));
for (const no of process.argv.slice(2)) {
  const c = cards.find(x => x.no === no);
  console.log('##', no, c.name, c.type, c.cost, c.power, '|', (c.text || '').replace(/\n/g, ' '), c.trigger ? '| T: ' + c.trigger : '');
  for (const [i, a] of (eff[no]?.abilities || []).entries()) console.log(' ', i, a.timing, 'cond=', JSON.stringify(a.condition), 'cost=', JSON.stringify(a.cost), 'steps=', JSON.stringify(a.steps).slice(0, 400));
}
