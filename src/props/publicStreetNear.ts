// 3-1 停車場的左右鄰居（正面朝南、整天曬得到太陽）。西邊：四層的土黃磚樓，一個開間一組三連的大窗，陶磚的菱形與簷口；
// 東邊：三層的紅磚老樓，窄高的窗戴著弧形的窗楣，右邊的店拉著鐵捲門。東邊那棟靠巷子的牆與後面的廠房在 publicStreetAlley.ts。
// 朝 +Z 做，牆面在 z = 0；x 與關卡相同，y = 0 是人行道的頂面。
import { Vector3, type BufferGeometry } from 'three';
import { streaks } from './alleyKit';
import { face, plain } from './interiorKit';
import { clothAwning, fanlight } from './mainSouthKit';
import { post, solid, spout, strip, type Shop, type Spot } from './nightNorthKit';
import { bracket, emblem, molding, reveals } from './northKit';
import { polygons, shade } from './partShapes';
import { quad, spread, timberDoor } from './plazaStores';
import { archFill, darkRooms, facade, footing, inset, plate, ring, roof, sashWindow, steelSash } from './publicStreetKit';
import { barberRoom, luggageRoom } from './publicStreetNearRooms';
import { addressPlate, electricalBox, glassDoor, panel, tube, wall, type Opening } from './storefrontKit';

// ── 西邊：四層的土黃磚樓 ─────────────────────────────────────────────────

const WEST = { x0: -118.9, x1: -61.1, top: 44, depth: 80 } as const;
const [TAN, CREAM, OLIVE, OXBLOOD] = [0xc39a70, 0xddd0b2, 0x4a4f41, 0x74382c];
const WEST_BAYS = Array.from({ length: 4 }, (_, index) => WEST.x0 + 2.7 + index * 13.775).map((left) => [left, left + 11.075] as const);
const WEST_FLOORS = [[16.4, 22], [25.6, 31], [34.4, 39.4]] as const;
export const WEST_COVERS = [{ x0: WEST_BAYS[0]?.[0] ?? 0, x1: WEST_BAYS[1]?.[1] ?? 0, y: 9.9 }];

/** 門與櫥窗都退在牆的後面：人行道的水泥接著鋪進去。 */
const threshold = ({ parts }: Shop, x0: number, x1: number): void => {
  parts.stone.push(plate([[x0, -2.6], [x0, 0], [x1, 0], [x1, -2.6]], -0.03, 0xa39b8b, 'up'));
};

/** 三連窗：中間一大片固定的玻璃，兩旁窄的上下拉窗。blinds 是三扇的捲簾。 */
function tripleWindow(shop: Shop, [a, b, y0, y1]: Opening, blinds: readonly [number, number, number], open: number): void {
  const { parts, low } = shop;
  const [wide, thick, z, tone] = [2.3, 0.36, -0.55, 1.35];
  const lights = [[a, a + wide], [a + wide + thick, b - wide - thick], [b - wide, b]] as const;
  if (low) {
    // 貼在牆上（facade）：上緣留一道暗的，看起來像退進牆裡。
    const [front, top] = [0.1, y1 - 0.3];
    parts.trim.push(polygons([quad(a, b, y0, y1, front - 0.05), quad(a + 0.12, b - 0.12, y0, top, front)], [0x2b2622, OLIVE]));
    const panes = lights.flatMap(([left, right], index) => {
      const hem = Math.min(top - 0.2, y1 - (y1 - y0) * (blinds[index] ?? 0));
      const pane = (from: number, to: number, color: number): { face: Vector3[]; color: number } => ({ face: quad(left + 0.25, right - 0.25, from, to, front + 0.05), color });
      return [pane(y0 + 0.2, hem, 0x3a362f), ...(hem < top - 0.2 ? [pane(hem, top - 0.2, 0xf0dfb8)] : [])];
    });
    parts.inside.push(plain(polygons(panes.map(({ face: outline }) => outline), panes.map(({ color }) => color))));
    parts.glass.push(panel(a + 0.12, b - 0.12, y0, top, front + 0.1, 0xffffff));
    return;
  }
  for (const [index, [left, right]] of lights.entries()) {
    if (index === 1) {
      steelSash(shop, { hole: [left, right, y0, y1], z, columns: 1, rows: 1, color: OLIVE });
      const hem = y1 - (y1 - y0) * blinds[1];
      parts.inside.push(face(left, right, hem, y1, z - 0.4, shade(0xb5a684, tone)), face(left, right, hem, hem + 0.1, z - 0.38, 0x7d705a));
    } else {
      sashWindow(shop, { x0: left, x1: right, y0, y1, frame: OLIVE, deep: 0.5, blind: blinds[index] ?? 0, open: index === 2 ? open : 0, tone });
    }
  }
  parts.trim.push(...[a + wide, b - wide - thick].map((x) => post(x, x + thick, y0, y1, -0.7, -0.3, OLIVE)));
}

