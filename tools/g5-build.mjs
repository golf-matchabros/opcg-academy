// g5 수정안 생성: data/effects.json 항목을 복사해 고친 뒤 tools/fixes/g5.json으로 쓴다.
import fs from 'node:fs';
const E = JSON.parse(fs.readFileSync(new URL('../data/effects.json', import.meta.url)));
const out = {};
const fix = (no, fn) => { const e = structuredClone(out[no] || E[no]); fn(e, e.abilities); e.unparsed = []; e.coverage = e.abilities.some(a => [...(a.steps || []), ...(a.cost || [])].some(s => s.do === 'manual')) ? e.coverage : 1; out[no] = e; };
const C08 = { anyOf: [{ cost: 0 }, { costMin: 8 }] };
const oppChar = (filter = {}) => ({ side: 'opp', zone: 'character', count: 1, upTo: true, filter });
const attachOpp = (n = 1, from = 'rested', extra = {}) => ({ do: 'g5_attachOppDon', n, from, ...extra });
const ownerDon = (n = 1, from = 'rested') => ({ do: 'g5_attachOwnerDon', n, from });

// 이 캐릭터의 파워가 5000 이상인 경우
for (const no of ['OP14-002', 'OP14-006', 'OP14-012']) fix(no, (e, A) => { A[0].condition = { g5_thisPowerAtLeast: 5000, raw: A[0].condition.raw }; });
// 파워 8000 이상인 캐릭터가 있을 경우 (양쪽 필드)
fix('OP14-018', (e, A) => { A[0].condition = { g5_anyCharMatch: { filter: { powerMin: 8000 } }, raw: A[0].condition.raw }; });
// 코스트 5 이상인 캐릭터가 있을 경우
fix('OP14-020', (e, A) => { A[1].condition = { g5_anyCharMatch: { filter: { costMin: 5 } }, raw: A[1].condition.raw }; });
// 코스트 0 또는 8 이상인 캐릭터가 있을 경우
for (const no of ['OP14-094', 'OP14-098']) fix(no, (e, A) => { A[0].condition = { g5_anyCharMatch: { filter: C08 }, raw: A[0].condition.raw }; });
fix('OP14-120', (e, A) => { A[0].steps[1].condition = { g5_anyCharMatch: { side: 'opp', filter: C08 }, raw: A[0].steps[1].condition.raw }; });
// 리더가 「징베」이고 패가 2장 이하
fix('OP14-059', (e, A) => { A[0].condition = { and: [{ leaderName: '징베' }, { handAtMost: 2 }], raw: A[0].condition.raw }; });
// 패 모두 버리기 / 패 5장이 되도록 버리기
fix('OP14-048', (e, A) => { A[0].steps[1] = { do: 'g5_discardAllHand' }; });
fix('OP14-054', (e, A) => { A[1].steps = [{ do: 'g5_discardDownTo', n: 5 }]; });
// KO 시키거나 레스트로 한다
fix('OP14-062', (e, A) => { const t = oppChar({ basePowerMax: 6000 }); A[0].steps = [{ do: 'choose', options: [[{ do: 'ko', target: t }], [{ do: 'rest', target: t }]] }]; });
// 트래시에서 바로크 워크스 코스트 4 이하 1장 + 코스트 1 1장
fix('OP14-084', (e, A) => { A[0].steps = [
  { do: 'play', from: 'trash', filter: { traitContains: '바로크 워크스', costMax: 4, type: 'character' }, n: 1, upTo: true, state: 'active' },
  { do: 'play', from: 'trash', filter: { traitContains: '바로크 워크스', cost: 1, type: 'character' }, n: 1, upTo: true, state: 'active' }]; });
