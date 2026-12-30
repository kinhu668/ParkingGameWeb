// 賣店：綠色直板條外牆的木屋，山牆朝南、掛著大招牌；前面一條門廊，窗裡是種子架與收銀台。單位是英尺。
// 自己的座標：正面在 z = 0（世界的 −85），x 從中線量起。
import { Vector3, type BufferGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createRng, type Rng } from '../core/rng';
import type { VehicleDetail } from '../render/quality';
import { EAST, WEST } from './alleyKit';
import { grain, timber } from './backyardHouses';
import { face, glowing, GROCERY, item, lightRoom, PEGBOARD, roomShell, stocked } from './interiorKit';
import { CREAM, FERN_GREEN, GALVANISED, placed, shadeOf, type Look, type NurseryParts } from './nurseryKit';
import { bedding, FLOWERS, GREENS, hangingBasket, potRow } from './nurseryPlants';
import { bar, block, only, polygons, prism, rod, shade, type Point } from './partShapes';
import { lettering } from './signLetters';
import { disc, downspout, electricalBox, glassDoor, glazing, gooseneck, hoseBib, louver, tube, wall, type Opening } from './storefrontKit';
import { pipe } from './tubes';

export type ShopWords = Readonly<Record<'name' | 'nursery' | 'seeds' | 'till', string>>;

const [HALF, DEEP, EAVE, RIDGE] = [16, 44, 14, 25];
const [GREEN, TRIM, ROOF, CEDAR] = [0x3f5a48, 0xcfc8b6, 0x6f7a78, 0x7a5a40];
const PORCH_Y = 0.16;
/** 正面的開口：種子窗、大門、收銀窗。 */
const SEED_WINDOW: Opening = [-13, -5, 2.5, 8];
const DOORS: Opening = [-3, 3, PORCH_Y, 7.8];
const TILL_WINDOW: Opening = [6, 14, 3.2, 8];

const gableTop = (x: number): number => EAVE + (RIDGE - EAVE) * (1 - Math.abs(x) / HALF);

/** 壓條：每一條從下緣到 top(x)，碰到開口就斷開。 */
function battens(parts: NurseryParts, [x0, x1]: readonly [number, number], y0: number, top: (x: number) => number, openings: readonly Opening[], { detail, rng }: Look): void {
  const low = detail === 'low';
  const count = Math.round((x1 - x0) / (low ? 2.7 : 1.34));
  for (let index = 0; index <= count; index += 1) {
    const x = x0 + (index / count) * (x1 - x0);
    let from = y0;
    const pieces: [number, number][] = [];
    for (const [, , bottom, head] of openings.filter(([a, b]) => x > a - 0.5 && x < b + 0.5).sort((a, b) => a[2] - b[2])) {
      pieces.push([from, bottom - 0.4]);
      from = head + 0.4;
    }
    pieces.push([from, top(x) - 0.1]);
    for (const [a, b] of pieces) {
      if (b - a > 0.3) {
        parts.wood.push(timber([x - 0.1, x + 0.1], [a, b], [0, 0.07], GREEN, rng, 'front', ...(low ? [] : (['left', 'right'] as const))));
      }
    }
  }
}

/** 開口四周的框板；窗台往外凸一點。 */
function casing(parts: NurseryParts, [a, b, c, d]: Opening, sill: boolean, { rng }: Look): void {
  const board = (x0: number, x1: number, y0: number, y1: number, out: number): void => {
    parts.wood.push(timber([x0, x1], [y0, y1], [0, out], TRIM, rng, 'front', 'left', 'right', 'up', 'down'));
  };
  board(a - 0.42, a, c, d, 0.12);
  board(b, b + 0.42, c, d, 0.12);
  board(a - 0.55, b + 0.55, d, d + 0.48, 0.16);
  if (sill) {
    board(a - 0.55, b + 0.55, c - 0.22, c, 0.3);
  }
}

