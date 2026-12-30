// 4-5 餐廳街北排：裁縫店（TAILOR），窄而高的一棟義大利式紅磚樓。樓上三扇高圓拱窗戴著石頭的窗罩，屋簷是成對的托座與中間一個弧形的山頭；
// 樓下是墨黑色、金字的木店面，櫥窗裡站著穿西裝的人台。單位是英尺；朝 +Z 做，本地的 x 就是基地的 x。
import { Vector3, type BufferGeometry } from 'three';
import { turned } from './alleyKit';
import { archCasing, chimney, COMMON_BRICK, cornice, dentils, display, fascia, flat, LAMP_OUT, LAMP_UP, massOf, sill, stairDoor, transom, type Home, type House } from './diningKit';
import { chunk, counter, pendantRow, shelving } from './diningRoomKit';
import { archHead } from './mainSouthKit';
import { cutout, oval, rim, type Shop } from './nightNorthKit';
import { chamber, crate, emptyRoom, furnish, panelDoor, post, rail, round, slab, spread, type Room } from './nightSouthKit';
import { bracket } from './northKit';
import { block, only, polygons, shade } from './partShapes';
import type { Spot } from './plazaStores';
import { facade, footing, ring, roof } from './publicStreetKit';
import { downspout, panel, type Opening } from './storefrontKit';

const [X0, X1, TOP] = [-26, 0, 28.6];
const BRICK = 0x8f4f3b;
const STONE = 0xc4b799;
const PAINT = 0x20262a;
const GOLD = 0xdccfae;
const FRONT: Spot = [-24.8, -10];
const DOOR: Spot = [-9.4, -5.6];
const STAIR: Spot = [-4.6, -1.2];
const HEAD = 11;
const mass = massOf(X0, X1, TOP);
const CLOTHS = [0x2f3a4c, 0x5a4a3a, 0x7a7468, 0x3a4438, 0x6a2f2f, 0x8a7a5a, 0x4a4650, 0xb0a48a] as const;

/** 穿著西裝外套的人台：木頭的立柱、有腰身的上身，前面是襯衫、領帶與翻領。 */
function dummy({ solid, sides }: Room, x: number, z: number, cloth: number, tie: number): void {
  const body = (geometry: BufferGeometry): BufferGeometry => geometry.scale(1, 1, 0.66).translate(x, 3.1, z);
  const at = (u: number, v: number, out: number): Vector3 => new Vector3(x + u, 3.1 + v, z + out);
  solid.push(
    turned([[0.6, 0], [0.5, 0.1], [0.06, 0.2], [0.06, 3.1]], x, 0, z, 0x5a3a24, sides),
    body(turned([[0.02, 0], [0.62, 0.02], [0.6, 0.3], [0.5, 0.85], [0.64, 1.55], [0.7, 1.95], [0.56, 2.2], [0.17, 2.36]], 0, 0, 0, cloth, sides + 4)),
    turned([[0.17, 0], [0.16, 0.3], [0.05, 0.36], [0.05, 0.46], [0.01, 0.46]], x, 5.4, z, 0xb8925c, sides),
    ...[-1, 1].map((side) => turned([[0.12, 0], [0.18, 0.4], [0.19, 1.3], [0.1, 1.62]], 0, 0, 0, shade(cloth, 0.86), 7).rotateZ(side * 0.1).translate(x + side * 0.74, 3.5, z)),
    // 由後往前：襯衫、領帶、兩片翻領、釦子。
    polygons([[at(0, 1, 0.45), at(0.26, 2.16, 0.3), at(-0.26, 2.16, 0.3)]], 0xe0dccf),
    polygons([[at(0, 1.05, 0.47), at(0.07, 1.3, 0.455), at(0.05, 2.06, 0.34), at(-0.05, 2.06, 0.34), at(-0.07, 1.3, 0.455)]], tie),
    ...[-1, 1].map((side) => polygons([[at(0, 0.98, 0.475), at(side * 0.42, 1.72, 0.44), at(side * 0.24, 2.18, 0.32), at(side * 0.1, 1.7, 0.43)]], shade(cloth, 1.35), new Vector3(x, 4.6, z - 3))),
  );
}

