// 5-4 夜街的路口：日本橫的紅綠燈（左綠、中黃、右紅），伸在車道上方 4.7 公尺以上；行人的燈紅上綠下；路名牌 ゆうひ通り。
// 我們這個方向是紅燈，橫街是綠燈。座標就是關卡的座標。
import type { LightPanel } from '../render/lightBake';
import { dot, glowing } from './interiorKit';
import { fillBox, flat, write, type SignPainter } from './japanSigns';
import { placed, type Build } from './neonKit';
import { bar, block, only, type Point } from './partShapes';
import { disc, tube } from './storefrontKit';

const [BODY, POLE] = [0x4a5254, 0x6b6660] as const;
/** 亮著與沒亮的燈片；再亮顏色就褪成白的。 */
const LAMPS = {
  green: { on: [0.12, 2.8, 1.8], off: [0.012, 0.035, 0.03] },
  yellow: { on: [3.4, 1.7, 0.1], off: [0.04, 0.03, 0.01] },
  red: { on: [1.5, 0.03, 0.012], off: [0.05, 0.012, 0.01] },
} as const;

/** 一具橫的三色燈：中心、朝哪裡、哪一顆亮。 */
function signal(build: Build, at: Point, facingDeg: number, shining: 'red' | 'green'): void {
  const { options: { lampsLit }, low } = build;
  placed(build, facingDeg, at, ({ parts }) => {
    parts.trim.push(only(block(-2.3, 2.3, -0.78, 0.78, -0.35, 0.3, BODY), 'front', 'back', 'left', 'right', 'up', 'down'));
    (['green', 'yellow', 'red'] as const).forEach((name, index) => {
      const x = (index - 1) * 1.5;
      const [on, sides] = [name === shining, low ? 10 : 20];
      parts.inside.push(glowing(dot(x, 0, 0.36, 0.58, 0xffffff, sides), lampsLit ? LAMPS[name][on ? 'on' : 'off'] : [0.2, 0.2, 0.2]));
      // 遮陽的短簷。
      parts.trim.push(only(block(x - 0.66, x + 0.66, 0.62, 0.7, 0.3, 1.25, BODY), 'front', 'left', 'right', 'up', 'down'));
      for (const side of low ? [] : [-1, 1]) {
        parts.trim.push(only(bar([x + side * 0.66, 0.6, 0.3], [x + side * 0.66, 0.2, 1.05], 0.06, BODY), 'left', 'right', 'up', 'down'));
      }
    });
  });
}

/** 行人的燈：上面紅底站著的人，下面綠底走路的人。 */
const figure =
  (walking: boolean, on: boolean): SignPainter =>
  (pen, w, h) => {
    fillBox(pen, '#0c0e10', 0, 0, w, h);
    pen.fillStyle = walking ? (on ? '#4affc0' : '#0f2a24') : on ? '#ff4a30' : '#2a0f0c';
    pen.beginPath();
    pen.arc(w * 0.5, h * 0.19, h * 0.095, 0, Math.PI * 2);
    pen.fill();
    pen.lineCap = 'round';
    [pen.strokeStyle, pen.lineWidth] = [pen.fillStyle, h * 0.13];
    const limbs = walking
      ? [[0.5, 0.4, 0.48, 0.6], [0.48, 0.6, 0.3, 0.88], [0.48, 0.6, 0.66, 0.86], [0.5, 0.38, 0.28, 0.54], [0.5, 0.38, 0.72, 0.52]]
      : [[0.5, 0.38, 0.5, 0.6], [0.43, 0.6, 0.43, 0.9], [0.57, 0.6, 0.57, 0.9], [0.35, 0.38, 0.35, 0.6], [0.65, 0.38, 0.65, 0.6]];
    for (const [x0 = 0, y0 = 0, x1 = 0, y1 = 0] of limbs) {
      pen.beginPath();
      pen.moveTo(x0 * w, y0 * h);
      pen.lineTo(x1 * w, y1 * h);
      pen.stroke();
    }
  };
const FIGURES = { stand: [figure(false, false), figure(false, true)], walk: [figure(true, false), figure(true, true)] } as const;
function walkSignal(build: Build, at: Point, facingDeg: number, go: boolean): void {
  placed(build, facingDeg, at, ({ parts, faces }) => {
    parts.trim.push(only(block(-0.72, 0.72, -1.45, 1.45, -0.35, 0.3, BODY), 'front', 'back', 'left', 'right', 'up', 'down'));
    for (const [y, pair, on] of [[0.7, FIGURES.stand, !go], [-0.7, FIGURES.walk, go]] as const) {
      const size = [1.12, 1.12] as const;
      faces.push({ size, shape: flat(size, [0, y, 0.36]), paint: pair[on ? 1 : 0], glow: on ? 3 : 0.7, px: 36 });
      parts.trim.push(only(block(-0.66, 0.66, y + 0.62, y + 0.68, 0.3, 0.9, BODY), 'front', 'left', 'right', 'up', 'down'));
    }
  });
}

/** 桿子與伸出去的兩支橫臂：腳在 (x, z)，臂伸到 reach。 */
function mast({ parts, low }: Build, x: number, z: number, reach: number, height: number): void {
  const sides = low ? 7 : 14;
  parts.trim.push(
    tube(0.3, 0.44, height, x, 0.5, z, POLE, sides),
    tube(0.62, 0.62, 0.9, x, 0.5, z, POLE, sides),
    disc(0.3, x, height + 0.5, z, POLE, sides),
  );
  for (const [y0, y1, thick] of [[19.9, 20.5, 0.3], [18.5, 18.9, 0.24]] as const) {
    parts.trim.push(only(bar([x, y0, z], [reach, y1, z], thick, POLE), 'left', 'right', 'up', 'down', 'front', 'back'));
  }
  const middle = (x + reach) / 2;
  parts.trim.push(only(bar([middle, 18.7, z], [middle, 20.2, z], 0.18, POLE), 'left', 'right', 'up', 'down'));
}

