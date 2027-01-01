// 5-4 撐傘的人（umbrellaPeople.ts）的身體與衣服：一圈一圈的截面連成皮，領子、腰帶、五官都貼著同一個表面做，才不會穿幫。
// 頭、腿與手也給 5-7 休息站的人用（restLotBody.ts）。
// 每個人都照 5.6 ft 高、朝 +Z 站好來做，最後再縮放；x 往看的人的右手邊，y = 0 是腳底。單位是英尺。
import { MathUtils, Vector3, type BufferGeometry } from 'three';
import { bent } from './alleyKit';
import { tinge } from './backyardHouses';
import { cloth, ringsAlong, skin } from './furnitureShapes';
import type { Build } from './neonKit';
import { lerp, mixed, polygons, rod, shade, type Point } from './partShapes';
import { pipe } from './tubes';

const { clamp, smoothstep } = MathUtils;

/** 上身的衣服。 */
export interface Top {
  readonly cut: 'suit' | 'coat' | 'trench' | 'parka' | 'hanten';
  readonly color: number;
  /** 下襬的高度、寬鬆的程度（0–1）、下襬往外張多少。 */
  readonly hem: number;
  readonly loose: number;
  readonly flare: number;
  /** 領口裡面的襯衫或毛衣。 */
  readonly under: number;
  readonly tie?: number;
}

/** 身體：不管手上拿什麼。 */
export interface Figure {
  readonly tall: number;
  readonly woman: boolean;
  readonly skin: number;
  readonly hair: number;
  readonly cut: 'short' | 'crop' | 'bob' | 'long' | 'tied';
  readonly mask?: true;
  readonly top: Top;
  /** 裙子：下襬的高度、顏色、是不是百褶。 */
  readonly skirt?: { readonly hem: number; readonly color: number; readonly pleats: boolean };
  /** 長褲，或裙子底下的襪子。 */
  readonly legs: { readonly color: number; readonly bare: boolean };
  readonly shoes: { readonly color: number; readonly sole?: number };
  /** 重心往哪一邊（正的是 +x）移多少：另外一隻腳放鬆、往前伸。 */
  readonly sway: number;
  /** 頭往前低、往 +x 轉多少（弧度）。 */
  readonly nod: number;
  readonly look: number;
  readonly scarf?: number;
  /** 車會開過旁邊的：多做一點邊。 */
  readonly near?: true;
}

export interface Person extends Figure {
  readonly at: readonly [x: number, z: number];
  /** 臉朝哪裡：0 是北、90 是東。 */
  readonly facing: number;
  readonly umbrella: 'clear' | number;
  /** 哪一隻手拿傘（1 是 +x 那一邊）、傘往哪裡斜（每往上 1 ft）。 */
  readonly holds: -1 | 1;
  readonly tilt: readonly [x: number, z: number];
  /** folded 是兩隻手在身前交疊（不撐傘的人）。 */
  readonly other: 'phone' | 'pocket' | 'bag' | 'talk' | 'folded';
  readonly bag?: 'briefcase' | 'shoulder' | 'paper' | 'backpack';
  readonly bagColor?: number;
}

// ── 表面 ─────────────────────────────────────────────────────────────────

/** 身體的一圈：高度、半寬、往前與往後各多深、中心在哪裡。 */
export type Row = readonly [y: number, half: number, front: number, back: number, x: number, z: number];
/** 表面上的一點：angle 0 是正面、往 +x 轉；out 是離表面多遠。 */
export type Surface = (angle: number, y: number, out?: number) => Vector3;

/** 由下往上的幾圈連成平滑的表面；power 2 是橢圓，越大越方。 */
export function surfaceOf(rows: readonly Row[], power = 2.3): Surface {
  const last = rows.length - 1;
  const value = (row: number, index: number): number => rows[clamp(row, 0, last)]?.[index] ?? 0;
  const at = (y: number, index: number): number => {
    const above = rows.findIndex(([top]) => top >= y);
    const next = Math.max(1, above < 0 ? last : above);
    const [y0, y1, a, b] = [value(next - 1, 0), value(next, 0), value(next - 1, index), value(next, index)];
    const slope = (row: number): number => ((value(row + 1, index) - value(row - 1, index)) / (value(row + 1, 0) - value(row - 1, 0))) * (y1 - y0);
    const t = clamp((y - y0) / (y1 - y0), 0, 1);
    const [t2, t3] = [t * t, t * t * t];
    return (2 * t3 - 3 * t2 + 1) * a + (t3 - 2 * t2 + t) * slope(next - 1) + (3 * t2 - 2 * t3) * b + (t3 - t2) * slope(next);
  };
  const bulge = (share: number): number => Math.sign(share) * Math.abs(share) ** (2 / power);
  return (angle, y, out = 0) => {
    const [across, ahead] = [bulge(Math.sin(angle)), bulge(Math.cos(angle))];
    return new Vector3(at(y, 4) + (at(y, 1) + out) * across, y, at(y, 5) + (at(y, ahead > 0 ? 2 : 3) + out) * ahead);
  };
}

