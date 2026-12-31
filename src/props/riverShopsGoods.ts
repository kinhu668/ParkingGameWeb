// 5-2「雑貨 つばめ」：清水混凝土的三層樓，看得到模板的縫與一排一排螺桿孔。一樓是白木的門窗、黃白條的雨棚，
// 碗盤、籃子、掃把從店裡一路擺到門口，旁邊停著一台腳踏車；樓上兩戶的陽台是細的鐵欄杆。座標見 riverShopsKit.ts。
import type { BufferGeometry, Vector3 } from 'three';
import { createRng } from '../core/rng';
import { item, pick, turned as lathe, type Room } from './interiorKit';
import { bicycle } from './japanBicycle';
import { flat, type SignPainter } from './japanSigns';
import { clothAwning, type Span } from './mainSouthKit';
import { airUnit } from './neonKit';
import { wallSign } from './neonSigns';
import { polygons, rod, shade, type Point } from './partShapes';
import { pendant, person } from './plazaInterior';
import { crate, quad, rail, slab, spread } from './plazaStores';
import {
  aluWindow, balcony, blade, BRONZE, downpipe, futon, interior, LOTS, meters, onFloor, picture, plaque, pot, sashes, spot, storey, turned, WARM, washing, type Shop,
} from './riverShopsKit';
import { blinds, crockery, drapes, frosted, lace, plants, quilt, washFamily, washTowels } from './riverShopsPanes';
import { antenna, flatRoof, sides, tank } from './riverShopsRoofs';
import { goodsBlade, goodsBoard, strip, tag } from './riverShopsSigns';
import { stain, tube, wall, type Opening } from './storefrontKit';

const { x0, x1, top } = LOTS.goods;
const [CONCRETE, ASH, SLAB] = [0xc6c4bc, 0xc09a68, 0xc9c7be];
const [LEFT, RIGHT, HEAD, UPSTAIRS] = [45.6, 77.4, 8.7, 12];
const FLOORS = [12.25, 20.5] as const;
const WINDOWS = [[48.2, 54.4, 0.15, 6.6], [57, 59.6, 2.9, 6.2], [64, 66.6, 2.9, 6.2], [69.6, 76.2, 0.15, 6.6]] as const;
/** 一片模板 6 × 3 尺；螺桿孔每 2 尺（橫）、1.5 尺（直）一個。 */
const [SHEET_WIDE, SHEET_TALL] = [5.95, 2.98];

/** from 到 to 沒有被窗擋住的幾段；每 step 問一次，相連的併成一段。 */
function runs(from: number, to: number, step: number, blocked: (middle: number) => boolean): Span[] {
  const pieces: [number, number][] = [];
  for (let start = from; start < to - 0.01; start += step) {
    const last = pieces.at(-1);
    if (!blocked(start + step / 2)) {
      if (last !== undefined && start - last[1] < 0.01) {
        last[1] = start + step;
      } else {
        pieces.push([start, start + step]);
      }
    }
  }
  return pieces;
}

/** 清水混凝土：模板的縫、螺桿孔；開口的地方空著。 */
function formwork({ parts, low }: Shop, [left, right, bottom, up]: Opening, holes: readonly Opening[]): void {
  const rng = createRng(Math.round(left * 3 + bottom * 11));
  const [marks, tones]: [Vector3[][], number[]] = [[], []];
  const open = (x: number, y: number, margin: number): boolean => holes.some(([a, b, c, d]) => x > a - margin && x < b + margin && y > c - margin && y < d + margin);
  const [columns, rows] = [Math.round((right - left) / SHEET_WIDE), Math.round((up - bottom) / SHEET_TALL)];
  const [wide, tall] = [(right - left) / columns, (up - bottom) / rows];
  for (let column = 1; column < columns; column += 1) {
    const x = left + column * wide;
    marks.push(...runs(bottom, up, tall / 4, (y) => open(x, y, 0.2)).map(([y0, y1]) => quad(x - 0.035, x + 0.035, y0, y1, 0.05)));
  }
  for (let row = 1; row < rows; row += 1) {
    const y = bottom + row * tall;
    marks.push(...runs(left, right, wide / 6, (x) => open(x, y, 0.2)).map(([from, to]) => quad(from, to, y - 0.035, y + 0.035, 0.05)));
  }
  tones.push(...marks.map(() => shade(CONCRETE, 0.6)));
  for (let x = left + wide / 6; !low && x < right; x += wide / 3) {
    for (let y = bottom + tall / 4; y < up; y += tall / 2) {
      if (!open(x, y, 0.3)) {
        marks.push(quad(x - 0.075, x + 0.075, y - 0.075, y + 0.075, 0.06));
        tones.push(shade(CONCRETE, 0.42 + 0.16 * rng()));
      }
    }
  }
  parts.matte.push(polygons(marks, tones));
}

