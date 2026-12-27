// 3-3 走道盡頭的電梯間：深色鐵框的玻璃雙門、門上的綠燈箱，玻璃後面是亮著黃燈的小門廳（電梯、公佈欄、暖氣片、信箱）。
// 牆面是 z = 0、朝 +Z；y = 0 是地面。門廳在烘好的光外面：燈光自己算，放進 inside。
import type { BufferGeometry } from 'three';
import { Vector3 } from 'three';
import { createRng } from '../core/rng';
import { LOBBY_DOOR } from './apartmentBasementKit';
import { tinge } from './backyardHouses';
import { grid, SIDES, underLamps, type Lamps } from './cityGarageKit';
import { glowing } from './interiorKit';
import { block, cylinder, only, polygons, shade } from './partShapes';
import { lettering } from './signLetters';
import { panel, type BuildingOptions, type Parts } from './storefrontKit';
import { pipe } from './tubes';

// ── 門 ───────────────────────────────────────────────────────────────────

const FRAME = 0x3c4247;
/** 門洞裡，一扇門多寬、多高；門扇前後的位置。車開得到門口：6 ft 以下不能凸出牆面 0.05 ft 以上。 */
const LEAF = { wide: 2.93, high: 6.68, back: -0.24, front: -0.09 } as const;

/** 一扇門：四邊的框、玻璃、不鏽鋼的踢板與推桿、上緣的門弓器。side 是在門縫的哪一邊。 */
function leaf(parts: Parts, side: 1 | -1, options: BuildingOptions): void {
  const { wide, high, back, front } = LEAF;
  const across = (from: number, to: number): [number, number] => (side > 0 ? [from, to] : [-to, -from]);
  const slab = (from: number, to: number, y0: number, y1: number, z0: number, z1: number, color: number): BufferGeometry =>
    only(block(...across(from, to), y0, y1, z0, z1, color), ...SIDES);
  const [near, far] = [0.27, wide - 0.28];
  parts.trim.push(
    slab(0.012, near, 0.03, high, back, front, FRAME),
    slab(far, wide, 0.03, high, back, front, FRAME),
    slab(near, far, 0.03, 0.9, back, front, FRAME),
    slab(near, far, high - 0.32, high, back, front, FRAME),
    // 門弓器：機身與兩截的連桿。
    slab(1.55, 2.5, high - 0.27, high - 0.05, front, 0.1, 0x6b6f70),
    slab(1.1, 1.75, high - 0.06, high, 0.02, 0.08, 0x6b6f70),
  );
  parts.glass.push(panel(...across(near, far), 0.9, high - 0.32, (back + front) / 2, 0xffffff));
  const sides = options.detail === 'low' ? 5 : 9;
  parts.steel.push(
    slab(0.1, wide - 0.1, 0.1, 0.82, front, front + 0.012, 0xb9bab6),
    pipe([[side * 0.2, 3.42, -0.01], [side * (wide - 0.2), 3.42, -0.01]], 0.05, 0xc9c9c4, sides),
    ...[0.32, wide - 0.32].map((x) => only(block(side * x - 0.05, side * x + 0.05, 3.37, 3.47, front, -0.02, 0xa9a9a4), 'left', 'right', 'up', 'down')),
  );
}

function doorway(parts: Parts, options: BuildingOptions): void {
  const { half, high } = LOBBY_DOOR;
  for (const side of [-1, 1] as const) {
    const [outer, inner] = [side * half, side * (LEAF.wide + 0.02)];
    // 門框的外圈比牆面凸出一點，裡面一圈退後：門扇關上時靠著它。
    parts.trim.push(
      only(block(Math.min(outer, inner), Math.max(outer, inner), 0, high, -0.5, 0.04, FRAME), 'front', 'left', 'right'),
      only(block(Math.min(outer, side * (half + 0.03)), Math.max(outer, side * (half + 0.03)), 0, high + 0.03, 0, 0.015, 0x2a2e31), 'front', 'left', 'right'),
    );
    leaf(parts, side, options);
  }
  parts.trim.push(only(block(-half, half, LEAF.high + 0.02, high, -0.5, 0.04, FRAME), 'front', 'down', 'up'));
  // 貼地的門檻。
  parts.steel.push(only(block(-LEAF.wide, LEAF.wide, 0, 0.03, -0.45, 0.02, 0x9c9a92), 'up', 'front'));
}

