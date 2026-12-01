// Printed continuous effects; never add these to the card's innate keywords.
const grant = keyword => ({do:'grant', keyword});
const ownChars = filter => ({side:'self', zone:'character', filter});
const selfAndNamed = (step, name) => [step, {...step, target:ownChars({name})}];

export function patchStaticKeywords(base, x) {
  if (!['OP04-118','OP15-070','OP15-071','OP15-024','ST27-004'].includes(base)) return;
  x.abilities = x.abilities.map(ab => {
    if (ab.timing !== 'static') return ab;
    let steps;
    switch (base) {
      case 'OP04-118':
        steps = [{...grant('rush'), target:ownChars({notThis:true, costMin:3, color:'red'})}]; break;
      case 'OP15-070': case 'OP15-071': {
        const fuza = base === 'OP15-070';
        const step = ab.during === 'oppTurn' ? {do:'setBasePower', value:6000} : grant(fuza ? 'unblockable' : 'doubleAttack');
        steps = selfAndNamed(step, fuza ? '슈라' : '오움'); break;
      }
      case 'OP15-024': steps = [grant('blocker'), grant('resistOppLeaderCharacterRest')]; break;
      case 'ST27-004': steps = [grant('blocker'), {do:'costMod', amount:1, perOwnerTrash:4}]; break;
    }
    return {...ab, steps}; // keep original timing, during, Leader condition and Korean text
  });
  // All previously manual clauses on these five exact card numbers are now encoded.
  x.coverage = 1; x.unparsed = [];
}
