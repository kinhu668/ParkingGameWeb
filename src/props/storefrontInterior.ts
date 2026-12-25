// 1-1 那一排店面（storefront.ts）的店內：超市的貨架與結帳台、五金行的櫥窗、洗衣店的機器、咖啡館的吧台。
// 零件與材質在 interiorKit.ts；座標與 storefront.ts 相同。
import { CircleGeometry, CylinderGeometry, RingGeometry, type BufferGeometry } from 'three';
import { createRng, type Rng } from '../core/rng';
import type { VehicleDetail } from '../render/quality';
import {
  face,
  fluorescent,
  glowing,
  GOODS_SEED,
  GROCERY,
  item,
  lightRoom,
  PAINT,
  PEGBOARD,
  pick,
  plain,
  PRODUCE,
  roomShell,
  SHELF_FT,
  stocked,
  STRIP_WIDTH_FT,
  type Rgb,
} from './interiorKit';
import { tinted } from './lotProps';
import { block, only } from './partShapes';

/** 一座雙面貨架：兩側與面向玻璃的端架都排滿貨，頂上一片層板。 */
function gondola(x: number, frontZ: number, backZ: number, offset: number): BufferGeometry[] {
  const half = 1.6;
  const base = 0.4;
  const top = base + 5 * SHELF_FT;
  return [
    stocked([x - half, frontZ], [x + half, frontZ], base, 5, GROCERY, offset),
    stocked([x - half, backZ], [x - half, frontZ], base, 5, GROCERY, offset + 0.31),
    stocked([x + half, frontZ], [x + half, backZ], base, 5, GROCERY, offset + 0.67),
    item(x - half, x + half, 0, base, backZ, frontZ, 0x4a443c),
    item(x - half - 0.06, x + half + 0.06, top, top + 0.12, backZ, frontZ + 0.06, 0xcfc8b8),
  ];
}

