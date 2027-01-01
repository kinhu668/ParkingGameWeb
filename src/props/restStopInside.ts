// 5-7 休息站屋裡：左邊是餐廳（廚房的櫃檯、一排菜單燈箱、食券機、桌椅、窗邊的長桌），中間是大門，右邊是売店。
// 都是自己發光的（店裡比外面亮得多），隔著玻璃看得到前後的視差。這裡的 y = 0 是屋裡的地板。
import type { BufferGeometry } from 'three';
import { evenly, patch } from './hinodeMartKit';
import { figure, type Person } from './hinodeMartPeople';
import { DRINKS, SHELVES, type Row } from './hinodeMartGoods';
import { header } from './hinodeMartPrints';
import { stock, type Room } from './hinodeMartRoom';
import { petBottle } from './hinodeMartSigns';
import { dot, face, glowing, item, lightRoom, plain, turned, type Rgb } from './interiorKit';
import { flat, type SignPainter } from './japanSigns';
import { dim, placed, type Build } from './neonKit';
import { block, only, shade } from './partShapes';
import { FLOOR, ROOMS } from './restStopKit';
import { bayPoster, counterSign, floorOf, giftBanner, gifts, GIFTS, mealPoster, MENU_BOARDS, ticketMachine, weather } from './restStopMenus';

const { hall: HALL, shop: SHOP, front: FRONT } = ROOMS;
const CEILING = ROOMS.ceiling - FLOOR;
const [WOOD, CREAM, STEEL, DARK, SEAT] = [0xb07d48, 0xefe2c6, 0xb9bdbd, 0x3a3532, 0xa8402c];
/** 餐廳是暖的、売店白一點。 */
const WARM: Rgb = [1.16, 0.99, 0.77];
const NEUTRAL: Rgb = [1.17, 1.12, 1];

/** 貼一塊畫在屋裡。 */
function hang({ faces }: Room, size: readonly [number, number], at: readonly [number, number, number], paint: SignPainter, glow: number, px: number, facing = 180): void {
  faces.push({ size, shape: flat(size, at, facing), paint, glow, always: true, px });
}

/** 房間：畫的地板、天花板與一排一排的燈、後牆與兩側的牆。 */
function room(side: Room, { x0, x1, back }: typeof HALL | typeof SHOP, wall: number, lamps: readonly number[], light: Rgb, floor: SignPainter): void {
  const { solid, lamps: glow, faces } = side;
  solid.push(
    plain(only(block(x0, x1, CEILING, CEILING + 0.1, back, FRONT, 0xefe8da), 'down')),
    plain(only(block(x0, x1, 0, CEILING, back - 0.1, back, wall), 'front')),
    plain(only(block(x0 - 0.1, x0, 0, CEILING, back, FRONT, wall), 'right')),
    plain(only(block(x1, x1 + 0.1, 0, CEILING, back, FRONT, wall), 'left')),
  );
  const size = [x1 - x0, FRONT - back] as const;
  faces.push({ size, shape: flat(size, [(x0 + x1) / 2, 0, (FRONT + back) / 2], 180, -90), paint: floor, glow: 0.92, always: true, px: 13 });
  for (const z of lamps) {
    for (const x of evenly(x0 + 1.4, x1 - 1.4, 5.2).slice(0, -1)) {
      solid.push(plain(only(block(x + 0.3, x + 4.7, CEILING - 0.08, CEILING, z - 0.62, z + 0.62, 0xd8d2c4), 'down', 'front')));
      glow.push(glowing(only(block(x + 0.42, x + 4.58, CEILING - 0.13, CEILING - 0.08, z - 0.5, z + 0.5, 0xffffff), 'down', 'front'), light));
    }
  }
}

// ── 餐廳 ─────────────────────────────────────────────────────────────────

const HALL_LAMPS = [-3.6, -9.4, -15.2] as const;
const TABLES = { xs: [-8.6, -2.6, 3.4, 9.4], zs: [-7.4, -12.6] } as const;
/** 廚房的櫃檯：左右、檯面的前後緣與高度。 */
const DESK = { x0: -12.4, x1: 9.6, front: -17.2, back: -19, top: 3.3 } as const;

