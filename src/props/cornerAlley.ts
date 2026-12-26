// 街角的店靠後巷那一面（alleyWest.ts）：磚牆、後門與大圓罩燈、鐵窗、電表與電線管、排煙管、防火梯，與兩面紅色的霓虹招牌。
// 牆朝東做成朝 +Z：本地 x 是從街角（z 92）往北數的英尺，z = 0 是牆面（關卡的 x −10.3）；7 ft 以下最多凸出 0.35 ft。
import { SphereGeometry, Vector3, type BufferGeometry } from 'three';
import type { Rng } from '../core/rng';
import { signText } from '../level/environmentSigns';
import type { LightPanel } from '../render/lightBake';
import type { VehicleDetail } from '../render/quality';
import { EAST, bent, damp, place, spans, streaks, turned, type AlleyParts } from './alleyKit';
import { domeLamp, glowPanel, sashWindow, sillAndHead, windowBars, windowUnit, type Sash } from './alleyWindows';
import { fireEscape } from './fireEscape';
import { tinted } from './lotProps';
import { doubled, frameTube, glassTubes, letterAt, litFace, transformerBox, wordTubes, type Tube } from './neonTubes';
import { bar, block, only, roller, type Point } from './partShapes';
import { louver, panel, tube, wall, type BuildingBlock, type Opening } from './storefrontKit';
import { pipe } from './tubes';
import { polygons, shade } from './victorianHouse';

/** 牆面的位置：在碰撞的邊（x −10）裡面 0.3 ft，管子與箱子才有地方。 */
export const STORE_ALLEY_X = -10.3;
/** 街角、北端與高度。 */
export const STORE = { front: 92, back: 44, top: 26 } as const;
const LENGTH = STORE.front - STORE.back;

export const BRICK = 0x8c5240;
export const STONE = 0xa39a89;
const PIPE = 0x6f7577;
const FRAME = 0x6f6a5c;

const DOOR = { x0: 18.3, x1: 21.7, top: 7.1, head: 8.6, deep: 0.8 } as const;
const LAMP = { x: 20, y: 9.6, out: 2 } as const;
/** 平貼在牆上的霓虹：中心在 x 40、y 18，燈管離牆 1 ft。 */
const FLAT = { x: 40, y0: 13, y1: 23, half: 2 } as const;
/** 街角的直立招牌：垂直於牆，兩面都有字（關卡座標）。 */
const BLADE = { x: -8.7, half: 1.3, z0: 86.9, z1: 87.9, y0: 12, y1: 24 } as const;

export const STORE_ALLEY_LIGHTS: readonly LightPanel[] = [
  // 後門上面的大燈。
  { at: [STORE_ALLEY_X + LAMP.out, LAMP.y, STORE.front - LAMP.x], facing: 'down', size: [1.6, 1.6], color: 0xffb765, strength: 1.6 },
  { at: [-9.3, 18, STORE.front - FLAT.x], facing: 90, size: [4, 10], color: 0xff2a18, strength: 0.9 },
  // 平貼的霓虹照亮它四周的磚。
  { at: [-8.3, 18, STORE.front - FLAT.x], facing: 270, size: [6, 11], color: 0xff2a18, strength: 0.3 },
  { at: [BLADE.x, 18, BLADE.z1], facing: 180, size: [2.6, 12], color: 0xff3a1c, strength: 0.6 },
  { at: [BLADE.x, 18, BLADE.z0], facing: 0, size: [2.6, 12], color: 0xff3a1c, strength: 0.6 },
];

/** 一樓：兩扇鐵窗、後門；樓上：五扇上下拉的窗。 */
const LOWER: readonly Sash[] = [
  { x0: 6.3, x1: 9.5, y0: 4.6, y1: 8.4, life: 'frosted', frame: FRAME, bright: 0.6 },
  { x0: 33.4, x1: 36.4, y0: 4.6, y1: 8.4, life: 'dark', frame: FRAME },
];
const UPPER: readonly Sash[] = [
  { x0: 8, x1: 11, y0: 15.4, y1: 20.6, life: 'curtain', frame: FRAME },
  { x0: 14.4, x1: 17.4, y0: 15.4, y1: 20.6, life: 'tv', frame: FRAME },
  { x0: 25, x1: 28, y0: 15.4, y1: 20.6, life: 'blind', frame: FRAME },
  { x0: 32.4, x1: 35.4, y0: 15.4, y1: 20.6, life: 'dark', frame: FRAME },
  { x0: 44, x1: 46.8, y0: 15.4, y1: 20.6, life: 'dark', frame: FRAME },
];
/** 後來用不同的磚封起來的窗。 */
const BRICKED: Opening = [26, 29, 3.4, 8.2];

