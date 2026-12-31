// 5-3 昭和商店街南側：「大眾食堂」。深色木造兩層樓，瓦庇上立著大招牌，底下掛著三盞紅燈籠與紅暖簾；拉門開著，看得到裡面的桌椅與貼滿牆的菜單。
// 右邊一格玻璃櫥窗擺著蠟做的菜，正對著玩家的停車格。單位是英尺；正面朝 +Z（北），x 往西，牆面在 z = 0，y = 0 是柏油。
import type { BufferGeometry } from 'three';
import type { LightPanel } from '../render/lightBake';
import { turned } from './alleyKit';
import { timber } from './backyardHouses';
import { dim } from './cinemaKit';
import { tiled } from './diningKit';
import { chunk, counter, stacked } from './diningRoomKit';
import { shrub } from './foliage';
import { fluorescent, type Rgb } from './interiorKit';
import { lantern, lanternPaint } from './japanKit';
import { flat } from './japanSigns';
import { chamber, emptyRoom, furnish, pendant, quad, sheet, spread, type Room } from './nightSouthKit';
import { bar, block, only, shade, type Point } from './partShapes';
import type { Spot } from './plazaStores';
import { roundClock } from './showaClocks';
import { groundFrame, houseBlock, innerFrame, innerSides, showWindow, timberShell, transom, type TimberHouse } from './showaHouseKit';
import { lathe, lattice, planks, reedBlind, shadeLamp, signBoard, slidingDoors, type ShowaHouse, type ShowaShop } from './showaKit';
import { tiledPent } from './showaRoofKit';
import { board, dayCalendar, enamelPlate, hung, norenPaint, paperStrip, priceTag, reedPaint } from './showaSignKit';
import { panel, type Opening } from './storefrontKit';

const [X0, X1] = [-28, -2.2] as const;
const FRAME = 0x432e1f;
const BOARDS = 0x5f452f;
const HOUSE: TimberHouse = {
  // 簷口夠高，三角旗的繩子綁在簷下的牆上。
  x: [X0, X1], depth: 32, eave: 20.95, tone: 0x5c6164, clad: 'boards', color: BOARDS, from: 10.7, frame: FRAME,
  // 窗與窗中間留給鈴蘭燈（x = −14）與接戶線（−20.9、−12.1）。
  windows: [
    { hole: [-27, -22.4, 14.4, 18.5], life: 'paper', leaves: 2, rail: 1.1, bright: 1 },
    { hole: [-19.8, -15.2, 14.4, 18.5], life: 'paper', leaves: 2, rail: 1.1, bright: 0.85 },
    { hole: [-11, -3.9, 14.4, 18.5], life: 'curtain', leaves: 4, rail: 1.1, bright: 0.9 },
  ],
};
/** 一樓的三間：格子窗、門口、擺著菜的櫥窗。 */
const WINDOW: Spot = [-27.55, -20.2];
const DOOR: Spot = [-19.75, -9.95];
const SHOW: Opening = [-9.5, -2.65, 2.5, 6.75];
const LAMP: Rgb = [1.02, 0.66, 0.31];
const LANTERNS = [-18.5, -14.8, -11.1] as const;
/** 照著招牌的笠燈：在兩段欄杆中間。 */
const LAMPS = [-21.1, -12.5] as const;

const SIGN = board({
  text: '大衆食堂', ground: '#eddcb0', ink: '#8a2f1c', wide: 0.44, from: 0.18, small: [['そば・丼物', 0.03, 0.13], ['定食・一品料理', 0.71, 0.23]], line: '#8a2f1c', seed: 221,
});
// 左右兩幅空著，字才不會被布縫切開。
const NOREN = norenPaint('　めし　', '#a8322a', '#f6eee0', 4);
const PAPER = lanternPaint('めし', '#d8321f', '#fff4d8');
const TAGS = [
  priceTag('カレーライス', '八十円'), priceTag('オムライス', '百円'), priceTag('カツ丼', '百二十円'), priceTag('中華そば', '五十円'), priceTag('天ぷらそば', '九十円'),
  priceTag('ナポリタン', '九十円'), priceTag('ソーダ水', '四十円'), priceTag('プリン', '五十円'),
] as const;

