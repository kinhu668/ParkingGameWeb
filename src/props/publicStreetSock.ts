// 3-1 對街的 THE LEFT SOCK：兩層的橘紅磚店樓，只賣左腳的襪子。深藍的木作店面、稜鏡玻璃的氣窗，櫥窗裡兩條曬衣繩掛滿襪子；
// 門邊伸出一隻條紋的大襪子。二樓的窗是二、三、二一組，拱上夾著淺色的磚；女兒牆中間高起來，嵌著年份的石頭。
// 座標見 publicStreetKit.ts；這一棟在 x −112…−66。
import { Vector3, type BufferGeometry } from 'three';
import { signText } from '../level/environmentSigns';
import { streaks } from './alleyKit';
import { face, item, lightRoom, plain } from './interiorKit';
import { corbels, signArm } from './mainSouthKit';
import { post, solid, spout, strip, type Shop, type Spot } from './nightNorthKit';
import { molding, reveals } from './northKit';
import { customer, floorAndCeiling, pendants, sidePanel } from './northShopRooms';
import { polygons, shade } from './partShapes';
import { round } from './plazaInterior';
import { spread, timberDoor } from './plazaStores';
import { archFill, darkRooms, DEPTH, facade, footing, inset, plate, ring, roof, sashWindow, steelSash } from './publicStreetKit';
import { flatNumber, lettering } from './signLetters';
import { addressPlate, panel, wall, type Opening } from './storefrontKit';

const [X0, X1, TOP] = [-112, -66, 26];
const [BRICK, BUFF, NAVY, CREAM, STONE, RED] = [0xbd7650, 0xd0b88c, 0x2f4256, 0xe9dcbd, 0xb9ad93, 0xb23c2e];
/** 上樓的門、店面、凹進去的店門。 */
const STAIR = [-109.8, -105.6] as const;
const SHOP = [-103.4, -68.2] as const;
const ENTRY = { x0: -89.4, x1: -82.2, back: -3.8 } as const;
const [SILL, BAR, HEAD, GLASS] = [1.9, 7.9, 10.1, -0.5];

type Patch = readonly [part: 'leg' | 'heel' | 'foot' | 'toe', outline: readonly Spot[], row: number];

/** 櫥窗裡的襪子遠看只剩襪筒、一道條紋與腳。 */
const FAR_SOCK: readonly Patch[] = [
  ['leg', [[0, 0.36], [0.35, 0.36], [0.35, 1], [0, 1]], 0],
  ['leg', [[0, 0.56], [0.35, 0.56], [0.35, 0.78], [0, 0.78]], 1],
  ['toe', [[0, 0.36], [0, 0.06], [0.72, 0], [0.8, 0.16], [0.35, 0.36]], 0],
];

/** 一隻襪子（高 1，腳尖朝右）拆成一塊一塊凸的顏色：襪筒的條紋、腳跟、腳背、腳尖。 */
const sock = (stripes: number): Patch[] => [
  ...spread(0.36, 1, stripes).slice(0, -1).map((y, row): Patch => ['leg', [[0, y], [0.35, y], [0.35, y + 0.64 / stripes], [0, y + 0.64 / stripes]], row]),
  ['heel', [[0, 0.36], [0, 0.13], [0.09, 0], [0.33, 0], [0.35, 0.36]], 0],
  ['foot', [[0.33, 0], [0.64, 0], [0.64, 0.235], [0.35, 0.36]], 0],
  ['toe', [[0.64, 0], [0.75, 0.025], [0.81, 0.1], [0.79, 0.18], [0.72, 0.225], [0.64, 0.235]], 0],
];

const paint = ([part, , row]: Patch, [base, stripe, tip]: readonly [number, number, number]): number => (part === 'heel' || part === 'toe' ? tip : part === 'leg' && row % 2 === 1 ? stripe : base);

