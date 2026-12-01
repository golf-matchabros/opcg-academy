// Source-number-specific corrections. Do not label the whole card verified.
export function patchActivation(base,x){
  if(base==='OP05-053') x.abilities=x.abilities.map(a=>a.src?.includes('드로우 페이즈 이외에')?{...a,timing:'onDrawOutsideDrawPhase',steps:[{do:'power',amount:2000,duration:'turn',target:{thisCard:true}}]}:a);
  if(base==='OP05-098') x.abilities=x.abilities.map(a=>a.timing==='onEvent'&&a.eventWhen==='자신의 라이프가 0장이 되었을 때'?{...a,timing:'onOwnLifeEmpty'}:a);
  if(base==='OP13-076') x.abilities=x.abilities.map(a=>a.timing==='main'?{...a,condition:null,steps:a.steps.map(s=>({...s,condition:{hasAttachedDon:true}}))}:a);
  if(base==='OP15-118') x.abilities=x.abilities.map(a=>a.timing==='onPlay'?{...a,steps:[{do:'search',look:5,take:1,rest:'bottom'},{do:'discard',n:1}]}:a);
}
export const turnAllows=(a,active,p)=>!(a.during==='yourTurn'&&active!==p||a.during==='oppTurn'&&active===p);
