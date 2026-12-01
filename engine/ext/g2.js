// 확장 효과 묶음 g2 (OP05~OP07, ST01~ST12). 이름 접두어: g2_
// 공통 규칙: 사람 차례면 pending을 걸고 'wait'를 돌려준다. 고른 결과는 item.sel(카드) / item.choice(선택지)로 돌아온다.
// 여러 번 묻는 효과는 item.g2 에 진행 상태를 저장한다.

const ask = (G, h, item, pend) => { h.pushFront(G, [item]); G.pending = { src: item.ctx.src, ...pend }; return 'wait'; };
const pickCards = (G, h, item, who, options, min, max, text, aiDo = 'ko') => {
  if (item.sel) { const s = item.sel; item.sel = null; return s; }
  if (!options.length) return [];
  if (G.ai[who]) return h.aiPickTargets(G, item.db, { do: aiDo }, options, max, item.ctx, who).slice(0, Math.max(min, Math.min(max, options.length)));
  return ask(G, h, item, { type: 'target', p: who, options, min: Math.min(min, options.length), max: Math.min(max, options.length), text });
};
const pickOption = (G, h, item, who, labels, text, aiIndex) => {
  if (item.choice !== undefined) { const c = item.choice; delete item.choice; return c; }
  if (G.ai[who]) return aiIndex ?? labels.length - 1;
  return ask(G, h, item, { type: 'option', p: who, options: labels.map(() => []), labels, text });
};
const cardName = (G, db, h, u) => h.def(G, db, u)?.name || '카드';
const powerMod = (G, db, h, ctx, u, value, duration) => { h.addMod(G, { kind: 'power', target: u, value, duration }, ctx.p); h.ev(G, { t: 'power', uid: u, amount: value, now: h.power(G, db, u) }); };
const grantMod = (G, h, ctx, u, keyword, duration) => { h.addMod(G, { kind: 'grant', target: u, value: keyword, duration }, ctx.p); h.ev(G, { t: 'grant', uid: u, keyword }); };
const playChar = (G, db, h, p, u, rested = false) => {
  const P = G.players[p];
  if (P.chars.length >= h.MAX_CHARS) return false;
  h.moveCard(G, db, u, 'chars', { rested }); h.onCharEnter(G, db, u, p); return true;
};
const attrOf = (G, db, h, u) => h.def(G, db, u)?.attr || [];

