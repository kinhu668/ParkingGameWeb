// 5-3 昭和商店街北側：「青果 八百ゆう」。整面敞開的蔬果店：一階一階的木台、手寫的價錢牌、裸燈泡、吊著收錢的竹籃，綠白條紋的布棚。
// 台子前面路邊的那一排矮木箱是另一個模組（showaStreetside）的。單位是英尺；x 是關卡的 x，牆面在 z = 0，y = 0 是柏油。
import { Vector3, type BufferGeometry } from 'three';
import type { LightPanel } from '../render/lightBake';
import { EAST } from './alleyKit';
import { timber, tinge } from './backyardHouses';
import { chunk, stacked } from './diningRoomKit';
import { GROCERY, stocked } from './interiorKit';
import { flat } from './japanSigns';
import { clothAwning } from './mainSouthKit';
import { cutout, oval } from './nightNorthKit';
import { chamber, emptyRoom, furnish, level, pendant, sheet, side, spread, type Room } from './nightSouthKit';
import { bar, block, only, polygons, shade } from './partShapes';
import type { Spot } from './plazaStores';
import { groundFrame, houseBlock, innerFrame, innerSides, timberShell, type TimberHouse } from './showaHouseKit';
import { lathe, shadeLamp, signBoard, type ShowaHouse, type ShowaShop } from './showaKit';
import { board, dayCalendar, paperStrip, priceTag } from './showaSignKit';
import { panel } from './storefrontKit';

const [X0, X1] = [46.94, 71.94] as const;
const FRAME = 0x4b3424;
const HOUSE: TimberHouse = {
  x: [X0, X1], depth: 19.7, eave: 18.6, tone: 0x5a6064, clad: 'boards', color: 0x76583f, from: 9.9, frame: FRAME,
  windows: [
    { hole: [49.6, 57, 13.6, 17.2], life: 'curtain', leaves: 4, rail: 1.1, bright: 0.8 },
    { hole: [61.8, 69.2, 13.6, 17.2], life: 'paper', leaves: 4, rail: 1.1, bright: 0.9 },
  ],
};
const SIGN = board({
  text: '八百ゆう', ground: '#2f6a3a', ink: '#fbf0cc', wide: 0.42, from: 0.33, small: [['青果', 0.07, 0.13], ['くだもの', 0.8, 0.14]], line: '#e2cf8a',
  shadow: 'rgba(8,26,12,0.6)', seed: 61,
});

// ── 蔬菜水果 ─────────────────────────────────────────────────────────────

/** 朝街的一片橢圓，上面亮、下面暗，看起來是圓的；[寬, 高] 是半徑，lean 是歪多少。 */
interface Lump {
  readonly at: readonly [x: number, y: number, z: number];
  readonly size: Spot;
  readonly color: number;
  readonly lean?: number;
}
function lumps({ solid, low }: Room, items: readonly Lump[]): void {
  const sides = low ? 5 : 8;
  const angles = Array.from({ length: sides }, (_, index) => ((index + 0.5) / sides) * Math.PI * 2);
  const geometry = polygons(items.map(({ at: [x, y, z], size: [wide, tall], lean = 0 }) => angles.map((angle) => {
    const [u, v] = [Math.cos(angle) * wide, Math.sin(angle) * tall];
    return new Vector3(x + u * Math.cos(lean) - v * Math.sin(lean), y + u * Math.sin(lean) + v * Math.cos(lean), z);
  })), items.map(({ color }) => color));
  solid.push(tinge(geometry, (_x, _y, _z, index) => 0.8 + 0.46 * Math.sin((((index % sides) + 0.5) / sides) * Math.PI * 2 + 0.5)));
}

/** 一箱裡的樣子：[x0, x1] 是箱子裡面、y 是箱口、z 是前緣。 */
type Crop = (room: Room, x: Spot, y: number, z: number) => void;

