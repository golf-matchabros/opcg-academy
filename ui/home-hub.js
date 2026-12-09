/* 첫 화면 메인 메뉴: 배우기 · 대전 로비 · 내 덱 · 꾸미기를 크고 눈에 띄는 카드로 보여 준다. 기존 라우터/버튼을 그대로 재사용. */
(() => {
  const ICON = {
    learn: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M6 12c6-3 12-3 18 1 6-4 12-4 18-1v26c-6-3-12-3-18 1-6-4-12-4-18-1z" fill="#fffaf0" stroke="#1b3a5c" stroke-width="3" stroke-linejoin="round"/><path d="M24 13v26" stroke="#1b3a5c" stroke-width="3"/><path d="M11 20c3-1 6-1 9 .5M11 27c3-1 6-1 9 .5M28 20.5c3-1.500 6-1.500 9-.5M28 27.500c3-1.500 6-1.500 9-.5" stroke="#d7191f" stroke-width="2.500" stroke-linecap="round" fill="none"/></svg>',
    lobby: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M10 6l10 10-4 4L6 10zM38 6l4 4-10 10-4-4z" fill="#fffaf0" stroke="#1b3a5c" stroke-width="3" stroke-linejoin="round"/><path d="M18 18l14 14M30 18L16 32" stroke="#1b3a5c" stroke-width="3" stroke-linecap="round"/><path d="M13 31l-5 5 4 4 5-5M35 31l5 5-4 4-5-5" fill="#ffd23f" stroke="#1b3a5c" stroke-width="3" stroke-linejoin="round"/></svg>',
    deck: '<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="6" y="12" width="22" height="30" rx="3" fill="#cfe6ff" stroke="#1b3a5c" stroke-width="3" transform="rotate(-10 17 27)"/><rect x="16" y="8" width="22" height="30" rx="3" fill="#fffaf0" stroke="#1b3a5c" stroke-width="3"/><path d="M27 16l2.500 5 5.500.8-4 3.900 1 5.500-5-2.600-5 2.600 1-5.500-4-3.900 5.500-.8z" fill="#ffd23f" stroke="#1b3a5c" stroke-width="2" stroke-linejoin="round"/></svg>',
    deco: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 5l4.500 11.500L40 21l-11.500 4.500L24 37l-4.500-11.500L8 21l11.500-4.500z" fill="#ffd23f" stroke="#1b3a5c" stroke-width="3" stroke-linejoin="round"/><path d="M38 31l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#fffaf0" stroke="#1b3a5c" stroke-width="2.500" stroke-linejoin="round"/></svg>'
  };
  ICON.friend = '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="17" cy="16" r="7" fill="#fffaf0" stroke="#1b3a5c" stroke-width="3"/><circle cx="33" cy="18" r="6" fill="#ffd23f" stroke="#1b3a5c" stroke-width="3"/><path d="M5 40c0-8 5-12 12-12s12 4 12 12zM30 40c0-6 3-9 8-9s6 3 6 9z" fill="#fffaf0" stroke="#1b3a5c" stroke-width="3" stroke-linejoin="round"/></svg>';
  const ITEMS = [
    { k: 'learn', n: 1, cls: 'hub-learn', title: '배우기', sub: '모션으로 처음부터', href: '#/learn' },
    { k: 'deck', n: 2, cls: 'hub-deck', title: '내 덱', sub: '덱 고르기 · 만들기', href: '#/workshop' },
    { k: 'lobby', n: 3, cls: 'hub-lobby', title: 'AI 연습', sub: 'AI와 연습 대전', href: '#/play' },
    { k: 'friend', n: 4, cls: 'hub-friend', title: '방 만들기', sub: '친구와 대전', href: '#/table/new' }
  ];
  const PNG = n => `<img src="img/ico/${n}.png?v=2" alt="" width="64" height="64">`;
  ICON.learn = PNG('learn'); ICON.deck = PNG('deck'); ICON.lobby = PNG('ai'); ICON.friend = PNG('friend');
  const CHIPS = [
    { i: 'deco', t: '꾸미기', s: '카드 뒷면 · 매트', go: 'deco' },
    { i: 'dict', t: '카드 사전', s: '효과 검색', href: '#/cards' },
    { i: 'rules', t: '규칙 요약', s: '한눈에 보기', href: '#/rules' }
  ];
  function mount() {
    const lobby = document.querySelector('main .port-lobby');
    if (!lobby || lobby.querySelector(':scope > .hub-menu')) return;
    const nav = document.createElement('nav');
    nav.className = 'hub-menu'; nav.setAttribute('aria-label', '메인 메뉴');
    nav.innerHTML = ITEMS.map(i => `<a class="hub-card ${i.cls}" href="${i.href || '#'}" data-go="${i.go || ''}"><span class="hub-step" aria-hidden="true">${i.n}</span><span class="hub-ico">${ICON[i.k]}</span><span class="hub-txt"><b>${i.title}</b><small>${i.sub}</small></span><span class="hub-arrow" aria-hidden="true">›</span></a>`).join('');
    nav.insertAdjacentHTML('beforeend', '<div class="hub-chips">' + CHIPS.map(c => `<a class="hub-chip" href="${c.href || '#'}" data-go="${c.go || ''}">${PNG(c.i)}<span><b>${c.t}</b><small>${c.s}</small></span></a>`).join('') + '</div>');
    nav.addEventListener('click', e => {
      const a = e.target.closest('.hub-card, .hub-chip'); if (!a) return;
      const go = a.dataset.go; if (!go) return;
      e.preventDefault();
      if (go === 'lobby') (document.querySelector('.port-hall') || lobby).scrollIntoView({ behavior: 'smooth', block: 'start' });
      if (go === 'deco') [...document.querySelectorAll('header nav button')].find(b => b.textContent.trim() === '꾸미기')?.click();
    });
    lobby.prepend(nav);
  }
  const isHome = () => ['', '#', '#/', '#/home'].includes(location.hash);
  function enhanceRoom() {
    const mk = document.getElementById('mk'); const main = document.querySelector('main');
    if (!mk || !main || main.querySelector('.room-steps')) return;
    const h1 = main.querySelector('h1');
    h1.textContent = '초대 코드 방';
    const lead = h1.nextElementSibling; if (lead) lead.textContent = '방을 만들고 코드를 알려주면 바로 대결! 원하면 비밀번호도 걸 수 있어. (랭킹에는 반영되지 않아)';
    h1.insertAdjacentHTML('afterend', '<ol class="room-steps"><li><b>1</b><span>이름과 덱 고르기</span></li><li><b>2</b><span>방장은 <em>방 만들기</em><br>친구는 <em>코드 입력</em></span></li><li><b>3</b><span>둘 다 모이면<br>자동으로 대전 시작</span></li></ol>');
    const modeLab = document.getElementById('mode')?.closest('label'); const urlw = document.getElementById('urlw'); const note = document.getElementById('mode-note');
    const det = document.createElement('details'); det.className = 'room-adv'; det.innerHTML = '<summary>연결 방식 바꾸기 (보통은 그대로 두면 돼요)</summary>';
    [modeLab, urlw, note].forEach(n => n && det.append(n));
    main.querySelector('.room-roles').after(det);
    const u = document.getElementById('url'); if (u && /^https?:$/.test(location.protocol)) u.value = (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host;
    const dk = document.getElementById('dk');
    if (dk && window.__decks) {
      const D = window.__decks, wrap = dk.closest('label'); wrap.classList.add('dk-wrap');
      const tile = document.createElement('button'); tile.type = 'button'; tile.className = 'dk-tile';
      const M = window.__mydecks;
      const show = () => {
        const e = (M ? M.list() : D.entries()).find(x => x.id === dk.value) || D.entries().find(x => x.id === dk.value); if (!e) { tile.textContent = '덱을 골라 주세요'; return; }
        tile.innerHTML = `<img alt="" src="${e.leader.thumb || e.leader.img}"><span><small>${e.category === 'personal' ? '내 덱' : e.category === 'recommended' ? '추천 덱' : e.category === 'starter' ? '스타트 덱' : e.category === 'tournament' ? '대회 입상' : '자동 구성'}</small><b></b><i>눌러서 덱 바꾸기 ›</i></span>`;
        tile.querySelector('b').textContent = e.name;
      };
      dk.hidden = true; dk.style.display = 'none'; wrap.append(tile);
      if (M && !dk.dataset.touched) { const act = M.main(); if (act && [...dk.options].some(o => o.value === act)) dk.value = act; }
      const choose = () => D.pick({ side: 0, simple: !!M, title: '내 덱 선택', mainId: M?.main(), selected: dk.value, entries: M ? M.playable() : D.entries(), onAdd: M ? () => M.openAdd(() => choose()) : null, onPick: id => { if (![...dk.options].some(o => o.value === id)) dk.add(new Option(id, id)); dk.value = id; dk.dataset.touched = '1'; show(); } });
      tile.onclick = choose;
      show();
    }
    const st = document.getElementById('st'); const banner = document.createElement('div'); banner.className = 'room-code'; banner.hidden = true; main.querySelector('.room-roles').before(banner);
    const sync = () => {
      const m = /방 코드\s+([A-Z0-9]{4,8})\s*·\s*(.*)/.exec(st.textContent || '');
      if (!m) { banner.hidden = true; return; }
      banner.hidden = false;
      banner.innerHTML = `<div><small>친구에게 이 코드를 알려주세요</small><b>${m[1]}</b></div><button type="button" class="copy">코드 복사</button><p>${m[2].replace(/\(.*\)/, '').trim()} · 이 화면은 열어 둔 채로 기다려요</p>`;
      banner.querySelector('.copy').onclick = e => { navigator.clipboard?.writeText(m[1]); e.target.textContent = '복사됨!'; setTimeout(() => e.target.textContent = '코드 복사', 1500); };
    };
    new MutationObserver(sync).observe(st, { childList: true, characterData: true, subtree: true }); sync();
    const rl = main.querySelectorAll('.room-roles > div');
    if (rl[0]) { rl[0].querySelector('small').textContent = '방장이라면'; rl[0].querySelector('b').textContent = '방을 만들고 코드를 알려주세요'; }
    if (rl[1]) { rl[1].querySelector('small').textContent = '참가자라면'; rl[1].querySelector('b').textContent = '받은 코드를 입력하세요'; }
  }
  function decorateShelf() {
    const rows = document.querySelectorAll('.dw-shelf .dw-shelf-row'); if (!rows.length || !window.__decks) return;
    let all = []; try { all = window.__decks.listAll(); } catch {}
    const det = rows[0].closest('details'); if (det && !det.dataset.opened) { det.open = true; det.dataset.opened = '1'; }
    rows.forEach((row, i) => {
      if (row.querySelector('.sh-img')) return;
      const d = all[i]; const L = d && window.__db.cards.get(d.leader);
      if (L) { const im = document.createElement('img'); im.className = 'sh-img'; im.alt = ''; im.src = L.thumb || L.img; row.prepend(im); }
      const b = document.createElement('span'); b.className = 'sh-badge ' + (d?.active ? 'main' : d?.registered ? 'ok' : ''); b.textContent = d?.active ? '대표 덱' : d?.registered ? '대전 가능' : '초안'; row.append(b);
      const act = document.createElement('div'); act.className = 'sh-actions'; row.querySelectorAll(':scope > button').forEach(x => act.append(x)); row.append(act);
    });
  }
  function tidy() {
    if (document.body.dataset.route === 'workshop' || /workshop/.test(location.hash)) decorateShelf();
    const seg = (location.hash.replace(/^#\/?/, '').split(/[/?]/)[0]) || 'home';
    if (seg === 'presets') { location.replace('#/workshop'); return; }
    if (seg === 'online' || seg === 'match') { location.replace('#/room'); return; }
    document.body.dataset.route = seg;
    document.querySelector('.port-extra')?.remove();
    if (seg === 'room') enhanceRoom();
    document.body.classList.toggle('is-home', isHome());
    // 오들리즈 문구 제거 (헤더 작은 글씨, 로비 머리글)
    document.querySelectorAll('header a[aria-label="오들리즈 연습실 홈"] *').forEach(e => { if (e.children.length === 0 && /ODDLYS/i.test(e.textContent)) e.remove(); });
    document.querySelectorAll('main *').forEach(e => { if (e.children.length === 0 && /^\s*ODDLYS\s*\/\s*/.test(e.textContent)) e.textContent = e.textContent.replace(/^\s*ODDLYS\s*\/\s*/, ''); });
  }
  addEventListener('hashchange', tidy);
  new MutationObserver(() => { mount(); tidy(); }).observe(document.documentElement, { childList: true, subtree: true });
  mount(); tidy();
})();

/* 만화풍 버튼: 텍스트 끝 화살표(→, ›)를 굵은 만화 화살표 아이콘으로 교체 */
(() => {
  const ARROW = '<svg class="op-arr" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h12M11 5l8 7-8 7" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const SEL = 'a.port-practice-cta, .journey-bar a, .journey-bar button, .hub-arrow, main a.btn, main button, main a[class*="cta"], main a[class*="go"]';
  function fix() {
    document.querySelectorAll(SEL).forEach(e => {
      if (e.dataset.arr) return;
      if (e.classList.contains('hub-arrow')) { e.dataset.arr = 1; e.innerHTML = ARROW; return; }
      if (e.children.length === 0 && /\s*[→›»]\s*$/.test(e.textContent)) { e.dataset.arr = 1; e.innerHTML = e.textContent.replace(/\s*[→›»]\s*$/, '') + ARROW; }
    });
  }
  new MutationObserver(fix).observe(document.documentElement, { childList: true, subtree: true }); fix();
})();
