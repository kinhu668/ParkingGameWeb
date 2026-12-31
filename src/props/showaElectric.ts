// 5-3 昭和商店街北側：「電器 ひかり堂」。木框的大櫥窗裡擺著有腳的電視、收音機、電扇與洗衣機，天花板掛滿燈罩；
// 紅的橫招牌、西角一塊藍的直招牌「テレビ」。單位是英尺；x 是關卡的 x，牆面在 z = 0，y = 0 是柏油。
import type { BufferGeometry } from 'three';
import type { LightPanel } from '../render/lightBake';
import { dim } from './cinemaKit';
import { chunk, stacked } from './diningRoomKit';
import { fluorescent, glowing, type Rgb } from './interiorKit';
import { fillBox, flat, type SignPainter } from './japanSigns';
import { cutout, oval } from './nightNorthKit';
import { chamber, emptyRoom, furnish, pendant, quad, sheet, spread, type Room } from './nightSouthKit';
import { block, only, polygons, shade, type Point } from './partShapes';
import type { Spot } from './plazaStores';
import { groundFrame, houseBlock, innerSides, showWindow, timberShell, transom, type TimberHouse } from './showaHouseKit';
import { bladeSign, lathe, planks, shadeLamp, signBoard, slidingDoors, type ShowaHouse, type ShowaShop } from './showaKit';
import { board, paperStrip, tallSign } from './showaSignKit';
import { panel, type Opening } from './storefrontKit';

const [X0, X1] = [24.44, 46.44] as const;
const FRAME = 0x55402f;
const HOUSE: TimberHouse = {
  x: [X0, X1], depth: 19.7, eave: 19.5, tone: 0x666a6b, clad: 'mortar', color: 0xa39b8a, from: 8.7, frame: FRAME,
  windows: [{ hole: [28.4, 34.8, 13.3, 17.5], life: 'paper', leaves: 4, rail: 0.75, bright: 0.95 }, { hole: [37.8, 44.2, 13.3, 17.5], life: 'dark', leaves: 4, rail: 0.75 }],
};
const LEFT: Opening = [24.95, 33.2, 2, 6.9];
const DOOR: Opening = [33.6, 38.3, 0.12, 6.9];
const RIGHT: Opening = [38.7, 45.93, 2, 6.9];
const LIGHT: Rgb = [1.02, 0.68, 0.34];

const SIGN = board({
  text: '電器ひかり堂', ground: '#b8322a', ink: '#f6f0e2', wide: 0.6, from: 0.2, small: [['ラジオ', 0.035, 0.12], ['修理', 0.86, 0.09]], line: '#f0dcae',
  shadow: 'rgba(60,10,6,0.55)', seed: 51,
});
const BLADE = tallSign('テレビ', '#1f4a8a', '#f8f6ee', 52, '#e8c04a');

