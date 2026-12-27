// 3-1 的頭頂（剖面以上，整組會看穿，不能有玻璃與水痕）：樓板、樑、防潮的長燈、灑水的主管與支管、
// 從樓上下來的落水管、車道上的風管、電管與吊桿。管子在樑底下走，停車的那半層離地至少 8 ft（真的高度 13）、車道上最低 10.6。
import { CircleGeometry, CylinderGeometry, Vector3, type BufferGeometry } from 'three';
import { bent, type AlleyParts } from './alleyKit';
import { tinge } from './backyardHouses';
import { grid, hazard, SIDES } from './cityGarageKit';
import { glowing, type Rgb } from './interiorKit';
import { tinted } from './lotProps';
import { block, only, polygons, shade, type BoxFace, type Point } from './partShapes';
import { BACK, BEAM, BEAM_HALF, BEAMS, boxOf, CEILING, COLUMN_Z, CUT, DOOR, ELEVATOR, FRONT, HIGH_WALLS, INSIDE, LEFT, RIGHT, SLAB, STOREY, UP_FOOT, UP_TOP } from './publicGarageKit';
import type { BuildingOptions } from './storefrontKit';
import { pipe } from './tubes';

const SOFFIT = 0xd2cec4;
const ZINC = 0x9ba09f;
const RED = 0x9c2a1e;
const IRON = 0x6b6f70;

// ── 燈 ───────────────────────────────────────────────────────────────────

/** 烘光用的燈多高：燈罩底下一點。 */
export const LAMP_Y = 14.6;
/** 停車層走道兩側、往樓上的坡道口、車道正中間，一盞 8 ft 長、沿著 X。 */
export const LAMPS = [...[-10, -28, -46].flatMap((z) => [-11, 11].map((x) => ({ x, z }))), { x: -45, z: -51 }, ...[14, 32, 50, 68, 84].map((z) => ({ x: 0, z }))] as const;

/** 貼在樓板底下的防潮燈：灰色的底座、乳白的長燈罩、兩頭的蓋子、不鏽鋼的扣子。 */
function lamp(roof: AlleyParts, { x, z }: { readonly x: number; readonly z: number }, lampsLit: boolean, low: boolean): void {
  const [half, top] = [4.05, CEILING - 0.16];
  const section = [[-0.23, 0], [-0.21, -0.17], [-0.12, -0.27], [0.12, -0.27], [0.21, -0.17], [0.23, 0]] as const;
  for (const [index, [dz, dy]] of section.slice(0, -1).entries()) {
    const [nextZ, nextY] = section[index + 1] ?? [dz, dy];
    // 燈管在正下方最亮，兩側的燈罩暗一點。
    const glow = [1.35, 2.1, 2.75, 2.1, 1.35][index] ?? 2;
    const lit: Rgb = lampsLit ? [glow * 0.94, glow, glow * 1.05] : [0.5, 0.51, 0.52];
    roof.inside.push(glowing(polygons([[new Vector3(x - half + 0.1, top + dy, z + dz), new Vector3(x + half - 0.1, top + dy, z + dz), new Vector3(x + half - 0.1, top + nextY, z + nextZ), new Vector3(x - half + 0.1, top + nextY, z + nextZ)]], 0xffffff, new Vector3(x, top, z)), lit));
  }
  roof.trim.push(only(block(x - half, x + half, top, top + 0.16, z - 0.25, z + 0.25, 0xb9bcba), ...SIDES, 'back'));
  if (low) {
    return;
  }
  for (const side of [-1, 1]) {
    const end = x + side * half;
    roof.trim.push(only(block(Math.min(end, end - side * 0.12), Math.max(end, end - side * 0.12), top - 0.28, top, z - 0.24, z + 0.24, 0x9ea2a1), ...SIDES, 'back'));
    for (const dx of [-2.7, -0.9, 0.9, 2.7]) {
      roof.trim.push(only(block(x + dx - 0.05, x + dx + 0.05, top - 0.12, top + 0.14, z + side * 0.25 - 0.012, z + side * 0.25 + 0.012, 0xd3d5d3), side < 0 ? 'back' : 'front', 'down'));
    }
  }
}

// ── 樓板與樑 ─────────────────────────────────────────────────────────────

