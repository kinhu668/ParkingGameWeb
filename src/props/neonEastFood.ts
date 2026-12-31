// 5-4 夜街東側吃的、玩的：牛丼、寿司 いそべ（木格子、暖簾、一貫一貫的壽司）、カラオケ まんまる（粉紅的門廳）、咖啡。
// x 從各棟左邊的牆角量起，正面在 z = 0。
import type { BufferGeometry } from 'three';
import { GROCERY, face, item, plain, stocked, turned } from './interiorKit';
import { lanternPaint } from './japanKit';
import { fillBox, flat, write, type Pen, type SignPainter } from './japanSigns';
import { MASSES } from './neonEastTowers';
import { placed, type Build } from './neonKit';
import { backs, board, card, counter, crowd, hangNoren, plate, redLantern, shopRoom, standSign, stool } from './neonShop';
import { ledLine, spread, tubes, wallSign } from './neonSigns';
import { block, only, shade, strip, type BoxFace } from './partShapes';
import { panel, pottedShrub, tube, wall, type Opening } from './storefrontKit';

const OUTER: readonly BoxFace[] = ['front', 'left', 'right', 'up', 'down'];
/** 直的木條或框：左右、上下、前緣。 */
const post = (x: number, wide: number, [y0, y1]: readonly [number, number], z: number, color: number): BufferGeometry =>
  only(block(x - wide / 2, x + wide / 2, y0, y1, z - 0.2, z, color), 'front', 'left', 'right');

// ── 牛丼 ─────────────────────────────────────────────────────────────────

/** 一碗牛丼，從上面看：碗、肉、中間一顆蛋黃。 */
function bowl(pen: Pen, x: number, y: number, radius: number): void {
  for (const [share, color] of [[1, '#c8301c'], [0.88, '#f4efe0'], [0.8, '#7a4420']] as const) {
    pen.fillStyle = color;
    pen.beginPath();
    pen.arc(x, y, radius * share, 0, Math.PI * 2);
    pen.fill();
  }
  for (let slice = 0; slice < 14; slice += 1) {
    const angle = slice * 2.4;
    const away = radius * 0.62 * Math.sqrt(slice / 14);
    pen.fillStyle = slice % 3 === 0 ? '#a8683a' : slice % 3 === 1 ? '#5a3016' : '#e0c890';
    pen.beginPath();
    pen.ellipse(x + away * Math.cos(angle), y + away * Math.sin(angle), radius * 0.24, radius * 0.1, angle, 0, Math.PI * 2);
    pen.fill();
  }
  pen.fillStyle = '#ffb81c';
  pen.beginPath();
  pen.arc(x + radius * 0.1, y, radius * 0.2, 0, Math.PI * 2);
  pen.fill();
}
const beefName: SignPainter = (pen, w, h) => {
  fillBox(pen, '#f07a10', 0, 0, w, h);
  fillBox(pen, '#ffe9b8', 0, h * 0.85, w, h * 0.15);
  spread(pen, '牛丼', [w * 0.03, h * 0.05, w * 0.42, h * 0.76], { color: '#ffffff', outline: '#7a2a04' });
  write(pen, '並 400円', [w * 0.49, h * 0.1, w * 0.3, h * 0.64], { color: '#fff2c0', outline: '#7a2a04', outlineWidth: 0.12 });
  bowl(pen, w * 0.89, h * 0.43, h * 0.36);
  write(pen, '24時間営業　お持ち帰りできます', [w * 0.1, h * 0.865, w * 0.8, h * 0.13], { color: '#8a3a08' });
  tubes(pen, w, h);
};
/** 吧檯上面亮著的菜單：一格一張照片。 */
const beefMenu: SignPainter = (pen, w, h) => {
  ['並盛 400円', '大盛 560円', 'ねぎ玉 520円', 'カレー 480円', '朝定食 390円', '豚汁 160円'].forEach((dish, index, { length }) => {
    const [x, wide] = [(index / length) * w, w / length];
    const [name = '', price = ''] = dish.split(' ');
    fillBox(pen, index % 2 === 0 ? '#fff4d8' : '#ffe2a8', x + 1, 0, wide - 2, h);
    bowl(pen, x + wide * 0.5, h * 0.36, Math.min(wide * 0.36, h * 0.3));
    write(pen, name, [x + wide * 0.1, h * 0.68, wide * 0.8, h * 0.16], { color: '#2a1a10' });
    write(pen, price, [x + wide * 0.1, h * 0.83, wide * 0.8, h * 0.16], { color: '#d0281a' });
  });
};
const ticketMachine: SignPainter = (pen, w, h) => {
  fillBox(pen, '#d8dadc', 0, 0, w, h);
  fillBox(pen, '#f07a10', 0, 0, w, h * 0.14);
  write(pen, '食券', [w * 0.2, h * 0.01, w * 0.6, h * 0.12], { color: '#ffffff' });
  for (let button = 0; button < 20; button += 1) {
    const [column, row] = [button % 4, Math.floor(button / 4)];
    fillBox(pen, ['#ffe9a0', '#ff9a5a', '#a8e0ff', '#ffffff'][column] ?? '#ffffff', w * (0.08 + 0.215 * column), h * (0.18 + 0.095 * row), w * 0.18, h * 0.07);
  }
  fillBox(pen, '#1c1e22', w * 0.12, h * 0.7, w * 0.76, h * 0.08);
  fillBox(pen, '#1c1e22', w * 0.12, h * 0.84, w * 0.5, h * 0.09);
};
const comicsDoor: SignPainter = (pen, w, h) => {
  fillBox(pen, '#fff3dc', 0, 0, w, h);
  fillBox(pen, '#e8620c', 0, 0, w, h * 0.56);
  write(pen, '漫画喫茶', [w * 0.08, h * 0.06, w * 0.84, h * 0.44], { color: '#ffffff' });
  write(pen, '入口 2F', [w * 0.18, h * 0.6, w * 0.64, h * 0.36], { color: '#d83a08' });
};
const flag: SignPainter = (pen, w, h) => {
  fillBox(pen, '#f07a10', 0, 0, w, h);
  fillBox(pen, '#ffe9b8', 0, h * 0.84, w, h * 0.16);
  write(pen, '牛丼', [w * 0.12, h * 0.04, w * 0.76, h * 0.42], { color: '#ffffff', vertical: true, outline: '#7a2a04', outlineWidth: 0.08 });
  write(pen, 'うまい', [w * 0.22, h * 0.49, w * 0.56, h * 0.32], { color: '#fff2c0', vertical: true });
  write(pen, '400円', [w * 0.1, h * 0.86, w * 0.8, h * 0.11], { color: '#d0281a' });
};

