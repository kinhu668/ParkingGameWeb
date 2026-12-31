// 5-3 昭和商店街南側：「時計・眼鏡」。赭黃抹灰的看板建築，墨綠的木框櫥窗；從起點往西看，畫面左邊就是它的大招牌與亮著的櫥窗。
// 右邊的櫥窗掛滿鐘，左邊是眼鏡與檢眼表；中間往裡退的門口。西角掛出來一個兩面的大鐘，東角掛著一副亮著的大眼鏡。
// 單位是英尺；正面朝 +Z（北），x 往西，牆面在 z = 0，y = 0 是柏油。
import { Vector3, type BufferGeometry } from 'three';
import type { LightPanel } from '../render/lightBake';
import { streaks, turned, WEST } from './alleyKit';
import { dim } from './cinemaKit';
import { tiled } from './diningKit';
import { chunk } from './diningRoomKit';
import { glowing } from './interiorKit';
import { fillBox, flat, write, type SignFace, type SignPainter } from './japanSigns';
import { cutout, oval, rim } from './nightNorthKit';
import { chamber, emptyRoom, furnish, pendant, sheet, spread, type Room } from './nightSouthKit';
import { bar, block, only, polygons, shade } from './partShapes';
import { alarmClock, dialFace, octagonClock, pillarClock, roundClock, streetClock } from './showaClocks';
import { billboardShell, showWindow, type Billboard } from './showaHouseKit';
import { antenna, crack, frosted, lathe, lights, mortar, powerOf, signBoard, slidingDoors, type ShowaHouse, type ShowaShop } from './showaKit';
import { board, enamelPlate, paperStrip } from './showaSignKit';
import { woodWindow } from './showaWindowKit';
import { panel, type BuildingBlock, type Opening } from './storefrontKit';

const [X0, X1] = [-55, -28.5] as const;
const WALL = 0xc6ab7e;
const PAINT = 0x2f463e;
const BODY: Billboard = { x: [X0, X1], depth: 32, top: 20.3, step: [-45.4, -38.1, 20.3, 22.4], color: WALL, tin: 0x8d7767 };
/** 洞口的頂壓低，招牌才放得進鈴蘭燈的旗子（y 11.1）底下。 */
const HEAD = 7.75;
const GLASSES: Opening = [-54, -45.6, 2.2, HEAD];
const PORCH: Opening = [-44.5, -39, 0, HEAD];
const CLOCKS: Opening = [-37.9, -29.5, 2.2, HEAD];
const UPPER: readonly Opening[] = [[-53, -47.6, 13.6, 17.9], [-36, -30.6, 13.6, 17.9]];
/** 門口往裡退多深；大玻璃的上緣，再上面是一排小格的氣窗。 */
const DEEP = 1.9;
const GLASS_TOP = 6.95;

const SIGN = board({
  text: '時計・眼鏡', ground: '#efe6ce', ink: '#26323a', wide: 0.64, from: 0.18, small: [['めがね調製', 0.028, 0.125], ['時計修理', 0.862, 0.112]], line: '#7c5a34', seed: 201,
});

