// PICKLE ROCKET 的北面與西面：伸到車道邊的得來速取餐窗（綠白條紋的雨棚、PICK UP 燈箱）、排油煙的百葉與油漬，
// 西邊是員工的門、電表、垃圾間、廢油桶與汽水機的 CO2 鋼瓶。
import { Vector3 } from 'three';
import { createRng } from '../core/rng';
import { place, streaks, turned, WEST, type AlleyParts } from './alleyKit';
import { dim, glowSheet } from './cinemaKit';
import { neonTube, slab, spread } from './nightSouthKit';
import { bollard } from './orderIslandPosts';
import { block, only, polygons, shade, type Point } from './partShapes';
import { cladding, CREAM, facet, GREEN, RED, SHOP, STAINLESS, WHITE } from './pickleKit';
import { badge } from './pickleFood';
import { BAY } from './pickleKitchen';
import { lettering } from './signLetters';
import { bulb, electricalBox, gooseneck, hoseBib, louver, MEMBRANE, panel, tube, wall, type BuildingOptions, type Opening } from './storefrontKit';

const GROUT = shade(WHITE, 0.45);
/** 取餐窗凸出北牆多遠；裡面的頂、屋頂的頂。 */
const [OUT, TOP] = [SHOP.north - BAY.north, 10.3];
/** 朝北看的座標：x 往西量。 */
const [LEFT, RIGHT] = [-BAY.x1, -BAY.x0];
/** 取餐窗的洞。 */
const WINDOW: Opening = [0.4, 5.6, BAY.sill, BAY.head];

/** 雨棚：綠白相間的布，前緣一片垂邊；底面離車道 9 ft 以上。 */
function stripes(side: AlleyParts, x0: number, x1: number, low: boolean): void {
  const [backY, backZ, frontY, frontZ, hem] = [9.95, OUT, 9.1, OUT + 2.1, 8.62];
  const edges = spread(x0, x1, low ? 7 : 13);
  for (const [index, left] of edges.slice(0, -1).entries()) {
    const right = edges[index + 1] ?? left;
    const color = index % 2 === 0 ? GREEN : CREAM;
    side.matte.push(
      facet([[left, backY, backZ], [right, backY, backZ], [right, frontY, frontZ], [left, frontY, frontZ]], [0, 1, 0.5], color),
      facet([[left, backY - 0.04, backZ], [right, backY - 0.04, backZ], [right, frontY - 0.04, frontZ], [left, frontY - 0.04, frontZ]], [0, -1, -0.5], shade(color, 0.75)),
      facet([[left, frontY, frontZ], [right, frontY, frontZ], [right, hem + 0.1, frontZ], [(left + right) / 2, hem, frontZ], [left, hem + 0.1, frontZ]], [0, 0, 1], shade(color, 0.94)),
      facet([[left, frontY, frontZ - 0.02], [right, frontY, frontZ - 0.02], [right, hem + 0.1, frontZ - 0.02], [(left + right) / 2, hem, frontZ - 0.02], [left, hem + 0.1, frontZ - 0.02]], [0, 0, -1], shade(color, 0.7)),
    );
  }
  for (const [x, out] of [[x0, -1], [x1, 1]] as const) {
    const end: Point[] = [[x, backY, backZ], [x, frontY, frontZ], [x, hem + 0.1, frontZ], [x, hem + 0.3, backZ]];
    side.matte.push(facet(end, [out, 0, 0], GREEN), facet(end, [-out, 0, 0], shade(GREEN, 0.7)));
  }
}

