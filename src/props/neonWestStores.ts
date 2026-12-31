// 5-4 夜街西側賣東西的：藥妝（白得刺眼、貨堆到人行道上）、家電行（櫥窗裡的電視）、街角的免稅店。
// x 從各棟左邊的牆角量起，正面在 z = 0。
import { GROCERY, PAINT, face, item, plain, stocked } from './interiorKit';
import { fillBox, write, type SignPainter } from './japanSigns';
import { placed, type Build } from './neonKit';
import { PRICES, board, card, counter, gondola, pile, plate, priceCard, row, shopRoom, standSign, wagon } from './neonShop';
import { spread, tubes, wallSign } from './neonSigns';
import { MASSES } from './neonWestTowers';
import { block, only } from './partShapes';
import { panel, wall } from './storefrontKit';

// ── 藥妝 ─────────────────────────────────────────────────────────────────

const drugName: SignPainter = (pen, w, h) => {
  fillBox(pen, '#0f8a44', 0, 0, w, h);
  fillBox(pen, '#ffe22e', 0, h * 0.8, w, h * 0.2);
  // 白圓裡的一個綠十字。
  pen.fillStyle = '#ffffff';
  pen.beginPath();
  pen.arc(h * 0.52, h * 0.4, h * 0.32, 0, Math.PI * 2);
  pen.fill();
  fillBox(pen, '#0f8a44', h * 0.45, h * 0.18, h * 0.14, h * 0.44);
  fillBox(pen, '#0f8a44', h * 0.3, h * 0.33, h * 0.44, h * 0.14);
  spread(pen, '薬', [w * 0.16, h * 0.03, w * 0.22, h * 0.74], { color: '#ffffff', outline: '#ffffff', outlineWidth: 0.03 });
  spread(pen, 'くすり', [w * 0.39, h * 0.05, w * 0.56, h * 0.7], { color: '#ffffff', outline: '#ffffff', outlineWidth: 0.03 });
  write(pen, '化粧品・日用品・お菓子・お酒　朝7時から深夜1時まで', [w * 0.03, h * 0.82, w * 0.94, h * 0.16], { color: '#0c5a2c' });
  tubes(pen, w, h);
};
const aisle = (text: string): SignPainter => plate(text, '#0f8a44', '#ffffff');
/** 天花板垂下來的一排紅黃的吊牌。 */
const bunting: SignPainter = (pen, w, h) => {
  const words = ['特売', 'ポイント', '10倍', '免税', '特売', 'お買得'];
  words.forEach((word, index) => {
    const x = (index / words.length) * w;
    const wide = w / words.length;
    fillBox(pen, index % 2 === 0 ? '#e0201a' : '#ffe22e', x, 0, wide, h);
    write(pen, word, [x + wide * 0.1, h * 0.14, wide * 0.8, h * 0.72], { color: index % 2 === 0 ? '#ffffff' : '#d8180f' });
  });
};
const [ROLLS, TISSUE, SHAMPOO, SOAP, PILLS] = [pile('rolls', 3, 4, 5), pile('carton', 6, 3, 8), pile('bottle', 3, 9, 12), pile('bottle', 4, 7, 31), pile('carton', 7, 6, 40)];