/** 直的管子：接頭與固定在牆上的鐵片。 */
function riser(parts: AlleyParts, x: number, radius: number, [y0, y1]: readonly [number, number], color: number, detail: VehicleDetail, joints: readonly number[] = []): void {
  const [out, sides] = [radius + 0.02, detail === 'low' ? (radius > 0.13 ? 6 : 4) : 10];
  parts.metal.push(tube(radius, radius, y1 - y0, x, y0, out, color, sides));
  // 細管的接頭 low 不畫。
  for (const y of detail === 'low' && radius < 0.13 ? [] : joints) {
    parts.metal.push(tube(radius * 1.32, radius * 1.32, radius * 2, x, y, out, shade(color, 0.9), sides));
  }
  if (detail === 'high') {
    for (let y = Math.max(1.4, y0 + 0.6); y < y1; y += 4.7) {
      parts.metal.push(only(block(x - radius * 1.9, x + radius * 1.9, y, y + 0.09, 0, out + radius * 0.4, shade(color, 0.72)), 'front', 'left', 'right', 'up', 'down'));
    }
  }
}

/** 磚牆本身：開口、後來補過的磚、蓋掉塗鴉的幾塊油漆、牆腳的水泥。 */
function brickwork(parts: AlleyParts, detail: VehicleDetail, rng: Rng): void {
  const stain = streaks(detail);
  const openings: Opening[] = [...[...LOWER, ...UPPER].map(({ x0, x1, y0, y1 }): Opening => [x0, x1, y0, y1]), BRICKED, [DOOR.x0, DOOR.x1, -0.15, DOOR.head]];
  parts.brick.push(wall([0, LENGTH, -0.15, STORE.top - 0.5], 0, BRICK, openings, DOOR.deep), panel(...BRICKED, -0.14, 0x9a6a52));
  // 補過的磚：顏色差一點的幾塊。
  for (let patch = 0; patch < 13; patch += 1) {
    const [x, y] = [1 + rng() * (LENGTH - 5), 1 + rng() * 21];
    const [wide, tall] = [0.8 + 2.4 * rng(), 0.6 + 2 * rng()];
    if (!openings.some(([a, b, c, d]) => x < b + 0.3 && x + wide > a - 0.3 && y < d + 0.3 && y + tall > c - 0.3)) {
      parts.brick.push(panel(x, x + wide, y, y + tall, 0.008, shade(BRICK, 0.78 + 0.5 * rng())));
    }
  }
  // 蓋掉塗鴉的油漆：一塊疊一塊，沒有一塊顏色對得上；都在窗戶底下。
  const paints = [
    [23.9, 31.2, 3, 0x9b9384],
    [29.8, 38.6, 4.2, 0x85877f],
    [37.9, 45.2, 5.1, 0x9b9384],
    [1.2, 5.6, 4.8, 0x7e7468],
  ] as const;
  for (const [index, [x0, x1, top, color]] of paints.entries()) {
    parts.brick.push(panel(x0, x1, 0.5, top, 0.012 + 0.005 * index, color));
  }
  parts.stone.push(only(block(-0.05, DOOR.x0 - 0.35, -0.15, 0.55, 0, 0.27, 0x77736a), 'front', 'left', 'right', 'up'), only(block(DOOR.x1 + 0.35, LENGTH, -0.15, 0.55, 0, 0.27, 0x77736a), 'front', 'left', 'right', 'up'));
  // 樓上的腰線與女兒牆的壓頂；壓頂底下往下流的黑水痕。
  parts.stone.push(only(block(0, LENGTH, 13.1, 13.6, 0, 0.22, STONE), 'front', 'up', 'down', 'right'), only(block(-0.2, LENGTH, STORE.top - 0.5, STORE.top, -1, 0.26, STONE), 'front', 'back', 'up', 'down', 'right'));
  for (let x = 3; x < LENGTH; x += 6) {
    parts.stains.push(stain(x, 5.6, STORE.top - 0.52, 7, 6.5, 0.003, Math.round(x * 17)), stain(x, 5.6, 13.08, 6, 3.4, 0.003, Math.round(x * 29)));
  }
  for (const [x, wide] of [...spans(0, DOOR.x0 - 0.1, 6), ...spans(DOOR.x1 + 0.1, LENGTH, 6)]) {
    parts.stains.push(damp(detail)(x, wide, 0.5, 2.1, 9, 0.02, Math.round(x * 41)));
  }
}

