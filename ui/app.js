import {mountIntroFilm} from './intro-film.js?v=202612031416';
import {mountStart} from './start/engine.js?v=12';
import {chapters as startChapters} from './start/chapters.js?v=17';
import {mountFirstHand} from './first-hand.js';
import {turnDonTray} from './turn-don-tray.js?v=202612121200';
import {wireKitPicker} from './kit-picker.js?v=202612020300';
import {openPracticePicker} from './practice-picker.js?v=202612020300';
import {mountDirectory} from './room-directory.js?v=202612100500';
import {mountDeckWorkshop, listPlayablePersonalDecks, getPlayablePersonalDeck, getActivePersonalDeckId, readWorkshopDecks, makeWorkshopDraft, saveWorkshopDraft, setActivePersonalDeck, deleteWorkshopDeck} from './deck-workshop.js?v=202612111200';
import {readTableKit, resolvePublicKit} from './table-cosmetics.js?v=202612020300';
import {peerEvents} from '../engine/peer-view.js?v=202612020300';
// 앱: 라우터 + 카드 사전 + 덱 + 연습 대전 + 효과 시연 + 튜토리얼 + 온라인 대전
import * as E from '../engine/core.js?v=202612121600';
import { practiceStep } from '../engine/practice-ai.js?v=202612020300';
import { newOpening, applyOpening, openingView, HANDS } from '../engine/opening.js?v=202612020300';
import { drawOpening } from './opening.js?v=202612111300';
import { explainCard } from '../engine/explain.js?v=202612020300';
import { validateDeck } from '../engine/rules.js?v=202612020300';
import { Board, LocalMatch, imgSrc, imgBig } from './board.js?v=202612121400';
import { wireOnlyEnd } from './only-end.js?v=202612020300';
import { startSparring } from './sparring.js?v=202612091900';
import { orderLesson } from './order-lesson.js?v=202612020300';
import { lessonVoice } from './lesson-voice.js?v=202612020300';
import { cardCaution } from './rule-cautions.js?v=202612020300';
import { easySentence, glossify, tipsFor } from './easy.js?v=202612020300';
import { detailHtml } from './easy-detail.js?v=202612121500';
import { mountPrimer } from './primer.js?v=202612020300';
import { mountMotionPrimer } from './primer-motion.js?v=202612020300';
import { mountHotseat } from './hotseat.js?v=202612091900';
import { journeySteps, recordGame, readProgress } from './progress.js?v=202612111000';

const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const leaderLabels = nos => (nos || []).map(no=>{const c=db.cards.get(no); return c ? `${c.name} (${c.no})` : '리더';});
const COLOR_KO = { red: '적', green: '녹', blue: '청', purple: '자', black: '흑', yellow: '황' };
const TYPE_KO = { leader: '리더', character: '캐릭터', event: '이벤트', stage: '스테이지' };
const dots = cs => cs.map(c => `<span class="dot c-${c}"></span>`).join('');
const getJSON = async (u, d) => { try { const r = await fetch(u, { cache: 'no-cache' }); if (!r.ok) throw 0; return await r.json(); } catch { return d; } };

const db = { cards: new Map(), effects: {}, decks: [], glossary: {}, reg: {}, lessons: [] };
let current = null; // 현재 화면 정리 함수

async function boot() {
  wireKitPicker();
  const [cards, effects, decks, glossary, reg, lessons] = await Promise.all([
    getJSON('data/cards.json?v=202612020300', []), getJSON('data/effects.json?v=202612121600', {}), getJSON('data/decks.json?v=202612020300', []), getJSON('data/glossary.json?v=202612020300', {}), getJSON('data/regulation.json?v=202612020300', {}), getJSON('data/lessons.json?v=202612111010', []),
  ]);
  const ord = c => { const m = c.no.match(/^([A-Z]+)(\d+)-(\d+)/); if (!m) return [9, 0, 0]; const t = { OP: 0, EB: 1, ST: 2, PRB: 3, P: 4 }[m[1]] ?? 5; return [t, -(+m[2]), +m[3]]; };
  cards.sort((a, b) => { const x = ord(a), y = ord(b); return x[0] - y[0] || x[1] - y[1] || x[2] - y[2] || a.no.localeCompare(b.no); });
  db.list = cards; db.cards = new Map(cards.map(c => [c.no, c])); db.effects = effects; db.decks = decks; db.glossary = glossary; db.reg = reg; db.lessons = lessons;
  db.bases = cards.filter(c => !c.parallel);
  const sz0 = localStorage.getItem('cardsize') === 's' ? 's' : 'm'; if (sz0 !== 'm') document.body.classList.add('sz-' + sz0);
  // 용어/배지 툴팁: data-tip 속성에 마우스를 올리거나 탭하면 설명
  const tip = document.createElement('div'); tip.className = 'tipbox'; tip.style.display = 'none'; document.body.appendChild(tip);
  const showTip = (n, x, y) => { tip.textContent = n.dataset.tip; tip.style.display = ''; tip.style.left = Math.min(window.innerWidth - 300, x + 12) + 'px'; tip.style.top = (y + 16) + 'px'; };
  document.addEventListener('mouseover', e => { const n = e.target.closest('[data-tip]'); if (n && n.dataset.tip) showTip(n, e.clientX, e.clientY); else tip.style.display = 'none'; });
  document.addEventListener('touchstart', e => { const n = e.target.closest('[data-tip]'); if (n && n.dataset.tip) { const t = e.touches[0]; showTip(n, t.clientX, t.clientY); setTimeout(() => tip.style.display = 'none', 2500); } }, { passive: true });
  window.addEventListener('hashchange', route);
  route();
}

