// g1 2차: 확장 효과와 notFired·condFalse 카드를 조건이 맞는 장면에서 직접 돌려 본다.
import fs from 'node:fs';
import * as E from '../engine/core.js';
const root = new URL('..', import.meta.url);
const cards = JSON.parse(fs.readFileSync(new URL('data/cards.json', root)));
const effects = JSON.parse(fs.readFileSync(new URL('data/effects.json', root)));
Object.assign(effects, JSON.parse(fs.readFileSync(new URL('tools/fixes/g1.json', root))));
const db = { cards: new Map(cards.map(c => [c.no, c])), effects, list: cards };
const byName = (n, f = () => true) => cards.find(c => c.name === n && !c.parallel && f(c))?.no;
const V = cost => cards.find(c => !c.parallel && c.type === 'character' && !c.text && c.cost === cost)?.no;
const EV = cards.find(c => !c.parallel && c.type === 'event' && c.cost === 1)?.no;
const nm = (G, u) => db.cards.get(G.cards[u].no).name;
const names = (G, p, z) => G.players[p][z].map(u => (typeof u === 'object' ? nm(G, u.uid) : nm(G, u)));
const results = [];
const check = (label, ok, info = '') => results.push(`${ok ? 'PASS' : 'FAIL'} ${label}${info ? ' — ' + info : ''}`);
function scen(me, op, { active = 0, ai = [true, true], turn } = {}) {
  const base = p => ({ leader: p ? 'ST02-001' : 'OP01-001', chars: [], hand: [], deck: Array(15).fill(V(3)), life: 4, donActive: 10, donDeck: 0 });
  const G = E.createScenario({ players: [{ ...base(0), ...me }, { ...base(1), ...op }], active, turn: turn ?? (active ? 4 : 3), ai, sandbox: false }, db);
  return G;
}
const uid = (G, no, p = 0, zone) => Object.values(G.cards).find(x => x.owner === p && x.no === no && (!zone || x.zone === zone))?.uid;
const settle = G => { for (let k = 0; k < 60 && G.pending && G.winner === null; k++) E.apply(G, db, G.pending.p, E.aiRespond(G, db, G.pending.p)); };
const act = (G, p, a) => { E.apply(G, db, p, a); settle(G); };
const fired = (G, no) => (G._all || []).some(e => e.t === 'ability' && e.no === no);
// 이벤트 누적을 위해 apply를 감싼다
const run = (G, p, a) => { G._all = G._all || []; E.apply(G, db, p, a); G._all.push(...G.events); for (let k = 0; k < 60 && G.pending && G.winner === null; k++) { E.apply(G, db, G.pending.p, E.aiRespond(G, db, G.pending.p)); G._all.push(...G.events); } };