/** 黑白電視的畫面，映像管四個角圓圓的，外面一圈黑的邊。 */
const tube = (scene: SignPainter): SignPainter => (pen, width, height) => {
  fillBox(pen, '#1a1b1c', 0, 0, width, height);
  pen.save();
  pen.beginPath();
  pen.moveTo(width * 0.5, height * 0.05);
  for (const [cornerX, cornerY, x, y] of [[0.97, 0.03, 0.96, 0.5], [0.97, 0.97, 0.5, 0.95], [0.03, 0.97, 0.04, 0.5], [0.03, 0.03, 0.5, 0.05]] as const) {
    pen.bezierCurveTo(
      width * (x === 0.5 ? cornerX : (cornerX + 0.5) / 2 + (cornerX > 0.5 ? 0.16 : -0.16)), height * cornerY, width * cornerX,
      height * (y === 0.5 ? cornerY : (cornerY + 0.5) / 2 + (cornerY > 0.5 ? 0.16 : -0.16)), width * x, height * y,
    );
  }
  pen.clip();
  scene(pen, width, height);
  // 映像管中間亮、四周暗。
  const dome = pen.createRadialGradient(width * 0.46, height * 0.42, 0, width * 0.5, height * 0.5, width * 0.62);
  dome.addColorStop(0, 'rgba(235,246,255,0.22)');
  dome.addColorStop(0.55, 'rgba(120,140,155,0)');
  dome.addColorStop(1, 'rgba(10,14,20,0.62)');
  pen.fillStyle = dome;
  pen.fillRect(0, 0, width, height);
  pen.restore();
};
/** 開播前的檢驗圖：方格、大圓、上下兩把放射的細線。 */
const PATTERN = tube((pen, width, height) => {
  fillBox(pen, '#7f929d', 0, 0, width, height);
  for (let line = 1; line < 12; line += 1) {
    fillBox(pen, '#c9d8df', (width * line) / 12, 0, width * 0.007, height);
    fillBox(pen, '#c9d8df', 0, (height * line) / 9, width, height * 0.009);
  }
  const [x, y, radius] = [width / 2, height / 2, height * 0.38];
  pen.fillStyle = '#dfeaef';
  pen.beginPath();
  pen.arc(x, y, radius, 0, Math.PI * 2);
  pen.fill();
  for (let ray = -4; ray <= 4; ray += 1) {
    pen.fillStyle = '#2c363d';
    for (const side of [-1, 1]) {
      pen.beginPath();
      pen.moveTo(x, y);
      pen.lineTo(x + radius * (ray * 0.09 - 0.022), y + side * radius * 0.94);
      pen.lineTo(x + radius * (ray * 0.09 + 0.022), y + side * radius * 0.94);
      pen.fill();
    }
  }
  for (const [index, tone] of ['#1b2227', '#56656e', '#90a2ac', '#c4d3da'].entries()) {
    fillBox(pen, tone, x - radius * 0.88 + index * radius * 0.16, y - radius * 0.16, radius * 0.16, radius * 0.32);
    fillBox(pen, tone, x + radius * (0.72 - index * 0.16), y - radius * 0.16, radius * 0.16, radius * 0.32);
  }
});
/** 風景節目：雪山、湖與湖邊的松樹。 */
const MOUNTAIN = tube((pen, width, height) => {
  const sky = pen.createLinearGradient(0, 0, 0, height * 0.7);
  sky.addColorStop(0, '#7e95a3');
  sky.addColorStop(1, '#dbe6ea');
  pen.fillStyle = sky;
  pen.fillRect(0, 0, width, height);
  const shape = (color: string, points: readonly (readonly [number, number])[]): void => {
    pen.fillStyle = color;
    pen.beginPath();
    points.forEach(([x, y]) => {
      pen.lineTo(width * x, height * y);
    });
    pen.fill();
  };
  shape('#5a6c78', [[0, 0.68], [0.2, 0.5], [0.42, 0.24], [0.54, 0.24], [0.76, 0.5], [1, 0.66], [1, 0.72], [0, 0.72]]);
  shape('#eef4f6', [[0.3, 0.38], [0.42, 0.24], [0.54, 0.24], [0.67, 0.39], [0.6, 0.37], [0.55, 0.44], [0.49, 0.36], [0.43, 0.45], [0.37, 0.37]]);
  fillBox(pen, '#a9bcc6', 0, height * 0.7, width, height * 0.3);
  fillBox(pen, '#6d808b', width * 0.2, height * 0.76, width * 0.6, height * 0.03);
  shape('#1c2429', [[0, 1], [0, 0.5], [0.08, 0.62], [0.2, 0.66], [0.13, 0.74], [0.3, 0.86], [0.46, 0.92], [0.5, 1]]);
});

