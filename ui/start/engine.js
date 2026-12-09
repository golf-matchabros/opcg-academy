// 첫걸음 엔진: 판 위의 카드가 단계마다 실제로 움직이는 모션 가이드.
import { W, H, CW, CH, solve, zoneRect, partRect, cardRect } from './layout.js?v=12';

const BACK = { main: 'ui/art/main-back.webp?v=2', leader: 'ui/art/leader-back.webp', don: 'ui/art/don-back.webp' };
export const DONIMG = 'ui/art/turn-don.png';
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const rich = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\{\{(.+?)\}\}/g, '<mark>$1</mark>');
const SKEY = 'optcg.start.v1';

// 챕터들의 delta(put/rm/reset)를 한 번 펼쳐서 단계별 전체 상태로 만든다.
export function compile(chapters) {
  return chapters.map(ch => {
    let state = new Map();
    const steps = ch.steps.map(st => {
      if (st.reset) state = new Map();
      (st.rm || []).forEach(id => state.delete(id));
      (st.put || []).forEach(p => state.set(p.id, { ...(state.get(p.id) || {}), ...p }));
      return { ...st, items: [...state.values()].map(x => ({ ...x })) };
    });
    return { ...ch, steps };
  });
}

function loadProg() { try { return JSON.parse(localStorage.getItem(SKEY)) || {}; } catch { return {}; } }
function saveProg(p) { try { localStorage.setItem(SKEY, JSON.stringify(p)); } catch {} }

