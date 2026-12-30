// 4-5 餐廳街人行道上的東西：店門口的小圓桌與椅子、橄欖樹與盆栽、畫著粉筆畫的立牌、書店的推車、唱片行的木箱。
// 都靠在離牆三英尺以內，外面留著走路的地方；路燈、樹、長椅與計時器是基地的。
// 單位是英尺；朝 +Z 做，牆面在 z = 0、y = 0 是人行道的頂面。
import { Vector3, type BufferGeometry } from 'three';
import { createAlleyParts, turned } from './alleyKit';
import type { House } from './diningKit';
import { chunk } from './diningRoomKit';
import { grassTuft } from './diningPlants';
import { bistroChair, bistroTable, candle, plate, TABLE_FT, wineGlass } from './diningSeats';
import { pick } from './interiorKit';
import { agave, flowerBush, stroke } from './mainSouthKit';
import { cutout, oval, type Shop } from './nightNorthKit';
import { post, rail, sheet, spread } from './nightSouthKit';
import { block, only, polygons, shade } from './partShapes';
import type { Spot } from './plazaStores';
import { addParts, pottedShrub } from './storefrontKit';
import { pipe } from './tubes';

const CHALK = 0xddd6c4;

// ── 桌椅 ─────────────────────────────────────────────────────────────────

interface Seat {
  readonly x: number;
  readonly chairs: Spot;
  readonly top: number;
  /** 桌上擺的：晚餐、紅酒、咖啡。 */
  readonly set: 'dinner' | 'wine' | 'coffee';
  /** 桌布的顏色；checks 是格子布的第二種顏色。 */
  readonly cloth?: number;
  readonly checks?: number;
}

/** 圓桌的桌布：垂下半英尺多，下緣一褶一褶。 */
function tableCloth({ parts, low }: Shop, x: number, z: number, radius: number, color: number, checks: number | undefined): void {
  const drape = turned([[radius + 0.07, -0.66], [radius + 0.03, -0.05], [radius - 0.03, 0.015], [0.01, 0.015]], x, TABLE_FT, z, color, low ? 9 : 32);
  const positions = drape.getAttribute('position');
  for (let index = 0; index < (low ? 0 : positions.count); index += 1) {
    const down = Math.max(0, TABLE_FT - positions.getY(index)) / 0.66;
    const [dx, dz] = [positions.getX(index) - x, positions.getZ(index) - z];
    const fold = 1 + 0.075 * down * Math.sin(Math.atan2(dz, dx) * 8);
    positions.setX(index, x + dx * fold);
    positions.setZ(index, z + dz * fold);
  }
  parts.matte.push(drape);
  if (checks !== undefined && !low) {
    const faces = spread(-0.9, 0.7, 8).flatMap((dx, column) => spread(-0.9, 0.7, 8).flatMap((dz, row) => ((column + row) % 2 === 0 && Math.hypot(dx + 0.1, dz + 0.1) < radius - 0.14 ? [[[0, 0.2], [0.2, 0.2], [0.2, 0], [0, 0]].map(([u = 0, v = 0]) => new Vector3(x + dx + u, TABLE_FT + 0.03, z + dz + v))] : [])));
    parts.matte.push(polygons(faces, checks));
  }
}

