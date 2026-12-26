// 2-1 的五金行：1890 年代壓花鐵皮的店面，漆成灰藍色、線腳米白色；兩面櫥窗往中間的門斜斜收進去，上面一長條稜鏡玻璃。
// 牆邊擺著獨輪車、鐵桶、一棧板的袋子、插滿掃把鏟子的木桶與一把長梯；鐵架上吊著一個大鐵桶、桶裡一顆大螺栓，是店的招牌。
// 店內在 northShopRooms.ts。單位是英尺。
import { Vector3, type BufferGeometry } from 'three';
import { createRng } from '../core/rng';
import { signText } from '../level/environmentSigns';
import type { VehicleDetail } from '../render/quality';
import { ashlar, bracket, circle, molding, relief, roofing, rooftopUnit, shopWindow, type ShopWindow } from './northKit';
import { hardwareRoom } from './northShopRooms';
import { bar, block, only, rod } from './partShapes';
import { crate, post, quad, rail, slab, spread, thin, timberDoor, type Spot } from './plazaStores';
import { addressPlate, bulb, disc, panel, roofVent, shell, signBoard, skylight, stain, tube, type BuildingOptions, type Parts } from './storefrontKit';
import { polygons, shade } from './victorianHouse';

const [X0, X1, BACK, TOP, DECK] = [0, 28, -46, 18, 15];
const FACE_Z = -0.35;
const TIN = 0x828e8b;
const CREAM = 0xe6dbc1;
const BARN = 0x77302a;
const OAK = 0x8a5c36;
const IRON = 0x2b2e30;
const GALVANISED = 0x8d9391;

/** 櫥窗的線，與門口往裡退的四個轉角。 */
const LINE = FACE_Z - 0.2;
const [OUTER, INNER, DEEP] = [[10, 18], [11.4, 16.6], -4.9] as const;
const GLASS: ShopWindow = { paint: TIN, sill: 1.9, bar: 8.2, top: 8.54, panes: 2, lights: 0 };

