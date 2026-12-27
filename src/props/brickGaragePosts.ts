// 3-2 磚造車庫的木柱：水泥座、木頭、柱頂的鐵帽、斜撐。單位是英尺，y = 0 是地面。
// CUT 以下的兩種（水泥座、木頭）用實例畫，擋住鏡頭時一根一根淡掉；上面的併在屋頂的木頭裡，那時候跟著藏起來。
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Color, DoubleSide, Group, InstancedMesh, Matrix4, Vector3, type BufferAttribute, type BufferGeometry, type Mesh } from 'three';
import { createRng, type Rng } from '../core/rng';
import { ftToM } from '../core/units';
import { createScenerySurface } from '../materials/surfaceMaterial';
import type { AlleyParts } from './alleyKit';
import { grain, tinge } from './backyardHouses';
import { createTimber, CUT_FACE, SIDES, WOOD } from './brickGarageKit';
import { CUT, FOOT, GIRDER, POSTS, SHOP_POSTS } from './brickGarageLayout';
import { chip, shaft } from './cinemaParking';
import { occluderBox, registerOccluders } from './occluders';
import { bar, block, mixed, only, polygons, prism, shade } from './partShapes';
import type { BuildingOptions } from './storefrontKit';

const HALF = 0.55;
const IRON = 0x2a2422;
const CONCRETE = 0xc6bfaf;
const YELLOW = 0xbd9120;

/** 同一根柱子上下兩段的木紋要接得起來：位移用同一個數。 */
const upright = (geometry: BufferGeometry): BufferGeometry => grain(geometry, Math.PI / 2, () => 0.4);
/** 每根柱子自己的深淺。 */
const toneOf = (index: number): number => 0.86 + 0.28 * createRng(0x51 + index)();

/** 角削掉一點的方柱；簡化版是四四方方的。 */
function squared(half: number, y0: number, y1: number, color: number, low: boolean): BufferGeometry {
  if (low) {
    return only(block(-half, half, y0, y1, -half, half, color), ...SIDES);
  }
  const inner = half - 0.09;
  return prism([[-inner, half], [inner, half], [half, inner], [half, -inner], [inner, -half], [-inner, -half], [-half, -inner], [-half, inner]], y0, y1, color);
}

/** 老木頭乾裂的長縫：順著木紋，兩頭尖。畫在朝 +Z 的面上。 */
function checks(rng: Rng, y0: number, y1: number, count: number): BufferGeometry {
  return polygons(
    Array.from({ length: count }, (_, index) => {
      const x = -0.34 + (0.68 * (index + 0.2 + 0.6 * rng())) / count;
      const long = (y1 - y0) * (0.25 + 0.4 * rng());
      const from = y0 + (y1 - y0 - long) * rng();
      const lean = 0.06 * (rng() - 0.5);
      const half = 0.012 + 0.014 * rng();
      const at = (t: number, side: number): Vector3 => new Vector3(x + lean * t + side * half, from + long * t, HALF + 0.02);
      return [at(0, 0), at(0.3, 1), at(0.7, 0.8), at(1, 0), at(0.6, -0.8), at(0.25, -1)];
    }),
    0x1c1511,
  );
}

/** 水泥座：上緣削角、黃漆、保險桿碰掉的角與刮痕。剛好 2 × 2 × 3 ft。 */
function footShape(low: boolean): BufferGeometry {
  const rng = createRng(0x3241);
  const pieces = [
    tinge(shaft(0, 1, CONCRETE), (_x, y) => (y < 0.1 ? 0.5 : 0.92)),
    shaft(1, 2, YELLOW),
    shaft(2, FOOT - 0.12, CONCRETE),
    // 箍住木柱的鐵箍：站在水泥座上。
    ...[0, 1, 2, 3].map((side) => only(block(-HALF - 0.035, HALF + 0.035, FOOT, FOOT + 0.42, HALF, HALF + 0.035, IRON), 'front', 'up').rotateY((side * Math.PI) / 2)),
    // 上緣的斜邊與頂面。
    ...[0, 1, 2, 3].map((side) => polygons([[new Vector3(-0.9, FOOT - 0.12, 1), new Vector3(0.9, FOOT - 0.12, 1), new Vector3(0.8, FOOT, 0.88), new Vector3(-0.8, FOOT, 0.88)]], shade(CONCRETE, 1.08)).rotateY((side * Math.PI) / 2)),
    polygons([[new Vector3(-0.8, FOOT, 0.88), new Vector3(0.8, FOOT, 0.88), new Vector3(0.88, FOOT, 0.8), new Vector3(0.88, FOOT, -0.8), new Vector3(0.8, FOOT, -0.88), new Vector3(-0.8, FOOT, -0.88), new Vector3(-0.88, FOOT, -0.8), new Vector3(-0.88, FOOT, 0.8)]], shade(CONCRETE, 0.8)),
  ];
  // [高度, 多高, 顏色]：別人車上的漆與黑膠。
  const paints = [[1.55, 0.3, 0x2b2724], [2.15, 0.24, 0x8c1f1a], [0.7, 0.26, 0x2b2724], [1.75, 0.2, 0xd8d5cc], [2.3, 0.2, 0x2c4a7c], [1.2, 0.2, 0x6c7074]] as const;
  for (let side = 0; side < 4; side += 1) {
    const face: BufferGeometry[] = [];
    for (const [index, [y, high, color]] of paints.entries()) {
      if (index % 4 === side || (!low && rng() < 0.25)) {
        face.push(streaks(rng, y + 0.15 * rng(), high, color, low ? 1 : 5, 1.004 + 0.003 * index));
      }
    }
    for (let index = 0; index < (low ? side % 2 : 2); index += 1) {
      face.push(chip(rng, 0.6 + index * 1.2 + 0.5 * rng(), 0.16 + 0.45 * rng() ** 2, low ? 2 : 4));
    }
    pieces.push(...face.map((piece) => piece.rotateY((side * Math.PI) / 2)));
  }
  return mergeGeometries(pieces);
}

