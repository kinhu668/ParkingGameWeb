// 5-6 巷子兩頭的大馬路（towerSkyline.ts）：比巷口高一點點的柏油路、白線、兩邊的人行道、行道樹、白色的護欄與對面一樓的店招。
// 北邊是車子正對著的那一條：多了巷口的斑馬線、紅綠燈、公車站、停在路邊的貨車與腳踏車；南邊的只有開場的空中鏡頭看得到。
// 位置照圖用公尺寫，零件是英尺。
import type { BufferGeometry } from 'three';
import { createRng, type Rng } from '../core/rng';
import { mToFt } from '../core/units';
import { LANE_E, LANE_W } from '../sites/towerAlley';
import { shrub } from './foliage';
import { glowing } from './interiorKit';
import { fillBox, flat, write, type SignPainter } from './japanSigns';
import { placed, type Build } from './neonKit';
import { bar, block, only, prism, shade, strip } from './partShapes';
import { disc, panel, tube } from './storefrontKit';
import type { Tower } from './towerSkylineWalls';
import { farBicycle } from './towerStreetsidePeople';

const [ASPHALT, PAVING, KERB, PAINT, WHITE, POLE] = [0x55534f, 0xa39d92, 0xb0aca2, 0xd9d8d2, 0xd3d3cd, 0x8d9290] as const;

/** 一塊店招：左右（公尺）、字、底色、字的顏色。 */
type Shop = readonly [x0: number, x1: number, text: string, ground: string, ink: string, awning?: number];

interface Cross {
  /** 往哪一邊：北是 −1。下面的距離都是離原點多遠。 */
  readonly side: -1 | 1;
  /** 西側、東側最後一棟房子的牆；近的、遠的路緣；對面樓房的牆面。 */
  readonly west: number;
  readonly east: number;
  readonly near: number;
  readonly far: number;
  readonly front: number;
  /** 行道樹：x、離原點多遠、大小。 */
  readonly trees: readonly (readonly [x: number, out: number, size: number])[];
  readonly shops: readonly Shop[];
}
const rowOfTrees = (from: number, count: number, apart: number, out: number): Cross['trees'] =>
  Array.from({ length: count }, (_, index) => [from + index * apart, out, 0.92 + 0.2 * Math.abs(Math.sin(index * 2.3))] as const);

export const NORTH = {
  side: -1, west: 67.05, east: 62.1, near: 69.3, far: 75.3, front: -77.7,
  trees: [...rowOfTrees(-45.4, 12, 7.3, 76.1), [-3.6, 68.5, 0.9], [18.6, 68.4, 1], [26.4, 68.5, 0.95], [34, 68.4, 1.05]],
  shops: [
    [-35.4, -29.6, '印刷', '#2d4a63', '#f2f2ec'], [-29.2, -23, '家具', '#e9e4d6', '#4a2f1e', 0x7a3b2c],
    [-21.6, -14.4, '不動産', '#1f6b4a', '#ffffff'], [-13.9, -6.7, '歯科', '#f0f2f2', '#2a6fa8'], [-5.4, 2.1, '生花', '#f2efe6', '#2f7a45', 0x3f7a52],
    [3.4, 10.4, 'くすり', '#c8262c', '#ffffff'], [15.2, 19.4, '写真', '#e8b820', '#23221f'], [19.7, 23.7, '時計', '#23272e', '#e6c98a'],
    [24.8, 32.9, '書店', '#24508a', '#ffffff', 0xb8b2a0], [34, 42.4, '和菓子', '#efe9da', '#6d2f26', 0x5d3a2a], [42.9, 51.6, '酒', '#7d1f22', '#f4ecd8'],
  ],
} as const satisfies Cross;
export const SOUTH = {
  side: 1, west: 60.2, east: 55.5, near: 67.6, far: 76.4, front: 79.2,
  trees: rowOfTrees(-38, 10, 8.1, 77.4),
  shops: [[-13.6, -4, '米', '#efe9da', '#23221f'], [5, 11.4, '理容', '#2a6fa8', '#ffffff'], [11.8, 18, '弁当', '#e07a20', '#ffffff'], [20, 29.6, '文具', '#24508a', '#ffffff']],
} as const satisfies Cross;
const [WEST_END, EAST_END] = [-75, 85] as const;

