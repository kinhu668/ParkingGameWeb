// 5-4 夜街盡頭，高架鐵路底下的一排小店：立ち呑み、そば、花、車站的入口、金券、串焼き、鑰匙與置物櫃、おでん。
// 整個路口的座標就是關卡的座標：店面在 z = −158、朝南；一格 22 ft，中間是鐵橋的柱子。兩旁更遠的幾格只有畫的。
import { createRng } from '../core/rng';
import { face, item, type Rgb } from './interiorKit';
import { lanternPaint } from './japanKit';
import { fillBox, flat, write, type Pen, type SignPainter } from './japanSigns';
import { placed, type Build } from './neonKit';
import { backs, board, card, counter, crowd, hangNoren, noren, pile, plate, priceCard, redLantern, shopRoom, stool } from './neonShop';
import { ledLine, spread, tubes, wallSign } from './neonSigns';
import { block, only, strip } from './partShapes';

/** 柱子的中心、店面、人行道的高度。 */
export const COLUMNS = Array.from({ length: 33 }, (_, index) => -311 + index * 22);
export const FRONT = -158;
const PAVED = 0.5;
/** 真的做出來的八間在哪一段。 */
const [NEAR_X0, NEAR_X1] = [-25, 151] as const;
/** 一格扣掉柱子有多寬。 */
const WIDE = 19.6;

// ── 畫的 ─────────────────────────────────────────────────────────────────

/** 傘面與傘邊的顏色。 */
const UMBRELLAS = [['#1c2030', '#5a6078'], ['#b8c4cc', '#f0f6fa'], ['#a02a30', '#ff8a80'], ['#2a4a7a', '#8ab4f0'], ['#d8b83a', '#fff0a0']] as const;
/** 對街人行道上撐著傘的人：等紅燈的、走路的。 */
const umbrellas =
  (seed: number, places: readonly number[]): SignPainter =>
  (pen, w, h) => {
    pen.save();
    pen.translate(0, h * 0.2);
    backs(seed, places)(pen, w, h * 0.8);
    pen.restore();
    const rng = createRng(seed + 1);
    for (const place of places) {
      const [x, half, top] = [(place + 0.012 * (rng() - 0.5)) * w, h * (0.25 + 0.04 * rng()), h * (0.02 + 0.06 * rng())];
      const [cover, edge] = UMBRELLAS[Math.floor(rng() * UMBRELLAS.length)] ?? UMBRELLAS[0];
      fillBox(pen, '#3a3a3c', x - 1, top, 2, h * 0.34);
      pen.fillStyle = cover;
      pen.beginPath();
      pen.moveTo(x - half, top + half * 0.62);
      pen.quadraticCurveTo(x - half * 0.7, top, x, top);
      pen.quadraticCurveTo(x + half * 0.7, top, x + half, top + half * 0.62);
      for (let scallop = 3; scallop >= 0; scallop -= 1) {
        pen.quadraticCurveTo(x + half * (0.5 * scallop - 0.75), top + half * 0.46, x + half * (0.5 * scallop - 1), top + half * 0.62);
      }
      pen.fill();
      fillBox(pen, edge, x - half * 0.5, top + half * 0.13, half, 1);
    }
  };

