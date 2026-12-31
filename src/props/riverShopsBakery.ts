// 5-2「ぱん工房 こがね耳」：最南邊的麵包店，兩層。大玻璃窗裡一邊是揉麵的工作檯與烤爐，一邊是一籃一籃的麵包；
// 樓上的陽台是灰泥的矮牆，曬著衣服。座標見 riverShopsKit.ts。
import type { BufferGeometry } from 'three';
import { createRng } from '../core/rng';
import { glowing, item, type Room } from './interiorKit';
import { clothAwning } from './mainSouthKit';
import { airUnit } from './neonKit';
import { wallSign } from './neonSigns';
import { block, only, shade } from './partShapes';
import { loaf, pendant, person } from './plazaInterior';
import { crate, rail, slab } from './plazaStores';
import {
  aluWindow, balcony, blade, downpipe, easel, futon, interior, LOTS, meters, picture, plaque, pot, sashes, SILVER, spot, storey, tree, turned, WARM, washing, type Shop,
} from './riverShopsKit';
import { blinds, drapes, frosted, lace, loaves, quilt, washFamily } from './riverShopsPanes';
import { antenna, flatRoof, sides } from './riverShopsRoofs';
import { bakeryBoard, breadBlade, breadMenu, OPEN_NOW, wallAd } from './riverShopsSigns';
import { stain, wall } from './storefrontKit';

const { x0, x1, top } = LOTS.bakery;
const [MORTAR, CARAMEL, TILE] = [0xcbb999, 0x7a4c2c, 0x9a6848];
const [LEFT, RIGHT, HEAD, UPSTAIRS, FLOOR] = [-103, -75, 8.6, 11.8, 12.25];
const CRUSTS = [0xb06a2c, 0xc88a42, 0x94541f, 0xd49c56] as const;

function front(shop: Shop): void {
  const { parts, options, low } = shop;
  const [z, above] = [-0.7, [7.1, HEAD - 0.06]];
  parts.stucco.push(wall([x0, x1, 0, UPSTAIRS], 0, MORTAR, [[LEFT, RIGHT, 0, HEAD]], 0.95));
  for (const [left, right] of [[LEFT, -93.4], [-88.4, RIGHT]] as const) {
    parts.brick.push(rail(left, right, 0, 2, -0.95, -0.3, TILE));
    parts.stone.push(slab(left, right, 2, 2.16, -0.95, -0.14, 0xb3aa9a));
  }
  sashes(shop, z, [-102.9, -98.2, -93.5], [2.25, 6.95], CARAMEL, 0.24);
  sashes(shop, z, [-88.3, -83.9, -79.5, -75.1], [2.25, 6.95], CARAMEL, 0.24);
  sashes(shop, z, low ? [-102.9, -93.4, -88.4, -75.1] : [-102.9, -98.2, -93.4, -88.4, -83.9, -79.5, -75.1], above, CARAMEL, 0.18);
  sashes(shop, z, [-93.2, -90.9, -88.6], [0.25, 1.3, 6.9], CARAMEL, 0.34, 0.2);
  parts.metal.push(slab(-91.35, -91.25, 2.9, 4.6, z + 0.14, z + 0.26, 0xc09a50));
  plaque(shop, [1.2, 0.5], [-89.75, 4.9, z + 0.13], OPEN_NOW);
  wallSign(shop, [x0 + 1.2, x1 - 1.2, 9.5, 11.6], [0, 0.3], bakeryBoard, { glow: 1, px: 40, frame: 0x4a2c18 });
  for (const x of low ? [-96, -82] : [-99, -92.5, -85.5, -79]) {
    spot(shop, x, FLOOR - 0.45, 2.5);
  }
  clothAwning(parts, { x0: x0 + 0.5, x1: x1 - 0.5, wall: [9.4, 0.03], edge: [8.4, 3], valance: 0.42, stripe: 1.6, colors: [0xb8452f, 0xefe4cc], scalloped: true }, options.detail);
}

