// 2D 碰撞：分離軸測試（平行、旋轉、角對邊、剛好相切）、邊界盒、車身與輪胎的外形、拆成幾塊的東西、路緣與界線。
import { describe, expect, test } from 'vitest';
import { degToRad, ftToM, mToFt } from '../src/core/units';
import {
  BOUNDS_WALL_THICKNESS_FT,
  boundsWallsFt,
  obbCorners,
  obbFromFt,
  obbRadius,
  obbsOverlap,
  obstacleOf,
  place,
  shapeOf,
  vehicleHits,
  vehicleObb,
  vehicleWithin,
  type Obb,
  type ObbFt,
  type Obstacle,
  type Shape,
} from '../src/level/collision';
import { vehicleCorners, type VehicleState } from '../src/vehicle/bicycleModel';
import { PLAYER_CARS } from '../src/vehicle/playerCars';

/** 英尺／度寫的矩形，測試讀起來直接。 */
function box(xFt: number, zFt: number, widthFt: number, lengthFt: number, headingDeg = 0): Obb {
  return obbFromFt({ centerXFt: xFt, centerZFt: zFt, widthFt, lengthFt, headingDeg });
}

function vehicleAt(xFt: number, zFt: number, headingDeg = 0): VehicleState {
  return { x: ftToM(xFt), z: ftToM(zFt), headingRad: degToRad(headingDeg), speedMps: 0, steerRad: 0 };
}

/** 兩個方向都要得到同一個答案。 */
function overlapBothWays(a: Obb, b: Obb): boolean {
  const forwardResult = obbsOverlap(a, b);
  expect(obbsOverlap(b, a)).toBe(forwardResult);
  return forwardResult;
}

describe('obbFromFt 與外框', () => {
  test('英尺／度 → 公尺／弧度，寬長各取一半', () => {
    expect(box(10, -20, 6, 15, 90)).toEqual({
      x: ftToM(10),
      z: ftToM(-20),
      halfWidthM: ftToM(3),
      halfLengthM: ftToM(7.5),
      headingRad: Math.PI / 2,
    });
  });

  test('四個角：heading 0 時長沿 Z、寬沿 X；heading 90 時互換', () => {
    const north = obbCorners(box(0, 0, 6, 15, 0)).map((corner) => [mToFt(corner.x), mToFt(corner.z)]);
    expect(north[0]?.[0]).toBeCloseTo(-3, 9);
    expect(north[0]?.[1]).toBeCloseTo(-7.5, 9);
    expect(north[2]?.[0]).toBeCloseTo(3, 9);
    expect(north[2]?.[1]).toBeCloseTo(7.5, 9);

    const east = obbCorners(box(0, 0, 6, 15, 90)).map((corner) => [mToFt(corner.x), mToFt(corner.z)]);
    for (const [xFt = 0, zFt = 0] of east) {
      expect(Math.abs(xFt)).toBeCloseTo(7.5, 9);
      expect(Math.abs(zFt)).toBeCloseTo(3, 9);
    }
  });

  test('車身的外框：5.54 × 15 ft，與車同中心同方向（比含後視鏡的 vehicleCorners() 每邊窄 0.23 ft）', () => {
    const vehicle = vehicleAt(12, -7, 37);
    const body = vehicleObb(vehicle);
    expect(mToFt(body.halfWidthM) * 2).toBeCloseTo(5.54, 9);
    expect(mToFt(body.halfLengthM) * 2).toBeCloseTo(15, 9);
    expect(body).toMatchObject({ x: vehicle.x, z: vehicle.z, headingRad: vehicle.headingRad });
    const fromVehicle = vehicleCorners(vehicle);
    obbCorners(body).forEach((corner, index) => {
      const other = fromVehicle[index];
      expect(mToFt(Math.hypot(corner.x - (other?.x ?? NaN), corner.z - (other?.z ?? NaN)))).toBeCloseTo(0.23, 9);
    });
  });
});

