// Pure view. The regular board still owns all costs, phase changes and card moves.
export function turnDonTray(P, player, isMe, attached) {
  const who=isMe?'내':'상대';
  const group=(kind,label,n)=>`<div class="td-group ${kind}"><div class="td-cap">${label} <b>${n}장</b></div><div class="td-stack" aria-hidden="true" style="--n:${Math.max(1,n)}">${n ? '<span><img src="ui/art/turn-don.png" alt="" draggable="false"></span>'.repeat(n) : '<small>없음</small>'}</div></div>`;
  return `<section class="don turn-don" data-pile="don${player}" aria-label="${who} 두웅!!: 사용 가능 ${P.donActive}장, 사용함 ${P.donRested}장, 붙임 ${attached}장, 덱 ${P.donDeck}장"><header><strong>${who} 두웅!!</strong><small>${attached ? `붙임 ${attached}장 · `:''}남은 덱 ${P.donDeck}장</small></header><div class="td-mat">${group('td-up','사용 가능',P.donActive)}${group('td-down','사용함',P.donRested)}</div></section>`;
}
