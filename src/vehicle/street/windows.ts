// 路邊車的車窗：玻璃不透明，後面的車艙由著色器畫（materials/carFinish.ts），所以框只做看得到的那一面。
import type { Buckets } from '../hero/bucket';
import type { HeroPart } from '../hero/finish';
import { around, type Loop } from '../hero/panels';
import type { Chart } from '../hero/surface';
import type { StreetSkin } from './skin';

/** 玻璃比鈑金低多少。 */
const GLASS_DEPTH_M = 0.003;

/** 框的外緣再往隔壁鈑金底下伸多少：太陽才不會從縫裡漏到影子上。 */
const TUCK_M = 0.01;

/** 一片窗：外圈印黑的一圈（寬 frameM），中間是玻璃，幾乎和車身齊平。 */
export function pane(skin: StreetSkin, body: Buckets<HeroPart>, chart: Chart, opening: Loop, frameM: number): void {
  skin.border(body.of('gloss'), opening, [
    [frameM, GLASS_DEPTH_M, 0],
    [0.004, GLASS_DEPTH_M, 0],
    [0.001, GLASS_DEPTH_M + 0.003, 30],
    [-TUCK_M, 0.009, 30],
  ]);
  skin.fill(body.of('glass'), chart, opening, [], frameM, GLASS_DEPTH_M);
}

/** 側窗：一整片黑色的柱子上開幾個窗口，外面圍一圈飾條（chrome 或 gloss）；stripM = 0 就不圍，車款自己做飾條。 */
export function daylight(skin: StreetSkin, body: Buckets<HeroPart>, chart: Chart, outline: Loop, panes: readonly Loop[], strip: HeroPart, stripM: number): void {
  skin.fill(body.of('gloss'), chart, outline, panes, [0.002, ...panes.map(() => 0)], 0.002);
  skin.border(body.of('dark'), outline, [[0.003, 0.002, 0], [-TUCK_M, 0.006, 30]]);
  for (const glass of panes) {
    if (skin.fine) {
      skin.border(body.of('dark'), around(glass), [[0, 0.002, 60], [-0.001, 0.006, 60]]);
    }
    skin.fill(body.of('glass'), chart, glass, [], skin.fine ? -0.001 : 0, skin.fine ? 0.005 : 0.002);
  }
  if (stripM === 0) {
    return;
  }
  // 飾條：斷面是一道圓拱，兩側落回車身。
  skin.border(body.of(strip), outline, skin.fine ? [[stripM, 0.001, -70], [0.6 * stripM, -0.003, -10], [0.2 * stripM, -0.003, 20], [-0.001, 0.003, 70]] : [[stripM, 0, -30], [0, -0.002, 30]]);
}
