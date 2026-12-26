// 2-1 大街南側東半邊的三間店（mainSouth.ts）：街角紅磚的藥局、1950 年代的唱片行、西班牙式粉牆的麵包店。
// 單位是英尺；正面的外緣是 z = 0、朝 +Z，x 往看的人的右手邊。店內在 mainSouthInterior.ts。
import { LatheGeometry, Vector2, Vector3, type BufferGeometry } from 'three';
import { createRng, type Rng } from '../core/rng';
import { signText } from '../level/environmentSigns';
import type { VehicleDetail } from '../render/quality';
import { tinted } from './lotProps';
import { bar, block, only, polygons, rod, shade, type Point } from './partShapes';
import {
  agave,
  archHead,
  archPoints,
  between,
  clothAwning,
  corbels,
  DEPTH_FT,
  fanlight,
  flowerBush,
  moulding,
  sideWall,
  signArm,
  SHOPS,
  tiles,
  timberWindow,
  upperWindow,
  upstairsRoom,
  weather,
  type Joinery,
  type Span,
} from './mainSouthKit';
import { crate, paintFilm, place, post, quad, rail, shapedParapet, slab, spread, thin, timberDoor, wallLantern, type Spot } from './plazaStores';
import { lettering } from './signLetters';
import {
  addressPlate,
  createParts,
  DARK_STEEL,
  disc,
  downspout,
  electricalBox,
  hoseBib,
  louver,
  panel,
  shell,
  tube,
  wall,
  type Opening,
  type Parts,
} from './storefrontKit';
import { pipe } from './tubes';

/** 白漆：這一排整天背光，照到的是藍的天光，漆要調暖看起來才是白的。 */
const IVORY = 0xf6e9d0;

// ── 藥局 ─────────────────────────────────────────────────────────────────

const RED_BRICK = 0x9d5644;
const GREEN = 0x235a3d;
const COPPER = 0x74a08e;
/** 磚牆退在外緣後面多遠；街角切掉的斜角兩邊各從牆角退多遠。 */
const PHARMACY_Z = -1.2;
const CHAMFER = { front: -101.3, side: -6.7 } as const;
/** 街角塔樓的中心；塔樓是八角形，兩面和牆平行。 */
const TURRET = { x: -104.05, z: -3.95 } as const;
export const PHARMACY_BAYS = [[-99.9, -87.3], [-85.7, -73.4]] as const satisfies readonly Span[];
/** 朝橫街那面牆上的櫥窗（本地 x 是街道的 z）。 */
export const PHARMACY_SIDE_BAY = [-18.6, -8.6] as const satisfies Span;

const DRUGSTORE: Joinery = { sill: 2.2, head: 7.9, top: 10, panes: 3, paint: GREEN, inlay: IVORY };

/** 上有窗楣、下有窗台的樓上窗。 */
function pharmacyWindow(parts: Parts, x: number, index: number, detail: VehicleDetail): void {
  const [x0, x1, y0, y1] = [x - 1.35, x + 1.35, 13.75, 17.1];
  parts.stone.push(
    ...moulding([x0 - 0.28, x1 + 0.28], PHARMACY_Z, IVORY, [[y0 - 0.32, y0, 0.26]], detail),
    ...moulding([x0 - 0.22, x1 + 0.22], PHARMACY_Z, IVORY, [[y1, y1 + 0.42, 0.14]], detail),
    ...moulding([x0 - 0.36, x1 + 0.36], PHARMACY_Z, IVORY, [[y1 + 0.42, y1 + 0.58, 0.34]], detail),
  );
  const blind = [0.25, 0.55, 0, 0.4, 0.2, 0.7, 0.3, 0, 0.5][index % 9] ?? 0;
  upperWindow(parts, { x0, x1, y0, y1, z: PHARMACY_Z - 0.35, frame: GREEN, blind, ...(index % 3 === 1 ? {} : { curtain: 0xe9dcc2 }) }, detail);
  if (detail === 'high') {
    weather(parts, detail, [x, 3, y0 - 0.32, 5, 1.6, PHARMACY_Z, 300 + index * 7]);
  }
}

/** 牆頂的白色簷口：兩道線腳夾著一排托架與小齒。 */
function pharmacyCornice(parts: Parts, span: Span, detail: VehicleDetail): void {
  const [x0, x1] = span;
  const length = x1 - x0;
  parts.trim.push(
    ...moulding(span, PHARMACY_Z, IVORY, [[18.05, 18.3, 0.2], [18.3, 19.1, 0.07], [19.1, 19.32, 0.5], [19.32, 19.78, 0.92], [19.78, 20, 1.08]]),
    corbels(spread(x0 + 0.4, x1 - 0.4, Math.round(length / (detail === 'low' ? 4.4 : 2.2))), [18.34, 19.1], PHARMACY_Z, 0.8, 0.36, shade(GREEN, 1.15)),
  );
  if (detail === 'high') {
    parts.trim.push(...spread(x0 + 0.35, x1 - 0.35, Math.round(length / 0.88)).map((x) => only(block(x - 0.2, x + 0.2, 18.9, 19.1, PHARMACY_Z, PHARMACY_Z + 0.34, IVORY), 'front', 'left', 'right', 'down')));
  }
}

/** 八角形的一圈，由正面的左角開始、從外面看由左往右。 */
const octagon = (apothem: number, y: number): Vector3[] =>
  Array.from({ length: 8 }, (_, index) => {
    const angle = ((index - 0.5) * Math.PI) / 4;
    const reach = apothem / Math.cos(Math.PI / 8);
    return new Vector3(TURRET.x + Math.sin(angle) * reach, y, TURRET.z + Math.cos(angle) * reach);
  });

/** 一圈一圈疊上去的八角錐台；shades 是八個面的明暗。 */
function rings(profile: readonly (readonly [apothem: number, y: number])[], color: number): BufferGeometry {
  const levels = profile.map(([apothem, y]) => octagon(apothem, y));
  return polygons(
    levels.slice(0, -1).flatMap((under, level) => under.map((from, side) => [from, under[(side + 1) % 8] ?? from, levels[level + 1]?.[(side + 1) % 8] ?? from, levels[level + 1]?.[side] ?? from])),
    color,
  );
}

