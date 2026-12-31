// 5-3 昭和商店街南側：「たばこ」。山牆朝街的小房子，灰泥牆露出柱子與樑；正對著玩家的停車格。
// 左邊是貼瓷磚的小櫃台與玻璃窗，窗裡一排一排的菸盒；中間凹進去的架子上一台紅色的公用電話；右邊是住家的拉門。
// 單位是英尺；正面朝 +Z（北），x 往西，牆面在 z = 0，y = 0 是柏油。
import { Vector3 } from 'three';
import { createRng } from '../core/rng';
import type { LightPanel } from '../render/lightBake';
import { timber } from './backyardHouses';
import { tiled } from './diningKit';
import { chunk } from './diningRoomKit';
import { fluorescent } from './interiorKit';
import { fillBox, flat, type SignPainter } from './japanSigns';
import { dim } from './cinemaKit';
import { cutout, oval } from './nightNorthKit';
import { chamber, emptyRoom, furnish, level, pendant, quad, sheet, side, spread, type Room } from './nightSouthKit';
import { bar, block, only, polygons, shade, type Point } from './partShapes';
import { octagonClock } from './showaClocks';
import { groundFrame, houseBlock, timberShell, transom, type TimberHouse } from './showaHouseKit';
import { bladeSign, crack, lathe, lights, planks, shadeLamp, signBoard, slidingDoors, type ShowaHouse, type ShowaShop } from './showaKit';
import { board, dayCalendar, enamelPlate, paperStrip, tallSign } from './showaSignKit';
import type { Opening } from './storefrontKit';
import { pipe } from './tubes';

const [X0, X1] = [-1.9, 14.3] as const;
const FRAME = 0x4d3625;
const WALL = 0xcab88f;
const HOUSE: TimberHouse = {
  x: [X0, X1], depth: 26, gabled: true, eave: 17.2, tone: 0x64696b, clad: 'mortar', color: WALL, from: 8.7, frame: FRAME, plaster: true,
  windows: [{ hole: [2, 10.4, 12.35, 15.55], life: 'paper', leaves: 4, rail: 0.7, hood: 1.35, bright: 0.95 }],
};
/** 櫃台的窗、放電話的凹處、住家的門。 */
const SHOP: Opening = [-1.5, 6.1, 3.42, 6.8];
const PHONE: Opening = [6.5, 8.9, 0.3, 8.3];
const DOOR: Opening = [9.3, 13.88, 0.12, 6.9];
const RED = '#c8261c';
const BLADE_X = -1.25;

const SIGN = board({ text: 'たばこ', ground: RED, ink: '#fff6e6', wide: 0.62, from: 0.19, line: '#fff6e6', seed: 241 });
const BLADE = tallSign('たばこ', RED, '#fff6e6', 242, '#fff6e6');
/** 玻璃窗後面的菸盒：一格一格，只有色塊、圓與斜線，沒有字。 */
const packs: SignPainter = (pen, width, height) => {
  const rng = createRng(243);
  fillBox(pen, '#d8cba8', 0, 0, width, height);
  const inks = ['#b8281c', '#1f4a8a', '#e8dfc6', '#2f6a4a', '#d9a02a', '#5a2f4a', '#c9ccc6', '#7a3a1c'] as const;
  const [columns, rows] = [13, 4];
  for (let row = 0; row < rows; row += 1) {
    fillBox(pen, '#6a4a2e', 0, height * ((row + 0.93) / rows), width, height * 0.025);
    for (let column = 0; column < columns; column += 1) {
      const [x, y, w, h] = [(width * (column + 0.1)) / columns, height * ((row + 0.14) / rows), (width * 0.8) / columns, (height * 0.79) / rows];
      const [base, mark] = [inks[Math.floor(rng() * inks.length)] ?? RED, inks[Math.floor(rng() * inks.length)] ?? RED];
      fillBox(pen, base, x, y, w, h);
      const kind = Math.floor(rng() * 3);
      pen.fillStyle = mark;
      if (kind === 0) {
        pen.beginPath();
        pen.arc(x + w / 2, y + h * 0.42, w * 0.3, 0, Math.PI * 2);
        pen.fill();
      } else {
        fillBox(pen, mark, x, y + h * (kind === 1 ? 0.3 : 0.62), w, h * (kind === 1 ? 0.34 : 0.14));
      }
      fillBox(pen, 'rgba(255,255,255,0.35)', x, y, w * 0.1, h);
    }
  }
};

