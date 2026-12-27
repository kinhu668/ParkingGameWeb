// 3-1 對街的咖啡店與美術用品店，玻璃後面看得到的店內。
// 零件與材質在 interiorKit.ts；座標與各自的店面相同（英尺，牆面 z = 0）。只從外面看，背面與底面不畫。
import { Color, type BufferGeometry } from 'three';
import type { VehicleDetail } from '../render/quality';
import { dot, face, glowing, GROCERY, item, lightRoom, PAINT, plain, stocked, turned, type Rgb } from './interiorKit';
import type { Shop } from './nightNorthKit';
import { customer, floorAndCeiling, pendants, sidePanel, small } from './northShopRooms';
import { block, only, polygons, shade } from './partShapes';
import { cake, loaf, round } from './plazaInterior';
import { quad, spread, type Spot } from './plazaStores';
import { CAFE, CAFE_PLAN } from './publicStreetCafe';
import { bend, patch } from './publicStreetKit';
import { PENCIL_BAYS, PENCIL_DOOR_Z, PENCILS } from './publicStreetPencils';

const cycle = (colors: readonly number[], index: number): number => colors[index % colors.length] ?? 0xffffff;

/** 一張小圓桌：桌面、中柱。 */
const roundTable = (x: number, z: number, radius: number, color: number, detail: VehicleDetail): BufferGeometry[] => [
  turned([[radius, 2.4], [radius, 2.5], [0, 2.5]], x, z, color, detail === 'low' ? 6 : 14),
  face(x - 0.07, x + 0.07, 0, 2.4, z, 0x2a2622),
];

