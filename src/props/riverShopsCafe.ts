// 5-2「珈琲 かわべ」：玩家一開始在左邊看到的第一間店。磚紅的小磚、黑鐵窗框、一整條黑底金字的店招、墨綠的雨棚；
// 摺疊的玻璃門開了兩扇，看得到吧台、咖啡機、蛋糕櫃與一排吊燈。座標見 riverShopsKit.ts。
import type { BufferGeometry } from 'three';
import { item, turned as lathe, type Room } from './interiorKit';
import { clothAwning, type Span } from './mainSouthKit';
import { airUnit } from './neonKit';
import { wallSign } from './neonSigns';
import { bar, only, shade } from './partShapes';
import { pendant, person } from './plazaInterior';
import { rail, slab } from './plazaStores';
import { BLACK, downpipe, easel, flowerRail, interior, LOTS, picture, plaque, pot, roundBlade, sashes, storey, terrace, tree, turned, WARM, type Shop } from './riverShopsKit';
import { cakes, cups, drapes, lace, parlour, plants } from './riverShopsPanes';
import { antenna, flatRoof, sides, tank } from './riverShopsRoofs';
import { cafeBoard, cafeDisc, cafeMenu, festival, OPEN_NOW } from './riverShopsSigns';
import { gooseneck, wall } from './storefrontKit';

const { x0, x1, top } = LOTS.cafe;
const [BRICK, BAND, GREEN, OAK, WALNUT] = [0xb0644c, 0xc48a6c, 0x33473f, 0xb0834f, 0x5d3f2a];
/** 一樓的開口與它的頂；二樓的牆從哪裡開始。 */
const [LEFT, RIGHT, HEAD, UPSTAIRS] = [-45.9, -16.1, 8.85, 12.4];

/** 窗、門、開著的摺疊門，店招與雨棚。 */
function front(shop: Shop): void {
  const { parts, options, low } = shop;
  const [z, above] = [-0.75, [6.95, HEAD - 0.08]];
  parts.brick.push(wall([x0, x1, 0, UPSTAIRS], 0, BRICK, [[LEFT, RIGHT, 0, HEAD]], 0.95));
  // 左邊：矮牆上的大窗，窗裡是一條吧台。
  parts.brick.push(rail(LEFT, -36.6, 0, 1.9, -0.95, -0.35, BRICK));
  parts.stone.push(slab(LEFT, -36.55, 1.9, 2.05, -0.95, -0.2, 0x9b958a));
  sashes(shop, z, [-45.8, -42.75, -39.7, -36.65], [2.12, 6.95, HEAD - 0.08], BLACK);
  // 門：胡桃木的框、黃銅把手。
  sashes(shop, z, [-36.35, -32.9], [0.35, 6.85], WALNUT, 0.5, 0.2);
  parts.matte.push(rail(-36.35, -32.9, 0.1, 1.2, z - 0.1, z + 0.12, WALNUT));
  parts.metal.push(slab(-33.12, -33.02, 2.7, 4.3, z + 0.16, z + 0.28, 0xb8924a));
  sashes(shop, z, [-36.55, -32.7], above, BLACK);
  plaque(shop, [1.2, 0.5], [-34.6, 4.9, z + 0.13], OPEN_NOW);
  // 右邊：六扇摺疊門，中間兩扇推開了，立在兩旁。
  const leaf = [0.14, 1.15, 6.85];
  sashes(shop, z, [-32.55, -29.85, -27.1], leaf, BLACK, 0.16);
  sashes(shop, z, [-21.6, -18.85, -16.2], leaf, BLACK, 0.16);
  sashes(shop, z, [-32.55, -29.85, -27.1, -24.35, -21.6, -18.85, -16.2], above, BLACK, 0.14);
  for (const x of [-27, -21.7]) {
    turned(shop, 270, [x, 0, z + 0.1], (side) => {
      sashes(side, 0, [0.06, 2.6], leaf, BLACK, 0.16, 0.14);
    });
  }
  wallSign(shop, [x0 + 0.6, x1 - 0.6, 9.62, 12.12], [0, 0.34], cafeBoard, { glow: 1, px: 48, frame: BLACK });
  for (const x of low ? [-40, -22] : [-42, -34.7, -27.3, -20]) {
    gooseneck(parts, x, 12.55, 0.02, true, options.detail);
  }
  const [edgeY, edgeZ] = [8.4, 3.3];
  const cloth = { valance: 0.62, stripe: 2.6, colors: [GREEN, shade(GREEN, 1.06)], scalloped: false } as const;
  clothAwning(parts, { ...cloth, x0: x0 + 0.5, x1: x1 - 0.5, wall: [9.55, 0.03], edge: [edgeY, edgeZ] }, options.detail);
  for (const x of [x0 + 0.62, (x0 + x1) / 2, x1 - 0.62]) {
    parts.trim.push(only(bar([x, edgeY - 0.1, 0], [x, edgeY - 0.06, edgeZ], 0.08, BLACK), 'left', 'right', 'down'));
  }
}

