// 5-6 停車塔的正面（4 公尺以下）：烤漆鋼板、門洞與斑馬框、非常口、雨遮、操作盤、料金表與限制牌；還有路邊的警示燈與燈箱。
// 單位是公尺，牆面在 z = SHAFT.front。車開得到門前：1.83 公尺以下的東西凸出牆面不能超過 1.5 公分（操作盤與警示燈例外，outline 裡有）。
import { CylinderGeometry, SphereGeometry, type BufferGeometry } from 'three';
import { createRng } from '../core/rng';
import { tinge } from './backyardHouses';
import { SIDES, grime, hazard } from './cityGarageKit';
import { glowing } from './interiorKit';
import { flat, type SignFace } from './japanSigns';
import { tinted } from './lotProps';
import type { Build } from './neonKit';
import { bar, block, cylinder, only, rod, shade, type BoxFace, type Point } from './partShapes';
import { DOOR, FACE_TOP, LINTEL, LINTEL_HALF, PAINT, ROOM, SHAFT, SIGNAL, drip, framing, slab } from './parkingTowerKit';
import {
  cameraNote,
  carsLeaving,
  controls,
  emergencyExit,
  fireBox,
  heightLimit,
  laneBox,
  limits,
  passengers,
  prices,
  roomMonitor,
  screen,
  staffOnly,
} from './parkingTowerSigns';
import { panel, tube, type Opening } from './storefrontKit';
import { pipe } from './tubes';

const F = SHAFT.front;

/** 雨遮：左右各多寬、多深、底與頂。 */
export const CANOPY = { half: 2.1, deep: 1.5, y0: 2.95, y1: 3.12 } as const;
/** 非常口的門。 */
const EXIT_DOOR = { x0: -2.54, x1: -1.76, top: 1.85 } as const;

/** 雨遮的燈照著牆：越靠近燈越亮。燈在門外，不在場地光的範圍裡，亮度直接寫在牆的顏色裡。 */
const underLamp = (piece: BufferGeometry): BufferGeometry =>
  tinge(piece, (x, y) => {
    const near = y > CANOPY.y0 + 0.05 ? 0 : Math.exp((y - CANOPY.y0) / 0.6) * Math.max(0, 1 - Math.max(0, Math.abs(x) - 1.5) / 1.4);
    return [1 + 1.6 * near, 1 + 1.6 * near, 1 + 1.56 * near];
  });

/** 平的烤漆鋼板：一片一片，中間一道暗縫，深淺差一點。 */
function plates(sheets: readonly Opening[], color: number, seed: number): BufferGeometry[] {
  const rng = createRng(seed);
  const gap = 0.004;
  return sheets.flatMap(([x0, x1, y0, y1]) => [
    panel(x0, x1, y0, y1, F - 0.006, shade(color, 0.4)),
    underLamp(panel(x0 + gap, x1 - gap, y0 + gap, y1 - gap, F, shade(color, 0.965 + 0.06 * rng()))),
  ]);
}

/** 貼在牆上的薄牌子：底板 1 公分，四角的螺絲。 */
function mounted({ parts, faces, low }: Build, size: SignFace['size'], x: number, y: number, paint: SignFace['paint'], px: number): void {
  const [halfX, halfY] = [size[0] / 2, size[1] / 2];
  parts.trim.push(only(block(x - halfX, x + halfX, y - halfY, y + halfY, F, F + 0.01, 0x8b9294), ...SIDES));
  faces.push({ size, shape: flat(size, [x, y, F + 0.0135]), paint, px });
  if (!low) {
    const screw = (dx: number, dy: number): BufferGeometry =>
      tinted(new CylinderGeometry(0.008, 0.008, 0.004, 6).rotateX(Math.PI / 2).translate(x + dx, y + dy, F + 0.0155), 0xa4abac);
    parts.metal.push(...[-1, 1].flatMap((sx) => [-1, 1].map((sy) => screw(sx * (halfX - 0.022), sy * (halfY - 0.022)))));
  }
}

