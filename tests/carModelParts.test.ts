// 停放用的車款幾何：每一款的外框剛好是車款表的長寬高（碰撞盒讀的就是那張表），輪子在軸距上，
// 車上唯一的字是車牌號碼，面數不比轎車多太多。不開 WebGL。
import { Box3, BoxGeometry, Color, Matrix4, Mesh, Raycaster, Triangle, Vector3, type BufferGeometry } from 'three';
import { describe, expect, test } from 'vitest';
import { ftToM, mToFt } from '../src/core/units';
import { parkedCarPaint } from '../src/props/parkedCars';
import { PARKED_CAR_PAINTS } from '../src/render/renderConfig';
import { createCarMesh } from '../src/vehicle/carMesh';
import {
  CAR_MODEL_PARTS,
  createCarModelParts,
  type CarModelPart,
  type CarModelParts,
} from '../src/vehicle/carModelParts';
import {
  CAR_MODEL_IDS,
  carModelDimsM,
  type CarModelId,
} from '../src/vehicle/carModels';
import { STRIPE } from '../src/vehicle/hero/liftbackPanels';
import { PLAYER_CARS, type PlayerCarId } from '../src/vehicle/playerCars';
import { splitAtStripe } from '../src/vehicle/showCars';
import { MIXED_CAR_MODEL_IDS } from './mixedCars';

const DETAILS = ['low', 'high'] as const;
/** 展示車就是停著的主角車：面數、車色、少了哪些零件都跟著那一台。 */
const SHOW_MODELS = CAR_MODEL_IDS.filter((model) => model.startsWith('show_'));
const playerIdOf = (model: CarModelId): PlayerCarId => model.replace('show_', '') as PlayerCarId;
const OPEN_SHOW_MODELS: readonly CarModelId[] = ['show_softtop', 'show_keiroadster'];
const NEW_MODELS = CAR_MODEL_IDS.filter((model) => model !== 'sedan' && !SHOW_MODELS.includes(model));
/** 照新做法做的路邊車（src/vehicle/street/）：燈、輪圈、板縫都是真的，面數多。 */
const STREET_MODELS: readonly CarModelId[] = ['midsize', 'hatchback', 'minivan', 'suv', 'pickup', 'crossover'];
/** 外框對車款表的容許誤差。 */
const ENVELOPE_TOLERANCE_M = 0.002;

function boundsOf(geometry: BufferGeometry, matrix?: Matrix4): Box3 {
  geometry.computeBoundingBox();
  const box = geometry.boundingBox?.clone() ?? new Box3();
  return matrix === undefined ? box : box.applyMatrix4(matrix);
}

/** 幾何在車頭那一半（z < 0）或車尾那一半的頂點的外框。 */
function endBounds(geometry: BufferGeometry, front: boolean): Box3 {
  const positions = geometry.getAttribute('position');
  const box = new Box3();
  for (let vertex = 0; vertex < positions.count; vertex += 1) {
    if (positions.getZ(vertex) < 0 === front) {
      box.expandByPoint(new Vector3().fromBufferAttribute(positions, vertex));
    }
  }
  return box;
}

/** 每個輪子各自的擺放矩陣（右前、右後、左前、左後）：與 parkedCars.ts 相同，左側轉半圈；在中線上的（三輪貨車的前輪）只有一個。 */
function wheelMatrices(parts: CarModelParts): Matrix4[] {
  return [1, -1].flatMap((side) =>
    parts.wheel.centers.filter(([xM]) => side > 0 || xM > 0).map(([xM, yM, zM]) =>
      new Matrix4()
        .makeRotationY(side < 0 ? Math.PI : 0)
        .setPosition(new Vector3(side * xM, yM, zM)),
    ),
  );
}

