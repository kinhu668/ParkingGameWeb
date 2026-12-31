// 5-4 夜街東側八棟大樓二樓以上：每一棟的牆與窗、屋頂、立出牆外的招牌、牆上與屋頂的大看板。自己的 x 往南、正面朝西（z = 0）。
// 由北往南：服飾、牛丼、相機、壽司、卡拉OK、咖啡、藥妝、書店。一樓的店在 neonEastStores.ts、neonEastFood.ts。
import { CircleGeometry } from 'three';
import { fillBox, flat, write, type Pen, type SignPainter } from './japanSigns';
import { airUnit, duct, paneFace, pier, pipeRun, placed, roofTop, storeys, ventHood, type Build, type Front, type Roof } from './neonKit';
import {
  TENANTS, ledLine, longSign, neonBorder, neonTube, signStack, spotlights, spread, tallSign, truss, tubes, wallSign, washed, type FinBox, type StackBox,
} from './neonSigns';
import { block, only, shade, type Point } from './partShapes';
import { tube } from './storefrontKit';

/** 一棟的左右與高度（自己的座標）；每一棟都是 38 ft 深。 */
export const DEEP = -38;
export const MASSES = {
  fashion: { x0: -92, x1: -62, top: 92 },
  beef: { x0: -61.5, x1: -37.5, top: 78 },
  camera: { x0: -37, x1: -10, top: 108 },
  sushi: { x0: -9.5, x1: 12.5, top: 50 },
  karaoke: { x0: 13, x1: 42, top: 134 },
  coffee: { x0: 42.5, x1: 68.5, top: 96 },
  drugs: { x0: 69, x1: 99, top: 112 },
  books: { x0: 99.5, x1: 133.5, top: 90 },
} as const;
type Tower = keyof typeof MASSES;

const [BRONZE, SILVER, BLACK] = [0x3a342e, 0x8f9496, 0x1d1f24];

