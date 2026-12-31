// 5-3 昭和商店街北側：「喫茶 ゆうあかり」。奶油色的灰泥、貼到窗台的焦茶色面磚；拱窗是彩色的鉛條玻璃，後面亮著檯燈；
// 木門上一個圓窗，旁邊的玻璃櫃擺著蠟做的餐點。單位是英尺；x 是關卡的 x，牆面在 z = 0，y = 0 是柏油。
import { Vector3 } from 'three';
import type { LightPanel } from '../render/lightBake';
import { timber } from './backyardHouses';
import { dim } from './cinemaKit';
import { chunk } from './diningRoomKit';
import { shrub } from './foliage';
import { glowing, type Rgb } from './interiorKit';
import { flat } from './japanSigns';
import { clothAwning } from './mainSouthKit';
import { archHead, cutout, oval } from './nightNorthKit';
import { emptyRoom, furnish, quad, sheet, spread, wallLantern, type Room } from './nightSouthKit';
import { bar, block, only, polygons, shade } from './partShapes';
import { houseBlock, timberShell, type TimberHouse } from './showaHouseKit';
import { bladeSign, lathe, mortar, planks, powerOf, signBoard, type ShowaHouse, type ShowaShop } from './showaKit';
import { board, priceTag, tallSign } from './showaSignKit';
import { panel, type Opening } from './storefrontKit';
import { pipe } from './tubes';

const [X0, X1] = [-69.4, -46.4] as const;
const FRAME = 0x47291a;
const WALL = 0xc4b48f;
const HOUSE: TimberHouse = {
  x: [X0, X1], depth: 32, eave: 19, tone: 0x565c61, clad: 'mortar', color: WALL, from: 8.9, frame: FRAME,
  windows: [
    { hole: [-66.6, -60.4, 13.4, 17.2], life: 'curtain', leaves: 2, rows: 2, bright: 0.95 },
    { hole: [-55.6, -49.2, 13.4, 17.2], life: 'curtain', leaves: 2, rows: 2, bright: 0.75 },
  ],
};
/** 拱窗、門、樣品櫃；拱從 SPRING 開始彎。 */
const ARCH: Opening = [-67.6, -61.7, 2.8, 7.7];
const DOOR: Opening = [-60.3, -56.9, 0.14, 7.7];
const CASE: Opening = [-55.4, -47.9, 2.8, 7.4];
const SPRING = 6.3;

const SIGN = board({
  text: 'ゆうあかり', ground: '#3a2418', ink: '#ffcf7a', font: 'mincho', wide: 0.46, from: 0.36, small: [['喫茶', 0.08, 0.17], ['珈琲・軽食', 0.84, 0.13]],
  line: '#b98a4a', seed: 81,
});
const BLADE = tallSign('珈琲', '#6e2a20', '#ffe3a8', 82, '#e0b060');
const STAINED: readonly Rgb[] = [[1.05, 0.56, 0.14], [0.95, 0.72, 0.4], [0.2, 0.42, 0.16], [0.7, 0.1, 0.05], [0.98, 0.64, 0.24], [0.13, 0.26, 0.42]];