/** 街角二樓挑出來的八角塔：底下一圈一圈收進牆角、三面有窗、銅綠的尖頂。 */
function turret(parts: Parts, detail: VehicleDetail): void {
  const low = detail === 'low';
  const half = 3.55;
  parts.trim.push(
    rings(low ? [[0.9, 9.75], [2.75, 10.7], [half, 11.75]] : [[0.9, 9.75], [1.5, 9.95], [1.7, 10.25], [2.75, 10.7], [2.85, 10.95], [half, 11.45], [half, 11.75]], IVORY),
    polygons([[...octagon(0.9, 9.75)].reverse()], shade(IVORY, 0.6)),
    rings([[half + 0.02, 17.95], [half + 0.36, 18.3], [half + 0.35, 19.1], [half + 0.39, 19.3], [half + 0.39, 20.1]], IVORY),
    rings([[half + 0.38, 18.55], [half + 0.38, 18.95]], shade(GREEN, 1.15)),
  );
  const corners = octagon(half, 0);
  for (const [side, windowed] of [[6, true], [7, true], [0, true], [1, false], [5, false]] as const) {
    const [from, to] = [corners[side] ?? new Vector3(), corners[(side + 1) % 8] ?? new Vector3()];
    const width = from.distanceTo(to);
    const local = createParts();
    const bay: Opening = [0.5, width - 0.5, 13.75, 17.7];
    // 沒有窗的兩片只露出靠街的 1.2 ft，其餘在磚牆後面。
    const [a, b] = windowed ? [0, width] : side === 1 ? [0, 1.2] : [width - 1.2, width];
    const edge = windowed ? 0.42 : 0.36;
    local.trim.push(
      wall([a, b, 11.75, 18.05], 0, IVORY, windowed ? [bay] : [], 0.45),
      ...[a + 0.02, b - 0.3].map((x) => thin(detail, post, x, x + 0.28, 11.75, 18.05, 0, 0.1, IVORY)),
      thin(detail, slab, a + edge, b - edge, 12.05, 13.25, 0, 0.08, GREEN),
      slab(a + 0.2, b - 0.2, 13.45, 13.75, 0, 0.2, IVORY),
    );
    if (windowed) {
      upperWindow(local, { x0: 0.5, x1: width - 0.5, y0: 13.75, y1: 17.7, z: -0.2, frame: GREEN, blind: side === 0 ? 0.3 : 0.12, curtain: 0xeee2ca }, detail);
      local.inside.push(polygons([quad(-0.4, width + 0.4, 13.4, 18, -1.1)], 0x35302a));
    }
    place(parts, local, [from.x, from.z], [to.x, to.z]);
  }
  // 尖頂：下緣往外翹，一片一片的銅板；最上面一顆球與避雷針。
  const spire = [[half + 0.38, 20.1], [3.2, 20.85], [2.4, 22.5], [1.55, 24.6], [0.75, 26.7], [0.2, 28.1]] as const;
  parts.metal.push(rings(low ? spire.filter((_, level) => level !== 2 && level !== 4) : spire, COPPER), rod([TURRET.x, 28, TURRET.z], [TURRET.x, 29.8, TURRET.z], 0.07, 0.03, 0x3c4a44, 4));
  parts.enamel.push(tinted(new LatheGeometry([[0.02, 28.05], [0.24, 28.25], [0.27, 28.42], [0.2, 28.6], [0.02, 28.7]].map(([radius = 0, y = 0]) => new Vector2(radius, y)), low ? 5 : 9).translate(TURRET.x, 0, TURRET.z), 0xc9a357));
  if (!low) {
    const levels = spire.map(([apothem, y]) => octagon(apothem - 0.07, y));
    // 屋脊的銅條：朝後的三條從街上看不到。
    for (const hip of [0, 1, 2, 6, 7]) {
      for (const [level, points] of levels.slice(0, -1).entries()) {
        const [from, to] = [points[hip], levels[level + 1]?.[hip]];
        if (from !== undefined && to !== undefined) {
          parts.metal.push(only(bar([from.x, from.y, from.z], [to.x, to.y, to.z], 0.13, shade(COPPER, 1.16)), 'left', 'right', 'up'));
        }
      }
    }
  }
}

/** 街角的入口：切掉的牆角上一扇雙開的綠門，上面是塔樓。 */
function cornerEntrance(parts: Parts, lampsLit: boolean, detail: VehicleDetail): void {
  const local = createParts();
  const length = (CHAMFER.front + 108 + PHARMACY_Z) * Math.SQRT2;
  const [x0, x1] = [0.95, length - 0.95];
  const middle = length / 2;
  local.brick.push(wall([0, length, 0, 11.8], 0, RED_BRICK, [[x0, x1, 0, 9.4]], 1.1));
  local.trim.push(
    ...[x0, x1 - 0.32].map((x) => post(x, x + 0.32, 0, 9.4, -1.1, 0.12, IVORY)),
    slab(x0 - 0.2, x1 + 0.2, 9.1, 9.6, -0.9, 0.22, IVORY),
    rail(x0, x1, 7.45, 7.75, -1.1, -0.7, GREEN),
  );
  local.glass.push(panel(x0 + 0.3, x1 - 0.3, 7.75, 9.1, -0.9, 0xffffff));
  local.stone.push(only(block(x0 + 0.1, x1 - 0.1, 0, 0.14, -1.1, 0.1, 0xb8ae9c), 'front', 'up'));
  timberDoor(local, x0 + 0.34, middle - 0.03, 7.45, -0.9, GREEN, middle - 0.22, detail);
  timberDoor(local, middle + 0.03, x1 - 0.34, 7.45, -0.9, GREEN, middle + 0.22, detail);
  local.matte.push(panel(middle - 0.08, middle + 0.08, 0.1, 7.45, -0.96, shade(GREEN, 0.6)));
  // 門前的馬賽克磚。基地的人行道只鋪到正面後面 3 ft 多，切角裡缺的那一小塊由它蓋住。
  const inlay = (a: number, b: number, from: number, to: number, y: number, color: number): BufferGeometry => only(block(a, b, 0, y, from, to, color), 'up');
  local.matte.push(inlay(x0, x1, 0.1, 2.2, 0.02, shade(GREEN, 0.8)), inlay(x0 + 0.22, x1 - 0.22, 0.32, 1.98, 0.03, 0xe6dfcd));
  if (detail === 'high') {
    const corners = [[0, 1], [1, 0], [0, -1], [-1, 0]] as const;
    const diamonds = spread(x0 + 0.62, x1 - 0.62, 8).flatMap((x) => [0.65, 1.15, 1.65].map((z) => corners.map(([dx, dz]) => new Vector3(x + dx * 0.16, 0.035, z + dz * 0.16))));
    local.matte.push(polygons(diamonds, GREEN));
  }
  addressPlate(local, 177, middle, 8.1, -0.86);
  for (const x of [0.45, length - 0.45]) {
    wallLantern(local, x, 6.3, 0, lampsLit, detail);
  }
  place(parts, local, [-108 - PHARMACY_Z, CHAMFER.side], [CHAMFER.front, PHARMACY_Z]);
}

/** 藥局的招牌：吊在鐵臂下的一只大研缽與杵，兩邊看都一樣。 */
function mortarSign(parts: Parts, x: number, y: number, z: number, detail: VehicleDetail): void {
  const profile = [[0.05, -1.62], [0.5, -1.62], [0.52, -1.5], [0.24, -1.36], [0.26, -1.24], [0.56, -1.02], [0.72, -0.62], [0.78, -0.24], [0.86, -0.18], [0.84, -0.08], [0.7, -0.08], [0.6, -0.3]] as const;
  const kept = profile.filter((_, index) => detail === 'high' || index % 2 === 0);
  parts.enamel.push(
    tinted(new LatheGeometry(kept.map(([radius, up]) => new Vector2(radius, up)), detail === 'low' ? 7 : 13).translate(x, y, z), 0xe8c15c),
    rod([x, y - 0.4, z + 0.2], [x, y + 0.62, z - 0.62], 0.2, 0.1, 0xe8c15c, detail === 'low' ? 4 : 7),
  );
  parts.metal.push(...[-0.55, 0.55].map((dz) => only(block(x - 0.02, x + 0.02, y - 0.12, y + 0.92, z + dz - 0.02, z + dz + 0.02, DARK_STEEL), 'front', 'left', 'right')));
}

