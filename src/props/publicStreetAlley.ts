// 3-1 停車場東邊的防火巷：紅磚老樓的側牆（防火梯、砌起來的窗、褪色的雨傘廣告），與後面一長條兩層高的廠房。
// 停車的那半層從矮牆上面看出去，看到的就是廠房的這面牆：一格一格的鋼窗、鐵捲門、排氣扇，屋頂邊站著機器。
// 兩面牆都朝西、在 x = 56：朝 +Z 做好再轉過去，本地的 x 就是關卡的 z（往街上是正的）。巷子的地面比人行道低半英尺。
import type { BufferGeometry } from 'three';
import { place, streaks, turned, WEST, type AlleyParts } from './alleyKit';
import { domeLamp, windowBars } from './alleyWindows';
import { face, fluorescent, glowing, type Rgb } from './interiorKit';
import { solid, spout, type Shop, type Spot } from './nightNorthKit';
import { painted, reveals } from './northKit';
import { bar, block, only, shade } from './partShapes';
import { spread, timberDoor } from './plazaStores';
import { escape } from './publicStreetIron';
import { bounceLight, darkRooms, facade, grille, inset, ring, roof, sashWindow, steelSash, thinOut } from './publicStreetKit';
import { EAST_FRONT } from './publicStreetNear';
import { disc, electricalBox, panel, skylight, tube, type Opening } from './storefrontKit';

/** 巷子的地面。 */
export const ALLEY_Y = -0.5;
const FACE_X = EAST_FRONT.x0;
const [RED, PATCH, SILL, IRON] = [0xa86a52, 0xb98067, 0xaaa08c, 0x3b423f];

// ── 老樓的側牆 ───────────────────────────────────────────────────────────

/** 褪了色的廣告：深藍的底、米色的框，中間一把紅白的大傘，斜斜的雨。以前的雨傘工廠；字早就看不出來了。 */
function umbrella(side: AlleyParts, low: boolean, [x0, x1, y0, y1]: Opening): void {
  const coat = (faces: readonly (readonly Spot[])[], lift: number, color: number, cover: number): void => {
    side.stains.push(painted(faces, lift, color, cover));
  };
  const rect = (a: number, b: number, c: number, d: number): Spot[] => [[a, c], [b, c], [b, d], [a, d]];
  const [middle, rib, radius] = [(x0 + x1) / 2, y0 + (y1 - y0) * 0.5, (x1 - x0) * 0.36];
  coat([rect(x0, x1, y0, y1)], 0, 0x3f5a6b, 0.62);
  coat([rect(x0 + 0.5, x1 - 0.5, y1 - 0.9, y1 - 0.5), rect(x0 + 0.5, x1 - 0.5, y0 + 0.5, y0 + 0.9), rect(x0 + 0.5, x0 + 0.9, y0 + 0.9, y1 - 0.9), rect(x1 - 0.9, x1 - 0.5, y0 + 0.9, y1 - 0.9)], 0.02, 0xe6dbbf, 0.55);
  // 雨：斜斜的短線，一排一排錯開。
  const rain = Array.from({ length: low ? 12 : 30 }, (_, index): Spot[] => {
    const [x, y] = [x0 + 1.6 + ((index * 5.3) % (x1 - x0 - 3.4)), y1 - 2 - ((index * 3.7) % 7)];
    return [[x, y - 1.1], [x + 0.13, y - 1.1], [x + 0.53, y], [x + 0.4, y]];
  });
  coat(rain, 0.02, 0xe6dbbf, 0.42);
  // 傘面：六片一深一淺，下緣一片一個小弧。
  const [panels, steps] = [6, low ? 3 : 6];
  const ribs = spread(-1, 1, panels);
  for (const [index, left] of ribs.slice(0, -1).entries()) {
    const right = ribs[index + 1] ?? left;
    const over = (t: number): Spot => {
      const u = left + (right - left) * t;
      return [middle + u * radius, rib + radius * 0.86 * Math.sqrt(1 - Math.abs(u) ** 2.2)];
    };
    const hem = spread(0, 1, steps).map((t): Spot => [middle + (left + (right - left) * t) * radius, rib + 0.75 * Math.sin(Math.PI * t)]);
    const crown = spread(1, 0, steps).map(over);
    // 一片一片直的條：painted 的面要是凸的，傘的下緣是凹的。左右兩端收成一個點，三點才不會落在一條線上，右半邊換一個起點。
    const strips = hem.slice(0, -1).map((from, at): Spot[] => {
      const [next, over1, over0] = [hem[at + 1] ?? from, crown[steps - at - 1] ?? from, crown[steps - at] ?? from];
      return index < panels / 2 ? [from, next, over1, over0] : [over0, from, next, over1];
    });
    coat(strips, 0.04, index % 2 === 0 ? 0xb8442f : 0xeadfc4, index % 2 === 0 ? 0.66 : 0.6);
  }
  coat([rect(middle - 0.17, middle + 0.17, rib - radius * 0.95, rib + 0.4), rect(middle - 0.12, middle + 0.12, rib + radius * 0.86, rib + radius * 0.86 + 0.9)], 0.06, 0xe6dbbf, 0.62);
  const hook = (scale: number): Spot[] => spread(0, -Math.PI, low ? 4 : 8).map((angle): Spot => [middle + 0.17 - 0.85 + Math.cos(angle) * scale, rib - radius * 0.95 + Math.sin(angle) * scale]);
  const [outer, inner] = [hook(0.85), hook(0.5)];
  coat(outer.slice(0, -1).map((from, at): Spot[] => [from, inner[at] ?? from, inner[at + 1] ?? from, outer[at + 1] ?? from]), 0.06, 0xe6dbbf, 0.62);
}