function kitchen(side: Room): void {
  const { solid, lamps, detail } = side;
  const { x0, x1, front, back, top } = DESK;
  const wall = HALL.back;
  solid.push(
    // 櫃檯：木板的正面、石頭的檯面、放托盤的軌道。
    item(x0, x1, 0, top - 0.14, back, front, WOOD), item(x0, x1 + 0.1, top - 0.14, top, back, front + 0.2, 0xe2dccd), item(x0, x1, 0, 0.35, back, front + 0.04, DARK),
    item(x0 + 0.3, x1 - 0.3, 2.68, 2.76, front + 0.2, front + 1.1, STEEL),
    // 後面的不鏽鋼牆、抽油煙罩、層架、冰箱。
    plain(only(block(x0, x1, 0, CEILING, wall, wall + 0.1, 0xc2c6c4), 'front')),
    item(-10.8, 1.4, 6.3, 7.9, wall + 0.1, wall + 3.1, 0xa9aeae), item(-11, 8.6, 0, 3.05, wall + 0.1, wall + 2.4, 0x9fa5a5),
    item(5.6, 9.4, 0, 6.7, wall + 0.1, wall + 2.7, 0xb4b9b8), face(7.46, 7.52, 0.4, 6.5, wall + 2.72, 0x7c8282), item(1.8, 5.2, 5.2, 5.3, wall + 0.1, wall + 1.3, STEEL),
    // 菜單後面的樑與掛著菜單的框。
    item(x0, x1 + 0.6, 6.5, CEILING, front - 0.5, front - 0.2, 0x4a3324),
  );
  for (const x of evenly(x0 + 0.6, x1 - 0.6, 1.5)) {
    solid.push(face(x - 0.03, x + 0.03, 0.4, top - 0.2, front + 0.015, shade(WOOD, 0.72)));
  }
  const rounds = detail === 'low' ? 6 : 12;
  const pots = [[-9.4, 0.55, 0.9, 0x8f9597], [-7.8, 0.62, 1.2, 0xa4a9aa], [-3.2, 0.7, 0.55, 0x2c2e30], [-1.2, 0.5, 0.8, 0x8f9597], [2.6, 0.4, 0.7, 0xd8d2c0]] as const;
  for (const [x, r, tall, color] of pots) {
    solid.push(plain(turned([[r, 3.05], [r, 3.05 + tall], [r * 0.94, 3.05 + tall], [0.02, 3.1 + tall]], x, wall + 1.3, color, rounds)));
  }
  // 層架上與檯面上疊著的碗盤。
  for (const [index, x] of evenly(2.1, 5, 0.72).entries()) {
    const rim = 5.42 + 0.1 * (index % 3);
    solid.push(plain(turned([[0.2, 5.3], [0.3, rim], [0.02, rim + 0.02]], x, wall + 0.8, [0xf4f0e6, 0x2f4a78, 0xb4261a][index % 3] ?? CREAM, rounds)));
  }
  for (const [x, tall] of [[7.4, 0.9], [8.1, 0.7], [-11.6, 0.8]] as const) {
    solid.push(plain(turned([[0.26, top], [0.3, top + tall], [0.02, top + tall + 0.02]], x, back + 0.8, 0xf0ece0, rounds)));
  }
  lamps.push(glowing(only(block(-10.4, 1, 6.24, 6.3, wall + 0.8, wall + 2.4, 0xffffff), 'down', 'front'), [2, 1.9, 1.6]));

  // 五塊菜單燈箱，稍微往前傾；底下三塊小吊牌。
  const pitch = (x1 - x0 + 0.4) / MENU_BOARDS.length;
  MENU_BOARDS.forEach((paint, index) => {
    const x = x0 + (index + 0.5) * pitch;
    side.faces.push({ size: [4.2, 2.75], shape: flat([pitch - 0.24, 2.7], [x, 8.35, front + 0.06], 180, 5), paint, glow: 1.12, always: true, px: 66 });
    solid.push(item(x - pitch / 2 + 0.04, x + pitch / 2 - 0.04, 6.9, 9.8, front - 0.2, front - 0.14, 0x2c2420));
  });
  for (const [x, paint] of COUNTER_SIGNS) {
    hang(side, [2.6, 0.62], [x, 6.42, front + 0.1], paint, 1.05, 56);
  }
}
const COUNTER_SIGNS = [[-9.2, counterSign('ご注文', '#b4261a')], [-1.4, counterSign('受取口', '#2a5a3a')], [6.6, counterSign('返却口', '#2f4a78')]] as const;

