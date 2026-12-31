// 輕型卡車載的東西，是種茶的人的：疊起來的塑膠採收箱（一箱剛採的茶葉）、紮口的布袋、折好與捲起來的藍帆布、一捲水管、鋤頭。
// 沒有一樣比駕駛室後面的護架高。單位是公尺，顏色在頂點上。
import { Vector3, type BufferGeometry } from 'three';
import { createRng } from '../core/rng';
import { oval, ringsAlong, skin } from '../props/furnitureShapes';
import { block, only, polygons, rod, shade } from '../props/partShapes';
import { pipe } from '../props/tubes';
import type { VehicleDetail } from '../render/quality';
import { merged, normalized, steps } from './carFittings';
import { FLOOR_Y } from './carKeitruckBed';

/** 膠墊的上面。 */
const MAT_Y = FLOOR_Y + 0.009;
/** 採收箱的外形：半長（X）、半寬（Z）、高。 */
const CRATE = { x: 0.26, z: 0.1825, y: 0.305 } as const;
const [GREEN, YELLOW, BLUE] = [0x2f7d52, 0xd2951f, 0x2a5f9e];
const TARP = 0x2b63a8;
const ROPE = 0xb9ab86;
/** 折好的帆布一層一層的邊：左右、前後，與深淺。 */
const FOLDS = [[-0.235, 0.222, -0.158, 0.146, 0.8], [-0.226, 0.23, -0.15, 0.152, 1], [-0.232, 0.214, -0.156, 0.14, 0.88], [-0.212, 0.222, -0.143, 0.147, 1.08]] as const;

const at = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);

/** 一個採收箱，底在 y = 0：上緣一圈寬的唇，四面一格一格的孔。 */
function createCrate(color: number, high: boolean): BufferGeometry[] {
  const { x, y, z } = CRATE;
  const [inX, inZ, rimY] = [x - 0.012, z - 0.012, y - 0.042];
  const [dark, inside] = [shade(color, 0.22), shade(color, 0.5)];
  /** 四角 [±x, ±z] 依序走一圈。 */
  const loop = (halfX: number, atY: number, halfZ: number): Vector3[] => [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([signX = 1, signZ = 1]) => at(signX * halfX, atY, signZ * halfZ));
  const band = (from: readonly Vector3[], to: readonly Vector3[]): Vector3[][] => from.map((point, index) => [point, from[(index + 1) % 4] ?? point, to[(index + 1) % 4] ?? point, to[index] ?? point]);
  const rows = high ? [0.03, 0.105, 0.18] : [0.05];
  const slots = rows.flatMap((low) => {
    const top = high ? low + 0.052 : 0.23;
    const cells = (half: number, count: number): (readonly [number, number])[] => steps(-half, half, count).slice(1).map((to) => [to - (2 * half) / count + 0.012, to - 0.012] as const);
    return [1, -1].flatMap((side) => [
      ...cells(inX - 0.01, high ? 4 : 1).map(([a, b]) => [at(a * side, low, side * (inZ + 0.0015)), at(b * side, low, side * (inZ + 0.0015)), at(b * side, top, side * (inZ + 0.0015)), at(a * side, top, side * (inZ + 0.0015))]),
      ...cells(inZ - 0.01, high ? 2 : 1).map(([a, b]) => [at(side * (inX + 0.0015), low, -a * side), at(side * (inX + 0.0015), low, -b * side), at(side * (inX + 0.0015), top, -b * side), at(side * (inX + 0.0015), top, -a * side)]),
    ]);
  });
  return [
    only(block(-inX, inX, 0, rimY, -inZ, inZ, color), 'left', 'right', 'front', 'back'),
    only(block(-x, x, rimY, y, -z, z, color), 'left', 'right', 'front', 'back', 'down'),
    polygons(band(loop(x, y, z), loop(inX - 0.008, y, inZ - 0.008)), color, at(0, 0, 0)),
    polygons(band(loop(inX - 0.008, y, inZ - 0.008), loop(inX - 0.014, 0.02, inZ - 0.014)), inside),
    polygons([loop(inX, 0.02, inZ)], inside, at(0, -1, 0)),
    polygons(slots, dark),
  ];
}

