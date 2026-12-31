// 5-3 昭和商店街北側：「まるふく豆腐店」。玩家的停車格就在它的東牆外面，倒車時它的後牆填滿畫面的右半邊。
// 兩層木造、黑瓦：一樓左起是瓷磚的水槽與拉窗、掛著藍暖簾的門口、堆木箱的窗；樓上兩扇木窗。
// 單位是英尺；x 是關卡的 x，牆面在 z = 0，y = 0 是柏油。
import type { LightPanel } from '../render/lightBake';
import { EAST, damp, streaks, turned } from './alleyKit';
import { timber } from './backyardHouses';
import { dim } from './cinemaKit';
import { tiled } from './diningKit';
import { chunk } from './diningRoomKit';
import { glowing } from './interiorKit';
import { lantern, lanternPaint } from './japanKit';
import { flat } from './japanSigns';
import { cutout, oval } from './nightNorthKit';
import { chamber, crate, emptyRoom, furnish, level, pendant, quad, sheet, side, spread } from './nightSouthKit';
import { bar, block, only, polygons, shade } from './partShapes';
import { groundFrame, innerFrame, innerSides, transom } from './showaHouseKit';
import {
  antenna, clapboards, facing, frame, frosted, lathe, lattice, lights, planks, powerOf, reedBlind, shadeLamp, signBoard, slidingDoors, upright, type ShowaHouse, type ShowaShop,
} from './showaKit';
import { eaveGutter, gableEnd, pentRoof, rainPipe, ridged, roofAt, tiledRoof, wallTop, type TiledRoof } from './showaRoofKit';
import { board, enamelPlate, hung, norenPaint, paperStrip, reedPaint } from './showaSignKit';
import { handrail, woodWindow } from './showaWindowKit';
import { panel, type BuildingBlock, type Opening } from './storefrontKit';
import { pipe } from './tubes';

const [X0, X1, BACK] = [-25.94, -3.94, -19.7] as const;
const ROOF: TiledRoof = { x: [X0 - 0.2, X1 + 0.8], eaves: [BACK - 1.8, 2.15], walls: [BACK, 0], eave: 19, near: ['front', 'back'], gutter: 0x77705f };
const FRAME = 0x4b3424;
const BOARDS = 0x7a583d;
const TIN = 0x7d6552;

/** 一樓的三間（柱子之間）：水槽、門口、放箱子的窗。 */
const TANK: Opening = [-25.4, -16.5, 0, 8.3];
const DOOR: Opening = [-16.1, -10.2, 0, 8.3];
const CRATES: Opening = [-9.8, -4.45, 0, 8.3];
const UPPER: readonly Opening[] = [[-23.7, -16.5, 13.4, 17.5], [-13.2, -6, 13.4, 17.5]];
const LAMP = [1.3, 0.84, 0.4] as const;
const FROST = [1.02, 0.62, 0.26] as const;

const SIGN = board({
  text: 'まるふく豆腐店', ground: '#ece0c0', ink: '#221a14', font: 'mincho', wide: 0.56, from: 0.23, small: [['手作り', 0.05, 0.13], ['油あげ・がんも', 0.82, 0.155]],
  line: '#8a3326', seed: 11,
});
const NOREN = norenPaint('とうふ', '#27406e', '#f6f2e6', 3);
const REED = reedPaint(5);

