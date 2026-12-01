import fs from 'node:fs';
const e = JSON.parse(fs.readFileSync(new URL('../data/effects.json', import.meta.url)));
for (const n of process.argv.slice(2)) console.log(n, JSON.stringify(e[n]));
