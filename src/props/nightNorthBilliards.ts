// 2-2 北側的撞球間 Eight Corners Billiards：深紅的磚牆、三扇弧頂的大窗，裡面三張球檯各有一盞綠罩的燈，暗暗的吧台；
// 門的上方掛著一顆黑色的大球，兩面是霓虹。座標見 nightNorthKit.ts。
import { CylinderGeometry, SphereGeometry, Vector3, type BufferGeometry } from 'three';
import { signText } from '../level/environmentSigns';
import type { LightPanel } from '../render/lightBake';
import { arc } from './alleyKit';
import type { Lamp } from './cinemaLobby';
import { dot, face, glow, item, plain, sheet, turned, type Rgb } from './interiorKit';
import { tinted } from './lotProps';
import {
  archHead,
  archRing,
  BACK,
  bothSides,
  ceilingOf,
  createInterior,
  cutout,
  floorOf,
  glowOn,
  hollowed,
  lightUp,
  massOf,
  neckLamp,
  NEON,
  neon,
  onSide,
  post,
  rooftop,
  sideOf,
  solid,
  spout,
  strip,
  type Interior,
  type NightBuilding,
  type Shop,
  type Tube,
} from './nightNorthKit';
import { bar, block, lerp, only, rod, type Point } from './partShapes';
import { lettering } from './signLetters';
import { addressPlate, DARK_STEEL, glazing, panel, shell, stain, tube, wall } from './storefrontKit';
import { polygons, shade } from './victorianHouse';

const [X0, X1, TOP] = [-34, 2, 20] as const;
const BRICK = 0x84402f;
const STONE = 0xb7a88a;
const GREEN = 0x1f3a2e;
const OAK = 0x6b3c1c;

const DOOR = { x0: -32.4, x1: -27.2, top: 9.4, deep: 3 } as const;
/** 三扇大窗：左右、窗台、弧的起點與頂。 */
const BAYS = [[-25.6, -17.6], [-16.2, -8.2], [-6.8, 1]] as const;
const SILL = 2.5;
const SPRING = 9.6;
const CROWN = 11.3;
const BALL = { x: -29.8, y: 15.4, z: 3.2, radius: 2.05 } as const;

const LIGHTS: readonly LightPanel[] = [
  ...BAYS.map(([x0, x1]): LightPanel => ({ at: [(x0 + x1) / 2, 6.4, 0.3], facing: 180, size: [7.4, 7.6], color: 0xf2c983, strength: 1.35 })),
  // 招牌上面的一排燈：往下照字與窗之間的磚，也照牆。
  { at: [-12.3, 15.5, 2.1], facing: 'down', size: [24, 1.4], color: 0xffcf94, strength: 1.5 },
  { at: [-12.3, 15.5, 2.1], facing: 0, size: [24, 1.4], color: 0xffcf94, strength: 0.7 },
  // 門口的燈與上面的八號球。
  { at: [-29.8, 9, -1.4], facing: 'down', size: [1, 1], color: 0xffc682, strength: 1.4 },
  { at: [BALL.x, BALL.y, BALL.z], facing: 'all', size: [3, 3], color: 0x8fe0c4, strength: 0.7 },
];

// ── 店裡 ─────────────────────────────────────────────────────────────────

const ROOM = { x0: -26.4, x1: 1.6, back: -27, front: -1, top: 12.4 } as const;
/** 三張球檯的中心。 */
const TABLES = [[-21.6, -8.6], [-12.2, -9.4], [-2.9, -8.6]] as const;
const LAMPS: readonly Lamp[] = [
  ...TABLES.map(([x, z]): Lamp => ({ at: [x, 6.5, z], light: [1.5, 1.24, 0.72], reach: 3.6 })),
  { at: [-19.5, 7.6, -24.6], light: [1.05, 0.62, 0.26], reach: 4.4 },
  { at: [-6.5, 8.4, -25], light: [0.8, 0.56, 0.3], reach: 3.6 },
  { at: [0, 8, -13.5], light: [0.75, 0.52, 0.28], reach: 3 },
];

