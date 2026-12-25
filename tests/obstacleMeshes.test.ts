// 障礙物模型：每個碰撞盒都有一個模型，模型外框的底面就是碰撞盒（看到的就是會撞到的）；
// 停放車輛交給 createParkedCars；邊界的內緣貼齊可行駛範圍；每一種都不是單色方塊。
import { Box3, Color, Group, InstancedMesh, Matrix4, Vector3, type Object3D } from 'three';
import { describe, expect, test } from 'vitest';
import { forward, right } from '../src/core/heading';
import { degToRad, ftToM, mToFt } from '../src/core/units';
import { obbCorners, obbFromFt, obbsOverlap, type Obb } from '../src/level/collision';
import { PROP_SIGNS } from '../src/level/environmentSigns';
import { LEVELS, levelById } from '../src/level/levelCatalog';
import type { LevelDefinition } from '../src/level/levelSchema';
import { OBSTACLE_DEFAULT_SIZE_FT, OBSTACLE_TYPES } from '../src/level/obstacleTypes';
import {
  BOUNDS_STYLES,
  WALL_STYLES,
  boundsVisualBoxesFt,
  createObstacleGeometry,
  createObstacleMeshes,
  createObstacleShowcase,
  type ModelObstacleType,
} from '../src/props/obstacleMeshes';
import { CLEARANCE_POST_TOP_FT } from '../src/props/clearanceBar';
import { GARAGE_CUT } from '../src/props/garageColumn';
import { cameraBlockerBoxesOf, occludersOf } from '../src/props/occluders';
import { GARAGE_CONFIG } from '../src/render/renderConfig';
import { SHOWCASE_IDS, createShowcaseObject } from '../src/render/showcase';
import { sitePlanOf } from '../src/sites';
import { CAR_MODEL_DIMS_FT } from '../src/vehicle/carModels';

function requireLevel(id: string): LevelDefinition {
  const level = levelById(id);
  if (level === undefined) {
    throw new Error(`找不到 ${id}`);
  }
  return level;
}

/** 這個實例的模型外框底面四個角（世界座標），順序與 obbCorners 相同：前左、前右、後右、後左。 */
function footprintCorners(mesh: InstancedMesh, instance: number): Vector3[] {
  mesh.geometry.computeBoundingBox();
  const box = mesh.geometry.boundingBox ?? new Box3();
  const matrix = new Matrix4();
  mesh.getMatrixAt(instance, matrix);
  return [
    new Vector3(box.min.x, box.min.y, box.min.z),
    new Vector3(box.max.x, box.min.y, box.min.z),
    new Vector3(box.max.x, box.min.y, box.max.z),
    new Vector3(box.min.x, box.min.y, box.max.z),
  ].map((corner) => corner.applyMatrix4(matrix));
}

function expectFootprintMatches(corners: readonly Vector3[], box: Obb): void {
  const expected = obbCorners(box);
  corners.forEach((corner, index) => {
    expect(corner.x).toBeCloseTo(expected[index]?.x ?? NaN, 4);
    expect(corner.z).toBeCloseTo(expected[index]?.z ?? NaN, 4);
    // 實例矩陣是 32 位元浮點數，所以比到 0.1 公釐。立在地面上（輪子、底座可以低到地面，不會埋進去超過 1 公分）。
    expect(Math.abs(corner.y)).toBeLessThan(0.01);
  });
}

const MODEL_TYPES = OBSTACLE_TYPES.filter((type): type is ModelObstacleType => type !== 'parked_car');

/** 比人高的大型障礙物（柱子、車庫柱、餐車、貨車、救護車、鳳梨立牌）；其餘的都不到 8 ft。 */
const TALL_TYPES: readonly ModelObstacleType[] = [
  'pillar',
  'garage_column',
  'food_truck',
  'delivery_van',
  'ambulance',
  'pineapple_standee',
];

