// 5-2「甘味処 みたらし」：兩層的老木造。一樓退進去一截：細格子窗、掛著暖簾的門、烤糰子的外帶窗口，前面一道瓦的披簷；
// 二樓是染黑的雨淋板與紙窗。門口一張鋪紅毛氈的長椅，撐著一把紅紙傘。座標見 riverShopsKit.ts。
import { Vector3, type BufferGeometry } from 'three';
import { createRng } from '../core/rng';
import { grain, timber } from './backyardHouses';
import { item, type Room } from './interiorKit';
import { flat } from './japanSigns';
import { lanternPaint } from './japanKit';
import { wallSign } from './neonSigns';
import { noren, redLantern } from './neonShop';
import { bar, block, only, polygons, shade } from './partShapes';
import { pendant, person } from './plazaInterior';
import { crate, post, rail, slab } from './plazaStores';
import { blade, downpipe, easel, interior, LOTS, picture, plaque, pot, sashes, turned, WARM, type Shop } from './riverShopsKit';
import { crockery, shoji } from './riverShopsPanes';
import { gableRoof, pentRoof, sides } from './riverShopsRoofs';
import { banner, strip, sweetsBlade, sweetsBoard, sweetsMenu, tray } from './riverShopsSigns';
import { panel, tube, wall, type Opening } from './storefrontKit';

const { x0, x1, eave: EAVE } = LOTS.sweets;
const [STAIN, PALE, POST, KAWARA, PLASTER, FELT] = [0x5b4334, 0xb98f5e, 0x6b4a31, 0x8a949b, 0xe0d8c6, 0xb3261e];
/** 退進去的門面在哪裡、天花板、披簷靠牆的高度。 */
const [RECESS, SOFFIT, SKIRT] = [-2.7, 9.2, 11.4];

/** 雨淋板：一片壓一片，下緣翹出來；每一片的木紋與深淺都不同。 */
function lapBoards({ parts, low }: Shop, [left, right, bottom, top]: Opening): void {
  const rng = createRng(Math.round(left * 7 + bottom * 13));
  const rows = Math.round((top - bottom) / (low ? 1.6 : 0.78));
  const tall = (top - bottom) / rows;
  const at = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);
  for (let row = 0; row < rows; row += 1) {
    const [y, tone] = [bottom + row * tall, shade(STAIN, 0.84 + 0.34 * rng())];
    parts.wood.push(grain(polygons([
      [at(left, y, 0.13), at(right, y, 0.13), at(right, y + tall, 0.03), at(left, y + tall, 0.03)],
      [at(left, y, 0), at(right, y, 0), at(right, y, 0.13), at(left, y, 0.13)],
    ], [tone, shade(tone, 0.45)]), 0, rng));
  }
}

/** 一排直的細格子。 */
function lattice({ parts, low }: Shop, [left, right, bottom, top]: Opening, z: number, pitch: number, color: number): void {
  const step = low ? pitch * 2.4 : pitch;
  for (let x = left + step / 2; x < right; x += step) {
    parts.matte.push(only(block(x - 0.055, x + 0.055, bottom, top, z - 0.14, z, color), 'front', 'left'));
  }
  for (const y of [bottom, (bottom + top) / 2, top]) {
    parts.matte.push(rail(left, right, y - 0.06, y + 0.06, z - 0.1, z + 0.03, color));
  }
}

