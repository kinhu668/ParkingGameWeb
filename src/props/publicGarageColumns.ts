// 3-1 停車那半層的八根柱子：削掉的角、腳上一截藍漆、朝走道的那面漆樓層號碼、被車門與保險桿碰過的痕跡。
// 一根一根淡掉，不擋著看車（props/occluders.ts）。
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { InstancedMesh, Matrix4, Vector3, type BufferGeometry } from 'three';
import { createRng } from '../core/rng';
import { ftToM } from '../core/units';
import { createScenerySurface } from '../materials/surfaceMaterial';
import type { VehicleDetail } from '../render/quality';
import { tinge } from './backyardHouses';
import { grid } from './cityGarageKit';
import { createInteriorMaterial, glowing } from './interiorKit';
import { occluderBox, registerOccluders } from './occluders';
import { polygons, shade } from './partShapes';
import { BEAM, BLUE, CAP, COLUMNS, INSIDE, LOW_TOP, RISE } from './publicGarageKit';
import { lettering } from './signLetters';

const HIGH = BEAM - RISE;
/** 藍漆刷到這裡：跟旁邊的矮牆一樣高。 */
const PAINTED = LOW_TOP - RISE;
/** 柱子比矮牆凸出來一點點，兩個面才不會搶著畫。 */
const [HALF, CORNER] = [1.03, 0.11];

/** 一面：由下往上幾段，藍漆底下髒、上緣刷得不齊；turn 是第幾面。 */
function side(turn: number, low: boolean): BufferGeometry[] {
  const wide = 2 * (HALF - CORNER);
  const rng = createRng(0xc0 + turn);
  const [columns, tones] = [low ? 1 : 3, Array.from({ length: 40 }, () => rng())];
  const face = (y0: number, y1: number, rows: number, color: number): BufferGeometry =>
    tinge(grid([-wide / 2, y0, HALF], [wide, 0, 0], [0, y1 - y0, 0], columns, rows, color), (_x, y, _z, index) => (y < 0.05 ? 0.5 : y < 1.2 ? 0.86 : 1) * (0.95 + 0.09 * (tones[index % 40] ?? 0)));
  const corner = (y0: number, y1: number, color: number): BufferGeometry =>
    polygons([[new Vector3(HALF - CORNER, y0, HALF), new Vector3(HALF, y0, HALF - CORNER), new Vector3(HALF, y1, HALF - CORNER), new Vector3(HALF - CORNER, y1, HALF)]], color, new Vector3(0, y0, 0));
  return [face(0, PAINTED, low ? 1 : 4, BLUE), face(PAINTED, HIGH, low ? 1 : 2, INSIDE), corner(0, PAINTED, shade(BLUE, 0.92)), corner(PAINTED, HIGH, shade(INSIDE, 1.05))].map((piece) => piece.rotateY((turn * Math.PI) / 2));
}

/** 碰掉的漆：不規則的小塊，貼在轉角上。 */
function chips(low: boolean): BufferGeometry[] {
  const rng = createRng(0xc1);
  return Array.from({ length: low ? 0 : 11 }, () => {
    const [y, tall, wide] = [0.5 + 2.9 * rng(), 0.1 + 0.34 * rng(), 0.05 + 0.13 * rng()];
    const edge = [[0, 0], [0.7, 0.12], [1, 0.42], [0.8, 0.78], [0.3, 1], [-0.12, 0.6]] as const;
    const color = [0x9a958a, 0xb9b4a9, 0x6f6b63][Math.floor(3 * rng())] ?? 0x9a958a;
    const x = HALF - CORNER - wide * (rng() < 0.5 ? 0.9 : 3 * rng());
    return polygons([edge.map(([u, v]) => new Vector3(Math.min(HALF - CORNER, x + u * wide), y + v * tall, HALF + 0.012))], color).rotateY((Math.floor(4 * rng()) * Math.PI) / 2);
  });
}

/** 一根柱子；號碼漆在 +X 那一面。第二組是柱頂的切面：跟牆頂的一樣自己發光，又要跟著柱子一起淡掉。 */
function shape(detail: VehicleDetail): BufferGeometry {
  const low = detail === 'low';
  const digit = lettering('1', { x: 0, y: 4.2, z: HALF + 0.014, height: 1.5, depth: 0, color: BLUE }, detail).rotateY(Math.PI / 2);
  const cap = glowing(polygons([[[-1, -1], [-1, 1], [1, 1], [1, -1]].map(([x = 0, z = 0]) => new Vector3(x * (HALF - 0.02), HIGH - 0.01, z * (HALF - 0.02)))], 0), CAP);
  const merged = (pieces: readonly BufferGeometry[]): BufferGeometry => mergeGeometries(pieces.map((piece) => (piece.index === null ? piece : piece.toNonIndexed())));
  return mergeGeometries([merged([...[0, 1, 2, 3].flatMap((turn) => side(turn, low)), ...chips(low), digit]), merged([cap])], true);
}

export function createColumns(detail: VehicleDetail): InstancedMesh {
  const scale = ftToM(1);
  const concrete = createScenerySurface('concrete', { color: 0xffffff, parameters: { vertexColors: true } });
  const columns = new InstancedMesh(shape(detail).scale(scale, scale, scale), [concrete, createInteriorMaterial(detail)], COLUMNS.length);
  columns.name = 'publicGarageColumns';
  columns.castShadow = true;
  columns.receiveShadow = true;
  registerOccluders(
    columns,
    COLUMNS.map(({ x0, back }, index) => {
      const [x, z] = [ftToM(x0 + 1), ftToM(back + 1)];
      // 號碼朝走道：東邊那一排轉半圈。
      columns.setMatrixAt(index, new Matrix4().makeRotationY(x0 > 0 ? Math.PI : 0).setPosition(x, ftToM(RISE), z));
      return { boxes: [occluderBox({ x, y: ftToM(RISE + HIGH / 2), z }, { x: ftToM(2), y: ftToM(HIGH), z: ftToM(2) })], parts: [{ mesh: columns, index }], passable: true };
    }),
  );
  return columns;
}
