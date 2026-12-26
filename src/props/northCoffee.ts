// 2-1 西端街角的咖啡店：紅磚的一層樓房，街角切掉、一根鑄鐵柱撐著，門斜斜開在裡面；深綠色的木造店面、綠白條紋布棚。
// 面向橫街的西牆有一扇轉過來的大櫥窗，與一幅褪色的老牆畫（睡著漂在水上的海獺）。店內在 northShopRooms.ts。單位是英尺。
import { Vector3 } from 'three';
import { createRng } from '../core/rng';
import { signText } from '../level/environmentSigns';
import type { VehicleDetail } from '../render/quality';
import { circle, molding, painted, relief, roofing, rooftopUnit, shopWindow, upperWindow, type ShopWindow } from './northKit';
import { coffeeRoom } from './northShopRooms';
import { bar, block, cylinder, only } from './partShapes';
import { bistroTable, place, post, rail, sash, slab, spread, stripedAwning, thin, timberDoor, type Spot } from './plazaStores';
import {
  addressPlate,
  createParts,
  downspout,
  electricalBox,
  louver,
  panel,
  pottedShrub,
  roofVent,
  shell,
  signBoard,
  skylight,
  stain,
  tube,
  wall,
  type BuildingOptions,
  type Opening,
  type Parts,
} from './storefrontKit';
import { polygons, shade } from './victorianHouse';

/** 西牆比基地的邊往裡 0.55 ft，簷口、窗台與落水管才有地方。 */
const [X0, X1, BACK, TOP, DECK] = [-107.45, -80, -46, 17, 14.2];
const FACE_Z = -0.35;
const BRICK = 0xbd8b6b;
const PAINT = 0x2c4a3c;
const CREAM = 0xeee4cc;
/** 街角切掉的那一塊：正面到 x、側面到 z；上緣是鑄鐵樑。 */
const NOTCH = { x: -101.2, z: -6.6 } as const;
const BEAM = 10.4;
const GLASS: ShopWindow = { paint: PAINT, sill: 2.3, bar: 8, top: BEAM, panes: 3, lights: 6 };
const WINDOWS = [[-99.9, -91.3], [-90.1, -81.5]] as const;
/** 西牆的大櫥窗與小窗（z）。 */
const SIDE_WINDOW = [-16.6, -8] as const;
const SMALL_WINDOW = [-42.6, -40.2, 6.2, 9.4] as const;

const oval = ([cx, cy]: Spot, rx: number, ry: number, turn: number, sides: number): Spot[] =>
  circle(1, sides).map(([x, y]): Spot => [cx + x * rx * Math.cos(turn) - y * ry * Math.sin(turn), cy + x * rx * Math.sin(turn) + y * ry * Math.cos(turn)]);

/** 沿著一條線，每兩點做一片。 */
const strips = (line: readonly Spot[], piece: (from: Spot, to: Spot) => Spot[]): Spot[][] => line.slice(0, -1).map((from, index) => piece(from, line[index + 1] ?? from));