/** 一張球檯：桌腳、木頭的邊、綠絨、六個袋、球與一支球桿；上面一根銅管吊著三個綠玻璃罩。 */
function poolTable(room: Interior, x: number, z: number, rack: number, low: boolean): void {
  const { solid: pieces } = room;
  const [wide, deep, felt] = [4.3, 2.35, 0x2a8a56];
  const rail = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): BufferGeometry => plain(only(block(x0, x1, y0, y1, z0, z1, OAK), 'front', 'left', 'right', 'up'));
  pieces.push(
    rail(x - wide, x + wide, 2, 2.72, z + deep - 0.42, z + deep),
    rail(x - wide, x + wide, 2.55, 2.78, z - deep, z - deep + 0.42),
    rail(x - wide, x - wide + 0.42, 2, 2.76, z - deep, z + deep),
    rail(x + wide - 0.42, x + wide, 2, 2.76, z - deep, z + deep),
    floorOf(x - wide + 0.4, x + wide - 0.4, z - deep + 0.4, z + deep - 0.4, 2.62, felt, low ? 4 : 8, low ? 2 : 4),
    face(x - wide + 0.4, x + wide - 0.4, 2.62, 2.74, z - deep + 0.44, shade(felt, 0.7)),
  );
  for (const dx of [-3.7, 3.7]) {
    pieces.push(...(low ? [plain(post(x + dx - 0.25, x + dx + 0.25, 0, 2, z + 1.55, z + 2.05, OAK))] : [turned([[0.24, 0], [0.32, 1], [0.22, 1.5], [0.34, 2]], x + dx, z + 1.8, OAK, 6), item(x + dx - 0.25, x + dx + 0.25, 0, 2, z - 2.05, z - 1.55, OAK)]));
  }
  for (const dx of low ? [] : [-wide + 0.32, 0, wide - 0.32]) {
    for (const dz of [-deep + 0.3, deep - 0.3]) {
      pieces.push(plain(tinted(only(block(x + dx - 0.18, x + dx + 0.18, 2.78, 2.8, z + dz - 0.18, z + dz + 0.18, 0), 'up'), 0x0c0a08)));
    }
  }
  // 球：一張檯子剛擺好，另外兩張打到一半。
  const colors = [0xd9b12c, 0x2f55a8, 0xc23a2a, 0x5b2d7c, 0xd9722a, 0x2a7a4a, 0x7a2222, 0x111111, 0xe9e2d0];
  const spots: readonly (readonly [number, number])[] =
    rack === 0
      ? [[-2.4, 0], ...[0, 1, 2, 3, 4].flatMap((row) => Array.from({ length: low ? Math.min(row + 1, 2) : row + 1 }, (_, index) => [1.4 + row * 0.23, (index - row / 2) * 0.26] as const))]
      : [[-3, -1.1], [-1.7, 0.6], [-0.4, -0.7], [0.5, 1.2], [1.2, -0.2], [2.1, 0.8], [2.9, -1.2], [3.1, 1.1]].map(([dx = 0, dz = 0]) => [rack * dx, dz] as const);
  for (const [index, [dx, dz]] of spots.entries()) {
    const color = colors[(index + 8) % 9] ?? 0;
    pieces.push(low ? face(x + dx - 0.12, x + dx + 0.12, 2.64, 2.88, z + dz, color) : turned([[0.13, 2.7], [0.1, 2.84], [0, 2.89]], x + dx, z + dz, color, 6));
  }
  if (!low) {
    pieces.push(plain(rod([x - 3.4 * (rack || 1), 2.84, z + 1.9], [x + 0.9 * (rack || 1), 2.86, z + 0.9], 0.05, 0.025, 0xd9b27a, 4)));
  }
  // 燈：銅管、兩根吊鏈、三個綠罩；罩子自己也透著綠光，底緣一圈亮。
  pieces.push(plain(only(block(x - 2.9, x + 2.9, 7.3, 7.4, z - 0.05, z + 0.05, 0xb8924a), 'front', 'up')));
  for (const dx of [-1.6, 1.6]) {
    pieces.push(face(x + dx - 0.03, x + dx + 0.03, 7.4, ROOM.top, z, 0x8a6c38));
  }
  const sides = low ? 6 : 14;
  for (const dx of [-2.2, 0, 2.2]) {
    glow(room, turned(low ? [[0.74, 6.42], [0.12, 7.25]] : [[0.74, 6.42], [0.6, 6.74], [0.28, 7.05], [0.12, 7.3]], x + dx, z, 0, sides), [0.12, 0.95, 0.42]);
    glow(room, turned([[0.76, 6.32], [0.77, 6.44]], x + dx, z, 0, sides), low ? [2.2, 1.9, 1.05] : [4.2, 3.4, 1.7]);
  }
}

