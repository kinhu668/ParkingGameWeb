// PICKLE ROCKET 的屋頂：六折的折板與直立縫、折谷裡的水溝和落水頭、山牆紅色的鋸齒邊與霓虹、折板底下的三角玻璃、
// 撐著挑簷的白色斜柱、簷溝與落水管、廚房上面的設備與圍板。
import { Vector3, type BufferGeometry } from 'three';
import { createRng } from '../core/rng';
import { bent, EAST, place, RIDGED, turned, WEST, type AlleyParts } from './alleyKit';
import { tinge } from './backyardHouses';
import { profile } from './furnitureShapes';
import { glowing } from './interiorKit';
import { neonTube, slab, spread } from './nightSouthKit';
import { bar, block, only, shade, type Point } from './partShapes';
import { CREAM, facet, FOLD_LINES, GREEN, PIERS, RED, ROOF, roofAt, SHOP, WHITE } from './pickleKit';
import { airConditioner, bulb, disc, MEMBRANE, roofVent, tube, type BuildingOptions } from './storefrontKit';
import { pipe } from './tubes';

const PLATE = 0xd2cab8;
const SOFFIT = 0xd8d1c2;
/** 積水的溝底：深色、會反光。 */
const WET = 0x3b4142;

/** 折板的底面多高。 */
const under = (x: number): number => roofAt(x) - ROOF.thick;
/** 每半折：西邊與東邊的 x。 */
const HALVES = FOLD_LINES.slice(0, -1).map((x0, index) => [x0, FOLD_LINES[index + 1] ?? x0] as const);
/** 屋頂裡面的四道折谷（最外面的兩道是屋簷）。 */
export const VALLEYS = FOLD_LINES.filter((x, index) => index % 2 === 0 && Math.abs(x) < ROOF.half - 1);
const RIDGES = FOLD_LINES.filter((_, index) => index % 2 === 1);
/** 門廊的筒燈：燈口多高、離牆多遠。 */
export const PORCH_LAMP = { y: SHOP.beam - 0.6, z: 3.4 } as const;

/** 折板的上面：一片一片的鐵皮，越靠近折谷越髒；片與片之間是直立縫，脊上有蓋板。 */
function plates(parts: AlleyParts, low: boolean): void {
  const rng = createRng(0x4071);
  const pans = spread(ROOF.north, ROOF.south, low ? 6 : 27);
  for (const [x0, x1] of HALVES) {
    const [y0, y1] = [roofAt(x0), roofAt(x1)];
    const out = new Vector3(y0 - y1, x1 - x0, 0).normalize();
    for (const [index, z0] of pans.slice(0, -1).entries()) {
      const z1 = pans[index + 1] ?? z0;
      const pan = facet([[x0, y0, z0], [x1, y1, z0], [x1, y1, z1], [x0, y0, z1]], [0, 1, 0], shade(PLATE, 0.97 + 0.06 * rng()));
      parts.trim.push(tinge(pan, (_x, y) => 0.66 + (0.34 * (y - ROOF.valley)) / (ROOF.ridge - ROOF.valley)));
      if (index > 0) {
        const crest = (x: number, y: number): Point => [x + 0.14 * out.x, y + 0.14 * out.y, z0];
        for (const side of [-1, 1] as const) {
          parts.trim.push(facet([[x0, y0, z0 + side * 0.07], [x1, y1, z0 + side * 0.07], crest(x1, y1), crest(x0, y0)], [0, 0, side], shade(PLATE, 0.9)));
        }
      }
    }
  }
  for (const x of RIDGES) {
    for (const side of [-1, 1] as const) {
      const edge = x + side * 0.42;
      parts.trim.push(facet([[x, ROOF.ridge + 0.17, ROOF.north], [x, ROOF.ridge + 0.17, ROOF.south], [edge, roofAt(edge) + 0.15, ROOF.south], [edge, roofAt(edge) + 0.15, ROOF.north]], [side, 1, 0], shade(PLATE, 1.06)));
    }
  }
}

