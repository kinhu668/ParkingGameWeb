// 街角的店 Tin Robin Market（alleyWest.ts）：兩層的磚樓。面街的是亮著的店面、招牌、樓上的公寓與鐵皮簷口；靠後巷那一面在 cornerAlley.ts。
// 正面朝 +Z 做：本地 x 往東（0 = 關卡的 x −40）、z = 0 是牆面（關卡的 z 92）、人行道頂面在 y 0.5。單位是英尺。
import { Vector3, type BufferGeometry } from 'three';
import { createRng, type Rng } from '../core/rng';
import { signText } from '../level/environmentSigns';
import type { LightPanel } from '../render/lightBake';
import type { VehicleDetail } from '../render/quality';
import { place, streaks, type AlleyParts } from './alleyKit';
import { domeLamp, jarLamp, sashWindow, sillAndHead, type Sash } from './alleyWindows';
import { BRICK, STONE, STORE, STORE_ALLEY_X, cornerAlley } from './cornerAlley';
import { face, fluorescent, glowing, GOODS_SEED, GROCERY, item, lightRoom, poster, PRODUCE, roomShell, SHELF_FT, stocked } from './interiorKit';
import { glassTubes, wordTubes } from './neonTubes';
import { block, only } from './partShapes';
import { airConditioner, glazing, glassDoor, joint, MEMBRANE, newspaperBox, panel, roofVent, signBoard, wall, type BuildingOptions, type Opening } from './storefrontKit';
import { polygons, shade } from './victorianHouse';

const CENTER_X = -40;
const [WEST_END, EAST_END] = [-30, STORE_ALLEY_X - CENTER_X];
/** 店面的開口：左右、人行道頂面、玻璃上緣、氣窗上緣。 */
const SHOP = { x0: -25.5, x1: 23.5, floor: 0.5, sill: 2.3, glass: 8.6, head: 9.9 } as const;
const BAYS = 9;
const bayX = (index: number): number => SHOP.x0 + ((SHOP.x1 - SHOP.x0) * index) / BAYS;
/** 門退在第五格裡。 */
const DOOR = { x0: bayX(4), x1: bayX(5), deep: 3.2 } as const;
const GLASS_Z = -0.5;
const GREEN = 0x3c5a4d;
const LAMP = { y: 13.6, out: 2 } as const;
/** 巷口牆角上的防爆燈（本地 x）：照著轉角的磚與報紙箱。 */
const JAR = { x: 28.3, y: 8.5, out: 0.7 } as const;

export const STORE_FRONT_LIGHTS: readonly LightPanel[] = [
  // 店面的玻璃；招牌上的一排燈，最後一盞在巷口的牆角上。
  { at: [-41, 5.2, STORE.front + 0.3], facing: 180, size: [48, 7.5], color: 0xffdcae, strength: 1.2 },
  { at: [-37, LAMP.y, STORE.front + LAMP.out], facing: 'down', size: [52, 1], color: 0xffc88a, strength: 1 },
  // 燈罩斜著，也照亮招牌與它四周的牆。
  { at: [-37, LAMP.y - 0.4, STORE.front + LAMP.out], facing: 0, size: [52, 1], color: 0xffc88a, strength: 0.5 },
  { at: [CENTER_X + JAR.x, JAR.y, STORE.front + JAR.out], facing: 'all', size: [0.4, 0.4], color: 0xffbf78, strength: 0.5 },
];

const UPPER: readonly Sash[] = ([
  [-26, 'blind'],
  [-18.6, 'dark'],
  [-11.1, 'curtain'],
  [-3.7, 'dark'],
  [3.7, 'tv'],
  [11.1, 'room'],
  [18.6, 'dark'],
  [25.8, 'curtain'],
] as const).map(([x, life]) => ({ x0: x - 1.55, x1: x + 1.55, y0: 15.9, y1: 21.4, life, frame: 0x7d7667 }));