/** 理髮店門口的三色柱：白、紅、白、藍，斜斜繞上去。貼著牆的那一面看不到，不畫。 */
function barberStripes([x, z]: Spot, radius: number, [y0, y1]: Spot, low: boolean): BufferGeometry {
  const [colors, steps, band] = [[0xf0ece0, 0xb8332c, 0xf0ece0, 0x2c4f86], low ? 3 : 9, low ? 0.6 : 0.36];
  const at = (step: number, y: number): Vector3 => {
    const angle = -2.1 + (4.2 * step) / steps;
    return new Vector3(x + radius * Math.sin(angle), Math.min(y1, Math.max(y0, y)), z + radius * Math.cos(angle));
  };
  const [faces, tones]: [Vector3[][], number[]] = [[], []];
  const climb = (band * 4 * 4.2) / (Math.PI * 2) / steps;
  for (let step = 0; step < steps; step += 1) {
    for (let turn = -4; turn * band < y1 - y0; turn += 1) {
      const [left, right] = [y0 + turn * band + step * climb, y0 + turn * band + (step + 1) * climb];
      // 兩端切平：整片都在柱子外面的不要。
      if (right + band > y0 + 0.001 && left < y1 - 0.001) {
        const outline = [at(step, left), at(step + 1, right), at(step + 1, right + band), at(step, left + band)];
        faces.push(outline.filter((point, index) => point.distanceTo(outline[(index + 1) % 4] ?? point) > 0.002));
        tones.push(colors[(turn + 4) % 4] ?? 0);
      }
    }
  }
  return polygons(faces, tones);
}