describe('obbsOverlap：分離軸', () => {
  test('平行：重疊、分開、一個包住另一個', () => {
    expect(overlapBothWays(box(0, 0, 4, 4), box(3, 0, 4, 4))).toBe(true);
    expect(overlapBothWays(box(0, 0, 4, 4), box(5, 0, 4, 4))).toBe(false);
    expect(overlapBothWays(box(0, 0, 4, 4), box(0, 5, 4, 4))).toBe(false);
    expect(overlapBothWays(box(0, 0, 10, 10), box(1, 1, 2, 2))).toBe(true);
    expect(overlapBothWays(box(0, 0, 4, 4), box(0, 0, 4, 4))).toBe(true);
  });

  test('剛好相切（間隙 0）不算重疊；再靠近一點就算', () => {
    // 邊貼邊：座標取 2 的次方的公尺值，相加沒有浮點誤差。
    const left: Obb = { x: 0, z: 0, halfWidthM: 1, halfLengthM: 1, headingRad: 0 };
    const touching: Obb = { x: 2, z: 0, halfWidthM: 1, halfLengthM: 1, headingRad: 0 };
    expect(overlapBothWays(left, touching)).toBe(false);
    expect(overlapBothWays(left, { ...touching, x: 2 - 1e-6 })).toBe(true);
    expect(overlapBothWays(left, { ...touching, x: 2 + 1e-6 })).toBe(false);
    // 角碰角。
    expect(overlapBothWays(left, { ...touching, z: 2 })).toBe(false);
  });

  test('旋轉 45° 的方塊：外接 AABB 重疊但實際沒碰到（要靠旋轉那一方的軸分開）', () => {
    // 邊長 4 的方塊轉 45°，尖角朝 ±X、±Z，角到中心 2√2 ≈ 2.83。
    const diamond = box(0, 0, 4, 4, 45);
    // 放在右上角的小方塊：落在 diamond 的 AABB（±2.83）裡，但在斜邊外面。
    expect(overlapBothWays(diamond, box(2.4, -2.4, 1, 1))).toBe(false);
    // 往中心移，壓到斜邊。
    expect(overlapBothWays(diamond, box(1.6, -1.6, 1, 1))).toBe(true);
  });

  test('角對邊：尖角剛好沒碰到邊、戳進邊裡', () => {
    const diamond = box(0, 0, 4, 4, 45);
    const reachFt = 2 * Math.SQRT2;
    // 牆的左緣在 x = wallLeft；尖角在 x = reach。
    const wallAt = (leftFt: number): Obb => box(leftFt + 1, 0, 2, 20);
    expect(overlapBothWays(diamond, wallAt(reachFt + 0.01))).toBe(false);
    expect(overlapBothWays(diamond, wallAt(reachFt - 0.01))).toBe(true);
  });

  test('兩個都旋轉：十字交叉重疊；平行錯開不重疊', () => {
    expect(overlapBothWays(box(0, 0, 2, 20, 30), box(0, 0, 2, 20, 120))).toBe(true);
    // 同樣斜 30° 的兩條長條，沿法線方向錯開 3 ft（各寬 2 ft）。
    const normalX = Math.cos(degToRad(30));
    const normalZ = Math.sin(degToRad(30));
    expect(overlapBothWays(box(0, 0, 2, 20, 30), box(3 * normalX, 3 * normalZ, 2, 20, 30))).toBe(false);
    expect(overlapBothWays(box(0, 0, 2, 20, 30), box(1.9 * normalX, 1.9 * normalZ, 2, 20, 30))).toBe(true);
  });

  test('heading 差 180° 或 360° 是同一個矩形', () => {
    const other = box(3, 1, 2, 6, 20);
    for (const heading of [20, 200]) {
      expect(overlapBothWays(box(0, 0, 4, 9, heading), other)).toBe(
        obbsOverlap(box(0, 0, 4, 9, 20), other),
      );
    }
  });
});

describe('粗篩（外接圓）', () => {
  test('外接圓半徑 = 中心到角', () => {
    expect(mToFt(obbRadius(box(0, 0, 6, 8)))).toBeCloseTo(5, 9);
  });

});