/** 櫥窗、拉門、雨棚與店招。 */
function front(shop: Shop): void {
  const { parts, options, low } = shop;
  const [z, above] = [-0.72, [7.1, HEAD - 0.06]];
  parts.stone.push(wall([x0, x1, 0, UPSTAIRS], 0, CONCRETE, [[LEFT, RIGHT, 0, HEAD]], 1));
  for (const [left, right, sill] of [[LEFT, 55.55, 1.3], [69.85, RIGHT, 2.2]] as const) {
    parts.matte.push(rail(left, right, 0, sill, -0.98, -0.46, ASH), slab(left, right, sill, sill + 0.12, -0.98, -0.36, shade(ASH, 1.12)));
  }
  sashes(shop, z, [45.7, 48.95, 52.2, 55.5], [1.5, 6.95], ASH, 0.2);
  sashes(shop, z, [62.3, 66, 69.7], [0.25, 6.95], ASH, 0.2);
  sashes(shop, z, [69.9, 73.6, 77.3], [2.4, 6.95], ASH, 0.2);
  // 門是兩扇拉門，一扇推到另一扇後面。
  for (const [left, right, back] of [[55.75, 58.9, z], [55.95, 59.1, z - 0.18]] as const) {
    sashes(shop, back, [left, right], [0.2, 1.15, 6.9], ASH, 0.3, 0.14);
  }
  sashes(shop, z, low ? [45.7, 55.6, 62.2, 69.8, 77.3] : [45.7, 48.95, 52.2, 55.6, 58.9, 62.2, 66, 69.8, 73.6, 77.3], above, ASH, 0.16);
  plaque(shop, [1.5, 0.62], [57.3, 4.9, z + 0.1], tag('いらっしゃい', '#f7efdc', '#2f6a7a'));

  wallSign(shop, [x0 + 1.4, x1 - 1.4, 9.55, 11.6], [0, 0.3], goodsBoard, { glow: 1, px: 42, frame: 0x24505c });
  for (const x of low ? [54, 69] : [50, 57.5, 65.5, 73]) {
    spot(shop, x, FLOORS[0] - 0.45, 2.5);
  }
  const cloth = { valance: 0.42, stripe: 1.55, colors: [0xe3ad3c, 0xf1e8d2], scalloped: true } as const;
  clothAwning(parts, { ...cloth, x0: x0 + 0.4, x1: x1 - 0.4, wall: [9.45, 0.03], edge: [8.45, 3.05] }, options.detail);
}

