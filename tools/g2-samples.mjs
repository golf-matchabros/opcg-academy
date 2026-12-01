import fs from 'node:fs';
const e = JSON.parse(fs.readFileSync(new URL('../data/effects.json', import.meta.url)));
const want = (process.argv[2] || 'ko,rest,discard,play,thisToHand,power,grant,costMod,attachDon,lookLife,addLife').split(',');
const seen = {};
for (const [no, v] of Object.entries(e)) for (const a of v.abilities || []) for (const s of [...(a.steps || []), ...(a.cost || [])]) {
  if (!want.includes(s.do)) continue;
  const key = s.do + JSON.stringify(Object.keys(s).sort()) + JSON.stringify(s.target && Object.keys(s.target.filter || {}));
  if (seen[key]) continue; seen[key] = 1;
  console.log(no, s.do, JSON.stringify(s).slice(0, 260));
}
