// 會員制量販店（clubFront.ts）的店內：入口後面一整座倉庫、推車的小門後面，與左邊輪胎中心的展示間。
// 零件與材質在 interiorKit.ts，座標與 clubFront.ts 相同。入口是敞開的、沒有玻璃，直接看進去 75 ft，
// 所以光比別的店亮；燈、貨架與地上的倒影都順著縱深排，走近時才有前後的視差。
import { CircleGeometry, CylinderGeometry, LatheGeometry, PlaneGeometry, Quaternion, RingGeometry, SphereGeometry, Vector2, Vector3, type BufferGeometry } from 'three';
import { createRng, type Rng } from '../core/rng';
import type { VehicleDetail } from '../render/quality';
import { face, fluorescent, glowing, GOODS_SEED, GROCERY, item, lightRoom, PAINT, pick, plain, poster, roomShell, SHELF_FT, stocked } from './interiorKit';
import { tinted } from './lotProps';
import { bar, block, only } from './partShapes';
import { polygons, shade } from './victorianHouse';

/** 店裡不受場景的光，同一個青綠要畫得比外面的招牌深才像同一種漆。 */
const TEAL = 0x0e5a56;
const ORANGE = 0xd96a1c;
const CREAM = 0xe9e2d0;
const RACK_BLUE = 0x23477a;
/** 整疊的紙箱大多是牛皮紙的顏色，少數是印了色的與包著膜的紙巾。 */
const CARTONS = [0xa3845a, 0x94744c, 0xb0946a, 0xa3845a, 0xc9c8c0, 0xb7bfc2, 0x7c382c, 0x3e5c7a, 0xb0946a, 0x9a7f3a] as const;

type Point = readonly [number, number];

// ── 倉庫 ─────────────────────────────────────────────────────────────────

/** 倉庫的範圍；燈一排一排吊在同樣的 x 上，地上的亮帶也用這張表。 */
const HALL = { x0: 9, x1: 66, frontZ: -2.7, backZ: -79, ceiling: 19.6 } as const;
const LAMP_ROWS = [13.5, 22.3, 31, 39.8, 48.5, 57.3] as const;

/** 磨光的水泥地：每一排燈下面映出一條亮帶，門口有外面照進來的天光。亮度直接算在頂點上。 */
function polishedFloor(detail: VehicleDetail): BufferGeometry {
  const { x0, x1, frontZ, backZ } = HALL;
  const floor = plain(
    tinted(
      new PlaneGeometry(x1 - x0, frontZ - backZ, detail === 'low' ? 24 : 57, detail === 'low' ? 3 : 6)
        .rotateX(-Math.PI / 2)
        .translate((x0 + x1) / 2, 0.05, (frontZ + backZ) / 2),
      0xffffff,
    ),
  );
  const [positions, colors] = [floor.getAttribute('position'), floor.getAttribute('color')];
  for (let index = 0; index < positions.count; index += 1) {
    const beside = Math.min(...LAMP_ROWS.map((lamp) => Math.abs(positions.getX(index) - lamp)));
    const daylight = Math.max(0, 1 - (frontZ - positions.getZ(index)) / 14);
    const light = 0.15 + 0.4 * Math.max(0, 1 - beside / 2.6) + 0.12 * daylight;
    colors.setXYZ(index, light, light * 0.96, light * 0.88);
  }
  return floor;
}

/**
 * 疊起來的紙箱朝走道的那一面（a → b 的方向與 stocked 相同）：深色的底襯出箱縫，每一箱深淺不同，有的貼著白標籤。
 * @param boxes 橫的幾箱、疊幾層
 */