// ---- 확장 효과 ----
{ // OP01-038 KO 시 상대가 내 패를 골라 버림
  const G = scen({ chars: [{ no: 'OP01-038', rested: true }], hand: [V(1), V(2), V(3)] }, { chars: [] }, { active: 1 });
  G.cards[G.players[1].leader].don = 5;
  run(G, 1, { type: 'attack', uid: G.players[1].leader, target: uid(G, 'OP01-038', 0, 'chars') });
  check('OP01-038 KO 시 패 1장 버림', G.players[0].hand.length === 2 + 0 || G.players[0].trash.length >= 2, `hand ${G.players[0].hand.length}, trash ${names(G, 0, 'trash')}`);
}
{ // OP01-063 상대 패 공개 → 이벤트면 상대 라이프 1장 덱 아래
  const G = scen({ chars: [{ no: 'OP01-063', don: 1 }] }, { hand: [EV, EV] });
  const i = E.effectsOf(db, 'OP01-063').abilities.findIndex(a => a.timing === 'activateMain');
  run(G, 0, { type: 'activate', uid: uid(G, 'OP01-063'), i });
  check('OP01-063 이벤트 공개 시 상대 라이프 -1', G.players[1].life.length === 3, `opp life ${G.players[1].life.length}`);
}
{ // OP01-085 상대 캐릭터 어택 불가 (다음 상대 턴까지)
  const G = scen({ leader: byName('크로커다일', c => c.type === 'leader' && c.traits.includes('바로크 워크스')) || 'OP01-062', hand: ['OP01-085'] }, { chars: [{ no: V(4) }] });
  run(G, 0, { type: 'play', uid: uid(G, 'OP01-085') });
  run(G, 0, { type: 'endTurn' });
  const t = G.players[1].chars[0];
  check('OP01-085 다음 상대 턴 어택 불가', G.active === 1 && !E.canAttack(G, db, t), `active ${G.active} canAttack ${E.canAttack(G, db, t)}`);
}
{ // OP02-051 패가 3장이 되도록 뽑고 임펠다운 등장
  const imp = cards.find(c => !c.parallel && c.type === 'character' && c.cost <= 6 && c.colors.includes('blue') && c.traits.includes('임펠 다운') && c.no !== 'OP02-051')?.no;
  const G = scen({ hand: ['OP02-051'], deck: [imp, ...Array(10).fill(V(3))] }, {});
  run(G, 0, { type: 'play', uid: uid(G, 'OP02-051') });
  check('OP02-051 3장까지 드로우 후 등장', G.players[0].chars.length === 2, `chars ${names(G, 0, 'chars')} hand ${G.players[0].hand.length}`);
}
{ // OP03-083 덱 위 5장 중 2장 트래시
  const G = scen({ hand: ['OP03-083'] }, {});
  const before = G.players[0].trash.length;
  run(G, 0, { type: 'play', uid: uid(G, 'OP03-083') });
  const tr = G.players[0].trash.length - before;
  check('OP03-083 덱 위 5장 중 최대 2장 트래시', tr <= 2 && G.players[0].deck.length === 15 - tr, `trash +${G.players[0].trash.length - before}, deck ${G.players[0].deck.length}`);
}
{ // OP03-091 상대 바닐라 캐릭터 코스트 0
  const G = scen({ hand: ['OP03-091'] }, { chars: [{ no: V(5) }] });
  run(G, 0, { type: 'play', uid: uid(G, 'OP03-091') });
  check('OP03-091 바닐라 코스트 0', E.costOf(G, db, G.players[1].chars[0]) === 0, `cost ${E.costOf(G, db, G.players[1].chars[0])}`);
}
{ // OP04-031 상대 레스트 카드는 다음 리프레시에 안 일어남
  const G = scen({ hand: ['OP04-031'] }, { chars: [{ no: V(3), rested: true }, { no: V(4), rested: true }] });
  run(G, 0, { type: 'play', uid: uid(G, 'OP04-031') });
  run(G, 0, { type: 'endTurn' });
  check('OP04-031 상대 리프레시 때 레스트 유지', G.active === 1 && G.players[1].chars.every(u => G.cards[u].rested), `rested ${G.players[1].chars.map(u => G.cards[u].rested)}`);
}
{ // OP04-048 패를 덱에 넣고 같은 수 뽑기
  const G = scen({ hand: ['OP04-048', V(1), V(2), V(4)] }, {});
  run(G, 0, { type: 'play', uid: uid(G, 'OP04-048') });
  check('OP04-048 패 수 유지', G.players[0].hand.length === 3, `hand ${G.players[0].hand.length}`);
}
{ // OP04-069 상대 어택 시 원래 파워를 공격 카드와 같게
  const G = scen({ chars: [{ no: 'OP04-069' }], donActive: 3 }, { chars: [] }, { active: 1 });
  G.cards[G.players[1].leader].don = 3; // 5000+3000
  run(G, 1, { type: 'attack', uid: G.players[1].leader, target: G.players[0].leader });
  const u = uid(G, 'OP04-069', 0, 'chars');
  check('OP04-069 원래 파워 = 공격 파워(8000)', E.power(G, db, u) >= 8000, `power ${E.power(G, db, u)}`);
}
{ // OP04-097 상대 동물/SMILE 캐릭터를 상대 라이프 위로
  const ani = cards.find(c => !c.parallel && c.type === 'character' && c.cost <= 3 && c.traits.includes('동물'))?.no;
  const G = scen({ hand: ['OP04-097'] }, { chars: [{ no: ani }] });
  run(G, 0, { type: 'play', uid: uid(G, 'OP04-097') });
  check('OP04-097 상대 캐릭터 → 상대 라이프', G.players[1].life.length === 5 && !G.players[1].chars.length, `opp life ${G.players[1].life.length}`);
}
{ // OP04-011 덱 위 공개, 파워 6000 이상이면 +3000, 덱 아래로
  const big = cards.find(c => !c.parallel && c.type === 'character' && c.power >= 6000)?.no;
  const G = scen({ chars: [{ no: 'OP04-011' }], deck: [big, ...Array(10).fill(V(3))] }, {}, { turn: 5 });
  const u = uid(G, 'OP04-011', 0, 'chars');
  run(G, 0, { type: 'attack', uid: u, target: G.players[1].leader });
  check('OP04-011 공개 후 +3000·덱 아래', G.cards[G.players[0].deck.at(-1)].no === big, `last=${G.cards[G.players[0].deck.at(-1)].no}`);
}
{ // OP04-073 비용으로 2장 트래시, 두웅!! 1장 추가
  const bw = cards.find(c => !c.parallel && c.type === 'character' && c.traits.some(t => t.includes('바로크 워크스')) && c.no !== 'OP04-073' && !c.text)?.no || cards.find(c => !c.parallel && c.type === 'character' && c.traits.some(t => t.includes('바로크 워크스')) && c.no !== 'OP04-073')?.no;
  const G = scen({ chars: [{ no: 'OP04-073' }, { no: bw }], donActive: 2, donDeck: 3 }, {});
  const i = E.effectsOf(db, 'OP04-073').abilities.findIndex(a => a.timing === 'activateMain');
  run(G, 0, { type: 'activate', uid: uid(G, 'OP04-073'), i });
  check('OP04-073 2장 트래시+두웅!! 추가', G.players[0].chars.length === 0 && G.players[0].donActive === 3, `chars ${G.players[0].chars.length} don ${G.players[0].donActive}`);
}
{ // OP01-003 캐릭터 액티브 + 파워 +1000
  const sn = cards.find(c => !c.parallel && c.type === 'character' && c.cost <= 5 && c.traits.includes('밀짚모자 일당'))?.no;
  const G = scen({ leader: 'OP01-003', chars: [{ no: sn, rested: true }], donActive: 4 }, {});
  const u = G.players[0].chars[0], p0 = E.power(G, db, u);
  const i = E.effectsOf(db, 'OP01-003').abilities.findIndex(a => a.timing === 'activateMain');
  run(G, 0, { type: 'activate', uid: G.players[0].leader, i });
  check('OP01-003 액티브+1000', !G.cards[u].rested && E.power(G, db, u) === p0 + 1000, `rested ${G.cards[u].rested} power ${E.power(G, db, u)}`);
}
// ---- notFired 5장 ----
{ // OP03-013 KO 시 이벤트 1장 버리고 트래시에서 레스트로 등장
  const G = scen({ chars: [{ no: 'OP03-013', rested: true }], hand: [EV] }, {}, { active: 1 });
  G.cards[G.players[1].leader].don = 5;
  run(G, 1, { type: 'attack', uid: G.players[1].leader, target: uid(G, 'OP03-013', 0, 'chars') });
  check('OP03-013 KO 후 부활', fired(G, 'OP03-013') && G.players[0].chars.some(u => G.cards[u].no === 'OP03-013'), `fired ${fired(G, 'OP03-013')} chars ${names(G, 0, 'chars')}`);
}
{ // OP03-017 【카운터】 상대 캐릭터 -4000 (리더 조건: 흰 수염 해적단)
  const wb = cards.find(c => !c.parallel && c.type === 'leader' && c.traits.some(t => t.includes('흰 수염 해적단')))?.no;
  const G = scen({ leader: wb, hand: ['OP03-017'] }, { chars: [{ no: V(4) }] }, { active: 1, ai: [false, true] });
  G._all = [];
  E.apply(G, db, 1, { type: 'attack', uid: G.players[1].chars[0] ? G.players[1].leader : G.players[1].leader, target: G.players[0].leader }); G._all.push(...G.events);
  for (let k = 0; k < 10 && G.pending; k++) {
    const pd = G.pending;
    if (pd.p === 0 && pd.type === 'block') E.apply(G, db, 0, { type: 'block', uid: null });
    else if (pd.p === 0 && pd.type === 'counter') E.apply(G, db, 0, { type: 'counter', uid: pd.options.find(u => G.cards[u].no === 'OP03-017') || null });
    else E.apply(G, db, pd.p, E.aiRespond(G, db, pd.p));
    G._all.push(...G.events);
  }
  const opts = G._all.some(e => e.t === 'ability' && e.no === 'OP03-017');
  check('OP03-017 카운터로 사용 가능·발동', opts, `fired ${opts}`);
}
{ // OP03-018 【메인】 이벤트 1장 버리고 파워 5000/4000 이하 2장 KO
  const p4 = cards.find(c => !c.parallel && c.type === 'character' && !c.text && c.power === 4000)?.no;
  const G = scen({ hand: ['OP03-018', EV] }, { chars: [{ no: V(4) }, { no: p4 }] });
  run(G, 0, { type: 'play', uid: uid(G, 'OP03-018') });
  check('OP03-018 5000이하+4000이하 2장 KO', fired(G, 'OP03-018') && G.players[1].chars.length === 0, `fired ${fired(G, 'OP03-018')} opp chars ${names(G, 1, 'chars')}`);
}
{ // OP03-043 리더에 대미지를 줬을 때
  const G = scen({ chars: [{ no: 'OP03-043' }] }, {}, { turn: 5 });
  const u = uid(G, 'OP03-043', 0, 'chars');
  G.cards[u].don = 6; // 파워 0 + 6000
  run(G, 0, { type: 'attack', uid: u, target: G.players[1].leader });
  check('OP03-043 대미지 시 발동', fired(G, 'OP03-043'), `fired ${fired(G, 'OP03-043')} opp life ${G.players[1].life.length}`);
}
{ // OP04-055 【메인】 빙귀 1장 버리고 코스트4 이하 덱 아래 → 트래시에서 빙귀 등장
  const bing = byName('빙귀', c => c.type === 'character');
  const G = scen({ hand: ['OP04-055', bing], trash: [bing], chars: [{ no: V(2) }] }, { chars: [{ no: V(3) }] });
  run(G, 0, { type: 'play', uid: uid(G, 'OP04-055') });
  check('OP04-055 발동', fired(G, 'OP04-055'), `fired ${fired(G, 'OP04-055')} chars ${names(G, 0, 'chars')}`);
}
// ---- condFalse 대표 ----
{ // OP01-050 「샤치」가 없으면 패에서 「샤치」 등장
  const sh = byName('샤치', c => c.type === 'character');
  const G = scen({ hand: ['OP01-050', sh] }, {});
  run(G, 0, { type: 'play', uid: uid(G, 'OP01-050') });
  check('OP01-050 샤치 없을 때 등장', G.players[0].chars.some(u => G.cards[u].no === sh), `chars ${names(G, 0, 'chars')}`);
}
{ // OP02-049 패 0장이면 턴 종료 시 2장
  const G = scen({ chars: [{ no: 'OP02-049' }], hand: [] }, {});
  run(G, 0, { type: 'endTurn' });
  check('OP02-049 패 0장 → 2장 뽑기', G.players[0].hand.length === 2, `hand ${G.players[0].hand.length}`);
}
{ // OP03-119 라이프가 상대보다 적으면 코스트 4 이하 KO
  const G = scen({ hand: ['OP03-119'], life: 2 }, { chars: [{ no: V(4) }], life: 4 });
  run(G, 0, { type: 'play', uid: uid(G, 'OP03-119') });
  check('OP03-119 라이프 적을 때 KO', G.players[1].chars.length === 0, `opp chars ${names(G, 1, 'chars')}`);
}
{ // OP02-101 코스트 0 캐릭터가 있으면 블로커 봉인 (상대 코스트 5 이하 전부)
  const blk = cards.find(c => !c.parallel && c.type === 'character' && c.cost <= 5 && /^【블로커】/.test(c.text || ''))?.no;
  const zero = V(1);
  const G = scen({ chars: [{ no: 'OP02-101' }, { no: zero }] }, { chars: [{ no: blk }, { no: blk }] }, { turn: 5 });
  // 내 코스트 1 바닐라를 이번 턴 코스트 0으로 만든다
  G.mods.push({ kind: 'costMod', target: G.players[0].chars.find(u => G.cards[u].no === zero), value: -1, until: 'turnEnd', turn: G.turn, by: 0 });
  run(G, 0, { type: 'attack', uid: uid(G, 'OP02-101', 0, 'chars'), target: G.players[1].leader });
  const blocked = (G._all || []).some(e => e.t === 'block');
  check('OP02-101 블로커 봉인', zero && !blocked, `zeroChar ${zero} blocked ${blocked}`);
}
{ // OP04-040 라이프+패 4장 이하면 1장 뽑기
  const G = scen({ chars: [{ no: 'OP04-040', don: 1 }], hand: [V(1)], life: 2 }, {}, { turn: 5 });
  const h0 = G.players[0].hand.length;
  run(G, 0, { type: 'attack', uid: uid(G, 'OP04-040', 0, 'chars'), target: G.players[1].leader });
  check('OP04-040 조건 충족 시 드로우', G.players[0].hand.length === h0 + 1, `hand ${h0}→${G.players[0].hand.length}`);
}
console.log(results.join('\n'));
