// 碰一下只算一次：輪胎頂到路緣的同時，保險桿也碰到島上的牌子、路緣後面的消防栓；同一棟建築的牆與牆腳；接在一起的兩面牆。
import { describe, expect, test } from 'vitest';
import { degToRad, ftToM, mphToMps } from '../src/core/units';
import { levelById } from '../src/level/levelCatalog';
import { startSession, stepSession } from '../src/level/session';

/** 油門踩著（車速是負的就是倒車）、方向盤不動，第一次碰到東西的時候算了幾次。位置是英尺，角度是度。 */
function firstCount(id: string, xFt: number, zFt: number, headingDeg: number, speedMph: number, steerDeg: number): number {
  const level = levelById(id);
  if (level === undefined) {
    throw new Error(`沒有 ${id}`);
  }
  const start = startSession(level.layout);
  const moving = { x: ftToM(xFt), z: ftToM(zFt), headingRad: degToRad(headingDeg), speedMps: mphToMps(speedMph), steerRad: degToRad(steerDeg) };
  let session = { ...start, vehicle: { ...start.vehicle, ...moving } };
  for (let step = 0; step < 120 && session.collisions === 0; step += 1) {
    session = stepSession(session, { throttle: speedMph < 0 ? -1 : 1, steer: steerDeg / 35 });
  }
  return session.collisions;
}

describe('碰一下只算一次', () => {
  test.each([
    ['點餐島：路緣與島上的東西', 'w4_l07', 6.73, -3.04, 222.4, 3.9, -11],
    ['機場的收費亭島：路緣與島上的東西', 'w4_l06', -95.3, 21.61, 118.1, 8.7, 19],
    ['街邊的路緣與消防栓', 'w1_l09', -25.99, 13.45, 343.7, -2, 0],
    ['街邊的路緣與路燈', 'w1_l09', -33.03, 13.39, 321.7, -2, 0],
    ['停車場的路緣與燈桿的水泥墩', 'w4_l07', 10.51, 67.22, 234.7, -2, 0],
    ['車庫入口：亭子的牆與牆腳', 'w3_l01', 6.17, 79, 344.7, 5.2, -35],
    ['車庫接在一起的兩面牆', 'w3_l01', -23.86, -53.22, 263.9, 6, 19],
    ['餐廳街的戶外座位：擋車塊、平台與花箱', 'w4_l05', 48.95, 9.66, 169.5, 14.5, 35],
    ['停車場大樓的入口：水泥島與上面的機器', 'w1_l09', -52.05, 20.92, 231.9, 11.6, -35],
  ] as const)('%s', (_what, id, x, z, headingDeg, speedMph, steerDeg) => {
    expect(firstCount(id, x, z, headingDeg, speedMph, steerDeg)).toBe(1);
  });
});
