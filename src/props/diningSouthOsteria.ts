// 4-5 餐廳街南排：義大利餐館（OSTERIA TREMOLINA），整條街最亮的一家，戶外座位就在它門前。
// 杏色的灰泥牆、五間落地門各一頂橄欖綠的雨棚、樓上弧頂的長窗配百葉窗板與花台，最上面一圈筒瓦的簷。
// 單位是英尺；朝 +Z 做（擺上街的時候整排轉 180 度，本地的 +x 是西邊）。
import { Vector3, type BufferGeometry } from 'three';
import type { Rng } from '../core/rng';
import { turned } from './alleyKit';
import { glowPanel } from './alleyWindows';
import { dim } from './cinemaKit';
import { archCasing, awning, blade, cornice, fascia, flat, LAMP_OUT, LAMP_UP, massOf, powerOf, type House } from './diningKit';
import { beams, bottleWall, chair, chunk, clothTable, counter, hanging, pendantRow, picture, POT, wineRack } from './diningRoomKit';
import { glowing } from './interiorKit';
import { flowerBush } from './mainSouthKit';
import { archHead, type Shop } from './nightNorthKit';
import { along, chamber, emptyRoom, furnish, panelDoor, post, quad, rail, sash, sheet, slab, spread, wallLantern } from './nightSouthKit';
import { bar, block, only, polygons, shade } from './partShapes';
import type { Spot } from './plazaStores';
import { facade, footing, ring, roof } from './publicStreetKit';
import { hoseBib, panel, type Opening } from './storefrontKit';

const [X0, X1, TOP] = [-52, -8, 30];
const STUCCO = 0xd8a878;
const OLIVE = 0x3d4a35;
const CREAM = 0xe6dac0;
const STONE = 0xb9a488;
const IRON = 0x22211f;
/** 五間的中心；中間那一間是門，它的兩旁折門打開、面街的矮花台後面就是座位。 */
const BAYS = [-47.6, -38.8, -30, -21.2, -12.4] as const;
const [HALF, HEAD] = [3.3, 9.7];
const PIERS = [[X0, -50.9], [-44.3, -42.1], [-35.5, -33.3], [-26.7, -24.5], [-17.9, -15.7], [-9.1, X1]] as const;
/** 樓上的長窗。 */
const UP = { half: 1.6, foot: 15.9, spring: 21.8, crown: 22.9 } as const;
const EAVE = { low: 26.6, high: 29.4, out: 2.2, back: -3.3 } as const;
const mass = massOf(X0, X1, TOP);

// ── 店裡 ─────────────────────────────────────────────────────────────────

const ROOM = { back: -17, ceiling: 11.8 } as const;
const PENDANTS = [-47.6, -42.4, -37.2, -25.6, -20.6, -15.6, -11.2] as const;

/** 開放式廚房：磚砌的窗口、銅的排煙罩、掛著的鍋子，裡面最亮。 */
function kitchen(room: ReturnType<typeof emptyRoom>): void {
  const { solid, lights, power, low, rng } = room;
  const [x0, x1, z] = [-38, -24, ROOM.back];
  lights.push(glowPanel(x0, x1, 3.5, 7.7, z + 0.06, dim([1.9, 1.25, 0.6], power), dim([1.5, 0.92, 0.42], power)));
  // 白磁磚的牆縫、不鏽鋼的層架與一疊一疊的盤子。
  for (const y of low ? [] : [4.4, 5.3, 6.2, 7.1]) {
    lights.push(glowing(polygons([quad(x0, x1, y, y + 0.03, z + 0.07)], 0), dim([1.1, 0.72, 0.34], power)));
  }
  solid.push(slab(x0, x1, 6.35, 6.45, z + 0.1, z + 0.9, 0x9a9488));
  for (const x of spread(x0 + 0.8, x1 - 0.8, low ? 4 : 13)) {
    solid.push(chunk(x - 0.34, x + 0.34, 6.45, 6.62 + 0.4 * rng(), z + 0.2, z + 0.8, 0xe8e0d0));
  }
  counter(room, [x0 - 0.4, x1 + 0.4], [z + 1.4, z + 2.4], 3.6, 0x6d5444, 0xd8d0c0);
  solid.push(polygons([[new Vector3(x0 - 0.6, 7.7, z + 2.6), new Vector3(x1 + 0.6, 7.7, z + 2.6), new Vector3(x1 - 1.6, 9.7, z + 0.6), new Vector3(x0 + 1.6, 9.7, z + 0.6)]], 0xb4693c), slab(x0 - 0.6, x1 + 0.6, 7.45, 7.75, z, z + 2.65, 0xd08a52));
  hanging(room, spread(x0 + 1, x1 - 1, low ? 4 : 11), 7.4, z + 2.3, POT, [0xb06a3e, 0x55504a, 0xc27a48]);
}

