// 2-5 兩側牆頭的草木：常春藤、蕨、垂下來的迷迭香、繡球花、小針葉樹、草葉、落葉。雨天：葉色深、偏冷。單位是英尺。
import { Color, Vector3, type BufferGeometry } from 'three';
import type { Rng } from '../core/rng';
import { tinge } from './backyardHouses';
import { cardGeometry, createLeafCluster, shrub, type LeafCard } from './foliage';
import { lerp, polygons, shade } from './partShapes';
import type { Spot } from './plazaStores';
import type { Look, RainParts } from './rainKit';
import { tube } from './storefrontKit';

/** 雨天的葉色。 */
export const LEAF = [0x3f5a30, 0x4a6334, 0x36512f, 0x55693a, 0x2f472b];

/** 一叢葉片乘上一種顏色。 */
function painted(cards: readonly LeafCard[], color: number): BufferGeometry {
  const { r, g, b } = new Color(color);
  return tinge(cardGeometry(cards), () => [r, g, b]);
}

const random = (rng: Rng): number => 2 * rng() - 1;

/** 貼著朝 +Z 的牆面垂下來的藤：從 top(x) 往下，每一處垂得長短不一；out 是牆面的 z。 */
export function ivy(parts: RainParts, [x0, x1]: Spot, top: (x: number) => number, out: number, reach: number, color: number, { detail, rng }: Look): void {
  const low = detail === 'low';
  const phase = 20 * rng();
  const hang = (x: number): number => reach * (0.3 + 0.7 * Math.abs(Math.sin(x * 0.9 + phase) * Math.sin(x * 0.37 + 2 * phase)));
  const count = Math.round((x1 - x0) * reach * (low ? 1.7 : 11));
  const cards = Array.from({ length: count }, (): LeafCard => {
    const x = lerp(x0, x1, rng());
    // 牆頂多、越往下越稀；有幾片翻到牆頂上面。
    const down = hang(x) * (rng() ** 1.4 * 1.15 - 0.15);
    const half = (low ? 0.56 : 0.24) * (0.75 + 0.5 * rng());
    const turn = rng() * Math.PI * 2;
    const facing = new Vector3(0.5 * random(rng), 0.25 + 0.5 * rng(), 1).normalize();
    const across = new Vector3(Math.cos(turn), Math.sin(turn), 0).cross(facing).normalize();
    const light = 0.5 + 0.5 * rng();
    return {
      middle: new Vector3(x, top(x) - down, out + 0.08 + 0.26 * rng() - (down < 0 ? 0.5 * rng() : 0)),
      across: across.clone().multiplyScalar(half),
      up: facing.clone().cross(across).multiplyScalar(half),
      normal: facing,
      light: () => light,
      warm: 0.12 * random(rng),
    };
  });
  parts.leaves.push(painted(cards, color));
}

/** 一叢蕨：葉子從中間往外拱，尖端垂下來。每一枝是接起來的幾片，越往外越窄。 */
export function fern(parts: RainParts, x: number, y: number, z: number, size: number, color: number, { detail, rng }: Look): void {
  const [fronds, pieces] = detail === 'low' ? [6, 2] : [11, 3];
  const cards: LeafCard[] = [];
  for (let frond = 0; frond < fronds; frond += 1) {
    const angle = ((frond + 0.7 * rng()) / fronds) * Math.PI * 2;
    const [lift, long] = [0.75 + 0.4 * rng(), size * (0.8 + 0.4 * rng())];
    const point = (t: number): Vector3 => new Vector3(x + Math.cos(angle) * long * t, y + long * lift * (1.5 * t - 1.25 * t * t), z + Math.sin(angle) * long * t);
    for (let piece = 0; piece < pieces; piece += 1) {
      const [from, to] = [point(piece / pieces), point((piece + 1.12) / pieces)];
      const along = to.clone().sub(from);
      const across = new Vector3(-Math.sin(angle), 0, Math.cos(angle)).multiplyScalar(size * (0.24 - 0.12 * (piece / pieces)));
      const normal = along.clone().cross(across).normalize();
      cards.push({
        middle: from.clone().add(to).multiplyScalar(0.5),
        across,
        up: along.multiplyScalar(0.55),
        normal: normal.y < 0 ? normal.negate() : normal,
        light: (corner) => 0.45 + 0.65 * Math.min(1, Math.max(0, (corner.y - y) / (size * 0.5))),
        warm: 0.05 + 0.1 * random(rng),
      });
    }
  }
  parts.leaves.push(painted(cards, color));
}