/** 圓的果子一排一排往後疊高。 */
const round = (radius: number, colors: readonly number[], rows = 3): Crop => (room, [x0, x1], y, z) => {
  const { rng, low } = room;
  const size = low ? radius * 1.9 : radius;
  const items: Lump[] = [];
  for (let row = (low ? 2 : rows) - 1; row >= 0; row -= 1) {
    for (let x = x0 + size * (row % 2 === 0 ? 1 : 1.9); x < x1 - size * 0.7; x += size * 1.92) {
      const color = shade(colors[Math.floor(rng() * colors.length)] ?? 0xd88a2a, 0.86 + 0.28 * rng());
      items.push({ at: [x + size * 0.2 * (rng() - 0.5), y + size * (0.5 + row * 1.15), z - 0.1 - row * size * 1.3], size: [size, size * (0.92 + 0.12 * rng())], color });
    }
  }
  lumps(room, items);
};
/** 躺著的蘿蔔：白的身體、一頭是綠葉。 */
const roots = (body: number, thick: number): Crop => (room, [x0, x1], y, z) => {
  const { rng, low } = room;
  const items: Lump[] = [];
  const long = (x1 - x0) * 0.36;
  for (let row = low ? 1 : 4; row >= 0; row -= 1) {
    const [cy, cz] = [y + thick * (0.6 + row * 0.9), z - 0.1 - row * thick * 0.9];
    const lean = 0.08 * (rng() - 0.5);
    items.push(
      { at: [x1 - long * 0.5, cy + 0.06, cz - 0.02], size: [long * 0.55, thick * 1.5], color: shade(0x557a38, 0.8 + 0.4 * rng()), lean },
      { at: [x0 + long * 1.05, cy, cz], size: [long, thick], color: shade(body, 0.9 + 0.14 * rng()), lean },
    );
  }
  lumps(room, items);
};
/** 直立的一把：白的梗、綠的葉（白菜、蔥、菠菜）。 */
const bunches = (wide: number, tall: number, stem: number, leaf: number): Crop => (room, [x0, x1], y, z) => {
  const { rng, low } = room;
  const items: Lump[] = [];
  const pitch = wide * (low ? 3 : 1.7);
  for (let row = low ? 0 : 1; row >= 0; row -= 1) {
    for (let x = x0 + wide + row * wide * 0.8; x < x1 - wide * 0.6; x += pitch) {
      const [size, lean] = [(low ? 1.7 : 1) * wide, 0.24 * (rng() - 0.5)];
      // 一把一把前後錯開一點：同一個平面會閃。
      const off = 0.03 * Math.sin(x * 37);
      items.push(
        { at: [x, y + tall * 0.72, z - 0.16 - row * 0.4 + off], size: [size * 1.12, tall * 0.5], color: shade(leaf, 0.78 + 0.44 * rng()), lean },
        { at: [x, y + tall * 0.34, z - 0.12 - row * 0.4 + off], size: [size * 0.78, tall * 0.42], color: shade(stem, 0.9 + 0.14 * rng()), lean },
      );
    }
  }
  lumps(room, items);
};

const [ORANGE, RED, GREEN, WHITE] = [0xd8842a, 0xb23a2a, 0x7d9a4c, 0xe8e4d4] as const;
const MIKAN = round(0.17, [ORANGE, 0xe09a34], 4);
const APPLE = round(0.21, [RED, 0xc24a30, 0xa83428]);
const CABBAGE = round(0.42, [GREEN, 0x93ac5e, 0x86a254], 2);
const POTATO = round(0.19, [0xa58a5a, 0x94784a]);
const ONION = round(0.2, [0xb8823e, 0xc7924c]);
const SUMMER_ORANGE = round(0.27, [0xe0b43a, 0xd8a530]);
const DAIKON = roots(WHITE, 0.17);
const CARROT = roots(0xd2682a, 0.11);
const SWEET_POTATO = roots(0x8a3f52, 0.13);
const HAKUSAI = bunches(0.36, 1.25, WHITE, 0x7f9c4e);
const LEEK = bunches(0.12, 1.7, 0xece9da, 0x4f7d44);
const SPINACH = bunches(0.22, 0.85, 0x8fae5a, 0x3f6e34);

