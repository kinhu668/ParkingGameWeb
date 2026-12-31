// 「理容 ニューゆうひ」的店裡：白的日光燈、薄荷綠的瓷磚、鏡子前三張紅椅子、牆上的髮型圖與免許。停好車以後從大玻璃看得一清二楚。
// 單位是英尺；x 是關卡的 x，牆面在 z = 0，y = 0 是柏油。
import { Vector3 } from 'three';
import { dim } from './cinemaKit';
import { chunk } from './diningRoomKit';
import { fluorescent } from './interiorKit';
import { fillBox, flat, write, type SignPainter } from './japanSigns';
import { chamber, emptyRoom, furnish, quad, sheet, side, spread, type Room } from './nightSouthKit';
import { block, only, polygons, shade } from './partShapes';
import type { Spot } from './plazaStores';
import { clockDial, lathe, type ShowaShop } from './showaKit';
import { dayCalendar } from './showaSignKit';

const MINT = 0x9fc0ae;
const TUBE = [0.84, 0.92, 0.91] as const;

/** 鏡子裡的樣子：店的前面——天花板的燈管、窗外暗下來的街、紅椅子的背。每一面鏡子照到的地方差一點：shift 是往旁邊移多少。 */
const mirror = (shift: number): SignPainter => (pen, width, height) => {
  const fade = (from: number, to: number, stops: readonly string[]): void => {
    const wash = pen.createLinearGradient(0, height * from, 0, height * to);
    stops.forEach((color, index) => {
      wash.addColorStop(index / (stops.length - 1), color);
    });
    pen.fillStyle = wash;
  };
  fade(0, 1, ['#a9b0a0', '#8d9684', '#66756a']);
  pen.fillRect(0, 0, width, height);
  fillBox(pen, '#c3c8ba', 0, 0, width, height * 0.12);
  fillBox(pen, '#fbfff8', width * 0.08, height * 0.045, width * 0.46, height * 0.024);
  fillBox(pen, '#e6ece2', width * 0.6, height * 0.088, width * 0.28, height * 0.015);
  // 窗外：天邊的餘光、對街一高一低的屋頂、一扇亮著的窗。
  fade(0.22, 0.5, ['#a99a8c', '#a58570', '#7d6459']);
  pen.fillRect(0, height * 0.22, width, height * 0.42);
  for (const [x, y, wide, tone] of [[-0.3, 0.36, 0.5, '#4b4342'], [0.16, 0.3, 0.42, '#3f393a'], [0.55, 0.38, 0.4, '#514745'], [0.92, 0.33, 0.5, '#453d3d']] as const) {
    const left = width * (x + shift);
    pen.fillStyle = tone;
    pen.beginPath();
    pen.moveTo(left, height * 0.64);
    pen.lineTo(left, height * y);
    pen.lineTo(left + width * wide * 0.5, height * (y - 0.05));
    pen.lineTo(left + width * wide, height * y);
    pen.lineTo(left + width * wide, height * 0.64);
    pen.fill();
  }
  fillBox(pen, '#c39a62', width * (0.3 + shift), height * 0.4, width * 0.13, height * 0.05);
  fillBox(pen, '#8f7454', width * (0.66 + shift), height * 0.5, width * 0.2, height * 0.08);
  for (const x of [0.02, 0.36, 0.7, 1.04]) {
    fillBox(pen, '#414e51', width * (x + shift), height * 0.2, width * 0.028, height * 0.45);
  }
  for (const [y, high] of [[0.2, 0.02], [0.3, 0.012], [0.63, 0.03]] as const) {
    fillBox(pen, '#414e51', 0, height * y, width, height * high);
  }
  // 椅背與頭枕，兩邊是白的扶手。
  for (const x of [0.2, 0.71]) {
    fillBox(pen, '#c9c5b6', width * x, height * 0.86, width * 0.09, height * 0.045);
  }
  fade(0.56, 1, ['#8a3a30', '#5c2620']);
  pen.fillRect(width * 0.28, height * 0.66, width * 0.44, height * 0.34);
  pen.fillRect(width * 0.39, height * 0.56, width * 0.22, height * 0.075);
  fillBox(pen, 'rgba(255,190,170,0.28)', width * 0.3, height * 0.67, width * 0.05, height * 0.33);
  const shine = pen.createLinearGradient(0, height, width, 0);
  shine.addColorStop(0.42, 'rgba(255,255,255,0)');
  shine.addColorStop(0.5, 'rgba(255,255,255,0.12)');
  shine.addColorStop(0.62, 'rgba(255,255,255,0)');
  pen.fillStyle = shine;
  pen.fillRect(0, 0, width, height);
};
/** 貼在牆上的髮型圖：六個沒有五官的頭，頭髮各一種剪法。 */
const HAIRCUTS: SignPainter = (pen, width, height) => {
  fillBox(pen, '#e9e1cb', 0, 0, width, height);
  fillBox(pen, '#1f4a8a', 0, 0, width, height * 0.13);
  write(pen, '髪型見本', [width * 0.16, height * 0.02, width * 0.68, height * 0.09], { color: '#f3eee0' });
  const [wide, tall] = [width / 2, height * 0.285];
  for (const [index, [name, high, side, part]] of ([
    ['七三分け', 0.3, 0.2, 0.28], ['角刈り', 0.36, 0.06, 0], ['オールバック', 0.26, 0.16, 0], ['真ん中分け', 0.28, 0.24, 0.5], ['スポーツ刈り', 0.22, 0.08, 0],
    ['坊主', 0.12, 0.1, 0],
  ] as const).entries()) {
    const [x, y] = [wide * ((index % 2) + 0.5), height * 0.16 + tall * Math.floor(index / 2)];
    const radius = tall * 0.25;
    const dome = (color: string, top: number, grow: number, from: number): void => {
      pen.fillStyle = color;
      pen.beginPath();
      pen.ellipse(x, y + tall * 0.38, radius * grow, radius * top, 0, from, Math.PI * 2);
      pen.fill();
    };
    // 肩膀與脖子；頭髮只蓋上半個頭與鬢角，臉、額頭上的瀏海與分線。
    fillBox(pen, '#c8c4b4', x - radius * 1.5, y + tall * 0.64, radius * 3, tall * 0.13);
    fillBox(pen, '#cfa582', x - radius * 0.36, y + tall * 0.52, radius * 0.72, tall * 0.16);
    dome('#2a2320', 1.1 + high, 0.96 + side, Math.PI);
    fillBox(pen, '#2a2320', x - radius * (0.96 + side * 0.5), y + tall * 0.37, radius * (1.92 + side), tall * (0.02 + side * 0.3));
    dome('#dcb48f', 1.12, 0.84, 0);
    dome('#2a2320', 1.12, 0.84, Math.PI * 1.18);
    fillBox(pen, '#dcb48f', x - radius * 0.72, y + tall * (0.27 - high * 0.12), radius * 1.44, tall * 0.14);
    if (part > 0) {
      fillBox(pen, '#cfa582', x + radius * (part - 0.52) * 1.7, y + tall * 0.02, radius * 0.07, tall * 0.18);
    }
    write(pen, name, [x - wide * 0.42, y + tall * 0.79, wide * 0.84, tall * 0.15], { color: '#1d1a17', weight: 700 });
  }
};
/** 後牆上框著的一張風景：山、湖與紅葉。 */
const SCENERY: SignPainter = (pen, width, height) => {
  fillBox(pen, '#5e4029', 0, 0, width, height);
  fillBox(pen, '#e6dfcc', width * 0.05, height * 0.09, width * 0.9, height * 0.82);
  const [left, top, wide, high] = [width * 0.13, height * 0.2, width * 0.74, height * 0.6];
  const sky = pen.createLinearGradient(0, top, 0, top + high);
  sky.addColorStop(0, '#7fa3b4');
  sky.addColorStop(0.62, '#dccfae');
  sky.addColorStop(0.64, '#6f93a0');
  sky.addColorStop(1, '#4f7380');
  pen.fillStyle = sky;
  pen.fillRect(left, top, wide, high);
  for (const [color, points] of [
    ['#54707a', [[0, 0.62], [0.26, 0.24], [0.4, 0.4], [0.62, 0.14], [1, 0.62]]],
    ['#a24a2c', [[0, 1], [0, 0.66], [0.2, 0.58], [0.42, 0.76], [0.5, 1]]],
    ['#4d5a34', [[0.62, 1], [0.74, 0.7], [0.9, 0.56], [1, 0.62], [1, 1]]],
  ] as const) {
    pen.fillStyle = color;
    pen.beginPath();
    for (const [x, y] of points) {
      pen.lineTo(left + wide * x, top + high * y);
    }
    pen.fill();
  }
};
/** 鑲在框裡的理容師免許。 */
const LICENCE: SignPainter = (pen, width, height) => {
  fillBox(pen, '#5a3f28', 0, 0, width, height);
  fillBox(pen, '#ece5d0', width * 0.07, height * 0.1, width * 0.86, height * 0.8);
  write(pen, '免許証', [width * 0.3, height * 0.16, width * 0.4, height * 0.17], { color: '#1d1a17', font: 'mincho' });
  for (const [row, wide] of [0.62, 0.56, 0.6, 0.34].entries()) {
    fillBox(pen, 'rgba(50,44,38,0.55)', width * 0.18, height * (0.42 + row * 0.1), width * wide, height * 0.03);
  }
  fillBox(pen, '#b8322a', width * 0.68, height * 0.68, width * 0.13, height * 0.15);
};

