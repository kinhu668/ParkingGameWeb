// 中型房車的車尾：跨在葉子板與行李廂蓋上的兩段尾燈、黑色下擺裡的反光片與排氣管。
import type { Buckets } from '../hero/bucket';
import type { HeroPart } from '../hero/finish';
import { exhaustPipe } from '../hero/fittings';
import { TOP_VIEW } from '../hero/surface';
import { lightBar, tailLamp } from './lamps';
import { GIRTH, LID_WRAP, TAIL_WALL, type MidsizeLines } from './midsizeLines';
import type { StreetSkin } from './skin';

export function buildMidsizeTail(skin: StreetSkin, lines: MidsizeLines, body: Buckets<HeroPart>): void {
  const [outer, inner] = lines.tailLamps;
  const clearOuter = skin.polygon(GIRTH, skin.near(GIRTH, [0.785, 0.9, 1.895], [0.69, 0.914, 2.055], [0.565, 0.91, 2.157], [0.545, 0.878, 2.168], [0.628, 0.86, 2.108], [0.67, 0.815, 2.072], [0.715, 0.817, 2.035]), 0.006);
  const clearInner = skin.polygon(LID_WRAP, skin.near(LID_WRAP, [0.53, 0.904, 2.172], [0.4, 0.898, 2.231], [0.37, 0.88, 2.235], [0.42, 0.868, 2.219], [0.51, 0.864, 2.178]), 0.005);
  tailLamp(skin, body, GIRTH, outer, clearOuter, 'reverseLight');
  tailLamp(skin, body, LID_WRAP, inner, clearInner, 'reverseLight');
  for (const top of lines.tailTops) {
    lightBar(skin, body.of('taillight'), top, 0.009, 0.011, 0.003);
  }
  const reflector = skin.polygon(TAIL_WALL, skin.near(TAIL_WALL, [0.71, 0.398, 2.16], [0.692, 0.424, 2.174], [0.572, 0.43, 2.225], [0.592, 0.402, 2.215]), 0.004);
  skin.plate(body.of('taillight'), TAIL_WALL, reflector, 0.004);
  // 第三煞車燈：後擋上緣印黑的那一圈裡。
  skin.plate(body.of('taillight'), TOP_VIEW, skin.rect(TOP_VIEW, [0, 0.13], [1.245, 1.261], 0.003), 0.002);
  exhaustPipe(body, [[0.5, 0.25, 1.85], [0.53, 0.25, 2.05], [0.535, 0.25, 2.225]], 0.033, skin.fine);
}
