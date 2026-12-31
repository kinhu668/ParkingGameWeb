// 2D 碰撞：從上面看的真實外形（凸多邊形）與分離軸測試，真的碰到才算。不 import three、不碰 DOM。
// 內部一律公尺、弧度；heading 約定與 core/heading.ts 相同（0 朝 −Z、從上方看順時針為正）。
// 會撞到的東西來自關卡 JSON（levelSchema.ts、obstacleOutlines.ts）與基地資料（siteObstacles.ts）。
import { forward, right, type GroundVector } from '../core/heading';
import type { Outline } from '../core/outline';
import { degToRad, ftToM } from '../core/units';
import type { VehiclePlacement } from '../vehicle/bicycleModel';
import { carOf } from '../vehicle/playerCars';

/** 地面上有方向的矩形。 */
export interface Obb {
  /** 中心的世界座標（m）。 */
  readonly x: number;
  readonly z: number;
  /** 橫向（垂直於 heading）的半寬（m）。 */
  readonly halfWidthM: number;
  /** 縱向（沿 heading）的半長（m）。 */
  readonly halfLengthM: number;
  readonly headingRad: number;
}

/** 一塊外形（世界座標，公尺）：凸多邊形，頂點從上面看順時針；兩個點是一條線。外接圓用來粗篩。 */
export interface Shape {
  readonly points: readonly GroundVector[];
  readonly x: number;
  readonly z: number;
  readonly radiusM: number;
}

/** 會擋車的東西：外框，與從上面看的真實外形。 */
export interface Obstacle extends Obb {
  /** 真實外形的每一塊；不填 = 外框就是外形。 */
  readonly shapes?: readonly Shape[];
  /** 矮的東西（路緣）：保險桿從上面過得去，只有輪胎碰到才算。 */
  readonly low?: true;
  /** 看不見的界線：輪胎到這裡車就停住，不算碰撞。 */
  readonly limit?: true;
}

/** 對外（關卡資料）的矩形：英尺與度。 */
export interface ObbFt {
  readonly centerXFt: number;
  readonly centerZFt: number;
  /** 橫向（垂直於 heading）的寬度。 */
  readonly widthFt: number;
  /** 縱向（沿 heading）的長度。 */
  readonly lengthFt: number;
  readonly headingDeg: number;
}

/** 可行駛範圍：軸對齊矩形（英尺）。 */
export interface BoundsFt {
  readonly minXFt: number;
  readonly minZFt: number;
  readonly maxXFt: number;
  readonly maxZFt: number;
}

/**
 * 穿透深度要超過這個值才算重疊：剛好相切（間隙 0）不算，
 * 浮點誤差也不會讓「貼著停好」的車被判成撞到。
 */
const OVERLAP_EPSILON_M = 1e-9;

/**
 * 邊界碰撞盒的厚度（英尺），往可行駛範圍外面長。
 * 只要比一步的最大位移（最高速約 0.44 ft）大就穿不過去；取寬一點，四個角也互相蓋住。
 */
export const BOUNDS_WALL_THICKNESS_FT = 4;

/** 英尺／度的矩形 → 公尺／弧度。 */
export function obbFromFt(box: ObbFt): Obb {
  return {
    x: ftToM(box.centerXFt),
    z: ftToM(box.centerZFt),
    halfWidthM: ftToM(box.widthFt) / 2,
    halfLengthM: ftToM(box.lengthFt) / 2,
    headingRad: degToRad(box.headingDeg),
  };
}

/** 玩家車身的外框（不含後視鏡）。比 vehicleCorners() 的外框窄：那個含後視鏡，停車判定用它。 */
export function vehicleObb(vehicle: VehiclePlacement): Obb {
  const { bodyWidthM, lengthM } = carOf(vehicle);
  return {
    x: vehicle.x,
    z: vehicle.z,
    halfWidthM: bodyWidthM / 2,
    halfLengthM: lengthM / 2,
    headingRad: vehicle.headingRad,
  };
}