interface Facade extends Omit<Front, 'x0' | 'x1' | 'top'> {
  /** 下面幾層的窗洞真的退進去，房間是立體的；再上去只看得到一片。低畫質、高畫質各幾層。 */
  readonly fine: readonly [low: number, high: number];
}
/** 正面的牆與窗；lives 由下往上，字母的意思見 neonKit.ts 的 windowBand。 */
const FRONTS: Readonly<Record<Tower, Facade>> = {
  fashion: {
    skin: 'enamel', color: 0xa7a2a6, from: 37.4, storey: 10.6, window: [1.3, 9.3], frame: SILVER, seed: 311, fine: [0, 2],
    bays: [[-86.8, -83.8], [-82.2, -79.2], [-77.6, -74.6], [-73, -70], [-68.4, -65.4]],
    lives: ['o o o . S', '. . w w w', 'S . . o o', '. h . . .', 'o . B . .'],
  },
  beef: {
    skin: 'stucco', color: 0x7f8a86, from: 14.4, storey: 10.4, window: [2.9, 7.9], frame: SILVER, seed: 323, fine: [3, 5],
    bays: [[-56.4, -49.2], [-47.6, -41.4]],
    lives: ['.WW WWW', 'CCC .C.', 'SS. ...', 'ooo .S.', '... h..', '.B. ...'],
  },
  camera: {
    skin: 'brick', color: 0xb4a888, from: 15, storey: 10.9, window: [3.1, 8.5], frame: BRONZE, seed: 337, fine: [0, 0],
    bays: [[-35.6, -14.4]],
    lives: ['', '', '', 'ooooo.SS', '..SSooo.', 'wwww....', '......oo', 'SS......'],
  },
  sushi: {
    skin: 'brick', color: 0x46605a, from: 14.2, storey: 10.2, window: [0.8, 7.6], frame: 0x4a3526, seed: 349, fine: [3, 3],
    bays: [[-4.6, 2.8], [4.4, 11.4]],
    lives: ['... ...', 'WW. CC.', '.B. ..W'],
  },
  karaoke: {
    skin: 'enamel', color: 0x3b2b48, from: 15.6, storey: 10.9, window: [2.6, 8.8], frame: BLACK, seed: 353, fine: [2, 4],
    bays: [[15.2, 22.4], [24.2, 31.4], [33.2, 37.6]],
    lives: ['FFF FFF FF', 'FF. - F.', '.FF - FF', 'FFF .FF .F', 'F.F FF. ..', 'ooo ... S.', '... ooo .o', 'SS. ... ..', '... .S. ..', 'o.. ... ..'],
  },
  coffee: {
    skin: 'brick', color: 0x7a5040, from: 14.6, storey: 10.6, window: [2.4, 8.4], frame: BRONZE, seed: 367, fine: [2, 2],
    bays: [[47.6, 56.8], [58.6, 67.4]],
    lives: ['WWWW WWWW', 'SS.. OOO', '', '', '.oo. ....', 'BB.. .h..', '.... oo..'],
  },
  drugs: {
    skin: 'stone', color: 0xa4aaa8, from: 14.8, storey: 10.9, window: [2.5, 8.3], frame: SILVER, seed: 379, fine: [2, 4],
    bays: [[70.6, 78.8], [80.4, 88.6], [90.2, 94.4]],
    lives: ['SSSS WWWW OO', 'OOO. .SSS ..', 'h.h. .hh. h.', '.h.. h..h ..', 'hh.. ..h. .h', '.... .h.. h.', '.h.h .... ..', 'h... .hh. ..'],
  },
  books: {
    skin: 'stucco', color: 0x958a78, from: 14.4, storey: 10.4, window: [2.7, 8.1], frame: BRONZE, seed: 383, fine: [0, 3],
    bays: [[105, 113], [115, 123], [125, 132]],
    lives: ['ooo. oooo SSS', '.... SS.. ...', 'BB.. .ooo ..o', '..S. .... ...', 'oo.. ..B. ...', '.... .... S..', '...o .... ...'],
  },
};
const ROOFS: Readonly<Record<Tower, Omit<Roof, 'x0' | 'x1' | 'top' | 'back' | 'skin' | 'color'>>> = {
  fashion: { house: [-90, -79, -35, -23, 10], units: [-75, -20, 3] },
  beef: { house: [-60, -51, -36, -26, 9.5], tank: [-43, -28], units: [-58, -13, 4] },
  camera: { house: [-35, -24, -35, -23, 10.5], tank: [-15.5, -28], units: [-34, -12, 5] },
  sushi: { units: [-7, -20, 4] },
  karaoke: { house: [15, 26, -35, -22, 11], tank: [36.5, -28], units: [16, -12, 5] },
  coffee: { house: [56, 67, -35, -24, 9.5], units: [45, -14, 5] },
  drugs: { house: [71, 82, -35, -23, 10.5], tank: [93, -28], units: [72, -13, 5] },
  books: { house: [102, 112, -35, -24, 10], units: [116, -14, 4] },
};

// ── 牌面 ─────────────────────────────────────────────────────────────────

const comicsTall = longSign({
  text: '漫画喫茶', bg: ['#ff8a26', '#f05a10'], ink: '#ffffff', rim: '#7a2404', line: '#ffe2b8', head: ['#fff6e6', '24H', '#d84a08'], foot: ['#fff6e6', '2F', '#d84a08'],
});
const karaokeTall = longSign({
  text: 'カラオケ', bg: ['#7a1fa0', '#4a1280'], ink: '#ffe56a', rim: '#2a0640', line: '#ffb8f0', head: ['#ff4aa0', '個室', '#ffffff'], foot: ['#ffe56a', '朝まで', '#4a1280'],
});
const saunaTall = longSign({
  text: 'サウナ', bg: ['#1f74e4', '#0c3aa4'], ink: '#ffffff', rim: '#061c5a', line: '#bfe2ff', head: ['#ffffff', '温泉', '#d8281a'], foot: ['#ffffff', '24H', '#0c3aa4'],
});

