// 停車場盡頭的一排店面（第 1 關）：左邊紅磚的五金行、中間的超市、右邊的洗衣店與咖啡館。全部用程式組出來，
// 依材質合併成一種一個網格，顏色在頂點上。玻璃後面的店內在 storefrontInterior.ts。
// 單位是英尺，最後整組換成公尺。本地座標：正面的外緣是 z = 0、朝 +Z（停車場）；x 往看的人的右手邊，原點在整排的中點；
// y = 0 是店前走道的頂面。除了雨遮（最多伸出 6 ft、底面離地 9 ft 以上）與招牌（最多 1 ft），牆上的東西都不超過 z = 0。
// 走道由關卡鋪：牆、門與櫥窗退在 z = 0 後面最多 3 ft，走道要鋪到那裡；店前的擺設都在 z = 3 ft 以內。
import { BoxGeometry, Color, Group, Vector3, type BufferGeometry } from 'three';
import { createRng, type Rng } from '../core/rng';
import { ftToM } from '../core/units';
import { signText } from '../level/environmentSigns';
import type { VehicleDetail } from '../render/quality';
import { poster } from './interiorKit';
import { createBinGeometry, tinted } from './lotProps';
import { shoppingCartParts } from './obstacleMeshes';
import { bar, block, only } from './partShapes';
import { lettering } from './signLetters';
import { cafeInterior, hardwareInterior, laundryInterior, marketInterior } from './storefrontInterior';
import {
  addressPlate,
  airConditioner,
  ALUMINIUM,
  assembleBuilding,
  awning,
  bench,
  cafeTable,
  createParts,
  DARK_STEEL,
  disc,
  downspout,
  electricalBox,
  flatCanopy,
  glassDoor,
  glazing,
  gooseneck,
  hoseBib,
  joint,
  louver,
  MEMBRANE,
  newspaperBox,
  panel,
  pottedShrub,
  roofVent,
  shell,
  signBoard,
  skylight,
  stain,
  stoneBase,
  tube,
  wall,
  type BuildingOptions,
  type Opening,
  type Parts,
} from './storefrontKit';
import { polygons, shade } from './victorianHouse';

/** 每一棟往後多深，以及三棟的範圍與高度（擋鏡頭的方塊也用這張表）。 */
const DEPTH_FT = 45;
const HARDWARE = { x0: -103.5, x1: -34.5, top: 19, deck: 16 } as const;
const MARKET = { x0: -34.5, x1: 34.5, top: 21, deck: 18 } as const;
const TENANTS = { x0: 34.5, x1: 103.5, top: 17.5, deck: 14.8 } as const;
/** 超市中間高起來的那一段。 */
const RAISED = { half: 18.5, top: 26, deck: 23.4, back: -14 } as const;

/** 雨遮的範圍：底下的牆與東西照到的天光比較少（shadeUnderCovers）。 */
const COVERS = [
  { x0: -85.4, x1: -36, y: 10.2 },
  { x0: -30.6, x1: -18.5, y: 10 },
  { x0: -16.4, x1: 16.4, y: 10.2 },
  { x0: 18.5, x1: 33, y: 10 },
  { x0: 36.6, x1: 67.4, y: 9.7 },
  { x0: 71.2, x1: 101.8, y: 9.9 },
] as const;

// ── 三棟建築 ─────────────────────────────────────────────────────────────

const MARKET_STUCCO = 0xd2c5ae;
const MARKET_TRIM = 0xc0b199;
const MARKET_STONE = 0x877862;
const MARKET_RED = 0x7a0f15;
const BRONZE = 0x3f362f;