/** 一張四人桌與椅子；有人坐或剛吃完的桌上有托盤與碗。 */
function table({ solid, detail }: Room, x: number, z: number, meal: boolean): void {
  const [half, deep] = [1.95, 1.25];
  solid.push(item(x - half, x + half, 2.32, 2.45, z - deep, z + deep, 0xd9b37c), item(x - 0.14, x + 0.14, 0.1, 2.32, z - 0.14, z + 0.14, 0x4c4a47));
  for (const dx of [-1, 1]) {
    for (const dz of [-1, 1]) {
      const [cx, cz] = [x + dx * 0.95, z + dz * 1.75];
      solid.push(item(cx - 0.62, cx + 0.62, 1.38, 1.52, cz - 0.6, cz + 0.6, SEAT));
      const back = cz + dz * 0.6;
      solid.push(item(cx - 0.6, cx + 0.6, 1.9, 2.95, Math.min(back, back - dz * 0.1), Math.max(back, back - dz * 0.1), shade(SEAT, 0.88)));
      if (detail === 'high') {
        solid.push(...[-0.54, 0.54].flatMap((leg) => [-0.52, 0.52].map((far) => item(cx + leg - 0.05, cx + leg + 0.05, 0, 1.38, cz + far - 0.05, cz + far + 0.05, 0x5c5a56))));
      }
    }
  }
  solid.push(item(x - 0.22, x + 0.22, 2.45, 2.95, z - 0.14, z + 0.14, 0x7a2418));
  if (meal) {
    const rounds = detail === 'low' ? 6 : 12;
    for (const [dx, dz, bowl, soup] of [[-0.95, 0.55, 0xb4261a, 0xa8602a], [0.95, -0.55, 0xf4f0e6, 0x8a4a16]] as const) {
      solid.push(
        item(x + dx - 0.72, x + dx + 0.72, 2.45, 2.5, z + dz - 0.5, z + dz + 0.5, 0x2c1c14),
        plain(turned([[0.18, 2.5], [0.36, 2.72], [0.36, 2.74]], x + dx - 0.12, z + dz, bowl, rounds)),
        dot(0, 0, 0, 0.34, soup, rounds).rotateX(-Math.PI / 2).translate(x + dx - 0.12, 2.71, z + dz),
      );
    }
  }
}

/** 餐廳的其他東西：桌椅、吊燈、窗邊的長桌、食券機、牆上的電視與海報。 */
function hallThings(side: Room): void {
  const { solid, lamps, detail } = side;
  const rounds = detail === 'low' ? 8 : 16;
  TABLES.zs.forEach((z, row) => TABLES.xs.forEach((x, column) => {
    table(side, x, z, (row * 2 + column) % 3 === 0);
    // 桌子上面的吊燈：深色的罩子，底下一圈暖光。
    solid.push(plain(turned([[0.72, 6.7], [0.5, 7.1], [0.12, 7.36], [0.05, CEILING]], x, z, 0x3a2a20, rounds)));
    lamps.push(glowing(dot(0, 0, 0, 0.66, 0xffffff, rounds).rotateX(Math.PI / 2).translate(x, 6.72, z), [2.3, 1.75, 0.95]));
  }));
  // 窗邊的長桌與高腳椅。
  solid.push(item(-12.4, -4.6, 3.2, 3.36, -3.1, -1.7, 0xc89a60), ...[-12.2, -8.5, -4.8].map((x) => item(x - 0.08, x + 0.08, 0, 3.2, -2.9, -2.7, 0x4c4a47)));
  for (const x of [-11.4, -9.5, -7.6, -5.7]) {
    solid.push(plain(turned([[0.46, 2.18], [0.5, 2.3], [0.02, 2.34]], x, -4, SEAT, rounds)), item(x - 0.06, x + 0.06, 0, 2.18, -4.06, -3.94, STEEL));
  }

  // 食券機三台：最先要去的地方；上面一塊牌子。
  solid.push(plain(only(block(9.9, HALL.x1, 0, CEILING, -19.4, -19.3, CREAM), 'front')), item(9.9, HALL.x1, 0, 3.1, -19.3, -19.2, 0xa87444));
  for (const x of [11.9, 14.3, 16.7]) {
    solid.push(item(x - 1.12, x + 1.12, 0, 5.9, -19.2, -17.3, 0xcfcdc4));
    hang(side, [2.1, 5.4], [x, 3.05, -17.26], ticketMachine, 1.08, 62);
  }
  hang(side, [6.4, 1.1], [14.3, 7.1, -18.6], ticketSign, 1.15, 40);
  solid.push(item(11, 17.6, 6.5, 7.7, -19.2, -18.7, 0x6a1f14));

  // 正對大門的牆：電視、觀光海報；兩側的牆上也有海報。
  solid.push(item(19.2, 24.2, 5.5, 8.5, -19.2, -18.95, 0x16181a));
  hang(side, [4.8, 2.8], [21.7, 7, -18.92], weather, 1.1, 50);
  hang(side, [2, 2.8], [20.4, 3.4, -19.1], bayPoster, 0.95, 50);
  hang(side, [2, 2.8], [23, 3.4, -19.1], mealPoster, 0.95, 50);
  for (const z of [-6.4, -11]) {
    hang(side, [2, 2.8], [HALL.x0 + 0.03, 5.6, z], z < -8 ? bayPoster : mealPoster, 0.9, 50, 90);
  }
}
const ticketSign = header('#c8321e', '#fff3d2', '食券をお求めください');

