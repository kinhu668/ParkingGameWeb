// 4-1 超市的店內：隔著整面玻璃看得到的一大間。抬頭是木頭的弧頂、一道一道的拱與拉桿、一排一排往裡走的日光燈；
// 平視是蔬果區、結帳台、貨架的走道與後牆的冷藏櫃。零件與燈光在 interiorKit.ts；弧形的形狀在 otterbyMarketKit.ts。
import type { BufferGeometry } from 'three';
import type { Rng } from '../core/rng';
import { signText } from '../level/environmentSigns';
import type { VehicleDetail } from '../render/quality';
import { tinge } from './backyardHouses';
import { person } from './clubInterior';
import { clockHands, dot, face, glowing, GROCERY, item, lightRoom, plain, PRODUCE, SHELF_FT, stocked, STRIP_WIDTH_FT, type Rgb } from './interiorKit';
import { arcBand, arcSheet, arcWall, arcY, COLORS, DEPTH, GLASS_Z, MULLIONS, purlin, type Span } from './otterbyMarketKit';
import { block, only, shade } from './partShapes';
import { flatNumber, lettering } from './signLetters';

const HALL = { half: 59, front: GLASS_Z - 0.3, back: -61.5 } as const;
const [CREAM, TEAL, OCHRE, BRICK] = [0xd8ceb4, 0x2f6d78, 0xd39a35, 0xb5472c];
/** 貨架一座一座的中心與前後；走道在兩座中間，日光燈掛在走道的正上方。 */
const RUNS = [-26.4, -17.6, -8.8, 0, 8.8, 17.6, 26.4, 35.2, 44] as const;
const RUN = { half: 1.6, front: -22, back: -54, top: 6.2 } as const;
const LAMP_Y = 13.9;
const LAMP_ROWS = [-48.4, -39.6, -30.8, -22, -13.2, -4.4, 4.4, 13.2, 22, 30.8, 39.6, 48.4] as const;

/** 木頭的弧頂：天花板、檁條、三道拱，與把拱腳拉住的鋼拉桿。 */
function vault(detail: VehicleDetail, rng: Rng): BufferGeometry[] {
  const [strips, steps] = detail === 'low' ? [8, 16] : [34, 32];
  const { half, front, back } = HALL;
  const across: Span = [-half, half];
  const wide = (front - back) / strips;
  const { wood } = COLORS;
  const parts = Array.from({ length: strips }, (_, strip) =>
    arcSheet(across, [back + strip * wide, back + (strip + 1) * wide], DEPTH.plank, 'down', steps, shade(wood, 1.12 + 0.24 * rng())),
  );
  parts.push(...MULLIONS.map((x) => purlin(x, [DEPTH.plank, DEPTH.purlin], 0.45, [back, front], shade(wood, 0.88))));
  for (const z of [-18.8, -34.8, -50.8]) {
    const middle = (DEPTH.purlin + DEPTH.arch) / 2;
    parts.push(
      arcBand(across, [DEPTH.purlin, middle], z + 0.4, steps, shade(wood, 0.9)),
      arcBand(across, [middle, DEPTH.arch], z + 0.4, steps, shade(wood, 0.78)),
      arcSheet(across, [z - 0.4, z + 0.4], DEPTH.arch, 'down', steps, shade(wood, 1.1)),
      only(block(-half, half, 13.05, 13.17, z - 0.06, z + 0.06, 0x5c6164), 'front', 'up', 'down'),
      ...[-30, 0, 30].map((x) => only(block(x - 0.035, x + 0.035, 13.1, arcY(x, DEPTH.arch), z - 0.03, z + 0.03, 0x5c6164), 'front', 'left', 'right')),
    );
  }
  return parts;
}

/** 地磚：兩色相間的大方格，靠窗的地方照到天光，燈管底下映出一條一條的亮。 */
function floor(detail: VehicleDetail): BufferGeometry[] {
  const { half, front, back } = HALL;
  const [columns, rows] = detail === 'low' ? [16, 6] : [30, 15];
  const [wide, deep] = [(2 * half) / columns, (front - back) / rows];
  return Array.from({ length: columns * rows }, (_, index) => {
    const [column, row] = [index % columns, Math.floor(index / columns)];
    const [x, z] = [-half + column * wide, front - row * deep];
    const tile = plain(only(block(x, x + wide, -0.1, 0.03, z - deep, z, (column + row) % 2 === 0 ? 0xd6cdb8 : 0xaeb5a4), 'up'));
    return tinge(tile, (px) => 1.15 + 0.35 * Math.max(0, 1 - Math.min(...LAMP_ROWS.map((lamp) => Math.abs(px - lamp))) / 2.4));
  });
}