function upstairs(shop: Shop): void {
  const { parts, faces, low } = shop;
  const rng = createRng(0x5ee7);
  const [left, right, sill, head] = [18.6, 39.4, 14.5, 17.4];
  parts.stucco.push(wall([x0, x1, SKIRT - 0.4, EAVE], 0, PLASTER, [[left, right, sill, head]], 0.3));
  // 黑板到窗的上緣為止，再上去是一道白灰泥。
  for (const area of [[x0, left - 0.2, SKIRT, head + 0.2], [right + 0.2, x1, SKIRT, head + 0.2], [left - 0.2, right + 0.2, SKIRT, sill - 0.2]] as const) {
    lapBoards(shop, area);
  }
  for (const [a, b, c, d] of [[left - 0.3, right + 0.3, sill - 0.28, sill], [left - 0.3, right + 0.3, head, head + 0.24], [x0, x1, head + 0.24, head + 0.42]] as const) {
    parts.wood.push(timber([a, b], [c, d], [0, 0.26], POST, rng, 'front', 'up', 'down', 'left'));
  }
  for (const x of [x0 + 0.2, left - 0.25, (left + right) / 2, right + 0.25, x1 - 0.2]) {
    parts.wood.push(timber([x - 0.17, x + 0.17], [SKIRT, head + 0.24], [0, 0.24], POST, rng, 'front', 'left', 'right'));
  }
  const panes = 6;
  for (let pane = 0; pane < panes; pane += 1) {
    const wide = (right - left) / panes;
    faces.push({ size: [3.2, 3], shape: flat([wide, head - sill], [left + (pane + 0.5) * wide, (sill + head) / 2, -0.26]), paint: shoji, glow: 0.8, px: 28 });
  }
  lattice(shop, [left, right, sill + 0.05, head - 0.05], 0.12, 0.46, shade(PALE, 0.82));
  blade(shop, { x: 41.7, y: 12.7, width: 1.9, height: 5.2, paint: sweetsBlade, frame: 0x4a3524 });
  // 披簷上立著一塊木頭的大招牌，自己有一道小屋頂。
  const board: Opening = [20.4, 37.6, 11.85, 14.05];
  wallSign(shop, board, [0.42, 0.26], sweetsBoard, { glow: 1, px: 48, frame: 0x4a3524 });
  parts.metal.push(slab(board[0] - 0.3, board[1] + 0.3, board[3], board[3] + 0.16, 0.1, 1.05, 0x6f8f7c));
  for (const x of low ? [] : [board[0] + 0.5, board[1] - 0.5]) {
    parts.wood.push(timber([x - 0.12, x + 0.12], [11, board[2]], [0.3, 0.6], POST, rng, 'front', 'left', 'right'));
  }
}

