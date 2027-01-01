// 5-5 溫泉街的店裡共用的：地板、牆、腰板、天花板的樑與吊燈，還有碗、盒子、酒瓶這些擺在檯面上的東西。
// 單位是英尺；朝 +Z 做，街在 +Z。店裡的東西由店裡的燈照亮（nightSouthKit.ts 的 Room、furnish）。
import { LatheGeometry, Vector2, type BufferGeometry } from 'three';
import { createRng } from '../core/rng';
import { person, type Lamp } from './cinemaLobby';
import { beams, chunk } from './diningRoomKit';
import { figure, type Person } from './hinodeMartPeople';
import type { Rgb } from './interiorKit';
import { fillBox, flat, write, type SignPainter } from './japanSigns';
import { tinted } from './lotProps';
import { chamber, emptyRoom, furnish, pendant, sheet, type Room } from './nightSouthKit';
import { shade } from './partShapes';
import type { Spot } from './plazaStores';
import { innerFrame, innerSides } from './showaHouseKit';
import { lathe, type ShowaShop } from './showaKit';

export interface RoomPlan {
  readonly span: Spot;
  /** 後牆、前緣（玻璃後面）。 */
  readonly deep: Spot;
  readonly high: number;
  readonly floor: number;
  readonly walls: number;
  readonly wood: number;
  /** 腰板的頂。 */
  readonly dado: number;
  /** 吊燈在哪裡、掛多高。 */
  readonly lamps: readonly Spot[];
  readonly hang: number;
  readonly shell: number;
  readonly light?: Rgb;
  readonly reach?: number;
  readonly seed: number;
}

/** 一間亮著燈的店：四面牆與地板天花板、柱子與腰板、樑、吊燈；fill 把東西擺進去。more 是吊燈以外的光（冷藏櫃的燈管）。 */
export function shopRoom(
  { parts, options }: ShowaShop,
  { span, deep: [back, front], high, floor, walls, wood, dado, lamps, hang, shell, light = [1.3, 0.97, 0.6], reach = 4.6, seed }: RoomPlan,
  fill: (room: Room) => void,
  more: readonly Lamp[] = [],
): void {
  const room = emptyRoom(options, seed);
  chamber(room, [...span, 0.1, high], [back, front], floor, walls, shade(wood, 0.8));
  innerFrame(room, span, back, dado, high, wood);
  innerSides(room, span, [back, front], dado, high, wood, 'right');
  beams(room, span, [back, front], high, 3.4, wood);
  fill(room);
  // low 隔一盞畫一盞；光照算每一盞的。
  for (const [x, z] of lamps.filter((_, index) => !room.low || index % 2 === 0)) {
    pendant(room, x, hang, z, 0.55, high, shell, [3.1, 2.15, 1.05]);
  }
  furnish(parts, room, [...lamps.map(([x, z]): Lamp => ({ at: [x, hang - 0.25, z + 0.3], light, reach })), ...more]);
}

/** 店裡站著的一個人；near 是走到門口就看得清楚的。low 換成面數少一半的。 */
export function standing({ solid, low }: Room, x: number, z: number, turn: number, look: Person, near = false): void {
  if (low) {
    solid.push(...person({ x, z, turn, tall: look.tall, shirt: look.top, pants: look.trousers, hair: look.hair }, 0.1, true));
  } else {
    figure({ solid, detail: near ? 'high' : 'low' }, x, z, turn, look);
  }
}