/** 後牆：跟著弧頂走的三道色帶、掛鐘、整排的冷藏櫃，上面是寫著部門名字的看板。 */
function backWall(detail: VehicleDetail, lights: BufferGeometry[]): BufferGeometry[] {
  const { half, back } = HALL;
  const steps = detail === 'low' ? 20 : 36;
  const across: Span = [-half, half];
  const [caseX, caseZ] = [40, back + 3];
  const parts = [
    arcWall(across, 0, DEPTH.plank, back, steps, CREAM),
    ...[TEAL, OCHRE, BRICK].map((color, index) => arcBand([-50, 50], [5 + index * 0.9, 5.7 + index * 0.9], back + 0.08, steps, color)),
    dot(0, 18.6, back + 0.2, 1.9, 0x2a2c2d, detail === 'low' ? 14 : 28),
    dot(0, 18.6, back + 0.28, 1.72, 0xe6e0d0, detail === 'low' ? 14 : 28),
    ...clockHands(0, 18.6, back + 0.36, 1.35, 0x26282a),
    ...Array.from({ length: detail === 'low' ? 0 : 12 }, (_, hour) =>
      face(-0.05, 0.05, 1.32, 1.56, 0, 0x26282a).rotateZ((hour * Math.PI) / 6).translate(0, 18.6, back + 0.32),
    ),
    face(-caseX, caseX, 0, 0.6, caseZ, 0x3a3d3e),
    stocked([-caseX, caseZ], [caseX, caseZ], 0.6, 5, GROCERY, 0.37),
    item(-caseX, caseX, 0.6 + 5 * SHELF_FT, 7.3, back, caseZ + 0.15, 0xcfd2cf),
    item(-caseX, caseX, 8.2, 12.4, back, back + 1.6, shade(CREAM, 0.9)),
  ];
  for (const [x, word, color] of [[-21, 'DAIRY', TEAL], [21, 'MEAT', BRICK]] as const) {
    parts.push(
      face(x - 9.5, x + 9.5, 8.5, 12.1, back + 1.68, color),
      face(x - 9.5, x + 9.5, 8.75, 8.9, back + 1.76, OCHRE),
      plain(lettering(signText('open_lot', word), { x, y: 9.35, z: back + 1.76, height: 2, depth: 0, color: 0xefe6d2, tracking: 0.3 }, detail)),
    );
  }
  for (let x = -caseX + 5; x < caseX; x += 10) {
    lights.push(glowing(only(block(x - 4.7, x + 4.7, 6.05, 6.3, caseZ, caseZ + 0.12, 0xffffff), 'front', 'down'), [1.9, 2, 2]));
  }
  return parts;
}

/** 兩側的牆：左邊整面的蔬果冷藏架，右邊是麵包櫃；看板夾在兩道拱的中間（拱腳就落在牆上）。朝裡的一面。 */
function sideWalls(detail: VehicleDetail, lights: BufferGeometry[]): BufferGeometry[] {
  const { half, front, back } = HALL;
  const top = arcY(half, DEPTH.plank);
  const parts = [
    plain(only(block(-half - 0.1, -half, 0, top, back, front, CREAM), 'right')),
    plain(only(block(half, half + 0.1, 0, top, back, front, CREAM), 'left')),
  ];
  for (const [side, word, color, strip] of [[-1, 'PRODUCE', 0x3f7a45, PRODUCE], [1, 'BAKERY', OCHRE, GROCERY + 3]] as const) {
    const x = side * half;
    const ends = [-15, -52] as const;
    const run = (out: number, y: number, rows: number, offset: number, lean: number): BufferGeometry => {
      const at = x - side * out;
      return side < 0 ? stocked([at, ends[0]], [at, ends[1]], y, rows, strip, offset, lean) : stocked([at, ends[1]], [at, ends[0]], y, rows, strip, offset, lean);
    };
    const low = Math.min(x, x - side * 3.4);
    parts.push(
      plain(only(block(low, low + 3.4, 0, 1.1, ends[1], ends[0], 0x3c4442), 'front', 'left', 'right', 'up')),
      ...(strip === PRODUCE ? [run(3.4, 1.1, 1, 0.04, 1), run(2.5, 2.1, 1, 0.22, 1), run(1.6, 3.1, 1, 0.41, 1), run(0.8, 4.1, 1, 0.13, 0.6)] : [run(2.8, 1.1, 2, 0.1, 0), run(1.6, 3.4, 2, 0.6, 0)]),
      ...[[-49.8, -36], [-33.8, -20]].map(([z0 = 0, z1 = 0]) => plain(only(block(Math.min(x, x - side), Math.max(x, x - side), 7.2, 11.2, z0, z1, color), 'front', 'back', 'left', 'right', 'down'))),
    );
    const letters = lettering(signText('open_lot', word), { x: 0, y: 8.1, z: 0, height: 2.1, depth: 0, color: 0xefe6d2, tracking: 0.3 }, detail);
    parts.push(plain(letters.rotateY((-side * Math.PI) / 2).translate(x - side * 1.08, 0, side < 0 ? -42.9 : -26.9)));
    for (const [z0, z1] of [[-49.8, -36], [-33.8, -20]] as const) {
      lights.push(glowing(only(block(x - side * 1.05 - 0.15, x - side * 1.05 + 0.15, 7, 7.2, z0, z1, 0xffffff), 'front', 'left', 'right', 'down'), [2, 1.95, 1.75]));
    }
  }
  return parts;
}

