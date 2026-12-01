import {legalMain} from '../engine/core.js?v=202612020200';
// Called only between fully finished Board.update calls, not in a game render.
export function tutorOnlyEnd(b,G,db){
 if(!(b.o.tableTutor||b.o.autoEndWhenEmpty)||b.o.mode!=='practice'||b.destroyed||b.busy||b.sending||b.sel||b.menu||b.reader?.wait||G.winner!==null||G.active!==b.me||G.phase!=='main'||G.pending||G.battle||G.queue.length)return false;
 const m=legalMain(G,db,b.me);return !m.attachDon&&!m.play.length&&!m.activate.length&&!m.attack.length;
}
export function wireOnlyEnd(board,match,db){
 const update=board.update.bind(board),stop=match.stop.bind(match);let timer,version=0;
 board.update=async(...args)=>{const v=++version;clearTimeout(timer);await update(...args);
  if(match.stopped||v!==version||board.destroyed||!board.G)return;
  const mayEnd=()=>!match.stopped&&!match.hold&&version===v&&tutorOnlyEnd(board,board.G,db);
  timer=setTimeout(async()=>{if(!mayEnd())return;const ctrl=board.el.querySelector('.ctrl');if(ctrl){const note=document.createElement('span');note.textContent='남은 행동이 없어. 이 턴은 자동으로 마칠게.';ctrl.prepend(note);}timer=setTimeout(async()=>{if(mayEnd())await board.send({type:'endTurn'});},1000);},80);
 };match.stop=()=>{version++;clearTimeout(timer);stop();};
}
