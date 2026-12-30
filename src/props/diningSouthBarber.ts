// 4-5 餐廳街南排：理髮店（BARBER）。紅磚樓戴著一圈壓花鐵皮的簷口；白瓷磚的窗下牆、黑白格的地，門柱上一支亮著的三色柱。
// 單位是英尺；朝 +Z 做（擺上街的時候整排轉 180 度，本地的 +x 是西邊）。
import { Vector3, type BufferGeometry } from 'three';
import { turned } from './alleyKit';
import { glowPanel } from './alleyWindows';
import { bulbs, dim } from './cinemaKit';
import { COMMON_BRICK, cornice, display, fascia, flat, LAMP_OUT, LAMP_UP, lamplit, massOf, powerOf, sill, stairDoor, transom, type Home, type House } from './diningKit';
import { chunk, counter, stacked } from './diningRoomKit';
import type { Shop } from './nightNorthKit';
import { chamber, emptyRoom, furnish, panelDoor, post, rail, slab, spread, type Room } from './nightSouthKit';
import { bracket } from './northKit';
import { block, only, polygons, shade } from './partShapes';
import type { Spot } from './plazaStores';
import { facade, footing, roof } from './publicStreetKit';
import { downspout, louver, panel, type Opening } from './storefrontKit';

const [X0, X1, TOP] = [48, 76, 25];
const BRICK = 0x96543c;
const TIN = 0x4c4a40;
const NAVY = 0x2b3a4a;
const DOOR: Spot = [49.8, 53.6];
const FRONT: Spot = [54.8, 68];
const STAIR: Spot = [71, 74.4];
const POLE = 69.4;
const HEAD = 10.6;
const UPPER = [53, 62, 71] as const;
const mass = massOf(X0, X1, TOP);

/** 理髮椅：鑄鐵的底座、紅皮的椅面與椅背、扶手與踏板。 */
function barberChair({ solid, sides }: Room, x: number, z: number): void {
  const leather = 0x8a2a26;
  const chrome = 0xc0bcb0;
  solid.push(
    turned([[0.95, 0], [0.8, 0.12], [0.2, 0.2], [0.2, 1.5], [0.6, 1.6]], x, 0, z, chrome, sides),
    chunk(x - 0.85, x + 0.85, 1.6, 2.1, z - 0.9, z + 0.9, leather),
    only(block(x - 0.8, x + 0.8, 2.1, 4.2, z - 1.1, z - 0.8, leather), 'front', 'back', 'left', 'right', 'up'),
    only(block(x - 0.4, x + 0.4, 4.3, 4.9, z - 1.15, z - 0.9, leather), 'front', 'back', 'left', 'right', 'up'),
    ...[-1, 1].map((side) => chunk(x + side * 0.95 - 0.12, x + side * 0.95 + 0.12, 2.6, 2.76, z - 0.8, z + 0.7, chrome)),
    chunk(x - 0.5, x + 0.5, 0.5, 0.62, z + 1.1, z + 1.8, chrome),
  );
}

