// 後巷東側圍籬後面的四棟房子（alleyHomes.ts）：晚上隔著院子看，只有輪廓、幾扇亮著的窗，與自己家亮著燈的後門。
// 朝西的牆（面巷子）做成朝 +Z：本地 x 往南。單位是英尺。
import type { Rng } from '../core/rng';
import type { LightPanel } from '../render/lightBake';
import type { VehicleDetail } from '../render/quality';
import { EAST, WEST, place, streaks, type AlleyParts } from './alleyKit';
import { hipRoof } from './alleyNeighbours';
import { glowPanel, sashWindow, type Sash, type WindowLife } from './alleyWindows';
import { lantern } from './homeGarage';
import { bar, block, only } from './partShapes';
import { panel, tube, type BuildingBlock } from './storefrontKit';
import { shade } from './victorianHouse';

/** 窗：中心、左右的寬、下緣、高、裡面的樣子。 */
type Window = readonly [center: number, wide: number, y0: number, tall: number, life: WindowLife];

interface House {
  readonly x0: number;
  readonly x1: number;
  readonly back: number;
  readonly front: number;
  readonly eave: number;
  readonly pitch: number;
  readonly wall: number;
  readonly trim: number;
  readonly roof: readonly [number, number];
  readonly windows: readonly Window[];
  /** 朝南那一面的窗（本地 x 往東）。 */
  readonly south: readonly Window[];
}

/** 自己家：兩層，後門在步道的盡頭（關卡的 z −17）。 */
const HOME: House = {
  x0: 60, x1: 110, back: -40, front: -7, eave: 18.4, pitch: 0.34, wall: 0xb7bfab, trim: 0xe0dacb, roof: [0x3e3a38, 0x57504a],
  windows: [
    [5, 3, 3.4, 4, 'dark'],
    [12.6, 2.4, 4.4, 2.6, 'frosted'],
    [28.6, 4.6, 3.6, 3.6, 'room'],
    [5.4, 3, 11.6, 4.4, 'curtain'],
    [14, 3, 11.6, 4.4, 'dark'],
    [27.4, 3.2, 11.6, 4.4, 'curtain'],
  ],
  south: [[8, 3, 3.6, 4, 'dark'], [9, 3, 11.6, 4.4, 'tv']],
};
const HOUSES: readonly House[] = [
  {
    x0: 54, x1: 110, back: 52, front: 86, eave: 9.6, pitch: 0.36, wall: 0xc4ae8c, trim: 0xd8d2c2, roof: [0x6a4a3c, 0x84604e],
    windows: [[8, 3.2, 3.2, 4, 'blind'], [17, 2, 5, 2.2, 'frosted'], [27, 4.4, 3.2, 4, 'curtain']],
    south: [[10, 3.4, 3.2, 4, 'dark']],
  },
  HOME,
  {
    x0: 58, x1: 110, back: 7, front: 40, eave: 9.4, pitch: 0.38, wall: 0xa9a797, trim: 0xd0ccbf, roof: [0x46423f, 0x5f5852],
    windows: [[6, 3.2, 3.2, 4, 'dark'], [16, 6, 2.6, 4.8, 'tv'], [27.4, 3, 3.4, 3.8, 'dark']],
    south: [[9, 3, 3.2, 4, 'blind']],
  },
  {
    x0: 58, x1: 110, back: -99, front: -52, eave: 9.6, pitch: 0.34, wall: 0xb09a86, trim: 0xcfc8b8, roof: [0x4a4440, 0x665c54],
    windows: [[10, 3, 3.2, 4, 'dark'], [24, 3.2, 3.2, 4, 'curtain'], [38, 3, 3.2, 4, 'blind']],
    south: [[8, 3, 3.2, 4, 'room']],
  },
];