/** 一張小圓桌、兩張面對面的折疊椅；有一張總是被拉開、轉了一點。 */
function seating(shop: Shop, { x, chairs, top, set, cloth, checks }: Seat): void {
  const { parts, low, options, rng } = shop;
  const { detail } = options;
  const z = 1.6 + 0.12 * (rng() - 0.5);
  const y = TABLE_FT + (cloth === undefined ? 0 : 0.02);
  bistroTable(parts, [x, z], 0, 0.98, top, detail);
  if (cloth !== undefined) {
    tableCloth(shop, x, z, 0.98, cloth, checks);
  }
  for (const [index, side] of [-1, 1].entries()) {
    bistroChair(parts, [x + side * (1.6 + 0.28 * rng()), z + 0.16 * (rng() - 0.5)], 0, (-side * Math.PI) / 2 + 0.5 * (rng() - 0.5), chairs[index] ?? chairs[0], detail);
  }
  candle(parts, x + 0.12, y, z - 0.34, options);
  if (low) {
    return;
  }
  for (const side of [-1, 1]) {
    if (set === 'coffee') {
      parts.enamel.push(turned([[0.02, 0], [0.24, 0.02], [0.22, 0.035], [0.02, 0.025]], x + side * 0.5, y, z + 0.1, 0xd9d4c7, 14), turned([[0.09, 0.03], [0.14, 0.2], [0.12, 0.2], [0.02, 0.17]], x + side * 0.5, y, z + 0.1, 0xd9d4c7, 12), turned([[0.115, 0.17], [0.01, 0.172]], x + side * 0.5, y, z + 0.1, 0x3a2216, 10));
    } else {
      wineGlass(parts, x + side * 0.36, y, z + 0.38, side > 0 || set === 'wine');
    }
    if (set === 'dinner') {
      plate(parts, x + side * 0.55, y, z, 0, side > 0 ? 0xb85a34 : undefined);
    }
  }
}

// ── 盆栽 ─────────────────────────────────────────────────────────────────

/** 陶缸裡的橄欖樹：微微扭著的樹幹、灰綠的樹冠。 */
function oliveTree({ parts, low, options: { detail }, rng }: Shop, x: number, z: number): void {
  const sides = low ? 8 : 20;
  parts.matte.push(turned([[0.5, 0], [0.6, 0.2], [0.82, 1.1], [0.8, 1.5], [0.92, 1.56], [0.92, 1.76], [0.78, 1.78], [0.74, 1.6]], x, 0, z, 0x9a6244, sides), turned([[0.75, 1.62], [0.01, 1.66]], x, 0, z, 0x3a2c20, sides));
  parts.matte.push(pipe([[x, 1.6, z], [x + 0.12, 2.5, z + 0.05], [x - 0.04, 3.4, z - 0.02], [x + 0.06, 4.2, z]], 0.1, 0x75654f, low ? 4 : 7, 'open'), ...[[0.42, 4.7, 0.2], [-0.45, 4.8, -0.1]].map(([dx = 0, y = 0, dz = 0]) => pipe([[x, 3.5, z], [x + dx * 0.6, 4.1, z + dz], [x + dx, y, z + dz]], 0.05, 0x75654f, 4, 'open')));
  for (const [dx, y, dz, radius] of low ? [[0, 5.1, 0, 1.25]] as const : [[-0.5, 4.8, 0.05, 0.8], [0.52, 4.95, 0.2, 0.78], [0.02, 5.6, -0.1, 0.86], [0.15, 4.7, -0.3, 0.7], [-0.1, 5.1, 0.45, 0.6]] as const) {
    flowerBush(parts, { at: [x + dx, y, z + dz], radii: [radius, radius * 0.86, radius * 0.9], leaf: shade(0x66794f, 0.86 + 0.24 * rng()), petals: [], heads: 0, size: 0.1, cards: 90 }, detail, rng);
  }
}

/** 一口上釉的缸，裡面一叢高高的草。 */
function grassPot({ parts, low, options: { detail }, rng }: Shop, x: number, z: number, glaze: number, grass: number): void {
  parts.enamel.push(turned([[0.42, 0], [0.72, 0.5], [0.8, 1], [0.66, 1.5], [0.72, 1.58], [0.66, 1.62], [0.58, 1.5]], x, 0, z, glaze, low ? 8 : 20));
  parts.matte.push(turned([[0.6, 1.42], [0.01, 1.46]], x, 0, z, 0x33271d, low ? 8 : 14));
  for (const [dx, dz] of low ? [[0, 0]] as const : [[0, 0], [0.18, 0.1], [-0.16, 0.05]] as const) {
    grassTuft(parts, [x + dx, 1.42, z + dz], 2.6, 0.95, grass, detail, rng);
  }
}

// ── 立牌與賣的東西 ───────────────────────────────────────────────────────

type Doodle = 'cup' | 'cone' | 'taco' | 'loaf';

const line = (points: readonly Spot[], wide: number, color: number): BufferGeometry =>
  polygons(points.slice(0, -1).map((from, index) => stroke(from, points[index + 1] ?? from, wide, 0.034)), color);
