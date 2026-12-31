// 亮著燈的車（effects/litCars.ts）：燈罩貼在真的那台車上、雙黃燈會閃、被撞的車晃動時燈跟著走；玩家的車尾有一圈紅暈。
import { Box3, Color, InstancedMesh, Matrix4, Mesh, Vector3, type BufferAttribute, type InstancedBufferGeometry, type Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import { ftToM } from '../src/core/units';
import { createLitCars, createTailGlow } from '../src/effects/litCars';
import type { LampMotion } from '../src/level/alarm';
import { LEVELS } from '../src/level/levelCatalog';
import { SKIP_AMBIENT_OCCLUSION } from '../src/render/ambientOcclusionFlag';
import { DEFAULT_SHAFT_SETUP } from '../src/render/lightShaft';
import { QUALITY_PRESETS } from '../src/render/renderConfig';
import { sitePlanOf } from '../src/sites';
import { createCarMesh } from '../src/vehicle/carMesh';
import { PLAYER_CARS, type PlayerCarId } from '../src/vehicle/playerCars';
import { buildLevelWorld } from './levelWorld';

const LIT_LEVELS = LEVELS.flatMap((level) => {
  const cars = sitePlanOf(level)?.litCars;
  return cars === undefined ? [] : [[level.id, level, cars] as const];
});
const lensesOf = (root: Object3D): Mesh[] =>
  root.children.filter((child): child is Mesh => child instanceof Mesh && !(child instanceof InstancedMesh) && child.name !== 'beacon:glow');

describe.each(LIT_LEVELS)('%s 亮著燈的車', (_, level, cars) => {
  const world = buildLevelWorld(level, QUALITY_PRESETS.ultra);
  const lit = createLitCars(cars, world, true, DEFAULT_SHAFT_SETUP);
  const lenses = lensesOf(lit.root);

  it('每一台都找得到，燈罩就在那台車的車身範圍裡', () => {
    expect(lenses).toHaveLength(cars.length);
    lit.root.updateMatrixWorld(true);
    cars.forEach(({ x, z }, index) => {
      const box = new Box3().setFromObject(lenses[index] ?? lit.root);
      const center = box.getCenter(new Vector3());
      expect(Math.hypot(center.x - ftToM(x), center.z - ftToM(z)), `${String(x)}, ${String(z)}`).toBeLessThan(ftToM(12));
      expect(box.min.y).toBeGreaterThan(0.2);
      expect(box.max.y).toBeLessThan(ftToM(10));
      // 沒有法線：進了環境光遮蔽那一遍，燈罩會花掉。
      expect(lenses[index]?.userData[SKIP_AMBIENT_OCCLUSION]).toBe(true);
    });
  });

  it('開著大燈的每台一道光；雙黃燈的沒有，它一亮一滅，其他的一直亮著', () => {
    const beams = lit.root.getObjectByName('litCarBeams') as InstancedMesh | undefined;
    expect(beams?.count ?? 0).toBe(cars.filter(({ lights }) => lights !== 'hazard').length);
    const shown = (seconds: number, motion: LampMotion = 'flash'): boolean[] => {
      lit.update(seconds, motion);
      return lenses.map(({ visible }) => visible);
    };
    expect(shown(0)).toEqual(cars.map(() => true));
    expect(shown(0.6)).toEqual(cars.map(({ lights }) => lights !== 'hazard'));
    expect(shown(0.8)).toEqual(cars.map(() => true));
    // 系統要求減少動態效果：不閃，一直亮著。
    expect(shown(0.6, 'steady')).toEqual(cars.map(() => true));
  });

  it('光暈照著燈朝的方向：從那台車的中心看，車頭的朝前、車尾的朝後；計程車的車頂燈四面都看得到', () => {
    let roofLamps = 0;
    for (const glow of lit.root.children.filter((child): child is Mesh => child.name === 'beacon:glow')) {
      const { attributes, instanceCount } = glow.geometry as InstancedBufferGeometry;
      for (let index = 0; index < instanceCount; index += 1) {
        const at = new Vector3().fromBufferAttribute(attributes.glow as BufferAttribute, index);
        const aim = new Vector3().fromBufferAttribute(attributes.aim as BufferAttribute, index);
        const car = cars.reduce((a, b) => (Math.hypot(at.x - ftToM(a.x), at.z - ftToM(a.z)) < Math.hypot(at.x - ftToM(b.x), at.z - ftToM(b.z)) ? a : b));
        const fromCenter = at.clone().sub(new Vector3(ftToM(car.x), at.y, ftToM(car.z)));
        if (aim.length() === 0) {
          roofLamps += 1;
          expect(at.y).toBeGreaterThan(ftToM(5.5));
          expect(fromCenter.length()).toBeLessThan(ftToM(1));
        } else {
          expect(aim.length()).toBeCloseTo(1, 6);
          expect(aim.dot(fromCenter)).toBeGreaterThan(ftToM(5));
        }
      }
    }
    const taxis = level.obstaclesFt.filter(({ model, centerXFt, centerZFt }) => model === 'jptaxi' && cars.some(({ x, z }) => x === centerXFt && z === centerZFt));
    expect(roofLamps).toBe(taxis.length);
  });

  it('被撞的車晃動時燈罩跟著走，停下來就回到原位；別台不動', () => {
    const before = lenses.map(({ matrix }) => matrix.clone());
    const push = new Matrix4().makeTranslation(0.1, 0, 0);
    level.obstaclesFt.forEach((_, index) => {
      lit.move(index, push);
    });
    const moved = lenses.filter(({ matrix }, index) => !matrix.equals(before[index] ?? push));
    expect(moved.length).toBeGreaterThan(0);
    for (const { matrix } of moved) {
      const at = before[lenses.findIndex((lens) => lens.matrix === matrix)] ?? push;
      expect(matrix.elements[12]).toBeCloseTo((at.elements[12] ?? 0) + 0.1, 6);
    }
    level.obstaclesFt.forEach((_, index) => {
      lit.move(index, undefined);
    });
    expect(lenses.every(({ matrix }, index) => matrix.equals(before[index] ?? push))).toBe(true);
  });
});

it('擋住鏡頭、正淡著的車（實例縮成零）：燈罩、光暈、光柱一起藏起來，恢復時都回來', () => {
  const [, level, cars] = LIT_LEVELS.find(([, , lit]) => lit.some(({ lights }) => lights !== 'hazard')) ?? [];
  const car = cars?.find(({ lights }) => lights !== 'hazard');
  if (level === undefined || car === undefined) {
    throw new Error('沒有開著大燈的車');
  }
  const world = buildLevelWorld(level, QUALITY_PRESETS.ultra);
  const lit = createLitCars([car], world, true, DEFAULT_SHAFT_SETUP);
  const beams = lit.root.getObjectByName('litCarBeams') as InstancedMesh;
  const glow = lit.root.children.find((child): child is Mesh => child.name === 'beacon:glow');
  const sizes = (): number[] => {
    const attribute = (glow?.geometry as InstancedBufferGeometry).getAttribute('glow');
    return Array.from({ length: (glow?.geometry as InstancedBufferGeometry).instanceCount }, (_, index) => attribute.getW(index));
  };
  const beamSize = (): number => new Vector3().setFromMatrixScale(new Matrix4().fromArray(beams.instanceMatrix.array)).length();
  const shining = (): boolean[] => [lensesOf(lit.root)[0]?.visible === true, sizes().every((size) => size > 0), beamSize() > 0];
  lit.update(0, 'flash');
  expect(sizes().length).toBeGreaterThanOrEqual(4);
  expect(shining()).toEqual([true, true, true]);

  const place = new Matrix4();
  const instance = { body: undefined as InstancedMesh | undefined, index: 0 };
  for (const mesh of world.getObjectsByProperty('isInstancedMesh', true) as InstancedMesh[]) {
    for (let index = 0; index < mesh.count && mesh.userData.body !== undefined; index += 1) {
      mesh.getMatrixAt(index, place);
      const at = new Vector3().setFromMatrixPosition(place);
      if (Math.hypot(at.x - ftToM(car.x), at.z - ftToM(car.z)) < 0.15) {
        Object.assign(instance, { body: mesh, index });
      }
    }
  }
  instance.body?.getMatrixAt(instance.index, place);
  instance.body?.setMatrixAt(instance.index, new Matrix4().makeScale(0, 0, 0));
  lit.update(0, 'flash');
  expect(lensesOf(lit.root)[0]?.visible).toBe(false);
  expect(sizes().every((size) => size === 0)).toBe(true);
  expect(beamSize()).toBe(0);
  instance.body?.setMatrixAt(instance.index, place);
  lit.update(0, 'flash');
  expect(shining()).toEqual([true, true, true]);
});

it('這個畫質沒畫出來的車就沒有燈', () => {
  const [, level, cars] = LIT_LEVELS[0] ?? [];
  const car = cars?.[0];
  if (level === undefined || car === undefined) {
    throw new Error('沒有亮著燈的車');
  }
  const world = buildLevelWorld(level, QUALITY_PRESETS.low);
  const lit = createLitCars([car, { ...car, x: car.x + 500 }], world, false, DEFAULT_SHAFT_SETUP);
  expect(lensesOf(lit.root)).toHaveLength(1);
});

it.each(Object.keys(PLAYER_CARS) as PlayerCarId[])('%s 的尾燈：左右對稱的兩圈紅暈在車尾，踩煞車變亮', (id) => {
  const car = createCarMesh(id, 'low');
  const glow = createTailGlow(car, true);
  const { attributes, instanceCount } = glow.root.geometry as InstancedBufferGeometry;
  const [places, tint] = [attributes.glow, attributes.tint];
  if (places === undefined || tint === undefined) {
    throw new Error('沒有光暈');
  }
  expect(instanceCount).toBe(2);
  expect(places.getX(0)).toBeCloseTo(-places.getX(1), 6);
  for (const side of [0, 1]) {
    expect(places.getZ(side)).toBeGreaterThan((PLAYER_CARS[id].lengthM / 2) * 0.85);
    expect(places.getY(side)).toBeGreaterThan(ftToM(1.6));
    expect(places.getY(side)).toBeLessThan(ftToM(3.6));
    expect(places.getW(side)).toBeLessThan(ftToM(4));
    expect(attributes.aim?.getZ(side)).toBe(1);
  }
  const red = (): Color => new Color().fromBufferAttribute(tint, 0);
  const idle = red().r;
  expect(idle).toBeGreaterThan(red().g * 5);
  glow.show(true);
  expect(red().r).toBeGreaterThan(idle * 2);
  glow.show(false);
  expect(red().r).toBeCloseTo(idle, 6);
});
