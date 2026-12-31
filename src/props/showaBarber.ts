// 5-3 昭和商店街北側：「理容 ニューゆうひ」。停車格東邊的看板建築——木造的房子前面立一片抹灰的門面，停好車以後它佔半個畫面。
// 店裡在 showaSalon.ts；街角掛著轉燈。單位是英尺；x 是關卡的 x，牆面在 z = 0，y = 0 是柏油。
import { CylinderGeometry, Vector3 } from 'three';
import type { LightPanel } from '../render/lightBake';
import { damp, streaks, turned, WEST } from './alleyKit';
import { timber } from './backyardHouses';
import { dim } from './cinemaKit';
import { tiled } from './diningKit';
import { outdoorUnit } from './japanKit';
import { fillBox, flat, write, type SignPainter } from './japanSigns';
import { cutout, oval } from './nightNorthKit';
import { quad, spread } from './nightSouthKit';
import { bar, block, only, polygons, shade } from './partShapes';
import type { Spot } from './plazaStores';
import {
  antenna, crack, facing, frame, frosted, lathe, lattice, lights, mortar, planks, powerOf, shadeLamp, signBoard, slidingDoors, upright, type ShowaHouse, type ShowaShop,
} from './showaKit';
import { corrugated, eaveGutter, rainPipe, ridged } from './showaRoofKit';
import { salon } from './showaSalon';
import { board, enamelPlate, paperStrip } from './showaSignKit';
import { woodWindow } from './showaWindowKit';
import { panel, type BuildingBlock, type Opening } from './storefrontKit';
import { pipe } from './tubes';

const [X0, X1, BACK] = [3.94, 23.94, -19.7] as const;
const WALL = 0xc6ccc0;
/** 漆成灰藍色的木框。 */
const PAINT = 0x5d7174;
const CREAM = 0xd9d2bd;
const MINT = 0x9fc0ae;
/** 女兒牆的頂；後面的鐵皮屋頂從前面往後斜下去。 */
const PARAPET = 21.6;
const [ROOF_HIGH, ROOF_LOW] = [20.3, 16.9] as const;

const SHOPFRONT: Opening = [6.1, 23.2, 0, 8.35];
const DOOR: Opening = [6.4, 9.6, 0.14, 6.75];
const WINDOW: Opening = [10.2, 23, 2.5, 6.75];
const UPPER: readonly Opening[] = [[6.3, 11.7, 13.4, 18], [15, 20.8, 13.4, 18]];
const COOL = [1.02, 1.1, 1.06] as const;

/** 轉燈：斜的紅、藍條紋，一圈剛好接得起來。 */
const STRIPES: SignPainter = (pen, width, height) => {
  fillBox(pen, '#f4f1e8', 0, 0, width, height);
  const pitch = height / 3.5;
  for (let band = -2; band < 6; band += 1) {
    for (const [color, offset] of [['#b8281f', 0], ['#1f4a94', 0.5]] as const) {
      const y = (band + offset) * pitch;
      pen.fillStyle = color;
      pen.beginPath();
      pen.moveTo(0, y + pitch);
      pen.lineTo(width, y);
      pen.lineTo(width, y + pitch * 0.24);
      pen.lineTo(0, y + pitch * 1.24);
      pen.fill();
    }
  }
};
const SIGN = board({ text: 'ニューゆうひ', ground: '#e9e7dc', ink: '#1f4a8a', wide: 0.6, from: 0.31, line: '#1f4a8a', seed: 31, draw: (pen, width, height) => {
  fillBox(pen, '#b03024', width * 0.045, height * 0.16, width * 0.21, height * 0.68);
  write(pen, '理容', [width * 0.06, height * 0.2, width * 0.18, height * 0.6], { color: '#f4efe2' });
} });
/** 寫在玻璃上的字：沒有字的地方看穿。 */
const onGlass = (text: string, color: string): SignPainter => (pen, width, height) => {
  pen.clearRect(0, 0, width, height);
  write(pen, text, [width * 0.03, height * 0.06, width * 0.94, height * 0.88], { color, weight: 800 });
};