/** 整台車（車身各分區＋輪子）的外框。 */
function envelopeOf(parts: CarModelParts): Box3 {
  const box = new Box3();
  for (const geometry of parts.body.values()) {
    box.union(boundsOf(geometry));
  }
  for (const matrix of wheelMatrices(parts)) {
    box.union(boundsOf(parts.wheel.tire, matrix)).union(boundsOf(parts.wheel.rim, matrix));
  }
  return box;
}

function triangles(geometry: BufferGeometry): number {
  return (geometry.getIndex()?.count ?? geometry.getAttribute('position').count) / 3;
}

function totalTriangles(parts: CarModelParts): number {
  let total = wheelMatrices(parts).length * (triangles(parts.wheel.tire) + triangles(parts.wheel.rim));
  for (const geometry of parts.body.values()) {
    total += triangles(geometry);
  }
  return total;
}

describe.each(CAR_MODEL_IDS.flatMap((model) => DETAILS.map((detail) => [model, detail] as const)))(
  '%s（%s）',
  (model, detail) => {
    const parts = createCarModelParts(model, detail);
    const dims = carModelDimsM(model);

    test('外框就是車款表的長寬高：看到的車多大，碰撞盒就多大', () => {
      const box = envelopeOf(parts);
      expect(box.min.x).toBeCloseTo(-dims.widthM / 2, 2);
      expect(Math.abs(box.min.x + dims.widthM / 2)).toBeLessThan(ENVELOPE_TOLERANCE_M);
      expect(Math.abs(box.max.x - dims.widthM / 2)).toBeLessThan(ENVELOPE_TOLERANCE_M);
      expect(Math.abs(box.min.z + dims.lengthM / 2)).toBeLessThan(ENVELOPE_TOLERANCE_M);
      expect(Math.abs(box.max.z - dims.lengthM / 2)).toBeLessThan(ENVELOPE_TOLERANCE_M);
      expect(Math.abs(box.min.y)).toBeLessThan(ENVELOPE_TOLERANCE_M);
      expect(Math.abs(box.max.y - dims.heightM)).toBeLessThan(ENVELOPE_TOLERANCE_M);
    });

    test('外框的四個角旁邊都有東西：擦到的時候看得到撞到什麼', () => {
      // 保險桿的高度：離地 0.3–2.5 ft。衝浪客的車尾沒有車身，是擺在地上的冰桶與水桶；三輪貨車的船頭往前收窄，長鼻敞篷的車頭是圓的，前面兩個角空得比較多。
      const points = [...parts.body.values()].flatMap((geometry) => {
        const positions = geometry.getAttribute('position');
        return Array.from({ length: positions.count }, (_, vertex) => new Vector3().fromBufferAttribute(positions, vertex));
      }).filter(({ y }) => y > ftToM(0.3) && y < ftToM(2.5));
      for (const [side, end] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
        const [x, z] = [(side * dims.widthM) / 2, (end * dims.lengthM) / 2];
        const nearestFt = mToFt(points.reduce((nearest, point) => Math.min(nearest, Math.hypot(point.x - x, point.z - z)), Infinity));
        expect(nearestFt, `${side < 0 ? '左' : '右'}${end < 0 ? '前' : '後'}`).toBeLessThan(model === 'surfer' ? 0.8 : model === 'trike' && end < 0 ? 1.4 : model === 'show_softtop' ? 1.1 : 1);
      }
    });

    test('輪子在軸距上、著地、沒有超出車寬；輪圈在輪胎裡', () => {
      const { wheel } = parts;
      const [front, rear] = wheel.centers;
      expect(front[2]).toBeCloseTo(dims.axlesZM[0], 3);
      expect(rear[2]).toBeCloseTo(dims.axlesZM[1], 3);
      for (const [xM, yM] of wheel.centers) {
        expect(yM).toBeCloseTo(wheel.radiusM, 6);
        expect(xM + wheel.widthM / 2).toBeLessThanOrEqual(dims.widthM / 2 + ENVELOPE_TOLERANCE_M);
        if (xM > 0) {
          // 箱型貨車的車寬含後視鏡（車身 1.9 m），後軸量的是雙輪裡面那一顆。
          expect(xM - wheel.widthM / 2).toBeGreaterThan(model === 'boxtruck' ? 1.9 / 4 : dims.widthM / 4);
        }
      }
      // 只有三輪貨車的前輪在中線上。
      expect(front[0] === 0).toBe(model === 'trike');
      const tire = boundsOf(wheel.tire);
      expect(tire.max.y).toBeCloseTo(wheel.radiusM, 2);
      expect(tire.max.z).toBeCloseTo(wheel.radiusM, 2);
      expect(tire.max.x - tire.min.x).toBeCloseTo(wheel.widthM, 2);
      const rim = boundsOf(wheel.rim);
      expect(rim.max.y).toBeLessThanOrEqual(wheel.radiusM);
      expect(wheel.rimRadiusM).toBeLessThan(wheel.radiusM);
      // 輪徑像一台車的輪子（直徑約 1.9–2.4 ft；比轎車大、不進隨機配車的車款到 2.7 ft）；輕型卡車是 12 吋的小輪子（半徑 0.268 m），高頂的輕型車是 14 吋（0.279 m），圓頂小車 10 吋（0.245 m），三輪貨車 9 吋（0.25 m），輕型敞篷車 13 吋（0.266 m）。
      const smallestM: Partial<Record<CarModelId, number>> = { keitruck: 0.26, keiwagon: 0.278, bubble: 0.24, trike: 0.245, show_keiroadster: 0.26 };
      expect(wheel.radiusM).toBeGreaterThan(smallestM[model] ?? 0.28);
      expect(wheel.radiusM).toBeLessThan(MIXED_CAR_MODEL_IDS.includes(model) ? 0.37 : 0.42);
    });

    test('每個分區都是認得的、有東西、位置與法線都是有限的數字，法線是單位長', () => {
      expect(parts.body.size).toBeGreaterThan(0);
      for (const [part, geometry] of [
        ...parts.body,
        ['tire', parts.wheel.tire] as const,
        ['rim', parts.wheel.rim] as const,
      ]) {
        if (part !== 'tire' && part !== 'rim') {
          expect(CAR_MODEL_PARTS).toContain(part);
        }
        const positions = geometry.getAttribute('position');
        const normals = geometry.getAttribute('normal');
        expect(triangles(geometry), part).toBeGreaterThan(0);
        expect(Number.isInteger(triangles(geometry)), part).toBe(true);
        expect(normals.count, part).toBe(positions.count);
        let worst = 0;
        for (let vertex = 0; vertex < positions.count; vertex += 1) {
          const length = Math.hypot(normals.getX(vertex), normals.getY(vertex), normals.getZ(vertex));
          worst = Math.max(worst, Math.abs(length - 1));
          if (
            !Number.isFinite(positions.getX(vertex) + positions.getY(vertex) + positions.getZ(vertex))
          ) {
            expect.fail(`${part} 的第 ${vertex} 個頂點不是有限的數字`);
          }
        }
        expect(worst, part).toBeLessThan(1e-3);
      }
    });

    test('有烤漆、玻璃、黑飾條、頭燈、尾燈、前後牌面', () => {
      // 敞篷的展示車只有透明的擋風玻璃；三門掀背的大燈收著，水平對置房車的 low 沒有另外做燈泡。
      const glass = OPEN_SHOW_MODELS.includes(model) ? 'windscreen' : 'glass';
      const noBulbs = model === 'show_liftback' || (model === 'show_boxersedan' && detail === 'low');
      for (const part of ['paint', glass, 'trim', ...(noBulbs ? [] : ['headlight' as const]), 'taillight', 'plate'] as const) {
        expect(parts.body.has(part), part).toBe(true);
      }
      // 牌面前後各一塊：車頭、車尾兩端都有。
      const plate = parts.body.get('plate');
      const box = plate === undefined ? new Box3() : boundsOf(plate);
      expect(box.min.z).toBeLessThan(-dims.lengthM / 2 + 0.25);
      // 衝浪客的長板伸出車尾：後牌在尾門上，離外框的最後面將近 1 公尺。
      expect(box.max.z).toBeGreaterThan(dims.lengthM / 2 - (model === 'surfer' ? 1 : 0.25));
    });

    test('車上唯一的字是車牌號碼：字貼在牌面上，車身的幾何與號碼無關', () => {
      const plate = parts.body.get('plate');
      if (plate === undefined) {
        expect.fail('沒有牌面');
      }
      for (const front of [true, false]) {
        const plaque = endBounds(plate, front).expandByScalar(0.02);
        const text = endBounds(parts.plateText('ABC-1234'), front);
        expect(text.isEmpty()).toBe(false);
        expect(plaque.containsBox(text)).toBe(true);
        // 字的高度是車牌的大小，不是塗在車身上的大字。
        expect(text.max.y - text.min.y).toBeLessThan(0.2);
      }
      // 換一個號碼，字的幾何跟著變；車身不變（重建一次完全相同）。
      const other = parts.plateText('XYZ-9876');
      expect(Array.from(other.getAttribute('position').array)).not.toEqual(
        Array.from(parts.plateText('ABC-1234').getAttribute('position').array),
      );
      const again = createCarModelParts(model, detail);
      expect([...again.body.keys()]).toEqual([...parts.body.keys()]);
      for (const [part, geometry] of parts.body) {
        expect(
          Array.from(again.body.get(part)?.getAttribute('position').array ?? []),
          part,
        ).toEqual(Array.from(geometry.getAttribute('position').array));
      }
    });
  },
);

