// 확장 효과 묶음 g5 (OP14·OP15). 이름 접두어: g5_
// 엔진 도구는 h(extHelpers + 단계 문맥)로만 받는다. core.js를 import하지 않는다.
const fieldOf = (G, p) => [G.players[p].leader, ...G.players[p].chars];
const sideOk = (e, owner, subject) => !e.side || e.side === 'both' || e.side === 'any' || (e.side === 'self' ? owner === subject : owner !== subject);
// 효과로 패를 버렸을 때의 사건(코어의 discard와 같은 방식)
const firedDiscard = (G, db, h, who) => h.fireEvt(G, db, 'onHandDiscardedByEffect', (e, x, o) => sideOk(e, o, who));

function attachFrom(G, h, owner, uid, n, from) {
  const P = G.players[owner];
  let k = 0;
  while (k < n) {
    if (P.donRested > 0) P.donRested--;
    else if (from === 'costArea' && P.donActive > 0) P.donActive--;
    else break;
    k++;
  }
  if (k) { G.cards[uid].don = (G.cards[uid].don || 0) + k; h.ev(G, { t: 'attach', uid, don: k }); }
  return k;
}

export default {
  steps: {
    // 자신의 패를 모두 버린다
    g5_discardAllHand(G, db, item, h) {
      const { P } = h; const all = [...P.hand];
      for (const u of all) h.moveCard(G, db, u, 'trash');
      if (all.length) { h.ev(G, { t: 'discard', p: h.ctx.p, n: all.length }); firedDiscard(G, db, h, h.ctx.p); }
      h.ctx.prevDone = all.length > 0;
    },
    // 패가 a.n장이 되도록 버린다
    g5_discardDownTo(G, db, item, h) {
      const { P, a } = h; const k = P.hand.length - (a.n ?? 5);
      if (k <= 0) { h.ctx.prevDone = false; return; }
      const s = h.pickFrom([...P.hand], k, `패가 ${a.n}장이 되도록 버릴 카드 ${k}장을 고르세요`, false);
      if (s === 'wait') return s;
      for (const u of s) h.moveCard(G, db, u, 'trash');
      if (s.length) firedDiscard(G, db, h, h.ctx.p);
    },
    // 상대 캐릭터 1장에게 상대의 레스트(또는 코스트 에리어) 두웅!!을 n장까지 부여
    g5_attachOppDon(G, db, item, h) {
      const { a, ctx } = h; const o = h.opp(ctx.p); const O = G.players[o];
      const avail = O.donRested + (a.from === 'costArea' ? O.donActive : 0);
      if (!O.chars.length || !avail) { ctx.prevDone = false; return; }
      const s = h.pickFrom([...O.chars], 1, '두웅!!을 부여할 상대 캐릭터를 고르세요', false);
      if (s === 'wait') return s;
      ctx.prevDone = s.length ? attachFrom(G, h, o, s[0], a.n || 1, a.from) > 0 : false;
    },
    // 리더 또는 캐릭터 1장(양쪽)에게 주인의 레스트(또는 코스트 에리어) 두웅!!을 n장까지 부여
    g5_attachOwnerDon(G, db, item, h) {
      const { a, ctx } = h;
      const ok = u => { const Q = G.players[G.cards[u].owner]; return Q.donRested + (a.from === 'costArea' ? Q.donActive : 0) > 0; };
      const pool = [...fieldOf(G, ctx.p), ...fieldOf(G, h.opp(ctx.p))].filter(ok);
      if (!pool.length) { ctx.prevDone = false; return; }
      const mine = pool.filter(u => G.cards[u].owner === ctx.p);
      let s;
      if (G.ai[ctx.p]) s = item.sel = [(mine.length ? mine : pool)[0]];
      else { s = h.pickFrom(pool, 1, '주인의 두웅!!을 부여할 리더 또는 캐릭터를 고르세요', false); if (s === 'wait') return s; }
      if (!s.length) { ctx.prevDone = false; return; }
      attachFrom(G, h, G.cards[s[0]].owner, s[0], a.n || 1, a.from);
    },
    // 캐릭터 2장을 선택해 이번 턴 동안 원래 파워를 맞바꾼다 (side: self|opp, filter)
    g5_swapBasePower(G, db, item, h) {
      const { a, ctx } = h; const p = a.side === 'opp' ? h.opp(ctx.p) : ctx.p;
      const pool = G.players[p].chars.filter(u => h.matchFilter(G, db, u, a.filter || {}, ctx));
      if (pool.length < 2) { ctx.prevDone = false; return; }
      const s = h.pickFrom(pool, 2, '원래 파워를 맞바꿀 캐릭터 2장을 고르세요', false);
      if (s === 'wait') return s;
      if (s.length < 2) { ctx.prevDone = false; return; }
      const [x, y] = s, bx = h.basePower(G, db, x), by = h.basePower(G, db, y);
      h.addMod(G, { kind: 'setBase', target: x, value: by, duration: 'turn' }, ctx.p); h.ev(G, { t: 'power', uid: x, set: by, now: h.power(G, db, x) });
      h.addMod(G, { kind: 'setBase', target: y, value: bx, duration: 'turn' }, ctx.p); h.ev(G, { t: 'power', uid: y, set: bx, now: h.power(G, db, y) });
    },
    // 이번 턴 동안 자신은 filter에 맞는 카드를 등장시킬 수 없다 (G.playBan 플래그, 실제 차단은 core legalMain/play 패치 필요)
    g5_playBan(G, db, item, h) {
      const { a, ctx } = h;
      G.playBan = { p: ctx.p, turn: G.turn, filter: a.filter || { type: 'character' } };
      h.log(G, '이번 턴 동안 캐릭터 카드를 등장시킬 수 없음', ctx.p);
    },
    // 상대의 레스트 캐릭터 또는 스테이지 n장까지는 다음 리프레시에 액티브 되지 않는다
    g5_skipRefreshCharOrStage(G, db, item, h) {
      const { a, ctx } = h; const O = G.players[h.opp(ctx.p)];
      const pool = [...O.chars, ...(O.stage ? [O.stage] : [])].filter(u => G.cards[u].rested);
      if (!pool.length) { ctx.prevDone = false; return; }
      const s = h.pickFrom(pool, a.n || 1, '다음 리프레시에 일어나지 못하게 할 카드를 고르세요', true);
      if (s === 'wait') return s;
      for (const u of s) { h.addMod(G, { kind: 'grant', target: u, value: 'skipNextRefresh', duration: 'untilNextRefresh' }, ctx.p); h.ev(G, { t: 'grant', uid: u, keyword: 'skipNextRefresh' }); }
    },
    // 자신의 라이프 위에서 1장까지 공개, 그 카드 코스트 1당 이 카드 파워 +per (이번 턴)
    g5_revealLifeTopPower(G, db, item, h) {
      const { a, ctx, P } = h; const top = P.life[P.life.length - 1];
      if (!top || !G.cards[ctx.src]) { ctx.prevDone = false; return; }
      h.ev(G, { t: 'reveal', uid: top.uid, no: G.cards[top.uid].no, p: ctx.p });
      const cost = db.cards.get(G.cards[top.uid].no)?.cost || 0, v = cost * (a.per || 1000);
      if (v) { h.addMod(G, { kind: 'power', target: ctx.src, value: v, duration: a.duration || 'turn' }, ctx.p); h.ev(G, { t: 'power', uid: ctx.src, amount: v, now: h.power(G, db, ctx.src) }); }
    },
    // 덱 위 1장을 공개하고 ctx.g5Revealed에 기억 (카드는 덱 위에 그대로)
    g5_revealTop(G, db, item, h) {
      const { P, ctx } = h; const u = P.deck[0];
      ctx.g5Revealed = u || null; ctx.prevDone = !!u;
      if (u) { h.ev(G, { t: 'reveal', uid: u, no: G.cards[u].no, p: ctx.p }); h.log(G, `덱 위 공개: ${h.nm(G, db, u)}`, ctx.p); }
    },
    // 이 효과로 등장시킨 캐릭터를 구분하기 위해 현재 필드를 기억
    g5_markChars(G, db, item, h) { h.ctx.g5Before = [...h.P.chars]; },
    // g5_markChars 이후 새로 나온 캐릭터에게 키워드 부여
    g5_grantNewChars(G, db, item, h) {
      const { a, ctx, P } = h; const before = new Set(ctx.g5Before || []);
      for (const u of P.chars.filter(u => !before.has(u))) { h.addMod(G, { kind: 'grant', target: u, value: a.keyword, duration: a.duration || 'turn' }, ctx.p); h.ev(G, { t: 'grant', uid: u, keyword: a.keyword }); }
    },
    // 효과로 자신이 n 대미지를 받는다 (라이프 0장이면 패배, 트리거 처리는 코어 damageLeader)
    g5_selfDamage(G, db, item, h) {
      const { a, ctx } = h; const items = [];
      for (let i = 0; i < (a.n || 1); i++) items.push({ sys: 'damageLeader', followUp: i > 0, p: ctx.p });
      h.pushFront(G, items);
    },
    // 어택 대상을 자신의 리더 또는 filter에 맞는 캐릭터로 변경
    g5_redirectAttack(G, db, item, h) {
      const { a, ctx, P } = h; const B = G.battle;
      if (!B || B.p === ctx.p) { ctx.prevDone = false; return; }
      const pool = [P.leader, ...P.chars.filter(u => h.matchFilter(G, db, u, a.filter || {}, ctx))].filter(u => u !== B.target);
      if (!pool.length) { ctx.prevDone = false; return; }
      let s;
      if (G.ai[ctx.p]) s = item.sel = [pool.slice().sort((x, y) => h.power(G, db, y) - h.power(G, db, x))[0]];
      else { s = h.pickFrom(pool, 1, '새 어택 대상을 고르세요', false); if (s === 'wait') return s; }
      if (!s.length) return;
      B.target = s[0]; h.ev(G, { t: 'retarget', uid: s[0], attacker: B.attacker }); h.log(G, `어택 대상이 ${h.nm(G, db, s[0])}(으)로 바뀜`, ctx.p);
    },
    // 트래시의 캐릭터를 라이프 맨 위에 앞면으로
    g5_trashToLifeFaceUp(G, db, item, h) {
      const { a, ctx, P } = h;
      const s = h.pickFrom(P.trash.filter(u => h.matchFilter(G, db, u, a.filter || {}, ctx)), 1, '라이프에 앞면으로 더할 카드를 고르세요', true);
      if (s === 'wait') return s;
      for (const u of s) { h.moveCard(G, db, u, 'life', { faceUp: true }); h.ev(G, { t: 'life', p: ctx.p, delta: +1 }); }
    },
    // 상대 레스트 캐릭터 1장까지 선택, 코스트 = 부여된 두웅!! 수면 KO
    g5_koIfCostEqDon(G, db, item, h) {
      const { ctx } = h; const O = G.players[h.opp(ctx.p)];
      const pool = O.chars.filter(u => G.cards[u].rested);
      if (!pool.length) { ctx.prevDone = false; return; }
      let s;
      if (G.ai[ctx.p]) { const hit = pool.filter(u => h.costOf(G, db, u) === (G.cards[u].don || 0)); s = item.sel = hit.slice(0, 1); }
      else { s = h.pickFrom(pool, 1, '상대의 레스트 캐릭터를 고르세요 (코스트 = 부여 두웅!! 수면 KO)', true); if (s === 'wait') return s; }
      ctx.prevDone = false;
      for (const u of s) if (h.costOf(G, db, u) === (G.cards[u].don || 0)) { h.koCard(G, db, u, 'effect', ctx.p, ctx); ctx.prevDone = true; }
    },
    // 패에서 filter 카드를 원하는 수만큼 버리고 1장당 이 카드 파워 +per (이번 배틀)
    g5_discardAnyForPower(G, db, item, h) {
      const { a, ctx, P } = h;
      const pool = P.hand.filter(u => h.matchFilter(G, db, u, a.filter || {}, ctx));
      if (!pool.length) { ctx.prevDone = false; return; }
      let s;
      if (G.ai[ctx.p]) s = item.sel = []; // AI는 패를 아낀다
      else { s = h.pickFrom(pool, pool.length, '버릴 이벤트·스테이지 카드를 원하는 만큼 고르세요 (1장당 +1000)', true); if (s === 'wait') return s; }
      for (const u of s) h.moveCard(G, db, u, 'trash');
      if (s.length) firedDiscard(G, db, h, ctx.p);
      if (s.length) { const v = (a.per || 1000) * s.length; h.addMod(G, { kind: 'power', target: ctx.src, value: v, duration: a.duration || 'battle' }, ctx.p); h.ev(G, { t: 'power', uid: ctx.src, amount: v, now: h.power(G, db, ctx.src) }); }
      ctx.prevDone = s.length > 0;
    },
    // 패에서 filter 이벤트 1장까지를 (비용 없이) 발동
    g5_activateEventFromHand(G, db, item, h) {
      const { a, ctx, P } = h;
      const pool = P.hand.filter(u => h.matchFilter(G, db, u, { ...(a.filter || {}), type: 'event' }, ctx) && h.effectsOf(db, G.cards[u].no).abilities.some(x => x.timing === 'main'));
      if (!pool.length) { ctx.prevDone = false; return; }
      const s = h.pickFrom(pool, 1, '발동할 이벤트를 고르세요', true);
      if (s === 'wait') return s;
      if (!s.length) { ctx.prevDone = false; return; }
      const u = s[0], no = G.cards[u].no; const ab = h.effectsOf(db, no).abilities.find(x => x.timing === 'main');
      h.moveCard(G, db, u, 'trash'); h.ev(G, { t: 'event', uid: u, p: ctx.p });
      (G.eventLog = G.eventLog || []).push({ p: ctx.p, turn: G.turn, baseCost: db.cards.get(no)?.cost || 0 });
      h.pushFront(G, [{ sys: 'abilityStart', ab, ctx: { p: ctx.p, src: u, abText: ab.src, no } }]);
    },
    // 상대는 액티브 두웅!! 1장을 돌려보낼 수 있다. 돌려보내지 않으면 상대 리더/캐릭터 1장까지 파워 a.amount
    g5_oppReturnDonOrPower(G, db, item, h) {
      const { a, ctx } = h; const o = h.opp(ctx.p); const O = G.players[o];
      if (item.choice === undefined) {
        if (!O.donActive) item.choice = 1;
        else if (G.ai[o]) item.choice = 0;
        else { h.pushFront(G, [item]); G.pending = { type: 'option', p: o, src: ctx.src, options: [[], []], labels: ['액티브 두웅!! 1장을 두웅!! 덱으로 되돌리기', `되돌리지 않기 (리더 또는 캐릭터 1장 파워 ${a.amount})`], text: '상대 효과: 두웅!! 1장을 되돌릴까요?' }; return 'wait'; }
      }
      if (item.choice === 0) { O.donActive--; O.donDeck++; h.ev(G, { t: 'don', p: o, ret: 1 }); ctx.prevDone = false; return; }
      const pool = [O.leader, ...O.chars];
      let s;
      if (G.ai[ctx.p]) s = item.sel = [G.battle && G.battle.p === o && pool.includes(G.battle.attacker) ? G.battle.attacker : pool[0]];
      else { s = h.pickFrom(pool, 1, `파워 ${a.amount} 할 상대 리더 또는 캐릭터를 고르세요`, true); if (s === 'wait') return s; }
      for (const u of s) { h.addMod(G, { kind: 'power', target: u, value: a.amount, duration: a.duration || 'turn' }, ctx.p); h.ev(G, { t: 'power', uid: u, amount: a.amount, now: h.power(G, db, u) }); }
    },
    // 상대의 모든 캐릭터는 부여된 두웅!! 1장당 파워 a.per(음수) 이번 턴 동안
    g5_powerPerDonAll(G, db, item, h) {
      const { a, ctx } = h; const o = h.opp(ctx.p);
      for (const u of G.players[o].chars) { const d = G.cards[u].don || 0; if (!d) continue; const v = (a.per || -1000) * d; h.addMod(G, { kind: 'power', target: u, value: v, duration: a.duration || 'turn' }, ctx.p); h.ev(G, { t: 'power', uid: u, amount: v, now: h.power(G, db, u) }); }
    },
    // 자신의 리더와 모든 캐릭터에게 레스트 두웅!!을 1장씩까지
    g5_attachEachOwn(G, db, item, h) {
      const { P, ctx } = h;
      for (const u of fieldOf(G, ctx.p)) { if (!P.donRested) break; attachFrom(G, h, ctx.p, u, 1, 'rested'); }
    },
    // 상대의 두웅!!이 donMin장 이상 부여된 캐릭터를 대상으로: rest / ko / power / grant
    g5_targetDonMin(G, db, item, h) {
      const { a, ctx } = h; const o = h.opp(ctx.p);
      const pool = G.players[o].chars.filter(u => (G.cards[u].don || 0) >= (a.donMin || 1) && h.matchFilter(G, db, u, a.filter || {}, ctx));
      if (!pool.length) { ctx.prevDone = false; return; }
      const s = h.pickFrom(pool, a.count || 1, '대상으로 할 상대 캐릭터를 고르세요', true);
      if (s === 'wait') return s;
      ctx.prevDone = s.length > 0;
      for (const u of s) {
        if (a.action === 'rest') { G.cards[u].rested = true; h.ev(G, { t: 'rest', uid: u }); }
        else if (a.action === 'ko') h.koCard(G, db, u, 'effect', ctx.p, ctx);
        else if (a.action === 'power') { h.addMod(G, { kind: 'power', target: u, value: a.amount, duration: a.duration || 'turn' }, ctx.p); h.ev(G, { t: 'power', uid: u, amount: a.amount, now: h.power(G, db, u) }); }
        else if (a.action === 'grant') { h.addMod(G, { kind: 'grant', target: u, value: a.keyword, duration: a.duration }, ctx.p); h.ev(G, { t: 'grant', uid: u, keyword: a.keyword }); }
      }
    },
    // 상대의 트래시에서 카드를 n장까지 주인의 덱 맨 아래로
    g5_oppTrashToDeckBottom(G, db, item, h) {
      const { a, ctx } = h; const O = G.players[h.opp(ctx.p)];
      const s = h.pickFrom([...O.trash], a.n || 1, '상대 트래시에서 덱 아래로 보낼 카드를 고르세요', true);
      if (s === 'wait') return s;
      for (const u of s) h.moveCard(G, db, u, 'deck', { bottom: true });
    },
    // 상대는 자신의 패 n장을 덱 맨 아래로 되돌린다 (상대가 고름)
    g5_oppHandToDeckBottom(G, db, item, h) {
      const { a, ctx } = h; const o = h.opp(ctx.p); const O = G.players[o];
      if (!O.hand.length) { ctx.prevDone = false; return; }
      let s;
      if (G.ai[o]) s = item.sel = [...O.hand].sort((x, y) => (h.def(G, db, x).cost || 0) - (h.def(G, db, y).cost || 0)).slice(0, a.n || 1);
      else { s = h.pickFrom([...O.hand], a.n || 1, '덱 맨 아래로 되돌릴 패를 고르세요', false, o); if (s === 'wait') return s; }
      for (const u of s) h.moveCard(G, db, u, 'deck', { bottom: true });
    },
  },
  conds: {
    // 자신의 캐릭터가 filter에 맞는 캐릭터뿐이라면 (캐릭터 1장 이상 있을 때)
    g5_ownCharsAll: (G, db, v, ctx, h) => { const cs = G.players[ctx.p].chars; return cs.length > 0 && cs.every(u => h.matchFilter(G, db, u, v || {}, ctx)); },
    // 이번 턴에 자신이 원래 코스트 v 이상인 이벤트를 발동했는가 (G.eventLog: core 패치로 기록)
    g5_usedEventCostAtLeast: (G, db, v, ctx) => (G.eventLog || []).some(e => e.p === ctx.p && e.turn === G.turn && e.baseCost >= v),
    g5_revealedMatch: (G, db, v, ctx, h) => !!ctx.g5Revealed && h.matchFilter(G, db, ctx.g5Revealed, v || {}, ctx),
    g5_playedThisTurn: (G, db, v, ctx) => !!(ctx.src && G.cards[ctx.src]) && G.cards[ctx.src].playedTurn === G.turn,
    g5_thisPowerAtLeast: (G, db, v, ctx, h) => !!(ctx.src && G.cards[ctx.src]) && h.power(G, db, ctx.src) >= v,
    // 양쪽(또는 side) 필드에 filter에 맞는 캐릭터가 있는가
    g5_anyCharMatch: (G, db, v, ctx, h) => {
      const sides = v.side === 'opp' ? [h.opp(ctx.p)] : v.side === 'self' ? [ctx.p] : [0, 1];
      return sides.some(p => G.players[p].chars.some(u => h.matchFilter(G, db, u, v.filter || {}, ctx)));
    },
    g5_leaderPowerAtMost: (G, db, v, ctx, h) => h.power(G, db, G.players[ctx.p].leader) <= v,
    g5_oppHasAttachedDon: (G, db, v, ctx, h) => fieldOf(G, h.opp(ctx.p)).some(u => (G.cards[u].don || 0) > 0),
    g5_ownNames: (G, db, v, ctx, h) => v.every(name => G.players[ctx.p].chars.some(u => h.def(G, db, u)?.name === name)),
  },
  costs: {
    // 비용으로서 '상대 캐릭터에게 상대의 레스트 두웅!!을 부여'가 가능한가
    g5_attachOppDon: (G, db, a, ctx, h) => { const O = G.players[h.opp(ctx.p)]; return O.chars.length > 0 && (O.donRested + (a.from === 'costArea' ? O.donActive : 0)) > 0; },
  },
};