/** 牆上一條一條手寫的菜單。 */
function slips(pen: Pen, [x, y, w, h]: readonly [number, number, number, number], words: readonly string[], paper = '#fbf2d8'): void {
  words.forEach((word, index, { length }) => {
    const [left, wide] = [x + ((index + 0.12) / length) * w, (0.76 / length) * w];
    fillBox(pen, index % 4 === 2 ? '#ffe27a' : paper, left, y, wide, h);
    write(pen, word, [left + wide * 0.12, y + h * 0.05, wide * 0.76, h * 0.9], { color: index % 3 === 1 ? '#c0281a' : '#241a14', vertical: true });
  });
}
/** 立ち呑み的後牆：上面是菜單，下面三層酒瓶。 */
const bottles: SignPainter = (pen, w, h) => {
  const rng = createRng(503);
  fillBox(pen, '#a8743c', 0, 0, w, h);
  slips(pen, [0, h * 0.05, w, h * 0.36], ['もつ煮', 'ハイボール', '枝豆', '冷やっこ', 'ポテサラ', '日本酒', 'まぐろ', '生ビール', 'あじフライ', 'たこわさ', 'レバー', '梅酒']);
  for (let shelf = 0; shelf < 3; shelf += 1) {
    const y = h * (0.62 + shelf * 0.18);
    for (let bottle = 0; bottle < 46; bottle += 1) {
      const [x, tall] = [(bottle / 46) * w, h * (0.1 + 0.045 * rng())];
      fillBox(pen, ['#2f5a34', '#5a2a14', '#e8dcc0', '#1c2a44', '#8a1a14', '#c89a3a'][Math.floor(rng() * 6)] ?? '#2f5a34', x + 1, y - tall, w / 46 - 2, tall);
      fillBox(pen, '#fff6dc', x + 1, y - tall * 0.55, w / 46 - 2, tall * 0.28);
    }
    fillBox(pen, '#5a3a1c', 0, y, w, h * 0.02);
  }
};
/** そば的後牆：白瓷磚、菜單、冒著煙的鍋子。 */
const sobaWall: SignPainter = (pen, w, h) => {
  fillBox(pen, '#e8e4d4', 0, 0, w, h);
  for (let line = 1; line < 14; line += 1) {
    fillBox(pen, 'rgba(90,90,80,.25)', 0, (line / 14) * h, w, 1);
  }
  slips(pen, [w * 0.03, h * 0.06, w * 0.94, h * 0.34], ['かけそば', 'もりそば', '天ぷら', 'きつね', 'たぬき', 'カレー', '月見', 'わかめ', 'うどん', 'かき揚げ', 'いなり']);
  fillBox(pen, '#b8bcbc', 0, h * 0.66, w, h * 0.34);
  for (const x of [0.2, 0.46, 0.74]) {
    fillBox(pen, '#7c8284', (x - 0.08) * w, h * 0.56, w * 0.16, h * 0.14);
    const steam = pen.createRadialGradient(x * w, h * 0.45, 0, x * w, h * 0.42, w * 0.1);
    steam.addColorStop(0, 'rgba(255,255,255,.9)');
    steam.addColorStop(1, 'rgba(255,255,255,0)');
    pen.fillStyle = steam;
    pen.fillRect((x - 0.12) * w, h * 0.18, w * 0.24, h * 0.5);
  }
};
/** 花店：一桶一桶的花，一桶一個顏色。 */
const flowers =
  (seed: number, pails: number): SignPainter =>
  (pen, w, h) => {
    const rng = createRng(seed);
    fillBox(pen, '#1c3a22', 0, 0, w, h);
    for (let pail = 0; pail < pails; pail += 1) {
      const [x, wide] = [(pail / pails) * w, w / pails];
      fillBox(pen, pail % 3 === 1 ? '#c8d0d4' : '#e8ecee', x + wide * 0.14, h * 0.62, wide * 0.72, h * 0.38);
      const hue = ['#ff5a7a', '#ffd23a', '#ffffff', '#ff8a3a', '#c86aff', '#ff9ac8', '#e02a3a', '#fff0a0'][Math.floor(rng() * 8)] ?? '#ffffff';
      for (let bloom = 0; bloom < 22; bloom += 1) {
        pen.fillStyle = bloom % 4 === 0 ? '#4a9a44' : hue;
        pen.beginPath();
        pen.arc(x + wide * rng(), h * (0.06 + 0.56 * rng()), h * (0.05 + 0.05 * rng()), 0, Math.PI * 2);
        pen.fill();
      }
    }
  };
