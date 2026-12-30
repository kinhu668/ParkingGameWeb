// 4-5 餐廳街北排最西端：花店（FLORIST）。淺黃的磚、樓上一排瓷磚的飾帶，街角一座八角的小塔樓戴著錐形的尖頂；
// 樓下是墨綠的木頭店面與綠雨棚，人行道上一階一階的花架擺滿花桶。西邊的山牆整面曬著夕陽，上面一幅褪色的手繪雛菊。
// 單位是英尺；朝 +Z 做，本地的 x 就是基地的 x。
import type { BufferGeometry } from 'three';
import { turned } from './alleyKit';
import { awning, COMMON_BRICK, cornice, display, fascia, flat, globe, LAMP_OUT, LAMP_UP, massOf, sill, tiled, transom, type Home, type House } from './diningKit';
import { bouquet, chunk, counter, pendantRow, shelving, stacked } from './diningRoomKit';
import { flowerBush, stroke } from './mainSouthKit';
import { cutout, facet, oval, type Shop } from './nightNorthKit';
import { chamber, emptyRoom, furnish, panelDoor, post, rail, round, slab, spread } from './nightSouthKit';
import { molding } from './northKit';
import { block, only, polygons, shade } from './partShapes';
import type { Spot } from './plazaStores';
import { bend, facade, footing, roof } from './publicStreetKit';
import { downspout, panel, type Opening } from './storefrontKit';

const [X0, X1, TOP] = [-150, -116, 26.8];
const BRICK = 0xb89a72;
const GREEN = 0x35503f;
const PAINT = 0x3a4a40;
const CREAM = 0xd6cbb2;
const STONE = 0xc0b498;
const LEFT: Spot = [-141.8, -132.4];
const DOOR: Spot = [-131.2, -126.4];
const RIGHT: Spot = [-125.2, -117.4];
const HEAD = 10.4;
/** 塔樓：中心、半徑、窗台與窗頂。 */
const TOWER = { x: -146.3, z: -1.7, radius: 3.5, base: 13.2, top: 26.2 } as const;
const mass = massOf(X0, X1, TOP);
const PETALS = [[0xd8566a, 0xe8a0a8], [0xe8c24a, 0xd89a2c], [0xe4dccb, 0xd8d0e0], [0x8a6ac0, 0xb49ad8], [0xe0783a, 0xe8a25a], [0xc23a4a, 0xd85a5a], [0xe8b8c4, 0xe4dccb]] as const;

function interior({ parts, options }: Shop): void {
  const room = emptyRoom(options, 0xf109);
  const { solid, low, sides, rng } = room;
  const [back, ceiling] = [-12.5, 11];
  chamber(room, [X0 + 0.7, X1 - 0.7, 0, ceiling], [back, -0.75], 0x7d8272, 0xa9b094, 0xc8c2aa);
  shelving(room, [-146, -118], [2.6, 4.8, 7], 8.8, [back, back + 1.4], 0x6a5238);
  // 層架上一瓶一瓶的花，下層與旁邊是疊著的花盆與緞帶。
  stacked(room, [-145.6, -127], 2.6, 1.5, back + 1.1, 0.8, [0xb26a45, 0x7a8a7a, 0xc89a6a]);
  for (const y of low ? [4.8] : [4.8, 7]) {
    for (const x of spread(-144, -128, low ? 5 : 8)) {
      const set = PETALS[Math.floor(rng() * PETALS.length)] ?? PETALS[0];
      bouquet(room, x, y, back + 0.8, 0.52, [0x8aa0a0, 0xd8d0bd, 0x5a7a6a][Math.floor(rng() * 3)] ?? 0xd8d0bd, set);
    }
    stacked(room, [-126.8, -118.4], y, 1.5, back + 1.1, 0.7, [0xb26a45, 0xd8cdb4, 0x5a7a5a, 0xc89aa0]);
  }
  counter(room, [-129, -120], [-7.4, -5.6], 3.4, 0x4a5a48, 0xb8925e);
  // 櫥窗裡的地上也是花桶。
  for (const x of low ? [-138, -121] : [-140.6, -138.6, -136.4, -134.2, -123.6, -121.4, -119.2]) {
    solid.push(turned([[0.5, 0], [0.62, 1.2], [0.66, 1.24]], x, 0.9, -2.2, 0xa9aca6, sides), chunk(x - 0.9, x + 0.9, 0, 0.9, -3, -1.4, 0x7a5c3e));
    bouquet(room, x, 1.7, -2.2, 0.95, 0x4a5a40, PETALS[Math.floor(rng() * PETALS.length)] ?? PETALS[0]);
  }
  const lamps = [-143, -137, -128.8, -121.4];
  pendantRow(room, lamps, 8, -5, 0.62, ceiling, PAINT, [3.2, 2.1, 0.95]);
  furnish(parts, room, [
    ...lamps.map((x) => ({ at: [x, 7.6, -4.6] as const, light: [1.85, 1.24, 0.62] as const, reach: 4.8 })),
    { at: [-136, 7, back + 3], light: [1.2, 0.84, 0.44], reach: 6 },
  ]);
}