/** 理髮椅：腳踏、電鍍的圓盤與油壓桿、紅皮的坐墊與椅背、白的扶手；面向後面的鏡子。 */
function barberChair({ solid, low }: Room, x: number, z: number): void {
  const [red, chrome, white] = [0xa03026, 0xa9adac, 0xdedacb];
  solid.push(
    lathe(low, [[1.05, 0], [1.05, 0.14], [0.5, 0.3], [0.32, 0.34], [0.3, 1.35]], x, 0.06, z, chrome, 12),
    chunk(x - 0.92, x + 0.92, 1.42, 1.86, z - 0.95, z + 0.75, red),
    ...[-1.12, 0.92].map((dx) => chunk(x + dx, x + dx + 0.2, 2.45, 2.64, z - 0.8, z + 0.75, white)),
    only(block(x - 0.86, x + 0.86, 1.86, 3.95, z + 0.62, z + 0.9, red), 'front', 'back', 'left', 'right', 'up'),
    only(block(x - 0.42, x + 0.42, 4.05, 4.55, z + 0.62, z + 0.84, shade(red, 0.9)), 'front', 'back', 'left', 'right', 'up', 'down'),
  );
  if (!low) {
    // 扶手的桿子、腳踏、皮面的壓線與椅背後面的電鍍邊。
    solid.push(
      ...[-1.08, 0.96].map((dx) => chunk(x + dx, x + dx + 0.12, 1.5, 2.45, z + 0.1, z + 0.3, chrome)),
      chunk(x - 0.72, x + 0.72, 0.62, 0.74, z - 2.1, z - 1.6, chrome),
      ...[2.4, 3.1].map((y) => sheet(x - 0.84, x + 0.84, y, y + 0.03, z + 0.915, shade(red, 0.6))),
      sheet(x - 0.06, x + 0.06, 3.95, 4.06, z + 0.8, chrome),
    );
  }
}