function facade(shop: ShowaShop): void {
  const { parts, faces, low, rng, options } = shop;
  mortar(shop, [X0, X1, 0, PARAPET], 0, WALL, [SHOPFRONT, ...UPPER], 0.5);
  const ends = low ? [] : (['left', 'right'] as const);
  const relief = (x0: number, x1: number, y0: number, y1: number, out: number, tone = 1.03): void => {
    parts.stucco.push(only(block(x0, x1, y0, y1, 0, out, shade(WALL, tone)), 'front', 'up', 'down', ...ends));
  };
  // 看板建築的線腳：窗下一道、女兒牆底一道，兩窗中間三根直的飾條；正中間高起來一階。
  relief(X0, X1, 12.2, 12.5, 0.16);
  relief(X0, X1, 19.9, 20.25, 0.24);
  for (const x of [12.65, 13.25, 13.85]) {
    relief(x, x + 0.24, 12.5, 19.2 + (x === 13.25 ? 0.5 : 0), 0.14);
  }
  for (const x of [X0, X1 - 0.75]) {
    relief(x, x + 0.75, 12.5, 19.9, 0.1, 0.98);
  }
  parts.stucco.push(
    only(block(X0, X1, ROOF_HIGH - 0.6, PARAPET, -0.9, 0, WALL), 'back', 'left', 'right'),
    only(block(8.8, 18.6, PARAPET, 22.5, -0.9, 0.05, shade(WALL, 1.02)), 'front', 'back', 'left', 'right', 'down'),
  );
  for (const [x0, x1, y] of [[X0 - 0.03, 8.8, PARAPET], [8.65, 18.75, 22.5], [18.6, X1 + 0.03, PARAPET]] as const) {
    parts.stone.push(only(block(x0, x1, y, y + 0.22, -1.05, 0.2, 0x9b9c92), 'front', 'back', 'left', 'right', 'up', 'down'));
  }
  // 圓的泥作徽章。
  parts.stucco.push(
    cutout(oval(13.7, 21.2, 0.72, 0.72, 0, 345, low ? 8 : 23), 0.07, shade(WALL, 1.05)),
    cutout(oval(13.7, 21.2, 0.5, 0.5, 0, 345, low ? 8 : 23), 0.1, shade(WALL, 0.9)),
  );
  for (const [x, y, deg, long] of [[6.4, 13.3, -118, 1.7], [20.9, 18.1, 62, 1.6], [23.3, 8.4, 70, 2.2]] as const) {
    crack(shop, [x, y], deg, long, 0);
  }
  parts.stains.push(streaks(options.detail)((X0 + X1) / 2, X1 - X0 - 1, 19.85, low ? 9 : 22, 3.2, 0, 41), streaks(options.detail)(13.8, 18, 12.15, low ? 6 : 14, 1.4, 0, 42));
  woodWindow(shop, -0.12, { hole: UPPER[0] ?? DOOR, life: 'curtain', leaves: 2, rows: 3, color: PAINT, bright: 0.92 });
  woodWindow(shop, -0.12, { hole: UPPER[1] ?? DOOR, life: 'curtain', leaves: 2, rows: 3, color: PAINT, bright: 0.66 });

  signBoard(shop, [6, 23.4, 8.75, 11.25], 0.36, SIGN, 0x4a5c60, { thick: 0.36, px: 78 });
  for (const x of [10.2, 19]) {
    shadeLamp(shop, [x, 11.75, 1.6], 0, 0x8f3b2e);
  }
  // 轉燈：玻璃筒、上下的電鍍蓋與牆上的托架。
  const pole = new CylinderGeometry(0.33, 0.33, 2.7, low ? 8 : 20, 1, true).rotateY(Math.PI).translate(5.02, 8.2, 0.56);
  faces.push({ size: [2.07, 2.7], shape: pole, paint: STRIPES, glow: 1.15, px: 72 });
  const cap: readonly Spot[] = [[0.35, 0], [0.42, 0.04], [0.42, 0.16], [0.3, 0.32], [0.09, 0.42], [0.01, 0.52]];
  parts.metal.push(
    lathe(low, cap, 5.02, 9.52, 0.56, 0xb9bcb8, 18),
    lathe(low, [[0.02, -0.42], [0.28, -0.3], [0.42, -0.14], [0.42, -0.02], [0.35, 0.02]], 5.02, 6.88, 0.56, 0xb9bcb8, 18),
    ...[6.78, 9.62].map((y) => only(block(4.9, 5.14, y - 0.06, y + 0.06, 0, 0.3, 0x8f9390), 'left', 'right', 'up', 'down')),
    only(block(4.82, 5.22, 6.6, 9.8, 0, 0.06, 0x9a9e9a), 'front', 'left', 'right', 'up', 'down'),
  );

  // 一樓：柱腳到窗台的馬賽克瓷磚，奶油色裡夾著薄荷綠的橫線。
  const mosaic = (x0: number, x1: number, y1: number): void => {
    parts.enamel.push(tiled(
      [x0, x1], [0.22, y1], 0.04, low ? 0.9 : 0.29, 0x8a8c80,
      (column, row) => shade((low ? row === 1 : row === 5 || (row === 2 && column % 2 === 0)) ? MINT : CREAM, 0.88 + 0.18 * rng()),
    ));
  };
  mosaic(X0 + 0.02, SHOPFRONT[0], 2.35);
  mosaic(9.86, X1 - 0.02, 2.35);
  parts.stone.push(only(block(X0, X1, 0, 0.22, -0.4, 0.04, 0x86857c), 'front', 'up'), only(block(9.86, SHOPFRONT[1], 2.35, 2.5, -0.5, 0.05, 0xb4b2a6), 'front', 'up', 'down'));
  entrance(shop);
  // 大玻璃：三片，上面一排小的氣窗。
  const [w0, w1, w2, w3] = WINDOW;
  frame(shop, [w0, w1, w2, 8.2], -0.04, PAINT, 0.2, 0.42, false);
  // 門框與窗框中間的縫。
  parts.trim.push(panel(9.86, 10.02, 0, 8.4, -0.08, shade(PAINT, 0.8)));
  parts.trim.push(only(block(w0, w1, w3, w3 + 0.2, -0.4, -0.02, PAINT), 'front', 'up', 'down'));
  for (const [index, right] of spread(w0, w1, 3).slice(1).entries()) {
    const left = w0 + ((w1 - w0) * index) / 3;
    parts.trim.push(...(index === 0 ? [] : [only(block(left - 0.08, left + 0.08, w2, 8.2, -0.38, -0.03, PAINT), 'front', 'left', 'right')]));
    parts.glass.push(panel(left, right, w2, w3, -0.22, 0xffffff));
    lights(shop, [left, right, w3 + 0.2, 8.2], -0.2, [2, 1], PAINT, 0.1);
  }
  for (const [x, y, size, paint] of [
    [16.6, 5.9, [3.2, 1.15], onGlass('理 容', '#f6f1e2')], [21.1, 3.1, [3.4, 0.5], onGlass('調髪・顔そり・洗髪', '#f6f1e2')],
    [12, 3.1, [2.2, 0.5], onGlass('ニューゆうひ', '#f6f1e2')],
  ] as const) {
    faces.push({ size, shape: flat(size, [x, y, -0.19]), paint, cloth: true, px: 72 });
  }
  const tariff = [0.62, 2.7] as const;
  faces.push({ size: tariff, shape: flat(tariff, [22.55, 5.1, -0.3]), paint: paperStrip('調髪 三百五十円', '#8e2318'), glow: 0.9, px: 60 });
}

