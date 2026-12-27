// 3-4 坡道通下去的那一層：從頂樓只看得到坡道口裡面的一截。日光燈比頂樓的燈冷，地上一灘一灘的光、停著的車、
// 漆著樓層的柱子，對面的胸牆外面就是真的街。口的上面是燈號：西邊的往下，東邊的只上不下。
// 場地光的格子只到 y = 0：底下的光自己算（cityGarageKit.ts 的 underLamps），全部放進 inside。
import { Vector3, type BufferGeometry } from 'three';
import type { LightPanel } from '../render/lightBake';
import { tinge } from './backyardHouses';
import { parkedCar, type CarShape } from './cityGarageCars';
import { grid, hazard, SIDES, underLamps, type Lamps } from './cityGarageKit';
import { DOWNSTAIRS, EAST, HEAD, NORTH, onWall, RAMP_END, RISE, WEST } from './garageRooftopKit';
import { glowing } from './interiorKit';
import { bar, block, only, polygons } from './partShapes';
import { PAINT_COLORS, paintArrow } from './paving';
import { flatNumber, lettering } from './signLetters';
import { panel, type BuildingOptions, type Parts } from './storefrontKit';

interface RampSigns {
  readonly exit: string;
  readonly stay: string;
  readonly clearance: string;
}

const FLOOR = -RISE;
/** 日光燈吊在多高：離地 7 ft 6 in。 */
const TUBES_Y = 2.5;
/** 樓下的識別色：頂樓是深紫，這一層是藍綠。 */
const TEAL = 0x2f6a70;

/** 坡道口上緣底下的防潮燈：照亮坡道的下半截。 */
const MOUTH = { y: HEAD - 0.3, z: -RAMP_END - 0.35 } as const;
export const MOUTH_LIGHTS: readonly LightPanel[] = DOWNSTAIRS.map(([x0, x1]) => ({
  at: [(x0 + x1) / 2, MOUTH.y, MOUTH.z],
  facing: 'down',
  size: [4, 0.3],
  color: 0xdce8ff,
  strength: 2.2,
}));

/** 每個口裡面停著的車：[樣子, 漆, 離口的中線多遠]；第一台從口外一定看得到。 */
const CARS: readonly (readonly (readonly [shape: CarShape, paint: number, x: number])[])[] = [
  [['crossover', 0x64727c, 0], ['sedan', 0x7e2a26, 8.5], ['hatch', 0xb9b5aa, -8.5]],
  [['hatch', 0x35557c, 4.5], ['sedan', 0xb4b0a6, -4], ['van', 0x8f8a7e, 13]],
];

/** 樓下的地，從坡道底往北：截水溝、輪子壓出來的痕跡、分割縫、車格裡的油、箭頭。west 是車開下來的那一條，溝的後面多一條停止線。 */
function ground(middle: number, x0: number, x1: number, west: boolean, low: boolean): BufferGeometry[] {
  const deep = RAMP_END + NORTH;
  /** 貼著地的一塊：離坡道底 from 到 to。 */
  const flat = (a: number, b: number, from: number, to: number, lift: number, color: number): BufferGeometry =>
    grid([a, FLOOR + lift, -RAMP_END - from], [b - a, 0, 0], [0, 0, from - to], low ? 2 : Math.ceil((b - a) / 3), low ? 1 : Math.ceil((to - from) / 3), color);
  const band = (away: number, half: number): number => Math.exp(-((away / half) ** 2));
  const worn = (x: number, z: number): number => {
    const [across, out] = [Math.abs(x - middle), -RAMP_END - z];
    const tracks = band(across - 2.5, 0.8) * Math.min(1, Math.max(0, (14 - out) / 6)) + 0.8 * (band(out - 6.5, 0.9) + band(out - 11.5, 0.9));
    const oil = band(Math.hypot(((x - middle + 38.25) % 8.5) - 4.25, out - 24), 1.7);
    return 1 - 0.17 * tracks - 0.4 * oil + 0.05 * Math.sin(0.9 * x + 1.7 * Math.sin(0.6 * z)) * Math.sin(0.8 * z + 1.3 * Math.sin(0.5 * x));
  };
  const [slab, joint] = [0x9d988d, 0x4c4943];
  return [
    tinge(grid([x0, FLOOR, -RAMP_END], [x1 - x0, 0, 0], [0, 0, deep], low ? 6 : 34, low ? 6 : 36, slab), (x, _y, z) => worn(x, z)),
    ...[9, 18].map((out) => flat(x0, x1, out - 0.04, out + 0.04, 0.01, joint)),
    ...[-13, 0, 13].filter((dx) => middle + dx > x0).map((dx) => flat(middle + dx - 0.04, middle + dx + 0.04, 0, -deep, 0.01, joint)),
    flat(middle - 5.8, middle + 5.8, 0.2, 1.2, 0.02, 0x74756f),
    flat(middle - 5.7, middle + 5.7, 0.32, 1.08, 0.03, 0x232423),
    ...Array.from({ length: low ? 0 : 24 }, (_, index) => flat(middle - 5.6 + index * 0.475, middle - 5.4 + index * 0.475, 0.32, 1.08, 0.04, 0x74756f)),
    ...(west ? [flat(middle - 5.4, middle + 5.4, 2.4, 3.4, 0.02, PAINT_COLORS.white)] : []),
    paintArrow({ kind: 'arrow', x: middle, z: west ? -27 : -25.5, headingDeg: west ? 90 : 180 }, PAINT_COLORS.white).translate(0, FLOOR, 0),
    ...[-12.75, -4.25, 4.25, 12.75].map((dx) => flat(middle + dx - 0.17, middle + dx + 0.17, 18, -deep, 0.03, 0xd8d4c8)),
  ];
}

