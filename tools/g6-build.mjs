// g6 수정 생성기: data/effects.json 항목을 복사해 manual 단계만 고친 뒤 tools/fixes/g6.json에 쓴다.
import fs from 'node:fs';
const root = new URL('..', import.meta.url);
const eff = JSON.parse(fs.readFileSync(new URL('data/effects.json', root)));
const out = {};
const T = (side, zone, extra = {}) => ({ side, zone, count: 1, upTo: true, filter: {}, ...extra });
function fix(no, fn) {
  const e = JSON.parse(JSON.stringify(eff[no]));
  fn(e);
  e.coverage = 1; e.unparsed = [];
  out[no] = e;
}
const replaceManual = (e, abIdx, steps) => {
  const ab = e.abilities[abIdx];
  const i = ab.steps.findIndex(s => s.do === 'manual');
  ab.steps.splice(i, 1, ...steps);
};
// P-020 헤르메포: 이번 턴 동안 자신의 리더 혹은 캐릭터 1장까지 파워 +1000
fix('P-020', e => replaceManual(e, 0, [{ do: 'power', target: T('self', 'leaderOrCharacter'), amount: 1000, duration: 'turn' }]));
// P-008 야마토: 상대의 코스트 2 이하 캐릭터를 1장까지 레스트
fix('P-008', e => replaceManual(e, 0, [{ do: 'rest', target: T('opp', 'character', { filter: { costMax: 2 } }) }]));
// P-010 카이도: 턴 종료 시 두웅!! 덱에서 1장까지 액티브로 추가
fix('P-010', e => replaceManual(e, 0, [{ do: 'addDon', n: 1, upTo: true, state: 'active' }]));
// P-071 마르코: KO 시 이 카드를 패에 더할 수 있다
fix('P-071', e => replaceManual(e, 0, [{ do: 'thisToHand' }]));
// EB04-025 비비 / P-048 아론: 상대는 자신의 패 1장을 덱 맨 아래로 (상대가 고름)
fix('EB04-025', e => replaceManual(e, 0, [{ do: 'g6_oppHandToDeckBottom', n: 1 }]));
fix('P-048', e => replaceManual(e, 0, [{ do: 'g6_oppHandToDeckBottom', n: 1 }]));
// P-055 루피: 상대는 자신의 캐릭터 1장을 주인의 덱 맨 아래로 (상대가 고름)
fix('P-055', e => replaceManual(e, 0, [{ do: 'toDeckBottom', target: { side: 'opp', zone: 'character', count: 1, upTo: false, filter: {}, chooser: 'opp' } }]));
// EB01-028 고무고무 챔피언 라이플: 그 후 상대는 자신의 액티브 캐릭터 1장을 주인의 패로 (상대가 고름)
fix('EB01-028', e => replaceManual(e, 0, [{ do: 'bounce', target: { side: 'opp', zone: 'character', count: 1, upTo: false, filter: { state: 'active' }, chooser: 'opp' } }]));
// EB03-061 / EB03-012: 상대의 (조건) 캐릭터 또는 두웅!!을 1장까지 레스트 → 둘 중 하나를 고르는 choose
const restCharOrDon = filter => ({ do: 'choose', options: [[{ do: 'rest', target: T('opp', 'character', { filter }) }], [{ do: 'restDon', side: 'opp', n: 1 }]] });
fix('EB03-061', e => replaceManual(e, e.abilities.findIndex(a => a.steps.some(s => s.do === 'manual')), [restCharOrDon({ costMax: 4 })]));
fix('EB03-012', e => replaceManual(e, e.abilities.findIndex(a => a.steps.some(s => s.do === 'manual')), [restCharOrDon({ costMax: 3, traitAny: ['동물', 'SMILE'] })]));
// ---------- 2차 ----------
const setCond = (e, cond) => { for (const ab of e.abilities) if (ab.condition && ab.condition.raw) ab.condition = { ...cond, raw: ab.condition.raw }; };
const manualAt = e => e.abilities.findIndex(a => a.steps.some(s => s.do === 'manual'));
const setSteps = (e, idx, steps) => { e.abilities[idx].steps = steps; };
const vanillaPlay = from => ({ do: 'play', from, filter: { type: 'character', powerMax: 6000, vanilla: true }, n: 1, upTo: true, state: 'active' });
// 조건
fix('EB01-012', e => setCond(e, { and: [{ leaderTrait: '초신성' }, { g6_noOtherNamed: '캐번디시' }] }));
fix('EB02-018', e => setCond(e, { g6_noOtherNamed: '버기' }));
fix('EB02-022', e => { setCond(e, { g6_charFilterCount: { side: 'self', filter: { powerMin: 5000 }, max: 2 } }); replaceManual(e, 0, [vanillaPlay('hand')]); });
fix('EB03-013', e => setCond(e, { g6_playedThisTurn: true }));
fix('EB04-012', e => setCond(e, { g6_playedThisTurn: true }));
fix('EB03-046', e => setCond(e, { g6_charFilterCount: { side: 'both', filter: { anyOf: [{ cost: 0 }, { costMin: 8 }] }, min: 1 } }));
fix('EB03-051', e => setCond(e, { g6_faceUpLifeAtLeast: 1 }));
fix('PRB02-018', e => setCond(e, { g6_faceUpLifeAtLeast: 1 }));
fix('EB04-031', e => { setCond(e, { and: [{ leaderTrait: '백수 해적단' }, { g6_noOtherNamed: '킹' }] }); replaceManual(e, manualAt(e), [{ do: 'addDon', n: 1, upTo: true, state: 'active' }, { do: 'addDon', n: 1, upTo: true, state: 'rested' }]); });
fix('EB04-034', e => setCond(e, { g6_trashTypeAtLeast: { type: 'event', n: 4 } }));
fix('EB04-045', e => setCond(e, { g6_charFilterCount: { side: 'both', filter: { costMin: 8 }, min: 2 } }));
fix('EB04-059', e => { setCond(e, { g6_charCountLessThanOpp: true }); replaceManual(e, 0, [{ do: 'ko', target: T('opp', 'character', { filter: { costMax: 6 } }) }, { do: 'ko', target: T('opp', 'character', { filter: { costMax: 5 } }) }]); });
fix('P-065', e => setCond(e, { g6_charFilterCount: { side: 'opp', filter: { cost: 0 }, min: 1 } }));
fix('P-079', e => setCond(e, { charCountAtLeast: { n: 2, filter: { state: 'rested', trait: 'ODYSSEY' } } }));
fix('P-098', e => setCond(e, { g6_charFilterCount: { side: 'self', filter: { costMin: 5 }, max: 4 } }));
fix('P-107', e => setCond(e, { g6_donFieldEither: 10 }));
fix('P-114', e => setCond(e, { g6_activeDonAtLeast: 1 }));
fix('EB02-006', e => setCond(e, { or: [{ leaderTrait: '와노쿠니' }, { leaderName: '포트거스 D. 에이스' }] }));
fix('P-082', e => setCond(e, { or: [{ leaderTrait: '크로스 길드' }, { leaderTraitContains: '바로크 워크스' }] }));
// 바닐라(원래 효과 없음) 대상
fix('EB03-003', e => replaceManual(e, 0, [vanillaPlay('hand')]));
fix('EB03-007', e => replaceManual(e, 0, [vanillaPlay('hand')]));
fix('EB03-039', e => replaceManual(e, 0, [vanillaPlay('trash')]));
fix('EB03-009', e => replaceManual(e, 0, [{ do: 'power', target: T('self', 'character', { filter: { vanilla: true } }), amount: 2000, duration: 'turn' }]));
fix('P-011', e => replaceManual(e, 0, [{ do: 'power', target: T('self', 'character', { filter: { vanilla: true } }), amount: 2000, duration: 'turn' }]));
// 수량 비례·패/라이프 조작·원래 파워
fix('P-024', e => setSteps(e, 0, [{ do: 'g6_leaderPowerPerChar', amount: 1000, duration: 'turn' }]));
fix('P-002', e => setSteps(e, 0, [{ do: 'g6_handAllToDeckBottom', shuffle: true }, { do: 'g6_drawReturned' }]));
fix('P-046', e => setSteps(e, 0, [{ do: 'g6_handAllToDeckBottom', optional: true }, { do: 'g6_drawReturned', condition: { ifPrevDone: true } }]));
fix('EB01-059', e => replaceManual(e, 0, [{ do: 'g6_trashLifeUntil', n: 1 }]));
fix('EB01-060', e => replaceManual(e, 0, [{ do: 'g6_trashLifeUntil', n: 1 }]));
fix('EB03-059', e => replaceManual(e, 0, [{ do: 'g6_handToLifeFaceUp', filter: { type: 'character', hasTrigger: true } }]));
fix('EB04-060', e => replaceManual(e, 0, [{ do: 'g6_handToLifeFaceUp', filter: { type: 'character', trait: '에그 헤드' } }]));
fix('P-105', e => { e.abilities[1].cost = [{ do: 'lifeToHand', n: 1, side: 'self', from: 'topOrBottom', optional: true }]; });
fix('EB04-052', e => replaceManual(e, 0, [{ do: 'g6_baseToOppLeader', duration: 'turn' }]));
fix('EB04-009', e => replaceManual(e, 1, [{ do: 'power', target: T('self', 'leaderOrCharacter', { filter: { anyOf: [{ type: 'character' }, { name: ['실버즈 레일리'] }] } }), amount: 2000, duration: 'battle' }]));
fix('P-100', e => replaceManual(e, 0, [{ do: 'negate', target: { side: 'opp', zone: 'leaderOrCharacter', count: 99, all: true, upTo: false, filter: {} }, duration: 'turn' }]));
fix('EB04-013', e => replaceManual(e, 0, [{ do: 'setActive', target: { side: 'self', zone: 'character', count: 2, upTo: true, filter: { trait: '밍크족' } } }, { do: 'setActive', target: { side: 'self', zone: 'leader', count: 1, upTo: false, filter: {} } }]));
fix('EB04-011', e => setSteps(e, 0, [{ do: 'g6_drawPerChar', filter: { trait: '해왕류' }, discard: true }]));
fs.writeFileSync(new URL('tools/fixes/g6.json', root), JSON.stringify(out, null, 1));
console.log('fixed', Object.keys(out).length);