/** 店裡：後面是吧台與杯架，靠街是兩張桌子，頭頂一排墨綠的吊燈。 */
function inside(shop: Shop): void {
  const { options: { detail }, low } = shop;
  const room: Room = { x0: LEFT, x1: RIGHT, frontZ: -0.95, backZ: -14.5, ceiling: 9.1, floorColor: 0x9d7850, wallColor: 0xd3bf9f, ceilingColor: 0xc2ae8c };
  const [back, steel] = [room.backZ, 0xc4c8c6];
  const goods = [
    // 牆的下半是墨綠的木板；吧台、咖啡機、磨豆機、蛋糕櫃。
    item(LEFT, RIGHT, 0, 3.3, back, back + 0.1, 0x3d5a4e),
    item(-44.5, -31.2, 0, 3.35, -11, -9, WALNUT), item(-44.6, -31.1, 3.35, 3.55, -11.2, -8.8, OAK),
    item(-40.4, -37.4, 3.55, 5.1, -10.8, -9.4, steel), item(-40.2, -37.6, 3.55, 4.2, -9.4, -9, 0x3a3d3c), item(-40.4, -37.4, 5.1, 5.5, -10.6, -9.6, 0x8c2f24),
    lathe([[0.32, 3.55], [0.32, 4.3], [0.2, 4.4], [0.42, 5.2], [0.02, 5.25]], -36.3, -10, 0x2b2e2e, low ? 5 : 9),
    lathe([[0.3, 3.55], [0.34, 3.9], [0.1, 4.2], [0.24, 4.9], [0.02, 4.95]], -34.6, -9.8, 0xd9c9a4, low ? 5 : 9),
    item(-30.6, -24.6, 0, 1.35, -10.6, -8.5, WALNUT), item(-30.7, -24.5, 4.1, 4.25, -10.7, -8.4, 0xdfe2de),
    // 窗邊的長條桌、靠街的兩張桌子與椅子。
    item(LEFT, -36.7, 2.95, 3.12, -2.5, -1.05, OAK),
    ...[-24.3, -18.6].flatMap((x) => [
      item(x - 1.1, x + 1.1, 2.35, 2.47, -6, -4, OAK), item(x - 0.1, x + 0.1, 0, 2.35, -5.1, -4.9, 0x33302c),
      item(x + 1.4, x + 2.6, 1.4, 1.52, -5.6, -4.4, WALNUT), item(x + 2.5, x + 2.62, 1.52, 3, -5.6, -4.4, WALNUT),
    ]),
    ...person(-35.6, -12.4, { coat: 0xe3ddd0, apron: 0x33473f }, detail),
    ...person(-41.2, -3.4, { coat: 0x7a8fa3, seat: 2.4, away: true }, detail),
    ...person(-26.4, -5.3, { coat: 0x566b80, hair: 0x4a3020, seat: 1.5 }, detail),
  ];
  const lamps: BufferGeometry[] = [];
  for (const x of low ? [-42, -34, -24, -18] : [-43.5, -39.5, -35.5, -31, -26.5, -22, -18]) {
    const { solid, light } = pendant(x, 6.7, x < -30 ? -8.6 : -5, 0.55, room.ceiling, 0x3f5a4e, WARM, detail);
    goods.push(...solid);
    lamps.push(light);
  }
  interior(shop, room, [1.15, 0.94, 0.7], goods, lamps);
  picture(shop, [-30.5, -24.7, 1.4, 4.1], -8.48, cakes, { px: 48, glow: 1 });
  picture(shop, [-44.6, -33, 4.4, 8.4], back + 0.12, cups, { px: 40 });
  picture(shop, [-31.4, -28.8, 4.6, 8], back + 0.12, cafeMenu, { size: [1.7, 2.2], px: 72 });
  picture(shop, [-23.4, -20.9, 4.4, 8], back + 0.12, festival, { size: [1.6, 2.3], px: 64, glow: 0.55 });
  turned(shop, 270, [RIGHT - 0.04, 0, 0], (side) => {
    picture(side, [back, -1, 0, room.ceiling], 0, parlour('#c9b08a', '#3b574b', '#4a3020'), { px: 40, glow: 0.72 });
  });
}

