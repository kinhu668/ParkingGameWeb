// 停放車輛的中型房車：最常見的四門車。曲面、線、車頭、車尾各在 street/midsize*.ts，
// 輪子、燈、門把這些每台路邊車都有的在 street/ 的其他檔。
import type { VehicleDetail } from '../render/quality';
import type { CarModelParts } from './carModelParts';
import { carModelDimsM } from './carModels';
import { Buckets } from './hero/bucket';
import type { HeroPart } from './hero/finish';
import { topPoints, wiper } from './hero/fittings';
import { SIDE_VIEW } from './hero/surface';
import { streetCarParts } from './street/convert';
import { buildMidsizeBody, buildMidsizeQuarters } from './street/midsizeBody';
import { midsizeLines } from './street/midsizeLines';
import { buildMidsizeNose } from './street/midsizeNose';
import { ARCH_M, AXLE_M, midsizeField, WHEEL } from './street/midsizeShape';
import { buildMidsizeTail } from './street/midsizeTail';
import { StreetSkin } from './street/skin';
import { doorHandle, doorMirror, hem, sharkFin, underbody } from './street/trim';
import { ALLOY, ALLOY_FLANK, streetWheel } from './street/wheels';
import { daylight } from './street/windows';

/** 前、後輪輪心的 x：胎壁比輪拱的邊縮進 1.5 公分。 */
const TRACK_HALF_M = 0.748;
const AXLES_M = [-AXLE_M, AXLE_M] as const;

export function createMidsizeParts(detail: VehicleDetail, japan = false): CarModelParts {
  const { widthM, heightM } = carModelDimsM('midsize');
  const skin = new StreetSkin(midsizeField, detail);
  const lamps = StreetSkin.forLamps(midsizeField, detail);
  const lines = midsizeLines(skin);
  const body = new Buckets<HeroPart>();
  const { fine } = skin;
  body.mirrored(() => {
    buildMidsizeBody(skin, lines, body);
    daylight(skin, body, SIDE_VIEW, lines.daylight, lines.panes, 'chrome', 0.011);
    buildMidsizeNose(lamps, lines, body);
    buildMidsizeTail(lamps, lines, body);
    doorHandle(skin, body.of('paint'), [-0.035, 0.853], [0.222, 0.866]);
    doorHandle(skin, body.of('paint'), [0.945, 0.889], [1.19, 0.902]);
    doorMirror(skin, body, { at: [widthM / 2 - 0.09, 1.03, -0.6], half: [0.09, 0.06, 0.045], foot: [0.745, 0.955, -0.62] });
    lines.hems.forEach((line) => hem(body.of('dark'), line));
    underbody(body.of('dark'), { axlesZM: AXLES_M, hubYM: WHEEL.radiusM, archM: ARCH_M, innerXM: 0.56, endsZM: [-2.25, 2.23] }, (z, y) => skin.spot(SIDE_VIEW, z, y).x - 0.012, fine ? 14 : 7);
  });
  buildMidsizeQuarters(skin, lines, body);
  const top = topPoints(skin);
  sharkFin(body.of('paint'), fine, (z) => top(0, z)[1], 1.06, 0.16, heightM);
  // 左駕的雨刷：軸在左邊，刷片往右倒；日本的右駕車左右相反。
  const on: typeof top = (x, z) => top(japan ? -x : x, z);
  const wipers = [
    { arm: [on(-0.6, -0.925), on(-0.42, -0.925), on(-0.22, -0.94)], blade: [on(-0.52, -0.885), on(0.1, -0.962)] },
    { arm: [on(0.03, -1.02), on(0.2, -0.98), on(0.36, -0.945)], blade: [on(0.1, -0.962), on(0.6, -0.865)] },
  ] as const;
  for (const { arm, blade } of wipers) {
    wiper(body.of('trim'), arm, blade, [0, 0.87, -0.47], fine);
  }
  const wheel = streetWheel({ ...WHEEL, spokes: 10, pairing: 0.22, spokeHalfM: [0.0165, 0.023], face: ALLOY, flank: ALLOY_FLANK }, TRACK_HALF_M, AXLES_M, detail);
  return streetCarParts(body, wheel, [{ yM: 0.566, zM: -2.281 }, { yM: 0.795, zM: 2.248 }], japan);
}