/** 漏過水的地方：[x, z, 多大]，一圈一圈黃褐。 */
const LEAKS = [[-9, -3.4, 3.4], [17.5, -23.5, 4], [-20.4, -47, 4.6], [4.4, 40.6, 3], [-8.6, 74, 3.6], [24, -60, 3.6]] as const;
const aged = (piece: BufferGeometry): BufferGeometry =>
  tinge(piece, (x, _y, z, index): Rgb => {
    const wet = LEAKS.reduce((sum, [cx, cz, reach]) => sum + Math.max(0, 1 - Math.hypot(x - cx, z - cz) / reach), 0);
    const tone = 1 - 0.07 * (Math.abs(Math.sin(index * 12.9898) * 43758.5453) % 1);
    return [tone * (1 - 0.2 * wet), tone * (1 - 0.34 * wet), tone * (1 - 0.52 * wet)];
  });

function structure(roof: AlleyParts, low: boolean): void {
  const cells = (span: number): number => Math.max(1, Math.round(span / (low ? 13 : 3.7)));
  const soffit = (x0: number, x1: number, z0: number, z1: number): BufferGeometry => aged(grid([x0, CEILING, z0], [x1 - x0, 0, 0], [0, 0, z1 - z0], cells(x1 - x0), cells(z1 - z0), SOFFIT));
  roof.stone.push(soffit(-59, -33, -67, UP_FOOT), soffit(-33, RIGHT, -67, 0), soffit(-DOOR, DOOR, 0, 88.4));
  // 樓板的頂面：只有從底下看的天花板的話，陽光會從它跟牆、跟樑的接縫漏一條線進來。
  roof.stone.push(only(block(LEFT, RIGHT, CEILING, SLAB, BACK, FRONT - 0.6, INSIDE), 'up'));
  // 樑：兩側、削掉的角、底。
  const chamfer = 0.1;
  for (const { x0, x1, back, front } of BEAMS) {
    const at = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);
    const long = (y0: number, z0: number, y1: number, z1: number): Vector3[] => [at(x0, y0, z0), at(x1, y0, z0), at(x1, y1, z1), at(x0, y1, z1)];
    roof.stone.push(
      polygons(
        [long(BEAM + chamfer, front, CEILING, front), long(BEAM, front - chamfer, BEAM + chamfer, front), long(BEAM, back + chamfer, BEAM, front - chamfer), long(BEAM + chamfer, back, BEAM, back + chamfer), long(CEILING, back, BEAM + chamfer, back)],
        INSIDE,
        at((x0 + x1) / 2, CEILING - 0.6, (back + front) / 2),
      ),
    );
  }
  // 坡道頂端第一根樑特別低：下緣貼一條黃黑的反光帶。
  roof.trim.push(hazard([-DOOR, DOOR, BEAM + 0.12, BEAM + 0.5], COLUMN_Z[0] + BEAM_HALF + 0.02, low ? 2.6 : 1.4));
  // 坡道的板與停車層的板之間的伸縮縫：鋁蓋板。
  roof.rust.push(only(block(-DOOR, DOOR, CEILING - 0.04, CEILING, 0.1, 0.5, 0x7d8180), 'down', 'front', 'back'));
  // 剖面以上的牆：車道兩邊、停車層的南牆（電梯的門框高過剖面）、北牆與西牆、往樓上那條坡道旁邊。
  const wall = (x0: number, x1: number, back: number, front: number, base: number, ...faces: readonly BoxFace[]): BufferGeometry => boxOf({ x0, x1, back, front, base, top: CEILING }, INSIDE, ...faces);
  roof.stone.push(
    wall(-33, -DOOR, 0, FRONT, CUT, 'left', 'right', 'back'),
    wall(DOOR, RIGHT, 0, FRONT, CUT, 'left'),
    wall(DOOR, ELEVATOR.x0, 0, 1, CUT, 'back'),
    wall(ELEVATOR.x0, ELEVATOR.x1, 0, 1, ELEVATOR.top, 'back'),
    wall(ELEVATOR.x1, RIGHT, 0, 1, CUT, 'back'),
    ...HIGH_WALLS.map(({ x0, x1, back, front }, index) => wall(x0, x1, back, front, BEAM, index === 0 ? 'front' : 'right')),
  );
}

