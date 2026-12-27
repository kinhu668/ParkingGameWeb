// 3-1 對街的 WOBBLY TABLE CAFE：1930 年代的單層店面。象牙白的琺瑯板、黑色的牆腳、一道一道的不鏽鋼，
// 兩面櫥窗往裡彎進凹進去的門口；薄薄的雨遮、一階一階往中間高起來的女兒牆，牆邊兩張小桌（一張真的會晃）。
// 座標見 publicStreetKit.ts；這一棟在 x −24…8。
import { Vector3, type BufferGeometry } from 'three';
import { signText } from '../level/environmentSigns';
import { arc, place, WEST, type AlleyParts } from './alleyKit';
import { shrub } from './foliage';
import { glowing } from './interiorKit';
import { cutout, post, rim, solid, strip, type Shop } from './nightNorthKit';
import { circle, molding, roundedPath } from './northKit';
import { bar, block, only, polygons, shade, type Point } from './partShapes';
import { spread, type Spot } from './plazaStores';
import { bend, bentGlass, DEPTH, plate, plates, roof } from './publicStreetKit';
import { lettering } from './signLetters';
import { disc, panel, pottedShrub, tube } from './storefrontKit';
import { pipe } from './tubes';

export const CAFE = { x0: -24, x1: 8, top: 18 } as const;
const [IVORY, JADE, BLACK, CORAL, STEEL] = [0xf6eace, 0x5c9782, 0x25282a, 0xa63a26, 0xd2d3cf];
/** 玻璃、門、玻璃的下緣與上緣、雨遮的底與頂、兩側的牆頂。 */
const [GLASS_Z, DOOR_Z, SILL, HEAD, CANOPY, SLAB, PARAPET] = [-0.5, -4.6, 1.9, 8.4, 9.25, 9.9, 15.5];
/** 凹進去的門口：左右兩段彎的玻璃從這裡開始彎，半徑一樣。 */
const [BEND_LEFT, BEND_RIGHT, RADIUS] = [-9.4, 2.8, 3.8];
const [DOOR_LEFT, DOOR_RIGHT] = [BEND_LEFT + RADIUS, BEND_RIGHT - RADIUS];

/** 櫥窗在平面圖上的線：左邊那面往右彎進門口，右邊那面從門口彎出來。 */
function windowLines(low: boolean): readonly [Spot[], Spot[]] {
  const steps = low ? 4 : 10;
  const z = GLASS_Z - RADIUS;
  return [
    [[-22.4, GLASS_Z], ...bend([BEND_LEFT, z], RADIUS, 0, 90, steps), [DOOR_LEFT, DOOR_Z]],
    [[DOOR_RIGHT, DOOR_Z], ...bend([BEND_RIGHT, z], RADIUS, -90, 0, steps), [6.4, GLASS_Z]],
  ];
}

/** 櫥窗：水磨石的腳、黑琺瑯的窗下牆與上面三道細鋼線、鋼的窗台與窗楣、彎的玻璃。 */
function showWindows({ parts, low }: Shop): void {
  for (const line of windowLines(low)) {
    const band = (y: number, high: number): BufferGeometry => molding(line, [[0.24, y], [0.3, y], [0.3, y + high]], STEEL);
    parts.stone.push(molding(line, [[0.36, 0], [0.36, 0.3], [0.2, 0.32]], 0x8d867a));
    parts.enamel.push(molding(line, [[0.25, 0.3], [0.25, SILL - 0.2]], BLACK), molding(line, [[0.04, HEAD + 0.3], [0.04, CANOPY]], JADE));
    parts.steel.push(
      molding(line, low ? [[0.42, SILL - 0.2], [0.42, SILL], [-0.1, SILL + 0.02]] : [[0.25, SILL - 0.2], [0.42, SILL - 0.16], [0.42, SILL - 0.04], [-0.1, SILL + 0.02]], STEEL),
      molding(line, low ? [[0.14, HEAD - 0.02], [0.14, HEAD + 0.3]] : [[0, HEAD - 0.02], [0.14, HEAD - 0.02], [0.14, HEAD + 0.3], [0.04, HEAD + 0.3]], STEEL),
      ...(low ? [] : [band(0.72, 0.07), band(1.02, 0.07), band(1.32, 0.07)]),
    );
    parts.glass.push(bentGlass(line, SILL, HEAD));
  }
  // 直的鋼框只在平的玻璃分片與開始彎的地方。
  for (const x of [-22.35, -15.9, BEND_LEFT, BEND_RIGHT, 6.35]) {
    parts.steel.push(post(x - 0.06, x + 0.06, SILL, HEAD, GLASS_Z - 0.08, GLASS_Z + 0.1, STEEL));
  }
}