const taxBand: SignPainter = (pen, w, h) => {
  fillBox(pen, '#d8182e', 0, 0, w, h);
  fillBox(pen, '#ffffff', w * 0.012, h * 0.08, w * 0.976, h * 0.05);
  fillBox(pen, '#ffffff', w * 0.012, h * 0.87, w * 0.976, h * 0.05);
  spread(pen, '免税', [w * 0.03, h * 0.17, w * 0.32, h * 0.66], { color: '#ffffff', outline: '#ffffff', outlineWidth: 0.03 });
  spread(pen, 'TAX FREE', [w * 0.38, h * 0.2, w * 0.59, h * 0.6], { color: '#ffffff', outline: '#ffffff', outlineWidth: 0.03 });
  tubes(pen, w, h);
};
/** 鏡頭：一圈一圈的金屬環，玻璃裡映著藍紫色的光。 */
function lens(pen: Pen, x: number, y: number, radius: number): void {
  for (const [share, color] of [[1, '#15161a'], [0.93, '#3a3d44'], [0.86, '#101114'], [0.72, '#26282e'], [0.62, '#0a0b12'], [0.5, '#1c2c6a'], [0.34, '#0c1236']] as const) {
    pen.fillStyle = color;
    pen.beginPath();
    pen.arc(x, y, radius * share, 0, Math.PI * 2);
    pen.fill();
  }
  const glints = [[-0.2, -0.22, 0.16, 'rgba(220,235,255,.9)'], [0.18, 0.2, 0.1, 'rgba(210,120,255,.7)'], [0.05, -0.32, 0.07, 'rgba(120,240,220,.6)']] as const;
  for (const [dx, dy, share, color] of glints) {
    pen.fillStyle = color;
    pen.beginPath();
    pen.arc(x + dx * radius, y + dy * radius, radius * share, 0, Math.PI * 2);
    pen.fill();
  }
}
/** 相機店二到四樓的大看板：黃底紅字、一個大鏡頭。 */
const cameraWall: SignPainter = (pen, w, h) => {
  fillBox(pen, '#ffd81a', 0, 0, w, h);
  fillBox(pen, '#d81a18', 0, h * 0.7, w, h * 0.3);
  lens(pen, w * 0.77, h * 0.37, h * 0.29);
  spread(pen, 'カメラ', [w * 0.03, h * 0.06, w * 0.54, h * 0.36], { color: '#d81a18', outline: '#ffffff' });
  spread(pen, '時計', [w * 0.05, h * 0.44, w * 0.32, h * 0.23], { color: '#16181c', outline: '#ffffff' });
  write(pen, '修理', [w * 0.4, h * 0.46, w * 0.14, h * 0.18], { color: '#d81a18' });
  write(pen, 'レンズ・双眼鏡・三脚・腕時計', [w * 0.04, h * 0.725, w * 0.92, h * 0.11], { color: '#ffe85a' });
  write(pen, '下取り 高価買取  1F – 4F', [w * 0.1, h * 0.855, w * 0.8, h * 0.115], { color: '#ffffff' });
  washed(pen, w, h, 5);
};
/** 屋頂的啤酒：一大杯冒著泡的。 */
const beerRoof: SignPainter = (pen, w, h) => {
  const red = pen.createLinearGradient(0, 0, 0, h);
  red.addColorStop(0, '#e02a1c');
  red.addColorStop(1, '#960f0c');
  pen.fillStyle = red;
  pen.fillRect(0, 0, w, h);
  const [x, y, wide, tall] = [w * 0.07, h * 0.24, w * 0.2, h * 0.64];
  [pen.strokeStyle, pen.lineWidth] = ['#ffe9b0', h * 0.05];
  pen.strokeRect(x + wide, y + tall * 0.2, w * 0.05, tall * 0.5);
  const beer = pen.createLinearGradient(x, 0, x + wide, 0);
  beer.addColorStop(0, '#e08a10');
  beer.addColorStop(0.35, '#ffd24a');
  beer.addColorStop(1, '#d87a08');
  pen.fillStyle = beer;
  pen.fillRect(x, y, wide, tall);
  pen.fillStyle = '#fffdf2';
  for (const [dx, dy, r] of [[0.08, 0, 0.17], [0.34, -0.06, 0.2], [0.64, -0.05, 0.2], [0.92, 0, 0.17], [0.5, 0.05, 0.2], [0.16, 0.08, 0.14]] as const) {
    pen.beginPath();
    pen.arc(x + dx * wide, y + dy * tall, r * wide, 0, Math.PI * 2);
    pen.fill();
  }
  spread(pen, 'ビール', [w * 0.36, h * 0.12, w * 0.6, h * 0.58], { color: '#ffffff', outline: '#5a0604' });
  write(pen, '今夜も 一杯', [w * 0.44, h * 0.73, w * 0.44, h * 0.19], { color: '#ffe48a', font: 'mincho' });
  washed(pen, w, h, 5);
};
/** 咖啡那棟四、五樓的看板：溫泉旅行。 */
const onsen: SignPainter = (pen, w, h) => {
  const sky = pen.createLinearGradient(0, 0, 0, h);
  for (const [stop, color] of [[0, '#123a5a'], [0.45, '#4a9aa8'], [0.62, '#f0c48a'], [1, '#1c5a5e']] as const) {
    sky.addColorStop(stop, color);
  }
  pen.fillStyle = sky;
  pen.fillRect(0, 0, w, h);
  for (const [color, points] of [
    ['#2a5a5e', [[0, 0.62], [0.2, 0.36], [0.36, 0.55], [0.52, 0.3], [0.78, 0.6], [1, 0.42], [1, 0.7], [0, 0.7]]],
    ['#173c3a', [[0, 0.72], [0.16, 0.58], [0.4, 0.7], [0.66, 0.56], [1, 0.7], [1, 0.82], [0, 0.82]]],
  ] as const) {
    pen.fillStyle = color;
    pen.beginPath();
    for (const [x, y] of points) {
      pen.lineTo(x * w, y * h);
    }
    pen.fill();
  }
  fillBox(pen, '#bfe6e0', 0, h * 0.8, w, h * 0.2);
  for (let puff = 0; puff < 9; puff += 1) {
    const [x, y, radius] = [w * (0.08 + 0.105 * puff), h * (0.74 - 0.07 * (puff % 3)), h * (0.09 + 0.02 * (puff % 2))];
    const steam = pen.createRadialGradient(x, y, 0, x, y, radius);
    steam.addColorStop(0, 'rgba(255,255,255,.75)');
    steam.addColorStop(1, 'rgba(255,255,255,0)');
    pen.fillStyle = steam;
    pen.fillRect(x - radius, y - radius, 2 * radius, 2 * radius);
  }
  spread(pen, '温泉', [w * 0.05, h * 0.07, w * 0.44, h * 0.44], { color: '#ffffff', font: 'mincho', outline: '#123a5a', outlineWidth: 0.1 });
  write(pen, '日帰りバス', [w * 0.55, h * 0.1, w * 0.4, h * 0.2], { color: '#ffffff', font: 'mincho', outline: '#123a5a', outlineWidth: 0.1 });
  write(pen, '一泊二食 9,800円', [w * 0.42, h * 0.82, w * 0.55, h * 0.15], { color: '#c02a1a' });
  washed(pen, w, h, 4);
};
/** 屋頂的廣告塔：深藍的底，字是一筆一筆的霓虹管。 */
const neonTokyo: SignPainter = (pen, w, h) => {
  const night = pen.createLinearGradient(0, 0, 0, h);
  night.addColorStop(0, '#0a0f34');
  night.addColorStop(1, '#241048');
  pen.fillStyle = night;
  pen.fillRect(0, 0, w, h);
  for (let line = 1; line < 16; line += 1) {
    fillBox(pen, 'rgba(110,120,220,.16)', 0, (line / 16) * h, w, Math.max(1, h * 0.004));
  }
  pen.save();
  for (const [word, y, color, halo] of [['ネオン', 0.07, '#d4fbff', '#18c8ff'], ['東京', 0.45, '#ffe0f0', '#ff2a90']] as const) {
    [pen.shadowColor, pen.shadowBlur] = [halo, h * 0.05];
    spread(pen, word, [w * 0.07, h * y, w * 0.86, h * 0.36], { color, outline: halo, outlineWidth: 0.09 });
  }
  pen.restore();
  write(pen, '夜もきれいです', [w * 0.12, h * 0.85, w * 0.76, h * 0.1], { color: '#ffd86a' });
};
/** 卡拉OK的店徽：一輪滿月。 */
const moonDisc: SignPainter = (pen, w, h) => {
  fillBox(pen, '#e02a86', 0, 0, w, h);
  const moon = pen.createRadialGradient(w * 0.45, h * 0.4, 0, w / 2, h / 2, w * 0.44);
  moon.addColorStop(0, '#fffbd8');
  moon.addColorStop(0.75, '#ffe05a');
  moon.addColorStop(1, '#f8b020');
  pen.fillStyle = moon;
  pen.beginPath();
  pen.arc(w / 2, h / 2, w * 0.44, 0, Math.PI * 2);
  pen.fill();
  pen.fillStyle = 'rgba(226,150,20,.34)';
  for (const [x, y, r] of [[0.3, 0.24, 0.07], [0.66, 0.2, 0.05], [0.76, 0.72, 0.075], [0.24, 0.76, 0.05], [0.5, 0.83, 0.04]] as const) {
    pen.beginPath();
    pen.arc(x * w, y * h, r * w, 0, Math.PI * 2);
    pen.fill();
  }
  write(pen, 'カラオケ', [w * 0.2, h * 0.27, w * 0.6, h * 0.17], { color: '#8a1a6a' });
  spread(pen, 'まんまる', [w * 0.1, h * 0.43, w * 0.8, h * 0.26], { color: '#d01a70', outline: '#ffffff', outlineWidth: 0.12 });
};
/** 壽司店二樓的紙拉門：木格子後面透著光，有人在裡面吃飯。 */
const shoji: SignPainter = (pen, w, h) => {
  const paper = pen.createRadialGradient(w * 0.5, h * 0.35, 0, w * 0.5, h * 0.4, w * 0.75);
  paper.addColorStop(0, '#ffeec4');
  paper.addColorStop(1, '#c98f4c');
  pen.fillStyle = paper;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = 'rgba(70,40,18,.5)';
  for (const [x, y] of [[0.2, 0.62], [0.68, 0.58], [0.86, 0.66]] as const) {
    pen.beginPath();
    pen.arc(x * w, y * h, h * 0.075, 0, Math.PI * 2);
    pen.ellipse(x * w, (y + 0.2) * h, h * 0.15, h * 0.13, 0, 0, Math.PI * 2);
    pen.fill();
  }
  for (let post = 0; post <= 16; post += 1) {
    fillBox(pen, '#3a2414', (post / 16) * w - (post % 4 === 0 ? 2 : 0.7), 0, post % 4 === 0 ? 4 : 1.4, h);
  }
  for (let rail = 0; rail <= 6; rail += 1) {
    fillBox(pen, '#3a2414', 0, (rail / 7.5) * h - 0.7, w, 1.4);
  }
  fillBox(pen, '#4a2e1a', 0, h * 0.84, w, h * 0.16);
};
const comicsFilm: SignPainter = (pen, w, h) => {
  fillBox(pen, '#fff3dc', 0, 0, w, h);
  fillBox(pen, '#f06a14', 0, 0, w, h * 0.3);
  spread(pen, 'コミック', [w * 0.06, h * 0.05, w * 0.88, h * 0.22], { color: '#ffffff' });
  spread(pen, '5万冊', [w * 0.08, h * 0.33, w * 0.84, h * 0.4], { color: '#d83a08' });
  write(pen, '飲み物 無料', [w * 0.1, h * 0.76, w * 0.8, h * 0.18], { color: '#3a2a20' });
};

