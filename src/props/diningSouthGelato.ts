// 4-5 餐廳街南排：冰淇淋店（GELATO）。奶油色的灰泥牆、淺淺一道弧的山牆；藍綠色的瓷磚、扇貝邊的條紋雨棚，窗裡是一整排冰淇淋櫃。
// 單位是英尺；朝 +Z 做（擺上街的時候整排轉 180 度，本地的 +x 是西邊）。
import { Vector3, type BufferGeometry } from 'three';
import { turned } from './alleyKit';
import { glowPanel } from './alleyWindows';
import { dim } from './cinemaKit';
import { awning, blade, cornice, display, fascia, flat, globe, LAMP_OUT, LAMP_UP, lamplit, massOf, powerOf, sill, stairDoor, tiled, transom, type House } from './diningKit';
import { chunk, stacked } from './diningRoomKit';
import { glowing } from './interiorKit';
import { cutout, oval, type Shop } from './nightNorthKit';
import { chamber, emptyRoom, furnish, panelDoor, quad, rail, round, slab, spread } from './nightSouthKit';
import { block, only, polygons, shade } from './partShapes';
import { shapedParapet, type Spot } from './plazaStores';
import { facade, roof } from './publicStreetKit';
import { downspout, panel, type Opening } from './storefrontKit';

const [X0, X1, TOP] = [18, 48, 28];
const WALL = 0xddd1b6;
const TEAL = 0x2f5a6a;
const TILE = 0x3f8a96;
const CREAM = 0xe9dfc8;
/** 門、櫥窗、上樓的門。 */
const DOOR: Spot = [20.4, 24.2];
const FRONT: Spot = [25.4, 43.2];
const STAIR: Spot = [44.4, 47.2];
const mass = massOf(X0, X1, TOP);
/** 冰淇淋的口味。 */
const FLAVORS = [0xe8d8b0, 0x8a5a34, 0xd8748a, 0x9ac08a, 0xf0e2c4, 0xc85a4a, 0xd8a85a, 0x5a3a2a, 0xe6b8c0, 0xd9c04a, 0xa8c8cc, 0xc88a5a] as const;

