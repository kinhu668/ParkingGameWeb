// 機械停車塔（5-6）：字幕燈照車的位置說對的話；停妥以後門先關、鐵板再升，重來就回到開著門。
import { Group } from 'three';
import { describe, expect, test } from 'vitest';
import { degToRad } from '../src/core/units';
import { createParkingTower, DOOR_UP_M, TOWER_PARTS, wordOffset } from '../src/effects/parkingTower';
import { vehicleOnRouteAt } from '../src/level/levelRoutes';
import { LEVELS } from '../src/level/levelCatalog';
import { startSession } from '../src/level/session';
import { TOWER_WORDS, towerWord, type TowerWord } from '../src/level/towerSign';
import { createParkingTower as createTowerModel } from '../src/props/parkingTower';
import { sitePlanOf } from '../src/sites';
import { towerReadout } from '../src/ui/hud';

const level = LEVELS.find(({ id }) => id === 'w5_l06');
if (level === undefined) {
  throw new Error('沒有 w5_l06');
}
const { spot, startState } = level.layout;

/** 車在塔裡：往裡面（西）多深、往右（北）偏多少公尺；back = 倒車進去。 */
const word = (deepM: number, rightM: number, back = false, shown: TowerWord | null = null): TowerWord | null =>
  towerWord({ x: spot.x - deepM, z: spot.z - rightM, headingRad: degToRad(back ? 90 : 270), ...(startState.car && { car: startState.car }) }, spot, shown);

describe('字幕燈', () => {
  test('還沒到：前進；位置對了：停車；過頭：後退', () => {
    expect([-7, -3, -1].map((deep) => word(deep, 0))).toEqual(['forward', 'forward', 'forward']);
    expect(word(0, 0)).toBe('stop');
    expect(word(1, 0)).toBe('back');
  });

  test('進了門偏一邊：叫人靠另一邊；還在門外不管左右', () => {
    expect(word(-3, 0.3)).toBe('left');
    expect(word(-3, -0.3)).toBe('right');
    expect(word(-7, 0.3)).toBe('forward');
    // 靠到差不多正了才不再說。
    expect([0.12, 0.05].map((off) => word(-3, off, false, 'left'))).toEqual(['left', 'forward']);
    expect(word(-3, 0.12)).toBe('forward');
  });

  test('倒車進去：前後左右都是駕駛的', () => {
    expect(word(-3, 0, true)).toBe('back');
    expect(word(0, 0, true)).toBe('stop');
    expect(word(1, 0, true)).toBe('forward');
    // 車在鐵板的北邊；車頭朝東，北邊是駕駛的左手邊，要往右靠。
    expect(word(-3, 0.3, true)).toBe('right');
  });

  test('照官方路線開進去：一路前進，最後是停車，中間不會一直換', () => {
    const said: (TowerWord | null)[] = [];
    for (let time = 0; time < 24; time += 1 / 15) {
      const vehicle = vehicleOnRouteAt(level, time);
      const next = vehicle && towerWord(vehicle, spot, said.at(-1) ?? null);
      if (next !== undefined && next !== said.at(-1)) {
        said.push(next);
      }
    }
    // 車頭進門的時候還沒擺正，提醒一次。
    expect(said).toEqual([null, 'forward', 'left', 'forward', 'stop']);
  });

  test('後牆的燈：五句話由上到下畫在一張圖上，每一句對到自己的那一排；還沒話說的時候是前進', () => {
    // 貼圖座標的 0 在圖的下緣：一排的上緣離圖的上緣幾排。
    const rowOf = (word: TowerWord | null): number => (1 - wordOffset(word)) * TOWER_WORDS.length - 1;
    TOWER_WORDS.forEach((shown, row) => {
      expect(rowOf(shown)).toBeCloseTo(row, 9);
    });
    expect(wordOffset(null)).toBe(wordOffset('forward'));
  });

  test('畫面上：開到塔前面才說出意思；只有這一關有', () => {
    const session = { ...startSession(level.layout), status: 'driving' } as const;
    expect(towerReadout(session, null)).toBeNull();
    expect(towerReadout({ ...session, vehicle: { ...startState, x: spot.x + 7, z: spot.z, headingRad: degToRad(270) } }, null)).toBe('forward');
    expect(LEVELS.filter((each) => sitePlanOf(each)?.towerSign).map(({ id }) => id)).toEqual(['w5_l06']);
  });
});

describe('門與鐵板', () => {
  test.each(['low', 'high'] as const)('%s：門關到底以後鐵板才動，車跟鐵板一樣高；重來馬上回到開著門', (detail) => {
    const model = createTowerModel({ detail, lampsLit: false });
    const car = new Group();
    const tower = createParkingTower(model, car);
    const [door, pallet] = [TOWER_PARTS.door, TOWER_PARTS.pallet].map((name) => model.getObjectByName(name));
    if (tower === undefined || door === undefined || pallet === undefined) {
      throw new Error('模型裡找不到會動的零件');
    }
    const heights = (): readonly number[] => [door.position.y, pallet.position.y, car.position.y];
    tower.run(false, 1);
    expect(heights()).toEqual([DOOR_UP_M, 0, 0]);
    expect(tower.doorOpen()).toBe(1);
    for (let frame = 0; frame < 60 * 12; frame += 1) {
      tower.run(true, 1 / 60);
      const [shut, lift, carLift] = heights();
      expect(carLift).toBe(lift);
      expect(lift === 0 || shut === 0).toBe(true);
    }
    // 車底過了門的上緣。
    expect(car.position.y).toBeGreaterThan(DOOR_UP_M + 0.5);
    expect(tower.doorOpen()).toBe(0);
    tower.run(false, 0);
    expect(heights()).toEqual([DOOR_UP_M, 0, 0]);
  });

  test('沒有停車塔的關沒有這些東西', () => {
    expect(createParkingTower(new Group(), new Group())).toBeUndefined();
  });
});
