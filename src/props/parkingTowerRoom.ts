// 5-6 停車塔的門廳：玩家開進來停車的房間。白牆、鋼柱、黃色的護欄、升降機的導軌與鏈條、盡頭的鏡子與字幕燈、牆上的燈管。單位是公尺。
// 車碰得到的牆在 x = ±ROOM.half、z = ROOM.back：這裡的東西都在那一圈後面（燈在 1.83 公尺以上，可以凸出來）。
import { Vector3, type BufferGeometry } from 'three';
import { createRng } from '../core/rng';
import { SIDES, hazard } from './cityGarageKit';
import { glowing } from './interiorKit';
import { flat } from './japanSigns';
import { placed, type Build } from './neonKit';
import { bar, block, cylinder, only, polygons, rod, shade, type BoxFace, type Point } from './partShapes';
import { DOOR, LINTEL, LINTEL_HALF, MIRROR, PAINT, ROOM, TEXT_SIGN, framing } from './parkingTowerKit';
import { cabinetName, checks, emergencyExit, engineOff, handBrake, highVoltage, howTo, nobodyInside, stopButton } from './parkingTowerSigns';
import { panel, tube, wall } from './storefrontKit';
import { pipe } from './tubes';

/** 牆板的位置（柱子與導軌在它前面）；牆板的高度，上面是一圈橫梁。 */
const [WALL_X, BACK, WALL_TOP] = [3.2, ROOM.back - 0.06, 3.3];
const COLUMNS = [-3.2, -0.95, 1.25, 3.42] as const;
/** 兩側牆上的燈管：中心在 z 的哪裡、多長、多高、離中線多遠。 */
export const TUBES = { z: [-2.05, 2.3], long: 1.4, y: 2.7, x: 2.95 } as const;

type Box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: number, ...faces: BoxFace[]) => BufferGeometry;

/** 左右對稱的東西：x 給離中線多遠，'left' 是朝房間的那一面、'right' 是朝牆的那一面。 */
const mirrored = (side: 1 | -1): Box => (x0, x1, y0, y1, z0, z1, color, ...faces) =>
  side > 0
    ? only(block(x0, x1, y0, y1, z0, z1, color), ...faces)
    : only(block(-x1, -x0, y0, y1, z0, z1, color), ...faces.map((face) => (face === 'left' ? 'right' : face === 'right' ? 'left' : face)));

/** 一側的牆：一片一片的烤漆鋼板、牆腳、柱子、黃色的護欄。 */
function sideWall({ parts }: Build, side: 1 | -1): void {
  const box = mirrored(side);
  const rng = createRng(side > 0 ? 311 : 322);
  const joints = [BACK, -2.45, -1.55, -0.65, 0.25, 1.15, 2.05, 2.95, ROOM.front];
  parts.trim.push(
    box(WALL_X, WALL_X + 0.01, 0, WALL_TOP, BACK, ROOM.front, 0x6f7677, 'left'),
    ...joints.slice(1).map((z1, index) => {
      const z0 = joints[index] ?? z1;
      return box(WALL_X - 0.008, WALL_X, 0.16, WALL_TOP, z0 + 0.005, z1 - 0.005, shade(PAINT.wall, 0.965 + 0.05 * rng()), 'left', 'front', 'back');
    }),
    ...COLUMNS.flatMap((z) => [
      // H 型鋼：朝房間的翼板與中間的腹板；腳上的底板。
      box(3.053, 3.066, 0, WALL_TOP, z - 0.1, z + 0.1, PAINT.steel, 'left', 'front', 'back'),
      box(3.066, WALL_X, 0, WALL_TOP, z - 0.008, z + 0.008, shade(PAINT.steel, 0.8), 'front', 'back'),
      box(3.053, WALL_X, 0, 0.03, z - 0.14, z + 0.14, shade(PAINT.steel, 0.75), 'left', 'up', 'front', 'back'),
    ]),
    // 護欄：兩道扁方管，柱子之間一段一段。
    ...COLUMNS.slice(1).flatMap((z1, index) => {
      const z0 = COLUMNS[index] ?? z1;
      return [0.42, 0.87].map((y) => box(3.052, 3.092, y, y + 0.07, z0 + 0.1, z1 - 0.1, PAINT.yellow, 'left', 'up', 'down'));
    }),
  );
  parts.trim.push(box(3.09, WALL_X, 0, 0.16, BACK, ROOM.front, 0x7f8482, 'left', 'up'));
}

