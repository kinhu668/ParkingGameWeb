// 3-2 正中間改裝店的外殼：矮磚牆、黑鐵窗、店門、捲門、招牌、棋盤地板。單位是英尺，y = 0 是地面。
// 店沒有天花板：9 ft 以上是空的，從上面看得到整間店。外面 6 ft 以下最多凸出 0.05 ft。
import { CircleGeometry, RingGeometry, Vector3, type BufferGeometry } from 'three';
import { createRng, type Rng } from '../core/rng';
import { signText } from '../level/environmentSigns';
import type { AlleyParts } from './alleyKit';
import { timber } from './backyardHouses';
import { at, BLACK_IRON, brickFace, CUT_FACE, hang, mottle, oldTone, ramp, SIDES, STONE, wallFaces, WOOD, type Frame, type Look } from './brickGarageKit';
import { CUT, SHOP, SHOP_POSTS } from './brickGarageLayout';
import { tyreRack } from './brickGarageTyres';
import { marks } from './brickGarageWalls';
import { glowing } from './interiorKit';
import { tinted } from './lotProps';
import { block, only, polygons, shade } from './partShapes';
import { lettering } from './signLetters';
import { gooseneck, panel, stain, type BuildingBlock, type BuildingOptions } from './storefrontKit';

const { x0, x1, back, front, sill, top } = SHOP;
const EAST_FRONT: Frame = { plane: 'x', at: x1, side: 1 };
const WEST_FRONT: Frame = { plane: 'x', at: x0, side: -1 };
const NORTH_FRONT: Frame = { plane: 'z', at: back, side: -1 };
const SOUTH_FRONT: Frame = { plane: 'z', at: front, side: 1 };
/** 捲門的門洞；南邊兩個角是實心的磚墩。 */
export const ROLL_DOOR = { x0: 12.5, x1: 25.5, top: 8.6 } as const;
const PIER_Z = 27.6;
/** 東面的店門：在 z = 9 那根柱子的北邊。 */
const DOOR = { from: 5, to: 8.2, top: 7.4 } as const;
/** 磚牆的頂、窗台的厚度。 */
const LEDGE = 0.2;
/** 窗在牆的正中間。 */
const PLANE = -0.5;
/** 上緣的鋼樑多高。 */
const HEAD = 0.25;

export const SHOP_WALLS: readonly BuildingBlock[] = [
  { x0, x1, back, front: back + 1, top: sill },
  { x0, x1: x0 + 1, back: back + 1, front: PIER_Z, top: sill },
  { x0: x1 - 1, x1, back: back + 1, front: PIER_Z, top: sill },
  { x0, x1: x0 + 1, back: PIER_Z, front, top },
  { x0: x1 - 1, x1, back: PIER_Z, front, top },
  { x0: x0 + 1, x1: x1 - 1, back: front - 1, front, top },
];

/** 店的矮牆比外牆新，磚色整齊一點；牆腳還是髒。 */
const plinth: Look = (u, y) => [0.84 + 0.22 * oldTone(u + 60, y), 0, 0.5 * (1 - ramp(0, 0.8, y)) + 0.14 * mottle(u / 2, y + 9)];
const PLINTH_ROWS = [0.35, 0.9, 2] as const;

// ── 鋼窗 ─────────────────────────────────────────────────────────────────

/** 一片玻璃的法線各自歪一點點：老窗子每一格映出來的東西都不一樣。 */
function pane(px0: number, px1: number, y0: number, y1: number, z: number, rng: Rng): BufferGeometry {
  const glass = panel(px0, px1, y0, y1, z, 0xffffff);
  const normal = new Vector3(0.06 * (rng() - 0.5), 0.06 * (rng() - 0.5), 1).normalize();
  const normals = glass.getAttribute('normal');
  for (let index = 0; index < normals.count; index += 1) {
    normals.setXYZ(index, normal.x, normal.y, normal.z);
  }
  return glass;
}

