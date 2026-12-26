// 自己家的車庫（alleyHomes.ts）：木架的牆（裡面看得到立柱與牆板）、灰泥與雨淋板的外牆、山牆屋頂、升起來的分節門，與一屋子的東西。
// 用關卡的座標（英尺）：門朝西（x = 17），裡面 x 17.5–39.5、z −27.5–−6.5，屋脊沿著 x。
// 7 ft 以上、車開得到的上方（門楣、升起來的門、天花板、屋頂、燈）都在 roof 那一組：擋住車的時候一起看穿。
import { CylinderGeometry, TorusGeometry, Vector3, type BufferGeometry } from 'three';
import { createRng, type Rng } from '../core/rng';
import type { LightPanel } from '../render/lightBake';
import type { VehicleDetail } from '../render/quality';
import { EAST, WEST, arc, blot, damp, indoors, place, raked, smear, streaks, type AlleyParts } from './alleyKit';
import { grain, shingles, timber, type Slope } from './backyardHouses';
import { bicycle, carton, cordCoil, extinguisher, gardenTools, ladder, pegboard, shelving, shopVac, surfboard, toolChest, tote, waterHeater } from './garageThings';
import { glowing } from './interiorKit';
import { tinted } from './lotProps';
import { bar, block, only, rod, type BoxFace, type Point } from './partShapes';
import { panel, tube, type BuildingBlock, type BuildingOptions } from './storefrontKit';
import { pipe } from './tubes';
import { polygons, shade } from './victorianHouse';

type Span = readonly [number, number];

const ROOM = { x0: 17.5, x1: 39.5, back: -27.5, front: -6.5 } as const;
const DOOR = { back: -25, front: -9, top: 7 } as const;
/** 牆從碰撞的邊往外：立柱的面、牆板的面、外牆的面。管線、櫃子與掛著的東西就嵌在這半英尺裡。 */
const [STUD, BOARD, OUTER] = [0.15, 0.4, 0.6];
const FACADE_X = 17.1;
/** 天花板的格柵：底與頂。 */
const JOIST = [9, 9.46] as const;
const RIDGE = { y: 13.64, z: -17, pitch: 0.375, reach: 12.1 } as const;
const ROOF_X: Span = [15.9, 41];
const EAVE_Y = RIDGE.y - RIDGE.reach * RIDGE.pitch;
/** 熱水器的中心：後牆的本地 x。 */
const HEATER = { at: 17.82 } as const;

const STUCCO = 0xcfc3a8;
const TRIM = 0xe4ddcc;
const SIDING = 0xa9b29c;
const FIR = 0xa87f50;
const SHEATHING = 0x84623f;
const GALVANIZED = 0x9aa0a2;
const BLACK = 0x1a1b1c;

/** 門兩邊的短牆、三面牆、門楣與屋頂：擋光與擋鏡頭的盒子。裡面那一側在立柱的面上。 */
export const HOME_JAMBS: readonly BuildingBlock[] = [
  { x0: 17, x1: 17.5, back: -9, front: -6, top: 9 },
  { x0: 17, x1: 17.5, back: -28, front: -25, top: 9 },
];
export const HOME_WALLS: readonly BuildingBlock[] = [
  { x0: 17.5, x1: 40, back: ROOM.front + STUD, front: -6, top: 9 },
  { x0: 17.5, x1: 40, back: -28, front: ROOM.back - STUD, top: 9 },
  { x0: ROOM.x1 + STUD, x1: 40, back: -27.5, front: -6.5, top: 9 },
];
export const HOME_ROOF: readonly BuildingBlock[] = [
  { x0: 17, x1: 17.5, back: DOOR.back, front: DOOR.front, base: DOOR.top, top: 9 },
  { x0: 16, x1: 41, back: -29, front: -5, base: JOIST[1], top: 9.8 },
  { x0: 16, x1: 41, back: -23, front: -11, base: 9.8, top: 12.4 },
];
/** 光另外算的範圍（牆很薄）：連立柱與格柵之間的空格一起，它們的側面才亮得起來。 */
export const HOME_GARAGE_ROOM: BuildingBlock = { x0: 17, x1: 40, back: -28, front: -6, top: 10 };

/** 兩組 4 ft 的日光燈：在升起來的門後面、兩台車中間的正上方，橫著擺。 */
const TUBE_LAMPS: readonly Point[] = [[26.4, 8.7, -17], [33.6, 8.7, -17]];
/** 門兩邊的壁燈。 */
const LANTERNS: readonly Point[] = [[16.4, 6.6, -7.5], [16.4, 6.6, -26.5]];
export const HOME_GARAGE_LIGHTS: readonly LightPanel[] = [
  ...TUBE_LAMPS.map((at): LightPanel => ({ at, facing: 'down', size: [1, 4], color: 0xffedd2, strength: 1.6, focus: 0.5 })),
  ...LANTERNS.map((at): LightPanel => ({ at, facing: 'all', size: [0.5, 0.5], color: 0xffc27a, strength: 0.16 })),
];

/** 屋裡的木料：木紋順著長的方向（tilt 0 是水平的）。 */
const lumber = (piece: BufferGeometry, tilt: number, rng: Rng, ...faces: readonly BoxFace[]): BufferGeometry =>
  indoors(grain(only(piece, ...faces), tilt, rng));

// ── 牆 ───────────────────────────────────────────────────────────────────

/**
 * 沒有封板的木架牆，朝 +Z（碰撞的邊是 z = 0、長 0–length）：水泥牆腳、底板、立柱、中間錯開的橫撐、頂板，後面是一排一排的牆板。
 * @param gap 門洞：那一段沒有立柱
 */