/** 衣服的皺褶：在這個角度、這個高度鼓起來多少；凹進去的地方比較暗。 */
export type Fold = (angle: number, y: number) => number;

export function wrap(surface: Surface, heights: readonly number[], sides: number, color: number, fold: Fold = () => 0, ends: 'capped' | 'open' = 'open'): BufferGeometry {
  const angles = Array.from({ length: sides }, (_, side) => ((side + 0.5) / sides) * Math.PI * 2);
  const swell = heights.flatMap((y) => angles.map((angle) => fold(angle, y)));
  const rings = heights.map((y, row) => angles.map((angle, side) => surface(angle, y, swell[row * sides + side])));
  return tinge(skin(rings, color, ends), (_x, _y, _z, index) => 1 + 9 * (swell[index] ?? 0));
}

export const levels = (from: number, to: number, count: number): number[] => Array.from({ length: count + 1 }, (_, index) => lerp(from, to, index / count));

/** 貼在表面外面的一片（領子、口袋、門襟）：左右兩邊的角度可以隨高度變。 */
export const patch = (
  surface: Surface, [y0, y1]: readonly [number, number], angles: (v: number) => readonly [number, number], out: number, color: number,
  { columns = 1, rows = 1, both = false } = {},
): BufferGeometry =>
  cloth(columns, rows, (u, v) => {
    const [from, to] = angles(v);
    return surface(lerp(from, to, u), lerp(y0, y1, v), out);
  }, color, both);

// ── 頭 ───────────────────────────────────────────────────────────────────

/** 下巴在前面、後腦在後面：越往下，圈的中心越往前。頭頂在頭髮底下，不用畫。 */
const HEAD = surfaceOf([
  [4.82, 0.07, 0.085, 0.09, 0, 0.165], [4.9, 0.142, 0.17, 0.17, 0, 0.115], [5, 0.19, 0.232, 0.255, 0, 0.055], [5.12, 0.22, 0.268, 0.31, 0, 0.02],
  [5.22, 0.236, 0.266, 0.335, 0, 0.01], [5.32, 0.243, 0.28, 0.34, 0, 0], [5.46, 0.23, 0.25, 0.32, 0, 0], [5.58, 0.12, 0.12, 0.16, 0, -0.02],
], 2.15);
const NECK = surfaceOf([[4.46, 0.2, 0.18, 0.2, 0, -0.035], [4.7, 0.165, 0.155, 0.175, 0, -0.02], [4.98, 0.16, 0.14, 0.18, 0, 0.005]], 2);

/** 頭髮的外形，與髮際線：從正面（0）到後面（π），頭髮蓋到多高。 */
interface Cut {
  readonly shape: Surface;
  readonly rim: readonly (readonly [angle: number, y: number])[];
}
const CROWN = 5.665;
const CROWN_ROWS: readonly Row[] = [
  [5.45, 0.268, 0.3, 0.366, 0, 0], [5.57, 0.205, 0.225, 0.28, 0, -0.005], [5.64, 0.108, 0.115, 0.15, 0, -0.02], [CROWN, 0.014, 0.014, 0.014, 0, -0.03],
];
const SHORT = surfaceOf([[4.82, 0.18, 0.2, 0.19, 0, -0.01], [5, 0.222, 0.28, 0.29, 0, 0], [5.15, 0.252, 0.3, 0.352, 0, 0], [5.3, 0.27, 0.312, 0.375, 0, 0], ...CROWN_ROWS]);
const HANGING = surfaceOf([
  [4.05, 0.26, 0.2, 0.37, 0, -0.02], [4.5, 0.285, 0.24, 0.37, 0, -0.02], [4.8, 0.272, 0.28, 0.345, 0, -0.01], [5.05, 0.29, 0.312, 0.382, 0, 0], [5.3, 0.277, 0.318, 0.385, 0, 0],
  ...CROWN_ROWS,
]);
/** 齊下巴的短髮：兩側最寬的地方在耳朵下面，髮尾往脖子收。 */
const BOBBED = surfaceOf([[4.7, 0.2, 0.22, 0.24, 0, -0.01], [4.84, 0.268, 0.27, 0.315, 0, 0], [5.02, 0.3, 0.305, 0.385, 0, 0], [5.28, 0.28, 0.318, 0.392, 0, 0], ...CROWN_ROWS]);
const CUTS: Readonly<Record<Person['cut'], Cut>> = {
  short: { shape: SHORT, rim: [[0, 5.385], [0.55, 5.36], [0.95, 5.32], [1.25, 5.1], [1.6, 5.13], [2, 5], [Math.PI, 4.86]] },
  // 後頸剪平的短髮：給從背後看得很近的人。
  crop: { shape: SHORT, rim: [[0, 5.385], [0.55, 5.35], [0.95, 5.31], [1.25, 5.11], [1.6, 5.15], [1.95, 5.03], [2.4, 4.94], [Math.PI, 4.92]] },
  bob: { shape: BOBBED, rim: [[0, 5.31], [0.6, 5.29], [0.95, 4.84], [1.7, 4.8], [Math.PI, 4.72]] },
  long: { shape: HANGING, rim: [[0, 5.36], [0.45, 5.33], [0.95, 4.42], [Math.PI, 4.16]] },
  tied: { shape: SHORT, rim: [[0, 5.42], [0.6, 5.36], [1.1, 5.16], [1.7, 5.1], [2.3, 5], [Math.PI, 4.9]] },
};

