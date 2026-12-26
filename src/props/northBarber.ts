// 2-1 的理髮店：窄窄的兩層紅磚樓，樓上正中挑出一座木造的三面凸窗、銅皮的小屋頂，牆頂是鐵皮的簷口。
// 樓下是深藍綠色的木店面、往裡退的門，右邊另有一扇上樓的門，兩扇門中間的磚柱上轉著紅白藍的燈柱。
// 高出冰淇淋店屋頂的東牆上留著一幅褪色的剪刀。店內在 northShopRooms.ts。單位是英尺。
import { Vector3 } from 'three';
import { signText } from '../level/environmentSigns';
import type { VehicleDetail } from '../render/quality';
import { face, glowing } from './interiorKit';
import { bracket, circle, molding, painted, relief, roofing, rooftopUnit, shopWindow, upperWindow, type ShopWindow } from './northKit';
import { barberRoom } from './northShopRooms';
import { bar, block, only, polygons, shade } from './partShapes';
import { place, post, quad, rail, slab, spread, thin, timberDoor, type Spot } from './plazaStores';
import { addressPlate, createParts, downspout, louver, panel, roofVent, shell, signBoard, stain, tube, wall, type BuildingOptions, type Parts } from './storefrontKit';

const [X0, X1, BACK, TOP, DECK] = [28, 52, -46, 26, 22.8];
const FACE_Z = -0.3;
const BRICK = 0xb4735c;
const STONE = 0xd2c5a8;
const WOOD = 0x2f4249;
const CREAM = 0xe8ddc3;
const COPPER = 0x71907f;
const BRASS = 0xc9a768;

const LINE = FACE_Z - 0.22;
const GLASS: ShopWindow = { paint: WOOD, sill: 1.6, bar: 7.5, top: 9.8, panes: 2, lights: 5 };
/** 店門往裡退：左邊的斜櫥窗、門的左右兩端與深度；右邊上樓的門。 */
const [WINDOW_END, DOOR, DOOR_Z] = [38.9, [40.4, 44], -3.8] as const;
const [SHOP_END, STAIRS] = [45, [46.7, 50.4]] as const;
const FLANKS = [[30.4, 33.4], [46.6, 49.6]] as const;
const [SILL, HEAD] = [15.1, 21.1];
/** 凸窗的平面：貼著牆的兩端與往外的兩個轉角。 */
const BAY: readonly Spot[] = [[35.4, FACE_Z], [37.1, 1.7], [42.9, 1.7], [44.6, FACE_Z]];