function interior({ parts, options }: Shop): void {
  const room = emptyRoom(options, 0xba2b);
  const { solid, lights, low, power } = room;
  const [back, ceiling] = [-13, 11.2];
  chamber(room, [X0 + 0.6, 69.8, 0, ceiling], [back, -0.75], 0xc8c0b0, 0xa8b4a8, 0xd2ccba);
  // 黑白格的地。
  const [columns, rows] = low ? [8, 4] : [18, 10];
  const [xs, zs] = [spread(X0 + 0.6, 69.8, columns), spread(-0.8, back, rows)];
  solid.push(polygons(xs.slice(0, -1).flatMap((x, column) => zs.slice(0, -1).filter((_, row) => (row + column) % 2 === 0).map((z) => {
    const [right, far] = [xs[column + 1] ?? x, z + (back + 0.8) / rows];
    return [new Vector3(x, 0.03, z), new Vector3(right, 0.03, z), new Vector3(right, 0.03, far), new Vector3(x, 0.03, far)];
  })), 0x2c2b29));
  // 後牆一排鏡子，鏡框四周的燈泡；下面是放瓶瓶罐罐的檯子。
  counter(room, [52, 68.6], [back, back + 1.5], 3, 0x5a4636, 0xd8d2c4);
  for (const x of [54.6, 60.3, 66]) {
    solid.push(slab(x - 1.9, x + 1.9, 3.7, 8.5, back, back + 0.18, 0x6d4e30));
    // 鏡面，與裡面映著的亮窗。
    lights.push(glowPanel(x - 1.7, x + 1.7, 3.9, 8.3, back + 0.2, dim([0.36, 0.33, 0.27], power), dim([0.74, 0.66, 0.5], power)), glowPanel(x - 1.1, x + 0.5, 5.4, 7.4, back + 0.24, dim([0.5, 0.56, 0.68], power), dim([0.62, 0.68, 0.84], power)));
    if (!low) {
      lights.push(bulbs(spread(4.2, 8, 4).flatMap((y) => [-1.8, 1.8].map((dx) => ({ point: new Vector3(x + dx, y, back + 0.26), out: new Vector3(0, 0, 1) }))), 0.12, options));
    }
    barberChair(room, x, back + 4.6);
  }
  stacked(room, [52.4, 68.2], 3, 0.7, back + 1.1, 0.3, [0x3a6a8a, 0xb8742a, 0xd8d0bc, 0x4a7a5a, 0x8a3a30]);
  // 等候的長椅靠東牆。
  solid.push(chunk(X0 + 0.7, X0 + 2.1, 1.2, 1.5, -9, -3, 0x6a4a30), chunk(X0 + 0.65, X0 + 0.9, 1.5, 3, -9, -3, 0x6a4a30));
  const lamps = [54.6, 60.3, 66];
  for (const x of lamps) {
    lights.push(lamplit(turned([[0.1, -0.5], [0.6, -0.42], [0.72, -0.16], [0.6, 0]], x, ceiling, -7, 0xffffff, room.sides), dim([2.8, 2.1, 1.3], power)));
  }
  furnish(parts, room, [
    ...lamps.map((x) => ({ at: [x, 9.8, -7] as const, light: [1.45, 1.1, 0.68] as const, reach: 5.4 })),
    { at: [60.3, 6, back + 1.6], light: [0.9, 0.66, 0.36], reach: 5 },
  ]);
}

/** 三色柱：玻璃筒裡的紅白藍順著螺旋往上繞，上下是鍍鉻的蓋子，頂上一顆白球。 */
function pole(shop: Shop): void {
  const { parts, low } = shop;
  const [radius, y0, y1, z] = [0.37, 4.7, 7.7, 0.66];
  const [bands, rows, cuts] = [8, low ? 4 : 14, low ? 1 : 3];
  const at = (turn: number, row: number): Vector3 => {
    const angle = Math.PI * 2 * (turn / bands + (row / rows) * 0.62);
    return new Vector3(POLE + Math.sin(angle) * radius, y0 + ((y1 - y0) * row) / rows, z + Math.cos(angle) * radius);
  };
  const [faces, colors]: [Vector3[][], number[]] = [[], []];
  for (let band = 0; band < bands * cuts; band += 1) {
    for (let row = 0; row < rows; row += 1) {
      faces.push([at(band / cuts, row), at((band + 1) / cuts, row), at((band + 1) / cuts, row + 1), at(band / cuts, row + 1)]);
      colors.push([0xb8262a, 0xe8e2d4, 0x27437c, 0xe8e2d4][Math.floor(band / cuts) % 4] ?? 0xe8e2d4);
    }
  }
  parts.inside.push(lamplit(polygons(faces, colors), dim([1.5, 1.3, 1.1], powerOf(shop))), lamplit(turned(low ? [[0.12, 0], [0.36, 0.34], [0.02, 0.7]] : [-70, -40, -10, 20, 50, 72, 88].map((angle): Spot => [0.36 * Math.cos((angle * Math.PI) / 180), 0.36 + 0.36 * Math.sin((angle * Math.PI) / 180)]), POLE, y1 + 0.4, z, 0xffffff, low ? 6 : 18), dim([2.3, 1.8, 1.1], powerOf(shop))));
  parts.steel.push(
    turned([[0.2, -0.5], [0.44, -0.3], [0.46, 0], [0.38, 0.03]], POLE, y0, z, 0xb8b6ae, low ? 6 : 14),
    turned([[0.38, -0.03], [0.46, 0], [0.44, 0.28], [0.2, 0.44]], POLE, y1, z, 0xb8b6ae, low ? 6 : 14),
    ...[y0 - 0.24, y1 + 0.1].map((y) => slab(POLE - 0.1, POLE + 0.1, y, y + 0.16, 0, z - 0.3, 0x9a988f)),
    slab(POLE - 0.3, POLE + 0.3, y0 - 0.5, y1 + 0.5, 0, 0.06, 0x9a988f),
  );
}

