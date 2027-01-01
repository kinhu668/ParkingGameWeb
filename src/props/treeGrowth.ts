// 加州各關的樹怎麼長：先決定樹冠由哪幾團葉子組成（大小不一、中間留縫），再從樹幹分出大枝、側枝去撐住每一團。
// 這裡只算枝條的走向與葉團的位置；網格在 treeWood.ts、treeLeaves.ts。單位是英尺，原點是樹腳，+Y 朝上。
import { CubicBezierCurve3, Vector3 } from 'three';
import { createRng, type Rng } from '../core/rng';
import { lerp } from './partShapes';

/** round = 停車場的圓冠樹（榆、黃連木）；upright = 街上的直立樹（懸鈴木）；oak = 枝條開展的常綠橡樹。 */
export type TreeKind = 'round' | 'upright' | 'oak';

/** 一棵樹的外框：樹冠半徑、樹高、樹冠底離地多高（樹高的比例）、樹幹半徑。 */
export interface TreeSize {
  readonly radius: number;
  readonly height: number;
  readonly base: number;
  readonly girth: number;
}

/** 一根枝：一串點與每一點的半徑。order：0 = 主幹，1 = 大枝，2 = 側枝，3 = 葉團裡的細枝。 */
export interface Bough {
  readonly order: 0 | 1 | 2 | 3;
  readonly points: readonly Vector3[];
  readonly radii: readonly number[];
}

/** 一團葉子：中心、水平半徑、半高。 */
export interface LeafMass {
  readonly center: Vector3;
  readonly wide: number;
  readonly tall: number;
}

export interface GrownTree {
  readonly size: TreeSize;
  readonly boughs: readonly Bough[];
  readonly masses: readonly LeafMass[];
}

/** 葉子最高到樹高的這個比例；最寬到樹冠半徑的這個倍率。 */
export const CROWN_LIMIT = { top: 0.97, side: 1.05 } as const;

/** 一圈葉團：多高（0 = 樹冠底、1 = 樹冠頂）、幾團、離中心多遠、多大（都是樹冠半徑的比例）。 */
interface Ring {
  readonly at: number;
  readonly count: number;
  readonly out: number;
  readonly size: number;
}

interface Habit {
  /** 由先長到後長：前面的直接從樹幹分出來，後面的多半長在前面的枝上。 */
  readonly rings: readonly Ring[];
  /** 葉團的半高 ÷ 水平半徑。 */
  readonly flat: number;
  /** 主幹到哪裡為止：樹冠裡面的比例；負的 = 還沒到樹冠就分岔。 */
  readonly leader: number;
  /** 大枝的粗細 ÷ 它長出來那裡的粗細。 */
  readonly stout: number;
  /** 枝條先往上再往外（大）或先往外再往上（小）。 */
  readonly rise: number;
  /** 枝條左彎右拐的幅度（長度的比例）。 */
  readonly wander: number;
  /** 主幹歪多少（樹冠半徑的比例）。 */
  readonly lean: number;
}

const HABITS: Readonly<Record<TreeKind, Habit>> = {
  round: {
    rings: [
      { at: 0.56, count: 5, out: 0.6, size: 0.38 },
      { at: 0.84, count: 3, out: 0.32, size: 0.36 },
      { at: 0.26, count: 5, out: 0.62, size: 0.36 },
      { at: 0.5, count: 1, out: 0.1, size: 0.36 },
    ],
    flat: 0.9,
    leader: -0.1,
    stout: 0.68,
    rise: 0.62,
    wander: 0.07,
    lean: 0.05,
  },
  upright: {
    rings: [
      { at: 0.93, count: 1, out: 0.06, size: 0.28 },
      { at: 0.74, count: 4, out: 0.4, size: 0.3 },
      { at: 0.48, count: 5, out: 0.64, size: 0.31 },
      { at: 0.22, count: 6, out: 0.62, size: 0.28 },
    ],
    flat: 1,
    leader: 0.74,
    stout: 0.66,
    rise: 0.5,
    wander: 0.05,
    lean: 0.03,
  },
  oak: {
    rings: [
      { at: 0.5, count: 5, out: 0.56, size: 0.44 },
      { at: 0.76, count: 4, out: 0.36, size: 0.42 },
      { at: 0.28, count: 6, out: 0.66, size: 0.37 },
    ],
    flat: 0.95,
    leader: -0.15,
    stout: 0.86,
    rise: 0.34,
    wander: 0.13,
    lean: 0.12,
  },
};

