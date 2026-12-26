// 2-1 大街南側西半邊的三間店（mainSouth.ts）：深綠木造假立面的花店、紅磚腰牆與黃色直招牌的餐館、街角米黃磚的書店。
// 單位是英尺；正面的外緣是 z = 0、朝 +Z，x 往看的人的右手邊。店內在 mainSouthInterior.ts。
import { Color, Vector3, type BufferGeometry } from 'three';
import { createRng, type Rng } from '../core/rng';
import { signText } from '../level/environmentSigns';
import type { VehicleDetail } from '../render/quality';
import { glowing } from './interiorKit';
import { bar, block, only } from './partShapes';
import {
  agave,
  archPoints,
  corbels,
  DEPTH_FT,
  flowerBush,
  moulding,
  sideWall,
  signArm,
  SHOPS,
  stroke,
  timberWindow,
  upperWindow,
  upstairsRoom,
  weather,
  type Joinery,
  type Span,
} from './mainSouthKit';
import { crate, paintFilm, place, post, quad, rail, repaint, sash, slab, spread, thin, timberDoor, wallLantern, type Spot } from './plazaStores';
import { lettering } from './signLetters';
import {
  addressPlate,
  createParts,
  DARK_STEEL,
  disc,
  downspout,
  electricalBox,
  flatCanopy,
  hoseBib,
  louver,
  panel,
  shell,
  tube,
  wall,
  type Opening,
  type Parts,
} from './storefrontKit';
import { polygons, prism, shade } from './victorianHouse';

// ── 花店 ─────────────────────────────────────────────────────────────────

const FERN = 0x3d6b52;
const FERN_DARK = 0x2a4d3d;
const LINEN = 0xf0e2c0;
const GOLD = 0xd9b15e;
const FLORIST_Z = -0.6;
/** 左邊兩面櫥窗；右邊那一格是內縮的門與一面窄窗。長椅在 x = 18–24 的窗前。 */
export const FLORIST_BAYS = [[5.05, 16.6], [17.5, 25], [33, 37]] as const satisfies readonly Span[];
const FLORIST_DOOR = { x0: 27.7, x1: 31.3, z: -2.9 } as const;
const GREENHOUSE: Joinery = { sill: 1.95, head: 7.4, top: 9.3, panes: 3, paint: FERN, inlay: shade(FERN, 1.35) };

interface Bunch {
  readonly petals: readonly number[];
  readonly eye?: number;
  readonly size: number;
  readonly leaf: number;
}
/** 一桶一種花：向日葵、紅玫瑰、白雛菊、粉紅與紫的鬱金香、橘的非洲菊、藍繡球、黃水仙。 */
const BUNCHES: readonly Bunch[] = [
  { petals: [0xf2b52a, 0xe9a31f], eye: 0x4a2a14, size: 0.17, leaf: 0x4f7a34 },
  { petals: [0xb3202c, 0xc93a3e], size: 0.11, leaf: 0x3f6a35 },
  { petals: [0xf4ecdc, 0xe9e0d0], size: 0.12, leaf: 0x5d8442 },
  { petals: [0xd9708f, 0xe59ab0], size: 0.12, leaf: 0x557f3f },
  { petals: [0x74509a, 0x9070ae], size: 0.11, leaf: 0x4c7440 },
  { petals: [0xdd6a38, 0xe88b45], size: 0.13, leaf: 0x4f7a34 },
  { petals: [0x7088bd, 0x8ba2cc], size: 0.14, leaf: 0x47703a },
  { petals: [0xecd05c, 0xe6c044], size: 0.12, leaf: 0x608a40 },
];

/** 一桶剪花：鐵皮桶與一大把同一種花。 */
function flowerBucket(parts: Parts, x: number, y: number, z: number, kind: number, detail: VehicleDetail, rng: Rng): void {
  const bunch = BUNCHES[kind % BUNCHES.length] ?? BUNCHES[0];
  if (bunch === undefined) {
    return;
  }
  const tall = 0.72 + 0.1 * rng();
  parts.metal.push(tube(0.37, 0.27, tall, x, y, z, kind % 3 === 1 ? 0x5f7f6d : 0xa9b0ae, detail === 'low' ? 4 : 9));
  flowerBush(parts, { at: [x, y + tall + 0.3, z], radii: [0.52, 0.56, 0.5], leaf: bunch.leaf, petals: bunch.petals, ...(bunch.eye === undefined ? {} : { eye: bunch.eye }), heads: 12, size: bunch.size, cards: 12 }, detail, rng);
}

/** 階梯花架：三階木板，每一階一排花桶。 */
function flowerStand(parts: Parts, [x0, x1]: Span, first: number, detail: VehicleDetail, rng: Rng): void {
  const wood = 0x8a6a48;
  const steps = [[1.75, 0.45], [1.05, 1.2], [0.35, 1.95]] as const;
  for (const [row, [y, z]] of steps.entries()) {
    parts.matte.push(crate(x0, x1, y - 0.12, y, z - 0.44, z + 0.44, shade(wood, 1 - 0.06 * row)));
    const count = Math.round((x1 - x0) / 1.14);
    for (const [column, x] of spread(x0 + 0.55, x1 - 0.55, count - 1).entries()) {
      flowerBucket(parts, x + (rng() - 0.5) * 0.1, y, z, first + row * 3 + column * 5, detail, rng);
    }
  }
  for (const x of [x0 + 0.06, x1 - 0.18]) {
    parts.matte.push(crate(x, x + 0.12, 0, 1.63, 0.1, 0.3, wood), crate(x, x + 0.12, 0, 0.93, 1.1, 1.3, wood), only(bar([x + 0.06, 1.7, 0.12], [x + 0.06, 0.2, 2.35], 0.12, wood), 'left', 'right', 'up'));
  }
}

/** 吊籃：三條鍊子、椰纖的半球與往下垂的一大叢花。 */
function hangingBasket(parts: Parts, x: number, y: number, z: number, hook: number, kind: number, detail: VehicleDetail, rng: Rng): void {
  const bunch = BUNCHES[kind % BUNCHES.length] ?? BUNCHES[0];
  const chains = detail === 'low' ? [0] : [-0.45, 0, 0.45];
  parts.metal.push(...chains.map((dx) => only(bar([x + dx, y + 0.35, z + (dx === 0 ? 0.4 : -0.1)], [x, hook, z], 0.035, DARK_STEEL), 'left', 'right', 'up')));
  parts.matte.push(tube(0.56, 0.24, 0.5, x, y - 0.3, z, 0x6b4e33, detail === 'low' ? 5 : 9));
  if (bunch !== undefined) {
    flowerBush(parts, { at: [x, y + 0.24, z], radii: [0.92, 0.74, 0.86], leaf: 0x67923f, petals: bunch.petals, heads: 22, size: 0.12, cards: 20 }, detail, rng);
  }
}

