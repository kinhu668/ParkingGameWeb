// 5-4 夜街西側兩間吃的：居酒屋 月のうら（木格子、瓦簷、燈籠、酒樽）與拉麵 ほし八（吧檯、暖簾、熱騰騰的黃光），
// 加上兩棟上樓的入口。x 從各棟左邊的牆角量起，正面在 z = 0。
import { GROCERY, face, item, plain, stocked, turned } from './interiorKit';
import { lanternPaint } from './japanKit';
import { fillBox, write, type Pen, type SignPainter } from './japanSigns';
import { placed, type Build } from './neonKit';
import { barrel, barrelPaint, board, card, counter, hangNoren, noren, plate, redLantern, shopRoom, standSign, stool } from './neonShop';
import { spread, tubes, wallSign } from './neonSigns';
import { MASSES } from './neonWestTowers';
import { block, only, shade, strip, type BoxFace } from './partShapes';
import { panel, tube, wall, type Opening } from './storefrontKit';

const [TIMBER, SLAT, PLASTER] = [0x2f1e13, 0x54351f, 0xa89878];
const OUTER: readonly BoxFace[] = ['front', 'left', 'right', 'up', 'down'];

/** 木格子：一根一根直的細木條，中間兩道橫的。 */
function lattice({ parts, low }: Build, [x0, x1, y0, y1]: Opening, z: number): void {
  const count = Math.round((x1 - x0) / (low ? 0.84 : 0.42));
  for (let index = 0; index <= count; index += 1) {
    const x = x0 + ((x1 - x0) * index) / count;
    parts.trim.push(only(block(x - 0.07, x + 0.07, y0, y1, z - 0.16, z, SLAT), 'front', ...(low ? [] : (['left', 'right'] as const))));
  }
  for (const y of [y0 + 0.1, (y0 + y1) / 2, y1 - 0.1]) {
    parts.trim.push(only(block(x0, x1, y - 0.1, y + 0.1, z - 0.2, z + 0.03, shade(SLAT, 0.8)), 'front', 'up', 'down'));
  }
}

/** 一彎月亮：大圓減去偏一邊的小圓。 */
function crescent(pen: Pen, x: number, y: number, radius: number, color: string, behind: string): void {
  for (const [cx, r, tone] of [[x, radius, color], [x + radius * 0.42, radius * 0.86, behind]] as const) {
    pen.fillStyle = tone;
    pen.beginPath();
    pen.arc(cx, y - (tone === behind ? radius * 0.16 : 0), r, 0, Math.PI * 2);
    pen.fill();
  }
}
const izakayaName: SignPainter = (pen, w, h) => {
  fillBox(pen, '#5e1712', 0, 0, w, h);
  for (let grain = 0; grain < 9; grain += 1) {
    fillBox(pen, 'rgba(0,0,0,.13)', 0, h * (0.06 + grain * 0.11), w, h * 0.02);
  }
  fillBox(pen, '#f3dfb0', w * 0.035, h * 0.16, w * 0.17, h * 0.68);
  write(pen, '居酒屋', [w * 0.045, h * 0.2, w * 0.15, h * 0.6], { color: '#5e1712', font: 'mincho' });
  crescent(pen, w * 0.3, h * 0.5, h * 0.3, '#ffd98a', '#5e1712');
  spread(pen, '月のうら', [w * 0.38, h * 0.08, w * 0.58, h * 0.84], { color: '#ffe6b4', font: 'mincho', outline: '#ffe6b4', outlineWidth: 0.03 });
  tubes(pen, w, h);
};
const izakayaMenu = board(['生ビール', '#a81a14', '#fff0cc'], ['一杯 480円', '焼き鳥 160円', 'おでん 320円', '刺身 780円', '宴会 受付中'], '#f4e8cc', '#1d1410');
/** 牆上一張一張的手寫菜單。 */
const slips: SignPainter = (pen, w, h) => {
  const words = ['枝豆', '冷奴', '唐揚げ', 'もつ煮', '焼き魚', 'お新香', '熱燗', '梅酒', '煮込み', 'たこわさ'];
  words.forEach((word, index) => {
    const x = (index / words.length) * w;
    fillBox(pen, index % 3 === 1 ? '#fff6dc' : '#efe0b8', x, h * 0.02 * (index % 2), (w / words.length) * 0.84, h * 0.96);
    write(pen, word, [x + w * 0.012, h * 0.08, (w / words.length) * 0.62, h * 0.82], { color: index % 4 === 2 ? '#b0201a' : '#241812', vertical: true, font: 'mincho' });
  });
};
const pubLantern = lanternPaint('居酒屋', '#d8301c', '#1a0c08');