/** 上半面：稜鏡玻璃、店招、壓花的鐵皮與簷口。 */
function upperFront(parts: Parts, lampsLit: boolean, detail: VehicleDetail): void {
  const rng = createRng(0x71e5);
  const low = detail === 'low';
  // 稜鏡玻璃：一小塊一小塊，淡淡的綠、紫與琥珀色。
  const [xs, ys] = [spread(1.6, 26.4, low ? 14 : 44), spread(8.9, 11, low ? 2 : 4)];
  const tiles = ys.slice(0, -1).flatMap((y, row) => xs.slice(0, -1).map((x, column) => quad(x + 0.03, (xs[column + 1] ?? x) - 0.03, y + 0.03, (ys[row + 1] ?? y) - 0.03, LINE - 0.1)));
  const glass = [0x8fa39d, 0xa3ada0, 0x7f948f, 0xb0ad93, 0x978fa0, 0x8a9ca3];
  parts.matte.push(panel(1.5, 26.5, 8.8, 11.05, LINE - 0.12, 0x3b3f3d));
  parts.enamel.push(polygons(tiles, tiles.map(() => shade(glass[Math.floor(rng() * glass.length)] ?? 0x8fa39d, 0.8 + 0.35 * rng()))));
  parts.trim.push(
    ...[1.5, 10, 18, 26.5].map((x) => thin(detail, slab, x - 0.12, x + 0.12, 8.5, 11.1, LINE - 0.12, FACE_Z + 0.02, CREAM)),
    molding([[1.5, FACE_Z], [26.5, FACE_Z]], [[-0.4, 8.5], [0.08, 8.5], [0.08, 8.78], [0.16, 8.78], [0.16, 8.9], [-0.35, 8.9]], CREAM),
    molding([[1.5, FACE_Z], [26.5, FACE_Z]], [[-0.4, 11], [0.05, 11], [0.05, 11.2], [0.2, 11.3], [0.2, 11.42], [0, 11.42]], CREAM),
    // 壓成石塊樣子的鐵皮牆面，與它上面一排有圓花的方框。
    ashlar([1.5, 26.5, 11.42, 14], FACE_Z, TIN, low ? [12.5, 2.6] : [3.125, 1.3], rng),
    panel(X0, X1, 14, 16.5, FACE_Z - 0.01, TIN),
    molding([[1.5, FACE_Z], [26.5, FACE_Z]], [[0, 14], [0.14, 14.06], [0.14, 14.2], [0, 14.26]], CREAM),
  );
  const bays = spread(1.5, 26.5, 8);
  for (const [index, left] of bays.slice(0, -1).entries()) {
    const right = bays[index + 1] ?? left;
    const [a, b, middle] = [left + 0.42, right - 0.42, (left + right) / 2];
    parts.trim.push(
      thin(detail, rail, a, b, 14.42, 14.53, FACE_Z, FACE_Z + 0.09, CREAM),
      thin(detail, rail, a, b, 15.45, 15.56, FACE_Z, FACE_Z + 0.09, CREAM),
      ...[a, b - 0.11].map((x) => thin(detail, slab, x, x + 0.11, 14.42, 15.56, FACE_Z, FACE_Z + 0.09, CREAM)),
      relief(circle(0.36, low ? 6 : 10), [middle, 14.99], FACE_Z, 0.16, CREAM),
      ...(low ? [] : [-1, 1].map((side) => relief([[-0.62, -0.05], [0, -0.17], [0.62, -0.05], [0.62, 0.05], [0, 0.17], [-0.62, 0.05]], [middle + side * 0.72, 14.99], FACE_Z, 0.09, CREAM))),
    );
  }
  // 簷口：一排托座撐著往外挑的鐵皮，兩端各一個大托座收頭。
  parts.trim.push(
    molding(
      [[X0, FACE_Z], [X1, FACE_Z]],
      [[0, 15.7], [0.1, 15.7], [0.1, 15.85], [0, 15.95], [0, 16.7], [1, 16.7], [1, 17], [1.12, 17.06], [1.3, 17.35], [1.3, 17.46], [0, 17.8]],
      [CREAM, CREAM, CREAM, shade(TIN, 0.92), shade(TIN, 0.8), CREAM, CREAM, CREAM, CREAM, shade(TIN, 0.75)],
    ),
    ...bays.map((x) => bracket(x - 0.17, x + 0.17, FACE_Z, low ? [[0.12, 15.75], [0.85, 16.7]] : [[0.12, 15.75], [0.26, 15.86], [0.3, 16.1], [0.46, 16.3], [0.78, 16.42], [0.9, 16.7]], CREAM)),
    ...[X0, X1 - 0.95].map((x) => bracket(x, x + 0.95, FACE_Z, [[0.3, 14.9], [0.42, 15.1], [0.42, 15.9], [0.8, 16.35], [1.45, 16.6], [1.45, 17.7], [0.6, TOP]], CREAM)),
    ...(low ? [] : spread(1.1, 26.9, 42).map((x) => thin(detail, slab, x - 0.12, x + 0.12, 16.5, 16.7, FACE_Z + 0.02, FACE_Z + 0.16, CREAM))),
  );
  shell(parts, parts.brick, { x0: X0, x1: X1, back: BACK, front: FACE_Z, base: 0, top: TOP - 0.1, deck: DECK, color: 0xb99079, cap: { height: 0.3, out: 0, color: 0x9fa19a } });
  signBoard(
    parts,
    { text: signText('post_office', 'BUCKET AND BOLT HARDWARE'), x0: 2, x1: 26, y0: 11.72, y1: 13.72, z: FACE_Z + 0.34, board: BARN, frame: CREAM, color: 0xf0e3c4, letterFt: 1.16, lamps: 0 },
    lampsLit,
    detail,
  );
  parts.stains.push(stain(14, 24, 16.55, low ? 5 : 16, 2, FACE_Z, 710), stain(14, 22, 11.4, low ? 4 : 10, 1.6, FACE_Z + 0.05, 711));
}

