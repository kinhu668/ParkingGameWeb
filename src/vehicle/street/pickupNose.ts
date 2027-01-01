// 皮卡的車頭：直立的大水箱罩，中間一條寬的鍍鉻橫帶，兩頭伸進 C 字形的頭燈；底下是同車色的厚保險桿與黑色下巴。
import type { VehicleDetail } from '../../render/quality';
import type { Bucket, Buckets } from '../hero/bucket';
import type { HeroPart } from '../hero/finish';
import { prisms } from '../hero/grilles';
import { around, type Loop, type ProfilePoint } from '../hero/panels';
import { pathOf, slab, sweep } from '../hero/parts';
import { FRONT_VIEW, SIDE_VIEW, type Chart } from '../hero/surface';
import { chip, lightBar, slats, well } from './lamps';
import { NOSE_WALL, type CabLines } from './pickupLines';
import { ARCH_M, AXLE_M, chinField, frontBumperField, WHEEL } from './pickupShape';
import { StreetSkin } from './skin';

const GRILLE_DEPTH_M = 0.055;
const LAMP_DEPTH_M = 0.045;
/** 保險桿的上、下緣，下巴的下緣。 */
const BUMPER_Y = [0.478, 0.672] as const;
const CHIN_Y = 0.325;

/** 一塊厚的飾板：正面在 depthM，邊緣磨圓、往裡折到 deepM；洞也一樣。保險桿、水箱罩的橫帶。 */
export function thickPlate(skin: StreetSkin, bucket: Bucket, chart: Chart, outline: Loop, holes: readonly Loop[], depthM: number, deepM: number): void {
  const round = skin.fine ? 0.006 : 0;
  const edge: readonly ProfilePoint[] = skin.fine
    ? [[round, depthM, 0], [0.3 * round, depthM + 0.3 * round, 45], [0, depthM + round, 85], [0, deepM, 90]]
    : [[0, depthM, 90], [0, deepM, 90]];
  skin.fill(bucket, chart, outline, holes, round, depthM);
  [outline, ...holes.map(around)].forEach((loop) => skin.border(bucket, loop, edge));
}

/** skin 做水箱罩的長條，lamps 做頭燈裡的小片。 */
export function buildPickupFace(skin: StreetSkin, lamps: StreetSkin, lines: CabLines, body: Buckets<HeroPart>): void {
  const [chrome, gloss] = [body.of('chrome'), body.of('gloss')];
  well(skin, body, NOSE_WALL, lines.grille, GRILLE_DEPTH_M, 'gloss', 'dark');
  // 直的細柵，前面上下各一根鍍鉻的橫桿。
  if (skin.fine) {
    const fin = slab(0.005, 0.02, 0, 0);
    for (let x = 0.025; x < 0.44; x += 0.05) {
      for (const [low, high] of [[0.708, 0.832], [0.965, 1.042]] as const) {
        const ends = [low, high].map((y) => {
          const p = skin.spot(FRONT_VIEW, x, y);
          return [x, y, p.z + GRILLE_DEPTH_M] as const;
        });
        sweep(gloss, pathOf(ends, [0, 0, -1]), () => fin);
      }
    }
  }
  slats(skin, chrome, FRONT_VIEW, [{ v: 1.004, from: 0, to: 0.462 }, { v: 0.762, from: 0, to: 0.468 }], 0.014, 0.02, 0.016);
  const band = skin.polygon(NOSE_WALL, [[0, 0.828], [0.638, 0.828], [0.63, 0.972], [0, 0.972]], [0, 0.03, 0.03, 0]);
  const slot = skin.polygon(NOSE_WALL, [[0, 0.878], [0.405, 0.878], [0.395, 0.922], [0, 0.922]], [0, 0.008, 0.008, 0]);
  const pocket = skin.polygon(NOSE_WALL, [[0.468, 0.858], [0.6, 0.858], [0.595, 0.942], [0.48, 0.942]], 0.012);
  thickPlate(skin, chrome, NOSE_WALL, band, [slot, pocket], -0.004, 0.045);

  buildHeadlamp(lamps, lines, body);
}

