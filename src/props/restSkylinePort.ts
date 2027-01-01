// 休息站西北邊的貨櫃碼頭：岸邊的橋式起重機（吊臂有的放下、有的收起來，頂上紅燈）、一疊一疊的貨櫃與門型吊車、
// 三十公尺高的照明塔、靠在岸邊的貨櫃船。單位是公尺。
import { BOX_SIZE, HARBOUR, harboured, ROOMS, type Uplight } from '../materials/harbourNight';
import { few } from './airfieldKit';
import type { Point } from './partShapes';
import { beam, crate, lamp, pool, RED, ribbon, sheet, step, times, WARM, WHITE, type Skyline, type Spot } from './restSkylineKit';

/** 岸壁：從哪裡開始、往哪個方向；水在它的右邊（東北）。 */
const QUAY = { from: [-128, -205], turnDeg: 305 } as const;
const OUT = QUAY.turnDeg + 90;
/** 沿著岸壁 along、離岸往陸地 inland。 */
const onQuay = (along: number, inland: number): Spot => step(QUAY.from, QUAY.turnDeg, along, -inland);
/** 整個場地照明塔的光。 */
const YARD: Uplight = [0.5, 0.45, 0.35, 26];

/** 橋式起重機：門型的腳跨在軌道上，大樑 42 公尺高，吊臂 44 公尺長。at 是兩條軌道的中間。 */
function crane(city: Skyline, at: Spot, color: number, raised: boolean): void {
  const { solid, detail } = city;
  const p = (ahead: number, side: number, y: number): Point => {
    const [x, z] = step(at, OUT, ahead, side);
    return [x, y, z];
  };
  const add = (from: Point, to: Point, thick: number): void => {
    solid.push(beam(from, to, thick, color, [0.5, 0.45, 0.36, 46]));
  };
  const line = (from: Point, to: Point, wide = 0.45): void => {
    solid.push(ribbon(from, to, wide, color, [0.5, 0.46, 0.38, 60]));
  };
  const [hinge, high, apex] = [17, 42, 67] as const;
  for (const side of [-9, 9]) {
    add(p(-15, side, 0), p(-15, side * 0.6, high), 1.5);
    add(p(15, side, 0), p(15, side * 0.6, high), 1.7);
    add(p(-15, side * 0.9, 13), p(15, side * 0.9, 13), 1.6);
    line(p(-15, side * 0.86, 14), p(15, side * 0.62, high - 2), 0.9);
    // 塔頂的 A 字架，往後拉住大樑的尾巴。
    add(p(15, side * 0.6, high), p(12.5, side * 0.15, apex), 1.1);
    line(p(12.5, side * 0.15, apex), p(-29, side * 0.4, high + 1), 0.55);
  }
  for (const ahead of [-15, 15]) {
    add(p(ahead, -9, 2.2), p(ahead, 9, 2.2), 1.5);
    add(p(ahead, -5.4, high - 1), p(ahead, 5.4, high - 1), 1.4);
  }
  const along = (reach: number): readonly [ahead: number, y: number] => {
    const angle = raised ? 1.38 : 0;
    return [hinge + reach * Math.cos(angle), high + 1 + reach * Math.sin(angle)];
  };
  const tip = along(44);
  for (const side of few(detail, [0], [-3.4, 3.4])) {
    add(p(-31, side, high + 1), p(hinge, side, high + 1), few(detail, 2.6, 1.7));
    add(p(hinge, side, high + 1), p(tip[0], side, tip[1]), few(detail, 2.4, 1.5));
  }
  for (const reach of few(detail, [42], [12, 27, 42])) {
    const [ahead, y] = along(reach);
    add(p(ahead, -3.4, y), p(ahead, 3.4, y), 0.9);
  }
  for (const reach of raised ? [24] : [22, 41]) {
    const [ahead, y] = along(reach);
    line(p(12.5, 0, apex), p(ahead, 0, y), 0.5);
  }
  // 機房、駕駛室（從裡面亮著）。
  for (const piece of crate(step(at, OUT, -21), OUT, [13, 7.4], [high + 2, high + 7], 0xc9cdd0)) {
    solid.push(harboured(piece, HARBOUR.paint, [0.3, 0.3, 0.28, 90]));
  }
  for (const piece of crate(step(at, OUT, raised ? 8 : 33, 4.6), OUT, [3, 2.4], [high - 3.4, high - 0.8], 0x6a7478)) {
    solid.push(harboured(piece, HARBOUR.light));
  }
  for (const reach of few(detail, [14, 34], [4, 14, 24, 34])) {
    const [ahead, y] = along(reach);
    lamp(city, p(ahead, 0, y - 1.6), 0.7, times(WHITE, 2.2));
  }
  for (const ahead of [-15, 0, 14]) {
    lamp(city, p(ahead, -5, high - 2.6), 0.75, times(WHITE, 2.6));
  }
  for (const [ahead, y] of [[12.5, apex + 1], [tip[0], tip[1] + 1.2], [-31, high + 3]] as const) {
    lamp(city, p(ahead, 0, y), 0.75, RED);
  }
  pool(city, step(at, OUT, 4), 32, [0.2, 0.19, 0.16]);
}

