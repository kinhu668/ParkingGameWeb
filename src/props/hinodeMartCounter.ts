// 「ひのでマート」店內的右邊：正對窗戶的櫃檯（咖啡機、收銀機、炸物櫃、蒸包子、關東煮）、後面的香菸與品項表，靠窗的提款機。
import { createRng } from '../core/rng';
import { SHELVES } from './hinodeMartGoods';
import { cigarettes, coffeeMachine, header, hotCase, menu, steamer } from './hinodeMartPrints';
import { ROOM, stock, type Room } from './hinodeMartRoom';
import { fillBox, flat, write, type SignPainter } from './japanSigns';
import { face, glowing, item, plain, turned } from './interiorKit';
import { evenly } from './hinodeMartKit';
import { bun, CREAM as PAPER, cup, INDIGO, skewer, sunrise, VERMILION } from './hinodeMartSigns';
import { block, only } from './partShapes';

const [CREAM, STEEL, DARK, WHITE] = [0xe8e4d8, 0xb9bdbd, 0x35393b, 0xeeece4];
/** 櫃檯：左右、檯面的前後緣與高度；後面那道牆。 */
const DESK = { left: 14.2, right: 28.1, front: -10.9, back: -13, top: 3.2 } as const;
const WALL_Z = -16.4;

const friedMenu = menu('#c8302a', '揚げもの', skewer, [['からあげ', '220円'], ['コロッケ', '110円'], ['春巻', '130円']]);
const bunMenu = menu('#e0912c', '中華まん', bun, [['肉まん', '140円'], ['あんまん', '130円'], ['カレーまん', '150円']]);
const coffeeMenu = menu('#5a3a28', '珈琲', cup, [['ホット', '110円'], ['アイス', '120円'], ['カフェラテ', '180円']]);

/** 櫃檯正面的板子：白底、下緣三色帶、中間一個店徽。 */
const deskFront: SignPainter = (pen, w, h) => {
  fillBox(pen, '#f1eee4', 0, 0, w, h);
  fillBox(pen, INDIGO, 0, h * 0.06, w, h * 0.16);
  fillBox(pen, VERMILION, 0, h * 0.22, w, h * 0.05);
  sunrise(pen, w / 2, h * 0.82, h * 0.26);
};
/** 提款機的正面：螢幕、按鍵、出鈔口。 */
const cashMachine: SignPainter = (pen, w, h) => {
  fillBox(pen, '#e6e8ea', 0, 0, w, h);
  fillBox(pen, '#d23a5a', 0, 0, w, h * 0.17);
  write(pen, 'ATM', [w * 0.12, h * 0.025, w * 0.76, h * 0.13]);
  fillBox(pen, '#1a3a6a', w * 0.12, h * 0.24, w * 0.76, h * 0.26);
  for (const [x, y] of [[0.17, 0.28], [0.53, 0.28], [0.17, 0.39], [0.53, 0.39]] as const) {
    fillBox(pen, '#6ab0e0', w * x, h * y, w * 0.3, h * 0.08);
  }
  fillBox(pen, '#2b2f32', w * 0.12, h * 0.55, w * 0.44, h * 0.05);
  fillBox(pen, '#9aa0a4', w * 0.62, h * 0.54, w * 0.26, h * 0.1);
  fillBox(pen, PAPER, w * 0.12, h * 0.72, w * 0.76, h * 0.16);
};

/** 收銀機：斜斜的螢幕、鍵盤、抽屜，朝客人的小螢幕。 */
function register({ solid, lamps }: Room, x: number): void {
  const y = DESK.top;
  solid.push(
    item(x - 0.75, x + 0.75, y, y + 0.36, DESK.back + 0.5, DESK.front - 0.35, 0x46494b),
    item(x - 0.12, x + 0.12, y + 0.36, y + 0.72, -12.3, -12.05, 0x2f3335),
    item(x - 0.62, x + 0.62, y + 0.62, y + 1.42, -12.35, -12.2, 0x2b2f31),
    item(x + 0.86, x + 1.4, y, y + 0.5, -12.1, -11.4, 0xd9d8d0),
  );
  lamps.push(glowing(only(block(x - 0.3, x + 0.36, y + 0.42, y + 0.6, -11.9, -11.86, 0xffffff), 'front'), [0.4, 1.3, 1.1]));
}

/** 靠窗的提款機：側面對著窗，正面朝店裡的左邊。 */
function atm({ solid, faces }: Room): void {
  const [left, right, back, front] = [23.4, 25.6, -5.2, -2.9];
  solid.push(item(left, right, 0, 4.7, back, front, 0xdfe2e4), item(left - 0.02, right + 0.02, 4.7, 5.5, back - 0.02, front + 0.02, 0xd23a5a));
  faces.push(
    { size: [2.3, 4.5], shape: flat([2.3, 4.5], [left - 0.03, 2.4, (front + back) / 2], 270), paint: cashMachine, glow: 1, always: true, px: 40 },
    { size: [2, 0.7], shape: flat([2, 0.7], [(left + right) / 2, 5.1, front + 0.05]), paint: atmTop, glow: 1.2, always: true, px: 60 },
  );
}
const atmTop: SignPainter = (pen, w, h) => {
  fillBox(pen, '#d23a5a', 0, 0, w, h);
  write(pen, 'ATM', [w * 0.2, h * 0.1, w * 0.6, h * 0.8]);
};

const smokes = header('#fdfbf4', '#c8372a', 'たばこ');

