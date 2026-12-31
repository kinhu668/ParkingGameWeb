// 5-4 夜街：投幣停車場三面看得到的牆。北邊是拉麵那棟的側牆（灰藍的水泥），南邊是藥妝那棟的（紅褐的小磚），
// 後面隔一塊空地是另一條巷子的大樓的背面。平常沒有人看的那一面：管線、排氣罩、鐵窗、室外機。
// 14 ft 以下不能伸到車格上：6 ft 以上最多 1 ft。
import { Vector3, type BufferGeometry } from 'three';
import { createRng } from '../core/rng';
import { degToRad } from '../core/units';
import { face, fluorescent, glowing, sheet, type Rgb } from './interiorKit';
import { fillBox, flat, write, type SignPainter } from './japanSigns';
import { airUnit, dim, duct, fireStair, paneFace, pier, pipeRun, placed, roofTop, shaded, storeys, ventHood, type Build } from './neonKit';
import { card, plate } from './neonShop';
import { longSign, wallSign } from './neonSigns';
import { DEEP, MASSES } from './neonWestTowers';
import { bar, block, only, shade, type BoxFace, type Point } from './partShapes';
import { joint, louver, panel, stain, wall, type Opening } from './storefrontKit';
import { wire } from './wires';

const OUTER: readonly BoxFace[] = ['front', 'left', 'right', 'up', 'down'];
const [MORTAR, TILE, SASH] = [0x77818a, 0x8a5444, 0x9a9fa2];

