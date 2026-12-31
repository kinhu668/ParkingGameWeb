// 5-3 昭和商店街南側：「洋品・毛糸」。抹綠灰泥的看板建築，頂上一道圓弧；酒紅與奶油色條紋的布棚下，左邊的櫥窗站著三個穿好衣服的半身模特兒，
// 後面垂著一匹一匹的花布；右邊是一格一格的毛線球。單位是英尺；正面朝 +Z（北），x 往西，牆面在 z = 0，y = 0 是柏油。
import { CircleGeometry } from 'three';
import type { LightPanel } from '../render/lightBake';
import { createRng } from '../core/rng';
import { streaks } from './alleyKit';
import { dim } from './cinemaKit';
import { tiled } from './diningKit';
import { chunk, stacked } from './diningRoomKit';
import { fluorescent } from './interiorKit';
import { fillBox, flat, write, type SignPainter } from './japanSigns';
import { clothAwning } from './mainSouthKit';
import { cutout, oval, rim } from './nightNorthKit';
import { chamber, emptyRoom, furnish, pendant, sheet, spread, type Room } from './nightSouthKit';
import { bar, block, only, shade } from './partShapes';
import type { Spot } from './plazaStores';
import { billboardShell, showWindow, type Billboard } from './showaHouseKit';
import { crack, frosted, lathe, mortar, powerOf, signBoard, slidingDoors, type ShowaHouse, type ShowaShop } from './showaKit';
import { board, paperStrip } from './showaSignKit';
import { woodWindow } from './showaWindowKit';
import type { BuildingBlock, Opening } from './storefrontKit';

const [X0, X1] = [40, 61] as const;
const WALL = 0x78967f;
const PAINT = 0xd2c6a6;
const BODY: Billboard = { x: [X0, X1], depth: 32, top: 20.6, color: WALL, tin: 0x8a7a6a };
const CLOTHES: Opening = [41, 49.4, 1.9, 7.1];
const DOOR: Opening = [50.1, 54.1, 0, 7.1];
const YARN: Opening = [54.8, 60, 1.9, 7.1];
const UPPER: readonly Opening[] = [[41.5, 45, 13.4, 17.3], [48.6, 52.4, 13.4, 17.3], [56, 59.5, 13.4, 17.3]];

const SIGN = board({ text: '洋品・毛糸', ground: '#8a3a5a', ink: '#fbf3ee', wide: 0.84, line: '#e8c8a8', seed: 261 });
/** 鈴蘭燈（x = 46）左邊的小招牌。 */
const LESSONS = board({ text: '編物教室', ground: '#e6d8c6', ink: '#8a3a5a', wide: 0.84, line: '#8a3a5a', seed: 266 });