// 리더와 모든 캐릭터에게 레스트 두웅!! 1장씩까지
fix('OP14-105', (e, A) => { A[0].steps = [{ do: 'g5_attachEachOwn' }]; });
// OP15 두웅!! 부여 계열
fix('OP15-001', (e, A) => {
  A[0].condition = { g5_ownCharsAll: { trait: '이스트 블루' }, raw: '자신의 캐릭터가 《이스트 블루》 특징을 가진 캐릭터뿐이라면' };
  A[0].steps = [{ do: 'power', target: { side: 'opp', zone: 'character', count: 99, upTo: false, filter: {}, all: true }, amount: -2000, duration: 'continuous' }];
  A[1].steps = [{ do: 'g5_targetDonMin', action: 'rest', donMin: 2 }];
});
for (const no of ['OP15-003', 'OP15-017']) fix(no, (e, A) => { const i = A.findIndex(a => a.timing === 'activateMain'); A[i].cost = [attachOpp(1, 'rested', { optional: true })]; A[i].steps = [ownerDon(1)]; });
fix('OP15-023', (e, A) => { A[1].cost = [attachOpp(1, 'rested', { optional: true })]; A[1].steps = [ownerDon(1, 'costArea')]; });
fix('OP15-010', (e, A) => { A[0].steps = [ownerDon(1)]; });
fix('OP15-012', (e, A) => { A[0].steps = [ownerDon(1)]; });
fix('OP15-015', (e, A) => { A[0].steps = [attachOpp(1), { do: 'g5_targetDonMin', action: 'power', amount: -1000, duration: 'turn', donMin: 1 }]; });
fix('OP15-018', (e, A) => { A[0].steps = [{ do: 'g5_targetDonMin', action: 'ko', donMin: 1, filter: { powerMax: 3000 } }]; });
fix('OP15-025', (e, A) => { A[0].steps[0] = attachOpp(2, 'costArea'); A[0].steps[1] = { do: 'g5_targetDonMin', action: 'grant', keyword: 'skipNextRefresh', duration: 'untilNextRefresh', donMin: 3, filter: { state: 'rested' }, at: 'endOfThisTurn' }; });
fix('OP15-026', (e, A) => { A[1].steps = [attachOpp(1)]; });
fix('OP15-027', (e, A) => { A[0].steps = [{ do: 'g5_targetDonMin', action: 'rest', donMin: 1 }]; });
fix('OP15-028', (e, A) => { A[0].steps = [attachOpp(1, 'costArea')]; });
fix('OP15-038', (e, A) => { A[0].steps = [{ do: 'g5_targetDonMin', action: 'grant', keyword: 'skipNextRefresh', duration: 'untilNextRefresh', donMin: 2, filter: { state: 'rested', costMax: 8 } }]; });
// 조건
fix('OP15-004', (e, A) => { A[0].condition = { g5_leaderPowerAtMost: 0, raw: A[0].condition.raw }; });
fix('OP15-005', (e, A) => { A[0].condition = { g5_oppHasAttachedDon: true, raw: A[0].condition.raw }; });
fix('OP15-020', (e, A) => { A[0].steps[3].condition = { ifPrevDone: true, raw: '버렸을 경우' }; });
fix('OP15-022', (e, A) => { A[1].steps[1].condition = { deckAtMost: 0, raw: '자신의 덱이 0장인 경우' }; });
fix('OP15-064', (e, A) => { A[0].condition = { g5_ownNames: ['사토리', '호토리'], raw: A[0].condition.raw }; });
fix('OP15-072', (e, A) => { A[0].condition = { g5_ownNames: ['코토리', '사토리'], raw: A[0].condition.raw }; });
// 이동 계열
fix('OP15-042', (e, A) => { A[1].steps = [{ do: 'thisToHand' }]; });
fix('OP15-048', (e, A) => { A[1].steps = [{ do: 'g5_oppHandToDeckBottom', n: 1 }]; });
fix('OP15-091', (e, A) => { A[0].steps = [{ do: 'g5_oppTrashToDeckBottom', n: 1 }]; });
fix('OP15-073', (e, A) => { A[0].steps = [{ do: 'play', from: 'hand', filter: { cost: 1, type: 'character', anyOf: [{ name: '신병' }, { trait: '신관' }] }, n: 1, upTo: true, state: 'active' }]; });

