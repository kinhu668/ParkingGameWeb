// 茶園外面一路到山腳下的平原：一塊一塊的田、一排一排的防風林、零星的農家。離關卡 400–1290 ft，代表真的 100 m–14 km：
// 越往外霾越重。畫在遠景的同一張貼圖裡（fujiView.ts），單位是英尺，座標與關卡相同。
import { Vector3 } from 'three';
import { createRng } from '../core/rng';
import { LOW_AIR } from './fujiPaint';
import { createNoise, step } from './fujiRelief';
import { landHeight } from './teaLand';
import { linear } from './teaTextures';

/** 這一圈從哪裡到哪裡：裡面接茶園，外面接遠景。 */
export const PLAIN = { from: 392, to: 1289 } as const;

/** 馬路兩側多寬的地方不鋪；420 ft 以外沒有人行道，收窄，再往外慢慢彎走。 */
const ROAD = { middle: 65.3, near: 21.4, far: 14.6, narrowFrom: 415, narrowTo: 440 } as const;
/** 馬路的中線在哪裡：東邊往北彎，西邊往南彎。 */
export const roadMiddle = (x: number): number => ROAD.middle - Math.sign(x) * 0.00028 * Math.max(0, Math.abs(x) - 460) ** 2;
export const roadHalf = (x: number): number => ROAD.near + (ROAD.far - ROAD.near) * step(ROAD.narrowFrom, ROAD.narrowTo, Math.abs(x));

/** 越往外，代表的距離拉得越長：這一點蒙上多少霾（0–1）。 */
export function plainHaze(r: number): number {
  const t = Math.max(0, (r - PLAIN.from) / (PLAIN.to - PLAIN.from));
  return 1 - Math.exp(-6.2e-5 * 100 * 140 ** t);
}

/** 圓心：起點、車位與第一眼的中間。 */
export const CENTER = { x: 5, z: 45 } as const;

/** 平原從茶園的邊上接出去，往北慢慢升高，就是富士山裙擺的最外緣；其餘三面幾乎是平的。way = 方位（弧度，0 = 正北）。 */
export function plainHeight(way: number, r: number): number {
  const t = Math.max(0, (r - PLAIN.from) / (PLAIN.to - PLAIN.from));
  const north = step(-0.35, 0.95, Math.cos(way));
  return landHeight(CENTER.x + PLAIN.from * Math.sin(way), CENTER.z - PLAIN.from * Math.cos(way)) + 0.3 + (7.4 + 16 * north) * t ** 1.5;
}

/** 田裡種什麼：茶、菜、草、翻過的土、還沒插秧的水田、麥。重複幾次就是多常見。 */
const CROPS = [0x66783c, 0x72843f, 0x6a7c42, 0x7a8b48, 0x5e7040, 0x7d8454, 0x857c5f, 0x8a7a60, 0x8c8770, 0x959a5c, 0x54643c].map(linear);
const PATH = linear(0x9a9078);
/** 平地上的太陽加天光。 */
const GROUND_LIGHT = [1.04, 0.95, 0.78] as const;

