// 從起點開得到哪裡。車身裡面，沿著車的中線到處都放得下一個半個車寬的圓；圓過不去的縫，車一定過不去。
// 每半呎一格往外找，圓縮小半格的對角線，所以只會多算、不會漏掉開得過去的縫。花圃的框裡面也不去。
import { ftToM, mToFt } from '../src/core/units';
import { obbCorners, obbFromFt, shapesOf } from '../src/level/collision';
import type { LevelDefinition } from '../src/level/levelSchema';
import { PLAYER_CARS } from '../src/vehicle/playerCars';
import { distanceToShape } from './shapes';

export interface Reach {
  /** 圓心到得了 (x, z) 附近 rangeFt 以內。 */
  within(x: number, z: number, rangeFt: number): boolean;
  /** 車身的某個角碰得到 (x, z)。 */
  touches(x: number, z: number): boolean;
}

/** @param closed 另外封起來的地方（英尺） */
export function reachOf(level: LevelDefinition, closed: (x: number, z: number) => boolean = () => false): Reach {
  const { boundsFt, startFt } = level;
  if (boundsFt === undefined) {
    throw new Error(`${level.id} 沒有 bounds`);
  }
  const { minXFt, maxXFt, minZFt, maxZFt } = boundsFt;
  const halfWidthFt = mToFt(PLAYER_CARS[level.vehicle].bodyWidthM) / 2;
  const radiusFt = halfWidthFt - Math.SQRT1_2 / 2;
  const outlines = [
    ...level.obstaclesFt.map((obstacle) => obbCorners(obbFromFt(obstacle))),
    ...(level.layout.obstacles ?? []).slice(level.obstaclesFt.length).flatMap((obstacle) => (obstacle.low === true || obstacle.limit === true ? [] : shapesOf(obstacle).map(({ points }) => points))),
  ];
  const free = (x: number, z: number): boolean =>
    Math.min(x - minXFt, maxXFt - x, z - minZFt, maxZFt - z) >= radiusFt &&
    !closed(x, z) &&
    outlines.every((points) => distanceToShape({ x: ftToM(x), z: ftToM(z) }, points) >= ftToM(radiusFt));
  /** 格子的編號：從起點往東、往南各幾個半呎。 */
  const key = (column: number, row: number): number => column * 10_000 + row;
  const seen = new Set([key(0, 0)]);
  const queue: (readonly [number, number])[] = [[0, 0]];
  for (const [column, row] of queue) {
    for (const [right, down] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [-1, 1], [1, -1], [1, 1]] as const) {
      const next = [column + right, row + down] as const;
      if (!seen.has(key(...next)) && free(startFt.xFt + next[0] / 2, startFt.zFt + next[1] / 2)) {
        seen.add(key(...next));
        queue.push(next);
      }
    }
  }
  const within = (x: number, z: number, rangeFt: number): boolean => {
    const [column, row] = [Math.round((x - startFt.xFt) * 2), Math.round((z - startFt.zFt) * 2)];
    const steps = Math.ceil(rangeFt * 2);
    for (let right = -steps; right <= steps; right += 1) {
      for (let down = -steps; down <= steps; down += 1) {
        if (Math.hypot(right, down) <= rangeFt * 2 && seen.has(key(column + right, row + down))) {
          return true;
        }
      }
    }
    return false;
  };
  return { within, touches: (x, z) => within(x, z, halfWidthFt * Math.SQRT2 + 0.75) };
}
