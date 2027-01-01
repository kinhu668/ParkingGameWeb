// 全尺寸休旅車的車尾：直立的大尾燈、擾流板裡的第三煞車燈、車牌上面的把手、拖車座的蓋子與反光片。
import type { Buckets } from '../hero/bucket';
import type { HeroPart } from '../hero/finish';
import { REAR_VIEW } from '../hero/surface';
import { chip, lightBar, tailLamp, well } from './lamps';
import type { StreetSkin } from './skin';
import type { SuvSkins } from './suvBody';
import { GIRTH, TAIL_WALL, type SuvLines } from './suvLines';

export function buildSuvTail(lamps: StreetSkin, { skin, gate, spoiler }: SuvSkins, lines: SuvLines, body: Buckets<HeroPart>): void {
  const red = body.of('taillight');
  // 中間一格透明的倒車燈，上下各一塊紅的。
  const clear = lamps.polygon(GIRTH, lamps.near(GIRTH, [0.752, 1.115, 2.465], [0.86, 1.115, 2.43], [0.86, 1.165, 2.42], [0.752, 1.165, 2.455]), 0.006);
  tailLamp(lamps, body, GIRTH, lines.tailLamp, clear, 'reverseLight');
  if (skin.fine) {
    lightBar(lamps, body.of('gloss'), lines.tailEdge, 0.006, 0.012, 0.004);
  }
  spoiler.plate(red, TAIL_WALL, spoiler.rect(TAIL_WALL, [0, 0.21], [1.754, 1.772], 0.004), 0.003);
  gate.plate(body.of('paint'), REAR_VIEW, gate.rect(REAR_VIEW, [0, 0.365], [1.182, 1.232], 0.008), 0.014);
  well(skin, body, REAR_VIEW, lines.hitch, 0.035, 'trim', 'trim');
  const reflector = lamps.polygon(TAIL_WALL, lamps.near(TAIL_WALL, [0.8, 0.495, 2.5], [0.91, 0.495, 2.44], [0.91, 0.525, 2.44], [0.8, 0.525, 2.5]), 0.004);
  chip(lamps, red, TAIL_WALL, reflector, -0.003);
}
