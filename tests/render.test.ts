// 算圖層裡可以不開瀏覽器就驗證的部分：鏡頭平滑、車輛模型的朝向約定、車位標線的範圍。
// 地面（柏油）的測試在 ground.test.ts。
import {
  Box3,
  Euler,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Object3D,
  ShaderLib,
  Vector3,
} from 'three';
import { describe, expect, test } from 'vitest';
import { forward } from '../src/core/heading';
import { degToRad, ftToM, mToFt } from '../src/core/units';
import { parkingSpotFromFt } from '../src/level/parkingJudge';
import { SITE_BUILDING_IDS, loadSiteBuildings } from '../src/props/siteBuildings';
import { createSpotArrow, createSpotMarkings, patchPaintShader } from '../src/props/spotMarkings';
import { createFollowCamera, createPresetCamera, smoothingFactor } from '../src/render/followCamera';
import {
  CAMERA_CONFIG,
  CAR_VISUAL_CONFIG,
  FIXED_CAMERA_CONFIG,
  SPOT_MARKING_CONFIG,
} from '../src/render/renderConfig';
import { SHOWCASE_IDS, createShowcaseObject } from '../src/render/showcase';
import type { DriveInput } from '../src/vehicle/bicycleModel';
import { BODY_LAYOUT, bodyTopHeightM } from '../src/vehicle/carBody';
import {
  DOOR_MIRROR_SIZE_M,
  createBodyGeometries,
  createCarFittings,
  createDoorMirrorShellGeometry,
  plateText,
} from '../src/vehicle/carFittings';
import {
  carLightsFor,
  createCarMesh,
  setCarLights,
  updateCarMesh,
  type CarMesh,
} from '../src/vehicle/carMesh';
import { PLAYER_CARS } from '../src/vehicle/playerCars';
import { VEHICLE_CONFIG_SI } from '../src/vehicle/vehicleConfig';

// 每一棟房子的程式在遊戲裡是玩到那一關才下載；測試先全部載好。
await loadSiteBuildings(SITE_BUILDING_IDS);

const DIGITS = 9;

describe('鏡頭平滑 smoothingFactor', () => {
  test('dt = 0 不動；dt 很大時趨近 1', () => {
    expect(smoothingFactor(0, 0.25)).toBe(0);
    expect(smoothingFactor(100, 0.25)).toBeCloseTo(1, DIGITS);
  });

  test('過一個時間常數，逼近 1 − 1/e', () => {
    expect(smoothingFactor(0.25, 0.25)).toBeCloseTo(1 - 1 / Math.E, DIGITS);
  });

  test('與幀率無關：一幀走完與切成四幀走完，剩下的距離比例相同', () => {
    const remainingAfterOneFrame = 1 - smoothingFactor(1 / 30, 0.25);
    const remainingAfterFourFrames = (1 - smoothingFactor(1 / 120, 0.25)) ** 4;
    expect(remainingAfterFourFrames).toBeCloseTo(remainingAfterOneFrame, DIGITS);
  });
});

describe('跟隨鏡頭 createFollowCamera', () => {
  test('一開始就在起點 + 固定世界偏移', () => {
    const { camera } = createFollowCamera(10, -20);
    expect(camera.position.x).toBeCloseTo(10, DIGITS);
    expect(camera.position.y).toBeCloseTo(CAMERA_CONFIG.offsetHeightM, DIGITS);
    expect(camera.position.z).toBeCloseTo(-20 + CAMERA_CONFIG.offsetBackM, DIGITS);
  });

  test('60 fps 與 240 fps 跟同一個目標 1 秒，鏡頭位置相同', () => {
    const settle = (framesPerSecond: number): Vector3 => {
      const follow = createFollowCamera(0, 0);
      for (let frame = 0; frame < framesPerSecond; frame += 1) {
        follow.update(30, -40, 1 / framesPerSecond);
      }
      return follow.camera.position;
    };
    const slow = settle(60);
    const fast = settle(240);
    expect(fast.x).toBeCloseTo(slow.x, DIGITS);
    expect(fast.z).toBeCloseTo(slow.z, DIGITS);
    // 1 秒 = 4 個時間常數，已經很接近目標但還沒完全到。
    expect(slow.x).toBeGreaterThan(29);
    expect(slow.x).toBeLessThan(30);
  });

  test('鏡頭朝向不隨目標位置改變（不隨車旋轉、只平移）', () => {
    const follow = createFollowCamera(0, 0);
    const before = follow.camera.quaternion.clone();
    follow.update(50, 80, 0.5);
    expect(follow.camera.quaternion.angleTo(before)).toBeCloseTo(0, DIGITS);
  });
});