/** 有遮光帽簷的箱子：上面一片、兩側各一片；螢幕與字幕在曬到太陽的時候才看得清楚。 */
function hooded(parts: Build['parts'], [x, y, halfX, halfY]: Opening, deep: number, color: number): void {
  const [hood, thick] = [shade(color, 0.8), 0.012];
  parts.trim.push(
    only(block(x - halfX, x + halfX, y - halfY, y + halfY, F, F + deep, color), ...SIDES),
    only(block(x - halfX - thick, x + halfX + thick, y + halfY, y + halfY + thick, F, F + deep + 0.11, hood), ...SIDES),
    ...[x - halfX - thick, x + halfX].map((left) => only(block(left, left + thick, y - 0.4 * halfY, y + halfY, F, F + deep + 0.09, hood), ...SIDES)),
  );
}

/** 門框的黃黑條：正面整天在陰影裡，漆要亮一點才看得出是黃的。 */
const frameStripes = (rect: Parameters<typeof hazard>[0]): BufferGeometry => tinge(hazard(rect, F + 0.012, 0.24), () => 1.45);

/** 正面的牆：鋼板、牆腳、門洞兩側。會淡掉的門楣在 lintel()。 */
function wallFace(build: Build): void {
  const { parts, low } = build;
  const { half, top } = DOOR;
  const upper = [-SHAFT.half, -2.15, -1.08, 0, 1.08, 2.15, SHAFT.half];
  const sheets: Opening[] = [
    [-SHAFT.half, EXIT_DOOR.x0, 0, top], [EXIT_DOOR.x1, -half, 0, top], [half, 2.3, 0, top], [2.3, SHAFT.half, 0, top],
    [-SHAFT.half, EXIT_DOOR.x0, top, LINTEL], [EXIT_DOOR.x0, -LINTEL_HALF, top, LINTEL], [LINTEL_HALF, 2.3, top, LINTEL], [2.3, SHAFT.half, top, LINTEL],
    ...upper.slice(1).flatMap((right, index) => [LINTEL, CANOPY.y0 + 0.1].map((y, row) => [upper[index] ?? right, right, y, row === 0 ? CANOPY.y0 + 0.1 : FACE_TOP] as const)),
  ];
  parts.trim.push(...plates(sheets, PAINT.front, 61));
  // 牆腳的收邊。
  parts.trim.push(
    ...[[-SHAFT.half, EXIT_DOOR.x0 - 0.05], [EXIT_DOOR.x1 + 0.05, -half - 0.16], [half + 0.16, SHAFT.half]].map(([x0 = 0, x1 = 0]) =>
      only(block(x0, x1, 0, 0.12, F, F + 0.012, 0x6d706c), 'front', 'up', 'left', 'right'),
    ),
  );
  parts.stains.push(
    ...[[-SHAFT.half, EXIT_DOOR.x0], [half + 0.17, SHAFT.half]].map(([x0 = 0, x1 = 0]) => grime([x0, x1], 0.01, 0.5, F + 0.0145, 0.42)),
    drip([-SHAFT.half + 0.1, SHAFT.half - 0.1], FACE_TOP, low ? 3 : 9, 0.6, F + 0.004, 71),
  );
  // 門洞兩側：淺色的側板、門走的溝、前緣黃黑的護角。
  for (const side of [-1, 1]) {
    const inward = side > 0 ? 'left' : 'right';
    const at = (z0: number, z1: number, out: number, color: number, ...faces: BoxFace[]): BufferGeometry => {
      const [near, far] = [side * (half - out), side * (half + 0.05)];
      return only(block(Math.min(near, far), Math.max(near, far), 0, top, z0, z1, color), inward, ...faces);
    };
    parts.trim.push(
      at(ROOM.front, 3.65, 0, 0xb4bbbd, 'front'),
      at(3.65, 3.735, -0.03, 0x23282a),
      at(3.735, F, 0, 0xb4bbbd, 'back'),
      hazard([-0.07, 0.07, 0.02, 1.25], 0, 0.2).rotateY(side > 0 ? -Math.PI / 2 : Math.PI / 2).translate(side * (half - 0.006), 0, 3.84),
      frameStripes(side > 0 ? [half, half + 0.16, 0, top] : [-half - 0.16, -half, 0, top]),
      only(block(side > 0 ? half + 0.16 : -half - 0.175, side > 0 ? half + 0.175 : -half - 0.16, 0, 2.01, F, F + 0.014, 0x2a3033), 'front', 'left', 'right', 'up'),
    );
  }
}