function setNav(key) { document.body.dataset.section=key; document.querySelectorAll('.top nav a').forEach(a=>{const navKey=({decks:'workshop',lesson:'learn',primer:'learn',play:'home',sparring:'learn',online:'home',hotseat:'home'})[key]||key;const here=a.dataset.k===navKey;a.classList.toggle('on',here);if(here)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');}); }
function route() {
  if (current && current.cleanup) current.cleanup(); current = null;
  document.querySelectorAll('.coach,.menu,.modal-bg,.flyer,.float,svg.arrow').forEach(n => n.remove());
  const h = location.hash.slice(2) || 'home';
  const [page, ...rest] = h.split('/');
  const arg = decodeURIComponent(rest.join('/'));
  const main = $('main');main.onclick=null;
  window.scrollTo(0, 0);
  ({ start: (main,arg)=>{setNav('learn');current=mountStart(main,startChapters,{chapter:arg?+arg:0});}, 'intro': main=>{setNav('learn');current=mountIntroFilm(main);}, 'first-hand': main=>{setNav('learn');current={cleanup:mountFirstHand(main,db)};}, sparring: main=>{setNav('sparring');current=startSparring(main,db,{showCard});}, primer: (main,arg)=>{setNav('primer');current=arg==='quiz'?mountPrimer(main,db):mountMotionPrimer(main,db);}, hotseat: main=>{setNav('hotseat');current=mountHotseat(main,db,{deckOptions,getDeck,defaultDeckId,showCard});}, practice: pagePractice, home: pageHome, table:pagePublicTable, cards: pageCards, workshop: pageWorkshop, decks:pageWorkshop, presets:pageDecks, deck: pageDeck, play: pagePlay, learn: pageLearn, lesson: pageLesson, online: pageArena, room:pageOnline, ranking:pageRanking, rules: pageRules }[page] || pageHome)(main, arg);
}

// ---------------- 홈 ----------------
let selectedRoom=null;
function pageHome(main){
  setNav('home');let done={};try{done=JSON.parse(localStorage.getItem('lessonsDone')||'{}')||{};}catch{}const next=db.lessons.find(l=>!done[l.id]);
  current=mountDirectory(main,{lessonLink:!db.lessons.some(l=>done[l.id])?'#/start':next?'#/lesson/'+encodeURIComponent(next.id):'#/learn',lessonText:next?(db.lessons.some(l=>done[l.id])?'레슨 이어 하기':'처음 보는 규칙 가이드'):'전체 레슨 복습',onRoom:r=>{selectedRoom=r;}});
  // 배우기 로드맵의 다음 단계를 로비 맨 위에 보여 준다.
  const J=journeySteps(db), lobby=main.querySelector('.port-lobby');
  if(lobby){const s=J.next;const bar=document.createElement('section');bar.className='journey-bar';
    bar.innerHTML=s?`<div class="jb-copy"><small>${s.no===1?'처음이야?':'다음 단계 '+s.no+'/6'}</small><b>${esc(s.title)}</b><span>${esc(s.sub)}</span></div><div class="jb-steps" aria-hidden="true">${J.steps.map(x=>`<i class="${x.done?'done':x.current?'now':''}"></i>`).join('')}</div><a class="jb-go" href="${s.href}">${esc(s.cta)} →</a><a class="jb-all" href="#/learn">전체 로드맵</a>`:`<div class="jb-copy"><small>로드맵 완주</small><b>이제 사람과 겨루자</b><span>친구 초대나 같은 기기 2인 대결로 실력을 확인해 봐.</span></div><a class="jb-go" href="#/hotseat">대결하기 →</a><a class="jb-all" href="#/learn">전체 로드맵</a>`;
    lobby.prepend(bar);}
}
function pagePractice(main,arg){
  const preset={coach:['coach','basic'],basic:['plain','basic'],tactical:['plain','tactical']}[arg]||['coach','basic'];
  localStorage.setItem('practice-level',preset[1]);
  pagePlay(main,'',preset[0],true);
}
function matchOptions(){return {casualDecks:[...db.decks.filter(d=>deckLegal(d)&&!validateDeck(db,db.reg,d))].sort((a,b)=>(b.id==='starter-st21')-(a.id==='starter-st21')),personalDecks:listPlayablePersonalDecks(db),activeDeckId:getActivePersonalDeckId(db),openOpening:(mount,msg,send)=>drawOpening(mount,{...msg.view,leaders:leaderLabels(msg.leaders)},msg.you,send),createBoard:(mount,msg,send)=>new Board(mount,db,{me:msg.you,kits:msg.kits,mode:'online',coach:false,assist:false,onCardInfo:no=>showCard(no,{rawOnly:true}),send})};}
function pagePublicTable(main,arg){setNav('online');let closed=false,view;main.innerHTML='<div class="pub-mount">방 화면 준비 중…</div>';const root=main.firstElementChild;current={cleanup(){closed=true;view?.destroy();}};import('./public-table.js?v=202612110200').then(({mountPublicTable})=>{if(closed)return;const opts=matchOptions();view=mountPublicTable(root,{...opts,intent:arg==='new'?'create':'join',code:arg==='new'?'':arg,roomTitle:arg===selectedRoom?.code?selectedRoom.title:'',decks:(()=>{const M=window.__mydecks;const mine=M?M.playable().map(e=>{const d=getDeck(e.id);return d?{...d,id:e.id,name:e.name}:null;}).filter(Boolean):[];return mine.length?mine:[...opts.personalDecks,...opts.casualDecks];})(),activeDeckId:window.__mydecks?.main?.()||opts.activeDeckId||defaultDeckId(),chooser:{info:id=>{const d=getDeck(id),c=d&&db.cards.get(d.leader);return c?{img:imgBig(c),no:c.no}:null;},pick:(selId,cb)=>{const M=window.__mydecks;if(!M)return;const reopen=()=>openPracticePicker(main,{side:0,simple:true,title:'내 덱 선택',mainId:M.main(),selected:selId,entries:M.playable(),onPick:cb,onAdd:()=>M.openAdd(()=>reopen())});reopen();}},onExit:()=>{location.hash='#/home';}});}).catch(()=>{if(!closed)root.innerHTML='<p>방 화면을 불러올 수 없어.</p><a href="#/home">로비로 돌아가기</a>';});}

// ---------------- 카드 사전 ----------------
const cardState = { q: '', color: '', type: '', cost: '', set: '', page: 0, auto: '', base: '1' };
function pageCards(main, arg) {
  setNav('cards');
  const sets = [...new Set(db.list.map(c => c.set))];
  main.innerHTML = `<header class="catalog-head"><small>CARD INDEX</small><h1>카드 사전</h1><p>이름이나 번호로 카드를 찾아, 언제 쓸지 확인해 봐.</p></header>
    <div class="filters">
      <input id="q" placeholder="이름, 번호, 특징, 효과 문장 검색" style="flex:1 1 260px" value="${esc(cardState.q)}">
      <select id="color"><option value="">모든 색</option>${Object.entries(COLOR_KO).map(([k, v]) => `<option value="${k}">${v}색</option>`).join('')}</select>
      <select id="type"><option value="">모든 종류</option>${Object.entries(TYPE_KO).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select>
      <select id="cost"><option value="">코스트</option>${[...Array(11).keys()].map(i => `<option>${i}</option>`).join('')}</select>
      <select id="set" style="max-width:240px"><option value="">모든 상품</option>${sets.map(s => `<option>${esc(s)}</option>`).join('')}</select>
      <select id="auto"><option value="">효과 해석 전체</option><option value="full">문장 해석 완료</option><option value="part">미지원 부분 있음</option></select>
      <select id="base"><option value="1">기본 카드만</option><option value="">패러렐 포함</option></select>
    </div>
    <small class="index-note">문장 해석 표시는 실제 대전 판정의 정확성을 보증하지 않아.</small><div class="mut" id="cnt"></div><div class="grid" id="grid" style="margin-top:10px"></div><div class="pager" id="pager"></div>`;
  for (const k of ['color', 'type', 'cost', 'set', 'auto', 'base']) { $('#' + k).value = cardState[k]; $('#' + k).onchange = e => { cardState[k] = e.target.value; cardState.page = 0; draw(); }; }
  let t; $('#q').oninput = e => { clearTimeout(t); t = setTimeout(() => { cardState.q = e.target.value.trim(); cardState.page = 0; draw(); }, 200); };
  function draw() {
    const q = cardState.q.toLowerCase();
    const list = db.list.filter(c => {
      if (cardState.base && c.parallel) return false;
      if (cardState.color && !c.colors.includes(cardState.color)) return false;
      if (cardState.type && c.type !== cardState.type) return false;
      if (cardState.cost !== '' && String(c.cost) !== cardState.cost) return false;
      if (cardState.set && c.set !== cardState.set) return false;
      if (cardState.auto) { const cov = E.effectsOf(db, c.no).coverage ?? 0; if (cardState.auto === 'full' ? cov < 0.999 : cov >= 0.999) return false; }
      if (q && !(c.name.toLowerCase().includes(q) || c.no.toLowerCase().includes(q) || c.traits.join(' ').includes(q) || c.text.includes(q) || (c.trigger || '').includes(q))) return false;
      return true;
    });
    const per = 60, pages = Math.ceil(list.length / per);
    $('#cnt').textContent = `${list.length.toLocaleString()}장`;
    $('#grid').innerHTML = list.slice(cardState.page * per, (cardState.page + 1) * per).map(c => {
      const cov = E.effectsOf(db, c.no).coverage ?? 0;
      return `<button type="button" class="cthumb" data-no="${c.no}"><img alt="" loading="lazy" src="${imgSrc(c)}" data-src2="${c.src}"><div class="cov" style="color:${cov >= .999 ? 'var(--good)' : 'var(--acc)'}">${cov >= .999 ? '문장 해석됨' : '일부 미해석'}</div><div class="lab">${dots(c.colors)}${esc(c.name)}<br><span class="mut">${c.no}</span></div></button>`;
    }).join('');
    $('#grid').querySelectorAll('img[data-src2]').forEach(im => im.onerror = () => { im.onerror = null; im.src = im.dataset.src2; });
    $('#pager').innerHTML = pages > 1 ? `<button ${cardState.page ? '' : 'disabled'} id="pv">이전</button><span class="mut" style="align-self:center">${cardState.page + 1} / ${pages}</span><button ${cardState.page < pages - 1 ? '' : 'disabled'} id="nx">다음</button>` : '';
    if ($('#pv')) $('#pv').onclick = () => { cardState.page--; draw(); window.scrollTo(0, 0); };
    if ($('#nx')) $('#nx').onclick = () => { cardState.page++; draw(); window.scrollTo(0, 0); };
  }
  $('#grid').onclick = e => { const n = e.target.closest('[data-no]'); if (n) showCard(n.dataset.no); };
  draw();
  if (arg) showCard(arg);
}

function highlightText(t) {
  return esc(t).replace(/【[^】]+】/g, m => `<span class="kwh">${m}</span>`).replace(/《[^》]+》/g, m => `<b style="color:#9fd3ff">${m}</b>`).replace(/「[^」]+」/g, m => `<b style="color:#ffd59f">${m}</b>`);
}
const GLOSS_KEYS = ['두웅!!', '레스트', '액티브', '카운터', '트리거', '블로커', '속공', '더블 어택', '배니시', 'KO', '라이프', '리더', '스테이지', '특징', '등장 시', '기동: 메인', '어택 시', '턴 1회', 'KO 시', '블록 시', '트래시', '패', '코스트', '파워'];
export function showCard(no, {rawOnly=false}={}) {
  const c = db.cards.get(no); if (!c) return;
  let ex; try { ex = explainCard(no, { [no]: E.effectsOf(db,no) }, db.list); } catch (e) { ex = { keywords: [], abilities: [], unparsed: [] }; }
  const txt = c.text + (c.trigger ? '\n' + c.trigger : '');
  const gl = GLOSS_KEYS.filter(k => txt.includes(k) || (k === '두웅!!' && /두웅/.test(txt))).filter(k => db.glossary[k]);
  const decks = db.decks.filter(d => d.leader === c.base || d.cards.some(x => x.no === c.base)).slice(0, 8);
  const banned = db.reg.banned?.includes(c.base);
  const bg = document.createElement('div'); bg.className = 'modal-bg';
  bg.innerHTML = `<div class="modal"><button class="x ghost">닫기</button>
    <div class="detail"><div><img class="big" src="${imgBig(c)}" data-src2="${c.src}"><div style="margin-top:10px;display:flex;gap:6px;flex-wrap:wrap"><button class="pri demo">효과 시연 보기</button></div></div>
    <div><h1 style="margin-bottom:4px">${esc(c.name)} ${banned ? '<span class="badge no">한국 금지 카드</span>' : ''}</h1><div class="mut">${c.no} · ${esc(c.set)}</div>
      <div class="kv"><div>종류</div><div>${TYPE_KO[c.type]} ${dots(c.colors)}</div>${c.type === 'leader' ? `<div>라이프</div><div>${c.life}</div>` : `<div>코스트</div><div>${c.cost ?? '-'}</div>`}<div>파워</div><div>${c.power ?? '-'}</div><div>카운터</div><div>${c.counter ? '+' + c.counter : '없음'}</div><div>특징</div><div>${c.traits.map(t => `<span class="chip">${esc(t)}</span>`).join('')}</div><div>속성</div><div>${esc(c.attr.join(', ') || '-')}</div></div>
      ${cardCaution(c.base)?`<aside class="verified-caution"><b>연습판에서 주의</b><p>${esc(cardCaution(c.base))}</p></aside>`:''}
      <details class="card-original" ${rawOnly?'open':''}><summary>카드 원문 보기</summary><div class="orig">${txt.trim() ? highlightText(txt) : '<span class="mut">효과 없음 (바닐라 카드)</span>'}</div></details>
      ${ex.keywords?.length ? `<h2>키워드</h2>${ex.keywords.map(k => `<div class="ab"><b class="kwh">【${esc(String(k.name).replace(/[【】\[\]]/g, ''))}】</b> ${esc(k.text)}</div>`).join('')}` : ''}
      ${ex.abilities?.length ? `<h2>쉽게 풀어보기</h2>${ex.abilities.map((a, k) => `<div class="ab"><div class="sent">${glossify(easySentence(a.sentence), db.glossary)}</div>${detailHtml(E.effectsOf(db, no).abilities[k], db.cards.get(no))}${a.steps.map(s => `<div class="step"><div class="l">${esc(s.label)}</div><div>${glossify(easySentence(s.text), db.glossary)}</div></div>`).join('')}${a.manual ? '<div class="warn">이 부분은 자동 판정을 지원하지 않아 대전에서 적용되지 않을 수 있어요</div>' : ''}</div>`).join('')}` : ''}
      ${(() => { if(rawOnly)return ''; const e2 = E.effectsOf(db, no); const tips = [...new Set(e2.abilities.flatMap(a => tipsFor(a, [])).concat(tipsFor(null, e2.keywords || [])))]; return tips.length ? `<h2>왜 중요해요?</h2>${tips.map(t => `<div class="step"><div class="l">팁</div><div>${esc(t)}</div></div>`).join('')}` : ''; })()}
      ${ex.unparsed?.length ? `<div class="warn">자동 해석 안 된 문장: ${ex.unparsed.map(esc).join(' / ')}</div>` : ''}
      ${gl.length ? `<h2>나오는 용어</h2>${gl.map(k => `<div class="step"><div class="l">${esc(k)}</div><div>${esc(db.glossary[k])}</div></div>`).join('')}` : ''}
      ${decks.length ? `<h2>이 카드가 들어간 덱</h2>${decks.map(d => `<a class="chip" href="#/deck/${encodeURIComponent(d.id)}">${esc(d.name)}</a>`).join('')}` : ''}
    </div></div></div>`;
  bg.querySelector('img[data-src2]').onerror = function () { this.onerror = null; this.src = this.dataset.src2; };
  bg.onclick = e => { if (e.target === bg || e.target.closest('.x')) bg.remove(); if (e.target.closest('a')) bg.remove(); };
  if(rawOnly){bg.querySelector('.demo').hidden=true;}
  bg.querySelector('.demo').onclick = () => { bg.remove(); runDemo(no); };
  document.body.appendChild(bg);
}

// ---------------- 효과 시연 ----------------
function vanilla(costs, colorPref) {
  const out = [];
  for (const k of costs) {
    const c = db.bases.find(x => x.type === 'character' && !x.text && x.cost === k && (!colorPref || x.colors.includes(colorPref))) || db.bases.find(x => x.type === 'character' && !x.text && x.cost === k) || db.bases.find(x => x.type === 'character' && x.cost === k);
    if (c) out.push(c.no);
  }
  return out;
}
function sameTrait(c, n, type = 'character', exclude) {
  const tr = c.traits[0];
  const pool = db.bases.filter(x => x.type === type && x.no !== exclude && x.traits.includes(tr) && x.colors.some(k => c.colors.includes(k)));
  const out = []; for (let i = 0; i < n && pool.length; i++) out.push(pool[i % pool.length].no); return out;
}
function leaderFor(c) {
  if (c.type === 'leader') return c.no;
  const L = db.bases.filter(x => x.type === 'leader' && c.colors.some(k => x.colors.includes(k)));
  return (L.find(x => x.traits.some(t => c.traits.includes(t))) || L[0] || db.bases.find(x => x.type === 'leader')).no;
}
export function buildDemo(no) {
  const c = db.cards.get(no); const eff = E.effectsOf(db, no);
  const timings = eff.abilities.map(a => a.timing);
  const has = t => timings.includes(t);
  const ab = i => eff.abilities[i];
  const color = c.colors[0];
  const myChars = sameTrait(c, 2, 'character', c.base).map(n => ({ no: n }));
  const deck = [...sameTrait(c, 10, 'character', c.base), ...vanilla([1, 2, 3, 4, 5], color)];
  while (deck.length < 20) deck.push(...vanilla([2, 3, 4], color));
  const oppChars = vanilla([2, 4, 6], null).map((n, k) => ({ no: n, rested: k !== 1 }));
  const me = { leader: leaderFor(c), chars: myChars, hand: vanilla([2, 4], color), deck, life: 4, trash: sameTrait(c, 3, 'character', c.base), donActive: 6, donRested: 0, donDeck: 4 };
  const op = { leader: db.bases.find(x => x.type === 'leader' && !x.colors.includes(color))?.no || 'ST01-001', chars: oppChars, hand: vanilla([1, 2, 3, 4], null), life: 4, donActive: 4, donDeck: 6 };
  const script = []; let active = 0; let note = '';
  const idx = t => timings.indexOf(t);
  if (c.type === 'leader') {
    me.leader = c.no;
    if (has('activateMain')) { me.leaderDon = ab(idx('activateMain')).donReq || 0; script.push({ p: 0, a: 'activate', i: idx('activateMain'), who: 'leader' }); note = '리더의 기동 효과를 발동해요'; }
    else if (has('whenAttacking')) { me.leaderDon = ab(idx('whenAttacking')).donReq || 0; script.push({ p: 0, a: 'attackLeader', who: 'leader' }); note = '리더로 어택하면 효과가 발동해요'; }
    else if (has('onOppAttack') || has('static')) { active = 1; op.leaderDon = 2; script.push({ p: 1, a: 'oppAttackLeader' }); note = '상대 턴에 상대가 어택해 올 때를 보여줘요'; }
    else if (has('endOfYourTurn')) { script.push({ p: 0, a: 'endTurn' }); note = '내 턴이 끝날 때 효과가 발동해요'; }
    else { script.push({ p: 0, a: 'attackLeader', who: 'leader' }); }
  } else if (c.type === 'event') {
    if (has('counter') && !has('main')) { active = 1; op.leaderDon = 2; me.hand.unshift(c.no); script.push({ p: 1, a: 'oppAttackLeader' }, { p: 0, a: 'counterWith', no: c.no }); note = '상대 어택을 막기 위해 카운터 이벤트를 써요'; }
    else { me.hand.unshift(c.no); script.push({ p: 0, a: 'play', no: c.no }); note = '이벤트를 패에서 사용해요'; }
  } else if (has('trigger') && !has('onPlay') && !has('activateMain')) {
    active = 1; op.leaderDon = 2; me.life = [...Array(3).fill(vanilla([2], color)[0]), c.no];
    script.push({ p: 1, a: 'oppAttackLeader' }); note = '대미지를 받아 라이프에서 이 카드가 나오면 【트리거】를 발동할 수 있어요';
  } else if (has('onPlay') || c.type === 'stage') {
    me.hand.unshift(c.no); script.push({ p: 0, a: 'play', no: c.no }); note = '패에서 내면(등장) 효과가 발동해요';
    if (has('activateMain')) script.push({ p: 0, a: 'activate', i: idx('activateMain'), who: c.no });
  } else if (has('activateMain')) {
    me.chars.unshift({ no: c.no, don: ab(idx('activateMain')).donReq || 0 }); script.push({ p: 0, a: 'activate', i: idx('activateMain'), who: c.no }); note = '필드에 있는 이 카드의 기동 효과를 직접 발동해요';
  } else if (has('whenAttacking')) {
    me.chars.unshift({ no: c.no, don: ab(idx('whenAttacking')).donReq || 0 }); script.push({ p: 0, a: 'attackLeader', who: c.no }); note = '이 캐릭터로 어택하면 효과가 발동해요';
  } else if (has('onRested') || has('onDamageDealt')) {
    me.chars.unshift({ no: c.no }); script.push({ p: 0, a: 'attackLeader', who: c.no }); note = has('onRested') ? '이 캐릭터가 레스트되면(어택하면) 효과가 발동해요' : '이 캐릭터의 어택으로 상대 라이프에 대미지를 주면 효과가 발동해요';
  } else if (has('onBattleKO')) {
    me.chars.unshift({ no: c.no, don: 2 }); script.push({ p: 0, a: 'attackChar', who: c.no }); note = '이 캐릭터가 배틀로 상대 캐릭터를 KO 시키면 효과가 발동해요';
  } else if (has('onKO') || has('onKOByOppEffect')) {
    me.chars.unshift({ no: c.no, rested: true }); active = 1; op.leaderDon = 3; script.push({ p: 1, a: 'oppAttackChar', no: c.no }); note = '상대가 이 캐릭터를 KO 시키면 효과가 발동해요';
  } else if (has('onBlock') || (eff.keywords || []).includes('blocker')) {
    me.chars.unshift({ no: c.no }); active = 1; op.leaderDon = 2; script.push({ p: 1, a: 'oppAttackLeader' }, { p: 0, a: 'blockWith', no: c.no }); note = '상대 어택을 이 캐릭터로 막아요 (블로커)';
  } else if (has('onOppAttack')) {
    me.chars.unshift({ no: c.no }); active = 1; op.leaderDon = 2; script.push({ p: 1, a: 'oppAttackLeader' }); note = '상대가 어택할 때 효과가 발동해요';
  } else if (has('endOfYourTurn')) {
    me.chars.unshift({ no: c.no }); script.push({ p: 0, a: 'endTurn' }); note = '내 턴이 끝날 때 효과가 발동해요';
  } else if ((eff.keywords || []).includes('rush')) {
    me.hand.unshift(c.no); script.push({ p: 0, a: 'play', no: c.no }, { p: 0, a: 'attackLeader', who: c.no }); note = '【속공】이라 나온 턴에 바로 어택할 수 있어요';
  } else {
    me.hand.unshift(c.no); script.push({ p: 0, a: 'play', no: c.no }); note = c.text ? '필드에 있는 동안 계속 적용되는 효과예요. 파워/키워드 표시를 확인해 보세요' : '효과 없는 카드예요. 파워와 코스트로 싸워요';
  }
  const G = E.createScenario({ players: [me, op], active, turn: active ? 4 : 3, ai: [false, false], sandbox: false }, db);
  // 리더 두웅!! 반영
  if (me.leaderDon) G.cards[G.players[0].leader].don = me.leaderDon;
  if (op.leaderDon) G.cards[G.players[1].leader].don = op.leaderDon;
  return { G, script, note };
}
async function runDemo(no) {
  const c = db.cards.get(no);
  const bg = document.createElement('div'); bg.className = 'modal-bg';
  bg.innerHTML = `<div class="modal" style="max-width:1400px"><button class="x ghost">닫기</button><h2 style="margin-top:0">효과 시연: ${esc(c.name)} <span class="mut" style="font-size:13px">${c.no}</span></h2><div class="mut nt"></div><div class="bd" style="margin-top:10px"></div><div style="margin-top:10px;display:flex;gap:8px"><button class="pri again">다시 보기</button><button class="info">카드 설명</button></div></div>`;
  document.body.appendChild(bg);
  let stop = false; let board;
  const close = () => { stop = true; board && board.destroy(); bg.remove(); };
  bg.onclick = e => { if (e.target === bg || e.target.closest('.x')) close(); };
  bg.querySelector('.info').onclick = () => { close(); showCard(no); };
  const play = async () => {
    stop = false;
    const { G, script, note } = buildDemo(no);
    bg.querySelector('.nt').textContent = note;
    board && board.destroy();
    board = new Board(bg.querySelector('.bd'), db, { me: 0, mode:'demo', onCardInfo: n => { close(); showCard(n); }, send: async () => { } });
    board.o.slow = true;
    await board.update(G, []);
    const step = async (p, a) => { if (stop) return; try { E.apply(G, db, p, a); } catch (e) { board.toast(e.message); } const ev = G.events; G.events = []; await board.update(G, ev); };
    const settle = async () => { // 남은 선택은 AI 판단으로 자동 진행
      for (let k = 0; k < 30 && G.pending && !stop; k++) { const p = G.pending.p; const a = E.aiRespond(G, db, p); if (!a) break; await new Promise(r => setTimeout(r, 500)); await step(p, a); }
    };
    const uidOf = (no2, p = 0) => { if (no2 === 'leader') return G.players[p].leader; return Object.values(G.cards).find(x => x.owner === p && x.no === no2 && x.zone !== 'deck' && x.zone !== 'life')?.uid; };
    for (const s of script) {
      if (stop) return;
      await new Promise(r => setTimeout(r, 700));
      if (s.a === 'play') await step(0, { type: 'play', uid: uidOf(s.no) });
      else if (s.a === 'activate') await step(0, { type: 'activate', uid: uidOf(s.who), i: s.i });
      else if (s.a === 'attackLeader') await step(0, { type: 'attack', uid: uidOf(s.who), target: G.players[1].leader });
      else if (s.a === 'endTurn') await step(0, { type: 'endTurn' });
      else if (s.a === 'attackChar') { const t = G.players[1].chars.find(u => G.cards[u].rested); if (t) await step(0, { type: 'attack', uid: uidOf(s.who), target: t }); }
      else if (s.a === 'oppAttackLeader') { await step(1, { type: 'attack', uid: G.players[1].leader, target: G.players[0].leader }); }
      else if (s.a === 'oppAttackChar') await step(1, { type: 'attack', uid: G.players[1].leader, target: uidOf(s.no) });
      else if (s.a === 'counterWith') { if (G.pending?.type === 'block') await step(0, { type: 'block', uid: null }); if (G.pending?.type === 'counter') await step(0, { type: 'counter', uid: uidOf(s.no) }); }
      else if (s.a === 'blockWith') { if (G.pending?.type === 'block') await step(0, { type: 'block', uid: uidOf(s.no) }); }
      await settle();
    }
    await settle();
  };
  bg.querySelector('.again').onclick = play;
  play();
}

// ---------------- 덱 ----------------
const deckState = { cat: '' };
function deckLegal(d) { return d.krLegal !== false; }
function pageDecks(main) {
  setNav('decks');
  const cats = { recommended: '공식 추천', tournament: '대회 입상', starter: '스타트 덱' };
  main.innerHTML = `<header class="catalog-head"><small>DECK REGISTER</small><h1>덱 목록</h1><p>좋아하는 리더를 골라 덱 구성과 플레이 순서를 살펴봐.</p></header><div class="filters">${['', ...Object.keys(cats)].map(k => `<button class="${deckState.cat === k ? 'pri' : ''}" data-c="${k}">${k ? cats[k] : '전체'}</button>`).join('')}<label class="mut"><input type="checkbox" id="lg" ${deckState.legal ? 'checked' : ''}> 한글판으로 짤 수 있는 덱만</label></div><div class="tiles" id="dl"></div>`;
  main.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { deckState.cat = b.dataset.c; pageDecks(main); });
  $('#lg').onchange = e => { deckState.legal = e.target.checked; pageDecks(main); };
  const list = db.decks.filter(d => (!deckState.cat || d.category === deckState.cat) && (!deckState.legal || deckLegal(d)));
  $('#dl').innerHTML = list.map(d => { const L = db.cards.get(d.leader); return `<a class="tile" href="#/deck/${encodeURIComponent(d.id)}" style="display:flex;gap:12px"><img src="${L ? imgSrc(L) : ''}" style="width:70px;border-radius:6px"><div><h3>${esc(d.name)}</h3><div class="mut" style="font-size:12px">${cats[d.category] || ''}${d.category === 'tournament' ? ' · ' + esc(d.event || '') : ''} ${d.date ? '· ' + esc(d.date) : ''}</div><div style="margin-top:6px">${L ? dots(L.colors) : ''} <span class="badge ${deckLegal(d) ? 'ok' : 'no'}">${deckLegal(d) ? '한글판 가능' : '한글판 미발매 포함'}</span> ${d.placing ? `<span class="badge">${esc(d.placing)}</span>` : ''}</div></div></a>`; }).join('') || '<p class="mut">덱 데이터를 불러오는 중이거나 없어요.</p>';
}
function pageDeck(main, id) {
  setNav('decks');
  const d = db.decks.find(x => x.id === id); if (!d) { main.innerHTML = '<p>덱을 찾을 수 없어요</p>'; return; }
  const L = db.cards.get(d.leader);
  const rows = d.cards.map(x => ({ ...x, c: db.cards.get(x.no) })).filter(x => x.c);
  const curve = Array(11).fill(0); rows.forEach(x => { if (x.c.cost != null) curve[Math.min(10, x.c.cost)] += x.count; });
  const mx = Math.max(...curve, 1);
  const grp = t => rows.filter(x => x.c.type === t).sort((a, b) => (a.c.cost ?? 0) - (b.c.cost ?? 0));
  main.innerHTML = `<a href="#/presets" class="mut">← 추천 덱 목록</a><h1>${esc(d.name)}</h1>
    <div class="detail"><div><img class="big" src="${L ? imgBig(L) : ''}"><div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap"><a href="#/play/${encodeURIComponent(d.id)}"><button class="pri">이 덱으로 연습 대전</button></a><a class="deck-copy-link" href="#/workshop/${encodeURIComponent(d.id)}">내 덱으로 복사 →</a></div></div>
    <div><div class="mut">${esc(d.event || d.source || '')} ${d.placing ? '· ' + esc(d.placing) : ''} ${d.date ? '· ' + esc(d.date) : ''} ${d.url ? `· <a href="${esc(d.url)}" target="_blank">출처</a>` : ''}</div>
      <span class="badge ${deckLegal(d) ? 'ok' : 'no'}">${deckLegal(d) ? '한글판으로 구성 가능' : '한글판 미발매: ' + esc((d.missingInKR || []).join(', '))}</span>
      ${d.concept ? `<h2>덱 컨셉</h2><p>${esc(d.concept)}</p>` : ''}
      ${d.mulligan ? `<h2>첫 패 팁</h2><p>${esc(d.mulligan)}</p>` : ''}
      ${d.keyCards?.length ? `<h2>핵심 카드</h2><div class="decklist">${d.keyCards.map(n => { const c = db.cards.get(n); return c ? `<div class="cthumb" data-no="${n}"><img src="${imgSrc(c)}"><div class="lab">${esc(c.name)}</div></div>` : ''; }).join('')}</div>` : ''}
      <h2>코스트 분포</h2><div style="display:flex;gap:6px;align-items:flex-end;height:90px">${curve.map((v, k) => `<div style="flex:1;text-align:center;font-size:11px"><div style="height:${v / mx * 64}px;background:var(--acc2);border-radius:4px 4px 0 0;opacity:${v ? 1 : .2}"></div>${k}<div class="mut">${v || ''}</div></div>`).join('')}</div>
    </div></div>
    ${['character', 'event', 'stage'].map(t => grp(t).length ? `<h2>${TYPE_KO[t]} (${grp(t).reduce((s, x) => s + x.count, 0)})</h2><div class="decklist">${grp(t).map(x => `<div class="cthumb" data-no="${x.no}"><img loading="lazy" src="${imgSrc(x.c)}"><div class="n">×${x.count}</div><div class="lab">${esc(x.c.name)}</div></div>`).join('')}</div>` : '').join('')}`;
  main.onclick = e => { const n = e.target.closest('[data-no]'); if (n) showCard(n.dataset.no); };
}

// ---------------- 자동 덱 (리더 기준) ----------------
export function autoDeck(leaderNo, seed = 1) {
  const L = db.cards.get(leaderNo);
  let s = seed; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const banned = new Set(db.reg.banned || []);
  const pool = db.bases.filter(c => c.type !== 'leader' && !(L.base==='OP13-079' && c.type==='event' && c.cost>=2) && !banned.has(c.no) && c.colors.length && c.colors.every(k => L.colors.includes(k)));
  const score = c => (c.traits.some(t => L.traits.includes(t)) ? 3 : 0) + (c.counter ? 1 : 0) + (E.effectsOf(db, c.no).coverage ?? 0) + rnd();
  const want = { 1: 2, 2: 3, 3: 2, 4: 2, 5: 2, 6: 1, 7: 1, 8: 0, 9: 0, 10: 0 };
  const picked = [];
  for (const [cost, n] of Object.entries(want)) picked.push(...pool.filter(c => c.type === 'character' && c.cost === +cost).sort((a, b) => score(b) - score(a)).slice(0, n));
  picked.push(...pool.filter(c => c.type === 'event').sort((a, b) => score(b) - score(a)).slice(0, 2));
  const cards = []; let total = 0;
  for (const c of picked) { if (total >= 50) break; const k = Math.min(4, 50 - total); cards.push({ no: c.no, count: k }); total += k; }
  const rest = pool.filter(c => c.type === 'character' && !picked.includes(c)).sort((a, b) => score(b) - score(a));
  while (total < 50 && rest.length) { const c = rest.shift(); const k = Math.min(4, 50 - total); cards.push({ no: c.no, count: k }); total += k; }
  return { id: 'auto-' + leaderNo, name: `${L.name} (자동 구성)`, leader: leaderNo, cards, category: 'auto' };
}

// ---------------- 연습 대전 ----------------
function deckOptions(sel) {
  const M=window.__mydecks;if(M){const l=M.playable();if(l.length)return l.map(e=>`<option value="${esc(e.id)}" ${e.id===sel?'selected':''}>${esc(e.name)}</option>`).join('');}
  const groups = { recommended: '공식 추천', tournament: '대회 입상', starter: '스타트 덱' };
  const mine=listPlayablePersonalDecks(db);
  let h = mine.length ? `<optgroup label="내 덱">${mine.map(d=>`<option value="${esc(d.id)}" ${d.id===sel?'selected':''}>${esc(d.name)}</option>`).join('')}</optgroup>` : '';
  for (const [k, v] of Object.entries(groups)) { const ds = db.decks.filter(d => d.category === k && deckLegal(d)); if (ds.length) h += `<optgroup label="${v}">${ds.map(d => `<option value="${esc(d.id)}" ${d.id === sel ? 'selected' : ''}>${esc(d.name)}</option>`).join('')}</optgroup>`; }
  const leaders = db.bases.filter(c => c.type === 'leader');
  h += `<optgroup label="리더 골라서 자동 구성">${leaders.map(c => `<option value="auto:${c.no}" ${sel==='auto:'+c.no?'selected':''}>${esc(c.name)} ${c.colors.map(k => COLOR_KO[k]).join('')} (${c.no})</option>`).join('')}</optgroup>`;
  return h;
}
export function getDeck(v) { if (!v) return null; if(v.startsWith('personal:'))return getPlayablePersonalDeck(db,v); if (v.startsWith('auto:')) return db.cards.get(v.slice(5))?.type==='leader'?autoDeck(v.slice(5), 7):null; return db.decks.find(d => d.id === v); }
function defaultDeckId(i = 0) { const mm=i===0&&window.__mydecks?.main?.();if(mm)return mm;const active=i===0&&getActivePersonalDeckId(db);if(active)return active;const starter=db.decks.find(d=>d.id===(i===0?'starter-st21':'starter-st02')&&deckLegal(d));if(starter)return starter.id;const ds = db.decks.filter(d => deckLegal(d)); return ds.length ? ds[i % ds.length].id : 'auto:' + (db.bases.filter(c => c.type === 'leader')[i]?.no); }
function pagePlay(main, arg, previousMode = 'coach', fromRoadmap = false) {
  setNav('play');
  const firstDeck=getDeck(arg)?arg:defaultDeckId(0), rivalId=defaultDeckId(1);
  main.innerHTML=`<section class="practice-gate harbor"><header class="gate-head"><small>PRACTICE</small><h1>AI 연습 대전</h1></header>
    <section class="arena-versus practice-versus" aria-label="이번 대전의 리더" aria-live="polite"><div class="captain" data-versus="0"></div><b class="arena-vs" aria-hidden="true">VS</b><div class="captain rival" data-versus="1"></div></section>
    <div class="entry-launch"><fieldset class="entry-modes" aria-describedby="entry-mode-hint"><legend>연습 방식</legend><label><input type="radio" name="practice-mode" value="coach" checked> 코치와 연습</label><label><input type="radio" name="practice-mode" value="plain"> 일반 연습</label></fieldset><button id="go" type="button" class="entry-start">연습 시작 <span aria-hidden="true">→</span></button><p id="entry-mode-hint" aria-live="polite"></p></div>
    <details class="entry-options"><summary>난이도 · 꾸미기 · 집중 훈련</summary><div class="pp-difficulty"><label>AI 난이도 <select id="opponent-level"><option value="basic">입문 AI</option><option value="tactical">실전 AI</option></select></label><button type="button" class="kit-inline" data-open-kit aria-haspopup="dialog">슬리브 · 매트 꾸미기</button><a href="#/sparring">비용·공격·방어 집중 훈련 →</a></div></details>
    <p role="alert" id="setup-error"></p></section><div id="order-note" role="status"></div><div id="bd"></div>`;
  const mode=()=>main.querySelector('[name="practice-mode"]:checked').value;
  const modeHint=()=>{main.querySelector('#entry-mode-hint').textContent=mode()==='coach'?'코치가 가능한 수와 그 이유를 알려 줘.':'추천 없이 내 판단으로 플레이해.';};
  main.querySelector('[value="'+previousMode+'"]').checked=true;
  main.querySelector('.entry-modes').onchange=modeHint;modeHint();
  const level=$('#opponent-level');level.value=localStorage.getItem('practice-level')==='tactical'?'tactical':'basic';
  const selected=[firstDeck,rivalId];
  const entries=[...listPlayablePersonalDecks(db),...db.decks.filter(d=>deckLegal(d)).sort((a,b)=>Number(b.category==='starter')-Number(a.category==='starter')),...db.bases.filter(c=>c.type==='leader'&&!db.reg.banned?.includes(c.base)).map(c=>({id:'auto:'+c.no,name:c.name+' · '+c.no,leader:c.no,category:'auto'}))].map(d=>({...d,leader:db.cards.get(d.leader)})).filter(d=>d.leader);
  function portrait(p){
    const slot=main.querySelector('[data-versus="'+p+'"]'), d=getDeck(selected[p]), c=db.cards.get(d?.leader);
    if(!c){slot.textContent='리더를 선택해';return;}
    const image=esc(imgBig(c));slot.innerHTML='<div class="captain-cut" aria-hidden="true"><img alt="" src="'+image+'"></div><img class="captain-art" alt="" src="'+image+'"><div class="captain-id"><small>'+(p?'AI 리더':'내 리더')+'</small><h2>'+esc(c.name)+'</h2><p>'+esc(c.no)+' · 라이프 '+esc(c.life)+'</p><button type="button" class="pp-change">'+(p?'상대 덱 변경':'내 덱 변경')+'</button></div>';
    const pick=()=>{const M=window.__mydecks;const after=id=>{selected[p]=id;portrait(p);slot.querySelector('.pp-change').focus();};
      if(p===0&&M){const mine=M.playable();const reopen=()=>openPracticePicker(main,{side:0,simple:true,title:'내 덱 선택',mainId:M.main(),selected:selected[p],entries:M.playable(),onPick:after,onAdd:()=>M.openAdd(()=>reopen())});reopen();return;}
      openPracticePicker(main,{side:p,selected:selected[p],entries,onPick:after});};slot.querySelector('.pp-change').onclick=pick;slot.querySelector('.captain-art').onclick=pick;slot.querySelector('.pp-change').title=d.name;
  }
  level.onchange=()=>localStorage.setItem('practice-level',level.value);[0,1].forEach(portrait);
  if(fromRoadmap){const tip=document.createElement('p');tip.className='entry-roadmap';tip.innerHTML=previousMode==='coach'?'로드맵 3단계 · <b>코치와 입문 AI</b>. 추천 수와 이유를 보며 끝까지 해 봐.':level.value==='tactical'?'로드맵 5단계 · <b>실전 AI</b>를 이겨 봐. 막히면 💡 힌트.':'로드맵 4단계 · <b>혼자 입문 AI</b>를 이겨 봐. 막히면 💡 힌트 버튼을 눌러.';main.querySelector('.gate-head').append(tip);}

  let match, board;
  const start = guided => {
    match?.stop(); board?.destroy(); match = board = null;
    const setup = newOpening(), root = $('#bd'), ui = main.querySelector('.practice-gate');
    const tactical = level.value === 'tactical';
    const ds = selected.map(getDeck);
    const invalid=ds.map(d=>validateDeck(db,db.reg,d)).find(Boolean);if(invalid){$('#setup-error').textContent=invalid;return;}
    const G = E.createGame({decks:ds,names:['나','AI'],previewFirstHand:true,ai:[false,!tactical],sandbox:false},db);
    const handPanel=document.createElement('section');handPanel.className='prehand intro';handPanel.innerHTML='<div class="hand-intro"><h2>내 첫 패 5장</h2><p>카드를 누르면 크게 볼 수 있어. 순서를 정한 뒤에도 같은 패야.</p></div><div class="prehand-list"></div>';
    for(const uid of G.players[0].hand){const c=db.cards.get(G.cards[uid].no);const b=document.createElement('button');b.type='button';b.dataset.uid=uid;b.innerHTML='<img alt=""><span></span>';b.querySelector('img').src=imgBig(c);b.querySelector('span').textContent=c.name;b.onclick=()=>showCard(c.no,{rawOnly:!guided});handPanel.querySelector('.prehand-list').append(b);}
    ui.hidden = true; ui.style.display='none'; $('#order-note').textContent='';
    const again = () => { match?.stop(); board?.destroy(); pagePlay(main,arg,guided?'coach':'plain'); };
    const launch = () => {
      const first = setup.first;
      $('#order-note').textContent = (setup.winner===0 ? '내가 이겼어. ' : 'AI가 이겼어. ') + (first===0 ? '내가 선공, AI가 후공이야.' : 'AI가 선공, 내가 후공이야.');
      E.finishPracticeOpening(G,db,first,setup.winner);
      $('#order-note').textContent += tactical ? ' · 실전 AI' : ' · 입문 AI';
      const J=journeySteps(db);
      board = new Board(root,db,{me:0,turnDonTray,mode:'practice',autoEndWhenEmpty:true,tableTutor:guided,coach:guided,assist:guided,opponentStep:tactical?practiceStep:E.aiStep,onCardInfo:no=>showCard(no,{rawOnly:!guided}),onRestart:again,
        onGameOver:(g,me,x)=>recordGame({kind:'ai',coach:guided,level:tactical?'tactical':'basic',win:g.winner===me,hints:x?.hints||0}),
        nextStep:{href:'#/learn',label:J.next?'로드맵 다음 단계':'배우기 로드맵'}});
      match = new LocalMatch(board,db,G,{}); wireOnlyEnd(board,match,db); match.start();
    };
    const draw = () => {
      // AI는 사람의 선택 전에 손을 확정한다.
      if(setup.winner===null && setup.hands[1]===null) applyOpening(setup,1,{kind:'throw',round:setup.round,hand:HANDS[Math.floor(Math.random()*3)]});
      drawOpening(root,{...openingView(setup,0),handReviewed:true,coach:guided,leaders:leaderLabels(ds.map(d=>d.leader))},0,a=>{
        applyOpening(setup,0,a);
        if(setup.winner===1) applyOpening(setup,1,{kind:'order',round:setup.round,first:Math.random()<0.5?0:1});
        if(setup.first!==null) launch(); else draw();
      });
      root.append(handPanel);
      if(guided && setup.winner===0){
        const details=document.createElement('details');details.className='entry-strategy';
        const summary=document.createElement('summary');summary.textContent='이 패로 선공·후공 비교하기';details.append(summary);
        details.ontoggle=()=>{if(details.open&&!details.querySelector('.order-lesson'))details.append(orderLesson(G.players[0].hand.map(u=>db.cards.get(G.cards[u].no)),db.cards.get(ds[0].leader)));};
        handPanel.append(details);
      }
      const prompt=root.querySelector('.opening h2');prompt.tabIndex=-1;prompt.focus({preventScroll:true});window.scrollTo(0,0);
    };
    draw(); // The hand stays visible during RPS. No separate acknowledgement is needed.
  };
  $('#go').onclick=()=>start(mode()==='coach');
  current={cleanup:()=>{match?.stop();board?.destroy();}};
}

// ---------------- 규칙/용어 ----------------
function pageRules(main) {
  setNav('rules');
  const r = db.reg;
  main.innerHTML = `<h1>규칙 · 용어</h1>
    <h2>한국 시즌 레귤레이션</h2><p>${esc(r.name || '')} 기준 <span class="mut">(${esc(r.source || '')})</span></p>
    <ul><li>리더 1장 + 메인 덱 50장 + 두웅!! 덱 10장</li><li>리더 색에 포함된 색 카드만, 같은 카드 번호 4장까지</li><li>블록 로테이션 없음 (한글판 발매 카드 전부 사용 가능)</li><li>발매 7일이 안 된 새 카드 번호는 사용 불가</li></ul>
    <h3>금지 카드</h3><div>${(r.banned || []).map(n => { const c = db.cards.get(n); return `<span class="chip" data-no="${n}" style="cursor:pointer">${n} ${esc(c?.name || '')}</span>`; }).join('')}</div>
    <h3>금지 페어 (같은 덱에 같이 못 넣음)</h3><div>${(r.pairs || []).map(([a, b]) => `<div class="chip">${a} ${esc(db.cards.get(a)?.name || '')} ✕ ${b} ${esc(db.cards.get(b)?.name || '')}</div>`).join('')}</div>
    <h2>게임 흐름 한눈에</h2><p><a href="https://onepiece-cardgame.kr/image/rule_manual.pdf" target="_blank" rel="noopener">한국 공식 룰 매뉴얼 7~11쪽</a></p><p>양쪽 리더를 공개하고 가위바위보 승자가 선후공을 정해요. 첫 패 5장을 받고, 선공부터 한 번씩 전부 다시 뽑을지 결정해요. 이후 리더의 라이프 수만큼 덱 위에서 라이프를 놓고 시작해요.</p>
    <table class="simple"><tr><th>페이즈</th><th>하는 일</th></tr>
      <tr><td>리프레시</td><td>내 카드와 두웅!!을 전부 일으켜요(액티브). 붙어 있던 두웅!!은 코스트 에리어로 돌아와요.</td></tr>
      <tr><td>드로우</td><td>1장 뽑아요. (선공 첫 턴은 안 뽑아요)</td></tr>
      <tr><td>두웅!!</td><td>두웅!! 덱에서 2장 가져와요. (선공 첫 턴은 1장)</td></tr>
      <tr><td>메인</td><td>카드 내기, 두웅!! 붙이기, 효과 발동, 어택. 순서 자유. (양쪽 모두 자기 첫 턴에는 어택 불가)</td></tr>
      <tr><td>엔드</td><td>턴 종료 시 효과 처리 후 상대 턴으로</td></tr></table>
    <h2>배틀 순서</h2>
    <table class="simple"><tr><td>1. 어택 선언</td><td>공격할 리더/캐릭터를 레스트. 대상은 상대 리더 또는 레스트 상태 캐릭터</td></tr>
      <tr><td>2. 블록</td><td>상대는 액티브 【블로커】를 레스트해서 대신 맞게 할 수 있어요</td></tr>
      <tr><td>3. 카운터</td><td>상대는 패의 캐릭터 카운터 값(+1000/+2000)이나 【카운터】 이벤트로 파워를 올려요</td></tr>
      <tr><td>4. 대미지</td><td>공격 파워 ≥ 방어 파워면 성공. 리더면 라이프 1장이 패로(【트리거】면 발동 가능), 캐릭터면 KO</td></tr></table>
    <p>승리: 상대 라이프가 0장일 때 리더에게 대미지를 주거나, 상대 덱이 0장이 되면 승리.</p>
    <h2>용어 사전</h2>${Object.entries(db.glossary).map(([k, v]) => `<div class="step"><div class="l">${esc(k)}</div><div>${esc(v)}</div></div>`).join('')}`;
  main.onclick = e => { const n = e.target.closest('[data-no]'); if (n) showCard(n.dataset.no); };
}

// ---------------- 튜토리얼 ----------------
function pageLearn(main, arg) {
  setNav('learn');
  const done = JSON.parse(localStorage.getItem('lessonsDone') || '{}');
  const J = journeySteps(db), P = readProgress();
  const lessonTiles = `<a class="tile lesson-zero" href="#/primer"><div class="no">42장 규칙 가이드 ${P.primer ? '· 완료' : ''}</div><h3>규칙 기초 · 클릭하며 보는 애니메이션</h3><div class="mut">카드가 직접 움직이며 게임 목표, 턴 순서, 두웅!!, 어택과 방어를 보여 줘. 확인 퀴즈는 선택</div></a>` + db.lessons.map((l, k) => `<a class="tile" href="#/lesson/${encodeURIComponent(l.id)}"><div class="no">레슨 ${k + 1} ${done[l.id] ? '· 완료' : ''}</div><h3>${esc(l.title)}</h3><div class="mut">${esc(l.summary || '')}</div></a>`).join('');
  main.innerHTML = `<section class="roadmap"><header class="rm-head"><small>ODDLYS · 카드 교실</small><h1>처음부터 고수까지, 6단계 로드맵</h1><p>순서대로 따라가면 돼. 이미 아는 단계는 건너뛰어도 괜찮아.</p>
      <div class="rm-stats"><span>레슨 <b>${J.lessonCount}/${db.lessons.length}</b></span><span>코치와 대전 <b>${J.stats.coachGames}</b>판</span><span>입문 AI <b>${J.stats.basicWins}</b>승</span><span>실전 AI <b>${J.stats.tacticalWins}</b>승</span><span>사람과 <b>${J.stats.peopleGames}</b>판</span></div></header>
    <ol class="rm-steps">${J.steps.map(s => `<li class="rm-step ${s.done ? 'done' : ''} ${s.current ? 'now' : ''}"><div class="rm-no">${s.done ? '✓' : s.no}</div><div class="rm-body"><h2>${esc(s.title)}</h2><p>${esc(s.sub)}</p>${s.progress != null ? `<div class="rm-bar"><i style="width:${Math.round(s.progress * 100)}%"></i></div>` : ''}<small>${esc(s.time)}</small>${s.id === 'people' ? '<div class="rm-sub"><a href="#/hotseat">같은 기기 2인</a><a href="#/room">친구 초대 코드</a><a href="#/online">빠른 매칭·랭크</a></div>' : ''}${s.id === 'solo' || s.id === 'tactical' ? '<div class="rm-sub"><a href="#/sparring">비용·공격·방어 집중 훈련</a><a href="#/presets">추천 덱 살펴보기</a></div>' : ''}</div><a class="rm-go" href="${s.href}">${esc(s.cta)} →</a></li>`).join('')}</ol>
    <h2 class="rm-sec" id="lessons">모든 레슨</h2><div class="tiles lessons">${lessonTiles}</div>
    <h2 class="rm-sec">더 연습하기</h2><div class="rm-more"></div>
    <p class="rm-ref"><a href="#/rules">규칙·용어 요약</a> · <a href="#/cards">카드 사전</a> · <a href="#/presets">추천 덱</a> · <a href="https://onepiece-cardgame.kr/image/rule_manual.pdf" target="_blank" rel="noopener">공식 룰 매뉴얼</a></p></section>`;
  const more = main.querySelector('.rm-more');
  more.insertAdjacentHTML('beforeend', '<a class="spar-entry" href="#/sparring"><b>1:1 집중 훈련</b><span>비용·공격·카운터를 코치와 직접 연습하기 →</span></a>');
  more.append(orderLesson());
  if (arg === 'lessons') main.querySelector('#lessons')?.scrollIntoView();
}
function pageLesson(main, id) {
  setNav('learn');
  const L = db.lessons.find(x => x.id === id); if (!L) { main.innerHTML = '레슨 없음'; return; }
  const k = db.lessons.indexOf(L);
  const primerDone = readProgress().primer;
  main.innerHTML = `<div class="lesson-top"><a href="#/learn" class="mut">← 배우기</a><h1>레슨 ${k + 1}. ${esc(L.title)}</h1><span class="lesson-of">${k + 1} / ${db.lessons.length}</span></div>${k === 0 && !primerDone ? '<aside class="lesson-primer-tip"><b>처음이라면?</b> <a href="#/intro">모션으로 카드 읽는 법부터 보기</a>를 추천해.</aside>' : ''}<div id="bd"></div>`;
  let si = -1, board, match, coach, G, advancing = false, closed = false, advanceTimer;
  const say = (step) => {
    coach && coach.remove();
    coach = document.createElement('div'); coach.className = 'mat-speaker'; coach.setAttribute('aria-label','판 위의 코치');
    const last = si === L.steps.length - 1;
    const waiting = step.wait && step.wait !== 'next';
    const openDetail = (localStorage.getItem('lesson-detail') ?? (matchMedia('(min-width:900px)').matches ? '1' : '0')) !== '0';
    coach.innerHTML = `<div class="speech-paper"><small>연습 코치 · ${si + 1}/${L.steps.length}</small><p class="speech-lead" aria-live="polite" aria-atomic="true">${esc(lessonVoice(L.id,si,step))}</p><details class="speech-detail" ${openDetail ? 'open' : ''}><summary>규칙 설명 ${openDetail ? '접기' : '펼치기'}</summary><div>${esc(step.say).replace(/\n/g, '<br>')}</div></details></div><div class="bt"><button class="ghost rs">이 장면 다시 시작</button>${waiting ? '<span class="mut" style="font-size:12px">직접 해보세요</span>' : ''}${step.wait === 'next' || !step.wait ? `<button class="pri nx">${last ? '레슨 완료' : '다음'}</button>` : ''}</div>`;
    const leader=G?.cards[G.players[0].leader]?.no;
    if(leader){const portrait=document.createElement('img');portrait.className='speech-portrait';portrait.src=imgBig(db.cards.get(leader));portrait.alt='';coach.prepend(portrait);}
    const q=step.check;
    if(q) {
      const choices=document.createElement('div'); choices.className='filters'; choices.setAttribute('aria-label','예상 장수');
      const feedback=document.createElement('div'); feedback.setAttribute('aria-live','polite');
      const nextButton=coach.querySelector('.nx'); nextButton.textContent='예측 건너뛰기';
      for(const [i,text] of q.options.entries()) {const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=()=>{feedback.textContent=i===q.answer?q.why:q.hint;
        if(i===q.answer){choices.querySelectorAll('button').forEach(x=>x.disabled=true);nextButton.textContent='직접 해보기';}else b.disabled=true;};choices.append(b);}
      const controls=coach.querySelector('.bt');coach.insertBefore(choices,controls);coach.insertBefore(feedback,controls);
    }
    const dock=main.querySelector('.speech-dock'); if(dock) dock.replaceChildren(coach); else main.querySelector('#bd').prepend(coach);
    const nx = coach.querySelector('.nx'); if (nx) nx.onclick = () => next();
    const det = coach.querySelector('.speech-detail'); det.ontoggle = () => { localStorage.setItem('lesson-detail', det.open ? '1' : '0'); det.querySelector('summary').textContent = '규칙 설명 ' + (det.open ? '접기' : '펼치기'); };
    coach.querySelector('.rs').onclick = () => { let k2 = si; while (k2 > 0 && !(L.steps[k2].scenario || L.steps[k2].game)) k2--; si = k2 - 1; advancing = false; next(); };
  };
  const applyHL = () => {
    document.querySelectorAll('.hl').forEach(n => n.classList.remove('hl'));
    const st = L.steps[si]; if (!st || !st.highlight || !G) return;
    const hs = Array.isArray(st.highlight) ? st.highlight : [st.highlight];
    for (const h of hs) {
      if (h === 'leader') { const n = document.querySelector(`[data-uid="${G.players[0].leader}"]`); n && n.classList.add('hl'); continue; }
      if (typeof h === 'string' && !/^(?:[A-Z]{1,3}\d{0,2}-\d{3})/.test(h)) { document.querySelectorAll(h).forEach(n => n.classList.add('hl')); continue; }
      const no = typeof h === 'string' ? h : h.no; const side = typeof h === 'object' && h.side === 'opp' ? 1 : 0;
      for (const c of Object.values(G.cards)) if (c.no === no && c.owner === side && ['hand', 'chars', 'stage', 'leader'].includes(c.zone)) { const n = document.querySelector(`[data-uid="${c.uid}"]`); n && n.classList.add('hl'); }
      if (h === 'leader' || h?.leader) { const n = document.querySelector(`[data-uid="${G.players[side].leader}"]`); n && n.classList.add('hl'); }
    }
  };
  const matches = (w, a, evs, p) => {
    if (!w || w === 'next') return false;
    if (w.event) return evs.some(e => e.t === w.event);
    if (p !== 0) return false;
    if (w.action && w.action !== a.type) return false;
    const uid = a.uid; const no = uid && G.cards[uid] ? G.cards[uid].no : null;
    if (w.no && no !== w.no) return false;
    if (w.target === 'leader' && a.target !== G.players[1].leader) return false;
    if (w.targetNo && G.cards[a.target]?.no !== w.targetNo) return false;
    return true;
  };
  const next = async () => {
    if(closed) return; clearTimeout(advanceTimer); si++;
    if (si >= L.steps.length) { const d = JSON.parse(localStorage.getItem('lessonsDone') || '{}'); d[L.id] = 1; localStorage.setItem('lessonsDone', JSON.stringify(d)); coach && coach.remove(); const nl = db.lessons[k + 1]; main.insertAdjacentHTML('beforeend', `<div class="tile" style="margin-top:12px"><h3>레슨 완료!</h3>${nl ? `<a href="#/lesson/${encodeURIComponent(nl.id)}"><button class="pri">다음 레슨: ${esc(nl.title)}</button></a> · <a href="#/practice/coach">배운 내용으로 코치와 AI 대전</a>` : '<a href="#/practice/coach"><button class="pri">로드맵 3단계: 코치와 AI 대전</button></a> · <a href="#/learn">로드맵 보기</a>'}</div>`); return; }
    const st = L.steps[si];
    if (st.scenario || st.game) {
      match && match.stop(); board && board.destroy();
      if (st.game) { const d0 = getDeck(st.game.myDeck || defaultDeckId(0)), d1 = getDeck(st.game.aiDeck || defaultDeckId(1)); G = E.createGame({ decks: [d0, d1], names: ['나', 'AI'], first: st.game.first ?? 0, ai: [false, true], sandbox: false }, db); }
      else G = E.createScenario({ ai: [false, true], ...st.scenario, sandbox: false }, db);
      board = new Board($('#bd'), db, { me: 0, turnDonTray:L.id==='l2-turn'?turnDonTray:null, mode:'lesson', coach:false, assist:false, onCardInfo: showCard, onRestart: () => { si--; next(); } });
      // Stable sibling of the redrawn field: prediction controls and expanded text survive re-renders.
      const mat=document.createElement('section');mat.className='lesson-playmat';mat.setAttribute('aria-label','튜토리얼 플레이매트');
      const dock=document.createElement('div');dock.className='speech-dock';board.el.before(mat);mat.append(dock,board.el);
      const orig = board.render.bind(board); board.render = () => { orig(); applyHL(); };
      match = new LocalMatch(board, db, G, { onEvents: (a, evs, p) => { if (advancing) return; const w = L.steps[si]?.wait; if (matches(w, a, evs, p)) { advancing = true; const mm = match; mm.hold = true; advanceTimer=setTimeout(() => { advancing = false; mm.hold = false; if(!closed && mm===match) next(); }, 900); } } });
      // Keep the opening cost exercise recoverable: a wrong legal move must not strand the learner.
      if(L.id==='l2-turn') {
        const send=board.o.send;
        board.o.send=a=>{const step=L.steps[si], w=step?.wait;
          if(!G.pending && G.active===0 && (w==='next' || (w?.action && (a.type!==w.action || (w.no && G.cards[a.uid]?.no!==w.no))))) {
            board.toast(w==='next'?'먼저 레슨 안내에서 다음 단계로 넘어가요.':step.say.split('\n').at(-1));return;
          }
          return send(a);
        };
      }
      await match.start();
    }
    if(!closed){say(st); applyHL();}
  };
  current = { cleanup: () => { closed=true; clearTimeout(advanceTimer); match && match.stop(); board && board.destroy(); coach && coach.remove(); } };
  next();
}

// ---------------- 온라인 대전 ----------------
// 두 가지 방식: (1) 인터넷 P2P: 방장 브라우저가 규칙 판정(엔진), 상대는 화면/액션만 주고받음 (PeerJS)
//              (2) 사내 서버: node server/server.mjs 의 WebSocket (서버가 판정)
const PEER_PREFIX = 'oddlys-opcg-rps1-';
const ICE = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }, { urls: 'stun:stun.cloudflare.com:3478' }] };
function loadPeer() {
  if (window.Peer) return Promise.resolve();
  return new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'ui/peerjs.min.js?v=202612020300'; s.onload = res; s.onerror = () => rej(new Error('PeerJS 로드 실패')); document.head.appendChild(s); });
}
function pageWorkshop(main,arg){setNav('decks');current=mountDeckWorkshop(main,db,{cloneId:arg,showCard,onPlay:id=>{location.hash='#/play/'+encodeURIComponent(id);}});}
function rankedView(root,start){let closed=false,view;root.textContent='대전 서버 화면 준비 중…';current={cleanup(){closed=true;view?.destroy();}};import('./ranked.js?v=202612020300').then(mod=>{if(!closed)view=start(mod);}).catch(()=>{if(!closed)root.textContent='실전 화면을 불러오지 못했어. 새로고침해 줘.';});}
function pageRanking(main){setNav('ranking');main.innerHTML='<div id="rank-view"></div>';const root=main.firstElementChild;rankedView(root,mod=>mod.renderLeaderboard(root));}
function pageArena(main){
  setNav('online');main.innerHTML='<div id="rank-lobby"></div>';
  const root=main.firstElementChild;rankedView(root,mod=>mod.renderRankedLobby(root,matchOptions()));
}
function pageOnline(main) {
  setNav('online');
  const localServer = location.port === '8787' || ['localhost','127.0.0.1','[::1]'].includes(location.hostname);
  const defUrl = (location.protocol === 'https:' ? 'wss://' : 'ws://') + (localServer ? location.host : location.hostname + ':8787');
  main.innerHTML = `<a href="#/home">← 처음으로</a><h1>친구 초대전</h1><p>방 코드로 만나는 친선 경기야. 랭킹에는 반영되지 않아.</p>
    <p class="mut">한 명이 <b>방 만들기</b>를 누르고 나온 코드를 알려주면, 다른 사람이 코드를 넣고 <b>참가</b>를 눌러요. 두 사람 모두 같은 연결 방식을 골라야 해요. 방장 화면은 열린 채로 두세요.</p>
    <div class="filters"><label>방식 <select id="mode"><option value="p2p">인터넷 (P2P)</option><option value="ws" ${localServer ? 'selected' : ''}>사내 서버</option></select></label>
    <label id="urlw" style="display:${localServer ? '' : 'none'}">서버 <input id="url" value="${defUrl}" style="width:220px"></label>
    <label>이름 <input id="nm" value="${esc(localStorage.getItem('nm') || '플레이어')}" style="width:120px"></label>
    <label>내 덱 <select id="dk" style="max-width:280px">${deckOptions(defaultDeckId(0))}</select></label></div>
    <p class="mode-note" id="mode-note"></p><section class="room-roles"><div><small>방장</small><b>먼저 방을 열어요</b><label>비밀번호 <em class="opt">(선택)</em> <input id="pwh" type="text" autocomplete="off" maxlength="12" placeholder="비워두면 코드만으로 입장"></label><button class="pri" id="mk">방 만들기</button></div><div><small>참가자</small><b>받은 코드로 들어가요</b><label>방 코드 <input id="code" autocomplete="off" placeholder="코드 입력"></label><label>비밀번호 <em class="opt">(걸려 있을 때만)</em> <input id="pwj" type="text" autocomplete="off" maxlength="12" placeholder="없으면 비워두세요"></label><button id="jn">참가</button></div></section><p class="room-status" id="st" role="status"></p><div id="bd"></div>`;
  const modeHelp=()=>{const server=$('#mode').value==='ws';$('#urlw').style.display=server?'':'none';$('#mode-note').textContent=server?'사내 서버: 두 사람 모두 같은 서버 주소를 사용해. 다른 기기에는 localhost가 아닌 서버 기기의 주소를 알려줘.':'인터넷 직접 연결: 두 사람 모두 인터넷(P2P)을 선택해. 회사 방화벽이나 네트워크 설정에 따라 연결이 제한될 수 있어.';};$('#mode').onchange=modeHelp;modeHelp();
  const lock=(on=true)=>{for(const id of ['#mk','#jn','#mode','#url','#dk','#nm','#code']){const n=main.querySelector(id);if(n)n.disabled=on;}};
  let ws, board, peer, conn, G;
  const openingPanel = (m,send) => { lock(); st(`방 ${m.code} · 대전 준비`); drawOpening($('#bd'),{...m.view,leaders:leaderLabels(m.leaders)},m.you,send); };
  const st = t => {const el=main.querySelector('#st');if(el)el.textContent=t;};
  const cleanup = () => { const old=ws;ws=null;try { old && old.close(); } catch { } try { conn && conn.close(); } catch { } try { peer && peer.destroy(); } catch { } board && board.destroy(); board = null; };
  const lostRoom=()=>{const bd=main.querySelector('#bd');if(!bd)return;bd.inert=true;const stEl=main.querySelector('#st');if(!stEl)return;stEl.textContent='상대 연결이 종료됐어. ';const b=document.createElement('button');b.textContent='대전 준비로 돌아가기';b.onclick=()=>{cleanup();pageOnline(main);};stEl.append(b);};
  const showState = async (you, names, state, events, code, kits) => {
    st(`방 ${code} · ${names.join(' vs ')}`);
    if (!board) board = new Board($('#bd'), db, { me: you, kits, mode:'online', coach: false, onCardInfo: showCard, send: a => sendAction(a) });
    board.o.me = you;
    await board.update(state, events || []);
  };
  let sendAction = async () => { };

  // ---- 사내 서버 (WebSocket) ----
  const wsConnect = (mode) => {
    try{ws = new WebSocket($('#url').value);}catch{st('서버 주소를 확인해. ws:// 또는 wss://로 시작해야 해.');return;}
    let pendingResolve = null;
    sendAction = a => new Promise(r => { pendingResolve = r; ws.send(JSON.stringify({ t: 'act', action: a })); });
    ws.onopen = () => ws.send(JSON.stringify({ t: mode, code: $('#code').value.trim().toUpperCase(), name: $('#nm').value, kit:readTableKit(), deck: getDeck($('#dk').value) }));
    const sock=ws;let admitted=false;ws.onclose=()=>{if(sock!==ws||!main.querySelector('#st'))return;pendingResolve?.();pendingResolve=null;if(!admitted){lock(false);st('서버에 연결하지 못했어. 서버 주소와 실행 상태를 확인해.');return;}lostRoom();};
    ws.onerror = () => st('서버 연결 실패: 서버가 켜져 있는지 확인해 주세요');
    ws.onmessage = async (m) => {
      const msg = JSON.parse(m.data);if(['room','opening','state'].includes(msg.t)){admitted=true;lock();}
      if (msg.t === 'opening') openingPanel(msg, action=>ws.send(JSON.stringify({t:'opening',action})));
      if (msg.t === 'room') { $('#code').value = msg.code; st(`방 코드 ${msg.code} · 상대를 기다리는 중`); }
      if (msg.t === 'error') { if(!admitted)lock(false);st(msg.message); board && board.toast(msg.message); if(msg.message==='상대가 나갔어요')lostRoom(); }
      if (msg.t === 'state') await showState(msg.you, msg.names, msg.state, msg.events, msg.code, msg.kits);
      if (pendingResolve && (msg.t === 'state' || msg.t === 'error')) { pendingResolve(); pendingResolve = null; }
    };
  };

  // ---- 인터넷 P2P ----
  const p2pHost = async () => {
    await loadPeer();
    const code = Math.random().toString(36).slice(2, 7).toUpperCase();
    const myDeck = getDeck($('#dk').value); const myName = $('#nm').value;
    const roomPw = ($('#pwh')?.value || '').trim(); if (roomPw && roomPw.length < 4) { st('비밀번호는 4자 이상으로 하거나, 비워 두세요'); $('#pwh')?.focus(); return; }
    const err0 = validateDeck(db, db.reg, myDeck); if (err0) { st('덱 오류: ' + err0); return; }
    peer = new window.Peer(PEER_PREFIX + code, { config: ICE, debug: 0 });
    peer.on('open', () => { lock();$('#code').value = code; st(`방 코드 ${code} · 상대를 기다리는 중 (이 화면을 열어 두세요)`); });
    peer.on('error', e => st('연결 오류: ' + (e.type === 'unavailable-id' ? '코드가 겹쳤어요. 다시 만들어 주세요' : e.message || e.type)));
    peer.on('connection', c => {
      if (conn && conn.open) { c.on('open', () => { c.send({ t: 'error', message: '방이 꽉 찼어요' }); setTimeout(() => c.close(), 500); }); return; }
      conn = c;
      let names, otherDeck, opening, kits; G=null;
      const push = async (events) => {
        const ev = events || [];
        conn.open && conn.send({ t: 'state', you: 1, names, code, kits, state: E.viewFor(G, 1), events: peerEvents(ev,1) });
        await showState(0, names, E.viewFor(G,0), peerEvents(ev,0), code, kits);
      };
      const act = async (p, a) => {
        try { E.apply(G, db, p, a); } catch (e) { if (p === 1) conn.send({ t: 'error', message: e.message }); else board && board.toast(e.message); return; }
        const ev = G.events; G.events = []; await push(ev);
      };
      const updateOpening = () => {
        const leaders=[myDeck.leader,otherDeck.leader];
        c.send({t:'opening',you:1,code,leaders,kits,view:openingView(opening,1)});
        openingPanel({you:0,code,leaders,view:openingView(opening,0)}, a=>step(0,a));
      };
      const step = async (p,a) => {
        if (!opening || G) return;
        try { applyOpening(opening,p,a); } catch(e) { if(p===1)c.send({t:'error',message:e.message}); return; }
        if(opening.first===null){updateOpening();return;}
        G=E.createGame({decks:[myDeck,otherDeck],names,first:opening.first,orderChooser:opening.winner,ai:[false,false],sandbox:false},db);
        const ev=G.events; G.events=[]; await push(ev);
      };
      sendAction = a => act(0, a);
      c.on('data', async (m) => {
        if (m.t === 'join' && !opening && !G) {
          if ((m.pw || '') !== roomPw) { c._rej = true; c.send({ t: 'error', message: '비밀번호가 달라요' }); conn = null; setTimeout(() => { try { c.close(); } catch {} }, 400); return; }
          const err = validateDeck(db, db.reg, m.deck); if (err) { c.send({ t: 'error', message: '덱 오류: ' + err }); return; }
          names = [myName, m.name || '상대'];
          // A new guest can enter the same Peer host code after a disconnect. This is a new match.
          if (board) { board.destroy(); board=null; }
          $('#bd').inert=false;
          kits=[resolvePublicKit(readTableKit()),resolvePublicKit(m.kit)];
          otherDeck=m.deck; opening=newOpening(); updateOpening();
        }
        if (m.t === 'opening') await step(1,m.action);
        if (m.t === 'act' && G) await act(1, m.action);
      });
      c.on('close', () => { if (c._rej) return; lostRoom(); });
    });
  };
  const p2pJoin = async () => {
    await loadPeer();
    const code = $('#code').value.trim().toUpperCase(); if (!code) { st('방 코드를 넣어 주세요'); return; }
    const joinPw = ($('#pwj')?.value || '').trim(); 
    const deck = getDeck($('#dk').value);
    const err0 = validateDeck(db, db.reg, deck); if (err0) { st('덱 오류: ' + err0); return; }
    peer = new window.Peer(undefined, { config: ICE, debug: 0 });
    peer.on('error', e => st('연결 오류: ' + (e.type === 'peer-unavailable' ? '그 코드의 방이 없어요 (방장 화면이 열려 있는지 확인)' : e.message || e.type)));
    peer.on('open', () => {
      st('연결 중…');
      conn = peer.connect(PEER_PREFIX + code, { reliable: true });
      let pendingResolve = null, denied = false;
      sendAction = a => new Promise(r => { pendingResolve = r; conn.send({ t: 'act', action: a }); setTimeout(() => { if (pendingResolve === r) { r(); pendingResolve = null; } }, 8000); });
      conn.on('open', () => { st('연결됨 · 게임 준비 중'); conn.send({ t: 'join', name: $('#nm').value, pw: joinPw, kit:readTableKit(), deck }); });
      conn.on('data', async (m) => {
        if (m.t === 'error') { st(m.message); board && board.toast(m.message); if (m.message === '비밀번호가 달라요') denied = true; }
        if (m.t === 'opening') openingPanel(m,action=>conn.send({t:'opening',action}));
        if (m.t === 'state') await showState(m.you, m.names, m.state, m.events, m.code, m.kits);
        if (pendingResolve) { pendingResolve(); pendingResolve = null; }
      });
      conn.on('close', () => { if (denied) return; lostRoom(); });
    });
  };

  $('#mk').onclick = () => { localStorage.setItem('nm', $('#nm').value); cleanup(); $('#mode').value === 'ws' ? wsConnect('create') : p2pHost().catch(e => st(e.message)); };
  $('#jn').onclick = () => { if(!$('#code').value.trim()){st('동료에게 받은 방 코드를 먼저 입력해.');$('#code').focus();return;}localStorage.setItem('nm', $('#nm').value); cleanup(); $('#mode').value === 'ws' ? wsConnect('join') : p2pJoin().catch(e => st(e.message)); };
  current = { cleanup };
}

boot();
window.__db = db; window.__E = E;
window.__decks = { entries: () => [...listPlayablePersonalDecks(db),...db.decks.filter(d=>deckLegal(d)).sort((a,b)=>Number(b.category==='starter')-Number(a.category==='starter')),...db.bases.filter(c=>c.type==='leader'&&!db.reg.banned?.includes(c.base)).map(c=>({id:'auto:'+c.no,name:c.name+' · '+c.no,leader:c.no,category:'auto'}))].map(d=>({...d,leader:db.cards.get(d.leader)})).filter(d=>d.leader), pick: o => openPracticePicker(document.querySelector('main'), o), getDeck, listAll: () => readWorkshopDecks(), listMine: () => listPlayablePersonalDecks(db), activeId: () => getActivePersonalDeckId(db), makeDraft: o => makeWorkshopDraft(db, o), save: (d, reg) => saveWorkshopDraft(db, d, reg), setActive: id => setActivePersonalDeck(db, id), remove: id => deleteWorkshopDeck(id, () => true), deckOptions };