function inside(shop: Shop): void {
  const { options: { detail }, low } = shop;
  const room: Room = { x0: LEFT, x1: RIGHT, frontZ: -0.95, backZ: -14, ceiling: 8.9, floorColor: 0xa07a52, wallColor: 0xd0bd98, ceilingColor: 0xc4b596 };
  const rng = createRng(0xb4e);
  const steel = 0xb9bdba;
  const goods: BufferGeometry[] = [
    // 左半邊的工作間：檯面、麵團、烤爐與站在前面的師傅。
    item(-102.4, -94, 0, 2.9, -4.4, -2, steel), item(-102.5, -93.9, 2.9, 3.05, -4.5, -1.9, 0xd9c49a),
    item(-102.4, -96.4, 0, 7.4, -13.6, -10.6, steel), ...[2.2, 4.4].map((y) => item(-101.8, -97, y, y + 1.4, -10.7, -10.5, 0x2b2826)),
    ...person(-98.4, -5.8, { coat: 0xf1eee4, hair: 0xf1eee4, apron: 0xb8452f }, detail),
    item(-93.3, -93.1, 0, 8.9, -14, -4.6, 0xb9a47e),
    // 窗邊的麵包桌、櫃台。
    item(-88, -75.4, 0, 2.3, -3.6, -1.2, 0x9a7044), item(-79.6, -75.6, 0, 3.1, -11.4, -8.4, 0x9a7044), item(-79.7, -75.5, 3.1, 3.25, -11.5, -8.3, 0x6b4a2c),
    ...person(-77.4, -12.2, { coat: 0xe9dfc8, apron: 0x7a4c2c }, detail), ...person(-85.4, -7.4, { coat: 0x7f94a8, away: true }, detail),
  ];
  for (const [x, size] of [[-101.2, 0.34], [-100.2, 0.3], [-96.6, 0.32], [-95.6, 0.3]] as const) {
    goods.push(...loaf(x, 3.05, -3, size * 2, size * 1.8, size, 0xefe2c4, detail));
  }
  for (const z of low ? [-1.9] : [-2.9, -1.8]) {
    for (let x = -87.3; x < -75.9; x += low ? 1.7 : 1.05) {
      goods.push(...loaf(x, 2.42, z, 0.62 + 0.4 * rng(), 0.6, 0.36 + 0.16 * rng(), CRUSTS[Math.floor(rng() * 4)] ?? CRUSTS[0], detail));
    }
  }
  const lamps: BufferGeometry[] = [2.45, 4.65].map((y) => glowing(only(block(-101.4, -97.4, y, y + 0.9, -10.5, -10.48, 0xffffff), 'front'), [0.95, 0.32, 0.07]));
  for (const [x, z] of [[-99, -4], [-85.8, -2.8], [-81.6, -2.8], [-77.6, -2.8], [-77.6, -9.8]] as const) {
    const { solid, light } = pendant(x, 6.5, z, 0.62, room.ceiling, 0xd9cdb4, WARM, detail);
    goods.push(...solid);
    lamps.push(light);
  }
  interior(shop, room, [1.14, 0.92, 0.66], goods, lamps);
  picture(shop, [-92.4, -80.4, 0.6, 7.2], room.backZ + 0.1, loaves, { px: 44, glow: 0.85 });
  turned(shop, 270, [RIGHT - 0.05, 0, 0], (side) => {
    picture(side, [-13.6, -1.6, 0.6, 7.2], 0, loaves, { size: [12, 6.6], px: 44, glow: 0.8 });
  });
}

const BAKED = wallAd('焼きたてパン', '毎朝 七時から', '#d6c4a0', 'rgba(116,66,36,.85)', 'rgba(168,60,42,.8)');

