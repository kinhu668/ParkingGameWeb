// 5-4 夜街西側六棟大樓二樓以上：每一棟的牆與窗、屋頂、立出牆外的招牌。自己的 x 往北、正面朝東（z = 0）。
// 由南往北：家電、居酒屋、藥妝、〔停車場〕、拉麵、遊樂場、街角。一樓的店在 neonWestStores.ts、neonWestFood.ts、neonWestArcade.ts。
import { fillBox, write, type SignPainter } from './japanSigns';
import { airUnit, paneFace, pier, pipeRun, placed, roofTop, storeys, ventHood, type Build, type Front, type Roof } from './neonKit';
import { TENANTS, ledLine, longSign, neonBar, neonBorder, neonTube, signStack, spread, tallSign, truss, tubes, wallSign, type FinBox } from './neonSigns';
import { block, only, shade, type Point } from './partShapes';
import { panel } from './storefrontKit';

/** 一棟的左右與高度（自己的座標）；每一棟都是 38 ft 深。 */
export const DEEP = -38;
export const MASSES = {
  appliance: { x0: -116, x1: -85, top: 130 },
  izakaya: { x0: -84, x1: -58, top: 78 },
  drugstore: { x0: -57, x1: -32, top: 104 },
  ramen: { x0: 27, x1: 52.3, top: 92 },
  arcade: { x0: 52.6, x1: 76.6, top: 118 },
  corner: { x0: 77.1, x1: 92, top: 100 },
} as const;
type Tower = keyof typeof MASSES;

const [BRONZE, SILVER] = [0x3a342e, 0x8f9496];

/** 正面的牆與窗；lives 由二樓往上，字母的意思見 neonKit.ts 的 windowBand。 */
const FRONTS: Readonly<Record<Tower, Omit<Front, 'x0' | 'x1' | 'top'>>> = {
  appliance: {
    skin: 'stone', color: 0x9c988c, from: 15.4, storey: 10.7, window: [2.7, 8.4], frame: BRONZE, seed: 11,
    bays: [[-114.4, -107.4], [-106, -98.6], [-97.2, -90.4]],
    lives: ['', '', '', '... OOO OOO', 'SSS ... .X.', 'OOO OOO ...', '... ..B OOO', 'OOO ... ...', '... SSS SSS', '... ... OOO'],
  },
  izakaya: {
    skin: 'stucco', color: 0x8c7f6e, from: 14.4, storey: 10.4, window: [2.9, 8], frame: SILVER, seed: 23,
    bays: [[-76.8, -70.2], [-68.4, -62.4]],
    lives: ['WWW WWW', 'CBC .X.', '... WWW', 'BB. CC.', '... .B.', 'C.. ...'],
  },
  drugstore: {
    skin: 'brick', color: 0xc4c1b4, from: 14.6, storey: 10.9, window: [2.6, 8.4], frame: SILVER, seed: 37,
    bays: [[-55.8, -47.2], [-46, -37.4]],
    lives: ['SSS OOO', 'WWW .B.', 'OOO OOO', '... X..', 'OOO SSS', '... ...', '.BB OOO', '... ...'],
  },
  ramen: {
    skin: 'brick', color: 0x59636c, from: 14.4, storey: 10.9, window: [2.6, 8.4], frame: BRONZE, seed: 41,
    bays: [[32.4, 41], [42.2, 50.8]],
    lives: ['WWW WWW', 'FFF FFF', '... OOO', 'SSS X..', 'OOO OOO', '... .B.', 'BB. ...'],
  },
  arcade: {
    skin: 'enamel', color: 0x3a3e4a, from: 23, storey: 11.2, window: [2.8, 8.8], frame: 0x22252b, seed: 53,
    bays: [[54.6, 63], [64, 72.4]],
    lives: ['', '', 'FFF FFF', 'FFF F.F', '.FF FFF', 'OOO ...', '... OOO', '... ...'],
  },
  corner: {
    skin: 'brick', color: 0x8a5a48, from: 14.2, storey: 10.6, window: [2.6, 8.2], frame: BRONZE, seed: 67,
    bays: [[78.6, 84], [85.2, 90.6]],
    lives: ['WW WW', '.. SS', 'OO OO', 'B. ..', '.. CC', 'OO ..', '.. ..', 'S. OO'],
  },
};