/**
 * 門上的燈箱：黑鐵殼、綠底白字。
 * 掛得比樑底（7.1 ft）低一點：從起點看過來，視線要從最後一道樑的底下過去，字才不會被樑擋住。
 */
function lightBox(parts: Parts, text: string, { detail }: BuildingOptions): void {
  const [half, low, high, deep] = [2.3, 6.97, 7.55, 0.36];
  parts.trim.push(only(block(-half, half, low, high, 0, deep, 0x24282a), ...SIDES));
  parts.inside.push(
    glowing(panel(0.06 - half, half - 0.06, low + 0.05, high - 0.05, deep + 0.02, 0), [0.015, 0.27, 0.08]),
    glowing(lettering(text, { x: 0, y: low + 0.08, z: deep + 0.04, height: 0.42, depth: 0, color: 0xffffff, tracking: 0.3 }, detail), [2.3, 2.6, 2.3]),
  );
}

// ── 門廳 ─────────────────────────────────────────────────────────────────

const ROOM = { half: 4.5, front: -0.5, back: -8.5, ceiling: 7.7 } as const;
const CREAM = 0xe3d8b8;
const BUFF_TILE = 0xb59c72;
const DARK_BASE = 0x3a2a20;
const STAINLESS = 0xb4b2aa;
/** 天花板上的兩盞圓燈。 */
const LAMPS_Z = [-2.7, -6.4] as const;
const LIGHT: Lamps = { at: LAMPS_Z.map((z) => [0, 7.1, z] as const), power: 37, fill: 0.5, tint: [1, 0.82, 0.54] };

/** 一塊朝著門口、上下左右也看得到的東西。 */
const lump = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: number): BufferGeometry => only(block(x0, x1, y0, y1, z0, z1, color), ...SIDES);

/** 後牆與兩側的牆：下半是米黃的釉面磚，一條收邊，上半是奶油色的漆；磨石子地嵌著銅條。 */
function shell(low: boolean): BufferGeometry[] {
  const { half, front, back, ceiling } = ROOM;
  const deep = front - back;
  const [across, along] = low ? [4, 3] : [10, 9];
  const around = (y0: number, y1: number, rows: number, color: number, out = 0): BufferGeometry[] => [
    grid([-half, y0, back + out], [2 * half, 0, 0], [0, y1 - y0, 0], across, rows, color),
    grid([out - half, y0, back], [0, y1 - y0, 0], [0, 0, deep], rows, along, color),
    grid([half - out, y0, back], [0, 0, deep], [0, y1 - y0, 0], along, rows, color),
  ];
  const strip = (x0: number, x1: number, z0: number, z1: number): BufferGeometry => only(block(x0, x1, 0, 0.035, z0, z1, 0xc09a4a), 'up');
  return [
    ...around(3.9, ceiling, low ? 2 : 5, CREAM),
    ...around(0.4, 3.9, low ? 2 : 4, BUFF_TILE),
    ...around(0, 0.4, 1, DARK_BASE, 0.03),
    ...around(3.84, 3.98, 1, 0x6b4a30, 0.04),
    grid([-half, 0.02, back], [0, 0, deep], [2 * half, 0, 0], along, across, 0xa79a86),
    grid([-half, ceiling, back], [2 * half, 0, 0], [0, 0, deep], across, along, 0xe6dfca),
    ...[-3, 0, 3].map((x) => strip(x - 0.02, x + 0.02, back, front)),
    ...[-6.5, -4.5].map((z) => strip(-half, half, z - 0.02, z + 0.02)),
  ];
}

