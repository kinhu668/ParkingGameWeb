// 基地的植栽：花圃裡的矮灌木、外圍的遠樹、天邊的一圈樹林。葉子的做法與樹冠相同（foliage.ts），位置來自基地資料
// （src/sites/）。單位是英尺，最後才換成公尺。純視覺：全部在路緣後面。
import {
  Color,
  Group,
  InstancedMesh,
  Matrix4,
  Quaternion,
  Vector3,
  type BufferGeometry,
  type Material,
} from 'three';
import { createRng, type Rng } from '../core/rng';
import { ftToM } from '../core/units';
import { DRAW_ORDER } from '../render/drawOrder';
import type { VehicleDetail } from '../render/quality';
import type { HedgePlan, PointFt, SitePlan, TreeLinePlan } from '../sites/sitePlan';
import { FINE_LEAVES, SHRUB_COLORS, TREE_COLORS, createLeafMaterial, createShrub, finishLeaves } from './foliage';
import { medianHedges } from './siteStreet';
import { growGrove, growTree, type TreeKind, type TreeSize } from './treeGrowth';
import { KIND_COLORS, SPRIGS, crownGeometry, type CrownFinish } from './treeLeaves';
import { createTreeBark, woodGeometry, type WoodFinish } from './treeWood';

const PLANTING_SEED = 0x5eed;
const CROWN_SEED = 0x7ee6;
const WOODS_SEED = 0x7ee7;

/** 一叢（一棵）：中心、寬、高（英尺）、顏色深淺。 */
interface Plant {
  readonly x: number;
  readonly z: number;
  readonly width: number;
  readonly height: number;
  readonly color: Color;
}

/** 外圍的樹比近處的暗而沉；天邊的樹隔著一層空氣，偏藍、偏灰。 */
const FAR_GREEN = new Color(0x35502c);
const WOODS_HAZE = new Color(0x5a7078);

/** 一排灌木：沿著直線，每隔 step 一叢，隨意歪一點、缺幾叢。 */
function hedge(rng: Rng, { line: [x0, z0, x1, z1], step, size }: HedgePlan, keepClear: readonly PointFt[]): Plant[] {
  const length = Math.hypot(x1 - x0, z1 - z0);
  const count = Math.max(1, Math.round(length / step));
  const plants: Plant[] = [];
  for (let index = 0; index <= count; index += 1) {
    const t = index / count;
    const x = x0 + (x1 - x0) * t + (rng() - 0.5) * 0.7;
    const z = z0 + (z1 - z0) * t + (rng() - 0.5) * 0.7;
    const width = size * (0.95 + 0.27 * rng());
    const height = width * (0.7 + 0.2 * rng());
    const color = new Color(SHRUB_COLORS[Math.floor(rng() * SHRUB_COLORS.length)] ?? 0x4c6a30);
    const grows = rng() > 0.12;
    if (grows && keepClear.every((point) => Math.hypot(point.x - x, point.z - z) > 1.2 + width / 2)) {
      plants.push({ x, z, width, height, color });
    }
  }
  return plants;
}

/** 基地外圍的一排遠樹。 */
function treeLine(rng: Rng, kind: TreeKind, { line: [x0, z0, x1, z1], count, width, height }: TreeLinePlan): Plant[] {
  return Array.from({ length: count }, (_, index) => {
    const t = (index + 0.5) / count;
    const scale = 0.8 + 0.45 * rng();
    return {
      x: x0 + (x1 - x0) * t + (rng() - 0.5) * 7,
      z: z0 + (z1 - z0) * t + (rng() - 0.5) * 7,
      width: width * scale,
      height: height * scale,
      color: new Color(KIND_COLORS[kind][Math.floor(rng() * KIND_COLORS[kind].length)] ?? 0x4f6b30).lerp(FAR_GREEN, 0.3),
    };
  });
}

/**
 * 天邊的樹林：繞基地一圈，一棵挨著一棵，枝葉垂到地上；地平線才不是空的。斜坡的兩頭讓開：坡底是海灣（hillVista.ts）；
 * 跑道那一邊與海灘的四面也空著（openHorizon）。
 */
function farWoods(rng: Rng, { hill, openHorizon }: SitePlan): Plant[] {
  return Array.from({ length: 92 }, (_, index) => {
    const angle = ((index + 0.6 * rng()) / 92) * 2 * Math.PI;
    const away = 0.93 + 0.14 * rng();
    return {
      x: 345 * away * Math.sin(angle),
      z: 300 * away * Math.cos(angle),
      width: 34 + 16 * rng(),
      height: 27 + 17 * rng(),
      color: new Color(TREE_COLORS[Math.floor(rng() * TREE_COLORS.length)] ?? 0x4f6b30).multiplyScalar(0.55).lerp(WOODS_HAZE, 0.3),
    };
  }).filter(({ x, z }) => (hill === undefined || (x > hill.fromX && x < hill.toX)) && (openHorizon === undefined || (openHorizon === 'north' && z > 0)));
}

