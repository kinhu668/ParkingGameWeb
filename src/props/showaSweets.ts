// 5-3 昭和商店街北側：「駄菓子 たから屋」。山牆朝街的小糖果店：矮台上一罐一罐的糖果、整面掛著的面具風車紙氣球、
// 牆邊三台轉蛋機、一桶彈珠汽水；紅白條紋的布棚、黃底紅字的招牌。單位是英尺；x 是關卡的 x，牆面在 z = 0，y = 0 是柏油。
import { Vector3 } from 'three';
import type { LightPanel } from '../render/lightBake';
import { turned } from './alleyKit';
import { timber } from './backyardHouses';
import { dim } from './cinemaKit';
import { chunk, stacked } from './diningRoomKit';
import { glowing } from './interiorKit';
import { fillBox, flat, write, type SignPainter } from './japanSigns';
import { clothAwning } from './mainSouthKit';
import { cutout, oval } from './nightNorthKit';
import { chamber, emptyRoom, furnish, pendant, sheet, spread, type Room } from './nightSouthKit';
import { bar, block, only, polygons, shade } from './partShapes';
import type { Spot } from './plazaStores';
import { groundFrame, houseBlock, innerSides, timberShell, transom, type TimberHouse } from './showaHouseKit';
import { lathe, shadeLamp, signBoard, slidingDoors, upright, type ShowaHouse, type ShowaShop } from './showaKit';
import { board, enamelPlate, paperStrip } from './showaSignKit';
import { panel } from './storefrontKit';

const [X0, X1] = [-45.9, -26.5] as const;
const FRAME = 0x523a29;
const HOUSE: TimberHouse = {
  x: [X0, X1], depth: 19.7, gabled: true, eave: 18.3, tone: 0x63686a, clad: 'boards', color: 0x6d5039, from: 9.8, frame: FRAME,
  windows: [
    { hole: [-43.4, -36.9, 13.5, 17.1], life: 'paper', leaves: 4, rail: 1, bright: 0.85 },
    { hole: [-35.4, -29, 13.5, 17.1], life: 'paper', leaves: 4, rail: 1, bright: 1 },
  ],
};
/** 敞開的店面，與東邊關著的一扇門。 */
const OPEN: Spot = [-45.4, -31.9];
const SHUT: Spot = [-31.5, -28.1];
const SIGN = board({
  text: 'たから屋', ground: '#e2ae38', ink: '#a8261c', wide: 0.46, from: 0.34, small: [['駄菓子', 0.06, 0.22], ['おもちゃ', 0.83, 0.12]], line: '#a8261c',
  shadow: 'rgba(255,244,206,0.7)', seed: 71,
});
/** 風箏：糊在竹骨上的白紙，上下兩道紅與藍，中間粗筆寫一個字。 */
const kite = (letter: string, ink: string): SignPainter => (pen, width, height) => {
  fillBox(pen, '#eadfc4', 0, 0, width, height);
  fillBox(pen, '#a8261c', 0, 0, width, height * 0.09);
  fillBox(pen, '#27406e', 0, height * 0.91, width, height * 0.09);
  write(pen, letter, [width * 0.08, height * 0.13, width * 0.84, height * 0.74], { color: ink, font: 'mincho', weight: 900 });
  fillBox(pen, 'rgba(120,84,40,0.3)', width * 0.49, 0, width * 0.02, height);
};
const CANDY = [0xc8402e, 0xe0a52e, 0x4a8f5c, 0xd97a9a, 0x3f6fa4, 0xe07f36, 0xe9dcb4, 0x8a4f86] as const;
const pickOf = (rng: () => number): number => CANDY[Math.floor(rng() * CANDY.length)] ?? 0xc8402e;

