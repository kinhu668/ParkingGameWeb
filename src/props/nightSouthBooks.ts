// 2-2 的二手書店 Candle End Used Books（停車場的另一邊）：淺黃的老磚樓、紅磚的橫帶，酒紅的木造店面；右邊一個凸出來、堆滿書的大凸窗，窗裡睡著一隻貓。
// 單位是英尺，座標與整排建築相同（nightSouth.ts）。
import { SphereGeometry, Vector3, type BufferGeometry } from 'three';
import { createRng, type Rng } from '../core/rng';
import { signText } from '../level/environmentSigns';
import type { LightPanel } from '../render/lightBake';
import { turned, type AlleyParts } from './alleyKit';
import { dim } from './cinemaKit';
import type { Lamp } from './cinemaLobby';
import { glowing, pick, type Rgb } from './interiorKit';
import { tinted } from './lotProps';
import { bar, block, only } from './partShapes';
import { bookRow } from './plazaInterior';
import { lettering } from './signLetters';
import { addressPlate, airConditioner, downspout, panel, pottedShrub, roofVent, shell, stain, wall, type BuildingBlock, type BuildingOptions, type Opening } from './storefrontKit';
import { along, bothSides, chamber, crate, emptyRoom, furnish, panelDoor, pendant, post, quad, rail, round, sheet, shopWindow, signLamp, slab, spread, upperWindows, wallLantern, type Room } from './nightSouthKit';
import { polygons, shade } from './victorianHouse';

const [X0, X1, TOP] = [84, 125, 24];
const [WALL_Z, FRONT_Z] = [-0.35, -0.3];
const SHOP = { x0: 85.5, x1: 123.5 } as const;
/** 退進去的門：前面寬、門那一端窄。 */
const DOOR = { x0: 86.2, x1: 92.6, door0: 87.6, door1: 91.2, back: -3.1 } as const;
const FLAT = { x0: 93.6, x1: 102.4 } as const;
/** 凸窗的平面圖：貼牆的兩點與往外凸的兩點。 */
const BAY = { x0: 104.7, x1: 121.5, in0: 106.9, in1: 119.3, out: 2.35 } as const;
const FASCIA = { y0: 10.2, y1: 12.3 } as const;
/** 女兒牆：兩側矮、中間高。 */
const PARAPET = { top: 22.5, x0: 98.6, x1: 110.4 } as const;

const BRICK = 0xb39269;
const BAND = 0x8a4a35;
const STONE = 0xc9bc9f;
const WINE = 0x5c242a;
const GOLD = 0xd0a552;
const COPPER = 0x5d7d70;
const IRON = 0x22201e;
const STYLE = { sill: 2.05, glass: 7.2, head: 8.6, color: WINE, line: GOLD } as const;

export const BOOK_SOLIDS: readonly BuildingBlock[] = [
  { x0: X0, x1: DOOR.x0, front: 0, back: -49, top: TOP },
  { x0: DOOR.x0, x1: DOOR.x1, front: DOOR.back, back: -49, top: TOP },
  { x0: DOOR.x0, x1: DOOR.x1, front: 0, back: DOOR.back, base: STYLE.head, top: TOP },
  { x0: DOOR.x1, x1: X1, front: 0, back: -49, top: TOP },
];

export const BOOK_LIGHTS: readonly LightPanel[] = [
  { at: [(BAY.in0 + BAY.in1) / 2, 5.2, BAY.out + 0.2], facing: 180, size: [BAY.in1 - BAY.in0, 6], color: 0xffb765, strength: 1.35 },
  { at: [(FLAT.x0 + FLAT.x1) / 2, 5.2, 0.1], facing: 180, size: [FLAT.x1 - FLAT.x0, 6], color: 0xffb765, strength: 1.1 },
  { at: [89.4, 7.9, -1.5], facing: 'all', size: [0.8, 0.8], color: 0xffbf78, strength: 0.5 },
  { at: [112.4, 13.2, 1.95], facing: 'down', size: [18, 1], color: 0xffc98c, strength: 0.6 },
  { at: [112.4, 12.9, 1.95], facing: 0, size: [18, 1], color: 0xffc98c, strength: 0.6 },
];

// ── 正面 ─────────────────────────────────────────────────────────────────