/** 靠著牆的球桿架：兩道木條與一排球桿，左邊掛著三角框。 */
function cueRack(low: boolean): BufferGeometry[] {
  const pieces = [item(-2, 2, 3, 3.3, 0, 0.35, OAK), item(-2, 2, 6.4, 6.6, 0, 0.3, OAK), item(-2.1, 2.1, 7.9, 8.1, 0, 0.3, OAK)];
  const count = low ? 6 : 9;
  for (let index = 0; index < count; index += 1) {
    const x = -1.75 + (3.5 * index) / (count - 1);
    if (index !== 3) {
      pieces.push(face(x - 0.06, x + 0.06, 3.3, 5, 0.22, [0x2a1a12, 0x7a2a1c, 0x24332c][index % 3] ?? 0), face(x - 0.04, x + 0.04, 5, 8.05, 0.2, 0xe0bc84));
    }
  }
  return pieces;
}

/** 鏢靶：木頭的外框、一圈一圈的深淺、上面一盞小燈。 */
function dartboard(room: Interior, x: number, low: boolean): BufferGeometry[] {
  const steps = low ? 8 : 20;
  const pieces = [face(x - 1.2, x + 1.2, 4.2, 7.2, 0.04, 0x3a2413), dot(x, 5.7, 0.06, 0.95, 0x14110f, steps)];
  for (let index = 0; index < (low ? 0 : 20); index += 1) {
    pieces.push(dot(x, 5.7, 0.07, 0.72, index % 2 === 0 ? 0xd9c9a0 : 0x1a1512, 1, (index / 20) * Math.PI * 2, Math.PI / 10));
  }
  pieces.push(dot(x, 5.7, 0.08, low ? 0.6 : 0.1, low ? 0x8f8462 : 0xb02a20, low ? 8 : 7));
  glow(room, plain(only(block(x - 0.5, x + 0.5, 7.5, 7.62, 0.5, 0.7, 0), 'front', 'down')), [2.4, 1.8, 0.95]);
  return pieces;
}

