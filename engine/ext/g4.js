// 확장 효과 묶음 g4 (OP11~OP13). 이름 접두어: g4_
const fieldDon = (G, p) => [G.players[p].leader, G.players[p].stage, ...G.players[p].chars].filter(Boolean).reduce((s, u) => s + (G.cards[u]?.don || 0), 0);
const donOnField = (G, p) => G.players[p].donActive + G.players[p].donRested + fieldDon(G, p);
const cardOf = (G, db, h, u) => h.def(G, db, u);
// 앞 단계에서 고른 카드를 기억했다가 '그 카드'에 다시 적용한다 (같은 능력 안에서만 유효)
const remember = (ctx, uids) => { ctx.g4last = [...uids]; };
const putChar = (G, db, h, u, p, rested = false) => {
  const P = G.players[p], c = h.def(G, db, u);
  if (c.type === 'stage') { if (P.stage) h.moveCard(G, db, P.stage, 'trash'); h.moveCard(G, db, u, 'stage', { rested }); return; }
  if (P.chars.length >= h.MAX_CHARS) { const victim = [...P.chars].sort((a, b) => h.costOf(G, db, a) - h.costOf(G, db, b))[0]; h.moveCard(G, db, victim, 'trash'); }
  h.moveCard(G, db, u, 'chars', { rested }); h.onCharEnter(G, db, u, p);
};
// 상대(또는 지정한 플레이어)가 고르게 하는 선택. 사람이면 대기, AI면 덜 중요한 카드부터.
const chooseFor = (G, db, item, h, chooser, pool, n, text, exact) => {
  if (item.sel) return item.sel;
  if (!pool.length) return item.sel = [];
  if (exact && pool.length <= n) return item.sel = [...pool];
  if (G.ai[chooser]) { const s = h.aiPickTargets(G, db, { do: 'discard' }, pool, n, item.ctx, chooser); return item.sel = s.slice(0, n); }
  h.pushFront(G, [item]);
  G.pending = { type: 'target', p: chooser, options: pool, min: exact ? Math.min(n, pool.length) : 0, max: Math.min(n, pool.length), text, src: item.ctx.src };
  return 'wait';
};
export default {
  steps: {
    // 임의의 코스트를 선언하고 상대 덱 위 1장을 공개. 같으면 then 단계를 실행.
    g4_declareReveal(G, db, item, h) {
      const { ctx, a } = item, O = G.players[h.opp(ctx.p)];
      if (item.choice === undefined) {
        if (G.ai[ctx.p]) item.choice = 4;
        else {
          h.pushFront(G, [item]);
          const options = Array.from({ length: 11 }, (_, k) => []);
          G.pending = { type: 'option', key: 'g4DeclareCost', p: ctx.p, src: ctx.src, text: '코스트를 하나 선언하세요. 상대 덱 맨 위 카드의 코스트와 같으면 효과가 발동해요.', options, labels: options.map((_, k) => '코스트 ' + k) };
          return 'wait';
        }
      }
      const declared = item.choice;
      const top = O.deck[0];
      if (!top) { h.log(G, `코스트 ${declared} 선언 · 상대 덱이 비어 있어요`, ctx.p); ctx.prevDone = false; return; }
      const c = h.def(G, db, top);
      h.ev(G, { t: 'reveal', uid: top, no: G.cards[top].no, p: ctx.p });
      const hit = (c.cost ?? -1) === declared;
      h.log(G, `코스트 ${declared} 선언 → 상대 덱 위 「${c.name}」(코스트 ${c.cost ?? '-'}) 공개 · ${hit ? '적중!' : '빗나감'}`, ctx.p);
      ctx.prevDone = hit;
      if (hit && a.then?.length) h.pushFront(G, a.then.map(s => ({ a: s, ctx })));
    },
    // 상대 덱 위 1장을 본다 (나만 확인, 순서는 그대로)
    g4_lookOppTop(G, db, item, h) {
      const { ctx } = item, O = G.players[h.opp(ctx.p)];
      const top = O.deck[0]; if (!top) return;
      h.ev(G, { t: 'look', p: ctx.p, uids: [top] });
      h.log(G, '상대 덱 위 1장을 확인함', ctx.p);
    },
    // 파워 변경 후 그 카드를 기억
    g4_power(G, db, item, h) {
      const { a, ctx } = item;
      const s = h.tgt(); if (s === 'wait') return 'wait';
      if (!s.length) ctx.prevDone = false;
      for (const u of s) { h.addMod(G, { kind: 'power', target: u, value: a.amount, duration: a.duration }, ctx.p); h.ev(G, { t: 'power', uid: u, amount: a.amount, now: h.power(G, db, u) }); }
      remember(ctx, s);
    },
    // 기억한 '그 카드'의 파워 변경
    g4_lastPower(G, db, item, h) {
      const { a, ctx } = item;
      for (const u of ctx.g4last || []) if (G.cards[u] && ['chars', 'leader'].includes(h.zoneOf(G, u))) { h.addMod(G, { kind: 'power', target: u, value: a.amount, duration: a.duration }, ctx.p); h.ev(G, { t: 'power', uid: u, amount: a.amount, now: h.power(G, db, u) }); }
    },
    // 기억한 '그 카드'에 키워드 부여 (예: blockerDisabled = 이 카드의 어택에 블로커 발동 불가)
    g4_lastGrant(G, db, item, h) {
      const { a, ctx } = item;
      for (const u of ctx.g4last || []) if (G.cards[u]) { h.addMod(G, { kind: 'grant', target: u, value: a.keyword, duration: a.duration }, ctx.p); h.ev(G, { t: 'grant', uid: u, keyword: a.keyword }); }
    },
    // 두웅!! 부여(비용으로도 사용) 후 그 카드를 기억
    g4_attachDon(G, db, item, h) {
      const { a, ctx } = item, P = G.players[ctx.p];
      const s = h.tgt(); if (s === 'wait') return 'wait';
      const pool = a.state === 'active' ? 'donActive' : 'donRested';
      ctx.prevDone = false;
      for (const u of s) { const k = Math.min(a.n || 1, P[pool]); if (!k) continue; P[pool] -= k; G.cards[u].don += k; h.ev(G, { t: 'attach', uid: u, don: k }); ctx.prevDone = true; }
      remember(ctx, s);
    },
    // 상대가 자신의 트래시에서 카드 N장을 원하는 순서로 덱 맨 아래로
    g4_oppTrashToDeckBottom(G, db, item, h) {
      const { a, ctx } = item, o = h.opp(ctx.p), O = G.players[o];
      const pool = O.trash.filter(u => h.matchFilter(G, db, u, a.filter || {}, ctx));
      const s = chooseFor(G, db, item, h, o, pool, a.n || 1, `트래시에서 덱 맨 아래로 되돌릴 카드 ${a.n || 1}장을 고르세요 (고른 순서대로 아래에 놓여요)`, true);
      if (s === 'wait') return 'wait';
      for (const u of s) h.moveCard(G, db, u, 'deck', { bottom: true });
      ctx.prevDone = s.length > 0;
    },
    // 상대는 두웅!! 덱에서 두웅!! N장을 추가할 수 있다 (상대가 선택)
    g4_oppMayAddDon(G, db, item, h) {
      const { a, ctx } = item, o = h.opp(ctx.p), O = G.players[o];
      if (!O.donDeck) return;
      if (item.choice === undefined) {
        if (G.ai[o]) item.choice = 1;
        else { h.pushFront(G, [item]); G.pending = { type: 'option', key: 'g4OppAddDon', p: o, src: ctx.src, text: `두웅!! 덱에서 두웅!! ${a.n || 1}장을 ${a.state === 'rested' ? '레스트' : '액티브'} 상태로 추가할까요?`, options: [[], []], labels: ['추가하지 않는다', '추가한다'] }; return 'wait'; }
      }
      if (item.choice !== 1) return;
      const k = Math.min(a.n || 1, O.donDeck); O.donDeck -= k; if (a.state === 'rested') O.donRested += k; else O.donActive += k;
      h.ev(G, { t: 'don', p: o, add: k, state: a.state || 'active' });
    },
    // 상대는 자신의 패에서 조건에 맞는 캐릭터 카드를 1장까지 등장시킨다 (상대가 선택)
    g4_oppPlayFromHand(G, db, item, h) {
      const { a, ctx } = item, o = h.opp(ctx.p), O = G.players[o];
      const pool = O.hand.filter(u => h.matchFilter(G, db, u, { type: 'character', ...(a.filter || {}) }, { ...ctx, p: o }));
      if (item.sel === undefined) {
        if (!pool.length) return;
        if (G.ai[o]) item.sel = [...pool].sort((x, y) => (h.def(G, db, y).cost || 0) - (h.def(G, db, x).cost || 0)).slice(0, 1);
        else { h.pushFront(G, [item]); G.pending = { type: 'target', p: o, options: pool, min: 0, max: 1, text: '패에서 등장시킬 캐릭터 카드를 1장까지 고르세요', src: ctx.src }; return 'wait'; }
      }
      for (const u of item.sel) putChar(G, db, h, u, o);
    },
    // 패에서 '자신 필드의 두웅!! 수 이하의 코스트' 캐릭터 카드를 1장까지 등장
    g4_playFromHandDonCap(G, db, item, h) {
      const { a, ctx } = item, P = G.players[ctx.p];
      const cap = donOnField(G, ctx.p);
      const pool = P.hand.filter(u => h.matchFilter(G, db, u, { type: 'character', ...(a.filter || {}) }, ctx) && (h.def(G, db, u).cost || 0) <= cap);
      const s = item.sel || (pool.length ? (G.ai[ctx.p] ? (item.sel = [...pool].sort((x, y) => (h.def(G, db, y).cost || 0) - (h.def(G, db, x).cost || 0)).slice(0, 1)) : null) : (item.sel = []));
      if (!s) { h.pushFront(G, [item]); G.pending = { type: 'target', p: ctx.p, options: pool, min: 0, max: 1, text: `패에서 코스트 ${cap} 이하인 캐릭터 카드를 1장까지 등장시키세요`, src: ctx.src }; return 'wait'; }
      for (const u of s) putChar(G, db, h, u, ctx.p, a.state === 'rested');
      ctx.prevDone = s.length > 0;
    },
    // 덱 위 1장을 공개하고 조건에 맞는 캐릭터면 등장시킬 수 있다. 등장시킨 경우 grant 부여.
    g4_revealTopPlay(G, db, item, h) {
      const { a, ctx } = item, P = G.players[ctx.p];
      const top = P.deck[0]; if (!top) { ctx.prevDone = false; return; }
      if (!item.revealed) { item.revealed = true; h.ev(G, { t: 'reveal', uid: top, no: G.cards[top].no, p: ctx.p }); h.log(G, `덱 위 「${h.def(G, db, top).name}」 공개`, ctx.p); }
      const ok = h.matchFilter(G, db, top, { type: 'character', ...(a.filter || {}) }, ctx);
      if (!ok) { ctx.prevDone = false; return; }
      if (item.choice === undefined) {
        if (G.ai[ctx.p]) item.choice = 1;
        else { h.pushFront(G, [item]); G.pending = { type: 'option', key: 'g4RevealPlay', p: ctx.p, src: ctx.src, text: `공개한 「${h.def(G, db, top).name}」를 등장시킬까요?`, options: [[], []], labels: ['등장시키지 않는다', '등장시킨다'] }; return 'wait'; }
      }
      if (item.choice !== 1) { ctx.prevDone = false; return; }
      putChar(G, db, h, top, ctx.p);
      if (a.grant) { h.addMod(G, { kind: 'grant', target: top, value: a.grant, duration: a.duration || 'turn' }, ctx.p); h.ev(G, { t: 'grant', uid: top, keyword: a.grant }); }
      ctx.prevDone = true;
    },
    // 상대의 캐릭터 또는 두웅!!을 합계 N장까지 레스트
    g4_restCharsOrDon(G, db, item, h) {
      const { a, ctx } = item, o = h.opp(ctx.p), O = G.players[o], n = a.n || 2;
      const chars = O.chars.filter(u => !G.cards[u].rested && h.matchFilter(G, db, u, a.filter || {}, ctx));
      if (item.choice === undefined) {
        const maxC = Math.min(n, chars.length);
        if (G.ai[ctx.p]) item.choice = maxC;
        else {
          const options = Array.from({ length: maxC + 1 }, () => []);
          h.pushFront(G, [item]);
          G.pending = { type: 'option', key: 'g4RestSplit', p: ctx.p, src: ctx.src, text: `레스트할 상대 캐릭터 수를 고르세요 (나머지는 상대 두웅!!, 합계 ${n}장까지)`, options, labels: options.map((_, k) => `캐릭터 ${k}장 + 두웅!! ${Math.min(n - k, O.donActive)}장`) };
          return 'wait';
        }
      }
      const k = item.choice;
      const steps = [];
      if (k > 0) steps.push({ do: 'rest', target: { side: 'opp', zone: 'character', count: k, upTo: false, filter: { ...(a.filter || {}), state: 'active' } } });
      if (n - k > 0) steps.push({ do: 'restDon', n: n - k, side: 'opp' });
      h.pushFront(G, steps.map(s => ({ a: s, ctx })));
    },
    // 자신의 특정 특징 캐릭터 또는 패 1장을 트래시에 놓는다 (비용)
    g4_trashCharOrHand(G, db, item, h) {
      const { a, ctx } = item, P = G.players[ctx.p];
      const pool = [...P.chars.filter(u => h.def(G, db, u).traits.some(t => t.includes(a.trait))), ...P.hand];
      const sel = chooseFor(G, db, item, h, ctx.p, pool, 1, '트래시에 놓을 캐릭터 또는 패 1장을 고르세요', true);
      if (sel === 'wait') return 'wait';
      for (const u of sel) h.moveCard(G, db, u, 'trash');
      ctx.prevDone = sel.length > 0;
    },
    // 패에서 N장을 골라 각각 덱 맨 위 또는 맨 아래로 (고른 순서대로)
    g4_handToDeckTopOrBottom(G, db, item, h) {
      const { a, ctx } = item, P = G.players[ctx.p], n = a.n || 1;
      if (!item.picked) {
        const s = chooseFor(G, db, item, h, ctx.p, [...P.hand], n, `덱으로 되돌릴 패 ${n}장을 고르세요 (고른 순서대로 처리)`, true);
        if (s === 'wait') return 'wait';
        item.picked = [...s]; item.dest = [];
      }
      while (item.dest.length < item.picked.length) {
        if (item.choice === undefined) {
          if (G.ai[ctx.p]) item.choice = 1;
          else { const u = item.picked[item.dest.length]; h.pushFront(G, [item]); G.pending = { type: 'option', key: 'g4TopBottom', p: ctx.p, src: ctx.src, text: `「${h.def(G, db, u).name}」를 어디로 되돌릴까요?`, options: [[], []], labels: ['덱 맨 위', '덱 맨 아래'] }; return 'wait'; }
        }
        item.dest.push(item.choice); delete item.choice;
      }
      item.picked.forEach((u, k) => h.moveCard(G, db, u, 'deck', { bottom: item.dest[k] === 1 }));
      h.log(G, `패 ${item.picked.length}장을 덱으로 되돌림`, ctx.p);
    },
  },
  conds: {
    // 자신의 라이프 수가 상대의 라이프 수 이하
    g4_lifeAtMostOpp: (G, db, v, ctx, h) => G.players[ctx.p].life.length <= G.players[h.opp(ctx.p)].life.length,
    // 자신의 트래시에 이벤트가 N장 이상
    g4_trashEventsAtLeast: (G, db, v, ctx, h) => G.players[ctx.p].trash.filter(u => h.def(G, db, u)?.type === 'event').length >= v,
    // 자신의 리더·캐릭터·스테이지에 부여된 두웅!!이 합계 N장 이상
    g4_attachedDonAtLeast: (G, db, v, ctx) => fieldDon(G, ctx.p) >= v,
    // 자신의 레스트 상태인 카드(리더·캐릭터·스테이지·코스트 에리어 두웅!!)가 N장 이상
    g4_restedCardsAtLeast: (G, db, v, ctx) => {
      const P = G.players[ctx.p];
      return [P.leader, P.stage, ...P.chars].filter(Boolean).filter(u => G.cards[u]?.rested).length + P.donRested >= v;
    },
    // 자신의 액티브 상태인 두웅!!이 N장 이하
    g4_activeDonAtMost: (G, db, v, ctx) => G.players[ctx.p].donActive <= v,
    // 자신의 캐릭터가 특정 특징(포함)을 가진 캐릭터뿐 (캐릭터가 1장 이상 있어야 함)
    g4_onlyCharsWithTrait: (G, db, v, ctx, h) => { const cs = G.players[ctx.p].chars; return cs.length > 0 && cs.every(u => h.def(G, db, u).traits.some(t => t.includes(v))); },
    // 서로의 필드에 코스트 N 이상인 캐릭터가 있음
    g4_anyCharCostAtLeast: (G, db, v, ctx, h) => [0, 1].some(p => G.players[p].chars.some(u => h.costOf(G, db, u) >= v)),
  },
  costs: {
    g4_attachDon: (G, db, a, ctx, h) => G.players[ctx.p][a.state === 'active' ? 'donActive' : 'donRested'] >= (a.n || 1) && h.targetCandidates(G, db, a.target, ctx).length > 0,
    // 자신의 특정 특징 캐릭터 또는 패 1장을 트래시에 (비용)
    g4_trashCharOrHand: (G, db, a, ctx, h) => G.players[ctx.p].hand.length > 0 || G.players[ctx.p].chars.some(u => h.def(G, db, u).traits.some(t => t.includes(a.trait))),
  },
};
