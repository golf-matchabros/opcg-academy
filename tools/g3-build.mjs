// g3 수정본 생성: data/effects.json의 항목을 복사해 확인 불가 조건(raw)을 엔진이 판정할 수 있는 조건으로 바꾼다.
// 사용: node tools/g3-build.mjs  → tools/fixes/g3.json 작성
import fs from 'node:fs';
const root = new URL('..', import.meta.url);
const effects = JSON.parse(fs.readFileSync(new URL('data/effects.json', root)));
const COND = {
  '자신의 「체스」가 있을 경우': { charCountAtLeast: { n: 1, filter: { name: '체스' } } },
  '자신의 「쿠로마리모」가 없을 경우': { charCountAtMost: { n: 0, filter: { name: '쿠로마리모' } } },
  '상대의 레스트 상태인 카드가 7장 이상인 경우': { g3_oppRestedCardsAtLeast: 7 },
  '자신의 리더가 《밍크족》 특징을 가지고, 상대의 레스트 상태인 카드가 7장 이상인 경우': { and: [{ leaderTrait: '밍크족' }, { g3_oppRestedCardsAtLeast: 7 }] },
  '자신의 리더가 《백수 해적단》 특징을 가지고, 자신 필드의 두웅!!이 10장인 경우': { and: [{ leaderTrait: '백수 해적단' }, { donFieldAtLeast: 10 }] },
  '상대 필드에 두웅!!이 5장 이상인 경우': { oppDonFieldAtLeast: 5 },
  '자신의 캐릭터인 다른 「블랙마리아」가 없을 경우': { charCountAtMost: { n: 0, filter: { name: '블랙마리아', notThis: true } } },
  '이 캐릭터가 등장한 턴인 경우': { g3_playedThisTurn: true },
  '자신의 패가 상대의 패보다 3장 이상 적은 경우': { g3_handFewerThanOppBy: 3 },
  '자신의 리더가 《검은 수염 해적단》 특징을 가지고, 이 캐릭터가 등장한 턴인 경우': { and: [{ leaderTrait: '검은 수염 해적단' }, { g3_playedThisTurn: true }] },
  '자신의 「록」이 없을 경우': { charCountAtMost: { n: 0, filter: { name: '록' } } },
  '자신의 파워 6000 이상인 캐릭터가 1장 이하인 경우': { charCountAtMost: { n: 1, filter: { powerMin: 6000 } } },
  '자신의 「스카치」가 없을 경우': { charCountAtMost: { n: 0, filter: { name: '스카치' } } },
  '코스트 8 이상인 캐릭터가 있을 경우': { g3_anyCharCostAtLeast: 8 },
  '자신의 캐릭터가 상대의 캐릭터보다 2장 이상 적을 경우': { g3_charsFewerThanOppBy: 2 },
  '자신의 라이프 수가 상대의 라이프 수 이하인 경우': { g3_lifeAtMostOpp: true },
  '자신의 리더가 《빨간 머리 해적단》 특징을 가지거나 「우타」인 경우': { or: [{ leaderTrait: '빨간 머리 해적단' }, { leaderName: '우타' }] },
  '자신의 레스트 상태인 카드가 6장 이상인 경우': { g3_ownRestedCardsAtLeast: 6 },
  '자신의 코스트 5 이상인 캐릭터가 5장이 없을 경우': { not: { charCountAtLeast: { n: 5, filter: { costMin: 5 } } } },
  '자신의 리더가 《샨도라의 전사》 특징을 가지고, 자신의 캐릭터인 「카르가라」가 있을 경우': { and: [{ leaderTrait: '샨도라의 전사' }, { charCountAtLeast: { n: 1, filter: { name: '카르가라' } } }] },
};
const out = {}, used = new Set();
const fix = v => {
  if (Array.isArray(v)) return v.map(fix);
  if (v && typeof v === 'object') {
    const keys = Object.keys(v);
    if (keys.length === 1 && keys[0] === 'raw' && COND[v.raw]) { used.add(v.raw); return { ...COND[v.raw], raw: v.raw }; }
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fix(x)]));
  }
  return v;
};
const prefixes = ['OP08', 'OP09', 'OP10', ...Array.from({ length: 17 }, (_, i) => 'ST' + (13 + i))];
for (const [no, entry] of Object.entries(effects)) {
  if (!prefixes.includes(no.split('-')[0])) continue;
  const before = JSON.stringify(entry), after = fix(entry);
  if (JSON.stringify(after) !== before) out[no] = after;
}
// ---- 2차: 미지원(manual) 단계를 확장 단계(g3_*)나 기존 DSL로 교체 ----
const T = (side, zone, count, upTo, filter = {}, extra = {}) => ({ side, zone, count, upTo, filter, ...extra });
const thisChar = T('self', 'character', 1, false, {}, { thisCard: true });
const WB = { trait: '흰 수염 해적단' };
const PATCH = {
  // 덱 위 공개 후 판정
  'ST22-003': { 0: ab => ({ ...ab, condition: null, steps: [{ do: 'g3_revealTopIf', filter: WB, then: ab.steps }] }) },
  'ST22-006': { 0: ab => ({ ...ab, condition: null, steps: [{ do: 'g3_revealTopIf', filter: WB, then: ab.steps }] }) },
  'ST22-007': { 0: ab => ({ ...ab, condition: null, steps: [{ do: 'g3_revealTopIf', filter: WB, then: ab.steps }] }) },
  'ST22-012': { 1: ab => ({ ...ab, condition: null, steps: [{ do: 'g3_revealTopIf', filter: WB, then: ab.steps }] }) },
  'ST22-016': { 0: ab => ({ ...ab, condition: null, steps: [{ do: 'g3_revealTopIf', filter: WB, then: ab.steps }] }) },
  'ST17-001': { 0: ab => ({ ...ab, condition: null, steps: [{ do: 'g3_revealTopIf', filter: { trait: '왕의 부하 칠무해' }, then: ab.steps }] }) },
  // 라이프 맨 위 공개 후 등장
  'ST13-007': { 0: ab => ({ ...ab, condition: null, steps: [{ do: 'g3_revealLifeTopPlay', filter: { name: '사보', costMin: 5, costMax: 5, type: 'character' } }, ab.steps[1]] }) },
  'ST13-010': { 0: ab => ({ ...ab, condition: null, steps: [{ do: 'g3_revealLifeTopPlay', filter: { name: '포트거스 D. 에이스', costMin: 5, costMax: 5, type: 'character' } }, ab.steps[1]] }) },
  'ST13-014': { 0: ab => ({ ...ab, condition: null, steps: [{ do: 'g3_revealLifeTopPlay', filter: { name: '몽키 D. 루피', costMin: 5, costMax: 5, type: 'character' } }, ab.steps[1]] }) },
  // 두웅!! 1장 이상 되돌리기(선택 비용)
  ...Object.fromEntries(['OP09-065', 'OP09-068', 'OP09-070', 'OP09-073', 'OP09-076', 'OP09-119'].map(no => [no, { 0: ab => ({ ...ab, optional: true, cost: [{ do: 'g3_returnDonAtLeast', min: 1 }] }) }])),
  // 덱 위/아래 선택
  'OP08-002': { 0: ab => ({ ...ab, steps: [{ do: 'draw', n: 1 }, { do: 'g3_handToDeckTopOrBottom', n: 1 }, ab.steps[1]] }) },
  'OP08-050': { 0: ab => ({ ...ab, steps: [{ do: 'draw', n: 2 }, { do: 'g3_handToDeckTopOrBottom', n: 2 }] }) },
  'OP08-049': { 0: ab => ({ ...ab, steps: [{ do: 'g3_revealTopTopOrBottom' }, { do: 'g3_ifRevealed', filter: WB, then: [{ ...ab.steps[1], condition: undefined }] }] }) },
  // 라이프 추가·정리
  'OP09-104': { 0: ab => ({ ...ab, steps: [{ do: 'g3_handToLife', filter: { trait: '혁명군', type: 'character' }, faceUp: true, upTo: true }, ab.steps[1]] }) },
  'OP10-103': { 0: ab => ({ ...ab, steps: [{ do: 'g3_handToLife', filter: { trait: '초신성', type: 'character' }, faceUp: true, upTo: true }] }) },
  'OP10-107': { 0: ab => ({ ...ab, steps: [{ do: 'g3_handToLife', filter: { trait: '초신성', type: 'character', costMin: 5, costMax: 5 }, faceUp: true, upTo: true }] }) },
  'ST13-005': { 0: ab => ({ ...ab, steps: [{ do: 'g3_handToLife', filter: { type: 'character', costMin: 5, costMax: 5 }, faceUp: false, upTo: false, reveal: true }] }) },
  'ST13-001': { 0: ab => ({ ...ab, optional: true, cost: [{ do: 'g3_charToLife', filter: { costMin: 3, powerMin: 7000 }, faceUp: true }] }) },
  'ST13-002': { 1: ab => ({ ...ab, steps: [{ do: 'g3_trashFaceUpLife' }] }) },
  'ST13-004': { 0: ab => ({ ...ab, steps: [ab.steps[0], { do: 'g3_lifeOneToDeckTop' }] }) },
  'ST13-016': { 0: ab => ({ ...ab, steps: [{ do: 'g3_lifeOneToDeckTop' }] }) },
  'ST13-008': { 0: ab => ({ ...ab, optional: true, cost: [{ do: 'trashLife', n: 1, side: 'self', from: 'topOrBottom' }] }) },
  'OP09-101': { 0: ab => ({ ...ab, optional: true, cost: [{ do: 'g3_oppCharToLifeTopOrBottom', filter: { costMax: 3 } }] }) },
  // 등장
  'OP08-062': { 0: ab => ({ ...ab, steps: [{ do: 'g3_playFromHandDyn', filter: { name: '샬롯 카타쿠리', costMin: 3, type: 'character' }, costMaxFrom: 'oppDon' }] }) },
  'OP08-098': { 0: ab => ({ ...ab, steps: [{ do: 'g3_playFromHandDyn', filter: { trait: '샨도라의 전사', type: 'character' }, costMaxFrom: 'ownDon' }, { ...ab.steps[1], condition: { ifPrevDone: true } }] }) },
  'OP08-071': { 0: ab => ({ ...ab, steps: [{ do: 'g3_playFromDeck', filter: { name: '타마고 남작', costMax: 4, type: 'character' } }, { do: 'shuffle' }] }) },
  'OP08-073': { 0: ab => ({ ...ab, steps: [{ do: 'g3_playFromDeck', filter: { name: '닭 백작', costMax: 6, type: 'character' } }, { do: 'shuffle' }] }) },
  'OP09-046': { 0: ab => ({ ...ab, steps: [{ do: 'play', from: 'hand', filter: { costMax: 5, traitAny: ['크로스 길드', '바로크 워크스'], type: 'character' }, n: 1, upTo: true, state: 'active' }] }) },
  // KO·파워·되돌리기
  'OP08-102': { 0: ab => ({ ...ab, steps: [{ do: 'g3_koOppCostAtMostLife' }] }) },
  'OP08-118': { 0: ab => ({ ...ab, steps: [{ do: 'g3_powerSplit', amounts: [-3000, -2000], duration: 'untilOppTurnEnd' }, ab.steps[1]] }) },
  'OP09-018': { 0: ab => ({ ...ab, steps: [{ do: 'g3_koPowerBudget', n: 2, budget: 4000 }] }) },
  'OP09-058': { 0: ab => ({ ...ab, steps: [{ do: 'bounce', target: T('opp', 'character', 1, false, { costMax: 6 }, { chooser: 'opp' }) }] }) },
  'OP10-098': {
    0: ab => ({ ...ab, steps: [{ do: 'ko', target: T('opp', 'character', 1, true, { baseCostMax: 6 }) }, { do: 'ko', target: T('opp', 'character', 1, true, { costMax: 4 }) }] }),
    1: ab => ({ ...ab, steps: [{ do: 'negate', target: T('opp', 'leader', 1, true), duration: 'turn' }, { do: 'negate', target: T('opp', 'character', 1, true), duration: 'turn' }] }),
  },
  // 두웅!!·키워드
  'OP08-001': { 0: ab => ({ ...ab, steps: [{ do: 'g3_attachDonEach', count: 3, filter: { traitAny: ['동물', '드럼 왕국'] } }] }) },
  'OP09-084': { 0: ab => ({ ...ab, steps: [{ do: 'choose', options: ['doubleAttack', 'banish', 'blocker'].map(k => [{ do: 'grant', target: thisChar, keyword: k, duration: 'untilOppTurnEnd' }]), labels: ['【더블 어택】', '【배니시】', '【블로커】'] }] }) },
  'OP10-099': { 0: ab => ({ ...ab, steps: [{ do: 'g3_activeAndGrant', filter: { costMin: 3, costMax: 8, trait: '초신성' }, keyword: 'blocker', duration: 'untilOppTurnEnd' }] }) },
  'ST21-003': { 0: ab => ({ ...ab, steps: [{ do: 'grant', target: T('self', 'character', 1, true, { powerMin: 6000, trait: '밀짚모자 일당' }), keyword: 'unblockable', duration: 'turn' }] }) },
  'ST26-002': { 0: ab => ({ ...ab, steps: [{ do: 'choose', options: [[{ do: 'rest', target: T('opp', 'character', 1, true, { costMax: 1 }) }], [{ do: 'restDon', side: 'opp', n: 1 }]], labels: ['코스트 1 이하 캐릭터 레스트', '상대 두웅!! 1장 레스트'] }] }) },
  // 비용·공개
  'ST19-005': { 0: ab => ({ ...ab, optional: true, cost: [{ do: 'g3_trashOneToDeckBottom' }] }) },
  'ST22-001': { 0: ab => ({ ...ab, optional: true, cost: [{ do: 'g3_revealFromHandKeep', filter: WB }], steps: [{ do: 'draw', n: 1 }, { do: 'g3_handRevealedToDeckTop' }] }) },
};
const clean = v => JSON.parse(JSON.stringify(v));
for (const [no, idx] of Object.entries(PATCH)) {
  const entry = clean(out[no] || effects[no]);
  for (const [i, fn] of Object.entries(idx)) entry.abilities[+i] = clean(fn(entry.abilities[+i]));
  entry.coverage = 1; entry.unparsed = [];
  out[no] = entry;
}
fs.writeFileSync(new URL('tools/fixes/g3.json', root), JSON.stringify(out, null, 1));
console.log('fixed cards', Object.keys(out).length, Object.keys(out).join(' '));
console.log('unused conds', Object.keys(COND).filter(k => !used.has(k)));