function cartons([ax, az]: Point, [bx, bz]: Point, y: number, height: number, [columns, rows]: Point, color: number, rng: Rng): BufferGeometry {
  const length = Math.hypot(bx - ax, bz - az);
  const [nx, nz] = [-(bz - az) / length, (bx - ax) / length];
  const at = (u: number, v: number, out: number): Vector3 => new Vector3(ax + (bx - ax) * u + nx * out, y + height * v, az + (bz - az) * u + nz * out);
  const patch = (u0: number, u1: number, v0: number, v1: number, out: number): Vector3[] => [at(u0, v0, out), at(u1, v0, out), at(u1, v1, out), at(u0, v1, out)];
  const faces = [patch(0, 1, 0, 1, 0)];
  const colors = [shade(color, 0.42)];
  for (let box = 0; box < columns * rows; box += 1) {
    const [u, v] = [((box % columns) + 0.03) / columns, (Math.floor(box / columns) + 0.04) / rows];
    faces.push(patch(u, u + 0.94 / columns, v, v + 0.92 / rows, 0.02));
    colors.push(shade(color, 0.8 + 0.3 * rng()));
    if (columns > 1 && rng() < 0.35) {
      faces.push(patch(u + 0.14 / columns, u + 0.46 / columns, v + 0.3 / rows, v + 0.62 / rows, 0.04));
      colors.push(0xdcd7ca);
    }
  }
  return plain(polygons(faces, colors));
}

/** 一個棧板的貨，朝走道的那一面：地上的拆開來賣，架上的是整疊紙箱。 */
function pallet(a: Point, b: Point, y: number, detail: VehicleDetail, rng: Rng): BufferGeometry[] {
  const wood = plain(tinted(stocked(a, b, y, 0.42 / SHELF_FT, GROCERY, 0), 0x6f5634));
  if (y === 0) {
    return [wood, stocked(a, b, 0.42, 3, rng() < 0.7 ? GROCERY + Math.floor(rng() * 3) : PAINT - 1, rng())];
  }
  const boxes: Point = detail === 'low' ? [1, 2] : [rng() < 0.5 ? 2 : 3, 3];
  return [wood, cartons(a, b, y + 0.42, 2.6 + 1.1 * rng(), boxes, pick(rng, CARTONS, 0xa3845a), rng)];
}

const RACK = { deep: 4, bay: 9, beams: [4.9, 9.6], top: 14.6 } as const;
const LEVELS = [0, ...RACK.beams.map((beam) => beam + 0.46)];

/** 沿著縱深的一排貨架，只有朝走道的那一面（x = aisle）；朝門口的那一端是斜撐、黃色的護角與第一個棧板的側面。 */
function rack(aisle: number, side: 'left' | 'right', frontZ: number, bays: number, detail: VehicleDetail, rng: Rng): BufferGeometry[] {
  const sign = side === 'left' ? -1 : 1;
  const [back, load] = [aisle - sign * RACK.deep, aisle - sign * 0.15];
  const [low, high] = [Math.min(aisle, back), Math.max(aisle, back)];
  const backZ = frontZ - bays * RACK.bay;
  const parts = [
    ...RACK.beams.map((y) => plain(only(block(aisle - 0.12, aisle + 0.12, y, y + 0.46, backZ, frontZ, ORANGE), side, 'front'))),
    plain(only(block(low, high, 3.8, 3.86, backZ, frontZ - 0.4, 0x8d7550), 'up')),
    face(back - 0.14, back + 0.14, 0, RACK.top, frontZ + 0.02, RACK_BLUE),
    face(low, high, 0, 0.9, frontZ + 0.3, 0xcf9a26),
    ...[2.2, 5.6, 9, 12.4].flatMap((y) => [
      plain(only(bar([aisle, y, frontZ + 0.03], [back, y + 1.7, frontZ + 0.03], 0.14, RACK_BLUE), 'left', 'right', 'up', 'down')),
      face(low, high, y - 0.07, y + 0.07, frontZ + 0.03, RACK_BLUE),
    ]),
  ];
  for (let post = 0; post <= bays; post += 1) {
    const z = frontZ - post * RACK.bay;
    parts.push(plain(only(block(aisle - 0.16, aisle + 0.16, 0, RACK.top, z - 0.3, z, RACK_BLUE), side, 'front')));
  }
  const slots = detail === 'low' ? 1 : 2;
  const wide = RACK.bay / slots;
  for (let slot = 0; slot < bays * slots; slot += 1) {
    const near = frontZ - 0.4 - slot * wide;
    const far = near - wide + 0.55;
    for (const y of LEVELS) {
      const [a, b]: [Point, Point] = side === 'left' ? [[load, far], [load, near]] : [[load, near], [load, far]];
      parts.push(...pallet(a, b, y, detail, rng));
      if (slot === 0) {
        parts.push(...pallet([low + 0.2, near], [high - 0.2, near], y, detail, rng));
      }
    }
  }
  return parts;
}

