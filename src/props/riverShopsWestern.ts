// 5-2「洋食 みなも軒」：最北邊的西餐館。一樓是紅白條的雨棚、一櫃蠟做的樣品餐點、掛著半截窗簾的窗；
// 南邊留一道樓梯間，鐵梯往上通到二樓住家的門，底下是信箱與電表。座標見 riverShopsKit.ts。
import type { BufferGeometry } from 'three';
import { item, turned as lathe, type Room } from './interiorKit';
import { clothAwning, type Span } from './mainSouthKit';
import { airUnit } from './neonKit';
import { wallSign } from './neonSigns';
import { bar, blob, block, only, shade, type Point } from './partShapes';
import { pendant, person } from './plazaInterior';
import { crate, rail, slab } from './plazaStores';
import {
  aluWindow, BACK, BLACK, blade, downpipe, easel, interior, LOTS, meters, picture, plaque, pot, sashes, storey, terrace, turned, WARM, type Shop,
} from './riverShopsKit';
import { cakes, drapes, frosted, gingham, lace, parlour, plants } from './riverShopsPanes';
import { antenna, flatRoof, sides, tank } from './riverShopsRoofs';
import { banner, festival, tag, westernBlade, westernBoard, westernMenu } from './riverShopsSigns';
import { gooseneck, stain, wall } from './storefrontKit';

const { x0: SLOT, x1, top } = LOTS.western;
/** 主屋的南牆；它與隔壁之間是樓梯間。 */
const x0 = 84.6;
const [MORTAR, WINE, BRICKS, STEEL] = [0xc9b496, 0x6e2a22, 0x8f4a36, 0x5a6468];
const [LEFT, RIGHT, HEAD, UPSTAIRS] = [85.6, 106, 8.6, 11.9];

/** 樣品櫃：矮磚牆上的玻璃櫃，兩層斜斜的架子，一盤一盤蠟做的菜。 */
function samples(detail: Shop['options']['detail']): BufferGeometry[] {
  const low = detail === 'low';
  const sides = low ? 5 : 14;
  const dishes: BufferGeometry[] = [item(85.8, 92.8, 2.45, 2.6, -3, -0.95, 0xe9e0cc), item(85.8, 92.8, 4.55, 4.66, -3, -1.6, 0xe9e0cc)];
  // low 的盤子是一個圓面、菜是一個圓錐。
  const plate = (x: number, y: number, z: number): BufferGeometry =>
    lathe(low ? [[0.6, y + 0.05], [0, y + 0.06]] : [[0.3, y], [0.62, y + 0.1], [0.4, y + 0.06], [0, y + 0.06]], x, z, 0xf0ece0, sides);
  /** 盤子裡的一塊：中心離盤子的中心 (dx, dz)，半寬、半深、多高。 */
  const piece = (x: number, y: number, z: number, [dx, dz]: Span, [wide, deep]: Span, tall: number, color: number): BufferGeometry =>
    item(x + dx - wide, x + dx + wide, y, y + tall, z + dz - deep, z + dz + deep, color);
  const mound = (x: number, y: number, z: number, [wide, tall]: Span, color: number): BufferGeometry =>
    lathe(low ? [[wide, y], [0, y + tall]] : [[wide, y], [wide * 0.86, y + tall * 0.55], [wide * 0.5, y + tall * 0.9], [0, y + tall]], x, z, color, low ? 4 : 10);
  const meals = [
    // 蛋包飯、漢堡排、炸蝦、拿坡里義大利麵、咖哩飯。
    (x: number, y: number, z: number) => [mound(x, y, z, [0.42, 0.32], 0xf0b52c), piece(x, y + 0.25, z, [0, 0.12], [0.3, 0.07], 0.09, 0xb8241a)],
    (x: number, y: number, z: number) => [
      mound(x - 0.1, y, z, [0.34, 0.26], 0x5a2c18), piece(x, y, z, [0.31, 0.02], [0.11, 0.13], 0.16, 0xd8742a), piece(x, y, z, [0.08, -0.3], [0.13, 0.1], 0.2, 0x5c8a3a),
    ],
    (x: number, y: number, z: number) => [
      ...[-0.22, 0, 0.22].map((dx) => piece(x, y, z, [dx, -0.02], [0.07, 0.32], 0.17, 0xc8822e)), piece(x, y, z, [0, -0.41], [0.42, 0.07], 0.14, 0x7fa650),
    ],
    (x: number, y: number, z: number) => [mound(x, y, z, [0.44, 0.3], 0xc8561e), mound(x, y + 0.26, z, [0.16, 0.1], 0x4f7a34)],
    (x: number, y: number, z: number) => [mound(x - 0.18, y, z, [0.26, 0.24], 0xf2ecdc), mound(x + 0.2, y, z + 0.02, [0.27, 0.12], 0x8a5420)],
  ] as const;
  for (const [row, [y, z]] of ([[2.62, -1.7], [4.68, -2.2]] as const).entries()) {
    for (let index = 0; index < 5; index += 1) {
      const x = 86.55 + index * 1.38;
      if (row === 1 && index % 2 === 1) {
        // 冰淇淋蘇打與水果聖代：高腳杯。
        const drink = index === 1 ? 0x3f9f62 : 0xe9b8c2;
        const glass: readonly Span[] = low ? [[0.05, y], [0.26, y + 1]] : [[0.2, y], [0.05, y + 0.06], [0.05, y + 0.3], [0.21, y + 0.45], [0.26, y + 1]];
        dishes.push(lathe(glass, x, z, drink, sides), mound(x, y + 0.98, z, [0.24, 0.26], 0xf6eeda), ...(low ? [] : [blob(0.08, x + 0.05, y + 1.27, z, 0xb81e24)]));
      } else {
        dishes.push(plate(x, y, z), ...(meals[(index + row * 2) % 5]?.(x, y + 0.06, z) ?? []));
      }
    }
  }
  return dishes;
}