/** 擋光的盒子：牆，與屋頂裡面的一塊。 */
export const HOUSE_SOLIDS: readonly BuildingBlock[] = HOUSES.flatMap(({ x0, x1, back, front, eave }) => [
  { x0, x1, back, front, top: eave },
  { x0: x0 + 6, x1: x1 - 6, back: back + 6, front: front - 6, base: eave, top: eave + 2 },
]);
/** 後門的燈：門旁邊的壁燈，與門廊屋頂底下的一盞。 */
const PORCH = { x: 23, y: 7.6, out: 2.4 } as const;
export const HOUSE_LIGHTS: readonly LightPanel[] = [
  { at: [HOME.x0 - PORCH.out, PORCH.y, HOME.back + PORCH.x], facing: 'down', size: [1, 1], color: 0xffc27a, strength: 0.7 },
];

const EDGE = 0.02;

function windowsOn(parts: AlleyParts, windows: readonly Window[], trim: number, lampsLit: boolean, detail: VehicleDetail, rng: Rng): void {
  for (const [center, wide, y0, tall, life] of windows) {
    const sash: Sash = { x0: center - wide / 2, x1: center + wide / 2, y0, y1: y0 + tall, life, frame: trim, deep: -EDGE };
    sashWindow(parts, sash, lampsLit, detail, rng);
    // 窗框的線板與窗台。
    const [a, b, c, d] = [sash.x0 - 0.36, sash.x1 + 0.36, sash.y0 - 0.3, sash.y1 + 0.36];
    parts.trim.push(
      ...[[a, sash.x0, c, d], [sash.x1, b, c, d], [sash.x0, sash.x1, sash.y1, d]].map(([e = 0, f = 0, g = 0, h = 0]) => only(block(e, f, g, h, 0, 0.22, trim), 'front', ...(detail === 'low' ? [] : (['up', 'left', 'right'] as const)))),
      only(block(a - 0.1, b + 0.1, c, sash.y0, 0, 0.36, trim), 'front', 'up', 'left', 'right'),
    );
    if (wide > 4) {
      parts.trim.push(panel(center - 0.12, center + 0.12, sash.y0, sash.y1, 0.24, trim));
    }
  }
}

/** 自己家的後門：三級台階、兩根柱子的小門廊、上半截是玻璃的門、門邊的壁燈與踏墊旁的花盆。 */
function porch(parts: AlleyParts, lampsLit: boolean, detail: VehicleDetail): void {
  const [x, white] = [PORCH.x, HOME.trim];
  const [x0, x1] = [x - 3.4, x + 3.4];
  parts.stucco.push(only(block(x0, x1, -0.1, 1.2, 0, 4.4, 0x9c9486), 'front', 'left', 'right', 'up'), only(block(x - 2, x + 2, -0.1, 0.8, 4.4, 5.3, 0x9c9486), 'front', 'left', 'right', 'up'), only(block(x - 2, x + 2, -0.1, 0.4, 5.3, 6.2, 0x9c9486), 'front', 'left', 'right', 'up'));
  // 門廊：柱子、樑、斜的屋頂、亮著的底面。
  for (const side of [x0 + 0.2, x1 - 0.5]) {
    parts.trim.push(only(block(side, side + 0.3, 1.2, 8.3, 4, 4.3, white), 'front', 'left', 'right', 'back'));
  }
  parts.trim.push(only(block(x0 - 0.1, x1 + 0.1, 8.3, 8.8, 0, 4.45, white), 'front', 'left', 'right', 'down'));
  parts.gravel.push(only(block(x0 - 0.5, x1 + 0.5, 8.8, 9, 0, 4.9, HOME.roof[0]), 'front', 'left', 'right', 'up'));
  // 門：上半截的玻璃透出廚房的光。
  parts.trim.push(only(block(x - 1.75, x + 1.75, 1.2, 8.15, 0, 0.16, white), 'front', 'left', 'right', 'up'), panel(x - 1.45, x + 1.45, 1.25, 7.9, 0.17, 0x7a3f2c));
  const by = lampsLit ? 1 : 0.2;
  parts.inside.push(glowPanel(x - 1.05, x + 1.05, 4.5, 7.5, 0.18, [0.4 * by, 0.21 * by, 0.07 * by], [0.8 * by, 0.45 * by, 0.16 * by]));
  for (const [a, b, c, d] of [[-0.05, 0.05, 4.5, 7.5], [-1.05, 1.05, 5.95, 6.05]] as const) {
    parts.trim.push(panel(x + a, x + b, c, d, 0.19, 0x7a3f2c));
  }
  lantern(parts, x + 2.35, 6.7, 0.5, lampsLit ? [5.2, 3.1, 1.25] : [0.5, 0.46, 0.38], detail);
  parts.inside.push(glowPanel(x - 0.35, x + 0.35, 7.95, 8.2, PORCH.out, [2.6 * by, 1.6 * by, 0.65 * by]));
  // 扶手。
  parts.trim.push(only(bar([x - 2.1, 3.9, 4.3], [x - 2.1, 3.1, 6.2], 0.12, white), 'left', 'right', 'up', 'down'), only(bar([x + 2.1, 3.9, 4.3], [x + 2.1, 3.1, 6.2], 0.12, white), 'left', 'right', 'up', 'down'));
}