/** 西牆上褪色的老牆畫：月夜裡仰躺在水上睡著的海獺，肚子上抱著一杯咖啡。x 沿著牆（0 是最裡面）。 */
function mural(parts: Parts, z: number, detail: VehicleDetail): void {
  const rng = createRng(0x07e2);
  const [x0, x1, y0, y1] = [6.4, 27.6, 2.2, 13];
  const sides = detail === 'low' ? 8 : 20;
  const paint = (color: number, cover: number, ...faces: readonly (readonly Spot[])[]): void => {
    parts.stains.push(painted(faces, z, color, cover));
  };
  const box = (a: number, b: number, c: number, d: number): Spot[] => [[a, c], [b, c], [b, d], [a, d]];
  // 底色一塊一塊褪得不一樣，靠牆腳的掉得最多。
  const [columns, rows] = detail === 'low' ? [5, 3] : [14, 8];
  const [xs, ys] = [spread(x0, x1, columns), spread(y0, y1, rows)];
  for (const [row, low] of ys.slice(0, -1).entries()) {
    for (const [column, left] of xs.slice(0, -1).entries()) {
      const worn = row === 0 ? 0.24 : 0.46;
      paint(low < 5.6 ? 0x4f7f82 : 0x40596e, worn + 0.24 * rng(), box(left, xs[column + 1] ?? left, low, ys[row + 1] ?? low));
    }
  }
  paint(CREAM, 0.5, box(x0, x1, y1 - 0.24, y1), box(x0, x1, y0, y0 + 0.24), box(x0, x0 + 0.24, y0 + 0.24, y1 - 0.24), box(x1 - 0.24, x1, y0 + 0.24, y1 - 0.24));
  // 彎月與星星。
  const moon = spread(-1.9, 1.9, detail === 'low' ? 5 : 12).map((angle): readonly [Spot, Spot] => [
    [9.9 + Math.cos(angle) * 1.25, 10.7 + Math.sin(angle) * 1.25],
    [9.55 + Math.cos(angle) * 0.95, 10.7 + Math.sin(angle) * 1.18],
  ]);
  paint(0xe9d9a4, 0.62, ...moon.slice(0, -1).map(([a, b], index): Spot[] => [b, a, ...(moon[index + 1] ?? [a, b])]));
  paint(0xe9d9a4, 0.5, ...([[13.2, 11.6], [16.4, 10.6], [19.4, 11.9], [24.8, 11.4], [12.4, 9.4]] as const).map(([x, y]): Spot[] => [[x - 0.17, y], [x, y - 0.26], [x + 0.17, y], [x, y + 0.26]]));
  // 海獺：尾巴、後腳、身體、肚子、頭、耳朵、口鼻。
  const [fur, pale] = [0x6f4a30, 0xcfae80];
  paint(fur, 0.72, [[7.6, 5.5], [11.2, 5.2], [11.2, 6.7]], oval([10.9, 7.4], 1.05, 0.42, 2.2, sides), oval([12.2, 7.6], 1.05, 0.42, 1.9, sides), oval([16.3, 6.4], 5.4, 1.55, 0.06, sides));
  paint(fur, 0.74, oval([21.9, 7.7], 1.75, 1.32, 0, sides), oval([20.42, 8.5], 0.27, 0.24, 0, 8), oval([23.38, 8.5], 0.27, 0.24, 0, 8));
  paint(pale, 0.66, oval([16.6, 6.9], 3.9, 0.86, 0.06, sides), oval([21.9, 7.42], 1.4, 0.98, 0, sides));
  paint(CREAM, 0.6, oval([21.55, 7.08], 0.5, 0.4, 0, 10), oval([22.25, 7.08], 0.5, 0.4, 0, 10));
  paint(0x2a1d17, 0.8, oval([21.9, 7.42], 0.32, 0.22, 0, 8), ...[-0.82, 0.82].map((dx) => box(21.9 + dx - 0.3, 21.9 + dx + 0.3, 7.86, 7.97)));
  // 兩邊各兩根鬍鬚。
  paint(0x2a1d17, 0.5, ...[19.95, 22.62].flatMap((left) => [7.02, 7.18].map((y) => box(left, left + 1.23, y, y + 0.05))));
  // 杯子、把手與三縷熱氣，兩隻手抱著。
  paint(CREAM, 0.76, [[15.7, 7.5], [17.5, 7.5], [17.75, 9.2], [15.45, 9.2]], [[17.7, 8.1], [18.3, 8.1], [18.3, 8.8], [17.8, 8.8]]);
  paint(fur, 0.74, oval([15.4, 8], 0.72, 0.36, -0.5, sides), oval([17.9, 7.9], 0.72, 0.36, 0.5, sides));
  const steps = spread(0, 1, detail === 'low' ? 4 : 9);
  for (const dx of [-0.55, 0.05, 0.65]) {
    const curl = steps.map((t): Spot => [16.6 + dx + 0.13 * Math.sin(t * 7), 9.6 + t * (1.5 - 0.6 * Math.abs(dx - 0.05))]);
    paint(CREAM, 0.42, ...strips(curl, ([x, y], [nextX, nextY]) => [[x - 0.09, y], [x + 0.09, y], [nextX + 0.09, nextY], [nextX - 0.09, nextY]]));
  }
  // 水面：兩條波浪蓋住身體的下半。
  for (const [level, color, cover] of [[5.75, 0x7fb0a8, 0.5], [4.5, 0x3f6f78, 0.45]] as const) {
    const crest = spread(x0 + 0.24, x1 - 0.24, detail === 'low' ? 10 : 34).map((x): Spot => [x, level + 0.2 * Math.sin(x * 1.75 + level)]);
    paint(color, cover, ...strips(crest, ([x, y], [nextX, nextY]) => [[x, y - 0.95], [nextX, nextY - 0.95], [nextX, nextY], [x, y]]));
  }
}