/** 圓弧中間的店徽：一個「糸」。 */
const thread: SignPainter = (pen, width, height) => {
  fillBox(pen, '#d2c6a6', 0, 0, width, height);
  write(pen, '糸', [width * 0.2, height * 0.2, width * 0.6, height * 0.6], { color: '#4a5a4a', font: 'mincho', weight: 900 });
};
/** 垂下來的六匹布：直條、格子、水玉、小花，每一匹的顏色都不一樣。 */
const fabrics: SignPainter = (pen, width, height) => {
  const rng = createRng(262);
  const cloths = [['#d9cba4', '#a8433a'], ['#3f6a86', '#dfe6e2'], ['#c9786e', '#f6ead6'], ['#4f7a5c', '#e8dfc0'], ['#d9a640', '#7a3a22'], ['#7a5a86', '#eadfe4']] as const;
  const each = width / cloths.length;
  cloths.forEach(([ground, ink], index) => {
    const left = each * index;
    fillBox(pen, ground, left, 0, each, height);
    if (index % 3 === 0) {
      for (let x = 0; x < 9; x += 1) {
        fillBox(pen, ink, left + (each * (x + 0.3)) / 9, 0, each * 0.035, height);
      }
    } else if (index % 3 === 1) {
      for (let line = 0; line < 14; line += 1) {
        pen.globalAlpha = 0.55;
        fillBox(pen, ink, left, (height * line) / 14, each, height * 0.024);
        fillBox(pen, ink, left + (each * (line % 6)) / 6, 0, each * 0.05, height / 14);
        pen.globalAlpha = 1;
      }
    } else {
      pen.fillStyle = ink;
      for (let dot = 0; dot < 90; dot += 1) {
        pen.beginPath();
        pen.arc(
          left + each * ((dot % 6) + 0.5 + 0.4 * (Math.floor(dot / 6) % 2)) * 0.155, (height * (Math.floor(dot / 6) + 0.5)) / 15, each * (0.02 + 0.018 * rng()), 0, Math.PI * 2,
        );
        pen.fill();
      }
    }
    // 布的皺褶：一道亮、一道暗。
    const fold = pen.createLinearGradient(left, 0, left + each, 0);
    [[0, 0.5], [0.12, 0], [0.4, 0.22], [0.55, 0], [0.8, 0.24], [1, 0.5]].forEach(([at = 0, dark = 0]) => {
      fold.addColorStop(at, `rgba(30,18,12,${String(dark)})`);
    });
    pen.fillStyle = fold;
    pen.fillRect(left, 0, each, height);
  });
};
/** 毛線的格子：木架一格一格，每一格疊著幾球同一個顏色的毛線，球上一圈一圈的線。 */
const yarns: SignPainter = (pen, width, height) => {
  const rng = createRng(263);
  const inks = ['#c8402e', '#e0a52e', '#4f8a5c', '#d98aa4', '#3f6fa4', '#e8dfc8', '#7a4a86', '#8a5a3a', '#e07f46', '#5fa0a4', '#b8384e', '#c9b48a'] as const;
  fillBox(pen, '#3a271a', 0, 0, width, height);
  const [columns, rows] = [6, 5];
  const [w, h] = [width / columns, height / rows];
  for (let cell = 0; cell < columns * rows; cell += 1) {
    const [left, top, ink] = [w * (cell % columns), h * Math.floor(cell / columns), inks[(cell * 5 + Math.floor(cell / columns)) % inks.length] ?? '#c8402e'];
    for (const [x, y] of [[0.24, 0.72], [0.52, 0.74], [0.79, 0.72], [0.38, 0.47], [0.66, 0.46]] as const) {
      const [cx, cy, r] = [left + w * x, top + h * y, w * 0.17];
      const ball = pen.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r);
      ball.addColorStop(0, '#fff6e4');
      ball.addColorStop(0.3, ink);
      ball.addColorStop(1, '#2a1a12');
      pen.fillStyle = ball;
      pen.beginPath();
      pen.arc(cx, cy, r, 0, Math.PI * 2);
      pen.fill();
      [pen.strokeStyle, pen.lineWidth] = ['rgba(255,246,228,0.35)', 1];
      for (let strand = 0; strand < 4; strand += 1) {
        pen.beginPath();
        pen.ellipse(cx, cy, r * 0.92, r * (0.2 + 0.2 * strand), rng() * Math.PI, 0, Math.PI);
        pen.stroke();
      }
    }
    fillBox(pen, '#a57a4c', left, top, w, h * 0.07);
    fillBox(pen, '#a57a4c', left, top, w * 0.045, h);
    fillBox(pen, '#f4edd8', left + w * 0.34, top + h * 0.92, w * 0.32, h * 0.1);
  }
  fillBox(pen, '#a57a4c', 0, height * 0.985, width, height * 0.015);
};