describe('轎車以外的車款', () => {
  test.each(NEW_MODELS)('%s：不是轎車換皮，烤漆的幾何與轎車不同', (model) => {
    const sedan = createCarModelParts('sedan', 'high').body.get('paint');
    const paint = createCarModelParts(model, 'high').body.get('paint');
    if (sedan === undefined || paint === undefined) {
      expect.fail('沒有烤漆');
    }
    const size = boundsOf(paint).getSize(new Vector3());
    const sedanSize = boundsOf(sedan).getSize(new Vector3());
    expect(
      Math.abs(size.x - sedanSize.x) + Math.abs(size.y - sedanSize.y) + Math.abs(size.z - sedanSize.z),
    ).toBeGreaterThan(0.02);
  });

  test.each(DETAILS)('%s：每一款的面數不超過轎車的 1.3 倍，照新做法做的路邊車有自己的上限', (detail) => {
    const sedan = totalTriangles(createCarModelParts('sedan', detail));
    const streetLimit = { high: 45_000, low: 10_000 }[detail];
    for (const model of NEW_MODELS) {
      const limit = STREET_MODELS.includes(model) ? streetLimit : sedan * 1.3;
      expect(totalTriangles(createCarModelParts(model, detail)), model).toBeLessThanOrEqual(limit);
    }
  });

  test.each(NEW_MODELS)('%s：low 的面數不比 high 多', (model) => {
    const low = createCarModelParts(model, 'low');
    const high = createCarModelParts(model, 'high');
    expect(totalTriangles(low)).toBeLessThanOrEqual(totalTriangles(high));
    expect(triangles(low.wheel.rim)).toBeLessThan(triangles(high.wheel.rim));
  });

  test('招牌特徵：拉力車是金色輪圈、寬體是黑色輪圈、肌肉車有條紋與鍍鉻、敞篷車看得到座椅', () => {
    const hsl = (model: CarModelId): { h: number; s: number; l: number } =>
      new Color(createCarModelParts(model, 'high').wheel.rimColor).getHSL({ h: 0, s: 0, l: 0 });
    const gold = hsl('rally');
    expect(gold.h).toBeGreaterThan(0.08);
    expect(gold.h).toBeLessThan(0.16);
    expect(gold.s).toBeGreaterThan(0.35);
    expect(hsl('widebody').l).toBeLessThan(0.15);
    const fastback = createCarModelParts('fastback', 'high').body;
    expect(fastback.has('accent')).toBe(true);
    expect(fastback.has('chrome')).toBe(true);
    const roadster = createCarModelParts('roadster', 'high').body;
    expect(roadster.has('upholstery')).toBe(true);
    // 條紋從車頭拉到車尾。
    const stripes = fastback.get('accent');
    const stripeLength = stripes === undefined ? 0 : boundsOf(stripes).getSize(new Vector3()).z;
    expect(stripeLength).toBeGreaterThan(carModelDimsM('fastback').lengthM * 0.8);
    // 高尾翼：拉力車最高的東西在車尾那一段，不是車頂。
    const rally = createCarModelParts('rally', 'high');
    const rallyTop = envelopeOf(rally).max.y;
    const rear = new Box3();
    for (const geometry of rally.body.values()) {
      const positions = geometry.getAttribute('position');
      for (let vertex = 0; vertex < positions.count; vertex += 1) {
        if (positions.getY(vertex) > rallyTop - 0.03) {
          rear.expandByPoint(new Vector3().fromBufferAttribute(positions, vertex));
        }
      }
    }
    expect(rear.min.z).toBeGreaterThan(carModelDimsM('rally').lengthM * 0.25);
  });

  test('只由關卡指定的兩款大車：休旅車第一組車色是黑、有引擎蓋；MPV 第一組是銀、單廂（玻璃從前軸前面開始）', () => {
    const firstPaint = (model: CarModelId): { h: number; s: number; l: number } =>
      new Color(PARKED_CAR_PAINTS[model][0]?.[0] ?? 0xff00ff).getHSL({ h: 0, s: 0, l: 0 });
    expect(firstPaint('suv').l).toBeLessThan(0.1);
    expect(firstPaint('minivan').l).toBeGreaterThan(0.5);
    expect(firstPaint('minivan').s).toBeLessThan(0.15);
    const glassFrontZ = (model: CarModelId): number => {
      const glass = createCarModelParts(model, 'high').body.get('glass');
      return glass === undefined ? Number.NaN : boundsOf(glass).min.z;
    };
    expect(glassFrontZ('suv')).toBeGreaterThan(-carModelDimsM('suv').wheelbaseM / 2 + 0.1);
    expect(glassFrontZ('minivan')).toBeLessThan(-carModelDimsM('minivan').wheelbaseM / 2);
  });

  /** 從正上方往下看，(x, z) 那裡第一個碰到的車身表面有多高。 */
  const topYM = (parts: CarModelParts, xM: number, zM: number): number => {
    const down = new Raycaster(new Vector3(xM, 5, zM), new Vector3(0, -1, 0));
    const hits = down.intersectObjects([...parts.body.values()].map((geometry) => new Mesh(geometry)));
    return hits[0]?.point.y ?? 0;
  };

  test.each(DETAILS)('%s：中型房車是引擎蓋低、車頂一路弧下來、行李廂蓋短而高的三廂車', (detail) => {
    const { lengthM } = carModelDimsM('midsize');
    const parts = createCarModelParts('midsize', detail);
    const [hood, roof, rearGlass, deck] = [-0.42, 0.06, 0.3, 0.44].map((at) => topYM(parts, 0, at * lengthM));
    expect(hood).toBeLessThan(deck ?? 0);
    expect(deck).toBeLessThan((rearGlass ?? 0) - 0.05);
    expect(rearGlass).toBeLessThan((roof ?? 0) - 0.05);
  });

  test.each(DETAILS)('%s：皮卡的貨斗是開口的，地板比圍欄低四成公尺以上；車室與貨斗之間有縫', (detail) => {
    const { lengthM, wheelbaseM } = carModelDimsM('pickup');
    const parts = createCarModelParts('pickup', detail);
    const bedZM = wheelbaseM / 2;
    const floor = topYM(parts, 0, bedZM);
    const rail = topYM(parts, 0.84, bedZM);
    expect(rail - floor).toBeGreaterThan(0.4);
    // 尾門與圍欄一樣高，把貨斗圍起來。
    expect(topYM(parts, 0, lengthM / 2 - 0.16) - floor).toBeGreaterThan(0.4);
    const gap = Math.min(...Array.from({ length: 40 }, (_, step) => topYM(parts, 0, 1 + step * 0.005)));
    expect(rail - gap).toBeGreaterThan(0.05);
  });
});