/** 中間那一格的升降機：兩支導軌、斜撐、鏈條、鋼索、下面的鏈輪護罩。 */
function liftGear({ parts, low }: Build, side: 1 | -1): void {
  const box = mirrored(side);
  const [z0, z1, top] = [-0.62, 0.92, WALL_TOP];
  const steel = 0x5d6a72;
  parts.metal.push(
    ...[z0, z1].flatMap((z) => [
      box(3.1, 3.19, 0, top, z - 0.05, z + 0.05, steel, 'left', 'front', 'back'),
      // 導軌磨亮的那一條。
      box(3.094, 3.1, 0, top, z - 0.012, z + 0.012, 0xb4bbbd, 'left', 'front', 'back'),
    ]),
  );
  // 鏈輪的護罩：上面兩個角是斜的，鏈條與鋼索從頂上的縫進去。
  const cover = [[0, 0.1], [0, 0.3], [0.07, 0.38], [0.36, 0.38], [0.43, 0.3], [0.43, 0.1]] as const;
  const plate = cover.map(([z, y]) => new Vector3(side * 3.098, y, z));
  parts.trim.push(
    polygons([side > 0 ? plate : [...plate].reverse()], PAINT.yellow),
    ...cover.slice(1).map(([z, y], index) => {
      const [fromZ, fromY] = cover[index] ?? [z, y];
      const edge = [[3.098, fromY, fromZ], [3.19, fromY, fromZ], [3.19, y, z], [3.098, y, z]].map(([x = 0, at = 0, depth = 0]) => new Vector3(side * x, at, depth));
      return polygons([edge], y === fromY ? 0x24282a : shade(PAINT.yellow, 0.85), new Vector3(side * 3.14, 0.2, 0.21));
    }),
  );
  const bays = 5;
  for (let bay = 0; bay < bays; bay += 1) {
    const [y0, y1] = [0.08 + ((top - 0.1) * bay) / bays, 0.08 + ((top - 0.1) * (bay + 1)) / bays];
    const [from, to] = bay % 2 === 0 ? [z0, z1] : [z1, z0];
    parts.metal.push(bar([side * 3.165, y0, from], [side * 3.165, y1, to], 0.035, shade(steel, 1.12)));
    parts.metal.push(box(3.15, 3.18, y1 - 0.02, y1 + 0.02, z0, z1, shade(steel, 1.12), 'left', 'up', 'down'));
  }
  // 鏈條：一節深一節淺；四條鋼索。
  const links = low ? 12 : 46;
  const tall = (top - 0.38) / links;
  parts.trim.push(
    ...Array.from({ length: links }, (_, link) => {
      const half = link % 2 === 0 ? 0.024 : 0.015;
      return box(3.115, 3.13, 0.38 + link * tall, 0.38 + (link + 1) * tall, 0.13 - half, 0.13 + half, link % 2 === 0 ? 0x3a3f41 : 0x232729, 'left');
    }),
    ...(low ? [0.33] : [0.27, 0.31, 0.35, 0.39]).map((z) => box(3.12, 3.13, 0.38, top, z - 0.005, z + 0.005, 0x6b7173, 'left', 'front', 'back')),
  );
}