/** 超市：橫的幾排燈管、九座貨架、結帳台、靠窗的蔬果與特價堆、沿後牆的冷藏櫃。 */
export function marketInterior(detail: VehicleDetail): BufferGeometry[] {
  const rng = createRng(GOODS_SEED + 1);
  const [half, backZ] = [33.6, -40];
  const parts = roomShell({
    x0: -half,
    x1: half,
    frontZ: -2.6,
    backZ,
    ceiling: 11.4,
    floorColor: 0xc0b096,
    wallColor: 0xe0d2b4,
    ceilingColor: 0xb9ac94,
  });
  const lights: BufferGeometry[] = [];
  const warm: Rgb = [2.9, 2.05, 1.05];
  for (let z = -5; z > backZ + 2; z -= 6) {
    if (detail === 'low') {
      lights.push(fluorescent(0, 10.2, z, 62, warm));
    } else {
      for (let x = -30; x <= 30; x += 6) {
        lights.push(fluorescent(x, 10.2, z, 4.6, warm));
      }
    }
  }
  for (let x = -30; x <= 30; x += 7.5) {
    parts.push(...gondola(x, -15, -35, rng()));
    // 走道上方的吊牌：色塊，沒有字。
    parts.push(face(x + 2.4, x + 5.1, 7.6, 8.5, -16, 0x8c2620), face(x + 2.7, x + 4.8, 7.95, 8.1, -15.98, 0xf0e6d0));
  }
  // 後牆：冷藏櫃與上方的色帶。
  parts.push(
    stocked([-half, backZ + 1.6], [half, backZ + 1.6], 0.5, 5, GROCERY, 0.4),
    face(-half, half, 0, 0.5, backZ + 1.6, 0x3a3631),
    face(-half, half, 6.25, 7.4, backZ + 1.65, 0x8c2620),
    face(-half, half, 6.4, 6.52, backZ + 1.67, 0xe8dcc0),
    item(-half, half, 7.4, 7.5, backZ, backZ + 1.65, 0xcfc4ac),
  );
  // 結帳台：檯面、輸送帶、收銀機、亮著的號碼燈箱。
  for (const x of [-26, -12.5, -8, -3.5, 1, 25]) {
    parts.push(
      item(x - 1, x + 1, 0, 2.9, -13.2, -6.8, 0x7a4632),
      item(x - 1.1, x + 1.1, 2.9, 3.05, -13.3, -6.7, 0x2c2a28),
      item(x - 0.4, x + 0.8, 3.05, 4.2, -12, -11.2, 0x3a3733),
      face(x + 0.74, x + 0.86, 2.9, 7.2, -12.4, 0xb8b2a4),
    );
    lights.push(glowing(only(block(x + 0.4, x + 1.25, 7.1, 7.85, -12.5, -12.3, 0xffffff), 'front'), [1.9, 1.5, 0.85]));
  }
  // 靠窗：蔬果的斜台與兩階的特價堆，都裝在木箱裡。
  for (const [x, width, fresh] of [
    [-23.6, 4.8, false],
    [-11.8, 4.4, true],
    [-6.6, 4.8, true],
    [-1.2, 4.6, false],
    [3.6, 3.6, true],
    [22.6, 3.8, false],
    [28.4, 4.8, true],
  ] as const) {
    const [left, right] = [x - width / 2, x + width / 2];
    parts.push(item(left, right, 0, 1.25, -7.6, -4.4, 0x7a5c3c), face(left, right, 0.55, 0.62, -4.38, 0x4e3a26));
    if (fresh) {
      parts.push(
        stocked([left, -4.5], [right, -4.5], 1.25, 1, PRODUCE, rng() * (0.94 - width / STRIP_WIDTH_FT), 1),
        stocked([left, -5.5], [right, -5.5], 1.95, 1, PRODUCE, rng() * (0.94 - width / STRIP_WIDTH_FT), 1),
        item(left, right, 0, 2.65, -7.6, -6.5, 0x7a5c3c),
      );
    } else {
      parts.push(
        stocked([left, -4.7], [right, -4.7], 1.25, 1, GROCERY, rng()),
        stocked([left, -5.8], [right, -5.8], 2.4, 1, GROCERY + 3, rng()),
        item(left, right, 0, 2.38, -7.6, -4.72, 0x5a4632),
        item(left, right, 0, 3.5, -7.6, -5.82, 0x5a4632),
      );
    }
  }
  return [...lightRoom(parts, [1.35, 0.88, 0.44], backZ), ...lights];
}

/** 疊成山的油漆罐：下面多、上面少；只有朝外的半圈。 */
function paintCans(x: number, y: number, z: number, count: number, detail: VehicleDetail, rng: Rng): BufferGeometry[] {
  const cans: BufferGeometry[] = [];
  const segments = detail === 'low' ? 3 : 6;
  const ring = (radius: number, height: number): BufferGeometry =>
    new CylinderGeometry(radius, radius, height, segments, 1, true, -Math.PI / 2, Math.PI);
  for (let row = count; row > 0; row -= 1) {
    const base = y + (count - row) * 0.64;
    for (let index = 0; index < row; index += 1) {
      const cx = x + (index - (row - 1) / 2) * 0.62;
      const color = pick(rng, [0xb5382c, 0x2f5f8c, 0xd9a02c, 0x3f7a4a, 0xe8e4d8], 0xb5382c);
      cans.push(
        plain(tinted(ring(0.29, 0.6).translate(cx, base + 0.3, z), 0xbfbeb8)),
        plain(tinted(ring(0.3, 0.36).translate(cx, base + 0.3, z), color)),
      );
      if (detail === 'high') {
        cans.push(plain(tinted(new CircleGeometry(0.29, 8).rotateX(-Math.PI / 2).translate(cx, base + 0.6, z), 0xcfcec8)));
      }
    }
  }
  return cans;
}