/** 磚牆上褪色的老廣告：白底綠框，裡面一杯插著吸管的冰淇淋汽水，沒有字。 */
function sodaMural(parts: Parts, x0: number, x1: number, y0: number, y1: number, z: number, detail: VehicleDetail): void {
  const middle = (x0 + x1) / 2;
  const shape = (points: readonly Spot[]): Vector3[] => points.map(([x, y]) => new Vector3(middle + x, y0 + y, z));
  const steps = detail === 'low' ? 7 : 26;
  const round = (cx: number, cy: number, rx: number, ry: number, from = 0, to = Math.PI * 2): Vector3[] => shape(spread(from, to, steps).map((angle): Spot => [cx + Math.cos(angle) * rx, cy + Math.sin(angle) * ry]));
  const film = (faces: Vector3[][], color: number, cover: number): void => {
    parts.stains.push(paintFilm(polygons(faces, 0xffffff), color, cover));
  };
  film([quad(x0, x1, y0, y1, z)], 0xe9dfc4, 0.8);
  for (const inset of [0.25, 0.62]) {
    const thick = inset === 0.25 ? 0.22 : 0.07;
    film(
      [
        quad(x0 + inset, x1 - inset, y0 + inset, y0 + inset + thick, z),
        quad(x0 + inset, x1 - inset, y1 - inset - thick, y1 - inset, z),
        quad(x0 + inset, x0 + inset + thick, y0 + inset + thick, y1 - inset - thick, z),
        quad(x1 - inset - thick, x1 - inset, y0 + inset + thick, y1 - inset - thick, z),
      ],
      0x2f6a4b,
      0.78,
    );
  }
  film([round(0, 4.7, 3.5, 3.5)], 0x7fb39a, 0.62);
  // 杯子：杯腳、杯身的兩段汽水、冰淇淋、櫻桃與吸管。
  film([shape([[-1.05, 1.1], [1.05, 1.1], [0.95, 1.35], [0.2, 1.55], [0.2, 2], [-0.2, 2], [-0.2, 1.55], [-0.95, 1.35]])], 0xf4ecda, 0.9);
  film([shape([[1.05, 5.5], [0.68, 7.9], [0.86, 7.95], [1.3, 5.5]])], 0xc23a35, 0.85);
  film([shape([[-0.45, 2], [0.45, 2], [1.12, 4.1], [-1.12, 4.1]])], 0xb4513d, 0.85);
  film([shape([[-1.12, 4.1], [1.12, 4.1], [1.4, 5.7], [-1.4, 5.7]])], 0xdc9a86, 0.85);
  film([round(-0.45, 5.75, 0.95, 0.85, 0, Math.PI), round(0.55, 5.72, 0.85, 0.72, 0, Math.PI), round(0.05, 6.35, 0.8, 0.7)], 0xf6ecd6, 0.95);
  film([round(0.05, 7.12, 0.27, 0.27)], 0xb8262a, 0.92);
}

/** 藥局：街角的兩層紅磚樓，綠色的木造櫥窗、綠白條紋的布棚、白色簷口與銅頂的塔樓。 */
export function pharmacy(parts: Parts, lampsLit: boolean, detail: VehicleDetail): void {
  const { x1, top, deck } = SHOPS.pharmacy;
  const wallZ = PHARMACY_Z;
  const left = -108 - PHARMACY_Z;
  // 街角的牆在塔樓裡面：女兒牆從簷口的高度才開始，牆角才不會從塔樓穿出來。
  shell(parts, parts.brick, { x0: left, x1, back: -DEPTH_FT, front: wallZ, base: 18.3, top, deck, color: RED_BRICK, cap: { height: 0.2, out: 0, color: shade(IVORY, 0.9) } });
  parts.brick.push(only(block(left, x1, 12, 18.3, -DEPTH_FT, wallZ - 0.02, RED_BRICK), 'right'));

  // 正面：兩面大櫥窗，樓上四扇窗。
  const upstairs = [-96.6, -90.6, -82.4, -76.6];
  parts.brick.push(
    wall([CHAMFER.front, x1, 0, 12.4], wallZ, RED_BRICK, PHARMACY_BAYS.map(([a, b]): Opening => [a, b, 0, 10.7]), 1.1),
    wall([CHAMFER.front, x1, 12.4, 18.3], wallZ, RED_BRICK, upstairs.map((x): Opening => [x - 1.35, x + 1.35, 13.75, 17.1]), 0.5),
    // 伸進塔樓裡面一點，牆與塔樓之間才沒有縫；側面也是。
    panel(CHAMFER.front - 0.6, CHAMFER.front, 11.8, 18.3, wallZ, RED_BRICK),
  );
  for (const [a, b] of PHARMACY_BAYS) {
    timberWindow(parts, [a, wallZ - 0.5], [b, wallZ - 0.5], DRUGSTORE, detail);
    parts.matte.push(rail(a, b, 10, 10.7, wallZ - 0.9, wallZ - 0.3, GREEN));
    clothAwning(parts, { x0: a - 0.25, x1: b + 0.25, wall: [10.95, wallZ + 0.02], edge: [8.75, 2.55], valance: 0.62, stripe: 0.86, colors: [IVORY, GREEN], scalloped: false }, detail);
    parts.stone.push(crate(a - 1.35, a, 0, 0.9, wallZ, wallZ + 0.14, 0xb9ae9c), crate(b, b + (b > -80 ? 1.4 : 0.1), 0, 0.9, wallZ, wallZ + 0.14, 0xb9ae9c));
  }
  for (const [index, x] of upstairs.entries()) {
    pharmacyWindow(parts, x, index, detail);
  }
  upstairsRoom(parts, [CHAMFER.front, x1 - 0.5], [13.4, 17.6], wallZ - 1.4);
  pharmacyCornice(parts, [CHAMFER.front + 0.3, x1], detail);

  // 招牌：綠框的白板，字的間距放寬。
  const [board0, board1, low, high, face] = [-98.8, -74.4, 11.3, 13.05, wallZ + 0.3];
  parts.matte.push(slab(board0, board1, low, high, wallZ, face, IVORY));
  parts.trim.push(
    ...[low, high - 0.14].map((y) => slab(board0 - 0.06, board1 + 0.06, y, y + 0.14, wallZ, face + 0.1, GREEN)),
    ...[board0 - 0.06, board1 - 0.08].map((x) => slab(x, x + 0.14, low, high, wallZ, face + 0.1, GREEN)),
  );
  parts.letters.push(lettering(signText('post_office', 'MAPLE HOLLOW PHARMACY'), { x: (board0 + board1) / 2, y: 11.56, z: face, height: 1.24, depth: 0.16, color: 0x1d5236, tracking: 0.24 }, detail));
  signArm(parts, -86.5, 16.6, wallZ, 3.9, detail);
  mortarSign(parts, -86.5, 15.7, wallZ + 2.95, detail);

  cornerEntrance(parts, lampsLit, detail);
  turret(parts, detail);
  sideWall(parts, -1, (side) => {
    const [a, b] = PHARMACY_SIDE_BAY;
    const door: Opening = [-42.4, -39, 0, 8.5];
    const windows = [-11.6, -18.4, -25.2, -32, -40.7];
    side.brick.push(
      wall([-DEPTH_FT, CHAMFER.side, 0, 12.4], wallZ, RED_BRICK, [[a, b, 0, 10.2], door], 1.1),
      wall([-DEPTH_FT, CHAMFER.side, 12.4, 18.3], wallZ, RED_BRICK, windows.map((x): Opening => [x - 1.35, x + 1.35, 13.75, 17.1]), 0.5),
      panel(CHAMFER.side, CHAMFER.side + 0.6, 11.8, 18.3, wallZ, RED_BRICK),
    );
    side.stone.push(crate(b, CHAMFER.side - 0.3, 0, 0.9, wallZ, wallZ + 0.14, 0xb9ae9c), crate(-39, a, 0, 0.9, wallZ, wallZ + 0.14, 0xb9ae9c), crate(-DEPTH_FT, -42.4, 0, 0.9, wallZ, wallZ + 0.14, 0xb9ae9c));
    timberWindow(side, [a, wallZ - 0.5], [b, wallZ - 0.5], { ...DRUGSTORE, panes: 2 }, detail);
    // 側面沒有棚子：一道白色的窗楣撐在托架上。
    side.trim.push(
      ...moulding([a - 0.5, b + 0.5], wallZ, IVORY, [[10.1, 10.5, 0.18], [10.95, 11.2, 0.75], [11.2, 11.38, 0.95]]),
      slab(a - 0.4, b + 0.4, 10.5, 10.95, wallZ - 0.1, wallZ + 0.1, GREEN),
      corbels(spread(a, b, detail === 'low' ? 3 : 6), [10.42, 10.95], wallZ, 0.62, 0.34, IVORY),
    );
    for (const [index, x] of windows.entries()) {
      pharmacyWindow(side, x, index + 4, detail);
    }
    upstairsRoom(side, [-45.5, -8.2], [13.4, 17.6], wallZ - 1.4);
    pharmacyCornice(side, [-DEPTH_FT, CHAMFER.side - 0.4], detail);
    // 磚牆腰上的兩道凸線。
    side.brick.push(...moulding([-DEPTH_FT, CHAMFER.side], wallZ, RED_BRICK, [[12.3, 12.5, 0.1], [12.72, 12.9, 0.1]]));
    sodaMural(side, -34.2, -21.4, 1.9, 11.6, wallZ + 0.01, detail);
    // 樓上住家的門：門斗、燈、信箱與電表。
    timberDoor(side, -42, -39.4, 7, wallZ - 0.8, 0x6b3228, -39.7, detail);
    side.trim.push(post(-42.4, -42, 0, 8.5, wallZ - 1, wallZ - 0.6, IVORY), post(-39.4, -39, 0, 8.5, wallZ - 1, wallZ - 0.6, IVORY), rail(-42, -39.4, 7, 7.3, wallZ - 1, wallZ - 0.6, IVORY), slab(-42.7, -38.7, 8.4, 8.75, wallZ - 0.1, wallZ + 0.5, IVORY));
    side.glass.push(panel(-42, -39.4, 7.3, 8.5, wallZ - 0.8, 0xffffff));
    side.metal.push(slab(-38.3, -37.5, 4.2, 5.3, wallZ, wallZ + 0.35, 0x3a3f3c), slab(-38.2, -37.6, 4.95, 5.02, wallZ + 0.35, wallZ + 0.39, 0xb9b3a4));
    wallLantern(side, -37.9, 6.6, wallZ, lampsLit, detail);
    downspout(side, -35.6, wallZ, 18, shade(GREEN, 0.9), detail);
    electricalBox(side, -44.6, 4.4, wallZ, 12);
    hoseBib(side, -20.1, wallZ);
    louver(side, -37.6, 9.6, wallZ, 1.8, 1.2, 0xb8ac98, detail);
    weather(side, detail, [-27, 34, 18, 12, 1.5, wallZ, 61], [-28, 13, 1, 6, 0.9, wallZ + 0.16, 62]);
  });
  downspout(parts, -72.6, wallZ, 18, shade(GREEN, 0.9), detail);
  weather(parts, detail, [-87, 26, 18, 10, 1.4, wallZ, 63], [-86.5, 1.4, 11.2, 3, 5, wallZ, 64]);
}