/** 一樓：柱子與橫樑在前面，格子窗、門、窗口退在後面。 */
function front(shop: Shop): void {
  const { parts, low } = shop;
  const rng = createRng(0x5ee8);
  const [bays, z] = [[[14.6, 24.15], [24.65, 31.35], [31.85, 43.4]] as const, RECESS];
  pentRoof(shop, [x0 - 0.1, x1 + 0.1], [SKIRT, 0], [9.72, 3.15], KAWARA, POST);
  for (const x of [x0 + 0.3, 24.4, 31.6, x1 - 0.3]) {
    parts.wood.push(timber([x - 0.25, x + 0.25], [0.35, 9.3], [-0.55, -0.05], POST, rng, 'front', 'left', 'right', 'back'));
    parts.stone.push(slab(x - 0.36, x + 0.36, 0, 0.35, -0.66, 0.06, 0x8d887e));
  }
  parts.wood.push(
    timber([x0, x1], [SOFFIT - 0.55, SOFFIT + 0.1], [-0.52, -0.08], POST, rng, 'front', 'down', 'back'),
    timber([x0, x1], [7.45, 7.75], [z - 0.1, z + 0.2], POST, rng, 'front', 'down', 'up'),
  );
  parts.matte.push(only(block(x0, x1, SOFFIT, SOFFIT + 0.1, z - 0.2, 0, 0x8a6a48), 'down'), panel(x0, x1, SOFFIT, SKIRT, -0.02, POST));
  parts.stone.push(
    only(block(x0, x1, -0.1, 0.05, z - 0.2, 0, 0x8f8a80), 'up', 'front'),
    only(block(x0, x0 + 0.05, 0, SOFFIT, z - 0.2, 0, 0xb5aa94), 'right'), only(block(x1 - 0.05, x1, 0, SOFFIT, z - 0.2, 0, 0xb5aa94), 'left'),
  );

  // 左：格子窗，底下是木板；中：兩扇格子拉門，一扇開著，暖簾掛在樑下；右：外帶的窗口。
  const [[a0, a1], [b0, b1], [c0, c1]] = bays;
  parts.wood.push(timber([a0, a1], [0.05, 2], [z - 0.1, z], STAIN, rng, 'front', 'up'), timber([c0, c1], [0.05, 3.05], [z - 0.1, z], STAIN, rng, 'front'));
  sashes(shop, z - 0.2, [a0, a1], [2, 7.5], POST, 0.2, 0.2);
  lattice(shop, [a0, a1, 2.05, 7.4], z + 0.05, 0.34, PALE);
  sashes(shop, z - 0.2, [b1 - 3.3, b1], [0.2, 7.4], POST, 0.26, 0.16);
  lattice(shop, [b1 - 3.15, b1 - 0.15, 1.5, 7.3], z - 0.08, 0.34, PALE);
  for (const [left, right] of bays) {
    sashes(shop, z - 0.1, low ? [left, right] : [left, left + (right - left) / 3, left + ((right - left) * 2) / 3, right], [7.75, SOFFIT], POST, 0.14, 0.14);
  }
  parts.wood.push(timber([c0 - 0.1, c1 + 0.1], [3.05, 3.25], [z - 0.6, z + 0.75], PALE, rng, 'front', 'up', 'down'));
  sashes(shop, z - 0.2, [c0 + 5.6, c1], [3.25, 7.45], POST, 0.2, 0.18);
  shop.faces.push({ size: [6.2, 2.5], shape: flat([6.2, 2.5], [(b0 + b1) / 2, 7.3, -0.75]), paint: noren('甘味処', '#cf6f86', '#fff4ec'), cloth: true, px: 48 });
  parts.matte.push(slab(b0 + 0.1, b1 - 0.1, 8.53, 8.63, -0.8, -0.7, PALE));

  // 窗口的檯面：一盤一盤烤好的糰子，玻璃罩子，價目表。
  shop.faces.push({ size: [4.6, 1], shape: flat([4.6, 1], [c0 + 2.9, 3.5, z + 0.2], 180, -62), paint: tray, glow: 1, px: 72 });
  parts.metal.push(only(block(c0 + 0.5, c0 + 5.3, 3.25, 3.3, z - 0.45, z + 0.72, 0x9ea19e), 'up', 'front'));
  plaque(shop, [3.6, 1.1], [c0 + 7.6, 1.75, z + 0.03], banner('名物 みたらし団子', '#8a2a34', '#fff1d8'), 56);
  plaque(shop, [1.7, 2.1], [c1 - 1.2, 5.1, z + 0.04], sweetsMenu, 72);
}