/** 車站入口最裡面：一排驗票口，綠色的箭頭，上面是時刻的電光板。 */
const gates: SignPainter = (pen, w, h) => {
  const wall = pen.createLinearGradient(0, 0, 0, h);
  wall.addColorStop(0, '#f4f8f4');
  wall.addColorStop(1, '#a8b0aa');
  pen.fillStyle = wall;
  pen.fillRect(0, 0, w, h);
  fillBox(pen, '#123a6a', w * 0.06, h * 0.05, w * 0.5, h * 0.17);
  write(pen, '改札  のりば', [w * 0.09, h * 0.07, w * 0.44, h * 0.13], { color: '#ffffff' });
  fillBox(pen, '#0a0c10', w * 0.6, h * 0.05, w * 0.34, h * 0.24);
  write(pen, '各駅停車 23:52', [w * 0.62, h * 0.065, w * 0.3, h * 0.1], { color: '#ffb02a' });
  write(pen, '終電 0:31', [w * 0.62, h * 0.175, w * 0.3, h * 0.1], { color: '#5aff6a' });
  for (let gate = 0; gate < 6; gate += 1) {
    const x = w * (0.05 + gate * 0.16);
    fillBox(pen, '#3a4046', x, h * 0.62, w * 0.055, h * 0.38);
    fillBox(pen, '#c8d0d2', x, h * 0.6, w * 0.055, h * 0.05);
    fillBox(pen, gate === 2 ? '#ff3a2a' : '#3aff7a', x + w * 0.01, h * 0.7, w * 0.035, h * 0.08);
  }
};
/** 金券行的玻璃櫃：一張一張的票與價錢。 */
const TICKETS = [['#ffe22e', '#d8180f'], ['#ffffff', '#1a3a8a'], ['#ff8a8a', '#5a0a0a'], ['#bfe8ff', '#0a2a5a'], ['#ffffff', '#d8180f']] as const;
const tickets: SignPainter = (pen, w, h) => {
  const rng = createRng(521);
  fillBox(pen, '#f4f0dc', 0, 0, w, h);
  for (let row = 0; row < 5; row += 1) {
    for (let column = 0; column < 12; column += 1) {
      const [x, y, wide, tall] = [((column + 0.06) / 12) * w, ((row + 0.08) / 5) * h, (0.88 / 12) * w, 0.84 * (h / 5)];
      const [paper, ink] = TICKETS[Math.floor(rng() * TICKETS.length)] ?? TICKETS[0];
      fillBox(pen, paper, x, y, wide, tall);
      fillBox(pen, ink, x + wide * 0.1, y + tall * 0.12, wide * 0.8, tall * 0.2);
      write(pen, `${480 + 20 * Math.floor(rng() * 24)}円`, [x + wide * 0.06, y + tall * 0.42, wide * 0.88, tall * 0.5], { color: ink });
    }
  }
};
/** 投幣式的置物櫃：一格一格的門，空的亮綠燈。 */
const lockers: SignPainter = (pen, w, h) => {
  fillBox(pen, '#3a4a5a', 0, 0, w, h);
  for (let row = 0; row < 4; row += 1) {
    for (let column = 0; column < 7; column += 1) {
      const [x, y, wide, tall] = [((column + 0.05) / 7) * w, ((row + 0.05) / 4) * h, (0.9 / 7) * w, 0.9 * (h / 4)];
      fillBox(pen, row === 3 ? '#c8d2d8' : '#e4eaec', x, y, wide, tall);
      fillBox(pen, (row * 5 + column * 3) % 4 === 0 ? '#ff4a3a' : '#3adf6a', x + wide * 0.72, y + tall * 0.42, wide * 0.16, tall * 0.18);
      fillBox(pen, '#5a6a78', x + wide * 0.1, y + tall * 0.12, wide * 0.4, tall * 0.18);
    }
  }
};
/** 自動販賣機的正面。 */
const vending =
  (body: string): SignPainter =>
  (pen, w, h) => {
    fillBox(pen, body, 0, 0, w, h);
    fillBox(pen, '#fbfff8', w * 0.08, h * 0.05, w * 0.84, h * 0.52);
    const cans = ['#d8281a', '#1f6fd8', '#2f8a3a', '#f0c020', '#5a2a14', '#f0f0f0'];
    for (let can = 0; can < 18; can += 1) {
      fillBox(pen, cans[(can * 5 + Math.floor(can / 6)) % cans.length] ?? '#d8281a', w * (0.11 + 0.135 * (can % 6)), h * (0.08 + 0.165 * Math.floor(can / 6)), w * 0.09, h * 0.11);
    }
    fillBox(pen, 'rgba(0,0,0,.6)', w * 0.12, h * 0.78, w * 0.5, h * 0.12);
    fillBox(pen, '#d8dcdc', w * 0.7, h * 0.62, w * 0.2, h * 0.16);
  };

