// 後巷西側北段（alleyWest.ts）：一層的磚造倉庫，與它後面高一截的一段。靠巷子的是捲門、鐵門、高處的鋼窗與一盞壁燈；
// 朝南那一面在圍籬上面看得到。朝東的牆做成朝 +Z：本地 x 是從 z −44 往北數的英尺，z = 0 是牆面（關卡的 x −10.3）。單位是英尺。
import { Vector3 } from 'three';
import type { Rng } from '../core/rng';
import { signText } from '../level/environmentSigns';
import type { LightPanel } from '../render/lightBake';
import type { VehicleDetail } from '../render/quality';
import { EAST, bent, place, streaks, type AlleyParts } from './alleyKit';
import { glowPanel } from './alleyWindows';
import { glowing } from './interiorKit';
import { bar, block, only, type Point } from './partShapes';
import { lettering } from './signLetters';
import { airConditioner, louver, MEMBRANE, panel, roofVent, tube, wall, type BuildingBlock, type Opening } from './storefrontKit';
import { pipe } from './tubes';
import { mixed, polygons, shade } from './victorianHouse';

const WALL_X = -10.3;
const [FRONT_Z, LENGTH, TALL_LENGTH] = [-44, 40, 16];
const [TOP, TALL_TOP] = [15, 24];
export const WAREHOUSE: readonly BuildingBlock[] = [
  { x0: -70, x1: WALL_X, back: FRONT_Z - LENGTH, front: FRONT_Z, top: TOP },
  { x0: -70, x1: WALL_X, back: FRONT_Z - LENGTH - TALL_LENGTH, front: FRONT_Z - LENGTH, top: TALL_TOP },
];
/** 壁燈：燈面在牆外 0.4 ft，光從牆外 1.1 ft 往下照。 */
const PACK = { x: 13, y: 11.8 } as const;
export const WAREHOUSE_LIGHTS: readonly LightPanel[] = [
  { at: [WALL_X + 1.1, PACK.y + 0.2, FRONT_Z - PACK.x], facing: 'down', size: [1, 1], color: 0xd6f0de, strength: 1.4 },
];

const BRICK = 0x94674f;
const COPING = 0x9b9284;
const STEEL = 0x5d6562;
const LOADING = { x0: 17.6, x1: 28.4, top: 10.2 } as const;
const DOOR = { x0: 11.3, x1: 14.7, top: 7.3 } as const;
/** 高處的鋼窗：左、右、下、上，裡面有沒有燈。 */
const WINDOWS = [
  [2.4, 8.8, 7.6, 12.2, true],
  [31.2, 38.4, 7.6, 12.2, false],
] as const;