const ROOFS: Readonly<Record<Tower, Omit<Roof, 'x0' | 'x1' | 'top' | 'back' | 'skin' | 'color'>>> = {
  appliance: { house: [-112, -100, -34, -22, 10.6], tank: [-92.5, -28], units: [-111, -17, 6] },
  izakaya: { house: [-82.6, -73, -36, -26, 9.5], tank: [-65, -29], units: [-79, -14, 5] },
  drugstore: { house: [-55, -45, -34, -22, 10], units: [-53, -11, 6] },
  ramen: { house: [40, 50.6, -35, -23, 10], tank: [34, -29], units: [31, -12, 6] },
  arcade: { house: [54.6, 65, -35, -22, 11], tank: [71, -28], units: [56, -13, 6] },
  corner: { house: [79, 86, -35, -25, 9] },
};

// ── 牌面 ─────────────────────────────────────────────────────────────────

const karaoke = longSign({
  text: 'カラオケ', bg: ['#f0489c', '#b81a66'], ink: '#ffffff', rim: '#7a0c44', line: '#ffd9ea',
  head: ['#ffe34a', '24H', '#b81a66'], foot: ['#ffffff', '個室', '#c81e70'],
});
const yakiniku = longSign({
  text: '焼肉ホルモン', bg: ['#15100f', '#0d0a0a'], ink: '#ff5a24', line: '#ff6a2a',
  head: ['#d8281a', '炭火', '#ffe9c0'], foot: ['#ff5a24', '3F', '#140d0b'],
});