/** 一階的高度、前緣，與由左到右的箱子；第四欄是價錢牌。 */
type Tray = readonly [x0: number, x1: number, crop: Crop, tag?: readonly [name: string, price: string]];
const STEPS: readonly { readonly y: number; readonly z: number; readonly trays: readonly Tray[] }[] = [
  {
    y: 2.45, z: -0.3,
    trays: [
      [47.6, 49.8, DAIKON, ['大根', '20円']], [49.9, 52.1, ONION, ['玉ねぎ', '30円']], [52.2, 54.5, CARROT], [54.6, 56.8, POTATO, ['じゃがいも', '30円']],
      [56.9, 59.1, SWEET_POTATO], [59.8, 62.1, MIKAN, ['みかん', '一山50円']], [62.2, 64.4, SUMMER_ORANGE], [64.5, 66.7, APPLE, ['りんご', '一山80円']],
    ],
  },
  {
    y: 3.2, z: -1.35,
    trays: [
      [47.6, 50.2, CABBAGE, ['キャベツ', '25円']], [50.3, 52.6, SPINACH], [52.7, 55.4, HAKUSAI, ['白菜', '40円']], [55.5, 57.4, CARROT, ['人参', '25円']],
      [57.5, 59.1, POTATO], [59.8, 62.6, APPLE], [62.7, 66.7, MIKAN],
    ],
  },
  {
    y: 4, z: -2.45,
    trays: [
      [47.6, 49.6, LEEK, ['ねぎ', '15円']], [49.7, 52.4, HAKUSAI], [52.5, 55.6, CABBAGE], [55.7, 59.1, DAIKON],
      [59.8, 63.4, SUMMER_ORANGE, ['夏みかん', '一山60円']], [63.5, 66.7, MIKAN],
    ],
  },
];

function stalls(shop: ShowaShop, room: Room): void {
  const { solid, rng, low } = room;
  STEPS.forEach(({ y, z, trays }, step) => {
    for (const [x0, x1, crop, tag] of trays) {
      const wood = shade(0xa07c4e, 0.78 + 0.4 * rng());
      // 箱子：前面的板子、兩邊的隔板；底下是台子的立面。
      solid.push(
        ...(low ? [sheet(x0, x1 - 0.06, y - 0.1, y + 0.2, z, wood)] : [
          chunk(x0, x1, y - 0.1, y + 0.2, z - 0.06, z, wood),
          chunk(x0, x0 + 0.06, y - 0.1, y + 0.24, z - 1, z - 0.06, shade(wood, 0.8)),
        ]),
        ...(low ? [] : [level(x0, x1, z - 1.05, z, y - 0.05, 0x4a3a26, 1, 1)]),
      );
      crop(room, [x0 + 0.05, x1 - 0.05], y, z - 0.06);
      if (tag !== undefined) {
        const size = [0.95, 0.68] as const;
        const [x, high] = [x0 + (x1 - x0) * (0.3 + 0.4 * rng()), y + 1.12 + 0.12 * rng()];
        solid.push(sheet(x - 0.015, x + 0.015, y, high - 0.3, z - 0.16, 0xcdb684));
        shop.faces.push({ size, shape: flat(size, [x, high, z - 0.14], 180 + 9 * (rng() - 0.5), -6), paint: priceTag(...tag), glow: 0.86, px: low ? 60 : 84 });
      }
    }
    if (low) {
      solid.push(level(47.6, 66.7, z - 1.05, z, y - 0.05, 0x4a3a26, 3, 1));
    }
    const [from, to] = [step === 0 ? 0.1 : (STEPS[step - 1]?.y ?? 0) - 0.1, y - 0.1];
    solid.push(
      ...([[47.5, 59.2], [59.7, 66.8]] as const).map(([x0, x1]) => sheet(x0, x1, from, to, z - 0.05, 0x5c4630, low ? 2 : 6, 1)),
      side(66.8, z - 1.05, z - 0.05, 0.1, to, 0x6f5439, 1, 1, 1),
    );
  });
}

