// 廂型車的車頭：六角形的水箱罩裡一道像翅膀的鍍鉻橫條，兩頭往上接進細長後掠的頭燈；兩側的霧燈窩、葉子板前緣的琥珀色側燈。
import type { Bucket, Buckets, Point } from '../hero/bucket';
import type { HeroPart } from '../hero/finish';
import { pathOf, slab, sweep } from '../hero/parts';
import { FRONT_VIEW, type Chart } from '../hero/surface';
import { chip, lightBar, projector, slats, well } from './lamps';
import { NOSE_WALL, type MinivanLines } from './minivanLines';
import { minivanField } from './minivanShape';
import type { StreetSkin } from './skin';

const LAMP_DEPTH_M = 0.03;
const POCKET_DEPTH_M = 0.045;
/** 水箱罩在高度 y 的半寬。 */
const grilleX = (y: number): number => (y > 0.648 ? 0.43 + 0.24 * (y - 0.648) : 0.43 - 1.45 * (0.648 - y));
/** 下進氣口在高度 y 的半寬。 */
const intakeX = (y: number): number => 0.475 - 1.01 * (y - 0.32);

/** 貼著車頭走的一根橫條：每一站 [x, 高度, 條的高]，背面離外皮 depthM（負的是凸出去）。 */
export function rail(skin: StreetSkin, bucket: Bucket, chart: Chart, stations: readonly (readonly [u: number, v: number, tall: number])[], deepM: number, depthM: number): void {
  const path = stations.map(([u, v]): Point => {
    const p = skin.spot(chart, u, v);
    return [p.x - p.nx * depthM, p.y, p.z - p.nz * depthM];
  });
  const middle = skin.spot(chart, stations[0]![0], stations[0]![1]);
  const bars = stations.map(([, , tall]) => slab(tall, deepM, 0.35 * Math.min(tall, deepM), skin.fine ? 1 : 0));
  sweep(bucket, pathOf(path, [0, 0, Math.sign(middle.nz)]), (i) => bars[i]!, true);
}

export function buildMinivanNose(skin: StreetSkin, lines: MinivanLines, body: Buckets<HeroPart>): void {
  const wall = (...points: readonly (readonly [number, number, number])[]) => skin.near(NOSE_WALL, ...points);
  const [inner, outer, fog] = wall([0.555, 0.767, -2.37], [0.66, 0.793, -2.28], [0.805, 0.392, -2.37]);
  const rings = [projector(minivanField, skin, body, NOSE_WALL, inner!, 0.037, LAMP_DEPTH_M), projector(minivanField, skin, body, NOSE_WALL, outer!, 0.031, LAMP_DEPTH_M)];
  well(skin, body, NOSE_WALL, lines.headlamp, LAMP_DEPTH_M, 'gloss', 'smoke', rings);
  // 燈的上緣：鍍鉻一道，底下一道白色的光條；下緣再一道寬的，像一個勾。
  lightBar(skin, body.of('chrome'), lines.lampTop, 0.003, 0.012, LAMP_DEPTH_M);
  lightBar(skin, body.of('headlight'), lines.lampTop, 0.018, 0.009, LAMP_DEPTH_M);
  lightBar(skin, body.of('headlight'), lines.lampLow, 0.006, 0.014, LAMP_DEPTH_M);
  const turn = skin.polygon(NOSE_WALL, wall([0.725, 0.784, -2.23], [0.786, 0.803, -2.165], [0.783, 0.831, -2.135], [0.728, 0.818, -2.21]), 0.004);
  chip(skin, body.of('indicator'), NOSE_WALL, turn, 0.014);

  well(skin, body, FRONT_VIEW, lines.grille, 0.055, 'gloss', 'dark');
  const bars = (skin.fine ? [0.61, 0.634, 0.658, 0.682, 0.81] : [0.625, 0.67, 0.81]).map((v) => ({ v, from: 0, to: grilleX(v) + 0.002 }));
  slats(skin, body.of('gloss'), FRONT_VIEW, bars, 0.01, 0.024, 0.012);
  rail(skin, body.of('chrome'), FRONT_VIEW, [[0, 0.73, 0.05], [0.14, 0.73, 0.05], [0.26, 0.733, 0.047], [0.35, 0.748, 0.04], [0.41, 0.778, 0.032], [0.468, 0.818, 0.018]], 0.026, 0.02);
  rail(skin, body.of('chrome'), FRONT_VIEW, [[0, 0.781, 0.013], [0.2, 0.782, 0.013], [0.33, 0.788, 0.011], [0.405, 0.8, 0.006]], 0.016, 0.016);

  well(skin, body, NOSE_WALL, lines.intake, 0.07, 'gloss', 'dark');
  slats(skin, body.of('gloss'), NOSE_WALL, (skin.fine ? [0.338, 0.361, 0.384, 0.406] : [0.345, 0.385]).map((v) => ({ v, from: 0, to: intakeX(v) + 0.002 })), 0.009, 0.022, 0.016);

  well(skin, body, NOSE_WALL, lines.fogPocket, POCKET_DEPTH_M, 'gloss', 'dark');
  // 霧燈自己一塊亮黑的座，站在窩裡。
  if (skin.fine) {
    chip(skin, body.of('gloss'), NOSE_WALL, skin.polygon(NOSE_WALL, wall([0.745, 0.358, -2.42], [0.85, 0.355, -2.33], [0.846, 0.43, -2.34], [0.735, 0.425, -2.42]), 0.02), POCKET_DEPTH_M - 0.012);
    chip(skin, body.of('chrome'), NOSE_WALL, skin.disc(NOSE_WALL, ...fog!, 0.029), POCKET_DEPTH_M - 0.018);
  }
  chip(skin, body.of('headlight'), NOSE_WALL, skin.disc(NOSE_WALL, ...fog!, 0.021), POCKET_DEPTH_M - 0.022);
  const day = skin.polygon(NOSE_WALL, wall([0.765, 0.465, -2.4], [0.838, 0.468, -2.345], [0.836, 0.515, -2.35], [0.725, 0.506, -2.42]), 0.008);
  chip(skin, body.of('headlight'), NOSE_WALL, day, 0.014);
  const [from, mid, to] = wall([0.6, 0.437, -2.46], [0.73, 0.441, -2.42], [0.85, 0.449, -2.335]);
  rail(skin, body.of('chrome'), NOSE_WALL, [[...from!, 0.006], [...mid!, 0.012], [...to!, 0.012]] as [number, number, number][], 0.018, 0.018);

  const marker = skin.polygon(NOSE_WALL, wall([0.886, 0.626, -2.05], [0.902, 0.622, -1.87], [0.902, 0.658, -1.845], [0.884, 0.664, -2.09]), 0.005);
  skin.plate(body.of('indicator'), NOSE_WALL, marker, 0.004);
}
