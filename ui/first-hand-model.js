import * as E from '../engine/core.js?v=202612020300';

const sanjiNo = 'ST01-004', leaderNo = 'ST01-001';
const opponentNo = 'ST03-001', counterNo = 'ST01-009';
const them = 0, me = 1;

// The engine's first seat takes turn one. Both boards have deterministic,
// trigger-free life and enough cards to resolve the lesson's draws normally.
function board(db, defense) {
  return E.createScenario({
    turn: defense ? 3 : 1, active: them, ai: [false, false],
    players: [
      { name: '상대', leader: opponentNo, donActive: defense ? 3 : 1,
        donDeck: defense ? 7 : 9, deck: Array(12).fill('ST03-006'), life: Array(5).fill('ST03-006') },
      { name: '나', leader: leaderNo, donDeck: defense ? 8 : 10, donActive: defense ? 2 : 0,
        hand: defense ? [counterNo] : [sanjiNo], deck: Array(12).fill(counterNo), life: Array(5).fill(counterNo) },
    ],
  }, db);
}

export function startFirstHand(db) {
  const opening = board(db, false), own = opening.players[me];
  E.apply(opening, db, them, { type: 'endTurn' }); // deal +2 DON!! from stock for the second seat
  let defense = null, phase = 'play', branch = null;

  // Resource and attack-power fields recap the opening. Life reflects the
  // separate defense drill once it begins; the attached DON!! never crosses over.
  const view = () => ({ phase, active: own.donActive, rested: own.donRested,
    attached: opening.cards[own.leader].don, power: E.power(opening, db, own.leader),
    life: (defense || opening).players[me].life.length, sanjiNo, leaderNo, opponentNo, counterNo, branch });

  return {
    get view() { return view(); },
    act(action) {
      if (phase === 'play' && action === 'play') {
        E.apply(opening, db, me, { type: 'play', uid: own.hand.find(u => opening.cards[u].no === sanjiNo) });
        phase = 'refresh';
      } else if (phase === 'refresh' && action === 'refresh') {
        E.apply(opening, db, me, { type: 'endTurn' });
        E.apply(opening, db, them, { type: 'endTurn' });
        phase = 'attach';
      } else if (phase === 'attach' && action === 'attach') {
        E.apply(opening, db, me, { type: 'attachDon', uid: own.leader, n: 1 });
        defense = board(db, true);
        E.apply(defense, db, them, { type: 'attack', uid: defense.players[them].leader, target: defense.players[me].leader });
        phase = 'defend';
      } else if (phase === 'defend' && (action === 'counter' || action === 'take')) {
        E.apply(defense, db, me, { type: 'counter', uid: action === 'counter' ? defense.players[me].hand[0] : null });
        branch = action;
        phase = 'done';
      } else {
        throw new Error('지금 장면에서 할 수 없는 행동이야.');
      }
      return view();
    },
  };
}