describe('boundsWallsFt：四面邊界', () => {
  const bounds = { minXFt: -22, minZFt: -48, maxXFt: 34, maxZFt: 44 };
  const walls = boundsWallsFt(bounds).map(obbFromFt);

  test('四面牆貼在範圍外側，內緣剛好在 bounds 上', () => {
    const wallsFt = boundsWallsFt(bounds);
    expect(wallsFt).toHaveLength(4);
    const edges = (wall: ObbFt): readonly number[] => [
      wall.centerXFt - wall.widthFt / 2,
      wall.centerXFt + wall.widthFt / 2,
      wall.centerZFt - wall.lengthFt / 2,
      wall.centerZFt + wall.lengthFt / 2,
    ];
    const [west, east, north, south] = wallsFt.map(edges);
    expect(west?.[1]).toBe(bounds.minXFt);
    expect(east?.[0]).toBe(bounds.maxXFt);
    expect(north?.[3]).toBe(bounds.minZFt);
    expect(south?.[2]).toBe(bounds.maxZFt);
    for (const wall of wallsFt) {
      expect(Math.min(wall.widthFt, wall.lengthFt)).toBe(BOUNDS_WALL_THICKNESS_FT);
      expect(wall.headingDeg).toBe(0);
    }
  });

  test('範圍內的車（貼著邊也算）不會撞到；任何一邊超出一點就撞到那一面', () => {
    // 車身 5.54×15 ft、車頭朝北：左緣 x−2.77、前緣 z−7.5。
    expect(vehicleHits(vehicleAt(0, 0), walls)).toEqual([]);
    expect(vehicleHits(vehicleAt(-19.2, 0), walls)).toEqual([]);
    expect(vehicleHits(vehicleAt(-19.3, 0), walls)).toEqual([0]);
    expect(vehicleHits(vehicleAt(31.3, 0), walls)).toEqual([1]);
    expect(vehicleHits(vehicleAt(0, -40.6), walls)).toEqual([2]);
    expect(vehicleHits(vehicleAt(0, 36.6), walls)).toEqual([3]);
  });

  test('角落：同時壓到兩面牆，沒有縫可以鑽出去', () => {
    expect(vehicleHits(vehicleAt(-19.5, -41), walls)).toEqual([0, 2]);
    expect(vehicleHits(vehicleAt(31.5, 37), walls)).toEqual([1, 3]);
    // 斜著頂在角落外面一點的地方也一定碰到至少一面。
    expect(vehicleHits(vehicleAt(-23, -49, 45), walls).length).toBeGreaterThan(0);
  });
});

describe('vehicleHits', () => {
  const cone = box(0, -12, 1.2, 1.2);
  const car = box(12, 0, 6, 15, 90);

  test('沒有障礙物、或都離得遠 → 空的', () => {
    expect(vehicleHits(vehicleAt(0, 0), [])).toEqual([]);
    expect(vehicleHits(vehicleAt(0, 20), [cone, car])).toEqual([]);
  });

  test('車頭前緣在 z = −7.5：錐的近緣在 −11.4，往前 3.8 ft 還沒碰到、4 ft 碰到', () => {
    expect(vehicleHits(vehicleAt(0, -3.8), [cone, car])).toEqual([]);
    expect(vehicleHits(vehicleAt(0, -4), [cone, car])).toEqual([0]);
  });

  test('回傳的是索引，同時壓到多個就全部列出（由小到大）', () => {
    // 橫停的車佔 x ∈ [4.5, 19.5]、z ∈ [−3, 3]；車在 (2.5, −6) 朝北，車身 x ∈ [−0.5, 5.5]、z ∈ [−13.5, 1.5]，同時壓到錐與車。
    expect(vehicleHits(vehicleAt(2.5, -6), [cone, car])).toEqual([0, 1]);
    expect(vehicleHits(vehicleAt(2.5, -6), [car, cone])).toEqual([0, 1]);
    expect(vehicleHits(vehicleAt(8, 6), [cone, car])).toEqual([1]);
  });

  test('車轉了方向：橫著過得去的地方，斜著會掃到', () => {
    // 錐在車的右前方：車朝北時右緣 x = 2.77，錐的左緣 x = 3.4。
    const sideCone = box(4, -5, 1.2, 1.2);
    expect(vehicleHits(vehicleAt(0, 0, 0), [sideCone])).toEqual([]);
    expect(vehicleHits(vehicleAt(0, 0, 30), [sideCone])).toEqual([0]);
  });
});