/** 街角的塔樓：下面收成一個倒錐，五面有窗，上面是錐形的尖頂。 */
function tower(shop: Shop): void {
  const { parts, low } = shop;
  const { x, z, radius, base, top } = TOWER;
  // 由西北面轉到東南面，從外面看都是由左到右。
  const faces = bend([x, z], radius, -157.5, 67.5, 5);
  for (const [index, from] of faces.slice(0, -1).entries()) {
    const to = faces[index + 1] ?? from;
    facet(shop, from, to, (face, wide) => {
      const half = wide / 2;
      const [y0, y1, gap] = [15.9, 20.7, half - 0.52];
      face.parts.trim.push(slab(-half, half, base, y0, -0.1, 0, PAINT), slab(-half + 0.34, half - 0.34, base + 0.5, y0 - 0.5, 0, 0.06, shade(PAINT, 1.2)), slab(-half, half, y1, top - 1.2, -0.1, 0, PAINT), slab(-half + 0.34, half - 0.34, y1 + 0.95, top - 1.7, 0, 0.06, shade(PAINT, 1.2)), ...[-half, half - 0.52].map((left) => slab(left, left + 0.52, y0, y1, -0.1, 0, PAINT)));
      flat({ ...face, low: true }, { hole: [-gap, gap, y0, y1], life: index % 3 === 1 ? 'dark' : 'lamp', frame: CREAM });
    });
  }
  const ledge = (profile: readonly Spot[], color: number): BufferGeometry => molding(faces, profile, color);
  parts.stone.push(ledge([[0, 15.5], [0.3, 15.54], [0.3, 15.9], [0, 15.94]], CREAM), ledge([[0, base - 0.2], [0.24, base - 0.16], [0.24, base + 0.2], [0, base + 0.24]], CREAM));
  parts.trim.push(ledge([[0, 20.7], [0.16, 20.74], [0.16, 21.2], [0, 21.24]], CREAM), ledge([[0, top - 1.3], [0.2, top - 1.26], [0.2, top - 0.8], [0.62, top - 0.34], [0.62, top], [0, top + 0.1]], CREAM));
  const eight = (outline: readonly Spot[], color: number): BufferGeometry => turned(outline, 0, 0, 0, color, 8).rotateY(Math.PI / 8).translate(x, 0, z);
  parts.trim.push(eight([[0.3, base - 2.4], [0.5, base - 2.2], [0.4, base - 2], [1.6, base - 1], [radius, base - 0.1]], shade(PAINT, 1.12)));
  parts.metal.push(eight([[radius + 0.66, top], [radius - 0.5, top + 1.5], [0.12, top + 5.6]], 0x55635c), turned([[0.2, 0], [0.12, 0.2], [0.34, 0.5], [0.12, 0.8], [0.03, 1.8]], x, top + 5.4, z, 0x8a7a4a, low ? 6 : 12));
}