export function cafe(shop: Shop): void {
  const { parts, low } = shop;
  sides(shop, LOTS.cafe, top, 'brick', BRICK);
  front(shop);
  inside(shop);

  // 二樓：四扇窗，兩扇外面有花架；一塊圓的招牌掛在中間。
  const [sill, head] = [14.5, 18.9];
  const windows: readonly Span[] = [[-45, -40.4], [-38, -33.4], [-27.2, -22.6], [-20.8, -16.6]];
  const panes = [lace, plants, drapes('#8c9a86'), lace];
  storey(shop, 'brick', [x0, x1, UPSTAIRS, top - 0.16], BRICK, BLACK, windows.map(([a, b], index) => ({ hole: [a, b, sill, head], pane: panes[index] ?? lace })));
  parts.brick.push(rail(x0, x1, UPSTAIRS + 0.05, UPSTAIRS + 0.45, 0, 0.14, BAND), rail(x0, x1, 20.2, 20.6, 0, 0.12, BAND));
  flowerRail(shop, [-38.3, -33.1], sill - 0.3, [0xd8453f, 0xe8737a, 0xd8453f]);
  flowerRail(shop, [-21.1, -16.3], sill - 0.3, [0xf0b4c4, 0xf7dbe2, 0xd8453f]);
  roundBlade(shop, -30.3, 15.9, 1.7, cafeDisc, BLACK);
  downpipe(shop, x1 - 0.4, [0.2, top - 0.4], 0x5a4038);

  const deck = flatRoof(shop, LOTS.cafe, 0x8a9c8c, 1.7);
  tank(shop, -22, -26, deck);
  antenna(shop, -38, deck, -14, 6.5);
  for (const x of [-42.5, -39.3]) {
    airUnit(shop, [x, deck, -6], false);
  }

  // 人行道上：兩張露天座、黑板、兩棵樹與幾盆花。
  const wood = { top: OAK, seat: 0x7d5232, iron: BLACK };
  terrace(shop, -41, 2.15, { ...wood, petals: 0xf2b7c6 });
  terrace(shop, -24.4, 2.3, { ...wood, petals: 0xe9d26a });
  easel(shop, -31.3, 2, 235, [1.9, 2.75], cafeMenu, WALNUT);
  tree(shop, -45.9, 1.1, 6.6, 0x4a4d4c, 0x7d9152);
  tree(shop, -19.3, 1.05, 6.2, 0xb9b2a2, 0x8a9a5c);
  pot(shop, -37.5, 0.9, { radius: 0.5, height: 0.8, color: 0xa9603f, leaf: 0x5f7d42, bush: [0.68, 0.5], petals: [0xe26a86, 0xf3b9c8], eye: 0xf6dc7a, heads: 14 });
  pot(shop, -32, 0.7, { radius: 0.42, height: 0.7, color: 0xd8d2c4, leaf: 0x6d8a4c, bush: [0.55, 0.45], petals: [0xf4f0e4, 0xf0c94e], heads: 12 });
  if (!low) {
    pot(shop, -38.8, 0.75, { radius: 0.38, height: 0.6, color: 0x7f8c86, leaf: 0x47653a, bush: [0.5, 0.6], cards: 12 });
  }
}