/** 從 x0 到 x1 的理髮廳。 */
export function salon(shop: ShowaShop, [x0, x1]: Spot): void {
  const { parts, faces, options, low } = shop;
  const room = emptyRoom(options, 4022);
  const { solid, lights: glow, power, rng } = room;
  const [back, front] = [-12.6, -0.44] as const;
  chamber(room, [x0, x1, 0.06, 9.2], [back, front], 0xa9a692, 0xb9bfab, 0xc6c9bc);
  // 地磚：綠白相間的格子。
  const tile = low ? 2.4 : 1.2;
  const [columns, ranks] = [Math.round((x1 - x0) / tile), Math.round((front - back) / tile)];
  const cells = Array.from({ length: columns * ranks }, (_, index) => [index % columns, Math.floor(index / columns)] as const);
  solid.push(polygons(cells.filter(([column, rank]) => (column + rank) % 2 === 0).map(([column, rank]) => {
    const [a, b] = [x0 + ((x1 - x0) * column) / columns, x0 + ((x1 - x0) * (column + 1)) / columns];
    const [c, d] = [front - ((front - back) * rank) / ranks, front - ((front - back) * (rank + 1)) / ranks];
    return [new Vector3(a, 0.08, c), new Vector3(b, 0.08, c), new Vector3(b, 0.08, d), new Vector3(a, 0.08, d)];
  }), 0x5d8a78));
  // 後牆：半截薄荷綠的瓷磚、檯子、三面白框的鏡子與臉盆。
  if (!low) {
    // 瓷磚的縫。
    const joints = [
      ...spread(x0, x1, 30).map((x) => quad(x - 0.012, x + 0.012, 0.1, 3.4, back + 0.045)),
      ...spread(0.1, 3.4, 5).map((y) => quad(x0, x1, y - 0.012, y + 0.012, back + 0.045)),
    ];
    solid.push(polygons(joints, shade(MINT, 0.72)));
  }
  solid.push(
    sheet(x0, x1, 0.08, 3.4, back + 0.03, MINT, 8, 2), sheet(x0, x1, 3.4, 3.52, back + 0.05, 0xe4e0d0),
    side(x1 - 0.03, back, front, 0.08, 3.4, MINT, 6, 2, -1), side(x0 + 0.03, back, front, 0.08, 3.4, MINT, 6, 2, 1),
  );
  solid.push(chunk(8.4, 22.6, 2.5, 2.72, back, back + 1.35, 0xe2ded0), chunk(8.6, 22.4, 0.1, 2.5, back, back + 1.05, 0x9db5a6));
  for (const x of [10.9, 15.5, 20.1]) {
    solid.push(
      sheet(x - 1.55, x + 1.55, 3.55, 7.35, back + 0.12, 0xe8e6da),
      lathe(low, [[0.42, 0], [0.62, 0.3], [0.66, 0.34], [0.54, 0.36], [0.4, 0.1]], x + 1.5, 2.72, back + 0.72, 0xf0eee4, 12),
    );
    const glass = [2.8, 3.5] as const;
    faces.push({ size: glass, shape: flat(glass, [x, 5.45, back + 0.15]), paint: mirror((x - 15.5) * 0.045), glow: 0.95, px: 64 });
    for (const [index, dx] of (low ? [-1.2, 0.5] : [-1.35, -1.1, -0.86, -0.3, 0.1, 0.42, 0.7]).entries()) {
      const tone = [0x3f7a5c, 0xc9b04a, 0xe6e2d6, 0xa8452e, 0x4a6a94][(index + Math.round(x)) % 5] ?? 0xe6e2d6;
      solid.push(lathe(low, [[0.09, 0], [0.09, 0.34], [0.035, 0.42], [0.035, 0.52]], x + dx, 2.72, back + 0.4 + 0.3 * rng(), tone, 6));
    }
    barberChair(room, x, back + 4.3);
  }
  // 西邊的牆，從街上斜斜看進來正對著它：免許、掛著的白衣、髮型圖。
  for (const [size, z, y, paint, px] of [[[1.7, 1.25], -4.5, 6.7, LICENCE, 56], [[2.5, 3.5], -9.3, 5.9, HAIRCUTS, 72]] as const) {
    faces.push({ size, shape: flat(size, [x0 + 0.06, y, z], 90), paint, glow: 0.9, px });
  }
  solid.push(
    side(x0 + 0.05, -7.6, -5.9, 6.5, 6.66, 0x7a5a3c, 1, 1, 1),
    ...[-7.25, -6.5].map((z, index) => side(x0 + 0.1, z - 0.36, z + 0.36, 3.7 + index * 0.5, 6.5, index === 0 ? 0xe4e2d8 : 0xbccfd2, 1, 2, 1)),
  );
  // 等的人坐的長椅、雜誌架、掛鐘、衣帽鉤與毛巾架。
  solid.push(
    chunk(x1 - 1.9, x1 - 0.1, 1.3, 1.55, -7.4, -1.6, 0x7a4a36),
    ...[-7.1, -2].map((z) => chunk(x1 - 1.8, x1 - 0.2, 0.1, 1.3, z, z + 0.16, 0x5a3a28)),
    side(x1 - 0.06, -7.4, -1.6, 1.9, 3.1, 0x7a4a36, 3, 1, -1),
  );
  solid.push(sheet(4.6, 7.8, 3.9, 7.4, back + 0.1, 0x7a5c3e), ...[3.84, 5.02, 6.2, 7.36].map((y) => chunk(4.55, 7.85, y, y + 0.08, back + 0.1, back + 0.85, 0x94734f)));
  for (const y of [3.92, 5.1, 6.28]) {
    for (const x of low ? [5.2] : [4.72, 5.76, 6.8]) {
      // 摺好的白毛巾，一疊幾條、每條的顏色差一點。
      const folds = low ? 1 : 2 + Math.floor(3 * rng());
      for (let fold = 0; fold < folds; fold += 1) {
        const high = low ? 0.74 : 0.21;
        const off = 0.05 * rng();
        solid.push(chunk(
          x + off, x + off + (low ? 1.9 : 0.86), y + fold * high, y + (fold + 0.93) * high, back + 0.12, back + 0.72 + off,
          shade(fold % 3 === 1 ? 0xc4d6da : 0xe6e2d6, 0.88 + 0.14 * rng()),
        ));
      }
    }
  }
  solid.push(...clockDial(low, [13.2, 8.35, back + 0.1], 0.54, 0x6a4a30));
  const [print, page, rates] = [[2.3, 1.35], [1.05, 1.6], [2.6, 1.1]] as const;
  faces.push(
    { size: print, shape: flat(print, [17.6, 8.3, back + 0.1]), paint: SCENERY, glow: 0.92, px: 56 },
    { size: page, shape: flat(page, [17.8, 5.9, back + 0.1]), paint: dayCalendar('四月', '6', '火曜日'), glow: 0.92, px: 56 },
  );
  faces.push({ size: rates, shape: flat(rates, [21, 8.3, back + 0.12]), glow: 0.95, px: 40, paint: (pen, width, height) => {
    fillBox(pen, '#efe9d6', 0, 0, width, height);
    write(pen, '調髪 三五〇円', [width * 0.06, height * 0.08, width * 0.88, height * 0.4], { color: '#1d1a17', weight: 700 });
    write(pen, '顔そり 一二〇円', [width * 0.06, height * 0.52, width * 0.88, height * 0.4], { color: '#1d1a17', weight: 700 });
  } });
  const tubes = [9.4, 14.4, 19.4] as const;
  for (const x of tubes) {
    glow.push(fluorescent(x, 9.05, -5.4, 4, dim([3.1, 3.3, 3.2], power)));
  }
  furnish(parts, room, tubes.map((x) => ({ at: [x, 8.8, -5.2], light: TUBE, reach: 5.6 })));
}