/** 矮磚牆、樣品櫃、木門、窗，與雨棚、店招。 */
function front(shop: Shop): void {
  const { parts, options, low } = shop;
  const [z, above] = [-0.7, [7.15, HEAD - 0.06]];
  parts.stucco.push(wall([x0, x1, 0, UPSTAIRS], 0, MORTAR, [[LEFT, RIGHT, 0, HEAD]], 0.95));
  for (const [left, right] of [[LEFT, 93], [98, RIGHT]] as const) {
    parts.brick.push(rail(left, right, 0, 2.2, -0.95, -0.3, BRICKS));
    parts.stone.push(slab(left, right, 2.2, 2.38, -0.95, -0.12, 0xb3aa9a));
  }
  sashes(shop, z, [85.72, 89.3, 92.9], [2.45, 7], WINE, 0.24);
  sashes(shop, z, [98.1, 100.7, 103.3, 105.9], [2.45, 7], WINE, 0.24);
  sashes(shop, z, low ? [85.72, 93, 98, 105.9] : [85.72, 89.3, 93, 98, 100.7, 103.3, 105.9], above, WINE, 0.18);
  // 木門：下半是板子，上半是格子玻璃，黃銅的長把手。
  sashes(shop, z, low ? [93.2, 97.8] : [93.2, 95.5, 97.8], [3, 4.3, 5.6, 6.95], 0x5a3020, 0.3, 0.2);
  parts.matte.push(rail(93.05, 97.95, 0.08, 3, z - 0.1, z + 0.12, 0x5a3020), ...[93.6, 95.75].map((x) => rail(x, x + 1.65, 0.6, 2.6, z + 0.12, z + 0.17, 0x6f3e2a)));
  parts.metal.push(slab(95.3, 95.4, 2.9, 4.7, z + 0.2, z + 0.3, 0xc09a50));
  plaque(shop, [1.25, 0.5], [96.7, 4.95, z + 0.14], tag('営業中', '#f6ecd4', '#7a2a1e', 'mincho'));
  plaque(shop, [5.4, 0.8], [89.3, 1.2, -0.27], banner('手づくり 洋食', '#6e2a22', '#f1d49a'), 52);
  // 半截的白窗簾掛在銅桿上。
  parts.metal.push(rail(98.1, 105.9, 4.95, 5.02, z - 0.24, z - 0.17, 0xc09a50));
  picture(shop, [98.2, 105.8, 2.45, 4.95], z - 0.26, gingham, { px: 44, glow: 0.8 });

  wallSign(shop, [x0 + 0.7, x1 - 0.7, 9.4, 11.5], [0, 0.3], westernBoard, { glow: 1, px: 44, frame: WINE });
  for (const x of low ? [89, 102] : [88, 95.8, 103.6]) {
    gooseneck(parts, x, 11.95, 0.02, true, options.detail);
  }
  const cloth = { valance: 0.6, stripe: 1.1, colors: [0xa23a2b, 0xf0e4cc], scalloped: false } as const;
  clothAwning(parts, { ...cloth, x0: x0 + 0.3, x1: x1 - 0.3, wall: [9.3, 0.03], edge: [8.3, 2.5] }, options.detail);
}