/** 花店的招牌：圓木牌，一灘水裡長出一枝花；兩面都是，沒有字。 */
function stemSign(parts: Parts, x: number, y: number, z: number, detail: VehicleDetail): void {
  const segments = detail === 'low' ? 9 : 28;
  const radius = 1.25;
  const [faces, colors]: [Vector3[][], number[]] = [[], []];
  for (const side of [-1, 1]) {
    const at = ([u, v]: Spot, out: number): Vector3 => new Vector3(x + side * (0.09 + out), y + v, z - side * u);
    const round = (cu: number, cv: number, ru: number, rv: number, out: number, count = segments): Vector3[] =>
      spread(0, Math.PI * 2, count).slice(0, -1).map((angle) => at([cu + Math.cos(angle) * ru, cv + Math.sin(angle) * rv], out));
    const line = (from: Spot, to: Spot, width: number, out: number): Vector3[] => stroke(from, to, width, 0).map((point) => at([point.x, point.y], out));
    faces.push(round(0, 0, radius, radius, 0), round(0, 0, radius - 0.12, radius - 0.12, 0.01), round(0, -0.78, 0.66, 0.17, 0.02, detail === 'low' ? 6 : 12), line([0, -0.76], [0.02, 0.3], 0.1, 0.03));
    colors.push(GOLD, LINEN, 0x4f8fb0, FERN);
    faces.push([at([0.02, -0.42], 0.03), at([0.5, -0.16], 0.03), at([0.62, 0.1], 0.03), at([0.2, -0.08], 0.03)], [at([-0.55, -0.02], 0.03), at([-0.5, -0.3], 0.03), at([0, -0.55], 0.03), at([-0.16, -0.18], 0.03)]);
    colors.push(shade(FERN, 1.3), shade(FERN, 1.15));
    for (let petal = 0; petal < 6; petal += 1) {
      const angle = (petal * Math.PI) / 3 + 0.3;
      faces.push(round(0.02 + Math.cos(angle) * 0.27, 0.5 + Math.sin(angle) * 0.27, 0.19, 0.19, 0.04 + petal * 0.002, detail === 'low' ? 5 : 10));
      colors.push(petal % 2 === 0 ? 0xd5486a : 0xe06a84);
    }
    faces.push(round(0.02, 0.5, 0.15, 0.15, 0.06, 8));
    colors.push(0xf0b838);
  }
  const rim = spread(0, Math.PI * 2, segments);
  for (const [index, angle] of rim.slice(0, -1).entries()) {
    const next = rim[index + 1] ?? angle;
    const at = (turn: number, dx: number): Vector3 => new Vector3(x + dx, y + Math.sin(turn) * radius, z + Math.cos(turn) * radius);
    faces.push([at(angle, 0.09), at(next, 0.09), at(next, -0.09), at(angle, -0.09)]);
    colors.push(shade(GOLD, 0.8));
  }
  parts.enamel.push(polygons(faces, colors));
  parts.metal.push(...[-0.5, 0.5].map((dz) => only(block(x - 0.02, x + 0.02, y + 1.05, y + 1.55, z + dz - 0.02, z + dz + 0.02, DARK_STEEL), 'front', 'left', 'right')));
}

/** 花店：整面木造的假立面，壁柱、招牌板、托架撐著的簷口、弧形的山頭；人行道上滿滿的花。 */
export function florist(parts: Parts, lampsLit: boolean, detail: VehicleDetail): void {
  const rng = createRng(0xf107);
  const low = detail === 'low';
  const { x0, x1, top, deck } = SHOPS.florist;
  const wallZ = FLORIST_Z;
  const center = (x0 + x1) / 2;
  shell(parts, parts.trim, { x0, x1, back: -DEPTH_FT, front: wallZ - 0.3, base: 12, top: top - 0.5, deck, color: FERN_DARK, cap: { height: 0.22, out: 0, color: FERN_DARK } });

  // 櫥窗、壁柱與門。
  for (const [index, [a, b]] of FLORIST_BAYS.entries()) {
    timberWindow(parts, [a, wallZ - 0.4], [b, wallZ - 0.4], { ...GREENHOUSE, panes: index === 0 ? 4 : index === 1 ? 3 : 2 }, detail);
  }
  const { x0: door0, x1: door1, z: doorZ } = FLORIST_DOOR;
  timberWindow(parts, [25.9, wallZ - 0.4], [door0 - 0.1, doorZ + 0.1], { ...GREENHOUSE, panes: 1 }, detail);
  timberWindow(parts, [door1 + 0.1, doorZ + 0.1], [33, wallZ - 0.4], { ...GREENHOUSE, panes: 1 }, detail);
  timberDoor(parts, door0 + 0.2, door1 - 0.2, 7.4, doorZ, FERN, door0 + 0.42, detail);
  parts.glass.push(panel(door0, door1, 7.6, 9.3, doorZ, 0xffffff));
  parts.matte.push(
    ...[door0 - 0.35, door1 - 0.2].map((x) => post(x, x + 0.55, 0, 9.3, doorZ - 0.2, doorZ + 0.16, FERN)),
    rail(door0, door1, 7.4, 7.66, doorZ - 0.15, doorZ + 0.16, FERN),
    only(block(25.9, 33, 9.3, 9.4, doorZ - 0.2, wallZ, shade(LINEN, 0.8)), 'down'),
  );
  for (const x of [x0 + 0.1, 16.6, 25, x1 - 1]) {
    parts.matte.push(
      post(x, x + 0.9, 0, 9.3, wallZ - 1, wallZ + 0.28, FERN),
      slab(x - 0.06, x + 0.96, 0, 0.7, wallZ, wallZ + 0.4, FERN_DARK),
      thin(detail, slab, x + 0.18, x + 0.72, 1, 8.3, wallZ + 0.28, wallZ + 0.33, shade(FERN, 1.3)),
      slab(x - 0.08, x + 0.98, 8.6, 8.8, wallZ, wallZ + 0.42, GOLD),
    );
  }

  // 招牌板：兩端是小嵌板，四周一道金線。
  const board = [9.3, 12.05] as const;
  parts.matte.push(slab(x0, x1, board[0], board[1], wallZ - 0.4, wallZ + 0.34, FERN_DARK), ...moulding([x0, x1], wallZ, FERN, [[9.3, 9.55, 0.5]]));
  for (const [a, b] of [[x0 + 0.5, 9.6], [10.2, 31.8], [32.4, x1 - 0.5]] as const) {
    const [low0, high0, z] = [9.85, 11.8, wallZ + 0.36];
    parts.matte.push(polygons([quad(a, b, low0, low0 + 0.07, z), quad(a, b, high0 - 0.07, high0, z), quad(a, a + 0.07, low0 + 0.07, high0 - 0.07, z), quad(b - 0.07, b, low0 + 0.07, high0 - 0.07, z)], GOLD));
  }
  parts.letters.push(lettering(signText('post_office', 'PUDDLE AND STEM'), { x: center, y: 10.13, z: wallZ + 0.34, height: 1.42, depth: 0.18, color: 0xf8e2ac, tracking: 0.26 }, detail));

  // 簷口：一排托架、往外疊的線腳；上面是橫的雨淋板與弧形的山頭。
  parts.matte.push(
    ...moulding([x0, x1], wallZ, FERN, [[12.05, 12.25, 0.5], [12.92, 13.08, 1.08]]),
    ...moulding([x0, x1], wallZ, LINEN, [[13.08, 13.36, 1.34]]),
    slab(x0, x1, 12.25, 12.92, wallZ - 0.1, wallZ + 0.36, FERN_DARK),
    corbels(spread(x0 + 0.55, x1 - 0.55, low ? 7 : 20), [12.24, 12.92], wallZ + 0.3, 0.74, 0.4, shade(FERN, 1.35)),
    ...[x0, x1 - 0.6].map((x) => slab(x, x + 0.6, 13.34, 15.6, wallZ, wallZ + 0.22, FERN)),
  );
  const [flat, crown, arch0, arch1] = [15.6, 18.1, center - 7.4, center + 7.4];
  const curve = archPoints([arch0, arch1], flat, crown - flat, low ? 6 : 16);
  const rows = low ? 3 : 6;
  for (let row = 0; row < rows; row += 1) {
    const [y0, y1] = [13.34 + ((flat - 13.34) * row) / rows, 13.34 + ((flat - 13.34) * (row + 1)) / rows];
    // 雨淋板：每一條的下緣凸出來一點，影子才出得來。
    parts.trim.push(polygons([[new Vector3(x0, y0, wallZ + 0.11), new Vector3(x1, y0, wallZ + 0.11), new Vector3(x1, y1, wallZ + 0.02), new Vector3(x0, y1, wallZ + 0.02)], [new Vector3(x0, y0, wallZ), new Vector3(x1, y0, wallZ), new Vector3(x1, y0, wallZ + 0.11), new Vector3(x0, y0, wallZ + 0.11)]], [shade(FERN, 0.94 + 0.12 * rng()), FERN_DARK]));
  }
  parts.trim.push(
    // 山頭往下多蓋一點：和雨淋板之間不能露出天空。
    polygons([[...curve].reverse().map(([x, y]) => new Vector3(x, y === flat ? flat - 0.4 : y, wallZ + 0.03))], FERN),
    polygons([curve.map(([x, y]) => new Vector3(x, y, wallZ - 0.5))], FERN_DARK),
  );
  // 山頭的弧形線腳與兩翼的平線腳。
  const crest = (from: Spot, to: Spot): void => {
    const [ax, ay] = from;
    const [bx, by] = to;
    const at = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);
    const [front, back, thick] = [wallZ + 0.62, wallZ - 0.6, 0.3];
    parts.matte.push(polygons([[at(ax, ay, front), at(bx, by, front), at(bx, by + thick, front), at(ax, ay + thick, front)], [at(ax, ay + thick, front), at(bx, by + thick, front), at(bx, by + thick, back), at(ax, ay + thick, back)], [at(ax, ay, wallZ), at(bx, by, wallZ), at(bx, by, front), at(ax, ay, front)]], [LINEN, shade(LINEN, 0.95), shade(LINEN, 0.6)]));
  };
  for (const [index, from] of curve.slice(0, -1).entries()) {
    crest(from, curve[index + 1] ?? from);
  }
  crest([x0, flat], [arch0, flat]);
  crest([arch1, flat], [x1, flat]);
  // 山頭裡一把展開的蕨葉。
  const fronds = spread(0.22, Math.PI - 0.22, low ? 4 : 10).map((angle) => {
    const at = (turn: number, reach: number): Vector3 => new Vector3(center + Math.cos(angle + turn) * reach * 2.2, flat + 0.35 + Math.sin(angle + turn) * reach, wallZ + 0.1);
    return [at(0, 0.3), at(-0.09, 1.1), at(0, 1.75), at(0.09, 1.1)];
  });
  parts.trim.push(polygons(fronds, GOLD));
  parts.letters.push(lettering(signText('post_office', 'FLOWERS'), { x: center, y: 13.95, z: wallZ + 0.13, height: 1.05, depth: 0.1, color: LINEN, tracking: 0.4 }, 'low'));

  signArm(parts, 9.4, 15.05, wallZ + 0.08, 4, detail);
  stemSign(parts, 9.4, 13.45, wallZ + 2.85, detail);

  // 人行道上：兩座花架、門邊的大盆栽、窗上的吊籃。長椅（x = 18–24）前面留空。
  flowerStand(parts, [5.4, 10.7], 0, detail, rng);
  flowerStand(parts, [11.6, 16.2], 3, detail, rng);
  for (const [index, x] of [8, 13.6, 21.2, 34.9].entries()) {
    hangingBasket(parts, x, 7.55, 0.75, 9.3, [3, 6, 5, 1][index] ?? 0, detail, rng);
  }
  for (const [x, z, height, kind] of [[26.4, 0.55, 1.1, 4], [32.7, 0.6, 1.25, 2], [34.7, 1.3, 0.8, 6], [36.3, 0.8, 1.1, 0]] as const) {
    const pot = [0xb9694a, 0x6f8790, 0xcdbf9f, 0x8f5a43][kind % 4] ?? 0xb9694a;
    parts.matte.push(tube(height * 0.58, height * 0.4, height, x, 0, z, pot, low ? 6 : 11), disc(height * 0.54, x, height - 0.05, z, 0x33271c, low ? 6 : 11));
    flowerBush(parts, { at: [x, height + 0.75, z], radii: [0.85, 1, 0.8], leaf: 0x4d7838, petals: BUNCHES[kind]?.petals ?? [], heads: 20, size: 0.12, cards: 20 }, detail, rng);
  }
  wallLantern(parts, 25.45, 6, wallZ + 0.33, lampsLit, detail);
  addressPlate(parts, 37.45, 6.6, wallZ + 0.33);
  downspout(parts, x0 + 0.3, wallZ + 0.3, 12.9, FERN_DARK, detail);
  weather(parts, detail, [center, 32, 13.3, 9, 1, wallZ + 0.36, 91], [center, 30, 9.3, 8, 1.6, wallZ + 0.3, 92]);
}