export function bakery(shop: Shop): void {
  const { parts, low } = shop;
  sides(shop, LOTS.bakery, top, 'stucco', MORTAR);
  front(shop);
  inside(shop);

  storey(shop, 'stucco', [x0, x1, UPSTAIRS, top - 0.16], MORTAR, SILVER, [
    { hole: [-101, -94.6, FLOOR + 0.15, FLOOR + 6.7], pane: drapes('#b9a58a') }, { hole: [-92, -89, FLOOR + 3, FLOOR + 6.3], pane: blinds },
    { hole: [-81.4, -76.6, FLOOR + 2, FLOOR + 6.5], pane: lace },
  ]);
  balcony(shop, { span: [-102.2, -86.6], y: FLOOR, out: 3.4, fence: 'wall', color: MORTAR, slab: 0xc9c1b0 });
  washing(shop, [-101, -94], FLOOR + 6.3, 2.3, washFamily);
  futon(shop, -90.6, FLOOR + 3.62, 3.24, 3.3, quilt('#dfe4e6', '#8fa9c4'));
  airUnit(shop, [-84.2, FLOOR + 1, 0], true);
  blade(shop, { x: -103.3, y: 12.7, width: 1.9, height: 4.6, paint: breadBlade, frame: 0x4a2c18 });
  downpipe(shop, x1 - 0.5, [0.2, top - 0.5], 0xa3947a);
  meters(shop, -74.5, 4.5, 1);

  // 朝南的側牆：太陽整天照著，褪了色的大字與兩扇窗。
  turned(shop, 270, [x0, 0, 0], (side) => {
    plaque(side, [12, 5.4], [-9.4, 17.9, 0.06], BAKED, 30);
    aluWindow(side, { hole: [-24, -20.6, 15.4, 18.8], pane: frosted }, SILVER, true);
    aluWindow(side, { hole: [-35.4, -30, 15, 19], pane: lace }, SILVER, true);
    if (!low) {
      side.parts.stains.push(stain(-20, 36, top - 0.3, 16, 7, 0, 91));
    }
  });

  // 屋頂：樓梯的小屋。
  const deck = flatRoof(shop, LOTS.bakery, 0x9a968a, 1.4);
  const [left, right, back, near, tall] = [-97, -89, -35, -26, deck + 7];
  parts.stucco.push(only(block(left, right, deck, tall, back, near, MORTAR), 'front', 'back', 'left', 'right'));
  parts.stone.push(block(left - 0.4, right + 0.4, tall, tall + 0.35, back - 0.4, near + 0.7, 0xa9a59a));
  parts.enamel.push(slab(-94.4, -91.4, deck, deck + 6.2, near, near + 0.1, 0x7f8f94));
  antenna(shop, -80, deck, -12, 6);

  // 人行道上：黑板、裝麵包的木箱、兩盆橄欖樹。
  easel(shop, -87.4, 1.7, 235, [1.9, 2.7], breadMenu, CARAMEL);
  tree(shop, -102.4, 1.05, 5.8, 0xd3cab6, 0x8f9f78);
  parts.matte.push(crate(-83.6, -78.8, 1.1, 1.24, 0.35, 1.75, 0xb98d5a), ...[-83.4, -79.2].map((x) => crate(x, x + 0.2, 0, 1.1, 0.4, 1.7, 0xa57a48)));
  for (const x of low ? [-82.4] : [-82.7, -80]) {
    parts.matte.push(crate(x - 0.85, x + 0.85, 1.24, 1.62, 0.5, 1.6, 0xc9a266), only(block(x - 0.76, x + 0.76, 1.6, 1.64, 0.6, 1.5, shade(0xc9a266, 0.4)), 'up'));
  }
  pot(shop, -94.3, 0.75, { radius: 0.5, height: 0.8, color: 0xb0704a, leaf: 0x5f7d42, bush: [0.68, 0.5], petals: [0xf0c94e, 0xf6e7a8], heads: 14 });
  pot(shop, -76.4, 0.8, { radius: 0.46, height: 0.74, color: 0x7f8c86, leaf: 0x56753c, bush: [0.6, 0.5], petals: [0xe26a86, 0xf3b9c8], eye: 0xf6dc7a, heads: 13 });
}
