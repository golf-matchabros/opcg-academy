// Four printed-card rulings. Only inspect public field cards and zone counts.
// Never derive a prompt or its text from a face-down Life/deck/hand card.
const definition = (g,db,u) => db.cards.get(g.cards[u]?.no);
const base = (g,db,u) => definition(g,db,u)?.base || g.cards[u]?.no;
export const isNami = (g,db,u) => base(g,db,u)==='OP03-040';

// OP03-040: 룰상, 자신의 덱이 0장이 된 경우, 자신은 패배하는 대신 승리한다.
// OP09-093 official Q&A: a negated Nami loses normally.
export function namiDeckWin(g,db,p,negated,lose) {
  const l=g.players[p].leader;
  if (g.players[p].deck.length || !isNami(g,db,l) || negated(g,l)) return false;
  lose(g,1-p,'나미의 덱이 0장이 되어 나미가 승리했어요');
  return true;
}

// OP01-051: 【두웅!!×1】【상대의 턴 동안】이 캐릭터가 레스트 상태인 경우,
// 상대는 캐릭터인 「유스타스 키드」 이외는 어택할 수 없다.
// Unchanged: 【기동: 메인】【턴 1회】이 캐릭터를 레스트할 수 있다: 자신의 패에서
// 코스트 3 이하인 캐릭터 카드를 1장까지 등장시킨다.
export function kidAttackTargets(g,db,attacker,legal,negated) {
  const p=g.cards[attacker].owner, field=g.players[1-p].chars;
  if (p!==g.active || !field.some(u=>base(g,db,u)==='OP01-051' && g.cards[u].rested && g.cards[u].don>=1 && !negated(g,u))) return legal;
  return legal.filter(u=>field.includes(u) && definition(g,db,u)?.name==='유스타스 키드');
}

// OP04-082: 이 캐릭터가 KO 당할 경우, 대신 자신의 리더 또는 「코리다 콜로세움」 1장을 레스트할 수 있다.
// Unchanged: 【등장 시】자신의 리더가 「레베카」인 경우, 상대의 코스트 1 이하인
// 캐릭터를 1장까지 KO 시킨다. 그 후, 자신의 덱 위에서 1장을 트래시에 놓는다.
// Queue a serializable decision, not a completed KO; multiple copies must not
// overwrite each other's prompts or pay twice with the same stage/Leader.
function payments(g,db,u,negated) {
  if (base(g,db,u)!=='OP04-082' || g.cards[u].zone!=='chars' || negated(g,u)) return [];
  const p=g.players[g.cards[u].owner];
  return [p.stage,p.leader].filter(v=>v && !g.cards[v].rested && (v===p.leader || definition(g,db,v)?.name==='코리다 콜로세움'));
}
export function deferKyros(g,db,uid,why,byP,ctx,negated) {
  if (!payments(g,db,uid,negated).length) return false;
  g.queue.unshift({sys:'kyrosKO',uid,why,byP,ctx});
  return true;
}
export function resolveKyros(g,db,item,negated,ko,ev,fireEvt) {
  const {uid,why,byP,ctx}=item, p=g.cards[uid].owner;
  if (g.cards[uid].zone!=='chars') return;
  const options=payments(g,db,uid,negated);
  if (options.length && !item.sel && !g.ai[p]) {
    g.queue.unshift(item);
    g.pending={type:'target',p,src:uid,options,min:0,max:1,text:'퀴로스의 KO 대신 레스트할 카드를 고르세요. 선택하지 않으면 KO돼요.'};
    return 'wait';
  }
  const pay=item.sel ? item.sel[0] : options[0];
  if (pay && options.includes(pay)) {
    g.cards[pay].rested=true;
    ev(g,{t:'rest',uid:pay,by:uid});
    fireEvt(g,db,'onRested',(_e,u)=>u===pay);
  } else if (ko(g,db,uid,why,byP,ctx,true) && ctx) ctx.prevDone=true;
}

// OP01-029 Counter: 이번 배틀 동안, 자신 리더 또는 캐릭터 1장까지의 파워 +2000.
// 그 후, 자신의 라이프가 2장 이하인 경우, 이번 배틀 동안, 그 카드의 파워 +2000.
// Trigger: 이번 턴 동안, 자신 리더 또는 캐릭터 1장까지의 파워 +1000.
// No intervening choice or cost. Both boosts go to the single chosen target;
// choosing zero applies neither. The independent +1000 turn Trigger is unchanged.
export function oracleSteps(g,db,ab,ctx) {
  if (base(g,db,ctx.src)==='OP01-029' && ab.timing==='counter')
    return [{do:'power',amount:g.players[ctx.p].life.length<=2?4000:2000,duration:'battle',target:{side:'self',zone:'leaderOrCharacter',count:1,upTo:true}}];
  if (isNami(g,db,ctx.src) && ab.timing==='onDamageDealt')
    return [{do:'trashFromDeckTop',n:1}]; // already opted in at abilityStart
  return ab.steps || [];
}

// OP03-040: 【두웅!!×1】이 리더의 어택으로 상대의 라이프에 대미지를 주었을 때,
// 자신의 덱 위에서 1장을 트래시에 놓을 수 있다. Official OP03 Q&A #16:
// this decision precedes activation of the damaged Life card's Trigger.
export function offerNamiMill(g,db,item,negated,effects,fireAbility) {
  const uid=g.battle?.attacker, p=1-item.p;
  if (item.namiChecked || !uid || uid!==g.players[p].leader || !isNami(g,db,uid) || negated(g,uid) || g.cards[uid].don<1) return false;
  const ab=effects(db,g.cards[uid].no).abilities.find(a=>a.timing==='onDamageDealt');
  if (!ab) return false;
  g.queue.unshift({...item,namiChecked:true});
  fireAbility(g,db,uid,ab,p);
  return true;
}

// Scope: these are runtime rulings, not parser/coverage rewrites or a general
// replacement-effect framework. AI strategy/printed-text coverage indicators
// remain independent of resolution. In particular, an AI may pass a counter.