/** 一副眼鏡：兩片鏡片的框、中間的橋、往後折的腳；[x, y] 是橋的中間，單位是畫布的像素。 */
function spectacles(pen: Parameters<SignPainter>[0], x: number, y: number, wide: number, color: string, round: boolean): void {
  pen.save();
  [pen.strokeStyle, pen.lineWidth] = [color, wide * 0.055];
  for (const side of [-1, 1]) {
    pen.beginPath();
    pen.ellipse(x + side * wide * 0.27, y, wide * (round ? 0.17 : 0.21), wide * 0.155, 0, 0, Math.PI * 2);
    pen.fillStyle = 'rgba(214,232,232,0.55)';
    pen.fill();
    pen.stroke();
    pen.beginPath();
    pen.moveTo(x + side * wide * 0.47, y - wide * 0.06);
    pen.lineTo(x + side * wide * 0.44, y - wide * 0.2);
    pen.stroke();
  }
  pen.beginPath();
  pen.arc(x, y, wide * 0.075, Math.PI, 0);
  pen.stroke();
  pen.restore();
}
/** 一排眼鏡放在墊布上，每一副前面一張小小的價錢牌。 */
const eyewear = (colors: readonly string[]): SignPainter => (pen, width, height) => {
  fillBox(pen, '#e8e0cc', 0, 0, width, height);
  const each = width / colors.length;
  colors.forEach((color, index) => {
    fillBox(pen, 'rgba(60,46,30,0.18)', each * (index + 0.16), height * 0.6, each * 0.68, height * 0.07);
    spectacles(pen, each * (index + 0.5), height * 0.42, each * 0.78, color, index % 3 === 1);
    fillBox(pen, '#fbf7ea', each * (index + 0.36), height * 0.76, each * 0.28, height * 0.16);
    fillBox(pen, '#b8281c', each * (index + 0.41), height * 0.81, each * 0.18, height * 0.06);
  });
};
const SHELVES = [eyewear(['#2a1c14', '#8a5a2a', '#1c1b1a', '#b98a3a', '#3a2418']), eyewear(['#b98a3a', '#2a1c14', '#5a2f22', '#1c1b1a', '#8a8f92'])] as const;
/** 一盤手錶：深藍的絨布，金的銀的圓錶與皮帶。 */
const watches: SignPainter = (pen, width, height) => {
  fillBox(pen, '#22304a', 0, 0, width, height);
  for (let index = 0; index < 5; index += 1) {
    const [x, y, r] = [width * (0.1 + 0.2 * index), height * 0.5, height * 0.17];
    fillBox(pen, index % 2 === 0 ? '#3a2214' : '#17130f', x - r * 0.55, height * 0.08, r * 1.1, height * 0.84);
    for (const [share, color] of [[1, index % 3 === 0 ? '#c9ccca' : '#d8ac55'], [0.78, '#f2ecd8']] as const) {
      pen.fillStyle = color;
      pen.beginPath();
      pen.arc(x, y, r * share, 0, Math.PI * 2);
      pen.fill();
    }
    pen.save();
    pen.translate(x, y);
    [pen.strokeStyle, pen.lineWidth] = ['#1d1a17', r * 0.1];
    pen.beginPath();
    for (const [deg, long] of [[155, 0.4], [60, 0.62]] as const) {
      pen.moveTo(0, 0);
      pen.lineTo(Math.sin((deg * Math.PI) / 180) * r * long, -Math.cos((deg * Math.PI) / 180) * r * long);
    }
    pen.stroke();
    pen.restore();
  }
};
/** 檢眼表：開口朝四個方向的圓環，一排比一排小。 */
const eyeChart: SignPainter = (pen, width, height) => {
  fillBox(pen, '#f1ede0', 0, 0, width, height);
  const rows = 7;
  for (let row = 0; row < rows; row += 1) {
    const [size, count, y] = [width * 0.13 * 0.8 ** row, Math.min(5, 1 + Math.ceil(row / 1.5)), height * (0.1 + 0.8 * (1 - 0.74 ** (row * 0.9)))];
    for (let index = 0; index < count; index += 1) {
      const gap = ((index * 3 + row * 2) % 4) * (Math.PI / 2);
      [pen.strokeStyle, pen.lineWidth] = ['#1d1a17', size * 0.42];
      pen.beginPath();
      pen.arc(width * (0.5 + (index - (count - 1) / 2) * 0.19), y, size * 0.8, gap + 0.35, gap + Math.PI * 2 - 0.35);
      pen.stroke();
    }
  }
};
/** 側牆上的海報：戴眼鏡的臉，底下紅的大字。 */
const poster: SignPainter = (pen, width, height) => {
  fillBox(pen, '#efe4c6', 0, 0, width, height);
  fillBox(pen, '#3f7f86', 0, 0, width, height * 0.5);
  pen.fillStyle = '#e8c79c';
  pen.beginPath();
  pen.ellipse(width / 2, height * 0.31, width * 0.27, height * 0.21, 0, 0, Math.PI * 2);
  pen.fill();
  spectacles(pen, width / 2, height * 0.29, width * 0.5, '#2a1c14', true);
  write(pen, 'めがね', [width * 0.08, height * 0.54, width * 0.84, height * 0.24], { color: '#b8281c', weight: 900 });
  write(pen, 'よく見える', [width * 0.12, height * 0.82, width * 0.76, height * 0.12], { color: '#1d1a17', weight: 700 });
};
/** 門口側牆上的琺瑯寒暖計：中間一根紅的酒精柱，兩旁是刻度。 */
const thermometer: SignPainter = (pen, width, height) => {
  fillBox(pen, '#1f4a8a', 0, 0, width, height);
  fillBox(pen, '#ece7d8', width * 0.06, height * 0.015, width * 0.88, height * 0.97);
  write(pen, '寒暖計', [width * 0.14, height * 0.035, width * 0.72, height * 0.08], { color: '#1f4a8a', weight: 900 });
  for (let step = 0; step <= 20; step += 1) {
    const [y, long] = [height * (0.15 + 0.031 * step), step % 5 === 0 ? 0.22 : 0.12];
    fillBox(pen, '#1d1a17', width * (0.38 - long), y, width * long, height * 0.004);
    fillBox(pen, '#1d1a17', width * 0.62, y, width * long, height * 0.004);
  }
  fillBox(pen, '#c3ccc8', width * 0.43, height * 0.14, width * 0.14, height * 0.66);
  fillBox(pen, '#c8261c', width * 0.46, height * 0.44, width * 0.08, height * 0.38);
  pen.fillStyle = '#c8261c';
  pen.beginPath();
  pen.arc(width / 2, height * 0.83, width * 0.12, 0, Math.PI * 2);
  pen.fill();
  write(pen, '時計・眼鏡', [width * 0.12, height * 0.89, width * 0.76, height * 0.07], { color: '#b8281c', weight: 900 });
};
/** 門玻璃上的金字。 */
const goldLeaf = (text: string): SignPainter => (pen, width, height) => {
  write(pen, text, [0, 0, width, height], { color: '#e2bd6c', font: 'mincho', outline: 'rgba(50,32,14,0.7)', outlineWidth: 0.06 });
};
const [GOLD_CLOCK, GOLD_GLASSES] = [goldLeaf('時計'), goldLeaf('眼鏡')] as const;