/** 一條微微抖的橫線，遠看像一行字。 */
const scribble = (y: number, half: number, color: number): BufferGeometry =>
  line(spread(-half, half, 12).map((x, index): Spot => [x, y + (index % 2 === 0 ? 0.028 : -0.028)]), 0.022, color);

/** 粉筆畫：畫板中間大約 1.2 英尺見方。 */
function doodle(kind: Doodle): BufferGeometry[] {
  const at = 0.03;
  if (kind === 'cup') {
    return [cutout([[-0.42, 1.98], [0.32, 1.98], [0.22, 1.42], [-0.32, 1.42]], at, 0xd8cfba), cutout([[-0.36, 1.9], [0.26, 1.9], [0.24, 1.8], [-0.34, 1.8]], 0.034, 0x7a4c30), line(oval(0.36, 1.74, 0.2, 0.17, 100, -100, 8), 0.05, CHALK), line([[-0.52, 1.34], [0.44, 1.34]], 0.05, CHALK), ...[-0.22, -0.02, 0.18].map((x) => line(spread(0, 1, 6).map((t): Spot => [x + 0.05 * Math.sin(t * 6.3), 2.08 + 0.34 * t]), 0.03, CHALK))];
  }
  if (kind === 'cone') {
    return [cutout([[0, 1.15], [0.27, 1.82], [-0.27, 1.82]], at, 0xc8965a), line([[-0.2, 1.7], [0.1, 1.42]], 0.02, 0x8a5c30), line([[0.2, 1.7], [-0.1, 1.42]], 0.02, 0x8a5c30), ...([[-0.17, 1.94, 0xd88a98], [0.17, 1.94, 0xa8c08a], [0, 2.2, 0xe0d2a8]] as const).map(([x, y, color], index) => cutout(oval(x, y, 0.25, 0.24, 0, 360, 14).slice(0, -1), 0.034 + index * 0.004, color))];
  }
  if (kind === 'taco') {
    return [cutout([...oval(0, 1.5, 0.52, 0.56, 0, 180, 14)], at, 0xd8a848), ...spread(0.28, 2.86, 7).map((angle, index) => cutout(oval(0.5 * Math.cos(angle), 1.5 + 0.54 * Math.sin(angle), 0.11, 0.11, 0, 360, 8).slice(0, -1), 0.026 + index * 0.0004, index % 2 === 0 ? 0x7f9f4a : 0xc0452e)), line([[-0.56, 1.48], [0.56, 1.48]], 0.04, CHALK)];
  }
  return [cutout(oval(0, 1.74, 0.56, 0.3, 0, 360, 18).slice(0, -1), at, 0xc08a48), ...[-0.28, 0, 0.28].map((x) => line([[x - 0.08, 1.9], [x + 0.08, 1.6]], 0.05, 0xe4cfa0)), line([[-0.6, 1.3], [0.6, 1.3]], 0.03, CHALK)];
}

/** A 字形的立牌：兩片背靠背的黑板，臉朝著人行道的兩頭。 */
function sandwichBoard({ parts, low }: Shop, x: number, z: number, askew: number, kind: Doodle, wood: number): void {
  const [half, high, lean] = [0.88, 2.95, 0.19];
  for (const facing of [Math.PI / 2, -Math.PI / 2]) {
    const face = createAlleyParts();
    face.trim.push(...[-half, half - 0.13].map((left) => post(left, left + 0.13, 0, high, -0.05, 0.05, wood)), rail(-half, half, high - 0.13, high, -0.05, 0.055, shade(wood, 1.1)), rail(-half, half, 0.42, 0.55, -0.05, 0.055, shade(wood, 0.9)));
    face.matte.push(sheet(-half + 0.1, half - 0.1, 0.5, high - 0.1, 0.02, 0x20262a), ...doodle(kind), ...(low ? [] : [scribble(2.66, 0.5, 0xd8b45a), scribble(1.1, 0.46, CHALK), scribble(0.94, 0.38, CHALK), scribble(0.78, 0.42, CHALK)]));
    addParts(parts, face, (piece) => piece.rotateX(-lean).translate(0, 0, high * Math.sin(lean)).rotateY(facing + askew).translate(x, 0, z));
  }
}