function hair({ cut, hair: color }: Figure, sides: number, rows: number): BufferGeometry[] {
  const { shape, rim } = CUTS[cut];
  const edge = (angle: number): number => {
    const turn = Math.min(angle, Math.PI * 2 - angle);
    const next = Math.max(1, rim.findIndex(([at]) => at >= turn));
    const [[a0, y0], [a1, y1]] = [rim[next - 1] ?? [0, 5], rim[next] ?? [Math.PI, 5]];
    return lerp(y0, y1, clamp((turn - a0) / (a1 - a0), 0, 1));
  };
  const rings = Array.from({ length: rows + 1 }, (_, row) =>
    Array.from({ length: sides }, (_unused, side) => {
      const angle = ((side + 0.5) / sides) * Math.PI * 2;
      // 髮尾往內收，貼著頭。
      return shape(angle, lerp(CROWN, edge(angle), (row / rows) ** 1.9), row === rows ? -0.028 : 0.008 * Math.sin(side * 2.6));
    }),
  );
  // 一束一束的深淺，加上頭頂一圈的光澤。
  const strands = tinge(skin(rings, color, 'open'), (_x, y, _z, index) => 1 + 0.3 * Math.sin((index % sides) * 2.6 + 0.8) + 0.8 * Math.exp(-(((y - 5.53) / 0.05) ** 2)));
  if (cut !== 'tied') {
    return [strands];
  }
  const tail: Point[] = [[0, 5.12, -0.33], [0, 5.08, -0.45], [0.01, 4.8, -0.5], [0.02, 4.36, -0.43]];
  const thick = [0.05, 0.085, 0.1, 0.02];
  return [strands, skin(ringsAlong(tail, (index) => thick[index] ?? 0, 6), color)];
}

