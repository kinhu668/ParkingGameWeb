// 人行道上的小東西：咪錶、郵筒、垃圾桶、免費報紙的箱子。
// 單位是英尺，正面朝 +Z（人行道那一側），y = 0 是人行道的頂面。
import { CylinderGeometry, Vector3, type BufferGeometry } from 'three';
import { createRng } from '../core/rng';
import { signText } from '../level/environmentSigns';
import { turned } from './alleyKit';
import { tinge } from './backyardHouses';
import { cloth, createFurnitureParts, GALVANISED, plate, profile, skin, solid, type FurnitureParts } from './furnitureShapes';
import { dot } from './interiorKit';
import { tinted } from './lotProps';
import { bar, block, only, rod } from './partShapes';
import { lettering } from './signLetters';
import { addParts, disc, panel, stain, tube, type BuildingOptions } from './storefrontKit';
import { polygons, shade } from './victorianHouse';

type Detail = BuildingOptions['detail'];

/** 戶外放久的烤漆：頂上（top 附近）曬淡、越靠近地面越髒，深淺不完全均勻。 */
const faded = (piece: BufferGeometry, seed: number, top: number): BufferGeometry =>
  tinge(piece, (x, y, z) => {
    const [sun, dirt] = [0.3 * Math.max(0, 1 - (top - y)), 0.3 * Math.max(0, 1 - (y - 0.4) / 0.9)];
    const patch = 0.95 + 0.07 * Math.sin(x * 5 + z * 3 + y * 2 + seed);
    return [patch * (1 + sun - 0.4 * dirt), patch * (1 + 0.8 * sun - dirt), patch * (1 + 0.45 * sun - 1.3 * dirt)];
  });

// ── 咪錶 ─────────────────────────────────────────────────────────────────

/** 錶頭的輪廓（從正面看，右半邊由下往上）：接桿子的脖子、錢箱、肩膀；肩膀以上是半圓。 */
const METER_SIDE = {
  high: [[0.12, 3.6], [0.2, 3.7], [0.238, 3.86], [0.264, 4.06], [0.285, 4.28]],
  low: [[0.12, 3.6], [0.245, 3.86], [0.285, 4.28]],
} as const;
const METER = { half: 0.285, crown: 4.6, middle: 4.25, slant: 4.28 } as const;
/** 正面在肩膀以上往後斜，背面也收一點。 */
const meterFront = (y: number): number => 0.2 - 0.18 * Math.max(0, y - METER.slant);
const meterBack = (y: number): number => -0.19 + 0.1 * Math.max(0, y - METER.slant);

/** 錶頭：前後兩面各分成直的下半與斜的上半，中間一圈是磨圓的邊。 */
function meterHead(detail: Detail, color: number): BufferGeometry[] {
  const side = METER_SIDE[detail];
  const steps = detail === 'low' ? 4 : 8;
  const crown = Array.from({ length: steps + 1 }, (_, step) => {
    const angle = (step / steps) * Math.PI;
    return [METER.half * Math.cos(angle), METER.crown + METER.half * Math.sin(angle)] as const;
  });
  const outline = [...side, ...crown, ...side.map(([x, y]) => [-x, y] as const).reverse()];
  /** 往裡縮 k 的一圈，z 由高度決定。 */
  const ring = (k: number, depthAt: (y: number) => number): Vector3[] =>
    outline.map(([x, y]) => new Vector3(x * k, METER.middle + (y - METER.middle) * (1 - (1 - k) / 2), depthAt(y)));
  const [front, back] = [ring(detail === 'low' ? 1 : 0.88, meterFront), ring(detail === 'low' ? 1 : 0.88, meterBack)];
  const rings = detail === 'low' ? [front, back] : [front, ring(1, (y) => meterFront(y) - 0.035), ring(1, (y) => meterBack(y) + 0.035), back];
  const split = side.length;
  const halves = (points: readonly Vector3[]): Vector3[][] => [[...points.slice(0, split), ...points.slice(-split)], points.slice(split - 1, points.length - split + 1)];
  return [skin(rings, color, 'open'), polygons([...halves(front), ...halves(back)], color, new Vector3(0, 4.2, 0))];
}