/** 招財貓：坐著的身體、頭、耳朵、舉起來的手、紅項圈。 */
function luckyCat({ solid, low }: Room, x: number, y: number, z: number): void {
  const white = 0xf0eadb;
  solid.push(
    lathe(low, [[0.24, 0], [0.27, 0.14], [0.2, 0.42], [0.14, 0.5]], x, y, z, white, 10), lathe(low, [[0.13, 0.46], [0.23, 0.58], [0.22, 0.76], [0.02, 0.88]], x, y, z, white, 10),
    ...[-0.13, 0.13].map((dx) => cutout([[x + dx - 0.08, y + 0.8], [x + dx + 0.08, y + 0.8], [x + dx * 1.35, y + 1]], z + 0.04, 0xd98a5a)),
    chunk(x + 0.17, x + 0.29, y + 0.4, y + 0.86, z + 0.02, z + 0.16, white), sheet(x - 0.15, x + 0.15, y + 0.44, y + 0.5, z + 0.25, 0xb8281c),
    ...[-0.08, 0.08].map((dx) => sheet(x + dx - 0.02, x + dx + 0.02, y + 0.66, y + 0.7, z + 0.24, 0x1f1a17)),
  );
}

/** 櫃台後面：亮著燈的小房間，左右兩格玻璃櫃的菸盒，中間坐人的地方。 */
function kiosk(shop: ShowaShop): void {
  const { parts, faces, options } = shop;
  const room = emptyRoom(options, 5051);
  const { solid } = room;
  const [x0, x1, y0] = SHOP;
  const back = -6.4;
  chamber(room, [x0 + 0.05, x1 + 0.2, 2.2, 8.3], [back, -0.4], 0xa0905e, 0xc4ab7c, 0x7a6248);
  // 兩格玻璃櫃：菸盒的正面，上面擺著招財貓與糖果罐。
  for (const [a, b] of [[x0 + 0.1, 1.5], [4.1, x1 - 0.05]] as const) {
    const size = [b - a, 1.62] as const;
    solid.push(chunk(a, b, y0, y0 + 1.72, -1.5, -0.62, 0x6a4a2e));
    faces.push({ size, shape: flat(size, [(a + b) / 2, y0 + 0.86, -0.59]), paint: packs, glow: 0.98, px: 64 });
  }
  luckyCat(room, 0.6, y0 + 1.72, -1);
  solid.push(
    lathe(room.low, [[0.28, 0], [0.3, 0.1], [0.3, 0.5]], -0.7, y0 + 1.72, -1, 0xc88a3a, 9),
    lathe(room.low, [[0.3, 0.5], [0.24, 0.66], [0.02, 0.7]], -0.7, y0 + 1.72, -1, 0xb8342a, 9),
    lathe(room.low, [[0.2, 0], [0.26, 0.3], [0.12, 0.5]], 5.1, y0 + 1.72, -1, 0x4f7a8a, 9),
  );
  // 後面的牆：抽屜櫃、層架上一條一條的菸、日曆與掛鐘。
  solid.push(chunk(-1.42, 1.4, 2.2, 5.1, back, back + 1.4, 0x6a4022), sheet(2.1, 5.9, 2.2, 6.9, back + 0.06, 0x5a3a24), sheet(2.35, 5.65, 2.4, 6.7, back + 0.1, 0xe0cd98, 2, 3));
  for (const [row, y] of spread(2.4, 5, 3).slice(0, -1).entries()) {
    solid.push(sheet(-1.3, -0.08, y, y + 0.76, back + 1.42, shade(0x8a5a32, 1 + 0.06 * row)), sheet(0.06, 1.28, y, y + 0.76, back + 1.42, shade(0x8a5a32, 1.1 - 0.05 * row)));
  }
  for (const x of [3.17, 4, 4.83]) {
    solid.push(sheet(x - 0.03, x + 0.03, 2.4, 6.7, back + 0.12, 0x7a5a38));
  }
  octagonClock(room, faces, [-0.3, 7, back], 0.52, 0x5e3319);
  const page = [0.95, 1.4] as const;
  faces.push({ size: page, shape: flat(page, [1.35, 6.7, back + 0.08]), paint: dayCalendar('四月', '6', '火曜日'), glow: 0.88, px: 48 });
  room.lights.push(fluorescent((x0 + x1) / 2, 6.62, -0.72, x1 - x0 - 1, dim([2.3, 2.1, 1.65], room.power)));
  pendant(room, 2.8, 6.4, -3.6, 0.5, 8.3, 0xd9d3c2, [2.9, 2.1, 1.1]);
  furnish(parts, room, [
    { at: [2.8, 6.2, -3.2], light: [1.3, 0.92, 0.5], reach: 3.8 }, { at: [0, 6.5, -0.5], light: [0.8, 0.7, 0.48], reach: 2.2 },
    { at: [5, 6.5, -0.5], light: [0.8, 0.7, 0.48], reach: 2.2 },
  ]);
}