const flat = (turn: number): Vector3 => new Vector3(Math.cos(turn), 0, Math.sin(turn));

/** 每一圈的葉團繞著樹幹分開，各自推遠推近、放大縮小；整團都在樹冠的外框裡。 */
function placeMasses(rng: Rng, { rings, flat: flatness }: Habit, { radius, height, base }: TreeSize): LeafMass[] {
  const [low, high] = [base * height, CROWN_LIMIT.top * height];
  const phase = rng() * 6.28;
  return rings.flatMap(({ at, count, out, size }, ring) =>
    Array.from({ length: count }, (_, index) => {
      const wide = radius * size * (0.78 + 0.46 * rng());
      // 樹冠矮的樹，葉團也要壓扁，才分得出上下幾層。
      const tall = Math.min(wide * flatness, 0.3 * (high - low)) * (0.9 + 0.2 * rng());
      const turn = phase + ring * 1.1 + ((index + 0.6 * (rng() - 0.5)) / count) * 6.283;
      const away = Math.min(radius * out * (0.84 + 0.3 * rng()), CROWN_LIMIT.side * radius - wide);
      const y = lerp(low, high, at + 0.12 * (rng() - 0.5));
      return { center: flat(turn).multiplyScalar(away).setY(Math.min(Math.max(y, low + tall), high - tall)), wide, tall };
    }),
  );
}

/** 主幹：腳下張開抓住地面，微微彎、往一邊歪，頂端收細。 */
function growTrunk(rng: Rng, top: number, lean: Vector3, girth: number): Bough {
  const heights = [-0.25, 0.1, 0.45, 1.1, ...[0.25, 0.4, 0.55, 0.7, 0.85].map((t) => lerp(1.1, top, t)), top];
  const flare = [1.7, 1.55, 1.2, 1.03, 1, 0.96, 0.91, 0.86, 0.79, 0.7];
  const phase = rng() * 6.28;
  return {
    order: 0,
    points: heights.map((y) => {
      const t = Math.max(0, y / top);
      const sway = 0.5 * girth * Math.sin(t * 5 + phase) * t;
      return new Vector3(lean.x * t ** 2.2 + sway, y, lean.z * t ** 2.2 - sway);
    }),
    radii: flare.map((share) => share * girth),
  };
}

/** 枝上可以再長枝的一點。 */
interface Node {
  readonly at: Vector3;
  readonly radius: number;
  readonly order: number;
}

/** 從 node 伸到 to 的一根枝：兩端之間左彎右拐，越來越細。 */
function growBough(rng: Rng, node: Node, to: Vector3, { rise, wander, stout }: Habit, order: 1 | 2): Bough {
  const reach = to.clone().sub(node.at);
  const level = new Vector3(reach.x, 0, reach.z);
  const climb = (out: number, up: number): Vector3 => node.at.clone().addScaledVector(level, out).setY(node.at.y + reach.y * up);
  const curve = new CubicBezierCurve3(node.at, climb(0.38 - 0.35 * rise, 0.15 + 0.45 * rise), climb(0.78 - 0.3 * rise, 0.45 + 0.45 * rise), to);
  const steps = order === 1 ? 6 : 4;
  const [length, phase] = [reach.length(), rng() * 6.28];
  const side = level.clone().cross(new Vector3(0, 1, 0)).normalize();
  const thick = Math.min(node.radius * (order === 1 ? stout : 0.6), 0.036 * stout * length + 0.04);
  const points = curve.getPoints(steps).map((point, index) => {
    const t = index / steps;
    const bend = wander * length * Math.sin(Math.PI * t);
    return point.addScaledVector(side, bend * Math.sin(phase + 4.5 * t)).add(new Vector3(0, 0.6 * bend * Math.cos(phase + 5.5 * t), 0));
  });
  return { order, points, radii: points.map((_, index) => thick * lerp(1.15, 0.42, index / steps)) };
}