/** 門口：水磨石的地上一個圓、兩扇鋼框玻璃門（把手合起來是一個圓）、門上的氣窗與門牌。 */
function entry({ parts, low }: Shop): void {
  const [left, right] = windowLines(low);
  const front: Point = [(DOOR_LEFT + DOOR_RIGHT) / 2, 0.03, -0.12];
  const edge = [[BEND_RIGHT, -0.12] as const, ...[...right].slice(0, -1).reverse(), ...[...left].slice(1).reverse(), [BEND_LEFT, -0.12] as const];
  const at = ([x, z]: Spot): Vector3 => new Vector3(x, 0.03, z);
  parts.stone.push(polygons(edge.slice(0, -1).map((from, index) => [new Vector3(...front), at(from), at(edge[index + 1] ?? from)]), 0xb8ab92));
  const [middle, sides] = [front[0], low ? 10 : 24];
  parts.stone.push(disc(1.5, middle, 0.06, -2.4, 0x55705f, sides), disc(1.28, middle, 0.09, -2.4, 0xc7bba2, sides), disc(0.5, middle, 0.12, -2.4, 0x8a4534, sides));

  const z = DOOR_Z;
  parts.steel.push(
    ...[DOOR_LEFT, middle - 0.06, DOOR_RIGHT - 0.14].map((x) => post(x, x + (x === middle - 0.06 ? 0.12 : 0.14), 0.03, CANOPY, z - 0.1, z + 0.06, STEEL)),
    strip(DOOR_LEFT, DOOR_RIGHT, 7.1, 7.32, z - 0.1, z + 0.05, STEEL),
    strip(DOOR_LEFT, DOOR_RIGHT, HEAD, HEAD + 0.3, z - 0.1, z + 0.05, STEEL),
  );
  parts.enamel.push(strip(DOOR_LEFT, DOOR_RIGHT, HEAD + 0.3, CANOPY, z - 0.1, z, JADE));
  parts.glass.push(panel(DOOR_LEFT, DOOR_RIGHT, 0.95, HEAD, z - 0.04, 0xffffff));
  for (const side of [-1, 1]) {
    const [near, far] = [middle + side * 0.06, middle + side * 2.16];
    const [x0, x1] = [Math.min(near, far), Math.max(near, far)];
    parts.enamel.push(solid(x0, x1, 0.08, 0.95, z - 0.08, z + 0.02, CORAL));
    parts.steel.push(
      post(x0, x0 + 0.17, 0.95, 7.1, z - 0.08, z + 0.03, STEEL),
      post(x1 - 0.17, x1, 0.95, 7.1, z - 0.08, z + 0.03, STEEL),
      strip(x0, x1, 0.95, 1.1, z - 0.08, z + 0.03, STEEL),
      // 半圓的把手。
      ...(low ? [] : [pipe(arc(middle + side * 0.14, 4, z + 0.16, 0.85, side * 90, side * -90, 10).map(([x, y, out]): Point => [middle + side * Math.abs(x - middle), y, out]), 0.05, STEEL, 5, 'open')]),
    );
  }
}

