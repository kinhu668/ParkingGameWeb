// 日本的電線桿：5-1 縣道旁整齊的一排、5-3 商店街線多得像蜘蛛網的一排、5-6 小巷裡嵌在牆縫中的一排共用。
// 一頭大一頭小的水泥桿、左右交替的踏腳釘、黃黑護板、鍍鋅的橫擔、白瓷礙子、灰色的變壓器、通信的粗纜線與接續盒、路燈。
// 桿子一根一個實例：擋在鏡頭與車之間的那一根自己淡掉；電線很細，不跟著淡。
// 單位是英尺。桿子自己的座標：原點在桿腳、電線沿著 X、馬路在 +Z；馬路在北邊的那一排整根轉半圈，在西邊的轉四分之一圈。
import { CylinderGeometry, Group, InstancedMesh, Matrix4, SphereGeometry, Vector3, type BufferGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ftToM } from '../core/units';
import { createScenerySurface } from '../materials/surfaceMaterial';
import type { VehicleDetail } from '../render/quality';
import { arc, bent, turned } from './alleyKit';
import { tinge } from './backyardHouses';
import { tinted } from './lotProps';
import { occluderBox, registerOccluders } from './occluders';
import { bar, block, only, polygons, shade, type Point } from './partShapes';
import type { Spot } from './plazaStores';
import { panel } from './storefrontKit';
import { meshOf, pipe } from './tubes';
import { wire } from './wires';

const [CONCRETE, STEEL, PORCELAIN, CAN] = [0xb9b4a7, 0x9da2a0, 0xe6e4dc, 0xb0b5b1] as const;
const [YELLOW, BLACK, CABLE] = [0xdba514, 0x23221f, 0x2a2722] as const;
/** 桿腳與桿頂的半徑。 */
const GIRTH = [0.59, 0.325] as const;

// ── 零件 ─────────────────────────────────────────────────────────────────

type RadiusAt = (y: number) => number;
const taper = (top: number, [foot, head]: Spot = GIRTH): RadiusAt => (y) => foot + ((head - foot) * y) / top;

/** 水泥桿：腳邊濺髒了，越往上越乾淨，橫擔底下又流了一點髒水；兩道模板的接縫。 */
function shaft(top: number, low: boolean, [foot, head]: Spot = GIRTH): BufferGeometry[] {
  const sides = low ? 9 : 20;
  const tone = (y: number): number => 0.72 + 0.3 * Math.min(1, y / 5) - 0.14 * Math.max(0, (y - top + 11) / 11);
  const trunk = new CylinderGeometry(head, foot, top, sides, low ? 3 : 9, true).translate(0, top / 2, 0);
  const cap = new SphereGeometry(head, sides, 2, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.4, 1).translate(0, top, 0);
  const seams = low ? [] : [-1, 1].map((side) => {
    const [a, b] = [foot + 0.012, head + 0.012];
    const face = [[0.025, 0, a], [0.025, top, b], [-0.025, top, b], [-0.025, 0, a]].map(([x = 0, y = 0, z = 0]) => new Vector3(-x, y, z));
    return polygons([face], shade(CONCRETE, 0.78), new Vector3(0, top / 2, 0)).rotateY(side * 1.2 + (side > 0 ? 0 : Math.PI));
  });
  return [tinge(tinted(trunk, CONCRETE), (_x, y) => tone(y)), ...(low ? [] : [tinted(cap, shade(CONCRETE, 0.85))]), ...seams];
}