/** 西牆：局部座標 x 從最裡面（z = −46）往街角，z = 0 是基地的邊。 */
function sideWall(parts: Parts, detail: VehicleDetail): void {
  const local = createParts();
  const wallZ = -(X0 + 108);
  const at = (z: number): number => z - BACK;
  const notch = at(NOTCH.z);
  const [a, b] = [at(SIDE_WINDOW[0]), at(SIDE_WINDOW[1])];
  const [s0, s1, sill, head] = [at(SMALL_WINDOW[0]), at(SMALL_WINDOW[1]), SMALL_WINDOW[2], SMALL_WINDOW[3]];
  local.brick.push(wall([0, notch, 0, BEAM], wallZ, BRICK, [[a, b, 0, BEAM], [s0, s1, sill, head]], 0.9), wall([0, at(FACE_Z), BEAM, 14.4], wallZ, BRICK));
  local.stone.push(
    thin(detail, rail, 0, a, 0, 0.55, wallZ, wallZ + 0.12, 0x8b867c),
    slab(s0 - 0.25, s1 + 0.25, sill - 0.3, sill, wallZ - 0.4, wallZ + 0.22, 0xb5ab98),
    slab(s0 - 0.35, s1 + 0.35, head, head + 0.5, wallZ - 0.4, wallZ + 0.06, 0xb5ab98),
  );
  upperWindow(local, [s0, s1, sill, head], wallZ - 0.4, { paint: CREAM, curtain: 0xd9cdb0, blind: 0.35 }, detail);
  mural(local, wallZ + 0.005, detail);
  downspout(local, 1.5, wallZ, 14.2, 0x6f6a60, detail);
  electricalBox(local, 28.6, 3.6, wallZ, 13.6);
  louver(local, 4.6, 11.2, wallZ, 1.8, 1.1, 0x8d8a80, detail);
  local.stains.push(stain(14, 24, 14.3, detail === 'low' ? 6 : 18, 4.5, wallZ, 811), stain((s0 + s1) / 2, 2.6, sill - 0.3, 4, 3, wallZ, 812));
  // 老磚牆的鐵拉桿：一顆一顆星形的鐵墊板。
  const star = Array.from({ length: 10 }, (_, index): Spot => {
    const [angle, reach] = [Math.PI / 2 + (index * Math.PI) / 5, index % 2 === 0 ? 0.42 : 0.18];
    return [Math.cos(angle) * reach, Math.sin(angle) * reach];
  });
  local.metal.push(...[4, 13, 22, 31, 40].map((x) => relief(detail === 'low' ? circle(0.34, 4) : star, [x, 13.7], wallZ + 0.02, 0.14, 0x4a3a32)));
  place(parts, local, [-108, BACK], [-108, 0]);
  shopWindow(parts, [X0 + 0.22, SIDE_WINDOW[0]], [X0 + 0.22, SIDE_WINDOW[1]], GLASS, detail);
}