/** 薄薄的雨遮：前面兩個圓角、三道鋼線、底下一排圓燈。 */
function canopy({ parts, low, options: { lampsLit } }: Shop): void {
  const outline = roundedPath(-23, 7, 0, 3.2, 2.4, low ? 3 : 8);
  const ribs = low ? [SLAB - 0.17] : [CANOPY, CANOPY + 0.24, SLAB - 0.17];
  parts.enamel.push(molding(outline, [[0, CANOPY], [0, SLAB]], IVORY), plate(outline, SLAB, shade(IVORY, 0.86), 'up'));
  // 底板連凹進去的門口一起蓋住。
  const under = (x0: number, x1: number, back: number): BufferGeometry => plate([[x0, back], [x0, 0], [x1, 0], [x1, back]], CANOPY, shade(IVORY, 0.8), 'down');
  parts.enamel.push(plate(outline, CANOPY, shade(IVORY, 0.9), 'down'), under(-22.6, BEND_LEFT, GLASS_Z), under(BEND_LEFT, BEND_RIGHT, DOOR_Z - 0.1), under(BEND_RIGHT, 6.6, GLASS_Z));
  parts.steel.push(...ribs.map((y) => molding(outline, low ? [[0.08, y - 0.1], [0.08, y + 0.17]] : [[0, y], [0.08, y], [0.08, y + 0.17], [0, y + 0.17]], STEEL)));
  for (const x of low ? [-16, 0] : [-19.5, -13.7, -8, -3.3, 1.4, 5]) {
    const light = tube(0.42, 0.42, 0.09, x, CANOPY - 0.09, 1.7, 0xc9c4b4, low ? 6 : 12);
    parts.steel.push(light);
    parts.inside.push(glowing(disc(0.4, 0, 0, 0, 0xffffff, low ? 6 : 12).rotateX(Math.PI).translate(x, CANOPY - 0.08, 1.7), lampsLit ? [2.6, 2.1, 1.3] : [0.78, 0.74, 0.62]));
  }
}

/** 雨遮上面：琺瑯板一片一片、中間一階一階高起來，三道玉綠的橫線，珊瑚紅的店名站在兩根細鋼軌前面。 */
function parapet({ parts, low, rng, options: { detail } }: Shop): void {
  const { x0, x1, top } = CAFE;
  const steps = [[-21.6, 5.6, 16.7, 0.16], [-19.9, 3.9, top, 0.32]] as const;
  parts.enamel.push(plates([x0, x1, SLAB, PARAPET - 0.2], 0, low ? 4 : 8, low ? 1 : 3, IVORY, rng));
  let base = PARAPET - 0.2;
  for (const [left, right, high, out] of steps) {
    parts.enamel.push(plates([left, right, base, high - 0.16], out, low ? 3 : 6, 1, IVORY, rng), only(block(left, right, base, high - 0.16, -0.9, out - 0.03, shade(IVORY, 0.9)), 'left', 'right', 'back', 'up'));
    parts.steel.push(solid(left - 0.04, right + 0.04, high - 0.16, high, -0.94, out + 0.05, STEEL));
    base = high - 0.16;
  }
  // 高起來的那兩階往下接到雨遮：兩旁直的收邊。
  const [left, right] = [steps[1][0], steps[1][1]];
  parts.enamel.push(plates([left, right, 13.4, PARAPET - 0.2], steps[1][3], low ? 3 : 6, 1, IVORY, rng), only(block(left, right, 13.4, PARAPET - 0.2, 0, steps[1][3] - 0.03, shade(IVORY, 0.9)), 'left', 'right', 'down'));
  for (const y of [10.55, 11.15, 11.75]) {
    parts.enamel.push(solid(x0 + 0.02, x1 - 0.02, y, y + 0.26, 0, 0.1, JADE));
  }
  const z = steps[1][3];
  parts.steel.push(...[14.35, 15.75].map((y) => strip(-18.8, 2.8, y, y + 0.09, z + 0.08, z + 0.15, STEEL)));
  parts.letters.push(lettering(signText('parking_garage', 'WOBBLY TABLE CAFE'), { x: -8, y: 14.05, z: z + 0.17, height: 1.72, depth: 0.3, color: CORAL }, detail));
}