describe('車輛模型 carMesh', () => {
  /** 本地座標的點經過整台車的位置與旋轉後的世界座標。 */
  function toWorld(car: ReturnType<typeof createCarMesh>, local: Vector3): Vector3 {
    car.root.updateMatrixWorld(true);
    return car.root.localToWorld(local.clone());
  }

  test('模型車頭朝本地 −Z：擺到各個 heading 後，本地 −Z 的世界方向等於 forward(heading)', () => {
    const car = createCarMesh('sedan');
    for (const headingDeg of [0, 30, 90, 180, 270, 359]) {
      const headingRad = degToRad(headingDeg);
      updateCarMesh(car, { x: 3, z: -7, headingRad, steerRad: 0 });
      const origin = toWorld(car, new Vector3(0, 0, 0));
      const nose = toWorld(car, new Vector3(0, 0, -1));
      const expected = forward(headingRad);
      expect(origin.x).toBeCloseTo(3, DIGITS);
      expect(origin.z).toBeCloseTo(-7, DIGITS);
      expect(nose.x - origin.x).toBeCloseTo(expected.x, DIGITS);
      expect(nose.z - origin.z).toBeCloseTo(expected.z, DIGITS);
    }
  });

  test('前輪樞軸在車身中心前方半個軸距、左右對稱；向右打時 rotation.y 為負', () => {
    const car = createCarMesh('sedan');
    const steerRad = degToRad(20);
    updateCarMesh(car, { x: 0, z: 0, headingRad: 0, steerRad });
    const [left, right] = car.frontWheelPivots;
    expect(left.position.z).toBeCloseTo(-VEHICLE_CONFIG_SI.wheelbaseM / 2, DIGITS);
    expect(right.position.z).toBeCloseTo(-VEHICLE_CONFIG_SI.wheelbaseM / 2, DIGITS);
    expect(left.position.x).toBeLessThan(0);
    expect(right.position.x).toBeCloseTo(-left.position.x, DIGITS);
    expect(left.rotation.y).toBeCloseTo(-steerRad, DIGITS);
    expect(right.rotation.y).toBeCloseTo(-steerRad, DIGITS);
  });

  test.each(['low', 'high'] as const)(
    '%s 細分：模型的外框等於 VehicleConfig 的長寬高（15 × 6 × 4.6 ft），底部貼地',
    (detail) => {
      const car = createCarMesh('sedan', detail);
      car.root.updateMatrixWorld(true);
      const min = new Vector3(Infinity, Infinity, Infinity);
      const max = new Vector3(-Infinity, -Infinity, -Infinity);
      const vertex = new Vector3();
      car.root.traverse((object) => {
        if (!(object instanceof Mesh)) {
          return;
        }
        const positions = object.geometry.getAttribute('position');
        for (let index = 0; index < positions.count; index += 1) {
          vertex.fromBufferAttribute(positions, index).applyMatrix4(object.matrixWorld);
          min.min(vertex);
          max.max(vertex);
        }
      });
      expect(mToFt(max.x - min.x)).toBeCloseTo(6, 5);
      expect(mToFt(max.z - min.z)).toBeCloseTo(15, 5);
      expect(mToFt(max.y)).toBeCloseTo(4.6, 5);
      expect(max.x - min.x).toBeCloseTo(VEHICLE_CONFIG_SI.widthM, 6);
      expect(max.z - min.z).toBeCloseTo(VEHICLE_CONFIG_SI.lengthM, 6);
      expect(max.y).toBeCloseTo(VEHICLE_CONFIG_SI.heightM, 6);
      expect(min.y).toBeCloseTo(0, 6);
      // 前後、左右對稱於原點：車頭在 −長/2、車尾在 +長/2。
      expect(min.z).toBeCloseTo(-VEHICLE_CONFIG_SI.lengthM / 2, 6);
      expect(min.x).toBeCloseTo(-VEHICLE_CONFIG_SI.widthM / 2, 6);
    },
  );

  test('後軸在車身中心後方半個軸距；四個輪子的最外緣不超出鈑金', () => {
    const car = createCarMesh('sedan');
    car.root.updateMatrixWorld(true);
    const pivots = car.wheelSpinners.map((spinner) => spinner.parent);
    expect(pivots.length).toBe(4);
    const zs = pivots.map((pivot) => pivot?.position.z ?? NaN).sort((a, b) => a - b);
    expect(zs[0]).toBeCloseTo(-VEHICLE_CONFIG_SI.wheelbaseM / 2, DIGITS);
    expect(zs[3]).toBeCloseTo(VEHICLE_CONFIG_SI.wheelbaseM / 2, DIGITS);
    for (const spinner of car.wheelSpinners) {
      const bounds = new Box3().setFromObject(spinner);
      expect(bounds.max.x).toBeLessThan(BODY_LAYOUT.halfWidthM);
      expect(bounds.min.x).toBeGreaterThan(-BODY_LAYOUT.halfWidthM);
    }
  });

  test('不是方塊車：車殼是一張細分的曲面，烤漆有清漆層，玻璃半透明、不寫深度', () => {
    const low = createCarMesh('sedan', 'low');
    const high = createCarMesh('sedan', 'high');
    const vertexCount = (car: CarMesh): number => car.body.geometry.getAttribute('position').count;
    // 一個 BoxGeometry 只有 24 個頂點。
    expect(vertexCount(low)).toBeGreaterThan(500);
    expect(vertexCount(high)).toBeGreaterThan(vertexCount(low));

    const paint = high.body.material;
    expect(paint).toBeInstanceOf(MeshPhysicalMaterial);
    expect((paint as MeshPhysicalMaterial).clearcoat).toBeGreaterThan(0.5);
    const glass = high.glass.material as MeshStandardMaterial;
    expect(glass.transparent).toBe(true);
    expect(glass.opacity).toBeLessThan(0.8);
    expect(glass.depthWrite).toBe(false);
    expect(high.glass.castShadow).toBe(false);
  });

  test('沒有過於光滑的材質：太陽的高光不會超出半浮點緩衝區（否則走後製鏈時整個畫面變黑）', () => {
    const car = createCarMesh('sedan');
    let checked = 0;
    car.root.traverse((object) => {
      if (!(object instanceof Mesh) || !(object.material instanceof MeshStandardMaterial)) {
        return;
      }
      checked += 1;
      expect(object.material.roughness).toBeGreaterThanOrEqual(CAR_VISUAL_CONFIG.minGlossRoughness);
      if (object.material instanceof MeshPhysicalMaterial) {
        expect(object.material.clearcoatRoughness).toBeGreaterThanOrEqual(
          CAR_VISUAL_CONFIG.minGlossRoughness,
        );
      }
    });
    expect(checked).toBeGreaterThan(20);
    expect(CAR_VISUAL_CONFIG.minGlossRoughness).toBeGreaterThanOrEqual(0.1);
  });

  test('車殼的法線朝外：車頂朝上、車頭朝前、車尾朝後、右側朝右', () => {
    const { body } = createCarMesh('sedan');
    const positions = body.geometry.getAttribute('position');
    const normals = body.geometry.getAttribute('normal');
    const index = body.geometry.getIndex();
    const used = new Set<number>(index === null ? [] : Array.from(index.array));
    /** 烤漆分區用到的頂點裡，某個座標最大（或最小）的那一個的法線。 */
    const normalAtExtreme = (pick: (v: Vector3) => number): Vector3 => {
      let best = -Infinity;
      const normal = new Vector3();
      const vertex = new Vector3();
      for (const vertexIndex of used) {
        const score = pick(vertex.fromBufferAttribute(positions, vertexIndex));
        if (score > best) {
          best = score;
          normal.fromBufferAttribute(normals, vertexIndex);
        }
      }
      return normal;
    };
    expect(normalAtExtreme((v) => v.y).y).toBeGreaterThan(0.9);
    // 最寬處取車門那一段（輪拱唇更凸，但它最外緣的頂點有一份是朝輪軸的折邊）。
    expect(normalAtExtreme((v) => (Math.abs(v.z) < 0.5 ? v.x : -Infinity)).x).toBeGreaterThan(0.9);
    // 車頭、車尾的端點是收成一點的那一圈，取離端點一小段距離內最靠外側的點。
    expect(normalAtExtreme((v) => (v.z < -2 && Math.abs(v.x) < 0.3 ? -v.z : -Infinity)).z).toBeLessThan(-0.5);
    expect(normalAtExtreme((v) => (v.z > 2 && Math.abs(v.x) < 0.3 ? v.z : -Infinity)).z).toBeGreaterThan(0.5);
  });

  test('輪子隨行駛距離滾動：前進時頂端往前，倒車反向；第一次擺放與原地轉向不滾', () => {
    const car = createCarMesh('sedan');
    const spins = (): number[] => car.wheelSpinners.map((spinner) => spinner.rotation.x);
    updateCarMesh(car, { x: 5, z: 5, headingRad: 0, steerRad: 0 });
    expect(spins()).toEqual([0, 0, 0, 0]);
    updateCarMesh(car, { x: 5, z: 5, headingRad: 0, steerRad: degToRad(20) });
    expect(spins()).toEqual([0, 0, 0, 0]);

    // 朝北（−Z）前進 0.1 m：繞 +X 軸負轉 0.1 / 輪胎半徑。
    updateCarMesh(car, { x: 5, z: 4.9, headingRad: 0, steerRad: 0 });
    const rolledRad = -0.1 / CAR_VISUAL_CONFIG.wheelRadiusM;
    for (const spin of spins()) {
      expect(spin).toBeCloseTo(rolledRad, DIGITS);
    }
    // 輪胎頂端（本地 +Y）往車頭（−Z）移動。
    const top = new Vector3(0, 1, 0).applyEuler(car.wheelSpinners[0]?.rotation ?? new Euler());
    expect(top.z).toBeLessThan(0);

    // 倒回原位：轉回 0。朝東的車往東走也是前進。
    updateCarMesh(car, { x: 5, z: 5, headingRad: 0, steerRad: 0 });
    for (const spin of spins()) {
      expect(spin).toBeCloseTo(0, DIGITS);
    }
    updateCarMesh(car, { x: 5.1, z: 5, headingRad: degToRad(90), steerRad: 0 });
    for (const spin of spins()) {
      expect(spin).toBeCloseTo(rolledRad, DIGITS);
    }
  });

  test('方向盤跟著轉向角轉：向右打是順時針（繞朝向駕駛的軸負轉）', () => {
    const car = createCarMesh('sedan');
    updateCarMesh(car, { x: 0, z: 0, headingRad: 0, steerRad: degToRad(10) });
    expect(car.steeringWheel.rotation.z).toBeCloseTo(
      -degToRad(10) * CAR_VISUAL_CONFIG.steeringRatio,
      DIGITS,
    );
    updateCarMesh(car, { x: 0, z: 0, headingRad: 0, steerRad: 0 });
    expect(car.steeringWheel.rotation.z).toBeCloseTo(0, DIGITS);
  });
});

