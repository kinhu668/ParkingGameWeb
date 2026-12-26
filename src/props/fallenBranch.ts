// 暴風雨裡從行道樹（法國梧桐）斷下來的大枝幹：−X 那一頭是撕裂的淺色木頭，往 +X 分岔，外側是一大團濕的葉子，壓在地上的攤平。
// 單位是英尺，躺在路面上（y = 0），長邊沿著 x。
import { CatmullRomCurve3, Color, PlaneGeometry, Vector3, type BufferGeometry } from 'three';
import { createRng, type Rng } from '../core/rng';
import { blot } from './alleyKit';
import { grain, tinge } from './backyardHouses';
import { createLeafCluster } from './foliage';
import { ringsAlong, skin, type FurnitureParts } from './furnitureShapes';
import { tinted } from './lotProps';
import { lerp, rod, type Point } from './partShapes';
import type { BuildingOptions } from './storefrontKit';
import { polygons, shade } from './victorianHouse';

const [BARK, PALE] = [0x62584a, 0xd0a970] as const;
/** 葉子的正面；翻過來的背面比較灰白。 */
const LEAVES = [0x5a7029, 0x4c6326, 0x697a33, 0x425724] as const;
const UNDERSIDE = 0x848c55;
/** 枝葉最遠長到哪裡：x 往外、z 兩側、最高。 */
const REACH = { x: 7.45, z: 2.45, top: 2.95 } as const;
const BREAK_X = -6.35;

/** 一根枝幹：經過的點、頭尾的粗細、從多長的地方（0–1）開始長葉子。 */
interface Limb {
  readonly points: readonly Point[];
  readonly from: number;
  readonly to: number;
  readonly leafy: number;
}

/** 第一根是主幹：頭在撕裂的地方，中段懸空，靠分出來的枝子撐著。 */
const LIMBS: readonly Limb[] = [
  { points: [[BREAK_X, 0.47, 0.1], [-4.6, 0.62, -0.06], [-2.2, 0.86, 0.02], [0.4, 0.92, -0.12], [2.8, 1.1, 0.1], [5, 1.2, -0.1], [6.6, 0.95, 0.12]], from: 0.43, to: 0.045, leafy: 0.58 },
  { points: [[-2.1, 0.9, 0.06], [-0.6, 1.2, 0.6], [1.2, 1.6, 1.05], [3.2, 1.9, 1.35], [5.2, 1.8, 1.5]], from: 0.26, to: 0.035, leafy: 0.4 },
  { points: [[0.2, 0.92, -0.14], [1.4, 0.9, -0.74], [3.2, 0.72, -1.2], [5.4, 0.55, -1.5]], from: 0.2, to: 0.03, leafy: 0.3 },
  { points: [[1.9, 1.04, 0.06], [2.7, 1.6, -0.3], [3.8, 2, -0.55], [4.9, 2.1, -0.75]], from: 0.13, to: 0.03, leafy: 0.3 },
  { points: [[-2.9, 0.78, 0.2], [-1.9, 0.42, 0.92], [-0.8, 0.12, 1.45], [0.5, 0.07, 1.7]], from: 0.09, to: 0.022, leafy: 0.5 },
  { points: [[-1.1, 0.86, -0.2], [-0.5, 0.45, -0.95], [0.4, 0.1, -1.55], [1.4, 0.07, -1.7]], from: 0.08, to: 0.022, leafy: 0.45 },
];

/** 梧桐的樹皮：灰褐色底，一塊一塊剝落的地方露出橄欖色與米色。 */
function barkTone(x: number, around: number, rng: Rng): readonly [number, number, number] {
  const patch = Math.sin(x * 2.7 + 2.2 * Math.sin(around * 2 + x * 0.8)) + Math.sin(x * 4.3 - around * 3);
  const tone = 0.8 + 0.22 * rng();
  return patch > 0.75 ? [tone * 1.75, tone * 1.8, tone * 1.6] : patch > 0.2 ? [tone * 1.3, tone * 1.34, tone * 1.16] : [tone, tone, tone];
}

