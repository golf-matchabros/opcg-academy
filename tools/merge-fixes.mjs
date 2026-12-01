// tools/fixes/*.json(카드별 효과 수정)을 data/effects.json에 합친다. 같은 카드가 두 파일에 있으면 중단한다.
import fs from 'node:fs';
const root = new URL('..', import.meta.url);
const effPath = new URL('data/effects.json', root);
const raw = fs.readFileSync(effPath, 'utf8');
const eff = JSON.parse(raw);
const dir = new URL('tools/fixes/', root);
const seen = {};
let n = 0;
for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.json')).sort()) {
  const fixes = JSON.parse(fs.readFileSync(new URL(f, dir)));
  for (const [no, entry] of Object.entries(fixes)) {
    if (seen[no]) throw new Error(`${no}가 ${seen[no]}와 ${f}에 모두 있어요`);
    seen[no] = f; eff[no] = entry; n++;
  }
}
const pretty = raw.slice(0, 200).includes('\n');
fs.writeFileSync(effPath, pretty ? JSON.stringify(eff, null, 1) : JSON.stringify(eff));
console.log('merged', n, 'cards into data/effects.json');