// ── 唱片行 ───────────────────────────────────────────────────────────────

const TEAL_PANEL = 0x3f8f8a;
const ORANGE = 0xd9582e;
const MUSTARD = 0xe2a83a;
const CHARCOAL = 0x2a2b2d;
const CANOPY_WHITE = 0xf3ead6;
export const RECORD_WINDOW = [-63.6, -47.3] as const satisfies Span;
export const RECORD_SMALL_WINDOW = [-40.9, -34.9] as const satisfies Span;

/** 貼面的薄石板：一皮高矮不同，每一塊長短、深淺、凸出多少都不同。 */
function ledgestone([x0, x1]: Span, y0: number, y1: number, z: number, detail: VehicleDetail, rng: Rng): BufferGeometry[] {
  const low = detail === 'low';
  const tones = [0xbda685, 0xad9775, 0xc9b592, 0x9f8a6c, 0xae8a62, 0x937f66];
  const parts = [post(x0, x1, y0, y1, z - 0.9, z, 0x4c443b)];
  for (let y = y0; y < y1 - 0.05; ) {
    const tall = Math.min((low ? 0.7 : 0.34) + (low ? 0.4 : 0.26) * rng(), y1 - y);
    for (let x = x0; x < x1 - 0.05; ) {
      const rest = x1 - x;
      const wide = rest < 2 ? rest : Math.min((low ? 2.4 : 0.9) + 1.7 * rng(), rest);
      const out = 0.05 + 0.13 * rng();
      const stone = block(x + 0.015, x + wide - 0.015, y + 0.015, y + tall - 0.015, z, z + out, shade(tones[Math.floor(rng() * tones.length)] ?? 0xb9a58a, 0.92 + 0.16 * rng()));
      parts.push(low ? only(stone, 'front') : only(stone, 'front', 'up', ...(x === x0 ? (['left'] as const) : []), ...(wide === rest ? (['right'] as const) : [])));
      x += wide;
    }
    y += tall;
  }
  return parts;
}

/** 折成一道一道的薄板雨遮：上面白、底下橘，前緣露出鋸齒的斷面。 */
function zigzagCanopy(parts: Parts, [x0, x1]: Span, wallZ: number, frontZ: number): void {
  const [valley, ridge, thick] = [10.05, 11.1, 0.24];
  const xs = spread(x0, x1, 18);
  const at = (index: number, z: number, drop = 0): Vector3 => new Vector3(xs[index] ?? x1, (index % 2 === 0 ? valley : ridge) - drop, z);
  const [faces, colors]: [Vector3[][], number[]] = [[], []];
  for (let index = 0; index + 1 < xs.length; index += 1) {
    const next = index + 1;
    faces.push(
      [at(index, frontZ), at(next, frontZ), at(next, wallZ), at(index, wallZ)],
      [at(index, wallZ, thick), at(next, wallZ, thick), at(next, frontZ, thick), at(index, frontZ, thick)],
      [at(index, frontZ + 0.02, thick), at(next, frontZ + 0.02, thick), at(next, frontZ + 0.02), at(index, frontZ + 0.02)],
    );
    colors.push(shade(CANOPY_WHITE, index % 2 === 0 ? 0.94 : 1), shade(ORANGE, index % 2 === 0 ? 0.86 : 1), CANOPY_WHITE);
  }
  const last = xs.length - 1;
  faces.push([at(0, wallZ, thick), at(0, frontZ, thick), at(0, frontZ), at(0, wallZ)], [at(last, frontZ, thick), at(last, wallZ, thick), at(last, wallZ), at(last, frontZ)]);
  colors.push(CANOPY_WHITE, CANOPY_WHITE);
  parts.trim.push(polygons(faces, colors));
}

/** 上緣往外傾的大玻璃：從這個角度照到的是路面，不是天空，店裡才看得清楚。 */
function slantedWindow(parts: Parts, [x0, x1]: Span, panes: number, detail: VehicleDetail): void {
  const [low, high, back, front] = [2.05, 9.8, -2.35, -1.05];
  const steel = 0xb4b0a5;
  parts.glass.push(polygons([[new Vector3(x0, low, back), new Vector3(x1, low, back), new Vector3(x1, high, front), new Vector3(x0, high, front)]], 0xffffff));
  const shown = detail === 'low' ? (['up'] as const) : (['up', 'left', 'right'] as const);
  for (const x of spread(x0 + 0.08, x1 - 0.08, panes)) {
    // bar 的 up 是朝外的那一面：斜桿的本地 y 往 +Z 倒。
    parts.trim.push(only(bar([x, high, front], [x, low, back], 0.17, steel), ...shown));
  }
  parts.trim.push(rail(x0, x1, low - 0.15, low + 0.08, back - 0.25, back + 0.2, steel), rail(x0, x1, high - 0.1, high + 0.12, front - 0.3, front + 0.14, steel));
}

/** 掛在石牆外的大唱片：黑膠上一圈一圈的紋路、橘色的圓標，兩面都看得到。 */
function recordSign(parts: Parts, x: number, y: number, z: number, detail: VehicleDetail): void {
  const segments = detail === 'low' ? 14 : 26;
  const [radius, half] = [2.05, 0.09];
  const bands = detail === 'low' ? ([[2.05, 0x17181a], [0.76, ORANGE], [0.12, CHARCOAL]] as const) : ([[2.05, 0x141517], [1.92, 0x2f3134], [1.5, 0x17181a], [1.42, 0x34363a], [0.88, 0x141517], [0.76, ORANGE], [0.54, 0xf0dcb0], [0.48, ORANGE], [0.12, CHARCOAL]] as const);
  const [faces, colors]: [Vector3[][], number[]] = [[], []];
  for (const side of [-1, 1]) {
    for (const [index, [reach, color]] of bands.entries()) {
      faces.push(spread(0, Math.PI * 2, segments).slice(0, -1).map((angle) => new Vector3(x + side * (half + index * 0.006), y + Math.sin(angle) * reach, z - side * Math.cos(angle) * reach)));
      colors.push(color);
    }
  }
  const rim = spread(0, Math.PI * 2, segments);
  for (const [index, angle] of rim.slice(0, -1).entries()) {
    const next = rim[index + 1] ?? angle;
    const at = (turn: number, dx: number): Vector3 => new Vector3(x + dx, y + Math.sin(turn) * radius, z + Math.cos(turn) * radius);
    faces.push([at(angle, half), at(next, half), at(next, -half), at(angle, -half)]);
    colors.push(0x3a3c40);
  }
  parts.enamel.push(polygons(faces, colors));
}

