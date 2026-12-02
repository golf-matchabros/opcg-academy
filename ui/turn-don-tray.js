// DON identities aren't engine objects: use a stable visual slot for each cost-area card.
// Only positions whose orientation actually changed rotate. Never mutate game state.
export function turnDonTray(P, player, isMe, attached, prev) {
  const a=P.donActive,r=P.donRested,n=a+r;
  const label=`${isMe?'내':'상대'} 두웅!!: 세로 ${a}장, 가로 ${r}장, 붙임 ${attached}장, 남은 덱 ${P.donDeck}장`;
  const pieces=Array.from({length:n},(_,i)=>{
    const rest=i<a?0:1, old=prev?.children[i]?.dataset.rest;
    return `<span class="felt-slot" data-rest="${rest}"${old!=null && Number(old)!==rest?' data-pivot':''}><img src="ui/art/turn-don.png" draggable="false" alt=""></span>`;
  }).join('');
  return `<section class="don turn-don felt-don" data-pile="don${player}" role="img" aria-label="${label}" title="${label}" style="--slots:${Math.max(1,n)}">${pieces}</section>`;
}