function groundFloor(shop: ShowaShop): void {
  const { parts, faces, low, rng } = shop;
  groundFrame(shop, [[X0, TANK[0]], [TANK[1], DOOR[0]], [DOOR[1], CRATES[0]], [CRATES[1], X1]], 8.3, FRAME);
  parts.stucco.push(panel(X0, X1, 8.75, 10.2, 0, 0xb7a88c));
  for (const [x0, x1] of [TANK, DOOR, CRATES]) {
    transom(shop, [x0, x1, 7.1, 8.3], FRAME, FROST);
  }

  // 水槽前的矮牆：白瓷磚、中間一道藍線、磨圓的石頭檯面。
  const [t0, t1] = TANK;
  parts.enamel.push(tiled([t0, t1], [0.32, 2.5], -0.02, low ? 1.1 : 0.363, 0x8f8f86, (_column, row) => shade(row === (low ? 1 : 4) ? 0x3f6a96 : 0xdcdacb, 0.9 + 0.16 * rng())));
  parts.stone.push(only(block(t0, t1, 2.5, 2.7, -0.62, 0.03, 0xa9a598), 'front', 'up'), only(block(t0, t1, 0, 0.34, -0.3, 0.02, 0x8b877c), 'front', 'up'));
  slidingDoors(shop, [t0, t1, 2.72, 6.9], -0.12, { leaves: 4, grid: [2, 3], color: FRAME, slid: { 2: -2.05 } });
  for (const [x, words] of [[-24.9, '絹ごし'], [-22.35, 'もめん'], [-17.4, '油あげ']] as const) {
    const size = [0.52, 1.75] as const;
    faces.push({ size, shape: flat(size, [x + 0.3, 5.55, -0.32]), paint: paperStrip(words), glow: 0.75, px: 70 });
  }

  // 門口：左邊那扇拉開一半，暖簾掛在門楣前面。
  slidingDoors(shop, [DOOR[0], DOOR[1], 0.12, 6.9], -0.2, { leaves: 2, kick: 2, grid: [2, 3], color: FRAME, slid: { 0: 2.35 } });
  parts.stone.push(only(block(DOOR[0], DOOR[1], 0, 0.12, -0.7, -0.02, 0x97928a), 'front', 'up'));
  const cloth = [5.5, 2.35] as const;
  faces.push({ size: cloth, shape: hung(cloth, [-13.15, 6.4, 0.02], 4, 0.16, low), paint: NOREN, cloth: true, px: 80 });
  parts.wood.push(only(bar([-16.05, 7.52, -0.04], [-10.25, 7.52, -0.04], 0.11, 0x9a7a4c), 'left', 'right', 'up', 'down'));

  // 右邊那一間：腰板、兩扇拉窗，窗裡疊著送貨的木箱。
  const [c0, c1] = CRATES;
  parts.wood.push(
    planks(
      spread(c0, c1, low ? 3 : 9).slice(1).map((right, index) => quad(spread(c0, c1, low ? 3 : 9)[index] ?? c0, right - 0.02, 0.34, 2.5, -0.06)),
      shade(BOARDS, 0.86), Math.PI / 2, rng,
    ),
    timber([c0, c1], [2.5, 2.72], [-0.5, 0.03], FRAME, rng, 'front', 'up'),
  );
  parts.stone.push(only(block(c0, c1, 0, 0.34, -0.3, 0.02, 0x8b877c), 'front', 'up'));
  slidingDoors(shop, [c0, c1, 2.74, 6.9], -0.12, { leaves: 2, grid: [2, 3], color: FRAME });
}