function upstairs(shop: Shop): void {
  const { parts, low } = shop;
  const [y0, y1, half] = [15.8, 20.2, 1.7];
  const xs = [-138, -132.2, -126.4, -120.6];
  parts.brick.push(facade(shop, [X0, X1, 13.8, 24.4], BRICK, xs.map((x): Opening => [x - half, x + half, y0, y1]), 0.42));
  const lives: readonly Home[] = ['lamp', 'dark', 'lamp', 'blind'];
  for (const [index, x] of xs.entries()) {
    flat(shop, { hole: [x - half, x + half, y0, y1], life: lives[index] ?? 'dark', frame: CREAM, columns: 2, tint: [1, 0.95, 0.82], ...(index === 2 ? { curtain: 0x9aa882 } : {}) });
    // 窗楣：平的石條，上面一片小三角的山頭。
    parts.stone.push(slab(x - half - 0.36, x + half + 0.36, y1, y1 + 0.5, 0, 0.18, STONE), sill(shop, [x - half, x + half], y0, STONE), cutout([[x - half - 0.5, y1 + 0.5], [x + half + 0.5, y1 + 0.5], [x, y1 + 1.35]], 0.24, STONE), cutout([[x - half + 0.3, y1 + 0.62], [x + half - 0.3, y1 + 0.62], [x, y1 + 1.12]], 0.26, shade(STONE, 0.78)));
  }
  parts.enamel.push(tiled([X0 + 8, X1 - 0.5], [22.3, 23.3], 0.06, low ? 1 : 0.5, 0x8a8470, (column, row) => ((column + row) % 2 === 0 ? 0x4f7a68 : column % 4 === 1 ? 0xc89a4a : 0xd0c8ae)));
  parts.stone.push(...[22, 23.3].map((y) => cornice([X0 + 7.4, X1], [[0, y], [0.14, y + 0.02], [0.14, y + 0.24], [0, y + 0.3]], STONE)), cornice([X0, X1], [[0, 14.1], [0.16, 14.14], [0.26, 14.34], [0.26, 14.5], [0, 14.56]], STONE));
  parts.brick.push(cornice([X0, X1], [[0, 23.9], [0.3, 23.92], [0.3, 24.2], [0.56, 24.2], [0.56, 24.5], [0, 24.6]], [shade(BRICK, 0.8), BRICK, shade(BRICK, 0.8), BRICK, BRICK]), only(block(X0, X1, 24.4, 26, -0.9, 0, BRICK), 'front', 'left', 'right', 'back'));
  parts.stone.push(only(block(X0, X1, 26, 26.28, -1.05, 0.18, STONE), 'front', 'back', 'left', 'right', 'up', 'down'));
  for (const x of [-141.4, -129.3, X1 - 1]) {
    parts.stone.push(only(block(x - 0.7, x + 0.7, 26.28, 26.9, -0.9, 0.1, STONE), 'front', 'back', 'left', 'right', 'up'), turned([[0.3, 0], [0.18, 0.16], [0.46, 0.5], [0.52, 0.8], [0.4, 1.12], [0.12, 1.3], [0.02, 1.32]], x, 26.9, -0.4, STONE, low ? 6 : 14));
  }
}