export function counter(room: Room): void {
  const { solid, lamps, faces, detail } = room;
  const { left, right, front, back, top } = DESK;
  const sides = detail === 'low' ? 5 : 8;

  // 後面的牆：通到倉庫的門、香菸、品項表、工作檯。
  solid.push(
    plain(only(block(14.2, ROOM.right, 0, ROOM.ceiling, ROOM.back, WALL_Z, CREAM), 'front', 'left')),
    item(14.6, 17.1, 0, 6.8, WALL_Z, WALL_Z + 0.05, 0xb9bfc0),
    face(15.5, 16.2, 4.5, 5.6, WALL_Z + 0.08, 0x55636a),
    item(17.5, right, 0, 3.05, WALL_Z, WALL_Z + 1.7, 0xc9cccb),
    item(17.5, right, 3.05, 3.15, WALL_Z, WALL_Z + 1.76, STEEL),
    item(17.7, right - 0.1, 4.3, 7.72, WALL_Z, WALL_Z + 0.55, STEEL),
    // 微波爐兩台、咖啡豆的罐子、紙杯。
    ...[18, 20.1].flatMap((x) => [item(x, x + 1.7, 3.15, 4.12, WALL_Z + 0.2, WALL_Z + 1.4, 0xd7d9d8), face(x + 0.1, x + 1.2, 3.27, 4, WALL_Z + 1.43, 0x23282a)]),
    ...[25.4, 26, 26.6].map((x) => plain(turned([[0.2, 3.15], [0.2, 3.95], [0.02, 3.97]], x, WALL_Z + 0.9, 0x8a5a32, sides))),
  );
  faces.push(
    { size: [9.9, 2.7], shape: flat([9.9, 2.7], [22.85, 5.75, WALL_Z + 0.6]), paint: cigarettes, glow: 1, always: true, px: 44 },
    { size: [10, 0.62], shape: flat([10.2, 0.62], [22.85, 7.42, WALL_Z + 0.6]), paint: smokes, glow: 1.15, always: true, px: 40 },
    ...[coffeeMenu, friedMenu, bunMenu].map((paint, index) => (
      { size: [3.7, 1.25] as const, shape: flat([3.7, 1.25], [18.2 + index * 4.05, 8.55, WALL_Z + 0.9], 180, 8), paint, glow: 1.3, always: true as const, px: 52 }
    )),
  );

  // 櫃檯：白色的面板、深色的檯面，前面一格一格的小零食。
  solid.push(
    item(left, right, 0, top - 0.12, back, front, WHITE),
    item(left - 0.08, right, top - 0.12, top, back, front + 0.12, 0x6a5f52),
    item(left - 0.02, right, 0, 0.3, back, front + 0.02, DARK),
  );
  const panels = evenly(left + 0.1, right - 0.1, 3.4);
  panels.slice(1).forEach((x1, index) => {
    const x0 = panels[index] ?? x1;
    if (index % 2 === 0) {
      faces.push({ size: [3.4, 2.7], shape: flat([x1 - x0 - 0.06, 2.7], [(x0 + x1) / 2, 1.68, front + 0.04]), paint: deskFront, glow: 0.92, always: true, px: 34 });
    } else {
      for (const level of [0, 1, 2]) {
        stock(
          room, SHELVES.sweets, [x0 + 0.05, front + 0.35 - 0.1 * level], [x1 - 0.05, front + 0.35 - 0.1 * level], 0.5 + 0.8 * level,
          { glow: 0.9 + 0.06 * level, from: 0.14 * index + 0.07 * level },
        );
      }
    }
  });

  // 咖啡機兩台、炸物櫃、蒸包子的櫃子。
  solid.push(item(14.3, 16.7, top, top + 2.3, -12.7, -11.4, 0x2b2e30), item(14.4, 16.6, top, top + 0.1, -11.4, -11.02, STEEL));
  faces.push({ size: [2.4, 2.3], shape: flat([2.36, 2.26], [15.5, top + 1.15, -11.37]), paint: coffeeMachine, glow: 1.1, always: true, px: 64 });
  const cases = [[19.7, 22.9, 1.75, hotCase], [23.3, 24.7, 2.05, steamer]] as const;
  for (const [x0, x1, tall, paint] of cases) {
    solid.push(
      item(x0 - 0.06, x1 + 0.06, top, top + 0.12, -12.7, -11.05, STEEL),
      item(x0 - 0.06, x1 + 0.06, top + tall, top + tall + 0.16, -12.7, -11.05, STEEL),
      ...[x0, x1].map((x) => item(x - 0.05, x + 0.05, top + 0.12, top + tall, -11.2, -11.08, STEEL)),
    );
    faces.push({ size: [x1 - x0, tall - 0.14], shape: flat([x1 - x0 - 0.08, tall - 0.14], [(x0 + x1) / 2, top + 0.05 + tall / 2, -11.3]), paint, glow: 1.4, always: true, px: 64 });
    lamps.push(glowing(only(block(x0 + 0.1, x1 - 0.1, top + tall - 0.08, top + tall, -11.28, -11.12, 0xffffff), 'front', 'down'), [2.1, 1.6, 0.8]));
  }
  // 關東煮的方鍋：格子裡的湯與料。
  const rng = createRng(63);
  solid.push(
    item(25.6, 27.6, top, top + 0.62, -12.5, -11.2, STEEL),
    plain(only(block(25.68, 27.52, top + 0.5, top + 0.58, -12.42, -11.28, 0xa8742e), 'up')),
    ...Array.from({ length: detail === 'low' ? 5 : 14 }, () => {
      const [x, z] = [25.8 + 1.5 * rng(), -12.3 + 0.9 * rng()];
      const wide = 0.09 + 0.07 * rng();
      return item(x - wide, x + wide, top + 0.52, top + 0.66 + 0.06 * rng(), z - wide, z + wide, [0xf0dcae, 0xd8a45a, 0x8a7a6a, 0xf4ead0][Math.floor(rng() * 4)] ?? 0xf0dcae);
    }),
  );
  register(room, 18.2);
  atm(room);
}
