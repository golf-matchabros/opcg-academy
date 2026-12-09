// 대전 보드 UI: 상태 렌더 + 클릭 조작 + 효과 연출(이동/파워/어택 화살표/효과 해설 배너)
import * as E from '../engine/core.js?v=202612121600';
import { explainAbility, actionText, explainCard, filterText } from '../engine/explain.js?v=202612020300';
import { easySentence, glossify } from './easy.js?v=202612020300';
import { evalPlay, roleOf } from './coach.js?v=202612020300';
import { EffectReader, collectEffects } from './effect-reader.js?v=202612020300';
import { donArea, attachedDon } from './don.js?v=202612020300';
import { mountTableKit } from './table-cosmetics.js?v=202612020300';
import { tableTutor, visibleTutorCard } from './table-tutor.js?v=202612020300';
import { cardMentor, mentorHtml } from './card-mentor.js?v=202612020300';
import { buildCardSheet } from './card-sheet.js?v=202612110800';
import { BattleFx, timingTag, tagHtml } from './battle-fx.js?v=202612020300';

const KW_LABEL = { blocker: '블로커', rush: '속공', rushCharacter: '속공(캐)', doubleAttack: '더블', banish: '배니시', unblockable: '블록불가' };
const KW_TIP = { blocker: '블로커: 상대가 어택하면 이 캐릭터를 눕혀서 대신 막을 수 있어요', rush: '속공: 나온 턴에 바로 어택할 수 있어요', rushCharacter: '속공(캐릭터): 나온 턴에 상대 캐릭터만 어택할 수 있어요', doubleAttack: '더블 어택: 리더를 맞히면 라이프 2장', banish: '배니시: 맞은 라이프가 트래시로 (트리거 불가)', unblockable: '블록 불가: 블로커로 막을 수 없어요' };
const PHASE = { mulligan: '멀리건', refresh: '리프레시', draw: '드로우', don: '두웅!!', main: '메인', endPending: '엔드', over: '게임 종료' };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const firstPersonalTurn = (G, p) => (G.players[p].turnsTaken ?? (G.turn <= 2 ? 1 : 2)) === 1;
const IMGV = 'official-sample-1';
export function imgSrc(c) { return c ? `${c.thumb || c.img}?v=${IMGV}` : ''; }
const imgHi = c => c ? `img/m/${c.no}.webp?v=${IMGV}` : '';
export function imgBig(c) { return c ? `img/m/${c.no}.webp?v=${IMGV}` : ''; }
export function imgFallback(el, c) { el.onerror = () => { el.onerror = null; if (c && c.src) el.src = c.src; }; }