/** 蠟做的菜：一個碗或盤子，加上裡面的東西；杯子立著，盤子與碗斜斜地靠著，從街上看得到裡面。 */
function dish({ solid, low }: Room, [x, y, z]: Point, kind: number): void {
  const [size, lean] = kind < 6 ? [1.3, 0.72] : [1.25, 0];
  const put = (piece: BufferGeometry): void => {
    solid.push(piece.scale(size, size, size).rotateX(lean).translate(x, y + (lean > 0 ? 0.42 : 0), z));
  };
  const round = (outline: readonly Spot[], color: number, dx = 0): void => {
    put(lathe(low, outline, dx, 0, 0, color, 12));
  };
  const strip = (dx: number, wide: number, dy: number, dz: number, color: number): void => {
    put(chunk(dx - wide / 2, dx + wide / 2, dy, dy + 0.06, dz - 0.09, dz + 0.09, color));
  };
  if (kind === 0) {
    // 咖哩飯：白飯一半、咖哩一半，兩片紅的福神漬。
    round([[0.24, 0], [0.5, 0.09]], 0xe9e4d6);
    round([[0.4, 0.07], [0.3, 0.24], [0.02, 0.3]], 0xf2ead8, -0.1);
    round([[0.36, 0.08], [0.28, 0.16], [0.02, 0.19]], 0x8a4c16, 0.12);
  } else if (kind === 1) {
    // 蛋包飯：黃的一條，上面一道番茄醬。
    round([[0.24, 0], [0.52, 0.09]], 0xe9e4d6);
    round([[0.4, 0.07], [0.36, 0.2], [0.22, 0.31], [0.02, 0.35]], 0xe8b52c);
    strip(0, 0.34, 0.33, 0.06, 0xb8281c);
  } else if (kind === 2) {
    // 豬排丼：深色的大碗、蛋與豬排。
    round([[0.2, 0], [0.24, 0.05], [0.44, 0.34]], 0x3a1c16);
    round([[0.42, 0.32], [0.24, 0.42], [0.02, 0.44]], 0xd9a03a);
    [-0.2, 0, 0.2].forEach((dx) => {
      strip(dx, 0.13, 0.4, 0.02, 0x9a5a22);
    });
  } else if (kind === 3) {
    // 中華麵：白碗、湯、叉燒、魚板與海苔。
    round([[0.2, 0], [0.24, 0.05], [0.46, 0.36]], 0xe6ddc8);
    round([[0.44, 0.33], [0.02, 0.34]], 0xb06a24);
    strip(-0.16, 0.24, 0.34, 0.08, 0x9a5238);
    strip(0.14, 0.16, 0.34, 0.14, 0xf2dede);
    put(sheet(0.12, 0.36, 0.32, 0.6, -0.2, 0x1b241c));
  } else if (kind === 4) {
    // 天婦羅蕎麥麵：黑碗、一尾炸蝦、一點紅的尾巴。
    round([[0.2, 0], [0.24, 0.05], [0.46, 0.36]], 0x26201d);
    round([[0.44, 0.33], [0.02, 0.34]], 0x5a3a1c);
    strip(-0.04, 0.5, 0.35, 0.06, 0xd9963a);
    strip(0.27, 0.1, 0.36, 0.06, 0xc8402e);
  } else if (kind === 5) {
    // 拿坡里義大利麵。
    round([[0.24, 0], [0.52, 0.09]], 0xe9e4d6);
    round([[0.4, 0.07], [0.3, 0.24], [0.12, 0.34], [0.02, 0.35]], 0xcf5a22);
    strip(0.1, 0.1, 0.3, 0.1, 0x4d7a34);
  } else if (kind === 6) {
    // 哈密瓜汽水：綠的玻璃杯、冰淇淋、櫻桃。
    round([[0.13, 0], [0.19, 0.1], [0.23, 0.66]], 0x3fa862);
    round([[0.22, 0.62], [0.2, 0.78], [0.02, 0.86]], 0xf6efdc);
    round([[0.07, 0.84], [0.02, 0.98]], 0xc8241c);
  } else {
    // 布丁：矮的玻璃高腳杯、焦糖。
    round([[0.2, 0], [0.06, 0.05], [0.06, 0.18], [0.34, 0.3]], 0xc6d6d0);
    round([[0.24, 0.28], [0.18, 0.54]], 0xe6b84a);
    round([[0.19, 0.53], [0.02, 0.56]], 0x6a3214);
  }
}

