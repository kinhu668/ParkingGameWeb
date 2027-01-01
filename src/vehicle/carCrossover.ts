// 停放車輛的小型跨界休旅車：賣場停車場最常見的那一種。曲面、線、車頭、車尾各在 street/crossover*.ts，
// 輪子、燈、門把這些每台路邊車都有的在 street/ 的其他檔。
import type { VehicleDetail } from '../render/quality';
import type { CarModelParts } from './carModelParts';
import { carModelDimsM } from './carModels';
import { Buckets } from './hero/bucket';
import type { HeroPart } from './hero/finish';
import { topPoints, wiper } from './hero/fittings';
import { REAR_VIEW, SIDE_VIEW } from './hero/surface';
import { streetCarParts } from './street/convert';
import { buildCrossoverBody, buildCrossoverQuarters } from './street/crossoverBody';
import { crossoverLines } from './street/crossoverLines';
import { buildCrossoverNose } from './street/crossoverNose';
import { roofRail } from './street/crossoverRails';
import { ARCH_M, ARCH_Y_M, AXLE_M, crossoverField, WHEEL } from './street/crossoverShape';
import { buildCrossoverSpoiler, buildCrossoverTail } from './street/crossoverTail';
import { StreetSkin } from './street/skin';
import { doorHandle, doorMirror, hem, sharkFin, underbody } from './street/trim';
import { ALLOY, streetWheel } from './street/wheels';
import { look } from './hero/partMesh';
import { daylight } from './street/windows';

/** 前、後輪輪心的 x：胎壁比輪拱飾板的邊縮進 1.5 公分。 */
const TRACK_HALF_M = 0.748;
const AXLES_M = [-AXLE_M, AXLE_M] as const;
/** 下緣往車底折進去多深：保險桿很鼓，折得淺會跟底板之間留一道縫，太陽從那裡漏到影子上。 */
const HEM_M = 0.07;
/** 雙色鋁圈：正面車削，側面深灰。 */
const DARK_FLANK = look(0x191a1c, 0.45, 0.35);

export function createCrossoverParts(detail: VehicleDetail): CarModelParts {
  const { widthM, heightM } = carModelDimsM('crossover');
  const skin = new StreetSkin(crossoverField, detail);
  const lamps = StreetSkin.forLamps(crossoverField, detail);
  const lines = crossoverLines(skin);
  const body = new Buckets<HeroPart>();
  const { fine } = skin;
  const on = topPoints(skin);
  body.mirrored(() => {
    buildCrossoverBody(skin, lines, body);
    daylight(skin, body, SIDE_VIEW, lines.daylight, lines.panes, 'chrome', 0.012);
    buildCrossoverNose(lamps, lines, body);
    buildCrossoverTail(lamps, lines, body);
    buildCrossoverSpoiler(body, detail);
    doorHandle(skin, body.of('paint'), [-0.045, 1.045], [0.165, 1.053]);
    doorHandle(skin, body.of('paint'), [0.935, 1.077], [1.165, 1.087]);
    doorMirror(skin, body, { at: [widthM / 2 - 0.095, 1.205, -0.67], half: [0.095, 0.072, 0.05], foot: [0.75, 1.125, -0.7] });
    roofRail(body.of('chrome'), on, fine);
    lines.hems.forEach((line) => hem(body.of('dark'), line, HEM_M));
    underbody(body.of('dark'), { axlesZM: AXLES_M, hubYM: ARCH_Y_M, archM: ARCH_M, innerXM: 0.56, endsZM: [-2.2, 2.2] }, (z, y) => skin.spot(SIDE_VIEW, z, y).x - 0.012, fine ? 14 : 6);
  });
  buildCrossoverQuarters(skin, lines, body);
  sharkFin(body.of('paint'), fine, (z) => on(0, z)[1], 1.48, 0.17, heightM);
  // 左駕的雨刷：軸在左邊，刷片往右倒。
  const wipers = [
    { arm: [on(-0.58, -1.05), on(-0.4, -1.04), on(-0.2, -1.03)], blade: [on(-0.5, -1.0), on(0.1, -1.045)] },
    { arm: [on(0.04, -1.1), on(0.2, -1.075), on(0.36, -1.04)], blade: [on(0.1, -1.045), on(0.6, -0.945)] },
  ] as const;
  for (const { arm, blade } of wipers) {
    wiper(body.of('trim'), arm, blade, [0, 0.87, -0.47], fine);
  }
  // 後雨刷：軸在玻璃下緣的中間（小到手機上看不出來，low 不做）。
  const behind = (x: number, y: number): [number, number, number] => {
    const { z } = skin.spot(REAR_VIEW, Math.abs(x), y);
    return [x, y, z];
  };
  if (fine) {
    wiper(body.of('trim'), [behind(0.02, 1.222), behind(-0.12, 1.243), behind(-0.24, 1.25)], [behind(-0.06, 1.228), behind(-0.4, 1.25)], [0, 0.5, 0.86], fine);
  }
  // 寬輪輻靠中間的深色凹槽才好看；low 沒有凹槽，改窄一點才不像風扇。
  const wheel = streetWheel({ ...WHEEL, spokes: 5, pairing: 0, spokeHalfM: fine ? [0.032, 0.062] : [0.032, 0.036], face: ALLOY, flank: DARK_FLANK, groove: 0.45 }, TRACK_HALF_M, AXLES_M, detail);
  return streetCarParts(body, wheel, [{ yM: 0.5, zM: -2.285 }, { yM: 0.747, zM: 2.245 }]);
}
