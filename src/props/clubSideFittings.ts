// 側牆上與牆腳的東西（clubSide.ts）：鋼門、投光燈、上屋頂的籠梯、監視器、電線管、消防接頭、配電箱、瓦斯表、員工抽菸的長椅。
// 都在 onWall 裡做：朝 +Z、牆面是 z = 0、x 往北、y = 0 是人行道。單位是英尺。
import { type BufferGeometry } from 'three';
import type { VehicleDetail } from '../render/quality';
import { bent } from './alleyKit';
import { knob, STEEL, TOP, wallPack } from './clubFront';
import { bollard, DOORS, FACE, fixed, round, standing, type SideParts, type Words } from './clubSideKit';
import { turned } from './interiorKit';
import { bar, rod, shade, type Point } from './partShapes';
import { flatNumber, lettering } from './signLetters';
import { bench, disc, hoseBib, louver, panel, tube, type Opening } from './storefrontKit';
import { pipe } from './tubes';

const RED = 0xa3261f;
const BRASS = 0xa8874a;
const CONDUIT = 0x9aa09f;
const CABINET = 0x8f9590;
const PAPER = 0xdcd8cc;
/** 外露的電線管走在直條紋與波浪板之間那一條。 */
const RUN = 12.72;

const sidesOf = (detail: VehicleDetail, low: number, high: number): number => (detail === 'low' ? low : high);

/** 一塊小牌子：薄鐵板、一行字（letter 是字高）。low 的字太小看不清楚，只留一條。 */
export function plate(
  parts: SideParts,
  text: string,
  x: number,
  y: number,
  z: number,
  [wide, high]: readonly [number, number],
  letter: number,
  [board, ink]: readonly [number, number],
  detail: VehicleDetail,
): void {
  const low = y + (high - letter) / 2;
  parts.trim.push(
    fixed(x - wide / 2, x + wide / 2, y, y + high, z, z + 0.03, board),
    detail === 'low'
      ? panel(x - wide * 0.4, x + wide * 0.4, low + letter * 0.2, low + letter * 0.8, z + 0.06, ink)
      : lettering(text, { x, y: low, z: z + 0.06, height: letter, depth: 0, color: ink }, 'low'),
  );
}

/** 鋼門：門框、門片、鉸鏈、踢板、門把、門檻與門上的滴水條；門退在厚厚的混凝土板裡。handle 是門把在哪一側。 */
export function steelDoor(parts: SideParts, [x0, x1, , head]: Opening, color: number, handle: 1 | -1, detail: VehicleDetail): void {
  const [left, right, top] = [x0 + 0.17, x1 - 0.17, head - 0.17];
  const [frame, z] = [shade(color, 0.7), -0.2];
  parts.trim.push(
    fixed(x0, left, 0, head, -0.4, 0.05, frame),
    fixed(right, x1, 0, head, -0.4, 0.05, frame),
    fixed(left, right, top, head, -0.4, 0.05, frame),
    panel(left, right, 0.03, top, z, color),
    fixed(x0 - 0.12, x1 + 0.12, head + 0.02, head + 0.1, FACE, FACE + 0.26, shade(color, 0.85)),
  );
  const edge = handle === 1 ? right : left;
  const hung = handle === 1 ? left : right;
  parts.metal.push(
    fixed(left, right, 0, 0.05, -0.4, 0.1, 0x86867e),
    panel(left + 0.12, right - 0.12, 0.12, 0.95, z + 0.04, 0x8f9391),
    fixed(edge - handle * 0.42 - 0.07, edge - handle * 0.42 + 0.07, 3.1, 3.75, z, z + 0.05, 0xa9aba6),
    bar([edge - handle * 0.4, 3.5, z + 0.17], [edge - handle * 0.8, 3.48, z + 0.17], 0.07, 0xb4b6b0),
  );
  if (detail === 'high') {
    // 鉸鏈與門片四周的縫。
    parts.metal.push(...[0.7, head * 0.48, head - 1.1].map((y) => fixed(hung - 0.05, hung + 0.05, y, y + 0.38, z, z + 0.1, shade(frame, 0.7))));
    const gap = shade(color, 0.35);
    parts.trim.push(
      panel(left, left + 0.03, 0.05, top, z + 0.015, gap),
      panel(right - 0.03, right, 0.05, top, z + 0.015, gap),
      panel(left, right, top - 0.03, top, z + 0.015, gap),
    );
  }
}