/** 凸窗：三面玻璃、木框，頂上一片長了銅綠的斜頂。 */
function bayWindow(parts: AlleyParts, low: boolean): void {
  const { x0, x1, in0, in1, out } = BAY;
  shopWindow(parts, [x0, FRONT_Z], [in0, out], 1, STYLE, low);
  shopWindow(parts, [in0, out], [in1, out], 3, STYLE, low);
  shopWindow(parts, [in1, out], [x1, FRONT_Z], 1, STYLE, low);
  // 轉角的柱。
  for (const x of [in0, in1]) {
    parts.trim.push(only(block(x - 0.2, x + 0.2, 0.34, STYLE.head + 0.1, out - 0.3, out + 0.08, shade(WINE, 1.15)), 'front', 'left', 'right'));
  }
  const [foot, high, lip] = [8.86, 10.05, 0.3];
  const eave = [[x0 - 0.3, WALL_Z], [in0 - 0.12, out + lip], [in1 + 0.12, out + lip], [x1 + 0.3, WALL_Z]] as const;
  const [a, b, c, d] = eave.map(([x, z]) => new Vector3(x, foot, z)) as [Vector3, Vector3, Vector3, Vector3];
  const [ridge0, ridge1] = [new Vector3(in0 + 0.5, high, WALL_Z), new Vector3(in1 - 0.5, high, WALL_Z)];
  parts.metal.push(polygons([[a, b, ridge0], [b, c, ridge1, ridge0], [c, d, ridge1]], [shade(COPPER, 0.92), COPPER, shade(COPPER, 0.92)]));
  parts.trim.push(polygons([[a, d, c, b].map((point) => point.clone().setY(foot - 0.13))], shade(WINE, 0.7)));
  for (const [from, to] of [[eave[0], eave[1]], [eave[1], eave[2]], [eave[2], eave[3]]] as const) {
    along(parts, from, to, (part, length) => {
      part.trim.push(rail(0, length, foot - 0.13, foot + 0.02, -0.1, 0, shade(WINE, 1.25)));
    });
  }
  // 斜頂上一道一道的立縫。
  for (const t of low ? [] : spread(0, 1, 9)) {
    const [at, to] = [b.clone().lerp(c, t), ridge0.clone().lerp(ridge1, t)];
    parts.metal.push(only(bar([at.x, at.y + 0.02, at.z], [to.x, to.y + 0.02, to.z], 0.07, shade(COPPER, 1.12)), 'left', 'right', 'up'));
  }
}

