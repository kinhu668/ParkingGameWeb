// 5-7 休息站門前的一排：九台販賣機（七台飲料、一台現煮咖啡、一台冰淇淋）、上面的長燈箱、兩旁的分類垃圾桶。
// 一台一台都朝 +Z 做：正面在 z = 0，底邊的中間在原點。單位是英尺。
import type { BufferGeometry } from 'three';
import { bottle, print } from './coinLotMachines';
import { DRINKS, doorPrint, drinkHeader } from './coinLotSigns';
import { BIN_LABELS } from './hinodeMartSigns';
import { dot, glowing, type Rgb } from './interiorKit';
import type { SignPainter } from './japanSigns';
import { dim, placed, shaded, type Build } from './neonKit';
import { block, only, shade, type BoxFace } from './partShapes';
import { WALK } from './restStopKit';
import { coffeeFace, iceFace, mountainDoor, STRIPS, teaDoor, vendingBand } from './restStopSigns';
import { panel, wall, type BuildingBlock, type Opening } from './storefrontKit';

const FRONT: readonly BoxFace[] = ['front', 'left', 'right', 'up', 'down'];
const [HALF, TOP, DEEP] = [1.67, 6.02, 2.36];
const [BLACK, CHROME] = [0x15171a, 0x9da2a4];
/** 看得到飲料的窗；下面取貨的洞。 */
const WINDOW: Opening = [-1.54, 1.54, 2.74, 5.4];
const PORT: Opening = [-1.2, 0.42, 0.5, 0.98];
/** 三層：瓶底的高度、瓶子多高。 */
const SHELVES = [[4.62, 0.68], [3.76, 0.64], [2.98, 0.5]] as const;

interface Machine {
  readonly color: number;
  /** 由上往下三層。 */
  readonly rows: readonly [keyof typeof STRIPS, keyof typeof STRIPS, keyof typeof STRIPS];
  readonly header: SignPainter;
  readonly door: SignPainter;
}
const [WHITE, RED, NAVY] = [0xe2e5e6, 0xb4221a, 0x1d4696];
const [cool, teaTime, warm, energy] = [
  drinkHeader('つめた〜い', '#e9f6ff', '#1a5cb8'), drinkHeader('お茶・水', '#eef6dc', '#2f6a24'), drinkHeader('あたたか〜い', '#ffe9c2', '#b41e14'),
  drinkHeader('ジュース・炭酸', '#fff2b4', '#c2461a'),
];
const [waves, embers, night] = [
  doorPrint('#dfeaf0', ['#a8d4ea', '#5aa8d8', '#1f6cb4'], ['運転のあとに', 'ひと休み'], '#1a4c94'),
  doorPrint('#b4231a', ['#d8542a', '#ec9a3a', '#f8d488'], ['寒い夜は', '温かい一本を'], '#fff1d8'),
  doorPrint('#173a80', ['#2a62b8', '#5a9ae0', '#bfe0fa'], ['24時間', 'いつでも冷たい'], '#ffffff'),
];
/** 由西往東九台；中間兩台是咖啡與冰。顏色照定案的圖：白、紅、藍、白、紅、白、藍、紅、白。 */
const MACHINES: readonly (Machine | 'coffee' | 'ice')[] = [
  { color: WHITE, rows: ['cold', 'cold', 'both'], header: teaTime, door: teaDoor }, { color: RED, rows: ['cold', 'both', 'hot'], header: warm, door: embers },
  { color: NAVY, rows: ['cold', 'cold', 'cold'], header: energy, door: night }, { color: WHITE, rows: ['cold', 'cold', 'cold'], header: cool, door: mountainDoor },
  'coffee', 'ice',
  { color: NAVY, rows: ['cold', 'both', 'hot'], header: cool, door: night }, { color: RED, rows: ['cold', 'cold', 'hot'], header: energy, door: embers },
  { color: WHITE, rows: ['both', 'hot', 'hot'], header: warm, door: waves },
];
/** 第一台的中心、一台隔多遠、正面在牆前面多遠。 */
const ROW = { x: -47.24, step: 3.675, z: 2.82 } as const;
const [LEFT, RIGHT] = [ROW.x - HALF, ROW.x + 8 * ROW.step + HALF];
/** 一整排機器佔的地方：跟車鏡頭不能站進去。 */
export const MACHINE_ROW: BuildingBlock = { x0: LEFT, x1: RIGHT, front: ROW.z, back: 0, top: WALK + TOP };

