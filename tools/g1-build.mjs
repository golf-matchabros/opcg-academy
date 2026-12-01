// g1 수정본 생성: data/effects.json의 해당 카드 항목을 복사해 고친 뒤 tools/fixes/g1.json에 쓴다.
import fs from 'node:fs';
const root = new URL('..', import.meta.url);
const effects = JSON.parse(fs.readFileSync(new URL('data/effects.json', root)));
const out = {};
const fix = (no, fn) => { const e = structuredClone(effects[no]); fn(e); e.coverage = 1; e.unparsed = []; out[no] = e; };
const ab = (e, timing, k = 0) => e.abilities.filter(a => a.timing === timing)[k];
const stepWithRaw = (e, raw) => { for (const a of e.abilities) for (const s of a.steps || []) if (s.condition?.raw === raw) return s; };

// 이름 있는/없는 캐릭터 조건
fix('OP01-044', e => { ab(e, 'onPlay').condition = { not: { g1_hasCharName: '펭귄' }, raw: '자신의 「펭귄」이 없을 경우' }; });
fix('OP01-050', e => { ab(e, 'onPlay').condition = { not: { g1_hasCharName: '샤치' }, raw: '자신의 「샤치」가 없을 경우' }; });
fix('OP02-052', e => { ab(e, 'onPlay').condition = { g1_hasCharName: '모디', raw: '자신의 「모디」가 있을 경우' }; });
fix('OP02-111', e => { ab(e, 'whenAttacking').condition = { g1_hasCharName: '쟝고', raw: '자신의 「쟝고」가 있을 경우' }; });
// 단순 수치 조건
fix('OP02-049', e => { ab(e, 'endOfYourTurn').condition = { handAtMost: 0, raw: '자신의 패가 0장인 경우' }; });
fix('OP02-018', e => { ab(e, 'onKO').condition = { lifeAtMost: 2, raw: '자신의 라이프가 2장 이하일 경우' }; });
fix('OP03-119', e => { ab(e, 'main').condition = { lifeLessThanOpp: true, raw: '자신의 라이프가 상대보다 적은 경우' }; });
fix('OP04-028', e => { ab(e, 'endOfYourTurn').condition = { g1_activeDonAtLeast: 2, raw: '자신의 액티브 상태인 두웅!!이 2장 이상인 경우' }; });
fix('OP04-034', e => { ab(e, 'endOfYourTurn').condition = { g1_activeDonAtLeast: 3, raw: '자신의 액티브 상태인 두웅!!이 3장 이상인 경우' }; });
fix('OP03-066', e => { stepWithRaw(e, '자신의 필드에 두웅!!이 8장 이상인 경우').condition = { donFieldAtLeast: 8, raw: '자신의 필드에 두웅!!이 8장 이상인 경우' }; });
fix('OP01-094', e => { ab(e, 'onPlay').condition = { leaderTrait: '백수 해적단', raw: '자신의 리더가 《백수 해적단》 특징을 가진 경우' }; });
// 코스트 0 캐릭터 조건 (양쪽 필드)
fix('OP02-101', e => {
  const a = ab(e, 'whenAttacking'); a.condition = { g1_anyCharCostAtMost: 0, raw: '코스트 0인 캐릭터가 있을 경우' };
  // 대상은 상대의 코스트 5 이하 캐릭터 전부
  a.steps[0].target = { side: 'opp', zone: 'character', count: 99, upTo: false, filter: { costMax: 5 }, all: true };
});
fix('OP02-102', e => { ab(e, 'whenAttacking').condition = { g1_anyCharCostAtMost: 0, raw: '코스트 0인 캐릭터가 있을 경우' }; });
fix('OP02-093', e => { stepWithRaw(e, '코스트 0인 캐릭터가 있을 경우').condition = { g1_anyCharCostAtMost: 0, raw: '코스트 0인 캐릭터가 있을 경우' }; });
fix('OP02-113', e => { const s = stepWithRaw(e, '코스트 0인 캐릭터가 있을 경우'); if (s) s.condition = { g1_anyCharCostAtMost: 0, raw: '코스트 0인 캐릭터가 있을 경우' }; });
// 라이프+패 합계 조건, 코스트 8 이상 캐릭터가 있으면 뽑는 대신 라이프 추가 선택
fix('OP04-040', e => {
  const a = ab(e, 'whenAttacking');
  a.condition = { g1_lifePlusHandAtMost: 4, raw: '자신의 라이프와 패의 합계가 4장 이하인 경우' };
  const big = { charCountAtLeast: { n: 1, filter: { costMin: 8 } } };
  a.steps = [
    { do: 'draw', n: 1, condition: { not: big } },
    { do: 'choose', condition: big, options: [[{ do: 'addLife', n: 1, upTo: true, from: 'deckTop' }], [{ do: 'draw', n: 1 }]] },
  ];
});
// 덱 전체에서 등장/서치 (덱을 섞는다)
const manualIdx = (e, timing) => ab(e, timing).steps.findIndex(s => s.do === 'manual');
fix('OP01-069', e => { const a = ab(e, 'onKO'); a.steps = [{ do: 'g1_playFromDeck', filter: { name: ['스마일리'] }, n: 1 }]; });
fix('OP02-030', e => { const a = ab(e, 'onKO'); a.steps = [{ do: 'g1_playFromDeck', filter: { cost: 3, color: 'green', trait: '와노쿠니', type: 'character' }, n: 1 }]; });
fix('OP01-098', e => { const a = ab(e, 'onPlay'); a.steps = [{ do: 'g1_deckToHand', filter: { name: ['인조 악마의 열매 SMILE'] }, n: 1 }]; });
// '~1장까지와 ~1장까지' 두 대상 효과
fix('OP01-096', e => { const a = ab(e, 'onPlay'); a.steps = [
  { do: 'ko', target: { side: 'opp', zone: 'character', count: 1, upTo: true, filter: { costMax: 3 } } },
  { do: 'ko', target: { side: 'opp', zone: 'character', count: 1, upTo: true, filter: { costMax: 2 } } }]; });