/** 一格 → 0–1 的亂數。 */
const hash = (a: number, b: number): number => {
  const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** 從上面看的田：一欄一個方位（整圈），一列一個半徑。 */
export function paintFields(columns: number, rows: number): Float32Array {
  const color = new Float32Array(3 * columns * rows);
  const [warp, tone, clump] = [createNoise(0x71), createNoise(0x72), createNoise(0x73)];
  const [cos, sin] = [Math.cos(0.19), Math.sin(0.19)];
  for (let row = 0; row < rows; row += 1) {
    const r = PLAIN.from + ((PLAIN.to - PLAIN.from) * (row + 0.5)) / rows;
    const haze = plainHaze(r);
    for (let column = 0; column < columns; column += 1) {
      const way = (2 * Math.PI * (column + 0.5)) / columns;
      const [x, z] = [CENTER.x + r * Math.sin(way), CENTER.z - r * Math.cos(way)];
      const u = (x * cos + z * sin) / 118 + 0.35 * warp(x / 260, z / 260);
      const v = (z * cos - x * sin) / 58 + 0.35 * warp(x / 240 + 9, z / 240);
      const line = Math.floor(v);
      const across = u + 0.37 * line;
      const cell = Math.floor(across);
      const edge = Math.min(v - line, line + 1 - v) * 58;
      const side = Math.min(across - cell, cell + 1 - across) * 118;
      const crop = CROPS[Math.floor(hash(cell, line) * CROPS.length)] ?? PATH;
      // 田埂與農路；樹叢的暗塊；同一塊田裡深深淺淺。
      const path = edge < 2.6 && line % 3 === 0 ? 0.8 : side < 2 || edge < 1.6 ? 0.35 : 0;
      const woods = step(0.42, 0.55, clump(x / 95, z / 60) + 0.25 * tone(x / 17, z / 15));
      const shade = (0.92 + 0.16 * hash(line, cell) + 0.1 * tone(x / 30, z / 9)) * (1 - 0.62 * woods);
      const at = 3 * (row * columns + column);
      for (let channel = 0; channel < 3; channel += 1) {
        const ground = ((crop[channel] ?? 0) + ((PATH[channel] ?? 0) - (crop[channel] ?? 0)) * path * (1 - woods)) * shade * (GROUND_LIGHT[channel] ?? 1);
        color[at + channel] = ground + ((LOW_AIR[channel] ?? 0) - ground) * haze;
      }
    }
  }
  return color;
}

/** 樹林的一長條：這麼長、這麼高（英尺），左右接得起來；每一欄的樹梢另外記著，網格照它切邊。 */
export const WOODS = { long: 1440, high: 42 } as const;
interface PaintedWoods {
  readonly color: Float32Array;
  readonly crown: Float32Array;
}

const TREES = {
  round: [0x55662f, 0x4a5f30, 0x64743a, 0x77863f, 0x44592e, 0x6b7a3a].map(linear),
  cedar: [0x31452b, 0x2b3f2b, 0x3a4e30].map(linear),
  bamboo: [0x7b8d48, 0x869650].map(linear),
} as const;

export function paintWoods(columns: number, rows: number): PaintedWoods {
  const rng = createRng(0x3dd5);
  const color = new Float32Array(3 * columns * rows);
  const crown = new Float32Array(columns).fill(6);
  const [leaf, tuft] = [createNoise(0x81), createNoise(0x82)];
  const [perX, perY] = [columns / WOODS.long, rows / WOODS.high];
  // 樹底下是暗的灌木。
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const light = 0.7 + 0.6 * (row / rows) + 0.35 * leaf((column / perX) * 0.9, (row / perY) * 0.9);
      color.set([0.021 * light, 0.032 * light, 0.014 * light], 3 * (row * columns + column));
    }
  }
  const spots: { x: number; back: number }[] = [];
  for (let x = 0; x < WOODS.long; x += 5.4 + 5 * rng()) {
    spots.push({ x, back: rng() });
  }
  // 後排的先畫，前排的蓋過去。
  for (const { x, back } of spots.sort((a, b) => b.back - a.back)) {
    const kind = rng() < 0.3 ? 'cedar' : rng() < 0.16 ? 'bamboo' : 'round';
    const paints = TREES[kind];
    const paint = paints[Math.floor(rng() * paints.length)] ?? PATH;
    const top = kind === 'cedar' ? 27 + 13 * rng() : kind === 'bamboo' ? 24 + 8 * rng() : 17 + 14 * rng() + 5 * back;
    const wide = kind === 'cedar' ? 5 + 2.4 * rng() : 7 + 5 * rng();
    const low = kind === 'cedar' ? 3 : top * 0.22;
    const [middle, half] = [(top + low) / 2, (top - low) / 2];
    const seed = 400 * rng();
    for (let column = Math.floor((x - 1.2 * wide) * perX); column <= (x + 1.2 * wide) * perX; column += 1) {
      const wrapped = (column + 2 * columns) % columns;
      const dx = ((column + 0.5) / perX - x) / wide;
      for (let row = Math.max(0, Math.floor((low - 1) * perY)); row < Math.min(rows, (top + 2) * perY); row += 1) {
        const y = (row + 0.5) / perY;
        const dy = (y - middle) / half;
        // 杉木是尖的，其餘是圓的；邊上一團一團的葉子。
        const taper = kind === 'cedar' ? Math.max(0.05, 0.5 - 0.5 * dy) ** 0.75 * 1.15 : 1;
        const ragged = 1 + 0.2 * tuft(dx * 3.2 + seed, dy * 3.6) + 0.12 * leaf(dx * 8 + seed, dy * 9);
        const out = (dx / taper) ** 2 + (kind === 'cedar' ? Math.max(0, Math.abs(dy) - 0.9) * 8 : dy * dy);
        if (out > ragged) {
          continue;
        }
        const face = Math.sqrt(Math.max(0, 1 - Math.min(1, out)));
        const sun = Math.max(0, 0.52 * dx + (kind === 'cedar' ? 0.25 : 0.55 * dy) + 0.6 * face);
        const clumps = 0.78 + 0.5 * tuft(dx * 4.5 + seed, dy * 5 + 40) + 0.42 * leaf(dx * 13 + seed, dy * 14 + 40);
        const light = Math.max(0.12, clumps) * (0.24 + 0.3 * (0.5 + 0.5 * dy) + 1.35 * sun) * (1 - 0.18 * back);
        const at = 3 * (row * columns + wrapped);
        color[at] = (paint[0] ?? 0) * light * 1.08;
        color[at + 1] = (paint[1] ?? 0) * light;
        color[at + 2] = (paint[2] ?? 0) * light * 0.92;
        crown[wrapped] = Math.max(crown[wrapped] ?? 0, y);
      }
    }
  }
  return { color, crown };
}

