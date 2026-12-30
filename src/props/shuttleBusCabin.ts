// 接駁車裡面：地板、內襯、天花板的燈條、一排一排的高背椅、扶手與拉環、行李架與行李箱、門口的階梯與往裡折的門，前面是駕駛座。
// 不受場景的光影響，明暗由車廂裡的燈一盞一盞算出來，烘在頂點顏色裡。單位與座標見 shuttleBusKit.ts。
import { Vector3, type BufferGeometry } from 'three';
import { steps } from '../vehicle/carFittings';
import { blockOf, tube } from '../vehicle/carSurferKit';
import { tinge } from './backyardHouses';
import { lit, type Lamp } from './cinemaLobby';
import { glowing, plain, type Rgb } from './interiorKit';
import { level, sheet, side } from './nightSouthKit';
import { block, box, only, polygons, shade } from './partShapes';
import { DOOR_TOP, slotAt, WINDOW_Y } from './shuttleBusBody';
import { BODY, coated } from './shuttleBusKit';
import { pipe } from './tubes';
import type { BuildingOptions, Parts } from './storefrontKit';

const WALL_X = 3.68;
const CEILING = 8.92;
/** 最後一排椅子後面的隔板；再過去是行李廂。 */
const BACK = 8.72;
const FLOOR = BODY.floor;
/** 駕駛座的地板低一點。 */
const DRIVER_FLOOR = 2.3;
/** 階梯那一格的裡側。 */
const STEPWELL = 2;
/** 兩級階梯的立面：在哪裡、上緣多高。 */
const RISERS = [{ x: 2.95, top: 2.03 }, { x: STEPWELL, top: 2.75 }] as const;

const LINING = 0x9c9a92;
const RAIL = 0xd2b04a;
const DARK = 0x232527;

const LAMPS: readonly Lamp[] = [
  ...[-3.6, -0.8, 2, 4.8, 7.6].flatMap((z) => [-1.95, 1.95].map((x): Lamp => ({ at: [x, 8.6, z], light: [0.78, 0.63, 0.42], reach: 3.6 }))),
  // 門口階梯的燈。
  { at: [3.3, 3.4, slotAt(0)[0] + 1.2], light: [1.5, 1.42, 1.25], reach: 2.2 },
  // 儀表板的一點光。
  { at: [-1.6, 4.6, -8.1], light: [0.1, 0.12, 0.16], reach: 1.4 },
];

interface Cabin {
  /** 由燈照亮的。 */
  readonly solid: BufferGeometry[];
  readonly low: boolean;
}

/** 橫過車廂的一片，朝車頭。 */
const wallAcross = (x0: number, x1: number, y0: number, y1: number, z: number, color: number, columns: number, rows: number): BufferGeometry =>
  sheet(-x1, -x0, y0, y1, 0, color, columns, rows).rotateY(Math.PI).translate(0, 0, z);

/** 內襯：窗戶上下與兩扇窗之間；地板、天花板、後面的隔板。 */
function lining({ solid, low }: Cabin): void {
  const slices = low ? 3 : 7;
  const [doorFrom, doorTo] = slotAt(0);
  // 車廂前面的兩角是圓的：窗戶以下的內襯從直的那一段開始，才不會從轉角戳出去。
  solid.push(
    level(-WALL_X, STEPWELL, BODY.from, BACK, FLOOR, 0x4c4e50, low ? 2 : 4, slices),
    wallAcross(-3.05, STEPWELL, DRIVER_FLOOR, FLOOR, BODY.from, 0x4c4e50, 1, 1),
    level(STEPWELL, WALL_X, doorTo, BACK, FLOOR, 0x4c4e50, 1, slices),
    level(-WALL_X, WALL_X, BODY.front, BACK, CEILING, 0xb9b6ab, low ? 2 : 6, slices, false),
    ...[-WALL_X, WALL_X].map((x) => side(x, x > 0 ? doorTo : BODY.from, BACK, FLOOR, WINDOW_Y[0], 0x77787a, slices, 1, x > 0 ? -1 : 1)),
    ...[-WALL_X, WALL_X].map((x) => side(x, BODY.front, BACK, WINDOW_Y[1], CEILING, LINING, slices, 1, x > 0 ? -1 : 1)),
    // 後面的隔板，中間一扇看進行李廂的窗。
    wallAcross(-WALL_X, WALL_X, FLOOR, CEILING, BACK, 0x86857f, low ? 2 : 6, low ? 2 : 4),
    wallAcross(-1.5, 1.5, 5.5, 7.7, BACK - 0.04, 0x1a1c1f, 1, 1),
    wallAcross(-1.36, 1.36, 5.64, 7.56, BACK - 0.06, 0x07080a, 1, 1),
  );
  // 兩扇窗之間的柱子。
  for (const index of [0, 1, 2, 3, 4]) {
    const [, end] = slotAt(index);
    const next = index === 4 ? BACK : slotAt(index + 1)[0];
    solid.push(...[-WALL_X, WALL_X].map((x) => side(x, end, next, WINDOW_Y[0], WINDOW_Y[1], LINING, 1, low ? 1 : 2, x > 0 ? -1 : 1)));
  }
  solid.push(side(-WALL_X, BODY.from, doorFrom, WINDOW_Y[0], WINDOW_Y[1], LINING, 1, 1, 1));
}