/** 後門：退進牆裡的鐵門、上面透光的氣窗、門檻與門楣，掛著的鎖。 */
function backDoor(parts: AlleyParts, lampsLit: boolean, detail: VehicleDetail): void {
  const stain = streaks(detail);
  const { x0, x1, top, head, deep } = DOOR;
  const z = -deep;
  const paint = 0x3f5148;
  const frame = 0x2f3331;
  parts.metal.push(
    only(block(x0 + 0.18, x1 - 0.18, 0.35, top, z, z + 0.12, paint), 'front'),
    ...[x0, x1 - 0.2].map((x) => only(block(x, x + 0.2, 0.2, head, z, z + 0.24, frame), 'front', 'left', 'right')),
    ...[top, head - 0.16].map((y) => only(block(x0, x1, y, y + 0.2, z, z + 0.24, frame), 'front', 'up', 'down')),
    // 踢腳板、把手的鐵片、掛鎖的搭扣。
    only(block(x0 + 0.3, x1 - 0.3, 0.45, 1.5, z + 0.12, z + 0.145, 0x7d8381), 'front', 'up'),
    only(block(x1 - 0.72, x1 - 0.42, 3.2, 4.1, z + 0.12, z + 0.15, 0x8a8f8d), 'front', 'left', 'right', 'up', 'down'),
    only(block(x1 - 0.95, x1 - 0.12, 4.5, 4.68, z + 0.12, z + 0.17, 0x73716b), 'front', 'up', 'down'),
    ...[1.2, 3.8, 6.3].map((y) => only(block(x0 + 0.12, x0 + 0.26, y, y + 0.36, z + 0.12, z + 0.2, 0x55595a), 'front', 'left', 'right', 'up', 'down')),
  );
  parts.trim.push(
    bar([x1 - 0.57, 3.42, z + 0.15], [x1 - 0.57, 3.42, z + 0.3], 0.07, 0x9aa09f),
    bar([x1 - 0.57, 3.42, z + 0.29], [x1 - 0.95, 3.42, z + 0.29], 0.08, 0x9aa09f),
    only(block(x1 - 0.42, x1 - 0.22, 4.18, 4.44, z + 0.14, z + 0.26, 0xa88b45), 'front', 'left', 'right', 'up', 'down'),
    // 門板中間壓出來的兩格。
    ...[[1.85, 3.0], [4.95, 6.75]].map(([a = 0, b = 0]) => panel(x0 + 0.62, x1 - 0.62, a, b, z + 0.124, shade(paint, 0.8))),
  );
  const [glassLow, glassHigh] = [top + 0.22, head - 0.18];
  const by = lampsLit ? 1 : 0.2;
  parts.inside.push(glowPanel(x0 + 0.2, x1 - 0.2, glassLow, glassHigh, z + 0.05, [0.5 * by, 0.27 * by, 0.09 * by], [0.95 * by, 0.54 * by, 0.19 * by]));
  const bars = detail === 'low' ? 4 : 7;
  for (let index = 1; index < bars; index += 1) {
    const x = x0 + ((x1 - x0) * index) / bars;
    parts.rust.push(only(bar([x, glassLow - 0.05, z + 0.16], [x, glassHigh + 0.05, z + 0.16], 0.05, 0x2b2725), 'left', 'right', 'up', 'down'));
  }
  parts.stone.push(
    only(block(x0 - 0.3, x1 + 0.3, -0.15, 0.32, z - 0.1, 0.32, 0x8d887c), 'front', 'left', 'right', 'up'),
    only(block(x0 - 0.45, x1 + 0.45, head, head + 0.55, -0.4, 0.3, STONE), 'front', 'left', 'right', 'up', 'down'),
  );
  parts.stains.push(stain((x0 + x1) / 2, x1 - x0 + 0.8, head + 0.53, 6, 0.5, 0.276, 77));
  // 門旁邊：對講機、磨得發亮的門柱護角。
  parts.trim.push(
    only(block(x1 + 0.5, x1 + 0.86, 4.35, 5, 0, 0.12, 0x8f9391), 'front', 'left', 'right', 'up', 'down'),
    panel(x1 + 0.56, x1 + 0.8, 4.68, 4.92, 0.124, 0x2d3032),
    only(block(x1 + 0.62, x1 + 0.74, 4.46, 4.58, 0.12, 0.15, 0xa3312a), 'front', 'up', 'down', 'left', 'right'),
  );
  for (const x of [x0 - 0.02, x1 - 0.18]) {
    parts.metal.push(only(block(x, x + 0.2, 0.32, 4.4, -0.2, 0.025, 0x8a7a3a), 'front', 'left', 'right', 'up'));
  }
}