/** 下半面：兩端的鐵皮柱、斜進去的櫥窗、雙開木門、天花板與地上的一枚六角螺帽。 */
function entrance(parts: Parts, lampsLit: boolean, detail: VehicleDetail): void {
  const [[a, b], [c, d]] = [OUTER, INNER];
  const rng = createRng(0x9b12);
  for (const x of [X0, X1 - 1.5]) {
    parts.trim.push(
      ashlar([x, x + 1.5, 0.9, 11.42], FACE_Z, TIN, detail === 'low' ? [1.5, 3.5] : [1.5, 1.32], rng),
      only(block(x, x + 1.5, 0, 11.42, LINE - 0.6, FACE_Z - 0.02, TIN), 'left', 'right'),
      slab(x, x + 1.5, 0, 0.9, FACE_Z, FACE_Z + 0.12, CREAM),
      slab(x, x + 1.5, 10.5, 11.42, FACE_Z, FACE_Z + 0.14, CREAM),
      relief(circle(0.4, detail === 'low' ? 6 : 12), [x + 0.75, 10.96], FACE_Z + 0.14, 0.13, CREAM),
      panel(x, x + 1.5, 11.42, 14, FACE_Z, TIN),
    );
  }
  const runs: readonly (readonly [Spot, Spot])[] = [[[1.5, LINE], [a, LINE]], [[a, LINE], [c, DEEP]], [[d, DEEP], [b, LINE]], [[b, LINE], [26.5, LINE]]];
  for (const [from, to] of runs) {
    shopWindow(parts, from, to, GLASS, detail);
  }
  // 斜面轉角的木角柱，與它前面的細鑄鐵柱。
  const segments = detail === 'low' ? 6 : 12;
  parts.matte.push(...[[a - 0.63, a + 0.02], [b - 0.02, b + 0.63]].map(([left = 0, right = 0]) => post(left, right, GLASS.sill, GLASS.top, LINE - 0.73, LINE - 0.05, TIN)));
  for (const x of OUTER) {
    parts.trim.push(tube(0.2, 0.24, 7.6, x, 0.5, LINE + 0.05, CREAM, segments), tube(0.3, 0.3, 0.5, x, 0, LINE + 0.05, CREAM, segments), tube(0.36, 0.2, 0.42, x, 8.1, LINE + 0.05, CREAM, segments));
  }
  // 門：兩扇橡木玻璃門、上面一扇氣窗。
  const middle = (c + d) / 2;
  timberDoor(parts, c + 0.12, middle - 0.02, 7.3, DEEP - 0.25, OAK, middle - 0.42, detail);
  timberDoor(parts, middle + 0.02, d - 0.12, 7.3, DEEP - 0.25, OAK, middle + 0.42, detail);
  parts.glass.push(panel(c, d, 7.55, 8.5, DEEP - 0.3, 0xffffff));
  parts.matte.push(
    slab(c, d, 7.3, 7.58, DEEP - 0.45, DEEP + 0.02, OAK),
    // 兩扇門中間的縫裡有一條擋板（在玻璃前面），不會透光也不會反光。
    panel(middle - 0.08, middle + 0.08, 0.06, 7.3, DEEP - 0.2, shade(OAK, 0.5)),
    rail(c, d, 8.34, 8.56, DEEP - 0.42, DEEP - 0.1, OAK),
    // 門與斜櫥窗的玻璃中間的角柱。
    ...[[c - 0.62, c + 0.14], [d - 0.14, d + 0.62]].map(([left = 0, right = 0]) => post(left, right, 0, 8.56, DEEP - 0.45, DEEP - 0.03, TIN)),
  );
  // 天花板與地板。
  const plan: readonly Spot[] = [[a, FACE_Z], [b, FACE_Z], [d, DEEP - 0.2], [c, DEEP - 0.2]];
  const at = (y: number, scale: number): Vector3[] => plan.map(([x, z]) => new Vector3(middle + (x - middle) * scale, y, -2.6 + (z + 2.6) * scale));
  const nut = (radius: number, y: number, sides: number): Vector3[] => circle(radius, sides).map(([x, z]) => new Vector3(middle + x, y, -2.5 - z * 0.92));
  // 天花板上面還藏著一層：少了它，陽光會從窗框的上緣漏進來。
  parts.trim.push(polygons([at(8.56, 1).reverse()], CREAM), only(block(1.5, 26.5, 8.88, 8.9, DEEP - 0.6, FACE_Z + 0.1, CREAM), 'down'));
  parts.trim.push(polygons([at(0.05, 1), at(0.06, 0.9), nut(1.5, 0.07, 6), nut(1.32, 0.08, 6), nut(0.72, 0.09, 14), nut(0.58, 0.1, 14)], [0x3b4a4e, 0xb9b3a3, 0x3b4a4e, 0x8d6f45, 0x3b4a4e, 0xb9b3a3]));
  parts.trim.push(tube(0.2, 0.34, 0.24, middle, 8.32, -2.6, IRON, segments));
  parts.inside.push(bulb(0.32, middle, 8.3, -2.6, segments, lampsLit));
  addressPlate(parts, 0.75, 6.4, FACE_Z);
}

