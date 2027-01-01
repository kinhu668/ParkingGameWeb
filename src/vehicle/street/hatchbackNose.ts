// 五門掀背的車頭：往後掃的細頭燈，中間一條往下垂的黑條；底下是寬的網狀進氣口，黑框的兩個下角往外張開。
import type { Buckets } from '../hero/bucket';
import type { HeroPart } from '../hero/finish';
import { wireMesh } from '../hero/grilles';
import { FRONT_VIEW } from '../hero/surface';
import { chip, lightBar, projector, well } from './lamps';
import { NOSE_WALL, type HatchbackLines } from './hatchbackLines';
import { hatchbackField } from './hatchbackShape';
import type { StreetSkin } from './skin';

const LAMP_DEPTH_M = 0.026;
/** 投射燈大概的位置、半徑；往中間再排三格小燈（左右的範圍，上下緣跟著燈走）。 */
const PROJECTOR = { at: [0.678, 0.705, -1.8], radiusM: 0.034 } as const;
const CELLS = [[0.462, 0.498], [0.512, 0.548], [0.562, 0.598]] as const;
const MASK_DEPTH_M = 0.014;
const MESH_DEPTH_M = 0.035;

export function buildHatchbackNose(skin: StreetSkin, lines: HatchbackLines, body: Buckets<HeroPart>): void {
  const ring = projector(hatchbackField, skin, body, NOSE_WALL, skin.near(NOSE_WALL, PROJECTOR.at)[0]!, PROJECTOR.radiusM, LAMP_DEPTH_M);
  well(skin, body, NOSE_WALL, lines.headlamp, LAMP_DEPTH_M, 'gloss', 'smoke', [ring]);
  for (const [from, to] of CELLS) {
    const cell = skin.polygon(FRONT_VIEW, [[from, 0.674], [to, 0.674], [to + 0.01, 0.706], [from + 0.01, 0.702]], 0.003);
    chip(skin, body.of('chrome'), FRONT_VIEW, cell, 0.013);
    chip(skin, body.of('headlight'), FRONT_VIEW, skin.polygon(FRONT_VIEW, [[from + 0.006, 0.681], [to - 0.004, 0.681], [to + 0.002, 0.697], [from + 0.01, 0.695]], 0.002), 0.009);
  }
  lightBar(skin, body.of('headlight'), lines.lampTop, 0.008, 0.01, LAMP_DEPTH_M);
  // 燈的後緣：琥珀色的側燈。
  const marker = skin.polygon(NOSE_WALL, skin.near(NOSE_WALL, [0.752, 0.765, -1.59], [0.76, 0.735, -1.625], [0.742, 0.67, -1.735], [0.69, 0.606, -1.853], [0.69, 0.628, -1.84], [0.735, 0.7, -1.71]), 0.004);
  chip(skin, body.of('indicator'), NOSE_WALL, marker, 0.008);

  well(skin, body, FRONT_VIEW, lines.brow, 0.012, 'gloss', 'gloss');
  well(skin, body, FRONT_VIEW, lines.mask, MASK_DEPTH_M, 'gloss', 'gloss', [lines.mesh]);
  const dark = body.of('dark');
  skin.border(dark, lines.mesh, [[0.006, 0.075, -75], [0, MASK_DEPTH_M, -75]]);
  skin.fill(dark, FRONT_VIEW, lines.mesh, [], 0.006, 0.075);
  wireMesh(skin, body.of('gloss'), FRONT_VIEW, lines.mesh, skin.fine ? 0.03 : 0.07, MESH_DEPTH_M);
}
