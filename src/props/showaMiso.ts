// 5-3 昭和商店街南側：「味噌・しょうゆ」。這條街最老的一間：厚白灰泥的二樓開著虫籠窗，瓦庇上立著一塊金字的木招牌。
// 起點的近鏡頭就貼著它的西半邊：敞開的店面一排大木桶，堆得尖尖的味噌一桶一個顏色，後面疊著醬油桶、一升瓶與大杉桶。
// 單位是英尺；正面朝 +Z（北），x 往西，牆面在 z = 0，y = 0 是柏油。
import { Vector3 } from 'three';
import type { LightPanel } from '../render/lightBake';
import { streaks } from './alleyKit';
import { timber } from './backyardHouses';
import { dim } from './cinemaKit';
import { chunk } from './diningRoomKit';
import type { Rgb } from './interiorKit';
import { fillBox, flat, write, type SignPainter } from './japanSigns';
import { cutout, oval } from './nightNorthKit';
import { chamber, emptyRoom, furnish, pendant, quad, sheet, spread, type Room } from './nightSouthKit';
import { bar, block, only, polygons, shade } from './partShapes';
import type { Spot } from './plazaStores';
import { groundFrame, houseBlock, innerFrame, innerSides, timberShell, transom, type TimberHouse } from './showaHouseKit';
import { crack, frosted, lathe, lattice, planks, powerOf, shadeLamp, signBoard, slidingDoors, type ShowaHouse, type ShowaShop } from './showaKit';
import { smooth, tiledPent } from './showaRoofKit';
import { board, enamelPlate, hung, norenPaint, paperStrip, priceTag } from './showaSignKit';
import { panel, type Opening } from './storefrontKit';

const [X0, X1] = [-84, -56] as const;
const FRAME = 0x3b2a1e;
const PLASTER = 0xcdc2a6;
const HOUSE: TimberHouse = { x: [X0, X1], depth: 32, eave: 18.2, tone: 0x54595c, clad: 'mortar', color: PLASTER, from: 11.2, frame: FRAME, windows: [] };
/** 一樓的三間：格子窗、門口、敞開的店面；二樓兩扇虫籠窗。 */
const GRILLE: Spot = [-83.55, -77.2];
const DOOR: Spot = [-76.75, -71.4];
const OPEN: Spot = [-70.95, -56.45];
const CAGES: readonly Opening[] = [[-82.6, -77.9, 12.9, 15.5], [-62.1, -57.4, 12.9, 15.5]];

const SIGN = board({ text: '味噌・しょうゆ', ground: '#4a2f1c', ink: '#ffd98a', font: 'mincho', shadow: '#1f1209', wide: 0.76, line: '#8a6432', seed: 301 });
const NOREN = norenPaint('みそ', '#7a3f22', '#f4e6cc', 4);
/** 水引暖簾：藍底，一個一個白圈裡的字。 */
const VALANCE: SignPainter = (pen, width, height) => {
  fillBox(pen, '#2b3654', 0, 0, width, height);
  for (let index = 0; index < 9; index += 1) {
    const x = (width * (index + 0.5)) / 9;
    [pen.strokeStyle, pen.lineWidth] = ['#e9e2cf', height * 0.06];
    pen.beginPath();
    pen.arc(x, height * 0.52, height * 0.34, 0, Math.PI * 2);
    pen.stroke();
    write(pen, 'み', [x - height * 0.22, height * 0.3, height * 0.44, height * 0.44], { color: '#e9e2cf', font: 'mincho', weight: 900 });
    if (index > 0) {
      pen.clearRect((width * index) / 9 - 1, height * 0.3, 2, height);
    }
  }
};
/** 醬油桶的桶蓋：一片一片的木板、烙上去的字。 */
const cask: SignPainter = (pen, width, height) => {
  fillBox(pen, '#b98d58', 0, 0, width, height);
  for (let index = 1; index < 6; index += 1) {
    fillBox(pen, 'rgba(60,34,14,0.55)', (width * index) / 6, 0, width * 0.014, height);
    fillBox(pen, `rgba(255,226,170,${index % 2 === 0 ? '0.12' : '0.03'})`, (width * index) / 6, 0, width / 6, height);
  }
  [pen.strokeStyle, pen.lineWidth] = ['#3a1f10', width * 0.035];
  pen.beginPath();
  pen.arc(width / 2, height / 2, width * 0.3, 0, Math.PI * 2);
  pen.stroke();
  write(pen, '醤', [width * 0.3, height * 0.29, width * 0.4, height * 0.42], { color: '#3a1f10', font: 'mincho', weight: 900 });
};