/** 超市：中間高起來的門面、兩翼、紅色雨遮、整面的玻璃與內縮的自動門。 */
function market(parts: Parts, lampsLit: boolean, detail: VehicleDetail): void {
  const rng = createRng(0x3a71);
  const wingZ = -1.5;
  const { half, top, deck, back } = RAISED;
  shell(parts, parts.stucco, {
    ...MARKET,
    back: -DEPTH_FT,
    front: wingZ,
    base: 0,
    color: MARKET_STUCCO,
    cap: { height: 0.5, out: 0.45, color: 0x5b5047 },
  });
  shell(parts, parts.stucco, {
    x0: -half,
    x1: half,
    back,
    front: -0.9,
    base: MARKET.deck,
    top,
    deck,
    color: MARKET_STUCCO,
    cap: { height: 0.45, out: 0.9, color: 0x5b5047 },
  });

  // 兩翼：窗下的石牆腳、分割縫、尾端的壁柱、窗上一片紅色的窄雨遮。
  for (const { x0, x1, open } of [
    { x0: -34.5, x1: -half, open: [-27.4, -20.2, 2.9, 9.7] },
    { x0: half, x1: 34.5, open: [20.2, 31.6, 2.9, 9.7] },
  ] as const) {
    const [left, right, sill, head] = open;
    const outer = x0 < 0 ? x0 : x1 - 2.2;
    const middle = (x0 + x1) / 2;
    parts.stucco.push(
      wall([x0, x1, 0, 20.5], wingZ, MARKET_STUCCO, [open]),
      only(block(outer, outer + 2.2, 2.9, 10, wingZ, -0.95, MARKET_TRIM), 'front', 'left', 'right'),
      only(block(outer, outer + 2.2, 10, 19.6, wingZ, -0.95, MARKET_TRIM), 'front', 'left', 'right'),
      only(block(x0, x1, 19.6, 20.5, wingZ, -1.2, MARKET_TRIM), 'front', 'down'),
      joint(x0, x1, 12.6, 12.72, wingZ, MARKET_STUCCO),
      joint(x0, x1, 16.2, 16.28, wingZ, MARKET_STUCCO),
      joint(middle - 0.04, middle + 0.04, 12.7, 19.6, wingZ, MARKET_STUCCO),
    );
    parts.stone.push(
      ...stoneBase([x0, x1, 2.7], wingZ - 0.2, -1.15, MARKET_STONE, detail, rng),
      ...stoneBase([outer - 0.1, outer + 2.3, 2.7], wingZ - 0.2, -0.75, MARKET_STONE, detail, rng),
      only(block(x0, x1, 2.7, 2.92, wingZ - 0.4, -1.02, 0xb7ab96), 'front', 'up', 'down'),
      only(block(outer - 0.15, outer + 2.35, 2.7, 2.92, wingZ - 0.4, -0.65, 0xb7ab96), 'front', 'up', 'down', 'left', 'right'),
    );
    const count = Math.round((right - left) / 3.7);
    glazing(
      parts,
      -2.5,
      Array.from({ length: count + 1 }, (_, index) => left + 0.1 + ((right - left - 0.2) * index) / count),
      [sill + 0.1, 7.7, head - 0.1],
      ALUMINIUM,
    );
    flatCanopy(parts, x0 < 0 ? [-30.4, -half] : [half, 32.9], [10, 10.6], [wingZ, 1.6], MARKET_RED, 0xcfc6b4, lampsLit, detail);
    parts.stains.push(
      stain((left + right) / 2, right - left, sill - 0.2, 5, 1.8, -1.15, 210 + Math.round(x0)),
      stain(middle, 15, 19.5, 9, 3.6, wingZ, 310 + Math.round(x0)),
    );
  }

  // 中間：兩根大壁柱、門楣以上的牆、兩階的檐口。
  const inner = 14.6;
  for (const [a, b] of [[-half, -inner], [inner, half]] as const) {
    parts.stucco.push(
      only(block(a, b, 4.3, 10.2, -3.4, -0.5, MARKET_STUCCO), 'front', 'left', 'right'),
      only(block(a, b, 10.2, 24.2, -3.4, -0.5, MARKET_STUCCO), 'front', 'left', 'right'),
      joint(a, b, 12.3, 12.42, -0.5, MARKET_STUCCO),
    );
    parts.stone.push(
      ...stoneBase([a - 0.12, b + 0.12, 4.1], -3.5, -0.32, MARKET_STONE, detail, rng),
      only(block(a - 0.2, b + 0.2, 4.1, 4.34, -3.55, -0.2, 0xb7ab96), 'front', 'up', 'down', 'left', 'right'),
    );
    parts.stains.push(stain((a + b) / 2, 3.4, 24, 5, 5, -0.5, 77 + Math.round(a)));
  }
  parts.stucco.push(
    only(block(-inner, inner, 10.2, 24.2, -3.2, -0.9, MARKET_STUCCO), 'front', 'down'),
    only(block(-half - 0.15, half + 0.15, 24.2, 24.7, -3.2, -0.3, MARKET_TRIM), 'front', 'down', 'left', 'right'),
    only(block(-half - 0.3, half + 0.3, 24.7, 25.55, -3.2, -0.1, MARKET_TRIM), 'front', 'down', 'left', 'right'),
  );
  flatCanopy(parts, [-16.4, 16.4], [10.2, 11.6], [-0.9, 5], MARKET_RED, 0xd9d2c2, lampsLit, detail);

  // 招牌：深色的面板佔滿兩根壁柱之間，兩行字。
  const [sign0, sign1] = [12.9, 22.8];
  parts.matte.push(panel(-14.3, 14.3, sign0, sign1, -0.55, 0x2f1c13));
  for (let y = sign0 + 1.65; y < sign1 - 0.5; y += 1.65) {
    parts.matte.push(panel(-14.3, 14.3, y, y + 0.05, -0.54, 0x160c08));
  }
  for (const [a, b, c, d] of [
    [-14.55, 14.55, sign0 - 0.22, sign0],
    [-14.55, 14.55, sign1, sign1 + 0.22],
    [-14.55, -14.3, sign0, sign1],
    [14.3, 14.55, sign0, sign1],
  ] as const) {
    parts.trim.push(only(block(a, b, c, d, -0.9, -0.4, 0x7a6a56), 'front', 'up', 'down', 'left', 'right'));
  }
  const name = signText('open_lot', 'MAPLE HOLLOW MARKET');
  const split = name.lastIndexOf(' ');
  const letters = { x: 0, z: -0.55, depth: 0.32, color: 0xf4efe2 };
  parts.letters.push(
    lettering(name.slice(0, split), { ...letters, y: 18.35, height: 2.8 }, detail),
    lettering(name.slice(split + 1), { ...letters, y: 14.55, height: 2.2, tracking: 0.42 }, detail),
  );
  for (const side of [-1, 1]) {
    parts.trim.push(only(block(side * 10.5 - 1.9, side * 10.5 + 1.9, 15.52, 15.76, -0.55, -0.4, 0xa81e24), 'front', 'up', 'down', 'left', 'right'));
  }
  for (const x of [-10.5, -3.5, 3.5, 10.5]) {
    gooseneck(parts, x, 23.4, -0.9, lampsLit, detail);
  }

  // 整面的玻璃：直框、門楣上的氣窗分得比較密；右邊是內縮的自動門。
  const [glassZ, doorZ] = [-2.6, -6];
  const [door0, door1] = [6, 14];
  const low = 0.42;
  const transoms = detail === 'low' ? 5 : 15;
  glazing(parts, glassZ, [-14.5, -10.4, -6.3, -2.2, 1.9, door0], [low, 8.1], ALUMINIUM);
  glazing(parts, glassZ, [door1, 14.5], [low, 8.1], ALUMINIUM);
  glazing(parts, glassZ, Array.from({ length: transoms }, (_, index) => -14.5 + (29 * index) / (transoms - 1)), [8.1, 10.1], ALUMINIUM);
  parts.trim.push(
    only(block(-14.6, door0, 0, low, glassZ - 0.24, glassZ + 0.24, shade(ALUMINIUM, 0.7)), 'front', 'up', 'right'),
    only(block(door0, door1, 8.1, 8.9, glassZ - 0.3, glassZ + 0.3, BRONZE), 'front', 'down'),
    only(block(9.4, 10.6, 8.3, 8.6, glassZ + 0.3, glassZ + 0.42, 0x141414), 'front', 'down'),
  );
  parts.matte.push(
    only(block(door0, door1, 0, 0.05, doorZ, glassZ + 1.4, 0x2b2825), 'up', 'front'),
    only(block(door0, door1, 8.1, 8.2, doorZ, glassZ, 0x3a342f), 'down'),
  );
  for (const x of [door0, door1]) {
    // 兩側的玻璃朝門口裡面。
    const corners = [new Vector3(x, 0, doorZ), new Vector3(x, 0, glassZ), new Vector3(x, 8.1, glassZ), new Vector3(x, 8.1, doorZ)];
    parts.glass.push(polygons([x === door1 ? corners : corners.reverse()], 0xffffff));
    const side = x === door1 ? 'left' : 'right';
    parts.trim.push(
      only(block(x - 0.1, x + 0.1, 0, 8.1, doorZ - 0.1, doorZ + 0.1, BRONZE), 'front', side),
      only(block(x - 0.08, x + 0.08, 0, 1, doorZ, glassZ, BRONZE), side, 'up'),
      only(block(x - 0.08, x + 0.08, 4, 4.3, doorZ, glassZ, BRONZE), side),
    );
  }
  for (const [a, b, handle] of [[6.1, 8, 7.8], [8, 9.98, 9.8], [10.02, 12, 10.2], [12, 13.9, 12.2]] as const) {
    glassDoor(parts, a, b, 7.9, doorZ, BRONZE, handle);
  }
  // 門後再一層玻璃：內縮的門口看起來比旁邊的櫥窗暗。
  parts.glass.push(panel(door0, door1, 0, 7.9, doorZ - 0.3, 0xffffff));
  parts.stone.push(only(block(-inner, inner, -0.02, 0.06, -3, -0.4, 0x9b9486), 'up', 'front'));
  parts.inside.push(
    ...poster(-12.5, 2.6, glassZ - 0.12, 2.2, [0xeee4cc, 0x9c1c22, 0xe0a832], 0.12),
    ...poster(-8.4, 2.2, glassZ - 0.12, 2.5, [0xb8261f, 0xf0e2bc, 0xf0c04a], 0.45),
    ...poster(3.9, 2.4, glassZ - 0.12, 2.3, [0x2f6242, 0xeee4cc, 0xe9dfc6], 0.7),
    ...poster(29.7, 3.7, -2.62, 2, [0xe2b23c, 0x7c1c18, 0xf6efdc], 0.3),
  );

  downspout(parts, -19.3, wingZ, 19, 0x8d8068, detail);
  downspout(parts, 19.3, wingZ, 19, 0x8d8068, detail);
  hoseBib(parts, -33.4, -0.75);
  electricalBox(parts, -31.4, 7.2, wingZ, 9.6);
  louver(parts, -26, 17, wingZ, 2.4, 1.4, 0xb5a88e, detail);
  louver(parts, 26, 17, wingZ, 2.4, 1.4, 0xb5a88e, detail);
  addressPlate(parts, 16.5, 7.6, -0.5);
}