/** 店裡：後面三座碗盤架，中間一張大桌子，靠窗掛著一把一把的刷子。 */
function inside(shop: Shop): void {
  const { options: { detail }, low } = shop;
  const room: Room = { x0: LEFT, x1: RIGHT, frontZ: -1, backZ: -14.5, ceiling: 9.2, floorColor: 0xa88b64, wallColor: 0xcfc3ab, ceilingColor: 0xc4bba6 };
  const rng = createRng(0x900d);
  const segments = low ? 5 : 9;
  const vessel = (x: number, y: number, z: number, size: number, color: number): BufferGeometry =>
    lathe([[size * 0.45, y], [size, y + size * 0.9], [size * 0.94, y + size * 0.9], [size * 0.3, y + size * 0.2]], x, z, color, segments);
  const glazes = [0xe4ded0, 0x3a5a86, 0x7f9c94, 0xa1583c, 0x39433f, 0xd8b36a] as const;
  const goods: BufferGeometry[] = [
    item(46, 55.2, 0, 2.1, -3.4, -1.3, ASH), item(63.5, 69, 2.4, 2.55, -7.4, -4.6, ASH), item(63.8, 68.7, 0, 2.4, -7.1, -4.9, 0x8a6a42),
    item(71.4, 76.6, 0, 3.1, -11, -9.4, ASH), item(71.3, 76.7, 3.1, 3.25, -11.2, -9.2, 0x7d5a38), item(70.2, 77, 0, 2.3, -3.2, -1.2, ASH),
    ...person(74.4, -12.4, { coat: 0xe6ddca, apron: 0x2f6a7a }, detail), ...person(60.8, -8.6, { coat: 0xb9785a, away: true }, detail),
  ];
  for (let x = 46.7; x < 55; x += low ? 1.7 : 1.05) {
    goods.push(vessel(x, 2.1, -2 - 0.7 * rng(), 0.36 + 0.14 * rng(), glazes[Math.floor(rng() * 6)] ?? glazes[0]));
  }
  for (let index = 0; index < (low ? 4 : 9); index += 1) {
    goods.push(vessel(64.2 + (index % 5) * 1.05, 2.55, index < 5 ? -5.1 : -6.4, 0.32 + 0.12 * rng(), glazes[(index * 5) % 6] ?? glazes[0]));
  }
  for (let x = 70.8; x < 76.8; x += low ? 2 : 1.2) {
    goods.push(lathe([[0.3, 2.3], [0.42, 2.7], [0.2, 3.3 + 0.4 * rng()], [0.26, 3.9]], x, -2.1, glazes[Math.floor(rng() * 6)] ?? glazes[1], segments));
  }
  const lamps: BufferGeometry[] = [];
  for (const [x, y, z] of [[49, 6.8, -4.5], [56.5, 7.1, -6], [63, 6.8, -4.6], [67.5, 6.8, -7], [74, 6.8, -7]] as const) {
    const { solid, light } = pendant(x, y, z, 0.7, room.ceiling, 0xe9dcc0, WARM, detail);
    goods.push(...solid);
    lamps.push(light);
  }
  interior(shop, room, [1.02, 0.9, 0.72], goods, lamps);
  const ware = { size: [8, 6.6] as const, px: 46, glow: 0.72 };
  for (const x of [46.2, 54.8, 63.2]) {
    picture(shop, [x, x + 8, 0.6, 7.2], room.backZ + 0.1, crockery, ware);
  }
  turned(shop, 270, [RIGHT - 0.05, 0, 0], (side) => {
    picture(side, [-12.6, -4.6, 0.6, 7.2], 0, crockery, ware);
  });
}