/** 有鐵絲網的毛玻璃：裡面的燈糊成一團。 */
const frosted: SignPainter = (pen, w, h) => {
  fillBox(pen, '#c89a58', 0, 0, w, h);
  const glow = pen.createRadialGradient(w * 0.4, h * 0.2, 0, w * 0.4, h * 0.2, h * 0.9);
  glow.addColorStop(0, '#fff0c4');
  glow.addColorStop(1, 'rgba(120,72,30,.6)');
  pen.fillStyle = glow;
  pen.fillRect(0, 0, w, h);
  for (const [x, y, wide, tall, tone] of [
    [0.1, 0.62, 0.2, 0.38, 'rgba(60,80,60,.45)'], [0.36, 0.7, 0.16, 0.3, 'rgba(150,40,30,.4)'], [0.62, 0.55, 0.3, 0.45, 'rgba(50,40,36,.45)'],
  ] as const) {
    fillBox(pen, tone, x * w, y * h, wide * w, tall * h);
  }
  [pen.strokeStyle, pen.lineWidth] = ['rgba(60,50,40,.35)', 1];
  for (let line = -8; line < 16; line += 1) {
    pen.beginPath();
    pen.moveTo((line / 8) * w, 0);
    pen.lineTo((line / 8) * w + h, h);
    pen.moveTo((line / 8) * w, 0);
    pen.lineTo((line / 8) * w - h, h);
    pen.stroke();
  }
};
/** 生鏽的鐵捲門。 */
const shutter: SignPainter = (pen, w, h) => {
  fillBox(pen, '#6f7a80', 0, 0, w, h);
  const slats = 30;
  for (let slat = 0; slat < slats; slat += 1) {
    fillBox(pen, 'rgba(20,24,28,.55)', 0, (slat / slats) * h, w, h * 0.008);
    fillBox(pen, 'rgba(220,230,235,.16)', 0, ((slat + 0.3) / slats) * h, w, h * 0.008);
  }
  const rng = createRng(919);
  for (let streak = 0; streak < 26; streak += 1) {
    const [x, y, tall] = [rng() * w, (0.3 + 0.6 * rng()) * h, (0.1 + 0.4 * rng()) * h];
    fillBox(pen, `rgba(${rng() < 0.5 ? '120,62,28' : '86,44,24'},${0.1 + 0.25 * rng()})`, x, y, w * (0.01 + 0.03 * rng()), tall);
  }
  const rust = pen.createLinearGradient(0, h * 0.78, 0, h);
  rust.addColorStop(0, 'rgba(110,56,26,0)');
  rust.addColorStop(1, 'rgba(96,48,22,.8)');
  pen.fillStyle = rust;
  pen.fillRect(0, h * 0.78, w, h * 0.22);
  write(pen, '荷さばき場につき駐車ご遠慮ください', [w * 0.06, h * 0.36, w * 0.88, h * 0.07], { color: 'rgba(236,232,214,.75)' });
};
/** 直接漆在牆上的舊廣告：漆一塊一塊剝掉了。 */
const oldAd: SignPainter = (pen, w, h) => {
  const paper = '#b4ae9c';
  fillBox(pen, paper, w * 0.02, h * 0.02, w * 0.96, h * 0.96);
  pen.fillStyle = '#8f4a42';
  pen.beginPath();
  pen.arc(w * 0.5, w * 0.46, w * 0.36, 0, Math.PI * 2);
  pen.fill();
  write(pen, '質', [w * 0.24, w * 0.18, w * 0.52, w * 0.56], { color: paper, font: 'mincho' });
  write(pen, '高価買入', [w * 0.08, w * 0.9, w * 0.84, w * 0.2], { color: '#4c5a74' });
  write(pen, '時計・宝石・カメラ', [w * 0.08, w * 1.13, w * 0.84, w * 0.12], { color: '#5a5650' });
  write(pen, '当ビル 八階', [w * 0.1, w * 1.29, w * 0.8, w * 0.13], { color: '#8f4a42' });
  const rng = createRng(4242);
  // 雨水一條一條流過的痕跡。
  for (let streak = 0; streak < 34; streak += 1) {
    fillBox(pen, `rgba(${rng() < 0.6 ? '70,78,84' : '206,200,186'},${0.08 + 0.2 * rng()})`, rng() * w, rng() ** 2 * h * 0.6, w * (0.006 + 0.03 * rng()), h);
  }
  // 剝落：上面只有細細的點，越靠近下緣與兩邊掉得越大塊。
  pen.globalCompositeOperation = 'destination-out';
  for (let flake = 0; flake < 900; flake += 1) {
    const [across, down] = [rng(), rng()];
    const worn = Math.max(down ** 5, Math.abs(2 * across - 1) ** 9);
    const size = (0.0025 + (0.004 + 0.03 * worn) * rng() ** 2) * w;
    pen.beginPath();
    pen.ellipse(across * w, down * h, size * (0.6 + 0.8 * rng()), size * (0.8 + 1.4 * rng()), rng() * 3, 0, Math.PI * 2);
    pen.fill();
  }
  pen.globalCompositeOperation = 'source-over';
};
const parking = longSign({ text: '駐車場はこちら', bg: ['#2350c4', '#173a96'], ink: '#ffffff', line: '#dbe6ff', head: ['#ffffff', 'P', '#1c46b0'], foot: ['#ffe22e', '空有', '#173a96'] });

/** 裝了鐵窗的小窗：毛玻璃、鋁框、上面一塊小雨遮。 */
function barred(build: Build, [x0, x1, y0, y1]: Opening, glow: number): void {
  const { parts, low } = build;
  paneFace(build, [x0, x1, y0, y1], frosted, glow, { size: [2.4, 2.2], px: 30, back: 0 });
  for (const x of low ? [] : Array.from({ length: Math.round((x1 - x0) / 0.36) + 1 }, (_, index, all = Math.round((x1 - x0) / 0.36)) => x0 + ((x1 - x0) * index) / all)) {
    parts.trim.push(only(block(x - 0.035, x + 0.035, y0, y1, -0.12, -0.05, SASH), 'front', 'left', 'right'));
  }
  for (const y of [y0 + 0.06, (y0 + y1) / 2, y1 - 0.06]) {
    parts.trim.push(only(block(x0, x1, y - 0.06, y + 0.06, -0.14, -0.03, SASH), 'front', 'up', 'down'));
  }
  parts.trim.push(only(block(x0 - 0.3, x1 + 0.3, y1 + 0.18, y1 + 0.28, 0, y0 > 6 ? 0.8 : 0.04, shade(SASH, 0.8)), ...OUTER));
}