/** 錶面上的一塊：貼著斜的正面（side 1）或背面（−1）。 */
function onMeter(x0: number, x1: number, y0: number, y1: number, side: 1 | -1, color: number, lift = 0.004): BufferGeometry {
  const at = (x: number, y: number): Vector3 => new Vector3(side * x, y, side > 0 ? meterFront(y) + lift : meterBack(y) - lift);
  return polygons([[at(x0, y0), at(x1, y0), at(x1, y1), at(x0, y1)]], color);
}

export function meter(parts: FurnitureParts, { detail }: BuildingOptions, seed: number): void {
  const low = detail === 'low';
  const rng = createRng(seed + 11);
  const [housing, dark, zone] = [0x4b5154, 0x0c1013, 0x3b6478];
  const model = createFurnitureParts();
  model.trim.push(...meterHead(detail, housing));
  // 正面：深色的視窗裡是太陽能板與液晶，下面是說明貼紙、按鈕、投幣口與錢箱的鎖。
  const glass = low
    ? [[-0.21, 4.36], [0.21, 4.36], [0.23, 4.62], [0.12, 4.8], [-0.12, 4.8], [-0.23, 4.62]] as const
    : [[-0.2, 4.35], [0.2, 4.35], [0.23, 4.4], [0.23, 4.6], [0.195, 4.72], [0.11, 4.805], [0, 4.835], [-0.11, 4.805], [-0.195, 4.72], [-0.23, 4.6], [-0.23, 4.4]] as const;
  model.enamel.push(
    polygons([glass.map(([x, y]) => new Vector3(x, y, meterFront(y) + 0.003))], dark),
    onMeter(-0.15, 0.15, 4.655, 4.775, 1, 0x1b2c4c, 0.005),
    onMeter(-0.155, 0.155, 4.42, 4.6, 1, 0x8f9b88, 0.005),
    onMeter(-0.19, 0.19, 4.08, 4.27, 1, 0xb4b5ae),
    onMeter(-0.17, 0.17, 4.44, 4.72, -1, dark),
    onMeter(-0.18, 0.18, 4.1, 4.28, -1, 0xc4c4bb),
  );
  if (!low) {
    const ink = 0x2b3032;
    model.enamel.push(
      ...[-0.05, 0.05].map((x) => onMeter(x - 0.004, x + 0.004, 4.655, 4.775, 1, 0x6d7d90, 0.007)),
      // 液晶上的時間、說明貼紙的字，都只是深色的格子。
      ...[-0.1, -0.02, 0.06].map((x) => onMeter(x, x + 0.05, 4.47, 4.55, 1, 0x3a4438, 0.007)),
      ...[4.22, 4.17].map((y) => onMeter(-0.16, 0.1, y, y + 0.02, 1, ink, 0.006)),
      ...[-0.12, -0.04, 0.04, 0.12].map((x) => onMeter(x - 0.022, x + 0.022, 4.15, 4.23, -1, ink, 0.006)),
      onMeter(-0.02, 0.02, 4.62, 4.66, -1, 0xa3382c, 0.006),
      onMeter(-0.19, -0.05, 3.97, 4, 1, dark),
    );
    for (const [x, color] of [[0.02, 0x3f8a52], [0.09, 0xc7c3b4], [0.16, 0xae3b32]] as const) {
      model.enamel.push(dot(x, 3.99, 0.204, 0.027, color, 6));
    }
    model.trim.push(plate(-0.14, 0.14, 3.69, 3.91, 0.19, 0.212, shade(housing, 0.86)));
    model.rust.push(disc(0.045, 0, 0, 0, 0x9da19f, 8).rotateX(Math.PI / 2).translate(0, 3.8, 0.217));
  }
  // 桿子：腳下一圈鑄鐵的套環、分區的色帶、錶頭下面的接頭。
  const sides = low ? 5 : 9;
  model.rust.push(tube(0.1, 0.1, 3.62, 0, 0, 0, GALVANISED, sides));
  model.trim.push(
    turned(low ? [[0.23, 0], [0.12, 0.14]] : [[0.23, 0], [0.23, 0.035], [0.14, 0.1], [0.105, 0.2]], 0, 0, 0, 0x3d4244, low ? 6 : 10),
    tube(0.124, 0.124, 0.62, 0, 2.6, 0, zone, sides),
    turned(low ? [[0.14, 0], [0.14, 0.18]] : [[0.1, 0], [0.142, 0.02], [0.142, 0.18]], 0, 3.44, 0, shade(housing, 0.9), sides),
  );
  if (!low) {
    model.trim.push(tube(0.127, 0.127, 0.07, 0, 3.02, 0, 0xcfcfc8, sides));
  }
  // 沒有一支是完全正的。
  const [turn, lean] = [(rng() - 0.5) * 0.16, (rng() - 0.5) * 0.012];
  addParts(parts, model, (piece) => piece.rotateY(turn).rotateZ(lean));
}