function shopRoom(shop: ShowaShop): void {
  const { parts, faces, options, low } = shop;
  const room = emptyRoom(options, 4021);
  const { solid, lights: glow, power, rng } = room;
  chamber(room, [X0 + 0.4, X1 - 0.4, 0.06, 9.1], [-10.6, -0.44], 0x6f6a5f, 0xa08e70, 0x5a4330);
  innerFrame(room, [X0 + 0.4, X1 - 0.4], -10.6, 3.6, 9.1, 0x5c4029);
  innerSides(room, [X0 + 0.4, X1 - 0.4], [-10.6, -0.44], 3.6, 9.1, 0x5c4029);
  // 水槽：不鏽鋼的邊、水面、泡在水裡的大塊豆腐。
  const [a, b] = [TANK[0] + 0.1, TANK[1] - 0.2];
  solid.push(
    level(a, b, -3.3, -0.62, 2.26, 0x93aaa4, 8, 3),
    ...[
      [a, b, -0.72, -0.6], [a, b, -3.5, -3.3], [a, a + 0.14, -3.3, -0.72], [b - 0.14, b, -3.3, -0.72],
    ].map(([x0 = 0, x1 = 0, z0 = 0, z1 = 0]) => chunk(x0, x1, 0.1, 2.62, z0, z1, 0xc3c8c4)),
  );
  // 水槽朝門口的那一面，從停車格斜斜看得到：白瓷磚、一道藍。
  solid.push(side(b + 0.02, -3.4, -0.6, 0.1, 2.62, 0xe2e0d6, 3, 2, 1), side(b + 0.035, -3.4, -0.6, 1.7, 2.02, 0x2f5a94, 1, 1, 1));
  if (!low) {
    const joint = 0x8f8d84;
    solid.push(
      ...spread(-3.4, -0.6, 9).map((z) => side(b + 0.05, z - 0.012, z + 0.012, 0.1, 2.62, joint, 1, 1, 1)),
      ...spread(0.42, 2.34, 6).map((y) => side(b + 0.05, -3.4, -0.6, y - 0.012, y + 0.012, joint, 1, 1, 1)),
    );
  }
  for (const [index, x] of spread(a + 0.7, b - 1, low ? 3 : 6).entries()) {
    for (const z of low ? [-1.9] : [-1.35, -2.55]) {
      if ((index * 7 + Math.round(z * 10)) % 5 !== 0) {
        const [wide, deep] = [0.95 + 0.1 * rng(), 0.42];
        solid.push(chunk(x - 0.1, x - 0.1 + wide, 2.1, 2.34, z - deep, z + deep, 0xfff8e6));
        if (!low) {
          // 切好的刀痕。
          solid.push(level(x + 0.36, x + 0.38, z - deep, z + deep, 2.345, 0xc9bfa4, 1, 1), level(x - 0.1, x - 0.1 + wide, z - 0.01, z + 0.01, 2.345, 0xc9bfa4, 1, 1));
        }
      }
    }
  }
  // 水槽後面的檯子：不鏽鋼盤裡切好的豆腐、厚揚げ，從街上看得到。
  solid.push(chunk(a + 0.1, b - 0.6, 0.1, 3.3, -5.1, -3.7, 0x7b8a88));
  for (const [tray, x] of [-24.9, -22.4, -19.9].entries()) {
    solid.push(crate(x, x + 2.2, 3.3, 3.42, -5, -3.75, 0xb4bab6));
    for (const [column, row] of low ? [[0, 0], [1, 0]] : [[0, 1], [1, 1], [2, 1], [0, 0], [1, 0], [2, 0]]) {
      const [left, wide] = [x + 0.14 + (column ?? 0) * (low ? 1 : 0.67), low ? 0.92 : 0.58];
      if (tray !== 1 || (column ?? 0) + (row ?? 0) < 3) {
        solid.push(chunk(
          left, left + wide, 3.42, 3.42 + (tray === 2 ? 0.26 : 0.4), -4.45 - (row ?? 0) * 0.5, -4 - (row ?? 0) * 0.5,
          tray === 2 ? shade(0xc48436, 0.85 + 0.25 * rng()) : 0xfff6e2,
        ));
      }
    }
  }
  // 掛在橫桿上的杓子、篩子與圍裙。
  solid.push(sheet(-20.4, -11, 6.98, 7.04, -9.3, 0x2f2a26));
  for (const [index, x] of (low ? [-19.6, -16.4] : [-19.9, -18.8, -17.6, -16.4]).entries()) {
    solid.push(
      sheet(x - 0.03, x + 0.03, 5.75, 7, -9.28, 0x8a6a44),
      cutout(oval(x, 5.55, index % 2 === 0 ? 0.24 : 0.42, index % 2 === 0 ? 0.24 : 0.42, 0, 324, low ? 5 : 9), -9.27, index % 2 === 0 ? 0xa9aeac : 0xb99a62),
    );
  }
  solid.push(sheet(-15, -13.5, 4.5, 6.9, -9.26, 0x2b4470, 2, 2), sheet(-13.1, -12.3, 5.2, 6.95, -9.25, 0xd9d6c8, 1, 2));
  // 檯子上一盤一盤的油豆腐，與後面的灶、冒蒸氣的大鍋、疊起來的木箱。
  solid.push(chunk(-15.2, -10.6, 0.1, 2.8, -6.6, -4.8, 0x9a7044));
  for (const x of [-14.9, -13.4, -11.9]) {
    solid.push(crate(x, x + 1.2, 2.8, 2.95, -6.3, -5, 0xb98c58));
    for (const [row, z] of (low ? [-5.6] : [-6, -5.6, -5.25]).entries()) {
      solid.push(chunk(x + 0.12, x + 1.08, 2.95, 3.08 + 0.05 * row, z - 0.14, z + 0.14, shade(0xc98a3c, 0.8 + 0.35 * rng())));
    }
  }
  solid.push(
    chunk(-24.6, -20.6, 0.1, 2.5, -9.6, -6.6, 0x9b6a50),
    lathe(low, [[1.05, 0], [1.25, 1.05], [1.32, 1.1]], -22.6, 2.5, -8.1, 0x8f938f, 14),
    lathe(low, [[1.24, 0], [1.24, 0.14], [0.01, 0.16]], -22.6, 3.6, -8.1, 0xb48a58, 14),
  );
  for (const [x, stack] of [[-9.4, 5], [-7.7, 6], [-6, 4]] as const) {
    for (let index = 0; index < stack; index += 1) {
      const y = 0.1 + index * 0.62;
      const off = 0.1 * (rng() - 0.5);
      solid.push(crate(x + off, x + 1.55 + off, y, y + 0.57, -2.7, -1.2, shade(0xb08656, 0.78 + 0.4 * rng())));
      if (!low) {
        solid.push(sheet(x + 0.5 + off, x + 1.05 + off, y + 0.2, y + 0.33, -1.19, 0x4a3420));
      }
    }
  }
  // 後牆的層架、往裡面房間的布簾。
  solid.push(
    ...[4.6, 6.2].map((y) => chunk(-19.6, -11.6, y, y + 0.12, -10.5, -9.4, 0x8a6440)),
    ...spread(-19.3, -12.3, low ? 4 : 9).map((x) => chunk(x, x + 0.6, 4.72, 5.2 + 0.5 * rng(), -10.3, -9.6, shade(0xc2bba6, 0.7 + 0.5 * rng()))),
  );
  solid.push(sheet(-9.6, -6, 0.1, 7, -10.5, 0x3a2a1e), sheet(-9.4, -6.2, 3.4, 7, -10.4, 0x7b2f28, 6, 2));
  for (const [x, words] of [[-24.4, 'とうふ 一丁 二十五円'], [-23.4, '油あげ 一枚 七円'], [-10.6, 'がんも 十円']] as const) {
    const size = [0.62, 3.1] as const;
    faces.push({ size, shape: flat(size, [x + 0.6, 6.6, -10.4]), paint: paperStrip(words), glow: 0.85, px: 48 });
  }
  const bulbs = [[-21, -3], [-13.1, -4.6], [-7.2, -2.6]] as const;
  for (const [x, z] of bulbs) {
    pendant(room, x, 7.3, z, 0.55, 9, 0x4e6f62, [3.1, 2.2, 1.15]);
  }
  glow.push(glowing(sheet(a + 0.3, b - 0.3, 2.275, 2.28, -0.9, 0), dim([1.2, 1, 0.7], power)));
  furnish(parts, room, bulbs.map(([x, z]) => ({ at: [x, 7.1, z], light: LAMP, reach: 3.7 })));
}

