// g2 수정 생성기: data/effects.json 항목을 복제해 고친 뒤 tools/fixes/g2.json에 쓴다.
import fs from 'node:fs';
const root = new URL('..', import.meta.url);
const eff = JSON.parse(fs.readFileSync(new URL('data/effects.json', root)));
const out = {};
const get = no => { if (!out[no]) out[no] = JSON.parse(JSON.stringify(eff[no])); return out[no]; };
const done = no => { const e = out[no]; const left = e.abilities.flatMap(a => [...(a.steps || []), ...(a.cost || [])]).filter(s => s.do === 'manual').length; const conds = JSON.stringify(e.abilities).match(/"condition":\{"raw"/g)?.length || 0; e.unparsed = []; e.coverage = left || conds ? Math.max(0, 1 - (left + conds) / Math.max(1, e.abilities.length)) : 1; };
const opp = (zone, filter = {}, count = 1) => ({ side: 'opp', zone, count, upTo: true, filter });
const self = (zone, filter = {}, count = 1, upTo = true) => ({ side: 'self', zone, count, upTo, filter });
const ab = (no, i) => get(no).abilities[i];

// ST01-001 루피 리더: 이 리더 또는 자신의 캐릭터 1장에게 레스트 두웅!! 1장까지
ab('ST01-001', 0).steps = [{ do: 'attachDon', n: 1, upTo: true, target: { ...self('leaderOrCharacter'), upTo: false }, state: 'rested' }];
// ST02-017 메인: 상대 캐릭터 1장까지 레스트 / 트리거: 패에서 코스트 2 이하 《초신성》 등장
ab('ST02-017', 0).steps = [{ do: 'rest', target: opp('character') }];
ab('ST02-017', 1).steps = [{ do: 'play', from: 'hand', filter: { costMax: 2, trait: '초신성', type: 'character' }, n: 1, upTo: true, state: 'active' }];
// OP06-097 메인: 상대의 패 1장을 버린다
ab('OP06-097', 0).steps = [{ do: 'discard', n: 1, side: 'opp' }];
// ST09-009 트리거: 상대 코스트 1 이하 캐릭터 1장까지 KO, 이 카드를 패에
ab('ST09-009', 0).steps = [{ do: 'ko', target: opp('character', { costMax: 1 }) }, { do: 'thisToHand' }];
// ST05-009 트리거: 이 카드를 등장
ab('ST05-009', 0).steps = [{ do: 'play', card: 'this' }];
// ST01-016 메인: 《밀짚모자 일당》 리더/캐릭터 1장까지 이번 턴 블록 불가 / 트리거: 코스트 3 이하 【블로커】 KO
ab('ST01-016', 0).steps = [{ do: 'grant', target: self('leaderOrCharacter', { trait: '밀짚모자 일당' }), keyword: 'unblockable', duration: 'turn' }];
ab('ST01-016', 1).steps = [{ do: 'g2_koWithKeyword', keyword: 'blocker', target: opp('character', { costMax: 3 }) }];
// OP07-118 / OP05-093: 코스트 N 이하 1장까지와 코스트 M 이하 1장까지 KO
ab('OP07-118', 0).steps = [{ do: 'ko', target: opp('character', { costMax: 5 }) }, { do: 'ko', target: opp('character', { costMax: 3 }) }];
{ const a = ab('OP05-093', 0); a.steps = a.steps.map(s => s.do === 'manual' ? [{ do: 'ko', target: opp('character', { costMax: 2 }) }, { do: 'ko', target: opp('character', { costMax: 1 }) }] : [s]).flat(); }
// ST02-015 카운터: 이번 배틀 리더/캐릭터 1장까지 +2000, 그 후 두웅!! 1장까지 액티브
{ const a = ab('ST02-015', 0); a.steps = [{ do: 'power', target: self('leaderOrCharacter'), amount: 2000, duration: 'battle' }, ...a.steps.filter(s => s.do !== 'manual')]; }
// OP06-056 메인: 코스트 2 이하 1장까지와 코스트 1 이하 1장까지 덱 맨 아래로
ab('OP06-056', 0).steps = [{ do: 'toDeckBottom', target: opp('character', { costMax: 2 }) }, { do: 'toDeckBottom', target: opp('character', { costMax: 1 }) }];
// OP07-017 메인: 파워 3000 이하 캐릭터 1장까지와 코스트 1 이하 스테이지 1장까지 KO
ab('OP07-017', 0).steps = [{ do: 'ko', target: opp('character', { powerMax: 3000 }) }, { do: 'g2_trashOppStage', costMax: 1 }];
// ST06-016 트리거: 1장 뽑고, 이번 턴 자신의 캐릭터는 KO 당하지 않는다
ab('ST06-016', 1).steps = [{ do: 'draw', n: 1 }, { do: 'grant', target: { side: 'self', zone: 'character', count: 99, upTo: false, filter: {}, all: true }, keyword: 'cannotBeKOdInBattle', duration: 'turn' }, { do: 'grant', target: { side: 'self', zone: 'character', count: 99, upTo: false, filter: {}, all: true }, keyword: 'cannotBeKOdByEffect', duration: 'turn' }];
// 조건만 엔진이 못 읽던 카드들
const setCond = (no, i, cond, stepIndex = null) => { const a = ab(no, i); if (stepIndex == null) a.condition = cond; else a.steps[stepIndex].condition = cond; };
for (const no of ['OP05-004', 'OP05-005', 'OP05-016', 'OP05-017']) setCond(no, get(no).abilities.findIndex(a => a.condition?.raw?.includes('7000')), { g2_thisPowerAtLeast: 7000 });
setCond('OP05-009', 0, { g2_leaderPowerAtMost: 0 });
setCond('ST10-002', 0, { or: [{ donFieldAtMost: 0 }, { donFieldAtLeast: 8 }] });
setCond('OP05-060', 0, { or: [{ donFieldAtMost: 0 }, { donFieldAtLeast: 3 }] });
setCond('OP05-040', 1, { donFieldAtLeast: 10 });
setCond('ST08-009', 0, { or: [{ charCountAtLeast: { n: 1, filter: { cost: 0 } } }, { oppCharCountAtLeast: { n: 1, filter: { cost: 0 } } }] });
setCond('OP07-050', 0, { charCountAtLeast: { n: 2, filter: { traitAny: ['아마존 릴리', '구사 해적단'] } } });
setCond('OP07-052', 0, { charCountAtLeast: { n: 2, filter: { traitAny: ['아마존 릴리', '구사 해적단'] } } });
setCond('OP05-103', 0, { charCountAtLeast: { n: 1, filter: { name: ['호토리'] } } });
setCond('OP06-119', 0, { charCountAtMost: { n: 2, filter: { powerMin: 5000 } } });
// 단계 조건: "그 후, 자신의 패가 3장 이하인 경우" / "레스트 상태인 카드가 8장 이상인 경우"
for (const [no, cond] of [['ST03-017', { handAtMost: 3 }], ['OP06-038', { g2_restedCardsAtLeast: 8 }]]) {
  const a = ab(no, 0); a.steps.forEach(s => { if (s.condition?.raw) s.condition = cond; });
}
// ---------- 2차: 새 동작이 필요한 카드 ----------
const replaceManual = (no, i, steps) => { const a = ab(no, i); const k = a.steps.findIndex(s => s.do === 'manual'); a.steps.splice(k, a.steps.filter(s => s.do === 'manual').length, ...steps); };
const search = (look, take, filter, rest, extra = {}) => ({ do: 'search', look, take, filter, dest: 'hand', rest, ...extra });
// OP05-002 리더: 《혁명군》 또는 【트리거】 캐릭터 3장까지 +3000
ab('OP05-002', 0).steps = [{ do: 'power', target: self('character', { anyOf: [{ trait: '혁명군' }, { hasTrigger: true }] }, 3), amount: 3000, duration: 'turn' }];
ab('OP05-007', 0).steps = [{ do: 'g2_koPowerSum', count: 2, sumMax: 4000 }];
// "버렸을 경우 / 레스트한 경우" = 직전 단계 실행 여부
for (const no of ['OP05-038', 'OP07-036']) ab(no, 0).steps.forEach(s => { if (s.condition?.raw) s.condition = { ifPrevDone: true }; });
ab('OP05-043', 0).steps = [search(3, 1, {}, 'topOrBottom')];
replaceManual('OP05-058', 0, [{ do: 'g2_discardToHandSize', n: 5 }]);
ab('OP05-079', 0).steps = [{ do: 'g2_oppTrashToDeckBottom', n: 3, upTo: false, chooser: 'opp' }];
ab('OP05-080', 0).cost = [{ do: 'g2_trashToDeckShuffle', n: 20, optional: true }];
ab('OP05-096', 0).steps.splice(0, 1, { do: 'choose', options: [
  [{ do: 'ko', target: opp('character', { costMax: 1 }) }],
  [{ do: 'bounce', target: opp('character', { costMax: 1 }) }],
  [{ do: 'addLife', from: 'field', target: opp('character', { costMax: 1 }), faceUp: true, side: 'opp', pos: 'topOrBottom' }]] });
ab('OP05-096', 1).steps = [{ do: 'choose', options: [[{ do: 'ko', target: opp('character', { costMax: 6 }) }], [{ do: 'bounce', target: opp('character', { costMax: 6 }) }]] }];
ab('OP05-099', 0).steps = [{ do: 'g2_oppMayTrashLifeElse', amount: -2000 }];
ab('OP05-111', 0).cost = [{ do: 'g2_playNamedFromHand', name: '코토리', optional: true }];
get('OP06-009').abilities.forEach(a => { if (a.steps.some(s => s.do === 'manual')) a.steps = [{ do: 'g2_setBaseToOppLeader' }]; });
ab('OP06-014', 0).steps = [{ do: 'g2_discardAnyForPower', filter: { trait: 'FILM' }, per: 1000, duration: 'battle' }];
ab('OP06-017', 0).cost = [{ do: 'lifeToHand', n: 1, side: 'self', from: 'top', optional: true }];
replaceManual('OP06-020', 0, [{ do: 'g2_restCharOrDon', n: 1, filter: { costMax: 3 } }]);
for (const no of ['OP06-026', 'ST12-007']) replaceManual(no, 0, [{ do: 'g2_setActiveAttr', attr: '참격', costMax: 4 }]);
ab('OP06-033', 0).cost = [{ do: 'g2_discardOrNamedTrash', trait: '어인족', name: '방주 노아', optional: true }];
replaceManual('OP06-035', 0, [{ do: 'g2_restCharOrDon', n: 2, filter: {} }]);
replaceManual('OP06-047', 0, [{ do: 'g2_handToDeckShuffle', side: 'opp' }]);
ab('OP06-051', 0).steps = [{ do: 'bounce', target: { side: 'opp', zone: 'character', count: 1, upTo: false, filter: {}, chooser: 'opp' } }];
ab('OP06-062', 0).steps = [{ do: 'g2_playFromTrashDistinct', n: 4, filter: { powerMax: 4000, trait: '제르마 66', type: 'character' } }];
ab('OP06-074', 0).steps = [{ do: 'g2_negateThenKo', target: opp('character'), powerMax: 5000, duration: 'turn' }];
ab('OP06-086', 0).steps = [{ do: 'g2_playTwoFromTrash', firstMax: 4, secondMax: 2 }];
ab('OP06-091', 0).steps = [{ do: 'trashFromDeckTop', n: 5 }];
{ const a = ab('OP06-095', 0); a.steps = [a.steps[0], { do: 'g2_koOwnAnyThenLeaderPower', filter: { costMax: 2, trait: '스릴러 바크 해적단' }, per: 1000 }]; }
ab('OP06-114', 0).steps = [search(5, 1, { anyOf: [{ name: ['어퍼 야드'] }, { trait: '샨도라의 전사' }] }, 'bottom', { reveal: true })];
ab('OP07-001', 0).steps = [{ do: 'g2_moveAttachedDon', n: 2 }];
ab('OP07-026', 0).steps = [{ do: 'g2_skipRefreshRestedChar' }];
{ const a = ab('OP07-048', 0); a.condition = null; a.steps = [{ do: 'g2_revealTopPlayIf', filter: { costMax: 4, trait: '왕의 부하 칠무해', type: 'character' }, state: 'rested' }]; }
ab('OP07-053', 0).steps = [{ do: 'draw', n: 2 }, { do: 'g2_handToDeckTopOrBottom', n: 2 }];
ab('OP07-057', 0).steps = [{ do: 'g2_powerAndGrant', target: self('leaderOrCharacter', { trait: '왕의 부하 칠무해' }), amount: 2000, keyword: 'unblockable', duration: 'turn' }];
ab('OP07-060', 0).condition = { and: [{ leaderTrait: '폭시 해적단' }, { charCountAtMost: { n: 0, filter: { name: ['이토미미즈'], notThis: true } } }] };
replaceManual('OP07-090', 0, [{ do: 'discard', n: 1, side: 'opp' }, { do: 'g2_revealHand', side: 'opp' }]);
{ const a = ab('OP07-091', 0); a.steps = [a.steps[0], { do: 'g2_trashToDeckAnyForPower', filter: { costMin: 4, type: 'character' }, per: 3, amount: 1000 }]; }
replaceManual('OP07-093', 0, [{ do: 'g2_oppTrashToDeckBottom', n: 1, upTo: true }]);
ab('OP07-097', 1).steps = [{ do: 'g2_handToLifeOrPlay', filter: { costMax: 5, trait: '에그 헤드' } }];
ab('ST02-007', 0).steps = [search(5, 1, { trait: '초신성' }, 'bottom', { reveal: true })];
ab('ST03-004', 0).steps = [{ do: 'trashToHand', n: 1, upTo: true, filter: { notName: ['겟코 모리아'], costMax: 4, traitAny: ['왕의 부하 칠무해', '스릴러 바크 해적단'], type: 'character' } }];
ab('ST03-007', 0).steps = [{ do: 'g2_playFromDeck', filter: { name: ['파시피스타'], costMax: 4, type: 'character' } }];
ab('ST03-010', 0).steps = [{ do: 'search', look: 3, take: 0, rest: 'topOrBottom' }];
ab('ST04-001', 0).steps = [{ do: 'trashLife', n: 1, side: 'opp' }];
ab('ST05-017', 0).steps = [{ do: 'g2_powerThenImmuneIfChar', target: self('leaderOrCharacter', { trait: 'FILM' }), amount: 4000, duration: 'battle' }];
replaceManual('ST07-003', 0, [{ do: 'g2_lookLifeTopOrBottom' }]);
for (const no of ['ST07-010', 'ST07-015']) ab(no, 0).steps = [{ do: 'g2_oppChoose', labels: ['내 라이프 맨 위 1장을 트래시로 보낸다', '상대가 덱 위 1장을 라이프 맨 위에 더한다'], options: [[{ do: 'trashLife', n: 1, side: 'opp' }], [{ do: 'addLife', from: 'deckTop', n: 1, faceUp: false }]] }];
ab('ST07-017', 0).steps = [{ do: 'addLife', from: 'field', target: self('character', { cost: 3 }), faceUp: true }];
ab('ST11-001', 0).steps = [search(1, 1, { trait: 'FILM' }, 'bottom', { reveal: true })];
// OP06-048: 【자신의 턴 동안】 상대가 【블로커】 또는 이벤트를 발동했을 때 → 엔진이 실제로 알리는 두 사건으로 나눔
{ const a = ab('OP06-048', 0); const base = { ...a, during: 'yourTurn', event: { side: 'opp' } };
  get('OP06-048').abilities = [{ ...base, timing: 'onBlockerUsed' }, { ...JSON.parse(JSON.stringify(base)), timing: 'onEventCardUsed' }]; }

for (const no of Object.keys(out)) done(no);
fs.writeFileSync(new URL('tools/fixes/g2.json', root), JSON.stringify(out, null, 1));
console.log('fixed', Object.keys(out).length, Object.keys(out).join(' '));