function shopfront(parts: AlleyParts, options: BuildingOptions): void {
  const { lampsLit, detail } = options;
  const low = detail === 'low';
  bayWindow(parts, low);
  shopWindow(parts, [FLAT.x0, FRONT_Z], [FLAT.x1, FRONT_Z], 2, STYLE, low);
  // 柱子：木作的壁柱。
  for (const [a, b] of [[SHOP.x0, DOOR.x0], [DOOR.x1, FLAT.x0], [FLAT.x1, BAY.x0], [BAY.x1, SHOP.x1]] as const) {
    const wide = b - a > 1.6;
    parts.trim.push(
      slab(a, b, 0, 0.9, -0.7, 0.02, shade(WINE, 0.7)),
      post(a, b, 0.9, FASCIA.y0, -0.7, -0.08, WINE),
      slab(a + 0.2, b - 0.2, 1.3, wide ? 4.3 : 8.6, -0.08, -0.02, shade(WINE, 1.25)),
      ...(wide ? [slab(a + 0.2, b - 0.2, 4.7, 8.6, -0.08, -0.02, shade(WINE, 1.25))] : []),
      slab(a - 0.05, b + 0.05, 9, 9.3, -0.7, 0.1, GOLD),
    );
  }
  // 窗與橫匾之間的板子。
  for (const [a, b] of [[DOOR.x0, DOOR.x1], [FLAT.x0, FLAT.x1], [BAY.x0, BAY.x1]] as const) {
    parts.trim.push(rail(a, b, STYLE.head, FASCIA.y0, -0.7, -0.12, shade(WINE, 0.85)));
  }
  // 退進去的門：兩側斜的木板（一邊貼著傳單）、門、氣窗、頂上的板子與吊燈。
  const { x0, x1, door0, door1, back } = DOOR;
  for (const [from, to, seed] of [[[x0, FRONT_Z], [door0, back], 0], [[door1, back], [x1, FRONT_Z], 1]] as const) {
    along(parts, from, to, (part, length) => {
      part.trim.push(rail(0, length, 0, STYLE.head, -0.3, 0, WINE), ...[[0.7, 3], [3.5, 8]].map(([a = 0, b = 0]) => slab(0.35, length - 0.35, a, b, 0, 0.06, shade(WINE, 1.2))));
      for (const [index, color] of (low ? [] : [0xe3d9bd, 0x86a3a0, 0xd9a65a, 0xe3d9bd, 0xb5583e]).entries()) {
        const [x, y] = [0.62 + (index % 2) * 0.95, 4 + Math.floor(index / 2) * 1.25 + 0.1 * ((index + seed) % 2)];
        part.matte.push(panel(x, x + 0.72, y, y + 0.98, 0.075, color), panel(x + 0.1, x + 0.62, y + 0.45, y + 0.86, 0.085, shade(color, 0.55)), panel(x + 0.1, x + 0.5, y + 0.2, y + 0.26, 0.085, shade(color, 0.5)));
      }
    });
  }
  const [left, right, high] = [door0 + 0.28, door1 - 0.28, 7.2];
  parts.trim.push(
    ...[[door0, left], [right, door1]].map(([a = 0, b = 0]) => post(a, b, 0, STYLE.head, back - 0.2, back + 0.12, WINE)),
    rail(left, right, high, high + 0.35, back - 0.2, back + 0.12, WINE),
    polygons([[new Vector3(x0, STYLE.head, FRONT_Z), new Vector3(door0, STYLE.head, back), new Vector3(door1, STYLE.head, back), new Vector3(x1, STYLE.head, FRONT_Z)]], shade(WINE, 0.8)),
  );
  parts.glass.push(panel(left, right, high + 0.35, STYLE.head, back, 0xffffff));
  panelDoor(parts, [left, right], high, back, 0x35543f, left + 0.23);
  const glass: Rgb = lampsLit ? (low ? [2, 1.35, 0.6] : [3, 1.95, 0.85]) : [0.7, 0.62, 0.45];
  parts.inside.push(glowing(turned([[0.02, 0], [0.24, 0.06], [0.34, 0.3], [0.24, 0.54], [0.1, 0.6]], 89.4, 7.5, -1.5, 0, low ? 6 : 12), glass));
  parts.metal.push(turned([[0.12, 0.6], [0.05, 0.7], [0.05, 1.1]], 89.4, 7.5, -1.5, IRON, 6));

  // 橫匾、線腳、一排彎頸燈。
  const { y0, y1 } = FASCIA;
  parts.trim.push(
    slab(SHOP.x0, SHOP.x1, y0, y1, -0.6, 0.02, shade(WINE, 0.9)),
    ...[y0 + 0.18, y1 - 0.24].map((y) => rail(SHOP.x0 + 0.4, SHOP.x1 - 0.4, y, y + 0.06, 0.02, 0.06, GOLD)),
    slab(SHOP.x0 - 0.1, SHOP.x1 + 0.1, y1, y1 + 0.18, -0.5, 0.3, WINE),
    slab(SHOP.x0 - 0.2, SHOP.x1 + 0.2, y1 + 0.18, y1 + 0.38, -0.5, 0.6, shade(WINE, 1.3)),
  );
  parts.letters.push(lettering(signText('city_street', 'CANDLE END USED BOOKS'), { x: 112.4, y: y0 + 0.46, z: 0.03, height: 1.2, depth: 0, color: 0xf0dfb4 }, detail));
  for (const x of [89.4, ...spread(104.6, 120.2, 3)]) {
    signLamp(parts, x, 13.2, WALL_Z, 1.95 - WALL_Z, IRON, [2.7, 1.9, 1], options);
  }
  candleSign(parts, options);
  wallLantern(parts, 103.55, 5.9, -0.02, options);
  // 門外的特價書車與一盆花。
  bargainCart(parts, low);
  pottedShrub(parts, 92.9, 0.85, 0.6, 0x7a4a36, 0x5c7d4e, detail, 881);
  addressPlate(parts, 85.9, 6.6, -0.02);
}