/** 機身：門框留著洞、黑色的底座、門兩邊的鋁條；side 是朝外看得到的側面。 */
function cabinet({ parts, low }: Build, color: number, openings: readonly Opening[]): void {
  parts.enamel.push(
    only(block(-HALF, HALF, 0.26, TOP, -DEEP, 0, color), 'left', 'right', 'up'),
    wall([-HALF, HALF, 0.26, TOP], 0, color, openings, 0.32),
  );
  parts.matte.push(only(block(-HALF + 0.07, HALF - 0.07, 0, 0.26, -DEEP + 0.1, -0.12, BLACK), 'front', 'left', 'right'));
  for (const x of low ? [] : [-HALF + 0.03, HALF - 0.03]) {
    parts.trim.push(only(block(x - 0.03, x + 0.03, 0.28, TOP - 0.03, -0.02, 0.04, 0x9ba0a2), ...FRONT));
  }
  if (!low) {
    // 側面的門縫與散熱孔：最外面那兩台看得到。
    for (const [turn, side] of [[Math.PI / 2, 1], [-Math.PI / 2, -1]] as const) {
      const flank = (z0: number, z1: number, y0: number, y1: number): BufferGeometry =>
        panel(Math.min(side * z0, side * z1), Math.max(side * z0, side * z1), y0, y1, 0.015, shade(color, 0.42)).rotateY(turn).translate(side * HALF, 0, 0);
      parts.matte.push(flank(0.3, 0.33, 0.3, TOP - 0.05), ...[0, 1, 2, 3, 4].map((slot) => flank(1.1, 2, 0.6 + slot * 0.16, 0.67 + slot * 0.16)));
    }
  }
}

/** 收錢的那一塊：紙鈔、硬幣、找零、感應的燈與小螢幕。 */
function till({ parts, options }: Build, color: number): void {
  const power = options.lampsLit ? 1 : 0.55;
  parts.trim.push(
    only(block(0.72, 1.5, 1.16, 2.56, 0.012, 0.05, CHROME), ...FRONT), only(block(0.8, 1.42, 0.56, 0.96, 0.006, 0.05, shade(color, 0.7)), ...FRONT),
  );
  parts.matte.push(
    panel(0.82, 1.3, 2.26, 2.31, 0.06, BLACK), panel(1.32, 1.36, 1.9, 2.08, 0.06, BLACK), panel(0.82, 1.12, 1.26, 1.5, 0.06, BLACK),
    panel(0.88, 1.34, 0.63, 0.88, 0.058, BLACK),
  );
  parts.inside.push(
    glowing(panel(0.82, 1.3, 2.34, 2.38, 0.06, 0xffffff), dim([0.3, 2.2, 0.8], power)),
    glowing(panel(0.82, 1.12, 1.92, 2.06, 0.06, 0xffffff), dim([1.9, 0.4, 0.14], power)),
    glowing(panel(0.84, 1.1, 1.58, 1.82, 0.06, 0xffffff), dim([0.35, 0.8, 1.7], power)),
  );
}

function drinks(build: Build, { color, rows, header, door }: Machine, first: number): void {
  const { parts, faces, options, low } = build;
  const power = options.lampsLit ? 1 : 0.55;
  cabinet(build, color, [WINDOW, PORT]);
  const [x0, x1, y0, y1] = WINDOW;
  const tubeLight: Rgb = [1.75, 1.9, 2];
  // 窗裡：發亮的背板（上面比下面亮）、兩側直的燈管、一層一層的飲料。
  parts.inside.push(shaded(panel(x0, x1, y0, y1, -0.3, 0xffffff), (_x, y) => dim([0.62, 0.68, 0.72], power * (0.72 + (0.36 * (y - y0)) / (y1 - y0)))));
  for (const x of [x0 + 0.035, x1 - 0.035]) {
    parts.inside.push(glowing(only(block(x - 0.035, x + 0.035, y0 + 0.04, y1 - 0.04, -0.28, -0.2, 0xffffff), 'front', 'left', 'right'), dim(tubeLight, power)));
  }
  SHELVES.forEach(([y, height], row) => {
    const kind = rows[row] ?? 'cold';
    for (let slot = 0; slot < 10; slot += 1) {
      const hot = kind === 'hot' || (kind === 'both' && slot > 5);
      const shelf = hot ? DRINKS.hot : DRINKS.cold;
      const paint = shelf[(first + row * 3 + slot * (slot % 2 === 0 ? 1 : 2)) % shelf.length];
      if (paint !== undefined) {
        faces.push({ size: [0.33, 0.66], shape: bottle(-1.35 + slot * 0.3, y, hot ? 0.47 : height, low), paint, glow: 0.78 * power + 0.1, always: true, px: 100 });
      }
    }
    parts.inside.push(glowing(only(block(x0 + 0.07, x1 - 0.07, y - 0.03, y - 0.01, -0.29, -0.05, 0xffffff), 'up', 'front'), dim([0.5, 0.52, 0.52], power)));
    print(build, [x0 + 0.04, x1 - 0.04, y - 0.28, y - 0.035], -0.045, STRIPS[kind], 100, 0.85, true);
  });
  parts.glass.push(panel(x0, x1, y0, y1, -0.012, 0xffffff));
  print(build, [-HALF + 0.08, HALF - 0.08, 5.47, 5.94], 0.02, header, 84, 1.1, true);
  print(build, [-HALF + 0.08, HALF - 0.08, 1.06, 2.62], 0.012, door, 56, 0.55 * power);
  parts.matte.push(panel(PORT[0], PORT[1], PORT[2], PORT[3], -0.31, BLACK));
  parts.enamel.push(only(block(PORT[0] + 0.02, PORT[1] - 0.02, PORT[2] + 0.02, PORT[3] - 0.06, -0.1, -0.06, 0x2b2f33), 'front', 'up'));
  till(build, color);
}