describe('各種障礙物的模型', () => {
  test.each(MODEL_TYPES.filter((type) => type !== 'wall'))('%s：不是一個方塊，底面在地上，有顏色', (type) => {
    const geometry = createObstacleGeometry(type);
    geometry.computeBoundingBox();
    const box = geometry.boundingBox ?? new Box3();
    // 一個方塊是 24 個頂點；花台只有箱子和土，灌木另外種。
    expect(geometry.getAttribute('position').count).toBeGreaterThan(type === 'planter' ? 24 : 24 * 3);
    expect(geometry.getAttribute('color')).toBeDefined();
    expect(Math.abs(box.min.y)).toBeLessThan(0.01);
    expect(mToFt(box.max.y)).toBeGreaterThan(0.3);
    expect(mToFt(box.max.y)).toBeLessThan(TALL_TYPES.includes(type) ? 13 : 8);
  });

  test.each(MODEL_TYPES.filter((type) => type !== 'wall'))(
    '%s：模型本身的外框與預設碰撞盒相差不到 0.25 ft（縮放前就對得上）',
    (type) => {
      const size = OBSTACLE_DEFAULT_SIZE_FT[type];
      const geometry = createObstacleGeometry(type);
      geometry.computeBoundingBox();
      const extent = (geometry.boundingBox ?? new Box3()).getSize(new Vector3());
      expect(Math.abs(mToFt(extent.x) - size.widthFt) / 2).toBeLessThan(0.25);
      expect(Math.abs(mToFt(extent.z) - size.lengthFt) / 2).toBeLessThan(0.25);
      expect(mToFt(extent.x)).toBeGreaterThan(size.widthFt * 0.7);
      expect(mToFt(extent.z)).toBeGreaterThan(size.lengthFt * 0.7);
    },
  );

  test('購物車比推車回收架矮、比交通錐高；郵筒比垃圾桶高', () => {
    const height = (type: ModelObstacleType): number => {
      const geometry = createObstacleGeometry(type);
      geometry.computeBoundingBox();
      return mToFt(geometry.boundingBox?.max.y ?? 0);
    };
    expect(height('shopping_cart')).toBeGreaterThan(height('cone'));
    expect(height('cart_corral')).toBeGreaterThan(height('shopping_cart'));
    expect(height('mailbox')).toBeGreaterThan(height('trash_bin'));
    expect(height('pallet')).toBeLessThan(1);
    expect(height('pallet_stack')).toBeGreaterThan(3);
  });

  test('欄杆的一節：長 8 ft、厚 0.5 ft、高 3.6 ft（行人欄杆的高度，比護柱高、比車頂矮）', () => {
    const geometry = createObstacleGeometry('railing');
    geometry.computeBoundingBox();
    const extent = (geometry.boundingBox ?? new Box3()).getSize(new Vector3());
    expect(mToFt(extent.x)).toBeCloseTo(8, 4);
    expect(mToFt(extent.z)).toBeCloseTo(0.5, 4);
    expect(mToFt(extent.y)).toBeCloseTo(3.6, 4);
    expect(OBSTACLE_DEFAULT_SIZE_FT.railing).toEqual({ widthFt: 8, lengthFt: 0.5 });
  });

  test('安全島：貼著車格的那一條長邊（−X）是素的水泥，面向車道的三邊漆紅', () => {
    const geometry = createObstacleGeometry('lamp_island');
    const position = geometry.getAttribute('position');
    const color = geometry.getAttribute('color');
    const { widthFt, lengthFt } = OBSTACLE_DEFAULT_SIZE_FT.lamp_island;
    const sides = { stall: new Set<boolean>(), aisle: new Set<boolean>() };
    for (let vertex = 0; vertex < position.count; vertex += 1) {
      const x = mToFt(position.getX(vertex));
      const z = Math.abs(mToFt(position.getZ(vertex)));
      const red = color.getX(vertex) > 3 * color.getY(vertex);
      // 路緣正面的底：剛好在外框上。圓弧上的點離外框遠一點，不算。
      if (Math.abs(Math.abs(x) - widthFt / 2) < 1e-4 || Math.abs(z - lengthFt / 2) < 1e-4) {
        sides[x < 0 && z < lengthFt / 2 - 3.5 ? 'stall' : 'aisle'].add(red);
      }
    }
    // 兩段接在同一點上，所以貼著車格的那一邊兩種顏色都有。
    expect(sides.stall).toContain(false);
    expect([...sides.aisle]).toEqual([true]);
  });

  test('關卡裡的安全島：heading 的左手邊貼著車格，其餘三邊面向車道', () => {
    const levels = LEVELS.filter((level) => sitePlanOf(level) === undefined);
    const islands = levels.flatMap(({ id, stallsFt, obstaclesFt }) =>
      obstaclesFt.filter(({ type }) => type === 'lamp_island').map((island) => ({ id, stalls: stallsFt.map(obbFromFt), island })),
    );
    expect(islands).toHaveLength(6);
    for (const { id, stalls, island } of islands) {
      /** 貼著這一邊外側、寬 1 ft 的一條，碰到幾格車格。 */
      const stallsBeside = (sideFt: number, aheadFt: number, widthFt: number, lengthFt: number): number => {
        const turn = degToRad(island.headingDeg);
        const strip = obbFromFt({
          centerXFt: island.centerXFt + right(turn).x * sideFt + forward(turn).x * aheadFt,
          centerZFt: island.centerZFt + right(turn).z * sideFt + forward(turn).z * aheadFt,
          headingDeg: island.headingDeg,
          widthFt,
          lengthFt,
        });
        return stalls.filter((stall) => obbsOverlap(strip, stall)).length;
      };
      const side = island.widthFt / 2 + 0.6;
      const end = island.lengthFt / 2 + 0.6;
      expect(stallsBeside(-side, 0, 1, island.lengthFt - 1), `${id} 左手邊`).toBe(2);
      expect(stallsBeside(side, 0, 1, island.lengthFt), `${id} 右手邊`).toBe(0);
      expect(stallsBeside(0, end, island.widthFt - 1, 1), `${id} 前面`).toBe(0);
      expect(stallsBeside(0, -end, island.widthFt - 1, 1), `${id} 後面`).toBe(0);
    }
  });

  test('`?show=obstacle_<type>` 每一種都登錄了，建得出東西', () => {
    for (const type of OBSTACLE_TYPES) {
      expect(SHOWCASE_IDS).toContain(`obstacle_${type}`);
      const object = createShowcaseObject(`obstacle_${type}`, 'low');
      expect(object).toBeDefined();
      expect(createObstacleShowcase(type, 'low').children.length).toBeGreaterThan(0);
    }
  });
});