function studWall(parts: AlleyParts, length: number, gap: Span, detail: VehicleDetail, rng: Rng): void {
  const low = detail === 'low';
  const [foot, top] = [0.5, 9];
  const pitch = low ? 2 : 4 / 3;
  const wood = parts.wood;
  const inGap = (x: number): boolean => x > gap[0] - 0.1 && x < gap[1] + 0.1;
  wood.push(indoors(timber([0, length], [0, JOIST[1]], [-BOARD - 0.1, -BOARD - 0.03], 0x22170d, rng, 'front')));
  // 牆板：接縫落在立柱上，每一塊的顏色都不同。
  const rows = low ? 7 : 14;
  const tall = (JOIST[1] - foot) / rows;
  for (let row = 0; row < rows; row += 1) {
    const y = foot + row * tall;
    for (let x = 0; x < length - 0.01; ) {
      const next = low ? length : Math.min(length, x + pitch * (3 + Math.floor(5 * rng())));
      wood.push(indoors(timber([x + 0.01, next - 0.01], [y + 0.012, y + tall - 0.012], [-BOARD - 0.02, -BOARD], SHEATHING, rng, 'front')));
      x = next;
    }
  }
  const studs = Array.from({ length: Math.floor(length / pitch) + 1 }, (_, index) => Math.min(index * pitch + 0.07, length - 0.07));
  for (const [index, x] of studs.entries()) {
    if (inGap(x)) {
      continue;
    }
    wood.push(indoors(timber([x - 0.0625, x + 0.0625], [foot + 0.12, top - 0.25], [-BOARD, -STUD], FIR, rng, 'front', 'left', 'right')));
    const next = studs[index + 1];
    if (!low && next !== undefined && !inGap(next)) {
      const y = 4.62 + (index % 2) * 0.16;
      wood.push(indoors(timber([x + 0.06, next - 0.06], [y, y + 0.125], [-BOARD, -STUD - 0.01], FIR, rng, 'front', 'up', 'down')));
    }
  }
  if (low) {
    wood.push(indoors(timber([0, length], [4.62, 4.75], [-BOARD, -STUD - 0.01], FIR, rng, 'front', 'up', 'down')));
  }
  for (const [y0, y1] of [[foot, foot + 0.125], [top - 0.25, top - 0.13], [top - 0.12, top]] as const) {
    wood.push(indoors(timber([0, length], [y0, y1], [-BOARD, -STUD + 0.005], FIR, rng, 'front', 'up', 'down')));
  }
  parts.slab.push(only(block(0, length, 0, foot, -BOARD, 0.02, 0x9d988c), 'front', 'up'));
}

/** 外牆：灰泥，屋簷下與牆腳的水痕。朝 +Z。 */
function stuccoWall(parts: AlleyParts, x0: number, x1: number, detail: VehicleDetail, wet = true): void {
  parts.stucco.push(panel(x0, x1, -0.15, EAVE_Y + 0.3, 0, STUCCO));
  parts.slab.push(only(block(x0, x1, -0.15, 0.42, 0, 0.03, 0x8f8a7e), 'front', 'up'));
  if (wet) {
    parts.stains.push(streaks(detail)((x0 + x1) / 2, x1 - x0 - 0.2, EAVE_Y, Math.ceil((x1 - x0) * 1.2), 3.4, 0, Math.round(x0 * 7 + x1 * 13)));
  }
}

/** 車庫後面往院子的門：上半是玻璃（外面是黑的院子）。牆架上的開口 x0–x1。 */
function yardDoor(parts: AlleyParts, [x0, x1]: Span): void {
  const paint = 0x7b8f92;
  const [head, z] = [6.8, -0.12];
  parts.trim.push(
    only(block(x0 + 0.1, x1 - 0.1, 0.05, head, z - 0.1, z, paint), 'front'),
    ...[x0 - 0.12, x1 - 0.13].map((x) => only(block(x, x + 0.25, 0.04, head + 0.25, z - 0.2, 0.02, TRIM), 'front', 'left', 'right')),
    only(block(x0, x1, head, head + 0.25, z - 0.2, 0.02, TRIM), 'front', 'up', 'down'),
  );
  const [left, right, low, high] = [x0 + 0.5, x1 - 0.5, 3.7, 6.2];
  parts.enamel.push(panel(left, right, low, high, z + 0.004, 0x070a0e));
  for (const at of [0, 1 / 3, 2 / 3, 1]) {
    const [x, y] = [left + (right - left) * at, low + (high - low) * at];
    parts.trim.push(
      only(block(x - 0.04, x + 0.04, low, high, z, z + 0.05, shade(paint, 1.12)), 'front', 'left', 'right'),
      only(block(left, right, y - 0.04, y + 0.04, z, z + 0.05, shade(paint, 1.12)), 'front', 'up', 'down'),
    );
  }
  for (const [a, b] of [[x0 + 0.45, (x0 + x1) / 2 - 0.08], [(x0 + x1) / 2 + 0.08, x1 - 0.45]] as const) {
    parts.trim.push(panel(a, b, 0.7, 3.2, z + 0.004, shade(paint, 0.72)), panel(a + 0.08, b - 0.08, 0.78, 3.12, z + 0.008, shade(paint, 1.06)));
  }
  parts.trim.push(rod([x0 + 0.33, 3.1, z], [x0 + 0.33, 3.1, 0.02], 0.09, 0.11, 0xb59b57, 8), only(block(x0 + 0.27, x0 + 0.39, 3.45, 3.62, z, z + 0.04, 0xb59b57), 'front', 'left', 'right', 'up', 'down'));
}

