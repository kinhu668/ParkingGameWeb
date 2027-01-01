// 停放車輛的全尺寸休旅車（美式三排座）：曲面、線、鈑金、車頭、車尾各在 street/suv*.ts，
// 輪子、燈、門把這些每台路邊車都有的在 street/ 的其他檔。
import { Matrix4 } from 'three';
import type { VehicleDetail } from '../render/quality';
import type { CarModelParts } from './carModelParts';
import { carModelDimsM } from './carModels';
import { Buckets } from './hero/bucket';
import type { HeroPart } from './hero/finish';
import { exhaustPipe, FLOOR_Y_M, topPoints, wiper } from './hero/fittings';
import type { SurfaceLine } from './hero/panels';
import { SIDE_VIEW } from './hero/surface';
import { streetCarParts } from './street/convert';
import { StreetSkin } from './street/skin';
import { buildSuvBody, buildSuvQuarters } from './street/suvBody';
import { suvLines } from './street/suvLines';
import { buildSuvNose } from './street/suvNose';
import { ARCH_M, AXLE_M, gateField, spoilerField, suvField, WHEEL } from './street/suvShape';
import { buildSuvTail } from './street/suvTail';
import { chinBack, roofRail, runningBoard } from './street/suvTrim';
import { doorHandle, doorMirror, hem, sharkFin, underbody } from './street/trim';
import { ALLOY, ALLOY_FLANK, streetWheel } from './street/wheels';
import { daylight } from './street/windows';

/** 輪心的 x：胎壁比輪拱的邊縮進 2 公分。 */
const TRACK_HALF_M = 0.85;
const AXLES_M = [-AXLE_M, AXLE_M] as const;
/** 共用的底板離地 20 公分；這台車高，整片抬高這麼多。 */
const LIFT_M = 0.11;

export function createSuvParts(detail: VehicleDetail): CarModelParts {
  const { widthM, heightM } = carModelDimsM('suv');
  const skin = new StreetSkin(suvField, detail);
  const skins = { skin, gate: new StreetSkin(gateField, detail), spoiler: new StreetSkin(spoilerField, detail) };
  const lamps = StreetSkin.forLamps(suvField, detail);
  const lines = suvLines(skin, skins.gate, skins.spoiler);
  const body = new Buckets<HeroPart>();
  const { fine } = skin;
  const on = topPoints(skin);
  body.mirrored(() => {
    buildSuvBody(skins, lines, body);
    daylight(skin, body, SIDE_VIEW, lines.daylight, lines.panes, 'chrome', 0.014);
    buildSuvNose(lamps, lines, body);
    buildSuvTail(lamps, skins, lines, body);
    doorHandle(skin, body.of('paint'), [-0.06, 1.083], [0.165, 1.09]);
    doorHandle(skin, body.of('paint'), [1.015, 1.101], [1.24, 1.108]);
    doorMirror(skin, body, { at: [widthM / 2 - 0.085, 1.395, -0.72], half: [0.085, 0.08, 0.058], foot: [0.885, 1.3, -0.72] });
    roofRail(body.of('trim'), on, fine);
    runningBoard(body.of('trim'), fine);
    // 後保險桿的下緣比底板高：車輪後面的內襯與底板在那裡縮進來，才不會從車角垂下來一片。
    const inner = (z: number, y: number): number => skin.spot(SIDE_VIEW, z, y).x - (z > AXLE_M && y < 0.42 ? 0.2 : 0.012);
    body.moved(new Matrix4().makeTranslation(0, LIFT_M, 0), () => {
      const lowered = (line: SurfaceLine): SurfaceLine => line.map((p) => ({ ...p, y: p.y - LIFT_M }));
      chinBack(body.of('dark'), lowered(lines.chinLow), FLOOR_Y_M);
      lines.hems.forEach((line) => hem(body.of('dark'), lowered(line)));
      // 後保險桿下面往裡收得多：底板在排氣管口前面就結束。
      lines.tailHems.forEach((line) => hem(body.of('dark'), lowered(line), 0.2));
      underbody(body.of('dark'), { axlesZM: AXLES_M, hubYM: WHEEL.radiusM - LIFT_M, archM: ARCH_M, innerXM: 0.64, endsZM: [-2.5, 2.4] }, (z, y) => inner(z, y + LIFT_M), fine ? 14 : 7);
    });
  });
  buildSuvQuarters(skin, lines, body);
  sharkFin(body.of('dark'), fine, (z) => on(0, z)[1], -0.16, 0.17, heightM);
  // 左駕的雨刷：軸在左邊，刷片往右倒。
  const wipers = [
    { arm: [on(-0.68, -1.27), on(-0.5, -1.275), on(-0.3, -1.29)], blade: [on(-0.6, -1.215), on(0.02, -1.325)] },
    { arm: [on(0.05, -1.385), on(0.25, -1.35), on(0.42, -1.3)], blade: [on(0.08, -1.32), on(0.68, -1.195)] },
  ] as const;
  for (const { arm, blade } of wipers) {
    wiper(body.of('trim'), arm, blade, [0, 0.88, -0.47], fine);
  }
  exhaustPipe(body, [[0.62, 0.36, 2.05], [0.64, 0.355, 2.25], [0.66, 0.34, 2.43]], 0.035, fine);
  const wheel = streetWheel({ ...WHEEL, spokes: 5, pairing: 0, spokeHalfM: [0.05, 0.068], face: ALLOY, flank: ALLOY_FLANK }, TRACK_HALF_M, AXLES_M, detail);
  return streetCarParts(body, wheel, [{ yM: 0.505, zM: -2.59 }, { yM: 1.055, zM: 2.452 }]);
}
