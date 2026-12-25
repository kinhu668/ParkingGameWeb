// 第 1 世界 10 條官方路線的結果（時間、碰撞、最後的車姿）鎖住：平地的物理一個位元都不能變。
// 加入斜坡之前鎖過一次（b3d11c9）；換成每一關不同的車之後，路線照各自的車重調，數字跟著重新鎖定（物理沒有改）。
import { describe, expect, test } from 'vitest';
import { PHYSICS_HZ } from '../src/core/gameConfig';
import { runRoute } from '../src/level/autoDriver';
import { worldLevels } from '../src/level/levelCatalog';
import { routeForLevel } from '../src/level/levelRoutes';

/** 關卡、成績時間（步）、x（m）、z（m）、車頭方向（rad）。每一條都是停妥、0 碰撞、方向盤回正。 */
const BASELINE: readonly (readonly [string, number, number, number, number])[] = [
  ['w1_l01', 437, -6.372984359118485, -2.462650766427702, 4.689764425740854],
  ['w1_l02', 1191, 3.6591724549304985, 0.0198334042851409, 4.726604256653152],
  ['w1_l03', 1080, 8.233976729819226, -6.416099530666135, 0.0005027259235451661],
  ['w1_l04', 1265, 6.398720407148674, -24.2540861790978, 1.5780334458652812],
  ['w1_l05', 668, 5.953561582606645, -6.393804831961095, 0.785216345514321],
  ['w1_l06', 1437, 6.39112883924714, -1.375267329861298, 1.5783175776063372],
  ['w1_l07', 2003, 2.05684604822315, -9.140202524610306, 3.14139706179351],
  ['w1_l08', 1734, 14.038906986874625, -7.841675984391274, 3.1421843996008367],
  ['w1_l09', 1145, -0.2430645851696573, 2.8575502418062735, 1.5607228690810104],
  ['w1_l10', 2006, 1.5798254545626234, -9.113086910551344, 3.141414543805492],
];

describe('第 1 世界官方路線的回歸', () => {
  test('10 關都有鎖', () => {
    expect(BASELINE.map(([id]) => id)).toEqual(worldLevels(1).map((level) => level.id));
  });

  test.each(BASELINE)('%s 與鎖定的結果逐位元相同', (id, steps, x, z, headingRad) => {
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