/** 電表、兩扇門的配電箱，與它們上下的管子。 */
function electrics(parts: AlleyParts, detail: VehicleDetail): void {
  const gray = 0x858d89;
  const low = detail === 'low';
  const sides = low ? 11 : 16;
  const can = (x0: number, x1: number, y0: number, y1: number, out: number, color: number): void => {
    parts.metal.push(only(block(x0, x1, y0, y1, 0, out, color), 'front', 'left', 'right', 'up', 'down'));
  };
  // 四個電表排成兩列：底箱、圓座、玻璃罩、裡面的數字盤。
  can(11.2, 14.6, 6.35, 6.75, 0.3, gray);
  for (const x of [12, 13.8]) {
    for (const y of [3, 4.75]) {
      can(x - 0.5, x + 0.5, y, y + 1.45, 0.17, shade(gray, 1.08));
      parts.trim.push(turned(low ? [[0.34, 0], [0.31, 0.1]] : [[0.34, 0], [0.34, 0.09], [0.29, 0.1]], 0, 0, 0, 0x9da3a0, sides).rotateX(Math.PI / 2).translate(x, y + 0.95, 0.17));
      parts.enamel.push(turned(low ? [[0.28, 0], [0.22, 0.08], [0.01, 0.1]] : [[0.28, 0], [0.27, 0.06], [0.2, 0.09], [0.01, 0.1]], 0, 0, 0, 0x232a2c, sides).rotateX(Math.PI / 2).translate(x, y + 0.95, 0.24));
      parts.matte.push(panel(x - 0.13, x + 0.13, y + 0.98, y + 1.09, 0.345, 0xb9beb4), panel(x - 0.36, x + 0.36, y + 0.16, y + 0.38, 0.172, 0xc9c5b2));
    }
  }
  riser(parts, 12, 0.07, [0.55, 3], PIPE, detail);
  riser(parts, 13.8, 0.07, [0.55, 3], PIPE, detail);
  riser(parts, 12.9, 0.12, [6.75, STORE.top + 3.2], PIPE, detail, [9.5, 14.5, 19.5]);
  // 進線的彎頭。
  parts.metal.push(pipe(bent([[12.9, STORE.top + 3.1, 0.14], [12.9, STORE.top + 3.9, 0.14], [12.9, STORE.top + 3.6, 0.8]], 0.4, 3), 0.13, PIPE, detail === 'low' ? 5 : 9));
  // 兩扇門的配電箱：門縫、把手、黃色的警告牌。
  can(15.3, 17.5, 2.5, 5.5, 0.3, 0x6f7a75);
  for (const [a, b] of [[15.36, 16.38], [16.42, 17.44]] as const) {
    parts.metal.push(only(block(a, b, 2.56, 5.44, 0.3, 0.335, 0x7b8781), 'front', 'left', 'right', 'up', 'down'));
  }
  parts.trim.push(
    only(block(16.18, 16.3, 3.8, 4.4, 0.32, 0.345, 0x24282a), 'front', 'left', 'right'),
    polygons([[new Vector3(16.72, 4.55, 0.338), new Vector3(17.18, 4.55, 0.338), new Vector3(16.95, 4.95, 0.338)]], 0xc7a22c),
    panel(16.92, 16.98, 4.62, 4.82, 0.34, 0x1c1c1a),
  );
  for (const [x, radius] of [[15.7, 0.09], [16.1, 0.06], [17.1, 0.09]] as const) {
    riser(parts, x, radius, [5.5, 11.05], PIPE, detail, [8.4]);
  }
  riser(parts, 16.4, 0.11, [0.55, 2.5], PIPE, detail);
}