function upperFloor(shop: ShowaShop): void {
  const { parts, low, rng } = shop;
  clapboards(shop, [X0 + 0.4, X1 - 0.4, 10.2, wallTop(ROOF, 0)], 0, { color: BOARDS }, UPPER);
  for (const x of [X0, X1 - 0.42]) {
    parts.wood.push(timber([x, x + 0.42], [10.2, wallTop(ROOF, 0)], [-0.3, 0.06], FRAME, rng, 'front', 'left', 'right'));
  }
  woodWindow(shop, 0.02, { hole: UPPER[0] ?? TANK, life: 'paper', leaves: 4, color: FRAME, rail: 1.1, bright: 1 });
  woodWindow(shop, 0.02, { hole: UPPER[1] ?? TANK, life: 'paper', leaves: 4, color: FRAME, rail: 1.1, bright: 0.72 });
  // 收雨戶的戶袋，夾在兩扇窗中間。
  const cuts = spread(-15.95, -13.75, low ? 2 : 4);
  parts.wood.push(
    planks(cuts.slice(1).map((right, index) => quad(cuts[index] ?? 0, right - 0.02, 13.3, 17.6, 0.36)), BOARDS, Math.PI / 2, rng),
    timber([-16.05, -13.65], [17.6, 17.75], [0, 0.42], FRAME, rng, 'front', 'up', 'down', 'left', 'right'),
    timber([-16.05, -13.65], [13.12, 13.3], [0, 0.42], FRAME, rng, 'front', 'up', 'down', 'left', 'right'),
    ...[-15.95, -13.84].map((x) => timber([x, x + 0.09], [13.3, 17.6], [0, 0.38], FRAME, rng, 'left', 'right', 'front')),
  );
  // 西邊那扇窗前捲下來一半的葦簾。
  reedBlind(shop, [-23.6, -20.2], [15, 17.7], 0.62, REED);
  pentRoof(shop, [X0 + 0.05, X1 - 0.02], { high: 9.95, foot: 8.85, out: 2.5, tin: 0x6b7a6c, wood: FRAME });
  signBoard(shop, [X0 + 0.9, X1 - 0.75, 10.5, 12.7], 0.5, SIGN, 0x54382a, { px: 78 });
  for (const x of [-20.6, -9.2]) {
    shadeLamp(shop, [x, 13, 1.55], 0.1, 0x3f5f52);
  }
}

