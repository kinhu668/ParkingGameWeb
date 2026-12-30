// 平頭貨車的底盤：輪子（後輪是雙輪）、大樑、車軸、油箱、電瓶箱、工具箱、排氣管、擋泥板，以及把整台車依分區併起來。
// 駕駛室在 truckCab.ts、車斗在 truckBed.ts。單位是公尺，車頭朝 −Z。
import { CircleGeometry, ConeGeometry, LatheGeometry, Vector2, Vector3, type BufferGeometry } from 'three';
import { skin, strap } from '../props/furnitureShapes';
import { block, only, rod, shade } from '../props/partShapes';
import { pipe } from '../props/tubes';
import type { VehicleDetail } from '../render/quality';
import { box, createPlate, merged, normalized } from './carFittings';
import { bothSides, mirrored, PLATE_TEXT_PROUD_M } from './carModelKit';
import type { CarModelPart, CarModelParts, CarModelWheel } from './carModelParts';
import type { CarModelDimsM } from './carModels';
import type { Point3 } from './facetBuilder';
import { CAB_REAR_Z, TRUCK_FRONT_Z, type Piece } from './truckCab';

/** 車架的鋼料：黑漆蓋著一層灰。 */
export const STEEL = 0x232628;
const ALUMINIUM = 0x6c6f6e;

const WHEEL = { radiusM: 0.395, widthM: 0.21, rimRadiusM: 0.25 } as const;
/** 右前輪、右後外側輪的輪心；後軸裡面那一顆。 */
const WHEEL_X = { front: 0.775, rear: 0.925, inner: 0.685 } as const;
const REAR_AXLE_Z = 1.524;

/** 繞 X 軸轉一圈的殼；輪廓是 [往外多遠, 半徑]，由裡往外、再往輪心。 */
const turned = (outline: readonly (readonly [number, number])[], segments: number): BufferGeometry =>
  normalized(new LatheGeometry(outline.map(([out, radius]) => new Vector2(radius, out)), segments).rotateZ(-Math.PI / 2));
/** 朝外的圓片。 */
const disc = (radiusM: number, segments: number, at: Point3): BufferGeometry => normalized(new CircleGeometry(radiusM, segments).rotateY(Math.PI / 2).translate(...at));
const spread = (count: number, radiusM: number): Point3[] =>
  Array.from({ length: count }, (_, index) => {
    const angle = (2 * Math.PI * index) / count;
    return [0, radiusM * Math.cos(angle), radiusM * Math.sin(angle)];
  });

/** 一顆 19.5 吋的鋼圈輪子：寬的胎壁、凹進去的輪盤、一圈手孔（黑的，跟輪胎一起）、八顆螺帽。 */
function createWheel(high: boolean, rimColor: number): CarModelWheel {
  const tread = [[-0.072, 0.395], [0.072, 0.395]] as const;
  const inside = [[-0.105, 0.3], [-0.072, 0.395]] as const;
  return {
    ...WHEEL,
    rimColor,
    tire: merged(
      high
        ? [
            ...[tread, inside, [[0.072, 0.395], [0.099, 0.362], [0.105, 0.3], [0.097, 0.258]] as const].map((outline) => turned(outline, 28)),
            ...spread(8, 0.17).map(([, y, z]) => disc(0.025, 6, [0.061, y, z])),
          ]
        : [tread, inside, [[0.072, 0.395], [0.105, 0.28]] as const].map((outline) => turned(outline, 16)),
    ),
    rim: merged(
      high
        ? [
            turned([[0.097, 0.264], [0.1, 0.25], [0.038, 0.237]], 28),
            turned([[0.042, 0.242], [0.056, 0.215], [0.056, 0.124], [0.044, 0.106]], 20),
            disc(0.107, 12, [0.044, 0, 0]),
            ...spread(8, 0.082).map(([, y, z]) => normalized(new ConeGeometry(0.017, 0.015, 5, 1, true).rotateZ(-Math.PI / 2).translate(0.0515, y, z))),
          ]
        : [turned([[0.105, 0.282], [0.05, 0.236]], 16), turned([[0.045, 0.242], [0.056, 0.12]], 12), disc(0.121, 8, [0.055, 0, 0])],
    ),
    centers: [
      [WHEEL_X.front, WHEEL.radiusM, 0],
      [WHEEL_X.rear, WHEEL.radiusM, 0],
    ],
  };
}