/** 咖啡店：棋盤格的地、左邊的長吧台與高腳椅、後牆的杯架與黑板菜單，右牆兩格卡座，窗邊的小桌。 */
export function cafeRoom({ parts, options: { detail }, low }: Shop): void {
  const [x0, x1, back, ceiling] = [CAFE.x0 + 0.4, CAFE.x1 - 0.4, -17, 10.4];
  const { glass, door, left, right, radius } = CAFE_PLAN;
  const [jade, coral, cream, walnut] = [0x4f8a74, 0xa8402c, 0xe6d9b8, 0x5d3f28];
  const front = glass - 0.15;
  const curve = (x: number, from: number, to: number): Spot[] => bend([x, front - radius + 0.15], radius - 0.15, from, to, low ? 3 : 6);
  // 門口凹進來的那一塊是街上的，地板與天花板讓開。
  const plans: Spot[][] = [
    [[x0, back], [x0, door], [x1, door], [x1, back]],
    [[x0, door], [x0, front], ...curve(left, 0, 90), [left + radius - 0.15, door]],
    [[right - radius + 0.15, door], ...curve(right, -90, 0), [x1, front], [x1, door]],
  ];
  const [columns, rows] = low ? [10, 4] : [20, 8];
  const [wide, deep] = [(x1 - x0) / columns, (front + 12.6) / rows];
  const tiles = Array.from({ length: columns * rows }, (_, index): Spot => [x0 + (index % columns) * wide, front - Math.floor(index / columns) * deep]).filter(
    ([x, z], index) => (index + Math.floor(index / columns)) % 2 === 0 && !(z > door && x + wide > left && x < right),
  );
  const solid = [
    ...plans.flatMap((plan) => floorAndCeiling(plan, ceiling, 0xcfc3a6, cream)),
    ...tiles.map(([x, z]) => plain(only(block(x, x + wide, 0.02, 0.04, z - deep, z, 0x5a2d24), 'up'))),
    // 牆：下半玉綠的護牆板，上半奶油色。
    face(x0, x1, 0, 3.6, back + 0.02, jade),
    face(x0, x1, 3.6, ceiling, back, cream),
    sidePanel('right', x0, [0, 3.6], [back, front], jade),
    sidePanel('right', x0, [3.6, ceiling], [back, front], cream),
    sidePanel('left', x1, [0, 3.6], [back, front], jade),
    sidePanel('left', x1, [3.6, ceiling], [back, front], cream),
    // 吧台：直的木條、黑檯面。
    item(-21.8, -9.2, 0, 3.4, -13, -10.9, walnut),
    ...(low ? [] : spread(-21.5, -9.5, 20).map((x) => face(x - 0.13, x + 0.13, 0.4, 3.2, -10.86, shade(walnut, 1.35)))),
    item(-22, -9, 3.4, 3.58, -13.1, -10.6, 0x22211f),
    // 後面的櫃子、杯架、三塊黑板。
    item(-22, -8.4, 0, 3.3, back, back + 1.6, shade(walnut, 0.8)),
    stocked([-22, back + 0.9], [-15.6, back + 0.9], 4.7, 1, GROCERY + 1, 0.31),
    stocked([-15, back + 0.9], [-8.6, back + 0.9], 4.7, 1, GROCERY + 3, 0.62),
    ...[4.6, 6].map((y) => small(detail, -22.2, -8.4, y, y + 0.12, back, back + 1, walnut)),
    ...spread(-21.6, -8.9, low ? 9 : 22).map((x, index) => small(detail, x - 0.14, x + 0.14, 6.12, 6.4 + 0.1 * (index % 3), back + 0.4, back + 0.7, cycle([0xf2ede0, 0xd9cfba, 0x6fa58f, 0xb9503a], index))),
    ...[-19.8, -15.3, -10.8].flatMap((x, index) => [
      small(detail, x - 2, x + 2, 7.1, 9.5, back, back + 0.15, 0x3b2a1c),
      face(x - 1.85, x + 1.85, 7.25, 9.35, back + 0.17, 0x25302d),
      ...(low ? [8.7, 7.9] : [8.95, 8.55, 8.2, 7.85, 7.5]).flatMap((y, line) => [
        face(x - 1.6, x + 0.3 + 0.28 * ((line * 2 + index) % 4), y, y + 0.1, back + 0.19, 0xcac6b6),
        face(x + 1.2, x + 1.6, y, y + 0.1, back + 0.19, 0xd9a85c),
      ]),
    ]),
    // 咖啡機、磨豆機、點心罩。
    item(-19.4, -16, 3.58, 5, -12.7, -11.4, 0xbfc1bd),
    item(-19.5, -15.9, 5, 5.18, -12.8, -11.3, coral),
    ...[-18.7, -17.7, -16.7].map((x) => small(detail, x - 0.16, x + 0.16, 4, 4.3, -11.4, -11.1, 0x2a2826)),
    round(0.3, 0.16, 0.6, -15.2, 4.5, -12, 0x3c2a1c, 5),
    item(-15.45, -14.95, 3.58, 4.5, -12.3, -11.7, 0x26282a),
    ...(low ? [] : [...cake(-12.8, 3.58, -11.8, 0.6, [0xf0e3cb, 0xa8402c], detail), ...cake(-11.1, 3.58, -11.7, 0.55, [0x5a3421, 0xe9dcc0], detail), ...loaf(-9.9, 3.6, -11.6, 0.9, 0.5, 0.45, 0xb87f42, detail)]),
    // 高腳椅。
    ...(low ? [-19.4, -15.4, -11.4] : [-20.4, -18, -15.6, -13.2, -10.8]).flatMap((x) => [
      low ? face(x - 0.08, x + 0.08, 0, 2.3, -9.3, 0x8d8f8c) : turned([[0.5, 0.05], [0.08, 0.16], [0.08, 2.3]], x, -9.3, 0x8d8f8c, 6),
      turned([[0.62, 2.26], [0.63, 2.5], [0, 2.54]], x, -9.3, coral, low ? 5 : 10),
    ]),
    // 右牆的卡座：珊瑚紅的椅背、桌子、牆上的畫。
    ...[-7.4, -11.4, -15.4].map((z) => item(2.2, x1, 0, 4.3, z - 0.35, z + 0.35, coral)),
    ...[-7.4, -11.4].flatMap((z) => [
      item(2.4, x1, 0, 1.5, z - 1.4, z - 0.35, shade(coral, 0.85)),
      item(2.4, x1, 0, 1.5, z - 3.65, z - 2.6, shade(coral, 0.85)),
      item(2.5, x1, 2.4, 2.52, z - 2.75, z - 1.25, 0xd8cdb2),
      sidePanel('left', x1 - 0.06, [5.2, 7.6], [z - 3, z - 1], walnut),
      sidePanel('left', x1 - 0.1, [5.4, 7.4], [z - 2.8, z - 1.2], cycle([0x6a8f9a, 0xc49a56], z < -8 ? 0 : 1)),
    ]),
    // 窗邊。
    ...[-20.4, -14.4].flatMap((x) => roundTable(x, -3.6, 1.05, 0xe2d8c0, detail)),
    ...(low ? [] : roundTable(4.8, -3.4, 1, 0xe2d8c0, detail)),
    ...customer(-22, -3.7, { coat: 0x486a86, seat: 1.55 }, detail),
    ...customer(-18.7, -3.8, { coat: 0xb0703a, seat: 1.55, hair: 0x7a4a26 }, detail),
    ...customer(-12.8, -3.9, { coat: 0x7a4256, seat: 1.55, hair: 0x9a938a }, 'low'),
    ...customer(6.4, -3.5, { coat: 0x5f7350, seat: 1.55 }, 'low'),
    ...customer(-15.8, -14.4, { coat: 0xe6dfcd, apron: jade }, 'low'),
    ...(low ? [] : [...customer(-18, -8.9, { coat: 0x3f4756, away: true, seat: 2.5 }, 'low'), ...customer(-0.6, -9.6, { coat: 0x9c5a3c, away: true }, 'low')]),
  ];
  const warm: Rgb = [2.4, 1.6, 0.76];
  const globes = pendants(low ? [[-18, 7.6, -5], [4.8, 7.6, -5]] : [[-20.4, 7.3, -4], [-14.4, 7.3, -4], [4.8, 7.3, -4], [-19.2, 7.6, -11.4], [-15.4, 7.6, -11.4], [-11.6, 7.6, -11.4]], 0.62, ceiling, coral, warm, detail);
  parts.inside.push(
    ...lightRoom([...solid, ...globes.solid], [1.45, 1.12, 0.74], back),
    ...globes.lights,
    // 杯架底下的燈照亮後牆。
    glowing(polygons([quad(-22, -8.6, 4.42, 4.56, back + 1.02)], 0xffffff), [2, 1.5, 0.8]),
  );
}

