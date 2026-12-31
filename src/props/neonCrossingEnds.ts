// 5-4 夜街的幾頭：大街往南的兩排、南邊盡頭的一排，橫街往東西的一段，與高架鐵路後面更遠的大樓。
// 都在兩百英尺以外，或只有從空中、從後照鏡裡才看得到：一棟一片畫的窗，一樓一條亮著的店。
import { flat, type SignPainter } from './japanSigns';
import { DISTANT, DISTANT_SIZE } from './neonCrossingTowers';
import { farBay } from './neonCrossingShops';
import { placed, type Build } from './neonKit';
import { block, only, type Point } from './partShapes';
import type { BuildingBlock } from './storefrontKit';

/** 一排大樓：第一棟左邊的牆角（從它的正面看）、朝哪裡、每一棟的寬與高、一樓有沒有店。 */
interface Row {
  readonly from: Point;
  readonly facing: number;
  readonly houses: readonly (readonly [wide: number, top: number])[];
  readonly deep: number;
  readonly shops: boolean;
}
const ROWS: readonly Row[] = [
  // 大街西側往南（朝東：自己的左邊是南）、東側往南。
  { from: [16, 0, 420], facing: 90, houses: [[54, 78], [50, 122], [60, 96], [42, 66], [52, 110], [45.6, 84]], deep: 40, shops: true },
  { from: [92, 0, 134], facing: 270, houses: [[50, 102], [44, 72], [62, 118], [56, 88], [74, 100]], deep: 40, shops: true },
  // 南邊的盡頭：路在這裡碰到另一排樓。
  { from: [150, 0, 432], facing: 0, houses: [[48, 88], [62, 134], [58, 104], [50, 76]], deep: 36, shops: true },
  // 橫街南側往西、往東；兩頭。
  { from: [-88, 0, -92], facing: 0, houses: [[56, 74], [50, 92], [62, 60], [54, 84], [60, 70], [62, 96]], deep: 34, shops: false },
  { from: [424, 0, -92], facing: 0, houses: [[60, 88], [54, 64], [58, 98], [60, 76], [60, 110]], deep: 34, shops: false },
  { from: [-436, 0, -66], facing: 90, houses: [[92, 90]], deep: 2, shops: false },
  { from: [436, 0, -158], facing: 270, houses: [[92, 104]], deep: 2, shops: false },
  // 鐵路後面更遠的。
  { from: [-160, 0, -318], facing: 180, houses: [[70, 118], [58, 160], [46, 132], [52, 178], [44, 150], [60, 196], [66, 142], [70, 168]], deep: 30, shops: false },
];

/** 大街南段兩側的樓：車子可能掉頭往南開，鏡頭不能跑進牆裡。 */
export const AVENUE_SOUTH: readonly BuildingBlock[] = [
  { x0: -24, x1: 16, front: 420, back: 116.4, top: 66 },
  { x0: 92, x1: 132, front: 420, back: 134, top: 72 },
];

function house(build: Build, wide: number, top: number, deep: number, paint: SignPainter, shops: boolean, index: number): void {
  const { parts, faces } = build;
  const from = shops ? 14 : 0;
  faces.push({ size: DISTANT_SIZE, shape: flat([wide, top - from], [wide / 2, (top + from) / 2, 0.05]), paint, glow: 0.95, px: 4 });
  const bays = shops ? Math.max(1, Math.round(wide / 24)) : 0;
  for (let bay = 0; bay < bays; bay += 1) {
    const step = wide / bays;
    const size = [19.6, 12.4] as const;
    faces.push({ size, shape: flat([step - 1.6, 12.4], [(bay + 0.5) * step, 6.7, 0.05]), paint: farBay(index * 3 + bay), glow: 0.95, px: 12 });
  }
  // 屋頂的邊比屋面高；樓梯間站在後面。
  parts.stucco.push(
    only(block(0, wide, 0, top, -deep, 0, 0x2e3138), 'front', 'left', 'right', 'back', 'up'),
    only(block(1, wide - 1, top, top + 0.1, 1 - deep, -1, 0x55585c), 'up'),
    only(block(4, 15, top, top + 7, 4 - deep, 14 - deep, 0x3c3f46), 'front', 'left', 'right', 'back', 'up'),
  );
}

/** 橫街北側的路緣與側溝在烤光的範圍外、黑成一條：外面包一層自己帶亮度的。斑馬線前面降下去的那一段空著。 */
const [KERB, KERB_FROM, KERB_TO, DIP] = [-143, -66, 198, [1.5, 18.5]] as const;
function farKerb({ parts }: Build): void {
  for (let x = KERB_FROM; x < KERB_TO; x += 22) {
    for (const [x0, x1] of x < DIP[1] && x + 22 > DIP[0] ? [[x, DIP[0]], [DIP[1], x + 22]] as const : [[x, x + 22]] as const) {
      parts.stone.push(
        only(block(x0, x1, 0.05, 0.55, KERB - 0.5, KERB + 0.05, 0x8d8a84), 'front', 'up'),
        only(block(x0, x1, 0, 0.05, KERB, KERB + 1.15, 0x6d6b67), 'up'),
      );
    }
  }
}

export function streetEnds(build: Build): void {
  farKerb(build);
  for (const { from, facing, houses, deep, shops } of ROWS) {
    placed(build, facing, from, (row) => {
      let x = 0;
      houses.forEach(([wide, top], index) => {
        placed(row, 180, [x, 0, 0], (side) => house(side, wide - 0.6, top, deep, DISTANT[index % 2] ?? DISTANT[0], shops, index));
        x += wide;
      });
    });
  }
}