/** 不跟著輪子模型走的：前輪的鍍鉻轂蓋、後輪凸出來的半軸頭、後軸裡面的那一顆輪胎。 */
function createHubs(high: boolean, frontZM: number): Piece[] {
  const at = (geometry: BufferGeometry, x: number, z: number): BufferGeometry => geometry.translate(x, WHEEL.radiusM, z);
  const sides = high ? 12 : 8;
  return [
    ['chrome', bothSides(merged([at(turned(high ? [[0.043, 0.054], [0.082, 0.05], [0.09, 0.04]] : [[0.043, 0.054], [0.09, 0.041]], sides), WHEEL_X.front, frontZM), at(disc(0.041, sides, [0.09, 0, 0]), WHEEL_X.front, frontZM)]))],
    [
      'trim',
      bothSides(
        merged([
          at(turned([[0.043, 0.068], [0.104, 0.054]], sides), WHEEL_X.rear, REAR_AXLE_Z),
          at(disc(0.055, sides, [0.104, 0, 0]), WHEEL_X.rear, REAR_AXLE_Z),
          at(turned(high ? [[-0.105, 0.3], [-0.072, 0.393], [0.072, 0.393]] : [[-0.09, 0.39], [0.072, 0.39]], high ? 16 : 10), WHEEL_X.inner, REAR_AXLE_Z),
          at(normalized(new CircleGeometry(high ? 0.31 : 0.38, high ? 12 : 8).rotateY(-Math.PI / 2)), WHEEL_X.inner - 0.09, REAR_AXLE_Z),
        ]),
      ),
    ],
  ];
}

/** 油箱：圓角的長方筒、兩條綁帶、加油蓋。 */
function createTank(high: boolean): BufferGeometry[] {
  const sides = high ? 16 : 8;
  const ring = (z: number, inM: number): Vector3[] =>
    Array.from({ length: sides }, (_, side) => {
      const angle = ((side + 0.5) / sides) * Math.PI * 2;
      const bulge = (value: number, half: number): number => Math.sign(value) * Math.abs(value) ** 0.42 * (half - inM);
      return new Vector3(-0.755 + bulge(Math.cos(angle), 0.235), 0.575 + bulge(Math.sin(angle), 0.2), z);
    });
  const [front, rear] = [-1.2, -0.12];
  return [
    skin(high ? [ring(front, 0.05), ring(front + 0.035, 0), ring(rear - 0.035, 0), ring(rear, 0.05)] : [ring(front, 0), ring(rear, 0)], ALUMINIUM),
    ...(high ? [-0.98, -0.34].map((z) => skin([ring(z - 0.025, -0.007), ring(z + 0.025, -0.007)], 0x4d5050, 'open')) : []),
    rod([-0.9, 0.745, -1.08], [-0.94, 0.815, -1.08], 0.045, 0.045, 0x1c1d1e, high ? 8 : 5),
  ];
}

/** 吊在車斗橫樑底下的工具箱：凸出來的門板、上緣的雨遮、兩個鎖把（黑色的凹盤、鍍鉻的把手）。x 是外側那一面。 */
function createToolbox(z0: number, z1: number, color: number, high: boolean): { cargo: BufferGeometry[]; chrome: BufferGeometry[] } {
  const [out, y0, y1] = [0.985, 0.355, 0.78];
  const latches = high ? [z0 + 0.22, z1 - 0.22] : [];
  return {
    cargo: [
      only(block(0.5, out, y0, y1, z0, z1, shade(color, 0.72)), 'right', 'front', 'back', 'up', 'down'),
      only(block(out, out + 0.012, y0 + 0.035, y1 - 0.045, z0 + 0.03, z1 - 0.03, color), 'right', 'front', 'back', 'up', 'down'),
      only(block(out, out + 0.03, y1 - 0.03, y1 - 0.015, z0, z1, color), 'up', 'down', 'right', 'front', 'back'),
      ...latches.map((z) => only(block(out, out + 0.018, y1 - 0.175, y1 - 0.085, z - 0.055, z + 0.055, 0x1a1b1c), 'right')),
    ],
    chrome: latches.map((z) => box([0.01, 0.026, 0.08], [out + 0.025, y1 - 0.12, z])),
  };
}