function interior({ parts, options }: Shop): void {
  const room = emptyRoom(options, 0x057e);
  const { solid, low } = room;
  const { back, ceiling } = ROOM;
  chamber(room, [X0 + 0.6, X1 - 0.6, 0, ceiling], [back, -0.75], 0x7c6654, 0xcfae86, 0xd2c4aa);
  beams(room, [X0 + 0.6, X1 - 0.6], [back, -0.9], ceiling, 4.4, 0x4a3a2e);
  kitchen(room);
  // 左邊是酒架，右邊是吧台與後面透光的酒櫃。
  wineRack(room, [-50.8, -39.4], [0.4, 8.6], back + 0.5, 0x6b4526);
  bottleWall(room, [-22.6, -9.4], [4.2, 5.7, 7.2], back + 0.6, 0x6b4526, [1.3, 0.62, 0.16]);
  counter(room, [-22.4, -9.6], [back + 2.6, back + 3.9], 3.5, 0x584638, 0xcdbb9a);
  for (const x of [-47.6, -42.4, -37.2, -20.6, -14.6]) {
    clothTable(room, x, -4.1, 0xe4dccb, 0x4c3222);
  }
  for (const x of low ? [] : [-45, -39.6, -33.4, -26, -18.4]) {
    clothTable(room, x, -9.2, 0xded5c2, 0x4c3222);
  }
  // 側牆上的畫：從西邊開過來看得到的是東邊那一面。
  for (const [index, z] of [-5.4, -10.6].entries()) {
    const art = emptyRoom(options, 40 + index);
    picture(art, 0, 6, 0, [2.6, 3.2], 0x3a2a1c, [0x9a5a34, 0x4f6a5a, 0xd8b070]);
    solid.push(...art.solid.map((piece) => piece.rotateY(Math.PI / 2).translate(X0 + 0.62, 0, z)));
  }
  chair(room, [-12.4, -9], 2.6, 0x4c3222);
  pendantRow(room, PENDANTS, 7.4, -4.2, 0.42, ceiling, 0x8a5a2c, [3.6, 2, 0.72]);
  furnish(parts, room, [
    ...PENDANTS.map((x) => ({ at: [x, 7.1, -4.2] as const, light: [1.75, 1.04, 0.46] as const, reach: 4 })),
    { at: [-31, 6, back + 3], light: [2.5, 1.62, 0.78], reach: 5.6 },
    { at: [-16, 7.6, back + 3.4], light: [1.5, 0.86, 0.36], reach: 5 },
    { at: [-45, 7.6, back + 3.4], light: [1.3, 0.76, 0.32], reach: 5 },
  ]);
}

// ── 店面 ─────────────────────────────────────────────────────────────────