/** 鋼窗：一格一格的玻璃，有的塗白、有的換成木板或破了；中間兩格可以往外推。 */
function steelSash(parts: AlleyParts, [x0, x1, y0, y1, lit]: readonly [number, number, number, number, boolean], z: number, lampsLit: boolean, detail: VehicleDetail, rng: Rng): void {
  const [columns, rows] = [Math.round((x1 - x0) / 1.6), 3];
  const [wide, tall] = [(x1 - x0) / columns, (y1 - y0) / rows];
  const by = lampsLit ? 1 : 0.2;
  for (let column = 0; column < columns; column += 1) {
    for (let row = 0; row < rows; row += 1) {
      const [a, c] = [x0 + column * wide, y0 + row * tall];
      const fate = rng();
      if (fate < 0.1) {
        parts.matte.push(panel(a, a + wide, c, c + tall, z + 0.01, mixed(0x8a6c46, 0x6d5335, rng())));
      } else if (fate < 0.24) {
        parts.matte.push(panel(a, a + wide, c, c + tall, z, mixed(0x9ba39d, 0x77807b, rng())));
      } else if (lit) {
        // 髒的玻璃：每一格不一樣亮，愈往下愈暗；下面一排看得到堆著的箱子。
        const tone = by * (0.35 + 0.4 * rng()) * (0.3 + 0.35 * row);
        const next = tone * (row === 2 ? 1.5 : 1.25);
        parts.inside.push(glowPanel(a, a + wide, c, c + tall, z, [0.3 * tone, 0.46 * tone, 0.36 * tone], [0.36 * next, 0.54 * next, 0.42 * next]));
        if (row === 0) {
          const [left, high] = [a + wide * 0.3 * rng(), tall * (0.35 + 0.45 * rng())];
          parts.inside.push(glowPanel(left, a + wide * (0.7 + 0.3 * rng()), c, c + high, z + 0.01, [0.012 * by, 0.018 * by, 0.014 * by]));
        } else if (row === 2 && column % 2 === 0) {
          parts.inside.push(glowPanel(a + wide * 0.1, a + wide * 0.95, c + tall * 0.6, c + tall * 0.66, z + 0.01, [1.5 * by, 1.9 * by, 1.6 * by]));
        }
      } else {
        parts.enamel.push(panel(a, a + wide, c, c + tall, z, 0x0a0e10));
      }
    }
  }
  const muntin = (a: number, b: number, c: number, d: number, out: number): void => {
    parts.trim.push(only(block(a, b, c, d, z, z + out, STEEL), 'front', ...(detail === 'low' ? [] : (['left', 'right', 'up', 'down'] as const))));
  };
  for (let column = 1; column < columns; column += 1) {
    muntin(x0 + column * wide - 0.045, x0 + column * wide + 0.045, y0, y1, 0.08);
  }
  for (let row = 1; row < rows; row += 1) {
    muntin(x0, x1, y0 + row * tall - 0.045, y0 + row * tall + 0.045, 0.08);
  }
  muntin(x0, x0 + 0.14, y0, y1, 0.14);
  muntin(x1 - 0.14, x1, y0, y1, 0.14);
  muntin(x0, x1, y0, y0 + 0.14, 0.14);
  muntin(x0, x1, y1 - 0.14, y1, 0.14);
  // 往外推的那一片：粗一點的框。
  const [a, b] = [x0 + wide, x1 - wide];
  for (const [c, d, e, f] of [[a, a + 0.16, y0 + tall, y1 - tall], [b - 0.16, b, y0 + tall, y1 - tall], [a, b, y0 + tall, y0 + tall + 0.14], [a, b, y1 - tall - 0.14, y1 - tall]] as const) {
    muntin(c, d, e, f, 0.17);
  }
  parts.stone.push(only(block(x0 - 0.3, x1 + 0.3, y0 - 0.36, y0, z, 0.2, COPING), 'front', 'left', 'right', 'up', 'down'));
  parts.trim.push(panel(x0 - 0.4, x1 + 0.4, y1, y1 + 0.5, 0.012, 0x7d5a45));
  parts.stains.push(streaks(detail)((x0 + x1) / 2, x1 - x0 + 0.6, y0 - 0.34, 9, 4.6, 0.02, Math.round(x0 * 37 + 5)));
}