/** 南面：牆、山牆、窗、門、牆角的蓋板。 */
function front(parts: NurseryParts, look: Look): void {
  const { rng } = look;
  const openings = [SEED_WINDOW, DOORS, TILL_WINDOW];
  parts.wood.push(
    grain(wall([-HALF, HALF, PORCH_Y, EAVE], 0, GREEN, openings, 0.3), Math.PI / 2, rng),
    grain(polygons([[new Vector3(-HALF, EAVE, 0), new Vector3(HALF, EAVE, 0), new Vector3(0, RIDGE, 0)]], GREEN), Math.PI / 2, rng),
  );
  battens(parts, [-HALF + 0.9, HALF - 0.9], 0.9, gableTop, openings, look);
  parts.wood.push(timber([-HALF, HALF], [PORCH_Y, 0.9], [0, 0.14], TRIM, rng, 'front', 'up'));
  for (const x of [-HALF + 0.3, HALF - 0.3]) {
    parts.wood.push(timber([x - 0.32, x + 0.32], [PORCH_Y, EAVE], [0, 0.13], TRIM, rng, 'front', 'left', 'right'));
  }
  casing(parts, SEED_WINDOW, true, look);
  casing(parts, TILL_WINDOW, true, look);
  casing(parts, DOORS, false, look);
  glazing(parts, -0.2, [-13, -10.33, -7.67, -5], [2.5, 5.4, 8], TRIM, 0.18, 0.24);
  glazing(parts, -0.2, [6, 10, 14], [3.2, 8], TRIM, 0.2, 0.24);
  placed(parts, 0, [0, PORCH_Y, -0.18], (side) => {
    glassDoor(side, -2.96, -0.03, 7.5, 0, FERN_GREEN, -0.42);
    glassDoor(side, 0.03, 2.96, 7.5, 0, FERN_GREEN, 0.42);
  });
  // 收銀窗下面一塊放東西的檯板。
  parts.wood.push(timber([5.4, 14.6], [2.86, 2.98], [0.1, 1.3], CEDAR, rng));
  for (const x of [6.4, 13.6]) {
    parts.trim.push(bar([x, 2.86, 1.05], [x, 1.7, 0.1], 0.1, 0x2b2f2d));
  }
}

/** 屋裡：前面看得到的一間。窗邊的種子架、中島、收銀台、後牆的工具，天花板的吊燈。 */
function interior(parts: NurseryParts, { detail }: Look): void {
  const [back, ceiling] = [-17, 10];
  const room = [
    ...roomShell({ x0: -15.6, x1: 15.6, frontZ: -0.4, backZ: back, ceiling, floorColor: 0x7d6a54, wallColor: 0xb9ab8c, ceilingColor: 0x8f7f66 }),
    face(-15.6, 15.6, 0, 2.4, -0.42, 0x3a4a3e),
    stocked([-12.8, -1.9], [-5.2, -1.9], 1.5, 5, GROCERY, 0.21, 0.4),
    stocked([-12, -7.5], [-4.4, -7.5], 0.4, 5, GROCERY + 1, 0.63),
    stocked([4.6, -9], [13.6, -9], 0.4, 5, GROCERY, 0.37),
    stocked([-15, back + 0.3], [15, back + 0.3], 3.6, 2, PEGBOARD, 0.1),
    item(6.2, 13.8, 0, 3.3, -3.6, -2.3, 0x8a6a48),
    item(8.8, 10.1, 3.3, 4.2, -3.3, -2.6, 0x2e3130),
    item(11.4, 12.6, 3.3, 4.6, -3.2, -2.7, 0xb04a34),
    item(-2.6, 2.6, 0, 2.6, -10.6, -8, 0x7b5c3e),
    stocked([-2.6, -7.96], [2.6, -7.96], 0.3, 2, GROCERY + 3, 0.5),
    item(-1.9, 1.9, 2.6, 3.5, -10, -8.6, 0x4f7a3c),
  ];
  const lamps = (detail === 'low' ? [-9, 0, 10] : [-11.5, -6.5, -1.4, 1.4, 7.5, 12.5]).map((x) => glowing(only(block(x - 0.45, x + 0.45, 7.7, 8.1, -4.6, -3.7, 0xffffff), 'front', 'down', 'left', 'right'), [3, 2.4, 1.5]));
  parts.inside.push(...[...lightRoom(room, [1.75, 1.42, 0.98], back), ...lamps].map((piece) => piece.translate(0, PORCH_Y, 0)));
}

