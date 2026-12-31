// 一棵老染井吉野怎麼長：矮矮的就分岔、往河面斜過去，大枝彎彎地往四面拱出去：河那一邊垂到牆外，
// 街那一邊先往上再往外（車道上面要淨空），兩排的枝梢在街上搭成一個花的屋頂。
// 這裡只算枝條的走向與花結在哪裡；網格在 cherryWood.ts 與 cherryTrees.ts。
// 單位是英尺；原點是樹腳（人行道的頂面），+X 是河那一邊，沿著街是 Z。
import { CatmullRomCurve3, Vector3 } from 'three';
import { createRng, type Rng } from '../core/rng';
import { lerp } from './partShapes';

/** 一根枝：一串點與每一點的半徑。order：0 = 主幹，1 = 大枝，2 = 從大枝分出來、開花的枝。 */
export interface Limb {
  readonly order: 0 | 1 | 2;
  readonly points: readonly Vector3[];
  readonly radii: readonly number[];
  /** 伸到街上面，或長在這種枝上。 */
  readonly overStreet: boolean;
}

/** 一段花：中心、枝條的方向、大小（1 = 原寸）、離枝梢多近（0 = 樹冠裡面，1 = 枝梢）。 */
export interface Bloom {
  readonly at: Vector3;
  readonly along: Vector3;
  readonly size: number;
  readonly out: number;
  readonly overStreet: boolean;
  /** 大枝的枝梢：花再怎麼減也要留著，不然露出一截光禿禿的枝。 */
  readonly tip: boolean;
}

export interface CherryTree {
  readonly limbs: readonly Limb[];
  readonly blooms: readonly Bloom[];
}

/** 花往枝條底下垂多少。 */
const DROOP_FT = 2.3;
/** 街上面的花最低到哪裡（人行道的頂面算起）。 */
const STREET_FT = 14.7;
/** 樹幹旁邊這麼近的地方，枝條還在往上爬。 */
const TRUNK_FT = 3;
/** 河那一邊的花最低能到哪裡（離樹幹多遠 → 高度）：人行道上不碰到燈籠，過了護欄才往河面垂。 */
const LOWEST: readonly (readonly [x: number, y: number])[] = [[-1.5, 13.2], [-0.5, 12], [1.6, 9], [3.6, 5.6], [5.2, 0.6], [7.5, -4.4]];
function lowestAt(x: number): number {
  const next = LOWEST.findIndex(([at]) => at >= x);
  const [from, to] = [LOWEST[Math.max(0, next - 1)], LOWEST[next === -1 ? LOWEST.length - 1 : next]];
  if (from === undefined || to === undefined || from === to) {
    return to?.[1] ?? 0;
  }
  return lerp(from[1], to[1], Math.max(0, (x - from[0]) / (to[0] - from[0])));
}

/** 一根大枝：從哪裡長出來（不給 = 樹幹頂；給的是第幾根大枝的幾分之幾處）、往哪邊（度；0 = 河、90 = 南）、伸多遠、最高多高、枝梢多高、多慢往外走（越大越先往上）、多粗。 */
interface LimbPlan {
  readonly from?: readonly [limb: number, at: number];
  /** 伸到街上面的那一根；從它分出去的也算。 */
  readonly overStreet?: true;
  readonly turnDeg: number;
  readonly reach: number;
  readonly apex: number;
  readonly end: number;
  readonly steep: number;
  readonly thick: number;
}
const LIMBS: readonly LimbPlan[] = [
  { turnDeg: 8, reach: 14.5, apex: 14, end: 1.5, steep: 1.05, thick: 0.5 },
  { turnDeg: -58, reach: 14, apex: 19, end: 13.5, steep: 1.2, thick: 0.48 },
  { turnDeg: 174, reach: 18, apex: 21, end: 17.5, steep: 1.6, thick: 0.56, overStreet: true },
  { from: [2, 0.15], turnDeg: 98, reach: 14, apex: 20.5, end: 17, steep: 1.2, thick: 0.36 },
  { from: [2, 0.3], turnDeg: 20, reach: 7.5, apex: 27, end: 26, steep: 1.1, thick: 0.3 },
  { from: [2, 0.42], turnDeg: 222, reach: 14, apex: 21, end: 17.5, steep: 1, thick: 0.28 },
  { from: [3, 0.35], turnDeg: 150, reach: 13, apex: 21.5, end: 17.5, steep: 1, thick: 0.26 },
  { from: [0, 0.3], turnDeg: 54, reach: 11, apex: 14.5, end: 5.5, steep: 1, thick: 0.32 },
  { from: [1, 0.35], turnDeg: -110, reach: 11, apex: 21, end: 17, steep: 1, thick: 0.3 },
  { from: [4, 0.4], turnDeg: -80, reach: 7.5, apex: 26, end: 23, steep: 1, thick: 0.2 },
];

