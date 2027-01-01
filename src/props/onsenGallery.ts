// 5-5 溫泉街：「射的・スマートボール」。起點正前方那一間兩層樓的遊戲間：紅招牌底下整面敞開，櫃台上擺著打軟木塞的槍，
// 裡面一階一階的紅布上全是獎品；左邊是一排彈珠台。山牆上有一幅鏝繪。單位是英尺；正面朝 +Z，x 往右（北）。
import type { BufferGeometry } from 'three';
import { createRng } from '../core/rng';
import { timber } from './backyardHouses';
import { chunk, stool } from './diningRoomKit';
import { fillBox, flat, write, type SignPainter } from './japanSigns';
import { sheet, spread, type Room } from './nightSouthKit';
import { bar, block, only, rod, shade } from './partShapes';
import type { Spot } from './plazaStores';
import { CREAM, DARK, flank, gableFace, ledge, massOf, overhang, shell, storey, type Body } from './onsenKit';
import { carpRelief } from './onsenRelief';
import { parcelStack, shelved, shopRoom, standing } from './onsenRooms';
import { andon, eaveLamp, paperLamp, snowySign, wallGlow } from './onsenSigns';
import { groundFrame } from './showaHouseKit';
import { clapboards, lathe, slidingDoors, type ShowaHouse, type ShowaShop } from './showaKit';
import { board, paperStrip, priceTag } from './showaSignKit';

const [X0, X1] = [-65.9, -41.5] as const;
const BODY: Body = { x: [X0, X1], depth: 26, eave: 18.6, rise: 6.3, gabled: true, out: 2.9, snow: 1.5 };
const BALLS: Spot = [-65.46, -57.7];
const RANGE: Spot = [-57.3, -41.94];
const HEAD = 7.35;

const SIGN = board({
  text: '射的・スマートボール', ground: '#9c241c', ink: '#ffe9b0', wide: 0.72, from: 0.05, small: [['大人も子どもも', 0.8, 0.17]], line: '#e8c67c', shadow: '#5a100c', seed: 511,
});
const LAMP = paperLamp('射的', { ink: '#a3231a' });

/** 彈珠台的盤面：一排一排的釘子、幾個寫著數字的洞、藍的玻璃珠。 */
const smartBall: SignPainter = (pen, width, height) => {
  const rng = createRng(5203);
  fillBox(pen, '#e6d3a6', 0, 0, width, height);
  fillBox(pen, '#3f7a6c', width * 0.05, height * 0.03, width * 0.9, height * 0.16);
  write(pen, 'スマートボール', [width * 0.1, height * 0.05, width * 0.8, height * 0.11], { color: '#fff2c8' });
  for (let row = 0; row < 9; row += 1) {
    for (let column = 0; column < 9; column += 1) {
      fillBox(pen, '#8a6a3a', width * (0.09 + 0.1 * (column + (row % 2) * 0.5)), height * (0.24 + 0.075 * row), width * 0.014, width * 0.014);
    }
  }
  for (const [index, number] of ['5', '10', '15', '10', '5', '15'].entries()) {
    const [x, y, r] = [width * (0.2 + 0.3 * (index % 3)), height * (0.4 + 0.27 * Math.floor(index / 3)), width * 0.085];
    pen.fillStyle = ['#b8342a', '#2f6aa0', '#c98a2a'][index % 3] ?? '#b8342a';
    pen.beginPath();
    pen.arc(x, y, r, 0, Math.PI * 2);
    pen.fill();
    write(pen, number, [x - r * 0.7, y - r * 0.6, r * 1.4, r * 1.2], { color: '#fff6dc' });
  }
  for (let ball = 0; ball < 22; ball += 1) {
    pen.fillStyle = rng() < 0.7 ? '#4f8fc4' : '#dfe9ee';
    pen.beginPath();
    pen.arc(width * (0.1 + 0.8 * rng()), height * (0.88 + 0.07 * rng()), width * 0.026, 0, Math.PI * 2);
    pen.fill();
  }
};