/** 玻璃後面：貨架、沿後牆的冷藏櫃、靠巷子那一頭的結帳台與它後面的一整面貨，窗邊的蔬果與一箱一箱的特價品。 */
function interior(detail: VehicleDetail): BufferGeometry[] {
  const rng = createRng(GOODS_SEED + 5);
  const [x0, x1, backZ, ceiling] = [SHOP.x0 + 0.05, SHOP.x1 - 0.05, -18, 10.3];
  const parts = roomShell({ x0, x1, frontZ: GLASS_Z - 0.25, backZ, ceiling, floorColor: 0xbcb09a, wallColor: 0xdccfb2, ceilingColor: 0xc4bba6 });
  const lights: BufferGeometry[] = [];
  for (const z of [-3.6, -8.4, -13.2]) {
    for (let x = -22; x <= 21; x += detail === 'low' ? 10.6 : 5.3) {
      lights.push(fluorescent(x, ceiling - 0.35, z, detail === 'low' ? 9 : 4.2, [3.1, 2.8, 2.2]));
    }
  }
  // 兩面都排滿貨的貨架，端架朝著玻璃。
  const rows = 4;
  for (const x of [-20.6, -13.6, 5.4, 10.2]) {
    const [half, near, far, top] = [1, -4.6, -13, 0.4 + rows * SHELF_FT];
    const offset = rng();
    parts.push(
      stocked([x - half, near], [x + half, near], 0.4, rows, GROCERY, offset),
      stocked([x - half, far], [x - half, near], 0.4, rows, GROCERY, offset + 0.3),
      stocked([x + half, near], [x + half, far], 0.4, rows, GROCERY, offset + 0.6),
      item(x - half, x + half, 0, 0.4, far, near, 0x4a443c),
      item(x - half - 0.06, x + half + 0.06, top, top + 0.1, far, near + 0.06, 0xcfc8b8),
      face(x - 1.3, x + 1.3, 7.3, 8.2, near - 1, 0x2f6b57),
      face(x - 0.9, x + 0.9, 7.66, 7.82, near - 0.98, 0xf0e6d0),
    );
  }
  // 後牆的冷藏櫃：一扇一扇的玻璃門，裡面最亮。
  const [coolFrom, coolTo, coolZ] = [-24.6, 10.8, backZ + 2.2];
  const drinks = [stocked([coolFrom, coolZ], [coolTo, coolZ], 0.6, 5, GROCERY, 0.12)];
  lights.push(...lightRoom(drinks, [2.5, 2.7, 2.6], -1000));
  for (let x = coolFrom; x <= coolTo + 0.01; x += (coolTo - coolFrom) / 13) {
    lights.push(glowing(only(block(x - 0.05, x + 0.05, 0.6, 6.35, coolZ, coolZ + 0.06, 0xffffff), 'front'), [2.9, 3.1, 3]));
    parts.push(face(x - 0.17, x - 0.05, 0.4, 6.4, coolZ + 0.1, 0x25282a), face(x + 0.05, x + 0.17, 0.4, 6.4, coolZ + 0.1, 0x25282a));
  }
  parts.push(item(coolFrom, coolTo, 0, 0.5, backZ, coolZ + 0.12, 0x2c2f31), item(coolFrom, coolTo, 7.5, 7.6, backZ, coolZ + 0.1, 0x3a3d3f));
  lights.push(glowing(only(block(coolFrom, coolTo, 6.4, 7.5, coolZ, coolZ + 0.12, 0xffffff), 'front'), [0.35, 1.25, 1.05]));
  // 結帳台：檯面下是糖果，後面一整面貨，頂上一條暖色的燈箱。
  parts.push(
    item(13.6, 21.6, 0, 3.1, -7.2, -4.9, 0x7a4f34),
    stocked([13.9, -4.88], [21.3, -4.88], 0.5, 2, GROCERY + 2, 0.53),
    item(13.4, 21.8, 3.1, 3.25, -7.3, -4.7, 0x2f2c29),
    item(15.2, 16.6, 3.25, 4.3, -6.4, -5.5, 0x34373a),
    face(15.35, 16.45, 3.75, 4.2, -5.48, 0x9fc0b4),
    item(18.4, 19.1, 3.25, 4.9, -6, -5.3, 0xb3392c),
    item(20, 21.2, 3.25, 4.05, -6.2, -5.2, 0xd9cfb8),
    stocked([12.6, -12.4], [x1, -12.4], 1.4, 5, GROCERY + 1, 0.77),
    item(12.4, x1, 0, 1.4, -13, -12.42, 0x5c4633),
  );
  lights.push(glowing(only(block(12.6, x1, 7.3, 8.5, -12.6, -12.3, 0xffffff), 'front'), [2.3, 1.35, 0.42]));
  // 靠窗。
  for (const [from, to, fresh] of [[-24.8, -20.9, true], [-19.4, -15.4, false], [-13.8, -10, true], [2.6, 6.6, false], [7.8, 11.8, true]] as const) {
    parts.push(item(from, to, 0, 1.5, -3.6, -1.7, 0x7a5c3c));
    if (fresh) {
      parts.push(stocked([from, -1.7], [to, -1.7], 1.5, 1, PRODUCE, rng() * 0.5, 0.8), stocked([from, -2.6], [to, -2.6], 2.15, 1, PRODUCE, rng() * 0.5, 0.8));
    } else {
      parts.push(stocked([from, -1.72], [to, -1.72], 0.3, 2, GROCERY, rng()), stocked([from + 0.5, -2.4], [to - 0.6, -2.4], 2.6, 1, GROCERY + 3, rng()));
    }
  }
  return [...lightRoom(parts, [1.5, 1.28, 0.92], backZ), ...lights].map((piece) => piece.translate(0, SHOP.floor, 0));
}

