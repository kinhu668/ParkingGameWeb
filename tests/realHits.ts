// 測試共用：「看得到的就是撞得到的」。把一關畫出來的實體切成車身高度與路緣高度兩層，畫到格子上；
// 再讓車從起點開到每一個開得到的位置與方向，找出每一個「再過去一點就碰到」的地方，跟格子比。
import { Group, InstancedMesh, Matrix4, Vector3, type Mesh } from 'three';
import { ftToM, mToFt } from '../src/core/units';
import type { GroundVector } from '../src/core/heading';
import type { Outline } from '../src/core/outline';
import { place, shapesOf, vehicleWithin, type Obstacle } from '../src/level/collision';
import type { LevelDefinition } from '../src/level/levelSchema';
import { createSiteGround } from '../src/props/siteGround';
import type { QualitySettings } from '../src/render/quality';
import { sitePlanOf } from '../src/sites';
import type { VehicleState } from '../src/vehicle/bicycleModel';
import { carOf } from '../src/vehicle/playerCars';
import { buildLevelWorld, solidMeshes } from './levelWorld';
import { distanceToShape } from './shapes';

/** 一格多大（英尺）。 */
const CELL_FT = 0.05;
/** 開得到的範圍外面再畫多寬：車頭車尾懸得過去。 */
const MARGIN_FT = 6;

/**
 * 離那裡的地面多高：車身一定碰得到的、保險桿下緣碰不碰得到要看車的（人行道上的矮邊、別台車的下巴）、輪胎碰得到的；
 * 葉子另外放一層；最後是輪子底下不該有的：人行道、花圃的地面。
 */
const BANDS_FT = { body: [0.75, 4], skirt: [0.5, 0.75], low: [0.12, 0.5], leaves: [0.5, 4], raised: [0.4, 1] } as const;
type Layer = keyof typeof BANDS_FT;

/** 車開得過去的：葉子、草、花。 */
const SOFT = /foliage|leaves|grass|mulch|shrub|hedge|flower|bush|vine|plant/i;
/** 地面自己的網格：solidMeshes 不包含的。 */
const GROUND = new Set(['sitePavement', 'sitePaintedCurbs', 'siteFittings']);

export interface Seen {
  /** (x, z) 這一格（英尺）是哪一個網格；沒有東西是空字串。 */
  at(layer: Layer, x: number, z: number): string;
  /** (x, z) 離最近的東西多遠；rangeFt 以內沒有就是 Infinity。 */
  distance(layers: readonly Layer[], x: number, z: number, rangeFt: number): number;
}

type Point3 = readonly [x: number, y: number, z: number];

/** 多邊形留下高度在 limit 以上（above）或以下的部分。 */
function clip(polygon: readonly Point3[], limit: number, above: boolean): Point3[] {
  const inside = (y: number): boolean => (above ? y >= limit : y <= limit);
  return polygon.flatMap((from, index) => {
    const to = polygon[(index + 1) % polygon.length] ?? from;
    const kept: Point3[] = inside(from[1]) ? [from] : [];
    if (inside(from[1]) !== inside(to[1])) {
      const t = (limit - from[1]) / (to[1] - from[1]);
      kept.push([from[0] + (to[0] - from[0]) * t, limit, from[2] + (to[2] - from[2]) * t]);
    }
    return kept;
  });
}

/** 立面（輪胎會頂到的）；斜坡與車道兩側的斜翼輪胎開得上去。 */
function isSteep([a, b, c]: readonly Point3[]): boolean {
  if (a === undefined || b === undefined || c === undefined) {
    return false;
  }
  const [ux, uy, uz, vx, vy, vz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2], c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const [x, y, z] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
  return Math.abs(y) < Math.hypot(x, z);
}

