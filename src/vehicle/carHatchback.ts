// 停放車輛的五門掀背：曲面、線、車頭、車尾各在 street/hatchback*.ts，每台路邊車都有的在 street/ 的其他檔。
import type { VehicleDetail } from '../render/quality';
import type { CarModelParts } from './carModelParts';
import { carModelDimsM } from './carModels';
import { Buckets } from './hero/bucket';
import type { HeroPart } from './hero/finish';
import { topPoints, wiper } from './hero/fittings';
import { SIDE_VIEW } from './hero/surface';
import { streetCarParts } from './street/convert';
import { buildHatchbackBody, buildHatchbackQuarters, buildHatchbackSpoiler } from './street/hatchbackBody';
import { hatchbackLines } from './street/hatchbackLines';
import { buildHatchbackNose } from './street/hatchbackNose';
import { ARCH_M, AXLE_M, hatchbackField, spoilerField, WHEEL } from './street/hatchbackShape';
import { buildHatchbackTail } from './street/hatchbackTail';
import { StreetSkin } from './street/skin';
import { doorHandle, doorMirror, hem, sharkFin, underbody } from './street/trim';
import { ALLOY, ALLOY_FLANK, streetWheel } from './street/wheels';
import { daylight } from './street/windows';

/** 前、後輪輪心的 x：胎壁比輪拱的邊縮進 1.5 公分。 */
const TRACK_HALF_M = 0.724;
const AXLES_M = [-AXLE_M, AXLE_M] as const;

export function createHatchbackParts(detail: VehicleDetail, japan = false): CarModelParts {
  const { widthM, heightM } = carModelDimsM('hatchback');
  const skin = new StreetSkin(hatchbackField, detail);
  const lamps = StreetSkin.forLamps(hatchbackField, detail);
  const lines = hatchbackLines(skin);
  const body = new Buckets<HeroPart>();
  const { fine } = skin;
  body.mirrored(() => {
    buildHatchbackBody(skin, lines, body);
    buildHatchbackSpoiler(new StreetSkin(spoilerField, detail), skin, body);
    daylight(skin, body, SIDE_VIEW, lines.daylight, lines.panes, 'gloss', 0.009);
    buildHatchbackNose(lamps, lines, body);
    buildHatchbackTail(lamps, lines, body);
    doorHandle(skin, body.of('paint'), [-0.005, 0.836], [0.235, 0.849]);
    doorHandle(skin, body.of('paint'), [0.85, 0.878], [1.09, 0.891]);
    doorMirror(skin, body, { at: [widthM / 2 - 0.092, 1.025, -0.598], half: [0.092, 0.06, 0.048], foot: [0.75, 0.948, -0.64] });
    lines.hems.forEach((line) => hem(body.of('dark'), line));
    underbody(body.of('dark'), { axlesZM: AXLES_M, hubYM: WHEEL.radiusM, archM: ARCH_M, innerXM: 0.54, endsZM: [-2.0, 2.02] }, (z, y) => skin.spot(SIDE_VIEW, z, y).x - 0.012, fine ? 14 : 7);
  });
  buildHatchbackQuarters(skin, lines, body);
  const top = topPoints(skin);
  sharkFin(body.of('paint'), fine, (z) => top(0, z)[1], 1, 0.16, heightM);
  // 左駕的雨刷：軸在左邊，刷片往右倒；日本的右駕車左右相反。後擋一支，軸在玻璃下緣的中間。
  const on: typeof top = (x, z) => top(japan ? -x : x, z);
  const wipers = [
    { arm: [on(-0.55, -1.03), on(-0.4, -1.03), on(-0.2, -1.045)], blade: [on(-0.48, -0.995), on(0.1, -1.062)], up: [0, 0.85, -0.53] },
    { arm: [on(0.03, -1.115), on(0.2, -1.085), on(0.34, -1.045)], blade: [on(0.1, -1.062), on(0.55, -0.965)], up: [0, 0.85, -0.53] },
    { arm: [on(0, 1.725), on(0.07, 1.69), on(0.16, 1.67)], blade: [on(-0.02, 1.69), on(0.34, 1.64)], up: [0, 0.77, 0.63] },
  ] as const;
  for (const { arm, blade, up } of wipers) {
    wiper(body.of('trim'), arm, blade, up, fine);
  }
  const wheel = streetWheel({ ...WHEEL, spokes: 10, pairing: 0.44, spokeHalfM: [0.0165, 0.025], face: ALLOY, flank: ALLOY_FLANK }, TRACK_HALF_M, AXLES_M, detail);
  return streetCarParts(body, wheel, [{ yM: 0.425, zM: -2.092 }, { yM: 0.46, zM: 2.094 }], japan);
}