/** 一座貨架：兩側與面向玻璃的端架都排滿貨，頂上零散堆著紙箱。 */
function gondola(x: number, detail: VehicleDetail, rng: Rng): BufferGeometry[] {
  const { half, front, back, top } = RUN;
  const base = 0.42;
  const parts = [
    stocked([x - half, front], [x + half, front], base, 5, GROCERY, rng()),
    stocked([x - half, back], [x - half, front], base, 5, GROCERY, rng()),
    stocked([x + half, front], [x + half, back], base, 5, GROCERY, rng()),
    item(x - half, x + half, 0, base, back, front, 0x3c3a36),
    item(x - half - 0.08, x + half + 0.08, top - 0.05, top + 0.08, back, front + 0.1, 0xbcb4a2),
    // 端架上緣的色牌。
    face(x - half, x + half, top - 0.75, top - 0.05, front + 0.12, rng() < 0.5 ? BRICK : OCHRE),
  ];
  for (let z = back + 3; z < front - 3 && detail === 'high'; z += 4.5 + 6 * rng()) {
    const [wide, high, long] = [0.7 + 0.6 * rng(), 0.5 + 0.7 * rng(), 1 + 1.8 * rng()];
    parts.push(item(x - wide, x + wide * 0.8, top + 0.08, top + 0.08 + high, z - long / 2, z + long / 2, shade(0xa5865c, 0.8 + 0.4 * rng())));
  }
  return parts;
}

/** 走道口的吊牌：號碼與幾行品名（色條，沒有字）。 */
function aisleSign(x: number, aisle: number): BufferGeometry[] {
  const z = RUN.front + 0.6;
  return [
    face(x - 2.1, x + 2.1, 8.6, 11, z, TEAL),
    face(x - 2.1, x + 2.1, 8.4, 8.6, z, OCHRE),
    face(x - 1.95, x - 0.65, 8.8, 10.8, z + 0.05, 0xe6dfcb),
    plain(flatNumber(aisle, x - 1.3, 9.8, z + 0.1, 1.3, 0x23363b)),
    ...[10.35, 9.8, 9.25].map((y, line) => face(x - 0.4, x + 1.75 - 0.35 * ((line + aisle) % 3), y - 0.13, y + 0.13, z + 0.05, 0xe6dfcb)),
    ...[-1.9, 1.9].map((dx) => face(x + dx - 0.03, x + dx + 0.03, 11, arcY(x + dx, DEPTH.purlin), z, 0x5c6164)),
  ];
}

/** 一座結帳台：輸送帶、收銀機、糖果架、亮著號碼的燈箱（沒開的那一台不亮）。 */
function checkout(x: number, lane: number, open: boolean, lights: BufferGeometry[]): BufferGeometry[] {
  const [front, back] = [-8.2, -16.5];
  const numberBox = only(block(x + 0.35, x + 1.55, 7.3, 8.3, -10.2, -9.9, 0xffffff), 'front', 'left', 'right', 'down');
  lights.push(glowing(numberBox, open ? [1.9, 1.75, 1.35] : [0.42, 0.42, 0.4]), glowing(flatNumber(lane, x + 0.95, 7.8, -9.84, 0.66, 0xffffff), [0.09, 0.1, 0.11]));
  return [
    item(x - 1.1, x + 1.1, 0, 2.8, back, front, 0x8a5f3d),
    item(x - 1.12, x + 1.12, 2.35, 2.55, back, front + 0.03, TEAL),
    item(x - 1.2, x + 1.2, 2.8, 2.95, back - 0.1, front + 0.1, 0xb9b1a0),
    item(x - 0.75, x + 0.6, 2.95, 3.02, back + 3.6, front - 0.4, 0x1c1d1e),
    item(x - 0.7, x + 0.5, 2.95, 4, -13.6, -12.7, 0x33373a),
    face(x - 0.55, x + 0.35, 3.2, 3.85, -12.66, 0x6f97a6),
    face(x + 0.9, x + 1, 2.95, 7.3, -10, 0x9a9d9b),
    stocked([x - 1.05, front + 0.35], [x + 1.05, front + 0.35], 0.4, 2, GROCERY + 2, 0.12 * lane),
    item(x - 1.05, x + 1.05, 0, 2.75, front, front + 0.33, 0x3b3733),
  ];
}