/** 鉛條玻璃：一格一格的彩色玻璃，有的從對角切成兩色；靠近後面那盞檯燈的比較亮。超出拱的地方由灰泥蓋住。 */
function leaded({ parts, low, options }: ShowaShop, [x0, x1, y0, y1]: Opening, z: number, [columns, rows]: readonly [number, number]): void {
  const [xs, ys] = [spread(x0, x1, low ? Math.ceil(columns / 2) : columns), spread(y0, y1, low ? Math.ceil(rows / 2) : rows)];
  const lamp = [x0 + (x1 - x0) * 0.42, y0 + (y1 - y0) * 0.4] as const;
  parts.metal.push(panel(x0, x1, y0, y1, z - 0.02, 0x1d1916));
  for (const [row, high] of ys.slice(1).entries()) {
    for (const [column, right] of xs.slice(1).entries()) {
      const [left, foot] = [(xs[column] ?? x0) + 0.03, (ys[row] ?? y0) + 0.03];
      const far = Math.hypot((left + right) / 2 - lamp[0], (foot + high) / 2 - lamp[1]);
      const power = (options.lampsLit ? 1.15 : 0.4) / (1 + (far * far) / 9);
      const tone = (step: number): Rgb => dim(STAINED[(column * 3 + row * 5 + step) % STAINED.length] ?? [1, 0.6, 0.2], power);
      const [a, b, c, d] = quad(left, right - 0.03, foot, high - 0.03, z) as [Vector3, Vector3, Vector3, Vector3];
      if ((column + row) % 3 === 0) {
        parts.inside.push(glowing(polygons([[a, b, c]], 0), tone(0)), glowing(polygons([[a, c, d]], 0), tone(1)));
      } else {
        parts.inside.push(glowing(polygons([[a, b, c, d]], 0), tone(column % 2 === 0 ? 1 : 4)));
      }
    }
  }
}

/** 樣品櫃裡蠟做的餐點：鬆餅、哈密瓜蘇打、咖哩飯、咖啡、布丁、茄汁麵；一樣一張小卡。 */
function samples(shop: ShowaShop, room: Room): void {
  const { solid, low } = room;
  const [x0, x1] = [CASE[0] + 0.12, CASE[1] - 0.12];
  solid.push(sheet(x0, x1, CASE[2], 5.15, -1.7, 0xb59a6a, 4, 1), ...[2.9, 4.05].map((y) => chunk(x0, x1, y - 0.08, y, -1.7, -0.4, 0xe2d8bc)));
  const plate = (x: number, y: number, radius: number): void => {
    solid.push(lathe(low, [[radius * 0.5, 0], [radius, 0.07], [radius * 0.98, 0.09], [0.02, 0.05]], x, y, -0.95, 0xeae4d4, 14));
  };
  const at = (index: number): number => x0 + 0.72 + index * 1.2;
  for (const [index, y] of low ? [] : ([[0, 2.9], [2, 2.9], [5, 2.9], [1, 4.05], [4, 4.05]] as const)) {
    plate(at(index), y, 0.46);
  }
  // 鬆餅與奶油、咖哩飯、茄汁麵。
  solid.push(
    lathe(low, [[0.36, 0.06], [0.38, 0.12], [0.36, 0.18], [0.37, 0.24], [0.36, 0.33], [0.02, 0.34]], at(0), 2.9, -0.95, 0xb9793a, 14),
    chunk(at(0) - 0.07, at(0) + 0.07, 3.24, 3.32, -1, -0.88, 0xf0dc8a),
  );
  solid.push(
    lathe(low, [[0.36, 0.07], [0.22, 0.26], [0.02, 0.32]], at(2) - 0.08, 2.9, -0.98, 0xefe9da, 14),
    lathe(low, [[0.24, 0.07], [0.16, 0.18], [0.02, 0.2]], at(2) + 0.2, 2.9, -0.86, 0x8a5424, 14),
  );
  solid.push(lathe(low, [[0.38, 0.07], [0.3, 0.24], [0.02, 0.34]], at(5), 2.9, -0.95, 0xc9572a, 14));
  // 布丁與三角吐司。
  solid.push(
    lathe(low, [[0.26, 0.07], [0.19, 0.38], [0.02, 0.39]], at(1), 4.05, -0.95, 0xe2b85a, 14),
    lathe(low, [[0.19, 0.38], [0.2, 0.36], [0.02, 0.4]], at(1), 4.06, -0.95, 0x6b3a1a, 14),
  );
  solid.push(...[-0.2, 0.1].map((dx) => chunk(at(4) + dx, at(4) + dx + 0.24, 4.13, 4.42, -1.05, -0.8, 0xe9dcb8)));
  // 高杯：綠的蘇打、冰淇淋、櫻桃；咖啡杯。
  for (const [index, y, color] of [[1, 2.9, 0x3f9a5a], [4, 2.9, 0xc4462e], [3, 4.05, 0x3f9a5a]] as const) {
    const x = at(index);
    solid.push(
      lathe(low, [[0.19, 0], [0.05, 0.06], [0.05, 0.16], [0.15, 0.24], [0.2, 0.72]], x, y, -0.95, color, 10),
      lathe(low, [[0.19, 0.72], [0.17, 0.86], [0.02, 0.95]], x, y, -0.95, 0xf3ead2, 10),
      lathe(low, [[0.05, 0.92], [0.06, 0.97], [0.01, 1.02]], x, y, -0.9, 0xb3261c, 6),
    );
  }
  for (const [index, y] of [[3, 2.9], [0, 4.05], [5, 4.05]] as const) {
    solid.push(
      lathe(low, [[0.28, 0], [0.3, 0.04], [0.12, 0.05]], at(index), y, -0.95, 0xe6dfce, 14),
      lathe(low, [[0.11, 0.05], [0.19, 0.28], [0.17, 0.28], [0.01, 0.25]], at(index), y, -0.95, index === 3 ? 0xe6dfce : 0xb9d0cc, 14),
    );
  }
  for (const [index, y, name, price] of [[0, 2.9, 'ホットケーキ', '150円'], [2, 2.9, 'カレーライス', '180円'], [1, 4.05, 'プリン', '100円'], [3, 4.05, 'ソーダ水', '80円']] as const) {
    const size = [0.72, 0.36] as const;
    shop.faces.push({ size, shape: flat(size, [at(index) + 0.02, y + 0.2, -0.5], 180, -12), paint: priceTag(name, price), glow: 0.8, px: 84 });
  }
}