/** 半身的模特兒：上衣或洋裝、脖子、下面一根支柱與圓座；從側面看是扁的。 */
function figure({ solid, low }: Room, x: number, y: number, z: number, blouse: number, skirt: number | undefined, trim: number): void {
  const part = (outline: readonly Spot[], color: number): void => {
    solid.push(lathe(low, outline, 0, 0, 0, color, 12).scale(1, 1, 0.66).translate(x, y, z));
  };
  const foot = skirt === undefined ? 1.15 : 0.35;
  part([[0.62, 0], [0.6, 0.06], [0.05, 0.12], [0.05, foot + 0.1]], 0x4a3020);
  if (skirt !== undefined) {
    part([[0.86, 0.35], [0.72, 1.1], [0.4, 1.86]], skirt);
  }
  part([[skirt === undefined ? 0.52 : 0.42, foot + (skirt === undefined ? 0 : 1.4)], [0.37, 1.95], [0.48, 2.55], [0.56, 2.95], [0.44, 3.22], [0.17, 3.36]], blouse);
  part([[0.15, 3.33], [0.13, 3.62], [0.02, 3.68]], 0xd9b48c);
  // 領子與前襟的一排鈕釦。
  solid.push(
    cutout([[x - 0.26, y + 3.28], [x, y + 2.86], [x + 0.26, y + 3.28], [x, y + 3.16]], z + 0.36, trim), sheet(x - 0.02, x + 0.02, y + 1.98, y + 2.9, z + 0.385, trim),
    ...(low ? [] : [-1, 1].map((side) => cutout(oval(x + side * 0.6, y + 2.92, 0.17, 0.27, 0, 315, 7), z + 0.05, shade(blouse, 0.9)))),
  );
}

function displays(shop: ShowaShop): void {
  const { parts, faces, options, low } = shop;
  const room = emptyRoom(options, 5071);
  const { solid } = room;
  const [x0, x1, y0] = CLOTHES;
  chamber(room, [x0, x1, y0 - 0.1, 7.6], [-3.1, -0.42], 0xa88a62, 0xe0d2b4, 0xcdbf9e);
  const drop = [7.6, 4.2] as const;
  faces.push({ size: drop, shape: flat(drop, [(x0 + x1) / 2, 4.9, -3.02]), paint: fabrics, glow: 0.72, px: 56 });
  solid.push(chunk(x0 + 0.1, x1 - 0.1, y0 - 0.1, y0 + 0.5, -3, -2.1, 0x9a7a54));
  stacked(room, [x0 + 0.3, x1 - 0.3], y0 + 0.5, 0.62, -2.15, 1.05, [0xc9786e, 0x3f6a86, 0xd9a640, 0x4f7a5c, 0xe0d2b4]);
  figure(room, 42.5, y0, -1.35, 0xf0e8d6, 0x3a5a78, 0x8a2f3a);
  figure(room, 45.2, y0, -1.2, 0xb8384e, undefined, 0xf0e2c0);
  figure(room, 47.9, y0, -1.35, 0xd9b45a, 0x7a4a36, 0x4a3020);
  for (const [x, words, ink] of [[41.45, '新柄入荷', '#b8281c'], [49, '春の婦人服', '#1d1a17']] as const) {
    const size = [0.52, 2] as const;
    faces.push({ size, shape: flat(size, [x, 5.7, -0.5]), paint: paperStrip(words, ink), glow: 0.85, px: 60 });
  }
  room.lights.push(fluorescent((x0 + x1) / 2, 7.02, -0.85, 5.6, dim([2.4, 2.2, 1.8], room.power)));
  furnish(parts, room, spread(x0, x1, 3).slice(0, -1).map((x) => ({ at: [x + 1.4, 6.9, -0.5], light: [1.2, 1, 0.7], reach: 3 })));

  const second = emptyRoom(options, 5072);
  const [a, b, c] = YARN;
  chamber(second, [a, b, c - 0.1, 7.6], [-1.7, -0.42], 0xa88a62, 0xcdb78c, 0xcdbf9e);
  const shelf = [b - a - 0.3, 4.6] as const;
  faces.push({ size: shelf, shape: flat(shelf, [(a + b) / 2, 4.65, -1.62]), paint: yarns, glow: 0.95, px: 60 });
  // 前面的竹籃裝滿毛線球。
  for (const [index, x] of [a + 1.1, (a + b) / 2, b - 1.1].entries()) {
    second.solid.push(lathe(low, [[0.42, 0], [0.58, 0.42], [0.62, 0.42]], x, c, -0.95, 0xa9824c, 11));
    for (const [dx, dy, color] of [[-0.24, 0.42, 0xc8402e], [0.24, 0.42, 0xe8dfc8], [0, 0.56, 0x3f6fa4]] as const) {
      second.solid.push(lathe(low, [[0.06, -0.24], [0.23, -0.12], [0.25, 0.04], [0.16, 0.2], [0.02, 0.25]], x + dx, c + dy + 0.1, -0.9, shade(color, 1 - 0.12 * index), 8));
    }
  }
  furnish(parts, second, spread(a, b, 2).slice(0, -1).map((x) => ({ at: [x + 1.3, 6.9, -0.6], light: [1.15, 0.9, 0.56], reach: 2.6 })));
}