/** 門上的小燈：底座、玻璃罩與外面的鐵籠。 */
export function jarLight(parts: SideParts, x: number, y: number, lampsLit: boolean, detail: VehicleDetail): void {
  const sides = sidesOf(detail, 6, 10);
  parts.metal.push(
    knob(x, y, FACE, FACE + 0.14, 0.26, 0x8d918c, sides),
    tube(0.2, 0.2, 0.1, x, y - 0.04, FACE + 0.36, 0x8d918c, sides),
    rod([x, y, FACE + 0.1], [x, y, FACE + 0.36], 0.07, 0.07, 0x8d918c, 5),
  );
  parts.enamel.push(turned([[0.01, y - 0.46], [0.13, y - 0.4], [0.17, y - 0.04]], x, FACE + 0.36, lampsLit ? 0xfff0cc : 0xc9c7bc, sides));
}

/** 籠梯：兩根扁鐵、一格一格的橫檔，離地 8 ft 以上有護籠；下面一片鎖住的鐵板，外人爬不上去。 */
function cagedLadder(parts: SideParts, x: number, danger: string, detail: VehicleDetail): void {
  const rung = 1.5;
  const [low, top] = [1, TOP + 3.5];
  const color = 0x9da3a1;
  for (const side of [x - 0.74, x + 0.74]) {
    parts.trim.push(standing(side - 0.04, side + 0.04, low, top, rung - 0.12, rung + 0.12, color));
    for (const y of [2.4, 9.2, 16.4, 25.6]) {
      parts.trim.push(fixed(side - 0.035, side + 0.035, y, y + 0.16, 0.1, rung - 0.1, color));
      if (detail === 'high') {
        parts.trim.push(fixed(side - 0.16, side + 0.16, y - 0.12, y + 0.28, 0.12, 0.2, shade(color, 0.9)));
      }
    }
  }
  for (let y = low + 0.4; y < TOP + 0.4; y += detail === 'low' ? 2 : 1) {
    parts.trim.push(fixed(x - 0.72, x + 0.72, y, y + 0.075, rung - 0.04, rung + 0.04, shade(color, 0.92)));
  }
  // 護籠：一圈一圈的扁鐵與七根直的。
  const steps = detail === 'low' ? 4 : 8;
  const outline = Array.from({ length: steps + 1 }, (_, index) => {
    const angle = (index / steps) * Math.PI;
    return [x - 1.15 * Math.cos(angle), rung + 1.15 + 1.2 * Math.sin(angle)] as const;
  });
  const loop = [[x - 0.76, rung], [x - 1.15, rung + 0.5], ...outline, [x + 1.15, rung + 0.5], [x + 0.76, rung]] as const;
  for (let y = 8.2; y < top; y += detail === 'low' ? 8.4 : 4.2) {
    parts.trim.push(pipe(loop.map(([px, pz]): Point => [px, y, pz]), 0.06, color, sidesOf(detail, 3, 4), 'open'));
  }
  for (const [px, pz] of outline.filter((_, index) => index % (detail === 'low' ? 2 : 1) === 0)) {
    parts.trim.push(standing(px - 0.045, px + 0.045, 8.2, top - 0.1, pz - 0.045, pz + 0.045, shade(color, 0.95)));
  }
  // 鎖住的鐵板：框、門片、鉸鏈、掛鎖。
  const [plateZ, tone] = [rung + 0.2, 0xb0b5b2];
  parts.trim.push(
    fixed(x - 0.92, x + 0.92, low + 0.1, 8, plateZ - 0.12, plateZ, tone),
    ...[low + 0.1, 4.4, 7.86].map((y) => fixed(x - 0.92, x + 0.92, y, y + 0.14, plateZ, plateZ + 0.05, shade(tone, 0.85))),
  );
  parts.metal.push(
    ...[1.9, 6.8].map((y) => fixed(x - 1, x - 0.84, y, y + 0.4, plateZ - 0.1, plateZ + 0.07, 0x6b6f6d)),
    fixed(x + 0.78, x + 0.98, 4.62, 4.95, plateZ, plateZ + 0.12, 0xa08a45),
  );
  plate(parts, danger, x, 5.8, plateZ + 0.01, [1.24, 0.46], 0.22, [PAPER, RED], detail);
}

