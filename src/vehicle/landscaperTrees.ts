// 造景公司的貨車載的樹苗：麻布包的土球、綁著竹竿的細樹幹、一枝一枝的葉子。單位是公尺。
import { Vector3, type BufferGeometry } from 'three';
import type { Rng } from '../core/rng';
import { skin, tapered } from '../props/furnitureShapes';
import { polygons, rod, shade, type Point } from '../props/partShapes';
import { pipe } from '../props/tubes';
import { merged, normalized } from './carFittings';
import { DECK_Y, pick } from './truckBed';

const UP = new Vector3(0, 1, 0);
export const between = (rng: Rng, low: number, high: number): number => low + (high - low) * rng();
const anyWay = (rng: Rng): Vector3 => {
  const [y, angle] = [2 * rng() - 1, 2 * Math.PI * rng()];
  const flat = Math.sqrt(1 - y * y);
  return new Vector3(flat * Math.cos(angle), y, flat * Math.sin(angle));
};

export interface Sapling {
  readonly x: number;
  readonly z: number;
  /** 最高的葉尖、樹冠的高與半徑、一片葉子多長。 */
  readonly topYM: number;
  readonly crownM: number;
  readonly radiusM: number;
  readonly leafM: number;
  readonly leaves: readonly [number, ...number[]];
}

/** 樹冠：葉子沿著小枝左右長、枝頭再一片，小枝一根一根蓋在樹冠的表面上；裡面另外幾片暗的，才不會一眼看穿。 */
function createCrown({ x, z, topYM, crownM, radiusM, leafM, leaves }: Sapling, rng: Rng, high: boolean): { leaves: BufferGeometry; twigs: Vector3[] } {
  const [sprays, pairs, scale, fill] = high ? [46, 3, 1, 2] : [44, 1, 1.75, 1];
  const middle = new Vector3(x, topYM - crownM / 2, z);
  const reach = new Vector3(radiusM, crownM / 2, radiusM);
  const faces: Vector3[][] = [];
  const colors: number[] = [];
  /** 沿中脈折起來的菱形；low 的與樹冠裡面的（folded = false）只有一個三角形。stem 是葉柄、along 是葉尖的方向、facing 是葉面的方向。 */
  const addLeaf = (stem: Vector3, along: Vector3, facing: Vector3, longM: number, color: number, folded: boolean): void => {
    const across = facing.clone().cross(along).normalize();
    const at = (ahead: number, side: number, lift: number): Vector3 => stem.clone().addScaledVector(along, ahead * longM).addScaledVector(across, side * longM).addScaledVector(facing, lift * longM);
    const widest = folded ? 0.42 : 0.1;
    const [tip, left, right] = [at(1, 0, -0.12), at(widest, 0.27, 0.07), at(widest, -0.27, 0.07)];
    faces.push(...(folded ? [[stem, right, tip], [stem, tip, left]] : [[left, right, tip]]));
    colors.push(...(folded ? [color, shade(color, 0.93)] : [color]));
  };
  const twigs: Vector3[] = [];
  for (let spray = 0; spray < sprays; spray += 1) {
    // 一圈一圈從頂上繞下來，越往上越窄。
    const y = 1 - (2 * (spray + 0.5)) / sprays;
    const angle = spray * 2.4 + 0.7 * rng();
    const flat = Math.sqrt(1 - y * y) * (1 - 0.22 * y);
    const way = new Vector3(flat * Math.cos(angle), y, flat * Math.sin(angle));
    // 頂上那幾枝不要離樹幹太遠。
    const depth = spray < 3 ? 0.72 : between(rng, 0.55, 0.92);
    const hub = way.clone().multiply(reach);
    const outward = way.clone().addScaledVector(UP, 0.35).normalize();
    const facing = outward.clone().addScaledVector(anyWay(rng), 0.6).normalize();
    const along = anyWay(rng).addScaledVector(UP, 0.75);
    along.addScaledVector(facing, -along.dot(facing)).normalize();
    const side = facing.clone().cross(along);
    const long = leafM * scale * between(rng, 0.88, 1.12);
    const light = between(rng, 0.86, 1.1) * (0.62 + 0.42 * depth) * (0.95 + 0.1 * y);
    const at = hub.clone().multiplyScalar(depth).add(middle).addScaledVector(along, -0.5 * pairs * 0.55 * long);
    const leaf = (step: number, turn: number): void => {
      const lean = facing.clone().addScaledVector(anyWay(rng), 0.4).normalize();
      addLeaf(at.clone().addScaledVector(along, step * 0.55 * long), along.clone().multiplyScalar(0.62).addScaledVector(side, turn).normalize(), lean, long * between(rng, 0.82, 1.12), shade(pick(rng, leaves), light * between(rng, 0.88, 1.12)), high);
    };
    for (let pair = 0; pair < pairs; pair += 1) {
      leaf(pair, 0.8);
      leaf(pair + 0.35, -0.8);
    }
    leaf(pairs, 0.05);
    for (let inner = 0; inner < fill; inner += 1) {
      const stem = hub.clone().multiplyScalar(between(rng, 0.35, 0.6)).addScaledVector(anyWay(rng), 0.06).add(middle);
      addLeaf(stem, anyWay(rng).cross(outward).normalize(), outward, high ? 0.17 : 0.27, shade(pick(rng, leaves), between(rng, 0.42, 0.56)), false);
    }
    twigs.push(at);
  }
  const crown = polygons(faces, colors);
  // 法線往樹冠外面靠一半：整棵樹才有受光的一面與背光的一面，不是每片葉子各亮各的。
  const [positions, normals] = [crown.getAttribute('position'), crown.getAttribute('normal')];
  for (let index = 0; index < positions.count; index += 1) {
    const outward = new Vector3().fromBufferAttribute(positions, index).sub(middle).divide(reach).normalize();
    const normal = new Vector3().fromBufferAttribute(normals, index).lerp(outward, 0.5).normalize();
    normals.setXYZ(index, normal.x, normal.y, normal.z);
  }
  // 最高的葉尖剛好在 topYM：車高與碰撞盒是同一個數字。
  crown.computeBoundingBox();
  const lift = topYM - (crown.boundingBox?.max.y ?? topYM);
  return { leaves: crown.translate(0, lift, 0), twigs: twigs.map((twig) => twig.setY(twig.y + lift)) };
}