/** 把一關看得到的實體畫到格子上。 */
export function seenIn(level: LevelDefinition, quality: QualitySettings): Seen {
  const { boundsFt } = level;
  if (boundsFt === undefined) {
    throw new Error(`${level.id} 沒有 bounds`);
  }
  const [x0, z0] = [boundsFt.minXFt - MARGIN_FT, boundsFt.minZFt - MARGIN_FT];
  const columns = Math.ceil((boundsFt.maxXFt + MARGIN_FT - x0) / CELL_FT);
  const rows = Math.ceil((boundsFt.maxZFt + MARGIN_FT - z0) / CELL_FT);
  const cells = (): Uint16Array => new Uint16Array(columns * rows);
  const layers: Readonly<Record<Layer, Uint16Array>> = { body: cells(), skirt: cells(), low: cells(), leaves: cells(), raised: cells() };
  const world = buildLevelWorld(level, quality);
  const plan = sitePlanOf(level);
  if (plan !== undefined) {
    world.add(createSiteGround(plan, quality.props.meshDetail, new Group()));
    world.updateMatrixWorld(true);
  }
  const split = level.layout.terrain?.split;
  const floorFt = split === undefined ? (): number => 0 : (x: number, z: number): number => mToFt(split.ground.heightAt(ftToM(x), ftToM(z)));
  const names = [''];
  const paint = (layer: Layer, id: number, polygon: readonly Point3[]): void => {
    const painted = layers[layer];
    const mark = (column: number, row: number): void => {
      if (column >= 0 && row >= 0 && column < columns && row < rows) {
        painted[row * columns + column] ||= id;
      }
    };
    polygon.forEach((from, index) => {
      const to = polygon[(index + 1) % polygon.length] ?? from;
      const steps = Math.max(1, Math.ceil(Math.hypot(to[0] - from[0], to[2] - from[2]) / (CELL_FT * 0.7)));
      for (let step = 0; step <= steps; step += 1) {
        mark(Math.floor((from[0] + ((to[0] - from[0]) * step) / steps - x0) / CELL_FT), Math.floor((from[2] + ((to[2] - from[2]) * step) / steps - z0) / CELL_FT));
      }
    });
    const zs = polygon.map(([, , z]) => z);
    const last = Math.min(rows - 1, Math.floor((Math.max(...zs) - z0) / CELL_FT - 0.5));
    for (let row = Math.max(0, Math.ceil((Math.min(...zs) - z0) / CELL_FT - 0.5)); row <= last; row += 1) {
      const z = z0 + (row + 0.5) * CELL_FT;
      let [from, to] = [Infinity, -Infinity];
      polygon.forEach((a, index) => {
        const b = polygon[(index + 1) % polygon.length] ?? a;
        if (a[2] <= z !== b[2] <= z) {
          const x = a[0] + ((b[0] - a[0]) * (z - a[2])) / (b[2] - a[2]);
          [from, to] = [Math.min(from, x), Math.max(to, x)];
        }
      });
      for (let column = Math.max(0, Math.floor((from - x0) / CELL_FT)); column <= Math.min(columns - 1, Math.floor((to - x0) / CELL_FT)); column += 1) {
        mark(column, row);
      }
    }
  };
  const meshes = new Set<Mesh>(solidMeshes(world));
  world.traverse((object) => {
    if (GROUND.has(object.name)) {
      meshes.add(object as Mesh);
    }
  });
  const [matrix, own, corners] = [new Matrix4(), new Matrix4(), [new Vector3(), new Vector3(), new Vector3()]];
  for (const mesh of meshes) {
    let named: { readonly name: string; readonly parent: unknown } = mesh;
    while (named.name === '' && named.parent !== null) {
      named = named.parent as typeof named;
    }
    const soft = SOFT.test(named.name);
    const id = names.push(named.name) - 1;
    const position = mesh.geometry.getAttribute('position');
    const index = mesh.geometry.getIndex();
    for (let copy = 0; copy < (mesh instanceof InstancedMesh ? mesh.count : 1); copy += 1) {
      matrix.copy(mesh.matrixWorld);
      if (mesh instanceof InstancedMesh) {
        mesh.getMatrixAt(copy, own);
        matrix.multiply(own);
      }
      for (let start = 0; start < (index?.count ?? position.count); start += 3) {
        corners.forEach((corner, offset) => corner.fromBufferAttribute(position, index === null ? start + offset : index.getX(start + offset)).applyMatrix4(matrix));
        const xs = corners.map(({ x }) => mToFt(x)) as [number, number, number];
        const zs = corners.map(({ z }) => mToFt(z)) as [number, number, number];
        const [west, east, north, south] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
        if (east < x0 || west > x0 + columns * CELL_FT || south < z0 || north > z0 + rows * CELL_FT) {
          continue;
        }
        // 每個角各量各的地面（坡道是斜的）；往三角形的中間靠一點點，才不會量到斷面的另一邊。
        const [middleX, middleZ] = [(xs[0] + xs[1] + xs[2]) / 3, (zs[0] + zs[1] + zs[2]) / 3];
        const triangle = corners.map(({ x, y, z }): Point3 => {
          const [at, along] = [mToFt(x), mToFt(z)];
          return [at, mToFt(y) - floorFt(at + (middleX - at) * 0.01, along + (middleZ - along) * 0.01), along];
        });
        const wanted: readonly Layer[] = soft ? ['leaves'] : isSteep(triangle) ? ['body', 'skirt', 'low'] : ['body', 'skirt', 'raised'];
        for (const layer of wanted) {
          const [from, to] = BANDS_FT[layer];
          const cut = clip(clip(triangle, from, true), to, false);
          if (cut.length > 0) {
            paint(layer, id, cut);
          }
        }
      }
    }
  }
  const cellOf = (x: number, z: number): readonly [column: number, row: number] => [Math.floor((x - x0) / CELL_FT), Math.floor((z - z0) / CELL_FT)];
  const cellAt = (layer: Layer, column: number, row: number): number =>
    column < 0 || row < 0 || column >= columns || row >= rows ? 0 : (layers[layer][row * columns + column] ?? 0);
  return {
    at: (layer, x, z) => names[cellAt(layer, ...cellOf(x, z))] ?? '',
    distance(wanted, x, z, rangeFt) {
      const [column, row] = cellOf(x, z);
      const steps = Math.ceil(rangeFt / CELL_FT);
      let nearest = Infinity;
      for (let right = -steps; right <= steps; right += 1) {
        for (let down = -steps; down <= steps; down += 1) {
          const away = Math.hypot(right, down) * CELL_FT;
          if (away <= rangeFt && away < nearest && wanted.some((layer) => cellAt(layer, column + right, row + down) !== 0)) {
            nearest = away;
          }
        }
      }
      return nearest;
    },
  };
}

