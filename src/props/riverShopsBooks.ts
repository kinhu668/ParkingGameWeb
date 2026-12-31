// 5-2「古書 さくら堂」：車位正對面的舊書店，三層。灰白的小磚、木頭的拉門開著一扇，裡面一排一排頂到天花板的書架；
// 門口是一台一台的均一價書車。樓上兩戶，陽台上曬著衣服與棉被。座標見 riverShopsKit.ts。
import { Vector3, type BufferGeometry } from 'three';
import { createRng, type Rng } from '../core/rng';
import { item, pick, type Room } from './interiorKit';
import type { Span } from './mainSouthKit';
import { airUnit } from './neonKit';
import { wallSign } from './neonSigns';
import { bar, only, polygons, shade } from './partShapes';
import { bookStack, facedBook, pendant, person } from './plazaInterior';
import { crate, rail, slab } from './plazaStores';
import {
  aluWindow, balcony, blade, downpipe, futon, interior, LOTS, meters, onFloor, picture, plaque, pot, sashes, SILVER, spot, storey, turned, WARM, washing, type Shop,
} from './riverShopsKit';
import { blinds, drapes, frosted, lace, oldBooks, plants, quilt, washFamily, washTowels } from './riverShopsPanes';
import { antenna, flatRoof, sides, tank } from './riverShopsRoofs';
import { booksBlade, booksBoard, festival, strip, tag, wallAd } from './riverShopsSigns';
import { stain, wall } from './storefrontKit';

const { x0, x1, top } = LOTS.books;
const [TILE, WOOD, PLUM] = [0xe4e4dc, 0x6f4c33, 0x32253f];
const [LEFT, RIGHT, HEAD, UPSTAIRS] = [-13.3, 12.3, 8.6, 12];
/** 二樓與三樓的樓板；每層的窗，高度從樓板算起。 */
const FLOORS = [12.25, 21] as const;
const WINDOWS = [[-10.4, -4.6, 0.15, 6.7], [-3, -0.6, 2.9, 6.3], [1.6, 7.4, 0.15, 6.7], [9, 11.4, 2.9, 6.3]] as const;
const SPINES = [0x8a3a30, 0x2f4d68, 0x4a6b52, 0xb9954e, 0xd6ccb4, 0x5d4159, 0xa65f38, 0x39414a, 0xe2dac6, 0x7b8a62] as const;

/** 一排立著的舊書，書背朝街、頂上看得到書口；low 的書厚一點。 */
function bookBox({ parts, low }: Shop, [left, right]: Span, y: number, front: number, rng: Rng): void {
  const [faces, tones]: [Vector3[][], number[]] = [[], []];
  for (let x = left; x < right - 0.1; ) {
    const [wide, tall, back] = [(0.08 + 0.09 * rng()) * (low ? 3.4 : 1), 0.62 + 0.24 * rng(), front - 0.52];
    const end = Math.min(right, x + wide);
    const color = shade(pick(rng, SPINES, SPINES[0]), 0.85 + 0.3 * rng());
    const at = (px: number, py: number, pz: number): Vector3 => new Vector3(px, y + py, pz - py * 0.12);
    const quad = (y0: number, z0: number, y1: number, z1: number, inset = 0): Vector3[] => {
      const [a, b] = [x + inset, end - 0.01 - inset];
      return [at(a, y0, z0), at(b, y0, z0), at(b, y1, z1), at(a, y1, z1)];
    };
    faces.push(quad(0, front, tall, front), quad(tall, front, tall, back));
    tones.push(color, 0xd8ccb0);
    if (!low && rng() < 0.3) {
      faces.push(quad(tall * 0.55, front + 0.01, tall * 0.85, front + 0.01, 0.02));
      tones.push(0xe9dfc6);
    }
    x = end;
  }
  parts.matte.push(polygons(faces, tones));
}