export function drugstore(build: Build): void {
  const [{ x0, x1 }, storey] = [MASSES.drugstore, 14.6];
  placed(build, 180, [x0, 0, 0], (side) => {
    const { parts, low } = side;
    const wide = x1 - x0;
    parts.brick.push(wall([0, wide, 0, storey], 0, 0xc4c1b4, [[1, 24, 0, 9.4]], 0.7));
    // 走道兩旁的貨架、兩側與後面靠牆的架子、櫃台、吊牌。
    const room = {
      x0: 0.8, x1: 24.2, back: -17, ceiling: 9.8,
      colors: [0xd4d6d2, 0xe2e4e0, 0xe6e6e2], light: [1.28, 1.36, 1.36], lamps: [low ? 2 : 4, 4, 4.4], lamp: [3.6, 3.8, 3.7],
    } as const;
    shopRoom(side, room, [
      ...[4.6, 9.4, 14.2, 19].flatMap((x, index) => gondola(x, 2.5, [-12.4, -2.4], index % 2 === 0 ? 4 : 5, index + 1)),
      stocked([24.1, -16.8], [24.1, -1.2], 0.4, 5, GROCERY, 0.13),
      stocked([0.9, -1.2], [0.9, -16.8], 0.4, 5, GROCERY, 0.4),
      stocked([1, -16.6], [24, -16.6], 0.4, 5, GROCERY, 0.72),
      // 貨架上面一圈綠的板子，兩側的牆也有。
      face(1, 24, 6.4, 9.6, -16.7, 0x0f8a44),
      plain(only(block(0.6, 0.9, 6.4, 9.6, -16.7, -1, 0x0f8a44), 'right')),
      plain(only(block(24.1, 24.4, 6.4, 9.6, -16.7, -1, 0x0f8a44), 'left')),
      ...counter([20.6, 23.8], [-5.4, -3], 3.2, 0xdcdedc, 0xf0f0ec),
      item(21.4, 22.4, 3.2, 4.3, -4.8, -4.2, 0x2a2d30),
    ]);
    ['医薬品', '化粧品', '日用品', 'お菓子'].forEach((word, index) => {
      card(side, [4.6 + index * 4.8, 7.5, -3.2], [3.2, 0.95], aisle(word), { glow: 1.15, px: 30 });
    });
    card(side, [12.5, 8.85, -0.5], [22.6, 1.1], bunting, { glow: 1.15, px: 26 });
    PRICES.forEach((paint, index) => {
      card(side, [3.4 + index * 4.6, 6.6, -2.2], [1.5, 1], paint, { glow: 1.1 });
    });
    // 推到人行道上的貨：中間留一條路進去。
    wagon(side, [0.9, 4.3, 0.6, 5.2], [0.5, 2.6], ROLLS, PRICES[0]);
    wagon(side, [4.6, 7.4, 0.6, 4.3], [0.7, 2.7], TISSUE, PRICES[1]);
    wagon(side, [7.8, 11, 0.6, 3.7], [0.6, 2.5], SHAMPOO, PRICES[2]);
    wagon(side, [15.6, 18.6, 0.6, 3.9], [0.6, 2.6], SOAP, PRICES[3]);
    wagon(side, [18.9, 21.3, 0.6, 5], [0.5, 2.4], PILLS, PRICES[4]);
    wagon(side, [21.6, 24.2, 0.6, 4.4], [0.7, 2.7], ROLLS, PRICES[0]);
    // 招牌底下的雨遮，板子裡是一排燈。
    parts.trim.push(only(block(0.2, wide - 0.2, 9.5, 9.95, 0, 2.7, 0xd8dad6), 'front', 'left', 'right', 'up'));
    parts.inside.push(plain(only(block(0.4, wide - 0.4, 9.49, 9.5, 0.1, 2.55, 0xc9cfcd), 'down')));
    wallSign(side, [0.1, wide - 0.1, 10, 14.3], [0, 1.5], drugName, { glow: 1.6, px: 34, frame: 0xd8dad6 });
    for (const x of [0.5, wide - 0.5]) {
      card(side, [x, 5, 0.06], [0.9, 7.6], pillar, { glow: 1.05, px: 30 });
    }
  });
  // 招牌轉過屋角，停車場裡也看得到。
  placed(build, 90, [x1, 0, 0], (side) => {
    wallSign(side, [0.3, 6.4, 14.4, 19.4], [0, 0.6], drugCorner, { glow: 1.6, px: 30, frame: 0xd8dad6 });
  });
}
/** 門邊柱子上直的一條：處方箋。 */
const pillar: SignPainter = (pen, w, h) => {
  fillBox(pen, '#ffffff', 0, 0, w, h);
  fillBox(pen, '#d8281a', 0, 0, w, h * 0.12);
  write(pen, '処方せん受付', [w * 0.12, h * 0.15, w * 0.76, h * 0.8], { color: '#0f8a44', vertical: true });
};
const drugCorner: SignPainter = (pen, w, h) => {
  fillBox(pen, '#0f8a44', 0, 0, w, h);
  fillBox(pen, '#ffe22e', 0, h * 0.74, w, h * 0.26);
  spread(pen, '薬', [w * 0.05, h * 0.04, w * 0.42, h * 0.66], { color: '#ffffff' });
  write(pen, 'くすり', [w * 0.5, h * 0.18, w * 0.45, h * 0.42], { color: '#ffffff' });
  write(pen, '深夜1時まで', [w * 0.08, h * 0.77, w * 0.84, h * 0.2], { color: '#0c5a2c' });
  tubes(pen, w, h);
};