/** 上二樓的樓梯：從人行道直接往上，牆上一條扶手。 */
function stairSlot(build: Build, [x0, x1]: readonly [number, number], height: number): void {
  const steps = build.low ? 5 : 11;
  const [depth, rise] = [11, 7.6];
  // 比牆上的洞大一點，藏在洞的側面後面：同一個平面會閃。
  shopRoom(build, { x0: x0 - 0.02, x1: x1 + 0.02, back: -depth, ceiling: height + 0.02, colors: [0x6a645a, 0xc8bda2, 0xd8d2c2], light: [1.05, 0.86, 0.6], lamps: [2, 1, 1.6], lamp: [3, 2.5, 1.7] }, [
    ...Array.from({ length: steps }, (_, step) => {
      const [y, z] = [(rise * (step + 1)) / steps, -1 - ((depth - 1) * step) / steps];
      return item(x0, x1, y - rise / steps, y, z - (depth - 1) / steps, z, step % 2 === 0 ? 0x8d877a : 0x837d70);
    }),
    face(x0, x1, 0, 0.1, -0.9, 0xd8b030),
  ]);
}

export function izakaya(build: Build): void {
  const [{ x0, x1 }, storey] = [MASSES.izakaya, 14.4];
  placed(build, 180, [x0, 0, 0], (side) => {
    const { parts, low } = side;
    const wide = x1 - x0;
    const [door, left, right] = [[10.8, 15.4], [5, 10.4], [15.8, 20.2]] as const;
    parts.stucco.push(wall([0, wide, 0, storey], 0, PLASTER, [[0.8, 4.2, 0, 8.4], [5, 20.2, 0, 8.3]], 0.8));
    for (const x of [0.4, 4.6, 10.6, 15.6, 20.6, wide - 0.4]) {
      parts.trim.push(only(block(x - 0.25, x + 0.25, 0, 9.4, -0.3, 0.24, TIMBER), ...OUTER));
    }
    parts.trim.push(only(block(0, wide, 8.35, 8.85, 0, 0.3, TIMBER), ...OUTER));
    // 店裡：後面的酒架、吧檯、圓椅、一排紙片菜單。
    shopRoom(side, { x0: 4.8, x1: 20.4, back: -12, ceiling: 8.9, colors: [0x6b4a32, 0xb48a58, 0x7a5a3c], light: [1.5, 0.95, 0.5], lamps: [2, 4, 0.7], lamp: [4, 2.5, 1.1] }, [
      stocked([5.4, -11.6], [19.8, -11.6], 3.6, 3, GROCERY + 1, 0.2),
      ...counter([6, 19.6], [-8.6, -6.8], 3.5, 0x6d4326, 0x9a6a3c),
      ...[7, 9.2, 11.4, 13.6, 15.8, 18].flatMap((x) => stool(x, -5.6, 0x8a2a20, low)),
      ...[8, 12.4, 17].flatMap((x) => [plain(tube(0.34, 0.24, 0.5, x, 3.5, -7.6, 0xd8cbb0, 7)), plain(tube(0.12, 0.2, 0.95, x + 1.1, 3.5, -7.9, 0x33503a, 6))]),
      item(5, 7.4, 0, 1.5, -3.4, -1.4, 0xd0a020),
      item(5, 7.4, 1.5, 3, -3.4, -1.4, 0xb8301e),
    ]);
    card(side, [12.6, 7.5, -8.7], [13, 1.5], slips, { glow: 1.1, px: 44 });
    // 左右的窗：下面是木板，上面是格子；門是兩扇格子拉門。
    for (const [a, b] of [left, right]) {
      parts.trim.push(only(block(a, b, 0, 2.3, -0.5, -0.1, shade(TIMBER, 1.25)), 'front', 'up'));
      for (let x = a + 0.7; !low && x < b; x += 0.7) {
        parts.trim.push(only(block(x - 0.03, x + 0.03, 0, 2.3, -0.1, -0.05, shade(TIMBER, 0.7)), 'front', 'left', 'right'));
      }
      lattice(side, [a, b, 2.3, 8.3], -0.12);
      parts.glass.push(panel(a, b, 2.3, 8.3, -0.6, 0xffffff));
    }
    const middle = (door[0] + door[1]) / 2;
    for (const [a, b, z] of [[door[0], middle + 0.1, -0.4], [middle - 0.1, door[1], -0.2]] as const) {
      parts.trim.push(
        ...[a + 0.12, b - 0.12].map((x) => only(block(x - 0.12, x + 0.12, 0, 7, z - 0.12, z, SLAT), 'front', 'left', 'right')),
        only(block(a, b, 0, 1.5, z - 0.12, z - 0.02, SLAT), 'front'), only(block(a, b, 6.8, 7, z - 0.12, z, SLAT), 'front', 'down'),
        ...(low ? [] : [2.9, 4.2, 5.5].map((y) => only(block(a, b, y - 0.05, y + 0.05, z - 0.1, z - 0.02, SLAT), 'front', 'up', 'down'))),
      );
      parts.glass.push(panel(a, b, 1.5, 6.8, z - 0.08, 0xffffff));
    }
    hangNoren(side, [door[0] - 0.1, door[1] + 0.1, 5.9, 8], 0.42, noren('月のうら', '#1c2c56', '#f2e6cc'));
    stairSlot(side, [0.8, 4.2], 8.4);
    card(side, [2.5, 7.75, -0.1], [3.2, 0.95], plate('二階席', '#1c1512', '#ffd98a', 'mincho'), { glow: 1.3, px: 40 });
    // 酒樽靠牆疊三層。
    parts.trim.push(only(block(20.9, wide - 0.6, 0, 8.3, 0, 0.08, shade(TIMBER, 1.5)), 'front'));
    [barrelPaint('酒', '#1a1a1a', '#f4ecd8'), barrelPaint('祝', '#c01c14', '#f4ecd8'), barrelPaint('月', '#f4ecd8', '#1c3a7a')].forEach((paint, tier) => {
      for (const x of [22, 24.1]) {
        barrel(side, [x, 0.1 + tier * 1.92, 1.2], paint);
      }
    });
    // 瓦簷：斜的屋面、一道一道的瓦、簷口的木板。
    const [slope, eave] = [[[0.05, 10.5], [2.9, 9.45]], 9.2] as const;
    parts.enamel.push(strip(4.4, wide - 0.2, [slope[1], slope[0]], 0x2b3036));
    for (let x = 4.75; x < wide - 0.3; x += low ? 2.4 : 0.8) {
      parts.enamel.push(only(block(x - 0.13, x + 0.13, -0.06, 0.1, 0, 3.04, 0x363c43), 'up', 'left', 'right', 'front').rotateX(0.353).translate(0, 10.52, 0.03));
    }
    parts.trim.push(
      only(block(4.4, wide - 0.2, eave, 9.5, 2.72, 2.88, TIMBER), 'front', 'left', 'right', 'down', 'back'),
      only(block(4.4, wide - 0.2, 9.4, 9.45, 0, 2.72, 0x6b4a2e), 'down'),
      ...(low ? [] : Array.from({ length: 11 }, (_, index) => only(block(5 + index * 2 - 0.09, 5 + index * 2 + 0.09, 9.2, 9.4, 0, 2.72, TIMBER), 'down', 'left', 'right'))),
    );
    for (const x of [6.2, 8.2, 10.2, 16.2, 18.2, 20.2]) {
      redLantern(side, [x, 9.2, 2.2], [0.6, 1.6], pubLantern, 1.7);
    }
    wallSign(side, [4.6, wide - 0.5, 10.9, 14.1], [0, 0.55], izakayaName, { glow: 1.5, px: 34, frame: 0x24150d });
    standSign(side, 18, 0.7, [1.95, 3.9], izakayaMenu, 1.35);
  });
}