describe('車身配件 carFittings（燈組、車牌、門縫、保險桿、雨刷）', () => {
  /** 配件的外框（車的本地座標）。 */
  function fittingBounds(name: string): Box3 {
    const fitting = createCarFittings().find((candidate) => candidate.name === name);
    if (fitting === undefined) {
      throw new Error(`沒有配件 ${name}`);
    }
    fitting.geometry.computeBoundingBox();
    return fitting.geometry.boundingBox ?? new Box3();
  }

  test('前後車牌、門縫、引擎蓋與行李廂蓋的接縫、保險桿、燈組、門把都在', () => {
    const names = createCarFittings().map((fitting) => fitting.name);
    for (const name of [
      'plate:front',
      'plate:front:text',
      'plate:rear',
      'plate:rear:text',
      'seam:doors',
      'seam:hood',
      'seam:trunk',
      'bumper:front',
      'bumper:rear',
      'headlamp:housing',
      'headlamp:lens',
      'taillamp:lens',
      'reverselamp:lens',
      'handle:doors',
    ]) {
      expect(names).toContain(name);
    }
    expect(new Set(names).size).toBe(names.length);
  });

  test('配件併進車身的材質分區：玩家車的網格用名稱與 userData.fittings 查得到', () => {
    const car = createCarMesh('sedan');
    const fittingsOf = (part: string): string[] => {
      const mesh = car.root.getObjectByName(`body:${part}`);
      expect(mesh).toBeInstanceOf(Mesh);
      return ((mesh as Mesh).geometry.userData.fittings ?? []) as string[];
    };
    expect(fittingsOf('plate')).toEqual(['plate:front', 'plate:rear']);
    // 玩家車的車外後視鏡是另外的網格，不併進車身。
    expect(fittingsOf('paint')).toEqual(['bumper:front', 'bumper:rear', 'arch:lips']);
    expect(fittingsOf('trim')).toEqual(expect.arrayContaining(['seam:doors', 'seam:hood', 'seam:trunk']));
    expect(fittingsOf('headlight')).toEqual(['headlamp:lens']);
    expect(fittingsOf('taillight')).toEqual(['taillamp:lens', 'stoplamp:highmount']);
    expect(fittingsOf('reverseLight')).toEqual(['reverselamp:lens']);
    expect(fittingsOf('indicator')).toEqual(['turnsignal:lens', 'sidemarker:lens']);
    // 低細分（低畫質用）的牌面也一樣。
    const low = createBodyGeometries('low');
    expect(low.get('plate')?.userData.fittings).toEqual(['plate:front', 'plate:rear']);
  });

  test('車牌號碼由種子決定：三個字母、一槓、四個數字，同種子相同、換種子不同', () => {
    expect(plateText(1234)).toMatch(/^[A-Z]{3}-\d{4}$/);
    expect(plateText(1234)).toBe(plateText(1234));
    const seeds = [1, 2, 3, 4, 5, 6, 7, 8];
    expect(new Set(seeds.map(plateText)).size).toBeGreaterThan(4);
  });

  test('車牌：前後各一塊，橫向的矩形、有厚度，在車身中線上；字在牌面範圍內、凸出牌面', () => {
    for (const [end, outward] of [
      ['front', -1],
      ['rear', 1],
    ] as const) {
      const plate = fittingBounds(`plate:${end}`);
      const size = plate.getSize(new Vector3());
      expect(size.x).toBeGreaterThan(2 * size.y);
      expect(size.z).toBeGreaterThan(0.004);
      expect(plate.getCenter(new Vector3()).x).toBeCloseTo(0, 6);
      expect(plate.getCenter(new Vector3()).z * outward).toBeGreaterThan(2);

      const text = fittingBounds(`plate:${end}:text`);
      expect(text.min.x).toBeGreaterThan(plate.min.x);
      expect(text.max.x).toBeLessThan(plate.max.x);
      expect(text.min.y).toBeGreaterThan(plate.min.y);
      expect(text.max.y).toBeLessThan(plate.max.y);
      const plateFace = outward > 0 ? plate.max.z : -plate.min.z;
      const textFace = outward > 0 ? text.max.z : -text.min.z;
      expect(textFace).toBeGreaterThan(plateFace);
    }
  });

  test('燈組是橫向的矩形燈罩（不是楔形）：左右各一組、寬大於高的兩倍，嵌在黑色燈殼裡', () => {
    for (const [lens, housing] of [
      ['headlamp:lens', 'headlamp:housing'],
      ['taillamp:lens', 'taillamp:housing'],
    ] as const) {
      const fitting = createCarFittings().find((candidate) => candidate.name === lens);
      const positions = fitting?.geometry.getAttribute('position');
      expect(positions).toBeDefined();
      const right = new Box3();
      const left = new Box3();
      const vertex = new Vector3();
      for (let index = 0; index < (positions?.count ?? 0); index += 1) {
        vertex.fromBufferAttribute(positions as NonNullable<typeof positions>, index);
        (vertex.x > 0 ? right : left).expandByPoint(vertex);
      }
      const size = right.getSize(new Vector3());
      expect(size.x).toBeGreaterThan(2 * size.y);
      // 矩形：每個頂點的高度都在上緣或下緣（楔形會有收尖的中間值）。
      for (let index = 0; index < (positions?.count ?? 0); index += 1) {
        const y = vertex.fromBufferAttribute(positions as NonNullable<typeof positions>, index).y;
        expect(Math.min(Math.abs(y - right.min.y), Math.abs(y - right.max.y))).toBeLessThan(1e-6);
      }
      // 左右對稱。
      expect(left.min.x).toBeCloseTo(-right.max.x, 6);
      expect(left.max.x).toBeCloseTo(-right.min.x, 6);
      // 燈殼的框比燈罩大一圈。
      const shell = fittingBounds(housing);
      expect(shell.max.x).toBeGreaterThan(right.max.x);
      expect(shell.max.y).toBeGreaterThan(right.max.y);
      expect(shell.min.y).toBeLessThan(right.min.y);
    }
    // 倒車燈在尾燈內側。
    expect(fittingBounds('reverselamp:lens').max.x).toBeLessThan(fittingBounds('taillamp:lens').max.x);
  });

  test('門縫很細：左右兩側都有，從門檻到窗台，線寬不到 1 公分', () => {
    const doors = fittingBounds('seam:doors');
    expect(doors.max.x).toBeGreaterThan(BODY_LAYOUT.halfWidthM - 0.01);
    expect(doors.min.x).toBeCloseTo(-doors.max.x, 6);
    // 只比鈑金凸出半個線寬。
    expect(doors.max.x - BODY_LAYOUT.halfWidthM).toBeLessThan(0.005);
    expect(doors.max.y).toBeGreaterThan(BODY_LAYOUT.cowlHeightM - 0.02);
    expect(doors.min.y).toBeLessThan(CAR_VISUAL_CONFIG.groundClearanceM + 0.15);
    // 前門前緣在前擋下緣附近，後門後緣在後輪拱之前。
    expect(doors.min.z).toBeGreaterThan(BODY_LAYOUT.windshieldBaseZM - 0.01);
    expect(doors.max.z).toBeLessThan(VEHICLE_CONFIG_SI.wheelbaseM / 2 - BODY_LAYOUT.archRadiusM + 0.01);
    // 引擎蓋的縫在車頭這一半、行李廂蓋的在車尾那一半，都在頂面上。
    expect(fittingBounds('seam:hood').max.z).toBeLessThan(BODY_LAYOUT.windshieldBaseZM);
    expect(fittingBounds('seam:trunk').min.z).toBeGreaterThan(BODY_LAYOUT.rearWindowBaseZM);
    expect(fittingBounds('seam:hood').min.y).toBeGreaterThan(0.6);
  });

  test('燈組跟著端面包向車角：燈罩外緣比內緣靠後；尾燈由內到外是倒車燈、尾燈、方向燈', () => {
    const lens = createCarFittings().find((fitting) => fitting.name === 'headlamp:lens');
    const positions = lens?.geometry.getAttribute('position');
    expect(positions).toBeDefined();
    let innerZ = 0;
    let outerZ = 0;
    let innerX = Infinity;
    let outerX = -Infinity;
    const vertex = new Vector3();
    for (let index = 0; index < (positions?.count ?? 0); index += 1) {
      vertex.fromBufferAttribute(positions as NonNullable<typeof positions>, index);
      // 只看右側燈罩的正面（最前面那一層）。
      if (vertex.x <= 0) {
        continue;
      }
      if (vertex.x < innerX || (vertex.x === innerX && vertex.z < innerZ)) {
        innerX = vertex.x;
        innerZ = vertex.z;
      }
      if (vertex.x > outerX || (vertex.x === outerX && vertex.z < outerZ)) {
        outerX = vertex.x;
        outerZ = vertex.z;
      }
    }
    // 車頭朝 −Z：外緣的 Z 比內緣大（靠後）至少 1 公分。
    expect(outerZ - innerZ).toBeGreaterThan(0.01);

    // 方向燈（琥珀色）：後面的在尾燈外側，前面的嵌在保險桿正面、不超出車長。
    const signals = fittingBounds('turnsignal:lens');
    expect(signals.min.z).toBeGreaterThanOrEqual(-VEHICLE_CONFIG_SI.lengthM / 2);
    expect(signals.min.z).toBeLessThan(fittingBounds('bumper:front').min.z);
    expect(signals.max.z).toBeGreaterThan(BODY_LAYOUT.tailStartZM);
    expect(signals.max.x).toBeGreaterThan(fittingBounds('taillamp:lens').max.x);
    expect(signals.max.x).toBeLessThan(fittingBounds('taillamp:housing').max.x);
    expect(fittingBounds('reverselamp:lens').max.x).toBeLessThan(fittingBounds('taillamp:lens').max.x);
    // 鍍鉻框比燈罩凸出一點，圍在燈殼的外圈。
    expect(fittingBounds('taillamp:bezel').max.x).toBeCloseTo(fittingBounds('taillamp:housing').max.x, 6);
    expect(fittingBounds('headlamp:bezel').min.z).toBeLessThan(fittingBounds('headlamp:lens').min.z);
  });

  test('第三煞車燈在行李廂蓋後緣的中線上；排氣尾管在車尾下方、不超出車長', () => {
    const stop = fittingBounds('stoplamp:highmount');
    expect(stop.getCenter(new Vector3()).x).toBeCloseTo(0, 6);
    expect(stop.min.z).toBeGreaterThan(BODY_LAYOUT.rearWindowBaseZM);
    expect(stop.max.z).toBeLessThan(BODY_LAYOUT.tailStartZM);
    // 貼著行李廂蓋：底面在蓋面上方不到 1 公分，整條高不到 3 公分。
    const lidYM = bodyTopHeightM(stop.getCenter(new Vector3()).z, 0);
    expect(stop.min.y).toBeGreaterThan(lidYM - 0.03);
    expect(stop.max.y).toBeLessThan(lidYM + 0.03);
    expect(stop.max.y).toBeLessThan(VEHICLE_CONFIG_SI.heightM);

    const exhaust = fittingBounds('exhaust:tip');
    expect(exhaust.max.z).toBeLessThan(VEHICLE_CONFIG_SI.lengthM / 2);
    expect(exhaust.max.z).toBeGreaterThan(BODY_LAYOUT.tailTipZM);
    expect(exhaust.max.y).toBeLessThan(0.25);
    expect(exhaust.min.y).toBeGreaterThan(0.1);
  });

  test.each(['low', 'high'] as const)(
    '%s 細分的輪拱唇：四個輪拱各一圈，貼著鈑金凸出一點、不超出車寬，頂端高過輪拱',
    (detail) => {
      const fitting = createCarFittings(detail).find((candidate) => candidate.name === 'arch:lips');
      expect(fitting).toBeDefined();
      fitting?.geometry.computeBoundingBox();
      const lips = fitting?.geometry.boundingBox ?? new Box3();
      // 車身在輪拱那裡比中段略窄（俯視的梭形）：唇面比那裡的鈑金凸出，但仍在車身最寬處附近、不超出車寬。
      expect(lips.max.x).toBeGreaterThan(0.97 * BODY_LAYOUT.halfWidthM);
      expect(lips.max.x - BODY_LAYOUT.halfWidthM).toBeLessThan(0.015);
      expect(lips.max.x).toBeLessThan(VEHICLE_CONFIG_SI.widthM / 2);
      expect(lips.min.x).toBeCloseTo(-lips.max.x, 6);
      expect(lips.max.y).toBeGreaterThan(CAR_VISUAL_CONFIG.wheelRadiusM + BODY_LAYOUT.archRadiusM);
      expect(lips.max.y).toBeLessThan(CAR_VISUAL_CONFIG.wheelRadiusM + BODY_LAYOUT.archRadiusM + 0.06);
      // 下端停在門檻（黑色）上緣附近，不垂到車底下面。
      expect(lips.min.y).toBeGreaterThan(CAR_VISUAL_CONFIG.groundClearanceM + 0.05);
      // 前後輪拱都有，而且不碰到保險桿包到側面的那一段。
      expect(lips.min.z).toBeGreaterThan(fittingBounds('bumper:front').max.z);
      expect(lips.max.z).toBeLessThan(fittingBounds('bumper:rear').min.z);
      // 法線沒有壞掉的（每個頂點都有長度 1 的法線）。
      const normals = fitting?.geometry.getAttribute('normal');
      const normal = new Vector3();
      for (let index = 0; index < (normals?.count ?? 0); index += 1) {
        normal.fromBufferAttribute(normals as NonNullable<typeof normals>, index);
        expect(normal.length()).toBeCloseTo(1, 3);
      }
    },
  );

  test('窗台的鍍鉻飾條沿側窗下緣走：左右對稱，在車艙那一段、腰線的高度', () => {
    const belt = fittingBounds('trim:beltline');
    expect(belt.min.x).toBeCloseTo(-belt.max.x, 6);
    expect(belt.min.z).toBeGreaterThan(BODY_LAYOUT.windshieldBaseZM);
    expect(belt.max.z).toBeLessThan(BODY_LAYOUT.rearWindowBaseZM);
    expect(belt.min.y).toBeGreaterThan(BODY_LAYOUT.cowlHeightM - 0.02);
    expect(belt.max.y).toBeLessThan(BODY_LAYOUT.cowlHeightM + 0.12);
    expect(belt.max.x).toBeLessThan(BODY_LAYOUT.halfWidthM);
    expect(belt.max.x).toBeGreaterThan(BODY_LAYOUT.cabinHalfWidthM - 0.01);
  });

  test('天窗貼在車頂上、不高過車高；天線立在後葉子板上，頂端剛好是車高', () => {
    const glass = fittingBounds('sunroof:glass');
    const seam = fittingBounds('sunroof:seam');
    expect(glass.getCenter(new Vector3()).x).toBeCloseTo(0, 6);
    expect(glass.min.z).toBeGreaterThan(BODY_LAYOUT.windshieldTopZM);
    expect(glass.max.z).toBeLessThan(BODY_LAYOUT.rearWindowTopZM);
    // 玻璃在接縫圍起來的範圍裡，比那裡的車頂高一點點（不與車頂重疊閃爍），但整個天窗不高過車高。
    expect(glass.min.x).toBeGreaterThan(seam.min.x);
    expect(glass.max.x).toBeLessThan(seam.max.x);
    expect(glass.max.y).toBeGreaterThan(bodyTopHeightM(glass.getCenter(new Vector3()).z, 0));
    expect(glass.max.y - bodyTopHeightM(glass.getCenter(new Vector3()).z, 0)).toBeLessThan(0.01);
    expect(glass.max.y).toBeLessThan(VEHICLE_CONFIG_SI.heightM);
    expect(seam.max.y).toBeLessThan(VEHICLE_CONFIG_SI.heightM);
    // 車頂鈑金的最高點比車高低一點（留給天窗），差不到 1 公分。
    const roofPeakM = Math.max(
      ...Array.from({ length: 40 }, (_, index) =>
        bodyTopHeightM(
          BODY_LAYOUT.windshieldTopZM +
            ((BODY_LAYOUT.rearWindowTopZM - BODY_LAYOUT.windshieldTopZM) * index) / 39,
          0,
        ),
      ),
    );
    expect(roofPeakM).toBeLessThan(VEHICLE_CONFIG_SI.heightM);
    expect(VEHICLE_CONFIG_SI.heightM - roofPeakM).toBeLessThan(0.01);

    const antenna = fittingBounds('antenna');
    expect(antenna.max.y).toBeCloseTo(VEHICLE_CONFIG_SI.heightM, 6);
    expect(antenna.min.z).toBeGreaterThan(BODY_LAYOUT.rearWindowBaseZM);
    expect(antenna.max.z).toBeLessThan(BODY_LAYOUT.tailStartZM);
    expect(Math.abs(antenna.getCenter(new Vector3()).x)).toBeLessThan(BODY_LAYOUT.halfWidthM);
    // 很細的一根：不到 4 公分寬（含底座）。
    expect(antenna.max.x - antenna.min.x).toBeLessThan(0.04);
  });

  test('車外後視鏡的鏡殼往前收小；背景車把後視鏡併進車身，外框剛好是車寬', () => {
    const shell = createDoorMirrorShellGeometry(1);
    shell.computeBoundingBox();
    const bounds = shell.boundingBox ?? new Box3();
    expect(bounds.max.x).toBeCloseTo(DOOR_MIRROR_SIZE_M.shell.x / 2, 6);
    expect(bounds.min.x).toBeCloseTo(-DOOR_MIRROR_SIZE_M.shell.x / 2, 6);
    expect(bounds.max.y - bounds.min.y).toBeCloseTo(DOOR_MIRROR_SIZE_M.shell.y, 6);
    // 前端（−Z）那一圈比後端小：最前面那些頂點的寬度不到後端的七成。
    const positions = shell.getAttribute('position');
    const vertex = new Vector3();
    let frontWidth = 0;
    for (let index = 0; index < positions.count; index += 1) {
      vertex.fromBufferAttribute(positions, index);
      if (vertex.z < bounds.min.z + 0.006) {
        frontWidth = Math.max(frontWidth, Math.abs(vertex.x + 0.026));
      }
    }
    expect(frontWidth).toBeGreaterThan(0);
    expect(2 * frontWidth).toBeLessThan(0.7 * DOOR_MIRROR_SIZE_M.shell.x);

    // 玩家車的車身不含後視鏡（另外的網格）；背景車的含。
    expect(createBodyGeometries('low').get('paint')?.userData.fittings).not.toContain('mirror:shells');
    const parked = createBodyGeometries('low', { plateText: false, mirrors: true });
    const paint = parked.get('paint');
    expect(paint?.userData.fittings).toContain('mirror:shells');
    expect(parked.get('trim')?.userData.fittings).toContain('mirror:backs');
    paint?.computeBoundingBox();
    expect(paint?.boundingBox?.max.x).toBeCloseTo(VEHICLE_CONFIG_SI.widthM / 2, 6);
    expect(paint?.boundingBox?.min.x).toBeCloseTo(-VEHICLE_CONFIG_SI.widthM / 2, 6);
  });

  test('保險桿是另一件：比車殼的端面凸出，後保險桿的正面就是車尾', () => {
    const rear = fittingBounds('bumper:rear');
    expect(rear.max.z).toBeCloseTo(VEHICLE_CONFIG_SI.lengthM / 2, 6);
    expect(rear.max.z).toBeGreaterThan(BODY_LAYOUT.tailTipZM + 0.01);
    const front = fittingBounds('bumper:front');
    expect(front.min.z).toBeLessThan(BODY_LAYOUT.noseTipZM - 0.01);
    expect(front.min.z).toBeGreaterThanOrEqual(-VEHICLE_CONFIG_SI.lengthM / 2);
    // 比鈑金略寬，但不超過車寬（後視鏡的外緣）。
    expect(front.max.x).toBeLessThan(VEHICLE_CONFIG_SI.widthM / 2);
    expect(front.max.x).toBeGreaterThan(BODY_LAYOUT.halfWidthM * 0.93);
  });

  test('雨刷：兩支（刷片 + 刷臂）停在前擋下緣，低於駕駛的眼睛、不投影到別處去', () => {
    const car = createCarMesh('sedan');
    const wipers = car.root.getObjectByName('wipers');
    expect(wipers).toBeDefined();
    const blades = wipers?.children.filter((child) => child.name === 'wiper:blade') ?? [];
    const arms = wipers?.children.filter((child) => child.name === 'wiper:arm') ?? [];
    expect(blades).toHaveLength(2);
    expect(arms).toHaveLength(2);
    car.root.updateMatrixWorld(true);
    const bounds = new Box3().setFromObject(wipers as Object3D);
    expect(bounds.min.z).toBeGreaterThan(BODY_LAYOUT.windshieldBaseZM - 0.02);
    expect(bounds.max.z).toBeLessThan(BODY_LAYOUT.windshieldBaseZM + 0.2);
    expect(bounds.min.y).toBeGreaterThan(BODY_LAYOUT.cowlHeightM - 0.01);
    // 刷片斜躺在玻璃下緣：最高點比前擋下緣高不到 20 公分，比駕駛的眼睛低 15 公分以上。
    expect(bounds.max.y).toBeLessThan(BODY_LAYOUT.cowlHeightM + 0.2);
    expect(bounds.max.y).toBeLessThan(PLAYER_CARS.sedan.eyeM[1] - 0.15);
    wipers?.traverse((object) => {
      expect(object.castShadow).toBe(false);
    });
    expect(Math.abs(bounds.max.x)).toBeLessThan(BODY_LAYOUT.cabinHalfWidthM);
  });

  test('後視鏡有鏡框：車內後視鏡是黑框 + 鏡面 + 支桿，車外後視鏡也有框', () => {
    const car = createCarMesh('sedan');
    car.root.updateMatrixWorld(true);
    const frame = car.root.getObjectByName('rearViewMirror:frame');
    const glass = car.root.getObjectByName('rearViewMirror:glass');
    const stem = car.root.getObjectByName('rearViewMirror:stem');
    expect(frame).toBeInstanceOf(Mesh);
    expect(glass).toBeInstanceOf(Mesh);
    expect(stem).toBeInstanceOf(Mesh);
    const frameBox = new Box3().setFromObject(frame as Object3D);
    const glassBox = new Box3().setFromObject(glass as Object3D);
    // 鏡面比鏡框小一圈、在鏡框朝後（朝駕駛）的那一面。
    expect(glassBox.getSize(new Vector3()).x).toBeLessThan(frameBox.getSize(new Vector3()).x);
    expect(glassBox.min.y).toBeGreaterThan(frameBox.min.y);
    expect(glassBox.max.y).toBeLessThan(frameBox.max.y);
    expect(glassBox.getCenter(new Vector3()).z).toBeGreaterThan(frameBox.getCenter(new Vector3()).z);
    // 鏡框是深色的，鏡面是亮的金屬面，兩者分得出來。
    const frameMaterial = (frame as Mesh).material as MeshStandardMaterial;
    const glassMaterial = (glass as Mesh).material as MeshStandardMaterial;
    expect(frameMaterial.color.getHSL({ h: 0, s: 0, l: 0 }).l).toBeLessThan(0.3);
    expect(glassMaterial.color.getHSL({ h: 0, s: 0, l: 0 }).l).toBeGreaterThan(0.6);
    expect(glassMaterial.metalness).toBe(1);
    // 支桿把鏡子接到頂篷：最高點貼近車頂，鏡子整個在車頂下方。
    const stemBox = new Box3().setFromObject(stem as Object3D);
    expect(stemBox.max.y).toBeGreaterThan(frameBox.max.y);
    expect(stemBox.max.y).toBeLessThan(VEHICLE_CONFIG_SI.heightM);
    expect(stemBox.max.y).toBeGreaterThan(VEHICLE_CONFIG_SI.heightM - 0.12);
    // 支桿很短（不到 15 公分），下端接在鏡殼上緣。
    expect(stemBox.getSize(new Vector3()).length()).toBeLessThan(0.15);
    expect(stemBox.min.y).toBeLessThan(frameBox.max.y + 0.01);

    // 鏡框外面還有一圈鍍鉻邊，背後是深色鏡殼：由外到內是亮邊 → 黑框 → 鏡面。
    const rim = car.root.getObjectByName('rearViewMirror:rim');
    const housing = car.root.getObjectByName('rearViewMirror:housing');
    expect(rim).toBeInstanceOf(Mesh);
    expect(housing).toBeInstanceOf(Mesh);
    const rimMaterial = (rim as Mesh).material as MeshStandardMaterial;
    expect(rimMaterial.metalness).toBe(1);
    expect(rimMaterial.color.getHSL({ h: 0, s: 0, l: 0 }).l).toBeGreaterThan(0.6);
    const rimSize = new Box3().setFromObject(rim as Object3D).getSize(new Vector3());
    expect(rimSize.x).toBeGreaterThan(frameBox.getSize(new Vector3()).x);
    // 整組掛在前擋上緣前方的玻璃內側、車艙中線上，低於車頂、高於駕駛的眼睛。
    const mirrorBox = new Box3().setFromObject(car.root.getObjectByName('rearViewMirror') as Object3D);
    expect(mirrorBox.max.z).toBeLessThan(BODY_LAYOUT.windshieldTopZM + 0.01);
    expect(mirrorBox.min.z).toBeGreaterThan(BODY_LAYOUT.windshieldTopZM - 0.25);
    expect(mirrorBox.min.y).toBeGreaterThan(PLAYER_CARS.sedan.eyeM[1]);
    expect(Math.abs(mirrorBox.getCenter(new Vector3()).x)).toBeLessThan(0.02);
    // 鏡殼不穿出玻璃：最高點低於它最前緣那裡的玻璃表面。
    const headBox = new Box3().setFromObject(car.root.getObjectByName('rearViewMirror:head') as Object3D);
    expect(headBox.max.y).toBeLessThan(bodyTopHeightM(headBox.min.z, 0));

    const doorFrames: Object3D[] = [];
    car.root.traverse((object) => {
      if (object.name === 'doorMirror:frame') {
        doorFrames.push(object);
      }
    });
    expect(doorFrames).toHaveLength(2);
  });
});