// ── 家電 ─────────────────────────────────────────────────────────────────

const applianceName: SignPainter = (pen, w, h) => {
  fillBox(pen, '#d81f1a', 0, 0, w, h);
  fillBox(pen, '#ffffff', 0, h * 0.78, w, h * 0.22);
  spread(pen, '家電', [w * 0.03, h * 0.05, w * 0.3, h * 0.68], { color: '#ffffff' });
  spread(pen, '安い！早い！', [w * 0.36, h * 0.08, w * 0.6, h * 0.62], { color: '#ffe22e', outline: '#7a0c0a' });
  write(pen, 'テレビ　冷蔵庫　洗濯機　エアコン　修理承ります', [w * 0.04, h * 0.8, w * 0.92, h * 0.18], { color: '#a8140f' });
  tubes(pen, w, h);
};
/** 展示的電視：每一台一個畫面，風景、球場、彩色條。 */
const screens: readonly SignPainter[] = [
  (pen, w, h) => {
    const sky = pen.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#1a5ac8');
    sky.addColorStop(0.55, '#9ad4f4');
    sky.addColorStop(0.56, '#1f7a4a');
    sky.addColorStop(1, '#0c4a30');
    pen.fillStyle = sky;
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#f4f8ff';
    pen.beginPath();
    pen.moveTo(w * 0.2, h * 0.56);
    pen.lineTo(w * 0.52, h * 0.2);
    pen.lineTo(w * 0.86, h * 0.56);
    pen.fill();
  },
  (pen, w, h) => {
    fillBox(pen, '#1f8a3a', 0, 0, w, h);
    for (let stripe = 0; stripe < 8; stripe += 2) {
      fillBox(pen, 'rgba(255,255,255,.1)', (stripe / 8) * w, 0, w / 8, h);
    }
    [pen.strokeStyle, pen.lineWidth] = ['#ffffff', Math.max(1, h * 0.02)];
    pen.strokeRect(w * 0.08, h * 0.12, w * 0.84, h * 0.76);
    pen.beginPath();
    pen.arc(w * 0.5, h * 0.5, h * 0.2, 0, Math.PI * 2);
    pen.moveTo(w * 0.5, h * 0.12);
    pen.lineTo(w * 0.5, h * 0.88);
    pen.stroke();
    fillBox(pen, 'rgba(10,20,60,.8)', w * 0.05, h * 0.04, w * 0.26, h * 0.1);
  },
  (pen, w, h) => {
    ['#e8e8e8', '#e8d81a', '#1ad8d8', '#1ac83a', '#d81ac8', '#d8201a', '#1a30d8'].forEach((bar, index) => {
      fillBox(pen, bar, (index / 7) * w, 0, w / 7 + 1, h * 0.76);
    });
    fillBox(pen, '#101418', 0, h * 0.76, w, h * 0.24);
    fillBox(pen, '#f0f0f0', w * 0.16, h * 0.76, w * 0.16, h * 0.24);
  },
];