/** 一塊招牌：大字、底下一行小字。 */
const shopSign =
  (text: string, sub: string, [bg, ink, small]: readonly [bg: string, ink: string, small: string], font: 'gothic' | 'mincho' = 'gothic'): SignPainter =>
  (pen, w, h) => {
    fillBox(pen, bg, 0, 0, w, h);
    spread(pen, text, [w * 0.05, h * 0.08, w * 0.56, h * 0.84], { color: ink, font });
    write(pen, sub, [w * 0.66, h * 0.24, w * 0.3, h * 0.52], { color: small });
    tubes(pen, w, h);
  };
/** 更遠的幾格：拉下來的鐵捲門，或還開著的一間，整格都是畫的。 */
const shutter: SignPainter = (pen, w, h) => {
  fillBox(pen, '#1c2026', 0, 0, w, h);
  for (let slat = 0; slat < 22; slat += 1) {
    fillBox(pen, slat % 2 === 0 ? '#3c444a' : '#2c3338', 0, h * (0.26 + slat * 0.034), w, h * 0.034);
  }
  fillBox(pen, '#4a4038', 0, h * 0.04, w, h * 0.2);
  write(pen, '貸店舗', [w * 0.34, h * 0.07, w * 0.32, h * 0.14], { color: '#a89a84' });
};
const FAR_ROOMS = {
  bar: [[0, '#ffcf86'], [0.5, '#c07a38'], [1, '#4a2814']],
  shop: [[0, '#fbfff6'], [0.5, '#c8cfc6'], [1, '#6f746c']],
  lobby: [[0, '#b8b49c'], [0.4, '#5c5a50'], [1, '#23231f']],
} as const;
const GOODS = ['#d84a3a', '#f0c040', '#3a7ac0', '#f4f0e6', '#4a9a5a', '#c86a9a', '#2c3444'] as const;
/** 還開著的：bar 是木頭的小店（暖簾、格子、吧檯邊坐著的人），shop 是一整面玻璃的店，lobby 是只留一盞燈的門廳。 */
const farShop =
  (kind: keyof typeof FAR_ROOMS, text: string, [bg, ink]: readonly [bg: string, ink: string], seed: number): SignPainter =>
  (pen, w, h) => {
    const rng = createRng(seed);
    const [top, tall] = [h * 0.26, h * 0.7];
    fillBox(pen, '#17150f', 0, 0, w, h);
    const room = pen.createLinearGradient(0, top, 0, top + tall);
    for (const [stop, color] of FAR_ROOMS[kind]) {
      room.addColorStop(stop, color);
    }
    pen.fillStyle = room;
    pen.fillRect(w * 0.04, top, w * 0.92, tall);
    for (let lamp = 0; lamp < (kind === 'lobby' ? 1 : 4); lamp += 1) {
      fillBox(pen, '#ffffff', w * (kind === 'lobby' ? 0.4 : 0.1 + 0.22 * lamp), top + tall * 0.05, w * 0.14, tall * 0.025);
    }
    if (kind === 'bar') {
      slips(pen, [w * 0.3, top + tall * 0.12, w * 0.62, tall * 0.26], ['煮込み', '焼鳥', '冷酒', '枝豆', '焼酎', 'めし', '刺身']);
      fillBox(pen, '#3a2010', w * 0.3, top + tall * 0.6, w * 0.66, tall * 0.4);
      for (const x of [0.42, 0.56, 0.82]) {
        pen.fillStyle = '#1c1614';
        pen.beginPath();
        pen.ellipse(x * w, top + tall * 0.47, w * 0.017, tall * 0.055, 0, 0, Math.PI * 2);
        pen.ellipse(x * w, top + tall * 0.66, w * 0.042, tall * 0.13, 0, 0, Math.PI * 2);
        pen.fill();
      }
      for (let slat = 0; slat < 22; slat += 1) {
        fillBox(pen, 'rgba(40,22,12,.85)', w * (0.3 + 0.03 * slat), top, w * 0.007, tall);
      }
      fillBox(pen, bg, w * 0.05, top + tall * 0.02, w * 0.23, tall * 0.34);
      for (const split of [0.105, 0.165, 0.222]) {
        fillBox(pen, '#17150f', w * split, top + tall * 0.1, w * 0.004, tall * 0.26);
      }
      pen.fillStyle = '#e83a20';
      pen.beginPath();
      pen.ellipse(w * 0.965, top + tall * 0.2, w * 0.03, tall * 0.13, 0, 0, Math.PI * 2);
      pen.fill();
    } else if (kind === 'shop') {
      for (let shelf = 0; shelf < 4; shelf += 1) {
        const y = top + tall * (0.36 + 0.155 * shelf);
        for (let x = 0.07; x < 0.92; x += 0.03) {
          if (Math.abs(x - 0.5) > 0.08) {
            fillBox(pen, GOODS[Math.floor(rng() * GOODS.length)] ?? GOODS[0], x * w, y - tall * 0.1, w * 0.024, tall * 0.1);
          }
        }
        fillBox(pen, 'rgba(60,64,60,.8)', w * 0.06, y, w * 0.36, tall * 0.02);
        fillBox(pen, 'rgba(60,64,60,.8)', w * 0.58, y, w * 0.36, tall * 0.02);
      }
      for (const x of [0.04, 0.27, 0.42, 0.5, 0.58, 0.75, 0.95]) {
        fillBox(pen, '#22262a', x * w, top, w * 0.011, tall);
      }
      fillBox(pen, bg, w * 0.09, top + tall * 0.3, w * 0.1, tall * 0.34);
    } else {
      fillBox(pen, '#8a8a80', w * 0.62, top + tall * 0.3, w * 0.13, tall * 0.7);
      fillBox(pen, '#e8e0b8', w * 0.18, top + tall * 0.34, w * 0.14, tall * 0.3);
      for (const x of [0.04, 0.38, 0.5, 0.62, 0.95]) {
        fillBox(pen, '#15181a', x * w, top, w * 0.011, tall);
      }
    }
    fillBox(pen, bg, w * 0.02, h * 0.03, w * 0.96, h * 0.2);
    write(pen, text, [w * 0.14, h * 0.05, w * 0.72, h * 0.16], { color: ink, font: kind === 'bar' ? 'mincho' : 'gothic' });
  };
