// 확장 효과 묶음 g3 (OP08~OP10, ST13~ST29). 이름 접두어: g3_
// 레스트 상태인 "카드"에는 리더·캐릭터·스테이지와 레스트 두웅!!이 모두 포함된다.
const restedCards = (G, p) => {
  const P = G.players[p];
  const field = [P.leader, P.stage, ...P.chars].filter(Boolean);
  return field.filter(u => G.cards[u]?.rested).length + (P.donRested || 0);
};
const lifeTop = P => P.life[P.life.length - 1];
const donOnField = (G, p, h) => { const P = G.players[p]; return P.donActive + P.donRested + h.fieldUids(G, p).reduce((s, u) => s + (G.cards[u].don || 0), 0); };
function playChar(G, db, h, u, p) {
  const P = G.players[p];
  if (P.chars.length >= h.MAX_CHARS) { h.log(G, '캐릭터가 5장이라 등장시킬 수 없어요', p); return false; }
  h.moveCard(G, db, u, 'chars', { rested: false }); h.onCharEnter(G, db, u, p); return true;
}
// 사람에게 두 가지 중 하나를 묻는다(item.choice에 답이 들어옴). AI는 aiDefault.
function ask(G, h, item, p, text, labels, aiDefault = 0) {
  if (item.choice !== undefined) { const c = item.choice; delete item.choice; return c; }
  if (G.ai[p]) return aiDefault;
  h.pushFront(G, [item]);
  G.pending = { type: 'option', p, src: item.ctx?.src, text, options: labels.map(() => []), labels };
  return 'wait';
}
// 카드 한 장 고르기(단계 상태 st에 기록). 후보가 없으면 null.
function pickOne(G, db, h, item, st, key, pool, p, text, upTo, aiDo = 'discard') {
  if (st[key] !== undefined) return st[key];
  if (item.sel) { st[key] = item.sel[0] ?? null; delete item.sel; return st[key]; }
  if (!pool.length) return (st[key] = null);
  if (G.ai[p]) return (st[key] = h.aiPickTargets(G, db, { do: aiDo }, pool, 1, item.ctx, p)[0] ?? null);
  h.pushFront(G, [item]);
  G.pending = { type: 'target', p, options: [...pool], min: upTo ? 0 : 1, max: 1, text, src: item.ctx?.src };
  return 'wait';
}
export default {
  steps: {
    // 덱 위 1장을 공개하고 조건에 맞으면 then 단계를 실행(공개한 카드는 덱 위에 그대로)
    g3_revealTopIf: (G, db, item, h) => {
      const { P, ctx, a } = h; const top = P.deck[0];
      if (!top) { ctx.prevDone = false; return; }
      h.ev(G, { t: 'reveal', uid: top, no: G.cards[top].no, p: ctx.p });
      h.log(G, `덱 위 공개: ${h.nm(G, db, top)}`, ctx.p);
      ctx.g3Revealed = top;
      if (h.matchFilter(G, db, top, a.filter || {}, ctx)) h.pushFront(G, (a.then || []).map(s => ({ a: s, ctx })));
      else { ctx.prevDone = false; h.log(G, '조건에 맞지 않아 효과 없음', ctx.p); }
    },
    // 덱 위 1장을 공개하고 덱 맨 위나 아래로(공개 카드는 ctx.g3Revealed)
    g3_revealTopTopOrBottom: (G, db, item, h) => {
      const { P, ctx } = h; const top = P.deck[0];
      if (!top) { ctx.prevDone = false; return; }
      if (!item.g3Shown) { item.g3Shown = true; h.ev(G, { t: 'reveal', uid: top, no: G.cards[top].no, p: ctx.p }); ctx.g3Revealed = top; }
      const c = ask(G, h, item, ctx.p, `공개한 ${h.nm(G, db, top)}을(를) 어디로 둘까요?`, ['덱 맨 위', '덱 맨 아래'], 0);
      if (c === 'wait') return 'wait';
      if (c === 1) h.moveCard(G, db, top, 'deck', { bottom: true });
    },
    // 직전 g3_revealTopIf/g3_revealTopTopOrBottom으로 공개한 카드가 filter에 맞는가를 조건으로 쓰는 단계 묶음
    g3_ifRevealed: (G, db, item, h) => {
      const { ctx, a } = h; const u = ctx.g3Revealed;
      if (u && h.matchFilter(G, db, u, a.filter || {}, ctx)) h.pushFront(G, (a.then || []).map(s => ({ a: s, ctx })));
      else ctx.prevDone = false;
    },
    // 패 n장을 한 장씩 덱 맨 위나 아래로
    g3_handToDeckTopOrBottom: (G, db, item, h) => {
      const { P, ctx, a } = h; const n = a.n || 1; const st = item.g3 || (item.g3 = { done: 0 });
      while (st.done < n && P.hand.length) {
        const u = pickOne(G, db, h, item, st, 'cur' + st.done, P.hand, ctx.p, `덱으로 되돌릴 패의 카드를 고르세요 (${st.done + 1}/${n})`, false);
        if (u === 'wait') return 'wait';
        if (!u) break;
        const c = ask(G, h, item, ctx.p, `${h.nm(G, db, u)}을(를) 어디로 되돌릴까요?`, ['덱 맨 위', '덱 맨 아래'], 1);
        if (c === 'wait') return 'wait';
        h.moveCard(G, db, u, 'deck', { bottom: c === 1 }); st.done++;
      }
    },
    // 패에서 조건에 맞는 카드를 라이프 맨 위에(앞면/뒷면)
    g3_handToLife: (G, db, item, h) => {
      const { P, ctx, a } = h; const st = item.g3 || (item.g3 = {});
      const pool = P.hand.filter(u => h.matchFilter(G, db, u, a.filter || {}, ctx));
      const u = pickOne(G, db, h, item, st, 'u', pool, ctx.p, '라이프에 더할 패의 카드를 고르세요', a.upTo !== false, 'x');
      if (u === 'wait') return 'wait';
      if (!u) { ctx.prevDone = false; return; }
      if (a.reveal) h.ev(G, { t: 'reveal', uid: u, no: G.cards[u].no, p: ctx.p });
      h.moveCard(G, db, u, 'life', { faceUp: !!a.faceUp }); h.ev(G, { t: 'life', p: ctx.p, delta: +1 });
    },
    // 내 캐릭터 1장을 내 라이프 맨 위에 앞면으로(비용으로도 사용)
    g3_charToLife: (G, db, item, h) => {
      const { P, ctx, a } = h; const st = item.g3 || (item.g3 = {});
      const pool = P.chars.filter(u => h.matchFilter(G, db, u, a.filter || {}, ctx));
      const u = pickOne(G, db, h, item, st, 'u', pool, ctx.p, '라이프에 더할 캐릭터를 고르세요', false, 'x');
      if (u === 'wait') return 'wait';
      if (!u) { ctx.prevDone = false; return; }
      h.moveCard(G, db, u, 'life', { faceUp: !!a.faceUp }); h.ev(G, { t: 'life', p: ctx.p, delta: +1 });
    },
    // 상대 캐릭터 1장을 상대 라이프 맨 위나 아래에 앞면으로(비용)
    g3_oppCharToLifeTopOrBottom: (G, db, item, h) => {
      const { ctx, a } = h; const O = G.players[h.opp(ctx.p)]; const st = item.g3 || (item.g3 = {});
      const pool = O.chars.filter(u => h.matchFilter(G, db, u, a.filter || {}, ctx));
      const u = pickOne(G, db, h, item, st, 'u', pool, ctx.p, '상대 라이프에 놓을 상대 캐릭터를 고르세요', false, 'ko');
      if (u === 'wait') return 'wait';
      if (!u) { ctx.prevDone = false; return; }
      const c = ask(G, h, item, ctx.p, '상대 라이프의 어디에 놓을까요?', ['라이프 맨 위', '라이프 맨 아래'], 0);
      if (c === 'wait') return 'wait';
      h.moveCard(G, db, u, 'life', { faceUp: true });
      if (c === 1) O.life.unshift(O.life.pop());
      h.ev(G, { t: 'life', p: h.opp(ctx.p), delta: +1 });
    },
    // 내 라이프 중 앞면인 모든 카드를 트래시로
    g3_trashFaceUpLife: (G, db, item, h) => {
      const { P, ctx } = h; const ups = P.life.filter(l => l.faceUp).map(l => l.uid);
      for (const u of ups) { h.moveCard(G, db, u, 'trash'); h.ev(G, { t: 'life', p: ctx.p, delta: -1 }); }
      if (!ups.length) ctx.prevDone = false;
    },
    // 내 라이프를 모두 보고 1장을 덱 맨 위로(라이프 순서 재배치는 생략: 뒷면 카드 순서는 엔진 판정에 영향 없음)
    g3_lifeOneToDeckTop: (G, db, item, h) => {
      const { P, ctx } = h; const st = item.g3 || (item.g3 = {});
      if (!st.looked) { st.looked = true; h.ev(G, { t: 'lookLife', p: ctx.p }); }
      const u = pickOne(G, db, h, item, st, 'u', P.life.map(l => l.uid), ctx.p, '덱 맨 위로 되돌릴 라이프 카드를 고르세요', false, 'discard');
      if (u === 'wait') return 'wait';
      if (!u) { ctx.prevDone = false; return; }
      h.moveCard(G, db, u, 'deck', { bottom: false }); h.ev(G, { t: 'life', p: ctx.p, delta: -1 });
    },
    // 라이프 맨 위 1장을 공개하고 filter에 맞으면 등장시킬 수 있다(등장하면 prevDone)
    g3_revealLifeTopPlay: (G, db, item, h) => {
      const { P, ctx, a } = h; const top = lifeTop(P);
      ctx.prevDone = false;
      if (!top) return;
      h.ev(G, { t: 'reveal', uid: top.uid, no: G.cards[top.uid].no, p: ctx.p });
      h.log(G, `라이프 맨 위 공개: ${h.nm(G, db, top.uid)}`, ctx.p);
      if (!h.matchFilter(G, db, top.uid, a.filter || {}, ctx)) return;
      const c = ask(G, h, item, ctx.p, `${h.nm(G, db, top.uid)}을(를) 등장시킬까요?`, ['등장시킨다', '등장시키지 않는다'], 0);
      if (c === 'wait') return 'wait';
      if (c === 0 && playChar(G, db, h, top.uid, ctx.p)) { h.ev(G, { t: 'life', p: ctx.p, delta: -1 }); ctx.prevDone = true; }
    },
    // 패에서 동적 코스트 상한(내/상대 필드 두웅!! 수)으로 등장
    g3_playFromHandDyn: (G, db, item, h) => {
      const { P, ctx, a } = h; const st = item.g3 || (item.g3 = {});
      const limit = a.costMaxFrom === 'oppDon' ? donOnField(G, h.opp(ctx.p), h) : donOnField(G, ctx.p, h);
      const pool = P.hand.filter(u => h.matchFilter(G, db, u, a.filter || {}, ctx) && (db.cards.get(G.cards[u].no).cost ?? 99) <= limit);
      const u = pickOne(G, db, h, item, st, 'u', pool, ctx.p, '등장시킬 카드를 고르세요', true, 'x');
      if (u === 'wait') return 'wait';
      ctx.prevDone = !!(u && playChar(G, db, h, u, ctx.p));
    },
    // 덱에서 조건에 맞는 캐릭터를 1장까지 등장(이후 덱 섞기는 다음 단계)
    g3_playFromDeck: (G, db, item, h) => {
      const { P, ctx, a } = h; const st = item.g3 || (item.g3 = {});
      const pool = P.deck.filter(u => h.matchFilter(G, db, u, a.filter || {}, ctx));
      const u = pickOne(G, db, h, item, st, 'u', pool, ctx.p, '덱에서 등장시킬 카드를 고르세요', true, 'x');
      if (u === 'wait') return 'wait';
      ctx.prevDone = !!(u && playChar(G, db, h, u, ctx.p));
    },
    // 내 라이프 수 이하의 코스트를 가진 상대 캐릭터 1장까지 KO
    g3_koOppCostAtMostLife: (G, db, item, h) => {
      const { P, ctx } = h; const O = G.players[h.opp(ctx.p)]; const st = item.g3 || (item.g3 = {});
      const pool = O.chars.filter(u => h.costOf(G, db, u) <= P.life.length);
      const u = pickOne(G, db, h, item, st, 'u', pool, ctx.p, 'KO 시킬 상대 캐릭터를 고르세요', true, 'ko');
      if (u === 'wait') return 'wait';
      ctx.prevDone = !!(u && h.koCard(G, db, u, 'effect', ctx.p, ctx, false, true));
    },
    // 상대 캐릭터 2장까지: 첫 장 -3000, 나머지 -2000
    g3_powerSplit: (G, db, item, h) => {
      const { ctx, a } = h; const O = G.players[h.opp(ctx.p)]; const st = item.g3 || (item.g3 = {});
      const amounts = a.amounts || [-3000, -2000];
      for (let k = 0; k < amounts.length; k++) {
        const pool = O.chars.filter(u => !Object.keys(st).filter(x => x.startsWith('u')).map(x => st[x]).includes(u));
        const u = pickOne(G, db, h, item, st, 'u' + k, pool, ctx.p, `파워 ${amounts[k]} 할 상대 캐릭터를 고르세요`, true, 'ko');
        if (u === 'wait') return 'wait';
        if (!u) break;
        if (st['done' + k]) continue; st['done' + k] = true; // 선택 대기 후 재개될 때 이미 적용한 카드는 건너뜀
        h.addMod(G, { kind: 'power', target: u, value: amounts[k], duration: a.duration || 'untilOppTurnEnd' }, ctx.p);
        h.ev(G, { t: 'power', uid: u, amount: amounts[k], now: h.power(G, db, u) });
      }
    },
    // 상대 캐릭터 n장까지를 파워 합계 budget 이하가 되도록 KO
    g3_koPowerBudget: (G, db, item, h) => {
      const { ctx, a } = h; const O = G.players[h.opp(ctx.p)]; const st = item.g3 || (item.g3 = { used: 0 });
      const picked = () => Object.keys(st).filter(k => k.startsWith('u')).map(k => st[k]).filter(Boolean);
      for (let k = 0; k < (a.n || 2); k++) {
        const left = (a.budget || 4000) - picked().reduce((s, u) => s + h.power(G, db, u), 0);
        const pool = O.chars.filter(u => !picked().includes(u) && h.power(G, db, u) <= left);
        const u = pickOne(G, db, h, item, st, 'u' + k, pool, ctx.p, `KO 시킬 캐릭터를 고르세요 (남은 파워 합계 ${left})`, true, 'ko');
        if (u === 'wait') return 'wait';
        if (!u) break;
      }
      const list = picked(); ctx.prevDone = false;
      for (const u of list) if (h.koCard(G, db, u, 'effect', ctx.p, ctx, false, true)) ctx.prevDone = true;
    },
    // 내 캐릭터 최대 count장에게 레스트 두웅!!을 1장씩
    g3_attachDonEach: (G, db, item, h) => {
      const { P, ctx, a } = h; const st = item.g3 || (item.g3 = {});
      for (let k = 0; k < (a.count || 3) && P.donRested > 0; k++) {
        const done = Object.keys(st).filter(x => x.startsWith('u')).map(x => st[x]);
        const pool = P.chars.filter(u => !done.includes(u) && h.matchFilter(G, db, u, a.filter || {}, ctx));
        const u = pickOne(G, db, h, item, st, 'u' + k, pool, ctx.p, `두웅!! 1장을 붙일 캐릭터를 고르세요 (${k + 1}/${a.count || 3})`, true, 'attachDon');
        if (u === 'wait') return 'wait';
        if (!u) break;
        if (st['done' + k]) continue; st['done' + k] = true;
        P.donRested--; G.cards[u].don = (G.cards[u].don || 0) + 1; h.ev(G, { t: 'attach', uid: u, don: 1 });
      }
    },
    // 내 캐릭터 1장까지 액티브 + 키워드 부여(같은 캐릭터)
    g3_activeAndGrant: (G, db, item, h) => {
      const { P, ctx, a } = h; const st = item.g3 || (item.g3 = {});
      const pool = P.chars.filter(u => h.matchFilter(G, db, u, a.filter || {}, ctx));
      const u = pickOne(G, db, h, item, st, 'u', pool, ctx.p, '액티브로 할 캐릭터를 고르세요', true, 'setActive');
      if (u === 'wait') return 'wait';
      if (!u) { ctx.prevDone = false; return; }
      G.cards[u].rested = false; h.ev(G, { t: 'active', uid: u });
      h.addMod(G, { kind: 'grant', target: u, value: a.keyword, duration: a.duration || 'untilOppTurnEnd' }, ctx.p);
      h.ev(G, { t: 'grant', uid: u, keyword: a.keyword });
    },
    // 두웅!!을 1장 이상(원하는 수만큼) 두웅!! 덱으로: 장수를 고른 뒤 returnDon으로 처리
    g3_returnDonAtLeast: (G, db, item, h) => {
      const { ctx, a } = h; const total = donOnField(G, ctx.p, h); const min = a.min || 1;
      if (total < min) { ctx.prevDone = false; return; }
      const labels = Array.from({ length: total - min + 1 }, (_, k) => (k + min) + '장');
      const c = ask(G, h, item, ctx.p, '두웅!! 덱으로 되돌릴 두웅!! 수를 고르세요', labels, 0);
      if (c === 'wait') return 'wait';
      h.pushFront(G, [{ a: { do: 'returnDon', n: c + min }, ctx, isCost: item.isCost }]);
    },
    // 패에서 카드를 공개(비용)하고 기억 → 나중에 덱 위로
    g3_revealFromHandKeep: (G, db, item, h) => {
      const { P, ctx, a } = h; const st = item.g3 || (item.g3 = {});
      const pool = P.hand.filter(u => h.matchFilter(G, db, u, a.filter || {}, ctx));
      const u = pickOne(G, db, h, item, st, 'u', pool, ctx.p, '공개할 패의 카드를 고르세요', false, 'x');
      if (u === 'wait') return 'wait';
      if (!u) { ctx.prevDone = false; return; }
      h.ev(G, { t: 'reveal', uid: u, no: G.cards[u].no, p: ctx.p }); ctx.g3HandRevealed = u;
    },
    g3_handRevealedToDeckTop: (G, db, item, h) => {
      const { P, ctx } = h; const u = ctx.g3HandRevealed;
      if (u && P.hand.includes(u)) h.moveCard(G, db, u, 'deck', { bottom: false }); else ctx.prevDone = false;
    },
    // 트래시 1장을 덱 맨 아래로(비용)
    g3_trashOneToDeckBottom: (G, db, item, h) => {
      const { P, ctx } = h; const st = item.g3 || (item.g3 = {});
      const u = pickOne(G, db, h, item, st, 'u', P.trash, ctx.p, '덱 맨 아래로 되돌릴 트래시의 카드를 고르세요', false, 'discard');
      if (u === 'wait') return 'wait';
      if (!u) { ctx.prevDone = false; return; }
      h.moveCard(G, db, u, 'deck', { bottom: true });
    },
  },
  conds: {
    // 이 카드가 이번 턴에 등장했는가
    g3_playedThisTurn: (G, db, v, ctx) => (G.cards[ctx.src]?.playedTurn === G.turn) === (v !== false),
    // 상대/자신의 레스트 상태인 카드(두웅!! 포함) 수
    g3_oppRestedCardsAtLeast: (G, db, v, ctx) => restedCards(G, 1 - ctx.p) >= v,
    g3_ownRestedCardsAtLeast: (G, db, v, ctx) => restedCards(G, ctx.p) >= v,
    // 내 패가 상대 패보다 v장 이상 적다
    g3_handFewerThanOppBy: (G, db, v, ctx) => G.players[1 - ctx.p].hand.length - G.players[ctx.p].hand.length >= v,
    // 내 캐릭터가 상대 캐릭터보다 v장 이상 적다
    g3_charsFewerThanOppBy: (G, db, v, ctx) => G.players[1 - ctx.p].chars.length - G.players[ctx.p].chars.length >= v,
    // 내 라이프 ≤ 상대 라이프
    g3_lifeAtMostOpp: (G, db, v, ctx) => G.players[ctx.p].life.length <= G.players[1 - ctx.p].life.length,
    // 어느 쪽이든 코스트 v 이상인 캐릭터가 있다
    g3_anyCharCostAtLeast: (G, db, v, ctx, h) => [0, 1].some(p => G.players[p].chars.some(u => h.costOf(G, db, u) >= v)),
  },
  costs: {
    g3_returnDonAtLeast: (G, db, a, ctx, h) => donOnField(G, ctx.p, h) >= (a.min || 1),
    g3_charToLife: (G, db, a, ctx, h) => G.players[ctx.p].chars.some(u => h.matchFilter(G, db, u, a.filter || {}, ctx)),
    g3_oppCharToLifeTopOrBottom: (G, db, a, ctx, h) => G.players[h.opp(ctx.p)].chars.some(u => h.matchFilter(G, db, u, a.filter || {}, ctx)),
    g3_revealFromHandKeep: (G, db, a, ctx, h) => G.players[ctx.p].hand.some(u => h.matchFilter(G, db, u, a.filter || {}, ctx)),
    g3_trashOneToDeckBottom: (G, db, a, ctx) => G.players[ctx.p].trash.length > 0,
  },
};