/** 捲門：一條一條往外鼓的鐵片，下面一排凹掉、鏽掉；兩邊的軌道、上面的箱子、黃黑的護角。 */
function rollDoor(parts: AlleyParts, detail: VehicleDetail, rng: Rng): void {
  const stain = streaks(detail);
  const { x0, x1, top } = LOADING;
  const z = -0.32;
  const pitch = detail === 'low' ? 0.68 : 0.27;
  const count = Math.round((top - 0.2) / pitch);
  const faces: Vector3[][] = [];
  const colors: number[] = [];
  const paint = 0x7f8f8a;
  for (let slat = 0; slat < count; slat += 1) {
    const y = 0.2 + slat * pitch;
    const at = (x: number, up: number, out: number): Vector3 => new Vector3(x, y + up, z + out);
    faces.push([at(x0, 0, 0), at(x1, 0, 0), at(x1, pitch * 0.55, 0.06), at(x0, pitch * 0.55, 0.06)], [at(x0, pitch * 0.55, 0.06), at(x1, pitch * 0.55, 0.06), at(x1, pitch, 0), at(x0, pitch, 0)]);
    const tone = shade(mixed(paint, 0x6b4a36, Math.max(0, 0.55 - y * 0.16) * rng()), 0.92 + 0.14 * rng());
    colors.push(shade(tone, 0.82), tone);
  }
  parts.metal.push(polygons(faces, colors));
  parts.metal.push(
    only(block(x0, x1, 0, 0.22, z - 0.05, z + 0.1, 0x3d4341), 'front', 'up'),
    only(block(x0 - 0.35, x1 + 0.35, top, top + 1.15, -0.3, 0.3, shade(paint, 0.8)), 'front', 'left', 'right', 'up', 'down'),
    ...[x0 - 0.3, x1 - 0.02].map((x) => only(block(x, x + 0.32, 0, top, -0.32, 0.12, STEEL), 'front', 'left', 'right')),
  );
  // 門板上兩個把手與掛鎖。
  for (const x of [x0 + 2.6, x1 - 2.6]) {
    parts.trim.push(only(block(x - 0.35, x + 0.35, 1.3, 1.42, z + 0.08, z + 0.17, 0x33383a), 'front', 'up', 'down', 'left', 'right'));
  }
  // 護角：黃黑相間，撞得到處是黑印。
  const bands = detail === 'low' ? 4 : 8;
  for (const x of [x0 - 0.62, x1 + 0.3]) {
    for (let index = 0; index < bands; index += 1) {
      const y = 0.12 + (4 * index) / bands;
      parts.metal.push(only(block(x, x + 0.32, y, y + 4 / bands, 0, 0.27, index % 2 === 0 ? 0xb39a34 : 0x2a2a28), 'front', 'left', 'right', 'up'));
    }
  }
  parts.stains.push(stain((x0 + x1) / 2, x1 - x0, top + 1.1, 12, 4, 0.31, 331), stain((x0 + x1) / 2, x1 - x0, 3.4, 11, 3.2, z + 0.1, 337));
}

/** 員工進出的鐵門，與它上面的壁燈。 */
function staffDoor(parts: AlleyParts, lampsLit: boolean, detail: VehicleDetail): void {
  const { x0, x1, top } = DOOR;
  const [z, paint] = [-0.28, 0x63584a];
  parts.metal.push(
    ...[x0, x1 - 0.22].map((x) => only(block(x, x + 0.22, 0, top, z, 0.05, 0x3f4442), 'front', 'left', 'right')),
    only(block(x0, x1, top - 0.22, top, z, 0.05, 0x3f4442), 'front', 'down', 'up'),
    panel(x0 + 0.22, x1 - 0.22, 0.12, top - 0.22, z + 0.06, paint),
    only(block(x0 + 0.3, x1 - 0.3, 0.2, 1.3, z + 0.06, z + 0.09, 0x868b88), 'front', 'up'),
    only(block(x0 + 0.38, x0 + 0.68, 3.1, 4, z + 0.06, z + 0.1, 0x868b88), 'front', 'left', 'right', 'up', 'down'),
    only(block(x0 - 0.25, x1 + 0.25, top + 0.12, top + 0.24, 0, 0.9, 0x565c59), 'front', 'left', 'right', 'up', 'down'),
  );
  parts.trim.push(bar([x0 + 0.52, 3.5, z + 0.1], [x0 + 0.52, 3.5, z + 0.26], 0.07, 0xa0a5a2), bar([x0 + 0.52, 3.5, z + 0.25], [x0 + 0.9, 3.5, z + 0.25], 0.075, 0xa0a5a2));
  // 壁燈：斜的玻璃面。
  const outline = [[0, 0], [0.12, 0], [0.66, 0.3], [0.5, 0.85], [0, 0.85]] as const;
  const at = (side: number, index: number): Vector3 => {
    const [out, up] = outline[index] ?? [0, 0];
    return new Vector3(PACK.x + side * 0.6, PACK.y + up, out);
  };
  const strip = (from: number): Vector3[] => [at(-1, from), at(1, from), at(1, from + 1), at(-1, from + 1)];
  parts.trim.push(polygons([strip(2), strip(3), [0, 1, 2, 3, 4].map((index) => at(1, index)), [4, 3, 2, 1, 0].map((index) => at(-1, index))], 0x4b4f4d));
  parts.inside.push(glowing(polygons([strip(1)], 0xffffff), lampsLit ? [3.2, 3.9, 3.3] : [0.55, 0.62, 0.56]));
  const sides = detail === 'low' ? 5 : 8;
  parts.metal.push(tube(0.05, 0.05, 1.9, PACK.x, PACK.y + 0.85, 0.07, 0x767c7a, sides), tube(0.05, 0.05, 6.3, PACK.x + 2.6, 5.4, 0.07, 0x767c7a, sides));
  parts.metal.push(only(block(PACK.x + 2.2, PACK.x + 3, 3.7, 5.4, 0, 0.3, 0x79817d), 'front', 'left', 'right', 'up', 'down'), only(block(PACK.x + 2.98, PACK.x + 3.1, 4.4, 5, 0.1, 0.28, 0x9c3a2c), 'front', 'right', 'up', 'down'));
}

