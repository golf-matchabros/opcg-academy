import { validateDeck } from '../engine/rules.js?v=202612020100';

const GROUPS = {
  recommended: '공식 추천 덱', starter: '스타트 덱', recent: '최근 대회 기록',
  archive: '지난 대회 기록', unverified: '대회 기록 확인 필요'
};
const COLORS = { red:'빨강', green:'초록', blue:'파랑', purple:'보라', black:'검정', yellow:'노랑' };
const DAY = 86400000, PAGE_SIZE = 9;
const koreaToday = () => new Intl.DateTimeFormat('sv-SE', {timeZone:'Asia/Seoul'}).format(new Date());
function day(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return NaN;
  const time = Date.parse(`${value}T00:00:00Z`);
  return Number.isFinite(time) && new Date(time).toISOString().startsWith(value) ? time / DAY : NaN;
}
// Calendar days in Korea, including today. Publication dates are never event evidence.
export function classifyWorkshopPreset(preset, today = koreaToday()) {
  if (preset.category === 'recommended' || preset.category === 'starter') return preset.category;
  if (preset.category !== 'tournament') return null;
  const age = day(today) - day(preset.date);
  if (!preset.event?.trim() || !preset.placing?.trim() || !preset.source?.trim() || !Number.isFinite(age) || age < 0) return 'unverified';
  return age < 90 ? 'recent' : 'archive';
}
function el(tag, text, cls) {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  if (cls) node.className = cls;
  return node;
}
function button(text, fn, cls) {
  const b = el('button', text, cls); b.type = 'button'; b.onclick = fn; return b;
}
function field(name, control) {
  const label = el('label'); label.append(el('span', name), control); return label;
}
function webUrl(value) {
  try { const u = new URL(value); return /^https?:$/.test(u.protocol) ? u : null; } catch { return null; }
}
function sourceOf(d) {
  const url = webUrl(d.url);
  // The parenthetical descriptions concern catalogue construction, not competitive results.
  const name = d.source?.startsWith('Egman Deck Builder') ? 'Egman Deck Builder'
    : d.source?.startsWith('원피스 카드게임 한국 공식 추천 덱') ? '원피스 카드게임 한국 공식'
    : d.category === 'starter' && url ? url.hostname.replace(/^www\./,'') : d.source || url?.hostname || '미기록';
  const label = el(url ? 'a' : 'span', name);
  if (url) { label.href = url.href; label.target = '_blank'; label.rel = 'noopener noreferrer'; }
  return label;
}
function legality(db, d) {
  if (d.krLegal === false || d.missingInKR?.length) return {ok:false, label:'한국 규정: 사용 불가'};
  if (!db.reg || !Array.isArray(db.reg.banned) || !Array.isArray(db.reg.pairs)) return {ok:false, label:'한국 규정: 확인 필요'};
  const error = validateDeck(db, db.reg, d);
  if (error) return {ok:false, label:`한국 규정: ${error}`};
  return d.krLegal === true ? {ok:true, label:'한국 규정: 수록 기준 통과'} : {ok:false, label:'한국 규정: 확인 필요'};
}
// Describe an actual deck feature: count copies, not just distinct card numbers.
function commonTrait(db, d) {
  const weights = new Map();
  for (const {no, count} of d.cards || []) {
    for (const trait of db.cards.get(no)?.traits || []) weights.set(trait, (weights.get(trait) || 0) + count);
  }
  return [...weights].sort((a,b) => b[1] - a[1])[0]?.[0];
}
const sample = d => d.leader === 'OP14-001' && d.category === 'recommended';
function entry(db, d, group) {
  const leader = db.cards.get(d.leader), trait = commonTrait(db,d);
  const colors = (leader?.colors || []).map(c => COLORS[c] || c).join('·');
  const theme = sample(d) ? '초신성 파워 교환' : trait ? `${trait} 중심` : `${leader?.name || d.leader} 중심`;
  const name = d.category === 'starter' ? d.name : leader?.name || d.leader;
  const key = [d.name, d.leader, name, theme, colors, ...(leader?.traits || []), GROUPS[group], d.event, d.placing, d.date,
    ...(d.cards || []).flatMap(c => [c.no, db.cards.get(c.no)?.name])].join(' ').normalize('NFC').toLowerCase();
  return {d, group, leader, theme, colors, name, key, legal:legality(db,d)};
}
function tile(row, {onPractice, onCopy}) {
  const {d, group, leader, theme, colors, name, legal} = row;
  const item = el('article', null, 'wg-tile'); item.dataset.preset = d.id;
  const hero = el('div', null, 'wg-hero');
  const src = [leader?.thumb, leader?.img].find(s => /^img\/(?:t\/)?[\w-]+\.webp$/.test(s));
  const art = el(src ? 'img' : 'span', src ? null : '그림 없음', 'wg-art');
  if (src) { art.src = src; art.alt = ''; art.loading = sample(d) ? 'eager' : 'lazy'; art.decoding = 'async'; }
  const ident = el('div', null, 'wg-ident');
  ident.append(el('small', `${sample(d) ? '예시 · ' : ''}${GROUPS[group]}`, 'wg-type'), el('h3', name),
    el('p', theme, 'wg-theme'), el('small', [colors, d.leader].filter(Boolean).join(' · ')));
  hero.append(art, ident); item.append(hero);
  if (sample(d)) item.append(el('p', '작은 캐릭터와 큰 캐릭터의 파워를 맞바꿔 연속 공격을 노려.','wg-guide'));
  const info = el('div', null, 'wg-meta');
  if (d.category === 'tournament') {
    info.append(el('strong', d.event || '대회명 미기록'), el('span',`대회일 ${Number.isFinite(day(d.date)) ? d.date : '미기록'} · 성적 ${d.placing || '미기록'}`));
  } else if (Number.isFinite(day(d.date))) info.append(el('span',`게시일 ${d.date}`));
  const source = el('div', null, 'wg-source'); source.append(el('span', '출처 '), sourceOf(d));
  info.append(source, el('span',legal.label, legal.ok ? 'wg-legal' : 'wg-warning')); item.append(info);
  const actions = el('div', null, 'wg-actions');
  const copy = button('복사해서 편집', () => onCopy?.(d), 'wg-primary'); copy.disabled = !onCopy;
  const play = button('바로 연습', () => { if (legal.ok) onPractice?.(d); }); play.disabled = !legal.ok || !onPractice;
  actions.append(copy,play); item.append(actions); return item;
}
export function renderWorkshopGallery(db, {onCopy, onPractice, onBlank} = {}) {
  const root = el('section', null, 'workshop-gallery'); root.setAttribute('aria-label','덱 템플릿 갤러리');
  const header = el('div', null, 'wg-header'), intro = el('div');
  intro.append(el('h2','덱 템플릿 갤러리'), el('p','마음에 드는 덱을 골라 연습하거나, 사본을 만들어 카드를 바꿔 봐.'));
  const blank = button('빈 덱으로 시작', () => onBlank?.()); blank.disabled = !onBlank;
  header.append(intro, blank);
  const tools = el('div', null, 'wg-tools'), search = el('input'), groupSelect = el('select');
  search.type = 'search'; search.placeholder = '리더, 카드 번호, 특징, 대회명';
  const today = koreaToday();
  const rows = (db.decks || []).flatMap(d => { const group = classifyWorkshopPreset(d, today); return group ? [entry(db,d,group)] : []; });
  const order = ['recommended','recent','starter','archive','unverified'];
  rows.sort((a,b) => Number(sample(b.d))-Number(sample(a.d)) || order.indexOf(a.group)-order.indexOf(b.group) || (b.d.date || '').localeCompare(a.d.date || ''));
  for (const [value,text] of [['all','전체'], ...order.filter(g => g !== 'unverified' || rows.some(r=>r.group===g)).map(g=>[g,GROUPS[g]])]) {
    const option = el('option',`${text} (${value === 'all' ? rows.length : rows.filter(r=>r.group===value).length})`); option.value = value; groupSelect.append(option);
  }
  groupSelect.value = 'all';
  tools.append(field('덱 검색', search), field('자료 종류', groupSelect));
  const note = el('p',`최근 대회는 오늘(${today}, 한국 시간)을 포함한 90일간의 수록 기록이야. 한국 규정 표시는 앱에 수록된 규정 기준이야.`, 'wg-note');
  if (db.reg?.name) note.title = db.reg.name;
  const status = el('p',null,'wg-count'); status.setAttribute('role','status');
  const grid = el('div',null,'wg-grid'); let limit = PAGE_SIZE;
  const more = button('더 보기', () => { limit += PAGE_SIZE; draw(); }, 'wg-more');
  function draw() {
    const terms = (search.value || '').trim().normalize('NFC').toLowerCase().split(/\s+/).filter(Boolean);
    const list = rows.filter(r => (groupSelect.value==='all' || r.group===groupSelect.value) && terms.every(t=>r.key.includes(t)));
    const visible = list.slice(0,limit);
    status.textContent = list.length ? `${list.length}개 중 ${visible.length}개 표시` : '조건에 맞는 덱이 없어. 검색어나 자료 종류를 바꿔 봐.';
    grid.replaceChildren(...visible.map(r=>tile(r,{onCopy,onPractice}))); more.hidden = visible.length === list.length;
  }
  search.oninput = groupSelect.onchange = () => { limit = PAGE_SIZE; draw(); };
  root.append(header,tools,note,status,grid,more); draw(); return root;
}