/** 有模型的障礙物在 obstaclesFt 裡的索引。 */
function modelIndices(group: Object3D): number[] {
  return group.children.flatMap((child) => {
    const indices: unknown = child.userData.obstacleIndices;
    return Array.isArray(indices) ? indices.filter((index): index is number => typeof index === 'number') : [];
  });
}

describe.each(LEVELS.map((level) => [level.id, level] as const))('%s 的障礙物', (_id, level) => {
  const group = createObstacleMeshes(level, 'low');
  const boxes = level.layout.obstacles ?? [];
  const obstacleCount = level.obstaclesFt.length;

  test('每個障礙物都有模型，一個不多、一個不少', () => {
    const seen = modelIndices(group);
    // 有基地資料的關，花圃與人行道是一整片基地（sites.test.ts）。
    const modelled = level.obstaclesFt.flatMap(({ type }, index) =>
      sitePlanOf(level) !== undefined && type === 'lamp_island' ? [] : [index],
    );
    expect(seen.sort((a, b) => a - b)).toEqual(modelled);
  });

  test('模型外框的底面與碰撞盒重合', () => {
    for (const child of group.children) {
      if (!(child instanceof InstancedMesh) || !child.name.startsWith('obstacle:')) {
        continue;
      }
      const indices = child.userData.obstacleIndices as readonly number[];
      expect(child.count).toBe(indices.length);
      indices.forEach((obstacleIndex, instance) => {
        const box = boxes[obstacleIndex];
        expect(level.obstaclesFt[obstacleIndex]?.type).toBe(child.name.slice('obstacle:'.length));
        if (box !== undefined) {
          expectFootprintMatches(footprintCorners(child, instance), box);
        }
      });
    }
  });

  test('安全島與花台上的灌木都種在自己的外框裡', () => {
    const planted = level.obstaclesFt.filter(({ type }, index) =>
      (type === 'planter' || type === 'lamp_island') && modelIndices(group).includes(index),
    );
    const shrubs = group.children.filter((child) => child.name === 'obstacleShrubs');
    expect(shrubs.length > 0).toBe(planted.length > 0);
    for (const mesh of shrubs) {
      expect(mesh).toBeInstanceOf(InstancedMesh);
      for (let index = 0; mesh instanceof InstancedMesh && index < mesh.count; index += 1) {
        const matrix = new Matrix4();
        mesh.getMatrixAt(index, matrix);
        const at = new Vector3().setFromMatrixPosition(matrix);
        const inside = planted.some((bed) => {
          const turn = degToRad(bed.headingDeg);
          const [dx, dz] = [mToFt(at.x) - bed.centerXFt, mToFt(at.z) - bed.centerZFt];
          const across = Math.abs(dx * right(turn).x + dz * right(turn).z);
          const along = Math.abs(dx * forward(turn).x + dz * forward(turn).z);
          return across < bed.widthFt / 2 - 0.5 && along < bed.lengthFt / 2 - 0.5;
        });
        expect(inside).toBe(true);
      }
    }
  });

  test('安全島照自己的長寬建，不是把別的尺寸拉長：轉角才是真的圓弧', () => {
    for (const child of group.children) {
      if (child instanceof InstancedMesh && child.name === 'obstacle:lamp_island') {
        for (let instance = 0; instance < child.count; instance += 1) {
          const matrix = new Matrix4();
          child.getMatrixAt(instance, matrix);
          const scale = new Vector3().setFromMatrixScale(matrix);
          expect(Math.max(Math.abs(scale.x - 1), Math.abs(scale.z - 1))).toBeLessThan(0.01);
        }
      }
    }
  });

  test('停放車輛：每一台畫成關卡指定的那款車，位置與方向就是碰撞盒，碰撞盒就是那款車的外框', () => {
    const cars = group.children.find((child) => child.name === 'parkedCars');
    const expected = level.obstaclesFt.filter((obstacle) => obstacle.type === 'parked_car').length;
    if (expected === 0) {
      expect(cars).toBeUndefined();
      return;
    }
    expect(cars).toBeInstanceOf(Group);
    const indices = cars?.userData.obstacleIndices as readonly number[];
    expect(indices).toHaveLength(expected);
    /** 每一款的烤漆網格裡已經對過幾台。 */
    const seen = new Map<string, number>();
    for (const obstacleIndex of indices) {
      const obstacle = level.obstaclesFt[obstacleIndex];
      const model = obstacle?.model;
      if (obstacle === undefined || model === undefined) {
        expect.fail('停放車輛要有車款');
      }
      expect([obstacle.widthFt, obstacle.lengthFt]).toEqual([
        CAR_MODEL_DIMS_FT[model].widthFt,
        CAR_MODEL_DIMS_FT[model].lengthFt,
      ]);
      const instance = seen.get(model) ?? 0;
      seen.set(model, instance + 1);
      const box = boxes[obstacleIndex];
      for (const part of ['paint', 'rest']) {
        const mesh = cars?.getObjectByName(`parkedCars:${model}:${part}`);
        if (!(mesh instanceof InstancedMesh)) {
          expect.fail(`找不到 ${model} 的 ${part}`);
        }
        const matrix = new Matrix4();
        mesh.getMatrixAt(instance, matrix);
        const position = new Vector3().setFromMatrixPosition(matrix);
        expect(position.x).toBeCloseTo(box?.x ?? NaN, 5);
        expect(position.z).toBeCloseTo(box?.z ?? NaN, 5);
        // 車頭（本地 −Z）朝碰撞盒的 heading（實例矩陣是 float32：斜停的車只對得到 6 位）。
        const nose = new Vector3(0, 0, -1).transformDirection(matrix);
        expect(nose.x).toBeCloseTo(Math.sin(box?.headingRad ?? NaN), 6);
        expect(nose.z).toBeCloseTo(-Math.cos(box?.headingRad ?? NaN), 6);
      }
    }
    // 每一款的實例數就是這一關那一款有幾台，沒有多畫的車。
    for (const [model, count] of seen) {
      const paint = cars?.getObjectByName(`parkedCars:${model}:paint`);
      expect(paint instanceof InstancedMesh ? paint.count : NaN).toBe(count);
    }
    const drawn = (cars?.children ?? []).reduce(
      (total, child) =>
        total + (child instanceof InstancedMesh && child.name.endsWith(':paint') ? child.count : 0),
      0,
    );
    expect(drawn).toBe(expected);
  });

  test('邊界：四面，內緣貼齊可行駛範圍', () => {
    const bounds = group.children.find((child) => child.name === 'bounds');
    if (level.boundsFt === undefined || sitePlanOf(level) !== undefined) {
      expect(bounds).toBeUndefined();
      return;
    }
    expect(bounds).toBeInstanceOf(InstancedMesh);
    if (!(bounds instanceof InstancedMesh)) {
      return;
    }
    expect(bounds.count).toBe(4);
    const { minXFt, maxXFt, minZFt, maxZFt } = level.boundsFt;
    const inner = [0, 1, 2, 3].map((instance) => footprintCorners(bounds, instance));
    // 順序：北、南、西、東。
    expect(Math.max(...(inner[0] ?? []).map((corner) => corner.z))).toBeCloseTo(ftToM(minZFt), 4);
    expect(Math.min(...(inner[1] ?? []).map((corner) => corner.z))).toBeCloseTo(ftToM(maxZFt), 4);
    expect(Math.max(...(inner[2] ?? []).map((corner) => corner.x))).toBeCloseTo(ftToM(minXFt), 4);
    expect(Math.min(...(inner[3] ?? []).map((corner) => corner.x))).toBeCloseTo(ftToM(maxXFt), 4);
    expect(obstacleCount + 4).toBe(boxes.length);
  });
});