/** 人行道上的花架：三階木板，一桶一桶不同的花。 */
function flowerStand(shop: Shop, [x0, x1]: Spot): void {
  const { parts, low, rng, options } = shop;
  const steps = [[1.9, 2.9, 0.62], [1.1, 1.9, 1.5], [0.3, 1.1, 2.4]] as const;
  for (const [row, [back, front, y]] of steps.entries()) {
    parts.wood.push(only(block(x0, x1, y - 0.1, y, back, front, 0x9a7650), 'front', 'left', 'right', 'up'), ...[x0 + 0.2, (x0 + x1) / 2, x1 - 0.2].map((x) => only(block(x - 0.07, x + 0.07, 0, y - 0.1, back + 0.1, front - 0.1, 0x7a5c3e), 'front', 'left', 'right')));
    const count = Math.max(2, Math.round((x1 - x0) / (low ? 2.6 : 1.12)));
    for (const [index, left] of spread(x0, x1, count).slice(0, -1).entries()) {
      const [x, z] = [left + (x1 - x0) / count / 2 + 0.1 * (rng() - 0.5), (back + front) / 2];
      const petals = PETALS[(index * 3 + row * 2 + Math.floor(rng() * 2)) % PETALS.length] ?? PETALS[0];
      parts.metal.push(turned([[0.29, 0], [0.38, 0.72], [0.41, 0.75], [0.36, 0.76]], x, y, z, shade([0xa6aaa4, 0x7f8f86, 0xb4b0a2][(index + row) % 3] ?? 0xa6aaa4, 0.9 + 0.2 * rng()), low ? 5 : 9));
      flowerBush(parts, { at: [x, y + 1.02, z], radii: [low ? 0.8 : 0.44, 0.44 + 0.16 * rng(), low ? 0.3 : 0.4], leaf: [0x56753a, 0x6a8450, 0x4a6a44][(index * 2 + row) % 3] ?? 0x56753a, petals, heads: 17, size: 0.13 + 0.05 * rng(), cards: 30 }, options.detail, rng);
    }
  }
}

/** 山牆上褪色的手繪雛菊：顏料吃進磚裡，磚縫還看得到。 */
function mural({ parts, low }: Shop): void {
  const paint = (piece: BufferGeometry, up: number): void => {
    parts.brick.push(piece.translate(0, 0, 0.04 + up * 0.03));
  };
  paint(slab(-20, 7, 7.4, 22.6, -0.1, 0, 0xa8b0a0), 0);
  for (const [x, y, size, from] of [[-13.4, 16.6, 3.7, 1.2], [-3.8, 17.6, 2.9, 4.8], [2.6, 13.6, 2.3, 3.6]] as const) {
    paint(polygons([stroke([x, y], [x + from * 0.4, 7.4], 0.42, 0)], 0x6a7f58), 1);
    for (const side of [-1, 1]) {
      paint(cutout(oval(0, 0, size * 0.62, size * 0.2, 0, 360, low ? 8 : 18).slice(0, -1), 0, 0x74895e).rotateZ(side * 0.6).translate(x + from * 0.2 + side * size * 0.52, y - size * 1.7, 0), 1.4);
    }
    for (let petal = 0; petal < 13; petal += 1) {
      paint(cutout(oval(size * 0.66, 0, size * 0.38, size * 0.13, 0, 360, low ? 6 : 14).slice(0, -1), 0, petal % 2 === 0 ? 0xd8d0bc : 0xc8bfa8).rotateZ((petal / 13) * Math.PI * 2).translate(x, y, 0), 2 + (petal % 2) * 0.5);
    }
    paint(round(x, y, 0, size * 0.32, 0xc08a3c, low ? 10 : 24), 4);
  }
}