/** 一段貨櫃：幾個長、幾排寬、疊幾層。 */
function stack({ solid }: Skyline, at: Spot, turnDeg: number, [bays, rows, tiers]: readonly [number, number, number], seed: number, bottom = 0): void {
  const [long, high] = [bays * BOX_SIZE[0], tiers * BOX_SIZE[1]];
  for (const [index, piece] of crate(at, turnDeg, [long, rows * 2.5], [bottom, bottom + high], roofOf(seed)).entries()) {
    if (index === 4) {
      solid.push(harboured(piece, HARBOUR.paint, [0.7, 0.64, 0.52, 1e5]));
      continue;
    }
    // 短邊看到的是一排一排貨櫃的門：一格 2.5 公尺寬，貼圖座標拉成一格一個。
    const uv = piece.getAttribute('uv');
    for (let vertex = 0; vertex < uv.count; vertex += 1) {
      uv.setX(vertex, index % 2 === 0 ? (uv.getX(vertex) / 2.5) * BOX_SIZE[0] : uv.getX(vertex));
    }
    solid.push(harboured(piece, HARBOUR.boxes, [1.1, 1, 0.8, 1e5], index % 2 === 0 ? -tiers : tiers, seed + index));
  }
}
/** 最上面一層的頂：常見的幾種顏色。 */
const roofOf = (seed: number): number => [0x4a2a24, 0x2a3644, 0x6c6e6c, 0x5a4232][seed % 4] ?? 0x6c6e6c;

/** 跨在貨櫃上面的門型吊車。 */
function gantry(city: Skyline, at: Spot): void {
  const turn = QUAY.turnDeg;
  const p = (ahead: number, side: number, y: number): Point => {
    const [x, z] = step(at, turn, ahead, side);
    return [x, y, z];
  };
  for (const ahead of [-4, 4]) {
    for (const side of [-12, 12]) {
      city.solid.push(beam(p(ahead, side, 0), p(ahead, side, 22), 1, 0xa8863c, YARD));
    }
    city.solid.push(beam(p(ahead, -13.5, 22), p(ahead, 13.5, 22), 1.5, 0xa8863c, [0.3, 0.27, 0.22, 90]));
  }
  for (const side of [-12, 0, 12]) {
    lamp(city, p(0, side, 21), 0.7, times(WHITE, 2));
  }
}