/** 種一棵樹；seed 決定它的樣子。 */
export function growTree(seed: number, kind: TreeKind, size: TreeSize): GrownTree {
  const rng = createRng(seed);
  const habit = HABITS[kind];
  const { radius, height, base, girth } = size;
  const masses = placeMasses(rng, habit, size);
  const top = height * lerp(base, CROWN_LIMIT.top, habit.leader);
  const trunk = growTrunk(rng, top, flat(rng() * 6.28).multiplyScalar(habit.lean * radius), girth);
  const boughs: Bough[] = [trunk];
  // 大枝從樹幹的上段分出去，高低錯開。
  const nodes: Node[] = trunk.points.flatMap((at, index) => {
    const share = at.y / top;
    return share > (habit.leader > 0 ? 0.36 : 0.7) ? [{ at, radius: trunk.radii[index] ?? girth, order: 0 }] : [];
  });
  masses.forEach(({ center, wide, tall }, index) => {
    // 接在最近的枝上；枝條要往上斜，平著或往下長的算遠一點。最前面三根一定是從樹幹分出來的大枝。
    const from = nodes.filter(({ order }) => index > 2 || order === 0).reduce((best, node) => {
      const cost = ({ at, order }: Node): number => {
        const out = Math.hypot(center.x - at.x, center.z - at.z);
        return Math.hypot(out, center.y - at.y) + 3 * Math.max(0, 0.55 * out - (center.y - at.y)) + 0.12 * radius * order;
      };
      return cost(node) < cost(best) ? node : best;
    });
    const bough = growBough(rng, from, center, habit, from.order === 0 ? 1 : 2);
    boughs.push(bough);
    if (bough.order === 1) {
      nodes.push(...[1, 2, 3, 4].map((step) => ({ at: bough.points[step] ?? center, radius: bough.radii[step] ?? 0.05, order: 1 })));
    }
    // 葉團裡的細枝：從大枝的末段散開，往葉團的外緣伸。
    for (let twig = 0; twig < 5; twig += 1) {
      const start = bough.points[bough.points.length - (twig % 2 === 0 ? 1 : 2)] ?? center;
      const outward = flat(index + twig * 1.257 + rng() * 0.6).multiplyScalar(wide * 0.82).setY(tall * (0.15 + 0.7 * rng()));
      const tip = center.clone().add(outward);
      const middle = start.clone().lerp(tip, 0.5).add(new Vector3((rng() - 0.5) * 0.14 * wide, -0.06 * wide, (rng() - 0.5) * 0.14 * wide));
      const thick = Math.min(0.05, 0.55 * (bough.radii.at(-1) ?? 0.05));
      boughs.push({ order: 3, points: [start, middle, tip], radii: [thick, 0.65 * thick, 0.25 * thick] });
    }
  });
  return { size, boughs, masses };
}

/** 天邊樹林的一叢（高、半徑都是 1）：幾棵高矮不同的樹擠在一起，枝葉垂到地上，看不到樹幹。 */
export function growGrove(seed: number): GrownTree {
  const rng = createRng(seed);
  const masses = Array.from({ length: 5 }, (_, tree) => {
    const at = flat(tree * 1.257 + rng() * 0.5).multiplyScalar(tree === 0 ? 0.1 : 0.5 + 0.14 * rng());
    const top = tree === 0 ? 0.97 : 0.58 + 0.3 * rng();
    return [0.24, 0.55, 0.86].map((up) => ({ center: at.clone().setY(top * up), wide: 0.42 * (1.15 - 0.6 * up), tall: 0.14 * (0.8 + 0.5 * rng()) }));
  }).flat();
  return { size: { radius: 1, height: 1, base: 0, girth: 0 }, boughs: [], masses };
}