/** 牆上伸出來的燈。隔著一條巷子看，後巷那盞（domeLamp）的低細節就夠了；low 只有燈罩、鐵臂與發亮的底。 */
function wallLamp({ parts, low, options: { lampsLit } }: Shop, [u, y]: Spot, out: number, radius: number, light: Rgb): void {
  if (!low) {
    domeLamp(parts, u, y, out, radius, light, lampsLit, 'low');
    return;
  }
  const [top, level, [r, g, b]] = [y + radius * 0.7, lampsLit ? 1 : 0.2, light];
  parts.trim.push(turned([[radius, 0], [radius * 0.25, radius * 0.7]], u, y, out, IRON, 6), only(bar([u, top, 0], [u, top, out], 0.12, IRON), 'left', 'right', 'up', 'down'));
  parts.inside.push(glowing(disc(radius * 0.95, 0, 0, 0, 0xffffff, 6).rotateX(Math.PI).translate(u, y + 0.02, out), [r * level, g * level, b * level]));
}

function townhouseSide(shop: Shop): void {
  const { parts: side, low, options: { detail } } = shop;
  const [u0, u1] = [45, 90];
  const floors = [[16.2, 22], [26.4, 32]] as const;
  const upper = floors.flatMap(([y0, y1]) => [50.6, 57.4, 64.6].map((u): Opening => [u - 1.55, u + 1.55, y0, y1]));
  const [barred, door] = [[50.4, 53.8, 4.4, 8.4], [57.6, 61, ALLEY_Y + 0.55, 7]] as const satisfies readonly Opening[];
  side.brick.push(facade(shop, [u0, u1, ALLEY_Y, 37.75], RED, [...upper, barred, door], 0.5));
  for (const [index, [a, b, c, d]] of upper.entries()) {
    const bricked = index % 3 === 2;
    side.stone.push(solid(a - 0.25, b + 0.25, c - 0.36, c, -0.4, 0.18, SILL));
    side.brick.push(ring(shop, [a, b], [d, d + 0.35], 0.75, 0.05, [shade(RED, 0.82), shade(RED, 0.92)], [11, 5]));
    if (bricked) {
      side.brick.push(panel(a, b, c, d, -inset(shop, 0.28), index === 2 ? PATCH : shade(PATCH, 0.88)));
    } else {
      sashWindow(shop, { x0: a, x1: b, y0: c, y1: d, frame: 0xcfc6ae, deep: inset(shop, 0.44), blind: [0.55, 0.2, 0, 0.35, 0.7][index] ?? 0.4, open: index === 1 ? 1.2 : 0, tone: 1.1 });
    }
  }
  darkRooms(shop, [u0 + 0.6, 60, 4, 33], -2.2);
  // 一樓：裝了鐵窗的窗、鐵門與上面的燈、門前一階水泥。
  sashWindow(shop, { x0: barred[0], x1: barred[1], y0: barred[2], y1: barred[3], frame: 0x8d8872, deep: inset(shop, 0.4), blind: 0.75 });
  if (low) {
    // 牆沒有開洞：門上的玻璃後面要是暗的，不是磚。
    side.inside.push(face(door[0], door[1], door[2], door[3], 0.03, 0x2b2622));
  } else {
    windowBars(side, barred[0], barred[1], barred[2], barred[3], detail);
  }
  side.stone.push(solid(barred[0] - 0.25, barred[1] + 0.25, 4.06, 4.4, -0.4, 0.16, SILL), solid(barred[0] - 0.3, barred[1] + 0.3, 8.4, 9, 0, 0.06, SILL), solid(door[0] - 0.3, door[1] + 0.3, 7, 7.6, 0, 0.06, SILL), block(door[0] - 0.5, door[1] + 0.5, ALLEY_Y, door[2], -0.5, 2.6, 0xa7a192));
  timberDoor(side, door[0], door[1], 7, -inset(shop, 0.45), 0x55685c, door[1] - 0.5, detail);
  wallLamp(shop, [59.3, 9.2], 1.5, 0.62, [2.2, 1.6, 0.9]);
  // 廣告、通氣的百葉、鑄鐵的排水立管、電表。
  umbrella(side, low, [68.4, 89.2, 14.2, 35]);
  grille(shop, 66, 10.2, 0, 1.8, 1.4, 0x86837a);
  side.metal.push(tube(0.2, 0.2, 37.6, 46.1, ALLEY_Y, 0.3, 0x4d4a47, low ? 5 : 8), ...(low ? [] : [5.5, 14.5, 23.5, 32.5].map((y) => tube(0.27, 0.27, 0.3, 46.1, y, 0.3, 0x5a5754, 8))));
  if (!low) {
    electricalBox(side, 70.4, 2.6, 0, 12.4, 'elbow');
    electricalBox(side, 72.2, 2.6, 0, 9.6, 'elbow');
  }
  side.trim.push(solid(u0, u1, 37.45, 38, -0.9, 0.14, 0x9c8f78));
  escape(shop, { lower: [47.4, 59.9, 15.85], upper: [47.4, 53.2, 26.05], roofY: EAST_FRONT.top, bars: 'low', from: 1 });
  side.stains.push(...([[52, 11, 37.3, 8, 6], [66, 9, 37.3, 6, 8], [80, 18, 14, 7, 3.5], [64.6, 3.4, 15.9, 4, 4], [64.6, 3.4, 26, 4, 3.4], [52, 4, 4, 3, 2.4]] as const).map(([x, width, y, count, long], index) => streaks(detail)(x, width, y, count, long, 0.08, 800 + index)));
}