/** 牆上的一盞工作燈：停車場裡靠它看得到地上的線。 */
function wallLamp({ parts, options }: Build, x: number, y: number): void {
  parts.trim.push(
    only(block(x - 0.5, x + 0.5, y, y + 0.36, 0.1, 0.92, 0x5a5f62), ...OUTER),
    only(block(x - 0.12, x + 0.12, y + 0.1, y + 0.3, 0, 0.1, 0x5a5f62), 'left', 'right', 'up'),
  );
  parts.inside.push(glowing(only(block(x - 0.42, x + 0.42, y - 0.03, y - 0.01, 0.18, 0.86, 0xffffff), 'down'), options.lampsLit ? [5, 4.7, 3.9] : [0.6, 0.6, 0.58]));
}
/** 燈具在哪裡（各面牆自己的 x、高度）；neonWest.ts 的燈照著同一個位置。 */
export const LOT_LAMPS = { ramen: { x: -17.4, y: 12.4 }, drugstore: { x: 17.2, y: 12.4 } } as const;
export const AD_LAMP = { x: -31.6, y: 31.6 } as const;
/** 後面那排公寓一樓的燈：照停車場矮牆朝外的那一面，停好以後鏡頭從那邊看過來。 */
export const REAR = -66;
export const REAR_LAMP = { x: -2, y: 8.4 } as const;
/** 投光器離牆多遠。 */
export const FLOOD_OUT = 1.65;
/** 投光器要裝得高：25 ft 以下的燈全被旁邊車格的車擋住，目標車位的地上一點都照不到。 */
export const FLOODS = { ramen: { x: -22.9, y: 28.2 }, drugstore: { x: 20.1, y: 37.6 } } as const;
/** 鐵梯的平台：燈在平台後面的牆上。 */
export const STAIR = { x: 23.2, floors: [14.6, 25.5, 36.4, 47.3, 58.2, 69.1, 80, 90.9], lamp: 7.3 } as const;

/** 照整座停車場的 LED 投光器：低著頭的扁盒子，鐵架伸得比旁邊的風管遠（不然燈光全打在風管上），底下一個接線盒。 */
function floodLight(build: Build, { x, y }: { readonly x: number; readonly y: number }): void {
  const { parts, options } = build;
  const aim = (piece: BufferGeometry): BufferGeometry => piece.rotateX(degToRad(36)).translate(x, y, FLOOD_OUT);
  parts.trim.push(aim(only(block(-0.8, 0.8, -0.55, 0.55, -0.34, 0, 0x34383b), ...OUTER, 'back')));
  parts.inside.push(aim(glowing(panel(-0.7, 0.7, -0.45, 0.45, 0.02, 0xffffff), options.lampsLit ? [6, 6.2, 6.4] : [0.62, 0.64, 0.66])));
  for (const side of [-0.9, 0.82]) {
    parts.trim.push(only(block(x + side, x + side + 0.08, y - 0.16, y + 0.16, 0.06, FLOOD_OUT, 0x6a6f72), 'left', 'right', 'up', 'down'));
  }
  parts.trim.push(only(block(x - 0.9, x + 0.9, y - 0.16, y + 0.16, 0, 0.06, 0x6a6f72), ...OUTER));
  parts.metal.push(only(block(x - 0.3, x + 0.3, y - 1.7, y - 1, 0, 0.3, 0x9aa09e), ...OUTER));
  pipeRun(build, [[x, y - 1, 0.1], [x, y - 0.16, 0.1]], 0.05, 0x3a3d3f);
}

/** 牆腳的潮氣：由下往上一段暗的。 */
function damp({ parts }: Build, x0: number, x1: number, color: number): void {
  parts.matte.push(panel(x0, x1, 0, 0.7, 0.02, shade(color, 0.42)), panel(x0, x1, 0.7, 1.15, 0.02, shade(color, 0.62)));
}

