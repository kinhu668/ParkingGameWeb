// 5-2「花屋 はなむら」：白灰泥、褐色瓦屋頂的兩層樓。整個一樓敞開著，一桶一桶的花分三階一路擺到人行道上，
// 店裡是冷藏櫃與包花的檯子；樓上的窗台也種著花，屋頂上一座太陽能熱水器。座標見 riverShopsKit.ts。
import type { BufferGeometry } from 'three';
import { createRng } from '../core/rng';
import { item, pick, type Room } from './interiorKit';
import { clothAwning, flowerBush, type Span } from './mainSouthKit';
import { wallSign } from './neonSigns';
import { roller, shade } from './partShapes';
import { pendant, person } from './plazaInterior';
import { crate, rail, slab } from './plazaStores';
import { BRONZE, downpipe, flowerRail, interior, LOTS, meters, picture, plaque, pot, roundBlade, sashes, storey, tree, turned, WARM, type Shop } from './riverShopsKit';
import { bouquets, drapes, frosted, lace } from './riverShopsPanes';
import { gableRoof, sides, solarHeater } from './riverShopsRoofs';
import { festival, floristBoard, flowerDisc, tag } from './riverShopsSigns';
import { gooseneck, tube, wall } from './storefrontKit';

const { x0, x1, eave: EAVE } = LOTS.florist;
const [PLASTER, FOREST, KAWARA, PINE] = [0xddd6c6, 0x35533f, 0x7d5a4a, 0xa98a62];
const [LEFT, RIGHT, HEAD, UPSTAIRS] = [-72.6, -48.4, 8.6, 11.9];

interface Flower {
  readonly petals: readonly number[];
  readonly eye?: number;
  readonly size: number;
  readonly heads: number;
  readonly leaf: number;
  /** 花叢的半高。 */
  readonly tall: number;
}
/** 鬱金香、瑪格麗特、玫瑰、向日葵、康乃馨、飛燕草、滿天星、桔梗、尤加利葉。 */
const FLOWERS: readonly Flower[] = [
  { petals: [0xd8303c, 0xe2505a], size: 0.13, heads: 13, leaf: 0x6a9050, tall: 0.46 }, { petals: [0xf4f1e6], eye: 0xf0c23a, size: 0.12, heads: 15, leaf: 0x5a7f42, tall: 0.42 },
  { petals: [0xf0a4b8, 0xf6c3d0], size: 0.13, heads: 14, leaf: 0x4f7440, tall: 0.44 }, { petals: [0xf0b52a], eye: 0x5a3418, size: 0.19, heads: 8, leaf: 0x557a3a, tall: 0.6 },
  { petals: [0xe87a9a, 0xf4d3dc], size: 0.11, heads: 16, leaf: 0x7f9a7a, tall: 0.42 }, { petals: [0x6f63b4, 0x8f86cc], size: 0.09, heads: 20, leaf: 0x5f8048, tall: 0.66 },
  { petals: [0xf6f4ee], size: 0.055, heads: 30, leaf: 0x8fa27c, tall: 0.44 }, { petals: [0xf2d23e, 0xf7e27a], size: 0.13, heads: 13, leaf: 0x6a9050, tall: 0.46 },
  { petals: [0xe9813a, 0xf0a25a], size: 0.13, heads: 13, leaf: 0x557a3a, tall: 0.44 }, { petals: [], size: 0, heads: 0, leaf: 0x86a596, tall: 0.62 },
];