/** 獨輪車：鐵皮車斗、木把手、支腳與前面的輪子（車頭朝西）。 */
function wheelbarrow(parts: Parts, x: number, z: number, detail: VehicleDetail): void {
  const ring = (x0: number, x1: number, half: number, y: number): Vector3[] => [[x0, half], [x1, half], [x1, -half], [x0, -half]].map(([dx = 0, dz = 0]) => new Vector3(x + dx, y, z + dz));
  const [floor, rim] = [ring(1.05, 2.55, 0.5, 1.25), ring(0.2, 3.3, 0.88, 2.3)];
  const sides = floor.map((point, index) => {
    const next = (index + 1) % 4;
    return [point, floor[next] ?? point, rim[next] ?? point, rim[index] ?? point];
  });
  const green = 0x3d6550;
  parts.metal.push(polygons([...sides, ...sides.map((side) => [...side].reverse()), floor], [...sides.map(() => green), ...sides.map(() => shade(green, 0.7)), shade(green, 0.6)]));
  for (const side of [-1, 1]) {
    parts.matte.push(bar([x + 0.1, 0.72, z + side * 0.3], [x + 5, 1.85, z + side * 0.85], 0.14, 0x9b6f42));
    parts.metal.push(bar([x + 2.7, 1.25, z + side * 0.6], [x + 3.1, 0, z + side * 0.62], 0.1, IRON));
  }
  const sideCount = detail === 'low' ? 8 : 16;
  parts.matte.push(rod([x + 0.05, 0.62, z - 0.16], [x + 0.05, 0.62, z + 0.16], 0.62, 0.62, 0x1f2021, sideCount));
  parts.metal.push(rod([x + 0.05, 0.62, z - 0.18], [x + 0.05, 0.62, z + 0.18], 0.36, 0.36, 0xa8472f, sideCount));
}

/** 疊在一起的鐵桶。 */
function buckets(parts: Parts, x: number, z: number, count: number, detail: VehicleDetail): void {
  const segments = detail === 'low' ? 8 : 16;
  const top = 1 + (count - 1) * 0.24;
  parts.trim.push(tube(0.5, 0.37, 1, x, 0, z, GALVANISED, segments));
  for (let index = 1; index < count; index += 1) {
    parts.trim.push(tube(0.52, 0.5, 0.2, x, 0.78 + index * 0.24, z, shade(GALVANISED, 1.08), segments));
  }
  parts.matte.push(disc(0.48, x, top - 0.08, z, 0x4a4d4c, segments));
}

/** 一袋土或水泥：四個角壓圓的長方塊，正面一塊色帶。 */
function sack([x0, x1, y0, y1]: readonly [number, number, number, number], z0: number, z1: number, color: number, band: number, detail: VehicleDetail): BufferGeometry {
  const [cut, soft] = [0.24, 0.15];
  const outline: readonly Spot[] = detail === 'low'
    ? [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]
    : [[x0 + cut, y0], [x1 - cut, y0], [x1, y0 + soft], [x1, y1 - soft], [x1 - cut, y1], [x0 + cut, y1], [x0, y1 - soft], [x0, y0 + soft]];
  const at = ([x, y]: Spot, z: number): Vector3 => new Vector3(x, y, z);
  const around = outline.map((from, index) => {
    const to = outline[(index + 1) % outline.length] ?? from;
    return [at(from, z1), at(from, z0), at(to, z0), at(to, z1)];
  });
  const wide = x1 - x0;
  return polygons([outline.map((point) => at(point, z1)), ...around, quad(x0 + wide * 0.22, x1 - wide * 0.22, y0 + 0.1, y1 - 0.1, z1 + 0.012)], [color, ...around.map(() => shade(color, 0.95)), band]);
}

