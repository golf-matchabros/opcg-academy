// A read-only card desk for the live board. Never consult a player's state or copy a card control.
const desktop = matchMedia('(min-width:761px) and (height > 520px), (width > 1000px)');
const face = '.frow button.card[data-uid]:not(.back),.me .hand button.card[data-uid]:not(.back),.frow .lc.face-up,.frow .pile.trash';
let session;
function mount(wrap) {
  const board = wrap.querySelector(':scope > .board'), panel = wrap.querySelector(':scope > .panel');
  const desk = document.createElement('section');
  desk.className = 'desk-inspector'; desk.setAttribute('aria-label','카드 살펴보기');
  desk.innerHTML = `<header><span class="desk-eyebrow" lang="en">CARD VIEW</span><h2>카드 살펴보기</h2></header><div class="desk-art"><img alt="" hidden></div><div class="desk-caption"><small></small><strong></strong></div><p class="desk-tip"></p>`;
  panel.prepend(desk);
  const pic = desk.querySelector('img'), badge = desk.querySelector('small'), name = desk.querySelector('strong'), tip = desk.querySelector('p');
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
      text(badge,'현재 진행'); text(name,phase); text(tip,zoom?'카드 앞면에 마우스를 올리거나 Tab 키로 이동해 봐.':'화면 설정에서 확대 보기를 켤 수 있어.'); return;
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