/** 桿腳的黃黑護板：斜條紋繞著桿子，一圈爬整數組，剛好接得起來；上下兩道不鏽鋼束帶。 */
function guard([from, to]: Spot, radiusAt: RadiusAt, low: boolean): BufferGeometry[] {
  const [columns, pitch, turns] = low ? [6, 1.5, 2] : [16, 1.2, 3];
  const stripes = [YELLOW, BLACK].map((color, half) => {
    const [positions, normals, indices]: [number[], number[], number[]] = [[], [], []];
    const edge = (column: number, row: number): number => Math.min(to, Math.max(from, from + (row + half / 2 + (turns * column) / columns - turns) * pitch));
    for (let column = 0; column < columns; column += 1) {
      for (let row = 0; row < (to - from) / pitch + turns; row += 1) {
        const corners = [[column, edge(column, row)], [column + 1, edge(column + 1, row)], [column + 1, edge(column + 1, row + 0.5)], [column, edge(column, row + 0.5)]] as const;
        if (corners[2][1] > corners[0][1]) {
          const first = positions.length / 3;
          for (const [at, y] of corners) {
            const angle = (at / columns) * Math.PI * 2;
            const radius = radiusAt(y) + 0.025;
            positions.push(Math.sin(angle) * radius, y, Math.cos(angle) * radius);
            normals.push(Math.sin(angle), 0, Math.cos(angle));
          }
          indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
        }
      }
    }
    return tinge(meshOf(positions, normals, indices, color), (_x, y) => 0.78 + 0.22 * Math.min(1, y / 2.4));
  });
  const band = (y: number): BufferGeometry => tinted(new CylinderGeometry(radiusAt(y) + 0.045, radiusAt(y) + 0.045, 0.07, columns, 1, true).translate(0, y, 0), STEEL);
  return [...stripes, ...(low ? [] : [band(from + 0.12), band(to - 0.12)])];
}

/** 踏腳釘：左右交替，每 45 公分一根，從一人高的地方開始；turn 是往馬路那一邊轉多少。 */
function steps([from, to]: Spot, radiusAt: RadiusAt, low: boolean, turn = 0): BufferGeometry[] {
  const apart = low ? 2.4 : 0.74;
  return Array.from({ length: Math.floor((to - from) / apart) }, (_, index) => {
    const [side, y] = [index % 2 === 0 ? 1 : -1, from + index * apart];
    const root = radiusAt(y) - 0.03;
    return only(bar([side * root, y, 0], [side * (root + 0.56), y + 0.02, 0], low ? 0.08 : 0.06, 0x868b8a), 'left', 'right', 'up', 'down', 'front').rotateY(-side * turn);
  });
}

/** 橫擔：75 公厘的方鋼管，沿著 Z；braces 是斜撐接到離桿子多遠。 */
const crossArm = (y: number, [from, to]: Spot, braces: readonly number[], low: boolean): BufferGeometry[] => [
  block(0.33, 0.57, y - 0.12, y + 0.12, from, to, STEEL),
  ...(low ? [] : [block(-0.46, 0.33, y - 0.05, y + 0.05, -0.46, 0.46, shade(STEEL, 0.85))]),
  ...(low ? [] : braces).map((z) => only(bar([0.6, y - 0.08, z], [0.44, y - 0.62 * Math.abs(z), Math.sign(z) * 0.16], 0.09, STEEL), 'left', 'right', 'up', 'down')),
];

/** 高壓線的白瓷礙子，底在 y，高 0.54。 */
const pin = (x: number, y: number, z: number, low: boolean): BufferGeometry =>
  turned(low ? [[0.2, 0], [0.18, 0.3], [0.01, 0.52]] : [[0.05, 0], [0.06, 0.12], [0.22, 0.15], [0.12, 0.29], [0.18, 0.37], [0.01, 0.54]], x, y, z, PORCELAIN, low ? 4 : 8);
/** 低壓線、電話線的小礙子。 */
const spool = (x: number, y: number, z: number, low: boolean, size = 1): BufferGeometry =>
  turned(
    (
      low ? ([[0.13, 0], [0.12, 0.25], [0.01, 0.27]] as const) : ([[0.14, 0.02], [0.08, 0.13], [0.14, 0.23], [0.01, 0.28]] as const)
    ).map(([radius, up]) => [radius * size, up * size] as const),
    x, y, z, PORCELAIN, low ? 3 : 6,
  );

/** 掛在橫擔上的白色開關盒（高壓熔絲）。 */
const cutout = (x: number, y: number, z: number): BufferGeometry[] => [
  only(block(x - 0.16, x + 0.16, y, y + 0.7, z - 0.18, z + 0.18, PORCELAIN), 'front', 'back', 'left', 'right', 'up'),
  only(block(x - 0.13, x + 0.13, y - 0.16, y, z - 0.14, z + 0.14, 0x3a3b3a), 'front', 'back', 'left', 'right', 'down'),
];