const BRICK = 0x844a30;
const BRICK_DARK = 0x6c3823;
const SILL = 0xa89f8f;

/** 五金行：紅磚、磚柱分成四格、深色鋼窗、捲門、平的鐵雨遮、磚砌的檐口。 */
function hardware(parts: Parts, lampsLit: boolean, detail: VehicleDetail): void {
  const rng = createRng(0x9b1c);
  const wallZ = -1.05;
  const { x0, x1 } = HARDWARE;
  shell(parts, parts.brick, {
    ...HARDWARE,
    back: -DEPTH_FT,
    front: wallZ,
    base: 0,
    color: BRICK,
    cap: { height: 0.42, out: 1.05, color: 0x8f8778 },
  });
  const roll: Opening = [-100.4, -90, 0, 10];
  const left: Opening = [-83.8, -71.4, 2.4, 9.8];
  const entry: Opening = [-66.4, -54.2, 0, 9.8];
  const right: Opening = [-49.4, -37, 2.4, 9.8];
  parts.brick.push(wall([x0, x1, 0, 18.6], wallZ, BRICK, [roll, left, entry, right], 1.1));

  // 磚柱與檐口：一階一階往外挑，最上面一排磚齒。
  for (const [a, b] of [[-103.5, -101.6], [-87.6, -85.4], [-70, -67.8], [-52.8, -50.6], [-36.4, -34.5]] as const) {
    parts.brick.push(
      only(block(a, b, 0, 10.2, wallZ, -0.62, BRICK_DARK), 'front', 'left', 'right'),
      only(block(a, b, 10.2, 16.4, wallZ, -0.62, BRICK_DARK), 'front', 'left', 'right'),
    );
    parts.stone.push(only(block(Math.max(x0, a - 0.08), Math.min(x1, b + 0.08), 0, 1.1, wallZ, -0.52, SILL), 'front', 'left', 'right', 'up'));
  }
  for (const [y0, y1, z] of [[16.4, 16.75, -0.72], [16.75, 17.1, -0.56], [17.7, 18.6, -0.3]] as const) {
    parts.brick.push(only(block(x0, x1, y0, y1, wallZ, z, BRICK_DARK), 'front', 'down', 'left', 'right'));
  }
  for (let x = x0 + 0.3; detail === 'high' && x < x1 - 0.52; x += 1.05) {
    parts.brick.push(only(block(x, x + 0.52, 17.1, 17.7, wallZ, -0.42, BRICK), 'front', 'left', 'right'));
  }
  // 開口上方一排立著砌的磚。
  for (const [a, b, , head] of [roll, left, entry, right]) {
    parts.stone.push(only(block(a - 0.5, b + 0.5, head, head + 0.72, wallZ, wallZ + 0.03, 0x5b4a40), 'front'));
    for (let x = a - 0.5; detail === 'high' && x < b + 0.45; x += 0.235) {
      parts.stone.push(only(block(x + 0.015, x + 0.22, head + 0.01, head + 0.7, wallZ, wallZ + 0.08, shade(BRICK, 0.9 + 0.35 * rng())), 'front', 'down'));
    }
  }

  // 窗：水泥窗台、鋼窗的細格子。
  for (const [a, b, sill, head] of [left, right]) {
    parts.stone.push(only(block(a - 0.4, b + 0.4, sill - 0.35, sill + 0.05, wallZ - 1.1, wallZ + 0.3, SILL), 'front', 'up', 'down', 'left', 'right'));
    steelWindow(parts, a, b, sill, head, detail);
    parts.stains.push(stain((a + b) / 2, b - a, sill - 0.3, 7, 2.2, wallZ, 800 + Math.round(a)));
  }
  const [entry0, entry1, , entryHead] = entry;
  const jamb = -60.8;
  steelWindow(parts, entry0, jamb, 2.4, entryHead, detail);
  parts.brick.push(only(block(entry0, jamb, 0, 2.2, wallZ - 1, wallZ - 0.35, BRICK_DARK), 'front', 'right'));
  parts.stone.push(
    only(block(entry0, jamb + 0.1, 2.2, 2.42, wallZ - 1, wallZ - 0.2, SILL), 'front', 'up', 'right'),
    only(block(jamb, entry1, -0.02, 0.09, -2.4, -0.7, 0x8f897d), 'front', 'up'),
  );
  glazing(parts, -2.05, [jamb + 0.1, -57.45, entry1 - 0.1], [7.6, entryHead - 0.1], DARK_STEEL, 0.22);
  parts.trim.push(only(block(jamb - 0.1, jamb + 0.2, 0, entryHead, -2.3, -1.75, DARK_STEEL), 'front', 'left', 'right'));
  glassDoor(parts, -60.5, -57.5, 7.5, -2.05, DARK_STEEL, -57.95);
  glassDoor(parts, -57.4, -54.4, 7.5, -2.05, DARK_STEEL, -56.95);

  // 捲門：一節一節的門片（上半朝下、下半朝上，才有明暗），兩側滑軌與底條。
  const [roll0, roll1, , rollHead] = roll;
  const slats = detail === 'low' ? 14 : 24;
  const step = (rollHead - 0.3) / slats;
  const slatFaces: Vector3[][] = [];
  for (let slat = 0; slat < slats; slat += 1) {
    const bottom = 0.3 + slat * step;
    const strip = (y0: number, z0: number, y1: number, z1: number): Vector3[] => [
      new Vector3(roll0, y0, z0),
      new Vector3(roll1, y0, z0),
      new Vector3(roll1, y1, z1),
      new Vector3(roll0, y1, z1),
    ];
    slatFaces.push(strip(bottom, -2.06, bottom + step * 0.6, -2), strip(bottom + step * 0.6, -2, bottom + step, -2.06));
  }
  parts.metal.push(
    polygons(slatFaces, 0x7d8482),
    only(block(roll0, roll1, 0, 0.32, -2.12, -1.9, 0x4b5355), 'front', 'up'),
    only(block(roll0, roll0 + 0.3, 0, rollHead, -2.1, -1.75, DARK_STEEL), 'front', 'right'),
    only(block(roll1 - 0.3, roll1, 0, rollHead, -2.1, -1.75, DARK_STEEL), 'front', 'left'),
    only(block(roll0, roll1, rollHead - 0.8, rollHead, -2.1, -1.6, 0x545c5e), 'front', 'down'),
    only(block(-95.6, -94.8, 1.1, 1.25, -1.98, -1.85, 0x1e2021), 'front', 'up', 'down'),
  );
  // 門兩側防撞的矮鋼柱（黃色），貼著牆。
  for (const x of [-100.9, -89.5]) {
    parts.metal.push(tube(0.26, 0.26, 3.2, x, 0, -0.34, 0xc0922a, 10), disc(0.26, x, 3.2, -0.34, 0xc0922a, 10));
  }

  flatCanopy(parts, [-85.4, -36], [10.2, 10.85], [wallZ, 4.4], 0x2b3032, 0x5b6164, lampsLit, detail);
  if (detail === 'high') {
    // 拉住雨遮的斜桿。
    for (const x of [-84, -77.4, -43.6, -37.4]) {
      parts.trim.push(
        only(bar([x, 10.85, 3.9], [x, 15.6, -0.7], 0.12, DARK_STEEL), 'left', 'right', 'up', 'down'),
        only(block(x - 0.25, x + 0.25, 15.3, 15.9, wallZ, -0.62, DARK_STEEL), 'front', 'left', 'right', 'up'),
      );
    }
  }
  signBoard(
    parts,
    {
      text: signText('open_lot', "HANK'S HARDWARE"),
      x0: -74.6,
      x1: -46.4,
      y0: 11.9,
      y1: 15.5,
      z: 0.05,
      board: 0x1d2224,
      frame: 0xa87c34,
      color: 0xecd7a6,
      letterFt: 2.25,
      lamps: 5,
    },
    lampsLit,
    detail,
  );
  gooseneck(parts, -95.2, 11.6, wallZ, lampsLit, detail);
  louver(parts, -95.2, 13.6, wallZ, 3.2, 1.8, 0x6b6f6e, detail);
  downspout(parts, -86.5, -0.62, 16.2, 0x4a4f50, detail);
  downspout(parts, -35.4, -0.62, 16.2, 0x4a4f50, detail);
  electricalBox(parts, -88.7, 4.2, wallZ, 9.8);
  addressPlate(parts, -51.7, 7.2, -0.62);
  parts.stains.push(stain(-94, 18, 16.3, 11, 3.6, wallZ, 91), stain(-60, 46, 16.3, 20, 1.2, wallZ, 92));
}