/** 門：一扇漆木框的玻璃門、黃銅的把手，門上面的氣窗。 */
function entrance(shop: ShowaShop): void {
  const { parts, faces, low } = shop;
  const [x0, x1, y0, y1] = DOOR;
  frame(shop, [x0, x1, y0, 8.2], -0.04, PAINT, 0.28, 0.42, false);
  parts.trim.push(
    only(block(x0, x1, y1, y1 + 0.22, -0.4, -0.02, PAINT), 'front', 'up', 'down'),
    ...[[x0, x0 + 0.36], [x1 - 0.36, x1]].map(([a = 0, b = 0]) => only(block(a, b, y0, y1, -0.34, -0.2, shade(PAINT, 1.1)), 'front', 'left', 'right')),
    only(block(x0 + 0.36, x1 - 0.36, y1 - 0.34, y1, -0.34, -0.2, shade(PAINT, 1.1)), 'front', 'down'),
    only(block(x0 + 0.36, x1 - 0.36, y0, 2.1, -0.34, -0.2, shade(PAINT, 1.1)), 'front', 'up'),
    panel(x0 + 0.62, x1 - 0.62, y0 + 0.4, 1.8, -0.185, shade(PAINT, 0.86)),
  );
  parts.stone.push(only(block(x0, x1, 0, y0, -0.9, 0, 0x99988c), 'front', 'up'));
  parts.glass.push(panel(x0 + 0.36, x1 - 0.36, 2.1, y1 - 0.34, -0.27, 0xffffff));
  lights(shop, [x0, x1, y1 + 0.22, 8.2], -0.2, [2, 1], PAINT, 0.1);
  parts.metal.push(pipe([[x1 - 0.62, 2.9, -0.2], [x1 - 0.62, 2.95, -0.04], [x1 - 0.62, 4.5, -0.04], [x1 - 0.62, 4.55, -0.2]], 0.045, 0xc49a4a, low ? 4 : 7, 'open'));
  const [name, open] = [[2, 0.8], [1.05, 0.5]] as const;
  faces.push(
    { size: name, shape: flat(name, [(x0 + x1) / 2, 5.75, -0.24]), paint: onGlass('理容', '#f6f1e2'), cloth: true, px: 72 },
    { size: open, shape: flat(open, [(x0 + x1) / 2, 4.55, -0.23]), paint: (pen, width, height) => {
      fillBox(pen, '#f0ead8', 0, 0, width, height);
      write(pen, '営業中', [width * 0.08, height * 0.12, width * 0.84, height * 0.76], { color: '#b03024' });
    }, px: 90 },
  );
}