/** 木桶：一片一片深淺不同的桶板、兩道竹箍、上緣的厚度；radius 是桶口，底下收一點。 */
function tub({ solid, low, rng }: Room, x: number, z: number, radius: number, high: number, color: number): void {
  const sides = low ? 8 : 20;
  const ring = (share: number, y: number): Vector3[] => Array.from({ length: sides + 1 }, (_, index) => {
    const angle = (index / sides) * Math.PI * 2;
    return new Vector3(x + Math.sin(angle) * radius * share, y, z + Math.cos(angle) * radius * share);
  });
  const [foot, top, inside] = [ring(0.88, 0.08), ring(1, high), ring(0.9, high)];
  const pairs = foot.slice(1).map((_, index) => [index, index + 1] as const);
  const at = (points: readonly Vector3[], index: number): Vector3 => points[index] ?? new Vector3();
  solid.push(
    polygons(pairs.map(([a, b]) => [at(foot, a), at(foot, b), at(top, b), at(top, a)]), pairs.map(() => shade(color, 0.78 + 0.4 * rng()))),
    polygons(pairs.map(([a, b]) => [at(top, a), at(top, b), at(inside, b), at(inside, a)]), shade(color, 1.2)),
    ...[0.2, 0.74].map((share) => lathe(
      low, [[radius * (0.89 + 0.12 * share), high * share - 0.07], [radius * (0.9 + 0.12 * share), high * share + 0.09]], x, 0.04, z, 0xc2a05a, sides,
    )),
  );
}

/** 桶裡堆得高高的味噌：木匙一刀一刀由下往上抹出來的面，深淺交錯。 */
function heap({ solid, low, rng }: Room, x: number, y: number, z: number, radius: number, color: number): void {
  const sides = low ? 7 : 19;
  const levels: readonly Spot[] = low ? [[1, 0], [0.74, 0.5], [0.04, 0.98]] : [[1, 0], [0.97, 0.16], [0.86, 0.38], [0.66, 0.62], [0.38, 0.84], [0.04, 0.96]];
  // 每一刀的寬窄、深淺都差一點，往上斜斜地收。
  const strokes = Array.from({ length: sides }, () => ({ out: 0.94 + 0.1 * rng(), tone: 0.9 + 0.18 * rng() }));
  const at = (stroke: number, [share, up]: Spot): Vector3 => {
    const angle = ((stroke + 1.7 * up) / sides) * Math.PI * 2;
    const reach = radius * share * (up > 0.1 && up < 0.9 ? (strokes[stroke % sides]?.out ?? 1) : 1);
    return new Vector3(x + Math.sin(angle) * reach, y + up, z + Math.cos(angle) * reach);
  };
  const [faces, tones]: [Vector3[][], number[]] = [[], []];
  strokes.forEach(({ tone }, stroke) => {
    levels.slice(1).forEach((upper, index) => {
      const lower = levels[index] ?? upper;
      faces.push([at(stroke, lower), at(stroke + 1, lower), at(stroke + 1, upper), at(stroke, upper)]);
      tones.push(shade(color, tone * (0.92 + 0.07 * index)));
    });
  });
  solid.push(polygons(faces, tones));
}
/** 插在味噌裡的木匙。 */
function paddle({ solid }: Room, [x, y, z]: readonly [number, number, number], lean: number): void {
  const outline: readonly Spot[] = [[-0.05, 0.5], [-0.2, 0.3], [-0.22, -0.2], [0.22, -0.2], [0.2, 0.3], [0.05, 0.5], [0.05, 1.7], [-0.05, 1.7]];
  solid.push(cutout(outline, 0, 0xb98f5a).rotateX(-0.3).rotateZ(lean).translate(x, y, z));
}