/** 均一價的書車：木箱兩層，下層往前、上層往後，頂上插著價錢。 */
function cart(shop: Shop, [left, right]: Span, seed: number): void {
  const { parts, low } = shop;
  const rng = createRng(seed);
  for (const [y, back, front] of [[0.95, 0.35, 1.7], [2.2, 0.35, 1.1]] as const) {
    parts.matte.push(
      crate(left, right, y - 0.22, y, back, front, shade(WOOD, 1.25)),
      crate(left, right, y, y + 0.3, front - 0.06, front, shade(WOOD, 1.35)),
      crate(left, left + 0.08, y, y + 0.42, back, front - 0.06, shade(WOOD, 1.15)), crate(right - 0.08, right, y, y + 0.42, back, front - 0.06, shade(WOOD, 1.15)),
    );
    bookBox(shop, [left + 0.12, right - 0.12], y, front - 0.1, rng);
  }
  for (const x of low ? [] : [left + 0.05, right - 0.2]) {
    parts.matte.push(crate(x, x + 0.15, 0.1, 2.2, 0.4, 0.55, WOOD), crate(x, x + 0.15, 0.1, 0.8, 1.45, 1.6, WOOD));
  }
  plaque(shop, [2.2, 0.75], [(left + right) / 2, 3.62, 0.62], UNIFORM);
  parts.matte.push(crate((left + right) / 2 - 1.14, (left + right) / 2 + 1.14, 3.2, 4.02, 0.55, 0.61, WOOD));
}
const UNIFORM = tag('均一 100円', '#fbf3dc', '#b3241c', 'mincho');

/** 櫥窗、拉門、店招與一道淺淺的鐵板雨遮。 */
function front(shop: Shop): void {
  const { parts, low } = shop;
  const above = [7.1, HEAD - 0.06];
  parts.brick.push(wall([x0, x1, 0, UPSTAIRS], 0, TILE, [[LEFT, RIGHT, 0, HEAD]], 1.05));
  for (const [left, right] of [[LEFT + 0.05, -6.4], [6.2, RIGHT - 0.05]] as const) {
    parts.stone.push(rail(left, right, 0, 1.5, -1.05, -0.5, 0x8d887e), slab(left, right, 1.5, 1.64, -1.05, -0.4, 0xa39d92));
    sashes(shop, -0.8, [left + 0.05, (left + right) / 2, right], [1.7, 6.95, ...above], WOOD, 0.22);
  }
  // 四扇拉門，前後兩道軌；第三扇推到第四扇後面。
  for (const [left, right, z] of [[-6.3, -3.2, -0.72], [-3.3, -0.2, -0.88], [3, 6.1, -0.72], [2.85, 5.9, -0.88]] as const) {
    sashes(shop, z, [left + 0.1, right - 0.1], [2.2, 3.8, 5.4, 6.9], WOOD, 0.2, 0.12);
    parts.matte.push(rail(left, right, 0.05, 2.2, z - 0.06, z + 0.06, shade(WOOD, 0.9)));
  }
  sashes(shop, -0.8, low ? [-6.3, -0.1, 6.1] : [-6.3, -4.75, -3.2, -1.65, -0.1, 1.45, 3, 4.55, 6.1], above, WOOD, 0.18);
  plaque(shop, [1.7, 0.75], [-4.75, 5, -0.6], tag('古本 買入', PAPER, '#3b2a4a', 'mincho'));

  parts.trim.push(slab(x0 + 0.1, x1 - 0.1, 8.95, 9.18, 0, 1.7, 0x6f7270));
  wallSign(shop, [x0 + 0.9, x1 - 0.9, 9.42, 11.72], [0, 0.32], booksBoard, { glow: 1, px: 42, frame: PLUM });
  for (const x of low ? [-7, 7] : [-9.4, -3.5, 2.4, 8.4]) {
    spot(shop, x, FLOORS[0] - 0.45, 2.6);
  }
}
const PAPER = '#f2ead6';