/** 一個口裡面看得到的那一塊；middle 是口的中線。 */
function bay(middle: number, cars: (typeof CARS)[number], options: BuildingOptions): BufferGeometry[] {
  const low = options.detail === 'low';
  const [x0, x1] = [Math.max(WEST, middle - 17), Math.min(EAST, middle + 17)];
  const tubes = [-26, -41].flatMap((z) => [-6, 7].map((dx) => [middle + dx, TUBES_Y, z] as const));
  const light: Lamps = { at: tubes, power: 13, fill: 0.07, tint: [0.92, 0.99, 1.05] };
  const deep = NORTH + RAMP_END;
  /** 朝東或朝西的一面牆：下半是識別色。 */
  const side = (x: number, way: 1 | -1): BufferGeometry[] =>
    [[FLOOR, -1.4, TEAL], [-1.4, HEAD + 0.6, 0xc9c6bb]].map(([a = 0, b = 0, color = 0]) =>
      way > 0 ? grid([x, a, -RAMP_END], [0, 0, deep], [0, b - a, 0], low ? 4 : 8, low ? 1 : 2, color) : grid([x, a, NORTH], [0, 0, -deep], [0, b - a, 0], low ? 4 : 8, low ? 1 : 2, color),
    );
  const column = (x: number): BufferGeometry[] => [
    only(block(x - 0.8, x + 0.8, FLOOR, -0.8, -36.8, -35.2, TEAL), ...SIDES.slice(0, 3)),
    only(block(x - 0.8, x + 0.8, -0.8, HEAD + 0.6, -36.8, -35.2, 0xc9c6bb), ...SIDES.slice(0, 3)),
    flatNumber(4, x, -1.9, -35.15, 1.3, 0xe6e0cf),
  ];
  const parked = cars.slice(0, low ? 1 : 3).map(([shape, paint, x]) => {
    const car = parkedCar(shape, paint, options, true);
    const place = (piece: BufferGeometry): BufferGeometry => piece.rotateY(Math.PI).translate(middle + x, FLOOR, -52.4);
    return [...car.gloss.map((piece) => underLamps(place(piece), light, 0.8)), ...car.dull.map((piece) => underLamps(place(piece), light)), ...car.glow.map(place)];
  });
  return [
    ...[...ground(middle, x0, x1, middle < 0, low), ...side(x0, 1), ...side(x1, -1), ...[-13, 13].filter((dx) => middle + dx > x0 + 1).flatMap((dx) => column(middle + dx))].map((piece) => underLamps(piece, light)),
    // 對面的胸牆，上面是開口。
    ...[grid([x0, FLOOR, NORTH], [x1 - x0, 0, 0], [0, 3.5, 0], low ? 4 : 10, 1, 0x9a978d), only(block(x0, x1, -1.6, -1.5, NORTH - 1.5, NORTH, 0xa5a196), 'up')].map((piece) => underLamps(piece, light)),
    ...tubes.flatMap(([x, y, z]) => [
      glowing(only(block(x - 2, x + 2, y - 0.14, y, z - 0.09, z + 0.09, 0), ...SIDES), [2.1, 2.4, 2.6]),
      glowing(only(block(x - 2.1, x + 2.1, y, y + 0.22, z - 0.24, z + 0.24, 0), ...SIDES), [0.3, 0.32, 0.33]),
      ...(low ? [] : [-1.6, 1.6]).map((dx) => glowing(bar([x + dx, y + 0.2, z], [x + dx, HEAD + 0.6, z], 0.04, 0), [0.1, 0.1, 0.1])),
    ]),
    ...parked.flat(),
  ];
}