/** 櫥窗：三層架子、每一層四樣菜，架子的前緣夾著手寫的價錢牌；頂上一根日光燈。 */
function samples(shop: ShowaShop): void {
  const { parts, faces, options, low, rng } = shop;
  const [x0, x1, y0, y1] = SHOW;
  const room = emptyRoom(options, 5041);
  const back = -2.1;
  chamber(room, [x0 + 0.05, x1 - 0.05, y0 + 0.1, y1], [back, -0.3], 0xb9a888, 0xd9d2bf, 0xd0c8b4);
  for (const [row, y] of [y0 + 0.42, y0 + 1.72, y0 + 2.98].entries()) {
    const front = -0.42 - 0.2 * row;
    room.solid.push(chunk(x0 + 0.1, x1 - 0.1, row === 0 ? y0 + 0.1 : y - 0.07, y, back, front, 0xb7c8c0));
    const xs = spread(x0 + 0.85, x1 - 0.85, low ? 2 : 3);
    for (const [index, x] of xs.entries()) {
      const kind = (index * (low ? 2 : 1) + row * 3) % 8;
      dish(room, [x + 0.12 * (rng() - 0.5), y, front - 0.55], kind);
      const [size, paint] = [[0.72, 0.34] as const, TAGS[kind]];
      if (paint !== undefined && !(low && index === 1)) {
        faces.push({ size, shape: flat(size, [x, y - 0.13, front + 0.03]), paint, glow: 0.92, px: 84 });
      }
    }
  }
  room.lights.push(fluorescent((x0 + x1) / 2, y1 - 0.18, -0.75, x1 - x0 - 0.8, dim([2.4, 2.35, 2.05], room.power)));
  furnish(parts, room, spread(x0, x1, 2).slice(0, -1).map((x) => ({ at: [x + 1.5, y1 - 0.25, -0.5], light: [1.2, 1.08, 0.82], reach: 2.6 })));
  showWindow(shop, SHOW, 2, FRAME);
  // 窗下貼著小塊的瓷磚：奶油色的底，一排綠的。
  parts.enamel.push(tiled(
    [x0, x1], [0.3, y0 - 0.02], 0.04, low ? 1.1 : 0.366, 0x8d8a7c,
    (column, row) => shade((low ? row === 0 : row === 4 || (row === 0 && column % 2 === 0)) ? 0x4f7a62 : 0xd9ceb2, 0.88 + 0.2 * rng()),
  ));
  parts.stone.push(only(block(x0, x1, 0, 0.3, -0.3, 0.02, 0x86806f), 'front', 'up'));
}