// ── 拉麵 ─────────────────────────────────────────────────────────────────

const ramenName: SignPainter = (pen, w, h) => {
  fillBox(pen, '#c81e14', 0, 0, w, h);
  fillBox(pen, '#ffdf7a', 0, h * 0.05, w, h * 0.035);
  fillBox(pen, '#ffdf7a', 0, h * 0.915, w, h * 0.035);
  spread(pen, 'ラーメン', [w * 0.025, h * 0.14, w * 0.42, h * 0.72], { color: '#fff3d0', outline: '#5a0a06' });
  // 店徽：一顆星，裡面一個八。
  pen.fillStyle = '#ffdf7a';
  pen.beginPath();
  for (let tip = 0; tip < 10; tip += 1) {
    const [angle, radius] = [(tip * Math.PI) / 5 - Math.PI / 2, h * (tip % 2 === 0 ? 0.4 : 0.2)];
    pen.lineTo(w * 0.53 + radius * Math.cos(angle), h * 0.52 + radius * Math.sin(angle));
  }
  pen.fill();
  write(pen, '八', [w * 0.5, h * 0.36, w * 0.06, h * 0.34], { color: '#c81e14' });
  spread(pen, 'ほし八', [w * 0.61, h * 0.12, w * 0.36, h * 0.76], { color: '#ffe48a', font: 'mincho', outline: '#5a0a06' });
  tubes(pen, w, h);
};
const ramenMenu: SignPainter = (pen, w, h) => {
  const dishes = ['醤油 750円', '味噌 850円', '塩 780円', 'つけ麺 900円', '餃子 380円', '半炒飯 350円', '煮玉子 120円', '替玉 130円'];
  dishes.forEach((dish, index) => {
    const [x, wide] = [(index / dishes.length) * w, w / dishes.length];
    fillBox(pen, index % 2 === 0 ? '#ffe9a8' : '#fff8e2', x, 0, wide * 0.94, h);
    const [name = '', price = ''] = dish.split(' ');
    write(pen, name, [x + wide * 0.06, h * 0.06, wide * 0.8, h * 0.5], { color: '#1c1410' });
    write(pen, price, [x + wide * 0.06, h * 0.58, wide * 0.8, h * 0.36], { color: '#c81e14' });
  });
};
/** 樓層牌：一層一條，每一家自己的顏色；樓層與外面的袖看板一樣（neonWestTowers.ts 的 ramen）。 */
const directory: SignPainter = (pen, w, h) => {
  const floors = [
    ['8F', '質 買取', '#c8182e'], ['7F', '英会話', '#e4501c'], ['6F', '占い', '#5a1f9a'], ['5F', '美容室', '#7a2a4a'], ['4F', '焼肉', '#8a2410'],
    ['3F', '漫画喫茶', '#e86a10'], ['2F', '漫画喫茶', '#e86a10'], ['1F', 'ラーメン', '#c01c14'], ['B1', 'BAR 月', '#0c1130'],
  ] as const;
  fillBox(pen, '#1b1d20', 0, 0, w, h);
  floors.forEach(([level, name, color], index) => {
    const y = ((index + 0.06) / floors.length) * h;
    fillBox(pen, color, w * 0.04, y, w * 0.92, (h / floors.length) * 0.88);
    write(pen, level, [w * 0.07, y + h * 0.012, w * 0.2, (h / floors.length) * 0.7], { color: '#ffe48a' });
    write(pen, name, [w * 0.32, y + h * 0.012, w * 0.6, (h / floors.length) * 0.7], { color: '#ffffff' });
  });
};
/** 廚房後面的牆：白磁磚、掛著的杓子與鍋鏟、碗架、時鐘、一排色紙。 */
const kitchen: SignPainter = (pen, w, h) => {
  fillBox(pen, '#cfc9b6', 0, 0, w, h);
  for (let line = 0; line < 50; line += 1) {
    fillBox(pen, 'rgba(90,80,64,.28)', (line / 50) * w, 0, 1, h);
    fillBox(pen, 'rgba(90,80,64,.28)', 0, (line / 18) * h, w, 1);
  }
  const wood = '#7a5230';
  for (const [y, from, to] of [[0.62, 0.02, 0.46], [0.36, 0.02, 0.46], [0.5, 0.56, 0.98]] as const) {
    fillBox(pen, wood, from * w, y * h, (to - from) * w, h * 0.035);
    for (let bowl = from + 0.012; bowl < to - 0.03; bowl += 0.045) {
      const deep = h * (0.08 + 0.05 * ((bowl * 100) % 2));
      fillBox(pen, Math.round(bowl * 90) % 3 === 0 ? '#b8301e' : '#f4efe2', bowl * w, y * h - deep, w * 0.036, deep);
    }
  }
  for (let tool = 0; tool < 9; tool += 1) {
    fillBox(pen, '#83888a', (0.58 + tool * 0.042) * w, h * 0.58, w * 0.006, h * (0.16 + 0.04 * (tool % 3)));
    fillBox(pen, '#9da2a4', (0.574 + tool * 0.042) * w, h * (0.73 + 0.04 * (tool % 3)), w * 0.02, h * 0.06);
  }
  // 色紙：來過的客人簽的名。
  for (let board = 0; board < 8; board += 1) {
    const x = (0.05 + board * 0.052) * w;
    fillBox(pen, '#fbf8ee', x, h * 0.05, w * 0.044, h * 0.15);
    pen.strokeStyle = '#1c1c22';
    pen.lineWidth = 1;
    pen.beginPath();
    pen.moveTo(x + w * 0.008, h * (0.1 + 0.02 * (board % 3)));
    pen.bezierCurveTo(x + w * 0.02, h * 0.02, x + w * 0.02, h * 0.2, x + w * 0.036, h * 0.1);
    pen.stroke();
  }
  pen.fillStyle = '#ffffff';
  pen.beginPath();
  pen.arc(w * 0.62, h * 0.18, h * 0.1, 0, Math.PI * 2);
  pen.fill();
  [pen.strokeStyle, pen.lineWidth] = ['#22262a', Math.max(1, h * 0.012)];
  pen.stroke();
  pen.beginPath();
  pen.moveTo(w * 0.62, h * 0.18);
  pen.lineTo(w * 0.62, h * 0.11);
  pen.moveTo(w * 0.62, h * 0.18);
  pen.lineTo(w * 0.634, h * 0.2);
  pen.stroke();
};
const starLantern = lanternPaint('ラーメン', '#e03a1e', '#fff3d0');