export function beefBowl(build: Build): void {
  placed(build, 180, [MASSES.beef.x0, 0, 0], (side) => {
    const { parts, faces, low } = side;
    const [wide, storey] = [24, 14.4];
    parts.stucco.push(wall([0, wide, 0, storey], 0, 0x7a7568, [[1, 18.6, 0, 9.2], [19.6, 23.4, 0, 9.2]], 0.7));
    shopRoom(side, {
      x0: 0.8, x1: 18.8, back: -13, ceiling: 9.5,
      colors: [0x9a7a5a, 0xe0c890, 0xd8d0b8], light: [1.45, 1.16, 0.78], lamps: [low ? 2 : 3, 4, 3.6], lamp: [3.5, 3, 2.1],
    }, [
      // ㄇ 字形的吧檯，外圈一張一張橘色的圓椅。
      ...counter([5.2, 17.6], [-6.2, -4.7], 3.4, 0xb8561a, 0xe8d4a8),
      item(5.2, 6.7, 0, 3.4, -11, -6.2, 0xb8561a),
      item(16.1, 17.6, 0, 3.4, -11, -6.2, 0xb8561a),
      ...[6.2, 8.2, 10.2, 12.2, 14.2, 16.2].flatMap((x) => stool(x, -3.7, 0xe06a14, low)),
      ...(low ? [] : [7, 10.4, 14]).map((x) => turned([[0.22, 3.4], [0.44, 3.75], [0.42, 3.77], [0, 3.6]], x, -5.3, 0xc8301c, 9)),
      item(7.6, 15.6, 0, 6.6, -12.8, -11, 0xa8acae),
    ]);
    card(side, [11.4, 7.9, -6.1], [12.8, 1.9], beefMenu, { glow: 1.35, px: 22 });
    crowd(side, [10.8, 0, -3.3], 15, backs(471, [0.28, 0.42, 0.82]), 18);
    // 上樓的入口：漫画喫茶在二樓。橘色的牆、一階一階往上的樓梯。
    shopRoom(side, { x0: 19.4, x1: 23.6, back: -11, ceiling: 9.5, colors: [0x8a7a68, 0xf0a058, 0xe8d8c0], light: [1.5, 1.2, 0.86], lamps: [2, 1, 2.2], lamp: [3.4, 3, 2.2] }, [
      ...Array.from({ length: 9 }, (_, step) => item(19.5, 23.5, step * 0.62, (step + 1) * 0.62, -3.6 - step * 0.8, -2.8 - step * 0.8, step % 2 === 0 ? 0x9a8a78 : 0x887868)),
      item(23.2, 23.32, 2.9, 3, -9.4, -2, 0xc8ccd0),
    ]);
    wallSign(side, [19.5, 23.5, 7.4, 9.1], [-0.7, 0.4], comicsDoor, { glow: 1.4, px: 24 });
    card(side, [21.6, 7, -9.6], [3.2, 2.2], plate('2F', '#fff3dc', '#e05a10'), { glow: 1.1, px: 16 });
    card(side, [3, 3.3, -1.1], [2.2, 5], ticketMachine, { glow: 1.05, px: 28 });
    for (const x of [1.1, 5, 9.6, 14, 18.5]) {
      parts.trim.push(post(x, 0.18, [0, 9.2], -0.3, 0x8a8d8f));
    }
    parts.trim.push(only(block(1, 18.6, 6.9, 7.1, -0.5, -0.3, 0x8a8d8f), 'front', 'down'));
    parts.glass.push(panel(5, 18.5, 0, 9.2, -0.42, 0xffffff));
    // 貼在玻璃上的照片與價錢。
    for (const [x, text] of [[7.4, 'ねぎ玉'], [16.2, '朝定食']] as const) {
      card(side, [x, 3.6, -0.24], [2.6, 3.4], picture(text), { glow: 1.05, px: 26 });
    }
    wallSign(side, [0.4, wide - 0.4, 9.7, 13.9], [0, 1.2], beefName, { glow: 1.5, px: 22, lamps: low ? 2 : 4 });
    // 立在店門口的旗子。
    for (const [x, turn] of [[4.6, 172], [17.4, 186]] as const) {
      parts.trim.push(tube(0.05, 0.05, 7.4, x - 0.85, 0, 1.7, 0xd8d8d4, 5), only(block(x - 1.3, x - 0.4, 0, 0.35, 1.2, 2.2, 0x33373a), 'front', 'left', 'right', 'up'));
      faces.push({ size: [1.6, 5.4], shape: flat([1.6, 5.4], [x, 4.5, 1.7], turn), paint: flag, glow: 0.85, cloth: true, px: 26 });
    }
  });
}
const picture =
  (text: string): SignPainter =>
  (pen, w, h) => {
    fillBox(pen, '#1a1410', 0, 0, w, h);
    bowl(pen, w * 0.5, h * 0.4, w * 0.4);
    fillBox(pen, '#d0281a', 0, h * 0.74, w, h * 0.26);
    write(pen, text, [w * 0.08, h * 0.77, w * 0.84, h * 0.2], { color: '#fff2c0' });
  };