function hall(shop: Shop): void {
  const { low } = shop;
  const room = createInterior(shop);
  const { solid: pieces } = room;
  const { x0, x1, back, front, top } = ROOM;
  const [wood, plaster] = [0x4a2813, 0x3f6350];
  const [columns, rows] = low ? [6, 4] : [18, 14];
  pieces.push(
    floorOf(x0, x1, back, front, 0.04, 0x7a4a2a, columns, rows),
    ceilingOf(x0, x1, back, front, top, 0x8a7452, low ? 4 : 12, low ? 3 : 8),
    sheet(x0, x1, 3.6, top, back, plaster, low ? 6 : 16, low ? 2 : 6),
    sheet(x0, x1, 0, 3.6, back + 0.05, wood, low ? 4 : 10, low ? 1 : 2),
    item(x0, x1, 3.6, 3.76, back, back + 0.16, OAK),
    sideOf(x1, back, front, 3.6, top, -1, plaster, low ? 5 : 12, low ? 2 : 5),
    sideOf(x1 - 0.05, back, front, 0, 3.6, -1, wood, low ? 4 : 8, 1),
    sideOf(x0, back, front, 0, top, 1, plaster, low ? 2 : 8, low ? 1 : 3),
  );
  // 窗裡面的窗台板。
  pieces.push(...BAYS.map(([a, b]) => plain(only(block(a, b, SILL - 0.2, SILL, -1.5, -1, OAK), 'front', 'up'))));
  for (const [index, [x, z]] of TABLES.entries()) {
    poolTable(room, x, z, [1, 0, -1][index] ?? 0, low);
  }
  // 後面的吧台：深色木頭的檯子、酒櫃的燈與三層瓶子、四張高腳凳。
  pieces.push(item(-25.2, -14, 0, 3.6, -23.4, -21.4, shade(OAK, 0.8)), item(-25.4, -13.8, 3.6, 3.78, -23.6, -21.1, 0x8a5226), item(-25, -14.2, 0.55, 0.65, -21.4, -21, 0xb8924a));
  glow(room, plain(panel(-24.4, -14.8, 4, 8.8, back + 0.1, 0)), [0.62, 0.34, 0.11]);
  const glass = [0x3f8a4a, 0xc9822c, 0x7a3a1c, 0xd8d0b8, 0x2f6a7a, 0xa8301f];
  for (let shelf = 0; shelf < 3; shelf += 1) {
    const y = 4.4 + shelf * 1.45;
    pieces.push(item(-24.4, -14.8, y - 0.1, y, back + 0.1, back + 0.8, OAK));
    for (let index = 0; index < (low ? 9 : 22); index += 1) {
      const x = -24.1 + (index * 9) / (low ? 8 : 21);
      const tall = 0.72 + 0.3 * shop.rng();
      const color = glass[Math.floor(shop.rng() * 6)] ?? 0;
      pieces.push(low ? face(x - 0.14, x + 0.14, y, y + tall, back + 0.6, color) : plain(cutout([[x - 0.13, y], [x + 0.13, y], [x + 0.13, y + tall * 0.6], [x + 0.05, y + tall * 0.75], [x + 0.05, y + tall], [x - 0.05, y + tall], [x - 0.05, y + tall * 0.75], [x - 0.13, y + tall * 0.6]], back + 0.6, color)));
    }
  }
  const stool = (x: number, z: number): BufferGeometry =>
    turned(low ? [[0.1, 0], [0.1, 2.4], [0.52, 2.6], [0, 2.76]] : [[0.55, 0], [0.08, 0.12], [0.08, 2.4], [0.5, 2.5], [0.52, 2.72], [0, 2.76]], x, z, 0x7a2a20, low ? 5 : 9);
  pieces.push(...[-24, -21, -18, -15].map((x) => stool(x, -20)));
  // 後牆右半：球桿架、記分的木珠、亮著的圓鐘。
  pieces.push(...cueRack(low).map((piece) => piece.translate(-8.4, 0, back + 0.05)), ...cueRack(low).map((piece) => piece.translate(-2, 0, back + 0.05)));
  glow(room, dot(-5.2, 9.6, back + 0.2, 0.75, 0, low ? 8 : 18), [1.5, 1.2, 0.72]);
  pieces.push(dot(-5.2, 9.6, back + 0.15, 0.88, 0x2a1a10, low ? 8 : 18), face(-5.23, -5.17, 9.6, 10.15, back + 0.22, 0x101010), face(-5.2, -4.8, 9.57, 9.63, back + 0.22, 0x101010));
  // 朝西的牆：球桿架、鏢靶與幾張老照片；從西邊開過來正好看得到。
  const pictures = [[-20.6, 5.2], [-18.4, 5.6], [-6.4, 6.6]].flatMap(([x = 0, y = 0]) => [face(x - 0.8, x + 0.8, y, y + 1.3, 0.06, 0x1c120c), face(x - 0.62, x + 0.62, y + 0.16, y + 1.14, 0.08, 0xb7a684)]);
  pieces.push(...onSide([...cueRack(low).map((piece) => piece.translate(-3.4, 0, 0)), ...dartboard(room, -13.5, low), ...pictures], x1, 0, -1));
  // 掛在天花板的吊扇：只有四片葉子。
  for (const [x, z] of [[-17, -16], [-7.4, -16]] as const) {
    pieces.push(turned([[0.3, top - 1.7], [0.36, top - 1.4], [0.05, top - 1.2], [0.05, top]], x, z, 0x5a4326, low ? 5 : 8));
    for (let blade = 0; blade < 4; blade += 1) {
      pieces.push(plain(only(block(0.3, 2.3, top - 1.52, top - 1.47, -0.24, 0.24, wood), 'front', 'back', 'down').rotateY(0.4 + (blade * Math.PI) / 2).translate(x, 0, z)));
    }
  }
  // 窗邊的高腳桌：杯子與瓶子；兩張凳子。
  for (const x of [-17.9, -7.6]) {
    pieces.push(
      turned(low ? [[0.1, 0], [0.1, 3.3], [1.15, 3.42], [0, 3.5]] : [[0.8, 0], [0.09, 0.15], [0.09, 3.3], [1.15, 3.36], [1.15, 3.48], [0, 3.5]], x, -3, OAK, low ? 6 : 12),
      turned([[0.13, 3.5], [0.16, 4.05]], x - 0.4, -2.7, 0xd9a040, low ? 4 : 6),
      turned(low ? [[0.12, 3.5], [0.05, 4.4]] : [[0.12, 3.5], [0.12, 4.1], [0.05, 4.3], [0.05, 4.5]], x + 0.3, -3.2, 0x6a3a1a, low ? 4 : 6),
      stool(x + 1.9, -3.3),
    );
  }
  lightUp(shop, room, LAMPS, 1.6);
}