function store(shop: ShowaShop): void {
  const { parts, faces, options, low } = shop;
  const room = emptyRoom(options, 4041);
  const { solid, goods, rng } = room;
  const back = -11;
  const span: Spot = [X0 + 0.4, X1 - 0.4];
  chamber(room, [...span, 0.06, 9.3], [back, -0.3], 0x6f675a, 0x9f8a68, 0x5e4833);
  innerFrame(room, span, back, 3.4, 9.3, 0x5c4029);
  innerSides(room, span, [back, -0.3], 3.4, 9.3, 0x5c4029);
  stalls(shop, room);
  // 西邊的牆：從起點開過來正對著它。掛著竹篩、秤菜的盤子，釘著日曆與紙條。
  for (const [z, y, radius, color] of [[-1.6, 7.35, 0.62, 0xb08a4e], [-2.7, 6.7, 0.46, 0x9a7440], [-6.4, 7.2, 0.72, 0xa9824a], [-7.9, 6.6, 0.5, 0x8f9a92]] as const) {
    const sieve = low ? [cutout(oval(-z, y, radius, radius, 0, 300, 5), 0.12, color)] : [
      cutout(oval(-z, y, radius, radius, 0, 345, 23), 0.12, color),
      cutout(oval(-z, y, radius * 0.84, radius * 0.84, 0, 345, 23), 0.14, shade(color, 0.72)),
    ];
    solid.push(...sieve.map((piece) => piece.rotateY(EAST).translate(span[0], 0, 0)));
  }
  const [page, strip] = [[1.15, 1.7], [0.62, 2.7]] as const;
  faces.push(
    { size: page, shape: flat(page, [span[0] + 0.12, 6.9, -4.3], 90), paint: dayCalendar('四月', '6', '火曜日'), glow: 0.8, px: 56 },
    { size: strip, shape: flat(strip, [span[0] + 0.12, 6.7, -5.4], 90), paint: paperStrip('産地直送', '#2f5a2c'), glow: 0.78, px: 56 },
  );
  // 後牆的罐頭與瓶子、右邊的走道與櫃台、掛著的秤與收錢的竹籃。
  goods.push(...([4.7, 5.9, 7.1] as const).map((y, index) => stocked([47.6, back + 1.1], [66.6, back + 1.1], y, 1, GROCERY + 1 + index, index * 0.31, 0)));
  solid.push(
    ...[4.6, 5.8, 7, 8.25].map((y) => chunk(47.5, 66.7, y, y + 0.1, back, back + 1.15, 0x7a5c3a)),
    chunk(69, 71.4, 0.1, 3, -4.8, -2.2, 0x86643e),
    chunk(69.6, 70.9, 3, 3.5, -4, -3, 0x5f8574),
    sheet(69.8, 70.7, 3.5, 4.1, -3.5, 0xe2dcc8),
  );
  stacked(room, [67.2, 71.2], 0.1, 1.5, -9.4, 1.35, [0xa98254, 0x9a744a, 0xb8905e]);
  stacked(room, [67.4, 70.8], 1.55, 1.5, -9.5, 1.35, [0xa98254, 0x9a744a, 0xb8905e]);
  solid.push(sheet(68.27, 68.3, 6.2, 9.2, -1.4, 0x2a2622), lathe(low, [[0.28, 0], [0.42, 0.34], [0.45, 0.36], [0.4, 0.34], [0.24, 0.05]], 68.28, 5.85, -1.4, 0xb08a4e, 12));
  solid.push(sheet(59.2, 59.24, 6.6, 9.2, -1.2, 0x2a2622), lathe(low, [[0.36, -0.1], [0.42, 0], [0.42, 0.7], [0.3, 0.8]], 59.22, 5.8, -1.2, 0x9fb0a4, 12));
  // 兩串香蕉、一串蒜。
  lumps(room, [57.4, 58.2, 63.8].flatMap((x, bunch) => Array.from({ length: low ? 3 : 7 }, (_, index): Lump => ({
    at: [x + 0.3 * Math.sin(index * 2.2), 6.9 - index * 0.13, -1.7 + 0.02 * index],
    size: bunch === 1 ? [0.13, 0.12] : [0.11, 0.42], color: bunch === 1 ? 0xe6e0cc : shade(0xd9b03a, 0.85 + 0.25 * rng()), lean: 0.6 * Math.sin(index * 2.2),
  }))));
  for (const [x, words, ink] of [[60.6, '本日のおすすめ', '#b8281c'], [70.6, 'くだもの籠', '#1d1a17']] as const) {
    const size = [0.62, 2.7] as const;
    faces.push({ size, shape: flat(size, [x, 6.8, -2.9]), paint: paperStrip(words, ink), glow: 0.8, px: 56 });
  }
  const bulbs = [49.9, 54.6, 61.6, 65.8, 69.9] as const;
  for (const x of bulbs) {
    pendant(room, x, 6.95, -1.5, 0.52, 9.2, 0x4e6f62, [3.2, 2.2, 1.1]);
  }
  furnish(parts, room, bulbs.map((x) => ({ at: [x, 6.7, -0.9], light: [1.22, 0.86, 0.45], reach: 3.6 })));
}