const FAR_BAYS = [
  shutter, farShop('bar', '大衆酒場', ['#7a1c14', '#ffe6b0'], 541), farShop('shop', 'めがね', ['#1f5aa8', '#ffffff'], 557), farShop('lobby', '貸会議室', ['#3a3d40', '#d8d8cc'], 569),
  farShop('bar', '中華そば', ['#d8a818', '#8a1a10'], 571), farShop('shop', 'クリーニング', ['#e8f0f4', '#1c6ab0'], 577), farShop('bar', '定食', ['#1f6a3a', '#fff2c8'], 587),
] as const;
/** 一間一間不一樣：關著的多一點。 */
export const farBay = (index: number): SignPainter => FAR_BAYS[[0, 1, 5, 0, 4, 3, 2, 6, 0, 3][(index * 7) % 10] ?? 0] ?? shutter;

// ── 八間店 ───────────────────────────────────────────────────────────────

interface Shop {
  readonly sign: SignPainter;
  readonly glow: number;
  readonly light: Rgb;
  /** 地板、牆、天花板。 */
  readonly colors: readonly [number, number, number];
  readonly lamp: Rgb;
  /** 店裡的東西；自己的座標：x 0–19.6、地面 y = 0、店面 z = 0。 */
  readonly fit: (side: Build) => void;
}
const [WARM, WHITE] = [
  { light: [1.5, 1.05, 0.62], lamp: [4.4, 3.1, 1.7], colors: [0x6a4c34, 0xc08a50, 0x8a6240] },
  { light: [1.3, 1.34, 1.26], lamp: [3.8, 3.9, 3.6], colors: [0xb4b8b2, 0xe0e2da, 0xdadcd6] },
] as const satisfies readonly Pick<Shop, 'light' | 'lamp' | 'colors'>[];
const [CROWD, PAIR, QUEUE] = [backs(547, [0.08, 0.21, 0.4, 0.52, 0.76, 0.9]), backs(557, [0.3, 0.44, 0.86]), backs(563, [0.18, 0.62, 0.72])];
/** 店門口的一排人，與店一樣寬。 */
const people = (side: Build, paint: SignPainter, z: number): void => crowd(side, [WIDE / 2, 0, z], 18, paint, 16);
const [LANTERN, ODEN] = [lanternPaint('串焼', '#e02a18', '#fff0d0'), lanternPaint('おでん', '#f4e2b8', '#a01c10')];
const cloth = (text: string, dye: string, ink: string): SignPainter => noren(text, dye, ink);

