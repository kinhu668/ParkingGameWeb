// 高架匝道上的燈柱與指示牌（restRamps.ts）。單位是公尺；招牌要的是英尺，貼上去的時候再換。
// 綠底的是高速公路的牌子：掛在樑外面、朝著停車場的那一塊給離開的車看，其餘的架在匝道上給匝道上的車看，所以有的看到背面。
import { Euler, Matrix4, Vector3, type BufferGeometry } from 'three';
import { mToFt } from '../core/units';
import type { VehicleDetail } from '../render/quality';
import { glowing } from './interiorKit';
import { fillBox, flat, write, type Pen, type SignFace, type SignPainter } from './japanSigns';
import { bar, block, only, rod } from './partShapes';
import { placeAt, solid, type RampParts } from './restRampKit';
import { LAMP, lampAt, scaled } from './restRampLight';
import { RAMPS, type Ramp } from './restRampLines';
import { pipe } from './tubes';

const [STEEL, DARK] = [0x9aa2a6, 0x5d6468] as const;

/** 一根燈柱：腳在護欄上，往上收細，頂上彎出去，燈頭伸到車道上面；燈罩是往下鼓的一片玻璃，遠遠看是一個亮點。side：1 = 站在右邊。 */
function lampPost(side: number, detail: VehicleDetail): { readonly post: BufferGeometry[]; readonly glass: BufferGeometry } {
  const [reach, high, low] = [side * LAMP.arm, LAMP.high, detail === 'low'];
  const bend = [[0, high - 1], [0.12, high - 0.5], [0.42, high - 0.12], [0.9, high + 0.06], [LAMP.arm - 0.3, high + 0.12]] as const;
  const post = [
    rod([0, 1.25, 0], [0, high - 1, 0], 0.11, 0.065, STEEL, low ? 4 : 6, 0.01),
    pipe((low ? bend.filter((_, index) => index % 2 === 0) : bend).map(([out, y]) => [-side * out, y, 0] as const), 0.055, STEEL, low ? 3 : 5, 'open'),
    only(block(-reach - 0.42, -reach + 0.42, high, high + 0.16, -0.16, 0.16, DARK), 'front', 'back', ...(low ? [] : ['left', 'right', 'up'] as const)),
  ];
  if (!low) {
    // 護欄外面的接線箱。
    post.push(only(block(side * 0.11 - 0.05, side * 0.11 + 0.13, 0.15, 0.7, -0.16, 0.16, STEEL), 'left', 'right', 'up', 'down', 'front', 'back'));
  }
  const glass = low
    ? only(block(-reach - 0.5, -reach + 0.5, high - 0.24, high, -0.26, 0.26, 0), 'down', 'front', 'back')
    : rod([-reach, high, 0], [-reach, high - 0.15, 0], 0.34, 0.16, 0, 8);
  return { post, glass };
}

function lamps(parts: RampParts, detail: VehicleDetail): void {
  for (const ramp of Object.values(RAMPS)) {
    for (const s of ramp.lamps) {
      const place = placeAt(ramp, Math.abs(s), Math.sign(s) * (ramp.half - 0.11));
      const { post, glass } = lampPost(Math.sign(s), detail);
      parts.over.push(...post.map((piece) => solid(piece).applyMatrix4(place)));
      // 越遠的越亮：燈比一個像素還小了，一排燈還是要一路連到天邊。
      const { x, z } = lampAt(ramp, s);
      parts.glow.push(solid(glowing(glass, scaled(LAMP.color, 7 + (Math.hypot(x, z) / 100) ** 2))).applyMatrix4(place));
    }
  }
}

// ── 指示牌 ───────────────────────────────────────────────────────────────

const [GREEN, BLUE, WHITE] = ['#0d6a3c', '#14509a', '#f4f6f2'] as const;

/** 白框的底板。 */
function plate(pen: Pen, ground: string, w: number, h: number): void {
  fillBox(pen, WHITE, 0, 0, w, h);
  fillBox(pen, ground, 0.025 * h, 0.025 * h, w - 0.05 * h, 0.95 * h);
}
/** 箭頭：尖端在 (x, y)，朝 turn（0 = 上）。 */
function arrow(pen: Pen, x: number, y: number, size: number, turn: number): void {
  pen.save();
  pen.translate(x, y);
  pen.rotate(turn);
  pen.fillStyle = WHITE;
  pen.beginPath();
  for (const [px, py] of [[0, 0], [0.42, 0.46], [0.15, 0.4], [0.15, 1], [-0.15, 1], [-0.15, 0.4], [-0.42, 0.46]] as const) {
    pen.lineTo(px * size, py * size);
  }
  pen.fill();
  pen.restore();
}
/** 往高速公路：給停車場的車看的。 */
const TO_EXPRESSWAY: SignPainter = (pen, w, h) => {
  plate(pen, GREEN, w, h);
  write(pen, '東湾高速', [0.06 * w, 0.1 * h, 0.56 * w, 0.36 * h], { color: WHITE });
  write(pen, '東湾 IC', [0.06 * w, 0.54 * h, 0.44 * w, 0.32 * h], { color: WHITE });
  write(pen, '1 km', [0.54 * w, 0.58 * h, 0.2 * w, 0.26 * h], { color: WHITE });
  arrow(pen, 0.86 * w, 0.14 * h, 0.7 * h, 0);
};
const EXIT: SignPainter = (pen, w, h) => {
  plate(pen, GREEN, w, h);
  fillBox(pen, WHITE, 0.05 * w, 0.12 * h, 0.23 * w, 0.32 * h);
  write(pen, '出口', [0.065 * w, 0.14 * h, 0.2 * w, 0.28 * h], { color: GREEN });
  write(pen, '東湾 IC', [0.32 * w, 0.1 * h, 0.38 * w, 0.36 * h], { color: WHITE });
  write(pen, '東湾港', [0.1 * w, 0.56 * h, 0.36 * w, 0.32 * h], { color: WHITE });
  // 出口在左邊：箭頭指向左上。
  arrow(pen, 0.75 * w, 0.24 * h, 0.58 * h, -0.7);
};
const AHEAD: SignPainter = (pen, w, h) => {
  plate(pen, BLUE, w, h);
  write(pen, '東湾港', [0.08 * w, 0.12 * h, 0.5 * w, 0.34 * h], { color: WHITE });
  write(pen, '東湾高速', [0.08 * w, 0.54 * h, 0.56 * w, 0.32 * h], { color: WHITE });
  arrow(pen, 0.82 * w, 0.14 * h, 0.7 * h, 0);
};