/** 樓下的木店面、兩扇門與店招。 */
function shopFront(parts: Parts, lampsLit: boolean, detail: VehicleDetail): void {
  const left = X0 + 1.4;
  parts.brick.push(
    wall([X0, X1, 0, 10.1], FACE_Z, BRICK, [[left, SHOP_END, 0, 9.9], [STAIRS[0], STAIRS[1], 0, 9.9]], 0.9),
    only(block(SHOP_END, SHOP_END + 0.1, 0, 9.9, DOOR_Z, FACE_Z - 0.9, BRICK), 'left'),
  );
  parts.stone.push(...[[X0, left], [SHOP_END, STAIRS[0]], [STAIRS[1], X1]].map(([a = 0, b = 0]) => slab(a, b, 0, 0.75, FACE_Z - 0.3, FACE_Z + 0.09, 0x837d73)));
  shopWindow(parts, [left, LINE], [WINDOW_END, LINE], GLASS, detail);
  shopWindow(parts, [WINDOW_END, LINE], [DOOR[0], DOOR_Z], { ...GLASS, panes: 1, lights: 2 }, detail);

  // 店門、門上的氣窗、天花板與黑白方格的門口。
  const top = 9.8;
  timberDoor(parts, DOOR[0] + 0.1, DOOR[1] - 0.1, 7.4, DOOR_Z - 0.2, WOOD, DOOR[0] + 0.55, detail);
  parts.glass.push(panel(DOOR[0], SHOP_END, 7.8, top, DOOR_Z - 0.24, 0xffffff));
  parts.matte.push(
    slab(DOOR[0], SHOP_END, 7.4, 7.8, DOOR_Z - 0.4, DOOR_Z + 0.02, WOOD),
    post(DOOR[1] - 0.1, SHOP_END, 0, 7.4, DOOR_Z - 0.4, DOOR_Z, WOOD),
    only(block(DOOR[0], SHOP_END, top - 0.22, top, DOOR_Z - 0.4, DOOR_Z - 0.1, WOOD), 'front', 'down'),
    // 門與斜櫥窗的玻璃中間的角柱，與兩面櫥窗轉角的柱子。
    post(DOOR[0] - 0.62, DOOR[0] + 0.12, 0, top, DOOR_Z - 0.4, DOOR_Z - 0.03, WOOD),
    post(WINDOW_END - 0.6, WINDOW_END + 0.02, GLASS.sill, top, LINE - 0.73, LINE - 0.07, WOOD),
    polygons([[new Vector3(WINDOW_END, top, LINE), new Vector3(DOOR[0], top, DOOR_Z - 0.3), new Vector3(SHOP_END, top, DOOR_Z - 0.3), new Vector3(SHOP_END, top, LINE)]], CREAM),
    // 藏在天花板上面的一層：少了它，陽光會從窗框的上緣漏進來。
    only(block(left, SHOP_END, 10.2, 10.3, DOOR_Z - 0.6, FACE_Z + 0.1, CREAM), 'down'),
  );
  const floor = [[WINDOW_END, FACE_Z], [SHOP_END, FACE_Z], [SHOP_END, DOOR_Z - 0.2], [DOOR[0], DOOR_Z - 0.2]].map(([x = 0, z = 0]) => new Vector3(x, 0.05, z));
  const tiles: Vector3[][] = [];
  const size = detail === 'low' ? 0.9 : 0.5;
  for (let row = 0; -0.6 - row * size > DOOR_Z; row += 1) {
    const z = -0.6 - row * size;
    const start = WINDOW_END + 0.3 + ((DOOR[0] - WINDOW_END) * (z - size)) / DOOR_Z;
    for (let x = SHOP_END - 0.2 - size * (1 + (row % 2)); x > start; x -= size * 2) {
      tiles.push([[x, z], [x + size, z], [x + size, z - size], [x, z - size]].map(([px = 0, pz = 0]) => new Vector3(px, 0.06, pz)));
    }
  }
  parts.trim.push(polygons([floor], 0xcfc7b4), polygons(tiles, 0x35383a));

  // 上樓的門：六塊嵌板、上面一格氣窗、信箱口與門鈴。
  const [a, b] = STAIRS;
  const z = LINE - 0.9;
  const door = 0x6d2f2b;
  parts.matte.push(
    only(block(a - 0.1, a, 0, 9.9, z - 0.1, FACE_Z - 0.9, WOOD), 'right'),
    only(block(b, b + 0.1, 0, 9.9, z - 0.1, FACE_Z - 0.9, WOOD), 'left'),
    slab(a, b, 0.05, 7.4, z - 0.2, z, door),
    ...[[0.95, 1.7], [2.1, 4.1], [4.7, 6.9]].flatMap(([low = 0, high = 0]) =>
      [[a + 0.45, (a + b) / 2 - 0.16], [(a + b) / 2 + 0.16, b - 0.45]].map(([left = 0, right = 0]) => thin(detail, slab, left, right, low, high, z, z + 0.05, shade(door, 1.14))),
    ),
    slab(a, b, 7.4, 7.75, z - 0.2, z + 0.1, WOOD),
    ...[a, b - 0.24].map((x) => post(x, x + 0.24, 0.05, 9.9, z - 0.1, z + 0.14, WOOD)),
    only(block(a, b, 9.85, 9.9, z, FACE_Z - 0.5, CREAM), 'down'),
  );
  parts.glass.push(panel(a, b, 7.75, 9.9, z, 0xffffff));
  parts.inside.push(glowing(face(a, b, 7.75, 9.9, z - 0.15, 0xffffff), [0.42, 0.34, 0.22]));
  parts.steel.push(
    thin(detail, slab, (a + b) / 2 - 0.4, (a + b) / 2 + 0.4, 4.28, 4.52, z, z + 0.08, BRASS),
    slab(a + 0.36, a + 0.52, 3.2, 3.62, z, z + 0.2, BRASS),
    thin(detail, slab, a + 0.3, b - 0.3, 0.12, 0.68, z, z + 0.04, BRASS),
  );
  parts.metal.push(slab(b + 0.2, b + 0.55, 4.2, 5, FACE_Z, FACE_Z + 0.08, 0x9d8a5c));
  addressPlate(parts, 132, (SHOP_END + STAIRS[0]) / 2, 9.05, FACE_Z);

  // 店招與它上面一條木簷。
  parts.matte.push(rail(X0, X1, 9.9, 10.4, FACE_Z - 0.1, FACE_Z + 0.12, WOOD), panel(X0, X1, 10.4, 12.4, FACE_Z + 0.04, shade(WOOD, 0.85)));
  parts.trim.push(molding([[X0, FACE_Z], [X1, FACE_Z]], [[0.1, 12.2], [0.24, 12.2], [0.3, 12.34], [0.72, 12.5], [0.72, 12.66], [0, 12.86]], WOOD));
  signBoard(
    parts,
    { text: signText('post_office', 'TWO SHEARS BARBER'), x0: 30.2, x1: 49.8, y0: 10.48, y1: 12.12, z: FACE_Z + 0.24, board: 0x1f2527, frame: BRASS, color: 0xe3c888, letterFt: 1.12, lamps: 0 },
    lampsLit,
    detail,
  );
}