describe('貼在模型上的字', () => {
  /** 一個障礙物（中心 (20, −10) ft）身上的牌子：文字、位置（英尺）、字朝哪個方向（世界座標的單位向量）。 */
  function labelsOf(type: ModelObstacleType, headingDeg: number) {
    const size = OBSTACLE_DEFAULT_SIZE_FT[type];
    if (size === null) {
      throw new Error(`${type} 沒有預設尺寸`);
    }
    const group = createObstacleMeshes({
      obstaclesFt: [{ type, centerXFt: 20, centerZFt: -10, widthFt: size.widthFt, lengthFt: size.lengthFt, headingDeg }],
    });
    return group.children
      .filter((child) => child.name === 'sign')
      .map((sign) => ({
        text: sign.userData.signText as string,
        xFt: mToFt(sign.position.x) - 20,
        yFt: mToFt(sign.position.y),
        zFt: mToFt(sign.position.z) + 10,
        facing: new Vector3(0, 0, 1).applyQuaternion(sign.quaternion),
      }));
  }

  test('餐車：車頂招牌兩面都是虛構的店名，在出餐面（車身右側）那一邊、比車頂高，一面朝外一面朝內', () => {
    // heading 90：車頭朝 +X，右側（出餐面）朝 +Z。
    const labels = labelsOf('food_truck', 90);
    expect(labels.map((label) => label.text)).toEqual([PROP_SIGNS.foodTruck, PROP_SIGNS.foodTruck]);
    const [outer, inner] = labels;
    expect(outer?.zFt).toBeCloseTo(2.37, 4);
    expect(inner?.zFt).toBeCloseTo(2.03, 4);
    for (const label of labels) {
      // 招牌的中心在車身中心後方 1.5 ft（遮陽棚的正上方），高過車頂（10 ft）。
      expect(label.xFt).toBeCloseTo(-1.5, 4);
      expect(label.yFt).toBeGreaterThan(10.5);
    }
    expect(outer?.facing.z).toBeCloseTo(1, 5);
    expect(inner?.facing.z).toBeCloseTo(-1, 5);
    // 牌面在模型的招牌板上：板子比牌面高、比牌面寬。
    const geometry = createObstacleGeometry('food_truck');
    geometry.computeBoundingBox();
    expect(mToFt(geometry.boundingBox?.max.y ?? 0)).toBeGreaterThan(11.15 + 0.65);
  });

  test('貨車：貨廂兩側各一片虛構的字樣，貼在車身外側、字朝車外', () => {
    // heading 0：車頭朝 −Z，右側朝 +X。
    const labels = labelsOf('delivery_van', 0);
    expect(labels.map((label) => label.text)).toEqual([PROP_SIGNS.deliveryVan, PROP_SIGNS.deliveryVan]);
    const [rightSide, leftSide] = labels;
    expect(rightSide?.xFt).toBeCloseTo(3.27, 4);
    expect(leftSide?.xFt).toBeCloseTo(-3.27, 4);
    expect(rightSide?.facing.x).toBeCloseTo(1, 5);
    expect(leftSide?.facing.x).toBeCloseTo(-1, 5);
    for (const label of labels) {
      // 在貨廂上（車身中心後方 3.2 ft）、色帶上方，沒有超出 7 ft 寬的碰撞盒。
      expect(label.zFt).toBeCloseTo(3.2, 4);
      expect(label.yFt).toBeGreaterThan(5);
      expect(Math.abs(label.xFt)).toBeLessThan(OBSTACLE_DEFAULT_SIZE_FT.delivery_van.widthFt / 2);
    }
  });

  test('救護車：車廂兩側各有虛構的單位名稱與編號、車尾有 AMBULANCE，都貼在車皮外、字朝車外', () => {
    // heading 0：車頭朝 −Z，右側朝 +X，車尾朝 +Z。
    const labels = labelsOf('ambulance', 0);
    expect(labels.map((label) => label.text)).toEqual([
      PROP_SIGNS.ambulance,
      PROP_SIGNS.ambulance,
      PROP_SIGNS.ambulanceUnit,
      PROP_SIGNS.ambulanceUnit,
      PROP_SIGNS.ambulanceRear,
    ]);
    expect(labels.map((label) => label.text)).toEqual([
      'MAPLE HOLLOW AMBULANCE',
      'MAPLE HOLLOW AMBULANCE',
      'MEDIC 7',
      'MEDIC 7',
      'AMBULANCE',
    ]);
    const size = OBSTACLE_DEFAULT_SIZE_FT.ambulance;
    const geometry = createObstacleGeometry('ambulance');
    geometry.computeBoundingBox();
    const roofFt = mToFt(geometry.boundingBox?.max.y ?? 0);
    const sides = labels.slice(0, 4);
    sides.forEach((label, index) => {
      // 偶數是右側（+X）、奇數是左側（−X）；貼在醫療艙的車皮外一點點，沒有超出 7 ft 寬的碰撞盒。
      const sign = index % 2 === 0 ? 1 : -1;
      expect(label.xFt * sign).toBeGreaterThan(3.2);
      expect(Math.abs(label.xFt)).toBeLessThan(size.widthFt / 2);
      expect(label.facing.x).toBeCloseTo(sign, 5);
      // 在醫療艙上（車身中心的後方）、色帶上方、車頂以下。
      expect(label.zFt).toBeGreaterThan(0);
      expect(label.yFt).toBeGreaterThan(4.5);
      expect(label.yFt).toBeLessThan(roofFt - 1);
    });
    // 兩側的牌子左右對稱。
    expect(sides[0]?.zFt).toBeCloseTo(sides[1]?.zFt ?? NaN, 5);
    expect(sides[2]?.zFt).toBeCloseTo(sides[3]?.zFt ?? NaN, 5);
    const rear = labels[4];
    expect(rear?.xFt).toBeCloseTo(0, 5);
    expect(rear?.facing.z).toBeCloseTo(1, 5);
    expect(rear?.zFt).toBeGreaterThan(9.5);
    expect(rear?.zFt).toBeLessThan(size.lengthFt / 2);
  });

  test('交通錐、柱子、鳳梨立牌身上沒有字', () => {
    for (const type of ['cone', 'pillar', 'pineapple_standee'] as const) {
      expect(labelsOf(type, 0)).toEqual([]);
    }
  });
});