/** 伸出來的雙面圓牌：一張歪一邊的小桌、快滑下去的咖啡杯。沿著街斜斜看過來的時候認得出是哪一家。 */
function roundSign({ parts, low }: Shop, x: number, y: number, z: number): void {
  const [radius, half, sides] = [1.45, 0.16, low ? 12 : 28];
  const shifted = (outline: readonly Spot[], dx: number, dy: number): Spot[] => outline.map(([px, py]) => [z + px + dx, y + py + dy]);
  /** 桌面往右下歪一點。 */
  const tilted = (outline: readonly Spot[]): Spot[] => outline.map(([px, py]) => [z + px * 0.985 + py * 0.17, y - 0.12 + py * 0.985 - px * 0.17]);
  const box = (a: number, b: number, c: number, d: number): Spot[] => [[a, c], [b, c], [b, d], [a, d]];
  const face = (side: AlleyParts): void => {
    side.enamel.push(cutout(shifted(circle(radius, sides), 0, 0), 0, CORAL), cutout(shifted(circle(radius * 0.86, sides), 0, 0), 0.03, IVORY));
    side.trim.push(
      polygons(
        [tilted(box(-0.78, 0.78, 0, 0.12)), tilted(box(-0.05, 0.05, -0.72, 0)), shifted(box(-0.42, 0.36, -0.92, -0.82), 0, 0)].map((outline) => outline.map(([u, v]) => new Vector3(u, v, 0.06))),
        BLACK,
      ),
      polygons(
        [tilted([[0.02, 0.18], [0.44, 0.18], [0.52, 0.56], [-0.06, 0.56]]), tilted(box(-0.14, 0.6, 0.12, 0.18)), tilted([[0.5, 0.26], [0.68, 0.32], [0.68, 0.46], [0.54, 0.5]])].map((outline) => outline.map(([u, v]) => new Vector3(u, v, 0.08))),
        JADE,
      ),
      // 三道熱氣。
      polygons(
        [0.02, 0.22, 0.42].flatMap((dx) => [[0.64, 0.8, 0], [0.8, 0.98, 1]].map(([from = 0, to = 0, lean = 0]) => tilted([[dx + lean * 0.1, from], [dx + lean * 0.1 + 0.06, from], [dx + (1 - lean) * 0.1 + 0.06, to], [dx + (1 - lean) * 0.1, to]]).map(([u, v]) => new Vector3(u, v, 0.06)))),
        shade(BLACK, 2),
      ),
    );
  };
  place(parts, WEST, x - half, 0, face);
  place(parts, -WEST, x + half, 0, (side) => {
    // 另一面朝 +X：本地的 x 反過來，畫一張一樣的。
    const drawn: AlleyParts = side;
    face(drawn);
    for (const piece of [...side.enamel, ...side.trim]) {
      piece.translate(-2 * z, 0, 0);
    }
  });
  place(parts, WEST, x, 0, (side) => {
    side.steel.push(rim(shifted(circle(radius + 0.04, sides), 0, 0), -half - 0.03, half + 0.03, STEEL));
  });
  parts.steel.push(...[y + 0.95, y - 0.95].map((at) => only(bar([x, at, 0], [x, at, z - radius * 0.7], 0.13, STEEL), 'left', 'right', 'up', 'down')), solid(x - 0.2, x + 0.2, y - 1.25, y + 1.25, 0, 0.06, STEEL));
}