fix('OP04-044', e => { const a = ab(e, 'onPlay'); a.steps = [
  { do: 'bounce', target: { side: 'any', zone: 'character', count: 1, upTo: true, filter: { costMax: 8 } } },
  { do: 'bounce', target: { side: 'any', zone: 'character', count: 1, upTo: true, filter: { costMax: 3 } } }]; });
// '또는' 선택 효과
fix('OP03-096', e => { const a = ab(e, 'main'); a.steps = [{ do: 'choose', options: [
  [{ do: 'ko', target: { side: 'opp', zone: 'character', count: 1, upTo: true, filter: { cost: 0 } } }],
  [{ do: 'ko', target: { side: 'opp', zone: 'stage', count: 1, upTo: true, filter: { costMax: 3 } } }]] }]; });
fix('OP04-043', e => { const a = ab(e, 'whenAttacking'); a.steps = [{ do: 'choose', options: [
  [{ do: 'bounce', target: { side: 'any', zone: 'character', count: 1, upTo: true, filter: { costMax: 2 } } }],
  [{ do: 'toDeckBottom', target: { side: 'any', zone: 'character', count: 1, upTo: true, filter: { costMax: 2 } } }]] }]; });
// ===== 2차 =====
const T = (side, zone, filter = {}, count = 1, upTo = true) => ({ side, zone, count, upTo, filter });
const THIS = { side: 'self', zone: 'character', count: 1, upTo: false, filter: {}, thisCard: true };
const replaceManual = (a, steps) => { const i = a.steps.findIndex(s => s.do === 'manual'); a.steps.splice(i, 1, ...steps); };
fix('OP01-003', e => { ab(e, 'activateMain').steps = [{ do: 'g1_activeAndPower', target: T('self', 'character', { costMax: 5, traitAny: ['초신성', '밀짚모자 일당'] }), amount: 1000, duration: 'turn' }]; });
fix('OP01-038', e => { ab(e, 'onKO').steps = [{ do: 'g1_oppChoosesDiscard', n: 1 }]; });
fix('OP01-060', e => { const a = ab(e, 'whenAttacking'); a.condition = null;
  a.steps = [{ do: 'g1_revealTop', filter: { type: 'character', costMax: 4, trait: '왕의 부하 칠무해' } }, { do: 'g1_playTop', state: 'rested', optional: true, condition: { g1_topMatches: true } }]; });