/** 門洞上面 1.85–2.35 公尺的那一條：正面的鋼板與斑馬紋、朝下的兩片（中間是門走的縫）、朝裡的那一面。 */
export function lintel(parts: Build['parts']): void {
  const [x, y0, y1, half] = [LINTEL_HALF, DOOR.top, LINTEL, DOOR.half];
  parts.trim.push(
    ...plates([[-x, 0, y0, y1], [0, x, y0, y1]], PAINT.front, 62),
    frameStripes([-half - 0.16, half + 0.16, y0, y0 + 0.16]),
    only(block(-half - 0.175, half + 0.175, y0 + 0.16, y0 + 0.175, F, F + 0.014, 0x2a3033), ...SIDES),
    only(block(-x, x, y0, y1, 3.735, F, 0xb4bbbd), 'down', 'back'),
    only(block(-x, x, y0, y1, ROOM.front, 3.65, PAINT.wall), 'down', 'back', 'front'),
  );
}

/** 非常口：往裡退 5 公分的鐵門、門框、鉸鏈、把手、黃色的告示，上面綠色的燈。 */
function emergencyDoor(build: Build): void {
  const { parts, faces } = build;
  const { x0, x1, top } = EXIT_DOOR;
  const [z, rim] = [F - 0.05, 0.035];
  const leaf = 0x98a19d;
  parts.trim.push(
    panel(x0 + rim, x1 - rim, 0.012, top - rim, z, leaf),
    // 門上壓出來的兩格。
    ...[[0.14, 0.82], [0.98, 1.7]].map(([y0 = 0, y1 = 0]) => only(block(x0 + 0.13, x1 - 0.13, y0, y1, z, z + 0.007, shade(leaf, 1.05)), ...SIDES)),
    ...framing([x0, x1, 0, top], rim, z - 0.01, F + 0.012, 0x545c59).filter((_, side) => side !== 2),
    only(block(x0 + rim, x1 - rim, 0, 0.012, z, F, 0x9aa1a3), 'up', 'front'),
  );
  parts.metal.push(
    ...[0.24, 0.92, 1.6].map((y) => only(block(x0 + rim - 0.006, x0 + rim + 0.02, y, y + 0.11, z, z + 0.016, 0x899093), 'front', 'left', 'right', 'up', 'down')),
    // 把手、鎖孔的底板與橫的把手；門弓器。
    only(block(x1 - 0.135, x1 - 0.085, 0.86, 1.02, z, z + 0.01, 0xaab0b1), ...SIDES),
    only(block(x1 - 0.225, x1 - 0.095, 0.955, 0.979, z + 0.022, z + 0.044, 0xbcc2c3), ...SIDES),
    only(block(x0 + 0.1, x0 + 0.34, top - rim - 0.075, top - rim - 0.015, z, z + 0.045, 0x8d9496), ...SIDES),
  );
  faces.push({ size: [0.44, 0.12], shape: flat([0.44, 0.12], [(x0 + x1) / 2 - 0.02, 1.4, z + 0.012]), paint: staffOnly, px: 100 });
  // 綠色的燈箱。
  const [lx, ly] = [(x0 + x1) / 2, 2.13];
  parts.trim.push(only(block(lx - 0.31, lx + 0.31, ly - 0.13, ly + 0.13, F, F + 0.07, 0xc9cdca), ...SIDES));
  faces.push({ size: [0.58, 0.22], shape: flat([0.58, 0.22], [lx, ly, F + 0.074]), paint: emergencyExit, glow: 1.15, always: true, px: 80 });
}

/** 門上面紅綠燈的箱子（燈在 parkingTowerMoving.ts，跟著門換）；操作盤上面看得到裡面的四格畫面。 */
function screens({ parts, faces }: Build): void {
  hooded(parts, [0, SIGNAL.y, 0.52, 0.175], SIGNAL.out - 0.004, 0x25292b);
  hooded(parts, [2.02, 2.08, 0.25, 0.175], 0.15, 0x3a4144);
  faces.push({ size: [0.45, 0.3], shape: flat([0.45, 0.3], [2.02, 2.08, F + 0.154]), paint: roomMonitor, glow: 0.55, always: true, px: 110 });
}

