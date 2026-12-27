// 3-3 的八根柱子：漆成灰白的水泥，下面四道黃漆；朝走道的那一邊有刮痕與碰掉的角。兩種樣子輪著放，西邊那一排轉半圈。
import { Group, InstancedMesh, Matrix4, Vector3, type BufferGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createRng, type Rng } from '../core/rng';
import { ftToM } from '../core/units';
import { createScenerySurface } from '../materials/surfaceMaterial';
import type { VehicleDetail } from '../render/quality';
import { CEILING, COLUMN_ROWS_Z, COLUMN_X, CUT } from './apartmentBasementKit';
import { tinge } from './backyardHouses';
import { CHAMFER, scuff, shaft } from './cinemaParking';
import { occluderBox, registerOccluders } from './occluders';
import { polygons, shade } from './partShapes';

const WHITE = 0xcfcdc3;
const YELLOW = 0xe0b020;
const BROKEN = 0x9f988b;

/**
 * 碰掉的一條角：細長、上下收成尖的、邊緣不整齊，大的會咬進兩邊的面。做在 +X、+Z 的那個角上。
 * 上緣是陰影、下緣接得到光，看起來才是凹進去的。
 */
function broken(rng: Rng, y: number, high: number, rows: number): BufferGeometry {
  const [flat, out, bevel] = [1 - CHAMFER, 1.02, CHAMFER / Math.SQRT2];
  // u 是攤平的牆面上離轉角多遠：中間一段在削角上，兩邊的在柱子的兩個面上；從外面看，正的在左手邊。
  const at = (u: number, height: number): Vector3 => {
    const past = Math.abs(u) - bevel;
    if (past > 0) {
      return u > 0 ? new Vector3(flat - past, height, out) : new Vector3(out, height, flat - past);
    }
    const share = (u / bevel + 1) / 2;
    return new Vector3(out + (flat - out) * share, height, flat + (out - flat) * share);
  };
  const reach = Math.min(0.17, 0.07 + 0.15 * high);
  const edges = Array.from({ length: rows + 1 }, (_, row) => {
    const inner = row % rows !== 0;
    const swell = inner ? Math.sin((Math.PI * row) / rows) ** 0.7 : 0;
    const height = y + (high * (row + (inner ? 0.5 * (rng() - 0.5) : 0))) / rows;
    const [left, right] = [reach * swell * (0.2 + 0.8 * rng()), -reach * swell * (0.2 + 0.8 * rng())];
    return [left, Math.min(left, bevel), Math.max(right, -bevel), right].map((u) => ({ u, height }));
  });
  const faces: Vector3[][] = [];
  const colors: number[] = [];
  for (let row = 0; row < rows; row += 1) {
    const [low = [], up = []] = [edges[row], edges[row + 1]];
    for (const side of [0, 1, 2]) {
      const corners = [low[side], low[side + 1], up[side + 1], up[side]].filter((corner) => corner !== undefined);
      // 頭尾收成一點、還沒咬到面上的地方：重複的頂點拿掉，剩不到三個就沒有這一片。
      const face = corners.filter(({ u, height }, index) => {
        const next = corners[(index + 1) % corners.length];
        return next === undefined || Math.abs(next.u - u) + Math.abs(next.height - height) > 1e-3;
      });
      if (face.length > 2) {
        faces.push(face.map(({ u, height }) => at(u, height)));
        colors.push(shade(BROKEN, (1.05 - 0.4 * (row / rows)) * (0.88 + 0.24 * rng())));
      }
    }
  }
  return polygons(faces, colors);
}

/** 一根柱子（英尺）：本地的 −X 朝走道。 */
function columnShape(seed: number, detail: VehicleDetail): BufferGeometry {
  const low = detail === 'low';
  const rng = createRng(seed);
  const bands = Array.from({ length: 7 }, (_, index) => shaft(index / 2, (index + 1) / 2, index % 2 === 0 ? YELLOW : WHITE));
  const parts = [
    ...bands.map((band) => tinge(band, (_x, y) => (y < 0.1 ? 0.5 : 0.8 + 0.06 * y))),
    shaft(3.5, CEILING - 0.02, WHITE),
    // 天花板藏起來的時候，從上面看到的是暗的切面。
    shaft(CEILING - 0.02, CEILING, CUT),
  ];
  // 保險桿高度的刮痕：黑膠、水泥、各種車漆。朝走道的一面最多，轉進車格的兩側次之。[高度, 多寬, 顏色]
  const marks = [[1.75, 0.34, 0x26231f], [2.35, 0.2, 0xd7d4cc], [1.3, 0.24, 0x8d8a80], [2.05, 0.16, 0x7a231c], [0.75, 0.18, 0x26231f], [2.75, 0.12, 0x2b4a7a]] as const;
  for (const [turn, share] of [[-Math.PI / 2, 0.8], [0, 0.45], [Math.PI, 0.45]] as const) {
    const face = marks
      .filter(() => rng() < (low ? share * 0.45 : share))
      .map(([y, high, mark], layer) => {
        const from = -0.86 + 0.7 * rng();
        return scuff(rng, from, Math.min(0.88, from + 0.6 + 0.8 * rng()), y + 0.25 * (rng() - 0.5), high, 1.004 + 0.003 * layer, mark, low ? 3 : 7);
      });
    parts.push(...face.map((piece) => piece.rotateY(turn)));
  }
  // 碰掉的角：車身的高度，朝走道的兩個角；每個角一塊大的，高畫質再加兩塊小的。
  for (const turn of [Math.PI, -Math.PI / 2]) {
    const [count, big] = low ? [1, 0] : [3, Math.floor(3 * rng())];
    let y = 0.25 + 0.9 * rng();
    for (let index = 0; index < count; index += 1) {
      const high = index === big ? 0.45 + 0.5 * rng() : 0.1 + 0.16 * rng();
      parts.push(broken(rng, y, high, low ? 5 : 8).rotateY(turn));
      y += high + 0.1 + 0.9 * rng() ** 2;
    }
  }
  return mergeGeometries(parts);
}

export function createBasementColumns(detail: VehicleDetail): Group {
  const group = new Group();
  const material = createScenerySurface('pavement', { color: 0xffffff, roughness: 0.7, overlays: { dirt: 0.5, streaks: 0.4, oil: 0, tireMarks: 0 }, parameters: { vertexColors: true } });
  const height = ftToM(CEILING);
  const occluders = [0xc3, 0xc9].flatMap((seed, variant) => {
    // 一排換一種；同一排的兩根是同一種，但面對面。
    const places = COLUMN_ROWS_Z.filter((_, row) => row % 2 === variant).flatMap((z) => [-1, 1].map((side) => ({ x: side * COLUMN_X, z, side })));
    const columns = new InstancedMesh(columnShape(seed, detail).scale(ftToM(1), ftToM(1), ftToM(1)), material, places.length);
    columns.name = `basementColumns${variant}`;
    columns.castShadow = true;
    columns.receiveShadow = true;
    group.add(columns);
    return places.map(({ x, z, side }, index) => {
      columns.setMatrixAt(index, new Matrix4().makeRotationY(side > 0 ? 0 : Math.PI).setPosition(ftToM(x), 0, ftToM(z)));
      return {
        boxes: [occluderBox({ x: ftToM(x), y: height / 2, z: ftToM(z) }, { x: ftToM(2), y: height, z: ftToM(2) })],
        parts: [{ mesh: columns, index }],
        passable: true,
      };
    });
  });
  registerOccluders(group, occluders);
  return group;
}