const flat = (turn: number): Vector3 => new Vector3(Math.cos(turn), 0, Math.sin(turn));
const radians = (degrees: number): number => (degrees * Math.PI) / 180;

/** 一串控制點連成平順的線，大約每 gap 呎一點（一定是雙數段：手機的版本隔一點放一圈）；花會垂到界線以下的抬起來。 */
function bend(controls: Vector3[], gap: number, overStreet: boolean): Vector3[] {
  const curve = new CatmullRomCurve3(controls, false, 'centripetal');
  const points = curve.getSpacedPoints(2 * Math.max(2, Math.round(curve.getLength() / gap / 2)));
  for (const point of points.filter(({ x, z }) => Math.hypot(x, z) > TRUNK_FT)) {
    point.y = Math.max(point.y, DROOP_FT + (overStreet ? STREET_FT : lowestAt(point.x)));
  }
  return points;
}

/** 一串點上第 index 點的走向。 */
function headingAt(points: readonly Vector3[], index: number): Vector3 {
  const [from, to] = [points[Math.max(0, index - 1)], points[Math.min(points.length - 1, index + 1)]];
  return (to ?? new Vector3()).clone().sub(from ?? new Vector3()).normalize();
}

/** 主幹：腳下微微張開，往河那邊斜，在大枝的根部 root 上面收成一個圓頂，包在幾根大枝中間。 */
function growTrunk(rng: Rng, root: Vector3): Limb {
  const sway = 0.12 * (rng() - 0.5);
  const heights = [-0.3, 0.1, 0.5, 1.2, 2.2, (2.2 + root.y) / 2, root.y, root.y + 0.35, root.y + 0.7, root.y + 1.05, root.y + 1.4];
  const radii = [1.25, 1.14, 0.98, 0.87, 0.82, 0.8, 0.79, 0.74, 0.62, 0.4, 0.04];
  return {
    order: 0,
    overStreet: false,
    points: heights.map((y) => {
      const lean = Math.min(1, Math.max(0, (y - 0.8) / (root.y - 0.8))) ** 1.7;
      return new Vector3(root.x * lean + sway * Math.sin(y), y, root.z * lean + sway * Math.cos(y * 1.3));
    }),
    radii,
  };
}

/** 從 start 拱出去的一根大枝：左一彎右一彎，根部粗、枝梢細；垂到水邊的早一點往下彎、收得更細。 */
function growLimb(rng: Rng, start: Vector3, overStreet: boolean, { turnDeg, reach, apex, end, steep, thick }: LimbPlan): Limb {
  const [steps, peak, taper] = [6, ...(end < 8 ? [0.45, 1.7] as const : [0.62, 0.8] as const)];
  const [turn, swing, side] = [radians(turnDeg), (rng() - 0.5) * 0.7, rng() < 0.5 ? 1 : -1];
  const controls = [start];
  for (let step = 1; step <= steps; step += 1) {
    const t = step / steps;
    const heading = turn + swing * t;
    const height = t < peak ? lerp(start.y, apex, 1 - (1 - t / peak) ** 1.9) : lerp(apex, end, ((t - peak) / (1 - peak)) ** 1.5);
    const wobble = side * (step % 2 === 0 ? 1 : -1) * (0.25 + 0.6 * rng()) * Math.min(1, reach / 12);
    controls.push(start.clone().addScaledVector(flat(heading), reach * t ** steep).addScaledVector(flat(heading + Math.PI / 2), wobble).setY(height + (rng() - 0.5) * 0.9));
  }
  const points = bend(controls, 1.4, overStreet);
  const last = points.length - 1;
  // 根部鼓起來、包在母枝裡面，枝梢細。
  const swell = (index: number): number => (index === 0 ? 0.85 : 1 + 0.35 * Math.exp(-(((index - 1) / 1.5) ** 2)));
  return { order: 1, overStreet, points, radii: points.map((_, index) => swell(index) * thick * (1 - index / last) ** taper + 0.045) };
}

