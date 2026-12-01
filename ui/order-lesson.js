// Read-only opening preview. An index identifies a copy in the opening hand, not a card number.
const base = card => (typeof card === 'string' ? card : card?.base || card?.no || '').split('_')[0].toUpperCase();
const quote = name => `「${name}」`;
const names = plays => plays.map(p => quote(p.name)).join(' + ');
const basicRules = '둘 다 자기 첫 턴엔 공격할 수 없어. 선공은 첫 턴에 뽑지 않는 대신 두 번째 턴이 먼저 와. 후공은 첫 턴부터 한 장 더 뽑고 상대의 첫 수를 본 뒤 준비해.';
const limits = '현재 손패의 기본 등장만 비교했어. 카드 옆 숫자는 기본 코스트야. 등장·리더 효과, 새로 뽑을 카드, 상대의 대응, 효과로 얻을 카드나 두웅!!은 예상하지 않아. 카운터를 손에 남기는 편이 나을 수도 있어.';

function classify(c, index, notes) {
  if (typeof c?.name !== 'string' || !c.name.trim() || !Number.isInteger(c.cost) || c.cost < 0 || !['character','stage','event'].includes(c.type)) {
    notes.add('종류나 비용을 확인할 수 없는 카드는 계산에서 뺐어.'); return null;
  }
  const text = typeof c.text === 'string' ? c.text : '';
  if (c.type === 'event') {
    const use = text.includes('【메인】') ? '메인에 쓸 수 있지만 효과와 대상은 따로 확인해.' : text.includes('【카운터】') ? '카운터 타이밍에 쓰는 카드야.' : '사용 타이밍을 카드에서 확인해.';
    notes.add(`${quote(c.name)}은 이벤트라 필드에 남지 않아. ${use}`); return null;
  }
  // A field-only cost modifier is NOT the price paid from hand. An effect-only
  // prohibition (e.g. OP12-036) doesn't prevent a normal paid play either.
  const passive = text.split(/\r?\n/).filter(l => !l.startsWith('【')).join('\n').replaceAll('효과로 등장할 수 없다','');
  if (/효과로만 등장|경우에만 등장|등장(?:할|시킬) 수 없|플레이할 수 없|패의 이 카드[^.\n]*코스트\s*\+/.test(passive)) {
    notes.add(`${quote(c.name)}의 등장 조건이나 추가 비용은 따로 확인해야 해서 예시에서 뺐어.`); return null;
  }
  // Don't build a second play out of a hand/DON that a mandatory effect may have removed.
  const onPlay = text.match(/【등장 시】([^\n]*)/)?.[1] || '';
  if (/(자신의 패|자신 필드의 두웅!!|자신의 두웅!!|이 캐릭터를)[^.:\n]*(버린다|되돌린다|트래시에 놓는다|라이프[^.]*놓는다|레스트한다)/.test(onPlay)) {
    notes.add(`${quote(c.name)}은 등장 후 패나 필드가 달라질 수 있어 단순 비교에서 뺐어.`); return null;
  }
  if (/패의 이 카드[^.\n]*코스트\s*-/.test(passive)) notes.add(`${quote(c.name)}은 조건에 따라 손에서 더 싸게 낼 수 있어. 확인되지 않은 할인은 계산하지 않았어.`);
  if (base(c)==='OP05-097') notes.add('성지 마리조아가 있으면 코스트 2 이상인 천룡인의 지불 비용이 1 줄어. 이 예시는 할인 없이 가능한 수만 보여 줘.');
  const locksChars = /자신은 (?:자신의 필드에 )?캐릭터 카드를 등장시킬 수 없다/.test(onPlay);
  return {index, name:c.name, type:c.type, cost:c.cost, locksChars};
}

function bestLine(cards, budgets) {
  let best = {score:-1, turns:[[],[]], budgets};
  const turns = [[],[]];
  // At most five distinct cards. Try stopping, advancing the turn, or paying for
  // any unspent copy. A second stage would replace the first, not build the board.
  function visit(t, used, left, stage, score) {
    if (score > best.score) best = {score, turns:turns.map(ps=>ps.slice()), budgets};
    for (const c of cards) {
      if ((used & (1 << c.index)) || (stage && c.type === 'stage')) continue;
      const cost = c.cost;
      if (c.type==='character' && turns[t].some(p=>p.locksChars)) continue;
      if (cost > left) continue;
      turns[t].push({...c, paid:cost});
      // A teaching heuristic, not card strength: prefer an affordable board and
      // earlier deployment. Never award points for an unverified ability/attack.
      const value = (c.type === 'stage' ? 1 : 2) + c.cost;
      visit(t, used | (1 << c.index), left-cost, c.type === 'stage' ? c : stage, score + value*(t===0?3:2));
      turns[t].pop();
    }
    if (t===0) visit(1, used, budgets[1], stage, score);
  }
  visit(0,0,budgets[0],null,0);
  return best;
}

