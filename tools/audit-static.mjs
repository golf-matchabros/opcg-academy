// 정적 검수: 카드 원문과 해석된 효과(DSL)를 비교해 빠진 효과·키워드·조건을 찾는다.
// 사용: node tools/audit-static.mjs [출력.json]
import fs from 'node:fs';
import * as E from '../engine/core.js';

const cards = JSON.parse(fs.readFileSync(new URL('../data/cards.json', import.meta.url)));
const effects = JSON.parse(fs.readFileSync(new URL('../data/effects.json', import.meta.url)));
const db = { cards: new Map(cards.map(c => [c.no, c])), effects, list: cards };
const bases = cards.filter(c => !c.parallel);

const TIMING_MARK = [
  ['【등장 시】', 'onPlay'], ['【기동: 메인】', 'activateMain'], ['【어택 시】', 'whenAttacking'], ['【블록 시】', 'onBlock'],
  ['【KO 시】', 'onKO'], ['【자신의 턴 종료 시】', 'endOfYourTurn'], ['【상대의 턴 종료 시】', 'endOfOppTurn'], ['【상대의 어택 시】', 'onOppAttack'],
  ['【메인】', 'main'], ['【카운터】', 'counter'], ['【트리거】', 'trigger'],
];
const KW_MARK = [['【블로커】', 'blocker'], ['【속공】', 'rush'], ['【더블 어택】', 'doubleAttack'], ['【배니시】', 'banish']];
const doCount = {}, timingCount = {};
const issues = [];
for (const c of bases) {
  const eff = E.effectsOf(db, c.no);
  const text = (c.text || '') + '\n' + (c.trigger || '');
  const add = (kind, detail) => issues.push({ no: c.no, name: c.name, set: c.no.split('-')[0], kind, detail });
  const timings = new Set(eff.abilities.map(a => a.timing));
  for (const a of eff.abilities) { timingCount[a.timing] = (timingCount[a.timing] || 0) + 1; for (const s of [...(a.steps || []), ...(a.cost || [])]) { doCount[s.do] = (doCount[s.do] || 0) + 1; if (s.do === 'manual') add('manualStep', s.text || a.src); } }
  if ((eff.coverage ?? 1) < 0.999) add('lowCoverage', `${Math.round((eff.coverage ?? 0) * 100)}%`);
  for (const u of eff.unparsed || []) add('unparsed', u);
  for (const [mark, t] of TIMING_MARK) {
    // 【카운터】는 이벤트의 카운터 타이밍만 (캐릭터 '카운터' 수치는 별개)
    if (text.includes(mark) && !timings.has(t) && !(t === 'activateMain' && timings.has('activateMain'))) {
      if (mark === '【트리거】' && c.trigger && timings.has('trigger')) continue;
      // 다른 카드에게 부여하는 키워드 문장(예: "【블로커】를 얻는다")은 제외하지 않고 기록만
      add('timingMissing', `${mark} → ${t}`);
    }
  }
  const kws = new Set(eff.keywords || []);
  for (const [mark, k] of KW_MARK) {
    const own = new RegExp('^' + mark.replace(/[【】]/g, m => '\\' + m)).test((c.text || '').trim()) || (c.text || '').split('\n').some(l => l.trim().startsWith(mark));
    if (own && !kws.has(k) && !eff.abilities.some(a => (a.steps || []).some(s => s.keyword === k || s.kw === k))) add('keywordMissing', mark);
  }
  const donMarks = [...text.matchAll(/【두웅!!\s*[x×]\s*(\d+)】/g)].map(m => +m[1]);
  for (const n of donMarks) if (!eff.abilities.some(a => a.donReq === n) && !(eff.keywords || []).length) add('donReqMissing', `【두웅!!×${n}】`);
  if (/【턴 ?1회】/.test(text) && !eff.abilities.some(a => a.oncePerTurn)) add('oncePerTurnMissing', '【턴 1회】');
  if (c.type === 'event' && !timings.size && text.trim()) add('eventNoTiming', text.slice(0, 60));
}
const byKind = {};
for (const i of issues) byKind[i.kind] = (byKind[i.kind] || 0) + 1;
const out = process.argv[2];
if (out) fs.writeFileSync(out, JSON.stringify(issues, null, 1));
console.log('cards', bases.length, 'effects', Object.keys(effects).length);
console.log('issues by kind', byKind);
console.log('cards with issues', new Set(issues.map(i => i.no)).size);
console.log('timings', timingCount);
console.log('do', Object.entries(doCount).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ':' + v).join(' '));