/** 紅色的公用電話：斜的機身、白的轉盤、橫放的話筒、捲著的線。 */
function telephone({ solid, low }: Room, [x, y, z]: Point): void {
  const red = 0xb82a20;
  // 底下深、上面淺，正面才是斜的。
  const at = (side: number, up: number, out: number): Vector3 => new Vector3(x + side * 0.46, y + up, z + out);
  solid.push(polygons([
    [at(-1, 0, 0.42), at(1, 0, 0.42), at(1, 0.62, 0.08), at(-1, 0.62, 0.08)], [at(-1, 0.62, 0.08), at(1, 0.62, 0.08), at(1, 0.62, -0.42), at(-1, 0.62, -0.42)],
    [at(-1, 0, -0.42), at(-1, 0, 0.42), at(-1, 0.62, 0.08), at(-1, 0.62, -0.42)], [at(1, 0, 0.42), at(1, 0, -0.42), at(1, 0.62, -0.42), at(1, 0.62, 0.08)],
  ], [red, shade(red, 1.1), shade(red, 0.86), shade(red, 0.86)]), lathe(low, [[0.1, 0], [0.1, 0.12]], x, y + 0.6, z - 0.14, shade(red, 0.8), 8));
  solid.push(...[[0.3, 0xeae4d4, 0], [0.13, 0xc9a23a, 0.02]].map(([radius = 0, color = 0, out = 0]) => cutout(
    oval(0, 0, radius, radius, 0, low ? 300 : 336, low ? 5 : 14), out, color,
  ).rotateX(-0.5).translate(x, y + 0.33, z + 0.29)));
  if (!low) {
    solid.push(...Array.from({ length: 10 }, (_, hole) => {
      const angle = (hole * 0.52 + 0.5) * 1;
      return cutout(oval(0.215 * Math.cos(angle), 0.215 * Math.sin(angle), 0.036, 0.036, 0, 288, 4), 0.012, 0x7a1c16).rotateX(-0.5).translate(x, y + 0.33, z + 0.29);
    }));
  }
  solid.push(
    chunk(x - 0.5, x + 0.5, y + 0.76, y + 0.87, z - 0.2, z - 0.06, shade(red, 0.92)),
    ...[-0.5, 0.5].map((dx) => lathe(low, [[0.13, 0], [0.15, 0.1], [0.08, 0.22]], x + dx, y + 0.64, z - 0.13, shade(red, 0.92), 8)),
  );
}