/** 箱子裡堆起來的茶葉：起伏的一片，面上幾片翹起來的嫩葉。 */
function createLeaves(high: boolean): BufferGeometry[] {
  const rng = createRng(0x7ea);
  const [columns, rows] = high ? [7, 5] : [3, 2];
  const greens = [0x4d7a2c, 0x5f8d35, 0x3f6a28, 0x74a03f];
  const height = Array.from({ length: (columns + 1) * (rows + 1) }, () => 0.026 * rng());
  const point = (column: number, row: number): Vector3 => {
    const [u, v] = [(2 * column) / columns - 1, (2 * row) / rows - 1];
    return at(u * 0.235, CRATE.y - 0.03 + 0.075 * (1 - u ** 4) * (1 - v ** 4) + (height[row * (columns + 1) + column] ?? 0), v * 0.158);
  };
  const pick = (): number => greens[Math.floor(rng() * greens.length)] ?? 0x4d7a2c;
  const faces = Array.from({ length: columns * rows }, (_, index) => {
    const [column, row] = [index % columns, Math.floor(index / columns)];
    return [point(column, row + 1), point(column + 1, row + 1), point(column + 1, row), point(column, row)];
  });
  const sprigs = Array.from({ length: high ? 22 : 0 }, () => {
    const [root, turn, tilt] = [point(1 + Math.floor(rng() * (columns - 1)), 1 + Math.floor(rng() * (rows - 1))), rng() * 6.28, 0.3 + rng()];
    const [along, across] = [at(Math.cos(turn), tilt, Math.sin(turn)).multiplyScalar(0.045), at(-Math.sin(turn), 0, Math.cos(turn)).multiplyScalar(0.012)];
    const middle = root.clone().addScaledVector(along, 0.5);
    return [root, middle.clone().add(across), root.clone().add(along), middle.clone().sub(across)];
  });
  return [polygons(faces, faces.map(pick)), polygons(sprigs, sprigs.map(() => 0x8fb74a), at(0, -5, 0))];
}

/** 紮口的布袋：四面鼓、有皺褶，頂上綁緊再散開。 */
function createSack(x: number, z: number, high: boolean): BufferGeometry {
  const sides = high ? 16 : 7;
  const levels = high
    ? [[0, 0.27, 0.21], [0.04, 0.32, 0.26], [0.15, 0.325, 0.265], [0.25, 0.27, 0.215], [0.33, 0.15, 0.125], [0.37, 0.05, 0.045], [0.43, 0.1, 0.08]]
    : [[0, 0.26, 0.21], [0.2, 0.31, 0.255], [0.36, 0.14, 0.12], [0.44, 0.07, 0.06]];
  return skin(
    levels.map(([up = 0, halfX = 0, halfZ = 0]) =>
      oval(x, MAT_Y + up, z, halfX, halfZ, 2.8, sides).map((point, side) => {
        // 一褶一褶往綁口收，越上面越深。
        const pleat = 1 + (side % 2 === 0 ? 1 : -1) * (0.02 + 0.75 * up ** 2);
        return point.setX(x + (point.x - x) * pleat).setZ(z + (point.z - z) * pleat);
      }),
    ),
    0x5b83ad,
  );
}