/** 門裡：一排掛著的衣服、櫃台、一盞乳白的燈。 */
function shopRoom(shop: ShowaShop): void {
  const { parts, options, low } = shop;
  const room = emptyRoom(options, 5073);
  const { solid, rng } = room;
  chamber(room, [49.6, 60.4, 0.06, 8.6], [-10.5, -1.8], 0x8a6a48, 0xcdb78c, 0x9a8460);
  solid.push(chunk(51.4, 56, 0.06, 3, -8.6, -7.4, 0x7a4f30), sheet(49.8, 60, 6.44, 6.5, -9.9, 0x5a4a38));
  for (let x = 50; x < 59.6; x += low ? 1.3 : 0.62) {
    solid.push(sheet(
      x, x + (low ? 1.1 : 0.55), 3.3 + 0.6 * rng(), 6.4, -9.85, shade([0xb8384e, 0xe0d2b4, 0x3a5a78, 0xd9b45a, 0x4f7a5c][Math.floor(rng() * 5)] ?? 0xe0d2b4, 0.8 + 0.3 * rng()),
    ));
  }
  pendant(room, 52.1, 6.8, -5, 0.6, 8.6, 0xe0d8c0, [2.8, 2.1, 1.2]);
  furnish(parts, room, [{ at: [52.1, 6.6, -4.6], light: [1.4, 1.04, 0.62], reach: 4.6 }]);
}

function front(shop: ShowaShop): void {
  const { parts, faces, low, options, rng } = shop;
  mortar(shop, [X0, X1, 0, BODY.top], 0, WALL, [CLOTHES, DOOR, YARN, ...UPPER], 0.42);
  for (const [index, [x0, x1, y0]] of [CLOTHES, YARN].entries()) {
    showWindow(shop, [x0, x1, y0, 7.1], index === 0 ? 3 : 2, PAINT);
    parts.enamel.push(tiled([x0 - 0.1, x1 + 0.1], [0.3, y0 - 0.18], 0.045, low ? 1.3 : 0.47, 0xb7a99a, () => shade(0xa8706e, 0.8 + 0.36 * rng())));
    parts.stone.push(only(block(x0 - 0.18, x1 + 0.18, y0 - 0.2, y0, -0.42, 0.05, 0xb5ab96), 'front', 'up', 'left', 'right'));
  }
  parts.stone.push(only(block(X0, X1, 0, 0.3, -0.42, 0.045, 0x86806f), 'front', 'up'));
  // 門檻裡面，接到店裡的地板。
  parts.stone.push(only(block(DOOR[0], DOOR[1], 0, 0.28, -1.86, -0.42, 0x97928a), 'up'));
  slidingDoors(shop, [DOOR[0], DOOR[1], 0.3, 7.1], -0.22, { leaves: 2, kick: 1.5, grid: [1, 2], color: PAINT, slid: { 0: 1.5 } });
  // 樓上：三扇直窗，窗與窗中間三道直的浮雕；頂上一道圓弧。
  const relief = (x0: number, x1: number, y0: number, y1: number, out: number, tone: number): void => {
    parts.stucco.push(only(block(x0, x1, y0, y1, 0, out, shade(WALL, tone)), 'front', 'up', 'down', ...(low ? [] : (['left', 'right'] as const))));
  };
  for (const [index, hole] of UPPER.entries()) {
    relief(hole[0] - 0.22, hole[1] + 0.22, 13.1, 13.38, 0.28, 1.02);
    relief(hole[0] - 0.22, hole[1] + 0.22, 17.42, 17.62, 0.2, 1.04);
    woodWindow(shop, -0.12, { hole, life: index === 1 ? 'dark' : 'curtain', leaves: 2, rows: 3, color: PAINT, bright: 0.85 });
  }
  // 左邊的一組讓開鈴蘭燈的底板（x = 46）。
  for (const middle of [47.3, 54.2]) {
    for (const x of low ? [middle] : [middle - 0.55, middle, middle + 0.55]) {
      relief(x - 0.14, x + 0.14, 12.7, 18.2, 0.14, 1.05);
    }
  }
  relief(X0, X1, 12.4, 12.65, 0.22, 1.04);
  relief(X0, X1, 18.45, 18.75, 0.3, 1.05);
  const crest = oval((X0 + X1) / 2, BODY.top + 0.2, 7.4, 2.7, 0, 180, low ? 7 : 19);
  const lip = oval((X0 + X1) / 2, BODY.top + 0.2, 7.55, 2.9, 0, 180, low ? 7 : 19);
  // 牆做到線腳的外緣，從斜下方看線腳後面才不會露出天空。
  parts.stucco.push(cutout(lip, 0, WALL), cutout(lip.map(([x, y]) => [X0 + X1 - x, y] as const).reverse(), 0, shade(WALL, 0.8)).rotateY(Math.PI).translate(X0 + X1, 0, -0.7));
  parts.stone.push(rim(lip, -0.85, 0.16, 0x9b9a8e), cutout([...lip, ...[...crest].reverse()], 0.16, 0xa3a296));
  const badge = [1.9, 1.9] as const;
  faces.push({ size: badge, shape: new CircleGeometry(badge[0] / 2, low ? 8 : 24).translate((X0 + X1) / 2, BODY.top + 1.4, 0.08), paint: thread, px: 48 });
  crack(shop, [47.6, 12.9], 78, 1.8, 0);
  crack(shop, [60.2, 12.2], -100, 1.5, 0);
  parts.stains.push(streaks(options.detail)(50.5, 20, 18.4, low ? 8 : 20, 3.4, 0, 264), streaks(options.detail)(50.5, 19, 12.35, low ? 4 : 9, 1, 0, 265));
}