const [TENUGUI, TOWEL] = [quilt('#2f4f80', '#dfe6ee'), quilt('#e9dfca', '#b8483a')];
/** 門口：一層一層的木架擺著籃子、水桶與水壺，桿子上掛著手巾，桶子裡插著掃把與雨傘。 */
function outside(shop: Shop): void {
  const { parts, faces, low } = shop;
  const rng = createRng(0x6007);
  const round = low ? 5 : 14;
  // 彎彎的提把：兩頭接在 y、左右各離中心 reach。
  const handle = (kind: BufferGeometry[], x: number, y: number, z: number, [reach, high]: Span, color: number): void => {
    const arch = low ? [] : spread(0, Math.PI, 6).map((turn): Point => [x + reach * Math.cos(turn), y + high * Math.sin(turn), z]);
    kind.push(...arch.slice(1).map((to, index) => rod(arch[index] ?? to, to, 0.032, 0.032, color, 4)));
  };
  /** 竹籃：一圈深一圈淺，裡面是暗的。 */
  const basket = (x: number, y: number, z: number, radius: number, tall: number, color: number): void => {
    const bands = low ? 1 : 4;
    for (let band = 0; band < bands; band += 1) {
      const [from, to] = [0.8 + (0.2 * band) / bands, 0.8 + (0.2 * (band + 1)) / bands];
      parts.matte.push(tube(radius * to, radius * from, tall / bands, x, y + (tall * band) / bands, z, shade(color, band % 2 === 0 ? 0.88 : 1.12), round));
    }
    parts.matte.push(tube(0.02, radius, 0.02, x, y + tall * 0.8, z, shade(color, 0.42), round));
    handle(parts.matte, x, y + tall - 0.03, z, [radius * 0.94, radius * 1.15], shade(color, 0.92));
  };
  /** 琺瑯水壺：矮胖的壺身、蓋子、壺嘴與提把。 */
  const kettle = (x: number, y: number, z: number, glaze: number): void => {
    parts.enamel.push(tube(0.3, 0.4, 0.3, x, y, z, glaze, round), tube(0.02, 0.3, 0.2, x, y + 0.3, z, shade(glaze, 0.9), round));
    if (!low) {
      parts.enamel.push(rod([x - 0.32, y + 0.14, z], [x - 0.62, y + 0.42, z], 0.09, 0.05, glaze, 6), tube(0.04, 0.05, 0.1, x, y + 0.5, z, 0x2a2623, 6));
      handle(parts.trim, x, y + 0.3, z, [0.29, 0.46], 0x2a2623);
    }
  };
  for (const [y, back, near] of [[0.75, 0.3, 2.2], [1.75, 0.3, 1.5], [2.75, 0.3, 0.85]] as const) {
    parts.matte.push(crate(46.3, 54.9, y - 0.14, y, back, near, shade(ASH, 0.92)));
  }
  for (const x of low ? [46.35, 54.7] : [46.35, 50.55, 54.7]) {
    parts.matte.push(crate(x, x + 0.16, 0, 2.6, 0.3, 0.46, ASH), crate(x, x + 0.16, 0, 0.62, 1.9, 2.06, ASH));
  }
  const straw = [0xc79f5e, 0xb58a4a, 0xd6b577, 0xa77d46] as const;
  const enamels = [0x4f7f8c, 0xe6e1d2, 0xb8483a, 0x5f7f58] as const;
  for (const [y, z, step, from] of [[0.75, 1.75, 1.32, 47.1], [1.75, 1.08, 1.2, 47.3], [2.75, 0.62, 1.16, 47]] as const) {
    for (let x = from; x < 54.6; x += low ? step * 1.9 : step) {
      if (rng() < 0.6) {
        basket(x, y, z, 0.38 + 0.14 * rng(), 0.4 + 0.24 * rng(), pick(rng, straw, straw[0]));
      } else {
        kettle(x, y, z, pick(rng, enamels, enamels[0]));
      }
    }
  }
  // 手巾架。
  const [left, right, z] = [63, 69, 0.75];
  parts.matte.push(rail(left, right, 5.05, 5.15, z - 0.05, z + 0.05, ASH), rail(left, right, 1.1, 1.2, z - 0.05, z + 0.05, ASH));
  for (const x of [left, right - 0.14]) {
    parts.matte.push(crate(x, x + 0.14, 0, 5.4, z - 0.07, z + 0.07, ASH), crate(x, x + 0.14, 0, 0.16, z - 0.7, z + 0.7, ASH));
  }
  const cloths: readonly SignPainter[] = [TENUGUI, TOWEL, quilt('#7f9c94', '#f1ece0'), quilt('#e3ad3c', '#fff6dc'), TENUGUI];
  cloths.forEach((paint, index) => {
    const tall = 3.1 + 0.35 * (index % 2);
    faces.push({ size: [3.6, 5], shape: flat([1.02, tall], [left + 0.75 + index * 1.13, 5.08 - tall / 2, z + 0.07]), paint, cloth: true, px: 26 });
  });
  // 掃把與雨傘。
  const [pail, near] = [61.9, 0.75];
  parts.enamel.push(tube(0.42, 0.34, 1.25, pail, 0, near, 0x5f7f8a, round));
  for (const [dx, dz, color] of [[-0.2, 0.05, 0x2f3b52], [0.18, 0.12, 0xb8483a], [0.05, -0.18, 0xd8cfae], [0.22, -0.1, 0x3f6a55]] as const) {
    const at = (out: number, y: number): Point => [pail + dx * out, y, near + dz * out];
    parts.matte.push(rod(at(0.6, 0.35), at(1.5, 2.55), 0.05, 0.12, color, low ? 4 : 6), rod(at(1.5, 2.55), at(1.7, 3.05), 0.035, 0.035, 0x6b4a2c, 4));
  }
  for (const [x, foot] of low ? [] : ([[70.6, 0.88], [71.05, 0.78], [71.5, 0.92]] as const)) {
    parts.matte.push(rod([x, 0.75, foot - 0.04], [x, 4.4, 0.16], 0.045, 0.045, 0xc7a268, 4), rod([x, 0.03, foot], [x, 0.85, foot - 0.08], 0.34, 0.09, 0xa9803f, 6));
  }
  plaque(shop, [0.75, 2.5], [69.75, 4.4, 0.05], strip('くらしの道具', '#f3ead6', '#2f4a50'), 60);
  bicycle({ ...parts, steel: parts.metal }, [74.6, 0, 1.75], 83, 0x8c3b33, shop.options.detail);
}

