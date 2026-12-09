// Korean base prints in data/cards.json. The offline packer collects the emitted img src paths.
const chapter = '리더의 색과 덱 짜기';
const print = (name, image, type = '리더') => ({name, image, type, id: image.split('/').pop().replace('.webp', '')});
const colors = [
  {
    tone: 'red', label: '빨강', tip: '공격에 힘 싣기',
    leader: print('롤로노아 조로', 'img/m/OP01-001.webp'), card: print('몽키 D. 루피', 'img/m/ST01-012.webp', '캐릭터'),
    leaderEffect: '조로에게 두웅!!이 1장 이상 붙어 있으면 내 턴 동안 내 모든 캐릭터의 파워가 1000 올라가.',
    caption: '내 두 번째 턴 이후에 캐릭터 루피를 냈어. 이 루피는 ‘속공’이 있어서, 나온 턴에도 내가 루피를 가로로 눕혀 상대 리더를 공격할 수 있어.',
    link: '속공은 루피 자신의 효과야. 조로는 속공을 주는 게 아니라, 조건을 채우면 루피의 파워를 6000에서 7000으로 올려 줘.',
    subject: '캐릭터 루피의 속공', before: '내 필드에 등장', after: '그 턴에 상대 리더 공격'
  }, {
    tone: 'green', label: '초록', tip: '카드 세우고 눕히기',
    leader: print('유스타스 키드', 'img/m/ST02-001.webp'), card: print('짚꾸러미 칼', 'img/m/ST02-017.webp', '이벤트'),
    leaderEffect: '내 메인 단계에 턴당 한 번, 비용 구역의 두웅!! 3장을 눕히고 내 손패 1장을 버리면 키드를 다시 세울 수 있어.',
    caption: '내 메인 단계에 두웅!! 2장을 눕혀 이벤트 ‘짚꾸러미 칼’을 사용해. 내가 상대 필드의 캐릭터를 1장까지 골라 가로로 눕혀. 그 캐릭터가 레스트 상태가 돼.',
    link: '세로로 선 상태는 ‘액티브’, 가로로 누운 상태는 ‘레스트’야. 보통 상대 캐릭터는 레스트 상태여야 내 공격 대상으로 고를 수 있어.',
    subject: '이벤트로 고른 상대 캐릭터', before: '세로 · 액티브', after: '가로 · 레스트'
  }, {
    tone: 'blue', label: '파랑', tip: '필드에서 손패로',
    leader: print('크로커다일', 'img/m/ST03-001.webp'), card: print('마샬 D. 티치', 'img/m/ST03-014.webp', '캐릭터'),
    leaderEffect: '내 메인 단계에 턴당 한 번, 내 필드의 두웅!! 4장을 두웅!! 덱으로 되돌리면 코스트 5 이하인 캐릭터를 1장까지 주인의 손패로 돌려보내.',
    caption: '내가 티치를 내면 티치의 등장 효과로 코스트 3 이하인 캐릭터를 1장까지 주인의 손패로 돌려보낼 수 있어. 여기서는 상대 필드에 있는 코스트 3 캐릭터를 골랐어.',
    link: '상대 캐릭터는 트래시가 아니라 상대 손패로 가. 상대는 나중에 비용을 내고 그 캐릭터를 다시 낼 수 있어.',
    subject: '티치가 돌려보낸 상대 캐릭터', before: '상대 필드', after: '상대 손패'
  }, {
    tone: 'purple', label: '보라', tip: '두웅!! 장수 조절',
    leader: print('카이도', 'img/m/ST04-001.webp'), card: print('아인', 'img/m/ST05-002.webp', '캐릭터'),
    leaderEffect: '내 메인 단계에 턴당 한 번, 내 필드의 두웅!! 7장을 두웅!! 덱으로 되돌리면 상대 라이프 맨 위에서 1장까지 트래시로 보낼 수 있어.',
    caption: '내가 아인을 내면 아인의 등장 효과로 내 두웅!! 덱에서 두웅!!을 1장까지 꺼내 비용 구역에 가로로 눕혀 놓을 수 있어.',
    link: '카이도는 필드의 두웅!!을 되돌려 효과를 쓰고, 아인은 두웅!!을 필드에 더해. 아인이 더한 두웅!!은 레스트 상태라서, 다시 세우기 전에는 비용 지불에 쓸 수 없어.',
    subject: '아인이 더한 내 두웅!! 1장', before: '두웅!! 덱', after: '비용 구역 · 레스트'
  }, {
    tone: 'black', label: '검정', tip: '코스트를 낮춰 KO',
    leader: print('사카즈키', 'img/m/ST06-001.webp'), card: print('히나', 'img/m/ST06-008.webp', '캐릭터'),
    leaderEffect: '내 메인 단계에 턴당 한 번, 비용 구역의 두웅!! 3장을 눕히고 내 손패 1장을 버리면 상대의 코스트 0인 캐릭터를 1장까지 KO시킬 수 있어.',
    caption: '내가 히나를 내면 이번 턴 동안 상대 캐릭터 1장까지의 코스트를 4 낮출 수 있어. 코스트 4인 상대 캐릭터를 고르면 코스트가 0이 돼. 파워는 그대로야.',
    link: '히나는 코스트만 낮춰. 그 뒤 내가 사카즈키의 효과 비용을 내면, 방금 코스트 0이 된 상대 캐릭터를 골라 KO시킬 수 있어.',
    subject: '히나가 고른 상대 캐릭터', before: '코스트 4', after: '이번 턴 코스트 0'
  }, {
    tone: 'yellow', label: '노랑', tip: '라이프 순서 바꾸기',
    leader: print('샬롯 카타쿠리', 'img/m/OP03-099.webp'), card: print('샬롯 푸딩', 'img/m/ST07-008.webp', '캐릭터'),
    leaderEffect: '두웅!!이 1장 이상 붙은 카타쿠리가 공격할 때, 내 라이프나 상대 라이프 맨 위에서 1장까지 보고 그 라이프 맨 위나 아래에 되돌려. 그 후 이번 배틀 동안 카타쿠리의 파워가 1000 올라가.',
    caption: '내가 푸딩을 내면 내 라이프와 상대 라이프 중 한쪽을 골라. 그 라이프 맨 위에서 1장까지 보고, 본 카드를 같은 라이프 맨 위나 맨 아래에 되돌릴 수 있어.',
    link: '예를 들어 내 라이프가 3장이면, 맨 위 카드를 보고 아래로 보내 다음에 받을 카드를 바꿀 수 있어. 푸딩은 라이프를 늘리거나 파워를 올리지 않아.',
    subject: '푸딩으로 본 내 라이프 카드', before: '3장 중 맨 위', after: '같은 3장의 맨 아래'
  }
];
const dual = print('몽키 D. 루피', 'img/m/OP01-003.webp');
const overview = {
  kind: 'color-overview', title: '여섯 색을 단색 리더로 만나 봐', ms: 28500,
  caption: '이 여섯 장은 모두 리더야. ‘단색’은 리더 카드에 표시된 색이 하나라는 뜻이야. 리더를 먼저 고르면 어떤 색의 카드를 내 덱에 넣을 수 있는지 알 수 있어.',
  link: '색에는 상성이 없어. 이어지는 여섯 장면에서는 색마다 자주 보이는 플레이를 하나씩 살펴봐. 실제로 누가 무엇을 할 수 있는지는 카드에 적힌 효과를 읽어 봐.'
};
const identity = {
  kind: 'color-identity', title: '두 색 리더라면 어떤 카드를 넣을까?', ms: 34500,
  caption: '빨강 단색 조로의 덱에는 빨강이 있는 카드만 넣을 수 있어. 빨강·초록 리더 루피라면 빨강이나 초록 중 한 색이라도 겹치는 카드를 넣을 수 있어. 두 색을 꼭 섞을 필요는 없어.',
  link: '리더는 1장, 메인 덱은 정확히 50장, 두웅!! 덱은 별도로 10장이야. 메인 덱에 같은 카드 번호는 기본적으로 4장까지 넣을 수 있어.',
  notes: '빨강·초록 루피로 짜는 연습 덱 예시: 리더 OP01-003 1장. 메인 덱은 빨강 ST01-002부터 ST01-012까지 11종을 각각 4장(44장), 빨강 ST01-014를 2장, 초록 ST02-017을 4장. 44 + 2 + 4 = 50장. 두웅!! 10장은 이 50장에 포함하지 않아.'
};
export const colorScenes = [overview, ...colors.map(s => ({kind: `color-${s.tone}`, title: `${s.label} · ${s.leader.name}: ${s.tip}`, caption: s.caption, link: s.link, ms: 32000})), identity].map(s => ({chapter, ...s}));