/** 書店推出來的二手書車：兩層往上仰的書，一本一本高矮厚薄不同。 */
function bookCart({ parts, low, rng }: Shop, x: number, z: number): void {
  const [half, wood] = [1.9, 0x4a5a50];
  parts.trim.push(...[-half, half - 0.12].map((left) => only(block(x + left, x + left + 0.12, 0.42, 3.3, z - 0.62, z + 0.62, wood), 'front', 'back', 'left', 'right', 'up')));
  for (const [y, front] of [[0.9, 0.6], [2.1, 0.5]] as const) {
    parts.trim.push(only(block(x - half, x + half, y - 0.1, y, z - 0.55, z + front, shade(wood, 1.15)), 'front', 'up', 'down', 'back'), rail(x - half, x + half, y, y + 0.16, z + front - 0.06, z + front, shade(wood, 1.15)));
    const books: BufferGeometry[] = [];
    for (let left = x - half + 0.16; left < x + half - 0.3; ) {
      const wide = (low ? 0.34 : 0.1) + 0.09 * rng();
      const color = shade(pick(rng, [0x8a3a2c, 0x35506a, 0x4a6a4a, 0xc8a85a, 0xd8cdb4, 0x5a3a4a, 0x2f2f33, 0xb8683a], 0x8a3a2c), 0.8 + 0.4 * rng());
      books.push(only(block(left, left + wide, y + 0.02, y + 0.68 + 0.26 * rng(), z - 0.5 + 0.1 * rng(), z + front - 0.1, color), 'front', 'up', 'left', 'right'));
      left += wide + 0.012;
    }
    parts.matte.push(...books);
  }
  for (const dx of [-half + 0.3, half - 0.3]) {
    for (const dz of low ? [0.4] : [-0.4, 0.4]) {
      parts.matte.push(turned([[0.02, -0.06], [0.21, -0.06], [0.21, 0.06], [0.02, 0.06]], 0, 0, 0, 0x2a2a2a, low ? 7 : 14).rotateX(Math.PI / 2).translate(x + dx, 0.21, z + dz));
    }
  }
}

/** 唱片行門口的矮桌：三個木箱，唱片一張一張斜插著。 */
function recordCrates({ parts, low, rng }: Shop, x: number, z: number): void {
  parts.wood.push(only(block(x - 2.4, x + 2.4, 1.9, 2.02, z - 0.8, z + 0.8, 0x8f6a44), 'front', 'left', 'right', 'up', 'down'), ...[-2.2, 2.06].flatMap((dx) => [-0.7, 0.56].map((dz) => only(block(x + dx, x + dx + 0.14, 0, 1.9, z + dz, z + dz + 0.14, 0x6f5236), 'front', 'left', 'right', 'back'))));
  for (const at of [-1.58, 0, 1.58]) {
    parts.trim.push(chunk(x + at - 0.7, x + at + 0.7, 2.02, 2.72, z - 0.7, z - 0.62, 0xa8804f), chunk(x + at - 0.7, x + at + 0.7, 2.02, 2.72, z + 0.62, z + 0.7, 0xa8804f), ...[-0.7, 0.62].map((dx) => chunk(x + at + dx, x + at + dx + 0.08, 2.02, 2.72, z - 0.62, z + 0.62, 0x9a7446)));
    const count = low ? 4 : 13;
    parts.enamel.push(polygons(Array.from({ length: count }, (_, index) => {
      const back = z - 0.55 + (1.1 * index) / count;
      const [top, tilt] = [3.02 + 0.05 * rng(), 0.14 + 0.05 * rng()];
      return [new Vector3(x + at - 0.52, 2.06, back + tilt), new Vector3(x + at + 0.52, 2.06, back + tilt), new Vector3(x + at + 0.52, top, back - 0.02), new Vector3(x + at - 0.52, top, back - 0.02)];
    }), Array.from({ length: count }, () => shade(pick(rng, [0xc8483a, 0x2f5a7a, 0xe0b04a, 0x3f7a5a, 0xd8cdb4, 0x7a3a5a, 0x2a2a30, 0xd87a3a], 0xc8483a), 0.8 + 0.3 * rng()))));
  }
}

