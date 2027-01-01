// 5-2 櫻花河街的七間店（riverShops.ts）共用的零件：一間店的零件表、鋁窗、陽台與曬的衣服、店裡的房間、突出的招牌、立牌、桌椅、盆栽。
// 朝 +Z 做：牆面在 z = 0、x 往看的人的右手邊（北）；y = 0 是人行道。別的方向用 turned() 轉過去。單位是英尺。
import { CircleGeometry, CylinderGeometry, PlaneGeometry, type BufferGeometry } from 'three';
import { createRng } from '../core/rng';
import { degToRad } from '../core/units';
import { lightRoom, roomShell, type Rgb, type Room } from './interiorKit';
import { flat, type SignFace, type SignPainter } from './japanSigns';
import { tinted } from './lotProps';
import { flowerBush, type Span } from './mainSouthKit';
import { createBuild, type Build } from './neonKit';
import { finBox } from './neonSigns';
import { bar, block, only, rod, shade, type BoxFace, type Point } from './partShapes';
import { crate, post, rail, slab } from './plazaStores';
import { addParts, bulb, createParts, disc, panel, stain, tube, wall, type BuildingOptions, type Opening, type Parts } from './storefrontKit';

/** storefrontKit 的料，加上有木紋的板子與瓦（那兩個網格在 riverShops.ts 做）。 */
interface RiverParts extends Parts {
  readonly wood: BufferGeometry[];
  readonly tiles: BufferGeometry[];
}
export interface Shop extends Build {
  readonly parts: RiverParts;
}
export const createShop = (options: BuildingOptions): Shop => ({ ...createBuild(options), parts: { ...createParts(), wood: [], tiles: [] } });

export interface Lot {
  readonly x0: number;
  readonly x1: number;
  readonly top: number;
  /** 斜屋頂的簷口；不給 = 平屋頂。 */
  readonly eave?: number;
}
/** 由南往北；寬與高照核准的圖（docs/site-plans/5-2.jpg）。 */
export const LOTS = {
  bakery: { x0: -104, x1: -74, top: 24 },
  florist: { x0: -73.5, x1: -47.5, top: 27, eave: 20 },
  cafe: { x0: -47, x1: -15, top: 22 },
  books: { x0: -14.5, x1: 13.5, top: 30 },
  sweets: { x0: 14, x1: 44, top: 25, eave: 19.1 },
  goods: { x0: 44.5, x1: 78.5, top: 29 },
  western: { x0: 79, x1: 107, top: 23 },
} as const satisfies Record<string, Lot>;
export const BACK = -40;

export const [SILVER, BRONZE, BLACK] = [0xb4b7b4, 0x4f453c, 0x25292b];
/** 店裡的燈泡白天也亮著。 */
export const WARM: Rgb = [2.5, 1.75, 0.9];

/** 朝 +Z 做好的東西轉到朝 facingDeg（90 = 北、180 = 街、270 = 南），原點搬到 [x, y, z]。 */
export function turned(shop: Shop, facingDeg: number, [x, y, z]: Point, make: (side: Shop) => void): void {
  const side = createShop(shop.options);
  make(side);
  const move = (piece: BufferGeometry): BufferGeometry => piece.rotateY(degToRad(180 - facingDeg)).translate(x, y, z);
  addParts(shop.parts, side.parts, move);
  shop.faces.push(...side.faces.map((face) => ({ ...face, shape: move(face.shape) })));
}

// ── 樓上 ─────────────────────────────────────────────────────────────────

export interface Window {
  readonly hole: Opening;
  /** 玻璃後面看到的：窗簾、百葉、暗的房間（riverShopsPanes.ts）。寬的窗給一排，平均分著畫，才不會把一張圖拉寬。 */
  readonly pane: SignPainter | readonly SignPainter[];
  readonly leaves?: number;
}
const PANE: SignFace['size'] = [3.2, 4.2];
/** 每一層都一樣的窗：高度從樓板算起，搬到樓板的高度。 */
export const onFloor = (floor: number, holes: readonly Opening[]): Opening[] => holes.map(([x0, x1, sill, head]) => [x0, x1, floor + sill, floor + head]);