/** 鋼窗：細的格子，外框與中柱較粗。 */
function steelWindow(parts: Parts, x0: number, x1: number, y0: number, y1: number, detail: VehicleDetail): void {
  const columns = Math.max(2, Math.round((x1 - x0) / (detail === 'low' ? 3 : 1.75)));
  const rows = detail === 'low' ? 2 : 4;
  const xs = Array.from({ length: columns + 1 }, (_, index) => x0 + ((x1 - x0) * index) / columns);
  const ys = Array.from({ length: rows + 1 }, (_, index) => y0 + ((y1 - y0) * index) / rows);
  glazing(parts, -2.05, xs, ys, DARK_STEEL, 0.11, 0.24);
  for (const x of [x0 + 0.1, (x0 + x1) / 2, x1 - 0.1]) {
    parts.trim.push(only(block(x - 0.12, x + 0.12, y0, y1, -2.25, -1.85, DARK_STEEL), 'front', 'left', 'right'));
  }
  for (const y of [y0 + 0.05, y1 - 0.25]) {
    parts.trim.push(only(block(x0, x1, y, y + 0.22, -2.24, -1.86, DARK_STEEL), 'front', 'up', 'down'));
  }
}

const TENANT_STUCCO = 0x99a08c;
const TENANT_TRIM = 0xd0cfbf;