const fascia = (text: string, ground: string, ink: string): SignPainter => (pen, w, h) => {
  fillBox(pen, ground, 0, 0, w, h);
  write(pen, text, [w * 0.08, h * 0.14, w * 0.84, h * 0.72], { color: ink, weight: 700 });
};
const busSign: SignPainter = (pen, w, h) => {
  fillBox(pen, '#f1f3f1', 0, 0, w, h);
  fillBox(pen, '#2a6fa8', 0, 0, w, h * 0.3);
  write(pen, 'バス', [w * 0.12, h * 0.04, w * 0.76, h * 0.22], { color: '#ffffff', weight: 700 });
  write(pen, '汐見町', [w * 0.06, h * 0.36, w * 0.88, h * 0.18], { color: '#23262a', weight: 700 });
  // 時刻表：遠遠的只是一格一格的灰線。
  for (let line = 0; line < 7; line += 1) {
    fillBox(pen, '#9aa0a4', w * 0.1, h * (0.62 + 0.05 * line), w * 0.8, h * 0.018);
  }
};

/** 行道樹：樹幹、四團葉子；離巷口遠的只有一團。 */
function streetTree({ parts, options: { detail }, low }: Build, x: number, z: number, size: number, near: boolean, rng: Rng): void {
  const fine = near && !low;
  parts.matte.push(tube(0.3 * size, 0.5 * size, 9.5 * size, x, 0.7, z, 0x5b5148, fine ? 8 : 4));
  const puffs = fine ? ([[0, 14.2, 0, 5.2], [-2.9, 11.6, 1.2, 3.9], [2.8, 12.4, -0.8, 4.1], [0.5, 18.4, 0.4, 3.7]] as const) : ([[0, 14.4, 0, 6.4]] as const);
  for (const [dx, up, dz, radius] of puffs) {
    parts.leaves.push(shrub(radius * size, x + dx * size, up * size, z + dz * size, shade(0x5f7a3e, 0.84 + 0.3 * rng()), fine ? detail : 'low', Math.floor(rng() * 9000)));
  }
}

/** 橫的三色燈：綠、黃、紅，從桿子伸到巷口的上方，對著巷子裡的車；現在是紅燈。 */
function signal({ parts, low }: Build): void {
  const [x, z, sides] = [mToFt(14.5), -mToFt(68.6), low ? 8 : 16];
  const reach = mToFt(10.9);
  parts.metal.push(tube(0.24, 0.34, 20.5, x, 0.7, z, POLE, low ? 5 : 10), only(bar([x, 18.9, z], [reach, 19.3, z], 0.24, POLE), 'left', 'right', 'up', 'down', 'front'));
  parts.metal.push(only(block(reach - 2.1, reach + 2.1, 17.9, 19.3, z + 0.2, z + 0.8, 0x5d6466), 'front', 'back', 'left', 'right', 'up', 'down'));
  [0x123b34, 0x4a3a12, 0].forEach((color, index) => {
    const x = reach + (index - 1) * 1.35;
    const lens = disc(0.5, 0, 0, 0, color, sides).rotateX(Math.PI / 2).translate(x, 18.6, z + 0.86);
    if (index === 2) {
      parts.inside.push(glowing(lens, [1.7, 0.05, 0.03]));
    } else {
      parts.enamel.push(lens);
    }
    parts.metal.push(only(block(x - 0.56, x + 0.56, 19.14, 19.22, z + 0.8, z + 1.6, 0x5d6466), 'front', 'left', 'right', 'up', 'down'));
  });
}

/** 停在對面路邊卸貨的小貨車，車頭朝西；側面朝著巷子。 */
function lorry({ parts, low }: Build, x: number, z: number): void {
  const profile = (outline: readonly (readonly [number, number])[], half: number, color: number): BufferGeometry =>
    prism(outline.map(([ahead, y]) => [ahead, -y] as const), -half, half, color).rotateX(Math.PI / 2).translate(x, 0.3, z);
  parts.enamel.push(profile([[-3, 2.7], [8.2, 2.7], [8.2, 9.3], [-3, 9.3]], 3, 0xbcc0bc), profile([[-8, 1.5], [-3.3, 1.5], [-3.3, 7], [-6.6, 6.9], [-7.9, 4.5]], 2.8, 0x587389));
  /** 貼在側面的一片。 */
  const side = (x0: number, x1: number, y0: number, y1: number, out: number, color: number): BufferGeometry => panel(x0, x1, y0, y1, 0, color).translate(x, 0.3, z + out);
  parts.matte.push(
    profile([[-3.2, 1.6], [8, 1.6], [8, 2.7], [-3.2, 2.7]], 2.4, 0x2b2c2d),
    side(-6.8, -4.1, 4.7, 6.4, 2.86, 0x1d2326), side(-3.9, -3.8, 2, 6.7, 2.86, 0x3a4c5b), side(-7.7, -7, 2.9, 3.5, 2.86, 0xc9b98a),
    // 車廂的角鐵、底框與公司的一條色帶。
    side(-3, 8.2, 2.7, 3, 3.05, 0x8f9492), side(-3, 8.2, 9.05, 9.3, 3.05, 0x8f9492), side(-3, -2.75, 2.7, 9.3, 3.06, 0x8f9492), side(7.95, 8.2, 2.7, 9.3, 3.06, 0x8f9492),
    side(-2.75, 7.95, 4.1, 4.9, 3.05, 0x587389),
  );
  for (const wheel of [-5.6, 5.4]) {
    for (const [radius, out, color] of [[1.15, 2.88, 0x1d1c1b], [0.6, 2.94, 0x8f9492]] as const) {
      parts.matte.push(disc(radius, 0, 0, 0, color, low ? 8 : 16).rotateX(Math.PI / 2).translate(x + wheel, 1.45, z + out));
    }
  }
}

