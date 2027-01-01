// 小型跨界休旅車的車尾：沿著後柱爬上去的 L 形尾燈、玻璃下的鍍鉻橫條、車頂尾翼，黑色下圍裡的反光片、銀色護板與排氣管。
import type { VehicleDetail } from '../../render/quality';
import type { Buckets } from '../hero/bucket';
import type { HeroPart } from '../hero/finish';
import { exhaustPipe } from '../hero/fittings';
import { openEdge } from '../hero/panels';
import { REAR_VIEW, TOP_VIEW } from '../hero/surface';
import { chip, tailLamp } from './lamps';
import { GIRTH, TAIL_WALL, type CrossoverLines } from './crossoverLines';
import { CLAD_M, crossoverField, spoilerField } from './crossoverShape';
import { StreetSkin } from './skin';

export function buildCrossoverTail(skin: StreetSkin, lines: CrossoverLines, body: Buckets<HeroPart>): void {
  const { fine } = skin;
  const [outer, inner] = lines.tailLamps;
  const red = body.of('taillight');
  const clearOuter = skin.polygon(GIRTH, skin.near(GIRTH, [0.62, 1.17, 2.1], [0.643, 1.118, 2.115], [0.674, 1.122, 2.09], [0.68, 1.163, 2.055]), 0.006);
  const clearInner = skin.polygon(REAR_VIEW, [[0.585, 1.18], [0.45, 1.15], [0.315, 1.14], [0.36, 1.1], [0.606, 1.112]], 0.006);
  tailLamp(skin, body, GIRTH, outer, clearOuter, 'reverseLight');
  tailLamp(skin, body, REAR_VIEW, inner, clearInner, 'reverseLight');
  if (fine) {
    // 燈罩裡的 L 形光條：沿著後柱下來，再往前伸到葉子板。
    const glow = skin.trace(GIRTH, skin.near(GIRTH, [0.562, 1.455, 1.855], [0.602, 1.335, 1.965], [0.645, 1.215, 2.05], [0.718, 1.16, 1.985], [0.752, 1.165, 1.84]));
    skin.border(red, openEdge(glow), [[0.011, 0.002, -80], [0.009, -0.003, -50], [-0.009, -0.003, 50], [-0.011, 0.002, 80]], true);
  }

  // 鍍鉻橫條：中間一段素面。
  skin.fill(body.of('chrome'), REAR_VIEW, lines.tailStrip, [], fine ? 0.006 : 0, -0.006);
  skin.border(body.of('chrome'), lines.tailStrip, fine ? [[0.006, -0.006, 10], [0.001, -0.002, 60], [0, 0.006, 90]] : [[0, -0.006, 45], [0, 0.006, 90]]);

  const clad = StreetSkin.forLamps(crossoverField, fine ? 'high' : 'low', -CLAD_M);
  const reflector = clad.polygon(TAIL_WALL, skin.near(TAIL_WALL, [0.6, 0.523, 2.23], [0.615, 0.497, 2.225], [0.7, 0.47, 2.19], [0.797, 0.458, 2.1], [0.775, 0.512, 2.12]), 0.005);
  clad.plate(red, TAIL_WALL, reflector, 0.003);
  const guard = clad.polygon(TAIL_WALL, [[0, 0.388], ...skin.near(TAIL_WALL, [0.35, 0.4, 2.26], [0.55, 0.386, 2.24], [0.745, 0.385, 2.15], [0.66, 0.445, 2.2], [0.56, 0.475, 2.235]), [0, 0.484]], [0, 0.05, 0.05, 0.006, 0.03, 0.04, 0]);
  clad.plate(body.of('chrome'), TAIL_WALL, guard, 0.006);
  exhaustPipe(body, [[0.52, 0.29, 1.85], [0.54, 0.29, 2.05], [0.55, 0.288, 2.235]], 0.032, fine);
}

/** 車頂尾翼：接著車頂往後伸，側邊順著車身翻下去；後緣的底下中間是第三煞車燈。 */
export function buildCrossoverSpoiler(body: Buckets<HeroPart>, detail: VehicleDetail): void {
  const wing = new StreetSkin(spoilerField, detail);
  const outline = wing.polygon(TOP_VIEW, [[0, 1.715], [0.505, 1.697], [0.585, 1.76], [0.588, 1.85], [0.52, 1.955], [0.3, 2.01], [0, 2.025]], [0, 0.01, 0.03, 0.05, 0.08, 0.1, 0]);
  const [round, thickM] = [wing.fine ? 0.006 : 0, 0.03];
  wing.fill(body.of('paint'), TOP_VIEW, outline, [], round, 0);
  wing.border(body.of('paint'), outline, wing.fine ? [[round, 0, 0], [0.0015, 0.0025, 45], [0, round, 80], [0.004, thickM, 80]] : [[0, 0, 45], [0.004, thickM, 80]]);
  wing.fill(body.of('gloss'), TOP_VIEW, outline, [], 0.004, thickM, { inward: true });
  const lamps = StreetSkin.forLamps(crossoverField, detail);
  chip(lamps, body.of('taillight'), REAR_VIEW, lamps.rect(REAR_VIEW, [0, 0.15], [1.5, 1.516], 0.003), -0.03);
}