/** 洗衣店與咖啡館：同一棟較矮的粉刷牆，左邊白鋁框與平雨遮，右邊藍色布雨棚。 */
function tenants(parts: Parts, lampsLit: boolean, detail: VehicleDetail): void {
  const wallZ = -1.1;
  const { x0, x1 } = TENANTS;
  shell(parts, parts.stucco, {
    ...TENANTS,
    back: -DEPTH_FT,
    front: wallZ,
    base: 0,
    color: TENANT_STUCCO,
    cap: { height: 0.4, out: 1.1, color: 0x626860 },
  });
  const laundry: Opening = [37.2, 66.8, 0, 9.5];
  const cafe: Opening = [71.6, 101.4, 0, 9.5];
  parts.stucco.push(
    wall([x0, x1, 0, 17.1], wallZ, TENANT_STUCCO, [laundry, cafe]),
    only(block(x0, x1, 15.9, 16.4, wallZ, -0.75, TENANT_TRIM), 'front', 'down', 'left', 'right'),
    only(block(x0, x1, 16.4, 17.1, wallZ, -0.4, TENANT_TRIM), 'front', 'down', 'left', 'right'),
    ...[52, 86.5].map((x) => joint(x - 0.04, x + 0.04, 11, 15.9, wallZ, TENANT_STUCCO)),
  );
  for (const [a, b] of [[34.5, 36.7], [67.3, 71.1], [101.9, 103.5]] as const) {
    parts.stucco.push(
      only(block(a, b, 0.9, 9.7, wallZ, -0.7, TENANT_TRIM), 'front', 'left', 'right'),
      only(block(a, b, 9.7, 15.9, wallZ, -0.7, TENANT_TRIM), 'front', 'left', 'right'),
    );
    parts.stone.push(only(block(a, b, 0, 0.95, wallZ, -0.6, 0x7d7b72), 'front', 'left', 'right', 'up'));
  }

  // 洗衣店：白色磁磚的窗台、鋁框、雙扇門。
  const glassZ = -2.2;
  const white = 0xcfd2cc;
  const [wash0, wash1, , washHead] = laundry;
  const [washDoor0, washDoor1] = [57, 63.4];
  for (const [a, b] of [[wash0, washDoor0], [washDoor1, wash1]] as const) {
    parts.matte.push(
      only(block(a, b, 0, 1.7, glassZ - 0.4, wallZ - 0.4, 0xd6dcd6), 'front', 'up', 'left', 'right'),
      panel(a, b, 1.3, 1.5, wallZ - 0.38, 0x2c8a92),
    );
    // 磁磚的縫。
    for (let x = a + 1; detail === 'high' && x < b - 0.4; x += 1) {
      parts.matte.push(panel(x - 0.015, x + 0.015, 0, 1.3, wallZ - 0.385, 0x9aa39e));
    }
  }
  glazing(parts, glassZ, [37.3, 42.2, 47.1, 52, washDoor0], [1.75, 7.6, washHead - 0.1], white);
  glazing(parts, glassZ, [washDoor1, wash1 - 0.1], [1.75, 7.6, washHead - 0.1], white);
  glazing(parts, glassZ, [washDoor0, 60.2, washDoor1], [7.6, washHead - 0.1], white);
  glassDoor(parts, washDoor0 + 0.1, 60.15, 7.5, glassZ, white, 59.7);
  glassDoor(parts, 60.25, washDoor1 - 0.1, 7.5, glassZ, white, 60.7);
  parts.stone.push(only(block(washDoor0, washDoor1, -0.02, 0.08, glassZ - 0.3, wallZ + 0.2, 0x8f897d), 'front', 'up'));
  parts.inside.push(...poster(39.7, 2.8, glassZ - 0.12, 1.8, [0x2c8a92, 0xf2f2ea, 0xf0c04a], 0.85));
  flatCanopy(parts, [36.6, 67.4], [9.7, 10.2], [wallZ, 3], 0xc9cdc6, 0xdededa, lampsLit, detail);
  signBoard(
    parts,
    {
      text: signText('open_lot', 'SUDS LAUNDROMAT'),
      x0: 40.4,
      x1: 63.6,
      y0: 11.4,
      y1: 14.6,
      z: -0.35,
      board: 0x17606a,
      frame: 0xd9dbd2,
      color: 0xf4f3ea,
      letterFt: 1.85,
      lamps: 4,
    },
    lampsLit,
    detail,
  );

  // 咖啡館：深藍的木窗台、門、布雨棚。
  const navy = 0x213c54;
  const [cafe0, cafe1, , cafeHead] = cafe;
  const [cafeDoor0, cafeDoor1] = [84.2, 88.8];
  for (const [a, b] of [[cafe0, cafeDoor0], [cafeDoor1, cafe1]] as const) {
    const width = (b - a) / 4;
    parts.matte.push(
      only(block(a, b, 0, 2, glassZ - 0.4, wallZ - 0.4, navy), 'front', 'left', 'right'),
      only(block(a, b, 2, 2.16, glassZ - 0.4, wallZ - 0.2, 0xcfc7b2), 'front', 'up', 'down', 'left', 'right'),
      ...(detail === 'low' ? [] : [0, 1, 2, 3]).map((index) =>
        only(
          block(a + index * width + 0.3, a + (index + 1) * width - 0.3, 0.4, 1.6, wallZ - 0.4, wallZ - 0.32, shade(navy, 1.3)),
          'front',
          'up',
          'left',
          'right',
        ),
      ),
    );
    glazing(parts, glassZ, [a + 0.1, (a * 2 + b) / 3, (a + 2 * b) / 3, b - 0.1], [2.2, 7.4, cafeHead - 0.1], navy, 0.24);
  }
  glazing(parts, glassZ, [cafeDoor0, cafeDoor1], [7.5, cafeHead - 0.1], navy, 0.24);
  glassDoor(parts, cafeDoor0 + 0.3, cafeDoor1 - 0.3, 7.4, glassZ - 0.2, navy, cafeDoor1 - 0.9);
  parts.stone.push(only(block(cafeDoor0, cafeDoor1, -0.02, 0.09, glassZ - 0.4, wallZ + 0.2, 0x8f897d), 'front', 'up'));
  parts.inside.push(...poster(99.6, 3, glassZ - 0.12, 1.5, [0xf0e4c8, 0x24415a, 0x8a5230], 0.55));
  for (const [a, b] of [[71.2, 83.6], [83.9, 89.1], [89.4, 101.8]] as const) {
    awning(parts, a, b, [0x234f80], detail);
  }
  signBoard(
    parts,
    {
      text: signText('open_lot', 'BLUE KETTLE CAFE'),
      x0: 75.4,
      x1: 97.6,
      y0: 12.7,
      y1: 15.5,
      z: -0.45,
      board: 0x172a3b,
      frame: 0xcdbd92,
      color: 0xf2e5c8,
      letterFt: 1.55,
      lamps: 4,
    },
    lampsLit,
    detail,
  );
  downspout(parts, 69.2, -0.7, 15.7, 0xb0b3a5, detail);
  downspout(parts, 102.7, -0.7, 15.7, 0xb0b3a5, detail);
  louver(parts, 37.9, 12.2, wallZ, 1.8, 1.3, 0x858d80, detail);
  addressPlate(parts, 70.2, 7.4, -0.7);
  parts.stains.push(stain(52, 32, 15.8, 14, 2.6, wallZ, 131), stain(86, 30, 15.8, 12, 2.4, wallZ, 132));
}