// ── 餐館 ─────────────────────────────────────────────────────────────────

const YOLK = 0xffc238;
const COCOA = 0x5a2415;
const ROMAN_BRICK = 0xb05d42;
const DINER_CREAM = 0xf4e5c4;
const CHROME = 0xd6d5cf;
/** 招牌帶整天背光：黃色調亮才看得出是蛋黃的顏色。 */
const SHADE_LIFT = new Color(1.8, 1.7, 1.5);
const DINER_Z = -0.9;
export const DINER_WINDOW = [41, 61] as const satisfies Span;
const DINER_DOOR = { x0: 62.7, x1: 66.3, z: -2.1 } as const;

/** 直的大招牌：黃色的琺瑯箱子從雨遮上豎起來，兩面各一行直排的字，頂上一顆太陽。 */
function sunBlade(parts: Parts, word: string, x: number, lampsLit: boolean, detail: VehicleDetail): void {
  const low = detail === 'low';
  const [z0, z1, y0, y1, half] = [1, 3.15, 10.1, 19.6, 0.42];
  const middle = (z0 + z1) / 2;
  const sun = { y: 21.1, radius: 1.42 };
  // 箱子：上寬下窄，邊緣一圈深色的框。
  const outline: readonly Spot[] = [[z0 + 0.35, y0], [z1 - 0.35, y0], [z1, y0 + 1.1], [z1, y1], [z0, y1], [z0, y0 + 1.1]];
  const [faces, colors]: [Vector3[][], number[]] = [[], []];
  for (const side of [-1, 1]) {
    const at = ([z, y]: Spot, out: number): Vector3 => new Vector3(x + side * out, y, z);
    const turned = (points: Vector3[]): Vector3[] => (side < 0 ? points : points.reverse());
    faces.push(turned(outline.map((spot) => at(spot, half))), turned(outline.map(([z, y]) => at([middle + (z - middle) * 0.86, y0 + 0.17 + (y - y0) * 0.965], half + 0.02))));
    colors.push(COCOA, YOLK);
    // 太陽：一圈尖的光芒、圓盤。
    const rays = low ? 8 : 16;
    for (let ray = 0; ray < rays; ray += 1) {
      const angle = (ray / rays) * Math.PI * 2 + Math.PI / rays;
      const spot = (turn: number, reach: number): Spot => [middle + Math.cos(angle + turn) * reach, sun.y + Math.sin(angle + turn) * reach];
      const width = (Math.PI / rays) * 0.78;
      faces.push(turned([at(spot(-width, sun.radius * 1.04), 0.06), at(spot(width, sun.radius * 1.04), 0.06), at(spot(0, sun.radius + (ray % 2 === 0 ? 1.05 : 0.68)), 0.06)]));
      colors.push(ray % 2 === 0 ? YOLK : 0xe8812a);
    }
    const round = (radius: number, out: number, count: number): Vector3[] => turned(spread(0, Math.PI * 2, count).slice(0, -1).map((angle) => at([middle + Math.cos(angle) * radius, sun.y + Math.sin(angle) * radius], out)));
    faces.push(round(sun.radius, 0.28, low ? 12 : 28), round(sun.radius * 0.86, 0.3, low ? 12 : 28));
    colors.push(COCOA, YOLK);
  }
  const rim = [...outline.entries()].map(([index, [z, y]]) => {
    const [nextZ, nextY] = outline[(index + 1) % outline.length] ?? [z, y];
    return [new Vector3(x + half, y, z), new Vector3(x + half, nextY, nextZ), new Vector3(x - half, nextY, nextZ), new Vector3(x - half, y, z)];
  });
  faces.push(...rim);
  colors.push(...rim.map(() => CHROME));
  const edge = spread(0, Math.PI * 2, low ? 12 : 28);
  for (const [index, angle] of edge.slice(0, -1).entries()) {
    const next = edge[index + 1] ?? angle;
    const at = (turn: number, out: number): Vector3 => new Vector3(x + out, sun.y + Math.sin(turn) * sun.radius, middle + Math.cos(turn) * sun.radius);
    faces.push([at(angle, 0.28), at(next, 0.28), at(next, -0.28), at(angle, -0.28)]);
    colors.push(CHROME);
  }
  parts.enamel.push(polygons(faces, colors));

  // 字：一個字母一格，由上往下；兩面都看得到，所以各放一份。
  const pitch = 1.72;
  for (const [index, letter] of [...word].entries()) {
    for (const side of [-1, 1]) {
      const shape = lettering(letter, { x: 0, y: y1 - 1.75 - index * pitch, z: 0, height: 1.36, depth: 0.1, color: COCOA }, detail);
      parts.enamel.push(shape.rotateY((side * Math.PI) / 2).translate(x + side * (half + 0.03), 0, middle));
    }
  }
  // 邊上的一串燈泡，與撐回牆上的兩根管子。
  for (const y of spread(y0 + 1.3, y1 - 0.2, low ? 5 : 12)) {
    for (const z of [z0, z1]) {
      const bulb = only(block(x - 0.1, x + 0.1, y - 0.1, y + 0.1, z - 0.1, z + 0.1, 0xffffff), 'left', 'right', z === z1 ? 'front' : 'up', 'up');
      parts.inside.push(glowing(bulb, lampsLit ? [3.4, 2.5, 1.2] : [0.78, 0.72, 0.58]));
    }
  }
  for (const y of [12.2, 14.2]) {
    parts.trim.push(only(bar([x, y, DINER_Z], [x, y, z0], 0.2, CHROME), 'left', 'right', 'up', 'down'));
  }
}