/** 車道燈號：黑色的燈箱，一點一點的 LED 排成往下的綠箭頭或紅色的叉。中心在 (x, y)，朝 +Z。 */
function laneSignal(parts: Parts, x: number, y: number, open: boolean, lampsLit: boolean): void {
  const half = 0.85;
  const thin = 0.13;
  const stroke = (from: readonly [number, number], to: readonly [number, number]): Vector3[] => {
    const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
    const long = Math.hypot(dx, dy);
    const [nx, ny] = [(-dy / long) * thin, (dx / long) * thin];
    return [[from[0] - nx, from[1] - ny], [to[0] - nx, to[1] - ny], [to[0] + nx, to[1] + ny], [from[0] + nx, from[1] + ny]].map(([px = 0, py = 0]) => new Vector3(x + px, y + py, 0.36));
  };
  const symbol = open ? [stroke([0, 0.55], [0, -0.32]), stroke([-0.42, -0.1], [0.05, -0.56]), stroke([0.42, -0.1], [-0.05, -0.56])] : [stroke([-0.5, -0.5], [0.5, 0.5]), stroke([-0.5, 0.5], [0.5, -0.5])];
  const on = lampsLit ? 1 : 0.2;
  parts.trim.push(
    only(block(x - half, x + half, y - half, y + half, 0, 0.3, 0x17181a), ...SIDES),
    // 遮陽的帽簷。
    only(block(x - half, x + half, y + half, y + half + 0.05, 0.3, 0.85, 0x17181a), ...SIDES),
  );
  // 三筆疊在一起：一筆比一筆往前一點。
  parts.inside.push(...symbol.map((face, index) => glowing(polygons([face], 0, new Vector3(x, y, -9)).translate(0, 0, 0.02 * index), open ? [0.1 * on, 2 * on, 0.55 * on] : [2.4 * on, 0.13 * on, 0.07 * on])));
}

/** 牌子：白漆的鐵板與紅字或黑字，被旁邊的燈號與坡道口的燈照著。 */
function plate(parts: Parts, text: string, x: number, y: number, height: number, half: number, board: number, ink: number, options: BuildingOptions): void {
  parts.matte.push(
    only(block(x - half, x + half, y - 0.32 * height, y + 1.32 * height, 0, 0.08, board), ...SIDES),
    lettering(text, { x, y, z: 0.11, height, depth: 0, color: ink }, options.detail),
  );
}

export function levelBelow(parts: Parts, { exit, stay, clearance }: RampSigns, options: BuildingOptions): void {
  const { detail, lampsLit } = options;
  const [east, west] = DOWNSTAIRS.map(([x0, x1]) => (x0 + x1) / 2);
  if (east === undefined || west === undefined) {
    return;
  }
  parts.inside.push(...bay(east, CARS[0] ?? [], options), ...bay(west, CARS[1] ?? [], options));
  for (const x of [east, west]) {
    const { y, z } = MOUTH;
    parts.trim.push(only(block(x - 2.1, x + 2.1, y + 0.12, HEAD, z - 0.2, z + 0.2, 0xb9bbb8), ...SIDES, 'back'));
    parts.inside.push(glowing(only(block(x - 2, x + 2, y - 0.05, y + 0.12, z - 0.15, z + 0.15, 0), ...SIDES, 'back'), lampsLit ? [2.2, 2.5, 2.7] : [0.5, 0.5, 0.5]));
  }
  onWall(parts, 'south', -RAMP_END, 0, (wall) => {
    laneSignal(wall, west - 3.2, 6, true, lampsLit);
    plate(wall, exit, west + 1.2, 5.6, 0.9, 1.9, 0xe4e1d8, 0x1d1c1a, options);
    laneSignal(wall, east - 3.9, 6, false, lampsLit);
    plate(wall, stay, east + 1.2, 5.78, 0.5, 2.6, 0xe4e1d8, 0xa3241b, options);
  });
  // 限高桿：兩條鏈子從牆上吊下來，車頂先碰到它。
  // 坡道在桿子底下已經高了 1 in。
  const [barY, barZ, half] = [FLOOR + 6.77, -RAMP_END + 0.9, 4.6];
  const board = (a: number, b: number): BufferGeometry => only(block(west + a, west + b, barY, barY + 0.75, barZ - 0.05, barZ, 0xd3a01c), 'front', 'left', 'right', 'down', 'up', 'back');
  const dim = (piece: BufferGeometry): BufferGeometry => tinge(piece, () => 0.34);
  const face = (a: number, b: number): BufferGeometry => hazard([west + a, west + b, barY, barY + 0.75], barZ + 0.02, 0.7);
  parts.inside.push(
    ...[board(-half, half), face(-half, -3.1), face(3.1, half), panel(west - 3.1, west + 3.1, barY, barY + 0.75, barZ + 0.02, 0xd3a01c), lettering(clearance, { x: west, y: barY + 0.17, z: barZ + 0.05, height: 0.42, depth: 0, color: 0x14130f }, detail)].map(dim),
    ...[-3.9, 3.9].map((dx) => dim(bar([west + dx, barY + 0.72, barZ - 0.02], [west + dx, HEAD + 1.4, -RAMP_END + 0.05], 0.06, 0x8a8c8a))),
  );
}
