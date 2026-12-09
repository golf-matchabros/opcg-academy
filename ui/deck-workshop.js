// Personal decks never mutate the shipped preset catalogue. Only registered, valid decks enter play.
import { validateDeck } from '../engine/rules.js?v=202612020300';

import {renderWorkshopGallery} from './workshop-gallery.js?v=202612020300';
import {renderWorkshopCoach} from './workshop-coach.js?v=202612020300';
const KEY = 'optcg.deck-workshop.v1';
const TYPES = { character: '캐릭터', event: '이벤트', stage: '스테이지' };
const COLORS = { red: '적', green: '녹', blue: '청', purple: '자', black: '흑', yellow: '황' };
const colorText = c => (c?.colors || []).map(k => COLORS[k] || k).join('·');
const base = c => c?.base || c?.no;
const personalId = v => typeof v === 'string' && /^personal:[a-zA-Z0-9-]{1,100}$/.test(v);
const cardList = db => db.bases || [...db.cards.values()].filter(c => !c.parallel);
const isBanned = (db, c) => (db.reg?.banned || []).includes(base(c));
const legalLeader = (db, c) => c?.type === 'leader' && !isBanned(db, c);
const total = d => d.cards.reduce((n, x) => n + x.count, 0);
const note = '저장 정보를 읽을 수 없어. 원래 데이터를 보호하기 위해 덮어쓰지 않았어.';

