// 2-1 大街北側那幾間小店玻璃後面的店內：咖啡店、五金行、理髮店、冰淇淋店、銀行。零件與材質在 interiorKit.ts。
// 座標與 mainNorth.ts 相同（英尺，玻璃在 z ≈ −1.2）；只從外面看，背面與底面不畫。
import { Vector3, type BufferGeometry } from 'three';
import type { VehicleDetail } from '../render/quality';
import { dot, face, glowing, GROCERY, item, lightRoom, PAINT, PEGBOARD, plain, roomShell, stocked, type Rgb } from './interiorKit';
import { circle } from './northKit';
import { block, only } from './partShapes';
import { pendant, person, round } from './plazaInterior';
import { crate, spread, thin, type Spot } from './plazaStores';
import { polygons, shade } from './victorianHouse';

/** 照平面圖（逆時針，從上面看）做地板與天花板。 */
function floorAndCeiling(plan: readonly Spot[], ceiling: number, floorColor: number, ceilingColor: number): BufferGeometry[] {
  const at = (y: number) => plan.map(([x, z]) => new Vector3(x, y, z));
  return [plain(polygons([at(0.02)], floorColor)), plain(polygons([at(ceiling).reverse()], ceilingColor))];
}

/** 方格地板裡深色的那一半。 */
function checkered([x0, x1]: Spot, [back, front]: Spot, size: number, color: number): BufferGeometry {
  const tiles: Vector3[][] = [];
  for (let row = 0; row * size < front - back - 0.2; row += 1) {
    const [near, far] = [front - row * size, Math.max(front - (row + 1) * size, back)];
    for (let x = x0 + (row % 2) * size; x < x1 - 0.3; x += size * 2) {
      const right = Math.min(x + size, x1);
      tiles.push([new Vector3(x, 0.03, near), new Vector3(right, 0.03, near), new Vector3(right, 0.03, far), new Vector3(x, 0.03, far)]);
    }
  }
  return plain(polygons(tiles, color));
}

/** 吊燈一組：線、燈罩與罩口的光。 */
function pendants(
  spots: readonly (readonly [x: number, y: number, z: number])[],
  radius: number,
  ceiling: number,
  color: number,
  light: Rgb,
  detail: VehicleDetail,
): { readonly solid: BufferGeometry[]; readonly lights: BufferGeometry[] } {
  const all = spots.map(([x, y, z]) => pendant(x, y, z, radius, ceiling, color, light, detail));
  return { solid: all.flatMap(({ solid }) => solid), lights: all.map(({ light: lamp }) => lamp) };
}

/** 一排東西輪流用的顏色。 */
const cycle = (colors: readonly number[], index: number): number => colors[index % colors.length] ?? 0xffffff;

/** 貨品、椅腳這類小東西：low 只畫正面。 */
const small = (detail: VehicleDetail, ...box: Parameters<typeof crate>): BufferGeometry => plain(thin(detail, crate, ...box));

/** 左右兩面側牆的一塊：side 是它面向的那一邊。 */
const sidePanel = (side: 'left' | 'right', x: number, [y0, y1]: Spot, [z0, z1]: Spot, color: number): BufferGeometry =>
  plain(only(block(x - 0.05, x + 0.05, y0, y1, z0, z1, color), side));

/** 店裡的人：low 是中間往前鼓的幾片，頭是圓的，從斜的方向看也不會是一張紙。 */
export function customer(x: number, z: number, look: Parameters<typeof person>[2], detail: VehicleDetail): BufferGeometry[] {
  if (detail === 'high') {
    return person(x, z, look, detail);
  }
  const { coat, hair = 0x2a1d16, seat, away = false, apron } = look;
  const [trousers, skin] = [0x262a33, 0xb98562];
  const lift = seat === undefined ? 0 : seat - 2.9;
  const flat = (points: readonly Spot[], out: number): Vector3[] => points.map(([u, v]) => new Vector3(x + u, v + lift, z + out));
  const dome = (outline: readonly Spot[], center: Spot, out: number): Vector3[][] =>
    outline.map((from, index) => [...flat([from, outline[(index + 1) % outline.length] ?? from], 0), ...flat([center], out)]);
  const head = dome(circle(1, 8).map(([u, v]): Spot => [u * 0.28, 5.48 + v * 0.42]), [0, 5.6], 0.24);
  const body = dome([[-0.46, 2.7], [0.46, 2.7], [0.6, 4.35], [0.26, 4.88], [-0.26, 4.88], [-0.6, 4.35]], [0, 4.1], 0.3);
  const limbs = [
    flat([[-0.12, 4.8], [0.12, 4.8], [0.12, 5.2], [-0.12, 5.2]], 0.04),
    ...[-1, 1].map((side) => flat([[side * 0.62 - 0.1, 2.95], [side * 0.62 + 0.1, 2.95], [side * 0.56 + 0.12, 4.5], [side * 0.56 - 0.12, 4.5]], -0.04)),
    ...(seat === undefined ? [-0.19, 0.19].map((u) => flat([[u - 0.16, 0.05], [u + 0.16, 0.05], [u + 0.18, 2.75], [u - 0.18, 2.75]], 0)) : []),
  ];
  const tones = [
    ...head.map((_, index) => shade(index < 4 || away ? hair : skin, [0.85, 1.1, 1.05, 0.8, 0.8, 0.95, 1, 0.85][index] ?? 1)),
    ...[0.9, 0.8, 1, 1.12, 0.95, 0.75].map((light) => shade(coat, light)),
    ...[shade(skin, 0.8), shade(coat, 0.62), shade(coat, 0.68), shade(trousers, 0.85), shade(trousers, 1.15)],
  ];
  return [plain(polygons([...head, ...body, ...limbs], tones.slice(0, head.length + body.length + limbs.length))), ...(apron === undefined ? [] : [face(x - 0.3, x + 0.3, 2.1, 4.1, z + 0.32, apron)])];
}

