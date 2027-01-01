// 5-5 河東岸的六間旅館（onsenEast.ts）共用的：臨河的一樓、凸出牆面的出窗、橋頭的門口、伸到水上的木棧台、木頭的店招、煙囪與冒氣的管子。
// 窗、外廊與屋頂在 ryokanKit.ts、ryokanRoof.ts。單位是英尺；每一面都朝 +Z 做，牆面在 z = 0。
import { Vector3 } from 'three';
import { bent, EAST, streaks, WEST } from './alleyKit';
import { timber } from './backyardHouses';
import { brush } from './brushLetters';
import { fillBox, flat, type SignPainter } from './japanSigns';
import { quad, spread } from './nightSouthKit';
import { block, only, polygons, rod, shade, type Point } from './partShapes';
import type { Spot } from './plazaStores';
import { gallery, globe, lampBehind, lamplit, ledge, lime, shoji, SOOT, storey, UNLIT, type Glow, type Storey } from './ryokanKit';
import { bladeSign, facing, lathe, lattice, planks, whole, type ShowaHouse, type ShowaShop } from './showaKit';
import { hung } from './showaSignKit';
import { icicles, roofSnow } from './snowKit';
import type { Opening } from './storefrontKit';
import { pipe } from './tubes';

/** 石腳下到河底；牆頂的石條與雪在前面，看得到的是 0 以上。 */
const RIVER_BED = -8.53;

/** 臨河的一樓，一間一種：亮著的格子窗、直的木板、石灰牆、開在高處的浴室窗；open 是門口，另外做。 */
export type Ground = 'lattice' | 'boards' | 'plaster' | 'bath' | 'open';

/** 一樓：石腳、土台、柱子、長押與撐著樓上的大樑（頂面在 top）；lamps 是外廊底下掛著圓燈的地方，燈照亮的牆直接算進顏色。 */
export function groundRow(shop: ShowaShop, posts: readonly number[], kinds: readonly Ground[], top: number, lamps: readonly number[] = []): void {
  const bulbs = lamps.map((x): Point => [x, 8.9, 1.6]);
  for (const bulb of bulbs) {
    globe(shop, bulb, top, 0.28);
  }
  lamplit(shop, bulbs, lamps.length > 0 ? ['stucco', 'wood'] : [], (wall) => {
    groundWall(wall, posts, kinds, top);
  });
}

function groundWall(shop: ShowaShop, posts: readonly number[], kinds: readonly Ground[], top: number): void {
  const { parts, low, rng } = shop;
  const [left, right] = [posts[0] ?? 0, posts.at(-1) ?? 0];
  const up = low ? [] : (['up'] as const);
  parts.stone.push(polygons([quad(left, right, RIVER_BED, 0.9, 0.08)], 0x6c6a64));
  // 板子的縫後面墊一片暗的，才不會看到房子另一邊的天空。
  parts.stucco.push(polygons([quad(left, right, 0.9, top, -0.6)], 0x17100b));
  parts.wood.push(
    timber([left, right], [0.9, 1.4], [-0.3, 0.14], SOOT, rng, 'front', 'up'), timber([left, right], [7.6, 7.95], [-0.34, 0.06], SOOT, rng, 'front', 'down', ...up),
    timber([left, right], [9.7, top], [-0.34, 0.1], SOOT, rng, 'front', 'down'),
    ...posts.map((x) => timber([x - 0.21, x + 0.21], [1.4, 9.7], [-0.34, 0.09], SOOT, rng, 'front', ...(low ? [] : (['left', 'right'] as const)))),
  );
  for (const [bay, kind] of kinds.entries()) {
    const [x0, x1] = [(posts[bay] ?? 0) + 0.21, (posts[bay + 1] ?? 0) - 0.21];
    lime(shop, [x0, x1, 7.95, 9.7], -0.06);
    if (kind === 'open') {
      continue;
    }
    // 腰板：一片一片直的板子；浴室窗的上半截是石灰。
    const sill = { lattice: 2.9, boards: 7.6, plaster: 3.4, bath: 5.1 }[kind];
    const cuts = spread(x0, x1, low ? 2 : 8);
    parts.wood.push(planks(cuts.slice(1).map((b, index) => quad((cuts[index] ?? x0) + 0.01, b - 0.01, 1.4, sill, -0.08)), shade(SOOT, 1.3), Math.PI / 2, rng, 0.3));
    if (kind === 'plaster') {
      lime(shop, [x0, x1, sill, 7.6], -0.06);
    } else if (kind !== 'boards') {
      parts.wood.push(timber([x0, x1], [sill - 0.02, sill + 0.2], [-0.34, 0.12], SOOT, rng, 'front', 'up'));
      const bright = 0.5 + 0.55 * rng();
      const glow = lampBehind(x0 + (x1 - x0) * rng(), 6.4, bright, 4.6);
      shoji(shop, [x0, x1, sill + 0.2, 7.6], kind === 'bath' ? -0.08 : -0.28, glow, { grid: kind === 'bath' ? [2, 2] : [2, 4], kick: 0.14 });
      if (kind === 'lattice' && low) {
        parts.wood.push(planks(spread(x0, x1, 7).slice(1, -1).map((x) => quad(x - 0.2, x + 0.2, sill + 0.2, 7.6, 0.02)), SOOT, Math.PI / 2, rng));
      } else if (kind === 'lattice') {
        lattice(shop, [x0, x1, sill + 0.2, 7.6], 0.02, SOOT, 0.36);
      }
    }
  }
}