/** 靠窗的蔬果台：斜著擺兩層，木頭的檯子。 */
function produceTable(x: number, z: number, width: number, rng: Rng): BufferGeometry[] {
  const [left, right] = [x - width / 2, x + width / 2];
  const from = (): number => rng() * (0.94 - width / STRIP_WIDTH_FT);
  return [
    item(left, right, 0, 1.9, z - 3.6, z, 0x7d5c3a),
    face(left, right, 1.55, 1.9, z + 0.04, 0x3f7a45),
    stocked([left, z - 0.1], [right, z - 0.1], 1.9, 1, PRODUCE, from(), 1.5),
    item(left, right, 0, 2.62, z - 3.6, z - 1.62, 0x7d5c3a),
    stocked([left, z - 1.7], [right, z - 1.7], 2.62, 1, PRODUCE, from(), 1.5),
  ];
}

/** 一排一排往裡走的日光燈：白鐵皮的燈具，底下是亮的。 */
function lamps(detail: VehicleDetail, lights: BufferGeometry[]): BufferGeometry[] {
  const [length, step] = detail === 'low' ? [26, 27] : [7.9, 8.75];
  const housings: BufferGeometry[] = [];
  for (const x of LAMP_ROWS) {
    for (let z = HALL.front - 4; z - length > HALL.back + 0.5; z -= step) {
      housings.push(plain(only(block(x - 0.36, x + 0.36, LAMP_Y, LAMP_Y + 0.28, z - length, z, 0xe4e2da), 'front', 'left', 'right', 'up')));
      lights.push(glowing(only(block(x - 0.3, x + 0.3, LAMP_Y - 0.1, LAMP_Y, z - length + 0.15, z - 0.15, 0xffffff), 'front', 'left', 'right', 'down'), [2.3, 2.3, 2.15]));
      if (detail === 'high') {
        housings.push(face(x - 0.02, x + 0.02, LAMP_Y + 0.28, arcY(x, DEPTH.purlin), z - 0.5, 0x7d7568));
      }
    }
  }
  return housings;
}

/** 隔著玻璃看得到的整間店。 */
export function marketHall(detail: VehicleDetail, rng: Rng): BufferGeometry[] {
  const lights: BufferGeometry[] = [];
  const parts = [
    ...floor(detail),
    ...backWall(detail, lights),
    ...sideWalls(detail, lights),
    ...RUNS.flatMap((x) => gondola(x, detail, rng)),
    ...RUNS.slice(1).flatMap((x, index) => aisleSign(x - 4.4, index + 1)),
    ...[9, 16.4, 23.8, 31.2].flatMap((x, index) => checkout(x, index + 1, index !== 2, lights)),
    ...([[-46, -9, 6.4], [-37, -8.4, 6], [-28.4, -9.2, 6.4], [-19.6, -8.6, 5.6], [-42, -16.6, 6.4], [-32.4, -17, 6]] as const).flatMap(([x, z, width]) => produceTable(x, z, width, rng)),
    ...person(12.8, -12.4, Math.PI / 2, [0x3f7a45, 0x2c2f33, 0xb98a68], detail),
    ...person(-23.6, -13.2, 2.4, [0x8f4438, 0x33415a, 0xc79a78], detail),
    ...(detail === 'low'
      ? []
      : [
          ...person(27.6, -12.8, Math.PI / 2, [0x3f7a45, 0x33302c, 0x8a5b3e], detail),
          ...person(4.6, -31, 0.2, [0xc9b98f, 0x3a4350, 0xb98a68], detail, 0x7d8a52),
          ...person(6.4, -9.6, Math.PI, [0x506a86, 0x4a4238, 0xc79a78], detail, 0xa3622f),
        ]),
    ...vault(detail, rng).map(plain),
    ...lamps(detail, lights),
  ];
  // 靠玻璃的地方多一點天光；弧頂是雨遮的白頂把太陽反射上去照亮的，往裡一路暗下去，前後的拱才分得開。
  const daylight = (_x: number, y: number, z: number): number => {
    const near = Math.max(0, 1 - (HALL.front - z) / (y > 13 ? 46 : 13));
    return y > 13 ? 0.62 + 0.75 * near : 1 + 0.4 * near;
  };
  const light: Rgb = [1.14, 1.12, 1.03];
  return [...lightRoom(parts, light, HALL.back).map((part) => tinge(part, daylight)), ...lights];
}
