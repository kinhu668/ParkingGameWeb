// 5-4 投幣停車場的機器：繳費機、兩台飲料販賣機、回收桶。車停好以後從後面也看得到，所以背面也做。
// 都朝 +Z 做：正面在 z = 0，底邊的中間在原點，x 往看的人的右手邊。單位是英尺。
import { LatheGeometry, Vector2, type BufferGeometry } from 'three';
import { DRINKS, STRIPS, binFront, cameraStrip, doorPrint, drinkHeader, payHeader, payScreen, paySteps, stallPlate } from './coinLotSigns';
import { profile, solid } from './furnitureShapes';
import { dot, glowing, type Rgb } from './interiorKit';
import { flat, type SignPainter } from './japanSigns';
import { dim, type Build } from './neonKit';
import { block, only, shade, type BoxFace } from './partShapes';
import { panel, wall, type Opening } from './storefrontKit';

const FRONT: readonly BoxFace[] = ['front', 'left', 'right', 'up', 'down'];
const [CHROME, BLACK] = [0x9da2a4, 0x15171a];

/** 貼在正面的一塊畫。 */
export function print({ faces }: Build, [x0, x1, y0, y1]: Opening, z: number, paint: SignPainter, px: number, glow?: number, always?: true): void {
  const size = [x1 - x0, y1 - y0] as const;
  faces.push({ size, shape: flat(size, [(x0 + x1) / 2, (y0 + y1) / 2, z]), paint, px, ...(glow === undefined ? {} : { glow }), ...(always === undefined ? {} : { always }) });
}
/** 背面：散熱的百葉、門縫；z 是背面在哪裡。 */
function backDoor({ parts, low }: Build, half: number, [y0, y1]: readonly [number, number], z: number, color: number): void {
  const plate = (geometry: BufferGeometry): BufferGeometry => geometry.rotateY(Math.PI).translate(0, 0, z);
  parts.matte.push(plate(panel(-half + 0.1, half - 0.1, y0 + 0.12, y1 - 0.12, 0.012, shade(color, 0.86))));
  for (let y = y0 + 0.35; !low && y < y0 + 1.3; y += 0.16) {
    parts.matte.push(plate(only(block(-half + 0.3, half - 0.3, y, y + 0.07, 0.01, 0.05, shade(color, 0.6)), 'front', 'up', 'down')));
  }
}

// ── 販賣機 ───────────────────────────────────────────────────────────────

interface Drinks {
  readonly color: number;
  /** 由上往下三層：冷的還是熱的。 */
  readonly rows: readonly [keyof typeof STRIPS, keyof typeof STRIPS, keyof typeof STRIPS];
  readonly header: SignPainter;
  readonly door: SignPainter;
  /** 展示的飲料從哪一瓶開始排：兩台才不會一樣。 */
  readonly first: number;
}
export const VENDING: readonly Drinks[] = [
  {
    color: 0xc9cbc6, rows: ['cold', 'cold', 'hot'], first: 0,
    header: drinkHeader('つめた〜い お茶・水', '#e9f6ff', '#1a5cb8'),
    door: doorPrint('#dfeaf0', ['#a8d4ea', '#5aa8d8', '#1f6cb4'], ['冷たい一本で', 'ひと休み'], '#1a4c94'),
  },
  {
    color: 0xa82018, rows: ['cold', 'hot', 'hot'], first: 3,
    header: drinkHeader('あったか〜い 珈琲', '#ffe9c2', '#b41e14'),
    door: doorPrint('#b4231a', ['#d8542a', '#ec9a3a', '#f8d488'], ['雨の日は', '温かい一本を'], '#fff1d8'),
  },
];
/** 一台的半寬與高；看得到飲料的那扇窗。 */
export const MACHINE = { half: 1.11, top: 6, deep: 2.4 } as const;
const WINDOW: Opening = [-0.98, 0.98, 2.66, 5.4];
/** 三層：瓶底的高度、瓶子多高。 */
const SHELVES = [[4.62, 0.68], [3.76, 0.64], [2.98, 0.42]] as const;