/** 一樘鋼窗（朝 +Z，窗的平面在 z = 0）：四周的框、細的格條、一格一格的玻璃。 */
function sash(parts: AlleyParts, [left, right]: readonly [number, number], [low, high]: readonly [number, number], columns: number, rows: number, detail: BuildingOptions['detail'], rng: Rng): void {
  const bars = detail === 'low' ? (['front', 'back'] as const) : SIDES;
  const rails = detail === 'low' ? (['front', 'back'] as const) : (['front', 'back', 'up', 'down'] as const);
  const [edge, muntin] = [0.075, 0.035];
  const xs = Array.from({ length: columns + 1 }, (_, index) => left + ((right - left) * index) / columns);
  const ys = Array.from({ length: rows + 1 }, (_, index) => low + ((high - low) * index) / rows);
  xs.forEach((x, index) => {
    const half = index === 0 || index === columns ? edge : muntin;
    parts.trim.push(only(block(x - half, x + half, low, high, -0.07, 0.07, BLACK_IRON), ...bars));
  });
  ys.forEach((y, index) => {
    const half = index === 0 || index === rows ? edge : muntin;
    parts.trim.push(only(block(left, right, y - half, y + half, -0.062, 0.062, BLACK_IRON), ...rails));
  });
  if (detail === 'low') {
    parts.glass.push(pane(left, right, low, high, 0, rng));
    return;
  }
  for (let column = 0; column < columns; column += 1) {
    for (let row = 0; row < rows; row += 1) {
      parts.glass.push(pane(xs[column] ?? left, xs[column + 1] ?? right, ys[row] ?? low, ys[row + 1] ?? high, 0, rng));
    }
  }
}

/** 一樘窗：4 排玻璃；open 是上半截的中懸窗推開幾度（下緣往外、上緣往裡）。 */
function windowUnit(parts: AlleyParts, frame: Frame, from: number, to: number, open: number, { detail }: BuildingOptions, rng: Rng, head = top - HEAD): void {
  hang(parts, frame, (from + to) / 2, (side) => {
    const half = (to - from) / 2;
    const middle = (sill + head) / 2;
    if (open === 0) {
      const whole: AlleyParts = { ...side, trim: [], glass: [] };
      sash(whole, [-half, half], [sill, head], 3, 4, detail, rng);
      side.trim.push(...whole.trim.map((piece) => piece.translate(0, 0, PLANE)));
      side.glass.push(...whole.glass.map((piece) => piece.translate(0, 0, PLANE)));
      return;
    }
    const [fixed, vent]: AlleyParts[] = [0, 1].map(() => ({ ...side, trim: [], glass: [] }));
    if (fixed === undefined || vent === undefined) {
      return;
    }
    sash(fixed, [-half, half], [sill, middle], 3, 2, detail, rng);
    const reach = (head - middle) / 2;
    sash(vent, [-half + 0.09, half - 0.09], [-reach + 0.06, reach - 0.06], 3, 2, detail, rng);
    for (const kind of ['trim', 'glass'] as const) {
      side[kind].push(
        ...fixed[kind].map((piece) => piece.translate(0, 0, PLANE)),
        ...vent[kind].map((piece) => piece.rotateX((open * Math.PI) / 180).translate(0, middle + reach, PLANE)),
      );
    }
    // 窗洞兩邊的框還在。
    side.trim.push(...[-half, half].map((x) => only(block(x - 0.075, x + 0.075, middle, head, PLANE - 0.07, PLANE + 0.07, BLACK_IRON), ...SIDES)));
  });
}

/** 兩根柱子之間的窗：分成大約 4.3 ft 一樘。 */
function windows(parts: AlleyParts, frame: Frame, from: number, to: number, opened: Readonly<Record<number, number>>, options: BuildingOptions, rng: Rng): void {
  const count = Math.round((to - from) / 4.3);
  for (let index = 0; index < count; index += 1) {
    const [a, b] = [from + ((to - from) * index) / count, from + ((to - from) * (index + 1)) / count];
    windowUnit(parts, frame, a, b, opened[index] ?? 0, options, rng);
    // 樘與樘之間的鋼柱。
    if (index > 0) {
      hang(parts, frame, a, (side) => side.trim.push(only(block(-0.11, 0.11, sill, top - HEAD, PLANE - 0.13, PLANE + 0.13, BLACK_IRON), ...SIDES)));
    }
  }
}