/** 糖果罐：方肩的玻璃罐，紅的鐵蓋，裡面大半滿的糖。 */
function jar({ solid, lights, low, power, rng }: Room, x: number, y: number, z: number): void {
  const [radius, color, full] = [0.4 + 0.05 * rng(), pickOf(rng), 0.5 + 0.4 * rng()];
  if (low) {
    solid.push(
      sheet(x - radius, x + radius, y, y + full, z + radius, color),
      sheet(x - radius, x + radius, y + full, y + 1, z + radius, 0xb9c4b6),
      sheet(x - radius * 0.8, x + radius * 0.8, y + 1, y + 1.17, z + radius, 0xb8342a),
    );
  } else {
    solid.push(
      turned([[radius * 0.9, 0], [radius, 0.1], [radius, full]], x, y, z, color, 9),
      turned([[radius, full], [radius, 0.88], [radius * 0.72, 1.02]], x, y, z, 0xb9c4b6, 9),
      turned([[radius * 0.8, 1], [radius * 0.8, 1.16], [0.02, 1.18]], x, y, z, 0xb8342a, 9),
    );
    // 一顆一顆的糖，與玻璃上的一道反光。
    solid.push(polygons(Array.from({ length: 6 }, () => {
      const [u, v] = [(rng() - 0.5) * 1.3 * radius, 0.08 + (full - 0.2) * rng()];
      const front = z + Math.sqrt(Math.max(0.01, radius * radius - u * u)) + 0.012;
      return [[-0.06, 0], [0, -0.06], [0.06, 0], [0, 0.06]].map(([a = 0, b = 0]) => new Vector3(x + u + a, y + v + b + 0.04, front));
    }), shade(color, 1.5)));
    lights.push(glowing(sheet(x - radius * 0.62, x - radius * 0.48, y + 0.12, y + 0.86, z + radius * 0.84, 0), dim([0.95, 0.85, 0.66], power)));
  }
}

/** 轉蛋機：紅或藍的箱子、看得到彩色球的窗、轉盤、出口。 */
function gacha({ solid, low, rng }: Room, x: number, y: number, z: number, color: number): void {
  solid.push(
    chunk(x - 0.55, x + 0.55, y, y + 1.55, z - 0.95, z, color),
    sheet(x - 0.44, x + 0.44, y + 0.72, y + 1.42, z + 0.015, 0xd9d4c2),
    sheet(x - 0.18, x + 0.2, y + 0.1, y + 0.32, z + 0.015, 0x2a2521),
    cutout(oval(x, y + 0.52, 0.13, 0.13, 0, low ? 288 : 324, low ? 4 : 9), z + 0.02, 0xd8d6cc),
  );
  for (let row = 0; row < (low ? 1 : 3); row += 1) {
    for (let column = 0; column < (low ? 3 : 4); column += 1) {
      const size = low ? 0.14 : 0.1;
      solid.push(cutout(
        oval(x - 0.32 + column * (low ? 0.3 : 0.21) + 0.04 * (row % 2), y + 0.83 + size * 1.9 * (row + (low ? 0.8 : 0)), size, size, 0, 300, 5),
        z + 0.03, pickOf(rng),
      ));
    }
  }
}

