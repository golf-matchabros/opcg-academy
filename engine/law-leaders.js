// Hand-audited overlays. Keep printed text, timings and print aliases in the DB.
const supernovas = '초신성', heart = '하트 해적단';
const pair = { traitAny: [supernovas, heart] };
const step = (op, fields = {}) => ({ do: 'lawLeader', op, ...fields });
const corrections = {
  'OP01-002': ab => ({ ...ab, steps: [step('swapFromHand')] }),
  'OP10-022': ab => ({ ...ab, condition: { ownTotalCharacterCostAtLeast: 5 }, steps: [step('revealLife')] }),
  'OP14-001': ab => ({ ...ab, condition: { charCountAtLeast: { n: 2, filter: pair } }, optional: true, steps: [step('swapPower')] }),
  'P-086': ab => ({ ...ab, condition: { lawBottomCostPayable: true }, cost: ab.cost.slice(0, 1), steps: [step('bottomCost')] }),
  'ST10-001': ab => ({ ...ab, steps: [ab.steps[0], step('handPlay', { filter: ab.steps[1].filter })] }),
};
export function normalizeLawLeader(no, effect) {
  const fix = corrections[no];
  if (!fix || !effect.abilities.some(ab => ab.timing === 'activateMain')) return;
  effect.abilities = effect.abilities.map(ab => ab.timing === 'activateMain' ? fix(ab) : ab);
  effect.coverage = 1; effect.unparsed = [];
}

// CR 8-3-1-1: DON−3 comes before checking the character's power. Try legal
// distributions on shallow projections; never pay a partial activation up front.
export function canPayLawBottom(G, db, p, power) {
  const P = G.players[p]; if (!P.chars.length) return false;
  const sources = [[null, 'donRested', P.donRested], [null, 'donActive', P.donActive],
    ...[P.leader, ...P.chars].map(u => [u, 'don', G.cards[u].don])].filter(s => s[2] > 0);
  if (sources.reduce((sum, s) => sum + s[2], 0) < 3) return false;
  const sim = { ...G, players: [...G.players], cards: { ...G.cards } };
  sim.players[p] = { ...P, donDeck: P.donDeck + 3 };
  for (const [u] of sources) if (u) sim.cards[u] = { ...G.cards[u] };
  function tryCosts(i, left) {
    if (!left) return P.chars.some(u => power(sim, db, u) >= 3000);
    if (i === sources.length) return false;
    const [u, key, n] = sources[i], holder = u ? sim.cards[u] : sim.players[p];
    for (let k = Math.min(n, left); k >= 0; k--) {
      holder[key] = n - k;
      if (tryCosts(i + 1, left - k)) return true;
    }
    holder[key] = n;
    return false;
  }
  return tryCosts(0, 3);
}

export function resolveLawLeader(G, db, item, H) {
  const { a, ctx } = item, p = ctx.p, P = G.players[p];
  const { pickFrom, matchFilter, def, moveCard, onCharEnter, addMod, basePower, power, ev, log, maxChars } = H;
  const next = (op, fields) => G.queue.unshift({ a: step(op, fields), ctx });
  const play = u => {
    const from = moveCard(G, db, u, 'chars');
    if (from === 'life') ev(G, { t: 'life', p, delta: -1 });
    onCharEnter(G, db, u, p);
  };
  switch (a.op) {
    case 'swapFromHand': {
      if (P.chars.length !== 5) return;
      const sel = pickFrom([...P.chars], 1, '패로 되돌릴 내 캐릭터 1장을 고르세요', false);
      if (sel === 'wait') return sel;
      const u = sel[0]; if (!P.chars.includes(u)) return;
      const colors = def(G, db, u).colors;
      moveCard(G, db, u, 'hand');
      next('handPlay', { filter: { type: 'character', costMax: 5 }, differentFrom: [...colors] });
      return;
    }
    case 'handPlay': {
      const pool = P.hand.filter(u => matchFilter(G, db, u, a.filter, ctx) &&
        (!a.differentFrom || !def(G, db, u).colors.some(color => a.differentFrom.includes(color))));
      const sel = pickFrom(pool, 1, '패에서 등장시킬 캐릭터를 고르세요 (0~1장)');
      if (sel === 'wait') return sel;
      const u = sel[0]; if (!pool.includes(u)) return;
      if (P.chars.length >= maxChars) next('replace', { incoming: u });
      else play(u);
      return;
    }
    case 'replace': {
      const sel = pickFrom([...P.chars], 1, '빈자리를 만들기 위해 트래시에 놓을 내 캐릭터를 고르세요', false);
      if (sel === 'wait') return sel;
      if (!P.hand.includes(a.incoming) || !P.chars.includes(sel[0])) return;
      moveCard(G, db, sel[0], 'trash'); play(a.incoming);
      return;
    }
    case 'swapPower': {
      const pool = P.chars.filter(u => matchFilter(G, db, u, pair, ctx));
      if (pool.length < 2) return;
      const sel = pickFrom(pool, 2, '원래 파워를 맞바꿀 내 초신성 또는 하트 해적단 캐릭터 2장을 고르세요', false);
      if (sel === 'wait') return sel;
      if (sel.length !== 2 || sel[0] === sel[1] || !sel.every(u => pool.includes(u))) return;
      const values = sel.map(u => basePower(G, db, u)).reverse();
      sel.forEach((u, i) => addMod(G, { kind: 'setBase', target: u, value: values[i], duration: 'turn' }, p));
      sel.forEach((u, i) => ev(G, { t: 'power', uid: u, set: values[i], now: power(G, db, u) }));
      return;
    }
    case 'revealLife': {
      const top = P.life.at(-1); if (!top) return;
      const c = def(G, db, top.uid);
      ev(G, { t: 'reveal', uid: top.uid, no: c.no, p });
      log(G, `라이프 맨 위 공개: 「${c.name}」 (${c.no})`, p);
      if (!matchFilter(G, db, top.uid, { type: 'character', costMax: 5, trait: supernovas }, ctx)) return;
      // A revealed card is public only during the decision. Preserve a card
      // that was already face-up, and conceal a face-down card again on pass.
      next('lifePlay', { uid: top.uid, wasFaceUp: top.faceUp }); top.faceUp = true;
      return;
    }
    case 'lifePlay': {
      const top = P.life.at(-1); if (!top || top.uid !== a.uid) return;
      const sel = pickFrom([top.uid], 1, '공개한 라이프 캐릭터를 등장시킬까요? (0~1장)');
      if (sel === 'wait') return sel;
      top.faceUp = a.wasFaceUp;
      if (sel[0] === top.uid) play(top.uid);
      return;
    }
    case 'bottomCost': {
      const pool = P.chars.filter(u => power(G, db, u) >= 3000);
      if (!pool.length) return;
      const sel = pickFrom(pool, 1, '비용으로 덱 맨 아래에 놓을 파워 3000 이상인 내 캐릭터를 고르세요', false);
      if (sel === 'wait') return sel;
      if (!pool.includes(sel[0])) return;
      moveCard(G, db, sel[0], 'deck', { bottom: true });
      next('handPlay', { filter: { type: 'character', costMax: 4, trait: heart } });
      return;
    }
  }
}