/** 唱片行：石板貼的高牆、往外斜的大玻璃、鋸齒雨遮、一個字母一塊顏色的招牌。 */
export function records(parts: Parts, detail: VehicleDetail): void {
  const rng = createRng(0x33a7);
  const low = detail === 'low';
  const { x0, x1, top, deck } = SHOPS.records;
  const wallZ = -0.85;
  const pylon: Span = [x0 + 0.02, -64.4];
  shell(parts, parts.stucco, { x0, x1, back: -DEPTH_FT, front: wallZ, base: 12, top, deck, color: 0xb9ae98, cap: { height: 0.24, out: 0.16, color: 0xc9c5b8 } });

  // 雨遮以上：琺瑯鋼板，一片一片的縫，深淺略有不同。
  parts.stucco.push(panel(x0, x1, 9.6, 14.8, wallZ - 0.06, 0x2c3d3c), post(RECORD_SMALL_WINDOW[1], x1, 0, 9.75, -2.7, wallZ, 0xb9ae98));
  for (const [index, x] of spread(-64.4, x1 - 0.02, low ? 5 : 10).slice(0, -1).entries()) {
    const wide = (x1 + 64.4) / (low ? 5 : 10);
    for (const [y0, y1] of low ? [[9.7, 14.76]] : [[9.7, 11.5], [11.54, 14.76]]) {
      parts.enamel.push(thin(detail, slab, x + 0.03, x + wide - 0.03, y0 ?? 0, y1 ?? 0, wallZ - 0.06, wallZ, shade(TEAL_PANEL, 0.95 + 0.1 * rng() - 0.03 * (index % 2))));
    }
  }
  zigzagCanopy(parts, [-64.4, -34.15], wallZ, 2.5);

  // 招牌：每個字母一塊方板，高低錯開。
  const letters = [...signText('post_office', 'SPINDLE RECORDS')];
  const [tile, gap] = [1.8, 0.13];
  const total = (letters.length - 1) * (tile + gap) + 0.75;
  let pen = (-64.4 + x1) / 2 - total / 2;
  const boards = [[ORANGE, CANOPY_WHITE], [CANOPY_WHITE, CHARCOAL], [CHARCOAL, MUSTARD], [MUSTARD, CHARCOAL]] as const;
  for (const [index, letter] of letters.entries()) {
    if (letter === ' ') {
      pen += 0.75;
      continue;
    }
    const [board, ink] = boards[(index * 3) % 4] ?? boards[0];
    const y = 12.02 + (index % 2) * 0.42;
    parts.enamel.push(slab(pen, pen + tile, y, y + tile, wallZ + 0.12, wallZ + 0.34, board));
    parts.letters.push(lettering(letter, { x: pen + tile / 2, y: y + 0.27, z: wallZ + 0.35, height: 1.26, depth: 0.12, color: ink }, detail));
    pen += tile + gap;
  }

  // 石牆與掛在外面的大唱片。
  parts.stone.push(...ledgestone(pylon, 0, 18.3, -0.3, detail, rng));
  parts.trim.push(slab(pylon[0], pylon[1] + 0.12, 18.3, 18.55, -1.6, 0.06, CANOPY_WHITE), only(block(...pylon, 12, 18.3, -3.4, -1.2, 0x8d8372), 'left', 'right', 'back'));
  const [signX, signY, signZ] = [-67.9, 14.9, 2.45];
  recordSign(parts, signX, signY, signZ, detail);
  for (const y of [signY - 1, signY + 1]) {
    parts.trim.push(only(bar([signX, y, -0.3], [signX, y, signZ - Math.sqrt(2.05 ** 2 - 1)], 0.16, CANOPY_WHITE), 'left', 'right', 'up', 'down'));
  }

  // 窗前的石砌花槽，種著劍葉的植物。
  const [plant0, plant1] = [-63.7, -47.9];
  parts.stone.push(...ledgestone([plant0, plant1], 0, 1.75, 0.35, detail, rng));
  parts.trim.push(only(block(plant0 - 0.06, plant1 + 0.06, 1.75, 1.92, -2.3, 0.62, 0xd6cbb4), 'front', 'up', 'left', 'right'));
  parts.stone.push(only(block(plant0 + 0.3, plant1 - 0.3, 1.9, 1.95, -1.35, 0.25, 0x3a2f24), 'up'));
  for (const [index, x] of spread(plant0 + 1.5, plant1 - 1.5, 4).entries()) {
    agave(parts, [x, 1.92, -0.52], index % 2 === 0 ? 1.12 : 0.82, index % 2 === 0 ? 0x8fae8c : 0x6f9658, detail, rng);
  }
  for (const [index, x] of spread(plant0 + 3.1, plant1 - 3.1, 3).entries()) {
    flowerBush(parts, { at: [x, 2.05, -0.45], radii: [0.95, 0.42, 0.6], leaf: 0x7f9a5c, petals: index % 2 === 0 ? [0xe08a3a, 0xe9b04a] : [], heads: 8, size: 0.1, cards: 14 }, detail, rng);
  }

  // 大玻璃；門在兩片轉進去的玻璃中間。
  slantedWindow(parts, RECORD_WINDOW, 5, detail);
  slantedWindow(parts, RECORD_SMALL_WINDOW, 2, detail);
  // 斜玻璃的兩端：靠牆的是直的側板，靠門的是一片三角形的玻璃。
  parts.enamel.push(post(pylon[1], RECORD_WINDOW[0], 0, 9.75, -2.7, wallZ - 0.02, shade(TEAL_PANEL, 0.7)));
  const cheek = [[2.94, -2.2], [9.8, -2.2], [9.8, -1.05]].map(([y = 0, z = 0]) => new Vector3(RECORD_WINDOW[1], y, z));
  parts.glass.push(polygons([cheek], 0xffffff), polygons([cheek.map(({ y, z }) => new Vector3(RECORD_SMALL_WINDOW[0], y, z)).reverse()], 0xffffff));
  const [door0, door1, doorZ, headY] = [-45.9, -42.4, -3.1, 9.7];
  parts.stone.push(rail(...RECORD_SMALL_WINDOW, 0, 1.9, -2.5, -2, 0x8d8372), rail(...RECORD_WINDOW, 0, 1.9, -2.5, -2.3, 0x8d8372));
  parts.trim.push(only(block(RECORD_WINDOW[1], RECORD_SMALL_WINDOW[0], headY, headY + 0.1, doorZ - 0.3, wallZ, CANOPY_WHITE), 'down'), rail(RECORD_WINDOW[1], RECORD_SMALL_WINDOW[0], headY - 0.1, headY + 0.35, wallZ - 0.2, wallZ + 0.02, CANOPY_WHITE));
  const steel = 0xb4b0a5;
  for (const [from, to] of [[[RECORD_WINDOW[1], -2.2], [door0, doorZ]], [[door1, doorZ], [RECORD_SMALL_WINDOW[0], -2.2]]] as const) {
    const local = createParts();
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
    local.glass.push(panel(0, length, 0.3, headY, 0, 0xffffff));
    local.trim.push(rail(0, length, 0, 0.3, -0.1, 0.1, steel), ...[0, length - 0.16].map((x) => post(x, x + 0.16, 0, headY, -0.12, 0.12, steel)));
    place(parts, local, from, to);
  }
  for (const x of [RECORD_WINDOW[1] - 0.05, RECORD_SMALL_WINDOW[0] + 0.05]) {
    parts.trim.push(tube(0.15, 0.15, 9.9, x, 0, -1, CHARCOAL, low ? 5 : 9));
  }
  // 玻璃門：上面一格氣窗、一根斜的長把手。
  parts.glass.push(panel(door0, door1, 0, headY, doorZ, 0xffffff));
  parts.trim.push(
    ...[door0, door1 - 0.24].map((x) => post(x, x + 0.24, 0, headY, doorZ - 0.1, doorZ + 0.1, steel)),
    ...[0, 7.2, headY - 0.24].map((y, index) => rail(door0, door1, y, y + (index === 0 ? 0.7 : 0.24), doorZ - 0.1, doorZ + 0.09, steel)),
  );
  parts.steel.push(
    slab(door0 + 0.42, door0 + 0.54, 2.7, 4.9, doorZ + 0.24, doorZ + 0.34, 0xe2dfd6),
    ...[2.95, 4.55].map((y) => slab(door0 + 0.44, door0 + 0.52, y, y + 0.09, doorZ + 0.06, doorZ + 0.26, 0xcfcbc0)),
  );
  addressPlate(parts, 171, -44.15, 8, doorZ + 0.06);
  // 門玻璃上貼的傳單：只有色塊，沒有字。
  if (!low) {
    const flyers = [[-44, 5.6, 0xe9dcc0, 0xb0452f], [-43.35, 5.25, 0xe2a83a, 0x2a2b2d], [-43.95, 4.4, 0xd98a90, 0x2a5566]] as const;
    parts.matte.push(polygons(flyers.flatMap(([x, y]) => [quad(x, x + 0.6, y, y + 0.82, doorZ + 0.02), quad(x + 0.08, x + 0.52, y + 0.4, y + 0.74, doorZ + 0.03)]), flyers.flatMap(([, , paper, ink]) => [paper, ink])));
  }
  weather(parts, detail, [-49, 27, 9.7, 6, 0.4, wallZ + 0.01, 71], [-55.6, 15, 1.75, 9, 1.2, 0.5, 72], [-68, 6, 18.2, 6, 3.2, -0.12, 73]);
}