/** 凸出牆面的出窗：三面糊紙的格子窗，底下兩根腕木，上面一片蓋著雪的小屋頂。 */
export function bayWindow(shop: ShowaShop, [x0, x1, y0, y1]: Opening, out: number, bright: number, seed = 0.5): void {
  const { parts, low, rng } = shop;
  const glow: Glow = bright === 0 ? UNLIT : lampBehind(x0 + (x1 - x0) * seed, y1 - 1, bright, 4.2);
  const [foot, head] = [y0 + 0.36, y1 - 0.34];
  shoji(shop, [x0 + 0.2, x1 - 0.2, foot, head], out - 0.05, glow, { leaves: x1 - x0 > 7 ? 4 : 2, grid: [2, 5], kick: 0.12 });
  for (const side of [-1, 1] as const) {
    const x = side > 0 ? x1 : x0;
    facing(shop, side > 0 ? EAST : WEST, x, 0, (cheek) => {
      shoji(cheek, side > 0 ? [0.2 - out, 0, foot, head] : [0, out - 0.2, foot, head], -0.05, () => 0.8 * glow(x, y1 - 1.8), { leaves: 1, grid: [2, 5], kick: 0.12 });
    });
  }
  const more = low ? [] : (['left', 'right', 'up'] as const);
  parts.wood.push(
    whole(timber([x0 - 0.12, x1 + 0.12], [y0, foot], [0, out + 0.14], SOOT, rng, 'front', 'down', ...more)),
    whole(timber([x0 - 0.06, x1 + 0.06], [head, y1], [0, out + 0.08], SOOT, rng, 'front', ...more)),
    ...[x0, x1 - 0.2].map((x) => timber([x, x + 0.2], [foot, head], [out - 0.22, out + 0.02], SOOT, rng, 'front', 'left', 'right')),
    ...spread(x0 + 0.5, x1 - 0.5, 2).map((x) => whole(timber([x - 0.16, x + 0.16], [y0 - 0.4, y0], [0, out - 0.1], SOOT, rng, 'front', 'down', ...more))),
  );
  parts.gravel.push(ledge(shop, [x0, foot - 0.02, out + 0.05], [x1, foot - 0.02, out + 0.05], 0.24, 0.16));
  pentRoof(shop, [x0 - 0.5, x1 + 0.5], [y1 + 0.95, y1 + 0.22], out + 0.75);
}