/** 餐館：羅馬磚的腰牆、一長條窗、不鏽鋼收邊的薄雨遮、蛋黃色的招牌帶與直的大招牌。 */
export function sunnyDiner(parts: Parts, lampsLit: boolean, detail: VehicleDetail): void {
  const rng = createRng(0xd19e);
  const low = detail === 'low';
  const { x0, x1, top, deck } = SHOPS.diner;
  const wallZ = DINER_Z;
  const [win0, win1] = DINER_WINDOW;
  const [sill, head] = [2.95, 9.1];
  shell(parts, parts.stucco, { x0, x1, back: -DEPTH_FT, front: wallZ, base: 12, top, deck, color: DINER_CREAM, cap: { height: 0.3, out: 0.2, color: CHROME } });

  // 磚：兩端的牆墩與窗下的腰牆，一皮長長扁扁的磚。
  const { x0: door0, x1: door1, z: doorZ } = DINER_DOOR;
  const bricks = (span: Span, high: number, z: number): void => {
    parts.brick.push(post(...span, 0, high, -2.4, z, ROMAN_BRICK));
    if (!low) {
      const courses = Math.round(high / 0.46);
      parts.matte.push(polygons(spread(0, high, courses).slice(1, -1).map((y) => quad(...span, y - 0.022, y + 0.022, z + 0.008)), shade(ROMAN_BRICK, 0.52)));
    }
  };
  bricks([x0 + 0.05, win0], 9.6, -0.45);
  bricks([68.7, x1 - 0.05], 9.6, -0.45);
  bricks([win0, win1], sill - 0.2, -0.62);
  parts.steel.push(rail(win0, win1, sill - 0.2, sill, -2.2, -0.5, 0xdcdcd8), rail(win0, win1, sill - 0.42, sill - 0.36, -0.62, -0.58, 0xdcdcd8));
  parts.stone.push(crate(x0 + 0.05, win1, 0, 0.3, -0.8, -0.4, 0x6a655c), crate(68.7, x1 - 0.05, 0, 0.3, -0.8, -0.4, 0x6a655c));

  // 窗：五大片，細的不鏽鋼直框；下面三分之一一道橫檔。
  sash(parts, -1.85, spread(win0 + 0.06, win1 - 0.06, 5), [sill + 0.04, 7.55, head], CHROME, 0.15, 0.32, detail);
  // 門：兩旁各一條窄窗，門上一格氣窗，圓的把手板。
  parts.glass.push(panel(win1, 68.7, 0.3, head, doorZ, 0xffffff));
  parts.trim.push(
    ...[win1, door0 - 0.12, door1 - 0.12, 68.46].map((x) => post(x, x + 0.24, 0, head, doorZ - 0.12, doorZ + 0.14, CHROME)),
    ...[7.4, head - 0.2].map((y) => rail(win1, 68.7, y, y + 0.2, doorZ - 0.12, doorZ + 0.12, CHROME)),
    rail(win1, 68.7, 0, 0.36, doorZ - 0.12, doorZ + 0.12, CHROME),
    rail(door0, door1, 0.36, 1.1, doorZ - 0.05, doorZ + 0.08, YOLK),
  );
  parts.enamel.push(polygons([spread(0, Math.PI * 2, low ? 9 : 20).slice(0, -1).map((angle) => new Vector3(door1 - 0.85 + Math.cos(angle) * 0.42, 3.6 + Math.sin(angle) * 0.42, doorZ + 0.1))], YOLK));
  parts.steel.push(slab(door1 - 0.9, door1 - 0.8, 2.9, 4.4, doorZ + 0.12, doorZ + 0.26, 0xe6e6e2));
  parts.stucco.push(rail(x0, x1, head, 10.2, -2.4, wallZ, DINER_CREAM), only(block(win1, 68.7, 0, head, -2.4, -0.45, shade(ROMAN_BRICK, 0.8)), 'left', 'right'));

  // 薄雨遮：不鏽鋼的邊、底下一排燈。
  flatCanopy(parts, [39.4, 70.9], [9.5, 10.05], [wallZ, 2.35], DINER_CREAM, 0xefe4cc, lampsLit, detail);
  parts.steel.push(...[9.53, 9.72, 9.91].map((y) => slab(39.3, 71, y, y + 0.1, 2.3, 2.44, 0xdededa)));

  // 招牌帶：一片一片的蛋黃色琺瑯板，上下各一道不鏽鋼。
  const [first = '', second = ''] = signText('post_office', 'SUNNY GRIDDLE DINER').split(/ (?=DINER)/);
  const band = [10.75, 13.55] as const;
  parts.stucco.push(panel(x0, x1, 10.05, 14.75, wallZ, DINER_CREAM));
  for (const x of spread(x0 + 0.6, x1 - 4.7, 7)) {
    parts.enamel.push(repaint(slab(x + 0.02, x + 4.08, band[0], band[1], wallZ, wallZ + 0.14, YOLK), SHADE_LIFT));
  }
  parts.steel.push(...[band[0] - 0.16, band[1]].map((y) => slab(x0 + 0.55, x1 - 0.55, y, y + 0.16, wallZ, wallZ + 0.26, 0xdededa)));
  parts.letters.push(lettering(first, { x: 50.6, y: 11.2, z: wallZ + 0.15, height: 1.92, depth: 0.26, color: COCOA, tracking: 0.19 }, detail));
  sunBlade(parts, second, 63.4, lampsLit, detail);

  // 門邊：兩盆龍舌蘭、立在地上的菜單看板（只有圖）、牆上的菜單框。
  for (const [x, z] of [[67.6, 0.55], [42.6, 0.4]] as const) {
    parts.stone.push(crate(x - 0.62, x + 0.62, 0, 1.35, z - 0.62, z + 0.62, 0x8f9a94));
    agave(parts, [x, 1.33, z], 1.02, 0x8aaa8c, detail, rng);
  }
  const [menuX, menuZ] = [70.2, -0.38];
  parts.steel.push(slab(menuX - 0.95, menuX + 0.95, 3.7, 6.5, -0.45, menuZ, 0xdededa));
  parts.matte.push(polygons([quad(menuX - 0.82, menuX + 0.82, 3.83, 6.37, menuZ + 0.02), ...[5.7, 4.95, 4.2].map((y) => quad(menuX - 0.05, menuX + 0.7, y, y + 0.09, menuZ + 0.04)), ...[5.45, 4.7, 3.98].map((y) => quad(menuX - 0.05, menuX + 0.5, y, y + 0.07, menuZ + 0.04))], [0xf3ead2, ...Array.from({ length: 6 }, () => 0x9c5a3c)]));
  for (const [index, y] of [5.68, 4.93, 4.18].entries()) {
    parts.matte.push(polygons([spread(0, Math.PI * 2, 10).slice(0, -1).map((angle) => new Vector3(menuX - 0.42 + Math.cos(angle) * 0.27, y + Math.sin(angle) * 0.27, menuZ + 0.04))], [0xe2a04a, 0xc9583a, 0xf0c85a][index] ?? 0xe2a04a));
  }
  addressPlate(parts, 70.2, 7.2, -0.45);
  downspout(parts, x1 - 0.5, -0.45, 9.4, 0x74402f, detail);
  weather(parts, detail, [55, 32, 14.7, 9, 0.8, wallZ, 101], [51, 19, sill - 0.2, 9, 1.1, -0.6, 102], [40, 2, 9.4, 3, 3, -0.43, 103]);
}