/** 一根枝幹的皮；主幹斷口的上緣撕掉一長條，露出淺色的木頭，皮的邊緣也不整齊。 */
function limb(parts: FurnitureParts, { points, from, to }: Limb, main: boolean, low: boolean, rng: Rng): Vector3[] {
  const steps = low ? points.length : points.length * (main ? 3 : 2);
  const sides = low ? (main ? 7 : 4) : main ? 13 : 6;
  const path = new CatmullRomCurve3(points.map((point) => new Vector3(...point))).getSpacedPoints(steps);
  // 末端細得很快、靠近樹幹的一段變化少，才像樹枝而不是圓錐。
  const radius = (row: number): number => lerp(to, from, (1 - row / steps) ** 1.25);
  const rings = ringsAlong(path.map((point) => point.toArray()), (row) => radius(row) * (low ? 1 : 0.93 + 0.14 * rng()), sides);
  if (main) {
    rings[0]?.forEach((point) => point.setX(point.x - 0.32 * rng()));
  }
  const [bark, wood] = [new Color(BARK), new Color(PALE)];
  const bare = [wood.r / bark.r, wood.g / bark.g, wood.b / bark.b] as const;
  parts.wood.push(
    grain(
      tinge(skin(rings, BARK, 'open'), (x, y, z, index) => {
        const center = path[Math.floor(index / sides)] ?? new Vector3();
        const [up, around] = [y - center.y, Math.atan2(z - center.z, y - center.y)];
        const [r, g, b] = barkTone(x, around, rng);
        // 撕掉的那一條：在上面、越往裡越窄。
        const torn = main && up / 0.42 > lerp(0.35, 1.05, (x - BREAK_X) / 2.1) + 0.3 * (rng() - 0.5) ? 0.8 + 0.25 * rng() : 0;
        return torn > 0 ? [bare[0] * torn, bare[1] * torn, bare[2] * torn] : [r, g, b];
      }),
      0,
      rng,
    ),
  );
  return path;
}

/** 斷口：高低不齊的木頭面，加上順著木紋撕出來的長片；上緣的最長。 */
function tornEnd(parts: FurnitureParts, low: boolean, rng: Rng): void {
  const [y, z] = [0.47, 0.1];
  const sides = low ? 7 : 13;
  const ring = (radius: number, near: number, spread: number): Vector3[] =>
    Array.from({ length: sides }, (_, side) => {
      const angle = (side / sides) * Math.PI * 2;
      const long = near + spread * rng() * (Math.cos(angle) > -0.2 ? 1 : 0.4);
      return new Vector3(BREAK_X - long, y + Math.cos(angle) * radius, z + Math.sin(angle) * radius);
    });
  const [edge, middle] = [ring(0.39, -0.1, 0.12), ring(0.25, 0.02, 0.5)];
  const heart = new Vector3(BREAK_X - 0.34, y + 0.03, z);
  for (let side = 0; side < sides; side += 1) {
    const [a, b, c, d] = [edge[side], edge[(side + 1) % sides], middle[(side + 1) % sides], middle[side]];
    if (a !== undefined && b !== undefined && c !== undefined && d !== undefined) {
      const inside = new Vector3(BREAK_X + 3, y, z);
      parts.wood.push(grain(polygons([[a, b, c], [a, c, d]], shade(PALE, 0.62 + 0.5 * rng()), inside), 0, rng), grain(polygons([[d, c, heart]], shade(PALE, 0.6 + 0.4 * rng()), inside), 0, rng));
    }
  }
  for (let index = 0; index < (low ? 4 : 13); index += 1) {
    const [angle, out] = [(rng() - 0.5) * 3.6, 0.2 + 0.17 * rng()];
    const long = 0.35 + 0.75 * rng() ** 1.6;
    const shard = rod([0.15, 0, 0], [-Math.min(long, 7.45 + BREAK_X), 0, 0], 0.07 + 0.06 * rng(), 0.006, shade(PALE, 0.7 + 0.42 * rng()), 4, 0.001);
    parts.wood.push(grain(shard.scale(1, 0.34, 1).rotateZ(-0.1 * rng()).translate(0, out, 0).rotateX(angle).translate(BREAK_X, y, z), 0, rng));
  }
}

/** 一團葉子：扁的一球小葉片；碰到地的攤平在路面上，越低越暗。 */
function clump(center: Vector3, radius: number, low: boolean, rng: Rng): BufferGeometry {
  const reach = radius * (low ? 1.26 : 1.18);
  const [x, y, z] = [Math.min(center.x, REACH.x - reach), Math.min(center.y, REACH.top - radius * 0.95), Math.min(Math.max(center.z, reach - REACH.z), REACH.z - reach)];
  const geometry = createLeafCluster(rng, low ? { cards: 10, cardSize: 0.84, clumps: 1 } : { cards: 42, cardSize: 0.56, clumps: 1 })
    .scale(radius, radius * 0.82, radius)
    .rotateY(rng() * 6)
    .translate(x, y, z);
  const positions = geometry.getAttribute('position');
  for (let index = 0; index < positions.count; index += 1) {
    positions.setXYZ(index, Math.min(positions.getX(index), REACH.x), Math.max(positions.getY(index), 0.03 + 0.05 * rng()), Math.min(Math.max(positions.getZ(index), -REACH.z), REACH.z));
  }
  const paint = Array.from({ length: positions.count / 4 }, () => leafColor(rng));
  return tinge(geometry, (_x, height, _z, index) => {
    const { r, g, b } = paint[Math.floor(index / 4)] ?? new Color(LEAVES[0]);
    const light = lerp(0.55, 1.05, Math.min(1, height / 1.7));
    return [r * light, g * light, b * light];
  });
}

const leafColor = (rng: Rng): Color => new Color(rng() < 0.1 ? UNDERSIDE : (LEAVES[Math.floor(rng() * LEAVES.length)] ?? LEAVES[0])).multiplyScalar(0.85 + 0.3 * rng());