function ballRoom(shop: ShowaShop): void {
  const { faces, low } = shop;
  shopRoom(shop, {
    span: BALLS, deep: [-11, -0.45], high: 8.8, floor: 0x595046, walls: 0xa68b62, wood: 0x4c3524,
    dado: 3, lamps: [[-63.4, -5], [-59.8, -5], [-61.6, -8.6]], hang: 6.8, shell: 0x9c3a2a, seed: 5201,
  }, (room) => {
    for (const x of low ? [-63.4, -59.8] : [-64.05, -61.6, -59.15]) {
      room.solid.push(
        chunk(x - 1.02, x + 1.02, 0.1, 2.5, -9.4, -6.3, 0x7a3a28),
        chunk(x - 1.08, x + 1.08, 2.5, 2.72, -9.5, -6.2, 0x3d2a1e),
        chunk(x - 1.02, x + 1.02, 2.72, 4.9, -9.7, -9.4, 0x7a3a28),
      );
      const [top, back] = [[1.9, 3] as const, [1.9, 2] as const];
      faces.push(
        { size: top, shape: flat(top, [0, 0, 0]).rotateX(-1.32).translate(x, 3.12, -7.86), paint: smartBall, glow: 1.05, px: 54 },
        { size: back, shape: flat(back, [x, 3.85, -9.38]), paint: smartBall, glow: 0.9, px: 54 },
      );
      stool(room, x, -5.2, 0xa8342a);
    }
  });
  slidingDoors(shop, [BALLS[0], BALLS[1], 0.14, 7.2], -0.18, { leaves: 3, kick: 1.5, grid: [2, 4], color: 0x553a28, slid: { 1: 2.4 } });
}