function build(shop: ShowaShop): void {
  const { parts, options } = shop;
  front(shop);
  displays(shop);
  shopRoom(shop);
  parts.inside.push(frosted(shop, [DOOR[0], DOOR[1], 7.12, 7.13], -0.4, dim([0.9, 0.66, 0.36], powerOf(shop))));
  clothAwning(
    parts, { x0: X0 + 0.5, x1: X1 - 0.5, wall: [9.35, 0.06], edge: [7.45, 2.9], valance: 0.48, stripe: 0.75, colors: [0x8a3a5a, 0xe6d8c6], scalloped: false }, options.detail,
  );
  for (const x of [X0 + 0.7, X1 - 0.7]) {
    parts.metal.push(only(bar([x, 7.2, 0.02], [x, 7.36, 2.8], 0.08, 0x4a4640), 'left', 'right', 'up', 'down'));
  }
  signBoard(shop, [46.9, X1 - 0.6, 9.65, 12.1], 0.45, SIGN, 0x5a2a3c, { px: 56 });
  signBoard(shop, [X0 + 0.6, 45.3, 9.95, 11.6], 0.3, LESSONS, 0x5a2a3c, { px: 56 });
  billboardShell(shop, BODY);
}

const WARM = 0xffcb92;
const MASS: BuildingBlock = { x0: X0, x1: X1, front: 0, back: -BODY.depth, top: BODY.top };
export const DRAPERY: ShowaHouse = {
  build,
  blocks: [MASS],
  solids: [MASS],
  lights: [
    { at: [45.2, 4.6, 0.4], facing: 180, size: [8.2, 4.8], color: WARM, strength: 1.15 },
    { at: [52.1, 4, 0.4], facing: 180, size: [3.8, 5.6], color: WARM, strength: 0.5 },
    { at: [57.4, 4.6, 0.4], facing: 180, size: [5, 4.8], color: WARM, strength: 0.75 },
    ...[43.25, 57.75].map((x): LightPanel => ({ at: [x, 15.3, 0.5], facing: 180, size: [3.4, 3.8], color: 0xffb468, strength: 0.3 })),
  ],
};