/** 嵌在立柱之間的配電箱：灰色的門、把手，上下各一根電線管。 */
function breakerPanel(parts: AlleyParts, x: number, y: number): void {
  const gray = 0x7e8687;
  parts.trim.push(
    only(block(x - 0.6, x + 0.6, y, y + 2.4, -STUD, -0.02, gray), 'front', 'left', 'right', 'up', 'down'),
    only(block(x - 0.45, x + 0.45, y + 0.2, y + 2.2, -0.02, 0.02, shade(gray, 1.15)), 'front', 'left', 'right', 'up', 'down'),
    only(block(x + 0.28, x + 0.36, y + 1.05, y + 1.35, 0.02, 0.04, BLACK), 'front'),
    ...[[-0.3, y + 2.4, 9], [0, y + 2.4, 9], [0.25, 0.5, y]].map(([dx = 0, y0 = 0, y1 = 0]) => pipe([[x + dx, y0, -0.1], [x + dx, y1, -0.1]], 0.05, GALVANIZED, 5)),
  );
}

// ── 門 ───────────────────────────────────────────────────────────────────

/** 門楣與兩旁的門框、短牆、彈簧、軌道。直的軌道靠著短牆，彎的與橫的在天花板下。 */
function doorway(parts: AlleyParts, roof: AlleyParts, detail: VehicleDetail, rng: Rng): void {
  const stain = streaks(detail);
  const { back, front, top } = DOOR;
  // 外面：兩段短牆的灰泥，門框是上漆的木板（正面在 x 16.96）。
  place(parts, WEST, FACADE_X, -28, (side) => {
    side.stucco.push(...[[-0.1, 3], [19, 22.1]].map(([a = 0, b = 0]) => panel(a, b, -0.15, 7.6, 0, STUCCO)));
    for (const [a, b] of [[-0.1, 2.5], [19.5, 22.1]] as const) {
      side.slab.push(only(block(a, b, -0.15, 0.42, 0, 0.04, 0x8f8a7e), 'front', 'up'));
      side.stains.push(stain((a + b) / 2, b - a - 0.3, 7.3, 5, 3.8, 0, Math.round(a * 5 + 90)), damp(detail)((a + b) / 2, b - a - 0.62, 0.4, 1.4, 7, 0.002, Math.round(a * 9 + 31)));
    }
    for (const [a, b] of [[2.45, 3], [19, 19.55]] as const) {
      side.trim.push(only(block(a, b, 0, 7.55, -0.05, 0.14, TRIM), 'front', 'left', 'right'));
      side.trim.push(panel(a + 0.02, b - 0.02, 0, 0.5, 0.142, shade(TRIM, 0.62)));
    }
    // 門旁的密碼鎖與門鈴線；牆角的落水管。
    side.trim.push(
      only(block(20.35, 20.65, 4.3, 4.85, 0, 0.1, 0x2a2c2e), 'front', 'left', 'right', 'up', 'down'),
      panel(20.4, 20.6, 4.62, 4.78, 0.102, 0x8fa39a),
      only(block(20.47, 20.53, 4.85, 7.6, 0, 0.05, shade(STUCCO, 0.92)), 'front', 'left', 'right'),
      only(block(21.55, 21.85, 0.35, 8.9, 0, 0.14, TRIM), 'front', 'left', 'right', 'down'),
      ...[2.2, 6.4].map((y) => only(block(21.5, 21.9, y, y + 0.14, 0, 0.145, shade(TRIM, 0.8)), 'front', 'up', 'down')),
    );
  });
  // 裡面：短牆的立柱與板子，直的軌道與滾輪。
  for (const [a, b, edge] of [[back - 2.5, back, back - 0.13], [front, front + 2.5, front + 0.13]] as const) {
    parts.wood.push(lumber(block(17.12, 17.2, 0, 9, a, b, shade(SHEATHING, 0.95)), 0, rng, 'right'));
    for (const z of [a + 0.07, (a + b) / 2, b - 0.07]) {
      parts.wood.push(lumber(block(17.2, 17.36, 0, 9, z - 0.0625, z + 0.0625, FIR), Math.PI / 2, rng, 'right', 'front', 'back'));
    }
    parts.trim.push(only(block(17.36, 17.5, 0.2, 7, edge - 0.09, edge + 0.09, GALVANIZED), 'right', 'front', 'back'), only(block(17.49, 17.503, 0.25, 7, edge - 0.03, edge + 0.03, 0x33383a), 'right'));
    // 開口的側面：門框的內緣與黑色的擋雨條。
    const reveal = a < back ? back : front;
    parts.trim.push(only(block(FACADE_X - 0.1, 17.34, 0, 7.02, reveal - 0.02, reveal + 0.02, shade(TRIM, 0.85)), a < back ? 'front' : 'back'));
  }

  // 門楣：外面一塊寬的門頭板，裡面兩支並排的大梁。
  roof.trim.push(only(block(FACADE_X - 0.14, 17.34, top, top + 0.6, back - 0.55, front + 0.55, TRIM), 'left', 'down', 'front', 'back'));
  roof.wood.push(lumber(block(17.15, 17.45, top + 0.02, top + 1.15, back - 0.4, front + 0.4, FIR), 0, rng, 'right', 'down'), lumber(block(17.12, 17.2, top + 1.15, JOIST[1], back, front, SHEATHING), 0, rng, 'right'));
  // 彈簧：一根軸、中間的托架、兩支彈簧、兩端的鼓輪。
  const [shaftX, shaftY, sides] = [17.8, 8.6, detail === 'low' ? 5 : 10];
  const along = (radius: number, from: number, to: number, color: number): BufferGeometry =>
    tinted(new CylinderGeometry(radius, radius, to - from, sides).rotateX(Math.PI / 2).translate(shaftX, shaftY, (from + to) / 2), color);
  roof.trim.push(along(0.045, back - 0.5, front + 0.5, 0x8d9395), only(block(17.45, 17.55, 8.2, 9, RIDGE.z - 0.35, RIDGE.z + 0.35, GALVANIZED), 'right', 'front', 'back'));
  for (const side of [-1, 1]) {
    const [a, b] = [RIDGE.z + side * 0.2, RIDGE.z + side * 3.6];
    roof.trim.push(along(0.12, Math.min(a, b), Math.max(a, b), 0x3b3f41), along(0.2, RIDGE.z + side * 7.9 - 0.12, RIDGE.z + side * 7.9 + 0.12, GALVANIZED), along(0.16, b - 0.08, b + 0.08, 0xa03328));
    if (detail === 'high') {
      for (let turn = 0; turn < 17; turn += 1) {
        roof.trim.push(tinted(new TorusGeometry(0.122, 0.018, 3, 8).translate(shaftX, shaftY, a + (b - a) * ((turn + 0.5) / 17)), 0x6d7375));
      }
    }
  }
}

