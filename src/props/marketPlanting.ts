// 樣板關 1-1 的植栽：花圃裡的矮灌木、基地外圍的一圈遠樹。葉子的做法與樹冠相同（foliage.ts），位置照基地平面圖排。
// 單位是英尺，最後才換成公尺。純視覺：全部在路緣後面。
import {
  Color,
  Group,
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
  Quaternion,
  Vector3,
  type BufferGeometry,
  type Material,
} from 'three';
import { createRng, type Rng } from '../core/rng';
import { ftToM } from '../core/units';
import { DRAW_ORDER } from '../render/drawOrder';
import type { VehicleDetail } from '../render/quality';
import { LOT_PROPS_CONFIG as LOT } from '../render/renderConfig';
import { FINE_LEAVES, SHRUB_COLORS, TREE_COLORS, createBranchedTrunk, createLeafCluster, createLeafMaterial, createShrub, finishLeaves } from './foliage';
import { LOT_CENTERS_FT, MARKET_FT as M, type PointFt } from './marketPlan';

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

/** 入口的店名矮牌占的地方（一整條）：不種灌木。 */
const MONUMENT_SIGN: readonly PointFt[] = [18.4, 20.4, 22.4, 24.4, 26.4].map((x) => ({ x, z: 51.6 }));

/** 一排灌木：沿著直線，每隔 step 一叢，隨意歪一點、缺幾叢。 */
function hedge(rng: Rng, from: readonly [number, number], to: readonly [number, number], step: number, size: number, keepClear: readonly PointFt[]): Plant[] {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const count = Math.max(1, Math.round(length / step));
  const plants: Plant[] = [];
  for (let index = 0; index <= count; index += 1) {
    const t = index / count;
    const x = from[0] + (to[0] - from[0]) * t + (rng() - 0.5) * 0.7;
    const z = from[1] + (to[1] - from[1]) * t + (rng() - 0.5) * 0.7;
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

/** 花圃裡全部的灌木。離停著的車頭至少 2 ft，離路緣背面至少 1.2 ft。 */
function shrubs(rng: Rng, keepClear: readonly PointFt[]): Plant[] {
  const rows: Plant[] = [];
  const row = (x0: number, z0: number, x1: number, z1: number, step: number, size: number): void => {
    rows.push(...hedge(rng, [x0, z0], [x1, z1], step, size, keepClear));
  };
  // 停車場之間的綠帶：西邊兩排、步道旁一排。
  row(-36.8, -50, -36.8, 28, 3.7, 3.2);
  row(-32.3, -48, -32.3, 30, 4.1, 2.9);
  row(38.6, -50, 38.6, 30, 3.5, 2.9);
  for (const lot of LOT_CENTERS_FT) {
    for (const side of [-1, 1] as const) {
      // 開口兩旁的花圃：沿著人行道一排、沿著車格一排、轉角再補一叢。
      const inner = lot + side * (M.throatHalf + 4.4);
      const outer = lot + side * (side === 1 && lot === 0 ? 27.5 : 29);
      row(inner + side * 2.6, 51.8, outer, 51.8, 3.2, 3);
      row(inner + side * 4.4, 48.6, outer - side * 1.4, 48.6, 3.4, 2.6);
      row(inner, 36.2, outer, 36.2, 3.3, 3);
      row(inner - side * 1.2, 39.4, inner - side * 1.2, 48.4, 3.1, 2.7);
    }
  }
  // 最外側的兩條綠帶。
  for (const x of [-108, -102, 104, 110]) {
    row(x, -50, x, 29, 6.2, 3.4);
  }
  // 分隔島：矮的，擋不到後面的鏡頭。
  row(-230, 85.5, 230, 85.5, 4.4, 2);
  return rows;
}

/** 基地外圍的遠樹：西、東兩側各兩排、對街一排、店面後面幾棵高的。 */
function backdropTrees(rng: Rng): Plant[] {
  const trees: Plant[] = [];
  const line = (x0: number, z0: number, x1: number, z1: number, count: number, width: number, height: number): void => {
    for (let index = 0; index < count; index += 1) {
      const t = (index + 0.5) / count;
      const scale = 0.8 + 0.45 * rng();
      trees.push({
        x: x0 + (x1 - x0) * t + (rng() - 0.5) * 7,
        z: z0 + (z1 - z0) * t + (rng() - 0.5) * 7,
        width: width * scale,
        height: height * scale,
        color: new Color(TREE_COLORS[Math.floor(rng() * TREE_COLORS.length)] ?? 0x4f6b30).lerp(FAR_GREEN, 0.45),
      });
    }
  };
  line(-123, -120, -123, 48, 9, 22, 27);
  line(-143, -110, -143, 40, 7, 26, 33);
  line(126, -120, 126, 48, 9, 22, 27);
  line(147, -110, 147, 40, 7, 26, 33);
  line(-190, 121, 190, 121, 13, 20, 24);
  line(-120, -128, 120, -128, 9, 27, 41);
  return trees;
}

/** 天邊的樹林：繞基地一圈，一棵挨著一棵，枝葉垂到地上；地平線才不是空的。 */
function farWoods(rng: Rng): Plant[] {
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
  });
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

/**
 * 灌木與遠樹（停車場裡的樹在擺設佈局裡，lotProps.ts）。
 * @param keepClear 花圃裡的樹與燈桿：旁邊不種灌木
 */
export function createMarketPlanting(detail: VehicleDetail, keepClear: readonly PointFt[]): Group {
  const leaves = createLeafMaterial(FINE_LEAVES, detail === 'low');
  const group = new Group();
  group.name = 'marketPlanting';
  const rng = createRng(PLANTING_SEED);
  const bushes = shrubs(rng, [...MONUMENT_SIGN, ...keepClear]).filter((_, index) => detail === 'high' || index % 2 === 0);
  const trees = backdropTrees(rng);
  const woods = farWoods(rng);

  const bush = instances(createShrub(detail), leaves, bushes, 'shrubs', (plant, turn) => standing(plant, turn, 0.42, 0.6, 0.4));
  const crowns = instances(
    createLeafCluster(createRng(CROWN_SEED), detail === 'high' ? { cards: 620, cardSize: 0.27, clumps: 14 } : { cards: 210, cardSize: 0.44, clumps: 10 }),
    leaves,
    trees,
    'backdropCrowns',
    (plant, turn) => standing(plant, turn, 0.62, 0.42, 0),
  );
  const horizon = instances(
    createLeafCluster(createRng(WOODS_SEED), detail === 'high' ? { cards: 300, cardSize: 0.36, clumps: 14 } : { cards: 90, cardSize: 0.6, clumps: 8 }),
    leaves,
    woods,
    'farWoods',
    (plant, turn) => standing(plant, turn, 0.46, 0.56, 0),
  );
  for (const [mesh, plants, solidRadius] of [[bush, bushes, 0.6], [crowns, trees, 0.78], [horizon, woods, 0.78]] as const) {
    plants.forEach((plant, index) => mesh.setColorAt(index, plant.color));
    finishLeaves(mesh, solidRadius);
  }
  const trunks = instances(
    createBranchedTrunk(),
    new MeshStandardMaterial({ color: LOT.trunkColor, roughness: 0.95 }),
    trees,
    'backdropTrunks',
    (plant, turn) =>
      new Matrix4().compose(
        new Vector3(ftToM(plant.x), 0, ftToM(plant.z)),
        new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), turn),
        new Vector3(ftToM(0.6), ftToM(plant.height * 0.5), ftToM(0.6)),
      ),
  );
  // 遠樹都在陰影貼圖的範圍外。
  crowns.castShadow = false;
  horizon.castShadow = false;
  horizon.renderOrder = DRAW_ORDER.backdrop;
  group.add(bush, crowns, trunks, horizon);
  return group;
}