/** 一排三階的花桶：前面的矮、後面的高；每一桶一種花，掛著小價牌。 */
function tiers(shop: Shop, [left, right]: Span, seed: number): void {
  const { parts, options, low } = shop;
  const rng = createRng(seed);
  let last = -1;
  for (const [y, z] of [[0.02, 2.75], [0.72, 1.85], [1.42, 0.95]] as const) {
    if (y > 0.1) {
      parts.matte.push(crate(left - 0.1, right + 0.1, y - 0.14, y, z - 0.48, z + 0.46, PINE), slab(left, right, 0, y - 0.14, z + 0.3, z + 0.36, shade(PINE, 0.7)));
    }
    const count = Math.round((right - left) / (low ? 2.1 : 1.14));
    for (let index = 0; index < count; index += 1) {
      // 隔壁兩桶不會是同一種。
      last = (last + 1 + Math.floor(rng() * (FLOWERS.length - 1))) % FLOWERS.length;
      const flower = FLOWERS[last] ?? FLOWERS[0];
      const x = left + ((right - left) * (index + 0.5)) / count + 0.12 * (rng() - 0.5);
      const [radius, tall] = [0.36 + 0.07 * rng(), 0.78 + 0.22 * rng()];
      const pail = pick(rng, [0xaab2b0, 0x9aa4a4, 0x3f5a4a, 0xd9d5c8, 0x59646a], 0xaab2b0);
      parts.metal.push(tube(radius, radius * 0.76, tall, x, y, z, pail, low ? 5 : 11));
      if (flower !== undefined) {
        const { tall: high, ...kind } = flower;
        flowerBush(parts, { ...kind, at: [x, y + tall + high * 0.62, z], radii: [0.5, high, 0.46], cards: low ? 6 : 11 }, options.detail, rng);
      }
      if (rng() < 0.45) {
        plaque(shop, [0.62, 0.36], [x, y + 0.52, z + radius + 0.05], pick(rng, PRICES, PRICES[0]), 64);
      }
    }
  }
}
const PRICES = [tag('300円', '#fffbea', '#2f5636'), tag('450円', '#fffbea', '#b3304a'), tag('本日 200円', '#f3c94a', '#7a2a1e')] as const;

/** 敞開的店面：只有上面一排氣窗，兩旁是收起來的摺疊門；雨棚與店招。 */
function front(shop: Shop): void {
  const { parts, options, low } = shop;
  const z = -0.7;
  parts.stucco.push(wall([x0, x1, 0, UPSTAIRS], 0, PLASTER, [[LEFT, RIGHT, 0, HEAD]], 0.95));
  sashes(shop, z, low ? [LEFT + 0.1, -65.9, -59.3, RIGHT - 0.1] : [LEFT + 0.1, -69.3, -65.9, -62.6, -59.3, -55.7, -52.1, RIGHT - 0.1], [7.1, HEAD - 0.06], FOREST, 0.18);
  for (const x of [LEFT + 0.15, LEFT + 0.42, RIGHT - 0.42, RIGHT - 0.15]) {
    turned(shop, 270, [x, 0, z + 0.2], (side) => {
      sashes(side, 0, [0.06, 2.5], [0.14, 1.6, 6.95], FOREST, 0.2, 0.14);
    });
  }
  for (const x of [-65.9, -59.3]) {
    parts.trim.push(slab(x - 0.14, x + 0.14, 0, 7.1, z - 0.14, z + 0.14, FOREST));
  }
  wallSign(shop, [x0 + 1, x1 - 1, 9.55, 11.6], [0, 0.3], floristBoard, { glow: 1, px: 42, frame: FOREST });
  for (const x of low ? [-67, -54] : [-69, -60.5, -52]) {
    gooseneck(parts, x, 12.05, 0.02, true, options.detail);
  }
  const cloth = { valance: 0.66, stripe: 2.3, colors: [0x5f8a5a, 0xeee9da], scalloped: false } as const;
  clothAwning(parts, { ...cloth, x0: x0 + 0.4, x1: x1 - 0.4, wall: [9.45, 0.03], edge: [8.4, 3.2] }, options.detail);
}