/** 牆頭垂下來的迷迭香：細長的枝條。 */
export function rosemary(parts: RainParts, [x0, x1]: Spot, top: (x: number) => number, out: number, reach: number, { detail, rng }: Look): void {
  const low = detail === 'low';
  const count = Math.round((x1 - x0) * (low ? 4 : 15));
  const cards = Array.from({ length: count }, (): LeafCard => {
    const x = lerp(x0, x1, rng());
    const long = reach * (0.35 + 0.65 * rng());
    const start = new Vector3(x, top(x) + 0.25 * rng(), out - 0.5 * rng());
    const end = new Vector3(x + 0.35 * random(rng), start.y - long, out + 0.12 + 0.25 * rng());
    const along = end.clone().sub(start);
    const light = 0.55 + 0.45 * rng();
    return {
      middle: start.clone().add(end).multiplyScalar(0.5),
      across: new Vector3(low ? 0.34 : 0.17, 0, 0.05 * random(rng)),
      up: along.multiplyScalar(-0.5),
      normal: new Vector3(0.4 * random(rng), 0.4, 1).normalize(),
      light: (corner) => light * (corner.y > start.y - 0.3 ? 0.75 : 1),
      warm: 0.06 * random(rng),
    };
  });
  parts.leaves.push(painted(cards, 0x5d6f5a));
}

/** 繡球花：一叢寬葉，頂上幾球被雨淋褪色的花；一球是一小團花瓣，輪廓是碎的。 */
export function hydrangea(parts: RainParts, x: number, y: number, z: number, size: number, bloom: number, { detail, rng }: Look): void {
  parts.leaves.push(shrub(size, x, y + size * 0.75, z, 0x4c6a34, detail, Math.round(1e5 * rng())));
  const [heads, cards] = detail === 'low' ? [5, 9] : [9, 30];
  for (let head = 0; head < heads; head += 1) {
    const angle = 2.4 * head + rng();
    const tilt = 0.25 + 0.75 * rng();
    const out = size * tilt * 0.95;
    const radius = size * (0.21 + 0.08 * rng());
    const { r, g, b } = new Color(shade(bloom, 0.8 + 0.35 * rng()));
    parts.leaves.push(
      tinge(createLeafCluster(rng, { cards, cardSize: 0.85, clumps: 1 }), () => [r, g, b])
        .scale(radius, radius * 0.8, radius)
        .translate(x + Math.cos(angle) * out, y + size * (1.72 - 0.75 * tilt * tilt), z + Math.sin(angle) * out),
    );
  }
}

/** 庭院裡的小針葉樹：一層一層往下斜的枝葉，頂端是尖的。 */
export function conifer(parts: RainParts, x: number, y: number, z: number, height: number, { detail, rng }: Look): void {
  const [layers, around] = detail === 'low' ? [9, 6] : [13, 9];
  if (detail === 'low') {
    // 枝葉很稀：裡面補一根深色的錐，才不會像一層一層飄著。
    parts.matte.push(tube(0.03, height * 0.11, height * 0.84, x, y + height * 0.05, z, 0x1b2119, 5));
  }
  const cards: LeafCard[] = [];
  for (let layer = 0; layer < layers; layer += 1) {
    const t = layer / layers;
    const radius = height * 0.3 * (1 - t) ** 0.8 + 0.12;
    for (let branch = 0; branch < around; branch += 1) {
      const angle = ((branch + rng() * 0.8 + layer * 0.5) / around) * Math.PI * 2;
      const out = new Vector3(Math.cos(angle), 0, Math.sin(angle));
      const along = out.clone().multiplyScalar(radius).add(new Vector3(0, -radius * (0.35 + 0.25 * rng()), 0));
      const start = new Vector3(x, y + height * (0.1 + 0.88 * t), z);
      cards.push({
        middle: start.clone().addScaledVector(along, 0.55),
        across: new Vector3(-out.z, 0.15, out.x).multiplyScalar(radius * 0.42),
        up: along.clone().multiplyScalar(0.55),
        normal: out.clone().add(new Vector3(0, 0.8, 0)).normalize(),
        light: (corner) => 0.32 + 0.75 * Math.min(1, Math.hypot(corner.x - x, corner.z - z) / Math.max(0.3, radius)),
        warm: 0.06 * random(rng),
      });
    }
  }
  parts.leaves.push(painted(cards, 0x35503a));
}