/** 西邊的側牆（朝東，本地的 x 是 z）：往西開的時候正對著它。 */
function onWestWall(room: Room, faces: SignFace[], x: number, hang: (wall: Room, own: SignFace[]) => void): void {
  const [wall, own]: [Room, SignFace[]] = [{ ...room, solid: [] }, []];
  hang(wall, own);
  const turn = (piece: BufferGeometry): BufferGeometry => piece.rotateY(WEST).translate(x, 0, 0);
  room.solid.push(...wall.solid.map(turn));
  faces.push(...own.map((face) => ({ ...face, shape: turn(face.shape) })));
}

/** 右邊的櫥窗：整面牆的掛鐘，前面兩階絨布的台子上是鬧鐘與手錶。 */
function clockWindow(shop: ShowaShop): void {
  const { parts, faces, options, low } = shop;
  const room = emptyRoom(options, 5031);
  const [x0, x1, y0] = CLOCKS;
  const back = -2.9;
  chamber(room, [x0, x1, y0 - 0.1, GLASS_TOP], [back, -0.42], 0x7a5a3a, 0xe2d2ae, 0xcdbf9e);
  const [oak, walnut, dark] = [0x8a5228, 0x5e3319, 0x3f2314] as const;
  octagonClock(room, faces, [-36.95, 5.6, back], 0.62, walnut);
  roundClock(room, faces, [-35.35, 6.05, back], 0.52, 'arabic', 0x9fb0a6);
  pillarClock(room, faces, [-34.05, 3.7, back], 1, 2.75, dark);
  roundClock(room, faces, [-32.75, 6.1, back], 0.46, 'bars', 0xc79a48);
  octagonClock(room, faces, [-31.55, 5.5, back], 0.66, oak);
  pillarClock(room, faces, [-30.2, 3.9, back], 0.84, 2.5, walnut);
  roundClock(room, faces, [-35.4, 4.75, back], 0.44, 'bars', 0xb8523a);
  roundClock(room, faces, [-32.75, 4.95, back], 0.4, 'arabic', 0x5f8fa0);
  onWestWall(room, faces, x1, (wall, own) => {
    pillarClock(wall, own, [-2.15, 4, 0], 0.86, 2.55, oak);
    octagonClock(wall, own, [-1.12, 5.75, 0], 0.5, walnut);
  });
  // 台子：酒紅的絨布，前低後高。
  for (const [high, front] of [[0.5, -0.6], [1.15, -1.45]] as const) {
    room.solid.push(chunk(x0 + 0.25, x1 - 0.25, y0 - 0.1, y0 + high, front - 0.85, front, shade(0x6a2430, 1.1 - 0.12 * high)));
  }
  const alarms = [[-37.2, 0xc8402e], [-35.9, 0xe2d8b8], [-34.6, 0x4f8a7c], [-33.2, 0xd9a33c], [-31.8, 0x4a6f9a], [-30.4, 0xc8402e]] as const;
  for (const [x, color] of low ? alarms.filter((_, index) => index % 2 === 0) : alarms) {
    alarmClock(room, faces, [x, y0 + 1.15, -1.75], 0.27, color);
  }
  const tray = [1.9, 0.62] as const;
  for (const x of [-36.4, -33.7, -31]) {
    faces.push({ size: tray, shape: flat(tray, [x, y0 + 0.72, -1.02], 180, -58), paint: watches, glow: 0.95, px: 72 });
  }
  furnish(parts, room, spread(x0, x1, 4).slice(0, -1).map((x) => ({ at: [x + 1.05, 6.8, -0.9], light: [1.15, 0.92, 0.6], reach: 2.7 })));
}