/** 牆上其他的牌子與紅色的消防箱。 */
function wallThings(build: Build): void {
  const { parts, faces } = build;
  mounted(build, [0.58, 0.86], -2.915, 1.36, limits, 105);
  mounted(build, [0.62, 1.5], 2.94, 1.36, prices, 95);
  mounted(build, [1.02, 0.36], -1.3, 2.585, passengers, 70);
  mounted(build, [1.02, 0.36], 1.3, 2.585, heightLimit, 70);
  mounted(build, [0.5, 0.12], 2.94, 2.24, cameraNote, 80);
  // 消火設備：紅色的箱門、小窗、圓把手。
  const [x0, x1] = [-1.72, -1.5];
  parts.trim.push(
    only(block(x0, x1, 0.92, 1.36, F, F + 0.012, 0xa62a20), ...SIDES),
    panel(x0 + 0.045, x1 - 0.045, 1.02, 1.17, F + 0.0135, 0x1a1d1f),
  );
  parts.metal.push(only(block(x1 - 0.06, x1 - 0.03, 1.2, 1.24, F + 0.012, F + 0.015, 0xc9cdcd), 'front'));
  faces.push({ size: [0.2, 0.07], shape: flat([0.2, 0.07], [(x0 + x1) / 2, 1.31, F + 0.0145]), paint: fireBox, px: 110 });
}

/** 牆上的電管：操作盤上去接到角波鋼板外面的電纜槽；非常口的燈也有一支。 */
function conduits({ parts, low }: Build): void {
  const [z, zinc, sides] = [F + 0.018, 0xa4abab, low ? 4 : 8];
  const square = (x: number, y: number, half: number, deep: number, color: number): BufferGeometry =>
    only(block(x - half, x + half, y - half, y + half, F, F + deep, color), ...SIDES);
  const clamps = low ? [] : ([[2.42, 2.02], [2.42, 3.1], [2.62, 3.72], [-2.15, 2.62], [-2.15, 3.6]] as const);
  parts.trim.push(
    pipe([[2.42, 1.64, z], [2.42, 3.66, z], [2.46, 3.72, z], [2.8, 3.72, z], [2.86, 3.78, z], [2.86, FACE_TOP + 0.1, z]], 0.013, zinc, sides, 'open'),
    pipe([[-2.15, 2.25, z], [-2.15, FACE_TOP, z]], 0.011, zinc, sides, 'open'),
    square(2.42, 2.5, 0.055, 0.05, 0xb4bab8),
    square(-2.15, 3.1, 0.055, 0.05, 0xb4bab8),
    ...clamps.map(([x, y]) => square(x, y, 0.03, 0.012, 0x8b9294)),
  );
}

/** 操作盤：站在牆邊的鐵箱，斜著的帽簷，面板上有螢幕與紅色的緊急停止鈕。 */
function operationPanel({ parts, faces, low }: Build): void {
  const [x0, x1, top] = [1.752, 2.498, 1.65];
  const [x, front] = [(x0 + x1) / 2, F + 0.318];
  const body = 0xc9c8bf;
  parts.trim.push(
    only(block(x0, x1, 0.09, top - 0.05, F, front, body), 'front', 'left', 'right'),
    only(block(x0 + 0.02, x1 - 0.02, 0, 0.09, F, front - 0.02, 0x343b3f), 'front', 'left', 'right'),
    only(block(x0, x1, top - 0.05, top, F, F + 0.349, PAINT.band), ...SIDES),
    // 面板四周的框；下半的門片與鎖。
    ...framing([x - 0.332, x + 0.332, 0.448, 1.592], 0.022, front, front + 0.012, 0x7f8a8f),
    ...[0.13, 0.4].map((y) => panel(x0 + 0.05, x1 - 0.05, y, y + 0.004, front + 0.004, 0x4a5256)),
    panel(x1 - 0.12, x1 - 0.09, 0.25, 0.29, front + 0.004, 0x2a2f31),
  );
  // 側面的散熱孔。
  for (let y = 1.2; y < 1.42 && !low; y += 0.035) {
    parts.trim.push(only(block(x0 - 0.002, x1 + 0.002, y, y + 0.015, F + 0.08, F + 0.25, 0x3a4246), 'left', 'right'));
  }
  const size = [0.62, 1.1] as const;
  faces.push(
    { size, shape: flat(size, [x, 1.02, front + 0.004]), paint: controls, px: 125 },
    { size: [0.48, 0.255], shape: flat([0.48, 0.255], [x, 1.281, front + 0.009]), paint: screen, glow: 1.25, always: true, px: 125 },
  );
  // 緊急停止鈕：黃色的底座、紅色的蘑菇頭；收據口。
  const [bx, by] = [x + 0.174, 0.985];
  const knob = (radius: number, z0: number, z1: number, color: number): BufferGeometry =>
    tinted(new CylinderGeometry(radius, radius, z1 - z0, low ? 8 : 18).rotateX(Math.PI / 2).translate(bx, by, (z0 + z1) / 2), color);
  parts.enamel.push(knob(0.046, front + 0.004, front + 0.012, 0xe0b01c), knob(0.03, front + 0.012, front + 0.033, 0xc2221a));
  parts.trim.push(panel(x - 0.24, x - 0.1, 0.545, 0.565, front + 0.007, 0x0c0e0f), panel(x + 0.13, x + 0.2, 0.53, 0.575, front + 0.007, 0xc9a02a));
}

