// "쉽게 풀어보기" 자세히 보기: 효과 DSL(원본 ability)을 보고 "그래서 내게 무슨 일이 생기는지"까지 풀어 쓴다.
// 카드마다 사람이 쓰는 대신 규칙 기반으로 생성해서 모든 카드에 같은 품질로 적용된다.
import { targetText, filterText, condText, actionText, josa } from '../engine/explain.js?v=202612020300';
import { easyKo } from './easy.js?v=202612020300';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const DUR = { battle: '이번 배틀(싸움 1번) 동안만', turn: '이번 턴이 끝날 때까지', untilOppTurnEnd: '다음 상대 턴이 끝날 때까지', untilYourNextTurn: '다음 내 턴이 시작될 때까지' };
const ko = t => String(t || '').replace(/자신의 /g, '내 ').replace(/상대의 /g, '상대 ').replace(/한다\.?$/, '해요').replace(/더할 수 있다/g, '더해도 돼요').replace(/(\d+)장까지/g, '최대 $1장');

// ───────── 용어 사전 (글에 나올 때만 아래에 붙여서 보여줌) ─────────
const TERMS = [
  ['블로커', /블로커/, '내 캐릭터가 갖는 방패 능력이에요. 상대가 내 리더(또는 캐릭터)를 어택하면, 세워져 있는(액티브) 블로커 캐릭터를 눕혀서(레스트) 그 어택을 대신 맞을 수 있어요. 그 캐릭터의 파워가 낮으면 KO 될 수 있지만, 라이프는 지켜져요.'],
  ['트리거', /트리거/, '상대 공격으로 내 라이프 카드가 뒤집혔을 때, 그 카드에 【트리거】가 적혀 있으면 패로 가져오는 대신 그 효과를 바로 쓸 수 있어요. 쓰면 그 카드는 트래시로 가요.'],
  ['라이프', /라이프/, '내 체력을 카드로 쌓아 둔 더미예요(보통 5장, 리더마다 달라요). 상대 어택이 리더에게 성공하면 맨 위 1장이 패로 가요. 라이프가 0장일 때 한 번 더 맞으면 져요. 그래서 라이프가 줄수록 위험해져요.'],
  ['레스트', /레스트|눕/, '카드를 옆으로 눕힌 상태예요. 눕혀진 캐릭터는 어택도 블록도 못 해요. 내 다음 턴 시작(리프레시)에 자동으로 다시 세워져요.'],
  ['액티브', /액티브|세워/, '카드가 세로로 서 있는 상태예요. 이 상태여야 어택하거나 블로커로 막을 수 있어요.'],
  ['두웅!!', /두웅!!/, '카드를 내는 비용(코스트)이자 파워 보너스예요. 세워진 두웅!!을 눕혀서(레스트) 비용으로 내거나, 내 리더·캐릭터에게 붙여서(1장당 내 턴에 파워 +1000) 쓸 수 있어요. 한 장으로 두 가지를 동시에 할 수는 없어요.'],
  ['카운터', /카운터/, '상대가 어택했을 때, 내 패의 카드를 버려서 막는 쪽의 파워를 올리는 방어 수단이에요. 카드에 적힌 +1000, +2000 같은 숫자가 올라가는 크기예요.'],
  ['KO', /KO/, '캐릭터가 싸움이나 효과로 쓰러져 트래시(버린 카드 더미)로 가는 거예요. 필드에서 사라져서 더는 어택·블록을 못 해요.'],
  ['트래시', /트래시/, '버린 카드와 쓰러진 캐릭터가 쌓이는 곳이에요. 몇몇 카드 효과는 여기서 카드를 다시 꺼내 써요.'],
  ['코스트', /코스트/, '카드를 낼 때 눕혀야 하는 두웅!!의 장수예요. 카드 왼쪽 위 숫자예요.'],
  ['파워', /파워/, '싸울 때의 힘이에요. 어택한 쪽의 파워가 막는 쪽의 파워 이상이면 어택이 성공해요.'],
  ['원래 파워', /원래 파워/, '효과나 두웅!!으로 올라가기 전에 카드에 인쇄된 파워예요. "원래 파워 6000 이상"은 두웅!!을 붙여 올린 것이 아니라 인쇄된 숫자가 6000 이상이라는 뜻이에요.'],
  ['속공', /속공/, '카드를 낸 그 턴에도 바로 어택할 수 있는 능력이에요. 보통은 낸 턴에는 어택할 수 없어요.'],
  ['더블 어택', /더블 어택/, '이 카드의 어택이 리더에게 성공하면 라이프를 1장이 아니라 2장 깎아요.'],
  ['배니시', /배니시/, '이 카드의 어택으로 라이프가 깎이면, 그 카드는 패로 가지 않고 바로 트래시로 가요. 트리거도 쓸 수 없어요.'],
  ['스테이지', /스테이지/, '캐릭터와 별개로 필드에 놓는 카드 종류예요. 어택하거나 어택받지 않고, 놓아 두면 효과만 적용돼요.'],
  ['특징', /《[^》]+》|특징/, '카드 이름 밑에 적힌 《 》 안의 분류예요(예: 《하늘섬》, 《밀짚모자 일당》). 효과가 "이 특징을 가진 카드"만 대상으로 할 때 써요.'],
  ['필드를 벗어난다', /필드를 벗어|떠날|벗어날/, '캐릭터가 필드에서 사라지는 모든 경우예요. KO(트래시로 감), 패로 되돌림, 덱으로 보내짐 등이 모두 포함돼요.'],
  ['대체 효과', null, '"어떤 일이 일어나려 할 때, 그 일 대신 이걸 할 수 있다"는 형태의 효과예요. 쓰면 원래 일어날 일은 일어나지 않고, 안 쓰면 원래 일이 그대로 일어나요.'],
  ['패', /패에|패로|손패|\b패\b/, '내 손에 든 카드예요. 여기 있는 카드를 코스트를 내고 필드에 내거나 카운터로 써요.'],
  ['덱', /덱 맨|덱에서|덱의|덱을|덱으로/, '뽑는 카드 더미예요. 덱이 0장일 때 카드를 뽑아야 하면 져요.'],
];
const TERM_MAP = new Map(TERMS.map(([k, re, v]) => [k, { re, v }]));