/** 車從起點開得到的每一個位置：每 STEP_FT 一格、每 TURN 一個方向，一格一格往旁邊找。 */
const STEP_FT = 1;
const TURNS = 16;
/** 兩格之間再切幾小步：輪胎很窄，一步太大會跳過路緣那條線。平移、轉向。 */
const SUBSTEPS = { shift: 3, turn: 9 } as const;

/** 從一格走到旁邊那一格（平移 1 ft、原地轉 22.5 度），車身上的點最多移動這麼遠。 */
const REACH_M = ftToM(3.3);

/** 再往前一點點就會碰到 obstacles[index] 的位置，與還沒碰到的那一刻。 */
export interface Contact {
  readonly index: number;
  readonly free: VehicleState;
  readonly touching: VehicleState;
}

/** @param visit 每一個開得到的位置（沒有碰到任何東西） */
export function drive(level: LevelDefinition, visit: (pose: VehicleState) => void, touch: (contact: Contact) => void): number {
  const { startState, obstacles = [] } = level.layout;
  const { boundsFt } = level;
  if (boundsFt === undefined) {
    throw new Error(`${level.id} 沒有 bounds`);
  }
  const span = Math.ceil(Math.max(boundsFt.maxXFt - boundsFt.minXFt, boundsFt.maxZFt - boundsFt.minZFt) / STEP_FT) + 12;
  const poseOf = (column: number, row: number, turn: number): VehicleState => ({
    ...startState,
    x: startState.x + ftToM(column * STEP_FT),
    z: startState.z + ftToM(row * STEP_FT),
    headingRad: startState.headingRad + (turn * 2 * Math.PI) / TURNS,
  });
  const between = (from: VehicleState, to: VehicleState, t: number): VehicleState => ({
    ...from,
    x: from.x + (to.x - from.x) * t,
    z: from.z + (to.z - from.z) * t,
    headingRad: from.headingRad + (to.headingRad - from.headingRad) * t,
  });
  const width = 2 * span + 1;
  const seen = new Uint8Array(width * width * TURNS);
  const keyOf = (column: number, row: number, turn: number): number => ((row + span) * width + column + span) * TURNS + turn;
  seen[keyOf(0, 0, 0)] = 1;
  const queue: (readonly [number, number, number])[] = [[0, 0, 0]];
  for (const [column, row, turn] of queue) {
    const pose = poseOf(column, row, turn);
    visit(pose);
    // 只跟附近的比：空曠的地方一下子就走完。
    const near = obstacles.flatMap((obstacle, index) => (vehicleWithin(pose, obstacle, REACH_M) ? [index] : []));
    const hitsAt = (at: VehicleState): number[] => near.filter((index) => vehicleWithin(at, obstacles[index] as Obstacle, 0));
    for (const [right, down, around] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]] as const) {
      const next = [column + right, row + down, (turn + around + TURNS) % TURNS] as const;
      if (Math.abs(next[0]) > span || Math.abs(next[1]) > span || seen[keyOf(...next)] === 1) {
        continue;
      }
      const goal = around === 0 ? poseOf(...next) : { ...pose, headingRad: pose.headingRad + (around * 2 * Math.PI) / TURNS };
      const substeps = near.length === 0 ? 0 : around === 0 ? SUBSTEPS.shift : SUBSTEPS.turn;
      let free = 0;
      let blocked = 0;
      for (let step = 1; step <= substeps && blocked === 0; step += 1) {
        if (hitsAt(between(pose, goal, step / substeps)).length > 0) {
          blocked = step / substeps;
        } else {
          free = step / substeps;
        }
      }
      if (blocked === 0) {
        seen[keyOf(...next)] = 1;
        queue.push(next);
        continue;
      }
      for (let round = 0; round < 6; round += 1) {
        const middle = (free + blocked) / 2;
        if (hitsAt(between(pose, goal, middle)).length > 0) {
          blocked = middle;
        } else {
          free = middle;
        }
      }
      const touching = between(pose, goal, blocked);
      for (const index of hitsAt(touching)) {
        touch({ index, free: between(pose, goal, free), touching });
      }
    }
  }
  return queue.length;
}