/** 折谷：防水層鋪的溝底蓄著一層水，溝裡有圓頂的落水頭。 */
function valleyGutters(parts: AlleyParts, low: boolean): void {
  const lift = 0.44;
  for (const x of VALLEYS) {
    parts.enamel.push(facet([[x - 0.33, ROOF.valley + lift, ROOF.north], [x + 0.33, ROOF.valley + lift, ROOF.north], [x + 0.33, ROOF.valley + lift, ROOF.south], [x - 0.33, ROOF.valley + lift, ROOF.south]], [0, 1, 0], WET));
    // 水溝兩端的擋板。
    for (const [z, out] of [[ROOF.south, 1], [ROOF.north, -1]] as const) {
      parts.trim.push(facet([[x, ROOF.valley, z], [x - 0.34, ROOF.valley + lift, z], [x + 0.34, ROOF.valley + lift, z]], [0, 0, out], shade(PLATE, 0.8)));
    }
    for (const z of low ? [] : [-15, -47]) {
      parts.metal.push(turned([[0.29, 0], [0.27, 0.12], [0.16, 0.26], [0, 0.31]], x, ROOF.valley + lift, z, 0x565b5a, 9));
    }
  }
}

/** 挑簷的底面：南北兩頭整個寬度，東西兩側只到牆。 */
function soffits(parts: AlleyParts): void {
  const [outer = 0] = [...RIDGES].reverse();
  const areas = [
    ...HALVES.flatMap(([x0, x1]) => [[x0, x1, SHOP.south, ROOF.south], [x0, x1, ROOF.north, SHOP.north]] as const),
    ...([-1, 1] as const).flatMap((side) => ([[SHOP.east, outer], [outer, ROOF.half]] as const).map(([a, b]) => [side * a, side * b, SHOP.north, SHOP.south] as const)),
  ];
  parts.trim.push(...areas.map(([x0, x1, z0, z1]) => facet([[x0, under(x0), z0], [x1, under(x1), z0], [x1, under(x1), z1], [x0, under(x0), z1]], [0, -1, 0], SOFFIT)));
}

/** 一端山牆的鋸齒邊（朝 +Z，牆面在 z = 0）：紅色琺瑯的寬邊、奶油色的下緣、前面一根跟著折的霓虹。 */
function zigzag(parts: AlleyParts, options: BuildingOptions): void {
  for (const [x0, x1] of HALVES) {
    const [y0, y1] = [roofAt(x0), roofAt(x1)];
    const band = (from: number, to: number, z: number, facing: 1 | -1, color: number): BufferGeometry =>
      facet([[x0, y0 + from, z], [x1, y1 + from, z], [x1, y1 + to, z], [x0, y0 + to, z]], [0, 0, facing], color);
    const lip = (rise: number, facing: 1 | -1, color: number): BufferGeometry =>
      facet([[x0, y0 + rise, -0.04], [x1, y1 + rise, -0.04], [x1, y1 + rise, 0.2], [x0, y0 + rise, 0.2]], [0, facing, 0], color);
    parts.enamel.push(band(-1.02, 0.2, 0.14, 1, RED), band(-1.24, -1.02, 0.2, 1, CREAM));
    parts.trim.push(band(-1.24, 0.2, -0.04, -1, shade(RED, 0.8)), lip(0.2, 1, shade(RED, 1.1)), lip(-1.24, -1, CREAM));
  }
  const path = FOLD_LINES.map((x): Point => [x, roofAt(x) - 0.42, 0.36]);
  parts.inside.push(neonTube(options.detail === 'low' ? path : bent(path, 0.3, 3), 0.07, 'red', options));
}

/** 折板底下、橫樑上面的三角玻璃：每半折兩片，靠脊的淺、靠谷的是琥珀色；後面一排燈管，底下亮、尖端暗。白色的鋼框。朝 +Z，牆面在 z = 0。 */
function clerestory(parts: AlleyParts, bright: number, { detail, lampsLit }: BuildingOptions): void {
  const lines = [SHOP.west, ...FOLD_LINES.filter((x) => Math.abs(x) < SHOP.east), SHOP.east];
  const power = lampsLit ? bright : 0.4;
  for (const [index, x0] of lines.slice(0, -1).entries()) {
    const x1 = lines[index + 1] ?? x0;
    const middle = (x0 + x1) / 2;
    for (const [a, b] of [[x0, middle], [middle, x1]] as const) {
      const corners: Point[] = [[a, SHOP.beam, -0.16], [b, SHOP.beam, -0.16], [b, under(b), -0.16], [a, under(a), -0.16]];
      // 折谷那一角壓在橫樑上：只剩三個角。
      const pane = facet(corners.filter(([, y], corner) => corner < 2 || y > SHOP.beam + 0.01), [0, 0, 1], 0);
      const tone = under((a + b) / 2) > under(middle) ? [1.12, 0.78, 0.4] : [1.02, 0.48, 0.12];
      parts.inside.push(tinge(glowing(pane, tone.map((value) => value * power) as [number, number, number]), (_x, y) => 1 - 0.17 * (y - SHOP.beam)));
    }
    parts.trim.push(only(bar([x0, under(x0) - 0.1, -0.02], [x1, under(x1) - 0.1, -0.02], 0.3, WHITE), 'left', 'right', 'up', 'down'));
    const mullion = block(middle - 0.06, middle + 0.06, SHOP.beam, under(middle), -0.16, 0, WHITE);
    parts.trim.push(detail === 'low' ? only(mullion, 'front') : only(mullion, 'front', 'left', 'right'));
  }
  for (const x of lines.filter((line) => under(line) > SHOP.beam + 1)) {
    parts.trim.push(slab(x - 0.11, x + 0.11, SHOP.beam, under(x), -0.16, 0.08, WHITE));
  }
  parts.trim.push(slab(SHOP.west, SHOP.east, SHOP.head, SHOP.beam, -0.3, 0.2, WHITE), slab(SHOP.west, SHOP.east, SHOP.head, SHOP.head + 0.12, 0.2, 0.27, RED), slab(SHOP.west, SHOP.east, SHOP.beam - 0.12, SHOP.beam, 0.2, 0.27, WHITE));
}