/** 五金行：櫥窗台上的油漆罐與工具箱、吊著的鏟子與耙子、後面一排貨架與掛滿工具的牆。 */
export function hardwareInterior(windows: readonly (readonly [number, number])[], detail: VehicleDetail): BufferGeometry[] {
  const rng = createRng(GOODS_SEED + 2);
  const backZ = -20;
  const parts = roomShell({
    x0: -88,
    x1: -35.4,
    frontZ: -2.3,
    backZ,
    ceiling: 11.5,
    floorColor: 0x8a7558,
    wallColor: 0xa88f6a,
    ceilingColor: 0x5c5246,
  });
  const lights: BufferGeometry[] = [];
  for (const [left, right] of windows) {
    const middle = (left + right) / 2;
    parts.push(item(left, right, 1.9, 2.4, -4.9, -2.4, 0x7d6242));
    for (let x = left + 1.6; x < right - 1; x += 3.1) {
      if (rng() < 0.62) {
        parts.push(...paintCans(x, 2.4, -3.2 - rng() * 0.6, detail === 'low' ? 3 : 4, detail, rng));
      } else {
        const color = pick(rng, [0xa8281f, 0xd48a1e, 0x2f4f6e], 0xa8281f);
        parts.push(
          item(x - 0.95, x + 0.95, 2.4, 3.3, -3.75, -2.85, color),
          item(x - 0.75, x + 0.95, 3.3, 4, -3.8, -3, 0x4a4a48),
          item(x - 0.4, x + 0.4, 4.1, 4.22, -3.46, -3.34, 0x1f1f1f),
        );
      }
    }
    // 吊在橫桿上的長柄工具。
    parts.push(face(left + 0.3, right - 0.3, 9, 9.12, -3.7, 0x2a2826));
    for (let x = left + 1; x < right - 0.7; x += detail === 'low' ? 2.6 : 1.35) {
      const handle = 2.6 + rng() * 0.8;
      const head = pick(rng, [0x9ea2a4, 0xa8301f, 0x2f5a3c, 0xd0a030], 0x9ea2a4);
      parts.push(
        face(x - 0.07, x + 0.07, 9.05 - handle, 9.05, -3.7, 0xd2a868),
        face(x - 0.3 - 0.14 * rng(), x + 0.3 + 0.14 * rng(), 8.3 - handle, 9.1 - handle, -3.68, head),
      );
    }
    const offset = rng() * 0.3;
    parts.push(
      stocked([left - 1, -8.5], [right + 1, -8.5], 0.4, 2, PAINT, rng()),
      stocked([left - 1, -8.5], [right + 1, -8.5], 0.4 + 2 * SHELF_FT, 2, PAINT, rng()),
      stocked([left - 1, -8.5], [right + 1, -8.5], 0.4 + 4 * SHELF_FT, 1, PAINT, rng()),
      stocked([left - 1, backZ + 0.1], [right + 1, backZ + 0.1], 5.2, 2, PEGBOARD, offset),
      stocked([left - 1, backZ + 0.1], [right + 1, backZ + 0.1], 5.2 + 2 * SHELF_FT, 2, PEGBOARD, offset + 0.4),
    );
    for (const x of [left + 2.4, middle, right - 2.4]) {
      lights.push(fluorescent(x, 9.7, -6, 2, [2.4, 1.75, 0.95]));
    }
  }
  return [...lightRoom(parts, [1.05, 0.72, 0.4], backZ), ...lights];
}

