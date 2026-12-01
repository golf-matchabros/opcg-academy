// 레슨 0 · 규칙 기초: 보드에 들어가기 전에 게임의 뼈대를 그림과 퀴즈로 익힌다.
import { markPrimer } from './progress.js?v=202612020200';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const IMGV = 'official-sample-1';
const img = no => `img/m/${no}.webp?v=${IMGV}`;
const card = (no, cls = '') => `<img class="pr-card ${cls}" src="${img(no)}" alt="" loading="lazy">`;
const don = (state = '') => `<span class="pr-don ${state}" aria-hidden="true">두웅!!</span>`;
const kw = t => `<span class="pr-kw">${esc(t)}</span>`;

const SLIDES = [
  {
    kicker: '1 · 게임 목표', title: '상대 리더를 쓰러뜨리면 이겨',
    body: `<p>원피스 카드게임은 <b>두 사람이 리더 카드 한 장씩</b>을 내세우고 싸우는 게임이야.</p>
      <ul class="pr-list"><li>각자 <b>리더 1장 + 덱 50장 + 두웅!! 덱 10장</b>으로 시작해.</li>
      <li>리더 옆에는 <b>라이프</b>가 뒷면으로 쌓여 있어. 장수는 리더 카드에 적혀 있어(보통 4~5장).</li>
      <li>리더가 대미지를 받으면 라이프가 1장씩 줄어. <b>라이프가 0장일 때 한 번 더 맞으면 패배!</b></li>
      <li>덱이 0장이 돼도 져.</li></ul>`,
    visual: `<div class="pr-versus"><figure>${card('ST01-001')}<figcaption>내 리더</figcaption><div class="pr-life">${'<i></i>'.repeat(5)}<span>라이프 5</span></div></figure><b class="pr-vs">VS</b><figure>${card('ST02-001')}<figcaption>상대 리더</figcaption><div class="pr-life">${'<i></i>'.repeat(5)}<span>라이프 5</span></div></figure></div>`,
    quiz: { q: '상대 라이프가 0장이야. 이때 상대 리더에게 대미지를 한 번 더 주면?', options: ['내가 이겨', '라이프가 다시 5장으로 채워져', '아무 일도 없어'], answer: 0, why: '맞아! 라이프 0장에서 대미지를 받으면 그 플레이어가 져.' },
  },
  {
    kicker: '2 · 카드 종류', title: '카드는 다섯 가지야',
    body: `<p>덱에는 캐릭터·이벤트·스테이지가 들어가고, 리더와 두웅!!은 따로 준비해.</p>`,
    visual: `<div class="pr-kinds">
      <div><span>${card('ST01-001')}</span><b>리더</b><p>처음부터 필드에 있어. 리더 색이 덱에 넣을 수 있는 색을 정해. 리더도 어택할 수 있어.</p></div>
      <div><span>${card('ST01-012')}</span><b>캐릭터</b><p>코스트를 내고 필드에 내. 최대 5장. 어택하고 막는 주력이야.</p></div>
      <div><span>${card('ST01-014')}</span><b>이벤트</b><p>코스트를 내고 효과를 쓴 뒤 트래시로. ${kw('【카운터】')} 이벤트는 상대가 어택할 때 써.</p></div>
      <div><span>${card('ST01-017')}</span><b>스테이지</b><p>필드에 1장까지 놓는 장소 카드. 어택은 못 하지만 계속 효과를 줘.</p></div>
      <div><span class="pr-don-card">${don()}</span><b>두웅!!</b><p>카드를 내는 비용이자, 붙이면 파워를 올려 주는 자원이야.</p></div></div>`,
    quiz: { q: '상대가 어택하는 도중에 패에서 쓸 수 있는 카드는?', options: ['【카운터】가 적힌 이벤트', '스테이지', '리더'], answer: 0, why: '정답! 【카운터】 이벤트는 상대 어택 중에 패에서 써서 방어해.' },
  },
  {
    kicker: '3 · 카드 읽는 법', title: '카드 한 장, 이렇게 읽어',
    body: `<ol class="pr-anatomy-list"><li><b>코스트</b> (왼쪽 위) · 낼 때 눕혀야 하는 두웅!! 장수</li>
      <li><b>파워</b> (오른쪽 위) · 싸움의 힘. 높은 쪽이 이겨</li>
      <li><b>카운터</b> (왼쪽 세로 띠) · 상대 어택 때 이 카드를 버리면 방어 파워 +1000/+2000</li>
      <li><b>효과</b> (아래 글상자) · ${kw('【등장 시】')} 같은 표시가 언제 발동하는지 알려 줘</li>
      <li><b>이름과 특징</b> (맨 아래) · 《밀짚모자 일당》 같은 소속</li></ol>
      <p class="pr-note">게임 중에는 카드를 <b>한 번만 누르면</b> 큰 그림, 효과 풀이, 할 수 있는 행동이 한꺼번에 나와.</p>`,
    visual: `<div class="pr-anatomy">${card('ST01-011', 'pr-anat-card')}<i style="left:15%;top:13%">1</i><i style="left:63%;top:5%">2</i><i style="left:5%;top:53%">3</i><i style="left:50%;top:69%">4</i><i style="left:27%;top:88%">5</i></div>`,
    quiz: { q: '이 브룩 카드를 내려면 두웅!!이 몇 장 필요할까?', options: ['2장', '3장', '필요 없어'], answer: 0, why: '맞아! 왼쪽 위 숫자 2가 코스트야. 세워진 두웅!! 2장을 눕히면 낼 수 있어.' },
  },
  {
    kicker: '4 · 두웅!!', title: '두웅!!은 돈이자 힘이야',
    body: `<ul class="pr-list"><li>내 턴마다 두웅!! 덱에서 <b>2장</b>씩 가져와(선공 첫 턴만 1장). 그래서 턴이 지날수록 큰 카드를 낼 수 있어.</li>
      <li>카드를 낼 때 코스트만큼 <b>세워진(액티브)</b> 두웅!!을 <b>눕혀(레스트)</b>.</li>
      <li>남은 두웅!!은 리더나 캐릭터에 <b>붙이면 1장당 파워 +1000</b> (내 턴 동안).</li>
      <li>다음 내 턴이 시작되면 눕힌 것, 붙인 것 모두 돌아와서 다시 세워져. 버리는 게 아니야!</li></ul>`,
    visual: `<div class="pr-donrow"><div><span>${don()}${don()}</span><small>세워짐 = 쓸 수 있음</small></div><div><span>${don('rest')}${don('rest')}${don('rest')}</span><small>눕힘 = 이번 턴에 사용함</small></div><div><span class="pr-attach">${card('ST01-013')}${don('att')}</span><small>붙임 = 파워 +1000</small></div></div>`,
    quiz: { q: '세워진 두웅!!이 5장이야. 코스트 3인 캐릭터를 내면 세워진 두웅!!은 몇 장 남을까?', options: ['2장', '5장', '0장'], answer: 0, why: '정답! 3장을 눕혀서 내니까 2장이 남아. 남은 2장은 붙여서 파워를 올릴 수도 있어.' },
  },
  {
    kicker: '5 · 한 턴의 흐름', title: '턴은 다섯 단계로 돌아가',
    body: `<p>순서는 늘 같아. 내가 직접 고르는 건 대부분 <b>메인 페이즈</b>야.</p>
      <div class="pr-callout"><b>첫 턴 예외</b><br>· 선공 첫 턴: 카드를 뽑지 않고, 두웅!!은 1장만<br>· 선공·후공 모두 <b>자기 첫 턴에는 어택할 수 없어</b></div>`,
    visual: `<ol class="pr-phases"><li><b>리프레시</b><span>내 카드와 두웅!!을 전부 다시 세워</span></li><li><b>드로우</b><span>덱에서 1장 뽑아</span></li><li><b>두웅!!</b><span>두웅!! 덱에서 2장 가져와</span></li><li class="main"><b>메인</b><span>카드 내기 · 두웅!! 붙이기 · 효과 · 어택을 원하는 순서로</span></li><li><b>엔드</b><span>턴 종료. 상대 차례로</span></li></ol>`,
    quiz: { q: '선공 플레이어의 첫 턴에 할 수 없는 건?', options: ['카드 뽑기와 어택', '캐릭터 내기', '두웅!! 받기'], answer: 0, why: '맞아! 선공 첫 턴은 드로우가 없고, 첫 턴에는 누구도 어택할 수 없어. 캐릭터는 낼 수 있어.' },
  },
  {
    kicker: '6 · 어택', title: '어택은 파워 대결이야',
    body: `<ul class="pr-list"><li>세워진 리더나 캐릭터를 <b>눕히면서</b> 어택을 선언해.</li>
      <li>대상은 <b>상대 리더</b> 또는 <b>누워 있는(레스트) 상대 캐릭터</b>만 가능해.</li>
      <li>방금 낸 캐릭터는 그 턴에 어택 못 해(${kw('【속공】')}이 있으면 가능).</li>
      <li>공격 파워가 방어 파워 <b>이상</b>이면 성공! <b>같아도 공격 쪽이 이겨.</b></li>
      <li>리더가 맞으면 라이프 1장 감소, 캐릭터가 지면 <b>KO</b>(트래시로).</li></ul>`,
    visual: `<ol class="pr-flow"><li><b>① 어택 선언</b><span>공격 카드를 눕혀</span></li><li><b>② 블록</b><span>상대가 블로커로 대신 막을 수 있어</span></li><li><b>③ 카운터</b><span>상대가 패를 버려 파워를 올려</span></li><li><b>④ 대미지</b><span>파워 비교 → 라이프 감소 또는 KO</span></li></ol>`,
    quiz: { q: '파워 6000인 내 캐릭터가 파워 6000인 상대 리더를 어택했어. 결과는?', options: ['어택 성공! 상대 라이프 1장 감소', '실패', '둘 다 KO'], answer: 0, why: '정답! 파워가 같으면 공격하는 쪽이 이겨.' },
  },
  {
    kicker: '7 · 방어', title: '블로커와 카운터로 막아',
    body: `<ul class="pr-list"><li>${kw('【블로커】')} 캐릭터는 상대가 어택하면 <b>눕혀서 대신 맞을 수</b> 있어. 라이프를 지키는 방패야.</li>
      <li><b>카운터</b>: 패의 캐릭터 카드를 버리면 그 카드의 카운터 숫자만큼 이번 배틀 동안 방어 파워가 올라.</li>
      <li>${kw('【카운터】')} 이벤트는 코스트를 내고 써.</li>
      <li>팁: 라이프가 넉넉하면 일부러 맞고 패를 아끼는 것도 전략이야. 맞은 라이프는 패로 오거든.</li></ul>`,
    visual: `<div class="pr-math"><div class="atk"><small>상대 어택</small><b>7000</b></div><span>→</span><div class="def"><small>내 리더</small><b>5000</b></div><div class="pr-math-plus">+ 카운터 2000 = <b>7000</b><br><em>같으면 공격 성공! 막으려면 7000보다 커야 해</em></div></div>`,
    quiz: { q: '파워 7000인 상대가 내 리더(5000)를 어택해. 패에 카운터 +2000 카드 1장뿐이야. 막을 수 있을까?', options: ['못 막아. 7000 대 7000이면 공격 성공', '막을 수 있어', '블로커가 없으면 카운터도 못 써'], answer: 0, why: '맞아! 방어 쪽이 더 커야 막혀. +3000 이상(예: +2000과 +1000)이 필요해.' },
  },
  {
    kicker: '8 · 라이프와 트리거', title: '맞으면 손해만은 아니야',
    body: `<ul class="pr-list"><li>대미지를 받으면 라이프 맨 위 1장을 <b>내 패로</b> 가져와. 맞을수록 패가 늘어나.</li>
      <li>그 카드에 ${kw('【트리거】')}가 있으면, 패에 넣는 대신 <b>공개해서 그 효과를 공짜로</b> 쓸 수 있어.</li>
      <li>${kw('【더블 어택】')}은 라이프를 2장 깎고, ${kw('【배니시】')}는 맞은 라이프를 패 대신 트래시로 보내(트리거도 못 써).</li></ul>`,
    visual: `<div class="pr-trigger">${card('ST01-014')}<p>이 카드 아래쪽 노란 띠의 <b>【트리거】</b> 문장이 라이프에서 나왔을 때 쓸 수 있는 효과야.</p></div>`,
    quiz: { q: '라이프에서 패로 오는 카드에 【트리거】가 있으면?', options: ['효과를 공짜로 쓸지 내가 고를 수 있어', '무조건 버려야 해', '상대가 가져가'], answer: 0, why: '정답! 쓸지 말지는 내가 정하고, 안 쓰면 그냥 패에 넣어.' },
  },
  {
    kicker: '9 · 효과 표시', title: '자주 보는 표시만 알면 카드가 읽혀',
    body: `<p>카드 효과 앞의 【 】 표시는 <b>언제</b> 발동하는지 알려 줘. 게임 중에 몰라도 카드를 누르면 쉬운 말로 풀어 줘.</p>`,
    visual: 'GLOSSARY',
    quiz: { q: '【두웅!!×1】이 붙은 효과는 언제 켜질까?', options: ['그 카드에 두웅!!이 1장 이상 붙어 있을 때', '항상', '상대 턴에만'], answer: 0, why: '맞아! 두웅!!을 붙여야 켜지는 효과야. 그래서 두웅!!을 어디에 붙일지가 중요해.' },
  },
  {
    kicker: '준비 끝', title: '이제 보드에서 직접 해 보자',
    body: `<p>방금 배운 걸 실제 게임판에서 한 수씩 따라 해 볼 거야. 코치가 무엇을 누를지 알려 줘.</p>
      <ul class="pr-check"><li>목표: 상대 라이프 0장 → 한 번 더 대미지</li><li>두웅!!으로 카드를 내고, 남으면 붙여서 파워 업</li><li>첫 턴엔 어택 불가, 방금 낸 캐릭터도 어택 불가</li><li>공격 파워 ≥ 방어 파워면 공격 성공</li><li>막을 땐 블로커와 카운터</li></ul>`,
    visual: 'FINISH',
  },
];
const GLOSS = ['【등장 시】', '【기동: 메인】', '【어택 시】', '【블록 시】', '【KO 시】', '【턴 1회】', '【두웅!!×N】', '【블로커】', '【속공】', '【더블 어택】', '【배니시】', '【카운터】', '【트리거】', '【자신의 턴 종료 시】'];
const GKEY = { '【블로커】': '블로커', '【속공】': '속공', '【더블 어택】': '더블 어택', '【배니시】': '배니시' };