/** 山牆上的大招牌：刷白的木板、綠框、三盞彎頸燈。 */
function gableSign(parts: NurseryParts, { name, nursery }: ShopWords, lampsLit: boolean, { detail, rng }: Look): void {
  // 上面兩角順著屋頂的斜度切掉，整塊牌子才放得進山牆。
  const [y0, corner, y1] = [13.2, 15, 18.5];
  const halfAt = (y: number): number => 12.9 - Math.max(0, y - corner) * 1.44;
  const levels = detail === 'low' ? [y0, corner, y1] : [y0, 14.1, corner, 15.9, 16.8, 17.7, y1];
  for (const [index, a] of levels.slice(0, -1).entries()) {
    const b = levels[index + 1] ?? a;
    const [low, high] = [halfAt(a), halfAt(b)];
    const plank = polygons([[new Vector3(-low, a, 0.3), new Vector3(low, a, 0.3), new Vector3(high, b - 0.025, 0.3), new Vector3(-high, b - 0.025, 0.3)]], shadeOf(0xd3ccba, rng, 0.06));
    parts.wood.push(grain(plank, 0, rng));
  }
  parts.matte.push(polygons([[new Vector3(-12.9, y0, 0.27), new Vector3(12.9, y0, 0.27), new Vector3(12.9, corner, 0.27), new Vector3(halfAt(y1), y1, 0.27), new Vector3(-halfAt(y1), y1, 0.27), new Vector3(-12.9, corner, 0.27)]], 0x4a463c));
  const edge = [[-12.9, y0], [12.9, y0], [12.9, corner], [halfAt(y1), y1], [-halfAt(y1), y1], [-12.9, corner]] as const;
  for (const [index, [ax, ay]] of edge.entries()) {
    const [bx, by] = edge[(index + 1) % edge.length] ?? [ax, ay];
    parts.wood.push(grain(bar([ax, ay, 0.24], [bx, by, 0.24], 0.34, FERN_GREEN), index % 3 === 2 ? 0.6 : 0, rng));
  }
  parts.letters.push(
    lettering(name, { x: 0, y: 15.75, z: 0.31, height: 2.25, depth: 0.14, color: FERN_GREEN }, detail),
    lettering(nursery, { x: 0, y: 13.85, z: 0.31, height: 1.15, depth: 0.1, color: 0x8a4a2a, tracking: 0.32 }, detail),
  );
  // 副標兩旁各一枝蕨葉。
  for (const side of [-1, 1]) {
    const faces: Vector3[][] = [];
    for (let leaf = 0; leaf < 7; leaf += 1) {
      const [x, long] = [side * (4.9 + leaf * 0.55), 0.62 - 0.06 * leaf];
      for (const up of [1, -1]) {
        const tip = new Vector3(x + side * 0.42, 14.4 + up * long, 0.32);
        const [a, b] = [new Vector3(x - 0.12, 14.4, 0.32), new Vector3(x + 0.12, 14.4, 0.32)];
        faces.push(up > 0 ? [a, b, tip] : [b, a, tip]);
      }
    }
    parts.letters.push(polygons(faces, 0x5f8a45));
  }
  for (const x of detail === 'low' ? [-4, 4] : [-5.6, 0, 5.6]) {
    gooseneck(parts, x, 19.1, 0.08, lampsLit, detail);
  }
  louver(parts, 0, 20.6, 0.03, 2.6, 2, 0x5a6f60, detail);
}

