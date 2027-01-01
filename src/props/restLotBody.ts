// 5-7 看車的人（restLotPeople.ts）的衣服與手臂：帽T、束口外套、羽絨、工作服、薄外套，兩隻手各自擺，上身可以往前彎（蹲下的人）。
// 頭、腿與手掌是 5-4 撐傘的人那一套（umbrellaPeopleBody.ts）。照 5.6 ft 高、朝 +Z 做，x 往看的人的右手邊，y = 0 是腳底。單位是英尺。
import { MathUtils, Matrix4, Vector3, type BufferGeometry } from 'three';
import { bent } from './alleyKit';
import { tinge } from './backyardHouses';
import { cloth, ringsAlong, skin, tapered } from './furnitureShapes';
import type { SignPainter } from './japanSigns';
import type { Build } from './neonKit';
import { lerp, rod, shade, type Point } from './partShapes';
import { pipe } from './tubes';
import { elbowOf, fist, head, legWear, levels, palm, patch, surfaceOf, wrap, type Figure, type Fold, type Row, type Surface } from './umbrellaPeopleBody';

const { smoothstep } = MathUtils;
const FULL = Math.PI * 2;

/** 一隻手臂：手腕在哪裡（人站在原點的座標）、手肘往哪邊彎、手怎麼擺。不給 hand 就是插在口袋裡。 */
export interface Arm {
  readonly wrist: Point;
  readonly bend?: Point;
  /** 握著東西的拳頭，或張開的手：往 along 伸、手心朝 palm（要跟 along 垂直），手指往手心彎多少（弧度，從食指開始，少給的跟最後一根一樣）。 */
  readonly hand?: 'fist' | { readonly along: Point; readonly palm: Point; readonly curl: readonly number[] };
}

interface Wear {
  readonly kind: 'hoodie' | 'bomber' | 'puffer' | 'overall' | 'jacket';
  readonly color: number;
  readonly under: number;
  /** 袖子不同色的棒球外套。 */
  readonly sleeves?: number;
  /** 背後的字或圖。 */
  readonly print?: { readonly paint: SignPainter; readonly size: readonly [width: number, height: number]; readonly y: number };
}

export interface Guest extends Omit<Figure, 'top' | 'skirt'> {
  readonly wear: Wear;
  /** −x 那一邊、+x 那一邊的手。 */
  readonly arms: readonly [Arm, Arm];
  readonly hat?: { readonly kind: 'cap' | 'beanie'; readonly color: number };
  /** 臉被手機照亮。 */
  readonly lit?: true;
  /** 蹲著：上身往前彎多少（弧度）。 */
  readonly crouch?: number;
}

// ── 上衣 ─────────────────────────────────────────────────────────────────