/** 正對門口的一段貨架：整面的橫樑與棧板。 */
function rackFront(x0: number, x1: number, z: number, detail: VehicleDetail, rng: Rng): BufferGeometry[] {
  const count = Math.round((x1 - x0) / RACK.bay);
  const wide = (x1 - x0) / count;
  const parts = RACK.beams.map((y) => face(x0, x1, y, y + 0.46, z + 0.12, ORANGE));
  for (let index = 0; index <= count; index += 1) {
    const x = x0 + index * wide;
    parts.push(plain(only(block(x - 0.16, x + 0.16, 0, RACK.top, z - 0.2, z + 0.15, RACK_BLUE), 'front', 'left', 'right')));
    for (const left of index < count ? [x + 0.4, x + wide / 2 + 0.2] : []) {
      parts.push(...LEVELS.flatMap((y) => pallet([left, z - 0.1], [left + wide / 2 - 0.6, z - 0.1], y, detail, rng)));
    }
  }
  return parts;
}

/** 走道中間特價的一整疊：四面都能拿，看得到前面與兩側。 */
function island(x: number, z: number, detail: VehicleDetail, rng: Rng): BufferGeometry[] {
  const [left, right, far] = [x - 2, x + 2, z - 3.6];
  const top = 0.42 + 3 * SHELF_FT;
  return [
    ...pallet([left, z], [right, z], 0, detail, rng),
    ...pallet([left, far], [left, z], 0, detail, rng),
    ...pallet([right, z], [right, far], 0, detail, rng),
    plain(only(block(left, right, top - 0.05, top, far, z, 0x9c8560), 'up')),
  ];
}

/** 從 a 到 b、兩端粗細不同的一段：手臂與腿。兩頭各多出一點，膝蓋與手肘彎起來才不會裂開。 */
function limb(a: readonly [number, number, number], b: readonly [number, number, number], ra: number, rb: number, color: number, segments: number): BufferGeometry {
  const axis = new Vector3(...b).sub(new Vector3(...a));
  const length = axis.length();
  const turn = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), axis.normalize());
  return tinted(new CylinderGeometry(rb, ra, length + 0.14, segments, 1, true).translate(0, length / 2, 0).applyQuaternion(turn).translate(...a), color);
}