describe('日常的兩款：跨界休旅車與小掀背', () => {
  /** 從車外的一點往 toward 看過去，最先看到的分區與那一點的位置。 */
  const look = (model: CarModelId, from: Vector3, toward: Vector3): { part: CarModelPart; point: Vector3 } => {
    const ray = new Raycaster(from, toward);
    const hits = [...createCarModelParts(model, 'high').body].flatMap(([part, geometry]) =>
      ray.intersectObject(new Mesh(geometry)).map(({ distance, point }) => ({ part, distance, point })),
    );
    return hits.sort((a, b) => a.distance - b.distance)[0] ?? expect.fail('什麼都沒看到');
  };
  const fromSide = (model: CarModelId, yM: number, zM: number): CarModelPart =>
    look(model, new Vector3(3, yM, zM), new Vector3(-1, 0, 0)).part;
  const fromBehind = (model: CarModelId, xM: number, yM: number): { part: CarModelPart; point: Vector3 } =>
    look(model, new Vector3(xM, yM, 5), new Vector3(0, 0, -1));

  test('跨界休旅車的門檻與輪拱是黑色飾板，小掀背的與車身同色', () => {
    for (const [model, part] of [['crossover', 'trim'], ['hatchback', 'paint']] as const) {
      const { radiusM } = createCarModelParts(model, 'high').wheel;
      const axleZM = carModelDimsM(model).wheelbaseM / 2;
      expect(fromSide(model, 0.32, 0), model).toBe(part);
      // 輪胎頂端再往上約 2.5 吋：輪拱的外側。
      expect(fromSide(model, 2 * radiusM + 0.065, axleZM), model).toBe(part);
      expect(fromSide(model, 0.6, 0), model).toBe('paint');
    }
  });

  test.each(DETAILS)('%s：跨界休旅車的車頂行李架貼著車頂：桿頂比正下方的車頂高約 4 公分', (detail) => {
    const { body } = createCarModelParts('crossover', detail);
    const ray = new Raycaster(new Vector3(0.535, 5, 0.3), new Vector3(0, -1, 0));
    const topOf = (part: CarModelPart): number => ray.intersectObject(new Mesh(body.get(part) ?? expect.fail(part)))[0]?.point.y ?? expect.fail(part);
    const proudM = topOf('chrome') - topOf('paint');
    expect(proudM).toBeGreaterThan(0.03);
    expect(proudM).toBeLessThan(0.05);
  });

  test('小掀背的尾門往前斜，尾燈在尾門玻璃的下面兩側', () => {
    const [low, high] = [fromBehind('hatchback', -0.2, 1.03), fromBehind('hatchback', -0.2, 1.23)];
    expect([low.part, high.part]).toEqual(['glass', 'glass']);
    expect(low.point.z - high.point.z).toBeGreaterThan(0.08);
    expect(fromBehind('hatchback', 0.64, 0.84).part).toBe('taillight');
  });

  test.each(['crossover', 'hatchback'] as const)('%s：車色是日常的顏色，沒有鮮豔的跑車色', (model) => {
    for (const [paint, accent] of PARKED_CAR_PAINTS[model]) {
      expect(accent).toBe(paint);
      const channels = [paint >> 16, (paint >> 8) & 0xff, paint & 0xff];
      expect(Math.max(...channels) - Math.min(...channels)).toBeLessThan(80);
    }
  });
});