/** 西牆，停車格的另一邊：淺色的灰泥、細裂縫、補過的地方、退進牆裡的瓦斯錶與水管。本地的 x 就是 z。 */
function slotWall(shop: ShowaShop): void {
  facing(shop, WEST, X0 + 0.04, 0, (west) => {
    const { parts, faces, low, options, rng } = west;
    const tone = shade(WALL, 0.97);
    const niche: Opening = [-14.7, -13, 3, 6.1];
    const chase: Opening = [-18.95, -18.4, 0, 16.4];
    const window: Opening = [-10.9, -8.5, 7.5, 9.5];
    mortar(west, [BACK, 0, 0, 16.4], 0, tone, [niche, chase, window], 0.5);
    parts.stucco.push(polygons(
      [[
        new Vector3(BACK, 16.4, 0), new Vector3(0, 16.4, 0), new Vector3(0, PARAPET, 0), new Vector3(-0.9, PARAPET, 0),
        new Vector3(-0.9, ROOF_HIGH - 0.1, 0), new Vector3(BACK, ROOF_LOW + 0.1, 0),
      ]],
      tone,
    ));
    parts.stucco.push(panel(niche[0], niche[1], niche[2], niche[3], -0.5, shade(tone, 0.72)), panel(chase[0], chase[1], chase[2], chase[3], -0.4, shade(tone, 0.66)));
    // 牆腳比較粗的水泥，與後來補的兩塊。
    parts.stone.push(only(block(BACK, chase[0], 0, 0.95, -0.1, 0.03, 0x9a978c), 'front', 'up'), only(block(chase[1], 0, 0, 0.95, -0.1, 0.03, 0x9a978c), 'front', 'up'));
    parts.stucco.push(panel(-6.9, -5.2, 1.6, 2.9, 0.022, shade(tone, 1.06)), panel(-17.6, -16.2, 5.2, 7.1, 0.022, shade(tone, 0.92)));
    // 瓦斯錶：灰的箱子、錶面，上下兩根管子；都在牆面裡。
    parts.metal.push(
      only(block(-14.45, -13.3, 4, 5.2, -0.5, -0.06, 0x9fa39c), 'front', 'left', 'right', 'up', 'down'),
      panel(-14.15, -13.6, 4.62, 4.94, -0.05, 0xd8d6c8),
      panel(-14.05, -13.7, 4.7, 4.86, -0.04, 0x25231f),
      ...[-14.25, -13.5].map((u) => pipe([[u, 5.2, -0.28], [u, 6.1, -0.28]], 0.07, 0xb79a52, low ? 4 : 7, 'open')),
      pipe([[-13.9, 3, -0.28], [-13.9, 4, -0.28]], 0.06, 0x8b8d86, low ? 4 : 7, 'open'),
      pipe([[-18.67, 0.1, -0.2], [-18.67, 16.4, -0.2]], 0.13, 0x8c8776, low ? 5 : 8, 'open'),
    );
    parts.inside.push(frosted(west, window, -0.36, dim(COOL, 0.62 * powerOf(west))));
    lights(west, window, -0.28, [2, 2], PAINT, 0.12);
    parts.metal.push(...spread(window[0], window[1], low ? 3 : 6).slice(1, -1).map((u) => only(
      bar([u, window[2], -0.1], [u, window[3], -0.1], 0.06, 0x4a4a46), 'left', 'right', 'up', 'down',
    )));
    for (const [u, y, size, paint] of [
      [-3.8, 5.3, [2.4, 1.7], enamelPlate('ラムネ', '#e8b23a', '#a8261c', 23)],
      [-8.3, 5, [1.7, 3.2], enamelPlate('カレー粉', '#c03226', '#ffe9a8', 24, { vertical: true })],
    ] as const) {
      faces.push({ size, shape: flat(size, [u, y, 0.05]), paint, px: 96 });
    }
    for (const [u, y, deg, long] of [
      [-0.8, 7.6, -140, 2.6], [-6, 9.2, -72, 3.1], [-11, 7.4, -118, 2.4], [-8.4, 9.6, 48, 2.1], [-14.8, 6.2, 124, 2], [-12.9, 2.9, -52, 1.8],
      [-16.4, 12.4, -98, 3.4], [-4, 13, -30, 2.8], [-10.6, 14.2, -160, 2.6],
    ] as const) {
      crack(west, [u, y], deg, long, 0);
    }
    parts.stains.push(
      streaks(options.detail)(-9.6, 17, 16.6, low ? 9 : 20, 5, 0, 43), streaks(options.detail)(-3.8, 2.2, 4.4, 5, 1.6, 0, 44),
      streaks(options.detail)(-8.3, 1.6, 3.4, 4, 1.5, 0, 45), damp(options.detail)(-9.4, 18, 0.95, 1.5 + 0.3 * rng(), 11, 0, 46),
    );
    lattice(west, [-0.9, -0.5, 7.4, 7.9], 0.06, PAINT, 0.1);
  });
}