/** 屋頂：直立縫的鐵皮，屋簷的底是木板；山牆的邊有封板。 */
function roof(parts: NurseryParts, { detail, rng }: Look): void {
  const low = detail === 'low';
  const [out, z0, z1] = [HALF + 1.5, -DEEP - 1.6, 2];
  const eave = EAVE - (1.5 * (RIDGE - EAVE)) / HALF;
  const lift = 0.42;
  for (const side of [-1, 1] as const) {
    const at = (x: number, y: number, z: number): Vector3 => new Vector3(side * x, y, z);
    const turned = (corners: Vector3[]): Vector3[] => (side > 0 ? corners : corners.reverse());
    const bands = low ? 1 : 6;
    for (let band = 0; band < bands; band += 1) {
      const [a, b] = [z1 + ((z0 - z1) * band) / bands, z1 + ((z0 - z1) * (band + 1)) / bands];
      parts.metal.push(polygons([turned([at(out, eave + lift, a), at(out, eave + lift, b), at(0, RIDGE + lift, b), at(0, RIDGE + lift, a)])], shadeOf(ROOF, rng, 0.05)));
    }
    parts.wood.push(
      grain(polygons([turned([at(0, RIDGE, z0), at(out, eave, z0), at(out, eave, z1), at(0, RIDGE, z1)])], 0xb5ad9a), 0, rng),
      // 簷口與山牆的封板。
      grain(polygons([turned([at(out, eave - 0.1, z1), at(out, eave - 0.1, z0), at(out, eave + lift, z0), at(out, eave + lift, z1)])], TRIM), 0, rng),
    );
    for (const [z, flip] of [[z1, false], [z0, true]] as const) {
      const corners = [at(0, RIDGE - 0.35, z), at(out, eave - 0.35, z), at(out, eave + lift, z), at(0, RIDGE + lift, z)];
      parts.wood.push(grain(polygons([flip === side > 0 ? corners.reverse() : corners], TRIM), 0.6, rng));
    }
    const ribs = low ? 8 : 22;
    for (let rib = 0; rib <= ribs; rib += 1) {
      const z = z1 - 0.05 + (rib / ribs) * (z0 - z1 + 0.1);
      parts.metal.push(rod([side * out, eave + lift + 0.06, z], [side * 0.1, RIDGE + lift + 0.06, z], 0.12, 0.12, ROOF, 3, 0.01));
    }
  }
  parts.metal.push(prism([[-0.42, z1 + 0.04], [0.42, z1 + 0.04], [0.42, z0], [-0.42, z0]], RIDGE + lift - 0.16, RIDGE + lift + 0.12, shade(ROOF, 1.05)));
  // 屋頂上的通風管與兩顆球形通風器。
  for (const [x, z, radius, high] of [[-7, -10, 0.42, 1.5], [6.4, -24, 0.2, 1.6], [-7.6, -33, 0.42, 1.5]] as const) {
    const y = gableTop(x) + lift;
    parts.metal.push(tube(radius, radius, high, x, y - 0.3, z, 0x9ba19d, low ? 6 : 10), tube(0.05, radius * 1.45, 0.35, x, y + high - 0.3, z, 0x8a908c, low ? 6 : 10));
  }
}

/** 門廊：混凝土地坪、四根柱子與斜撐、一片鐵皮屋頂。 */
function porch(parts: NurseryParts, { detail, rng }: Look): void {
  const low = detail === 'low';
  const [beamZ, high] = [4.1, 12.5];
  parts.stone.push(only(block(-HALF - 0.5, HALF + 0.5, 0, PORCH_Y, 0, 4.7, 0xa7a196), 'up', 'front', 'left', 'right'));
  const roofAt = (z: number): number => high - 0.34 * z;
  parts.wood.push(timber([-HALF - 0.4, HALF + 0.4], [9.95, 10.75], [beamZ - 0.2, beamZ + 0.2], CEDAR, rng));
  for (const x of [-15.6, -4, 4, 15.6]) {
    parts.wood.push(timber([x - 0.25, x + 0.25], [PORCH_Y, 9.95], [beamZ - 0.25, beamZ + 0.25], CEDAR, rng, 'front', 'back', 'left', 'right'));
    parts.stone.push(only(block(x - 0.42, x + 0.42, PORCH_Y, 0.6, beamZ - 0.42, beamZ + 0.42, 0x928d83), 'front', 'back', 'left', 'right', 'up'));
    for (const side of low ? [] : [-1, 1]) {
      if (Math.abs(x + side * 1.8) < HALF) {
        parts.wood.push(grain(bar([x + side * 0.2, 8.3, beamZ], [x + side * 1.75, 9.98, beamZ], 0.3, CEDAR), 0.8, rng));
      }
    }
  }
  const [a, b, z1] = [-HALF - 0.8, HALF + 0.8, 4.95];
  parts.metal.push(
    polygons([[new Vector3(a, roofAt(z1), z1), new Vector3(b, roofAt(z1), z1), new Vector3(b, high, 0), new Vector3(a, high, 0)]], ROOF),
    only(block(a, b, roofAt(z1) - 0.42, roofAt(z1) + 0.02, z1 - 0.02, z1 + 0.16, 0x59645f), 'front', 'up', 'down', 'left', 'right'),
  );
  parts.wood.push(grain(polygons([[new Vector3(a, high - 0.2, 0), new Vector3(b, high - 0.2, 0), new Vector3(b, roofAt(z1) - 0.2, z1), new Vector3(a, roofAt(z1) - 0.2, z1)]], 0xa3835e), 0, rng));
  for (let x = a + 0.4; x < b; x += low ? 5.5 : 1.55) {
    parts.metal.push(rod([x, roofAt(z1) + 0.05, z1], [x, high + 0.05, 0], 0.08, 0.08, shade(ROOF, 1.1), 3, 0.01));
  }
}