const SHOPS: readonly Shop[] = [
  {
    ...WARM, sign: shopSign('立ち呑み', '一杯 280円から', ['#8a1a12', '#fff0d0', '#ffd87a'], 'mincho'), glow: 1.7,
    fit: (side) => {
      card(side, [WIDE / 2, 5, -7.8], [18.4, 7.4], bottles, { glow: 1.15, px: 13 });
      side.parts.inside.push(...counter([1, 18.6], [-3.6, -2.4], 3.6, 0x5a3820, 0xd0a060));
      hangNoren(side, [0.6, 19, 6.6, 8.9], 0.3, cloth('酒と肴', '#a02018', '#ffeecc'), 18);
      people(side, CROWD, -1.6);
    },
  },
  {
    ...WHITE, light: [1.4, 1.24, 0.98], sign: shopSign('そば', '立食い・うどん', ['#f2ecd8', '#1a3472', '#b02a1a'], 'mincho'), glow: 1.4,
    fit: (side) => {
      card(side, [WIDE / 2, 5, -7.8], [18.4, 7.4], sobaWall, { glow: 1.05, px: 13 });
      side.parts.inside.push(...counter([5.6, 18.8], [-4, -2.6], 3.6, 0x8a9094, 0xe8e4d4));
      hangNoren(side, [5.4, 19, 6.8, 8.9], 0.3, cloth('そば処', '#1b2f68', '#f4efe2'), 18);
      card(side, [2.9, 3.4, -0.6], [2.6, 5.2], vending('#d8dcdc'), { glow: 1.2, px: 18 });
      people(side, PAIR, -1.8);
    },
  },
  {
    ...WHITE, sign: shopSign('花', '花束・鉢植え 深夜まで', ['#1f7a3c', '#ffffff', '#ffe27a']), glow: 1.3,
    fit: (side) => {
      // 一層比一層高的花桶，最前面一排放到人行道上。
      for (const [y, z, tall, seed] of [[5.4, -6.6, 3.2, 569], [3, -4.4, 3, 571], [1.2, -2, 2.6, 577]] as const) {
        card(side, [WIDE / 2, y, z], [18.6, tall], flowers(seed, 13), { glow: 1.15, px: 12 });
        side.parts.inside.push(item(0.6, 19, 0, y - tall / 2, z - 1, z + 0.02, 0x6a5a48));
      }
      card(side, [WIDE / 2, 1.1, 1.7], [15.6, 2.2], flowers(587, 11), { glow: 0.95, px: 12 });
      for (let bay = 0; bay < 12; bay += 1) {
        side.parts.matte.push(strip((bay * WIDE) / 12, ((bay + 1) * WIDE) / 12, [[3.4, 7.7], [0.2, 9.1]], bay % 2 === 0 ? 0x2f8a48 : 0xe8e8dc));
      }
      people(side, backs(593, [0.7]), -0.8);
    },
  },
  {
    ...WHITE, sign: shopSign('駅 南口', '改札は 正面', ['#f4f8f8', '#123a6a', '#2f9a4a']), glow: 1.75,
    fit: (side) => {
      // 走道一直通到裡面的驗票口：天花板三排燈，地上是反光。
      card(side, [WIDE / 2, 4.6, -25.8], [WIDE, 8.8], gates, { glow: 1.25, px: 13 });
      for (const x of [3.4, 9.8, 16.2]) {
        ledLine(side, [x - 0.2, x + 0.2, 8.9, 9], -0.6, [3.8, 3.9, 3.7]);
      }
      for (const [x, paint] of [[0.12, plate('きっぷ', '#2f9a4a', '#ffffff')], [WIDE - 0.12, plate('待合室', '#123a6a', '#ffffff')]] as const) {
        card(side, [x, 5.6, -7], [6, 2.4], paint, { glow: 1.1, px: 12, facingDeg: x < 5 ? 90 : 270 });
      }
      people(side, QUEUE, -5.4);
      people(side, backs(599, [0.34, 0.5]), -14);
    },
  },
  {
    ...WHITE, sign: shopSign('金券', '高価買取・格安販売', ['#ffe01e', '#d8180f', '#16181c']), glow: 1.6,
    fit: (side) => {
      card(side, [6.6, 4.6, -0.5], [12.4, 7], tickets, { glow: 1.25, px: 16 });
      side.parts.trim.push(only(block(0.2, 13, 0, 1, -1, -0.3, 0xd8180f), 'front', 'up'));
      side.parts.inside.push(...counter([13.4, 19.2], [-3, -1.6], 3.4, 0xd8180f, 0xf0ead8));
      for (const [index, word] of ['商品券', '乗車券'].entries()) {
        card(side, [14.9 + index * 2.8, 7.6, -0.5], [2.4, 1.7], priceCard(word, '買取中'), { glow: 1.2, px: 24 });
      }
      people(side, backs(601, [0.8]), 0.8);
    },
  },
  {
    ...WARM, light: [1.6, 0.98, 0.52], sign: shopSign('串焼き', '炭火・一本 90円', ['#1c120c', '#ff8a2a', '#ffe0a0'], 'mincho'), glow: 1.9,
    fit: (side) => {
      card(side, [WIDE / 2, 5, -7.8], [18.4, 7.4], bottles, { glow: 1.05, px: 13 });
      side.parts.inside.push(...counter([1.6, 18], [-4.4, -3], 3.6, 0x5a3018, 0xc89050));
      for (const x of side.low ? [4, 10, 16] : [3, 5.4, 7.8, 10.2, 12.6, 15, 17.4]) {
        side.parts.inside.push(...stool(x, -1.8, 0xc83a1c, side.low));
      }
      for (let lamp = 0; lamp < 7; lamp += 1) {
        redLantern(side, [1.6 + lamp * 2.73, 9, 0.9], [0.72, 2.1], LANTERN, 1.9);
      }
      people(side, backs(607, [0.12, 0.24, 0.5, 0.64, 0.88]), -1.4);
    },
  },
  {
    ...WHITE, sign: shopSign('コインロッカー', '靴修理・合鍵', ['#1f5ac0', '#ffffff', '#ffe22e']), glow: 1.4,
    fit: (side) => {
      card(side, [6.4, 3.6, -1.4], [12, 7], lockers, { glow: 1.05, px: 12 });
      card(side, [15.4, 3.6, -5.4], [5.6, 4.6], pile('carton', 5, 7, 613), { glow: 1, px: 14 });
      side.parts.inside.push(...counter([13, 19], [-3.4, -2.2], 3.4, 0x2a5aa0, 0xe0dccc));
      for (const [x, body] of [[14.2, '#d8281a'], [17.6, '#f0f2f2']] as const) {
        card(side, [x, 3, 1.3], [3.1, 6], vending(body), { glow: 1.5, px: 18 });
        side.parts.trim.push(only(block(x - 1.6, x + 1.6, 0, 6.1, -1.1, 1.24, 0x9aa0a4), 'front', 'left', 'right', 'up'));
      }
    },
  },
  {
    ...WARM, sign: shopSign('おでん', '熱燗・茶めし', ['#f0dcae', '#6a1c10', '#3a2416'], 'mincho'), glow: 1.4,
    fit: (side) => {
      card(side, [WIDE / 2, 5, -7.8], [18.4, 7.4], sobaWall, { glow: 0.95, px: 13 });
      side.parts.inside.push(...counter([1, 18.6], [-3.8, -2.4], 3.5, 0x6a4424, 0xe0b878));
      hangNoren(side, [0.8, 14.6, 6.5, 8.9], 0.3, cloth('おでん', '#5a3018', '#ffe8c0'), 18);
      redLantern(side, [17, 8.9, 1], [1.3, 3.6], ODEN, 1.7);
      people(side, backs(617, [0.14, 0.42, 0.56, 0.78]), -1.5);
    },
  },
];