/**
 * 咖啡店：後面白瓷磚的吧台、點心櫃與咖啡機，牆上三塊黑板菜單，窗邊幾張小桌。
 * @param window 西牆大窗的前後兩端（z）：那裡沒有牆，看得穿
 */
export function coffeeRoom([x0, x1]: Spot, [window0, window1]: Spot, detail: VehicleDetail): BufferGeometry[] {
  const [back, front, ceiling] = [-20, -1.5, 10.4];
  const [oak, green, cream] = [0x9a6d42, 0x33513f, 0xe0d2b2];
  const low = detail === 'low';
  // 街角切掉一塊：左邊的牆從入口後面才開始。
  const notch = -7;
  const solid = [
    ...floorAndCeiling([[x0, back], [x0, notch], [-101, front], [x1, front], [x1, back]], ceiling, 0x8c6239, 0xcbbd9c),
    face(x0, x1, 0, 4.2, back + 0.02, green),
    face(x0, x1, 4.2, ceiling, back, cream),
    sidePanel('left', x1, [0, 4.2], [back, front], green),
    sidePanel('left', x1, [4.2, ceiling], [back, front], cream),
    ...([[back, window0], [window1, notch]] as const).flatMap((run) => [sidePanel('right', x0, [0, 4.2], run, green), sidePanel('right', x0, [4.2, ceiling], run, cream)]),
    sidePanel('right', x0, [0, 2.3], [window0, window1], green),
    // 吧台：白瓷磚、木檯面；左邊是玻璃點心櫃。
    item(-97.4, -83, 0, 3.4, -13.4, -11, 0xe2dccb),
    item(-97.6, -82.8, 3.4, 3.6, -13.5, -10.8, oak),
    ...(low ? [] : [0.85, 1.7, 2.55].map((y) => face(-97.4, -83, y - 0.02, y + 0.02, -10.98, 0xb5ae9c))),
    item(-102.4, -97.8, 0, 1.5, -13.2, -10.8, oak),
    item(-102.4, -97.8, 4.3, 4.5, -13.2, -10.8, oak),
    ...[1.6, 2.6, 3.5].flatMap((y) => [
      small(detail, -102.3, -97.9, y - 0.06, y, -13, -11.1, 0xd9cdb4),
      ...spread(-101.9, -98.3, low ? 5 : 8).map((x, index) =>
        small(detail, x - 0.17, x + 0.17, y, y + 0.28 + 0.06 * (index % 3), -11.7, -11.25, cycle([0xb87a38, 0x8a4f28, 0xe0c08a, 0x5a2f1c], index)),
      ),
    ]),
    // 咖啡機、磨豆機、收銀機。
    item(-91.4, -87.8, 3.6, 5, -12.9, -11.4, 0xb9bbb8),
    item(-91.6, -87.6, 5, 5.2, -13, -11.3, 0x8a3a2c),
    ...[-90.7, -89.6, -88.5].map((x) => small(detail, x - 0.2, x + 0.2, 3.95, 4.3, -11.4, -11.1, 0x2a2826)),
    ...[-86.6, -85.8].flatMap((x) => [small(detail, x - 0.24, x + 0.24, 3.6, 4.7, -12.6, -11.9, 0x26282a), round(0.3, 0.14, 0.6, x, 4.7, -12.2, 0x6b4a30, 4)]),
    // 後牆的層架：杯子、豆袋；上面三塊黑板。
    stocked([-98, back + 1], [-83.4, back + 1], 3.6, 2, GROCERY + 1, 0.13),
    ...[4.9, 6.05].map((y) => small(detail, -98.2, -83.2, y - 0.1, y, back, back + 1.1, oak)),
    ...[-96.4, -91.2, -86].flatMap((x, index) => [
      small(detail, x - 2.3, x + 2.3, 6.9, 9.4, back, back + 0.2, 0x5d4026),
      face(x - 2.1, x + 2.1, 7.1, 9.2, back + 0.22, 0x23282a),
      ...(low ? [8.6, 7.8] : [8.8, 8.4, 8.05, 7.7, 7.35]).flatMap((y, line) => [
        face(x - 1.8, x + 0.4 + 0.3 * ((line + index) % 3), y, y + 0.1, back + 0.24, 0xcfcbbb),
        face(x + 1.4, x + 1.85, y, y + 0.1, back + 0.24, 0xd9b45c),
      ]),
    ]),
    // 東牆三幅照片。
    ...[-4.6, -8.2, -11.8].flatMap((z, index) => [
      sidePanel('left', x1 - 0.1, [5.4, 8.2], [z - 1, z + 1], 0x3a2c20),
      sidePanel('left', x1 - 0.13, [5.6, 8], [z - 0.8, z + 0.8], cycle([0x9a8560, 0x6f8a86, 0xa9715a], index)),
    ]),
    // 窗邊：窗台上的豆袋與盆栽、三張小圓桌。
    ...[[-99.7, -91.5], [-89.9, -81.7]].flatMap(([a = 0, b = 0]) => [
      item(a, b, 0, 2.3, -2.7, -1.6, shade(green, 0.8)),
      item(a, b, 2.3, 2.42, -2.8, -1.6, oak),
      ...spread(a + 0.7, b - 0.7, low ? 4 : 7).map((x, index) => small(detail, x - 0.24, x + 0.24, 2.42, 3.2 - 0.22 * (index % 3), -2.3, -1.95, cycle([0x7a4a2c, 0xd8c7a0, 0x2f4d3f], index))),
    ]),
    ...[-96.4, -88.6, -83.8].flatMap((x) => [
      item(x - 0.95, x + 0.95, 2.42, 2.55, -6.6, -4.8, oak),
      face(x - 0.08, x + 0.08, 0, 2.42, -5.6, 0x2a2622),
      small(detail, x - 0.3, x - 0.06, 2.55, 2.85, -5.3, -5, 0xf0eadb),
    ]),
    ...customer(-97.9, -5.8, { coat: 0x4f6b86, seat: 1.55 }, detail),
    ...customer(-94.9, -5.8, { coat: 0xa3563c, seat: 1.55, hair: 0x6b4526 }, detail),
    ...customer(-94.6, -14.6, { coat: 0xd9d0bc, apron: 0x4d7a62, hair: 0x4a2f1c }, detail),
    ...customer(-93.6, -9.4, { coat: 0x5c3f58, away: true }, detail),
    ...customer(-87, -5.9, { coat: 0x79805a, seat: 1.55 }, detail),
    ...customer(-89.6, -14.6, { coat: 0x2e2b2a, apron: 0x4d7a62 }, detail),
  ];
  const amber: Rgb = [2.5, 1.62, 0.7];
  const bar = pendants([-96, -92.8, -89.6, -86.4].map((x) => [x, 7.2, -11.8] as const), 0.58, ceiling, 0xb08d4f, amber, detail);
  const tables = low
    ? ([[-96, 8.2, -4.6], [-86.4, 8.4, -4.8]] as const)
    : ([[-98.6, 8.4, -4.4], [-95.2, 7.8, -5.2], [-92.2, 8.6, -4.6], [-88.6, 8, -5], [-85.6, 8.6, -4.4], [-82.6, 7.9, -5.2]] as const);
  const globes = pendants(tables, 0.4, ceiling, 0x3a2f24, amber, detail);
  return [
    ...lightRoom([...solid, ...bar.solid, ...globes.solid], [1.5, 1.12, 0.7], back),
    ...bar.lights,
    ...globes.lights,
    // 點心櫃裡的燈。
    glowing(only(block(-102.2, -98, 4.2, 4.28, -11.4, -11, 0xffffff), 'front', 'down'), [2.2, 1.7, 1]),
  ];
}