/** 立在畫架上的一張畫：畫架、白邊、畫裡的顏色（以畫布的左下角為原點、寬高都是 1）。 */
function easel(x: number, z: number, [wide, tall]: Spot, strokes: readonly (readonly [color: number, outline: readonly Spot[]])[], detail: VehicleDetail): BufferGeometry[] {
  const [foot, left] = [3.3, x - wide / 2];
  const wood = 0x9a7446;
  return [
    ...[-0.75, 0.62].map((dx) => small(detail, x + dx, x + dx + 0.13, 1.9, foot + 0.2, z - 0.1, z, wood)),
    small(detail, x - 0.07, x + 0.07, 1.9, foot + tall + 0.5, z - 0.3, z - 0.2, shade(wood, 0.8)),
    small(detail, x - wide / 2 - 0.1, x + wide / 2 + 0.1, foot - 0.14, foot, z - 0.1, z + 0.2, wood),
    item(left, left + wide, foot, foot + tall, z - 0.08, z + 0.02, 0xe9e2d0),
    ...strokes.map(([color, outline], index) => patch(outline.map(([u, v]): Spot => [left + (0.05 + 0.9 * u) * wide, foot + (0.05 + 0.9 * v) * tall]), z + 0.03 + 0.012 * index, color)),
  ];
}

const FULL: readonly Spot[] = [[0, 0], [1, 0], [1, 1], [0, 1]];