/** 電話的凹處：板子的背牆、架子，上面一塊藍的琺瑯牌，頂上一顆燈。 */
function phoneNook(shop: ShowaShop): void {
  const { parts, faces, options, low, rng } = shop;
  const room = emptyRoom(options, 5052);
  const { solid } = room;
  const [x0, x1, y0, y1] = PHONE;
  const back = -1.5;
  const behind = back - 0.03;
  const boards = spread(x0, x1, low ? 2 : 5);
  solid.push(
    // 板子的縫後面是暗的；頂上封起來。
    sheet(x0, x1, y0, y1, behind, 0x24170f), level(x0, x1, behind, 0, y1 - 0.02, 0x4a3321, 1, 1, false),
    ...boards.slice(1).map((right, index) => sheet(boards[index] ?? x0, right - 0.02, y0, y1, back, shade(0x7a5636, 0.9 + 0.25 * rng()), 1, low ? 1 : 3)),
    chunk(x0, x1, 3.2, 3.36, back, -0.1, 0x8a6440), chunk(x0 + 0.1, x1 - 0.1, 1.6, 1.7, back, -0.4, 0x6a4a2e),
    ...[0.35, 0.72, 1.1].map((dx, index) => chunk(x0 + dx, x0 + dx + 0.3, 1.7, 2.5, back + 0.1, -0.6, [0xd9c04a, 0x9fb0a6, 0xd9c04a][index] ?? 0xd9c04a)),
    side(x0, behind, -0.5, y0, y1, 0x6a4a30, 1, 3, 1), side(x1, behind, -0.5, y0, y1, 0x6a4a30, 1, 3, -1),
  );
  telephone(room, [(x0 + x1) / 2, 3.36, -0.72]);
  const plate = [1.75, 1.05] as const;
  faces.push({ size: plate, shape: flat(plate, [(x0 + x1) / 2, 6.35, back + 0.05]), paint: enamelPlate('公衆電話', '#1f4a8a', '#fbf6ea', 244), glow: 0.95, px: 84 });
  pendant(room, (x0 + x1) / 2, 7.35, -0.75, 0.36, y1, 0x3f5f52, [2.9, 2, 1]);
  furnish(parts, room, [{ at: [(x0 + x1) / 2, 7.1, -0.5], light: [1.25, 0.86, 0.46], reach: 2.7 }]);
  parts.stone.push(only(block(x0, x1, 0, 0.28, back, 0, 0x8b867a), 'front', 'up'));
}