/** 橋下的整排：店、柱子、店門口的燈管、人行道最裡面的一條。 */
export function shops(build: Build): void {
  const { parts, faces, low } = build;
  const power = build.options.lampsLit ? 1 : 0.5;
  for (const [index, x] of COLUMNS.entries()) {
    const near = x > NEAR_X0 - 30 && x < NEAR_X1 + 30;
    // 鐵柱站在水泥墩上；店與店之間的牆從柱子往裡面去。
    parts.trim.push(
      only(block(x - 1.25, x + 1.25, 0, 3.2, FRONT - 1.4, FRONT + 1.2, 0x8a8a84), 'front', 'left', 'right', 'up'),
      only(block(x - 0.75, x + 0.75, 3.2, 15.5, FRONT - 1, FRONT + 0.8, 0x59696a), 'front', 'left', 'right'),
      only(block(x - 1.2, x + 1.2, 3.2, 15.5, FRONT - 1.4, FRONT - 0.2, 0x4a4844), 'front'),
      ...(near && !low ? [only(block(x - 1.9, x + 1.9, 13.9, 14.6, FRONT - 0.6, FRONT + 1.2, 0x59696a), 'front', 'left', 'right', 'down')] : []),
    );
    if (index === COLUMNS.length - 1) {
      break;
    }
    const x0 = x + 1.2;
    // 門楣上的水泥樑、天花板、人行道。
    parts.stucco.push(
      only(block(x0, x0 + WIDE, 12.9, 15.5, FRONT - 1, FRONT - 0.3, 0x5c5a56), 'front'),
      only(block(x - 0.01, x + 22.01, 0, PAVED, FRONT, FRONT + 3.05, 0x8d8a84), 'up'),
    );
    if (x < NEAR_X0 - 1 || x > NEAR_X1 - 1) {
      const size = [WIDE, 12.4] as const;
      faces.push({ size, shape: flat(size, [x0 + WIDE / 2, PAVED + 6.2, FRONT - 0.3]), paint: farBay(index), glow: 0.95, px: 12 });
      continue;
    }
    const shop = SHOPS[Math.round((x - NEAR_X0) / 22)];
    if (shop === undefined) {
      continue;
    }
    const station = shop === SHOPS[3];
    placed(build, 180, [x0, PAVED, FRONT], (side) => {
      const { colors, light, lamp } = shop;
      const [back, lamps] = station ? ([-26, [low ? 3 : 6, 2, 6]] as const) : ([-8, [1, 4, 3]] as const);
      shopRoom(side, { x0: 0, x1: WIDE, back, ceiling: 9.2, colors, light, lamps, lamp }, [face(0, WIDE, 0, 0.4, back + 0.1, 0x3a3634)]);
      shop.fit(side);
      wallSign(side, [0.1, WIDE - 0.1, 9.2, 12.4], [-0.4, 1.1], shop.sign, { glow: shop.glow, px: 13 });
    });
    // 橋底下照人行道的燈管。
    for (const at of low ? [x0 + WIDE / 2] : [x0 + 4.6, x0 + 15]) {
      ledLine(build, [at - 2, at + 2, 14.7, 14.95], FRONT + 0.7, [3.4 * power, 3.4 * power, 3 * power]);
    }
  }
  // 撐傘的人：等著過橫街的、在人行道上走的。
  for (const [x, z, wide, paint] of [
    [11, -146, 12, umbrellas(619, [0.2, 0.42, 0.72])], [49, -150, 26, umbrellas(631, [0.12, 0.38, 0.47, 0.8])], [101, -149, 26, umbrellas(641, [0.2, 0.6, 0.7])],
  ] as const) {
    const size = [wide, 7.4] as const;
    faces.push({ size, shape: flat(size, [x, PAVED + 3.7, z]), paint, glow: 0.8, cloth: true, px: 14 });
  }
  // 人行道上：串焼き門口疊起來的啤酒箱、花店的水桶、立著的牌子。
  if (!low) {
    for (const [x, y, color] of [[87.6, 0, 0xd8b020], [89.2, 0, 0xd8b020], [88.4, 1, 0xc83a1c]] as const) {
      parts.trim.push(only(block(x - 0.75, x + 0.75, PAVED + y, PAVED + y + 1, FRONT + 0.9, FRONT + 2, color), 'front', 'left', 'right', 'up'));
    }
  }
  for (const [x, paint] of [
    [-6.4, board(['酒', '#8a1a12', '#ffffff'], ['生 380円', 'おつまみ', '空席あり'], '#fff4dc', '#2a1410')],
    [66, board(['買取', '#d8180f', '#ffffff'], ['切符', '商品券', '即現金'], '#ffe83a', '#16181c')],
  ] as const) {
    card(build, [x, PAVED + 2.1, FRONT + 2], [2.2, 3.8], paint, { glow: 1.4, px: 18 });
    parts.trim.push(only(block(x - 1.15, x + 1.15, PAVED, PAVED + 4.1, FRONT + 1.2, FRONT + 1.95, 0x2a2624), 'front', 'left', 'right', 'up'));
  }
}