/** 紅白藍的燈柱：白玻璃筒上兩道往上轉的色帶，上下是鍍鉻的蓋子。 */
function barberPole(parts: Parts, x: number, detail: VehicleDetail): void {
  const [z, low, high, radius] = [FACE_Z + 0.62, 4.9, 7.6, 0.27];
  const [bands, steps] = detail === 'low' ? [2, 5] : [4, 18];
  const colors = [0xefece2, 0xa8262c, 0xefece2, 0x24406e];
  const at = (turn: number, t: number): Vector3 => {
    const angle = turn * Math.PI * 2 - t * Math.PI * 3.4;
    return new Vector3(x + Math.sin(angle) * radius, low + (high - low) * t, z + Math.cos(angle) * radius);
  };
  const [faces, paint]: [Vector3[][], number[]] = [[], []];
  for (const [index, color] of colors.entries()) {
    for (let band = 0; band < bands; band += 1) {
      const [from, to] = [(index + band / bands) / 4, (index + (band + 1) / bands) / 4];
      for (let step = 0; step < steps; step += 1) {
        const [t0, t1] = [step / steps, (step + 1) / steps];
        faces.push([at(from, t0), at(to, t0), at(to, t1)], [at(from, t0), at(to, t1), at(from, t1)]);
        paint.push(color, color);
      }
    }
  }
  const segments = detail === 'low' ? 7 : 14;
  const stripes = polygons(faces, paint);
  // 圓柱：法線一律由軸心朝外，不然看得出一片一片的。
  const positions = stripes.getAttribute('position');
  const normals = stripes.getAttribute('normal');
  for (let index = 0; index < positions.count; index += 1) {
    normals.setXYZ(index, (positions.getX(index) - x) / radius, 0, (positions.getZ(index) - z) / radius);
  }
  parts.enamel.push(stripes);
  parts.steel.push(
    tube(0.34, 0.34, 0.3, x, high, z, 0xc9cbca, segments),
    tube(0.03, 0.34, 0.3, x, high + 0.3, z, 0xc9cbca, segments),
    tube(0.34, 0.34, 0.3, x, low - 0.3, z, 0xc9cbca, segments),
    tube(0.34, 0.05, 0.3, x, low - 0.6, z, 0xc9cbca, segments),
    ...[low - 0.2, high + 0.08].map((y) => slab(x - 0.09, x + 0.09, y, y + 0.14, FACE_Z, z - 0.25, 0xc9cbca)),
    slab(x - 0.16, x + 0.16, low - 0.5, high + 0.5, FACE_Z, FACE_Z + 0.06, 0xb5b7b5),
  );
}