/** 自助洗衣店：後牆上下兩排圓門、燈管、摺衣桌與一排塑膠椅。 */
export function laundryInterior(detail: VehicleDetail): BufferGeometry[] {
  const rng = createRng(GOODS_SEED + 4);
  const [x0, x1, z] = [35.6, 68.4, -13];
  const parts = roomShell({
    x0,
    x1,
    frontZ: -2.3,
    backZ: z - 1,
    ceiling: 10.6,
    floorColor: 0xa9b4b2,
    wallColor: 0xd6e2de,
    ceilingColor: 0xb9c4c2,
  });
  const segments = detail === 'low' ? 8 : 18;
  // 一排機器共用機身與控制面板，每台一扇圓門：金屬圈、深色玻璃、一點反光。
  for (const [y, height, radius] of [[0.4, 3.05, 0.84], [3.5, 3.05, 0.92]] as const) {
    parts.push(
      item(x0, x1, y, y + height, z - 0.8, z, 0xeef0ee),
      face(x0, x1, y + height * 0.85, y + height * 0.98, z + 0.03, 0x45525a),
    );
    for (let x = x0 + 1.6; x < x1 - 1; x += 2.42) {
      const middle = y + height * 0.45;
      parts.push(
        face(x + 1.18, x + 1.24, y, y + height, z + 0.04, 0x6c7678),
        face(x + 0.35, x + 0.8, y + height * 0.89, y + height * 0.95, z + 0.05, 0x9fd8cc),
        plain(tinted(new RingGeometry(radius * 0.68, radius, segments).translate(x, middle, z + 0.08), 0x9aa5a8)),
        plain(tinted(new CircleGeometry(radius * 0.7, segments).translate(x, middle, z + 0.06), 0x18242a)),
      );
      if (detail === 'high') {
        // 圓窗裡的衣服。
        const cloth = pick(rng, [0x5a7480, 0x8a5a54, 0x9a9484, 0x47566e], 0x5a7480);
        parts.push(plain(tinted(new CircleGeometry(radius * 0.42, 9).translate(x - radius * 0.1, middle - radius * 0.2, z + 0.09), cloth)));
      }
    }
  }
  parts.push(
    // 機器上方的色帶。
    face(x0, x1, 6.8, 7.7, z - 0.5, 0x2c8a92),
    item(42.5, 50.5, 2.75, 2.95, -8.7, -6.1, 0xf0ece0),
    item(43, 50, 0, 2.75, -7.5, -7.3, 0x8a9698),
  );
  for (let x = 52.4; x < 56.6; x += 1.9) {
    parts.push(
      item(x - 0.75, x + 0.75, 1.5, 1.64, -5.1, -3.7, 0xd9713a),
      item(x - 0.75, x + 0.75, 1.7, 3.2, -5.2, -5.05, 0xd9713a),
      face(x - 0.06, x + 0.06, 0, 1.5, -3.9, 0x8a9092),
    );
  }
  const lights = [-5, -8.5, -12].map((row) => fluorescent((x0 + x1) / 2, 10.1, row, x1 - x0 - 3, [1.85, 1.95, 1.9]));
  return [...lightRoom(parts, [0.86, 0.86, 0.74], z), ...lights];
}