function build(shop: ShowaShop): void {
  const { parts, low, rng, options } = shop;
  groundFrame(shop, [[X0, X0 + 0.5], [59.22, 59.68], [X1 - 0.5, X1]], 8.35, FRAME);
  store(shop);
  // 台子前面的腰板，與走道的門檻。
  parts.wood.push(
    timber([47.44, 59.22], [0.1, 2.3], [-0.34, -0.24], 0x6f5439, rng, 'front', 'up'),
    timber([59.68, 66.8], [0.1, 2.3], [-0.34, -0.24], 0x6f5439, rng, 'front', 'up', 'right'),
  );
  parts.stone.push(only(block(X0 + 0.5, X1 - 0.5, 0, 0.1, -0.9, 0, 0x8f8a7e), 'front', 'up'));
  // 收起來靠在走道右邊的雨戶。
  parts.wood.push(...[0, 1, 2].map((index) => timber(
    [71.1 - index * 0.1, 71.44], [0.1, 7.6], [-0.9 - index * 0.16, -0.78 - index * 0.16], shade(0x7a5c40, 1 - index * 0.1), rng, 'front', 'left',
  )));
  parts.stucco.push(panel(X0, X1, 8.75, 10.2, 0, 0xa8987c));
  // 布棚與撐著它的鐵桿。
  clothAwning(
    parts,
    { x0: X0 + 0.25, x1: X1 - 0.25, wall: [9.85, 0.06], edge: [7.35, 3.05], valance: 0.6, stripe: 1.02, colors: [0x3b7350, 0xd9cfb2], scalloped: false },
    options.detail,
  );
  const iron = (x: number): BufferGeometry[] => [bar([x, 7.1, 0.02], [x, 7.26, 2.95], 0.08, 0x4a4640), ...(low ? [] : [bar([x, 6.62, 0.02], [x, 7.2, 1.6], 0.06, 0x4a4640)])];
  parts.metal.push(...[X0 + 0.5, 59.45, X1 - 0.5].flatMap(iron), only(bar([X0 + 0.3, 7.32, 2.98], [X1 - 0.3, 7.32, 2.98], 0.09, 0x4a4640), 'left', 'right', 'up', 'down'));
  signBoard(shop, [X0 + 0.5, X1 - 0.5, 10.3, 12.75], 0.44, SIGN, 0x3a4a30, { px: 58 });
  for (const x of [54, 64.8]) {
    shadeLamp(shop, [x, 13.05, 1.6], 0, 0x8f3b2e);
  }
  timberShell(shop, HOUSE);
}

const WARM = 0xffc07a;
export const GREENS: ShowaHouse = {
  build,
  blocks: [houseBlock(HOUSE)],
  solids: [houseBlock(HOUSE)],
  lights: [
    { at: [53.4, 5.2, 0.4], facing: 180, size: [11, 4.4], color: WARM, strength: 1.35 },
    { at: [65.5, 5, 0.4], facing: 180, size: [11, 4.8], color: WARM, strength: 1.35 },
    ...spread(50, 69, 2).map((x): LightPanel => ({ at: [x, 6.6, 0.3], facing: 'down', size: [3, 0.6], color: WARM, strength: 0.5 })),
    ...[54, 64.8].map((x): LightPanel => ({ at: [x, 12.8, 1.6], facing: 'down', size: [0.9, 0.9], color: 0xffc27c, strength: 0.45, focus: 1.6 })),
    { at: [53.3, 15.4, 0.7], facing: 180, size: [7, 3.6], color: 0xffb468, strength: 0.4 },
    { at: [65.5, 15.4, 0.7], facing: 180, size: [7, 3.6], color: 0xffb468, strength: 0.45 },
  ],
};