/** GAME ゲーム：深藍的底、青色的光字，後面一格一格的光點。 */
const gameBand: SignPainter = (pen, w, h) => {
  fillBox(pen, '#0b1340', 0, 0, w, h);
  const cell = h / 11;
  for (let row = 0; row < 11; row += 1) {
    for (let column = 0; column * cell < w; column += 1) {
      const lit = ((row * 7 + column * 13) % 17) / 17;
      fillBox(pen, lit > 0.72 ? `rgba(${lit > 0.86 ? '232,74,190' : '64,120,255'},.42)` : 'rgba(40,70,190,.16)', column * cell + 1, row * cell + 1, cell - 2, cell - 2);
    }
  }
  pen.save();
  [pen.shadowColor, pen.shadowBlur] = ['#2ad8ff', h * 0.12];
  spread(pen, 'GAME', [w * 0.03, h * 0.16, w * 0.47, h * 0.7], { color: '#d8fbff', outline: '#27c8f4', outlineWidth: 0.1 });
  spread(pen, 'ゲーム', [w * 0.52, h * 0.16, w * 0.45, h * 0.7], { color: '#d8fbff', outline: '#27c8f4', outlineWidth: 0.1 });
  pen.restore();
  [pen.strokeStyle, pen.lineWidth] = ['#5af0ff', h * 0.03];
  pen.strokeRect(h * 0.06, h * 0.06, w - h * 0.12, h * 0.88);
};
/** 遊樂場三、四樓：整片的廣告幕，射出來的光芒與大字。 */
const gameWall: SignPainter = (pen, w, h) => {
  const night = pen.createLinearGradient(0, 0, w, h);
  night.addColorStop(0, '#3a1a96');
  night.addColorStop(0.55, '#a0248c');
  night.addColorStop(1, '#f0702a');
  pen.fillStyle = night;
  pen.fillRect(0, 0, w, h);
  for (let ray = 0; ray < 14; ray += 1) {
    pen.fillStyle = 'rgba(255,240,170,.1)';
    pen.beginPath();
    pen.moveTo(w * 0.5, h * 0.56);
    pen.arc(w * 0.5, h * 0.56, w, (ray * Math.PI) / 7, ((ray + 0.5) * Math.PI) / 7);
    pen.fill();
  }
  spread(pen, 'クレーン', [w * 0.06, h * 0.08, w * 0.88, h * 0.26], { color: '#fff23a', outline: '#3a0f5a' });
  spread(pen, 'ゲーム', [w * 0.12, h * 0.35, w * 0.76, h * 0.26], { color: '#ffffff', outline: '#3a0f5a' });
  write(pen, '2F・3F  300台', [w * 0.08, h * 0.68, w * 0.84, h * 0.13], { color: '#ffffff', outline: '#3a0f5a' });
  fillBox(pen, '#fff23a', w * 0.08, h * 0.85, w * 0.84, h * 0.1);
  write(pen, '取れるまでお手伝い', [w * 0.12, h * 0.86, w * 0.76, h * 0.08], { color: '#5a1478' });
};
const comicCafe: SignPainter = (pen, w, h) => {
  fillBox(pen, '#ff7a18', 0, 0, w, h);
  fillBox(pen, '#fff6e6', w * 0.77, h * 0.12, w * 0.21, h * 0.76);
  spread(pen, '漫画喫茶', [w * 0.03, h * 0.06, w * 0.46, h * 0.88], { color: '#ffffff', outline: '#8a2a04' });
  write(pen, 'シャワー・個室', [w * 0.51, h * 0.14, w * 0.24, h * 0.36], { color: '#fff3c0' });
  write(pen, '年中無休', [w * 0.51, h * 0.52, w * 0.24, h * 0.36], { color: '#fff3c0' });
  write(pen, '2F 3F', [w * 0.79, h * 0.2, w * 0.17, h * 0.6], { color: '#c8380a' });
  tubes(pen, w, h);
};
/** 家電行二到四樓的大看板。 */
const applianceWall: SignPainter = (pen, w, h) => {
  fillBox(pen, '#d8201a', 0, 0, w, h);
  fillBox(pen, '#ffe22e', 0, h * 0.62, w, h * 0.38);
  spread(pen, '家電', [w * 0.05, h * 0.06, w * 0.52, h * 0.52], { color: '#ffffff', outline: '#7a0c0a' });
  write(pen, '全館', [w * 0.62, h * 0.08, w * 0.32, h * 0.22], { color: '#ffe22e' });
  write(pen, '大売出し', [w * 0.6, h * 0.32, w * 0.36, h * 0.24], { color: '#ffffff' });
  write(pen, 'テレビ・冷蔵庫・洗濯機・エアコン', [w * 0.04, h * 0.67, w * 0.92, h * 0.12], { color: '#a8140f' });
  write(pen, '当日配送  1F – 5F', [w * 0.18, h * 0.82, w * 0.64, h * 0.12], { color: '#1c1a18' });
  tubes(pen, w, h);
};
const dentistFilm: SignPainter = (pen, w, h) => {
  fillBox(pen, '#eef6f0', 0, 0, w, h);
  fillBox(pen, '#1f9a62', 0, h * 0.8, w, h * 0.2);
  write(pen, '歯科', [w * 0.06, h * 0.08, w * 0.56, h * 0.68], { color: '#14844f' });
  write(pen, '2F', [w * 0.66, h * 0.16, w * 0.28, h * 0.5], { color: '#e8641e' });
  write(pen, '夜9時まで', [w * 0.1, h * 0.82, w * 0.8, h * 0.16], { color: '#ffffff' });
};
const banquet: SignPainter = (pen, w, h) => {
  fillBox(pen, '#f6ecd4', 0, 0, w, h);
  fillBox(pen, '#b01c16', 0, 0, w * 0.3, h);
  spread(pen, '個室', [w * 0.02, h * 0.1, w * 0.26, h * 0.8], { color: '#fff3d8', font: 'mincho' });
  write(pen, '宴会・飲み放題', [w * 0.33, h * 0.08, w * 0.64, h * 0.52], { color: '#1c1512', font: 'mincho' });
  write(pen, '二階へどうぞ', [w * 0.4, h * 0.6, w * 0.5, h * 0.3], { color: '#b01c16', font: 'mincho' });
  tubes(pen, w, h);
};
/** 屋頂的大招牌。 */
const saunaRoof: SignPainter = (pen, w, h) => {
  fillBox(pen, '#0f4ac0', 0, 0, w, h);
  fillBox(pen, '#ffffff', 0, h * 0.7, w, h * 0.3);
  spread(pen, 'サウナ', [w * 0.05, h * 0.08, w * 0.9, h * 0.56], { color: '#ffffff' });
  write(pen, '天然温泉 24時間', [w * 0.08, h * 0.74, w * 0.84, h * 0.2], { color: '#0f4ac0' });
  tubes(pen, w, h);
};

// ── 各棟自己的東西 ───────────────────────────────────────────────────────

/** 立出牆外的招牌在哪裡：燈（neonWest.ts）照著同一個位置。 */
export const FIN_SIGNS = {
  drugstore: { x: -34.6, y: 17 },
  ramen: { x: 29.3, y: 16 },
  appliance: { x: -88, y: 18 },
  yakiniku: { x: -60.2, y: 22, height: 34, width: 4.6 },
  karaoke: { x: 74.6, y: 24, height: 40, width: 4.2 },
} as const;