// ── 麵包店 ───────────────────────────────────────────────────────────────

const CREAM_STUCCO = 0xf2e3c3;
const CLAY = 0xb9603f;
const WALNUT = 0x5d3a26;
const COBALT = 0x2f5b93;
const SAFFRON = 0xe0a33c;
const BAKERY_Z = -1;
const BAKERY_CENTER = -15;
/** 三個拱：左右是櫥窗，中間是門。 */
export const BAKERY_BAYS = [[-31.6, -21.7], [-8.3, 1.6]] as const satisfies readonly Span[];
const BAKERY_DOOR: Span = [-19.8, -10.2];
const [SPRING, ARCH_TOP] = [8.5, 11.8];

/** 西班牙式的花磚：上下兩排藍邊，中間米白與花色交錯，花色的那幾塊中間一個菱形；low 是藍底上一排交錯的磚。 */
function talavera(parts: Parts, span: Span, y0: number, y1: number, z: number, detail: VehicleDetail): void {
  if (detail === 'low') {
    parts.enamel.push(panel(...span, y0, y1, z - 0.02, COBALT), tiles(span, [y0 + 0.6, y1 - 0.62], z, 1.1, (column) => (column % 2 === 0 ? 0xf0e6cf : SAFFRON)));
    return;
  }
  const size = 0.56;
  parts.enamel.push(tiles(span, [y0, y1], z, size, (column, row, _, rows) => (row === 0 || row === rows - 1 ? COBALT : (column + row) % 2 === 0 ? 0xf0e6cf : row % 4 < 2 ? SAFFRON : CLAY)));
  const [columns, rows] = [Math.max(1, Math.round((span[1] - span[0]) / size)), Math.round((y1 - y0) / size)];
  const [wide, tall] = [(span[1] - span[0]) / columns, (y1 - y0) / rows];
  const diamonds: Vector3[][] = [];
  const colors: number[] = [];
  for (let row = 1; row < rows - 1; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const [x, y, reach] = [span[0] + (column + 0.5) * wide, y0 + (row + 0.5) * tall, 0.36 * wide];
      diamonds.push([new Vector3(x - reach, y, z + 0.02), new Vector3(x, y - reach, z + 0.02), new Vector3(x + reach, y, z + 0.02), new Vector3(x, y + reach, z + 0.02)]);
      colors.push((column + row) % 2 === 0 ? COBALT : 0xf0e6cf);
    }
  }
  parts.enamel.push(polygons(diamonds, colors));
}

/** 女兒牆前面一截陶瓦的披簷：一條一條拱起的筒瓦，底下是木托架。 */
function tileVisor(parts: Parts, [x0, x1]: Span, detail: VehicleDetail, rng: Rng): void {
  const low = detail === 'low';
  const [top, eave] = [[17.15, BAKERY_Z + 0.05], [15.75, 1.05]] as const;
  const count = Math.round((x1 - x0) / (low ? 1.45 : 0.72));
  const pitch = (x1 - x0) / count;
  const [faces, colors]: [Vector3[][], number[]] = [[], []];
  const bulge = low ? ([[-0.5, 0], [0, 0.22], [0.5, 0]] as const) : ([[-0.5, 0], [-0.24, 0.24], [0.24, 0.24], [0.5, 0]] as const);
  for (let index = 0; index < count; index += 1) {
    const x = x0 + (index + 0.5) * pitch;
    // 上下兩片瓦：下面那片塞在上面那片底下，每片的深淺不同。
    const rows = low ? 1 : 3;
    for (let row = 0; row < rows; row += 1) {
      const [t0, t1] = [row / rows, (row + 1) / rows];
      const at = (across: number, up: number, t: number): Vector3 => new Vector3(x + across * pitch, top[0] + (eave[0] - top[0]) * t + up + 0.07 * (1 - row / rows), top[1] + (eave[1] - top[1]) * t);
      const tone = shade(CLAY, 0.84 + 0.36 * rng());
      for (const [side, [across, up]] of bulge.slice(0, -1).entries()) {
        const [nextAcross, nextUp] = bulge[side + 1] ?? [0, 0];
        faces.push([at(across, up, t1), at(nextAcross, nextUp, t1), at(nextAcross, nextUp, t0), at(across, up, t0)]);
        colors.push(tone);
      }
      faces.push(bulge.map(([across, up]) => at(across, up - 0.02, t1)));
      colors.push(row === rows - 1 ? 0x4a2a1c : shade(tone, 0.6));
      const mouth = faces[faces.length - 1];
      mouth?.reverse();
    }
  }
  parts.matte.push(polygons(faces, colors));
  parts.matte.push(
    only(block(x0, x1, eave[0] - 0.2, eave[0], BAKERY_Z, eave[1] - 0.1, WALNUT), 'down', 'front', 'left', 'right'),
    ...spread(x0 + 0.5, x1 - 0.5, low ? 2 : 4).map((x) => only(block(x - 0.17, x + 0.17, eave[0] - 0.62, eave[0] - 0.2, BAKERY_Z, eave[1] - 0.35, WALNUT), 'front', 'left', 'right', 'down')),
  );
  // 兩端的三角形封板。
  for (const [x, faceRight] of [[x0, false], [x1, true]] as const) {
    const side = [new Vector3(x, eave[0], BAKERY_Z), new Vector3(x, eave[0], eave[1] - 0.1), new Vector3(x, top[0], BAKERY_Z)];
    parts.matte.push(polygons([faceRight ? [...side].reverse() : side], WALNUT));
  }
}