function interior(shop: Shop): void {
  const { parts, options } = shop;
  const room = emptyRoom(options, 0x6e1a);
  const { solid, lights, low, power, rng, sides } = room;
  const [x0, x1, back] = [X0 + 0.6, 43.8, -12];
  chamber(room, [x0, x1, 0, 11.6], [back, -0.75], 0xb8b0a0, 0xd9a79c, 0xd8d2c2);
  solid.push(tiled([x0, x1], [0, 5.2], back + 0.05, low ? 1.6 : 0.65, 0xa8b0a8, (column, row) => shade((column + row) % 2 === 0 ? 0xd8d8c8 : 0x9cc4c4, 0.95 + 0.08 * rng())));
  // 冰淇淋櫃：下半是藍綠色的板子，上半往前彎的玻璃，裡面兩排不鏽鋼盒、每一盒堆成小山。
  const [c0, c1, z] = [27.4, 41.6, -5.4];
  solid.push(chunk(c0, c1, 0, 2.5, z - 1.4, z + 1.1, 0x3a7480), chunk(c0 - 0.1, c1 + 0.1, 2.5, 2.7, z - 1.5, z + 1.2, 0xd8d4c8), chunk(c0, c1, 4.35, 4.5, z - 1.4, z - 0.3, 0xd8d4c8));
  lights.push(glowPanel(c0, c1, 2.7, 4.35, z - 1.35, dim([1.5, 1.3, 1], power), dim([2.2, 1.9, 1.4], power)));
  const tubs = spread(c0 + 0.15, c1 - 0.15, low ? 6 : 14);
  for (const [row, deep] of [-0.75, 0.25].entries()) {
    for (const [index, left] of tubs.slice(0, -1).entries()) {
      const [middle, half] = [(left + (tubs[index + 1] ?? left)) / 2, ((tubs[index + 1] ?? left) - left) / 2 - 0.05];
      const flavor = FLAVORS[(index * 5 + row * 7) % FLAVORS.length] ?? 0xe8d8b0;
      const mound: readonly Spot[] = [[half, 0], [half * 0.9, 0.2], [half * 0.5, 0.42 + 0.14 * rng()], [0.02, 0.5 + 0.14 * rng()]];
      const pan = (geometry: BufferGeometry): BufferGeometry => lamplit(geometry.rotateX(0.34).translate(middle, 2.95 - row * 0.12, z + deep), dim([1.25, 1.1, 0.95], power));
      lights.push(pan(turned(mound, 0, 0, 0, flavor, low ? 4 : 7)));
      if (!low) {
        // 不鏽鋼盒的邊、刮刀推出來的一道亮、插著的口味牌。
        lights.push(pan(turned([[half * 1.02, -0.12], [half * 1.02, 0.03]], 0, 0, 0, 0xb8b4a8, 7)), pan(polygons([[new Vector3(-half * 0.5, 0.36, half * 0.52), new Vector3(half * 0.42, 0.3, half * 0.62), new Vector3(half * 0.3, 0.46, half * 0.4), new Vector3(-half * 0.36, 0.5, half * 0.36)]], shade(flavor, 1.22))));
        if (row === 1) {
          lights.push(pan(polygons([quad(-0.13, 0.13, 0.5, 0.78, half * 0.2)], 0xe8e2d2)));
        }
      }
    }
  }
  solid.push(polygons([[new Vector3(c0, 2.7, z + 1.16), new Vector3(c1, 2.7, z + 1.16), new Vector3(c1, 2.78, z + 1.16), new Vector3(c0, 2.78, z + 1.16)], [new Vector3(c0, 4.4, z - 0.24), new Vector3(c1, 4.4, z - 0.24), new Vector3(c1, 4.5, z - 0.24), new Vector3(c0, 4.5, z - 0.24)]], 0xe8e4d8));
  // 櫃上一疊一疊的甜筒與紙杯。
  for (const x of low ? [] : [28.4, 28.9, 29.4, 40.2, 40.7]) {
    solid.push(turned([[0.2, 0], [0.14, 0.9], [0.06, 1.5]], x, 4.5, z - 0.8, x < 35 ? 0xc88a4a : 0xe0c0b0, sides));
  }
  // 後牆的口味板與木層架。
  for (const [left, right] of [[27.6, 33], [35, 41]] as const) {
    solid.push(slab(left - 0.12, right + 0.12, 6.2, 9.4, back, back + 0.16, 0x7a5636));
    lights.push(glowing(panel(left, right, 6.32, 9.28, back + 0.18, 0), dim([1.25, 1.02, 0.7], power)));
    const rows = low ? 4 : 9;
    lights.push(...spread(6.6, 9, rows).slice(0, -1).map((y, index) => glowing(polygons([quad(left + 0.3, left + 0.62, y, y + 0.17, back + 0.2)], 0), dim([[1.2, 0.42, 0.4], [0.4, 0.8, 0.6], [1.1, 0.7, 0.2], [0.5, 0.28, 0.16]][index % 4] as [number, number, number], power))));
    lights.push(glowing(polygons(spread(6.6, 9, rows).slice(0, -1).flatMap((y) => [quad(left + 0.9, left + 2.4 + 1.2 * rng(), y + 0.03, y + 0.12, back + 0.2), quad(right - 1, right - 0.4, y + 0.03, y + 0.12, back + 0.2)]), 0), dim([0.2, 0.15, 0.11], power)));
  }
  solid.push(slab(20, 25.6, 5.4, 5.55, back, back + 0.9, 0x9a6f48));
  stacked(room, [20, 25.4], 5.55, 0.9, back + 0.7, 0.5, [0xd8748a, 0x9ac4c4, 0xe8dcc0, 0xc88a4a]);
  // 圓球燈三盞，與門邊的小圓桌。
  const globes = [29.6, 34.5, 39.4];
  for (const x of globes) {
    globe(shop, x, 8.3, -4.4, 0.42, 11.6);
  }
  furnish(parts, room, [
    ...globes.map((x) => ({ at: [x, 8, -4.2] as const, light: [1.9, 1.35, 0.72] as const, reach: 5 })),
    { at: [22.4, 8.6, -5], light: [1.5, 1.02, 0.5], reach: 5 },
    { at: [34.5, 3.6, -3], light: [0.9, 0.78, 0.56], reach: 3 },
  ]);
}

