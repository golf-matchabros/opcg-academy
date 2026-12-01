// 레슨 0 · 클릭형 모션 설명: 누를 때마다 한 장면씩, 실제 카드가 움직이며 규칙을 보여 준다.
// 각 장면은 "앞 장면 + 바뀐 점"으로 정의한 상태이고, 화면은 상태만 보고 그린다(이전으로 가기도 같은 방식).
import { markPrimer } from './progress.js?v=202612012100';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const IMGV = 'official-sample-1';
const img = no => `img/m/${no}.webp?v=${IMGV}`;

const CARDS = { myLeader: 'ST01-001', oppLeader: 'ST02-001', sanji: 'ST01-004', brook: 'ST01-011', zoro: 'ST01-013', mofu: 'ST01-014', nami: 'ST01-007', jinbe: 'ST01-005', bege: 'ST02-004', apoo: 'ST02-008', killer: 'ST02-005' };
const HAND = ['sanji', 'brook', 'zoro', 'mofu', 'nami', 'jinbe'];
const PHASES = [['refresh', '리프레시'], ['draw', '드로우'], ['don', '두웅!!'], ['main', '메인'], ['end', '엔드']];

const BASE = {
  chapter: '시작', title: null, sub: null, h: '', p: '', phase: null, turn: null,
  leaders: false, myPower: 5000, myRested: false, oppShake: false,
  lifeMe: 0, lifeOpp: 0, killer: 'none', trigger: false,
  decks: false, cards: Object.fromEntries(HAND.map(k => [k, 'deck'])), lift: null,
  sanjiPower: 4000, sanjiRested: false, zzz: false,
  bege: 'none', begeRested: false, apoo: 'none',
  don: { active: 0, rested: 0, onLeader: 0, onSanji: 0 },
  arrow: null, compare: null, stamp: null, focus: [], summary: false,
};
const inHand = (...ks) => Object.fromEntries(ks.map(k => [k, 'hand']));
const STEPS = [
  { title: '원피스 카드게임', sub: '누를 때마다 한 장면씩, 1분 규칙 보기', h: '화면을 누르면 다음 장면으로 넘어가', p: '→ 키나 스페이스도 돼. 아래 ‘자동 재생’을 켜면 알아서 넘어가.' },
  { chapter: '게임 목표', title: null, sub: null, leaders: true, focus: ['myLeader', 'oppLeader'], h: '두 사람이 리더 카드 1장씩 들고 싸워', p: '아래가 나, 위가 상대야. 리더는 처음부터 필드에 있고, 리더의 색이 덱에 넣을 수 있는 카드 색을 정해.' },
  { lifeMe: 5, lifeOpp: 5, focus: ['lifeMe', 'lifeOpp'], h: '리더 옆 카드들이 라이프(체력)야', p: '장수는 리더 카드에 적혀 있어. 보통 4~5장이고, 이 루피는 5장이야.' },
  { lifeOpp: 0, focus: ['lifeOpp'], h: '대미지를 받을 때마다 라이프가 1장씩 줄어', p: '줄어든 라이프 카드는 맞은 사람의 패로 가. 맞을수록 손패는 늘어나는 셈이야.' },
  { stamp: { at: 'oppLeader', text: 'WIN!' }, oppShake: true, focus: [], h: '라이프 0장에서 한 번 더 맞으면 패배!', p: '이게 승리 조건이야. 상대 라이프를 다 깎고 리더를 한 번 더 때리면 이겨. (덱이 0장이 돼도 져)' },
  { chapter: '게임 준비', stamp: null, oppShake: false, lifeOpp: 0, lifeMe: 0, decks: true, focus: ['myDeck', 'donDeck'], h: '덱 50장 + 두웅!! 덱 10장', p: '오른쪽 더미가 메인 덱, 금색 더미가 두웅!! 덱이야. 두웅!!은 카드를 낼 때 쓰는 자원이자, 붙이면 힘이 되는 카드야.' },
  { cards: { ...inHand('sanji', 'brook', 'zoro', 'mofu', 'nami'), jinbe: 'deck' }, focus: [], h: '처음 5장을 뽑아', p: '마음에 안 들면 딱 한 번 전부 다시 뽑을 수 있어(멀리건).' },
  { lifeMe: 5, lifeOpp: 5, focus: ['lifeMe', 'lifeOpp'], h: '그다음 덱 위에서 라이프를 놓아', p: '리더에 적힌 수만큼(여기선 5장) 덱 위 카드를 뒷면으로 놓으면 준비 끝.' },
  { chapter: '내 턴의 흐름', phase: 'refresh', turn: '내 턴 · 후공', focus: ['ribbon'], h: '턴은 늘 5단계로 돌아가', p: '리프레시 → 드로우 → 두웅!! → 메인 → 엔드. 리프레시는 내 카드와 두웅!!을 전부 다시 세우는 단계야.' },
  { phase: 'draw', cards: { ...inHand(...HAND) }, focus: ['jinbe'], h: '드로우: 덱에서 1장 뽑기', p: '단, 선공의 첫 턴만은 뽑지 않아.' },
  { phase: 'don', don: { active: 2, rested: 0, onLeader: 0, onSanji: 0 }, focus: ['don'], h: '두웅!!: 두웅!! 덱에서 2장', p: '선공의 첫 턴만 1장이야. 우리는 후공이라 2장 받았어.' },
  { phase: 'main', lift: 'sanji', focus: ['sanji'], h: '메인: 하고 싶은 걸 하는 시간', p: '카드 내기, 두웅!! 붙이기, 효과 쓰기, 어택을 원하는 순서로 해. 상디를 내 볼게. 왼쪽 위 숫자 2가 코스트야.' },
  { lift: null, cards: { ...inHand('brook', 'zoro', 'mofu', 'nami', 'jinbe'), sanji: 'field' }, don: { active: 0, rested: 2, onLeader: 0, onSanji: 0 }, focus: ['sanji', 'don'], h: '코스트만큼 두웅!!을 눕혀서(레스트) 내', p: '코스트 2라 두웅!! 2장이 옆으로 누웠어. 버린 게 아니라 이번 턴에 썼다는 표시야. 캐릭터는 최대 5장까지 놓을 수 있어.' },
  { zzz: true, focus: ['sanji'], h: '방금 나온 캐릭터는 이번 턴에 어택 못 해', p: '【속공】이 있는 카드만 예외야. 그리고 선공·후공 모두 자기 첫 턴에는 어택할 수 없어.' },
  { chapter: '상대 턴', phase: 'end', turn: '상대 턴', bege: 'field', focus: ['bege'], h: '엔드: 턴을 넘기면 상대 차례', p: '상대는 【블로커】 카포네 벳지를 냈어. 블로커는 내 어택을 대신 받아 줄 수 있는 캐릭터야.' },
  { chapter: '내 두 번째 턴', phase: 'refresh', turn: '내 턴', zzz: false, don: { active: 2, rested: 0, onLeader: 0, onSanji: 0 }, focus: ['don', 'sanji'], h: '리프레시: 눕혔던 두웅!!이 다시 일어나', p: '상디도 이제 어택할 수 있어. (드로우도 하지만 이번 그림에선 생략할게)' },
  { phase: 'don', don: { active: 4, rested: 0, onLeader: 0, onSanji: 0 }, focus: ['don'], h: '두웅!! 2장이 더 와서 이제 4장', p: '턴마다 2장씩 늘어서 점점 큰 카드를 낼 수 있어. 최대 10장이야.' },
  { chapter: '어택', phase: 'main', don: { active: 2, rested: 0, onLeader: 2, onSanji: 0 }, myPower: 7000, focus: ['myLeader'], h: '남은 두웅!!을 붙이면 1장당 파워 +1000', p: '리더에게 2장 붙여서 5000 → 7000. 붙인 힘은 내 턴 동안만 적용돼.' },
  { myRested: true, arrow: { from: 'myLeader', to: 'oppLeader' }, focus: [], h: '리더를 눕히면서 상대 리더에게 어택!', p: '어택 대상은 상대 리더, 또는 누워 있는(레스트) 상대 캐릭터만 고를 수 있어.' },
  { begeRested: true, arrow: { from: 'myLeader', to: 'bege' }, compare: { a: 7000, d: 1000 }, focus: ['bege'], h: '상대가 【블로커】로 막았어', p: '블로커를 눕히면 어택 대상이 블로커로 바뀌어. 이제 파워 비교: 7000 대 1000.' },
  { bege: 'trash', arrow: null, compare: { a: 7000, d: 1000, r: '공격 승리 → 벳지 KO' }, stamp: { at: 'begeField', text: 'KO!' }, focus: [], h: '공격 파워가 더 크면 이겨 → 벳지 KO', p: 'KO된 캐릭터는 트래시로 가. 대신 상대 라이프는 지켰지. 이게 블로커의 역할이야.' },
  { compare: null, stamp: null, don: { active: 1, rested: 0, onLeader: 2, onSanji: 1 }, sanjiPower: 5000, focus: ['sanji'], h: '이번엔 상디에게 두웅!! 1장 → 5000', p: '상디(5000)가 상대 리더(5000)를 어택하면 어떻게 될까?' },
  { sanjiRested: true, arrow: { from: 'sanji', to: 'oppLeader' }, compare: { a: 5000, d: 5000, r: '같으면 공격 승리!' }, focus: [], h: '파워가 같으면 공격하는 쪽이 이겨!', p: '공격 파워 ≥ 방어 파워면 어택 성공. 막는 쪽은 더 커야 해.' },
  { apoo: 'ghost', compare: { a: 5000, d: 7000, ghost: true, r: '카운터를 썼다면 막혔을 거야' }, focus: ['apoo'], h: '상대는 카운터로 막을 수도 있어', p: '패의 캐릭터 카드를 버리면 카드 왼쪽 띠의 카운터 수치만큼 이번 배틀 동안 파워가 올라. 아푸(+2000)를 썼다면 7000이 돼서 막혔을 거야.' },
  { apoo: 'none', compare: null, arrow: null, lifeOpp: 4, killer: 'hand', focus: ['killer'], h: '이번엔 카운터 없이 명중! 라이프 1장 감소', p: '맞은 라이프 카드는 상대 패로 가. 그런데 이 카드에 【트리거】가 있네?' },
  { trigger: true, focus: ['killer'], h: '【트리거】: 라이프에서 나오면 공짜로 효과 발동', p: '패에 넣는 대신 공개해서 효과를 쓸 수 있어. 그래서 라이프가 줄어도 역전할 기회가 있어.' },
  { chapter: '정리', summary: true, focus: [], h: '이게 원피스 카드게임의 전부야', p: '나머지는 카드마다 적힌 효과야. 게임 중에 카드를 한 번 누르면 쉬운 말로 풀어 줘.' },
];
const STATES = [];
STEPS.reduce((prev, s) => { const n = { ...prev, ...s, don: { ...(s.don || prev.don) }, cards: { ...(s.cards || prev.cards) } }; STATES.push(n); return n; }, BASE);