/** 由下往上一圈一圈 [高度, 半寬, 往前多深, 往後多深, x, z]，男生的尺寸。束口的下襬收緊，上面一截鬆鬆地蓋下來。 */
const SHOULDERS: readonly Row[] = [
  [4.36, 0.535, 0.335, 0.36, 0, -0.03], [4.55, 0.448, 0.23, 0.29, 0, -0.04], [4.68, 0.27, 0.175, 0.215, 0, -0.035], [4.8, 0.195, 0.165, 0.185, 0, -0.025],
];
const SHAPES: Readonly<Record<Wear['kind'], readonly Row[]>> = {
  hoodie: [
    [2.7, 0.51, 0.36, 0.4, 0, 0], [2.88, 0.518, 0.37, 0.408, 0, 0], [3.02, 0.574, 0.418, 0.45, 0, 0], [3.34, 0.562, 0.402, 0.42, 0, 0.01],
    [3.66, 0.55, 0.402, 0.39, 0, 0.015], [4.02, 0.558, 0.405, 0.36, 0, 0.01], ...SHOULDERS,
  ],
  bomber: [
    [2.78, 0.505, 0.355, 0.392, 0, 0], [2.98, 0.512, 0.365, 0.4, 0, 0], [3.13, 0.592, 0.434, 0.46, 0, 0], [3.42, 0.588, 0.424, 0.43, 0, 0.01],
    [3.74, 0.578, 0.42, 0.398, 0, 0.015], [4.06, 0.576, 0.415, 0.372, 0, 0.01], ...SHOULDERS,
  ],
  puffer: [
    [2.62, 0.56, 0.405, 0.44, 0, 0], [2.8, 0.606, 0.458, 0.49, 0, 0], [3.25, 0.612, 0.47, 0.482, 0, 0.01], [3.7, 0.608, 0.468, 0.45, 0, 0.015],
    [4.06, 0.608, 0.45, 0.42, 0, 0.01], [4.38, 0.572, 0.38, 0.4, 0, -0.03], [4.57, 0.47, 0.26, 0.32, 0, -0.04], [4.7, 0.29, 0.2, 0.235, 0, -0.035],
    [4.8, 0.21, 0.18, 0.2, 0, -0.025],
  ],
  overall: [
    [2.5, 0.54, 0.375, 0.43, 0, 0], [2.98, 0.532, 0.372, 0.42, 0, 0], [3.32, 0.468, 0.325, 0.335, 0, 0.015], [3.62, 0.51, 0.36, 0.345, 0, 0.015],
    [4.02, 0.552, 0.4, 0.36, 0, 0.01], ...SHOULDERS,
  ],
  jacket: [
    [2.56, 0.582, 0.402, 0.45, 0, 0], [3, 0.572, 0.4, 0.436, 0, 0], [3.48, 0.548, 0.39, 0.39, 0, 0.015], [4.02, 0.56, 0.405, 0.365, 0, 0.01], ...SHOULDERS,
  ],
};
/** 外套底下露出來的褲頭；下緣藏在兩條褲管中間。 */
const HIPS: readonly Row[] = [
  [2.38, 0.36, 0.22, 0.22, 0, 0], [2.54, 0.47, 0.3, 0.3, 0, 0], [2.68, 0.5, 0.34, 0.365, 0, 0], [2.84, 0.475, 0.325, 0.36, 0, 0], [3.05, 0.42, 0.28, 0.3, 0, 0],
];
/** 袖子多寬鬆。 */
const EASE: Readonly<Record<Wear['kind'], number>> = { hoodie: 1.08, bomber: 1.17, puffer: 1.24, overall: 1.04, jacket: 1.08 };
const RIB = 0.72;
/** 裡面那件的圓領：蓋住外套前面的上緣，脖子從這裡出來；後面被帽子、領子蓋住，不做。 */
const NECKBAND = surfaceOf([[4.68, 0.3, 0.205, 0.245, 0, -0.035], [4.78, 0.22, 0.188, 0.21, 0, -0.027], [4.85, 0.178, 0.165, 0.185, 0, -0.018]], 2.1);

/** 女生：肩膀與腰窄一點，臀部差不多。 */
const sized = (rows: readonly Row[], woman: boolean): Row[] =>
  rows.map(([y, half, front, back, x, z]) => (woman ? [y, half * lerp(0.93, 0.82, smoothstep(y, 2.8, 4)), front * 0.93, back * 0.93, x, z] : [y, half, front, back, x, z]));

/** 羽絨衣一格一格鼓起來，縫線的地方凹下去。 */
const quilt = (along: number): number => 0.046 * Math.abs(Math.sin((along * Math.PI) / 0.31)) ** 0.5 - 0.026;

/** 布的皺褶：斜斜的一道一道、下襬上面堆起來的一截、腋下往中間拉的紋。 */
const creases = (kind: Wear['kind'], hem: number, seed: number): Fold => (angle, y) => {
  if (kind === 'puffer') {
    return quilt(y - hem) + 0.006 * Math.sin(5 * angle + seed);
  }
  const heap = Math.exp(-(((y - hem - 0.42) / 0.24) ** 2));
  const pull = Math.exp(-(((y - 3.9) / 0.3) ** 2)) * Math.abs(Math.sin(angle)) ** 2;
  return 0.014 * Math.sin(3 * angle - 4.6 * y + seed * 2) + 0.016 * heap * Math.sin(4 * angle + 7 * y + seed) + 0.017 * pull * Math.sin(11 * y + 2 * angle + seed);
};

