/* 쉘: 홈이 아닌 화면에서 상단 바 = [← 로비로] + 현재 위치. 대전 중에는 나가기 확인 */
(() => {
  const TITLES = [[/^#\/learn|^#\/lesson|^#\/intro/, '배우기'], [/^#\/workshop/, '내 덱'], [/^#\/play/, 'AI 연습'], [/^#\/table\/new/, '방 만들기'], [/^#\/table/, '대기실 · 대전방'], [/^#\/room|^#\/online|^#\/match/, '초대 코드 방'], [/^#\/cards/, '카드 사전'], [/^#\/rules/, '규칙 요약'], [/^#\/ranking/, '유저 랭킹']];
  const ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12H6M11 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  function sync() {
    const h = document.querySelector('header.top'); if (!h) return;
    const home = document.body.classList.contains('is-home') || /^#?\/?(home)?$/.test(location.hash) || location.hash === '#/home';
    let back = h.querySelector('.shell-back'), ttl = h.querySelector('.shell-title');
    if (home) { back?.remove(); ttl?.remove(); return; }
    if (!back) {
      back = document.createElement('a'); back.className = 'shell-back'; back.href = '#/home'; back.innerHTML = ARROW + '로비로';
      back.addEventListener('click', e => { if (document.querySelector('.board') && !confirm('진행 중인 대전을 나가서 로비로 돌아갈까요?')) e.preventDefault(); });
      ttl = document.createElement('span'); ttl.className = 'shell-title';
      h.querySelector('.logo').after(back); back.after(ttl);
    }
    const t = (TITLES.find(([re]) => re.test(location.hash)) || [0, ''])[1];
    const waiting = document.querySelector('.pt-wait:not([hidden])');
    const label = waiting ? '대기실 <i>· 친구를 기다리는 중</i>' : document.querySelector('.board') ? (t || '대전') + ' <i>· 대전 중</i>' : t;
    if (ttl.dataset.l !== label) { ttl.dataset.l = label; ttl.innerHTML = label; }
  }
  new MutationObserver(sync).observe(document.documentElement, { childList: true, subtree: true });
  addEventListener('hashchange', sync); sync();
})();
(function(){const o=()=>{const d=document.querySelector('.entry-options:not([data-auto])');if(d){d.open=true;d.dataset.auto='1'}};new MutationObserver(o).observe(document.body,{childList:true,subtree:true});o();})();
(function(){
  const build=()=>{const sel=document.querySelector('#opponent-level:not([data-seg])');if(!sel)return;sel.dataset.seg='1';
    const seg=document.createElement('div');seg.className='lv-seg';seg.setAttribute('role','radiogroup');
    const desc={basic:'기본 규칙 위주로 천천히',tactical:'공격과 방어를 노리는 AI'};
    [...sel.options].forEach(o=>{const b=document.createElement('button');b.type='button';b.setAttribute('role','radio');b.dataset.v=o.value;b.innerHTML='<b>'+o.textContent+'</b><small>'+(desc[o.value]||'')+'</small>';
      b.onclick=ev=>{ev.preventDefault();ev.stopPropagation();sel.value=o.value;sel.dispatchEvent(new Event('change',{bubbles:true}));sync();};seg.appendChild(b);});
    const sync=()=>seg.querySelectorAll('button').forEach(b=>b.setAttribute('aria-checked',String(b.dataset.v===sel.value)));
    sel.after(seg);sel.classList.add('lv-hidden');sync();sel.addEventListener('change',sync);};
  new MutationObserver(build).observe(document.body,{childList:true,subtree:true});build();
})();
(function(){
  const build=()=>{
    const gate=document.querySelector('.practice-gate');if(!gate||gate.querySelector('.op-setup'))return;
    const modes=gate.querySelector('.entry-modes'),seg=gate.querySelector('.lv-seg'),kit=gate.querySelector('.kit-inline'),go=gate.querySelector('#go'),vs=gate.querySelector('.practice-versus');
    if(!modes||!seg||!kit||!go||!vs)return;
    const row=(lab,ctl)=>{const r=document.createElement('div');r.className='op-row';const l=document.createElement('span');l.className='op-lab';l.textContent=lab;const c=document.createElement('div');c.className='op-ctl';c.appendChild(ctl);r.append(l,c);return r;};
    const box=document.createElement('section');box.className='op-setup';
    const col=(lab,ctl)=>{const c=document.createElement('div');c.className='op-col';const l=document.createElement('span');l.className='op-lab';l.textContent=lab;c.append(l,ctl);return c;};
    const cols=document.createElement('div');cols.className='op-cols';cols.append(col('연습 방식',modes),col('AI 난이도',seg));box.appendChild(cols);
    kit.classList.add('op-kit');kit.textContent='카드 뒷면 · 판 배경 바꾸기';g0=1;
    const g=document.createElement('div');g.className='op-go';g.appendChild(go);const bar=document.createElement('div');bar.className='op-bar';bar.append(cols,g);box.appendChild(bar);const foot=document.createElement('div');foot.className='op-foot';foot.appendChild(kit);box.appendChild(foot);
    vs.after(box);
  };
  new MutationObserver(build).observe(document.body,{childList:true,subtree:true});build();
})();
/* ===== 연습 시작 v6: 모드 = 시작 버튼, 난이도 = AI 리더 쪽 ===== */
(function(){
  const build=()=>{
    const gate=document.querySelector('.practice-gate');if(!gate)return;
    const vs=gate.querySelector('.practice-versus'),seg=gate.querySelector('.lv-seg'),go=gate.querySelector('#go'),kit=gate.querySelector('.op-kit');
    if(!vs||!seg||!go)return;
    gate.classList.add('op6');
    if(seg.parentElement!==vs){seg.classList.add('op-lv');vs.appendChild(seg);}
    seg.querySelectorAll('button').forEach(b=>{const nm={basic:'쉬움',tactical:'어려움'}[b.dataset.v];if(nm&&b.dataset.nm!==nm){b.dataset.nm=nm;b.innerHTML='<b>'+nm+'</b>';b.title=b.dataset.v==='basic'?'입문 AI: 기본 규칙 위주로 천천히':'실전 AI: 공격과 방어를 노려요';}});
    if(!gate.querySelector('.op-start')){
      const w=document.createElement('div');w.className='op-start';
      const mk=(mode,title,sub,cls)=>{const b=document.createElement('button');b.type='button';b.className='op-startbtn '+cls;b.innerHTML='<b>'+title+'</b><small>'+sub+'</small><i aria-hidden="true">→</i>';
        b.onclick=()=>{const r=gate.querySelector('input[name=practice-mode][value='+mode+']');if(r){r.checked=true;r.dispatchEvent(new Event('change',{bubbles:true}));}go.click();};return b;};
      w.append(mk('coach','코치와 연습','가능한 수와 이유를 알려줘','coach'),mk('plain','일반 연습','내 판단으로 플레이','plain'));
      vs.after(w);
      if(kit){const f=document.createElement('div');f.className='op-foot2';f.appendChild(kit);w.after(f);}
    }
  };
  new MutationObserver(build).observe(document.body,{childList:true,subtree:true});build();
})();