// ───────── 발동 시점 ─────────
const WHEN = {
  onPlay: ['이 카드를 패에서 코스트를 내고 필드에 낸 바로 그 순간, 자동으로 한 번 발동해요.', false],
  activateMain: ['내 턴의 메인 페이즈에, 내가 이 카드를 눌러서 직접 쓰는 효과예요. 안 쓰면 아무 일도 일어나지 않아요.', false],
  main: ['이벤트 카드를 내 메인 페이즈에 패에서 내면서 발동해요. 쓴 카드는 트래시로 가요.', false],
  counter: ['상대가 어택했을 때, 내 카운터 스텝에 패에서 이 카드를 쓰면 발동해요. 내 턴에는 쓸 수 없어요.', false],
  trigger: ['상대 어택으로 내 라이프에서 이 카드가 뒤집혔을 때만 쓸 수 있어요. 쓰면 패로 오는 대신 이 효과가 발동하고, 안 쓰면 그냥 패로 와요.', false],
  whenAttacking: ['이 카드로 어택을 선언한 순간(배틀이 시작되기 전)에 발동해요.', false],
  onKO: ['이 카드가 KO 되어 트래시로 갈 때 발동해요.', false],
  onBlock: ['이 카드가 블로커로 상대 어택을 막았을 때 발동해요.', false],
  endOfYourTurn: ['내 턴이 끝나는 순간에 발동해요.', false],
  endOfOppTurn: ['상대 턴이 끝나는 순간에 발동해요.', false],
  onOppAttack: ['상대가 어택을 선언했을 때 발동해요.', false],
  static: ['발동 버튼이 없어요. 조건이 맞는 동안 계속 적용되는 효과예요.', false],
  onRested: ['이 캐릭터가 눕혀졌을 때 발동해요.', false],
  onKOByOppEffect: ['이 캐릭터가 상대 효과 때문에 KO 되었을 때 발동해요.', false],
  onDonReturned: ['내 필드의 두웅!!이 두웅!! 덱으로 돌아갔을 때 발동해요.', false],
  onEventCardUsed: ['이벤트 카드가 사용되었을 때 발동해요.', false],
  onDamageDealt: ['상대 리더에게 대미지(라이프 깎기)를 줬을 때 발동해요.', false],
  onCharKO: ['캐릭터가 KO 되었을 때 발동해요.', false],
  onBattleKO: ['이 캐릭터가 배틀에서 상대 캐릭터를 KO 시켰을 때 발동해요.', false],
  onCharPlayed: ['캐릭터가 필드에 나왔을 때 발동해요.', false],
  onBlockerUsed: ['상대가 블로커를 사용했을 때 발동해요.', false],
  onHandDiscardedByEffect: ['효과로 내 패가 버려졌을 때 발동해요.', false],
  onDonAttached: ['내 리더나 캐릭터에게 두웅!!이 붙었을 때 발동해요.', false],
  onLifeToHand: ['내 라이프가 패로 옮겨졌을 때 발동해요.', false],
};
const REPL_EV = { ko: 'KO 되려 할 때', koByOppEffect: '상대 효과로 KO 되려 할 때', koByEffect: '효과로 KO 되려 할 때', koInBattle: '배틀로 KO 되려 할 때', leaveByOppEffect: '상대 효과로 필드를 벗어나려 할 때(KO·패로 되돌림·덱으로 보냄 등)', leaveByEffect: '효과로 필드를 벗어나려 할 때', restByOppEffect: '상대 효과로 눕혀지려 할 때' };