/** 椅面、椅面中間那一片、側面與背面的顏色。 */
type Cloth = readonly [vinyl: number, insert: number, back: number];
const PASSENGER: Cloth = [0x27436f, 0x4470a6, 0x23272e];
const DRIVER: Cloth = [0x2b2d30, 0x494d52, 0x1f2124];

/** 一張高背椅：椅墊、往後靠的椅背（上面兩角削掉）、正面中間縫一片布、靠走道的把手。z 是椅墊的前緣。 */
function seat({ solid, low }: Cabin, x: number, z: number, aisle: number, [vinyl, insert, back]: Cloth): void {
  const half = 0.67;
  const thick = 0.32;
  const at = (dx: number, y: number, deep: number): Vector3 => new Vector3(x + dx, y, z + 1.3 + 0.2 * (y - 4.1) + deep);
  const outline = low
    ? ([[-half, 4.1], [half, 4.1], [half, 6.2], [-half, 6.2]] as const)
    : ([[-half, 4.1], [half, 4.1], [half + 0.02, 5.75], [half - 0.22, 6.32], [0.22 - half, 6.32], [-half - 0.02, 5.75]] as const);
  const faces = [
    outline.map(([dx, y]) => at(dx, y, 0)),
    outline.map(([dx, y]) => at(dx, y, thick)),
    ...outline.map(([dx, y], index) => {
      const [nextX, nextY] = outline[(index + 1) % outline.length] ?? [dx, y];
      return [at(dx, y, 0), at(nextX, nextY, 0), at(nextX, nextY, thick), at(dx, y, thick)];
    }),
  ];
  solid.push(
    polygons(faces, [vinyl, back, ...outline.map(() => back)], at(0, 5.2, thick / 2)),
    only(block(x - half, x + half, 3.86, 4.24, z, z + 1.36, vinyl), 'up', 'back', 'left', 'right'),
  );
  if (low) {
    return;
  }
  const cloth = [[-0.45, 4.3], [-0.45, 5.62], [-0.3, 6.02], [0.3, 6.02], [0.45, 5.62], [0.45, 4.3]] as const;
  const handle = [[0.3, 6.28], [0.38, 6.52], [0.66, 6.3], [0.7, 5.8]] as const;
  solid.push(
    polygons([cloth.map(([dx, y]) => at(dx, y, -0.02))], insert),
    only(block(x - 0.45, x + 0.45, 4.24, 4.26, z + 0.1, z + 1.24, insert), 'up'),
    pipe(handle.map(([dx, y]) => at(aisle * dx, y, 0.16).toArray()), 0.035, RAIL, 4, 'open'),
  );
}