// ── 各棟自己的東西 ───────────────────────────────────────────────────────

/** 立出牆外的招牌在哪裡：燈（neonEast.ts）照著同一個位置。 */
export const FIN_SIGNS = {
  fashion: { x: -90.2, y: 18 },
  comics: { x: -59.6, y: 20, height: 44, width: 4.2 },
  camera: { x: -12, y: 17 },
  sushi: { x: -7.6, y: 16.4 },
  karaoke: { x: 40, y: 23, height: 52, width: 4.4 },
  coffee: { x: 44.7, y: 17 },
  sauna: { x: 97, y: 21, height: 40, width: 4.2 },
  books: { x: 102, y: 17 },
} as const;
/** 廣告塔：左右、前後、上下。 */
export const AD_TOWER = { x0: -7, x1: 10, back: -14, front: -1.6, y0: 53, y1: 74 } as const;

/** 長招牌前緣的一支直管，分兩節接：接頭在燈光算得到的最高處（neonEast.ts 的 halo）。 */
function edgeTube(build: Build, { x, y, width, height, out }: FinBox, color: 'gold' | 'violet' | 'cyan'): void {
  const z = out + width + 0.14;
  neonTube(build, [[x, y + 0.3, z], [x, 38.4, z], [x, y + height - 0.3, z]], color, 0.1, false);
}