/** 雨遮：鋼板的頂、天花、三面的飾板、長條的燈、攝影機與喇叭、兩支往上拉的吊桿。擋住車的時候整組淡掉，只用 trim 與 inside。 */
export function canopy({ parts, low }: Build): void {
  const { half, deep, y0, y1 } = CANOPY;
  const z1 = F + deep;
  const [fascia, soffit] = [PAINT.band, 0xb9bebb];
  const seam = (x0: number, x1: number, from: number, to: number): BufferGeometry => only(block(x0, x1, y0 - 0.003, y0, from, to, 0x5f6766), 'down');
  parts.trim.push(
    slab(-half, half, F, z1, y1, 0x8f9692),
    only(block(-half, half, y0, y1, F, z1, soffit), 'down'),
    // 飾板：正面與兩側，下緣比天花低一點。
    only(block(-half, half, 2.87, 3.2, z1 - 0.03, z1, fascia), 'front', 'back', 'up', 'down', 'left', 'right'),
    ...[-1, 1].map((side) => only(block(side > 0 ? half - 0.03 : -half, side > 0 ? half : -half + 0.03, 2.87, 3.2, F, z1 - 0.03, fascia), 'left', 'right', 'up', 'down')),
    // 天花的接縫、燈的底座。
    ...(low ? [] : [seam(-half, half, F + 0.98, F + 0.984), ...[-1.05, 0, 1.05].map((x) => seam(x - 0.002, x + 0.002, F, z1))]),
    only(block(-1.74, 1.74, y0 - 0.055, y0, F + 0.47, F + 0.65, 0xc7cbc8), 'front', 'back', 'left', 'right', 'down'),
  );
  const lamp = (z: number): BufferGeometry => only(block(-1.68, 1.68, y0 - 0.085, y0 - 0.055, z - 0.016, z + 0.016, 0xffffff), 'front', 'back', 'left', 'right', 'down');
  parts.inside.push(...[F + 0.52, F + 0.6].map((z) => glowing(lamp(z), [1.9, 1.97, 1.97])));
  // 攝影機：半球；喇叭。
  parts.trim.push(
    cylinder(0.075, 0.075, 0.035, 1.55, y0 - 0.035, F + 1.12, 0xc9cdca, low ? 8 : 16),
    tinted(new SphereGeometry(0.058, low ? 8 : 16, 5, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).translate(1.55, y0 - 0.034, F + 1.12), 0x15181a),
    only(block(-1.72, -1.56, y0 - 0.1, y0, F + 1.02, F + 1.2, 0xb4b9b7), ...SIDES, 'back'),
  );
  for (const x of [-1.62, 1.62]) {
    const [from, to]: [Point, Point] = [[x, 3.17, z1 - 0.1], [x, 4.32, F + 0.03]];
    parts.trim.push(
      low ? bar(from, to, 0.03, 0x9da3a2) : rod(from, to, 0.014, 0.014, 0x9da3a2, 6),
      only(block(x - 0.05, x + 0.05, 4.24, 4.4, F, F + 0.035, 0x8a908f), ...SIDES),
      only(block(x - 0.03, x + 0.03, 3.12, 3.22, z1 - 0.15, z1 - 0.05, 0x8a908f), ...SIDES),
    );
  }
}