// ── 売店 ─────────────────────────────────────────────────────────────────

const [drinksHeader, giftHeader] = [header('#1f5aa8', '#ffffff', 'お飲みもの', petBottle), header('#2f7a4a', '#ffffff', 'お菓子・軽食')];

/** 一座階梯式的土產檯：一階一階的禮盒，正面看得到包裝，頂面是盒子的顏色。 */
function giftStand(side: Room, [x0, x1]: readonly [number, number], front: number, shift: number): void {
  const { solid, faces } = side;
  const tones = [0xa8281c, 0xe8e0cc, 0x2f5a3a, 0xe8b03a, 0x2f3f78, 0xf2d8dc];
  solid.push(item(x0 - 0.1, x1 + 0.1, 0, 0.5, front - 4, front, DARK));
  const [wide, high] = [GIFTS.wide * GIFTS.columns, GIFTS.high * GIFTS.rows];
  const shapes: BufferGeometry[] = [];
  for (let level = 0; level < 4; level += 1) {
    const [z, y0, y1] = [front - level * 0.95, 0.5, 1.3 + level * 0.78];
    for (let x = x0, box = 0; x < x1 - 0.05; x += wide, box += 1) {
      const right = Math.min(x + wide, x1);
      const [u, v] = [(shift + level * 0.25 + box * 0.5) % 1, 1];
      // 每一階上面疊著兩層盒子，後一階比前一階高。
      const base = level === 0 ? y0 : y1 - high;
      shapes.push(patch([[x, base, z], [right, base, z], [right, y1, z], [x, y1, z]], [u, u + (right - x) / wide], [0, v]));
      solid.push(item(x, right, y1, y1 + 0.02, z - 0.95, z, tones[(level * 2 + box + Math.round(shift * 4)) % tones.length] ?? CREAM));
    }
  }
  for (const shape of shapes) {
    // 貼圖一格的寬度就是四盒：超過 1 的那一截另外切開。
    faces.push({ size: [wide, high], shape: wrapped(shape), paint: gifts, glow: 1.02, always: true, px: 50 });
  }
}
/** 貼圖座標超過 1 的折回來：整塊往左挪一格。 */
function wrapped(shape: BufferGeometry): BufferGeometry {
  const uv = shape.getAttribute('uv');
  const most = Math.max(uv.getX(0), uv.getX(1));
  for (let index = 0; most > 1 && index < uv.count; index += 1) {
    uv.setX(index, uv.getX(index) - (most - 1));
  }
  return shape;
}

function shelves(side: Room, rows: readonly Row[], [x0, x1]: readonly [number, number], z: number, [y0, y1]: readonly [number, number], glow: number, shift: number): void {
  const total = rows.reduce((sum, { high }) => sum + high, 0);
  let y = y0;
  for (const [level, row] of rows.entries()) {
    const tall = (row.high * (y1 - y0)) / total;
    stock(side, row, [x0, z], [x1, z], y, { glow: glow * (0.9 + 0.03 * level), tall, from: (shift + level * 0.21) % 0.8 });
    y += tall;
  }
}