// ── 門面 ─────────────────────────────────────────────────────────────────

/** 門口：退進去三尺，橡木的門配一塊長玻璃，上面一扇綠玻璃的氣窗，天花板一盞圓燈。 */
function doorway(shop: Shop): void {
  const { parts, options, low } = shop;
  const { x0, x1, top, deep } = DOOR;
  const z = -deep;
  const middle = (x0 + x1) / 2;
  const power = options.lampsLit ? 1 : 0.3;
  parts.brick.push(only(block(x0 - 0.1, x0, 0, top, z, 0, shade(BRICK, 0.9)), 'right'), only(block(x1, x1 + 0.1, 0, top, z, 0, shade(BRICK, 0.9)), 'left'));
  parts.trim.push(only(block(x0, x1, top, top + 0.1, z, 0, 0x9c8a68), 'down'), panel(x0, x1, 0, top, z, GREEN));
  parts.stone.push(only(block(x0, x1, -0.1, 0.05, z, 0, 0x4a4a48), 'up', 'front'));
  parts.trim.push(solid(middle - 1.75, middle + 1.75, 0.05, 7.1, z, z + 0.14, OAK), strip(x0, x1, 7.1, 7.35, z, z + 0.24, GREEN), post(middle - 2, middle - 1.75, 0, 7.1, z, z + 0.24, GREEN), post(middle + 1.75, middle + 2, 0, 7.1, z, z + 0.24, GREEN));
  // 玻璃後面：暗暗的店裡、遠遠一盞燈。
  const pane = (a: number, b: number, c: number, d: number, light: Rgb, depth = 0): void => {
    glow({ lights: parts.inside, power }, panel(a, b, c, d, z + 0.16 + depth, 0), light);
  };
  pane(middle - 1.15, middle + 1.15, 2.6, 6.5, [0.16, 0.085, 0.03]);
  pane(middle - 0.6, middle + 0.72, 5.5, 6.1, [0.05, 0.3, 0.13], 0.01);
  pane(middle - 0.6, middle + 0.72, 5.42, 5.52, [1.9, 1.45, 0.7], 0.02);
  pane(middle - 1.15, middle + 1.15, 3.1, 3.5, [0.04, 0.16, 0.08], 0.01);
  for (let cell = 0; cell < 4; cell += 1) {
    const x = x0 + 0.2 + cell * ((x1 - x0 - 0.4) / 4);
    pane(x + 0.05, x + (x1 - x0 - 0.4) / 4 - 0.05, 7.5, 9.2, cell % 2 === 0 ? [0.5, 0.29, 0.1] : [0.62, 0.38, 0.14]);
  }
  parts.trim.push(solid(middle - 1.6, middle + 1.6, 0.2, 0.95, z + 0.14, z + 0.17, 0xa9853f), post(middle + 1.32, middle + 1.44, 2.9, 4.5, z + 0.18, z + 0.32, 0xc9a55c));
  glow({ lights: parts.inside, power }, new SphereGeometry(0.37, low ? 6 : 12, low ? 4 : 8).translate(middle, top - 0.4, -1.4), [2.6, 1.8, 0.9]);
}