/** 拉麵那棟的南牆：x 是離街多遠（−38 … 0）。 */
function northSide(build: Build): void {
  const { parts } = build;
  const { top } = MASSES.ramen;
  const base: readonly Opening[] = [[-34.6, -32.4, 5.6, 7.8], [-29.4, -26.8, 0, 6.8], [-24.6, -17, 0, 8.2], [-13.4, -11.2, 6.6, 8.6], [-8.6, -6.4, 6.6, 8.6]];
  parts.stucco.push(wall([DEEP, 0, 0, 14.4], 0, MORTAR, base, 0.42));
  barred(build, base[0] ?? [0, 0, 0, 0], 0.9);
  barred(build, base[3] ?? [0, 0, 0, 0], 0.75);
  barred(build, base[4] ?? [0, 0, 0, 0], 0.25);
  // 廚房的後門與放貨的鐵捲門：都退在牆裡。
  parts.metal.push(panel(-29.4, -26.8, 0, 6.8, -0.4, 0x66706c));
  parts.matte.push(panel(-29.1, -27.1, 0.5, 1.9, -0.38, 0x7c8683), panel(-27.2, -26.98, 3.1, 3.4, -0.37, 0x2a2d2f));
  build.faces.push({ size: [7.6, 8.2], shape: flat([7.6, 8.2], [-20.8, 4.1, -0.38]), paint: shutter, px: 30 });
  damp(build, DEEP, -29.4, MORTAR);
  damp(build, -26.8, -24.6, MORTAR);
  damp(build, -17, 0, MORTAR);
  // 灰泥的分割縫、排氣罩與油漬、沿著牆走的長水管。
  for (const x of [-30.8, -15, -4]) {
    parts.matte.push(joint(x - 0.03, x + 0.03, 1.15, 14.4, 0, MORTAR));
  }
  for (const [x, y] of [[-31.6, 9], [-28, 9.4], [-14.6, 9.6], [-4.4, 7.4]] as const) {
    ventHood(build, x, y, Math.round(200 - x), 0.55);
  }
  const straps = Array.from({ length: 8 }, (_, index): Point => [-33 + index * 4, 11.3, 0.22]);
  pipeRun(build, [[-36.6, 0, 0.24], [-36.6, 88, 0.24]], 0.2, 0x8d9498, [3, 9, 20, 31, 42, 53, 64, 75].map((y): Point => [-36.6, y, 0.24]));
  pipeRun(build, [[-36.4, 11, 0.24], [-2.6, 11.5, 0.24], [-2.1, 12, 0.24], [-2.1, 26, 0.24]], 0.15, 0x9aa1a4, straps);
  // 電表與接到上面的電線管。
  for (const x of [-20.2, -19.1, -18]) {
    parts.metal.push(only(block(x - 0.36, x + 0.36, 8.8, 10, 0, 0.45, 0x8e9391), ...OUTER));
    parts.matte.push(panel(x - 0.22, x + 0.22, 9.35, 9.8, 0.46, 0x23282a));
  }
  pipeRun(build, [[-19.1, 10, 0.12], [-19.1, 14.2, 0.12]], 0.07, 0x7d8280);
  wallLamp(build, LOT_LAMPS.ramen.x, LOT_LAMPS.ramen.y);
  // 樓上：小窗一層三個，幾台室外機，油煙的風管一路到屋頂。
  storeys(build, {
    x0: DEEP, x1: 0, skin: 'stucco', color: MORTAR, from: 14.4, storey: 10.9, window: [3.4, 7.2], frame: SASH, seed: 71, top: top - 3.2,
    bays: [[-34.6, -30.8], [-21.6, -17.8], [-14.6, -11.4]],
    lives: ['- .. B.', '- S. ..', 'BB .. .C', '.. .. ..', '.. OO ..', 'C. .. ..', '.. .. ..'],
  });
  duct(build, -26.2, [14.1, top - 1.4], 1.9, 1.5);
  for (const [x, y] of [[-16.2, 15], [-16.2, 26], [-32.6, 36.6], [-19.6, 36.8], [-13, 47.6], [-32.6, 47.4]] as const) {
    airUnit(build, [x, y, 0]);
  }
  build.faces.push({ size: [8, 14.6], shape: flat([8, 14.6], [-31.6, 23.4, 0.03]), paint: oldAd, cloth: true, px: 26 });
  wallLamp(build, AD_LAMP.x, AD_LAMP.y);
  floodLight(build, FLOODS.ramen);
  wallSign(build, [-9.2, -4.2, 18, 52], [0, 0.9], parking, { glow: 1.7, px: 20, frame: 0x8f9699 });
  for (const y of [17.6, 52]) {
    parts.trim.push(only(block(-9.6, -3.8, y, y + 0.3, 0, 0.7, 0x6c7174), ...OUTER));
  }
}

