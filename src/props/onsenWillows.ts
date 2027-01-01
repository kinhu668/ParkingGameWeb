// 5-5 河邊的柳樹：冬天葉子落光了，剩下彎彎曲曲的老枝與垂下來的細枝條，朝上的一面積著雪。
// 兩種長法，各是一組實例；擋在鏡頭與車之間的那一棵自己淡掉。單位是英尺，樹自己的座標：原點在樹腳，−x 是街、+x 是河。
import { DoubleSide, Group, InstancedMesh, Matrix4, Vector3, type BufferGeometry, type Material } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createRng, type Rng } from '../core/rng';
import { ftToM } from '../core/units';
import { AMBIENT_OCCLUSION_MATERIAL } from '../render/ambientOcclusionFlag';
import { tinge } from './backyardHouses';
import { noise, ramp } from './beachProfile';
import type { Limb } from './cherryGrowth';
import { createBarkMaterial, limbGeometry } from './cherryWood';
import { createLeafOcclusionMaterial } from './foliage';
import { occluderBox, registerOccluders, type OccluderPart } from './occluders';
import { lerp } from './partShapes';
import { createSnowMaterial, SNOW } from './snowKit';
import type { BuildingOptions } from './storefrontKit';
import { directionAt, meshOf } from './tubes';

/** 樹在街上的哪裡：x、z、轉幾度、放大幾倍。由南到北，兩種長法輪流。 */
const ROW = [[-1.64, 86.94, -14, 0.96], [-1.64, 54.46, 10, 1], [-1.64, -39.37, 16, 1.02], [-1.64, -70.54, -10, 0.97], [-1.64, -108.27, 8, 1.04]] as const;
/** 街上面的細枝最低到這裡：車道的淨空是 9.8 ft，樹轉了一點、縮了一點也不能低於它。 */
const OVER_LANE = 10.4;
const BARK = 0.62;

/** 一根枝：從哪裡、往哪邊（弧度，0 是河、π 是街）、伸多遠、升多高、枝梢再垂多少、多粗。 */
interface Reach {
  readonly start: Vector3;
  readonly turn: number;
  readonly out: number;
  readonly up: number;
  readonly droop: number;
  readonly thick: readonly [root: number, tip: number];
  readonly order: 1 | 2;
  readonly steps: number;
}

/** 先往上再往外拱出去，最後往下垂；老柳樹的枝沒有一根是直的，一路慢慢地歪來歪去。 */
function reachOut(rng: Rng, { start, turn, out, up, droop, thick: [root, tip], order, steps }: Reach): Limb {
  const [phase, curl, wander] = [rng() * 6.28, 0.9 * (rng() - 0.5), 0.09 * out];
  const points = Array.from({ length: steps + 1 }, (_, index) => {
    const t = index / steps;
    const [far, heading] = [out * t ** 1.35, turn + curl * t];
    return new Vector3(
      start.x + Math.cos(heading) * far + wander * (Math.sin(t * 6 + phase) - Math.sin(phase)),
      start.y + up * Math.sin(t * 1.73) - droop * t ** 3,
      start.z + Math.sin(heading) * far + wander * (Math.cos(t * 5 + phase) - Math.cos(phase)),
    );
  });
  return { order, points, radii: points.map((_, index) => lerp(root, tip, (index / steps) ** 0.75)), overStreet: false };
}

/** 枝上從根算起 t（0–1）的地方。 */
const along = ({ points }: Limb, t: number): Vector3 => {
  const at = t * (points.length - 1);
  const index = Math.min(points.length - 2, Math.floor(at));
  return (points[index] ?? new Vector3()).clone().lerp(points[index + 1] ?? new Vector3(), at - index);
};

/** 細枝條一節一節在哪裡：頭上彎的地方密一點。 */
const [BENDS, FEW_BENDS] = [[0, 0.06, 0.15, 0.3, 0.6, 1], [0, 0.12, 0.36, 1]] as const;