// ── 郵筒 ─────────────────────────────────────────────────────────────────

const MAILBOX = { half: 0.86, radius: 0.84, foot: 0.52, spring: 3.42 } as const;

/** 郵筒正面的圓弧上的一點：angle 是從水平往上的角度（度），lift 是離鐵皮多遠。 */
function onHood(x: number, angle: number, lift: number): Vector3 {
  const turn = (angle * Math.PI) / 180;
  return new Vector3(x, MAILBOX.spring + (MAILBOX.radius + lift) * Math.sin(turn), (MAILBOX.radius + lift) * Math.cos(turn));
}

/** 筒身：側面的輪廓（z, y）沿著 x 拉過去；兩邊的鐵皮比側板凸出一圈唇邊。 */
function mailboxBody(detail: Detail, color: number): BufferGeometry {
  const { half, radius, foot, spring } = MAILBOX;
  const steps = detail === 'low' ? 6 : 14;
  const hood = Array.from({ length: steps + 1 }, (_, step) => {
    const angle = (step / steps) * Math.PI;
    return [radius * Math.cos(angle), spring + radius * Math.sin(angle)] as const;
  });
  const outline: (readonly [number, number])[] =
    detail === 'low'
      ? [[radius, foot], ...hood, [-radius, foot]]
      : [[radius - 0.06, foot], [radius, foot + 0.05], [radius, foot + 0.14], ...hood, [-radius, foot + 0.14], [-radius, foot + 0.05], [-radius + 0.06, foot]];
  const middle = (foot + spring + radius) / 2;
  const ring = (x: number, inset: number): Vector3[] => outline.map(([z, y]) => new Vector3(x, middle + (y - middle) * (1 - inset / 1.9), z * (1 - inset / radius)));
  const edge = [[half - 0.055, 0.08], [half - 0.01, 0.065], [half, 0.03], [half - 0.02, 0], [half - 0.09, 0]] as const;
  const rings = detail === 'low' ? [ring(-half, 0), ring(half, 0)] : [...edge.map(([x, inset]) => ring(-x, inset)), ...[...edge].reverse().map(([x, inset]) => ring(x, inset))];
  return skin(rings, color);
}