/** 藥妝那棟的北牆：x 是離街多遠（0 … 38）。 */
function southSide(build: Build): void {
  const { parts, low } = build;
  const { top } = MASSES.drugstore;
  const base: readonly Opening[] = [[9.4, 11.8, 6.8, 9], [13.4, 15.8, 6.8, 9], [22.6, 25.4, 0, 6.9], [28.4, 30.8, 6.4, 8.6]];
  parts.brick.push(wall([0, 38, 0, 14.6], 0, TILE, base, 0.27));
  barred(build, base[0] ?? [0, 0, 0, 0], 0.85);
  barred(build, base[1] ?? [0, 0, 0, 0], 0.3);
  barred(build, base[3] ?? [0, 0, 0, 0], 0.7);
  parts.metal.push(panel(22.6, 25.4, 0, 6.9, -0.26, 0x5b6468));
  parts.matte.push(panel(25, 25.2, 3.1, 3.4, -0.23, 0x1f2224));
  card(build, [24, 5, -0.23], [1.5, 1], plate('通用口', '#f2f2ec', '#a8140f'), { glow: 0.5, px: 40 });
  damp(build, 0, 22.6, TILE);
  damp(build, 25.4, 38, TILE);
  parts.matte.push(joint(0, 38, 14.5, 14.62, 0, TILE));
  for (const [x, y] of [[7.4, 8.6], [18.6, 8.8], [20.2, 8.8], [33, 9]] as const) {
    ventHood(build, x, y, Math.round(300 + x), 0.5);
  }
  pipeRun(build, [[35.6, 0, 0.24], [35.6, 100, 0.24]], 0.2, 0x7d6a60, [3, 9, 20, 31, 42, 53, 64, 75].map((y): Point => [35.6, y, 0.24]));
  pipeRun(build, [[35.4, 12.7, 0.2], [2.4, 13.1, 0.2]], 0.11, 0x8d8a84, Array.from({ length: 8 }, (_, index): Point => [4 + index * 4, 13, 0.2]));
  pipeRun(build, [[6.2, 13, 0.14], [6.2, 6.2, 0.14]], 0.07, 0x9a968e);
  parts.metal.push(only(block(5.7, 6.7, 6.2, 7.7, 0, 0.4, 0xa9aba4), ...OUTER));
  wallLamp(build, LOT_LAMPS.drugstore.x, LOT_LAMPS.drugstore.y);
  storeys(build, {
    x0: 0, x1: 38, skin: 'brick', color: TILE, from: 14.6, storey: 10.9, window: [3.2, 7.4], frame: SASH, seed: 83, top: top - 3.2,
    bays: [[8.6, 13], [15.4, 18.6]],
    lives: ['.. ..', 'B. ..', '.. SS', 'CC ..', '.. ..', 'O. ..', '.. B.', '.. ..'],
  });
  floodLight(build, FLOODS.drugstore);
  // 鐵梯從二樓的平台開始，最下面一段是平常收起來的直梯。
  const floors = low ? STAIR.floors.slice(0, 5) : STAIR.floors;
  fireStair(build, [21.6, 34.6], 4.6, floors, 0x7d8c88);
  parts.metal.push(only(block(21.6, 24.6, 14.42, 14.6, 0, 4.6, 0x6f7d7a), 'up', 'down', 'front', 'left', 'right'));
  floors.forEach((y, index) => {
    parts.metal.push(panel(22, 24.4, y, y + 6.6, 0.03, index % 2 === 0 ? 0x8a9593 : 0x7d8684));
    wallLamp(build, STAIR.x, y + STAIR.lamp);
  });
  for (const [x, y] of [[14.2, 25.6], [14.2, 36.6], [6.8, 36.6], [14.2, 58.2]] as const) {
    airUnit(build, [x, y, 0]);
  }
}