/** 掛在橫桿下的玩具：面具、風車、紙氣球、一包一包的小東西釘在厚紙上。 */
function toys(room: Room): void {
  const { solid, low, rng } = room;
  for (const [row, y, z] of low ? ([[0, 7.8, -1.5]] as const) : ([[0, 8, -1.1], [1, 7.7, -2.6]] as const)) {
    solid.push(sheet(OPEN[0], OPEN[1], y - 0.03, y + 0.03, z, 0x9a7a4c));
    for (let x = OPEN[0] + 0.7 + row * 0.5; x < OPEN[1] - 0.4; x += (low ? 2.1 : 1.12) + 0.3 * rng()) {
      const kind = Math.floor(rng() * 4);
      const [top, color] = [y - 0.12 - 0.25 * rng(), pickOf(rng)];
      if (kind === 0) {
        // 狐狸或小丑的面具：白的臉、紅的耳朵與嘴。
        const face = rng() < 0.5 ? 0xeee6d2 : 0xe6c39a;
        solid.push(cutout(oval(x, top - 0.5, 0.36, 0.44, 0, 324, low ? 5 : 9), z, face), cutout(oval(x, top - 0.72, 0.11, 0.06, 0, 300, 5), z + 0.02, 0xb8342a));
        solid.push(
          ...[-0.14, 0.14].map((dx) => cutout(oval(x + dx, top - 0.44, 0.06, 0.05, 0, 300, 5), z + 0.02, 0x1f1a17)),
          ...(low ? [] : [-0.26, 0.26].map((dx) => cutout([[x + dx - 0.12, top - 0.2], [x + dx + 0.12, top - 0.2], [x + dx * 1.3, top + 0.12]], z - 0.01, 0xb8342a))),
        );
      } else if (kind === 1) {
        // 風車：四片一深一淺的紙。
        solid.push(sheet(x - 0.02, x + 0.02, top - 1.7, top - 0.45, z - 0.02, 0xd9c79a), ...[0, 90, 180, 270].map((deg) => {
          const at = (turn: number, r: number): Spot => [x + Math.cos(((deg + turn) * Math.PI) / 180) * r, top - 0.45 + Math.sin(((deg + turn) * Math.PI) / 180) * r];
          return cutout([[x, top - 0.45], at(8, 0.42), at(62, 0.36)], z + 0.02, deg % 180 === 0 ? color : shade(color, 1.45));
        }));
      } else if (kind === 2) {
        // 紙氣球：一瓣一瓣的顏色。
        solid.push(...[-0.24, 0, 0.24].map((dx, index) => cutout(
          oval(x + dx, top - 0.42, 0.14, 0.36 - Math.abs(dx) * 0.35, 0, 315, low ? 4 : 8), z + 0.01 * (2 - Math.abs(index - 1)),
          index === 1 ? 0xeee6d2 : color,
        )));
      } else {
        const wide = 0.42;
        solid.push(sheet(x - wide, x + wide, top - 1.35, top, z, shade(0xe9dcb4, 0.86 + 0.2 * rng())), sheet(x - wide, x + wide, top - 0.26, top, z + 0.012, color));
        for (let index = 0; index < (low ? 0 : 6); index += 1) {
          const [u, v] = [(index % 2) * 0.4 - 0.32, Math.floor(index / 2) * 0.34];
          solid.push(sheet(x + u, x + u + 0.24, top - 0.62 - v, top - 0.38 - v, z + 0.014, pickOf(rng)));
        }
      }
    }
  }
}