const zipper = (body: Surface, from: number, to: number, rows: number): BufferGeometry[] => [
  patch(body, [from, to], () => [-0.05, 0.05], 0.022, 0x2a2c30, { rows }), patch(body, [from, to], () => [-0.016, 0.016], 0.03, 0xa9adad, { rows }),
];

/** 掛在背後的帽子：脖子四周厚厚一圈（從前面右邊繞到前面左邊），後面垂著一個口袋。 */
const HOOD_RIM: readonly Point[] = [
  [0.05, 4.47, 0.29], [0.19, 4.6, 0.2], [0.29, 4.68, 0.02], [0.27, 4.68, -0.19], [0, 4.66, -0.33],
  [-0.27, 4.68, -0.19], [-0.29, 4.68, 0.02], [-0.19, 4.6, 0.2], [-0.05, 4.47, 0.29],
];
const HOOD_THICK = [0.045, 0.075, 0.1, 0.125, 0.135, 0.125, 0.1, 0.075, 0.045];
const HOOD_BAG = surfaceOf([
  [4, 0.05, 0.03, 0.05, 0, -0.36], [4.09, 0.2, 0.05, 0.12, 0, -0.36], [4.26, 0.315, 0.1, 0.18, 0, -0.34], [4.46, 0.355, 0.14, 0.2, 0, -0.3],
  [4.64, 0.34, 0.16, 0.18, 0, -0.24], [4.76, 0.25, 0.12, 0.1, 0, -0.19],
], 2.2);
/** 帽子中間的一道車縫。 */
const hoodSeam: Fold = (angle, y) => -0.022 * Math.exp(-(((angle - Math.PI) / 0.16) ** 2)) + 0.01 * Math.sin(9 * y + 3 * Math.abs(angle - Math.PI));

const hood = (color: number, low: boolean, near: boolean): BufferGeometry[] => [
  skin(ringsAlong([...HOOD_RIM], (index) => HOOD_THICK[index] ?? 0, low ? 4 : near ? 8 : 6), color),
  low
    ? wrap(HOOD_BAG, [4, 4.26, 4.5, 4.74], 7, shade(color, 0.96), undefined, 'capped')
    : wrap(HOOD_BAG, [4, 4.06, 4.16, 4.28, 4.42, 4.58, 4.75], near ? 18 : 12, shade(color, 0.96), hoodSeam, 'capped'),
];

/** 背後的字：貼著衣服的表面；從後面看，左邊是 +x。 */
function backPrint({ faces }: Build, body: Surface, { paint, size: [width, height], y }: NonNullable<Wear['print']>): void {
  const [columns, rows, half] = [8, 4, Math.asin(Math.min(1, width / 2 / 0.56))];
  const shape = cloth(columns, rows, (u, v) => body(Math.PI + half * (2 * u - 1), y + (v - 0.5) * height, 0.026), 0xffffff, false);
  const uv = shape.getAttribute('uv');
  for (let index = 0; index < uv.count; index += 1) {
    uv.setXY(index, (index % (columns + 1)) / columns, Math.floor(index / (columns + 1)) / rows);
  }
  faces.push({ size: [width, height], shape, paint, cloth: true, px: 280 });
}