/** 靠巷子的整面牆：壁柱、開口、刷過的下半截、招牌、管子與女兒牆。 */
function alleyFace(parts: AlleyParts, lampsLit: boolean, detail: VehicleDetail, rng: Rng): void {
  const stain = streaks(detail);
  const openings: Opening[] = [
    ...WINDOWS.map(([x0, x1, y0, y1]): Opening => [x0, x1, y0, y1]),
    [LOADING.x0 - 0.02, LOADING.x1 + 0.02, -0.15, LOADING.top + 0.1],
    [DOOR.x0, DOOR.x1, -0.15, DOOR.top],
  ];
  parts.brick.push(wall([0, LENGTH, -0.15, TOP - 0.42], 0, BRICK, openings, 0.4));
  // 壁柱把牆分成四格。
  for (const [x0, x1] of [[0, 1.3], [9.9, 11], [29.3, 30.5], [38.8, LENGTH]] as const) {
    parts.brick.push(only(block(x0, x1, -0.15, TOP - 1.2, 0, 0.22, shade(BRICK, 0.94)), 'front', 'left', 'right', 'up'));
  }
  // 牆頂疊澀出來的兩排磚。
  parts.brick.push(only(block(0, LENGTH, TOP - 1.2, TOP - 0.85, 0, 0.16, shade(BRICK, 1.04)), 'front', 'down', 'up'), only(block(0, LENGTH, TOP - 0.85, TOP - 0.42, 0, 0.27, shade(BRICK, 0.96)), 'front', 'down', 'up'));
  parts.stone.push(only(block(-0.15, LENGTH, TOP - 0.42, TOP, -1, 0.36, COPING), 'front', 'back', 'up', 'down', 'left', 'right'));
  // 下半截刷過的灰綠漆，與蓋掉塗鴉的方塊。
  for (const [x0, x1, top, color] of [
    [1.3, 9.9, 4.9, 0x7f8c80],
    [14.95, 16.95, 5.3, 0x7f8c80],
    [30.5, 38.8, 5, 0x7f8c80],
    [3.1, 7.4, 4.1, 0xa6a08c],
    [31.6, 37.2, 5.8, 0x9aa09a],
  ] as const) {
    parts.brick.push(panel(x0, x1, color === 0x7f8c80 ? -0.1 : 1.1, top, color === 0x7f8c80 ? 0.008 : 0.014, color));
  }
  parts.stone.push(...[[1.3, 9.9], [30.5, 38.8]].map(([a = 0, b = 0]) => only(block(a, b, -0.15, 0.4, 0, 0.25, 0x77736a), 'front', 'up')));
  for (const window of WINDOWS) {
    steelSash(parts, window, -0.3, lampsLit, detail, rng);
  }
  rollDoor(parts, detail, rng);
  staffDoor(parts, lampsLit, detail);
  // 漆在白底上的字：舊了，沒有燈箱。
  const [a, b, low, high] = [18.2, 27.8, 11.75, 13.35];
  parts.trim.push(only(block(a, b, low, high, 0, 0.12, 0xc9c2ac), 'front', 'left', 'right', 'up', 'down'));
  for (const [y0, y1] of [[low + 0.08, low + 0.18], [high - 0.18, high - 0.08]] as const) {
    parts.trim.push(panel(a + 0.12, b - 0.12, y0, y1, 0.126, 0x9c3428));
  }
  parts.trim.push(lettering(signText('narrow_alley', 'DELIVERIES ONLY'), { x: (a + b) / 2, y: low + 0.36, z: 0.12, height: 0.88, depth: 0.02, color: 0x9c3428, tracking: 0.1 }, detail));
  parts.stains.push(stain((a + b) / 2, b - a, high, 9, 1.5, 0.13, 353));
  // 落水管、排風百葉、一條電線管。
  const sides = detail === 'low' ? 5 : 9;
  parts.metal.push(tube(0.15, 0.15, TOP - 1.4, 9.55, 0.2, 0.17, 0x55504a, sides), only(block(9.1, 10, TOP - 2, TOP - 1.25, 0, 0.55, 0x55504a), 'front', 'left', 'right', 'up', 'down'), tube(0.15, 0.15, TOP - 1.4, 30.95, 0.2, 0.17, 0x55504a, sides), only(block(30.5, 31.4, TOP - 2, TOP - 1.25, 0, 0.55, 0x55504a), 'front', 'left', 'right', 'up', 'down'));
  const conduit = (points: readonly Point[]): void => {
    parts.metal.push(pipe(bent(points, 0.3, detail === 'low' ? 1 : 3), 0.05, 0x767c7a, sides));
  };
  conduit([[PACK.x, 13.55, 0.07], [15.6, 13.55, 0.07], [15.6, 11.7, 0.07]]);
  louver(parts, 34.8, 13.1, 0, 2, 0.9, 0x7f8683, detail);
  // 女兒牆上往下流的柏油。
  for (let x = 1.2; x < LENGTH; x += 3.1) {
    parts.stains.push(stain(x, 2.9, TOP - 0.44, 5, 2.2 + 3.4 * rng(), 0.29, Math.round(x * 43 + 9)));
  }
}