function upstairs(shop: Shop): void {
  const { parts, low, rng } = shop;
  const [y0, y1] = [16, 21.2];
  const [middle, half] = [33, 1.35];
  const centers = [middle - 2.9, middle, middle + 2.9];
  const [left, right] = [middle - 2.9 - half, middle + 2.9 + half];
  const rounds = [22.4, 43.6];
  parts.stucco.push(facade(shop, [X0, X1, 14.6, 25], WALL, [...centers.map((x): Opening => [x - half, x + half, y0, y1])], 0.42));
  for (const [index, x] of centers.entries()) {
    flat(shop, { hole: [x - half, x + half, y0, y1], life: index === 2 ? 'blind' : 'lamp', frame: TEAL, tint: [1, 0.96, 0.9], columns: 2, ...(index === 0 ? { curtain: 0xc8d4cc } : {}) });
  }
  parts.stone.push(sill(shop, [left, right], y0, 0xb7aa8e, 0.34), slab(left - 0.4, right + 0.4, y1, y1 + 0.5, 0, 0.14, 0xcabd9f), cornice([left - 0.7, right + 0.7], [[0.02, y1 + 0.5], [0.16, y1 + 0.55], [0.4, y1 + 0.85], [0.4, y1 + 1], [0, y1 + 1.06]], 0xcabd9f));
  // 兩旁的圓窗：瓷磚的圈、十字的窗格，裡面亮著。
  for (const x of rounds) {
    const y = 18.8;
    const ring = (radius: number): Spot[] => oval(x, y, radius, radius, 0, 360, low ? 10 : 22).slice(0, -1);
    parts.enamel.push(cutout(ring(1.5), 0.05, TILE));
    parts.trim.push(cutout(ring(1.18), 0.09, TEAL));
    parts.inside.push(glowing(cutout(ring(1.02), 0.12, 0), dim([1.3, 0.72, 0.28], powerOf(shop))));
    parts.trim.push(polygons([quad(x - 0.04, x + 0.04, y - 1.02, y + 1.02, 0.14), quad(x - 1.02, x + 1.02, y - 0.04, y + 0.04, 0.14)], TEAL));
    parts.glass.push(cutout(ring(1.02), 0.16, 0xffffff));
  }
  // 一圈藍綠色的瓷磚腰線，與中間微微拱起的山牆。
  parts.enamel.push(tiled([X0 + 0.1, X1 - 0.1], [23.1, 23.8], 0.05, low ? 1.4 : 0.35, 0xb8c0b8, (column, row) => ((column + row) % 2 === 0 ? TILE : 0xd8c88a)));
  parts.stone.push(cornice([X0, X1], [[0, 23.85], [0.14, 23.9], [0.3, 24.15], [0.3, 24.3], [0, 24.34]], 0xcabd9f), cornice([X0, X1], [[0, 22.75], [0.12, 22.8], [0.12, 23], [0, 23.05]], 0xcabd9f));
  const curve = oval(middle, 25.4, 9.5, 2.3, 180, 0, low ? 8 : 18);
  shapedParapet(parts, parts.stucco, [[X0, 25.4], ...curve, [X1, 25.4]], 25, 0, WALL, { height: 0.3, out: 0.18, color: 0xb7aa8e }, rng);
  parts.enamel.push(cutout(oval(middle, 26, 0.8, 0.8, 0, 360, low ? 10 : 20).slice(0, -1), 0.05, TILE), cutout(oval(middle, 26, 0.52, 0.52, 0, 360, low ? 8 : 16).slice(0, -1), 0.07, 0xd8c88a));
}

