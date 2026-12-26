// 平地的官方路線（w1_ 開頭的關）的結果（時間、碰撞、最後的車姿）鎖住：平地的物理一個位元都不能變。
// 加入斜坡之前鎖過一次（b3d11c9）；換成每一關不同的車之後，路線照各自的車重調，數字跟著重新鎖定（物理沒有改）。
import { describe, expect, test } from 'vitest';
import { PHYSICS_HZ } from '../src/core/gameConfig';
import { runRoute } from '../src/level/autoDriver';
import { LEVEL_IDS, levelById } from '../src/level/levelCatalog';
import { routeForLevel } from '../src/level/levelRoutes';

/** 關卡、成績時間（步）、x（m）、z（m）、車頭方向（rad）。每一條都是停妥、0 碰撞、方向盤回正。 */
const BASELINE: readonly (readonly [string, number, number, number, number])[] = [
  ['w1_l01', 437, -6.372984359118485, -2.462650766427702, 4.689764425740854],
  ['w1_l02', 1507, 6.401923192938973, -1.3761890136908608, 1.5451998394360593],
  ['w1_l03', 1080, 8.233976729819226, -6.416099530666135, 0.0005027259235451661],
  ['w1_l04', 1378, 6.394545349744123, -21.480689934035485, 1.5875634163890586],
  ['w1_l05', 754, -15.654208587102245, -6.844189830800473, 5.497804178021534],
  ['w1_l08', 1095, 8.656856205979564, -4.0159998478902885, 1.595402310268017],
  ['w1_l09', 1145, -0.2430645851696573, 2.8575502418062735, 1.5607228690810104],
  ['w1_l10', 1515, -16.648515580821254, -6.708371189910305, 3.146738591549651],
];

describe('平地官方路線的回歸', () => {
  test('每一關都有鎖', () => {
    expect(BASELINE.map(([id]) => id)).toEqual(LEVEL_IDS.filter((id) => id.startsWith('w1_')).sort());
  });

  test.each(BASELINE)('%s 與鎖定的結果逐位元相同', (id, steps, x, z, headingRad) => {
    const level = levelById(id);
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