/** 掛在鐵臂上的大襪子：兩面都看得到，邊緣有厚度；腳尖朝街。 */
function bladeSign({ parts, low, options: { detail } }: Shop): void {
  const [x, y, z, size, half] = [-104.5, 10.5, 0.55, 4.1, 0.16];
  signArm(parts, x, y + size + 0.55, 0, 2.3, detail);
  const patches = sock(low ? 4 : 6);
  const colors = [CREAM, RED, 0x2f4d6b] as const;
  const at = (side: number, [u, v]: Spot): Vector3 => new Vector3(x + side, y + v * size, z + u * size);
  // 朝東與朝西各一面；邊緣沿著整隻襪子的輪廓走一圈。
  const rim: readonly Spot[] = [[0, 1], [0, 0.13], [0.09, 0], [0.64, 0], [0.75, 0.025], [0.81, 0.1], [0.79, 0.18], [0.72, 0.225], [0.64, 0.235], [0.35, 0.36], [0.35, 1]];
  parts.trim.push(
    polygons(
      [...patches.map(([, outline]) => outline.map((point) => at(-half, point))), ...patches.map(([, outline]) => [...outline].reverse().map((point) => at(half, point)))],
      [...patches, ...patches].map((patch) => paint(patch, colors)),
    ),
    polygons(rim.map((from, index) => [at(half, from), at(half, rim[(index + 1) % rim.length] ?? from), at(-half, rim[(index + 1) % rim.length] ?? from), at(-half, from)]), 0x24384b),
  );
  parts.metal.push(...[0.1, 0.27].map((u) => solid(x - 0.03, x + 0.03, y + size, y + size + 0.5, z + u * size - 0.03, z + u * size + 0.03, 0x2a2826)));
}

/** 一樓：深藍的木作。櫥窗兩邊各一面，中間斜斜退進去的店門；最左邊是上樓的門。 */
function shopFront(shop: Shop): void {
  const { parts, low, options: { detail } } = shop;
  parts.brick.push(wall([X0, X1, 0, 13.4], 0, BRICK, [[STAIR[0], STAIR[1], 0, 10.1], [SHOP[0], SHOP[1], 0, 12.9]], 0.9));
  for (const [a, b] of [[X0, STAIR[0]], [STAIR[1], SHOP[0]], [SHOP[1], X1]] as const) {
    parts.stone.push(...footing(shop, [a, b, 1.5], -0.4, 0.1, 0x958b7b));
  }
  const runs = [[SHOP[0], ENTRY.x0, 3], [ENTRY.x1, SHOP[1], 3]] as const;
  for (const [a, b, panes] of runs) {
    parts.matte.push(strip(a, b, 0.3, SILL - 0.16, -0.9, -0.12, NAVY), strip(a, b, SILL - 0.16, SILL, -0.9, 0.12, shade(NAVY, 1.2)), strip(a, b, BAR, BAR + 0.3, -0.9, -0.1, NAVY));
    parts.stone.push(strip(a, b, 0, 0.3, -0.9, -0.05, 0x6b675f));
    if (!low) {
      const wide = (b - a) / panes;
      parts.matte.push(...spread(a, b, panes).slice(0, -1).map((x) => solid(x + 0.4, x + wide - 0.4, 0.6, SILL - 0.42, -0.12, -0.04, shade(NAVY, 1.18))));
    }
    steelSash(shop, { hole: [a, b, SILL, BAR], z: GLASS, columns: panes, rows: 1, color: NAVY });
    // 稜鏡玻璃的氣窗：一小格一小格，把天光折進店裡。
    steelSash(shop, { hole: [a, b, BAR + 0.3, HEAD], z: GLASS, columns: low ? panes : panes * 5, rows: low ? 1 : 3, color: shade(NAVY, 1.25) });
  }
  // 店門：兩側的斜玻璃、地上的磁磚。
  const { x0, x1, back } = ENTRY;
  const [d0, d1] = [x0 + 1.5, x1 - 1.5];
  for (const [[ax, az], [bx, bz]] of [[[x0, GLASS], [d0, back]], [[d1, back], [x1, GLASS]]] as const) {
    const at = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);
    const pane = (y0: number, y1: number): Vector3[] => [at(ax, y0, az), at(bx, y0, bz), at(bx, y1, bz), at(ax, y1, az)];
    parts.matte.push(polygons([pane(0, SILL), pane(BAR, BAR + 0.3)], NAVY));
    parts.glass.push(polygons([pane(SILL, BAR), pane(BAR + 0.3, HEAD)], 0xffffff));
  }
  // 轉角的柱子比窗台凸出來，把兩邊窗下牆與窗台的端面收掉。
  parts.matte.push(...[x0, x1].map((x) => solid(x - 0.16, x + 0.16, 0, HEAD, -0.9, 0.14, NAVY)), ...[d0, d1].map((x) => solid(x - 0.12, x + 0.12, 0, HEAD, back - 0.12, back + 0.12, NAVY)), strip(d0, d1, 7.3, 7.6, back - 0.1, back + 0.1, NAVY));
  timberDoor(parts, d0 + 0.12, d1 - 0.12, 7.3, back, RED, d1 - 0.6, detail);
  steelSash(shop, { hole: [d0, d1, 7.6, HEAD], z: back, columns: 2, rows: 1, color: NAVY });
  const recess: Spot[] = [[d0, back], [x0, 0], [x1, 0], [d1, back]];
  parts.stone.push(plate(recess, 0.04, 0xcbc2ac, 'up'));
  parts.matte.push(plate(recess, HEAD, 0xd8cfb8, 'down'));
  // 門楣：招牌板、線腳。
  parts.matte.push(solid(SHOP[0], SHOP[1], HEAD, 12.9, -0.9, 0.12, NAVY), solid(-102.6, -69, 10.5, 12.5, 0.12, 0.18, shade(NAVY, 0.84)));
  parts.trim.push(
    molding([[SHOP[0] + 0.2, -0.3], [SHOP[0] + 0.2, 0], [SHOP[1] - 0.2, 0], [SHOP[1] - 0.2, -0.3]], [[0.12, 12.75], [0.28, 12.8], [0.28, 13.1], [0.6, 13.3], [0.62, 13.55], [0, 13.7]], shade(NAVY, 1.15)),
    ...[10.5, 12.42].map((y) => solid(-102.6, -69, y, y + 0.08, 0.18, 0.22, 0xc9a24e)),
  );
  parts.letters.push(lettering(signText('parking_garage', 'THE LEFT SOCK'), { x: -85.8, y: 10.74, z: 0.19, height: 1.5, depth: 0.14, color: 0xd9c79c, tracking: 0.24 }, detail));
  // 上樓的門。
  parts.trim.push(reveals([STAIR[0], STAIR[1], 0, 10.1], -0.9, 0.9, NAVY));
  parts.trim.push(...[STAIR[0], STAIR[1] - 0.3].map((x) => post(x, x + 0.3, 0, 7.2, -1.9, -1.7, NAVY)));
  timberDoor(parts, STAIR[0] + 0.3, STAIR[1] - 0.3, 7.2, -1.8, NAVY, STAIR[1] - 0.8, detail);
  steelSash(shop, { hole: [STAIR[0], STAIR[1], 7.2, 10.1], z: -1.8, columns: 2, rows: 1, color: NAVY });
  addressPlate(parts, 208, (STAIR[0] + STAIR[1]) / 2, 8.4, -1.74);
  parts.stone.push(solid(STAIR[0] - 0.5, STAIR[1] + 0.5, 10.1, 10.9, -0.3, 0.1, STONE));
  darkRooms(shop, [STAIR[0] - 0.3, STAIR[1] + 0.3, 0, 15], -7, 1.7);
}

