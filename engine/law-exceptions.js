// Printed text: en.onepiece-cardgame.com/cardlist?series=569114 and 569302.
// Official FAQ: /pdf/qa_op14_eb04.pdf (own Character); /pdf/qa_prb02.pdf
// (PRB02-002 can apply even at zero or negative power).
export function patchBattleSwap(base, x) {
  if (base !== 'OP14-009') return;
  x.abilities = x.abilities.map(ab => ab.timing !== 'onOppAttack' ? ab : {
    ...ab, optional: true, oncePerTurn: true, condition: { handAtLeast: 2 },
    cost: [{ do: 'discard', n: 2, upTo: false }], steps: [{ do: 'lawBattleSwap' }],
  });
  x.coverage = 1; x.unparsed = [];
}
export function swapBattleBase(G, db, item, {pickFrom, basePower, power, addMod, ev}) {
  const p = item.ctx.p, P = G.players[p];
  if (!G.battle || G.battle.p === p || !P.chars.length) return;
  const sel = pickFrom([...P.chars], 1, '이번 배틀 동안 내 리더와 원래 파워를 맞바꿀 내 캐릭터를 고르세요', false);
  if (sel === 'wait') return sel;
  if (!P.chars.includes(sel[0])) return;
  const pair = [P.leader, sel[0]], values = pair.map(u => basePower(G, db, u)).reverse();
  pair.forEach((u, i) => addMod(G, {kind:'setBase', target:u, value:values[i], duration:'battle'}, p));
  pair.forEach((u, i) => ev(G, {t:'power',uid:u,set:values[i],now:power(G,db,u)}));
}
// Collect each affected Law owner's decision before committing any part of a
// multi-target move. Native option validation binds the answer to its owner.
// Caller supplies effect context: raw sandbox moves and battle KOs are NOT effects.
export function mayReplaceLawExit(G, db, u, p, ko, {hasKw, isNegated}) {
  const c = G.cards[u];
  if (p == null || !c || c.owner === p || c.zone !== 'chars' || db.cards.get(c.no)?.base !== 'PRB02-002' || isNegated(G,u)) return false;
  if (G.mods.some(m => m.target === u && m.lawLeaveReplacement)) return false;
  if (hasKw(G,db,u,'cannotLeaveFieldByOppEffect')) return false;
  return !ko || !['cannotBeKOd','cannotBeKOdByEffect','cannotBeKOdByOppEffect'].some(k => hasKw(G,db,u,k));
}
export function lawExitTargets(G, db, item, targets, H) {
  if (targets === 'wait') return targets;
  for (const u of targets) {
    if (!mayReplaceLawExit(G, db, u, item.ctx.p, item.a.do === 'ko', H)) continue;
    const choices = item.lawChoices ||= {};
    if (u in choices) continue;
    const p = G.cards[u].owner;
    if (item.choice === undefined && !G.ai[p]) {
      G.queue.unshift(item);
      G.pending = {type:'option',key:'lawLeaveInstead',p,src:u,
        text:`트라팔가 로 (내 캐릭터 ${G.players[p].chars.indexOf(u)+1}): 필드를 벗어나는 대신 이번 턴 동안 파워 -2000을 적용할까요?`,
        labels:['필드에 남기 (-2000)','필드에서 벗어나기'], options:[[{do:'power',amount:-2000,duration:'turn'}],[]]};
      return 'wait';
    }
    choices[u] = G.ai[p] || item.choice === 0; delete item.choice;
  }
  if (!item.lawChoices) return targets;
  return targets.filter(u => {
    if (!item.lawChoices[u]) return true;
    const p = G.cards[u].owner;
    H.addMod(G, {kind:'power',target:u,value:-2000,duration:'turn',lawLeaveReplacement:true}, p);
    H.ev(G, {t:'ability',uid:u,no:G.cards[u].no,p,timing:'replacement',src:db.cards.get(G.cards[u].no).text.split(/\r?\n/)[0],by:u});
    H.ev(G, {t:'power',uid:u,amount:-2000,now:H.power(G,db,u),by:u});
    return false;
  });
}