/** 麵包店的招牌：一片又高又瘦的吐司，兩面都看得到。 */
function loafSign(parts: Parts, x: number, y: number, z: number, detail: VehicleDetail): void {
  const steps = detail === 'low' ? 3 : 8;
  const slice = (grow: number): Spot[] => [
    [-0.62 - grow, -2.75 - grow],
    [0.62 + grow, -2.75 - grow],
    [0.62 + grow, -0.85],
    ...spread(-0.5, Math.PI * 0.62, steps).map((angle): Spot => [0.4 + Math.cos(angle) * (0.42 + grow), -0.48 + Math.sin(angle) * (0.42 + grow)]),
    ...spread(Math.PI * 0.38, Math.PI + 0.5, steps).map((angle): Spot => [-0.4 + Math.cos(angle) * (0.42 + grow), -0.48 + Math.sin(angle) * (0.42 + grow)]),
    [-0.62 - grow, -0.85],
  ];
  const [crust, crumb] = [slice(0.14), slice(0)];
  const half = 0.14;
  const [faces, colors]: [Vector3[][], number[]] = [[], []];
  const center = new Vector3(x, y - 1.7, z);
  for (const side of [-1, 1]) {
    const at = ([u, v]: Spot, out: number): Vector3 => new Vector3(x + side * out, y + v, z - side * u);
    // 不是凸的形狀：從中間往外一片一片畫。
    for (const [outline, out, color] of [[crust, half, 0xa8622b], [crumb, half + 0.02, 0xf0d49a]] as const) {
      const hub = at([0, -1.7], out);
      for (const [index, point] of outline.entries()) {
        faces.push([hub, at(point, out), at(outline[(index + 1) % outline.length] ?? point, out)]);
        colors.push(color);
      }
    }
  }
  parts.matte.push(polygons(faces, colors));
  const rim = crust.map((point, index) => {
    const next = crust[(index + 1) % crust.length] ?? point;
    return [[point, half], [next, half], [next, -half], [point, -half]].map(([spot, out]) => {
      const [u, v] = spot as Spot;
      return new Vector3(x + (out as number), y + v, z - u);
    });
  });
  parts.matte.push(polygons(rim, 0x8d4d20, center));
  parts.metal.push(...[-0.4, 0.4].map((dz) => only(block(x - 0.02, x + 0.02, y - 0.12, y + 0.4, z + dz - 0.02, z + dz + 0.02, DARK_STEEL), 'front', 'left', 'right')));
}

/** 從大陶盆爬上牆角、往拱上蔓延的九重葛：兩根木質的莖，葉叢一團疊著一團。 */
function bougainvillea(parts: Parts, x: number, detail: VehicleDetail, rng: Rng): void {
  const segments = detail === 'low' ? 6 : 12;
  parts.matte.push(tube(0.78, 0.52, 1.35, x, 0, 0.35, CLAY, segments), tube(0.86, 0.84, 0.24, x, 1.2, 0.35, shade(CLAY, 1.12), segments), disc(0.76, x, 1.32, 0.35, 0x33271c, segments));
  const climb = [[-0.1, 1.3, 0.3], [-0.3, 3, -0.5], [-0.15, 5.4, -0.88], [0.1, 7.6, -0.88], [0.6, 9.3, -0.88], [2, 10.7, -0.9], [3.8, 11.7, -0.9], [5.4, 12.2, -0.9]] as const;
  parts.matte.push(...(detail === 'low' ? [0] : [0, 0.22]).map((aside) => pipe(climb.map(([dx, y, dz], index): Point => [x + dx + aside * (index % 2 === 0 ? 1 : -1), y, dz]), 0.06, 0x6b4c33, 4, 'open')));
  for (const [dx, y, dz, rx, ry, heads] of [
    [-0.05, 2.2, 0.15, 0.95, 0.95, 9],
    [-0.25, 3.4, -0.4, 0.72, 1, 8],
    [-0.15, 4.7, -0.72, 0.68, 1.1, 10],
    [0, 6, -0.76, 0.8, 1.1, 12],
    [0.1, 7.3, -0.76, 0.9, 1.1, 14],
    [0.4, 8.6, -0.76, 1.1, 1.1, 16],
    [1.1, 9.8, -0.78, 1.25, 0.95, 16],
    [2.3, 10.75, -0.8, 1.25, 0.85, 16],
    [3.6, 11.5, -0.82, 1.15, 0.7, 12],
    [4.9, 12.05, -0.84, 1, 0.5, 9],
  ] as const) {
    flowerBush(parts, { at: [x + dx, y, dz], radii: [rx, ry, 0.55], leaf: 0x4f7a3a, petals: [0xbb2f68, 0xd0487e, 0xa8285c], heads, size: 0.16, cards: 14 }, detail, rng);
  }
}

/** 陶盆裡修成一球的小樹。 */
function clayPot(parts: Parts, x: number, z: number, detail: VehicleDetail, rng: Rng): void {
  const segments = detail === 'low' ? 6 : 12;
  parts.matte.push(
    tube(0.62, 0.42, 1.15, x, 0, z, CLAY, segments),
    tube(0.7, 0.68, 0.22, x, 1.02, z, shade(CLAY, 1.12), segments),
    disc(0.62, x, 1.12, z, 0x33271c, segments),
    rod([x, 1.1, z], [x, 2.7, z], 0.07, 0.06, 0x6a5038, 5),
  );
  flowerBush(parts, { at: [x, 3.35, z], radii: [0.88, 0.86, 0.86], leaf: 0x5b7a3c, petals: [0xe59a2f], heads: 9, size: 0.12, cards: 18 }, detail, rng);
}