describe('玩家車的車身：量模型得來的外形，寬 5.54 ft、長 15 ft', () => {
  test('側面：後視鏡突出的 0.23 ft 不算，車身 2.77 ft 才算', () => {
    // 柱子的近緣離車中心 2.9 ft（含後視鏡的外框會撞到）、2.775 ft（剛好在車身外）、2.75 ft（壓到車身）。
    const post = (edgeFt: number): Obb => box(edgeFt + 0.5, 2, 1, 1);
    expect(vehicleHits(vehicleAt(0, 0), [post(2.9)])).toEqual([]);
    expect(vehicleHits(vehicleAt(0, 0), [post(2.775)])).toEqual([]);
    expect(vehicleHits(vehicleAt(0, 0), [post(2.75)])).toEqual([0]);
  });

  test('車頭車尾：7.5 ft', () => {
    for (const sign of [-1, 1]) {
      expect(vehicleHits(vehicleAt(0, 0), [box(0, sign * 8.01, 1, 1)])).toEqual([]);
      expect(vehicleHits(vehicleAt(0, 0), [box(0, sign * 7.99, 1, 1)])).toEqual([0]);
    }
  });

  test('四個角是圓的：伸進外框的尖角、還沒碰到保險桿的不算，再進去一點才算', () => {
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const blockWithCornerAt = (insetFt: number): Obb => box(sx * (2.77 - insetFt + 1), sz * (7.5 - insetFt + 1), 2, 2);
        expect(obbsOverlap(vehicleObb(vehicleAt(0, 0)), blockWithCornerAt(0.15))).toBe(true);
        expect(vehicleHits(vehicleAt(0, 0), [blockWithCornerAt(0.15)])).toEqual([]);
        expect(vehicleHits(vehicleAt(0, 0), [blockWithCornerAt(0.25)])).toEqual([0]);
      }
    }
  });

  test('外形跟著車轉', () => {
    // 車朝東：車頭在 +X 7.5 ft，側面在 ±Z 2.77 ft。
    expect(vehicleHits(vehicleAt(0, 0, 90), [box(8.01, 0, 1, 1)])).toEqual([]);
    expect(vehicleHits(vehicleAt(0, 0, 90), [box(7.99, 0, 1, 1)])).toEqual([0]);
    expect(vehicleHits(vehicleAt(0, 0, 90), [box(-2, 3.28, 1, 1)])).toEqual([]);
    expect(vehicleHits(vehicleAt(0, 0, 90), [box(-2, 3.25, 1, 1)])).toEqual([0]);
  });

  test('vehicleWithin：離車身不到 margin 才算；margin 0 就是 vehicleHits', () => {
    const wall = box(0, -7.5 - 0.8 - 1, 20, 2);
    expect(vehicleWithin(vehicleAt(0, 0), wall, 0)).toBe(false);
    expect(vehicleWithin(vehicleAt(0, 0), wall, ftToM(0.79))).toBe(false);
    expect(vehicleWithin(vehicleAt(0, 0), wall, ftToM(0.81))).toBe(true);
    expect(vehicleWithin(vehicleAt(0, 300), wall, ftToM(1))).toBe(false);
  });
});

/** 用英尺寫的一塊外形：[往右, 往前]，放在 (xFt, zFt)、轉 headingDeg。 */
function shape(outlineFt: readonly (readonly [number, number])[], xFt = 0, zFt = 0, headingDeg = 0): Shape {
  const outline = outlineFt.map(([right, ahead]) => [ftToM(right), ftToM(ahead)] as const);
  return shapeOf(place(outline, { x: ftToM(xFt), z: ftToM(zFt), headingRad: degToRad(headingDeg) }));
}

describe('真實外形：看得到的地方才撞得到', () => {
  const hull = [[-3, 7], [0, 10], [3, 7], [3, -10], [-3, -10]] as const;

  test('車頭尖的車停在前面：貼著它外框的空角落不算，碰到斜的那一邊才算', () => {
    // 對方在正前方、車頭對著我：尖端在 z = −10，兩側在 z = −13。
    const parked = { ...box(0, -20, 6, 20, 180), shapes: [shape(hull, 0, -20, 180)] };
    // 我的右前角（x 2.65、離車頭 0.34）只碰得到外框的空角落。
    expect(vehicleHits(vehicleAt(-5.2, -3.6), [box(0, -20, 6, 20, 180)])).toEqual([0]);
    expect(vehicleHits(vehicleAt(-5.2, -3.6), [parked])).toEqual([]);
    expect(vehicleHits(vehicleAt(0, -2.4), [parked])).toEqual([]);
    expect(vehicleHits(vehicleAt(0, -2.6), [parked])).toEqual([0]);
  });

  test('拆成幾塊的東西：開口裡面進得去，碰到任何一塊只算一個', () => {
    const corral = obstacleOf([shape([[-4, 8], [-3.8, 8], [-3.8, -8], [-4, -8]]), shape([[3.8, 8], [4, 8], [4, -8], [3.8, -8]]), shape([[-4, 8], [4, 8], [4, 7.8], [-4, 7.8]])]);
    expect(vehicleHits(vehicleAt(0, 0), [corral])).toEqual([]);
    expect(vehicleHits(vehicleAt(1.1, 0), [corral])).toEqual([0]);
    expect(vehicleHits(vehicleAt(0, -0.4), [corral])).toEqual([0]);
    expect(vehicleHits(vehicleAt(1.1, -0.4), [corral])).toEqual([0]);
  });

  test('外框是包住每一塊的正矩形', () => {
    const { x, z, halfWidthM, halfLengthM, headingRad } = obstacleOf([shape([[0, 2], [2, 0], [0, -2]], 1, 0), shape([[0, 1], [0, -1]], -4, 5)]);
    expect([x, z, halfWidthM, halfLengthM].map((value) => Number(mToFt(value).toFixed(9)))).toEqual([-0.5, 2, 3.5, 4]);
    expect(headingRad).toBe(0);
  });
});

