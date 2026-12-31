// 投幣停車場的鎖板：停好以後才掀起來，重來就平躺回去。
import { Group, Mesh } from 'three';
import { expect, test } from 'vitest';
import { createLockPlate, LOCK_PLATE, LOCK_PLATE_UP_RAD } from '../src/effects/lockPlate';

test('停好以後慢慢掀到車底，不會再往上；重來馬上放平', () => {
  const [lot, plate] = [new Group(), new Mesh()];
  plate.name = LOCK_PLATE;
  lot.add(plate);
  const show = createLockPlate(lot);
  show(false, 1);
  expect(plate.rotation.z).toBe(0);
  show(true, 0.3);
  expect(plate.rotation.z).toBe(0);
  show(true, 1);
  expect(plate.rotation.z).toBeCloseTo(LOCK_PLATE_UP_RAD / 2, 9);
  show(true, 9);
  expect(plate.rotation.z).toBe(LOCK_PLATE_UP_RAD);
  show(false, 0);
  expect(plate.rotation.z).toBe(0);
});

test('沒有鎖板的關什麼都不做', () => {
  expect(() => createLockPlate(new Group())(true, 1)).not.toThrow();
});
