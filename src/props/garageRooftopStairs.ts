// 3-4 樓梯間的裡面，隔著玻璃看得到：往下的樓梯、往上半層到屋頂檢修口的樓梯、鐵欄杆、不鏽鋼的電梯門、繳費機、平面圖。
// 頂樓的甲板是 y = 0，x、z 是關卡的座標。這裡在烘好的光外面：燈光自己算，全部放進 inside。
import { Vector3, type BufferGeometry } from 'three';
import { tinge } from './backyardHouses';
import { grid, SIDES, underLamps, type Lamps } from './cityGarageKit';
import { VIOLET } from './garageRooftopKit';
import { glowing } from './interiorKit';
import { block, cylinder, only, polygons, shade } from './partShapes';
import { flatNumber } from './signLetters';
import { panel, type BuildingOptions, type Parts } from './storefrontKit';
import { pipe } from './tubes';

const ROOM = { west: 5.35, east: 22.4, north: -53.4, south: -36.6, ceiling: 12.2 } as const;
/** 門口往裡退的那一塊，牆的這一邊。 */
const NOOK = { x0: 7.4, x1: 15.6, z: -39.6 } as const;
/** 電梯井：西牆與南牆。 */
const SHAFT = { x: 13.2, z: -46.5 } as const;
/** 一階的高與深；樓梯從哪裡開始、中間的平台從哪裡開始。 */
const [RISER, TREAD, STEPS] = [0.625, 0.917, 8];
const FOOT = -43.2;
const LANDING = FOOT - (STEPS - 1) * TREAD;
/** 往上的在窗邊，往下的在它旁邊。 */
const UP = [5.55, 9] as const;
const DOWN = [9.35, 12.95] as const;

const CREAM = 0xe4dcc4;
const DADO = 0xa79f92;
const STEEL = 0x33363c;
const STAINLESS = 0xb7b6b0;
const RED = 0xa3261c;

/** 天花板上的兩盞燈；一盞順著門口，一盞在樓梯上面。 */
const FIXTURES = [{ x0: 13.4, x1: 17.4, z0: -43.4, z1: -42.4 }, { x0: 9, x1: 10, z0: -51, z1: -47 }] as const;
const LIGHT: Lamps = {
  at: [[14.4, 11.6, -42.9], [16.4, 11.6, -42.9], [9.5, 11.6, -48], [9.5, 11.6, -50]],
  power: 17,
  fill: 0.17,
  tint: [1, 0.86, 0.6],
};

/** 四面看得到的一塊。 */
const lump = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: number): BufferGeometry => only(block(x0, x1, y0, y1, z0, z1, color), ...SIDES, 'back');

/** 牆、地、天花板：下半是耐髒的灰漆，一條紫線，上半奶油色。 */
function shell(low: boolean): BufferGeometry[] {
  const { west, east, north, south, ceiling } = ROOM;
  const cells = (feet: number): number => Math.max(1, Math.round(feet / (low ? 5 : 1.7)));
  const bands = [[-5, 3.2, DADO], [3.2, 3.6, VIOLET], [3.6, ceiling, CREAM]] as const;
  /** 朝南（z）、朝東（x）、朝西（x）的一面牆，照高度換漆。 */
  const upright = (at: number, from: number, to: number, facing: 'south' | 'east' | 'west', y0: number, y1: number = ceiling): BufferGeometry[] =>
    bands.filter(([low0, high0]) => low0 < y1 && high0 > y0).map(([low0, high0, color]) => {
      const [a, b] = [Math.max(low0, y0), Math.min(high0, y1)];
      const [columns, rows] = [cells(to - from), cells(b - a)];
      return facing === 'south'
        ? grid([from, a, at], [to - from, 0, 0], [0, b - a, 0], columns, rows, color)
        : facing === 'east'
          ? grid([at, a, to], [0, 0, from - to], [0, b - a, 0], columns, rows, color)
          : grid([at, a, from], [0, 0, to - from], [0, b - a, 0], columns, rows, color);
    });
  const floor = (x0: number, x1: number, z0: number, z1: number, y = 0): BufferGeometry => grid([x0, y, z1], [x1 - x0, 0, 0], [0, 0, z0 - z1], cells(x1 - x0), cells(z1 - z0), 0x8d877d);
  return [
    ...upright(north, west, SHAFT.x, 'south', -5),
    ...upright(SHAFT.x, north, SHAFT.z, 'west', -5),
    ...upright(SHAFT.z, SHAFT.x, east, 'south', 0),
    ...upright(east, SHAFT.z, south, 'west', 0),
    // 窗的四周。
    ...upright(west, north, south, 'east', 0, 3),
    ...upright(west, north, -50, 'east', 3, 11.4),
    ...upright(west, -40, south, 'east', 3, 11.4),
    ...upright(west, north, south, 'east', 11.4),
    floor(west, east, FOOT, NOOK.z),
    floor(SHAFT.x, east, SHAFT.z, FOOT),
    floor(west, NOOK.x0, NOOK.z, south),
    floor(NOOK.x1, east, NOOK.z, south),
    // 往下的樓梯井：平台與四周的牆。
    floor(west, SHAFT.x, north, FOOT, -5),
    ...upright(west, north, FOOT, 'east', -5, 0),
    ...upright(SHAFT.x, SHAFT.z, FOOT, 'west', -5, 0),
    grid([SHAFT.x, -5, FOOT], [west - SHAFT.x, 0, 0], [0, 5, 0], cells(SHAFT.x - west), cells(5), DADO),
    grid([west, ceiling, north], [east - west, 0, 0], [0, 0, south - north], cells(east - west), cells(south - north), 0xe8e2d2),
  ];
}