const MISO = [
  ['白みそ', '百四十円', 0xd9bf8c], ['米みそ', '百二十円', 0xb58a50], ['麦みそ', '百十円', 0x94683f], ['赤みそ', '百三十円', 0x743f28], ['豆みそ', '百六十円', 0x46291c],
] as const;
const PALE = 0xb08a58;
/** 側牆上木框的價目板：與桶子上的牌子一樣的價錢，從右邊寫起。 */
const PRICES: SignPainter = (pen, width, height) => {
  fillBox(pen, '#4a3220', 0, 0, width, height);
  fillBox(pen, '#e4d5b2', width * 0.035, height * 0.05, width * 0.93, height * 0.9);
  for (const [index, [name, price]] of MISO.entries()) {
    const x = width * (0.8 - 0.17 * index);
    write(pen, name, [x, height * 0.11, width * 0.12, height * 0.35], { color: '#1d1a17', vertical: true, weight: 800 });
    write(pen, price, [x, height * 0.52, width * 0.12, height * 0.37], { color: '#a8281c', vertical: true, weight: 800 });
  }
};

function store(shop: ShowaShop): void {
  const { parts, faces, options, low } = shop;
  const room = emptyRoom(options, 5091);
  const { solid, rng } = room;
  const [span, back] = [[X0 + 0.4, X1 - 0.4] as const, -12];
  chamber(room, [...span, 0.06, 9.1], [back, -0.44], 0x7a7062, 0xb59b70, 0x5f4a36);
  innerFrame(room, span, back, 3, 9.1, 0x553a25);
  innerSides(room, span, [back, -0.44], 3, 9.1, 0x553a25, 'right');

  // 前排五個大桶，每一桶插一塊價錢牌。
  const tag = [1.2, 0.8] as const;
  for (const [index, [name, price, color]] of MISO.entries()) {
    const [x, z] = [-69.35 + 2.82 * index, -1.72 - 0.12 * (index % 2)];
    tub(room, x, z, 1.24, 2.35, PALE);
    heap(room, x, 2.3, z, 1.12, color);
    faces.push({ size: tag, shape: flat(tag, [x + 0.1, 3.5, z + 0.6], 180, -14), paint: priceTag(name, price), glow: 0.95, px: 84 });
  }
  paddle(room, [-66.95, 2.85, -2.15], 0.4);
  paddle(room, [-61.3, 2.85, -2.2], -0.35);
  // 第二排：矮台上的醃菜桶與一疊醬油桶，桶蓋朝街。
  solid.push(chunk(-70.8, -62.4, 0.08, 1.3, -5.7, -4.1, 0x6f4b2e));
  const lid = [1.52, 1.52] as const;
  for (const [x, y] of [[-69.6, 2.2], [-67.75, 2.2], [-65.9, 2.2], [-68.68, 3.82], [-66.82, 3.82]] as const) {
    const around = lathe(low, [[0.86, -1.6], [0.93, -0.8], [0.86, 0]], 0, 0, 0, 0xa8814e, 16).rotateX(Math.PI / 2).translate(x, y, -4.1);
    solid.push(
      around, lathe(low, [[0.9, -0.34], [0.89, -0.14]], 0, 0, 0, 0xd0b069, 16).rotateX(Math.PI / 2).translate(x, y, -4.1),
      cutout(oval(x, y, 0.86, 0.86, 0, low ? 315 : 340, low ? 7 : 17), -4.12, 0x8a6236),
    );
    faces.push({ size: lid, shape: lidShape(lid[0] / 2, low).translate(x, y, -4.06), paint: cask, glow: 0.8, px: 56 });
  }
  // 西邊角落的大杉桶，比人還高。
  tub(room, -59.3, -8.4, 2.45, 6.3, shade(PALE, 0.8));
  solid.push(cutout(oval(0, 0, 2.3, 2.3, 0, low ? 315 : 345, low ? 7 : 23), 0, 0x7a5a38).rotateX(-Math.PI / 2).translate(-59.3, 6.34, -8.4));
  // 後牆：三層架子上一排一排的一升瓶，貼著白的標籤。
  for (const [row, y] of [3.5, 5.15, 6.8].entries()) {
    solid.push(chunk(-71, -62.2, y - 0.1, y, back, back + 0.8, 0x6a4a2e));
    const faces_: Vector3[][] = [];
    const tones: number[] = [];
    for (let x = -70.7; x < -62.5; x += low ? 1.1 : 0.5) {
      const [half, z] = [low ? 0.36 : 0.19, back + 0.62];
      const glass = [0x3a1a0c, 0x4a2410, 0x24301a][row] ?? 0x3a1a0c;
      faces_.push(
        quad(x - half, x + half, y, y + 0.86, z),
        [new Vector3(x - half, y + 0.86, z), new Vector3(x + half, y + 0.86, z), new Vector3(x + half * 0.36, y + 1.12, z), new Vector3(x - half * 0.36, y + 1.12, z)],
        quad(x - half * 0.36, x + half * 0.36, y + 1.12, y + 1.4, z), quad(x - half * 0.8, x + half * 0.8, y + 0.2, y + 0.68, z + 0.02),
      );
      tones.push(shade(glass, 0.9 + 0.5 * rng()), shade(glass, 1.5), row === 1 ? 0xb8342a : 0xd9d0b8, [0xe9e0c6, 0xe0c88a, 0xe9e0c6][row] ?? 0xe9e0c6);
    }
    solid.push(polygons(faces_, tones));
  }
  // 櫃台上的秤與一疊經木；左邊的帳場。
  solid.push(chunk(-62, -57.6, 0.08, 2.9, -5.4, -4.2, 0x6a452a), chunk(-62.1, -57.5, 2.9, 3, -5.5, -4.1, 0x9a7044), chunk(-60.6, -59.2, 3, 3.5, -5, -4.5, 0x3f5f52));
  solid.push(
    ...[-60.55, -59.25].map((x) => lathe(low, [[0.06, 0], [0.06, 0.24], [0.5, 0.28], [0.54, 0.34]], x, 3.5, -4.75, 0xc9a24a, 12)),
    chunk(-61.8, -61.1, 3, 3.3, -5.1, -4.5, 0xe0cfa0),
  );
  solid.push(
    chunk(-82, -77.6, 0.08, 2.6, -8, -6.4, 0x5f4028), sheet(-82.6, -77, 3.4, 7.6, back + 0.12, 0x5a3c26, 4, 1), sheet(-82.3, -77.3, 3.7, 7.3, back + 0.16, 0xcdb78c, 3, 3),
  );
  // 橫桿上掛的柄杓、曬乾的辣椒串。
  solid.push(sheet(OPEN[0], OPEN[1], 7.72, 7.8, -0.72, 0xa98a54));
  for (const [index, x] of (low ? [-68.6, -64.4, -60.2] : [-69.9, -68.7, -67.4, -65.4, -64.1, -62.9]).entries()) {
    const drop = 0.1 * (index % 3);
    solid.push(
      sheet(x - 0.04, x + 0.04, 6.35 - drop, 7.72, -0.7, 0xb89a62),
      lathe(low, [[0.2, 0], [0.24, 0.06], [0.25, 0.38]], x, 6 - drop, -0.7, index % 2 === 0 ? 0xb3884c : 0xa3a8a4, 10),
    );
  }
  for (const x of low ? [-57.9] : [-59, -58.35, -57.7]) {
    // 一根一根細細彎彎的辣椒，往四面八方翹。
    solid.push(sheet(x - 0.015, x + 0.015, 5.9, 7.72, -0.72, 0xb89a62), ...Array.from({ length: low ? 4 : 13 }, (_, index) => {
      const pod: readonly Spot[] = [[-0.05, 0], [-0.065, -0.2], [0.03, -0.44], [0.035, -0.2], [0.05, 0]];
      const [tone, lean, y] = [0.7 + 0.5 * rng(), (index % 2 === 0 ? 1 : -1) * (0.25 + 0.6 * rng()), 7.5 - ((low ? 1.3 : 1.5) * index) / (low ? 4 : 13)];
      return cutout(pod, 0, shade(0xa3261a, tone)).scale(low ? 2.2 : 1.1, low ? 1.4 : 1, 1).rotateZ(lean).translate(x, y, -0.7 + 0.02 * (index % 3));
    }));
  }
  const prices = [2.7, 1.9] as const;
  faces.push({ size: prices, shape: flat(prices, [span[1] - 0.2, 5.75, -3.1], 270), paint: PRICES, glow: 0.82, px: 60 });
  const strip = [0.62, 2.3] as const;
  for (const [x, z, words, ink] of [
    [-70.4, -0.5, '量り売り', '#1d1a17'], [-56.95, -0.5, '新みそ入荷', '#b8281c'], [-61.6, back + 0.14, 'たまり', '#1d1a17'], [-60.8, back + 0.14, '酢・みりん', '#1d1a17'],
  ] as const) {
    faces.push({ size: strip, shape: flat(strip, [x, 6.1, z]), paint: paperStrip(words, ink), glow: 0.86, px: 60 });
  }
  const lamps: readonly (readonly [number, number, Rgb])[] = [
    [-67.6, -2.6, [1.35, 0.92, 0.48]], [-60.8, -2.6, [1.35, 0.92, 0.48]], [-66, -8.2, [1.1, 0.76, 0.4]], [-79.6, -5.4, [1, 0.7, 0.38]],
  ];
  for (const [x, z] of lamps) {
    pendant(room, x, 6.8, z, 0.55, 9.1, 0xd9d3c2, [3, 2.1, 1.05]);
  }
  furnish(parts, room, lamps.map(([x, z, light]) => ({ at: [x, 6.6, z + 0.7], light, reach: 4.2 })));
}