/** 一個獎品：不倒翁、木芥子、招財貓、鐵皮機器人、玩具車、糖果罐。 */
function prize({ solid, low }: Room, x: number, y: number, z: number, kind: number, tone: number): void {
  const round = (outline: readonly Spot[], color: number): BufferGeometry => shelved(low, outline, x, y, z, color, 10);
  const spot = (dx: number, dy: number, size: number, out: number, color: number): BufferGeometry =>
    sheet(x + dx - size, x + dx + size, y + dy - size, y + dy + size, z + out, color);
  const part = (dx0: number, dx1: number, y0: number, y1: number, deep: number, color: number): BufferGeometry =>
    only(block(x + dx0, x + dx1, y + y0, y + y1, z - deep, z + deep, color), 'front', 'up', ...(low ? [] : (['left', 'right'] as const)));
  const pick = (...colors: readonly number[]): number => colors[tone % colors.length] ?? 0xb04a34;
  // [主要的形狀, 小地方]；low 只做前一半。
  const shapes: readonly (() => readonly [BufferGeometry[], BufferGeometry[]])[] = [
    () => [
      [round([[0.22, 0], [0.4, 0.2], [0.38, 0.5], [0.24, 0.72], [0.02, 0.78]], 0xb82a1e), spot(0, 0.42, 0.2, 0.39, 0xe8d8b8)],
      [spot(-0.08, 0.46, 0.04, 0.4, 0x1c1512), spot(0.08, 0.46, 0.04, 0.4, 0x1c1512)],
    ],
    () => [
      [round([[0.17, 0], [0.19, 0.62], [0.12, 0.7]], pick(0xa8342a, 0x3f6a4c, 0x6a3f72)), round([[0.12, 0.68], [0.21, 0.8], [0.21, 0.98], [0.1, 1.1], [0.02, 1.12]], 0xe2c190)],
      [round([[0.2, 0.24], [0.2, 0.36]], 0xe2c190), round([[0.215, 0.96], [0.12, 1.12], [0.02, 1.15]], 0x2a1c16)],
    ],
    () => [
      [round([[0.28, 0], [0.33, 0.25], [0.2, 0.56]], 0xe9e2d0), round([[0.12, 0.54], [0.25, 0.7], [0.2, 0.9], [0.02, 0.96]], 0xeee7d6), part(0.2, 0.34, 0.4, 0.95, 0.08, 0xe9e2d0)],
      [part(-0.24, -0.1, 0.86, 1.04, 0.05, 0xd98a5a), part(0.1, 0.24, 0.86, 1.04, 0.05, 0xd98a5a), spot(0, 0.53, 0.11, 0.24, 0xc2281c)],
    ],
    () => {
      const steel = pick(0x5f7f92, 0xb04a34, 0x8a8f8a);
      return [
        [part(-0.2, 0.2, 0.3, 0.74, 0.12, steel), part(-0.14, 0.14, 0.78, 1.02, 0.1, shade(steel, 1.3)), part(-0.17, 0.17, 0, 0.3, 0.11, shade(steel, 0.8))],
        [
          part(-0.32, -0.22, 0.34, 0.7, 0.06, shade(steel, 0.9)), part(0.22, 0.32, 0.34, 0.7, 0.06, shade(steel, 0.9)),
          spot(-0.06, 0.92, 0.03, 0.11, 0xf0d060), spot(0.06, 0.92, 0.03, 0.11, 0xf0d060),
          spot(0, 0.54, 0.08, 0.13, 0xe8c050), spot(0, 0.12, 0.03, 0.12, 0x2a2a2a),
        ],
      ];
    },
    () => {
      const paint = pick(0xc03428, 0x2f6a9a, 0xd8a530);
      return [[part(-0.44, 0.44, 0.1, 0.32, 0.18, paint), part(-0.22, 0.2, 0.32, 0.52, 0.15, shade(paint, 0.7))], [-0.26, 0.26].map((dx) => spot(dx, 0.1, 0.1, 0.19, 0x1a1816))];
    },
    () => [
      [round([[0.24, 0], [0.24, 0.62]], pick(0xd8a530, 0x3f7a5c, 0xb8506a)), round([[0.26, 0.6], [0.26, 0.74], [0.02, 0.76]], 0xb9b2a2)], [spot(0, 0.32, 0.15, 0.245, 0xefe4c8)],
    ],
  ];
  const [main, small] = shapes[kind]?.() ?? [[], []];
  solid.push(...main, ...(low ? [] : small));
}