describe('燈號 carLightsFor / setCarLights', () => {
  const drive = (throttle: -1 | 0 | 1, brake = false): DriveInput => ({
    throttle,
    steer: 0,
    brake,
  });

  test('煞車燈：踩剎車，或油門與行進方向相反；滑行與加速不亮', () => {
    expect(carLightsFor(drive(0, true), 3, 'forward').braking).toBe(true);
    expect(carLightsFor(drive(-1), 3, 'reverse').braking).toBe(true);
    expect(carLightsFor(drive(1), -2, 'forward').braking).toBe(true);
    expect(carLightsFor(drive(0), 3, 'forward').braking).toBe(false);
    expect(carLightsFor(drive(1), 3, 'forward').braking).toBe(false);
    expect(carLightsFor(drive(-1), -2, 'reverse').braking).toBe(false);
    expect(carLightsFor(drive(0), 0, 'reverse').braking).toBe(false);
    // 頂著東西踩油門：每一步被彈回一點點，不算煞車。
    expect(carLightsFor(drive(1), -0.05, 'forward').braking).toBe(false);
  });

  test('倒車燈：掛著 R 檔就亮（停著沒踩油門也亮）；D 檔不亮', () => {
    expect(carLightsFor(drive(-1), -2, 'reverse').reversing).toBe(true);
    expect(carLightsFor(drive(0), 0, 'reverse').reversing).toBe(true);
    // 剛從 D 切到 R、車還在往前滑：倒車燈已經亮了。
    expect(carLightsFor(drive(-1), 3, 'reverse').reversing).toBe(true);
    expect(carLightsFor(drive(1), 0, 'forward').reversing).toBe(false);
    expect(carLightsFor(drive(0), 0, 'forward').reversing).toBe(false);
    // D 檔被撞得往後退不算倒車。
    expect(carLightsFor(drive(0), -1, 'forward').reversing).toBe(false);
  });

  test('頭燈常亮；尾燈平常微亮、煞車時加亮；倒車燈平常不亮', () => {
    const car = createCarMesh('sedan');
    const emissiveIntensities = new Map<number, number>();
    car.root.traverse((object) => {
      if (object instanceof Mesh && object.material instanceof MeshStandardMaterial) {
        emissiveIntensities.set(object.material.emissive.getHex(), object.material.emissiveIntensity);
      }
    });
    expect(emissiveIntensities.get(CAR_VISUAL_CONFIG.headlightColor)).toBeGreaterThan(1);

    expect(car.taillightMaterial.emissive.getHex()).toBe(CAR_VISUAL_CONFIG.taillightColor);
    expect(car.taillightMaterial.emissiveIntensity).toBe(CAR_VISUAL_CONFIG.taillightEmissiveIntensity);
    expect(car.reverseLightMaterial.emissiveIntensity).toBe(0);

    setCarLights(car, { braking: true, reversing: true });
    expect(car.taillightMaterial.emissiveIntensity).toBeGreaterThan(
      2 * CAR_VISUAL_CONFIG.taillightEmissiveIntensity,
    );
    expect(car.reverseLightMaterial.emissiveIntensity).toBeGreaterThan(1);

    setCarLights(car, { braking: false, reversing: false });
    expect(car.taillightMaterial.emissiveIntensity).toBe(CAR_VISUAL_CONFIG.taillightEmissiveIntensity);
    expect(car.reverseLightMaterial.emissiveIntensity).toBe(0);
  });
});