/** 街角的入口：斜的木門與兩旁的窄窗、小磚拼的地、天花板，與撐著牆角的鑄鐵柱。 */
function cornerEntrance(parts: Parts, detail: VehicleDetail): void {
  const [from, to]: [Spot, Spot] = [[X0 + 0.45, NOTCH.z], [NOTCH.x, FACE_Z - 0.4]];
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const middle = long / 2;
  const local = createParts();
  const doorTop = 7.7;
  const jambs = [[0, 0.5], [middle - 2.05, middle - 1.8], [middle + 1.8, middle + 2.05], [long - 0.5, long]] as const;
  local.matte.push(
    ...jambs.map(([a, b]) => post(a, b, 0, BEAM, -0.35, 0.06, PAINT)),
    slab(0.5, long - 0.5, doorTop, doorTop + 0.34, -0.4, 0.12, PAINT),
    only(block(0.5, long - 0.5, BEAM - 0.12, BEAM + 0.1, -0.35, 0.03, PAINT), 'front', 'down'),
  );
  timberDoor(local, middle - 1.8, middle + 1.8, doorTop, -0.16, PAINT, middle + 1.35, detail);
  for (const [a, b] of [[0.5, middle - 2.05], [middle + 2.05, long - 0.5]] as const) {
    local.matte.push(thin(detail, rail, a, b, 0.05, 2.3, -0.35, -0.05, shade(PAINT, 0.9)), thin(detail, slab, a + 0.2, b - 0.2, 0.5, 1.9, -0.05, 0.02, shade(PAINT, 1.1)));
    sash(local, -0.2, [a + 0.06, b - 0.06], [2.36, doorTop - 0.05], PAINT, 0.12, 0.2, detail);
  }
  sash(local, -0.2, spread(0.56, long - 0.56, 4), [doorTop + 0.38, BEAM - 0.05], PAINT, 0.12, 0.2, detail);
  place(parts, local, from, to);

  // 地上的小磚：黑白斜格，外圈一道深色的邊。
  const inside = (x: number, z: number): boolean => (x - X0) / (NOTCH.x - X0) + z / NOTCH.z < 0.93;
  parts.brick.push(panel(X0, X0 + 0.7, 0, BEAM + 0.05, NOTCH.z, BRICK));
  const [corner, right, far] = [new Vector3(X0 + 0.05, 0.05, FACE_Z), new Vector3(NOTCH.x, 0.05, FACE_Z), new Vector3(X0 + 0.05, 0.05, NOTCH.z)];
  parts.trim.push(polygons([[corner, right, new Vector3(to[0], 0.05, to[1]), new Vector3(from[0], 0.05, from[1]), far]], 0x3a3f3c));
  const size = detail === 'low' ? 0.8 : 0.56;
  const tiles: Vector3[][] = [];
  for (let x = X0 + 0.35; x < NOTCH.x; x += size) {
    for (let z = FACE_Z - 0.3; z > NOTCH.z; z -= size) {
      const odd = (Math.round((x - X0) / size) + Math.round(z / size)) % 2 === 0;
      if (odd && inside(x + size, z - size)) {
        tiles.push([new Vector3(x, 0.07, z), new Vector3(x + size, 0.07, z), new Vector3(x + size, 0.07, z - size), new Vector3(x, 0.07, z - size)]);
      }
    }
  }
  parts.trim.push(polygons(tiles, 0xcfc7b2));
  // 天花板與它上面的牆。
  const y = BEAM + 0.02;
  parts.matte.push(polygons([[new Vector3(X0, y, FACE_Z), new Vector3(X0, y, NOTCH.z), new Vector3(from[0], y, from[1]), new Vector3(to[0], y, to[1]), new Vector3(NOTCH.x, y, FACE_Z)]], 0xd8ceb4));
  // 鑄鐵柱：柱礎、細長的柱身、柱頭。
  const [cx, cz, segments] = [X0 + 0.5, FACE_Z - 0.5, detail === 'low' ? 8 : 16];
  parts.trim.push(
    cylinder(0.5, 0.55, 0.4, cx, 0, cz, shade(PAINT, 0.85), segments),
    tube(0.36, 0.48, 0.5, cx, 0.4, cz, PAINT, segments),
    tube(0.27, 0.34, 8.3, cx, 0.9, cz, PAINT, segments),
    tube(0.36, 0.36, 0.16, cx, 9.1, cz, 0xb59555, segments),
    tube(0.62, 0.28, 0.75, cx, 9.3, cz, PAINT, segments),
    slab(cx - 0.6, cx + 0.45, 10.05, BEAM, cz - 0.6, cz + 0.45, PAINT),
  );
}