/** 西邊那棟的一樓：兩個開間是同一家店、素面的雨棚；然後是上樓的大門；最右邊是理髮店，門口轉著三色柱。 */
function westGround(shop: Shop): void {
  const { parts, low, options: { detail } } = shop;
  const [first, second, lobby, barber] = WEST_BAYS as unknown as readonly [Spot, Spot, Spot, Spot];
  const head = 10.6;
  parts.brick.push(wall([WEST.x0, WEST.x1, 0, 13.6], 0, TAN, [...[first, second, barber].map(([a, b]): Opening => [a, b, 0, head]), [lobby[0] + 2.6, lobby[1] - 2.6, 0, 9.2]], 1.1));
  for (const x of spread(WEST.x0, WEST.x1 - 2.7, 4)) {
    parts.stone.push(...footing(shop, [x, x + 2.7, 1.8], -0.4, 0.12, 0x9d9484), solid(x - 0.06, x + 2.76, 10.2, 10.7, -0.2, 0.14, CREAM));
  }
  // 櫥窗：深橄欖色的木作，裡面拉下一半的簾子。
  const z = -0.8;
  const show = (a: number, b: number, panes: number): void => {
    parts.trim.push(strip(a, b, 0, 1.9, -1.1, z + 0.1, OLIVE), strip(a, b, 1.9, 2.1, -1.1, z + 0.32, shade(OLIVE, 1.2)));
    steelSash(shop, { hole: [a, b, 2.1, 8.3], z, columns: panes, rows: 1, color: OLIVE });
    steelSash(shop, { hole: [a, b, 8.3, head], z, columns: panes * 2, rows: 1, color: OLIVE });
  };
  show(first[0], first[1], 3);
  show(second[0], second[1] - 3.6, 2);
  show(barber[0] + 3.4, barber[1], 2);
  // 兩扇店門。
  for (const [a, b, paint] of [[second[1] - 3.6, second[1], OLIVE], [barber[0], barber[0] + 3.4, 0x8f2f28]] as const) {
    glassDoor(parts, a + 0.12, b - 0.12, 7.6, -1, paint, b - 0.6);
    steelSash(shop, { hole: [a, b, 7.7, head], z: -1, columns: 1, rows: 1, color: OLIVE });
  }
  clothAwning(parts, { x0: first[0] - 0.2, x1: first[1] + 0.2, wall: [10.9, 0.14], edge: [9.1, 3.8], valance: 0.8, stripe: 2.4, colors: [OXBLOOD, shade(OXBLOOD, 1.05)], scalloped: false }, detail);
  clothAwning(parts, { x0: second[0] - 0.2, x1: second[1] + 0.2, wall: [10.9, 0.14], edge: [9.1, 3.8], valance: 0.8, stripe: 2.4, colors: [OXBLOOD, shade(OXBLOOD, 1.05)], scalloped: false }, detail);
  // 皮箱店的捲簾放下一截，擋早上的太陽。
  parts.inside.push(face(first[0], first[1], 8.4, head, z - 0.5, 0xd8c79f), face(second[0], second[1] - 3.6, 9.2, head, z - 0.5, 0xd8c79f));
  luggageRoom(shop, [WEST.x0 + 0.5, lobby[0] + 1], 2.1);
  barberRoom(shop, [barber[0] - 1.2, WEST.x1 - 0.5], [barber[0] + 3.4, barber[1]]);
  const pole = barber[0] - 0.95;
  parts.trim.push(
    barberStripes([pole, 0.62], 0.26, [5.2, 7.8], low),
    tube(0.33, 0.33, 0.3, pole, 4.9, 0.62, 0xc9ccc8, low ? 4 : 10),
    tube(0.14, 0.33, 0.42, pole, 7.8, 0.62, 0xc9ccc8, low ? 4 : 10),
    solid(pole - 0.09, pole + 0.09, 5.02, 5.18, 0, 0.5, 0x55585a),
    solid(pole - 0.09, pole + 0.09, 7.84, 8, 0, 0.5, 0x55585a),
  );
  // 上樓的大門：陶磚的框、弧頂。
  const [a, b] = [lobby[0] + 2.6, lobby[1] - 2.6];
  parts.stone.push(ring(shop, [a, b], [9.2, 10.9], 1.15, 0.3, [CREAM, shade(CREAM, 0.9)], [15, 7]), post(a - 1.1, a, 0, 9.2, 0, 0.3, CREAM), post(b, b + 1.1, 0, 9.2, 0, 0.3, CREAM));
  fanlight(parts, [a, b], 9.2, 1.7, 0.05, OLIVE, detail);
  parts.inside.push(plain(archFill([a, b], 9.2, 1.7, 0.02, 0x4a4438, low ? 5 : 10)));
  parts.trim.push(reveals([a, b, 0, 9.2], -1.1, 1.3, OLIVE));
  timberDoor(parts, a + 0.3, b - 0.3, 7.4, -2.3, 0x6b4a2c, b - 0.8, detail);
  parts.trim.push(solid(a, b, 7.4, 9.2, -2.5, -2.3, OLIVE), post(a, a + 0.3, 0, 7.4, -2.5, -2.2, OLIVE), post(b - 0.3, b, 0, 7.4, -2.5, -2.2, OLIVE));
  darkRooms(shop, [a - 0.4, b + 0.4, 0, 9.4], -8, 1.6);
  threshold(shop, WEST.x0, WEST.x1);
  addressPlate(parts, 233, (a + b) / 2, 8.1, -2.26);
}