// ── 書店 ─────────────────────────────────────────────────────────────────

const BUFF_BRICK = 0xdcc49a;
const OXBLOOD = 0x7a2f2a;
const PALE_STONE = 0xe9dcc0;
const SASH_WHITE = 0xf3e8d2;
const BOOKS_Z = -1.1;
/** 兩面凸出來的八角窗：貼牆的左右兩端；正面比牆凸出去。 */
export const BOOK_BAYS = [[74.7, 86.1], [93.9, 105.3]] as const satisfies readonly Span[];
export const BOOK_BAY_FRONT_FT = 1.45;
export const BOOK_BAY_SPLAY_FT = 1.9;
const BOOK_DOOR = { x0: 87.8, x1: 92.2 } as const;
/** 朝橫街那面牆上的櫥窗（本地 x 往後）。 */
export const BOOK_SIDE_BAY = [2.9, 11.3] as const satisfies Span;
const BOOK_JOINERY: Joinery = { sill: 2.3, head: 8.5, top: 8.5, panes: 4, paint: OXBLOOD, inlay: shade(OXBLOOD, 1.35) };

/** 凸窗：三面木窗、分成小格、上面的線腳與一截往後斜的鉛皮頂。 */
function bookBay(parts: Parts, [a, b]: Span, detail: VehicleDetail): void {
  const wallZ = BOOKS_Z + 0.1;
  const [front, splay] = [BOOK_BAY_FRONT_FT, BOOK_BAY_SPLAY_FT];
  const plan: readonly Spot[] = [[a, wallZ], [a + splay, front], [b - splay, front], [b, wallZ]];
  for (const [index, from] of plan.slice(0, -1).entries()) {
    const to = plan[index + 1] ?? from;
    const panes = index === 1 ? 4 : 2;
    timberWindow(parts, from, to, { ...BOOK_JOINERY, panes }, detail);
    // 小格的橫檔。
    const local = createParts();
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
    local.trim.push(...[3.86, 5.4, 6.94].map((y) => thin(detail, rail, 0.1, length - 0.1, y - 0.045, y + 0.045, -0.62, -0.45, OXBLOOD)));
    place(parts, local, from, to);
  }
  // 轉角的柱子：從地面到線腳，兩片窗的接縫藏在裡面。
  for (const [x, z] of plan.slice(1, 3)) {
    parts.matte.push(tube(0.2, 0.2, 8.4, x, 0.1, z - 0.17, OXBLOOD, detail === 'low' ? 5 : 8));
  }
  // 線腳與鉛皮頂。
  const grown = (out: number): Spot[] => [[a - out, wallZ], [a + splay - out * 0.5, front + out], [b - splay + out * 0.5, front + out], [b + out, wallZ]];
  parts.matte.push(prism(grown(0.12), 8.5, 8.86, OXBLOOD), prism(grown(0.34), 8.86, 9.12, shade(OXBLOOD, 1.2)));
  const [eave, ridge] = [grown(0.3), [[a + 1.2, wallZ], [a + splay + 1.1, wallZ + 0.35], [b - splay - 1.1, wallZ + 0.35], [b - 1.2, wallZ]] as const];
  const lead = 0x5a5650;
  parts.metal.push(polygons(eave.slice(0, -1).map(([x, z], index) => {
    const [nextX, nextZ] = eave[index + 1] ?? [x, z];
    const [[topX, topZ], [endX, endZ]] = [ridge[index] ?? [x, z], ridge[index + 1] ?? [x, z]];
    return [new Vector3(x, 9.12, z), new Vector3(nextX, 9.12, nextZ), new Vector3(endX, 10.35, endZ), new Vector3(topX, 10.35, topZ)];
  }), [shade(lead, 0.92), lead, shade(lead, 0.96)]));
  // 一道一道立著的接縫。
  for (const t of detail === 'low' ? [] : spread(0, 1, 7)) {
    const along = (from: Spot | undefined, to: Spot | undefined): Spot => [(from?.[0] ?? 0) * (1 - t) + (to?.[0] ?? 0) * t, from?.[1] ?? 0];
    const [[x0, z0], [x1, z1]] = [along(eave[1], eave[2]), along(ridge[1], ridge[2])];
    parts.metal.push(only(bar([x0, 9.14, z0], [x1, 10.36, z1], 0.07, shade(lead, 1.25)), 'left', 'right', 'up'));
  }
}