/** 四隻腳的木箱電視：米色的面板、鼓起來的映像管亮著灰藍的光、右邊兩個旋鈕與喇叭布。 */
function television({ faces }: ShowaShop, { solid, low }: Room, [x, y, z]: Point, wide: number, wood: number, paint: SignPainter): void {
  const [tall, foot] = [wide * 0.74, wide * 0.24];
  const legs = low ? [] : [-1, 1].map((side) => sheet(x + side * wide * 0.36 - 0.05, x + side * wide * 0.36 + 0.05, y, y + foot, z - 0.1, shade(wood, 0.6)));
  const [bottom, top] = [y + foot, y + foot + tall];
  const at = (u: number): number => x - wide / 2 + u * wide;
  const up = (v: number): number => bottom + v * tall;
  solid.push(
    chunk(at(0), at(1), bottom, top, z - 1.3, z, wood), ...legs, sheet(at(0.04), at(0.96), up(0.07), up(0.93), z + 0.02, 0xd8cda8),
    sheet(at(0.75), at(0.93), up(0.1), up(0.42), z + 0.035, 0x8a7a58),
  );
  for (const v of low ? [] : [0.58, 0.8]) {
    solid.push(cutout(oval(at(0.84), up(v), wide * 0.055, wide * 0.055, 0, 324, 9), z + 0.05, 0x3a3026));
  }
  const size = [wide * 0.66, tall * 0.8] as const;
  faces.push({ size, shape: flat(size, [at(0.39), up(0.5), z + 0.045]), paint, glow: 1.15, px: 72 });
}

/** 桌上的收音機：圓角的箱子、喇叭布、長條的刻度盤。 */
function radio({ solid, lights, power, low }: Room, x: number, y: number, z: number, color: number): void {
  solid.push(chunk(x - 0.62, x + 0.62, y, y + 0.72, z - 0.42, z, color), sheet(x - 0.54, x + 0.02, y + 0.12, y + 0.62, z + 0.015, shade(0xcab88c, 0.8)));
  if (!low) {
    solid.push(...[0.18, 0.44].map((dx) => cutout(oval(x + dx, y + 0.2, 0.075, 0.075, 0, 315, 8), z + 0.02, 0xe6dcc0)));
  }
  lights.push(glowing(sheet(x + 0.08, x + 0.54, y + 0.38, y + 0.6, z + 0.02, 0), dim([0.95, 0.72, 0.32], power)));
}

/** 電扇：網罩的兩圈、四片藍的扇葉、底座。 */
function fan({ solid, low }: Room, x: number, y: number, z: number, color: number): void {
  const ring = (radius: number, out: number, tone: number): BufferGeometry[] => spread(0, 1, low ? 6 : 14).slice(1).map((to, index, all) => {
    const angles = [index / all.length, to].map((share) => share * Math.PI * 2) as [number, number];
    const edge = (angle: number, r: number): Spot => [x + Math.cos(angle) * r, y + 1.45 + Math.sin(angle) * r];
    return cutout([edge(angles[0], radius - 0.03), edge(angles[0], radius), edge(angles[1], radius), edge(angles[1], radius - 0.03)], z + out, tone);
  });
  solid.push(lathe(low, [[0.42, 0], [0.4, 0.12], [0.1, 0.2], [0.07, 0.9]], x, y, z - 0.12, 0xd9d6c8, 10), ...ring(0.62, 0.1, 0xc9c8be));
  for (const angle of [20, 110, 200, 290]) {
    solid.push(cutout(oval(x + 0.3 * Math.cos((angle * Math.PI) / 180), y + 1.45 + 0.3 * Math.sin((angle * Math.PI) / 180), 0.27, 0.2, 0, 300, 5), z + 0.02, color));
  }
  solid.push(cutout(oval(x, y + 1.45, 0.12, 0.12, 0, 315, low ? 5 : 8), z + 0.12, 0xd9d6c8));
}

/** 白的家電：冰箱（圓肩、電鍍的把手）與上面有脫水滾筒的洗衣機。 */
function appliances({ solid, low }: Room): void {
  const enamel = 0xe0ded2;
  solid.push(
    chunk(43.2, 45.4, 1.95, 6.5, -3.4, -1.3, enamel), sheet(43.28, 45.32, 2.05, 2.5, -1.28, shade(enamel, 0.86)),
    sheet(43.28, 45.32, 5.4, 5.43, -1.27, shade(enamel, 0.6)), chunk(43.36, 43.48, 4.2, 5.1, -1.3, -1.14, 0xb9b9b2),
    sheet(44.7, 45.2, 6, 6.2, -1.27, 0x9a2f28),
  );
  solid.push(
    chunk(39.1, 41, 1.95, 4.5, -3, -1.1, 0xcfe0d6),
    sheet(39.2, 40.9, 3.9, 4.35, -1.08, 0x7fa89a),
    chunk(39.4, 40.7, 4.95, 5.05, -1.9, -1.75, enamel),
    ...[4.62, 5.12].map((y) => chunk(39.45, 40.65, y, y + 0.24, -1.95, -1.7, y > 5 ? 0xd9d2c0 : 0xc9c0aa)),
  );
  if (!low) {
    solid.push(
      ...[39.55, 40.1].map((x) => cutout(oval(x, 4.12, 0.12, 0.12, 0, 315, 8), -1.07, 0xf0ede2)),
      chunk(39.35, 39.45, 4.5, 5.4, -1.95, -1.7, enamel),
      chunk(40.65, 40.75, 4.5, 5.4, -1.95, -1.7, enamel),
    );
  }
}