/** 牆上的燈：白色的燈座、一支亮的燈管、兩頭的燈腳；線管沿著牆走。 */
function wallLamps({ parts, low }: Build, side: 1 | -1): void {
  const box = mirrored(side);
  const { long, y, x } = TUBES;
  const sides = low ? 5 : 10;
  for (const z of TUBES.z) {
    const ends = [z - long / 2 - 0.02, z + long / 2 + 0.02];
    parts.trim.push(
      box(x + 0.035, 3.053, y - 0.05, y + 0.05, z - long / 2 - 0.05, z + long / 2 + 0.05, 0xd9dcda, 'left', 'up', 'down', 'front', 'back'),
      ...ends.map((end) => box(x - 0.02, x + 0.035, y - 0.022, y + 0.022, end - 0.02, end + 0.02, 0xd9dcda, 'left', 'up', 'down', 'front', 'back')),
      ...[-0.55, 0.55].map((dz) => box(3.05, WALL_X, y - 0.02, y + 0.02, z + dz - 0.02, z + dz + 0.02, 0x8b9294, 'up', 'down', 'front', 'back')),
    );
    parts.inside.push(glowing(tube(0.016, 0.016, long, 0, -long / 2, 0, 0xffffff, sides).rotateX(Math.PI / 2).translate(side * x, y, z), [2.4, 2.5, 2.52]));
  }
  if (!low) {
    parts.trim.push(
      box(3.17, 3.19, 3.02, 3.04, BACK, ROOM.front, 0x9ba3a5, 'left', 'up', 'down'),
      ...TUBES.z.map((z) => box(3.13, WALL_X, 2.96, 3.1, z - 0.07, z + 0.07, 0xb3b8b7, 'left', 'up', 'down', 'front', 'back')),
      ...TUBES.z.map((z) => box(3.16, 3.18, y, 2.96, z - 0.01, z + 0.01, 0x9ba3a5, 'left', 'front', 'back')),
    );
  }
}

/** 側牆的標示；感應器（柱子上的小黑盒，成對照著車的前後）。 */
function sideThings({ parts, faces }: Build, side: 1 | -1): void {
  const box = mirrored(side);
  const size = [1.05, 0.26] as const;
  const facing = side > 0 ? 270 : 90;
  for (const [z, paint] of [[2.33, side > 0 ? engineOff : handBrake], [-2.08, nobodyInside]] as const) {
    parts.trim.push(box(WALL_X - 0.02, WALL_X, 1.42, 1.72, z - 0.54, z + 0.54, 0x8b9294, ...SIDES));
    faces.push({ size, shape: flat(size, [side * (WALL_X - 0.0235), 1.57, z], facing), paint, px: 70 });
  }
  parts.trim.push(
    ...COLUMNS.flatMap((z) => [0.62, 1.32].map((y) => box(3.05, 3.053, y, y + 0.09, z - 0.03, z + 0.03, 0x1d2122, 'left'))),
    ...[-0.95, 1.25].map((z) => box(3.0, 3.053, 2.2, 2.29, z - 0.045, z + 0.045, 0xd4d7d5, 'left', 'up', 'down', 'front', 'back')),
    ...[-0.95, 1.25].map((z) => box(2.996, 3, 2.22, 2.27, z - 0.025, z + 0.025, 0x1d2122, 'left')),
  );
}

/** 牆上兩個角落的攝影機：連同門那面牆一共四台，畫面在外面的操作盤上。 */
const cornerCameras = (z: number): BufferGeometry[] =>
  [-2.72, 2.72].flatMap((x) => [
    only(block(x - 0.05, x + 0.05, 2.6, 2.7, z, z + 0.2, 0xd4d7d5), ...SIDES),
    panel(x - 0.03, x + 0.03, 2.625, 2.675, z + 0.206, 0x14181a),
  ]);