/** 筆畫：左下角、右上角（字高 1、寬 0.56）。30 是 30 kVA。 */
const DIGITS: Readonly<Record<'2' | '3' | '0', readonly (readonly [number, number, number, number])[]>> = {
  2: [[0, 0.86, 0.56, 1], [0.42, 0.5, 0.56, 0.86], [0, 0.43, 0.56, 0.57], [0, 0.14, 0.14, 0.5], [0, 0, 0.56, 0.14]],
  3: [[0, 0.86, 0.56, 1], [0.42, 0.14, 0.56, 0.86], [0.1, 0.43, 0.42, 0.57], [0, 0, 0.56, 0.14]],
  0: [[0, 0, 0.14, 1], [0.42, 0, 0.56, 1], [0.14, 0.86, 0.42, 1], [0.14, 0, 0.42, 0.14]],
};

/** 灰色的柱上變壓器：鐵桶（底在 y）、蓋子的邊、兩支白瓷套管、抱箍，桶身漆著容量。 */
function transformer(x: number, y: number, z: number, size: '20' | '30', low: boolean): BufferGeometry[] {
  const radius = size === '30' ? 0.84 : 0.76;
  const outline = low
    ? ([[0.9, 0], [1, 0.1], [1, 2.56], [0.02, 2.84]] as const)
    : ([[0.02, 0], [0.9, 0.02], [1, 0.12], [1, 2.42], [1.08, 2.45], [1.08, 2.6], [0.6, 2.8], [0.02, 2.86]] as const);
  const digits = low ? [] : [...size].map((digit, index) => {
    const strokes = DIGITS[digit as '2' | '3' | '0'].map(
      ([x0, y0, x1, y1]) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([u = 0, v = 0]) => new Vector3((u - 0.28) * 0.6, 1.2 + v * 0.6, radius + 0.03)),
    );
    return polygons(strokes, 0x2c3d63).rotateY((index - 0.5) * 0.56).translate(x, y, z);
  });
  return [
    turned(outline.map(([wide, up]) => [wide * radius, up] as const), x, y, z, CAN, low ? 9 : 18),
    ...[-0.32, 0.32].map(
      (dx) => turned(low ? [[0.13, 0], [0.03, 0.5]] : [[0.12, 0], [0.14, 0.1], [0.07, 0.2], [0.12, 0.3], [0.03, 0.5]], x + dx, y + 2.76, z, PORCELAIN, low ? 5 : 7),
    ),
    ...[0.5, 2].map((up) => only(block(x - 0.2, x + 0.2, y + up, y + up + 0.22, 0.2, z - radius + 0.1, 0x7e8482), 'left', 'right', 'up', 'down')),
    ...digits,
  ];
}

/** 通信纜線的接續盒：掛在纜線上的黑色長筒，沿著 X。 */
const closure = (x: number, y: number, z: number, long: number, low: boolean): BufferGeometry =>
  turned(
    low ? [[0.02, 0], [0.16, 0.1], [0.16, long - 0.1], [0.02, long]] : [[0.02, 0], [0.13, 0.08], [0.17, 0.2], [0.17, long - 0.2], [0.13, long - 0.08], [0.02, long]],
    0, 0, 0, 0x2e3032, low ? 4 : 9,
  ).rotateZ(-Math.PI / 2).translate(x, y, z);

/** 多出來的線盤成一圈一圈，綁在桿子旁邊。 */
const coil = (x: number, y: number, z: number, radius: number, thick: number, low: boolean): BufferGeometry[] =>
  (low ? [0] : [0, 1]).map((lap) =>
    pipe(
      arc(0, 0, 0, radius * (1 - 0.1 * lap), 90, 90 + 340, low ? 7 : 14), thick, CABLE, 3, 'open',
    ).scale(1, 1.12, 1).rotateY(0.2 * (lap - 0.5)).translate(x + 0.07 * lap, y - 0.05 * lap, z + thick * 2 * (lap - 0.5)));

/** 跳線、引下線。 */
const lead = (points: readonly Point[], thick = 0.032): BufferGeometry => pipe(bent(points, 0.5, 2), thick, CABLE, 3, 'open');

