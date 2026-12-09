// One-tap card sheet: the big card, its text, a plain-language reading and every
// legal action live in a single panel. A second tap on the same card runs the
// first (primary) action, so experienced players never need a second menu.
import * as E from '../engine/core.js?v=202612121600';
import { explainCard } from '../engine/explain.js?v=202612020300';
import { easySentence, glossify } from './easy.js?v=202612020300';
import { detailHtml, keywordDetail } from './easy-detail.js?v=202612121500';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const TYPE_KO = { leader: '리더', character: '캐릭터', event: '이벤트', stage: '스테이지' };
const COLOR_KO = { red: '적', green: '녹', blue: '청', purple: '자', black: '흑', yellow: '황' };
const IMGV = 'official-sample-1';
const big = c => `img/m/${c.no}.webp?v=${IMGV}`;
const small = c => `${c.thumb || c.img}?v=${IMGV}`;

export function highlightCardText(t) {
  return esc(t).replace(/【[^】]+】/g, m => `<span class="cs-kw">${m}</span>`).replace(/《[^》]+》/g, m => `<b class="cs-trait">${m}</b>`).replace(/\n/g, '<br>');
}

const firstTurn = (G, p) => (G.players[p].turnsTaken ?? (G.turn <= 2 ? 1 : 2)) === 1;

// Why a card the player is looking at cannot act right now. Plain words, one line.
export function whyNot(board, uid) {
  const G = board.G, db = board.db, me = board.me, i = G.cards[uid], c = board.cardOf(uid);
  if (!i || !c || i.owner !== me || board.observing || G.winner !== null) return '';
  const P = G.players[me], L = board.legal || { play: [], attack: [], activate: [] };
  const myTurn = G.active === me;
  if (P.hand.includes(uid)) {
    const counterOnly = c.type === 'event' && !E.effectsOf(db, c.no).abilities.some(a => a.timing === 'main');
    if (counterOnly) return '상대가 어택할 때(카운터 단계) 쓰는 이벤트예요.';
    if (!myTurn) return c.counter ? `상대 어택 때 카운터로 버리면 파워 +${c.counter}이에요.` : '내 턴 메인 페이즈에 낼 수 있어요.';
    if (G.phase !== 'main' || G.pending || G.battle) return '';
    if (L.play.includes(uid)) return '';
    const cost = E.costOf(G, db, uid);
    if (cost > P.donActive) return `코스트 ${cost}인데 세워진 두웅!!이 ${P.donActive}장이라 ${cost - P.donActive}장 모자라요.`;
    return '지금은 낼 조건이 맞지 않아요.';
  }
  if (uid === P.leader || P.chars.includes(uid)) {
    if (!myTurn) return '';
    if (G.phase !== 'main' || G.pending || G.battle) return '';
    if (L.attack.includes(uid)) return '';
    if (firstTurn(G, me)) return '자기 첫 턴에는 누구도 어택할 수 없어요.';
    if (i.rested) return '이미 레스트(누운) 상태라 이번 턴엔 어택할 수 없어요.';
    if (i.playedTurn === G.turn) return '이번 턴에 나온 캐릭터는 어택할 수 없어요(【속공】 제외).';
    if (E.canAttack(G, db, uid) && !E.attackTargets(G, db, uid).length) return '어택할 수 있는 대상이 없어요.';
    return '';
  }
  return '';
}

function statLine(board, uid, c) {
  const G = board.G, i = G.cards[uid];
  const onField = i && (['leader', 'chars', 'stage'].includes(i.zone) || G.players[i.owner].leader === uid);
  const out = [];
  out.push(`<span class="cs-chip cs-type">${TYPE_KO[c.type] || ''} · ${c.colors.map(k => COLOR_KO[k]).join('')}</span>`);
  if (c.type === 'leader') out.push(`<span class="cs-chip">라이프 ${c.life}</span>`);
  else if (c.cost != null) out.push(`<span class="cs-chip">코스트 ${c.cost}</span>`);
  if (c.power != null) {
    let now = '';
    if (onField && c.type !== 'stage') { const pw = E.power(G, board.db, uid); if (pw !== c.power) now = ` → <b class="${pw > c.power ? 'up' : 'down'}">${pw}</b>`; }
    out.push(`<span class="cs-chip">파워 ${c.power}${now}</span>`);
  }
  if (c.counter) out.push(`<span class="cs-chip cs-counter">카운터 +${c.counter}</span>`);
  if (i?.don) out.push(`<span class="cs-chip cs-don">두웅!! ${i.don}장 붙음</span>`);
  if (onField && i.rested) out.push('<span class="cs-chip">레스트</span>');
  return out.join('');
}