function upstairs(shop: Shop): void {
  const { parts, low, options: { detail } } = shop;
  const [y0, y1, half] = [15.4, 20, 1.65];
  parts.brick.push(facade(shop, [X0, X1, 14.4, 21.6], BRICK, UPPER.map((x): Opening => [x - half, x + half, y0, y1]), 0.42));
  const lives: readonly Home[] = ['lamp', 'dark', 'lamp'];
  for (const [index, x] of UPPER.entries()) {
    flat(shop, { hole: [x - half, x + half, y0, y1], life: lives[index] ?? 'dark', frame: 0xcfc6b0, tint: [[1, 0.9, 0.78], [1, 1, 1], [0.95, 1, 1.05]][index] as [number, number, number], ...(index === 0 ? { curtain: 0xa8604a } : {}) });
    // 三塊石頭拼的平拱。
    const stone = 0xb8ab92;
    parts.stone.push(sill(shop, [x - half, x + half], y0, stone), polygons([
      [new Vector3(x - half, y1, 0.09), new Vector3(x - 0.42, y1, 0.09), new Vector3(x - 0.52, y1 + 0.8, 0.09), new Vector3(x - half - 0.36, y1 + 0.8, 0.09)],
      [new Vector3(x + 0.42, y1, 0.09), new Vector3(x + half, y1, 0.09), new Vector3(x + half + 0.36, y1 + 0.8, 0.09), new Vector3(x + 0.52, y1 + 0.8, 0.09)],
    ], stone), slab(x - 0.42, x + 0.42, y1 - 0.06, y1 + 1, 0, 0.2, shade(stone, 1.08)));
  }
  // 一戶自己裝的窗型冷氣，墊著一塊木板。
  parts.metal.push(only(block(61, 63, y0 + 0.24, y0 + 1.5, -0.4, 0.95, 0xbfbdb0), 'front', 'left', 'right', 'up', 'down'));
  louver(parts, 62, y0 + 0.36, 0.95, 1.6, 1, 0xa9a799, detail);
  // 壓花鐵皮的簷口：凹進去的飾板、成對的托座、挑出來的簷。
  const frieze = [21.6, 23.2] as const;
  parts.metal.push(
    slab(X0, X1, ...frieze, -0.2, 0.18, TIN),
    cornice([X0, X1], [[0.18, 21.4], [0.34, 21.44], [0.4, 21.66], [0.2, 21.76]], shade(TIN, 1.15)),
    cornice([X0, X1], [[0.18, 23.2], [1.5, 23.24], [1.5, 23.5], [1.78, 23.8], [1.78, 23.95], [0, 24.15]], [shade(TIN, 0.75), shade(TIN, 1.1), shade(TIN, 1.2), shade(TIN, 1.05), shade(TIN, 0.8)]),
  );
  const stations = spread(X0 + 2.2, X1 - 2.2, low ? 3 : 6);
  for (const [index, x] of stations.entries()) {
    for (const dx of low ? [0] : [-0.28, 0.28]) {
      parts.metal.push(bracket(x + dx - 0.15, x + dx + 0.15, 0.18, [[0.02, 21.8], [0.2, 21.86], [0.34, 22.3], [0.62, 22.7], [1.15, 22.86], [1.2, 23.22]], shade(TIN, 1.12)));
    }
    const next = stations[index + 1];
    if (next !== undefined) {
      parts.metal.push(slab(x + 0.7, next - 0.7, 22, 22.9, 0.18, 0.24, shade(TIN, 1.18)));
    }
  }
}