function showroom(shop: ShowaShop): void {
  const { parts, faces, options, low } = shop;
  const room = emptyRoom(options, 4031);
  const { solid, lights: glow, power, rng } = room;
  const back = -11;
  chamber(room, [X0 + 0.45, X1 - 0.45, 0.06, 8.95], [back, -0.44], 0x736a5b, 0x86795f, 0x6a5a44);
  innerSides(room, [X0 + 0.45, X1 - 0.45], [back, -0.44], 3.4, 8.95, 0x5c4029);
  // 左右兩邊的陳列台，鋪著米色的布；中間是走進去的地方。
  for (const [x0, x1] of [[25, 33.2], [38.7, 45.9]] as const) {
    solid.push(chunk(x0, x1, 0.1, 1.95, -3.7, -0.5, 0xc9bd9c));
  }
  solid.push(chunk(25, 33.2, 1.95, 3.5, -5, -3.7, 0xb5a582));
  television(shop, room, [26.6, 1.95, -1.1], 2.35, 0x7a4a2c, MOUNTAIN);
  television(shop, room, [29.5, 1.95, -0.95], 2.6, 0x8a5a36, PATTERN);
  television(shop, room, [32.1, 1.95, -1.3], 1.9, 0x5c3a24, MOUNTAIN);
  for (const [x, color] of [[25.9, 0x9a4a34], [27.5, 0xd8cda8], [29.1, 0x5f8574], [30.7, 0x7a5236], [32.3, 0xb8a878]] as const) {
    radio(room, x, 3.5, -3.9, color);
  }
  appliances(room);
  fan(room, 41.95, 1.95, -1.2, 0x5f8fb8);
  // 後牆與側牆的層架：燈泡盒、乾電池、插座；櫃台。
  for (const y of [2.4, 3.8, 5.2, 6.6]) {
    solid.push(chunk(26, 45, y - 0.08, y, back, back + 1, 0x8a6a48));
    stacked(room, [26.2, 44.8], y, 1.2, back + 0.8, 0.8, [0xc9a24a, 0x4a6a94, 0xb8423a, 0xd8cda8, 0x5f8574, 0x8a5a3a]);
  }
  solid.push(chunk(35, 41.5, 0.1, 3, -8.6, -7.2, 0x8a6240), chunk(38.6, 39.7, 3, 3.75, -8.3, -7.5, 0x4a5a52));
  // 掛滿天花板的燈罩，亮著的只有幾盞。
  for (const [index, x] of (low ? [27, 31, 35.9, 41, 44.4] : [26.4, 28.2, 30.3, 32.2, 34.6, 36.8, 39.4, 41.2, 43, 44.9]).entries()) {
    const [z, y] = [-1.6 - 3.8 * rng(), 5.85 + 0.65 * rng()];
    const shell = [0x5f8574, 0xe0d6b8, 0xb8523a, 0xd9b45a, 0x6f93a8][index % 5] ?? 0xe0d6b8;
    pendant(room, x, y, z, 0.42 + 0.16 * rng(), 8.95, shell, index % 3 === 0 ? [2.6, 1.85, 0.95] : [0.5, 0.4, 0.26]);
  }
  const tubes = [29, 41.6] as const;
  for (const x of tubes) {
    glow.push(fluorescent(x, 8.8, -5.2, 4, dim([2.5, 2.4, 2.1], power)));
  }
  furnish(parts, room, tubes.map((x) => ({ at: [x, 8.2, -3.4], light: [1.18, 0.98, 0.66], reach: 4.4 })));
  // 貼在玻璃裡面的紙條。
  for (const [x, words, ink] of [[25.55, 'トランジスタラジオ', '#1d1a17'], [32.55, '大売出し', '#b8281c'], [39.35, '電気洗濯機', '#1d1a17'], [45.25, '電気冷蔵庫', '#b8281c']] as const) {
    const size = [0.56, 2.5] as const;
    faces.push({ size, shape: flat(size, [x, 5.35, -0.36]), paint: paperStrip(words, ink), glow: 0.72, px: 60 });
  }
}