/** 一扇落地的折門，從 from 到 to，兩面都看得到。 */
function leaf({ parts }: Shop, from: Spot, to: Spot): void {
  along(parts, from, to, (side, length) => {
    const bars = [block(0, 0.16, 0.05, 8.3, -0.07, 0.07, OLIVE), block(length - 0.16, length, 0.05, 8.3, -0.07, 0.07, OLIVE), block(0.16, length - 0.16, 0.05, 1, -0.06, 0.06, OLIVE), block(0.16, length - 0.16, 8.1, 8.3, -0.06, 0.06, OLIVE), block(0.16, length - 0.16, 4.6, 4.72, -0.05, 0.05, OLIVE)];
    side.trim.push(...bars.map((piece) => only(piece, 'front', 'back', 'left', 'right')));
    side.glass.push(panel(0.16, length - 0.16, 1, 8.1, 0, 0xffffff), panel(0.16, length - 0.16, 1, 8.1, 0, 0xffffff).rotateY(Math.PI).translate(length, 0, 0));
  });
}

function doors(shop: Shop): void {
  const { parts, low, rng, options: { detail } } = shop;
  const z = -0.5;
  for (const [bay, x] of BAYS.entries()) {
    const [a, b] = [x - HALF, x + HALF];
    // 上面的一排氣窗每一間都有。
    parts.trim.push(rail(a, b, 8.3, 8.55, z - 0.15, z + 0.15, OLIVE));
    sash(parts, z, spread(a + 0.08, b - 0.08, 4), [8.55, HEAD - 0.08], OLIVE, 0.14, 0.22, low);
    parts.stone.push(only(block(a, b, 0, 0.1, -1.2, 0, 0x9d8a72), 'up', 'front'));
    if (bay === 2) {
      panelDoor(parts, [x - 1.65, x], 8.3, z, OLIVE, x - 0.3);
      panelDoor(parts, [x, x + 1.65], 8.3, z, OLIVE, x + 0.3);
      for (const [from, to] of [[a, x - 1.65], [x + 1.65, b]] as const) {
        parts.trim.push(rail(from, to, 0.1, 2.2, z - 0.1, z + 0.08, OLIVE), slab(from + 0.3, to - 0.3, 0.6, 1.8, z + 0.08, z + 0.13, shade(OLIVE, 1.25)));
        sash(parts, z, [from + 0.08, to - 0.08], [2.2, 8.3], OLIVE, 0.16, 0.24, low);
      }
    } else if (low || bay % 2 === 0) {
      // 關著的四扇折門。
      parts.trim.push(rail(a, b, 0.1, 1, z - 0.1, z + 0.06, OLIVE), ...spread(a, b, 4).slice(0, -1).map((left) => slab(left + 0.28, left + HALF / 2 - 0.28, 0.3, 0.82, z + 0.06, z + 0.1, shade(OLIVE, 1.25))));
      sash(parts, z, spread(a + 0.08, b - 0.08, 4), [1, 4.66, 8.3], OLIVE, 0.17, 0.26, low);
    } else {
      // 打開的折門收在兩旁；中間一個矮花台，種迷迭香。
      for (const side of [-1, 1]) {
        const hinge = side < 0 ? a : b;
        const [near, far]: [Spot, Spot] = [[hinge - side * 0.12, -0.45], [hinge - side * 0.34, -2]];
        const next: [Spot, Spot] = [[hinge - side * 0.46, -2], [hinge - side * 0.62, -0.5]];
        leaf(shop, ...(side < 0 ? [far, near] as const : [near, far] as const));
        leaf(shop, ...(side < 0 ? [far, next[1]] as const : next));
      }
      parts.trim.push(only(block(a + 0.9, b - 0.9, 0.1, 1.75, -1.35, -0.55, 0x5d4632), 'front', 'left', 'right', 'back'), rail(a + 0.85, b - 0.85, 1.7, 1.82, -1.4, -0.5, 0x74583e), rail(a + 0.9, b - 0.9, 0.85, 0.92, -0.55, -0.53, 0x2c2118));
      for (const at of spread(a + 1.5, b - 1.5, 4)) {
        flowerBush(parts, { at: [at, 2.05, -0.95], radii: [0.62, 0.5, 0.42], leaf: 0x6f8a5c, petals: [0x9a8fc8], heads: 8, size: 0.045, cards: 60 }, detail, rng);
      }
    }
  }
}