/** 店面：磚墩、鐵捲門的箱子與軌道、磁磚的矮牆、鋁框玻璃、退進去的門。 */
function shopfront(parts: AlleyParts, lampsLit: boolean, detail: VehicleDetail, rng: Rng): void {
  const { x0, x1, floor, sill, glass, head } = SHOP;
  const upper: Opening[] = UPPER.map(({ x0: a, x1: b, y0, y1 }) => [a, b, y0, y1]);
  parts.brick.push(wall([WEST_END, EAST_END, -0.1, 23.4], 0, BRICK, [[x0, x1, -0.1, 11.1], ...upper], 0.42));
  for (let patch = 0; patch < 7; patch += 1) {
    const x = WEST_END + 1 + 57 * rng();
    parts.brick.push(panel(x, x + 1 + rng(), 14.9 - 0.8 * rng(), 15.4, 0.006, shade(BRICK, 0.8 + 0.4 * rng())));
  }
  const xs = Array.from({ length: BAYS + 1 }, (_, index) => bayX(index));
  const frame = 0x8b8a83;
  for (const [from, to] of [[0, 4], [5, 9]] as const) {
    const posts = xs.slice(from, to + 1);
    const [a, b] = [posts[0] ?? x0, posts[posts.length - 1] ?? x1];
    parts.enamel.push(only(block(a, b, 0, sill, GLASS_Z - 0.2, GLASS_Z + 0.24, 0x2f6352), 'front', 'up', 'left', 'right'), only(block(a, b, sill - 0.32, sill - 0.1, GLASS_Z, GLASS_Z + 0.25, 0xd8d0b8), 'front'));
    if (detail === 'high') {
      // 磁磚的縫。
      for (let x = a + 0.68; x < b; x += 0.68) {
        parts.matte.push(panel(x - 0.012, x + 0.012, floor, sill - 0.1, GLASS_Z + 0.254, 0x1f3f35));
      }
      for (const y of [1.05, 1.62]) {
        parts.matte.push(panel(a, b, y - 0.012, y + 0.012, GLASS_Z + 0.254, 0x1f3f35));
      }
    }
    glazing(parts, GLASS_Z, posts, [sill, glass, head], frame, 0.18, 0.3);
  }
  // 退進去的門：兩側斜的玻璃、地磚、門與門上的氣窗。
  const inner = [DOOR.x0 + 0.9, DOOR.x1 - 0.9] as const;
  const back = GLASS_Z - DOOR.deep;
  parts.stone.push(only(block(DOOR.x0, DOOR.x1, 0, floor + 0.03, back, 0.05, 0x9d9587), 'up', 'front'));
  parts.trim.push(only(block(DOOR.x0, DOOR.x1, head - 0.1, head, back, GLASS_Z + 0.1, 0xc9c2b2), 'down'));
  for (const [ax, bx] of [[DOOR.x0, inner[0]], [DOOR.x1, inner[1]]] as const) {
    const lean = Math.atan2(DOOR.deep, Math.abs(bx - ax));
    const length = Math.hypot(DOOR.deep, bx - ax);
    const turn = ax < bx ? lean : -lean;
    const lay = (piece: BufferGeometry): BufferGeometry => (ax < bx ? piece : piece.translate(-length, 0, 0)).rotateY(turn).translate(ax, 0, GLASS_Z);
    parts.glass.push(lay(panel(0, length, sill, glass, 0, 0xffffff)));
    parts.enamel.push(lay(only(block(0, length, floor, sill, -0.1, 0.1, 0x2f6352), 'front', 'up')));
    for (const y of [sill, glass]) {
      parts.trim.push(lay(only(block(0, length, y - 0.08, y + 0.08, -0.1, 0.1, frame), 'front', 'up', 'down')));
    }
  }
  const door = { ...parts, glass: [] as BufferGeometry[], trim: [] as BufferGeometry[] };
  glassDoor(door, inner[0], inner[1], 7.4, back, frame, inner[1] - 0.55);
  parts.glass.push(...door.glass.map((piece) => piece.translate(0, floor, 0)), panel(inner[0], inner[1], 7.9, head, back, 0xffffff));
  parts.trim.push(...door.trim.map((piece) => piece.translate(0, floor, 0)));

  // 捲起來的鐵捲門：上面一長條箱子、兩側的軌道、露出來的底條。
  parts.metal.push(
    only(block(x0 - 0.15, x1 + 0.15, head, 11.15, -0.45, 0.32, GREEN), 'front', 'down', 'up', 'left', 'right'),
    only(block(x0, x1, head - 0.14, head, -0.18, 0.02, 0x9a9e9c), 'front', 'down', 'back'),
    ...[x0 - 0.1, x1 - 0.12].map((x) => only(block(x, x + 0.22, floor, head, -0.3, 0.08, shade(GREEN, 0.85)), 'front', 'left', 'right')),
  );
  for (let x = x0 + 8.2; x < x1; x += 8.2) {
    parts.metal.push(panel(x - 0.02, x + 0.02, head + 0.05, 11.1, 0.33, shade(GREEN, 0.5)));
  }
  parts.inside.push(...interior(detail));
  // 窗上的海報與 OPEN LATE。
  parts.inside.push(...poster(-22.6, 3.2, GLASS_Z - 0.12, 2, [0xd8c9a2, 0x9c2f26, 0xf0e2b6], 0.2), ...poster(-7.2, 3, GLASS_Z - 0.12, 2.2, [0xe3dcc8, 0x2f6b57, 0xd9a02c], 0.6), ...poster(9.6, 5.2, GLASS_Z - 0.12, 1.7, [0xd9d2c0, 0x2a5a8a, 0xf0e2b6], 0.86));
  const neonX = (bayX(8) + bayX(9)) / 2;
  const [first = '', second = ''] = signText('narrow_alley', 'OPEN LATE').split(' ');
  glassTubes(parts, wordTubes(first, neonX, 7, 0.95, 0.2, detail), GLASS_Z - 0.1, 0.045, 'red', lampsLit, detail);
  glassTubes(parts, wordTubes(second, neonX, 5.7, 0.95, 0.2, detail), GLASS_Z - 0.1, 0.045, 'teal', lampsLit, detail);
  jarLamp(parts, JAR.x, JAR.y, JAR.out, [2.6, 1.7, 0.8], lampsLit, detail);
  // 門口：報紙箱、一座冰櫃。
  newspaperBoxes(parts);
  parts.trim.push(only(block(-29.2, -26.2, floor + 0.2, 5.6, 0.1, 2.5, 0xc9cdca), 'front', 'left', 'right', 'up'), panel(-29.1, -26.3, 4.2, 5.3, 2.52, 0x2f5f93));
  parts.steel.push(only(block(-27.55, -27.45, 2.2, 3.6, 2.5, 2.6, 0xb9bdbc), 'front', 'left', 'right'));
}