/** 後牆：洗毛巾的地方。熱水器、晾成兩排的白毛巾、冷氣室外機。本地的 x 是關卡的 −x。 */
function rearWall(shop: ShowaShop): void {
  facing(shop, Math.PI, 0, BACK, (rear) => {
    const { parts, low, rng, options } = rear;
    const [a, b] = [-X1, -X0];
    const wash: Opening = [-12.6, -7.6, 4, 6.7];
    const door: Opening = [-16.6, -13.9, 0.35, 6.7];
    const upper: Opening = [-19.8, -14.6, 11.9, 15.4];
    const second: Opening = [-9.4, -6.4, 12.4, 15];
    const tone = shade(WALL, 0.86);
    mortar(rear, [a, b, 8.9, ROOF_LOW], 0, tone, [upper, second], 0.4);
    // 一樓外面包了一層漆成淺綠的浪板。
    const sheetTone = 0x8fa394;
    for (const [x0, x1, y0, y1] of [
      [a, door[0], 0.5, 8.9], [door[1], wash[0], 0.5, 8.9], [wash[1], b, 0.5, 8.9], [door[0], door[1], door[3], 8.9],
      [wash[0], wash[1], 0.5, wash[2]], [wash[0], wash[1], wash[3], 8.9],
    ] as const) {
      parts.rust.push(ridged(upright(rear, [x0, x1], y0, () => y1, 0.05, 2.6, sheetTone)));
    }
    parts.stone.push(
      only(block(a, b, 0, 0.5, -0.3, 0.09, 0x8b887d), 'front', 'up'),
      only(block(door[0] - 0.4, door[1] + 0.3, 0, 0.32, 0, 1.4, 0x9a968b), 'front', 'up', 'left', 'right'),
    );
    parts.metal.push(only(block(a, b, 8.8, 9, 0, 0.16, 0x6a6f66), 'front', 'up', 'down'));
    frame(rear, wash, 0.1, PAINT, 0.2, 0.5);
    parts.inside.push(frosted(rear, wash, -0.28, dim(COOL, 0.8 * powerOf(rear))));
    lights(rear, wash, -0.2, [4, 2], PAINT, 0.12);
    lattice(rear, [wash[0], wash[1], wash[2], wash[2] + 1.2], 0.08, 0x6b7f82, 0.36);
    frame(rear, door, 0.1, PAINT, 0.22, 0.5, false);
    slidingDoors(rear, door, -0.08, { leaves: 2, kick: 2.4, grid: [1, 2], color: 0x71878a, frosted: { top: 6.5, light: dim(COOL, 0.55) } });
    woodWindow(rear, -0.1, { hole: upper, life: 'curtain', leaves: 2, rows: 2, color: PAINT, hood: 1.4, rail: 0.9, bright: 0.7 });
    woodWindow(rear, -0.1, { hole: second, life: 'dark', leaves: 2, rows: 2, color: PAINT, hood: 1.2 });

    // 竹竿上夾著兩排洗好的毛巾。
    for (const [y, z] of [[7.5, 1.05], [7.15, 1.9]] as const) {
      parts.wood.push(only(timber([-13.2, -5], [y, y + 0.1], [z - 0.05, z + 0.05], 0xa88a54, rng), 'front', 'back', 'up', 'down'));
      for (let x = -12.9 + 0.5 * rng(); x < -6; x += 1.12 + 0.35 * rng()) {
        const [long, swing] = [1.9 + 0.5 * rng(), 0.1 * (rng() - 0.5)];
        const color = shade([0xe2dfd2, 0xdfe0da, 0xc5d6d8, 0xe4d9b4][Math.floor(4 * rng())] ?? 0xe2dfd2, 0.92 + 0.1 * rng());
        const face = [
          new Vector3(x, y - long, z + swing), new Vector3(x + 0.98, y - long + 0.06, z + swing), new Vector3(x + 0.98, y + 0.06, z + 0.07),
          new Vector3(x, y + 0.06, z + 0.07),
        ];
        parts.trim.push(polygons([face, [...face].reverse()], [color, shade(color, 0.86)]));
      }
    }
    for (const x of [-13.1, -5.2]) {
      parts.metal.push(only(bar([x, 7.75, 0.05], [x, 7.65, 2.1], 0.08, 0x55584f), 'left', 'right', 'up', 'down', 'front'));
    }
    // 圓筒的熱水鍋爐與煙管。
    parts.metal.push(
      lathe(low, [[0.92, 0.35], [0.98, 0.45], [0.98, 3.9], [0.8, 4.2], [0.2, 4.4]], -19.6, 0, 1.25, 0xb7b9b2, 18),
      ...[-20.2, -19].map((x) => only(block(x - 0.07, x + 0.07, 0, 0.4, 0.8, 1.7, 0x5b5c57), 'front', 'left', 'right')),
      pipe(low ? [[-19.6, 4.3, 1.25], [-19.6, 10.8, 1.25]] : [[-19.6, 4.3, 1.25], [-19.6, 9.4, 1.25], [-19.6, 9.9, 1.3], [-19.6, 10.8, 1.3]], 0.2, 0x8e8c84, low ? 5 : 10, 'open'),
      lathe(low, [[0.36, 0], [0.38, 0.06], [0.02, 0.34]], -19.6, 10.85, 1.3, 0x7c7a72, 12),
      ...(low ? [] : [1.1, 2.9].map((y) => turned([[1, 0], [1, 0.1]], -19.6, y, 1.25, 0x8d8f88, 18))),
      only(block(-20, -19.2, 1.7, 2.4, 2.18, 2.26, 0x4c4d49), 'front', 'left', 'right', 'up', 'down'),
    );
    outdoorUnit(parts, [-21.9, 0.32, 0.12], 180, options.detail, 0xd2cfc2);
    parts.stone.push(...[-22.8, -21].map((x) => only(block(x - 0.18, x + 0.18, 0, 0.32, 0.2, 1.4, 0x9a968b), 'front', 'left', 'right', 'up')));
    parts.trim.push(...([[-10.2, 0x7fa0b4], [-9, 0xb7c0b8]] as const).map(([x, color]) => lathe(
      low,
      [[0.42, 0], [0.56, 0.9], [0.6, 0.94], [0.6, 1], [0.5, 1], [0.4, 0.25]], x, 0.02, 1.1, color, 14,
    )));
    parts.wood.push(
      planks([quad(-8.1, -6.2, 0.1, 2.9, 0.6)], 0x8a6c4a, Math.PI / 2, rng),
      timber([-8.1, -6.2], [2.9, 3.05], [0.1, 0.72], 0x8a6c4a, rng, 'front', 'up', 'left', 'right'),
    );
    parts.metal.push(
      only(block(-5.6, -4.9, 5.2, 6.4, 0.06, 0.46, 0xa7a99f), 'front', 'left', 'right', 'up', 'down'),
      pipe([[-5.25, 6.4, 0.2], [-5.25, 8.8, 0.2]], 0.06, 0x6b6d66, low ? 3 : 6, 'open'),
    );
    parts.stains.push(
      streaks(options.detail)((a + b) / 2, 18, 16.8, low ? 7 : 16, 4.2, 0, 47),
      streaks(options.detail)((a + b) / 2, 18, 8.7, low ? 6 : 14, 3, 0.05, 48),
      damp(options.detail)((a + b) / 2, 18, 0.5, 1.5, 9, 0.06, 49),
    );
    for (const [x, y, deg, long] of [[-14.5, 11.8, -48, 1.8], [-9.5, 12.3, -130, 1.7], [-6.3, 15.1, 40, 1.4]] as const) {
      crack(rear, [x, y], deg, long, 0);
    }
  });
}