/** 烘好的光只算到這麼高（src/sites/publicGarage.ts 的 light.height），再上去照到的是外面的天光。 */
const BAKED = 17;

/** 往樓上的坡道：上面是再上一層的坡道底面，兩邊的牆跟著斜，盡頭透著樓上的天光。高過 BAKED 的一截自己發光，越往盡頭越亮。 */
function upperRamp(roof: AlleyParts, low: boolean): void {
  const [back, front, end] = [UP_FOOT, UP_TOP[0], UP_TOP[1] + STOREY];
  const high = (z: number): number => CEILING + ((z - back) / (front - back)) * (end - CEILING);
  const point = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);
  const slope = (z0: number, z1: number): Vector3[] => [point(-59, high(z1), z1), point(-59, high(z0), z0), point(-33, high(z0), z0), point(-33, high(z1), z1)];
  const from = back + ((BAKED - CEILING) / (end - CEILING)) * (front - back);
  const steps = low ? 3 : 6;
  const cuts = Array.from({ length: steps + 1 }, (_, index) => from + ((front - from) * index) / steps);
  const dim = (piece: BufferGeometry, tone: number): BufferGeometry => tinge(glowing(piece, [1, 1, 1.02]), (_x, _y, z) => tone * (1 + 5 * Math.exp((z - front) / 14)));
  roof.stone.push(polygons([slope(back, from)], SOFFIT));
  roof.inside.push(dim(polygons(cuts.slice(1).map((z, index) => slope(cuts[index] ?? z, z)), 0), 0.03));
  for (const x of [-59, -33]) {
    const behind = point(x + Math.sign(x + 46), CEILING, 0);
    roof.stone.push(polygons([[point(x, CEILING, back), point(x, CEILING, front), point(x, BAKED, front), point(x, BAKED, from)]], INSIDE, behind));
    roof.inside.push(dim(polygons(cuts.slice(1).map((z, index) => [...(index > 0 ? [point(x, high(cuts[index] ?? z), cuts[index] ?? z)] : []), point(x, BAKED, cuts[index] ?? z), point(x, BAKED, z), point(x, high(z), z)]), 0, behind), 0.03));
  }
  // 盡頭：上一層外牆的開口，胸牆上面是天。
  const sky = (y0: number, y1: number, light: Rgb): BufferGeometry => glowing(only(block(-59, -33, y0, y1, front, front + 0.1, 0xffffff), 'back'), light);
  roof.inside.push(sky(UP_TOP[1], UP_TOP[1] + 3.6, [0.3, 0.31, 0.32]), sky(UP_TOP[1] + 3.6, end - 1.8, [1.5, 1.72, 2]), sky(end - 1.8, end, [0.22, 0.23, 0.24]));
}

// ── 管線 ─────────────────────────────────────────────────────────────────

/** 接頭、吊環：比管子粗一點的一圈，兩頭貼著管子所以不必封。 */
const collar = (from: Point, to: Point, radius: number, color: number, sides: number): BufferGeometry => pipe([from, to], radius, color, sides, 'open');

/** 吊桿：從樓板下來，底下一個圈扣著管子。 */
function hanger(roof: AlleyParts, x: number, y: number, z: number, radius: number, alongZ: boolean, low: boolean): void {
  if (low) {
    return;
  }
  const half = 0.045;
  roof.rust.push(
    pipe([[x, y + radius, z], [x, CEILING, z]], 0.022, ZINC, 4, 'open'),
    collar(alongZ ? [x, y, z - half] : [x - half, y, z], alongZ ? [x, y, z + half] : [x + half, y, z], radius + 0.02, ZINC, 10),
    only(block(x - 0.1, x + 0.1, CEILING - 0.03, CEILING, z - 0.1, z + 0.1, ZINC), ...SIDES, 'back'),
  );
}