/** 店裡：紅白格子桌布的桌子，後面是看得到廚師的出菜口。 */
function inside(shop: Shop): void {
  const { options: { detail }, low } = shop;
  const room: Room = { x0: LEFT, x1: RIGHT, frontZ: -0.95, backZ: -14.5, ceiling: 9, floorColor: 0x7d5738, wallColor: 0xcdb48c, ceilingColor: 0xb9a582 };
  const back = room.backZ;
  const goods: BufferGeometry[] = [
    ...samples(detail), item(85.7, 92.9, 2.4, 7.1, -3.3, -3.1, 0x7a4a30), item(LEFT, RIGHT, 0, 3.2, back, back + 0.12, 0x6b3a26),
    item(92.4, 101.4, 3.4, 3.6, back + 0.1, back + 1.1, 0xc9b48c), item(92.4, 101.4, 3.6, 6.9, back + 0.02, back + 0.12, 0x3b3632),
    item(92.2, 101.6, 6.9, 7.1, back, back + 0.3, 0x5a3020),
    ...person(96.2, back + 0.6, { coat: 0xf1eee4, hair: 0xf1eee4, seat: 3.1 }, detail),
    ...[96.6, 102.4].flatMap((x) => [
      item(x - 1.35, x + 1.35, 1.75, 2.5, -6.7, -4.3, 0xb8382c), item(x - 1.2, x + 1.2, 2.5, 2.54, -6.6, -4.4, 0xefe6d2),
      item(x - 0.08, x + 0.08, 2.54, 2.95, -5.4, -5.24, 0x7f9f8a),
      item(x + 1.7, x + 2.9, 1.4, 1.55, -6.1, -4.9, 0x6b3a26), item(x + 2.78, x + 2.9, 1.55, 3.2, -6.1, -4.9, 0x6b3a26),
    ]),
    ...person(94.5, -5.6, { coat: 0x5d7a94, seat: 1.5 }, detail), ...person(104.9, -5.5, { coat: 0xd9b8a0, seat: 1.5 }, detail),
  ];
  const lamps: BufferGeometry[] = [];
  for (const [x, z] of [[89.2, -2.3], [96.6, -5.5], [102.4, -5.5], [94.6, -12.2], [99, -12.2]] as const) {
    const { solid, light } = pendant(x, x < 90 ? 7.3 : 6.4, z, x < 90 ? 0.4 : 0.72, room.ceiling, x < 90 ? 0x3a2a22 : 0xb5523a, WARM, detail);
    goods.push(...solid);
    lamps.push(light);
  }
  interior(shop, room, [1.12, 0.9, 0.66], goods, lamps);
  turned(shop, 270, [RIGHT - 0.04, 0, 0], (side) => {
    picture(side, [back, -1, 0, room.ceiling], 0, parlour('#c4a677', '#6b3a26', '#8a6238'), { px: 36, glow: 0.72 });
  });
  if (!low) {
    picture(shop, [102.6, 105, 4.2, 7.6], back + 0.14, festival, { size: [1.6, 2.3], px: 64, glow: 0.55 });
    picture(shop, [86.4, 91, 4.6, 6.8], back + 0.14, cakes, { size: [5.8, 2.7], px: 48, glow: 0.8 });
  }
}

/** 樓梯間：鐵梯貼著南邊往裡上去，盡頭是平台與二樓的門；主屋的側牆上是信箱、電表與雨痕。 */
function stairs(shop: Shop): void {
  const { parts, low } = shop;
  const [deep, landing, foot, climb] = [-19, -14, -0.6, 11.5];
  const [left, right] = [80, 83.6];
  parts.stucco.push(
    only(block(SLOT, x0, 0, top - 0.16, BACK, deep, shade(MORTAR, 0.94)), 'front', 'left', 'back'),
    only(block(SLOT, x0, 19.4, top - 0.16, deep, 0, MORTAR), 'front', 'down'),
  );
  parts.stone.push(only(block(SLOT, x0, -0.1, 0.04, deep, 0, 0xa7a399), 'up', 'front'));
  const steps = low ? 9 : 18;
  for (let step = 0; step < steps; step += 1) {
    const [y, z] = [(climb * (step + 1)) / steps, foot + ((landing - foot) * (step + 0.5)) / steps];
    parts.metal.push(only(block(left + 0.1, right - 0.1, y - 0.12, y, z - 0.45, z + 0.42, shade(STEEL, 1.25)), 'front', 'up', 'down'));
  }
  const beam = (from: Point, to: Point, thick: number): void => {
    parts.trim.push(only(bar(from, to, thick, STEEL), 'left', 'right', 'up', 'down'));
  };
  for (const x of [left, right]) {
    beam([x, 0.12, foot + 0.2], [x, climb - 0.1, landing + 0.2], 0.4);
    for (const lift of low ? [3] : [1.6, 3]) {
      beam([x, lift, foot], [x, climb + lift, landing], 0.11);
      beam([x, climb + lift, landing], [x, climb + lift, deep], 0.11);
    }
    for (const t of low ? [0, 0.5, 1] : [0, 0.2, 0.4, 0.6, 0.8, 1]) {
      const [y, z] = [climb * t, foot + (landing - foot) * t];
      parts.trim.push(only(block(x - 0.05, x + 0.05, y, y + 3, z - 0.05, z + 0.05, STEEL), 'left', 'right', 'front'));
    }
  }
  parts.metal.push(only(block(left - 0.2, x0, climb - 0.24, climb, deep, landing, shade(STEEL, 1.2)), 'front', 'up', 'down'));
  turned(shop, 270, [x0, 0, 0], (side) => {
    side.parts.matte.push(slab(-18.3, -14.9, climb, climb + 6.9, 0, 0.1, 0x3d3a36), slab(-18.1, -15.1, climb, climb + 6.7, 0.1, 0.18, 0x7a5038));
    side.parts.metal.push(slab(-15.6, -15.45, climb + 2.9, climb + 3.6, 0.18, 0.32, 0xb9bdb8));
    aluWindow(side, { hole: [-11.4, -8, 14.3, 17.6], pane: frosted }, BLACK, true);
    // 信箱、電表。
    for (const [index, z] of [-4.6, -3.3, -2].entries()) {
      side.parts.metal.push(crate(z - 0.56, z + 0.56, 4.3, 5.2, 0, 0.5, index === 1 ? 0xa9afac : 0xbfc3bf), rail(z - 0.4, z + 0.4, 4.95, 5.05, 0.5, 0.53, 0x3a3f41));
    }
    meters(side, -7.4, 4.6, 2);
    if (!low) {
      side.parts.stains.push(stain(-6, 11, 19.2, 8, 5, 0, 83));
    }
  });
}