/** 一片斜的小屋頂（庇）：板子、簷口的木頭、幾根椽子、厚厚的雪與冰柱。[牆邊, 簷口] 是屋面的高度。 */
export function pentRoof(shop: ShowaShop, [x0, x1]: Spot, [high, eave]: Spot, out: number, thick = 0.8): void {
  const { parts, low, rng } = shop;
  const at = (z: number): number => high + (eave - high) * (z / out);
  parts.wood.push(
    planks([[new Vector3(x0, at(0) - 0.1, 0), new Vector3(x1, at(0) - 0.1, 0), new Vector3(x1, at(out) - 0.1, out), new Vector3(x0, at(out) - 0.1, out)]], 0x54402f, 0, rng),
    timber([x0, x1], [eave - 0.24, eave + 0.02], [out - 0.08, out], SOOT, rng, 'front', ...(low ? [] : (['down', 'left', 'right'] as const))),
    ...(low ? [] : spread(x0 + 0.2, x1 - 0.2, Math.max(2, Math.round((x1 - x0) / 1.3))).map((x) =>
      timber([x - 0.07, x + 0.07], [eave - 0.3, eave - 0.1], [0.05, out - 0.08], shade(SOOT, 1.1), rng, 'down', 'left', 'right'))),
  );
  parts.gravel.push(roofSnow(shop, { along: 'x', span: [x0, x1], line: [[0, high], [out, eave]], thick, wall: 'first' }));
  parts.enamel.push(...(low ? [] : icicles(shop, [x0 + 0.2, eave - 0.2, out], [x1 - 0.2, eave - 0.2, out], [0.12, 0.7], 0.5)));
}

/** 木頭的店招：深褐色的板、米白的毛筆字；比較高的就直著寫。自己帶著上面那盞燈的光。 */
export function woodBoard(shop: ShowaShop, text: string, [x0, x1, y0, y1]: Opening, z: number): void {
  const [wide, tall] = [x1 - x0, y1 - y0];
  const paint: SignPainter = (pen, width, height) => {
    const light = pen.createLinearGradient(0, 0, 0, height);
    light.addColorStop(0, '#6b4527');
    light.addColorStop(1, '#3d2615');
    pen.fillStyle = light;
    pen.fillRect(0, 0, width, height);
    for (let line = 0; line < width; line += 3) {
      const grained = `rgba(20,8,0,${String(0.05 + 0.09 * Math.abs(Math.sin(line * 0.8)))})`;
      if (tall > wide) {
        fillBox(pen, grained, line, 0, 1.2, height);
      } else {
        fillBox(pen, grained, 0, line, width, 1.2);
      }
    }
    brush(pen, text, [width * 0.1, height * 0.07, width * 0.8, height * 0.86], '#efdfb6', 11, tall > wide);
  };
  shop.faces.push({ size: [wide - 0.2, tall - 0.2], shape: flat([wide - 0.2, tall - 0.2], [(x0 + x1) / 2, (y0 + y1) / 2, z + 0.02]), paint, glow: 0.9, px: 64 });
  shop.parts.wood.push(whole(timber([x0, x1], [y0, y1], [z - 0.22, z - 0.02], 0x4a2f1c, shop.rng, 'front', 'left', 'right', 'up', 'down')));
  shop.parts.gravel.push(ledge(shop, [x0, y1, z - 0.1], [x1, y1, z - 0.1], 0.26, 0.2));
}

/** 伸到河上面的燈箱：糊紙的木箱，黑色的毛筆字，上面一片蓋著雪的板子；沿著河就看得到。z 從 near 到 far。 */
export function lightBox(shop: ShowaShop, text: string, x: number, [y0, y1]: Spot, [near, far]: Spot): void {
  const { parts, rng } = shop;
  const paper: SignPainter = (pen, width, height) => {
    const light = pen.createRadialGradient(width / 2, height / 2, 0, width / 2, height / 2, height * 0.62);
    light.addColorStop(0, '#fff0cc');
    light.addColorStop(1, '#d59a55');
    pen.fillStyle = light;
    pen.fillRect(0, 0, width, height);
    // 木框，與紙後面的一道橫木。
    fillBox(pen, '#2b1c12', 0, 0, width, height * 0.035);
    fillBox(pen, '#2b1c12', 0, height * 0.965, width, height * 0.035);
    fillBox(pen, '#2b1c12', 0, 0, width * 0.07, height);
    fillBox(pen, '#2b1c12', width * 0.93, 0, width * 0.07, height);
    fillBox(pen, 'rgba(70,40,15,0.35)', 0, height * 0.5, width, height * 0.012);
    brush(pen, text, [width * 0.17, height * 0.1, width * 0.66, height * 0.8], '#15100c', 12, true);
  };
  bladeSign(shop, x, [y0, y1], [near, far], paper, 0x33241a, { thick: 1.1, glow: 1.15, px: 48 });
  parts.wood.push(whole(timber([x - 0.95, x + 0.95], [y1, y1 + 0.16], [near - 0.3, far + 0.35], SOOT, rng, 'front', 'back', 'left', 'right', 'down')));
  parts.gravel.push(ledge(shop, [x, y1 + 0.16, far + 0.15], [x, y1 + 0.16, near - 0.1], 1.7, 0.75));
}