/** 樓上的窗：磚拱（一塊一塊立著的磚）、石窗台、白窗扇。 */
function flatWindow(parts: Parts, x: number, index: number, detail: VehicleDetail): void {
  const [x0, x1, y0, y1] = [x - 1.45, x + 1.45, 13.7, 17.1];
  parts.stone.push(...moulding([x0 - 0.3, x1 + 0.3], BOOKS_Z, PALE_STONE, [[y0 - 0.34, y0, 0.28]], detail));
  const wedges = detail === 'low' ? 1 : 11;
  const fan = spread(-1, 1, wedges).slice(0, -1).map((t) => {
    const next = t + 2 / wedges;
    const gap = detail === 'low' ? 0 : 0.02;
    const at = (s: number, y: number, lean: number): Vector3 => new Vector3(x + s * (1.55 + lean), y, BOOKS_Z + 0.04);
    return [at(t + gap, y1, 0), at(next - gap, y1, 0), at(next - gap, y1 + 0.72, 0.3), at(t + gap, y1 + 0.72, 0.3)];
  });
  parts.brick.push(polygons(fan, fan.map((_, wedge) => shade(0xb9764e, 0.92 + 0.14 * ((wedge * 7) % 3)))));
  parts.stone.push(slab(x - 0.24, x + 0.24, y1 - 0.02, y1 + 0.86, BOOKS_Z, BOOKS_Z + 0.12, PALE_STONE));
  const blind = [0.3, 0, 0.62, 0.18, 0.4, 0, 0.5][index % 7] ?? 0;
  upperWindow(parts, { x0, x1, y0, y1, z: BOOKS_Z - 0.35, frame: SASH_WHITE, blind, ...(index % 4 === 2 ? {} : { curtain: index % 3 === 0 ? 0xd9b98a : 0xefe4cc }) }, detail);
  if (detail === 'high') {
    weather(parts, detail, [x, 3.2, y0 - 0.34, 5, 1.5, BOOKS_Z, 400 + index * 9]);
  }
}

/** 塞在窗口的冷氣機：米白的鐵殼、一條一條的散熱口、兩旁補洞的板子，窗扇停在它上面。 */
function windowCooler(parts: Parts, x: number): void {
  const [y, z] = [13.7, BOOKS_Z];
  parts.metal.push(only(block(x - 0.98, x + 0.98, y, y + 1.24, z - 0.5, z + 0.8, 0xc9c2b0), 'front', 'left', 'right', 'up', 'down'));
  parts.matte.push(polygons([0.22, 0.42, 0.62, 0.82].map((up) => quad(x - 0.82, x + 0.82, y + up, y + up + 0.1, z + 0.81)), 0x5a564c));
  parts.trim.push(panel(x - 1.45, x + 1.45, y, y + 1.24, z - 0.34, shade(SASH_WHITE, 0.9)), slab(x - 1.45, x + 1.45, y + 1.24, y + 1.42, z - 0.4, z - 0.3, SASH_WHITE));
}

/** 牆頂的磚簷：一排斜立的磚、一階一階往外疊，石頭壓頂。 */
function brickCornice(parts: Parts, [x0, x1]: Span, detail: VehicleDetail): void {
  parts.brick.push(...moulding([x0, x1], BOOKS_Z, BUFF_BRICK, [[17.95, 18.1, 0.12], [18.72, 18.9, 0.22], [18.9, 19.1, 0.38], [19.1, 19.5, 0.54]]));
  parts.stone.push(...moulding([x0, x1], BOOKS_Z, PALE_STONE, [[19.5, 20, 0.8]]));
  if (detail === 'low') {
    return;
  }
  // 鋸齒磚：每一塊轉 45°，露出兩個面。
  const count = Math.round((x1 - x0) / 0.8);
  const teeth = spread(x0, x1, count).slice(0, -1).flatMap((x) => {
    const wide = (x1 - x0) / count;
    const at = (dx: number, y: number, out: number): Vector3 => new Vector3(x + dx * wide, y, BOOKS_Z + out);
    return [[at(0, 18.1, 0), at(0.5, 18.1, 0.24), at(0.5, 18.72, 0.24), at(0, 18.72, 0)], [at(0.5, 18.1, 0.24), at(1, 18.1, 0), at(1, 18.72, 0), at(0.5, 18.72, 0.24)]];
  });
  parts.brick.push(polygons(teeth, BUFF_BRICK));
}

/** 窗台外的花箱。 */
function windowBox(parts: Parts, x: number, detail: VehicleDetail, rng: Rng): void {
  parts.matte.push(slab(x - 1.6, x + 1.6, 13.62, 14.22, BOOKS_Z + 0.28, BOOKS_Z + 0.95, OXBLOOD));
  for (const [index, at] of spread(x - 1.1, x + 1.1, 2).entries()) {
    flowerBush(parts, { at: [at, 14.42, BOOKS_Z + 0.62], radii: [0.72, 0.5, 0.42], leaf: 0x55823c, petals: index === 1 ? [0xf3e6d6] : [0xc9304a, 0xd9546a], heads: 14, size: 0.11, cards: 14 }, detail, rng);
  }
}

/** 書店的招牌：攤開的書，一把小梯子靠在上面；兩面都看得到，沒有字。 */
function bookSign(parts: Parts, x: number, y: number, z: number, detail: VehicleDetail): void {
  const [faces, colors]: [Vector3[][], number[]] = [[], []];
  for (const side of [-1, 1]) {
    const at = ([u, v]: Spot, out: number): Vector3 => new Vector3(x + side * (0.08 + out), y + v, z - side * u);
    const add = (points: readonly Spot[], out: number, color: number): void => {
      faces.push(points.map((spot) => at(spot, out)));
      colors.push(color);
    };
    // 封面、左右兩頁（往中間凹）、一行一行的字。
    add([[-1.32, -0.92], [0, -1.12], [1.32, -0.92], [1.32, 0.78], [0, 0.56], [-1.32, 0.78]], 0, OXBLOOD);
    add([[-1.2, -0.8], [-0.55, -0.84], [0, -0.98], [0, 0.66], [-0.5, 0.9], [-1.2, 0.88]], 0.03, 0xf4e9d0);
    add([[0, -0.98], [0.55, -0.84], [1.2, -0.8], [1.2, 0.88], [0.5, 0.9], [0, 0.66]], 0.03, 0xe6d8ba);
    for (let line = 0; line < (detail === 'low' ? 0 : 6); line += 1) {
      const v = 0.52 - line * 0.21;
      add([[-1.02, v - 0.03], [-0.28, v - 0.12], [-0.28, v - 0.07], [-1.02, v + 0.02]], 0.04, 0x8d7a60);
    }
    // 梯子靠在右邊那一頁。
    for (const [from, to] of [[[0.32, -1.3], [0.72, 1.45]], [[0.78, -1.3], [1.14, 1.45]]] as const) {
      faces.push(stroke(from, to, 0.1, 0).map((point) => at([point.x, point.y], 0.07)));
      colors.push(GOLD);
    }
    for (const t of spread(0.1, 0.92, detail === 'low' ? 4 : 7)) {
      const v = -1.3 + 2.75 * t;
      faces.push(stroke([0.32 + 0.4 * t, v], [0.78 + 0.36 * t, v], 0.08, 0).map((point) => at([point.x, point.y], 0.065)));
      colors.push(GOLD);
    }
  }
  parts.enamel.push(polygons(faces, colors));
  parts.trim.push(only(block(x - 0.08, x + 0.08, y - 0.92, y + 0.78, z - 1.32, z + 1.32, shade(OXBLOOD, 0.8)), 'front', 'back', 'up', 'down'));
  parts.metal.push(...[-0.95, 0.95].map((dz) => only(block(x - 0.02, x + 0.02, y + 0.75, y + 1.62, z + dz - 0.02, z + dz + 0.02, DARK_STEEL), 'front', 'left', 'right')));
}

