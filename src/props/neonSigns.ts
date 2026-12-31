// 5-4 夜街的招牌（西側 neonWest*.ts，東側照樣用）：袖看板的燈箱、直的長招牌、貼在牆上的橫招牌、霓虹管，與畫牌面的筆。
// 牌子是真的盒子：鐵框、托架、電線管；牌面是平的畫（japanSigns.ts）。字都是行業的通稱。
// 朝 +Z 做：牆面在 z = 0、x 往看的人的右手邊。單位是英尺。
import { PlaneGeometry } from 'three';
import { degToRad } from '../core/units';
import type { VehicleDetail } from '../render/quality';
import { glowing, type Rgb } from './interiorKit';
import { fillBox, flat, write, type Lettering, type Pen, type SignFace, type SignPainter } from './japanSigns';
import { dim, placed, type Build } from './neonKit';
import { bar, block, only, shade, type Point } from './partShapes';
import { panel, type Opening } from './storefrontKit';
import { pipe } from './tubes';

// ── 畫牌面 ───────────────────────────────────────────────────────────────

/** 壓克力後面是一支一支的燈管：四邊暗、正對燈管的地方亮；dead = 有一支不亮了，下半塊是暗的。 */
export function tubes(pen: Pen, w: number, h: number, dead = false): void {
  const across = pen.createLinearGradient(0, 0, w, 0);
  const stripes = ['rgba(0,0,0,.38)', 'rgba(0,0,0,.05)', 'rgba(255,255,255,.1)', 'rgba(0,0,0,.06)', 'rgba(255,255,255,.1)', 'rgba(0,0,0,.05)', 'rgba(0,0,0,.38)'];
  [0, 0.14, 0.32, 0.5, 0.68, 0.86, 1].forEach((stop, index) => {
    across.addColorStop(stop, stripes[index] ?? 'rgba(0,0,0,0)');
  });
  const down = pen.createLinearGradient(0, 0, 0, h);
  const edge = Math.min(0.2, (w / h) * 0.12);
  for (const [stop, color] of [[0, 'rgba(0,0,0,.4)'], [edge, 'rgba(0,0,0,0)'], [1 - edge, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.45)']] as const) {
    down.addColorStop(stop, color);
  }
  for (const light of [across, down]) {
    pen.fillStyle = light;
    pen.fillRect(0, 0, w, h);
  }
  if (dead) {
    const out = pen.createLinearGradient(0, h * 0.3, 0, h * 0.62);
    out.addColorStop(0, 'rgba(0,0,0,0)');
    out.addColorStop(1, 'rgba(6,6,8,.78)');
    pen.fillStyle = out;
    pen.fillRect(0, 0, w, h);
  }
}

/** 把一行字撐滿一個框：招牌的字常常是拉寬的。 */
export function spread(pen: Pen, text: string, [x, y, w, h]: Opening, style: Lettering): void {
  const wide = Math.min(1.55, Math.max(1, w / (h * 0.9 * [...text].length)));
  pen.save();
  pen.translate(x + w / 2, 0);
  pen.scale(wide, 1);
  write(pen, text, [-w / 2 / wide, y, w / wide, h], style);
  pen.restore();
}

interface Tenant {
  /** 一行一個字串，由上往下。 */
  readonly rows: readonly string[];
  readonly bg: string;
  readonly ink: string;
  /** 字的描邊。 */
  readonly rim?: string;
  readonly font?: 'gothic' | 'mincho';
  /** 最上面一條與最下面一條：底色、字、字的顏色。 */
  readonly head?: readonly [bg: string, text: string, ink: string];
  readonly foot?: readonly [bg: string, text: string, ink: string];
  /** 有一支燈管不亮了。 */
  readonly dead?: boolean;
}

const tenant =
  ({ rows, bg, ink, rim, font = 'gothic', head, foot, dead = false }: Tenant): SignPainter =>
  (pen, w, h) => {
    const strip = w * 0.27;
    const [top, bottom] = [head === undefined ? h * 0.05 : strip + h * 0.02, foot === undefined ? h * 0.95 : h - strip - h * 0.02];
    fillBox(pen, bg, 0, 0, w, h);
    for (const [band, y] of [[head, 0], [foot, h - strip]] as const) {
      if (band !== undefined) {
        fillBox(pen, band[0], 0, y, w, strip);
        write(pen, band[1], [w * 0.07, y + strip * 0.12, w * 0.86, strip * 0.78], { color: band[2] });
      }
    }
    const tall = (bottom - top) / rows.length;
    rows.forEach((row, index) => {
      spread(pen, row, [w * 0.07, top + index * tall, w * 0.86, tall], { color: ink, font, outline: rim ?? ink, outlineWidth: rim === undefined ? 0.04 : 0.17 });
    });
    tubes(pen, w, h, dead);
  };

/** 袖看板的一格：3.4 × 4.3 ft。同一棟的樓層要對得起來：不要把兩家同一層的疊在一座。 */
export const TENANTS = {
  izakaya: tenant({ rows: ['居酒', '屋'], bg: '#b8201a', ink: '#141010', rim: '#fff3d8', foot: ['#fff3d8', '7F', '#b8201a'] }),
  karaoke: tenant({ rows: ['カラ', 'オケ'], bg: '#fdf4f8', ink: '#e02a80', foot: ['#e02a80', '朝まで', '#ffffff'] }),
  ramen: tenant({ rows: ['ラー', 'メン'], bg: '#ffc91e', ink: '#c01c14', rim: '#fff6cf', head: ['#c01c14', '1F', '#ffe9a0'] }),
  yakiniku: tenant({ rows: ['焼', '肉'], bg: '#141111', ink: '#ff4a1c', font: 'mincho', head: ['#ff4a1c', '炭火', '#141111'] }),
  sauna: tenant({ rows: ['サウ', 'ナ'], bg: '#1450c0', ink: '#ffffff', foot: ['#ffffff', '24時間', '#1450c0'] }),
  sushi: tenant({ rows: ['寿', '司'], bg: '#efe8d2', ink: '#18306c', font: 'mincho', foot: ['#18306c', '8F', '#efe8d2'] }),
  fortune: tenant({ rows: ['占い'], bg: '#5a1f9a', ink: '#ffdf62', head: ['#ffdf62', '手相', '#5a1f9a'], foot: ['#5a1f9a', '6F', '#ffdf62'] }),
  dentist: tenant({ rows: ['歯', '科'], bg: '#f3f8f4', ink: '#12905a', foot: ['#12905a', '2F', '#ffffff'] }),
  drugs: tenant({ rows: ['薬'], bg: '#12944a', ink: '#ffffff', foot: ['#ffe22e', '1F', '#12703a'] }),
  games: tenant({ rows: ['ゲー', 'ム'], bg: '#0fa6d8', ink: '#ffffff', rim: '#0a3c70', foot: ['#ffe22e', '1F-3F', '#0a3c70'] }),
  english: tenant({ rows: ['英', '会', '話'], bg: '#f7f7f2', ink: '#e4501c', head: ['#1f4fa8', '7F', '#ffffff'] }),
  cow: tenant({ rows: ['牛', '丼'], bg: '#ee7a12', ink: '#ffffff', rim: '#7a2a08' }),
  bar: tenant({ rows: ['BAR', '月'], bg: '#0c1130', ink: '#8ad8ff', font: 'mincho', foot: ['#0c1130', 'B1', '#ffd98a'] }),
  massage: tenant({ rows: ['整', '体'], bg: '#dcecf8', ink: '#1a559c', foot: ['#1a559c', '3F', '#ffffff'], dead: true }),
  noodles: tenant({ rows: ['麺'], bg: '#100f0e', ink: '#ffcf30', font: 'mincho', foot: ['#c01c14', '深夜営業', '#ffffff'] }),
  pawn: tenant({ rows: ['質'], bg: '#c8182e', ink: '#ffffff', foot: ['#ffffff', '買取', '#c8182e'] }),
  coffee: tenant({ rows: ['珈', '琲'], bg: '#38200f', ink: '#ffcf8a', font: 'mincho', foot: ['#38200f', '2F', '#ffcf8a'] }),
  mahjong: tenant({ rows: ['麻', '雀'], bg: '#0f6a3c', ink: '#fff6d8', foot: ['#fff6d8', '4F', '#0f6a3c'] }),
  hair: tenant({ rows: ['美', '容', '室'], bg: '#f6e4ea', ink: '#7a2a4a', foot: ['#7a2a4a', '5F', '#ffffff'] }),
  comics: tenant({ rows: ['漫画', '喫茶'], bg: '#ff7a18', ink: '#ffffff', rim: '#8a2a04', foot: ['#fff6e6', '2F・3F', '#c8380a'] }),
  school: tenant({ rows: ['学習', '塾'], bg: '#ffd42a', ink: '#173a96', foot: ['#173a96', '6F', '#ffffff'] }),
  eyes: tenant({ rows: ['眼', '科'], bg: '#1c94d2', ink: '#ffffff', foot: ['#ffffff', '5F', '#1470a8'] }),
  vacant: tenant({ rows: ['テナント', '募集中'], bg: '#d8d8cc', ink: '#3a3c40', dead: true }),
  yakitori: tenant({ rows: ['焼', '鳥'], bg: '#f3e2bc', ink: '#8a1a10', font: 'mincho', foot: ['#8a1a10', '2F', '#f3e2bc'] }),
  gyoza: tenant({ rows: ['餃', '子'], bg: '#ffd21e', ink: '#d0201a', rim: '#ffffff', head: ['#d0201a', '焼きたて', '#ffffff'] }),
  darts: tenant({ rows: ['ダー', 'ツ'], bg: '#101418', ink: '#3af08a', foot: ['#e8303a', '4F', '#ffffff'] }),
  nails: tenant({ rows: ['ネイ', 'ル'], bg: '#ffd9e6', ink: '#d02a7a', foot: ['#d02a7a', '3F', '#ffffff'] }),
  travel: tenant({ rows: ['旅', '行'], bg: '#1a9ad0', ink: '#ffffff', head: ['#ffe22e', '格安', '#0a5a90'], foot: ['#ffffff', '5F', '#0a5a90'] }),
  tailor: tenant({ rows: ['洋服', '直し'], bg: '#f0ece0', ink: '#2a3a5a', foot: ['#2a3a5a', '3F', '#ffffff'] }),
  dance: tenant({ rows: ['ダン', 'ス'], bg: '#3a1a7a', ink: '#ff7ac8', foot: ['#ff7ac8', '9F', '#3a1a7a'] }),
} as const satisfies Record<string, SignPainter>;

interface Tall {
  readonly text: string;
  readonly bg: readonly [top: string, bottom: string];
  readonly ink: string;
  readonly rim?: string;
  /** 沿著邊的一圈線。 */
  readonly line: string;
  readonly font?: 'gothic' | 'mincho';
  /** 上頭與下頭的一塊：底色、字、字的顏色。 */
  readonly head?: readonly [bg: string, text: string, ink: string];
  readonly foot?: readonly [bg: string, text: string, ink: string];
}

/** 一整條直的招牌：字從上排到下，光暈到字的外面。 */
export const longSign =
  ({ text, bg, ink, rim, line, font = 'gothic', head, foot }: Tall): SignPainter =>
  (pen, w, h) => {
    const [top, bottom] = [head === undefined ? w * 0.18 : w * 1.12, foot === undefined ? h - w * 0.18 : h - w * 1.12];
    const paint = pen.createLinearGradient(0, 0, 0, h);
    paint.addColorStop(0, bg[0]);
    paint.addColorStop(1, bg[1]);
    pen.fillStyle = paint;
    pen.fillRect(0, 0, w, h);
    pen.save();
    [pen.shadowColor, pen.shadowBlur] = [rim ?? ink, w * 0.1];
    write(pen, text, [w * 0.12, top, w * 0.76, bottom - top], { color: ink, vertical: true, font, outline: rim ?? ink, outlineWidth: rim === undefined ? 0.03 : 0.16 });
    pen.restore();
    for (const [box, y] of [[head, 0], [foot, h - w]] as const) {
      if (box !== undefined) {
        fillBox(pen, box[0], w * 0.09, y + w * 0.09, w * 0.82, w * 0.82);
        spread(pen, box[1], [w * 0.16, y + w * 0.2, w * 0.68, w * 0.6], { color: box[2] });
      }
    }
    [pen.strokeStyle, pen.lineWidth] = [line, w * 0.028];
    pen.strokeRect(w * 0.045, w * 0.045, w * 0.91, h - w * 0.09);
    tubes(pen, w, h);
  };

// ── 牌子的身體 ───────────────────────────────────────────────────────────

const [IRON, STEEL] = [0x24282c, 0x6c7174];

/** 又高又窄的牌面在大圖上躺著放，不然一條就佔掉一整排：畫的時候轉 90 度，貼的時候再轉回來。 */
const lying = (paint: SignPainter): SignPainter => (pen, w, h) => {
  pen.translate(w, 0);
  pen.rotate(Math.PI / 2);
  paint(pen, h, w);
};
/** 同一張牌面貼在幾個地方（位置、朝哪邊）。 */
export function signFaces(
  [width, height]: SignFace['size'],
  places: readonly (readonly [at: Point, facingDeg: number])[],
  paint: SignPainter,
  look: Pick<SignFace, 'glow' | 'px'>,
): SignFace[] {
  if (height < 4 * width) {
    return places.map(([at, facing]) => ({ size: [width, height], shape: flat([width, height], at, facing), paint, ...look }));
  }
  const drawn = lying(paint);
  // 分成 8 段：招牌中間的燈旁邊才有頂點（測試用頂點找燈具在哪裡）。
  return places.map(([[x, y, z], facing]) => ({
    size: [height, width],
    shape: new PlaneGeometry(height, width, 8).rotateZ(Math.PI / 2).rotateY(degToRad(180 - facing)).translate(x, y, z),
    paint: drawn,
    ...look,
  }));
}

/** 立出牆外的燈箱：與牆垂直，左右兩面都亮。(x, y) 是底邊的中間，從牆往外 out 開始、寬 width。 */
export interface FinBox {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly out: number;
  readonly thick: number;
  readonly paint: SignPainter;
  readonly glow: number;
  readonly px: number;
  readonly frame?: number;
}

export function finBox({ parts, faces, low }: Build, { x, y, width, height, out, thick, paint, glow, px, frame = IRON }: FinBox): void {
  const [half, rim] = [thick / 2, 0.12];
  parts.trim.push(only(block(x - half, x + half, y, y + height, out, out + width, frame), 'left', 'right', 'front', 'down', ...(low ? [] : (['back', 'up'] as const))));
  const at = (side: number): Point => [x + side * (half + 0.025), y + height / 2, out + width / 2];
  faces.push(...signFaces([width - 2 * rim, height - 2 * rim], [[at(1), 90], [at(-1), 270]], paint, { glow, px }));
}

/** 牆上的托架：底板、上下兩支角鋼，與接到牌子裡的電線管。 */
function bracket({ parts, low }: Build, x: number, y: number, out: number): void {
  parts.trim.push(only(block(x - 0.12, x + 0.12, y, y + 0.24, 0, out, STEEL), 'left', 'right', 'up', 'down'));
  if (!low) {
    parts.trim.push(only(block(x - 0.32, x + 0.32, y - 0.26, y + 0.5, 0, 0.07, STEEL), 'front', 'left', 'right', 'up', 'down'));
  }
}

/** 變壓器的鐵盒與往下的電線管：每一座大招牌旁邊都有。 */
export function transformer({ parts, low }: Build, x: number, y: number, down: number): void {
  parts.metal.push(only(block(x - 0.5, x + 0.5, y, y + 1.3, 0, 0.55, 0x868a86), 'front', 'left', 'right', 'up', 'down'));
  if (!low) {
    parts.matte.push(only(block(x - 0.36, x + 0.36, y + 0.3, y + 1.05, 0.55, 0.57, 0x73776f), 'front'));
    parts.metal.push(pipe([[x - 0.2, y, 0.16], [x - 0.2, y - down, 0.16]], 0.06, 0x8f938e, 5, 'open'));
  }
}

/** 袖看板的一格：畫、佔幾格高、多亮。 */
export interface StackBox {
  readonly paint: SignPainter;
  readonly units?: number;
  readonly glow?: number;
}
/** 一格的高度，含格與格之間的縫。 */
export const STACK_UNIT = 4.55;
interface StackLook {
  readonly frame?: number;
  /** 箱子的寬；整座凸出牆面 width + 0.7。 */
  readonly width?: number;
  readonly px?: number;
}

/** 袖看板：釘在牆上的鐵架，一格一格由下往上疊。回傳頂端的高度。 */
export function signStack(build: Build, x: number, y: number, boxes: readonly StackBox[], { frame = IRON, width = 3.4, px = 40 }: StackLook = {}): number {
  const { parts, low } = build;
  const [out, thick] = [0.62, 0.72];
  const top = boxes.reduce((at, { paint, units = 1, glow = 1.5 }) => {
    finBox(build, { x, y: at, width, height: units * STACK_UNIT - 0.25, out, thick, paint, glow, px, frame });
    return at + units * STACK_UNIT;
  }, y);
  parts.trim.push(only(block(x - 0.14, x + 0.14, y - 0.5, top + 0.4, 0.34, out, STEEL), 'front', 'left', 'right', 'up', 'down'));
  // 箱子之間露出來的那一段外框，與頂上的雨蓋。
  parts.trim.push(
    only(block(x - 0.08, x + 0.08, y, top, out + width - 0.5, out + width - 0.34, STEEL), 'left', 'right'),
    only(block(x - thick / 2 - 0.06, x + thick / 2 + 0.06, top - 0.2, top - 0.08, out - 0.05, out + width + 0.06, STEEL), 'left', 'right', 'front', 'up', 'down'),
  );
  for (let at = y + 0.4; at < top; at += low ? 14 : 9.1) {
    bracket(build, x, at, out);
  }
  transformer(build, x + 0.95, y - 1.2, 4);
  return top;
}

/** 一整條直的招牌：箱子、三處托架、變壓器。 */
export function tallSign(build: Build, box: FinBox): void {
  finBox(build, box);
  const { x, y, height, out } = box;
  for (const share of [0.05, 0.35, 0.65, 0.95]) {
    bracket(build, x, y + height * share, out);
  }
  transformer(build, x + 0.95, y - 0.6, 3);
}

interface WallLook {
  readonly glow: number;
  readonly px: number;
  readonly frame?: number;
  /** 底下照人行道的一排燈有幾支。 */
  readonly lamps?: number;
}

/** 貼在牆上的橫燈箱：從牆面 z 往外 out。 */
export function wallSign(
  build: Build,
  [x0, x1, y0, y1]: Opening,
  [z, out]: readonly [number, number],
  paint: SignPainter,
  { glow, px, frame = IRON, lamps = 0 }: WallLook,
): void {
  const { parts, faces, options } = build;
  const [front, rim] = [z + out, Math.min(0.16, (y1 - y0) * 0.05)];
  parts.trim.push(only(block(x0, x1, y0, y1, z, front, frame), 'front', 'left', 'right', 'up', 'down'));
  faces.push(...signFaces([x1 - x0 - 2 * rim, y1 - y0 - 2 * rim], [[[(x0 + x1) / 2, (y0 + y1) / 2, front + 0.025], 180]], paint, { glow, px }));
  for (let lamp = 0; lamp < lamps; lamp += 1) {
    const middle = x0 + ((x1 - x0) * (lamp + 0.5)) / lamps;
    const tube = only(block(middle - 1.5, middle + 1.5, y0 - 0.1, y0 - 0.01, front - 0.5, front - 0.2, 0xffffff), 'down', 'front', 'left', 'right');
    parts.inside.push(glowing(tube, options.lampsLit ? [2.6, 2.6, 2.4] : [0.6, 0.6, 0.58]));
  }
}

// ── 霓虹管 ───────────────────────────────────────────────────────────────

/** 管子的亮度：大於 1 的在高畫質會暈開。 */
export const NEON = {
  red: [8.5, 0.7, 0.3],
  pink: [8, 1, 3.4],
  cyan: [0.4, 4.6, 6.6],
  violet: [3.6, 1.1, 8.5],
  gold: [7.4, 4.4, 0.9],
  white: [5, 4.6, 3.6],
} as const satisfies Record<string, Rgb>;

/** 低畫質沒有泛光：調暗才看得出顏色。沒通電是灰白的玻璃。 */
export const tubeLight = (color: keyof typeof NEON, lampsLit: boolean, detail: VehicleDetail): Rgb =>
  lampsLit ? dim(NEON[color], detail === 'low' ? 0.4 : 1) : [0.6, 0.58, 0.55];

/** 彎好的玻璃管，與固定它的小腳；closed 頭尾相接。 */
export function neonTube({ parts, options, low }: Build, points: readonly Point[], color: keyof typeof NEON, radius = 0.06, closed = false): void {
  parts.inside.push(glowing(pipe(points, radius * (low ? 1.5 : 1), 0xffffff, low ? 3 : 5, closed ? 'joined' : 'open'), tubeLight(color, options.lampsLit, options.detail)));
}

/** 沿著直的長招牌的邊彎一圈管子，兩面都有。 */
export function neonBorder(build: Build, { x, y, width, height, out, thick }: FinBox, color: keyof typeof NEON, inset = 0.3): void {
  for (const side of [-1, 1]) {
    const at = x + side * (thick / 2 + 0.16);
    const [near, far, low, high] = [out + inset, out + width - inset, y + inset, y + height - inset];
    neonTube(build, [[at, low, near], [at, low, far], [at, high, far], [at, high, near]], color, 0.12, true);
  }
}
/** 筆畫：字寬 1、高 1.5，原點在底邊的中間；小腳固定在 z = 0 的板子上。 */
const STROKES: Readonly<Record<'B' | 'A' | 'R', readonly (readonly (readonly [number, number])[])[]>> = {
  B: [[[-0.45, 0], [-0.45, 1.5], [0.18, 1.5], [0.4, 1.34], [0.4, 0.98], [0.18, 0.82], [-0.38, 0.82]], [[0.18, 0.74], [0.48, 0.56], [0.48, 0.2], [0.2, 0], [-0.36, 0]]],
  A: [[[-0.5, 0], [0, 1.5], [0.5, 0]], [[-0.3, 0.52], [0.3, 0.52]]],
  R: [[[-0.45, 0], [-0.45, 1.5], [0.2, 1.5], [0.44, 1.32], [0.44, 0.94], [0.2, 0.76], [-0.38, 0.76]], [[0.06, 0.7], [0.5, 0]]],
};
const barFace: SignPainter = (pen, w, h) => {
  fillBox(pen, '#120d14', 0, 0, w, h);
  write(pen, 'BAR', [w * 0.2, h * 0.36, w * 0.6, h * 0.6], { color: '#ffb0a0', outline: '#ff3a2a', vertical: true });
};
/** 酒吧的霓虹：立出牆外的黑鐵板，兩面都是彎出來的管子——雞尾酒杯與 BAR。(x, y) 是底邊的中間。 */
export function neonBar(build: Build, x: number, y: number): void {
  const box: FinBox = { x, y, width: 2.5, height: 7.4, out: 0.6, thick: 0.4, paint: barFace, glow: 1.2, px: 24, frame: 0x15161a };
  if (build.low) {
    tallSign(build, box);
    return;
  }
  build.parts.trim.push(only(block(x - 0.2, x + 0.2, y, y + box.height, box.out, box.out + box.width, 0x15161a), 'left', 'right', 'front', 'back', 'up', 'down'));
  bracket(build, x, y + 0.7, box.out);
  bracket(build, x, y + 6.4, box.out);
  for (const side of [-1, 1]) {
    placed(build, side > 0 ? 90 : 270, [x + side * 0.2, y, box.out + box.width / 2], (plate) => {
      const line = (points: readonly (readonly [number, number])[], color: keyof typeof NEON, dx = 0, dy = 0): void => {
        neonTube(plate, points.map(([px, py]): Point => [dx + px, dy + py, 0.14]), color, 0.05);
      };
      (['R', 'A', 'B'] as const).forEach((letter, index) => {
        STROKES[letter].forEach((stroke) => {
          line(stroke, 'red', 0, 0.3 + index * 1.66);
        });
      });
      line([[-0.85, 7], [0.85, 7], [0, 6.05], [-0.85, 7]], 'cyan');
      line([[0, 6.05], [0, 5.42]], 'cyan');
      line([[-0.45, 5.4], [0.45, 5.4]], 'cyan');
      line(Array.from({ length: 9 }, (_, step) => [0.26 + 0.15 * Math.cos((step * Math.PI) / 4), 6.72 + 0.15 * Math.sin((step * Math.PI) / 4)] as const), 'gold');
    });
  }
  transformer(build, x + 0.9, y + 0.4, 1.6);
}

/** 一條直的或橫的 LED 燈條：裝在外牆的線腳上。 */
export function ledLine({ parts, options }: Build, [x0, x1, y0, y1]: Opening, z: number, light: Rgb): void {
  parts.inside.push(glowing(only(block(x0, x1, y0, y1, z, z + 0.12, 0xffffff), 'front', 'left', 'right', 'up', 'down'), dim(light, options.lampsLit ? 1 : 0.2)));
  parts.trim.push(panel(x0 - 0.1, x1 + 0.1, y0 - 0.1, y1 + 0.1, z - 0.02, 0x2a2d31));
}

/** 大看板上緣的一排投光燈：伸出來的支架、燈頭，往回照著牌面。 */
export function spotlights({ parts, options, low }: Build, [x0, x1]: readonly [number, number], y: number, z: number, count: number): void {
  for (let lamp = 0; lamp < count; lamp += 1) {
    const x = x0 + ((x1 - x0) * (lamp + 0.5)) / count;
    parts.trim.push(
      only(bar([x, y - 0.2, z], [x, y + 1, z + 2.5], 0.14, IRON), 'left', 'right', ...(low ? [] : (['up', 'down'] as const))),
      only(block(x - 0.45, x + 0.45, y + 0.86, y + 1.3, z + 2.3, z + 3, IRON), 'front', 'left', 'right', 'up'),
    );
    const lens = only(block(x - 0.38, x + 0.38, y + 0.8, y + 0.86, z + 2.36, z + 2.94, 0xffffff), 'down', 'front');
    parts.inside.push(glowing(lens, options.lampsLit ? [6, 5.7, 5] : [0.6, 0.6, 0.58]));
  }
}
/** 投光燈照在牌面上的一格一格：正下方亮，兩盞之間與下半塊暗。 */
export function washed(pen: Pen, w: number, h: number, count: number): void {
  pen.save();
  // 只壓暗、不加白：顏色才不會褪掉。
  pen.globalCompositeOperation = 'multiply';
  const fall = pen.createLinearGradient(0, 0, 0, h);
  fall.addColorStop(0, '#ffffff');
  fall.addColorStop(1, '#8d8794');
  pen.fillStyle = fall;
  pen.fillRect(0, 0, w, h);
  for (let gap = 0; gap <= count; gap += 1) {
    const x = (gap / count) * w;
    const dark = pen.createRadialGradient(x, 0, 0, x, 0, h * 0.42);
    dark.addColorStop(0, 'rgba(70,62,84,.75)');
    dark.addColorStop(1, 'rgba(70,62,84,0)');
    pen.fillStyle = dark;
    pen.fillRect(0, 0, w, h);
  }
  pen.restore();
}

/** 斜撐：屋頂招牌背後的鋼架。 */
export function truss({ parts, low }: Build, [x0, x1]: readonly [number, number], [y0, y1]: readonly [number, number], z: number, count: number): void {
  const legs = low ? 2 : count;
  for (let leg = 0; leg < legs; leg += 1) {
    const x = x0 + ((x1 - x0) * leg) / (legs - 1);
    parts.trim.push(
      only(block(x - 0.18, x + 0.18, y0, y1, z - 0.36, z, shade(STEEL, 0.9)), 'left', 'right', 'back', 'front'),
      only(bar([x, y0, z - 6], [x, y1 - 1.5, z - 0.3], 0.26, shade(STEEL, 0.8)), 'left', 'right', 'up', 'down'),
    );
  }
}