/** 公車站：一支站牌、一座小雨棚、一張長椅。 */
function busStop({ parts, faces, low }: Build, x: number, z: number): void {
  parts.metal.push(
    tube(0.1, 0.1, 8, x - 7.5, 0.7, z, POLE, low ? 4 : 8), only(block(x - 8.4, x - 6.6, 4.9, 8.9, z - 0.08, z + 0.04, WHITE), 'back', 'left', 'right', 'up', 'down'),
  );
  faces.push({ size: [1.8, 4], shape: flat([1.8, 4], [x - 7.5, 6.9, z + 0.08]), paint: busSign, px: 40 });
  for (const side of [-4.5, 4.5]) {
    parts.metal.push(only(block(x + side - 0.12, x + side + 0.12, 0.7, 8.4, z - 1.4, z - 1.16, 0x5d6466), 'front', 'left', 'right', 'back'));
  }
  parts.metal.push(
    block(x - 5.4, x + 5.4, 8.4, 8.75, z - 2, z + 1.6, 0x6b7274), only(block(x - 3.4, x + 3.4, 2, 2.2, z - 1.2, z - 0.2, 0x7a5a3e), 'front', 'left', 'right', 'up', 'down'),
  );
}

/** 大樓腳下：一圈水泥鋪面、朝巷子那一邊的矮磚牆（中間開一個口）、南面的綠籬；房子後面看得到的只有開場的空中鏡頭。 */
export function yard({ parts, low }: Build, [x0, x1, back, front]: Tower['at'], seed: number): void {
  const rng = createRng(seed * 77 + 5);
  const [west, east, north, south] = [x0 - 1.9, x1 + 1.9, back - 1.9, front + 1.9].map(mToFt) as [number, number, number, number];
  parts.gravel.push(only(block(west, east, -0.3, 0.14, north, south, shade(0x9a968c, 0.92 + 0.14 * rng())), 'up', 'front', 'back', 'left', 'right'));
  const fence = x0 < 0 ? east - 0.5 : west + 0.5;
  const gate = north + (south - north) * (0.3 + 0.4 * rng());
  for (const [z0, z1] of [[north, gate - 5], [gate + 5, south]] as const) {
    parts.stone.push(only(block(fence - 0.25, fence + 0.25, 0, 4.4, z0, z1, 0xaba69a), 'up', 'left', 'right', 'front', 'back'));
  }
  if (low) {
    parts.matte.push(only(block(west + 4, east - 4, 0, 3, south - 3, south - 0.6, 0x46592f), 'up', 'front', 'back', 'left', 'right'));
    return;
  }
  for (let x = west + 4; x < east - 4; x += 6.2) {
    parts.leaves.push(shrub(2.5 + 0.5 * rng(), x, 2, south - 2, shade(0x4f6636, 0.85 + 0.3 * rng()), 'low', Math.floor(rng() * 9000)));
  }
}