/** 掛在鐵架上的小木牌：一截蠟燭，火焰是亮的。 */
function candleSign(parts: AlleyParts, { lampsLit, detail }: BuildingOptions): void {
  const low = detail === 'low';
  const [x, y, z] = [103.55, 15.4, 1.75];
  const sides = low ? 10 : 22;
  parts.enamel.push(
    ...bothSides([x, y, z], 0.1, () => [
      round(0, 0, 0, 1.15, GOLD, sides),
      round(0, 0, 0.01, 1.04, 0x2b2f3a, sides),
      panel(-0.2, 0.2, -0.62, 0.1, 0.02, 0xe9dcb8),
      panel(-0.46, 0.46, -0.76, -0.62, 0.02, GOLD),
    ]),
  );
  parts.inside.push(...bothSides([x, y, z], 0.1, () => [glowing(polygons([[new Vector3(-0.13, 0.26, 0.03), new Vector3(0, 0.14, 0.03), new Vector3(0.13, 0.26, 0.03), new Vector3(0.1, 0.44, 0.03), new Vector3(0, 0.72, 0.03), new Vector3(-0.1, 0.44, 0.03)]], 0), lampsLit ? (low ? [1.8, 0.95, 0.25] : [3.6, 1.9, 0.5]) : [0.8, 0.55, 0.2])]));
  parts.metal.push(
    only(bar([x, y + 1.42, WALL_Z], [x, y + 1.42, z + 1.05], 0.1, IRON), 'left', 'right', 'up', 'down', 'front'),
    only(bar([x, y + 0.3, WALL_Z], [x, y + 1.38, z + 0.2], 0.06, IRON), 'left', 'right', 'up', 'down'),
    slab(x - 0.12, x + 0.12, y + 0.1, y + 1.7, WALL_Z, WALL_Z + 0.08, IRON),
    ...[-0.6, 0.6].map((dz) => only(bar([x, y + 0.92, z + dz], [x, y + 1.42, z + dz], 0.04, IRON), 'left', 'right', 'up', 'down')),
  );
}

function bargainCart(parts: AlleyParts, low: boolean): void {
  const rng = createRng(0xca47);
  const [x0, x1, z] = [95.2, 100.4, 1.95];
  const wood = 0x6b4a30;
  for (const y of [0.75, 2.15]) {
    parts.trim.push(crate(x0, x1, y - 0.1, y, z - 1.1, z, wood), rail(x0, x1, y, y + 0.22, z - 0.06, z + 0.02, shade(wood, 1.2)));
    parts.matte.push(bookRow([x0 + 0.12, z - 0.3], [x1 - 0.12, z - 0.3], y, 1.05, low ? 6 : 1.7, rng));
  }
  parts.trim.push(...[x0, x1 - 0.1].map((x) => only(block(x, x + 0.1, 0.3, 3.3, z - 1.1, z, shade(wood, 1.1)), 'front', 'left', 'right', 'up')), sheet(x0, x1, 0.65, 3.2, z - 0.85, shade(wood, 0.6)));
  parts.metal.push(...[x0 + 0.25, x1 - 0.25].map((x) => round(x, 0.26, z - 0.1, 0.26, 0x2a2b2c, low ? 6 : 12)));
}