/** 門上方的八號球：黑漆的鐵球，東西兩面是白色的圓，圓裡兩圈霓虹疊成 8，後面斜斜一支琥珀色的球桿。 */
function eightBall(shop: Shop): void {
  const { parts, low } = shop;
  const { x, y, z, radius } = BALL;
  const steps = low ? 8 : 18;
  // 球的外圍一圈白光：黑色的球在夜空裡才有輪廓。
  const halo: Tube = {
    points: Array.from({ length: steps * 2 }, (_, index) => {
      const angle = (index / steps) * Math.PI;
      return [x, y + (radius + 0.14) * Math.cos(angle), z + (radius + 0.14) * Math.sin(angle)] as const;
    }),
    closed: true,
    light: NEON.white,
  };
  neon(shop, [halo], 0.07);
  bothSides(shop, x, z, 0, (side, outward) => {
    // 球的一半，朝 +Z；正中間切平，貼上白色的圓。
    const flat = 1.12;
    const spot = Math.sqrt(radius * radius - flat * flat);
    const rings: readonly Tube[] = [
      { points: arc(0, y, spot + 0.12, flat + 0.1, 0, 360, steps).slice(1), closed: true, light: NEON.teal },
      { points: arc(0, y + 0.36, spot + 0.14, 0.29, 0, 360, low ? 7 : 12).slice(1), closed: true, light: NEON.red },
      { points: arc(0, y - 0.34, spot + 0.14, 0.38, 0, 360, low ? 7 : 12).slice(1), closed: true, light: NEON.red },
    ];
    neon(side, rings, 0.07);
    const from = Math.asin(flat / radius);
    glowOn(side, tinted(new SphereGeometry(radius, low ? 10 : 20, low ? 3 : 7, 0, Math.PI * 2, from, Math.PI / 2 - from).rotateX(Math.PI / 2).translate(0, y, 0), 0x17191d), [...rings, { points: arc(0, y, 0, radius + 0.14, 0, 360, steps).slice(1), closed: true, light: NEON.white }], 0.42);
    glowOn(side, tinted(new CylinderGeometry(flat, flat, 0.01, low ? 10 : 20, 1).rotateX(Math.PI / 2).translate(0, y, spot), 0x6a675e), rings.slice(0, 1), 0.3);
    // 球桿：漆成木頭色的鐵片，兩邊各一根管子，往桿頭收細。
    const along = (t: number, wide: number): Point => [outward * lerp(-2.95, 2.6, t) - wide * 0.75, y + lerp(-3.4, 3.1, t) + outward * wide * 0.66, 0.05];
    const shaft = (from: number, to: number): Tube[] => [1, -1].map((edge) => ({ points: [along(from, edge * lerp(0.2, 0.07, from)), along(to, edge * lerp(0.2, 0.07, to))], light: NEON.amber }));
    const cue = [...shaft(0, 0.2), ...shaft(0.81, 1), { points: [along(0, 0.2), along(0, -0.2)], light: NEON.amber }];
    neon(side, cue, 0.05);
    const corners = (from: number, to: number): Vector3[] => [along(from, -outward * lerp(0.2, 0.07, from)), along(to, -outward * lerp(0.2, 0.07, to)), along(to, outward * lerp(0.2, 0.07, to)), along(from, outward * lerp(0.2, 0.07, from))].map(([px, py]) => new Vector3(px, py, 0.01));
    glowOn(side, polygons([corners(0, 0.2), corners(0.81, 1)], 0xc08a4c, new Vector3(0, y, -5)), cue, 0.14);
  });
  // 牆上伸出來的鋼架：兩根橫桿與一根斜的拉桿。
  parts.metal.push(
    only(bar([x, y + 0.9, 0], [x, y + 0.9, z - 1.8], 0.16, DARK_STEEL), 'left', 'right', 'up', 'down'),
    only(bar([x, y - 0.9, 0], [x, y - 0.9, z - 1.8], 0.16, DARK_STEEL), 'left', 'right', 'up', 'down'),
    only(bar([x, y + 3.2, 0], [x, y + 1.95, z], 0.07, DARK_STEEL), 'left', 'right', 'up', 'down'),
    solid(x - 0.3, x + 0.3, y - 1.3, y + 1.3, 0, 0.1, DARK_STEEL),
  );
}

