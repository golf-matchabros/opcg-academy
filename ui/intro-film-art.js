// Each scene is a self-contained, inert figure. No timers: the film owns playback.
// Keep literal image paths so the offline packager can discover the full asset set.
const faces = {
  donBack:'<img class="ifa-donback" src="ui/art/don-back.webp" alt="두웅!! 뒷면" draggable="false">',
  luffy: '<img src="img/m/ST01-001.webp" alt="" draggable="false">',
  sanji: '<img src="img/m/ST01-004.webp" alt="" draggable="false">',
  vivi: '<img src="img/m/ST01-009.webp" alt="" draggable="false">',
  jet: '<img src="img/m/ST01-015.webp" alt="" draggable="false">',
  ship: '<img src="img/m/ST01-017.webp" alt="" draggable="false">',
  don: '<img src="ui/art/turn-don.png" alt="" draggable="false">',
  back: '<img src="ui/art/main-back.webp" alt="" draggable="false">',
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
  face: ['sanji','빨간 띠 · 카드 이름','상디','종류: 캐릭터',[35,80.8,30,9.4]],
  effect: ['sanji','상디 · 그림 아래','두웅!!×2','두 장 이상: 속공',[9.5,60.4,50,7.5]],
  cost:    ['sanji','상디 · 왼쪽 위','2','내는 비용(코스트)',[4.6,4.2,14.4,10.5]],
  power:   ['sanji','상디 · 오른쪽 위','4000','싸우는 힘(파워)',[64.7,4.3,20,6.8]],
  counter: ['vivi','비비 · 왼쪽 띠','+1000','카운터',[6.2,33,6.5,26.8]],
  life:    ['luffy','루피 · 오른쪽 아래','5','처음 놓는 라이프',[81,80.5,9.8,7.6]],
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
  'opening-life':()=>group('메인 덱 맨 위 카드를 한 장씩 오른쪽 라이프 더미에 엎어 쌓는다. 처음 옮긴 카드는 맨 아래다.',card('back',17,52,18,'ifa-stack')+arr(38,52)+Array.from({length:5},(_,n)=>move('back',56+n*4,55-n*3,16,-145,0,0,0,n*.55)).join('')+label(18,85,'메인 덱')+label(68,16,'앞면은 보지 않아')+label(68,85,'라이프 · 1번째가 맨 아래','ifa-gold')),
  'field-space':()=>group('리더 1장, 캐릭터 최대 5장, 스테이지 최대 1장은 서로 다른 자리다.',card('luffy',15,47,17)+label(15,80,'리더 1장')+Array.from({length:5},(_,i)=>slot(36+i*8,47,8)).join('')+card('sanji',36,47,8)+label(52,80,'캐릭터 최대 5장')+card('ship',86,47,16)+label(85,80,'스테이지 1장')),

  goal:()=>group('상대 라이프는 이미 0장이다. 내 공격으로 상대 리더에게 다시 대미지를 주면 내가 이긴다.',card('luffy',25,48,27,'ifa-hero')+at('ifa-zero',66,44,0,'<small>상대 라이프</small><strong>0<span>장</span></strong>')+label(66,78,'리더에게 대미지 → 내 승리','ifa-gold')),
  hand:()=>group('내 손패 다섯 장. 비비 두 장, 고무고무 JET 총, 사우전드 써니 호, 상디가 있다. 카드 앞면은 나만 보고 상대는 장수만 확인한다.',row(['vivi','jet','ship','sanji','vivi'],45,23,10.8)+label(50,88,'내 손패 5장 · 나만 보는 앞면')),
  types:()=>group('왼쪽부터 리더 루피, 캐릭터 상디, 이벤트 고무고무 JET 총, 스테이지 사우전드 써니 호, 비용이나 파워 보너스에 쓰는 두웅!! 카드다.', ['리더','캐릭터','이벤트','스테이지','두웅!!'].map((t,i)=>move(['luffy','sanji','jet','ship','don'][i],12+i*19,46,16.8,0,18,0,0,i*.16)+label(12+i*19,78,t,'ifa-type')).join('')),
  setup:()=>group('한 사람이 준비할 카드. 왼쪽에 공개한 리더 한 장, 가운데에 메인 덱 50장, 오른쪽에 별도의 두웅!! 덱 10장이 있다.',move('luffy',20,46,20,0,20,-8)+card('back',50,46,20,'ifa-stack')+card('donBack',80,46,20,'ifa-stack')+label(20,80,'리더 1장')+label(50,80,'메인 덱 50장')+label(80,80,'두웅!! 덱 10장')),
  don:()=>group('후공인 내 첫 턴. 내 두웅!! 덱에서 두 장을 가져와 코스트 에리어에 세로로 놓는다. 두 장 모두 액티브다.',card('donBack',19,47,19,'ifa-stack')+arr(41,48)+slot(64,47,16)+slot(82,47,16)+move('don',64,47,16,-281,0,0,0,.18)+move('don',82,47,16,-394,0,0,0,.65)+label(19,82,'두웅!! 덱')+label(73,82,'액티브 두웅!! 2장')),
  pay:()=>group('나는 내 두웅!! 두 장을 제자리에서 가로로 돌려 레스트한다. 이렇게 비용 2를 내고 손패의 상디를 내 캐릭터 자리에 세로로 놓는다.',move('don',24,35,16,0,0,0,90,1.7)+move('don',24,64,16,0,0,0,90,2.5)+arr(49,49)+slot(74,46,23)+move('sanji',74,46,23,35,45,-14,0,3.4)+label(70,10,'상디의 코스트 2','ifa-gold')+label(24,89,'두웅!! 2장 레스트')+label(74,89,'손패의 상디 등장','ifa-gold')),
  refresh:()=>group('다음 내 리프레시 단계. 내가 가로로 놓인 두웅!!을 세로로 돌려 레스트에서 액티브로 바꾼다.',card('don',22,47,18,'ifa-rest-outline')+arr(46,47)+move('don',73,46,22,0,0,90,0,.25)+label(22,83,'가로 · 레스트')+label(73,83,'세로 · 액티브','ifa-gold')),
  attach:()=>group('내가 코스트 에리어의 액티브 두웅!! 한 장을 내 리더 루피 밑에 붙인다. 내 턴에만 루피의 파워가 5000에서 6000으로 오른다.',slot(18,52,15)+move('don',57,53,22,-177,0,0,-12,.12)+card('luffy',65,44,24)+at('ifa-bonus',82,51,0,'+1000')+label(19,84,'코스트 에리어')+label(66,86,'내 턴 루피 5000 → 6000','ifa-gold')),
  turn:()=>group('내 턴의 다섯 단계는 리프레시, 드로우, 두웅!!, 메인, 엔드 순서다. 엔드 단계를 마치면 상대 턴이다.',`<div class="ifa-phases">${['리프레시','드로우','두웅!!','메인','엔드'].map((p,i)=>`<div class="ifa-phase" style="--i:${i}"><i>${['↻','↓','+','✦','→'][i]}</i><b>0${i+1}</b><span>${p}</span></div>`).join('')}</div>`),
  attack:()=>group('내가 왼쪽의 루피를 가로로 돌려 레스트하고 오른쪽의 상대 리더를 공격한다. 둘 다 파워 5000이다. 방어 후에도 같으면 공격한 내 루피가 이긴다.',slot(22,48,19)+move('luffy',32,47,21,-48,0,0,90,.25)+arr(54,47)+card('luffy',77,46,21)+label(26,83,'내 루피 · 5000')+label(77,83,'상대 리더 · 5000')),
  defend:()=>group('내가 방어하는 예. 내 손패의 비비를 트래시로 보내 카운터 1000을 더한다. 이번 전투에서 내 루피는 파워 6000으로 상대의 5000 공격을 막는다.',card('luffy',22,45,23)+at('ifa-bonus',33,46,0,'+1000')+slot(78,50,18)+move('vivi',78,50,18,-125,3,-15,0,.25)+label(22,83,'내 루피 · 6000','ifa-gold')+label(75,83,'비비: 손패 → 트래시')),
  damage:()=>group('내가 방어하지 않은 예. 내 리더가 대미지 1을 받는다. 나는 내 라이프 맨 위 한 장을 손패로 가져온다. 내 라이프는 한 장 줄고 내 손패는 한 장 늘어난다.',card('back',21,47,19,'ifa-stack')+arr(49,47)+card('back',72,46,19,'','--tilt:-13deg')+move('back',79,48,19,-305,-2,0,9,.25)+label(21,82,'내 라이프 −1장')+label(76,82,'내 손패 +1장','ifa-gold')),
  finish:()=>group('첫 실습에 쓰는 두웅!!, 내 리더 루피, 캐릭터 상디. 첫 행동은 두웅!! 두 장으로 비용을 내고 손패의 상디를 내는 것이다.',row(['don','luffy','sanji'],44,23,15)+label(50,86,'첫 실습 · 손패의 상디 내기','ifa-gold')),
};
const scanDescriptions = {
  face: '카드 아래 빨간 띠에 상디라는 이름이 있다. 이름 위의 영어 CHARACTER는 이 카드가 캐릭터라는 뜻이다.',
  cost: '상디 카드 왼쪽 위의 숫자 2는 코스트다. 내가 상디를 내려면 액티브 두웅!! 두 장을 가로로 돌려 비용을 낸다.',
  power: '상디 카드 오른쪽 위의 4000은 파워다. 상디가 공격할 때 공격받는 상대 카드의 파워와 비교한다.',
  effect: '상디 그림 아래의 두웅!! 곱하기 2는 속공 조건이다. 내가 상디에게 두웅!!을 두 장 이상 붙이면 내 첫 턴을 제외하고 상디를 낸 턴에도 상디로 공격할 수 있다.',
  counter: '비비 카드 왼쪽 띠의 카운터는 플러스 1000이다. 방어할 때 내가 비비를 손패에서 트래시로 보내면 이번 전투 동안 공격받는 내 루피의 파워를 1000 높일 수 있다.',
  life: '리더 루피 카드 오른쪽 아래의 숫자 5는 시작 라이프다. 나는 메인 덱 위에서 다섯 장을 가져와 라이프 자리에 뒷면이 보이게 놓는다.',
};
for(const k of Object.keys(scans)) scenes[k]=()=>group(scanDescriptions[k],scan(k));
export function introArt(kind){
 const valid=Object.hasOwn(scenes,kind)?kind:'face';const [desc,body]=scenes[valid]();
 return `<div class="ifa" role="img" aria-label="${desc}"><div class="ifa-mat ifa-${valid}" aria-hidden="true"><div class="ifa-plot">${body}</div></div></div>`;
}