/** 亮著的菜單箱。 */
function menuBox({ parts, low }: Shop, x: number, power: number): void {
  const [a, b, y0, y1] = [x - 0.62, x + 0.62, 4, 5.9];
  parts.trim.push(only(block(a, b, y0, y1, 0, 0.3, OLIVE), 'left', 'right', 'up', 'down'), ...[[a, a + 0.1], [b - 0.1, b]].map(([from = 0, to = 0]) => post(from, to, y0, y1, 0.2, 0.32, OLIVE)), rail(a, b, y1 - 0.14, y1, 0.2, 0.34, OLIVE), rail(a, b, y0, y0 + 0.12, 0.2, 0.32, OLIVE));
  const paper = glowPanel(a + 0.1, b - 0.1, y0 + 0.12, y1 - 0.14, 0.1, dim([1.05, 0.82, 0.5], power), dim([1.8, 1.4, 0.86], power));
  const lines = low ? [] : spread(y0 + 0.3, y1 - 0.4, 12).map((y, index) => quad(x - 0.38 + 0.1 * (index % 3), x + 0.38 - 0.08 * ((index * 2) % 3), y, y + 0.035, 0.115));
  parts.inside.push(paper, ...(lines.length > 0 ? [glowing(polygons(lines, 0), dim([0.22, 0.15, 0.09], power))] : []));
}

function street(shop: Shop): void {
  const { parts, low, options } = shop;
  const holes = BAYS.map((x): Opening => [x - HALF, x + HALF, 0, HEAD]);
  parts.stucco.push(facade({ ...shop, low: false }, [X0, X1, 0, 14.8], STUCCO, holes, 0.6));
  for (const [x0, x1] of PIERS) {
    parts.stone.push(...footing(shop, [x0, x1, 2.1], -0.5, 0.09, STONE));
  }
  doors(shop);
  interior(shop);
  for (const x of BAYS) {
    awning(shop, { x0: x - 3.6, x1: x + 3.6, wall: [11.75, 0.06], edge: [9.95, 3.4], valance: 0.72, stripe: 1.4, colors: [0x566b46, 0x4b5f3d], scalloped: false });
    parts.matte.push(polygons([quad(x - 3.6, x + 3.6, 9.3, 9.37, 3.45)], CREAM));
  }
  for (const [x0, x1] of PIERS.slice(1, -1)) {
    wallLantern(parts, (x0 + x1) / 2, 7.2, 0.02, options);
  }
  menuBox(shop, -34.4, powerOf(shop));
  fascia(shop, { text: 'OSTERIA TREMOLINA', box: [-43.4, -16.6, 12.35, 14.2], board: OLIVE, ink: 0xf2e6c8, height: 1.12, tracking: 0.34, lamps: low ? [-34.4, -25.6] : [-42.2, -34.4, -25.6, -17.8] });
  hoseBib(parts, -8.6, 0.09);
  // 掛在西端的牌子：交叉的刀叉。
  blade(shop, -8.55, 11.4, 1.95, spread(0, Math.PI * 2, low ? 10 : 24).slice(0, -1).map((angle): Spot => [1.15 * Math.cos(angle), 1.15 * Math.sin(angle)]), [OLIVE, CREAM], () => {
    const tool = (tilt: number, shape: readonly BufferGeometry[]): BufferGeometry[] => shape.map((piece) => piece.rotateZ(tilt));
    const stem = (): BufferGeometry => sheet(-0.05, 0.05, -0.85, 0.3, 0.03, 0xe8dcc0);
    return [...tool(0.6, [stem(), ...[-0.13, 0, 0.13].map((x) => sheet(x - 0.028, x + 0.028, 0.36, 0.82, 0.03, 0xe8dcc0)), sheet(-0.16, 0.16, 0.26, 0.38, 0.03, 0xe8dcc0)]), ...tool(-0.6, [stem().translate(0, 0, 0.012), polygons([[new Vector3(-0.05, 0.28, 0.044), new Vector3(0.14, 0.34, 0.044), new Vector3(0.12, 0.7, 0.044), new Vector3(-0.05, 0.86, 0.044)]], 0xe8dcc0)])];
  });
}