function groundFloor(shop: ShowaShop): void {
  const { parts, faces, low, rng, options } = shop;
  mortar(shop, [X0, X1, 2.5, 8.9], 0, WALL, [ARCH, [DOOR[0], DOOR[1], 2.5, DOOR[3]], CASE], 0.42);
  for (const [x0, x1, , crown] of [ARCH, DOOR]) {
    // 段數是單數：雙數的話拱頂那一片會縮成一條線，法線是零。
    parts.stucco.push(archHead(x0, x1, SPRING, crown, 0, 0.42, WALL, low ? 5 : 13));
  }
  // 面磚：一塊一塊橫著錯縫貼到窗台。
  const [tall, wide] = low ? [0.62, 2.2] : [0.208, 0.745];
  const [faces_, colors]: [Vector3[][], number[]] = [[], []];
  for (let row = 0; row < Math.floor(2.5 / tall); row += 1) {
    for (let x = X0 - (row % 2 === 0 ? 0 : wide / 2); x < X1; x += wide) {
      const [left, right] = [Math.max(X0, x), Math.min(X1, x + wide - 0.02)];
      if (right - left > 0.05 && (right < DOOR[0] || left > DOOR[1])) {
        faces_.push(quad(left, right, row * tall + 0.01, (row + 1) * tall - 0.01, 0.03));
        colors.push(shade(0x744330, 0.72 + 0.5 * rng()));
      }
    }
  }
  parts.enamel.push(polygons(faces_, colors));
  parts.stone.push(panel(X0, DOOR[0], 0, 2.5, 0.01, 0x6f665a), panel(DOOR[1], X1, 0, 2.5, 0.01, 0x6f665a));
  for (const [x0, x1, sill] of [ARCH, CASE]) {
    parts.stone.push(only(block(x0 - 0.2, x1 + 0.2, sill - 0.24, sill, -0.42, 0.05, 0x9a8f7c), 'front', 'up', 'down', 'left', 'right'));
  }
  // 拱窗：木框，彩色玻璃。
  leaded(shop, ARCH, -0.3, [8, 7]);
  parts.wood.push(
    ...[ARCH[0], (ARCH[0] + ARCH[1]) / 2 - 0.09, ARCH[1] - 0.18].map((x) => timber([x, x + 0.18], [ARCH[2], ARCH[3]], [-0.3, -0.14], FRAME, rng, 'front', 'left', 'right')),
    timber([ARCH[0], ARCH[1]], [ARCH[2], ARCH[2] + 0.2], [-0.3, -0.13], FRAME, rng, 'front', 'up'),
    timber([ARCH[0], ARCH[1]], [SPRING - 0.09, SPRING + 0.09], [-0.3, -0.15], FRAME, rng, 'front', 'up', 'down'),
  );
  parts.glass.push(panel(ARCH[0], ARCH[1], ARCH[2], ARCH[3], -0.24, 0xffffff));
  // 樣品櫃：下半是陳列、上半接著彩色玻璃。
  leaded(shop, [CASE[0], CASE[1], 5.35, CASE[3]], -0.3, [10, 3]);
  parts.wood.push(
    ...[CASE[0], CASE[1] - 0.16].map((x) => timber([x, x + 0.16], [CASE[2], CASE[3]], [-0.36, -0.1], FRAME, rng, 'front', 'left', 'right')),
    ...[CASE[2], 5.15, CASE[3] - 0.16].map((y) => timber([CASE[0], CASE[1]], [y, y + 0.18], [-0.36, -0.1], FRAME, rng, 'front', 'up', 'down')),
  );
  parts.glass.push(panel(CASE[0], CASE[1], CASE[2], CASE[3], -0.2, 0xffffff));
  const room = emptyRoom(options, 4061);
  samples(shop, room);
  furnish(parts, room, [-53.6, -49.8].map((x) => ({ at: [x, 5, -0.7], light: [1.15, 0.84, 0.48], reach: 2.2 })));

  // 門：厚木板、黃銅的把手與圓窗。
  const [d0, d1, foot, crown] = DOOR;
  const cuts = spread(d0 + 0.16, d1 - 0.16, low ? 2 : 6);
  const [px, py] = [(d0 + d1) / 2, 5.35];
  parts.wood.push(
    planks(cuts.slice(1).map((right, index) => quad(cuts[index] ?? d0, right - 0.02, foot, crown, -0.32)), 0x6a3a22, Math.PI / 2, rng),
    ...[d0, d1 - 0.16].map((x) => timber([x, x + 0.16], [foot, crown], [-0.42, -0.2], FRAME, rng, 'front', 'left', 'right')),
    timber([d0, d1], [foot, foot + 0.7], [-0.32, -0.27], FRAME, rng, 'front', 'up'),
  );
  parts.metal.push(
    cutout(oval(px, py, 0.82, 0.82, 0, 345, low ? 8 : 23), -0.29, 0x9a7434),
    pipe([[d1 - 0.5, 3.1, -0.3], [d1 - 0.5, 3.15, -0.12], [d1 - 0.5, 4.2, -0.12], [d1 - 0.5, 4.25, -0.3]], 0.05, 0xb08a42, low ? 4 : 7, 'open'),
  );
  parts.inside.push(
    glowing(cutout(oval(px, py, 0.68, 0.68, 0, 345, low ? 8 : 23), -0.27, 0), dim([1.05, 0.6, 0.2], powerOf(shop))),
    glowing(cutout(oval(px, py - 0.16, 0.3, 0.3, 0, 324, low ? 6 : 9), -0.262, 0), dim([1.5, 0.98, 0.45], powerOf(shop))),
  );
  parts.metal.push(...[
    [px - 0.03, px + 0.03, py - 0.68, py + 0.68], [px - 0.68, px + 0.68, py - 0.03, py + 0.03],
  ].map(([a = 0, b = 0, c = 0, d = 0]) => panel(a, b, c, d, -0.25, 0x8a6a34)));
  parts.stone.push(only(block(d0, d1, 0, foot, -0.7, 0, 0x8f897c), 'front', 'up'));
  const open = [1.1, 0.42] as const;
  faces.push({ size: open, shape: flat(open, [px, 4, -0.25]), paint: board({ text: '営業中', ground: '#efe4c8', ink: '#6e2a20', wide: 0.76, seed: 83 }), px: 84 });
  for (const x of [-61, -56.2]) {
    wallLantern(parts, x, 6.62, 0.02, options);
  }
}

