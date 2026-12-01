// Send only public card movement details to the other seat. No deck-order traces.
const publicZone=z=>['chars','stage','leader','trash'].includes(z);
export function peerEvents(events,p){return (events||[]).map(e=>{
 if(e.t==='look'&&e.p!==p)return {t:'look',p:e.p};
 if(e.t==='draw'&&e.p!==p)return {t:'draw',p:e.p};
 if(e.t==='move'&&!publicZone(e.from)&&!publicZone(e.to)&&(e.owner!==p||e.to==='deck'||e.to==='life'))return {t:'move',from:e.from,to:e.to,owner:e.owner};
 return e;
});}
