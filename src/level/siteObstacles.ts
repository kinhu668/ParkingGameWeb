// 基地資料裡車碰得到的東西（關卡 JSON 之外的）：畫出來的路緣，與立在路緣後面、停在街口的東西。
// 路緣很矮，保險桿懸得過去，只有輪胎碰到才算；懸過去的車頭車尾碰得到的，是後面立著的那些。
// 樹離路緣都遠，懸出去的車身碰不到，不列。讀的是英尺，輸出是公尺；不 import three。
import { circle, rect, scaled, type Outline } from '../core/outline';
import { degToRad, ftToM, mToFt } from '../core/units';
import { traceCurb, type CurbSample } from '../sites/curbPath';
import { blockCurb, onStreet, streetCurbs } from '../sites/curbRuns';
import { turnDegOf, type PointFt, type SitePlan, type StreetPlan } from '../sites/sitePlan';
import { CAR_MODEL_OUTLINES_FT } from '../vehicle/carModels';
import { obbFromFt, obstacleOf, place, shapeOf, type BoundsFt, type ObbFt, type Obstacle, type Shape } from './collision';
import { BUILDING_OUTLINES_FT, FURNITURE_OUTLINES_FT, WHEEL_STOP_OUTLINE_FT } from './obstacleOutlines';

/** 比這矮的路緣（坡道底、車道開口）輪胎直接開過去。 */
const CLIMB_FT = 0.15;
/** 車身最多伸出開得到的範圍這麼遠；再過去的東西碰不到。 */
const OVERHANG_FT = 5;

/**
 * 不能去的地方（花圃與人行道的框、場地的邊界）：四邊往裡退多少、四個角再切掉多少。
 * 剛好整個在畫出來的路緣後面，先碰到的是路緣；兩塊相鄰的中間也塞不進一個輪胎。
 */
const LIMIT_SETBACK_FT = 0.25;
const LIMIT_CORNER_FT = 2;
/** 車道口的那個角，旁邊是往下斜的人行道（6.5 ft 深）：還矮的地方都放行，後輪轉彎時壓得過去。沿著街、往裡面各切多少。 */
const LIMIT_MOUTH_FT = { along: 2.4, deep: 6.3 };
/** 立在路緣後面這麼近的（英尺）：輪胎頂到路緣的時候，保險桿也碰到它。 */
const BESIDE_FT = 3.5;

const pointM = ({ x, z }: PointFt): PointFt => ({ x: ftToM(x), z: ftToM(z) });

/** 輪胎到了就停車、不算碰撞的一塊。 */
export function noGoArea(box: ObbFt, street: StreetPlan | null): Obstacle {
  const half = (sizeFt: number): number => Math.max(sizeFt / 2 - LIMIT_SETBACK_FT, 0.05);
  const [right, ahead] = [half(box.widthFt), half(box.lengthFt)];
  const corner = Math.min(LIMIT_CORNER_FT, 0.9 * right, 0.9 * ahead);
  const mouths = street === null ? [] : street.driveways.flat().map((along) => onStreet(street, along, street.curb));
  const { along } = LIMIT_MOUTH_FT;
  // 框只有人行道那麼深的時候，裡面的那個角還要留著。
  const deep = Math.min(LIMIT_MOUTH_FT.deep, 2 * (street?.side === 'south' ? ahead : right) - corner - 0.1);
  // 順時針，從右前角開始。
  const outline = ([[1, 1], [1, -1], [-1, -1], [-1, 1]] as const).flatMap(([toRight, toAhead]): Outline => {
    const [x, z] = [box.centerXFt + (toRight * box.widthFt) / 2, box.centerZFt - (toAhead * box.lengthFt) / 2];
    const isMouth = mouths.some((mouth) => Math.hypot(mouth.x - x, mouth.z - z) < 0.1);
    const [cutRight, cutAhead] = !isMouth ? [corner, corner] : street?.side === 'south' ? [along, deep] : [deep, along];
    const front = [toRight * (right - cutRight), toAhead * ahead] as const;
    const side = [toRight * right, toAhead * (ahead - cutAhead)] as const;
    return toRight === toAhead ? [front, side] : [side, front];
  });
  return { ...obstacleOf([{ ...shapeOf(place(scaled(outline, ftToM(1)), obbFromFt(box))), low: true }]), limit: true };
}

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
    return [{ ...shapeOf([start, high].map(pointM)), low: true }];
  });
}

/** 一條路緣：頭尾碰在一起的幾段。 */
type CurbLine = readonly (readonly CurbSample[])[];

/** 每一段的兩頭。 */
const endsOf = (line: CurbLine): CurbSample[] => line.flatMap((run) => [...run.slice(0, 1), ...run.slice(-1)]);
const meets = (a: CurbSample, b: CurbSample): boolean => Math.hypot(a.x - b.x, a.z - b.z) < 0.01;

/** 頭尾碰在一起的幾段（換了漆色、轉過街角）是同一條路緣，沿著它擦過去只算一次。 */
function curbLines(plan: SitePlan): CurbLine[] {
  const runs = [
    ...plan.curbs.map(({ points }) => traceCurb(points)),
    ...plan.blocks.filter(({ far }) => far !== true).flatMap(({ curbs }) => curbs.map((run) => blockCurb(plan, run))),
    ...(plan.street === null ? [] : streetCurbs(plan.street)),
  ];
  let lines: CurbLine[] = [];
  for (const run of runs) {
    const joins = (line: CurbLine): boolean => endsOf(line).some((a) => endsOf([run]).some((b) => meets(a, b)));
    lines = [...lines.filter((line) => !joins(line)), [...lines.filter(joins).flat(), run]];
  }
  return lines;
}