/** 基地自己的路緣與鋪面：畫的與算碰撞的是同一條線（sites/curbRuns.ts），埋在地裡看不到的背面也會畫到格子上，不比。 */
const OWN_CURBS = new Set(['sitePavement', 'sitePaintedCurbs', 'siteFittings', 'siteCurbs']);

/**
 * 剛碰到的那一刻，車碰到障礙物的地方離最近一個看得到的東西多遠（英尺）；rangeFt 以內都沒有就是 Infinity。
 * 一起碰到好幾塊（路緣與島上的柱子），每一塊都要看得到：回傳差最多的那一塊。
 * onSlats：墊在矮棧板上的貨，露出來的棧板邊也算看得到。
 */
export function gapAt(pose: VehicleState, obstacle: Obstacle, seen: Seen, rangeFt: number, onSlats = false): number {
  const { bodyM, tiresM, bodyRadiusM } = carOf(pose);
  const touching = ftToM(0.1);
  const [body, tires] = [[bodyM], tiresM].map((outlines) =>
    outlines.map((outline) => {
      const part = place(outline, pose);
      return { part, edge: edgePointsM(part) };
    }),
  );
  const gaps = shapesOf(obstacle).flatMap(({ points, x, z, radiusM, low }) => {
    if (Math.hypot(pose.x - x, pose.z - z) >= radiusM + bodyRadiusM + touching) {
      return [];
    }
    const layers: readonly Layer[] = low === true ? ['low'] : ['body', 'skirt', 'leaves', ...(onSlats ? (['low'] as const) : [])];
    // 沿著車的邊每 0.1 ft 一點，加上障礙物自己的角：貼在一起的那些點。
    const contacts = ((low === true ? tires : body) ?? []).flatMap(({ part, edge }) => [
      ...edge.filter((point) => Math.hypot(point.x - x, point.z - z) < radiusM + touching && distanceToShape(point, points) < touching),
      ...points.filter((corner) => distanceToShape(corner, part) < touching),
    ]);
    const nearest = (gap: number, { x: atX, z: atZ }: GroundVector): number => Math.min(gap, seen.distance(layers, mToFt(atX), mToFt(atZ), Math.min(gap, rangeFt)));
    return contacts.length === 0 ? [] : [contacts.reduce(nearest, Infinity)];
  });
  return gaps.length === 0 ? Infinity : Math.max(...gaps);
}

