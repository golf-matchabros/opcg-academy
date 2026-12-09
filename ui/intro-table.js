// Inert scene figures. The film player owns navigation, quiz responses and pause.
export const tableScenes = [
  {kind:'table-map', chapter:'게임 준비와 첫 턴', title:'마주 앉은 두 사람의 라이프를 찾아봐',
   caption:'아래가 내 자리, 위가 상대 자리야. 내 라이프 다섯 장은 왼쪽에 있어. 상대도 자기 왼쪽에 라이프를 놓아서 내 눈에는 오른쪽에 보여.',
   link:'두 리더 루피는 앞면이라 누구나 볼 수 있어. 라이프는 양쪽 모두 뒷면이야. 손패는 서로 다섯 장씩 들고 있지만, 상대 손패는 장수만 알 수 있어.', ms:26000},
  {kind:'table-pay', chapter:'두웅!! 써 보기', title:'두웅!! 두 장을 눕혀 손패의 상디를 내',
   caption:'후공인 내 첫 턴이야. 한 장을 뽑아서 손패는 여섯 장이야. 손패의 상디를 내려면 비용 2를 내야 해.',
   link:'먼저 손패의 상디를 상대에게 보여 줘. 두웅!! 두 장을 제자리에서 가로로 눕혀 비용을 내고, 상디를 캐릭터 칸에 세로로 놓아. 손패는 다섯 장이 되고, 이번 턴에 쓸 두웅!!은 남지 않아. 내 첫 턴이라 공격은 못 해.', ms:28000},
  {kind:'table-scan', chapter:'공격과 방어', title:'내 리더 루피로 누구를 공격할 수 있을까?',
   caption:'내 리더 루피가 공격할 차례야. 상대 리더 루피는 세로로 서 있는 액티브 상태여도 공격할 수 있어. 상대 캐릭터 중에서는 가로로 누운 레스트 상태의 카루를 공격할 수 있어. 세로로 서 있는 상디는 공격할 수 없어.',
   link:'공격을 선언할 때는 내 루피를 가로로 눕히고, 상대 루피와 카루 중 한 장을 공격 대상으로 골라. 상대 손패는 다섯 장이지만 어떤 카운터가 있는지는 알 수 없어.', ms:30000},
  {kind:'table-defend', chapter:'공격과 방어', title:'상대 루피가 내 리더 루피를 공격했어',
   caption:'상대가 위쪽의 리더 루피를 가로로 눕혀 내 리더 루피를 공격했어. 둘 다 파워 5000이고 내게는 블로커가 없어. 그대로 두면 동점이라 공격이 통해.',
   link:'아래쪽 내 손패에서 비비를 찾아봐. 비비를 버려 카운터를 쓰거나, 비비를 남기고 피해를 받아 라이프 한 장을 손에 넣을 수 있어.', ms:32000,
   quiz:{question:'이번에는 라이프 한 장을 지키고 싶어. 무엇을 할까?',options:['비비를 버려 카운터 +1000 쓰기','비비를 남기고 피해 받기'],correct:0,why:'비비를 버리면 내 루피는 이번 싸움만 6000이라 5000 공격을 막아. 비용은 들지 않아. 비비를 남기면 동점이라 피해를 받고 라이프 한 장을 손으로 가져와.'}},
  {kind:'table-test', chapter:'혼자 판 읽기', title:'프랑키의 공격을 손패 한 장으로 막을 수 있을까?',
   caption:'이번 판에서는 상대가 지난 턴부터 있던 캐릭터 프랑키를 가로로 눕혀 내 리더 루피를 공격했어. 양쪽 카드에 붙은 두웅!!은 없고 내게는 블로커가 없어.',
   link:'위쪽 프랑키의 파워와 아래쪽 루피의 파워를 비교해 봐. 내 손패의 비비나 브룩을 버려 그 카드의 카운터만큼 루피의 파워를 올릴 수 있어. 동점이면 공격이 통해.', ms:32000,
   quiz:{question:'손에서 딱 한 장만 버려 이 공격을 막으려면?',options:['비비의 카운터 +1000','브룩의 카운터 +2000'],correct:1,why:'프랑키의 공격은 6000이야. 비비를 쓰면 5000 + 1000 = 6000으로 동점이라 공격이 통해. 브룩을 버리면 7000으로 더 높아서 라이프를 지켜.'}}
];