/** 店門：鐵框、上面三格玻璃、下面一片鐵板；門楣上一條氣窗。 */
function shopDoor(parts: AlleyParts, options: BuildingOptions, rng: Rng): void {
  hang(parts, EAST_FRONT, (DOOR.from + DOOR.to) / 2, (side) => {
    const half = (DOOR.to - DOOR.from) / 2;
    const leaf: AlleyParts = { ...side, trim: [], glass: [] };
    sash(leaf, [-half + 0.16, half - 0.16], [2.5, DOOR.top - 0.1], 2, 3, options.detail, rng);
    sash(leaf, [-half + 0.12, half - 0.12], [DOOR.top + 0.1, top - HEAD], 2, 1, options.detail, rng);
    side.trim.push(...leaf.trim.map((piece) => piece.translate(0, 0, PLANE)));
    side.glass.push(...leaf.glass.map((piece) => piece.translate(0, 0, PLANE)));
    side.trim.push(
      only(block(-half + 0.1, half - 0.1, 0.06, 2.43, PLANE - 0.06, PLANE + 0.06, 0x2c4a3c), 'front', 'back'),
      only(block(-half + 0.45, half - 0.45, 0.5, 2.1, PLANE + 0.06, PLANE + 0.09, 0x345646), ...SIDES, 'up', 'down'),
      ...[-half, half - 0.12].map((x) => only(block(x, x + 0.12, 0, top - HEAD, -0.95, -0.05, BLACK_IRON), ...SIDES)),
      only(block(-half, half, DOOR.top - 0.02, DOOR.top + 0.1, PLANE - 0.12, PLANE + 0.12, BLACK_IRON), 'front', 'back', 'down', 'up'),
    );
    side.metal.push(block(half - 0.42, half - 0.34, 3, 4.1, PLANE + 0.14, PLANE + 0.2, 0xb9b4a6), ...[3.05, 3.97].map((y) => block(half - 0.41, half - 0.35, y, y + 0.08, PLANE + 0.06, PLANE + 0.15, 0xb9b4a6)));
    side.stone.push(only(block(-half, half, 0, 0.05, -1, 0, 0x8f897c), 'up', 'front', 'back'));
  });
}

// ── 牆 ───────────────────────────────────────────────────────────────────

/** 一段矮牆的外面、裡面與窗台。 */
function lowWall(parts: AlleyParts, frame: Frame, from: number, to: number, options: BuildingOptions): void {
  const inner: Frame = { ...frame, at: frame.at - frame.side, side: frame.side > 0 ? -1 : 1 };
  parts.brick.push(brickFace(frame, [from, to], [0, sill - LEDGE], plinth, options.detail, { cuts: [[], PLINTH_ROWS] }));
  // 裡面刷成白的。
  parts.brick.push(brickFace(inner, [from, to], [0, sill - LEDGE], (u, y) => [0.9, 0.86 - 0.2 * mottle(u / 3, y), 0.1 + 0.4 * (1 - ramp(0, 0.6, y))], 'low'));
  const count = Math.max(1, Math.round((to - from) / 4.4));
  for (let index = 0; index < count; index += 1) {
    const [a, b] = [from + ((to - from) * index) / count + 0.012, from + ((to - from) * (index + 1)) / count - 0.012];
    hang(parts, frame, (a + b) / 2, (side) => side.stone.push(only(block(-(b - a) / 2, (b - a) / 2, sill - LEDGE, sill, -1.04, 0.04, shade(STONE, 0.86 + 0.16 * mottle(a, 3))), 'front', 'back', 'up', 'down')));
  }
  // 窗台石之間的灰縫：比石頭縮進去一點，才不會從縫裡看到店裡面。
  hang(parts, frame, (from + to) / 2, (side) => side.matte.push(only(block(-(to - from) / 2, (to - from) / 2, sill - LEDGE, sill - 0.02, -1.02, 0.02, 0x5d574d), 'front', 'back', 'up')));
}

