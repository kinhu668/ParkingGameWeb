// 小型跨界休旅車的車頭：後掠的頭燈、從水箱罩掃進燈下緣的鍍鉻飾條、菱形網的水箱罩，黑色下圍裡的進氣口、霧燈與銀色護板。
import type { Buckets } from '../hero/bucket';
import type { HeroPart } from '../hero/finish';
import { bowl } from '../hero/fittings';
import { wireMesh } from '../hero/grilles';
import { openEdge, type ProfilePoint, type SurfaceLine } from '../hero/panels';
import { chip, projector, slats, well } from './lamps';
import { NOSE_WALL, type CrossoverLines } from './crossoverLines';
import { CLAD_M, crossoverField } from './crossoverShape';
import { StreetSkin } from './skin';

const LAMP_DEPTH_M = 0.028;
const GRILLE_DEPTH_M = 0.05;

export function buildCrossoverNose(skin: StreetSkin, lines: CrossoverLines, body: Buckets<HeroPart>): void {
  const { fine } = skin;
  const chrome = body.of('chrome');
  // 頭燈：外側一顆投射燈，內側一個反光碗，下緣一條日行燈，尾端一塊琥珀色。
  const [eyeAt, bowlAt] = skin.near(NOSE_WALL, [0.708, 0.922, -1.92], [0.592, 0.88, -2.065]) as [[number, number], [number, number]];
  const eye = projector(crossoverField, skin, body, NOSE_WALL, eyeAt, 0.027, LAMP_DEPTH_M);
  const floor = StreetSkin.forLamps(crossoverField, fine ? 'high' : 'low', LAMP_DEPTH_M);
  const dish = floor.disc(NOSE_WALL, ...bowlAt, 0.025);
  if (fine) {
    bowl(chrome, dish, 0, 0.012);
  } else {
    floor.fill(body.of('headlight'), NOSE_WALL, dish, [], 0, 0);
  }
  well(skin, body, NOSE_WALL, lines.headlamp, LAMP_DEPTH_M, 'gloss', 'smoke', [eye, dish]);
  const glow = skin.trace(NOSE_WALL, skin.near(NOSE_WALL, [0.752, 0.893, -1.89], [0.68, 0.853, -2.02], [0.545, 0.822, -2.125], [0.49, 0.872, -2.125]));
  rib(skin, body, 'headlight', glow, 0.016, 0.005, LAMP_DEPTH_M);
  // 燈底兩片銀色的反光板，把投射燈與反光碗圍起來：沒有它們，燈遠看只是一個黑洞。
  const mirrors = [
    [[0.744, 0.902, -1.885], [0.73, 0.968, -1.85], [0.654, 0.95, -1.95], [0.668, 0.868, -2.005]],
    [[0.648, 0.858, -2.02], [0.636, 0.942, -1.975], [0.49, 0.915, -2.085], [0.545, 0.834, -2.11]],
  ] as const;
  mirrors.forEach((corners, i) => {
    const holes = fine ? [[eye, dish][i]!] : [];
    floor.fill(chrome, NOSE_WALL, floor.polygon(NOSE_WALL, skin.near(NOSE_WALL, ...corners), 0.008), holes, 0, -0.003);
  });
  const marker = skin.polygon(NOSE_WALL, skin.near(NOSE_WALL, [0.775, 0.892, -1.795], [0.769, 0.96, -1.67], [0.757, 0.99, -1.63], [0.752, 0.955, -1.76]), 0.004);
  chip(skin, body.of('indicator'), NOSE_WALL, marker, 0.006);

  // 水箱罩：上緣一條細的飾條，到外端往下彎、接著走在頭燈的下緣；中間一根厚的橫桿，兩端變寬。
  well(skin, body, NOSE_WALL, lines.grille, GRILLE_DEPTH_M, 'gloss', 'dark');
  const sweepLine = skin.trace(NOSE_WALL, [[0, 0.893], ...skin.near(NOSE_WALL, [0.24, 0.891, -2.18], [0.385, 0.872, -2.155], [0.455, 0.815, -2.158], [0.512, 0.78, -2.15])]);
  rib(skin, body, 'chrome', sweepLine, 0.013, 0, GRILLE_DEPTH_M);
  skin.border(chrome, openEdge(lines.lampLow), fine ? [[0.022, LAMP_DEPTH_M, -80], [0.021, 0.004, -40], [0.012, 0.0005, 0], [0.004, 0.002, 30]] : [[0.021, 0.002, 0], [0.003, 0.002, 0]]);
  const bar = skin.polygon(NOSE_WALL, [[0, 0.79], ...skin.near(NOSE_WALL, [0.325, 0.789, -2.2], [0.462, 0.797, -2.16], [0.42, 0.845, -2.16], [0.372, 0.87, -2.16], [0.3, 0.836, -2.19]), [0, 0.842]], [0, 0, 0.006, 0.006, 0.012, 0.03, 0]);
  const soft = fine ? 0.005 : 0;
  skin.fill(chrome, NOSE_WALL, bar, [], soft, 0.001);
  skin.border(chrome, bar, fine ? [[soft, 0.001, 10], [0.001, 0.005, 50], [0, 0.03, 85]] : [[0, 0.001, 45], [0, 0.03, 90]]);
  const mesh = skin.polygon(NOSE_WALL, [[0, 0.668], ...skin.near(NOSE_WALL, [0.34, 0.676, -2.24], [0.44, 0.768, -2.18]), [0, 0.768]], 0);
  if (fine) {
    wireMesh(skin, body.of('gloss'), NOSE_WALL, mesh, 0.034, 0.014);
  }
  slats(skin, body.of('gloss'), NOSE_WALL, [{ v: 0.662, from: 0, to: 0.36 }, { v: fine ? 0.77 : 0.715, from: 0, to: fine ? 0.47 : 0.42 }], 0.016, 0.03, 0.008);

  // 下面的開口在飾板上：從飾板的表面算起。
  const clad = StreetSkin.forLamps(crossoverField, fine ? 'high' : 'low', -CLAD_M);
  well(skin, body, NOSE_WALL, lines.intake, 0.07, 'dark', 'dark');
  const rows = (fine ? [0.395, 0.42, 0.445, 0.47] : [0.41, 0.455]).map((v) => ({ v, from: 0, to: 0.425 - 0.28 * (v - 0.375) }));
  slats(clad, body.of('gloss'), NOSE_WALL, rows, 0.009, 0.022, 0.016);
  well(skin, body, NOSE_WALL, lines.fogPocket, 0.018, 'trim', 'gloss');
  const fog = clad.polygon(NOSE_WALL, skin.near(NOSE_WALL, [0.66, 0.4, -2.12], [0.735, 0.405, -2.07], [0.74, 0.445, -2.07], [0.665, 0.442, -2.12]), 0.018);
  chip(clad, body.of('headlight'), NOSE_WALL, fog, 0.012);

  // 銀色護板：走在進氣口底下，外端沿著進氣口的側邊翹上去。
  const guard = clad.polygon(NOSE_WALL, [[0, 0.3], ...skin.near(NOSE_WALL, [0.3, 0.302, -2.25], [0.485, 0.306, -2.2], [0.415, 0.46, -2.23], [0.438, 0.362, -2.22], [0.3, 0.352, -2.25]), [0, 0.352]], [0, 0, 0.012, 0.004, 0.02, 0, 0]);
  clad.plate(body.of('chrome'), NOSE_WALL, guard, 0.006);
}

/** 站在窩裡的一條圓背的飾條：沿線走，寬 widthM，背離外皮 topM，兩側落到 depthM。 */
function rib(skin: StreetSkin, body: Buckets<HeroPart>, part: HeroPart, path: SurfaceLine, widthM: number, topM: number, depthM: number): void {
  const half = widthM / 2;
  const profile: readonly ProfilePoint[] = skin.fine
    ? [[half, depthM, -85], [half, topM + 0.004, -60], [0.4 * half, topM, -10], [-0.4 * half, topM, 10], [-half, topM + 0.004, 60], [-half, depthM, 85]]
    : [[half, topM, 0], [-half, topM, 0]];
  skin.border(body.of(part), openEdge(path), profile, skin.fine);
}