/** 店裡：左邊是墊高的榻榻米座位，牆上一條一條的品名；右邊的廚房冒著烤糰子的熱氣。 */
function inside(shop: Shop): void {
  const { options: { detail }, low } = shop;
  const room: Room = { x0: x0 + 0.4, x1: x1 - 0.4, frontZ: RECESS - 0.25, backZ: -15, ceiling: 9.2, floorColor: 0x8a7a66, wallColor: 0xd2c19e, ceilingColor: 0x9b7a55 };
  const goods: BufferGeometry[] = [
    item(14.4, 23.8, 0, 1.2, -14, -4.6, 0x7a5636), item(14.6, 23.7, 1.2, 1.3, -13.9, -4.8, 0xc4b97e),
    ...[-7, -11].flatMap((z) => [
      item(17.4, 21.4, 2.3, 2.45, z - 1, z + 1, 0x6b4229), item(15.4, 16.9, 1.3, 1.5, z - 0.8, z + 0.8, FELT), item(21.8, 23.3, 1.3, 1.5, z - 0.8, z + 0.8, FELT),
    ]),
    item(32.6, 43, 0, 3.1, -10.4, -8.8, 0x7a5636), item(32.5, 43.1, 3.1, 3.25, -10.6, -8.6, PALE),
    item(33, 37.4, 2.9, 3.5, -4.6, -3.4, 0x34302c), item(38.8, 41.8, 0, 6.4, -14.6, -12.8, 0xb9bdba),
    ...person(35.2, -6, { coat: 0xf0ece0, apron: 0x7a2a34 }, detail),
    ...person(22.4, -7, { coat: 0x5d7a94, seat: 1.6 }, detail),
  ];
  const lamps: BufferGeometry[] = [];
  for (const [x, z] of [[19.4, -7], [27.8, -6], [34.4, -7.6], [39.6, -7.6]] as const) {
    const { solid, light } = pendant(x, 6.9, z, 0.7, room.ceiling, 0xe8dcc0, WARM, detail);
    goods.push(...solid);
    lamps.push(light);
  }
  interior(shop, room, [1.1, 0.88, 0.62], goods, lamps);
  for (const [index, paint] of DISHES.entries()) {
    picture(shop, [25.2 + index * 1.05, 25.8 + index * 1.05, 5, 7.4], room.backZ + 0.1, paint, { size: [0.6, 2.4], px: 48, glow: 1 });
  }
  turned(shop, 270, [x1 - 0.45, 0, 0], (side) => {
    picture(side, [-14.4, -6.4, 0.8, 7.4], 0, crockery, { px: 46, glow: 0.66 });
  });
  if (!low) {
    picture(shop, [15.4, 22.8, 3.2, 7.4], room.backZ + 0.1, shoji, { size: [3.2, 3], px: 28, glow: 1.05 });
  }
}
const DISHES = ['ぜんざい', '桜もち', 'くず切り', '抹茶', 'あんみつ'].map((text) => strip(text, '#f4ecd6', '#2b2320'));

/** 鋪紅毛氈的長椅，上面一只茶盤。 */
function bench({ parts, low }: Shop, x: number, z: number, wide: number): void {
  const y = 1.35;
  const half = wide / 2;
  parts.matte.push(crate(x - half, x + half, y - 0.14, y, z - 0.8, z + 0.8, POST), slab(x - half + 0.3, x + half - 0.3, y - 0.36, y + 0.05, z - 0.83, z + 0.83, FELT));
  for (const side of [-1, 1]) {
    parts.matte.push(crate(x + side * (half - 0.35) - 0.1, x + side * (half - 0.35) + 0.1, 0, y - 0.14, z - 0.65, z + 0.65, POST));
  }
  parts.matte.push(slab(x - 0.7, x - 0.1, y + 0.05, y + 0.12, z - 0.2, z + 0.25, 0x2b1c16), tube(0.13, 0.1, 0.24, x - 0.52, y + 0.12, z, 0xe4e0d2, low ? 5 : 8));

}

/** 大的紅紙傘：一根傘骨一片紙，折得出角；紙後面是黑的竹骨。 */
function parasol({ parts, low }: Shop, x: number, z: number): void {
  const [radius, rim, peak, ribs] = [2.35, 6.55, 7.95, low ? 12 : 32];
  const rng = createRng(0xa5a);
  const [faces, tones]: [Vector3[][], number[]] = [[], []];
  const at = (rib: number, out: number, under = 0): Vector3 => {
    const turn = (rib / ribs) * 2 * Math.PI;
    return new Vector3(x + Math.sin(turn) * radius * out, peak - (peak - rim) * out ** 1.12 - under, z + Math.cos(turn) * radius * out);
  };
  for (let rib = 0; rib < ribs; rib += 1) {
    const tone = shade(0xc42d20, 0.93 + 0.14 * rng());
    for (const [from, to] of low ? [[0.04, 1]] as const : [[0.04, 0.52], [0.52, 1]] as const) {
      const paper = [at(rib, to), at(rib + 1, to), at(rib + 1, from), at(rib, from)];
      faces.push(paper, [...paper].reverse());
      tones.push(tone, shade(tone, 0.8));
    }
  }
  parts.matte.push(
    polygons(faces, tones),
    tube(radius * 1.004, radius * 1.004, 0.08, x, rim - 0.05, z, 0x2b1512, ribs),
    tube(0.03, 0.2, 0.3, x, peak - 0.06, z, 0x2b1512, low ? 5 : 9),
    tube(0.07, 0.07, peak, x, 0, z, 0x4a3022, low ? 4 : 7),
    crate(x - 0.45, x + 0.45, 0, 0.5, z - 0.45, z + 0.45, 0x5a4a3a),
    ...Array.from({ length: low ? 0 : 16 }, (_, index) => {
      const [tip, turn] = [at(index * 2, 0.62, 0.05), ((index * 2) / ribs) * 2 * Math.PI];
      return only(bar([x + Math.sin(turn) * 0.09, rim + 0.15, z + Math.cos(turn) * 0.09], [tip.x, tip.y, tip.z], 0.045, 0x3a221a), 'left', 'right', 'down');
    }),
  );
}

