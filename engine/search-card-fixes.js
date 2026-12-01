// Eight on-play searches. Other abilities (notably Lilith's conditional Life
// trigger) are not replaced. Exact printed traits differ from “contains”.
const specs = {
  'OP03-112': [4, { notName: '샬롯 푸딩', anyOf: [{ traitExact: '빅 맘 해적단' }, { name: '상디' }] }],
  'OP06-003': [3, { type: 'character', powerMax: 5000, traitExact: '혁명군' }, 'play'],
  'OP07-111': [5, { notName: '릴리스', traitExact: '에그 헤드' }],
  'OP08-015': [4, { notName: 'Dr. 쿠레하', anyOf: [{ traitExact: '드럼 왕국' }, { name: '토니토니 쵸파' }] }],
  // The stage's catalog name is written without the space in South Bird's text.
  'OP08-100': [7, { type: 'stage', name: ['어퍼 야드', '어퍼야드'] }, 'play'],
  'OP09-056': [4, { notName: ['Mr.3(갤디노)', 'Mr.3 (갤디노)'], anyOf: [{ traitExact: '크로스 길드' }, { traitContains: '바로크 워크스' }] }],
  'OP12-006': [5, { anyOf: [{ name: '몽키 D. 루피' }, { type: 'event', color: 'red' }] }],
  'OP12-071': [4, { anyOf: [{ name: '상디' }, { type: 'event' }] }],
};
export function patchSearchCards(base, x) {
  const spec = specs[base]; if (!spec) return;
  const [look, filter, dest = 'hand'] = spec;
  x.abilities = x.abilities.map(ab => ab.timing !== 'onPlay' ? ab : { ...ab,
    steps: [{ do: 'search', look, take: 1, filter, dest, rest: 'bottom', ...(dest === 'play' && { playSearched: true }) }] });
  x.coverage = 1; x.unparsed = [];
}

// Opt-in for these two deck-to-field searches only. Existing search owns the
// looked list, choice validation and remainder order. Queue the new on-play
// normally, so the current effect can finish ordering before it resolves.
export function playSearchedCard(G, db, item, uid, H) {
  const p = item.ctx.p, P = G.players[p], c = H.def(G, db, uid);
  if (c.type === 'stage') {
    if (P.stage) H.moveCard(G, db, P.stage, 'trash');
    H.moveCard(G, db, uid, 'stage');
    for (const ab of H.effectsOf(db, c.no).abilities.filter(ab => ab.timing === 'onPlay').reverse()) H.fireAbility(G, db, uid, ab, p);
  } else {
    if (P.chars.length >= H.MAX_CHARS) {
      let victim;
      if (G.ai[p]) victim = H.weakestChar(G, db, p);
      else if (item.searchTake) victim = item.sel[0];
      else {
        item.searchTake = [uid]; G.queue.unshift(item);
        G.pending = { type: 'target', p, src: item.ctx.src, options: [...P.chars], min: 1, max: 1,
          text: '등장 공간을 만들기 위해 트래시에 놓을 내 캐릭터를 고르세요' };
        return 'wait';
      }
      H.moveCard(G, db, victim, 'trash');
    }
    H.moveCard(G, db, uid, 'chars'); H.onCharEnter(G, db, uid, p);
  }
}
