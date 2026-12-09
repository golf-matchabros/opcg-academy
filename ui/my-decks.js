/* 내 덱 보관함: 처음엔 대표 덱 3개만 → 추천 덱을 "추가" → 대전에서는 보관함 덱만 선택 (덱 얼굴 = 리더 카드 한 장) */
(() => {
  const KEY = 'opcg.collection.v1', SEED = ['starter-st21', 'starter-st02', 'starter-st23'], MAXNAME = 22;
  const D = () => window.__decks, DB = () => window.__db;
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch { return null; } };
  const write = s => localStorage.setItem(KEY, JSON.stringify(s));
  function state() {
    let s = read();
    if (!s || !Array.isArray(s.ids)) {
      const have = new Set(D().entries().map(e => e.id));
      s = { ids: SEED.filter(i => have.has(i)), alias: {}, main: null };
      s.main = s.ids[0] || null; write(s);
    }
    s.alias = s.alias || {}; return s;
  }
  function list() {
    const s = state(), ent = new Map(D().entries().map(e => [e.id, e]));
    const out = [];
    let mine = []; try { mine = D().listAll(); } catch {}
    for (const d of mine) {
      const e = ent.get(d.id), L = DB().cards.get(d.leader); if (!L) continue;
      out.push(e ? { ...e, mine: true } : { id: d.id, name: d.name, leader: L, category: 'personal', draft: true, mine: true });
    }
    for (const id of s.ids) { const e = ent.get(id); if (e && !id.startsWith('personal:')) out.push(e); }
    out.forEach(e => { e.name = s.alias[e.id] || e.name; });
    const mainId = mainOf(s, out);
    out.sort((a, b) => (b.id === mainId) - (a.id === mainId));
    return out;
  }
  function mainOf(s, l) { const ok = l.filter(e => !e.draft); return ok.find(e => e.id === s.main)?.id || ok.find(e => e.id === D().activeId?.())?.id || ok[0]?.id || null; }
  const playable = () => list().filter(e => !e.draft);
  const main = () => mainOf(state(), list());
  function add(id) { const s = state(); if (!s.ids.includes(id)) s.ids.push(id); write(s); }
  function remove(id) { const s = state(); s.ids = s.ids.filter(x => x !== id); delete s.alias[id]; if (s.main === id) s.main = null; write(s); }
  function setMain(id) { const s = state(); s.main = id; write(s); if (id.startsWith('personal:')) D().setActive(id); }
  function rename(id, name) { const s = state(); const n = (name || '').trim().slice(0, MAXNAME); if (n) s.alias[id] = n; else delete s.alias[id]; write(s); }
  window.__mydecks = { list, playable, main, add, remove, setMain, rename, state, openAdd };

  // ---- 덱 추가 창 (추천 · 스타트 · 대회 · 새로 만들기) ----
  function openAdd(done) {
    const have = new Set(list().map(e => e.id));
    const entries = D().entries().filter(e => ['recommended', 'starter', 'tournament', 'auto'].includes(e.category) && !have.has(e.id));
    D().pick({
      side: 0, title: '보관함에 덱 추가', selected: null, entries, tabs: ['recommended', 'starter', 'tournament', 'auto'],
      onPick: id => {
        if (id.startsWith('auto:')) {
          const d = D().makeDraft({ leader: id.slice(5) }); D().save(d, false);
          rerender(() => { document.body.dataset.editing = d.id; openEditorFor(d.id); });
        } else { add(id); done && done(id); toast('보관함에 추가했어!'); buildShelf(true); }
      }
    });
  }
  function toast(t) { const n = document.createElement('div'); n.className = 'md-toast'; n.textContent = t; document.body.append(n); setTimeout(() => n.remove(), 1800); }
  function rerender(cb) { location.hash = '#/home'; setTimeout(() => { location.hash = '#/workshop'; const t = setInterval(() => { if (document.querySelector('.deck-workshop .dw-library')) { clearInterval(t); cb && setTimeout(cb, 50); } }, 80); }, 60); }

  // ---- 내 덱 화면(작업실) 상단: 보관함 ----
  function hiddenRowFor(id) {
    let all = []; try { all = D().listAll(); } catch {}
    const i = all.findIndex(d => d.id === id);
    return i >= 0 ? document.querySelectorAll('.dw-library .dw-shelf-row')[i] : null;
  }
  function openEditorFor(id) {
    const row = hiddenRowFor(id);
    if (row) { document.body.dataset.editing = id; [...row.querySelectorAll('button')].find(b => /편집/.test(b.textContent))?.click(); document.querySelector('.dw-editor')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  }
  // 보관함에 있는 추천·스타트·대회 덱을 "그 덱 자체"로 편집: 내 덱으로 바꿔 끼우고(자리·이름·대표 유지) 편집기를 연다. 복사본이 따로 생기지 않는다.
  function editInPlace(e) {
    const src = (DB().decks || []).find(d => d.id === e.id); if (!src) { toast('이 덱은 편집할 수 없어요'); return; }
    const wasMain = main() === e.id;
    const d = D().makeDraft({ preset: src }); d.name = (e.name || src.name).slice(0, 22);
    try { D().save(d, true); } catch { D().save(d, false); }
    const s = state(); s.ids = s.ids.filter(x => x !== e.id); delete s.alias[e.id]; write(s);
    if (wasMain) setMain(d.id);
    rerender(() => { document.body.dataset.editing = d.id; openEditorFor(d.id); });
  }
  function sheet(e) {
    const dlg = document.createElement('dialog'); dlg.className = 'md-sheet';
    const isMain = e.id === main();
    dlg.innerHTML = `<img alt="" src="${e.leader.thumb || e.leader.img}"><div class="md-sh-body"><h3></h3><p class="md-sub"></p>
      <div class="md-act"><button data-a="main" ${e.draft ? 'disabled' : ''}>${isMain ? '대표 덱이에요' : '대표 덱으로 쓰기'}</button><button data-a="rename">이름 바꾸기</button><button data-a="edit">카드 구성 편집</button><button data-a="del" class="danger">${e.mine ? '삭제' : '보관함에서 빼기'}</button></div><button class="md-close" data-a="x">닫기</button></div>`;
    dlg.querySelector('h3').textContent = e.name; dlg.querySelector('.md-sub').textContent = (e.draft ? '아직 초안이에요 · 대전에 쓰려면 편집에서 "대전용 덱으로 저장"' : '리더 ' + e.leader.name) ;
    dlg.onclick = ev => {
      const a = ev.target.closest('button')?.dataset.a; if (!a) { if (ev.target === dlg) dlg.close(); return; }
      if (a === 'x') dlg.close();
      if (a === 'main') { setMain(e.id); dlg.close(); buildShelf(true); }
      if (a === 'rename') { const n = prompt('덱 별칭 (최대 22자)', e.name); if (n !== null) { rename(e.id, n); dlg.close(); buildShelf(true); } }
      if (a === 'edit') { dlg.close(); if (e.mine) openEditorFor(e.id); else editInPlace(e); }
      if (a === 'del') {
        dlg.close();
        if (e.mine) { const row = hiddenRowFor(e.id); [...(row?.querySelectorAll('button') || [])].find(b => /삭제/.test(b.textContent))?.click(); setTimeout(() => buildShelf(true), 400); }
        else if (confirm(`‘${e.name}’을(를) 보관함에서 뺄까요?`)) { remove(e.id); buildShelf(true); }
      }
    };
    dlg.addEventListener('close', () => dlg.remove(), { once: true }); document.body.append(dlg); dlg.showModal();
  }
  function buildShelf(force) {
    const ws = document.querySelector('.deck-workshop'); if (!ws || !D() || !DB()) return;
    let sec = ws.querySelector('.md-shelf');
    if (sec && !force) return;
    if (!sec) { sec = document.createElement('section'); sec.className = 'md-shelf'; ws.querySelector('.dw-head').after(sec); }
    const items = list(), mainId = main();
    sec.innerHTML = `<h2>내 덱 보관함</h2><p class="md-hint">대전에서는 여기 있는 덱만 고를 수 있어요. 덱을 눌러 대표로 정하거나 이름을 바꿔요.</p><div class="md-grid"></div>`;
    const g = sec.querySelector('.md-grid');
    for (const e of items) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'md-deck'; if (e.id === mainId) b.dataset.main = '1'; if (e.draft) b.dataset.draft = '1';
      b.innerHTML = `<img alt="" src="${e.leader.thumb || e.leader.img}"><strong></strong>`;
      b.querySelector('strong').textContent = e.name;
      if (e.id === mainId) b.insertAdjacentHTML('beforeend', '<em class="md-badge main">대표</em>'); else if (e.draft) b.insertAdjacentHTML('beforeend', '<em class="md-badge">초안</em>');
      b.onclick = () => sheet(e); g.append(b);
    }
    const add = document.createElement('button'); add.type = 'button'; add.className = 'md-deck md-add'; add.innerHTML = '<span class="md-plus">＋</span><strong>덱 추가</strong><small>추천 덱 · 새로 만들기</small>'; add.onclick = () => openAdd(); g.append(add);
  }
  function editorChrome() {
    const ed = document.querySelector('.deck-workshop .dw-editor'); if (!ed || ed.querySelector('.md-back')) return;
    const back = document.createElement('button'); back.type = 'button'; back.className = 'md-back'; back.textContent = '← 보관함으로'; back.onclick = () => { delete document.body.dataset.editing; buildShelf(true); window.scrollTo({ top: 0, behavior: 'smooth' }); };
    ed.prepend(back);
  }
  function tick() {
    if (!window.__decks || !window.__db) return;
    if (!/workshop/.test(location.hash)) { delete document.body.dataset.editing; return; }
    if (/^#\/workshop\/.+/.test(location.hash)) document.body.dataset.editing = 'clone';
    buildShelf(false); editorChrome();
    const h = document.querySelector('.deck-workshop .dw-head h1'); if (h && h.textContent !== '내 덱 보관함') { h.textContent = '내 덱 보관함'; const p = document.querySelector('.deck-workshop .dw-head p'); if (p) p.textContent = '처음엔 대표 덱 3개만 있어요. 마음에 드는 추천 덱을 추가하세요.'; }
  }
  new MutationObserver(tick).observe(document.documentElement, { childList: true, subtree: true });
  addEventListener('hashchange', tick); tick();
})();