/** 東牆，停車格裡離車門只有幾尺：下見板、琺瑯看板、上半截刷了漆的浪板。本地的 x 從街邊往後。 */
function slotWall(shop: ShowaShop): void {
  facing(shop, EAST, X1, 0, (east) => {
    const { parts, faces, low, rng, options } = east;
    const deep = -BACK;
    const line = (u: number): number => wallTop(ROOF, -u);
    const window: Opening = [11.9, 14.6, 7.7, 9.5];
    parts.stone.push(only(block(0, deep, 0, 0.62, -0.3, 0.03, 0x8d897e), 'front', 'up'));
    clapboards(east, [0.45, deep - 0.4, 0.62, 10.5], 0, { color: shade(BOARDS, 0.94) }, [window]);
    // 比前後兩面牆的角柱凸出一點點：同一個平面會閃。
    for (const u of [-0.02, deep - 0.42]) {
      parts.wood.push(timber([u, u + 0.45], [0.62, line(u + 0.2)], [-0.2, 0.065], FRAME, rng, 'front', 'left', 'right'));
    }
    parts.wood.push(timber([0.45, deep - 0.42], [10.5, 10.75], [0, 0.14], FRAME, rng, 'front', 'left', 'up', 'down'));
    // 上半截：兩層一張一張搭起來的浪板，漆褪了、下緣鏽。
    const ridge = -(ROOF.eaves[0] + ROOF.eaves[1]) / 2;
    parts.rust.push(
      ridged(upright(east, [0.45, deep - 0.42], 10.75, () => 15.9, 0, 2.6, TIN)),
      ridged(upright(east, [0.45, deep - 0.42], 15.8, line, 0.04, 2.6, shade(TIN, 1.05), ridge)),
    );
    // 高窗：木格子後面透著光的霧玻璃。
    parts.inside.push(frosted(east, window, -0.2, dim(FROST, 0.8 * powerOf(east))));
    parts.glass.push(panel(window[0], window[1], window[2], window[3], -0.16, 0xffffff));
    frame(east, window, 0.065, FRAME, 0.16, 0.3);
    lattice(east, window, -0.02, FRAME, 0.3);
    // 山牆頂的通風百葉。
    parts.wood.push(...spread(18.9, 20.1, low ? 2 : 5).map((y) => timber([ridge - 0.8, ridge + 0.8], [y, y + 0.12], [0.02, 0.14], FRAME, rng, 'front', 'up', 'down')));
    parts.wood.push(...[ridge - 0.9, ridge + 0.8].map((u) => timber([u, u + 0.1], [18.8, 20.35], [0, 0.17], FRAME, rng, 'front', 'left', 'right')));
    // 琺瑯看板釘在押縁上，離牆不到兩公分。
    for (const [u, y, size, paint] of [
      [4.8, 5.2, [2, 3], enamelPlate('牛乳', '#1f4a8a', '#fbf6ea', 21, { vertical: true })],
      [10.3, 4.6, [1.7, 3.4], enamelPlate('蚊とり線香', '#2f6a3a', '#fff0c4', 22, { vertical: true })],
    ] as const) {
      faces.push({ size, shape: flat(size, [u, y, 0.075]), paint, px: 96 });
    }
    // 進屋的電線：三顆白瓷的碍子、一根黑的管子。
    for (const u of low ? [] : [1.3, 1.75, 2.2]) {
      parts.enamel.push(turned([[0.1, 0], [0.13, 0.05], [0.07, 0.12], [0.12, 0.2], [0.02, 0.26]], u, 17.6, 0.2, 0xe4e0d2, 8));
    }
    parts.metal.push(pipe(
      low ? [[2.2, 17.5, 0.12], [2.2, 10.9, 0.12]] : [[1.3, 17.55, 0.2], [1.75, 17.45, 0.16], [2.2, 17.3, 0.12], [2.2, 10.9, 0.12]], 0.05, 0x2b2825,
      low ? 3 : 5, 'open',
    ));
    parts.stains.push(streaks(options.detail)(deep / 2, deep - 1, 10.4, 14, 3.4, 0.05, 71), damp(options.detail)(deep / 2, deep - 1, 0.62, 1.9, 9, 0.05, 72));
  });
}

