import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { startFirstHand } from '../ui/first-hand-model.js';

const read = name => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), 'utf8'));
const list = read('cards'), db = { list, cards: new Map(list.map(c => [c.no, c])), effects: read('effects') };
const ids = { sanjiNo: 'ST01-004', leaderNo: 'ST01-001', opponentNo: 'ST03-001', counterNo: 'ST01-009' };
const allowed = { play: ['play'], refresh: ['refresh'], attach: ['attach'], defend: ['counter', 'take'], done: [] };
const actions = ['play', 'refresh', 'attach', 'counter', 'take', 'block', '', null, { type: 'play' }];

function checkRejected(model) {
  const before = model.view;
  for (const action of actions.filter(a => !allowed[before.phase].includes(a))) {
    assert.throws(() => model.act(action), Error);
    assert.deepEqual(model.view, before);
  }
}

for (const choice of ['counter', 'take']) test(`opening → defense → ${choice}`, () => {
  const model = startFirstHand(db);
  const first = { ...ids, phase: 'play', active: 2, rested: 0, attached: 0, power: 5000, life: 5, branch: null };
  assert.deepEqual(model.view, first);
  assert.equal(db.cards.get(first.sanjiNo).cost, 2);
  assert.equal(db.cards.get(first.counterNo).counter, 1000);
  assert.equal(db.cards.get(first.opponentNo).power, 5000);
  const recap = { ...first, active: 3, attached: 1, power: 6000 };
  for (const [action, expected] of [
    ['play', { ...first, phase: 'refresh', active: 0, rested: 2 }],
    ['refresh', { ...first, phase: 'attach', active: 4 }],
    ['attach', { ...recap, phase: 'defend' }],
    [choice, { ...recap, phase: 'done', life: choice === 'counter' ? 5 : 4, branch: choice }],
  ]) {
    checkRejected(model);
    assert.deepEqual(model.act(action), expected);
    assert.deepEqual(model.view, expected);
  }
  checkRejected(model);
});

// Test-only card variants distinguish a rules-driven model from a canned script.
function variant(no, patch) {
  const cards = new Map(db.cards);
  cards.set(no, { ...cards.get(no), ...patch });
  return { ...db, cards };
}
test('engine rejects a play the learner cannot pay for', () => {
  const model = startFirstHand(variant(ids.sanjiNo, { cost: 3 }));
  const before = model.view;
  assert.throws(() => model.act('play'), /낼 수 없는/);
  assert.deepEqual(model.view, before);
});
test('attack wins a tie even after the +1000 counter', () => {
  const model = startFirstHand(variant(ids.opponentNo, { power: 6000 }));
  for (const action of ['play', 'refresh', 'attach', 'counter']) model.act(action);
  assert.equal(model.view.life, 4);
});