/** 展示用的一瓶：半圈的皮，瓶口往裡收；低畫質是一片平的，圓的明暗已經畫在上面。 */
export function bottle(x: number, y: number, height: number, low: boolean): BufferGeometry {
  const radius = height > 0.5 ? 0.108 : 0.104;
  if (low) {
    return flat([radius * 2, height], [x, y + height / 2, -0.14]);
  }
  const outline: readonly (readonly [number, number])[] =
    height > 0.5
      ? [[radius, 0], [radius, height * 0.66], [radius * 0.52, height * 0.86], [radius * 0.5, height]]
      : [[radius, 0], [radius, height * 0.9], [radius * 0.84, height]];
  // 貼圖由下往上按高度，不按段數：瓶蓋才會剛好在瓶口。
  const shape = new LatheGeometry(outline.map(([r, up]) => new Vector2(r, up)), 6, -Math.PI / 2, Math.PI);
  const [positions, uv] = [shape.getAttribute('position'), shape.getAttribute('uv')];
  for (let index = 0; index < uv.count; index += 1) {
    uv.setY(index, positions.getY(index) / height);
  }
  return shape.translate(x, y, -0.16);
}

export function vendingMachine(build: Build, { color, rows, header, door, first }: Drinks): void {
  const { parts, faces, options, low } = build;
  const { half, top, deep } = MACHINE;
  const port: Opening = [-0.82, 0.3, 0.55, 1.02];
  const power = options.lampsLit ? 1 : 0.55;
  parts.enamel.push(
    only(block(-half, half, 0.24, top, -deep, 0, color), 'left', 'right', 'up', 'back'),
    wall([-half, half, 0.24, top], 0, color, [WINDOW, port], 0.3),
  );
  parts.matte.push(only(block(-half + 0.08, half - 0.08, 0, 0.24, -deep + 0.1, -0.14, BLACK), 'front', 'left', 'right', 'back'));
  backDoor(build, half, [0.24, top], -deep, 0x8f9390);

  // 窗裡：發亮的背板、兩側直的燈條、一層一層的飲料與價格。
  const [x0, x1, y0, y1] = WINDOW;
  const lamp: Rgb = [1.9, 2.05, 2.15];
  parts.inside.push(glowing(panel(x0, x1, y0, y1, -0.29, 0xffffff), dim([0.6, 0.66, 0.7], power)));
  for (const x of [x0 + 0.03, x1 - 0.03]) {
    parts.inside.push(glowing(only(block(x - 0.03, x + 0.03, y0 + 0.04, y1 - 0.04, -0.27, -0.2, 0xffffff), 'front', 'left', 'right'), dim(lamp, power)));
  }
  SHELVES.forEach(([y, height], row) => {
    const kind = rows[row] ?? 'cold';
    const shelf = DRINKS[kind];
    for (let slot = 0; slot < 7; slot += 1) {
      const paint = shelf[(first + row * 3 + slot * (slot % 2 === 0 ? 1 : 2)) % shelf.length];
      if (paint !== undefined) {
        faces.push({ size: [0.33, 0.66], shape: bottle(-0.78 + slot * 0.26, y, height, low), paint, glow: 0.8 * power + 0.1, always: true, px: 110 });
      }
    }
    parts.inside.push(glowing(only(block(x0 + 0.06, x1 - 0.06, y - 0.03, y - 0.01, -0.28, -0.05, 0xffffff), 'up', 'front'), dim([0.5, 0.52, 0.52], power)));
    print(build, [x0 + 0.05, x1 - 0.05, y - 0.27, y - 0.04], -0.045, STRIPS[kind], 110, 0.85, true);
  });
  parts.glass.push(panel(x0, x1, y0, y1, -0.012, 0xffffff));
  print(build, [-half + 0.08, half - 0.08, 5.47, 5.92], 0.02, header, 90, 1.15, true);

  // 門的下半：印的畫、取物口、投幣口。
  print(build, [-half + 0.07, half - 0.07, 1.1, 2.58], 0.012, door, 70);
  parts.matte.push(panel(port[0], port[1], port[2], port[3], -0.29, BLACK));
  parts.enamel.push(only(block(port[0] + 0.02, port[1] - 0.02, port[2] + 0.02, port[3] - 0.06, -0.1, -0.06, 0x2b2f33), 'front', 'up'));
  parts.trim.push(only(block(0.42, 0.98, 1.36, 2.5, 0.012, 0.05, CHROME), ...FRONT));
  parts.matte.push(panel(0.5, 0.9, 2.2, 2.26, 0.06, BLACK), panel(0.76, 0.8, 1.86, 2.04, 0.06, BLACK), panel(0.5, 0.72, 1.44, 1.62, 0.06, BLACK));
  parts.inside.push(
    glowing(panel(0.5, 0.9, 2.28, 2.32, 0.06, 0xffffff), dim([0.3, 2.4, 0.8], power)),
    glowing(panel(0.5, 0.7, 1.88, 2.02, 0.06, 0xffffff), dim([2, 0.42, 0.14], power)),
  );
  parts.trim.push(only(block(0.46, 0.94, 0.58, 0.94, 0.006, 0.05, shade(color, 0.7)), ...FRONT));
  parts.matte.push(panel(0.52, 0.88, 0.64, 0.86, 0.058, BLACK));
  // 門的左右兩邊壓著鋁條，雨天夜裡靠它勾出邊。
  for (const x of low ? [] : [-half + 0.025, half - 0.025]) {
    parts.trim.push(only(block(x - 0.03, x + 0.03, 0.26, top - 0.03, -0.02, 0.035, 0x9ba0a2), ...FRONT));
  }
  if (low) {
    return;
  }
  // 朝車格的那一側：門縫、壓縮機的散熱孔、寫著地址的貼紙；x 從門往後。
  const flank = (x0: number, x1: number, y0: number, y1: number, tone: number): BufferGeometry => panel(x0, x1, y0, y1, 0.02, tone).rotateY(Math.PI / 2).translate(half, 0, 0);
  parts.matte.push(
    flank(0.32, 0.35, 0.28, top - 0.05, shade(color, 0.45)),
    flank(0.62, 1.16, 4.22, 4.58, 0xd4d3cc), flank(0.68, 1.1, 4.42, 4.46, 0x55595c), flank(0.68, 0.96, 4.31, 4.35, 0x55595c),
  );
  for (let y = 0.52; y < 1.6; y += 0.15) {
    parts.matte.push(flank(1.15, 2.15, y, y + 0.065, shade(color, 0.36)));
  }
}