/** 沿著牆橫走的電線管、門邊的一束直管、落水管、排煙管。 */
function pipework(parts: AlleyParts, detail: VehicleDetail): void {
  const stain = streaks(detail);
  const sides = detail === 'low' ? 4 : 9;
  const conduit = (points: readonly Point[], radius: number, color = PIPE): void => {
    parts.metal.push(pipe(detail === 'low' ? points : bent(points, 0.35, 4), radius, color, sides));
  };
  conduit([[11.4, 11.15, 0.1], [23.6, 11.15, 0.1]], 0.07);
  conduit([[11.4, 11.38, 0.1], [23.2, 11.38, 0.1]], 0.05, 0x5d6365);
  conduit([[22.3, 0.6, 0.09], [22.3, 11.15, 0.09]], 0.06);
  conduit([[21.95, 5, 0.07], [21.95, 10.4, 0.07], [20.3, 10.4, 0.07], [20.3, 11, 0.07]], 0.04, 0x5d6365);
  for (const [x, y] of [[13.4, 11.15], [18.6, 11.15], [22.3, 11.15]] as const) {
    parts.metal.push(only(block(x - 0.22, x + 0.22, y - 0.22, y + 0.26, 0, 0.24, 0x7d8482), 'front', 'left', 'right', 'up', 'down'));
  }
  // 接到平貼的霓虹。
  conduit([[23.6, 11.15, 0.1], [24.2, 11.15, 0.1], [24.2, 12.6, 0.1], [36.9, 12.6, 0.1], [38.2, 12.6, 0.1], [38.2, 13.2, 0.1]], 0.05);
  // 鑄鐵的落水管與糞管：一粗一細，接頭一節一節。
  riser(parts, 22.95, 0.14, [0.3, STORE.top - 1.4], 0x4e4a45, detail, [1.1, 6, 11.6, 17.2]);
  riser(parts, 23.42, 0.1, [0.3, STORE.top + 1.6], 0x5c5148, detail, [2.6, 8.2, 14]);
  parts.metal.push(only(block(22.45, 23.45, STORE.top - 1.5, STORE.top - 0.7, 0, 0.6, 0x4e4a45), 'front', 'left', 'right', 'up', 'down'));
  riser(parts, 1.2, 0.14, [0.4, STORE.top - 1.4], 0x4e4a45, detail, [1.2, 7, 13.8, 19.6]);
  parts.metal.push(only(block(0.75, 1.65, STORE.top - 1.5, STORE.top - 0.7, 0, 0.6, 0x4e4a45), 'front', 'left', 'right', 'up', 'down'));
  parts.stains.push(stain(22.95, 1.4, 12, 5, 9, 0.004, 611), stain(1.2, 1.3, 12.5, 5, 8, 0.004, 233), stain(23.3, 1.3, 2.4, 5, 2.2, 0.006, 87));
  // 瓦斯管：黃的，從地面上來，彎進牆裡。
  conduit([[46.6, 0.4, 0.12], [46.6, 3.1, 0.12], [45.8, 3.1, 0.12]], 0.09, 0xa98f3b);
  parts.metal.push(roller(0.16, 0.12, 46.6, 1.7, 0.16, 0x8d3a2c));

  // 廚房的排煙管：鍍鋅鐵皮的方管一路上到屋頂，轉角與接縫有框；底下是油垢。
  const tin = 0x8d9293;
  const [x0, x1, out] = [29.4, 30.64, 1.15];
  parts.metal.push(only(block(x0, x1, 9.4, STORE.top + 2, 0.12, out, tin), 'front', 'left', 'right', 'down', 'up'), only(block(x0 - 0.1, x1 + 0.1, 8.5, 9.4, 0, out + 0.1, shade(tin, 0.86)), 'front', 'left', 'right', 'down', 'up'));
  for (let y = 11.6; y < STORE.top + 2; y += detail === 'low' ? 5.2 : 2.6) {
    parts.metal.push(only(block(x0 - 0.05, x1 + 0.05, y, y + 0.1, 0.08, out + 0.05, shade(tin, 0.8)), 'front', 'left', 'right', 'up', 'down'));
  }
  parts.metal.push(tube(0.75, 0.5, 0.8, (x0 + x1) / 2, STORE.top + 2, 0.62, tin, sides * 2), tube(0.3, 0.8, 0.45, (x0 + x1) / 2, STORE.top + 2.9, 0.62, shade(tin, 0.85), sides * 2));
  parts.stains.push(stain(30, 1.8, 8.6, 7, 6.4, 0.016, 991), stain(30.02, 1.1, 21, 4, 8, out + 0.004, 992));
  louver(parts, 34.9, 9.6, 0, 1.8, 1.4, 0x7a7f7d, detail);
  // 門上的監視器。
  parts.trim.push(only(block(24.75, 25.05, 10.2, 10.5, 0, 0.3, 0xb9bab4), 'front', 'left', 'right', 'up', 'down'), bar([24.9, 10.3, 0.3], [24.62, 10.05, 0.95], 0.26, 0xc9cac3));
  parts.enamel.push(tinted(new SphereGeometry(0.1, 8, 6).translate(24.6, 10.03, 0.98), 0x0c0d0f));
}