export function appliance(build: Build): void {
  const [{ x0, x1 }, storey] = [MASSES.appliance, 15.4];
  placed(build, 180, [x0, 0, 0], (side) => {
    const { parts, low } = side;
    const wide = x1 - x0;
    parts.stone.push(wall([0, wide, 0, storey], 0, 0x8f8b80, [[1.4, wide - 1.4, 0, 9.6]], 0.7));
    const room = {
      x0: 1.2, x1: wide - 1.2, back: -15, ceiling: 10,
      colors: [0xc2c4c2, 0xd8dad8, 0xe0e2e0], light: [1.1, 1.17, 1.2], lamps: [low ? 2 : 3, 4, 5], lamp: [3.2, 3.4, 3.5],
    } as const;
    shopRoom(side, room, [
      // 冰箱與洗衣機靠牆排，中間是小家電的台子。
      ...row(1.6, wide - 1.6, 12, [0.2, 6], -14.6, [0xe8eaea, 0xb8bcbe, 0xe8eaea, 0x9a3a34, 0xd8dcdc, 0x8f979b], 0.88),
      ...row(1.6, wide - 1.6, 12, [3.9, 4], -14.55, [0x7a8084]),
      ...[4, 9.2, 22, 27].flatMap((x) => [item(x - 1.6, x + 1.6, 0, 2.6, -9, -6, 0xdadcdc), stocked([x - 1.5, -6.6], [x + 1.5, -6.6], 2.6, 1, PAINT, x * 0.13)]),
      ...counter([12.6, 18.4], [-12.4, -10.2], 3.3, 0xd81f1a, 0xf0f0ec),
      item(1.6, 11.6, 0, 1.6, -3.2, -1, 0x2a2d30), item(19.2, wide - 1.6, 0, 1.6, -3.2, -1, 0x2a2d30),
    ]);
    // 櫥窗裡的電視牆：左右各兩層。
    for (const [column, x] of [3.4, 6.6, 9.8, 20.8, 24, 27.2].entries()) {
      for (const [tier, y] of [3, 5.4].entries()) {
        const paint = screens[(column + tier) % screens.length];
        if (paint !== undefined) {
          card(side, [x, y, -1.6], [2.9, 1.75], paint, { glow: 1.7, px: 26 });
          parts.enamel.push(panel(x - 1.55, x + 1.55, y - 0.98, y + 0.98, -1.63, 0x101214));
        }
      }
      card(side, [x, 7.3, -1.4], [1.7, 1.05], priceCard(column % 2 === 0 ? '32型' : '50型', column % 2 === 0 ? '19,800円' : '49,800円'), { glow: 1.05, px: 34 });
    }
    for (const x of [1.5, 6.6, 11.8, 18.9, 24.2, wide - 1.5]) {
      parts.trim.push(only(block(x - 0.1, x + 0.1, 0, 9.6, -0.5, -0.2, 0xb4b8ba), 'front', 'left', 'right'));
    }
    parts.trim.push(only(block(1.4, wide - 1.4, 7.9, 8.1, -0.5, -0.2, 0xb4b8ba), 'front', 'down'));
    parts.glass.push(panel(1.4, 11.8, 0, 9.6, -0.35, 0xffffff), panel(18.9, wide - 1.4, 0, 9.6, -0.35, 0xffffff));
    wallSign(side, [0.6, wide - 0.6, 10, 14.8], [0, 1.4], applianceName, { glow: 1.5, px: 24, lamps: low ? 3 : 6 });
    wagon(side, [13, 15.2, 0.6, 3.4], [0.5, 2.3], pile('carton', 4, 3, 77), PRICES[2]);
    standSign(side, 18, 0.6, [2, 3.8], board(['修理', '#1f5aa8', '#ffffff'], ['冷蔵庫', '洗濯機', 'エアコン', '即日うかがいます'], '#ffffff', '#1a3a6a'), 1.2);
  });
}

// ── 街角 ─────────────────────────────────────────────────────────────────