function fashion(build: Build): void {
  // 窗與窗之間一片一片直的鋁板；屋頂的啤酒招牌站在鋼架上。
  for (const x of [-87.5, -83, -78.4, -73.8, -69.2, -64.7]) {
    pier(build, 'enamel', x, 0.7, [37.6, 88.6], 1, 0x8d898f);
  }
  truss(build, [-87, -65], [88.8, 106.5], -1.4, 4);
  wallSign(build, [-88.4, -63.6, 91.4, 107.4], [-1.4, 0.9], beerRoof, { glow: 1.25, px: 13 });
  spotlights(build, [-88, -64], 107.4, -0.6, 5);
}

function beef(build: Build): void {
  paneFace(build, [-56.3, -54.1, 17.4, 22.2], comicsFilm, 1.1, { size: [2.2, 4.8], px: 24, back: 0.06 });
  for (const [x, y] of [[-49.2, 14.9], [-52.4, 25.5], [-44.6, 25.5], [-49.2, 36], [-44, 46.2]] as const) {
    airUnit(build, [x, y, 0]);
  }
  // 牛丼店的油煙從這裡上屋頂。
  duct(build, -39.4, [14.5, 79.5], 1.7, 1.35);
  pipeRun(build, [[-48.4, 78, 0.22], [-48.4, 14.6, 0.22]], 0.17, 0x767f7c, [22, 33, 44, 55].map((y): Point => [-48.4, y, 0.22]));
  ventHood(build, -57.6, 31.6, 331);
  const box: FinBox = { ...FIN_SIGNS.comics, out: 0.8, thick: 0.95, paint: comicsTall, glow: 1.7, px: 20 };
  tallSign(build, box);
  edgeTube(build, box, 'gold');
}