function shop(side: Room): void {
  const { solid, lamps } = side;
  giftStand(side, [26.4, 33.3], -2.6, 0);
  // 中間一排零食，後牆整面的飲料冰箱。
  solid.push(item(26.2, 33.8, 0, 0.35, -11.6, -10.1, DARK), item(26.1, 33.9, 5, 5.1, -11.6, -9.9, STEEL));
  shelves(side, [SHELVES.noodles, SHELVES.chips, SHELVES.sweets, SHELVES.nuts, SHELVES.chips], [26.2, 33.8], -10, [0.35, 5], 1, 0.1);
  hang(side, [5, 0.8], [30, 5.6, -10.1], giftHeader, 1.1, 40);
  const [left, right, front] = [25.6, 34.8, -18];
  solid.push(item(left, right, 0, 0.6, SHOP.back, front, DARK), item(left, right, 7, 8.2, SHOP.back, front, STEEL));
  // 高速公路的休息站不賣酒。
  const { large, tea, soda, water, milk, fruit, coffee } = DRINKS;
  const doors = [[large, tea, soda, water, tea, coffee], [large, soda, milk, tea, fruit, fruit, coffee]];
  for (const [door, x] of evenly(left, right, 2.3).slice(0, -1).entries()) {
    const rows = doors[door % 2] ?? [];
    shelves(side, rows, [x + 0.1, x + 2.2], front - 0.3, [0.6, 7], 1.15, door * 0.13);
    solid.push(item(x - 0.08, x + 0.08, 0.6, 7, front - 0.3, front + 0.05, STEEL));
    lamps.push(glowing(only(block(x + 0.09, x + 0.17, 0.7, 6.9, front - 0.26, front - 0.12, 0xffffff), 'front', 'right'), [1.8, 1.9, 1.98]));
  }
  hang(side, [right - left - 0.2, 1.1], [(left + right) / 2, 7.6, front + 0.04], drinksHeader, 1.2, 36);

  // 收銀台：朝外，後面一面牆擺著一盒一盒的點心，店員站在中間。
  const [x0, x1, desk] = [35.3, SHOP.x1, -5.4];
  solid.push(
    item(x0, x1, 0, 3.1, desk - 1.7, desk, 0xe6e2d6), item(x0 - 0.1, x1, 3.1, 3.24, desk - 1.8, desk + 0.14, 0x7a5a3c), item(x0, x1, 0, 0.35, desk - 1.7, desk + 0.03, DARK),
    plain(only(block(x0 - 0.6, x1, 0, CEILING, -11.2, -11.1, CREAM), 'front')), plain(only(block(x0 - 0.7, x0 - 0.6, 0, CEILING, SHOP.back, -11.1, CREAM), 'left')),
    item(36.6, 38.2, 3.24, 3.6, desk - 1.3, desk - 0.5, 0x46494b), item(36.8, 38, 3.8, 4.6, desk - 0.95, desk - 0.85, 0x2b2f31),
  );
  shelves(side, [SHELVES.cooking, SHELVES.sweets, SHELVES.nuts, SHELVES.sweets, SHELVES.cooking], [x0 + 0.1, x1 - 0.1], -10.8, [2.6, 7.4], 0.95, 0.2);
  side.faces.push(...[[29.8, -5.2, 6.6], [38.3, -3.4, 5.2]].map(([x = 0, z = 0, wide = 5]) => (
    { size: [6.6, 1.35] as const, shape: flat([wide, 1.3], [x, 8.6, z]), paint: giftBanner, glow: 1.02, always: true as const, px: 40 }
  )));
  // 收銀台前面的小零食。
  shelves(side, [SHELVES.sweets, SHELVES.nuts, SHELVES.sweets], [35.5, 41.2], desk + 0.35, [0.4, 2.8], 0.98, 0.35);
}

// ── 人 ───────────────────────────────────────────────────────────────────