export function crossStreet(build: Build, cross: Cross): void {
  const { parts, low } = build;
  const { side, west, east, near, far, front, trees, shops } = cross;
  const rng = createRng(side === -1 ? 640 : 641);
  const north = side === -1;
  /** 一塊鋪面：左右與離原點多遠（公尺）、頂面多高（英尺）；朝著巷子的那一面看得到路緣的側面。 */
  const slab = (x0: number, x1: number, out0: number, out1: number, y: number, color: number, faced = true): void => {
    const [a, b] = [side * mToFt(out0), side * mToFt(out1)].sort((p, q) => p - q) as [number, number];
    const kerb = faced ? ([north ? 'front' : 'back', 'left', 'right'] as const) : [];
    parts.gravel.push(only(block(mToFt(x0), mToFt(x1), -0.3, y, a, b, color), 'up', ...kerb));
  };
  const [mouthW, mouthE] = [LANE_W, LANE_E].map((x) => x * 0.3048) as [number, number];

  // 人行道與路緣石、車道（兩邊的水溝、中間的白線）、對面的人行道。
  for (const [x0, x1, from] of [[WEST_END, mouthW - 0.3, west], [mouthE + 0.3, EAST_END, east]] as const) {
    slab(x0, x1, from, near - 0.18, 0.72, PAVING);
    slab(x0, x1, near - 0.18, near, 0.74, KERB);
  }
  slab(WEST_END, EAST_END, near, near + 0.4, 0.3, 0x8d8a83);
  const middle = (near + far) / 2;
  slab(WEST_END, EAST_END, near + 0.4, middle - 0.08, 0.3, ASPHALT, false);
  slab(WEST_END, EAST_END, middle - 0.08, middle + 0.08, 0.3, PAINT, false);
  slab(WEST_END, EAST_END, middle + 0.08, far - 0.4, 0.3, ASPHALT, false);
  slab(WEST_END, EAST_END, far - 0.4, far, 0.3, 0x8d8a83, false);
  slab(WEST_END, EAST_END, far, far + 0.18, 0.74, KERB);
  slab(WEST_END, EAST_END, far + 0.18, Math.abs(front) + 0.3, 0.72, PAVING, false);
  // 巷口：一條一條的斑馬線，與前面的停止線；白線與柏油是並排的，不是疊上去的。
  const bars = 12;
  for (let index = 0; index < bars; index += 1) {
    const at = (step: number): number => mouthW - 0.3 + ((mouthE - mouthW + 0.6) * step) / bars;
    slab(at(index), at(index + 1), near - 3.2, near, 0.16, index % 2 === 1 ? PAINT : ASPHALT, false);
  }
  slab(mouthW - 0.3, mouthE + 0.3, near - 4.2, near - 3.2, 0.16, ASPHALT, false);
  for (const [x0, x1, color] of [[mouthW - 0.3, mouthW + 0.75, ASPHALT], [mouthW + 0.75, mouthE - 0.75, PAINT], [mouthE - 0.75, mouthE + 0.3, ASPHALT]] as const) {
    slab(x0, x1, near - 4.65, near - 4.2, 0.16, color, false);
  }
  slab(mouthW - 0.3, mouthE + 0.3, near - 5.4, near - 4.65, 0.16, ASPHALT);

  for (const [x, out, size] of trees) {
    streetTree(build, mToFt(x), side * mToFt(out), size, Math.abs(x - 12) < (north ? 26 : 16), rng);
  }

  // 白色的護欄沿著對面的路緣，公車站與巷口對面空著。
  const rail = side * mToFt(far + 0.32);
  for (const [x0, x1] of north ? [[-46, 5.2], [22.4, 52]] as const : [[-40, 6], [15, 44]] as const) {
    const posts = Math.round((x1 - x0) / (low ? 8 : 4));
    for (let post = 0; post <= posts; post += 1) {
      const x = mToFt(x0 + ((x1 - x0) * post) / posts);
      parts.trim.push(only(block(x - 0.18, x + 0.18, 0.7, 3, rail - 0.18, rail + 0.18, shade(WHITE, 0.9)), 'left', 'right', 'front', 'back'));
    }
    parts.trim.push(only(block(mToFt(x0) - 0.6, mToFt(x1) + 0.6, 2, 3.1, rail - 0.34, rail - 0.2, WHITE), 'front', 'back', 'up', 'down', 'left', 'right'));
  }

  // 一樓的招牌與遮陽棚：掛在店面大玻璃的上面。
  placed(build, north ? 180 : 0, [0, 0, mToFt(front)], (wall) => {
    for (const [x0, x1, text, ground, ink, awning] of shops as readonly Shop[]) {
      const [a, b] = (north ? [x0, x1] : [-x1, -x0]).map(mToFt) as [number, number];
      const size = [b - a, 2.7] as const;
      wall.parts.trim.push(only(block(a, b, 10.3, 13, 0, 0.5, 0x8b8d8a), 'left', 'right', 'up', 'down'));
      wall.faces.push({ size, shape: flat(size, [(a + b) / 2, 11.65, 0.5]), paint: fascia(text, ground, ink), px: 16 });
      if (awning !== undefined) {
        wall.parts.matte.push(strip(a, b, [[3.62, 7.7], [3.6, 8.4], [0.1, 10.2]], awning));
      }
    }
  });

  if (north) {
    signal(build);
    busStop(build, mToFt(18.6), rail - 1.6);
    lorry(build, mToFt(9), -mToFt(far - 1.15));
    for (const [x, turn, color] of low ? [] : [[0.2, 8, 0x7c2f2a], [1, -6, 0x5a5f63], [25.6, 4, 0x2f4d6b]] as const) {
      farBicycle(parts, [mToFt(x), 0.72, mToFt(front) + 3.4], turn, color);
    }
  }
}