/** 橋頭的門口：亮著的格子門、暖簾、一盞圓燈，與上面的小屋頂。[x0, x1] 是空著的那一間，ground 是布的顏色。 */
export function doorway(shop: ShowaShop, [x0, x1]: Spot, text: string, ground: string): void {
  const { parts, faces, low, rng } = shop;
  const middle = (x0 + x1) / 2;
  shoji(shop, [x0 + 0.21, x1 - 0.21, 0.5, 7.6], -0.12, lampBehind(middle, 5.6, 1.12, 5), { leaves: x1 - x0 > 7 ? 4 : 2, grid: [2, 5], kick: 1.9 });
  parts.stone.push(whole(only(block(x0, x1, 0, 0.5, 0, 0.5, 0x77756e), 'front', 'up')));
  const size = [x1 - x0 - 0.8, 2.1] as const;
  const paint: SignPainter = (pen, width, height) => {
    fillBox(pen, ground, 0, 0, width, height);
    for (let line = 0; line < width; line += 3) {
      fillBox(pen, 'rgba(0,0,0,0.07)', line, 0, 1.4, height);
    }
    brush(pen, text, [width * 0.2, height * 0.22, width * 0.6, height * 0.6], '#efe6d0', 11);
    for (const at of [0.25, 0.5, 0.75]) {
      pen.clearRect(width * at - width * 0.005, height * 0.24, width * 0.01, height);
    }
  };
  faces.push({ size, shape: hung(size, [middle, 6.55, 0.42], 4, 0.16, low), paint, cloth: true, glow: 0.5, px: 40 });
  parts.wood.push(rod([x0 + 0.2, 7.56, 0.4], [x1 - 0.2, 7.56, 0.4], 0.06, 0.06, 0x8a6a3c, low ? 4 : 6));
  globe(shop, [x1 + 0.1, 6.7, 0.95], 7.4, 0.55);
  parts.wood.push(whole(timber([x1 + 0.04, x1 + 0.16], [7.36, 7.5], [0, 1.1], SOOT, rng, 'front', 'left', 'right', 'down')));
  pentRoof(shop, [x0 - 0.7, x1 + 0.9], [9.6, 8.5], 2.5, 0.5);
}

