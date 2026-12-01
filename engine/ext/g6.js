// 확장 효과 묶음 g6. 이름 접두어: g6_
export default {
  steps: {
    // "상대는 자신의 패 N장을 덱 맨 아래로 되돌린다": 고르는 사람은 상대. AI 상대는 가장 싸산 카드를 고른다.
    g6_oppHandToDeckBottom(G, db, item, h) {
      const { a, ctx } = item;
      const pi = h.opp(ctx.p), O = G.players[pi], n = a.n || 1;
      if (!O.hand.length) { ctx.prevDone = false; return; }
      let sel = item.sel;
      if (!sel) {
        if (O.hand.length <= n) sel = [...O.hand];
        else if (G.ai[pi]) sel = [...O.hand].sort((x, y) => (h.def(G, db, x).cost || 0) - (h.def(G, db, y).cost || 0)).slice(0, n);
        else {
          h.pushFront(G, [item]);
          G.pending = { type: 'target', p: pi, options: [...O.hand], min: n, max: n, text: `덱 맨 아래로 되돌릴 내 패 ${n}장을 고르세요`, src: ctx.src };
          return 'wait';
        }
        item.sel = sel;
      }
      for (const u of sel) h.moveCard(G, db, u, 'deck', { bottom: true });
      h.log(G, `상대가 패 ${sel.length}장을 덱 맨 아래로 되돌림`, pi);
      ctx.prevDone = sel.length > 0;
    },
    // 자신의 리더는 자신의 캐릭터 1장당 파워 +N (효과 처리 시점의 장수로 계산)
    g6_leaderPowerPerChar(G, db, item, h) {
      const { a, ctx } = item, P = G.players[ctx.p];
      const v = (a.amount || 1000) * P.chars.length;
      if (!v) { ctx.prevDone = false; return; }
      h.addMod(G, { kind: 'power', target: P.leader, value: v, duration: a.duration || 'turn' }, ctx.p);
      h.ev(G, { t: 'power', uid: P.leader, amount: v, now: h.power(G, db, P.leader) });
    },
    // 자신의 패를 전부 덱 맨 아래로 (필요하면 섞기). 되돌린 수는 ctx.g6Returned
    g6_handAllToDeckBottom(G, db, item, h) {
      const { a, ctx } = item, P = G.players[ctx.p];
      const hand = [...P.hand];
      for (const u of hand) h.moveCard(G, db, u, 'deck', { bottom: true });
      if (a.shuffle) h.shuffle(G, P.deck);
      ctx.g6Returned = hand.length; ctx.prevDone = hand.length > 0;
      h.log(G, `패 ${hand.length}장을 덱 맨 아래로 되돌림`, ctx.p);
    },
    g6_drawReturned(G, db, item, h) { const n = item.ctx.g6Returned || 0; if (n) h.drawN(G, db, item.ctx.p, n); },
    // 라이프가 N장이 되도록 위에서부터 트래시로
    g6_trashLifeUntil(G, db, item, h) {
      const { a, ctx } = item, P = G.players[ctx.p], n = a.n ?? 1;
      let k = 0;
      while (P.life.length > n) { const top = P.life[P.life.length - 1]; h.moveCard(G, db, top.uid, 'trash'); k++; }
      if (k) h.ev(G, { t: 'life', p: ctx.p, delta: -k });
      ctx.prevDone = k > 0;
    },
    // 패의 (조건) 카드 1장까지를 라이프 맨 위에 앞면으로
    g6_handToLifeFaceUp(G, db, item, h) {
      const { a, ctx } = item, P = G.players[ctx.p];
      const pool = P.hand.filter(u => h.matchFilter(G, db, u, a.filter, ctx));
      const s = h.pickFrom(pool, 1, '라이프 맨 위에 앞면으로 더할 카드를 고르세요', true);
      if (s === 'wait') return s;
      for (const u of s) { h.moveCard(G, db, u, 'life', { faceUp: true }); const top = P.life[P.life.length - 1]; if (top && top.uid === u) top.faceUp = true; h.ev(G, { t: 'life', p: ctx.p, delta: +1 }); }
      ctx.prevDone = s.length > 0;
    },
    // 이번 턴 동안 이 캐릭터의 원래 파워 = 상대 리더의 파워
    g6_baseToOppLeader(G, db, item, h) {
      const { a, ctx } = item, O = G.players[h.opp(ctx.p)];
      const v = h.power(G, db, O.leader);
      h.addMod(G, { kind: 'setBase', target: ctx.src, value: v, duration: a.duration || 'turn' }, ctx.p);
      h.ev(G, { t: 'power', uid: ctx.src, set: v, now: h.power(G, db, ctx.src) });
    },
    // (조건) 캐릭터 1장당 1장 드로우, discard면 뽑은 수만큼 버리기
    g6_drawPerChar(G, db, item, h) {
      const { a, ctx } = item, P = G.players[ctx.p];
      const n = P.chars.filter(u => h.matchFilter(G, db, u, a.filter, ctx)).length;
      if (!n) { ctx.prevDone = false; return; }
      h.drawN(G, db, ctx.p, n);
      if (a.discard) h.pushFront(G, [{ a: { do: 'discard', n, upTo: false }, ctx }]);
    },
  },
  conds: {
    g6_noOtherNamed(G, db, name, ctx, h) { const P = G.players[ctx.p]; return !P.chars.some(u => u !== ctx.src && h.def(G, db, u).name === name); },
    g6_playedThisTurn(G, db, v, ctx) { return (G.cards[ctx.src]?.playedTurn === G.turn) === (v !== false); },
    g6_faceUpLifeAtLeast(G, db, n, ctx) { return G.players[ctx.p].life.filter(l => l.faceUp).length >= n; },
    g6_trashTypeAtLeast(G, db, v, ctx, h) { return G.players[ctx.p].trash.filter(u => h.def(G, db, u).type === v.type).length >= v.n; },
    // { side: self|opp|both, filter, min?, max? } : 캐릭터 수 비교
    g6_charFilterCount(G, db, v, ctx, h) {
      const sides = v.side === 'both' ? [0, 1] : [v.side === 'opp' ? h.opp(ctx.p) : ctx.p];
      const n = sides.reduce((s, p) => s + G.players[p].chars.filter(u => h.matchFilter(G, db, u, v.filter, ctx)).length, 0);
      return (v.min == null || n >= v.min) && (v.max == null || n <= v.max);
    },
    g6_charCountLessThanOpp(G, db, v, ctx, h) { return G.players[ctx.p].chars.length < G.players[h.opp(ctx.p)].chars.length; },
    g6_donFieldEither(G, db, n, ctx, h) {
      const f = p => { const P = G.players[p]; return P.donActive + P.donRested + h.fieldUids(G, p).reduce((s, u) => s + (G.cards[u].don || 0), 0); };
      return f(0) >= n || f(1) >= n;
    },
    g6_activeDonAtLeast(G, db, n, ctx) { return G.players[ctx.p].donActive >= n; },
    g6_oppDonFieldAtMost(G, db, n, ctx, h) { const p = h.opp(ctx.p), P = G.players[p]; return P.donActive + P.donRested + h.fieldUids(G, p).reduce((s, u) => s + (G.cards[u].don || 0), 0) <= n; },
  },
  costs: {},
};