/** 鋁窗：外框凸出牆面一點，窗扇一前一後，底下一道擋水的鋁板。flush = 牆沒有挖洞，整個貼在牆面上（low 都是）。 */
export function aluWindow({ parts, faces, low }: Shop, { hole: [x0, x1, y0, y1], pane, leaves = 2 }: Window, frame: number, flush = low): void {
  const [back, out, wide] = flush ? [0.02, 0.17, 0.17] : [-0.34, 0.1, 0.13];
  const strip = (left: number, right: number, bottom: number, top: number, front: number, ...sides: readonly BoxFace[]): void => {
    parts.trim.push(only(block(left, right, bottom, top, back, front, frame), 'front', ...(low ? [] : sides)));
  };
  strip(x0 - 0.05, x0 + wide, y0, y1, out, 'left', 'right');
  strip(x1 - wide, x1 + 0.05, y0, y1, out, 'left', 'right');
  strip(x0, x1, y1 - wide, y1 + 0.05, out, 'up', 'down');
  strip(x0 - 0.1, x1 + 0.1, y0 - 0.08, y0 + wide, out + 0.16, 'up', 'down', 'left');
  for (let leaf = 1; leaf < leaves; leaf += 1) {
    const x = x0 + ((x1 - x0) * leaf) / leaves;
    strip(x - 0.1, x + 0.1, y0, y1, flush ? 0.15 : -0.04 - 0.08 * (leaf % 2), 'left', 'right');
  }
  parts.glass.push(panel(x0, x1, y0, y1, flush ? 0.11 : -0.18, 0xffffff));
  const panes = typeof pane === 'function' ? [pane] : pane;
  const each = (x1 - x0) / panes.length;
  panes.forEach((paint, index) => {
    faces.push({ size: PANE, shape: flat([each, y1 - y0], [x0 + each * (index + 0.5), (y0 + y1) / 2, flush ? 0.06 : -0.3]), paint, glow: 0.7, px: 28 });
  });
}

/** 一層樓的牆與它的窗；窗台底下有雨水流過的痕跡。 */
export function storey(shop: Shop, skin: 'stucco' | 'brick' | 'stone', area: Opening, color: number, frame: number, windows: readonly Window[]): void {
  const { parts, low } = shop;
  parts[skin].push(wall(area, 0, color, low ? [] : windows.map(({ hole }) => hole), 0.4));
  for (const window of windows) {
    aluWindow(shop, window, frame);
    const [x0, x1, y0] = window.hole;
    if (!low) {
      parts.stains.push(stain((x0 + x1) / 2, x1 - x0, y0 - 0.1, 3, 2.2, 0, Math.round(x0 * 13 + y0 * 7) + 9000));
    }
  }
}

interface Balcony {
  readonly span: Span;
  readonly y: number;
  readonly out: number;
  /** 一根一根的鋁欄杆、一片一片的霧面板、灰泥的矮牆。 */
  readonly fence: 'bars' | 'panels' | 'wall';
  readonly color: number;
  readonly slab: number;
}
const RAIL_FT = 3.5;

/** 陽台：樓板、三面欄杆；底下與前緣看得到水泥。 */
export function balcony({ parts, low }: Shop, { span: [x0, x1], y, out, fence, color, slab: concrete }: Balcony): void {
  const top = y + RAIL_FT;
  parts.stone.push(only(block(x0, x1, y - 0.45, y, 0, out, concrete), 'front', 'left', 'right', 'up', 'down'));
  if (fence === 'wall') {
    parts.stucco.push(
      only(block(x0, x1, y, top, out - 0.3, out, color), 'front', 'back', 'left', 'right'),
      only(block(x0, x0 + 0.3, y, top, 0, out - 0.3, color), 'left', 'right'),
      only(block(x1 - 0.3, x1, y, top, 0, out - 0.3, color), 'left', 'right'),
    );
    parts.trim.push(slab(x0 - 0.05, x1 + 0.05, top, top + 0.13, out - 0.38, out + 0.06, 0x8f928e), slab(x0 - 0.05, x0 + 0.36, top, top + 0.13, 0, out - 0.38, 0x8f928e));
    return;
  }
  const front = out - 0.12;
  // 扶手與下橫桿；兩側從牆接過來。
  for (const [y0, y1, half] of [[top - 0.14, top, 0.09], [y + 0.22, y + 0.32, 0.05]] as const) {
    parts.trim.push(
      only(block(x0, x1, y0, y1, front - half, front + half, color), 'front', 'up', 'down', 'back'),
      only(block(x0, x0 + 2 * half, y0, y1, 0, front, color), 'left', 'right', 'up'),
      only(block(x1 - 2 * half, x1, y0, y1, 0, front, color), 'left', 'right', 'up'),
    );
  }
  if (fence === 'panels') {
    const count = Math.round((x1 - x0) / (low ? 6 : 3.1));
    for (let index = 0; index <= count; index += 1) {
      const x = x0 + ((x1 - x0) * index) / count;
      parts.trim.push(only(block(x - 0.07, x + 0.07, y, top, front - 0.06, front + 0.07, color), 'front', 'left', 'right'));
      if (index < count) {
        const sheet = block(x + 0.1, x + (x1 - x0) / count - 0.1, y + 0.36, top - 0.18, front - 0.02, front + 0.02, shade(0xc3cbc8, 0.95 + 0.05 * (index % 3)));
        parts.enamel.push(only(sheet, 'front', 'back'));
      }
    }
    parts.enamel.push(only(block(x0 + 0.03, x0 + 0.07, y + 0.36, top - 0.18, 0.1, front - 0.1, 0xc3cbc8), 'left', 'right'));
    return;
  }
  const pitch = low ? 1.5 : 0.42;
  for (let x = x0 + pitch; x < x1 - 0.1; x += pitch) {
    parts.trim.push(only(block(x - 0.035, x + 0.035, y + 0.3, top - 0.1, front - 0.035, front + 0.035, color), 'front', 'left'));
  }
  for (let z = pitch; z < front - 0.1; z += pitch) {
    parts.trim.push(only(block(x0 + 0.03, x0 + 0.1, y + 0.3, top - 0.1, z - 0.035, z + 0.035, color), 'left', 'front'));
  }
}