// ── 後面的廠房 ───────────────────────────────────────────────────────────

const WORKS = { u0: -75, u1: 45, top: 20, deck: 18 } as const;
const WORKS_BRICK = 0xb0745a;
/** 每 15 英尺一個開間：窗、鐵捲門、砌起來裝了百葉的。 */
const BAYS = ['window', 'window', 'fan', 'dock', 'window', 'blocked', 'window', 'window'] as const;

function works(shop: Shop): void {
  const { parts: side, low, rng, options: { detail } } = shop;
  const { u0, u1, top } = WORKS;
  const bays = BAYS.map((kind, index) => ({ kind, left: u0 + index * 15 }));
  const [sill, head] = [7.8, 15.2];
  const hole = (left: number): Opening => [left + 2.5, left + 12.5, sill, head];
  const dock = [-28.2, -17.6, ALLEY_Y, 10.4] as const;
  // low 的窗貼在牆上：後面墊一片暗的，再來是漆過的玻璃，最外面是窗格。
  const glass = low ? 0.16 : -0.42;
  side.brick.push(facade(shop, [u0, u1, ALLEY_Y, top - 0.6], WORKS_BRICK, bays.map(({ kind, left }) => (kind === 'dock' ? dock : hole(left))), 0.55));
  for (const [index, { kind, left }] of bays.entries()) {
    const [a, b] = hole(left);
    // 磚柱：從牆腳到簷口，每個開間一根。
    side.brick.push(only(block(left - (index === 0 ? 0 : 0.9), left + 0.9, ALLEY_Y, 17.2, 0, 0.36, WORKS_BRICK), 'front', 'left', 'right', 'up'));
    if (kind === 'dock') {
      continue;
    }
    side.stone.push(solid(a - 0.3, b + 0.3, sill - 0.42, sill, -0.5, 0.2, SILL), solid(a - 0.6, b + 0.6, head, head + 0.8, -0.1, 0.07, shade(SILL, 0.94)));
    side.stains.push(streaks(detail)((a + b) / 2, 10, sill - 0.44, 7, 3.6, 0, 830 + index));
    if (kind === 'blocked') {
      side.brick.push(panel(a, b, sill, head, -inset(shop, 0.26), PATCH));
      grille(shop, (a + b) / 2, sill + 2.4, -inset(shop, 0.2), 3.4, 3, 0x8b8d86);
      continue;
    }
    const vent = ([undefined, [1, 1, 3, 2, 1.1], undefined, undefined, [1, 1, 3, 2, 0.5], undefined, undefined, [1, 1, 3, 2, 1.2]] as const)[index];
    steelSash(shop, { hole: [a, b, sill, head], z: glass, columns: 5, rows: low ? 2 : 4, color: IRON, ...(vent === undefined || low ? {} : { vent }) });
    // 一格一格的玻璃：有的換過、有的漆成白的、有的釘了木板。
    const panes: BufferGeometry[] = [];
    for (const [column, x] of spread(a, b, 5).slice(0, -1).entries()) {
      for (const [row, y] of spread(sill, head, 4).slice(0, -1).entries()) {
        const luck = rng();
        const covered = vent !== undefined && !low && column >= 1 && column < 4 && (row === 1 || row === 2);
        if (!covered && luck < (low ? 0.16 : 0.34)) {
          panes.push(face(x + 0.02, x + 1.98, y + 0.02, y + 1.83, glass - 0.08, luck < 0.05 ? 0x8a6d49 : luck < 0.16 ? 0x9da39a : shade(0x59605c, 0.7 + luck)));
        }
      }
    }
    side.inside.push(...panes, ...(low ? [face(a, b, sill, head, 0.04, 0x3a3630)] : [fluorescent(left + 7.5, 14.1, -4, 5, [1.5, 1.6, 1.5]), face(a + 0.6, a + 5, sill, sill + 2.6 + (index % 3) * 0.7, -2, 0x4b4033), face(b - 3.4, b - 0.8, sill, sill + 1.8, -1.9, 0x5d5a4e)]));
    if (kind === 'fan') {
      // 排氣扇：佔掉四格玻璃。
      const front = low ? 0.3 : 0.1;
      side.metal.push(solid(a + 4, a + 8, sill + 3.7, head - 0.02, -0.42, front, 0x7f837e));
      grille(shop, a + 6, sill + 4.1, front, 3.4, 2.9, 0x9b9e97);
    }
  }
  darkRooms(shop, [u0 + 0.6, u1 - 0.6, ALLEY_Y, 16.6], -4.4, 1.15);
  // 鐵捲門：一片一片的鐵片，兩旁擋車的矮柱，上面一盞燈；旁邊是人走的門。
  const [d0, d1, foot, lintel] = dock;
  const slats = low ? 1 : 16;
  const pitch = (lintel - foot - 0.4) / slats;
  side.metal.push(
    ...spread(foot + 0.4, lintel, slats).slice(0, -1).map((y) => panel(d0, d1, y, y + pitch - (low ? 0 : 0.05), -inset(shop, 0.36), shade(0x8c9a94, 0.94 + 0.1 * rng()))),
    panel(d0, d1, foot, lintel, -inset(shop, 0.36) - 0.06, 0x3c4341),
    ...(low ? [] : [solid(d0, d1, foot, foot + 0.4, -0.44, -0.24, 0x55605b)]),
    solid(d0 - 0.35, d1 + 0.35, lintel, lintel + 0.9, -0.1, 0.12, 0x5d6561),
  );
  side.trim.push(...[d0 - 0.75, d1 + 0.75].flatMap((u) => [tube(0.28, 0.28, 3.4, u, foot, 1, 0xd2a02a, low ? 5 : 10), tube(0.06, 0.28, 0.16, u, foot + 3.4, 1, 0xd2a02a, low ? 5 : 10)]));
  wallLamp(shop, [(d0 + d1) / 2, 12.3], 1.9, 0.75, [2.2, 1.7, 1]);
  const manDoor = [-14, -10.6] as const;
  side.trim.push(reveals([manDoor[0], manDoor[1], foot, 6.6], 0.14, 0.12, 0x515a55), solid(manDoor[0] - 0.2, manDoor[1] + 0.2, 6.6, 6.85, 0, 0.16, 0x515a55), panel(manDoor[0], manDoor[1], foot + 0.1, 6.6, 0.05, 0x74503f));
  // 牆頂：往外疊兩層的磚、燒陶的壓頂；一根水管從這一頭走到那一頭，每隔一段往下接。
  side.brick.push(solid(u0, u1, 17.2, 17.7, -0.1, 0.42, shade(WORKS_BRICK, 1.05)), solid(u0, u1, 17.7, 18.2, -0.1, 0.56, shade(WORKS_BRICK, 1.1)), panel(u0, u1, 18.2, top - 0.6, 0.3, WORKS_BRICK));
  side.stone.push(solid(u0, u1, top - 0.6, top, -0.8, 0.5, 0x8b5f4b));
  side.metal.push(solid(-58, 43, 16.3, 16.46, 0.36, 0.52, 0x9a9c94), ...(low ? [] : [[-54, 6], [2.4, 9], [27.6, 5]].map(([u = 0, y = 0]) => solid(u, u + 0.14, y, 16.3, 0, 0.16, 0x9a9c94))));
  for (const u of [-46.6, 13.6, 43.6]) {
    spout(shop, u, 0.36, 17.1, 0x6d6a62);
  }
  side.stains.push(...spread(u0 + 7, u1 - 7, 7).map((u, index) => streaks(detail)(u, 13, 17.1, 7, 2.6 + (index % 3), 0, 850 + index)), ...(low ? [] : [-60, -30, 0, 30]).map((u, index) => streaks(detail)(u, 1.6, 17.1, 3, 9, 0.37, 870 + index)));
}