/** 美術用品店：後牆一整面照色相排的顏料，窗裡有三張畫架、一個大色環與插滿色鉛筆的罐子、一捲一捲的紙與木頭人偶。 */
export function pencilsRoom({ parts, options: { detail }, low }: Shop): void {
  const [x0, x1, back, ceiling, front] = [PENCILS.x0 + 1.2, PENCILS.x1 - 1.2, -18, 11.2, -1.3];
  const [oak, wall, slate] = [0x9a7449, 0xded6c4, 0x3d575d];
  const [bay1, bay2, door, bay4] = PENCIL_BAYS;
  const hue = (value: number, light: number): number => new Color().setHSL(value, 0.62, light).getHex();
  const [columns, rows] = low ? [14, 2] : [34, 5];
  const pots = low ? [21.6, 23.4, 26.6] : [21.1, 22.2, 23.3, 25, 26.1, 27.2];
  const solid = [
    ...[
      [[x0, back], [x0, PENCIL_DOOR_Z], [x1, PENCIL_DOOR_Z], [x1, back]],
      [[x0, PENCIL_DOOR_Z], [x0, front], [door[0], front], [door[0], PENCIL_DOOR_Z]],
      [[door[1], PENCIL_DOOR_Z], [door[1], front], [x1, front], [x1, PENCIL_DOOR_Z]],
    ].flatMap((plan) => floorAndCeiling(plan as unknown as readonly Spot[], ceiling, 0x8a6b48, 0x5b564c)),
    face(x0, x1, 0, ceiling, back, wall),
    face(x0, x1, 8.7, ceiling, back + 0.03, slate),
    sidePanel('right', x0, [0, ceiling], [back, front], slate),
    sidePanel('left', x1, [0, ceiling], [back, front], slate),
    // 門口往裡退的那兩面牆的背後。
    sidePanel('left', door[0], [0, ceiling], [PENCIL_DOOR_Z, front], shade(wall, 0.7)),
    sidePanel('right', door[1], [0, ceiling], [PENCIL_DOOR_Z, front], shade(wall, 0.7)),
    // 一整面的顏料：左到右是色相，上下是深淺。
    item(x0 + 1.4, x1 - 1.4, 2.2, 2.4, back, back + 0.8, oak),
    ...Array.from({ length: rows }, (_, row) => [
      face(x0 + 1.4, x1 - 1.4, 2.4 + (row + 1) * (6 / rows) - 0.12, 2.4 + (row + 1) * (6 / rows), back + 0.5, oak),
      ...spread(x0 + 1.6, x1 - 1.6, columns).slice(0, -1).map((x, column) => {
        const wide = (x1 - x0 - 3.2) / columns;
        return face(x + 0.08, x + wide - 0.08, 2.42 + row * (6 / rows), 2.4 + (row + 0.78) * (6 / rows), back + 0.45, hue(column / columns, 0.2 + (0.34 * row) / rows));
      }),
    ]).flat(),
    // 兩排架子與櫃檯。
    ...([[12.5, 21.5, -8.4], [24.5, 34, -9.4], [12.5, 21.5, -13]] as const).flatMap(([a, b, z], index) => [
      item(a, b, 0, 0.35, z - 1, z + 1, shade(oak, 0.7)),
      stocked([a, z + 0.9], [b, z + 0.9], 0.35, 2, PAINT, 0.17 + 0.29 * index),
      stocked([a + 0.1, z + 0.5], [b - 0.1, z + 0.5], 2.65, 1, GROCERY + 4, 0.4 + 0.2 * index),
      item(a - 0.1, b + 0.1, 3.8, 3.95, z - 1, z + 0.6, oak),
    ]),
    item(38.5, 46.2, 0, 3.3, -11.5, -9.6, oak),
    item(38.3, 46.4, 3.3, 3.45, -11.6, -9.4, 0x3a3029),
    item(43.4, 44.6, 3.45, 4.35, -11, -10.2, 0x35383a),
    ...customer(41.4, -12.6, { coat: 0x2f4d66, apron: 0xc99a3a, hair: 0x5a3a22 }, 'low'),
    ...customer(39.6, -7.9, { coat: 0x8a5a4a, away: true }, 'low'),
    ...(low ? [] : customer(27.4, -6.4, { coat: 0x5d6f58, away: true, hair: 0x8f8a80 }, detail)),
    // 櫥窗台。
    ...[bay1, bay2, bay4].map(([a, b]) => item(a, b, 0, 1.9, -4, front, 0xc9bda2)),
    // 畫架：山丘與太陽、靜物、色塊。
    ...easel(12.3, -2.4, [1.9, 2.4], [[0x8fb3c4, FULL], [0xe3a94a, [[0.6, 0.62], [0.76, 0.62], [0.82, 0.74], [0.68, 0.84], [0.55, 0.74]]], [0x5f7f6a, [[0, 0], [1, 0], [1, 0.42], [0.66, 0.62], [0.3, 0.4], [0, 0.5]]], [0x3f5a48, [[0, 0], [1, 0], [1, 0.2], [0.4, 0.32], [0, 0.18]]]], detail),
    ...easel(14.9, -2.9, [2.3, 1.9], [[0xc9b79a, FULL], [0x7a4a36, [[0, 0], [1, 0], [1, 0.3], [0, 0.3]]], [0xb5452f, [[0.2, 0.22], [0.42, 0.22], [0.48, 0.4], [0.42, 0.58], [0.2, 0.58], [0.14, 0.4]]], [0x37607a, [[0.58, 0.2], [0.8, 0.2], [0.84, 0.55], [0.73, 0.68], [0.73, 0.85], [0.65, 0.85], [0.65, 0.68], [0.54, 0.55]]]], detail),
    ...easel(17.1, -2.3, [1.5, 2.6], [[0xe7dfcc, FULL], [0xc2482f, [[0, 0.55], [0.62, 0.55], [0.62, 1], [0, 1]]], [0x2f5d7c, [[0.68, 0], [1, 0], [1, 0.5], [0.68, 0.5]]], [0xe0ad3c, [[0, 0], [0.4, 0], [0.4, 0.3], [0, 0.3]]]], detail),
    // 色環：十二塊。
    ...Array.from({ length: 12 }, (_, index) => dot(24.1, 6.1, -2.2, 1.45, hue(index / 12, 0.36), 3, (index / 6) * Math.PI, Math.PI / 6)),
    dot(24.1, 6.1, -2.17, 0.62, 0xefe8d6, low ? 8 : 20),
    face(24.07, 24.13, 7.5, ceiling, -2.2, 0x2a2826),
    // 插滿色鉛筆的罐子。
    ...pots.flatMap((x, index) => [
      round(0.36, 0.32, 0.85, x, 1.9, -2.2 - 0.5 * (index % 2), [0xd8d2c2, 0x6f8f98, 0x3a3d3f][index % 3] ?? 0xd8d2c2, low ? 3 : 8),
      ...(low ? [-0.16, 0.14] : [-0.27, -0.16, -0.05, 0.06, 0.17, 0.27]).map((dx, pencil) => {
        const [z, top, lean] = [-2.25 - 0.5 * (index % 2), 3.5 + 0.22 * ((pencil * 2 + index) % 3), dx * 0.9];
        return patch([[x + dx - 0.04, 2.7], [x + dx + 0.04, 2.7], [x + dx + lean + 0.04, top], [x + dx + lean, top + 0.18], [x + dx + lean - 0.04, top]], z, hue((index * 6 + pencil) / 36, 0.34));
      }),
    ]),
    // 一捲一捲的紙、木頭人偶、疊起來的素描本。
    ...spread(40.4, 43.4, low ? 3 : 9).map((x, index) => round(0.17, 0.17, 3.2 + 0.5 * ((index * 5) % 4), x, 1.9, -2.3 - 0.35 * (index % 2), hue(0.06 + ((index * 5) % 10) / 14, 0.55), low ? 3 : 6)),
    item(40.2, 43.6, 1.9, 2.7, -3, -1.75, oak),
    ...(low ? [] : mannequin(45.3, 1.9, -2.3)),
    ...(low ? [] : [0, 1, 2, 3]).map((layer) => item(46.2, 47.2 - 0.06 * layer, 1.9 + layer * 0.16, 2.04 + layer * 0.16, -2.9, -2, [0x2b2b2c, 0xa33f30, 0x31556b, 0xc99a3a][layer] ?? 0)),
  ];
  const lamps = pendants((low ? [16, 34, 44] : [14.4, 20, 26, 33.9, 39.6, 44.6]).map((x) => [x, 8.6, -6.2] as const), 0.75, ceiling, 0x24282a, [2.5, 2, 1.25], detail);
  parts.inside.push(...lightRoom([...solid, ...lamps.solid], [1.42, 1.22, 0.94], back), ...lamps.lights);
}