/** 麵包店：奶油色的粉牆、教堂式的山牆與陶瓦、三個大拱、花磚的牆腳、扇形垂邊的布棚。 */
export function bakery(parts: Parts, lampsLit: boolean, detail: VehicleDetail): void {
  const rng = createRng(0x70af);
  const low = detail === 'low';
  const { x0, x1, top, deck } = SHOPS.bakery;
  const wallZ = BAKERY_Z;
  const steps = low ? 6 : 16;
  shell(parts, parts.stucco, { x0, x1, back: -DEPTH_FT, front: wallZ - 0.35, base: 12, top: top - 0.4, deck, color: CREAM_STUCCO, cap: { height: 0.3, out: 0, color: CLAY } });

  // 山牆的曲線：一階一階捲上去；兩翼是平的，藏在披簷後面。
  const scroll: readonly Spot[] = low
    ? [[9, 17.3], [7.6, 18.4], [7.3, 19.5], [6.1, 19.6], [3.6, 21.2], [0, 21.7]]
    : [[9.4, 17.3], [8.8, 17.42], [8.2, 17.75], [7.7, 18.3], [7.4, 19], [7.3, 19.55], [6.4, 19.6], [6, 20.2], [5.1, 20.85], [3.7, 21.35], [1.9, 21.65], [0, 21.75]];
  const outline: Spot[] = [[x0, 17.3], ...scroll.map(([x, y]): Spot => [BAKERY_CENTER - x, y]), ...[...scroll].reverse().slice(1).map(([x, y]): Spot => [BAKERY_CENTER + x, y]), [x1, 17.3]];
  shapedParapet(parts, parts.stucco, outline, 15.5, wallZ, CREAM_STUCCO, { height: 0.32, out: 0.32, color: CLAY }, rng);

  const arches = [...BAKERY_BAYS, BAKERY_DOOR];
  parts.stucco.push(
    wall([x0, x1, 0, 15.5], wallZ, CREAM_STUCCO, arches.map(([a, b]): Opening => [a, b, 0, ARCH_TOP]), 1.35),
    ...arches.map((bay) => archHead(bay, SPRING, ARCH_TOP, wallZ, 1.35, CREAM_STUCCO, steps)),
  );
  // 拱的外緣一圈凸起的粉邊。
  parts.stucco.push(
    ...arches.map((bay) => {
      const [inner, outer] = [archPoints(bay, SPRING, ARCH_TOP - SPRING - 0.04, steps), archPoints([bay[0] - 0.42, bay[1] + 0.42], SPRING, ARCH_TOP - SPRING + 0.38, steps)];
      return polygons(between(inner, outer, wallZ + 0.09), shade(CREAM_STUCCO, 1.03));
    }),
    ...arches.flatMap(([a, b]) => [a - 0.5, b].map((x) => slab(x, x + 0.5, SPRING - 0.3, SPRING, wallZ, wallZ + 0.16, shade(CREAM_STUCCO, 0.96)))),
  );
  tileVisor(parts, [x0 + 0.1, BAKERY_CENTER - 8.6], detail, rng);
  tileVisor(parts, [BAKERY_CENTER + 8.6, x1 - 0.1], detail, rng);

  // 櫥窗：花磚的窗下牆、木窗、拱形的氣窗，起拱的地方掛布棚。
  for (const bay of BAKERY_BAYS) {
    const [a, b] = bay;
    talavera(parts, bay, 0.36, 2.2, wallZ - 0.3, detail);
    parts.stone.push(rail(a, b, 0, 0.36, wallZ - 1.3, wallZ - 0.24, 0x8d8577));
    parts.matte.push(rail(a, b, 2.2, 2.42, wallZ - 1.3, wallZ - 0.12, shade(WALNUT, 1.15)));
    timberFrames(parts, bay, wallZ - 1.2, detail);
    fanlight(parts, bay, SPRING, ARCH_TOP - SPRING - 0.1, wallZ - 1.2, WALNUT, detail);
    clothAwning(parts, { x0: a - 0.3, x1: b + 0.3, wall: [9.05, wallZ + 0.02], edge: [7.85, 1.75], valance: 0.42, stripe: 0.7, colors: [0xfbeccb, 0xc4653f], scalloped: true }, detail);
  }

  // 門：退進去的雙開木門與兩旁的小窗，上面同樣的拱窗。
  const [door0, door1] = BAKERY_DOOR;
  const doorZ = wallZ - 1.95;
  const middle = BAKERY_CENTER;
  parts.stucco.push(
    only(block(door0 - 0.1, door0, 0, SPRING, doorZ - 0.15, wallZ - 1.3, CREAM_STUCCO), 'right'),
    only(block(door1, door1 + 0.1, 0, SPRING, doorZ - 0.15, wallZ - 1.3, CREAM_STUCCO), 'left'),
  );
  parts.trim.push(
    ...[door0, door0 + 1.55, door1 - 1.8, door1 - 0.25].map((x) => post(x, x + 0.25, 0, SPRING, doorZ - 0.15, doorZ + 0.18, WALNUT)),
    rail(door0, door1, 7.5, 7.8, doorZ - 0.15, doorZ + 0.2, WALNUT),
  );
  for (const [a, b] of [[door0 + 0.25, door0 + 1.55], [door1 - 1.55, door1 - 0.25]] as const) {
    parts.glass.push(panel(a, b, 2.3, 7.5, doorZ, 0xffffff));
    parts.trim.push(rail(a, b, 0, 2.3, doorZ - 0.1, doorZ + 0.08, WALNUT));
  }
  parts.glass.push(panel(door0, door1, 7.8, SPRING, doorZ, 0xffffff));
  timberDoor(parts, door0 + 1.8, middle - 0.03, 7.5, doorZ, 0x3d6a86, middle - 0.24, detail);
  timberDoor(parts, middle + 0.03, door1 - 1.8, 7.5, doorZ, 0x3d6a86, middle + 0.24, detail);
  parts.matte.push(panel(middle - 0.08, middle + 0.08, 0, 7.5, doorZ - 0.06, 0x24404f));
  fanlight(parts, BAKERY_DOOR, SPRING, ARCH_TOP - SPRING - 0.1, doorZ, WALNUT, detail);
  parts.stucco.push(archHead(BAKERY_DOOR, SPRING, ARCH_TOP, wallZ - 1.3, 0.7, CREAM_STUCCO, steps));

  // 牆腳的花磚繞過每一根牆墩，比牆凸出一點。
  const over = 0.02;
  const piers: readonly Span[] = [[x0, BAKERY_BAYS[0][0] + over], [BAKERY_BAYS[0][1] - over, door0 + over], [door1 - over, BAKERY_BAYS[1][0] + over], [BAKERY_BAYS[1][1] - over, x1]];
  for (const span of piers) {
    talavera(parts, span, 0.36, 2.2, wallZ + 0.07, detail);
    parts.enamel.push(only(block(...span, 0.36, 2.2, wallZ - 0.4, wallZ + 0.06, COBALT), 'left', 'right', 'up'));
    parts.stone.push(crate(...span, 0, 0.36, wallZ - 0.4, wallZ + 0.13, 0x8d8577));
  }

  // 招牌兩行鐵字，上面一塊圓的花磚。
  const [first = '', second = ''] = signText('post_office', 'TALL LOAF BAKERY').split(/ (?=BAKERY)/);
  const iron = 0x4a2718;
  parts.letters.push(
    lettering(first, { x: BAKERY_CENTER, y: 15.75, z: wallZ + 0.1, height: 1.85, depth: 0.16, color: iron, tracking: 0.17 }, detail),
    lettering(second, { x: BAKERY_CENTER, y: 13.2, z: wallZ + 0.1, height: 1.85, depth: 0.16, color: iron, tracking: 0.36 }, detail),
  );
  const petals = low ? 8 : 16;
  const medal = (radius: number, out: number, color: number, sides = petals): void => {
    parts.enamel.push(polygons([spread(0, Math.PI * 2, sides).slice(0, -1).map((angle) => new Vector3(BAKERY_CENTER + Math.cos(angle) * radius, 19.65 + Math.sin(angle) * radius, wallZ + out))], color));
  };
  medal(1.02, 0.03, CLAY);
  medal(0.9, 0.05, 0xf0e6cf);
  for (let ray = 0; ray < 8; ray += 1) {
    const angle = (ray * Math.PI) / 4;
    const at = (turn: number, reach: number): Vector3 => new Vector3(BAKERY_CENTER + Math.cos(angle + turn) * reach, 19.65 + Math.sin(angle + turn) * reach, wallZ + 0.07);
    parts.enamel.push(polygons([[at(0, 0.2), at(-0.26, 0.56), at(0, 0.86), at(0.26, 0.56)]], ray % 2 === 0 ? COBALT : SAFFRON));
  }
  medal(0.24, 0.09, CLAY, 8);

  // 掛在最左邊的牆墩上：開車過來先看到它，又不會擋住山牆上的字。
  signArm(parts, x0 + 1.3, 14.72, wallZ, 3.1, detail);
  loafSign(parts, x0 + 1.3, 14.3, wallZ + 2.15, detail);
  bougainvillea(parts, x0 + 1.2, detail, rng);
  for (const x of [-20.75, -9.25]) {
    wallLantern(parts, x, 6.2, wallZ, lampsLit, detail);
  }
  clayPot(parts, -20.75, 0.45, detail, rng);
  clayPot(parts, -9.25, 0.45, detail, rng);
  addressPlate(parts, 147, -9.25, 5, wallZ);
  downspout(parts, x1 - 0.55, wallZ, 14.9, 0x6b4a38, detail);
  weather(
    parts,
    detail,
    [-29, 9, 15.6, 6, 2.4, wallZ, 81],
    [-1, 9, 15.6, 5, 2, wallZ, 82],
    ...([[-7, 19.3, 1.9], [6.9, 19.3, 1.6], [-4.3, 20.9, 1.5], [3.6, 21.2, 1.8]] as const).map(([dx, y, reach], index) => [BAKERY_CENTER + dx, 0.6, y, 2, reach, wallZ, 830 + index] as const),
    [-15, 36, 2.6, 14, 0.5, wallZ + 0.1, 84],
  );
}

/** 拱窗下面方的那一段：外框、兩根直梃、一道橫檔。 */
function timberFrames(parts: Parts, [a, b]: Span, z: number, detail: VehicleDetail): void {
  const xs = spread(a + 0.12, b - 0.12, 3);
  parts.glass.push(panel(a, b, 2.42, SPRING, z, 0xffffff));
  parts.trim.push(
    ...xs.map((x) => thin(detail, post, x - 0.12, x + 0.12, 2.42, SPRING, z - 0.15, z + 0.18, WALNUT)),
    thin(detail, rail, a, b, 2.42, 2.66, z - 0.15, z + 0.16, WALNUT),
  );
}