/** 店裡：四座與街垂直的書架，最裡面一整牆的書，老闆坐在燈下。 */
function inside(shop: Shop): void {
  const { options: { detail }, low } = shop;
  const room: Room = { x0: LEFT, x1: RIGHT, frontZ: -1.05, backZ: -15.5, ceiling: 8.9, floorColor: 0x8f7658, wallColor: 0xc6b592, ceilingColor: 0xcfc3a6 };
  const rng = createRng(0xb007);
  const [goods, lamps]: [BufferGeometry[], BufferGeometry[]] = [[], []];
  const spines = { size: [9, 7.4] as const, px: 50, glow: 0.62 };
  for (const x of [-12.2, -3.2, 5.1]) {
    picture(shop, [x, x + 8.3, 0.4, 7.8], room.backZ + 0.1, oldBooks, spines);
  }
  for (const [index, x] of [-9.6, -4.4, 4.2, 8.6].entries()) {
    goods.push(item(x - 0.6, x + 0.6, 0, 7.4, -12.4, -3.4, 0x6b4a30));
    turned(shop, 270, [x - 0.62, 0, 0], (side) => {
      picture(side, [-12.3, -3.5, 0.35, 7.2], 0, oldBooks, spines);
    });
    picture(shop, [x - 0.36, x + 0.36, 4.2, 6.4], -3.36, SUBJECTS[index] ?? SUBJECTS[0], { size: [0.72, 2.2], px: 56, glow: 0.9 });
  }
  turned(shop, 270, [RIGHT - 0.05, 0, 0], (side) => {
    picture(side, [-14, -2, 0.35, 7.2], 0, oldBooks, spines);
  });
  // 櫥窗裡：封面朝外的書、一疊一疊的書。
  for (const from of [-12.8, 6.7]) {
    goods.push(item(from - 0.4, from + 5.9, 0, 1.8, -2.5, -1.1, WOOD));
    for (let x = from + 0.2; x < from + 5.4; x += low ? 1.6 : 0.95) {
      goods.push(rng() < 0.7 ? facedBook(x, 1.8, -1.6, 1.15, rng) : bookStack(x, 1.8, -1.7, 3 + Math.floor(rng() * 6), detail, rng));
    }
  }
  goods.push(item(-1.6, 2.6, 0, 2.9, -14, -12.6, WOOD), ...person(0.4, -14.4, { coat: 0x6a7488, seat: 2 }, detail));
  for (const [x, z] of [[-6.9, -4], [1.4, -4], [1.4, -10], [6.4, -5]] as const) {
    const { solid, light } = pendant(x, 6.9, z, 0.62, room.ceiling, 0xe9e2cf, WARM, detail);
    goods.push(...solid);
    lamps.push(light);
  }
  interior(shop, room, [1, 0.84, 0.62], goods, lamps);
  picture(shop, [-8.4, -6.8, 4.2, 6.5], -1.2, festival, { size: [1.6, 2.3], px: 64, glow: 0.6 });
}
const SUBJECTS = [strip('文学', PAPER, '#2b2320'), strip('歴史', PAPER, '#7a2a1e'), strip('映画', PAPER, '#2b2320'), strip('文庫', PAPER, '#23415e')] as const;