describe('車位標線 spotMarkings', () => {
  /** 標線網格在世界座標的外框。 */
  function worldBounds(headingDeg: number): Box3 {
    const markings = createSpotMarkings(
      parkingSpotFromFt({ centerXFt: 40, centerZFt: -25, widthFt: 9, lengthFt: 18, headingDeg }),
    );
    markings.updateMatrixWorld(true);
    return new Box3().setFromObject(markings, true);
  }

  test('heading 0：外緣剛好是 9×18 ft 的車位邊界，中心在車位中心', () => {
    const bounds = worldBounds(0);
    expect(bounds.min.x).toBeCloseTo(ftToM(40 - 4.5), 6);
    expect(bounds.max.x).toBeCloseTo(ftToM(40 + 4.5), 6);
    expect(bounds.min.z).toBeCloseTo(ftToM(-25 - 9), 6);
    expect(bounds.max.z).toBeCloseTo(ftToM(-25 + 9), 6);
  });

  test('heading 90°：長邊轉到東西向（X）', () => {
    const bounds = worldBounds(90);
    expect(bounds.max.x - bounds.min.x).toBeCloseTo(ftToM(18), 6);
    expect(bounds.max.z - bounds.min.z).toBeCloseTo(ftToM(9), 6);
    expect((bounds.min.x + bounds.max.x) / 2).toBeCloseTo(ftToM(40), 6);
    expect((bounds.min.z + bounds.max.z) / 2).toBeCloseTo(ftToM(-25), 6);
  });

  test('平貼地面、略高於地面，面朝上', () => {
    const bounds = worldBounds(30);
    expect(bounds.min.y).toBeCloseTo(SPOT_MARKING_CONFIG.liftM, 9);
    expect(bounds.max.y).toBeCloseTo(SPOT_MARKING_CONFIG.liftM, 9);
    expect(SPOT_MARKING_CONFIG.liftM).toBeGreaterThan(0);
    expect(SPOT_MARKING_CONFIG.liftM).toBeLessThan(ftToM(0.1));

    const markings = createSpotMarkings(
      parkingSpotFromFt({ centerXFt: 0, centerZFt: 0, widthFt: 9, lengthFt: 18, headingDeg: 0 }),
    );
    const normals = markings.geometry.getAttribute('normal');
    for (let index = 0; index < normals.count; index += 1) {
      expect(normals.getY(index)).toBeCloseTo(1, 9);
    }
  });

  test('是空心外框：車位中心沒有標線，線寬內才有', () => {
    const markings = createSpotMarkings(
      parkingSpotFromFt({ centerXFt: 0, centerZFt: 0, widthFt: 9, lengthFt: 18, headingDeg: 0 }),
    );
    const positions = markings.geometry.getAttribute('position');
    const innerHalfWidthM = ftToM(4.5) - SPOT_MARKING_CONFIG.lineWidthM;
    const innerHalfLengthM = ftToM(9) - SPOT_MARKING_CONFIG.lineWidthM;
    // 頂點存成 float32，容差要比 float32 的誤差大。
    const tolerance = 1e-6;
    expect(positions.count).toBeGreaterThan(0);
    for (let index = 0; index < positions.count; index += 1) {
      const insideHole =
        Math.abs(positions.getX(index)) < innerHalfWidthM - tolerance &&
        Math.abs(positions.getZ(index)) < innerHalfLengthM - tolerance;
      expect(insideHole).toBe(false);
    }
  });

  test('方向箭頭：在車位正中間，比標線高一點，寬的那一頭指向車頭該朝的方向', () => {
    const arrow = createSpotArrow(parkingSpotFromFt({ centerXFt: 40, centerZFt: -25, widthFt: 9, lengthFt: 18, headingDeg: 90 }));
    arrow.updateMatrixWorld(true);
    const bounds = new Box3().setFromObject(arrow, true);
    expect((bounds.min.x + bounds.max.x) / 2).toBeCloseTo(ftToM(40), 6);
    expect((bounds.min.z + bounds.max.z) / 2).toBeCloseTo(ftToM(-25), 6);
    expect(bounds.min.y).toBeGreaterThan(SPOT_MARKING_CONFIG.liftM);
    const shape = arrow.getObjectByName('spotArrow') as Mesh;
    const corners = shape.geometry.getAttribute('position');
    const points = Array.from({ length: corners.count }, (_, index) => new Vector3().fromBufferAttribute(corners, index).applyMatrix4(shape.matrixWorld));
    // 最寬的那一對點在中心以東：箭頭朝 90°（東）。
    const widest = points.reduce((a, b) => (Math.abs(b.z - ftToM(-25)) > Math.abs(a.z - ftToM(-25)) ? b : a));
    expect(widest.x).toBeGreaterThan(ftToM(40));
  });
});

