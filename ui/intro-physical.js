// Starter Deck 01, Korean base printings. Standard card backs sourced separately from the official manual.
export const physicalScenes=[{
 kind:'physical-backs',chapter:'카드 한 장 읽기',title:'루피와 상디 카드를 뒤집어 볼까?',
 caption:'이번 게임의 리더는 루피야. 루피 카드의 뒷면은 빨간색이야. 상디는 루피와 함께 싸울 캐릭터야. 상디 카드의 뒷면은 파란색이야.',
 link:'게임을 준비할 때는 루피를 따로 꺼내서 얼굴이 보이게 놓아. 상디는 다른 파란 뒷면 카드들과 함께 섞어. 이렇게 섞어 놓은 카드 더미가 ‘메인 덱’이야.',
 notes:'여기서는 보호 커버를 씌우지 않은 기본판 카드를 보고 있어. 상디는 뒷면이 파랗지만 게임에서는 빨강 카드야. 게임에서 쓰는 색은 카드 앞면 왼쪽 아래의 색 표시로 확인해.',ms:23500
}];
const examples=[['몽키 D. 루피','리더','img/m/ST01-001.webp','ui/art/leader-back.webp','빨간색'],['상디','캐릭터','img/m/ST01-004.webp','ui/art/main-back.webp','파란색']];
function pair([name,role,front,back,color]){return `<section class="lp-example"><header><small>${role} 카드</small><h3>${name}</h3></header><div class="lp-pair"><div><img src="${front}" alt="${name} 카드 앞면"><b>앞면</b></div><span class="lp-arrow" aria-hidden="true">→</span><div><span class="lp-turn"><img class="lp-reverse" src="${back}" alt="${name} 카드의 ${color} 뒷면"><img class="lp-overlay" src="${front}" alt="" aria-hidden="true"></span><b>뒷면 · ${color}</b></div></div></section>`;}
export function physicalArt(kind){return kind==='physical-backs'?`<div class="lp-compare" aria-label="기본판 리더 카드와 캐릭터 카드의 실제 앞뒷면">${examples.map(pair).join('')}</div>`:'';}