/** 路邊看得到的號碼牌：藍的一塊、白的一塊，直排的小字用幾筆代表。 */
const plates = (radius: number, low: boolean): BufferGeometry[] => {
  const plate = (y0: number, y1: number, color: number): BufferGeometry => only(
    block(-0.17, 0.17, y0, y1, radius - 0.12, radius + 0.05, color), 'front', 'left', 'right', 'up', 'down',
  );
  const letters = low ? [] : [7.38, 7.6, 7.82, 8.04, 8.26, 8.6, 8.82].flatMap((y, letter) =>
    [
      [-0.09, 0.02, 0.09, 0.045], [-0.08, 0.075, 0.08, 0.1], [-0.1, 0.13, 0.1, 0.155], [letter % 2 === 0 ? -0.013 : -0.06, 0.02, letter % 2 === 0 ? 0.013 : -0.035, 0.16],
    ].map(([x0 = 0, y0 = 0, x1 = 0, y1 = 0]) =>
      panel(x0, x1, y + y0, y + y1, radius + 0.075, letter > 4 ? 0xe8ebec : 0x3a3f45)));
  return [plate(7.3, 8.5, 0xdfddd2), plate(8.55, 9.05, 0x2f5f9a), ...letters];
};

// ── 兩種桿子 ─────────────────────────────────────────────────────────────

/** 沿路的一條線：掛在桿子上多高、往馬路多遠、半徑、一百英尺垂多少。 */
type Line = readonly [y: number, out: number, radius: number, sag: number];

interface PoleStyle {
  readonly top: number;
  /** far：遠處的只剩桿子、護板、橫擔與礙子。 */
  readonly shape: (low: boolean, far: boolean) => BufferGeometry[];
  readonly cans: (low: boolean) => BufferGeometry[];
  /** 前面幾條最粗最顯眼：low 只畫 few[0] 條，遠處的 few[1] 條。 */
  readonly lines: readonly Line[];
  readonly few: readonly [near: number, far: number];
}

/** 5-1：高壓三條、低壓三條、兩條通信纜線，頂上一條地線。 */
const TIDY: PoleStyle = {
  top: 38,
  shape: (low, far) => {
    const radiusAt = taper(38);
    const post = [
      ...shaft(38, low), ...guard([0.5, 5], radiusAt, low), only(block(-0.06, 0.06, 38, 38.75, -0.06, 0.06, STEEL), 'front', 'back', 'left', 'right', 'up'),
      ...crossArm(36.2, [-2.9, 2.9], [-1.9, 1.9], low), ...[-2.6, 1.05, 2.6].map((z) => pin(0.45, 36.32, z, low)),
      only(block(-0.09, 0.09, 26.9, 29.1, 0.3, 0.56, STEEL), 'front', 'left', 'right', 'up', 'down'), ...[27.1, 27.85, 28.6].map((y) => spool(0, y, 0.72, low)),
    ];
    return far ? post : [
      ...post, ...steps([6.4, 27], radiusAt, low), ...plates(radiusAt(8), low),
      // 通信的纜線：兩支小托架，接續盒與盤起來的餘線。
      ...[19.2, 17.9].map((y) => only(block(-0.06, 0.06, y - 0.16, y - 0.04, 0.3, 0.86, STEEL), 'front', 'left', 'right', 'up', 'down')),
      closure(1.7, 17.68, 0.78, 1.7, low), ...coil(-0.95, 18.05, 0.78, 0.5, 0.035, low),
      // 往地下的管線，貼在背著馬路的那一面。
      pipe([[-0.16, 0.4, -0.62], [-0.12, 17.6, -0.5]], 0.085, 0x8f8d84, low ? 4 : 7, 'open'),
      // 防犯燈：往路上伸的彎管，扁的燈頭，底面是白的燈罩。
      pipe(bent([[0, 21.2, 0.3], [0, 22.5, 1.3], [0, 22.8, 2.9]], 1, low ? 2 : 5), 0.075, STEEL, low ? 4 : 7, 'open'),
      block(-0.26, 0.26, 22.72, 22.94, 2.6, 4.2, 0xc4c8c6), only(block(-0.2, 0.2, 22.68, 22.7, 2.8, 4.1, 0xe9eae4), 'down', 'front', 'left', 'right'),
    ];
  },
  cans: (low) => [
    ...crossArm(34, [0.3, 2.7], [], low), ...transformer(0, 30.2, 1.5, '30', low), ...[1.1, 2.2].flatMap((z) => cutout(0.45, 33.2, z)),
    ...(low ? [] : [
      lead([[0.45, 36.8, 1.05], [0.45, 35.2, 0.75], [0.45, 33.9, 1.1]]), lead([[0.45, 36.8, 2.6], [0.45, 35, 2.9], [0.45, 33.9, 2.2]]),
      lead([[0.45, 33.05, 1.1], [0.42, 33.3, 1.75], [0.32, 33.45, 1.5]]), lead([[0.45, 33.05, 2.2], [0, 32.9, 2.4], [-0.32, 33.45, 1.5]]),
      ...[27.4, 28.15, 28.9].map((y, index) => lead([[-0.3 + 0.2 * index, 30.6, 0.8], [-0.3 + 0.2 * index, y + 0.5, 1], [-0.05, y, 0.78]], 0.04)),
    ]),
  ],
  lines: [
    [19.2, 0.84, 0.05, 2.1], [17.9, 0.84, 0.045, 2.1], [36.84, -2.6, 0.034, 1.7], [36.84, 1.05, 0.034, 1.8], [36.84, 2.6, 0.034, 1.7],
    [28.74, 0.8, 0.04, 1.9], [27.98, 0.8, 0.04, 2], [27.24, 0.8, 0.04, 1.9], [38.7, 0, 0.022, 1.4], [19.34, 0.84, 0.014, 2.06],
  ],
  few: [8, 5],
};