// ── 樓上 ─────────────────────────────────────────────────────────────────

/** 一片百葉窗板：外框與一條一條斜的葉片；開著貼在牆上。 */
function shutter({ parts, low }: Shop, [x0, x1]: Spot, [y0, y1]: Spot): void {
  parts.trim.push(slab(x0, x1, y0, y1, 0, 0.1, shade(OLIVE, 0.9)));
  const middle = (y0 + y1) / 2;
  const faces: Vector3[][] = [];
  for (const [from, to] of low ? [] : [[y0 + 0.2, middle - 0.1], [middle + 0.1, y1 - 0.2]] as const) {
    const blades = 9;
    for (let index = 0; index < blades; index += 1) {
      const [a, b] = [from + ((to - from) * index) / blades, from + ((to - from) * (index + 0.8)) / blades];
      faces.push([new Vector3(x0 + 0.16, a, 0.2), new Vector3(x1 - 0.16, a, 0.2), new Vector3(x1 - 0.16, b, 0.13), new Vector3(x0 + 0.16, b, 0.13)]);
    }
  }
  if (!low) {
    parts.trim.push(polygons(faces, shade(OLIVE, 1.3)), ...[[x0, x0 + 0.16], [x1 - 0.16, x1]].map(([a = 0, b = 0]) => post(a, b, y0, y1, 0.1, 0.18, OLIVE)), ...[[y0, y0 + 0.2], [middle - 0.1, middle + 0.1], [y1 - 0.2, y1]].map(([c = 0, d = 0]) => rail(x0 + 0.16, x1 - 0.16, c, d, 0.1, 0.18, OLIVE)));
  }
}

/** 窗前的鐵欄杆花台：石板、直桿、外面掛著天竺葵。 */
function balconet({ parts, low, rng, options: { detail } }: Shop, x: number): void {
  const [half, y, out, high] = [2.15, UP.foot - 0.35, 1.05, 2.7];
  parts.stone.push(only(block(x - half, x + half, y - 0.3, y, 0, out, STONE), 'front', 'left', 'right', 'up', 'down'), ...[-1.5, 1.5].map((dx) => only(block(x + dx - 0.2, x + dx + 0.2, y - 0.95, y - 0.3, 0, out * 0.7, shade(STONE, 0.92)), 'front', 'left', 'right', 'down')));
  const edge = out - 0.09;
  const upright = (px: number, z: number): BufferGeometry => only(block(px - 0.03, px + 0.03, y, y + high, z - 0.03, z + 0.03, IRON), 'front', 'left', 'right', 'back');
  parts.trim.push(
    ...[y + 0.14, y + high].flatMap((at) => [block(x - half + 0.05, x + half - 0.05, at - 0.05, at + 0.05, edge - 0.05, edge + 0.05, IRON), ...[-1, 1].map((side) => block(x + side * (half - 0.09) - 0.05, x + side * (half - 0.09) + 0.05, at - 0.05, at + 0.05, 0, edge, IRON))]),
    ...spread(x - half + 0.09, x + half - 0.09, low ? 5 : 12).map((px) => upright(px, edge)),
    ...(low ? [] : [-1, 1].flatMap((side) => [0.35, 0.68].map((z) => upright(x + side * (half - 0.09), z)))),
  );
  for (const dx of [-1.25, 0, 1.25]) {
    flowerBush(parts, { at: [x + dx + 0.2 * (rng() - 0.5), y + 0.62, edge - 0.32], radii: [0.72, 0.56, 0.4], leaf: 0x5f8046, petals: [0xc2352f, 0xd9544a, 0xb02a3a], heads: 18, size: 0.085, cards: 54 }, detail, rng);
  }
}