/** 吊在小手臂上的監視器：半圓的黑罩子。 */
function camera(parts: SideParts, x: number, y: number, detail: VehicleDetail): void {
  const [z, sides] = [1.1, sidesOf(detail, 6, 12)];
  parts.trim.push(
    fixed(x - 0.2, x + 0.2, y - 0.25, y + 0.25, 0.1, 0.2, PAPER),
    pipe(bent([[x, y, 0.18], [x, y + 0.08, z], [x, y - 0.3, z]], 0.25, sidesOf(detail, 1, 3)), 0.07, PAPER, sidesOf(detail, 4, 6)),
    tube(0.24, 0.3, 0.3, x, y - 0.6, z, PAPER, sides),
    disc(0.24, x, y - 0.3, z, PAPER, sides),
  );
  parts.enamel.push(turned([[0.01, y - 0.88], [0.17, y - 0.82], [0.26, y - 0.6]], x, z, 0x1b1d1f, sides));
}

/** 一條一條的電線管：順著牆頂那一段走，每十呎一個管夾，轉彎的地方是接線盒。 */
function conduits(parts: SideParts, detail: VehicleDetail): void {
  const sides = sidesOf(detail, 4, 7);
  const z = FACE + 0.12;
  const run = (points: readonly Point[], radius: number): void => {
    parts.trim.push(pipe(points, radius, CONDUIT, sides, 'open'));
  };
  run([[-34.9, RUN, z], [31, RUN, z]], 0.07);
  run([[-12.4, RUN - 0.2, z], [30.2, RUN - 0.2, z]], 0.055);
  for (let x = -33; x < 30; x += detail === 'low' ? 24 : 8) {
    parts.trim.push(fixed(x - 0.05, x + 0.05, RUN - 0.32, RUN + 0.1, FACE, z + 0.1, shade(CONDUIT, 0.8)));
  }
  // 往下分到風扇的開關、捲門的警示燈、門鈴、警鈴。
  for (const [x, y] of [[-34.9, 8.1], [-12.4, 8.2], [6.9, 5.4], [22.3, 9.9]] as const) {
    run([[x, y, z - 0.03], [x, RUN, z - 0.03]], 0.05);
    parts.trim.push(fixed(x - 0.17, x + 0.17, RUN - 0.36, RUN + 0.14, FACE, FACE + 0.3, shade(CONDUIT, 0.92)));
  }
  parts.trim.push(
    fixed(-35.3, -34.5, 7, 8.1, FACE, FACE + 0.4, CABINET),
    fixed(-34.5, -34.4, 7.5, 7.95, FACE + 0.1, FACE + 0.3, RED),
    fixed(-12.62, -12.18, 7.8, 8.2, FACE, FACE + 0.4, CABINET),
  );
  parts.enamel.push(turned([[0.16, 7.5], [0.15, 7.76], [0.12, 7.8]], -12.4, FACE + 0.2, 0xc8661a, sides + 3));
}