/** 射的：靠裡面一階一階的獎品，前面一條鋪了紅布的櫃台、架在上面的槍；兩個客人。 */
function range(shop: ShowaShop): void {
  const { faces, low } = shop;
  const [x0, x1] = RANGE;
  shopRoom(shop, {
    span: RANGE, deep: [-12, -0.3], high: 9, floor: 0x5f564a, walls: 0x9a7a52, wood: 0x4c3524, dado: 3,
    lamps: [[-54.6, -3.4], [-49.6, -3.4], [-44.6, -3.4], [-54.6, -8.4], [-49.6, -8.4], [-44.6, -8.4]], hang: 7.3,
    shell: 0x3a4a52, light: [1.3, 0.94, 0.55], reach: 4.8, seed: 5202,
  }, (room) => {
    const { solid, rng } = room;
    for (const [tier, y] of [2.4, 3.65, 4.9, 6.15].entries()) {
      const front = -9 - 0.75 * tier;
      solid.push(chunk(x0 + 0.5, x1 - 0.5, tier === 0 ? 0.1 : y - 1.25, y, -12, front, 0x8e211a));
      if (!low) {
        solid.push(sheet(x0 + 0.5, x1 - 0.5, y - 0.16, y - 0.06, front + 0.02, 0xd9b25a, 8, 1));
      }
      const xs = spread(x0 + 1.1, x1 - 1.1, low ? 6 : 13);
      for (const [index, x] of xs.entries()) {
        const kind = (index * 3 + tier * 2 + (index % 4 === 1 ? 1 : 0)) % 7;
        if (kind === 6) {
          parcelStack(shop, room, [x - 0.42, x + 0.42], [y, y + 0.54], [front - 0.62, front - 0.16], index + tier);
        } else {
          prize(room, x + 0.14 * (rng() - 0.5), y, front - 0.4, kind, index + tier);
        }
      }
    }
    // 櫃台：紅布垂下來一截，槍頭朝裡面擺；幾個裝軟木塞的盤子。
    solid.push(
      chunk(x0 + 0.2, x1 - 0.2, 0.1, 2.9, -5, -3.7, 0x5c3a26),
      chunk(x0 + 0.1, x1 - 0.1, 2.9, 3, -5.1, -3.55, 0x9c241c),
      sheet(x0 + 0.1, x1 - 0.1, 2.35, 3, -3.54, 0x9c241c, low ? 2 : 10, 1),
    );
    for (const x of low ? [-54, -47] : [-55.6, -53.2, -47.4, -44.6]) {
      solid.push(
        rod([x, 3.14, -4.4], [x + 0.12, 3.2, -6.4], 0.07, 0.055, 0x2a2c30, low ? 4 : 7),
        only(bar([x - 0.06, 3.02, -3.1], [x, 3.12, -4.4], 0.2, 0x6e4426), 'front', 'left', 'right', 'up'),
        lathe(low, [[0.34, 0], [0.4, 0.07], [0.3, 0.08]], x + 0.95, 3, -4.1, 0xb9b4a6, 10),
      );
    }
    // 拿著槍瞄準的爸爸、在旁邊看的小孩，兩個都面向裡面。
    standing(room, -50.6, -2.55, Math.PI + 0.12, {
      top: 0x3c4b5e, trousers: 0x2b2a2c, skin: 0xd9a67e, hair: 0x1c1512, tall: 0.99, nod: 0.12, hands: [[-0.1, 4.55, 1.3], [0.3, 4.4, 0.55]],
    }, true);
    solid.push(
      rod([-50.5, 4.62, -3], [-50.3, 4.75, -5.6], 0.08, 0.06, 0x2a2c30, low ? 4 : 7),
      // 槍托抵在肩膀前面。
      only(bar([-50.52, 4.48, -2.8], [-50.48, 4.62, -3.7], 0.22, 0x6e4426), 'front', 'left', 'right', 'up', 'down'),
    );
    standing(room, -48.4, -2.3, Math.PI - 0.35, {
      top: 0xb4552f, trousers: 0x37415a, skin: 0xe0b089, hair: 0x2a1c14, longHair: true, tall: 0.68, nod: -0.1, hands: [[-0.4, 3.6, 0.7], [0.4, 3.6, 0.7]],
    }, true);
    // 老闆在獎品旁邊。
    if (!low) {
      standing(room, -43.7, -7.4, -0.5, {
        top: 0x2c4470, trousers: 0x25272c, skin: 0xd6a37c, hair: 0x6a655e, tall: 0.95, nod: 0.05, hands: [[-0.45, 3.1, 0.35], [0.45, 3.1, 0.35]],
      });
    }
  });
  // 牆上的價目：從南邊開過來正對著右邊那面牆。
  const [rule, strip] = [[2.6, 1.5] as const, [0.62, 2.6] as const];
  faces.push({ size: rule, shape: flat(rule, [x1 - 0.13, 6.1, -4.5], 270), paint: priceTag('一回 十発', '三百円', '#f4e6c0'), glow: 0.9, px: 44 });
  for (const [index, words] of ['落とした景品は差し上げます', '身を乗り出さないでください', '営業は十時まで'].slice(0, low ? 1 : 3).entries()) {
    faces.push({ size: strip, shape: flat(strip, [x1 - 0.13, 5.9, -8.1 + index * 0.9], 270), paint: paperStrip(words, index === 0 ? '#a8281c' : '#1d1a17'), glow: 0.85, px: 40 });
  }
}