describe('路緣（矮的外形）：只看輪胎', () => {
  const { tiresM } = PLAYER_CARS.sedan;
  const tireFt = tiresM.flatMap((tire) => tire.map(([right, ahead]) => [mToFt(right), mToFt(ahead)] as const));
  const sideFt = Math.max(...tireFt.map(([right]) => right));
  const frontFt = Math.max(...tireFt.map(([, ahead]) => ahead));
  const low = (piece: Shape): Shape => ({ ...piece, low: true });
  /** 一條線當路緣：車的右邊、x = xFt。 */
  const sideCurb = (xFt: number): Obstacle => obstacleOf([low(shape([[xFt, 30], [xFt, -30]]))]);
  const frontCurb = (aheadFt: number): Obstacle => obstacleOf([low(shape([[-30, aheadFt], [30, aheadFt]]))]);

  test('車身伸過路緣不算，輪胎壓到線才算', () => {
    expect(sideFt).toBeLessThan(2.77);
    expect(vehicleHits(vehicleAt(0, 0), [sideCurb(sideFt + 0.01)])).toEqual([]);
    expect(vehicleHits(vehicleAt(0, 0), [sideCurb(sideFt - 0.01)])).toEqual([0]);
    // 車頭懸過去 1.8 ft，前輪還沒到。
    expect(7.5 - frontFt).toBeGreaterThan(1.5);
    expect(vehicleHits(vehicleAt(0, 0), [frontCurb(frontFt + 0.01)])).toEqual([]);
    expect(vehicleHits(vehicleAt(0, 0), [frontCurb(frontFt - 0.01)])).toEqual([0]);
  });

  test('線在兩個前輪中間、還沒碰到任何一個輪子：不算', () => {
    const nose = obstacleOf([low(shape([[-1.2, 5], [1.2, 5]]))]);
    expect(vehicleHits(vehicleAt(0, 0), [nose])).toEqual([]);
    expect(vehicleHits(vehicleAt(1.5, 0), [nose])).toEqual([0]);
  });

  test('立在路緣後面的東西看車身：車頭懸過去就碰得到', () => {
    const post = shape([[-0.1, 7.2], [0.1, 7.2], [0.1, 7], [-0.1, 7]]);
    expect(vehicleHits(vehicleAt(0, 0), [obstacleOf([post])])).toEqual([0]);
    expect(vehicleHits(vehicleAt(0, 0), [obstacleOf([low(post)])])).toEqual([]);
  });

  test('一座島：路緣看輪胎、島上的柱子看車身，兩個一起碰到也是同一個東西', () => {
    const post = shape([[-0.1, 7.2], [0.1, 7.2], [0.1, 7], [-0.1, 7]]);
    const curb = low(shape([[-30, frontFt + 0.5], [30, frontFt + 0.5]]));
    const island = obstacleOf([curb, post]);
    expect(vehicleHits(vehicleAt(0, 0.6), [island])).toEqual([]);
    // 車頭先到柱子；再往前 0.6 ft，輪胎也壓到路緣。
    expect(vehicleHits(vehicleAt(0, 0), [island])).toEqual([0]);
    expect(vehicleHits(vehicleAt(0, -0.6), [island])).toEqual([0]);
  });
});