// Literal paths are intentional: the offline exporter inventories local assets.
const cards = {
  luffy:['루피','img/m/ST01-001.webp',5000], karoo:['카루','img/m/ST01-003.webp',3000],
  sanji:['상디','img/m/ST01-004.webp',4000], vivi:['비비','img/m/ST01-009.webp',4000],
  franky:['프랑키','img/m/ST01-010.webp',6000], brook:['브룩','img/m/ST01-011.webp',3000],
  jet:['JET 총','img/m/ST01-015.webp'], ship:['써니 호','img/m/ST01-017.webp']
};
const draw5=['vivi','jet','ship','karoo','sanji'];
const laterHand=['vivi','jet','ship','karoo','brook','sanji'];
// Public opponent hands are counts, never arrays of concealed identities.
const side=(hand,ready=0,rest=0,crew=[],other={})=>({hand,ready,rest,crew,life:5,trash:[],...other});
const laterMe=side(laterHand,4,2,[['sanji'],['vivi']]);
const positions={
 'table-map':{stamp:'준비 완료',line:'위는 상대 자리, 아래는 내 자리',me:side(draw5),opp:side(5),ledger:'내 패는 앞면 · 상대 패와 양쪽 라이프는 뒷면'},
 'table-pay':{stamp:'내 턴',line:'후공 첫 턴에 상디 내기',me:side(['vivi','jet','ship','karoo','brook','sanji'],0,2,[['sanji']]),opp:side(5,1),ledger:'비용 2 지불 · 내 패 6 → 5장 · 쓸 두웅!! 2 → 0장'},
 'table-scan':{stamp:'내 턴',line:'내 루피가 공격할 대상 고르기',me:laterMe,opp:side(5,3,2,[['karoo',true],['sanji']]),ledger:'내 루피의 공격 대상은 상대 리더 루피 또는 카루야. 둘 중 한 장만 골라.'},
 'table-defend':{stamp:'상대 턴',line:'상대 루피가 내 루피를 공격',me:laterMe,opp:side(6,7,0,[['karoo'],['sanji']],{leaderRest:true}),ledger:'내 손패의 비비를 버리면 이번 배틀 동안 내 루피의 파워가 1000 올라가.'},
 'table-test':{stamp:'상대 턴',line:'상대 프랑키가 내 루피를 공격',me:side(['vivi','brook'],2,4,[['sanji']],{life:4,trash:['karoo','vivi','brook','karoo','vivi','karoo']}),opp:side(6,7,0,[['franky',true]],{trash:['karoo']}),ledger:'내 손패의 카운터: 비비 +1000, 브룩 +2000'}
};
const pic=(id,cls='')=>`<img class="it-face ${cls}" src="${cards[id][1]}" alt="${cards[id][0]}" draggable="false">`;
const back=()=>'<i class="it-back it-printback" style="background-image:url(ui/art/main-back.webp)" aria-hidden="true"></i>';
const don=()=>'<img class="it-doncard" src="ui/art/turn-don.png" alt="" draggable="false">';
const empty='<i class="it-empty" aria-label="비어 있음"></i>';
const zone=(area,label,contents,cls='')=>`<div class="it-zone it-${area} ${cls}"><b class="it-name">${label}</b><div class="it-pieces">${contents}</div></div>`;
const pile=(contents,cls='')=>`<i class="it-pile ${cls}">${contents}</i>`;
const times=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
// Direction and legal target are independent: an upright leader is still targetable.
function unit(id,rest=false,role=''){
 const [name,,power]=cards[id];
 const tags={attacker:'공격자',eligible:'대상 가능',excluded:'대상 불가',defender:'공격 대상'};
 return `<div class="it-unit" data-role="${role}"><i class="it-frame${rest?' is-rest':''}">${pic(id)}</i><div class="it-info"><b>${name}</b> <span class="it-power" aria-label="파워 ${power}">${power}</span>${role?`<small class="it-state">${rest?'레스트':'액티브'}</small><strong class="it-tag">${tags[role]}</strong>`:''}</div></div>`;
}
function cost(s,pay){
 const group=(n,rest)=>n?`<span class="it-money ${rest?'is-rest':''}">${times(n,()=>don())}</span>`:'';
 const label=`쓸 두웅!! <span class="it-count">${pay?'<span class="it-old">2</span><span class="it-new">0</span>':s.ready}장</span>`;
 return zone('cost',label,(pay?`<span class="it-spend">${don()}${don()}</span>`:group(s.ready,false)+group(s.rest,true))||empty);
}
function half(s,own,kind){
 const pay=own&&kind==='table-pay', scan=kind==='table-scan', defense=kind==='table-defend', test=kind==='table-test';
 const count=own?s.hand.length:s.hand, stock=10-s.ready-s.rest;
 const deck=50-count-s.life-s.trash.length-s.crew.length+(pay?1:0);
 const hands=own?s.hand.map((id,i)=>`<span class="it-handcard ${pay&&i===count-1?'it-source':''}">${pic(id)}<small>${cards[id][0]}</small></span>`).join(''):times(count,()=>back());
 const handCount=pay?'<span class="it-old">6</span><span class="it-new">5</span>':count;
 const hand=`<div class="it-hand"><b>${own?'내 손패':'상대 손패'} <strong>${handCount}장</strong>${own?'':'<small>카드 내용 비공개</small>'}</b><div class="it-fan">${hands}</div></div>`;
 const leaderRole=scan?(own?'attacker':'eligible'):defense?(own?'defender':'attacker'):test&&own?'defender':'';
 const crew=s.crew.map(([id,rest])=>unit(id,rest,scan&&!own?(rest?'eligible':'excluded'):test&&!own?'attacker':'')).join('');
 const qty=(name,n)=>`${name} <span class="it-count">${n}장</span>`;
 const field=[zone('life',qty('라이프',s.life),pile(back(),'it-lifepile')),zone('deck',qty('메인 덱',deck),pile(back())),zone('stock',qty('두웅!! 덱',stock),stock?pile('<i class="it-back it-don-back it-printback" style="background-image:url(ui/art/don-back.webp)" aria-label="엎어 둔 두웅!! 덱"></i>'):empty),zone('leader',own?'내 리더':'상대 리더',unit('luffy',s.leaderRest,leaderRole)),zone('stage','스테이지',empty),zone('trash',qty('트래시',s.trash.length),s.trash.length?pile(pic(s.trash.at(-1))):empty),zone('crew',own?'내 캐릭터':'상대 캐릭터',pay?'<span class="it-arrived it-new">상디 · 4000</span>':crew||empty),cost(s,pay)].join('');
 const moving=pay?`<div class="it-flight" aria-hidden="true">${pic('sanji')}</div>`:'';
 return `<div class="it-half ${own?'it-own':'it-opp'}" role="group" aria-label="${own?'내 자리':'상대 자리'}">${hand}${field}${moving}</div>`;
}
export function tableArt(kind){
 if(!Object.hasOwn(positions,kind))return '';
 const p=positions[kind];
 return `<figure class="it-board ${kind}" aria-label="두 사람이 마주 앉은 테이블"><div class="it-mat">${half(p.opp,false,kind)}<div class="it-mid"><strong>${p.stamp}</strong><span>${p.line}</span></div>${half(p.me,true,kind)}</div><figcaption class="it-ledger">${p.ledger}</figcaption></figure>`;
}
