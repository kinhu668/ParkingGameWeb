// 3-3 的頭頂：樓板、樑、日光燈、沿著走道的三根水管（消防主管、污水管、給水管）、灑水頭、電管。
// 天花板藏起來的時候整組不見，所以不能有玻璃與水痕。車道上方最低 7 ft 1 in（樑底），管子全部在它上面。
// 樑只有 1.7 ft 深（含樓板）：管子走在樑的中間三分之一，穿過預留的鋼套管。
import { CylinderGeometry, DoubleSide, type BufferGeometry, type Material } from 'three';
import { createScenerySurface } from '../materials/surfaceMaterial';
import { bent } from './alleyKit';
import { BEAM_UNDER, CEILING, COLUMN_ROWS_Z } from './apartmentBasementKit';
import { tinge } from './backyardHouses';
import { grid, SIDES } from './cityGarageKit';
import { glowing, type Rgb } from './interiorKit';
import { tinted } from './lotProps';
import { block, only, shade, type Point } from './partShapes';
import { lettering } from './signLetters';
import type { BuildingBlock, BuildingOptions, Parts } from './storefrontKit';
import { pipe } from './tubes';

export const SLAB: BuildingBlock = { x0: -29, x1: 29, back: -32, front: 66, base: CEILING, top: CEILING + 0.8 };
const BEAM_HALF = 0.7;
export const BEAMS: readonly BuildingBlock[] = COLUMN_ROWS_Z.map((z) => ({ x0: -27, x1: 27, back: z - BEAM_HALF, front: z + BEAM_HALF, base: BEAM_UNDER, top: CEILING }));

interface Tube {
  readonly x: number;
  readonly z: number;
  /** 燈色（線性的倍率）與亮度：一盞舊了，偏粉紅、比較暗，兩支裡只剩一支亮。 */
  readonly color: number;
  readonly strength: number;
}
const FRESH = { color: 0xeaf2ff, strength: 2.4 } as const;
/** 走道上一支一支 8 ft 長的日光燈，左右交錯；躲開樑。 */
export const TUBES: readonly Tube[] = [
  { x: -4, z: -22, ...FRESH },
  { x: 4, z: -8, ...FRESH },
  { x: -4, z: 9, ...FRESH },
  { x: 4, z: 27, color: 0xffe2d8, strength: 1.5 },
  { x: -4, z: 45, ...FRESH },
  { x: 4, z: 56, ...FRESH },
];
/** 燈管的中心多高。 */
export const TUBE_Y = 7.62;

/** 樓板與樑：清水模，夾板的接縫與氣孔；燈離得近，凹凸要淺，不然氣孔看起來像水珠。 */
export const createCastSlab = (): Material =>
  createScenerySurface('concrete', { color: 0xffffff, normalScale: 0.35, overlays: { dirt: 0.5, streaks: 0, tireMarks: 0, oil: 0 }, parameters: { vertexColors: true, shadowSide: DoubleSide } });

/** 樓板底面：靠牆、靠樑比較髒，漏過水的地方一圈黃褐。 */
function slab(low: boolean): BufferGeometry {
  const { x0, x1, back, front } = SLAB;
  const [columns, rows] = low ? [14, 24] : [29, 49];
  const leaks = [[6.6, -3.4, 3.2], [-17, 12, 4.4], [19, 31, 3.6], [-8, 34, 2.4], [-14, -25, 3]] as const;
  return tinge(grid([x0, CEILING, back], [x1 - x0, 0, 0], [0, 0, front - back], columns, rows, 0xc9c8c0), (x, _y, z, index): Rgb => {
    const wet = leaks.reduce((sum, [cx, cz, reach]) => sum + Math.max(0, 1 - Math.hypot(x - cx, (z - cz) * 0.8) / reach), 0);
    const edge = Math.max(0, 1 - (27 - Math.abs(x)) / 4) * 0.16;
    const tone = 1 - edge - 0.07 * Math.abs(Math.sin(index * 12.9898) * 43758.5453 % 1);
    return [tone * (1 - 0.2 * wet), tone * (1 - 0.32 * wet), tone * (1 - 0.5 * wet)];
  });
}

/** 光管燈具：貼著樓板的白鐵座、兩端各兩個燈腳、兩支燈管。 */
function stripLight(roof: Parts, { x, z, strength }: Tube, low: boolean): void {
  const white = 0xd8d9d2;
  const old = strength < 2;
  const lit: Rgb = old ? [2.5, 2.05, 2] : [3, 3.15, 3.3];
  const [half, body] = [0.21, CEILING - 0.2];
  const feet = [-4, 3.93].flatMap((dz) => [-1, 1].map((side) => only(block(x + side * 0.12 - 0.055, x + side * 0.12 + 0.055, TUBE_Y - 0.1, body, z + dz, z + dz + 0.07, 0xc9cac4), 'front', 'back', 'left', 'right', 'down')));
  roof.trim.push(only(block(x - half, x + half, body, CEILING, z - 4, z + 4, white), 'front', 'back', 'left', 'right'), ...feet);
  roof.inside.push(glowing(only(block(x - half, x + half, body, body + 0.01, z - 3.93, z + 3.93, 0), 'down'), old ? [0.5, 0.42, 0.4] : [1.15, 1.2, 1.26]));
  for (const side of [-1, 1]) {
    const dead = old && side < 0;
    const glass = tinted(new CylinderGeometry(0.066, 0.066, 7.86, low ? 4 : 8, 1, true).rotateX(Math.PI / 2).translate(x + side * 0.12, TUBE_Y, z), 0);
    roof.inside.push(glowing(glass, dead ? [0.2, 0.18, 0.17] : lit));
  }
}