const image = c => `<img src="${c.image}" alt="${c.name} ${c.type} 한국어 기본판" width="250" height="350">`;
const id = c => `<small class="ic-id">${c.id}</small>`;
const banner = (label, title) => `<header class="ic-top"><span>${label}</span><strong>${title}</strong></header>`;
const shell = (tone, content) => `<div class="ic-film ic-${tone}">${content}</div>`;
function gallery() {
  return shell('overview', banner('리더 도감', '여섯 색, 여섯 명의 단색 리더') + `<div class="ic-gallery">${colors.map(s => `<figure class="ic-cell ic-${s.tone}">${image(s.leader)}<figcaption><span class="ic-tag">${s.label} 리더</span><strong>${s.leader.name}</strong>${id(s.leader)}</figcaption></figure>`).join('')}</div>`);
}
// Paired frames keep both states visible when playback is paused or motion is disabled.
const marks = {red:['루피','공격'], green:['',''], blue:['3','3'], purple:['!!','!!'], black:['4','0'], yellow:['A','A']};
function actionFrames(s) {
  const frame = (i, text) => `<span class="ic-frame"><i aria-hidden="true" class="ic-icon ic-icon-${i}">${marks[s.tone][i]}</i><span>${text}</span></span>`;
  return `<div class="ic-sequence"><b>${s.subject}</b><div class="ic-frames">${frame(0,s.before)}<i class="ic-arrow" aria-hidden="true">→</i>${frame(1,s.after)}</div></div>`;
}
function single(s) {
  return shell(s.tone, banner(`${s.label} 단색 리더`, s.tip) + `<div class="ic-single"><figure class="ic-hero">${image(s.leader)}<figcaption><strong>${s.leader.name}</strong>${id(s.leader)}</figcaption></figure><div class="ic-study"><section class="ic-rule"><b class="ic-tag">리더 효과</b><p>${s.leaderEffect}</p></section><section class="ic-case"><div class="ic-example">${image(s.card)}<div><b class="ic-tag">${s.card.type} 효과 예시</b><strong>${s.card.name}</strong>${id(s.card)}</div></div>${actionFrames(s)}</section></div></div>`);
}
function composition() {
  const [red,green,blue] = colors;
  return shell('identity', banner('덱 만들기', '리더의 색과 겹치는지 확인해') + `<div class="ic-compare">${[[red.leader,'빨강 단색','빨강이 있는 카드'],[dual,'빨강 · 초록','빨강 또는 초록이 있는 카드']].map(([c,shade,rule]) => `<figure>${image(c)}<figcaption><span class="ic-tag">${shade} 리더</span><strong>${c.name}</strong>${id(c)}<p>${rule}</p></figcaption></figure>`).join('')}</div><section class="ic-checklist"><b>두 색 루피의 메인 덱에 넣을 수 있을까?</b><ul>${[[red,'가능'],[green,'가능'],[blue,'불가']].map(([s,v]) => `<li class="ic-${s.tone}"><span>${s.label} ${s.card.type} · ${s.card.name}</span><b>${v}</b></li>`).join('')}</ul></section>`);
}
export function colorArt(kind) {
  if (kind === overview.kind) return gallery();
  if (kind === identity.kind) return composition();
  const s = colors.find(c => kind === `color-${c.tone}`);
  return s ? single(s) : '';
}