// ── 繳費機 ───────────────────────────────────────────────────────────────

export const PAY = { half: 1, deep: 1.35, roof: 5.6 } as const;

export function payMachine(build: Build): void {
  const { parts, faces, options, low } = build;
  const { half, deep, roof } = PAY;
  const box = solid(options.detail);
  const power = options.lampsLit ? 1 : 0.5;
  const [body, seam] = [0xc9c7bd, 0x55564f];
  parts.stone.push(only(block(-half - 0.16, half + 0.16, 0, 0.34, -deep - 0.1, 0.24, 0x9b968b), ...FRONT, 'back'));
  parts.enamel.push(box(-half, half, 0.34, 5.3, -deep, 0, 0.05, body));
  backDoor(build, half, [0.4, 5.2], -deep, 0x9fa19b);
  // 兩扇門的縫、鎖孔。
  parts.matte.push(
    panel(-half + 0.08, half - 0.08, 2.1, 2.13, 0.008, seam), panel(-half + 0.08, half - 0.08, 4.54, 4.57, 0.008, seam), panel(0.84, 0.9, 1.2, 1.32, 0.008, seam),
  );
  print(build, [-0.93, 0.93, 4.64, 5.2], 0.02, payHeader, 100, 1.4, true);

  // 操作面：螢幕、1–5 的大按鈕與確認鍵。
  parts.trim.push(only(block(-0.88, 0.2, 3.7, 4.44, 0, 0.05, 0x24272b), ...FRONT));
  print(build, [-0.8, 0.12, 3.77, 4.37], 0.06, payScreen, 130, 1.2, true);
  parts.trim.push(only(block(0.27, 0.9, 3.36, 4.44, 0, 0.03, 0x3a3e42), ...FRONT));
  [0, 1, 2, 3, 4].forEach((stall) => {
    const [x, y] = [0.44 + 0.3 * (stall % 2), 4.2 - 0.33 * Math.floor(stall / 2)];
    parts.trim.push(only(block(x - 0.13, x + 0.13, y - 0.12, y + 0.12, 0.03, 0.075, 0x9b7a14), ...(low ? (['front'] as const) : FRONT)));
    const paint = stallPlate[stall];
    if (paint !== undefined) {
      faces.push({ size: [0.24, 0.22], shape: flat([0.24, 0.22], [x, y, 0.08]), paint, px: 150, glow: 0.9, always: true });
    }
  });
  parts.inside.push(glowing(only(block(0.62, 0.86, 3.43, 3.65, 0.03, 0.08, 0xffffff), ...FRONT), dim([0.2, 1.5, 0.5], power)));

  // 收錢：紙鈔口有綠燈、硬幣口、收據、退幣盤。
  parts.trim.push(
    only(block(-0.84, 0.02, 3.16, 3.52, 0, 0.05, CHROME), ...FRONT), only(block(0.3, 0.86, 2.78, 3.2, 0, 0.05, CHROME), ...FRONT),
    only(block(-0.44, 0.44, 2.2, 2.27, 0, 0.17, CHROME), ...FRONT),
  );
  parts.matte.push(
    panel(-0.72, -0.1, 3.27, 3.32, 0.058, BLACK), panel(0.42, 0.46, 2.88, 3.1, 0.058, BLACK),
    panel(0.58, 0.8, 2.93, 2.98, 0.058, BLACK), panel(-0.4, 0.4, 2.27, 2.62, 0.01, BLACK),
  );
  parts.inside.push(glowing(panel(-0.72, -0.1, 3.36, 3.4, 0.058, 0xffffff), dim([0.3, 2.6, 0.8], power)));
  print(build, [-0.86, 0.72, 0.56, 1.98], 0.012, paySteps, 80);
  for (const side of [-1, 1]) {
    faces.push({ size: [0.46, 3.3], shape: flat([0.46, 3.3], [side * (half + 0.012), 3, -0.5], side > 0 ? 90 : 270), paint: cameraStrip, px: 60 });
  }

  // 小屋頂與底下的燈：車開得到前面，不能伸太遠。
  parts.trim.push(
    only(block(-half - 0.14, half + 0.14, 5.46, roof, -deep - 0.06, 0.34, 0x1450a8), ...FRONT, 'back'),
    only(block(-half + 0.06, half - 0.06, 5.3, 5.46, -deep + 0.1, -0.1, 0x8a8f92), 'front', 'left', 'right', 'back'),
  );
  parts.inside.push(glowing(only(block(-0.72, 0.72, 5.4, 5.455, 0.08, 0.26, 0xffffff), 'down', 'front', 'left', 'right'), dim([3.4, 3.5, 3.4], power)));
}