/** 後牆，倒車時離鏡頭 18 ft：廚房的窗、後門、灶的煙囪、瓦斯桶、洗東西的水槽。本地的 x 是關卡的 −x。 */
function rearWall(shop: ShowaShop): void {
  facing(shop, Math.PI, 0, BACK, (rear) => {
    const { parts, low, rng, options } = rear;
    const [a, b] = [-X1, -X0];
    const top = wallTop(ROOF, BACK);
    const kitchen: Opening = [5.5, 10.1, 4.1, 6.9];
    const door: Opening = [11.4, 14.2, 0.35, 6.8];
    const bath: Opening = [17.4, 20.6, 5.6, 7.3];
    const upper: Opening = [6.6, 12, 13, 16.9];
    const small: Opening = [17.2, 20.6, 13.6, 16.6];
    parts.stone.push(
      only(block(a, b, 0, 0.6, -0.3, 0.05, 0x8a867b), 'front', 'up'),
      only(block(door[0] - 0.3, door[1] + 0.3, 0, 0.32, 0, 1.3, 0x98948a), 'front', 'up', 'left', 'right'),
    );
    clapboards(rear, [a + 0.4, b - 0.4, 0.6, 9.8], 0, { color: shade(BOARDS, 0.8) }, [kitchen, door, bath]);
    for (const x of [a, b - 0.42]) {
      parts.wood.push(timber([x, x + 0.42], [0.6, top], [-0.3, 0.07], FRAME, rng, 'front', 'left', 'right'));
    }
    parts.wood.push(timber([a, b], [9.8, 10.1], [0, 0.16], FRAME, rng, 'front', 'up', 'down'));
    // 樓上是浪板；窗洞的地方分四塊圍起來。
    for (const [x0, x1, y0, y1] of [
      [a + 0.42, upper[0], 10.1, top], [upper[1], small[0], 10.1, top], [small[1], b - 0.42, 10.1, top], [upper[0], upper[1], 10.1, upper[2]],
      [upper[0], upper[1], upper[3], top], [small[0], small[1], 10.1, small[2]], [small[0], small[1], small[3], top],
    ] as const) {
      parts.rust.push(ridged(upright(rear, [x0, x1], y0, () => y1, 0, 2.6, shade(TIN, 0.96))));
    }
    // 廚房的窗與後門：霧玻璃裡亮著燈，窗外一排木格子。
    for (const hole of [kitchen, bath]) {
      frame(rear, hole, 0.06, FRAME, 0.2, 0.4);
      parts.inside.push(frosted(rear, hole, -0.26, dim(FROST, (hole === kitchen ? 1.1 : 0.55) * powerOf(rear))));
      lights(rear, hole, -0.18, hole === kitchen ? [4, 2] : [3, 1], FRAME, 0.12);
    }
    lattice(rear, [bath[0], bath[1], bath[2], bath[3]], 0.02, FRAME, 0.32);
    frame(rear, door, 0.06, FRAME, 0.22, 0.5, false);
    slidingDoors(rear, door, -0.1, { leaves: 2, kick: 2.5, grid: [1, 3], color: 0x6a4c34, frosted: { top: 6.6, light: dim(FROST, 0.75) } });
    pentRoof(rear, [4.9, 15], { high: 8.7, foot: 7.85, out: 2.3, tin: 0x7f6a56, wood: FRAME });
    woodWindow(rear, 0.02, { hole: upper, life: 'curtain', leaves: 2, rows: 2, color: FRAME, rail: 1.3, hood: 1.5, bright: 0.85 });
    woodWindow(rear, 0.02, { hole: small, life: 'dark', leaves: 2, rows: 2, color: FRAME, hood: 1.2 });

    // 灶的煙囪：一節一節的鐵皮管，頂上是丁字的帽子。
    const flue = 0x8b8780;
    parts.metal.push(pipe(
      low ? [[22.9, 6.4, 0], [22.9, 6.6, 0.7], [22.9, 17.2, 0.7]] : [[22.9, 6.2, 0], [22.9, 6.2, 0.5], [22.9, 6.35, 0.66], [22.9, 6.6, 0.7], [22.9, 17.2, 0.7]],
      0.22, flue, low ? 5 : 10, 'open',
    ));
    parts.metal.push(pipe([[22.15, 17.3, 0.7], [23.65, 17.3, 0.7]], 0.23, shade(flue, 0.9), low ? 5 : 10, 'open'));
    for (const y of low ? [] : [8.5, 10.6, 12.7, 14.8]) {
      parts.metal.push(
        turned([[0.24, 0], [0.24, 0.1]], 22.9, y, 0.7, shade(flue, 0.75), 10),
        only(bar([22.9, y + 0.05, 0], [22.9, y + 0.05, 0.5], 0.06, 0x57534c), 'left', 'right', 'up', 'down'),
      );
    }
    // 兩支瓦斯桶與鍊子、調壓器。
    for (const [x, tone] of [[15.7, 0x9a9e98], [16.85, 0x8c908a]] as const) {
      parts.metal.push(
        lathe(low, [[0.44, 0.08], [0.49, 0.16], [0.49, 2.5], [0.36, 2.86], [0.14, 2.96], [0.14, 3.02]], x, 0, 0.75, tone, 14),
        lathe(low, [[0.22, 2.95], [0.22, 3.28]], x, 0, 0.75, shade(tone, 0.8), 10),
      );
    }
    parts.metal.push(
      only(block(14.9, 17.7, 1.7, 1.76, 1.2, 1.26, 0x6c6a64), 'front', 'up'),
      pipe(low ? [[16.85, 3.1, 0.75], [16.2, 5.2, 0.1]] : [[16.85, 3.1, 0.75], [16.7, 3.7, 0.5], [16.3, 3.9, 0.2], [16.25, 5.2, 0.1]], 0.04, 0x5b2a22, 4, 'open'),
    );
    parts.metal.push(...[[15.9, 16.6, 5.2, 6.2]].map(([x0 = 0, x1 = 0, y0 = 0, y1 = 0]) => only(
      block(x0, x1, y0, y1, 0.05, 0.5, 0xa9a79c), 'front', 'left', 'right', 'up', 'down',
    )));
    // 水泥的水槽、水龍頭、鋁盆；旁邊疊著洗好的豆腐箱。
    parts.stone.push(only(block(6, 9.4, 0, 2.3, 0.1, 1.9, 0xa19d92), 'front', 'left', 'right'), only(block(6, 9.4, 2.3, 2.4, 0.1, 1.9, 0xaaa69a), 'front', 'up', 'left', 'right'));
    parts.trim.push(polygons([[6.35, 9.05]].map(([x0 = 0, x1 = 0]) => quad(x0, x1, -1.7, -0.3, 0)), 0x3c4240).rotateX(-Math.PI / 2).translate(0, 2.42, 0));
    parts.metal.push(
      pipe([[7.7, 2.3, 0.15], [7.7, 3.5, 0.15], [7.7, 3.6, 0.4], [7.7, 3.4, 0.62]], 0.05, 0xa8a294, low ? 3 : 6, 'open'),
      lathe(low, [[0.72, 0], [0.9, 0.42], [0.94, 0.42], [0.76, 0]], 8.2, 2.42, 1.05, 0xb9bdba, 16),
    );
    for (let index = 0; index < 5; index += 1) {
      const [y, off] = [0.05 + index * 0.6, 0.14 * (rng() - 0.5)];
      parts.wood.push(timber([18.6 + off, 20.9 + off], [y, y + 0.56], [0.3, 1.8], 0xa98254, rng, 'front', 'left', 'right', 'up'));
    }
    for (const [x, tone] of [[10.7, 0x3a6a9c], [21.7, 0x7d8a86]] as const) {
      parts.trim.push(lathe(low, [[0.38, 0], [0.5, 0.95], [0.53, 0.95], [0.53, 1.02], [0.44, 1.02], [0.36, 0.3]], x, 0, 0.85, tone, 14));
    }
    // 電錶與沿著牆往上的管線。
    parts.metal.push(
      only(block(14.75, 15.45, 6.6, 7.6, 0.02, 0.4, 0x8d8f8a), 'front', 'left', 'right', 'up', 'down'),
      pipe([[15.1, 7.6, 0.14], [15.1, 11.8, 0.14]], 0.05, 0x5d5a52, low ? 3 : 5, 'open'),
    );
    parts.glass.push(turned([[0.25, 0], [0.25, 0.2], [0.02, 0.22]], 0, 0, 0, 0xffffff, 8).rotateX(Math.PI / 2).translate(15.1, 7.15, 0.4));
    rainPipe(rear, [[b - 0.7, 18.75, 1.95], [b - 0.7, 18.2, 1.5], [b - 0.7, 17.4, 0.2], [b - 0.7, 0.3, 0.2]], 0x77705f);
    parts.stains.push(streaks(options.detail)((a + b) / 2, b - a - 1, 9.8, 16, 4, 0.05, 81), damp(options.detail)((a + b) / 2, b - a - 1, 0.6, 1.8, 10, 0.06, 82));
    parts.metal.push(only(bar([5.6, 12.4, 1.75], [13.4, 12.4, 1.75], 0.07, 0xb9b19a), 'left', 'right', 'up', 'down', 'front'));
    if (!low) {
      handrail(rear, [16.9, 20.9], [13.3, 14.6], 0, 0.5, FRAME);
    }
  });
}