const taxFree: SignPainter = (pen, w, h) => {
  fillBox(pen, '#ffffff', 0, 0, w, h);
  fillBox(pen, '#d81f2a', 0, 0, w * 0.42, h);
  spread(pen, '免税', [w * 0.03, h * 0.12, w * 0.36, h * 0.76], { color: '#ffffff' });
  write(pen, 'おみやげ', [w * 0.46, h * 0.1, w * 0.5, h * 0.46], { color: '#d81f2a' });
  write(pen, 'TAX FREE', [w * 0.46, h * 0.58, w * 0.5, h * 0.32], { color: '#1a1c20' });
  tubes(pen, w, h);
};
const coffeeName: SignPainter = (pen, w, h) => {
  fillBox(pen, '#2e1a0d', 0, 0, w, h);
  spread(pen, '珈琲', [w * 0.05, h * 0.1, w * 0.42, h * 0.8], { color: '#ffcf8a', font: 'mincho' });
  write(pen, '二階', [w * 0.54, h * 0.14, w * 0.4, h * 0.42], { color: '#ffcf8a', font: 'mincho' });
  write(pen, 'ケーキ・軽食', [w * 0.54, h * 0.6, w * 0.4, h * 0.26], { color: '#ffe6c0' });
  tubes(pen, w, h);
};
const GIFTS = [pile('carton', 5, 5, 91), pile('bottle', 4, 6, 92)] as const;

/** 免稅店朝街與朝橫街的兩面：一樣的門面，寬度不同。 */
function giftFront(side: Build, wide: number, openings: readonly (readonly [number, number])[], depth: number): void {
  const { parts, low } = side;
  parts.brick.push(wall([0, wide, 0, 14.2], 0, 0x845543, openings.map(([a, b]) => [a, b, 0, 9.2] as const), 0.7));
  openings.forEach(([a, b], index) => {
    const room = {
      x0: a - 0.2, x1: b + 0.2, back: -depth, ceiling: 9.6,
      colors: [0xcfcabd, 0xe2dccc, 0xe0dcd0], light: [1.3, 1.22, 1.02], lamps: [2, Math.max(2, Math.round((b - a) / 5)), 3.4], lamp: [3.4, 3.2, 2.7],
    } as const;
    shopRoom(side, room, [
      stocked([a, -depth + 0.4], [b, -depth + 0.4], 0.4, 5, GROCERY, 0.27 + index * 0.3),
      stocked([a, -1.2], [a, -depth + 0.4], 0.4, 5, GROCERY, 0.55),
      stocked([b, -depth + 0.4], [b, -1.2], 0.4, 5, GROCERY, 0.81),
      ...gondola((a + b) / 2, Math.min(4, (b - a) * 0.4), [-depth + 1.6, -1.8], 3, 6 + index),
    ]);
    const paint = GIFTS[index % 2] ?? GIFTS[0];
    wagon(side, [a + 0.3, a + 3.1, 0.6, 3.9], [0.4, 2.2], paint, PRICES[index % PRICES.length]);
    if (!low) {
      card(side, [(a + b) / 2, 8.5, -0.4], [b - a - 0.4, 1], bunting, { glow: 1.1, px: 26 });
    }
  });
}

export function corner(build: Build): void {
  const { x0, x1 } = MASSES.corner;
  placed(build, 180, [x0, 0, 0], (side) => {
    giftFront(side, x1 - x0, [[1, 13.4]], 6.5);
    // 多凸出 1.1 ft，正好蓋住屋角。
    wallSign(side, [0.5, x1 - x0 + 1.1, 9.8, 13.6], [0, 1.1], taxFree, { glow: 1.45, px: 34, lamps: 2 });
  });
  // 朝橫街的那一面：x 從街角往裡量。
  placed(build, 90, [x1, 0, 0], (side) => {
    giftFront(side, 38, [[1.6, 12.4], [15, 23]], 5.5);
    wallSign(side, [0, 13.4, 9.8, 13.6], [0, 1.1], taxFree, { glow: 1.45, px: 34, lamps: 2 });
    wallSign(side, [15, 23.4, 9.8, 13], [0, 0.6], coffeeName, { glow: 1.6, px: 30 });
  });
}
