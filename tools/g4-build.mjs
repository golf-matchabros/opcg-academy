// g4 수정본 생성: data/effects.json 항목을 복사해 해석 실패한 조건(raw만 있는 조건)을 엔진 조건으로 바꾼다.
import fs from 'node:fs';
const root = new URL('..', import.meta.url);
const effects = JSON.parse(fs.readFileSync(new URL('data/effects.json', root)));
const RAW = {
  '자신의 부여되어 있는 두웅!!이 있을 경우': { hasAttachedDon: true },
  '자신의 부여되어 두웅!!이 있을 경우': { hasAttachedDon: true },
  '자신의 리더가 『로저 해적단』을 포함한 특징을 가지고, 자신의 부여되어 있는 두웅!!이 있을 경우': { and: [{ leaderTraitContains: '로저 해적단' }, { hasAttachedDon: true }] },
  '자신의 리더가 「골 D. 로저」이고, 자신의 부여되어 있는 두웅!!이 있을 경우': { and: [{ leaderName: '골 D. 로저' }, { hasAttachedDon: true }] },
  '자신의 리더가 청색을 포함한 경우': { leaderColor: 'blue' },
  '자신의 라이프 수가 상대의 라이프 수 이하인 경우': { g4_lifeAtMostOpp: true },
  '자신의 트래시에 이벤트가 4장 이상인 경우': { g4_trashEventsAtLeast: 4 },
  '자신의 리더가 「보아 행콕」 또는 다색인 경우': { or: [{ leaderName: '보아 행콕' }, { leaderMulticolor: true }] },
  '자신의 「케이미」가 있을 경우': { charCountAtLeast: { filter: { name: '케이미' }, n: 1 } },
  '자신의 부여된 두웅!!이 합계 3장 이상인 경우': { g4_attachedDonAtLeast: 3 },
  '자신의 레스트 상태인 카드가 8장 이상인 경우': { g4_restedCardsAtLeast: 8 },
};
const out = {}; const changed = [];
const fix = cond => {
  if (!cond || typeof cond !== 'object') return cond;
  if (cond.raw && Object.keys(cond).length === 1 && RAW[cond.raw]) return { ...RAW[cond.raw], raw: cond.raw };
  for (const k of ['and', 'or']) if (Array.isArray(cond[k])) cond[k] = cond[k].map(fix);
  if (cond.not) cond.not = fix(cond.not);
  return cond;
};
for (const [no, e] of Object.entries(effects)) {
  if (!/^OP1[123]-/.test(no)) continue;
  const before = JSON.stringify(e);
  const x = JSON.parse(before);
  for (const a of x.abilities || []) {
    a.condition = fix(a.condition);
    for (const s of [...(a.steps || []), ...(a.cost || [])]) if (s.condition) s.condition = fix(s.condition);
  }
  if (JSON.stringify(x) !== before) { out[no] = x; changed.push(no); }
}
// 개별 수정
const set = (no, f) => { const x = out[no] || JSON.parse(JSON.stringify(effects[no])); f(x); out[no] = x; if (!changed.includes(no)) changed.push(no); };
// 「자신의 캐릭터 또는 「실버즈 레일리」 1장까지의 파워 +2000」(이번 배틀 동안)
const rayleighPlus = { do: 'power', target: { side: 'self', zone: 'leaderOrCharacter', count: 1, upTo: true, filter: { anyOf: [{ type: 'character' }, { name: ['실버즈 레일리'] }] } }, amount: 2000, duration: 'battle' };
const replaceManual = (x, timing, text, step) => { for (const a of x.abilities) if (a.timing === timing) a.steps = a.steps.map(s => s.do === 'manual' && s.text === text ? JSON.parse(JSON.stringify(step)) : s); x.coverage = 1; };
for (const no of ['OP12-016', 'OP12-018', 'OP12-019']) set(no, x => replaceManual(x, 'counter', '자신의 캐릭터 또는 「실버즈 레일리」 1장까지의 파워 +2000', rayleighPlus));
// OP12-018: 두웅!!을 레스트한 경우에만 상대 리더와 모든 캐릭터 -1000
set('OP12-018', x => { const st = x.abilities.find(a => a.timing === 'counter').steps; const last = st[st.length - 1]; if (last.do === 'power' && !last.condition) last.condition = { ifPrevDone: true }; });
// ---------- 2차 수정 ----------
const ab = (x, timing, k = 0) => x.abilities.filter(a => a.timing === timing)[k];
const done = x => { x.coverage = 1; x.unparsed = []; };
// 코스트 선언 후 상대 덱 공개: 선언 단계 뒤의 '같은 경우' 단계를 then으로 묶는다
const declare = (no, timing, thenCount) => set(no, x => {
  const a = ab(x, timing); const i = a.steps.findIndex(s => s.do === 'manual' && /임의의 코스트를 선언/.test(s.text || ''));
  const then = a.steps.slice(i + 1, i + 1 + thenCount).map(s => { const t = { ...s }; delete t.condition; return t; });
  a.steps = [...a.steps.slice(0, i), { do: 'g4_declareReveal', then }, ...a.steps.slice(i + 1 + thenCount)]; done(x);
});
declare('OP11-066', 'activateMain', 1);
declare('OP11-073', 'onOppAttack', 1);
declare('OP11-074', 'activateMain', 1);
declare('OP11-079', 'counter', 1);
declare('OP11-081', 'main', 1);
// OP11-071: 적중하면 드로우 1장과 두웅!! 1장 액티브 추가 둘 다 (기존 데이터는 두웅!! 추가가 무조건이었음)
declare('OP11-071', 'activateMain', 2);
// 상대 덱 위 1장을 본다
set('OP11-062', x => { for (const a of x.abilities) a.steps = a.steps.map(s => s.do === 'manual' && /덱 위에서 1장을 본다/.test(s.text) ? { do: 'g4_lookOppTop' } : s); done(x); });
set('OP11-070', x => { const a = ab(x, 'activateMain'); a.steps = [{ do: 'g4_lookOppTop' }]; done(x); });
// '그 카드' 참조
for (const no of ['OP11-059', 'OP12-098']) set(no, x => { const a = ab(x, 'counter'); a.steps[0] = { ...a.steps[0], do: 'g4_power' }; const m = a.steps.findIndex(s => s.do === 'manual'); a.steps[m] = { do: 'g4_lastPower', amount: 2000, duration: 'battle', condition: a.steps[m].condition }; done(x); });
set('OP12-077', x => { const a = ab(x, 'main'); a.steps = [{ do: 'g4_power', target: { side: 'self', zone: 'leaderOrCharacter', count: 1, upTo: true, filter: { name: ['트라팔가 로'] } }, amount: 2000, duration: 'turn' }, { do: 'g4_lastGrant', keyword: 'blockerDisabled', duration: 'turn' }]; done(x); });
set('OP12-016', x => { const a = ab(x, 'main'); a.cost = a.cost.map(c => c.do === 'attachDon' ? { ...c, do: 'g4_attachDon' } : c); a.steps = [{ do: 'g4_lastGrant', keyword: 'blockerDisabled', duration: 'turn' }]; done(x); });
// 상대가 하는 행동
set('OP11-091', x => { ab(x, 'onPlay').steps = [{ do: 'g4_oppTrashToDeckBottom', n: 3, filter: { type: 'event' } }]; done(x); });
set('OP11-072', x => { const a = ab(x, 'activateMain'); a.steps[0] = { do: 'g4_oppTrashToDeckBottom', n: 2, filter: {} }; done(x); });
set('OP12-075', x => { const a = ab(x, 'onPlay'); a.steps[1] = { do: 'g4_oppMayAddDon', n: 1, state: 'active' }; done(x); });
set('OP13-119', x => { const a = ab(x, 'onPlay'); a.steps[2] = { do: 'g4_oppPlayFromHand', filter: { costMax: 4 }, condition: { ifPrevDone: true } }; done(x); });
// 선택형·합계·대체
set('OP11-050', x => { const a = ab(x, 'whenAttacking'); const t = { side: 'both', zone: 'character', count: 1, upTo: true, filter: { costMax: 1 } }; a.steps = [{ do: 'choose', options: [[{ do: 'bounce', target: t }], [{ do: 'toDeckBottom', target: t }]] }]; done(x); });
set('OP13-035', x => { ab(x, 'endOfYourTurn').steps = [{ do: 'choose', options: [[{ do: 'setDonActive', n: 1 }], [{ do: 'setActive', target: { side: 'self', zone: 'character', count: 1, upTo: false, filter: {}, thisCard: true } }]] }]; done(x); });
set('OP11-021', x => { ab(x, 'endOfYourTurn').steps = [{ do: 'setActive', target: { side: 'self', zone: 'character', count: 1, upTo: true, filter: { traitAny: ['어인족', '인어족'], state: 'rested' } } }, { do: 'setDonActive', n: 1 }]; done(x); });
set('OP12-037', x => { ab(x, 'main').steps = [{ do: 'g4_restCharsOrDon', n: 2 }]; done(x); });
set('OP12-096', x => { const a = ab(x, 'main'); const big = { charCountAtLeast: { n: 1, filter: { costMin: 8 } } };
  a.steps = [{ do: 'ko', target: { side: 'opp', zone: 'character', count: 1, upTo: true, filter: { costMax: 6 } }, condition: big }, { do: 'ko', target: { side: 'opp', zone: 'character', count: 1, upTo: true, filter: { costMax: 4 } }, condition: { not: big } }]; done(x); });