function countsOf(db, d) {
  const counts = new Map();
  for (const x of d.cards) { const key = base(db.cards.get(x.no)) || x.no; counts.set(key, (counts.get(key) || 0) + x.count); }
  return counts;
}
function restrictions(db, leader, c) {
  if (!c || !Object.hasOwn(TYPES, c.type)) return '메인 덱에 넣을 수 없는 카드';
  if (isBanned(db, c)) return '시즌 금지 카드';
  if (!c.colors.length || !c.colors.every(k => leader?.colors.includes(k))) return '리더와 맞지 않는 색';
  if (base(leader) === 'OP13-079' && c.type === 'event' && c.cost >= 2) return '임 리더의 이벤트 코스트 제한';
  return '';
}
function paired(db, present, key) {
  return (db.reg?.pairs || []).some(([a,b]) => (key === a && present.has(b)) || (key === b && present.has(a)));
}
export function inspectPersonalDeck(db, d) {
  const leader = db.cards.get(d.leader), counts = countsOf(db, d), present = new Set([base(leader), ...counts.keys()]);
  const badCard = d.cards.find(x => restrictions(db, leader, db.cards.get(x.no)));
  const tooMany = [...counts].find(([,n]) => n > 4);
  const pair = (db.reg?.pairs || []).find(([a,b]) => present.has(a) && present.has(b));
  const size = total(d);
  const checks = [
    [!!d.name.trim(), '덱 이름', '이름을 입력해 줘'],
    [legalLeader(db, leader), '사용 가능한 리더 1장', '다른 리더를 선택해 줘'],
    [size === 50, `메인 덱 ${size} / 50장`, size < 50 ? `${50-size}장 더 담아 줘` : `${size-50}장 줄여 줘`],
    [!tooMany && d.cards.every(x => Number.isInteger(x.count) && x.count > 0), '같은 카드 번호는 합계 4장까지', tooMany ? `${tooMany[0]}: ${tooMany[1]}장` : '카드 매수를 확인해 줘'],
    [!badCard, '카드 종류·색·금지 카드·리더 조건', badCard ? `${badCard.no}: ${restrictions(db, leader, db.cards.get(badCard.no))}` : ''],
    [!pair, '금지 조합 없음', pair ? pair.join(' + ') : '']
  ];
  const engineError = validateDeck(db, db.reg || {}, d);
  if (engineError && checks.every(([ok]) => ok)) checks.push([false, '대전 규칙', engineError]);
  return { size, checks, valid: !engineError && checks.every(([ok]) => ok) };
}
export function findWorkshopCards(db, d, { query = '', type = '' } = {}) {
  const L = db.cards.get(d.leader); if (!legalLeader(db, L)) return [];
  const present = new Set([base(L), ...countsOf(db,d).keys()]);
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return cardList(db).filter(c => {
    if (restrictions(db,L,c) || paired(db,present,base(c)) || (type && c.type !== type)) return false;
    const text = [c.no,c.name,TYPES[c.type],...(c.traits || []),c.text].join(' ').toLowerCase();
    return terms.every(t => text.includes(t));
  });
}
export function changeWorkshopCount(db, d, no, delta) {
  if (delta !== 1 && delta !== -1) return false;
  const c = db.cards.get(no), L = db.cards.get(d.leader), row = d.cards.find(x => x.no === no);
  if (delta > 0) {
    const counts = countsOf(db, d);
    if (!legalLeader(db,L) || restrictions(db,L,c) || (counts.get(base(c)) || 0) >= 4 || total(d) >= 50 || paired(db,new Set([base(L),...counts.keys()]),base(c))) return false;
    if (row) row.count++; else d.cards.push({no, count:1});
  } else if (row) { if (--row.count === 0) d.cards.splice(d.cards.indexOf(row),1); }
  else return false;
  return true;
}
// Simulate on fresh rows; a rejected exchange leaves the original draft untouched.
export function swapWorkshopCards(db,d,outNo,inNo,n=1) {
  if (!Number.isInteger(n)||n<1||n>4||outNo===inNo) return false;
  const trial={...d,cards:d.cards.map(x=>({...x}))};
  for(let i=0;i<n;i++)if(!changeWorkshopCount(db,trial,outNo,-1))return false;
  for(let i=0;i<n;i++)if(!changeWorkshopCount(db,trial,inNo,1))return false;
  d.cards=trial.cards; return true;
}
export function makeWorkshopDraft(db, { leader, preset } = {}) {
  const L = db.cards.get(preset?.leader || leader);
  if (!preset && !legalLeader(db,L)) throw Error('사용할 수 없는 리더야.');
  const id = 'personal:' + (globalThis.crypto?.randomUUID?.() || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`);
  const rows = new Map();
  for (const x of preset?.cards || []) { const no = base(db.cards.get(x.no)) || x.no; rows.set(no,(rows.get(no) || 0)+x.count); }
  return { id, name: (preset ? `${preset.name} 사본` : `${L.name} 덱`).slice(0,64), leader: base(L) || preset.leader, cards:[...rows].map(([no,count]) => ({no,count})), category:'personal', registered:false,intent:'balanced',...(preset?{sourceId:preset.id,original:{name:preset.name,leader:preset.leader,cards:[...rows].map(([no,count])=>({no,count}))}}:{}) };
}
function storageRef(storage) { return storage || globalThis.localStorage; }
function correctRow(d) {
  return personalId(d?.id) && typeof d.name === 'string' && d.name.length <= 64 && typeof d.leader === 'string' && Array.isArray(d.cards) && d.cards.every(x => x && typeof x.no === 'string' && Number.isSafeInteger(x.count) && x.count > 0);
}
export function readWorkshopDecks(storage) {
  const raw = storageRef(storage).getItem(KEY); if (raw === null) return [];
  const data = JSON.parse(raw);
  if (!Array.isArray(data) || !data.every(correctRow) || new Set(data.map(d=>d.id)).size !== data.length) throw Error(note);
  return data;
}
export function saveWorkshopDraft(db,d,register=false,storage) {
  if (!correctRow(d) || (register && !inspectPersonalDeck(db,d).valid)) throw Error('덱 구성 점검을 먼저 마쳐 줘.');
  const all = readWorkshopDecks(storage), rows = all.filter(x => x.id !== d.id);
  const active = all.find(x => x.active && x.registered && inspectPersonalDeck(db,x).valid);
  const makeActive = register === true && (!active || active.id === d.id);
  if (makeActive) rows.forEach(x => { x.active = false; });
  const next = {id:d.id,name:d.name,leader:d.leader,cards:d.cards.map(({no,count})=>({no,count})),category:'personal',registered:register===true,active:makeActive};
  if(d.original && typeof d.original.name==='string' && Array.isArray(d.original.cards) && d.original.cards.every(x=>typeof x?.no==='string' && Number.isSafeInteger(x.count)&&x.count>0)){
    next.sourceId=d.sourceId;next.original={name:d.original.name,leader:d.original.leader,cards:d.original.cards.map(({no,count})=>({no,count}))};
  }
  next.intent=['attack','defend'].includes(d.intent)?d.intent:'balanced';
  storageRef(storage).setItem(KEY,JSON.stringify([next,...rows]));
  return next;
}
export function deleteWorkshopDeck(id, confirmFn, storage) {
  const rows = readWorkshopDecks(storage), d = rows.find(x => x.id === id);
  if (!d || confirmFn?.(`‘${d.name || '이름 없는 덱'}’을 삭제할까? 이 브라우저에서 되돌릴 수 없어.`) !== true) return false;
  storageRef(storage).setItem(KEY,JSON.stringify(readWorkshopDecks(storage).filter(x=>x.id!==id))); return true;
}
function forGame(d) { return {id:d.id,name:d.name,leader:d.leader,cards:d.cards.map(({no,count})=>({no,count})),category:'personal'}; }
export function listPlayablePersonalDecks(db,storage) {
  try { return readWorkshopDecks(storage).filter(d=>d.registered === true && inspectPersonalDeck(db,d).valid).map(forGame); } catch { return []; }
}
export function getPlayablePersonalDeck(db,id,storage) { return personalId(id) ? listPlayablePersonalDecks(db,storage).find(d=>d.id===id) || null : null; }
export function getActivePersonalDeckId(db,storage) {
  try { return readWorkshopDecks(storage).find(d=>d.active === true && d.registered === true && inspectPersonalDeck(db,d).valid)?.id || null; } catch { return null; }
}
export function setActivePersonalDeck(db,id,storage) {
  if (!getPlayablePersonalDeck(db,id,storage)) return false;
  const rows = readWorkshopDecks(storage); rows.forEach(d=>{d.active = d.id === id;});
  storageRef(storage).setItem(KEY,JSON.stringify(rows)); return true;
}

// Dynamic names and card text always go through DOM text/value properties, never HTML.
function el(tag, text, cls) {
  const n = document.createElement(tag); if (text != null) n.textContent = text; if (cls) n.className = cls; return n;
}
function btn(text, fn, cls, label) {
  const b = el('button',text,cls); b.type = 'button'; b.onclick = fn; if (label) b.setAttribute('aria-label',label); return b;
}
function option(value,text) { const o = el('option',text); o.value = value; return o; }
function labelFor(title,input) { const l = el('label',null,'dw-label'); l.append(el('span',title),input); return l; }
function thumb(c) {
  if (!/^img\/(?:t\/)?[A-Za-z0-9_-]+\.webp$/.test(c?.thumb || c?.img || '')) return el('span',null,'dw-placeholder');
  const n = el('img'); n.alt = ''; n.loading = 'lazy'; n.src = c.thumb || c.img; return n;
}
export function mountDeckWorkshop(main,db,{cloneId,onPlay,showCard,storage}={}) {
  const root = el('section',null,'deck-workshop'); main.replaceChildren(root);
  const head = el('header',null,'dw-head'); head.append(el('small','DECK WORKSHOP'),el('h1','내 덱 작업실'),el('p','마음에 드는 덱을 고르고, 카드 몇 장을 내 방식으로 바꿔 봐.'));
  const status = el('p',null,'dw-status'); status.setAttribute('role','status');
  const library = el('div',null,'dw-library'), editor = el('div',null,'dw-editor');
  const entry = el('details',null,'dw-entry'), choices = el('div',null,'dw-choices'); entry.append(el('summary','템플릿 고르기 · 새 덱 만들기'),choices);
  root.append(head,status,library,entry,editor);
  let rows, draft, query = '', type = '', limit = 16, unsaved = false, outgoing='',quantity=1, undo=null, role='', donor='',focusNo='';
  try { rows = readWorkshopDecks(storage); } catch { status.textContent = note; entry.hidden = true; return; }
  const leaders = cardList(db).filter(c=>legalLeader(db,c));
  const leaderPick = el('select'), blank=el('div',null,'dw-blank');blank.hidden=true;
  for (const c of leaders) leaderPick.append(option(c.no,c.name+' · '+colorText(c)+' ('+c.no+')'));
  blank.append(labelFor('빈 덱으로 시작할 리더',leaderPick),btn('리더로 새로 만들기',()=>start({leader:leaderPick.value})));
  let gallery;
  function populate(){if(gallery)return;gallery=renderWorkshopGallery(db,{onCopy:p=>start({preset:p}),onPractice:p=>play(p.id),onBlank:()=>{blank.hidden=false;blank.scrollIntoView?.({block:'center'});leaderPick.focus?.();}});choices.append(gallery,blank);}
  function play(id){if(onPlay)onPlay(id);else globalThis.location.hash='#/play/'+encodeURIComponent(id);}
  entry.ontoggle=()=>{if(entry.open)populate();};
  function persist(register=false) {
    try {
      draft = saveWorkshopDraft(db,draft,register,storage); rows = readWorkshopDecks(storage); unsaved = false;
      status.textContent = register ? `대전용 덱으로 등록했어.${draft.active ? ' 대표 덱으로 선택됐어.' : ''}` : '초안을 이 브라우저에 저장했어.';
      return true;
    } catch { unsaved = true; draft.registered = false; status.textContent = '저장하지 못했어. 브라우저의 저장 공간이나 설정을 확인한 뒤 다시 저장해 줘.'; return false; }
  }
  function start(source) {
    if (unsaved && !persist()) return;
    draft = makeWorkshopDraft(db,source); persist(); openEditor(draft);
  }
  function openEditor(row) {
    draft = structuredClone(row); query=''; type=''; limit=16; outgoing='';quantity=1;undo=null;role='';donor='';focusNo='';entry.open=false;
    renderLibrary(); renderEditor();
  }
  function renderLibrary() {
    library.replaceChildren(); const box = el('details'); box.open = !draft;
    box.append(el('summary',`내 덱 보관함 (${rows.length})`));
    const list = el('div',null,'dw-shelf');
    if (!rows.length) {library.hidden=true;return;}library.hidden=false;
    for (const d of rows) {
      const row = el('div',null,'dw-shelf-row'), avail = d.registered && inspectPersonalDeck(db,d).valid;
      const info = el('div'); info.append(el('strong',d.name || '이름 없는 덱'),el('small',`${db.cards.get(d.leader)?.name || d.leader} · ${total(d)}장 · ${avail ? (d.active ? '대표 덱' : '대전 가능') : '초안'}`));
      const open = btn('편집',()=>{ if (!unsaved || persist()) { openEditor(d); status.textContent='덱을 열었어.'; } },null,`${d.name} 편집`);
      const del = btn('삭제',()=>{
        try { if (!deleteWorkshopDeck(d.id,m=>globalThis.confirm(m),storage)) return; rows=readWorkshopDecks(storage); if (draft?.id===d.id) { draft=null; unsaved=false; editor.replaceChildren(); entry.open=!rows.length; } renderLibrary(); status.textContent='선택한 개인 덱을 삭제했어.'; } catch { status.textContent='삭제하지 못했어. 브라우저 저장 공간을 확인해 줘.'; }
      },'dw-delete',`${d.name} 삭제`);
      row.append(info,open,del); list.append(row);
    }
    box.append(list); library.append(box);
  }
  function renderEditor() {
    editor.replaceChildren(); if (!draft) return;
    const title = el('h2','내 덱 이어서 편집'), ident = el('div',null,'dw-ident'), lbox = el('div',null,'dw-leader');
    const L = db.cards.get(draft.leader), lname=el('div'); lname.append(el('small',`리더 · ${colorText(L)}`),el('strong',L?.name || draft.leader),el('small',draft.leader)); lbox.append(thumb(L),lname);
    const name = el('input'); name.type='text'; name.maxLength=64; name.value=draft.name;
    const swap = el('select'); if (!legalLeader(db,L)) swap.append(option(draft.leader,'사용 불가 · 리더를 바꿔 줘'));
    for (const c of leaders) swap.append(option(c.no,`${c.name} · ${colorText(c)} (${c.no})`)); swap.value=draft.leader;
    swap.onchange=()=>{ draft.leader=swap.value; outgoing='';undo=null;persist(); renderLibrary(); renderEditor(); };
    ident.append(lbox,labelFor('덱 이름',name),labelFor('리더 변경',swap));
    const check = el('div',null,'dw-review'), actions = el('div',null,'dw-actions');
    const coachBox=el('div'), exchange=el('section',null,'dw-exchange');
    const columns = el('div',null,'dw-columns'), catalogue = el('section'), picked = el('section');
    catalogue.append(el('h3','카드 찾기'),el('p','리더 색과 금지 규칙에 맞는 카드만 보여 줘. 다른 템플릿을 고르면 그 덱에서 가져올 수 있는 카드만 남아.'));
    const search = el('input'); search.type='search'; search.placeholder='카드명, 번호, 특징, 효과'; search.value=query;
    const filter = el('select'); filter.append(option('','모든 종류')); for (const [v,s] of Object.entries(TYPES)) filter.append(option(v,s)); filter.value=type;
    const tools=el('div',null,'dw-tools'); tools.append(labelFor('검색',search),labelFor('종류',filter));
    const results = el('div',null,'dw-results dw-grid'); catalogue.append(tools,results);
    columns.append(picked,catalogue); const coachWrap=el('details',null,'dw-coachwrap');coachWrap.append(el('summary','덱 코치 · 강점과 약점 보기'),coachBox);editor.append(title,ident,check,actions,exchange,columns,coachWrap);
    function coach(){coachBox.replaceChildren(renderWorkshopCoach(db,draft,{original:draft.original,intent:draft.intent,focusNo,onIntent:v=>{draft.intent=v;persist(draft.registered);coach();}}));}
    function transaction(out,no,n){const prev=draft.cards.map(x=>({...x})); if(!swapWorkshopCards(db,draft,out,no,n))return; undo=prev;focusNo=no;outgoing='';quantity=1;query='';role='';donor='';persist();renderLibrary();renderEditor();coachBox.scrollIntoView?.({block:'nearest'});status.textContent=unsaved?'교체했지만 저장하지 못했어. 초안 저장을 재시도해 줘.':db.cards.get(out).name+' → '+db.cards.get(no).name+' '+n+'장 교체했어.';editor.scrollIntoView?.({block:'start'});}
    function exchangeInfo(){exchange.replaceChildren();exchange.hidden=!outgoing&&!undo;
      if(outgoing){const c=db.cards.get(outgoing), qty=el('select');for(let i=1;i<=Math.min(4,draft.cards.find(x=>x.no===outgoing)?.count||1);i++)qty.append(option(i,i+'장'));qty.value=quantity;qty.onchange=()=>{quantity=Number(qty.value);pool();};exchange.append(el('h3','어떤 카드로 바꿀까?'),el('strong','뺄 카드: '+(c?.name||outgoing)),labelFor('교체 매수',qty),btn('교체 취소',()=>{outgoing='';quantity=1;renderEditor();}));}
      if(undo)exchange.append(btn('마지막 교체 되돌리기',()=>{draft.cards=undo;undo=null;outgoing='';focusNo='';persist();renderLibrary();renderEditor();}));}
    const roles=el('select');for(const [k,v] of [['','모든 역할'],['early','초반 전개 · 코스트 1~2 캐릭터'],['guard','패 방어 · 카운터 +2000'],['late','후반 전개 · 코스트 7 이상 캐릭터']])roles.append(option(k,v));roles.value=role;
    const sources=el('select');sources.append(option('','전체 카드'));for(const p of db.decks||[])sources.append(option(p.id,p.name+' · '+p.id));sources.value=donor;tools.append(labelFor('역할로 찾기',roles),labelFor('다른 템플릿에서 가져오기',sources));
    roles.onchange=()=>{role=roles.value;limit=16;pool();};sources.onchange=()=>{donor=sources.value;limit=16;pool();};
    name.oninput=()=>{ draft.name=name.value; persist(); renderLibrary(); review(); };
    search.oninput=()=>{query=search.value;limit=16;pool();}; filter.onchange=()=>{type=filter.value;limit=16;pool();};
    function review() {
      const {size,checks,valid}=inspectPersonalDeck(db,draft);
      const top=el('div',null,'dw-review-head'); top.append(el('h3','덱 구성 점검'),el('b',`${size} / 50장`));
      const progress=el('progress'); progress.max=50; progress.value=size; progress.setAttribute('aria-label','메인 덱 매수');
      const ul=el('ul'); for (const [ok,s,why] of checks) ul.append(el('li',ok ? `완료 · ${s}` : `확인 · ${s}: ${why}`,ok?'dw-ok':'dw-warn'));
      const det=el('details',null,'dw-checks');det.append(el('summary','점검 목록 보기'),ul);check.replaceChildren(top,progress,det,el('small',`${db.reg?.name || '현재 시즌'} 기준 · 돈!! 카드 10장은 메인 덱에 포함하지 않아.`));
      const registered=valid && draft.registered && !unsaved;
      const save=btn(registered?'대전 등록 완료':'대전용 덱으로 저장',()=>{persist(true);renderLibrary();review();},'dw-primary'); save.disabled=!valid || registered;
      actions.replaceChildren(save);
      if(valid&&!registered)actions.append(btn('저장하고 AI 연습',()=>{if(persist(true))play(draft.id);},'dw-primary'));
      if (unsaved) actions.append(btn('초안 저장 재시도',()=>{persist();renderLibrary();review();}));
      if (registered) {
        const active=btn(draft.active?'현재 대표 덱':'대표 덱으로 선택',()=>{
          try { if (!setActivePersonalDeck(db,draft.id,storage)) throw Error(); rows=readWorkshopDecks(storage); draft=rows.find(d=>d.id===draft.id); status.textContent='대표 덱으로 선택했어.'; renderLibrary();review(); } catch { status.textContent='대표 덱을 선택하지 못했어.'; }
        }); active.disabled=draft.active; actions.append(active);
        actions.append(btn('이 덱으로 연습',()=>{ if (!getPlayablePersonalDeck(db,draft.id,storage)) {status.textContent='저장한 덱을 다시 확인해 줘.';return;} if(onPlay)onPlay(draft.id);else globalThis.location.hash='#/play/'+encodeURIComponent(draft.id); }));
      } else actions.append(el('small','수정하면 초안으로 자동 저장돼. 점검을 마친 뒤 대전용으로 등록해 줘.'));
    }
    function change(no,delta,key) {
      if (!changeWorkshopCount(db,draft,no,delta)) return;
      undo=null;outgoing='';persist(); renderLibrary(); review(); deckRows(); pool();coach();exchangeInfo();
      [...editor.querySelectorAll('[data-focus]')].find(n=>n.dataset.focus===key && !n.disabled)?.focus({preventScroll:true});
    }
    function cardRow(c,no,count,inPool,canAdd) {
      const row=el('div',null,'dw-card dw-tile'+(count?' has':'')), s=c?.name || '미수록 카드';
      const fig=el('div',null,'dw-fig'); const big=(c?.thumb||c?.img||'').replace('img/t/','img/m/');
      if(/^img\/(?:m\/)?[A-Za-z0-9_-]+\.webp$/.test(big)){const im=el('img');im.alt='';im.loading='lazy';im.src=big;fig.append(im);} else fig.append(el('span',null,'dw-placeholder'));
      if(count)fig.append(el('b',count+'장','dw-qty'));
      if(showCard&&c){fig.onclick=()=>showCard(no);fig.setAttribute('role','button');fig.tabIndex=0;fig.onkeydown=e=>{if(e.key==='Enter')showCard(no);};}
      const info=el('div',null,'dw-card-copy');
      info.append(el('strong',s),el('small',`${TYPES[c?.type] || '미확인'}${c?.cost!=null ? ` · 비용 ${c.cost}` : ''}${c?.power?` · 파워 ${c.power}`:''}`));
      row.append(fig,info);
      const counter=el('div',null,'dw-counter'); const key=`${inPool?'pool':'deck'}:${no}`;
      if (!inPool) { const minus=btn('−',()=>change(no,-1,key+'-'),null,`${s} 한 장 빼기`); minus.dataset.focus=key+'-';counter.append(minus); }
      if(inPool && outgoing){const apply=btn(quantity+'장으로 교체',()=>transaction(outgoing,no,quantity),'dw-primary',s+' '+quantity+'장으로 교체');counter.replaceChildren(apply);row.append(counter);return row;}
      const plus=btn('+',()=>change(no,1,key+'+'),null,`${s} 한 장 추가`); plus.disabled=!canAdd; plus.dataset.focus=key+'+'; counter.append(plus);
      if(!inPool){const pick=btn('교체',()=>{outgoing=no;quantity=1;query='';search.value='';role='';roles.value='';type='';filter.value='';limit=16;columns.replaceChildren(catalogue,picked);exchangeInfo();pool();exchange.scrollIntoView?.({block:'start'});search.focus({preventScroll:true});},'dw-swap',s+' 교체');counter.append(pick);}
      row.append(counter); return row;
    }
    function pool() {
      let trial=draft;if(outgoing){trial={...draft,cards:draft.cards.map(x=>({...x}))};for(let i=0;i<quantity;i++)changeWorkshopCount(db,trial,outgoing,-1);}
      const donorSet=donor?new Set((db.decks.find(p=>p.id===donor)?.cards||[]).map(x=>base(db.cards.get(x.no))||x.no)):null;
      const preCounts=countsOf(db,trial);let matches=findWorkshopCards(db,trial,{query,type}).filter(c=>(!donorSet||donorSet.has(base(c)))&&(!role||(role==='guard'?c.counter===2000:c.type==='character'&&(role==='early'?c.cost<=2:c.cost>=7)))&&(!outgoing||(c.no!==outgoing&&(preCounts.get(base(c))||0)+quantity<=4)));
      if(outgoing){const existing=countsOf(db,draft);matches.sort((a,b)=>Number(existing.has(base(b)))-Number(existing.has(base(a))));}
      const counts=countsOf(db,draft), full=total(draft)>=50;
      const info=el('small',`검색 결과 ${matches.length}종 · ${Math.min(limit,matches.length)}종 표시`); results.replaceChildren(info);
      if (!matches.length) results.append(el('p','조건에 맞는 카드가 없어. 검색어나 종류를 바꿔 봐.'));
      for (const c of matches.slice(0,limit)) { const n=counts.get(base(c)) || 0; results.append(cardRow(c,c.no,n,true,!full && n<4)); }
      if (matches.length>limit) results.append(btn('카드 더 보기',()=>{limit+=16;pool();}));
    }
    function deckRows() {
      const allowed=new Set(findWorkshopCards(db,draft).map(c=>base(c))), counts=countsOf(db,draft), size=total(draft);
      picked.replaceChildren(el('h3',`담은 카드 · ${size}장`)); const pg=el('div',null,'dw-grid dw-picked');
      if(size===50)picked.append(el('p','50장이 모두 찼어. 바꾸고 싶은 카드의 ‘교체’를 눌러 봐.'));
      if (!size) picked.append(el('p','아직 담은 카드가 없어. 오른쪽에서 카드를 골라 + 를 눌러 줘.','dw-empty'));
      for (const x of draft.cards) { const c=db.cards.get(x.no); pg.append(cardRow(c,x.no,x.count,false,size<50 && allowed.has(base(c)) && counts.get(base(c))<4)); }
      if(size)picked.append(pg);
    }
    if(outgoing){columns.replaceChildren(catalogue,picked);}exchangeInfo();coach();review(); deckRows(); pool();
  }
  if (cloneId) {
    const src = (db.decks || []).find(d=>d.id===cloneId);
    if (src) { start({preset:src}); if (!unsaved && globalThis.location?.hash.startsWith('#/workshop/')) globalThis.history?.replaceState(null,'','#/workshop'); }
    else {status.textContent='복사할 기본 덱을 찾지 못했어.';renderLibrary();entry.open=true;}
  } else if (rows.length) openEditor(rows[0]); else { entry.open=true; populate();renderLibrary(); }
}
