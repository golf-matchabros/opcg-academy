import * as E from '../engine/core.js?v=202612011800';
import { Board } from './board.js?v=202612011800';

export const SKILLS = [
  {id:'cost', title:'코스트 지불하기', short:'남길 두웅!!을 계산하고 캐릭터를 내요.', badge:'코스트 계산'},
  {id:'attack', title:'어택 대상 고르기', short:'두 번의 어택으로 캐릭터와 리더를 각각 노려요.', badge:'어택 대상 선택'},
  {id:'counter', title:'카운터로 지키기', short:'손패 한 장만 쓰고 내 라이프를 지켜요.', badge:'카운터 계산'},
];
const LOG_KEY = 'optcg.sparring.earned.v1';
const esc = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const name = (g,db,u) => E.def(g,db,u).name;

// Fixed local positions, not prescribed AI turns. Only the opponent's initial
// declaration in the defense lesson is scripted, and goes through E.apply too.
export function newRound(db, id, solo=false) {
  if (!SKILLS.some(s=>s.id===id)) throw Error('없는 훈련이에요.');
  const mine={leader:'ST01-001', life:3, name:'나'}, rival={leader:'ST01-001', life:3, name:'연습 상대'};
  if(id==='cost') Object.assign(mine, {donActive:solo?4:3, hand:solo?['ST01-010','ST01-009','ST01-008']:['ST01-003','ST01-009','ST01-008']});
  if(id==='attack') { mine.chars=[solo?'ST01-008':'ST01-009']; rival.chars=[{no:solo?'ST01-008':'ST01-009',rested:true}]; }
  if(id==='counter') { mine.hand=solo?['ST01-011','ST01-009']:['ST01-003','ST01-011']; rival.leaderDon=solo?0:1; }
  for(const p of [mine,rival]) p.donDeck=10-(p.donActive||0)-(p.leaderDon||0);
  const G=E.createScenario({seed:12, turn:id==='counter'?4:3, active:id==='counter'?1:0, ai:[false,false], sandbox:false, filler:'ST01-003', players:[mine,rival]},db);
  if(id==='counter') E.apply(G,db,1,{type:'attack',uid:G.players[1].leader,target:G.players[0].leader});
  return {G,id,solo,step:0,assisted:false};
}

