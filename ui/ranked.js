import {readTableKit} from './table-cosmetics.js?v=202612020300';
// Same-origin only: two browsers opening the same LAN server share this queue.
const unavailable='게임 서버에 연결할 수 없어. 서버를 실행하고 두 기기에서 같은 서버 주소로 접속해.';
const key='academy.rank.guest.v1';
function guest(){
  let v=localStorage.getItem(key);
  if(!/^[a-f0-9]{64}$/.test(v||'')){v=Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');localStorage.setItem(key,v);}
  return v;
}
async function api(name,signal){const r=await fetch('/api/ranked/'+name,{cache:'no-store',signal});if(!r.ok)throw Error(unavailable);return r.json();}
export function renderRankedLobby(root,{personalDecks=[],casualDecks=[],activeDeckId,openOpening,createBoard}={}){
  const ctrl=new AbortController();let ws=null, board=null, ack=null, stage='loading', gone=false, queue=Promise.resolve(), presets=[];
  root.innerHTML=`<section class="rk-lobby"><small class="rk-kicker">PLAYER MATCH</small><h1>빠른 매칭</h1><p>같은 서버에서 기다리는 다른 플레이어와 대전해. 방 코드는 필요 없어.</p><div class="rk-controls"><label>대전 방식<select data-rk="mode"><option value="casual">친선 · 전적 미반영</option><option value="ranked">랭크 · 전적 기록</option></select></label><label>플레이어 이름<input data-rk="name" maxlength="18" placeholder="게스트" autocomplete="off"></label><label>대전 덱<select data-rk="deck" disabled></select></label><button class="pri" data-rk="start" disabled>상대 찾기</button><button data-rk="cancel" hidden>매칭 취소</button></div><p class="rk-status" role="status"></p><p class="rk-note"></p><details><summary>랭크 덱과 이탈 규칙</summary><p>야마토(ST09-001) 또는 키드(ST02-001) 리더와 효과·트리거 없는 캐릭터 50장을 사용해. 이 조건에 맞는 개인 덱도 참가할 수 있어. 다른 유효 덱은 친선 매칭 또는 <a href="#/room">초대전</a>에서 사용해.</p><p>선후공 결정 전 이탈은 무효야. 결정 후에는 창을 닫거나 연결이 끊기면 패배로 기록돼. 게스트 기록은 이 브라우저와 서버 주소에 연결돼.</p></details><nav><a href="#/ranking">랭킹 보기</a> · <a href="#/room">초대전으로 가기</a></nav></section><div class="rk-board"></div>`;
  const $=s=>root.querySelector(s), name=$('[data-rk=name]'), deck=$('[data-rk=deck]'),mode=$('[data-rk=mode]'),note=$('.rk-note'),start=$('[data-rk=start]'),cancel=$('[data-rk=cancel]'), status=$('.rk-status'), mount=$('.rk-board');
  try{name.value=localStorage.getItem('academy.rank.name')||'';}catch{}
  function phase(next,text){stage=next;status.textContent=text;const free=next==='idle'||next==='end';start.disabled=!free&&next!=='offline';mode.disabled=name.disabled=deck.disabled=!free;start.textContent=next==='offline'?'서버 다시 확인':next==='end'?'다시 상대 찾기':'상대 찾기';cancel.hidden=!['connecting','queued'].includes(next);}
  const settle=()=>{ack?.();ack=null;};
  function close(){const old=ws;ws=null;if(old)old.close();settle();}
  function clearBoard(){board?.destroy();board=null;mount.replaceChildren();mount.inert=false;}
  let options=[];
  function choices(){const casual=mode.value==='casual', pool=casual&&casualDecks.length?casualDecks:presets;
    note.textContent=casual?'친선: 유효한 덱을 자유롭게 사용해. 엔진이 지원하지 않는 효과는 적용하지 않고 안내하며, 승패는 랭킹에 기록하지 않아.':'랭크: 서버가 모든 효과를 판정하는 제한 덱으로 대전하고 승패를 기록해. 선후공 결정 뒤 나가면 패배야.';
    deck.replaceChildren();options=[];for(const [arr,label] of [[personalDecks,'내 덱'],[pool,casual?'추천 덱':'랭크 덱']])for(const d of arr){const opt=new Option(label+' · '+d.name,String(options.length));deck.add(opt);options.push(d);}
    const ix=options.findIndex(d=>d.id===activeDeckId);deck.selectedIndex=ix>=0?ix:casual?0:personalDecks.length;
  }
  mode.onchange=()=>{choices();phase('idle','대전 방식을 변경했어. 덱을 확인하고 상대를 찾아.');};
  async function load(){phase('loading','서버 확인 중…');try{const config=await api('config',ctrl.signal);if(gone)return;presets=config.decks;choices();phase('idle','준비 완료 · 매칭을 시작하면 상대를 기다려.');}catch{if(!gone)phase('offline',unavailable);}}
  function send(m){if(ws?.readyState===WebSocket.OPEN)ws.send(JSON.stringify(m));}
  function act(action){if(stage!=='game'||ws?.readyState!==WebSocket.OPEN)return Promise.resolve();return new Promise(resolve=>{ack=resolve;send({t:'act',action});});}
  function begin(){if(stage==='offline')return load();if(!['idle','end'].includes(stage))return;clearBoard();close();phase('connecting','서버와 연결 중…');let id,sock;
    try{id=guest();localStorage.setItem('academy.rank.name',name.value);sock=ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host);}catch{phase('idle','브라우저 저장 공간과 서버 주소를 확인해.');return;}
    const selected=options[Number(deck.value)],matchMode=mode.value,matchLabel=matchMode==='casual'?'친선':'랭크';
    sock.onopen=()=>{if(ws===sock)send({t:'rankQueue',guest:id,name:name.value,mode:matchMode,kit:readTableKit(),deck:{leader:selected.leader,cards:selected.cards}});};
    sock.onmessage=e=>{queue=queue.then(async()=>{if(ws!==sock||gone)return;const m=JSON.parse(e.data);
      switch(m.t){
        case 'rankQueued':try{localStorage.setItem('academy.rank.tag',m.tag);}catch{}phase('queued',matchLabel+' 상대를 기다리는 중 · 다른 플레이어가 들어오면 바로 시작해.');break;
        case 'opening':phase('opening','상대를 찾았어. 가위바위보로 선후공을 정해.');openOpening(mount,m,action=>send({t:'opening',action}));break;
        case 'state':phase('game',m.names.join(' vs ')+' · '+matchLabel+' 대전');if(!board){mount.replaceChildren();board=createBoard(mount,m,act);}await board.update(m.state,m.events||[]);settle();break;
        case 'rankEnd':phase('end',m.winner===null?m.reason:(m.winner===m.you?'승리':'패배')+' · '+m.reason+' · '+(m.mode==='casual'?'친선 전적 미반영':`레이팅 ${m.rating} (${m.change>=0?'+':''}${m.change})`));if(!board)mount.replaceChildren();mount.inert=true;close();break;
        case 'error':settle();if(stage==='connecting'){close();phase('idle',m.message);}else{status.textContent=m.message;board?.toast?.(m.message);}break;
      }
    }).catch(()=>{if(ws===sock){close();clearBoard();phase('idle','대전 화면을 불러오지 못했어. 연결이 종료됐어.');}});};
    sock.onclose=()=>{queue=queue.then(()=>{if(!gone&&ws===sock){close();mount.inert=true;phase('idle',unavailable+' 대전 중이었다면 랭킹을 확인해.');}});};
    sock.onerror=()=>{};
  }
  start.onclick=begin;cancel.onclick=()=>{if(!['queued','connecting'].includes(stage))return;if(stage==='queued')send({t:'rankCancel'});close();phase('idle','매칭을 취소했어.');};
  load();return {destroy(){gone=true;ctrl.abort();close();clearBoard();}};
}
export function renderLeaderboard(root){
  const ctrl=new AbortController();let gone=false;
  root.innerHTML=`<section class="rk-lobby"><small class="rk-kicker">SERVER LEADERBOARD</small><h1>랭킹</h1><p>이 서버가 판정한 랭크 대전만 집계해. 첫 레이팅은 1,000점이고 상대 점수에 따라 변해.</p><div class="rk-standings" aria-live="polite"></div><div class="rk-links"><a href="#/home">로비로 가서 방 만들기</a><button type="button">새로고침</button></div></section>`;
  const dest=root.querySelector('.rk-standings'), refresh=root.querySelector('button');
  async function load(){refresh.disabled=true;dest.textContent='랭킹 불러오는 중…';try{const {rows}=await api('leaderboard',ctrl.signal);if(gone)return;if(!rows.length){dest.textContent='아직 완료된 랭크 대전이 없어. 첫 경기가 끝나면 여기에 순위가 표시돼.';return;}
    let mine='';try{mine=localStorage.getItem('academy.rank.tag');}catch{}dest.innerHTML='<table><caption>서버 랭킹</caption><thead><tr><th>순위</th><th>플레이어</th><th>점수</th><th>전적</th></tr></thead><tbody></tbody></table>';const body=dest.querySelector('tbody');rows.forEach((r,i)=>{const row=body.insertRow();for(const text of [i+1,`${r.name} #${r.tag}${mine===r.tag?' (나)':''}`,r.rating,`${r.wins}승 ${r.losses}패`])row.insertCell().textContent=text;});
  }catch{if(!gone)dest.textContent=unavailable;}finally{if(!gone)refresh.disabled=false;}}
  refresh.onclick=load;load();return {destroy(){gone=true;ctrl.abort();}};
}
