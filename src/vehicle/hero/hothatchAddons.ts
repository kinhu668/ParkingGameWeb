// 三門掀背車長在車身曲面上的東西：前保險桿的導風口、下緣的一圈飾板、尾門上放車牌的淺盆。
import { hothatchField } from './hothatchShape';
import { ramp, softMax, softMin, type Field } from './surface';

/** 前保險桿兩側的導風口：從中間往外越挖越深，盡頭是一道直的黑縫。上緣、下緣的高度，那兩道斜面多高。 */
export const DUCT = {
  topYM: 0.3705,
  lowYM: (x: number): number => 0.2525 + 0.92 * Math.max(x - 0.5, 0) ** 2,
  topEdgeM: 0.006,
  lowEdgeM: 0.013,
} as const;

/** 前保險桿：車身的曲面挖掉導風口；最深的地方在黑縫裡面，再往外就回到原來的面。 */
export const hothatchBumperField: Field = (x, y, z) => {
  const { topYM, lowYM, topEdgeM, lowEdgeM } = DUCT;
  const deep = 0.2 * softMax(0, x - 0.415, 0.05) * ramp((0.676 - x) / 0.035);
  return (
    hothatchField(x, y, z) +
    deep * ramp((topYM - y) / topEdgeM) * ramp((y - lowYM(x)) / lowEdgeM)
  );
};

/**
 * 車身下緣的一圈飾板：上緣（rimYM）和車身齊平，往下 slopeM 高的一段斜著往外長，再來是一道直的牆。
 */
function skirt(
  rimYM: (x: number, z: number) => number,
  slopeM: number,
  wall: (x: number, z: number) => number,
): Field {
  return (x, y, z) => {
    const rim = rimYM(x, z);
    const out = softMin((rim - y) / slopeM, 1, 0.3);
    return (1 - out) * hothatchField(x, rim, z) + out * wall(x, z);
  };
}

/** 三段飾板的上緣高度。 */
export const chinRimYM = (x: number): number => 0.234 + 0.03 * x * x;
export const SILL_TOP_M = 0.2575;
export const heelRimYM = (x: number, z: number): number =>
  0.3795 - 0.028 * x * x - 0.12 * softMax(0, 1.87 - z, 0.05);

/** 前下擾流（車子最前面的地方就在它上面）、側裙、後下擾流。 */
export const hothatchChinField = skirt(
  chinRimYM,
  0.042,
  (x, z) => hothatchField(x, 0.42, z) - 0.005 - 0.009 * ramp((-1.65 - z) / 0.3),
);
export const hothatchSillField = skirt(
  () => SILL_TOP_M,
  0.065,
  (x) => x - 0.8145,
);
export const hothatchHeelField = skirt(
  heelRimYM,
  0.04,
  (x, z) => hothatchField(x, 0.42, z) + 0.002 + 0.012 * ramp((2 - z) / 0.25),
);

/** 尾門上車牌那塊面板的外框（正後方看）：某個高度的半寬、某個寬度的上緣；下緣是平的。 */
export const PANEL = {
  halfM: (y: number): number => 0.288 + (0.24 - 0.42 * (y - 0.6575)) * (y - 0.6575),
  topYM: (x: number): number => 0.8935 - 0.083 * x * x,
  lowYM: 0.657,
} as const;
/** 面板裡的淺盆：邊離外框多遠、上緣那道牆多高；左右、下緣的斜面是深度的幾倍寬。 */
const DISH = { rimM: 0.013, wallM: 0.018, sideSlope: 0.9, lowSlope: 1.2 } as const;
/** 底往上越來越深，車牌才立得直。 */
const dishFloorM = (y: number): number => 0.015 + 0.29 * (y - 0.66);

/** 四邊的斜面走了幾成：0 是到底了，1 是在邊上。四個角是圓的，兩個方向的距離合起來算。 */
const dishDepthM = (x: number, y: number): number => {
  const { rimM, wallM, sideSlope, lowSlope } = DISH;
  const floor = dishFloorM(y);
  const side = 1 - (PANEL.halfM(y) - rimM - x) / (sideSlope * floor);
  const low = 1 - (y - PANEL.lowYM - 0.007) / (lowSlope * floor);
  const top = 1 - (PANEL.topYM(x) - rimM - y) / wallM;
  const edge = Math.hypot(softMax(0, side, 0.6), softMax(0, Math.max(low, top), 0.4));
  return floor * softMax(0, 1 - edge, 0.15);
};
export const hothatchDishField: Field = (x, y, z) => hothatchField(x, y, z + dishDepthM(x, y));

/** 淺盆下緣那道斜面的一條摺線（share 0 是底、1 是邊上）：到圓角開始的地方為止。 */
export function dishLowFold(share: number): (readonly [x: number, y: number])[] {
  // 斜面那麼寬的倍數乘上 dishFloorM(y)，解出 y。
  const wide = DISH.lowSlope * (1 - share);
  const y = (PANEL.lowYM + 0.007 + wide * (0.015 - 0.29 * 0.66)) / (1 - 0.29 * wide);
  return [
    [0, y],
    [0.2, y],
  ];
}

/** 淺盆上緣那道牆的一條摺線（share 0 是牆腳、1 是邊上），從中線到跟著圓角轉下來的地方。 */
export function dishFold(share: number): (readonly [x: number, y: number])[] {
  const { rimM, wallM, sideSlope } = DISH;
  const rimY = PANEL.topYM(0.25) - rimM;
  const footX = PANEL.halfM(rimY) - rimM - sideSlope * dishFloorM(rimY);
  const at = (x: number, up: number): readonly [number, number] => [
    x,
    PANEL.topYM(x) - rimM - wallM * (1 - up),
  ];
  const corner = share > 0 ? [0.35, 0.7, 1.05, 1.3] : [];
  return [
    ...[0, 0.12, footX].map((x) => at(x, share)),
    ...corner.map((turn) =>
      at(footX + sideSlope * dishFloorM(rimY) * share * Math.sin(turn), share * Math.cos(turn)),
    ),
  ];
}