/** 一段樓梯，從樓板往北；way = 1 往上、−1 往下。踏步的前緣有一條淺色的止滑條。 */
function flight([x0, x1]: readonly [number, number], way: 1 | -1, low: boolean): BufferGeometry[] {
  const faces: Vector3[][] = [];
  const colors: number[] = [];
  const add = (color: number, ...points: readonly (readonly [number, number, number])[]): void => {
    faces.push(points.map((point) => new Vector3(...point)));
    colors.push(color);
  };
  for (let step = 0; step < STEPS; step += 1) {
    const z = FOOT - step * TREAD;
    const [from, to] = [way * step * RISER, way * (step + 1) * RISER];
    if (way > 0) {
      add(0x77736c, [x0, from, z], [x1, from, z], [x1, to, z], [x0, to, z]);
    }
    if (step < STEPS - 1) {
      add(0x9b958a, [x0, to, z], [x1, to, z], [x1, to, z - TREAD], [x0, to, z - TREAD]);
      if (!low) {
        add(0xd9c98c, [x0 + 0.1, to + 0.015, z - 0.03], [x1 - 0.1, to + 0.015, z - 0.03], [x1 - 0.1, to + 0.015, z - 0.17], [x0 + 0.1, to + 0.015, z - 0.17]);
      }
    }
  }
  // 兩側的鋼樑與底下的斜板。
  const slope = [[FOOT + 0.25, way > 0 ? 0 : -0.15], [LANDING, way * STEPS * RISER - 0.15]] as const;
  const [[southZ, southY], [northZ, northY]] = slope;
  const beam = (a: number, b: number): BufferGeometry =>
    polygons(
      [
        ...[a, b].map((x) => [[x, southY - 0.4, southZ], [x, southY + 0.55, southZ], [x, northY + 0.55, northZ], [x, northY - 0.4, northZ]] as const),
        [[a, southY + 0.55, southZ], [b, southY + 0.55, southZ], [b, northY + 0.55, northZ], [a, northY + 0.55, northZ]] as const,
        [[a, southY - 0.4, southZ], [b, southY - 0.4, southZ], [b, southY + 0.55, southZ], [a, southY + 0.55, southZ]] as const,
      ].map((face) => face.map((point) => new Vector3(...point))),
      STEEL,
      new Vector3((a + b) / 2, (southY + northY) / 2, (southZ + northZ) / 2),
    );
  add(0x8b867b, [x0, northY - 0.3, northZ], [x1, northY - 0.3, northZ], [x1, southY - 0.3, southZ], [x0, southY - 0.3, southZ]);
  return [polygons(faces, colors), beam(x0 - 0.13, x0), beam(x1, x1 + 0.13)];
}

/** 一排鐵欄杆：扶手、中間的橫桿、立柱。from、to 是腳邊的 [x, y, z]。 */
function railing(from: readonly [number, number, number], to: readonly [number, number, number], low: boolean): BufferGeometry[] {
  const along = (t: number, up: number): [number, number, number] => [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t + up, from[2] + (to[2] - from[2]) * t];
  const posts = Math.max(1, Math.round(Math.hypot(to[0] - from[0], to[2] - from[2]) / (low ? 3.6 : 2.2)));
  const sides = low ? 4 : 6;
  return [
    pipe([along(0, 3.05), along(1, 3.05)], 0.085, 0x5b4a3c, sides),
    ...(low ? [1.6] : [0.75, 1.3, 1.85, 2.4]).map((up) => pipe([along(0, up), along(1, up)], 0.035, STEEL, 4)),
    ...Array.from({ length: posts + 1 }, (_, post) => pipe([along(post / posts, 0), along(post / posts, 3)], 0.055, STEEL, 4)),
  ];
}