export function mailbox(parts: FurnitureParts, { detail }: BuildingOptions, seed: number): void {
  const low = detail === 'low';
  const rng = createRng(seed + 5);
  const { half, radius } = MAILBOX;
  const blue = [0x27497f, 0x2b4b7a, 0x244377][seed % 3] ?? 0x27497f;
  const model = createFurnitureParts();
  const seam = shade(blue, 0.42);
  const weathered = (piece: BufferGeometry): BufferGeometry => faded(piece, seed, MAILBOX.spring + MAILBOX.radius);
  model.trim.push(weathered(mailboxBody(detail, blue)));
  // 投信口：圓弧上往下拉的門，四周一道暗縫、上緣一根把手。
  const curve = (x: number, from: number, to: number, lift: number, color: number): BufferGeometry =>
    cloth(1, low ? 2 : 6, (u, v) => onHood((u * 2 - 1) * x, from + (to - from) * v, lift), color, false);
  model.trim.push(curve(0.68, 5, 61, 0.006, seam), weathered(curve(0.64, 7, 59, 0.03, blue)));
  if (low) {
    model.trim.push(only(bar(onHood(-0.34, 51, 0.09).toArray(), onHood(0.34, 51, 0.09).toArray(), 0.07, 0x39598a), 'up', 'left', 'right', 'down'));
  } else {
    const grip = 0.36;
    model.trim.push(rod(onHood(-grip, 51, 0.12).toArray(), onHood(grip, 51, 0.12).toArray(), 0.034, 0.034, 0x3a5a8c, 7));
    for (const x of [-grip + 0.03, grip - 0.03]) {
      model.trim.push(rod(onHood(x, 51, 0).toArray(), onHood(x, 51, 0.13).toArray(), 0.03, 0.03, 0x3a5a8c, 5));
    }
    // 門的左右與上緣有厚度。
    for (const x of [-0.64, 0.64]) {
      model.trim.push(cloth(1, 5, (u, v) => onHood(x, 7 + 52 * v, x < 0 ? 0.03 * u : 0.03 * (1 - u)), shade(blue, 0.8), false));
    }
  }
  // 收信時間的牌子：白底、一條深色的標題、表格的線。
  const z = radius + 0.012;
  model.enamel.push(panel(-0.42, 0.42, 2.42, 3.14, z, 0xd5d5ce), panel(-0.38, 0.38, 2.98, 3.09, z + 0.004, 0x2a3f63));
  if (!low) {
    const line = 0x7d8186;
    model.enamel.push(
      ...[2.5, 2.6, 2.7, 2.8, 2.9].map((y) => panel(-0.38, 0.38, y, y + 0.012, z + 0.004, line)),
      ...[-0.38, -0.1, 0.14, 0.368].map((x) => panel(x, x + 0.012, 2.5, 2.91, z + 0.004, line)),
      ...[2.53, 2.63, 2.73, 2.83].flatMap((y) => [panel(-0.34, -0.15, y, y + 0.035, z + 0.004, 0x4a4e55), panel(-0.05, 0.08, y, y + 0.035, z + 0.004, 0x6a6e74), panel(0.2, 0.32, y, y + 0.035, z + 0.004, 0x6a6e74)]),
    );
  }
  // 下面的收信門：一圈暗縫、微微凸起的門板、右邊的鎖。
  model.trim.push(panel(-0.69, 0.69, 0.8, 2.28, z - 0.004, seam), weathered(plate(-0.66, 0.66, 0.83, 2.25, radius, radius + 0.035, blue)));
  if (!low) {
    model.trim.push(...[1.05, 1.95].map((y) => rod([-0.71, y, radius + 0.02], [-0.71, y + 0.2, radius + 0.02], 0.028, 0.028, shade(blue, 0.75), 6)));
    model.rust.push(turned([[0.075, 0], [0.075, 0.035], [0.01, 0.04]], 0, 0, 0, 0x9da19f, 10).rotateX(Math.PI / 2).translate(0.5, 1.6, radius + 0.035));
  }
  // 兩側的 MAIL 與底下一條白線。
  for (const side of [1, -1]) {
    const word = lettering(signText('post_office', 'MAIL'), { x: 0, y: 2.95, z: half - (low ? 0 : 0.055) + 0.006, height: 0.4, depth: 0, color: 0xd2d4d0 }, detail);
    const rule = panel(-0.62, 0.62, 2.78, 2.83, half - (low ? 0 : 0.055) + 0.006, 0xc8cac6);
    model.trim.push(...[word, rule].map((piece) => piece.rotateY((side * Math.PI) / 2)));
  }
  // 四隻腳鎖在地上；腳底有鏽。
  for (const [x, footZ] of [[-0.68, -0.68], [0.68, -0.68], [-0.68, 0.68], [0.68, 0.68]] as const) {
    model.trim.push(only(block(x - 0.08, x + 0.08, 0, 0.6, footZ - 0.08, footZ + 0.08, shade(blue, 0.72)), 'front', 'back', 'left', 'right'));
    if (!low) {
      model.rust.push(only(block(x - 0.15, x + 0.15, 0, 0.035, footZ - 0.15, footZ + 0.15, 0x6b5a49), 'up', 'front', 'back', 'left', 'right'));
    }
  }
  if (!low) {
    // 刮痕：露出底漆的細長一道，都在車子碰得到的高度與門邊。
    const scratches = Array.from({ length: 7 }, (_, index) => {
      const [x, y, long] = [-0.6 + 1.15 * rng(), index < 4 ? 1.3 + 0.9 * rng() : 3.44, 0.1 + 0.25 * rng()];
      const tilt = (rng() - 0.5) * 0.12;
      const at = z + 0.03;
      return [new Vector3(x, y, at), new Vector3(x + long, y + tilt, at), new Vector3(x + long * 0.9, y + tilt + 0.02, at), new Vector3(x + 0.03, y + 0.016, at)];
    });
    model.trim.push(polygons(scratches, 0x64799b));
    model.stains.push(stain(0, 1.3, 2.38, 6, 1.5, radius + 0.012, seed + 3), stain(0, 1.3, 0.98, 5, 0.45, radius + 0.012, seed + 8));
  }
  const turn = (rng() - 0.5) * 0.05;
  addParts(parts, model, (piece) => piece.rotateY(turn));
}