/** 5-3：桿子站在屋簷前，橫擔都往街上伸；兩顆變壓器、四條低壓線、一排電話線的小礙子、一大把纜線。 */
const DENSE: PoleStyle = {
  top: 34,
  shape: (low, far) => {
    const radiusAt = taper(34);
    const post = [
      ...shaft(34, low), ...guard([0.12, 4.9], radiusAt, low),
      ...crossArm(32.6, [-1.5, 4.5], [2.4], low), ...[-1.2, 1.6, 4.2].map((z) => pin(0.45, 32.72, z, low)),
      ...crossArm(26, [-2.2, 3], [-1.5, 1.8], low), ...[-1.9, 0.75, 1.75, 2.75].map((z) => spool(0.45, 26.12, z, low, 1.2)),
      ...crossArm(22.4, [-1.7, 3.1], [], low), ...(low ? [-1.4, 1.4, 2.8] : [-1.4, -0.8, 0.8, 1.4, 2.1, 2.8]).map((z) => spool(0.45, 22.52, z, low, 0.8)),
    ];
    return far ? post : [
      ...post, ...steps([6.4, 25.4], radiusAt, low),
      ...[20.7, 19.9, 19.1].map((y) => only(block(-0.07, 0.07, y - 0.18, y - 0.05, 0.3, 1.24, STEEL), 'front', 'left', 'right', 'up', 'down')),
      closure(1.3, 20.42, 1.16, 2, low), closure(-3.1, 19.64, 1.16, 1.6, low), ...coil(-1.05, 19.95, 1.2, 0.62, 0.045, low), ...coil(1.15, 18.85, 1.16, 0.46, 0.035, low),
      // 灰色的接線箱與貼著桿子下來的管線。
      only(block(-0.42, 0.42, 16.6, 18, 0.36, 0.86, 0x959a95), 'front', 'left', 'right', 'up', 'down'),
      pipe([[-0.2, 0.05, -0.6], [-0.12, 19, -0.48]], 0.085, 0x86837a, low ? 4 : 7, 'open'), pipe([[0.2, 9, 0.56], [0.14, 16.6, 0.48]], 0.05, CABLE, low ? 3 : 5, 'open'),
      // 街燈：彎頸的鐵管，綠色琺瑯的淺盤燈罩；燈泡由 poleLamp 另外給。
      pipe(bent([[0, 13.4, 0.42], [0, 15.6, 0.9], [0, 16.5, 2.3], [0, 16.3, LAMP.out], [0, LAMP.y + 0.42, LAMP.out]], 0.9, low ? 1 : 3), 0.07, 0x3d4a44, low ? 3 : 6, 'open'),
      only(bar([0, 14.2, 0.42], [0, 16.1, 1.7], 0.05, 0x3d4a44), 'left', 'right', 'up', 'down'),
      turned(low ? [[0.78, 0], [0.16, 0.44]] : [[0.8, 0], [0.76, 0.07], [0.42, 0.2], [0.17, 0.34], [0.14, 0.52]], 0, LAMP.y, LAMP.out, 0x365e50, low ? 9 : 18),
      turned([[0.15, 0.4], [0.77, 0.005]], 0, LAMP.y, LAMP.out, 0xe9e4d4, low ? 9 : 18),
    ];
  },
  cans: (low) => [
    ...crossArm(30.4, [-0.6, 3], [], low), ...transformer(-0.92, 27.1, 1.62, '30', low), ...transformer(0.92, 27.1, 1.62, '20', low),
    ...[1, 1.8, 2.6].flatMap((z) => cutout(0.45, 29.6, z)), only(block(-1.5, 1.5, 28.9, 29.14, 0.34, 0.56, STEEL), 'front', 'up', 'down', 'left', 'right'),
    ...(low ? [] : [
      ...([[1.6, 1], [1.6, 1.8], [4.2, 2.6]] as const).map(([from, to]) => lead([[0.45, 33.2, from], [0.45, 31.6, (from + to) / 2 + 0.5], [0.45, 30.3, to]])),
      ...([[1, -1.24], [1.8, -0.6], [2.6, 0.6]] as const).map(([from, to]) => lead([[0.45, 29.45, from], [to * 0.6, 29.6, 2.3], [to, 30.3, 1.62]])),
      ...[-0.9, -0.5, 0.6, 1].map((x, index) => lead([[x, 27.6, 0.9], [x * 0.7, 26.9, 0.7 + 0.5 * index], [0.45, 26.4, [-1.9, 0.75, 1.75, 2.75][index] ?? 0]], 0.04)),
    ]),
  ],
  lines: [
    [20.7, 1.16, 0.085, 1.7], [19.9, 1.16, 0.07, 2.3], [19.1, 1.16, 0.055, 1.5], [33.26, 1.6, 0.036, 1.6], [33.26, 4.2, 0.036, 1.7], [33.26, -1.2, 0.036, 1.5],
    [26.44, 1.75, 0.045, 2], [26.44, 2.75, 0.045, 2.3], [26.44, 0.75, 0.045, 1.8], [22.74, 1.4, 0.03, 1.6], [22.74, 2.8, 0.03, 1.9], [22.74, -0.8, 0.03, 1.5],
  ],
  few: [9, 6],
};
/** 5-3 的街燈：燈罩的下緣多高、往街上伸多遠。 */
const LAMP = { y: 15.4, out: 3.3 } as const;