// ── 壽司 ─────────────────────────────────────────────────────────────────

const [TIMBER, SLAT, CEDAR] = [0x3a281a, 0x8a6238, 0x5a3e26];
const sushiName: SignPainter = (pen, w, h) => {
  fillBox(pen, '#f0eadb', 0, 0, w, h);
  for (let grain = 0; grain < 7; grain += 1) {
    fillBox(pen, 'rgba(150,120,80,.14)', 0, h * (0.08 + grain * 0.135), w, h * 0.015);
  }
  spread(pen, '寿司', [w * 0.05, h * 0.08, w * 0.3, h * 0.84], { color: '#1a3472', font: 'mincho', outline: '#1a3472', outlineWidth: 0.04 });
  spread(pen, 'いそべ', [w * 0.41, h * 0.12, w * 0.42, h * 0.76], { color: '#1a3472', font: 'mincho', outline: '#1a3472', outlineWidth: 0.04 });
  // 朱紅的印章：青海波。
  fillBox(pen, '#c22a1c', w * 0.88, h * 0.2, h * 0.6, h * 0.6);
  [pen.strokeStyle, pen.lineWidth] = ['#f6e6d2', Math.max(1, h * 0.025)];
  for (const [x, y] of [[0.3, 0.86], [0.7, 0.86], [0.5, 0.6]] as const) {
    for (const r of [0.1, 0.2, 0.28]) {
      pen.beginPath();
      pen.arc(w * 0.88 + x * h * 0.6, h * (0.2 + 0.6 * y), r * h * 0.6, Math.PI, 0);
      pen.stroke();
    }
  }
  tubes(pen, w, h);
};
const sushiCloth: SignPainter = (pen, w, h) => {
  fillBox(pen, '#1b2f68', 0, 0, w, h);
  for (const split of [0.25, 0.5, 0.75]) {
    fillBox(pen, 'rgba(6,10,30,.9)', w * split - 1, h * 0.14, 2, h * 0.86);
    fillBox(pen, 'rgba(255,255,255,.07)', w * (split - 0.14), h * 0.1, w * 0.04, h * 0.9);
  }
  write(pen, '寿司', [w * 0.04, h * 0.16, w * 0.42, h * 0.72], { color: '#f4efe2', font: 'mincho' });
  write(pen, 'いそべ', [w * 0.53, h * 0.26, w * 0.43, h * 0.5], { color: '#f4efe2', font: 'mincho' });
};
/** 吧檯後面的木牌：一片一種魚。 */
const fishTags: SignPainter = (pen, w, h) => {
  fillBox(pen, '#a87a48', 0, 0, w, h);
  ['まぐろ', 'はまち', 'いか', 'えび', 'うに', 'いくら', 'あじ', 'たこ', 'ほたて', 'あなご', 'こはだ', '玉子'].forEach((fish, index, { length }) => {
    const [x, wide] = [((index + 0.12) / length) * w, (0.76 / length) * w];
    fillBox(pen, '#f0dcb0', x, h * 0.08, wide, h * 0.84);
    write(pen, fish, [x + wide * 0.1, h * 0.14, wide * 0.8, h * 0.72], { color: '#2a1a10', vertical: true, font: 'mincho' });
  });
};
/** 玻璃櫃裡的樣品：木台上一貫一貫的壽司。 */
const platter: SignPainter = (pen, w, h) => {
  fillBox(pen, '#2a1c12', 0, 0, w, h);
  const tops = ['#d83a2a', '#f29a7a', '#f6e8d8', '#f0a83a', '#e8604a', '#fbe06a'];
  for (let tray = 0; tray < 2; tray += 1) {
    const y = h * (0.42 + 0.48 * tray);
    fillBox(pen, '#c89a5a', w * 0.03, y, w * 0.94, h * 0.07);
    for (let piece = 0; piece < 11; piece += 1) {
      const x = w * (0.06 + 0.082 * piece);
      fillBox(pen, '#fbf8ee', x, y - h * 0.12, w * 0.06, h * 0.12);
      fillBox(pen, tops[(piece + tray * 2) % tops.length] ?? '#d83a2a', x - w * 0.006, y - h * 0.19, w * 0.072, h * 0.09);
    }
  }
};
const andon = lanternPaint('寿司', '#f6e6c0', '#1a2a5a');