/** 掉在斗裡的葉子與泥土：多半在角落與板子邊。 */
function createLitter(): BufferGeometry {
  const rng = createRng(0x51de);
  const colors = [0x5b4a33, 0x6d7c37, 0x4a3d2c, 0x7f8f45];
  const flecks = Array.from({ length: 34 }, () => {
    const [sideX, turn, size] = [rng() < 0.5 ? -1 : 1, rng() * 3.14, 0.008 + 0.018 * rng()];
    const [x, z] = [sideX * (0.6 - 0.45 * rng() ** 2), 1.6 - 1.05 * rng() ** 1.6];
    const [along, across] = [at(Math.cos(turn) * size, 0, Math.sin(turn) * size), at(-Math.sin(turn) * size * 0.45, 0, Math.cos(turn) * size * 0.45)];
    const middle = at(x, MAT_Y + 0.002, z);
    return [middle.clone().sub(along), middle.clone().sub(across), middle.clone().add(along), middle.clone().add(across)];
  });
  return polygons(flecks, flecks.map((_, index) => colors[index % colors.length] ?? 0x5b4a33), at(0, -5, 0));
}

export function createKeitruckLoad(detail: VehicleDetail): BufferGeometry {
  const high = detail === 'high';
  const place = (pieces: readonly BufferGeometry[], x: number, up: number, z: number, turn: number): BufferGeometry[] => pieces.map((piece) => piece.rotateY(turn).translate(x, MAT_Y + up, z));
  const stack = CRATE.y - 0.012;
  const load = [
    // 靠著駕駛室的兩疊，每一個都沒有完全對齊。
    ...place(createCrate(GREEN, high), -0.432, 0, -0.058, 0),
    ...place(createCrate(YELLOW, high), -0.425, stack, -0.052, 0.045),
    ...place(createCrate(BLUE, high), 0.105, 0, -0.05, 0.02),
    ...place(createCrate(GREEN, high), 0.098, stack, -0.058, -0.03),
    ...place([...createCrate(GREEN, high), ...createLeaves(high)], -0.425, 0, 0.345, -0.02),
    // 折好的帆布壓在右邊那疊上面；另一張捲起來塞在旁邊。
    ...place((high ? FOLDS.map(([x0, x1, z0, z1, scale], layer) => only(block(x0, x1, 0.02 * layer, 0.02 * layer + 0.017, z0, z1, shade(TARP, scale)), 'up', 'left', 'right', 'front', 'back')) : [block(-0.23, 0.22, 0, 0.08, -0.16, 0.15, TARP)]), 0.1, 2 * stack + 0.012, -0.055, 0.09),
    skin(ringsAlong([[0.535, MAT_Y + 0.118, -0.235], [0.53, MAT_Y + 0.114, 0.05], [0.54, MAT_Y + 0.112, 0.4]], (_, side) => 0.112 + 0.008 * (side % 3), high ? 11 : 6), shade(TARP, 0.86)),
    createSack(0.17, 0.44, high),
  ];
  if (high) {
    /** 捲起來的水管：一圈一圈往裡、往上疊。 */
    const hose = steps(0, 30, 30).map((step): [number, number, number] => {
      const [turn, radius] = [(step / 11) * 2 * Math.PI, 0.225 - 0.0022 * step];
      return [0.4 + radius * Math.cos(turn), MAT_Y + 0.014 + 0.012 * Math.floor(step / 11), 1.27 + radius * Math.sin(turn)];
    });
    load.push(
      pipe(hose, 0.012, 0x2f8a55, 4),
      // 布袋的綁口、帆布捲的兩道繩子。
      skin([0.39, 0.41].map((up) => oval(0.17, MAT_Y + up - 0.03, 0.44, 0.06, 0.055, 2, 8)), ROPE, 'open'),
      ...[-0.1, 0.25].map((z) => skin([z - 0.009, z + 0.009].map((atZ) => ringsAlong([[0.533, MAT_Y + 0.115, atZ], [0.533, MAT_Y + 0.115, atZ + 0.01]], () => 0.129, 9)[0] ?? []), ROPE, 'open')),
      // 鋤頭：木柄靠在左邊的側板上。
      rod([-0.3, MAT_Y + 0.02, 0.72], [-0.698, 0.975, 1.52], 0.014, 0.0125, 0x9a7446, 6),
      block(-0.375, -0.225, MAT_Y, MAT_Y + 0.012, 0.6, 0.74, 0x5d5f60),
      createLitter(),
    );
  }
  return merged(load.map(normalized));
}