/** 女兒牆後面的鐵皮屋頂，往後斜；後簷一條天溝。 */
function roof(shop: ShowaShop): void {
  const { parts, low, rng } = shop;
  const [x0, x1, back] = [X0 - 0.35, X1 + 0.2, BACK - 1.3] as const;
  const edge = ROOF_LOW + 0.1 - (1.3 * (ROOF_HIGH - ROOF_LOW)) / 18.8;
  parts.rust.push(corrugated(
    [new Vector3(x1, edge, back), new Vector3(x0, edge, back), new Vector3(x0, ROOF_HIGH + 0.1, -0.85), new Vector3(x1, ROOF_HIGH + 0.1, -0.85)],
    0x64786c, rng, low, 0.4,
  ));
  parts.wood.push(
    planks(
      [[new Vector3(x0, ROOF_LOW - 0.06, BACK), new Vector3(x1, ROOF_LOW - 0.06, BACK), new Vector3(x1, edge - 0.14, back), new Vector3(x0, edge - 0.14, back)].reverse()],
      0x5a4838, 0, rng,
    ),
    timber([x0, x1], [edge - 0.42, edge - 0.03], [back, back + 0.1], 0x5a4838, rng, 'back', 'down'),
  );
  // 伸到停車格上面的那一條邊。
  parts.wood.push(planks(
    [[new Vector3(x0, edge - 0.42, back), new Vector3(x0, ROOF_HIGH - 0.4, -0.9), new Vector3(x0, ROOF_HIGH + 0.06, -0.9), new Vector3(x0, edge - 0.03, back)]],
    0x5a4838, 0, rng,
  ));
  eaveGutter(shop, [x0, x1], edge - 0.1, back - 0.16, 0x7d7a6c);
  rainPipe(shop, [[X0 + 0.55, edge - 0.3, back - 0.16], [X0 + 0.55, edge - 0.8, back + 0.3], [X0 + 0.55, edge - 1.6, BACK - 0.2], [X0 + 0.55, 0.3, BACK - 0.2]], 0x7d7a6c);
  antenna(shop, [17.5, 19.4, -5.5], 5.2, -35);
}