/** 一排防風林或一片雜木林：方位、離中心多遠、多長、比畫好的那一條高幾倍、從那一條的哪裡開始。 */
export interface Belt {
  readonly way: number;
  readonly r: number;
  readonly long: number;
  readonly tall: number;
  readonly start: number;
  /** 斜著擺多少（兩端離中心的差，英尺）。 */
  readonly slant: number;
}

/** 平原上的樹林：越遠越密，遠處連成一條；馬路的兩頭各有一片擋住盡頭。 */
export function plantBelts(count: number): Belt[] {
  const rng = createRng(0x5a1);
  const belts: Belt[] = [
    { way: 1.5 * Math.PI + 0.02, r: 1180, long: 420, tall: 0.9, start: 100, slant: 30 },
    { way: 0.5 * Math.PI - 0.02, r: 1180, long: 440, tall: 0.95, start: 700, slant: -30 },
  ];
  // 農家後面的雜木林，緊接著茶園種的那幾排；北邊的壓低，留給富士山。
  for (const [r, from, to, tall] of [[402, -1.12, 1.12, 0.62], [440, -1, 1, 0.66], [500, -0.92, 0.95, 0.68], [398, 2.3, 4, 0.8], [440, 2.42, 3.9, 0.86]] as const) {
    for (let way = from; way < to; ) {
      const long = 90 + 150 * rng();
      belts.push({ way, r: r + 24 * rng(), long, tall: tall * (0.86 + 0.24 * rng()), start: WOODS.long * rng(), slant: 26 * (rng() - 0.5) });
      way += (long * (0.8 + 0.4 * rng())) / r;
    }
  }
  // 富士山的裙擺：一層一層的林子，往上疊。
  for (const [r, share, tall] of [[1240, 1, 0.75], [1080, 0.8, 0.8], [900, 0.6, 0.85]] as const) {
    for (let way = -1.05; way < 1.05; ) {
      const long = 150 + 260 * rng();
      if (rng() < share) {
        belts.push({ way, r: r + 40 * rng(), long, tall: tall * (0.8 + 0.4 * rng()), start: WOODS.long * rng(), slant: 60 * (rng() - 0.5) });
      }
      way += (long * (share === 1 ? 0.96 : 1.35)) / r;
    }
  }
  for (let index = 0; index < count; index += 1) {
    const r = 1250 - 700 * rng() ** 1.6;
    const way = 1.05 + (2 * Math.PI - 2.1) * ((index + rng()) / count);
    belts.push({ way, r, long: 70 + 240 * rng() ** 2 * (r / 700), tall: 0.55 + 0.4 * rng(), start: WOODS.long * rng(), slant: 90 * (rng() - 0.5) });
  }
  // 路上不能長樹（盡頭那兩片例外）。
  return belts.filter(({ way, r, long }, index) => {
    const [x, z] = [r * Math.sin(way), 45 - r * Math.cos(way)];
    return index < 2 || Math.abs(z - roadMiddle(x)) > 30 + (Math.abs(Math.cos(way)) * long) / 2 + 0.5 * long * Math.abs(Math.sin(way)) || Math.abs(x) < 300;
  });
}

/** 平原上的農家：位置、寬、深、朝哪邊、屋瓦的顏色。 */
export interface FarHouse {
  readonly at: Vector3;
  readonly wide: number;
  readonly deep: number;
  readonly turn: number;
  readonly roof: number;
  readonly wall: number;
  readonly r: number;
}

export function scatterHouses(count: number): FarHouse[] {
  const rng = createRng(0x40e5);
  const houses: FarHouse[] = [];
  while (houses.length < count) {
    // 三三兩兩聚在一起。
    const [way, r] = [2 * Math.PI * rng(), 520 + 620 * rng() ** 0.8];
    for (let near = 0; near < 1 + 4 * rng() && houses.length < count; near += 1) {
      const [x, z] = [CENTER.x + r * Math.sin(way) + 130 * (rng() - 0.5), CENTER.z - r * Math.cos(way) + 110 * (rng() - 0.5)];
      const away = Math.hypot(x - CENTER.x, z - CENTER.z);
      if (Math.abs(z - roadMiddle(x)) > 48 && away > 470 && away < 1220) {
        const y = plainHeight(Math.atan2(x - CENTER.x, CENTER.z - z), away);
        const roof = [0x5a636b, 0x6a7278, 0x4d555c, 0x6e5a4c, 0x7d8284][Math.floor(5 * rng())] ?? 0x5a636b;
        const wall = [0xd9d3c4, 0xcbbfa8, 0xe0dcd0, 0xb9ab93][Math.floor(4 * rng())] ?? 0xd9d3c4;
        const turn = 0.19 + (rng() < 0.3 ? Math.PI / 2 : 0) + 0.16 * (rng() - 0.5);
        houses.push({ at: new Vector3(x, y - 0.5, z), wide: 26 + 14 * rng(), deep: 20 + 7 * rng(), turn, roof, wall, r: away });
      }
    }
  }
  return houses;
}