/** 一側的屋簷（朝 +Z，簷口在 z = 0、牆在後面 5 ft）：斜柱、紅色的簷口、簷溝、溝底下一根綠色的霓虹，兩根沿著斜柱下來的落水管。north：北邊在哪一個方向。 */
function eave(parts: AlleyParts, north: 1 | -1, options: BuildingOptions): void {
  const low = options.detail === 'low';
  const [from, to] = [north * -ROOF.south, north * -ROOF.north].sort((a, b) => a - b) as [number, number];
  parts.trim.push(only(block(from, to, 11.98, 12.52, -0.12, 0.42, WHITE), 'front', 'down', 'left', 'right'), slab(from, to, 11.4, 11.98, -0.12, 0.08, RED));
  parts.enamel.push(facet([[from, 12.44, 0], [to, 12.44, 0], [to, 12.44, 0.42], [from, 12.44, 0.42]], [0, 1, 0], WET));
  parts.inside.push(neonTube([[from + 0.3, 12.12, 0.55], [to - 0.3, 12.12, 0.55]], 0.07, 'green', options));
  const foot = SHOP.east - ROOF.half;
  for (const [index, pier] of PIERS.entries()) {
    const x = north * pier;
    parts.trim.push(profile([[foot + 0.95, 0.06], [foot + 1.5, 0.06], [-0.4, under(ROOF.half - 0.4)], [-1.85, under(ROOF.half - 1.85)]], x - 0.19, x + 0.19, WHITE));
    parts.metal.push(only(block(x - 0.42, x + 0.42, 0, 0.07, foot + 0.7, foot + 1.75, 0x7d8180), 'front', 'left', 'right', 'up', 'back'));
    if (index % 2 === 1) {
      const spout: Point[] = [[x + 0.36, 12, 0.18], [x + 0.36, 11.55, 0.18], [x + 0.36, 10.9, -0.42], [x + 0.36, 0.95, -3.14], [x + 0.36, 0.32, -2.6]];
      parts.metal.push(pipe(low ? spout : bent(spout, 0.35, 3), 0.14, 0xbdb7a8, low ? 4 : 8));
      for (const t of low ? [] : [0.25, 0.75]) {
        const [y, z] = [10.9 + (0.95 - 10.9) * t, -0.42 + (-3.14 + 0.42) * t];
        parts.metal.push(block(x + 0.18, x + 0.52, y - 0.05, y + 0.05, z - 0.17, z + 0.17, 0x8f8b80));
      }
    }
  }
}

/** 直的浪板（alleyKit.ts 的 RIDGED）：一道波寬 0.55 ft。 */
function ridged(geometry: BufferGeometry): BufferGeometry {
  const [positions, uv] = [geometry.getAttribute('position'), geometry.getAttribute('uv')];
  for (let index = 0; index < uv.count; index += 1) {
    uv.setXY(index, (positions.getX(index) + positions.getZ(index)) / 0.55, RIDGED);
  }
  return geometry;
}

/** 廚房的排油煙機：座、風管、往上吹的圓罩。 */
function exhaustFan(parts: AlleyParts, x: number, y: number, z: number, low: boolean): void {
  const sides = low ? 6 : 16;
  parts.metal.push(
    only(block(x - 1.25, x + 1.25, y, y + 0.9, z - 1.25, z + 1.25, 0x9ea29f), 'front', 'back', 'left', 'right', 'up'),
    tube(0.8, 0.95, 0.6, x, y + 0.9, z, 0x84888a, sides),
    turned([[1.05, 1.45], [1.45, 1.6], [1.5, 2.1], [1.2, 2.55], [0.86, 2.6]], x, y, z, 0xb2b5b1, sides),
    disc(0.86, x, y + 2.5, z, 0x2a2623, sides),
  );
}