/** 上衣與領口：拉鍊、口袋、羅紋的下襬。 */
function topWear(build: Build, { wear, woman, near }: Guest, sides: number, seed: number): BufferGeometry[] {
  const { low } = build;
  const { kind, color, under, print } = wear;
  const rows = sized(SHAPES[kind], woman);
  const [hem, body] = [rows[0]?.[0] ?? 2.5, surfaceOf(rows, 2.35)];
  const ribbed = kind === 'hoodie' || kind === 'bomber';
  const count = low ? 5 : kind === 'puffer' ? 24 : near === true ? 20 : 11;
  const pieces = [tinge(wrap(body, levels(hem, 4.8, count), sides, color, low ? undefined : creases(kind, hem, seed), 'capped'), (_x, y) => (ribbed && y < hem + 0.17 ? RIB : 1))];
  if (print !== undefined && !low) {
    backPrint(build, body, print);
  }
  const collar = surfaceOf([[4.58, 0.27, 0.24, 0.262, 0, -0.03], [4.74, 0.226, 0.216, 0.226, 0, -0.022], [4.9, 0.25, 0.236, 0.245, 0, -0.02]], 2);
  const round = low ? 6 : 14;
  pieces.push(patch(NECKBAND, [4.68, 4.85], (v) => [-0.9 - 0.9 * v, 0.9 + 0.9 * v], 0, under, { columns: low ? 4 : 9, rows: low ? 1 : 2 }));
  if (kind === 'hoodie') {
    pieces.push(patch(body, [4.44, 4.74], (v) => [-0.12 - 0.4 * v, 0.12 + 0.4 * v], 0.035, under, { columns: 3, rows: low ? 1 : 2 }), ...hood(color, low, near === true));
    if (!low) {
      // 前面的大口袋與兩條帽繩。
      pieces.push(patch(body, [2.96, 3.42], (v) => [-0.8 + 0.34 * v, 0.8 - 0.34 * v], 0.03, shade(color, 0.93), { columns: 6, rows: 3 }));
      pieces.push(...[-1, 1].map((side) => rod([side * 0.1, 4.46, 0.345], [side * 0.13, 4.1, 0.43], 0.013, 0.013, shade(under, 0.95), 4)));
    }
    return pieces;
  }
  const open = { bomber: 4.36, puffer: 4.6, overall: 4.3, jacket: 4.1 }[kind];
  pieces.push(patch(body, [open, 4.74], (v) => [-0.04 - 0.44 * v, 0.04 + 0.44 * v], 0.035, under, { columns: 3, rows: low ? 1 : 3 }));
  if (kind === 'puffer') {
    const ring = Array.from({ length: low ? 8 : 14 }, (_, step, turn = (step / (low ? 8 : 14)) * FULL): Point => [0.225 * Math.sin(turn), 4.74, -0.02 + 0.21 * Math.cos(turn)]);
    pieces.push(...(low ? [4.76] : [4.68, 4.83]).map((y) => pipe(ring.map(([x, , z]): Point => [x, y, z]), low ? 0.12 : 0.085, color, low ? 4 : 7, 'joined')));
  } else {
    // 領子：後面高，前面低，往兩邊打開成 V 字。
    const tall = { bomber: 4.86, overall: 4.82, jacket: 4.84 }[kind];
    pieces.push(cloth(round, low ? 1 : 2, (u, v) => {
      const angle = lerp(0.1 + 0.42 * v, FULL - 0.1 - 0.42 * v, u);
      return collar(angle, lerp(4.52, tall - 0.12 * smoothstep(Math.cos(angle), 0.2, 1), v), 0.045);
    }, shade(color, kind === 'bomber' ? RIB : 1.06)));
  }
  if (low) {
    return pieces;
  }
  pieces.push(...zipper(body, hem + 0.02, open, 8));
  for (const side of [-1, 1]) {
    // 斜斜的口袋。
    const slit = (v: number): number => side * (0.98 - 0.24 * v);
    pieces.push(patch(body, [3.1, 3.42], (v) => [slit(v) - 0.03, slit(v) + 0.03], kind === 'puffer' ? 0.04 : 0.02, shade(color, 0.6), { rows: 2 }));
    if (kind === 'overall') {
      pieces.push(patch(body, [3.72, 4.1], () => [side * 0.62 - 0.27, side * 0.62 + 0.27], 0.02, shade(color, 1.12), { columns: 2 }));
      pieces.push(patch(body, [4, 4.12], () => [side * 0.62 - 0.29, side * 0.62 + 0.29], 0.032, shade(color, 0.9), { columns: 2 }));
    } else if (kind === 'jacket') {
      // 翻開的領子。
      const lapel = (v: number): readonly [number, number] => (side > 0 ? [0.05 + 0.42 * v, 0.1 + 0.8 * v] : [-0.1 - 0.8 * v, -0.05 - 0.42 * v]);
      pieces.push(patch(body, [open + 0.02, 4.7], lapel, 0.055, shade(color, 1.08), { rows: 3 }));
    }
  }
  if (kind === 'overall') {
    pieces.push(patch(body, [3.25, 3.41], () => [0.001, FULL + 0.001], 0.022, shade(color, 0.8), { columns: sides }), patch(body, [3.27, 3.39], () => [-0.1, 0.1], 0.04, 0x9a9c98));
  }
  return pieces;
}