/** 後面那一排的背面：四棟，高度與料都不一樣。 */
const BACK_ROW = [
  { x0: -60, x1: -26, top: 43, skin: 'stucco', color: 0x9a9484, tank: [-36, -24], units: [-56, -8, 4] },
  { x0: -26, x1: 6, top: 46, skin: 'stucco', color: 0xa9a496, house: [-12, 0, -30, -20, 9] },
  { x0: 6, x1: 32, top: 38, skin: 'brick', color: 0x8a6450, tank: [24, -22] },
  { x0: 32, x1: 60, top: 45, skin: 'stucco', color: 0x868a8c, units: [36, -8, 6] },
] as const;

/** 一戶一扇門的顏色。 */
const DOORS: readonly Rgb[] = [[0.16, 0.26, 0.3], [0.34, 0.2, 0.12], [0.2, 0.3, 0.2]];

/** 公寓的外走廊：矮牆後面一戶一扇門，天花板一戶一盞燈，牆上的光一灘一灘；兩戶之間一根柱子。 */
function openCorridor(build: Build, [x0, x1]: readonly [number, number], y: number, storey: number, units: number, color: number, seed: number): void {
  const { parts, low, options } = build;
  const [sill, head, back] = [y + 3.7, y + storey - 0.9, -4.8];
  const [left, wide, power] = [x0 + 0.8, (x1 - x0 - 1.6) / units, options.lampsLit ? 1 : 0.3];
  const rng = createRng(seed);
  const bays = Array.from({ length: units }, (_, unit): Opening => {
    const from = left + wide * unit;
    return [from + (unit === 0 ? 0 : 0.5), from + wide - (unit === units - 1 ? 0 : 0.5), sill, head];
  });
  parts.stucco.push(wall([x0, x1, y, y + storey], 0, color, bays, 0.45));
  parts.trim.push(only(block(left, x1 - 0.8, sill, sill + 0.14, -0.5, 0.08, 0xa3a8a8), 'front', 'up'));
  const lamps = Array.from({ length: units }, (_, unit) => ({ x: left + wide * (unit + 0.5), on: rng() > 0.18 ? 1 : 0.12 }));
  const lightAt = (px: number, py: number, pz: number): number =>
    lamps.reduce((sum, { x, on }) => sum + (1.3 * on) / (1 + ((px - x) ** 2 + (py - head - 0.4) ** 2 + (pz + 2.4) ** 2) / 5), 0.03);
  const lit = (geometry: BufferGeometry, albedo: Rgb): void => {
    parts.inside.push(shaded(geometry, (px, py, pz) => dim(albedo, power * lightAt(px, py, pz))));
  };
  const columns = units * (low ? 4 : 8);
  const plaster: Rgb = [0.24, 0.25, 0.19];
  lit(sheet(x0, x1, y, head + 0.9, back, 0xffffff, columns, 2), plaster);
  lit(sheet(x0, x1, 0, -back, 0, 0xffffff, columns, 1).rotateX(Math.PI / 2).translate(0, head + 0.8, back), plaster);
  lamps.forEach(({ x, on }, unit) => {
    parts.inside.push(fluorescent(x, head + 0.62, -2.4, 1.9, dim([2.4, 2.6, 2.2], power * on)));
    const door = x - wide * 0.24;
    lit(face(door - 1.45, door + 1.45, y, y + 6.7, back + 0.04, 0xffffff), DOORS[(unit + seed) % DOORS.length] ?? plaster);
    lit(face(door - 3.4, door - 2, y + 0.4, y + 6.5, back + 0.04, 0xffffff), [0.3, 0.32, 0.31]);
    // 門邊的廚房小窗：有人在家的亮著，外面一排格柵。
    const home = rng() < 0.45;
    parts.inside.push(glowing(panel(door + 2.6, door + 7, y + 3.6, y + 6.5, back + 0.05, 0xffffff), home ? dim([0.85, 0.6, 0.32], power) : [0.02, 0.026, 0.032]));
    for (let slat = 0; slat < (low ? 0 : 9); slat += 1) {
      lit(face(door + 2.75 + slat * 0.5, door + 2.87 + slat * 0.5, y + 3.5, y + 6.6, back + 0.3, 0xffffff), [0.3, 0.32, 0.32]);
    }
  });
}
/** 陽台：樓板、鐵欄杆或水泥矮牆、曬衣桿。 */
function balcony({ parts, low }: Build, [x0, x1]: readonly [number, number], y: number, solid: boolean, color: number): void {
  const out = 3.2;
  parts.stucco.push(only(block(x0, x1, y - 0.4, y, 0, out, shade(color, 1.1)), 'front', 'down', 'up', 'left', 'right'));
  if (solid) {
    parts.stucco.push(only(block(x0, x1, y, y + 3.4, out - 0.3, out, shade(color, 1.18)), ...OUTER, 'back'));
    return;
  }
  parts.trim.push(only(block(x0, x1, y + 3.3, y + 3.45, out - 0.12, out, 0xa9adab), ...OUTER));
  for (let x = x0 + 0.1; x < x1; x += low ? 2.4 : 0.8) {
    parts.trim.push(only(block(x - 0.04, x + 0.04, y, y + 3.3, out - 0.1, out - 0.02, 0xa9adab), 'front', 'left', 'right'));
  }
  if (!low) {
    parts.trim.push(only(bar([x0 + 1, y + 6, out - 0.6], [x1 - 1, y + 6, out - 0.6], 0.09, 0xc4c7c4), 'left', 'right', 'up', 'down'));
  }
}