/** 筒瓦的簷：一直排一直排半圓的瓦鋪下來，底下是木板與椽頭。 */
function clayEave({ parts, low }: Shop, rng: Rng): void {
  const { low: y0, high: y1, out, back } = EAVE;
  const [rows, sides] = low ? [1, 2] : [3, 4];
  const at = (x: number, t: number, lift: number): Vector3 => new Vector3(x, y0 + 0.16 + (y1 - y0 - 0.16) * t + lift, out + (back - out) * t);
  const xs = spread(X0, X1, low ? 26 : 52);
  const [faces, colors]: [Vector3[][], number[]] = [[[at(X0, 0, 0), at(X1, 0, 0), at(X1, 1, 0), at(X0, 1, 0)]], [0x6b3f2e]];
  for (const [column, left] of xs.slice(0, -1).entries()) {
    const right = xs[column + 1] ?? left;
    const rib = spread(Math.PI, 0, sides).map((angle): Spot => [(left + right) / 2 + Math.cos(angle) * (right - left) * 0.43, Math.sin(angle) * 0.3]);
    for (let row = 0; row < rows; row += 1) {
      const color = shade([0xb9714f, 0xc48562, 0xa9634a, 0xcf9a74][Math.floor(rng() * 4)] ?? 0xb9714f, 0.9 + 0.18 * rng());
      for (const [side, [ax, ay]] of rib.slice(0, -1).entries()) {
        const [bx, by] = rib[side + 1] ?? [ax, ay];
        faces.push([at(ax, row / rows, ay + 0.08), at(bx, row / rows, by + 0.08), at(bx, (row + 1) / rows, by), at(ax, (row + 1) / rows, ay)]);
        colors.push(color);
      }
    }
    faces.push([...rib].reverse().map(([x, lift]) => at(x, 0, lift + 0.08)));
    colors.push(0x3a241c);
  }
  const wood = 0x6a4a32;
  parts.matte.push(polygons(faces, colors));
  parts.trim.push(rail(X0, X1, y0 - 0.02, y0 + 0.18, out - 0.16, out + 0.02, wood), only(block(X0, X1, y0, y0 + 0.05, 0, out - 0.1, 0x8a6a4a), 'down'), ...spread(X0 + 0.5, X1 - 0.5, low ? 12 : 25).map((x) => only(block(x - 0.17, x + 0.17, y0 - 0.5, y0, 0, out - 0.5, wood), 'front', 'left', 'right', 'down')));
}