/** 直的木格子。 */
function lattice({ parts, low }: Build, [x0, x1, y0, y1]: Opening, z: number): void {
  const count = Math.round((x1 - x0) / (low ? 0.9 : 0.45));
  for (let index = 0; index <= count; index += 1) {
    const x = x0 + ((x1 - x0) * index) / count;
    parts.trim.push(only(block(x - 0.06, x + 0.06, y0, y1, z - 0.14, z, SLAT), 'front', ...(low ? [] : (['left', 'right'] as const))));
  }
  for (const y of [y0 + 0.1, y1 - 0.1]) {
    parts.trim.push(only(block(x0, x1, y - 0.1, y + 0.1, z - 0.18, z + 0.03, shade(SLAT, 0.85)), 'front', 'up', 'down'));
  }
}

export function sushiBar(build: Build): void {
  placed(build, 180, [MASSES.sushi.x0, 0, 0], (side) => {
    const { parts, low } = side;
    const [wide, storey] = [22, 14.2];
    parts.stucco.push(wall([0, wide, 0, storey], 0, 0x9c8e74, [[4.2, 21, 0, 8.6]], 0.8));
    shopRoom(side, {
      x0: 4, x1: 21.2, back: -12, ceiling: 9,
      colors: [0x7a5a3c, 0xd0ac78, 0x9a7448], light: [1.5, 1.08, 0.66], lamps: [2, 4, 0.8], lamp: [4, 2.9, 1.6],
    }, [
      ...counter([6, 20.8], [-7.4, -5.6], 3.5, 0xa87a48, 0xe8cc98),
      ...[7, 9.2, 11.4, 13.6, 15.8, 18].flatMap((x) => stool(x, -4.4, 0x1f3a7a, low)),
      item(6.4, 20.4, 3.5, 4.5, -7.2, -6.4, 0x9ab8b4),
      stocked([5, -11.7], [20.6, -11.7], 3.4, 1, GROCERY + 1, 0.4),
    ]);
    card(side, [12.8, 6.7, -11.8], [15, 2], fishTags, { glow: 1.15, px: 24 });
    // 木頭的框架：左邊兩扇格子拉門，右邊格子窗與樣品櫃。
    for (const x of [4.2, 10.8, 21]) {
      parts.trim.push(only(block(x - 0.28, x + 0.28, 0, 9.4, -0.3, 0.26, TIMBER), ...OUTER));
    }
    parts.trim.push(only(block(0, wide, 8.6, 9.1, 0, 0.32, TIMBER), ...OUTER), only(block(0.2, 3.9, 0, 8.6, 0, 0.1, CEDAR), 'front'));
    for (let x = 0.8; !low && x < 3.9; x += 0.62) {
      parts.trim.push(only(block(x - 0.05, x + 0.05, 0, 8.6, 0.1, 0.17, shade(CEDAR, 0.7)), 'front', 'left', 'right'));
    }
    for (const [x0, x1, z] of [[4.5, 7.7, -0.45], [7.4, 10.5, -0.25]] as const) {
      lattice(side, [x0, x1, 0.2, 7], z);
      parts.glass.push(panel(x0, x1, 0.2, 7, z - 0.16, 0xffffff));
    }
    parts.trim.push(only(block(11, 20.8, 0, 2.6, -0.5, 0, CEDAR), 'front', 'up'));
    lattice(side, [11, 15.4, 2.6, 8.6], -0.2);
    parts.glass.push(panel(11, 15.4, 2.6, 8.6, -0.4, 0xffffff), panel(15.8, 20.6, 2.7, 7.2, 0.62, 0xffffff));
    card(side, [18.2, 4.7, 0.2], [4.8, 3.6], platter, { glow: 1.25, px: 26 });
    parts.trim.push(
      ...[2.6, 7.2].map((y) => only(block(15.6, 20.8, y - 0.1, y + 0.1, 0, 0.7, TIMBER), ...OUTER)),
      ...[15.7, 20.7].map((x) => post(x, 0.2, [2.7, 7.1], 0.7, TIMBER)),
    );
    hangNoren(side, [4.3, 10.7, 5.9, 8.2], 0.42, sushiCloth);
    // 銅板的小屋簷，底下兩盞燈籠。
    parts.enamel.push(strip(0.1, wide - 0.1, [[2.7, 9.3], [0.05, 10.2]], 0x4a6a5c));
    parts.trim.push(
      only(block(0.1, wide - 0.1, 9.05, 9.32, 2.6, 2.74, TIMBER), 'front', 'left', 'right', 'down', 'back'),
      only(block(0.1, wide - 0.1, 9.2, 9.26, 0, 2.6, 0x7a5a38), 'down'),
    );
    for (const x of [3.2, 11.8]) {
      redLantern(side, [x, 9.1, 1.5], [0.62, 1.9], andon, 1.5);
    }
    wallSign(side, [3.2, wide - 0.4, 10.4, 13.7], [0, 0.7], sushiName, { glow: 1.25, px: 24, frame: 0x2a1c12 });
    standSign(side, 13.4, 0.8, [1.9, 3.7], board(['おすすめ', '#1a3472', '#f0eadb'], ['にぎり 1,200円', 'ちらし 980円', '穴子 一本', '生ビール 480円'], '#f0eadb', '#1c1410'), 1.2);
  });
}

