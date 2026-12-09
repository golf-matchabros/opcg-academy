// A read-only card desk for the live board. Never consult a player's state or copy a card control.
// Readable card text for the desk: name, numbers, effect text with keyword badges, and a plain reading.
import { explainCard } from '../engine/explain.js?v=202612020300';
import { easySentence, glossify } from './easy.js?v=202612020300';
import { detailHtml, keywordDetail } from './easy-detail.js?v=202612121500';
const TYPE_KO = { leader: '리더', character: '캐릭터', event: '이벤트', stage: '스테이지' };
const COLOR_KO = { red: '빨강', green: '초록', blue: '파랑', purple: '보라', black: '검정', yellow: '노랑' };
const escH = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const markText = t => escH(t).replace(/【[^】]+】/g, m => `<em class="dk-kw">${m.slice(1, -1)}</em>`).replace(/《[^》]+》/g, m => `<b class="dk-trait">${m}</b>`).replace(/([①-⑩])/g, '<em class="dk-cost">$1</em>').replace(/\n/g, '<br>');
function cardInfoHtml(id, node) {
  const db = window.__db, E = window.__E;
  if (!db || !id) return '';
  const c = db.cards.get(id) || db.cards.get(id.replace(/_[pP]\d+$/, ''));
  if (!c) return '';
  const now = node?.querySelector?.(':scope > .pw')?.textContent?.trim();
  const powerNow = now && +now !== c.power ? ` <i class="${+now > c.power ? 'up' : 'down'}">→ ${escH(now)}</i>` : '';
  const chips = [
    `<span class="dk-chip dk-type dk-${escH(c.colors[0] || '')}">${TYPE_KO[c.type] || ''} · ${c.colors.map(k => COLOR_KO[k] || k).join('/')}</span>`,
    c.type === 'leader' ? `<span class="dk-chip">라이프 <b>${c.life}</b></span>` : c.cost != null ? `<span class="dk-chip">코스트 <b>${c.cost}</b></span>` : '',
    c.power != null ? `<span class="dk-chip">파워 <b>${c.power}</b>${powerNow}</span>` : '',
    c.counter ? `<span class="dk-chip dk-counter">카운터 <b>+${c.counter}</b></span>` : '',
    node?.classList?.contains('rested') ? '<span class="dk-chip dk-rest">레스트</span>' : '',
  ].join('');
  const text = (c.text || '').trim();
  let easy = [];
  try {
    const ex = explainCard(c.no, { [c.no]: E.effectsOf(db, c.no) }, db.list || [...db.cards.values()]);
    easy = [...(ex.keywords || []).map(k => { const kd = keywordDetail(k.keyword); return `<li><em class="dk-kw">${escH(String(k.name).replace(/[【】\[\]]/g, ''))}</em> ${escH(kd ? kd[1] : k.text)}</li>`; }), ...(ex.abilities || []).map((a, i) => `<li>${glossify(easySentence(a.sentence), db.glossary || {})}${detailHtml(E.effectsOf(db, c.no).abilities[i], c)}</li>`)];
  } catch { easy = []; }
  const openEasy = localStorage.getItem('desk-easy') !== '0';
  return `<div class="dk-chips">${chips}</div>
    ${c.traits?.length ? `<div class="dk-traits">${c.traits.map(t => `<span>${escH(t)}</span>`).join('')}</div>` : ''}
    <div class="dk-text">${text && text !== '-' ? markText(text) : '<span class="dk-vanilla">효과 없음 · 코스트와 파워로 싸우는 카드</span>'}</div>
    ${c.trigger ? `<div class="dk-trigger"><em>트리거</em>${markText(String(c.trigger).replace(/^【트리거】\s*/, ''))}</div>` : ''}
    ${easy.length ? `<details class="dk-easy" ${openEasy ? 'open' : ''}><summary>쉽게 풀어보기</summary><ul>${easy.join('')}</ul></details>` : ''}`;
}
const desktop = matchMedia('(min-width:761px) and (height > 520px), (width > 1000px)');
const face = '.frow button.card[data-uid]:not(.back),.me .hand button.card[data-uid]:not(.back),.frow .lc.face-up,.frow .pile.trash';
let session;
function mount(wrap) {
  const board = wrap.querySelector(':scope > .board'), panel = wrap.querySelector(':scope > .panel');
  const desk = document.createElement('section');
  desk.className = 'desk-inspector'; desk.setAttribute('aria-label','카드 살펴보기');
  desk.innerHTML = `<header><span class="desk-eyebrow" lang="en">CARD VIEW</span><h2>카드 살펴보기</h2></header><div class="desk-art"><img alt="" hidden></div><div class="desk-caption"><small></small><strong></strong></div><div class="desk-info" aria-live="polite"></div><p class="desk-tip"></p>`;
  panel.prepend(desk);
  const pic = desk.querySelector('img'), badge = desk.querySelector('small'), name = desk.querySelector('strong'), tip = desk.querySelector('p'), info = desk.querySelector('.desk-info');
  let infoKey = '';
  info.addEventListener('toggle', e => { if (e.target.matches('.dk-easy')) localStorage.setItem('desk-easy', e.target.open ? '1' : '0'); }, true);
  const listeners = new AbortController(), on = (t, fn) => board.addEventListener(t,fn,{signal:listeners.signal});
  let hovered, frame = 0, thumb, shown;
  const nearest = el => el?.closest?.(face);
  const visible = node => node && board.contains(node) && node.matches(face) && node.querySelector(':scope > img[src]');
  const text = (el,value) => { if (el.textContent !== value) el.textContent = value; };
  function paint() {
    frame = 0;
    const zoom = localStorage.getItem('zoom') !== '0';
    const picked = board.querySelector('button.card.picked:not(.back)');
    const node = zoom && [hovered, nearest(document.activeElement), picked, board.querySelector('.me .frow > :nth-child(2) button.card')].find(visible);
    const img = node && visible(node), phase = board.querySelector('.turn-status .phase')?.textContent.trim() || '대전 준비 중';
    if (!img) {
      shown = thumb = ''; pic.removeAttribute('src'); pic.hidden = true;
      text(badge,'현재 진행'); text(name,phase); text(tip,zoom?'카드 앞면에 마우스를 올리거나 Tab 키로 이동해 봐.':'화면 설정에서 확대 보기를 켤 수 있어.'); if (infoKey) { infoKey = ''; info.innerHTML = ''; } return;
    }
    const url = new URL(img.getAttribute('src'),document.baseURI);
    // Only upgrade an actual, already rendered local thumb. Retain the exact alternate-art suffix.
    const match = url.origin === location.origin && url.pathname.match(/\/img\/(?:t\/|m\/)?([\w-]+)\.webp$/i);
    const id = match ? match[1] : '';
    thumb = url.href;
    if (shown !== thumb) { shown = thumb; if (match) url.pathname = url.pathname.replace(/\/img\/(?:t\/|m\/)?([\w-]+\.webp)$/i,'/img/m/$1'); pic.src = url.href; }
    pic.hidden = false;
    const zone = node.closest('.hand') ? '내 손패' : node.closest('.me') ? '내 필드' : '상대 필드';
    text(badge,[zone,id].filter(Boolean).join(' · ')); text(name,node.getAttribute('aria-label') && !node.matches('.trash') ? node.getAttribute('aria-label') : img.alt || (node.matches('.trash') ? '트래시 맨 위 카드' : '공개 카드'));
    text(tip,phase);
    const key = id + '|' + (node.querySelector?.(':scope > .pw')?.textContent || '') + '|' + node.classList.contains('rested');
    if (key !== infoKey) { infoKey = key; info.innerHTML = cardInfoHtml(id, node); info.scrollTop = 0; }
  }
  const schedule = () => { if (!frame) frame = requestAnimationFrame(paint); };
  pic.onerror = () => { if (thumb && pic.src !== thumb) pic.src = thumb; };
  on('pointerover', e => { hovered = nearest(e.target); schedule(); });
  on('pointerout', e => { hovered = nearest(e.relatedTarget); schedule(); });
  on('focusin', () => { hovered = null; schedule(); }); on('focusout',schedule);
  document.addEventListener('click',e => {if(e.target.closest('.zm')) schedule();},{signal:listeners.signal});
  const changes = new MutationObserver(schedule); changes.observe(board,{childList:true,subtree:true,attributes:true,attributeFilter:['class','src']});
  wrap.dataset.battleDesktop = ''; paint();
  return {wrap, stop(){changes.disconnect();listeners.abort();cancelAnimationFrame(frame);desk.remove();delete wrap.dataset.battleDesktop;}};
}
function reconcile() {
  const wrap = desktop.matches ? document.querySelector('.play-wrap[data-battle-viewport]') : null;
  if (session?.wrap === wrap) return;
  session?.stop(); session = wrap && mount(wrap);
}
// The viewport module owns the definition of a live table (and excludes lessons/catalog/openings).
new MutationObserver(records => {
  if ((desktop.matches || session) && ((session && !session.wrap.isConnected) || records.some(r => r.type === 'attributes'))) reconcile();
}).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['data-battle-viewport']});
desktop.addEventListener('change',reconcile);reconcile();