// ── 手臂 ─────────────────────────────────────────────────────────────────

/** 手指離手掌中線多遠、多長，從食指到小指。 */
const FINGERS = [[0.092, 0.27], [0.031, 0.3], [-0.031, 0.28], [-0.09, 0.215]] as const;

/** 張開的手：手掌、往手心彎的四根手指與拇指；thumb 是拇指在 along × inward 的哪一邊。 */
function openHand(wrist: Vector3, along: Vector3, inward: Vector3, thumb: number, color: number, curl: readonly number[]): BufferGeometry[] {
  const wide = along.clone().cross(inward).normalize();
  const at = (reach: number, across: number, deep = 0): Vector3 => wrist.clone().addScaledVector(along, reach).addScaledVector(wide, across).addScaledVector(inward, deep);
  const back = ([[-0.05, 0.07, 0.055], [0.1, 0.104, 0.056], [0.24, 0.124, 0.05], [0.32, 0.116, 0.036]] as const).map(([reach, half, thick]) =>
    Array.from({ length: 8 }, (_, step) => at(reach, half * Math.cos(((step + 0.5) / 8) * FULL), thick * Math.sin(((step + 0.5) / 8) * FULL))),
  );
  const fingers = FINGERS.map(([across, long], index) => {
    const bend = curl[Math.min(index, curl.length - 1)] ?? 0;
    const knuckle = at(0.29, thumb * across);
    const toward = (turn: number, reach: number): Vector3 => along.clone().multiplyScalar(Math.cos(turn) * reach).addScaledVector(inward, Math.sin(turn) * reach);
    const middle = knuckle.clone().add(toward(bend * 0.8, long * 0.5));
    return tapered([knuckle.toArray(), middle.toArray(), middle.clone().add(toward(bend * 2, long * 0.5)).toArray()], 0.032, 0.021, shade(color, 0.97), 5);
  });
  const short = [at(0.05, thumb * 0.07), at(0.18, thumb * 0.15, 0.04), at(0.31, thumb * 0.15, 0.09)].map((point): Point => point.toArray());
  return [skin(back, color), ...fingers, tapered(short, 0.042, 0.026, color, 5)];
}