/** 頭與脖子：五官只有眉、眼、鼻、嘴幾筆，隔著馬路看是一張平靜的臉。lit 是臉被手機照著；hat 跟著頭一起轉。 */
export function head(person: Figure, low: boolean, sides: number, lit: boolean, hat: readonly BufferGeometry[] = []): BufferGeometry[] {
  const { skin: tone, hair: brow, nod, look, mask, woman } = person;
  const glow = lit ? 1 : 0;
  const skull = tinge(wrap(HEAD, low ? [4.82, 4.94, 5.12, 5.3, 5.46] : [4.82, 4.89, 4.97, 5.07, 5.18, 5.31, 5.46], sides, tone), (x, y, z) => {
    const socket = z > 0.12 ? Math.exp(-(((Math.abs(x) - 0.1) / 0.06) ** 2) - ((y - 5.215) / 0.045) ** 2) : 0;
    const dark = (1 - 0.16 * socket) * (y < 4.88 ? 0.8 : 1);
    // 手機的光從下面照上來。
    const cast = glow * clamp(z / 0.25, 0, 1) * (1 - smoothstep(y, 5, 5.5) * 0.6);
    return [dark * (1 + 0.5 * cast), dark * (1 + 0.75 * cast), dark * (1 + 1.2 * cast)];
  });
  /** 中間高、兩頭尖的一筆。 */
  const stroke = (angle: number, half: number, y: number, tall: number, rise: number, color: number): BufferGeometry =>
    cloth(low ? 1 : 3, 1, (u, v) => {
      const across = 2 * u - 1;
      return HEAD(angle + half * across, y + (v - 0.5) * tall * (1 - 0.7 * across * across) + rise * (1 - across * across), 0.018);
    }, color, false);
  const down = nod > 0.2;
  const marks = [-1, 1].flatMap((side) => [
    stroke(0.42 * side, 0.21, 5.2, down ? 0.018 : 0.034, down ? -0.012 : 0.006, 0x1c1411),
    ...(low ? [] : [stroke(0.42 * side, 0.26, 5.285, woman ? 0.015 : 0.024, 0.01, mixed(brow, tone, 0.25))]),
  ]);
  if (mask === true) {
    marks.push(patch(HEAD, [4.86, 5.1], (v) => [-1.15 + 0.1 * v, 1.15 - 0.1 * v], 0.03, 0xd9dad6, { columns: low ? 3 : 8, rows: low ? 1 : 3 }));
  } else {
    const [bridge, tip, base] = [new Vector3(0, 5.2, 0.272), new Vector3(0, 5.08, 0.345), new Vector3(0, 5.045, 0.285)];
    const [left, right] = [new Vector3(-0.045, 5.06, 0.27), new Vector3(0.045, 5.06, 0.27)];
    const tones = [shade(tone, 0.96), tone, shade(tone, 0.8), shade(tone, 0.8)];
    marks.push(polygons([[bridge, left, tip], [bridge, tip, right], [left, base, tip], [base, right, tip]], tones, new Vector3(0, 5.12, 0.1)));
    marks.push(stroke(0, 0.42, 4.97, 0.022, -0.006, mixed(tone, 0x94403c, woman ? 0.6 : 0.4)));
  }
  if (!low && (person.cut === 'short' || person.cut === 'crop')) {
    const lobe = [[5.06, 0.012, 0.025], [5.13, 0.028, 0.045], [5.24, 0.03, 0.06], [5.29, 0.012, 0.03]] as const;
    const ear = surfaceOf(lobe.map(([y, thick, deep]): Row => [y, thick, deep, deep, 0, -0.005]), 2);
    marks.push(...[-1, 1].map((side) => wrap(ear, lobe.map(([y]) => y), 6, shade(tone, 0.9), undefined, 'capped').translate(side * 0.243, 0, 0)));
  }
  const turning = [skull, ...marks, ...hair(person, sides, low ? 3 : 6), ...hat].map((piece) => piece.translate(0, -4.85, 0).rotateX(nod).rotateY(look).translate(0, 4.85, 0));
  return [wrap(NECK, low ? [4.46, 4.98] : [4.46, 4.7, 4.98], low ? 5 : 9, shade(tone, 0.78)), ...turning];
}

// ── 手 ───────────────────────────────────────────────────────────────────

const [UPPER_ARM, FOREARM] = [0.98, 0.84];

/** 肩膀與手腕之間，手肘在哪裡：上臂與前臂的長度固定；不給 bend 就往下、往外、往後彎。 */
export function elbowOf(shoulder: Vector3, wrist: Vector3, side: number, bend: Point = [side * 0.55, -1, -0.6]): Vector3 {
  const axis = wrist.clone().sub(shoulder);
  const span = Math.min(axis.length(), UPPER_ARM + FOREARM - 0.02);
  axis.normalize();
  const along = (UPPER_ARM ** 2 - FOREARM ** 2 + span ** 2) / (2 * span);
  const hint = new Vector3(...bend);
  hint.addScaledVector(axis, -hint.dot(axis)).normalize();
  return shoulder.clone().addScaledVector(axis, along).addScaledVector(hint, Math.sqrt(Math.max(0, UPPER_ARM ** 2 - along ** 2)));
}

/** 攤平的手：從手腕往 along 伸，手心朝 thin；拇指在 side 那一邊。 */
export function palm(wrist: Vector3, along: Vector3, thin: Vector3, side: number, color: number, low: boolean): BufferGeometry[] {
  const wide = along.clone().cross(thin).normalize();
  const sides = low ? 4 : 8;
  const at = (reach: number, across: number): Vector3 => wrist.clone().addScaledVector(along, reach).addScaledVector(wide, across);
  const rows = low
    ? [[0, 0.07, 0.05], [0.28, 0.1, 0.045], [0.52, 0.04, 0.02]]
    : [[-0.04, 0.07, 0.055], [0.13, 0.1, 0.055], [0.28, 0.098, 0.045], [0.42, 0.078, 0.038], [0.53, 0.035, 0.02]];
  const rings = rows.map(([reach = 0, half = 0, thick = 0]) =>
    Array.from({ length: sides }, (_, step) => {
      const angle = ((step + 0.5) / sides) * Math.PI * 2;
      return at(reach, half * Math.cos(angle)).addScaledVector(thin, thick * Math.sin(angle));
    }),
  );
  const thumb = low ? [] : [rod(at(0.08, side * 0.06).toArray(), at(0.29, side * 0.15).toArray(), 0.034, 0.024, color, 5)];
  return [skin(rings, color), ...thumb];
}