function build(shop: Shop): void {
  const { parts, low, options: { detail } } = shop;
  parts.stucco.push(facade({ ...shop, low: false }, [X0, X1, 0, 14.6], WALL, [[...FRONT, 0, 11.2], [...DOOR, 0, 9.4], [...STAIR, 0, 9.2]], 0.55));
  parts.stone.push(...[[X0, DOOR[0]], [DOOR[1], FRONT[0]], [FRONT[1], STAIR[0]], [STAIR[1], X1]].map(([a = 0, b = 0]) => only(block(a, b, 0, 1.5, 0, 0.06, 0x8f8a7c), 'front', 'left', 'right', 'up')));
  const tone = (column: number, row: number): number => shade(row === 4 ? 0xd8c88a : TILE, 0.88 + 0.06 * ((column * 5 + row * 3) % 4));
  display(shop, [FRONT[0], -0.1], [FRONT[1], -0.1], { panes: 4, sill: 2.35, glass: 9, paint: TEAL, tile: { size: 0.36, color: tone } });
  transom(shop, FRONT, [9, 11.2], -0.3, TEAL, 8, false);
  // 門：上下都有大玻璃，一個圓窗格。
  panelDoor(parts, [DOOR[0] + 0.2, DOOR[1] - 0.2], 7.4, -0.55, TEAL, DOOR[0] + 0.6);
  parts.trim.push(rail(...DOOR, 7.4, 7.66, -0.66, -0.4, TEAL), ...[DOOR[0], DOOR[1] - 0.2].map((x) => only(block(x, x + 0.2, 0, 9.4, -0.66, -0.4, TEAL), 'front', 'left', 'right')));
  parts.glass.push(panel(...DOOR, 7.66, 9.4, -0.55, 0xffffff));
  parts.stone.push(only(block(...DOOR, 0, 0.1, -0.55, 0, 0x9a958a), 'up', 'front'));
  stairDoor(shop, STAIR, 0.55, 9.2, 0x8a4a3a, 1119);
  interior(shop);
  awning(shop, { x0: FRONT[0] - 0.4, x1: FRONT[1] + 0.4, wall: [11.75, 0.06], edge: [10.05, 3.7], valance: 0.5, stripe: 0.85, colors: [0xe6dfc9, 0x3a8a9a], scalloped: true });
  fascia(shop, { text: 'GELATO', box: [27.2, 41.4, 12.15, 14.15], board: TEAL, ink: CREAM, height: 1.24, tracking: 0.62, lamps: [30, 38.6] });
  // 甜筒：餅皮、兩球冰淇淋。掛在二樓：掛低了，跟車鏡頭從人行道上看過去會被它擋住車。
  blade(shop, 19.25, 17.9, 1.9, [[-0.98, -1.75], [0.98, -1.75], [0.98, 1.55], [-0.98, 1.55]], [CREAM, TILE], () => [
    polygons([[new Vector3(-0.5, -0.15, 0.03), new Vector3(0, -1.5, 0.03), new Vector3(0.5, -0.15, 0.03)]], 0xc8873f),
    cutout(oval(0, 0.18, 0.6, 0.48, 0, 360, low ? 8 : 16).slice(0, -1), 0.045, 0xd8748a),
    cutout(oval(0, 0.82, 0.48, 0.44, 0, 360, low ? 8 : 16).slice(0, -1), 0.06, 0x9ac08a),
    ...(low ? [] : [round(0.05, 1.28, 0.075, 0.13, 0xb0282a, 8)]),
  ]);
  upstairs(shop);
  const party: BufferGeometry[] = [];
  roof(shop, party, { x0: X0, x1: X1, back: mass.back, front: -0.9, base: 0, top: 25.4, deck: 23.4, color: 0xc4b595, cap: { height: 0.28, out: 0.06, color: 0x8f8876 }, sides: ['left', 'right', 'back'], tone: 0xa8a294, units: [[28, -32, 6.5]], vents: [[40, -16, 0.45], [36, -46, 0.4]] });
  party.push(only(block(X0, X1, 0, 25.1, -1, 0, WALL), 'left', 'right'));
  parts.stucco.push(...party);
  downspout(parts, X1 - 0.42, 0, 22.6, 0xb8ab8f, detail);
}

export const gelato: House = {
  build,
  blocks: [mass],
  solids: [mass],
  lights: [
    ...[29.8, 38.8].map((x) => ({ at: [x, 5.7, 0.45] as const, facing: 180, size: [8.4, 6.4] as const, color: 0xffc588, strength: 1.5 })),
    { at: [22.3, 4.75, 0.45], facing: 180, size: [2.8, 7.7], color: 0xffbe7c, strength: 0.58 },
    { at: [34.3, 14.15 + LAMP_UP - 0.1, LAMP_OUT], facing: 'down', size: [9.4, 0.8], color: 0xffc27c, strength: 0.6 },
    { at: [34.3, 14.15 + LAMP_UP - 0.1, LAMP_OUT - 0.2], facing: 0, size: [9.4, 0.8], color: 0xffc27c, strength: 0.6 },
  ],
};