/** 咖啡與冰：整面是一塊亮的畫，下面一個取物口。 */
function pictured(build: Build, color: number, paint: SignPainter): void {
  const { parts, options } = build;
  cabinet(build, color, [PORT]);
  print(build, [-HALF + 0.09, HALF - 0.09, 1.1, 5.94], 0.02, paint, 74, options.lampsLit ? 1.02 : 0.8, true);
  parts.matte.push(panel(PORT[0], PORT[1], PORT[2], PORT[3], -0.31, BLACK));
  till(build, color);
}

/** 分類垃圾桶：一整座白色的櫃子，一格一個投入口、一塊牌子。 */
function bins(build: Build, count: number, first: number): void {
  const { parts, low } = build;
  const [wide, high, deep] = [1.36, 3.5, 1.7];
  const half = (count * wide) / 2;
  parts.enamel.push(
    only(block(-half, half, 0.2, high, -deep, 0, 0xc9ccc8), 'front', 'left', 'right'),
    only(block(-half - 0.05, half + 0.05, high, high + 0.1, -deep, 0.05, 0x8f9695), 'front', 'left', 'right', 'up'),
  );
  parts.matte.push(only(block(-half + 0.05, half - 0.05, 0, 0.2, -deep, -0.08, BLACK), 'front', 'left', 'right'));
  for (let index = 0; index < count; index += 1) {
    const x = -half + (index + 0.5) * wide;
    parts.matte.push(panel(x + wide / 2 - 0.015, x + wide / 2 + 0.015, 0.22, high, 0.012, 0x4a4f50));
    if (index + first === 0) {
      parts.trim.push(only(block(x - 0.46, x + 0.46, 2.72, 3.24, 0, 0.04, CHROME), ...FRONT));
      parts.matte.push(panel(x - 0.4, x + 0.4, 2.78, 3.18, 0.05, BLACK));
    } else {
      parts.trim.push(dot(x, 2.98, 0.02, 0.33, CHROME, low ? 8 : 20));
      parts.matte.push(dot(x, 2.98, 0.045, 0.26, BLACK, low ? 8 : 20));
    }
    const label = BIN_LABELS[(index + first) % BIN_LABELS.length];
    if (label !== undefined) {
      print(build, [x - 0.56, x + 0.56, 1.4, 2.5], 0.02, label, 60);
    }
  }
}

export function restStopVending(build: Build): void {
  MACHINES.forEach((machine, index) => {
    // 一台一台放得沒有那麼齊。
    placed(build, 180, [ROW.x + index * ROW.step, WALK, ROW.z - 0.05 * (index % 3)], (side) => {
      if (machine === 'coffee') {
        pictured(side, 0x8a2018, coffeeFace);
      } else if (machine === 'ice') {
        pictured(side, WHITE, iceFace);
      } else {
        drinks(side, machine, index * 2);
      }
    });
  });
  placed(build, 180, [(LEFT + RIGHT) / 2, 0, 0], (side) => {
    // 長燈箱：兩段一樣的畫，鋁框。
    const half = (RIGHT - LEFT) / 2;
    side.parts.trim.push(only(block(-half, half, 7.42, 8.94, 0.06, 0.72, 0xb4b8b8), ...FRONT));
    for (const at of [-half / 2, half / 2]) {
      print(side, [at - half / 2 + 0.08, at + half / 2 - 0.08, 7.52, 8.84], 0.75, vendingBand, 40, 1.12);
    }
  });
  placed(build, 180, [-51.6, WALK, 1.9], (side) => bins(side, 3, 0));
  placed(build, 180, [-14.45, WALK, 1.9], (side) => bins(side, 2, 1));
}