/** 消防：雙口的送水口、旁邊一個接水帶的出水口，各自有蓋子與鍊子；上面的牌子與一個紅色的警鈴。 */
function fireConnection(parts: SideParts, x: number, words: Words, detail: VehicleDetail): void {
  const sides = sidesOf(detail, 6, 20);
  parts.metal.push(knob(x, 2.9, FACE, FACE + 0.07, 0.62, RED, sides), knob(x, 2.9, FACE + 0.07, FACE + 0.36, 0.34, BRASS, sides));
  for (const side of [-1, 1]) {
    const [tip, cap] = [[x + side * 0.5, 2.78, FACE + 0.84], [x + side * 0.57, 2.76, FACE + 0.95]] as const;
    parts.metal.push(rod([x + side * 0.12, 2.9, FACE + 0.2], tip, 0.19, 0.19, BRASS, sides), rod(tip, cap, 0.25, 0.25, RED, sides));
  }
  const valve = x + 2.3;
  parts.metal.push(
    knob(valve, 3.6, FACE, FACE + 0.06, 0.4, RED, sides),
    rod([valve, 3.6, FACE], [valve, 3.6, FACE + 0.6], 0.16, 0.16, BRASS, sides),
    rod([valve, 3.6, FACE + 0.45], [valve, 3.05, FACE + 0.78], 0.17, 0.19, BRASS, sides),
    rod([valve, 3.05, FACE + 0.78], [valve, 2.96, FACE + 0.84], 0.23, 0.23, RED, sides),
    rod([valve, 3.6, FACE + 0.45], [valve, 4.02, FACE + 0.45], 0.05, 0.05, 0x6f6a58, 5),
    tube(0.27, 0.27, 0.07, valve, 4, FACE + 0.45, RED, sides),
    disc(0.27, valve, 4.07, FACE + 0.45, shade(RED, 1.1), sides),
  );
  plate(parts, words.connection, x + 0.9, 5.1, FACE, [3.3, 0.5], 0.21, [RED, PAPER], detail);
  const bell = 22.3;
  parts.metal.push(
    knob(bell, 9.4, FACE, FACE + 0.2, 0.2, 0x6b6e6c, 6),
    turned([[0.44, 0], [0.42, 0.14], [0.25, 0.24], [0.01, 0.27]], 0, 0, RED, sides).rotateX(Math.PI / 2).translate(bell, 9.4, FACE + 0.18),
  );
}

/** 靠牆的配電箱：水泥墊、兩扇門、把手、通風縫、往上往下的電線管。 */
function switchboard(parts: SideParts, x: number, words: Words, detail: VehicleDetail): void {
  const [half, front, low, top] = [2.1, 1.75, 0.35, 7];
  parts.stone.push(standing(x - half - 0.35, x + half + 0.35, 0, low, FACE, front + 0.35, 0xb3aa98));
  parts.trim.push(
    standing(x - half, x + half, low, top, FACE, front, CABINET),
    fixed(x - half - 0.12, x + half + 0.12, top, top + 0.14, FACE, front + 0.16, shade(CABINET, 1.08)),
  );
  for (const side of [-1, 1]) {
    const middle = x + (side * half) / 2;
    parts.trim.push(fixed(middle - half / 2 + 0.08, middle + half / 2 - 0.08, low + 0.2, top - 0.2, front, front + 0.06, shade(CABINET, 1.05)));
    parts.metal.push(fixed(x + side * 0.28 - 0.05, x + side * 0.28 + 0.05, 3.4, 4.1, front + 0.06, front + 0.2, 0x4a4d4b));
    for (let slat = 0; slat < sidesOf(detail, 0, 5); slat += 1) {
      parts.trim.push(panel(middle - 0.55, middle + 0.55, 0.85 + slat * 0.17, 0.92 + slat * 0.17, front + 0.1, 0x484c49));
    }
  }
  plate(parts, words.voltage, x + 1.05, 5, front + 0.07, [1.5, 0.42], 0.17, [0xd9a21f, 0x1d1c1a], detail);
  for (const dx of [-1.3, -0.75, 0.9]) {
    parts.trim.push(
      pipe([[x + dx, top + 0.1, 0.75], [x + dx, RUN + 0.2, 0.75]], 0.17, CONDUIT, sidesOf(detail, 5, 9), 'open'),
      fixed(x + dx - 0.32, x + dx + 0.32, 10.2, 10.32, FACE, 0.98, shade(CONDUIT, 0.8)),
    );
  }
  // 三根管子在牆頂收進一個箱子，從那裡穿牆進去。
  parts.trim.push(fixed(x - 1.7, x + 1.3, RUN - 0.75, RUN + 0.24, FACE, 1.15, shade(CABINET, 0.95)));
}