/** 店裡的人（朝 +Z 做好再轉 turn）：腿一前一後，兩手往前——推車或拿著手機。cart 是車裡貨的顏色。 */
function person(
  x: number,
  z: number,
  turn: number,
  [top, trousers, skin]: readonly [number, number, number],
  detail: VehicleDetail,
  cart?: number,
): BufferGeometry[] {
  const segments = detail === 'low' ? 4 : 7;
  const torso = [[0.38, 2.7], [0.41, 3.1], [0.39, 3.5], [0.5, 4.3], [0.45, 4.62], [0.17, 4.82], [0.15, 5]].map(([r, y]) => new Vector2(r, y));
  const parts = [
    ...[-1, 1].flatMap((side) => [
      limb([0.2 * side, 2.9, 0], [0.2 * side, 1.55, 0.12 + 0.14 * side], 0.27, 0.19, trousers, segments),
      limb([0.2 * side, 1.55, 0.12 + 0.14 * side], [0.2 * side, 0.2, 0.42 * side - 0.08], 0.19, 0.13, trousers, segments),
      block(0.2 * side - 0.13, 0.2 * side + 0.13, 0.05, 0.3, 0.42 * side - 0.22, 0.42 * side + 0.42, 0x1f1c1a),
      limb([0.5 * side, 4.55, 0], [0.6 * side, 3.6, -0.05], 0.18, 0.13, top, segments),
      limb([0.6 * side, 3.6, -0.05], [0.42 * side, 3.4, 0.85], 0.12, 0.09, skin, segments),
    ]),
    tinted(new LatheGeometry(torso, segments).scale(1, 1, 0.66), top),
    tinted(new SphereGeometry(0.36, segments, 5).scale(0.82, 1.12, 0.95).translate(0, 5.32, 0.04), skin),
    tinted(new SphereGeometry(0.4, segments, 3, 0, 2 * Math.PI, 0, 1.5).scale(0.84, 1.08, 1).translate(0, 5.36, -0.04), 0x2b211b),
    ...(cart === undefined
      ? []
      : [
          block(-0.85, 0.85, 1.5, 2.8, 1, 3.4, 0x858b8d),
          block(-0.7, 0.7, 2.8, 3.35, 1.3, 3, cart),
          block(-0.8, 0.8, 0.35, 0.5, 1, 3.3, 0x54595b),
          block(-0.9, 0.9, 3.25, 3.4, 0.82, 0.98, TEAL),
        ]),
  ];
  return parts.map((part) => plain(part.rotateY(turn).translate(x, 0, z)));
}

/** 走道上方的吊牌：遠遠的兩行字看起來就是兩道淺色的線。 */
function hangingSign(x: number, z: number): BufferGeometry[] {
  return [
    face(x - 2.2, x + 2.2, 11.9, 13.7, z, TEAL),
    face(x - 2.2, x + 2.2, 11.7, 11.9, z, ORANGE),
    face(x - 1.8, x + 1.5, 13, 13.3, z + 0.02, CREAM),
    face(x - 1.8, x + 0.3, 12.45, 12.68, z + 0.02, CREAM),
    ...[-1.9, 1.9].map((dx) => face(x + dx - 0.03, x + dx + 0.03, 13.7, HALL.ceiling - 1.5, z, 0x6c6f6e)),
  ];
}

/** 結帳台：檯身、黑色的輸送帶、收銀機，燈桿上亮著的號碼燈箱。 */
function checkout(x: number): BufferGeometry[] {
  return [
    item(x - 0.9, x + 0.9, 0, 2.6, -40, -32, 0x34403f),
    item(x - 0.92, x + 0.92, 1.9, 2.15, -40, -31.95, ORANGE),
    item(x - 0.95, x + 0.95, 2.6, 2.8, -40.1, -31.9, 0x1d1f20),
    item(x - 0.6, x + 0.3, 2.8, 4.1, -38.5, -37.6, 0x2c3032),
    face(x + 0.72, x + 0.86, 2.8, 8.4, -36, 0x9fa3a1),
  ];
}

