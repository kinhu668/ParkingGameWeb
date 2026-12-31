// 輕型敞篷車的外部小零件：門把、噴水嘴、拖車鉤、擋泥板、雨刷、油箱蓋、鎖頭、排氣管、車牌。
import type { PlayerCar } from '../playerCars';
import type { Bucket, Buckets, Point } from './bucket';
import type { HeroPart } from './finish';
import { bowl, frontWipers, numberPlate } from './fittings';
import { GIRTH, TAIL_WALL, type KeiroadsterLines } from './keiroadsterLines';
import { buildMirrorFoot } from './keiroadsterMirrors';
import { windscreenZ } from './keiroadsterShape';
import { openEdge, type FlatKnot, type Loop, type ProfilePoint, type Skin } from './panels';
import { blob, boxField, cap, circle, pathOf, slab, stud, sweep } from './parts';
import { ellipse, loft, oval } from './softtopParts';
import { SIDE_VIEW, TOP_VIEW } from './surface';

/** 畫在漆面上的一條細縫（門把座、油箱蓋）：寬 2 公釐多，貼著表面。 */
const HAIRLINE: readonly ProfilePoint[] = [
  [0.0011, -0.0004, 0],
  [-0.0011, -0.0004, 0],
];

/** 右半邊（左邊鏡射）。 */
export function buildKeiroadsterTrim(skin: Skin, lines: KeiroadsterLines, body: Buckets<HeroPart>): void {
  const { fine } = skin;
  buildMirrorFoot(body.of('paint'), body.of('dark'), lines.footGap, fine);
  // 腳是空心的：前面那道縫底下墊一條黑的，才不會從縫裡看到座椅。
  skin.border(body.of('dark'), openEdge([...lines.footGap].reverse()), [[0.014, 0.006, 0], [-0.004, 0.006, 0]], true);
  buildFlaps(body.of('trim'));
  if (!fine) {
    return;
  }
  buildHandle(lines, body);
  const nozzle = skin.spot(TOP_VIEW, 0.2, -1.157);
  const at: Point = [nozzle.x, nozzle.y + 0.002, nozzle.z];
  const half: Point = [0.007, 0.005, 0.009];
  blob(body.of('trim'), boxField(at, half, 0.004), at, half, 2);
  // 保險桿底下的拖車鉤：一圈立著的圓鐵。
  const hook = ([[-1.535, 0.215], [-1.53, 0.185], [-1.515, 0.167], [-1.492, 0.16], [-1.468, 0.168], [-1.452, 0.188], [-1.445, 0.215]] as const).map(([z, y]): Point => [0.385, y, z]);
  const rod = circle(0.0055, 8);
  sweep(body.of('paint'), pathOf(hook, [1, 0, 0]), () => rod);
}

/** 門把：一圈蛋形的細縫，裡面是方的拉板，拉板底下一條黑縫、一個伸手指的凹杯，後面是鑰匙孔。 */
function buildHandle({ doorSkin, handleCup }: KeiroadsterLines, body: Buckets<HeroPart>): void {
  const paint = body.of('paint');
  const dark = body.of('dark');
  doorSkin.border(dark, ellipse(doorSkin, SIDE_VIEW, [0.449, 0.691], [0.06, 0.049]), HAIRLINE);
  bowl(paint, handleCup, 0.0015, 0.014);
  doorSkin.fill(dark, SIDE_VIEW, doorSkin.rect(SIDE_VIEW, [0.421, 0.473], [0.6855, 0.694], 0), [], 0, 0.0008);
  doorSkin.border(dark, doorSkin.rect(SIDE_VIEW, [0.4145, 0.4775], [0.691, 0.7235], 0.007), HAIRLINE);
  doorSkin.plate(paint, SIDE_VIEW, doorSkin.rect(SIDE_VIEW, [0.416, 0.476], [0.6915, 0.722], 0.006), 0.003);
  doorSkin.fill(dark, SIDE_VIEW, doorSkin.disc(SIDE_VIEW, 0.489, 0.7055, 0.0065), [], 0, -0.0005);
  doorSkin.fill(body.of('chrome'), SIDE_VIEW, doorSkin.disc(SIDE_VIEW, 0.489, 0.7055, 0.004), [], 0, -0.0012);
}

