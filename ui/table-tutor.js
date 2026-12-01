import * as E from '../engine/core.js?v=202612011900';

// Local practice holds an unmasked state. A selectable UID is NOT a reveal.
export function visibleTutorCard(G, db, me, uid) {
  const i = G.cards[uid];
  if (!i || i.hidden) return null;
  const P = G.players[i.owner], p = G.pending;
  const onTable = P && (P.leader === uid || P.stage === uid || P.chars.includes(uid) || P.trash.includes(uid) || P.life.some(l => l.uid === uid && l.faceUp === true && !l.hidden));
  const myPrompt = p?.p === me && i.owner === me;
  const revealed = myPrompt && ((p.type === 'search' && p.looked?.includes(uid)) || (p.type === 'trigger' && p.uid === uid));
  return onTable || (i.owner === me && P.hand.includes(uid)) || revealed ? db.cards.get(i.no) ?? null : null;
}

// No callbacks or engine actions. The single illustration is independent of the set of clickable candidates.
const tip = (kind, title, why, {facts = '', metric = '', cards = [], controls = [], subject = null, action = title} = {}) =>
  ({kind, title, action, why, facts, metric, cards, controls, subject, line:[facts,why,action].filter(Boolean).join(' · ')});
const rec = (...args) => tip('recommendation', ...args);
const choices = (...args) => tip('candidates', ...args);
const status = (...args) => tip('status', ...args);

