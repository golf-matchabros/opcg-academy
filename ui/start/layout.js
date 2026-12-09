// 첫걸음 모션그래픽: 판(플레이매트) 좌표계. 가상 캔버스 1280x720, 카드 기준 84x118.
// 아래쪽 = 나, 위쪽 = 상대 (상대는 판을 180도 돌려 놓은 것처럼 x,y를 뒤집는다. 카드 글자는 읽을 수 있게 돌리지 않는다).
export const W = 1280, H = 760, CW = 84, CH = 118;
export const DON_SCALE = 0.8;

// '나' 기준 구역 기본 좌표 (중심). 상대는 mirror()로 뒤집는다.
const ME = {
  leader: { x: 300, y: 462 },
  stage: { x: 182, y: 462 },
  life: { x: 64, y: 462 },
  deck: { x: 990, y: 462 },
  trash: { x: 1100, y: 462 },
  dondeck: { x: 236, y: 572 },
};
const CHAR_X = i => 424 + i * 108, CHAR_Y = 462;
const COST_X = i => 336 + i * 70, COST_Y = 572;
export const ZONE_NAMES = {
  leader: '리더 에리어', char: '캐릭터 에리어', stage: '스테이지 에리어', deck: '덱', trash: '트래시',
  life: '라이프', cost: '코스트 에리어', dondeck: '두웅!! 덱', hand: '패(손패)',
};

const mirror = p => ({ x: W - p.x, y: H - p.y });

// zone 문자열: 'me.char', 'opp.hand', 'center', {x,y}
export function parseZone(z) {
  if (z && typeof z === 'object') return { side: 'abs', name: 'abs', x: z.x, y: z.y };
  if (z === 'center') return { side: 'abs', name: 'abs', x: W / 2, y: H / 2 };
  const [side, name] = String(z).split('.');
  return { side, name };
}

// 구역별로 카드 목록을 받아 { id: {x,y,rot,scale,z} } 를 계산한다.
// items: [{id, zone, i?, rest?, scale?, kind:'card'|'don'|'pile', attach?}]
export function solve(items) {
  const out = {};
  const byZone = new Map();
  for (const it of items) {
    if (it.attach) continue;
    const key = typeof it.zone === 'object' ? 'abs:' + it.id : String(it.zone);
    if (!byZone.has(key)) byZone.set(key, []);
    byZone.get(key).push(it);
  }
  let zi = 10;
  for (const [key, list] of byZone) {
    if (key.startsWith('abs:') || key === 'center') {
      for (const it of list) {
        const p = parseZone(it.zone);
        out[it.id] = { x: p.x + (it.dx || 0), y: p.y + (it.dy || 0), rot: it.rest ? 90 : 0, scale: it.scale ?? 1, z: it.z ?? zi++ };
      }
      continue;
    }
    const { side, name } = parseZone(key);
    const opp = side === 'opp';
    const fix = p => (opp ? mirror(p) : p);
    // 슬롯 배정: 명시한 i 는 유지, 나머지는 비어 있는 가장 작은 칸
    const ordered = assign(list);
    const n = ordered.length;
    ordered.forEach((it, idx) => {
      let p, scale = it.scale ?? 1, z = it.z ?? zi++;
      const slot = it._slot;
      switch (name) {
        case 'char': p = fix({ x: CHAR_X(slot), y: CHAR_Y }); break;
        case 'cost': p = fix({ x: COST_X(slot), y: COST_Y }); scale = it.scale ?? DON_SCALE; break;
        case 'life': {
          // 맨 위(마지막) 카드가 화면에서 가장 위쪽에 보이도록 위→아래로 쌓는다
          const base = ME.life, step = n > 1 ? Math.min(22, 120 / (n - 1)) : 0;
          const yy = base.y + (idx - (n - 1) / 2) * step;
          p = fix({ x: base.x, y: yy }); z = 10 + idx; break;
        }
        case 'hand': {
          const step = n > 1 ? Math.min(78, 500 / (n - 1)) : 0;
          const xx = W / 2 + (idx - (n - 1) / 2) * step;
          p = opp ? { x: W - xx, y: 62 } : { x: xx, y: 698 };
          z = 40 + idx; break;
        }
        case 'dondeck': case 'deck': case 'trash': case 'leader': case 'stage':
          p = fix(ME[name]); z = 10 + idx;
          if (name === 'dondeck') scale = it.scale ?? DON_SCALE;
          break;
        default: p = { x: W / 2, y: H / 2 };
      }
      // 부착된 두웅!!은 붙은 카드 뒤에서 살짝 비껴 보이게 (아래 단계에서 처리)
      out[it.id] = { x: p.x + (it.dx || 0), y: p.y + (it.dy || 0), rot: it.rest ? 90 : 0, scale, z };
    });
  }
  // attach: 대상 카드 뒤쪽 위로 비껴 놓기
  const counts = {};
  for (const it of items) {
    if (!it.attach || !out[it.attach] || !out[it.id]) continue;
    const t = out[it.attach];
    const k = (counts[it.attach] = (counts[it.attach] || 0) + 1);
    const opp = t.y < H / 2;
    out[it.id] = { x: t.x - 12 * k, y: t.y + (opp ? 12 : -12) * k, rot: 0, scale: it.scale ?? DON_SCALE, z: (t.z || 10) - k };
  }
  return out;
}