/** 握著傘柄或提把的拳頭：四根手指疊在一起，拇指橫過去。 */
export function fist(at: Vector3, side: number, color: number, low: boolean): BufferGeometry[] {
  const rows = low ? [[-0.15, 0.07], [0, 0.12], [0.15, 0.07]] : [[-0.165, 0.055], [-0.12, 0.1], [0, 0.112], [0.11, 0.104], [0.16, 0.06]];
  const grip = surfaceOf(rows.map(([y = 0, half = 0]): Row => [y, half * 0.92, half, half * 1.05, 0, 0]), 2.8);
  const body = wrap(grip, rows.map(([y = 0]) => y), low ? 5 : 8, color, undefined, 'capped');
  const thumb = low ? [] : [rod([side * 0.08, 0.1, 0.06], [-side * 0.07, 0.13, 0.115], 0.036, 0.028, color, 5)];
  return [body, ...thumb].map((piece) => piece.translate(...at.toArray()));
}

export interface Hands {
  /** 傘柄握在哪裡、另外一隻手的手腕在哪裡。 */
  readonly grip: Vector3;
  readonly other: Vector3;
}

function arms(person: Person, low: boolean): { readonly sleeves: BufferGeometry[]; readonly hands: BufferGeometry[]; readonly at: Hands } {
  const { woman, holds, other, top, skin: tone, near } = person;
  const broad = woman ? 0.43 : 0.53;
  const size = (woman ? 0.86 : 1) * (1 + 0.14 * top.loose);
  const far = -holds;
  const wrists: Readonly<Record<Person['other'], Point>> = {
    phone: [far * 0.2, 3.68, 0.62], pocket: [far * (broad + 0.03), 3.02, 0.2], bag: [far * (broad + 0.16), 2.72, 0.06], talk: [far * 0.46, 3.62, 0.56],
    folded: [far * 0.23, 3.02, 0.47],
  };
  const folded = other === 'folded';
  const [hold, free] = [folded ? new Vector3(holds * 0.23, 3.04, 0.52) : new Vector3(holds * 0.34, 3.84, 0.56), new Vector3(...wrists[other])];
  const sleeves = ([[holds, hold], [far, free]] as const).map(([side, wrist]) => {
    const shoulder = new Vector3(side * (broad + 0.01), 4.4, -0.035);
    const path = bent([[side * broad * 0.6, 4.5, -0.035], shoulder.toArray(), elbowOf(shoulder, wrist, side).toArray(), wrist.toArray()], 0.3, low ? 1 : 2);
    // 半纏的袖子是一片直直的布：越往手腕越寬。
    const cuff = top.cut === 'hanten' ? 0.25 : 0.122;
    const radius = (index: number, spoke: number): number => size * (lerp(0.178, cuff, index / (path.length - 1)) + (low ? 0 : 0.013 * Math.sin(index * 2.3 + spoke * 1.9)));
    const spokes = low ? 4 : near === true ? 9 : 7;
    return tinge(skin(ringsAlong(path, radius, spokes), top.color), (_x, y, _z, index) =>
      (0.84 + 0.16 * smoothstep(y, 3.3, 4.4)) * (low ? 1 : 1 + 0.12 * Math.sin(Math.floor(index / spokes) * 2.3 + (index % spokes) * 1.9)));
  });
  const grip = hold.clone().add(new Vector3(-holds * 0.03, 0.15, 0.09));
  const hands = folded
    ? ([[holds, hold], [far, free]] as const).flatMap(([side, wrist]) => palm(wrist, new Vector3(side * -0.66, -0.74, 0.08).normalize(), new Vector3(0, 0.1, 1).normalize(), side, tone, low))
    : [...fist(grip, holds, tone, low)];
  if (other === 'phone') {
    hands.push(...palm(free, new Vector3(holds * 0.12, 0.9, 0.3).normalize(), new Vector3(0, 0.32, -0.95).normalize(), -far, tone, low));
  } else if (other === 'talk') {
    hands.push(...palm(free, new Vector3(holds * 0.1, 0.35, 0.93).normalize(), new Vector3(0, 0.93, -0.35).normalize(), far, tone, low));
  } else if (other === 'bag') {
    hands.push(...fist(free.clone().add(new Vector3(0, -0.15, 0.03)), far, tone, low));
  }
  return { sleeves, hands, at: { grip, other: free } };
}

// ── 衣服 ─────────────────────────────────────────────────────────────────

const HALF_TURN = Math.PI;