/** 5-6：11 公尺的桿子站在兩棟房子的牆縫裡，屋頂以下的橫擔只能往巷子伸，線才閃得過伸出來的招牌。 */
const LANE_GIRTH = [0.49, 0.31] as const;
const LANE: PoleStyle = {
  top: 36.1,
  shape: (low, far) => {
    const radiusAt = taper(36.1, LANE_GIRTH);
    const post = [
      ...shaft(36.1, low, LANE_GIRTH), ...guard([0.1, 4.92], radiusAt, low),
      ...crossArm(34.5, [-1.3, 4.6], [2.4], low), ...[-1, 1.8, 4.3].map((z) => pin(0.45, 34.62, z, low)),
      ...crossArm(26.6, [-0.42, 5.5], [2.6], low), ...[3.9, 4.55, 5.2].map((z) => spool(0.45, 26.72, z, low, 1.2)),
      ...crossArm(21.6, [-0.42, 4.7], [2.2], low), ...(low ? [3.6] : [3.05, 3.6]).map((z) => spool(0.45, 21.72, z, low, 0.8)),
    ];
    // 遠處的用一片鐵件代表底下的吊架：纜線到最後一根才不是斷在半空中。
    return far ? [...post, only(block(0.4, 0.5, 20.4, 21.5, 4, 4.6, STEEL), 'left', 'right')] : [
      ...post, ...steps([6.4, 26], radiusAt, low, 0.9), ...plates(radiusAt(8), low),
      // 三條通信的纜線掛在同一支橫擔底下，接續盒一前一後，多出來的線盤成兩圈。
      ...[4.1, 4.5].map((z) => only(block(0.4, 0.5, 20.2, 21.5, z - 0.05, z + 0.05, STEEL), 'front', 'left', 'right', 'back')),
      closure(1.2, 21.04, 4.1, 2, low), closure(-3.4, 20.28, 4.5, 1.7, low), ...coil(-1, 20.62, 4.1, 0.6, 0.045, low), ...coil(2.1, 20.08, 4.5, 0.46, 0.035, low),
      // 灰色的接線箱、貼著桿子下來的管線與接地線的護管。
      only(block(-0.4, 0.4, 16.9, 18.4, 0.3, 0.84, 0x959a95), 'front', 'left', 'right', 'up', 'down'),
      only(block(-0.26, 0.26, 12.7, 13.7, 0.3, 0.66, 0x5d6264), 'front', 'left', 'right', 'up', 'down'),
      pipe([[-0.2, 0.05, -0.55], [-0.12, 21, -0.42]], 0.08, 0x86837a, low ? 4 : 7, 'open'), pipe([[0.34, 0.1, -0.34], [0.26, 8.6, -0.3]], 0.05, 0xb3b1a6, low ? 3 : 5, 'open'),
      pipe([[0.16, 13.7, 0.44], [0.14, 16.9, 0.42]], 0.045, CABLE, low ? 3 : 5, 'open'),
    ];
  },
  cans: (low) => [
    ...crossArm(32.6, [0.3, 3.4], [], low), ...transformer(0, 28.6, 1.58, '30', low), ...[1.2, 2.4].flatMap((z) => cutout(0.45, 31.8, z)),
    ...(low ? [] : [
      lead([[0.45, 35.1, 1.8], [0.45, 33.6, 1.5], [0.45, 32.5, 1.2]]), lead([[0.45, 35.1, 4.3], [0.45, 33.7, 3.2], [0.45, 32.5, 2.4]]),
      lead([[0.45, 31.65, 1.2], [0.42, 31.8, 1.85], [0.32, 31.85, 1.58]]), lead([[0.45, 31.65, 2.4], [0, 31.4, 2.6], [-0.32, 31.85, 1.58]]),
      ...[3.9, 4.55, 5.2].map((z, index) => lead([[-0.3 + 0.2 * index, 29, 2.3], [-0.1 + 0.2 * index, 28.2, 2.9], [0.45, 27.05, z]], 0.04)),
    ]),
  ],
  lines: [
    [21.34, 4.1, 0.09, 1.9], [20.6, 4.5, 0.07, 2.4], [26.98, 4.55, 0.045, 2], [35.16, 1.8, 0.036, 1.6], [35.16, 4.3, 0.036, 1.7],
    [26.98, 3.9, 0.045, 1.8], [26.98, 5.2, 0.045, 2.2], [35.16, -1, 0.036, 1.5], [21.94, 3.6, 0.03, 1.6], [21.94, 3.05, 0.03, 1.9],
  ],
  few: [6, 5],
};