// ── 垃圾桶 ───────────────────────────────────────────────────────────────

/** 市區的垃圾桶：一圈直的扁鋼條往外張開，裡面是黑色的內桶，上面一個架高的圓頂蓋。 */
export function litterBin(parts: FurnitureParts, { detail }: BuildingOptions): void {
  const low = detail === 'low';
  const [paint, dark] = [0x2b3f36, 0x101312];
  const count = low ? 10 : 22;
  const profile = low ? ([[0.83, 0.14], [0.97, 2.84]] as const) : ([[0.82, 0.14], [0.84, 2.25], [0.97, 2.84]] as const);
  const half = (Math.PI / count) * 0.62;
  const [bars, sides]: [Vector3[][], Vector3[][]] = [[], []];
  for (let index = 0; index < count; index += 1) {
    const angle = (index / count) * Math.PI * 2;
    const at = (turn: number, radius: number, y: number): Vector3 => new Vector3(Math.sin(angle + turn) * radius, y, Math.cos(angle + turn) * radius);
    profile.slice(1).forEach(([radius, y], step) => {
      const [below, base] = profile[step] ?? [radius, y];
      bars.push([at(-half, below, base), at(half, below, base), at(half, radius, y), at(-half, radius, y)]);
      if (!low) {
        sides.push(
          [at(half, below, base), at(half, below - 0.07, base), at(half, radius - 0.07, y), at(half, radius, y)],
          [at(-half, below - 0.07, base), at(-half, below, base), at(-half, radius, y), at(-half, radius - 0.07, y)],
        );
      }
    });
  }
  const round = low ? 8 : 16;
  parts.trim.push(
    polygons(bars, paint),
    tube(0.74, 0.74, 2.7, 0, 0.12, 0, dark, low ? 7 : 12),
    // 上下兩圈鋼箍；上面那一圈連著桶口的內緣。
    turned([[0.86, 0.1], [0.86, 0.25]], 0, 0, 0, shade(paint, 0.85), round),
    turned(low ? [[0.99, 2.78], [0.99, 2.92], [0.74, 2.93]] : [[0.98, 2.76], [1, 2.8], [0.99, 2.9], [0.95, 2.94], [0.76, 2.93]], 0, 0, 0, paint, round),
    // 圓頂蓋。
    turned(low ? [[0.9, 3.3], [0.6, 3.5], [0.01, 3.58]] : [[0.91, 3.28], [0.92, 3.33], [0.74, 3.46], [0.42, 3.57], [0.01, 3.6]], 0, 0, 0, paint, round),
    disc(0.9, 0, 0, 0, shade(paint, 0.35), round).rotateX(Math.PI).translate(0, 3.29, 0),
    disc(0.76, 0, 2.66, 0, 0x1b1d1d, low ? 7 : 12),
  );
  if (!low) {
    parts.trim.push(polygons(sides, shade(paint, 0.7)));
  }
  for (const angle of [0.9, 3, 5.1]) {
    const [x, z] = [Math.sin(angle), Math.cos(angle)];
    parts.trim.push(only(bar([x * 0.86, 2.86, z * 0.86], [x * 0.84, 3.34, z * 0.84], 0.075, shade(paint, 0.85)), 'up', 'down', 'left', 'right'));
    if (!low) {
      parts.trim.push(only(block(x * 0.6 - 0.09, x * 0.6 + 0.09, 0, 0.14, z * 0.6 - 0.09, z * 0.6 + 0.09, dark), 'front', 'back', 'left', 'right'));
    }
  }
  if (!low) {
    // 塞在桶口的紙杯與揉皺的紙袋。
    parts.matte.push(
      tinted(new CylinderGeometry(0.13, 0.1, 0.34, 8).rotateZ(1.1).rotateY(0.6).translate(0.28, 2.78, 0.22), 0xcfc8b6),
      cloth(3, 3, (u, v) => new Vector3(-0.55 + 0.75 * u, 2.72 + 0.22 * Math.sin(3.1 * u) * Math.sin(3.1 * v) + 0.05 * Math.sin(9 * u + 5 * v), 0.25 - 0.7 * v), 0x9c7f58, false),
    );
  }
}