/** 擋泥板：每一排是 [高度, 由左往右（站在外面看）的 (x, z)]，由下往上；厚 4 公釐。 */
type Flap = readonly (readonly [yM: number, points: readonly FlatKnot[]])[];
const FRONT_FLAP: Flap = [
  [0.172, [[0.65, -0.742], [0.656, -0.775], [0.625, -0.788], [0.53, -0.783]]],
  [0.205, [[0.672, -0.737], [0.676, -0.779], [0.642, -0.793], [0.53, -0.788]]],
  [0.25, [[0.691, -0.735], [0.693, -0.784], [0.66, -0.8], [0.53, -0.795]]],
  [0.3, [[0.696, -0.738], [0.698, -0.787], [0.66, -0.803], [0.53, -0.8]]],
  [0.322, [[0.6955, -0.747], [0.697, -0.789], [0.66, -0.804], [0.53, -0.8]]],
  [0.333, [[0.694, -0.766], [0.695, -0.79], [0.66, -0.804], [0.53, -0.8]]],
];
const REAR_FLAP: Flap = [
  [0.2, [[0.5, 1.517], [0.57, 1.518], [0.635, 1.516], [0.662, 1.504]]],
  [0.23, [[0.45, 1.53], [0.56, 1.526], [0.645, 1.521], [0.676, 1.509]]],
  [0.275, [[0.42, 1.535], [0.56, 1.528], [0.65, 1.521], [0.682, 1.508]]],
  [0.33, [[0.6, 1.522], [0.63, 1.518], [0.66, 1.513], [0.684, 1.498]]],
  [0.385, [[0.65, 1.475], [0.658, 1.474], [0.668, 1.474], [0.686, 1.468]]],
  [0.402, [[0.655, 1.463], [0.662, 1.462], [0.67, 1.461], [0.686, 1.458]]],
];

function buildFlaps(trim: Bucket): void {
  for (const [flap, [backX, backZ]] of [
    [FRONT_FLAP, [-0.003, 0.003]],
    [REAR_FLAP, [-0.002, -0.004]],
  ] as const) {
    const face = flap.map(([y, points]) => points.map(([x, z]): Point => [x, y, z]));
    const back = face.map((row) => row.map(([x, y, z]): Point => [x + backX, y, z + backZ]));
    // 前後兩面，再加左右兩邊和上下緣的厚度。
    loft(trim, face);
    loft(trim, back.map((row) => [...row].reverse()));
    loft(trim, face.map((row, i) => [back[i]![0]!, row[0]!]));
    loft(trim, face.map((row, i) => [row.at(-1)!, back[i]!.at(-1)!]));
    loft(trim, [back[0]!, face[0]!]);
    loft(trim, [face.at(-1)!, back.at(-1)!]);
  }
}

/** 左右不對稱、或只有一個的零件。 */
export function buildKeiroadsterSingles(car: PlayerCar, skin: Skin, body: Buckets<HeroPart>): void {
  const { fine } = skin;
  frontWipers(car, body, () => WIPERS.forEach((each) => buildWiper(body.of('trim'), each, fine)));
  buildExhaust(body, fine);
  numberPlate(body, car, [0, 0.365, -car.lengthM / 2 + 0.0012], -1, 0);
  // 牌子後面的座，伸進保險桿裡：牌子不是浮在前面。
  const block = slab(0.03, 0.11, 0.003, fine ? 1 : 0);
  sweep(body.of('trim'), pathOf([[-0.14, 0.31, -1.627], [0.14, 0.31, -1.627]], [0, 1, 0]), () => block, true);
  numberPlate(body, car, [0, 0.4425, 1.6145], 1, -0.06);
  if (!fine) {
    return;
  }
  skin.border(body.of('dark'), fuelLid(skin), HAIRLINE);
  const lock = skin.spot(TAIL_WALL, ...(TAIL_WALL.flat(0.176, 0.73, 1.564) as FlatKnot));
  stud(body.of('trim'), lock, 0.0095, 0.002, 16);
  stud(body.of('chrome'), lock, 0.0062, 0.0032, 12);
}

/** 油箱蓋只在右後葉子板上：一圈蛋形的縫。 */
const FUEL_LID: readonly Point[] = [
  [0.615, 0.833, 1.091],
  [0.599, 0.844, 1.07],
  [0.589, 0.849, 1.045],
  [0.589, 0.849, 1.02],
  [0.599, 0.843, 1.005],
  [0.616, 0.832, 0.996],
  [0.634, 0.816, 0.994],
  [0.647, 0.798, 0.995],
  [0.656, 0.782, 1.002],
  [0.661, 0.772, 1.018],
  [0.662, 0.768, 1.042],
  [0.66, 0.773, 1.064],
  [0.654, 0.784, 1.084],
  [0.645, 0.8, 1.096],
  [0.631, 0.818, 1.099],
];
function fuelLid(skin: Skin): Loop {
  const knots = FUEL_LID.map((at) => GIRTH.flat(...at) as FlatKnot);
  return skin.loop([skin.trace(GIRTH, knots.slice(0, 8)), skin.trace(GIRTH, [...knots.slice(7), knots[0]!])], 0);
}