/** 樓上：磚牆、兩旁的推拉窗、中間的木造凸窗。 */
function upstairs(parts: Parts, detail: VehicleDetail): void {
  const low = detail === 'low';
  parts.brick.push(wall([X0, X1, 12.6, 23.3], FACE_Z, BRICK, [...FLANKS.map(([a, b]) => [a, b, SILL, HEAD] as const), [36.2, 43.8, 14.8, 21.6]], 0.55));
  for (const [index, [a, b]] of FLANKS.entries()) {
    parts.stone.push(
      slab(a - 0.3, b + 0.3, SILL - 0.34, SILL, FACE_Z - 0.4, FACE_Z + 0.24, STONE),
      slab(a - 0.35, b + 0.35, HEAD, HEAD + 0.72, FACE_Z - 0.4, FACE_Z + 0.08, STONE),
      slab((a + b) / 2 - 0.24, (a + b) / 2 + 0.24, HEAD - 0.06, HEAD + 0.86, FACE_Z, FACE_Z + 0.17, shade(STONE, 1.06)),
    );
    upperWindow(parts, [a, b, SILL, HEAD], FACE_Z - 0.3, { paint: CREAM, curtain: index === 0 ? 0xd9cdb0 : 0x9c5a4a, blind: index === 0 ? 0.22 : 0.52 }, detail);
    parts.stains.push(stain((a + b) / 2, b - a + 0.4, SILL - 0.34, 5, 2, FACE_Z, 830 + index));
  }
  // 凸窗三面：角柱、窗下的嵌板、窗。
  for (const [index, from] of BAY.slice(0, -1).entries()) {
    const to = BAY[index + 1] ?? from;
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const local = createParts();
    const lights: readonly Spot[] = index === 1 ? [[0.32, long / 2 - 0.12], [long / 2 + 0.12, long - 0.32]] : [[0.42, long - 0.36]];
    local.matte.push(wall([0, long, 14.7, 22], 0, CREAM, lights.map(([a, b]) => [a, b, 16.4, 21.4] as const), 0.3));
    for (const [pane, [a, b]] of lights.entries()) {
      local.matte.push(thin(detail, slab, a + 0.05, b - 0.05, 15.05, 16.05, 0, 0.05, shade(CREAM, 1.06)), slab(a - 0.1, b + 0.1, 16.26, 16.42, -0.2, 0.14, CREAM));
      upperWindow(local, [a, b, 16.42, 21.4], -0.16, { paint: WOOD, curtain: 0xe0d4b8, blind: [0.3, 0.16, 0.16, 0.4][index + pane] ?? 0.2 }, detail);
    }
    place(parts, local, from, to);
  }
  parts.matte.push(
    // 底下收進牆裡的托座、窗台線、簷口與銅皮屋頂。
    molding(BAY, [[-2, 12.95], [-1.35, 13.2], [-0.55, 13.75], [-0.1, 14.4], [0.14, 14.5], [0.14, 14.72], [0, 14.8]], [shade(CREAM, 0.96), CREAM, shade(CREAM, 0.94), CREAM, CREAM, CREAM]),
    molding(BAY, [[0, 21.7], [0.12, 21.7], [0.12, 21.9], [0.34, 22.08], [0.34, 22.3]], CREAM),
  );
  parts.trim.push(molding(BAY, [[0.4, 22.3], [0.4, 22.38], [-2, 23.5]], [COPPER, COPPER]));
  if (!low) {
    // 銅皮屋頂一條一條的立縫。
    parts.trim.push(...spread(38, 42, 4).map((x) => bar([40 + (x - 40) * 1.12, 22.42, 2], [40 + (x - 40) * 0.62, 23.44, -0.2], 0.07, shade(COPPER, 1.12))));
  }
}