const walk = (build: House['build']): House => ({ build, blocks: [], lights: [], solids: [] });

/** 南排：本地的 x = −世界的 x。 */
export const southWalk = walk((shop) => {
  const { parts, rng, options: { detail } } = shop;
  for (const x of [-47.6, -38.8, -21.2, -12.4]) {
    seating(shop, { x, chairs: [0x3d4a35, 0x3d4a35], top: 0xd8d0bf, set: x === -21.2 ? 'wine' : 'dinner', cloth: 0xddd5c3 });
  }
  for (const x of [-43.2, -16.8]) {
    oliveTree(shop, x, 1.15);
  }
  bookCart(shop, 8.8, 1.35);
  sandwichBoard(shop, 24.6, 1.7, 0.12, 'cone', 0x3f7f86);
  seating(shop, { x: 28.8, chairs: [0xc88a92, 0xd8cdb4], top: 0xd8d0bf, set: 'coffee' });
  sandwichBoard(shop, -63.4, 1.75, -0.1, 'taco', 0x8a5a34);
  seating(shop, { x: -55.6, chairs: [0xd8783a, 0x3f8f8a], top: 0x3f8f8a, set: 'dinner' });
  for (const [x, size] of [[-73.4, 0.95], [-58.6, 0.85]] as const) {
    parts.matte.push(turned([[0.44, 0], [0.62, 1.05], [0.68, 1.08], [0.68, 1.24], [0.58, 1.24], [0.56, 1.08]], x, 0, 0.85, x === -58.6 ? 0x3f8f8a : 0xb8622e, detail === 'low' ? 8 : 18), turned([[0.57, 1.1], [0.01, 1.13]], x, 0, 0.85, 0x3a2c20, 10));
    agave(parts, [x, 1.1, 0.85], size, 0x8fa084, detail, rng);
  }
  for (const x of [-127.3, -120.7]) {
    pottedShrub(parts, x, 0.95, 0.72, 0x44525a, 0x4f6f3a, detail, Math.round(x));
  }
  seating(shop, { x: -115.8, chairs: [0x8fa6ae, 0x8fa6ae], top: 0xd8d0bf, set: 'coffee' });
  sandwichBoard(shop, -128.9, 1.7, 0.08, 'loaf', 0x3a3a38);
  for (const x of [88.4, 97.6]) {
    grassPot(shop, x, 0.95, x < 90 ? 0x2f5a5a : 0x35606a, 0x7f9450);
  }
  pottedShrub(parts, 62.4, 0.9, 0.62, 0x5a4a40, 0x5a7440, detail, 62);
});

/** 北排：本地的 x = 世界的 x。 */
export const northWalk = walk((shop) => {
  const { parts, options: { detail } } = shop;
  for (const [index, x] of [6.4, 20.4, 26.6].entries()) {
    seating(shop, { x, chairs: [0x5b7f8a, index === 1 ? 0xd9d1bd : 0x5b7f8a], top: 0xd8d2c6, set: index === 2 ? 'wine' : 'coffee' });
  }
  sandwichBoard(shop, 11.2, 1.75, -0.1, 'cup', 0x38464c);
  for (const x of [-76, -69.2]) {
    seating(shop, { x, chairs: [0x31403a, 0x31403a], top: 0xd8ccb2, set: 'dinner', cloth: 0xddd2bb, checks: 0xa83a2c });
  }
  recordCrates(shop, 73.4, 1.2);
  for (const x of [37, 65]) {
    grassPot(shop, x, 0.95, 0x2a2826, 0x6f8a4a);
  }
  for (const [x, leaf] of [[-10.1, 0x46683a], [-5.1, 0x46683a], [-37.7, 0x64803f], [-114.7, 0x5a7440], [-89.4, 0x5a7440]] as const) {
    pottedShrub(parts, x, 0.85, x === -5.1 ? 0.46 : 0.62, x < -80 ? 0x8f8b82 : 0x35322e, leaf, detail, Math.round(-x));
  }
});