function build(shop: ShowaShop): void {
  const { parts, faces, options } = shop;
  groundFloor(shop);
  shopRoom(shop);
  upperFloor(shop);
  slotWall(shop);
  rearWall(shop);
  tiledRoof(shop, ROOF);
  parts.stucco.push(gableEnd(ROOF, X0 + 0.02, -1, 0, 0x9a8a72));
  rainPipe(shop, [[X0 + 0.45, 18.75, 2.3], [X0 + 0.45, 18.2, 1.7], [X0 + 0.45, 17.3, 0.2], [X0 + 0.45, 10.6, 0.2], [X0 + 0.45, 10.3, 0.7]], 0x77705f);
  eaveGutter(shop, [X0 + 0.1, X1 - 0.1], 8.74, 2.62, 0x6d6a5c);
  antenna(shop, [-9.5, roofAt(ROOF, -9.7), -9.7], 5.4, 20);
  lantern(parts, faces, [-24.54, 8.35, 0.95], { radius: 0.55, height: 1.55, paint: lanternPaint('豆腐', '#f7ead0', '#26201a'), glow: 1.25, facingDeg: 135 }, options.detail);
  parts.metal.push(panel(-24.55, -24.53, 8.35, 9.4, 0.95, 0x2b2622));
}

const WARM = 0xffbd78;
const TOFU_LIGHTS: readonly LightPanel[] = [
  { at: [-20.9, 5, 0.4], facing: 180, size: [8.4, 4.2], color: WARM, strength: 0.95 },
  { at: [-13.1, 3.6, 0.4], facing: 180, size: [5.4, 5], color: WARM, strength: 0.8 },
  { at: [-7.1, 5, 0.4], facing: 180, size: [5, 4.2], color: WARM, strength: 0.7 },
  { at: [-24.54, 7.4, 0.95], facing: 'all', size: [0.9, 1.4], color: 0xffd3a0, strength: 0.42 },
  ...[-20.6, -9.2].map((x): LightPanel => ({ at: [x, 12.75, 1.55], facing: 'down', size: [0.9, 0.9], color: 0xffc27c, strength: 0.4, focus: 1.6 })),
  { at: [-20.1, 15.4, 0.7], facing: 180, size: [7, 4], color: 0xffb468, strength: 0.55 },
  { at: [-9.6, 15.4, 0.7], facing: 180, size: [7, 4], color: 0xffb468, strength: 0.4 },
  { at: [X1 + 0.35, 8.6, -13.2], facing: 90, size: [2.6, 1.8], color: WARM, strength: 0.32 },
  { at: [-7.8, 5.5, BACK - 0.5], facing: 0, size: [4.4, 2.8], color: WARM, strength: 0.6 },
  { at: [-12.8, 5, BACK - 0.5], facing: 0, size: [2.6, 3.6], color: WARM, strength: 0.4 },
];

const MASS: BuildingBlock = { x0: X0, x1: X1, front: 0, back: BACK, top: roofAt(ROOF, -9.7) };
export const TOFU: ShowaHouse = { build, blocks: [MASS], lights: TOFU_LIGHTS, solids: [MASS] };