/** 招牌的鐵盒側面：順著輪廓（逆時針）一段一段，前後厚 deep。 */
function rim(outline: readonly (readonly [number, number])[], z: number, deep: number, color: number): BufferGeometry {
  return polygons(
    outline.map(([ax, ay], index) => {
      const [bx, by] = outline[(index + 1) % outline.length] ?? [ax, ay];
      return [new Vector3(ax, ay, z), new Vector3(ax, ay, z - deep), new Vector3(bx, by, z - deep), new Vector3(bx, by, z)];
    }),
    color,
  );
}

/** 平滑地穿過每一點的封閉曲線（Catmull–Rom）。 */
function smooth(points: readonly (readonly [number, number])[], steps: number, closed: boolean): (readonly [number, number])[] {
  const count = points.length;
  const at = (index: number): readonly [number, number] => points[closed ? (index + count) % count : Math.min(Math.max(index, 0), count - 1)] ?? [0, 0];
  const list: (readonly [number, number])[] = [];
  for (let index = 0; index < (closed ? count : count - 1); index += 1) {
    const [a, b, c, d] = [at(index - 1), at(index), at(index + 1), at(index + 2)];
    for (let step = 0; step < steps; step += 1) {
      const t = step / steps;
      const blend = (p: number, q: number, r: number, s: number): number => 0.5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - s) * t * t + (3 * q - p - 3 * r + s) * t * t * t);
      list.push([blend(a[0], b[0], c[0], d[0]), blend(a[1], b[1], c[1], d[1])]);
    }
  }
  return closed ? list : [...list, at(count - 1)];
}

/** 站著的知更鳥，臉朝街上（本地的左邊）；原點在腳下。 */
function robin(x: number, y: number, detail: VehicleDetail): { readonly body: Tube[]; readonly accent: Tube[] } {
  const steps = detail === 'low' ? 1 : 3;
  const move = (points: readonly (readonly [number, number])[]): (readonly [number, number])[] => points.map(([px, py]) => [x + px, y + py] as const);
  const line = (points: readonly (readonly [number, number])[], closed = false): Tube => ({ points: smooth(move(points), steps, closed), closed });
  return {
    body: [
      line([[-1.2, 3.35], [-0.98, 3.75], [-0.62, 3.95], [-0.22, 3.72], [0.2, 3.1], [0.72, 2.42], [1.12, 1.78], [1.68, 0.98], [1.42, 0.74], [0.82, 1.16], [0.3, 0.8], [-0.35, 0.76], [-0.92, 1.12], [-1.2, 1.8], [-1.16, 2.6]], true),
      line([[-0.28, 2.5], [0.18, 2.22], [0.66, 1.72], [1, 1.36], [0.46, 1.42], [-0.02, 1.66], [-0.3, 2.06]], true),
    ],
    accent: [
      { points: move([[-1.2, 3.62], [-1.66, 3.42], [-1.2, 3.26]]) },
      { points: move([[-0.24, 0.72], [-0.3, 0.12], [-0.62, 0.04]]) },
      { points: move([[0.16, 0.76], [0.12, 0.12], [-0.18, 0.04]]) },
      { points: move([[-0.86, 3.5], [-0.78, 3.58], [-0.7, 3.5], [-0.78, 3.42]]), closed: true },
    ],
  };
}