/** 貼著最後一格櫥窗：再往巷口，人行道就開始往下斜了。 */
function newspaperBoxes(parts: AlleyParts): void {
  place(parts, 0, 0, -0.35, (side) => {
    newspaperBox(side, 21.4, 0x9c3a2e);
    newspaperBox(side, 23.2, 0x2f5a86);
    for (const list of [side.metal, side.matte]) {
      list.forEach((piece) => piece.translate(0, SHOP.floor, 0));
    }
  });
}

/** 招牌與它上面的一排燈：靠巷子的一半是店名（行道樹擋不到），另一半是漆的條紋與一隻知更鳥。 */
function sign(parts: AlleyParts, lampsLit: boolean, detail: VehicleDetail): void {
  const [x0, middle, x1, y0, y1, z] = [-23, -6.5, 21, 11.3, 13.25, 0.42];
  const [cream, red, green] = [0xe2d6b6, 0x9a2c20, 0x2c5b4c];
  signBoard(parts, { text: signText('narrow_alley', 'TIN ROBIN MARKET'), x0: middle, x1, y0, y1, z, board: cream, frame: green, color: red, letterFt: 1.32, lamps: 0 }, lampsLit, detail);
  parts.trim.push(only(block(x0, middle, y0, y1, 0, z, green), 'front', 'left', 'up', 'down'));
  for (const [low, high, color] of [[0.16, 0.5, cream], [0.62, 0.96, red], [1.08, 1.42, cream], [1.54, 1.8, red]] as const) {
    parts.trim.push(panel(x0 + 0.25, -15.6, y0 + low, y0 + high, z + 0.012, color), panel(-12.4, middle - 0.25, y0 + low, y0 + high, z + 0.012, color));
  }
  // 知更鳥：身體、紅的胸口、翅膀、尾巴。
  const bird = (points: readonly (readonly [number, number])[], color: number, out: number): void => {
    parts.trim.push(polygons([points.map(([x, y]) => new Vector3(-14 + x, y0 + 0.98 + y, z + out))], color));
  };
  bird([[-0.95, 0.42], [-0.6, 0.72], [-0.2, 0.6], [0.3, 0.2], [1.25, -0.42], [0.2, -0.62], [-0.45, -0.55], [-0.82, -0.1]], 0x4a4238, 0.012);
  bird([[-0.82, 0.3], [-0.42, 0.24], [-0.12, -0.2], [-0.2, -0.56], [-0.5, -0.5], [-0.8, -0.1]], 0xc2502a, 0.016);
  bird([[-1.25, 0.36], [-0.9, 0.3], [-0.88, 0.46]], 0xd9a441, 0.016);
  for (const x of [-19.3, -12, -4.7, 2.7, 10, 17.3, 26.4]) {
    domeLamp(parts, x, LAMP.y, LAMP.out, 0.5, [2.6, 1.8, 0.9], lampsLit, detail, 0x2c4a40);
  }
}