/** 朝南的牆（圍籬上面露出來的那一截）、後面高一截的那一段、屋頂。 */
function rest(parts: AlleyParts, lampsLit: boolean, detail: VehicleDetail, rng: Rng): void {
  const stain = streaks(detail);
  // 朝南：關卡的 z = −44；本地 x 是關卡的 x。
  place(parts, 0, 0, FRONT_Z, (side) => {
    const windows = [[-31.2, -24.8, 8, 12.2, false], [-20.8, -14.4, 8, 12.2, true]] as const;
    side.brick.push(wall([-34, WALL_X, -0.1, TOP - 0.42], 0, BRICK, windows.map(([x0, x1, y0, y1]): Opening => [x0, x1, y0, y1]), 0.4));
    side.stone.push(only(block(-70, WALL_X + 0.36, TOP - 0.42, TOP, -1, 0.3, COPING), 'front', 'back', 'up', 'down', 'right'));
    for (const window of windows) {
      steelSash(side, window, -0.3, lampsLit, detail, rng);
    }
    for (let x = -33; x < WALL_X; x += 3.4) {
      side.stains.push(stain(x, 3.2, TOP - 0.44, 5, 2.4 + 3 * rng(), 0.01, Math.round(x * 47)));
    }
  });
  // 後面高一截的那一段：朝南露出來的牆上有一面褪色的老招牌（沒有字）。
  place(parts, 0, 0, FRONT_Z - LENGTH, (side) => {
    side.brick.push(panel(-70, WALL_X, TOP - 1, TALL_TOP - 0.42, 0, shade(BRICK, 0.9)));
    side.stone.push(only(block(-70, WALL_X + 0.36, TALL_TOP - 0.42, TALL_TOP, -1, 0.3, COPING), 'front', 'back', 'up', 'down', 'right'));
    side.brick.push(panel(-31, -13.5, 16.4, 22.4, 0.01, 0xb8a582), panel(-30.4, -14.1, 17, 21.8, 0.014, 0x6f7f78), panel(-30, -14.5, 18.6, 20.2, 0.018, 0xb8a582));
    side.stains.push(stain(-22, 18, TALL_TOP - 0.44, 16, 7, 0.03, 401), stain(-50, 34, TALL_TOP - 0.44, 18, 6, 0.03, 409));
  });
  place(parts, EAST, WALL_X, FRONT_Z - LENGTH, (side) => {
    side.brick.push(wall([0, TALL_LENGTH, -0.15, TALL_TOP - 0.42], 0, shade(BRICK, 0.9), [[4, 11, 15.6, 20.4]], 0.4), panel(0.3, TALL_LENGTH, -0.1, 5, 0.008, 0x7f8c80));
    side.stone.push(only(block(-0.3, TALL_LENGTH, TALL_TOP - 0.42, TALL_TOP, -1, 0.36, COPING), 'front', 'back', 'up', 'down', 'left', 'right'));
    steelSash(side, [4, 11, 15.6, 20.4, false], -0.3, lampsLit, detail, rng);
    for (let x = 1.4; x < TALL_LENGTH; x += 3.4) {
      side.stains.push(stain(x, 3.2, TALL_TOP - 0.44, 5, 4 + 3 * rng(), 0.01, Math.round(x * 53)));
    }
  });
  const roof = shade(MEMBRANE, 0.8);
  parts.gravel.push(only(block(-70, WALL_X - 1, TOP - 1.1, TOP - 1, FRONT_Z - LENGTH, FRONT_Z - 1, roof), 'up'), only(block(-70, WALL_X - 1, TALL_TOP - 1.1, TALL_TOP - 1, FRONT_Z - LENGTH - TALL_LENGTH, FRONT_Z - LENGTH - 1, roof), 'up'));
  airConditioner(parts, -22, TOP - 1, -58, 7, detail);
  for (const [x, z] of [[-16, -50], [-30, -70], [-18, -77]] as const) {
    roofVent(parts, x, TOP - 1, z, 0.6, detail);
  }
  // 爬到高屋頂的鐵梯。
  for (const x of [-37.4, -36]) {
    parts.rust.push(only(block(x - 0.05, x + 0.05, TOP - 1, TALL_TOP + 2.4, FRONT_Z - LENGTH + 0.45, FRONT_Z - LENGTH + 0.6, 0x4b4744), 'front', 'left', 'right'));
  }
  for (let y = TOP; y < TALL_TOP + 0.4; y += detail === 'low' ? 2.4 : 1.1) {
    parts.rust.push(only(block(-37.4, -36, y, y + 0.08, FRONT_Z - LENGTH + 0.48, FRONT_Z - LENGTH + 0.57, 0x4b4744), 'front', 'up', 'down'));
  }
}

/** 整棟：關卡的座標。 */
export function alleyWarehouse(parts: AlleyParts, lampsLit: boolean, detail: VehicleDetail, rng: Rng): void {
  place(parts, EAST, WALL_X, FRONT_Z, (side) => alleyFace(side, lampsLit, detail, rng));
  rest(parts, lampsLit, detail, rng);
}