/** 一束橫的細刮痕，兩頭尖。 */
function streaks(rng: Rng, y: number, high: number, color: number, count: number, z: number): BufferGeometry {
  const [from, long] = [-0.84 + 0.7 * rng(), 0.6 + 0.8 * rng()];
  return polygons(
    Array.from({ length: count }, (_, index) => {
      const off = count === 1 ? 0 : index / (count - 1) - 0.5;
      const length = Math.min(long * (0.5 + 0.5 * rng()), 0.88 - from);
      // 簡化版只有一道，一樣要細。
      const half = (high / 5) * (0.2 + 0.26 * rng());
      const at = (t: number, up: number): Vector3 => new Vector3(from + length * t, y + off * high + up, z);
      return [at(0, 0), at(0.3, -half), at(0.75, -half * 0.8), at(1, 0), at(0.6, half), at(0.25, half * 0.7)];
    }),
    Array.from({ length: count }, () => mixed(CONCRETE, color, 0.45 + 0.45 * rng())),
  );
}

/** CUT 以下的木頭：乾裂的縫、切面的暗蓋子。 */
function woodShape(low: boolean): BufferGeometry {
  const rng = createRng(0x3242);
  return mergeGeometries([
    upright(squared(HALF, FOOT, CUT, 0xffffff, low)),
    ...[0, 1, 2, 3].map((side) => grain(checks(rng, FOOT + 0.7, CUT - 0.3, low ? 1 : 3).rotateY((side * Math.PI) / 2), 0, () => 0)),
    // 切面：剖開來看是暗的；屋頂還在的時候藏在上半截的木頭裡。
    grain(only(block(-HALF, HALF, CUT, CUT + 0.02, -HALF, HALF, CUT_FACE), ...SIDES, 'up'), 0, () => 0),
  ]);
}

/** 一根柱子 CUT 以上的木頭：在屋頂那一整片木頭的索引裡，從第幾個開始、有幾個。 */
type Span = readonly [from: number, count: number];

/** 底下淡掉的時候把上半截藏起來，才不會剩一截木頭吊在樑下。 */
function topHider({ geometry }: Mesh, [from, count]: Span): (hidden: boolean) => void {
  const index = geometry.getIndex() as BufferAttribute;
  const shown = index.array.slice(from, from + count);
  return (hidden) => {
    index.array.set(hidden ? new Uint16Array(count) : shown, from);
    index.addUpdateRange(from, count);
    index.needsUpdate = true;
  };
}

/** @param tops 屋頂的木頭，與每一根柱子的上半截在裡面的哪一段（upperPosts 給的） */
export function createPosts({ detail }: BuildingOptions, roofWood: Mesh, tops: readonly Span[]): Group {
  const low = detail === 'low';
  const scale = ftToM(1);
  const timber = createTimber();
  // 水泥貼圖裡每半張有一道伸縮縫：這個大小剛好閃開每一根柱子，座子才不會從中間裂成兩半。
  const feet = new InstancedMesh(footShape(low).scale(scale, scale, scale), createScenerySurface('concrete', { color: 0xffffff, tileM: 3.8, overlays: { dirt: 0.35, streaks: 0.2 }, parameters: { vertexColors: true, shadowSide: DoubleSide } }), POSTS.length);
  const wood = new InstancedMesh(woodShape(low).scale(scale, scale, scale), timber, POSTS.length);
  feet.name = 'garagePosts:stone';
  wood.name = 'garagePosts:wood';
  const color = new Color();
  POSTS.forEach(({ x, z }, index) => {
    // 四個方向輪著轉：看不出是同一根。
    const turned = new Matrix4().makeRotationY((((index * 3) % 4) * Math.PI) / 2).setPosition(ftToM(x), 0, ftToM(z));
    feet.setMatrixAt(index, turned);
    wood.setMatrixAt(index, turned);
    wood.setColorAt(index, color.set(shade(WOOD, toneOf(index))));
  });
  const group = new Group();
  for (const mesh of [feet, wood]) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  registerOccluders(
    group,
    POSTS.map(({ x, z }, index) => ({
      boxes: [occluderBox({ x: ftToM(x), y: ftToM(CUT / 2), z: ftToM(z) }, { x: ftToM(2), y: ftToM(CUT), z: ftToM(2) })],
      parts: [feet, wood].map((mesh) => ({ mesh, index })),
      setHidden: topHider(roofWood, tops[index] ?? [0, 0]),
      passable: true,
    })),
  );
  return group;
}