/** 磚牆：紅磚的橫帶、四扇窗、中間高起來的女兒牆與一個圓的通風口。 */
function masonry(parts: AlleyParts, options: BuildingOptions, rng: Rng): void {
  const low = options.detail === 'low';
  const holes: Opening[] = upperWindows(
    parts,
    [{ x: 90, life: 'blind' }, { x: 99.5, life: 'dark' }, { x: 109, life: 'curtain' }, { x: 118.5, life: 'dark' }],
    { half: 1.7, y0: 15, y1: 19.8, z: WALL_Z, deep: 0.5, frame: 0x5c242a, stone: STONE, bright: 1.25 },
    options,
    rng,
  );
  const [low_, high] = [PARAPET.top - 0.4, TOP - 0.4];
  parts.brick.push(
    wall([SHOP.x0, SHOP.x1, FASCIA.y1, low_], WALL_Z, BRICK, holes, 0.55),
    ...[[X0, SHOP.x0], [SHOP.x1, X1]].map(([a = 0, b = 0]) => only(block(a, b, 0.9, low_, -0.9, 0, BRICK), 'front', 'left', 'right')),
    only(block(PARAPET.x0, PARAPET.x1, low_, high, -1.2, 0, BRICK), 'front', 'left', 'right', 'back'),
    rail(SHOP.x0, SHOP.x1, 21.2, 21.5, WALL_Z, -0.12, BAND),
    rail(SHOP.x0, SHOP.x1, 21.5, low_, WALL_Z, 0, BRICK),
  );
  // 紅磚的橫帶繞過窗。
  for (const y of [14.05, 17.2, 20.6]) {
    const stops = [SHOP.x0, ...holes.filter(([, , c, d]) => y > c - 0.4 && y < d + 0.7).flatMap(([a, b]) => [a, b]), SHOP.x1];
    for (let index = 0; index + 1 < stops.length; index += 2) {
      parts.brick.push(panel(stops[index] ?? 0, stops[index + 1] ?? 0, y, y + 0.45, WALL_Z + 0.02, BAND));
    }
    parts.brick.push(...[[X0, SHOP.x0], [SHOP.x1, X1]].map(([a = 0, b = 0]) => panel(a, b, y, y + 0.45, 0.02, BAND)));
  }
  for (const x of spread(SHOP.x0 + 0.6, SHOP.x1 - 0.6, low ? 16 : 40)) {
    parts.brick.push(only(block(x - 0.22, x + 0.22, 20.85, 21.2, WALL_Z, -0.12, shade(BRICK, 1.08)), 'front', 'left', 'right', 'down'));
  }
  const middle = (PARAPET.x0 + PARAPET.x1) / 2;
  const sides = low ? 10 : 24;
  parts.stone.push(
    ...[[X0, SHOP.x0], [SHOP.x1, X1]].map(([a = 0, b = 0]) => slab(a, b, 0, 0.9, -0.9, 0.06, shade(STONE, 0.65))),
    slab(PARAPET.x0 - 0.2, PARAPET.x1 + 0.2, high, TOP, -1.3, 0.3, STONE),
    round(middle, 22.35, 0.02, 0.86, STONE, sides),
    round(middle, 22.35, 0.03, 0.62, 0x24211d, sides),
  );
  parts.trim.push(...[-0.36, -0.12, 0.12, 0.36].map((dy) => panel(middle - 0.5 + Math.abs(dy) * 0.4, middle + 0.5 - Math.abs(dy) * 0.4, 22.3 + dy, 22.42 + dy, 0.05, 0x6b665b)));
  downspout(parts, X1 - 0.75, 0, 21.8, 0x5a5047, options.detail);
  parts.stains.push(stain(92, 12, PARAPET.top - 0.4, low ? 3 : 7, 2.8, 0.01, 511), stain(116, 13, PARAPET.top - 0.4, low ? 3 : 7, 2.4, 0.01, 512), stain(104.5, 11, TOP - 0.4, low ? 3 : 6, 2, 0.01, 513));
}

function roof(parts: AlleyParts, { detail }: BuildingOptions): void {
  const deck = 20.8;
  shell(parts, parts.brick, { x0: X0, x1: X1, back: -49, front: -0.05, base: 0, top: PARAPET.top, deck, color: shade(BRICK, 0.88), cap: { height: 0.4, out: 0.25, color: 0xa89c84 } });
  airConditioner(parts, 98, deck, -30, 7, detail);
  roofVent(parts, 114, deck, -16, 0.45, detail);
  parts.brick.push(only(block(117, 119.6, deck, 26, -34, -31.4, 0x8a4a35), 'front', 'left', 'right', 'back'));
  parts.stone.push(block(116.8, 119.8, 26, 26.35, -34.2, -31.2, 0xa59a86));
}

// ── 店裡 ─────────────────────────────────────────────────────────────────

const ROOM = { x0: 84.9, x1: 124.1, top: 9.9, back: -22 } as const;
const PENDANTS = [91, 99, 107, 115, 121].flatMap((x) => [-4.8, -12.6].map((z) => ({ x, z })));
const LAMPS: readonly Lamp[] = [
  ...PENDANTS.map(({ x, z }): Lamp => ({ at: [x, 6.9, z], light: [0.82, 0.54, 0.26], reach: 4.4 })),
  ...[91, 101, 111, 120].map((x): Lamp => ({ at: [x, 8.8, -19.2], light: [0.9, 0.6, 0.3], reach: 4 })),
  ...[108.6, 113.1, 117.6].map((x): Lamp => ({ at: [x, 7, 0.6], light: [0.95, 0.62, 0.3], reach: 3.2 })),
  ...[95.8, 100.2].map((x): Lamp => ({ at: [x, 6.9, -1.4], light: [0.9, 0.58, 0.28], reach: 3.2 })),
];
const COVERS = [0x7d2a26, 0x23415e, 0x2f5a48, 0xc79c42, 0x53324f, 0xb5562f, 0x2f6f78, 0xd8cdb4, 0x202a33, 0x8c5a36] as const;