/** 升起來的分節門：四節鋼板靠著軌道躺在天花板下，朝下的是門的背面（框、鉸鏈、補強條）；開門機的軌道與馬達。 */
function raisedDoor(roof: AlleyParts, detail: VehicleDetail, lampsLit: boolean): void {
  const low = detail === 'low';
  const white = 0xd6d4ca;
  const [z0, z1] = [DOOR.back - 0.1, DOOR.front + 0.1];
  const wide = z1 - z0;
  const ends: readonly Span[] = [[17.62, 7.66], [19.3, 8.08], [21.05, 8.08], [22.8, 8.08], [24.55, 8.08]];
  const stiles = Array.from({ length: 5 }, (_, index) => z0 + (wide * index) / 4);
  for (const [index, [ax, ay]] of ends.slice(0, -1).entries()) {
    const [bx, by] = ends[index + 1] ?? [ax, ay];
    const long = Math.hypot(bx - ax, by - ay) - 0.02;
    const lay = (piece: BufferGeometry): void => {
      roof.trim.push(piece.rotateZ(Math.atan2(by - ay, bx - ax)).translate(ax, ay, 0));
    };
    lay(only(block(0, long, 0, 0.16, z0, z1, white), 'down', 'left', 'right', 'front', 'back'));
    // 兩道壓出來的淺溝。
    for (const u of low ? [] : [0.32, 0.68]) {
      lay(only(block(long * u - 0.03, long * u + 0.03, -0.004, 0.01, z0 + 0.2, z1 - 0.2, shade(white, 0.7)), 'down'));
    }
    for (const z of stiles) {
      const [a, b] = [Math.max(z0, z - 0.14), Math.min(z1, z + 0.14)];
      lay(only(block(0.02, long - 0.02, -0.035, 0, a, b, shade(white, 0.9)), 'down', 'front', 'back'));
      if (!low) {
        lay(only(block(long - 0.16, long + 0.18, -0.075, -0.03, (a + b) / 2 - 0.1, (a + b) / 2 + 0.1, GALVANIZED), 'down', 'left', 'right', 'front', 'back'));
      }
    }
    // 補強條；兩側的滾輪。
    lay(only(block(long - 0.42, long - 0.24, -0.17, 0, z0 + 0.05, z1 - 0.05, shade(GALVANIZED, 1.1)), 'down', 'left', 'right'));
    for (const z of [z0 - 0.02, z1 + 0.02]) {
      lay(tinted(new CylinderGeometry(0.075, 0.075, 0.09, 6).rotateX(Math.PI / 2).translate(long, 0.02, z), 0xcfcfc6));
    }
  }
  // 門底的黑膠條；門裡面的把手。
  roof.trim.push(only(block(17.5, 17.62, 7.6, 7.8, z0, z1, BLACK), 'left', 'down', 'right'));
  // 彎的與橫的軌道，尾端用角鋼吊在天花板上。
  for (const z of [DOOR.back - 0.13, DOOR.front + 0.13]) {
    roof.trim.push(
      pipe([...arc(18.46, 7.02, z, 1.04, 180, 90, low ? 3 : 7), [25.5, 8.06, z]], 0.085, GALVANIZED, 4),
      ...([[[25.3, 8.06, z], [25.3, 9, z]], [[25.3, 8.12, z], [26.1, 9, z]], [[21.4, 8.06, z], [21.4, 9, z]]] as const).map(([from, to]) => only(bar(from, to, 0.07, shade(GALVANIZED, 0.85)), 'left', 'right', 'up', 'down')),
    );
  }

  // 開門機：T 形的軌道、滑座與連桿、馬達與它自己的燈、紅色的手動拉繩。
  const { z } = RIDGE;
  const railY = 8.42;
  roof.trim.push(
    only(block(17.7, 27.4, railY - 0.04, railY + 0.02, z - 0.07, z + 0.07, GALVANIZED), 'down', 'front', 'back'),
    only(block(17.7, 27.4, railY - 0.12, railY - 0.04, z - 0.015, z + 0.015, shade(GALVANIZED, 0.8)), 'down', 'front', 'back'),
    block(24, 24.5, railY - 0.2, railY - 0.02, z - 0.09, z + 0.09, 0x2b2d2f),
    only(bar([24.3, railY - 0.12, z], [24.5, 8.04, z], 0.09, 0x35383a), 'left', 'right', 'up', 'down'),
    only(block(27.3, 28.9, 7.98, 8.6, z - 0.46, z + 0.46, 0x44494c), 'left', 'right', 'front', 'back', 'down'),
    only(block(27.24, 28.96, 8.42, 8.66, z - 0.5, z + 0.5, 0x2c3032), 'left', 'right', 'front', 'back', 'down', 'up'),
    ...[27.6, 28.6].flatMap((x) => [-0.4, 0.4].map((dz) => only(bar([x, 8.6, z + dz], [x, 9, z + dz * 1.4], 0.06, GALVANIZED), 'left', 'right', 'up', 'down'))),
    only(bar([24.25, railY - 0.2, z], [24.25, 7.3, z], 0.025, 0xb3271e), 'left', 'right', 'up', 'down'),
    block(24.17, 24.33, 7.12, 7.3, z - 0.05, z + 0.05, 0xb3271e),
  );
  const lens = (from: number, to: number): BufferGeometry => glowing(only(block(from, to, 7.93, 8.3, z - 0.36, z + 0.36, 0xffffff), 'down', 'left', 'right', 'front', 'back'), lampsLit ? [2.6, 2.1, 1.35] : [0.5, 0.48, 0.44]);
  roof.inside.push(lens(27.22, 27.52), lens(28.68, 28.98));
}