function westUpper(shop: Shop): void {
  const { parts, low, options: { detail } } = shop;
  const { x0, x1, top } = WEST;
  const holes = WEST_FLOORS.flatMap(([y0, y1]) => WEST_BAYS.map(([a, b]): Opening => [a + 0.4, b - 0.4, y0, y1]));
  parts.brick.push(facade(shop, [x0, x1, 13.6, 41.2], TAN, holes, 0.6));
  const blinds: readonly (readonly [number, number, number])[] = [[0.3, 0.45, 0.3], [0, 0.12, 0], [0.6, 0.6, 0.6], [0.2, 0.35, 0.5], [0.5, 0.2, 0.2], [0.85, 0.85, 0.85], [0.15, 0.3, 0], [0.4, 0.4, 0.1], [0, 0.25, 0.35], [0.3, 0.1, 0.3], [0.55, 0.5, 0.55], [0.1, 0.7, 0.2]];
  for (const [index, hole] of holes.entries()) {
    tripleWindow(shop, hole, blinds[index] ?? [0, 0, 0], index % 5 === 1 ? 1.1 : 0);
  }
  for (const [y0, y1] of WEST_FLOORS) {
    parts.stone.push(solid(x0, x1, y0 - 0.45, y0, -0.55, 0.16, CREAM));
    if (!low) {
      parts.brick.push(...WEST_BAYS.map(([a, b]) => solid(a + 0.2, b - 0.2, y1, y1 + 0.7, 0, 0.06, shade(TAN, 0.86))));
    }
  }
  // 陶磚：腰帶、樓板位置的菱形、磚柱頂的方塊；簷口往外挑兩英尺。
  const spots = WEST_BAYS.flatMap(([a, b]) => [23.55, 32.45].flatMap((y) => (low ? [0.5] : [0.2, 0.5, 0.8]).map((t) => [a + (b - a) * t, y] as const)));
  const tile = (size: number): Spot[] => [[-size, 0], [0, -size], [size, 0], [0, size]];
  parts.stone.push(
    molding([[x0, 0], [x1, 0]], [[0, 13.6], [0.3, 13.7], [0.3, 14.2], [0.5, 14.5], [0.5, 14.8], [0, 14.95]], CREAM),
    ...spots.map(([x, y], index) => emblem(tile(index % 3 === 1 || low ? 0.72 : 0.45), [x, y], 0, 0.1, index % 3 === 1 ? CREAM : 0x7d9a86, detail)),
    molding([[x0, 0], [x1, 0]], [[0, 40.4], [0.3, 40.5], [0.3, 41.2], [1.5, 41.35], [1.7, 41.8], [1.8, 42.3], [0.1, 42.5]], CREAM),
    ...(low ? [] : spread(x0 + 0.7, x1 - 0.7, 22).map((x) => bracket(x - 0.22, x + 0.22, 0.28, [[0.1, 40.5], [0.5, 40.8], [1, 41.2], [1, 41.32]], CREAM))),
    // 女兒牆中間高起來的一段。
    solid(-96.6, -83.4, 42.5, top, -0.5, 0.1, CREAM),
  );
  parts.brick.push(solid(x0, x1, 42.4, 43.4, -0.6, 0.02, TAN));
  parts.stains.push(...[[-104, 24, 40.4, 9, 1.6], [-76, 22, 40.4, 7, 1.4], [-92, 40, 15.9, 12, 0.9], [-100, 30, 25.1, 8, 1.2], [-74, 20, 33.9, 7, 1.2]].map(([x = 0, width = 0, y = 0, count = 0, long = 0], index) => streaks(detail)(x, width, y, count, long, 0, 610 + index)));
  darkRooms(shop, [x0 + 0.6, x1 - 0.6, 15.6, 40], -2.4, 1.35);
}

export function nearWest(shop: Shop): void {
  const { x0, x1, top, depth } = WEST;
  westGround(shop);
  westUpper(shop);
  spout(shop, x1 - 0.5, 0, 40, 0x6a6252);
  roof(shop, shop.parts.brick, { sides: ['back', 'left', 'right'], x0, x1, back: -depth, front: 0, base: 0, top: top - 0.6, deck: 41, color: 0xb08a68, tone: 0xa9a496, cap: { height: 0.3, out: 0.06, color: 0xa99c82 }, units: [[-104, -30, 9], [-78, -46, 8]], vents: [[-92, -22, 0.6], [-70, -26, 0.45]] });
}