export function western(shop: Shop): void {
  const { parts, low } = shop;
  sides(shop, { x0, x1, top }, top, 'stucco', MORTAR);
  front(shop);
  inside(shop);
  stairs(shop);

  const [sill, head] = [14.2, 18.6];
  storey(shop, 'stucco', [x0, x1, UPSTAIRS, top - 0.16], MORTAR, BLACK, [
    { hole: [86.8, 91.4, sill, head], pane: drapes('#a5806a') }, { hole: [93.6, 96, sill + 1, head], pane: frosted }, { hole: [98.6, 104.6, sill, head], pane: plants, leaves: 3 },
  ]);
  parts.stucco.push(rail(x0, x1, UPSTAIRS + 0.05, UPSTAIRS + 0.5, 0, 0.16, shade(MORTAR, 1.1)), rail(x0, x1, 20.4, 20.8, 0, 0.16, shade(MORTAR, 1.1)));
  blade(shop, { x: 85.2, y: 12.6, width: 1.9, height: 4.6, paint: westernBlade, frame: WINE });
  airUnit(shop, [106 - 1.6, 12.6, 0], true);
  downpipe(shop, 106.5, [0.2, top - 0.5], 0xa89a84);

  // 朝北的側牆，再過去沒有房子了。
  turned(shop, 90, [x1, 0, 0], (side) => {
    aluWindow(side, { hole: [5.4, 10.6, sill, head], pane: lace }, BLACK, true);
    aluWindow(side, { hole: [16, 18.6, sill + 1, head], pane: frosted }, BLACK, true);
    aluWindow(side, { hole: [27, 32.4, sill, head], pane: drapes('#8f9c94') }, BLACK, true);
    if (!low) {
      side.parts.stains.push(stain(20, 36, top - 0.3, 16, 7, 0, 92));
    }
  });

  const deck = flatRoof(shop, { x0: SLOT, x1, top }, 0x8d958c, 1.9);
  airUnit(shop, [103.6, deck, -4.5], false);
  tank(shop, 98, -30, deck);
  antenna(shop, 90, deck, -12, 6.2);

  terrace(shop, 101.6, 2.05, { top: 0xefe6d2, seat: 0x8a3a2c, iron: BLACK, petals: 0xd8453f });
  easel(shop, 95.4, 1.7, 235, [1.9, 2.7], westernMenu, 0x5a3020);
  pot(shop, 92.2, 0.75, { radius: 0.5, height: 0.85, color: 0x9a4a36, leaf: 0x4d6e3a, bush: [0.55, 0.9], cards: 18 });
  pot(shop, 98.6, 0.7, { radius: 0.5, height: 0.85, color: 0x9a4a36, leaf: 0x4d6e3a, bush: [0.55, 0.9], cards: 18 });
  if (!low) {
    pot(shop, 86.4, 0.7, { radius: 0.42, height: 0.6, color: 0xc9b496, leaf: 0x6f8a4a, bush: [0.6, 0.42], petals: [0xd8453f, 0xf0c94e], eye: 0xf3e3a0, heads: 13 });
  }
}