/** 沿著走道的一根管子。 */
interface Line {
  readonly x: number;
  readonly radius: number;
  readonly color: number;
  /** 南、北兩端多高（污水管有一點坡度）；南端在 z = south 轉進旁邊房間的牆。 */
  readonly y: readonly [south: number, north: number];
  readonly south: number;
  readonly north: number;
  /** 接頭多粗、多長，在哪裡。 */
  readonly joint: { readonly radius: number; readonly half: number; readonly at: readonly number[] };
  /** 吊架在哪裡。 */
  readonly hung: readonly number[];
}
const RED = 0x73241a;
const LINES: readonly Line[] = [
  // 消防主管：溝槽接頭；北端封死，南端從機房過來。
  { x: -7.6, radius: 0.17, color: RED, y: [7.68, 7.68], south: 52.2, north: -28.6, joint: { radius: 0.225, half: 0.1, at: [-28.5, -20.4, -11.2, -5, 6, 14.6, 24.6, 33.8, 43.6, 50.2] }, hung: [-26, -14.6, -3.4, 5, 18, 27.6, 37.2, 47] },
  // 鑄鐵的污水管：每一節的承口比較粗。
  { x: 7.4, radius: 0.18, color: 0xa9acad, y: [7.69, 7.64], south: 51.9, north: -30, joint: { radius: 0.24, half: 0.15, at: [-24.6, -13.2, -3.4, 7.4, 17.6, 26, 35.2, 46] }, hung: [-22.6, -11, -1, 9.6, 24, 33, 44] },
  { x: 8.42, radius: 0.1, color: 0x4f7d5c, y: [7.68, 7.68], south: 50.6, north: -30, joint: { radius: 0.13, half: 0.08, at: [-19.4, 0.4, 19.4, 38.2] }, hung: [-24, -13, -3, 8, 16, 27, 36, 46] },
];

/** 朝南北的一小段圓管（接頭、套管、吊帶）。 */
const collar = (x: number, y: number, z: number, radius: number, half: number, color: number, sides: number): BufferGeometry => pipe([[x, y, z - half], [x, y, z + half]], radius, color, sides);

function pipework(roof: Parts, low: boolean): void {
  const sides = low ? 6 : 12;
  for (const { x, radius, color, y: [southY, northY], south, north, joint, hung } of LINES) {
    const heightAt = (z: number): number => northY + ((southY - northY) * (z - north)) / (south - north);
    const wallX = Math.sign(x) * 9;
    roof.metal.push(pipe(bent([[x, northY, north], [x, southY, south], [wallX, southY, south]], 0.62, low ? 2 : 6), radius, color, sides, 'open'));
    roof.metal.push(...joint.at.map((z) => collar(x, heightAt(z), z, joint.radius, joint.half, shade(color, 0.86), sides)));
    // 樑的兩面：鋼套管露出一圈，中間塞著防火填縫。
    for (const beam of COLUMN_ROWS_Z) {
      for (const side of [-1, 1]) {
        const z = beam + side * BEAM_HALF;
        roof.metal.push(collar(x, heightAt(z), z, radius + 0.08, 0.035, 0x6d7072, sides));
        if (!low) {
          roof.trim.push(collar(x, heightAt(z), z + side * 0.02, radius + 0.05, 0.035, 0x8c3f2c, sides));
        }
      }
    }
    // 穿進牆的地方一圈鐵環。
    roof.metal.push(pipe([[wallX - Math.sign(x) * 0.05, southY, south], [wallX, southY, south]], radius + 0.1, 0x6d7072, sides));
    if (north === -30) {
      roof.metal.push(collar(x, northY, north + 0.03, radius + 0.1, 0.03, 0x6d7072, sides));
    }
    for (const z of low ? [] : hung) {
      const y = heightAt(z);
      roof.metal.push(pipe([[x, y + radius, z], [x, CEILING, z]], 0.022, 0x8d9294, 4, 'open'), collar(x, y, z, radius + 0.018, 0.05, 0x8d9294, sides), only(block(x - 0.09, x + 0.09, CEILING - 0.03, CEILING, z - 0.09, z + 0.09, 0x8d9294), 'front', 'back', 'left', 'right', 'down'));
    }
  }
  const [, drain, water] = LINES;
  if (drain === undefined || water === undefined) {
    return;
  }
  // 樓上下來的污水管：從樓板斜斜接進主管。
  for (const z of [-7.6, 29.4]) {
    const y = drain.y[1] + 0.03;
    roof.metal.push(
      pipe(bent([[drain.x, CEILING, z + 1.1], [drain.x, CEILING - 0.08, z + 1.05], [drain.x, y, z]], 0.2, low ? 1 : 3), 0.15, shade(drain.color, 0.95), sides, 'open'),
      collar(drain.x, y, z - 0.1, 0.235, 0.26, shade(drain.color, 0.86), sides),
    );
  }
  // 清潔口：往走道斜出來的短管與黃銅的方頭塞子。
  const at: Point = [drain.x - 0.34, 7.67, 13.05];
  roof.metal.push(pipe([[drain.x, 7.66, 13.3], at], 0.13, shade(drain.color, 0.9), sides), pipe([at, [at[0] - 0.08, at[1], at[2] - 0.06]], 0.11, 0xa98a4a, low ? 5 : 8));
  // 給水管的閘閥：閥身與紅色的手輪。
  const [valveZ, wheel] = [-12, low ? 7 : 14];
  roof.metal.push(
    collar(water.x, water.y[0], valveZ, 0.16, 0.17, 0xa98a4a, sides),
    tinted(new CylinderGeometry(0.045, 0.045, 0.2, 6).translate(water.x, water.y[0] - 0.24, valveZ), 0xa98a4a),
    tinted(new CylinderGeometry(0.19, 0.19, 0.04, wheel).translate(water.x, water.y[0] - 0.34, valveZ), 0xa3241c),
  );
}

