// 晚上亮著燈的車（effects/litCars.ts）：燈罩貼在真的那台車上、雙黃燈會閃、被撞的車晃動時燈跟著走；玩家的車尾有一圈紅暈。
import { Box3, Color, InstancedMesh, Matrix4, Mesh, Vector3, type InstancedBufferGeometry, type Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import { ftToM } from '../src/core/units';
import { createLitCars, createTailGlow } from '../src/effects/litCars';
import { LEVELS } from '../src/level/levelCatalog';
import { SKIP_AMBIENT_OCCLUSION } from '../src/render/ambientOcclusionFlag';
import { DEFAULT_SHAFT_SETUP } from '../src/render/lightShaft';
import { QUALITY_PRESETS } from '../src/render/renderConfig';
import { sitePlanOf } from '../src/sites';
import { createCarMesh } from '../src/vehicle/carMesh';
import { PLAYER_CARS, type PlayerCarId } from '../src/vehicle/playerCars';
import { buildLevelWorld } from './levelWorld';

const NIGHT_LEVELS = LEVELS.flatMap((level) => {
  const site = sitePlanOf(level);
  return site?.light === undefined || site.light.litCars.length === 0 ? [] : [[level.id, level, site.light] as const];
});
const lensesOf = (root: Object3D): Mesh[] =>
  root.children.filter((child): child is Mesh => child instanceof Mesh && !(child instanceof InstancedMesh) && child.name !== 'beacon:glow');

describe.each(NIGHT_LEVELS)('%s 亮著燈的車', (_, level, light) => {
  const world = buildLevelWorld(level, QUALITY_PRESETS.ultra);
  const lit = createLitCars(light.litCars, world, true, DEFAULT_SHAFT_SETUP);
  const lenses = lensesOf(lit.root);

  it('每一台都找得到，燈罩就在那台車的車身範圍裡', () => {
    expect(lenses).toHaveLength(light.litCars.length);
    lit.root.updateMatrixWorld(true);
    light.litCars.forEach(({ x, z }, index) => {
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
    const beams = lit.root.getObjectByName('litCarBeams') as InstancedMesh;
    expect(beams.count).toBe(light.litCars.filter(({ lights }) => lights !== 'hazard').length);
    const shown = (seconds: number): boolean[] => {
      lit.update(seconds);
      return lenses.map(({ visible }) => visible);
    };
    expect(shown(0)).toEqual(light.litCars.map(() => true));
    expect(shown(0.6)).toEqual(light.litCars.map(({ lights }) => lights !== 'hazard'));
    expect(shown(0.8)).toEqual(light.litCars.map(() => true));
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

it('這個畫質沒畫出來的車就沒有燈', () => {
  const [, level, light] = NIGHT_LEVELS[0] ?? [];
  const car = light?.litCars[0];
  if (level === undefined || car === undefined) {
    throw new Error('沒有晚上的場地');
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
  }
  const red = (): Color => new Color().fromBufferAttribute(tint, 0);
  const idle = red().r;
  expect(idle).toBeGreaterThan(red().g * 5);
  glow.show(true);
  expect(red().r).toBeGreaterThan(idle * 2);
  glow.show(false);
  expect(red().r).toBeCloseTo(idle, 6);
});