// ── 卡拉OK ───────────────────────────────────────────────────────────────

const karaokeName: SignPainter = (pen, w, h) => {
  const pink = pen.createLinearGradient(0, 0, w, 0);
  pink.addColorStop(0, '#f0408c');
  pink.addColorStop(1, '#d01a78');
  pen.fillStyle = pink;
  pen.fillRect(0, 0, w, h);
  spread(pen, 'カラオケ', [w * 0.03, h * 0.1, w * 0.4, h * 0.8], { color: '#ffffff', outline: '#8a0a4a' });
  spread(pen, 'まんまる', [w * 0.54, h * 0.1, w * 0.43, h * 0.8], { color: '#fff06a', outline: '#8a0a4a' });
  pen.fillStyle = '#ffe05a';
  pen.beginPath();
  pen.arc(w * 0.485, h * 0.5, h * 0.34, 0, Math.PI * 2);
  pen.fill();
  tubes(pen, w, h);
};
const prices = board(['料金', '#d01a78', '#ffffff'], ['30分 180円', 'フリー 980円', '飲み放題', '学生 半額', '朝5時まで'], '#fff4fa', '#4a1050');
/** 門廳後面的牆：一格一格的彩色燈，中間是櫃台的亮牌。 */
const lobby: SignPainter = (pen, w, h) => {
  fillBox(pen, '#3a1450', 0, 0, w, h);
  const hues = ['#ff5ab0', '#8a4aff', '#3ab0ff', '#ff9a4a'];
  for (let row = 0; row < 6; row += 1) {
    for (let column = 0; column < 20; column += 1) {
      const lit = ((row * 5 + column * 11) % 13) / 13;
      pen.globalAlpha = 0.15 + 0.6 * lit;
      fillBox(pen, hues[(row + column * 3) % hues.length] ?? '#ffffff', (column / 20) * w + 1, (row / 6) * h + 1, w / 20 - 2, h / 6 - 2);
    }
  }
  pen.globalAlpha = 1;
  fillBox(pen, '#fff4fa', w * 0.3, h * 0.26, w * 0.4, h * 0.36);
  write(pen, '受付', [w * 0.33, h * 0.28, w * 0.34, h * 0.32], { color: '#d01a78' });
};

