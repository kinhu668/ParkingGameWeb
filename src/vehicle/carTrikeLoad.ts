// 三輪貨車載的菜：剛從市場回來，要送到商店街的菜店。木條釘的菜箱裝著高麗菜、蘋果與白蘿蔔，下面一層埋在貨斗裡，
// 上面一層用兩條麻繩綁在貨斗的鉤上；尾板前面一箱高麗菜、一疊摺起來的草蓆，上面擱著一把白蘿蔔。
// 都是帶頂點顏色的 cargo（沒有光澤）。
import { Color, SphereGeometry, Vector3, type BufferGeometry } from 'three';
import { createRng, type Rng } from '../core/rng';
import { block, only, shade } from '../props/partShapes';
import { pipe } from '../props/tubes';
import type { VehicleDetail } from '../render/quality';
import { sparse } from './carBubbleKit';
import { merged, normalized, steps } from './carFittings';
import { dyed, sheet, tube } from './carSurferKit';
import type { Point3 } from './facetBuilder';
import { HOOKS_ZM } from './carTrikeBed';

/** 杉木箱：新的、放久了的，深淺不一。 */
const WOOD = [0xb39063, 0xa27f53, 0xbd9b6d, 0x957349] as const;
const [ROPE, STRAW] = [0xa58a5a, 0xb7a264] as const;
/** 上面一層箱子的底。 */
const UPPER_YM = 0.79;

/** 一箱：中心與底、長（沿 X）× 高 × 寬（沿 Z）、裝什麼。 */
interface Crate {
  readonly at: Point3;
  readonly size: Point3;
  readonly fill: 'cabbage' | 'apple' | 'daikon';
  /** 沉在貨斗的邊底下，只看得到箱口。 */
  readonly sunk?: true;
}
const CRATES: readonly Crate[] = [
  { at: [-0.287, UPPER_YM, 0.405], size: [0.53, 0.245, 0.33], fill: 'cabbage' },
  { at: [0.283, UPPER_YM, 0.412], size: [0.53, 0.245, 0.33], fill: 'apple' },
  { at: [-0.28, UPPER_YM, 0.772], size: [0.53, 0.245, 0.33], fill: 'daikon' },
  { at: [0.287, UPPER_YM, 0.765], size: [0.53, 0.245, 0.33], fill: 'cabbage' },
  { at: [-0.29, 0.56, 1.2], size: [0.53, 0.245, 0.36], fill: 'cabbage', sunk: true },
];

/** 用木條釘的箱子：長邊短邊各三條，外側的兩個角各一根方柱露在外面；裡面看下去是暗的。 */
function createCrate({ at: [x, y, z], size: [lengthM, heightM, widthM], sunk }: Crate, detail: VehicleDetail, rng: Rng): BufferGeometry[] {
  const [halfX, halfZ, thinM] = [lengthM / 2, widthM / 2, 0.006];
  const wood = (): number => shade(WOOD[Math.floor(rng() * WOOD.length)] ?? WOOD[0], 0.84 + 0.26 * rng());
  const rows = detail === 'high' ? 3 : 2;
  const slatM = (0.82 * heightM) / rows;
  const slats = steps(0, heightM - slatM, rows - 1).slice(sunk ? -1 : 0).flatMap((upM) =>
    [-1, 1].flatMap((side) => [
      only(block(x - halfX, x + halfX, y + upM, y + upM + slatM, z + side * halfZ - thinM, z + side * halfZ + thinM, wood()), side > 0 ? 'front' : 'back', 'up'),
      only(block(x + side * halfX - thinM, x + side * halfX + thinM, y + upM, y + upM + slatM, z - halfZ, z + halfZ, wood()), side > 0 ? 'right' : 'left', 'up'),
    ]),
  );
  const outer = Math.sign(x);
  const posts = [-1, 1].map((sideZ) => {
    const [postX, postZ] = [x + outer * (halfX + 0.012), z + sideZ * (halfZ - 0.024)];
    return only(block(postX - 0.007, postX + 0.007, y, y + heightM + 0.003, postZ - 0.02, postZ + 0.02, wood()), outer > 0 ? 'right' : 'left', 'front', 'back', 'up');
  });
  const inside = block(x - halfX + thinM, x + halfX - thinM, y, y + 0.72 * heightM, z - halfZ + thinM, z + halfZ - thinM, 0x3b2e20);
  return [...slats, ...(detail === 'high' && !sunk ? posts : []), only(inside, 'left', 'right', 'front', 'back', 'up')];
}