// Each verifier checks the engine outcome, not a click counter or card label.
function expected(r,db) {
  const {G,id,step}=r,[p,o]=G.players;
  if(id==='cost' && !step) return {type:'play',uid:p.hand.find(u=>E.costOf(G,db,u)===p.donActive-1)};
  if(id==='cost') return {type:'attachDon',uid:p.leader,n:1};
  if(id==='attack') return {type:'attack',uid:step?p.leader:p.chars[0],target:step?o.leader:o.chars[0]};
  if(step) return {type:'counter',uid:null};
  const gap=E.power(G,db,G.battle.attacker)-E.power(G,db,p.leader);
  const options=p.hand.filter(u=>E.def(G,db,u).counter>gap).sort((a,b)=>E.def(G,db,a).counter-E.def(G,db,b).counter);
  return {type:'counter',uid:options[0]};
}
function verified(r,db,next,a,w) {
  const [p,o]=next.players, [before,opp]=r.G.players;
  if(a.type!==w.type || (a.uid||null)!==(w.uid||null)) return false;
  switch(w.type){
    case 'play': return p.chars.includes(w.uid) && !p.hand.includes(w.uid) && p.donActive===1 && p.donRested-before.donRested===E.costOf(r.G,db,w.uid);
    case 'attachDon': return p.donActive===0 && next.cards[w.uid].don===r.G.cards[w.uid].don+1 && E.power(next,db,w.uid)===E.power(r.G,db,w.uid)+1000;
    case 'attack': return a.target===w.target && next.cards[w.uid].rested && !next.battle && (r.step?o.life.length===opp.life.length-1:o.trash.includes(w.target));
    case 'counter': return w.uid?p.trash.includes(w.uid) && next.pending?.type==='counter' && E.power(next,db,p.leader)>E.power(next,db,opp.leader):!next.battle && !next.pending && p.life.length===before.life.length && next.events.some(e=>e.t==='clash' && !e.win);
    default: return false;
  }
}
function wrong(r,db,a,next) {
  const {G,id,step}=r, p=G.players[0];
  if(a.type==='endTurn') return '턴을 끝내면 남은 행동을 할 수 없어요. 이번 목표를 마친 다음 넘겨요.';
  if(id==='cost') {
    if(!step && a.type==='play') return `이 카드를 내면 액티브 두웅!!이 ${next.players[0].donActive}장 남아요. 리더에게 붙일 1장만 남도록 다시 계산해 보세요.`;
    return !step?'먼저 손패의 캐릭터를 내야 해요. 두웅!!을 붙이면 그 장은 코스트로 쓸 수 없어요.':'코스트는 이미 냈어요. 남긴 두웅!!으로 내 리더의 파워를 올려 보세요.';
  }
  if(id==='attack') return step?'캐릭터는 이미 어택해서 누워 있어요. 남은 내 리더로 상대 라이프를 노려 보세요.':'지금 상대 리더를 치거나 내 리더를 먼저 눕히면 목표 순서와 달라요. 내 캐릭터로 누워 있는 상대 캐릭터부터 노려 보세요.';
  if(step) return '이미 내 방어 파워가 더 높아요. 여기서 또 카드를 쓰면 손패를 한 장 더 잃어요.';
  if(!a.uid) return '지금 끝내면 방어 파워가 상대보다 높지 않아서 라이프가 줄어요. 손패 한 장으로 막아 보세요.';
  const defense=E.power(G,db,p.leader)+E.def(G,db,a.uid).counter, attack=E.power(G,db,G.battle.attacker);
  return defense<=attack?`방어 ${defense} 대 공격 ${attack}. 동점도 공격이 이겨요. 한 장으로 공격 파워를 넘어야 해요.`:`방어 ${defense}면 막을 수 있지만 더 작은 카운터로도 충분해요. 큰 카운터를 아껴 보세요.`;
}
export function tryAction(r,db,a) {
  if(r.step>=2) return {ok:false,line:'이 라운드는 끝났어요.'};
  const w=expected(r,db), next=structuredClone(r.G);
  try { E.apply(next,db,0,a); }
  catch(err) {r.assisted=true;return {ok:false,line:err.message};}
  if(!verified(r,db,next,a,w)) {r.assisted=true; return {ok:false,line:wrong(r,db,a,next)};}
  const old=r.G; r.G=next; r.step++;
  const p=next.players[0];
  const line=r.id==='cost'?(r.step===1?`코스트 ${E.costOf(old,db,a.uid)} 지불. ${name(next,db,a.uid)}가 필드에 있고 액티브 두웅!! 1장이 남았어요.`:`붙인 두웅!! 덕분에 내 리더가 이번 턴 ${E.power(next,db,p.leader)} 파워가 됐어요.`):r.id==='attack'?(r.step===1?'상대 캐릭터가 트래시로 갔고, 어택한 내 캐릭터는 레스트가 됐어요.':`내 리더가 레스트가 됐고 상대 라이프는 ${next.players[1].life.length}장으로 줄었어요.`):(r.step===1?`방어 ${E.power(next,db,p.leader)} 대 공격 ${E.power(next,db,next.battle.attacker)}. 사용한 손패는 트래시로 갔어요.`:`어택 실패! 내 라이프 ${p.life.length}장은 그대로고, 카운터 파워는 배틀이 끝나 사라졌어요.`);
  return {ok:true,line};
}
export function readEarned(storage) {
  try {const saved=JSON.parse(storage.getItem(LOG_KEY)); return SKILLS.map(s=>s.id).filter(id=>Array.isArray(saved)&&saved.includes(id));} catch {return [];}
}
export function recordEarned(storage,r) {
  if(!r.solo||r.assisted||r.step!==2) return false;
  try {const list=readEarned(storage); if(!list.includes(r.id)) storage.setItem(LOG_KEY,JSON.stringify([...list,r.id])); return true;} catch{return false;}
}
function objective(r) {
  if(r.id==='cost') return '액티브 두웅!!을 정확히 1장 남기고 캐릭터를 낸 뒤, 남은 1장을 내 리더에게 붙이세요.';
  if(r.id==='attack') return '내 캐릭터로 레스트한 상대 캐릭터를 KO한 뒤, 내 리더로 상대 라이프를 1장 줄이세요.';
  return '카운터 수치가 가장 작은 손패 한 장으로 이번 어택을 막고, 라이프를 지키세요.';
}
function guidance(r,db) {
  const w=expected(r,db), {G,id,step}=r, [p,o]=G.players;
  if(id==='cost') return step?'내 리더를 누른 뒤 ‘두웅!! 1장 붙이기’를 고르세요. 붙인 두웅!!은 내 턴에 파워를 1000 올려요.':`두웅!! ${p.donActive}장에서 1장을 빼면 코스트 ${p.donActive-1}까지 써요. 손패의 ${name(G,db,w.uid)}를 누르고 ‘내기’를 고르세요.`;
  if(id==='attack') return `내 ${step?'리더':'캐릭터'} ${name(G,db,w.uid)} → ‘어택하기’ → 상대 ${step?'리더':'레스트 캐릭터'} → ‘이 카드를 공격’ 순서로 누르세요. ${step?'리더는 서 있어도 어택 대상이에요.':'공격 파워가 같아도 상대 캐릭터를 KO해요.'}`;
  return step?'이제 ‘카운터 끝’을 누르세요. 배틀이 끝나면 라이프가 그대로인지 확인해요.':`상대 ${E.power(G,db,o.leader)} 대 내 리더 ${E.power(G,db,p.leader)}. 동점은 공격이 이겨요. 손패의 ${name(G,db,w.uid)}(+${E.def(G,db,w.uid).counter})를 눌러 카운터로 쓰세요.`;
}
// Text alternatives operate on the same board position as the card menus.
function actions(r,db) {
  const {G}=r, [p,o]=G.players, arr=[];
  if(G.pending?.type==='counter') {
    for(const uid of G.pending.options) arr.push([`${name(G,db,uid)} · 카운터 +${E.def(G,db,uid).counter}`,{type:'counter',uid}]);
    arr.push(['카운터 끝',{type:'counter',uid:null}]);
  } else {
    for(const uid of p.hand) arr.push([`${name(G,db,uid)} 내기 · 코스트 ${E.costOf(G,db,uid)}`,{type:'play',uid}]);
    if(p.donActive) for(const uid of [p.leader,...p.chars]) arr.push([`내 ${uid===p.leader?'리더':name(G,db,uid)}에 두웅!! 1장 붙이기`,{type:'attachDon',uid,n:1}]);
    const legal=E.legalMain(G,db,0);
    for(const uid of legal.attack) for(const target of E.attackTargets(G,db,uid)) arr.push([`내 ${uid===p.leader?'리더':name(G,db,uid)} → 상대 ${target===o.leader?'리더':name(G,db,target)} 어택`,{type:'attack',uid,target}]);
    arr.push(['턴 종료',{type:'endTurn'}]);
  }
  return arr;
}

