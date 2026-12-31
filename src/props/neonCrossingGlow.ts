// 5-4 夜街的路口離停車場一百多英尺，在烤光的範圍外（src/sites/neonStreet.ts 的 light.area），場景的燈照不到：
// 這裡的牆、柱子、鐵橋、車頂都自己帶著亮度——夜空的一點底光，加上附近的店、車窗、看板照過來的份。
import { plain, type Rgb } from './interiorKit';
import { flat, type SignPainter } from './japanSigns';
import type { Build } from './neonKit';
import { block, only } from './partShapes';
import type { Opening, Parts } from './storefrontKit';

/** 沿著 x 的一排燈：color 是貼著它的地方多亮，離開 reach 英尺剩四分之一。 */
interface Glow {
  readonly x: readonly [number, number];
  readonly y: number;
  readonly z: number;
  readonly color: Rgb;
  readonly reach: number;
}
const GLOWS: readonly Glow[] = [
  // 橋下一整排店，與人行道上方的燈管。
  { x: [-60, 190], y: 9, z: -153, color: [1.5, 1.08, 0.72], reach: 9 },
  // 大街上的招牌照過來的一點粉紅。
  { x: [20, 88], y: 26, z: -120, color: [0.55, 0.4, 0.55], reach: 38 },
  // 車窗。
  { x: [-300, 400], y: 30, z: -163, color: [0.8, 0.78, 0.66], reach: 7 },
  // 大螢幕、它下面的跑馬燈、左右兩塊看板。
  { x: [30, 72], y: 62, z: -188, color: [1.5, 0.75, 1.35], reach: 18 },
  { x: [28, 74], y: 41, z: -190, color: [0.9, 0.55, 0.12], reach: 6 },
  { x: [-4, 15], y: 56, z: -189, color: [0.4, 0.8, 1.2], reach: 12 },
  { x: [90, 116], y: 64, z: -189, color: [1.8, 0.95, 0.24], reach: 16 },
];
/** 雨夜的雲映著整個城市的燈。 */
const SKY: Rgb = [0.13, 0.145, 0.185];
const DAY: Rgb = [0.62, 0.62, 0.62];

function lightAt(at: Rgb, normal: Rgb): Rgb {
  const total = SKY.map((part) => part * (0.75 + 0.35 * normal[1]));
  for (const { x: [x0, x1], y, z, color, reach } of GLOWS) {
    const way = [Math.min(x1, Math.max(x0, at[0])) - at[0], y - at[1], z - at[2]] as const;
    const far = Math.hypot(...way);
    const facing = Math.max(0, way[0] * normal[0] + way[1] * normal[1] + way[2] * normal[2]) / Math.max(far, 0.01);
    const share = (0.2 + 0.8 * facing) / (1 + 3 * (far / reach) ** 2);
    color.forEach((part, index) => {
      total[index] = (total[index] ?? 0) + part * share;
    });
  }
  return [total[0] ?? 0, total[1] ?? 0, total[2] ?? 0];
}

const SOLID = ['stucco', 'brick', 'stone', 'gravel', 'trim', 'metal', 'steel', 'enamel', 'matte'] as const;
/** 把吃場景光的零件全部換成自己帶亮度的，顏色照舊；牆上的水痕離這麼遠看不到，不要。 */
export function selfLit(parts: Parts, lampsLit: boolean): void {
  parts.stains.length = 0;
  for (const piece of SOLID.flatMap((kind) => parts[kind].splice(0))) {
    const [positions, normals, colors] = (['position', 'normal', 'color'] as const).map((name) => piece.getAttribute(name));
    if (positions === undefined || normals === undefined || colors === undefined) {
      continue;
    }
    for (let index = 0; index < positions.count; index += 1) {
      const [red, green, blue] = lampsLit
        ? lightAt([positions.getX(index), positions.getY(index), positions.getZ(index)], [normals.getX(index), normals.getY(index), normals.getZ(index)])
        : DAY;
      colors.setXYZ(index, colors.getX(index) * red, colors.getY(index) * green, colors.getZ(index) * blue);
    }
    parts.inside.push(plain(piece));
  }
}

interface BoardLook {
  readonly glow: number;
  readonly px: number;
  /** 往外多厚。 */
  readonly deep?: number;
  readonly frame?: number;
  readonly always?: true;
}
/** 朝南的大招牌：鐵框，前面一片發光的牌。離鏡頭兩、三百英尺，牌面離框 0.3 ft 才不會閃。 */
export function board({ parts, faces }: Build, [x0, x1, y0, y1]: Opening, z: number, paint: SignPainter, { glow, px, deep = 1.4, frame = 0x2a2c33, always }: BoardLook): void {
  const size = [x1 - x0, y1 - y0] as const;
  parts.trim.push(only(block(x0 - 0.35, x1 + 0.35, y0 - 0.35, y1 + 0.35, z, z + deep, frame), 'front', 'left', 'right', 'up', 'down'));
  faces.push({ size, shape: flat(size, [(x0 + x1) / 2, (y0 + y1) / 2, z + deep + 0.3]), paint, glow, px, ...(always === undefined ? {} : { always }) });
}
