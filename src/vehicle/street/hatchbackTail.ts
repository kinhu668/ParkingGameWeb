// 五門掀背的車尾：跨在葉子板與尾門上的兩段尾燈；保險桿的黑色下半裡一條車色的橫桿，兩端是鍍鉻的飾框。
import type { Buckets } from '../hero/bucket';
import type { HeroPart } from '../hero/finish';
import { chip, lightBar, tailLamp, well } from './lamps';
import { GIRTH, LID_WRAP, TAIL_WALL, type HatchbackLines } from './hatchbackLines';
import type { StreetSkin } from './skin';

const VALANCE_DEPTH_M = 0.018;

export function buildHatchbackTail(skin: StreetSkin, lines: HatchbackLines, body: Buckets<HeroPart>): void {
  const [outer, inner] = lines.tailLamps;
  const clearOuter = skin.polygon(GIRTH, skin.near(GIRTH, [0.7, 0.925, 1.752], [0.628, 0.922, 1.832], [0.612, 0.868, 1.868], [0.692, 0.868, 1.79]), 0.006);
  const clearInner = skin.polygon(LID_WRAP, skin.near(LID_WRAP, [0.58, 0.926, 1.87], [0.42, 0.92, 1.94], [0.42, 0.912, 1.95], [0.58, 0.9, 1.88]), 0.003);
  tailLamp(skin, body, GIRTH, outer, clearOuter, 'reverseLight');
  tailLamp(skin, body, LID_WRAP, inner, clearInner, 'reverseLight');
  for (const top of lines.tailTops) {
    lightBar(skin, body.of('taillight'), top, 0.008, 0.01, 0.003);
  }
  well(skin, body, TAIL_WALL, lines.reflector, 0.01, 'gloss', 'taillight');
  well(skin, body, TAIL_WALL, lines.valance, VALANCE_DEPTH_M, 'gloss', 'gloss');
  chip(skin, body.of('paint'), TAIL_WALL, lines.bar, 0.005);
  skin.border(body.of('chrome'), lines.finisher, skin.fine ? [[0.007, 0.006, -75], [0.006, 0.001, -20], [0.002, 0.001, 20], [0, 0.007, 80]] : [[0.006, 0.003, 0], [0, 0.003, 0]]);
  skin.fill(body.of('dark'), TAIL_WALL, lines.finisher, [], skin.fine ? 0.007 : 0.006, skin.fine ? 0.006 : 0.003);
}