/** 圓的桶蓋：貼圖照著圓裁。 */
function lidShape(radius: number, low: boolean): ReturnType<typeof cutout> {
  const shape = cutout(oval(0, 0, radius, radius, 0, low ? 315 : 340, low ? 7 : 17), 0, 0xffffff);
  const [uv, points] = [shape.getAttribute('uv'), shape.getAttribute('position')];
  for (let index = 0; index < uv.count; index += 1) {
    uv.setXY(index, 0.5 + points.getX(index) / (2 * radius), 0.5 + points.getY(index) / (2 * radius));
  }
  shape.deleteAttribute('color');
  return shape;
}

function groundFloor(shop: ShowaShop): void {
  const { parts, faces, low, rng } = shop;
  groundFrame(shop, [[X0, GRILLE[0]], [GRILLE[1], DOOR[0]], [DOOR[1], OPEN[0]], [OPEN[1], X1]], 8.3, FRAME);
  parts.stucco.push(panel(X0, X1, 8.75, 11.2, 0, shade(PLASTER, 0.86)));
  // 左邊：腰板、細格子，後面的紙門透著光。
  const cuts = spread(...GRILLE, low ? 2 : 8);
  parts.wood.push(
    planks(cuts.slice(1).map((right, index) => quad(cuts[index] ?? GRILLE[0], right - 0.02, 0.3, 2.3, -0.06)), 0x5a4029, Math.PI / 2, rng),
    timber([...GRILLE], [2.3, 2.55], [-0.5, 0.04], FRAME, rng, 'front', 'up'),
  );
  parts.stone.push(
    only(block(...GRILLE, 0, 0.3, -0.3, 0.02, 0x8a857a), 'front', 'up'), only(block(...DOOR, 0, 0.12, -0.7, -0.02, 0x97928a), 'front', 'up'),
    only(block(...OPEN, 0, 0.08, -0.9, 0, 0x8f8a7e), 'front', 'up'),
  );
  lattice(shop, [...GRILLE, 2.55, 8.3], 0.02, FRAME, 0.27);
  parts.inside.push(frosted(shop, [...GRILLE, 2.55, 8.3], -0.36, dim([0.9, 0.58, 0.28], powerOf(shop))));
  transom(shop, [...DOOR, 7.1, 8.3], FRAME, [0.95, 0.62, 0.3]);
  slidingDoors(shop, [...DOOR, 0.12, 6.9], -0.18, { leaves: 2, kick: 2, grid: [2, 3], color: FRAME, slid: { 0: 2.2 } });
  // 門楣上面一長條的水引暖簾。
  const strip = [X1 - X0 - 1.2, 1.12] as const;
  faces.push({ size: strip, shape: hung(strip, [(X0 + X1) / 2, 9.2, 0.24], 9, 0.12, low), paint: VALANCE, cloth: true, px: 36 });
  parts.wood.push(only(bar([X0 + 0.5, 9.74, 0.2], [X1 - 0.5, 9.74, 0.2], 0.09, 0x9a7a4c), 'left', 'right', 'down'));
  const plate = [0.34, 1.9] as const;
  faces.push({ size: plate, shape: flat(plate, [(OPEN[1] + X1) / 2, 5, 0.04]), paint: enamelPlate('ゆうひ町一丁目', '#23407a', '#f4f0e2', 303, { vertical: true }), px: 72 });
  const cloth = [4.9, 2.2] as const;
  faces.push({ size: cloth, shape: hung(cloth, [(DOOR[0] + DOOR[1]) / 2, 5.86, 0.02], 4, 0.15, low), paint: NOREN, cloth: true, px: 72 });
  parts.wood.push(only(bar([DOOR[0], 6.93, -0.04], [DOOR[1], 6.93, -0.04], 0.1, 0x9a7a4c), 'left', 'right', 'up', 'down'));
}