/** 正面：磚柱、兩面櫥窗、鑄鐵樑、店招與磚砌的簷口。 */
function front(parts: Parts, lampsLit: boolean, detail: VehicleDetail): void {
  const openings = WINDOWS.map(([a, b]): Opening => [a, b, 0, BEAM]);
  parts.brick.push(wall([NOTCH.x, X1, 0, BEAM], FACE_Z, BRICK, openings, 0.9), wall([X0, X1, BEAM, 14.4], FACE_Z, BRICK), post(NOTCH.x, NOTCH.x + 0.1, 0, BEAM + 0.05, FACE_Z - 0.5, FACE_Z - 0.01, BRICK));
  for (const [a, b] of WINDOWS) {
    shopWindow(parts, [a, FACE_Z - 0.22], [b, FACE_Z - 0.22], GLASS, detail);
  }
  parts.stone.push(...[[NOTCH.x, WINDOWS[0][0]], [WINDOWS[0][1], WINDOWS[1][0]], [WINDOWS[1][1], X1]].map(([a = 0, b = 0]) => slab(a, b, 0, 0.7, FACE_Z - 0.4, FACE_Z + 0.1, 0x8b867c)));
  // 鑄鐵樑與鉚釘花、一圈一圈往外挑的磚簷、石頭壓頂；都從西牆轉過來。
  const around: readonly Spot[] = [[X0, -17.4], [X0, FACE_Z], [X1, FACE_Z]];
  const eaves: readonly Spot[] = [[X0, BACK], [X0, FACE_Z], [X1, FACE_Z]];
  parts.trim.push(molding(around, [[0, BEAM], [0.1, BEAM], [0.1, BEAM + 0.1], [0.05, BEAM + 0.1], [0.05, 10.92], [0.14, 10.92], [0.14, 11.04], [0, 11.04]], PAINT));
  parts.trim.push(...spread(X0 + 1, X1 - 1, 7).map((x) => relief(circle(0.17, detail === 'low' ? 4 : 8), [x, 10.72], FACE_Z + 0.05, 0.09, shade(PAINT, 1.25))));
  parts.brick.push(molding(eaves, [[0, 14.4], [0.12, 14.4], [0.12, 14.72], [0, 14.72], [0, 15.75], [0.38, 15.75], [0.38, 16.2], [0.5, 16.2], [0.5, 16.62], [0, 16.62]], BRICK));
  const corbels = spread(X0 + 0.5, X1 - 0.5, detail === 'low' ? 14 : 29);
  parts.brick.push(...corbels.map((x) => thin(detail, slab, x - 0.2, x + 0.2, 15.2, 15.75, FACE_Z, FACE_Z + 0.24, BRICK)));
  if (detail === 'high') {
    parts.brick.push(...corbels.map((x) => slab(x - 0.2, x + 0.2, 14.98, 15.2, FACE_Z, FACE_Z + 0.13, BRICK)));
    const local = createParts();
    local.brick.push(...spread(0.6, 45, 47).map((x) => slab(x - 0.2, x + 0.2, 15.1, 15.75, 0, 0.24, BRICK)));
    place(parts, local, [X0, BACK], [X0, FACE_Z]);
  }
  parts.stone.push(molding(eaves, [[0, 16.6], [0.54, 16.6], [0.54, TOP], [-1.2, TOP]], 0xb7ad99));
  // 西牆有窗、街角是空的，殼只做樑以上；樑以下補東邊與背面。
  parts.brick.push(only(block(X0, X1, 0, BEAM, BACK, FACE_Z - 0.02, BRICK), 'right', 'back'));
  shell(parts, parts.brick, { x0: X0 + 0.01, x1: X1, back: BACK, front: FACE_Z, base: BEAM, top: TOP - 0.05, deck: DECK, color: BRICK, cap: { height: 0.3, out: 0, color: 0xb7ad99 } });
  signBoard(
    parts,
    {
      text: signText('post_office', 'SLEEPY OTTER COFFEE'),
      x0: -100.2, x1: -81.2, y0: 11.75, y1: 13.75, z: FACE_Z + 0.32,
      board: 0x24392f, frame: 0xb59555, color: 0xf0e2bd, letterFt: 1.12, lamps: detail === 'low' ? 3 : 4,
    },
    lampsLit,
    detail,
  );
  parts.stains.push(stain(-94, 26, 14.35, detail === 'low' ? 5 : 14, 2.4, FACE_Z, 640), stain(-86, 10, 16.55, 6, 1.2, FACE_Z + 0.5, 641));
}