function build(shop: Shop): void {
  const { parts, options } = shop;
  parts.brick.push(facade({ ...shop, low: false }, [X0, X1, 0, 13.8], BRICK, [[...LEFT, 0, HEAD], [...DOOR, 0, HEAD], [...RIGHT, 0, HEAD]], 0.55));
  for (const [a, b] of [[X0, LEFT[0]], [LEFT[1], DOOR[0]], [DOOR[1], RIGHT[0]], [RIGHT[1], X1]] as const) {
    parts.stone.push(...footing(shop, [a, b, 1.6], a === X0 ? 0 : -0.5, 0.08, 0x8f877a));
  }
  for (const [span, panes] of [[LEFT, 3], [RIGHT, 2]] as const) {
    display(shop, [span[0], -0.1], [span[1], -0.1], { panes, sill: 1.8, glass: 8.4, paint: PAINT });
    transom(shop, span, [8.4, HEAD], -0.3, PAINT, panes * 2, false);
  }
  const middle = (DOOR[0] + DOOR[1]) / 2;
  panelDoor(parts, [DOOR[0] + 0.2, middle], 7.6, -0.5, PAINT, middle - 0.3);
  panelDoor(parts, [middle, DOOR[1] - 0.2], 7.6, -0.5, PAINT, middle + 0.3);
  parts.trim.push(...[DOOR[0], DOOR[1] - 0.2].map((x) => post(x, x + 0.2, 0, HEAD, -0.62, -0.36, PAINT)), rail(...DOOR, 7.6, 7.86, -0.62, -0.36, PAINT));
  parts.glass.push(panel(...DOOR, 7.86, HEAD, -0.5, 0xffffff));
  parts.stone.push(only(block(...DOOR, 0, 0.1, -0.5, 0, 0x9a958a), 'up', 'front'));
  interior(shop);
  awning(shop, { x0: LEFT[0] - 0.4, x1: RIGHT[1] + 0.4, wall: [11.3, 0.06], edge: [9.95, 3.7], valance: 0.6, stripe: 1.2, colors: [0x3f5f4a, 0x385642], scalloped: true });
  fascia(shop, { text: 'FLORIST', box: [-139.2, -120, 11.55, 13.5], board: GREEN, ink: 0xf0e8d0, height: 1.22, tracking: 0.66, lamps: [-136.6, -129.6, -122.6] });
  upstairs(shop);
  flowerStand(shop, [-141.4, -132.6]);
  flowerStand(shop, [-124.8, -118.8]);
  // 塔樓下的街角掛一盞圓燈。
  globe(shop, TOWER.x, 9.6, 0.9, 0.36, 10.8);
  parts.metal.push(only(block(TOWER.x - 0.06, TOWER.x + 0.06, 10.74, 10.86, 0, 0.98, 0x2a2826), 'left', 'right', 'up', 'down', 'front'));
  tower(shop);
  facet(shop, [X0, -46], [X0, 0], (face, width) => {
    face.parts.stone.push(...footing(face, [-width / 2, width / 2, 1.6], 0, 0.08, 0x8f877a));
    mural(face);
    for (const x of [11, 15.6]) {
      flat({ ...face, low: true }, { hole: [x - 1.5, x + 1.5, 15.8, 20.2], life: 'dark', frame: CREAM });
      face.parts.stone.push(slab(x - 1.9, x + 1.9, 15.46, 15.8, 0, 0.2, STONE), slab(x - 1.9, x + 1.9, 20.2, 20.7, 0, 0.12, STONE));
    }
  });
  const party: BufferGeometry[] = [];
  roof(shop, party, { x0: X0, x1: X1, back: mass.back, front: -0.9, base: 0, top: 26, deck: 23.8, color: COMMON_BRICK, cap: { height: 0.3, out: 0.06, color: 0x9a9184 }, sides: ['right', 'back'], tone: 0x99948a, units: [[-130, -32, 7]], vents: [[-122, -14, 0.5]] });
  party.push(only(block(X0, X1, 0, 24.4, -1, 0, BRICK), 'left', 'right'), only(block(X0, X1, 0, 26, mass.back, -0.9, shade(BRICK, 0.92)), 'left'));
  parts.brick.push(...party);
  downspout(parts, X1 - 0.5, 0, 23.4, 0x6a6048, options.detail);
}

export const florist: House = {
  build,
  blocks: [mass],
  solids: [mass],
  lights: [
    { at: [-137.1, 4.85, 0.45], facing: 180, size: [9, 7.9], color: 0xffc484, strength: 1.13 },
    { at: [-128.8, 5, 0.3], facing: 180, size: [4.4, 8.2], color: 0xffc484, strength: 0.64 },
    { at: [-121.3, 5.6, 0.45], facing: 180, size: [7.4, 6.4], color: 0xffc484, strength: 1.4 },
    { at: [-129.6, 13.5 + LAMP_UP - 0.1, LAMP_OUT], facing: 'down', size: [14.6, 0.8], color: 0xffc27c, strength: 0.7 },
    { at: [-129.6, 13.5 + LAMP_UP - 0.1, LAMP_OUT - 0.2], facing: 0, size: [14.6, 0.8], color: 0xffc27c, strength: 0.7 },
    { at: [TOWER.x, 9.6, 0.9], facing: 'all', size: [0.8, 0.8], color: 0xffc27c, strength: 0.7 },
  ],
};