function describe(order,line) {
  return `${order} · `+line.turns.map((ps,i)=>`${i+1}턴(두웅!! ${line.budgets[i]}장): `+(ps.length ? ps.map(p=>`${quote(p.name)}(${p.paid}코스트)`).join(' + ') : '등장 보류')).join(' → ');
}
export function orderAdvice(hand=null, leader=null) {
  const opening = Array.isArray(hand) ? hand.slice(0,5) : [], notes = new Set();
  const cards = Array.from(opening,(c,i)=>classify(c,i,notes)).filter(Boolean);
  const roger = base(leader)==='OP13-003';
  if (roger) notes.add('로저는 첫 턴에 부여하지 않아. 두 번째 턴에 필드에 두웅!!이 남아 있으면 새 두웅!! 1장은 리더에게 붙어. 그래서 비용에 쓸 수 있는 건 선공 2장, 후공 3장이야.');
  if (base(leader)==='OP13-079') notes.add('임이 게임 개시 시 미리 낸 스테이지는 이 손패만으로 알 수 없어. 이미 스테이지가 있다면 교체와 할인 여부를 확인해.');
  const first=bestLine(cards,[1,roger?2:3]), second=bestLine(cards,[2,roger?3:4]);
  const meaningful = second.turns.flat().length>0;
  const pick = !meaningful ? null : second.score>first.score ? 'second' : 'first';
  const chosen = pick==='second'?second:first, [one,two] = chosen.turns;
  const low = chosen.turns.flat().length<2 || opening.length<5 || cards.length<opening.filter(c=>c?.type!=='event').length;
  const verdict = pick ? `${pick==='first'?'선공':'후공'}을 ${low?'가볍게 추천해':'추천해'}` : opening.length ? '이 손패만으론 추천을 정하기 어려워' : '선공과 후공, 첫 두 턴을 비교해 봐';
  let reason;
  if (!pick) {
    const cheapest = [...cards].sort((a,b)=>a.cost-b.cost)[0];
    reason = cheapest ? `가장 싼 기본 등장 후보 ${quote(cheapest.name)}도 ${cheapest.cost}코스트라 두 번째 턴까지의 비용을 넘어.` : opening.length ? '확인된 카드 중 첫 두 턴에 기본 비용으로 낼 캐릭터나 스테이지를 찾지 못했어.' : '먼저 내고 싶은 카드가 있다면, 첫 턴과 다음 턴에 비용을 낼 수 있는지 봐.';
  } else {
    reason = (one.length ? `첫 턴에 ${names(one)}` : '첫 턴은 등장을 보류하고')+(two.length ? `, 두 번째 턴에 ${names(two)}까지 낼 수 있어.` : '부터 낼 수 있어.');
    reason += pick==='first' ? ' 후공을 기다리지 않아도 이 전개가 가능해.' : one.reduce((n,p)=>n+p.paid,0)>1 ? ' 이 첫 수는 선공 첫 턴의 두웅!! 1장으로는 부족해.' : ' 이 두 번째 수는 선공의 두 번째 턴 비용을 넘어.';
  }
  if (!pick) reason += ' 먼저 공격할 기회를 원하면 선공, 한 장 더 보고 준비하려면 후공이야.';
  return {pick,low,verdict,reason,first,second,lines:[describe('선공',first),describe('후공',second)],notes:[...notes]};
}
export function handPlan(hand,leader=null) {
  const a=orderAdvice(hand,leader);
  return [a.verdict+'.',a.reason,...a.lines,...a.notes].join(' ');
}
export function orderLesson(hand=null,leader=null,mark=null) {
  const a=orderAdvice(hand,leader), el=document.createElement('section');
  el.className='order-lesson'; el.setAttribute('aria-label','선후공 미니 레슨');
  el.innerHTML='<small>시작 코치 · 첫 두 턴</small><h2></h2><p class="plan"></p><details><summary>선공·후공 두 가지 전개 보기</summary><div class="comparison"></div></details><details><summary>한 문제 풀어보기</summary><p>다른 효과 없이 코스트 2인 캐릭터를 내 첫 턴에 내려면?</p><div class="filters"><button type="button">선공</button><button type="button">후공</button></div><b role="status"></b></details>';
  el.querySelector('h2').textContent=a.verdict; el.querySelector('.plan').textContent=a.reason;
  if(a.pick && hand){
    const route=document.createElement('div');route.className='order-route';route.setAttribute('aria-label','추천 전개에 쓸 카드');
    const line=a[a.pick];line.turns.forEach((ps,t)=>{const row=document.createElement('div');row.className='order-leg';const lbl=document.createElement('strong');lbl.textContent='내 '+(t+1)+'턴 · 두웅!! '+line.budgets[t]+'장';row.append(lbl);
      if(!ps.length){const n=document.createElement('span');n.textContent='이번 턴은 등장 보류';row.append(n);}
      for(const move of ps){const c=hand[move.index];if(!c)continue;const tile=document.createElement('div');tile.className='order-pick';const img=document.createElement('img');img.alt='';img.src=c.thumb||c.img;const name=document.createElement('b');name.textContent=c.name;const pay=document.createElement('span');pay.textContent='손패 '+(move.index+1)+'번 · 비용 '+move.paid;tile.append(img,name,pay);row.append(tile);mark?.(move.index,t+1);}
      route.append(row);
    });el.querySelector('.plan').after(route);
  }
  const box=el.querySelector('.comparison');
  for (const line of [...a.lines,basicRules,...a.notes,limits]) {const p=document.createElement('p');p.textContent=line;box.appendChild(p);}
  [...el.querySelectorAll('button')].forEach((b,i)=>{b.onclick=()=>{el.querySelector('[role=status]').textContent=i?'맞아. 후공은 첫 턴에 두웅!! 2장이 있어.':'선공 첫 턴에는 1장이라 1장이 모자라.';};});
  return el;
}
