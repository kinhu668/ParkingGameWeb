// 八台跑車的輪子：尺寸照車款表、轉向與滾動的層次、外側朝外、幾何乾淨、面數在預算內。不開 WebGL。
import { Box3, Raycaster, Vector3, type Material, type Object3D } from 'three';
import { describe, expect, test } from 'vitest';
import { createHeroWheels, type RimStyleId } from '../src/vehicle/hero/wheels';
import { PLAYER_CARS, type PlayerCarId } from '../src/vehicle/playerCars';
import { compiled, expectCleanGeometry, expectSameGeometry, meshNamed, meshesOf, triangleCount } from './heroPartsHelpers';

const RIMS = {
  liftback: 'eightSpoke',
  softtop: 'tenSpoke',
  gtcoupe: 'sixSpoke',
  hothatch: 'sevenSpoke',
  turbosedan: 'fiveTwin',
  boxersedan: 'meshTen',
  keiroadster: 'steelHoles',
  rotary: 'fiveSpoke',
} as const satisfies Readonly<Record<Exclude<PlayerCarId, 'sedan'>, RimStyleId>>;
const CASES = (Object.keys(RIMS) as (keyof typeof RIMS)[]).flatMap((id) =>
  (['high', 'low'] as const).map((detail) => [id, detail] as const),
);
/** 四個輪子的三角形上限。 */
const MAX_TRIANGLES = { high: 26_000, low: 4_000 } as const;

const centerOf = (object: Object3D): Vector3 => object.getWorldPosition(new Vector3());

describe.each(CASES)('%s 的輪子（%s）', (id, detail) => {
  const car = PLAYER_CARS[id];
  const wheels = createHeroWheels(car, RIMS[id], detail);
  wheels.root.updateMatrixWorld(true);

  test('左前、右前、左後、右後依序在輪距與軸距上，前兩個是轉向的樞軸', () => {
    const half = car.trackM / 2;
    const expected = [
      [-half, -car.frontAxleM],
      [half, -car.frontAxleM],
      [-half, car.rearAxleM],
      [half, car.rearAxleM],
    ] as const;
    expect(wheels.spinners).toHaveLength(4);
    wheels.spinners.forEach((spinner, index) => {
      const at = centerOf(spinner);
      expect(at.x).toBeCloseTo(expected[index]?.[0] ?? NaN, 6);
      expect(at.y).toBeCloseTo(car.tireRadiusM, 6);
      expect(at.z).toBeCloseTo(expected[index]?.[1] ?? NaN, 6);
    });
    expect(wheels.spinners[0]?.parent).toBe(wheels.pivots[0]);
    expect(wheels.spinners[1]?.parent).toBe(wheels.pivots[1]);
  });

  test('輪胎著地，直徑與寬度照尺寸表；輪圈與卡鉗沒有從輪胎的外側凸出來', () => {
    wheels.spinners.forEach((spinner, index) => {
      const tire = new Box3().setFromObject(meshNamed(spinner, 'wheel:tire'), true);
      expect(tire.min.y).toBeCloseTo(0, 6);
      expect(tire.max.y).toBeCloseTo(2 * car.tireRadiusM, 6);
      expect(tire.max.x - tire.min.x).toBeCloseTo(car.tireWidthM, 2);
      const rest = new Box3().setFromObject(meshNamed(spinner, 'wheel:rim'), true);
      if (spinner.parent !== null) {
        rest.union(new Box3().setFromObject(meshNamed(spinner.parent, 'wheel:caliper'), true));
      }
      const outer = (box: Box3): number => (index % 2 === 0 ? -box.min.x : box.max.x);
      expect(outer(rest)).toBeLessThan(outer(tire));
    });
  });

  test('從車外看過去先看到輪圈的盤面；左右互為鏡射', () => {
    const [left, right] = wheels.spinners;
    for (const [spinner, side] of [[left, -1], [right, 1]] as const) {
      const at = centerOf(spinner ?? wheels.root);
      const ray = new Raycaster(at.clone().add(new Vector3(side, 0, 0)), new Vector3(-side, 0, 0));
      const hit = ray.intersectObjects(meshesOf(wheels.root), false)[0];
      expect(hit?.object.name).toBe('wheel:rim');
      // 盤面靠車外：比輪胎的中線更外面。
      expect(Math.abs(hit?.point.x ?? 0)).toBeGreaterThan(car.trackM / 2);
    }
  });

  test('滾動時輪胎與輪圈轉、卡鉗不動；轉向時卡鉗跟著', () => {
    const spinner = wheels.spinners[0];
    const pivot = wheels.pivots[0];
    if (spinner === undefined) {
      throw new Error('沒有左前輪');
    }
    const caliper = meshNamed(pivot, 'wheel:caliper');
    const rim = meshNamed(spinner, 'wheel:rim');
    const [clampAt, rimAt] = [caliper.matrixWorld.clone(), rim.matrixWorld.clone()];
    spinner.rotation.x = 1;
    wheels.root.updateMatrixWorld(true);
    expect(caliper.matrixWorld.equals(clampAt)).toBe(true);
    expect(rim.matrixWorld.equals(rimAt)).toBe(false);
    pivot.rotation.y = 0.4;
    wheels.root.updateMatrixWorld(true);
    expect(caliper.matrixWorld.equals(clampAt)).toBe(false);
    spinner.rotation.x = 0;
    pivot.rotation.y = 0;
    wheels.root.updateMatrixWorld(true);
  });

  test('幾何乾淨、每次做出來都一樣、面數在預算內', () => {
    for (const { geometry } of meshesOf(wheels.root)) {
      expectCleanGeometry(geometry);
    }
    expectSameGeometry(wheels.root, createHeroWheels(car, RIMS[id], detail).root);
    expect(triangleCount(wheels.root)).toBeLessThanOrEqual(MAX_TRIANGLES[detail]);
  });
});

test('輪胎與鋁圈的著色器插得進這一版 three', () => {
  const { root } = createHeroWheels(PLAYER_CARS.liftback, RIMS.liftback, 'high');
  const tire = compiled(meshNamed(root, 'wheel:tire').material as Material);
  expect(tire.fragmentShader).toContain('treadDepth(');
  const rim = compiled(meshNamed(root, 'wheel:rim').material as Material);
  expect(rim.fragmentShader).toContain('partRelief(');
  // 在車外：沒有車艙的底光，也不自己發光。
  expect(rim.uniforms['uPartRoom']?.value).toBe(0);
  expect(rim.uniforms['uPartGlow']?.value).toBe(0);
});