/** 柱頂的鐵帽：兩片側板夾住大樑、底下一圈箍住柱子，鎖螺栓。 */
function ironCap(parts: AlleyParts, x: number, z: number, low: boolean): void {
  for (const side of [-1, 1]) {
    const out = z + side * 0.5;
    const [z0, z1] = side > 0 ? [out, out + 0.06] : [out - 0.06, out];
    const face = side > 0 ? 'front' : 'back';
    parts.trim.push(only(block(x - 1.15, x + 1.15, GIRDER - 0.1, GIRDER + 0.85, z0, z1, IRON), face, ...(low ? [] : (['up', 'down', 'left', 'right'] as const))));
    if (!low) {
      for (const [dx, dy] of [[-0.9, 0.2], [-0.9, 0.6], [0.9, 0.2], [0.9, 0.6]] as const) {
        parts.trim.push(only(block(x + dx - 0.06, x + dx + 0.06, GIRDER + dy - 0.06, GIRDER + dy + 0.06, side > 0 ? z1 : z0 - 0.05, side > 0 ? z1 + 0.05 : z0, shade(IRON, 1.5)), face, 'down'));
      }
    }
  }
  parts.trim.push(
    only(block(x - 1.15, x + 1.15, GIRDER - 0.1, GIRDER - 0.01, z - 0.5, z + 0.5, IRON), 'down', 'left', 'right'),
    only(block(x - HALF - 0.05, x + HALF + 0.05, GIRDER - 0.55, GIRDER - 0.1, z - HALF - 0.05, z + HALF + 0.05, IRON), 'front', 'back', 'left', 'right', 'down'),
  );
}

const indexCount = (pieces: readonly BufferGeometry[]): number => pieces.reduce((sum, piece) => sum + (piece.getIndex()?.count ?? 0), 0);

/** 柱子在 CUT 以上的部分與東西向的斜撐；回傳每一根在屋頂的木頭裡佔哪一段。 */
export function upperPosts(roof: AlleyParts, { detail }: BuildingOptions): Span[] {
  const low = detail === 'low';
  const rng = createRng(0x3243);
  return [...POSTS, ...SHOP_POSTS].map(({ x, z }, index): Span => {
    const start = indexCount(roof.wood);
    const free = index < POSTS.length;
    const color = shade(WOOD, toneOf(index));
    if (free) {
      roof.wood.push(upright(squared(HALF, CUT, GIRDER - 0.1, color, low)).translate(x, 0, z));
      if (!low) {
        roof.wood.push(...[0, 2].map((side) => grain(checks(rng, CUT + 0.2, GIRDER - 1.4, 2).rotateY((side * Math.PI) / 2).translate(x, 0, z), 0, rng)));
      }
    }
    ironCap(roof, x, z, low);
    // 最南邊的樑只到西邊那根柱子：東邊沒有東西可以撐。
    for (const side of z === 45 ? [-1] : [-1, 1]) {
      const [from, to] = [new Vector3(x + side * (HALF - 0.05), 14.1, z), new Vector3(x + side * 2.75, GIRDER + 0.05, z)];
      // 兩頭藏在柱子與大樑裡。
      const brace = only(bar(from.toArray(), to.toArray(), 0.48, shade(WOOD, 0.85 + 0.3 * rng())), 'left', 'right', 'up', 'down');
      roof.wood.push(grain(brace, side > 0 ? 0.83 : Math.PI - 0.83, rng));
      if (!low) {
        // 斜撐的兩頭各一支螺栓。
        for (const [t, out] of [[0.1, 1], [0.9, 1], [0.1, -1], [0.9, -1]] as const) {
          const at = from.clone().lerp(to, t);
          roof.wood.push(grain(only(block(at.x - 0.06, at.x + 0.06, at.y - 0.06, at.y + 0.06, z + (out > 0 ? 0.24 : -0.29), z + (out > 0 ? 0.29 : -0.24), shade(IRON, 1.5)), out > 0 ? 'front' : 'back', 'down'), 0, () => 0));
        }
      }
    }
    return [start, indexCount(roof.wood) - start];
  });
}