// ── 報箱 ─────────────────────────────────────────────────────────────────

/** 玻璃後面的頭版：報頭、標題、照片與幾欄內文，只有灰色的塊與線；mirrored 是另一份報紙的排法。 */
function frontPage(parts: FurnitureParts, x0: number, x1: number, y0: number, y1: number, z: number, low: boolean, mirrored: boolean): void {
  const [ink, gray] = [0x35332f, 0x8f8b81];
  const add = (u0: number, u1: number, v0: number, v1: number, lift: number, color: number): void => {
    const [a, b] = mirrored ? [1 - u1, 1 - u0] : [u0, u1];
    parts.enamel.push(panel(x0 + (x1 - x0) * a, x0 + (x1 - x0) * b, y0 + (y1 - y0) * v0, y0 + (y1 - y0) * v1, z + lift, color));
  };
  add(0, 1, 0, 1, 0, mirrored ? 0xb9b6ab : 0xc9c3b2);
  add(0.08, 0.92, 0.84, 0.94, 0.004, mirrored ? 0x7c2d28 : ink);
  add(0.06, 0.56, 0.3, 0.64, 0.004, 0x6b6f70);
  if (low) {
    return;
  }
  add(0.06, 0.94, 0.8, 0.812, 0.004, gray);
  add(0.06, 0.8, 0.69, 0.755, 0.004, 0x55524c);
  add(0.14, 0.38, 0.33, 0.52, 0.006, 0x9aa09f);
  for (let v = 0.08; v < 0.6; v += 0.075) {
    add(0.62, 0.94, v, v + 0.028, 0.004, gray);
    if (v < 0.25) {
      add(0.06, 0.56, v, v + 0.028, 0.004, gray);
    }
  }
}

/** 側板上的凹痕：板子是平的，只有法線歪掉，看起來就是被撞凹了。side 是朝 −X 還是 +X 的那一面。 */
function dentedSide(x: number, side: 1 | -1, y0: number, y1: number, deep: number, color: number, seed: number): BufferGeometry {
  const rng = createRng(seed);
  const dents = Array.from({ length: 2 }, () => ({ u: 0.25 + 0.5 * rng(), v: 0.2 + 0.6 * rng(), wide: 0.16 + 0.1 * rng(), depth: 0.05 + 0.05 * rng() }));
  const geometry = cloth(
    6,
    8,
    (u, v) => {
      const pushed = dents.reduce((sum, dent) => sum + dent.depth * Math.exp(-(((u - dent.u) / dent.wide) ** 2) - ((v - dent.v) / dent.wide) ** 2), 0);
      return new Vector3(x - side * pushed, y0 + (y1 - y0) * v, -side * (u * 2 - 1) * deep);
    },
    color,
    false,
  );
  const positions = geometry.getAttribute('position');
  for (let index = 0; index < positions.count; index += 1) {
    positions.setX(index, x);
  }
  return geometry;
}

/** 報箱的窗：凸起來的門框、暗的裡面、一份報紙。 */
function newsWindow(parts: FurnitureParts, half: number, y0: number, y1: number, z: number, color: number, low: boolean, mirrored: boolean): void {
  parts.enamel.push(panel(-half, half, y0, y1, z + 0.004, 0x14181a));
  frontPage(parts, -half + 0.07, half - 0.07, y0 + 0.06, y1 - 0.08, z + 0.008, low, mirrored);
  if (!low) {
    const [out, frame] = [half + 0.08, shade(color, 0.86)];
    parts.trim.push(
      plate(-out, out, y1, y1 + 0.08, z, z + 0.045, frame),
      plate(-out, out, y0 - 0.08, y0, z, z + 0.045, frame),
      plate(-out, -half, y0, y1, z, z + 0.045, frame),
      plate(half, out, y0, y1, z, z + 0.045, frame),
    );
  }
}