/** 左邊的櫥窗：檢眼表、三層玻璃架上的眼鏡、立著的大價目牌。 */
function glassesWindow(shop: ShowaShop): void {
  const { parts, faces, options, low } = shop;
  const room = emptyRoom(options, 5032);
  const [x0, x1, y0] = GLASSES;
  const back = -2.9;
  chamber(room, [x0, x1, y0 - 0.1, GLASS_TOP], [back, -0.42], 0x8a7350, 0x9db3ae, 0xcdbf9e);
  const chart = [1.35, 3.3] as const;
  faces.push({ size: chart, shape: flat(chart, [x1 - 0.95, 4.9, back + 0.06]), paint: eyeChart, glow: 0.95, px: 64 });
  const strip = [5.4, 0.86] as const;
  for (const [row, y] of [3, 4.25, 5.5].entries()) {
    const front = back + 1.5 - 0.35 * row;
    room.solid.push(chunk(x0 + 0.35, x0 + 6.05, y - 0.09, y, back, front, 0xb9ccc6));
    faces.push({ size: strip, shape: flat(strip, [x0 + 3.2, y + 0.42, front - 0.32], 180, -28), paint: SHELVES[row % 2] ?? SHELVES[0], glow: 0.92, px: 72 });
  }
  for (const [x, words, ink] of [[x0 + 0.5, '検眼無料', '#b8281c'], [x1 - 0.35, '老眼鏡', '#1d1a17']] as const) {
    const size = [0.5, 2] as const;
    faces.push({ size, shape: flat(size, [x, 5.3, -0.5]), paint: paperStrip(words, ink), glow: 0.85, px: 60 });
  }
  const portrait = [1.5, 2.1] as const;
  faces.push({ size: portrait, shape: flat(portrait, [x1 - 0.06, 5.35, -1.75], 270), paint: poster, glow: 0.92, px: 64 });
  // 一座木頭的小抽屜櫃，上面擺著擦鏡布的盒子。
  room.solid.push(
    chunk(x1 - 1.9, x1 - 0.25, y0 - 0.1, y0 + 1, -2.2, -1, 0x6a4424),
    ...(low ? [] : spread(y0, y0 + 0.9, 3).slice(0, -1).map((y) => sheet(x1 - 1.8, x1 - 0.35, y + 0.03, y + 0.27, -0.98, 0x86592f))),
  );
  furnish(parts, room, spread(x0, x1, 3).slice(0, -1).map((x) => ({ at: [x + 1.4, 6.8, -0.9], light: [1, 0.92, 0.72], reach: 3 })));
}