export function mountPrimer(main, db, { start = 0 } = {}) {
  let i = Math.max(0, Math.min(SLIDES.length - 1, start));
  const solved = new Set();
  main.innerHTML = `<section class="primer"><header class="pr-top"><a href="#/learn" class="pr-back">← 배우기</a><div class="pr-dots" role="tablist" aria-label="진행"></div><span class="pr-count"></span></header><article class="pr-slide" aria-live="polite"></article><footer class="pr-nav"><button type="button" class="pr-prev">← 이전</button><button type="button" class="pr-next">다음 →</button></footer></section>`;
  const root = main.querySelector('.primer'), slide = root.querySelector('.pr-slide'), dots = root.querySelector('.pr-dots');
  const prev = root.querySelector('.pr-prev'), next = root.querySelector('.pr-next');
  const glossary = () => `<div class="pr-gloss">${GLOSS.map(k => { const v = db.glossary[k] || db.glossary[GKEY[k]] || (k === '【두웅!!×N】' ? db.glossary['【두웅!!×N】'] : ''); return v ? `<div><b>${esc(k)}</b><span>${esc(v)}</span></div>` : ''; }).join('')}</div>`;
  const finish = () => {
    const first = db.lessons?.[0];
    return `<div class="pr-finish"><div class="pr-medal">✓</div><a class="pr-go" href="${first ? '#/lesson/' + encodeURIComponent(first.id) : '#/learn'}">레슨 1: 보드에서 직접 해 보기 →</a><a class="pr-alt" href="#/learn">배우기 로드맵 보기</a><a class="pr-alt" href="#/practice/coach">바로 코치와 AI 대전</a></div>`;
  };
  function paint() {
    const s = SLIDES[i];
    if (i === SLIDES.length - 1) markPrimer();
    dots.innerHTML = SLIDES.map((_, k) => `<button type="button" role="tab" aria-label="${k + 1}단계" aria-selected="${k === i}" class="${k < i || solved.has(k) ? 'done' : ''}" data-k="${k}"></button>`).join('');
    root.querySelector('.pr-count').textContent = `${i + 1} / ${SLIDES.length}`;
    const visual = s.visual === 'GLOSSARY' ? glossary() : s.visual === 'FINISH' ? finish() : s.visual;
    slide.innerHTML = `<div class="pr-text"><small class="pr-kicker">${esc(s.kicker)}</small><h1>${esc(s.title)}</h1>${s.body}${s.quiz ? `<div class="pr-quiz"><b>퀴즈</b><p>${esc(s.quiz.q)}</p><div class="pr-opts">${s.quiz.options.map((o, k) => `<button type="button" data-o="${k}">${esc(o)}</button>`).join('')}</div><p class="pr-fb" role="status"></p></div>` : ''}</div><div class="pr-visual">${visual}</div>`;
    slide.querySelectorAll('img.pr-card').forEach(im => { const c = db.cards.get(im.src.match(/m\/([\w-]+)\.webp/)?.[1]); im.alt = c?.name || ''; im.onerror = () => { im.onerror = null; if (c?.src) im.src = c.src; }; });
    const fb = slide.querySelector('.pr-fb');
    slide.querySelectorAll('[data-o]').forEach(b => b.onclick = () => {
      const k = +b.dataset.o;
      if (k === s.quiz.answer) { b.classList.add('ok'); fb.textContent = s.quiz.why; fb.className = 'pr-fb ok'; slide.querySelectorAll('[data-o]').forEach(x => x.disabled = true); solved.add(i); next.classList.add('pulse'); dots.children[i]?.classList.add('done'); }
      else { b.classList.add('no'); b.disabled = true; fb.textContent = '아쉬워! 위 설명을 다시 보고 한 번 더 골라 봐.'; fb.className = 'pr-fb no'; }
    });
    prev.disabled = i === 0;
    next.hidden = i === SLIDES.length - 1;
    next.classList.remove('pulse');
    next.textContent = s.quiz && !solved.has(i) ? '퀴즈 건너뛰기 →' : '다음 →';
    slide.querySelector('h1').focus?.();
    window.scrollTo({ top: 0 });
  }
  const go = k => { i = Math.max(0, Math.min(SLIDES.length - 1, k)); paint(); };
  prev.onclick = () => go(i - 1); next.onclick = () => go(i + 1);
  dots.onclick = e => { const b = e.target.closest('[data-k]'); if (b) go(+b.dataset.k); };
  const key = e => { if (e.target.closest('input,textarea,select')) return; if (e.key === 'ArrowRight') go(i + 1); if (e.key === 'ArrowLeft') go(i - 1); };
  document.addEventListener('keydown', key);
  paint();
  return { cleanup() { document.removeEventListener('keydown', key); } };
}