// ── 屋頂與天花板 ─────────────────────────────────────────────────────────

/** 天花板：一根一根的格柵、上面的木板；釘在格柵上的兩組日光燈與連著它們的電線管。 */
function ceiling(roof: AlleyParts, detail: VehicleDetail, lampsLit: boolean, rng: Rng): void {
  const low = detail === 'low';
  const [z0, z1] = [ROOM.back - BOARD, ROOM.front + BOARD];
  for (let x = 17.6; x < ROOM.x1 + 0.3; x += low ? 4 : 2) {
    roof.wood.push(lumber(block(x - 0.0625, x + 0.0625, JOIST[0], JOIST[1], z0, z1, shade(FIR, 0.84 + 0.2 * rng())), 0, rng, 'down', 'left', 'right'));
  }
  for (let x = 17.1; x < ROOM.x1; x += 4) {
    for (let z = z0; z < z1 - 0.1; z += low ? z1 - z0 : 8) {
      const to = Math.min(z1, z + (low ? z1 - z0 : 8));
      roof.wood.push(lumber(block(x, Math.min(ROOM.x1 + BOARD, x + 4) - 0.02, JOIST[1], JOIST[1] + 0.05, z, to - 0.02, shade(0xa98a5c, 0.84 + 0.24 * rng())), 0, rng, 'down'));
    }
  }
  const shell = 0xdedcd2;
  for (const [x, y, z] of TUBE_LAMPS) {
    const [a, b] = [z - 2.05, z + 2.05];
    roof.trim.push(only(block(x - 0.3, x + 0.3, y + 0.16, JOIST[0], a, b, shell), 'left', 'right', 'front', 'back'), only(block(x - 0.42, x + 0.42, y + 0.12, y + 0.17, a, b, shell), 'left', 'right', 'front', 'back'));
    for (const end of [a, b - 0.08]) {
      roof.trim.push(only(block(x - 0.3, x + 0.3, y - 0.08, y + 0.14, end, end + 0.08, shell), 'down', 'left', 'right', 'front', 'back'));
    }
    roof.inside.push(glowing(only(block(x - 0.41, x + 0.41, y + 0.11, y + 0.13, a, b, 0xffffff), 'down'), lampsLit ? [1.7, 1.55, 1.3] : [0.6, 0.6, 0.57]));
    for (const dx of [-0.17, 0.17]) {
      roof.inside.push(glowing(pipe([[x + dx, y, a + 0.08], [x + dx, y, b - 0.08]], 0.055, 0xffffff, low ? 5 : 8), lampsLit ? [7, 6.3, 5.1] : [0.74, 0.74, 0.7]));
    }
  }
  const [near, far] = TUBE_LAMPS;
  if (near !== undefined && far !== undefined) {
    roof.trim.push(pipe([[near[0], JOIST[0] - 0.05, near[2] + 1.2], [far[0], JOIST[0] - 0.05, far[2] + 1.2]], 0.045, GALVANIZED, 5), pipe([[far[0], JOIST[0] - 0.05, far[2] + 1.2], [36.8, JOIST[0] - 0.05, far[2] + 1.2], [36.8, JOIST[0] - 0.05, ROOM.front]], 0.045, GALVANIZED, 5));
  }
}