/** 舊的投幣式鐵箱：一根柱子、門上的把手，頂上斜面的投幣盒。 */
function coinBox(parts: FurnitureParts, detail: Detail, seed: number): void {
  const [low, make, red] = [detail === 'low', solid(detail), 0x8f4238];
  const [half, deep, y0, y1] = [0.7, 0.6, 0.92, 3.16];
  parts.trim.push(
    only(block(-0.5, 0.5, 0, 0.07, -0.48, 0.48, 0x2b2d2e), 'up', 'front', 'back', 'left', 'right'),
    only(block(-0.16, 0.16, 0.07, y0, -0.16, 0.16, 0x34373a), 'front', 'back', 'left', 'right'),
    faded(make(-half, half, y0, y1, -deep, deep, 0.045, red), seed, y1),
    // 投幣盒：前面是斜的。
    faded(profile([[-deep + 0.12, y1], [0.42, y1], [0.2, y1 + 0.62], [-deep + 0.12, y1 + 0.62]], -0.06, half - 0.08, shade(red, 0.8)), seed, y1),
  );
  newsWindow(parts, 0.5, 1.56, 2.86, deep, red, low, false);
  parts.trim.push(panel(-0.56, 0.56, 1.06, 1.4, deep + 0.005, 0xc3b999), panel(-0.56, 0.56, 1.14, 1.2, deep + 0.009, red));
  const handle = [0.24, 3.02, deep + 0.13] as const;
  parts.rust.push(rod([-handle[0], handle[1], handle[2]], [handle[0], handle[1], handle[2]], 0.03, 0.03, 0xa9adab, low ? 4 : 7));
  if (low) {
    return;
  }
  for (const x of [-0.2, 0.2]) {
    parts.rust.push(rod([x, 3.02, deep], [x, 3.02, deep + 0.14], 0.025, 0.025, 0xa9adab, 5));
  }
  // 投幣口與退幣鈕：貼在斜面上。
  const slope = Math.atan2(0.22, 0.62);
  parts.rust.push(...[plate(0.12, 0.44, -0.16, 0.14, 0, 0.02, 0xb0b4b2), disc(0.055, 0, 0, 0, 0x8b8f8d, 8).rotateX(Math.PI / 2).translate(0.36, -0.02, 0.03)].map((piece) => piece.rotateX(-slope).translate(0, y1 + 0.32, 0.31)));
  parts.enamel.push(panel(0.2, 0.225, -0.08, 0.07, 0.024, 0x101213).rotateX(-slope).translate(0, y1 + 0.32, 0.31));
  parts.trim.push(dentedSide(-half - 0.004, -1, y0 + 0.08, y1 - 0.08, deep - 0.08, shade(red, 0.97), seed + 1));
  // 撕掉一半的貼紙。
  parts.trim.push(polygons([[new Vector3(0.12, 0.99, deep + 0.012), new Vector3(0.46, 1.01, deep + 0.012), new Vector3(0.43, 1.22, deep + 0.012), new Vector3(0.3, 1.17, deep + 0.012), new Vector3(0.13, 1.26, deep + 0.012)]], 0xd3d2ca));
}