function interior({ parts, options }: Shop): void {
  const room = emptyRoom(options, 0x7a11);
  const { solid, low, rng } = room;
  const [back, ceiling] = [-14, 11.6];
  chamber(room, [X0 + 0.6, -5.2, 0, ceiling], [back, -0.75], 0x6d4c34, 0x94785a, 0xc4b89a);
  // 後牆的布架：一捲一捲的布，露出圓圓的布頭。
  const [from, to] = [-24.6, -7];
  const shelves = [1, 2.5, 4, 5.5, 7];
  shelving(room, [from, to], shelves, 8.6, [back, back + 1.5], 0x5a3c26);
  for (const y of low ? [2.5, 5.5] : shelves) {
    for (const x of spread(from + 0.5, to - 0.5, low ? 7 : 19)) {
      const [radius, cloth] = [0.3 + 0.08 * rng(), CLOTHS[Math.floor(rng() * CLOTHS.length)] ?? 0x5a4a3a];
      solid.push(round(x, y + radius, back + 1.42, radius, cloth, low ? 5 : 9), round(x, y + radius, back + 1.44, radius * 0.26, 0xb8a27c, 5));
    }
  }
  counter(room, [-21, -10.6], [-9.6, -7], 3, 0x5d412c, 0xa27a4e);
  solid.push(chunk(-19.6, -15.4, 3, 3.12, -9.2, -7.4, 0x3a4a5a), chunk(-14.4, -13, 3, 3.24, -9, -7.8, 0x8a7a5a), slab(-24.9, -24.5, 1, 7.4, -6.6, -4, 0x8a6238));
  // 櫥窗：三個人台、一疊折好的布、帽架。
  solid.push(crate(FRONT[0] + 0.1, FRONT[1] - 0.1, 0, 1.9, -3.4, -0.7, 0x4a3324));
  for (const [x, cloth, tie] of [[-22.4, 0x37455c, 0x8a2f2f], [-17.4, 0x6f6a5e, 0x2f4a3f], [-12.4, 0x7a5638, 0xc8a24a]] as const) {
    const stand = emptyRoom(options, 5);
    dummy(stand, x, -2, cloth, tie);
    solid.push(...stand.solid.map((piece) => piece.translate(0, 1.5, 0)));
  }
  for (const [index, x] of (low ? [-20] : [-20, -14.9]).entries()) {
    for (let fold = 0; fold < 4; fold += 1) {
      solid.push(chunk(x - 0.8 + 0.04 * fold, x + 0.8 - 0.05 * fold, 1.9 + fold * 0.2, 2.08 + fold * 0.2, -2.1, -1.1, CLOTHS[(index * 3 + fold * 2) % CLOTHS.length] ?? 0x5a4a3a));
    }
  }
  const lamps = [-22, -17.4, -12.8, -8];
  pendantRow(room, lamps, 9.4, -4.6, 0.42, ceiling, 0x2a2f33, [3.4, 2.1, 0.9]);
  furnish(parts, room, [
    ...lamps.map((x) => ({ at: [x, 8.8, -3.6] as const, light: [1.9, 1.2, 0.56] as const, reach: 4.6 })),
    { at: [-16, 7, back + 3], light: [1.5, 0.92, 0.42], reach: 6 },
  ]);
}

/** 石頭的窗罩：半圓的外圈、拱心石、兩側往下掛的短腳與腳底的小托座。 */
function hood(shop: Shop, [x0, x1]: Spot, spring: number, crown: number): void {
  const { parts } = shop;
  const [a, b] = [x0 - 0.06, x1 + 0.06];
  parts.stone.push(ring(shop, [a, b], [spring, crown], 0.6, 0.42, [STONE, shade(STONE, 1.05), shade(STONE, 0.95)], [15, 5]));
  for (const x of [a - 0.6, b]) {
    parts.stone.push(slab(x, x + 0.6, spring - 1.2, spring, 0, 0.42, STONE), slab(x - 0.06, x + 0.66, spring - 1.5, spring - 1.2, 0, 0.5, shade(STONE, 0.9)));
  }
  const middle = (x0 + x1) / 2;
  parts.stone.push(polygons([[new Vector3(middle - 0.26, crown - 0.16, 0.56), new Vector3(middle + 0.26, crown - 0.16, 0.56), new Vector3(middle + 0.4, crown + 0.98, 0.62), new Vector3(middle - 0.4, crown + 0.98, 0.62)]], shade(STONE, 1.08)), only(block(middle - 0.33, middle + 0.33, crown - 0.16, crown + 0.98, 0, 0.58, shade(STONE, 0.96)), 'left', 'right', 'up', 'down'));
}