/** 曬衣竿與一整竿的衣服（riverShopsPanes.ts 畫的）。 */
export function washing({ parts, faces, low }: Shop, [x0, x1]: Span, y: number, z: number, paint: SignPainter): void {
  parts.metal.push(only(bar([x0 - 0.5, y, z], [x1 + 0.5, y, z], 0.09, 0x9fb3b8), 'left', 'right', 'up', 'down'));
  faces.push({ size: [7.4, 3.2], shape: flat([x1 - x0, 3.2], [(x0 + x1) / 2, y - 1.6, z]), paint, cloth: true, px: low ? 30 : 44 });
}

/** 曬在欄杆上的棉被：前後垂下來，頂上順著扶手彎過去。top 是扶手的頂、z 是它的中心。 */
export function futon({ faces, low }: Shop, x: number, top: number, z: number, wide: number, paint: SignPainter): void {
  const [drop, over, rows] = [2.5, 0.16, low ? 4 : 8];
  const shape = new PlaneGeometry(wide, 2 * drop, 1, rows);
  const position = shape.getAttribute('position');
  for (let index = 0; index < position.count; index += 1) {
    const along = position.getY(index);
    const side = Math.max(-1, Math.min(1, along / (over * 2)));
    position.setXYZ(index, position.getX(index) + x, top + 0.08 - Math.max(0, Math.abs(along) - over), z - side * (over + 0.05 * Math.abs(along)));
  }
  shape.computeVertexNormals();
  faces.push({ size: [3.6, 5], shape, paint, cloth: true, px: 26 });
}

// ── 店面與店裡 ───────────────────────────────────────────────────────────

/** 店裡的房間與擺在裡面的東西，照店裡的燈光上明暗；lamps 是自己發光的。 */
export function interior({ parts }: Shop, room: Room, light: Rgb, goods: readonly BufferGeometry[], lamps: readonly BufferGeometry[] = []): void {
  parts.inside.push(...lightRoom([...roomShell(room), ...goods], light, room.backZ), ...lamps);
}

/** 玻璃後面用畫的東西（書背、瓶罐、菜單）：白天也自己亮。size 一樣的共用一張。 */
export function picture(
  { faces }: Shop,
  [x0, x1, y0, y1]: Opening,
  z: number,
  paint: SignPainter,
  { glow = 0.75, px = 48, size = [x1 - x0, y1 - y0] as SignFace['size'] }: { readonly glow?: number; readonly px?: number; readonly size?: SignFace['size'] } = {},
): void {
  faces.push({ size, shape: flat([x1 - x0, y1 - y0], [(x0 + x1) / 2, (y0 + y1) / 2, z]), paint, glow, always: true, px });
}

/** 牆上、門上的小牌子。 */
export function plaque({ faces }: Shop, size: SignFace['size'], at: Point, paint: SignPainter, px = 64, facingDeg = 180): void {
  faces.push({ size, shape: flat(size, at, facingDeg), paint, glow: 0.8, px });
}