/** 磨石子裡的石粒：幾種顏色的小碎片。 */
function chips(): BufferGeometry {
  const rng = createRng(0x7e44);
  const colors = [0x6d6152, 0xd9d2c0, 0x4f6257, 0x8a5a42];
  const pieces = Array.from({ length: 110 }, (_, index) => {
    const [x, z, size, turn] = [(rng() - 0.5) * 8.8, -0.7 - 7.6 * rng(), 0.05 + 0.09 * rng(), rng() * Math.PI];
    const corner = (angle: number): Vector3 => new Vector3(x + Math.cos(turn + angle) * size, 0.03, z - Math.sin(turn + angle) * size * 0.7);
    return { face: [corner(0), corner(2.2), corner(4)], color: colors[index % colors.length] ?? 0 };
  });
  return polygons(pieces.map(({ face }) => face), pieces.map(({ color }) => color));
}

/** 電梯：拉絲不鏽鋼的兩扇門、門框、樓層燈（停在 P）、旁邊的按鈕。x 是門的中心。 */
function elevator(x: number, { detail }: BuildingOptions): { readonly metal: BufferGeometry[]; readonly glow: BufferGeometry[] } {
  const low = detail === 'low';
  const [half, high, z] = [1.6, 6.5, ROOM.back];
  const doors = [-half, 0.02].map((from) =>
    // 拉絲的鋼板：一道一道直的明暗。
    tinge(grid([x + from, 0.05, z + 0.05], [half - 0.02, 0, 0], [0, high - 0.05, 0], low ? 3 : 8, low ? 2 : 5, STAINLESS), (px, py) => (0.55 + 0.4 * Math.sin(px * 2.3 + 0.7) ** 2) * (0.72 + 0.045 * py)),
  );
  return {
    metal: [
      ...doors,
      ...[-1, 1].map((side) => lump(Math.min(x + side * half, x + side * (half + 0.3)), Math.max(x + side * half, x + side * (half + 0.3)), 0, high + 0.3, z, z + 0.2, shade(STAINLESS, 0.82))),
      lump(x - half, x + half, high, high + 0.3, z, z + 0.2, shade(STAINLESS, 0.82)),
      lump(x + 2.2, x + 2.55, 3.3, 4.1, z, z + 0.05, STAINLESS),
      // 門縫與樓層燈的黑底。
      panel(x - 0.02, x + 0.02, 0.05, high, z + 0.04, 0x120f0c),
      lump(x - 0.5, x + 0.5, high + 0.42, high + 0.82, z, z + 0.06, 0x14110f),
    ],
    glow: [
      glowing(lettering('P', { x, y: high + 0.49, z: z + 0.08, height: 0.26, depth: 0, color: 0xffffff }, detail), [2.8, 0.75, 0.16]),
      glowing(cylinder(0.07, 0.07, 0.04, 0, 0, 0, 0, low ? 6 : 10).rotateX(Math.PI / 2).translate(x + 2.375, 3.75, z + 0.07), [2.6, 1.5, 0.5]),
    ],
  };
}

/** 公佈欄：木框、軟木板、釘著的幾張紙。 */
function noticeBoard(x0: number, x1: number, y0: number, y1: number, low: boolean): BufferGeometry[] {
  const z = ROOM.back;
  const rng = createRng(0x50a);
  const papers = [0xf2ecda, 0xf0d98a, 0xf2ecda, 0xd9a7a0, 0xbcd0d6, 0xf2ecda].map((color, index) => {
    const [column, row] = [index % 3, Math.floor(index / 3)];
    const [wide, high] = [0.44 + 0.12 * rng(), 0.6 + 0.2 * rng()];
    const sheet = [panel(-wide / 2, wide / 2, -high, 0, 0, color)];
    // 紙上的字遠遠看只是幾道灰。
    for (let line = 0; line < (low ? 0 : 4); line += 1) {
      sheet.push(panel(0.06 - wide / 2, wide / 2 - 0.06 - 0.12 * rng(), -0.16 - line * 0.12, -0.11 - line * 0.12, 0.006, 0x77706a));
    }
    return sheet.map((piece) => piece.rotateZ(0.12 * (rng() - 0.5)).translate(x0 + 0.42 + column * 0.62, y1 - 0.2 - row * 1, z + 0.1));
  });
  const frame = 0x5d3d24;
  return [
    panel(x0, x1, y0, y1, z + 0.08, 0xb0834d),
    lump(x0 - 0.1, x1 + 0.1, y1, y1 + 0.1, z, z + 0.14, frame),
    lump(x0 - 0.1, x1 + 0.1, y0 - 0.1, y0, z, z + 0.14, frame),
    lump(x0 - 0.1, x0, y0, y1, z, z + 0.14, frame),
    lump(x1, x1 + 0.1, y0, y1, z, z + 0.14, frame),
    ...papers.flat(),
  ];
}