/** 門邊的 A 字立牌：黑板上用粉筆畫著一疊書與一杯冒煙的咖啡，沒有字。 */
function bookBoard(parts: Parts, x: number, z: number): void {
  const local = createParts();
  const chalk = 0xe9e2d2;
  const box = (x0: number, x1: number, y0: number, y1: number, color: number): BufferGeometry => slab(x0, x1, y0, y1, 0.04, 0.06, color);
  local.matte.push(
    slab(-0.95, 0.95, 0.2, 3.1, -0.05, 0.03, 0x7a5030),
    only(block(-0.82, 0.82, 0.42, 2.95, 0.03, 0.045, 0x2a2e2c), 'front'),
    ...([[-0.55, 0.5, 0x8fb3a8], [-0.4, 0.6, 0xd98a6a], [-0.6, 0.35, 0xe0c070]] as const).map(([from, to, color], index) => box(from, to, 0.7 + index * 0.24, 0.88 + index * 0.24, color)),
    box(-0.3, 0.2, 1.5, 1.95, chalk),
    box(0.2, 0.36, 1.62, 1.84, chalk),
    polygons([-0.18, 0.02].map((u) => stroke([u, 2.08], [u + 0.12, 2.5], 0.05, 0.05)), chalk),
  );
  // 前後兩片在頂上相靠。
  for (const [turn, lean] of [[0, -0.26], [Math.PI, 0.26]] as const) {
    parts.matte.push(...local.matte.map((piece) => piece.clone().rotateX(-0.17).rotateY(turn).translate(x, 0, z + (lean < 0 ? 0.5 : -0.5))));
  }
}

/** 側牆上褪色的壁畫：夜裡一本攤開的書，一把梯子從書頁裡架到月亮上。 */
function ladderMural(parts: Parts, x0: number, x1: number, y0: number, y1: number, z: number, detail: VehicleDetail): void {
  const film = (faces: Vector3[][], color: number, cover: number): void => {
    parts.stains.push(paintFilm(polygons(faces, 0xffffff), color, cover));
  };
  const [night, cream, gold] = [0x35566f, 0xeee2c4, 0xe0b45c];
  const middle = (x0 + x1) / 2;
  const at = (points: readonly Spot[]): Vector3[] => points.map(([x, y]) => new Vector3(middle + x, y0 + y, z));
  film([quad(x0, x1, y0, y1, z)], cream, 0.82);
  film([quad(x0 + 0.35, x1 - 0.35, y0 + 0.35, y1 - 0.35, z)], night, 0.84);
  // 月亮：外圈與內圈兩條弧之間。
  const steps = detail === 'low' ? 6 : 16;
  const arc = (cu: number, cv: number, radius: number, from: number, to: number): Spot[] => spread(from, to, steps).map((angle): Spot => [cu + Math.cos(angle) * radius, cv + Math.sin(angle) * radius]);
  const [outer, inner] = [arc(2.55, 7.35, 1.35, -2.3, 1.2), arc(2.05, 7.75, 1.2, -1.83, 0.72)];
  film(outer.slice(0, -1).map((spot, index) => at([spot, outer[index + 1] ?? spot, inner[index + 1] ?? spot, inner[index] ?? spot])), 0xf3e3b0, 0.95);
  for (const [u, v, size] of [[-3.6, 8.3, 0.24], [-2.1, 7.1, 0.16], [-3.9, 5.6, 0.17], [-0.6, 8.6, 0.2], [0.3, 6.9, 0.14], [4, 5.3, 0.18], [4.2, 8.9, 0.14]] as const) {
    film([at([[u - size, v], [u - size * 0.22, v - size * 0.22], [u, v - size], [u + size * 0.22, v - size * 0.22], [u + size, v], [u + size * 0.22, v + size * 0.22], [u, v + size], [u - size * 0.22, v + size * 0.22]])], 0xf3e3b0, 0.9);
  }
  // 攤開的書：封面、左右兩頁、一行一行的字。
  film([at([[-3.5, 1.05], [0, 0.72], [3.5, 1.05], [3.5, 2.6], [0, 2.2], [-3.5, 2.6]])], 0x9c3f35, 0.9);
  film([at([[-3.25, 1.3], [-1.5, 1.22], [0, 0.98], [0, 2.5], [-1.4, 2.95], [-3.25, 2.85]])], 0xf4ead2, 0.94);
  film([at([[0, 0.98], [1.5, 1.22], [3.25, 1.3], [3.25, 2.85], [1.4, 2.95], [0, 2.5]])], 0xe2d5b6, 0.94);
  film([0, 1, 2, 3].flatMap((line) => [at([[-2.9, 2.5 - line * 0.32], [-0.6, 2.3 - line * 0.32], [-0.6, 2.38 - line * 0.32], [-2.9, 2.58 - line * 0.32]])]), 0x8f7a5c, 0.8);
  // 梯子：越往上越窄。
  const rail0 = (t: number): Spot => [0.35 + 1.3 * t, 1.9 + 4.75 * t];
  const rail1 = (t: number): Spot => [1.6 + 0.85 * t, 1.75 + 4.55 * t];
  const flat = (from: Spot, to: Spot, width: number): Vector3[] => stroke(from, to, width, z).map((point) => point.add(new Vector3(middle, y0, 0)));
  film([flat(rail0(0), rail0(1), 0.17), flat(rail1(0), rail1(1), 0.17), ...spread(0.08, 0.94, detail === 'low' ? 5 : 9).map((t) => flat(rail0(t), rail1(t), 0.13))], gold, 0.95);
}