function upstairs(shop: Shop): void {
  const { parts, low } = shop;
  const [y0, spring, crown, half] = [15.9, 21.3, 22.95, 1.65];
  const xs = [-21.1, -13, -4.9];
  parts.brick.push(facade(shop, [X0, X1, 14.4, 25], BRICK, xs.map((x): Opening => [x - half, x + half, y0, crown]), 0.42));
  const lives: readonly Home[] = ['blind', 'dark', 'lamp'];
  for (const [index, x] of xs.entries()) {
    const span: Spot = [x - half, x + half];
    flat(shop, { hole: [...span, y0, crown], life: lives[index] ?? 'dark', frame: 0x4a3a30, columns: 2, tint: [1, 0.93, 0.82], ...(index > 0 ? { curtain: 0xb8a888 } : {}) });
    if (!low) {
      parts.brick.push(archHead(span, spring, crown, 0, 0.42, BRICK, 13));
      parts.trim.push(archCasing([span[0] + 0.1, span[1] - 0.1], [spring - 0.02, crown - 0.08], 0.2, -0.3, 0x4a3a30, 13));
    }
    hood(shop, span, spring, crown);
    parts.stone.push(sill(shop, span, y0, STONE, 0.4), ...[-1.3, 1.3].map((dx) => slab(x + dx - 0.2, x + dx + 0.2, y0 - 0.9, y0 - 0.34, 0, 0.28, shade(STONE, 0.92))));
  }
  // 屋簷：飾板、齒飾、成對的長托座與深深挑出來的簷；中間一個弧形的山頭。
  parts.trim.push(
    slab(X0, X1, 24.4, 26.2, 0, 0.16, shade(PAINT, 1.9)),
    cornice([X0, X1], [[0.16, 24.2], [0.32, 24.26], [0.36, 24.5], [0.16, 24.56]], shade(PAINT, 2.4)),
    dentils(shop, [X0 + 2.3, X1 - 2.3], 0.56, [25.86, 26.2], 0.36, 0.28, shade(PAINT, 2.4)),
    cornice([X0, X1], [[0.16, 26.2], [1.7, 26.24], [1.7, 26.5], [2, 26.86], [2, 27.02], [0, 27.4]], [shade(PAINT, 1.5), shade(PAINT, 2.2), shade(PAINT, 2.5), shade(PAINT, 2.2), 0x6a6a64]),
  );
  for (const x of [X0 + 2.5, -17.05, -8.95, X1 - 2.5]) {
    for (const dx of low ? [0] : [-0.34, 0.34]) {
      parts.trim.push(bracket(x + dx - 0.18, x + dx + 0.18, 0.16, [[0.02, 23.3], [0.26, 23.4], [0.32, 24], [0.62, 24.9], [1.3, 25.5], [1.42, 26.2]], shade(PAINT, 2.3)));
    }
  }
  const arc = (radius: number, rise: number): Spot[] => oval(-13, 27.1, radius, rise, 0, 180, low ? 6 : 16);
  parts.trim.push(cutout(arc(4.2, 2.8), 0.5, shade(PAINT, 1.9)), rim(arc(4.5, 3.1), -0.6, 0.7, shade(PAINT, 2.4)), cutout(arc(4.5, 3.1), 0.44, shade(PAINT, 2.4)), cutout(arc(4.5, 3.1), 0.6, shade(PAINT, 1.6)).rotateY(Math.PI).translate(-26, 0, 0));
  parts.enamel.push(cutout(oval(-13, 28.7, 0.72, 0.72, 0, 360, low ? 8 : 18).slice(0, -1), 0.54, GOLD), cutout(oval(-13, 28.7, 0.56, 0.56, 0, 360, low ? 8 : 16).slice(0, -1), 0.57, PAINT));
}