/** 咖啡館：木牆裙、吧台與亮著的糕點櫃、背後的層架與菜單板、牆上的畫、靠窗的桌椅、一排吊燈。 */
export function cafeInterior(detail: VehicleDetail): BufferGeometry[] {
  const rng = createRng(GOODS_SEED + 3);
  const [x0, x1, backZ] = [69.8, 102.4, -14];
  const segments = detail === 'low' ? 6 : 12;
  const parts = roomShell({
    x0,
    x1,
    frontZ: -2.3,
    backZ,
    ceiling: 10.8,
    floorColor: 0x8a6240,
    wallColor: 0xe0c090,
    ceilingColor: 0x6a5440,
  });
  parts.push(
    // 牆裙：一片一片的木板。
    face(x0, x1, 0, 3.6, backZ + 0.05, 0x8a5a34),
    face(x0, x1, 3.6, 3.75, backZ + 0.1, 0x5a3820),
    item(83, 101.5, 0, 3.3, -10.7, -8.5, 0x2f5470),
    item(82.8, 101.7, 3.3, 3.5, -10.9, -8.3, 0xd2a56c),
    // 層架上的杯子與瓶子。
    stocked([84.5, backZ + 0.9], [101, backZ + 0.9], 3.8, 1, GROCERY + 4, 0.2),
    stocked([84.5, backZ + 0.9], [101, backZ + 0.9], 5.1, 1, GROCERY + 1, 0.6),
    face(84.5, 101, 3.7, 3.8, backZ + 0.92, 0x5a3820),
    // 咖啡機。
    item(88.6, 91.2, 3.5, 4.9, -10.4, -9.2, 0xc9cccc),
    item(88.8, 91, 4.9, 5.2, -10.4, -9.2, 0x8f2a20),
  );
  for (let x = x0 + 1.5; x < x1; x += 1.5) {
    parts.push(face(x, x + 0.06, 0, 3.6, backZ + 0.07, 0x5a3820));
  }
  // 菜單板：深色板子上一行一行淺色的線。
  for (const x of [86.6, 91.2, 95.8]) {
    parts.push(face(x - 2, x + 2, 6.7, 9, backZ + 0.6, 0x26241f));
    for (let line = 0; line < 5; line += 1) {
      parts.push(face(x - 1.7, x - 0.2 + 1.4 * rng(), 7 + line * 0.38, 7.12 + line * 0.38, backZ + 0.62, 0xe6dcc2));
    }
  }
  // 左邊牆上的畫：深色的框、兩塊顏色。
  for (const [x, width, sky, land] of [[72.4, 2.2, 0x7fa6b8, 0x4f6a3c], [76, 2.8, 0xd9b05a, 0x9a4a2c], [79.8, 2, 0xc9c2ac, 0x2f5470]] as const) {
    parts.push(
      face(x - width / 2, x + width / 2, 5, 5 + width * 0.8, backZ + 0.08, 0x2a1c12),
      face(x - width / 2 + 0.15, x + width / 2 - 0.15, 5.15, 4.85 + width * 0.8, backZ + 0.1, sky),
      face(x - width / 2 + 0.15, x + width / 2 - 0.15, 5.15, 5.1 + width * 0.35, backZ + 0.12, land),
    );
  }
  for (const x of [73.6, 79.4, 92.4, 98.6]) {
    parts.push(
      plain(tinted(new CylinderGeometry(1.15, 1.15, 0.12, segments + 4).translate(x, 2.56, -4.6), 0xc99a60)),
      face(x - 0.1, x + 0.1, 0, 2.5, -4.6, 0x2a2622),
    );
    for (const side of [-1, 1]) {
      const seat = x + side * 1.9;
      const back = seat + side * 0.55;
      parts.push(
        item(seat - 0.6, seat + 0.6, 1.5, 1.62, -5.2, -4, 0x6a4326),
        item(back - 0.06, back + 0.06, 1.6, 3.2, -5.2, -4, 0x6a4326),
      );
      if (detail === 'high') {
        parts.push(face(seat - 0.45, seat - 0.35, 0, 1.5, -4.1, 0x3a2a1c), face(seat + 0.35, seat + 0.45, 0, 1.5, -4.1, 0x3a2a1c));
      }
    }
  }
  // 糕點櫃：亮著燈的玻璃櫃，兩層點心。
  const lights: BufferGeometry[] = [glowing(only(block(93.3, 99.5, 4.85, 4.95, -8.5, -8.3, 0xffffff), 'front'), [3, 2.1, 1])];
  for (const y of [3.6, 4.24]) {
    for (let x = 93.5; x < 99.2; x += 0.66) {
      lights.push(face(x, x + 0.5, y + 0.05, y + 0.26 + 0.14 * rng(), -8.32, pick(rng, [0xd9a45a, 0x8a4f26, 0xe8d2a4, 0xb5553a, 0xc98a3c], 0xd9a45a)));
    }
    lights.push(face(93.3, 99.5, y, y + 0.05, -8.31, 0xb9a88a));
  }
  parts.push(item(93.3, 99.5, 3.5, 4.86, -9.6, -8.36, 0x6b4a2c));
  for (let x = 72.5; x < 101.5; x += 4.1) {
    parts.push(
      face(x - 0.025, x + 0.025, 8, 10.8, -4.8, 0x1d1a17),
      plain(tinted(new CylinderGeometry(0.1, 0.66, 0.66, segments, 1, true).translate(x, 7.8, -4.8), 0x2a5a7c)),
    );
    lights.push(glowing(new CylinderGeometry(0.3, 0.34, 0.24, segments, 1, true).translate(x, 7.42, -4.8), [4, 2.7, 1.2]));
  }
  return [...lightRoom(parts, [1.15, 0.72, 0.36], backZ), ...lights];
}