/** 入口後面的倉庫：門口的地墊、護欄與查卡的台子，左邊與中間沿縱深的貨架，右邊的結帳台與後面整面的貨架，最裡面的冷藏櫃。 */
export function warehouseInterior(detail: VehicleDetail): BufferGeometry[] {
  const rng = createRng(GOODS_SEED + 11);
  const { x0, x1, frontZ, backZ, ceiling } = HALL;
  const parts = roomShell({ x0, x1, frontZ, backZ, ceiling, floorColor: 0x6a675f, wallColor: 0xd9d4c5, ceilingColor: 0xdedad0 });
  const lights: BufferGeometry[] = [polishedFloor(detail)];

  // 天花板下的鋼樑、一排一排的長條燈與天窗。
  for (let z = -9; z > backZ; z -= detail === 'low' ? 14 : 7) {
    parts.push(face(x0, x1, ceiling - 1.5, ceiling - 1.2, z, 0xe6e2d8), face(x0, x1, ceiling - 0.3, ceiling, z, 0xe6e2d8));
  }
  for (let z = -8; z > backZ + 7.5; z -= 11) {
    for (const x of LAMP_ROWS) {
      lights.push(glowing(only(block(x - 0.7, x + 0.7, 16.2, 16.45, z - 7.5, z, 0xffffff), 'front', 'down'), [2.7, 2.65, 2.45]));
    }
  }
  for (const z of [-15, -37, -59]) {
    for (const x of [18, 26.7, 44, 53]) {
      lights.push(glowing(only(block(x - 2, x + 2, ceiling - 0.05, ceiling, z - 8, z, 0xffffff), 'down'), [1.5, 1.62, 1.8]));
    }
  }

  parts.push(
    ...rack(14, 'right', -17, 6, detail, rng),
    ...rack(27, 'left', -21, 6, detail, rng),
    ...rack(35, 'right', -21, 6, detail, rng),
    ...rackFront(39, 48, -52, detail, rng),
    ...rackFront(52, 66, -52, detail, rng),
    // 右邊的牆：高到人搆得到的層架，上面一條青綠的帶子。
    stocked([x1 - 0.2, -50], [x1 - 0.2, -8], 0.5, 5, GROCERY, 0.62),
    plain(only(block(x1 - 0.12, x1 - 0.1, 9, 12.4, backZ, frontZ, TEAL), 'left')),
    plain(only(block(x1 - 0.14, x1 - 0.12, 8.6, 9, backZ, frontZ, ORANGE), 'left')),
  );

  // 貨架前面地上的黃線；左邊靠牆是辦會員卡的櫃台與一大片牆面廣告。
  for (const [x, z] of [[14.7, -17], [26.3, -21], [35.7, -21]] as const) {
    parts.push(plain(only(block(x - 0.15, x + 0.15, 0.05, 0.08, backZ + 4, z, 0xd0a02a), 'up')));
  }
  parts.push(
    plain(only(block(x0, x0 + 0.1, 9, 12.4, -17.5, frontZ, TEAL), 'right')),
    plain(only(block(x0, x0 + 0.12, 8.6, 9, -17.5, frontZ, ORANGE), 'right')),
    plain(only(block(x0, x0 + 0.1, 4.2, 7.8, -15, -6, CREAM), 'right')),
    ...[7, 6.2, 5.4].map((y, line) => plain(only(block(x0, x0 + 0.13, y, y + 0.3, -14.4 + line * 1.3, -7, line === 0 ? ORANGE : 0x8b877c), 'right'))),
    item(x0 + 0.4, x0 + 2.8, 0, 3.4, -15, -6, TEAL),
    item(x0 + 0.3, x0 + 3, 3.4, 3.55, -15.2, -5.8, CREAM),
    ...[-12.6, -8.6].map((z) => item(x0 + 1.6, x0 + 1.8, 3.6, 4.8, z - 0.8, z + 0.8, 0x26292b)),
  );

  // 最裡面：一整排亮著的冷藏櫃，上面是青綠與橘色的帶子。
  parts.push(
    stocked([x0, backZ + 2], [x1, backZ + 2], 0.5, 5, GROCERY, 0.3),
    item(x0, x1, 6.3, 7.4, backZ, backZ + 2.1, 0xe2e1da),
    face(x0, x1, 9.4, 13.2, backZ + 0.1, TEAL),
    face(x0, x1, 8.9, 9.4, backZ + 0.12, ORANGE),
  );
  lights.push(glowing(only(block(x0, x1, 6.4, 6.6, backZ + 2.1, backZ + 2.2, 0xffffff), 'front'), [2.2, 2.4, 2.5]));

  for (const x of [40, 45, 50, 55, 60]) {
    parts.push(...checkout(x));
    lights.push(glowing(only(block(x + 0.2, x + 1.4, 8.3, 9.2, -36.2, -36, 0xffffff), 'front'), [2.1, 1.9, 1.4]));
  }

  // 門口：深色的地墊、分開進出的不鏽鋼護欄、查會員卡的台子、門上的風簾機。
  for (const [left, right] of [[20, 28.8], [33.2, 42]] as const) {
    parts.push(
      plain(only(block(left, right, 0.05, 0.1, -11, -3.2, 0x44433f), 'up')),
      item(left - 0.4, right + 0.4, 12, 13.3, -4, -3, 0xb9bcb8),
    );
  }
  for (const x of [29.9, 32.1]) {
    parts.push(
      ...[1.6, 3.2].map((y) => item(x - 0.08, x + 0.08, y, y + 0.16, -15, -4, 0xaeb2b2)),
      ...[-4, -9.5, -14.8].map((z) => item(x - 0.09, x + 0.09, 0, 3.3, z - 0.18, z, 0xaeb2b2)),
    );
  }
  for (const [x, z] of [[27.6, -13], [34.8, -14]] as const) {
    parts.push(item(x - 0.8, x + 0.8, 0, 3.4, z - 1.2, z, TEAL), item(x - 0.95, x + 0.95, 3.4, 3.55, z - 1.4, z + 0.15, CREAM));
  }
  for (const [x, z] of [[31, -16.4], [44.6, -17], [16, -11.6], [50.6, -21]] as const) {
    parts.push(...island(x, z, detail, rng));
  }
  parts.push(...([[22, -22], [18.4, -48], [42, -26], [55, -31]] as const).flatMap(([x, z]) => hangingSign(x, z)));

  // 近的人細一點，遠的省一點。
  parts.push(
    ...person(26.4, -11.6, 0.5, [TEAL, 0x22252a, 0xa87c5e], detail),
    ...person(22.6, -17, Math.PI + 0.1, [0x5e2a27, 0x2a313c, 0xb78d6e], detail, 0xa3845a),
  );
  if (detail === 'high') {
    parts.push(
      ...person(36.4, -12.8, -0.4, [TEAL, 0x2a2927, 0x7d563f], detail),
      ...person(38.6, -19, -0.2, [0x4d5546, 0x2c3034, 0xb78d6e], detail, 0xc9c8c0),
      ...person(18.6, -34, 0.3, [0x3a4f62, 0x37332d, 0x8d6249], 'low', 0x7c382c),
      ...person(22.8, -50, Math.PI, [0x9d9686, 0x252d38, 0xb78d6e], 'low'),
      ...person(42.4, -31, Math.PI - 0.3, [0x2d435a, 0x282624, 0xb0866a], 'low', 0xa3845a),
      ...person(47.6, -34, Math.PI, [0x7a756b, 0x2a313c, 0x8d6249], 'low'),
      ...person(41.7, -37.6, 1.4, [TEAL, 0x22252a, 0xa87c5e], 'low'),
    );
  }

  // 推車的小門後面：放推車與空棧板的地方，只有一盞燈。
  const cartRoom = roomShell({ x0: -4, x1: 8.8, frontZ: -3.2, backZ: -14, ceiling: 11, floorColor: 0x77746b, wallColor: 0xa8a496, ceilingColor: 0x8d8a80 });
  cartRoom.push(...[-1.8, 2.4, 6.6].flatMap((x) => LEVELS.slice(0, 2).flatMap((y) => pallet([x - 1.9, -13.6], [x + 1.9, -13.6], y, detail, rng))));
  lights.push(...lightRoom(cartRoom, [0.62, 0.59, 0.5], -14), fluorescent(4, 10.4, -8, 4, [2, 1.95, 1.75]));
  return [...lightRoom(parts, [1.13, 1.08, 0.97], backZ), ...lights];
}

