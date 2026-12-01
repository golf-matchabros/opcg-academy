import { cardCaution } from './rule-cautions.js?v=202612020200';

// Read-only analysis of printed card data. Parallel illustrations share a rules number.
const intents = { balanced: '균형', attack: '공격', defend: '수비' };
const mainTypes = ['character', 'event', 'stage'];
const LAW = 'OP14-001', CAV = 'OP14-004', BART = 'OP14-011';
const baseNo = (db, no) => db.cards.get(no)?.base || no;
const count = (s, no) => s.counts.get(no) || 0;
const delta = n => (n > 0 ? '+' : '') + n;
const nameOf = (db, no) => db.cards.get(no)?.name || '미확인 카드';
function summarize(db, deck) {
  const s = {quality:deck?.matchQuality, missing:deck?.missingInKR?.length || 0, leader: baseNo(db, deck?.leader), counts: new Map(), curve: new Map(), types: {character:0,event:0,stage:0}, size:0, twoK:0, cheap:0, high:0, targets:0, unknown:0, badRows:!Array.isArray(deck?.cards)};
  for (const row of Array.isArray(deck?.cards) ? deck.cards : []) {
    if (!row || !Number.isSafeInteger(row.count) || row.count <= 0 || !row.no) { s.badRows = true; continue; }
    const n = row.count, no = baseNo(db, row.no), card = db.cards.get(no) || db.cards.get(row.no);
    s.size += n; s.counts.set(no, count(s,no) + n);
    if (!card || !mainTypes.includes(card.type)) { s.unknown += n; continue; }
    s.types[card.type] += n;
    if (card.counter === 2000) s.twoK += n;
    if (!Number.isInteger(card.cost) || card.cost < 0) { s.unknown += n; continue; }
    s.curve.set(card.cost, (s.curve.get(card.cost) || 0) + n);
    if (card.cost <= 2 && card.type === 'character') s.cheap += n;
    if (card.cost >= 6) s.high += n;
    if (card.type === 'character' && card.traits?.some(t => t === '초신성' || t === '하트 해적단')) s.targets += n;
  }
  return s;
}
const comparable = s => s && !s.badRows && !s.unknown;
const dealReady = s => comparable(s) && s.size === 50;
function choose5(n) { return n < 5 ? 0 : n*(n-1)*(n-2)*(n-3)*(n-4)/120; }
function odds(s, no) {
  const k = count(s,no), ways = choose5(50), hits = ways - choose5(50-k);
  return {k, pct:(100*hits/ways).toFixed(2) + '%', hits, ways};
}
function el(tag, text, cls) {
  const n = document.createElement(tag); if (text != null) n.textContent = text; if (cls) n.className = cls; return n;
}
function panel(title) { const n = el('section',null,'wc-panel'); n.append(el('h4',title)); return n; }
function values(n, b) { return b == null ? `${n}장` : `${b}장 → ${n}장`; }
function caution(s, label) {
  const notes=[];
  if (s.quality === 'exact+manual') notes.push('일부 카드 번호는 수동으로 대조한 목록이야.');
  else if (s.quality && s.quality !== 'exact') notes.push('일부 카드 번호가 원본과 일치하는지 미확정이야. 아래 수치는 입력된 목록 기준이야.');
  if (s.missing) notes.push('한국판 목록에서 확인하지 못한 카드가 있어. 입력된 목록과 실제 원본은 다를 수 있어.');
  if (s.badRows) notes.push('카드 번호나 매수가 잘못된 항목은 제외했어.');
  if (s.unknown) notes.push(`카드 종류나 코스트를 확인할 수 없는 ${s.unknown}장이 있어. 구성 수치는 확인된 정보만 집계했어.`);
  if (s.size !== 50) notes.push(`메인 덱 ${s.size}/50장. 50장을 맞추기 전에는 완성 덱의 첫 패 확률을 표시하지 않아.`);
  return notes.length ? label + ': ' + notes.join(' ') : '';
}
function coaching(s, old, intent, isLaw) {
  const low = values(s.cheap, old?.cheap), defense = values(s.twoK, old?.twoK);
  const swap = isLaw && old?.leader === LAW && count(s,CAV)>count(old,CAV) && count(s,BART)<count(old,BART);
  if (!s.size) return ['아직 담은 카드가 없어.', '공격과 수비에 쓸 카드를 비교할 수 없어.', '자주 쓰고 싶은 캐릭터를 한 장 담아 첫 패 후보로 골라 봐.'];
  let strength = intent === 'defend' ? `패에서 +2000 카운터로 쓸 수 있는 카드는 ${defense}이야.` : `코스트 2 이하로 낼 수 있는 캐릭터는 ${low}이야.`;
  let trade = intent === 'defend' ? `코스트 6 이상 카드는 ${values(s.high,old?.high)}이야. 기본 코스트로 내려면 그만큼의 두웅!!이 필요해.` : `패에서 쓸 수 있는 인쇄 +2000 카운터는 ${defense}이야.`;
  let next = {balanced:'첫 패에서 바로 낼 캐릭터와 수비용으로 남길 카드를 각각 골라 봐.',attack:'처음 두 턴에 어느 캐릭터를 내고 언제 첫 공격을 했는지 기록해 봐.',defend:'상대의 첫 공격을 막을 때 손에서 카운터를 몇 장 썼는지 기록해 봐.'}[intent];
  if (swap) {
    strength = `캐번디시 ${values(count(s,CAV),count(old,CAV))}. 로의 효과로 원래 파워를 맞바꿔 5000 이상이 되면 등장 턴에도 공격할 수 있어.`;
    trade = `바르톨로메오 ${values(count(s,BART),count(old,BART))}. 두웅!! 2장을 붙여 블로커로 쓸 카드가 줄었고, 덱 전체의 +2000 카운터는 ${defense}이야.`;
    next = intent === 'defend' ? '상대 첫 공격 때 바르톨로메오를 블로커로 세울지, 패의 +2000으로 쓸지 비교해 봐.' : intent === 'attack' ? '캐번디시를 낸 턴에 원래 파워 5000 이상인 교환 상대를 필드에 준비할 수 있는지 확인해 봐.' : '캐번디시가 등장 턴에 공격한 횟수와 상대 턴에 +2000 한 장이 필요했던 횟수를 각각 기록해 봐.';
  }
  if (!comparable(s)) next='미확인 카드와 매수를 먼저 고친 뒤 다시 비교해 봐.';
  else if (s.size!==50) next=`메인 덱을 ${Math.abs(50-s.size)}장 ${s.size<50?'더 담아':'줄여'} 50장을 맞춰 봐.`;
  return [strength,trade,next];
}
function leaderPanel(db,s) {
  const n=panel('리더와 카드의 연결'), l=db.cards.get(s.leader);
  if (!l || l.type!=='leader') { n.append(el('p','리더를 확인할 수 없어. 리더와의 조합은 판단하지 않았어.')); return n; }
  if (s.leader===LAW) {
    n.append(el('p',`트라팔가 로는 메인에 턴 1회, 내 《초신성》 또는 《하트 해적단》 캐릭터 2장의 원래 파워를 그 턴 동안 맞바꿔. 덱에 이 조건을 만족하는 캐릭터가 ${s.targets}장 있어.`));
    if (count(s,CAV)) n.append(el('p','캐번디시는 파워가 5000 이상일 때만 속공을 얻어. 로의 교환은 파워를 더하는 효과가 아니어서, 짝이 된 캐릭터의 원래 파워도 바뀌어.'));
    if (count(s,BART)) n.append(el('p','바르톨로메오는 필드에서 두웅!!을 2장 붙여야 블로커가 돼. 패에서는 인쇄된 +2000 카운터로 쓸 수 있어.'));
   } else {
    n.append(el('p',l.text || '수록된 리더 효과 문구가 없어.'));
    const shared = (l.traits || []).map(t => {
      let total=0; for (const [no,n] of s.counts) {const c=db.cards.get(no); if (c?.type==='character' && c.traits?.includes(t)) total+=n;}
      return '《'+t+'》 '+total+'장';
    });
    if (shared.length) n.append(el('p',l.name+'와 특징을 공유하는 캐릭터: '+shared.join(', ')+'. 특징이 같아도 효과 대상인지는 리더 문구를 확인해 봐.'));
  }
  return n;
}
function changes(db,s,old) {
  const list=el('ul',null,'wc-changes');
  if (s.leader!==old.leader) list.append(el('li',`리더: ${nameOf(db,old.leader)} (${old.leader}) → ${nameOf(db,s.leader)} (${s.leader})`));
  for (const no of new Set([...old.counts.keys(),...s.counts.keys()])) {
    const before=count(old,no), after=count(s,no); if (after===before) continue;
    list.append(el('li',`${nameOf(db,no)} (${no}) · ${values(after,before)} (${delta(after-before)}장)`));
  }
  if (!list.children.length) list.append(el('li','리더와 카드 번호별 매수가 같아.'));
  return list;
}
/** No storage, RNG or network. The parent owns intent and rerenders after onIntent(value). */
export function renderWorkshopCoach(db,d,{original,intent='balanced',onIntent,focusNo}={}) {
  if (!Object.hasOwn(intents,intent)) intent='balanced';
  const s=summarize(db,d), old=original ? summarize(db,original) : null;
  const root=el('section',null,'workshop-coach'); root.setAttribute('aria-label','덱 코치');
  const head=el('div',null,'wc-head'), tabs=el('div',null,'wc-intents');
  tabs.setAttribute('role','group'); tabs.setAttribute('aria-label','연습 목표');
  for (const [key,text] of Object.entries(intents)) {
    const b=el('button',text); b.type='button'; b.setAttribute('aria-pressed', String(key===intent));
    b.disabled=typeof onIntent !== 'function'; b.onclick=()=>onIntent?.(key); tabs.append(b);
  }
  head.append(el('h3','덱 코치'),tabs); root.append(head);
  for (const [label,data] of [['현재 덱',s],['원본',old]]) { const msg=data && caution(data,label); if(msg) root.append(el('p',msg,'wc-caution')); }
  for (const no of new Set([s.leader,...s.counts.keys()])) {
    const note=cardCaution(no); if (note) root.append(el('p',nameOf(db,no)+' · '+note,'wc-caution'));
  }
  const rows=el('dl',null,'wc-lines'), lines=coaching(s,comparable(old)?old:null,intent,s.leader===LAW);
  ['강점','감수할 점','다음 테스트'].forEach((tag,i)=>{ const row=el('div'); row.append(el('dt',tag),el('dd',lines[i])); rows.append(row); }); root.append(rows);
  const draws=panel('첫 패 5장에 한 장 이상 잡힐 확률'), out=el('p',null,'wc-result'); out.setAttribute('aria-live','polite');
  const union=[...new Set([...s.counts.keys(),...(old?.counts.keys() || [])])];
  const selected=baseNo(db,focusNo) || union.find(no=>old && count(s,no)>count(old,no)) || union[0];
  function show(no) {
    if (!no) {out.textContent='카드를 담으면 첫 패에서 확인할 카드를 고를 수 있어.';return;}
    if (!db.cards.has(no)) {out.textContent=`${no}: 카드 번호를 확인할 수 없어 확률을 계산하지 않았어.`;return;}
    if (!dealReady(s)) {out.textContent='현재 덱의 카드 목록과 50장 구성을 확인하면 계산할 수 있어.';return;}
    const a=odds(s,no), b=dealReady(old)?odds(old,no):null;
    out.textContent=`${nameOf(db,no)} · ${b?`원본 ${b.k}장 ${b.pct} → `:''}현재 ${a.k}장 ${a.pct} (${a.hits}/${a.ways})`;
  }
  if (!focusNo && union.length) {
    const label=el('label',null,'wc-picker'), input=el('select');
    for (const no of union) {const opt=el('option',`${nameOf(db,no)} (${no})`);opt.value=no;input.append(opt);}
    input.value=selected;input.onchange=()=>show(input.value);label.append(el('span','확인할 카드'),input);draws.append(label);
  }
  draws.append(out,el('small','무작위로 섞은 메인 덱에서 되넣지 않고 5장을 뽑는 기준이야. 멀리건·서치·게임 개시 효과는 제외했고, 백분율은 소수 둘째 자리로 반올림했어.'));show(selected);
  const details=el('details',null,'wc-details'); details.append(el('summary','덱 구성과 변경 내역 보기'));
  const grid=el('div',null,'wc-grid'), comp=panel('덱 구성'), curve=panel('인쇄 코스트 분포');
  const legend=old?'원본 → 현재':'현재 덱 기준'; comp.append(el('small',legend)); curve.append(el('small',legend));
  for(const [title,key] of [['캐릭터','character'],['이벤트','event'],['스테이지','stage']]) comp.append(el('p',`${title} · ${values(s.types[key],old?.types[key])}`));
  comp.append(el('p',`인쇄 +2000 카운터 · ${values(s.twoK,old?.twoK)}`));
  const costs=[...new Set([...s.curve.keys(),...(old?.curve.keys() || [])])].sort((a,b)=>a-b);
  for(const k of costs) curve.append(el('p',`${k}코스트 · ${values(s.curve.get(k)||0,old ? old.curve.get(k)||0 : null)}`));
  if (!costs.length) curve.append(el('p','집계할 카드가 없어.'));
  grid.append(comp,curve,leaderPanel(db,s)); const diff=panel('바뀐 카드');
  diff.append(old?changes(db,s,old):el('p','비교할 원본이 없어. 현재 구성만 표시했어.'));grid.append(diff);
  details.append(grid);root.append(draws,details);return root;
}