/** 圓角的牌子在這個高度往內縮多少；fromEnd 是離上緣或下緣多遠。 */
function roundedInset(fromEnd: number, corner: number): number {
  const from = Math.max(0, corner - fromEnd);
  return corner - Math.sqrt(Math.max(0, corner * corner - from * from));
}

/** 平貼的那一面：知更鳥、DELI、指向街上的箭頭，外面一圈圓角的框。 */
function flatNeon(parts: AlleyParts, lampsLit: boolean, detail: VehicleDetail): void {
  const stain = streaks(detail);
  const { x, y0, y1, half } = FLAT;
  const [back, z, tubeZ] = [0.2, 0.72, 0.86];
  const paint = 0x2c2b2a;
  const { body, accent } = robin(x + 0.05, y0 + 5.35, detail);
  const word = wordTubes(signText('narrow_alley', 'DELI'), x, y0 + 3.4, 1.35, 0.32, detail);
  const arrow: Tube[] = [{ points: [[x + 1.35, y0 + 2.7], [x + 1.35, y0 + 1.55], [x - 0.9, y0 + 1.55]] }, { points: [[x - 0.7, y0 + 2.25], [x - 1.4, y0 + 1.55], [x - 0.7, y0 + 0.85]] }];
  const border = frameTube(x - half + 0.2, x + half - 0.2, y0 + 0.2, y1 - 0.2, 0.55, detail);
  const red = [...body, ...(detail === 'low' ? word : word.flatMap((line) => doubled(line, 0.065))), border];
  const corner = 0.42;
  const inset = (y: number): number => roundedInset(Math.min(y - y0, y1 - y), corner);
  parts.inside.push(litFace([...red, ...arrow], [y0, y1], (y) => [x - half + inset(y), x + half - inset(y)], z, paint, 'red', lampsLit, detail));
  parts.metal.push(rim(frameTube(x - half, x + half, y0, y1, corner, detail).points, z + 0.03, z - back, 0x3a3836));
  glassTubes(parts, red, tubeZ, detail === 'low' ? 0.062 : 0.052, 'red', lampsLit, detail);
  glassTubes(parts, [...accent, ...arrow], tubeZ, 0.05, 'amber', lampsLit, detail);
  // 架在牆上的角鋼與變壓器。
  for (const y of [y0 + 1.4, y1 - 1.4]) {
    parts.rust.push(only(block(x - half - 0.25, x + half + 0.25, y - 0.1, y + 0.1, 0, back, 0x4b4744), 'front', 'up', 'down', 'left', 'right'));
  }
  transformerBox(parts, x + half + 0.9, y1 - 1.6, 0, [[x + half - 0.4, y1 - 1.2, 0.3], [x + half + 0.4, y1 - 1.2, 0.3]], detail);
  parts.stains.push(stain(x, 3.6, y0, 7, 5, 0.01, 1501));
}

/** 街角的直立招牌：兩面都是一個一個往下排的字。place 會把這一面轉到定位。 */
function bladeFace(parts: AlleyParts, text: string, sign: number, lampsLit: boolean, detail: VehicleDetail): void {
  const { half, y0, y1 } = BLADE;
  const letters = [...text];
  const pitch = (y1 - y0 - 1.5) / letters.length;
  const tubes = letters.flatMap((letter, index) => letterAt(letter, 0, y1 - 0.75 - (index + 1) * pitch + 0.2, pitch - 0.42, detail, true).tubes);
  const border = frameTube(-half + 0.18, half - 0.18, y0 + 0.2, y1 - 0.2, 0.6, detail);
  const corner = 0.72;
  const inset = (y: number): number => roundedInset(Math.min(y - y0, y1 - y), corner);
  const lines = detail === 'low' ? tubes : tubes.flatMap((line) => doubled(line, 0.075));
  parts.inside.push(litFace([...lines, border], [y0, y1], (y) => [-half + inset(y), half - inset(y)], -0.2, 0x31413f, 'red', lampsLit, detail));
  glassTubes(parts, [...lines, border], -0.07, detail === 'low' ? 0.066 : 0.055, 'red', lampsLit, detail);
  if (sign > 0) {
    parts.metal.push(rim(frameTube(-half, half, y0, y1, corner, detail).points, -0.17, BLADE.z1 - BLADE.z0 - 0.34, 0x3b4b48));
  }
}