// ── 輪胎中心 ─────────────────────────────────────────────────────────────

/**
 * 一個立著的輪胎：胎面、胎壁與中間的鋁圈（不給 rim 就只有胎）；底在 y，正面朝 +Z，再繞直立軸轉 turn。
 * 展示間裡與店門口的輪胎架都用它。
 */
export function tire(x: number, y: number, z: number, turn: number, detail: VehicleDetail, rim?: number): BufferGeometry[] {
  const [radius, segments] = [1.12, detail === 'low' ? 8 : 14];
  const outline = detail === 'low' ? [[0.7, -0.34], [radius, -0.32], [radius, 0.32], [0.7, 0.34]] : [[0.7, -0.3], [0.98, -0.39], [radius, -0.27], [radius, 0.27], [0.98, 0.39], [0.7, 0.3]];
  const parts: BufferGeometry[] = [
    tinted(new LatheGeometry(outline.map(([r, out]) => new Vector2(r, out)), segments).rotateX(Math.PI / 2), 0x2a2a2b),
    tinted(new CircleGeometry(0.72, segments).translate(0, 0, 0.06), 0x161719),
  ];
  if (rim !== undefined) {
    const spokes = [0, 1, 2, 3, 4].map((index) =>
      [[-0.1, 0.1], [0.1, 0.1], [0.2, 0.62], [-0.2, 0.62]].map(([px = 0, py = 0]) => new Vector3(px, py, 0.24).applyAxisAngle(new Vector3(0, 0, 1), index * 1.2566)),
    );
    parts.push(
      tinted(new RingGeometry(0.58, 0.73, segments).translate(0, 0, 0.29), shade(rim, 1.1)),
      tinted(new CircleGeometry(0.19, 6).translate(0, 0, 0.27), rim),
      polygons(spokes, rim),
    );
  }
  return parts.map((part) => part.rotateY(turn).translate(x, y + radius, z));
}