function store(shop: ShowaShop): void {
  const { parts, faces, options, low } = shop;
  const room = emptyRoom(options, 4051);
  const { solid, rng } = room;
  const back = -10.5;
  const span: Spot = [X0 + 0.4, X1 - 0.4];
  chamber(room, [...span, 0.06, 9.2], [back, -0.3], 0x6b6052, 0xa58a62, 0x5e4833);
  innerSides(room, span, [back, -0.3], 3.2, 9.2, 0x5c4029);
  // 西邊的牆上掛著兩只風箏。
  for (const [letter, z, y, ink] of [['龍', -3.4, 6.5, '#1d1a17'], ['寿', -6.2, 6.9, '#a8261c']] as const) {
    const size = [1.7, 2.3] as const;
    faces.push({ size, shape: flat(size, [span[0] + 0.12, y, z], 90), paint: kite(letter, ink), glow: 0.8, px: 48 });
  }
  // 三階的矮台：前排是一盒一盒開著的小東西，後面是糖果罐。
  for (const [high, front] of [[1.75, -0.32], [2.55, -1.75], [3.4, -3.1]] as const) {
    solid.push(chunk(OPEN[0] + 0.1, OPEN[1] - 3, 0.1, high, front - 1.4, front, shade(0x84603c, 0.9 + 0.1 * (front + 2))));
  }
  const boxes = spread(OPEN[0] + 0.2, OPEN[1] - 3.1, low ? 5 : 10);
  for (const [index, right] of boxes.slice(1).entries()) {
    const left = boxes[index] ?? 0;
    const color = pickOf(rng);
    solid.push(chunk(left + 0.03, right - 0.05, 1.75, 2.05, -1.6, -0.36, 0xd8c79c), sheet(left + 0.06, right - 0.08, 1.78, 2.02, -0.345, color));
    for (let item = 0; item < (low ? 2 : 6); item += 1) {
      const [x, y] = [left + 0.16 + ((right - left - 0.3) * ((item % 3) + 0.5)) / 3, 2.05 + 0.16 * Math.floor(item / 3)];
      solid.push(cutout(oval(x, y + 0.07, 0.13, 0.13, 0, 300, 5), -0.55 - 0.4 * Math.floor(item / 3), shade(item % 2 === 0 ? color : pickOf(rng), 1.1)));
    }
  }
  for (const [y, z] of [[2.55, -2.35], [3.4, -3.75]] as const) {
    for (const x of spread(OPEN[0] + 0.75, OPEN[1] - 3.7, low ? 4 : 8)) {
      jar(room, x + 0.12 * (rng() - 0.5), y, z);
    }
  }
  toys(room);
  // 走道與裡面坐著看店的榻榻米間、後面的層架。
  solid.push(chunk(-34.6, -32, 0.1, 1.5, -10, -7.4, 0x8a6a44), sheet(-34.6, -32, 1.5, 6.6, -10.2, 0x6b4a30), sheet(-34.3, -32.3, 2.2, 6.2, -10.15, 0xe2cf9a));
  for (const y of [4.6, 5.9]) {
    solid.push(chunk(-45, -35, y - 0.1, y, back, back + 1.1, 0x7a5c3a));
    stacked(room, [-44.8, -35.2], y, 1.05, back + 0.95, 0.8, CANDY);
  }
  for (const [index, color] of [0xb8342a, 0x3a639c, 0xd9a02a].entries()) {
    const x = -34.15 + index * 1.18;
    gacha(room, x, 1.9, -0.36, color);
    if (index < 2) {
      gacha(room, x, 0.25, -0.36, [0xe0a52e, 0xb8342a][index] ?? color);
    }
  }
  // 鐵皮桶裡冰著的彈珠汽水。
  for (const [index, x] of [-33.3, -32.7].entries()) {
    solid.push(...(low ? [] : [turned([[0.13, 0], [0.13, 0.5], [0.07, 0.62], [0.09, 0.78]], x, 3.5, -0.8 - index * 0.1, 0x7fb8a6, 6)]));
  }
  for (const [x, y, words, ink] of [[-44.7, 5.4, 'くじ引き 五円', '#b8281c'], [-41, 5.2, 'めんこ', '#1d1a17'], [-37.2, 5.3, 'ベーゴマ', '#1d1a17'], [-35.5, 5.5, '風船ガム', '#b8281c']] as const) {
    const size = [0.52, 1.9] as const;
    faces.push({ size, shape: flat(size, [x, y, -2.75]), paint: paperStrip(words, ink), glow: 0.8, px: 60 });
  }
  const bulbs = [-43.2, -39, -34.6, -29.8] as const;
  for (const x of bulbs) {
    pendant(room, x, 6.6, -3, 0.5, 9.1, 0x8f3b2e, [3.1, 2.1, 1]);
  }
  furnish(parts, room, bulbs.map((x) => ({ at: [x, 6.4, -1.9], light: [1.12, 0.78, 0.4], reach: 3.6 })));
}