/** 一碗麵：碗、湯、上面的料；kind 0 天婦羅、1 山菜、2 竹籠裡的冷麵。 */
export function noodles({ solid, low }: Room, x: number, y: number, z: number, kind: number, size = 1): void {
  const put = (piece: BufferGeometry): void => {
    solid.push(piece.scale(size, size, size).translate(x, y, z));
  };
  if (kind === 2) {
    put(chunk(-0.52, 0.52, 0, 0.16, -0.36, 0.36, 0x5e1d18));
    put(chunk(-0.44, 0.44, 0.14, 0.24, -0.29, 0.29, 0xa08a68));
    put(lathe(low, [[0.12, 0], [0.17, 0.2], [0.02, 0.2]], 0.76, 0, 0, 0x2a3f5c, 9));
    return;
  }
  put(lathe(low, [[0.2, 0], [0.24, 0.05], [0.46, 0.36]], 0, 0, 0, kind === 0 ? 0x231c1a : 0x7a2a1e, 12));
  put(lathe(low, [[0.43, 0.32], [0.02, 0.33]], 0, 0, 0, 0x6b451f, 10));
  put(chunk(-0.26, 0.22, 0.33, 0.42, -0.02, 0.14, kind === 0 ? 0xd29a40 : 0x567038));
  put(chunk(-0.04, 0.24, 0.33, 0.38, 0.18, 0.28, 0xc9c2a8));
}

/** 架子上圓的東西（瓶子、罐子、娃娃）：只做朝著街的那半圈，後面看不到。outline 由下往上：[半徑, 高]。 */
export function shelved(low: boolean, outline: readonly Spot[], x: number, y: number, z: number, color: number, sides: number): BufferGeometry {
  const points = low && outline.length > 2 ? outline.filter((_, index) => index % 2 === 0 || index === outline.length - 1) : outline;
  return tinted(new LatheGeometry(points.map(([radius, up]) => new Vector2(radius, up)), low ? 3 : Math.ceil(sides * 0.56), -1.76, 3.52).translate(x, y, z), color);
}

/** 一支瓶子：玻璃、瓶蓋、（酒瓶的）標籤的顏色。 */
export type Bottle = readonly [glass: number, cap: number, label?: number];
const css = (color: number, tone = 1): string => `#${shade(color, tone).toString(16).padStart(6, '0')}`;

/** 畫的一排瓶子，瓶子以外是鏤空的。 */
const bottleRow = (row: readonly Bottle[], slim: number): SignPainter => (pen, width, height) => {
  pen.clearRect(0, 0, width, height);
  for (const [index, [glass, cap, label]] of row.entries()) {
    const [x, half] = [((index + 0.5) / row.length) * width, height * slim];
    pen.beginPath();
    for (const [out, y] of [[-1, 1], [-1, 0.4], [-0.8, 0.29], [-0.4, 0.2], [-0.36, 0.06], [0.36, 0.06], [0.4, 0.2], [0.8, 0.29], [1, 0.4], [1, 1]] as const) {
      pen.lineTo(x + out * half, y * height);
    }
    pen.closePath();
    const round = pen.createLinearGradient(x - half, 0, x + half, 0);
    round.addColorStop(0, css(glass, 0.62));
    round.addColorStop(0.4, css(glass, 1.12));
    round.addColorStop(1, css(glass, 0.55));
    pen.fillStyle = round;
    pen.fill();
    fillBox(pen, css(cap), x - half * 0.44, 0, half * 0.88, height * 0.09);
    if (label !== undefined) {
      fillBox(pen, css(label), x - half * 0.86, height * 0.5, half * 1.72, height * 0.36);
    }
  }
};

/** 架子上的一排酒瓶或牛奶瓶，底在 y、中心在 z；size 是高與半徑。low 是畫的。 */
export function bottles({ faces, low }: ShowaShop, { solid }: Room, [x0, x1]: Spot, y: number, z: number, [tall, radius]: Spot, row: readonly Bottle[]): void {
  if (low) {
    const size = [x1 - x0, tall] as const;
    faces.push({ size, shape: flat(size, [(x0 + x1) / 2, y + tall / 2, z + radius]), paint: bottleRow(row, radius / tall), glow: 0.85, cloth: true, px: 44 });
    return;
  }
  for (const [index, [glass, cap, label]] of row.entries()) {
    const x = x0 + ((index + 0.5) / row.length) * (x1 - x0);
    solid.push(
      shelved(low, [[radius, 0], [radius, 0.6 * tall], [0.4 * radius, 0.78 * tall], [0.36 * radius, 0.94 * tall]], x, y, z, glass, 8),
      shelved(low, [[0.42 * radius, 0.92 * tall], [0.4 * radius, tall], [0.02, tall]], x, y, z, cap, 5),
      ...(label === undefined ? [] : [sheet(x - 0.8 * radius, x + 0.8 * radius, y + 0.12 * tall, y + 0.48 * tall, z + 1.02 * radius, label)]),
    );
  }
}

