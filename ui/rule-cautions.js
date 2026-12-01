// Only reproduced differences, not inferred failures from parser coverage.
const cautions = {
  'OP15-066':'어택할 때 덱 위 2장을 보고 순서를 바꾸는 선택은 아직 연습판에서 할 수 없어.',
  'OP15-069':'상대 효과로 내 캐릭터가 떠날 때, 대신 두웅!!을 돌려보내 보호하는 선택은 아직 나오지 않아.',
};
export function cardCaution(no){return cautions[String(no).split('_')[0]]||'';}
