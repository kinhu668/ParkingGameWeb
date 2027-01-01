// 5-5 「綿雪楼」門口等客人的番頭：深藍的印半纏，領子上三個白字，兩手在身前交疊，臉朝著車開進來的方向。
// 身體是 5-4 撐傘的人那一套（umbrellaPeopleBody.ts：5.6 ft 高、朝 +Z 做好再縮放）；這裡加上印在領子上的字。單位是英尺。
import { PlaneGeometry, type BufferGeometry } from 'three';
import { brush } from './brushLetters';
import { fillBox, type SignPainter } from './japanSigns';
import { createBuild } from './neonKit';
import { lerp, type Point } from './partShapes';
import type { ShowaShop } from './showaKit';
import { body, torsoOf, type Person } from './umbrellaPeopleBody';

const [INDIGO, BAND] = [0x24386a, '#14192a'] as const;
const CLERK: Person = {
  at: [0, 0], facing: 0, tall: 5.65, woman: false, skin: 0xc79a78, hair: 0x24201e, cut: 'short', sway: 0.05, nod: 0.08, look: 0.16,
  top: { cut: 'hanten', color: INDIGO, hem: 2.42, loose: 0.62, flare: 0.04, under: 0x8d8778 },
  legs: { color: 0x23262e, bare: false }, shoes: { color: 0x1a1614 }, umbrella: 'clear', holds: 1, tilt: [0, 0], other: 'folded',
};

/** 領子上直寫的店名；深色的底與領子一樣。 */
const COLLAR: SignPainter = (pen, width, height) => {
  fillBox(pen, BAND, 0, 0, width, height);
  brush(pen, '綿雪楼', [width * 0.06, height * 0.02, width * 0.88, height * 0.96], '#ece6d6', 11, true);
};

/** 站在 [x, y, z]，turn 是臉轉開 +Z 多少（弧度，正的朝 +X）。 */
export function innClerk(shop: ShowaShop, [x, y, z]: Point, turn: number): void {
  const { parts, faces, low, options } = shop;
  const inner = createBuild(options);
  body(inner, CLERK, 0.7);
  const surface = torsoOf(CLERK);
  const size = CLERK.tall / 5.6;
  const put = (piece: BufferGeometry): BufferGeometry => piece.scale(size, size, size).rotateY(turn).translate(x, y, z);

  /** 貼著身體的一片布：左右的角度隨高度變。 */
  const print = ([y0, y1]: readonly [number, number], angles: (v: number) => readonly [number, number], out: number): BufferGeometry => {
    const shape = new PlaneGeometry(1, 1, low ? 1 : 3, low ? 1 : 5);
    const positions = shape.getAttribute('position');
    for (let index = 0; index < positions.count; index += 1) {
      const [u, v] = [positions.getX(index) + 0.5, positions.getY(index) + 0.5];
      const [from, to] = angles(v);
      positions.setXYZ(index, ...surface(lerp(from, to, u), lerp(y0, y1, v), out).toArray());
    }
    shape.computeVertexNormals();
    return put(shape);
  };
  // 領子是一條從脖子到下襬的帶子（umbrellaPeopleBody.ts 的 hanten），字在胸口。
  const [foot, neck] = [CLERK.top.hem + 0.06, 4.7];
  const inside = (at: number): number => lerp(0.24, 0.42, (at - foot) / (neck - foot));
  for (const side of [-1, 1]) {
    faces.push({
      size: [0.2, 0.98], cloth: true, px: 110, paint: COLLAR,
      shape: print([3.36, 4.34], (v) => {
        const from = inside(lerp(3.36, 4.34, v)) + 0.008;
        return side > 0 ? [from, from + 0.184] : [-from - 0.184, -from];
      }, 0.062),
    });
  }
  parts.matte.push(...inner.parts.matte.map(put));
  parts.enamel.push(...inner.parts.enamel.map(put));
}