/** 樓上的窗、腰線，與壓成花樣的鐵皮簷口。 */
function upperFloor(parts: AlleyParts, lampsLit: boolean, detail: VehicleDetail, rng: Rng): void {
  const stain = streaks(detail);
  for (const sash of UPPER) {
    sashWindow(parts, sash, lampsLit, detail, rng);
    sillAndHead(parts, sash.x0, sash.x1, sash.y0, sash.y1, STONE, detail);
  }
  parts.stone.push(only(block(WEST_END, EAST_END + 0.05, 14.1, 14.55, 0, 0.25, STONE), 'front', 'up', 'down', 'right'));
  const tin = 0x72806f;
  const band = (y0: number, y1: number, out: number, tone = 1): void => {
    parts.trim.push(only(block(WEST_END - 0.2, EAST_END + out * 0.7, y0, y1, -0.4, out, shade(tin, tone)), 'front', 'up', 'down', 'right', 'left'));
  };
  band(23, 23.35, 0.3);
  band(23.35, 24.6, 0.16, 0.92);
  band(24.6, 24.95, 0.1, 0.6);
  band(24.95, 25.35, 1.15, 1.05);
  band(25.35, 26, 1.5, 1.1);
  const step = detail === 'low' ? 3.7 : 1.24;
  for (let x = WEST_END + 0.5; x < EAST_END; x += step) {
    parts.trim.push(only(block(x - 0.28, x + 0.28, 24.6, 24.95, 0.1, 0.85, tin), 'front', 'left', 'right', 'down'));
  }
  for (let x = WEST_END + 0.6; x < EAST_END + 0.1; x += 7.42) {
    parts.trim.push(only(block(x - 0.35, x + 0.35, 23.2, 24.95, 0.1, 1, shade(tin, 1.1)), 'front', 'left', 'right', 'down'), only(block(x - 0.28, x + 0.28, 22.7, 23.2, 0.1, 0.55, tin), 'front', 'left', 'right', 'down'));
  }
  for (let x = WEST_END + 3; x < EAST_END; x += 7.4) {
    parts.stains.push(stain(x, 6, 23, 7, 4.4, 0.004, Math.round(x * 19 + 700)), stain(x, 6, 14.08, 6, 2.4, 0.02, Math.round(x * 23 + 900)));
  }
}