/** 上身的一圈一圈：肩寬與腰身跟著男女，越寬鬆腰越直。 */
function torsoRows(woman: boolean, { hem, loose, flare }: Top): Row[] {
  const [hip, waist, chest, broad] = woman ? [0.5, 0.375, 0.45, 0.43] : [0.545, 0.45, 0.53, 0.53];
  const ease = 0.06 * loose;
  const thigh: Row[] = hem < 2.5 ? [[2.55, hip + flare * 0.45 + ease, 0.36 + flare * 0.36, 0.42 + flare * 0.36, 0, 0]] : [];
  return [
    [hem, hip + flare + ease, 0.37 + flare * 0.8, 0.42 + flare * 0.8, 0, 0], ...thigh,
    [2.98, hip - 0.02 + ease, 0.36, 0.41, 0, 0], [3.48, lerp(waist, hip, loose * 0.7), 0.3 + ease, 0.29 + ease, 0, 0.02],
    [4.02, chest + ease * 0.5, (woman ? 0.41 : 0.385) + ease * 0.4, 0.34 + ease * 0.5, 0, 0.01], [4.36, broad, 0.32, 0.35, 0, -0.03],
    [4.55, broad * 0.84, 0.22, 0.28, 0, -0.04], [4.68, broad * 0.5, 0.17, 0.21, 0, -0.035], [4.8, 0.195, 0.165, 0.185, 0, -0.025],
  ];
}

/** 上身的表面：貼在衣服上的東西（半纏領子上的字）照著它做。 */
export const torsoOf = ({ woman, top }: Figure): Surface => surfaceOf(torsoRows(woman, top), 2.4);

/** 上衣：領口裡的襯衫、翻領、門襟、口袋；風衣有腰帶，連帽外套有帽子；半纏（浴衣外面的短棉襖）敞開著，深色的領子一路到下襬。 */
function topWear({ woman, top, scarf }: Figure, low: boolean, sides: number, seed: number): BufferGeometry[] {
  const { cut, color, hem, under, tie, loose } = top;
  const body = surfaceOf(torsoRows(woman, top), 2.4);
  const tied = cut === 'trench';
  const fold: Fold = (angle, y) => {
    const fall = smoothstep(3.4 - y, 0, 3.4 - hem);
    const gather = tied ? Math.exp(-(((y - 3.3) / 0.22) ** 2)) : 0;
    const crease = 0.011 * (1 + loose) * Math.sin(3 * angle - 4.6 * y + seed * 2);
    return 0.03 * fall * (0.4 + top.flare * 4) * Math.sin(4 * angle + seed) + 0.014 * gather * Math.sin(7 * angle + seed) + crease;
  };
  const pieces = [wrap(body, levels(hem, 4.8, low ? 4 : hem < 2 ? 13 : 10), sides, color, low ? undefined : fold, 'capped')];
  // 領口開到哪裡；v 往上，越高開得越寬。
  const neck = { suit: 3.92, coat: 4.22, trench: 4.16, parka: 4.5, hanten: hem + 0.06 }[cut];
  const open = (v: number): number => (cut === 'hanten' ? lerp(0.24, 0.42, v) : lerp(0.03, 0.5, v));
  const [dark, collar] = [shade(color, 0.62), cut === 'hanten' ? 0x1d1f26 : shade(color, 1.1)];
  if (cut !== 'parka') {
    // 半纏敞得很開，裡面的衣服要貼得出來一點，才不會被外衣的皺褶穿過去。
    const [raise, across] = cut === 'hanten' ? [0.046, 4] : [0.022, 2];
    pieces.push(patch(body, [neck, 4.76], (v) => [-open(v), open(v)], raise, under, { columns: across, rows: low ? 1 : 2 * across - 1 }));
    if (tie !== undefined) {
      pieces.push(patch(body, [neck, 4.72], (v) => [-0.13 + 0.03 * v, 0.13 - 0.03 * v], 0.045, tie, { rows: low ? 1 : 3 }));
    }
    for (const side of [-1, 1]) {
      const wing = (v: number): readonly [number, number] => {
        const [inner, outer] = [open(v), open(v) + (cut === 'hanten' ? 0.2 : 0.05 + (tied ? 0.42 : 0.3) * smoothstep(v, 0, 0.8))];
        return side > 0 ? [inner, outer] : [-outer, -inner];
      };
      pieces.push(patch(body, [neck, 4.7], wing, 0.05, collar, { rows: low ? 1 : 4 }));
    }
  }
  if (cut === 'hanten') {
    // 背後染著一個白圈（旅館的記號），下襬一道淺色的邊。
    pieces.push(cloth(low ? 10 : 20, 1, (u, v) => {
      const [turn, reach] = [u * HALF_TURN * 2, lerp(0.17, 0.25, v)];
      const across = (reach * Math.sin(turn)) / 0.56;
      return body(HALF_TURN - Math.sign(across) * Math.asin(Math.abs(across) ** 1.2), 3.82 + reach * Math.cos(turn), 0.05);
    }, 0xcfc8b8), patch(body, [hem + 0.12, hem + 0.27], () => [0.001, HALF_TURN * 2 + 0.001], 0.035, 0xa9a493, { columns: sides }));
  }
  const band = surfaceOf([[4.6, 0.26, 0.23, 0.255, 0, -0.03], [4.74, 0.222, 0.212, 0.222, 0, -0.022], [4.9, 0.268, 0.25, 0.26, 0, -0.02]], 2);
  const lift = cut === 'suit' ? 4.78 : 4.87;
  pieces.push(patch(band, [4.62, lift], (v) => [0.5 + 0.22 * v, HALF_TURN * 2 - 0.5 - 0.22 * v], 0.01, collar, { columns: low ? 5 : 10, both: true }));
  if (low) {
    return pieces;
  }

  // 門襟、鈕扣與口袋。
  pieces.push(patch(body, [hem + 0.02, neck], () => [-0.022, 0.022], 0.024, dark, { rows: 6 }));
  const buttons = { suit: [3.86, 3.5], coat: [4.12, 3.62, 3.12, 2.62], trench: [3.95, 3.66, 3.22, 2.9], parka: [], hanten: [] }[cut];
  for (const y of buttons) {
    for (const angle of tied ? [-0.3, 0.3] : [0.07]) {
      pieces.push(patch(body, [y - 0.03, y + 0.03], () => [angle - 0.06, angle + 0.06], 0.045, shade(color, 0.42)));
    }
  }
  for (const side of [-1, 1]) {
    const middle = side * 0.92;
    pieces.push(patch(body, [3.02, 3.13], () => [middle - 0.24, middle + 0.24], 0.034, shade(color, 0.8), { columns: 2 }));
  }
  if (cut === 'suit') {
    // 襯衫的領子尖。
    pieces.push(...[-1, 1].map((side) => patch(band, [4.68, 4.84], (v) => (side > 0 ? [0.1, 0.3 + 0.3 * v] : [-0.3 - 0.3 * v, -0.1]), 0.02, under)));
  }
  if (tied) {
    pieces.push(patch(body, [3.38, 3.52], () => [0.001, HALF_TURN * 2 + 0.001], 0.035, shade(color, 0.86), { columns: sides }));
    pieces.push(patch(body, [3.35, 3.55], () => [-0.13, 0.13], 0.055, 0x4a3524));
  }
  if (cut === 'parka') {
    const hood: Point[] = [[0.25, 4.72, 0.16], [0.33, 4.68, -0.08], [0.2, 4.62, -0.32], [0, 4.58, -0.4], [-0.2, 4.62, -0.32], [-0.33, 4.68, -0.08], [-0.25, 4.72, 0.16]];
    const thick = [0.05, 0.09, 0.125, 0.14, 0.125, 0.09, 0.05];
    pieces.push(skin(ringsAlong(hood, (index) => thick[index] ?? 0, 7), shade(color, 0.92)));
  }
  if (scarf !== undefined) {
    const ring = Array.from({ length: 10 }, (_, step): Point => {
      const angle = (step / 10) * HALF_TURN * 2;
      return [0.225 * Math.sin(angle), 4.76 + 0.03 * Math.cos(step * 1.3), -0.02 + 0.215 * Math.cos(angle)];
    });
    pieces.push(pipe(ring, 0.085, scarf, 7, 'joined'), patch(body, [3.7, 4.66], (v) => [0.06 + 0.05 * v, 0.42], 0.075, shade(scarf, 0.9), { rows: 3, both: true }));
  }
  return pieces;
}