/** 取餐窗那一間：朝 +Z，牆在 z = 0、往外凸 OUT。 */
function pickupBay(side: AlleyParts, text: string, options: BuildingOptions): void {
  const low = options.detail === 'low';
  const rng = createRng(0xba4);
  const [x0, x1, z] = [LEFT, RIGHT, OUT];
  side.trim.push(wall([x0, x1, 0, TOP], z, GROUT, [WINDOW], 0.4), only(block(x0, x1, 0, TOP, 0, z, GROUT), 'left', 'right'));
  // 下半綠磁磚、上半白色琺瑯板，三面都貼。
  side.enamel.push(cladding([x0, x1, 0.3, 3], z, [low ? 3 : 13, low ? 1 : 6], GREEN, low ? 0.04 : 0.1, rng));
  for (const [a, b] of [[x0, WINDOW[0]], [WINDOW[1], x1]] as const) {
    side.enamel.push(cladding([a, b, 3, BAY.head], z, [2, 1], WHITE, 0.05, rng));
  }
  side.enamel.push(cladding([x0, x1, BAY.head, TOP], z, [low ? 3 : 6, 1], WHITE, 0.05, rng));
  for (const [turn, x] of [[-Math.PI / 2, x0], [Math.PI / 2, x1]] as const) {
    place(side, turn, x, 0, (flank) => {
      const [a, b] = turn < 0 ? [0, z] : [-z, 0];
      flank.enamel.push(cladding([a, b, 0.3, 3], 0, [low ? 2 : 9, low ? 1 : 6], GREEN, low ? 0.04 : 0.1, rng));
      flank.enamel.push(cladding([a, b, 3, TOP], 0, [low ? 1 : 3, 2], WHITE, 0.05, rng));
      // 朝點餐車道的那一面（西邊的背對車子）漆著大大的商標。
      if (turn < 0) {
        flank.enamel.push(...badge(low).map((piece) => piece.scale(1.3, 1.3, 1).translate((a + b) / 2, 6.7, 0.05)));
      }
    });
  }
  // 不鏽鋼的檯面伸出去、拉窗（右半開著）、窗框。
  const [w0, w1, sill, head] = WINDOW;
  const middle = (w0 + w1) / 2;
  side.steel.push(slab(w0 - 0.4, w1 + 0.4, sill - 0.14, sill, z - 0.3, z + 0.95, 0xc4c8c6), slab(w0 - 0.1, w1 + 0.1, head, head + 0.14, z - 0.2, z + 0.12, 0xc4c8c6));
  side.glass.push(panel(w0, middle + 0.1, sill, head, z - 0.2, 0xffffff));
  side.trim.push(...[w0 + 0.06, middle + 0.05, w1 - 0.06].map((x) => slab(x - 0.07, x + 0.07, sill, head, z - 0.28, z - 0.1, 0xd0d3d0)));
  stripes(side, x0 + 0.4, x1 - 0.4, low);
  // 屋頂：防水層、壓頂、一個小排水口；檯面上方兩盞圓燈。
  side.gravel.push(facet([[x0, TOP, 0], [x1, TOP, 0], [x1, TOP, z], [x0, TOP, z]], [0, 1, 0], MEMBRANE));
  side.trim.push(slab(x0 - 0.08, x1 + 0.08, TOP - 0.1, TOP + 0.32, z - 0.3, z + 0.1, RED), ...[x0 - 0.08, x1 - 0.22].map((x) => slab(x, x + 0.3, TOP - 0.1, TOP + 0.32, 0, z - 0.3, RED)));
  for (const x of [1.2, 4.8]) {
    side.trim.push(tube(0.3, 0.3, 0.4, x, 8.72, z + 1.1, WHITE, low ? 6 : 12));
    side.inside.push(bulb(0.27, x, 8.76, z + 1.1, low ? 6 : 12, options.lampsLit));
  }
  // PICK UP 燈箱站在屋頂的前緣。
  const [s0, s1, y0, y1] = [-1.4, 7.4, TOP + 0.55, TOP + 2.25];
  side.trim.push(only(block(s0, s1, y0, y1, z - 0.6, z - 0.1, WHITE), 'left', 'right', 'up', 'down', 'back'), ...[s0 + 1, s1 - 1.2].map((x) => slab(x, x + 0.2, TOP, y0, z - 0.45, z - 0.25, 0x8b908e)));
  side.inside.push(glowSheet(s0, s1, y0, y1, z - 0.1, low ? 3 : 8, low ? 1 : 3, (u, v) => dim([1.15, 0.92, 0.55], (options.lampsLit ? 1 : 0.4) * (0.7 + 0.35 * Math.sin(v * Math.PI) + 0.1 * Math.cos(u * 6 * Math.PI)))));
  side.letters.push(lettering(text, { x: (s0 + s1) / 2, y: y0 + 0.36, z: z - 0.06, height: 1, depth: 0.1, color: RED }, options.detail));
  side.inside.push(neonTube([[s0 + 0.1, y0 + 0.1, z - 0.02], [s1 - 0.1, y0 + 0.1, z - 0.02], [s1 - 0.1, y1 - 0.1, z - 0.02], [s0 + 0.1, y1 - 0.1, z - 0.02]], 0.05, 'red', options, true));
  // 牆角的防撞柱。
  for (const x of [x0 - 0.75, x1 + 0.75]) {
    bollard(side, x, z + 0.35, low);
  }
}