/** 一支雨刷，照左駕擺：軸在引擎蓋後緣，搖臂與刷片的節點是玻璃上的 [x, y, 離玻璃多遠]。 */
interface Wiper {
  readonly pivot: Point;
  readonly arm: readonly Point[];
  readonly blade: readonly Point[];
}
const WIPERS: readonly Wiper[] = [
  {
    pivot: [-0.51, 0.797, -0.775],
    arm: [[-0.36, 0.808, 0.02], [-0.2, 0.824, 0.03], [-0.06, 0.832, 0.03], [0.03, 0.825, 0.022]],
    blade: [[-0.32, 0.796, 0.01], [-0.2, 0.806, 0.015], [-0.07, 0.813, 0.017], [0.06, 0.814, 0.015], [0.18, 0.808, 0.01]],
  },
  {
    pivot: [0.005, 0.806, -0.915],
    arm: [[0.08, 0.812, 0.03], [0.2, 0.822, 0.03], [0.32, 0.828, 0.026], [0.38, 0.822, 0.02]],
    blade: [[0.15, 0.8, 0.01], [0.26, 0.807, 0.015], [0.36, 0.81, 0.017], [0.46, 0.807, 0.015], [0.55, 0.8, 0.01]],
  },
];

function buildWiper(trim: Bucket, { pivot, arm, blade }: Wiper, fine: boolean): void {
  /** 玻璃上的 (x, y) 沿法線抬高 byM。 */
  const above = ([x, y, byM]: Point): Point => {
    const slope: Point = [2 * (0.65 - 0.609 * (y - 0.79)) * x, 1.77 - 0.609 * x * x, -1];
    const long = Math.hypot(...slope);
    return [x + (slope[0] / long) * byM, y + (slope[1] / long) * byM, windscreenZ(x, y) + (slope[2] / long) * byM];
  };
  const up: Point = [0, 0.86, -0.5];
  const bar = (widthM: number, heightM: number): ReturnType<typeof slab> => slab(widthM, heightM, 0.3 * Math.min(widthM, heightM), fine ? 2 : 0);
  const armPath = pathOf([[pivot[0], pivot[1] + 0.012, pivot[2]], ...arm.map(above)], up);
  const armBars = armPath.map((_, i) => bar(0.021 - (0.011 * i) / (armPath.length - 1), 0.013 - 0.0015 * i));
  sweep(trim, armPath, (i) => armBars[i]!, true);
  const spine = pathOf(blade.map(above), up);
  const spineBars = spine.map((_, i) => bar(0.007 + 0.0025 * Math.min(i, spine.length - 1 - i), 0.007));
  sweep(trim, spine, (i) => spineBars[i]!, true);
  if (fine) {
    const rubber = bar(0.004, 0.011);
    sweep(trim, pathOf(blade.map(([x, y]) => above([x, y, 0])), up), () => rubber, true);
    stud(trim, { x: pivot[0], y: pivot[1] - 0.006, z: pivot[2], nx: 0, ny: 0.95, nz: -0.31 }, 0.015, 0.034, 14);
  }
}

/** 排氣管：右邊一支短的亮管，管口捲成一圈厚唇；後面橫著的消音器和彎管是黑的。 */
function buildExhaust(body: Buckets<HeroPart>, fine: boolean): void {
  const [x, y, endZ] = [0.298, 0.196, 1.512];
  const count = fine ? 24 : 8;
  const ring = ([radiusM, backM]: FlatKnot): Point[] => circle(radiusM, count).map(({ a, b }) => [x + a, y + b, endZ - backM]);
  const lip: readonly FlatKnot[] = fine
    ? [[0.0305, 0.13], [0.0305, 0.02], [0.033, 0.0165], [0.0335, 0.006], [0.032, 0.001], [0.029, 0], [0.0265, 0.002], [0.026, 0.02]]
    : [[0.0305, 0.13], [0.033, 0.002], [0.026, 0.004]];
  loft(body.of('chrome'), lip.map(ring));
  const dark = body.of('dark');
  loft(dark, [ring([0.026, lip.at(-1)![1]]), ring([0.026, 0.09])]);
  cap(dark, { at: [x, y, endZ - 0.09], a: [1, 0, 0], b: [0, 1, 0] }, circle(0.026, count), true);
  const drum = oval(0.075, 0.085, fine ? 20 : 8);
  sweep(dark, pathOf([[-0.2, 0.292, 1.35], [0.36, 0.292, 1.35]], [0, 1, 0]), () => drum, true);
  if (fine) {
    const elbow = circle(0.036, 14);
    sweep(dark, pathOf([[-0.1, 0.27, 1.35], [-0.18, 0.235, 1.355], [-0.2, 0.19, 1.33], [-0.2, 0.18, 1.2]], [0, 1, 0]), () => elbow);
  }
}