/** 右牆上的一排信箱：朝 +Z 做好（x 是沿著牆），再轉到牆上。 */
function mailboxes(low: boolean): BufferGeometry[] {
  const brass = 0xb0934f;
  const rng = createRng(0x3a11);
  const [from, wide, high] = [1.6, 0.52, 0.62];
  // 簡化版只畫門與門之間的縫。
  const seam = shade(brass, 0.4);
  const seams = [
    ...Array.from({ length: low ? 7 : 0 }, (_, index) => panel(from + (index + 1) * wide - 0.025, from + (index + 1) * wide + 0.025, 3, 3 + 4 * high, 0.13, seam)),
    ...Array.from({ length: low ? 3 : 0 }, (_, index) => panel(from, from + 8 * wide, 3 + (index + 1) * high - 0.025, 3 + (index + 1) * high + 0.025, 0.13, seam)),
  ];
  const doors = Array.from({ length: low ? 0 : 32 }, (_, index) => {
    const [x, y] = [from + (index % 8) * wide, 3 + Math.floor(index / 8) * high];
    return [
      panel(x + 0.02, x + wide - 0.02, y + 0.02, y + high - 0.02, 0.13, shade(brass, 0.85 + 0.25 * rng())),
      panel(x + 0.12, x + wide - 0.12, y + 0.44, y + 0.5, 0.14, 0x2a2118),
    ];
  });
  return [lump(from - 0.12, from + 8 * wide + 0.12, 2.88, 3 + 4 * high + 0.12, 0, 0.12, shade(brass, low ? 0.9 : 0.6)), ...seams, ...doors.flat()].map((piece) => piece.rotateY(-Math.PI / 2).translate(ROOM.half, 0, ROOM.front - 7.5));
}

function room(parts: Parts, options: BuildingOptions): void {
  const low = options.detail === 'low';
  const { back } = ROOM;
  const { metal, glow } = elevator(-1.15, options);
  const furnishing = [
    ...noticeBoard(2.05, 4.05, 3.95, 5.95, low),
    // 暖氣片：一節一節鑄鐵的。
    ...Array.from({ length: low ? 3 : 9 }, (_, index) => {
      const step = 1.9 / (low ? 3 : 9);
      return lump(2.1 + index * step, 2.1 + (index + 0.72) * step, 0.35, 2.5, back + 0.12, back + 0.55, 0xc9c0a4);
    }),
    // 進門的橡膠墊：一條一條的溝。
    only(block(-2.3, 2.3, 0, 0.05, -3.6, -0.7, 0x2c2723), 'up', 'front'),
    ...Array.from({ length: low ? 0 : 9 }, (_, index) => only(block(-2.2, 2.2, 0, 0.065, -3.5 + index * 0.31, -3.4 + index * 0.31, 0x4a423a), 'up')),
  ];
  parts.inside.push(
    ...[...shell(low), ...(low ? [] : [chips()]), ...furnishing, ...mailboxes(low)].map((piece) => underLamps(piece, LIGHT)),
    ...metal.map((piece) => underLamps(piece, LIGHT, 0.9)),
    ...glow,
    ...LAMPS_Z.map((z) => glowing(cylinder(0.62, 0.5, 0.3, 0, ROOM.ceiling - 0.3, z, 0, low ? 10 : 20), [2.7, 2.1, 1.25])),
  );
}

export function elevatorLobby(parts: Parts, text: string, options: BuildingOptions): void {
  room(parts, options);
  doorway(parts, options);
  lightBox(parts, text, options);
}
