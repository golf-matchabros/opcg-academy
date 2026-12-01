// 전투·효과 연출 레이어.
// Board.animate()가 이벤트 순서대로 부른다. 보드 DOM은 이미 "행동 후" 상태라서,
// 행동 전 위치(board.geo)로 복제 카드를 띄워 움직이고, 끝나면 지운다. 실제 카드의 transform은 건드리지 않는다.
const COLOR = { red: '#ff4d4d', green: '#2fd27a', blue: '#3fa9ff', purple: '#b07bff', black: '#a7b0c0', yellow: '#ffd54a' };
const escH = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// 카드에 인쇄된 【 】 표기를 그대로 쓴다. 【턴 1회】·【두웅!!×N】은 "언제"가 아니라 조건이라 뺀다.
export function timingTag(text) { for (const m of String(text || '').matchAll(/【([^】]+)】/g)) { const t = m[1].trim(); if (!/^(턴 1회|두웅)/.test(t)) return t; } return ''; }
export const tagHtml = t => t ? '<span class="kw-tag ' + (/카운터/.test(t) ? 'k-counter' : /트리거/.test(t) ? 'k-trigger' : /블로커/.test(t) ? 'k-blocker' : 'k-timing') + '">' + escH(t) + '</span>' : '';
const TIMING = {
  onPlay: '등장 시', activateMain: '기동 메인', main: '메인', whenAttacking: '어택 시', onBlock: '블록 시', onOppAttack: '상대의 어택 시',
  onKO: 'KO 시', onKOByOppEffect: 'KO 시', counter: '카운터', trigger: '트리거', endOfYourTurn: '자신의 턴 종료 시', endOfOppTurn: '상대의 턴 종료 시',
};
const wait = ms => new Promise(r => setTimeout(r, ms));
const ease = 'cubic-bezier(.2,.8,.2,1)';