export interface Overlap extends GroundVector {
  readonly name: string;
}

/** 車身與輪胎（往內縮 insetFt）的邊上壓到的、看得到的東西，或輪子正中間底下的人行道：第一個的網格名字與位置（英尺）；沒有就是 undefined。 */
export function overlapIn(level: LevelDefinition, seen: Seen, insetFt: number): (pose: VehicleState) => Overlap | undefined {
  const { bodyM, tiresM } = carOf(level.layout.startState);
  const probes = [
    ...edgePointsM(asGround(shrunk(bodyM, insetFt))).map((at) => ({ at, layer: 'body' as const })),
    ...tiresM.flatMap((tire) => edgePointsM(asGround(shrunk(tire, insetFt)))).map((at) => ({ at, layer: 'low' as const })),
    ...tiresM.flatMap((tire) => asGround(shrunk(tire, Infinity)).slice(0, 1)).map((at) => ({ at, layer: 'raised' as const })),
  ];
  return (pose) => {
    const [sin, cos] = [Math.sin(pose.headingRad), Math.cos(pose.headingRad)];
    for (const { at, layer } of probes) {
      // at.x 往右、at.z 往前。
      const [x, z] = [mToFt(pose.x + at.x * cos + at.z * sin), mToFt(pose.z + at.x * sin - at.z * cos)];
      const name = seen.at(layer, x, z);
      if (name !== '' && (layer === 'raised' || !OWN_CURBS.has(name))) {
        return { name: { body: name, low: `${name}（輪胎）`, raised: `${name}（輪子開上去了）` }[layer], x, z };
      }
    }
    return undefined;
  };
}

const asGround = (outline: Outline): GroundVector[] => outline.map(([x, z]) => ({ x, z }));

/** 往中間縮 insetFt。 */
function shrunk(outline: Outline, insetFt: number): Outline {
  const [right, ahead] = [0, 1].map((axis) => (Math.min(...outline.map((corner) => corner[axis] ?? 0)) + Math.max(...outline.map((corner) => corner[axis] ?? 0))) / 2) as [number, number];
  const inset = ftToM(insetFt);
  const towards = (value: number, middle: number): number => value - Math.sign(value - middle) * Math.min(inset, Math.abs(value - middle));
  return outline.map(([u, w]) => [towards(u, right), towards(w, ahead)] as const);
}

/** 沿著一塊外形的邊，每 0.1 ft 一點。 */
function edgePointsM(corners: readonly GroundVector[]): GroundVector[] {
  return corners.flatMap((from, index) => {
    const to = corners[(index + 1) % corners.length] ?? from;
    const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / ftToM(0.1)));
    return Array.from({ length: steps }, (_, step) => ({ x: from.x + ((to.x - from.x) * step) / steps, z: from.z + ((to.z - from.z) * step) / steps }));
  });
}