/** 往裡退的門口：兩側的牆、磨石子的地、兩扇寫著金字的玻璃門；裡面是玻璃櫃台與一牆的鐘。 */
function porch(shop: ShowaShop): void {
  const { parts, faces, options, low } = shop;
  // 比牆上的洞小一點點，不與洞口的側面疊在同一個平面上。
  const [x0, x1, top] = [PORCH[0] + 0.02, PORCH[1] - 0.02, PORCH[3] - 0.02];
  const side = shade(WALL, 0.94);
  parts.stucco.push(polygons([
    [new Vector3(x0, 0, 0), new Vector3(x0, 0, -DEEP), new Vector3(x0, top, -DEEP), new Vector3(x0, top, 0)],
    [new Vector3(x1, 0, -DEEP), new Vector3(x1, 0, 0), new Vector3(x1, top, 0), new Vector3(x1, top, -DEEP)],
    [new Vector3(x0, top, -DEEP), new Vector3(x1, top, -DEEP), new Vector3(x1, top, 0), new Vector3(x0, top, 0)],
  ], [side, side, shade(WALL, 1.1)]), panel(x0, x1, 7.3, top, -DEEP + 0.02, side));
  parts.stone.push(only(block(x0, x1, 0, 0.26, -DEEP - 0.1, -0.1, 0x9d9484), 'front', 'up'));
  const door = -DEEP + 0.1;
  slidingDoors(shop, [x0, x1, 0.26, 7.3], door, { leaves: 2, kick: 1.7, grid: [1, 2], color: PAINT });
  const [gauge, plate] = [[0.62, 3], [0.66, 2.6]] as const;
  faces.push(
    { size: gauge, shape: flat(gauge, [x1 - 0.04, 5.1, -0.95], 270), paint: thermometer, px: 72 },
    { size: plate, shape: flat(plate, [(x1 + CLOCKS[0]) / 2, 5.2, 0.045]), paint: enamelPlate('時計修理', '#1f3f6a', '#f4efe0', 214, { vertical: true }), px: 64 },
  );
  const word = [1.7, 0.86] as const;
  for (const [x, paint] of [[x0 + 1.4, GOLD_CLOCK], [x1 - 1.4, GOLD_GLASSES]] as const) {
    faces.push({ size: word, shape: flat(word, [x, 5.35, door + 0.02]), paint, cloth: true, px: 60 });
  }
  parts.inside.push(glowing(lathe(low, [[0.44, 0], [0.4, -0.14], [0.24, -0.27], [0.02, -0.31]], (x0 + x1) / 2, top - 0.02, -0.95, 0, 14), dim([2, 1.55, 0.95], powerOf(shop))));

  const room = emptyRoom(options, 5033);
  const { solid } = room;
  const back = -10.5;
  chamber(room, [x0 - 1.8, x1 + 1.8, 0.26, 8.8], [back, -DEEP - 0.1], 0x7d6a50, 0xc2ab80, 0x8a7550);
  solid.push(
    chunk(x0 - 1.4, x1 + 1.4, 0.26, 2.1, -7.6, -6, 0x5a3820), chunk(x0 - 1.4, x1 + 1.4, 2.1, 3.4, -7.6, -6, 0x9fb7b2), chunk(x0 - 1.4, x1 + 1.4, 3.4, 3.5, -7.65, -5.95, 0x3c2516),
  );
  const tray = [1.9, 0.62] as const;
  for (const x of [x0 - 0.2, x0 + 1.75, x0 + 3.7, x0 + 5.6]) {
    faces.push({ size: tray, shape: flat(tray, [x, 2.75, -5.96]), paint: watches, glow: 0.85, px: 72 });
  }
  octagonClock(room, faces, [x0 - 0.6, 6.6, back], 0.62, 0x5e3319);
  pillarClock(room, faces, [x0 + 1, 4.4, back], 1, 2.75, 0x3f2314);
  roundClock(room, faces, [x0 + 2.75, 6.7, back], 0.52, 'arabic', 0x9fb0a6);
  pillarClock(room, faces, [x0 + 4.5, 4.4, back], 1, 2.75, 0x5e3319);
  octagonClock(room, faces, [x0 + 6.1, 6.5, back], 0.62, 0x8a5228);
  pendant(room, (x0 + x1) / 2, 7, -6.6, 0.62, 8.8, 0x3f5f52, [2.8, 2.1, 1.2]);
  furnish(parts, room, [{ at: [(x0 + x1) / 2, 6.8, -6], light: [1.4, 1.05, 0.62], reach: 4.8 }]);
}