fix('OP01-063', e => { ab(e, 'activateMain').steps = [{ do: 'g1_revealOppHand', n: 1 }, { do: 'g1_lifeTopToDeckBottom', side: 'opp', n: 1, condition: { g1_revealedHasType: 'event' } }]; });
fix('OP01-085', e => { ab(e, 'onPlay').steps = [{ do: 'grant', target: T('opp', 'character', { costMax: 4 }), keyword: 'cannotAttack', duration: 'untilOppTurnEnd' }]; });
fix('OP01-105', e => { ab(e, 'onPlay').steps = [{ do: 'g1_revealOppHand', n: 2 }]; });
fix('OP02-036', e => { for (const a of e.abilities) a.steps = a.steps.filter(s => !(s.do === 'manual' && /^[`\s]*$/.test(s.text || ''))); });
fix('OP02-045', e => { replaceManual(ab(e, 'counter'), [{ do: 'play', from: 'hand', filter: { costMax: 3, vanilla: true, type: 'character' }, n: 1, upTo: true, state: 'active' }]); });
fix('OP02-046', e => { replaceManual(ab(e, 'trigger'), [{ do: 'play', from: 'hand', filter: { costMax: 4, vanilla: true, type: 'character' }, n: 1, upTo: true, state: 'active' }]); });
fix('OP02-051', e => { ab(e, 'onPlay').steps = [{ do: 'g1_drawTo', n: 3 }, { do: 'play', from: 'hand', filter: { costMax: 6, color: 'blue', trait: '임펠 다운', type: 'character' }, n: 1, upTo: true, state: 'active' }]; });
fix('OP02-066', e => { replaceManual(ab(e, 'main'), [{ do: 'choose', options: [[{ do: 'draw', n: 2 }], [{ do: 'draw', n: 1 }], []] }]); });
fix('OP02-069', e => { replaceManual(ab(e, 'counter'), [{ do: 'g1_drawTo', n: 2 }]); });
fix('OP03-027', e => { ab(e, 'onPlay').steps = [{ do: 'rest', target: T('opp', 'character', { costMax: 2 }) }, { do: 'play', from: 'hand', filter: { name: ['뿌찌'] }, n: 1, upTo: true, state: 'active', condition: { not: { g1_hasCharName: '뿌찌' } } }]; });
fix('OP03-028', e => { const ch = ab(e, 'onPlay').steps[0]; ch.options[0] = [{ do: 'setActive', target: { side: 'self', zone: 'leaderOrCharacter', count: 1, upTo: true, filter: { anyOf: [{ type: 'leader', trait: '이스트 블루' }, { type: 'character', costMax: 6 }] } } }]; });
fix('OP03-083', e => { ab(e, 'onPlay').steps = [{ do: 'g1_lookTrash', look: 5, take: 2 }]; });
fix('OP03-091', e => { ab(e, 'onPlay').steps = [{ do: 'g1_setCostZero', target: T('opp', 'character', { vanilla: true }), duration: 'turn' }]; });
fix('OP04-002', e => { ab(e, 'activateMain').cost = [{ do: 'rest', target: THIS, optional: true }, { do: 'power', target: { side: 'self', zone: 'leader', count: 1, upTo: false, filter: { state: 'active' } }, amount: -5000, duration: 'turn', optional: true }]; });
fix('OP04-004', e => { ab(e, 'activateMain').steps = [{ do: 'g1_attachEach', filter: { trait: '알라바스타 왕국' }, n: 1 }]; });
fix('OP04-011', e => { const a = ab(e, 'whenAttacking'); a.condition = null;
  a.steps = [{ do: 'g1_revealTop', filter: { type: 'character', powerMin: 6000 } }, { do: 'power', target: THIS, amount: 3000, duration: 'turn', condition: { g1_topMatches: true } }, { do: 'g1_topToBottom' }]; });
fix('OP04-031', e => { ab(e, 'onPlay').steps = [{ do: 'grant', target: { side: 'opp', zone: 'leaderOrCharacter', count: 3, upTo: true, filter: { state: 'rested' } }, keyword: 'skipNextRefresh', duration: 'untilYourNextTurn' }]; });
fix('OP04-042', e => { ab(e, 'onPlay').steps = [{ do: 'g1_powerByAttr', attr: '참격', amount: 3000, count: 1, duration: 'turn' }, { do: 'trashFromDeckTop', n: 1 }]; });
fix('OP04-046', e => { ab(e, 'onPlay').steps = [{ do: 'search', look: 7, filter: { nameAny: ['익사이트 탄', '빙귀'] }, take: 2, reveal: true, dest: 'hand', rest: 'bottom' }]; });
fix('OP04-048', e => { ab(e, 'onPlay').steps = [{ do: 'g1_handRefresh' }]; });
fix('OP04-065', e => { ab(e, 'onPlay').steps = [{ do: 'grant', target: T('opp', 'character', { costMax: 5 }), keyword: 'cannotAttack', duration: 'untilYourNextTurn' }]; });
fix('OP04-069', e => { ab(e, 'onOppAttack').steps = [{ do: 'g1_setBaseToAttacker' }]; });
fix('OP04-073', e => { ab(e, 'activateMain').cost = [{ do: 'toTrash', target: THIS, optional: true }, { do: 'toTrash', target: { side: 'self', zone: 'character', count: 1, upTo: false, filter: { traitContains: '바로크 워크스', notThis: true } }, optional: true }]; });
fix('OP04-090', e => { replaceManual(ab(e, 'activateMain'), [{ do: 'grant', target: THIS, keyword: 'skipNextRefresh', duration: 'untilYourNextTurn' }]); });
fix('OP04-094', e => { ab(e, 'main').steps = [
  { do: 'ko', target: T('opp', 'character', { costMax: 4 }), condition: { not: { trashAtLeast: 15 } } },
  { do: 'ko', target: T('opp', 'character', { costMax: 6 }), condition: { trashAtLeast: 15 } }]; });
fix('OP04-097', e => { ab(e, 'onPlay').steps = [{ do: 'addLife', from: 'field', target: T('opp', 'character', { costMax: 3, traitAny: ['동물', 'SMILE'] }), faceUp: true, side: 'opp', pos: 'top' }]; });
fix('OP03-018', e => { ab(e, 'main').steps = [
  { do: 'ko', target: T('opp', 'character', { powerMax: 5000 }) },
  { do: 'ko', target: T('opp', 'character', { powerMax: 4000 }) }]; });
fs.writeFileSync(new URL('tools/fixes/g1.json', root), JSON.stringify(out, null, 1));
console.log('wrote', Object.keys(out).length, 'fixes');