/** 伸到河上面的木棧台：後面一扇亮著的門，柱子立在河裡，三面細欄杆，角落的柱子頂上一盞燈。door 是空著的那一間。 */
export function landing(shop: ShowaShop, door: Spot, [x0, x1]: Spot, out: number): void {
  const { parts, low, rng } = shop;
  const [deck, rail] = [1, 3.7];
  const back = low ? [] : (['back'] as const);
  shoji(shop, [door[0] + 0.21, door[1] - 0.21, deck, 7.6], -0.12, lampBehind((door[0] + door[1]) / 2, 5.6, 0.95, 5), { grid: [2, 5], kick: 1.7 });
  const cuts = spread(x0, x1, low ? 4 : Math.round((x1 - x0) / 0.62));
  parts.wood.push(
    planks(cuts.slice(1).map((b, index) => {
      const a = cuts[index] ?? b;
      return [new Vector3(a + 0.02, deck, out), new Vector3(b - 0.02, deck, out), new Vector3(b - 0.02, deck, 0), new Vector3(a + 0.02, deck, 0)];
    }), shade(SOOT, 1.5), Math.PI / 2, rng),
    whole(timber([x0, x1], [deck - 0.5, deck - 0.02], [out - 0.24, out], SOOT, rng, 'front', 'left', 'right', 'down')),
    ...spread(x0 + 0.3, x1 - 0.3, 2).map((x) =>
      whole(timber([x - 0.24, x + 0.24], [RIVER_BED, rail + 0.2], [out - 0.36, out - 0.02], SOOT, rng, 'front', 'left', 'right', ...back))),
    ...[rail - 0.16, 2.4].map((y) => whole(timber([x0, x1], [y, y + 0.16], [out - 0.26, out - 0.1], SOOT, rng, 'front', 'up', 'down', ...back))),
  );
  for (const x of [x0 + 0.08, x1 - 0.08]) {
    parts.wood.push(...[rail - 0.16, 2.4, deck - 0.3].map((y) => whole(timber([x - 0.08, x + 0.08], [y, y + 0.16], [0, out - 0.2], SOOT, rng, 'left', 'right', 'up'))));
  }
  const thin = spread(x0, x1, Math.round((x1 - x0) / (low ? 1.6 : 0.6))).slice(1, -1);
  parts.wood.push(planks(thin.map((x) => quad(x - 0.05, x + 0.05, deck, rail - 0.1, out - 0.16)), SOOT, Math.PI / 2, rng));
  // 掃過的木板，雪留在欄杆上與角落。
  parts.gravel.push(
    ledge(shop, [x0 + 0.1, rail, out - 0.18], [x1 - 0.1, rail, out - 0.18], 0.36, 0.4), ledge(shop, [x0 + 0.4, deck, out - 0.6], [x1 - 1.4, deck, out - 0.5], 0.6, 0.3),
    ledge(shop, [x0 + 0.08, rail, 0.1], [x0 + 0.08, rail, out - 0.4], 0.3, 0.3),
  );
  const [lx, lz] = [x1 - 0.3, out - 0.2];
  parts.wood.push(whole(timber([lx - 0.13, lx + 0.13], [rail, 7], [lz - 0.13, lz + 0.13], SOOT, rng, 'front', 'left', 'right', ...back)));
  globe(shop, [lx, 7.34, lz], 7.84, 0.4);
}

/** 牆上冒出來的排氣管：浴室的水氣從這裡出去，四周的牆是濕的。 */
export function vent(shop: ShowaShop, [x, y]: Spot, tall: number): void {
  const { parts, low, options } = shop;
  const steel = 0x8d8f8c;
  parts.enamel.push(pipe([[x, y - 0.24, 0.62], [x, y + tall, 0.62]], 0.24, steel, low ? 5 : 10, 'capped'));
  if (!low) {
    parts.enamel.push(rod([x, y, 0], [x, y, 0.62], 0.24, 0.24, steel, 10), lathe(low, [[0.24, 0], [0.42, 0.06], [0.42, 0.2], [0.06, 0.46]], x, y + tall + 0.14, 0.62, steel, 10));
  }
  parts.stains.push(streaks(options.detail)(x, 1.4, y - 0.3, 5, 3.4, 0.03, 5201));
}

/** 牆上的管子與電表：從 y0 往上到 y1。 */
export function pipes({ parts, low, rng }: ShowaShop, xs: readonly number[], [y0, y1]: Spot): void {
  parts.enamel.push(...xs.map((x, index) => pipe([[x, y0, 0.18], [x, y1 - 1.2 * index, 0.18]], 0.085, shade(0x6f6a60, 0.8 + 0.4 * rng()), low ? 4 : 7, 'open')));
  const x = (xs.at(-1) ?? 0) + 0.7;
  parts.enamel.push(
    only(block(x - 0.32, x + 0.32, y0 + 3.4, y0 + 4.5, 0, 0.4, 0x8c8a80), 'front', 'left', 'right', 'up', 'down'),
    only(block(x - 0.18, x + 0.18, y0 + 3.75, y0 + 4.2, 0.4, 0.43, 0x23282b), 'front'),
  );
}