function backRow(build: Build): void {
  const { parts, low } = build;
  for (const { skin, ...roof } of BACK_ROW) {
    const { x0, x1, top, color } = roof;
    parts[skin].push(panel(x0, x1, 0, 9.4, 0, shade(color, 0.92)));
    parts.stucco.push(only(block(x0, x1, 0, top - 3.2, -34, 0, shade(color, 0.85)), 'left', 'right', 'back'));
    parts.matte.push(joint(x0, x1, 9.34, 9.46, 0, color));
    roofTop(build, { ...roof, skin, back: -34 });
  }
  const [flats, homes, tiles, office] = BACK_ROW;
  // 南邊的公寓：陽台、落地窗、冷氣。
  storeys(build, {
    ...flats, from: 9.4, storey: 10, window: [0.3, 7], frame: SASH, bays: [[-57.6, -51.8], [-46.4, -40.6], [-35, -29.2]],
    lives: ['CC .. WW', '.. BB SS', 'WW .. ..'], top: flats.top - 0.3, seed: 131,
  });
  for (let floor = 0; floor < 3; floor += 1) {
    [-59.4, -48.2, -36.9].forEach((x, unit) => {
      balcony(build, [x, x + 10.4], 9.4 + floor * 10, (floor + unit) % 3 === 1, flats.color);
      if ((floor * 2 + unit) % 3 !== 1) {
        airUnit(build, [x + 8.8, 9.4 + floor * 10, 0.4], false);
      }
    });
  }
  // 正對停車場的公寓：四層外走廊，前面兩根落水管一路到地上。
  for (let floor = 0; floor < 4; floor += 1) {
    openCorridor(build, [homes.x0, homes.x1], 9.4 + floor * 8.5, 8.5, 2, homes.color, 137 + floor);
  }
  parts.stucco.push(panel(homes.x0, homes.x1, 43.4, homes.top - 0.3, 0, homes.color));
  for (const x of [-22.4, -7.2]) {
    pipeRun(build, [[x, 43, 0.24], [x, 0, 0.24]], 0.16, 0x8f8c80, [9, 17.6, 26, 34.6, 42.6].map((y): Point => [x, y, 0.24]));
  }
  duct(build, 4.4, [8, homes.top - 3.6], 1.4, 1.2);
  wallLamp(build, REAR_LAMP.x, REAR_LAMP.y);
  // 小磚的老樓：一格一格的窗，外面掛冷氣。
  storeys(build, {
    ...tiles, from: 9.4, storey: 8.4, window: [2.4, 6.4], frame: SASH, bays: [[8.4, 12], [15, 18.6], [21.6, 25.2], [27.6, 30.6]],
    lives: ['B. .. CC ..', '.. SS .. BB', 'CC .. .. ..'], top: tiles.top - 0.3, seed: 139,
  });
  for (const [x, y] of [[13.6, 11], [20.2, 11], [13.6, 19.4], [26.4, 19.4], [20.2, 27.8]] as const) {
    airUnit(build, [x, y, 0]);
  }
  pipeRun(build, [[19.9, 34.8, 0.22], [19.9, 0, 0.22]], 0.18, 0x7d6a5e);
  // 北邊的事務所：帶狀窗，加班的那幾格亮著。
  storeys(build, {
    ...office, from: 9.4, storey: 10.8, window: [2.8, 7.6], frame: SASH, bays: [[34.4, 45.4], [46.6, 57.6]],
    lives: ['OOO ...', '... OOO', '.SS ...'], top: office.top - 0.3, seed: 149,
  });
  for (const x of [32.9, 46, 59.1]) {
    pier(build, 'stucco', x, 1, [9.4, office.top - 0.3], 0.5, shade(office.color, 1.08));
  }
  if (!low) {
    for (const [x, y] of [[-20, 7.6], [10, 8], [24, 8], [47, 8.4]] as const) {
      ventHood(build, x, y, 400 + x, 0.6);
    }
    louver(parts, 38, 4.4, 0, 3.4, 2.6, 0x7d8484, build.options.detail);
    parts.stains.push(stain(-43, 32, 40, 14, 7, 0, 61), stain(-10, 30, 42.6, 12, 5, 0, 64), stain(19, 24, 34.6, 10, 6, 0, 62), stain(46, 25, 41.6, 10, 7, 0, 63));
  }
}

/** 拉在停車場上空的電纜：從藥妝那棟到拉麵那棟，再接到各自的牆上。 */
function cables({ parts, options }: Build): void {
  const [south, north] = [MASSES.drugstore.x1 + 0.3, MASSES.ramen.x0 - 0.3];
  for (const [z, y, end, sag] of [[-4, 25.6, 28.4, 2.6], [-4.4, 25, 27.6, 3.3], [-31.2, 21.4, 22.2, 2.1], [-31.6, 20.8, 23, 2.8]] as const) {
    parts.wires.push(wire(new Vector3(south, y, z), new Vector3(north, end, z), 0.05, sag, options.detail));
  }
}

export function lotWalls(build: Build): void {
  // 比樓頂女兒牆的側面凸出一點點：最上面一尺多疊在一起，同一個平面會閃。
  placed(build, 270, [MASSES.ramen.x0 - 0.03, 0, 0], northSide);
  placed(build, 90, [MASSES.drugstore.x1 + 0.03, 0, 0], southSide);
  placed(build, 180, [0, 0, REAR], backRow);
  cables(build);
}