/** 書店：街角的兩層米黃磚樓，一樓兩面塞滿書的木造凸窗，樓上是住家。 */
export function books(parts: Parts, lampsLit: boolean, detail: VehicleDetail): void {
  const rng = createRng(0xb007);
  const { x0, top, deck } = SHOPS.books;
  const wallZ = BOOKS_Z;
  const right = 108 + wallZ;
  shell(parts, parts.brick, { x0, x1: right, back: -DEPTH_FT, front: wallZ, base: 18.8, top, deck, color: BUFF_BRICK, cap: { height: 0.3, out: 0, color: shade(PALE_STONE, 0.92) } });
  parts.brick.push(only(block(x0, right, 12, 18.8, -DEPTH_FT, wallZ - 0.02, BUFF_BRICK), 'left'));

  // 牆洞比凸窗窄、比鉛皮頂低：從旁邊看不到縫。
  const holes = BOOK_BAYS.map(([a, b]): Opening => [a + 0.4, b - 0.4, 0, 8.8]);
  const { x0: door0, x1: door1 } = BOOK_DOOR;
  const upstairs = [76.7, 83.3, 90, 96.7, 103.3];
  parts.brick.push(
    wall([x0, right, 0, 12.4], wallZ, BUFF_BRICK, [holes[0] ?? [0, 0, 0, 0], [door0, door1, 0, 9.5], holes[1] ?? [0, 0, 0, 0]], 1.4),
    wall([x0, right, 12.4, 18.8], wallZ, BUFF_BRICK, upstairs.map((x): Opening => [x - 1.45, x + 1.45, 13.7, 17.1]), 0.5),
    // 牆角的磚壁柱。
    ...[[x0, x0 + 1.5], [right - 1.5, right]].map(([a = 0, b = 0]) => post(a, b, 1.1, 18, wallZ, wallZ + 0.22, shade(BUFF_BRICK, 0.97))),
  );
  for (const [a, b] of [[x0, BOOK_BAYS[0][0]], [BOOK_BAYS[0][1], door0], [door1, BOOK_BAYS[1][0]], [BOOK_BAYS[1][1], right]] as const) {
    parts.stone.push(crate(a, b, 0, 1.1, wallZ, wallZ + 0.3, 0xb8ab93));
  }
  for (const bay of BOOK_BAYS) {
    bookBay(parts, bay, detail);
  }

  // 門：木門斗、氣窗、門上一盞燈。
  const doorZ = wallZ - 1.2;
  parts.matte.push(
    ...[door0, door1 - 0.4].map((x) => post(x, x + 0.4, 0, 9.5, doorZ - 0.1, wallZ + 0.14, OXBLOOD)),
    slab(door0 - 0.3, door1 + 0.3, 9.3, 9.8, wallZ - 0.4, wallZ + 0.42, OXBLOOD),
    slab(door0 - 0.45, door1 + 0.45, 9.8, 10, wallZ - 0.4, wallZ + 0.6, shade(OXBLOOD, 1.2)),
    rail(door0 + 0.4, door1 - 0.4, 7.4, 7.65, doorZ - 0.1, doorZ + 0.14, OXBLOOD),
  );
  timberDoor(parts, door0 + 0.36, door1 - 0.36, 7.45, doorZ, OXBLOOD, door1 - 0.66, detail);
  parts.glass.push(panel(door0 + 0.4, door1 - 0.4, 7.65, 9.3, doorZ, 0xffffff));
  parts.stone.push(only(block(door0 + 0.1, door1 - 0.1, 0, 0.2, doorZ, wallZ + 0.35, 0xb8ab93), 'front', 'up'));
  addressPlate(parts, 87, 5.6, wallZ);
  parts.steel.push(slab(92.7, 93.5, 3.4, 3.62, wallZ, wallZ + 0.08, 0xc9a96a));
  for (const x of [87, 93.1]) {
    wallLantern(parts, x, 6.5, wallZ, lampsLit, detail);
  }

  // 招牌板：深紅底、金字。
  const [board0, board1, low0, high0] = [79.4, 100.6, 10.7, 12.45];
  parts.matte.push(slab(board0, board1, low0, high0, wallZ, wallZ + 0.3, OXBLOOD), ...[low0, high0 - 0.12].map((y) => slab(board0 - 0.08, board1 + 0.08, y, y + 0.12, wallZ, wallZ + 0.42, GOLD)));
  parts.letters.push(lettering(signText('post_office', 'PAPER LADDER BOOKS'), { x: (board0 + board1) / 2, y: 10.98, z: wallZ + 0.3, height: 1.2, depth: 0.04, color: 0xf6d98e, tracking: 0.24 }, 'low'));
  signArm(parts, 73.2, 13.3, wallZ + 0.22, 3.6, detail);
  bookSign(parts, 73.2, 11.65, wallZ + 2.35, detail);

  for (const [index, x] of upstairs.entries()) {
    flatWindow(parts, x, index, detail);
  }
  windowBox(parts, 83.3, detail, rng);
  windowBox(parts, 96.7, detail, rng);
  if (detail === 'high') {
    windowCooler(parts, 90);
  }
  upstairsRoom(parts, [x0 + 0.5, right - 1.5], [13.4, 17.6], wallZ - 1.4);
  brickCornice(parts, [x0, right], detail);
  parts.brick.push(...moulding([x0, right], wallZ, BUFF_BRICK, [[12.75, 12.92, 0.12], [13.1, 13.27, 0.12]]));

  sideWall(parts, 1, (side) => {
    const [a, b] = BOOK_SIDE_BAY;
    const door: Opening = [33.2, 36.6, 0, 8.6];
    const windows = [7.1, 14.6, 22.1, 29.6, 38.6];
    side.brick.push(
      wall([-wallZ, DEPTH_FT, 0, 12.4], wallZ, BUFF_BRICK, [[a, b, 0, 8.9], door], 1.1),
      wall([-wallZ, DEPTH_FT, 12.4, 18.8], wallZ, BUFF_BRICK, windows.map((x): Opening => [x - 1.45, x + 1.45, 13.7, 17.1]), 0.5),
      post(-wallZ, -wallZ + 1.5, 1.1, 18, wallZ, wallZ + 0.22, shade(BUFF_BRICK, 0.97)),
      ...moulding([-wallZ, DEPTH_FT], wallZ, BUFF_BRICK, [[12.75, 12.92, 0.12], [13.1, 13.27, 0.12]]),
    );
    side.stone.push(crate(-wallZ, a, 0, 1.1, wallZ, wallZ + 0.3, 0xb8ab93), crate(b, 33.2, 0, 1.1, wallZ, wallZ + 0.3, 0xb8ab93), crate(36.6, DEPTH_FT, 0, 1.1, wallZ, wallZ + 0.3, 0xb8ab93));
    timberWindow(side, [a, wallZ - 0.4], [b, wallZ - 0.4], { ...BOOK_JOINERY, panes: 3 }, detail);
    side.matte.push(rail(a, b, 8.5, 8.9, wallZ - 1, wallZ - 0.3, OXBLOOD), ...moulding([a - 0.4, b + 0.4], wallZ, OXBLOOD, [[8.9, 9.3, 0.3], [9.3, 9.5, 0.6]]));
    for (const [index, x] of windows.entries()) {
      flatWindow(side, x, index + 5, detail);
    }
    upstairsRoom(side, [2.5, 45.5], [13.4, 17.6], wallZ - 1.4);
    brickCornice(side, [-wallZ, DEPTH_FT], detail);
    // 樓上住家的門、信箱、燈、三個瓦斯表。
    timberDoor(side, 33.6, 36.2, 7.1, wallZ - 0.8, 0x2f4a5c, 35.9, detail);
    side.matte.push(...[33.2, 36.2].map((x) => post(x, x + 0.4, 0, 8.6, wallZ - 1, wallZ - 0.6, SASH_WHITE)), rail(33.6, 36.2, 7.1, 7.35, wallZ - 1, wallZ - 0.6, SASH_WHITE), ...moulding([32.8, 37], wallZ, SASH_WHITE, [[8.6, 8.85, 0.35], [8.85, 9, 0.6]]));
    side.glass.push(panel(33.6, 36.2, 7.35, 8.6, wallZ - 0.8, 0xffffff));
    wallLantern(side, 37.5, 6.4, wallZ, lampsLit, detail);
    side.metal.push(slab(31.6, 32.6, 4.2, 5.4, wallZ, wallZ + 0.36, 0x4a4f52), ...[4.4, 4.95].map((y) => slab(31.7, 32.5, y, y + 0.05, wallZ + 0.36, wallZ + 0.4, 0xb9b3a4)));
    for (const x of [40.6, 41.9, 43.2]) {
      side.metal.push(slab(x - 0.36, x + 0.36, 1.9, 2.7, wallZ + 0.08, wallZ + 0.6, 0x9aa09c), tube(0.06, 0.06, 1.9, x, 0, wallZ + 0.3, 0x8a8f8b, 5));
    }
    side.metal.push(slab(40.2, 43.6, 2.86, 2.98, wallZ, wallZ + 0.3, 0x8a8f8b));
    electricalBox(side, 27.9, 4.6, wallZ, 12);
    downspout(side, 25.2, wallZ, 17.9, 0x8a7a62, detail);
    ladderMural(side, 13.4, 23.8, 2.1, 11.5, wallZ + 0.01, detail);
    hoseBib(side, 12.3, wallZ);
    louver(side, 39.4, 9.8, wallZ, 1.8, 1.1, 0xc9b998, detail);
    weather(side, detail, [23, 40, 17.9, 14, 1.6, wallZ, 121], [24, 24, 1.1, 10, 0.9, wallZ + 0.31, 122]);
  });
  weather(parts, detail, [90, 34, 17.9, 12, 1.3, wallZ, 123], [80.4, 11, 10.3, 5, 1, wallZ + 0.4, 124]);
  bookBoard(parts, 93.4, 1.05);
}