fix('OP15-008', (e, A) => { A[0].steps[0] = attachOpp(3); A[1].condition = { g5_playedThisTurn: true, raw: A[1].condition.raw }; A[1].steps = [{ do: 'g5_powerPerDonAll', per: -1000, duration: 'turn' }]; });
// 2차: 등장 제한, 공개 분기, 어택 대상 변경, 효과 대미지 등
const playBan = { do: 'g5_playBan', filter: { type: 'character' } };
fix('OP14-020', (e, A) => { A[1].steps = A[1].steps.map(s => s.do === 'playerRestriction' ? playBan : s); });
fix('OP14-024', (e, A) => { A[0].steps = A[0].steps.map(s => s.do === 'playerRestriction' ? playBan : s); });
fix('OP14-021', (e, A) => { A[0].steps[1] = { do: 'g5_skipRefreshCharOrStage', n: 1, condition: { ifPrevDone: true } }; });
fix('OP14-044', (e, A) => { const c = { g5_revealedMatch: { traitContains: '흰 수염 해적단' } }; A[0].condition = null; A[0].steps = [{ do: 'g5_revealTop' }, { do: 'draw', n: 2, condition: c }, { do: 'discard', n: 1, upTo: false, condition: c }]; });
fix('OP15-065', (e, A) => { A[0].steps = [{ do: 'g5_revealTop' }, { do: 'addDon', n: 1, upTo: true, state: 'rested', condition: { g5_revealedMatch: { costMax: 2 } } }]; });
fix('OP14-060', (e, A) => { A[0].steps = [{ do: 'g5_redirectAttack', filter: { trait: '돈키호테 해적단' } }]; });
fix('OP14-104', (e, A) => { const f = { costMax: 4, trait: '스릴러 바크 해적단', type: 'character' }; A[0].steps = [{ do: 'choose', options: [[{ do: 'g5_trashToLifeFaceUp', filter: f }], [{ do: 'play', from: 'trash', filter: f, n: 1, upTo: true, state: 'active' }]] }]; });
fix('OP14-115', (e, A) => { A[0].steps[1] = { do: 'g5_selfDamage', n: 1 }; });
fix('OP15-002', (e, A) => { A[0].steps = [{ do: 'g5_discardAnyForPower', filter: { typeAny: ['event', 'stage'] }, per: 1000, duration: 'battle' }]; A[1].condition = { g5_usedEventCostAtLeast: 3, raw: A[1].condition.raw }; });
fix('OP15-014', (e, A) => { A[1].steps = [{ do: 'g5_activateEventFromHand', filter: { baseCostMax: 3, trait: '드레스로자' } }]; });
fix('OP15-031', (e, A) => { A[0].condition = null; A[0].steps = [{ do: 'g5_koIfCostEqDon' }]; });
fix('OP15-037', (e, A) => { A[0].steps = [{ do: 'search', look: 5, filter: { trait: '이스트 블루', notName: '강하고 약한 건 결과가 말해주는 거다….' }, take: 1, reveal: true, dest: 'hand', rest: 'bottom' }]; });
fix('OP15-101', (e, A) => { A[0].steps = [{ do: 'search', look: 5, filter: { anyOf: [{ name: '몽블랑 노랜드' }, { trait: '샨도라의 전사' }] }, take: 2, reveal: true, dest: 'hand', rest: 'bottom' }]; });
fix('OP15-059', (e, A) => { A[0].steps = [{ do: 'g5_oppReturnDonOrPower', amount: -2000, duration: 'turn' }]; });
fix('OP15-086', (e, A) => { A[0].steps = [{ do: 'g5_markChars' }, A[0].steps[0], { do: 'g5_grantNewChars', keyword: 'rush', duration: 'turn' }]; });
// 사건 타이밍 연결 (엔진이 실제로 발화하는 타이밍으로)
fix('OP14-041', (e, A) => { A[0].timing = 'onCharPlayed'; A[0].event = { side: 'self' }; });
fix('OP15-119', (e, A) => { A[1].timing = 'onEventCardUsed'; A[1].timing2 = 'onBlockerUsed'; A[1].event = { side: 'opp' }; A[1].steps = [{ do: 'g5_revealLifeTopPower', per: 1000, duration: 'turn' }]; });
// 원래 파워 맞바꾸기
fix('OP14-001', (e, A) => { A[0].steps = [{ do: 'g5_swapBasePower', side: 'self', filter: { traitAny: ['초신성', '하트 해적단'] } }]; });
fix('OP14-017', (e, A) => { A[0].steps = [{ do: 'g5_swapBasePower', side: 'opp', filter: { basePowerMax: 9000 } }]; });

// 남은 수동 표시가 있으면 coverage는 원래 값을 두고, 고친 문장은 unparsed에서 지운다
for (const [no, e] of Object.entries(out)) {
  const left = e.abilities.flatMap(a => [...(a.steps || []), ...(a.cost || [])]).filter(s => s.do === 'manual').map(s => s.text);
  e.unparsed = left; if (!left.length) e.coverage = 1;
}
fs.writeFileSync(new URL('./fixes/g5.json', import.meta.url), JSON.stringify(out, null, 1));
console.log('wrote', Object.keys(out).length, 'entries');