/** 平的剪影：吊著的工具，一塊一塊凸的面，各自的顏色。 */
const cutout = (x: number, y: number, z: number, pieces: readonly (readonly [color: number, points: readonly Spot[]])[]): BufferGeometry =>
  plain(polygons(pieces.map(([, points]) => points.map(([u, v]) => new Vector3(x + u, y + v, z))), pieces.map(([color]) => color)));

const box = (x0: number, x1: number, y0: number, y1: number): Spot[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

/** 櫥窗裡吊著的工具：手鋸、鎚子、扳手、鏟子、角尺。 */
const TOOLS: readonly (readonly (readonly [color: number, points: readonly Spot[]])[])[] = [
  [[0xaeb2ad, [[-0.95, 0.08], [0.6, -0.24], [0.6, 0.24], [-0.95, 0.24]]], [0x8a4a2a, [[0.6, -0.27], [1.05, -0.2], [1.05, 0.22], [0.6, 0.27]]]],
  [[0xb98548, box(-0.055, 0.055, -1, 0.05)], [0x5d6163, [[-0.36, 0], [0.3, 0], [0.3, 0.24], [-0.36, 0.14]]]],
  [[0xaeb2ad, box(-0.08, 0.08, -0.7, 0.5)], [0xaeb2ad, [[-0.2, 0.5], [0.2, 0.5], [0.26, 0.86], [-0.26, 0.86]]], [0xaeb2ad, [[-0.2, -0.95], [0.2, -0.95], [0.2, -0.7], [-0.2, -0.7]]]],
  [[0xb98548, box(-0.05, 0.05, -0.6, 1.5)], [0x3f5f4c, [[-0.3, -0.7], [-0.26, -1.35], [0, -1.7], [0.26, -1.35], [0.3, -0.7]]], [0x8a4a2a, box(-0.24, 0.24, 1.45, 1.6)]],
  [[0xc9b26a, box(-0.5, 0.5, -0.5, -0.34)], [0xc9b26a, box(-0.5, -0.34, -0.34, 0.6)]],
];

/** 一罐油漆：罐身與銀色的上緣。 */
const paintCan = (x: number, y: number, z: number, color: number, detail: VehicleDetail): BufferGeometry[] => [
  round(0.29, 0.29, 0.5, x, y, z, color, detail === 'low' ? 3 : 6),
  ...(detail === 'low' ? [] : [round(0.31, 0.31, 0.1, x, y + 0.5, z, 0xb9bcb8, 6)]),
];

/** 澆水壺：壺身、壺嘴、提把。 */
const wateringCan = (x: number, y: number, z: number, color: number, detail: VehicleDetail): BufferGeometry[] => [
  round(0.3, 0.38, 0.66, x, y, z, color, detail === 'low' ? 3 : 6),
  cutout(x, y, z + 0.02, [
    [shade(color, 0.85), [[-0.34, 0.12], [-0.26, 0.3], [-0.86, 0.86], [-0.98, 0.76]]],
    [shade(color, 1.1), [[0.3, 0.1], [0.62, 0.3], [0.56, 0.38], [0.3, 0.22]]],
    [shade(color, 1.1), [[0.52, 0.3], [0.62, 0.3], [0.5, 0.78], [0.42, 0.74]]],
    [shade(color, 1.1), [[0.24, 0.62], [0.5, 0.7], [0.48, 0.78], [0.24, 0.7]]],
  ]),
];

/** 五金行：左牆油漆、右牆掛板、後牆一格一格的小抽屜與掛板，兩排矮架、櫃檯與店員；櫥窗台上疊著油漆罐與工具，後面吊著鋸子與鏟子。 */
export function hardwareRoom([x0, x1]: Spot, detail: VehicleDetail): BufferGeometry[] {
  const [back, front, ceiling] = [-20, -1.3, 11.2];
  const [oak, dark] = [0x8a5f3a, 0x553a25];
  const low = detail === 'low';
  const [columns, rows] = low ? [11, 2] : [26, 4];
  const drawer = (x1 - x0 - 0.6) / columns;
  const solid = [
    ...roomShell({ x0, x1, frontZ: front, backZ: back, ceiling, floorColor: 0x7d5c3d, wallColor: 0xcfbf9a, ceilingColor: 0xc3b698 }),
    // 後牆：小抽屜、兩段掛板、頂上的紙箱。
    item(x0, x1, 0, 3.6, back, back + 1.2, dark),
    ...spread(0, 1, rows).slice(0, -1).flatMap((v) =>
      spread(x0 + 0.3, x1 - 0.3, columns).slice(0, -1).map((x, index) =>
        face(x + 0.08, x + drawer - 0.08, 0.3 + v * 3.1, 0.2 + (v + 1 / rows) * 3.1, back + 1.22, shade(oak, 0.85 + 0.12 * ((index * 7 + Math.round(v * 8)) % 4))),
      ),
    ),
    ...[3.7, 6.05].flatMap((y, index) => [stocked([x0 + 0.2, back + 0.2], [x1 - 0.2, back + 0.2], y, 2, PEGBOARD, index * 0.37), small(detail, x0, x1, y + 2.3, y + 2.4, back, back + 0.5, oak)]),
    ...spread(x0 + 1.4, x1 - 1.4, low ? 5 : 11).map((x, index) =>
      small(detail, x - 0.9 + 0.2 * (index % 2), x + 0.8, 8.46, 9.3 + 0.35 * (index % 3), back, back + 0.9, cycle([0xa9835a, 0x9a7650, 0xb8956a], index)),
    ),
    // 左牆的油漆架與右牆的掛板。
    ...[0.6, 3.05, 5.5].flatMap((y, index) => [stocked([x0 + 1, -3.4], [x0 + 1, back + 1.3], y, 2, PAINT, 0.21 * index), sidePanel('right', x0 + 1.05, [y - 0.14, y], [back + 1.3, -3.4], oak)]),
    ...[2.6, 5].map((y, index) => stocked([x1 - 0.2, back + 1.3], [x1 - 0.2, -3.4], y, 2, PEGBOARD, 0.6 + 0.3 * index)),
    item(x1 - 1.4, x1, 0, 2.5, back + 1.3, -3.4, dark),
    // 兩排矮架，面向櫥窗的一端也擺著貨。
    ...[6.6, 21.4].flatMap((x) => [
      item(x - 1.3, x + 1.3, 0, 0.4, -15, -8, dark),
      stocked([x + 1.25, -8], [x + 1.25, -15], 0.4, 3, GROCERY + 2, x * 0.05),
      stocked([x - 1.25, -15], [x - 1.25, -8], 0.4, 3, GROCERY + 3, x * 0.03),
      stocked([x - 1.25, -7.9], [x + 1.25, -7.9], 0.4, 2, PAINT, x * 0.07),
      item(x - 1.35, x + 1.35, 3.85, 3.95, -15, -7.8, oak),
    ]),
    // 櫃檯、收銀機、店員與客人。
    item(10.2, 17.8, 0, 3.2, -14.4, -12.4, oak),
    item(10, 18, 3.2, 3.36, -14.5, -12.2, dark),
    item(15.4, 16.7, 3.36, 4.3, -13.8, -12.9, 0x3a3d3e),
    face(15.6, 16.5, 4.35, 4.7, -13.2, 0x8fb0a0),
    ...customer(13, -15.4, { coat: 0x7f4a3a, apron: 0x3f5f4c, hair: 0x8f8a80 }, detail),
    ...customer(18.9, -10.4, { coat: 0x4c6478, away: true }, detail),
    ...customer(9.3, -9.6, { coat: 0xb0a07e, hair: 0x4a2f1c }, detail),
    // 櫥窗台：前後兩階。
    ...[[1.5, 9.6], [18.4, 26.5]].flatMap(([a = 0, b = 0]) => [item(a, b, 0, 1.96, -3.6, front, dark), item(a + 0.3, b - 0.3, 1.96, 2.6, -3.5, -2.75, oak)]),
    // 左窗：疊成金字塔的油漆罐、紅色工具箱、三盞提燈、後面一階的鳥屋。
    ...[4, 3, 2, 1].flatMap((count, row) =>
      Array.from({ length: count }, (_, index) => paintCan(3.4 + (index - (count - 1) / 2) * 0.64, 1.96 + row * 0.6, -2.05, cycle([0x9a3b2e, 0x3f6b7d, 0xc79a3f, 0x55734c], index + row), detail)).flat(),
    ),
    item(5.5, 7, 1.96, 2.52, -2.3, -1.8, 0x9b3127),
    small(detail, 5.55, 6.95, 2.52, 2.66, -2.25, -1.85, 0x7c251d),
    small(detail, 5.95, 6.55, 2.78, 2.84, -2.1, -2, 0x2a2a2a),
    ...(low ? [] : ([[7.7, 0x2f5a6b], [8.4, 0x8c2f26], [9.1, 0x4a5a3a]] as const)).flatMap(([x, color]) => [
      round(0.2, 0.24, 0.24, x, 1.96, -2.1, color, 5),
      round(0.15, 0.17, 0.36, x, 2.2, -2.1, 0xe6d9ac, 5),
      round(0.06, 0.2, 0.18, x, 2.56, -2.1, color, 5),
    ]),
    ...([[5.4, 0xc7a874], [6.9, 0x9fb0a0], [8.4, 0xb06a4a]] as const).map(([x, color]) =>
      cutout(x, 2.6, -2.9, [[color, box(-0.34, 0.34, 0, 0.7)], [0x6b4028, [[-0.46, 0.66], [0.46, 0.66], [0, 1.12]]], [0x2a211a, box(-0.1, 0.1, 0.3, 0.5)]]),
    ),
    // 右窗：澆水壺、彩色的琺瑯桶、一捲水管、種子架。
    ...wateringCan(19.4, 1.96, -2, 0x5d8a86, detail),
    ...wateringCan(20.9, 1.96, -2.1, 0xb5542f, detail),
    ...([[22.3, 0xc7a13e], [23.2, 0x4d7a8a], [24.1, 0x9b3a2d]] as const).flatMap(([x, color]) => [
      round(0.4, 0.29, 0.62, x, 1.96, -2, color, low ? 3 : 7),
      round(0.42, 0.42, 0.06, x, 2.55, -2, 0xe6e1d2, low ? 3 : 7),
    ]),
    dot(25.4, 2.75, -2.2, 0.75, 0x46704a, low ? 8 : 18),
    dot(25.4, 2.75, -2.18, 0.52, 0x2f5136, low ? 8 : 18),
    dot(25.4, 2.75, -2.16, 0.32, 0xb9a67e, low ? 8 : 18),
    stocked([18.6, -2.8], [21.6, -2.8], 2.6, 1, GROCERY + 4, 0.4),
    ...[22.4, 23.6, 24.8].flatMap((x) => [round(0.3, 0.22, 0.44, x, 2.6, -3, 0xa8603c, low ? 3 : 5), dot(x, 3.3, -2.98, 0.36, 0x56743f, 7)]),
    // 吊著的工具與天花板下的鐵桶。
    ...[2.4, 4.4, 5.9, 7.2, 8.8].map((x, index) => cutout(x, 6.4 + 0.4 * (index % 2), -3.3, TOOLS[index] ?? [])),
    ...[19.3, 20.9, 22.4, 23.8, 25.5].map((x, index) => cutout(x, 6.6 - 0.4 * (index % 2), -3.3, TOOLS[(index + 3) % 5] ?? [])),
    ...[1.6, 26.2].map((x) => small(detail, x - 0.05, x + 0.05, 2.6, 8.2, -3.4, -3.3, dark)),
    face(1.5, 10.6, 7.95, 8.1, -3.35, dark),
    face(17.4, 26.5, 7.95, 8.1, -3.35, dark),
  ];
  const lamps = pendants((low ? [6, 14, 22] : [4.4, 9.6, 14, 18.4, 23.6]).map((x, index) => [x, 8.1, index % 2 === 0 ? -6 : -10.5] as const), 0.75, ceiling, 0x34584a, [2.4, 1.85, 1.1], detail);
  return [...lightRoom([...solid, ...lamps.solid], [1.44, 1.12, 0.74], back), ...lamps.lights];
}

/** 理髮椅：鍍鉻的圓座、紅皮的椅墊、椅背與頭枕、白瓷的扶手與腳踏。 */
function barberChair(x: number, z: number, detail: VehicleDetail): BufferGeometry[] {
  const [leather, enamel, chrome] = [0x8f2f2a, 0xe6e0d0, 0xa9aead];
  return [
    round(0.7, 0.85, 0.22, x, 0.05, z, chrome, detail === 'low' ? 3 : 7),
    small(detail, x - 0.16, x + 0.16, 0.25, 1.4, z - 0.16, z + 0.16, chrome),
    item(x - 0.85, x + 0.85, 1.4, 1.68, z - 0.8, z + 0.75, enamel),
    item(x - 0.72, x + 0.72, 1.68, 1.98, z - 0.75, z + 0.72, leather),
    item(x - 0.7, x + 0.7, 1.98, 4.1, z - 0.95, z - 0.7, leather),
    small(detail, x - 0.36, x + 0.36, 4.25, 4.8, z - 0.95, z - 0.72, shade(leather, 1.15)),
    ...[-0.86, 0.86].map((side) => item(x + side - 0.13, x + side + 0.13, 1.68, 2.7, z - 0.75, z + 0.5, enamel)),
    small(detail, x - 0.5, x + 0.5, 0.55, 0.68, z + 0.75, z + 1.25, chrome),
  ];
}

/** 理髮店：黑白方格地板；左牆一排鏡子、玻璃瓶與球燈，前面三張理髮椅；右邊是等候的椅子。 */
export function barberRoom([x0, x1]: Spot, detail: VehicleDetail): BufferGeometry[] {
  const [back, front, ceiling] = [-18, -1.3, 10];
  const [tile, wallColor, oak] = [0x9fb5a6, 0xe0d5b8, 0x6b4127];
  const low = detail === 'low';
  const mirrors = [-4.6, -8.6, -12.6];
  const solid = [
    ...roomShell({ x0, x1, frontZ: front, backZ: back, ceiling, floorColor: 0xd6ccb4, wallColor, ceilingColor: 0xcfc5aa }),
    checkered([x0, x1], [back, front], low ? 2.4 : 1.2, 0x3a3936),
    // 牆裙的綠瓷磚與腰線。
    face(x0, x1, 0, 4, back + 0.03, tile),
    face(x0, x1, 4, 4.18, back + 0.05, 0x32473f),
    sidePanel('right', x0 + 0.06, [0, 4], [back, front], tile),
    sidePanel('left', x1 - 0.06, [0, 4], [back, front], tile),
    // 左牆：櫃子、檯面、瓶子、三面鏡子。
    item(x0, x0 + 1.5, 0, 2.9, back + 2, front - 0.6, oak),
    item(x0, x0 + 1.6, 2.9, 3.02, back + 2, front - 0.5, 0xd9d3c4),
    ...mirrors.flatMap((z) => [
      sidePanel('right', x0 + 0.12, [3.6, 7.9], [z - 1.6, z + 1.6], oak),
      sidePanel('right', x0 + 0.16, [3.8, 7.7], [z - 1.4, z + 1.4], 0xb9c6c4),
      ...spread(z - 1.3, z + 1.3, low ? 3 : 7).map((at, index) =>
        small(detail, x0 + 0.4, x0 + 0.66, 3.02, 3.5 + 0.16 * (index % 3), at - 0.13, at + 0.13, cycle([0x3f7f8c, 0xb58a3f, 0x8f2f2a, 0xe0d8c4], index)),
      ),
    ]),
    ...mirrors.flatMap((z) => barberChair(x0 + 4.2, z, detail)),
    // 後牆：毛巾櫃、兩幅相框、掛鐘、衣帽架。
    item(x0 + 5, x0 + 9.4, 0, 6.6, back, back + 1.4, oak),
    ...[1.2, 2.5, 3.8, 5.1].map((y) => face(x0 + 5.3, x0 + 9.1, y, y + 0.7, back + 1.42, 0xe6dfcf)),
    ...([[x0 + 11, 0xb99a6c], [x0 + 14, 0x7f8f86]] as const).flatMap(([x, color]) => [
      face(x - 0.95, x + 0.95, 5, 7.6, back + 0.08, 0x2c2622),
      face(x - 0.75, x + 0.75, 5.2, 7.4, back + 0.1, color),
      dot(x, 6.3, back + 0.12, 0.42, 0x4a3a2c, 7),
    ]),
    dot(x0 + 7.2, 8.2, back + 0.08, 0.72, 0x2c2622, low ? 7 : 16),
    dot(x0 + 7.2, 8.2, back + 0.1, 0.6, 0xece5d2, low ? 7 : 16),
    face(x0 + 7.17, x0 + 7.23, 8.2, 8.66, back + 0.12, 0x2c2622),
    face(x0 + 7.2, x0 + 7.52, 8.17, 8.23, back + 0.12, 0x2c2622),
    // 右邊等候的椅子、矮桌與雜誌。
    ...[-7.4, -9.8, -12.2].flatMap((z) => [
      item(x1 - 2.3, x1 - 0.7, 1.35, 1.6, z - 0.75, z + 0.75, 0x2f4d57),
      item(x1 - 0.85, x1 - 0.6, 1.6, 3.2, z - 0.75, z + 0.75, 0x2f4d57),
      ...[-0.65, 0.55].map((dz) => small(detail, x1 - 2.2, x1 - 2.1, 0, 1.35, z + dz, z + dz + 0.1, 0x9aa09f)),
    ]),
    // 櫥窗台：一瓶一瓶的髮油、毛巾與一盆蕨。
    item(x0, 38.2, 0, 1.62, -2.6, front, oak),
    ...spread(30.4, 35, low ? 4 : 9).map((x, index) => round(0.15, 0.17, 0.5 + 0.18 * (index % 3), x, 1.62, -1.95, cycle([0x3f7f8c, 0x9b3a2d, 0xc7a13e, 0x55734c], index), low ? 3 : 5)),
    round(0.42, 0.3, 0.55, 37, 1.62, -2, 0xb06a44, low ? 3 : 6),
    ...[[-0.3, 0.75], [0.3, 0.8], [0, 1.05]].map(([dx = 0, dy = 0]) => dot(37 + dx, 1.9 + dy, -1.98, 0.42, 0x4f7040, 7)),
    // 一位客人圍著白布，師傅站在後面；另一位坐著等。
    ...customer(x0 + 4.2, -4.7, { coat: 0xe6e0d0, seat: 1.95 }, detail),
    ...customer(x0 + 6, -5.4, { coat: 0xd9e0dc, hair: 0x6b4a30 }, detail),
    ...customer(x1 - 1.6, -9.7, { coat: 0x6b5a7a, seat: 1.55, hair: 0x9a948a }, detail),
  ];
  const globes = pendants((low ? [-5, -12] : [-3.8, -8.6, -13.4]).map((z) => [x0 + 7.4, 8.2, z] as const), 0.52, ceiling, 0xc9a768, [2.3, 1.95, 1.4], detail);
  return [
    ...lightRoom([...solid, ...globes.solid], [1.4, 1.2, 0.92], back),
    ...globes.lights,
    ...mirrors.map((z) => glowing(only(block(x0 + 0.1, x0 + 0.34, 8, 8.3, z - 1.2, z + 1.2, 0xffffff), 'right', 'down', 'front'), [2, 1.72, 1.25])),
  ];
}

/** 甜筒的剪影：餅乾筒與一兩球冰淇淋。 */
const coneCutout = (x: number, y: number, z: number, size: number, scoops: readonly number[], detail: VehicleDetail): BufferGeometry =>
  cutout(x, y, z, [
    [0xc2914f, [[-0.3 * size, 0], [0, -0.95 * size], [0.3 * size, 0]]],
    ...scoops.map((color, index) => [color, circle(0.36 * size * (1 - 0.12 * index), detail === 'low' ? 6 : 10).map(([u, v]): Spot => [u, v + (0.2 + 0.42 * index) * size])] as const),
  ]);

/**
 * 冰淇淋店：薄荷綠的牆裙、方格地板；外帶窗口後面一櫃子一桶一桶的冰淇淋與戴紙帽的店員；
 * 後牆是奶昔機、玻璃罐與只有圖的菜單；窗邊一組卡座。
 */
export function iceCreamRoom([x0, x1]: Spot, detail: VehicleDetail): BufferGeometry[] {
  const [back, front, ceiling] = [-15, -1, 9.5];
  const [mint, rose, cream] = [0x8db7a3, 0xa84d58, 0xeae0c8];
  const low = detail === 'low';
  const flavors = [0x5a3a28, 0xd98f98, 0xf1e6c6, 0x9cc7a6, 0x8a6f9c, 0xd9a55a, 0xc2545c, 0xe0cfa8, 0x7a4a30, 0xb7cfa0, 0xe6b9a0, 0x6f86a8];
  const tub = (index: number): BufferGeometry[] => {
    const [x, z] = [64.1 + (index % 6) * 1.26, index < 6 ? -1.85 : -2.9];
    const flat = (radius: number, y: number, color: number): BufferGeometry => plain(polygons([circle(radius, low ? 5 : 9).map(([u, v]) => new Vector3(x + u, y, z - v))], color));
    return [flat(0.52, 3.43, 0xb4b8b6), flat(0.44, 3.46, cycle(flavors, index))];
  };
  const dial = (x: number, y: number, z: number, radius: number, color: number): BufferGeometry =>
    plain(polygons([circle(radius, low ? 8 : 20).map(([u, v]) => new Vector3(x + u, y + v, z))], color));
  const solid = [
    ...roomShell({ x0, x1, frontZ: front, backZ: back, ceiling, floorColor: 0xe0d6bf, wallColor: 0xe9dfc8, ceilingColor: 0xd9d0ba }),
    checkered([x0, x1], [back, front], low ? 2.8 : 1.4, 0xb0626a),
    face(x0, x1, 0, 3.9, back + 0.03, mint),
    ...([['right', x0 + 0.06], ['left', x1 - 0.06]] as const).map(([side, x]) => sidePanel(side, x, [0, 3.9], [back, front], mint)),
    face(x0, x1, 3.9, 4.06, back + 0.05, rose),
    // 冰淇淋櫃，兩排桶子，店員站在後面。
    item(63.2, 71.4, 0, 3.4, -3.5, -1, 0xd6d9d4),
    ...Array.from({ length: 12 }, (_, index) => tub(index)).flat(),
    ...customer(65.4, -4.6, { coat: 0xe9e3d2, apron: rose, hair: 0x5a3a24 }, detail),
    ...customer(69.4, -4.6, { coat: 0xdad9cf, apron: mint }, detail),
    ...[65.4, 69.4].map((x) => small(detail, x - 0.27, x + 0.27, 5.74, 6.06, -4.8, -4.4, 0xf3efe2)),
    // 後牆：檯面、奶昔機、玻璃罐、只有圖的菜單。
    item(60, x1, 0, 3.2, back, back + 1.8, cream),
    item(59.8, x1, 3.2, 3.36, back, back + 1.95, 0xb4b8b6),
    ...[62.4, 63.6, 64.8].flatMap((x) => [small(detail, x - 0.28, x + 0.28, 3.36, 5, back + 0.5, back + 1, mint), round(0.17, 0.13, 0.55, x, 3.6, back + 1.3, 0xc2c6c5, low ? 3 : 5)]),
    ...spread(67, 80, low ? 5 : 10).map((x, index) => round(0.3, 0.3, 0.75, x, 3.36, back + 1.2, cycle([0xc2545c, 0xd9a55a, 0x5a3a28, 0x9cc7a6], index), low ? 3 : 5)),
    ...[63, 67.6, 72.2, 76.8].flatMap((x, index) => [
      face(x - 2.1, x + 2.1, 5.5, 8.9, back + 0.08, index % 2 === 0 ? 0x4f7f70 : rose),
      face(x - 1.95, x + 1.95, 5.65, 8.75, back + 0.1, cream),
      ...[-1.15, 0, 1.15].map((dx, cone) => coneCutout(x + dx, 7.1, back + 0.13, 0.95, [cycle(flavors, index * 3 + cone), cycle(flavors, index * 5 + cone + 4)], detail)),
      ...(low ? [] : [face(x - 1.4, x + 1.4, 5.85, 5.97, back + 0.13, 0x8a8272)]),
    ]),
    // 西牆（從東邊斜斜看進來的那一面）三幅甜筒的畫，後牆一面鐘。
    ...[-4.3, -8, -11.7].flatMap((z, index) => [
      sidePanel('right', x0 + 0.1, [5.2, 8.6], [z - 1.35, z + 1.35], index === 1 ? rose : 0x4f7f70),
      sidePanel('right', x0 + 0.13, [5.35, 8.45], [z - 1.2, z + 1.2], cream),
      coneCutout(0, 7, 0, 1.45, [cycle(flavors, index * 4 + 1), cycle(flavors, index * 3 + 3)], detail).rotateY(Math.PI / 2).translate(x0 + 0.2, 0, z),
    ]),
    dial(56.7, 6.9, back + 0.12, 1, 0xf0e8d2),
    face(56.65, 56.75, 6.9, 7.65, back + 0.14, 0x2b2620),
    face(56.7, 57.25, 6.85, 6.95, back + 0.14, 0x2b2620),
    // 窗邊的卡座：兩張面對面的椅子、一張桌子、兩個人與兩杯聖代。
    ...[53, 59.2].flatMap((x, index) => [item(x, x + 1.8, 0, 1.5, -5.6, -1.6, rose), item(index === 0 ? x : x + 1.5, index === 0 ? x + 0.3 : x + 1.8, 1.5, 3.7, -5.6, -1.6, shade(rose, 1.1))]),
    item(55.6, 58.6, 2.4, 2.56, -5.2, -1.9, 0xe9e3d2),
    small(detail, 57, 57.2, 0, 2.4, -3.7, -3.5, 0xa9adab),
    ...[56.2, 58].flatMap((x, index) => [round(0.17, 0.08, 0.5, x, 2.56, -2.6, 0xe9dcc2, low ? 3 : 5), round(0.04, 0.2, 0.26, x, 3.06, -2.6, cycle(flavors, 1 + index * 2), low ? 3 : 5)]),
    ...customer(54.6, -3.4, { coat: 0x4f7086, seat: 1.55 }, detail),
    ...customer(59.4, -3.2, { coat: 0xc79a3f, seat: 1.55, hair: 0x6b4526 }, detail),
    ...customer(77.6, -8.4, { coat: 0x7f8f6a, away: true }, detail),
  ];
  const globes = pendants((low ? [57, 67, 77] : [54.8, 59.4, 64, 68.6, 73.2, 77.8]).map((x) => [x, 8, -7] as const), 0.48, ceiling, 0xc2c6c5, [2.2, 1.95, 1.5], detail);
  // 鐘的外圈是粉紅色的霓虹燈管。
  return [...lightRoom([...solid, ...globes.solid], [1.34, 1.2, 0.96], back), ...globes.lights, glowing(dial(56.7, 6.9, back + 0.1, 1.16, 0xffffff), [2.1, 0.72, 0.86])];
}

/** 銀行：石頭地板的高大廳，後面一排銅格柵的櫃檯、銅鐘與吊燈，窗邊一張寫字桌。 */
export function bankRoom([x0, x1]: Spot, detail: VehicleDetail): BufferGeometry[] {
  const [back, front, ceiling] = [-36, -2.2, 18];
  const [oak, marble, brass] = [0x6d4a30, 0xb9b2a0, 0xb58c46];
  const low = detail === 'low';
  const counter = -15;
  const solid = [
    ...roomShell({ x0, x1, frontZ: front, backZ: back, ceiling, floorColor: 0x9c927e, wallColor: 0xcdbf9f, ceilingColor: 0xd3c8ac }).slice(0, 4),
    sidePanel('right', x0 + 0.05, [0, 4.4], [back, front], 0x6b7566),
    item(x0 + 1, x1 - 3, 0, 3.8, counter - 1.4, counter, marble),
    item(x0 + 0.9, x1 - 2.9, 3.8, 4, counter - 1.5, counter + 0.2, oak),
    item(x0 + 1, x1 - 3, 7.6, 8.1, counter - 0.3, counter, oak),
    ...spread(x0 + 1, x1 - 3, 5).map((x) => small(detail, x - 0.16, x + 0.16, 4, 7.6, counter - 0.3, counter, oak)),
    ...spread(x0 + 1.4, x1 - 3.4, low ? 14 : 40).map((x) => face(x - 0.035, x + 0.035, 4.9, 7.6, counter - 0.1, brass)),
    ...customer(90, counter - 2.6, { coat: 0x3f4a5a }, detail),
    ...customer(97.6, counter - 2.6, { coat: 0x6a4a48, hair: 0x7a6a58 }, detail),
    ...customer(96, -10.5, { coat: 0x5a6a50, away: true }, detail),
    // 東牆窗與窗之間的牆。
    ...([[back, -34], [-28.6, -22.4], [-17, -10.8], [-5.4, front]] as const).map((run) => sidePanel('left', x1, [0, ceiling], run, 0xcdbf9f)),
    // 正面那道牆的裡側：從東邊的窗看進去才不會穿出去。
    plain(only(block(x0, x1, 0, ceiling, front - 0.05, front, 0xcdbf9f), 'back')),
    sidePanel('left', x1, [0, 4.6], [back, front], 0xcdbf9f),
    sidePanel('left', x1, [16, ceiling], [back, front], 0xcdbf9f),
    item(100.6, 104.6, 0, 3.2, -9.6, -6.2, oak),
    item(100.4, 104.8, 3.2, 3.36, -9.8, -6, shade(oak, 1.2)),
  ];
  const lamps = pendants((low ? [89, 100] : [88, 94.4, 100.8]).flatMap((x) => (low ? [-9] : [-8, -22]).map((z) => [x, 12.4, z] as const)), 0.85, ceiling, brass, [2, 1.6, 0.98], detail);
  return [...lightRoom([...solid, ...lamps.solid], [1.36, 1.12, 0.78], back), ...lamps.lights];
}
