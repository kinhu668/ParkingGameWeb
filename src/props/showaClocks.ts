// 5-3 昭和商店街南側的鐘：畫在畫布上的鐘面（全部指著五點十分，跟北側一樣），八角的掛鐘、柱時計、鬧鐘、牆上掛出來的兩面鐘。
// 鐘錶店的櫥窗與牆面用，食堂的牆上也掛一個。單位是英尺；每一個都朝 +Z。
import { CircleGeometry, type BufferGeometry } from 'three';
import { fillBox, write, type SignFace, type SignPainter } from './japanSigns';
import { cutout, oval, rim } from './nightNorthKit';
import { sheet, type Room } from './nightSouthKit';
import { chunk } from './diningRoomKit';
import { bar, only, shade, type Point } from './partShapes';
import type { ShowaShop } from './showaKit';

/** 鐘面：分的刻度、十二個字（或十二道刻度）、兩根針、玻璃上淡淡的一道反光。 */
const dial =
  (ground: string, ink: string, numerals: readonly string[]): SignPainter =>
  (pen, width, height) => {
    const [middle, radius] = [width / 2, width / 2];
    const spoke = (deg: number, from: number, to: number, wide: number, color: string): void => {
      pen.save();
      pen.translate(middle, height / 2);
      pen.rotate((deg * Math.PI) / 180);
      fillBox(pen, color, -wide * radius, -to * radius, 2 * wide * radius, (to - from) * radius);
      pen.restore();
    };
    fillBox(pen, ground, 0, 0, width, height);
    for (let minute = 0; minute < 60; minute += 1) {
      const hour = minute % 5 === 0;
      spoke(minute * 6, hour ? 0.86 : 0.9, 0.95, hour ? 0.018 : 0.008, ink);
    }
    for (let hour = 1; hour <= 12; hour += 1) {
      const [angle, half] = [(hour * Math.PI) / 6, 0.15 * radius];
      const text = numerals[hour % numerals.length] ?? '';
      if (text === '') {
        spoke(hour * 30, 0.6, 0.84, hour % 3 === 0 ? 0.045 : 0.025, ink);
      } else {
        const [x, y] = [middle + Math.sin(angle) * radius * 0.7, height / 2 - Math.cos(angle) * radius * 0.7];
        write(pen, text, [x - half * 1.1, y - half, half * 2.2, half * 2], { color: ink, weight: 700, font: 'mincho' });
      }
    }
    spoke(155, -0.12, 0.46, 0.035, ink);
    spoke(60, -0.16, 0.76, 0.022, ink);
    pen.fillStyle = ink;
    pen.beginPath();
    pen.arc(middle, height / 2, radius * 0.06, 0, Math.PI * 2);
    pen.fill();
    const shine = pen.createLinearGradient(0, 0, width, height);
    shine.addColorStop(0.15, 'rgba(255,255,255,0.2)');
    shine.addColorStop(0.45, 'rgba(255,255,255,0)');
    pen.fillStyle = shine;
    pen.fillRect(0, 0, width, height);
  };
const ROMAN = ['Ⅻ', 'Ⅰ', 'Ⅱ', 'Ⅲ', 'Ⅳ', 'Ⅴ', 'Ⅵ', 'Ⅶ', 'Ⅷ', 'Ⅸ', 'Ⅹ', 'Ⅺ'] as const;
const ARABIC = Array.from({ length: 12 }, (_, hour) => String(hour === 0 ? 12 : hour));
export const DIALS = {
  roman: dial('#efe6cd', '#1f1a16', ROMAN),
  arabic: dial('#f3efe2', '#23211f', ARABIC),
  bars: dial('#dfe6dd', '#2c3a36', ['']),
} as const;
export type Dial = keyof typeof DIALS;

/** 一片圓的鐘面；同樣大小、同一種字的共用一塊畫。 */
export const dialFace = (low: boolean, [x, y, z]: Point, radius: number, kind: Dial, glow: number, px = 72): SignFace => ({
  size: [2 * radius, 2 * radius], shape: new CircleGeometry(radius, low ? 8 : 20).translate(x, y, z), paint: DIALS[kind], glow, px,
});

/** 往外凸出來的一圈框，中心在 (x, y)、背面在 z。 */
const ring = (low: boolean, x: number, y: number, radius: number, sides: number, z: number, deep: number, color: number): BufferGeometry[] => {
  const outline = oval(x, y, radius, radius, 180 / sides, 180 / sides + 360 - 360 / sides, sides - 1);
  return [cutout(outline, z + deep, color), ...(low ? [] : [rim(outline, z, z + deep, shade(color, 0.6))])];
};

/** 圓的掛鐘：金屬的框、鐘面。 */
export function roundClock({ solid, low }: Room, faces: SignFace[], [x, y, z]: Point, radius: number, kind: Dial, edge: number): void {
  solid.push(...ring(low, x, y, radius, low ? 8 : 18, z, 0.14, edge));
  faces.push(dialFace(low, [x, y, z + 0.16], radius * 0.86, kind, 0.95));
}

