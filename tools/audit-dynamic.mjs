// 동적 검수: 카드마다 효과가 실제로 발동하는 장면을 만들어 엔진으로 돌려 본다.
// 사용: node tools/audit-dynamic.mjs [--from OP01 --to OP03] [--only OP01-001,OP02-010] [--out 파일.json] [--fixes]
//   --fixes : tools/fixes/*.json(카드별 효과 덮어쓰기)을 합쳐서 검사
// 결과 종류: crash(예외) stuck(선택이 끝나지 않음) manual(미지원 단계 도달) notFired(발동 안 함)
//           condFalse(조건 불충족으로 미발동, 장면 문제일 수 있음) noEffect(발동했지만 아무 변화 없음) ok
import fs from 'node:fs';
import path from 'node:path';
import * as E from '../engine/core.js';

const args = process.argv.slice(2);
const opt = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const root = new URL('..', import.meta.url);
const cards = JSON.parse(fs.readFileSync(new URL('data/cards.json', root)));
const effects = JSON.parse(fs.readFileSync(new URL('data/effects.json', root)));
if (args.includes('--fixes')) {
  const dir = new URL('tools/fixes/', root);
  if (fs.existsSync(dir)) for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.json'))) Object.assign(effects, JSON.parse(fs.readFileSync(new URL(f, dir))));
}
const db = { cards: new Map(cards.map(c => [c.no, c])), effects, list: cards };
const bases = cards.filter(c => !c.parallel);
const setOf = no => no.split('-')[0];
const setKey = s => { const m = s.match(/^([A-Z]+)(\d+)/); return m ? m[1] + m[2].padStart(2, '0') : s; };
let pick = bases;
const only = opt('--only'); if (only) { const s = new Set(only.split(',')); pick = pick.filter(c => s.has(c.no)); }
const sets = opt('--sets'); if (sets) { const s = new Set(sets.split(',')); pick = pick.filter(c => s.has(setOf(c.no))); }
const from = opt('--from'), to = opt('--to');
if (from || to) pick = pick.filter(c => { const k = setKey(setOf(c.no)); return (!from || k >= setKey(from)) && (!to || k <= setKey(to)); });

const vanilla = (cost, color) => (bases.find(x => x.type === 'character' && !x.text && x.cost === cost && (!color || x.colors.includes(color))) || bases.find(x => x.type === 'character' && x.cost === cost))?.no;
const leaderFor = c => {
  if (c.type === 'leader') return c.no;
  const L = bases.filter(x => x.type === 'leader' && c.colors.some(k => x.colors.includes(k)));
  return (L.find(x => x.traits.some(t => c.traits.includes(t))) || L[0] || bases.find(x => x.type === 'leader')).no;
};
const sameTrait = (c, n, type = 'character') => {
  const pool = bases.filter(x => x.type === type && x.no !== c.no && x.traits.some(t => c.traits.includes(t)) && x.colors.some(k => c.colors.includes(k)));
  const out = []; for (let i = 0; i < n && pool.length; i++) out.push(pool[(i * 7) % pool.length].no); return out;
};
function baseSpec(c) {
  const color = c.colors[0];
  const deck = [...sameTrait(c, 14), ...sameTrait(c, 3, 'event'), ...[1, 2, 3, 4, 5, 6].map(k => vanilla(k, color))].filter(Boolean);
  while (deck.length < 30) deck.push(vanilla(3, color));
  const me = { leader: leaderFor(c), chars: sameTrait(c, 2).map(no => ({ no })), hand: [...sameTrait(c, 2), vanilla(2, color), vanilla(4, color)].filter(Boolean), deck, life: 4, trash: [...sameTrait(c, 3), vanilla(1, color), vanilla(3, color)].filter(Boolean), donActive: 10, donRested: 0, donDeck: 0 };
  const opLeader = bases.find(x => x.type === 'leader' && !x.colors.includes(color))?.no || 'ST01-001';
  const op = { leader: opLeader, chars: [vanilla(1), vanilla(3), vanilla(5)].filter(Boolean).map((no, k) => ({ no, rested: k !== 1 })), hand: [vanilla(1), vanilla(2), vanilla(3), vanilla(4)].filter(Boolean), deck: Array(20).fill(vanilla(3)), life: 4, donActive: 4, donDeck: 6, trash: [vanilla(2)] };
  return { me, op };
}
const uidOf = (G, no, p = 0, zones = ['hand', 'chars', 'stage', 'leader', 'life']) => Object.values(G.cards).find(x => x.owner === p && x.no === no && zones.includes(x.zone))?.uid;