/** 門廊上的牌子：種子、收銀；一塊立在地上的黑板。 */
function porchSigns(parts: NurseryParts, { seeds, till }: ShopWords, look: Look): void {
  const { detail, rng } = look;
  for (const [text, x, wide] of [[seeds, -9, 2.5], [till, 10, 3]] as const) {
    parts.wood.push(timber([x - wide, x + wide], [8.72, 9.62], [0.1, 0.24], FERN_GREEN, rng, 'front', 'up', 'down', 'left', 'right'));
    parts.letters.push(lettering(text, { x, y: 8.92, z: 0.25, height: 0.5, depth: 0.03, color: CREAM }, detail));
  }
  placed(parts, -0.25, [5.9, PORCH_Y, 3.1], (side) => {
    const tilt = (piece: BufferGeometry): BufferGeometry => piece.rotateX(-0.2);
    side.matte.push(tilt(only(block(-0.95, 0.95, 0.35, 3.1, -0.03, 0, 0x23282a), 'front')), only(block(-0.95, 0.95, 0.35, 3.1, 0, 0.03, 0x3b2f24), 'back').rotateX(0.2).translate(0, 0, -1.35));
    for (const [a, b, c, d] of [[-1.12, -0.95, 0, 3.27], [0.95, 1.12, 0, 3.27], [-0.95, 0.95, 3.1, 3.27], [-0.95, 0.95, 0.2, 0.35]] as const) {
      side.wood.push(tilt(timber([a, b], [c, d], [-0.05, 0.05], CEDAR, rng)));
    }
    if (detail === 'high') {
      side.matte.push(tilt(chalk(rng)));
    }
  });
}