/** 矩形的四個角，從上方看順時針：前左、前右、後右、後左。 */
export function obbCorners(box: Obb): readonly [GroundVector, GroundVector, GroundVector, GroundVector] {
  const along = forward(box.headingRad);
  const across = right(box.headingRad);
  const corner = (lateralM: number, longitudinalM: number): GroundVector => ({
    x: box.x + across.x * lateralM + along.x * longitudinalM,
    z: box.z + across.z * lateralM + along.z * longitudinalM,
  });
  return [
    corner(-box.halfWidthM, box.halfLengthM),
    corner(box.halfWidthM, box.halfLengthM),
    corner(box.halfWidthM, -box.halfLengthM),
    corner(-box.halfWidthM, -box.halfLengthM),
  ];
}

/** 外接圓半徑（中心到角的距離）。 */
export function obbRadius(box: Obb): number {
  return Math.hypot(box.halfWidthM, box.halfLengthM);
}

/** 矩形投影到單位向量 axis 上的半徑。 */
function projectedRadius(box: Obb, across: GroundVector, along: GroundVector, axis: GroundVector): number {
  return (
    box.halfWidthM * Math.abs(across.x * axis.x + across.z * axis.z) +
    box.halfLengthM * Math.abs(along.x * axis.x + along.z * axis.z)
  );
}

/**
 * 分離軸測試：兩個矩形是否重疊。
 * 兩個矩形各出兩條邊的法線，共四條軸；只要有一條軸上兩者的投影不相交，就沒有重疊。
 * 剛好相切（間隙 0）不算重疊。
 */
export function obbsOverlap(a: Obb, b: Obb): boolean {
  const aAcross = right(a.headingRad);
  const aAlong = forward(a.headingRad);
  const bAcross = right(b.headingRad);
  const bAlong = forward(b.headingRad);
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  for (const axis of [aAcross, aAlong, bAcross, bAlong]) {
    const distanceM = Math.abs(dx * axis.x + dz * axis.z);
    const reachM =
      projectedRadius(a, aAcross, aAlong, axis) + projectedRadius(b, bAcross, bAlong, axis);
    if (distanceM >= reachM - OVERLAP_EPSILON_M) {
      return false;
    }
  }
  return true;
}

/**
 * 可行駛範圍 → 四面邊界碰撞盒（西、東、北、南），貼在範圍外側。
 * 每一面都往兩端多伸一個厚度，四個角落不留縫。
 */
export function boundsWallsFt(bounds: BoundsFt): readonly ObbFt[] {
  const thicknessFt = BOUNDS_WALL_THICKNESS_FT;
  const centerXFt = (bounds.minXFt + bounds.maxXFt) / 2;
  const centerZFt = (bounds.minZFt + bounds.maxZFt) / 2;
  const spanXFt = bounds.maxXFt - bounds.minXFt + 2 * thicknessFt;
  const spanZFt = bounds.maxZFt - bounds.minZFt + 2 * thicknessFt;
  // heading 0：寬沿 X、長沿 Z。
  const wall = (xFt: number, zFt: number, widthFt: number, lengthFt: number): ObbFt => ({
    centerXFt: xFt,
    centerZFt: zFt,
    widthFt,
    lengthFt,
    headingDeg: 0,
  });
  return [
    wall(bounds.minXFt - thicknessFt / 2, centerZFt, thicknessFt, spanZFt),
    wall(bounds.maxXFt + thicknessFt / 2, centerZFt, thicknessFt, spanZFt),
    wall(centerXFt, bounds.minZFt - thicknessFt / 2, spanXFt, thicknessFt),
    wall(centerXFt, bounds.maxZFt + thicknessFt / 2, spanXFt, thicknessFt),
  ];
}

/** 自己的座標（[往右, 往前]，公尺）→ 世界座標。 */
export function place(outline: Outline, at: Pick<Obb, 'x' | 'z' | 'headingRad'>): readonly GroundVector[] {
  const across = right(at.headingRad);
  const along = forward(at.headingRad);
  return outline.map(([u, w]) => ({ x: at.x + across.x * u + along.x * w, z: at.z + across.z * u + along.z * w }));
}

export function shapeOf(points: readonly GroundVector[]): Shape {
  const middle = (values: readonly number[]): number => (Math.min(...values) + Math.max(...values)) / 2;
  const x = middle(points.map((point) => point.x));
  const z = middle(points.map((point) => point.z));
  return { points, x, z, radiusM: Math.max(...points.map((point) => Math.hypot(point.x - x, point.z - z))) };
}