/** 二樓：二、三、二一組的窗，拱是淺色與紅色的磚一塊一塊輪流；磚牛腿、中間高起來的女兒牆。 */
function upstairs(shop: Shop): void {
  const { parts, low, options: { detail } } = shop;
  const [sill, spring, rise, half] = [16, 21, 0.62, 1.5];
  const xs = [-107.75, -103.55, -93.2, -89, -84.8, -74.45, -70.25];
  const holes = xs.map((x): Opening => [x - half, x + half, sill, spring]);
  parts.brick.push(facade(shop, [X0, X1, 13.4, 23.4], BRICK, holes, 0.55));
  for (const [index, [a, b, y0, y1]] of holes.entries()) {
    sashWindow(shop, { x0: a, x1: b, y0, y1, frame: CREAM, deep: inset(shop, 0.5), blind: [0.4, 0.4, 0, 0.62, 0.2, 0.3, 0.1][index] ?? 0, open: index === 2 ? 1.2 : 0, ...(index > 4 ? { curtain: 0xb9756a } : {}) });
    parts.brick.push(archFill([a, b], y1, rise, 0.03, shade(BRICK, 0.9), low ? 4 : 8));
    parts.stone.push(ring(shop, [a, b], [y1, y1 + rise], 0.56, 0.09, [BUFF, 0xa85f43], [11, 7]));
  }
  // 每一組窗共用一條窗台。
  for (const [a, b] of [[-109.7, -101.6], [-95.2, -82.8], [-76.4, -68.3]] as const) {
    parts.stone.push(solid(a, b, sill - 0.4, sill, -0.5, 0.22, STONE));
    parts.stains.push(streaks(detail)((a + b) / 2, b - a - 0.4, sill - 0.42, 6, 1.7, 0, Math.round(a * 13)));
  }
  darkRooms(shop, [X0 + 0.4, X1 - 0.4, 15.5, 22.4], -2.2);
  const color = shade(BRICK, 1.05);
  const [m0, m1] = [-96, -82];
  parts.brick.push(
    corbels(spread(X0 + 0.8, X1 - 0.8, low ? 9 : 26), [22.9, 23.5], 0, 0.28, low ? 1.6 : 0.7, color),
    solid(X0, X1, 23.4, 23.8, -0.6, 0.3, color),
    solid(X0, X1, 23.8, 24.4, -0.6, 0.06, BRICK),
    solid(m0, m1, 24.4, TOP - 0.35, -0.6, 0.06, BRICK),
  );
  parts.stone.push(solid(X0, m0, 24.4, 24.75, -0.7, 0.16, STONE), solid(m1, X1, 24.4, 24.75, -0.7, 0.16, STONE), solid(m0 - 0.2, m1 + 0.2, TOP - 0.35, TOP, -0.7, 0.18, STONE));
  // 年份的石頭：不放在 stone，那種材質自己會畫接縫，會切過數字。
  parts.matte.push(solid(-91.2, -86.8, 24.2, 25.42, 0, 0.14, 0xcabd9f), panel(-91, -87, 24.32, 25.3, 0.16, 0xb9ab8c));
  parts.letters.push(flatNumber(1908, -89, 24.81, 0.2, 0.68, 0x2c261f));
}