function roofs(parts: Parts, detail: VehicleDetail): void {
  for (const [x, y, z, length] of [
    [-90, HARDWARE.deck, -24, 7],
    [-55, HARDWARE.deck, -16, 8],
    [-26, MARKET.deck, -20, 9],
    [2, MARKET.deck, -34, 10],
    [26, MARKET.deck, -24, 9],
    [52, TENANTS.deck, -18, 8],
    [90, TENANTS.deck, -26, 7],
  ] as const) {
    airConditioner(parts, x, y, z, length, detail);
    // 走到後牆的管線。
    parts.metal.push(only(bar([x + 1, y + 0.35, z - 2], [x + 1, y + 0.35, -DEPTH_FT + 1], 0.16, 0x9a8348), 'left', 'right', 'up'));
  }
  skylight(parts, -12, MARKET.deck, -29);
  skylight(parts, 14, MARKET.deck, -29);
  for (const [x, y, z, radius] of [
    [-97, HARDWARE.deck, -10, 0.4],
    [-73, HARDWARE.deck, -30, 0.55],
    [-42, HARDWARE.deck, -32, 0.4],
    [-29, MARKET.deck, -36, 0.5],
    [21, MARKET.deck, -38, 0.5],
    [31, MARKET.deck, -10, 0.35],
    [42, TENANTS.deck, -30, 0.55],
    [47, TENANTS.deck, -30, 0.55],
    [74, TENANTS.deck, -12, 0.4],
    [97, TENANTS.deck, -14, 0.9],
  ] as const) {
    roofVent(parts, x, y, z, radius, detail);
  }
  // 防水層的接縫。
  for (const { x0, x1, deck } of [HARDWARE, MARKET, TENANTS]) {
    for (let x = x0 + 9; x < x1 - 4; x += 8.6) {
      parts.gravel.push(only(block(x, x + 0.4, deck, deck + 0.02, -DEPTH_FT + 1, -3, shade(MEMBRANE, 0.74)), 'up'));
    }
  }
}