/** 從左 from 到右 to 的一座書架：背板、層板、直的隔板與一排一排的書。 */
function bookcase({ solid, low, rng }: Room, [ax, az]: readonly [number, number], [bx, bz]: readonly [number, number], base: number, rows: number, thick: number): void {
  const [length, gap, wood] = [Math.hypot(bx - ax, bz - az), 1.18, 0x6b4427];
  const top = base + rows * gap;
  const pieces = [
    sheet(0, length, 0, top, -0.5, shade(wood, 0.4)),
    rail(0, length, 0, base, -0.5, 0.05, wood),
    ...Array.from({ length: rows }, (_, row) => bookRow([0.06, -0.12], [length - 0.06, -0.12], base + row * gap + 0.05, gap - 0.12, low ? 11 : thick, rng)),
    ...Array.from({ length: rows + 1 }, (_, row) => rail(0, length, base + row * gap - 0.05, base + row * gap + 0.05, -0.5, 0.04, wood)),
    ...spread(0, length, Math.max(1, Math.round(length / (low ? 9 : 3.6)))).map((x) => post(Math.max(0, x - 0.06), Math.min(length, x + 0.06), 0, top + 0.12, -0.5, 0.06, shade(wood, 1.15))),
  ];
  const turn = Math.atan2(az - bz, bx - ax);
  solid.push(...pieces.map((piece) => piece.rotateY(turn).translate(ax, 0, az)));
}

/** 一本封面朝外、往後靠的書：底色、書名的兩條、中間一塊圖。 */
function cover({ low, rng }: Room, x: number, y: number, z: number, high: number): BufferGeometry {
  const half = high * 0.34;
  const ink = pick(rng, [0xe6d9b4, 0xd0a552, 0xf0e8d4], 0xe6d9b4);
  const art = 0.2 + 0.25 * rng();
  const part = (wide: number, from: number, to: number, out: number): Vector3[] => quad(-half * wide, half * wide, high * from, high * to, out);
  return polygons([part(1, 0, 1, 0), part(0.62, 0.14, 0.14 + art, 0.01), part(0.7, 0.76, 0.84, 0.01), ...(low ? [] : [part(0.5, 0.65, 0.7, 0.01)])], [pick(rng, COVERS, 0x7d2a26), pick(rng, COVERS, 0xc79c42), ink, ink])
    .rotateX(-0.2)
    .translate(x, y, z);
}

/** 一疊平放的書。 */
function pile({ solid, low, rng }: Room, x: number, y: number, z: number, count: number): void {
  const layers = low ? Math.ceil(count / 3) : count;
  const thick = low ? 0.42 : 0.14;
  for (let layer = 0; layer < layers; layer += 1) {
    const [half, shift] = [0.36 + 0.09 * rng(), 0.08 * (rng() - 0.5)];
    solid.push(only(block(x + shift - half, x + shift + half, y + layer * thick, y + (layer + 0.92) * thick, z - 0.28, z + 0.26 + shift, pick(rng, COVERS, 0x7d2a26)), 'front', 'up'));
  }
}

/** 睡在書堆上的橘貓：身體、頭、耳朵、捲過來的尾巴。 */
function cat({ solid, low }: Room, x: number, y: number, z: number): void {
  const [fur, dark] = [0xc9803c, 0x9a5524];
  const lump = (radius: number, dx: number, dy: number, dz: number, wide: number, high: number, color: number): BufferGeometry =>
    tinted(new SphereGeometry(radius, low ? 6 : 9, low ? 4 : 6).scale(wide, high, 1).translate(x + dx, y + dy, z + dz), color);
  solid.push(
    lump(0.42, 0, 0.27, 0, 1.55, 0.72, fur),
    lump(0.24, -0.62, 0.26, 0.16, 1.08, 0.9, fur),
    lump(0.13, 0.1, 0.09, 0.42, 3.6, 0.8, dark),
    polygons([[-0.78, -0.72, -0.62], [-0.6, -0.5, -0.44]].map(([a = 0, b = 0, c = 0]) => [new Vector3(x + a, y + 0.4, z + 0.24), new Vector3(x + c, y + 0.42, z + 0.24), new Vector3(x + b, y + 0.62, z + 0.18)]), dark),
  );
}