/** 東角掛出來的一副大眼鏡：兩個圓框、淡藍的鏡片；朝街的兩頭。中心在 (x, y, z)，wide 是整副多寬。 */
function bigGlasses(shop: ShowaShop, [x, y, z]: readonly [number, number, number], wide: number): void {
  const { parts, low } = shop;
  const [radius, half, frame] = [wide * 0.22, 0.14, 0x1f1c1a];
  const turn = (piece: BufferGeometry, way: 1 | -1): BufferGeometry => piece.rotateY((way * Math.PI) / 2).translate(x, y, z);
  const sides = low ? 9 : 20;
  for (const at of [-0.27 * wide, 0.27 * wide]) {
    const outer = oval(at, 0, radius, radius * 0.9, 0, 360 - 360 / sides, sides - 1);
    parts.metal.push(turn(rim(outer, -half, half, frame), 1));
    for (const way of [1, -1] as const) {
      parts.metal.push(turn(cutout(outer, half, frame), way));
      // 鏡片是乳白的玻璃，裡面有燈。
      parts.inside.push(turn(
        glowing(cutout(oval(at, 0, radius * 0.78, radius * 0.69, 0, 360 - 360 / sides, sides - 1), half + 0.03, 0), dim([0.92, 0.94, 0.84], powerOf(shop))), way,
      ));
    }
  }
  const iron = 0x2c2a27;
  parts.metal.push(
    only(bar([x, y + 0.12, z - wide * 0.07], [x, y + 0.12, z + wide * 0.07], 0.17, frame), 'left', 'right', 'up', 'down'),
    ...[z - 0.27 * wide, z + 0.27 * wide].map((at) => only(bar([x, y + radius * 0.85, at], [x, y + 1.15, at], 0.06, iron), 'left', 'right', 'front', 'back')),
    only(bar([x, y + 1.15, 0], [x, y + 1.15, z + wide * 0.36], 0.1, iron), 'left', 'right', 'up', 'down', 'front'),
    only(bar([x, y + 2, 0], [x, y + 1.18, z + wide * 0.2], 0.06, iron), 'left', 'right', 'up', 'down'),
  );
}