function assign(list) {
  const used = new Set(list.filter(i => i.i != null).map(i => i.i));
  let next = 0;
  const res = list.map(it => {
    if (it.i != null) { it._slot = it.i; return it; }
    while (used.has(next)) next++;
    used.add(next); it._slot = next; return it;
  });
  return res.sort((a, b) => a._slot - b._slot);
}

// 구역의 사각형 (하이라이트용). [x,y,w,h]
export function zoneRect(z) {
  const { side, name } = parseZone(z);
  const opp = side === 'opp';
  const r = {
    char: [CHAR_X(0) - 50, CHAR_Y - 70, 4 * 108 + 100, 140],
    cost: [COST_X(0) - 42, COST_Y - 58, 9 * 70 + 84, 116],
    leader: [ME.leader.x - 50, ME.leader.y - 70, 100, 140],
    stage: [ME.stage.x - 50, ME.stage.y - 70, 100, 140],
    deck: [ME.deck.x - 50, ME.deck.y - 70, 100, 140],
    trash: [ME.trash.x - 50, ME.trash.y - 70, 100, 140],
    dondeck: [ME.dondeck.x - 42, ME.dondeck.y - 58, 84, 116],
    life: [ME.life.x - 50, ME.life.y - 92, 100, 184],
    hand: [W / 2 - 300, 640, 600, 120],
  }[name];
  if (!r) return null;
  if (!opp) return { x: r[0], y: r[1], w: r[2], h: r[3] };
  return { x: W - r[0] - r[2], y: H - r[1] - r[3], w: r[2], h: r[3] };
}

// 카드 위 부분(part) 영역: 카드 폭/높이에 대한 비율 [x,y,w,h]
export const PARTS = {
  cost: [0.06, 0.04, 0.14, 0.10],
  power: [0.64, 0.045, 0.21, 0.075],
  attr: [0.84, 0.035, 0.10, 0.09],
  counter: [0.07, 0.25, 0.07, 0.28],
  name: [0.30, 0.85, 0.40, 0.07],
  type: [0.40, 0.815, 0.20, 0.03],
  trait: [0.30, 0.895, 0.40, 0.045],
  effect: [0.08, 0.575, 0.84, 0.13],
  art: [0.08, 0.12, 0.84, 0.46],
  life: [0.78, 0.86, 0.15, 0.10],
  trigger: [0.06, 0.765, 0.88, 0.05],
};

// 카드 하나의 화면 사각형 (회전 반영)
export function cardRect(p, base = [CW, CH]) {
  let w = base[0] * p.scale, h = base[1] * p.scale;
  if (p.rot === 90) [w, h] = [h, w];
  return { x: p.x - w / 2, y: p.y - h / 2, w, h };
}
export function partRect(p, part) {
  const q = PARTS[part]; if (!q) return cardRect(p);
  const w = CW * p.scale, h = CH * p.scale;
  const x0 = p.x - w / 2, y0 = p.y - h / 2;
  return { x: x0 + q[0] * w, y: y0 + q[1] * h, w: q[2] * w, h: q[3] * h };
}