/** 木頭或鐵的窗框：xs 是直的、ys 是橫的（都含兩端）；玻璃在 z。 */
export function sashes({ parts, low }: Shop, z: number, xs: readonly number[], ys: readonly number[], color: number, wide = 0.18, deep = 0.26): void {
  const [left, right, bottom, top] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  parts.glass.push(panel(left, right, bottom, top, z, 0xffffff));
  for (const x of xs) {
    parts.trim.push(only(block(x - wide / 2, x + wide / 2, bottom, top, z - deep / 2, z + deep / 2, color), 'front', 'left', ...(low ? [] : (['right'] as const))));
  }
  for (const y of ys) {
    parts.trim.push(only(block(left, right, y - wide / 2, y + wide / 2, z - deep / 2 + 0.02, z + deep / 2 - 0.02, color), 'front', ...(low ? [] : (['up', 'down'] as const))));
  }
}

/** 窗台外的鐵花架：一排盆花。 */
export function flowerRail({ parts, options, low }: Shop, [left, right]: Span, y: number, petals: readonly number[]): void {
  const [out, seed] = [0.95, Math.round(left * 9) + 900];
  parts.trim.push(slab(left, right, y - 0.08, y, 0, out, BLACK), rail(left, right, y + 0.92, y + 1, out - 0.06, out, BLACK));
  for (let x = left + 0.05; !low && x < right; x += 0.55) {
    parts.trim.push(post(x - 0.025, x + 0.025, y, y + 0.92, out - 0.05, out, BLACK));
  }
  const side = left + 0.04;
  parts.trim.push(only(bar([side, y + 0.96, 0], [side, y + 0.96, out], 0.07, BLACK), 'left', 'up'), post(side - 0.03, side + 0.03, y, y + 0.96, out - 0.06, out, BLACK));
  const rng = createRng(seed);
  for (let x = left + 0.8; x < right - 0.3; x += low ? 1.6 : 1.1) {
    parts.matte.push(slab(x - 0.42, x + 0.42, y, y + 0.5, 0.25, 0.8, 0xa65f42));
    flowerBush(parts, { at: [x, y + 0.72, 0.55], radii: [0.55, 0.42, 0.42], leaf: 0x56753c, petals, eye: 0xf3dc8a, heads: 9, size: 0.11, cards: 8 }, options.detail, rng);
  }
}

/** 陽台底下照著店招的小燈：鎖在天花板上的底座，黑色的圓筒斜斜朝牆，y 是陽台的底。 */
export function spot({ parts, low }: Shop, x: number, y: number, z: number): void {
  const sides = low ? 5 : 9;
  const aim = (piece: BufferGeometry): BufferGeometry => piece.rotateX(0.75).translate(x, y - 0.1, z);
  parts.trim.push(slab(x - 0.17, x + 0.17, y - 0.09, y, z - 0.17, z + 0.17, BLACK), aim(tube(0.13, 0.18, 0.5, 0, -0.5, 0, BLACK, sides)));
  parts.inside.push(aim(bulb(0.15, 0, -0.48, 0, sides, true)));
}

// ── 突出來的招牌 ─────────────────────────────────────────────────────────

interface Blade {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly paint: SignPainter;
  readonly frame?: number;
  readonly px?: number;
}

/** 與牆垂直的招牌箱：兩支角鋼、頂上的雨蓋。y 是底邊。 */
export function blade(shop: Shop, { x, y, width, height, paint, frame = BLACK, px = 56 }: Blade): void {
  const { parts, low } = shop;
  finBox(shop, { x, y, width, height, out: 0.5, thick: 0.46, paint, glow: 1.1, px, frame });
  for (const at of [y + height * 0.14, y + height * 0.82]) {
    parts.metal.push(only(block(x - 0.08, x + 0.08, at, at + 0.16, 0, 0.5, 0x6d7274), 'left', 'right', 'up', 'down'));
    if (!low) {
      parts.metal.push(slab(x - 0.2, x + 0.2, at - 0.2, at + 0.36, 0, 0.06, 0x6d7274));
    }
  }
  parts.trim.push(slab(x - 0.3, x + 0.3, y + height, y + height + 0.08, 0.44, 0.56 + width, shade(frame, 1.25)));
}