function build(shop: ShowaShop): void {
  facade(shop);
  salon(shop, [X0 + 0.5, X1 - 0.5]);
  slotWall(shop);
  rearWall(shop);
  roof(shop);
  shop.parts.stucco.push(polygons(
    [[new Vector3(X1, 0, 0), new Vector3(X1, 0, BACK), new Vector3(X1, ROOF_LOW + 0.1, BACK), new Vector3(X1, ROOF_HIGH + 0.1, -0.9), new Vector3(X1, ROOF_HIGH + 0.1, 0)]],
    shade(WALL, 0.8),
  ));
}

const DAYLIGHT = 0xe4f0ee;
const BARBER_LIGHTS: readonly LightPanel[] = [
  { at: [16.6, 5, 0.35], facing: 180, size: [12.6, 5], color: DAYLIGHT, strength: 1.35 },
  { at: [8, 4.6, 0.35], facing: 180, size: [2.8, 5.4], color: DAYLIGHT, strength: 0.6 },
  { at: [5.02, 8.2, 0.95], facing: 'all', size: [0.8, 2.4], color: 0xf0d8d0, strength: 0.3 },
  ...[10.2, 19].map((x): LightPanel => ({ at: [x, 11.5, 1.6], facing: 'down', size: [0.9, 0.9], color: 0xffc27c, strength: 0.5, focus: 1.6 })),
  { at: [9, 15.7, 0.4], facing: 180, size: [5, 4], color: 0xffc07a, strength: 0.6 },
  { at: [17.9, 15.7, 0.4], facing: 180, size: [5, 4], color: 0xffc07a, strength: 0.45 },
  { at: [X0 - 0.4, 8.5, -9.7], facing: 270, size: [2.4, 2], color: DAYLIGHT, strength: 0.3 },
  { at: [10.1, 5.4, BACK - 0.5], facing: 0, size: [4.8, 2.6], color: DAYLIGHT, strength: 0.6 },
  { at: [15.2, 5, BACK - 0.5], facing: 0, size: [2.6, 3.4], color: DAYLIGHT, strength: 0.35 },
];

const MASS: BuildingBlock = { x0: X0, x1: X1, front: 0, back: BACK, top: PARAPET };
export const BARBER: ShowaHouse = { build, blocks: [MASS], lights: BARBER_LIGHTS, solids: [MASS] };