// ───────── 단계별 풀이 ─────────
const n = x => (x == null ? '' : x);
function stepDetail(s) {
  const T = s.target ? targetText(s.target) : '';
  const dur = s.duration && DUR[s.duration] ? DUR[s.duration] + ' ' : '';
  const side = s.side === 'opp' ? 'opp' : 'self';
  switch (s.do) {
    case 'draw': return `덱 맨 위에서 ${s.n}장을 뽑아 패에 넣어요. 덱이 ${s.n}장 줄고 패가 ${s.n}장 늘어요.`;
    case 'discard': return side === 'opp' ? `상대가 자기 패에서 ${s.n}장을 골라 트래시에 버려요. 상대 패가 줄어 쓸 수 있는 카드가 줄어요.` : `내 패에서 ${s.upTo ? '최대 ' : ''}${s.n}장을 골라 트래시에 버려요. 버린 카드는 되돌릴 수 없으니 필요 없는 카드를 고르세요.`;
    case 'trashFromDeckTop': return `내 덱 맨 위 ${s.n}장을 위에서부터 트래시에 놓아요. 덱이 줄지만 트래시가 늘어서, 트래시에서 카드를 쓰는 효과의 재료가 돼요.`;
    case 'power': return `${dur}${T}의 파워가 ${s.amount > 0 ? '+' : ''}${s.amount} 돼요. 싸움에서 상대 파워와 비교하는 숫자가 그만큼 ${s.amount > 0 ? '커져서 이기기 쉬워져요' : '작아져서 지기 쉬워져요'}.${s.duration === 'battle' ? ' 이 배틀이 끝나면 원래대로 돌아와요.' : ''}`;
    case 'setPower': return `${dur}${T}의 파워를 ${s.value}로 맞춰요(지금 파워가 얼마든 이 숫자가 돼요).`;
    case 'setBasePower': return `${dur}${T}의 "원래 파워"를 ${s.value}로 바꿔요. 두웅!!을 붙이면 그 위에 더해져요.`;
    case 'costMod': return `${dur}${T}의 코스트가 ${s.amount > 0 ? '+' : ''}${s.amount} 돼요. 코스트가 줄면 낼 때 두웅!!이 덜 들고, 늘면 더 들어요.`;
    case 'rest': return `${josa(T,'을','를')} 눕혀요(레스트). 눕혀진 카드는 어택·블록을 못 해요. 눕혀진 캐릭터는 내 어택 대상이 돼요.`;
    case 'setActive': return `${josa(T,'을','를')} 다시 세워요(액티브). 이미 어택했거나 비용으로 눕힌 카드를 한 번 더 쓸 수 있게 돼요.`;
    case 'ko': return `${josa(T,'을','를')} KO 시켜요. 대상은 트래시로 가고 필드에서 사라져서 어택도 블록도 못 해요.`;
    case 'bounce': return `${josa(T,'을','를')} 필드에서 주인의 패로 되돌려요. 붙어 있던 두웅!!은 눕혀진 채 코스트 에리어로 돌아가요. 다시 내려면 코스트를 또 내야 해서 상대에게 손해예요.`;
    case 'toDeckBottom': return `${josa(T,'을','를')} 주인의 덱 맨 아래로 보내요. 한참 뒤에나 다시 뽑아요.`;
    case 'toDeckTop': return `${josa(T,'을','를')} 주인의 덱 맨 위로 보내요. 주인이 다음에 그 카드를 바로 뽑아요.`;
    case 'toTrash': return `${josa(T,'을','를')} 트래시에 놓아요.`;
    case 'play': return `${actionText(s).replace(/ \(안 해도 돼요\)$/, '')}. 코스트를 내지 않아도 돼서 두웅!!이 절약돼요. 캐릭터는 최대 5장까지라서, 5장이 이미 있으면 한 장을 트래시로 보내야 해요.`;
    case 'grant': return `${dur}${josa(T,'이','가')} 새 능력을 얻어요: ${actionText(s).replace(/^.*?는 /, '').replace(/ \(안 해도 돼요\)$/, '')}`;
    case 'search': return s.take ? `덱 맨 위 ${s.look}장을 몰래 봐요. 그중 조건에 맞는 카드 최대 ${s.take}장을 상대에게 보여주고 패에 넣어요. 남은 카드는 ${({ bottom: '원하는 순서로 덱 맨 아래에', top: '덱 맨 위에', topOrBottom: '덱 맨 위나 아래에', trash: '트래시에' })[s.rest] || '정해진 곳에'} 놓아요. 덱에서 필요한 카드를 찾아오는 효과예요.` : `덱 맨 위 ${s.look}장을 보고 ${({ bottom: '덱 맨 아래에', top: '덱 맨 위에', topOrBottom: '덱 맨 위나 아래에', trash: '트래시에' })[s.rest] || '정해진 곳에'} 놓아요.`;
    case 'addDon': return `두웅!! 덱에서 두웅!!을 ${s.upTo ? '최대 ' : ''}${s.n}장 ${s.state === 'active' ? '세워진 채로' : '눕혀진 채로'} 코스트 에리어에 가져와요. ${s.state === 'active' ? '바로 비용으로 쓸 수 있어요.' : '눕혀져 있어서 이번 턴에 비용으로는 못 쓰지만 다음 턴에 다시 세워져요.'}`;
    case 'returnDon': return `내 필드의 두웅!! ${s.n}장을 두웅!! 덱으로 돌려보내요. 이번 턴에 쓸 수 있는 두웅!!이 ${s.n}장 줄지만, 이후 두웅!! 페이즈에 다시 받을 수 있어요.`;
    case 'restDon': return side === 'opp' ? `상대의 두웅!!을 ${s.upTo ? '최대 ' : ''}${s.n}장 눕혀요. 상대가 이번 턴에 쓸 수 있는 비용이 줄어요.` : `내 세워진 두웅!! ${s.n}장을 눕혀요(비용으로 써요). 이만큼의 두웅!!은 이번 턴에 다시 못 써요.`;
    case 'setDonActive': return `${side === 'opp' ? '상대' : '내'} 눕혀진 두웅!!을 ${s.upTo ? '최대 ' : ''}${s.n}장 다시 세워요. 비용으로 한 번 더 쓸 수 있어요.`;
    case 'attachDon': return `${T}에게 두웅!!을 ${s.upTo ? '최대 ' : ''}${s.n}장 붙여요. 붙인 두웅!! 1장마다 내 턴 동안 파워 +1000이에요(상대 턴에는 적용되지 않아요).`;
    case 'lifeToHand':
      if (side === 'opp') return `상대 라이프 맨 위 ${s.n}장을 상대가 패로 가져가요. 상대 라이프가 ${s.n}장 줄어서 내가 이기는 데 가까워져요(대신 상대 패는 늘어요).`;
      return `내 라이프 ${s.from === 'bottom' ? '맨 아래' : s.from === 'topOrBottom' ? '맨 위나 맨 아래' : '맨 위'}의 카드 ${s.n}장을 패에 넣어요. 라이프가 ${s.n}장 줄어요(예: 5장 → ${5 - (s.n || 1)}장). 대신 그 카드를 패로 쓸 수 있어요. 대미지를 맞았을 때와 비슷하지만 트리거는 발동하지 않아요. 라이프가 적을수록 위험하니 라이프를 얼마나 쓸지 잘 생각하세요.${s.optional ? ' 안 해도 되니, 라이프가 아깝다면 안 하는 게 나을 수 있어요.' : ''}`;
    case 'addLife': return s.from === 'deckTop' ? `내 덱 맨 위 ${s.upTo ? '최대 ' : ''}${s.n}장을 라이프 맨 위에 뒷면으로 더해요. 라이프가 ${s.n}장 늘어서 더 오래 버텨요(덱은 ${s.n}장 줄어요).` : s.from === 'hand' ? `내 패의 카드 ${s.upTo ? '최대 ' : ''}${s.n}장을 라이프 맨 위에 더해요. 패는 줄지만 라이프가 늘어서 버티기 쉬워져요.` : `${josa(T,'을','를')} ${side === 'opp' ? '상대' : '내'} 라이프에 ${s.faceUp ? '앞면으로' : '뒷면으로'} 넣어요. 라이프가 1장 늘어요.`;
    case 'trashLife': return `${side === 'opp' ? '상대' : '내'} 라이프 ${s.from === 'topOrBottom' ? '맨 위나 맨 아래' : '맨 위'} ${s.upTo ? '최대 ' : ''}${s.n}장을 패로 가져오지 않고 바로 트래시에 버려요. ${side === 'opp' ? '상대 라이프가 줄지만 상대는 그 카드를 쓰지 못해요(트리거도 못 써요).' : '내 라이프가 줄어요. 줄어든 만큼 위험해져요.'}`;
    case 'lookLife': return `${s.side === 'self' ? '내' : s.side === 'opp' ? '상대' : '나나 상대 중 한 명의'} 라이프 맨 위 ${s.n}장을 몰래 보고, 라이프 맨 위나 맨 아래에 다시 놓아요. 라이프 순서를 바꿔서 다음에 맞을 카드를 고르는 효과예요.`;
    case 'lifeFace': return `라이프 ${s.all ? '전부' : '맨 위 ' + s.n + '장'}을 ${s.faceUp ? '앞면으로 뒤집어 모두에게 보이게' : '뒷면으로'} 해요.`;
    case 'activateMainOf': return '이 카드에 적힌 【메인】 효과를 그대로 한 번 더 써요.';
    case 'activateAbilityOf': return '이 카드의 다른 효과를 그대로 발동해요.';
    case 'thisToHand': return '이 카드를 내 패에 넣어요.';
    case 'trashToDeck': return `내 트래시에서 카드 ${s.n}장을 덱 맨 아래에 넣어요. 트래시가 줄고 덱이 늘어서 덱이 마르는 걸 막아줘요.`;
    case 'trashToHand': return `내 트래시에서 조건에 맞는 카드 ${s.upTo ? '최대 ' : ''}${s.n}장을 패에 넣어요. 버린 카드를 되찾는 효과예요.`;
    case 'revealFromHand': return `내 패의 카드 ${s.n}장을 상대에게 보여줘요(공개). 공개해도 패에서 사라지지는 않아요.`;
    case 'handToDeck': return `내 패의 카드 ${s.n}장을 덱 맨 아래에 넣어요. 패는 줄고 덱이 늘어요.`;
    case 'negate': return `${dur}${T}의 효과를 무효로 해요. 적힌 능력이 사라져서 쓸 수 없어요.`;
    case 'choose': return '아래 중 하나를 골라서 실행해요: ' + (s.options || []).map((o, i) => `(${i + 1}) ${o.map(x => stepDetail(x)).join(' ')}`).join(' / ');
    case 'playerRestriction': return `${dur}제한: "${s.text}"`;
    case 'extraTurn': return '이번 턴이 끝난 뒤 내 턴을 한 번 더 해요.';
    case 'shuffle': return '덱을 섞어요. 덱의 순서가 무작위로 바뀌어요.';
    case 'aliasName': return `이 카드는 ${(s.names || []).map(x => `「${x}」`).join(', ')}이라는 이름으로도 취급해요. 이름으로 카드를 찾거나 세는 효과에 같이 들어가요.`;
    case 'manual': return `이 부분은 연습판이 자동으로 처리하지 못해요: "${ko(s.text)}". 카드 원문을 읽고 직접 확인하세요.`;
    default: { const t = actionText(s); return t.replace(/ \(안 해도 돼요\)$/, '') + '.'; }
  }
}