/** 矮牆裡的木柱：底下是跟其他柱子一樣的水泥座，剛好夾在磚牆裡。 */
function wallPost(room: AlleyParts, roof: AlleyParts, { x, z }: { readonly x: number; readonly z: number }, girder: number, rng: Rng): void {
  const east = x > 19;
  const [west, far] = east ? [x1 - 1.02, x1 + 0.02] : [x0 - 0.02, x0 + 1.02];
  const [north, south] = z < -27 ? [back - 0.02, back + 1.5] : [z - 0.85, z + 0.85];
  const foot = { x0: west, x1: far, back: north, front: south };
  room.stone.push(
    ...[[0, 1, 0xc6bfaf], [1, 2, 0xbd9120], [2, sill + 0.02, 0xc6bfaf]].map(([base = 0, high = 0, color = 0]) => at({ ...foot, base, top: high }, color, ...SIDES)),
    at({ ...foot, top: sill + 0.02 }, 0xc6bfaf, 'up'),
  );
  const [px0, px1, pz0, pz1] = [x - 0.55, x + 0.55, z - 0.55, z + 0.55];
  room.wood.push(timber([px0, px1], [sill, CUT], [pz0, pz1], WOOD, rng, ...SIDES));
  room.matte.push(at({ x0: px0, x1: px1, back: pz0, front: pz1, top: CUT }, CUT_FACE, 'up'));
  roof.wood.push(timber([px0, px1], [CUT, girder], [pz0, pz1], WOOD, rng, ...SIDES));
}

/** 南邊兩個實心的磚墩與捲門。 */
function southWall(parts: AlleyParts, options: BuildingOptions, rng: Rng): void {
  const { detail } = options;
  const high = [0, top] as const;
  const inner: Frame = { plane: 'z', at: front - 1, side: -1 };
  for (const [frame, from, to] of [
    [SOUTH_FRONT, x0, ROLL_DOOR.x0],
    [SOUTH_FRONT, ROLL_DOOR.x1, x1],
    [EAST_FRONT, PIER_Z, front],
    [WEST_FRONT, PIER_Z, front],
    [inner, x0 + 1, ROLL_DOOR.x0],
    [inner, ROLL_DOOR.x1, x1 - 1],
    [{ plane: 'x', at: x1 - 1, side: -1 }, PIER_Z, front - 1],
    [{ plane: 'x', at: x0 + 1, side: 1 }, PIER_Z, front - 1],
    [{ plane: 'x', at: ROLL_DOOR.x0, side: 1 }, front - 1, front],
    [{ plane: 'x', at: ROLL_DOOR.x1, side: -1 }, front - 1, front],
    [{ plane: 'z', at: PIER_Z, side: -1 }, x0, x0 + 1],
    [{ plane: 'z', at: PIER_Z, side: -1 }, x1 - 1, x1],
  ] as const satisfies readonly (readonly [Frame, number, number])[]) {
    parts.brick.push(brickFace(frame, [from, to], high, plinth, detail, { cuts: [[], PLINTH_ROWS] }));
  }
  for (const [from, to] of [[x0, ROLL_DOOR.x0], [ROLL_DOOR.x1, x1]] as const) {
    parts.matte.push(at({ x0: from, x1: to, back: front - 1, front, top }, CUT_FACE, 'up'));
  }
  for (const from of [x0, x1 - 1]) {
    parts.matte.push(at({ x0: from, x1: from + 1, back: PIER_Z, front: front - 1, top }, CUT_FACE, 'up'));
  }
  // 門楣是一根鋼樑，捲起來的門在它裡面。
  parts.trim.push(at({ x0: ROLL_DOOR.x0 - 0.3, x1: ROLL_DOOR.x1 + 0.3, back: front - 0.98, front: front - 0.02, base: ROLL_DOOR.top, top }, 0x3a3f44, ...SIDES, 'up', 'down'));
  const housing = { x0: ROLL_DOOR.x0 - 0.25, x1: ROLL_DOOR.x1 + 0.25, y0: 8.45, y1: 9.75, z0: front - 2.25, z1: front - 1.02 };
  parts.trim.push(rolledHood(housing, 0x4a4f54));
  rollDoor(parts, { ...ROLL_DOOR, z: front - 0.4 }, detail, rng);
}

