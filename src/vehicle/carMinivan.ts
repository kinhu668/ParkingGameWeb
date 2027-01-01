// 停放車輛的廂型車（MPV，只由關卡指定）：短引擎蓋、很斜的前擋接一條長車頂，滑門、浮起來的 D 柱。
// 曲面、線、鈑金、車頭、車尾各在 street/minivan*.ts；輪子、燈、門把這些每台路邊車都有的在 street/ 的其他檔。
import type { VehicleDetail } from '../render/quality';
import type { CarModelParts } from './carModelParts';
import { carModelDimsM } from './carModels';
import { Buckets, type Point } from './hero/bucket';
import type { HeroPart } from './hero/finish';
import { topPoints, wiper } from './hero/fittings';
import { pathOf, slab, sweep } from './hero/parts';
import { SIDE_VIEW } from './hero/surface';
import { streetCarParts } from './street/convert';
import { buildMinivanBody, buildMinivanQuarters } from './street/minivanBody';
import { minivanLines } from './street/minivanLines';
import { buildMinivanNose } from './street/minivanNose';
import { ARCH_M, AXLE_M, minivanField, WHEEL } from './street/minivanShape';
import { buildMinivanRearExtras, buildMinivanTail } from './street/minivanTail';
import { StreetSkin } from './street/skin';
import { doorHandle, doorMirror, hem, sharkFin, underbody } from './street/trim';
import { ALLOY, ALLOY_FLANK, streetWheel } from './street/wheels';

/** 前、後輪輪心的 x：胎壁比輪拱的邊縮進 1.5 公分。 */
const TRACK_HALF_M = 0.792;
const AXLES_M = [-AXLE_M, AXLE_M] as const;

export function createMinivanParts(detail: VehicleDetail): CarModelParts {
  const { widthM, heightM } = carModelDimsM('minivan');
  const skin = new StreetSkin(minivanField, detail);
  const lamps = StreetSkin.forLamps(minivanField, detail);
  const lines = minivanLines(skin);
  const body = new Buckets<HeroPart>();
  const { fine } = skin;
  const on = topPoints(skin);
  body.mirrored(() => {
    buildMinivanBody(skin, lines, body);
    buildMinivanNose(lamps, lines, body);
    buildMinivanTail(lamps, lines, body);
    doorHandle(skin, body.of('chrome'), [-0.285, 0.914], [-0.03, 0.93]);
    doorHandle(skin, body.of('chrome'), [0.115, 0.941], [0.37, 0.957]);
    doorMirror(skin, body, { at: [widthM / 2 - 0.082, 1.135, -1.06], half: [0.082, 0.074, 0.049], foot: [0.815, 1.045, -1.07] });
    roofRail(body, on, fine);
    lines.hems.forEach((line) => hem(body.of('dark'), line));
    underbody(body.of('dark'), { axlesZM: AXLES_M, hubYM: WHEEL.radiusM, archM: ARCH_M, innerXM: 0.58, endsZM: [-2.462, 2.462] }, (z, y) => skin.spot(SIDE_VIEW, z, y).x - 0.012, fine ? 14 : 7);
  });
  buildMinivanQuarters(skin, lines, body);
  buildMinivanRearExtras(skin, body);
  sharkFin(body.of('paint'), fine, (z) => on(0, z)[1], 1.66, 0.17, heightM);
  // 左駕的雨刷：軸在左邊，刷片往右倒。
  const wipers = [
    { arm: [on(-0.6, -1.432), on(-0.42, -1.465), on(-0.22, -1.495)], blade: [on(-0.52, -1.39), on(0.1, -1.505)] },
    { arm: [on(0.03, -1.572), on(0.2, -1.54), on(0.36, -1.485)], blade: [on(0.1, -1.512), on(0.6, -1.36)] },
  ] as const;
  for (const { arm, blade } of wipers) {
    wiper(body.of('trim'), arm, blade, [0, 0.9, -0.43], fine);
  }
  const wheel = streetWheel({ ...WHEEL, spokes: 10, pairing: 0.1, spokeHalfM: [0.014, 0.034], face: ALLOY, flank: ALLOY_FLANK }, TRACK_HALF_M, AXLES_M, detail);
  return streetCarParts(body, wheel, [{ yM: 0.507, zM: -2.514 }, { yM: 0.862, zM: 2.47 }]);
}

/** 車頂的行李架：一根黑色的桿，兩頭落在車頂上。 */
function roofRail(body: Buckets<HeroPart>, on: (x: number, z: number, byM?: number) => Point, fine: boolean): void {
  const stations = fine ? ([[-0.2, -0.006], [-0.1, 0.018], [0.1, 0.028], [0.7, 0.03], [1.35, 0.028], [1.55, 0.018], [1.65, -0.006]] as const) : ([[-0.2, 0], [0, 0.024], [1.45, 0.024], [1.65, 0]] as const);
  const bar = slab(0.03, 0.02, 0.008, fine ? 1 : 0);
  sweep(body.of('trim'), pathOf(stations.map(([z, up]) => on(0.56, z, up)), [0, 1, 0]), () => bar, true);
  if (fine) {
    // 中間的一隻腳。
    sweep(body.of('trim'), pathOf([on(0.56, 0.66, 0.008), on(0.56, 0.74, 0.008)], [0, 1, 0]), () => slab(0.024, 0.028, 0, 0), true);
  }
}
