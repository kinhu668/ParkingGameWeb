// 3-2 磚造車庫的地：1914 年澆的水泥，9 ft 一塊；後來補過的地方、裂縫、一百年的油漬與輪胎壓黑的兩條軌跡。單位是英尺。
// 高度：水泥 0.008、車格的漆 0.02、污漬 0.042、鐵蓋 0.048；再高車輪就看得出來壓在上面。
import { Mesh, Vector3, type BufferGeometry } from 'three';
import { createRng, type Rng } from '../core/rng';
import { ftToM } from '../core/units';
import { createScenerySurface } from '../materials/surfaceMaterial';
import { DRAW_ORDER } from '../render/drawOrder';
import { blot, film, type AlleyParts } from './alleyKit';
import { mottle } from './brickGarageKit';
import { BACK, FRONT, LEFT, RIGHT, SHOP } from './brickGarageLayout';
import { block, only, polygons, shade } from './partShapes';
import { SLAB_LIFT_FT } from './paving';
import type { BuildingOptions } from './storefrontKit';

/** 一塊 9 ft 見方，縫對著南北向的柱距；縫是老式的，用鏝刀壓出來的一條。 */
const BAY = 9;
const JOINT = 0.028;
const FILM_Y = 0.042;
const PLATE_Y = 0.048;
const CONCRETE = 0x958e82;

/** 挖開埋管子、再補起來的地方：[x0、x1、z0、z1、深淺]；都在一塊水泥裡面，不跨縫。 */
const PATCHES = [
  [31.4, 34.2, 1, 8.6, 1.16], [37, 41.8, -26.4, -22.6, 0.8], [28.8, 35.4, -17.2, -11, 0.84], [30, 33.8, 28.4, 33.2, 1.12], [20.4, 26.2, -44.6, -39.2, 1.14], [1.6, 7, -34.6, -29.4, 0.84],
  [-16.6, -11, -42.6, -37.6, 1.13], [-25.8, -20.6, -3.8, -0.8, 1.15], [-17.4, -10, 19.4, 25.8, 0.83], [-34, -28.4, -44.4, -38, 0.86], [10.6, 16.2, 37.6, 43.4, 1.12], [-25.4, -19.6, 46.4, 52.6, 1.14],
] as const;

/** 從 from 到 to，在 9 的倍數切開。 */
const cuts = (from: number, to: number): number[] => {
  const inside: number[] = [];
  for (let at = Math.ceil((from + 0.01) / BAY) * BAY; at < to - 0.01; at += BAY) {
    inside.push(at);
  }
  return [from, ...inside, to];
};

/** 水泥地：一塊一塊深淺不同，補過的地方另一種灰；牆腳積著掃不掉的灰。 */
export function createFloor({ detail }: BuildingOptions): Mesh {
  const rng = createRng(0x3270);
  const faces: Vector3[][] = [];
  const colors: number[] = [];
  const quad = (x0: number, x1: number, z0: number, z1: number, tone: number): void => {
    faces.push([new Vector3(x0, SLAB_LIFT_FT, z1), new Vector3(x1, SLAB_LIFT_FT, z1), new Vector3(x1, SLAB_LIFT_FT, z0), new Vector3(x0, SLAB_LIFT_FT, z0)]);
    colors.push(shade(CONCRETE, tone));
  };
  const [xs, zs] = [cuts(LEFT, RIGHT), cuts(BACK, FRONT)];
  for (const [column, from] of xs.slice(0, -1).entries()) {
    for (const [row, start] of zs.slice(0, -1).entries()) {
      const [left, right, back, front] = [from + JOINT, (xs[column + 1] ?? from) - JOINT, start + JOINT, (zs[row + 1] ?? start) - JOINT];
      const tone = 0.86 + 0.2 * rng() + 0.12 * (mottle(left / 31, back / 31) - 0.5);
      const patch = PATCHES.find(([a, b, c, d]) => a > left && b < right && c > back && d < front);
      if (patch === undefined) {
        quad(left, right, back, front, tone);
        continue;
      }
      const [a, b, c, d, grey] = patch;
      quad(left, right, back, c, tone);
      quad(left, right, d, front, tone);
      quad(left, a, c, d, tone);
      quad(b, right, c, d, tone);
      // 鋸開的邊灌了膠，是一圈深色的細線。
      const edge = detail === 'low' ? 0 : 0.05;
      quad(a + edge, b - edge, c + edge, d - edge, grey);
      if (edge > 0) {
        quad(a, b, c, c + edge, 0.4);
        quad(a, b, d - edge, d, 0.4);
        quad(a, a + edge, c + edge, d - edge, 0.4);
        quad(b - edge, b, c + edge, d - edge, 0.4);
      }
    }
  }
  xs.forEach((x) => quad(x - JOINT, x + JOINT, BACK, FRONT, 0.3));
  zs.forEach((z) => quad(LEFT, RIGHT, z - JOINT, z + JOINT, 0.3));
  const slab = polygons(faces, colors);
  const [positions, tones] = [slab.getAttribute('position'), slab.getAttribute('color')];
  for (let index = 0; index < positions.count; index += 1) {
    const [x, z] = [positions.getX(index), positions.getZ(index)];
    const dirt = Math.min(x - LEFT, RIGHT - x, z - BACK) < 1 ? 0.72 : 1;
    tones.setXYZ(index, tones.getX(index) * dirt, tones.getY(index) * dirt, tones.getZ(index) * dirt);
  }
  const scale = ftToM(1);
  const floor = new Mesh(
    slab.scale(scale, scale, scale),
    createScenerySurface('pavement', { color: 0xffffff, roughness: 0.82, overlays: { dirt: 0.7, oil: 0.25, tireMarks: 0 }, parameters: { vertexColors: true } }),
  );
  floor.name = 'garageFloor';
  floor.castShadow = true;
  floor.receiveShadow = true;
  floor.renderOrder = DRAW_ORDER.paving;
  return floor;
}