set('OP11-054', x => { ab(x, 'onPlay').steps = [{ do: 'draw', n: 3 }, { do: 'g4_handToDeckTopOrBottom', n: 2 }]; done(x); });
// 잘못 나뉜 덱 서치
const srch = (look, take, filter) => ({ do: 'search', look, filter, take, reveal: true, dest: 'hand', rest: 'bottom' });
set('OP12-014', x => { ab(x, 'onPlay').steps = [srch(5, 1, { anyOf: [{ name: ['몽키 D. 루피'] }, { type: 'event', color: 'red' }] })]; done(x); });
set('OP12-017', x => { ab(x, 'main').steps = [srch(4, 1, { anyOf: [{ type: 'event', color: 'red' }, { type: 'character', costMin: 3 }] })]; done(x); });
set('OP12-116', x => { ab(x, 'main').steps = [srch(5, 2, { anyOf: [{ type: 'character', trait: '샨도라의 전사' }, { name: ['몽블랑 노랜드'] }] })]; done(x); });
set('OP12-058', x => { ab(x, 'main').steps = [{ do: 'g4_revealTopPlay', filter: { costMax: 9, traitContains: '흰 수염 해적단' }, grant: 'rush', duration: 'turn' }]; done(x); });
// 패에서 등장
set('OP11-022', x => { ab(x, 'activateMain').steps = [{ do: 'g4_playFromHandDonCap', filter: { anyOf: [{ trait: '해왕류' }, { name: ['메가로'] }] } }]; done(x); });
set('OP13-099', x => { ab(x, 'activateMain').steps = [{ do: 'g4_playFromHandDonCap', filter: { color: 'black', trait: '오로성' } }]; done(x); });
set('OP12-056', x => { ab(x, 'onPlay').steps = [{ do: 'play', from: 'hand', n: 1, upTo: true, filter: { type: 'character', notName: ['몽키 D. 가프'], powerMax: 8000, color: 'blue', trait: '해군' } }]; done(x); });
// 비용
set('OP13-007', x => { const a = ab(x, 'activateMain'); a.cost = [{ do: 'g4_attachDon', n: 1, state: 'active', target: { side: 'self', zone: 'leaderOrCharacter', count: 1, upTo: false, filter: {} } }, ...a.cost.filter(c => c.do !== 'manual')]; done(x); });
set('OP13-079', x => { const a = ab(x, 'activateMain'); a.cost = [{ do: 'g4_trashCharOrHand', trait: '천룡인', optional: true }]; done(x); });
// '…뿐이라면' 조건
set('OP11-043', x => { const a = ab(x, 'onOppAttack'); a.condition = { g4_onlyCharsWithTrait: '제르마' }; a.optional = true; a.steps = a.steps.filter(s => s.do !== 'manual'); done(x); });
set('OP13-095', x => { ab(x, 'onPlay').steps = [{ do: 'ko', target: { side: 'opp', zone: 'character', count: 2, upTo: true, filter: { baseCostMax: 3 } }, condition: { g4_onlyCharsWithTrait: '천룡인' } }]; done(x); });
set('OP13-097', x => { ab(x, 'main').steps = [{ do: 'ko', target: { side: 'opp', zone: 'character', count: 1, upTo: true, filter: { baseCostMax: 6 } }, condition: { g4_onlyCharsWithTrait: '천룡인' } }]; done(x); });
set('OP11-095', x => { const a = ab(x, 'onPlay'); a.steps = a.steps.map(s => s.condition?.raw === '코스트 9 이상인 캐릭터가 있을 경우' ? { ...s, condition: { g4_anyCharCostAtLeast: 9, raw: s.condition.raw } } : s); done(x); });
fs.writeFileSync(new URL('tools/fixes/g4.json', root), JSON.stringify(out, null, 1));
console.log('changed', changed.length, changed.join(' '));