/** 棧板上三層袋子：園藝土與砂。 */
function pallet(parts: Parts, x: number, detail: VehicleDetail): void {
  const wood = 0xa98a5e;
  parts.matte.push(
    ...[0.32, 1.35, 2.38].map((z) => crate(x, x + 3.7, 0, 0.32, z, z + 0.26, shade(wood, 0.8))),
    ...spread(x, x + 3.2, detail === 'low' ? 2 : 5).map((left) => crate(left, left + 0.5, 0.32, 0.42, 0.28, 2.7, wood)),
  );
  const [kraft, forest, sand] = [0xb08f63, 0x3f5f43, 0xc9b88f];
  for (const [layer, shift] of [[0, 0], [1, 0.12], [2, -0.06]] as const) {
    const y = 0.42 + layer * 0.5;
    for (const [column, color, band] of [[0, layer === 1 ? forest : kraft, layer === 1 ? 0xd8cfae : 0x7a3f2c], [1, layer === 1 ? forest : sand, layer === 1 ? 0xd8cfae : 0x4a6a78]] as const) {
      if (layer < 2 || column === 0) {
        const left = x + 0.05 + column * 1.82 + shift;
        parts.matte.push(sack([left, left + 1.75, y, y + 0.5], 0.4 + shift, 2.55 + shift, color, band, detail));
      }
    }
  }
}

/** 木桶裡插著的掃把、鏟子與耙子，頭朝上。 */
function toolBarrel(parts: Parts, x: number, z: number, detail: VehicleDetail): void {
  const segments = detail === 'low' ? 8 : 14;
  const stave = 0x8a623c;
  parts.matte.push(tube(0.86, 0.72, 1.2, x, 0, z, stave, segments), tube(0.72, 0.86, 1.2, x, 1.2, z, stave, segments), disc(0.7, x, 2.3, z, 0x2a2018, segments));
  parts.metal.push(...[0.35, 1.9].map((y) => tube(0.82, 0.8, 0.14, x, y, z, 0x4a4742, segments)));
  const ash = 0xc29a66;
  const top = (dx: number, dz: number, y: number): Vector3 => new Vector3(x + dx * 1.7, y, Math.max(0.12, z + dz * 1.2));
  const head = (at: Vector3, points: readonly Spot[], color: number): void => {
    const flat = points.map(([u, v]) => new Vector3(at.x + u * 0.8, at.y + v * 0.8, at.z + 0.05));
    parts.matte.push(polygons([flat, [...flat].reverse().map((point) => point.clone().setZ(at.z - 0.05))], color));
  };
  const tools: readonly (readonly [dx: number, dz: number, y: number, points: readonly Spot[], color: number])[] = [
    [-0.42, -0.2, 5.6, [[-0.32, 0.18], [-0.2, 0], [0.2, 0], [0.32, 0.18], [0.36, 1.2], [0, 1.5], [-0.36, 1.2]], 0x7d8487],
    [-0.1, 0.25, 5.1, [[-0.55, 0.42], [-0.12, 0], [0.12, 0], [0.55, 0.42], [0.62, 1.15], [-0.62, 1.15]], 0xc9a75c],
    [0.3, -0.3, 5.9, [[-0.75, 0], [0.75, 0], [0.75, 0.16], [-0.75, 0.16]], 0x9a3b2c],
    [0.52, 0.12, 5.2, [[-0.3, 0.15], [-0.18, 0], [0.18, 0], [0.3, 0.15], [0.34, 1.1], [-0.34, 1.1]], 0x4d6b52],
  ];
  for (const [dx, dz, y, points, color] of tools) {
    const end = top(dx, dz, y);
    parts.matte.push(rod([x + dx * 0.6, 1.6, z + dz * 0.6], [end.x, end.y + 0.1, end.z], 0.06, 0.06, ash, 4));
    head(end, points, color);
  }
  if (detail === 'high') {
    const rake = top(0.3, -0.3, 5.9);
    parts.matte.push(...spread(-0.56, 0.56, 8).map((u) => bar([rake.x + u, rake.y + 0.1, rake.z], [rake.x + u, rake.y + 0.1, rake.z + 0.28], 0.05, 0x9a3b2c)));
  }
}