// ── 走道上的東西（z 在 0 到 3 ft 之間；走道本身是關卡做的）─────────────────────────────────

/** 冰櫃：兩扇門、直的把手、上面一條寫著 ICE 的燈箱。 */
function iceChest(parts: Parts, x: number, detail: VehicleDetail): void {
  const [w, front] = [2.7, 2.7];
  const shown = ['front', 'left', 'right', 'up'] as const;
  parts.trim.push(
    only(block(x - w, x + w, 0, 0.35, 0.3, front - 0.15, 0x2c2f31), ...shown),
    only(block(x - w, x + w, 0.35, 5.5, 0.2, front, 0xd5dada), ...shown),
    only(block(x - w - 0.04, x + w + 0.04, 5.5, 6.75, 0.2, front + 0.06, 0x24528a), ...shown, 'down'),
    only(block(x - 0.05, x + 0.05, 0.5, 5.4, front, front + 0.03, 0x55595a), 'front'),
  );
  for (const side of [-1, 1]) {
    const middle = x + side * w * 0.5;
    const half = w * 0.46;
    parts.trim.push(
      only(block(middle - half, middle + half, 0.6, 5.3, front, front + 0.12, 0xe2e6e4), ...shown),
      panel(middle - half, middle + half, 1.2, 1.9, front + 0.13, 0x4f8fbd),
      only(block(x + side * 0.29 - 0.05, x + side * 0.29 + 0.05, 2.2, 3.9, front + 0.12, front + 0.28, 0x8a9092), ...shown),
    );
  }
  parts.letters.push(
    lettering(signText('open_lot', 'ICE'), { x, y: 5.68, z: front + 0.06, height: 0.9, depth: 0.05, color: 0xffffff, tracking: 0.3 }, detail),
  );
}

/** 換瓦斯桶的鐵籠：框架、鐵絲網、兩層鋼瓶。 */
function propaneCage(parts: Parts, x: number, detail: VehicleDetail): void {
  const [half, back, front, top] = [2.2, 0.4, 2.8, 5.4];
  const steel = 0xa9adab;
  for (const px of [x - half, x, x + half]) {
    for (const z of [back, front]) {
      parts.metal.push(only(block(px - 0.06, px + 0.06, 0, top, z - 0.06, z + 0.06, steel), 'front', 'left', 'right'));
    }
  }
  for (const y of [0.35, 2.85, top]) {
    parts.metal.push(only(block(x - half, x + half, y - 0.05, y + 0.05, back, front, y === top ? steel : shade(steel, 0.75)), 'front', 'left', 'right', 'up'));
  }
  // 鐵絲網：正面與兩側的細線。
  const step = detail === 'low' ? 1.1 : 0.42;
  for (let px = x - half + step; px < x + half; px += step) {
    parts.metal.push(panel(px - 0.022, px + 0.022, 0.4, top, front, steel));
  }
  for (let y = 0.35 + step; y < top; y += step) {
    parts.metal.push(panel(x - half, x + half, y - 0.02, y + 0.02, front - 0.01, steel));
  }
  for (let z = back + step; z < front; z += step) {
    for (const side of ['left', 'right'] as const) {
      const px = side === 'left' ? x - half : x + half;
      parts.metal.push(only(block(px - 0.02, px + 0.02, 0.4, top, z - 0.022, z + 0.022, steel), side));
    }
  }
  const segments = detail === 'low' ? 5 : 11;
  for (const y of [0.4, 2.9]) {
    for (const px of [-1.62, -0.54, 0.54, 1.62]) {
      const color = px === 0.54 && y > 1 ? 0x8fa6b0 : 0xcfd1ce;
      parts.metal.push(
        tube(0.48, 0.48, 0.95, x + px, y + 0.12, 1.9, color, segments),
        tube(0.24, 0.48, 0.24, x + px, y + 1.07, 1.9, color, segments),
      );
      if (detail === 'high') {
        parts.metal.push(tube(0.26, 0.26, 0.3, x + px, y + 1.28, 1.9, shade(color, 0.8), segments));
      }
    }
  }
  parts.trim.push(only(block(x - 1.1, x + 1.1, top - 0.95, top - 0.2, front + 0.03, front + 0.07, 0xa82a22), 'front', 'left', 'right', 'up', 'down'));
}

/** 一袋土：中間鼓、兩端的封口扁，正面往外鼓；朝上的那一面有一塊淺色的標籤。 */
function soilBag(x: number, y: number, z: number, turn: number, color: number, detail: VehicleDetail): BufferGeometry {
  // 沿長邊的八個位置；標籤的兩條邊各有兩排重疊的頂點（一排袋子的顏色、一排標籤的顏色），邊緣才是俐落的。
  const along = [-0.5, -0.44, -0.27, -0.27, 0.27, 0.27, 0.44, 0.5];
  const geometry = tinted(detail === 'low' ? new BoxGeometry(1, 1, 1) : new BoxGeometry(1, 1, 1, 7, 2, 3), color);
  const positions = geometry.getAttribute('position');
  const normals = geometry.getAttribute('normal');
  const colors = geometry.getAttribute('color');
  const label = new Color(0xd8cba4);
  for (let index = 0; index < positions.count; index += 1) {
    const column = Math.round((positions.getX(index) + 0.5) * 7);
    const [px, py, pz] = [along[column] ?? 0, positions.getY(index), positions.getZ(index)];
    if (normals.getY(index) > 0.5 && (column === 3 || column === 4)) {
      colors.setXYZ(index, label.r, label.g, label.b);
    }
    const thick = (1 - 0.8 * (2 * px) ** 6) * (1 - 0.45 * (2 * pz) ** 4);
    positions.setXYZ(index, px * 2.1, py * 0.56 * thick, pz * (py === 0 ? 1.5 : 1.3) * (1 - 0.12 * (2 * px) ** 4));
  }
  geometry.computeVertexNormals();
  return geometry.rotateY(turn).translate(x, y + 0.26, z);
}