/** 磚牆上緣：挑出來的磚一層一層，中間一排齒。 */
function cornice({ parts, low }: Shop): void {
  parts.brick.push(strip(X0, X1, 16.9, 17.2, 0, 0.14, shade(BRICK, 1.1)), strip(X0, X1, 18.3, 18.7, 0, 0.42, shade(BRICK, 1.08)), strip(X0, X1, 18.7, 19.5, 0, 0.56, shade(BRICK, 0.94)));
  const pitch = low ? 2.4 : 1.2;
  for (let x = X0 + 0.3; x + pitch / 2 < X1; x += pitch) {
    const tooth = block(x, x + pitch / 2, 17.5, 18.3, 0, 0.34, BRICK);
    parts.brick.push(low ? only(tooth, 'front', 'down') : only(tooth, 'front', 'left', 'right', 'down'));
  }
}

function build(shop: Shop): void {
  const { parts, options, low } = shop;
  const { detail } = options;
  parts.brick.push(wall([X0, X1, 0, 19.5], 0, BRICK, [[DOOR.x0, DOOR.x1, 0, DOOR.top], ...BAYS.map(([a, b]) => [a, b, SILL, CROWN] as const)], 0.9));
  shell(parts, parts.brick, { x0: X0, x1: X1, back: BACK, front: 0, base: 0, top: TOP, deck: 17.8, color: shade(BRICK, 0.8), cap: { height: 0.5, out: 0.7, color: STONE } });
  // 牆腳與窗台之間的石頭、窗上的磚拱與拱心石、墨綠的窗框。
  parts.stone.push(strip(DOOR.x1, X1, 0, 0.9, 0, 0.16, shade(STONE, 0.8)), solid(X0, DOOR.x0, 0, 0.9, 0, 0.16, shade(STONE, 0.8)));
  const steps = low ? 5 : 13;
  for (const [a, b] of BAYS) {
    const middle = (a + b) / 2;
    parts.brick.push(archHead(a, b, SPRING, CROWN, 0, 0.9, BRICK, steps), archRing(a, b, SPRING, CROWN, 0.75, 0, 0.09, [shade(BRICK, 0.72), shade(BRICK, 0.86)], steps));
    parts.stone.push(solid(middle - 0.36, middle + 0.36, CROWN - 0.1, CROWN + 1, 0, 0.2, STONE), solid(a - 0.3, b + 0.3, SILL - 0.34, SILL, -0.9, 0.3, STONE));
    const third = (b - a) / 3;
    glazing(parts, -0.8, [a + 0.1, a + third, b - third, b - 0.1], [SILL + 0.1, 8, CROWN], GREEN, 0.22, 0.3);
    parts.stains.push(stain(middle, b - a, SILL - 0.34, low ? 3 : 7, 1.5, 0, Math.round(a * 13)));
  }
  hall(shop);
  // 招牌：黑底金邊、奶油色的字，上面四盞彎頸的燈。
  const name = signText('city_street', 'EIGHT CORNERS BILLIARDS');
  parts.trim.push(solid(-25.9, 1.3, 13, 15, 0, 0.26, 0xa98544), solid(-25.7, 1.1, 13.15, 14.85, 0, 0.3, 0x121a17));
  parts.letters.push(lettering(name, { x: -12.3, y: 13.4, z: 0.34, height: 1.18, depth: 0, color: 0xd9c08a, tracking: 0.17 }, detail));
  for (const x of [-22.4, -15.7, -9, -2.3]) {
    neckLamp(shop, x, 15.6, 2.1, 0.62, GREEN);
  }
  doorway(shop);
  eightBall(shop);
  cornice(shop);
  addressPlate(parts, -26.4, 6.2, 0);
  spout(shop, -33.5, 0, 17.6, 0x3a2f28);
  parts.trim.push(tube(0.1, 0.1, 2.6, -26.5, 1, 0.3, 0x55504a, 6));
  rooftop(shop, 17.8, [[-22, -24, 7]], [[-10, -14, 0.8], [-4, -30, 0.6]]);
}

const MASS = massOf(X0, X1, TOP);

/** 伸出來的八號球也擋鏡頭。 */
const BALL_BLOCK = { x0: BALL.x - 2.2, x1: BALL.x + 2.2, front: BALL.z + 2.4, back: 0, base: 12.6, top: 18.2 };

export const BILLIARDS: NightBuilding = { build, blocks: [MASS, BALL_BLOCK], lights: LIGHTS, solids: hollowed(MASS, DOOR) };
