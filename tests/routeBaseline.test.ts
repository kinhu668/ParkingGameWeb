// 第 1 世界 10 條官方路線的結果（時間、碰撞、最後的車姿）鎖在加入斜坡之前的 b3d11c9：
// 平地的物理一個位元都不能變。1-1 改版（樣板關）後整關左右對調：路線是舊的鏡像，步數相同，結果只差在最後一位。
import { describe, expect, test } from 'vitest';
import { PHYSICS_HZ } from '../src/core/gameConfig';
import { runRoute } from '../src/level/autoDriver';
import { worldLevels } from '../src/level/levelCatalog';
import { routeForLevel } from '../src/level/levelRoutes';

/** 關卡、成績時間（步）、x（m）、z（m）、車頭方向（rad）。每一條都是停妥、0 碰撞、方向盤回正。 */
const BASELINE: readonly (readonly [string, number, number, number, number])[] = [
  ['w1_l01', 437, -6.398118143441456, -2.4663620792039342, 4.695732469521989],
  ['w1_l02', 1191, 3.6589982142574167, 0.023913648924813288, 4.721910693327331],
  ['w1_l03', 1090, 8.254665613869424, -6.3917257822436495, 6.280806002558974],
  ['w1_l04', 1265, 6.398611838355343, -24.257368651695867, 1.575562383815485],
  ['w1_l05', 668, 5.953498424821555, -6.393810263189857, 0.7851814035456227],
  ['w1_l06', 1437, 6.391566302407455, -1.3563592596560483, 1.608701227403156],
  ['w1_l07', 2023, 2.054359111904384, -9.149105917702787, 3.1417509431660124],
  ['w1_l08', 1737, 14.020670073120156, -7.846554613327108, 3.141622046173273],
  ['w1_l09', 1165, -0.68361604235059, 2.9507747439395677, 1.56517188807509],
  ['w1_l10', 2012, 1.602631524568467, -9.149509635528153, 3.1415992875967027],
];

describe('第 1 世界官方路線的回歸', () => {
  test('10 關都有鎖', () => {
    expect(BASELINE.map(([id]) => id)).toEqual(worldLevels(1).map((level) => level.id));
  });

  test.each(BASELINE)('%s 與加入斜坡之前逐位元相同', (id, steps, x, z, headingRad) => {
    const level = worldLevels(1).find((each) => each.id === id);
    const route = routeForLevel(id);
    if (level === undefined || route === undefined) {
      throw new Error(`${id} 沒有關卡或路線`);
    }
    const session = runRoute(level.layout, route, {
      maxSteps: Math.round(level.timeLimitS * PHYSICS_HZ),
    });
    expect(session.status).toBe('parked');
    expect(session.elapsedSteps).toBe(steps);
    expect(session.collisions).toBe(0);
    expect(session.vehicle).toEqual({ x, z, headingRad, speedMps: 0, steerRad: 0, car: level.layout.startState.car });
  });
});