/** 販賣機旁邊的回收桶：斜的蓋子上一個圓的投入口。 */
export function recyclingBin(build: Build): void {
  const { parts, options, low } = build;
  const [half, deep, rim] = [0.6, 1.14, 2.36];
  const box = solid(options.detail);
  parts.matte.push(
    only(block(-half + 0.05, half - 0.05, 0, 0.12, -deep + 0.05, -0.05, BLACK), 'front', 'left', 'right', 'back'),
    box(-half, half, 0.12, rim, -deep, 0, 0.05, 0x5f6b6a),
    profile([[0.03, rim], [0.03, rim + 0.14], [-0.5, rim + 0.72], [-deep - 0.03, rim + 0.72], [-deep - 0.03, rim]], -half - 0.03, half + 0.03, 0x1f5a42),
  );
  // 蓋子的斜面往後倒 42 度，洞口開在斜面上。
  const lid = (geometry: BufferGeometry): BufferGeometry => geometry.rotateX(-0.74).translate(0, rim + 0.43, -0.235);
  parts.trim.push(lid(dot(0, 0, 0.012, 0.25, 0xb9bdbb, low ? 8 : 20)));
  parts.matte.push(lid(dot(0, 0, 0.026, 0.2, BLACK, low ? 8 : 20)));
  print(build, [-0.48, 0.48, 1.1, 2.1], 0.012, binFront, low ? 40 : 70);
}