export class BattleFx {
  constructor(board, img) { this.b = board; this.img = img; this.phantoms = new Map(); }
  get off() { return !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches; }
  get sp() { return this.b.o.speed || 1; }
  ms(n) { return Math.round(n * this.sp); }
  layer() {
    let l = document.querySelector('.fx-layer');
    if (!l) { l = document.createElement('div'); l.className = 'fx-layer'; l.setAttribute('aria-hidden', 'true'); document.body.append(l); }
    return l;
  }
  clear() { document.querySelector('.fx-layer')?.remove(); this.phantoms.clear(); this.b.el?.querySelectorAll('[data-fx-hide]').forEach(n => { n.style.visibility = ''; delete n.dataset.fxHide; }); }
  card(uid) { return uid == null ? null : this.b.cardOf(uid); }
  tint(uid) { const c = this.card(uid); return COLOR[c?.colors?.[0]] || '#ffd54a'; }
  node(uid) { return uid == null ? null : this.b.el.querySelector(`[data-uid="${CSS.escape(String(uid))}"]`); }
  // 카드 중심·크기·회전. 지금 화면(now) 또는 행동 전 위치를 쓴다.
  geo(uid, now = true) {
    const n = now && this.node(uid);
    if (n && n.offsetWidth) { const r = n.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: n.offsetWidth, h: n.offsetHeight, rot: n.classList.contains('rested') ? 90 : 0 }; }
    const g = this.b.geo?.[uid]; if (g) return { ...g };
    const r = this.b.rects?.[uid]; return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height, rot: 0 } : null;
  }
  pileGeo(key) {
    const n = this.b.el.querySelector(`[data-pile="${CSS.escape(key)}"]`); const r = n?.getBoundingClientRect() || this.b.pileRects?.[key];
    return r?.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height, rot: 0 } : null;
  }
  // 복제 카드 하나를 레이어에 띄운다.
  clone(uid, g, cls = '') {
    const c = this.card(uid);
    const el = document.createElement('div'); el.className = 'fx-card ' + cls;
    Object.assign(el.style, { left: g.x - g.w / 2 + 'px', top: g.y - g.h / 2 + 'px', width: g.w + 'px', height: g.h + 'px', '--fx-tint': this.tint(uid) });
    el.innerHTML = c ? `<img alt="" src="${this.img(c)}">` : '<div class="card back"></div>';
    this.layer().append(el); return el;
  }
  hide(uid) { const n = this.node(uid); if (n && !n.dataset.fxHide) { n.dataset.fxHide = '1'; n.style.visibility = 'hidden'; } return n; }
  show(n) { if (n?.dataset.fxHide) { n.style.visibility = ''; delete n.dataset.fxHide; } }
  stamp(x, y, text, kind = '', hold = 700) {
    const s = document.createElement('div'); s.className = 'fx-stamp ' + kind; s.textContent = text;
    Object.assign(s.style, { left: x + 'px', top: y + 'px' }); this.layer().append(s);
    s.animate([{ transform: 'translate(-50%,-50%) scale(2.2) rotate(-8deg)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(.92) rotate(-8deg)', opacity: 1, offset: .25 },
      { transform: 'translate(-50%,-50%) scale(1) rotate(-8deg)', opacity: 1, offset: .8 }, { transform: 'translate(-50%,-62%) scale(1) rotate(-8deg)', opacity: 0 }], { duration: this.ms(hold), easing: 'ease-out', fill: 'forwards' })
      .finished.then(() => s.remove(), () => s.remove());
  }
  burst(x, y, color, kind = 'hit', size = 1) {
    const L = this.layer();
    const ring = document.createElement('div'); ring.className = 'fx-ring ' + kind; Object.assign(ring.style, { left: x + 'px', top: y + 'px', '--fx-tint': color, '--fx-s': size });
    L.append(ring); ring.animate([{ transform: 'translate(-50%,-50%) scale(.2)', opacity: 1 }, { transform: 'translate(-50%,-50%) scale(1.6)', opacity: 0 }], { duration: this.ms(520), easing: 'ease-out', fill: 'forwards' }).finished.then(() => ring.remove(), () => ring.remove());
    if (kind === 'hit' || kind === 'ko') {
      for (const a of [-35, 35]) {
        const sl = document.createElement('div'); sl.className = 'fx-slash'; Object.assign(sl.style, { left: x + 'px', top: y + 'px', '--fx-tint': color, '--fx-s': size });
        L.append(sl);
        sl.animate([{ transform: `translate(-50%,-50%) rotate(${a}deg) scaleX(0)`, opacity: 1 }, { transform: `translate(-50%,-50%) rotate(${a}deg) scaleX(1)`, opacity: 1, offset: .45 }, { transform: `translate(-50%,-50%) rotate(${a}deg) scaleX(1.15)`, opacity: 0 }], { duration: this.ms(420), easing: 'ease-out', fill: 'forwards' }).finished.then(() => sl.remove(), () => sl.remove());
      }
    }
    const n = kind === 'shield' ? 8 : 12;
    for (let i = 0; i < n; i++) {
      const sp = document.createElement('i'); sp.className = 'fx-spark'; Object.assign(sp.style, { left: x + 'px', top: y + 'px', background: color }); L.append(sp);
      const ang = (i / n) * Math.PI * 2 + Math.random() * .5, d = (50 + Math.random() * 60) * size;
      sp.animate([{ transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }, { transform: `translate(calc(-50% + ${Math.cos(ang) * d}px),calc(-50% + ${Math.sin(ang) * d}px)) scale(.2)`, opacity: 0 }], { duration: this.ms(560), easing: 'ease-out', fill: 'forwards' }).finished.then(() => sp.remove(), () => sp.remove());
    }
  }
  shake(el, power = 8) {
    if (!el) return;
    const k = [0, -power, power, -power * .7, power * .5, 0].map(v => ({ translate: `${v}px ${v / 3}px` }));
    el.animate(k, { duration: this.ms(380), easing: 'linear' });
  }
  line(a, b, color, cls = '') {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('class', 'fx-line ' + cls);
    const mx = (a.x + b.x) / 2 + (b.y - a.y) * .12, my = (a.y + b.y) / 2 - (b.x - a.x) * .12;
    svg.innerHTML = `<path d="M${a.x},${a.y} Q${mx},${my} ${b.x},${b.y}" stroke="${color}" pathLength="1"/>`;
    svg.style.setProperty('--fx-tint', color); this.layer().append(svg); return svg;
  }
  dim(on, cls = '') {
    const L = this.layer();
    if (!on) { L.querySelectorAll('.fx-dim').forEach(d => d.animate([{ opacity: 1 }, { opacity: 0 }], { duration: this.ms(220), fill: 'forwards' }).finished.then(() => d.remove(), () => d.remove())); return; }
    const d = document.createElement('div'); d.className = 'fx-dim ' + cls; L.prepend(d);
    d.animate([{ opacity: 0 }, { opacity: 1 }], { duration: this.ms(180), fill: 'forwards' }); return d;
  }

  // ---------- 필드에서 사라진 카드의 자리 지키기 ----------
  phantom(uid) {
    if (this.off || this.phantoms.has(uid)) return;
    const g = this.b.geo?.[uid]; if (!g) return;
    const el = this.clone(uid, g, 'fx-phantom'); el.style.transform = `rotate(${g.rot}deg)`; this.phantoms.set(uid, el);
  }
  dropPhantom(uid) { this.phantoms.get(uid)?.remove(); this.phantoms.delete(uid); }

  // ---------- 어택 선언: 몸을 일으켜 목표를 노린다 ----------
  async declare(attacker, target) {
    const a = this.geo(attacker, false), t = this.geo(target);
    if (this.off || !a || !t) return;
    const real = this.hide(attacker), color = '#ff4d5e';
    const el = this.clone(attacker, a, 'fx-hero');
    const dx = (t.x - a.x) * .18, dy = (t.y - a.y) * .18;
    const ln = this.line(a, t, color, 'fx-aim');
    const ret = this.node(attacker)?.classList.contains('rested') ? 90 : a.rot;
    const anim = el.animate([
      { transform: `translate(0,0) rotate(${a.rot}deg) scale(1)` },
      { transform: `translate(${-dx * .4}px,${-dy * .4 - 6}px) rotate(${a.rot}deg) scale(1.14)`, offset: .3 },
      { transform: `translate(${dx}px,${dy}px) rotate(${a.rot}deg) scale(1.18)`, offset: .62 },
      { transform: `translate(${dx}px,${dy}px) rotate(${a.rot}deg) scale(1.18)`, offset: .8 },
      { transform: `translate(0,0) rotate(${ret}deg) scale(1)` },
    ], { duration: this.ms(900), easing: ease, fill: 'forwards' });
    this.reticle(t);
    setTimeout(() => this.stamp(a.x, a.y - a.h * .55, '어택!', 'atk', 760), this.ms(260));
    await anim.finished.catch(() => {});
    el.remove(); this.show(real);
    ln.animate([{ opacity: 1 }, { opacity: 0 }], { duration: this.ms(260), fill: 'forwards' }).finished.then(() => ln.remove(), () => ln.remove());
  }
  reticle(t) {
    const r = document.createElement('div'); r.className = 'fx-reticle'; Object.assign(r.style, { left: t.x + 'px', top: t.y + 'px', width: Math.max(t.w, t.h) * 1.1 + 'px', height: Math.max(t.w, t.h) * 1.1 + 'px' });
    this.layer().append(r);
    r.animate([{ transform: 'translate(-50%,-50%) scale(1.8) rotate(-90deg)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1) rotate(0)', opacity: 1, offset: .35 }, { transform: 'translate(-50%,-50%) scale(1) rotate(30deg)', opacity: 1, offset: .85 }, { transform: 'translate(-50%,-50%) scale(.9) rotate(45deg)', opacity: 0 }], { duration: this.ms(1000), easing: 'ease-out', fill: 'forwards' })
      .finished.then(() => r.remove(), () => r.remove());
  }

  // ---------- 블록: 블로커가 뛰어들어 막는다 ----------
  async block(blocker, attacker) {
    const k = this.geo(blocker), a = this.geo(attacker);
    if (this.off || !k) return;
    const real = this.hide(blocker), color = '#3fb6ff';
    const el = this.clone(blocker, k, 'fx-hero fx-guard');
    const dx = a ? (a.x - k.x) * .22 : 0, dy = a ? (a.y - k.y) * .22 : -20;
    const ln = a && this.line(k, a, color, 'fx-aim');
    const r0 = this.b.geo?.[blocker]?.rot ?? 0;
    const anim = el.animate([
      { transform: `translate(0,0) rotate(${r0}deg) scale(1)` },
      { transform: `translate(${dx}px,${dy}px) rotate(0deg) scale(1.22)`, offset: .4 },
      { transform: `translate(${dx}px,${dy}px) rotate(0deg) scale(1.22)`, offset: .75 },
      { transform: `translate(0,0) rotate(${k.rot}deg) scale(1)` },
    ], { duration: this.ms(860), easing: ease, fill: 'forwards' });
    setTimeout(() => { this.burst(k.x + dx, k.y + dy, color, 'shield', 1.2); this.stamp(k.x + dx, k.y + dy - k.h * .6, '블록!', 'blk', 760); }, this.ms(320));
    await anim.finished.catch(() => {});
    el.remove(); this.show(real); ln?.remove();
  }

  // ---------- 배틀: 공격 카드가 실제로 날아가 부딪친다 ----------
  async strike(e) {
    const a = this.geo(e.attacker), t = this.geo(e.target) || this.b.geo?.[e.target];
    if (this.off || !a || !t) return;
    const real = this.hide(e.attacker), tReal = this.node(e.target), tEl = this.phantoms.get(e.target) || tReal;
    const el = this.clone(e.attacker, a, 'fx-hero fx-charge');
    const vx = t.x - a.x, vy = t.y - a.y, len = Math.hypot(vx, vy) || 1;
    // 공격 카드 앞면이 대상 카드 가장자리에 닿는 지점에서 멈춘다(대상이 가려지지 않게).
    const gap = (Math.max(a.w, a.h) * .6 + Math.max(t.w, t.h) * .5) * .82;
    const stop = Math.max(0, 1 - gap / len);
    const ang = Math.atan2(vy, vx) * 180 / Math.PI;
    const tilt = Math.max(-18, Math.min(18, (ang - 90 * Math.sign(vy || 1)) * .2));
    const dur = this.ms(1050);
    const anim = el.animate([
      { transform: `translate(0,0) rotate(${a.rot}deg) scale(1)` },
      { transform: `translate(${-vx * .06}px,${-vy * .06}px) rotate(${tilt}deg) scale(1.16)`, offset: .22 },
      { transform: `translate(${vx * stop}px,${vy * stop}px) rotate(${tilt}deg) scale(1.22)`, offset: .42, easing: 'ease-out' },
      { transform: `translate(${vx * (stop - .08)}px,${vy * (stop - .08)}px) rotate(${tilt}deg) scale(1.12)`, offset: .58 },
      { transform: `translate(${vx * (stop - .08)}px,${vy * (stop - .08)}px) rotate(${tilt}deg) scale(1.12)`, offset: .7 },
      { transform: `translate(0,0) rotate(${a.rot}deg) scale(1)` },
    ], { duration: dur, easing: 'cubic-bezier(.5,0,.3,1)', fill: 'forwards' });
    const trail = this.line(a, t, '#ff7a45', 'fx-trail');
    await wait(dur * .4);
    const edge = Math.max(t.w, t.h) * .42, hitX = t.x - vx / len * edge, hitY = t.y - vy / len * edge;
    this.flash(hitX, hitY, e.win ? '#ffb199' : '#bfe9ff');
    this.burst(hitX, hitY, e.win ? '#ff5d3a' : '#7fd3ff', e.win ? 'hit' : 'shield', 1.4);
    this.shake(tEl, e.win ? 12 : 6); this.shake(this.b.el, e.win ? 5 : 2);
    if (e.win) tEl?.classList.add('fx-hurt');
    this.versus(e);
    await anim.finished.catch(() => {});
    el.remove(); this.show(real); trail.remove(); tEl?.classList.remove('fx-hurt');
  }
  flash(x, y, color) {
    const f = document.createElement('div'); f.className = 'fx-flash'; Object.assign(f.style, { left: x + 'px', top: y + 'px', '--fx-tint': color }); this.layer().append(f);
    f.animate([{ transform: 'translate(-50%,-50%) scale(.3)', opacity: 1 }, { transform: 'translate(-50%,-50%) scale(1.2)', opacity: .9, offset: .3 }, { transform: 'translate(-50%,-50%) scale(1.8)', opacity: 0 }], { duration: this.ms(380), easing: 'ease-out', fill: 'forwards' }).finished.then(() => f.remove(), () => f.remove());
  }
  versus(e) {
    const r = this.b.el.getBoundingClientRect();
    const v = document.createElement('div'); v.className = 'fx-versus ' + (e.win ? 'win' : 'lose');
    const leader = this.b.G?.players?.some(P => P.leader === e.target);
    v.innerHTML = `<span class="ap">${e.ap ?? ''}</span><b>VS</b><span class="tp">${e.tp ?? ''}</span><em>${e.win ? (leader ? '리더 적중' : '격파') : '막아 냈다'}</em>`;
    Object.assign(v.style, { left: r.left + r.width / 2 + 'px', top: r.top + r.height / 2 + 'px' }); this.layer().append(v);
    v.animate([{ transform: 'translate(-50%,-50%) scale(.4)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1.08)', opacity: 1, offset: .18 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: .8 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 0 }], { duration: this.ms(1150), easing: 'ease-out', fill: 'forwards' })
      .finished.then(() => v.remove(), () => v.remove());
  }

  // ---------- KO: 카드가 깨져 흩어진다 ----------
  async ko(uid, owner) {
    const g = this.b.geo?.[uid];
    const ph = this.phantoms.get(uid); this.dropPhantom(uid);
    if (this.off || !g) return;
    const c = this.card(uid), src = c ? this.img(c) : '';
    const pieces = [['0 0,55% 0,45% 50%,0 60%', -1, -1], ['55% 0,100% 0,100% 45%,45% 50%', 1, -1], ['0 60%,45% 50%,50% 100%,0 100%', -1, 1], ['45% 50%,100% 45%,100% 100%,50% 100%', 1, 1]];
    const L = this.layer(); const all = [];
    this.burst(g.x, g.y, '#ff3b3b', 'ko', 1.3);
    for (const [poly, sx, sy] of pieces) {
      const p = document.createElement('div'); p.className = 'fx-card fx-shard';
      Object.assign(p.style, { left: g.x - g.w / 2 + 'px', top: g.y - g.h / 2 + 'px', width: g.w + 'px', height: g.h + 'px', clipPath: `polygon(${poly})` });
      p.innerHTML = src ? `<img alt="" src="${src}">` : '<div class="card back"></div>'; L.append(p);
      all.push(p.animate([{ transform: `rotate(${g.rot}deg)`, opacity: 1, filter: 'brightness(1.8)' }, { transform: `rotate(${g.rot}deg)`, opacity: 1, filter: 'brightness(1) grayscale(.6)', offset: .15 },
        { transform: `translate(${sx * (40 + Math.random() * 30)}px,${sy * (30 + Math.random() * 30) + 40}px) rotate(${g.rot + sx * (20 + Math.random() * 25)}deg)`, opacity: 0, filter: 'grayscale(1)' }], { duration: this.ms(780), easing: 'cubic-bezier(.3,.1,.6,1)', fill: 'forwards' }).finished.then(() => p.remove(), () => p.remove()));
    }
    ph?.remove();
    this.stamp(g.x, g.y, 'KO!', 'ko', 900);
    await wait(this.ms(560));
    const tr = this.pileGeo(`trash${owner}`); if (tr) this.burst(tr.x, tr.y, '#ff6b6b', 'shield', .6);
    await Promise.all(all);
  }

  // ---------- 리더가 맞음: 화면 가장자리가 붉게 ----------
  async damage(p, leaderUid) {
    if (this.off) return;
    const lg = leaderUid && this.geo(leaderUid);
    if (lg) { this.burst(lg.x, lg.y, '#ff4040', 'hit', 1.5); this.shake(this.node(leaderUid), 12); }
    const v = document.createElement('div'); v.className = 'fx-vignette ' + (p === this.b.me ? 'me' : 'op'); this.layer().append(v);
    v.animate([{ opacity: 0 }, { opacity: 1, offset: .2 }, { opacity: 0 }], { duration: this.ms(700), fill: 'forwards' }).finished.then(() => v.remove(), () => v.remove());
    this.shake(this.b.el, 6);
  }

  // ---------- 이벤트·트리거·카운터 이벤트: 카드 컷인 ----------
  async cutIn(uid, kind, from) {
    const c = this.card(uid); if (this.off || !c) return;
    const label = { event: '이벤트 사용', counter: '카운터 사용', trigger: '트리거 발동', stage: '스테이지 등장' }[kind] || '효과';
    const tag = kind === 'trigger' ? '트리거' : kind === 'counter' ? '카운터' : timingTag(c.text) || '';
    const tint = this.tint(uid), L = this.layer(), vw = innerWidth, vh = innerHeight;
    const h = Math.min(vh * .5, 380, vw * .62 / .716), w = h * .716;
    const start = from || this.pileGeo(`hand${this.b.me}`) || { x: vw / 2, y: vh, w: w * .4, h: h * .4 };
    this.dim(true);
    const rays = document.createElement('div'); rays.className = 'fx-rays'; rays.style.setProperty('--fx-tint', tint); Object.assign(rays.style, { left: vw / 2 + 'px', top: vh / 2 + 'px', width: h * 2.2 + 'px', height: h * 2.2 + 'px' }); L.append(rays);
    rays.animate([{ transform: 'translate(-50%,-50%) scale(.3) rotate(0)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1) rotate(40deg)', opacity: 1, offset: .25 }, { transform: 'translate(-50%,-50%) scale(1.05) rotate(110deg)', opacity: 1, offset: .8 }, { transform: 'translate(-50%,-50%) scale(1.1) rotate(140deg)', opacity: 0 }], { duration: this.ms(1500), fill: 'forwards' });
    const el = document.createElement('div'); el.className = 'fx-card fx-cut'; el.style.setProperty('--fx-tint', tint);
    Object.assign(el.style, { left: vw / 2 - w / 2 + 'px', top: vh / 2 - h / 2 + 'px', width: w + 'px', height: h + 'px' });
    el.innerHTML = `<img alt="" src="${this.img(c)}">`; L.append(el);
    const sx = start.w / w, dx = start.x - vw / 2, dy = start.y - vh / 2;
    const tr = this.pileGeo(`trash${this.b.G?.cards?.[uid]?.owner ?? this.b.me}`) || { x: vw / 2, y: vh, w: 40 };
    const ex = tr.x - vw / 2, ey = tr.y - vh / 2, es = (tr.w || 40) / w;
    const anim = el.animate([
      { transform: `translate(${dx}px,${dy}px) scale(${sx}) rotateY(180deg)`, opacity: .6 },
      { transform: 'translate(0,0) scale(1.08) rotateY(0deg)', opacity: 1, offset: .24, easing: 'ease-out' },
      { transform: 'translate(0,0) scale(1) rotateY(0deg)', opacity: 1, offset: .32 },
      { transform: 'translate(0,0) scale(1.02) rotateY(0deg)', opacity: 1, offset: .78 },
      { transform: `translate(${ex}px,${ey}px) scale(${es}) rotate(12deg)`, opacity: .2 },
    ], { duration: this.ms(1500), easing: 'cubic-bezier(.4,0,.3,1)', fill: 'forwards' });
    const rib = document.createElement('div'); rib.className = 'fx-ribbon ' + kind; rib.style.setProperty('--fx-tint', tint);
    rib.innerHTML = `<small>${tagHtml(tag)}${label}</small><b>${escH(c.name)}</b>`;
    Object.assign(rib.style, { left: vw / 2 + 'px', top: Math.min(vh - 40, vh / 2 + h / 2 + 8) + 'px' }); L.append(rib);
    rib.animate([{ transform: 'translate(-50%,0) scaleX(0)', opacity: 0 }, { transform: 'translate(-50%,0) scaleX(1)', opacity: 1, offset: .28 }, { transform: 'translate(-50%,0) scaleX(1)', opacity: 1, offset: .78 }, { transform: 'translate(-50%,0) scaleX(1)', opacity: 0 }], { duration: this.ms(1500), fill: 'forwards' });
    setTimeout(() => this.burst(vw / 2, vh / 2, tint, 'shield', 2), this.ms(360));
    await anim.finished.catch(() => {});
    el.remove(); rays.remove(); rib.remove(); this.dim(false);
    if (tr.w) this.burst(tr.x, tr.y, tint, 'shield', .6);
  }

  // ---------- 캐릭터 카운터: 손패 카드가 날아가 힘을 보탠다 ----------
  async counter(e) {
    const t = this.geo(e.target), c = this.card(e.uid);
    if (this.off || !t || !c) return;
    const from = this.geo(e.uid, false) || this.pileGeo(`hand${this.b.G?.cards?.[e.uid]?.owner ?? this.b.me}`); if (!from) return;
    const el = this.clone(e.uid, from, 'fx-hero fx-boost');
    const dx = t.x - from.x, dy = t.y - from.y;
    const anim = el.animate([
      { transform: 'translate(0,0) scale(1)', opacity: 1 },
      { transform: `translate(${dx * .15}px,${dy * .15 - 40}px) scale(1.25)`, opacity: 1, offset: .35 },
      { transform: `translate(${dx}px,${dy}px) scale(.55)`, opacity: .9, offset: .8 },
      { transform: `translate(${dx}px,${dy}px) scale(.2)`, opacity: 0 },
    ], { duration: this.ms(820), easing: ease, fill: 'forwards' });
    setTimeout(() => { this.burst(t.x, t.y, '#3ddc97', 'shield', 1.1); this.stamp(t.x, t.y - t.h * .45, `+${e.amount}`, 'buff', 800); }, this.ms(640));
    await anim.finished.catch(() => {}); el.remove();
    await wait(this.ms(200));
  }

  // ---------- 카드 효과 발동: 그 카드가 빛나며 커진다 ----------
  async ability(uid, timing, srcText) {
    const c = this.card(uid); if (this.off || !c || c.type === 'event') return;
    const g = this.geo(uid); if (!g) return;
    const tint = this.tint(uid), L = this.layer();
    const aura = document.createElement('div'); aura.className = 'fx-aura'; aura.style.setProperty('--fx-tint', tint);
    Object.assign(aura.style, { left: g.x + 'px', top: g.y + 'px', width: Math.max(g.w, g.h) * 2.2 + 'px', height: Math.max(g.w, g.h) * 2.2 + 'px' }); L.append(aura);
    aura.animate([{ transform: 'translate(-50%,-50%) scale(.3) rotate(0)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1) rotate(60deg)', opacity: 1, offset: .3 }, { transform: 'translate(-50%,-50%) scale(1.1) rotate(140deg)', opacity: 0 }], { duration: this.ms(1000), fill: 'forwards' }).finished.then(() => aura.remove(), () => aura.remove());
    const real = this.hide(uid);
    const el = this.clone(uid, g, 'fx-hero fx-glow');
    const lift = Math.min(1.6, 150 / Math.max(g.w, 1) + .2);
    const up = g.y > innerHeight * .5 ? -g.h * .35 : g.h * .35;
    const anim = el.animate([
      { transform: `translate(0,0) rotate(${g.rot}deg) scale(1)` },
      { transform: `translate(0,${up}px) rotate(0deg) scale(${lift})`, offset: .3, easing: 'ease-out' },
      { transform: `translate(0,${up}px) rotate(0deg) scale(${lift})`, offset: .75 },
      { transform: `translate(0,0) rotate(${g.rot}deg) scale(1)` },
    ], { duration: this.ms(1000), easing: ease, fill: 'forwards' });
    const tag = timingTag(srcText) || TIMING[timing] || '';
    setTimeout(() => this.plate(g.x, g.y + up + (up < 0 ? -1 : 1) * g.h * lift * .62, tag, c.name), this.ms(240));
    await anim.finished.catch(() => {}); el.remove(); this.show(real);
  }

  plate(x, y, tag, name) {
    const p = document.createElement('div'); p.className = 'fx-plate'; p.innerHTML = tagHtml(tag) + '<b>' + escH(name) + '</b>';
    Object.assign(p.style, { left: x + 'px', top: y + 'px' }); this.layer().append(p);
    p.animate([{ transform: 'translate(-50%,-50%) translateY(8px)', opacity: 0 }, { transform: 'translate(-50%,-50%)', opacity: 1, offset: .2 }, { transform: 'translate(-50%,-50%)', opacity: 1, offset: .85 }, { transform: 'translate(-50%,-50%) translateY(-6px)', opacity: 0 }], { duration: this.ms(900), easing: 'ease-out', fill: 'forwards' })
      .finished.then(() => p.remove(), () => p.remove());
  }
  // ---------- 캐릭터 등장: 착지 충격파 ----------
  async enter(uid) {
    const g = this.geo(uid); if (this.off || !g) return;
    const n = this.node(uid);
    n?.animate([{ scale: '1.35', filter: 'brightness(1.8)' }, { scale: '.96', filter: 'brightness(1.1)', offset: .55 }, { scale: '1', filter: 'none' }], { duration: this.ms(420), easing: 'ease-out' });
    setTimeout(() => this.burst(g.x, g.y + g.h * .3, this.tint(uid), 'land', 1.1), this.ms(220));
    await wait(this.ms(420));
  }
}