/** 四棟房子：關卡的座標。 */
export function alleyHouses(parts: AlleyParts, lampsLit: boolean, detail: VehicleDetail, rng: Rng): void {
  for (const house of HOUSES) {
    const { x0, x1, back, front, eave, pitch, wall, trim, roof, windows, south } = house;
    parts.stucco.push(only(block(x0, x1, -0.1, eave, back, front, wall), 'left', 'right', 'front', 'back'));
    hipRoof(parts, [x0 - 1.6, x1 + 1.6, back - 1.6, front + 1.6], eave + 0.15, pitch, roof, trim, detail === 'low' ? 0 : 2.4, rng);
    place(parts, WEST, x0, back, (side) => {
      windowsOn(side, windows, trim, lampsLit, detail, rng);
      side.trim.push(...[0, front - back - 0.4].map((x) => only(block(x, x + 0.4, 0, eave - 0.4, 0, 0.1, trim), 'front', 'left', 'right')), only(block(0, front - back, -0.1, 0.7, 0, 0.12, shade(wall, 0.6)), 'front', 'up'));
      side.stains.push(streaks(detail)((front - back) / 2, front - back, eave - 0.5, 14, 3, 0.03, Math.round(back * 7 + 900)));
      if (house === HOME) {
        // 兩層中間的腰帶、浴室的排氣口、後門。
        side.trim.push(only(block(0, front - back, 9.7, 10.2, 0, 0.18, trim), 'front', 'up', 'down'));
        porch(side, lampsLit, detail);
      }
    });
    place(parts, 0, x0, front, (side) => windowsOn(side, south, trim, lampsLit, detail, rng));
  }
  // 自己家的煙囪，與屋頂上的兩根排氣管；北面臥室的一扇窗。
  parts.stucco.push(only(block(78, 81.6, 18, 27.6, -11, -8.6, 0x8a5a48), 'left', 'right', 'front', 'back'));
  parts.stucco.push(only(block(77.8, 81.8, 27.6, 28, -11.2, -8.4, 0x9c9486), 'left', 'right', 'front', 'back', 'up'));
  const sides = detail === 'low' ? 5 : 8;
  parts.trim.push(tube(0.16, 0.16, 2, 66, 19.6, -30, 0x6c7072, sides), tube(0.16, 0.16, 2, 62.5, 10.6, 24, 0x6c7072, sides), tube(0.16, 0.16, 2, 60, 11, 70, 0x6c7072, sides));
  place(parts, EAST, 110, -7, (side) => windowsOn(side, [[8, 3, 11.6, 4.4, 'curtain']], HOME.trim, lampsLit, detail, rng));
}