function instances<M extends Material>(
  geometry: BufferGeometry,
  material: M,
  plants: readonly Plant[],
  name: string,
  matrix: (plant: Plant, turn: number) => Matrix4,
): InstancedMesh<BufferGeometry, M> {
  const mesh = new InstancedMesh(geometry, material, plants.length);
  plants.forEach((plant, index) => {
    mesh.setMatrixAt(index, matrix(plant, index * 2.399));
  });
  mesh.name = name;
  mesh.receiveShadow = true;
  mesh.renderOrder = DRAW_ORDER.trees;
  return mesh;
}

/** 站在地上的一叢：中心高 centerY（高度的比例），寬與高各自縮放。 */
function standing(plant: Plant, turn: number, centerY: number, halfHeight: number, baseFt: number): Matrix4 {
  return new Matrix4().compose(
    new Vector3(ftToM(plant.x), ftToM(baseFt + plant.height * centerY), ftToM(plant.z)),
    new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), turn),
    new Vector3(ftToM(plant.width / 2), ftToM(plant.height * halfHeight), ftToM(plant.width / 2)),
  );
}

/** 遠樹照這個尺寸（英尺）長，每一棵再縮放。 */
const FAR_TREE: TreeSize = { radius: 12, height: 32, base: 0.24, girth: 0.55 };
const FAR_FINISH: Readonly<Record<VehicleDetail, { readonly crown: CrownFinish; readonly wood: WoodFinish; readonly grove: CrownFinish }>> = {
  high: { crown: { cards: 620, cardSize: 0.3 }, wood: { sides: [6, 4, 3, 0], stride: 2 }, grove: { cards: 300, cardSize: 0.36 } },
  low: { crown: { cards: 200, cardSize: 0.5 }, wood: { sides: [5, 3, 0, 0], stride: 3 }, grove: { cards: 90, cardSize: 0.6 } },
};

/** 一棵遠樹：腳在地上，照寬與高縮放。 */
function farTreeMatrix({ x, z, width, height }: Plant, turn: number): Matrix4 {
  const wide = width / 2 / FAR_TREE.radius;
  return new Matrix4().compose(
    new Vector3(ftToM(x), 0, ftToM(z)),
    new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), turn),
    new Vector3(wide, height / FAR_TREE.height, wide).multiplyScalar(ftToM(1)),
  );
}

/**
 * 灌木與遠樹（停車場裡的樹在擺設佈局裡，lotProps.ts）。
 * @param keepClear 花圃裡的樹與燈桿：旁邊不種灌木
 */
export function createSitePlanting(plan: SitePlan, detail: VehicleDetail, keepClear: readonly PointFt[]): Group {
  const leaves = createLeafMaterial(FINE_LEAVES, detail === 'low');
  const group = new Group();
  group.name = 'sitePlanting';
  const rng = createRng(PLANTING_SEED);
  // 店名矮牌占一整條，底下也不種。
  const { monument, treeKind = 'round' } = plan;
  const clear = [...(monument === null ? [] : [-4, -2, 0, 2, 4].map((dx) => ({ x: monument.x + dx, z: monument.z }))), ...keepClear];
  const bushes = [...plan.hedges, ...(plan.street === null ? [] : medianHedges(plan.street))]
    .flatMap((row) => hedge(rng, row, clear))
    .filter((_, index) => detail === 'high' || index % 2 === 0);
  const trees = plan.treeLines.flatMap((line) => treeLine(rng, treeKind, line));
  const woods = farWoods(rng, plan);

  const bush = instances(createShrub(detail), leaves, bushes, 'shrubs', (plant, turn) => standing(plant, turn, 0.42, 0.6, 0.4));
  const finish = FAR_FINISH[detail];
  // 外圍的樹跟這一關近處的同一種，只長一個樣子，各自轉向與縮放。
  const tree = growTree(CROWN_SEED, treeKind, FAR_TREE);
  const sprigs = createLeafMaterial(SPRIGS[treeKind], detail === 'low');
  const crowns = instances(crownGeometry(CROWN_SEED, treeKind, tree, finish.crown), sprigs, trees, 'backdropCrowns', farTreeMatrix);
  const horizon = instances(crownGeometry(WOODS_SEED, 'round', growGrove(WOODS_SEED), finish.grove), leaves, woods, 'farWoods', (plant, turn) => standing(plant, turn, 0, 1, 0));
  for (const [mesh, plants] of [[bush, bushes], [crowns, trees], [horizon, woods]] as const) {
    plants.forEach((plant, index) => mesh.setColorAt(index, plant.color));
    finishLeaves(mesh);
  }
  const trunks = instances(woodGeometry(tree.boughs, finish.wood), createTreeBark(treeKind, 'low'), trees, 'backdropTrunks', farTreeMatrix);
  // 遠樹都在陰影貼圖的範圍外。
  crowns.castShadow = false;
  horizon.castShadow = false;
  horizon.renderOrder = DRAW_ORDER.backdrop;
  group.add(bush, crowns, trunks, horizon);
  return group;
}