/** 牆上伸出來的一盞圓燈：彎過去的鐵臂。 */
export function wallLamp(shop: ShowaShop, [x, y]: Spot): void {
  const { parts, low } = shop;
  const iron = 0x2a2119;
  globe(shop, [x, y, 1.15], y + 0.75);
  parts.enamel.push(pipe(low ? [[x, y + 0.3, 0], [x, y + 0.75, 1.15]] : bent([[x, y - 0.2, 0], [x, y + 0.75, 0.3], [x, y + 0.75, 1.15]], 0.4, 4), 0.04, iron, low ? 4 : 6, 'open'));
  if (!low) {
    parts.enamel.push(only(block(x - 0.14, x + 0.14, y - 0.5, y + 0.1, 0, 0.08, iron), 'front', 'left', 'right', 'up', 'down'));
  }
}

// ── 一間房子 ─────────────────────────────────────────────────────────────

/** 正面在世界座標的 x；二、三、四樓的地板。 */
const FRONT = 38.55;
export const [SECOND, THIRD, FOURTH] = [10.83, 20.18, 29.53] as const;

/** 一間旅館的地：世界座標的 z 從 from 到 to，深 deep；wall 是牆的頂。 */
export interface Plot {
  readonly from: number;
  readonly to: number;
  readonly deep: number;
  readonly wall: number;
}

/** 立在河岸上的一間：做的時候正面朝 +Z，x 就是世界座標的 z（往南），往東是 −z。coarse 是離停車場遠的，照省面數的做。 */
export const riverside = ({ from, to, deep, wall }: Plot, build: (house: ShowaShop) => void, coarse = false): ShowaHouse => ({
  build: (shop) => {
    facing(coarse ? { ...shop, low: true } : shop, WEST, FRONT, 0, build);
  },
  blocks: [{ x0: FRONT, x1: FRONT + deep, front: to, back: from, top: wall }], lights: [], solids: [],
});

/** 朝北（side −1）或朝南（1）的側牆：along 把「離河多遠」換成這一面牆上的 x。 */
export function flank(shop: ShowaShop, side: 1 | -1, x: number, build: (wall: ShowaShop, along: (deep: number) => number) => void): void {
  facing(shop, side > 0 ? EAST : WEST, x, 0, (wall) => {
    build(wall, (deep) => side * deep);
  });
}

/** 夾在兩間中間、朝山的那幾面牆：看不太到，一片素的石灰。 */
export function plainWalls(shop: ShowaShop, { from, to, deep, wall: top }: Plot, sides: readonly (1 | -1)[]): void {
  const color = 0x8f8572;
  for (const side of sides) {
    flank(shop, side, side > 0 ? to : from, ({ parts }, along) => {
      parts.stucco.push(polygons([quad(Math.min(0, along(deep)), Math.max(0, along(deep)), 0, top, 0)], color));
    });
  }
  facing(shop, Math.PI, 0, -deep, ({ parts }) => {
    parts.stucco.push(polygons([quad(-to, -from, 0, top, 0)], color));
  });
}

/** 樓上的一層：整排拉窗、前面的外廊、簷下的圓燈與它們照亮的木頭、灰泥、雪。under 是外廊的細柱頂到多高。 */
export function balcony(shop: ShowaShop, floor: Storey & { readonly under: number; readonly lamps: readonly number[]; readonly pitch?: number }): void {
  const { posts, deck, under, lamps, pitch = 0.6 } = floor;
  const plain = shop.options.detail === 'low';
  const bulbs = lamps.map((x): Point => [x, under - 1.2, 1.5]);
  for (const bulb of bulbs) {
    globe(shop, bulb, under);
  }
  lamplit(shop, bulbs, ['stucco', 'wood', 'gravel'], (front) => {
    storey(front, { ...floor, plain });
    gallery(front, {
      x: [(posts[0] ?? 0) - 0.1, (posts.at(-1) ?? 0) + 0.1], deck, out: 2.95, top: under, pitch, snow: 0.38, plain,
      posts: posts.filter((_, index) => index % 2 === 0 || index === posts.length - 1),
    });
  });
}