/** 掛在屋簷下的風鈴：玻璃的鐘、一條短冊。 */
function windChime(shop: ShowaShop, x: number, z: number): void {
  const { parts, low, faces } = shop;
  parts.enamel.push(lathe(low, [[0.2, 0], [0.24, 0.12], [0.16, 0.32], [0.02, 0.38]], x, 7.62, z, 0x9cc8d0, 12));
  parts.metal.push(panel(x - 0.008, x + 0.008, 7, 8.4, z, 0x3a3530));
  const size = [0.17, 0.62] as const;
  faces.push({ size, shape: flat(size, [x, 6.78, z], 205), paint: paperStrip('涼', '#b8281c', '#f0e6c8'), cloth: true, px: 60 });
}

function build(shop: ShowaShop): void {
  const { parts, faces, rng, options } = shop;
  groundFrame(shop, [[X0, OPEN[0]], [OPEN[1], SHUT[0]], [SHUT[1], -27.7], [X1 - 0.42, X1]], 8.35, FRAME);
  store(shop);
  parts.stone.push(only(block(X0 + 0.5, SHUT[1], 0, 0.1, -0.9, 0, 0x8f8a7e), 'front', 'up'));
  parts.wood.push(timber([OPEN[0], -34.9], [0.1, 1.62], [-0.3, -0.2], 0x745338, rng, 'front', 'up'));
  transom(shop, [SHUT[0], SHUT[1], 7.1, 8.35], FRAME, [0.95, 0.64, 0.31]);
  slidingDoors(shop, [SHUT[0], SHUT[1], 0.12, 6.9], -0.16, { leaves: 2, kick: 2.2, grid: [1, 4], color: FRAME, frosted: { top: 6.7, light: [0.8, 0.52, 0.25] } });
  // 最東邊一小段板牆，釘著一塊琺瑯看板。
  parts.wood.push(upright(shop, [-27.7, X1 - 0.42], 0.3, () => 8.4, -0.05, 0.65, HOUSE.color));
  const plate = [1.1, 2.3] as const;
  faces.push({ size: plate, shape: flat(plate, [-27.12, 5.4, 0.035]), paint: enamelPlate('あめ玉', '#efe4c4', '#a8261c', 25, { vertical: true }), px: 90 });
  parts.stone.push(only(block(-27.7, X1, 0, 0.3, -0.3, 0.02, 0x8b877c), 'front', 'up'));
  parts.stucco.push(panel(X0, X1, 8.75, 10, 0, 0xa8987c));
  clothAwning(
    parts,
    { x0: X0 + 0.2, x1: SHUT[1] + 0.3, wall: [9.55, 0.06], edge: [7.3, 2.85], valance: 0.42, stripe: 0.88, colors: [0xb8432f, 0xded5bb], scalloped: true },
    options.detail,
  );
  for (const x of [X0 + 0.4, SHUT[1] + 0.1]) {
    parts.metal.push(bar([x, 7.05, 0.02], [x, 7.2, 2.75], 0.08, 0x4a4640));
  }
  signBoard(shop, [X0 + 0.5, X1 - 0.5, 10.1, 12.45], 0.44, SIGN, 0x6a3a22, { px: 60 });
  shadeLamp(shop, [-36.2, 12.85, 1.6], 0, 0x3f5f52);
  windChime(shop, -29.6, 0.7);
  timberShell(shop, HOUSE);
}

const WARM = 0xffbd76;
export const SWEETS: ShowaHouse = {
  build,
  blocks: [houseBlock(HOUSE)],
  solids: [houseBlock(HOUSE)],
  lights: [
    { at: [-40.2, 5, 0.4], facing: 180, size: [9.6, 4.6], color: WARM, strength: 1.25 },
    { at: [-31.4, 5, 0.4], facing: 180, size: [6, 4.6], color: WARM, strength: 0.7 },
    { at: [-36.2, 12.6, 1.6], facing: 'down', size: [0.9, 0.9], color: 0xffc27c, strength: 0.5, focus: 1.6 },
    ...[-40.1, -32.2].map((x): LightPanel => ({ at: [x, 15.3, 0.7], facing: 180, size: [6.2, 3.6], color: 0xffb468, strength: 0.5 })),
  ],
};