/** 瓦斯表：地下上來的管子、球閥、圓盤形的調壓器、表、地震自動關斷閥，再順著牆上去；前面四根黃管子擋車。 */
function gasMeter(parts: SideParts, x: number, detail: VehicleDetail): void {
  const [z, sides] = [1.5, sidesOf(detail, 5, 10)];
  const pipeColor = 0xb1ab92;
  const run = (points: readonly Point[], radius = 0.13): BufferGeometry => pipe(bent(points, 0.3, sidesOf(detail, 1, 3)), radius, pipeColor, sides, 'open');
  parts.trim.push(
    run([[x, 0, z], [x, 2.55, z], [x + 4.2, 2.55, z], [x + 4.2, 1.4, z], [x + 5.1, 1.4, z], [x + 5.1, 1.4, 0.42], [x + 5.1, RUN - 0.5, 0.42], [x + 5.1, RUN - 0.5, FACE]]),
    ...[[x, 0.5], [x + 1.75, 2.55], [x + 3.7, 2.55]].map(([px = 0, py = 0]) => fixed(px - 0.2, px + 0.2, py - 0.17, py + 0.17, z - 0.17, z + 0.17, shade(pipeColor, 0.85))),
    // 調壓器與它的排氣管。
    turned([[0.01, 2.62], [0.5, 2.72], [0.55, 2.8], [0.5, 2.88], [0.2, 3.02], [0.19, 3.3], [0.01, 3.34]], x + 1, z, 0x7f8684, sides + 3),
    run([[x + 1.5, 2.8, z], [x + 1.78, 2.8, z], [x + 1.78, 3.7, z]], 0.05),
    // 表：橫躺的圓筒、上面的度盤。
    rod([x + 2.15, 2.55, z], [x + 3.3, 2.55, z], 0.42, 0.42, 0x9aa1a0, sides + 3),
    fixed(x + 2.5, x + 2.95, 2.9, 3.3, z - 0.2, z + 0.2, 0x3c4342),
    panel(x + 2.55, x + 2.9, 3, 3.22, z + 0.24, PAPER),
    // 地震關斷閥。
    fixed(x + 4.8, x + 5.4, 3.4, 4, 0.16, 0.7, 0xb7462c),
    ...[6.4, 9.6].map((y) => fixed(x + 4.86, x + 5.34, y, y + 0.1, FACE, 0.58, shade(pipeColor, 0.7))),
  );
  parts.metal.push(
    bar([x, 1.3, z + 0.12], [x + 0.55, 1.3, z + 0.2], 0.09, 0xb7462c),
    ...[x + 1.4, x + 3.75].map((px) => tube(0.07, 0.07, 2.42, px, 0, z, 0x6c706e, 5)),
  );
  for (const px of [x - 1.2, x + 1.5, x + 4.1, x + 6.7]) {
    bollard(parts, px, 4.1, 3.4, detail);
  }
}

/** 員工抽菸的地方：長椅、裝菸蒂的沙桶、有人留下來的紙杯與牛奶箱。 */
function smokeBreak(parts: SideParts, x: number, detail: VehicleDetail): void {
  const sides = sidesOf(detail, 8, 16);
  bench(parts, x);
  const urn = x + 4.2;
  const outline: readonly (readonly [number, number])[] =
    detail === 'low'
      ? [[0.4, 0], [0.4, 1.86]]
      : [[0.42, 0], [0.42, 0.1], [0.36, 0.16], [0.36, 1.7], [0.44, 1.74], [0.44, 1.86], [0.36, 1.86], [0.34, 1.78]];
  parts.matte.push(
    turned(outline, urn, 1.3, 0x6b6a64, sides),
    disc(0.35, urn, 1.8, 1.3, 0xb9ab8c, sides),
  );
  if (detail === 'high') {
    parts.matte.push(tube(0.13, 0.095, 0.36, x + 1.7, 1.56, 1.6, 0xcfc7b4, 9), disc(0.12, x + 1.7, 1.9, 1.6, 0x3b2b1f, 9));
    for (const [dx, dz, turn] of [[0.12, 0.05, 0.3], [-0.14, 0.1, 1.4], [0.02, -0.16, 2.5]] as const) {
      parts.matte.push(bar([urn + dx, 1.8, 1.3 + dz], [urn + dx + 0.09 * Math.cos(turn), 1.92, 1.3 + dz + 0.09 * Math.sin(turn)], 0.03, 0xd8cdb4));
    }
    milkCrate(parts, x - 4.3, 1.5);
  }
}