describe('展示車', () => {
  test.each(SHOW_MODELS)('%s：車色就是主角車的車漆，順序也一樣', (model) => {
    const { paints } = PLAYER_CARS[playerIdOf(model)];
    const colors = paints.map((paint) => createCarMesh(playerIdOf(model), 'low', { paint, lampsOn: false, japan: '' }).paint.color);
    expect(PARKED_CAR_PAINTS[model].map(([paint]) => paint)).toEqual(colors);
  });

  test.each(SHOW_MODELS)('%s：low 不超過 2 萬個三角形，high 不超過 13 萬個', (model) => {
    expect(totalTriangles(createCarModelParts(model, 'low'))).toBeLessThanOrEqual(20_000);
    expect(totalTriangles(createCarModelParts(model, 'high'))).toBeLessThanOrEqual(130_000);
  });

  test('敞篷的看得到座椅；有車頂的不帶車艙，由著色器算', () => {
    expect(SHOW_MODELS.filter((model) => createCarModelParts(model, 'low').body.has('upholstery'))).toEqual(OPEN_SHOW_MODELS);
  });

  test('雙色車漆沿著分界線切開：上半、下半各在線的一邊，切完面積不變', () => {
    const area = (geometry: BufferGeometry): number => {
      const at = geometry.getAttribute('position');
      const corner = (vertex: number): Vector3 => new Vector3().fromBufferAttribute(at, vertex);
      return Array.from({ length: at.count / 3 }, (_, triangle) => new Triangle(corner(3 * triangle), corner(3 * triangle + 1), corner(3 * triangle + 2)).getArea()).reduce((sum, each) => sum + each, 0);
    };
    const panel = new BoxGeometry(1.6, 1, 3.8).translate(0, 0.6, 0).toNonIndexed();
    const [above, below] = splitAtStripe(panel);
    const side = (geometry: BufferGeometry): number[] => {
      const at = geometry.getAttribute('position');
      return Array.from({ length: at.count }, (_, vertex) => at.getY(vertex) - STRIPE.topYM - STRIPE.risePerM * at.getZ(vertex));
    };
    expect(Math.min(...side(above))).toBeGreaterThan(-1e-6);
    expect(Math.max(...side(below))).toBeLessThan(1e-6);
    expect(area(above) + area(below)).toBeCloseTo(area(panel), 5);
    expect(area(below)).toBeGreaterThan(0.2 * area(panel));
  });
});