/** 一張桌子、兩旁的圓凳，桌上的醬油瓶與筷子筒。 */
function table({ solid, low, rng }: Room, x: number, z: number): void {
  solid.push(
    chunk(x - 1.9, x + 1.9, 2.32, 2.46, z - 1, z + 1, 0xb08a58), chunk(x - 1.6, x - 1.45, 0.06, 2.32, z - 0.8, z + 0.8, 0x5a4030),
    chunk(x + 1.45, x + 1.6, 0.06, 2.32, z - 0.8, z + 0.8, 0x5a4030),
    turned([[0.1, 0], [0.1, 0.34], [0.04, 0.46]], x - 0.3, 2.46, z + 0.1, 0x35180f, low ? 4 : 7), turned([[0.11, 0], [0.13, 0.42]], x + 0.1, 2.46, z, 0x8a5a30, low ? 4 : 7),
  );
  for (const [dx, dz] of ([[-0.9, 1.5], [0.9, 1.5], [-0.9, -1.5], [0.9, -1.5]] as const).slice(0, low ? 2 : 4)) {
    const turn = 0.15 * (rng() - 0.5);
    solid.push(
      turned([[0.48, 1.36], [0.5, 1.48], [0.02, 1.52]], x + dx + turn, 0, z + dz, 0xa8342a, low ? 5 : 10),
      chunk(x + dx - 0.07 + turn, x + dx + 0.07 + turn, 0.06, 1.38, z + dz - 0.07, z + dz + 0.07, 0x4b4a46),
    );
  }
}

const MENU = [
  'カレーライス 八十円', '親子丼 九十円', 'カツ丼 百二十円', '玉子丼 七十円', '焼魚定食 百円', '野菜炒め 七十円', '中華そば 五十円', 'たぬきそば 四十円', 'おでん 四十円', '冷奴 三十円', 'ビール 百二十円',
] as const;

function eatery(shop: ShowaShop): void {
  const { parts, faces, options, low } = shop;
  const room = emptyRoom(options, 5042);
  const { solid } = room;
  const [span, back] = [[X0 + 0.4, X1 - 0.4] as const, -13];
  chamber(room, [...span, 0.06, 9.1], [back, -0.44], 0x76695a, 0xc0a67c, 0x7a6248);
  innerFrame(room, span, back, 3.1, 9.1, 0x5c4029);
  innerSides(room, span, [back, -0.44], 3.1, 9.1, 0x5c4029, 'right');
  for (const [x, z] of ([[-25, -3.4], [-13.4, -6.4], [-19.4, -8.2], [-25, -8.2]] as const).slice(0, low ? 3 : 4)) {
    table(room, x, z);
  }
  // 廚房的出菜口：櫃台、短簾、層架上疊著碗。
  counter(room, [-11.8, -4.4], [-11.4, -10], 3.5, 0x7a5636, 0xb08a58);
  solid.push(sheet(-11.8, -4.4, 3.5, 7.3, back + 0.12, 0x5a4a38), sheet(-11.6, -4.6, 5.9, 7.3, back + 0.6, 0x27406e, 7, 1));
  stacked(room, [-11.4, -4.8], 3.5, 1, -10.5, 0.62, [0xd9d3c2, 0x8f3b2e, 0x3f5f7a, 0xe6dfcc]);
  // 貼滿牆的菜單：一張一張的紙條，與正中間的圓鐘、日曆。
  const strips = low ? MENU.filter((_, index) => index % 2 === 0) : MENU;
  for (const [index, words] of strips.entries()) {
    const size = [0.62, 2.75] as const;
    const x = -27 + index * (low ? 2.5 : 1.24);
    faces.push({ size, shape: flat(size, [x, 6.75, back + 0.1]), paint: paperStrip(words, index % 4 === 2 ? '#b8281c' : '#1d1a17'), glow: 0.86, px: 44 });
  }
  // 西邊的牆，往西開的時候正對著它：同一種紙條。
  for (const [index, words] of strips.slice(0, 5).entries()) {
    const size = [0.62, 2.75] as const;
    faces.push({ size, shape: flat(size, [span[1] - 0.12, 6.6, -3 - index * 1.2], 270), paint: paperStrip(words, index % 4 === 2 ? '#b8281c' : '#1d1a17'), glow: 0.86, px: 44 });
  }
  const page = [1.2, 1.8] as const;
  faces.push({ size: page, shape: flat(page, [-13.2, 4.4, back + 0.1]), paint: dayCalendar('四月', '6', '火曜日'), glow: 0.85, px: 48 });
  roundClock(room, faces, [-9, 8, back + 0.62], 0.55, 'arabic', 0x4a3a2c);
  const lamps = [[-25, -3.6], [-19.6, -7.4], [-14.6, -4], [-8, -9.2]] as const;
  for (const [x, z] of lamps) {
    pendant(room, x, 6.9, z, 0.62, 9.1, 0xd9d3c2, [3, 2.15, 1.1]);
  }
  furnish(parts, room, lamps.map(([x, z]) => ({ at: [x, 6.7, z + 0.6], light: [1.3, 0.88, 0.46], reach: 4.4 })));
}