/** 二樓與三樓：左右各一戶，中間隔著一片牆。 */
function flats(shop: Shop): void {
  const { low } = shop;
  const panes = [[plants, frosted, frosted, drapes('#a8977c')], [drapes('#7f94a0'), lace, blinds, lace]] as const;
  const homes: readonly Span[] = [[47, 61.4], [62.8, 78]];
  FLOORS.forEach((floor, level) => {
    const [from, to] = [level === 0 ? UPSTAIRS : FLOORS[1] - 0.2, level === 0 ? FLOORS[1] - 0.2 : top - 0.16];
    const holes = onFloor(floor, WINDOWS);
    storey(shop, 'stone', [x0, x1, from, to], CONCRETE, BRONZE, holes.map((hole, index) => ({ hole, pane: panes[level]?.[index] ?? lace })));
    formwork(shop, [x0, x1, from, to], holes);
    for (const span of homes) {
      balcony(shop, { span, y: floor, out: 3.4, fence: 'bars', color: BRONZE, slab: SLAB });
    }
    airUnit(shop, [level === 0 ? 65.2 : 58.3, floor, 0.15], false);
  });
  const [second, third] = FLOORS;
  washing(shop, [48.4, 55.4], second + 6.1, 2.4, washTowels);
  futon(shop, 58.6, second + 3.5, 3.28, 3.2, quilt('#e6d9c2', '#7f9cba'));
  washing(shop, [69, 76], third + 6.1, 2.4, washFamily);
  futon(shop, 51, third + 3.5, 3.28, 3.4, quilt('#dfe3da', '#a9b98a'));
  blade(shop, { x: 45.15, y: 12.8, width: 1.9, height: 4.7, paint: goodsBlade, frame: 0x24505c });
  downpipe(shop, 62.1, [11.9, top - 0.5], 0x8f918c);
  // 陽台上的盆栽。
  const plantsOut = [[71.2, second, 0x5a7a42, []], [74.6, second, 0x6f8f4c, [0xf0a4b8, 0xf6dfe6]], [66.2, third, 0x4f7040, [0xd8453f]], [57.6, second, 0x7a9455, []]] as const;
  for (const [x, floor, leaf, petals] of low ? [] : plantsOut) {
    turned(shop, 180, [0, floor, 0], (home) => {
      pot(home, x, 2.7, { radius: 0.44, height: 0.75, color: 0xa5603f, leaf, bush: [0.55, 0.7], petals, heads: 9 });
    });
  }

  // 朝南的側牆比隔壁的瓦屋頂高：太陽照得到。
  turned(shop, 270, [x0, 0, 0], (side) => {
    const window = [-14.5, -10.5, 23.4, 26.6] as const;
    formwork(side, [-39.9, 0, 17.4, top - 0.2], [window]);
    aluWindow(side, { hole: window, pane: frosted }, BRONZE, true);
    downpipe(side, -5.4, [19, top - 0.5], 0x8f918c);
    if (!low) {
      side.parts.stains.push(stain(-14, 26, top - 0.4, 12, 6, 0.05, 71));
    }
  });
}

export function goods(shop: Shop): void {
  sides(shop, LOTS.goods, top, 'stone', CONCRETE);
  front(shop);
  inside(shop);
  outside(shop);
  flats(shop);
  const deck = flatRoof(shop, LOTS.goods, 0x8f9a94, 1.2);
  tank(shop, 70, -28, deck);
  antenna(shop, 53, deck, -9, 5.5);
  for (const x of spread(56, 62, 2)) {
    airUnit(shop, [x, deck, -20], false);
  }
  meters(shop, 77.75, 4.4, 1);
  pot(shop, 45.3, 1, { radius: 0.5, height: 0.8, color: 0x4f6a70, leaf: 0x5a7a44, bush: [0.6, 0.6], petals: [0xf0c44e, 0xf6e7ae], heads: 13 });
}