/** 頭燈：上下各一條光條，中間兩格反光稜，內側一道琥珀色的方向燈。 */
function buildHeadlamp(skin: StreetSkin, lines: CabLines, body: Buckets<HeroPart>): void {
  well(skin, body, NOSE_WALL, lines.headlamp, LAMP_DEPTH_M, 'chrome', 'smoke');
  const light = body.of('headlight');
  const [top, , low] = lines.lampRim;
  lightBar(skin, light, top, 0.01, 0.016, LAMP_DEPTH_M);
  lightBar(skin, light, low, 0.01, 0.016, LAMP_DEPTH_M);
  const cells = [
    [[0.715, 0.9, -2.53], [0.845, 0.9, -2.42], [0.855, 0.99, -2.4], [0.715, 0.99, -2.53]],
    [[0.715, 0.802, -2.53], [0.832, 0.802, -2.44], [0.838, 0.886, -2.43], [0.715, 0.886, -2.53]],
  ] as const;
  for (const corners of cells) {
    const cell = skin.polygon(NOSE_WALL, skin.near(NOSE_WALL, ...corners), 0.01);
    if (skin.fine) {
      skin.border(body.of('chrome'), cell, [[0.001, 0.03, -70], [0, 0.01, -60], [-0.004, 0.009, 0], [-0.006, LAMP_DEPTH_M, 80]]);
      prisms(skin, light, NOSE_WALL, cell, 0.014, 0.005, 0.016);
    } else {
      skin.fill(light, NOSE_WALL, cell, [], 0, 0.012);
    }
  }
  const amber = skin.polygon(NOSE_WALL, skin.near(NOSE_WALL, [0.676, 0.806, -2.55], [0.7, 0.806, -2.54], [0.7, 0.988, -2.54], [0.676, 0.988, -2.55]), 0.004);
  chip(skin, body.of('indicator'), NOSE_WALL, amber, 0.008);
}

export function buildFrontBumper(detail: VehicleDetail, body: Buckets<HeroPart>): void {
  const skin = StreetSkin.forTruck(frontBumperField, detail);
  const chin = StreetSkin.forTruck(chinField, detail);
  const trim = body.of('trim');
  const [low, high] = BUMPER_Y;
  const angle = (y: number): number => Math.PI - Math.asin((y - WHEEL.radiusM) / (ARCH_M + 0.006));
  const end = skin.arch(SIDE_VIEW, [-AXLE_M, WHEEL.radiusM], ARCH_M + 0.006, angle(high), angle(low));
  const [topCentre, lowCentre] = [skin.spot(FRONT_VIEW, 0, high), skin.spot(FRONT_VIEW, 0, low)];
  const outline = skin.loop([skin.trace(NOSE_WALL, [topCentre, end[0]!]), end, skin.trace(NOSE_WALL, [end.at(-1)!, lowCentre]), skin.trace(FRONT_VIEW, [lowCentre, topCentre])], [0, 0.012, 0.012, 0]);
  const slot = skin.polygon(NOSE_WALL, [[0, 0.525], [0.41, 0.525], [0.43, 0.63], [0, 0.63]], [0, 0.014, 0.014, 0]);
  const fog = skin.polygon(NOSE_WALL, [[0.57, 0.53], [0.83, 0.53], [0.83, 0.626], [0.605, 0.626]], 0.014);
  thickPlate(skin, body.of('paint'), NOSE_WALL, outline, [slot, fog], 0, 0.1);
  well(skin, body, NOSE_WALL, slot, 0.05, 'gloss', 'dark');
  well(skin, body, NOSE_WALL, fog, 0.045, 'gloss', 'dark');
  slats(skin, trim, NOSE_WALL, [0.548, 0.578, 0.608].map((v) => ({ v, from: 0, to: 0.415 })), 0.014, 0.02, 0.016);
  chip(skin, body.of('headlight'), NOSE_WALL, skin.polygon(NOSE_WALL, [[0.722, 0.552], [0.805, 0.552], [0.805, 0.604], [0.722, 0.604]], 0.01), 0.018);

  // 下巴：往後斜進去的黑色塑膠，兩端停在輪子前面。
  const [left, right] = [chin.spot(FRONT_VIEW, 0, CHIN_Y), chin.spot(SIDE_VIEW, -2.262, CHIN_Y + 0.03)];
  const [upLeft, upRight] = [chin.spot(FRONT_VIEW, 0, low + 0.01), chin.spot(SIDE_VIEW, -2.245, low + 0.01)];
  const lip = chin.loop([chin.trace(NOSE_WALL, [upLeft, upRight]), chin.trace(SIDE_VIEW, [upRight, right]), chin.trace(NOSE_WALL, [right, ...chin.near(NOSE_WALL, [0.7, CHIN_Y, -2.6]), left]), chin.trace(FRONT_VIEW, [left, upLeft])], [0, 0.01, 0.02, 0]);
  thickPlate(chin, trim, NOSE_WALL, lip, [], 0, 0.06);
}