/** 一隻鞋：從後跟到鞋尖一圈一圈的截面。給 sole 時只做到那麼高、胖一點：球鞋的白底。 */
function shoe(color: number, woman: boolean, low: boolean, sole?: number): BufferGeometry {
  const size = woman ? 0.88 : 1;
  const outline = low
    ? [[-0.26, 0.11, 0.26], [0.1, 0.14, 0.3], [0.6, 0.09, 0.1]]
    : [[-0.28, 0.085, 0.2], [-0.2, 0.128, 0.3], [0.02, 0.128, 0.33], [0.24, 0.152, 0.23], [0.47, 0.145, 0.16], [0.62, 0.065, 0.09]];
  // 一圈：左右各是 [半寬的幾倍, 高度的幾倍]。
  const section = low ? [[-1, 0], [-1, 0.6], [0, 1], [1, 0.6], [1, 0]] : [[-1, 0], [-1.03, 0.5], [-0.6, 0.94], [0, 1], [0.6, 0.94], [1.03, 0.5], [1, 0]];
  const rings = outline.map(([z = 0, half = 0, high = 0]) => {
    const [wide, top] = sole === undefined ? [half * size, high] : [half * size * 1.07, Math.min(high, sole)];
    return section.map(([x = 0, y = 0]) => new Vector3(x * wide, 0.006 + y * top, z * size));
  });
  return skin(rings, color);
}