/** 畫畫用的木頭人偶：一手舉起來。 */
function mannequin(x: number, y: number, z: number): BufferGeometry[] {
  const [wood, sides] = [0xd0a468, 8];
  const limb = (points: readonly Spot[], width: number): BufferGeometry[] =>
    points.slice(1).map(([bx, by], index) => {
      const [ax, ay] = points[index] ?? [bx, by];
      const length = Math.hypot(bx - ax, by - ay);
      const [nx, ny] = [((ay - by) / length) * width, ((bx - ax) / length) * width];
      return patch([[x + ax - nx, y + ay - ny], [x + ax + nx, y + ay + ny], [x + bx + nx * 0.8, y + by + ny * 0.8], [x + bx - nx * 0.8, y + by - ny * 0.8]].reverse() as unknown as Spot[], z + 0.02 * index, shade(wood, index === 0 ? 0.92 : 1.05));
    });
  return [
    round(0.62, 0.66, 0.16, x, y, z, shade(wood, 0.7), sides),
    ...limb([[-0.12, 1.75], [-0.3, 0.95], [-0.22, 0.16]], 0.09),
    ...limb([[0.12, 1.75], [0.2, 0.95], [0.3, 0.16]], 0.09),
    ...limb([[-0.28, 2.85], [-0.75, 2.4], [-0.55, 1.85]], 0.075),
    ...limb([[0.28, 2.85], [0.72, 3.25], [0.62, 3.95]], 0.075),
    round(0.28, 0.2, 0.42, x, y + 1.7, z, wood, sides),
    round(0.36, 0.24, 0.8, x, y + 2.14, z, shade(wood, 1.06), sides),
    round(0.2, 0.26, 0.55, x, y + 3.08, z, wood, sides),
  ];
}