/** 靠在牆邊鐵皮柱上的長木梯。 */
function ladder(parts: Parts, x0: number, x1: number, detail: VehicleDetail): void {
  const at = (t: number): Spot => [0.06 + 8.6 * t, 2.05 - 2.15 * t];
  const [[y0, z0], [y1, z1]] = [at(0), at(1)];
  const wood = 0xb98a52;
  parts.matte.push(...[x0, x1].map((x) => bar([x, y0, z0], [x, y1, z1], 0.17, wood)));
  for (const t of spread(0.07, 0.95, detail === 'low' ? 5 : 8)) {
    const [y, z] = at(t);
    parts.matte.push(rail(x0, x1, y - 0.06, y + 0.06, z - 0.07, z + 0.07, shade(wood, 0.9)));
  }
}

/** 店的招牌：鐵架上吊著一個大鐵桶，桶裡斜斜插著一顆六角大螺栓。 */
function tradeSign(parts: Parts, x: number, detail: VehicleDetail): void {
  const [z, bottom, high] = [2.7, 10.1, 13.2];
  const segments = detail === 'low' ? 10 : 20;
  parts.metal.push(
    slab(x - 0.18, x + 0.18, 11.9, 13.7, FACE_Z, FACE_Z + 0.12, IRON),
    bar([x, high, FACE_Z], [x, high, z + 0.7], 0.14, IRON),
    bar([x, 12.1, FACE_Z + 0.1], [x, high - 0.05, 1.5], 0.1, IRON),
    ...[-1, 1].map((side) => bar([x + side * 0.84, bottom + 1.5, z], [x, high, z], 0.06, IRON)),
  );
  parts.trim.push(
    tube(0.86, 0.62, 1.55, x, bottom, z, GALVANISED, segments),
    tube(0.92, 0.92, 0.12, x, bottom + 1.47, z, shade(GALVANISED, 1.08), segments),
    tube(0.79, 0.77, 0.07, x, bottom + 0.75, z, shade(GALVANISED, 1.12), segments),
  );
  parts.metal.push(
    disc(0.84, x, bottom + 1.45, z, 0x55595a, segments),
    polygons([circle(0.62, segments).map(([dx, dz]) => new Vector3(x + dx, bottom, z + dz))], 0x6d7170),
    rod([x + 0.1, bottom + 0.9, z], [x - 0.36, bottom + 2.2, z + 0.12], 0.2, 0.2, 0xa8874e, detail === 'low' ? 6 : 10),
    rod([x - 0.36, bottom + 2.2, z + 0.12], [x - 0.47, bottom + 2.52, z + 0.15], 0.45, 0.45, 0xbb9759, 6),
  );
}

export function hardwareStore(parts: Parts, { detail, lampsLit }: BuildingOptions): void {
  upperFront(parts, lampsLit, detail);
  entrance(parts, lampsLit, detail);
  wheelbarrow(parts, 3.2, 1.25, detail);
  buckets(parts, 8.85, 0.75, 4, detail);
  buckets(parts, 9.75, 1.5, 2, detail);
  pallet(parts, 18.4, detail);
  toolBarrel(parts, 23.7, 1.05, detail);
  ladder(parts, 26.55, 27.75, detail);
  tradeSign(parts, 27.2, detail);
  roofing(parts, [X0, X1], [BACK, FACE_Z], DECK, 0xa59a86, detail);
  rooftopUnit(parts, 9, DECK, -30, 8, detail);
  skylight(parts, 20, DECK, -20);
  roofVent(parts, 5, DECK, -14, 0.4, detail);
  parts.inside.push(...hardwareRoom([X0 + 0.4, X1 - 0.4], detail));
}