/** 捲門：一片一片彎彎的鐵片、兩邊的導軌、底下一條橫桿。朝 +Z 與 −Z 都看得到。 */
export function rollDoor(parts: AlleyParts, { x0: left, x1: right, top: high, z }: { readonly x0: number; readonly x1: number; readonly top: number; readonly z: number }, detail: BuildingOptions['detail'], rng: Rng): void {
  const slats = detail === 'low' ? 9 : 28;
  const each = (high - 0.25) / slats;
  const faces: Vector3[][] = [];
  const colors: number[] = [];
  for (let slat = 0; slat < slats; slat += 1) {
    const [y0, y1] = [0.25 + slat * each, 0.25 + (slat + 1) * each];
    const [low, up] = [y0 + 0.3 * each, y0 + 0.8 * each];
    const tone = 0.92 + 0.12 * rng() - 0.18 * (1 - ramp(0, 2.2, y0));
    for (const side of [1, -1] as const) {
      const row = (a: number, za: number, b: number, zb: number): Vector3[] => {
        const quad = [new Vector3(left, a, z + side * za), new Vector3(right, a, z + side * za), new Vector3(right, b, z + side * zb), new Vector3(left, b, z + side * zb)];
        return side > 0 ? quad : quad.reverse();
      };
      faces.push(row(y0, 0.02, low, 0.06), row(low, 0.06, up, 0.06), row(up, 0.06, y1, 0.02));
      colors.push(shade(0x6b7176, tone * 0.72), shade(0x868d92, tone), shade(0x8f969b, tone * 1.05));
    }
  }
  parts.trim.push(
    polygons(faces, colors),
    only(block(left, right, 0, 0.27, z - 0.09, z + 0.09, 0x3a3f44), 'front', 'back', 'up'),
    ...[left, right - 0.22].map((x) => only(block(x, x + 0.22, 0, high, z - 0.14, z + 0.14, 0x3f4449), ...SIDES)),
  );
}

/** 捲門的外殼：上面兩個角削掉的長盒子。 */
export function rolledHood({ x0: left, x1: right, y0, y1, z0, z1 }: { readonly x0: number; readonly x1: number; readonly y0: number; readonly y1: number; readonly z0: number; readonly z1: number }, color: number): BufferGeometry {
  const cut = 0.3 * (y1 - y0);
  const outline: [number, number][] = [[z0, y0], [z1, y0], [z1, y1 - cut], [z1 - cut, y1], [z0 + cut, y1], [z0, y1 - cut]];
  const point = (x: number, index: number): Vector3 => new Vector3(x, outline[index % 6]?.[1] ?? 0, outline[index % 6]?.[0] ?? 0);
  return polygons(
    [...outline.map((_, index) => [point(left, index), point(right, index), point(right, index + 1), point(left, index + 1)]), outline.map((_, index) => point(left, index)), outline.map((_, index) => point(right, index))],
    color,
    new Vector3((left + right) / 2, (y0 + y1) / 2, (z0 + z1) / 2),
  );
}