/** 圓的招牌：掛在一支鐵臂底下，兩面都有字。y 是圓心。 */
export function roundBlade({ parts, faces, low }: Shop, x: number, y: number, radius: number, paint: SignPainter, rim: number): void {
  const [sides, half, z] = [low ? 14 : 28, 0.16, 0.7 + radius];
  // 兩端封起來，影子才是一整片，不是一個圈。
  parts.trim.push(tinted(new CylinderGeometry(radius, radius, 2 * half, sides), rim).rotateZ(Math.PI / 2).translate(x, y, z));
  for (const side of [-1, 1]) {
    const shape = new CircleGeometry(radius, sides).rotateY((side * Math.PI) / 2).translate(x + side * (half + 0.02), y, z);
    faces.push({ size: [2 * radius, 2 * radius], shape, paint, glow: 1.1, px: 60 });
  }
  const arm = y + radius + 0.28;
  parts.trim.push(only(bar([x, arm, 0], [x, arm, z + radius * 0.8], 0.12, rim), 'left', 'right', 'up', 'down', 'front'));
  if (!low) {
    parts.trim.push(only(bar([x, arm - 1.1, 0.05], [x, arm, 1.1], 0.09, rim), 'left', 'right', 'up', 'down'), slab(x - 0.16, x + 0.16, arm - 1.35, arm + 0.3, 0, 0.07, rim));
  }
  for (const at of [z - radius * 0.55, z + radius * 0.55]) {
    parts.trim.push(only(block(x - 0.03, x + 0.03, y + radius * 0.8, arm, at - 0.03, at + 0.03, rim), 'left', 'right', 'front'));
  }
}

// ── 人行道上 ─────────────────────────────────────────────────────────────

/** 折疊的立牌：兩片靠在一起，朝 facingDeg 的那一面有字。 */
export function easel(shop: Shop, x: number, z: number, facingDeg: number, [wide, tall]: SignFace['size'], paint: SignPainter, wood: number): void {
  turned(shop, facingDeg, [x, 0, z], ({ parts, faces, low }) => {
    const [lean, foot] = [0.17, 0.17 * tall];
    for (const sign of [1, -1]) {
      const leaf = only(block(-wide / 2, wide / 2, 0.05, tall, -0.05, 0.05, wood), 'front', 'left', 'right', 'up', ...(low ? [] : (['back'] as const)));
      parts.matte.push(leaf.rotateX(-sign * lean).translate(0, 0, sign * foot));
    }
    const [w, h] = [wide - 0.2, tall - 0.5];
    faces.push({ size: [w, h], shape: flat([w, h], [0, 0.35 + h / 2, 0.07]).rotateX(-lean).translate(0, 0, foot), paint, glow: 0.8, px: 72 });
  });
}

/** 椅子：木頭的椅面與椅背、細鐵腳；坐的人朝 facingDeg。 */
function chair(shop: Shop, x: number, z: number, facingDeg: number, seat: number, iron: number): void {
  turned(shop, facingDeg, [x, 0, z], ({ parts, low }) => {
    parts.matte.push(slab(-0.68, 0.68, 1.4, 1.5, -0.62, 0.66, seat), only(block(-0.64, 0.64, 2.15, 2.75, -0.8, -0.72, seat), 'front', 'back', 'left', 'right', 'up'));
    // low 只畫從南邊的馬路看得到的兩面。
    const seen = facingDeg < 180 ? (['left', 'up'] as const) : (['right', 'down'] as const);
    for (const side of [-0.58, 0.58]) {
      const legs = [bar([side, 0, 0.62], [side, 1.4, 0.55], 0.08, iron), bar([side, 0, -0.72], [side, 2.7, -0.72], 0.08, iron)];
      parts.trim.push(...legs.map((leg) => only(leg, ...(low ? seen : (['left', 'right', 'up', 'down'] as const)))));
    }
  });
}

/** 桌面、椅子、鐵腳與花的顏色。 */
type Seats = Readonly<Record<'top' | 'seat' | 'iron' | 'petals', number>>;
/** 露天座：小圓桌、一南一北兩張椅子，桌上一只小花瓶。 */
export function terrace(shop: Shop, x: number, z: number, { top, seat, iron, petals }: Seats): void {
  const { parts, options, low } = shop;
  const sides = low ? 8 : 18;
  parts.matte.push(disc(0.98, x, 2.4, z, top, sides), tube(0.98, 0.96, 0.1, x, 2.3, z, shade(top, 0.8), sides));
  parts.trim.push(tube(0.06, 0.06, 2.3, x, 0.05, z, iron, low ? 4 : 6), tube(0.1, 0.62, 0.1, x, 0, z, iron, low ? 6 : 10));
  chair(shop, x - 1.62, z + 0.05, 90, seat, iron);
  chair(shop, x + 1.66, z - 0.08, 262, seat, iron);
  parts.enamel.push(tube(0.05, 0.1, 0.36, x + 0.15, 2.4, z - 0.1, 0xdfe6e2, low ? 4 : 7));
  const rng = createRng(Math.round(x * 10) + 500);
  const bunch = { leaf: 0x6d7f4a, petals: [petals, shade(petals, 1.1)], heads: 7, size: 0.075, cards: 3 };
  flowerBush(parts, { ...bunch, at: [x + 0.15, 2.9, z - 0.1], radii: [0.2, 0.28, 0.2] }, options.detail, rng);
}