/** 一顆高麗菜或蘋果，只有上半個；paint 給第幾片葉子、離頂端多遠是什麼顏色。 */
function ball(radiusM: number, [x, y, z]: Point3, [around, down]: readonly [number, number], paint: (turn: number, dropped: number) => Color, rng: Rng): BufferGeometry {
  const geometry = normalized(new SphereGeometry(radiusM, around, down, 0, 2 * Math.PI, 0, 0.53 * Math.PI));
  const tone = 0.86 + 0.24 * rng();
  dyed(geometry, (at) => paint(Math.round((Math.atan2(at.z, at.x) / (2 * Math.PI)) * around), 1 - at.y / radiusM).multiplyScalar(tone));
  return geometry.rotateY(6 * rng()).rotateX(0.5 * (rng() - 0.5)).rotateZ(0.5 * (rng() - 0.5)).translate(x, y, z);
}

/** 高麗菜：葉脈是淺的，越下面的外葉越綠。 */
const cabbage = (turn: number, dropped: number): Color => new Color(turn % 2 === 0 ? 0xbccf92 : 0x86a85a).lerp(new Color(0x44702f), 0.6 * dropped);
/** 蘋果：紅的，有的面帶一點黃。 */
const apple = (turn: number, dropped: number): Color => new Color(0x9c2219).lerp(new Color(0xb9672f), turn === 1 ? 0.45 : 0.3 * dropped);

/** 一條白蘿蔔：頭在 from、尾巴往 to 收尖；葉子從頭上往外撒開、往下垂。 */
function createDaikon(from: Point3, to: Point3, detail: VehicleDetail, rng: Rng): BufferGeometry[] {
  const [head, tip] = [new Vector3(...from), new Vector3(...to)];
  const along = tip.clone().sub(head).normalize();
  const sideways = new Vector3(0, 1, 0).cross(along).normalize();
  const sides = detail === 'high' ? 6 : 4;
  const root = [[0, 0.028], [0.08, 0.036], [0.7, 0.031], [0.94, 0.012]] as const;
  const rings = root.slice(detail === 'high' ? 0 : 1).map(([share, radiusM]) =>
    steps(0, 2 * Math.PI, sides).map((turnRad): Point3 => head.clone().lerp(tip, share).addScaledVector(sideways, radiusM * Math.cos(turnRad)).add(new Vector3(0, radiusM * Math.sin(turnRad), 0)).toArray()),
  );
  const [white, crown] = [new Color(0xe6e4d6), new Color(0xb9cf9a)];
  const body = dyed(sheet(rings, (at) => at.clone().sub(head.clone().addScaledVector(along, at.clone().sub(head).dot(along))).toArray()), (at) => (at.distanceTo(head) < 0.045 ? crown : white));
  const leaves = [-0.35, 0.4, -1].slice(0, detail === 'high' ? 3 : 2).flatMap((aim) => {
    const [fan, liftM] = [aim + 0.5 * (rng() - 0.5), 0.05 * rng()];
    const out = along.clone().multiplyScalar(-Math.cos(fan)).addScaledVector(sideways, Math.sin(fan));
    const across = new Vector3(0, 1, 0).cross(out).normalize();
    const longM = 0.14 + 0.05 * rng();
    const spine = [[0, 0, 0.008], [0.4, 0.02 + 0.4 * liftM, 0.019], [0.75, 0.022 + 0.8 * liftM, 0.025], [1, liftM, 0.005]] as const;
    const edge = (side: number): Point3[] => spine.map(([share, upM, halfM]) => head.clone().addScaledVector(out, share * longM).addScaledVector(across, side * halfM).add(new Vector3(0, upM, 0)).toArray());
    const green = shade(0x5d8a3a, 0.8 + 0.4 * rng());
    return [dyed(sheet([edge(-1), edge(1)], [0, 1, 0]), green), dyed(sheet([edge(-1), edge(1)], [0, -1, 0]), shade(green, 0.7))];
  });
  return [body, ...leaves];
}