/** 廚房上面的設備平台：防水層、一圈浪板圍起來，裡面是兩台排油煙機、冷氣與幾根管子。 */
function rooftop(parts: AlleyParts, { detail }: BuildingOptions): void {
  const low = detail === 'low';
  const [x0, x1, z0, z1, deck, top] = [-15.1, -0.2, -51, -30, ROOF.ridge + 0.25, 21.2];
  const screen = 0xa9b9a4;
  parts.rust.push(
    ...([[x0, x1, z0, z0 + 0.25], [x0, x1, z1 - 0.25, z1], [x0, x0 + 0.25, z0 + 0.25, z1 - 0.25], [x1 - 0.25, x1, z0 + 0.25, z1 - 0.25]] as const).map(([a, b, c, d]) =>
      ridged(only(block(a, b, ROOF.valley, top, c, d, screen), 'front', 'back', 'left', 'right')),
    ),
  );
  parts.trim.push(
    ...([[x0, x1, z0, z0 + 0.3], [x0, x1, z1 - 0.3, z1], [x0, x0 + 0.3, z0, z1], [x1 - 0.3, x1, z0, z1]] as const).map(([a, b, c, d]) => only(block(a - 0.05, b + 0.05, top, top + 0.14, c - 0.05, d + 0.05, shade(screen, 1.1)), 'front', 'back', 'left', 'right', 'up')),
  );
  parts.gravel.push(facet([[x0, deck, z0], [x1, deck, z0], [x1, deck, z1], [x0, deck, z1]], [0, 1, 0], MEMBRANE));
  exhaustFan(parts, -11.6, deck, -36, low);
  exhaustFan(parts, -11.2, deck, -42.2, low);
  airConditioner(parts, -5.2, deck, -45.2, 6, detail);
  roofVent(parts, -4.2, deck, -34, 0.3, detail);
  roofVent(parts, -6.4, deck, -33.2, 0.22, detail);
  parts.rust.push(pipe(bent([[-2.4, deck + 2, -45], [-1.4, deck + 2, -45], [-1.4, deck + 0.25, -45], [-1.4, deck + 0.25, -31.5]], 0.3, low ? 1 : 3), 0.09, 0xa3a8a6, low ? 4 : 7));
  // 廁所的通氣管從折板上穿出來。
  for (const [x, z] of [[-20.4, -9], [-17.6, -7.5]] as const) {
    parts.metal.push(tube(0.17, 0.17, 1.9, x, roofAt(x) - 0.3, z, 0x8f9391, low ? 5 : 8), disc(0.17, x, roofAt(x) + 1.55, z, 0x1d1f1f, low ? 5 : 8));
  }
}

export function foldedRoof(parts: AlleyParts, options: BuildingOptions): void {
  const low = options.detail === 'low';
  plates(parts, low);
  valleyGutters(parts, low);
  soffits(parts);
  place(parts, 0, 0, ROOF.south, (side) => zigzag(side, options));
  place(parts, Math.PI, 0, ROOF.north, (side) => zigzag(side, options));
  place(parts, 0, 0, SHOP.south, (side) => clerestory(side, 1, options));
  place(parts, Math.PI, 0, SHOP.north, (side) => clerestory(side, 0.62, options));
  place(parts, EAST, ROOF.half, 0, (side) => eave(side, 1, options));
  place(parts, WEST, -ROOF.half, 0, (side) => eave(side, -1, options));
  rooftop(parts, options);
  // 門廊的斜柱：托著折谷，門口那一道不放。
  for (const x of VALLEYS.filter((line) => Math.abs(line) > 1)) {
    parts.trim.push(profile([[1, 0.06], [1.6, 0.06], [6.6, SHOP.beam], [4.4, SHOP.beam]], x - 0.2, x + 0.2, WHITE));
    parts.metal.push(only(block(x - 0.45, x + 0.45, 0, 0.07, 0.75, 1.85, 0x7d8180), 'front', 'left', 'right', 'up'));
  }
  // 折谷底下的筒燈，照著門廊。
  for (const x of VALLEYS) {
    const sides = low ? 7 : 14;
    parts.trim.push(tube(0.34, 0.34, 0.62, x, PORCH_LAMP.y, PORCH_LAMP.z, GREEN, sides));
    parts.inside.push(bulb(0.32, x, PORCH_LAMP.y + 0.05, PORCH_LAMP.z, sides, options.lampsLit));
  }
}