const POLE_STYLES = { tidy: TIDY, dense: DENSE, lane: LANE } as const;
export type PoleStyleName = keyof typeof POLE_STYLES;

// ── 一排桿子 ─────────────────────────────────────────────────────────────

export interface PolePlace {
  readonly x: number;
  readonly z: number;
  readonly transformer?: true;
  /** 遠處的：桿子（沒有街燈）與接到它的電線都用簡單的畫。 */
  readonly far?: true;
  /** 只有桿子用簡單的畫，電線照樣拉滿。 */
  readonly plain?: true;
}
/** 畫得完整的那幾根：有踏腳釘、接續盒與街燈，擋到車會淡掉。 */
export const isFullPole = ({ far, plain }: PolePlace): boolean => far !== true && plain !== true;

export interface PoleRow {
  readonly style: PoleStyleName;
  /** 由西到東，或由北到南；電線照這個順序一根接一根。 */
  readonly places: readonly PolePlace[];
  /** 馬路在桿子的哪一邊。 */
  readonly road: 'north' | 'south' | 'west';
}
/** 桿子要轉多少，馬路才在它的 +Z。 */
const TURN = { south: 0, north: Math.PI, west: -Math.PI / 2 } as const;

/** 桿子座標的一點在關卡的哪裡。 */
export const onPole = ({ road }: Pick<PoleRow, 'road'>, { x, z }: PolePlace, [dx, y, out]: Point): Point =>
  (road === 'south' ? [x + dx, y, z + out] : road === 'north' ? [x - dx, y, z - out] : [x - out, y, z + dx]);