function inside(shop: Shop): void {
  const { options: { detail }, low } = shop;
  const room: Room = { x0: LEFT, x1: RIGHT, frontZ: -0.95, backZ: -13, ceiling: 9, floorColor: 0x8f887a, wallColor: 0xb9c2a8, ceilingColor: 0xc4c1ae };
  const goods: BufferGeometry[] = [
    // 包花的檯子：包裝紙一捲一捲立在後面。
    item(-59, -51.4, 0, 3, -9.2, -7, PINE), item(-59.2, -51.2, 3, 3.16, -9.4, -6.8, 0x7d5d3a), item(-58.4, -56.4, 3.16, 3.24, -8.6, -7.4, 0xe9dcc0),
    ...[0xd9a3ae, 0xc9b27a, 0x8fa894, 0xe6e0d0].map((color, index) => roller(0.16, 1.7, -53, 3.34 + (index % 2) * 0.3, -8.8 + index * 0.33, color)),
    item(-72, -65, 0, 0.9, -9, -4, 0x8a7350),
    ...person(-55.6, -10.4, { coat: 0xe4dfd0, apron: FOREST }, detail), ...person(-62.6, -5.2, { coat: 0xc9a36a, away: true }, detail),
  ];
  const lamps: BufferGeometry[] = [];
  for (const [x, z] of [[-69, -5], [-62.4, -7.5], [-57.4, -7.6], [-52.8, -7.6]] as const) {
    const { solid, light } = pendant(x, 6.8, z, 0.6, room.ceiling, FOREST, WARM, detail);
    goods.push(...solid);
    lamps.push(light);
  }
  interior(shop, room, [1, 0.94, 0.78], goods, lamps);
  picture(shop, [-71.8, -61.2, 0.5, 7.4], room.backZ + 0.1, bouquets, { px: 46, glow: 0.8 });
  picture(shop, [-59.4, -48.8, 3.4, 7.8], room.backZ + 0.1, bouquets, { size: [10.6, 6.9], px: 46, glow: 0.66 });
  turned(shop, 270, [RIGHT - 0.05, 0, 0], (side) => {
    picture(side, [-12.2, -1.6, 0.5, 7.4], 0, bouquets, { px: 46, glow: 0.8 });
  });
  if (!low) {
    picture(shop, [-65.4, -63.8, 3.9, 6.2], -1.2, festival, { size: [1.6, 2.3], px: 64, glow: 0.6 });
  }
}

export function florist(shop: Shop): void {
  const { parts, low } = shop;
  sides(shop, LOTS.florist, EAVE, 'stucco', PLASTER);
  front(shop);
  inside(shop);
  tiers(shop, [-72.2, -66.4], 0xf1);
  tiers(shop, [-58.9, -48.8], 0xf2);

  const [sill, head] = [14.2, 18.2];
  storey(shop, 'stucco', [x0, x1, UPSTAIRS, EAVE], PLASTER, BRONZE, [
    { hole: [-71.8, -66.6, sill, head], pane: lace }, { hole: [-64.6, -62.6, sill + 1.2, head], pane: frosted }, { hole: [-55.6, -50.2, sill, head], pane: drapes('#a9b39a') },
  ]);
  parts.matte.push(rail(x0, x1, UPSTAIRS + 0.1, UPSTAIRS + 0.4, 0, 0.14, 0x6a5040));
  flowerRail(shop, [-72.1, -66.3], sill - 0.3, [0xd8453f, 0xf0a4b8, 0xf4f1e6]);
  flowerRail(shop, [-55.9, -49.9], sill - 0.3, [0x7f72c0, 0xf4f1e6, 0xe87a9a]);
  roundBlade(shop, -59.6, 15.6, 1.65, flowerDisc, 0x2a4032);
  for (const x of [x0 + 0.4, x1 - 0.35]) {
    downpipe(shop, x, [0.2, EAVE - 0.5], 0x6f5446);
  }
  const roof = { eave: EAVE, out: 1.9 };
  gableRoof(shop, LOTS.florist, { ...roof, color: KAWARA, board: 0x5a4334, skin: 'stucco', wall: PLASTER });
  // 屋面多斜：從簷口到屋脊（gableRoof 的屋脊在 z = −20、比 top 低 0.8）。
  const rise = (LOTS.florist.top - 0.8 - roof.eave) / (20 + roof.out);
  solarHeater(shop, -55, roof.eave + (roof.out + 5) * rise, -5, Math.atan(rise));

  meters(shop, -47.95, 4.4, 1);
  tree(shop, -60.1, 1.1, 5.6, 0x9a5a3c, 0x7f9a5c);
  pot(shop, -65.6, 0.9, { radius: 0.5, height: 0.8, color: 0xd9d2c0, leaf: 0x5f7f44, bush: [0.72, 0.55], petals: [0x6f8fd0, 0x9fb4e4], heads: 15, size: 0.12 });
  if (!low) {
    // 澆花的水壺。
    parts.metal.push(tube(0.3, 0.34, 0.62, -64.9, 0, 2.5, 0x5f8a78, 10), tube(0.05, 0.05, 0.5, -64.9, 0.62, 2.5, 0x4a6f60, 5));
  }
}