/** 每排左右各兩張，中間是走道；椅腳是兩張共用的一片。 */
function seats(cabin: Cabin): void {
  for (const row of [0, 1, 2, 3]) {
    const z = -1.75 + row * 2.6;
    for (const sideOf of [-1, 1]) {
      for (const x of [1.5, 2.92]) {
        seat(cabin, sideOf * x, z, -sideOf, PASSENGER);
      }
      cabin.solid.push(only(block(sideOf * 2.2 - 0.9, sideOf * 2.2 + 0.9, FLOOR, 3.86, z + 0.35, z + 0.95, DARK), 'left', 'right', 'back'));
    }
  }
}

/** 天花板下的兩條扶手與拉環、從地板到天花板的立柱。 */
function rails({ solid, low }: Cabin): void {
  const sides = low ? 3 : 5;
  const [doorFrom, doorTo] = slotAt(0);
  for (const x of [-1.05, 1.05]) {
    solid.push(pipe([[x, 8.1, -4.5], [x, 8.1, 8.3]], 0.055, RAIL, sides, 'open'));
    if (!low) {
      for (const z of [-4.4, -0.2, 4, 8.2]) {
        solid.push(only(block(x - 0.04, x + 0.04, 8.1, CEILING, z - 0.04, z + 0.04, RAIL), 'left', 'right', 'front', 'back'));
      }
      for (const z of [-3, -1.6, 1.2, 2.6, 5.4, 6.8]) {
        solid.push(
          only(block(x - 0.015, x + 0.015, 7.6, 8.1, z - 0.06, z + 0.06, DARK), 'left', 'right', 'front', 'back'),
          // 三角環在 z = 0 的平面上做好再轉：管子的截面才不會在轉角扭過去。
          pipe([[0, 7.62, 0], [-0.2, 7.28, 0], [0.2, 7.28, 0]], 0.035, 0xc9c5b6, 3, 'joined').rotateY(Math.PI / 2).translate(x, 0, z),
        );
      }
    }
  }
  // 門口兩旁與行李架的兩角。
  const poles = [STEPWELL - 0.08, -1.3].flatMap((x) => [doorTo + 0.05, doorFrom - 0.05].map((z) => [x, z] as const));
  solid.push(...poles.map(([x, z]) => pipe([[x, FLOOR, z], [x, CEILING, z]], 0.06, RAIL, sides, 'open')));
}

/** 駕駛座後面的行李架：兩層，上面那一層剛好在窗戶裡。 */
function luggage(cabin: Cabin, detail: BuildingOptions['detail']): void {
  const { solid, low } = cabin;
  const [from, to] = [slotAt(0)[0] + 0.05, slotAt(0)[1] - 0.05];
  for (const y of [3.05, 5.02]) {
    solid.push(only(block(-WALL_X + 0.05, -1.35, y, y + 0.08, from, to, 0x8e9294), 'up', 'right', 'front', 'back'));
    solid.push(...[0.55, 1.1].slice(0, low ? 1 : 2).map((up) => pipe([[-1.35, y + up, from], [-1.35, y + up, to]], 0.04, 0xc6c9c9, low ? 3 : 5, 'open')));
  }
  const cases: readonly (readonly [z: number, y: number, wide: number, tall: number, color: number])[] = [
    [-4.2, 5.1, 0.78, 2.05, 0xa8282a],
    [-3.38, 5.1, 0.72, 1.72, 0x2a2e36],
    [-2.68, 5.1, 0.6, 2.2, 0x2c8a86],
    [-4.05, 3.13, 1, 1.7, 0x3c4a63],
    [-2.95, 3.13, 0.95, 1.6, 0xb08a4a],
  ];
  for (const [z, y, wide, tall, color] of cases) {
    const body = blockOf(detail, [1.95, tall - 0.14, wide], [-2.55, y + 0.14 + (tall - 0.14) / 2, z], 0.1);
    solid.push(coated(body, color));
    if (!low) {
      // 硬殼上的溝、輪子、拉桿。
      for (const groove of [-0.26, -0.09, 0.09, 0.26]) {
        solid.push(box(1.97, tall - 0.5, 0.03, -2.55, y + 0.32, z + groove * wide, shade(color, 0.62)));
      }
      solid.push(
        box(0.14, 0.14, wide * 0.8, -3.2, y, z, 0x18191a),
        box(0.14, 0.14, wide * 0.8, -1.9, y, z, 0x18191a),
        tubeHandle([-2.55, y + tall, z]),
      );
    }
  }
}