/** 牆頂：磚砌的齒飾、鐵皮簷口與托座、兩端的收頭；兩側高出鄰居的磚牆。 */
function top(parts: Parts, detail: VehicleDetail): void {
  const low = detail === 'low';
  parts.brick.push(...spread(X0 + 0.5, X1 - 0.5, low ? 12 : 25).map((x) => thin(detail, slab, x - 0.2, x + 0.2, 22.86, 23.3, FACE_Z, FACE_Z + 0.16, BRICK)));
  const profile: readonly Spot[] = [[0, 23.3], [0.2, 23.3], [0.2, 23.5], [0.06, 23.6], [0.06, 24.7], [1.05, 24.7], [1.05, 25], [1.18, 25.06], [1.4, 25.36], [1.4, 25.5], [0, 25.85]];
  const corbel: readonly Spot[] = low ? [[0.12, 23.6], [0.95, 24.7]] : [[0.12, 23.55], [0.32, 23.7], [0.36, 24], [0.56, 24.24], [0.9, 24.4], [0.98, 24.7]];
  parts.trim.push(
    molding([[X0, FACE_Z], [X1, FACE_Z]], profile, [CREAM, CREAM, CREAM, shade(WOOD, 1.2), CREAM, CREAM, CREAM, CREAM, CREAM, shade(WOOD, 1.1)]),
    ...spread(X0 + 1.6, X1 - 1.6, 8).map((x) => bracket(x - 0.2, x + 0.2, FACE_Z, corbel, CREAM)),
    ...spread(X0 + 2.9, X1 - 2.9, 7).map((x) => relief(circle(0.3, low ? 5 : 10), [x, 24.14], FACE_Z + 0.06, 0.14, CREAM)),
    ...[X0, X1 - 0.9].map((x) => bracket(x, x + 0.9, FACE_Z, [[0.28, 22.9], [0.4, 23.1], [0.4, 23.9], [0.8, 24.4], [1.5, 24.7], [1.5, 25.7], [0.7, TOP]], CREAM)),
  );
  shell(parts, parts.brick, { x0: X0, x1: X1, back: BACK, front: FACE_Z, base: 0, top: TOP - 0.15, deck: DECK, color: 0xb98a72, cap: { height: 0.35, out: 0, color: 0xb0a590 } });
  parts.stains.push(stain(40, 22, 23.3, low ? 4 : 14, 2.2, FACE_Z, 860));

  // 東牆（從冰淇淋店的屋頂上看得到）：一塊褪色的白漆與漆在上面的剪刀、通風口、一根煙囪。x 從正面往裡。
  const local = createParts();
  const box = (x0: number, x1: number, y0: number, y1: number): Spot[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  const wallZ = 0.012;
  const [cx, cy] = [10, 21];
  local.stains.push(painted([box(3, 17, 17.2, 24.6)], wallZ, 0xd8ccae, 0.5));
  for (const side of [-1, 1]) {
    // 一片刀刃與一個指環，兩片在鉚釘的地方交叉。
    const turn = ([x, y]: Spot): Spot => [cx + x * Math.cos(0.3) - y * Math.sin(0.3), cy + side * (x * Math.sin(0.3) + y * Math.cos(0.3))];
    const flip = (points: readonly Spot[]): Spot[] => (side === 1 ? points : [...points].reverse()).map(turn);
    const ring = spread(0, Math.PI * 2, low ? 7 : 14);
    const loop = (radius: number, angle: number): Spot => [3.9 + Math.cos(angle) * radius * 1.35, Math.sin(angle) * radius];
    const link = (angle: number, index: number): Spot[] => {
      const next = ring[index + 1] ?? angle;
      return flip([loop(0.72, angle), loop(1.05, angle), loop(1.05, next), loop(0.72, next)]);
    };
    const blade = flip([[-5.6, -0.04], [0.4, -0.42], [2.9, -0.2], [2.9, 0.16], [0.4, 0.34]]);
    local.stains.push(painted([blade, ...ring.slice(0, -1).map(link)], wallZ + 0.006, 0x47525a, 0.5));
  }
  louver(local, 23, 19, 0.02, 2.2, 1.6, 0x8d8a80, detail);
  downspout(local, 44.5, 0.02, 24, 0x6f6a60, detail);
  local.stains.push(stain(20, 34, 25.3, low ? 6 : 18, 4, 0.01, 861));
  place(parts, local, [X1, 0], [X1, BACK]);
  parts.brick.push(only(block(X1 - 3.4, X1 - 0.9, DECK, 28.6, -21.4, -19, BRICK), 'front', 'left', 'right', 'back'));
  parts.stone.push(only(block(X1 - 3.65, X1 - 0.65, 28.6, 29, -21.65, -18.75, 0xa39c8d), 'front', 'left', 'right', 'back', 'up'));
  parts.matte.push(tube(0.4, 0.45, 0.9, X1 - 2.15, 29, -20.2, 0x9c5f43, low ? 6 : 10));
}

export function barberShop(parts: Parts, { detail, lampsLit }: BuildingOptions): void {
  shopFront(parts, lampsLit, detail);
  barberPole(parts, (SHOP_END + STAIRS[0]) / 2, detail);
  upstairs(parts, detail);
  top(parts, detail);
  parts.matte.push(polygons([quad(X0 + 1.5, X1 - 1.5, 9.9, 10, FACE_Z - 0.4)], WOOD));
  roofing(parts, [X0, X1], [BACK, FACE_Z], DECK, 0x86827b, detail);
  rooftopUnit(parts, 36, DECK, -30, 7, detail);
  roofVent(parts, 33, DECK, -14, 0.4, detail);
  parts.inside.push(...barberRoom([X0 + 0.6, SHOP_END + 0.4], detail));
}