/** 灑水支管：貼著樓板橫過整個車庫（從其他管子上面過去），一根短管接到主管；每一根五個灑水頭。 */
const BRANCH_Z = [-27.6, -14.9, -2, 16.8, 36.4, 50.9] as const;
function sprinklers(roof: Parts, low: boolean): void {
  const y = CEILING - 0.07;
  for (const z of BRANCH_Z) {
    // 最南邊的那一根只到兩間房間的牆。
    const reach = z > 50 ? 8.95 : 26.9;
    roof.metal.push(pipe([[-reach, y, z], [reach, y, z]], 0.045, RED, low ? 3 : 6, 'open'), pipe([[-7.6, 7.6, z], [-7.6, y, z]], 0.06, RED, low ? 4 : 6, 'open'));
    for (const x of [-21, -10.7, 0, 10.7, 21].filter((head) => Math.abs(head) < reach)) {
      roof.metal.push(tinted(new CylinderGeometry(0.03, 0.03, 0.24, low ? 3 : 5, 1, true).translate(x, y - 0.12, z), 0xa8893f), tinted(new CylinderGeometry(0.085, 0.085, 0.02, low ? 5 : 8).translate(x, y - 0.26, z), 0xc7a552));
    }
  }
}

/** 燈的電管：一條主管沿著走道，接線盒分到每一盞。 */
function conduits(roof: Parts): void {
  const [x, y, zinc] = [5.6, CEILING - 0.05, 0x9a9e9c];
  roof.metal.push(pipe([[x, y, -29.98], [x, y, 60.6]], 0.035, zinc, 4, 'open'));
  for (const tube of TUBES) {
    const z = tube.z + 2.6;
    roof.metal.push(only(block(x - 0.17, x + 0.17, CEILING - 0.17, CEILING, z - 0.17, z + 0.17, zinc), 'front', 'back', 'left', 'right', 'down'), pipe([[x, y, z], [tube.x + 0.2, y, z]], 0.03, zinc, 4, 'open'));
  }
}

export function basementCeiling(roof: Parts, residents: string, { detail }: BuildingOptions): void {
  const low = detail === 'low';
  roof.stone.push(slab(low), only(block(SLAB.x0, SLAB.x1, CEILING, SLAB.top, SLAB.back, SLAB.front, 0xc9c8c0), 'up'));
  for (const { x0, x1, back, front } of BEAMS) {
    roof.stone.push(only(block(x0, x1, BEAM_UNDER, CEILING, back, front, 0xc2c1b8), 'front', 'back', 'down'));
  }
  // 開進門第一根樑上的牌子。
  const face = COLUMN_ROWS_Z[3] + BEAM_HALF;
  roof.trim.push(
    only(block(-2.1, 2.1, 7.24, 7.86, face, face + 0.04, 0xe4e0d2), ...SIDES),
    lettering(residents, { x: 0, y: 7.38, z: face + 0.06, height: 0.34, depth: 0, color: 0x2d5f57, tracking: 0.24 }, detail),
  );
  if (!low) {
    conduits(roof);
  }
  for (const tube of TUBES) {
    stripLight(roof, tube, low);
  }
  pipework(roof, low);
  sprinklers(roof, low);
}