function upstairs(shop: Shop): void {
  const { parts, low, rng, options: { detail } } = shop;
  const { half, foot, spring, crown } = UP;
  parts.stucco.push(
    facade(shop, [X0, X1, 14.8, EAVE.low], STUCCO, BAYS.map((x): Opening => [x - half, x + half, foot, crown]), 0.42),
    // 瓦簷下面、兩側露在鄰居屋頂上面的牆。
    only(block(X0, X1, 0, EAVE.low, EAVE.back - 0.1, 0, STUCCO), 'left', 'right'),
    polygons(([[X0, true], [X1, false]] as const).map(([x, left]) => {
      const gable = [new Vector3(x, EAVE.low, EAVE.back - 0.1), new Vector3(x, EAVE.low, 0), new Vector3(x, EAVE.high - 0.1, EAVE.back - 0.1)];
      return left ? gable : gable.reverse();
    }), STUCCO),
  );
  parts.stone.push(cornice([X0, X1], [[0, 14.72], [0.13, 14.78], [0.3, 15.02], [0.3, 15.16], [0, 15.22]], STONE));
  const lives = ['lamp', 'blind', 'lamp', 'dark', 'lamp'] as const;
  for (const [bay, x] of BAYS.entries()) {
    const span: Spot = [x - half, x + half];
    flat(shop, { hole: [...span, foot, crown], life: lives[bay] ?? 'dark', frame: CREAM, columns: 2, tint: bay === 4 ? [1, 0.92, 0.8] : [1, 1, 1], ...(bay % 2 === 0 ? { curtain: 0xe2d2b0 } : {}) });
    if (!low) {
      parts.stucco.push(archHead(...span, spring, crown, 0, 0.42, STUCCO, 13));
      parts.trim.push(archCasing([span[0] + 0.1, span[1] - 0.1], [spring - 0.02, crown - 0.05], 0.2, -0.3, CREAM, 13));
    }
    parts.stone.push(ring(shop, span, [spring, crown], 0.34, 0.12, [STONE, shade(STONE, 1.05)], [13, 5]), slab(x - 0.28, x + 0.28, crown - 0.1, crown + 0.62, 0.02, 0.24, shade(STONE, 1.06)));
    for (const side of [-1, 1]) {
      const [a, b] = [x + side * (half + 0.42), x + side * (half + 1.9)];
      shutter(shop, [Math.min(a, b), Math.max(a, b)], [foot, spring + 0.3]);
    }
    if (bay % 2 === 1 || bay === 2) {
      balconet(shop, x);
    } else {
      // 兩端的窗台上一個長花箱。
      parts.stone.push(slab(x - half - 0.3, x + half + 0.3, foot - 0.32, foot, -0.42, 0.24, STONE));
      parts.matte.push(slab(x - half + 0.1, x + half - 0.1, foot, foot + 0.55, -0.1, 0.62, 0x9a5638));
      for (const dx of [-0.95, 0, 0.95]) {
        flowerBush(parts, { at: [x + dx, foot + 0.78, 0.26], radii: [0.62, 0.46, 0.4], leaf: 0x6a8a4a, petals: [0xe8dcc8, 0xd88aa0], heads: 14, size: 0.075, cards: 46 }, detail, rng);
      }
    }
  }
}

function build(shop: Shop): void {
  const { parts } = shop;
  street(shop);
  upstairs(shop);
  clayEave(shop, shop.rng);
  roof(shop, parts.stucco, { x0: X0, x1: X1, back: mass.back, front: EAVE.back, base: 0, top: TOP, deck: 27, color: shade(STUCCO, 0.94), cap: { height: 0.3, out: 0.04, color: 0x8f7a64 }, sides: ['left', 'right', 'back'], tone: 0xa39a8a, units: [[-38, -24, 7], [-20, -40, 6]], vents: [[-46, -40, 0.45], [-30, -46, 0.6], [-12, -20, 0.4]] });
  // 廚房的排煙管從後面冒出屋頂。
  parts.metal.push(turned([[0.8, 0], [0.8, 3.4], [1.25, 3.5], [1.25, 3.7], [0.2, 4.3]], -30, 27, -15, 0xa8a9a4, shop.low ? 6 : 12));
  if (!shop.low) {
    parts.trim.push(only(bar([-30, 29.6, -15], [-28.2, 27, -13.2], 0.06, 0x8a8b86), 'left', 'right', 'up', 'down'));
  }
}

export const osteria: House = {
  build,
  blocks: [mass],
  solids: [mass],
  lights: [
    ...BAYS.map((x) => ({ at: [x, 4.9, 0.45] as const, facing: 180, size: [6.2, 7.6] as const, color: 0xffa550, strength: 1.7 })),
    ...PIERS.slice(1, -1).map(([a, b]) => ({ at: [(a + b) / 2, 7.7, 0.85] as const, facing: 180, size: [0.5, 1] as const, color: 0xffb45e, strength: 0.45 })),
    { at: [-30, 14.2 + LAMP_UP - 0.1, LAMP_OUT], facing: 'down', size: [25, 0.8], color: 0xffc27c, strength: 0.9 },
    { at: [-30, 14.2 + LAMP_UP - 0.1, LAMP_OUT - 0.2], facing: 0, size: [25, 0.8], color: 0xffc27c, strength: 0.9 },
  ],
};