function build(shop: Shop): void {
  const { parts, low, options: { detail } } = shop;
  parts.brick.push(facade({ ...shop, low: false }, [X0, X1, 0, 14.4], BRICK, [[FRONT[0], DOOR[1], 0, HEAD], [...STAIR, 0, 9.4]], 0.55));
  for (const [a, b] of [[X0, FRONT[0]], [DOOR[1], STAIR[0]], [STAIR[1], X1]] as const) {
    parts.stone.push(...footing(shop, [a, b, 1.6], -0.5, 0.08, 0x8f877a));
  }
  display(shop, [FRONT[0], -0.1], [FRONT[1], -0.1], { panes: 3, sill: 1.9, glass: 9, paint: PAINT });
  panelDoor(parts, [DOOR[0], DOOR[1] - 0.16], 7.6, -0.5, PAINT, DOOR[0] + 0.4);
  // 店面之間的細圓柱、門框與門上的氣窗。
  for (const x of [FRONT[1] + 0.3, DOOR[1] - 0.1]) {
    parts.trim.push(turned([[0.24, 0], [0.24, 0.4], [0.13, 0.6], [0.11, 8.2], [0.2, 8.5], [0.24, 9]], x, 0, -0.2, shade(PAINT, 1.8), low ? 5 : 10));
  }
  parts.trim.push(rail(DOOR[0], DOOR[1], 7.6, 7.86, -0.62, -0.36, PAINT), post(FRONT[1], DOOR[0], 0, 9, -0.6, -0.36, PAINT));
  parts.glass.push(panel(DOOR[0], DOOR[1], 7.86, 9, -0.5, 0xffffff));
  parts.stone.push(only(block(...DOOR, 0, 0.1, -0.5, 0, 0x9a958a), 'up', 'front'));
  transom(shop, [FRONT[0], DOOR[1]], [9, HEAD], -0.3, PAINT, 6, false);
  stairDoor(shop, STAIR, 0.6, 9.4, 0x5c2f28, 1126);
  interior(shop);
  parts.stone.push(cornice([X0, X1], [[0, 14.2], [0.18, 14.24], [0.4, 14.56], [0.4, 14.74], [0, 14.86]], STONE));
  fascia(shop, { text: 'TAILOR', box: [-25.1, -5.3, 11.2, 13.2], board: PAINT, ink: GOLD, height: 1.12, tracking: 0.72, lamps: [-21.4, -15.2, -9] });
  upstairs(shop);
  const party: BufferGeometry[] = [];
  roof(shop, party, { x0: X0, x1: X1, back: mass.back, front: -0.6, base: 0, top: 27.8, deck: 25.6, color: COMMON_BRICK, cap: { height: 0.3, out: 0.06, color: 0x9a9184 }, sides: ['left', 'right', 'back'], tone: 0x8f8a80, units: [[-9, -34, 6]], vents: [[-20, -40, 0.5]] });
  party.push(only(block(X0, X1, 0, 27, -0.7, 0, COMMON_BRICK), 'left', 'right'));
  parts.brick.push(...party);
  chimney(shop, -23.4, -16, 25.6, 33, 0x8f5a44);
  downspout(parts, X0 + 0.55, 0, 22.8, 0x3f3a36, detail);
}

export const tailor: House = {
  build,
  blocks: [mass],
  solids: [mass],
  lights: [
    { at: [-17.4, 5.6, 0.45], facing: 180, size: [14, 6.8], color: 0xffbc78, strength: 1.4 },
    { at: [-7.5, 5.8, 0.45], facing: 180, size: [3, 6], color: 0xffbc78, strength: 0.6 },
    { at: [-15.2, 13.2 + LAMP_UP - 0.1, LAMP_OUT], facing: 'down', size: [13.2, 0.8], color: 0xffc27c, strength: 0.7 },
    { at: [-15.2, 13.2 + LAMP_UP - 0.1, LAMP_OUT - 0.2], facing: 0, size: [13.2, 0.8], color: 0xffc27c, strength: 0.7 },
  ],
};