function interior(parts: AlleyParts, options: BuildingOptions): void {
  const room = emptyRoom(options, 0xb00c);
  const { solid, lights, low, power, sides, rng } = room;
  const { x0, x1, top, back } = ROOM;
  chamber(room, [x0, x1, 0.02, top], [back, DOOR.back - 0.3], 0x5e4029, 0x8c7250, 0x4a3a2a);
  // 門的右邊，房間往前到櫥窗。
  const [near0, near1] = [DOOR.x1 + 0.1, FRONT_Z - 0.4];
  const flat = (y: number): Vector3[] => [new Vector3(near0, y, near1), new Vector3(x1, y, near1), new Vector3(x1, y, DOOR.back - 0.3), new Vector3(near0, y, DOOR.back - 0.3)];
  solid.push(polygons([flat(0.02)], 0x5e4029), polygons([flat(top).reverse()], 0x4a3a2a));
  bookcase(room, [x0 + 0.4, back + 0.6], [x1 - 0.4, back + 0.6], 0.4, low ? 5 : 6, 3);
  bookcase(room, [x0 + 0.6, -5], [x0 + 0.6, back + 1], 0.4, low ? 5 : 6, 4);
  bookcase(room, [x1 - 0.6, back + 1], [x1 - 0.6, -2], 0.4, low ? 5 : 6, 4);
  // 走道間的書架：側面朝著走道，端板上掛一本封面朝外的書。
  for (const x of [96.2, 104.2, 117.4]) {
    bookcase(room, [x + 0.6, -7], [x + 0.6, -16], 0.4, 5, 4);
    if (!low) {
      bookcase(room, [x - 0.6, -16], [x - 0.6, -7], 0.4, 5, 4);
    }
    solid.push(sheet(x - 0.64, x + 0.64, 0, 6.5, -6.98, 0x7a4f2e, 1, 3), cover(room, x, 4, -6.8, 1.05), cover(room, x, 2.3, -6.8, 1));
    pile(room, x, 6.42, -9, 5);
    if (!low) {
      pile(room, x + 0.1, 6.42, -12, 4);
    }
  }
  // 地毯、推車（書脊朝街）、一張桌上堆著書、扶手椅與立燈。
  solid.push(polygons([quad(106.2, 115.2, 0, 7, 0), quad(106.7, 114.7, 0.5, 6.5, 0.01), quad(107.2, 114.2, 1, 6, 0.02)], [0x6f2a26, 0xc39a58, 0x34404f]).rotateX(-Math.PI / 2).translate(0, 0.04, -4));
  const [cart, cartZ] = [94.6, -4.4];
  for (const y of [0.8, 2.2]) {
    solid.push(crate(cart - 1.7, cart + 1.7, y - 0.1, y, cartZ - 0.9, cartZ, 0x8d9296), bookRow([cart - 1.6, cartZ - 0.15], [cart + 1.6, cartZ - 0.15], y, 1.1, low ? 6 : 1.8, rng));
  }
  solid.push(...[-1.7, 1.62].map((dx) => only(block(cart + dx, cart + dx + 0.08, 0.2, 3.7, cartZ - 0.9, cartZ, 0x9aa0a3), 'front', 'left', 'right')), sheet(cart - 1.7, cart + 1.7, 0.7, 3.4, cartZ - 0.5, 0x4a4d50));
  solid.push(crate(98.6, 103, 2.5, 2.64, -5.4, -3.2, 0x8a5a34), ...[98.7, 102.7].map((x) => crate(x, x + 0.2, 0, 2.5, -3.5, -3.3, 0x5e3a22)));
  for (const [index, x] of [99.1, 100, 100.9, 101.8, 102.5].entries()) {
    pile(room, x, 2.64, -4 - 0.7 * (index % 2), 3 + ((index * 5) % 7));
  }
  const [chair, chairZ] = [112.8, -7.6];
  const leather = 0x6b3a24;
  solid.push(crate(chair - 1, chair + 1, 0.4, 1.5, chairZ - 1, chairZ + 1, shade(leather, 1.15)), crate(chair - 1.1, chair + 1.1, 1.5, 3.4, chairZ - 1.3, chairZ - 0.7, leather), ...[-1.35, 0.95].map((dx) => crate(chair + dx, chair + dx + 0.4, 0.3, 2.2, chairZ - 1.2, chairZ + 0.9, leather)));
  solid.push(turned([[0.5, 0], [0.5, 0.08], [0.05, 0.14], [0.05, 5.2]], chair + 2.4, 0, chairZ - 0.6, 0x2a221c, low ? 5 : 8));
  lights.push(glowing(turned([[0.62, 0], [0.4, 0.8]], chair + 2.4, 4.9, chairZ - 0.6, 0, sides), dim([1.9, 1.15, 0.45], power)));

  // 凸窗裡的檯子：三階的書、三支蠟燭、睡著的貓。
  const deck = STYLE.sill;
  const { in0, in1, out } = BAY;
  solid.push(polygons([[new Vector3(BAY.x0 + 0.4, deck, FRONT_Z - 0.4), new Vector3(in0 + 0.2, deck, out - 0.5), new Vector3(in1 - 0.2, deck, out - 0.5), new Vector3(BAY.x1 - 0.4, deck, FRONT_Z - 0.4), new Vector3(BAY.x1 - 0.4, deck, -1.6), new Vector3(BAY.x0 + 0.4, deck, -1.6)]], 0x8a5f3a), crate(in0 - 0.4, in1 + 0.4, deck, deck + 0.9, -1.4, -0.3, 0x6b4427), crate(in0 - 0.4, in1 + 0.4, deck, deck + 1.9, -2.4, -1.4, 0x5c3920));
  for (const [y, z, step] of [[deck, 1.35, 0.98], [deck + 0.9, -0.5, 0.92], [deck + 1.9, -1.7, 1.06]] as const) {
    for (let x = in0 + 0.5; x < in1 - 0.3; x += low ? step * 1.7 : step) {
      const napping = y === deck && x > 110.6 && x < 113.2;
      if (!napping && rng() < 0.74) {
        solid.push(cover(room, x, y + 0.02, z, 0.98 + 0.24 * rng()));
      } else if (!napping) {
        pile(room, x, y, z - 0.1, 3 + Math.floor(5 * rng()));
      }
    }
  }
  pile(room, 111.6, deck, 1.2, 2);
  pile(room, 112.3, deck, 1.15, 2);
  cat(room, 112, deck + 0.28, 1.2);
  for (const [index, x] of [106.4, 116.4, 119.7].entries()) {
    const high = 0.7 + 0.25 * index;
    solid.push(turned([[0.26, 0], [0.09, 0.12], [0.09, high]], x, deck, 0.7, 0xe0cfa2, low ? 4 : 8));
    lights.push(glowing(turned([[0.055, 0], [0.01, 0.24]], x, deck + high + 0.04, 0.7, 0, low ? 3 : 5), dim([3.6, 2, 0.6], power)));
  }
  // 左邊的平窗：一排封面、幾疊書。
  solid.push(crate(FLAT.x0, FLAT.x1, 0, deck, -2.6, FRONT_Z - 0.4, 0x6b4427), crate(FLAT.x0, FLAT.x1, deck, deck + 1, -2.6, -1.8, 0x5c3920));
  for (let x = FLAT.x0 + 0.7; x < FLAT.x1 - 0.4; x += low ? 1.7 : 1.02) {
    solid.push(cover(room, x, deck + 0.02, -1.05, 1 + 0.2 * rng()), cover(room, x + 0.3, deck + 1.02, -2, 1 + 0.2 * rng()));
  }
  for (const { x, z } of low ? PENDANTS.filter((_, index) => index % 2 === 0) : PENDANTS) {
    pendant(room, x, 7, z, 0.52, top, 0x2f5a48, [3.3, 2.1, 0.9]);
  }
  furnish(parts, room, LAMPS);
}

export function candleEndBooks(parts: AlleyParts, options: BuildingOptions): void {
  const rng = createRng(0xb0b0);
  shopfront(parts, options);
  masonry(parts, options, rng);
  roof(parts, options);
  interior(parts, options);
}