/** 架上一排直立的輪胎，胎面朝外：一個一個的半圓柱，有的貼著標籤。 */
function treads(x0: number, x1: number, y: number, z: number, detail: VehicleDetail, rng: Rng): BufferGeometry {
  const [pitch, radius] = [detail === 'low' ? 2.5 : 0.83, 1.12];
  const faces: Vector3[][] = [];
  const colors: number[] = [];
  const strip = (left: number, right: number, from: number, to: number, out: number, color: number): void => {
    const at = (x: number, angle: number): Vector3 => new Vector3(x, y + radius + (radius + out) * Math.sin(angle), z + (radius + out) * Math.cos(angle));
    faces.push([at(left, from), at(right, from), at(right, to), at(left, to)]);
    colors.push(color);
  };
  for (let x = x0; x + pitch <= x1; x += pitch) {
    const tone = shade(0x2c2c2d, 0.8 + 0.35 * rng());
    for (const angle of [-1.4, -0.7, 0, 0.7]) {
      strip(x + 0.05, x + pitch - 0.05, angle, angle + 0.7, 0, tone);
    }
    if (detail === 'high' && rng() < 0.55) {
      const low = 0.1 + 0.4 * rng();
      strip(x + 0.24, x + 0.56, low, low + 0.34, 0.03, pick(rng, [0xd9d4c6, ORANGE, 0xd9d4c6, 0xc9b03a], 0xd9d4c6));
    }
  }
  return plain(polygons(faces, colors));
}

