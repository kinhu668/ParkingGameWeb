// 轎車的碰撞外形是量模型得來的：這裡重量一次，鎖住尺寸表裡的那幾個數（docs/web-c21-plan.md §2）。
import { Mesh, Vector3, type Object3D } from 'three';
import { describe, expect, test } from 'vitest';
import { mToFt } from '../src/core/units';
import { createCarMesh } from '../src/vehicle/carMesh';
import { PLAYER_CARS } from '../src/vehicle/playerCars';
import { VEHICLE_CONFIG_US } from '../src/vehicle/vehicleConfig';

const HITBOX_FT = {
  widthFt: mToFt(PLAYER_CARS.sedan.bodyWidthM),
  lengthFt: mToFt(PLAYER_CARS.sedan.lengthM),
  cornerRadiusFt: mToFt(PLAYER_CARS.sedan.cornerRadiusM),
};

interface FootprintPoint {
  /** 橫向、縱向離車中心（ft，絕對值）與離地高度（ft）。 */
  readonly acrossFt: number;
  readonly alongFt: number;
  readonly heightFt: number;
  readonly rear: boolean;
  readonly mirror: boolean;
}

/** 轎車模型每一個頂點（車在原點、車頭朝 −Z），標出是不是後視鏡的。 */
function footprint(detail: 'low' | 'high'): FootprintPoint[] {
  const car = createCarMesh('sedan', detail);
  car.root.updateMatrixWorld(true);
  const points: FootprintPoint[] = [];
  const vertex = new Vector3();
  const walk = (object: Object3D, inMirror: boolean): void => {
    const mirror = inMirror || object.name === 'doorMirror';
    if (object instanceof Mesh) {
      const position = object.geometry.getAttribute('position');
      for (let index = 0; index < position.count; index += 1) {
        vertex.fromBufferAttribute(position, index).applyMatrix4(object.matrixWorld);
        points.push({
          acrossFt: mToFt(Math.abs(vertex.x)),
          alongFt: mToFt(Math.abs(vertex.z)),
          heightFt: mToFt(vertex.y),
          rear: vertex.z > 0,
          mirror,
        });
      }
    }
    object.children.forEach((child) => walk(child, mirror));
  };
  walk(car.root, false);
  return points;
}

/** 點在不在「半寬 halfWidthFt、半長 halfLengthFt、圓角 radiusFt」的圓角矩形裡。 */
function insideRounded(point: FootprintPoint, halfWidthFt: number, halfLengthFt: number, radiusFt: number): boolean {
  const tolerance = 1e-6;
  const across = point.acrossFt - (halfWidthFt - radiusFt);
  const along = point.alongFt - (halfLengthFt - radiusFt);
  if (across <= 0 || along <= 0) {
    return point.acrossFt <= halfWidthFt + tolerance && point.alongFt <= halfLengthFt + tolerance;
  }
  return Math.hypot(across, along) <= radiusFt + tolerance;
}

describe.each(['high', 'low'] as const)('玩家車的碰撞外形對上轎車模型（%s）', (detail) => {
  const points = footprint(detail);
  const body = points.filter((point) => !point.mirror);
  const mirrors = points.filter((point) => point.mirror);
  const halfWidthFt = HITBOX_FT.widthFt / 2;
  const halfLengthFt = HITBOX_FT.lengthFt / 2;

  test('模型含後視鏡是 6 × 15 ft（舊的碰撞盒）；車身本身寬 5.524 ft、長 15 ft', () => {
    expect(2 * Math.max(...points.map((point) => point.acrossFt))).toBeCloseTo(VEHICLE_CONFIG_US.widthFt, 6);
    expect(2 * Math.max(...points.map((point) => point.alongFt))).toBeCloseTo(VEHICLE_CONFIG_US.lengthFt, 6);
    expect(2 * Math.max(...body.map((point) => point.acrossFt))).toBeCloseTo(5.524, 3);
    expect(2 * Math.max(...body.map((point) => point.alongFt))).toBeCloseTo(15, 6);
  });

  test('碰撞外形的寬與長：車身的寬進位到 0.01 ft，長度不變', () => {
    const bodyWidthFt = 2 * Math.max(...body.map((point) => point.acrossFt));
    expect(HITBOX_FT.widthFt).toBeGreaterThanOrEqual(bodyWidthFt);
    expect(HITBOX_FT.widthFt - bodyWidthFt).toBeLessThan(0.01);
    expect(HITBOX_FT.lengthFt).toBeCloseTo(VEHICLE_CONFIG_US.lengthFt, 9);
  });

  test('車身的每一個頂點都在圓角矩形裡（看起來碰到的一定算）', () => {
    const outside = body.filter(
      (point) => !insideRounded(point, halfWidthFt, halfLengthFt, HITBOX_FT.cornerRadiusFt),
    );
    expect(outside).toEqual([]);
  });

  test('圓角已經貼著車身：半徑再大 0.05 ft 車尾的角就露出去了（車頭的角還可以到 0.70）', () => {
    const wider = HITBOX_FT.cornerRadiusFt + 0.05;
    const outside = body.filter((point) => !insideRounded(point, halfWidthFt, halfLengthFt, wider));
    expect(outside.length).toBeGreaterThan(0);
    expect(outside.every((point) => point.rear)).toBe(true);
    const front = body.filter((point) => !point.rear);
    expect(front.every((point) => insideRounded(point, halfWidthFt, halfLengthFt, 0.7))).toBe(true);
    expect(front.every((point) => insideRounded(point, halfWidthFt, halfLengthFt, 0.75))).toBe(false);
  });

  test('後視鏡不算碰撞面：各突出車身 0.238 ft、離地 2.7 ft 以上（比路緣、輪擋、三角錐都高）', () => {
    expect(mirrors.length).toBeGreaterThan(0);
    const reachFt = Math.max(...mirrors.map((point) => point.acrossFt));
    expect(reachFt - Math.max(...body.map((point) => point.acrossFt))).toBeCloseTo(0.238, 3);
    expect(Math.min(...mirrors.map((point) => point.heightFt))).toBeGreaterThan(2.7);
  });
});