export function karaokeHall(build: Build): void {
  placed(build, 180, [MASSES.karaoke.x0, 0, 0], (side) => {
    const { parts, options, low } = side;
    const [wide, storey] = [29, 15.6];
    parts.enamel.push(wall([0, wide, 0, storey], 0, 0x3a2546, [[4.4, 24.6, 0, 9.8]], 0.8));
    shopRoom(side, {
      x0: 4.2, x1: 24.8, back: -14, ceiling: 10.2,
      colors: [0x9a86a8, 0xc888b8, 0x8a6aa8], light: [1.5, 1.12, 1.5], lamps: [low ? 2 : 3, 4, 3.4], lamp: [3.6, 2.4, 3.5],
    }, [
      ...counter([9.6, 19.4], [-11.6, -9.8], 3.4, 0xe03a88, 0xf4e8f0),
      // 等位子的圓沙發與盆栽。
      ...[6.6, 22.4].map((x) => plain(tube(1.5, 1.5, 1.4, x, 0, -5.4, 0xd83a80, low ? 6 : 14))),
      ...[6.6, 22.4].map((x) => plain(only(block(x - 1.3, x + 1.3, 1.38, 1.42, -6.7, -4.1, 0xf07ab0), 'up'))),
      face(4.4, 24.6, 0.02, 0.4, -13.7, 0x2a1038),
    ]);
    card(side, [14.5, 6.4, -13.8], [20, 7], lobby, { glow: 1.3, px: 18 });
    crowd(side, [14.5, 0, -7.6], 18, backs(479, [0.32, 0.41, 0.66]), 18);
    // 自動門與兩側的玻璃，門框一圈燈。
    for (const x of [4.6, 9.4, 14.5, 19.6, 24.4]) {
      parts.trim.push(post(x, 0.22, [0, 9.8], -0.3, 0xc8ccd2));
    }
    parts.trim.push(only(block(4.6, 24.4, 7.5, 7.75, -0.5, -0.3, 0xc8ccd2), 'front', 'down'));
    parts.glass.push(panel(4.6, 24.4, 0, 9.8, -0.42, 0xffffff));
    const pink = options.lampsLit ? 1 : 0.4;
    for (const [rect, light] of [
      [[4, 4.25, 0.2, 10.2], [5, 0.9, 3]], [[24.75, 25, 0.2, 10.2], [5, 0.9, 3]], [[4, 25, 10.05, 10.3], [5, 0.9, 3]],
      [[1, 28, 15.1, 15.3], [0.6, 3.4, 4.8]], [[1, 28, 10.75, 10.95], [0.6, 3.4, 4.8]],
    ] as const) {
      ledLine(side, rect, rect[2] > 10.5 ? 1.25 : 0.05, [light[0] * pink, light[1] * pink, light[2] * pink]);
    }
    wallSign(side, [0.5, wide - 0.5, 11, 15.05], [0, 1.2], karaokeName, { glow: 1.35, px: 24 });
    for (const x of [2.1, 26.9]) {
      card(side, [x, 5.6, 0.14], [3.2, 6.6], prices, { glow: 1.25, px: 24 });
      parts.trim.push(only(block(x - 1.75, x + 1.75, 2.15, 9.05, 0, 0.1, 0xb8bcc4), ...OUTER));
    }
    standSign(side, 12, 0.7, [2, 4], board(['空室', '#1f9a4a', '#ffffff'], ['すぐに', 'ご案内', '12名様まで'], '#fff4fa', '#d01a78'), 1.3);
  });
}