export default {
  steps: {
    // 대상 후보 중 특정 키워드(예: 【블로커】)를 가진 카드만 KO. a.target, a.keyword
    g2_koWithKeyword(G, db, item, h) {
      const { a, ctx } = item; item.db = db;
      const cands = h.targetCandidates(G, db, a.target, ctx).filter(u => h.hasKw(G, db, u, a.keyword));
      const s = pickCards(G, h, item, ctx.p, cands, a.target.upTo ? 0 : 1, a.target.count || 1, 'KO 시킬 카드를 고르세요');
      if (s === 'wait') return s;
      ctx.prevDone = false;
      for (const u of s) if (h.koCard(G, db, u, 'effect', ctx.p, ctx, false, true)) ctx.prevDone = true;
    },
    // 상대의 코스트 N 이하 스테이지 1장까지 KO (a.costMax)
    g2_trashOppStage(G, db, item, h) {
      const { a, ctx } = item, O = G.players[h.opp(ctx.p)], u = O.stage;
      ctx.prevDone = false;
      if (!u || (a.costMax != null && h.costOf(G, db, u) > a.costMax)) return;
      if (h.koCard(G, db, u, 'effect', ctx.p, ctx, false, true)) ctx.prevDone = true;
    },
    // 상대 캐릭터 count장까지, 파워 합계 sumMax 이하가 되도록 KO (OP05-007)
    g2_koPowerSum(G, db, item, h) {
      const { a, ctx } = item; item.db = db;
      const O = G.players[h.opp(ctx.p)];
      const cands = O.chars.filter(u => h.power(G, db, u) <= a.sumMax);
      if (!cands.length) { ctx.prevDone = false; return; }
      let s;
      if (G.ai[ctx.p] && !item.sel) {
        const sorted = [...cands].sort((x, y) => h.power(G, db, y) - h.power(G, db, x)); s = []; let sum = 0;
        for (const u of sorted) { if (s.length >= a.count) break; const p = h.power(G, db, u); if (sum + p <= a.sumMax) { s.push(u); sum += p; } }
      } else { s = pickCards(G, h, item, ctx.p, cands, 0, a.count, `KO 시킬 캐릭터를 파워 합계 ${a.sumMax} 이하가 되도록 ${a.count}장까지 고르세요`); if (s === 'wait') return s; }
      let sum = 0; const ok = [];
      for (const u of s) { const p = h.power(G, db, u); if (sum + p <= a.sumMax) { ok.push(u); sum += p; } }
      ctx.prevDone = false;
      for (const u of ok) if (h.koCard(G, db, u, 'effect', ctx.p, ctx, false, true)) ctx.prevDone = true;
    },
    // 서로 패가 a.n장이 되도록 본인의 패를 버린다 (효과 쓰는 쪽부터)
    g2_discardToHandSize(G, db, item, h) {
      const { a, ctx } = item; item.db = db;
      const order = [ctx.p, h.opp(ctx.p)]; item.g2 = item.g2 || { i: 0 };
      while (item.g2.i < 2) {
        const who = order[item.g2.i], P = G.players[who], k = P.hand.length - a.n;
        if (k > 0) {
          const s = pickCards(G, h, item, who, [...P.hand], k, k, `패가 ${a.n}장이 되도록 버릴 카드 ${k}장을 고르세요`, 'discard');
          if (s === 'wait') return s;
          for (const u of s) h.moveCard(G, db, u, 'trash');
        }
        item.g2.i++;
      }
    },
    // 상대 트래시의 카드를 덱 맨 아래로 (a.n, a.upTo, a.chooser: 'opp'면 상대가 고름)
    g2_oppTrashToDeckBottom(G, db, item, h) {
      const { a, ctx } = item; item.db = db;
      const pi = h.opp(ctx.p), T = G.players[pi].trash, who = a.chooser === 'opp' ? pi : ctx.p;
      const n = Math.min(a.n || 1, T.length);
      if (!n) { ctx.prevDone = false; return; }
      let s;
      if (!item.sel && (G.ai[who] || (!a.upTo && T.length <= n))) s = T.slice(-n);
      else { s = pickCards(G, h, item, who, [...T], a.upTo ? 0 : n, n, `트래시에서 덱 맨 아래로 되돌릴 카드를 순서대로 고르세요 (${n}장)`); if (s === 'wait') return s; }
      for (const u of s) h.moveCard(G, db, u, 'deck', { bottom: true });
      ctx.prevDone = s.length > 0;
    },
    // 패를 전부 덱으로 되돌리고 섞는다 (a.side)
    g2_handToDeckShuffle(G, db, item, h) {
      const { a, ctx } = item, pi = a.side === 'opp' ? h.opp(ctx.p) : ctx.p, P = G.players[pi];
      for (const u of [...P.hand]) h.moveCard(G, db, u, 'deck', { bottom: true });
      h.shuffle(G, P.deck); h.log(G, '패를 덱으로 되돌리고 섞음', pi);
    },
    // 패를 공개한다 (a.side)
    g2_revealHand(G, db, item, h) {
      const { a, ctx } = item, pi = a.side === 'opp' ? h.opp(ctx.p) : ctx.p;
      for (const u of G.players[pi].hand) h.ev(G, { t: 'reveal', uid: u, no: G.cards[u].no, p: ctx.p });
      h.log(G, '패를 공개함: ' + G.players[pi].hand.map(u => cardName(G, db, h, u)).join(', '), pi);
    },
    // 효과 무효 후, 그 캐릭터의 파워가 powerMax 이하면 KO (OP06-074)
    g2_negateThenKo(G, db, item, h) {
      const { a, ctx } = item; const s = h.tgt(); if (s === 'wait') return s;
      for (const u of s) {
        h.addMod(G, { kind: 'negate', target: u, duration: a.duration || 'turn' }, ctx.p); h.ev(G, { t: 'negate', uid: u });
        if (h.power(G, db, u) <= a.powerMax) h.koCard(G, db, u, 'effect', ctx.p, ctx, false, true);
      }
    },
    // 같은 대상에게 파워 + 키워드 부여 (OP07-057: 선택한 카드 +2000, 블록 불가)
    g2_powerAndGrant(G, db, item, h) {
      const { a, ctx } = item; const s = h.tgt(); if (s === 'wait') return s;
      for (const u of s) { powerMod(G, db, h, ctx, u, a.amount, a.duration || 'turn'); grantMod(G, h, ctx, u, a.keyword, a.duration || 'turn'); }
    },
    // 파워 +, 그 카드가 캐릭터면 이번 턴 KO 되지 않음 (ST05-017)
    g2_powerThenImmuneIfChar(G, db, item, h) {
      const { a, ctx } = item; const s = h.tgt(); if (s === 'wait') return s;
      for (const u of s) {
        powerMod(G, db, h, ctx, u, a.amount, a.duration || 'battle');
        if (h.zoneOf(G, u) === 'chars') { grantMod(G, h, ctx, u, 'cannotBeKOdInBattle', 'turn'); grantMod(G, h, ctx, u, 'cannotBeKOdByEffect', 'turn'); }
      }
    },
    // 자신의 조건에 맞는 캐릭터를 원하는 수만큼 KO, 1장당 리더 파워 +per (OP06-095)
    g2_koOwnAnyThenLeaderPower(G, db, item, h) {
      const { a, ctx } = item; item.db = db; const P = G.players[ctx.p];
      const cands = P.chars.filter(u => h.matchFilter(G, db, u, a.filter, ctx));
      let s = [];
      if (cands.length && !G.ai[ctx.p]) { s = pickCards(G, h, item, ctx.p, cands, 0, cands.length, 'KO 시킬 캐릭터를 원하는 수만큼 고르세요 (안 골라도 돼요)'); if (s === 'wait') return s; }
      let n = 0; for (const u of s) if (h.koCard(G, db, u, 'effect', ctx.p, ctx, false, true)) n++;
      if (n) powerMod(G, db, h, ctx, P.leader, a.per * n, 'turn');
    },
    // 패에서 조건 카드를 원하는 수만큼 버리고, 그 수 × per 만큼 리더/캐릭터 1장 파워 + (OP06-014)
    g2_discardAnyForPower(G, db, item, h) {
      const { a, ctx } = item; item.db = db; const P = G.players[ctx.p]; item.g2 = item.g2 || {};
      if (item.g2.n === undefined) {
        const cands = P.hand.filter(u => h.matchFilter(G, db, u, a.filter, ctx));
        let s = [];
        if (cands.length && !G.ai[ctx.p]) { s = pickCards(G, h, item, ctx.p, cands, 0, cands.length, '버릴 카드를 원하는 수만큼 고르세요 (1장당 파워 +' + a.per + ')', 'discard'); if (s === 'wait') return s; }
        for (const u of s) h.moveCard(G, db, u, 'trash');
        item.g2.n = s.length;
      }
      if (!item.g2.n) { ctx.prevDone = false; return; }
      const cands = [P.leader, ...P.chars];
      const pref = G.battle && cands.includes(G.battle.target) ? G.battle.target : null;
      let t;
      if (G.ai[ctx.p] || cands.length === 1) t = [pref || P.leader];
      else { t = pickCards(G, h, item, ctx.p, cands, 1, 1, `파워 +${a.per * item.g2.n} 할 리더 또는 캐릭터를 고르세요`, 'power'); if (t === 'wait') return t; }
      for (const u of t) powerMod(G, db, h, ctx, u, a.per * item.g2.n, a.duration || 'battle');
    },
    // 자신의 트래시에서 조건 카드를 원하는 수만큼 덱 맨 아래로, per장당 이 캐릭터 파워 +amount (OP07-091)
    g2_trashToDeckAnyForPower(G, db, item, h) {
      const { a, ctx } = item; item.db = db; const P = G.players[ctx.p];
      const cands = P.trash.filter(u => h.matchFilter(G, db, u, a.filter, ctx));
      let s;
      if (G.ai[ctx.p] && !item.sel) s = cands.slice(0, cands.length - (cands.length % a.per));
      else { s = pickCards(G, h, item, ctx.p, cands, 0, cands.length, `덱 맨 아래로 되돌릴 카드를 순서대로 고르세요 (${a.per}장당 파워 +${a.amount})`); if (s === 'wait') return s; }
      for (const u of s) h.moveCard(G, db, u, 'deck', { bottom: true });
      const k = Math.floor(s.length / a.per);
      if (k && G.cards[ctx.src]) powerMod(G, db, h, ctx, ctx.src, a.amount * k, 'turn');
    },
    // 상대가 선택지 중 하나를 고른다. a.options: [[단계...]], a.labels: 상대 입장 문구. 단계는 효과 주인 입장에서 실행.
    g2_oppChoose(G, db, item, h) {
      const { a, ctx } = item;
      const c = pickOption(G, h, item, h.opp(ctx.p), a.labels, '아래에서 하나를 고르세요', a.aiIndex);
      if (c === 'wait') return c;
      h.pushFront(G, (a.options[c] || []).map(s => ({ a: s, ctx })));
    },
    // 자신 또는 상대의 라이프 맨 위 1장까지 보고, 맨 위나 아래로 (ST07-003)
    g2_lookLifeTopOrBottom(G, db, item, h) {
      const { ctx } = item; item.g2 = item.g2 || {};
      if (item.g2.side === undefined) {
        const c = pickOption(G, h, item, ctx.p, ['자신의 라이프를 본다', '상대의 라이프를 본다', '보지 않는다'], '어느 쪽 라이프 맨 위 카드를 볼까요?', 2);
        if (c === 'wait') return c;
        if (c === 2) return;
        item.g2.side = c === 0 ? ctx.p : h.opp(ctx.p);
      }
      const L = G.players[item.g2.side].life; if (!L.length) return;
      const top = L[L.length - 1];
      if (!item.g2.seen) { item.g2.seen = true; h.ev(G, { t: 'look', p: ctx.p, uids: [top.uid] }); h.log(G, '라이프 맨 위 카드를 확인함', ctx.p); }
      const c = pickOption(G, h, item, ctx.p, ['라이프 맨 위에 그대로 둔다', '라이프 맨 아래로 옮긴다'], `라이프 맨 위 카드 「${cardName(G, db, h, top.uid)}」을(를) 어디에 둘까요?`, 0);
      if (c === 'wait') return c;
      if (c === 1) { L.pop(); L.unshift(top); h.log(G, '라이프 맨 위 카드를 맨 아래로 옮김', ctx.p); }
    },
    // 상대의 캐릭터(조건) 또는 두웅!!을 합계 n장까지 레스트 (OP06-020, OP06-035)
    g2_restCharOrDon(G, db, item, h) {
      const { a, ctx } = item; const pi = h.opp(ctx.p), O = G.players[pi]; item.g2 = item.g2 || { k: 0 };
      while (item.g2.k < a.n) {
        const chars = O.chars.filter(u => !G.cards[u].rested && h.matchFilter(G, db, u, a.filter, ctx));
        if (!chars.length && !O.donActive) return;
        let c;
        if (G.ai[ctx.p]) c = 0;
        else {
          const labels = [...chars.map(u => `캐릭터 「${cardName(G, db, h, u)}」 레스트`), ...(O.donActive ? ['상대 두웅!! 1장 레스트'] : []), '그만'];
          c = pickOption(G, h, item, ctx.p, labels, `레스트로 할 대상을 고르세요 (${item.g2.k + 1}/${a.n}장까지)`, labels.length - 1);
          if (c === 'wait') return c;
          if (c === labels.length - 1) return;
        }
        if (c < chars.length) { const u = chars[c]; G.cards[u].rested = true; h.ev(G, { t: 'rest', uid: u }); h.fireEvt(G, db, 'onRested', (e, x) => x === u); }
        else { O.donActive--; O.donRested++; h.ev(G, { t: 'don', p: pi, rest: 1 }); }
        item.g2.k++;
      }
    },
    // 상대의 레스트 캐릭터 1장까지 다음 리프레시에 액티브 안 됨 (OP07-026의 캐릭터 부분)
    g2_skipRefreshRestedChar(G, db, item, h) {
      const { ctx } = item; item.db = db; const O = G.players[h.opp(ctx.p)];
      const cands = O.chars.filter(u => G.cards[u].rested);
      const s = pickCards(G, h, item, ctx.p, cands, 0, 1, '다음 리프레시에 액티브 되지 않게 할 캐릭터를 고르세요', 'ko');
      if (s === 'wait') return s;
      for (const u of s) grantMod(G, h, ctx, u, 'skipNextRefresh', 'untilNextRefresh');
    },
    // 자신의 코스트 costMax 이하이고 a.attr 속성을 가진 캐릭터 1장까지 액티브 (OP06-026, ST12-007)
    g2_setActiveAttr(G, db, item, h) {
      const { a, ctx } = item; item.db = db; const P = G.players[ctx.p];
      const cands = P.chars.filter(u => attrOf(G, db, h, u).includes(a.attr) && h.costOf(G, db, u) <= a.costMax);
      const pref = cands.filter(u => G.cards[u].rested);
      const s = G.ai[ctx.p] && !item.sel ? pref.slice(0, 1) : pickCards(G, h, item, ctx.p, cands, 0, 1, `액티브로 할 ${a.attr} 속성 캐릭터를 고르세요`, 'setActive');
      if (s === 'wait') return s;
      for (const u of s) { G.cards[u].rested = false; h.ev(G, { t: 'active', uid: u }); }
    },
    // 자신에게 부여된 두웅!!을 합계 n장까지 자신의 캐릭터 1장에게 옮긴다 (OP07-001)
    g2_moveAttachedDon(G, db, item, h) {
      const { a, ctx } = item; item.db = db; const P = G.players[ctx.p]; item.g2 = item.g2 || {};
      if (!item.g2.t) {
        if (!P.chars.length) return;
        const s = G.ai[ctx.p] && !item.sel ? [P.chars[0]] : pickCards(G, h, item, ctx.p, [...P.chars], 1, 1, '두웅!!을 옮겨 받을 캐릭터를 고르세요', 'attachDon');
        if (s === 'wait') return s;
        item.g2.t = s[0];
      }
      const t = item.g2.t, sources = [P.leader, ...P.chars].filter(u => u !== t && G.cards[u].don > 0);
      const avail = sources.reduce((n, u) => n + G.cards[u].don, 0), max = Math.min(a.n, avail);
      if (!max) return;
      const labels = Array.from({ length: max + 1 }, (_, k) => k + '장');
      const k = G.ai[ctx.p] ? max : pickOption(G, h, item, ctx.p, labels, '옮길 두웅!! 수를 고르세요', max);
      if (k === 'wait') return k;
      let left = k;
      for (const u of sources.sort((x, y) => G.cards[y].don - G.cards[x].don)) { const m = Math.min(left, G.cards[u].don); G.cards[u].don -= m; G.cards[t].don += m; left -= m; if (!left) break; }
      if (k) h.ev(G, { t: 'attach', uid: t, don: k });
    },
    // 덱 맨 위 공개, 조건 카드면 등장시킬 수 있다. 등장 안 하면 덱 맨 아래 (OP07-048)
    g2_revealTopPlayIf(G, db, item, h) {
      const { a, ctx } = item; const P = G.players[ctx.p]; item.g2 = item.g2 || {};
      if (!item.g2.u) { if (!P.deck.length) return; item.g2.u = P.deck[0]; h.ev(G, { t: 'reveal', uid: item.g2.u, no: G.cards[item.g2.u].no, p: ctx.p }); h.log(G, '덱 맨 위 공개: ' + cardName(G, db, h, item.g2.u), ctx.p); }
      const u = item.g2.u;
      if (h.matchFilter(G, db, u, a.filter, ctx) && P.chars.length < h.MAX_CHARS) {
        const c = pickOption(G, h, item, ctx.p, ['등장시킨다', '등장시키지 않는다'], `공개한 「${cardName(G, db, h, u)}」을(를) 등장시킬까요?`, 0);
        if (c === 'wait') return c;
        if (c === 0) { playChar(G, db, h, ctx.p, u, a.state === 'rested'); return; }
      }
      if (P.deck[0] === u) h.moveCard(G, db, u, 'deck', { bottom: true });
    },
    // 패의 조건 카드 1장까지를 라이프 맨 위에 앞면으로 더하거나 등장 (OP07-097)
    g2_handToLifeOrPlay(G, db, item, h) {
      const { a, ctx } = item; item.db = db; const P = G.players[ctx.p]; item.g2 = item.g2 || {};
      if (!item.g2.u) {
        const cands = P.hand.filter(u => h.matchFilter(G, db, u, a.filter, ctx));
        const s = pickCards(G, h, item, ctx.p, cands, 0, 1, '라이프에 더하거나 등장시킬 카드를 고르세요', 'search');
        if (s === 'wait') return s;
        if (!s.length) { ctx.prevDone = false; return; }
        item.g2.u = s[0];
      }
      const u = item.g2.u, isChar = h.def(G, db, u)?.type === 'character';
      const labels = ['라이프 맨 위에 앞면으로 더한다', ...(isChar && P.chars.length < h.MAX_CHARS ? ['등장시킨다'] : [])];
      const c = labels.length === 1 ? 0 : pickOption(G, h, item, ctx.p, labels, `「${cardName(G, db, h, u)}」을(를) 어떻게 할까요?`, 1);
      if (c === 'wait') return c;
      if (c === 1) playChar(G, db, h, ctx.p, u);
      else { h.moveCard(G, db, u, 'life', { faceUp: true }); h.ev(G, { t: 'life', p: ctx.p, delta: +1 }); }
    },
    // 덱에서 조건 캐릭터 1장까지 등장시키고 덱을 섞는다 (ST03-007)
    g2_playFromDeck(G, db, item, h) {
      const { a, ctx } = item; item.db = db; const P = G.players[ctx.p];
      const cands = P.deck.filter(u => h.matchFilter(G, db, u, a.filter, ctx));
      const s = pickCards(G, h, item, ctx.p, cands, 0, 1, '덱에서 등장시킬 카드를 고르세요', 'search');
      if (s === 'wait') return s;
      for (const u of s) playChar(G, db, h, ctx.p, u, a.state === 'rested');
      h.shuffle(G, P.deck);
    },
    // 트래시에서 카드명이 다른 조건 캐릭터를 n장까지 등장 (OP06-062)
    g2_playFromTrashDistinct(G, db, item, h) {
      const { a, ctx } = item; item.db = db; const P = G.players[ctx.p];
      const cands = P.trash.filter(u => h.matchFilter(G, db, u, a.filter, ctx));
      let s;
      if (G.ai[ctx.p] && !item.sel) { const seen = new Set(); s = cands.filter(u => { const n = cardName(G, db, h, u); if (seen.has(n)) return false; seen.add(n); return true; }); }
      else { s = pickCards(G, h, item, ctx.p, cands, 0, a.n, `등장시킬 카드를 ${a.n}장까지 고르세요 (카드명이 모두 달라야 해요)`); if (s === 'wait') return s; }
      const seen = new Set(); let k = 0;
      for (const u of s) { const n = cardName(G, db, h, u); if (seen.has(n) || k >= a.n) continue; seen.add(n); if (playChar(G, db, h, ctx.p, u)) k++; }
    },
    // 트래시에서 코스트 a.firstMax 이하 1장까지와 a.secondMax 이하 1장까지: 1장 액티브, 나머지 레스트로 등장 (OP06-086)
    g2_playTwoFromTrash(G, db, item, h) {
      const { a, ctx } = item; item.db = db; const P = G.players[ctx.p]; item.g2 = item.g2 || {};
      const isChar = u => h.def(G, db, u)?.type === 'character';
      if (!item.g2.first) {
        const c1 = P.trash.filter(u => isChar(u) && (h.def(G, db, u).cost || 0) <= a.firstMax);
        const s = pickCards(G, h, item, ctx.p, c1, 0, 1, `트래시에서 코스트 ${a.firstMax} 이하 캐릭터를 1장까지 고르세요`, 'search');
        if (s === 'wait') return s;
        item.g2.first = s.length ? s : ['none'];
      }
      if (!item.g2.second) {
        const c2 = P.trash.filter(u => isChar(u) && !item.g2.first.includes(u) && (h.def(G, db, u).cost || 0) <= a.secondMax);
        const s = pickCards(G, h, item, ctx.p, c2, 0, 1, `트래시에서 코스트 ${a.secondMax} 이하 캐릭터를 1장까지 더 고르세요`, 'search');
        if (s === 'wait') return s;
        item.g2.second = s.length ? s : ['none'];
      }
      const picked = [...item.g2.first, ...item.g2.second].filter(u => u !== 'none');
      if (!picked.length) return;
      let activeIdx = 0;
      if (picked.length === 2) {
        const c = pickOption(G, h, item, ctx.p, picked.map(u => `「${cardName(G, db, h, u)}」을(를) 액티브로`), '액티브로 등장시킬 카드를 고르세요 (나머지는 레스트)', 0);
        if (c === 'wait') return c; activeIdx = c;
      }
      picked.forEach((u, i) => playChar(G, db, h, ctx.p, u, i !== activeIdx));
    },
    // 상대는 라이프 맨 위 1장을 트래시에 놓을 수 있다. 놓지 않으면 상대 리더/캐릭터 1장까지 파워 a.amount (OP05-099)
    g2_oppMayTrashLifeElse(G, db, item, h) {
      const { a, ctx } = item; item.db = db; const pi = h.opp(ctx.p), O = G.players[pi]; item.g2 = item.g2 || {};
      if (item.g2.c === undefined) {
        if (!O.life.length) item.g2.c = 1;
        else { const c = pickOption(G, h, item, pi, ['라이프 맨 위 1장을 트래시에 놓는다', '놓지 않는다 (파워 ' + a.amount + ')'], '아래에서 고르세요', 1); if (c === 'wait') return c; item.g2.c = c; }
      }
      if (item.g2.c === 0) { const l = O.life[O.life.length - 1]; h.moveCard(G, db, l.uid, 'trash'); h.ev(G, { t: 'life', p: pi, delta: -1 }); return; }
      const cands = [O.leader, ...O.chars];
      const s = G.ai[ctx.p] && !item.sel ? [G.battle && cands.includes(G.battle.attacker) ? G.battle.attacker : O.leader] : pickCards(G, h, item, ctx.p, cands, 0, 1, `파워 ${a.amount} 할 상대 리더 또는 캐릭터를 고르세요`);
      if (s === 'wait') return s;
      for (const u of s) powerMod(G, db, h, ctx, u, a.amount, 'turn');
    },
    // 패 n장을 고른 순서대로 덱 맨 위나 아래로 (OP07-053)
    g2_handToDeckTopOrBottom(G, db, item, h) {
      const { a, ctx } = item; item.db = db; const P = G.players[ctx.p]; item.g2 = item.g2 || {};
      if (!item.g2.cards) {
        const n = Math.min(a.n, P.hand.length); if (!n) return;
        const s = G.ai[ctx.p] && !item.sel ? h.aiPickTargets(G, db, { do: 'discard' }, P.hand, n, ctx, ctx.p) : pickCards(G, h, item, ctx.p, [...P.hand], n, n, `덱으로 되돌릴 패 ${n}장을 순서대로 고르세요`, 'discard');
        if (s === 'wait') return s;
        item.g2.cards = s; item.g2.i = 0;
      }
      while (item.g2.i < item.g2.cards.length) {
        const u = item.g2.cards[item.g2.i];
        const c = G.ai[ctx.p] ? 1 : pickOption(G, h, item, ctx.p, ['덱 맨 위', '덱 맨 아래'], `「${cardName(G, db, h, u)}」을(를) 어디로 되돌릴까요?`, 1);
        if (c === 'wait') return c;
        h.moveCard(G, db, u, 'deck', { bottom: c === 1 }); item.g2.i++;
      }
    },
    // 원래 파워를 상대 리더의 파워와 같게 (OP06-009, 다음 자신의 턴 개시 시까지)
    g2_setBaseToOppLeader(G, db, item, h) {
      const { ctx } = item; const u = ctx.src; if (!G.cards[u]) return;
      const v = h.power(G, db, G.players[h.opp(ctx.p)].leader);
      h.addMod(G, { kind: 'setBase', target: u, value: v, duration: 'untilYourNextTurn' }, ctx.p); h.ev(G, { t: 'power', uid: u, set: v, now: h.power(G, db, u) });
    },
    // 비용 실행부: 패의 조건 카드 1장 버리기 또는 패/필드의 지정 카드 1장 트래시 (OP06-033)
    g2_discardOrNamedTrash(G, db, item, h) {
      const { a, ctx } = item; item.db = db; const P = G.players[ctx.p];
      const byTrait = P.hand.filter(u => h.matchFilter(G, db, u, { trait: a.trait }, ctx));
      const named = [...P.hand, ...P.chars, ...(P.stage ? [P.stage] : [])].filter(u => cardName(G, db, h, u) === a.name);
      const s = pickCards(G, h, item, ctx.p, [...new Set([...byTrait, ...named])], 1, 1, `버릴 《${a.trait}》 카드 또는 트래시에 놓을 「${a.name}」을(를) 고르세요`, 'discard');
      if (s === 'wait') return s;
      for (const u of s) h.moveCard(G, db, u, 'trash');
    },
    // 비용 실행부: 패에서 지정 이름 카드 1장 등장 (OP05-111 「코토리」)
    g2_playNamedFromHand(G, db, item, h) {
      const { a, ctx } = item; const P = G.players[ctx.p];
      const u = P.hand.find(x => cardName(G, db, h, x) === a.name);
      if (!u || !playChar(G, db, h, ctx.p, u)) ctx.prevDone = false;
    },
    // 비용 실행부: 트래시 n장을 덱으로 되돌리고 섞는다 (OP05-080)
    g2_trashToDeckShuffle(G, db, item, h) {
      const { a, ctx } = item; item.db = db; const P = G.players[ctx.p];
      const s = G.ai[ctx.p] && !item.sel ? P.trash.slice(0, a.n) : pickCards(G, h, item, ctx.p, [...P.trash], a.n, a.n, `덱으로 되돌릴 트래시 카드 ${a.n}장을 고르세요`);
      if (s === 'wait') return s;
      for (const u of s) h.moveCard(G, db, u, 'deck', { bottom: true });
      h.shuffle(G, P.deck);
    },
  },
  conds: {
    g2_thisPowerAtLeast: (G, db, v, ctx, h) => !!G.cards[ctx.src] && h.power(G, db, ctx.src) >= v,
    g2_leaderPowerAtMost: (G, db, v, ctx, h) => h.power(G, db, G.players[ctx.p].leader) <= v,
    // 레스트 상태인 자신의 카드 수(리더·캐릭터·스테이지 + 레스트 두웅!!)
    g2_restedCardsAtLeast: (G, db, v, ctx, h) => h.fieldUids(G, ctx.p).filter(u => G.cards[u].rested).length + G.players[ctx.p].donRested >= v,
  },
  costs: {
    g2_discardOrNamedTrash: (G, db, a, ctx, h) => { const P = G.players[ctx.p]; return P.hand.some(u => h.matchFilter(G, db, u, { trait: a.trait }, ctx)) || [...P.hand, ...P.chars, ...(P.stage ? [P.stage] : [])].some(u => h.def(G, db, u)?.name === a.name); },
    g2_playNamedFromHand: (G, db, a, ctx, h) => { const P = G.players[ctx.p]; return P.chars.length < h.MAX_CHARS && P.hand.some(u => h.def(G, db, u)?.name === a.name); },
    g2_trashToDeckShuffle: (G, db, a, ctx) => G.players[ctx.p].trash.length >= a.n,
  },
};