function build(shop: ShowaShop): void {
  const { parts, low, rng } = shop;
  ballRoom(shop);
  range(shop);
  groundFrame(shop, [[X0, BALLS[0]], [BALLS[1], RANGE[0]], [RANGE[1], X1]], HEAD, DARK);
  parts.stone.push(only(block(BALLS[0], RANGE[1], 0, 0.14, -0.8, 0.02, 0x86817a), 'front', 'up'));
  // 捲起來收在門楣後面的紅白布。
  const cuts = spread(RANGE[0], RANGE[1], low ? 6 : 16);
  parts.trim.push(...cuts.slice(1).map((right, index) => only(block(cuts[index] ?? 0, right, 6.72, HEAD, -0.55, -0.4, index % 2 === 0 ? 0xa92a20 : 0xd8d0be), 'front', 'down')));
  // 招牌與牆齊平，上面的燈在 9.8 ft 以上。
  clapboards(shop, [X0, X1, HEAD + 0.45, 12.2], -0.06, { color: 0x4a3424, battens: 0 });
  snowySign(shop, [X0 + 0.35, X1 - 0.35, 7.85, 10.5], 0, { paint: SIGN, edge: 0x5e1a14, glow: 0.95, px: 26, lamps: [-62.4, -56.6, -50.8, -45], shell: 0x6a221a, thick: 0.05 });
  ledge(shop, [X0 - 0.1, X1 + 0.1], 12.3, 1.35, 0.55);
  storey(shop, BODY, {
    clad: 'boards', color: 0x6a4a31, span: [12.2, 18.7], bands: [{ hole: [-64.6, -55.2, 13.7, 17.5], rooms: 'ppww' }, { hole: [-52.2, -42.8, 13.7, 17.5], rooms: 'dppp' }],
    rail: { span: [X0 + 0.5, X1 - 0.5], high: [12.95, 14.95], out: 1.5, kind: 'cross' },
  });
  gableFace(shop, BODY, 18.6, { clad: 'plaster', color: CREAM }, false);
  parts.trim.push(...carpRelief([(X0 + X1) / 2, 21.1], 0.02, 0.98, low, rng));
  // 山牆中間的燈，照著鏝繪。
  eaveLamp(shop, [(X0 + X1) / 2, 23.2, 1.9], 24.4, 0x2f3a36);
  for (const x of [-62.2, -53.7, -45.2]) {
    eaveLamp(shop, [x, 17.85, 1.1], 'wall', 0x2f3a36);
  }
  andon(shop, [X0 + 1, 13.4, 2.35], { wide: 1.3, tall: 2.7, paint: LAMP, edge: 0x35251a });
  for (const side of [-1, 1] as const) {
    flank(shop, BODY, { side, from: 8, clad: 'boards', color: 0x54402f });
  }
  parts.wood.push(timber([X0, X1], [12.2, 12.5], [0, 0.12], DARK, rng, 'front'));
  shell(shop, BODY, 0x7a6650);
}

const WARM = 0xffdcae;
export const GALLERY: ShowaHouse = {
  build,
  blocks: [massOf(BODY), overhang(BODY, 3)],
  solids: [massOf(BODY)],
  lights: [
    { at: [-61.6, 4.2, 0.4], facing: 180, size: [7, 5], color: WARM, strength: 0.4 },
    { at: [-49.6, 4.4, 0.4], facing: 180, size: [14.5, 5.4], color: WARM, strength: 0.6 },
    { at: [-53.7, 10.6, 1.4], facing: 'down', size: [20, 1], color: 0xffc98a, strength: 0.6, focus: 3 },
    { at: [-53.7, 23, 1.9], facing: 'down', size: [1.6, 1], color: 0xffd09a, strength: 0.5 },
    { at: [-53.7, 15.6, 1.2], facing: 180, size: [20, 3.6], color: 0xffb468, strength: 0.35 },
    { at: [X0 + 1, 14.7, 2.35], facing: 'all', size: [1.2, 2.6], color: 0xffd9a4, strength: 0.2 },
    wallGlow(BODY.x, 17.8, 1.2, 1.3),
  ],
};
