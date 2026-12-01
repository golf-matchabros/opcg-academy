// 확장 효과 모음. 각 묶음 파일은 { steps, conds, costs }를 내보낸다.
//  steps[name](G, db, item, h)  : 효과 단계 실행. 'wait'를 돌려주면 선택 대기.
//                                 h = 엔진 도구(extHelpers) + { P, ctx, a, tgt, each, exitTargets, moveTargets, pickFrom }
//  conds[name](G, db, value, ctx, h) : 조건 판정. true/false 반환.
//  costs[name](G, db, a, ctx, h) : 비용으로 쓰일 때 지불 가능 여부(true/false). 등록하면 비용 단계로도 쓸 수 있다.
// 이름은 묶음끼리 겹치지 않게 접두어를 붙인다(g1_, g2_ ...).
import g1 from './g1.js?v=202612020000';
import g2 from './g2.js?v=202612020000';
import g3 from './g3.js?v=202612020000';
import g4 from './g4.js?v=202612020000';
import g5 from './g5.js?v=202612020000';
import g6 from './g6.js?v=202612020000';
const EXT = { steps: {}, conds: {}, costs: {} };
for (const g of [g1, g2, g3, g4, g5, g6]) for (const k of ['steps', 'conds', 'costs']) Object.assign(EXT[k], g?.[k] || {});
export default EXT;