/** 電梯：拉絲不鏽鋼的兩扇門、門框、樓層燈、按鈕。朝 +Z，牆面在 z，x 是門的中心。 */
function elevator(x: number, z: number, { detail }: BuildingOptions): { readonly metal: BufferGeometry[]; readonly glow: BufferGeometry[] } {
  const low = detail === 'low';
  const [half, high, jamb] = [1.75, 7, 0.32];
  const frame = shade(STAINLESS, 0.78);
  return {
    metal: [
      ...[-half, 0.02].map((from) =>
        // 拉絲的鋼板：一道一道直的明暗，越往上越亮。
        tinge(grid([x + from, 0.05, z + 0.05], [half - 0.02, 0, 0], [0, high - 0.05, 0], low ? 3 : 8, low ? 2 : 5, STAINLESS), (px, py) => (0.5 + 0.45 * Math.sin(px * 2.6 + 0.4) ** 2) * (0.7 + 0.05 * py)),
      ),
      lump(x - half - jamb, x - half, 0, high + jamb, z, z + 0.22, frame),
      lump(x + half, x + half + jamb, 0, high + jamb, z, z + 0.22, frame),
      lump(x - half, x + half, high, high + jamb, z, z + 0.22, frame),
      panel(x - 0.02, x + 0.02, 0.05, high, z + 0.07, 0x120f0c),
      lump(x - 0.75, x + 0.75, high + 0.55, high + 1.25, z, z + 0.08, 0x121110),
      lump(x + half + 0.75, x + half + 1.1, 3.3, 4.2, z, z + 0.05, STAINLESS),
    ],
    glow: [
      glowing(flatNumber(5, x + 0.18, high + 0.9, z + 0.11, 0.46, 0xffffff), [2.6, 0.62, 0.12]),
      // 往下的箭頭：頂樓只能往下。
      glowing(polygons([[new Vector3(x - 0.5, high + 1.02, z + 0.11), new Vector3(x - 0.33, high + 0.74, z + 0.11), new Vector3(x - 0.16, high + 1.02, z + 0.11)]], 0), [2.2, 0.52, 0.1]),
      glowing(cylinder(0.085, 0.085, 0.04, 0, 0, 0, 0, low ? 6 : 12).rotateX(Math.PI / 2).translate(x + half + 0.925, 3.78, z + 0.07), [2.6, 1.7, 0.7]),
    ],
  };
}

/** 停車場的平面圖：鋁框、紙、兩排車格與坡道，紅點是「你在這裡」。朝 +Z，中心在 (0, 0, 0)。 */
function map(low: boolean): BufferGeometry[] {
  const [wide, high] = [1.7, 1.15];
  const paper = [panel(-wide, wide, -high, high, 0.06, 0xe8e6da), panel(-wide, wide, high - 0.34, high, 0.08, VIOLET)];
  const plan = [
    panel(-1.4, 1.4, -0.9, 0.62, 0.08, 0xb9bfc4),
    ...[-0.86, -0.3, 0.02, 0.42].map((y) => panel(-1.3, 1.3, y, y + 0.14, 0.1, 0x7f93a6)),
    ...[-1.2, -0.75, 0.2, 0.62].map((x) => panel(x, x + 0.22, -0.4, 0.2, 0.12, 0x5d6166)),
    panel(0.55, 1, 0.36, 0.6, 0.12, 0xd9b45a),
  ];
  return [
    lump(-wide - 0.1, wide + 0.1, -high - 0.1, high + 0.1, 0, 0.05, 0x9b9a95),
    ...paper,
    ...(low ? plan.slice(0, 5) : plan),
    cylinder(0.08, 0.08, 0.02, 0, 0, 0, 0xd0281c, 8).rotateX(Math.PI / 2).translate(0.72, 0.28, 0.14),
  ];
}