// ── 咖啡 ─────────────────────────────────────────────────────────────────

const [WALNUT, BRASS] = [0x4a2e1c, 0xb08a48];
const coffeeName: SignPainter = (pen, w, h) => {
  fillBox(pen, '#2c180c', 0, 0, w, h);
  [pen.strokeStyle, pen.lineWidth] = ['#c89a58', Math.max(1, h * 0.025)];
  pen.strokeRect(h * 0.09, h * 0.09, w - h * 0.18, h * 0.82);
  spread(pen, '珈琲', [w * 0.05, h * 0.13, w * 0.34, h * 0.74], { color: '#ffd592', font: 'mincho', outline: '#ffd592', outlineWidth: 0.03 });
  // 一杯冒著煙的咖啡。
  const [x, y, size] = [w * 0.47, h * 0.62, h * 0.2];
  pen.fillStyle = '#ffd592';
  pen.beginPath();
  pen.arc(x, y, size, 0, Math.PI);
  pen.fill();
  fillBox(pen, '#ffd592', x - size * 1.3, y + size * 1.08, size * 2.6, size * 0.16);
  for (const dx of [-0.45, 0, 0.45]) {
    pen.beginPath();
    pen.moveTo(x + dx * size, y - size * 0.3);
    pen.bezierCurveTo(x + (dx + 0.4) * size, y - size * 0.8, x + (dx - 0.4) * size, y - size * 1.2, x + dx * size, y - size * 1.8);
    pen.strokeStyle = '#ffd592';
    pen.stroke();
  }
  write(pen, '喫茶・軽食', [w * 0.57, h * 0.16, w * 0.38, h * 0.36], { color: '#ffe8c0', font: 'mincho' });
  write(pen, 'ケーキ　プリン　モーニング', [w * 0.57, h * 0.56, w * 0.38, h * 0.26], { color: '#e8c890' });
  tubes(pen, w, h);
};
/** 店門口的樣品櫃：蠟做的聖代、冰淇淋汽水、夾蛋吐司。 */
const samples: SignPainter = (pen, w, h) => {
  fillBox(pen, '#f0e2c8', 0, 0, w, h);
  for (let shelf = 0; shelf < 3; shelf += 1) {
    const y = h * (0.3 + 0.32 * shelf);
    fillBox(pen, '#8a6238', 0, y, w, h * 0.02);
    for (let cup = 0; cup < 6; cup += 1) {
      const [x, wide] = [w * (0.03 + 0.162 * cup), w * 0.12];
      const kind = (cup + shelf * 2) % 3;
      if (kind === 2) {
        fillBox(pen, '#fbf6ea', x, y - h * 0.09, wide, h * 0.09);
        fillBox(pen, '#d87a3a', x, y - h * 0.06, wide, h * 0.02);
      } else {
        fillBox(pen, kind === 0 ? '#3ac07a' : '#f0a0b0', x + wide * 0.2, y - h * 0.2, wide * 0.6, h * 0.2);
        pen.fillStyle = '#fffaf0';
        pen.beginPath();
        pen.arc(x + wide * 0.5, y - h * 0.2, wide * 0.34, 0, Math.PI * 2);
        pen.fill();
        fillBox(pen, '#d8281a', x + wide * 0.42, y - h * 0.262, wide * 0.18, h * 0.03);
      }
    }
  }
};