/** 二樓：虫籠窗、簷下一道厚的線腳；瓦庇上立著的大招牌，自己有一片小屋頂。 */
function upstairs(shop: ShowaShop): void {
  const { parts, options, low, rng } = shop;
  for (const [x0, x1, y0, y1] of CAGES) {
    parts.inside.push(frosted(shop, [x0, x1, y0, y1], 0.015, dim([0.62, 0.38, 0.17], powerOf(shop))));
    const bars = spread(x0, x1, low ? 5 : 11);
    parts.stucco.push(
      ...bars.slice(1, -1).map((x) => only(block(x - 0.12, x + 0.12, y0, y1, 0.02, 0.2, shade(PLASTER, 1.02)), 'front', 'left', 'right')),
      ...([[x0 - 0.34, x1 + 0.34, y1, y1 + 0.34], [x0 - 0.34, x1 + 0.34, y0 - 0.34, y0], [x0 - 0.34, x0, y0, y1], [x1, x1 + 0.34, y0, y1]] as const).map(([a, b, c, d]) =>
        only(block(a, b, c, d, 0, 0.26, shade(PLASTER, 1.05)), 'front', 'left', 'right', 'up', 'down')),
    );
  }
  parts.stucco.push(
    only(block(X0 + 0.42, X1 - 0.42, 17.5, 17.95, 0, 0.45, shade(PLASTER, 1.04)), 'front', 'down'),
    only(block(X0 + 0.42, X1 - 0.42, 17.95, 18.5, 0, 0.9, PLASTER), 'front', 'down'),
  );
  crack(shop, [-79.2, 17.3], -70, 1.3, 0);
  crack(shop, [-61.2, 12.2], 30, 1.2, 0);
  parts.stains.push(streaks(options.detail)((X0 + X1) / 2, 26, 17.4, low ? 5 : 12, 2, 0, 302));

  const [a, b] = [-76.8, -63.2];
  signBoard(shop, [a, b, 12.05, 14.5], 1.45, SIGN, 0x2f1e12, { thick: 0.35, px: 64 });
  for (const x of [a + 0.9, b - 0.9]) {
    parts.wood.push(
      timber([x - 0.15, x + 0.15], [10.4, 14.5], [0.8, 1.08], FRAME, rng, 'back', 'left', 'right'),
      only(bar([x, 13.6, 0], [x, 13.6, 0.9], 0.18, FRAME), 'left', 'right', 'up', 'down'),
    );
  }
  // 招牌的小屋頂：兩面斜、頂上一條脊。
  const tone = 0x5f6568;
  const at = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);
  parts.kawara.push(
    smooth(polygons([
      [at(a - 0.3, 14.62, 2.1), at(b + 0.3, 14.62, 2.1), at(b + 0.3, 15.12, 1.25), at(a - 0.3, 15.12, 1.25)],
      [at(b + 0.3, 14.62, 0.4), at(a - 0.3, 14.62, 0.4), at(a - 0.3, 15.12, 1.25), at(b + 0.3, 15.12, 1.25)],
    ], tone), a, b),
    smooth(only(block(a - 0.3, b + 0.3, 14.5, 14.62, 2.04, 2.1, shade(tone, 0.8)), 'front')),
    smooth(only(block(a - 0.4, b + 0.4, 15.02, 15.34, 1.1, 1.4, shade(tone, 0.95)), 'front', 'back', 'up', 'left', 'right'), a, b),
  );
  parts.wood.push(
    polygons([[at(a - 0.3, 14.5, 0.4), at(b + 0.3, 14.5, 0.4), at(b + 0.3, 14.5, 2.08), at(a - 0.3, 14.5, 2.08)]], 0x3a281b),
    ...[a - 0.3, b + 0.3].map((x, index) => {
      const end = [at(x, 14.5, 0.4), at(x, 14.5, 2.1), at(x, 14.62, 2.1), at(x, 15.12, 1.25), at(x, 14.62, 0.4)];
      return polygons([index === 0 ? end : end.reverse()], 0x4a3423);
    }),
  );
}