/** 山牆屋頂：瓦、屋脊、封簷板、露出來的椽尾與水槽；門上面的雨淋板與籃球架。 */
function gable(roof: AlleyParts, detail: VehicleDetail, rng: Rng): void {
  const low = detail === 'low';
  const [x0, x1] = ROOF_X;
  const { y: top, z: middle, pitch, reach } = RIDGE;
  const colors = [0x3e3a38, 0x57504a] as const;
  const course = low ? 1.4 : 0.45;
  const at = (x: number, out: number, up = 0): Vector3 => new Vector3(x, top - Math.abs(out) * pitch + up, middle + out);
  const slope = (side: number, inner: number, outer: number, up: number, from = x0, to = x1): Slope =>
    side > 0
      ? [at(from, outer, up), at(to, outer, up), at(to, inner, up), at(from, inner, up)]
      : [at(to, -outer, up), at(from, -outer, up), at(from, -inner, up), at(to, -inner, up)];
  const under = 0.16;
  for (const side of [1, -1]) {
    roof.gravel.push(...[slope(side, 0, reach, 0), slope(side, -0.02, 0.5, 0.07)].map((face) => shingles(face, colors, [course, 6.8 * course], rng)));
    // 屋頂板的底面：從巷子抬頭看得到簷下。
    const [a, b, c, d] = slope(side, 0, reach, -under);
    roof.trim.push(polygons([[d, c, b, a]], shade(TRIM, 0.78)));
    // 沿著山牆的封簷板與瓦的邊。
    const [low0, high0] = [[middle + side * reach, top - reach * pitch], [middle, top]] as const;
    for (const x of [x0 + 0.06, x1 - 0.06]) {
      roof.trim.push(raked(x, [low0[0], low0[1] - 0.03], [high0[0], high0[1] - 0.03], 0.14, 0.62, TRIM));
      roof.gravel.push(raked(x, [low0[0], low0[1] + 0.012], [high0[0], high0[1] + 0.012], 0.24, 0.06, 0x2c2927));
    }
    // 簷口：椽尾一根一根露在外面，外側掛水槽。
    const edge = middle + side * reach;
    for (let x = 17.4; x < x1 - 0.3; x += low ? 4 : 2) {
      roof.trim.push(only(raked(x, [edge - side * 0.06, EAVE_Y - under], [edge - side * 1.5, EAVE_Y + 1.44 * pitch - under], 0.13, 0.36, shade(TRIM, 0.9)), 'down', 'left', 'right', side > 0 ? 'front' : 'back'));
    }
    const [g0, g1] = [Math.min(edge, edge + side * 0.4), Math.max(edge, edge + side * 0.4)];
    roof.trim.push(only(block(x0 + 0.1, x1 - 0.1, EAVE_Y - 0.42, EAVE_Y + 0.02, g0, g1, TRIM), 'front', 'back', 'left', 'right', 'down'), only(block(x0 + 0.13, x1 - 0.13, EAVE_Y - 0.06, EAVE_Y - 0.05, g0 + 0.03, g1 - 0.03, 0x1d1a16), 'up'));
  }
  // 兩端的山牆：一條一條的雨淋板，照屋頂的斜度收窄；西邊的從門頭板上面開始。
  for (const [turn, x, from] of [[WEST, FACADE_X, 7.55], [EAST, ROOM.x1 + OUTER, EAVE_Y]] as const) {
    const exposure = low ? 0.9 : 0.45;
    const boards: Vector3[][] = [];
    const paints: number[] = [];
    for (let y = from; y < top - 0.3; y += exposure) {
      const high = Math.min(top - 0.2, y + exposure);
      const half = (level: number): number => Math.min(11.1, (top - 0.18 - level) / pitch);
      const tone = 0.93 + 0.14 * rng();
      boards.push(
        [new Vector3(-half(y), y, 0.09), new Vector3(half(y), y, 0.09), new Vector3(half(high), high, 0.01), new Vector3(-half(high), high, 0.01)],
        [new Vector3(-half(y), y, 0), new Vector3(half(y), y, 0), new Vector3(half(y), y, 0.09), new Vector3(-half(y), y, 0.09)],
      );
      paints.push(shade(SIDING, tone), shade(SIDING, 0.3));
    }
    roof.trim.push(polygons(boards, paints).rotateY(turn).translate(x, 0, middle));
  }
  // 牆角的直板與山牆尖上的通氣口、托住屋簷的三支斜撐。
  for (const z of [-27.95, -6.05]) {
    roof.trim.push(only(block(FACADE_X - 0.13, FACADE_X + 0.05, 7.5, EAVE_Y + 0.1, z - 0.25, z + 0.25, TRIM), 'left', 'front', 'back'));
  }
  for (const z of [middle - 10.6, middle, middle + 10.6]) {
    const y = top - Math.abs(z - middle) * pitch - 0.75;
    roof.trim.push(block(x0 + 0.12, FACADE_X, y - 0.24, y, z - 0.12, z + 0.12, TRIM), block(FACADE_X - 0.24, FACADE_X, y - 1.15, y - 0.2, z - 0.12, z + 0.12, TRIM), bar([FACADE_X - 0.12, y - 1.05, z], [x0 + 0.35, y - 0.2, z], 0.2, TRIM));
  }
  // 熱水器的排氣管穿出屋頂。
  const out = ROOM.back + HEATER.at;
  const flue = [ROOM.x1 - 0.58, top - (out - middle) * pitch, out] as const;
  roof.trim.push(tube(0.15, 0.15, 1.5, flue[0], flue[1] - 0.2, flue[2], GALVANIZED, 8), tube(0.05, 0.28, 0.2, flue[0], flue[1] + 1.35, flue[2], GALVANIZED, 8));
  hoop(roof, detail);
}

/** 門上面的籃球架：曬舊的板子、橘色的框與網。 */
function hoop(roof: AlleyParts, detail: VehicleDetail): void {
  const low = detail === 'low';
  const { z } = RIDGE;
  const [face, y0, y1] = [15.55, 9.72, 12.72];
  const orange = 0xb8471f;
  roof.trim.push(block(face, face + 0.1, y0, y1, z - 2.1, z + 2.1, 0xcdcabd));
  const frame = (a: number, b: number, low0: number, high0: number, color: number): void => {
    for (const [za, zb, ya, yb] of [[a, b, low0, low0 + 0.14], [a, b, high0 - 0.14, high0], [a, a + 0.14, low0, high0], [b - 0.14, b, low0, high0]] as const) {
      roof.trim.push(only(block(face - 0.012, face, ya, yb, za, zb, color), 'left'));
    }
  };
  frame(z - 2.02, z + 2.02, y0 + 0.07, y1 - 0.07, 0x34507a);
  frame(z - 0.9, z + 0.9, y0 + 0.5, y0 + 1.95, orange);
  for (const dz of [-1.1, 1.1]) {
    roof.trim.push(only(bar([face + 0.1, y0 + 0.55, z + dz], [FACADE_X, y0 + 0.2, z + dz], 0.14, 0x3a3d3f), 'left', 'right', 'up', 'down'), only(bar([face + 0.1, y0 + 2.2, z + dz], [FACADE_X, y0 + 1, z + dz], 0.12, 0x3a3d3f), 'left', 'right', 'up', 'down'));
  }
  const [rimX, rimY, radius] = [face - 1.25, 10.05, 0.75];
  roof.trim.push(tinted(new TorusGeometry(radius, 0.035, low ? 4 : 6, low ? 12 : 24).rotateX(Math.PI / 2).translate(rimX, rimY, z), orange), block(face - 0.52, face, rimY - 0.18, rimY + 0.05, z - 0.22, z + 0.22, orange));
  const strands = low ? 6 : 12;
  const ring = (index: number, level: number): Point => {
    const angle = (index / strands) * Math.PI * 2;
    const out = [radius, 0.6, 0.47, 0.42][level] ?? radius;
    return [rimX + Math.cos(angle) * out, rimY - level * 0.44, z + Math.sin(angle) * out];
  };
  for (let index = 0; index < strands; index += 1) {
    for (const level of low ? [0, 2] : [0, 1, 2]) {
      const skew = level % 2 === 0 ? 0.5 : -0.5;
      const next = Math.min(3, level + (low ? 2 : 1));
      roof.trim.push(only(bar(ring(index, level), ring(index + skew, next), 0.022, 0xd8d5ca), 'left', 'up'), ...(low ? [] : [only(bar(ring(index, level), ring(index - skew, next), 0.022, 0xc9c6bb), 'right', 'up')]));
    }
  }
}