/** 櫥窗與店內：兩條曬衣繩掛滿一隻一隻的左襪，後牆一格一格捲起來的襪子。 */
export function sockRoom({ parts, low, options: { detail } }: Shop): void {
  const [x0, x1, back, front, ceiling] = [SHOP[0] - 0.2, SHOP[1] + 0.2, -15, GLASS - 0.3, 10.4];
  const { x0: e0, x1: e1, back: entry } = ENTRY;
  const [wood, wallColor] = [0xa67c4e, 0xd9cdb0];
  const knits = [[RED, CREAM, 0x2f4d6b], [0x4d7a5e, 0xe0b04a, CREAM], [CREAM, 0x5a7ea0, RED], [0xd98a3c, 0x7a3e58, CREAM], [0x3a4c6b, 0xc9d2cf, 0xe0b04a], [0x8b5a86, 0xe9c9b0, 0x3a4c6b], [0x9fb77c, 0x3f5f4a, 0xd98a3c]] as const;
  const patches = low ? FAR_SOCK : sock(5);
  const hang = (x: number, top: number, z: number, size: number, index: number): BufferGeometry[] => {
    const colors = knits[index % knits.length] ?? knits[0];
    return [
      plain(polygons(patches.map(([, outline], layer) => outline.map(([u, v]) => new Vector3(x + (u - 0.18) * size, top + (v - 1) * size, z + (low ? 0.02 * layer : 0)))), patches.map((patch) => paint(patch, colors)))),
      ...(low ? [] : [face(x - 0.03, x + 0.03, top - 0.1, top + 0.14, z + 0.02, wood)]),
    ];
  };
  const line = (a: number, b: number, y: number, z: number, count: number, size: number, seed: number): BufferGeometry[] => {
    const sag = (t: number): number => y - 0.5 * Math.sin(Math.PI * t);
    const spots = spread(0, 1, low ? 2 : 8);
    return [
      plain(polygons(spots.slice(0, -1).map((t, index) => {
        const next = spots[index + 1] ?? t;
        return [new Vector3(a + (b - a) * t, sag(t), z - 0.01), new Vector3(a + (b - a) * next, sag(next), z - 0.01), new Vector3(a + (b - a) * next, sag(next) + 0.05, z - 0.01), new Vector3(a + (b - a) * t, sag(t) + 0.05, z - 0.01)];
      }), 0x5a5044)),
      ...spread(0.06, 0.94, count - 1).flatMap((t, index) => hang(a + (b - a) * t, sag(t) + 0.02, z, size, index * 3 + seed)),
    ];
  };
  const [columns, rows] = low ? [11, 3] : [26, 6];
  const [r0, r1] = [x0 + 1, x1 - 1];
  const solids = [
    ...[[[x0, back], [x0, entry], [x1, entry], [x1, back]], [[x0, entry], [x0, front], [e0, front], [e0 + 1.5, entry]], [[e1 - 1.5, entry], [e1, front], [x1, front], [x1, entry]]].flatMap((plan) => floorAndCeiling(plan as unknown as readonly Spot[], ceiling, 0x8c6a48, 0x9a917d)),
    face(x0, x1, 0, ceiling, back, wallColor),
    sidePanel('right', x0, [0, ceiling], [back, front], 0x5f7f8c),
    sidePanel('left', x1, [0, ceiling], [back, front], 0x5f7f8c),
    // 後牆：木格子裡一捲一捲的襪子。
    face(r0, r1, 1.9, 8.6, back + 0.04, shade(wood, 0.62)),
    ...spread(r0, r1, columns).slice(0, -1).flatMap((x, column) => spread(2, 8.5, rows).slice(0, -1).map((y, row) => {
      const [wide, tall] = [(r1 - r0) / columns, 6.5 / rows];
      const colors = knits[(column * 5 + row * 3) % knits.length] ?? knits[0];
      return face(x + 0.1, x + wide - 0.1, y + 0.05, y + tall * 0.74, back + 0.08, colors[(column + row) % 3] ?? CREAM);
    })),
    // 中間的桌子、籃子、櫃檯與人。
    ...[-98.4, -76.4].flatMap((x, table) => [
      item(x - 2.4, x + 2.4, 2.4, 2.6, -9.6, -7, wood),
      ...(low ? [] : [-2.1, 1.9].map((dx) => item(x + dx, x + dx + 0.2, 0, 2.4, -9.2, -7.2, shade(wood, 0.7)))),
      ...(low ? [] : [-1.6, 0, 1.6]).map((dx, index) => round(0.7, 0.55, 0.6, x + dx, 2.6, -8.3, (knits[index + table * 3] ?? knits[0])[0], 9)),
    ]),
    item(-91, -83.4, 0, 3.3, -13.6, -12, 0x5f7f8c),
    item(-91.2, -83.2, 3.3, 3.44, -13.7, -11.9, wood),
    ...customer(-86.6, -14.2, { coat: 0xd0a03e, hair: 0x7a4a2c }, 'low'),
    ...customer(-79.8, -6.6, { coat: 0x5b6d4c, away: true, hair: 0x3a2a1e }, 'low'),
    // 櫥窗台與兩條繩子；台上是摺好疊起來的襪子。
    item(x0, e0, 0, SILL, -3.4, front, wood),
    item(e1, x1, 0, SILL, -3.4, front, wood),
    ...line(SHOP[0] + 0.5, e0 - 0.4, 7.5, -1.6, low ? 5 : 9, 1.75, 0),
    ...line(e1 + 0.4, SHOP[1] - 0.5, 7.4, -1.6, low ? 5 : 9, 1.75, 4),
    ...(low ? [] : [...line(SHOP[0] + 1.4, e0 - 1.2, 5.2, -2.4, 7, 1.35, 2), ...line(e1 + 1.2, SHOP[1] - 1.4, 5.2, -2.4, 7, 1.35, 5)]),
    ...(low ? [] : [-101.6, -98.6, -93.4, -80, -75.4, -71]).flatMap((x, stack) =>
      spread(SILL, SILL + 0.72, 3).slice(0, -1).map((y, layer) => {
        const knit = knits[(stack * 2 + layer) % knits.length] ?? knits[0];
        return item(x - 0.55, x + 0.55 - 0.05 * layer, y, y + 0.22, -2, -1.2, knit[layer % 3] ?? CREAM);
      }),
    ),
  ];
  const lamps = pendants((low ? [-96, -76] : [-99, -92, -80, -73]).map((x) => [x, 8, -7.6] as const), 0.8, ceiling, NAVY, [2.6, 2, 1.2], detail);
  parts.inside.push(...lightRoom([...solids, ...lamps.solid], [1.42, 1.22, 0.92], back), ...lamps.lights);
}

export function leftSock(shop: Shop): void {
  const { parts } = shop;
  shopFront(shop);
  upstairs(shop);
  bladeSign(shop);
  spout(shop, X0 + 0.7, 0, 22.8, 0x5d6563);
  roof(shop, parts.brick, { sides: ['back', 'left', 'right'], x0: X0, x1: X1, back: -DEPTH, front: 0, base: 0, top: 24.6, deck: 22.4, color: 0x9d6b52, tone: 0xa8a294, cap: { height: 0.2, out: 0, color: 0xa99c82 }, units: [[-98, -26, 7]], vents: [[-78, -20, 0.5], [-104, -38, 0.45]] });
}