/** 八角時計：八角的木框，下面一個小箱子，玻璃後面擺著一個黃銅的鐘擺。 */
export function octagonClock({ solid, low }: Room, faces: SignFace[], [x, y, z]: Point, radius: number, wood: number): void {
  const [foot, half] = [y - radius * 2.05, radius * 0.5];
  solid.push(
    chunk(x - half, x + half, foot, y - radius * 0.8, z, z + 0.12, wood), sheet(x - half * 0.72, x + half * 0.72, foot + 0.12, y - radius * 0.95, z + 0.13, 0x23170f),
    cutout(oval(x, foot + radius * 0.42, radius * 0.2, radius * 0.2, 0, 315, low ? 4 : 8), z + 0.15, 0xd9a84a),
    ...ring(low, x, y, radius, 8, z, 0.16, wood),
  );
  if (!low) {
    solid.push(cutout(oval(x, y, radius * 0.8, radius * 0.8, 0, 340, 17), z + 0.17, 0xc79a48));
  }
  faces.push(dialFace(low, [x, y, z + 0.19], radius * 0.73, 'roman', 0.95));
}

/** 柱時計：頂上一道山形的飾板、長的玻璃門、鐘擺。 */
export function pillarClock({ solid, low }: Room, faces: SignFace[], [x, y, z]: Point, wide: number, high: number, wood: number): void {
  const [half, top] = [wide / 2, y + high];
  solid.push(
    chunk(x - half, x + half, y, top, z, z + 0.26, wood),
    cutout([[x - half * 1.15, top], [x + half * 1.15, top], [x + half * 0.5, top + 0.16], [x, top + 0.36], [x - half * 0.5, top + 0.16]], z + 0.27, shade(wood, 1.15)),
    sheet(x - half * 0.76, x + half * 0.76, y + 0.14, top - wide * 0.98, z + 0.27, 0x2a1b11),
    sheet(x - 0.015, x + 0.015, y + 0.55, top - wide, z + 0.28, 0xc79a48),
    cutout(oval(x, y + 0.5, half * 0.36, half * 0.36, 0, 315, low ? 4 : 9), z + 0.29, 0xe0b050),
  );
  faces.push(dialFace(low, [x, top - half * 1.02, z + 0.28], half * 0.8, 'roman', 0.95));
}

/** 兩個鈴的鬧鐘。 */
export function alarmClock({ solid, low }: Room, faces: SignFace[], [x, y, z]: Point, radius: number, color: number): void {
  const middle = y + radius * 1.12;
  solid.push(...ring(low, x, middle, radius, low ? 7 : 12, z - 0.2, 0.2, color));
  for (const side of [-1, 1]) {
    solid.push(cutout(oval(x + side * radius * 0.52, middle + radius * 0.98, radius * 0.36, radius * 0.3, 0, 180, 3), z - 0.08, 0xd9d6c8));
    if (!low) {
      solid.push(sheet(x + side * radius * 0.6 - 0.02, x + side * radius * 0.6 + 0.02, y, y + radius * 0.4, z - 0.1, 0xb9b6a8));
    }
  }
  faces.push(dialFace(low, [x, middle, z + 0.015], radius * 0.8, 'arabic', 0.95));
}

/** 牆上掛出來、兩面都有鐘面的大鐘：鐵的殼，上面一根捲著的鐵架；從街的兩頭都看得到幾點。中心在 (x, y, z)。 */
export function streetClock({ parts, faces, low }: ShowaShop, [x, y, z]: Point, radius: number, shell: number): void {
  const [half, sides] = [0.32, low ? 10 : 24];
  const outline = oval(0, 0, radius, radius, 0, 360 - 360 / sides, sides - 1);
  const turn = (piece: BufferGeometry, way: 1 | -1): BufferGeometry => piece.rotateY((way * Math.PI) / 2).translate(x, y, z);
  parts.metal.push(turn(rim(outline, -half, half, shell), 1));
  for (const way of [1, -1] as const) {
    parts.metal.push(turn(cutout(outline, half, shade(shell, 1.2)), way));
    const face = dialFace(low, [0, 0, half + 0.03], radius * 0.88, 'arabic', 1.2, 80);
    faces.push({ ...face, shape: turn(face.shape, way) });
  }
  const iron = 0x2c2a27;
  const arm = (from: Point, to: Point, thick: number): BufferGeometry => only(bar(from, to, thick, iron), 'left', 'right', 'up', 'down');
  parts.metal.push(
    arm([x, y + radius + 0.3, 0], [x, y + radius + 0.3, z + 0.35], 0.12), arm([x, y + radius + 0.3, z], [x, y + radius - 0.05, z], 0.12),
    arm([x, y - 0.1, 0], [x, y - 0.1, z - radius + 0.03], 0.1), arm([x, y + radius - 0.8, 0], [x, y + radius + 0.28, z - 0.35], 0.06),
  );
}