/** 一塊牌子的背板與加強條；正面朝 +Z，中心在原點。 */
function board(wide: number, high: number): BufferGeometry[] {
  const [w, h] = [wide / 2, high / 2];
  return [
    only(block(-w, w, -h, h, -0.06, 0, STEEL), 'left', 'right', 'up', 'down', 'back'),
    ...[-0.6, 0, 0.6].map((at) => only(block(-w, w, at * h - 0.06, at * h + 0.06, -0.16, -0.06, DARK), 'back', 'up', 'down')),
  ];
}

interface Hung {
  readonly size: readonly [wide: number, high: number];
  readonly paint: SignPainter;
  readonly place: Matrix4;
}
function face({ size: [wide, high], paint, place }: Hung): SignFace {
  const [at, turn] = [new Vector3(0, 0, 0.03).applyMatrix4(place), new Euler().setFromRotationMatrix(place, 'YXZ')];
  const size = [mToFt(wide), mToFt(high)] as const;
  return { size, shape: flat(size, [0, 0, 0]).rotateY(turn.y).translate(mToFt(at.x), mToFt(at.y), mToFt(at.z)), paint, glow: 0.62, px: 20 };
}

/** 掛在最低那條的樑外面，正對著停車場。 */
function hangingSign(parts: RampParts, faces: SignFace[]): void {
  const { near } = RAMPS;
  const size = [6.2, 2.7] as const;
  // 零件的 +z 轉到橋的外面：牌子跟護欄平行，離開 0.7 公尺。
  const place = placeAt(near, 286.5, near.half + 0.7).multiply(new Matrix4().makeRotationY(Math.PI / 2)).multiply(new Matrix4().makeTranslation(0, 1.55, 0));
  const frame = [-2.3, 0, 2.3].flatMap((x) => [
    only(block(x - 0.07, x + 0.07, -1.75, 1.35, -0.3, -0.16, DARK), 'left', 'right', 'up', 'down', 'back'),
    bar([x, -1.65, -0.2], [x, -1.65, -0.75], 0.12, DARK),
    bar([x, -0.45, -0.2], [x, -0.45, -0.75], 0.12, DARK),
  ]);
  parts.under.push(...[...board(...size), ...frame].map((piece) => solid(piece).applyMatrix4(place)));
  faces.push(face({ size, paint: TO_EXPRESSWAY, place }));
}

/** 架在匝道上的牌子：左邊護欄外一根柱子，橫桿伸到路上面。車從後面（+z）來，所以正面朝後。 */
function gantry(parts: RampParts, faces: SignFace[], ramp: Ramp, s: number, size: Hung['size'], paint: SignPainter): void {
  const place = placeAt(ramp, s);
  const [post, high] = [-ramp.half - 0.25, 7.2];
  const middle = -ramp.half + 1.2 + size[0] / 2;
  const frame = [
    rod([post, -0.4, 0], [post, high, 0], 0.17, 0.13, STEEL, 8),
    ...[high - 0.35, high - 1.75].map((y) => rod([post, y, 0], [middle + size[0] / 2, y, 0], 0.09, 0.07, STEEL, 6)),
    only(block(post - 0.3, post + 0.3, -0.7, 0.3, -0.35, 0.35, STEEL), 'left', 'right', 'up', 'down', 'front', 'back'),
  ];
  parts.over.push(...frame.map((piece) => solid(piece).applyMatrix4(place)));
  const hung = place.clone().multiply(new Matrix4().makeTranslation(middle, high - 1.05, 0.28));
  parts.over.push(...board(...size).map((piece) => solid(piece).applyMatrix4(hung)));
  faces.push(face({ size, paint, place: hung }));
}

/** 燈柱、牌子的架子放進 parts，牌面放進 faces。 */
export function lampsAndSigns(parts: RampParts, faces: SignFace[], detail: VehicleDetail): void {
  lamps(parts, detail);
  hangingSign(parts, faces);
  gantry(parts, faces, RAMPS.near, 232, [4.6, 2.3], EXIT);
  gantry(parts, faces, RAMPS.near, 412, [4.6, 2.3], EXIT);
  gantry(parts, faces, RAMPS.middle, 436, [5.2, 2.4], AHEAD);
}
