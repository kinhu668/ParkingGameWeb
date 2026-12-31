// 倒車雷達量的距離：車直直往後退，退多遠會碰到東西。純函式，不 import three、不碰 DOM。
// 看的是 collision.ts 的同一批外形（`layout.obstacles`），所以「雷達說還有多遠」與「再退多遠會被記一次碰撞」
// 是同一把尺：路緣量到輪胎，其餘量到車身。只看正後方，不知道方向盤打了多少。
import { forward, right } from '../core/heading';
import { scaled, type Outline } from '../core/outline';
import { ftToM, mToFt } from '../core/units';
import type { VehiclePlacement } from '../vehicle/bicycleModel';
import { carOf } from '../vehicle/playerCars';
import { shapesOf, type Obstacle } from './collision';

/**
 * 掃的那一條帶子比車身每邊多寬這麼多（ft）：車尾的角差一點點就擦到的東西也算在後面。
 * 取得很小：倒進兩台車中間時，兩旁的車（各離 1 ft 以上）不會讓雷達一直叫。
 */
export const REAR_SENSOR_SIDE_MARGIN_FT = 0.25;

/** 外形在橫向的 u 這條線上，從最前面到最後面（往前為正）；不在它的寬度裡是 undefined。 */
function spanAt(outline: Outline, u: number): { readonly front: number; readonly rear: number } | undefined {
  let front = -Infinity;
  let rear = Infinity;
  let from = outline[outline.length - 1];
  for (const to of outline) {
    // 每幀都跑：不拆成新的陣列，快 7 倍。
    if (from !== undefined && (from[0] - u) * (to[0] - u) <= 0) {
      // 這條邊剛好在 u 上：另一個端點由上一條邊算。
      const cut = from[0] === to[0] ? to[1] : from[1] + ((to[1] - from[1]) * (u - from[0])) / (to[0] - from[0]);
      front = Math.max(front, cut);
      rear = Math.min(rear, cut);
    }
    from = to;
  }
  return front < rear ? undefined : { front, rear };
}

/** part（車的一部分）直直往後退多遠會碰到 thing；碰不到、或 thing 整個在它前面是 Infinity，已經貼著是 0。 */
function travelBack(part: Outline, thing: Outline): number {
  let nearest = Infinity;
  // 兩邊都是凸的，距離沿 u 是一段一段的直線：最近的地方一定在某一邊的頂點上。
  for (const outline of [part, thing]) {
    for (const [u] of outline) {
      const [own, other] = [spanAt(part, u), spanAt(thing, u)];
      if (own !== undefined && other !== undefined && other.rear < own.rear) {
        nearest = Math.min(nearest, Math.max(own.rear - other.front, 0));
      }
    }
  }
  return nearest;
}

/** 車尾往正後方到最近的東西的淨距離（ft）；正後方沒有東西是 Infinity，已經貼著是 0。界線與車輪擋不叫，雪堤要叫。 */
export function rearClearanceFt(vehicle: VehiclePlacement, obstacles: readonly Obstacle[]): number {
  const { bodyM, tiresM, bodyWidthM, bodyRadiusM: reachM } = carOf(vehicle);
  const halfBandM = bodyWidthM / 2 + ftToM(REAR_SENSOR_SIDE_MARGIN_FT);
  const body = [scaled(bodyM, (2 * halfBandM) / bodyWidthM, 1)];
  const [ahead, across] = [forward(vehicle.headingRad), right(vehicle.headingRad)];
  const toCar = (x: number, z: number): Outline[number] => [
    (x - vehicle.x) * across.x + (z - vehicle.z) * across.z,
    (x - vehicle.x) * ahead.x + (z - vehicle.z) * ahead.z,
  ];
  let nearestM = Infinity;
  for (const obstacle of obstacles) {
    if (obstacle.limit === true && obstacle.soft !== 'snow') {
      continue;
    }
    for (const { points, x, z, radiusM, low } of shapesOf(obstacle)) {
      const u = (x - vehicle.x) * across.x + (z - vehicle.z) * across.z;
      const along = (x - vehicle.x) * ahead.x + (z - vehicle.z) * ahead.z;
      // 粗篩（每幀都跑，絕大多數在這裡就跳過）：整個在帶子外面、在車身中心前面，或比目前最近的還遠。
      if (Math.abs(u) - radiusM <= halfBandM && along - radiusM < 0 && -along - radiusM - reachM < nearestM) {
        const thing = points.map((point) => toCar(point.x, point.z));
        nearestM = Math.min(nearestM, ...(low === true ? tiresM : body).map((part) => travelBack(part, thing)));
      }
    }
  }
  return mToFt(nearestM);
}