function groundFloor(shop: ShowaShop): void {
  const { parts, faces, low, rng } = shop;
  groundFrame(shop, [[X0, WINDOW[0]], [WINDOW[1], DOOR[0]], [DOOR[1], SHOW[0]], [SHOW[1], X1]], 8.3, FRAME);
  parts.stucco.push(panel(X0, X1, 8.75, 10.8, 0, 0x99876a));
  for (const [x0, x1] of [WINDOW, DOOR, SHOW]) {
    transom(shop, [x0, x1, 7.1, 8.3], FRAME, LAMP);
  }
  // 左邊：腰板、拉窗，外面半截直格子。
  const [w0, w1] = WINDOW;
  const cuts = spread(w0, w1, low ? 3 : 10);
  parts.wood.push(
    planks(cuts.slice(1).map((right, index) => quad(cuts[index] ?? w0, right - 0.02, 0.3, 2.5, -0.06)), shade(BOARDS, 1.05), Math.PI / 2, rng),
    timber([w0, w1], [2.5, 2.7], [-0.5, 0.04], FRAME, rng, 'front', 'up'),
  );
  parts.stone.push(only(block(w0, w1, 0, 0.3, -0.3, 0.02, 0x8a857a), 'front', 'up'));
  slidingDoors(shop, [w0, w1, 2.72, 6.9], -0.16, { leaves: low ? 2 : 4, grid: [1, 3], color: FRAME });
  lattice(shop, [w0, w0 + 3.4, 2.72, 6.9], 0.03, FRAME, 0.29);
  for (const [x, words, ink] of [[-23.4, '生ビール', '#b8281c'], [-20.75, '氷あります', '#1f4a8a']] as const) {
    const size = [0.56, 2.2] as const;
    faces.push({ size, shape: flat(size, [x, 5.5, -0.36]), paint: paperStrip(words, ink), glow: 0.8, px: 60 });
  }
  // 門口：中間兩扇拉開，紅暖簾掛在門楣前面。
  slidingDoors(shop, [DOOR[0], DOOR[1], 0.12, 6.9], -0.18, { leaves: 4, kick: 1.9, grid: [2, 3], color: FRAME, slid: { 1: -2.1, 2: 2.1 } });
  parts.stone.push(only(block(DOOR[0], DOOR[1], 0, 0.12, -0.7, -0.02, 0x97928a), 'front', 'up'));
  // 柱子上的住址牌。
  const plate = [0.34, 1.9] as const;
  faces.push({ size: plate, shape: flat(plate, [(SHOW[1] + X1) / 2, 5, 0.04]), paint: enamelPlate('ゆうひ町一丁目', '#23407a', '#f4f0e2', 303, { vertical: true }), px: 72 });
  const cloth = [8.6, 2.3] as const;
  faces.push({ size: cloth, shape: hung(cloth, [-14.85, 5.82, 0.02], 5, 0.16, low), paint: NOREN, cloth: true, px: 72 });
  parts.wood.push(only(bar([-19.7, 6.93, -0.04], [-10, 6.93, -0.04], 0.1, 0x9a7a4c), 'left', 'right', 'up', 'down'));
}