/** 塑膠牛奶箱，倒過來當椅子。 */
function milkCrate(parts: SideParts, x: number, z: number): void {
  const [blue, half] = [0x2c4f7c, 0.54];
  parts.matte.push(standing(x - half + 0.04, x + half - 0.04, 0.02, 0.88, z - half + 0.04, z + half - 0.04, shade(blue, 0.45)));
  for (const y of [0.02, 0.3, 0.58, 0.82]) {
    parts.matte.push(standing(x - half, x + half, y, y + 0.1, z - half, z + half, blue));
  }
  for (const dx of [-half, -0.18, 0.18, half - 0.09]) {
    parts.matte.push(standing(x + dx, x + dx + 0.09, 0.02, 0.92, z - half, z + half, blue));
  }
}

/** 整面牆上的東西，由南往北。 */
export function fittings(parts: SideParts, words: Words, lampsLit: boolean, detail: VehicleDetail): void {
  const oxide = 0x87402f;
  steelDoor(parts, DOORS.exitSouth, oxide, 1, detail);
  steelDoor(parts, DOORS.exitNorth, oxide, -1, detail);
  steelDoor(parts, DOORS.riser, RED, 1, detail);
  // 門號：叫救護車、送貨的人都照這個找門。
  for (const [value, x] of [[10, -59.2], [14, 23.2]] as const) {
    parts.trim.push(fixed(x - 0.62, x + 0.62, 6, 7.1, FACE, FACE + 0.03, PAPER), flatNumber(value, x, 6.55, FACE + 0.08, 0.8, 0x2a2a28));
  }
  plate(parts, words.riser, 18.7, 5.2, -0.18, [2.5, 0.5], 0.26, [PAPER, RED], detail);
  jarLight(parts, -62, 8.9, lampsLit, detail);
  jarLight(parts, 26, 8.9, lampsLit, detail);

  wallPack(parts, -77.8, 13.9, 0.15, 18.6, lampsLit);
  for (const x of [-39.4, 12, 38, 72, 98, 142]) {
    wallPack(parts, x, 14.3, 0.15, 18.6, lampsLit);
  }
  louver(parts, -36.6, 9.3, FACE, 2.8, 2.6, 0x9c968a, detail);
  louver(parts, -33.2, 9.3, FACE, 2.8, 2.6, 0x9c968a, detail);
  cagedLadder(parts, -29.5, words.danger, detail);
  for (const x of detail === 'low' ? [-57.4, -13.6] : [-57.4, -13.6, 43]) {
    camera(parts, x, 15.4, detail);
  }
  conduits(parts, detail);
  fireConnection(parts, 12.1, words, detail);
  switchboard(parts, 30.9, words, detail);
  gasMeter(parts, 36.6, detail);
  smokeBreak(parts, -22.4, detail);
  hoseBib(parts, -39.6, FACE);

  // 牆腳的清潔口：人行道上一圈鑄鐵蓋。
  for (const [x, z] of [[-34.2, 5.6], [22.4, 5.2]] as const) {
    parts.metal.push(disc(0.42, x, 0.03, z, 0x5b5852, sidesOf(detail, 7, 16)), disc(0.33, x, 0.05, z, 0x6f6b63, sidesOf(detail, 7, 16)));
  }
  parts.metal.push(round(-55, 2.2, FACE + 0.03, 0.22, 0x8c8a80, sidesOf(detail, 6, 12)));
  if (detail === 'high') {
    // 10 號門旁邊的刷卡機，門上一張印了三行小字的黃貼紙。
    parts.matte.push(fixed(-59.9, -59.6, 3.9, 4.5, FACE, FACE + 0.1, 0x202224), panel(-59.82, -59.68, 4.32, 4.4, FACE + 0.12, 0x9c2f24));
    parts.trim.push(panel(-61.9, -61.2, 5.2, 5.8, -0.17, 0xc9a53a));
    for (const [y0, y1, half] of [[5.62, 5.72, 0.25], [5.47, 5.51, 0.28], [5.38, 5.42, 0.2]] as const) {
      parts.trim.push(panel(-61.55 - half, -61.55 + half, y0, y1, -0.15, 0x2c2a22));
    }
  }
  parts.trim.push(fixed(-76, -75.2, 4.7, 6.1, FACE, FACE + 0.4, CABINET), fixed(-75.65, -75.55, 6.1, 13, FACE, FACE + 0.12, STEEL));
}