/** 屋頂、女兒牆的內側，西面與北面的牆。 */
function shellOf(parts: AlleyParts, detail: VehicleDetail): void {
  const [x0, x1, back, front] = [-70, STORE_ALLEY_X, STORE.back, STORE.front];
  const deck = 24.2;
  const lining = shade(MEMBRANE, 0.7);
  parts.gravel.push(
    only(block(x0 + 0.9, x1 - 0.9, deck - 0.1, deck, back + 0.9, front - 0.4, shade(MEMBRANE, 0.8)), 'up'),
    only(block(x1 - 1, x1 - 0.9, deck, STORE.top - 0.4, back, front, lining), 'left'),
    only(block(x0 + 0.9, x0 + 1, deck, STORE.top - 0.4, back, front, lining), 'right'),
    only(block(x0, x1, deck, STORE.top - 0.4, back + 0.8, back + 0.9, lining), 'front'),
    only(block(x0, x1, deck, STORE.top, front - 0.4, front - 0.3, lining), 'back'),
  );
  parts.brick.push(only(block(x0, x1, -0.1, STORE.top - 0.4, back, front - 0.02, shade(BRICK, 0.92)), 'left', 'back'));
  parts.stone.push(only(block(x0 - 0.1, x1 + 0.26, STORE.top - 0.45, STORE.top, back - 0.12, back + 1, STONE), 'back', 'front', 'up', 'left', 'right'), only(block(x0 - 0.1, x0 + 1, STORE.top - 0.45, STORE.top, back, front, STONE), 'left', 'right', 'up'));
  airConditioner(parts, -34, deck, 60, 7, detail);
  roofVent(parts, -21, deck, 68, 0.6, detail);
  roofVent(parts, -52, deck, 74, 0.6, detail);
  // 屋頂的樓梯間。
  parts.brick.push(only(block(-48, -39, deck, 32.4, 52, 62, shade(BRICK, 1.05)), 'left', 'right', 'front', 'back'));
  parts.gravel.push(only(block(-48.3, -38.7, 32.4, 32.7, 51.7, 62.3, shade(MEMBRANE, 0.8)), 'up', 'left', 'right', 'front', 'back'));
}

/** 整棟：關卡的座標。 */
export function cornerStore(parts: AlleyParts, { detail, lampsLit }: BuildingOptions): void {
  const rng = createRng(0x7b13);
  place(parts, 0, CENTER_X, STORE.front, (side) => {
    shopfront(side, lampsLit, detail, rng);
    sign(side, lampsLit, detail);
    upperFloor(side, lampsLit, detail, rng);
    side.matte.push(joint(SHOP.x0, SHOP.x1, 11.15, 11.22, 0, BRICK));
  });
  shellOf(parts, detail);
  cornerAlley(parts, lampsLit, detail, rng);
}