describe('磨損的漆面 spotMarkings 材質', () => {
  const markings = createSpotMarkings(
    parkingSpotFromFt({ centerXFt: 0, centerZFt: 0, widthFt: 9, lengthFt: 18, headingDeg: 0 }),
  );

  test('半透明（剝落處透出柏油）、不寫深度、只收陰影', () => {
    const material = markings.material;
    expect(material).toBeInstanceOf(MeshStandardMaterial);
    if (!(material instanceof MeshStandardMaterial)) {
      return;
    }
    expect(material.transparent).toBe(true);
    expect(material.depthWrite).toBe(false);
    expect(markings.receiveShadow).toBe(true);
    expect(markings.castShadow).toBe(false);
  });

  test('磨損的片段插得進這一版 three 的 MeshStandardMaterial', () => {
    const source = {
      vertexShader: ShaderLib.standard.vertexShader,
      fragmentShader: ShaderLib.standard.fragmentShader,
    };
    patchPaintShader(source);
    expect(source.vertexShader).toContain('vPaintXZ = transformed.xz;');
    expect(source.fragmentShader).toContain('diffuseColor.a *= paintCoverage;');
    expect(source.fragmentShader).not.toContain('#include <map_fragment>');
    expect(() =>
      patchPaintShader({ vertexShader: 'void main() {}', fragmentShader: 'void main() {}' }),
    ).toThrow();
  });

  test('磨損有限度：線仍然清楚到能停車對位', () => {
    const config = SPOT_MARKING_CONFIG;
    // 剝落噪聲的平均是 0.5：磨損量低於它，就有過半的漆留著。
    expect(config.baseWear).toBeGreaterThan(0);
    expect(config.baseWear).toBeLessThan(0.35);
    // 線的正中央、沒被輪胎壓過的地方，即使在整段磨損最重處也還有漆。
    expect(config.baseWear + config.patchWear).toBeLessThan(0.6);
    expect(config.opacity).toBeGreaterThan(0.8);
    expect(config.fadeMin).toBeGreaterThan(0.5);
    // 輪胎磨痕在車位寬度以內。
    expect(config.tireTrackOffsetM + config.tireTrackHalfWidthM).toBeLessThan(ftToM(4.5));
  });
});