describe('停放車輛的配色', () => {
  test.each(CAR_MODEL_IDS)('%s：至少四種車色（展示車跟著主角車），variant 0–1 每一種都抽得到', (model) => {
    const paints = PARKED_CAR_PAINTS[model];
    expect(new Set(paints.map(([paint]) => paint)).size).toBeGreaterThanOrEqual(SHOW_MODELS.includes(model) ? 2 : 4);
    const picked = new Set<number>();
    for (let step = 0; step < 100; step += 1) {
      picked.add(parkedCarPaint(model, step / 100).paint.getHex());
    }
    expect(picked.size).toBe(new Set(paints.map(([paint]) => new Color(paint).getHex())).size);
    // variant 剛好是 1 也不會抽到表外。
    expect(parkedCarPaint(model, 1).paint.getHex()).toBe(
      new Color(paints[paints.length - 1]?.[0] ?? 0).getHex(),
    );
  });

  test('關卡指定的車色：配色表裡有就連第二個車色一起用，沒有就整台同一色', () => {
    const hexes = (model: CarModelId, chosen: string): number[] => Object.values(parkedCarPaint(model, 0.9, chosen)).map((color) => color.getHex());
    expect(hexes('trike', '#c2d5b3')).toEqual([0xc2d5b3, 0xd9b83f]);
    expect(hexes('trike', '#123456')).toEqual([0x123456, 0x123456]);
  });
});