/** 灑水：3 in 的鍍鋅主管沿著車道西側進來，到停車層往下繞過樑底（離地還有 8 ft）、讓開走道上的燈；每兩道樑之間一根支管，紅色的是溝槽接頭。 */
function sprinklers(roof: AlleyParts, low: boolean): void {
  const sides = low ? 6 : 12;
  const [x, high, west, under, radius] = [-11.4, 14.55, -16.6, 13.22, 0.15];
  roof.rust.push(pipe(bent([[x, high, 86.4], [x, high, 1.2], [x, under, 1.2], [x, under, -3], [west, under, -3], [west, under, -66.9]], 0.34, low ? 1 : 5), radius, ZINC, sides, 'open'));
  for (const z of [80, 60.4, 41, 21.6, 4, -11.4, -29.6, -47.2, -62.4]) {
    const [px, py] = z > 0 ? [x, high] : [west, under];
    roof.rust.push(collar([px, py, z - 0.12], [px, py, z + 0.12], radius + 0.055, RED, sides));
  }
  for (const z of [84, 74, 64, 54, 44, 34, 24, 14, 5, -7.4, -15, -25, -34, -43, -51, -60]) {
    hanger(roof, z > 0 ? x : west, z > 0 ? high : under, z, radius, true, low);
  }
  // 從入口那邊的牆進來的地方：止回閥與紅色的手輪。
  roof.rust.push(pipe(bent([[x, high, 86.4], [x, high, 87.2], [-DOOR, high, 87.2]], 0.3, low ? 1 : 4), radius, ZINC, sides, 'open'));
  const head = (px: number, py: number, pz: number): void => {
    if (!low) {
      roof.rust.push(tinted(new CylinderGeometry(0.035, 0.035, 0.22, 3, 1, true).translate(px, py - 0.11, pz), 0xa8893f), tinted(new CircleGeometry(0.09, 7).rotateX(Math.PI / 2).translate(px, py - 0.22, pz), 0xc7a552));
    }
  };
  // 支管貼著樓板；停車層的從主管上面的短管接上去。
  const y = CEILING - 0.3;
  for (const z of [77, 59, 41, 23, 6.4]) {
    roof.rust.push(pipe([[x, high, z], [x, y, z]], 0.06, ZINC, low ? 4 : 6, 'open'), pipe([[x, y, z], [8.2, y, z]], 0.055, ZINC, low ? 3 : 6, 'open'));
    [-6, 3.4].forEach((px) => { head(px, y, z); });
  }
  for (const z of [-6.4, -14, -24, -32.4, -42, -50, -61]) {
    const end = z < UP_FOOT ? -56 : -29;
    roof.rust.push(pipe([[west, under, z], [west, y, z]], 0.07, ZINC, low ? 4 : 6, 'open'), pipe([[end, y, z], [29, y, z]], 0.055, ZINC, low ? 3 : 6, 'open'));
    if (!low) {
      roof.rust.push(collar([west, under + 0.16, z], [west, under + 0.34, z], 0.12, RED, 9));
    }
    for (let px = end + 3; px < 29; px += 10.6) {
      head(px, y, z);
    }
  }
}

/** 落水管：樓上的水沿著柱子下來，靠車的一截包著護管。[x, z]，貼著旁邊的柱子。 */
export const DRAIN_PIPES = [[30.6, -20.42], [30.6, -53.58], [-30.6, -35.58]] as const;
export const DRAIN_RADIUS = 0.24;

/** 剖面以上的一段：從樓板的落水頭斜斜接到柱子旁邊。 */
function storm(roof: AlleyParts, low: boolean): void {
  const sides = low ? 6 : 12;
  for (const [x, z] of DRAIN_PIPES) {
    const inward = -Math.sign(x);
    const run = [x + inward * 4.4, 14.3, z] as const;
    roof.rust.push(
      pipe(bent([[run[0], CEILING, z], run, [x, 14.12, z], [x, BEAM - 0.1, z]], 0.4, low ? 1 : 4), DRAIN_RADIUS, IRON, sides, 'open'),
      ...(low ? [] : [collar([x + inward * 2.3, 14.21, z], [x + inward * 2.05, 14.2, z], DRAIN_RADIUS + 0.04, shade(IRON, 0.6), sides), tinted(new CylinderGeometry(0.42, 0.36, 0.14, sides, 1, true).translate(run[0], CEILING - 0.07, z), shade(IRON, 0.8))]),
    );
    hanger(roof, x + inward * 3.2, 14.24, z, DRAIN_RADIUS, false, low);
  }
}