/** 二樓與三樓：每層兩戶，陽台中間一片隔板。 */
function flats(shop: Shop): void {
  const { parts, low } = shop;
  const panes = [[drapes('#9aa58f'), frosted, lace, frosted], [lace, blinds, drapes('#b59a86'), plants]] as const;
  FLOORS.forEach((floor, level) => {
    const [from, to] = [level === 0 ? UPSTAIRS : FLOORS[1] - 0.2, level === 0 ? FLOORS[1] - 0.2 : top - 0.16];
    storey(shop, 'brick', [x0, x1, from, to], TILE, SILVER, onFloor(floor, WINDOWS).map((hole, index) => ({ hole, pane: panes[level]?.[index] ?? lace })));
    balcony(shop, { span: [-11.3, 13], y: floor, out: 3.5, fence: 'panels', color: SILVER, slab: 0xd2d1c9 });
    parts.enamel.push(only(slabOf(0.4, floor), 'left', 'right', 'front'));
    for (const x of [-2, 12]) {
      airUnit(shop, [x - 0.2, floor, 0.15], false);
    }
  });
  const [second, third] = FLOORS;
  washing(shop, [-10.2, -4.4], second + 6.2, 2.5, washFamily);
  futon(shop, 3.6, second + 3.5, 3.38, 3.4, quilt('#dfe4e6', '#8fa9c4'));
  futon(shop, 8, second + 3.5, 3.38, 3, quilt('#efe3d6', '#d99a9a'));
  washing(shop, [2.4, 8.2], third + 6.2, 2.5, washTowels);
  futon(shop, -7.6, third + 3.5, 3.38, 3.4, quilt('#e9e2cf', '#b9a26a'));
  blade(shop, { x: -13.35, y: 12.7, width: 2.3, height: 7.2, paint: booksBlade, frame: PLUM });
  downpipe(shop, 13.2, [0.2, top - 0.5], 0xb9bab4);

  // 朝南的側牆比隔壁高：太陽照得到的那一面，褪色的大字、小窗與落水管。
  turned(shop, 270, [x0, 0, 0], (side) => {
    plaque(side, [12, 5.4], [-8.6, 25.9, 0.06], BUYING, 30);
    aluWindow(side, { hole: [-20.6, -17.6, 24.6, 28], pane: frosted }, SILVER, true);
    aluWindow(side, { hole: [-29, -26, 24.6, 28], pane: lace }, SILVER, true);
    downpipe(side, -0.7, [21, top - 0.5], 0xb9bab4);
    downpipe(side, -23.4, [21, top - 0.5], 0xb9bab4);
    if (!low) {
      side.parts.stains.push(stain(-8.6, 13, 29.6, 9, 5, 0.03, 61), stain(-23, 12, 29.6, 8, 6, 0, 62));
    }
  });
}
const BUYING = wallAd('古本 高価買入', 'さくら堂 一階', '#cfc6b4', 'rgba(59,42,74,.85)', 'rgba(122,42,52,.85)');
const slabOf = (x: number, floor: number): BufferGeometry => slab(x - 0.05, x + 0.05, floor, floor + 6.2, 0, 3.3, 0xdadcd6);

export function books(shop: Shop): void {
  const { parts, options, low } = shop;
  sides(shop, LOTS.books, top, 'brick', TILE);
  front(shop);
  inside(shop);
  flats(shop);
  const deck = flatRoof(shop, LOTS.books, 0x9ba39b, 1.5);
  tank(shop, 4, -27, deck);
  antenna(shop, -9, deck, -10, 6);

  cart(shop, [-5.9, -1.3], 31);
  cart(shop, [3.6, 8], 32);
  const rng = createRng(33);
  for (const [x, z, count] of [[8.75, 0.9, 7], [9.6, 0.75, 5]] as const) {
    parts.matte.push(bookStack(x, 0.02, z, low ? 4 : count, options.detail, rng));
  }
  // 靠牆的木梯，與門邊的兩盆。
  for (const x of low ? [] : [11.2, 12]) {
    parts.matte.push(only(bar([x, 0, 1.15], [x, 5.4, 0.2], 0.12, WOOD), 'left', 'right', 'up', 'down'));
  }
  for (let y = 0.8; !low && y < 5.2; y += 0.9) {
    parts.matte.push(only(bar([11.2, y, 1.15 - y * 0.176], [12, y, 1.15 - y * 0.176], 0.09, WOOD), 'left', 'right', 'up', 'down'));
  }
  pot(shop, -7.3, 0.75, { radius: 0.46, height: 0.75, color: 0x5d6f78, leaf: 0x557a45, bush: [0.6, 0.7], cards: 14 });
  pot(shop, 12.9, 0.9, { radius: 0.5, height: 0.85, color: 0x9a5a3c, leaf: 0x6a8246, bush: [0.6, 0.55], petals: [0xc986b8, 0xe6c3dd], heads: 12 });
  meters(shop, 12.55, 4.6, 1);
}