// ── 東邊：三層的紅磚老樓 ─────────────────────────────────────────────────

export const EAST_FRONT = { x0: 56, x1: 110, top: 38, depth: 45 } as const;
const [RED, HOOD, IRONWORK] = [0xa5614a, 0xcdbf9f, 0x565a48];
const EAST_WINDOWS = spread(61.2, 104.8, 6);
const EAST_FLOORS = [[16.2, 22.8], [26.4, 32.4]] as const;

/** 東邊那棟的正面：鑄鐵的店面、七扇窄窗戴著弧形的窗楣、鐵皮的簷口。 */
export function nearEastFront(shop: Shop): void {
  const { parts, low, rng, options: { detail } } = shop;
  const { x0, x1, top } = EAST_FRONT;
  const half = 1.6;
  const holes = EAST_FLOORS.flatMap(([y0, y1]) => EAST_WINDOWS.map((x): Opening => [x - half, x + half, y0, y1]));
  parts.brick.push(facade(shop, [x0, x1, 13.4, 35], RED, holes, 0.55));
  for (const [index, [a, b, c, d]] of holes.entries()) {
    const blind = [0.25, 0.6, 0, 0.42, 0.18, 0.8, 0.35, 0.1, 0.5, 0.3, 0.3, 0, 0.65, 0.22][index] ?? 0;
    sashWindow(shop, { x0: a, x1: b, y0: c, y1: d, frame: 0xe4d9c0, deep: inset(shop, 0.5), blind, open: index % 5 === 2 ? 1.3 : 0, tone: 1.35, ...(index % 4 === 3 ? { curtain: 0xd9c9a6 } : {}) });
    parts.stone.push(solid(a - 0.3, b + 0.3, c - 0.42, c, -0.5, 0.28, HOOD), ring(shop, [a, b], [d, d + 0.85], 0.5, 0.3, [HOOD, shade(HOOD, 0.95)], [7, 4]));
    // 窗楣的弧與窗頂之間填平。
    parts.stone.push(archFill([a, b], d, 0.85, 0.06, shade(HOOD, 0.9), low ? 4 : 8));
  }
  darkRooms(shop, [x0 + 0.4, x1 - 0.4, 15.6, 33.4], -2.2, 1.35);

  // 一樓：磚墩之間是鑄鐵的柱子與橫樑。左邊的店拉著百葉窗，中間上樓的門，右邊的店鐵捲門還沒開。
  const [left, stair, right] = [[58.4, 77.6], [80.4, 85.6], [88.4, 107.6]] as const;
  parts.brick.push(wall([x0, x1, 0, 13.4], 0, RED, [left, stair, right].map(([a, b]): Opening => [a, b, 0, 10.4]), 1.2));
  parts.metal.push(molding([[x0, 0], [x1, 0]], [[0.04, 10.4], [0.2, 10.45], [0.2, 11.7], [0.34, 11.75], [0.34, 12], [0.6, 12.3], [0.6, 12.6], [0, 12.75]], IRONWORK));
  for (const [a, b] of [[x0, left[0]], [left[1], stair[0]], [stair[1], right[0]], [right[1], x1]] as const) {
    parts.stone.push(...footing(shop, [a, b, 1.6], -0.4, 0.12, 0x958b7b));
  }
  parts.metal.push(...[left[0], left[1] - 0.45, 71.2, 64.8, right[0], right[1] - 0.45].map((x) => post(x, x + 0.45, 0, 10.4, -0.5, 0.05, IRONWORK)));
  parts.trim.push(strip(left[0], left[1], 0, 2, -1.1, -0.55, IRONWORK));
  steelSash(shop, { hole: [left[0], left[1], 2, 8.2], z: -0.7, columns: 6, rows: 1, color: IRONWORK });
  steelSash(shop, { hole: [left[0], left[1], 8.2, 10.4], z: -0.7, columns: 12, rows: 1, color: IRONWORK });
  parts.inside.push(face(left[0], left[1], 2, 10.4, -1.1, 0x5a5042), ...(low ? [] : spread(2.3, 9.9, 19).map((y) => face(left[0], left[1], y, y + 0.27, -1.05, 0xcdbf9d))));
  // 鐵捲門：一片一片的鐵片，底下一根橫桿、兩邊的滑軌。
  const slats = low ? 1 : 22;
  parts.metal.push(
    ...spread(0.35, 9.4, slats).slice(0, -1).map((y) => panel(right[0] + 0.45, right[1] - 0.45, y + (low ? 0 : 0.03), y + 9.05 / slats, -0.62, shade(0x9aa09c, low ? 1 : 0.94 + 0.1 * rng()))),
    panel(right[0], right[1], 0, 10.4, -0.68, 0x3f4341),
    solid(right[0] + 0.45, right[1] - 0.45, 0, 0.35, -0.7, -0.5, 0x747a76),
    solid(right[0] + 0.45, right[1] - 0.45, 9.4, 10.4, -0.7, -0.2, 0x868c87),
  );
  parts.trim.push(reveals([stair[0], stair[1], 0, 10.4], -1.2, 1.2, IRONWORK), post(stair[0], stair[0] + 0.5, 0, 7.4, -2.5, -2.3, IRONWORK), post(stair[1] - 0.5, stair[1], 0, 7.4, -2.5, -2.3, IRONWORK));
  timberDoor(parts, stair[0] + 0.5, stair[1] - 0.5, 7.4, -2.4, 0x3f5648, stair[1] - 1, detail);
  steelSash(shop, { hole: [stair[0], stair[1], 7.4, 10.4], z: -2.4, columns: 2, rows: 1, color: IRONWORK });
  darkRooms(shop, [stair[0] - 0.4, stair[1] + 0.4, 0, 14.6], -8, 1.6);
  threshold(shop, x0, x1);
  addressPlate(parts, 219, (stair[0] + stair[1]) / 2, 9.6, -2.3);

  // 簷口：鐵皮的，一對一對的牛腿；右端離隔壁只有一英尺，折不回去，用一塊大托座收掉。
  parts.metal.push(
    solid(x1 - 0.8, x1, 34, 38.05, -0.3, 2.3, shade(IRONWORK, 1.12)),
    molding([[x0, -1.5], [x0, 0], [x1 - 0.7, 0]], [[0.02, 34.4], [0.24, 34.5], [0.24, 36], [1.7, 36.3], [1.7, 36.7], [2.1, 37.2], [2.15, 37.6], [0, 37.95]], IRONWORK),
    ...spread(x0 + 1.6, x1 - 2.6, low ? 6 : 12).flatMap((x) => (low ? [0] : [-0.5, 0.5]).map((dx): BufferGeometry => bracket(x + dx - 0.2, x + dx + 0.2, 0.22, low ? [[0.1, 34.6], [1.4, 36.28]] : [[0.1, 34.6], [0.35, 34.9], [0.6, 35.5], [1.35, 36], [1.4, 36.28]], shade(IRONWORK, 1.12)))),
  );
  parts.stains.push(...EAST_WINDOWS.map((x, index) => streaks(detail)(x, 3.2, 15.8, 4, 1.8, 0, 640 + index)), streaks(detail)(83, 48, 34.3, 14, 2.4, 0, 660));
  electricalBox(parts, 79.6, 3.2, 0, 10.2);
  spout(shop, x1 - 1.3, 0, 34.4, 0x5d5a4c);
  roof(shop, parts.brick, { sides: ['right'], x0, x1, back: -EAST_FRONT.depth, front: 0, base: 0, top, deck: 35, color: 0x9a5c46, tone: 0x9f998c, cap: { height: 0.25, out: 0.06, color: 0x9c8f78 }, units: [[72, -22, 8]], vents: [[96, -26, 0.6], [88, -12, 0.45]] });
}