/** 塔與兩邊鄰居之間 70 公分的縫：一扇直條的小鐵門（不到 4 ft，車開得到的地方再高就算擋路）。 */
function sideGates({ parts, low }: Build): void {
  const [z, top, paint] = [F - 0.22, 1.2, 0x66706c];
  for (const side of [-1, 1]) {
    const [x0, x1] = side > 0 ? [SHAFT.half + 0.02, 3.985] : [-3.985, -SHAFT.half - 0.02];
    const bars = low ? 4 : 8;
    parts.metal.push(
      ...[x0, x1 - 0.045].map((x) => only(block(x, x + 0.045, 0, top, z - 0.02, z + 0.025, paint), 'front', 'left', 'right', 'up', 'back')),
      ...[0.06, top - 0.05].map((y) => only(block(x0 + 0.045, x1 - 0.045, y, y + 0.05, z - 0.012, z + 0.018, paint), 'front', 'up', 'down', 'back')),
      ...Array.from({ length: bars }, (_, bar) => {
        const x = x0 + 0.045 + ((x1 - x0 - 0.09) * (bar + 0.5)) / bars;
        return only(block(x - 0.012, x + 0.012, 0.11, top - 0.05, z - 0.01, z + 0.012, shade(paint, 1.08)), 'front', 'left', 'right', 'back');
      }),
      only(block(side > 0 ? x0 + 0.05 : x1 - 0.13, side > 0 ? x0 + 0.13 : x1 - 0.05, 0.86, 0.98, z - 0.015, z + 0.035, 0x9aa1a0), ...SIDES),
    );
  }
}

export function towerFront(build: Build): void {
  wallFace(build);
  sideGates(build);
  emergencyDoor(build);
  screens(build);
  wallThings(build);
  operationPanel(build);
  conduits(build);
}

// ── 路邊 ─────────────────────────────────────────────────────────────────

/** 警示燈：黃黑的護管、細的燈桿、橘色的燈、出庫注意。 */
export function beacon({ parts, faces, low }: Build): void {
  const [x, z, sides] = [-3.65, 7.82, low ? 14 : 22];
  const rings = 6;
  const tall = 1.24 / rings;
  parts.trim.push(
    ...Array.from({ length: rings }, (_, ring) => tube(0.148, 0.148, tall, x, ring * tall, z, ring % 2 === 0 ? PAINT.yellow : PAINT.black, sides)),
    cylinder(0.05, 0.148, 0.07, x, 1.24, z, PAINT.yellow, sides),
    tube(0.032, 0.032, 0.9, x, 1.3, z, PAINT.yellow, low ? 6 : 10),
    cylinder(0.085, 0.085, 0.035, x, 2.19, z, 0x1c1f21, sides),
    cylinder(0.05, 0.062, 0.02, x, 2.375, z, 0x1c1f21, sides),
  );
  parts.enamel.push(tube(0.062, 0.074, 0.15, x, 2.225, z, 0xe0741a, sides));
  const size = [0.6, 0.31] as const;
  parts.trim.push(only(block(-0.31, 0.31, 1.86, 2.18, 0.034, 0.042, 0x9aa1a2), ...SIDES, 'back').rotateY(-Math.PI / 4).translate(x, 0, z));
  faces.push({ size, shape: flat(size, [0, 2.02, 0.0455]).rotateY(-Math.PI / 4).translate(x, 0, z), paint: carsLeaving, px: 80 });
}

/** 路邊的燈箱：掛在南邊鄰居的牆角，兩面都看得到。鄰居只有 6.6 公尺高，兩支鐵架都在那下面。 */
export function laneSign({ parts, faces }: Build): void {
  const [x, y, z] = [-4.65, 6.15, 8.84];
  const [thick, tall, wide] = [0.12, 1.55, 0.575];
  parts.trim.push(
    block(x - thick, x + thick, y - tall, y + tall, z - wide, z + wide, 0xb9c0c2),
    ...[4.95, 6.3].flatMap((level) => [
      only(block(x - 0.035, x + 0.035, level - 0.035, level + 0.035, 8.12, z - wide, 0x4c5458), 'left', 'right', 'up', 'down'),
      only(block(x - 0.09, x + 0.09, level - 0.11, level + 0.11, 8.12, 8.135, 0x4c5458), 'front', 'left', 'right', 'up', 'down'),
    ]),
  );
  for (const [facing, arrow] of [[270, '←'], [90, '→']] as const) {
    const size = [1.09, 3.04] as const;
    faces.push({ size, shape: flat(size, [x + (facing === 90 ? 1 : -1) * (thick + 0.012), y, z], facing), paint: arrow === '←' ? BOX_SOUTH : BOX_NORTH, px: 44 });
  }
}
const [BOX_SOUTH, BOX_NORTH] = [laneBox('←'), laneBox('→')];