/** 棧板上的土袋與靠在磚柱上的木板。 */
function lumberAndSoil(parts: Parts, detail: VehicleDetail, rng: Rng): void {
  const wood = 0x94744c;
  for (const z of [0.7, 1.75, 2.8]) {
    parts.matte.push(only(block(-76, -70.4, 0, 0.32, z - 0.15, z + 0.15, shade(wood, 0.8)), 'front', 'left', 'right'));
  }
  for (let plank = 0; plank < 6; plank += 1) {
    parts.matte.push(only(block(-76, -70.4, 0.32, 0.4, 0.45 + plank * 0.44, 0.78 + plank * 0.44, wood), 'front', 'left', 'right', 'up'));
  }
  // 三疊：每一疊是同一種，高度不同；後排只有最上面看得到。
  for (const [x, layers, color] of [[-75, 4, 0x2f5a33], [-72.95, 5, 0x6a3518], [-70.95, 3, 0x2b4a68]] as const) {
    for (let layer = 0; layer < layers; layer += 1) {
      for (const z of layer === layers - 1 ? [2.15, 0.85] : [2.15]) {
        const tone = shade(color, 0.85 + 0.3 * rng());
        parts.matte.push(soilBag(x + (rng() - 0.5) * 0.2, 0.38 + layer * 0.47, z, (rng() - 0.5) * 0.16, tone, detail));
      }
    }
  }
  for (let plank = 0; plank < 5; plank += 1) {
    const length = 8.4 + 1.5 * rng();
    const foot = 1.5 + 0.4 * rng();
    const lean = Math.asin((foot + 0.5) / length);
    parts.matte.push(
      block(-0.23, 0.23, 0, length, -0.07, 0.07, shade(0xa8804c, 0.78 + 0.34 * rng()))
        .rotateX(-lean)
        .translate(-69.7 + plank * 0.52, 0.05, foot),
    );
  }
}

function walkway(parts: Parts, detail: VehicleDetail): void {
  const rng = createRng(0x71c5);
  propaneCage(parts, -79.5, detail);
  lumberAndSoil(parts, detail, rng);
  for (const [index, x] of [-49.2, -46.9, -44.5, -42.2, -39.8].entries()) {
    const leaf = [0x4f7a3c, 0x5f8a45, 0x6d8a3a][index % 3] ?? 0x4f7a3c;
    pottedShrub(parts, x, 1.5, 0.82 + 0.14 * rng(), index % 2 === 0 ? 0x8e5234 : 0x33302c, leaf, detail, 40 + index);
  }

  iceChest(parts, -29.9, detail);
  newspaperBox(parts, -25.8, 0x1f4576);
  newspaperBox(parts, -24, 0xb58a20);
  if (detail === 'low') {
    parts.metal.push(tube(1, 0.85, 3, -16.4, 0, 1.2, 0x2f5d44, 9), tube(0.5, 1.06, 1, -16.4, 3, 1.2, 0x23282a, 9));
  } else {
    const metresToFeet = 1 / ftToM(1);
    parts.metal.push(createBinGeometry().scale(metresToFeet, metresToFeet, metresToFeet).translate(-16.4, 0, 1.2));
  }
  // 套在一起的推車：車頭朝右，把手靠門。方條太細，看不到兩端；low 沒有輪子。
  for (let cart = 0; cart < (detail === 'low' ? 2 : 10); cart += 1) {
    const { bars, wheels } = shoppingCartParts(1.5, -17.2 - cart * 0.88);
    const shown = [...bars.map((bar) => only(bar, 'left', 'right', 'up', 'down')), ...(detail === 'high' ? wheels : [])];
    parts.trim.push(...shown.map((part) => part.rotateY(-Math.PI / 2)));
  }

  bench(parts, 48);
  cafeTable(parts, 77.6, detail);
  cafeTable(parts, 95.4, detail);
  for (const [index, x] of [82.6, 90.4].entries()) {
    pottedShrub(parts, x, 1.3, 1.1, 0x2d3f50, 0x4a7440, detail, 60 + index);
  }
}

// ── 合起來 ───────────────────────────────────────────────────────────────

/**
 * 一整排店面（公尺，本地座標見檔頭）。
 */
export function createStorefrontRow({ detail, lampsLit }: BuildingOptions): Group {
  const parts = createParts();
  hardware(parts, lampsLit, detail);
  market(parts, lampsLit, detail);
  tenants(parts, lampsLit, detail);
  roofs(parts, detail);
  walkway(parts, detail);
  parts.inside.push(
    ...hardwareInterior([[-83.6, -71.6], [-66.2, -54.4], [-49.2, -37.2]], detail),
    ...marketInterior(detail),
    ...laundryInterior(detail),
    ...cafeInterior(detail),
  );
  return assembleBuilding('storefront', parts, {
    detail,
    lampsLit,
    covers: COVERS,
    blocks: [
      ...[HARDWARE, MARKET, TENANTS].map(({ x0, x1, top }) => ({ x0, x1, front: 0, back: -DEPTH_FT, top })),
      // 超市門口的雨遮。
      { x0: -16.4, x1: 16.4, front: 5, back: 0, base: 10.2, top: 11.6 },
    ],
  });
}