// The same glyph and word travel together in the legend, card captions and prompts.
const MARK = {legal:['○','행동 가능'], effect:['◇','효과 가능'], recommended:['★','추천'], target:['◎','대상'], selected:['✓','선택됨'], lesson:['⚑','레슨']};
const mark = key => '<span class="bl-mark bl-'+key+'"><b aria-hidden="true">'+MARK[key][0]+'</b> '+MARK[key][1]+'</span>';
const whyButton = '<button type="button" class="tutor-why" aria-label="선택 이유 보기" aria-haspopup="dialog">왜?</button>';
const legend = '<div class="bl-legend" role="group" aria-label="보드 표시 안내"><strong>보드 표시</strong>'+Object.keys(MARK).map(mark).join('')+'</div>';
let boardSequence=0;
export class Board {
  // opts: { me, mode:'practice'|'ai'|'demo'|'lesson'|'online'|'hotseat', send(action) -> Promise, onCardInfo(no), speed, panel:Element }
  constructor(root, db, opts) {
    this.boardId = ++boardSequence; this.root = root; this.db = db; this.o = Object.assign({ me: 0, speed: 1, slow: false }, opts);
    this.G = null; this.sel = null; this.picks = []; this.rects = {}; this.geo = {}; this.busy = false; this.sending = false; this.revision = 0; this.destroyed = false;
    this.fx = new BattleFx(this, imgHi);
    // The selected match is the source of truth, never a previous match's helper setting.
    const practice = this.o.mode === 'practice';
    this.o.coach = practice && this.o.tableTutor === true;
    this.o.assist = this.o.coach;
    const reader = '<section class="effect-reader" aria-label="효과 읽기"></section>';
    const archive = practice && !this.o.coach;
    const settings = '<details class="board-settings"><summary>화면 설정</summary><div class="board-setting-controls">';
    root.innerHTML = `<div class="play-wrap${practice ? ' practice-flow' : ''}"><div class="board"></div><aside class="panel">${archive ? '<details class="effect-archive"><summary>효과 기록</summary>'+reader+'</details>' : reader}<div class="assist"></div><div class="preview" style="display:none"></div>${settings}<div class="sizebar">카드 크기 <button data-sz="s">작게</button><button data-sz="m">보통</button></div><div class="sizebar">확대 보기 <button class="zm">${localStorage.getItem('zoom') === '0' ? '꺼짐' : '켜짐'}</button></div><button class="ghost sp">연출 속도: 보통</button></div></details><details class="match-log"><summary>대전 로그</summary><div class="log"></div><button type="button" class="ghost lg">로그 지우기</button></details></aside></div>`;
    this.el = root.querySelector('.board');
    this.seatKits = mountTableKit(this.el, {me: this.me, mode: this.o.mode, kits: this.o.kits, preview: this.o.mode === 'demo'});
    this.asEl = root.querySelector('.assist'); this.pvEl = root.querySelector('.preview');
    this.el.addEventListener('mouseover', e => { const n = e.target.closest('[data-uid]'); if (n && n.dataset.uid !== this._hov) { this._hov = n.dataset.uid; this.preview(n.dataset.uid); } });
    this.el.addEventListener('mouseleave', () => { this._hov = null; this.pvEl.style.display = 'none'; this.hideZoom(); });
    // 카드 크기
    const applySz = (v) => { if (v !== 's') v = 'm'; document.body.classList.remove('sz-s', 'sz-l'); if (v !== 'm') document.body.classList.add('sz-' + v); localStorage.setItem('cardsize', v); root.querySelectorAll('[data-sz]').forEach(b => b.classList.toggle('on', b.dataset.sz === v)); };
    applySz(localStorage.getItem('cardsize') || 'm');
    root.querySelectorAll('[data-sz]').forEach(b => b.onclick = () => { applySz(b.dataset.sz); this.render(); });
    root.querySelector('.zm').onclick = (e) => { const on = localStorage.getItem('zoom') === '0'; localStorage.setItem('zoom', on ? '1' : '0'); e.target.textContent = on ? '켜짐' : '꺼짐'; if (!on) this.hideZoom(); };
    // 확대 보기: 카드에 마우스를 올리면 크게
    this.el.addEventListener('mousemove', e => {
      if (this.busy || this.menu || this.inspectDialog?.open || localStorage.getItem('zoom') === '0') { this.hideZoom(); return; }
      const n = e.target.closest('[data-uid]'); const c = n && n.dataset.uid && !n.closest('.pick-panel') && this.cardOf(n.dataset.uid);
      if (!c) { this.hideZoom(); return; }
      if (!this.zoomEl) { this.zoomEl = document.createElement('div'); this.zoomEl.className = 'zoom'; this.zoomEl.innerHTML = '<img>'; document.body.appendChild(this.zoomEl); }
      const im = this.zoomEl.querySelector('img');
      if (this.zoomEl.dataset.no !== c.no) { this.zoomEl.dataset.no = c.no; im.src = imgHi(c); const big = new Image(); big.onload = () => { if (this.zoomEl && this.zoomEl.dataset.no === c.no) im.src = big.src; }; big.src = imgBig(c); }
      this.zoomEl.style.display = '';
      const w = this.zoomEl.offsetWidth || 320, h = this.zoomEl.offsetHeight || 450;
      const br = this.el.getBoundingClientRect(), nr = n.getBoundingClientRect();
      const left = Math.max(8,br.left), right = Math.min(window.innerWidth-8,br.right), top = Math.max(8,br.top), bottom = Math.min(window.innerHeight-8,br.bottom);
      const x = nr.right + 12 + w <= right ? nr.right + 12 : nr.left - 12 - w;
      if (x < left || bottom-top < h) { this.hideZoom(); return; }
      const y = Math.max(top, Math.min(bottom-h, e.clientY-h/2));
      this.zoomEl.style.left = x + 'px'; this.zoomEl.style.top = y + 'px';
    });
    this.reader = new EffectReader(root.querySelector('.effect-reader'));
    const panel = root.querySelector('.panel');
    this.readerLayout = window.matchMedia('(max-width:760px)');
    this.placeReader = () => {
      if (archive) return; // Quiet practice keeps read-only results folded, including on mobile.
      if (this.readerLayout.matches) this.el.before(this.reader.el);
      else panel.prepend(this.reader.el);
    };
    this.placeReader(); this.readerLayout.addEventListener('change',this.placeReader);
    this.logEl = root.querySelector('.log');
    root.querySelector('.lg').onclick = () => { this.logEl.textContent = ''; };
    root.querySelector('.sp').onclick = (e) => { const s = [1, 1.8, 0.5]; const n = ['보통', '천천히', '빠르게']; this.spi = ((this.spi || 0) + 1) % 3; this.o.speed = s[this.spi]; e.target.textContent = '연출 속도: ' + n[this.spi]; };
    this.el.addEventListener('click', e => this.onClick(e));
    this.el.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-trash]')) { e.preventDefault(); e.target.click(); } });
    document.addEventListener('click', this._docClick = (e) => { if (this.menu && !this.menu.contains(e.target)) { const t = e.target.closest?.('[data-uid]'); this._retap = t && t.dataset.uid === this.menuUid && this.el.contains(t) ? { uid: this.menuUid, run: this.menuPrimary, rev: this.revision } : null; this.closeMenu(); } }, true);
  }
  hideZoom() { if (this.zoomEl) this.zoomEl.style.display = 'none'; }
  destroy() { this.destroyed = true; this.fx?.clear(); this.tutorDialog?.close(); this.inspectDialog?.close(); this.reader.close(); this.readerLayout.removeEventListener('change',this.placeReader); document.removeEventListener('click', this._docClick, true); this.closeMenu(); if (this.zoomEl) { this.zoomEl.remove(); this.zoomEl = null; } }
  get me() { return this.o.me; }
  get tutoring() { return this.o.mode === 'practice' && this.o.tableTutor === true && !this.observing; }
  get plainPractice() { return this.o.mode === 'practice' && !this.o.tableTutor; }
  get observing() { return this.o.mode === 'demo' || !!this.G?.ai?.[this.me]; }
  C(no) { return this.db.cards.get(no); }
  cardOf(uid) { return visibleTutorCard(this.G,this.db,this.me,uid); }

  // ---------- 렌더 ----------
  captureRects() {
    this.rects = {}; this.geo = {};
    this.el.querySelectorAll('[data-uid]').forEach(n => { const r = n.getBoundingClientRect(); this.rects[n.dataset.uid] = r; if (n.offsetWidth) this.geo[n.dataset.uid] = { x: r.left + r.width / 2, y: r.top + r.height / 2, w: n.offsetWidth, h: n.offsetHeight, rot: n.classList.contains('rested') ? 90 : 0 }; });
    this.pileRects = {};
    this.el.querySelectorAll('[data-pile]').forEach(n => { this.pileRects[n.dataset.pile] = n.getBoundingClientRect(); });
  }
  render() {
    const G = this.G; if (!G) return;
    this.tutorDialog?.close();
    const me = this.me, op = 1 - me;
    const legal = this.isMyMain() ? E.legalMain(G, this.db, me) : { play: [], attack: [], activate: [] };
    legal.activate = legal.activate.filter(a => !a.event); // A timing the engine cannot verify is not a main action.
    legal.attack = legal.attack.filter(uid => E.attackTargets(G, this.db, uid).length);
    this.legal = legal;
    const pend = G.pending && G.pending.p === me && !this.observing ? G.pending : null;
    const optSet = new Set(this.sel?.mode === 'replace' ? G.players[me].chars : pend?.options || []);
    if (!this.tutoring && this.o.coach && this.o.assist && this.isMyMain()) this.computePlan(); else this.plan = null;
    if (this.tutoring) { this.rec = null; if (this.asEl) this.asEl.textContent = ''; }
    else this.computeAssist(pend);
    const atkTargets = this.sel?.mode === 'attack' ? new Set(E.attackTargets(G, this.db, this.sel.uid)) : new Set();
    const stem = uid => 'bl-'+this.boardId+'-'+esc(uid);
    // Labels live in their own row: rotated field cards and enlarged hands keep their frames.
    const marks = this.plainPractice ? ['target','selected'] : Object.keys(MARK);
    const caption = uid => !this.cardOf(uid) ? '' : '<label class="bl-caption" id="'+stem(uid)+'-caption" for="'+stem(uid)+'">'+marks.map(mark).join('')+'</label>';
    const cardHtml = (uid, extra = '') => {
      const i = G.cards[uid];
      if (!i || i.hidden) return `<div class="card back" data-uid="${uid}"></div>`;
      const c = this.C(i.no);
      const onField = ['leader', 'chars', 'stage'].includes(i.zone) || G.players[i.owner].leader === uid;
      let cls = 'card';
      if (i.rested && onField) cls += ' rested';
      if (!this.plainPractice && !this.sel && (legal.play.includes(uid) || legal.attack.includes(uid) || legal.activate.some(x => x.uid === uid) || (legal.attachDon && i.owner === me && (G.players[me].leader === uid || i.zone === 'chars')))) cls += ' can';
      if (optSet.has(uid)) cls += ' opt';
      if (this.picks.includes(uid) || this.sel?.uid === uid) cls += ' picked';
      if (!this.plainPractice && !this.sel && legal.activate.some(x => x.uid === uid)) cls += ' bl-activatable';
      if (atkTargets.has(uid)) cls += ' opt atk';
      let badges = '';
      if (i.zone === 'hand' && pend && pend.type === 'counter' && optSet.has(uid)) badges += `<div class="cb">${c.type === 'event' ? '이벤트' : '+' + c.counter}</div>`;
      if (!this.sel && this.rec && this.rec.includes(uid)) cls += ' rec';
      if (onField && c.type !== 'stage') {
        const pw = E.power(G, this.db, uid), bp = c.power || 0;
        badges += `<div class="pw ${pw > bp ? 'up' : pw < bp ? 'down' : ''}">${pw}</div>`;
        const kws = Object.keys(KW_LABEL).filter(k => E.hasKw(G, this.db, uid, k));
        if (kws.length) badges += `<div class="kw">${kws.map(k => `<span${this.plainPractice ? '' : ' data-tip="'+esc(KW_TIP[k] || '')+'"'}>${KW_LABEL[k]}</span>`).join('')}</div>`;
      }
      const explainDefense = this.o.assist && i.owner === me && ((pend?.type === 'counter' && i.zone === 'hand') || (pend?.type === 'block' && i.zone === 'chars'));
      const locked = this.busy || this.sending || (pend && !optSet.has(uid) && !explainDefense) || (this.sel && !optSet.has(uid) && !atkTargets.has(uid));
      return `<button type="button" ${locked && !(onField && i.owner===op) ? 'disabled' : ''} class="${cls}" id="${stem(uid)}" aria-describedby="${stem(uid)}-caption" ${pend && ['target','search'].includes(pend.type) && optSet.has(uid) ? `aria-pressed="${this.picks.includes(uid)}"` : ''} data-uid="${uid}" aria-label="${esc(c.name)}" title="${esc(c.name)}"><img alt="" src="${imgHi(c)}" data-src2="${c.src}" loading="lazy">${badges}${this.coachTags(uid)}${extra}</button>`;
    };
    const lifeHtml = (P, p) => `<div class="life" data-pile="life${p}" ${this.plainPractice ? '' : 'data-tip="라이프: 리더가 맞으면 1장씩 손패로 가요. 0장일 때 한 번 더 맞으면 패배!"'}><div class="stack">${P.life.map((l, k) => { const c = l.faceUp && !l.hidden && this.cardOf(l.uid); return c ? `<div class="lc face-up" style="top:${k * 8}px" data-life="${p}" title="공개 라이프: ${esc(c.name)}"><img alt="${esc(c.name)}" src="${esc(imgHi(c))}"></div>` : `<div class="lc back" data-facedown style="top:${k * 8}px" data-life="${p}" title="비공개 라이프"></div>`; }).join('')}</div><div class="num">${P.life.length}</div><div class="zlabel" data-z="life">라이프</div></div>`;
    const fieldSlot = uid => {
      const card = G.cards[uid];
      const attached = card && !card.hidden && card.don > 0 ? attachedDon(uid, card.don, esc(this.C(card.no).name)) : '';
      return `<div class="field-piece${attached ? ' with-don' : ''}"><div class="slot">${cardHtml(uid)}</div>${attached}${caption(uid)}</div>`;
    };
    const pileHtml = (P, p) => {
      const top = P.trash[P.trash.length - 1]; const tc = top && G.cards[top] && !G.cards[top].hidden ? this.C(G.cards[top].no) : null;
      return `<div class="zone"><div><div class="pile deck-pile" data-pile="deck${p}" aria-label="${esc(P.name)} 덱 ${P.deck.length}장"${P.deck.length ? '' : ' data-empty'}><b class="pile-n">${P.deck.length}</b></div><div class="zlabel" data-z="deck">덱</div></div><div><div class="pile trash" data-pile="trash${p}" data-trash="${p}" role="button" tabindex="0" aria-label="${esc(P.name)} 트래시 ${P.trash.length}장 보기">${tc ? `<img src="${imgHi(tc)}">` : ''}<b>${P.trash.length}</b></div><div class="zlabel" data-z="trash">트래시</div></div></div>`;
    };
    const fieldRow = (p) => {
      const P = G.players[p];
      return `<div class="frow">${lifeHtml(P, p)}<div>${fieldSlot(P.leader)}<div class="zlabel" data-z="leader">리더</div></div>
        <div class="stage-zone">${P.stage ? fieldSlot(P.stage) + '<div class="zlabel" data-z="stage">스테이지</div>' : '<div class="slot"><div class="pile stage-empty">스테이지</div></div>'}</div>
        <div class="zone field-characters">${P.chars.map(fieldSlot).join('') || '<span class="mut empty-lane">캐릭터 자리</span>'}</div>
        ${pileHtml(P, p)}</div>${((p === me || this.o.mode === 'practice') && this.o.turnDonTray || donArea)(P, p, p === me, [P.leader, P.stage, ...P.chars].reduce((n, u) => n + (u && G.cards[u] ? (G.cards[u].don || 0) : 0), 0), this.el.querySelector(`.felt-don[data-pile="don${p}"]`))}`;
    };
    const P = G.players[me], O = G.players[op];
    const kitAttrs = p => !this.seatKits ? '' : `data-seat="${p}" data-mat="${this.seatKits[p].mat}" data-sleeve="${this.seatKits[p].sleeve}"`;
    const localNote = this.el.dataset?.kitSource === 'local-fallback' ? ' · 이 화면 전용 꾸미기' : '';
    const rail = (p) => `<div class="mat-rail"><strong>${p === me ? '' : '상대' + localNote}</strong><span aria-hidden="true">${p === me ? 'PLAYER' : 'OPPONENT'}</span><i aria-hidden="true"></i></div>`;
    const leader = this.cardOf(G.players[G.active].leader);
    // Decorative cut-in only. The playable leader and zoom use the complete sample card.
    const leaderInset = leader && G.winner === null ? `<span class="comic-portrait" aria-hidden="true"><img alt="" src="${esc(imgHi(leader))}"></span>` : '';
    const leaderCaption = leaderInset ? `<div class="comic-byline">${G.active === me ? '내 리더' : '상대 리더'} <strong>${esc(leader.name)}</strong></div>` : '';
    const turnTxt = G.winner !== null ? '게임 종료' : `<span class="mat-turn">${G.turn}턴</span> <b class="mat-who">${esc(G.players[G.active].name)}</b> <span class="mat-phase">${esc(PHASE[G.phase] || G.phase)} 페이즈</span>`;
    this.el.innerHTML = `
      <div class="side opp" ${kitAttrs(op)}>${rail(op)}${fieldRow(op)}<div class="hand" data-pile="hand${op}">${O.hand.map(() => '<div class="card back"></div>').join('')}<span class="mut opp-hand-badge" role="status" aria-label="상대 패 ${O.hand.length}장" data-n="${O.hand.length}"><small>상대 패</small><b>${O.hand.length}</b></span></div></div>
      <div class="mid"><div class="turn-status"><div class="comic-turn-heading">${leaderInset}<div>${leaderCaption}<div class="phase">${turnTxt}${G.battle ? ' · <span class="comic-battle">배틀 중</span>' : ''}</div></div></div>${this.turnRules()}</div>${this.tutoring ? '<section class="table-tutor" aria-label="테이블 코치"><div class="tutor-copy" role="status" aria-live="polite" aria-atomic="true"><small class="tutor-kind"></small><strong class="tutor-title"></strong><small class="tutor-metric"></small></div>'+whyButton+'</section>' : ''}<div class="ctrl" aria-live="polite"></div></div>
      <div class="side me" ${kitAttrs(me)}>${rail(me)}${this.o.mode === 'practice' ? '' : legend}${fieldRow(me)}<div class="hand" data-pile="hand${me}">${P.hand.map(u => `<div class="bl-hand-piece">${cardHtml(u)}${caption(u)}</div>`).join('')}</div></div>`;
    this.el.querySelectorAll('img[data-src2]').forEach(im => { im.onerror = () => { im.onerror = null; im.src = im.dataset.src2; }; });
    this.renderCtrl(pend);
    if (this.tutoring) this.renderTutor();
    try { this.drawCallout(); } catch (e) { console.warn(e); }
    if (G.winner !== null && !this.busy) {
      const w = document.createElement('div'); w.className = 'winbox';
      const title = this.o.mode === 'hotseat' ? esc(G.players[G.winner]?.name || '') + ' 승리!' : G.winner === me ? '승리!' : '패배';
      const hints = this.plainPractice && this.hintsUsed ? `<p class="mut">힌트 ${this.hintsUsed}회 사용</p>` : '';
      w.innerHTML = `<div><h1>${title}</h1><p class="mut">${esc(G.loseReason || '')}</p>${hints}<button class="pri again">다시 하기</button>${this.o.nextStep ? `<a class="winbox-next" href="${esc(this.o.nextStep.href)}">${esc(this.o.nextStep.label)} →</a>` : ''}</div>`;
      if (!this._overFired) { this._overFired = true; try { this.o.onGameOver?.(G, me, { hints: this.hintsUsed || 0 }); } catch (e) { console.warn(e); } }
      w.querySelector('.again').onclick = () => this.o.onRestart && this.o.onRestart();
      this.el.appendChild(w);
    }
  }
  renderTutor() {
    const bubble = this.el.querySelector('.table-tutor'); if (!bubble) return;
    const tip = tableTutor(this.G, this.db, this.me, {legal:this.legal, sel:this.sel, picks:this.picks, busy:this.busy || this.sending, reading:!!this.reader?.wait});
    bubble.querySelector('.tutor-kind').textContent = {recommendation:'추천 행동',candidates:'직접 선택',status:'진행 안내'}[tip.kind];
    bubble.querySelector('.tutor-title').textContent = tip.action;
    bubble.querySelector('.tutor-metric').textContent = tip.metric;
    // The game prompt owns the dock until it is answered. Move the explanation
    // beside that prompt rather than showing two competing instructions.
    const prompt = this.el.querySelector('.ctrl .prompt') || (this.sel && this.el.querySelector('.ctrl')), why = bubble.querySelector('.tutor-why') || prompt?.querySelector('.tutor-why');
    bubble.hidden = !!prompt;
    if (why) {
      if (prompt && !prompt.contains(why)) prompt.append(why);
      why.hidden = tip.kind === 'status';
      why.onclick = e => { e.stopPropagation(); this.openTutorReason(tip,why); };
    }
    const cards = new Set(tip.cards), controls = new Set(tip.controls);
    for (const node of this.el.querySelectorAll('button[data-uid],button[data-a],button[data-opt]')) {
      const {uid,a,opt} = node.dataset;
      const marked = !node.disabled && (cards.has(uid) || controls.has(a) || (opt !== undefined && controls.has('option')));
      node.classList.toggle('tutor-candidate', marked && tip.kind === 'candidates');
      node.classList.toggle('tutor-focus', marked && tip.kind !== 'candidates');
    }
    if (controls.has('reader')) this.reader.el.querySelector('[data-reader-continue]')?.classList.add('tutor-focus');
  }
  tutorDetailHtml(tip) {
    const card=visibleTutorCard(this.G,this.db,this.me,tip.subject);
    const id='tutor-detail-'+this.boardId;
    return '<header><small>테이블 코치</small><button type="button" autofocus>닫기</button></header><div class="tutor-body">'+(card ? '<img alt="" src="'+esc(imgHi(card))+'">':'')+'<div><h2 id="'+id+'">'+esc(tip.action)+'</h2><p>'+esc(tip.why)+'</p>'+(tip.facts ? '<p class="tutor-calculation">'+esc(tip.facts)+'</p>':'')+'</div></div>';
  }
  openTutorReason(tip,trigger) {
    if (this.destroyed || this.tutorDialog?.open) return;
    this.hideZoom();
    const d=document.createElement('dialog'); d.className='tutor-detail'; d.setAttribute('aria-labelledby','tutor-detail-'+this.boardId);
    d.innerHTML=this.tutorDetailHtml(tip);
    this.tutorDialog=d; d.querySelector('button').onclick=()=>d.close();
    d.addEventListener('close',()=>{d.remove();if(this.tutorDialog===d)this.tutorDialog=null;if(trigger.isConnected)trigger.focus({preventScroll:true});},{once:true});
    document.body.append(d);d.showModal();
  }
  turnRules() {
    const G = this.G;
    if (this.o.mode === 'practice' || !G.turn || G.winner !== null) return '';
    const P = G.players[G.active], who = G.active === this.me ? '내' : '상대';
    const first = G.turn === 1;
    const rule = firstPersonalTurn(G, G.active) ? '각 플레이어는 자신의 첫 턴에 어택할 수 없어요.' : '레스트한 카드는 어택할 수 없어요. 이번 턴에 나온 캐릭터도 속공 등이 없으면 어택할 수 없어요.';
    return `<div class="resource-line"><strong>${who} 액티브 두웅!! ${P.donActive}장</strong><span>레스트 ${P.donRested}장</span></div><div class="turn-rule">${!G.scenario ? (first ? '선공 첫 턴: 드로우 없이 두웅!! 1장으로 시작해요. ' : firstPersonalTurn(G, G.active) && G.active !== G.first ? '후공 첫 턴: 카드 1장을 뽑고 두웅!! 2장으로 시작해요. ' : '') : ''}${rule}</div>`;
  }
  computePlan() {
    // 이번 턴 추천 순서: 상태 복제본에서 AI 판단을 내 편으로 돌려 몇 단계 미리 실행
    const G = this.G, db = this.db, me = this.me;
    const key = G.turn + ':' + G.evSeq + ':' + G.players[me].hand.length + ':' + G.players[me].donActive;
    if (this._planKey === key && this.plan) return this.plan;
    this._planKey = key; this.plan = [];
    try {
      const C = JSON.parse(JSON.stringify(G)); C.ai = [true, true]; C.events = [];
      const nm = u => { const i = G.cards[u]; const c = i && !i.hidden ? this.C(i.no) : null; return c ? c.name : '카드'; };
      for (let k = 0; k < 8; k++) {
        let a = E.aiTurnActions(C, db, me);
        if (a.type === 'play') {
          // 효과가 헛도는 카드보다 지금 효과가 나는 카드를 먼저 추천
          const g = u => { try { return evalPlay(C, db, u, me).grade; } catch { return 'ok'; } };
          if (g(a.uid) === 'meh') {
            const L2 = E.legalMain(C, db, me);
            const openingEvent = firstPersonalTurn(C, me) && db.cards.get(C.cards[a.uid].no)?.type === 'event';
            const alts = L2.play.filter(u => u !== a.uid).sort((x, y) => E.costOf(C, db, y) - E.costOf(C, db, x));
            const alt = alts.find(u => g(u) === 'good') || (openingEvent && alts.find(u => db.cards.get(C.cards[u].no)?.type === 'character'));
            if (alt) a = { type: 'play', uid: alt };
            else if (openingEvent) a = { type: 'endTurn' }; // Recommendation only. Legal plays remain selectable.
          }
        }
        if (a.type === 'endTurn') { this.plan.push({ a, text: '턴 종료' }); break; }
        let text = '';
        if (a.type === 'play') text = `「${nm(a.uid)}」 내기 (코스트 ${E.costOf(C, db, a.uid)})`;
        else if (a.type === 'attachDon') text = `「${nm(a.uid)}」에 두웅!! ${a.n}장 붙이기`;
        else if (a.type === 'attack') text = `「${nm(a.uid)}」로 ${a.target === C.players[1 - me].leader ? '상대 리더' : '「' + nm(a.target) + '」'} 어택`;
        else if (a.type === 'activate') text = `「${nm(a.uid)}」 효과 발동`;
        const prev = this.plan[this.plan.length - 1];
        if (prev && a.type === 'attachDon' && prev.a.type === 'attachDon' && prev.uid === a.uid) { prev.n = (prev.n || prev.a.n) + a.n; prev.text = `「${nm(a.uid)}」에 두웅!! ${prev.n}장 붙이기`; }
        else this.plan.push({ a, text, uid: a.uid, target: a.target });
        try { E.apply(C, db, me, a); } catch { break; }
        for (let j = 0; j < 20 && C.pending; j++) { const r = E.aiRespond(C, db, C.pending.p); if (!r) break; try { E.apply(C, db, C.pending.p, r); } catch { break; } }
        if (C.winner !== null) { this.plan.push({ a: { type: 'win' }, text: '이번 턴에 이길 수 있어요!' }); break; }
      }
    } catch (e) { console.warn('plan', e); }
    return this.plan;
  }
  evalOf(uid) {
    const key = this._planKey + '|' + uid;
    this._evc = this._evc || {};
    if (!this._evc[key]) { try { this._evc[key] = evalPlay(this.G, this.db, uid, this.me); } catch (e) { this._evc[key] = { grade: 'ok', good: [], bad: [], info: [] }; } }
    return this._evc[key];
  }
  coachTags(uid) {
    // 카드 위에 붙는 감독 표시 (연습 모드에서만)
    if (this.tutoring || !this.o.coach || !this.o.assist || this.sel || !this.isMyMain()) return '';
    const G = this.G, i = G.cards[uid]; if (!i || i.owner !== this.me) return '';
    const c = this.C(i.no); const L = this.legal; const P = G.players[this.me];
    const steps = (this.plan || []).map((p, k) => (p.uid === uid ? k + 1 : null)).filter(Boolean);
    const num = steps.length ? `<div class="cnum">${steps.map(n => '①②③④⑤⑥⑦⑧'[n - 1]).join('')}</div>` : '';
    let tag = '';
    if (i.zone === 'hand') {
      if (L.play.includes(uid)) {
        const ev = this.evalOf(uid);
        tag = ev.grade === 'good' ? `<div class="ctag ok">추천</div>` : ev.grade === 'meh' ? `<div class="ctag meh">낼 순 있지만 지금은 별로</div>` : `<div class="ctag ok">낼 수 있어</div>`;
      }
      else if (c.type === 'event' && !E.effectsOf(this.db, c.no).abilities.some(a => a.timing === 'main')) tag = `<div class="ctag no">상대 턴에 써요</div>`;
      else if (E.costOf(G, this.db, uid) > P.donActive) tag = `<div class="ctag no">두웅!! ${E.costOf(G, this.db, uid) - P.donActive} 부족</div>`;
    } else {
      const parts = [];
      if (L.attack.includes(uid)) parts.push('어택 가능');
      if (L.activate.some(x => x.uid === uid && !x.event)) parts.push('효과 사용 가능');
      if (parts.length) tag = `<div class="ctag ok">${parts.join(' · ')}</div>`;
    }
    return tag + num;
  }
  drawCallout() {
    this.el.querySelectorAll('.callout').forEach(n => n.remove());
    if (this.tutoring || !this.o.coach || !this.o.assist || !this.isMyMain() || this.sel || !this.plan || !this.plan.length) return;
    const step = this.plan[0];
    const verb = { play: '이걸 내봐!', attachDon: '여기에 두웅!!을 붙여봐!', attack: '이걸로 어택해봐!', activate: '이 효과를 써봐!', endTurn: '이제 턴을 끝내도 돼!', win: '이번 턴에 이길 수 있어!' }[step.a.type] || '';
    const d = document.createElement('div'); d.className = 'callout';
    let why = '';
    if (step.a.type === 'play') { const ev = this.evalOf(step.uid); why = (ev.good[0] || ev.info[0] || ''); if (ev.grade === 'meh') why = (ev.bad[0] || '') + (ev.info.find(x => x.includes('의미')) ? ' · ' + ev.info.find(x => x.includes('의미')) : ''); }
    d.innerHTML = `<span class="comic-next">추천 행동</span> <b>${verb}</b><div>${esc(step.text)}</div>${why ? `<div class="cwhy">${esc(why)}</div>` : ''}${step.a.type !== 'endTurn' ? '<div class="mut" style="font-size:11px">카드를 눌러서 메뉴에서 고르면 돼요</div>' : ''}`;
    this.el.querySelector('.mid').appendChild(d);
  }
  computeAssist(pend) {
    const G = this.G, db = this.db, me = this.me; this.rec = null;
    if (!this.asEl) return;
    if (!this.o.assist || G.winner !== null) { this.asEl.innerHTML = ''; return; }
    const nm = u => { const c = this.cardOf(u); return c ? `「${c.name}」` : '카드'; };
    const P = G.players[me], O = G.players[1 - me];
    let h = '';
    try {
      if (pend && G.battle && (pend.type === 'block' || pend.type === 'counter')) {
        const B = G.battle; const ap = E.power(G, db, B.attacker), tp = E.power(G, db, B.target);
        const leaderHit = G.players[me].leader === B.target;
        const need = ap - tp + 1;
        h += `<b>지금 상황</b><div>${nm(B.attacker)} 파워 <b>${ap}</b> → ${leaderHit ? '내 리더' : nm(B.target)} 파워 <b>${tp}</b></div>`;
        if (need <= 0) h += `<div class="good">이미 막혔어요! 방어 파워가 공격 파워보다 높아요. 그냥 넘어가도 돼요</div>`;
        else if (leaderHit) h += `<div>이대로면 <b>라이프 대미지 1점${E.hasKw(G, db, B.attacker, 'doubleAttack') ? ' 대신 2점(더블 어택)' : ''}</b>을 받아요 (지금 라이프 ${P.life.length}장${P.life.length === 0 ? ', <b class="bad">맞으면 패배!</b>' : ''})</div>`;
        else h += `<div>이대로면 ${nm(B.target)}이(가) <b>KO</b> 돼요</div>`;
        if (pend.type === 'block') h += `<div class="mut">블로커로 막으면 블로커가 대신 싸워요. 블로커 파워가 낮으면 블로커가 KO 될 수 있어요 (대신 라이프는 지켜요)</div>`;
        if (pend.type === 'counter' && need > 0) {
          const cs = P.hand.filter(u => pend.options.includes(u)).map(u => this.cardOf(u)).filter(c => c.type === 'character').map(c => c.counter).sort((a, b) => b - a);
          let sum = 0, k = 0; for (const v of cs) { if (sum >= need) break; sum += v; k++; }
          h += `<div>막으려면 파워 <b>+${Math.ceil(need / 1000) * 1000}</b> 더 필요해요. ${sum >= need ? `패의 카운터 카드 <b>${k}장</b>이면 막을 수 있어요 (노란 숫자 = 올려주는 파워)` : '패의 카운터로는 부족해요'}</div>`;
          if (P.life.length >= 3 && leaderHit) h += `<div class="mut">팁: 라이프가 넉넉하면 일부러 맞고 패를 아끼는 것도 방법이에요</div>`;
        }
      } else if (pend && pend.type === 'trigger') {
        const c = this.cardOf(pend.uid); const ab = c && E.effectsOf(db, c.no).abilities.find(a => a.timing === 'trigger');
        h += `<b>【트리거】란?</b><div>맞아서 라이프에서 나온 카드에 【트리거】가 있으면, 손으로 가져가는 대신 <b>트리거 효과</b>를 쓸 수 있어요. 효과에 적힌 조건이나 비용이 있다면 따라야 해요.</div>${ab ? `<div>이 카드의 트리거: ${esc(easySentence(explainAbility(ab, c).sentence))}</div>` : ''}<div class="mut">발동하지 않으면 이 카드를 손패에 넣어요</div>`;
      } else if (pend && (pend.type === 'target' || pend.type === 'search')) {
        h += `<b>고르기</b><div>${esc(pend.text || '')}</div><div class="mut">「◎ 대상」 표시가 있는 카드만 고를 수 있어요. 다 고르면 '확인'</div>`;
      } else if (pend && pend.type === 'mulligan') {
        const low = P.hand.map(u => this.cardOf(u)).filter(c => c.type === 'character' && (c.cost ?? 9) <= 3).length;
        h += `<b>첫 손패 확인</b><div>초반에 낼 수 있는 3코스트 이하 캐릭터가 <b>${low}장</b> 있어요. ${low >= 2 ? '이대로 시작해도 좋아요' : '적으면 다시 뽑는 것도 좋아요'}</div>`;
      } else if (pend && pend.type === 'manual') {
        h += `<b>지원하지 않는 효과</b><div>이 단계는 게임에 반영되지 않아요. 보드에서 안내를 확인하면 다음 단계로 넘어가요.</div>`;
      } else if (this.isMyMain()) {
        const L = this.legal;
        h += `<b>할 수 있는 것</b><div>두웅!! <b>${P.donActive}</b>장 남음 · 낼 수 있는 카드 <b>${L.play.length}</b>장 · 어택 가능 <b>${L.attack.length}</b>장${firstPersonalTurn(G, me) ? ' (첫 턴엔 어택 불가)' : ''}</div>`;
        const clone = JSON.parse(JSON.stringify(G));
        const a = (this.plan && this.plan[0] && this.plan[0].a.type !== 'win') ? this.plan[0].a : E.aiTurnActions(clone, db, me);
        let why = '';
        if (a.type === 'play') { const c = this.cardOf(a.uid); this.rec = [a.uid]; why = `${nm(a.uid)}를(을) 내보세요 (코스트 ${E.costOf(G, db, a.uid)}). ${c.type === 'character' ? '다음 턴에 어택할 캐릭터를 준비할 수 있어요' : c.type === 'stage' ? '필드에 스테이지를 놓을 수 있어요' : '메인 효과를 사용할 수 있어요'}`; }
        else if (a.type === 'attachDon') { this.rec = [a.uid]; why = `${nm(a.uid)}에 두웅!! ${a.n}장을 붙여 파워를 올려요 (상대 리더는 파워 ${E.power(G, db, O.leader)}예요. 내 파워가 같거나 높아도 블로커나 카운터로 막힐 수 있어요)`; }
        else if (a.type === 'attack') { this.rec = [a.uid, a.target]; why = `${nm(a.uid)}(파워 ${E.power(G, db, a.uid)})로 ${a.target === O.leader ? '상대 리더' : nm(a.target)}(파워 ${E.power(G, db, a.target)})를 어택해 보세요`; }
        else if (a.type === 'activate') { this.rec = [a.uid]; why = `${nm(a.uid)}의 효과를 발동할 수 있어요`; }
        else why = '더 할 게 없으면 <b>턴 종료</b>를 눌러요';
        h += `<div class="recline">추천: ${why}</div>`;
        if (this.o.coach && this.plan && this.plan.length > 1) h += `<details class="plan"><summary>이번 턴 추천 순서</summary>${this.plan.map((p, k) => `<div>${'①②③④⑤⑥⑦⑧'[k]} ${esc(p.text)}</div>`).join('')}</details>`;
        if (this.o.coach) {
          const rows = P.hand.filter(u => L.play.includes(u)).map(u => { const ev = this.evalOf(u); const c = this.cardOf(u); const r = ev.grade === 'meh' ? ev.bad[0] : (ev.good[0] || ev.info[0] || roleOf(db, c).role); return `<div class="hrow ${ev.grade}"><span class="g">${ev.grade === 'good' ? '추천' : ev.grade === 'meh' ? '별로' : '가능'}</span> <b>${esc(c.name)}</b> <span class="mut">${esc(r || '')}</span></div>`; });
          if (rows.length) h += `<details class="plan"><summary>손패 추천 이유 (${rows.length}장)</summary>${rows.join('')}</details>`;
        }
      }
    } catch (e) { console.warn(e); }
    this.asEl.innerHTML = h ? `<div class="assistbox">${h}</div>` : '';
  }
  preview(uid) {
    if (!this.o.assist || this.busy) return;
    const c = this.cardOf(uid); if (!c) { this.pvEl.style.display = 'none'; return; }
    let ex; try { ex = explainCard(c.no, this.db.effects, this.db.list || [...this.db.cards.values()]); } catch { ex = null; }
    const summary = ex?.abilities?.[0]?.result || ex?.keywords?.[0]?.text || (c.text ? '자세한 효과는 카드 설명에서 확인해요.' : '효과 없이 파워로 싸우는 카드예요.');
    const g = this.db.glossary || {};
    this.pvEl.style.display = '';
    this.pvEl.innerHTML = `<div class="pvh"><img src="${imgHi(c)}"><div><b>${esc(c.name)}</b><div class="mut" style="font-size:11px">${c.type === 'leader' ? '리더' : c.type === 'event' ? '이벤트' : c.type === 'stage' ? '스테이지' : '캐릭터'} · ${c.cost != null ? '코스트 ' + c.cost + ' · ' : ''}파워 ${c.power ?? '-'}${c.counter ? ' · 카운터 +' + c.counter : ''}</div></div></div>
      <div class="pvl">${glossify(summary.length > 95 ? summary.slice(0,94) + '…' : summary, g)}</div>
      ${this.nowBox(uid, c)}<small class="mut">카드를 누르면 효과와 할 수 있는 행동을 한 번에 볼 수 있어요.</small>`;
  }
  nowBox(uid, c) {
    const G = this.G, i = G.cards[uid];
    if (this.tutoring || !this.o.coach || !i || i.owner !== this.me) return '';
    const r = roleOf(this.db, c);
    let h = `<div class="nowbox">${esc(r.role || r.line || "")}`;
    if (i.zone === 'hand' && this.isMyMain()) {
      const L = this.legal || { play: [] };
      if (!L.play.includes(uid)) {
        const cost = E.costOf(G, this.db, uid), don = G.players[this.me].donActive;
        h += `<div class="nb bad">지금은 못 내요: ${c.type === 'event' && !E.effectsOf(this.db, c.no).abilities.some(a => a.timing === 'main') ? '상대가 공격할 때(카운터) 쓰는 카드예요' : cost > don ? `두웅!!이 ${cost - don}장 모자라요` : '조건이 안 돼요'}</div>`;
      } else {
        const ev = this.evalOf(uid);
        h += `<div class="nb ${ev.grade}">${ev.grade === 'good' ? '지금 내기 좋아요' : ev.grade === 'meh' ? '낼 순 있지만 지금은 별로예요' : '낼 수 있어요'}</div>`;
        const reason = (ev.grade === 'meh' ? ev.bad[0] : ev.good[0]) || ev.info[0];
        if (reason) h += `<div>${esc(reason)}</div>`;
      }
    }
    return h + '</div>';
  }
  async pointer(fromUid, toUid, label, color, oldRect) {
    const na = this.el.querySelector(`[data-uid="${fromUid}"]`);
    const ra = na ? na.getBoundingClientRect() : this.rects[fromUid];
    const nb = this.el.querySelector(`[data-uid="${toUid}"]`);
    const rb = (nb && nb.offsetParent ? nb.getBoundingClientRect() : null) || oldRect || this.rects[toUid];
    if (!ra || !rb || fromUid === toUid) return false;
    if (!nb || !nb.offsetParent || !this.el.contains(nb)) {
      // 필드를 떠난 카드: 원래 자리에 반투명 잔상 + X 표시
      const c = this.cardOf(toUid);
      const gh = document.createElement('div'); gh.className = 'flyer';
      Object.assign(gh.style, { left: rb.left + 'px', top: rb.top + 'px', width: rb.width + 'px', height: rb.height + 'px', opacity: '.9', transition: 'opacity .6s' });
      gh.innerHTML = (c ? `<img src="${imgHi(c)}">` : '') + `<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:40px;font-weight:900;color:${color};text-shadow:0 2px 8px #000">✕</div>`;
      document.body.appendChild(gh);
      setTimeout(() => { gh.style.opacity = '0'; }, 1500 * this.o.speed); setTimeout(() => gh.remove(), 2200 * this.o.speed);
    }
    const x1 = ra.left + ra.width / 2, y1 = ra.top + ra.height / 2, x2 = rb.left + rb.width / 2, y2 = rb.top + rb.height / 2;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('class', 'arrow');
    const len = Math.hypot(x2 - x1, y2 - y1);
    svg.innerHTML = `<defs><marker id="ph" markerWidth="10" markerHeight="10" refX="6" refY="3" orient="auto"><path d="M0,0 L0,6 L7,3 z" fill="${color}"/></marker></defs><circle cx="${x1}" cy="${y1}" r="8" fill="${color}" opacity=".85"/><path d="M${x1},${y1} Q${(x1 + x2) / 2 - 50},${(y1 + y2) / 2 - 30} ${x2},${y2}" stroke="${color}" stroke-width="4" fill="none" stroke-dasharray="10 6" marker-end="url(#ph)"><animate attributeName="stroke-dashoffset" from="${len}" to="0" dur="0.5s" fill="freeze"/></path><rect x="${x2 - 44}" y="${y2 - 46}" rx="6" width="88" height="22" fill="#0b1220" stroke="${color}"/><text x="${x2}" y="${y2 - 30}" fill="${color}" font-size="12" font-weight="800" text-anchor="middle">${esc(label)}</text>`;
    document.body.appendChild(svg);
    setTimeout(() => svg.remove(), 2200 * this.o.speed);
    await sleep(900 * this.o.speed);
    return true;
  }
  isMyMain() { const G = this.G; return G && !this.destroyed && !this.sending && !this.observing && G.winner === null && G.active === this.me && G.phase === 'main' && !G.pending && !G.queue.length && !G.battle && !this.busy; }
  renderCtrl(pend) {
    const box = this.el.querySelector('.ctrl'); const G = this.G;
    if (this.sending && !this.busy) { box.innerHTML = '<span class="mut">선택을 반영하고 있어요…</span>'; return; }
    if (this.busy) { box.innerHTML = '<span class="mut">연출 중…</span>'; return; }
    if (this.observing && G.winner === null) { box.textContent = '시연 진행 중 · 카드의 움직임을 살펴보세요.'; return; }
    if (pend) {
      const unknownCond = pend.type === 'yesno' && ['cond', 'stepCond'].includes(pend.key);
      const t = unknownCond ? '이 조건은 게임이 판정할 수 없어 해당 효과 단계를 적용하지 않아요.' : esc(pend.text || '');
      let btns = '';
      if (pend.type === 'mulligan') btns = `<button class="pri" data-a="keep">이대로 시작</button><button data-a="redraw">다시 뽑기</button>`;
      else if (unknownCond) btns = '<button class="pri" data-a="no">미적용 확인</button>';
      else if (pend.type === 'yesno') btns = `<button class="pri" data-a="yes">예</button><button data-a="no">아니오</button>`;
      else if (pend.type === 'trigger') btns = `<button class="pri" data-a="tyes">트리거 발동</button><button data-a="tno">패에 넣기</button>`;
      else if (pend.type === 'block') btns = `<span class="mut">${this.o.assist ? '블로커를 눌러 설명을 읽고 막기를 골라요' : '「◎ 대상」 블로커를 누르면 막아요'}</span><button data-a="noblock">막지 않기</button>`;
      else if (pend.type === 'counter' && this.autoEndCounter(pend)) btns = '<span class="mut">막았어요! 카운터를 마칩니다…</span>';
      else if (pend.type === 'counter') btns = `<span class="mut">${this.o.assist ? '손패를 눌러 확인한 뒤 카운터 사용을 골라요' : '「◎ 대상」 패 카드를 누르면 카운터로 써요'}</span><button class="pri" data-a="nocounter">카운터 끝</button>`;
      else if (pend.type === 'target' || pend.type === 'search') btns = `<span class="mut">${this.picks.length}/${pend.max}장 선택${pend.min ? ` (최소 ${pend.min})` : ' (고르지 않아도 돼요)'}</span><button class="pri" data-a="choose" ${this.picks.length < (pend.min || 0) ? 'disabled' : ''}>${this.picks.length || pend.min ? '선택 확인' : '고르지 않고 계속'}</button>`;
      else if (pend.type === 'option') btns = pend.options.map((o, k) => `<button class="pri" data-opt="${k}">${esc(pend.labels?.[k] ?? o.map(x => { try { return actionText(x); } catch { return `선택지 ${k + 1} · 카드 원문 확인`; } }).join(' → '))}</button>`).join('');
      else if (pend.type === 'manual') btns = `<strong>미지원 효과: 이 단계는 적용하지 않아요.</strong><button class="pri" data-a="mdone">안내 확인 후 계속</button>`;
      const src = ['target','search','yesno','option'].includes(pend.type) ? this.pendSource(pend) : null;
      const head = src ? `<strong class="bl-prompt pk-eyebrow"><img alt="" src="${esc(imgHi(src.c))}"><span><b>${esc(src.c.name)}</b>의 ${tagHtml(src.tag)} 효과</span></strong>`
        : `<strong class="bl-prompt">${['target','search','yesno','option','manual','trigger'].includes(pend.type) ? '효과 처리 · 내 선택' : '진행 · 내 선택'}</strong>`;
      const panel = (pend.type === 'search' || pend.type === 'target') && this.choiceIds(pend).length;
      if (panel) btns = `<span class="mut">${this.pickHidden ? '필드를 보는 중이에요.' : '가운데 창에서 카드를 골라요.'}</span>${this.pickHidden ? '<button type="button" class="pri" data-pk="show">카드 고르기로 돌아가기</button>' : ''}`;
      box.innerHTML = `<div class="prompt">${head}<div class="t">${panel ? esc(this.pickTitle(pend)) : t}</div>${btns}</div>`;
      box.querySelector('[data-pk="show"]')?.addEventListener('click', e => { e.stopPropagation(); this.pickHidden = false; this.render(); });
      if (panel) this.showChoices(pend, src);
    } else if (G.pending) {
      box.innerHTML = `<span class="mut">상대가 선택 중…</span>`;
    } else if (this.isMyMain()) {
      const L = this.legal;
      const moves = [L.play.length && `낼 수 있는 카드 ${L.play.length}장`, L.attack.length && `어택 가능 ${L.attack.length}장`, L.activate.length && `사용 가능한 효과 ${L.activate.length}개`, L.attachDon && '남은 두웅!! 붙이기'].filter(Boolean);
      if (this.sel) box.innerHTML = `<strong>${this.sel.mode === 'replace' ? '트래시로 보낼 내 캐릭터를 고르세요.' : '어택할 상대 대상을 고르세요.'}</strong><button data-a="cancel">선택 취소</button>`;
      else if (this.o.mode === 'practice') box.innerHTML = (this.plainPractice ? '<span class="ctrl-hint">카드를 누르면 효과와 할 수 있는 행동이 나와요.</span><button type="button" class="hint-btn" data-a="hint" title="AI 코치가 지금 둔다면? (힌트 사용 횟수가 기록돼요)">💡 힌트</button>' : '') + '<button type="button" data-a="end">턴 종료</button>';
      else box.innerHTML = `<div class="move-hint">${this.o.assist ? '<small class="mentor-hint">내 카드를 누르면 지금 쓸 수 있는지, 왜 안 되는지 볼 수 있어요.</small>' : ''}${moves.length ? '<b>강조된 카드를 눌러 행동을 골라요.</b><div>' + moves.join(' · ') + '</div>' : '<b>지금 할 수 있는 행동이 없어요.</b><div>턴을 종료하면 상대 차례가 돼요.</div>'}</div><button class="pri" data-a="end">턴 종료</button>`;
    } else box.innerHTML = G.winner === null ? '<span class="mut">상대 차례…</span>' : '';
    if (this.tutoring) box.querySelectorAll('button.pri').forEach(b => b.classList.remove('pri'));
    box.querySelectorAll('button[data-a]').forEach(b => b.onclick = (e) => { e.stopPropagation(); this.onCtrl(b.dataset.a); });
    box.querySelectorAll('button[data-opt]').forEach(b => b.onclick = (e) => { e.stopPropagation(); this.send({ type: 'option', index: +b.dataset.opt }); });
  }
  // 지금 효과를 처리하는 카드(나미의 【등장 시】 등)를 찾는다. 온라인 관전용 상태처럼 queue가 없으면 조용히 생략.
  pendSource(pend) {
    const q = this.G?.queue?.[0], ctx = q?.ctx || {};
    const uid = pend.src || ctx.src;
    const c = (uid && this.cardOf(uid)) || (ctx.no && this.db.cards.get?.(ctx.no));
    if (!c) return null;
    return { c, tag: timingTag(ctx.abText) || (c.type === 'event' ? '메인' : ''), step: q?.a || {}, orderNext: !!q?.orderBottom };
  }
  choiceIds(pend) {
    if (pend.type === 'search') return pend.looked || [];
    const visible = new Set([...this.el.querySelectorAll('.side [data-uid]')].map(n => n.dataset.uid));
    return pend.options.filter(u => !visible.has(u));
  }
  pickTitle(pend) {
    if (pend.key === 'orderBottom') return '덱 아래에 넣을 순서를 정해요';
    if (pend.type !== 'search') return pend.text || '카드를 골라요';
    const a = this.pendSource(pend)?.step || {};
    return (a.dest === 'play' || a.playSearched ? '등장시킬' : a.dest === 'trash' ? '트래시에 놓을' : '패에 넣을') + ' 카드를 골라요';
  }
  showChoices(pend, src = this.pendSource(pend)) {
    const ids = this.choiceIds(pend); if (!ids.length) return;
    const order = pend.key === 'orderBottom', search = pend.type === 'search', a = src?.step || {}, n = ids.length, picks = this.picks;
    let body, tip = '';
    if (order) {
      body = `남은 ${n}장은 덱 맨 아래로 돌아가요. 먼저 누른 카드가 위쪽에, 마지막에 누른 카드가 가장 아래에 놓여요.`;
      tip = '덱이 거의 바닥나기 전에는 다시 만날 일이 드물어요. 순서가 상관없다면 「보이는 순서 그대로 넣기」를 눌러도 돼요.';
    } else if (search) {
      const f = a.filter ? filterText(a.filter) : '';
      body = `덱 위 ${n}장을 확인했어요. ${f ? f + ' 카드 중에서 ' : ''}최대 ${pend.max}장을 고를 수 있어요${pend.min ? '.' : '. 안 골라도 괜찮아요.'}`;
      const rest = a.rest === 'trash' ? '트래시로' : a.rest === 'top' ? '덱 위로' : '덱 맨 아래로';
      tip = `고르지 않은 카드는 ${rest} 가요.${src?.orderNext && n - pend.max > 1 ? ' 넣는 순서는 다음 단계에서 정해요.' : ''}${pend.options.length < n ? ' 흐린 카드는 조건에 맞지 않아 고를 수 없어요.' : ''}`;
    } else body = `${pend.text || '카드를 골라요'} · 최대 ${pend.max}장${pend.min ? `, 최소 ${pend.min}장` : ''}`;
    const place = k => k === 1 ? '1번째 · 위쪽' : k === n ? `${k}번째 · 맨 아래` : `${k}번째`;
    const cards = ids.map((u, k) => {
      const c = this.cardOf(u), ok = pend.options.includes(u), at = picks.indexOf(u) + 1;
      const badge = at ? `<em class="pk-badge">${order ? place(at) : '선택'}</em>` : '';
      return `<button type="button" class="choice-card pk-card" data-uid="${esc(u)}" aria-pressed="${!!at}" ${ok ? '' : 'disabled'} aria-label="${esc(c?.name || '비공개 카드 ' + (k + 1))}${ok ? '' : ' (고를 수 없음)'}"><span class="pk-art">${c ? '<img alt="" src="' + esc(imgHi(c)) + '">' : '<span class="card back"></span>'}</span>${badge}${ok ? '' : '<i class="pk-no">조건에 안 맞음</i>'}<span class="pk-name">${esc(c?.name || '비공개 카드')}</span></button>`;
    }).join('');
    let foot;
    if (order) foot = picks.length === 0 ? '<button type="button" data-pk="asis" class="pri">보이는 순서 그대로 넣기</button>'
      : picks.length < n ? `<span class="pk-count">${picks.length}/${n}장 순서 정함</span><button type="button" data-pk="reset">처음부터 다시</button>`
      : '<button type="button" data-pk="reset">다시 정하기</button><button type="button" data-a="choose" class="pri">이 순서로 넣기</button>';
    else foot = `<span class="pk-count">${picks.length}/${pend.max}장 선택</span><button type="button" data-a="choose" class="pri" ${picks.length < (pend.min || 0) ? 'disabled' : ''}>${picks.length ? '이 카드로 결정' : pend.min ? '카드를 골라 주세요' : '고르지 않고 넘어가기'}</button>`;
    const panel = document.createElement('section'); panel.className = 'pick-panel' + (order ? ' is-order' : ''); panel.hidden = !!this.pickHidden;
    panel.setAttribute('aria-label', this.pickTitle(pend));
    panel.innerHTML = `<header>${src ? `<img class="pk-src" alt="" src="${esc(imgHi(src.c))}"><div><small><b>${esc(src.c.name)}</b>의 ${tagHtml(src.tag)} 효과</small>` : '<div>'}<h3>${esc(this.pickTitle(pend))}</h3></div><button type="button" class="pk-peek" data-pk="peek">필드 보기</button></header>
      <p class="pk-body">${esc(body)}</p>${tip ? `<p class="pk-tip">${esc(tip)}</p>` : ''}
      <div class="pk-cards" style="--pk-n:${n}">${cards}</div><footer>${foot}</footer>`;
    panel.addEventListener('click', e => {
      const b = e.target.closest('button[data-pk],button[data-a]'); if (!b) return;
      e.stopPropagation();
      const k = b.dataset.pk;
      if (b.dataset.a) this.onCtrl(b.dataset.a);
      else if (k === 'asis') { this.picks = [...ids]; this.onCtrl('choose'); }
      else if (k === 'reset') { this.picks = []; this.render(); }
      else if (k === 'peek') { this.pickHidden = true; this.render(); }
    });
    this.el.append(panel);
  }

  // ---------- 상태 갱신 + 연출 ----------
  async update(G, events = []) {
    if (this.destroyed) return;
    const revision = ++this.revision; this.hideZoom(); this.fx?.clear();
    this.captureRects();
    this.pvEl.style.display = 'none'; this._hov = null; this.G = G; this.picks = []; this.sel = null; this.pickHidden = false; this.closeMenu();
    this.busy = true; this.render();
    try { await this.animate(events, revision); } catch (e) { console.warn(e); }
    if (this.destroyed || revision !== this.revision) return;
    this.busy = false; this.render();
  }
  async animate(events, revision) {
    const stopped = () => this.destroyed || this.reader.closed || revision !== this.revision;
    const wasAwaiting = this.reader.records[0]?.awaiting;
    const records = collectEffects(events, this, this.reader.records);
    if (!records.size && this.reader.records.length && (wasAwaiting !== this.reader.records[0].awaiting || events.some(e => e.by))) this.reader.paint();
    const sp = this.o.speed;
    // 1) 이동 (FLIP 고스트). 어택·효과 같은 큰 연출 뒤에 일어난 이동은 그 순서에 맞춰 날린다.
    const reduce = !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const BIG = ['attack', 'block', 'clash', 'event', 'ability', 'trigger', 'counter', 'damage'];
    const firstBig = events.findIndex(e => BIG.includes(e.t));
    const cutUids = new Set(events.filter(e => e.t === 'event' || e.t === 'counter').map(e => e.uid));
    const koUids = new Set(events.filter(e => e.t === 'ko').map(e => e.uid));
    const isMove = e => (e.t === 'move' || e.t === 'draw') && !cutUids.has(e.uid);
    const lateMoves = new Set(reduce ? [] : events.filter((e, i) => isMove(e) && ((firstBig >= 0 && i > firstBig) || koUids.has(e.uid))));
    const flyMoves = async (list, dur) => {
      const ghosts = [];
      for (const e of list) {
        const ph = this.fx.phantoms.get(e.uid);
        const from = (ph && ph.getBoundingClientRect()) || this.rects[e.uid] || this.pileRects[(e.t === 'draw' ? 'deck' : (e.from === 'deck' ? 'deck' : e.from === 'life' ? 'life' : e.from === 'trash' ? 'trash' : 'hand')) + (e.p ?? e.owner)];
        this.fx.dropPhantom(e.uid);
        const dest = e.t === 'draw' ? 'hand' : e.to;
        const toEl = this.el.querySelector(`[data-uid="${e.uid}"]`) || this.el.querySelector(`[data-pile="${dest}${e.owner ?? e.p}"]`);
        if (!from || !toEl) { if (toEl?.dataset.uid) this.fx.show(toEl); continue; }
        const to = toEl.getBoundingClientRect();
        const seat = e.owner ?? e.p;
        const concealed = dest === 'deck' || (dest === 'hand' && seat !== this.me) ||
          (dest === 'life' && !this.G.players[seat]?.life.some(l => l.faceUp && !l.hidden && l.uid === e.uid));
        const c = concealed ? null : this.cardOf(e.uid);
        const g = document.createElement('div'); g.className = 'flyer';
        if (dur) g.style.transitionDuration = dur + 'ms';
        if (!c && this.seatKits?.[seat]) g.dataset.sleeve = this.seatKits[seat].sleeve;
        Object.assign(g.style, { left: from.left + 'px', top: from.top + 'px', width: from.width + 'px', height: from.height + 'px' });
        g.innerHTML = c ? `<img src="${imgHi(c)}">` : '<div class="card back" style="width:100%;height:100%"></div>';
        document.body.appendChild(g); ghosts.push([g, to, toEl]);
        if (toEl.dataset.uid) toEl.style.visibility = 'hidden';
      }
      if (!ghosts.length) return;
      await sleep(30);
      ghosts.forEach(([g, to]) => Object.assign(g.style, { left: to.left + 'px', top: to.top + 'px', width: to.width + 'px', height: to.height + 'px' }));
      await sleep((dur || 480) * sp);
      ghosts.forEach(([g, , toEl]) => { g.remove(); if (toEl.dataset.uid) { toEl.style.visibility = ''; delete toEl.dataset.fxHide; } });
    };
    if (!reduce) {
      // 나중에 움직일 카드: 필드에서 떠나는 카드는 제자리에 잔상을 두고, 도착할 자리는 비워 둔다.
      for (const e of lateMoves) {
        if (['chars', 'stage', 'leader'].includes(e.from) || koUids.has(e.uid)) this.fx.phantom(e.uid);
        const n = this.el.querySelector(`[data-uid="${e.uid}"]`); if (n) { n.dataset.fxHide = '1'; n.style.visibility = 'hidden'; }
      }
      await flyMoves(events.filter(e => isMove(e) && !lateMoves.has(e)));
    }
    // 2) 순차 연출
    const PT = { power: e => (e.amount ?? 0) >= 0 ? `파워 +${e.amount}` : `파워 ${e.amount}`, ko: () => 'KO!', rest: () => '레스트', active: () => '액티브', grant: e => ({ blocker: '블로커', rush: '속공', doubleAttack: '더블 어택', banish: '배니시', cannotAttack: '어택 불가', cannotBlock: '블록 불가', unblockable: '블록 불가' }[e.keyword] || '효과 부여'), cost: e => `코스트 ${e.amount > 0 ? '+' : ''}${e.amount}`, negate: () => '효과 무효', attach: () => '두웅!! 부여' };
    for (let i = 0; i < events.length; i++) {
      const e = events[i];
      if (stopped()) return;
      if (lateMoves.has(e)) {
        if (koUids.has(e.uid)) continue; // KO 연출에서 깨져 사라진다
        const run = [e]; while (i + 1 < events.length && lateMoves.has(events[i + 1]) && !koUids.has(events[i + 1].uid)) run.push(events[++i]);
        await flyMoves(run, 380); continue;
      }
      // 카드 컷인·발동 연출은 효과 글보다 먼저 보여 준다.
      if (e.t === 'event') await this.fx.cutIn(e.uid, this.G.battle && this.G.battle.attacker && e.p !== this.G.cards?.[this.G.battle.attacker]?.owner ? 'counter' : 'event', this.geo[e.uid] || this.pileRectGeo(e.p));
      else if (e.t === 'trigger') await this.fx.cutIn(e.uid, 'trigger', this.pileRectGeo(e.p, 'life'));
      else if (e.t === 'ability' && !['trigger', 'counter', 'main'].includes(e.timing)) await this.fx.ability(e.uid, e.timing, e.src);
      if (stopped()) return;
      const rec = records.get(e);
      if (rec) {
        const pause = this.tutoring && rec.p === 1-this.me;
        if (pause) this.el.querySelector('.ctrl').textContent = '효과 읽기 · 읽었어를 눌러 연출을 계속해요. 효과를 새로 발동하지 않아요.';
        const read = this.reader.show(rec, pause);
        if (pause && this.tutoring) this.renderTutor();
        if (!await read || stopped()) return;
        if (pause && this.tutoring) this.renderTutor();
      }
      this.markMatEvent(e);
      const dupKO = e.t === 'move' && events.some(x => x.t === 'ko' && x.uid === e.uid);
      if (this.o.assist && e.by && !dupKO && (PT[e.t] || (e.t === 'move' && ['chars', 'stage'].includes(e.from) && e.uid !== e.by))) {
        const label = PT[e.t] ? PT[e.t](e) : ({ hand: '패로', trash: '트래시로', deck: '덱으로', life: '라이프로' }[e.to] || '이동');
        const tgt = e.uid; if (tgt && tgt !== e.by) await this.pointer(e.by, tgt, label, e.t === 'power' && e.amount > 0 ? '#3ddc97' : e.t === 'attach' || e.t === 'grant' ? '#ffb020' : '#ff7ad1', this.rects[tgt]);
      }
      if (e.t === 'log') { this.addLog(['수동 처리 완료', '수동 처리 확인'].includes(e.text) ? '미지원 단계 확인 (미적용)' : e.text, e.p); continue; }
      if (e.t === 'attack') { if (reduce) await this.arrow(e.attacker, e.target, '#ff5d6c'); else await this.fx.declare(e.attacker, e.target); continue; }
      if (e.t === 'block') { if (reduce) await this.arrow(e.uid, e.attacker, '#3fb6ff', '블록!'); else await this.fx.block(e.uid, e.attacker); continue; }
      if (e.t === 'counter' && !reduce) { await this.fx.counter(e); this.stepHL('power'); continue; }
      if (e.t === 'enter' && !reduce) { await this.fx.enter(e.uid); continue; }
      if (e.t === 'power' || e.t === 'counter') { this.floatAt(e.target || e.uid, (e.amount ?? 0) >= 0 ? `+${e.amount ?? ''}` : `${e.amount}`, (e.amount ?? 0) >= 0 ? 'var(--good)' : 'var(--bad)', e.set != null ? `원래 파워 ${e.set}` : null); this.stepHL('power'); await sleep(650 * sp); continue; }
      if (e.t === 'attach') { this.floatAt(e.uid, `붙은 두웅!! ${e.don}장`, 'var(--acc)'); await sleep(300 * sp); continue; }
      if (e.t === 'clash') { if (reduce) { this.floatAt(e.target, `${e.ap} vs ${e.tp}`, e.win ? 'var(--bad)' : 'var(--good)'); await sleep(800 * sp); } else await this.fx.strike(e); continue; }
      if (e.t === 'damage') { if (!reduce) await this.fx.damage(e.p, this.G.players[e.p]?.leader); const n = this.el.querySelector(`[data-pile="life${e.p}"]`); if (n) { n.classList.remove('flash'); void n.offsetWidth; n.classList.add('flash'); } this.floatPile(`life${e.p}`, '대미지!', 'var(--bad)'); await sleep(600 * sp); continue; }
      if (e.t === 'ko') { if (reduce) { this.floatPile(`trash${e.owner}`, 'KO', 'var(--bad)'); await sleep(350 * sp); } else await this.fx.ko(e.uid, e.owner); continue; }
      if (e.t === 'trigger') { if (reduce) { this.floatPile(`life${e.p}`, '트리거!', 'var(--acc)'); await sleep(500 * sp); } continue; }
      if (e.t === 'rest') { this.floatAt(e.uid, '레스트', 'var(--mut)'); await sleep(300 * sp); continue; }
      if (e.t === 'active') { this.floatAt(e.uid, '액티브', 'var(--good)'); await sleep(300 * sp); continue; }
      if (e.t === 'grant') { this.floatAt(e.uid, ({ blocker: '블로커', rush: '속공', doubleAttack: '더블 어택', banish: '배니시', cannotAttack: '어택 불가', cannotBlock: '블록 불가', unblockable: '블록 불가 공격' })[e.keyword] || e.keyword, 'var(--acc)'); await sleep(450 * sp); continue; }
      if (e.t === 'cost') { this.floatAt(e.uid, `코스트 ${e.amount > 0 ? '+' : ''}${e.amount}`, 'var(--pur)'); await sleep(450 * sp); continue; }
      if (e.t === 'don' && (e.add || e.ret)) { this.floatPile(`don${e.p}`, e.add ? `두웅!! +${e.add}` : `두웅!! -${e.ret}`, 'var(--acc)'); await sleep(250 * sp); continue; }
      if (e.t === 'life' && e.delta > 0 && e.delta < 3) { this.floatPile(`life${e.p}`, `라이프 +${e.delta}`, 'var(--good)'); await sleep(350 * sp); continue; }
      if (e.t === 'turn') { this.toast(`${e.turn}턴 · ${this.G.players[e.p].name}`); await sleep(500 * sp); continue; }
      if (e.t === 'manual') { this.toast('미지원 효과: 이 단계는 적용하지 않아요'); continue; }
      if (e.t === 'gameover') { continue; }
    }
  }
  pileRectGeo(p, kind = 'hand') { const r = this.pileRects?.[kind + p]; return r?.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height, rot: 0 } : null; }
  // A printed edge lifts briefly at the affected card/pile; never wait for it or change card transforms.
  markMatEvent(e) {
    if (!this.el.parentElement || globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    let key, kind, pile = false;
    switch (e.t) {
      case 'attack': key = e.attacker; kind = 'attack'; break;
      case 'clash': key = e.target; kind = 'clash'; break;
      case 'move': if (!['chars','stage'].includes(e.to)) return; key = e.uid; kind = 'play'; break;
      case 'event': key = `trash${e.p}`; pile = true; kind = 'play'; break;
      case 'attach': key = e.uid; kind = 'don'; break;
      case 'don': if (!(e.add || e.ret || e.activate || e.rest)) return; key = `don${e.p}`; pile = true; kind = 'don'; break;
      case 'ko': key = `trash${e.owner}`; pile = true; kind = 'ko'; break;
      default: return;
    }
    const node = this.el.querySelector(`[data-${pile ? 'pile' : 'uid'}="${CSS.escape(String(key))}"]`);
    const r = node?.getBoundingClientRect() || (e.t === 'clash' && this.rects[key]);
    if (!r?.width) return;
    const wrap = this.el.parentElement, frame = wrap.getBoundingClientRect();
    const mark = document.createElement('span'); mark.className = 'mat-mark mat-' + kind;
    mark.setAttribute('aria-hidden', 'true');
    Object.assign(mark.style, { left: r.left-frame.left+'px', top: r.top-frame.top+'px', width: r.width+'px', height: r.height+'px' });
    wrap.append(mark); setTimeout(() => mark.remove(), 540);
    // A single sound word in the turn header, never on a card or on an uncommitted hover.
    if (kind === 'clash') {
      const header = this.el.querySelector('.comic-turn-heading .phase');
      if (header && !header.querySelector('.comic-sfx')) {
        const hit = document.createElement('span'); hit.className = 'comic-sfx';
        hit.setAttribute('aria-hidden', 'true'); hit.textContent = '쾅!';
        header.append(hit); setTimeout(() => hit.remove(), 540);
      }
    }
  }
  addLog(text, p) {
    if (!text) return;
    const d = document.createElement('div'); d.className = p == null ? '' : 'p' + (p === this.me ? 0 : 1); d.textContent = text;
    this.logEl.appendChild(d); this.logEl.scrollTop = 1e9;
  }
  autoEndCounter(pend) {
    try {
      const G = this.G, db = this.db, B = G.battle;
      if (!B || pend.p !== this.me || this.observing) return false;
      if (!(E.power(G, db, B.attacker) < E.power(G, db, B.target))) return false;
      if (this._autoCtr !== pend) { this._autoCtr = pend; clearTimeout(this._autoCtrT);
        this._autoCtrT = setTimeout(() => { if (this.G?.pending === pend) this.send({ type: 'counter', uid: null }); }, 1400); }
      return true;
    } catch { return false; }
  }
  stepHL() { }
  floatAt(uid, text, color, sub) {
    const n = this.el.querySelector(`[data-uid="${uid}"]`); if (!n) return;
    const r = n.getBoundingClientRect(); this.float(r.left + r.width / 2, r.top + r.height / 3, text, color, sub);
  }
  floatPile(key, text, color) { const n = this.el.querySelector(`[data-pile="${key}"]`); if (!n) return; const r = n.getBoundingClientRect(); this.float(r.left + r.width / 2, r.top + r.height / 3, text, color); }
  float(x, y, text, color, sub) {
    const f = document.createElement('div'); f.className = 'float'; f.style.left = x + 'px'; f.style.top = y + 'px'; f.style.color = color;
    f.innerHTML = esc(text) + (sub ? `<div style="font-size:12px">${esc(sub)}</div>` : ''); document.body.appendChild(f); setTimeout(() => f.remove(), 1300);
  }
  toast(text) { const r = this.el.getBoundingClientRect(); this.float(r.left + r.width / 2, r.top + r.height / 2, text, 'var(--fg)'); }
  async arrow(a, b, color, label) {
    const na = this.el.querySelector(`[data-uid="${a}"]`), nb = this.el.querySelector(`[data-uid="${b}"]`); if (!na || !nb) return;
    const ra = na.getBoundingClientRect(), rb = nb.getBoundingClientRect();
    const x1 = ra.left + ra.width / 2, y1 = ra.top + ra.height / 2, x2 = rb.left + rb.width / 2, y2 = rb.top + rb.height / 2;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('class', 'arrow');
    const len = Math.hypot(x2 - x1, y2 - y1);
    svg.innerHTML = `<defs><marker id="ah" markerWidth="10" markerHeight="10" refX="6" refY="3" orient="auto"><path d="M0,0 L0,6 L7,3 z" fill="${color}"/></marker></defs><path d="M${x1},${y1} Q${(x1 + x2) / 2 + 40},${(y1 + y2) / 2} ${x2},${y2}" stroke="${color}" stroke-width="5" fill="none" marker-end="url(#ah)" stroke-dasharray="${len * 1.3}" stroke-dashoffset="${len * 1.3}"><animate attributeName="stroke-dashoffset" to="0" dur="0.35s" fill="freeze"/></path>`;
    document.body.appendChild(svg);
    if (label) this.float(x2, y2, label, color);
    await sleep(900 * this.o.speed); svg.remove();
  }

  // ---------- 입력 ----------
  async send(action) {
    if (this.destroyed || this.busy || this.sending || this.observing) return;
    this.sending = true; this.closeMenu(); this.hideZoom();
    // Keep pre-action card positions for movement animations; disable the live controls immediately.
    this.el.querySelectorAll('.ctrl button').forEach(b => b.disabled = true);
    try { await this.o.send(action); }
    catch (e) { this.float(window.innerWidth / 2, window.innerHeight / 2, e.message || String(e), 'var(--bad)'); }
    finally { this.sending = false; if (!this.destroyed && !this.busy) this.render(); }
  }
  onCtrl(a) {
    if (this.destroyed || this.busy || this.sending) return;
    const m = {
      keep: { type: 'mulligan', redraw: false }, redraw: { type: 'mulligan', redraw: true }, yes: { type: 'yesno', yes: true }, no: { type: 'yesno', yes: false },
      tyes: { type: 'trigger', use: true }, tno: { type: 'trigger', use: false }, noblock: { type: 'block', uid: null }, nocounter: { type: 'counter', uid: null },
      choose: { type: 'choose', uids: [...this.picks] }, mdone: { type: 'manualDone' }, end: { type: 'endTurn' },
    };
    if (a === 'cancel') { this.sel = null; this.render(); return; }
    if (a === 'hint') { this.showHint(); return; }
    if (a === 'end' && this.isMyMain() && !['lesson', 'demo'].includes(this.o.mode) && localStorage.getItem('confirm-end') !== '0') {
      const L = this.legal || { play: [], attack: [] };
      const left = [L.attack.length && `어택 가능한 카드 ${L.attack.length}장`, L.play.length && `낼 수 있는 카드 ${L.play.length}장`].filter(Boolean);
      if (left.length) { this.askEnd(left); return; }
    }
    if (m[a]) this.send(m[a]);
  }
  askEnd(left) {
    const box = this.el.querySelector('.ctrl'); if (!box) return;
    box.innerHTML = `<div class="end-confirm" role="alertdialog" aria-label="턴 종료 확인"><strong>아직 ${esc(left.join(', '))}이 남았어. 그래도 턴을 끝낼까?</strong><div class="end-confirm-bt"><button type="button" data-x="no" class="pri">계속하기</button><button type="button" data-x="yes">턴 종료</button><label><input type="checkbox" data-x="never"> 다시 묻지 않기</label></div></div>`;
    const never = box.querySelector('[data-x="never"]');
    box.querySelector('[data-x="no"]').onclick = e => { e.stopPropagation(); this.render(); };
    box.querySelector('[data-x="yes"]').onclick = e => { e.stopPropagation(); if (never.checked) localStorage.setItem('confirm-end', '0'); this.send({ type: 'endTurn' }); };
    box.querySelector('[data-x="no"]').focus({ preventScroll: true });
  }
  showHint() {
    if (!this.isMyMain()) return;
    let plan = null; try { this._planKey = null; plan = this.computePlan(); } catch { plan = null; }
    const step = plan && plan[0];
    this.hintsUsed = (this.hintsUsed || 0) + 1;
    this.el.querySelectorAll('.hint-glow').forEach(n => n.classList.remove('hint-glow'));
    this.el.querySelector('.hint-line')?.remove();
    const line = document.createElement('div'); line.className = 'hint-line'; line.setAttribute('role', 'status');
    if (!step) line.textContent = '💡 딱히 추천할 수가 없어. 턴을 끝내도 괜찮아.';
    else if (step.a.type === 'win') line.textContent = '💡 이번 턴에 이길 수 있어! 리더를 노려 봐.';
    else {
      const rest = plan.filter(p => p.a.type !== 'win').slice(1, 3).map(p => p.text);
      line.innerHTML = `💡 <b>추천: ${esc(step.text)}</b>${rest.length ? `<small>그 다음: ${esc(rest.join(' → '))}</small>` : ''}`;
      [step.uid, step.target].filter(Boolean).forEach(u => this.el.querySelector(`[data-uid="${u}"]`)?.classList.add('hint-glow'));
    }
    this.plan = null;
    this.el.querySelector('.ctrl')?.prepend(line);
  }
  inspectOpponent(uid,node) {
    const card=this.cardOf(uid); if (!card || this.inspectDialog?.open) return;
    const d=document.createElement('dialog'); d.className='opponent-inspect'; this.inspectDialog=d;
    const revision=this.revision, pending=this.G.pending, selection=this.sel;
    const choice=this.busy||this.sending||this.observing ? '' : selection?.mode==='attack' && E.attackTargets(this.G,this.db,selection.uid).includes(uid) ? '이 카드를 공격' : pending?.p===this.me && ['target','search'].includes(pending.type) && pending.options.includes(uid) ? (this.picks.includes(uid)?'대상 선택 해제':'이 카드를 대상으로 선택') : '';
    d.setAttribute('aria-label','상대 카드 확대');d.innerHTML='<header><div><small>상대 카드</small><h3></h3></div><button autofocus>닫기</button></header><img><div class="inspect-text"></div>';
    d.querySelector('h3').textContent=card.name+' · '+card.no; const im=d.querySelector('img'); im.src=imgBig(card); im.alt=card.name; imgFallback(im,card);
    d.querySelector('.inspect-text').textContent=[card.text,card.trigger].filter(Boolean).join('\n');
    d.querySelector('button').onclick=()=>d.close(); d.onclick=e=>{if(e.target===d && !(e.clientX>=d.getBoundingClientRect().left && e.clientX<=d.getBoundingClientRect().right && e.clientY>=d.getBoundingClientRect().top && e.clientY<=d.getBoundingClientRect().bottom)) d.close();};
    if(choice){const b=document.createElement('button');b.className='pri';b.textContent=choice;b.onclick=()=>{d.close();if(revision===this.revision && this.G.pending===pending && this.sel===selection && node.isConnected)this.onClick({target:node},true);};d.append(b);}
    d.addEventListener('close',()=>{d.remove();if(this.inspectDialog===d)this.inspectDialog=null;},{once:true});document.body.append(d);d.showModal();
  }
  onClick(e,confirmed=false) {
    this.hideZoom();
    const n = e.target.closest('[data-uid]');
    if (!confirmed && !this.destroyed && n?.closest('.side.opp') && this.G) {
      const u=n.dataset.uid, o=this.G.players[1-this.me], pending=this.G.pending;
      const selecting=!this.busy && !this.sending && !this.observing && (
        (this.sel?.mode==='attack' && E.attackTargets(this.G,this.db,this.sel.uid).includes(u)) ||
        (pending?.p===this.me && ['target','search'].includes(pending.type) && pending.options.includes(u)));
      if(!selecting && (u===o.leader||u===o.stage||o.chars.includes(u)) && !this.G.cards[u]?.hidden){this.inspectOpponent(u,n);return;}
    }
    if (e.target.closest('.ctrl button:not([data-uid])') || this.destroyed || this.sending || this.busy) return;
    if (!n || !n.dataset.uid || !this.G || this.busy) { if (e.target.closest('[data-trash]')) this.showTrash(+e.target.closest('[data-trash]').dataset.trash); return; }
    const uid = n.dataset.uid; const G = this.G; const me = this.me;
    const retap = this._retap; this._retap = null;
    if (retap && retap.uid === uid && retap.run && retap.rev === this.revision) { retap.run(); return; }
    if (retap && retap.uid === uid) return; // a second tap on a card without a main action just closes the sheet
    const pend = G.pending && G.pending.p === me && !this.observing ? G.pending : null;
    if (pend) {
      if ((pend.type === 'target' || pend.type === 'search') && pend.options.includes(uid)) {
        if (this.picks.includes(uid)) this.picks = this.picks.filter(x => x !== uid);
        else if (this.picks.length < pend.max) this.picks.push(uid);
        else if (pend.max === 1) this.picks = [uid];
        this.render(); return;
      }
      if (this.o.assist && G.cards[uid]?.owner === me && ((pend.type === 'counter' && G.players[me].hand.includes(uid)) || (pend.type === 'block' && G.players[me].chars.includes(uid)))) { this.openMenu(n, uid); return; }
      if (pend.type === 'block' && pend.options.includes(uid)) { this.send({ type: 'block', uid }); return; }
      if (pend.type === 'counter' && pend.options.includes(uid)) { this.send({ type: 'counter', uid }); return; }
      return; // Pending choices must not fall through to an unrelated menu.
    }
    if (this.sel?.mode === 'replace') {
      if (G.players[me].chars.includes(uid)) this.send({ type: 'play', uid: this.sel.uid, replace: uid });
      return;
    }
    if (this.sel?.mode === 'attack') {
      if (E.attackTargets(G, this.db, this.sel.uid).includes(uid)) { const a = this.sel.uid; this.sel = null; this.send({ type: 'attack', uid: a, target: uid }); return; }
      return;
    }
    this.openMenu(n, uid);
  }
  closeMenu() { if (this.menu) { this.menu.remove(); this.menu = null; } this.menuUid = null; this.menuPrimary = null; this.el?.querySelectorAll('.cs-open').forEach(n => n.classList.remove('cs-open')); }
  menuSections(uid) {
    const G=this.G, me=this.me, P=G.players[me], c=this.cardOf(uid), L=this.legal;
    if (!c) return null;
    const main=this.isMyMain() && G.cards[uid].owner===me, pend=G.pending;
    const basic=[], effects=[], info=[];
    if (this.o.assist && !this.observing && pend?.p===me && ['counter','block'].includes(pend.type) && pend.options.includes(uid)) {
      basic.push({label:pend.type==='counter'?'이 카드로 카운터 사용':'이 블로커로 막기',run:()=>this.send({type:pend.type,uid})});
    }
    if (main && L.play.includes(uid)) basic.push({label:c.type==='event'?'손패 이벤트 사용':'손에서 내기',note:'비용 · 액티브 두웅!! '+E.costOf(G,this.db,uid)+'장',run:()=>this.playCard(uid)});
    if (main && L.attack.includes(uid)) basic.push({label:'어택하기',note:'다음 단계에서 상대 대상을 골라요.',run:()=>{this.sel={mode:'attack',uid};this.render();}});
    if (main && L.attachDon && (uid===P.leader || P.chars.includes(uid))) {
      for(const n of new Set([1,P.donActive])) basic.push({label:'두웅!! '+(n===1?'1장':'전부 '+n+'장')+' 붙이기',note:'내 턴 파워 +'+n*1000,run:()=>this.send({type:'attachDon',uid,n})});
    }
    const abilities=E.effectsOf(this.db,c.no).abilities;
    const multi=abilities.filter(ab=>ab.timing==='activateMain').length>1;
    abilities.forEach((ab,i)=>{
      if(ab.timing!=='activateMain') return;
      const x=explainAbility(ab,c), ready=main && L.activate.some(a=>a.uid===uid && a.i===i && !a.event);
      // Number the choices the player sees, but send the original engine index (including other timings).
      const name=multi?'효과 '+(effects.length+1):'효과';
      const fieldOnly=P.hand.includes(uid) && ab.activeIn!=='hand' && !ready;
      const limitation=x.manual ? '미지원 단계는 적용되지 않아요.'+(ab.cost.length?' 효과가 적용되지 않아도 비용은 지불할 수 있어요.':'') : '';
      effects.push({label:'기동: 메인'+(multi?' · '+name:''),
        button:fieldOnly?'필드에서 발동 가능':ready?name+' 발동':name+' · 지금 발동할 수 없음',
        note:[fieldOnly?'손패에서는 발동할 수 없어요. 필드에 낸 뒤 조건을 확인하세요.':x.when, limitation, x.condition && '조건 · '+x.condition, '비용 · '+(x.cost||'별도 지불 없음'), x.result].filter(Boolean).join('\n'),
        raw:ab.src,run:ready?()=>this.send({type:'activate',uid,i}):null});
    });
    if(this.o.onCardInfo) info.push({label:'카드 설명 보기',note:'읽기 전용 · 게임은 바뀌지 않아요.',run:()=>this.o.onCardInfo(c.no)});
    return [{title:'기본 행동',key:'basic',rows:basic,empty:'지금 할 수 있는 기본 행동이 없어요.'},{title:'카드 효과',key:'effect',rows:effects,empty:'직접 누르는 기동 효과가 없어요. 다른 효과는 카드 설명에서 읽어요.'},{title:'정보',key:'info',rows:info,empty:'이 화면에는 별도 카드 설명이 없어요.'}];
  }
  openMenu(node, uid) {
    this.closeMenu(); this.hideZoom();
    const sections=this.menuSections(uid); if(!sections) return;
    const rev=this.revision;
    const help=this.o.assist && !this.observing && this.G.cards[uid].owner===this.me ? mentorHtml(cardMentor(this.G,this.db,uid,this.me,this.legal)) : '';
    const {el:m, primary}=buildCardSheet(this, uid, sections, {help});
    const dismiss=()=>{this.closeMenu();node.focus({preventScroll:true});}; m.querySelector('[data-close]').onclick=e=>{e.stopPropagation();dismiss();};
    const guard=()=>this.menu===m && rev===this.revision && !this.busy && !this.sending && !this.destroyed;
    m.querySelectorAll('button').forEach(b=>{ if(!b._run) return; const run=b._run; b.onclick=e=>{e.stopPropagation(); if(!guard()) return; this.closeMenu(); run();}; });
    const bottomSheet = window.matchMedia('(max-width:760px), (max-height:520px)').matches;
    if (bottomSheet) m.classList.add('cs-bottom');
    document.body.appendChild(m);
    if (!bottomSheet) {
      const r = node.getBoundingClientRect();
      const mh = Math.min(m.offsetHeight, window.innerHeight-16), mw = m.offsetWidth;
      const rightOfCard = r.right + 10, leftOfCard = r.left - mw - 10;
      let left;
      if (rightOfCard + mw <= window.innerWidth-10) left = rightOfCard;
      else if (leftOfCard >= 10) left = leftOfCard;
      else left = Math.min(window.innerWidth-mw-10, Math.max(10, r.left + r.width/2 - mw/2));
      const top = Math.max(8, Math.min(r.top + r.height/2 - mh/2, window.innerHeight - mh - 8));
      m.style.left = left + 'px'; m.style.top = top + 'px'; m.style.maxHeight = (window.innerHeight - 16) + 'px';
    }
    node.classList.add('cs-open');
    this.menu = m; this.menuUid = uid;
    this.menuPrimary = primary?.run ? () => { if (rev === this.revision && !this.busy && !this.sending && !this.destroyed) { this.closeMenu(); primary.run(); } } : null;
    (m.querySelector('.cs-primary:not(:disabled)') || m.querySelector('[data-close]'))?.focus({preventScroll:true});
    m.onkeydown = e => { if (e.key === 'Escape') { e.preventDefault(); dismiss(); } };
  }
  playCard(uid) {
    const G = this.G, me = this.me, P = G.players[me]; const c = this.cardOf(uid);
    if (c.type === 'character' && P.chars.length >= E.MAX_CHARS) {
      this.sel = { mode: 'replace', uid }; this.render();
      return;
    }
    this.send({ type: 'play', uid });
  }
  showTrash(p) {
    const P = this.G.players[p];
    const bg = document.createElement('div'); bg.className = 'modal-bg';
    bg.innerHTML = `<div class="modal"><button class="x ghost">닫기</button><h2>${esc(P.name)} 트래시 (${P.trash.length})</h2><div class="decklist">${P.trash.map(u => { const c = this.cardOf(u); return c ? `<div class="cthumb" data-no="${c.no}"><img src="${imgHi(c)}"></div>` : ''; }).join('')}</div></div>`;
    bg.onclick = (e) => { if (e.target === bg || e.target.closest('.x')) bg.remove(); const t = e.target.closest('[data-no]'); if (t) { bg.remove(); this.o.onCardInfo && this.o.onCardInfo(t.dataset.no); } };
    document.body.appendChild(bg);
  }
}