/** 塑膠一體成形的箱子：前緣圓圓的、下半一道道凹槽。 */
function mouldedBox(parts: FurnitureParts, detail: Detail, seed: number): void {
  const [low, blue] = [detail === 'low', 0x3f5f80];
  const [half, deep, top] = [0.76, 0.6, 3.66];
  const corner = low ? [[deep, 3.2], [0.3, top]] : [0, 1, 2, 3, 4, 5].map((step) => [deep - 0.42 + 0.42 * Math.cos((step * Math.PI) / 10), top - 0.42 + 0.42 * Math.sin((step * Math.PI) / 10)] as const);
  const outline = [[deep - 0.05, 0.1], ...(low ? [] : [[deep, 0.2]]), [deep, low ? 3.1 : 0.4], ...corner, ...(low ? [] : [[-deep + 0.2, top]]), [-deep, top - 0.12], ...(low ? [] : [[-deep, top - 0.3]]), [-deep, 0.1]] as const;
  const ring = (x: number, k: number): Vector3[] => outline.map(([z = 0, y = 0]) => new Vector3(x, 1.9 + (y - 1.9) * (k + (1 - k) * 0.4), z * k));
  const rings = low ? [ring(-half, 1), ring(half, 1)] : [ring(-half, 0.92), ring(-half + 0.02, 0.97), ring(-half + 0.08, 1), ring(half - 0.08, 1), ring(half - 0.02, 0.97), ring(half, 0.92)];
  parts.trim.push(faded(skin(rings, blue), seed, top));
  newsWindow(parts, 0.55, 1.86, 3.1, deep, blue, true, true);
  if (low) {
    return;
  }
  // 窗下面扣手的凹洞、三道凹槽、側面的貼紙。
  parts.trim.push(
    polygons([[[-0.26, 1.6], [0.26, 1.6], [0.31, 1.66], [0.26, 1.75], [-0.26, 1.75], [-0.31, 1.66]].map(([x = 0, y = 0]) => new Vector3(x, y, deep + 0.004))], 0x0f1a26),
    ...[0.5, 0.78, 1.06].map((y) => panel(-0.58, 0.58, y, y + 0.045, deep + 0.004, shade(blue, 0.62))),
    ...[0.545, 0.825, 1.105].map((y) => panel(-0.58, 0.58, y, y + 0.02, deep + 0.004, shade(blue, 1.22))),
    panel(-0.42, 0.12, 1.2, 1.46, deep + 0.006, 0xd0cfc6),
    panel(-0.38, -0.1, 1.26, 1.4, deep + 0.009, 0x3f7f63),
  );
}

/** 比較新的箱子：四隻細腳、往前斜的頂、門上一個 D 形的把手。 */
function wedgeBox(parts: FurnitureParts, detail: Detail, seed: number): void {
  const [low, yellow] = [detail === 'low', 0xad9244];
  const [half, deep, y0] = [0.72, 0.62, 0.62];
  const side = [[-deep, y0], [deep, y0], [deep, 3.12], [deep - 0.12, 3.26], [-deep + 0.1, 3.8], [-deep, 3.74]] as const;
  parts.trim.push(faded(profile(side, -half, half, yellow), seed, 3.6));
  for (const [x, z] of [[-0.62, -0.52], [0.62, -0.52], [-0.62, 0.52], [0.62, 0.52]] as const) {
    parts.trim.push(only(block(x - 0.05, x + 0.05, 0, y0, z - 0.05, z + 0.05, 0x3a3d3e), 'front', 'back', 'left', 'right'));
  }
  newsWindow(parts, 0.52, 1.5, 2.72, deep, yellow, low, false);
  parts.trim.push(panel(-0.62, 0.62, 2.84, 3.06, deep + 0.005, 0x33413a), panel(-0.62, 0.62, 0.8, 1.26, deep + 0.005, shade(yellow, 0.8)));
  if (low) {
    return;
  }
  parts.rust.push(rod([0.4, 1.24, deep + 0.02], [0.4, 1.3, deep + 0.12], 0.02, 0.02, 0xa9adab, 5), rod([0.4, 1.3, deep + 0.12], [0.1, 1.3, deep + 0.12], 0.02, 0.02, 0xa9adab, 5), rod([0.1, 1.3, deep + 0.12], [0.1, 1.24, deep + 0.02], 0.02, 0.02, 0xa9adab, 5));
  parts.trim.push(dentedSide(half + 0.004, 1, y0 + 0.1, 3, deep - 0.08, shade(yellow, 0.97), seed + 2));
  parts.stains.push(stain(0, 1, 1.48, 5, 0.7, deep - 0.02, seed + 4));
}

export function newsBoxes(parts: FurnitureParts, { detail }: BuildingOptions, seed: number): void {
  // 三個箱子各自歪一點點，不是排成一條線。
  for (const [build, x, z, turn, lean] of [[coinBox, -1.7, -0.04, 0.05, -0.014], [mouldedBox, -0.05, 0.02, -0.03, 0], [wedgeBox, 1.68, 0, -0.06, 0.018]] as const) {
    const model = createFurnitureParts();
    build(model, detail, seed);
    addParts(parts, model, (piece) => piece.rotateZ(lean).rotateY(turn).translate(x, 0.65 * Math.abs(lean), z));
  }
}