type Spot = readonly [x: number, z: number];

/** 一條順著路線走的深色帶子，兩邊淡掉；每一段的濃淡不一樣，頭尾淡到沒有。 */
function band(path: readonly Spot[], offset: number, half: number, strength: number, rng: Rng): BufferGeometry {
  const points: (readonly [number, number, number, number])[] = [];
  path.forEach(([x, z], index) => {
    const [before, after] = [path[Math.max(0, index - 1)] ?? [x, z], path[Math.min(path.length - 1, index + 1)] ?? [x, z]];
    const [dx, dz] = [after[0] - before[0], after[1] - before[1]];
    const long = Math.hypot(dx, dz);
    const [sideX, sideZ] = [-dz / long, dx / long];
    const faded = index === 0 || index === path.length - 1 ? 0 : strength * (0.65 + 0.6 * rng());
    for (const [across, amount] of [[-half, 0], [-0.4 * half, 1], [0.4 * half, 1], [half, 0]] as const) {
      points.push([x + sideX * (offset + across), FILM_Y, z + sideZ * (offset + across), amount * faded]);
    }
  });
  const cells = path.slice(0, -1).flatMap((_, index) => [0, 1, 2].map((column) => index * 4 + column));
  return film(points, [0, 1, 0], cells.flatMap((at) => [at, at + 1, at + 5, at, at + 5, at + 4]));
}

/** 直線與圓角走成一串點，大約 step 一點。 */
function route(corners: readonly Spot[], radius: number, step: number): Spot[] {
  const path: Spot[] = [];
  corners.forEach(([x, z], index) => {
    const [before, after] = [corners[index - 1], corners[index + 1]];
    if (before === undefined || after === undefined) {
      path.push([x, z]);
      return;
    }
    const [from, to] = [before, after].map(([ox, oz]): Spot => {
      const long = Math.hypot(ox - x, oz - z);
      return [x + ((ox - x) * radius) / long, z + ((oz - z) * radius) / long];
    });
    for (let part = 0; part <= 5; part += 1) {
      const t = part / 5;
      const [[ax, az], [bx, bz]] = [from ?? [x, z], to ?? [x, z]];
      path.push([(1 - t) ** 2 * ax + 2 * t * (1 - t) * x + t * t * bx, (1 - t) ** 2 * az + 2 * t * (1 - t) * z + t * t * bz]);
    }
  });
  return path.flatMap((point, index): Spot[] => {
    const next = path[index + 1];
    const count = next === undefined ? 1 : Math.max(1, Math.round(Math.hypot(next[0] - point[0], next[1] - point[1]) / step));
    return Array.from({ length: count }, (_, part): Spot => [point[0] + (((next?.[0] ?? 0) - point[0]) * part) / count, point[1] + (((next?.[1] ?? 0) - point[1]) * part) / count]);
  });
}

/** 一道裂縫：走走停停的折線，中間寬兩頭細，偶爾分岔。 */
function crack(x: number, z: number, heading: number, long: number, rng: Rng): BufferGeometry {
  const steps = Math.max(4, Math.round(long / 1.1));
  let [px, pz, angle] = [x, z, heading];
  const points: (readonly [number, number, number, number])[] = [];
  for (let step = 0; step <= steps; step += 1) {
    const half = 0.008 + 0.026 * Math.sin((Math.PI * step) / steps) * (0.6 + 0.6 * rng());
    points.push([px - Math.sin(angle) * half, FILM_Y, pz + Math.cos(angle) * half, 0.85], [px + Math.sin(angle) * half, FILM_Y, pz - Math.cos(angle) * half, 0.85]);
    angle = heading + 1.1 * (rng() - 0.5);
    const reach = (long / steps) * (0.7 + 0.6 * rng());
    px += Math.cos(angle) * reach;
    pz += Math.sin(angle) * reach;
  }
  return film(points, [0, 1, 0], Array.from({ length: steps }, (_, step) => step * 2).flatMap((at) => [at, at + 2, at + 3, at, at + 3, at + 1]));
}