export function mountStart(main, chapters, opts = {}) {
  const chs = compile(chapters);
  const prog = loadProg();
  const root = document.createElement('section');
  root.className = 'st-root';
  main.replaceChildren(root);
  let ci = Math.min(Math.max(0, +opts.chapter || 0), chs.length - 1), si = 0, auto = false, timer = null, askDone = new Set();
  root.innerHTML = `
  <header class="st-head">
    <div class="st-title"><small>원피스 카드게임 · 첫걸음</small><h1>처음 하는 사람도 따라 하는 첫걸음 코스</h1></div>
    <nav class="st-chs" aria-label="챕터"></nav>
  </header>
  <div class="st-body">
    <div class="st-stagewrap"><div class="st-stage" aria-live="off"><div class="st-zones"></div><div class="st-cards"></div><div class="st-marks"></div><div class="st-banner"></div></div>
      <div class="st-bar"><i></i></div></div>
    <aside class="st-side">
      <div class="st-chip"></div>
      <h2 class="st-h"></h2>
      <p class="st-cap"></p>
      <div class="st-ask" hidden></div>
      <details class="st-more"><summary>더 알아보기</summary><div></div></details>
      <div class="st-terms"></div>
    </aside>
  </div>
  <footer class="st-ctl">
    <button type="button" data-k="prev">이전</button>
    <button type="button" data-k="play">자동 재생</button>
    <button type="button" data-k="replay" title="이 단계 다시 보기">다시</button>
    <button type="button" data-k="next" class="pri">다음</button>
    <span class="st-count"></span>
    <a class="st-skip" href="#/play">바로 AI 연습 하러 가기</a>
  </footer>`;
  const q = s => root.querySelector(s);
  const stage = q('.st-stage'), cardsEl = q('.st-cards'), marksEl = q('.st-marks'), zonesEl = q('.st-zones'), banner = q('.st-banner');
  const els = new Map();

  function fit() {
    const w = q('.st-stagewrap').clientWidth; const s = w / W;
    stage.style.transform = `scale(${s})`; stage.style.setProperty('--sc', s); q('.st-stagewrap').style.height = H * s + 'px';
  }
  const ro = new ResizeObserver(fit); ro.observe(q('.st-stagewrap'));

  const chNav = q('.st-chs');
  chs.forEach((c, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.dataset.i = i;
    b.innerHTML = `<span>${i + 1}</span><em>${esc(c.short || c.title)}</em>`; chNav.append(b);
  });
  chNav.onclick = e => { const b = e.target.closest('button'); if (b) go(+b.dataset.i, 0); };

  function src(it) {
    if (it.kind === 'don') return it.down ? BACK.don : DONIMG;
    if (it.down) return it.kind === 'leader' ? BACK.leader : BACK.main;
    return it.img;
  }
  function paintCards(step, instant) {
    const pos = solve(step.items.map(i => ({ ...i })));
    const seen = new Set();
    // 새로 생긴 카드의 출발 위치
    for (const it of step.items) {
      seen.add(it.id);
      let el = els.get(it.id);
      const p = pos[it.id]; if (!p) continue;
      const isDon = it.kind === 'don';
      if (!el) {
        el = document.createElement('div'); el.className = 'sc'; el.dataset.id = it.id;
        el.innerHTML = '<img alt="" draggable="false"><span class="tag"></span>';
        cardsEl.append(el); els.set(it.id, el);
        const from = it.from ? solve([{ id: 'f', zone: it.from, scale: p.scale }]).f : p;
        place(el, from, 0, true);
        el.getBoundingClientRect();
        if (!instant) el.classList.add('pop');
      }
      const im = el.querySelector('img'); const s = src(it);
      if (im.getAttribute('src') !== s) { if (im.getAttribute('src') && !instant) { el.classList.remove('flip'); void el.offsetWidth; el.classList.add('flip'); setTimeout(() => im.setAttribute('src', s), 160); } else im.setAttribute('src', s); }
      el.classList.toggle('sdon', isDon);
      el.classList.toggle('dim', !!it.dim);
      el.classList.toggle('glow', !!it.glow);
      el.querySelector('.tag').textContent = it.tag || '';
      el.querySelector('.tag').hidden = !it.tag;
      place(el, p, 1);
    }
    for (const [id, el] of [...els]) if (!seen.has(id)) { els.delete(id); el.classList.add('gone'); setTimeout(() => el.remove(), 500); }
  }
  function place(el, p, op, immediate) {
    el.style.transition = immediate ? 'none' : '';
    el.style.zIndex = p.z;
    el.style.opacity = op;
    el.style.setProperty('--tx', p.x - CW / 2 + 'px'); el.style.setProperty('--ty', p.y - CH / 2 + 'px');
    el.style.setProperty('--r', p.rot + 'deg'); el.style.setProperty('--s', p.scale);
    el.style.transform = `translate(${p.x - CW / 2}px, ${p.y - CH / 2}px) rotate(${p.rot}deg) scale(${p.scale})`;
  }

  function paintMarks(step) {
    const pos = solve(step.items.map(i => ({ ...i })));
    marksEl.innerHTML = ''; zonesEl.innerHTML = '';
    const R = (r, cls, label, n) => {
      const d = document.createElement('div'); d.className = 'mk ' + cls;
      d.style.cssText = `left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px`;
      if (n) d.dataset.n = n;
      if (label) { d.innerHTML = `<span class="mkl ${label.pos || ''}">${esc(label.t || label)}</span>`; if (label.off != null) { const sp = d.firstChild, ln = document.createElement('i'); ln.className = 'mkln'; if (label.pos === 'r') { sp.style.left = (label.off - r.x) + 'px'; ln.style.cssText = `left:100%;width:${Math.max(0, label.off - (r.x + r.w))}px`; } else { sp.style.right = 'auto'; sp.style.left = (label.off - r.x) + 'px'; sp.style.transform = 'translate(-100%,-50%)'; ln.style.cssText = `right:100%;width:${Math.max(0, r.x - label.off)}px`; } d.append(ln); d.dataset.line = '1'; } }
      marksEl.append(d); return d;
    };
    (step.zones || []).forEach(z => {
      const zz = typeof z === 'string' ? { z } : z;
      const r = zoneRect(zz.z); if (!r) return;
      const d = document.createElement('div'); d.className = 'zn' + (zz.on ? ' on' : '');
      d.style.cssText = `left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px`;
      d.innerHTML = `<span class="${zz.pos || ''}">${esc(zz.t || '')}</span>`;
      zonesEl.append(d);
    });
    (step.marks || []).forEach((m, idx) => {
      const p = pos[m.on]; let r;
      if (m.zone) { r = zoneRect(m.zone); }
      else if (m.rect) r = m.rect;
      else if (p) { r = m.part ? partRect(p, m.part) : cardRect(p); if (m.part && p.rot === 90) r = cardRect(p); }
      if (!r) return;
      const pad = m.pad ?? 5;
      r = { x: r.x - pad, y: r.y - pad, w: r.w + pad * 2, h: r.h + pad * 2 };
      R(r, m.cls || 'ring', m.label ? { t: m.label, pos: m.pos || 'b', off: (m.out && p) ? (m.pos === 'l' ? cardRect(p).x - 16 : cardRect(p).x + cardRect(p).w + 16) : null } : null, m.n);
    });
    (step.arrows || []).forEach(a => {
      const f = pos[a.from], t = pos[a.to]; if (!f || !t) return;
      const ar = document.createElement('div'); ar.className = 'ar';
      const dx = t.x - f.x, dy = t.y - f.y, len = Math.hypot(dx, dy) - (a.trim ?? 70);
      ar.style.cssText = `left:${f.x}px;top:${f.y}px;width:${Math.max(10, len)}px;transform:rotate(${Math.atan2(dy, dx)}rad)`;
      if (a.t) ar.innerHTML = `<span style="transform:rotate(${-Math.atan2(dy, dx)}rad)">${esc(a.t)}</span>`;
      marksEl.append(ar);
    });
    banner.textContent = step.banner || ''; banner.classList.toggle('on', !!step.banner);
  }

  function paintText(step, ch) {
    q('.st-chip').textContent = `${ci + 1}. ${ch.title}`;
    q('.st-h').textContent = step.t || '';
    q('.st-cap').innerHTML = rich(step.cap || '');
    const more = q('.st-more'); const mb = more.querySelector('div');
    const list = [].concat(step.more || []);
    more.hidden = !list.length; more.open = false;
    mb.innerHTML = list.map(x => `<p>${rich(x)}</p>`).join('');
    q('.st-terms').innerHTML = (step.terms || []).map(t => `<span><b>${esc(t[0])}</b> ${esc(t[1])}</span>`).join('');
    const ask = q('.st-ask');
    if (step.ask) {
      const key = ci + ':' + si; ask.hidden = false;
      const done = askDone.has(key);
      ask.innerHTML = `<p class="q">${rich(step.ask.q)}</p><div class="o">${step.ask.opts.map((o, i) => `<button type="button" data-i="${i}">${esc(o)}</button>`).join('')}</div><p class="w" hidden></p>`;
      const w = ask.querySelector('.w');
      const show = i => { const ok = i === step.ask.ans; ask.querySelectorAll('.o button').forEach((b, j) => { b.classList.toggle('ok', j === step.ask.ans && ok); b.classList.toggle('no', j === i && !ok); }); w.hidden = false; w.innerHTML = (ok ? '<b>정답!</b> ' : '<b>아니야, 다시 봐 봐.</b> ') + rich(ok ? step.ask.why : (step.ask.hint || step.ask.why)); if (ok) { askDone.add(key); updateCtl(); } };
      ask.onclick = e => { const b = e.target.closest('button'); if (b) show(+b.dataset.i); };
      if (done) show(step.ask.ans);
    } else ask.hidden = true;
  }

  function updateCtl() {
    const ch = chs[ci], last = ci === chs.length - 1 && si === ch.steps.length - 1;
    const st = ch.steps[si];
    const blocked = false;
    const nx = q('[data-k=next]');
    nx.textContent = si === ch.steps.length - 1 ? (ci === chs.length - 1 ? '끝! AI 연습 가기' : '다음 챕터') : '다음';
    nx.disabled = !!blocked;
    q('[data-k=prev]').disabled = ci === 0 && si === 0;
    q('[data-k=play]').textContent = auto ? '일시정지' : '자동 재생';
    q('.st-count').textContent = `${si + 1} / ${ch.steps.length}`;
    q('.st-bar i').style.width = ((si + 1) / ch.steps.length * 100) + '%';
    chNav.querySelectorAll('button').forEach((b, i) => { b.classList.toggle('on', i === ci); b.classList.toggle('done', !!prog.done?.[chs[i].id]); });
  }

  function render(instant) {
    const ch = chs[ci], st = ch.steps[si];
    paintCards(st, instant); paintMarks(st); paintText(st, ch); updateCtl();
    clearTimeout(timer);
    if (auto && !st.ask) {
      const ms = Math.max(5500, (st.cap || '').length * 120);
      timer = setTimeout(() => step(1), ms);
    }
  }
  function go(c, s) {
    ci = c; si = s;
    if (si === 0) { for (const el of els.values()) el.remove(); els.clear(); }
    render(si === 0);
    if (opts.onStep) opts.onStep(ci, si);
  }
  function rebuildTo(c, s) { for (const el of els.values()) el.remove(); els.clear(); ci = c; si = s; render(true); }
  function step(d) {
    const ch = chs[ci];
    if (d > 0) {
      if (si < ch.steps.length - 1) { si++; render(false); }
      else {
        prog.done = prog.done || {}; prog.done[ch.id] = 1; saveProg(prog);
        if (ci < chs.length - 1) go(ci + 1, 0); else { location.hash = '#/play'; }
      }
    } else if (d < 0) {
      if (si > 0) { rebuildTo(ci, si - 1); }
      else if (ci > 0) rebuildTo(ci - 1, chs[ci - 1].steps.length - 1);
    }
  }
  root.querySelector('.st-ctl').onclick = e => {
    const b = e.target.closest('button'); if (!b) return; const k = b.dataset.k;
    if (k === 'next') { auto = auto; step(1); }
    if (k === 'prev') step(-1);
    if (k === 'replay') rebuildTo(ci, si === 0 ? 0 : si - 1), setTimeout(() => step(1), 120);
    if (k === 'play') { auto = !auto; render(false); }
  };
  const onKey = e => {
    if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
    if (e.key === 'ArrowRight' && !q('[data-k=next]').disabled) step(1);
    if (e.key === 'ArrowLeft') step(-1);
    if (e.key === ' ') { e.preventDefault(); auto = !auto; render(false); }
  };
  document.addEventListener('keydown', onKey);
  fit(); go(ci, 0);
  return { cleanup() { clearTimeout(timer); ro.disconnect(); document.removeEventListener('keydown', onKey); } };
}