/** 北牆：朝 +Z，x 往西量。 */
function northWall(side: AlleyParts, text: string, options: BuildingOptions): void {
  const low = options.detail === 'low';
  const rng = createRng(0x4047);
  side.trim.push(wall([-18, 18, 0, SHOP.head], 0, GROUT));
  for (const [x0, x1] of [[-18, LEFT], [RIGHT, 18]] as const) {
    side.enamel.push(cladding([x0, x1, 0.34, 2.56], 0, [low ? 3 : Math.round((x1 - x0) / 0.92), low ? 1 : 5], GREEN, low ? 0.04 : 0.1, rng));
    side.stone.push(slab(x0, x1, 0, 0.34, 0, 0.08, 0x57544e));
    side.steel.push(slab(x0, x1, 2.56, 2.72, 0, 0.17, STAINLESS));
    side.enamel.push(cladding([x0, x1, 2.76, SHOP.head], 0, [low ? 2 : Math.round((x1 - x0) / 3), low ? 1 : 3], WHITE, 0.05, rng));
  }
  louver(side, -9.4, 7.4, 0.06, 3, 1.6, 0xa9ada8, options.detail);
  louver(side, 13.6, 7.6, 0.06, 2.4, 1.5, 0xa9ada8, options.detail);
  const streak = streaks(options.detail);
  // 排油煙的百葉底下黑黑的油漬。
  side.stains.push(streak(-9.4, 2.6, 7.4, 9, 4.2, 0.1, 0x6e1), streak(-9.4, 1.6, 7.4, 6, 2.6, 0.1, 0x6e2), streak(13.6, 2, 7.6, 7, 3.6, 0.1, 0x6e3), streak(-10.5, 14, 0.95, low ? 5 : 12, 0.8, 0.1, 0x6e4));
  electricalBox(side, -14.6, 3.6, 0.06, 10.4);
  hoseBib(side, -5.6, 0.06);
  pickupBay(side, text, options);
}

