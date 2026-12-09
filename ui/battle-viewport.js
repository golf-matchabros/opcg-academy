// Fit only actual game mounts, not the catalog demo, lesson instructions, or opening.
const liveMount = 'main #bd > .play-wrap, main .rk-board > .play-wrap, main .pt-board > .play-wrap';
let active, observer, frame, readerWait;
const schedule = () => { if (!frame) frame=requestAnimationFrame(refresh); };
function dockReader(wrap) {
  const reader=wrap.querySelector('.effect-reader');
  if (!reader || reader.closest('.effect-archive:not(.bv-reader)')) return;
  let drawer=wrap.querySelector('.bv-reader');
  if (!drawer) {
    drawer=document.createElement('details'); drawer.className='effect-archive bv-reader';
    drawer.innerHTML='<summary>효과 읽기</summary>';wrap.querySelector('.panel').prepend(drawer);
    drawer.addEventListener('keydown',e=>{if(e.key==='Escape'){drawer.open=false;drawer.firstElementChild.focus();}});
  }
  if (reader.parentElement!==drawer) drawer.append(reader);
  const wait=reader.dataset.waiting==='true';
  if (wait!==readerWait) { drawer.open=wait; readerWait=wait; }
}
function refresh() {
  frame=0;
  const wrap=document.querySelector(liveMount);
  const live=wrap&&!wrap.closest('dialog,.modal-bg')&&!document.querySelector('main .lesson-guide')&&!wrap.parentElement.inert?wrap:null;
  if (live!==active) {
    observer?.disconnect(); if(active) delete active.dataset.battleViewport;
    active=live; readerWait=undefined;
    if (live) {
      live.dataset.battleViewport=''; observer=new ResizeObserver(schedule);
      for (const el of [document.querySelector('.top'),live.querySelector('.panel'),document.querySelector('#order-note')]) if(el)observer.observe(el);
      // Practice openings can be scrolled; don't carry the setup offset into play.
      window.scrollTo({top:0,behavior:'instant'});
    }
  }
  if (!live) return;
  dockReader(live);
  const legend=live.querySelector('.board .bl-legend');
  if (legend) {
    let rules=live.querySelector('.bv-rules');
    if (!rules) {
      rules=document.createElement('details');rules.className='bv-rules';
      rules.innerHTML='<summary>규칙</summary><section></section>';live.querySelector('.panel').prepend(rules);
    }
    rules.lastElementChild.replaceChildren(legend,...live.querySelectorAll('.board :is(.turn-rule,.resource-line,.move-hint)'));
  }
  const board=live.querySelector('.board'), lanes=[...board.querySelectorAll('.field-characters')];
  if (!lanes.length) return;
  const bottom=(window.visualViewport?.height??innerHeight)-Math.ceil(parseFloat(getComputedStyle(live.closest('main')).paddingBottom)||0)-1;
  // Maximize real card dimensions instead of scaling text, controls or the whole UI.
  // Check both height and horizontal clearance for each physical (possibly rested) piece.
  // 작게 / 보통: 보통 = 화면에 딱 맞는 최대 크기, 작게 = 그의 72%.
  let lo=24, hi=230;
  const set=w=>board.style.setProperty('--bv-card',w+'px');
  const fits=()=>live.getBoundingClientRect().bottom+window.scrollY<=bottom && lanes.every(n=>n.scrollWidth<=n.clientWidth+1);
  const fitsW=()=>lanes.every(n=>n.scrollWidth<=n.clientWidth+1);
  while(lo<hi){const m=Math.ceil((lo+hi)/2);set(m);if(fits())lo=m;else hi=m-1;}
  const base=lo;
  if(document.body.classList.contains('sz-s')){ set(Math.max(40,Math.round(base*.72))); }
  else set(base);
}
// Board.render replaces the field DOM on every decision. Do not alter those nodes,
// their event handlers, hidden information, or engine state to make them fit.
new MutationObserver(ms=>{
  if(ms.some(m=> m.type==='childList'||m.target===document.body||m.target.matches('.effect-reader,#bd,.rk-board,.pt-board'))) schedule();
}).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class','data-waiting','inert']});
window.addEventListener('resize',schedule);window.visualViewport?.addEventListener('resize',schedule);
document.fonts?.ready.then(schedule);schedule();