/** 路名牌：藍底白字，掛在橫臂上。 */
const streetName: SignPainter = (pen, w, h) => {
  fillBox(pen, '#ffffff', 0, 0, w, h);
  fillBox(pen, '#1747a0', w * 0.012, h * 0.045, w * 0.976, h * 0.91);
  write(pen, 'ゆうひ通り', [w * 0.08, h * 0.1, w * 0.84, h * 0.54], { color: '#ffffff' });
  write(pen, 'Yuhi-dori Ave.', [w * 0.2, h * 0.67, w * 0.6, h * 0.23], { color: '#ffffff', weight: 700 });
};

/** 近的兩支桿子頂上兼作路燈：燈頭在哪裡。 */
const [NEAR_WEST, NEAR_EAST] = [{ x: 27.2, z: -97, lamp: 35.4, reach: 43.4, head: 40.6 }, { x: 78.8, z: -97, lamp: 70.6 }] as const;
const LAMP_Y = 30;
/** 每一支桿子的腳：中心與高度。 */
export const POSTS = [[NEAR_WEST.x, NEAR_WEST.z, 30], [NEAR_EAST.x, NEAR_EAST.z, 30], [18.9, -107.4, 11.5], [79.5, -146.5, 24.5], [18.9, -146.6, 11.5]] as const;
export const SIGNAL_LIGHTS: readonly LightPanel[] = [
  ...[NEAR_WEST, NEAR_EAST].map(({ lamp, z }): LightPanel => ({ at: [lamp, LAMP_Y - 0.2, z], facing: 'down', size: [2.6, 1], color: 0xfff2dc, strength: 6 })),
  { at: [NEAR_WEST.head + 1.5, 18.6, NEAR_WEST.z + 0.7], facing: 180, size: [1.1, 1.1], color: 0xff3018, strength: 0.5 },
];

/** 桿子頂上的路燈：斜著往上伸的臂、扁扁的 LED 燈頭。 */
function roadLamp({ parts, options: { lampsLit } }: Build, { x, z, lamp }: typeof NEAR_WEST | typeof NEAR_EAST): void {
  parts.trim.push(
    only(bar([x, 26.8, z], [lamp, LAMP_Y, z], 0.26, POLE), 'left', 'right', 'up', 'down'),
    only(block(lamp - 1.5, lamp + 1.5, LAMP_Y, LAMP_Y + 0.4, z - 0.6, z + 0.6, 0x8a8d8c), 'front', 'back', 'left', 'right', 'up', 'down'),
  );
  const lens = only(block(lamp - 1.3, lamp + 1.3, LAMP_Y - 0.12, LAMP_Y - 0.05, z - 0.5, z + 0.5, 0xffffff), 'down', 'front', 'back', 'left', 'right');
  parts.inside.push(glowing(lens, lampsLit ? [9, 8.5, 7.6] : [0.7, 0.7, 0.68]));
}

/** 近的（在烤光的範圍裡）與遠的（自己帶亮度）分開放。 */
export function signals(near: Build, far: Build): void {
  mast(near, NEAR_WEST.x, NEAR_WEST.z, NEAR_WEST.reach, 27);
  signal(near, [NEAR_WEST.head, 18.6, NEAR_WEST.z + 0.5], 180, 'red');
  signal(near, [NEAR_WEST.x - 3, 18.6, NEAR_WEST.z], 90, 'green');
  near.parts.trim.push(only(bar([NEAR_WEST.x, 18.7, NEAR_WEST.z], [NEAR_WEST.x - 3, 18.7, NEAR_WEST.z], 0.24, POLE), 'left', 'right', 'up', 'down'));
  mast(near, NEAR_EAST.x, NEAR_EAST.z, NEAR_EAST.x + 1.2, 27);
  for (const pole of [NEAR_WEST, NEAR_EAST]) {
    roadLamp(near, pole);
  }
  walkSignal(near, [NEAR_WEST.x + 0.9, 9.6, NEAR_WEST.z], 90, true);
  walkSignal(near, [NEAR_EAST.x - 0.9, 9.6, NEAR_EAST.z], 270, true);
  walkSignal(near, [18, 9.6, -107.4], 0, false);
  near.parts.trim.push(tube(0.22, 0.26, 11, 18.9, 0.5, -107.4, POLE, 8));

  mast(far, 79.5, -146.5, 61, 24);
  signal(far, [63.4, 18.6, -146], 180, 'red');
  signal(far, [82.4, 18.6, -146.5], 270, 'green');
  far.parts.trim.push(only(bar([79.5, 18.7, -146.5], [82.4, 18.7, -146.5], 0.24, POLE), 'left', 'right', 'up', 'down', 'front', 'back'));
  walkSignal(far, [18, 9.6, -146.4], 180, false);
  far.parts.trim.push(tube(0.22, 0.26, 11, 18.9, 0.5, -146.6, POLE, 8));
  far.faces.push({ size: [8, 2.2], shape: flat([8, 2.2], [71, 21.8, -146]), paint: streetName, glow: 0.95, px: 20 });
  far.parts.trim.push(only(block(66.9, 75.1, 20.6, 23, -146.4, -146.2, 0x8a8d8c), 'front', 'back', 'left', 'right', 'up'));
}