function groundFloor(shop: ShowaShop): void {
  const { parts, faces, low, rng } = shop;
  groundFrame(shop, [[X0, SHOP[0]], [SHOP[1], PHONE[0]], [PHONE[1], DOOR[0]], [DOOR[1], X1]], 8.3, FRAME);
  const [x0, x1, y0, y1] = SHOP;
  // 櫃台：天藍的小瓷磚，中間夾著深的、上面一道粉紅；人造石的檯面。
  parts.enamel.push(tiled([x0, x1], [0.3, y0 - 0.22], 0.04, low ? 1 : 0.315, 0x9aa09a, (_column, row) =>
    shade(!low && row === 7 ? 0xc98a84 : rng() < 0.16 ? 0x4f7f92 : 0x8fb4ba, 0.86 + 0.24 * rng())));
  parts.stone.push(only(block(x0, x1, 0, 0.3, -0.3, 0.02, 0x86806f), 'front', 'up'), only(block(x0, x1, y0 - 0.22, y0, -1.6, 0.05, 0xb5ab96), 'front', 'up'));
  // 玻璃窗：左右固定的、中間一扇小窗拉開。
  const z = -0.14;
  for (const [a, b, columns] of [[x0, 1.5, 2], [4.1, x1, 1]] as const) {
    lights(shop, [a + 0.12, b - 0.12, y0 + 0.14, y1 - 0.14], z - 0.04, [columns, 1], FRAME, 0.1);
    parts.wood.push(
      ...[a, b - 0.14].map((x) => timber([x, x + 0.14], [y0, y1], [z - 0.12, z], FRAME, rng, 'front', 'left', 'right')),
      timber([a + 0.14, b - 0.14], [y0, y0 + 0.16], [z - 0.12, z], FRAME, rng, 'front', 'up'),
      timber([a + 0.14, b - 0.14], [y1 - 0.16, y1], [z - 0.12, z], FRAME, rng, 'front', 'down'),
    );
  }
  parts.wood.push(
    timber([1.5, 4.1], [y1 - 0.16, y1], [z - 0.12, z], FRAME, rng, 'front', 'down'), timber([1.5, 4.1], [y0 + 2.05, y0 + 2.2], [z - 0.12, z], FRAME, rng, 'front', 'down', 'up'),
  );
  lights(shop, [1.5, 4.1, y0 + 2.2, y1 - 0.16], z - 0.04, [2, 1], FRAME, 0.08);
  lights(shop, [2.9, 4.1, y0, y0 + 2.05], z - 0.1, [1, 1], FRAME, 0.1);
  parts.wood.push(timber([2.8, 2.94], [y0, y0 + 2.05], [z - 0.18, z - 0.06], FRAME, rng, 'front', 'left', 'right'));
  transom(shop, [x0, x1, 7.05, 8.3], FRAME, [0.98, 0.66, 0.32]);
  phoneNook(shop);

  transom(shop, [DOOR[0], DOOR[1], 7.1, 8.3], FRAME, [0.7, 0.46, 0.22]);
  slidingDoors(shop, DOOR, -0.16, { leaves: 2, kick: 2.2, grid: [3, 3], color: FRAME, frosted: { top: 6.7, light: [0.82, 0.52, 0.25] } });
  parts.stone.push(only(block(DOOR[0], DOOR[1], 0, 0.12, -0.6, -0.02, 0x97928a), 'front', 'up'));
  for (const [x, words, ink] of [[1.92, '両替お断り', '#1d1a17'], [3.55, 'マッチあります', '#b8281c']] as const) {
    const size = [0.42, 1.05] as const;
    faces.push({ size, shape: flat(size, [x, y0 + 2.75, z - 0.02]), paint: paperStrip(words, ink), glow: 0.85, px: 72 });
  }
}

/** 二樓的灰泥牆上露出來的柱子與樑，山牆頂的直柱。 */
function halfTimber({ parts, low, rng }: ShowaShop): void {
  const [middle, sides] = [(X0 + X1) / 2, low ? [] : (['left', 'right'] as const)];
  for (const x of [1, 11]) {
    parts.wood.push(timber([x, x + 0.4], [8.75, 17], [-0.1, 0.1], FRAME, rng, 'front', ...sides));
  }
  for (const [x0, x1, y] of [[X0, X1, 11.55], [X0, 1, 14.4], [11.4, X1, 14.4]] as const) {
    parts.wood.push(timber([x0, x1], [y, y + 0.34], [-0.1, 0.08], FRAME, rng, 'front', 'up', 'down'));
  }
  parts.wood.push(
    timber([middle - 0.18, middle + 0.18], [17, 18.42], [-0.1, 0.12], FRAME, rng, 'front', ...sides),
    timber([middle - 4.4, middle + 4.4], [18.75, 19.05], [-0.1, 0.1], FRAME, rng, 'front', 'up', 'down'),
  );
}