/** 老樓比廠房高出來的後牆：從樓上的停車層與空中才看得到，四扇鋼窗。 */
function rearWall(shop: Shop): void {
  const { parts: side, low } = shop;
  const holes = [-104, -92, -80, -68].flatMap((x) => [[22.4, 26.6], [29, 33.4]].map(([y0 = 0, y1 = 0]): Opening => [x, x + 3.6, y0, y1]));
  side.brick.push(facade(shop, [-EAST_FRONT.x1, -EAST_FRONT.x0, 19, 37.7], RED, holes, 0.4));
  for (const [index, [a, b, c, d]] of holes.entries()) {
    const blind = ((index * 7) % 5) * 0.17;
    if (low) {
      sashWindow(shop, { x0: a, x1: b, y0: c, y1: d, frame: 0xbdb49c, deep: inset(shop, 0.36), blind });
    } else {
      side.stone.push(solid(a - 0.2, b + 0.2, c - 0.34, c, -0.3, 0.16, SILL));
      steelSash(shop, { hole: [a, b, c, d], z: -0.36, columns: 2, rows: 2, color: 0xbdb49c });
      side.inside.push(face(a, b, d - blind * (d - c), d + 0.01, -0.7, 0xb0a283));
    }
  }
  darkRooms(shop, [-105, -63, 21, 35], -1.8);
}