const tubeHandle = ([x, y, z]: readonly [number, number, number]): BufferGeometry =>
  coated(tube([[x - 0.3, y - 0.03, z], [x - 0.24, y + 0.1, z], [x + 0.24, y + 0.1, z], [x + 0.3, y - 0.03, z]], 0.035, 4, 'open'), 0x1d1e20);

/** 門口：兩級階梯、黃色的邊、兩側往裡折的門。 */
function doorway(cabin: Cabin, parts: Parts): void {
  const { solid, low } = cabin;
  const [from, to] = slotAt(0);
  const outside = BODY.half - 0.1;
  const treads = [[outside, 2.95, 1.3], [2.95, STEPWELL, 2.02]] as const;
  for (const [near, far, y] of treads) {
    solid.push(
      level(far, near, from, to, y, 0x3d3f41, 1, low ? 1 : 3),
      side(far, from, to, y, y + 0.73, 0x55585a, low ? 1 : 3, 1, 1),
      only(block(far - 0.02 + (near - far) - 0.12, near, y + 0.01, y + 0.03, from, to, 0xe0b52c), 'up', 'right'),
    );
  }
  solid.push(only(block(STEPWELL - 0.12, STEPWELL, FLOOR + 0.01, FLOOR + 0.03, from, to, 0xe0b52c), 'up', 'right'));
  // 階梯兩旁的側牆。
  for (const [z, facing] of [[from, 1], [to, -1]] as const) {
    const wall = [[outside, 1.25], [STEPWELL, 1.25], [STEPWELL, DOOR_TOP], [outside, DOOR_TOP]].map(([x = 0, y = 0]) => new Vector3(x, y, z));
    solid.push(polygons([facing > 0 ? [...wall].reverse() : wall], 0x6a6c6c));
  }
  // 兩扇門貼著側牆折進來：黑框、玻璃、黃色的扶手。
  for (const [z, turn] of [[from + 0.12, 1], [to - 0.12, -1]] as const) {
    const [x0, x1, y0, y1] = [2.55, outside - 0.04, 1.42, 7.8];
    const thin = (a: number, b: number, c: number, d: number): BufferGeometry => box(b - a, d - c, 0.09, (a + b) / 2, c, z, 0x1b1d1f);
    solid.push(thin(x0, x0 + 0.13, y0, y1), thin(x1 - 0.13, x1, y0, y1), thin(x0, x1, y0, y0 + 0.5), thin(x0, x1, y1 - 0.16, y1));
    if (!low) {
      const grip = z + turn * 0.14;
      solid.push(thin(x0, x1, 4.2, 4.32), pipe([[x1 - 0.3, 3, grip], [x0 + 0.3, 4.9, grip], [x0 + 0.3, 6.2, grip]], 0.05, RAIL, 5, 'open'));
    }
    const glass = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x = 0, y = 0]) => new Vector3(x, y, z + turn * 0.03));
    parts.glass.push(polygons([turn > 0 ? glass : [...glass].reverse()], 0xffffff));
  }
}

/** 駕駛座：儀表板、方向盤、椅子、中間的引擎蓋，車頂的內襯與遮陽板。 */
function driver(cabin: Cabin): void {
  const { solid, low } = cabin;
  solid.push(
    block(-2.75, 2.75, 3.3, 4.52, -9.35, -8.35, 0x2b2c2e),
    block(-2.4, -0.9, 4.5, 4.72, -9, -8.4, 0x1d1e20),
    block(-0.75, 0.95, 2.3, 3.75, -8.4, -6.5, 0x37393b),
    level(-3.05, 3.05, -8.6, BODY.from, DRIVER_FLOOR, 0x1c1d1f, 1, 1),
    level(-2.7, 2.7, -7.4, BODY.front, 7.24, 0x6f6d66, 2, 1, false),
    ...[-1, 1].map((x) => side(x * 3.02, -8.9, BODY.front, DRIVER_FLOOR, 4.6, 0x3a3b3c, 1, 1, x > 0 ? -1 : 1)),
  );
  seat(cabin, -1.65, -7.35, 1, DRIVER);
  seat(cabin, 1.9, -7.2, -1, DRIVER);
  const [x, y, z] = [-1.65, 4.72, -7.95];
  const ring = steps(0, Math.PI * 2, low ? 8 : 18).slice(1).map((angle) => [0.62 * Math.cos(angle), 0.62 * Math.sin(angle), 0] as const);
  solid.push(
    pipe(ring, 0.05, 0x17181a, low ? 3 : 5, 'joined').rotateX(0.95).translate(x, y, z),
    pipe([[x, y, z], [x, 4.2, -8.5]], 0.09, 0x17181a, 4, 'open'),
    pipe([[x - 0.6, y, z], [x + 0.6, y, z]], 0.05, 0x17181a, 3, 'open'),
  );
}