/** 西牆：朝 +Z，x 從北（−56）往南（0）。 */
function serviceWall(side: AlleyParts, options: BuildingOptions): void {
  const { detail, lampsLit } = options;
  const low = detail === 'low';
  side.stucco.push(wall([SHOP.north, SHOP.south, 2.5, 14.96], 0, WHITE), wall([SHOP.north, SHOP.south, 0, 2.6], 0.02, shade(GREEN, 0.8)));
  // 員工的門與門上的燈，在兩根斜柱中間；旁邊是電表、CO2 鋼瓶與它的鐵鍊。
  side.trim.push(slab(-34.5, -30.7, 0, 7.4, 0.02, 0.14, 0x59605c), slab(-34.2, -31, 0.05, 7.1, 0.14, 0.2, 0x7d2a1e), slab(-34, -33.7, 3.2, 3.6, 0.2, 0.36, 0xb9b7af));
  gooseneck(side, -32.6, 8.3, 0.1, lampsLit, detail);
  electricalBox(side, -24.6, 3.4, 0.02, 12.5);
  electricalBox(side, -22.9, 3.9, 0.02, 12.5);
  hoseBib(side, -29.4, 0.02);
  for (const [x, color] of [[-20.2, 0x8b9a94], [-19.2, 0xb8452f], [-18.2, 0x8b9a94]] as const) {
    side.metal.push(turned(low ? [[0.38, 0.1], [0.38, 3.9], [0, 4.6]] : [[0.38, 0.1], [0.38, 3.9], [0.26, 4.25], [0.1, 4.4], [0.1, 4.7], [0, 4.75]], x, 0, 0.62, color, low ? 6 : 12));
  }
  side.metal.push(slab(-21, -17.4, 0, 0.1, 0.05, 1.2, 0x7d8280), ...[1.4, 3.3].map((y) => slab(-21, -17.4, y, y + 0.08, 1, 1.08, 0x9aa09d)), ...[-21, -17.5].map((x) => slab(x, x + 0.1, 0, 4.2, 0.05, 1.1, 0x9aa09d)));
  louver(side, -10, 8.4, 0.02, 2.4, 1.4, 0xb8b9b0, detail);
  // 廢油桶：方的鐵箱、斜的蓋子、流下來的油。
  side.metal.push(slab(-38.6, -35.4, 0.2, 3.4, 0.5, 3, 0x3c4a40), slab(-38.7, -35.3, 3.4, 3.55, 0.4, 3.1, 0x2b332d), slab(-37.4, -36.6, 3.55, 3.75, 1.2, 2, 0x51594f));
  side.stains.push(streaks(detail)(-37, 1.6, 3.4, 6, 2.6, 3, 0x711), streaks(detail)(-28, 40, 12, low ? 6 : 16, 4, 0.02, 0x712));
  trashEnclosure(side, low);
}

/** 垃圾間：水泥空心磚的矮牆、兩扇鐵門，裡面一個子母車。 */
function trashEnclosure(side: AlleyParts, low: boolean): void {
  const [x0, x1, out, high, block8] = [-54.4, -42, 10.9, 6.2, 0x9c9789];
  for (const [a, b, c, d] of [[x0, x0 + 0.65, 0, out], [x1 - 0.65, x1, 0, out], [x0, x0 + 2, out - 0.65, out], [x1 - 2, x1, out - 0.65, out]] as const) {
    side.brick.push(only(block(a, b, 0, high, c, d, block8), 'front', 'back', 'left', 'right'));
    side.stone.push(only(block(a - 0.05, b + 0.05, high, high + 0.2, c, d + 0.05, shade(block8, 1.15)), 'front', 'back', 'left', 'right', 'up'));
  }
  // 浪板鐵門關著。
  const leaves = spread(x0 + 2.05, x1 - 2.05, 2);
  for (const [index, from] of leaves.slice(0, -1).entries()) {
    const to = leaves[index + 1] ?? from;
    side.metal.push(only(block(from + 0.05, to - 0.05, 0.4, high - 0.4, out - 0.4, out - 0.3, 0x5a6b5c), 'front', 'back', 'left', 'right', 'up'), slab(from + 0.05, to - 0.05, 3, 3.2, out - 0.3, out - 0.2, 0x4b5a4d));
  }
  const [body, lid] = [0x35563f, 0x23282a];
  side.metal.push(only(block(-51.4, -45, 0.5, 4.2, 2.4, 6.6, body), 'front', 'back', 'left', 'right'), polygons([[new Vector3(-51.5, 4.2, 6.7), new Vector3(-44.9, 4.2, 6.7), new Vector3(-44.9, 5, 2.3), new Vector3(-51.5, 5, 2.3)]], lid));
  if (!low) {
    side.metal.push(...spread(-51, -45.4, 4).map((x) => slab(x - 0.1, x + 0.1, 0.6, 4.1, 6.6, 6.75, shade(body, 0.85))));
  }
}

export function backSides(parts: AlleyParts, pickUp: string, options: BuildingOptions): void {
  place(parts, Math.PI, 0, SHOP.north, (side) => northWall(side, pickUp, options));
  place(parts, WEST, SHOP.west, 0, (side) => serviceWall(side, options));
}
