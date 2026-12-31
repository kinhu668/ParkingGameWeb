// 基地資料裡車碰得到的東西（關卡 JSON 之外的）：畫出來的路緣，與立在路緣後面、停在街口的東西。
// 路緣很矮，保險桿懸得過去，只有輪胎碰到才算；懸過去的車頭車尾碰得到的，是後面立著的那些。
// 樹離路緣都遠，懸出去的車身碰不到，不列。讀的是英尺，輸出是公尺；不 import three。
import { circle, rect, scaled, type Outline } from '../core/outline';
import { degToRad, ftToM } from '../core/units';
import { traceCurb, type CurbSample } from '../sites/curbPath';
import { blockCurb, streetCurbs } from '../sites/curbRuns';
import type { PointFt, SitePlan } from '../sites/sitePlan';
import { CAR_MODEL_OUTLINES_FT } from '../vehicle/carModels';
import { obstacleOf, place, shapeOf, type BoundsFt, type Obstacle, type Shape } from './collision';
import { BUILDING_OUTLINES_FT, FURNITURE_OUTLINES_FT } from './obstacleOutlines';

/** 比這矮的路緣（坡道底、車道開口）輪胎直接開過去。 */
const CLIMB_FT = 0.15;
/** 車身最多伸出開得到的範圍這麼遠；再過去的東西碰不到。 */
const OVERHANG_FT = 5;

const pointM = ({ x, z }: PointFt): PointFt => ({ x: ftToM(x), z: ftToM(z) });

/** 一條路緣：一段一段的線，降到輪胎開得過去的那一截不算。 */
function curbShapes(samples: readonly CurbSample[]): Shape[] {
  return samples.slice(1).flatMap((to, index) => {
    const from = samples[index] ?? to;
    const [low, high] = from.height < to.height ? [from, to] : [to, from];
    if (high.height <= CLIMB_FT || from.along === to.along) {
      return [];
    }
    const skip = Math.max(0, (CLIMB_FT - low.height) / (high.height - low.height || 1));
    const start = { x: low.x + (high.x - low.x) * skip, z: low.z + (high.z - low.z) * skip };
    return [shapeOf([start, high].map(pointM))];
  });
}

/** 頭尾碰在一起的幾段（換了漆色、轉過街角）是同一條路緣，沿著它擦過去只算一次。 */
function joined(runs: readonly CurbSample[][]): CurbSample[][][] {
  const ends = (run: readonly CurbSample[]): CurbSample[] => [...run.slice(0, 1), ...run.slice(-1)];
  let lines: CurbSample[][][] = [];
  for (const run of runs) {
    const meets = (line: readonly CurbSample[][]): boolean =>
      line.flatMap(ends).some((a) => ends(run).some((b) => Math.hypot(a.x - b.x, a.z - b.z) < 0.01));
    lines = [...lines.filter((line) => !meets(line)), [...lines.filter(meets).flat(), run]];
  }
  return lines;
}

function curbsOf(plan: SitePlan): Shape[][] {
  const runs = [
    ...plan.curbs.map(({ points }) => traceCurb(points)),
    ...plan.blocks.filter(({ far }) => far !== true).flatMap(({ curbs }) => curbs.map((run) => blockCurb(plan, run))),
    ...(plan.street === null ? [] : streetCurbs(plan.street)),
  ];
  return joined(runs).map((line) => line.flatMap(curbShapes));
}

/** 基地上 at 這個位置的外形。 */
const stand = (outlines: readonly Outline[], at: PointFt, headingDeg = 0): Shape[] =>
  outlines.map((outline) => shapeOf(place(scaled(outline, ftToM(1)), { ...pointM(at), headingRad: degToRad(headingDeg) })));

/** 建築自己的東西；low 是它鋪的路緣與輪擋。 */
const buildingsOf = (plan: SitePlan, part: 'solid' | 'low'): Shape[][] =>
  plan.buildings.map(({ id, turned, ...at }) => stand(BUILDING_OUTLINES_FT[id]?.[part] ?? [], at, turned === true ? 180 : 0));

/** 立在路緣後面的東西，與停在街口擋路的車。 */
function standing(plan: SitePlan): Shape[][] {
  // 停車場的燈桿站在水泥墩上，街燈只有一個錐形的底座。
  const lamp = [circle(plan.street === null ? 0.57 : 1)];
  return [
    ...buildingsOf(plan, 'solid'),
    ...[...plan.posts, ...(plan.exitSign === undefined ? [] : [plan.exitSign])].map((post) => stand([circle(0.12)], post)),
    ...(plan.monument === null ? [] : [stand([rect(-4.9, -1.1, 4.9, 1.1)], plan.monument)]),
    ...plan.bollards.map((bollard) => stand([circle(0.32)], bollard)),
    ...plan.lamps.map((at) => stand(lamp, at)),
    ...plan.furniture.map((item) => stand(FURNITURE_OUTLINES_FT[item.kind], item, item.headingDeg)),
    ...plan.cars.filter(({ always }) => always === true).map((car) => stand(CAR_MODEL_OUTLINES_FT[car.model], car, car.headingDeg)),
  ];
}

export function siteObstacles(plan: SitePlan, { minXFt, maxXFt, minZFt, maxZFt }: BoundsFt): Obstacle[] {
  const [from, to] = [pointM({ x: minXFt - OVERHANG_FT, z: minZFt - OVERHANG_FT }), pointM({ x: maxXFt + OVERHANG_FT, z: maxZFt + OVERHANG_FT })];
  const reachable = (shapes: readonly Shape[]): Shape[] =>
    shapes.filter(({ x, z, radiusM }) => x + radiusM > from.x && x - radiusM < to.x && z + radiusM > from.z && z - radiusM < to.z);
  const real = (groups: readonly Shape[][]): Shape[][] => groups.map(reachable).filter(({ length }) => length > 0);
  return [
    ...real([...curbsOf(plan), ...buildingsOf(plan, 'low')]).map((shapes): Obstacle => ({ ...obstacleOf(shapes), low: true })),
    ...real(standing(plan)).map(obstacleOf),
  ];
}