function front(shop: ShowaShop): void {
  const { parts, faces, low, rng, options } = shop;
  mortar(shop, [X0, X1, 0, BODY.top], 0, WALL, [GLASSES, PORCH, CLOCKS, ...UPPER], 0.42);
  for (const [x0, x1] of [GLASSES, CLOCKS]) {
    showWindow(shop, [x0, x1, 2.2, GLASS_TOP], 3, PAINT);
    lights(shop, [x0, x1, GLASS_TOP + 0.12, HEAD], -0.22, [low ? 4 : 9, 1], PAINT, 0.12);
    parts.inside.push(frosted(shop, [x0, x1, GLASS_TOP + 0.02, HEAD], -0.32, dim([0.98, 0.74, 0.42], 0.9 * powerOf(shop))));
    parts.enamel.push(tiled([x0, x1], [0.26, 2], 0.045, low ? 1.2 : 0.435, 0x5a4a3c, (column, row) => shade((column + row) % 7 === 0 ? 0x9a6a48 : 0x74402f, 0.8 + 0.4 * rng())));
    parts.stone.push(only(block(x0 - 0.18, x1 + 0.18, 1.98, 2.2, -0.42, 0.05, 0xa89f8c), 'front', 'up', 'left', 'right'));
  }
  parts.stone.push(
    only(block(X0, PORCH[0], 0, 0.24, -0.3, 0.05, 0x86806f), 'front', 'up'), only(block(PORCH[1], X1, 0, 0.24, -0.3, 0.05, 0x86806f), 'front', 'up'),
  );

  // 樓上：兩邊的壁柱、上下兩道線腳、女兒牆底下一顆一顆的齒飾；低低的太陽從西邊擦過來，凸出來的地方都有光有影。
  const ends = low ? [] : (['left', 'right'] as const);
  const relief = (x0: number, x1: number, y0: number, y1: number, out: number, tone: number): void => {
    parts.stucco.push(only(block(x0, x1, y0, y1, 0, out, shade(WALL, tone)), 'front', 'up', 'down', ...ends));
  };
  // 中間的兩根對著高起來的那一段；鈴蘭燈（x = −46）的底板落在旁邊平的牆上。
  for (const x of [X0, -45.4, -39, X1 - 0.9]) {
    relief(x, x + 0.9, 12.55, 19.2, 0.16, 0.97);
  }
  relief(X0, X1, 12.3, 12.55, 0.24, 1.05);
  relief(X0, X1, 19.2, 19.42, 0.2, 0.96);
  relief(X0, X1, 19.78, 20.1, 0.42, 1.06);
  for (const x of low ? [] : spread(X0 + 0.2, X1 - 0.55, 34)) {
    relief(x, x + 0.35, 19.42, 19.78, 0.32, 0.98);
  }
  for (const [index, hole] of UPPER.entries()) {
    relief(hole[0] - 0.25, hole[1] + 0.25, 18.05, 18.3, 0.3, 1.04);
    relief(hole[0] - 0.2, hole[1] + 0.2, 13.32, 13.58, 0.26, 1);
    woodWindow(shop, -0.12, { hole, life: index === 0 ? 'curtain' : 'paper', leaves: 2, rows: 3, color: PAINT, bright: 0.9 });
  }
  // 高起來的那一段中間嵌著一個圓鐘。
  const [cx, cy] = [-41.75, 16.5];
  parts.stucco.push(
    cutout(oval(cx, cy, 2.05, 2.05, 0, low ? 324 : 345, low ? 9 : 23), 0.2, shade(WALL, 1.08)),
    rim(oval(cx, cy, 2.05, 2.05, 0, low ? 324 : 345, low ? 9 : 23), 0, 0.2, shade(WALL, 0.9)),
  );
  parts.metal.push(cutout(oval(cx, cy, 1.72, 1.72, 0, low ? 324 : 345, low ? 9 : 23), 0.24, 0x2c3a34));
  faces.push(dialFace(low, [cx, cy, 0.29], 1.58, 'roman', 1.05, 44));
  crack(shop, [-46.4, 13.4], 100, 1.6, 0);
  crack(shop, [-30.4, 18.6], 62, 1.6, 0);
  crack(shop, [-38.6, 2.4], 110, 1.5, 0);
  parts.stains.push(
    streaks(options.detail)(-41.75, 25, 19.15, low ? 9 : 24, 3.2, 0, 211), streaks(options.detail)(-41.75, 25, 12.25, low ? 5 : 10, 1.2, 0, 212),
    streaks(options.detail)(cx, 3, 14.4, 5, 1.6, 0, 213),
  );
}