function details(build: Build): void {
  const { parts, low } = build;
  // 藥妝那棟：白磚的直柱；二樓的牙科在玻璃上貼字。
  for (const x of [-56.5, -46.6, -36.9]) {
    pier(build, 'brick', x, 0.9, [14.6, 101.8], 0.4, 0xbdbaad);
  }
  paneFace(build, [-55.7, -47.3, 17.3, 22.9], dentistFilm, 1.1, { size: [8.4, 5.6], px: 26, back: 0.06 });
  // 拉麵那棟：深色磚的直柱，二樓一條漫畫喫茶的燈箱。
  for (const x of [31.7, 41.6, 51.7]) {
    pier(build, 'brick', x, 0.9, [17, 90.7], 0.35, 0x4d565e);
  }
  wallSign(build, [31.4, 52, 14.5, 17], [0, 0.6], comicCafe, { glow: 1.5, px: 30 });
  // 遊樂場：GAME 的長條、上面整片的廣告幕，兩邊一直到頂的燈條。
  wallSign(build, [53.3, 75.9, 14.9, 22.3], [0, 0.9], gameBand, { glow: 1.9, px: 24 });
  wallSign(build, [54.4, 72.6, 24.4, 44.4], [0, 0.35], gameWall, { glow: 1.25, px: 15 });
  ledLine(build, [52.95, 53.15, 23, 114], 0.1, [0.5, 3.2, 4.4]);
  ledLine(build, [76.05, 76.25, 23, 114], 0.1, [3.4, 0.9, 4.4]);
  for (const y of [45.2, 56.4, 67.6, 78.8]) {
    ledLine(build, [54.6, 72.4, y + 0.1, y + 0.26], 0.05, [2.2, 0.8, 4]);
  }
  // 居酒屋那棟：二樓的宴會招牌、窗邊的室外機、一根一根的管子。
  wallSign(build, [-77.2, -62, 14.5, 16.6], [0, 0.5], banquet, { glow: 1.35, px: 30 });
  for (const [x, y] of [[-66.4, 25], [-74.8, 35.4], [-71.6, 35.4], [-66.4, 45.8], [-74, 56.2]] as const) {
    airUnit(build, [x, y, 0]);
  }
  pipeRun(build, [[-69.3, 78, 0.22], [-69.3, 14.6, 0.22]], 0.17, 0x8a8478, [20, 31, 42, 53].map((y): Point => [-69.3, y, 0.22]));
  ventHood(build, -78, 22.6, 71);
  ventHood(build, -78, 33, 72);
  // 家電那棟：直的大柱子，二到四樓整面看板，屋頂的招牌。
  for (const x of [-115.2, -106.7, -97.9, -89.7]) {
    pier(build, 'stone', x, 1.1, [47.4, 122.4], 0.9, 0x918d82);
  }
  wallSign(build, [-114.6, -91, 17, 46.6], [0, 0.8], applianceWall, { glow: 1.3, px: 11 });
  // 街角：屋頂上的三溫暖，後面是鋼架。
  truss(build, [78.4, 90.7], [96.8, 114], -1.2, 4);
  wallSign(build, [77.6, 91.5, 101.4, 114], [-1.2, 0.8], saunaRoof, { glow: 1.6, px: 14 });
  parts.trim.push(panel(77.6, 91.5, 101.4, 114, -1.24, 0x33373b).rotateY(Math.PI).translate(169.1, 0, -2.5));
  if (!low) {
    // 彎月形的霓虹：街角二樓的窗邊。
    const moon = Array.from({ length: 13 }, (_, step): Point => {
      const angle = Math.PI * (0.35 + (1.3 * step) / 12);
      return [84.6 + 0.9 * Math.cos(angle), 27.6 + 0.9 * Math.sin(angle), 0.3];
    });
    neonTube(build, moon, 'gold', 0.07);
  }
}

/** 街角朝橫街的那一面（x 從街角往裡量）：靠街角的窗拉著簾子，裡面才不會與朝街的房間打架。 */
function cornerSide(side: Build): void {
  const { izakaya, coffee, hair, fortune, mahjong } = TENANTS;
  storeys(side, {
    ...FRONTS.corner, x0: 0, x1: -DEEP, top: MASSES.corner.top - 0.3, seed: 73,
    bays: [[1.6, 7.2], [8.6, 14.2], [18, 23.6], [27, 32.6]],
    lives: ['CC CC WW ..', '.. BB OO ..', 'SS .. .. OO', '.. .. SS ..', 'BB .. .. CC', '.. .. OO ..', '.. SS .. ..', '.. .. .. OO'],
  });
  for (const x of [0.6, 16.1, 25.3, 37.4]) {
    pier(side, 'brick', x, 1, [14.2, 96.8], 0.35, 0x7d5141);
  }
  signStack(side, 35, 16, [
    { paint: coffee, glow: 2 }, { paint: izakaya, glow: 1.9 }, { paint: hair, glow: 1 }, { paint: fortune, glow: 1.8 }, { paint: mahjong, glow: 1.8 },
  ], { width: 2.8 });
  for (const [x, y] of [[25.2, 14.8], [16, 25.4], [25.2, 36], [16, 46.6]] as const) {
    airUnit(side, [x + 0.2, y, 0.35]);
  }
}