/** 自己發光的：天花板的兩條燈、每一級階梯邊緣底下的燈條、儀表與無線電的螢幕。 */
function cabinLights(low: boolean): readonly (readonly [BufferGeometry, Rgb])[] {
  const strip = (x: number, z0: number, z1: number): BufferGeometry =>
    only(block(x - 0.16, x + 0.16, CEILING - 0.1, CEILING - 0.02, z0, z1, 0), 'down', 'left', 'right', 'back');
  const strips = low ? [[-4.6, 8.3]] : [[-4.6, -1.7], [-1.3, 1.9], [2.3, 5.1], [5.5, 8.3]];
  const [from, to] = slotAt(0);
  return [
    ...[-1.95, 1.95].flatMap((x) => strips.map(([z0 = 0, z1 = 0]) => [strip(x, z0, z1), [1.9, 1.62, 1.16]] as const)),
    ...RISERS.map(({ x, top }) => [only(block(x, x + 0.03, top - 0.13, top - 0.06, from + 0.1, to - 0.1, 0), 'right', 'down'), [1.9, 1.88, 1.7]] as const),
    [only(block(-2.25, -1.05, 4.5, 4.66, -8.41, -8.39, 0), 'front'), [0.18, 0.34, 0.5]],
    [only(block(-0.35, 0.55, 4.05, 4.4, -8.36, -8.34, 0), 'front'), [0.5, 0.34, 0.14]],
  ];
}

/**
 * 從裡面看的窗：貼了隔熱紙，夜裡像一面暗的鏡子——上面映著天花板的燈條，越往下越黑。
 * 從外面看進來，對面那一排才不會是空的。
 */
function darkWindows(low: boolean, power: number): BufferGeometry[] {
  return [-1, 1].flatMap((sign) =>
    [0, 1, 2, 3, 4].slice(sign > 0 ? 1 : 0).flatMap((index) => {
      const [z0, z1] = slotAt(index);
      const x = sign * (WALL_X + 0.02);
      const facing = sign > 0 ? -1 : 1;
      const pane = tinge(glowing(side(x, z0, z1, ...WINDOW_Y, 0, 1, 1, facing), [power, power, power]), (_x, y) =>
        y > 6 ? [0.1, 0.085, 0.066] : [0.016, 0.02, 0.028],
      );
      const streak = glowing(side(x - sign * 0.02, z0, z1, 7.4, 7.47, 0, 1, 1, facing), [0.42 * power, 0.35 * power, 0.24 * power]);
      return low ? [pane] : [pane, streak];
    }),
  );
}

export function shuttleCabin(parts: Parts, { detail, lampsLit }: BuildingOptions): void {
  const low = detail === 'low';
  const cabin: Cabin = { solid: [], low };
  lining(cabin);
  seats(cabin);
  rails(cabin);
  luggage(cabin, detail);
  doorway(cabin, parts);
  driver(cabin);
  const power = lampsLit ? 1 : 0.3;
  parts.inside.push(
    ...lit(cabin.solid.map(plain), power, LAMPS),
    ...darkWindows(low, power),
    ...cabinLights(low).map(([piece, [red, green, blue]]) => glowing(piece, [red * power, green * power, blue * power])),
  );
}