/** 靠牆的一張小圓桌與兩張椅子，全部離牆不到 2.5 ft。 */
function table({ parts, low }: Shop, x: number, wobbly: boolean): void {
  const [z, high, radius] = [1.35, 2.42, 0.95];
  const top: BufferGeometry[] = [
    tube(radius, radius, 0.09, 0, high, 0, 0xb7b4a9, low ? 7 : 18),
    disc(radius, 0, high + 0.09, 0, 0xe4dfd0, low ? 7 : 18),
    tube(0.07, 0.07, high, 0, 0.05, 0, BLACK, low ? 3 : 6),
    ...(low ? [] : [0, 1]).map((turn) => only(bar([-0.72, 0.09, 0], [0.72, 0.09, 0], 0.11, BLACK).rotateY((turn * Math.PI) / 2 + 0.6), 'left', 'right', 'up')),
  ];
  // 會晃的那一張歪一點點，短的那隻腳底下墊著一塊摺起來的餐巾。
  parts.trim.push(...top.map((piece) => (wobbly ? piece.rotateZ(-0.035) : piece).translate(x, 0, z)));
  const cup = (cx: number, cz: number, lift: number): void => {
    parts.enamel.push(tube(0.13, 0.09, 0.2, x + cx, high + 0.1 + lift, z + cz, 0xf4efe2, low ? 4 : 8), ...(low ? [] : [disc(0.22, x + cx, high + 0.11 + lift, z + cz, 0xe9e2d2, 10), disc(0.11, x + cx, high + 0.27 + lift, z + cz, 0x4a2c1a, 8)]));
  };
  if (wobbly) {
    parts.matte.push(solid(x + 0.36, x + 0.72, 0, 0.09, z - 0.62, z - 0.3, 0xefe9dc));
    cup(-0.42, 0.3, 0.02);
    cup(0.45, -0.2, -0.02);
  } else if (!low) {
    parts.enamel.push(tube(0.1, 0.12, 0.34, x, high + 0.09, z, 0x7fa59a, 8));
    parts.leaves.push(shrub(0.24, x, high + 0.52, z, 0x7a9150, 'low', 5));
  }
  for (const side of [-1, 1]) {
    const seat = x + side * 1.62;
    const paint = side > 0 ? CORAL : JADE;
    const leg = (dx: number, dz: number): BufferGeometry => only(bar([seat + dx * 0.72, 1.48, z + dz * 0.8], [seat + dx, 0, z + dz], 0.07, BLACK), 'left', 'right', 'up', 'down');
    parts.trim.push(
      ...(low ? [] : [tube(0.6, 0.6, 0.08, seat, 1.46, z, paint, 12)]),
      disc(0.6, seat, 1.54, z, shade(paint, 1.08), low ? 6 : 12),
      ...(low ? [leg(-0.45, 0.45), leg(0.45, -0.45)] : [leg(-0.45, 0.45), leg(0.45, 0.45), leg(-0.45, -0.45), leg(0.45, -0.45)]),
      // 彎成一圈的椅背。
      pipe(spread(-90, 90, low ? 3 : 7).map((angle): Point => [seat + side * (0.5 + 0.14 * Math.cos((angle * Math.PI) / 180)), 1.5 + 1.45 * Math.cos((angle * Math.PI) / 180) ** 0.6, z + 0.55 * Math.sin((angle * Math.PI) / 180)]), 0.05, BLACK, low ? 3 : 4, 'open'),
    );
  }
}