function costDetail(c) {
  if (c.do === 'returnDon') return `내 필드의 두웅!! ${c.n}장을 두웅!! 덱으로 되돌려요(필드에서 ${c.n}장이 사라져요). 이 대가를 낼 수 있을 때만 효과를 쓸 수 있어요.`;
  if (c.do === 'restDon') return `내 세워진 두웅!! ${c.n}장을 눕혀요(코스트 지불). 이 두웅!!은 이번 턴에 다시 못 써요.`;
  if (c.do === 'discard') return `내 패에서 ${c.n}장을 버려요. 대가를 치르는 거라 패가 부족하면 쓸 수 없어요.`;
  if (c.do === 'rest') return `${targetText(c.target)}를 눕혀요. 그 카드는 이번 턴에 어택·블록을 못 해요.`;
  const t = actionText(c).replace(/ \(안 해도 돼요\)$/, '');
  return /카드에 적힌 효과를 적용해요/.test(t) ? '카드 원문에 적힌 비용(조건)을 먼저 치러요.' : t + '.';
}

// ───────── 메인: 한 효과의 자세한 풀이 ─────────
export function detailFor(ab, card) {
  const lines = []; // [라벨, 본문]
  // 1) 언제
  if (ab.timing === 'replacement') {
    const ev = ab.replace && !ab.replace.raw ? `${josa(targetText(ab.replace.target),'이','가')} ${REPL_EV[ab.replace.event] || '어떤 일이 일어나려 할 때'}` : `"${ko(ab.replace?.raw || '')}" 때`;
    lines.push(['언제', `【대체 효과】예요. ${ev}, 그 일이 일어나는 대신 아래 효과를 할 수 있어요.`]);
  } else {
    const w = WHEN[ab.timing];
    lines.push(['언제', w ? w[0] : '카드에 적힌 때에 발동해요.']);
  }
  if (ab.during === 'yourTurn') lines.push(['시기', '내 턴 동안에만 적용돼요.']);
  if (ab.during === 'oppTurn') lines.push(['시기', '상대 턴 동안에만 적용돼요. 내 턴에는 적용되지 않아요.']);
  if (ab.activeIn === 'hand') lines.push(['위치', '이 카드가 필드가 아니라 내 패에 있을 때 적용돼요.']);
  if (ab.donReq) lines.push(['두웅!! 조건', `이 카드에 붙은 두웅!!이 ${ab.donReq}장 이상일 때만 켜져요. 두웅!!을 이 카드에 붙여서 조건을 맞추세요. 붙인 두웅!!은 카드 뒤에 겹쳐 보여요.`]);
  if (ab.oncePerTurn) lines.push(['횟수', '한 턴에 한 번만 쓸 수 있어요. 다음 턴이 되면 다시 쓸 수 있어요.']);
  // 2) 조건
  const cond = condText(ab.condition);
  if (cond) lines.push(['조건', `${cond}. 이 조건이 안 맞으면 아래 효과는 일어나지 않아요${ab.timing === 'onPlay' || ab.timing === 'main' ? '(카드를 내는 것 자체는 할 수 있어요)' : ''}.`]);
  // 3) 비용
  if (ab.cost?.length) lines.push(['비용', ab.cost.map(costDetail).join(' ') + ' 비용을 낼 수 없거나 내기 싫으면 이 효과는 쓰지 않아도 돼요.']);
  // 4) 효과
  const steps = ab.steps || [];
  let srcShown = false;
  steps.forEach((s, i) => {
    let t = stepDetail(s);
    if (/카드에 적힌 효과를 적용해요|undefined|\[object/.test(t)) {
      if (srcShown) return; srcShown = true;
      t = '카드 원문을 쉬운 말로 옮기면: ' + easyKo(ab.src || card?.text || '') + ' (이 효과는 연습판 자동 풀이가 아직 없어요. 원문을 천천히 읽어 보세요.)';
    }
    if (s.condition) t = `${condText(s.condition)}일 때만: ` + t;
    lines.push([steps.length > 1 ? `효과 ${i + 1}` : '효과', t]);
  });
  // 5) 대체 효과 마무리 / 선택
  const opt = ab.optional || steps.some(s => s.optional);
  if (ab.timing === 'replacement') lines.push(['결과', opt ? '하기로 하면 원래 일어날 일은 일어나지 않고(예: 캐릭터가 필드에 그대로 남아요) 위 효과만 일어나요. 안 하기로 하면 원래 일이 그대로 일어나요.' : '이 효과를 쓰면 원래 일어날 일은 일어나지 않아요.']);
  else if (opt) lines.push(['선택', '"할 수 있다"로 끝나서 안 해도 돼요. 득실을 보고 정하세요.']);
  // 용어
  const blob = [ab.src, ab.replace?.raw, ...steps.map(s => actionText(s)), cond, ...(ab.cost || []).map(actionText), card?.text].join(' ');
  const terms = [];
  if (ab.timing === 'replacement') terms.push('대체 효과');
  if (ab.timing === 'trigger') terms.push('트리거');
  for (const [k, re] of TERMS) if (re && re.test(blob) && !terms.includes(k)) terms.push(k);
  const order = ['대체 효과', '필드를 벗어난다', '블로커', '트리거', '라이프', '원래 파워', '두웅!!', '카운터', 'KO', '레스트', '액티브', '속공', '더블 어택', '배니시', '특징', '스테이지', '트래시', '코스트', '파워', '패', '덱'];
  terms.sort((a, b) => order.indexOf(a) - order.indexOf(b));
  return { lines, terms: terms.slice(0, 6).map(k => [k, TERM_MAP.get(k).v]) };
}

// 키워드(블로커 등) 자세한 설명
const KW_DETAIL = {
  blocker: ['블로커', TERM_MAP.get('블로커').v + ' 상대 어택이 올 때마다 쓰는 거라, 내 리더의 라이프를 지키는 데 가장 중요한 능력이에요.'],
  rush: ['속공', TERM_MAP.get('속공').v],
  doubleAttack: ['더블 어택', TERM_MAP.get('더블 어택').v],
  banish: ['배니시', TERM_MAP.get('배니시').v],
  rushCharacter: ['속공: 캐릭터', '낸 턴에 바로 어택할 수 있지만, 상대 리더는 못 때리고 상대 캐릭터만 어택할 수 있어요.'],
};
export function keywordDetail(k) { return KW_DETAIL[k] || null; }

export function detailHtml(ab, card) {
  let d; try { d = detailFor(ab, card); } catch { return ''; }
  const li = d.lines.map(([l, t]) => `<li><b>${esc(l)}</b><span>${esc(t)}</span></li>`).join('');
  const tm = d.terms.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('');
  return `<div class="ez"><ol class="ez-steps">${li}</ol>${tm ? `<div class="ez-terms ez-terms-open"><div class="ez-terms-title">나오는 말 뜻 (${d.terms.length})</div><dl>${tm}</dl></div>` : ''}</div>`;
}