// 로컬 컨트롤러: 엔진 직접 실행 + AI 자동 진행
export class LocalMatch {
  constructor(board, db, G, { aiDelay = 700, onEvents } = {}) {
    this.b = board; this.db = db; this.G = G; this.aiDelay = aiDelay; this.onEvents = onEvents; this.stopped = false;
    board.o.send = (a) => this.act(board.me, a);
  }
  takeEvents() {
    const G = this.G, events = G.events || []; G.events = [];
    // In an ordinary local practice match this is an acknowledgement, not a choice.
    // Preserve the original manual event and the engine's skipped-effect log. Never
    // answer optional effects, sandbox rulings, targets or another player's input.
    if (this.b.o.mode === 'practice' && G.sandbox !== true) {
      for (let k = 0; k < 128 && G.winner === null && G.pending?.type === 'manual'; k++) {
        E.apply(G, this.db, G.pending.p, {type:'manualDone'});
        events.push(...G.events); G.events = [];
      }
    }
    return events;
  }
  async start() { const events = this.takeEvents(); await this.b.update(this.G, events); this.loop(); }
  async act(p, a) {
    if (this.stopped || this.b.busy || this.b.destroyed) return;
    E.apply(this.G, this.db, p, a);
    const evs = this.takeEvents();
    this.onEvents && this.onEvents(a, evs, p);
    await this.b.update(this.G, evs);
    this.loop();
  }
  async loop() {
    if (this.looping || this.stopped) return; this.looping = true;
    try {
      while (!this.stopped && this.G.winner === null) {
        let acted = false;
        for (const p of [0, 1]) {
          if (this.b.o.mode === 'practice' ? p !== 1-this.b.me : !this.G.ai[p]) continue;
          while (this.hold && !this.stopped) await sleep(150);
          if (this.stopped || this.b.destroyed) return;
          const a = (this.b.o.opponentStep || E.aiStep)(this.G, this.db, p);
          if (!a) continue;
          await sleep(this.aiDelay * this.b.o.speed);
          if (this.stopped || this.b.destroyed) return;
          try { E.apply(this.G, this.db, p, a); }
          catch (err) {
            this.stopped = true; console.warn('AI action failed', a, err.message);
            const why = 'AI 행동을 적용할 수 없어 대전을 멈췄어요: ' + err.message;
            this.b.addLog(why); this.b.toast(why); this.b.el.querySelector('.ctrl').textContent = why;
            return; // Do not invent a pass or acknowledgement to recover from an invalid action.
          }
          const evs = this.takeEvents();
          this.onEvents && this.onEvents(a, evs, p);
          await this.b.update(this.G, evs);
          acted = true; break;
        }
        if (!acted) break;
      }
    } finally { this.looping = false; }
  }
  stop() { this.stopped = true; this.b.reader?.close(); }
}