/** 門口的小黑板：只用粉筆畫一個冒熱氣的杯子。 */
function chalkBoard({ parts, low }: Shop, x: number): void {
  const [z, y0, y1] = [1.5, 0.25, 3.3];
  const lean = (y: number): number => z + 0.55 - 0.16 * y;
  const at = (dx: number, y: number, out = 0): Vector3 => new Vector3(x + dx, y, lean(y) + out);
  const wood = 0x8a5a34;
  parts.matte.push(
    polygons([[at(-0.95, 0), at(0.95, 0), at(0.95, y1 + 0.2), at(-0.95, y1 + 0.2)]], wood),
    polygons([[at(-0.8, y0 + 0.25, 0.03), at(0.8, y0 + 0.25, 0.03), at(0.8, y1, 0.03), at(-0.8, y1, 0.03)]], 0x23282a),
    // 兩側看得到後面那一片往後撐開。
    ...[-1, 1].map((side) => {
      const edge = [new Vector3(x + side * 0.95, 0, z + 0.55), new Vector3(x + side * 0.95, 0, z + 0.43), new Vector3(x + side * 0.95, y1 + 0.2, lean(y1 + 0.2) - 0.12), new Vector3(x + side * 0.95, y1 + 0.2, lean(y1 + 0.2))];
      return polygons([side > 0 ? edge : edge.reverse()], shade(wood, 0.8));
    }),
    ...[-1, 1].map((side) => only(bar([x + side * 0.86, y1 + 0.1, lean(y1) - 0.12], [x + side * 0.86, 0, z - 0.75], 0.14, shade(wood, 0.7)), 'left', 'right', 'down')),
  );
  if (!low) {
    const chalk = (outline: readonly Spot[]): Vector3[] => outline.map(([u, v]) => at(u, v, 0.06));
    parts.matte.push(
      polygons(
        [
          chalk([[-0.36, 1.1], [0.3, 1.1], [0.42, 1.8], [-0.48, 1.8]]),
          chalk([[0.4, 1.3], [0.62, 1.4], [0.62, 1.66], [0.44, 1.72]]),
          chalk([[-0.62, 0.92], [0.56, 0.92], [0.56, 1], [-0.62, 1]]),
          ...[-0.26, 0, 0.26].map((dx) => chalk([[dx - 0.05, 1.98], [dx + 0.02, 1.98], [dx + 0.14, 2.6], [dx + 0.07, 2.6]])),
        ],
        [0xd9d6c8, 0xd9d6c8, 0xd9d6c8, 0xb8b6a8, 0xb8b6a8, 0xb8b6a8],
      ),
    );
  }
}

export function cafe(shop: Shop): void {
  const { parts, low } = shop;
  const { x0, x1 } = CAFE;
  // 兩端的牆墩：黑琺瑯的腳接著櫥窗的窗下牆，上面象牙白。
  for (const [left, right] of [[x0, -22.4], [6.4, x1]] as const) {
    parts.stone.push(solid(left, right, 0, 0.3, GLASS_Z, 0, 0x8d867a));
    parts.enamel.push(solid(left, right, 0.3, SILL - 0.2, GLASS_Z, -0.06, BLACK), solid(left, right, SILL - 0.2, SLAB, GLASS_Z - 0.1, 0, IVORY));
  }
  showWindows(shop);
  entry(shop);
  canopy(shop);
  parapet(shop);
  roundSign(shop, 6.5, 12.7, 2);
  table(shop, -19.6, true);
  table(shop, -13.4, false);
  chalkBoard(shop, 5.1);
  if (!low) {
    pottedShrub(parts, -8.4, 1.15, 0.62, 0x8a4a34, 0x5d7a3c, 'high', 11);
  }
  roof(shop, parts.brick, { sides: ['back'], x0, x1, back: -DEPTH, front: 0, base: 0, top: PARAPET, deck: 13.6, color: 0x8f7a66, tone: 0xb7b0a0, cap: { height: 0.2, out: 0.06, color: 0xb9b4a6 }, units: [[-15, -26, 7]], vents: [[1.5, -20, 0.8], [-3, -34, 0.4]] });
  // 高起來的那一段女兒牆後面的斜撐，從空中看得到。
  parts.metal.push(...[-17, -8, 1].map((x) => only(bar([x, 13.6, -4], [x, 17.2, -0.9], 0.16, 0x6b6862), 'left', 'right', 'up', 'down')));
}

/** 雨遮蓋住的範圍。 */
export const CAFE_COVER = { x0: -23.2, x1: 7.2, y: CANOPY } as const;

/** 櫥窗與門在平面圖上的位置，店裡照著擺。 */
export const CAFE_PLAN = { glass: GLASS_Z, door: DOOR_Z, left: BEND_LEFT, right: BEND_RIGHT, radius: RADIUS } as const;