/** 一排電線桿：完整的、簡單的、變壓器各一個實例網格；簡單的離得遠，擋不到鏡頭。 */
export function createPoles(name: string, row: PoleRow, detail: VehicleDetail): Group {
  const { style, places, road } = row;
  const { top, shape, cans } = POLE_STYLES[style];
  const scale = ftToM(1);
  // 離心成形的水泥桿很光滑，沒有模板的接縫；鋼與瓷也用同一種材質：都是霧的，只差顏色。
  const material = createScenerySurface(
    'plaster', { color: 0xffffff, roughness: 0.78, wetResponse: 0, overlays: { dirt: 0.3, streaks: 0.35, oil: 0, tireMarks: 0 }, parameters: { vertexColors: true } },
  );
  const group = new Group();
  const instanced = (kind: string, pieces: BufferGeometry[], at: readonly PolePlace[]): InstancedMesh => {
    const mesh = new InstancedMesh(mergeGeometries(pieces).scale(scale, scale, scale), material, at.length);
    mesh.name = `${name}:${kind}`;
    [mesh.castShadow, mesh.receiveShadow] = [true, true];
    at.forEach(({ x, z }, index) => mesh.setMatrixAt(index, new Matrix4().makeRotationY(TURN[road]).setPosition(ftToM(x), 0, ftToM(z))));
    group.add(mesh);
    return mesh;
  };
  const low = detail === 'low';
  const [near, far, loaded] = [places.filter(isFullPole), places.filter((place) => !isFullPole(place)), places.filter((place) => place.transformer === true)];
  const poles = instanced('poles', shape(low, false), near);
  instanced('farPoles', shape(true, true), far);
  const loads = instanced('transformers', cans(low), loaded);
  registerOccluders(
    group,
    near.map((place, index) => ({
      boxes: [occluderBox({ x: ftToM(place.x), y: ftToM(top / 2), z: ftToM(place.z) }, { x: ftToM(1.2), y: ftToM(top), z: ftToM(1.2) })],
      parts: [{ mesh: poles, index }, ...(place.transformer === true ? [{ mesh: loads, index: loaded.indexOf(place) }] : [])],
      passable: true,
    })),
  );
  return group;
}

/** 桿子之間沿路的線；兩頭有一根是遠的就用簡單的畫。 */
export function strungWires(row: PoleRow, detail: VehicleDetail): BufferGeometry[] {
  const { lines, few } = POLE_STYLES[row.style];
  return row.places.slice(1).flatMap((to, index) => {
    const from = row.places[index] ?? to;
    const far = from.far === true || to.far === true;
    const shown = far ? few[1] : detail === 'low' ? few[0] : lines.length;
    const span = Math.hypot(to.x - from.x, to.z - from.z) / 100;
    return lines.slice(0, shown).map(([y, out, radius, sag]) =>
      wire(new Vector3(...onPole(row, from, [0.45, y, out])), new Vector3(...onPole(row, to, [0.45, y, out])), radius, sag * span ** 2, far ? 'low' : detail));
  });
}

/** 5-3 街燈的燈泡：中心與照下來的光從哪裡發出來。 */
export const poleLamp = (row: PoleRow, place: PolePlace): Point => onPole(row, place, [0, LAMP.y + 0.08, LAMP.out]);