function finSigns(build: Build): void {
  const { drugstore, ramen, appliance, yakiniku: grill, karaoke: tower } = FIN_SIGNS;
  const { izakaya, dentist, massage, fortune, english, sushi, drugs, mahjong, pawn, bar, noodles, cow, hair, sauna, vacant, comics, school, eyes } = TENANTS;
  const { yakiniku: meat, karaoke: song } = TENANTS;
  signStack(build, drugstore.x, drugstore.y, [
    { paint: drugs, glow: 1.9 }, { paint: dentist, glow: 1.25 }, { paint: massage, glow: 1.1 }, { paint: school, glow: 1.6 }, { paint: eyes, glow: 1.7 },
    { paint: izakaya, glow: 1.9 }, { paint: sushi, glow: 1.2 }, { paint: vacant, glow: 0.6 }, { paint: mahjong, glow: 1.9 }, { paint: sauna, glow: 1.8 },
  ], { frame: 0xb6b2a6 });
  signStack(build, ramen.x, ramen.y, [
    { paint: pawn, glow: 1.9 }, { paint: meat, glow: 2.1 }, { paint: noodles, glow: 2 }, { paint: fortune, glow: 1.9 }, { paint: bar, glow: 2.2 },
    { paint: comics, glow: 1.6 }, { paint: english, glow: 1.15 }, { paint: hair, glow: 0.9 }, { paint: vacant, glow: 0.5 },
  ]);
  // 家電行自己佔了一到五樓，別家都在六樓以上。
  signStack(build, appliance.x, appliance.y, [
    { paint: sauna, glow: 1.8 }, { paint: cow, glow: 1.7 }, { paint: english, glow: 1.2 }, { paint: vacant, glow: 0.5 }, { paint: school, glow: 1.3 },
    { paint: pawn, glow: 1.9 }, { paint: sushi, glow: 1.2 }, { paint: meat, glow: 2 }, { paint: song, glow: 1.4 },
  ], { frame: 0xb6b2a6 });
  tallSign(build, { ...grill, out: 0.8, thick: 0.95, paint: yakiniku, glow: 2.2, px: 28 });
  neonBar(build, -58.7, 14.4);
  // カラオケ：燈箱的外面再彎一圈霓虹。
  const box: FinBox = { ...tower, out: 0.8, thick: 0.95, paint: karaoke, glow: 1.8, px: 22 };
  tallSign(build, box);
  neonBorder(build, box, 'pink', -0.16);
}

/** 二樓以上的全部。 */
export function towers(build: Build): void {
  for (const id of Object.keys(MASSES) as Tower[]) {
    const { x0, x1, top } = MASSES[id];
    const front = FRONTS[id];
    storeys(build, { ...front, x0, x1, top: top - 0.3 });
    roofTop(build, { ...ROOFS[id], x0, x1, top, back: DEEP, skin: front.skin, color: front.color });
    build.parts[front.skin].push(only(block(x0, x1, 0, top - 3.2, DEEP, 0, shade(front.color, 0.92)), 'back'));
  }
  // 高過隔壁的那一段側牆，與街角朝北的那一面。
  for (const [x0, x1, y0, y1, color, side] of [
    [-116, -85, 0, 126.8, 0x8f8b80, 'right'], [-57, -56, 0, 100.8, 0xb3b0a4, 'left'], [52.6, 53, 0, 114.8, 0x33363f, 'left'],
    [76, 76.6, 0, 114.8, 0x33363f, 'right'], [-84, -83, 0, 74.8, 0x7e7263, 'left'], [-59, -58, 0, 74.8, 0x7e7263, 'right'], [-116, -115, 0, 126.8, 0x8f8b80, 'left'],
    [52, 52.3, 0, 88.8, 0x525b63, 'right'], [77.1, 78, 0, 96.8, 0x7d5141, 'left'],
  ] as const) {
    build.parts.stucco.push(only(block(x0, x1, y0, y1, DEEP, 0, color), side));
  }
  details(build);
  finSigns(build);
  placed(build, 90, [MASSES.corner.x1, 0, 0], cornerSide);
}