function build(shop: ShowaShop): void {
  const { parts, faces, options, low, rng } = shop;
  groundFloor(shop);
  samples(shop);
  eatery(shop);
  // 瓦庇壓低，鈴蘭燈的旗子（y 11.1 起）才不會插進瓦裡；招牌立在它上面。
  tiledPent(shop, [X0 + 0.02, X1 - 0.6], { high: 10.45, foot: 9.15, out: 2.75, wood: FRAME, tone: 0x5f6467 });
  signBoard(shop, [X0 + 0.9, X1 - 0.9, 11.18, 13.55], 0.42, SIGN, 0x6a3a26, { px: 64 });
  for (const x of LAMPS) {
    shadeLamp(shop, [x, 13.78, 1.45], 0, 0x3f5f52);
  }
  parts.wood.push(timber([-14.36, -13.64], [13.8, 17.6], [0, 0.06], shade(BOARDS, 0.86), rng, 'front', 'left', 'right', 'up', 'down'));
  // 三盞紅燈籠掛在一根橫桿上。
  for (const x of LANTERNS) {
    lantern(parts, faces, [x, 8.285, 0.75], { radius: 0.62, height: 1.5, paint: PAPER, glow: 1.5 }, options.detail);
    parts.metal.push(panel(x - 0.015, x + 0.015, 8.28, 8.6, 0.75, 0x2b2622));
  }
  parts.wood.push(
    only(bar([-19.9, 8.62, 0.75], [-9.7, 8.62, 0.75], 0.12, 0x54402c), 'left', 'right', 'up', 'down', 'front', 'back'),
    ...[-19.6, -10].map((x) => only(bar([x, 8.62, 0], [x, 8.62, 0.75], 0.1, 0x3a2c20), 'left', 'right', 'down')),
  );
  timberShell(shop, HOUSE);
  reedBlind(shop, [-26.9, -24.6], [16, 18.6], 0.45, reedPaint(61));
  // 二樓欄杆裡擺著幾盆花。
  for (const [index, x] of (low ? [-6.4] : [-10.2, -6.2, -4.9]).entries()) {
    parts.trim.push(lathe(low, [[0.2, 0], [0.29, 0.44], [0.32, 0.5]], x, 14.12, 0.68, 0x9a5236, 10));
    parts.leaves.push(shrub(0.46, x, 14.86, 0.68, index === 1 ? 0x5b7634 : 0xc8607e, options.detail, 230 + index));
  }
}

const WARM = 0xffbd76;
export const DINER: ShowaHouse = {
  build,
  blocks: [houseBlock(HOUSE)],
  solids: [houseBlock(HOUSE)],
  lights: [
    { at: [-23.9, 4.9, 0.4], facing: 180, size: [7, 4.2], color: WARM, strength: 0.85 },
    { at: [-14.85, 3.5, 0.4], facing: 180, size: [9, 5.4], color: WARM, strength: 1.1 },
    { at: [-6.1, 4.7, 0.4], facing: 180, size: [6.4, 4], color: 0xffe2b8, strength: 0.95 },
    ...LANTERNS.map((x): LightPanel => ({ at: [x, 7.4, 0.75], facing: 'all', size: [1.1, 1.1], color: 0xff6a3c, strength: 0.4 })),
    ...LAMPS.map((x): LightPanel => ({ at: [x, 13.58, 1.45], facing: 'down', size: [0.9, 0.9], color: 0xffc27c, strength: 0.5, focus: 1.5 })),
    { at: [-21.1, 16.4, 0.7], facing: 180, size: [11, 3.8], color: 0xffb468, strength: 0.5 },
    { at: [-7.5, 16.4, 0.7], facing: 180, size: [7, 3.8], color: 0xffa860, strength: 0.4 },
  ],
};