/** 樓上那幾家的入口：石板地、電梯、信箱、樓層牌。 */
function liftHall(side: Build, [x0, x1]: readonly [number, number], height: number): void {
  const { parts, low } = side;
  const lift = x0 + (x1 - x0) * 0.58;
  const hall = {
    x0: x0 - 0.2, x1: x1 + 0.2, back: -9, ceiling: height + 0.2,
    colors: [0x7d7a72, 0xc9c2b2, 0xdad6cc], light: [1.05, 1, 0.86], lamps: [2, 1, 2.4], lamp: [2.8, 2.7, 2.3],
  } as const;
  shopRoom(side, hall, [
    face(lift - 1.75, lift + 1.75, 0, 7.4, -8.96, 0x55585a),
    ...[-0.77, 0.77].map((x) => face(lift + x - 0.75, lift + x + 0.75, 0, 7.1, -8.93, 0xb9bdbe)),
    face(lift + 1.95, lift + 2.15, 3.3, 3.9, -8.9, 0xffc060),
    ...Array.from({ length: low ? 0 : 12 }, (_, box) => {
      const [left, bottom] = [x0 + 0.1 + (box % 3) * 0.5, 2.8 + Math.floor(box / 3) * 0.62];
      return face(left, left + 0.44, bottom, bottom + 0.54, -8.94, 0x9aa0a0);
    }),
  ]);
  parts.trim.push(only(block(x0, x1, height - 1.1, height - 0.95, -0.6, -0.4, 0x3a342e), 'front', 'down'));
  card(side, [x0 + 1.05, 4.9, 0.12], [1.9, 5.4], directory, { glow: 1.25, px: 36 });
  parts.trim.push(only(block(x0 + 0.02, x0 + 2.08, 2.1, 7.7, 0, 0.09, 0x2a2d30), ...OUTER));
}