export function startSparring(main,db,{showCard}={}) {
  const root=document.createElement('section'); root.className='sparring'; main.replaceChildren(root);
  let board=null, round=null, disposed=false, choices=[], resultLine='', tone='info', hinted=false, earned=false;
  let storage; try { storage=window.localStorage; } catch { /* optional log */ }
  const $=q=>root.querySelector(q);
  const btn=(cmd,label,primary=false)=>`<button type="button" class="btn ${primary?'pri primary':'ghost'}" data-cmd="${cmd}">${esc(label)}</button>`;
  const drop=()=>{board?.destroy(); board=null; round=null;};
  function home(focus=false){
    drop(); const have=readEarned(storage);
    root.innerHTML=`<header class="spar-hero"><small class="spar-eyebrow">실전 연습 · 1:1</small><h1 tabindex="-1">1:1 스파링</h1><p>코치와 한 번, 다른 장면에서 혼자 한 번. 연습할 기술을 골라 보세요.</p></header>
      <div class="spar-lessons" aria-label="훈련 선택">${SKILLS.map((s,i)=>`<article class="spar-lesson"><small class="spar-eyebrow">훈련 0${i+1}${have.includes(s.id)?' · 습득':''}</small><h2>${s.title}</h2><p>${s.short}</p>${btn('start:'+s.id,s.title+' 연습',i===0)}</article>`).join('')}</div>
      <section class="spar-log"><h2>내 기술 기록 · ${have.length}/${SKILLS.length}</h2>${have.length?`<ul>${SKILLS.filter(s=>have.includes(s.id)).map(s=>`<li>${s.badge} · 혼자 성공</li>`).join('')}</ul>`:'<p>아직 기록된 기술이 없어요.</p>'}<small>힌트나 교정 없이 두 행동을 모두 마친 기술만 이 브라우저에 저장해요.</small></section><nav class="spar-next" aria-label="훈련 뒤 다음 단계"><a href="#/play">AI와 한 판 연습</a><a href="#/online">동료와 대전</a></nav>`;
    if(focus) $('h1').focus();
  }
  class DrillBoard extends Board {
    render(){
      super.render(); const r=round; if(!r||!this.G||this.G!==r.G||r.step>=2||r.solo&&!hinted) return;
      const a=expected(r,db); const u=this.sel?.mode==='attack'?a.target:a.uid;
      const hit=this.el.querySelector(u?`button[data-uid="${u}"]`:'button[data-a="nocounter"]');
      hit?.classList.add('spar-target');
    }
  }
  function begin(id,solo=false){
    drop(); round=newRound(db,id,solo); earned=false; hinted=false; resultLine=''; tone='info';
    const s=SKILLS.find(s=>s.id===id);
    root.innerHTML=`<section class="spar-session"><header class="spar-hero"><small class="spar-eyebrow">1:1 스파링</small><h1 tabindex="-1">${s.title}</h1><p>${objective(round)}</p></header>
      <section aria-label="개인 코치" class="spar-coach"><small class="spar-phase"></small><h2 class="spar-step"></h2><p class="spar-instruction"></p><p class="spar-feedback" role="status" aria-live="polite" aria-atomic="true" tabindex="-1"></p><div class="spar-controls"></div></section>
      <details class="spar-alternative"><summary>카드 대신 행동 목록으로 조작</summary><p class="spar-facts"></p><div class="spar-actions"></div></details>
      <div class="spar-board" aria-label="스파링 대전판"></div></section>`;
    board=new DrillBoard($('.spar-board'),db,{me:0,mode:'lesson',assist:false,coach:false,onCardInfo:showCard,send:act});
    // The general match assistant would reveal decisions in the solo test.
    // Keep the playmat but omit settings, match commentary and automatic advice.
    board.root.querySelector('.panel').hidden=true; board.reader.el.hidden=true;
    board.G=round.G; board.render(); paint(); $('h1').focus();
  }
  function paint(){
    const r=round, done=r.step===2, s=SKILLS.find(s=>s.id===r.id), [p,o]=r.G.players;
    $('.spar-phase').textContent=r.solo?'라운드 2/2 · 혼자 해보기':'라운드 1/2 · 코치와 함께';
    $('.spar-step').textContent=done?(earned?'기술 습득 · '+s.badge:r.solo?'혼자 해보기 완료':'안내 연습 완료'):`행동 ${r.step+1}/2`;
    $('.spar-instruction').textContent=done?(r.solo?(earned?'이 브라우저의 내 기술 기록에 남겼어요.':r.assisted?'이번 판은 코치 도움을 받았어요. 처음부터 혼자 성공하면 기술 기록에 남아요.':'두 행동을 혼자 해냈어요. 브라우저 저장소를 사용할 수 없어 기록은 저장하지 못했어요.'):'이제 카드나 수치가 달라져요. 다음 판에서는 코치의 안내 없이 같은 기술을 써 보세요.'):(r.solo&&!hinted?'목표를 보고 직접 결정하세요. 카드를 누르거나 아래 행동 목록을 열어 조작할 수 있어요.':guidance(r,db));
    const fb=$('.spar-feedback'); fb.dataset.tone=tone; fb.textContent=resultLine;
    const next=SKILLS[SKILLS.findIndex(x=>x.id===r.id)+1];
    $('.spar-controls').innerHTML=(done?(!r.solo?btn('solo','혼자 해보기',true):(!earned?btn('solo','힌트 없이 다시 도전',true):next?btn('start:'+next.id,'다음 훈련 · '+next.title,true):'')):(r.solo&&!hinted?btn('hint','힌트 보기'):'')+btn('reset','라운드 처음부터'))+btn('home','훈련 선택');
    if(done&&r.solo){const link=document.createElement('a');link.className='spar-continue';link.href='#/online';link.textContent='동료 대전 준비';$('.spar-controls').append(link);}
    const alt=$('.spar-alternative'); alt.hidden=done;
    choices=done?[]:actions(r,db); $('.spar-actions').innerHTML=choices.map(([label],i)=>btn('act:'+i,label)).join('');
    $('.spar-facts').textContent=r.id==='counter'&&r.G.battle?`상대 공격 ${E.power(r.G,db,o.leader)} · 내 방어 ${E.power(r.G,db,p.leader)} · 내 라이프 ${p.life.length}장`:r.id==='cost'?`내 액티브 두웅!! ${p.donActive}장 · 레스트 ${p.donRested}장`:`내 리더 ${E.power(r.G,db,p.leader)} · 내 캐릭터 ${p.chars.map(u=>name(r.G,db,u)+' '+E.power(r.G,db,u)).join(', ')} · 상대 라이프 ${o.life.length}장`;
    if(done){board.closeMenu();board.hideZoom();board.root.inert=true;}
  }
  function act(a){
    if(disposed||!round||round.step===2) return;
    const res=tryAction(round,db,a); resultLine=(res.ok?'성공 · ':'다시 해봐요 · ')+res.line+(res.ok?'':' 판은 그대로예요.'); tone=res.ok?'success':'error';
    if(round.step===2) earned=recordEarned(storage,round);
    board.revision++; board.G=round.G; board.sel=null; board.picks=[]; board.closeMenu(); board.hideZoom(); board.render();
    paint(); $('.spar-feedback').focus();
  }
  function click(e){
    const b=e.target.closest('button[data-cmd]'); if(!b||!root.contains(b)||disposed)return;
    const [cmd,arg]=b.dataset.cmd.split(':');
    if(cmd==='home') return home(true);
    if(cmd==='start'&&SKILLS.some(s=>s.id===arg)) return begin(arg);
    if(!round)return;
    if(cmd==='solo'&&round.step===2) return begin(round.id,true);
    if(cmd==='reset') return begin(round.id,round.solo);
    if(cmd==='hint'&&round.solo&&round.step<2){round.assisted=true;hinted=true;tone='info';resultLine='힌트를 켰어요. 이 라운드는 연습으로 마무리해요.';paint();board.render();$('.spar-feedback').focus();return;}
    if(cmd==='act'&&choices[+arg]) board.send(choices[+arg][1]);
  }
  root.addEventListener('click',click); home();
  return {cleanup(){disposed=true;root.removeEventListener('click',click);drop();root.remove();}};
}