// ── 外面與地板 ───────────────────────────────────────────────────────────

/** 工匠風的壁燈：掛在牆上的托臂、黑鐵的框、四面琥珀色的玻璃。中心在 y、離牆 out。朝 +Z 的牆。 */
export function lantern(parts: AlleyParts, x: number, y: number, out: number, glass: readonly [number, number, number], detail: VehicleDetail): void {
  const half = 0.17;
  const iron = 0x17181a;
  const at = (dx: number, up: number, dz: number): Vector3 => new Vector3(x + dx, y + up, out + dz);
  const lid = 0.27;
  parts.trim.push(
    only(block(x - 0.16, x + 0.16, y + 0.02, y + 0.62, 0, 0.05, iron), 'front', 'left', 'right', 'up', 'down'),
    pipe([[x, y + 0.42, 0.03], [x, y + 0.6, out * 0.45], [x, y + 0.6, out], [x, y + 0.42, out]], 0.035, iron, detail === 'low' ? 4 : 6),
    polygons([[at(-lid, 0.27, lid), at(lid, 0.27, lid), at(0, 0.47, 0)], [at(lid, 0.27, lid), at(lid, 0.27, -lid), at(0, 0.47, 0)], [at(lid, 0.27, -lid), at(-lid, 0.27, -lid), at(0, 0.47, 0)], [at(-lid, 0.27, -lid), at(-lid, 0.27, lid), at(0, 0.47, 0)], [at(-lid, 0.27, -lid), at(lid, 0.27, -lid), at(lid, 0.27, lid), at(-lid, 0.27, lid)]], iron),
    block(x - half - 0.03, x + half + 0.03, y - 0.36, y - 0.3, out - half - 0.03, out + half + 0.03, iron),
  );
  for (const [dx, dz] of [[-half, -half], [half, -half], [half, half], [-half, half]] as const) {
    parts.trim.push(only(block(x + dx - 0.025, x + dx + 0.025, y - 0.3, y + 0.27, out + dz - 0.025, out + dz + 0.025, iron), 'front', 'back', 'left', 'right'));
  }
  // 玻璃中間最亮，往上下淡一點。
  const [r, g, b] = glass;
  for (const [low, high, tone] of [[-0.3, -0.12, 0.55], [-0.12, 0.13, 1], [0.13, 0.27, 0.6]] as const) {
    parts.inside.push(glowing(only(block(x - half, x + half, y + low, y + high, out - half, out + half, 0xffffff), 'front', 'back', 'left', 'right'), [r * tone, g * tone, b * tone]));
  }
  if (detail === 'high') {
    parts.trim.push(only(block(x - half - 0.012, x + half + 0.012, y + 0.12, y + 0.15, out - half - 0.012, out + half + 0.012, iron), 'front', 'back', 'left', 'right'));
  }
}

/** 水泥地：伸縮縫、兩台車的輪胎走過的路、停車位底下的油漬、門口被雨帶進來的濕痕。 */
function floor(parts: AlleyParts, rng: Rng): void {
  parts.slab.push(only(block(17, ROOM.x1 + BOARD, -0.15, 0.04, ROOM.back - BOARD, ROOM.front + BOARD, 0xaaa59a), 'up', 'left'));
  const seam = (x0: number, x1: number, z0: number, z1: number): BufferGeometry => smear([x0, x1], [z0, z1], 0.043, 0.85, 0.02);
  parts.stains.push(seam(28.46, 28.54, ROOM.back, ROOM.front), seam(17.5, ROOM.x1, -17.04, -16.96));
  for (const z of [-24.05, -18.9, -15.7, -10.7]) {
    parts.stains.push(smear([17.05, 37], [z - 0.42, z + 0.42], 0.045, 0.3, 0.32));
  }
  parts.stains.push(
    smear([17.02, 19.6], [-24.9, -9.1], 0.044, 0.34, 1.2),
    ...([[33.2, -21.6, 0.9, 0.62], [34.6, -20.9, 0.4, 0.5], [32.4, -13.3, 0.62, 0.42], [30.9, -12.6, 0.26, 0.4], [23.4, -16.6, 0.3, 0.3]] as const).map(([x, z, radius, strength]) => blot(x, z, radius, 0.047, strength, rng)),
  );
}

// ── 組合 ─────────────────────────────────────────────────────────────────