function settle(G, log, A, stopAt) {
  for (let k = 0; k < 80; k++) {
    if (G.winner !== null || !G.pending) return 'ok';
    const pend = G.pending;
    if (stopAt && stopAt.has(pend.type) && pend.p === 0) return 'ok';
    if (pend.type === 'manual') { if (!log.myUid || !pend.src || pend.src === log.myUid) log.manual.push(pend.text); A(pend.p, { type: 'manualDone' }); continue; }
    const a = E.aiRespond(G, db, pend.p);
    if (!a) return 'stuck:' + pend.type;
    A(pend.p, a);
  }
  return G.pending ? 'stuck:' + G.pending.type : 'ok';
}
function run(c, timing, abIndex, ab) {
  const { me, op } = baseSpec(c);
  let active = 0, script = [];
  const donReq = ab?.donReq || 0;
  const place = (where) => {
    if (c.type === 'leader') { me.leader = c.no; return 'leader'; }
    if (where === 'hand') { me.hand.unshift(c.no); return 'hand'; }
    if (where === 'life') { me.life = [vanilla(2, c.colors[0]), vanilla(2, c.colors[0]), c.no]; return 'life'; }
    if (c.type === 'stage') { me.stage = c.no; return 'stage'; }
    me.chars.unshift({ no: c.no, don: donReq, rested: where === 'rested' }); return 'chars';
  };
  switch (timing) {
    case 'onPlay': case 'main': case 'static': case 'onEvent': case 'onEventCardUsed': case 'onCharPlayed':
      if (c.type === 'leader') { place(); script = ['idle']; break; }
      place('hand'); script = ['play']; break;
    case 'activateMain': place('field'); script = ['activate']; break;
    case 'whenAttacking': case 'onRested': case 'onDamageDealt': case 'onBattleKO': place('field'); script = ['attack']; break;
    case 'endOfYourTurn': case 'endOfOppTurn': place('field'); script = ['endTurn']; break;
    case 'onOppAttack': case 'replacement': place('field'); active = 1; script = ['oppAttackLeader']; break;
    case 'onBlock': case 'onBlockerUsed': place('field'); active = 1; script = ['oppAttackLeader', 'blockWithMe']; break;
    case 'counter': place('hand'); active = 1; script = ['oppAttackLeader', 'noBlock', 'counterMe']; break;
    case 'trigger': place('life'); active = 1; script = ['oppAttackLeader', 'noBlock', 'noCounter', 'useTrigger']; break;
    case 'onKO': case 'onKOByOppEffect': case 'onCharKO': place('rested'); active = 1; script = ['oppAttackMe']; break;
    default: place('field'); script = ['idle'];
  }
  if (c.type === 'leader' && donReq) me.leaderDon = donReq;
  const G = E.createScenario({ players: [me, op], active, turn: active ? 4 : 3, ai: [false, false], sandbox: false }, db);
  if (me.leaderDon) G.cards[G.players[0].leader].don = me.leaderDon;
  if (active) G.cards[G.players[1].leader].don = 3;
  G.events = [];
  const log = { manual: [], err: null, stuck: null };
  const seen = new Map(); let seq = 0; const keep = () => { for (const e of G.events || []) seen.set(e.i ?? ('x' + seq++), e); };
  const A = (p, a) => { try { E.apply(G, db, p, a); } finally { keep(); } };
  const myUid = c.type === 'leader' ? G.players[0].leader : uidOf(G, c.no, 0);
  log.myUid = myUid;
  try {
    let r = settle(G, log, A); if (r !== 'ok') log.stuck = r;
    for (const s of script) {
      if (log.stuck || G.winner !== null) break;
      if (s === 'idle') { /* static/leader passive */ }
      else if (s === 'play') A(0, { type: 'play', uid: myUid });
      else if (s === 'activate') A(0, { type: 'activate', uid: myUid, i: abIndex });
      else if (s === 'attack') { const t = G.players[1].chars.find(u => G.cards[u].rested) || G.players[1].leader; A(0, { type: 'attack', uid: myUid, target: timing === 'onBattleKO' ? t : G.players[1].leader }); }
      else if (s === 'endTurn') A(0, { type: 'endTurn' });
      else if (s === 'oppAttackLeader') A(1, { type: 'attack', uid: G.players[1].leader, target: G.players[0].leader });
      else if (s === 'oppAttackMe') A(1, { type: 'attack', uid: G.players[1].leader, target: myUid });
      else if (s === 'blockWithMe') { if (G.pending?.type === 'block') A(0, { type: 'block', uid: G.pending.options.includes(myUid) ? myUid : null }); }
      else if (s === 'noBlock') { if (G.pending?.type === 'block') A(0, { type: 'block', uid: null }); }
      else if (s === 'counterMe') { if (G.pending?.type === 'counter') A(0, { type: 'counter', uid: G.pending.options.includes(myUid) ? myUid : null }); }
      else if (s === 'noCounter') { if (G.pending?.type === 'counter') A(0, { type: 'counter', uid: null }); }
      else if (s === 'useTrigger') { if (G.pending?.type === 'trigger') A(0, { type: 'trigger', use: true }); }
      // 공격 측이 상대일 때 내 쪽 선택(블록/카운터)이 남아 있으면 넘긴다
      if (['oppAttackLeader', 'oppAttackMe'].includes(s) && !script.includes('noBlock') && !script.includes('blockWithMe') && G.pending?.type === 'block') A(0, { type: 'block', uid: null });
      // 다음 스크립트 단계가 기다리는 선택(블록·카운터·트리거)은 자동으로 넘기지 않는다
      const waitFor = new Set(script.slice(script.indexOf(s) + 1).map(x => ({ blockWithMe: 'block', noBlock: 'block', counterMe: 'counter', noCounter: 'counter', useTrigger: 'trigger' })[x]).filter(Boolean));
      r = settle(G, log, A, waitFor); if (r !== 'ok') { log.stuck = r; break; }
    }
  } catch (e) { log.err = (e && e.message) || String(e); }
  keep(); const evs = [...seen.values()];
  if (process.env.DBG) console.log(c.no, timing, 'myUid', myUid, 'pending', JSON.stringify(G.pending)?.slice(0, 200), '\n' + evs.slice(0, 30).map(e => JSON.stringify(e).slice(0, 150)).join('\n'));
  const fired = evs.some(e => e.t === 'ability' && (e.uid === myUid || e.no === c.no) && (!timing || e.timing === timing || ab?.timing2));
  const byMe = evs.filter(e => e.by === myUid && e.t !== 'log' && e.t !== 'ability').length;
  const condFalse = evs.some(e => e.t === 'log' && /조건 불충족/.test(e.text || '') && (e.p === 0));
  let kind = 'ok';
  if (log.err) kind = 'crash'; else if (log.stuck) kind = 'stuck'; else if (log.manual.length) kind = 'manual';
  else if (['static', 'replacement', 'onOwnLifeEmpty'].includes(timing)) kind = 'ok';
  else if (!fired) kind = condFalse ? 'condFalse' : 'notFired';
  else if (!byMe && !['onPlay', 'main'].includes('_')) kind = 'noEffect';
  return { kind, err: log.err, stuck: log.stuck, manual: log.manual.slice(0, 3) };
}
const results = [];
const counts = {};
for (const c of pick) {
  const eff = E.effectsOf(db, c.no);
  if (!eff.abilities.length) continue;
  eff.abilities.forEach((ab, i) => {
    let res;
    try { res = run(c, ab.timing, i, ab); } catch (e) { res = { kind: 'crash', err: 'harness: ' + e.message }; }
    counts[res.kind] = (counts[res.kind] || 0) + 1;
    if (res.kind !== 'ok') results.push({ no: c.no, name: c.name, type: c.type, timing: ab.timing, i, src: ab.src, ...res });
  });
}
const out = opt('--out');
if (out) fs.writeFileSync(out, JSON.stringify(results, null, 1));
console.log('checked cards', pick.length, 'counts', counts);
const crash = results.filter(r => r.kind === 'crash');
console.log('crash samples:', crash.slice(0, 8).map(r => `${r.no} ${r.timing}: ${r.err}`).join('\n'));