describe('柱列頂上的橫樑', () => {
  const pillar = OBSTACLE_DEFAULT_SIZE_FT.pillar;
  const pillarAt = (centerXFt: number, centerZFt: number) => ({
    type: 'pillar' as const,
    centerXFt,
    centerZFt,
    widthFt: pillar.widthFt,
    lengthFt: pillar.lengthFt,
    headingDeg: 0,
  });
  /** 每一根樑兩端的位置（英尺，四捨五入到 0.01）與樑身底面的高度（英尺）。 */
  function beamsOf(source: Parameters<typeof createObstacleMeshes>[0]) {
    const beams: { ends: string[]; bottomFt: number }[] = [];
    for (const child of createObstacleMeshes(source, 'low').children) {
      if (!(child instanceof InstancedMesh) || child.name !== 'pillarBeams') {
        continue;
      }
      child.geometry.computeBoundingBox();
      const box = child.geometry.boundingBox ?? new Box3();
      // 樑不比柱頭寬（俯視時看得到柱頭的兩側），燈具垂在樑下不到半英尺。
      expect(Math.max(-mToFt(box.min.x), mToFt(box.max.x))).toBeLessThanOrEqual(0.6 + 1e-6);
      expect(mToFt(box.min.y)).toBeGreaterThanOrEqual(-0.45 - 1e-6);
      for (let instance = 0; instance < child.count; instance += 1) {
        const matrix = new Matrix4();
        child.getMatrixAt(instance, matrix);
        const ends = [box.min.z, box.max.z].map((z) => {
          const end = new Vector3(0, 0, z).applyMatrix4(matrix);
          return `${mToFt(end.x).toFixed(2)},${mToFt(end.z).toFixed(2)}`;
        });
        beams.push({ ends: ends.sort(), bottomFt: mToFt(new Vector3().applyMatrix4(matrix).y) });
      }
    }
    return beams;
  }

  test.each([
    ['w1_l07', 11],
    ['w1_l10', 13],
  ] as const)('%s：%i 根柱子排成一列，相鄰的兩根之間各一根樑，架在柱頭上', (id, pillarCount) => {
    const level = requireLevel(id);
    const pillars = level.obstaclesFt.filter((obstacle) => obstacle.type === 'pillar');
    expect(pillars).toHaveLength(pillarCount);
    const beams = beamsOf(level);
    expect(beams).toHaveLength(pillarCount - 1);
    const sorted = [...pillars].sort((a, b) => a.centerXFt - b.centerXFt);
    const expected = sorted.slice(1).map((to, index) => {
      const from = sorted[index] ?? to;
      return [from, to].map((end) => `${end.centerXFt.toFixed(2)},${end.centerZFt.toFixed(2)}`).sort();
    });
    expect(beams.map((beam) => beam.ends).sort()).toEqual(expected.sort());
    // 樑身的底面就是柱頭的頂面，比車頂（約 5 ft）高得多：車從下面過。
    const pillarGeometry = createObstacleGeometry('pillar');
    pillarGeometry.computeBoundingBox();
    const capitalTopFt = mToFt(pillarGeometry.boundingBox?.max.y ?? 0);
    expect(capitalTopFt).toBeGreaterThan(9);
    for (const beam of beams) {
      expect(beam.bottomFt).toBeCloseTo(capitalTopFt, 4);
    }
  });

  test('斜著排的兩根柱子：樑沿著兩根柱子的連線', () => {
    const beams = beamsOf({ obstaclesFt: [pillarAt(10, 20), pillarAt(16, 28)] });
    expect(beams.map((beam) => beam.ends)).toEqual([['10.00,20.00', '16.00,28.00']]);
  });

  test('隔太遠的柱子（超過 14 ft）、單獨一根柱子、沒有柱子的關卡：沒有樑', () => {
    expect(beamsOf({ obstaclesFt: [pillarAt(0, 0), pillarAt(20, 0)] })).toEqual([]);
    expect(beamsOf({ obstaclesFt: [pillarAt(0, 0)] })).toEqual([]);
    expect(beamsOf(requireLevel('w1_l06'))).toEqual([]);
  });
});