function easyHtml(board, c) {
  let ex;
  try { ex = explainCard(c.no, { [c.no]: E.effectsOf(board.db, c.no) }, board.db.list || [...board.db.cards.values()]); } catch { ex = null; }
  const g = board.db.glossary || {};
  const rows = [];
  for (const k of ex?.keywords || []) { const kd = keywordDetail(k.keyword); rows.push(`<li><b class="cs-kw">【${esc(String(k.name).replace(/[【】\[\]]/g, ''))}】</b> ${esc(kd ? kd[1] : k.text)}</li>`); }
  const rawAbs = (() => { try { return E.effectsOf(board.db, c.no).abilities; } catch { return []; } })();
  (ex?.abilities || []).forEach((a, i) => rows.push(`<li>${glossify(easySentence(a.sentence), g)}${detailHtml(rawAbs[i], c)}${a.manual ? ' <small class="cs-warn">(연습판 자동 판정 미지원)</small>' : ''}</li>`));
  return rows.length ? `<ul class="cs-easy">${rows.join('')}</ul>` : '';
}

// sections: Board.menuSections() output. Returns {el, primary} where primary runs the first basic action.
export function buildCardSheet(board, uid, sections, { help = '' } = {}) {
  const c = board.cardOf(uid), G = board.G;
  const owner = G.cards[uid]?.owner;
  const basic = sections.find(s => s.key === 'basic')?.rows || [];
  const effects = sections.find(s => s.key === 'effect')?.rows || [];
  const info = sections.find(s => s.key === 'info')?.rows || [];
  const primary = basic.find(r => r.run) || effects.find(r => r.run) || null;
  const why = whyNot(board, uid);
  const txt = [c.text, c.trigger].filter(Boolean).join('\n');
  const zone = owner === board.me ? (G.players[owner].hand.includes(uid) ? '내 손패' : '내 필드') : '상대 필드';
  const easy = easyHtml(board, c);
  const openEasy = !board.plainPractice;
  const m = document.createElement('div');
  m.className = 'menu cs-sheet'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-label', c.name + ' 카드');
  m.innerHTML = `<header class="cs-head"><div><small>${esc(zone)} · ${esc(c.no)}</small><h3>${esc(c.name)}</h3></div><button type="button" class="cs-close" data-close aria-label="닫기">✕</button></header>
  <div class="cs-body">
    <figure class="cs-art"><img alt="${esc(c.name)}" src="${esc(small(c))}"></figure>
    <div class="cs-info">
      <div class="cs-stats">${statLine(board, uid, c)}</div>
      ${c.traits?.length ? `<div class="cs-traits">${c.traits.map(t => `<span>${esc(t)}</span>`).join('')}</div>` : ''}
      <section class="cs-actions" data-group="basic">${basic.length || effects.some(r => r.run) ? '' : `<p class="cs-none">${why ? '' : '지금 이 카드로 할 수 있는 행동은 없어요.'}</p>`}${why ? `<p class="cs-why">⚠ ${esc(why)}</p>` : ''}</section>
      <section class="cs-text"><h4>카드 효과</h4>${txt.trim() ? `<div class="cs-orig">${highlightCardText(txt)}</div>` : '<div class="cs-orig cs-vanilla">효과 없는 카드예요. 코스트와 파워로 싸워요.</div>'}
        ${easy ? `<details class="cs-easybox" ${openEasy ? 'open' : ''}><summary>쉽게 풀어보기</summary>${easy}</details>` : ''}</section>
      ${effects.length ? '<section class="cs-effects" data-group="effect"><h4>직접 쓰는 효과</h4></section>' : ''}
      ${help ? `<details class="cs-help"><summary>초보 도우미 설명</summary>${help}</details>` : ''}
      <footer class="cs-foot">${primary ? `<small class="cs-retap">💡 카드를 한 번 더 누르면 「${esc(primary.button || primary.label)}」</small>` : ''}</footer>
    </div>
  </div>`;
  // upgrade to the large image once loaded
  const im = m.querySelector('.cs-art img'); const hi = new Image(); hi.onload = () => { im.src = hi.src; }; hi.src = big(c);
  im.onerror = () => { im.onerror = null; if (c.src) im.src = c.src; };
  const actionBox = m.querySelector('.cs-actions');
  basic.forEach((r, k) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'cs-act' + (r === primary ? ' cs-primary' : ''); b.disabled = !r.run;
    b.innerHTML = esc(r.button || r.label) + (r.note ? `<small>${esc(r.note)}</small>` : '');
    b._run = r.run; actionBox.append(b);
  });
  const effBox = m.querySelector('.cs-effects');
  effects.forEach(r => {
    const row = document.createElement('div'); row.className = 'cs-effect';
    row.innerHTML = `<strong>${esc(r.label)}</strong><p>${esc(r.note || '')}</p>`;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'cs-act cs-eff' + (r === primary ? ' cs-primary' : ''); b.disabled = !r.run; b.textContent = r.button || r.label; b._run = r.run;
    row.append(b); effBox.append(row);
  });
  const foot = m.querySelector('.cs-foot');
  info.forEach(r => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'cs-link'; b.textContent = r.label === '카드 설명 보기' ? '전체 설명 · 효과 시연 →' : r.label; b._run = r.run; foot.append(b);
  });
  return { el: m, primary };
}