/** 自動繳費機：靠著東牆，朝西；亮著的螢幕與三個投幣、票口。 */
function payStation(): { readonly solid: BufferGeometry[]; readonly glow: BufferGeometry[] } {
  const [x, z0, z1] = [21, -42.4, -40.4];
  const inset = (y0: number, y1: number, a: number, b: number, color: number, out = 0.03): BufferGeometry => only(block(x - out, x, y0, y1, a, b, color), 'left', 'up', 'down', 'front', 'back');
  return {
    solid: [
      lump(x, ROOM.east, 0, 5.6, z0, z1, 0x4a4d52),
      inset(4.9, 5.6, z0, z1, VIOLET),
      inset(0, 0.3, z0, z1, 0x1c1d1f),
      ...[[-41.9, -41.5], [-41.3, -40.9]].map(([a = 0, b = 0]) => inset(2.55, 2.75, a, b, 0x16171a, 0.05)),
      inset(1.5, 1.95, -41.8, -41, 0x16171a, 0.05),
    ],
    glow: [
      glowing(only(block(x - 0.06, x, 3.35, 4.5, -42.05, -40.75, 0), 'left'), [0.2, 0.62, 0.95]),
      glowing(only(block(x - 0.08, x, 3.9, 4.3, -41.85, -40.95, 0), 'left'), [1.3, 1.45, 1.5]),
      ...[[-41.9, -41.5], [-41.3, -40.9]].map(([a = 0, b = 0]) => glowing(only(block(x - 0.08, x, 2.85, 2.92, a, b, 0), 'left'), [0.3, 1.8, 0.5])),
    ],
  };
}

/** 滅火器：紅色的鋼瓶掛在牆上。 */
const extinguisher = (x: number, z: number, low: boolean): BufferGeometry[] => [
  cylinder(0.21, 0.21, 1.25, x, 2.6, z + 0.26, RED, low ? 6 : 12),
  cylinder(0.07, 0.19, 0.2, x, 3.85, z + 0.26, RED, low ? 6 : 12),
  lump(x - 0.07, x + 0.13, 4.02, 4.2, z + 0.18, z + 0.34, 0x1b1b1c),
];

export function stairHall(parts: Parts, options: BuildingOptions): void {
  const low = options.detail === 'low';
  const { metal, glow } = elevator(18.4, SHAFT.z, options);
  const kiosk = payStation();
  const top = STEPS * RISER;
  const furnishing = [
    ...flight(UP, 1, low),
    ...flight(DOWN, -1, low),
    // 半層高的平台：檢修用的鐵梯從這裡爬到屋頂的掀蓋。
    only(block(ROOM.west, SHAFT.x, top - 0.45, top, ROOM.north, LANDING, 0x9b958a), 'up', 'down', 'front'),
    ...[-0.75, 0.75].map((side) => lump(11.4 + side - 0.05, 11.4 + side + 0.05, top, ROOM.ceiling, ROOM.north + 0.45, ROOM.north + 0.55, STEEL)),
    ...Array.from({ length: low ? 4 : 7 }, (_, rung) => pipe([[10.65, top + 0.9 + rung * (low ? 1.7 : 0.95), ROOM.north + 0.5], [12.15, top + 0.9 + rung * (low ? 1.7 : 0.95), ROOM.north + 0.5]], 0.05, STEEL, 4)),
    lump(10.3, 12.5, ROOM.ceiling - 0.12, ROOM.ceiling, ROOM.north + 0.1, ROOM.north + 2.3, 0x6a6a66),
    // 欄杆：往上的兩側、平台的邊、往下的樓梯口旁邊。
    ...railing([UP[0], 0.1, FOOT], [UP[0], top, LANDING], low),
    ...railing([UP[1], 0.1, FOOT], [UP[1], top, LANDING], low),
    ...railing([UP[1] + 0.15, top, LANDING - 0.1], [SHAFT.x - 0.1, top, LANDING - 0.1], low),
    ...railing([DOWN[1] + 0.15, 0, SHAFT.z + 0.1], [DOWN[1] + 0.15, 0, FOOT], low),
    ...map(low).map((piece) => piece.rotateY(-Math.PI / 2).translate(SHAFT.x, 9.6, -51.4)),
    ...map(low).map((piece) => piece.rotateY(-Math.PI / 2).translate(ROOM.east, 5.6, -44.3)),
    ...extinguisher(14.5, SHAFT.z, low),
    ...kiosk.solid,
    // 進門的橡膠墊。
    only(block(8.6, 14.4, 0, 0.05, -42.6, -39.7, 0x2a2826), 'up', 'front'),
  ];
  // 往下的樓梯間一路暗下去。
  const sunk = (_x: number, y: number): number => (y < 0 ? Math.max(0.25, 1 + 0.16 * y) : 1);
  parts.inside.push(
    ...[...shell(low), ...furnishing].map((piece) => tinge(underLamps(piece, LIGHT), sunk)),
    ...metal.map((piece) => underLamps(piece, LIGHT, 0.6)),
    ...glow,
    ...kiosk.glow,
    ...FIXTURES.map(({ x0, x1, z0, z1 }) => glowing(lump(x0, x1, ROOM.ceiling - 0.3, ROOM.ceiling, z0, z1, 0), [2.7, 2.35, 1.7])),
  );
}