/** 從大枝旁邊分出來、開花的枝：先斜斜往上，枝梢被花壓得往下垂；河那一邊垂得更多。 */
function growBranch(rng: Rng, start: Vector3, overStreet: boolean, heading: Vector3, side: number, length: number, thick: number): Limb {
  const steps = 4;
  const overRiver = Math.min(1, Math.max(0, (start.x - 3) / 6));
  let pitch = lerp(0.5, 0.1, overRiver) + 0.4 * (rng() - 0.5);
  let yaw = Math.atan2(heading.z, heading.x) + side * (0.75 + 0.5 * rng());
  const controls = [start];
  let at = start;
  for (let step = 1; step <= steps; step += 1) {
    at = at.clone().addScaledVector(flat(yaw), (Math.cos(pitch) * length) / steps).add(new Vector3(0, (Math.sin(pitch) * length) / steps, 0));
    controls.push(at);
    yaw += (rng() - 0.5) * 0.7 - side * 0.12;
    pitch -= lerp(0.2, 0.4, overRiver) * (0.6 + 0.8 * rng());
  }
  const points = bend(controls, 1.6, overStreet);
  return { order: 2, overStreet, points, radii: points.map((_, index) => thick * (1 - (0.85 * index) / (points.length - 1))) };
}

/** 沿著一根枝，從 from（0–1）到枝梢，每 gap 呎一段花。 */
function bloomAlong(rng: Rng, { order, points, overStreet }: Limb, from: number, gap: number): Bloom[] {
  const curve = new CatmullRomCurve3([...points]);
  const total = curve.getLength();
  const blooms: Bloom[] = [];
  for (let target = total - 0.5; target > total * from; target -= gap * (0.85 + 0.3 * rng())) {
    const out = target / total;
    // 花多半開在枝條的上面與兩旁：從底下看得到黑黑的枝條。
    const at = curve.getPointAt(out).add(new Vector3((rng() - 0.5) * 0.7, 0.6 + 0.6 * rng(), (rng() - 0.5) * 0.7));
    blooms.push({ at, along: curve.getTangentAt(out), size: 0.85 + 0.35 * rng(), out, overStreet, tip: order === 1 && blooms.length === 0 });
  }
  return blooms;
}

/** 種一棵樹；seed 決定它的樣子。mirror = −1 時南北對調，隔壁兩棵才不會往同一邊長。 */
export function growCherry(seed: number, mirror: 1 | -1): CherryTree {
  const rng = createRng(seed);
  const jitter = (range: number): number => (rng() - 0.5) * 2 * range;
  const root = new Vector3(0.7 + jitter(0.3), 4.3 + jitter(0.9), jitter(0.3));
  const limbs: Limb[] = [];
  const branches: Limb[] = [];
  const blooms: Bloom[] = [];
  const twist = jitter(14);
  for (const plan of LIMBS) {
    const turnDeg = (plan.turnDeg + twist) * mirror + jitter(12);
    const parent = plan.from === undefined ? undefined : limbs[plan.from[0]];
    // 從雙數的點長出來：手機的版本每兩點才放一圈，枝條的根部還是在母枝裡面。
    const node = 2 * Math.round(((plan.from?.[1] ?? 0) * ((parent?.points.length ?? 1) - 1)) / 2);
    const start = parent?.points[node] ?? root;
    const thick = Math.min(plan.thick, 0.85 * (parent?.radii[node] ?? 1)) * (1 + jitter(0.1));
    const overStreet = plan.overStreet ?? parent?.overStreet ?? false;
    const limb = growLimb(rng, start, overStreet, { ...plan, turnDeg, thick, reach: plan.reach * (1 + jitter(0.12)), apex: plan.apex + jitter(1.4), end: plan.end + jitter(1.8) });
    limbs.push(limb);
    blooms.push(...bloomAlong(rng, limb, 0.5, 2.6));
    const last = limb.points.length - 1;
    for (let at = 2 * Math.round(last * 0.15), side = rng() < 0.5 ? 1 : -1; at < last; at += 2, side = -side) {
      const t = at / last;
      const [length, girth] = [lerp(8, 4.2, t) * (0.8 + 0.4 * rng()), Math.min(0.16, 0.6 * (limb.radii[at] ?? 0))];
      const branch = growBranch(rng, limb.points[at] ?? root, overStreet, headingAt(limb.points, at), side, length, girth);
      branches.push(branch);
      blooms.push(...bloomAlong(rng, branch, 0.25, 2.5));
    }
  }
  return { limbs: [growTrunk(rng, root), ...limbs, ...branches], blooms };
}