/** 盡頭的牆：牆板、鏡子（上緣往前傾）、字幕燈的箱子、說明板、制御盤、黃黑的防撞條。 */
function backWall({ parts, faces, low }: Build): void {
  const [frame, front] = [0x262b2e, ROOM.back];
  parts.trim.push(
    wall([-WALL_X, WALL_X, 0, WALL_TOP], BACK, PAINT.wall, [[-0.63, 0.63, 0.5, TEXT_SIGN.bottom - 0.02]], 0.17),
    ...[-2.1, -1.02, 1.02, 2.1].map((x) => panel(x - 0.004, x + 0.004, 0, WALL_TOP, BACK + 0.003, 0x7d8585)),
    ...framing([-0.665, 0.665, 0.465, TEXT_SIGN.bottom + 0.015], 0.045, BACK, front - 0.012, frame),
    // 洞的兩側與底：黑的，鏡子斜斜地嵌在裡面。
    ...[-1, 1].map((side) => only(block(side > 0 ? 0.62 : -0.63, side > 0 ? 0.63 : -0.62, 0.5, TEXT_SIGN.bottom - 0.02, -3.53, BACK, frame), side > 0 ? 'left' : 'right')),
    only(block(-0.63, 0.63, 0.5, 0.505, -3.53, BACK, frame), 'up'),
    // 支架的兩支方管、字幕燈的箱子：四周凸起來的框裡面是字幕。
    ...[-0.8, 0.8].map((x) => only(block(x - 0.03, x + 0.03, 0, TEXT_SIGN.bottom, BACK, front - 0.015, PAINT.steel), 'front', 'left', 'right')),
    only(block(-0.9, 0.9, TEXT_SIGN.bottom, TEXT_SIGN.top, BACK, front - 0.018, 0x101314), ...SIDES),
    ...framing([-0.9, 0.9, TEXT_SIGN.bottom, TEXT_SIGN.top], 0.072, front - 0.018, front, frame),
    hazard([-2.95, 2.95, 0.3, 0.41], front - 0.004, 0.22),
    only(block(-2.95, 2.95, 0.3, 0.41, BACK, front - 0.005, 0x1b1d1e), 'up', 'down', 'left', 'right'),
  );
  const { half, foot, top } = MIRROR;
  const glass = [new Vector3(-half, foot.y, foot.z), new Vector3(half, foot.y, foot.z), new Vector3(half, top.y, top.z), new Vector3(-half, top.y, top.z)];
  parts.steel.push(polygons([glass], 0xe3e8e8));
  // 說明板。
  for (const [x, paint] of [[-1.56, howTo], [1.56, checks]] as const) {
    const size = [0.98, 0.98] as const;
    parts.trim.push(only(block(x - 0.505, x + 0.505, 1.075, 2.085, BACK, BACK + 0.02, 0x7f8a8f), ...SIDES));
    faces.push({ size, shape: flat(size, [x, 1.58, BACK + 0.0235]), paint, px: 80 });
  }
  controlCabinet(parts, faces, low);
  firePipe({ parts, low });
  // 喇叭與角落的攝影機。
  parts.trim.push(
    only(block(1.12, 1.36, 2.22, 2.4, BACK, BACK + 0.05, 0xb9bebd), ...SIDES),
    ...[2.25, 2.285, 2.32, 2.355].map((y) => panel(1.15, 1.33, y, y + 0.012, BACK + 0.053, 0x353b3d)),
    ...cornerCameras(BACK),
  );
}

/** 消火設備的紅管子：沿著盡頭的牆頂走，三個噴嘴；左邊繞過柱子，貼著側牆下到地裡。 */
function firePipe({ parts, low }: Pick<Build, 'parts' | 'low'>): void {
  const [y, z, sides] = [3.08, BACK + 0.09, low ? 6 : 12];
  const across: Point[] = [[2.9, y, z], [-2.94, y, z], [-3, y, z + 0.06], [-3, y, -3.02]];
  const down: Point[] = [[-3.03, y, -2.96], [-3.09, y - 0.01, -2.93], [-3.12, y - 0.07, -2.93], [-3.12, 0.16, -2.93]];
  parts.trim.push(
    pipe([...across, ...down], 0.03, PAINT.red, sides, low ? 'open' : 'capped'),
    ...[-1.95, 0, 1.95].flatMap((x) => [
      rod([x, y, z], [x, y - 0.09, z + 0.06], 0.014, 0.014, PAINT.red, sides),
      rod([x, y - 0.09, z + 0.06], [x, y - 0.17, z + 0.115], 0.016, 0.042, 0x9aa1a0, sides),
    ]),
    ...(low ? [] : [-2.4, -0.95, 0.95, 2.4].map((x) => only(block(x - 0.014, x + 0.014, y - 0.05, y + 0.05, BACK, z + 0.034, 0x8b9294), ...SIDES))),
  );
}