/** 路緣繞成一圈的是一座島。 */
function isIsland(line: CurbLine): boolean {
  const ends = endsOf(line);
  return ends.every((a, index) => ends.some((b, other) => other !== index && meets(a, b)));
}

/** (x, z) 在不在這一圈裡：往東數，跨過路緣奇數次。 */
function isInside(line: CurbLine, { x, z }: PointFt): boolean {
  const crossings = line.flatMap((run) =>
    run.slice(1).filter((to, index) => {
      const from = run[index] ?? to;
      return from.z > z !== to.z > z && x < from.x + ((to.x - from.x) * (z - from.z)) / (to.z - from.z);
    }),
  );
  return crossings.length % 2 === 1;
}

/** (x, z) 離這條路緣不到 BESIDE_FT。 */
function isBeside(line: CurbLine, { x, z }: PointFt): boolean {
  return line.some((run) =>
    run.slice(1).some((to, index) => {
      const from = run[index] ?? to;
      const [dx, dz] = [to.x - from.x, to.z - from.z];
      const share = Math.min(1, Math.max(0, ((x - from.x) * dx + (z - from.z) * dz) / (dx * dx + dz * dz || 1)));
      return Math.hypot(x - from.x - dx * share, z - from.z - dz * share) < BESIDE_FT;
    }),
  );
}

/** 基地上 at 這個位置的外形。 */
const stand = (outlines: readonly Outline[], at: PointFt, headingDeg = 0): Shape[] =>
  outlines.map((outline) => shapeOf(place(scaled(outline, ftToM(1)), { ...pointM(at), headingRad: degToRad(headingDeg) })));

/** 立在路緣後面的東西，與停在街口擋路的車；一樣東西一組。 */
function standing(plan: SitePlan): Shape[][] {
  // 停車場的燈桿站在水泥墩上，街燈只有一個錐形的底座。
  const lamp = [circle(plan.street === null ? 0.57 : 1)];
  return [
    ...plan.buildings.map((building) => {
      const { solid = [], low = [] } = BUILDING_OUTLINES_FT[building.id] ?? {};
      const headingDeg = turnDegOf(building);
      return [...stand(solid, building, headingDeg), ...stand(low, building, headingDeg).map((shape): Shape => ({ ...shape, low: true }))];
    }),
    ...[...plan.posts, ...(plan.exitSign === undefined ? [] : [plan.exitSign])].map((post) => stand([circle(0.12)], post)),
    ...(plan.monument === null ? [] : [stand([rect(-4.9, -1.1, 4.9, 1.1)], plan.monument)]),
    ...plan.bollards.map((bollard) => stand([circle(0.32)], bollard)),
    ...plan.lamps.map((at) => stand(lamp, at)),
    ...plan.furniture.map((item) => stand(FURNITURE_OUTLINES_FT[item.kind], item, item.headingDeg)),
    ...plan.cars.filter(({ always }) => always === true).map((car) => stand(CAR_MODEL_OUTLINES_FT[car.model], car, car.headingDeg)),
  ];
}

/** 車輪擋與停車塔鐵板的擋邊：輪胎頂到就停住，不算碰撞。 */
function stopObstacles({ wheelStops = [], buildings }: SitePlan): Obstacle[] {
  const stops = [
    ...wheelStops.map((stop) => stand([WHEEL_STOP_OUTLINE_FT], stop, stop.headingDeg)),
    ...buildings.flatMap((building) => (BUILDING_OUTLINES_FT[building.id]?.stops ?? []).map((outline) => stand([outline], building, turnDegOf(building)))),
  ];
  return stops.map((shapes) => ({ ...obstacleOf(shapes.map((shape): Shape => ({ ...shape, low: true }))), limit: true, soft: 'wheelStop' }));
}

export function siteObstacles(plan: SitePlan, { minXFt, maxXFt, minZFt, maxZFt }: BoundsFt): Obstacle[] {
  const [from, to] = [pointM({ x: minXFt - OVERHANG_FT, z: minZFt - OVERHANG_FT }), pointM({ x: maxXFt + OVERHANG_FT, z: maxZFt + OVERHANG_FT })];
  const reachable = (shapes: readonly Shape[]): Shape[] =>
    shapes.filter(({ x, z, radiusM }) => x + radiusM > from.x && x - radiusM < to.x && z + radiusM > from.z && z - radiusM < to.z);
  const lines = curbLines(plan);
  const groups = lines.map((line) => line.flatMap(curbShapes));
  const at = ({ x, z }: Shape): PointFt => ({ x: mToFt(x), z: mToFt(z) });
  for (const thing of standing(plan)) {
    // 立在島上的、緊貼在路緣後面的（咪錶、燈桿、消防栓）跟路緣是同一個東西：輪胎頂到路緣、保險桿也碰到它，只算一次。
    const beside = lines.findIndex((line) => thing.every((shape) => isBeside(line, at(shape))));
    const own: Shape[] = [];
    for (const shape of thing) {
      const island = lines.findIndex((line) => isIsland(line) && isInside(line, at(shape)));
      (groups[island] ?? groups[beside] ?? own).push(shape);
    }
    groups.push(own);
  }
  return [...groups.map(reachable).filter(({ length }) => length > 0).map(obstacleOf), ...stopObstacles(plan)];
}