function build(shop: ShowaShop): void {
  const { parts, faces, low, rng } = shop;
  groundFloor(shop);
  kiosk(shop);
  timberShell(shop, HOUSE);
  halfTimber(shop);
  signBoard(shop, [X0 + 0.55, 7, 8.95, 11.3], 0.95, SIGN, 0x9a231b, { thick: 0.95, glow: 1.1, px: 60 });
  // 直招牌掛得比鈴蘭燈的旗子（z 1–2.5）更外面一點，從街的東頭看過來才不會被擋住。
  bladeSign(shop, BLADE_X, [12.3, 16.2], [1.4, 3.25], BLADE, 0x8a1f18, { glow: 1.15, px: 52 });
  for (const [x, wide, high, paint] of [
    [8.1, 1.4, 1.8, enamelPlate('塩', '#1f4a8a', '#fbf6ea', 245)], [9.42, 0.94, 1.8, enamelPlate('切手', '#f0ead8', '#a8261c', 246, { vertical: true })],
    [10.46, 0.94, 1.8, enamelPlate('印紙', '#2f6a3a', '#fbf6ea', 247, { vertical: true })],
  ] as const) {
    faces.push({ size: [wide, high], shape: flat([wide, high], [x, 10.05, 0.05]), paint, px: 72 });
  }
  shadeLamp(shop, [11.5, 11.75, 1.4], 0, 0x3f5f52);
  // 住家的電錶：釘在牆上的木板、圓的玻璃罩、往上走的電線管。
  parts.wood.push(timber([12.75, 13.6], [9.05, 10.35], [0, 0.1], 0x5a4632, rng, 'front', 'left', 'right', 'up', 'down'));
  parts.metal.push(
    lathe(low, [[0.3, 0], [0.32, 0.12], [0.3, 0.26], [0.02, 0.32]], 0, 0, 0, 0x3a3f42, 14).rotateX(Math.PI / 2).translate(13.18, 9.8, 0.1),
    only(block(13.02, 13.34, 9.1, 9.4, 0.1, 0.3, 0x2f3335), 'front', 'left', 'right', 'up', 'down'),
    pipe([[13.18, 16.4, 0.1], [13.18, 10.3, 0.1]], 0.05, 0x4a453d, low ? 3 : 5, 'open'),
  );
  parts.enamel.push(cutout(oval(13.18, 9.86, 0.17, 0.17, 0, low ? 300 : 330, low ? 5 : 11), 0.43, 0xd9d5c6));
  parts.wood.push(planks([quad(X0, X1, 8.62, 8.78, 0.02)], shade(FRAME, 0.9), 0, rng));
  crack(shop, [12.4, 14.2], -70, 1.7, 0);
  crack(shop, [-1.3, 11.4], -60, 1.2, 0);
  parts.metal.push(only(bar([7.7, 8.3, 0.06], [7.7, 8.62, 0.06], 0.05, 0x2b2825), 'left', 'right', 'front'));
}

const WARM = 0xffc07c;
export const TOBACCO: ShowaHouse = {
  build,
  blocks: [houseBlock(HOUSE)],
  solids: [houseBlock(HOUSE)],
  lights: [
    { at: [2.3, 5.2, 0.4], facing: 180, size: [7.4, 3.4], color: WARM, strength: 0.95 },
    { at: [7.7, 4.6, 0.4], facing: 180, size: [2.2, 5], color: WARM, strength: 0.4 },
    { at: [11.6, 4.4, 0.4], facing: 180, size: [4.4, 4.4], color: 0xffb468, strength: 0.4 },
    { at: [2.9, 10.1, 1.3], facing: 180, size: [8, 2.1], color: 0xff5a40, strength: 0.42 },
    ...[90, 270].map((facing): LightPanel => ({ at: [BLADE_X + (facing === 90 ? 0.5 : -0.5), 14.25, 2.3], facing, size: [1.8, 3.8], color: 0xff5a40, strength: 0.24 })),
    { at: [11.5, 11.55, 1.4], facing: 'down', size: [0.9, 0.9], color: 0xffc27c, strength: 0.42, focus: 1.6 },
    { at: [6.2, 13.9, 0.7], facing: 180, size: [8, 3.2], color: 0xffb468, strength: 0.48 },
  ],
};
