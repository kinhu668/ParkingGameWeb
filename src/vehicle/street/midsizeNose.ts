// 中型房車的車頭：細長後掠的頭燈接著一條細縫水箱罩，底下一個寬而低的梯形進氣口，兩側各一道直的縫。
import type { Buckets } from '../hero/bucket';
import type { HeroPart } from '../hero/finish';
import { FRONT_VIEW } from '../hero/surface';
import { chip, lightBar, projector, slats, well } from './lamps';
import { NOSE_WALL, type MidsizeLines } from './midsizeLines';
import { midsizeField } from './midsizeShape';
import type { StreetSkin } from './skin';

const LAMP_DEPTH_M = 0.024;
/** 兩顆投射燈：在 NOSE_WALL 上的位置、半徑。 */
const PROJECTORS = [[[0.585, 0.696], 0.022], [[0.705, 0.717], 0.024]] as const;
/** 進氣口在高度 y 的半寬。 */
const intakeX = (y: number): number => 0.64 - 0.5 * (y - 0.277);

export function buildMidsizeNose(skin: StreetSkin, lines: MidsizeLines, body: Buckets<HeroPart>): void {
  const rings = PROJECTORS.map(([at, radiusM]) => projector(midsizeField, skin, body, NOSE_WALL, at, radiusM, LAMP_DEPTH_M));
  well(skin, body, NOSE_WALL, lines.headlamp, LAMP_DEPTH_M, 'gloss', 'smoke', rings);
  lightBar(skin, body.of('headlight'), lines.lampTop, 0.009, 0.012, LAMP_DEPTH_M);
  // 燈尾的琥珀色側燈。
  const marker = skin.polygon(NOSE_WALL, skin.near(NOSE_WALL, [0.77, 0.752, -1.955], [0.832, 0.793, -1.795], [0.827, 0.806, -1.78], [0.778, 0.775, -1.89]), 0.003);
  chip(skin, body.of('indicator'), NOSE_WALL, marker, 0.008);

  well(skin, body, FRONT_VIEW, lines.grille, 0.045, 'gloss', 'dark');
  slats(skin, body.of('gloss'), FRONT_VIEW, [{ v: 0.668, from: 0, to: 0.45 }], 0.007, 0.02, 0.008);
  slats(skin, body.of('chrome'), FRONT_VIEW, [{ v: 0.694, from: 0, to: 0.46 }], 0.009, 0.02, 0.002);

  well(skin, body, NOSE_WALL, lines.intake, 0.08, 'gloss', 'dark');
  const rows = (skin.fine ? [0.302, 0.334, 0.366, 0.398, 0.43, 0.46] : [0.32, 0.38, 0.44]).map((v) => ({ v, from: 0, to: intakeX(v) + 0.002 }));
  slats(skin, body.of('gloss'), NOSE_WALL, rows, skin.fine ? 0.011 : 0.02, 0.024, 0.014);
  well(skin, body, NOSE_WALL, lines.slit, 0.03, 'gloss', 'gloss');
  const fog = skin.polygon(NOSE_WALL, [[0.793, 0.325], [0.813, 0.328], [0.787, 0.51], [0.772, 0.502]], 0.005);
  chip(skin, body.of('headlight'), NOSE_WALL, fog, 0.014);
}