function build(shop: ShowaShop): void {
  groundFloor(shop);
  store(shop);
  tiledPent(shop, [X0 + 0.02, X1 - 0.02], { high: 11.25, foot: 9.85, out: 2.95, wood: FRAME, tone: 0x595e61 });
  for (const x of [-80.4, -70.9]) {
    shadeLamp(shop, [x, 8.9, 1.35], 0, 0x6d5a3a);
  }
  timberShell(shop, HOUSE);
  upstairs(shop);
}

const WARM = 0xffba70;
export const MISO_SHOP: ShowaHouse = {
  build,
  blocks: [houseBlock(HOUSE)],
  solids: [houseBlock(HOUSE)],
  lights: [
    { at: [-63.7, 4.6, 0.4], facing: 180, size: [14, 6], color: WARM, strength: 1.15 },
    { at: [-74.1, 4.2, 0.4], facing: 180, size: [5, 5.4], color: WARM, strength: 0.55 },
    { at: [-80.4, 5.3, 0.4], facing: 180, size: [6, 5.4], color: 0xffa85c, strength: 0.4 },
    ...[-80.4, -70.9].map((x): LightPanel => ({ at: [x, 8.7, 1.35], facing: 'down', size: [0.9, 0.9], color: 0xffc27c, strength: 0.42, focus: 1.6 })),
  ],
};