/** 制御盤（右）與非常停止（左）：貼著牆的淺箱子。 */
function controlCabinet(parts: Build['parts'], faces: Build['faces'], low: boolean): void {
  const [z, x0, x1] = [BACK + 0.045, 2.3, 2.92];
  parts.trim.push(
    only(block(x0, x1, 0.5, 1.95, BACK, z, 0xb4bab8), ...SIDES),
    panel(x0 + 0.02, x1 - 0.02, 1.215, 1.222, z + 0.002, 0x596163),
    ...[0.86, 1.56].map((y) => panel(x0 + 0.045, x0 + 0.075, y, y + 0.1, z + 0.002, 0x2a2f31)),
    only(block(-2.86, -2.44, 1.12, 1.62, BACK, z, PAINT.yellow), ...SIDES),
  );
  parts.enamel.push(cylinder(0.055, 0.055, 0.04, 0, 0, 0, 0xc2221a, low ? 8 : 18).rotateX(Math.PI / 2).translate(-2.65, 1.29, z));
  // 燈號：運轉、電源亮著，異常沒亮。
  const lights = [[2.46, [0.2, 1.9, 0.7]], [2.54, [1.7, 1.6, 1.3]], [2.62, [0.5, 0.05, 0.03]]] as const;
  parts.inside.push(...lights.map(([x, light]) => glowing(panel(x, x + 0.03, 1.8, 1.83, z + 0.003, 0xffffff), light)));
  faces.push(
    { size: [0.3, 0.09], shape: flat([0.3, 0.09], [2.72, 1.815, z + 0.0035]), paint: cabinetName, px: 80 },
    { size: [0.4, 0.1], shape: flat([0.4, 0.1], [2.62, 1.05, z + 0.0035]), paint: highVoltage, px: 80 },
    { size: [0.36, 0.11], shape: flat([0.36, 0.11], [-2.65, 1.53, z + 0.0035]), paint: stopButton, px: 80 },
  );
}

/** 門那一面的裡面：牆板、門洞的黃黑框、非常口的門與綠燈。 */
function doorWall(build: Build): void {
  placed(build, 0, [0, 0, ROOM.front], ({ parts, faces }) => {
    const { half, top } = DOOR;
    parts.trim.push(
      wall([-WALL_X, WALL_X, 0, WALL_TOP], 0, PAINT.wall, [[-half, half, 0, top], [-LINTEL_HALF, LINTEL_HALF, top, LINTEL]], 0.02),
      ...[-1, 1].map((side) => hazard(side > 0 ? [half, half + 0.12, 0, top] : [-half - 0.12, -half, 0, top], 0.006, 0.22)),
      only(block(1.72, 2.58, 0, 1.89, 0, 0.012, 0x545c59), 'front', 'left', 'right', 'up'),
      only(block(1.76, 2.54, 0.012, 1.85, 0.012, 0.02, 0x98a19d), ...SIDES),
      ...cornerCameras(0),
      // 往外推的橫桿。
      only(block(1.84, 2.46, 0.93, 0.98, 0.02, 0.045, 0xb9bfbe), ...SIDES),
    );
    faces.push({ size: [0.58, 0.22], shape: flat([0.58, 0.22], [2.15, 2.08, 0.05]), paint: emergencyExit, glow: 1.15, always: true, px: 80 });
  });
}

/** 牆板上緣的一圈橫梁。 */
function ringBeam({ parts }: Build): void {
  const [y0, y1, steel] = [WALL_TOP, 3.52, 0x687780];
  for (const side of [1, -1] as const) {
    parts.trim.push(mirrored(side)(3.04, WALL_X, y0, y1, BACK, ROOM.front, steel, 'left', 'down', 'up'));
  }
  parts.trim.push(
    only(block(-WALL_X, WALL_X, y0, y1, BACK, BACK + 0.16, steel), 'front', 'down', 'up'),
    only(block(-WALL_X, WALL_X, y0, y1, ROOM.front - 0.16, ROOM.front, steel), 'back', 'down', 'up'),
  );
}

export function towerRoom(build: Build): void {
  for (const side of [1, -1] as const) {
    sideWall(build, side);
    liftGear(build, side);
    wallLamps(build, side);
    sideThings(build, side);
  }
  backWall(build);
  doorWall(build);
  ringBeam(build);
}