/** 風管：從機房出來的螺旋風管，沿著車道東側走，一段一段接起來，分兩支進辦公室與大廳。 */
const DUCT = { back: 8, front: 80 } as const;
function duct(roof: AlleyParts, low: boolean): void {
  const sides = low ? 8 : 20;
  const [x, y, radius] = [10.6, 13.9, 0.86];
  const skin = 0xaab0b0;
  roof.rust.push(pipe(bent([[DOOR, y, DUCT.back], [x, y, DUCT.back], [x, y, DUCT.front]], 1.5, low ? 2 : 7), radius, skin, sides));
  for (let z = 14; z < DUCT.front; z += low ? 11 : 5.5) {
    roof.rust.push(collar([x, y, z - 0.09], [x, y, z + 0.09], radius + 0.05, shade(skin, 0.86), sides));
    if (!low) {
      // 吊帶：一圈鐵皮、兩根吊桿。
      const at = z + 2.7;
      roof.rust.push(...[-1, 1].map((side) => pipe([[x + side * (radius + 0.05), y, at], [x + side * (radius + 0.05), CEILING, at]], 0.022, ZINC, 4, 'open')), collar([x, y, at - 0.05], [x, y, at + 0.05], radius + 0.025, ZINC, sides));
    }
  }
  for (const z of [31, 66]) {
    roof.rust.push(pipe([[x + 0.5, y, z], [DOOR, y, z]], 0.52, skin, low ? 6 : 14, 'open'), collar([DOOR - 0.08, y, z], [DOOR, y, z], 0.62, shade(skin, 0.86), low ? 6 : 14));
  }
  // 朝下的出風口。
  for (const z of [22, 45, 74]) {
    roof.rust.push(only(block(x - 0.42, x + 0.42, y - radius - 0.14, y - radius + 0.2, z - 1, z + 1, shade(skin, 0.9)), ...SIDES, 'back'), only(block(x - 0.34, x + 0.34, y - radius - 0.15, y - radius - 0.14, z - 0.92, z + 0.92, 0x202324), 'down'));
    for (let slat = 0; slat < (low ? 0 : 4); slat += 1) {
      roof.rust.push(only(block(x - 0.34, x + 0.34, y - radius - 0.17, y - radius - 0.15, z - 0.74 + slat * 0.44, z - 0.6 + slat * 0.44, 0x8f9594), 'down', 'front'));
    }
  }
}

/** 電管：從機房沿著車道西側的牆頂走，接線盒分到每一盞燈。 */
function conduits(roof: AlleyParts, low: boolean): void {
  const y = CEILING - 0.06;
  const run = (points: readonly Point[], thick = 0.035): void => void roof.rust.push(pipe(points, thick, ZINC, low ? 3 : 5, 'open'));
  run([[-5.2, y, 88.3], [-5.2, y, 0.3]]);
  run([[-5.2, y - 0.02, -2], [-5.2, y - 0.02, -66.9]]);
  if (low) {
    return;
  }
  for (const { x, z } of LAMPS) {
    const at = z + (z > 0 ? 0 : 1.6);
    const reach = Math.abs(x + 5.2) < 6 ? -2.6 : x - 2.6;
    roof.rust.push(only(block(-5.38, -5.02, CEILING - 0.2, CEILING, at - 0.18, at + 0.18, ZINC), ...SIDES, 'back'));
    run([[-5.2, y, at], [reach, y, at], ...(at === z ? [] : [[reach, y, z] as const])], 0.03);
  }
  // 三根並排的主幹：從西牆上的開關箱橫過車道。
  for (const [index, thick] of [0.075, 0.075, 0.05].entries()) {
    const z = 36.6 + index * 0.28;
    run(bent([[-DOOR + 0.12, CUT + 0.2, z], [-DOOR + 0.12, CEILING - 0.12, z], [DOOR, CEILING - 0.12, z]], 0.3, 2), thick);
  }
  for (const x of [-9, -3, 3]) {
    roof.rust.push(only(block(x - 0.06, x + 0.06, CEILING - 0.24, CEILING - 0.2, 36.4, 37.4, IRON), ...SIDES, 'back'));
  }
}

export function garageCeiling(roof: AlleyParts, { detail, lampsLit }: BuildingOptions): void {
  const low = detail === 'low';
  structure(roof, low);
  upperRamp(roof, low);
  for (const at of LAMPS) {
    lamp(roof, at, lampsLit, low);
  }
  sprinklers(roof, low);
  storm(roof, low);
  duct(roof, low);
  conduits(roof, low);
}