/** 招牌上面的日光燈：一根燈管、鐵皮的燈罩、兩根撐出來的架子。 */
function tubeLamp({ parts, options, low }: ShowaShop, x: number, y: number, z: number): void {
  const shell = 0x6d7a72;
  parts.metal.push(
    only(block(x - 2.1, x + 2.1, y + 0.1, y + 0.2, z - 0.28, z + 0.28, shell), 'front', 'left', 'right', 'up'),
    ...[-1.7, 1.7].map((dx) => only(bar([x + dx, y + 0.45, 0], [x + dx, y + 0.18, z], 0.07, 0x3a3f3b), 'left', 'right', 'up', 'down')),
  );
  parts.inside.push(glowing(
    low
      ? sheet(-2, 2, -0.09, 0.09, 0, 0).rotateX(Math.PI / 2).translate(x, y + 0.06, z)
      : turned([[0.075, -2], [0.075, 2]], 0, 0, 0, 0, 6).rotateZ(Math.PI / 2).translate(x, y + 0.02, z),
    options.lampsLit ? [2.3, 2.15, 1.75] : [0.6, 0.6, 0.56],
  ));
}

function build(shop: ShowaShop): void {
  front(shop);
  clockWindow(shop);
  glassesWindow(shop);
  porch(shop);
  signBoard(shop, [X0 + 0.35, X1 - 0.35, 7.98, 10.96], 0.46, SIGN, 0x4a3524, { px: 62 });
  for (const x of [-49.4, -34.6]) {
    tubeLamp(shop, x, 11.42, 1.4);
  }
  streetClock(shop, [-29.4, 15.4, 1.95], 1.08, 0x35403b);
  bigGlasses(shop, [-54.1, 14.6, 1.75], 2.7);
  billboardShell(shop, BODY);
  antenna(shop, [-50, 17.5, -8], 5, 25);
}

const WARM = 0xffd4a0;
const MASS: BuildingBlock = { x0: X0, x1: X1, front: 0, back: -BODY.depth, top: BODY.top };
export const WATCH: ShowaHouse = {
  build,
  blocks: [MASS],
  // 門口退進去的地方，光照得到。
  solids: [
    { ...MASS, x1: PORCH[0] }, { ...MASS, x0: PORCH[1] }, { ...MASS, x0: PORCH[0], x1: PORCH[1], front: -DEEP }, { ...MASS, x0: PORCH[0], x1: PORCH[1], base: PORCH[3] },
  ],
  lights: [
    { at: [-33.7, 4.8, 0.4], facing: 180, size: [8.2, 4.6], color: WARM, strength: 1.25 },
    { at: [-49.8, 4.8, 0.4], facing: 180, size: [8.2, 4.6], color: WARM, strength: 1 },
    { at: [-41.75, 4.4, 0.4 - DEEP], facing: 180, size: [5, 5.4], color: 0xffc78c, strength: 0.6 },
    ...[-49.4, -34.6].map((x): LightPanel => ({ at: [x, 11.3, 1.5], facing: 'all', size: [4, 0.4], color: 0xfff0d2, strength: 0.42 })),
    ...[90, 270].map((facing): LightPanel => ({ at: [facing === 90 ? -28.9 : -29.9, 15.4, 1.95], facing, size: [1.9, 1.9], color: 0xffe6bc, strength: 0.16 })),
    { at: [-41.75, 16.5, 0.45], facing: 180, size: [3, 3], color: 0xffe6bc, strength: 0.22 },
    { at: [-33.3, 15.7, 0.4], facing: 180, size: [5.2, 4], color: 0xffb468, strength: 0.38 },
    { at: [-50.3, 15.7, 0.4], facing: 180, size: [5.2, 4], color: 0xffb468, strength: 0.32 },
  ],
};