export function alleyWalls(shop: Shop): void {
  const { parts } = shop;
  place(parts, WEST, FACE_X, 0, (side) => {
    townhouseSide({ ...shop, parts: side });
    works({ ...shop, parts: side });
    // 對面停車場的水泥牆整面曬到太陽，光反射到這條巷子裡。
    bounceLight(side);
    thinOut({ ...shop, parts: side });
  });
  place(parts, Math.PI, 0, 45, (side) => rearWall({ ...shop, parts: side }));
  const { u0, u1, top, deck } = WORKS;
  roof(shop, parts.brick, { sides: ['back', 'right'], x0: FACE_X, x1: EAST_FRONT.x1, back: u0, front: u1, base: ALLEY_Y, top, deck, color: WORKS_BRICK, tone: 0x8f8a7e, cap: { height: 0.4, out: 0, color: 0x8b5f4b }, units: [[63.5, 12, 8], [64, -38, 9]], vents: [[60.6, -8, 0.6], [62, -22, 0.45], [60.8, 30, 0.5], [84, -20, 0.8], [90, 20, 0.6]] });
  for (const [x, z] of shop.low ? [[76, -52]] : [[76, -58], [76, -46], [76, 26], [94, -58], [94, -46]]) {
    skylight(parts, x ?? 0, deck, z ?? 0);
  }
}