function camera(build: Build): void {
  wallSign(build, [-36.4, -13.9, 16, 21.6], [0, 1.1], taxBand, { glow: 1.15, px: 20 });
  wallSign(build, [-36, -14.3, 23.2, 46.4], [0, 0.8], cameraWall, { glow: 1.05, px: 15 });
  spotlights(build, [-35.4, -14.9], 46.4, 0.6, 5);
  for (const x of [-36.4, -30.1, -25, -19.9, -13.8]) {
    pier(build, 'brick', x, 0.9, [48.4, 104.6], 0.5, 0xa39879);
  }
}

function sushi(build: Build): void {
  const { parts, low } = build;
  for (const bay of [[-4.6, 2.8], [4.4, 11.4]] as const) {
    paneFace(build, [...bay, 15, 21.8], shoji, 1.15, { size: [7.2, 6.8], px: 17 });
  }
  // 三、四樓的陽台：樓板、鐵欄杆、冷氣。
  for (const y of [24.4, 34.6]) {
    parts.stucco.push(only(block(-5.4, 12.2, y - 0.45, y + 0.15, 0, 2.7, 0x6f7d78), 'front', 'left', 'right', 'up', 'down'));
    parts.trim.push(only(block(-5.4, 12.2, y + 3.2, y + 3.4, 2.5, 2.7, 0x2b3230), 'front', 'back', 'up', 'down'));
    const bars = low ? 8 : 26;
    for (let post = 0; post <= bars; post += 1) {
      const x = -5.35 + (17.5 * post) / bars;
      parts.trim.push(only(block(x - 0.05, x + 0.05, y + 0.15, y + 3.2, 2.56, 2.66, 0x2b3230), 'front', ...(low ? [] : (['left', 'right'] as const))));
    }
    airUnit(build, [3.6, y + 0.15, 0.1], false);
  }
  // 廣告塔：四隻腳站在屋頂上，朝街與左右兩側都是牌面，邊上各彎一圈霓虹。
  const { x0, x1, back, front, y0, y1 } = AD_TOWER;
  const [tall, middle, x, z] = [y1 - y0, (y0 + y1) / 2, (x0 + x1) / 2, (back + front) / 2];
  parts.trim.push(only(block(x0, x1, y0, y1, back, front, 0x14161d), 'front', 'back', 'left', 'right', 'up', 'down'));
  for (const [px, pz] of [[x0, back], [x0, front - 1.2], [x1 - 1.2, back], [x1 - 1.2, front - 1.2]] as const) {
    parts.trim.push(only(block(px + 0.3, px + 0.9, 46.8, y0, pz + 0.3, pz + 0.9, 0x4d5256), 'front', 'back', 'left', 'right'));
  }
  for (const [facing, at, wide] of [[180, [x, 0, front], x1 - x0], [90, [x1, 0, z], front - back], [270, [x0, 0, z], front - back]] as const) {
    placed(build, facing, at, (side) => {
      const size = [wide - 1.2, tall - 1.2] as const;
      side.faces.push({ size, shape: flat(size, [0, middle, 0.03]), paint: neonTokyo, glow: 1.7, px: 14 });
      const [half, bottom, top] = [wide / 2 - 0.35, y0 + 0.35, y1 - 0.35];
      neonTube(side, [[-half, bottom, 0.25], [half, bottom, 0.25], [half, top, 0.25], [-half, top, 0.25]], facing === 180 ? 'pink' : 'cyan', 0.13, true);
    });
  }
  signStack(build, FIN_SIGNS.sushi.x, FIN_SIGNS.sushi.y, stackOf('coffee', 'nails', 'darts', 'gyoza', 'yakiniku', 'vacant'));
}

