// 전체화면: 머리 메뉴의 버튼이나 F 키로 켜고 끈다. 브라우저가 전체화면을 지원하지 않으면(아이폰 등)
// 머리 메뉴를 숨기는 '몰입 모드'로 대신하고, 홈 화면에 추가하는 방법을 알려 준다.
const doc = document, root = doc.documentElement;
const native = () => !!(doc.fullscreenEnabled || doc.webkitFullscreenEnabled);
const inNative = () => !!(doc.fullscreenElement || doc.webkitFullscreenElement);
const standalone = () => matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || navigator.standalone === true;
const ICON_ON = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';
const ICON_OFF = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>';

function isOn() { return inNative() || doc.body.classList.contains('pseudo-fs'); }
async function enter() {
  if (native()) {
    try { await (root.requestFullscreen ? root.requestFullscreen({ navigationUI: 'hide' }) : root.webkitRequestFullscreen()); return; } catch { /* fall back */ }
  }
  doc.body.classList.add('pseudo-fs');
  if (!standalone() && !sessionStorage.getItem('fs-tip')) { sessionStorage.setItem('fs-tip', '1'); tip(native()); }
  sync();
}
async function exit() {
  if (inNative()) { try { await (doc.exitFullscreen ? doc.exitFullscreen() : doc.webkitExitFullscreen()); } catch {} }
  doc.body.classList.remove('pseudo-fs');
  sync();
}
export function toggleFullscreen() { return isOn() ? exit() : enter(); }
function tip(blocked) {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
  const t = doc.createElement('div'); t.className = 'fs-tip'; t.setAttribute('role', 'status');
  if (blocked) {
    t.innerHTML = '<b>브라우저가 전체화면 요청을 막아서 메뉴만 숨겼어.</b><span>버튼을 한 번 더 누르거나, PC라면 <b>F11</b> 키로 브라우저 전체화면을 켜 봐.</span><button type="button">알겠어</button>';
    t.querySelector('button').onclick = () => t.remove(); doc.body.append(t); setTimeout(() => t.remove(), 9000); return;
  }
  t.innerHTML = `<b>이 브라우저는 진짜 전체화면을 지원하지 않아서 메뉴만 숨겼어.</b><span>${ios ? '사파리 공유 버튼 → <b>홈 화면에 추가</b>로 열면 주소창 없이 전체화면으로 플레이할 수 있어.' : '브라우저 메뉴의 <b>홈 화면에 추가</b>(앱 설치)로 열면 주소창 없이 플레이할 수 있어.'}</span><button type="button">알겠어</button>`;
  t.querySelector('button').onclick = () => t.remove();
  doc.body.append(t); setTimeout(() => t.remove(), 9000);
}
function sync() {
  const on = isOn();
  doc.body.classList.toggle('is-fs', on);
  for (const b of doc.querySelectorAll('[data-fs-toggle]')) {
    b.setAttribute('aria-pressed', String(on));
    b.innerHTML = (on ? ICON_OFF : ICON_ON) + `<span>${on ? '전체화면 끄기' : '전체화면'}</span>`;
    b.title = (on ? '전체화면 끄기' : '전체화면으로 보기') + ' (F)';
  }
  window.dispatchEvent(new Event('resize'));
}
function mount() {
  const nav = doc.querySelector('.top nav');
  if (nav && !nav.querySelector('[data-fs-toggle]')) {
    const b = doc.createElement('button'); b.type = 'button'; b.className = 'fs-btn'; b.dataset.fsToggle = '';
    b.onclick = toggleFullscreen; nav.append(b);
  }
  const f = doc.createElement('button'); f.type = 'button'; f.className = 'fs-float'; f.dataset.fsToggle = '';
  f.onclick = toggleFullscreen; doc.body.append(f);
  // 게임 화면 아래 도구 줄(효과 기록·화면 설정·대전 로그)에도 전체화면 버튼을 둔다. 휴대폰에서는 머리 메뉴가 좁아서 더 찾기 쉽다.
  const addHud = () => {
    const panel = doc.querySelector('.play-wrap > .panel');
    if (!panel || panel.querySelector('[data-fs-toggle]')) return;
    const h = doc.createElement('button'); h.type = 'button'; h.className = 'fs-hud'; h.dataset.fsToggle = ''; h.onclick = toggleFullscreen;
    panel.append(h); sync();
  };
  new MutationObserver(addHud).observe(doc.body, { childList: true, subtree: true });
  doc.addEventListener('fullscreenchange', sync); doc.addEventListener('webkitfullscreenchange', sync);
  doc.addEventListener('keydown', e => {
    if (e.target.closest?.('input,textarea,select,[contenteditable]') || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'f' || e.key === 'F') { e.preventDefault(); toggleFullscreen(); }
    if (e.key === 'Escape' && doc.body.classList.contains('pseudo-fs') && !doc.querySelector('dialog[open],.modal-bg,.cs-sheet')) exit();
  });
  if (standalone()) doc.body.classList.add('is-app');
  sync();
}
if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', mount); else mount();