/** 樓上窗外的花箱。 */
function flowerBoxes({ parts, low, rng }: ShowaShop): void {
  for (const { hole: [x0, x1, y0] } of HOUSE.windows) {
    parts.wood.push(timber([x0 + 0.2, x1 - 0.2], [y0 - 0.75, y0 - 0.12], [0.1, 0.95], 0x6a4630, rng, 'front', 'left', 'right', 'down'));
    parts.metal.push(...(low ? [] : [x0 + 1, x1 - 1]).map((x) => only(bar([x, y0 - 0.95, 0.02], [x, y0 - 0.75, 0.9], 0.09, 0x2c2723), 'left', 'right', 'up', 'down')));
    for (const [index, x] of (low ? [(x0 + x1) / 2] : spread(x0 + 0.9, x1 - 0.9, 3)).entries()) {
      parts.leaves.push(shrub(low ? 1.5 : 0.78, x, y0 - 0.1, 0.55, index % 2 === 0 ? 0xb8422f : 0x557a3a, 'low', 900 + index + Math.round(x0)));
    }
  }
}

function build(shop: ShowaShop): void {
  const { parts, options } = shop;
  groundFloor(shop);
  clothAwning(
    parts,
    { x0: X0 + 0.7, x1: X1 - 0.5, wall: [9.85, 0.06], edge: [7.95, 2.7], valance: 0.5, stripe: 1.1, colors: [0x6e3a28, 0xd3c4a0], scalloped: true },
    options.detail,
  );
  for (const x of [X0 + 0.9, X1 - 0.7]) {
    parts.metal.push(bar([x, 7.6, 0.02], [x, 7.82, 2.6], 0.08, 0x3a332d));
  }
  signBoard(shop, [X0 + 1.7, X1 - 0.5, 10.25, 12.5], 0.44, SIGN, 0x5a3a20, { glow: 1.1, px: 56 });
  bladeSign(shop, X0 + 0.85, [11.2, 17], [0.55, 2.85], BLADE, 0x4a2a1e, { glow: 1.15, px: 44 });
  timberShell(shop, HOUSE);
  flowerBoxes(shop);
}

const WARM = 0xffb466;
export const CAFE: ShowaHouse = {
  build,
  blocks: [houseBlock(HOUSE)],
  solids: [houseBlock(HOUSE)],
  lights: [
    { at: [-64.6, 5.1, 0.4], facing: 180, size: [5.4, 4.4], color: WARM, strength: 0.75 },
    { at: [-51.6, 4.6, 0.4], facing: 180, size: [7, 3.8], color: WARM, strength: 0.85 },
    ...[-61, -56.2].map((x): LightPanel => ({ at: [x, 7, 0.75], facing: 'all', size: [0.5, 0.8], color: 0xffc07a, strength: 0.3 })),
    { at: [-57.1, 11.4, 0.85], facing: 180, size: [19, 2], color: 0xffc070, strength: 0.55 },
    ...[90, 270].map((facing): LightPanel => ({ at: [X0 + (facing === 90 ? 1.35 : 0.35), 14.1, 1.7], facing, size: [2.2, 5.4], color: 0xff9a62, strength: 0.28 })),
    { at: [-63.5, 15.3, 0.7], facing: 180, size: [6, 3.6], color: 0xffb468, strength: 0.4 },
  ],
};