/** 樹林邊上的一大叢矮樹：葉子細碎，輪廓一團一團的。size 是半徑。 */
export function thicket(parts: RainParts, x: number, y: number, z: number, size: number, color: number, { detail, rng }: Look): void {
  const cluster = createLeafCluster(rng, detail === 'low' ? { cards: 56, cardSize: 0.56, clumps: 6 } : { cards: 150, cardSize: 0.36, clumps: 8 });
  const { r, g, b } = new Color(color);
  parts.leaves.push(tinge(cluster, () => [r, g, b]).scale(size, size * (0.7 + 0.3 * rng()), size * 0.8).translate(x, y + size * 0.45, z));
}

/** 一片草葉：從 (x, y, z) 往上長，尖端倒向一邊；一片葉子一個三角形，朝著街道。 */
export function blades(spots: readonly (readonly [x: number, y: number, z: number])[], tall: number, color: number, rng: Rng): BufferGeometry {
  const faces: Vector3[][] = [];
  const tones: number[] = [];
  for (const [x, y, z] of spots) {
    const turn = 1.1 * random(rng);
    const [wide, high] = [0.035 + 0.035 * rng(), tall * (0.6 + 0.8 * rng())];
    const [dx, dz] = [Math.cos(turn) * wide, -Math.sin(turn) * wide];
    faces.push([new Vector3(x - dx, y, z - dz), new Vector3(x + dx, y, z + dz), new Vector3(x + high * 0.7 * random(rng), y + high, z + high * (0.5 * random(rng) + 0.15))]);
    tones.push(shade(color, 0.7 + 0.7 * rng()));
  }
  const geometry = polygons(faces, tones);
  // 法線朝上：草地的明暗才和底下的土一致；葉尖比根部亮。
  const normals = geometry.getAttribute('normal');
  for (let index = 0; index < normals.count; index += 1) {
    normals.setXYZ(index, 0, 0.8, 0.6);
  }
  return tinge(geometry, (_x, _y, _z, index) => (index % 3 === 2 ? 1.05 : 0.6));
}

const FALLEN = [0x8a6a2c, 0x6f4a22, 0x9a7a34, 0x5a3a1e, 0x7a5a24];

/** 濕的落葉：平貼在 height(x, z) 上，每一片朝不同方向；spots 是平面圖上的位置。 */
export function fallenLeaves(spots: readonly Spot[], height: (x: number, z: number) => number, size: number, rng: Rng): BufferGeometry {
  const faces: Vector3[][] = [];
  const tones: number[] = [];
  for (const [x, z] of spots) {
    const [turn, long] = [rng() * Math.PI, size * (0.7 + 0.6 * rng())];
    const [c, s] = [Math.cos(turn) * long, Math.sin(turn) * long];
    const corner = (u: number, v: number): Vector3 => {
      const [px, pz] = [x + c * u - s * v, z + s * u + c * v];
      return new Vector3(px, height(px, pz) + 0.03 + 0.05 * rng(), pz);
    };
    faces.push([corner(-0.5, 0), corner(0.05, 0.32), corner(0.55, 0), corner(0.05, -0.32)]);
    tones.push(shade(FALLEN[Math.floor(rng() * FALLEN.length)] ?? 0x6f4a22, 0.6 + 0.6 * rng()));
  }
  return polygons(faces, tones);
}