/** A 字黑板：木框、粉筆畫的一杯咖啡與兩道線，沒有字。 */
function sandwichBoard(parts: Parts, x: number, z: number): void {
  const at = (u: number, v: number, out = 0): Vector3 => new Vector3(x + u, v * 0.98, z + 0.5 - v * 0.18 + out);
  const patch = (u0: number, u1: number, v0: number, v1: number, out: number): Vector3[] => [at(u0, v0, out), at(u1, v0, out), at(u1, v1, out), at(u0, v1, out)];
  const chalk = 0xd9d6c8;
  // 杯子、把手、杯子底下一條線；下面兩道、上面一道。
  const drawing: readonly (readonly [color: number, face: Vector3[]])[] = [
    [chalk, patch(-0.42, 0.34, 1.35, 1.44, 0.03)],
    [0xcfa06a, [at(-0.36, 1.5, 0.03), at(0.26, 1.5, 0.03), at(0.4, 2.1, 0.03), at(-0.5, 2.1, 0.03)]],
    [chalk, patch(0.4, 0.62, 1.66, 2, 0.03)],
    [chalk, patch(-0.6, 0.6, 0.95, 0.99, 0.03)],
    [chalk, patch(-0.4, 0.4, 0.7, 0.74, 0.03)],
    [chalk, patch(-0.6, 0.6, 2.85, 2.89, 0.03)],
  ];
  parts.matte.push(
    polygons([patch(-0.95, 0.95, 0.1, 3.3, 0), [at(0.95, 0.1), at(0.95, 0.1, -0.1), at(0.95, 3.3, -0.1), at(0.95, 3.3)], patch(-0.8, 0.8, 0.45, 3.15, 0.015)], [0x8a6238, 0x6d4a2a, 0x262b2c]),
    polygons(drawing.map(([, face]) => face), drawing.map(([color]) => color)),
    ...[-0.86, 0.86].map((u) => only(bar([x + u, 0, z - 0.7], [x + u, 3.2, z - 0.12], 0.12, 0x8a6238), 'left', 'right', 'down')),
  );
}

export function coffeeShop(parts: Parts, { detail, lampsLit }: BuildingOptions): void {
  sideWall(parts, detail);
  cornerEntrance(parts, detail);
  front(parts, lampsLit, detail);
  stripedAwning(parts, WINDOWS[0][0] - 0.35, WINDOWS[1][1] + 0.35, FACE_Z, detail, [CREAM, 0x3c6650]);
  addressPlate(parts, -100.55, 8.4, FACE_Z);
  bistroTable(parts, -95.6, detail);
  bistroTable(parts, -85.8, detail);
  sandwichBoard(parts, -102.6, 1.5);
  pottedShrub(parts, -90.7, 1.05, 0.72, 0x7c4a34, 0x4c6b3a, detail, 501);
  roofing(parts, [X0, X1], [BACK, FACE_Z], DECK, 0x8f8b82, detail);
  rooftopUnit(parts, -96, DECK, -30, 8, detail);
  skylight(parts, -87, DECK, -18);
  roofVent(parts, -101, DECK, -14, 0.4, detail);
  parts.inside.push(...coffeeRoom([X0 + 0.65, X1 - 0.6], SIDE_WINDOW, detail));
}

export const coffeeCover = { x0: -100.3, x1: -81.1, y: 9.6 } as const;