function build(shop: ShowaShop): void {
  const { parts, low, rng } = shop;
  groundFrame(shop, [[X0, LEFT[0]], [LEFT[1], DOOR[0]], [DOOR[1], RIGHT[0]], [RIGHT[1], X1]], 8.25, FRAME);
  for (const hole of [LEFT, RIGHT]) {
    transom(shop, [hole[0], hole[1], 7.1, 8.25], FRAME, LIGHT);
    showWindow(shop, hole, 3, FRAME);
    const cuts = spread(hole[0], hole[1], low ? 3 : 8);
    parts.wood.push(planks(cuts.slice(1).map((right, index) => quad(cuts[index] ?? 0, right - 0.02, 0.3, 2, -0.07)), shade(FRAME, 1.25), Math.PI / 2, rng));
    parts.stone.push(only(block(hole[0], hole[1], 0, 0.3, -0.3, 0.02, 0x8a867b), 'front', 'up'));
  }
  transom(shop, [DOOR[0], DOOR[1], 7.1, 8.25], FRAME, LIGHT);
  slidingDoors(shop, DOOR, -0.18, { leaves: 2, kick: 1.5, grid: [1, 2], color: FRAME, slid: { 1: -1.9 } });
  parts.stone.push(only(block(DOOR[0], DOOR[1], 0, 0.12, -0.7, -0.02, 0x97928a), 'front', 'up'));
  showroom(shop);
  signBoard(shop, [X0 + 0.5, X1 - 0.5, 8.95, 11.5], 0.44, SIGN, 0x6a2a22, { px: 64 });
  bladeSign(shop, 25.7, [14.6, 18.7], [0.5, 2.1], BLADE, 0x34506e, { glow: 0.95, px: 56 });
  for (const x of [31, 40.4]) {
    shadeLamp(shop, [x, 12.1, 1.65], 0, 0x3f5f52);
  }
  timberShell(shop, HOUSE);
  parts.stucco.push(panel(X0, X1, 8.6, 8.8, -0.01, 0x8f8878));
  parts.stucco.push(polygons([quad(X0 + 0.4, X1 - 0.4, 12.2, 12.42, 0.1)], 0xb0a895));
}

const WARM = 0xffcf96;
export const ELECTRIC: ShowaHouse = {
  build,
  blocks: [houseBlock(HOUSE)],
  solids: [houseBlock(HOUSE)],
  lights: [
    { at: [29.1, 5, 0.4], facing: 180, size: [7.8, 4.4], color: WARM, strength: 1.1 },
    { at: [35.9, 4.6, 0.4], facing: 180, size: [4.2, 5], color: WARM, strength: 0.7 },
    { at: [42.3, 5, 0.4], facing: 180, size: [6.8, 4.4], color: WARM, strength: 1 },
    ...[31, 40.4].map((x): LightPanel => ({ at: [x, 11.9, 1.65], facing: 'down', size: [0.9, 0.9], color: 0xffc27c, strength: 0.5, focus: 1.6 })),
    ...[90, 270].map((facing): LightPanel => ({ at: [facing === 90 ? 26.2 : 25.2, 15.4, 1.9], facing, size: [2.4, 6.4], color: 0x7fa6e0, strength: 0.32 })),
    { at: [31.6, 15.4, 0.7], facing: 180, size: [6, 4], color: 0xffb468, strength: 0.5 },
  ],
};