/** 幾塊外形合成一個障礙物；外框是包住它們的正矩形。 */
export function obstacleOf(shapes: readonly Shape[]): Obstacle {
  const points = shapes.flatMap((shape) => shape.points);
  const span = (values: readonly number[]): readonly [number, number] => [Math.min(...values), Math.max(...values)];
  const [west, east] = span(points.map(({ x }) => x));
  const [north, south] = span(points.map(({ z }) => z));
  return { x: (west + east) / 2, z: (north + south) / 2, halfWidthM: (east - west) / 2, halfLengthM: (south - north) / 2, headingRad: 0, shapes };
}

export function shapesOf(obstacle: Obstacle): readonly Shape[] {
  return obstacle.shapes ?? boxShapes(obstacle);
}

/** 外框就是外形。 */
export const boxShapes = (box: Obb): readonly Shape[] => [shapeOf(obbCorners(box))];

/** a 有沒有一條邊，b 整個在它外面、離它至少 marginM；剛好碰到（距離 0）也是在外面。 */
function separates(a: readonly GroundVector[], b: readonly GroundVector[], marginM: number): boolean {
  return a.some((from, index) => {
    const to = a[(index + 1) % a.length] ?? from;
    // 頂點順時針：外面在行進方向的左手邊。
    const outX = to.z - from.z;
    const outZ = from.x - to.x;
    const reach = (marginM - OVERLAP_EPSILON_M) * Math.hypot(outX, outZ);
    return b.every((point) => (point.x - from.x) * outX + (point.z - from.z) * outZ >= reach);
  });
}

/** 車的碰撞外形，擺到車現在的位置。 */
interface PlacedCar {
  readonly x: number;
  readonly z: number;
  readonly radiusM: number;
  readonly body: readonly (readonly GroundVector[])[];
  readonly tires: readonly (readonly GroundVector[])[];
}

function placed(vehicle: VehiclePlacement): PlacedCar {
  const { bodyM, tiresM, bodyRadiusM } = carOf(vehicle);
  const at = (part: Outline): readonly GroundVector[] => place(part, vehicle);
  return { x: vehicle.x, z: vehicle.z, radiusM: bodyRadiusM, body: [at(bodyM)], tires: tiresM.map(at) };
}

/** 粗篩：以 (x, z) 為中心的外接圓，離車的外接圓是否不到 marginM。 */
function isNear(car: PlacedCar, { x, z }: GroundVector, radiusM: number, marginM: number): boolean {
  const [dx, dz, reachM] = [x - car.x, z - car.z, car.radiusM + radiusM + marginM];
  return dx * dx + dz * dz <= reachM * reachM;
}

function within(car: PlacedCar, obstacle: Obstacle, marginM: number): boolean {
  if (!isNear(car, obstacle, obbRadius(obstacle), marginM)) {
    return false;
  }
  const parts = obstacle.low === true || obstacle.limit === true ? car.tires : car.body;
  return shapesOf(obstacle).some(
    (shape) =>
      isNear(car, shape, shape.radiusM, marginM) &&
      parts.some((part) => !separates(part, shape.points, marginM) && !separates(shape.points, part, marginM)),
  );
}

/**
 * 車離 obstacle 是否不到 marginM；marginM = 0 就是「有沒有碰到」，剛好相切不算。
 * 看的是邊到對方的距離，所以 marginM > 0 時，尖角對尖角會多算一點。
 */
export const vehicleWithin = (vehicle: VehiclePlacement, obstacle: Obstacle, marginM: number): boolean =>
  within(placed(vehicle), obstacle, marginM);

/** 沒有撞到任何東西時共用的空結果，免得每一步都配置新陣列。 */
const NO_HITS: readonly number[] = [];

/** 車碰到哪些東西：它們在 obstacles 裡的索引（由小到大）。都沒碰到回傳空陣列。 */
export function vehicleHits(vehicle: VehiclePlacement, obstacles: readonly Obstacle[]): readonly number[] {
  const car = placed(vehicle);
  let hits: number[] | undefined;
  obstacles.forEach((obstacle, index) => {
    if (within(car, obstacle, 0)) {
      hits ??= [];
      hits.push(index);
    }
  });
  return hits ?? NO_HITS;
}