export function ramen(build: Build): void {
  const [{ x0, x1 }, storey] = [MASSES.ramen, 14.4];
  placed(build, 180, [x0, 0, 0], (side) => {
    const { parts, low } = side;
    const wide = x1 - x0;
    const [LACQUER, STEEL] = [0x8a1d14, 0xb4b8ba];
    parts.brick.push(wall([0, wide, 0, storey], 0, 0x525c65, [[1.2, 17.4, 0, 9.3], [18.7, 24.5, 0, 9.3]], 0.9));
    shopRoom(side, { x0: 1, x1: 17.6, back: -14, ceiling: 9.6, colors: [0x8a5a44, 0xe0d6bc, 0xd8d2c0], light: [1.5, 1.14, 0.72], lamps: [2, 3, 2.8], lamp: [3.4, 2.7, 1.7] }, [
      ...counter([3.4, 17.4], [-7, -5.2], 3.5, 0xa8281a, 0xc89058),
      ...[4.6, 6.6, 8.6, 10.6, 12.6, 14.6, 16.5].flatMap((x) => stool(x, -4, 0xb8281c, low)),
      // 廚房：不鏽鋼的檯面、大湯鍋、抽油煙機、疊起來的碗。
      item(3, 17.4, 0, 2.95, -13.4, -10.8, STEEL),
      item(3.4, 9.6, 7.6, 9.4, -13.8, -10.6, 0xa9adaf),
      ...[5, 8, 11].flatMap((x) => [plain(tube(0.85, 0.85, 1.5, x, 2.95, -12, 0x9ea3a5, 10)), item(x - 0.08, x + 0.08, 4.4, 5.6, -12.1, -11.9, 0xd8d4c8)]),
      ...(low ? [] : [13.4, 14.5, 15.6]).map((x, index) => {
        const tall = 4 + 0.3 * index;
        return turned([[0.3, 2.95], [0.5, tall - 0.7], [0.52, tall], [0, tall]], x, -11.6, index === 1 ? 0xc8301e : 0xf2ece0, 9);
      }),
      ...(low ? [] : [5.4, 7.6, 9.8, 13.6, 15.8]).map((x) => turned([[0.22, 3.5], [0.42, 3.8], [0.4, 3.82], [0, 3.72]], x, -5.9, 0xc8301e, 9)),
      ...[6.5, 12, 15].map((x) => item(x - 0.4, x + 0.4, 3.5, 3.95, -6.9, -6.5, 0x3a2a1e)),
    ]);
    card(side, [9.3, 6.2, -13.9], [16.2, 6.4], kitchen, { glow: 0.95, px: 27 });
    card(side, [10.4, 8.4, -5.1], [13.4, 1.6], ramenMenu, { glow: 1.25, px: 40 });
    // 門與窗：紅漆的框，窗台下貼磚。
    parts.enamel.push(only(block(6.6, 17.4, 0, 2.1, -0.6, -0.1, 0x6e2a1e), 'front', 'up'));
    for (const x of [1.35, 3.8, 6.3, 6.75, 10.3, 13.85, 17.25]) {
      parts.trim.push(only(block(x - 0.15, x + 0.15, x > 6.5 ? 2.1 : 0, 9.3, -0.5, -0.1, LACQUER), 'front', 'left', 'right'));
    }
    for (const [a, b, y] of [[1.2, 17.4, 7.2], [1.2, 17.4, 9.15], [6.6, 17.4, 2.2], [1.2, 6.5, 0.1]] as const) {
      parts.trim.push(only(block(a, b, y - 0.15, y + 0.15, -0.48, -0.08, LACQUER), 'front', 'up', 'down'));
    }
    parts.glass.push(panel(1.2, 6.5, 0, 9.3, -0.3, 0xffffff), panel(6.6, 17.4, 2.1, 9.3, -0.3, 0xffffff));
    hangNoren(side, [1.6, 6.1, 5.6, 7.6], 0.4, noren('ラーメン', '#b41a12', '#fff0cc'));
    for (const x of [3.6, 6.6, 9.6, 12.6, 15.6]) {
      redLantern(side, [x, 9.75, 1.5], [0.62, 1.75], starLantern, 1.6);
    }
    parts.trim.push(only(block(1, 17.8, 9.74, 9.9, 0, 1.75, 0x3a1a14), 'front', 'left', 'right', 'down', 'up'));
    wallSign(side, [0.4, 18, 9.9, 13.9], [0, 0.95], ramenName, { glow: 1.6, px: 36 });
    standSign(side, 8.4, 0.7, [1.95, 3.8], board(['特製', '#c81e14', '#ffe48a'], ['チャーシュー', '麺 1,050円', '大盛り無料', '深夜三時まで'], '#ffe9a8', '#1c1410'), 1.3);
    liftHall(side, [18.7, 24.5], 9.3);
    card(side, [21.6, 10.6, 0.3], [5.6, 1.5], plate('上の階 入口', '#1b1d20', '#ffffff'), { glow: 1.2, px: 36 });
    parts.trim.push(only(block(18.7, 24.5, 9.8, 11.4, 0, 0.27, 0x2a2d30), ...OUTER));
  });
}
