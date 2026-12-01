// Only server-advertised tables. Keep each row stable while the directory is unchanged.
const stateName={waiting:'입장 가능',full:'준비 중',playing:'대전 중'};
const priorities={waiting:0,full:1,playing:2};
const node=(tag,cls,text)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(text!=null)el.textContent=text;return el;};
export function mountDirectory(root,{lessonLink,lessonText,onRoom}){
  root.innerHTML=`<div class="port-lobby"><header class="port-mast"><div><small>ODDLYS &nbsp; / &nbsp; BATTLE LOBBY</small><h1>대전 로비</h1><p>빈자리가 있는 방에 들어가거나, 직접 방을 열어 상대를 기다려.</p></div><a class="port-cta" href="#/table/new">＋ 방 만들기</a></header>
  <section class="port-hall" aria-labelledby="port-label"><div class="port-title"><div><small>ROOM DIRECTORY</small><h2 id="port-label">공개 게임방</h2></div><span class="port-live" role="status">서버 확인 중</span></div><div class="port-bar"><div class="port-tabs" aria-label="방 상태 필터"><button data-filter="all" aria-pressed="true">전체</button><button data-filter="waiting" aria-pressed="false">입장 가능</button><button data-filter="playing" aria-pressed="false">대전 중</button></div><button class="port-reload" type="button">새로고침</button></div><ul class="port-list" aria-label="공개방 목록"></ul><p class="port-foot">공개 친선방은 순위에 반영되지 않아. 친구 초대방은 이 목록에 나타나지 않아.</p></section>
  <nav class="port-paths" aria-label="다른 플레이 방식"><a href="#/online"><small>MATCH</small><b>빠른 매칭</b><span>친선 또는 랭크 →</span></a><a href="#/play" data-practice-path><small>PRACTICE</small><b>AI 연습</b><span>코치와 함께 또는 혼자 →</span></a><a data-lesson><small>LESSON</small><b>튜토리얼</b><span></span></a></nav><details class="port-extra"><summary>친구 초대 · 참고 자료</summary><nav><a href="#/room">코드로 초대전</a><a href="#/learn">전체 레슨</a><a href="#/cards">카드 사전</a><a href="#/presets">추천 덱</a><a href="#/rules">규칙·용어</a></nav></details></div>`;
  const $=s=>root.querySelector(s),list=$('.port-list'),live=$('.port-live'),ref=$('.port-reload'),lesson=$('[data-lesson]');lesson.href=lessonLink;lesson.querySelector('span').textContent=lessonText+' →';
  let filter='all', rooms=null, closed=false, pending=false, timer, request, offline=false, last='';
  function draw(){const key=JSON.stringify([rooms,filter,offline]);if(last===key)return;last=key;const prior=list.contains(document.activeElement)?document.activeElement.dataset.code:null;list.replaceChildren();
    const shown=(rooms||[]).filter(r=>filter==='all'||r.status===filter).sort((a,b)=>priorities[a.status]-priorities[b.status]);
    const practiceHere=offline||rooms?.length===0;
    $('[data-practice-path]').hidden=practiceHere;
    if(!shown.length||offline){
      const li=node('li','port-empty');
      li.append(node('b',null,offline?'방 목록을 불러올 수 없어':!rooms?'게임 서버에 연결하는 중':rooms.length?'이 상태의 방은 없어':'아직 열린 방이 없어'));
      if(practiceHere){
        li.append(node('span',null,offline?'서버 연결 없이도 AI와 연습할 수 있어.':'상대를 기다리지 않고 AI와 한 판 연습할 수 있어.'));
        const a=node('a','port-practice-cta','AI 연습하기 →');a.href='#/play';li.append(a);
      }else li.append(node('span',null,!rooms?'잠시만 기다려 줘.':'전체를 누르면 다른 방도 볼 수 있어.'));
      list.append(li);return;
    }
    for(const r of shown){const li=node('li','port-row');li.dataset.status=r.status;const label=node('span','port-badge',stateName[r.status]),who=node('div','port-room-id');who.append(node('b',null,r.title),node('small',null,`방장 ${r.host} · #${r.code}`));li.append(label,who,node('span','port-seats',`${r.count} / 2명`));if(r.status==='waiting'){const a=node('a','port-join','입장 →');a.href='#/table/'+encodeURIComponent(r.code);a.dataset.code=r.code;a.setAttribute('aria-label',r.title+' 입장');a.onclick=()=>onRoom(r);li.append(a);}else li.append(node('span','port-closed','입장 마감'));list.append(li);}if(prior){const a=[...list.querySelectorAll('a')].find(a=>a.dataset.code===prior);a?.focus({preventScroll:true});}}
  async function refresh(){if(pending||closed)return;clearTimeout(timer);pending=true;ref.disabled=true;request=new AbortController();const expiry=setTimeout(()=>request.abort(),6500);try{const res=await fetch('/api/lobby',{cache:'no-store',signal:request.signal});if(!res.ok)throw Error();const data=await res.json();if(!Array.isArray(data.rooms))throw Error();if(closed)return;rooms=data.rooms.filter(r=>r&&Object.hasOwn(stateName,r.status)&&typeof r.code==='string');offline=false;live.textContent=`입장 가능 ${rooms.filter(r=>r.status==='waiting').length} · 대전 중 ${rooms.filter(r=>r.status==='playing').length}`;}catch{if(closed)return;offline=true;live.textContent='서버 연결 안 됨';}finally{clearTimeout(expiry);pending=false;if(!closed){ref.disabled=false;draw();if(!document.hidden)timer=setTimeout(refresh,3500);}}}
  root.querySelectorAll('[data-filter]').forEach(b=>b.onclick=()=>{filter=b.dataset.filter;root.querySelectorAll('[data-filter]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));draw();});ref.onclick=refresh;const resume=()=>{if(document.hidden)clearTimeout(timer);else refresh();};document.addEventListener('visibilitychange',resume);draw();refresh();return {cleanup(){closed=true;clearTimeout(timer);request?.abort();document.removeEventListener('visibilitychange',resume);}};
}