// 자리표 (가로 화면 / 세로 화면). x, y는 무대의 % 좌표, 카드 중심 기준.
const LAYOUT = {
  wide: { cw: 8.2, tw: 3.1, lifeOpp: [20, 20], oppLeader: [33, 20], begeField: [49, 20], oppDeck: [83, 20], oppTrash: [93, 20], oppHand: [64, 6], ribbon: 41,
    lifeMe: [20, 62], myLeader: [33, 62], sanjiField: [49, 62], myDeck: [83, 62], donDeck: [93, 62], cost: [61, 81, 3.5], hand: [8, 88, 6.6], apooGhost: [64, 30] },
  tall: { cw: 15, tw: 5.6, lifeOpp: [11, 15], oppLeader: [31, 15], begeField: [52, 15], oppDeck: [75, 15], oppTrash: [91, 15], oppHand: [63, 3], ribbon: 32,
    lifeMe: [11, 50], myLeader: [31, 50], sanjiField: [52, 50], myDeck: [75, 50], donDeck: [91, 50], cost: [13, 66, 8.2], hand: [11, 86, 15.5], apooGhost: [70, 27] },
};

export function mountMotionPrimer(main, db) {
  main.innerHTML = `<section class="motion-primer"><header class="mo-top"><a href="#/learn" class="pr-back">← 배우기</a><div class="mo-bar" aria-hidden="true"></div><span class="mo-count"></span></header>
  <div class="mo-stage" role="button" tabindex="0" aria-label="다음 장면 보기"><svg class="mo-arrow" aria-hidden="true"></svg></div>
  <div class="mo-cap" aria-live="polite"><small class="mo-chapter"></small><h1 class="mo-h"></h1><p class="mo-p"></p></div>
  <footer class="mo-nav"><button type="button" class="mo-prev">← 이전</button><button type="button" class="mo-auto" aria-pressed="false">▶ 자동 재생</button><a class="mo-skip" href="#/primer/quiz">퀴즈로 확인 →</a><button type="button" class="mo-next">다음 →</button></footer></section>`;
  const root = main.querySelector('.motion-primer'), stage = root.querySelector('.mo-stage'), svg = root.querySelector('.mo-arrow');
  const el = (cls, html = '') => { const d = document.createElement('div'); d.className = 'mo-el ' + cls; d.innerHTML = html; stage.append(d); return d; };
  const face = (no, extra = '') => `<img alt="" src="${img(no)}">${extra}`;
  // 고정 요소
  const E = {};
  E.oppLeader = el('mo-card mo-leader', face(CARDS.oppLeader, '<b class="mo-pw">5000</b>'));
  E.myLeader = el('mo-card mo-leader', face(CARDS.myLeader, '<b class="mo-pw"></b>'));
  E.myDeck = el('mo-card mo-pile', '<span>덱</span>'); E.oppDeck = el('mo-card mo-pile', '<span>덱</span>');
  E.donDeck = el('mo-card mo-pile mo-donpile', '<span>두웅!!<br>덱</span>'); E.oppTrash = el('mo-card mo-slot', '<span>트래시</span>');
  for (const k of HAND) E[k] = el('mo-card mo-hand', face(CARDS[k], k === 'sanji' ? '<b class="mo-pw"></b><i class="mo-zzz">Zzz</i><i class="mo-cost">코스트 2</i>' : ''));
  E.bege = el('mo-card', face(CARDS.bege, '<b class="mo-pw">1000</b><i class="mo-tag">블로커</i>'));
  E.apoo = el('mo-card', face(CARDS.apoo, '<i class="mo-tag mo-plus">카운터 +2000</i>'));
  E.killer = el('mo-card', face(CARDS.killer, '<i class="mo-tag mo-trig">【트리거】</i>'));
  E.lifeMe = [...Array(5)].map(() => el('mo-life')); E.lifeOpp = [...Array(5)].map(() => el('mo-life'));
  E.don = [...Array(10)].map(() => el('mo-don', '<span>두웅!!</span>'));
  E.donCount = el('mo-doncount');
  E.ribbon = el('mo-ribbon', `<span class="mo-turn"></span>${PHASES.map(([k, t]) => `<i data-ph="${k}">${t}</i>`).join('')}`);
  E.compare = el('mo-compare');
  E.stamp = el('mo-stamp');
  E.title = el('mo-title');
  E.summary = el('mo-summary', `<ul><li><b>목표</b> 상대 라이프 0장 → 리더를 한 번 더 때리기</li><li><b>턴</b> 리프레시 → 드로우 → 두웅!! → 메인 → 엔드</li><li><b>두웅!!</b> 눕혀서 카드를 내고, 붙이면 1장당 +1000</li><li><b>어택</b> 눕히면서 공격. 공격 파워 ≥ 방어 파워면 성공</li><li><b>방어</b> 【블로커】로 대신 막기, 패를 버려 카운터</li><li><b>라이프</b> 맞으면 패로. 【트리거】면 공짜 효과</li></ul>
    <div class="mo-cta"><a class="pr-go" href="${db.lessons?.[0] ? '#/lesson/' + encodeURIComponent(db.lessons[0].id) : '#/learn'}">레슨 1: 보드에서 직접 해 보기 →</a><a class="pr-alt" href="#/primer/quiz">확인 퀴즈 9문제 (선택)</a><a class="pr-alt" href="#/practice/coach">바로 코치와 AI 대전</a><button type="button" class="pr-alt mo-restart">처음부터 다시 보기</button></div>`);
  E.summary.querySelector('.mo-restart').onclick = e => { e.stopPropagation(); go(0); };
  E.summary.addEventListener('click', e => e.stopPropagation());
  stage.querySelectorAll('img').forEach(im => { const no = im.src.match(/m\/([\w-]+)\.webp/)?.[1]; const c = db.cards.get(no); im.alt = c?.name || ''; im.onerror = () => { im.onerror = null; if (c?.src) im.src = c.src; }; });

  let i = 0, timer = null;
  const put = (node, [x, y], { rot = 0, scale = 1, show = true, z } = {}) => {
    node.style.left = x + '%'; node.style.top = y + '%';
    node.style.transform = `translate(-50%,-50%) rotate(${rot}deg) scale(${scale})`;
    node.style.opacity = show ? '1' : '0'; node.style.visibility = show ? 'visible' : 'hidden';
    if (z != null) node.style.zIndex = z;
  };
  function paint(prevIndex) {
    const S = STATES[i], prev = STATES[prevIndex] ?? S;
    const w = stage.clientWidth, h = stage.clientHeight, L = w / h > 1.15 ? LAYOUT.wide : LAYOUT.tall;
    stage.style.setProperty('--cw', L.cw + 'cqw'); stage.style.setProperty('--tw', L.tw + 'cqw');
    const focus = new Set(S.focus);
    const F = (node, key) => node.classList.toggle('mo-focus', focus.has(key));
    // 리더
    put(E.oppLeader, L.oppLeader, { show: S.leaders, z: 5 }); E.oppLeader.classList.toggle('mo-shake', S.oppShake); F(E.oppLeader, 'oppLeader');
    put(E.myLeader, L.myLeader, { show: S.leaders, rot: S.myRested ? 90 : 0, z: 5 }); F(E.myLeader, 'myLeader');
    const pw = E.myLeader.querySelector('.mo-pw'); pw.textContent = S.myPower; pw.classList.toggle('up', S.myPower > 5000);
    // 더미
    for (const k of ['myDeck', 'oppDeck', 'donDeck', 'oppTrash']) { put(E[k], L[k], { show: S.decks, z: 2 }); F(E[k], k); }
    E.oppTrash.classList.toggle('filled', S.bege === 'trash');
    // 라이프: 위에서부터 줄어든다
    const life = (arr, n, at, gone, key) => arr.forEach((d, k) => {
      const keep = k < n, fly = !keep && (key === 'lifeOpp' ? prev.lifeOpp : prev.lifeMe) > k;
      d.style.transitionDelay = fly ? ((((key === 'lifeOpp' ? prev.lifeOpp : prev.lifeMe) - 1 - k) * 0.22).toFixed(2) + 's') : '0s';
      put(d, keep ? [at[0], at[1] - 7 + k * (L === LAYOUT.wide ? 3 : 2.2)] : gone, { show: keep, z: 3 + k });
      d.classList.toggle('mo-focus', focus.has(key));
    });
    life(E.lifeOpp, S.lifeOpp, L.lifeOpp, L.oppHand, 'lifeOpp'); life(E.lifeMe, S.lifeMe, L.lifeMe, L.myLeader, 'lifeMe');
    // 손패와 상디
    const hand = HAND.filter(k => S.cards[k] === 'hand');
    for (const k of HAND) {
      const z = S.cards[k], node = E[k];
      if (z === 'deck') put(node, L.myDeck, { show: false, z: 1 });
      else if (z === 'field') put(node, L.sanjiField, { rot: S.sanjiRested ? 90 : 0, z: 6 });
      else { const n = hand.indexOf(k), x = L.hand[0] + n * L.hand[2] + (L === LAYOUT.wide ? 0 : 0); put(node, [x, L.hand[1] - (S.lift === k ? 7 : 0)], { scale: S.lift === k ? 1.18 : 1, z: S.lift === k ? 30 : 10 + n }); }
      F(node, k);
    }
    const sp = E.sanji.querySelector('.mo-pw'); sp.textContent = S.cards.sanji === 'field' ? S.sanjiPower : ''; sp.classList.toggle('up', S.sanjiPower > 4000);
    E.sanji.classList.toggle('on-field', S.cards.sanji === 'field'); E.sanji.classList.toggle('zzz', S.zzz); E.sanji.classList.toggle('show-cost', S.lift === 'sanji');
    // 상대 캐릭터
    put(E.bege, S.bege === 'trash' ? L.oppTrash : L.begeField, { show: S.bege !== 'none', rot: S.begeRested && S.bege === 'field' ? 90 : 0, scale: S.bege === 'trash' ? 0.8 : 1, z: 6 }); F(E.bege, 'bege');
    E.bege.classList.toggle('dead', S.bege === 'trash');
    put(E.apoo, S.apoo === 'ghost' ? L.apooGhost : L.oppHand, { show: S.apoo !== 'none', z: 25 }); E.apoo.classList.toggle('mo-ghost', S.apoo === 'ghost'); F(E.apoo, 'apoo');
    put(E.killer, S.killer === 'hand' ? [L.oppHand[0], L.oppHand[1] + (L === LAYOUT.wide ? 18 : 14)] : L.lifeOpp, { show: S.killer !== 'none', scale: S.trigger ? 1.25 : 1, z: 26 });
    E.killer.classList.toggle('trig', S.trigger); F(E.killer, 'killer');
    // 두웅!!: 0번부터 리더 → 상디 → 코스트 에리어(고정 칸)
    const D = S.don, att = D.onLeader + D.onSanji;
    E.don.forEach((t, k) => {
      let at = L.donDeck, rot = 0, show = false, z = 4;
      if (k < D.onLeader) { at = [L.myLeader[0] + 3.4 + k * 1.3, L.myLeader[1] + 7 + k * 1.3]; rot = 14; show = true; }
      else if (k < att) { at = [L.sanjiField[0] + 3.4, L.sanjiField[1] + 7]; rot = 14; show = true; z = 5; }
      // 코스트 에리어 토큰은 처음 놓인 칸(k번)을 유지한다
      else if (k < att + D.rested + D.active) { at = [L.cost[0] + k * L.cost[2], L.cost[1]]; rot = (k - att) < D.rested ? 90 : 0; show = true; }
      put(t, at, { rot, show: show && S.decks, z }); t.classList.toggle('mo-focus', focus.has('don') && show);
    });
    // 두웅!! 장수 표시
    const onField = D.active + D.rested + att;
    put(E.donCount, [L.cost[0] - L.cost[2] * 0.5 + 4.5 * L.cost[2], L.cost[1] + (L === LAYOUT.wide ? 8 : 6.5)], { show: S.decks && onField > 0, z: 20 });
    E.donCount.innerHTML = `<b>${D.active}</b> 쓸 수 있음${D.rested ? ` · 눕힘 <b>${D.rested}</b>` : ''}${att ? ` · 붙임 <b>${att}</b>` : ''} · 덱 <b>${10 - onField}</b>`;
    E.donCount.classList.toggle('mo-focus', focus.has('don'));
    // 페이즈 띠
    E.ribbon.style.top = L.ribbon + '%'; E.ribbon.classList.toggle('show', !!S.phase && !S.compare); E.ribbon.classList.toggle('mo-focus', focus.has('ribbon'));
    E.ribbon.querySelector('.mo-turn').textContent = S.turn || '';
    E.ribbon.querySelectorAll('[data-ph]').forEach(n => n.classList.toggle('on', n.dataset.ph === S.phase));
    // 파워 비교
    E.compare.style.top = L.ribbon + '%'; E.compare.classList.toggle('show', !!S.compare);
    if (S.compare) E.compare.innerHTML = `<div class="a"><small>공격</small><b>${S.compare.a}</b></div><span>VS</span><div class="d ${S.compare.ghost ? 'ghost' : ''}"><small>방어</small><b>${S.compare.d}</b></div>${S.compare.r ? `<em>${esc(S.compare.r)}</em>` : ''}`;
    // 도장
    E.stamp.classList.toggle('show', !!S.stamp);
    if (S.stamp) { E.stamp.textContent = S.stamp.text; const at = L[S.stamp.at]; E.stamp.style.left = at[0] + '%'; E.stamp.style.top = at[1] + '%'; }
    // 제목 카드, 정리 카드
    E.title.classList.toggle('show', !!S.title); E.title.innerHTML = S.title ? `<b>${esc(S.title)}</b><span>${esc(S.sub || '')}</span><em>▶ 화면을 눌러 시작</em>` : '';
    E.summary.classList.toggle('show', S.summary);
    // 어택 화살표 (픽셀 좌표)
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    if (S.arrow) {
      const a = S.arrow.from === 'sanji' ? L.sanjiField : L[S.arrow.from], b = S.arrow.to === 'bege' ? L.begeField : L[S.arrow.to];
      const x1 = a[0] / 100 * w, y1 = a[1] / 100 * h, x2 = b[0] / 100 * w, y2 = b[1] / 100 * h + h * 0.08;
      const mx = (x1 + x2) / 2 + w * 0.06, my = (y1 + y2) / 2;
      svg.innerHTML = `<defs><marker id="mo-head" markerWidth="8" markerHeight="8" refX="5" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#ff5a3c"/></marker></defs><path class="mo-arrow-path" d="M${x1},${y1} Q${mx},${my} ${x2},${y2}" marker-end="url(#mo-head)"/>`;
      svg.classList.add('show');
    } else { svg.classList.remove('show'); svg.innerHTML = ''; }
    // 자막과 진행
    root.querySelector('.mo-chapter').textContent = S.chapter;
    root.querySelector('.mo-h').textContent = S.h; root.querySelector('.mo-p').textContent = S.p;
    root.querySelector('.mo-count').textContent = `${i + 1} / ${STATES.length}`;
    root.querySelector('.mo-bar').innerHTML = STATES.map((s, k) => `<i class="${k < i ? 'done' : k === i ? 'now' : ''}${k && STATES[k - 1].chapter !== s.chapter ? ' gap' : ''}"></i>`).join('');
    root.querySelector('.mo-prev').disabled = i === 0;
    root.querySelector('.mo-next').hidden = i === STATES.length - 1;
    root.querySelector('.mo-cap').classList.remove('pop'); void root.querySelector('.mo-cap').offsetWidth; root.querySelector('.mo-cap').classList.add('pop');
    if (i === STATES.length - 1) { markPrimer(); stopAuto(); }
  }
  const go = k => { const p = i; i = Math.max(0, Math.min(STATES.length - 1, k)); if (p !== i || k === 0) paint(p); };
  const stopAuto = () => { clearInterval(timer); timer = null; const b = root.querySelector('.mo-auto'); b.setAttribute('aria-pressed', 'false'); b.textContent = '▶ 자동 재생'; };
  root.querySelector('.mo-auto').onclick = () => {
    if (timer) { stopAuto(); return; }
    const b = root.querySelector('.mo-auto'); b.setAttribute('aria-pressed', 'true'); b.textContent = '❚❚ 멈춤';
    timer = setInterval(() => { if (i >= STATES.length - 1) stopAuto(); else go(i + 1); }, 4800);
  };
  root.querySelector('.mo-prev').onclick = () => { stopAuto(); go(i - 1); };
  root.querySelector('.mo-next').onclick = () => go(i + 1);
  stage.onclick = () => go(i + 1);
  const key = e => { if (e.target.closest('input,textarea,select')) return; if (e.key === 'ArrowRight' || (e.key === ' ' && e.target === stage)) { e.preventDefault(); go(i + 1); } if (e.key === 'ArrowLeft') { stopAuto(); go(i - 1); } };
  document.addEventListener('keydown', key);
  const ro = new ResizeObserver(() => paint(i)); ro.observe(stage);
  paint(0);
  return { cleanup() { document.removeEventListener('keydown', key); clearInterval(timer); ro.disconnect(); } };
}