/** 輪胎中心的展示間：後牆三層輪胎架、櫥窗後面一座一座的展示、右邊的服務台。 */
export function tireInterior(detail: VehicleDetail): BufferGeometry[] {
  const rng = createRng(GOODS_SEED + 12);
  const [x0, x1, backZ] = [-60, -24, -19];
  const parts = roomShell({ x0, x1, frontZ: -2.6, backZ, ceiling: 10.7, floorColor: 0xa8a498, wallColor: 0xd6d1c3, ceilingColor: 0xcfccc1 });
  const rackEnd = -37.4;
  parts.push(
    face(x0, x1, 9, 10.1, backZ + 0.05, TEAL),
    face(x0, x1, 8.8, 9, backZ + 0.07, ORANGE),
    face(x0, rackEnd, 0, 8.6, backZ + 0.05, 0x6f6d67),
    ...[x0 + 0.6, -52.8, -45.2, rackEnd].map((x) => item(x - 0.12, x + 0.12, 0, 8.5, backZ, backZ + 2.3, ORANGE)),
  );
  // 上面兩層胎面朝外，最下面一層是裝好鋁圈的。
  for (const y of [0.5, 3.2, 5.9]) {
    parts.push(item(x0 + 0.5, rackEnd, y - 0.2, y, backZ, backZ + 2.2, ORANGE));
    if (y > 1 || detail === 'low') {
      parts.push(treads(x0 + 0.9, rackEnd - 0.2, y, backZ + 1.1, detail, rng));
    } else {
      for (let x = x0 + 1.95; x < rackEnd - 0.8; x += 2.42) {
        parts.push(...tire(x, y, backZ + 1.9, 0, 'low', pick(rng, [0x9a9d9f, 0x55585b, 0xb4b6b7], 0x9a9d9f)).map(plain));
      }
    }
  }
  // 櫥窗後面：低的展示台上，立著的整組輪圈與疊起來的輪胎。
  parts.push(item(x0 + 0.8, -37, 0, 0.7, -7.4, -3.6, 0x343a3c), item(x0 + 0.8, -37, 0.7, 0.76, -7.4, -3.55, ORANGE));
  for (const [x, turn] of [[-56.8, 0.35], [-47.4, -0.3]] as const) {
    parts.push(...tire(x, 0.78, -5, turn, detail, 0xb0b3b5).map(plain));
  }
  for (const x of detail === 'low' ? [] : [-52, -42.4]) {
    parts.push(...tire(x + 6.2, 0.78, -6.5, 0.35, 'low').map(plain));
    for (let layer = 0; layer < 4; layer += 1) {
      parts.push(plain(tinted(new CylinderGeometry(1.1, 1.1, 0.66, 12).translate(x, 1.12 + layer * 0.72, -5.4), layer % 2 === 0 ? 0x2c2c2d : 0x232324)));
    }
    parts.push(...tire(x, 3.7, -5.4, -0.3, detail, 0x8d9092).map(plain));
  }
  // 服務台、螢幕與等的人。
  parts.push(
    item(-35, -25.5, 0, 3.4, -14.5, -12, TEAL),
    item(-35.2, -25.3, 3.4, 3.6, -14.7, -11.8, CREAM),
    face(-35, -25.5, 0.6, 0.8, -11.95, ORANGE),
    ...[-33, -28.4].map((x) => item(x - 0.8, x + 0.8, 3.7, 4.8, -13.6, -13.4, 0x26292b)),
    ...person(-37.4, -9.6, 2.4, [0x5d4a3a, 0x2c3440, 0x8d6249], detail),
    ...(detail === 'low' ? [] : person(-30.6, -15.6, 0, [TEAL, 0x22252a, 0xb78d6e], 'low')),
  );
  const lights = [-5.5, -10.5, -15.5].flatMap((z) => [-54, -45.5, -37, -28.5].map((x) => fluorescent(x, 10.2, z, 5, [2.6, 2.55, 2.35])));
  lights.push(...poster(-33.6, 5, backZ + 0.2, 2.3, [0xeee6d2, 0xc8641c, 0x1f8f8a], 0.2), ...poster(-29, 5, backZ + 0.2, 2.3, [0x1f8f8a, 0xf2ead6, 0xe8822a], 0.62));
  return [...lightRoom(parts, [1.45, 1.4, 1.26], backZ), ...lights];
}