describe('固定鏡頭 createPresetCamera（?cam=）', () => {
  const spot = parkingSpotFromFt({
    centerXFt: 20,
    centerZFt: -60,
    widthFt: 9,
    lengthFt: 18,
    headingDeg: 0,
  });

  /** 鏡頭的視線方向（世界座標，單位長）。 */
  function viewDirection(camera: ReturnType<typeof createPresetCamera>): Vector3 {
    return camera.getWorldDirection(new Vector3());
  }

  test('follow：與跟隨鏡頭對準車時的位置、朝向相同，與車位無關', () => {
    const preset = createPresetCamera('follow', 10, -20, spot);
    const follow = createFollowCamera(10, -20).camera;
    expect(preset.position.distanceTo(follow.position)).toBeCloseTo(0, DIGITS);
    expect(preset.quaternion.angleTo(follow.quaternion)).toBeCloseTo(0, DIGITS);
  });

  test('top：在車位正上方垂直往下看，畫面上方是北（−Z），與車在哪裡無關', () => {
    const camera = createPresetCamera('top', 10, -20, spot);
    expect(camera.position.x).toBeCloseTo(spot.x, DIGITS);
    expect(camera.position.y).toBeCloseTo(FIXED_CAMERA_CONFIG.topHeightM, DIGITS);
    expect(camera.position.z).toBeCloseTo(spot.z, DIGITS);
    const direction = viewDirection(camera);
    expect(direction.x).toBeCloseTo(0, DIGITS);
    expect(direction.y).toBeCloseTo(-1, DIGITS);
    expect(direction.z).toBeCloseTo(0, DIGITS);
    // 鏡頭本地的 +Y 是畫面上方。
    const screenUp = new Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
    expect(screenUp.x).toBeCloseTo(0, DIGITS);
    expect(screenUp.z).toBeCloseTo(-1, DIGITS);

    const elsewhere = createPresetCamera('top', -99, 99, spot);
    expect(elsewhere.position.distanceTo(camera.position)).toBeCloseTo(0, DIGITS);
  });

  test('spot_low：低於車頂、在車位外側，視線朝向車位中心', () => {
    const camera = createPresetCamera('spot_low', 10, -20, spot);
    expect(camera.position.y).toBeLessThan(VEHICLE_CONFIG_SI.heightM);
    expect(camera.position.y).toBeGreaterThan(0);
    expect(Math.abs(camera.position.x - spot.x)).toBeGreaterThan(spot.widthM / 2);

    const toSpot = new Vector3(
      spot.x,
      FIXED_CAMERA_CONFIG.spotLowLookAtHeightM,
      spot.z,
    ).sub(camera.position);
    expect(viewDirection(camera).angleTo(toSpot)).toBeCloseTo(0, DIGITS);
  });

  test('spot_low：鏡頭位置跟著車位的方向轉', () => {
    const turned = parkingSpotFromFt({
      centerXFt: 20,
      centerZFt: -60,
      widthFt: 9,
      lengthFt: 18,
      headingDeg: 90,
    });
    const camera = createPresetCamera('spot_low', 0, 0, turned);
    // heading 90°：前方是 +X、右方是 +Z。
    expect(camera.position.x - turned.x).toBeCloseTo(FIXED_CAMERA_CONFIG.spotLowAheadM, DIGITS);
    expect(camera.position.z - turned.z).toBeCloseTo(FIXED_CAMERA_CONFIG.spotLowLateralM, DIGITS);
  });
});

