// 확장 효과 묶음 g1. 이름 접두어: g1_
const charsOf = (G, p) => G.players[p].chars;
export default {
  steps: {
    // 자신의 덱 전체에서 조건에 맞는 캐릭터를 n장까지 등장시키고 덱을 섞는다. a: { filter, n, state }
    g1_playFromDeck: (G, db, item, h) => {
      const { P, ctx, a } = h;
      const f = { ...(a.filter || {}) }; if (!f.type && !f.typeAny) f.type = 'character';
      const cands = P.deck.filter(u => h.matchFilter(G, db, u, f, ctx));
      const s = h.pickFrom(cands, a.n || 1, '덱에서 등장시킬 카드를 고르세요', true);
      if (s === 'wait') return s;
      for (const u of s) {
        if (P.chars.length >= h.MAX_CHARS) h.moveCard(G, db, P.chars[0], 'trash');
        h.moveCard(G, db, u, 'chars', { rested: a.state === 'rested' }); h.onCharEnter(G, db, u, ctx.p);
      }
      h.shuffle(G, P.deck); h.log(G, '덱을 섞음', ctx.p);
    },
    // 자신의 덱 전체에서 조건에 맞는 카드를 n장까지 공개해 패에 더하고 덱을 섞는다. a: { filter, n }
    g1_deckToHand: (G, db, item, h) => {
      const { P, ctx, a } = h;
      const cands = P.deck.filter(u => h.matchFilter(G, db, u, a.filter || {}, ctx));
      const s = h.pickFrom(cands, a.n || 1, '덱에서 패에 더할 카드를 고르세요', true);
      if (s === 'wait') return s;
      for (const u of s) { h.ev(G, { t: 'reveal', uid: u, no: G.cards[u].no, p: ctx.p }); h.moveCard(G, db, u, 'hand'); }
      h.shuffle(G, P.deck); h.log(G, '덱을 섞음', ctx.p);
    },
    // 내 패에서 상대가 n장을 골라 버린다. a: { n }
    g1_oppChoosesDiscard: (G, db, item, h) => {
      const { P, ctx, a } = h;
      const s = h.pickFrom([...P.hand], a.n || 1, '상대 패에서 버릴 카드를 고르세요', false, h.opp(ctx.p));
      if (s === 'wait') return s;
      for (const u of s) h.moveCard(G, db, u, 'trash');
      if (s.length) h.log(G, `패 ${s.length}장을 상대가 골라 버림`, ctx.p);
    },
    // 상대 패에서 n장을 (뒷면 상태로) 골라 공개한다. 공개한 카드는 ctx.g1Revealed에 남는다. a: { n }
    g1_revealOppHand: (G, db, item, h) => {
      const { ctx, a } = h;
      const O = G.players[h.opp(ctx.p)];
      if (!item.g1Pick) {
        const pool = [...O.hand], n = Math.min(a.n || 1, pool.length), pick = [];
        // 뒷면에서 고르는 것이라 무작위와 같다 (재현성을 위해 게임 난수 사용)
        for (let i = 0; i < n; i++) { const tmp = pool.slice(); h.shuffle(G, tmp); const u = tmp[0]; pick.push(u); pool.splice(pool.indexOf(u), 1); }
        item.g1Pick = pick;
      }
      ctx.g1Revealed = item.g1Pick;
      for (const u of item.g1Pick) h.ev(G, { t: 'reveal', uid: u, no: G.cards[u].no, p: ctx.p });
      h.log(G, `상대 패 ${item.g1Pick.length}장 공개: ${item.g1Pick.map(u => h.nm(G, db, u)).join(', ')}`, ctx.p);
      ctx.prevDone = item.g1Pick.length > 0;
    },
    // 라이프 맨 위 n장을 그 주인의 덱 맨 아래로. a: { side:'opp'|'self', n }
    g1_lifeTopToDeckBottom: (G, db, item, h) => {
      const { ctx, a } = h;
      const pi = a.side === 'opp' ? h.opp(ctx.p) : ctx.p, L = G.players[pi].life;
      for (let k = 0; k < (a.n || 1) && L.length; k++) { h.moveCard(G, db, L[L.length - 1].uid, 'deck', { bottom: true }); h.ev(G, { t: 'life', p: pi, delta: -1 }); }
    },
    // 패가 n장이 되도록 뽑는다. a: { n }
    g1_drawTo: (G, db, item, h) => {
      const { P, ctx, a } = h;
      const k = Math.max(0, (a.n || 0) - P.hand.length);
      if (k) h.drawN(G, db, ctx.p, k); else ctx.prevDone = false;
    },
    // 덱 위 look장을 보고 take장까지 트래시, 나머지는 덱 아래로. a: { look, take }
    g1_lookTrash: (G, db, item, h) => {
      const { P, ctx, a } = h;
      if (!item.g1Looked) { item.g1Looked = P.deck.slice(0, a.look || 1); h.ev(G, { t: 'look', p: ctx.p, uids: item.g1Looked }); }
      const looked = item.g1Looked.filter(u => P.deck.includes(u));
      const s = h.pickFrom(looked, a.take || 1, `덱 위 ${looked.length}장 중 트래시에 놓을 카드를 고르세요`, true);
      if (s === 'wait') return s;
      // AI는 선택에서 점수 낮은 카드를 버리는 쪽이 유리하므로 그대로 둔다
      for (const u of s) h.moveCard(G, db, u, 'trash');
      for (const u of looked.filter(u => !s.includes(u))) h.moveCard(G, db, u, 'deck', { bottom: true });
      h.log(G, `덱 위 ${looked.length}장 중 ${s.length}장을 트래시에 놓음`, ctx.p);
    },
    // 대상의 코스트를 (이번 턴 동안) 0으로. a: { target, duration }
    g1_setCostZero: (G, db, item, h) => h.each(u => {
      const now = h.costOf(G, db, u);
      if (now > 0) h.addMod(G, { kind: 'costMod', target: u, value: -now, duration: h.a.duration || 'turn' }, h.ctx.p);
      h.ev(G, { t: 'cost', uid: u, amount: -now });
    }),
    // 조건에 맞는 내 모든 캐릭터에게 레스트 두웅!!을 1장씩까지. a: { filter, n }
    g1_attachEach: (G, db, item, h) => {
      const { P, ctx, a } = h;
      let done = 0;
      for (const u of P.chars.filter(u => h.matchFilter(G, db, u, a.filter || {}, ctx))) {
        for (let k = 0; k < (a.n || 1) && P.donRested > 0; k++) { P.donRested--; G.cards[u].don++; done++; }
        h.ev(G, { t: 'attach', uid: u, don: G.cards[u].don });
      }
      if (done) h.fireEvt(G, db, 'onDonAttached', (e, x, o) => o === ctx.p); else ctx.prevDone = false;
    },
    // 덱 맨 위를 공개하고, filter에 맞는지 ctx.g1TopMatch에 기록한다. a: { filter }
    g1_revealTop: (G, db, item, h) => {
      const { P, ctx, a } = h;
      const u = P.deck[0];
      ctx.g1Top = u || null; ctx.g1TopMatch = !!u && h.matchFilter(G, db, u, a.filter || {}, ctx);
      if (u) { h.ev(G, { t: 'reveal', uid: u, no: G.cards[u].no, p: ctx.p }); h.log(G, `덱 맨 위 공개: ${h.nm(G, db, u)}`, ctx.p); }
    },
    // 공개한 덱 맨 위 카드를 등장시킨다. a: { state }
    g1_playTop: (G, db, item, h) => {
      const { P, ctx, a } = h; const u = ctx.g1Top;
      if (!u || P.deck[0] !== u) { ctx.prevDone = false; return; }
      if (P.chars.length >= h.MAX_CHARS) h.moveCard(G, db, P.chars[0], 'trash');
      h.moveCard(G, db, u, 'chars', { rested: a.state === 'rested' }); h.onCharEnter(G, db, u, ctx.p);
    },
    // 공개한 덱 맨 위 카드를 덱 맨 아래로
    g1_topToBottom: (G, db, item, h) => {
      const { P, ctx } = h; const u = ctx.g1Top;
      if (u && P.deck[0] === u) h.moveCard(G, db, u, 'deck', { bottom: true });
    },
    // 패를 전부 덱에 넣고 섞은 뒤 같은 수만큼 뽑는다
    g1_handRefresh: (G, db, item, h) => {
      const { P, ctx } = h; const n = P.hand.length;
      for (const u of [...P.hand]) h.moveCard(G, db, u, 'deck');
      h.shuffle(G, P.deck); h.log(G, `패 ${n}장을 덱에 넣고 섞음`, ctx.p);
      if (n) h.drawN(G, db, ctx.p, n);
    },
    // 이번 턴 동안 이 카드의 원래 파워를 어택 중인 상대 카드의 파워와 같게
    g1_setBaseToAttacker: (G, db, item, h) => {
      const { ctx } = h; const atk = G.battle?.attacker;
      if (!atk || !G.cards[ctx.src] || !['chars', 'leader'].includes(h.zoneOf(G, ctx.src))) { ctx.prevDone = false; return; }
      const v = h.power(G, db, atk);
      h.addMod(G, { kind: 'setBase', target: ctx.src, value: v, duration: 'turn' }, ctx.p);
      h.ev(G, { t: 'power', uid: ctx.src, set: v, now: h.power(G, db, ctx.src) });
    },
    // 대상을 액티브로 하고 같은 카드에 파워 +amount (이번 턴). a: { target, amount }
    g1_activeAndPower: (G, db, item, h) => h.each(u => {
      G.cards[u].rested = false; h.ev(G, { t: 'active', uid: u });
      h.addMod(G, { kind: 'power', target: u, value: h.a.amount, duration: h.a.duration || 'turn' }, h.ctx.p);
      h.ev(G, { t: 'power', uid: u, amount: h.a.amount, now: h.power(G, db, u) });
    }),
    // 속성(참격 등)을 가진 내 캐릭터 count장까지 파워 +amount. a: { attr, amount, count, duration }
    g1_powerByAttr: (G, db, item, h) => {
      const { P, ctx, a } = h;
      const cands = P.chars.filter(u => (h.def(G, db, u).attr || []).includes(a.attr));
      const s = h.pickFrom(cands, a.count || 1, `${a.attr} 속성 캐릭터를 고르세요`, true);
      if (s === 'wait') return s;
      for (const u of s) { h.addMod(G, { kind: 'power', target: u, value: a.amount, duration: a.duration || 'turn' }, ctx.p); h.ev(G, { t: 'power', uid: u, amount: a.amount, now: h.power(G, db, u) }); }
    },
  },
  conds: {
    // g1_revealOppHand로 공개한 카드 중 해당 종류가 있다 (v: 'event' 등)
    g1_revealedHasType: (G, db, v, ctx, h) => (ctx.g1Revealed || []).some(u => h.def(G, db, u)?.type === v),
    // g1_revealTop으로 공개한 카드가 조건에 맞았다
    g1_topMatches: (G, db, v, ctx) => !!ctx.g1TopMatch === (v !== false),
    // 자신의 「이름」 캐릭터가 있다 (v: 이름 문자열 또는 배열)
    g1_hasCharName: (G, db, v, ctx, h) => {
      const names = Array.isArray(v) ? v : [v];
      return charsOf(G, ctx.p).some(u => { const c = h.def(G, db, u); return c && names.some(n => c.name === n); });
    },
    // 양쪽 필드 어딘가에 코스트 v 이하(기본 0)인 캐릭터가 있다
    g1_anyCharCostAtMost: (G, db, v, ctx, h) => [0, 1].some(p => charsOf(G, p).some(u => h.costOf(G, db, u) <= (v ?? 0))),
    // 자신의 액티브 두웅!!이 v장 이상
    g1_activeDonAtLeast: (G, db, v, ctx) => G.players[ctx.p].donActive >= v,
    // 자신의 라이프 + 패 합계가 v장 이하
    g1_lifePlusHandAtMost: (G, db, v, ctx) => { const P = G.players[ctx.p]; return P.life.length + P.hand.length <= v; },
  },
  costs: {},
};