/** 從枝上垂下來的一根細枝條：先往外拋一點，再直直往下。 */
function withy(rng: Rng, from: Vector3, turn: number, low: boolean): Limb {
  const out = 0.4 + 1.3 * rng();
  const [x, z] = [from.x + Math.cos(turn) * out, from.z + Math.sin(turn) * out];
  // 街上面的剪齊；過了護欄，越往河面垂得越低。
  const lowest = x < 0.9 ? OVER_LANE + 1.4 * rng() : lerp(8.4, 3.6, Math.min(1, (x - 0.9) / 4)) + 2.6 * rng();
  const end = Math.max(lowest, from.y - 10.5 - 2 * rng());
  const [sway, phase] = [0.1 + 0.16 * rng(), rng() * 6];
  const bends = low ? FEW_BENDS : BENDS;
  const points = bends.map((t) => {
    const over = 1 - (1 - t) ** 3;
    return new Vector3(
      lerp(from.x, x, over) + sway * t * Math.sin(t * 3 + phase),
      from.y + 0.42 * out * Math.sin(Math.min(1, t * 3) * Math.PI) - (from.y - end) * t ** 1.4,
      lerp(from.z, z, over) + sway * t * Math.cos(t * 2.6 + phase),
    );
  });
  return { order: 2, points, radii: bends.map((t) => lerp(0.028, 0.012, t)), overStreet: false };
}

interface Willow {
  readonly limbs: readonly Limb[];
  readonly withies: readonly Limb[];
}

function grow(seed: number, low: boolean): Willow {
  const rng = createRng(seed);
  const lean = 0.35 + 0.3 * rng();
  const heights = [-0.3, 0.6, 1.8, 3.2, 4.6, 6, 7.2, 8.1];
  const sway = (turn: number): number => Math.sin(turn + seed) - Math.sin(seed);
  const trunk: Limb = {
    order: 0,
    points: heights.map((y) => new Vector3(lean * Math.max(0, y / 8) ** 1.6 + 0.16 * sway(0.9 * y), y, 0.24 * sway(0.62 * y))),
    radii: [0.56, 0.5, 0.44, 0.41, 0.4, 0.42, 0.44, 0.24],
    overStreet: false,
  };
  const [count, steps] = low ? [4, 7] : [6, 12];
  const first = rng() * 6;
  const boughs = Array.from({ length: count }, (_, index) => {
    const turn = first + (index / count) * Math.PI * 2 + 0.5 * (rng() - 0.5);
    // 往街伸的短一點、高一點。
    const lane = Math.max(0, -Math.cos(turn));
    return reachOut(rng, {
      start: along(trunk, 0.8 + 0.17 * rng()), turn, out: 4.4 + 2 * rng() - 0.8 * lane, up: 7.6 + 2.8 * rng() + 0.9 * lane, droop: 1.6, thick: [0.25, 0.06], order: 1, steps,
    });
  });
  const branches = boughs.flatMap((bough) =>
    Array.from({ length: low ? 1 : 4 }, (_, branch) => {
      const start = along(bough, low ? 0.65 : 0.36 + 0.18 * branch);
      const turn = Math.atan2(start.z, start.x) + (branch % 2 === 0 ? 1 : -1) * (0.45 + 0.7 * rng());
      return reachOut(rng, { start, turn, out: 2 + 2 * rng(), up: 0.9 + 1.2 * rng(), droop: 1.5, thick: [0.075, 0.026], order: 2, steps: low ? 3 : 5 });
    }),
  );
  const carriers = [...boughs, ...branches];
  const withies = carriers.flatMap((limb) =>
    Array.from({ length: 6 }, (_, index) => {
      const from = along(limb, Math.min(0.99, 0.4 + 0.1 * (index + rng())));
      return withy(rng, from, Math.atan2(from.z, from.x) + 1.9 * (rng() - 0.5), low);
    }),
  );
  return { limbs: [trunk, ...carriers], withies };
}

/** 細枝條離得再近也只有兩三個像素寬：一條扁的帶子就好（樹皮的材質兩面都畫），每一根朝的方向不同。 */
function strand({ points, radii }: Limb, turn: number): BufferGeometry {
  const [x, z] = [Math.cos(turn), Math.sin(turn)];
  const sides = points.flatMap((point, index) => [-1.4, 1.4].map((side) => point.clone().add(new Vector3(x, 0, z).multiplyScalar(side * (radii[index] ?? 0)))));
  const indices = points.slice(1).flatMap((_, index) => [0, 1, 3, 0, 3, 2].map((corner) => 2 * index + corner));
  return meshOf(sides.flatMap((point) => point.toArray()), sides.flatMap(() => [-z, 0, x]), indices, 0xffffff);
}