/** 門廊上賣的東西：樑下的吊盆（兩端與門的兩旁，不擋牌子）、種子窗底下兩層的木架、鐵皮澆水壺、門邊疊起來的木箱。 */
function porchGoods(parts: NurseryParts, look: Look): void {
  const { detail, rng } = look;
  const low = detail === 'low';
  for (const [x, kind] of [[-14.2, FLOWERS.petunia], [-2.9, FLOWERS.geranium], [2.9, FLOWERS.petunia], [14.2, FLOWERS.geranium]] as const) {
    hangingBasket(parts, [x, 9.9, 4.1], 1.3 + 0.3 * rng(), kind, look);
  }
  const [x0, x1] = [-13, -5.4];
  for (const [y, z0, z1, kind] of [[0.95, 1.05, 2, GREENS.succulent], [1.75, 0.2, 1.05, GREENS.basil]] as const) {
    parts.wood.push(timber([x0, x1], [y - 0.12, y], [z0, z1], 0x8d7356, rng, 'up', 'front', 'left', 'right'));
    for (const x of [x0 + 0.2, (x0 + x1) / 2, x1 - 0.2]) {
      parts.wood.push(timber([x - 0.08, x + 0.08], [PORCH_Y, y - 0.12], [z1 - 0.2, z1 - 0.06], 0x7d654b, rng, 'front', 'left', 'right'));
    }
    const count = low ? 8 : 16;
    const pots = Array.from({ length: count }, (_, index): Point => [x0 + 0.25 + (index / (count - 1)) * (x1 - x0 - 0.5), y, z1 - 0.24]);
    parts.trim.push(potRow(pots, [0.19, 0.14, 0.3], 0xa65c3c, 0, low ? 2 : 4));
    bedding(parts, [x0 + 0.05, x1 - 0.05], [z0 + 0.1, z1 - 0.04], y + 0.24, kind, look, 0.8);
  }
  for (const [index, x] of (low ? [-4.4] : [-4.5, -3.7, 14.4]).entries()) {
    const z = 1.2 + 0.5 * index;
    const settle = (piece: BufferGeometry): BufferGeometry => piece.rotateY(0.5 - 0.7 * index).translate(x, PORCH_Y, z);
    parts.rust.push(settle(tube(0.3, 0.34, 0.75, 0, 0, 0, GALVANISED, low ? 6 : 12)), settle(disc(0.3, 0, 0.7, 0, 0x6d7270, low ? 6 : 12)));
    parts.rust.push(settle(rod([0.3, 0.16, 0], [0.92, 0.86, 0], 0.07, 0.045, GALVANISED, low ? 3 : 6)), settle(rod([0.92, 0.86, 0], [1.03, 0.93, 0], 0.05, 0.13, GALVANISED, low ? 4 : 8)));
    parts.rust.push(settle(pipe([[-0.32, 0.12, 0], [-0.58, 0.4, 0], [-0.45, 0.86, 0], [0, 1.08, 0], [0.24, 0.76, 0]], 0.03, GALVANISED, low ? 3 : 5)));
  }
  // 木箱：三個疊著，最上面一個裝著球根。
  for (const [index, [x, turn]] of ([[14.6, 0.1], [14.5, -0.12], [14.7, 0.3]] as const).entries()) {
    const y = index * 0.78;
    placed(parts, turn, [x, PORCH_Y + y, 2.7], (side) => {
      side.wood.push(timber([-0.85, 0.85], [0, 0.72], [-0.6, 0.6], 0x9c7f58, rng, 'front', 'back', 'left', 'right'));
      side.matte.push(only(block(-0.8, 0.8, 0.5, 0.6, -0.55, 0.55, 0x5a432e), 'up'));
      for (const at of low ? [] : [0.24, 0.48]) {
        side.matte.push(only(block(-0.8, 0.8, at - 0.02, at + 0.02, 0.6, 0.61, 0x2c2119), 'front'));
      }
    });
  }
}

/** 黑板上的粉筆畫：一朵花，下面幾行字的筆畫。 */
function chalk(rng: Rng): BufferGeometry {
  const [faces, colors]: [Vector3[][], number[]] = [[], []];
  const quad = (x: number, y: number, long: number, thick: number, turn: number, color: number): void => {
    const at = (u: number, v: number): Vector3 => new Vector3(x + u * Math.cos(turn) - v * Math.sin(turn), y + u * Math.sin(turn) + v * Math.cos(turn), 0.012);
    faces.push([at(-long, -thick), at(long, -thick), at(long, thick), at(-long, thick)]);
    colors.push(color);
  };
  for (let petal = 0; petal < 6; petal += 1) {
    const turn = (petal / 6) * Math.PI * 2;
    quad(0.25 * Math.cos(turn), 2.45 + 0.25 * Math.sin(turn), 0.15, 0.07, turn, 0xd98a9a);
  }
  quad(0, 2.45, 0.09, 0.09, 0.4, 0xd9b84a);
  quad(0, 1.98, 0.25, 0.018, 1.5, 0x8fb07a);
  for (const [row, words] of [[1.5, [0.34, 0.24]], [1.16, [0.2, 0.42]], [0.82, [0.5]]] as const) {
    let x = -0.76;
    for (const word of words) {
      const strokes = Math.round(word * 17);
      for (let stroke = 0; stroke < strokes; stroke += 1) {
        const tall = rng() < 0.25;
        quad(x + (stroke / strokes) * word, row + (tall ? 0.03 : 0), tall ? 0.08 : 0.035, 0.009, 1.5 + 1.5 * (rng() - 0.5), 0xc9c8c0);
        quad(x + ((stroke + 0.5) / strokes) * word, row - 0.03 + 0.05 * rng(), 0.026, 0.009, 1.2 * (rng() - 0.5), 0xb5b4ac);
      }
      x += word + 0.1;
    }
  }
  const prices = ['3', '12', '6'].map((cost, index) => lettering(cost, { x: 0.6, y: 1.4 - index * 0.34, z: 0.012, height: 0.2, depth: 0, color: 0xd9b84a }, 'low'));
  return mergeGeometries([polygons(faces, colors), ...prices]);
}