describe('展示登錄表 showcase（?show=）', () => {
  test('本階段登錄了 car_sedan 與 parking_spot', () => {
    expect(SHOWCASE_IDS).toContain('car_sedan');
    expect(SHOWCASE_IDS).toContain('parking_spot');
  });

  test.each(SHOWCASE_IDS)('%s：建得出物件，擺在原點附近而且有大小', (id) => {
    const object = createShowcaseObject(id);
    expect(object).toBeInstanceOf(Object3D);
    if (object === undefined) {
      return;
    }
    const box = new Box3().setFromObject(object);
    const center = box.getCenter(new Vector3());
    const size = box.getSize(new Vector3());
    expect(Math.abs(center.x)).toBeLessThan(ftToM(1));
    expect(Math.abs(center.z)).toBeLessThan(ftToM(1));
    // 車與車位都大於 5 ft；關卡的障礙物與街上的設備有小的（護柱 0.8 ft、咪錶 0.5 ft）。
    expect(Math.max(size.x, size.z)).toBeGreaterThan(ftToM(/^(obstacle|furniture)_/.test(id) ? 0.4 : 5));
  });

  test('每次建立的是新的物件', () => {
    expect(createShowcaseObject('car_sedan')).not.toBe(createShowcaseObject('car_sedan'));
  });

  test.each(['', 'nope', 'CAR_SEDAN', 'toString', 'constructor', '__proto__'])(
    '未知 id %j → undefined',
    (id) => {
      expect(createShowcaseObject(id)).toBeUndefined();
    },
  );
});