const [FAIR, TAN] = [0xe6bd98, 0xd8a67e];
type Standing = readonly [x: number, z: number, turn: number, person: Person];
const PEOPLE: readonly Standing[] = [
  // 廚房裡的兩位，白色的廚師服。
  [-6.4, -20.8, 0, { top: 0xf0efe8, trousers: 0x3a3d42, skin: FAIR, hair: 0xf4f3ee, tall: 1, nod: 0.3, hands: [[-0.4, 3.5, 0.8], [0.34, 3.6, 0.9]] }],
  [3.4, -20.6, 0.4, { top: 0xf0efe8, trousers: 0x3a3d42, skin: TAN, hair: 0xf4f3ee, tall: 0.95, nod: 0.1, hands: [[-0.42, 3.6, 0.85], [0.42, 3.5, 0.8]] }],
  // 面對面吃麵的兩位。
  [2.45, -9.25, 0, { top: 0x3a4a6a, trousers: 0x2a2c31, skin: FAIR, hair: 0x231a15, tall: 1.02, nod: 0.32, hands: [[-0.36, 3.7, 0.95], [0.3, 4.2, 0.85]], seated: true }],
  [4.35, -5.6, Math.PI, {
    top: 0xa8482c, trousers: 0x33405a, skin: FAIR, hair: 0x3b261b, longHair: true, tall: 0.94, nod: 0.22, hands: [[-0.34, 3.7, 0.95], [0.34, 3.75, 0.95]], seated: true,
  }],
  // 窗邊看著停車場的兩位，與一個人滑手機的。
  [-9.5, -4, 0.12, { top: 0x4c5a4c, trousers: 0x2f3338, skin: TAN, hair: 0x1c1512, tall: 1.03, nod: 0.12, hands: [[-0.3, 3.95, 0.9], [0.34, 3.8, 0.9]], seated: true }],
  [-7.6, -4, -0.2, { top: 0xc9b48c, trousers: 0x3a3a44, skin: FAIR, hair: 0x2a1c14, tall: 0.98, nod: 0.16, hands: [[-0.34, 3.75, 0.92], [0.34, 3.75, 0.92]], seated: true }],
  [-8.6, -14.4, 0.2, { top: 0x23262c, trousers: 0x3a3f4a, skin: FAIR, hair: 0x15110f, tall: 1, nod: 0.35, hands: [[-0.2, 3.9, 0.8], [0.2, 3.9, 0.8]], seated: true }],
  // 買食券、剛進門、挑土產的人，收銀台後的店員。
  [14.1, -15.2, Math.PI - 0.1, { top: 0x5a6a7a, trousers: 0x22252a, skin: FAIR, hair: 0x231a15, tall: 1.04, nod: 0.1, hands: [[-0.4, 3.1, 0.3], [0.3, 4.3, 1.2]] }],
  [22.4, -5.4, Math.PI - 0.35, { top: 0x8a2a24, trousers: 0x2f3440, skin: TAN, hair: 0x1c1512, tall: 1.02, nod: 0, hands: [[-0.66, 2.7, 0.3], [0.66, 2.75, -0.15]] }],
  [33.9, -5.3, -2.2, { top: 0xd8d4c8, trousers: 0x2a3040, skin: FAIR, hair: 0x3b261b, longHair: true, tall: 0.95, nod: 0.25, hands: [[-0.4, 3.6, 0.8], [0.36, 3.7, 0.9]] }],
  [39.6, -8.3, 0, { top: 0x1f5aa8, trousers: 0x2a2c31, skin: FAIR, hair: 0x231a15, tall: 0.99, nod: 0.05, hands: [[-0.42, 3.5, 0.9], [0.42, 3.5, 0.9]] }],
];

export function restStopInside(build: Build): void {
  const { options } = build;
  const power = options.lampsLit ? 1 : 0.85;
  placed(build, 180, [0, FLOOR, 0], ({ parts, faces }) => {
    const rooms = [WARM, NEUTRAL].map((): Room => ({ solid: [], lamps: [], faces, detail: options.detail })) as [Room, Room];
    const [hall, store] = rooms;
    room(hall, HALL, CREAM, HALL_LAMPS, [1.75, 1.55, 1.2], hallFloor);
    kitchen(hall);
    hallThings(hall);
    room(store, SHOP, 0xe9e6dc, [-3.4, -8.6, -14.6], [1.8, 1.76, 1.62], shopFloor);
    shop(store);
    // 遠的鏡頭只看得到大門附近的人：低畫質少做幾個。
    for (const [x, z, turn, person] of PEOPLE.filter((_, index) => options.detail === 'high' || index % 5 !== 1)) {
      figure(x > SHOP.x0 ? store : hall, x, z, turn, person);
    }
    parts.inside.push(
      ...lightRoom(hall.solid, dim(WARM, power), HALL.back * 1.7), ...lightRoom(store.solid, dim(NEUTRAL, power), SHOP.back * 1.7), ...hall.lamps, ...store.lamps,
    );
  });
}
const hallFloor = floorOf([HALL.x1 - HALL.x0, FRONT - HALL.back], [206, 178, 138], HALL_LAMPS.map((z) => z - HALL.back), 71);
const shopFloor = floorOf([SHOP.x1 - SHOP.x0, FRONT - SHOP.back], [206, 203, 194], [-3.4, -8.6, -14.6].map((z) => z - SHOP.back), 72);