/** 牆上與牆邊的東西。 */
function belongings(parts: AlleyParts, detail: VehicleDetail, rng: Rng): void {
  // 後牆（本地 x = z + 27.5）：工具車、層架與熱水器都在碰撞盒 z −17.5–−9 裡；門在兩台車的正前方之間。
  place(parts, WEST, ROOM.x1, ROOM.back, (side) => {
    shelving(side, [13.36, 17.14], 1.18, detail, rng);
    toolChest(side, [10.1, 13.2], 1.18, detail);
    pegboard(side, [10.05, 13.3], [4.95, 7.75], detail, rng);
    waterHeater(side, HEATER.at, 0.58, 9, detail);
    // 牆角沒有碰撞盒：滅火器嵌在立柱之間，6 ft 以上才有一塊層板。
    extinguisher(side, 19.4, 3.1, -0.17, detail);
    side.wood.push(lumber(block(18.6, 20.95, 6.36, 6.44, 0, 0.94, 0xa98a5e), 0, rng, 'up', 'down', 'front', 'left'));
    for (const x of [18.8, 20.7]) {
      side.trim.push(only(bar([x, 6.04, -0.02], [x, 6.35, 0.78], 0.07, 0x4b5053), 'left', 'right', 'up', 'down'));
    }
    carton(side, [18.72, 19.78], 6.44, 0.86, [0.04, 0.88], 0xa9865a, rng);
    tote(side, [19.86, 20.9], 6.44, 0.72, [0.04, 0.9], 0x5a6166, 0x8f3b2c);
    yardDoor(side, [6.85, 9.6]);
    // 休旅車前面的高處：一塊層板，上面是收納箱與紙箱。
    side.wood.push(lumber(block(0.4, 6.4, 6.2, 6.28, 0, 0.98, 0xa98a5e), 0, rng, 'up', 'down', 'front', 'right'));
    for (const x of [0.7, 3.4, 6.1]) {
      side.trim.push(only(bar([x, 5.5, -0.05], [x, 6.18, 0.8], 0.07, 0x4b5053), 'left', 'right', 'up', 'down'), only(block(x - 0.04, x + 0.04, 5.4, 6.2, -STUD, -0.02, 0x4b5053), 'front', 'left', 'right'));
    }
    tote(side, [0.5, 1.95], 6.28, 1.15, [0.04, 0.96], 0x5a6166, 0x2f3437);
    carton(side, [2.1, 3.3], 6.28, 0.92, [0.06, 0.92], 0xa9865a, rng);
    carton(side, [2.2, 3.15], 7.2, 0.7, [0.1, 0.85], 0x9c7a50, rng);
    tote(side, [3.45, 4.8], 6.28, 1, [0.04, 0.96], 0xb8bdbd, 0x3d6f8f);
    tote(side, [4.92, 6.3], 6.28, 1.15, [0.04, 0.94], 0x5a6166, 0xa3622a);
    shopVac(side, 5.7, 0.62, detail);
  });
  // 北牆（本地 x = x − 17.5）：門邊的高層板、休旅車上方的腳踏車。
  place(parts, 0, ROOM.x0, ROOM.back, (side) => {
    side.wood.push(lumber(block(0.5, 7.2, 7.12, 7.2, -STUD, 0.98, 0xa98a5e), 0, rng, 'up', 'down', 'front', 'left', 'right'));
    for (const x of [0.9, 3.8, 6.8]) {
      side.wood.push(lumber(bar([x, 7.02, 0.02], [x, 7.12, 0.9], 0.11, FIR), 0, rng, 'left', 'right', 'down', 'front'));
    }
    tote(side, [0.7, 2.2], 7.2, 1.1, [0.03, 0.95], 0x41607a, 0x2a3f52);
    tote(side, [2.35, 3.85], 7.2, 1.1, [0.03, 0.95], 0x41607a, 0x2a3f52);
    carton(side, [4, 5.3], 7.2, 1, [0.05, 0.92], 0xa07b4e, rng);
    carton(side, [5.42, 6.5], 7.2, 0.75, [0.05, 0.85], 0xb08c5e, rng);
    bicycle(side, 12.6, 6.55, 0.2, 0x2f6f86, detail);
    cordCoil(side, 7.9, 5.2, -0.06, 0xb8541e, detail);
  });
  // 南牆（本地 x = 39.5 − x）：掛著的都要貼著牆；玩家的車停在它旁邊。
  place(parts, Math.PI, ROOM.x1, ROOM.front, (side) => {
    breakerPanel(side, 2.67, 4.2);
    cordCoil(side, 4.65, 5.5, -0.09, 0xc4631f, detail);
    surfboard(side, 10.4, 7.35, -0.05, 9, detail);
    ladder(side, [5.7, 14.9], 4.55, -0.02, detail);
    gardenTools(side, 16.2, -0.02, detail);
  });
}

/** 整座車庫。parts 是牆、地板與裡面的東西；roof 是車開得到的上方。 */
export function homeGarage(parts: AlleyParts, roof: AlleyParts, { detail, lampsLit }: BuildingOptions): void {
  const rng = createRng(0x60a6);
  // 木架的三面牆，外面是灰泥。
  const [wide, deep] = [ROOM.x1 - ROOM.x0, ROOM.front - ROOM.back];
  place(parts, 0, ROOM.x0, ROOM.back, (side) => studWall(side, wide, [-9, -9], detail, rng));
  place(parts, Math.PI, ROOM.x1, ROOM.front, (side) => studWall(side, wide, [-9, -9], detail, rng));
  place(parts, WEST, ROOM.x1, ROOM.back, (side) => studWall(side, deep, [6.85, 9.6], detail, rng));
  place(parts, 0, 0, ROOM.front + OUTER, (side) => stuccoWall(side, FACADE_X, ROOM.x1 + OUTER, detail));
  place(parts, Math.PI, 0, ROOM.back - OUTER, (side) => stuccoWall(side, -ROOM.x1 - OUTER, -FACADE_X, detail));
  place(parts, EAST, ROOM.x1 + OUTER, 0, (side) => stuccoWall(side, -ROOM.front - OUTER, -ROOM.back + OUTER, detail, false));
  floor(parts, rng);
  doorway(parts, roof, detail, rng);
  raisedDoor(roof, detail, lampsLit);
  ceiling(roof, detail, lampsLit, rng);
  gable(roof, detail, rng);
  belongings(parts, detail, rng);
  for (const [x, y, z] of LANTERNS) {
    place(parts, WEST, FACADE_X, z, (side) => lantern(side, 0, y, FACADE_X - x, lampsLit ? [4.2, 2.5, 0.95] : [0.52, 0.42, 0.3], detail));
  }
}