/** 轉角漆的黃黑斜紋：平貼在磚上。 */
function cornerStripes(parts: AlleyParts): void {
  const [wide, high] = [0.62, 4];
  for (const [frame, from] of [[SOUTH_FRONT, x0], [SOUTH_FRONT, x1 - wide], [EAST_FRONT, front - wide], [WEST_FRONT, front - wide]] as const) {
    const count = 6;
    const each = high / count;
    parts.trim.push(wallFaces(frame, [[[from, 0.03, 0.02], [from + wide, 0.03, 0.02], [from + wide, high, 0.02], [from, high, 0.02]]], 0xc49a22));
    // 往牆角的方向斜上去：兩面的條紋在轉角接起來。
    const lean = from === x0 ? -1 : 1;
    parts.trim.push(
      wallFaces(
        frame,
        Array.from({ length: count }, (_, index) => {
          const low = 0.03 + index * each;
          const [a, b] = lean > 0 ? [0, 0.28] : [0.28, 0];
          return [[from, low + a, 0.04], [from + wide, low + b, 0.04], [from + wide, Math.min(high, low + b + 0.36), 0.04], [from, Math.min(high, low + a + 0.36), 0.04]] as const;
        }),
        0x1b1b1a,
      ),
    );
  }
}

/** 北面的招牌：黑底、暖黃的字、左邊一片離合器片只亮一半；上面兩盞鵝頸燈。 */
export const SIGN_LAMP_X = [15, 23] as const;
function signBoard(parts: AlleyParts, options: BuildingOptions): void {
  hang(parts, NORTH_FRONT, 19, (side) => {
    const [half, low, high] = [7.9, 6.5, 8.55];
    const face = 0.2;
    side.trim.push(
      only(block(-half, half, low, high, 0, face, 0x17181a), ...SIDES, 'up', 'down'),
      ...[[-half, half, low, low + 0.09], [-half, half, high - 0.09, high], [-half, -half + 0.09, low + 0.09, high - 0.09], [half - 0.09, half, low + 0.09, high - 0.09]].map(([a = 0, b = 0, c = 0, d = 0]) => only(block(a, b, c, d, face, face + 0.05, 0x8a6a35), ...SIDES, 'up', 'down')),
    );
    const warm = [1.55, 0.86, 0.3] as const;
    const middle = (low + high) / 2;
    side.inside.push(glowing(lettering(signText('parking_garage', 'HALF CLUTCH MOTORWORKS'), { x: 0.95, y: middle - 0.4, z: face + 0.03, height: 0.8, depth: 0, color: 0xffffff }, options.detail), warm));
    const disc = (piece: BufferGeometry, light: readonly [number, number, number], z: number): void => void side.inside.push(glowing(tinted(piece.translate(-half + 1.05, middle, z), 0xffffff), light));
    const steps = options.detail === 'low' ? 10 : 20;
    disc(new RingGeometry(0.42, 0.72, steps, 1, Math.PI / 2, Math.PI), warm, face + 0.03);
    disc(new RingGeometry(0.42, 0.72, steps, 1, -Math.PI / 2, Math.PI), [0.2, 0.12, 0.06], face + 0.03);
    disc(new CircleGeometry(0.2, steps), warm, face + 0.03);
    for (const x of SIGN_LAMP_X) {
      // 鎖在招牌後面的鐵板上：燈罩離店面不到 1 ft。
      gooseneck(side, 19 - x, high + 0.15, -0.28, true, options.detail);
    }
  });
}

// ── 地板 ─────────────────────────────────────────────────────────────────

/** 棋盤地板：2 ft 一塊，每一塊舊得不一樣，走道與門口磨得比較花。簡化版：淺色的是一整片，深色的疊在上面。 */
function checkerFloor(parts: AlleyParts, low: boolean, rng: Rng): void {
  const [light, dark] = [0xb8b2a4, 0x3b3d42];
  if (low) {
    parts.enamel.push(only(block(x0 + 1, x1 - 1, 0, 0.03, back + 1, front - 1, shade(light, 0.84)), 'up'));
  }
  for (let column = 0; column < 8; column += 1) {
    for (let row = 0; row < 28; row += 1) {
      const [x, z] = [x0 + 1 + column * 2, back + 1 + row * 2];
      const isLight = (column + row) % 2 === 0;
      if (!low || !isLight) {
        const worn = 0.8 + 0.18 * rng() - 0.12 * mottle(x / 4, z / 4);
        parts.enamel.push(only(block(x, x + 2, 0, low ? 0.05 : 0.03, z, z + 2, shade(isLight ? light : dark, worn)), 'up'));
      }
    }
  }
}