function bladeSign(parts: AlleyParts, lampsLit: boolean, detail: VehicleDetail): void {
  const text = signText('narrow_alley', 'MARKET');
  place(parts, 0, BLADE.x, BLADE.z1, (side) => bladeFace(side, text, 1, lampsLit, detail));
  place(parts, Math.PI, BLADE.x, BLADE.z0, (side) => bladeFace(side, text, -1, lampsLit, detail));
  // 三支穿進牆裡的鐵臂、斜拉到屋頂的兩根鋼索、招牌背後的變壓器。
  const z = (BLADE.z0 + BLADE.z1) / 2;
  const wallX = STORE_ALLEY_X;
  for (const y of [12.8, 18, 23.2]) {
    parts.rust.push(only(block(wallX, BLADE.x - BLADE.half + 0.1, y - 0.12, y + 0.12, z - 0.12, z + 0.12, 0x3f3b38), 'front', 'back', 'up', 'down'), only(block(wallX, wallX + 0.08, y - 0.3, y + 0.3, z - 0.3, z + 0.3, 0x3f3b38), 'right', 'front', 'back', 'up', 'down'));
  }
  for (const dz of [-3.4, 3.4]) {
    parts.trim.push(only(bar([-7.7, BLADE.y1 - 0.1, z], [wallX, STORE.top - 0.6, z + dz], 0.05, 0x2d2f30), 'left', 'right', 'up', 'down'));
  }
}

/** 防火梯與後門的大燈伸到巷子上面：擋鏡頭的方塊，鏡頭才不會停在裡面。 */
const ESCAPE = { lower: [6.9, 18.5, 14], upper: [6.9, 11.9, 22.2] } as const;
export const STORE_ALLEY_BLOCKS: readonly BuildingBlock[] = [
  { x0: STORE_ALLEY_X, x1: -6.4, back: STORE.front - ESCAPE.lower[1] - 0.4, front: STORE.front - ESCAPE.lower[0] + 0.4, base: 10.4, top: STORE.top },
  { x0: STORE_ALLEY_X, x1: -7.1, back: STORE.front - LAMP.x - 1.7, front: STORE.front - LAMP.x + 1.7, base: 9.2, top: 11.4 },
];

/** 整面牆。 */
export function cornerAlley(parts: AlleyParts, lampsLit: boolean, detail: VehicleDetail, rng: Rng): void {
  place(parts, EAST, STORE_ALLEY_X, STORE.front, (side) => {
    brickwork(side, detail, rng);
    for (const sash of [...LOWER, ...UPPER]) {
      sashWindow(side, sash, lampsLit, detail, rng);
      sillAndHead(side, sash.x0, sash.x1, sash.y0, sash.y1, STONE, detail);
    }
    sillAndHead(side, BRICKED[0], BRICKED[1], BRICKED[2], BRICKED[3], STONE, detail, 0.12);
    for (const { x0, x1, y0, y1 } of LOWER) {
      windowBars(side, x0, x1, y0, y1, detail);
    }
    windowUnit(side, 33.9, 15.64, detail);
    windowUnit(side, 45.4, 15.64, detail);
    backDoor(side, lampsLit, detail);
    domeLamp(side, LAMP.x, LAMP.y, LAMP.out, 0.95, [2.6, 1.6, 0.62], lampsLit, detail, 0x2f4238);
    electrics(side, detail);
    pipework(side, detail);
    fireEscape(side, ESCAPE.lower, ESCAPE.upper, STORE.top, detail);
    flatNeon(side, lampsLit, detail);
  });
  bladeSign(parts, lampsLit, detail);
}