/** 麻布包的土球：底是平的、上面收攏綁在樹幹上，繞兩道麻繩。 */
function createRootBall(x: number, z: number, rng: Rng, high: boolean): BufferGeometry[] {
  const sides = high ? 9 : 6;
  const burlap = shade(0x8f7650, between(rng, 0.85, 1.08));
  const lumps = Array.from({ length: sides }, () => between(rng, 0.93, 1.06));
  const rings = (high ? [[0, 0.19], [0.1, 0.248], [0.26, 0.245], [0.36, 0.17], [0.43, 0.05]] : [[0, 0.2], [0.18, 0.26], [0.36, 0.17], [0.43, 0.05]]).map(([up = 0, radius = 0]) =>
    lumps.map((lump, side) => {
      const angle = (side / sides) * Math.PI * 2;
      return new Vector3(x + radius * lump * Math.cos(angle), DECK_Y + up, z + radius * lump * Math.sin(angle));
    }),
  );
  const rope = (angle: number): BufferGeometry => {
    const around = (turn: number, radius: number, up: number): Point => [x + radius * Math.cos(turn), DECK_Y + up, z + radius * Math.sin(turn)];
    return pipe([around(angle, 0.25, 0.06), around(angle + 0.45, 0.262, 0.24), around(angle + 1.3, 0.12, 0.415), around(angle + 2.4, 0.262, 0.24), around(angle + 2.9, 0.25, 0.06)], 0.007, shade(burlap, 0.6), 3, 'open');
  };
  return [skin(rings, burlap), ...(high ? [rope(0.4), rope(2.3)] : [])];
}

/** 一棵樹苗。 */
export function createSapling(tree: Sapling, rng: Rng, high: boolean): BufferGeometry {
  const { x, z, topYM, crownM } = tree;
  const { leaves, twigs } = createCrown(tree, rng, high);
  const base = topYM - crownM;
  const lean = between(rng, -0.03, 0.03);
  const bark = 0x5d5044;
  const trunk: Point[] = [[x, DECK_Y + 0.4, z], [x + lean, (DECK_Y + 0.4 + base) / 2, z - lean], [x - lean, base + 0.15, z], [x, topYM - 0.08, z + 0.02]];
  // 小枝從樹幹斜斜往上長到葉子那裡。
  const branches = twigs
    .filter((_, index) => high && (index === 0 || index % 3 === 1))
    .map((twig) => rod([x, Math.max(base, twig.y - 1.1 * Math.hypot(twig.x - x, twig.z - z)), z], [twig.x, twig.y, twig.z], 0.009, 0.004, bark, 3, 0.004));
  const stake: Point = [x + 0.03, base + 0.3, z - 0.02];
  return merged(
    [
      ...createRootBall(x, z, rng, high),
      tapered(trunk, 0.02, 0.008, bark, high ? 5 : 3, 'open'),
      ...branches,
      leaves,
      // 扶著樹幹的竹竿與綠色的綁帶。
      ...(high ? [rod([x + 0.05, DECK_Y + 0.34, z - 0.03], stake, 0.01, 0.009, 0x9c8450, 4, 0.004), rod([x + 0.016, base - 0.06, z - 0.012], [x + 0.016, base - 0.02, z - 0.012], 0.034, 0.034, 0x3f7a4c, 6, 0.001)] : []),
    ].map(normalized),
  );
}