/** 一條袖子與手；手腕的位置先換到上身的座標，跟著上身一起彎。 */
function limb({ wear, woman, skin: tone, near }: Guest, side: -1 | 1, { wrist: hold, bend, hand }: Arm, low: boolean, inverse: Matrix4): BufferGeometry[] {
  const broad = woman ? 0.43 : 0.53;
  const size = (woman ? 0.86 : 1) * EASE[wear.kind];
  const color = wear.sleeves ?? wear.color;
  const turned = ([x, y, z]: Point): Vector3 => new Vector3(x, y, z).transformDirection(inverse);
  const wrist = new Vector3(...hold).applyMatrix4(inverse);
  const shoulder = new Vector3(side * (broad + 0.01), 4.4, -0.035);
  const elbow = elbowOf(shoulder, wrist, side, bend === undefined ? undefined : turned(bend).toArray());
  const line = bent([[side * broad * 0.45, 4.43, -0.035], shoulder.toArray(), elbow.toArray(), wrist.toArray()], 0.34, low ? 1 : 3);
  // 長的一段再切細，皺褶才做得出來。
  const path = low ? line : line.flatMap((point, index): Point[] => {
    const [from, to] = [new Vector3(...point), new Vector3(...(line[index + 1] ?? point))];
    const cuts = Math.max(1, Math.round(from.distanceTo(to) / (near === true ? 0.1 : 0.22)));
    return Array.from({ length: cuts }, (_, cut): Point => from.clone().lerp(to, cut / cuts).toArray());
  });
  let run = 0;
  const reach = path.map((point, index) => {
    const before = path[index - 1] ?? point;
    run += Math.hypot(point[0] - before[0], point[1] - before[1], point[2] - before[2]);
    return run;
  });
  const joint = reach[path.findIndex((point) => new Vector3(...point).distanceTo(elbow) < 0.2)] ?? run * 0.55;
  const swell = (index: number, spoke: number): number => {
    const at = reach[index] ?? 0;
    if (wear.kind === 'puffer') {
      return quilt(at);
    }
    const crumple = Math.exp(-(((at - joint) / 0.26) ** 2)) + 0.45 * smoothstep(at, run - 0.5, run - 0.1);
    return 0.024 * crumple * Math.sin(at * 24 + spoke * 0.9) + 0.009 * Math.sin(at * 9 + spoke * 1.9);
  };
  const spokes = low ? 5 : near === true ? 12 : 8;
  const sleeve = tinge(
    skin(ringsAlong(path, (index, spoke) => size * lerp(0.188, 0.126, (reach[index] ?? 0) / run) + (low ? 0 : swell(index, spoke)), spokes), color),
    (_x, _y, _z, index) => (low ? 1 : 1 + 7 * swell(Math.floor(index / spokes), index % spokes)),
  );
  const along = wrist.clone().sub(elbow).normalize();
  const cuff = (by: number): Point => wrist.clone().addScaledVector(along, by).toArray();
  const ribbed = wear.kind === 'hoodie' || wear.kind === 'bomber';
  const pieces = [sleeve];
  if (!low) {
    pieces.push(rod(cuff(-0.1), cuff(0.045), size * 0.118, size * 0.104, shade(color, ribbed ? RIB : 0.86), 8));
  }
  if (hand === 'fist') {
    pieces.push(...fist(wrist.clone().addScaledVector(along, 0.15), side, tone, low));
  } else if (hand !== undefined) {
    const [start, forward, inward] = [wrist.clone().addScaledVector(along, 0.03), turned(hand.along), turned(hand.palm)];
    pieces.push(...(low ? palm(start, forward, inward, -side, tone, low) : openHand(start, forward, inward, -side, tone, hand.curl)));
  }
  return pieces;
}

// ── 帽子 ─────────────────────────────────────────────────────────────────

const BEANIE = surfaceOf([
  [5.2, 0.288, 0.332, 0.392, 0, 0], [5.42, 0.292, 0.334, 0.394, 0, 0], [5.6, 0.252, 0.285, 0.335, 0, -0.005], [5.72, 0.15, 0.17, 0.2, 0, -0.02], [5.77, 0.02, 0.02, 0.02, 0, -0.03],
], 2.1);
const CAP = surfaceOf([
  [5.33, 0.295, 0.333, 0.399, 0, 0], [5.45, 0.295, 0.333, 0.397, 0, 0], [5.57, 0.247, 0.275, 0.327, 0, -0.005], [5.665, 0.135, 0.15, 0.185, 0, -0.02],
  [5.7, 0.02, 0.02, 0.02, 0, -0.03],
], 2.15);