/** 裝進箱子裡的東西：頂面比箱口高一點。 */
function createFill({ at: [x, y, z], size: [lengthM, heightM, widthM], fill }: Crate, detail: VehicleDetail, rng: Rng): BufferGeometry[] {
  const high = detail === 'high';
  if (fill === 'daikon') {
    return steps(-0.36 * widthM, 0.36 * widthM, high ? 3 : 2).flatMap((acrossM, index) => {
      const side = index % 2 === 0 ? -1 : 1;
      return createDaikon([x + side * 0.43 * lengthM, y + heightM + 0.004, z + acrossM], [x - side * 0.4 * lengthM, y + heightM - 0.012, z + acrossM + 0.03 * (rng() - 0.5)], detail, rng);
    });
  }
  const [columns, rows, radiusM] = fill === 'cabbage' ? [3, 2, 0.086] : [high ? 5 : 4, high ? 3 : 2, high ? 0.053 : 0.066];
  const mesh = fill === 'cabbage' ? ([high ? 9 : 5, high ? 3 : 2] as const) : ([high ? 7 : 4, 2] as const);
  return steps(0, columns - 1, columns - 1).flatMap((column) =>
    steps(0, rows - 1, rows - 1).map((row) => {
      const spot = (index: number, count: number, wideM: number): number => ((index + 0.5) / count - 0.5) * (wideM - 0.012) + 0.012 * (rng() - 0.5);
      return ball(radiusM * (0.95 + 0.1 * rng()), [x + spot(column, columns, lengthM), y + heightM - 0.42 * radiusM + 0.014 * rng(), z + spot(row, rows, widthM)], mesh, fill === 'cabbage' ? cabbage : apple, rng);
    }),
  );
}

/** 摺成一疊的草蓆：一層一層，摺邊朝車尾；稻草的紋路是深淺相間的長條。 */
function createMat(rng: Rng): BufferGeometry[] {
  return [0, 1].map((layer) => {
    const [y0, slipM] = [0.75 + 0.05 * layer, 0.012 * (rng() - 0.5)];
    return only(block(0.03 + slipM, 0.53 + slipM, y0, y0 + 0.044, 1.03, 1.4 + slipM, shade(STRAW, 0.8 + 0.3 * rng())), 'left', 'right', 'front', 'back', 'up');
  });
}

/** 麻繩：勾在左邊的鉤上，貼著箱子上來、越過菜，再下到右邊的鉤。 */
function createRope(zM: number, detail: VehicleDetail): BufferGeometry {
  const top = UPPER_YM + 0.245;
  const right = [[0.05, top + 0.035], [0.29, top + 0.058], [0.5, top + 0.03], [0.566, top + 0.004], [0.576, 0.87], [0.618, 0.838], [0.624, 0.8]] as const;
  const own = sparse(right, detail);
  const path = [...own.map(([x, y]) => [-x, y] as const).reverse(), ...own];
  return normalized(pipe(path.map(([x, y], index): Point3 => [x, y, zM + 0.02 * Math.sin(1.7 * index)]), 0.0062, ROPE, detail === 'high' ? 4 : 3, 'open'));
}

export function createTrikeLoad(detail: VehicleDetail): BufferGeometry {
  const rng = createRng(1959);
  const bundle = [-0.09, 0, 0.09].slice(0, detail === 'high' ? 3 : 2);
  return merged([
    // 埋在貨斗裡的那一層只看得到邊上一點點。
    ...[0.41, 0.77].map((z) => only(block(-0.55, 0.55, 0.66, UPPER_YM - 0.004, z - 0.165, z + 0.165, shade(WOOD[1], 0.62)), 'left', 'right', 'front', 'back', 'up')),
    ...CRATES.flatMap((crate) => [...createCrate(crate, detail, rng), ...createFill(crate, detail, rng)]),
    ...createMat(rng),
    ...bundle.flatMap((acrossM) => createDaikon([0.2 + acrossM, 0.888, 1.29], [0.25 + 1.2 * acrossM, 0.885, 0.965], detail, rng)),
    // 綁住這把白蘿蔔的草繩。
    dyed(tube([[0.065, 0.86, 1.17], [0.085, 0.925, 1.17], [0.355, 0.925, 1.17], [0.375, 0.86, 1.17]], 0.006, 3), ROPE),
    ...HOOKS_ZM.slice(0, 2).map((z) => createRope(z, detail)),
  ].map((geometry) => normalized(geometry)));
}