/** 枝條與細枝條：老皮的顏色，細枝有幾根沾著雪。 */
function woodOf({ limbs, withies }: Willow, low: boolean): BufferGeometry {
  const rng = createRng(0x11b);
  const sides = low ? [6, 3, 3] : [13, 5, 3];
  return mergeGeometries([
    ...limbs.map((limb) => tinge(limbGeometry(limb, sides[limb.order] ?? 3, 1, rng), () => BARK)),
    ...withies.map((limb, index) => tinge(strand(limb, 2.4 * index), () => (index % 5 === 0 ? 1.1 : 0.58))),
  ]);
}

/** 積在枝上的雪：順著枝的上緣一條，越平的地方越厚，太斜的地方留不住。 */
function rime({ points, radii }: Limb, seed: number): BufferGeometry {
  const [positions, indices]: [number[], number[]] = [[], []];
  points.forEach((point, index) => {
    const ahead = directionAt(points, index, false);
    const right = new Vector3(-ahead.z, 0, ahead.x).normalize();
    const radius = radii[index] ?? 0;
    const flat = ramp(0.86, 0.4, Math.abs(ahead.y)) * (0.55 + 0.75 * noise(index * 0.8, 3.1, seed));
    const end = index === 0 || index === points.length - 1 ? 0 : 1;
    const [half, rise] = [1.02 * radius * flat + 0.012, (0.6 * radius + 0.09) * flat * end];
    for (const side of [-1, 0, 1]) {
      positions.push(...point.clone().addScaledVector(right, side * half).add(new Vector3(0, side === 0 ? 0.9 * radius + rise : 0.45 * radius, 0)).toArray());
    }
    if (index > 0) {
      const at = index * 3;
      indices.push(at - 3, at - 2, at + 1, at - 3, at + 1, at, at - 2, at - 1, at + 2, at - 2, at + 2, at + 1);
    }
  });
  const ribbon = meshOf(positions, positions.map((_, index) => (index % 3 === 1 ? 1 : 0)), indices, SNOW);
  ribbon.computeVertexNormals();
  return ribbon;
}

/** 大枝與小枝上的雪。 */
const snowOf = ({ limbs }: Willow): BufferGeometry => mergeGeometries(limbs.filter(({ order }) => order > 0).map(rime));

/** 整排的柳樹。 */
export function createWillows(name: string, options: BuildingOptions): Group {
  const { detail } = options;
  const low = detail === 'low';
  const group = new Group();
  const scale = ftToM(1);
  const [bark, snow] = [createBarkMaterial(detail), createSnowMaterial(detail)];
  bark.side = DoubleSide;
  const parts: OccluderPart[][] = ROW.map(() => []);
  for (const kind of [0, 1]) {
    const willow = grow(kind === 0 ? 0x3a1 : 0x77d, low);
    const mine = ROW.map((_, index) => index).filter((index) => index % 2 === kind);
    const add = (geometry: BufferGeometry, material: Material, label: string): InstancedMesh => {
      const mesh = new InstancedMesh(geometry.scale(scale, scale, scale), material, mine.length);
      mine.forEach((index, slot) => {
        const [x, z, turn, size] = ROW[index] ?? ROW[0];
        const place = new Matrix4().makeRotationY((turn * Math.PI) / 180).scale(new Vector3(size, size, size)).setPosition(ftToM(x), 0, ftToM(z));
        mesh.setMatrixAt(slot, place);
        parts[index]?.push({ mesh, index: slot });
      });
      mesh.name = `${name}:${label}${String(kind)}`;
      [mesh.castShadow, mesh.receiveShadow] = [true, true];
      group.add(mesh);
      return mesh;
    };
    // 細枝條疊在一起，環境光遮蔽會算出黑邊；它自己不吃遮蔽。
    add(woodOf(willow, low), bark, 'willow').userData[AMBIENT_OCCLUSION_MATERIAL] = createLeafOcclusionMaterial(bark);
    add(snowOf(willow), snow, 'willowSnow');
  }
  registerOccluders(
    group,
    ROW.map(([x, z], index) => ({
      // 樹冠是圓的（半徑 6.5 ft）：方塊只量枝條密的中間，旁邊疏疏的幾根擋不住車，不必把整棵淡掉。
      boxes: ([[0, 8.5, 1.3], [8.5, 20.5, 6.5]] as const).map(([from, to, wide]) =>
        occluderBox({ x: ftToM(x), y: ftToM((from + to) / 2), z: ftToM(z) }, { x: ftToM(wide), y: ftToM(to - from), z: ftToM(wide) }),
      ),
      parts: parts[index] ?? [],
      passable: true,
    })),
  );
  return group;
}