/** 滿月招牌的中心與半徑。 */
export const MOON = { x: 27.8, y: 37.4, radius: 6.7 } as const;
function karaoke(build: Build): void {
  const { parts, faces, low } = build;
  const { x, y, radius } = MOON;
  // 一直到頂的燈條把整面牆分成三段。
  for (const [at, light] of [[14.2, [4.2, 0.7, 2.6]], [23.3, [2.4, 0.8, 4.6]], [32.3, [2.4, 0.8, 4.6]], [38.2, [4.2, 0.7, 2.6]]] as const) {
    ledLine(build, [at - 0.1, at + 0.1, 15.9, 128], 0.1, light);
  }
  const sides = low ? 18 : 40;
  faces.push({ size: [2 * radius, 2 * radius], shape: new CircleGeometry(radius, sides).translate(x, y, 1.12), paint: moonDisc, glow: 1.5, px: 20 });
  parts.trim.push(tube(radius + 0.1, radius + 0.1, 1.1, 0, 0, 0, 0x5a1440, sides).rotateX(Math.PI / 2).translate(x, y, 0));
  const ring = Array.from({ length: sides }, (_, step): Point => {
    const angle = (step / sides) * Math.PI * 2;
    return [x + (radius + 0.18) * Math.cos(angle), y + (radius + 0.18) * Math.sin(angle), 1.1];
  });
  neonTube(build, ring, 'gold', 0.13, true);
  const box: FinBox = { ...FIN_SIGNS.karaoke, out: 0.8, thick: 1, paint: karaokeTall, glow: 1.9, px: 20 };
  tallSign(build, box);
  neonBorder(build, box, 'violet', -0.16);
  edgeTube(build, box, 'violet');
}

function coffee(build: Build): void {
  for (const x of [46.7, 57.7, 68]) {
    pier(build, 'brick', x, 0.95, [14.6, 92.6], 0.4, 0x6b4537);
  }
  wallSign(build, [47.4, 67.4, 36.8, 55.8], [0, 0.7], onsen, { glow: 1.1, px: 15 });
  spotlights(build, [48, 66.8], 55.8, 0.5, 4);
  signStack(build, FIN_SIGNS.coffee.x, FIN_SIGNS.coffee.y, stackOf('coffee', 'tailor', 'mahjong', 'travel', 'fortune', 'english', 'karaoke', 'sauna', 'vacant'));
  for (const [x, y] of [[53.6, 25.6], [62.8, 58]] as const) {
    airUnit(build, [x, y, 0]);
  }
}

const capsule: SignPainter = (pen, w, h) => {
  fillBox(pen, '#f4f6f2', 0, 0, w, h);
  fillBox(pen, '#1f74d8', 0, 0, w * 0.3, h);
  spread(pen, '宿泊', [w * 0.03, h * 0.12, w * 0.24, h * 0.76], { color: '#ffffff' });
  write(pen, 'カプセルホテル', [w * 0.33, h * 0.08, w * 0.64, h * 0.54], { color: '#123a8a' });
  write(pen, '受付 3F  一泊 3,200円', [w * 0.35, h * 0.63, w * 0.6, h * 0.29], { color: '#d8281a' });
  tubes(pen, w, h);
};
function drugs(build: Build): void {
  // 每一層窗上一道水平的遮陽板。
  for (let floor = 0; floor < 8; floor += 1) {
    const y = 14.8 + floor * 10.9;
    pier(build, 'stone', 82.5, 24.6, [y + 8.7, y + 9.1], 1.3, 0x969c9a);
  }
  wallSign(build, [70.4, 88.8, 37.2, 41.4], [0, 0.6], capsule, { glow: 1.35, px: 22 });
  const box: FinBox = { ...FIN_SIGNS.sauna, out: 0.8, thick: 0.95, paint: saunaTall, glow: 1.8, px: 20 };
  tallSign(build, box);
  edgeTube(build, box, 'cyan');
}