describe('室內車庫的柱子與限高桿', () => {
  const heightFt = (type: 'garage_column' | 'clearance_post' | 'pillar'): number => {
    const geometry = createObstacleGeometry(type);
    geometry.computeBoundingBox();
    return mToFt(geometry.boundingBox?.max.y ?? 0);
  };
  const post = OBSTACLE_DEFAULT_SIZE_FT.clearance_post;
  const postAt = (centerXFt: number, centerZFt: number) => ({
    type: 'clearance_post' as const,
    centerXFt,
    centerZFt,
    widthFt: post.widthFt,
    lengthFt: post.lengthFt,
    headingDeg: 0,
  });
  /** 每一根橫桿：兩端的位置（英尺）與橫桿底面的高度；以及限高牌。 */
  function barsOf(posts: readonly ReturnType<typeof postAt>[]) {
    const group = createObstacleMeshes({ obstaclesFt: posts, environment: 'parking_garage' }, 'low');
    const bars: { ends: string[]; bottomFt: number }[] = [];
    for (const child of group.children) {
      if (!(child instanceof InstancedMesh) || child.name !== 'clearanceBars') {
        continue;
      }
      child.geometry.computeBoundingBox();
      const box = child.geometry.boundingBox ?? new Box3();
      for (let instance = 0; instance < child.count; instance += 1) {
        const matrix = new Matrix4();
        child.getMatrixAt(instance, matrix);
        const ends = [box.min.z, box.max.z].map((z) => {
          const end = new Vector3(0, 0, z).applyMatrix4(matrix);
          return `${mToFt(end.x).toFixed(1)},${mToFt(end.z).toFixed(1)}`;
        });
        // 橫桿的底面（幾何的最低點）就是樑底的高度。
        bars.push({ ends: ends.sort(), bottomFt: mToFt(new Vector3(0, box.min.y, 0).applyMatrix4(matrix).y) });
      }
    }
    const signs = group.children
      .filter((child) => child.name === 'sign')
      .map((sign) => ({
        text: sign.userData.signText as string,
        xFt: mToFt(sign.position.x),
        yFt: mToFt(sign.position.y),
        zFt: mToFt(sign.position.z),
        facing: new Vector3(0, 0, 1).applyQuaternion(sign.quaternion),
      }));
    return { bars, signs };
  }

  test('車庫柱剛好頂到天花板（8.2 ft）；戶外柱列的柱子比天花板高，不能用在室內', () => {
    expect(GARAGE_CONFIG.ceilingFt).toBe(8.2);
    expect(GARAGE_CONFIG.beamClearFt).toBe(6.8);
    expect(heightFt('garage_column')).toBeCloseTo(GARAGE_CONFIG.ceilingFt, 4);
    expect(heightFt('pillar')).toBeGreaterThan(GARAGE_CONFIG.ceilingFt);
  });

  test('柱頂最上面一片是剖面的深色（做在柱子的模型裡，柱子淡掉時跟著淡）', () => {
    const geometry = createObstacleGeometry('garage_column');
    const position = geometry.getAttribute('position');
    const color = geometry.getAttribute('color');
    const cut = new Color(GARAGE_CUT.color);
    const topM = ftToM(GARAGE_CONFIG.ceilingFt);
    let atTop = 0;
    for (let index = 0; index < position.count; index += 1) {
      if (position.getY(index) > topM - 1e-6) {
        atTop += 1;
        expect([color.getX(index), color.getY(index), color.getZ(index)]).toEqual([cut.r, cut.g, cut.b].map(Math.fround));
      }
    }
    // 一個盒子的頂面 4 個頂點，加上四個側面的上緣各 2 個。
    expect(atTop).toBe(12);
  });

  test('車庫裡的牆只擋鏡頭、不會淡（牆面的漆與牆頂的蓋板在外殼裡，不會跟著淡）；柱子與別的環境的牆照樣會淡', () => {
    const wall = { type: 'wall' as const, centerXFt: 0, centerZFt: 0, widthFt: 17, lengthFt: 44, headingDeg: 0 };
    const column = {
      type: 'garage_column' as const,
      centerXFt: 20,
      centerZFt: 0,
      ...OBSTACLE_DEFAULT_SIZE_FT.garage_column,
      headingDeg: 0,
    };
    const fading = (group: Group): (string | undefined)[] =>
      occludersOf(group).map((occluder) => occluder.parts[0]?.mesh.name);
    const garage = createObstacleMeshes({ obstaclesFt: [wall, column], environment: 'parking_garage' }, 'low');
    expect(fading(garage)).toEqual(['obstacle:garage_column']);
    // 擋塊就是整面牆：17 × 44 ft，從地坪到天花板。
    const blockers = cameraBlockerBoxesOf(garage);
    expect(blockers).toHaveLength(1);
    const size = new Vector3().setFromMatrixScale(blockers[0] ?? new Matrix4());
    expect(size.toArray().map(mToFt)).toEqual([17, GARAGE_CONFIG.ceilingFt, 44].map((value) => expect.closeTo(value, 5)));
    const alley = createObstacleMeshes({ obstaclesFt: [wall], environment: 'narrow_alley' }, 'low');
    expect(fading(alley)).toEqual(['obstacle:wall']);
    expect(cameraBlockerBoxesOf(alley)).toHaveLength(0);
  });

  test('限高桿的立柱比樑底高、比天花板矮', () => {
    expect(heightFt('clearance_post')).toBeGreaterThan(GARAGE_CONFIG.beamClearFt);
    expect(heightFt('clearance_post')).toBeLessThan(GARAGE_CONFIG.ceilingFt);
    expect(heightFt('clearance_post')).toBeCloseTo(CLEARANCE_POST_TOP_FT, 4);
  });

  test('兩根立柱之間一根橫桿：底面在樑底的高度（6.8 ft），比最高的休旅車（6.2 ft）高；兩面各一塊限高牌', () => {
    const { bars, signs } = barsOf([postAt(-7, 30), postAt(7, 30)]);
    expect(bars).toHaveLength(1);
    expect(bars[0]?.bottomFt).toBeCloseTo(GARAGE_CONFIG.beamClearFt, 2);
    expect(bars[0]?.bottomFt).toBeGreaterThan(Math.max(...Object.values(CAR_MODEL_DIMS_FT).map((dims) => dims.heightFt)));
    // 橫樑的兩端蓋住兩根立柱。
    expect(bars[0]?.ends).toEqual(['-7.2,30.0', '7.2,30.0']);
    expect(signs.map((sign) => sign.text)).toEqual(['CLEARANCE 6 FT 8 IN', 'CLEARANCE 6 FT 8 IN']);
    // 牌面朝橫桿的兩側（這裡橫桿沿 X，牌面朝 ±Z），下緣與橫桿的底面齊平。
    expect(signs.map((sign) => Math.round(sign.facing.z)).sort()).toEqual([-1, 1]);
    for (const sign of signs) {
      expect(Math.abs(sign.facing.x)).toBeLessThan(1e-6);
      expect(sign.xFt).toBeCloseTo(0, 4);
      expect(Math.abs(sign.zFt - 30)).toBeLessThan(0.3);
      expect(sign.yFt).toBeGreaterThan(GARAGE_CONFIG.beamClearFt);
    }
  });

  test('並排兩個車道共用中間那根立柱：兩根橫桿；隔太遠（超過 22 ft）或只有一根立柱：沒有橫桿', () => {
    expect(barsOf([postAt(0, 0), postAt(12, 0), postAt(24, 0)]).bars).toHaveLength(2);
    expect(barsOf([postAt(0, 0), postAt(23, 0)]).bars).toEqual([]);
    expect(barsOf([postAt(0, 0)]).bars).toEqual([]);
    expect(barsOf([postAt(0, 0)]).signs).toEqual([]);
  });
});