function hatOf({ kind, color }: NonNullable<Guest['hat']>, low: boolean): BufferGeometry[] {
  const sides = low ? 8 : 14;
  if (kind === 'beanie') {
    const ribs: Fold | undefined = low ? undefined : (angle) => 0.005 * Math.sin(9 * angle);
    return [
      wrap(BEANIE, low ? [5.3, 5.5, 5.68, 5.765] : [5.3, 5.42, 5.54, 5.64, 5.71, 5.75, 5.768], sides, color, ribs, 'capped'),
      wrap((angle, y) => BEANIE(angle, y, 0.022), [5.2, 5.27, 5.38], sides, shade(color, 0.86), ribs, 'capped'),
    ];
  }
  const peak = cloth(low ? 3 : 8, low ? 1 : 3, (u, v) => {
    const side = 2 * u - 1;
    const edge = CAP(side * 0.92, 5.35, -0.01);
    return new Vector3(edge.x * (1 + 0.06 * v), 5.36 - 0.085 * v - 0.075 * side * side * (0.4 + 0.6 * v), edge.z + 0.29 * v * (1 - 0.35 * side * side));
  }, shade(color, 0.9));
  const seams: Fold | undefined = low ? undefined : (angle) => -0.005 * Math.abs(Math.cos(3 * angle)) ** 8;
  return [wrap(CAP, low ? [5.33, 5.5, 5.64, 5.698] : [5.33, 5.4, 5.48, 5.56, 5.63, 5.68, 5.698], sides, color, seams, 'capped'), peak];
}

// ── 整個人 ───────────────────────────────────────────────────────────────

const HIP = 2.9;
/** 蹲下的人骨盆在哪裡：低、往後坐，上身往前彎才站得穩。 */
const SQUAT = { y: 1.24, z: -0.56 } as const;

/** 蹲著的一雙腿：大腿往前平放、膝蓋對著腳尖。 */
const squatLegs = ({ legs }: Guest, low: boolean): BufferGeometry[] =>
  [-1, 1].map((side) => {
    const line = bent([[side * 0.13, SQUAT.y + 0.04, SQUAT.z - 0.12], [side * 0.24, SQUAT.y, SQUAT.z + 0.1], [side * 0.56, 1.5, 0.7], [side * 0.36, 0.16, 0.1]], 0.34, low ? 1 : 4);
    const thick = (index: number): number => lerp(0.29, 0.165, smoothstep(index / (line.length - 1), 0.1, 0.8));
    const crumple = (index: number, spoke: number): number => (low ? 0 : 0.013 * Math.sin(index * 2.1 + spoke * 1.7));
    return skin(ringsAlong(line, (index, spoke) => thick(index) + crumple(index, spoke), low ? 5 : 9), legs.color);
  });

export function guestBody(build: Build, person: Guest, seed: number): void {
  const { parts, low, options } = build;
  const { wear, crouch, near } = person;
  // 蹲下：上身繞著骨盆往前彎，再放低。
  const lower = crouch === undefined
    ? new Matrix4()
    : new Matrix4().makeTranslation(0, SQUAT.y, SQUAT.z).multiply(new Matrix4().makeRotationX(crouch)).multiply(new Matrix4().makeTranslation(0, -HIP, 0));
  const inverse = lower.clone().invert();
  const figure: Figure = { ...person, top: { cut: 'parka', color: wear.color, hem: 2.5, loose: 0.6, flare: 0, under: wear.under } };
  const sides = low ? 8 : near === true ? 24 : 14;
  const faceLight = options.lampsLit && person.lit === true;
  const pants = wrap(surfaceOf(sized(HIPS, person.woman), 2.3), low ? [2.4, 2.7, 3] : [2.4, 2.54, 2.68, 2.84, 3], low ? 6 : 10, person.legs.color, undefined, 'capped');
  const [left, right] = person.arms;
  const cloths = [
    ...topWear(build, person, sides, seed), ...(wear.kind === 'overall' ? [] : [pants]), ...limb(person, -1, left, low, inverse), ...limb(person, 1, right, low, inverse),
  ];
  const skull = head(figure, low, low ? 8 : near === true ? 22 : 12, faceLight, person.hat === undefined ? [] : hatOf(person.hat, low));
  const { fabric, leather } = legWear(figure, low, seed);
  const ground = (piece: BufferGeometry): BufferGeometry => tinge(piece, (_x, y) => 0.7 + 0.3 * smoothstep(y, 0, 2.4));
  parts.matte.push(...cloths.map((piece) => ground(piece.applyMatrix4(lower))), ...skull.map((piece) => piece.applyMatrix4(lower)));
  parts.matte.push(...(crouch === undefined ? fabric : squatLegs(person, low)).map(ground));
  parts.enamel.push(...leather.map(ground));
}