/** 車架以下的全部東西。 */
export function createChassis(detail: VehicleDetail, frontAxleZM: number, toolboxColor: number): Piece[] {
  const high = detail === 'high';
  const right = createToolbox(-0.5, 0.74, toolboxColor, high);
  const left = createToolbox(0.06, 0.86, toolboxColor, high);
  /** 後軸的鋼板彈簧。 */
  const spring = strap([[-0.56, 0.13], [-0.28, 0.03], [0, 0], [0.28, 0.03], [0.56, 0.13]].map(([along = 0, up = 0]) => [REAR_AXLE_Z + along, 0.49 + up] as const), 0.05, 0.44, 0.51, 0x3a332d);
  const pipeColor = 0x5b5048;
  const tail: Point3 = [0.56, 0.45, 2.6];
  const flap = [
    only(block(0.6, 1.035, 0.25, 0.945, 1.998, 2.01, 0x1b1c1c), 'front', 'back', 'left', 'right', 'down'),
    only(block(0.6, 1.035, 0.25, 0.285, 2.01, 2.018, 0x8d908f), 'front', 'up', 'down'),
  ];
  const rail = only(block(0.385, 0.455, 0.6, 0.785, CAB_REAR_Z, 2.88, STEEL), 'left', 'right', 'down');
  const cargo = [
    // 兩根大樑之間的橫樑。
    ...(high ? [-0.85, 0, 0.85, 2.25] : [-0.85, 2.25]).map((z) => only(block(-0.385, 0.385, 0.63, 0.77, z - 0.04, z + 0.04, STEEL), 'front', 'back', 'down')),
    // 後軸、差速器、傳動軸。
    rod([-0.62, WHEEL.radiusM, REAR_AXLE_Z], [0.62, WHEEL.radiusM, REAR_AXLE_Z], 0.058, 0.058, 0x34302c, high ? 8 : 5),
    skin(
      (high ? [[-0.2, 0.06], [-0.1, 0.145], [0.05, 0.168], [0.16, 0.08]] : [[-0.2, 0.06], [0, 0.17], [0.16, 0.08]]).map(([along = 0, radius = 0]) =>
        Array.from({ length: high ? 10 : 5 }, (_, side) => {
          const angle = (side / (high ? 10 : 5)) * Math.PI * 2;
          return new Vector3(radius * Math.cos(angle), WHEEL.radiusM + radius * Math.sin(angle), REAR_AXLE_Z + along);
        }),
      ),
      0x34302c,
    ),
    ...(high ? [rod([0, 0.55, -1.2], [0, 0.42, 1.34], 0.042, 0.042, 0x3a3632, 6)] : []),
    // 消音器與排氣管：繞過後軸，在擋泥板後面往外出口。
    rod([0.24, 0.52, -0.6], [0.24, 0.52, 0.1], 0.1, 0.1, pipeColor, high ? 9 : 5),
    pipe([[0.24, 0.52, 0.1], [0.24, 0.64, 1], [0.3, 0.68, 1.5], [0.5, 0.54, 2.2], tail], 0.034, pipeColor, high ? 7 : 3, 'open'),
    rod([tail[0], tail[1], tail[2] - 0.012], [tail[0], tail[1], tail[2] - 0.008], 0.032, 0.032, 0x0c0c0c, 6),
    ...createTank(high),
    // 電瓶箱：駕駛室後面、工具箱前面。
    block(0.5, 0.94, 0.47, 0.72, -1.22, -0.66, 0x202223),
    block(0.49, 0.95, 0.71, 0.755, -1.23, -0.65, 0x17191a),
    ...right.cargo,
  ];
  return [
    ...createHubs(high, frontAxleZM),
    ['cargo', merged(cargo.map(normalized))],
    ['cargo', bothSides(merged([rail, ...flap, ...(high ? [spring] : [])].map(normalized)))],
    ['cargo', mirrored(merged(left.cargo.map(normalized)))],
    ...(high ? ([['chrome', merged(right.chrome)], ['chrome', mirrored(merged(left.chrome))]] as const) : []),
  ];
}

/** 前後車牌：前面鎖在保險桿上，後面掛在車斗的橫樑底下。 */
const createPlates = (text: string): ReturnType<typeof createPlate>[] => [createPlate(text, 0.56, TRUCK_FRONT_Z + PLATE_TEXT_PROUD_M, -1), createPlate(text, 0.7, 2.93, 1)];

/** 依材質分區併成停放用的車款；配件自己帶顏色的（cargo）留著顏色，其他的只有位置與法線。 */
export function assembleTruck(detail: VehicleDetail, dims: CarModelDimsM, rimColor: number, pieces: readonly Piece[]): CarModelParts {
  const byPart = new Map<CarModelPart, BufferGeometry[]>();
  for (const [part, geometry] of [...pieces, ...createPlates('').map(({ plate }): Piece => ['plate', plate])]) {
    byPart.set(part, [...(byPart.get(part) ?? []), normalized(geometry)]);
  }
  const wheel = createWheel(detail === 'high', rimColor);
  const [[frontX, y], [rearX]] = wheel.centers;
  return {
    body: new Map([...byPart].map(([part, geometries]) => [part, merged(geometries)])),
    wheel: { ...wheel, centers: [[frontX, y, dims.axlesZM[0]], [rearX, y, dims.axlesZM[1]]] },
    plateText: (text) => merged(createPlates(text).map((plate) => plate.text)),
  };
}