describe('邊界的樣子', () => {
  test('停車場與街道是矮路緣（不擋視線）；巷子是高牆，厚到鏡頭不會跑到牆的另一面', () => {
    for (const environment of ['open_lot', 'warehouse_club', 'post_office', 'city_street'] as const) {
      expect(BOUNDS_STYLES[environment].heightFt).toBeLessThan(1);
    }
    expect(BOUNDS_STYLES.narrow_alley.heightFt).toBeGreaterThan(15);
    expect(BOUNDS_STYLES.narrow_alley.depthFt).toBeGreaterThan(30);
  });

  test('室內車庫的邊界與場內的牆都頂到天花板，四面一樣高', () => {
    expect(BOUNDS_STYLES.parking_garage.heightFt).toBe(GARAGE_CONFIG.ceilingFt);
    expect(WALL_STYLES.parking_garage.heightFt).toBe(GARAGE_CONFIG.ceilingFt);
    const bounds = createObstacleMeshes(
      { obstaclesFt: [], boundsFt: { minXFt: -30, maxXFt: 30, minZFt: -40, maxZFt: 40 }, environment: 'parking_garage' },
      'low',
    ).getObjectByName('bounds');
    expect(bounds).toBeInstanceOf(InstancedMesh);
    if (bounds instanceof InstancedMesh) {
      bounds.geometry.computeBoundingBox();
      const topM = bounds.geometry.boundingBox?.max.y ?? 0;
      for (let instance = 0; instance < bounds.count; instance += 1) {
        const matrix = new Matrix4();
        bounds.getMatrixAt(instance, matrix);
        expect(mToFt(new Vector3(0, topM, 0).applyMatrix4(matrix).y), `第 ${instance} 面`).toBeCloseTo(GARAGE_CONFIG.ceilingFt, 4);
      }
    }
  });

  test('四面視覺方塊不伸進可行駛範圍', () => {
    const bounds = { minXFt: -10, maxXFt: 20, minZFt: -30, maxZFt: 40 };
    for (const box of boundsVisualBoxesFt(bounds, 4)) {
      const insideX = box.centerXFt + box.widthFt / 2 > bounds.minXFt && box.centerXFt - box.widthFt / 2 < bounds.maxXFt;
      const insideZ = box.centerZFt + box.lengthFt / 2 > bounds.minZFt && box.centerZFt - box.lengthFt / 2 < bounds.maxZFt;
      expect(insideX && insideZ).toBe(false);
    }
  });
});

describe('原型關', () => {
  test('沒有障礙物、沒有邊界 → 什麼都不畫', () => {
    expect(createObstacleMeshes(requireLevel('prototype')).children).toHaveLength(0);
  });
});