// ── 禮盒 ─────────────────────────────────────────────────────────────────

/** 溫泉街的土產：名字、包裝紙、腰帶。 */
const GOODS = [
  ['茶まんじゅう', 0xd6c096, 0x8a3a24], ['羊羹', 0x2c3858, 0xc9a24a], ['湯の花', 0x6f97a0, 0xf0ece0], ['かりんとう', 0xb4382a, 0xf0dfb0], ['最中', 0xe2d8c0, 0xa8342a], ['よもぎ餅', 0x63803e, 0xe9e4c8],
  ['栗ようかん', 0x6e3222, 0xe0b04a], ['温泉せんべい', 0xcf9334, 0x3a2a1a], ['甘納豆', 0x5c345e, 0xe3c98a], ['塩ようかん', 0xa9bbb4, 0x33506a],
] as const;
type Goods = (typeof GOODS)[number];

/** 一疊一樣的禮盒的正面：一盒一盒的包裝紙、腰帶、貼著名字的標籤，盒子之間暗的縫。 */
const parcels = ([name, paper, band]: Goods, across: number, layers: number, seed: number): SignPainter => (pen, width, height) => {
  const rng = createRng(seed);
  const [wide, tall] = [width / across, height / layers];
  for (let index = 0; index < across * layers; index += 1) {
    const [x, y, tone] = [(index % across) * wide, Math.floor(index / across) * tall, 0.86 + 0.24 * rng()];
    fillBox(pen, css(paper, tone), x, y, wide, tall);
    fillBox(pen, css(band, tone), x + wide * 0.12, y, wide * 0.13, tall);
    fillBox(pen, '#efe6cf', x + wide * 0.34, y + tall * 0.18, wide * 0.52, tall * 0.6);
    write(pen, name, [x + wide * 0.37, y + tall * 0.22, wide * 0.46, tall * 0.52], { color: '#2a1d16', font: 'mincho' });
    fillBox(pen, 'rgba(255,240,210,0.3)', x, y, wide, tall * 0.07);
    fillBox(pen, 'rgba(20,10,5,0.6)', x, y + tall * 0.93, wide, tall * 0.07);
    fillBox(pen, 'rgba(20,10,5,0.5)', x + wide * 0.975, y, wide * 0.025, tall);
  }
};

/** 一疊禮盒：[x0, x1] 寬、[y, high] 高、[z0, z1] 深；kind 是哪一種。盒子的正面是畫的，最上面一層放得不整齊。 */
export function parcelStack({ faces, low }: ShowaShop, { solid, rng }: Room, [x0, x1]: Spot, [y, high]: Spot, [z0, z1]: Spot, kind: number): void {
  const goods = GOODS[kind % GOODS.length] ?? GOODS[0];
  const [across, layers] = [Math.max(1, Math.round((x1 - x0) / 0.95)), Math.max(1, Math.round((high - y) / 0.27))];
  solid.push(chunk(x0, x1, y, high, z0, z1, goods[1]));
  const size = [x1 - x0, high - y] as const;
  faces.push({
    size, shape: flat(size, [(x0 + x1) / 2, (y + high) / 2, z1 + 0.012]),
    paint: parcels(goods, across, layers, kind * 31 + Math.floor(97 * rng())), glow: 0.8, px: 62,
  });
  if (!low && across > 1) {
    const top = x0 + ((x1 - x0) / across) * Math.floor(rng() * across);
    solid.push(chunk(top + 0.03, top + (x1 - x0) / across - 0.03, high, high + 0.24, z0 + 0.1, z1 - 0.12, shade(goods[1], 1.1)));
  }
}