/** 鑄鐵的地板落水：方框裡一條一條的柵，底下是黑的。 */
function drain(parts: AlleyParts, x: number, z: number, low: boolean): void {
  const half = 0.85;
  parts.matte.push(polygons([[new Vector3(x - half, 0.03, z + half), new Vector3(x + half, 0.03, z + half), new Vector3(x + half, 0.03, z - half), new Vector3(x - half, 0.03, z - half)]], 0x0b0b0b));
  const iron = 0x4d443d;
  const strip = (a: number, b: number, c: number, d: number): void => void parts.metal.push(only(block(x + a, x + b, 0.03, PLATE_Y, z + c, z + d, iron), 'up'));
  strip(-half, half, -half, -half + 0.14);
  strip(-half, half, half - 0.14, half);
  strip(-half, -half + 0.14, -half + 0.14, half - 0.14);
  strip(half - 0.14, half, -half + 0.14, half - 0.14);
  const bars = low ? 4 : 7;
  for (let index = 0; index < bars; index += 1) {
    const at = -half + 0.14 + ((2 * half - 0.28) * (index + 0.5)) / bars;
    strip(at - 0.055, at + 0.055, -half + 0.14, half - 0.14);
  }
}

/** 油漬：每一格車頭或車尾底下、改裝店門口、停車的時候看著的那一格。 */
const OIL: readonly (readonly [number, number, number, number])[] = [
  [5.4, -61.6, 1.15, 0.5], [4.2, -60.2, 0.5, 0.55], [6.1, -55.4, 0.4, 0.4], [15.2, -52.6, 0.9, 0.4], [23.4, -53, 0.7, 0.4], [-14.3, -51.4, 0.9, 0.4], [-24, -53, 0.8, 0.4], [-37, -54, 0.8, 0.36], [35.2, -53.2, 0.9, 0.4],
  [34.4, 3.5, 0.55, 0.32], [36.8, -8.8, 0.35, 0.36], [32.6, 6.8, 1.1, 0.42], [31.8, 12.4, 0.4, 0.4], [37.6, 21, 0.5, 0.3], [35, -30, 0.6, 0.3], [18, -37.6, 0.8, 0.3], [-1, -39, 0.5, 0.34], [-21, -34, 0.6, 0.3], [-33.4, -14.2, 0.8, 0.4], [-33.6, 4.4, 0.8, 0.42], [-33.2, 22.4, 0.9, 0.4], [-5, 4.6, 0.7, 0.4], [-4.6, -13.4, 0.8, 0.4], [-17.6, 12, 0.5, 0.32],
];

export function floorMarks(parts: AlleyParts, { detail }: BuildingOptions): void {
  const low = detail === 'low';
  const rng = createRng(0x3271);
  // 單行道：從入口繞到出口，一百年的輪胎都壓在同樣的兩條線上。
  const loop = route([[35.5, 68], [35.5, -37.5], [-19, -37.5], [-19, 68]], 15, low ? 22 : 9);
  for (const offset of [-2.45, 2.45]) {
    parts.stains.push(band(loop, offset, 1.15, 0.34, rng));
  }
  if (!low) {
    // 倒車進格子的弧線。
    for (const corners of [[[-9, -36], [5, -37], [5, -62]], [[33, -35.2], [23, -38], [23, -52]], [[-19, -25], [-19, -14], [-30, -14]], [[-19, 11], [-19, 22], [-30, 22]], [[-19, -14], [-19, -4], [-8, -4]]] as const) {
      const path = route(corners, 9, 5);
      for (const offset of [-2.3, 2.3]) {
        parts.stains.push(band(path, offset, 0.55, 0.26, rng));
      }
    }
    for (const [x, z, heading, long] of [
      [30.2, 21, -0.5, 9], [41.8, 5, 2.4, 11], [29.4, -20, 0.35, 12], [40, -33, 2.7, 10], [22, -34.6, 2.9, 13], [8, -45, -0.9, 9], [2.4, -52, -1.2, 11], [-10, -33, 3.4, 12], [-13.4, -20, 1.9, 10], [-25, 8, 0.6, 9], [-14, 33, 2.2, 12], [-36, -36, 0.4, 9], [33, 41, 1.2, 10],
    ] as const) {
      parts.stains.push(crack(x, z, heading, long, rng));
    }
  }
  for (const [x, z, radius, strength] of low ? OIL.slice(0, 9) : OIL) {
    parts.stains.push(blot(x, z, radius, FILM_Y, strength, rng));
  }
  drain(parts, 32.4, -30.5, low);
  drain(parts, -15.2, 2, low);
  // 改裝店門口的一塊鋼板：蓋著以前的地溝。
  parts.metal.push(only(block(SHOP.x1 + 0.6, SHOP.x1 + 4.2, 0.03, PLATE_Y, 4.6, 8.6, 0x5b5a57), 'up'));
}
