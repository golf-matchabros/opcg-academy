// Base-number overrides applied to a normalized wrapper in effectsOf, never to the raw DB.
// Only the listed timing is changed; parser coverage remains source metadata, not a test result.
const fixes = {
  'EB02-045': ['onPlay', ab => ({ ...ab, condition: { trashAtLeast: 2 } })],
  'EB03-062': ['activateMain', ab => ({ ...ab, steps: ab.steps.map(s => s.do === 'addLife' ? { ...s, optional: true, src: '덱 위 1장을 라이프 맨 위에 더할까요?' } : s) })],
  'EB04-005': ['static', ab => ({ ...ab, condition: { oppCharCountAtMost: { n: 1, filter: { basePowerMin: 5000 } } } })],
  'OP07-047': ['activateMain', ab => ({ ...ab, condition: null, steps: [
    { do: 'toDeckBottom', condition: { oppHandAtLeast: 6 }, target: { side: 'opp', zone: 'hand', chooser: 'opp', count: 1 } },
  ] })],
  'OP10-119': ['onPlay', ab => ({ ...ab, steps: [
    { do: 'toLife', reveal: true, faceUp: false, target: { side: 'self', zone: 'hand', count: 1, upTo: true, filter: { type: 'character', trait: '초신성' } } },
    { ...ab.steps[1], target: { ...ab.steps[1].target, upTo: true } },
  ] })],
  'OP12-073': ['onPlay', ab => ({ ...ab, steps: ab.steps.map(s => s.do === 'addDon' ? { ...s, quantityKey: 'lawActive' } : s) })],
  'P-009': ['onPlay', ab => ({ ...ab, condition: { oppHandAtLeast: 6 }, steps: [{ do: 'lifeToHand', side: 'opp', n: 1 }] })],
  'P-038': ['onPlay', ab => ({ ...ab, condition: { not: { leaderRested: true } } })],
  'P-093': ['onPlay', ab => ({ ...ab, steps: ab.steps.map(s => s.do === 'addDon' ? { ...s, quantityKey: 'lawRested' } : s) })],
  'ST02-009': ['onPlay', ab => ({ ...ab, steps: [{ do: 'setActive', target: {
    side: 'self', zone: 'character', count: 1, upTo: true,
    filter: { state: 'rested', costMax: 5, traitAny: ['초신성', '하트 해적단'] },
  } }] })],
  'ST10-010': ['onPlay', ab => ({ ...ab, condition: null, steps: [{ do: 'lawBlindDiscard' }] })],
  'ST17-002': ['onPlay', ab => ({ ...ab, condition: null, steps: ab.steps.map(s => ({ ...s, condition: { leaderTrait: '왕의 부하 칠무해' } })) })],
};
export function correctLawCharacterEffects(base, x) {
  if (!Object.hasOwn(fixes, base)) return;
  const [timing, correct] = fixes[base];
  x.abilities = x.abilities.map(ab => ab.timing === timing ? correct(ab) : ab);
}