export function tableTutor(G, db, me, {legal, sel, picks = [], busy, reading} = {}) {
  if (reading) return status('상대 효과 읽기', '「읽었어 · 계속」을 누를 때까지 다음 행동은 기다려요.', {controls:['reader']});
  if (busy) return status('카드 움직임 보기', '지금 고른 행동을 처리하고 있어요.');
  if (G.winner !== null) return status('대전 종료', G.winner === me ? '이번 대전에서 이겼어요.' : '이번 대전은 여기까지예요.');
  const P = G.players[me], p = G.pending;
  if (p && p.p !== me) return status('상대의 선택', '상대가 선택을 마치면 다음 행동을 안내해요.');
  const card = u => visibleTutorCard(G,db,me,u), nm = u => card(u) ? `「${card(u).name}」` : '이 카드';
  const pw = u => E.power(G,db,u), cost = u => E.costOf(G,db,u);
  const one = (u, facts = '') => ({cards:[u], subject:u, facts});
  if (p) {
    if (p.type === 'mulligan') {
      const don = G.first === me ? 1 : 2;
      const u = P.hand.find(u => card(u)?.type === 'character' && cost(u) <= don);
      return u ? rec('이대로 시작', `첫 턴에 ${nm(u)}를 낼 수 있는 손패예요.`, {...one(u, `첫 턴 기본 두웅!! ${don}장 · 코스트 ${cost(u)}`),controls:['keep']}) : rec('손패 다시 뽑기', '첫 턴 비용으로 낼 캐릭터가 없어 손패 전체를 한 번 바꿔 볼 만해요.', {facts:`첫 턴 기본 두웅!! ${don}장`,controls:['redraw']});
    }
    if (G.battle && ['block','counter'].includes(p.type)) {
      const {attacker,target} = G.battle, ap = pw(attacker), dp = pw(target), match = `공격 ${ap} 대 방어 ${dp}`;
      if (p.type === 'block') {
        const u = p.options.find(u => card(u));
        if (!u || dp > ap) return rec('막지 않기', u ? '이미 방어 파워가 더 높아서 블로커를 눕힐 필요가 없어요.' : '선택할 블로커가 없어 원래 대상이 공격을 받아요.', {facts:match,controls:['noblock'],subject:target});
        return rec(`${nm(u)}로 막기`, '이 블로커 한 장을 눕히면 원래 대상 대신 공격을 받아요.', one(u, `${match} · 블로커 파워 ${pw(u)}`));
      }
      if (dp > ap || !p.options.length) return rec('카운터 끝', dp>ap ? '방어 파워가 더 높아서 손패를 더 쓰지 않아도 돼요.' : '지금 쓸 수 있는 카운터가 없어요.', {facts:match,controls:['nocounter'],subject:target});
      const chars = p.options.filter(u => card(u)?.type === 'character').sort((a,b) => card(a).counter - card(b).counter);
      const sufficient = chars.find(u => dp + card(u).counter > ap);
      const events = p.options.filter(u => card(u)?.type === 'event');
      const canStack = chars.reduce((v,u) => v + card(u).counter,dp) > ap;
      const u = sufficient || (canStack ? chars.at(-1) : null);
      if (u) {
        const n = card(u).counter;
        return rec(`${nm(u)}로 카운터`, sufficient ? '손패 한 장으로 공격 파워를 넘어 이번 공격을 막을 수 있어요.' : '이 한 장만으로는 부족하지만 손패의 카운터를 더하면 막을 수 있어요.', one(u, `${match} (동점은 공격 승리) · 손패 1장 → 방어 ${dp+n} (+${n})`));
      }
      if (events.length>1) return choices('카운터 이벤트 고르기', '카드마다 비용과 효과가 달라 손패에서 비교해 고를 수 있어요.', {cards:events,facts:match});
      if (events.length===1) {
        const event=events[0], abs=E.effectsOf(db,card(event).no).abilities.filter(ab=>ab.timing==='counter'), ab=abs[0], step=ab?.steps?.[0];
        // Only quote the number for a single, unconditional printed power step; never promise its target or victory.
        const plain=abs.length===1 && !ab.condition && !ab.cost?.length && ab.steps?.length===1 && !step.condition && step.do==='power' && step.amount>0 && step.duration==='battle';
        const facts=match+' · 코스트 '+cost(event)+(plain?' · 효과 대상 +'+step.amount:'');
        return choices('카운터 이벤트', '이벤트는 인쇄된 파워를 더하는 대신 카드에 적힌 카운터 효과를 처리해요.', {...one(event,facts),action:nm(event)+' 효과 확인'});
      }
      return rec('카운터 끝', '쓸 수 있는 카운터를 모두 더해도 공격을 막지 못해 손패를 아껴요.', {facts:match,controls:['nocounter'],subject:target});
    }
    if (p.type === 'trigger') return choices('트리거를 쓸지 고르기', '트리거를 쓰면 카드 효과를 처리하고, 쓰지 않으면 이 카드가 손패에 남아요.', {subject:p.uid,controls:['tyes','tno']});
    if (p.type === 'target' || p.type === 'search') {
      const min = p.min || 0, n = picks.length, full = n >= p.max, ready = n >= min;
      const ids = full ? [] : p.options.filter(u => !picks.includes(u));
      const facts = `선택 ${n}/${p.max}장 · 최소 ${min}장`;
      const title = full ? '선택 확인' : p.type === 'search' ? '확인한 카드 중 고르기' : '효과 대상 고르기';
      const why = !ready ? `${min-n}장 더 고르면 선택을 확인할 수 있어요.` : n===0 ? '원하는 대상이 없으면 고르지 않고 계속해도 돼요.' : '선택한 카드로 진행하려면 「선택 확인」을 눌러요.';
      return choices(title, why, {facts:[p.type==='target' ? p.text?.split('\n')[0] : '',facts].filter(Boolean).join(' · '),cards:ids,controls:ready?['choose']:[],subject:p.options.length===1 && card(p.options[0]) ? p.options[0] : null});
    }
    if (p.type === 'option') return choices('적용할 효과 고르기', '고른 항목에 따라 이번 효과의 결과가 달라져요.', {facts:`선택지 ${p.options.length}개`,controls:['option']});
    if (p.type === 'manual' || (p.type === 'yesno' && ['cond','stepCond'].includes(p.key))) return status('미적용 안내 확인', '게임이 판정하지 못하는 단계는 적용하지 않고 넘어가요.', {controls:[p.type==='manual'?'mdone':'no']});
    if (p.type === 'yesno') return choices('효과를 쓸지 고르기', '예를 고르면 표시된 비용과 조건에 따라 효과를 진행해요.', {controls:['yes','no']});
    return status('효과 처리 중', '보드 안내에 따라 이번 선택을 마쳐요.');
  }
  if (G.active !== me) return status('상대 차례', '내 방어 선택이 생기면 여기서 안내해요.');
  if (G.phase !== 'main' || G.queue.length || G.battle) return status('단계 진행 중', '아직 행동을 선택할 때가 아니에요.');
  const L = legal || E.legalMain(G,db,me);
  if (sel?.mode === 'replace') return choices('트래시로 보낼 캐릭터 고르기', `${nm(sel.uid)}의 자리를 만들려면 내 필드에서 한 장을 보내야 해요.`, {cards:P.chars,facts:`캐릭터 ${P.chars.length}/${E.MAX_CHARS}장`});
  if (sel?.mode === 'attack') {
    const targets = E.attackTargets(G,db,sel.uid);
    return choices('공격할 상대 고르기', '공격 파워가 대상 이상이면 명중할 수 있지만 블록이나 카운터로 달라져요.', {cards:targets,subject:targets.length===1?targets[0]:null,facts:`공격 ${pw(sel.uid)} · 대상 ${targets.length}장`});
  }
  const play = L.play.find(u => card(u)?.type === 'character') || L.play.find(u => card(u));
  if (play) {
    const c=card(play), k=cost(play), title=`${nm(play)} ${c.type==='event'?'이벤트 사용':'내기'}`;
    const why = c.type==='character' ? (P.chars.length >= E.MAX_CHARS ? '필드가 가득 차 내 캐릭터 한 장과 교체해야 해요.' : '지금 남은 두웅!!으로 내 필드에 캐릭터 한 장을 세울 수 있어요.') : c.type==='event' ? '비용을 내면 이 이벤트의 메인 효과를 쓸 수 있어요.' : '이 카드를 내 스테이지 칸에 놓을 수 있어요.';
    return rec(title,why,{...one(play,`두웅!! ${P.donActive}장 중 ${k}장 사용 · ${P.donActive-k}장 남음`),metric:`비용 ${k} · 낼 카드 ${L.play.length}장`});
  }
  for (const a of L.attack) {
    const ap=pw(a), ts=E.attackTargets(G,db,a), t=ts.find(t=>ap>=pw(t));
    if (t) return rec(`${nm(a)}로 어택하기`, `${nm(t)}의 파워에 닿아 상대에게 방어 선택을 요구할 수 있어요.`,{...one(a,`공격 ${ap} · 대상 ${pw(t)}`),metric:`파워 ${ap} · 대상 ${ts.length}장`});
    const near=L.attachDon && ts.find(t=>ap+1000>=pw(t));
    if (near) return rec(`${nm(a)}에 두웅!! 1장 붙이기`, `1장을 붙이면 내 턴 파워가 ${ap+1000}이 되어 ${nm(near)}의 파워에 닿아요.`,one(a,`두웅!! 1장 · 파워 ${ap} → ${ap+1000}`));
  }
  const active = L.activate.find(x => !x.event && card(x.uid));
  if (active) return rec(`${nm(active.uid)}의 메인 효과 확인`, '지금 발동할 수 있는 효과라 메뉴에서 비용과 조건을 확인할 수 있어요.',one(active.uid));
  return rec('턴 종료', L.attachDon ? '지금 이길 만한 공격이 없다면 두웅!!을 남겨 상대 턴의 카운터 비용으로 쓸 수 있어요.' : '현재 추천할 추가 행동이 없어 상대에게 차례를 넘겨요.', {facts:`남은 액티브 두웅!! ${P.donActive}장`,controls:['end']});
}