/** 掉在路面上的一片：同樣的葉子，平貼在地上、稍微翹起來；整片映著天空，底色要深一點。 */
function looseLeaf(x: number, z: number, rng: Rng): BufferGeometry {
  const size = 0.34 + 0.24 * rng();
  const { r, g, b } = (rng() < 0.18 ? new Color(0x8a7430) : leafColor(rng)).multiplyScalar(0.62);
  const leaf = new PlaneGeometry(size, size * 0.85).rotateX(-Math.PI / 2 + 0.16 * (rng() - 0.5)).rotateY(rng() * 6).translate(x, 0.045, z);
  return tinge(tinted(leaf, 0xffffff), () => [r, g, b]);
}

export function fallenBranch(parts: FurnitureParts, { detail }: BuildingOptions): void {
  const low = detail === 'low';
  const rng = createRng(0x5b7a);
  LIMBS.forEach((item, index) => {
    const path = limb(parts, item, index === 0, low, rng);
    const last = path.length - 1;
    // 葉團隔著差不多的距離，輪流長在枝子的兩側；每一團由小枝連著。
    const length = path.reduce((sum, point, at) => sum + point.distanceTo(path[at - 1] ?? point), 0) * (1 - item.leafy);
    const clumps = Math.max(2, Math.round(length / (low ? 0.95 : 0.78)));
    for (let step = 0; step < clumps; step += 1) {
      const root = path[Math.round(lerp(item.leafy, 1, (step + 0.6) / clumps) * last)] ?? new Vector3();
      const side = step % 2 === 0 ? 1 : -1;
      const center = root.clone().add(new Vector3(0.2 + 0.3 * rng(), 0.1 + 0.35 * rng(), side * (0.1 + 0.55 * rng())));
      parts.leaves.push(clump(center, 0.86 + 0.34 * rng(), low, rng));
      for (let twig = 0; twig < (low ? 0 : 2); twig += 1) {
        const end = center.clone().add(new Vector3(0.1 + 0.6 * rng(), 0.6 * (rng() - 0.2), side * 0.5 * rng() + 0.5 * (rng() - 0.5)));
        end.set(Math.min(end.x, REACH.x), Math.max(0.05, Math.min(end.y, REACH.top)), Math.min(Math.max(end.z, -REACH.z), REACH.z));
        parts.wood.push(grain(rod(root.toArray(), end.toArray(), 0.034, 0.012, shade(BARK, 0.8), 3, 0.001), 0, rng));
      }
    }
  });
  tornEnd(parts, low, rng);
  // 斷掉的側枝留下的短樁，端面是淺色的。
  for (const [from, to, radius] of [[[-3.9, 0.84, -0.2], [-3.5, 1.3, -0.56], 0.12], [[-5.1, 0.7, 0.3], [-4.86, 0.86, 0.78], 0.1]] as const) {
    parts.wood.push(grain(rod(from, to, radius, radius * 0.82, BARK, low ? 4 : 7), 0, rng), grain(rod(to, [to[0] + 0.03, to[1] + 0.04, to[2] + Math.sign(to[2]) * 0.03], radius * 0.7, radius * 0.4, PALE, low ? 4 : 6), 0, rng));
  }
  // 四周的葉子、碎枝與斷口旁邊的碎木片：越靠近枝葉越多。
  for (let index = 0; index < (low ? 22 : 95); index += 1) {
    parts.leaves.push(looseLeaf(lerp(-5, 7.1, rng() ** 0.75), (rng() + rng() - 1) * 2.15, rng));
  }
  for (let index = 0; index < (low ? 4 : 16); index += 1) {
    const [x, z, turn, half] = [lerp(-6.4, 6.4, rng()), (rng() + rng() - 1) * 2, rng() * 6, 0.18 + 0.42 * rng()];
    const [dx, dz] = [Math.cos(turn) * half, Math.sin(turn) * half * 0.6];
    parts.wood.push(grain(rod([x - dx, 0.03, z - dz], [x + dx, 0.05, z + dz], 0.03, 0.014, shade(BARK, 0.8 + 0.4 * rng()), 3, 0.001), 0, rng));
  }
  for (let index = 0; index < (low ? 3 : 12); index += 1) {
    const [x, z, turn] = [-6.2 + 1.5 * (rng() - 0.4), (rng() - 0.5) * 2.1, rng() * 6];
    const [dx, dz] = [Math.cos(turn) * 0.16, Math.sin(turn) * 0.16];
    parts.wood.push(grain(polygons([[new Vector3(x - dx, 0.02, z - dz), new Vector3(x - dz * 0.24, 0.04, z + dx * 0.24), new Vector3(x + dx, 0.025, z + dz), new Vector3(x + dz * 0.2, 0.02, z - dx * 0.2)]], shade(PALE, 0.7 + 0.4 * rng()), new Vector3(x, -1, z)), 0, rng));
  }
  parts.stains.push(blot(-4.6, 0, 1.3, 0.012, 0.45, rng), blot(3.6, 0, 2.1, 0.014, 0.62, rng));
}