export function coffeeHouse(build: Build): void {
  placed(build, 180, [MASSES.coffee.x0, 0, 0], (side) => {
    const { parts, options: { detail }, low } = side;
    const [wide, storey] = [26, 14.6];
    parts.brick.push(wall([0, wide, 0, storey], 0, 0x6b4537, [[4, 25, 0, 9.4]], 0.9));
    shopRoom(side, {
      x0: 3.8, x1: 25.2, back: -13, ceiling: 9.7,
      colors: [0x6a4a30, 0xa87a4c, 0x7a5a3c], light: [1.42, 0.98, 0.56], lamps: [2, 4, 0.9], lamp: [4.2, 2.9, 1.5],
    }, [
      ...counter([13, 24.4], [-10.6, -8.8], 3.6, 0x5a3a20, 0x9a6a3c),
      stocked([12.4, -12.7], [24.6, -12.7], 3.4, 3, GROCERY + 1, 0.7),
      // 靠窗的桌子：紅絨布的椅背、桌上的小燈。
      ...[13, 17.4, 21.8].flatMap((x) => [
        item(x - 0.9, x + 0.9, 2.2, 2.4, -4.2, -2.6, 0x8a5a34),
        ...[-1.7, 1.7].map((dx) => item(x + dx - 0.35, x + dx + 0.35, 0, 3.7, -4.4, -2.4, 0xa02a28)),
        turned([[0.12, 2.4], [0.08, 3.1], [0.42, 3.2], [0.2, 3.8], [0, 3.8]], x, -3.4, 0xffe0a0, low ? 5 : 9),
      ]),
    ]);
    // 胡桃木的門與三格凸窗，下面是木板。
    for (const x of [4.2, 9.2, 10.4, 15.2, 20, 24.8]) {
      parts.trim.push(post(x, 0.32, [0, 9.4], -0.2, WALNUT));
    }
    for (const [a, b, y0, y1] of [[10.4, 24.8, 0, 2.2], [10.4, 24.8, 7.4, 7.7], [4.2, 24.8, 9.1, 9.4], [4.2, 9.2, 7.4, 7.7], [4.4, 9, 0, 1.2]] as const) {
      parts.trim.push(only(block(a, b, y0, y1, -0.55, -0.24, shade(WALNUT, 1.2)), 'front', 'up', 'down'));
    }
    parts.glass.push(panel(4.2, 9.2, 1.2, 9.1, -0.45, 0xffffff), panel(10.4, 24.8, 2.2, 9.1, -0.45, 0xffffff));
    parts.trim.push(only(block(8.3, 8.42, 2.8, 4.6, -0.3, -0.14, BRASS), 'front', 'left', 'right'));
    // 彩色玻璃的氣窗。
    for (let pane = 0; pane < 12; pane += 1) {
      const x = 10.6 + pane * 1.185;
      parts.inside.push(face(x, x + 1.08, 7.8, 9, -0.36, [0xd8902a, 0x8a2a1c, 0x2a7a5a, 0xe8c050][pane % 4] ?? 0xffffff));
    }
    card(side, [6.7, 8.4, -0.4], [4.4, 1.1], plate('営業中', '#7a1c14', '#ffe0a0', 'mincho'), { glow: 1.1, px: 20 });
    // 樣品櫃、盆栽、一條一條的布棚。
    parts.trim.push(only(block(0.5, 3.6, 1.6, 7.6, 0, 0.9, WALNUT), ...OUTER));
    card(side, [2.05, 4.6, 0.93], [2.7, 5.4], samples, { glow: 1.2, px: 30 });
    for (const x of low ? [10] : [3.9, 10, 24.6]) {
      pottedShrub(parts, x, 1.5, 0.72, 0x6a3a24, 0x3f6a34, detail, 530 + Math.round(x));
    }
    for (let bay = 0; bay < 13; bay += 1) {
      parts.matte.push(strip(4 + bay * 1.62, 4 + (bay + 1) * 1.62, [[2.9, 9.35], [0.1, 10.5]], bay % 2 === 0 ? 0x7a2418 : 0xd8c8a4));
    }
    parts.matte.push(only(block(4, 25.06, 8.8, 9.36, 2.86, 2.9, 0x7a2418), 'front', 'back'));
    wallSign(side, [0.6, wide - 0.6, 10.7, 14.1], [0, 0.8], coffeeName, { glow: 1.7, px: 23, frame: 0x1c100a });
    standSign(side, 16.6, 0.6, [1.9, 3.7], board(['珈琲', '#2c180c', '#ffd592'], ['ブレンド 380円', 'プリン 420円', '静かな席あり'], '#f4e6cc', '#2c180c'), 1.2);
  });
}