export function tuningShop(room: AlleyParts, roof: AlleyParts, options: BuildingOptions, girder: number): void {
  const rng = createRng(0x3210);
  const bays = [[-26.5, -9.85], [-8.15, 8.15], [9.85, 26.15]] as const;
  // 東、西兩面：柱子之間一段矮牆、上面四樘窗。東面中間那一段讓出店門。
  for (const frame of [EAST_FRONT, WEST_FRONT]) {
    bays.forEach(([from, to], bay) => {
      const doorway = frame === EAST_FRONT && bay === 1;
      const end = doorway ? DOOR.from : to;
      lowWall(room, frame, from, end, options);
      const [first, last] = [from - 0.3, doorway ? DOOR.from : to + 0.3];
      windows(room, frame, first, last, frame === EAST_FRONT ? ([{ 1: 24 }, { 0: 18 }, { 1: 30, 2: 12 }][bay] ?? {}) : ([{ 2: 20 }, {}, { 1: 26 }][bay] ?? {}), options, rng);
      hang(room, frame, (first + (doorway ? 8.45 : last)) / 2, (side) => {
        const half = ((doorway ? 8.45 : last) - first) / 2;
        side.trim.push(only(block(-half, half, top - HEAD, top, -0.78, -0.22, BLACK_IRON), ...SIDES, 'up', 'down'));
      });
    });
    // 最南邊的柱子到磚墩之間補滿。
    room.brick.push(brickFace(frame, [27, PIER_Z + 0.01], [0, sill], plinth, 'low'));
  }
  shopDoor(room, options, rng);
  // 北面：窗只到招牌底下，招牌後面是鐵板。
  lowWall(room, NORTH_FRONT, x0 + 1, x1 - 1, options);
  const count = 4;
  for (let index = 0; index < count; index += 1) {
    const [from, to] = [11.1 + (15.8 * index) / count, 11.1 + (15.8 * (index + 1)) / count];
    hang(room, NORTH_FRONT, (from + to) / 2, (side) => {
      const half = (to - from) / 2;
      const unit: AlleyParts = { ...side, trim: [], glass: [] };
      sash(unit, [-half, half], [sill, 6.45], 3, 2, options.detail, rng);
      side.trim.push(...unit.trim.map((piece) => piece.translate(0, 0, PLANE)));
      side.glass.push(...unit.glass.map((piece) => piece.translate(0, 0, PLANE)));
    });
  }
  room.trim.push(at({ x0: 11.1, x1: 26.9, back: back + 0.3, front: back + 0.62, base: 6.4, top }, 0x2f3436, ...SIDES, 'up', 'down'));
  for (const post of SHOP_POSTS) {
    wallPost(room, roof, post, girder, rng);
  }
  southWall(room, options, rng);
  cornerStripes(room);
  signBoard(room, options);
  tyreRack(room, options, rng);
  checkerFloor(room, options.detail === 'low', rng);
  marks(room, EAST_FRONT, [[21, 1.8, 4, 0.4, 0x8a8f94], [15, 0.7, 3.4, 0.4, 0x26221f], [1, 2, 3.6, 0.4, 0x8c1f1a], [-15, 1.7, 4.6, 0.5, 0x2c4a7c], [-20, 0.7, 3, 0.4, 0x26221f]], options, rng);
  if (options.detail === 'high') {
    hang(room, EAST_FRONT, 18, (side) => side.stains.push(stain(0, 7, sill - LEDGE, 10, 1.4, 0.004, 17)));
    hang(room, EAST_FRONT, -18, (side) => side.stains.push(stain(0, 7, sill - LEDGE, 8, 1.2, 0.004, 18)));
    hang(room, WEST_FRONT, 0, (side) => side.stains.push(stain(0, 7, sill - LEDGE, 9, 1.4, 0.004, 19)));
  }
}
