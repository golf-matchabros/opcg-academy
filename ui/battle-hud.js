// Lift secondary controls into the top layer, keeping their original DOM and event handlers.
// Reader, live history, card size and match settings continue updating while the sheet is open.
const sel='.play-wrap .panel > :is(.effect-archive,.board-settings,.match-log) > summary';
let active=null;
function closeSheet(){if(active?.open)active.close();}
document.addEventListener('click',event=>{
 const summary=event.target.closest?.(sel);if(!summary||summary.parentElement.classList.contains('bv-reader'))return;event.preventDefault();if(active?.open)return;
 const host=summary.parentElement,title=summary.textContent,dialog=document.createElement('dialog'),heading=document.createElement('h2'),cap=document.createElement('small'),head=document.createElement('header'),close=document.createElement('button'),sheet=document.createElement('div');
 dialog.className='hud-dialog';dialog.setAttribute('aria-label',title);cap.textContent='BATTLE JOURNAL';heading.textContent=title;close.type='button';close.textContent='닫기';close.onclick=()=>dialog.close();const name=document.createElement('div');name.append(cap,heading);head.append(name,close);sheet.className='hud-sheet';sheet.append(...Array.from(host.children).filter(n=>n!==summary));dialog.append(head,sheet);document.body.append(dialog);active=dialog;
 dialog.addEventListener('close',()=>{host.append(...sheet.children);dialog.remove();active=null;if(summary.isConnected)summary.focus({preventScroll:true});},{once:true});dialog.addEventListener('click',e=>{if(e.target===dialog){const b=dialog.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)dialog.close();}});dialog.showModal();
},true);
window.addEventListener('hashchange',closeSheet);