/** 一雙腿與鞋子：重心在 sway 那一邊的腳，另外一隻放鬆、膝蓋往前。 */
export function legWear(
  { woman, top, legs, shoes, skirt, sway, near }: Figure, low: boolean, seed: number,
): { readonly fabric: BufferGeometry[]; readonly leather: BufferGeometry[] } {
  const [fabric, leather]: [BufferGeometry[], BufferGeometry[]] = [[], []];
  const widths = legs.bare
    ? [
      [0.12, 0.085, 0.1, 0.1], [0.4, 0.09, 0.1, 0.12], [0.95, 0.132, 0.13, 0.17], [1.35, 0.138, 0.145, 0.155],
      [1.62, 0.15, 0.165, 0.15], [2.2, 0.2, 0.22, 0.21], [2.8, 0.24, 0.28, 0.3],
    ]
    : [[0.09, 0.168, 0.195, 0.205], [0.42, 0.155, 0.175, 0.185], [1, 0.17, 0.19, 0.2], [1.6, 0.192, 0.218, 0.2], [2.2, 0.235, 0.28, 0.28], [2.8, 0.262, 0.33, 0.35]];
  for (const side of [-1, 1]) {
    const eases = Math.sign(sway) !== side;
    const [footX, footZ, kneeZ, out] = eases ? [side * 0.35, 0.17, 0.15, side * 0.5] : [side * 0.19, 0, 0.02, side * 0.16];
    const centre = (y: number): readonly [number, number] => {
      const up = clamp((y - 0.3) / 1.3, 0, 1);
      const over = clamp((y - 1.6) / 1.2, 0, 1);
      const kneeX = lerp(footX, side * 0.24, 0.55);
      return [lerp(lerp(footX, kneeX, up), side * 0.24, over), lerp(lerp(footZ - 0.05, kneeZ, up), 0, over)];
    };
    const leg = surfaceOf(widths.map(([y = 0, half = 0, front = 0, back = 0]): Row => [y, half, front, back, ...centre(y)]), 2.2);
    const crumple: Fold = (angle, y) => (legs.bare ? 0 : 0.013 * Math.sin(2 * angle + 6.5 * y + seed + side) + 0.012 * smoothstep(0.8 - y, 0, 0.7) * Math.sin(17 * y + 2 * angle));
    const heights = low ? [0.1, 1.6, 2.7] : legs.bare ? [0.12, 0.4, 0.75, 1.1, 1.45, 1.8] : [0.09, 0.24, 0.42, 0.75, 1.15, 1.6, 2.1, 2.7];
    fabric.push(wrap(leg, heights, low ? 5 : near === true ? 10 : 8, legs.color, low ? undefined : crumple));

    const put = (piece: BufferGeometry): BufferGeometry => piece.rotateY(out).translate(footX, 0, footZ);
    leather.push(put(shoe(shoes.color, woman, low).translate(0, woman ? 0.03 : 0, 0)));
    if (!low && shoes.sole !== undefined) {
      leather.push(put(shoe(shoes.sole, woman, low, 0.085)));
    }
  }
  if (skirt !== undefined) {
    const { hem, color, pleats } = skirt;
    const [flare, sides] = [pleats ? 0.12 : 0.01, low ? 8 : 16];
    // 上緣藏在外套的下襬裡面。
    const [edge, half, front, back] = torsoRows(woman, top)[0] ?? [2.6, 0.5, 0.37, 0.42];
    const shape = surfaceOf([
      [hem, half + flare, front + flare, back + flare, 0, 0], [edge, half - 0.045, front - 0.045, back - 0.045, 0, 0],
      [edge + 0.2, half - 0.075, front - 0.06, back - 0.06, 0, 0],
    ], 2.3);
    // 十六個邊、八道褶：一個點凸、一個點凹。
    const pleat: Fold = (angle, y) => smoothstep(edge - y, 0, 0.6) * (pleats ? 0.024 * Math.sin(8 * angle) : 0.014 * Math.sin(3 * angle + seed));
    fabric.push(wrap(shape, levels(hem, edge + 0.15, low ? 2 : 6), sides, color, low ? undefined : pleat, 'capped'));
  }
  return { fabric, leather };
}

/** 整個人（不含傘與包包）；回傳兩隻手在哪裡。 */
export function body({ parts, low, options }: Build, person: Person, seed: number): Hands {
  const round = low ? 8 : person.near === true ? 16 : 14;
  const { sleeves, hands, at } = arms(person, low);
  const { fabric, leather } = legWear(person, low, seed);
  const ground = (piece: BufferGeometry): BufferGeometry => tinge(piece, (_x, y) => 0.68 + 0.32 * smoothstep(y, 0, 2.4));
  const skull = head(person, low, low ? 8 : 14, options.lampsLit && person.other === 'phone');
  parts.matte.push(...[...topWear(person, low, round, seed), ...sleeves, ...fabric].map(ground), ...hands, ...skull);
  parts.enamel.push(...leather.map(ground));
  return at;
}