function build(shop: Shop): void {
  const { parts, options: { detail } } = shop;
  parts.brick.push(facade({ ...shop, low: false }, [X0, X1, 0, 14.4], BRICK, [[...DOOR, 0, HEAD], [...FRONT, 0, HEAD], [...STAIR, 0, 9.2]], 0.55));
  for (const [a, b] of [[X0, DOOR[0]], [DOOR[1], FRONT[0]], [FRONT[1], STAIR[0]], [STAIR[1], X1]] as const) {
    parts.stone.push(...footing(shop, [a, b, 1.2], -0.5, 0.07, 0x8f877a));
  }
  display(shop, [FRONT[0], -0.1], [FRONT[1], -0.1], { panes: 3, sill: 2.5, glass: 8.7, paint: NAVY, tile: { size: 0.42, color: (column, row) => shade(row === 4 ? NAVY : 0xd4d0c2, 0.93 + 0.05 * ((column * 3 + row) % 3)) } });
  transom(shop, FRONT, [8.7, HEAD], -0.3, NAVY, 6, false);
  panelDoor(parts, [DOOR[0] + 0.2, DOOR[1] - 0.2], 7.3, -0.5, NAVY, DOOR[1] - 0.6);
  parts.trim.push(...[DOOR[0], DOOR[1] - 0.2].map((x) => post(x, x + 0.2, 0, HEAD, -0.62, -0.36, NAVY)), rail(...DOOR, 7.3, 7.56, -0.62, -0.36, NAVY));
  parts.glass.push(panel(...DOOR, 7.56, HEAD, -0.5, 0xffffff));
  parts.stone.push(only(block(...DOOR, 0, 0.1, -0.5, 0, 0x9a958a), 'up', 'front'));
  stairDoor(shop, STAIR, 0.55, 9.2, 0x5c4a38, 1107);
  interior(shop);
  pole(shop);
  parts.stone.push(cornice([X0, X1], [[0, 14.36], [0.14, 14.4], [0.26, 14.62], [0.26, 14.76], [0, 14.84]], 0xb8ab92));
  fascia(shop, { text: 'BARBER', box: [55, 67.8, 11.3, 13.2], board: 0xd2cab6, ink: NAVY, height: 1.16, tracking: 0.5, lamps: [58, 64.8] });
  upstairs(shop);
  const party: BufferGeometry[] = [];
  roof(shop, party, { x0: X0, x1: X1, back: mass.back, front: -0.2, base: 0, top: 24.4, deck: 22.4, color: COMMON_BRICK, cap: { height: 0.3, out: 0.06, color: 0x9a9184 }, sides: ['left', 'right', 'back'], tone: 0x99938a, units: [[60, -34, 6]], vents: [[54, -16, 0.45], [70, -44, 0.5]] });
  parts.brick.push(...party);
  downspout(parts, X0 + 0.5, 0, 21, 0x4a4038, detail);
}

export const barber: House = {
  build,
  blocks: [mass],
  solids: [mass],
  lights: [
    { at: [61.4, 5.7, 0.45], facing: 180, size: [12.4, 6.2], color: 0xffc890, strength: 1.4 },
    { at: [51.7, 5, 0.45], facing: 180, size: [2.8, 8.2], color: 0xffc890, strength: 0.51 },
    { at: [POLE, 6.4, 1.2], facing: 180, size: [0.7, 3.2], color: 0xffd8b8, strength: 0.5 },
    { at: [61.4, 13.2 + LAMP_UP - 0.1, LAMP_OUT], facing: 'down', size: [7.6, 0.8], color: 0xffc27c, strength: 0.6 },
    { at: [61.4, 13.2 + LAMP_UP - 0.1, LAMP_OUT - 0.2], facing: 0, size: [7.6, 0.8], color: 0xffc27c, strength: 0.6 },
  ],
};
