// Each scene is a self-contained, inert figure. No timers: the film owns playback.
// Keep literal image paths so the offline packager can discover the full asset set.
const faces = {
  luffy: '<img src="img/m/ST01-001.webp" alt="" draggable="false">',
  sanji: '<img src="img/m/ST01-004.webp" alt="" draggable="false">',
  vivi: '<img src="img/m/ST01-009.webp" alt="" draggable="false">',
  jet: '<img src="img/m/ST01-015.webp" alt="" draggable="false">',
  ship: '<img src="img/m/ST01-017.webp" alt="" draggable="false">',
  don: '<img src="ui/art/turn-don.png" alt="" draggable="false">',
  back: '<i class="ifa-back"><i>✦</i></i>',
};
const pos = (x,y,w) => `left:${x}%;top:${y}%;${w ? `width:${w}%;` : ''}`;
const at = (cls,x,y,w,html='',style='') => `<div class="ifa-at ${cls}" style="${pos(x,y,w)}${style}">${html}</div>`;
const card = (id,x,y,w,cls='',style='',extra='') => at(`ifa-card ${cls}`,x,y,w,faces[id]+extra,style);
const label = (x,y,text,cls='') => at(`ifa-label ${cls}`,x,y,0,text);
const slot = (x,y,w) => at('ifa-slot',x,y,w);
const readout = (x,y,top,num,sub) => at('ifa-readout',x,y,43,`<span>${top}</span><strong>${num}</strong><small>${sub}</small>`);
const move = (id,x,y,w,fx,fy,fr=0,tr=0,delay=0) => card(id,x,y,w,'ifa-move',`--fx:${fx}%;--fy:${fy}%;--fr:${fr}deg;--tr:${tr}deg;--delay:${delay}s`);
const arr = (x,y) => at('ifa-arrow',x,y,0,'→');
const row = (ids,y,width,spread) => ids.map((id,i)=>{const n=i-(ids.length-1)/2;return move(id,50+n*spread,y+Math.abs(n)*2.2,width,-n*38,14,-n*1.4,n*6,i*.11)}).join('');
function line(path){return `<svg class="ifa-lead" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="${path}" vector-effect="non-scaling-stroke"/></svg>`}
// Rectangles measured on the full, uncropped 600 × 833 Korean sample images.
// ST01-004 has NO counter. ST01-009 supplies the +1000 printed on its left edge.
const scans = {
  cost:    ['sanji','상디 · 왼쪽 위','2','코스트',[4.6,4.2,14.4,10.5]],
  power:   ['sanji','상디 · 오른쪽 위','4000','파워',[64.7,4.3,20,6.8]],
  counter: ['vivi','비비 · 왼쪽 띠','+1000','카운터',[6.2,33,6.5,26.8]],
  life:    ['luffy','루피 · 오른쪽 아래','5','시작 라이프',[81,80.5,9.8,7.6]],
};
function scan(kind){const [id,heading,num,sub,[left,top,w,h]]=scans[kind];
  // Mat ratio = 1.8, card width = 35%, so card height in mat space = 87.465%.
  const x=27.5-17.5+35*(left+w/2)/100, y=50-43.7325+87.465*(top+h/2)/100;
  // Route the left-side callouts around the card, not through its other numerals.
  const route=(kind==='counter')?`M ${x} ${y} H 7 V 95 H 53 V 54 H 59`:(kind==='cost')?`M ${x} ${y} V 4 H 51 L 59 43`:`M ${x} ${y} H 49 L 59 50`;
  return card(id,27.5,50,35,'ifa-scan','',`<i class="ifa-ring" style="left:${left}%;top:${top}%;width:${w}%;height:${h}%"></i>`)+line(route)+readout(76,50,heading,num,sub);
}
const group=(text,body)=>[text,body];
const scenes={
  goal:()=>group('라이프가 0장인 상대 리더에게 한 번 더 대미지를 주면 승리한다.',card('luffy',25,48,27,'ifa-hero')+at('ifa-zero',66,44,0,'<small>상대 라이프</small><strong>0<span>장</span></strong>')+label(66,78,'한 번 더 명중 → 승리','ifa-gold')),
  hand:()=>group('덱에서 뽑은 다섯 장이 부채꼴로 펼쳐진다. 패는 나만 본다.',row(['vivi','jet','ship','sanji','vivi'],45,23,10.8)+label(50,88,'내 패 · 나만 보는 카드')),
  types:()=>group('리더, 캐릭터, 이벤트, 스테이지, 두웅!! 카드의 실물 예시.', ['리더','캐릭터','이벤트','스테이지','두웅!!'].map((t,i)=>move(['luffy','sanji','jet','ship','don'][i],12+i*19,46,16.8,0,18,0,0,i*.16)+label(12+i*19,78,t,'ifa-type')).join('')),
  setup:()=>group('리더 1장, 메인 덱 50장, 두웅!! 덱 10장을 준비한다.',move('luffy',20,46,20,0,20,-8)+card('back',50,46,20,'ifa-stack')+card('don',80,46,20,'ifa-stack')+label(20,80,'리더 1장')+label(50,80,'메인 덱 50장')+label(80,80,'두웅!! 10장')),
  don:()=>group('두웅!! 덱에서 코스트 구역으로 두 장이 세로로 이동한다. 선공 첫 턴은 한 장만 받는다.',card('don',19,47,19,'ifa-stack')+arr(41,48)+slot(64,47,16)+slot(82,47,16)+move('don',64,47,16,-281,0,0,0,.18)+move('don',82,47,16,-394,0,0,0,.65)+label(19,82,'두웅!! 덱')+label(73,82,'코스트 구역 · 2장')),
  pay:()=>group('두웅!! 두 장을 90도 눕혀 코스트를 지불한 뒤, 패의 상디를 필드에 놓는다.',move('don',24,35,16,0,0,0,90,1.7)+move('don',24,64,16,0,0,0,90,2.5)+arr(49,49)+slot(74,46,23)+move('sanji',74,46,23,35,45,-14,0,3.4)+label(70,10,'상디 왼쪽 위 ② = 코스트 2','ifa-gold')+label(24,89,'2장 눕히기')+label(74,89,'상디 등장','ifa-gold')),
  refresh:()=>group('내 리프레시 때 눕혀 둔 두웅!!을 다시 세워 쓸 수 있게 한다.',card('don',22,47,18,'ifa-rest-outline')+arr(46,47)+move('don',73,46,22,0,0,90,0,.25)+label(22,83,'레스트 · 가로')+label(73,83,'액티브 · 세로','ifa-gold')),
  attach:()=>group('액티브 두웅!! 한 장을 루피 밑에 붙이면 내 턴에 파워가 5000에서 6000이 된다.',slot(18,52,15)+move('don',57,53,22,-177,0,0,-12,.12)+card('luffy',65,44,24)+at('ifa-bonus',82,51,0,'+1000')+label(19,84,'코스트 구역')+label(66,86,'내 턴 5000 → 6000','ifa-gold')),
  turn:()=>group('리프레시, 드로우, 두웅!!, 메인, 엔드 순서로 턴이 진행된다.',`<div class="ifa-phases">${['리프레시','드로우','두웅!!','메인','엔드'].map((p,i)=>`<div class="ifa-phase" style="--i:${i}"><i>${['↻','↓','+','✦','→'][i]}</i><b>0${i+1}</b><span>${p}</span></div>`).join('')}</div>`),
  attack:()=>group('루피가 레스트하면서 상대 리더를 어택한다. 같은 파워면 공격 쪽이 이긴다.',slot(22,48,19)+move('luffy',32,47,21,-48,0,0,90,.25)+arr(54,47)+card('luffy',77,46,21)+label(26,83,'어택 · 5000')+label(77,83,'상대 리더 · 5000')),
  defend:()=>group('패의 비비를 트래시로 보내 카운터 +1000. 방어 리더가 이번 배틀에 6000이 된다.',card('luffy',22,45,23)+at('ifa-bonus',33,46,0,'+1000')+slot(78,50,18)+move('vivi',78,50,18,-125,3,-15,0,.25)+label(22,83,'방어 파워 6000','ifa-gold')+label(75,83,'패 → 트래시')),
  damage:()=>group('리더가 1대미지를 받으면 라이프 맨 위 카드 한 장이 맞은 사람의 패로 이동한다.',card('back',21,47,19,'ifa-stack')+arr(49,47)+card('back',72,46,19,'','--tilt:-13deg')+move('back',79,48,19,-305,-2,0,9,.25)+label(21,82,'라이프 −1')+label(76,82,'맞은 사람의 패 +1','ifa-gold')),
  finish:()=>group('코스트를 내고 카드를 놓고 어택한다. 이제 첫 판을 시작할 준비가 됐다.',row(['don','luffy','sanji'],44,23,15)+label(50,86,'첫 대전 준비 완료','ifa-gold')),
};
for(const [k,[,heading,num,sub]] of Object.entries(scans)) scenes[k]=()=>group(`${heading}에 적힌 ${sub} 수치는 ${num}.`,scan(k));
export function introArt(kind){
 const valid=Object.hasOwn(scenes,kind)?kind:'goal';const [desc,body]=scenes[valid]();
 return `<div class="ifa" role="img" aria-label="${desc}"><div class="ifa-mat ifa-${valid}" aria-hidden="true"><div class="ifa-plot">${body}</div></div></div>`;
}
