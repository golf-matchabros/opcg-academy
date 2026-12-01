import fs from 'node:fs';
const root = new URL('..', import.meta.url);
const cards = JSON.parse(fs.readFileSync(new URL('data/cards.json', root)));
const eff = JSON.parse(fs.readFileSync(new URL('data/effects.json', root)));
for (const no of process.argv[2].split(',')) {
  const c = cards.find(x => x.no === no);
  console.log('### ' + no + ' ' + c.name + ' ' + c.type + ' cost' + c.cost + ' pw' + c.power + ' [' + c.traits.join('/') + ']');
  console.log('TEXT: ' + (c.text || '').replace(/\n/g, ' / ') + (c.trigger ? ' || ' + c.trigger : ''));
  for (const [i, a] of (eff[no]?.abilities || []).entries()) console.log(' ' + i + ' ' + a.timing + ' once=' + a.oncePerTurn + ' don=' + a.donReq + ' opt=' + a.optional + ' cond=' + JSON.stringify(a.condition) + '\n   cost=' + JSON.stringify(a.cost) + '\n   steps=' + JSON.stringify(a.steps));
}