function ship(city: Skyline): void {
  const { solid } = city;
  const at = (along: number): Spot => onQuay(along, -21);
  const turn = QUAY.turnDeg;
  for (const [index, piece] of crate(at(118), turn, [216, 30], [0, 10.5], 0x1c2c40).entries()) {
    solid.push(harboured(piece, HARBOUR.paint, index === 4 ? [0.2, 0.2, 0.2, 90] : [0.34, 0.33, 0.3, 90], 2.6));
  }
  // 甲板上的貨櫃，一疊一疊高低不同；中間留給艦橋。
  for (const [index, [along, tiers]] of ([[20, 3], [34, 5], [72, 5], [86, 4], [100, 5], [128, 4], [156, 3], [184, 4]] as const).entries()) {
    stack(city, at(along), turn, [1, 11, tiers], 60 + index * 3, 10.5);
  }
  for (const piece of crate(at(52), turn, [12, 28], [10.5, 36], 0xd4d8da)) {
    solid.push(harboured(piece, HARBOUR.rooms, [0.36, 0.38, 0.4, 90], ROOMS.hotel, 21));
  }
  for (const piece of crate(at(52), turn, [9, 33], [34.5, 38], 0xe0e4e6)) {
    solid.push(harboured(piece, HARBOUR.paint, [0.42, 0.45, 0.48, 1e5]));
  }
  for (const piece of crate(at(43), turn, [6, 8], [36, 45], 0xa83a2a)) {
    solid.push(harboured(piece, HARBOUR.paint, [0.3, 0.3, 0.3, 1e5]));
  }
  const [mastX, mastZ] = at(54);
  solid.push(ribbon([mastX, 38, mastZ], [mastX, 51, mastZ], 0.6, 0xd4d8da, [0.2, 0.2, 0.2, 1e5]));
  lamp(city, [mastX, 51.5, mastZ], 0.6, times(WHITE, 2));
  for (const along of [30, 66, 94, 142]) {
    const [x, z] = onQuay(along, -6);
    lamp(city, [x, 15, z], 0.6, times(WARM, 2));
  }
}

export function port(city: Skyline): void {
  const { solid, detail } = city;
  for (const [along, color, raised] of [[22, 0x964c3e, false], [88, 0x964c3e, true], [150, 0xd6dadc, false], [200, 0xd6dadc, true]] as const) {
    crane(city, onQuay(along, 17), color, raised);
  }
  // 岸壁：一道水泥的牆，水在下面。
  const [from, to] = [onQuay(-40, 0), onQuay(240, 0)];
  solid.push(harboured(sheet([[to[0], 0, to[1]], [from[0], 0, from[1]], [from[0], 1.6, from[1]], [to[0], 1.6, to[1]]], 0x6a6c6a, 1), HARBOUR.paint, [0.2, 0.19, 0.16, 1e5]));
  ship(city);

  // 堆場：一塊一塊，每塊四段，疊的高度不一樣。
  const blocks = [[6, 60], [6, 92], [6, 124], [72, 60], [72, 92], [72, 124], [138, 76], [138, 108], [-52, 76], [-52, 108]] as const;
  for (const [index, [along, inland]] of blocks.entries()) {
    for (let bay = 0; bay < 4; bay += 1) {
      const tiers = 2 + ((index * 7 + bay * 5 + (bay * index) % 3) % 4);
      stack(city, onQuay(along + (bay - 1.5) * (BOX_SIZE[0] + 0.5), inland), QUAY.turnDeg, [1, 6, tiers], index * 4 + bay);
    }
  }
  gantry(city, onQuay(14, 92));
  gantry(city, onQuay(-60, 76));
  gantry(city, onQuay(80, 60));

  // 照明塔：頂上一圈燈。
  for (const [along, inland] of few(detail, [[-22, 78], [38, 108], [104, 44]], [[-22, 78], [38, 44], [38, 108], [104, 76], [168, 92], [-84, 110]]) as readonly Spot[]) {
    const [x, z] = onQuay(along, inland);
    solid.push(ribbon([x, 0, z], [x, 33, z], 0.9, 0x9a9ea2, YARD));
    // 頂上一圈投光燈，從這裡看是並排的幾顆。
    for (const side of [-2.1, -0.7, 0.7, 2.1]) {
      const [lampX, lampZ] = step([x, z], (Math.atan2(x, -z) * 180) / Math.PI + 90, side);
      lamp(city, [lampX, 33.4, lampZ], 0.9, times(WARM, 4));
    }
    pool(city, [x, z], 42, [0.2, 0.17, 0.12], 0.3);
  }
}