interface Pot {
  readonly radius: number;
  readonly height: number;
  readonly color: number;
  readonly leaf: number;
  /** 葉叢的半徑與高度的一半。 */
  readonly bush: Span;
  readonly petals?: readonly number[];
  readonly eye?: number;
  readonly heads?: number;
  readonly size?: number;
  readonly cards?: number;
}

/** 盆栽：盆子、土、一叢葉子與花。 */
export function pot({ parts, options, low }: Shop, x: number, z: number, { radius, height, color, bush: [wide, tall], ...plant }: Pot): void {
  const sides = low ? 6 : 11;
  parts.matte.push(tube(radius, radius * 0.74, height, x, 0, z, color, sides), disc(radius * 0.97, x, height - 0.06, z, 0x3a2c20, sides));
  if (!low) {
    parts.matte.push(tube(radius * 1.07, radius * 1.05, height * 0.15, x, height * 0.85, z, shade(color, 1.12), sides));
  }
  const rng = createRng(Math.round(x * 17 + z * 5) + 4000);
  flowerBush(parts, { petals: [], heads: 9, size: 0.1, cards: 14, ...plant, at: [x, height + tall * 0.72, z], radii: [wide, tall, wide] }, options.detail, rng);
}

/** 門口常見的那種細幹的常綠樹：幾枝細幹，上面疏疏的幾叢葉子。 */
export function tree(shop: Shop, x: number, z: number, height: number, color: number, leaf: number): void {
  const { parts, options, low } = shop;
  const rng = createRng(Math.round(x * 23) + 7000);
  pot(shop, x, z, { radius: 0.72, height: 1.35, color, leaf: 0x5f7440, bush: [0.6, 0.22], cards: 6 });
  const clumps = [[-0.35, 0.74, 0.1, 0.72], [0.4, 0.8, -0.1, 0.7], [0.02, 1, 0.05, 0.82], [0.1, 0.6, 0.3, 0.6]] as const;
  for (const [dx, up, dz, radius] of low ? clumps.slice(0, 3) : clumps) {
    parts.matte.push(rod([x + dx * 0.2, 1.2, z + dz * 0.3], [x + dx * 0.8, height * up - 0.2, z + dz], 0.055, 0.03, 0x6b5a48, low ? 3 : 5));
    const clump = { leaf: shade(leaf, 0.9 + 0.2 * rng()), petals: [], heads: 0, size: 0, cards: 22 };
    flowerBush(parts, { ...clump, at: [x + dx, height * up, z + dz], radii: [radius, radius * 0.95, radius] }, options.detail, rng);
  }
}

/** 貼著牆往上的管子：排水、瓦斯；每隔一段一個固定環。 */
export function downpipe({ parts, low }: Shop, x: number, [y0, y1]: Span, color: number, z = 0.18): void {
  parts.metal.push(tube(0.13, 0.13, y1 - y0, x, y0, z, color, low ? 4 : 7));
  for (let y = y0 + 1.6; !low && y < y1; y += 4.2) {
    parts.metal.push(post(x - 0.19, x + 0.19, y, y + 0.1, 0, z + 0.16, shade(color, 0.8)));
  }
}

/** 電表與瓦斯表：掛在牆上，底下接著管子。 */
export function meters({ parts, low }: Shop, x: number, y: number, count: number): void {
  for (let index = 0; index < count; index += 1) {
    const at = x + index * 0.95;
    parts.metal.push(crate(at - 0.3, at + 0.3, y, y + 0.95, 0, 0.36, index % 2 === 0 ? 0xb7bab6 : 0xd3d0c4));
    if (!low) {
      parts.enamel.push(rail(at - 0.17, at + 0.17, y + 0.5, y + 0.8, 0.36, 0.42, 0x2b3134));
      parts.metal.push(post(at - 0.05, at + 0.05, 0.2, y, 0, 0.12, 0x9a9d98));
    }
  }
}