function books(build: Build): void {
  for (const x of [104, 114, 124, 133]) {
    pier(build, 'stucco', x, 1, [14.6, 86.6], 0.5, 0x82786a);
  }
  signStack(build, FIN_SIGNS.books.x, FIN_SIGNS.books.y, stackOf('dentist', 'nails', 'mahjong', 'eyes', 'school', 'english', 'yakitori'));
}

/** 底色淺的燈箱不必那麼亮；沒通電的那一格更暗。 */
const PALE: Partial<Record<keyof typeof TENANTS, number>> = {
  vacant: 0.5, dentist: 1.2, english: 1.15, sushi: 1.2, karaoke: 1.35, hair: 0.95, nails: 1.15, tailor: 1.15, yakitori: 1.25,
};
const stackOf = (...names: readonly (keyof typeof TENANTS)[]): StackBox[] => names.map((name) => ({ paint: TENANTS[name], glow: PALE[name] ?? 1.8 }));

/** 二樓以上的全部。 */
export function towers(build: Build): void {
  // 高的樓層離得遠：不管哪一種畫質，窗都貼平、房間都從簡。
  const far: Build = { ...build, low: true };
  for (const id of Object.keys(MASSES) as Tower[]) {
    const { x0, x1, top } = MASSES[id];
    const { fine: [few, many], lives, ...front } = FRONTS[id];
    const fine = build.low ? few : many;
    const split = front.from + fine * front.storey;
    storeys(build, { ...front, x0, x1, lives: lives.slice(0, fine), top: split });
    storeys(far, { ...front, x0, x1, from: split, lives: lives.slice(fine), top: top - 0.3, seed: front.seed + 50 });
    roofTop(far, { ...ROOFS[id], x0, x1, top, back: DEEP, skin: front.skin, color: front.color });
    build.parts[front.skin].push(only(block(x0, x1, 0, top - 3.2, DEEP, 0, shade(front.color, 0.92)), 'back'));
  }
  // 高過隔壁的那一段側牆。
  for (const [x0, x1, y0, y1, color, side] of [
    [-63, -62, 70, 88.8, 0x8a868b, 'right'], [-37, -36, 70, 104.8, 0x9a9076, 'left'], [-11, -10, 44, 104.8, 0x9a9076, 'right'], [13, 14, 44, 130.8, 0x35283f, 'left'],
    [41, 42, 88, 130.8, 0x35283f, 'right'], [69, 70, 88, 108.8, 0x8e9492, 'left'], [98, 99, 82, 108.8, 0x8e9492, 'right'], [132.5, 133.5, 0, 86.8, 0x82786a, 'right'],
  ] as const) {
    build.parts.stucco.push(only(block(x0, x1, y0, y1, DEEP, 0, color), side));
  }
  // 朝橫街的那一面。
  placed(far, 270, [MASSES.fashion.x0, 0, DEEP], (side) => {
    storeys(side, {
      skin: 'enamel', color: 0x99959a, x0: 0, x1: -DEEP, from: 16.2, storey: 10.6, window: [1.3, 9.3], frame: SILVER, seed: 389, top: MASSES.fashion.top - 0.3,
      bays: [[3, 9], [13, 19], [23, 29]], lives: ['oo ww oo', 'SS .. ww', '.. oo ..', 'h. .. S.', '.. ww ..', 'oo .. ..', '.. SS .h'],
    });
  });
  for (const piece of [fashion, beef, camera, sushi, karaoke, coffee, drugs, books]) {
    piece(build);
  }
  signStack(build, FIN_SIGNS.fashion.x, FIN_SIGNS.fashion.y, stackOf('sauna', 'mahjong', 'travel', 'fortune', 'english', 'sushi', 'dance', 'karaoke', 'vacant'));
  signStack(build, FIN_SIGNS.camera.x, FIN_SIGNS.camera.y, stackOf('pawn', 'bar', 'noodles', 'hair', 'school', 'izakaya', 'sushi', 'yakiniku', 'karaoke', 'vacant'));
}