/** 立在路邊的長旗：竿子、橫桿、一幅直的布。 */
function flag(shop: Shop, x: number, z: number): void {
  turned(shop, 262, [x, 0, z], ({ parts, faces, low }) => {
    parts.trim.push(tube(0.05, 0.05, 8.5, -0.98, 0, 0, 0xe4e4de, low ? 4 : 6), rail(-1, 0.98, 8.36, 8.42, -0.03, 0.03, 0xe4e4de));
    parts.stone.push(crate(-1.4, -0.56, 0, 0.32, -0.42, 0.42, 0xa9a69c));
    faces.push({ size: [1.85, 5.9], shape: flat([1.85, 5.9], [0, 5.38, 0]), paint: FLAG, cloth: true, px: 44 });
  });
}
const FLAG = strip('桜もち', '#e58ba0', '#fffaf2');

export function sweets(shop: Shop): void {
  const { parts, low } = shop;
  sides(shop, LOTS.sweets, EAVE, 'stucco', PLASTER);
  front(shop);
  inside(shop);
  upstairs(shop);
  gableRoof(shop, LOTS.sweets, { eave: EAVE, out: 1.75, color: KAWARA, board: 0x5a4231, skin: 'stucco', wall: PLASTER });
  downpipe(shop, x0 + 0.3, [SKIRT + 0.3, EAVE - 0.4], 0x7a4a34, 0.3);
  downpipe(shop, x1 - 0.3, [SKIRT + 0.3, EAVE - 0.4], 0x7a4a34, 0.3);

  bench(shop, 18.2, 1.25, 5.2);
  parasol(shop, 21.5, 0.95);
  bench(shop, 37.4, 1.45, 4.2);
  flag(shop, 32.4, 2.2);
  easel(shop, 25.2, 1.1, 235, [1.8, 2.6], sweetsMenu, POST);
  turned(shop, 270, [42.6, 0, 1.9], (side) => {
    redLantern(side, [0, 9.15, 0], [0.62, 1.7], LANTERN, 1);
  });
  parts.matte.push(post(42.57, 42.63, 9.1, 9.75, 1.87, 1.93, 0x2b1c16));
  // 紅的山茶花。
  pot(shop, 23.1, 0.85, {
    radius: 0.55, height: 0.75, color: 0x3f5a6b, leaf: 0x3f6238, bush: [0.75, 0.8], petals: [0xd8485a, 0xe88a98], eye: 0xf2d25a, heads: 9, size: 0.13, cards: 18,
  });
  pot(shop, 40.6, 0.8, { radius: 0.5, height: 0.8, color: 0x6a4a38, leaf: 0x6f8a4a, bush: [0.6, 0.85], cards: 16 });
  if (!low) {
    pot(shop, 43.2, 0.85, { radius: 0.42, height: 0.6, color: 0x8f9a92, leaf: 0x55753f, bush: [0.55, 0.4], petals: [0xf0c44e, 0xf6e6a0], heads: 12 });
    pot(shop, 15.1, 0.9, { radius: 0.44, height: 0.72, color: 0x9b5f42, leaf: 0x4d6e3a, bush: [0.55, 0.75], cards: 15 });
  }
}
const LANTERN = lanternPaint('だんご', '#d23a2a', '#fff4dc');