/** 東西兩面：四十四呎長的板條牆；窗、水管、電錶。窗裡面是暗的儲藏室。 */
function side(parts: NurseryParts, windows: readonly Opening[], look: Look): void {
  const { detail, rng } = look;
  const half = DEEP / 2;
  parts.wood.push(grain(wall([-half, half, 0.7, EAVE - 0.6], 0, GREEN, windows, 0.3), Math.PI / 2, rng));
  battens(parts, [-half + 0.9, half - 0.9], 0.9, () => EAVE - 0.6, windows, look);
  parts.stone.push(only(block(-half, half, 0, 0.7, -0.1, 0.12, 0x9a958a), 'front', 'up'));
  for (const x of [-half + 0.3, half - 0.3]) {
    parts.wood.push(timber([x - 0.32, x + 0.32], [0.7, EAVE - 0.6], [0, 0.13], TRIM, rng, 'front', 'left', 'right'));
  }
  for (const opening of windows) {
    const [a, b, c, d] = opening;
    casing(parts, opening, true, look);
    glazing(parts, -0.2, [a, (a + b) / 2, b], [c, d], TRIM, 0.18, 0.24);
    parts.inside.push(glowing(face(a - 1, b + 1, c - 1, d + 1, -1.6, 0xffffff), [0.1, 0.085, 0.06]), ...lightRoom([stocked([a - 0.6, -1.5], [b + 0.6, -1.5], c - 0.4, 3, GROCERY, 0.3 + 0.01 * a)], [0.3, 0.25, 0.18], -1000));
  }
  downspout(parts, half - 0.9, 0.05, EAVE - 0.7, 0xb9b4a6, detail);
}

export function shop(parts: NurseryParts, words: ShopWords, { detail, lampsLit }: { readonly detail: VehicleDetail; readonly lampsLit: boolean }): void {
  const look: Look = { detail, rng: createRng(0x4a41) };
  const { rng } = look;
  placed(parts, 0, [-20, 0, -54], (house) => {
    interior(house, look);
    front(house, look);
    gableSign(house, words, lampsLit, look);
    roof(house, look);
    porch(house, look);
    porchSigns(house, words, look);
    porchGoods(house, look);
    placed(house, WEST, [-HALF, 0, -DEEP / 2], (west) => {
      side(west, [[-15, -11, 3.6, 7.6], [-3, 1, 3.6, 7.6], [9, 13, 3.6, 7.6]], look);
      electricalBox(west, -7, 3.4, 0.05, 11.5, 'elbow');
      hoseBib(west, 5, 0.06);
      louver(west, 17, 9.4, 0.05, 1.8, 1.4, 0x5a6f60, detail);
    });
    placed(house, EAST, [HALF, 0, -DEEP / 2], (east) => {
      side(east, [[10, 14, 3.6, 7.6]], look);
      hoseBib(east, -14, 0.06);
      louver(east, 0, 9.4, 0.05, 2.4, 1.6, 0x5a6f60, detail);
    });
    // 北面：同樣的板條，一扇送貨的門。
    placed(house, Math.PI, [0, 0, -DEEP], (north) => {
      north.wood.push(grain(polygons([[new Vector3(-HALF, 0, 0), new Vector3(HALF, 0, 0), new Vector3(HALF, EAVE, 0), new Vector3(0, RIDGE, 0), new Vector3(-HALF, EAVE, 0)]], GREEN), Math.PI / 2, rng));
      battens(north, [-HALF + 0.9, HALF - 0.9], 0.5, gableTop, [[-2, 2, 0, 7.4]], look);
      casing(north, [-2, 2, 0.1, 7.2], false, look);
      north.metal.push(only(block(-2, 2, 0.1, 7.2, 0, 0.08, 0x59645f), 'front'), only(block(1.4, 1.62, 3.2, 3.5, 0.08, 0.2, 0xb9b7af), 'front', 'left', 'right', 'up'));
    });
  });
}
