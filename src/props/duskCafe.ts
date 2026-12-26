// 2-4 坡底街角的滑碟咖啡店（duskHomes.ts）：兩層樓，街角切掉、一根鑄鐵柱撐著，上面是戴尖帽的角樓凸窗。
// 坡穿過店面：櫥窗、布棚與店裡的地板一段比一段高；西邊整面牆對著橫街。單位是英尺，座標見 duskKit.ts。
import { Vector3, type BufferGeometry } from 'three';
import { createRng } from '../core/rng';
import { signText } from '../level/environmentSigns';
import {
  along,
  BACK,
  bayWindow,
  blockOf,
  casing,
  cornice,
  doorwayAt,
  homeOf,
  homeWindow,
  houseShell,
  lid,
  lotOn,
  masonry,
  raised,
  settled,
  steps,
  type Glazing,
  type Street,
} from './duskKit';
import { face, GROCERY, glowing, item, lightRoom, plain, stocked, type Rgb } from './interiorKit';
import { sandwichBoard } from './northCoffee';
import { circle, painted, relief, reveals, rooftopUnit, shopWindow } from './northKit';
import { customer, floorAndCeiling, pendants, sidePanel, small } from './northShopRooms';
import { bar, block, only, polygons, shade } from './partShapes';
import { bistroTable, post, rail, sash, slab, spread, stripedAwning, thin, timberDoor, wallLantern, type Spot } from './plazaStores';
import { addParts, addressPlate, createParts, downspout, electricalBox, louver, panel, pottedShrub, signBoard, skylight, stain, tube, wall, type BuildingBlock, type Opening, type Parts } from './storefrontKit';

const [X0, X1] = [-96, -62];
const [WALL, TRIM, WOOD, RED, CREAM] = [0xe3cba2, 0xf1e6cd, 0x2a4b50, 0xa8392c, 0xeee2c8];
const SASH: Glazing = { frame: WOOD, kind: 'hung' };
/** 街角切掉的那一塊：正面到 x、側面到 z。 */
const NOTCH = { x: -91.4, z: -5.6 } as const;
/** 正面三面櫥窗，與西牆那一面（z）。 */
const WINDOWS = [[-90.4, -82.4], [-80.4, -72.2], [-70.2, -63.4]] as const;
const SIDE_WINDOW = [-18, -8] as const;

/** 一面櫥窗的高度：底（窗前最高的人行道）、窗台、頂，與它後面店裡的地板。 */
interface Pane {
  readonly a: number;
  readonly b: number;
  readonly base: number;
  readonly head: number;
  readonly floor: number;
}

/** 整間店的高度：樓上的地板、街角入口的地面、橫街的人行道。 */
interface Heights {
  readonly top: number;
  readonly foot: number;
  readonly upper: number;
  /** 角樓的地板；它後面的牆只到這裡，亮著的房間才不會被牆擋住。 */
  readonly perch: number;
  readonly entry: number;
  readonly street: number;
  readonly panes: readonly Pane[];
  /** 街角的樑底，與第一面櫥窗的頂一樣高。 */
  readonly beam: number;
}

function heightsOf(street: Street): Heights {
  const { sill } = street;
  const { top, foot } = lotOn(street, X0, X1, 24);
  const upper = top - 11;
  const entry = doorwayAt(street, X0, NOTCH.x, 0).level;
  const panes = WINDOWS.map(([a, b], index): Pane => {
    const base = sill(b);
    return { a, b, base, head: Math.min(base + 9.2, upper - 1.3), floor: index === 0 ? entry : Math.max(base - 0.9, sill(a) + 0.1) };
  });
  return { top, foot, upper, perch: upper + 0.95, entry, street: sill(X0), panes, beam: panes[0]?.head ?? upper };
}

/** 暗紅的布棚：一幅一幅的布深淺差一點；套件的棚子壓扁，掛在 top 底下。 */
function awning(parts: Parts, a: number, b: number, top: number, detail: Street['detail']): void {
  const [local, squash] = [createParts(), 0.64];
  stripedAwning(local, a, b, 0, detail, [0x8f2c26, 0x7f2521]);
  addParts(parts, local, (piece) => piece.scale(1, squash, 1).translate(0, top - 11.4 * squash, 0));
}

/** 一面櫥窗：木造的店面抬到自己的高度，外面一圈牆的厚度，上面掛布棚。 */
function displayWindow(street: Street, [a, b]: Spot, base: number, head: number): void {
  const { parts, detail } = street;
  raised(parts, base, (local) => shopWindow(local, [a, -0.12], [b, -0.12], { paint: WOOD, sill: 1.7, bar: head - base - 1.9, top: head - base, panes: 3, lights: 6 }, detail));
  parts.stucco.push(reveals([a, b, base, head], 0, 0.3, WALL));
  awning(parts, a - 0.5, b + 0.5, head + 0.55, detail);
}

/** 吊在鐵架上的圓招牌的一面：斜斜的一條坡，碟子載著杯子往下滑。x 從 0 到 2.4。 */
function saucerSign({ parts, detail }: Street): void {
  const sides = detail === 'low' ? 10 : 24;
  const [cx, slope] = [1.2, -0.2];
  const tilt = (points: readonly Spot[]): Spot[] => points.map(([x, y]) => [cx + x - y * slope, y + x * slope]);
  const oval = (rx: number, ry: number, y: number): Spot[] => circle(1, sides).map(([u, v]): Spot => [u * rx, y + v * ry]);
  const shapes: readonly (readonly [Spot[], number, number])[] = [
    [oval(1.18, 1.18, 0), 0.02, 0xd8b56a],
    [oval(1.06, 1.06, 0), 0.05, WOOD],
    [[[-0.98, -0.5], [0.94, -0.5], [0.86, -0.42], [-0.92, -0.42]], 0.07, 0xd8b56a],
    [oval(0.72, 0.13, -0.27), 0.08, CREAM],
    [[[-0.24, -0.22], [0.24, -0.22], [0.42, 0.26], [-0.42, 0.26]], 0.1, CREAM],
    [[[0.36, -0.04], [0.62, 0.02], [0.62, 0.2], [0.38, 0.2]], 0.1, CREAM],
    ...[-0.2, 0.06, 0.32].map((x): readonly [Spot[], number, number] => [[[x, 0.36], [x + 0.07, 0.36], [x + 0.17, 0.72], [x + 0.1, 0.72]], 0.1, CREAM]),
  ];
  parts.trim.push(...shapes.map(([outline, out, color]) => polygons([tilt(outline).map(([x, y]) => new Vector3(x, y, out))], color)));
}

/** 正面：灰泥牆、一級一級的瓷磚牆腳、三面櫥窗與布棚、店招、樓上四扇窗。 */
function front(street: Street, { top, foot, upper, perch, panes, beam }: Heights): void {
  const { parts, sill, detail, lampsLit } = street;
  const [rng, tiles] = [createRng(0x2401), createRng(0x2411)];
  const low = detail === 'low';
  const homes = [-85.4, -78.8, -72.2, -65.8].map((x): Opening => [x - 1.3, x + 1.3, upper + 3.5, top - 3.9]);
  parts.stucco.push(wall([NOTCH.x, X1, foot, top], 0, WALL, [...panes.map(({ a, b, base, head }): Opening => [a, b, base, head]), ...homes, [NOTCH.x, -90.2, perch, top - 2.2]], 0.02), wall([X0, NOTCH.x, beam, perch], 0, WALL));
  for (const [index, { a, b, base, head }] of panes.entries()) {
    displayWindow(street, [a, b], base, head);
    // 牆腳的瓷磚：每一段的上緣是平的，跟著坡一級一級往上。
    const [left, right] = [index === 0 ? NOTCH.x : a - 1, index === panes.length - 1 ? X1 : b + 1];
    const size: Spot = low ? [1.9, 0.62] : [0.72, 0.31];
    for (const [from, to, high] of [[left, a, base + 1.5], [a, b, base], [b, right, base + 1.5]] as const) {
      const bottom = Math.min(sill(from), sill(to)) - 0.15;
      parts.enamel.push(...masonry([from, to, bottom, high], 0.06, 0x35666a, [], size, tiles));
      if (high > base) {
        parts.enamel.push(slab(from, to, high, high + 0.09, 0, 0.1, 0x24444a));
      }
    }
  }
  for (const [index, opening] of homes.entries()) {
    parts.stucco.push(reveals(opening, 0, 0.34, WALL));
    homeWindow(street, opening, -0.24, SASH, homeOf(rng, index === 1 ? 1 : 0.4), rng);
    casing(parts, opening, TRIM, detail, 0.3);
  }
  signBoard(parts, { text: signText('city_street', 'SLIDING SAUCER CAFE'), x0: -88.8, x1: -63.6, y0: upper - 0.1, y1: upper + 1.8, z: 0.4, board: WOOD, frame: 0xc79f55, color: 0xf6e7c0, letterFt: 1.2, lamps: low ? 3 : 5 }, lampsLit, detail);
  // 鐵架與兩面都看得到的圓招牌。
  const [x, y] = [-81.4, upper - 1.75];
  parts.metal.push(bar([x, y + 1.36, 0], [x, y + 1.36, 3.1], 0.09, 0x2a2622), thin(detail, slab, x - 0.12, x + 0.12, y + 0.9, y + 1.8, 0, 0.08, 0x2a2622), bar([x, y + 0.5, 0.05], [x, y + 1.34, 1], 0.06, 0x2a2622));
  for (const [from, to, out] of [[2.95, 0.55, 0.05], [0.55, 2.95, -0.05]] as const) {
    along(street, [x + out, from], [x + out, to], (side) => raised(side.parts, y, (local) => saucerSign({ ...side, parts: local })));
  }
  raised(parts, sill(-62.6), (local) => downspout(local, -62.5, 0, top - 3 - sill(-62.6), 0xcdb98f, detail));
  parts.stains.push(stain(-76, 24, top - 3.1, low ? 5 : 14, 3, 0, 2411), stain(-77, 24, upper - 0.2, low ? 3 : 8, 1.4, 0, 2412));
}

/** 街角的入口：比人行道高的磚地與繞過轉角的石階、斜的木門、天花板與鑄鐵柱。 */
function corner(street: Street, { foot, entry, street: low, beam }: Heights): void {
  const { parts, detail, lampsLit } = street;
  const { x, z } = NOTCH;
  const count = Math.max(0, Math.ceil((entry - low) / 0.62) - 1);
  const riser = (entry - low) / (count + 1);
  const granite = 0xa9a396;
  const at = (u: number, v: number, y = entry): Vector3 => new Vector3(u, y, v);
  parts.stone.push(only(block(X0, x, foot, entry, z, 0, granite), 'front', 'left'));
  for (let step = 1; step <= count; step += 1) {
    const y = entry - step * riser;
    parts.stone.push(only(block(X0 - step, x, foot, y, step - 1, step, granite), 'front', 'left', 'up'), only(block(X0 - step, X0 - step + 1, foot, y, z, step - 1, granite), 'left', 'up'));
  }
  // 地磚：兩色斜格，外圈一道石邊。
  const size = detail === 'low' ? 1.15 : 0.575;
  const tiles: Vector3[][] = [];
  const colors: number[] = [];
  for (let row = 0; row * size < -z - 0.1; row += 1) {
    for (let column = 0; column * size < x - X0 - 0.1; column += 1) {
      const [u, v] = [X0 + column * size, -row * size];
      tiles.push([at(u, v), at(u + size, v), at(u + size, v - size), at(u, v - size)]);
      colors.push(row === 0 || column === 0 ? granite : (row + column) % 2 === 0 ? 0x35666a : 0xd9ceb4);
    }
  }
  parts.enamel.push(polygons(tiles, colors));
  // 牆的斷面、天花板與中間的燈。
  parts.stucco.push(panel(X0, X0 + 0.6, entry, beam, z, WALL), only(block(x, x + 0.1, entry, beam, -0.6, 0, WALL), 'left'), polygons([[at(X0, 0, beam), at(X0, z, beam), at(x, z, beam), at(x, 0, beam)]], shade(WALL, 0.92)));
  parts.inside.push(glowing(tube(0.42, 0.3, 0.3, -93.9, beam - 0.3, -2.3, 0xffffff, detail === 'low' ? 6 : 12), lampsLit ? [3.2, 2.1, 0.95] : [0.6, 0.55, 0.45]), glowing(only(block(-94.2, -93.6, beam - 0.31, beam - 0.3, -2.6, -2, 0xffffff), 'down'), lampsLit ? [3.4, 2.4, 1.2] : [0.6, 0.55, 0.45]));
  // 斜的門：兩旁窄窗、上面一排氣窗。
  along(street, [X0 + 0.45, z], [x, -0.45], (side, long) => {
    const [middle, height, up] = [long / 2, 7.5, beam - entry];
    raised(side.parts, entry, (local) => {
      const jambs = [[0, 0.4], [middle - 2, middle - 1.75], [middle + 1.75, middle + 2], [long - 0.4, long]] as const;
      local.matte.push(...jambs.map(([a, b]) => post(a, b, 0, up, -0.35, 0.06, WOOD)), slab(0.4, long - 0.4, height, height + 0.34, -0.4, 0.12, WOOD), rail(0.4, long - 0.4, up - 0.2, up, -0.35, 0.04, WOOD));
      timberDoor(local, middle - 1.75, middle + 1.75, height, -0.16, RED, middle + 1.3, detail);
      for (const [a, b] of [[0.4, middle - 2], [middle + 2, long - 0.4]] as const) {
        local.matte.push(thin(detail, rail, a, b, 0.05, 2.3, -0.35, -0.05, shade(WOOD, 0.85)));
        sash(local, -0.2, [a + 0.05, b - 0.05], [2.36, height - 0.05], WOOD, 0.1, 0.2, detail);
      }
      sash(local, -0.2, spread(0.46, long - 0.46, 4), [height + 0.38, up - 0.24], WOOD, 0.12, 0.2, detail);
    });
  });
  // 鑄鐵柱。
  const [cx, cz, sides, tall] = [X0 + 0.55, -0.55, detail === 'low' ? 8 : 16, beam - entry];
  raised(parts, entry, (local) =>
    local.trim.push(
      tube(0.46, 0.52, 0.4, cx, 0, cz, shade(WOOD, 0.85), sides),
      tube(0.34, 0.46, 0.5, cx, 0.4, cz, WOOD, sides),
      tube(0.25, 0.32, tall - 2.1, cx, 0.9, cz, WOOD, sides),
      tube(0.34, 0.34, 0.16, cx, tall - 1.2, cz, 0xc79f55, sides),
      tube(0.6, 0.26, 0.7, cx, tall - 1.04, cz, WOOD, sides),
      slab(cx - 0.55, cx + 0.5, tall - 0.34, tall, cz - 0.55, cz + 0.55, WOOD),
    ),
  );
}

/** 褪色的牆畫：夕陽、一道斜坡，一只碟子載著杯子一路滑下去。x 從 0 到 24，y 從 0 到 8。 */
function mural(parts: Parts, x0: number, y0: number, detail: Street['detail']): void {
  const rng = createRng(0x5a0c);
  const sides = detail === 'low' ? 10 : 26;
  const put = (color: number, cover: number, ...faces: readonly (readonly Spot[])[]): void => {
    parts.stains.push(painted(faces.map((points) => points.map(([x, y]): Spot => [x0 + x, y0 + y])), 0.01, color, cover));
  };
  const slide = ([cx, cy]: Spot, points: readonly Spot[]): Spot[] => points.map(([x, y]) => [cx + 0.98 * x - 0.2 * y, cy + 0.2 * x + 0.98 * y]);
  const oval = (rx: number, ry: number): Spot[] => circle(1, sides).map(([u, v]): Spot => [u * rx, v * ry]);
  // 底色：一塊一塊褪得不一樣。
  const [xs, ys] = [spread(0, 24, detail === 'low' ? 6 : 16), spread(0, 8, detail === 'low' ? 2 : 6)];
  for (const [row, y] of ys.slice(0, -1).entries()) {
    for (const [column, x] of xs.slice(0, -1).entries()) {
      put([0xd0713f, 0xd98a4a, 0xdf9f58][Math.floor((row * 3) / (ys.length - 1))] ?? 0xd98a4a, 0.4 + 0.22 * rng(), [[x, y], [xs[column + 1] ?? x, y], [xs[column + 1] ?? x, ys[row + 1] ?? y], [x, ys[row + 1] ?? y]]);
    }
  }
  put(0xf6dd9a, 0.72, circle(2.1, sides).map(([u, v]): Spot => [5.2 + u, 4.2 + v]));
  // 坡：右高左低，下面一道一道的房子剪影。
  put(0x3a4f63, 0.66, [[0, 0], [24, 0], [24, 5.2], [0, 0.6]]);
  put(CREAM, 0.6, [[0, 0.6], [24, 5.2], [24, 5.42], [0, 0.82]]);
  put(0x2c3d50, 0.5, ...[16.4, 18.6, 21].map((x): Spot[] => [[x, 0.2], [x + 1.7, 0.2], [x + 1.7, 0.2 * x - 0.6], [x + 0.85, 0.2 * x + 0.3], [x, 0.2 * x - 0.6]]));
  // 碟子、杯子、把手、咖啡、熱氣與速度線。
  const spot: Spot = [12.6, 3.75];
  put(0x24303c, 0.4, slide([12.6, 3.42], oval(3, 0.2)));
  put(CREAM, 0.84, slide(spot, oval(2.9, 0.42)), slide(spot, [[-1.05, 0.2], [1.05, 0.2], [1.75, 2.3], [-1.75, 2.3]]), slide(spot, [[1.5, 1], [2.5, 1.2], [2.5, 1.9], [1.7, 1.9]]));
  put(0x5a3524, 0.8, slide([spot[0] - 0.46, spot[1] + 2.26], oval(1.6, 0.26)));
  put(CREAM, 0.5, ...[-0.7, 0, 0.7].map((x) => slide(spot, [[x, 2.8], [x + 0.2, 2.8], [x + 0.85, 3.7], [x + 0.65, 3.7]])));
  put(CREAM, 0.5, ...[[0.5, 3.6], [1.2, 5], [1.9, 3.2]].map(([y = 0, long = 0]) => slide([16.4, 4.5], [[0, y], [long, y], [long, y + 0.14], [0, y + 0.14]])));
}

/** 西牆：對著橫街的整面。x 從最裡面（0）往街角（46）。 */
function sideWall(street: Street, { top, foot, upper, perch, street: ground, beam }: Heights): void {
  const { parts, detail, lampsLit } = street;
  const rng = createRng(0x2406);
  const [edge, deck] = [NOTCH.z - BACK, top - 2.2];
  const [a, b] = [SIDE_WINDOW[0] - BACK, SIDE_WINDOW[1] - BACK];
  const door = doorwayAt(street, 9.6, 13.2, 7.3, 0.55);
  const kitchen: Opening = [18.6, 23.4, ground + 5.4, ground + 8];
  const homes = [5.4, 13.6, 22.4, 32.6].map((x): Opening => [x - 1.3, x + 1.3, upper + 3.5, top - 3.9]);
  parts.stucco.push(wall([0, edge, foot, deck], 0, WALL, [[a, b, ground, beam], [door.x0, door.x1, door.bottom, door.head], kitchen, ...homes], 0.02), wall([edge, -BACK, beam, perch], 0, WALL));
  displayWindow(street, [a, b], ground, beam);
  for (const opening of [kitchen, ...homes]) {
    parts.stucco.push(reveals(opening, 0, 0.34, WALL));
    homeWindow(street, opening, -0.24, opening === kitchen ? { frame: WOOD, kind: 'steel' } : SASH, homeOf(rng, opening === kitchen ? 1 : 0.45), rng);
    casing(parts, opening, TRIM, detail, 0.3);
  }
  // 牆腳的瓷磚在櫥窗兩邊，後半段是水泥。
  parts.enamel.push(...masonry([a - 1.6, a, foot, ground + 1.5], 0.06, 0x35666a, [], [0.72, 0.31], rng), ...masonry([b, edge, foot, ground + 1.5], 0.06, 0x35666a, [], [0.72, 0.31], rng));
  parts.stone.push(...[[0, door.x0 - 0.3], [door.x1 + 0.3, a - 1.6]].map(([from = 0, to = 0]) => rail(from, to, foot, ground + 1.1, 0, 0.09, 0x9b9384)));
  // 樓上住家的門：門框、小簷、壁燈與一階石階。
  parts.stucco.push(reveals([door.x0, door.x1, door.bottom, door.head], 0, 1, WALL));
  steps(street, door, 0, 0xa9a396, 1);
  raised(parts, door.level, (local) => {
    timberDoor(local, door.x0, door.x1, 7.3, -0.6, 0x7a3a2c, door.x1 - 0.4, detail);
    local.inside.push(glowing(panel(door.x0, door.x1, 0, 7.3, -1, 0xffffff), lampsLit ? [1.4, 0.8, 0.32] : [0.18, 0.16, 0.15]));
    local.trim.push(slab(door.x0 - 0.7, door.x1 + 0.7, 7.75, 7.95, 0, 2, TRIM), slab(door.x0 - 0.6, door.x1 + 0.6, 7.5, 7.75, 0, 1.8, shade(TRIM, 0.9)), ...[door.x0 - 0.5, door.x1 + 0.2].map((x) => thin(detail, slab, x, x + 0.3, 6.6, 7.5, 0, 1.1, TRIM)));
    wallLantern(local, door.x1 + 1.2, 5.2, 0, lampsLit, detail);
  });
  addressPlate(parts, 1112, door.x0 - 1.1, door.level + 5.4, 0);
  raised(parts, ground, (local) => {
    electricalBox(local, 3.4, 3.4, 0, 12);
    electricalBox(local, 5, 3.4, 0, 12);
    downspout(local, 26.4, 0, top - 3 - ground, 0xcdb98f, detail);
  });
  louver(parts, 20.4, ground + 9.3, 0, 1.7, 1.1, 0x8d8a80, detail);
  mural(parts, 1.2, upper - 6.1, detail);
  parts.stains.push(stain(23, 42, top - 3.1, detail === 'low' ? 6 : 20, 3.4, 0, 2421), stain(16, 28, ground + 2.6, detail === 'low' ? 4 : 12, 2, 0, 2422));
}

/** 角樓：五面的凸窗，簷口上面一頂銅綠的尖帽。 */
function turret(street: Street, { top, perch }: Heights): readonly Spot[] {
  const { parts, detail } = street;
  const reach = 4.3;
  const turn = Math.PI / 180;
  const [cx, cz] = [X0 + reach * Math.sin(35 * turn), -reach * Math.cos(55 * turn)];
  const plan = [-145, -105, -65, -25, 15, 55].map((angle): Spot => [cx + reach * Math.sin(angle * turn), cz + reach * Math.cos(angle * turn)]);
  bayWindow(street, { plan, windows: [1, 1, 1, 1, 1], skin: 'stucco', color: WALL, trim: TRIM, glazing: SASH }, [perch], top - 2.15 - perch, createRng(0x2407));
  parts.gravel.push(lid(plan, top - 0.05, 0x8f8b82));
  const copper = 0x4f7f74;
  const cone = (high: number, wide: number, tall: number, y: number, tone: number): BufferGeometry => tube(high, wide, tall, 0, y, 0, shade(copper, tone), 9).rotateY(15 * turn).translate(cx, 0, cz);
  parts.metal.push(cone(4.5, 5.9, 0.7, top, 0.92), cone(2.4, 4.5, 2.3, top + 0.7, 1), cone(0.16, 2.4, 3.6, top + 3, 1.06));
  if (detail === 'high') {
    parts.metal.push(...spread(15, 375, 9).slice(1).flatMap((angle) => {
      const on = (out: number, y: number): [number, number, number] => [cx + out * Math.sin(angle * turn), y, cz + out * Math.cos(angle * turn)];
      return [bar(on(4.52, top + 0.7), on(2.42, top + 3), 0.13, shade(copper, 0.85)), bar(on(2.42, top + 3), on(0.18, top + 6.6), 0.13, shade(copper, 0.85))];
    }));
  }
  parts.steel.push(tube(0.05, 0.3, 0.4, cx, top + 6.9, cz, 0xc79f55, 8), tube(0.3, 0.05, 0.36, cx, top + 6.55, cz, 0xc79f55, 8), tube(0.02, 0.06, 1.5, cx, top + 7.2, cz, 0xc79f55, 5));
  return plan;
}

/** 店裡：跟著坡分三段的地板，一個天花板；最低的一段是吧台，中間幾張桌子，最高的一段是書架與沙發。 */
function room({ detail, lampsLit }: Street, { upper, panes }: Heights): BufferGeometry[] {
  const [back, near, ceiling] = [-19, -1.3, upper - 1];
  const [oak, teal, wine] = [0x9a6a3e, 0x35666a, 0x8f3a2e];
  const low = detail === 'low';
  const floors = panes.map(({ floor }) => floor);
  const [bottom = 0, middle = 0, high = 0] = floors;
  const [left, one, two, right] = [X0 + 0.6, -81.4, -71.2, X1 - 0.6];
  const light: Rgb = lampsLit ? [2.35, 1.5, 0.76] : [0.42, 0.37, 0.36];
  const lamp: Rgb = lampsLit ? [4.6, 2.7, 1.05] : [0.6, 0.55, 0.45];
  /** 一段：在自己的地板上做好、照亮，再抬到那個高度。 */
  const terrace = (floor: number, solid: BufferGeometry[], lights: BufferGeometry[]): BufferGeometry[] => [...lightRoom(solid, light, back), ...lights].map((piece) => piece.translate(0, floor, 0));
  /** 牆裙、牆面、地板與天花板。 */
  const box = (plan: readonly Spot[], [from, to]: Spot, tall: number, color: number): BufferGeometry[] => [
    ...floorAndCeiling(plan, tall, color, 0xd9c9a4),
    face(from, to, 0, 3.4, back + 0.02, teal),
    face(from, to, 3.4, 3.6, back + 0.06, oak),
    face(from, to, 3.6, tall, back, 0xe6d3a8),
  ];
  /** 兩段之間：台階的立面、扶手與後面的三階樓梯。 */
  const landing = (x: number, rise: number): BufferGeometry[] =>
    rise < 0.3
      ? []
      : [
          sidePanel('left', x + 0.05, [0, rise + 0.02], [back, near], teal),
          item(x - 0.05, x + 0.05, rise + 2.9, rise + 3.05, back + 5, near, oak),
          ...spread(back + 5, near, low ? 4 : 10).map((z) => small(detail, x - 0.04, x + 0.04, rise, rise + 2.9, z - 0.05, z + 0.05, 0x2a2622)),
          ...[1, 2, 3].map((step) => item(x - 0.95 * step, x - 0.95 * (step - 1), 0, rise * (1 - step / 4), back + 0.2, back + 4.6, shade(oak, 0.9))),
        ];
  const table = (x: number, z: number): BufferGeometry[] => [
    item(x - 1, x + 1, 2.4, 2.52, z - 0.9, z + 0.9, oak),
    face(x - 0.08, x + 0.08, 0, 2.4, z, 0x2a2622),
    small(detail, x - 0.36, x - 0.08, 2.52, 2.84, z - 0.2, z + 0.1, 0xf4ecda),
    small(detail, x + 0.16, x + 0.4, 2.52, 2.8, z - 0.1, z + 0.12, 0xf4ecda),
  ];
  const plates = [0xc65b3c, 0x3f7f86, 0xe3b65a, 0xf1e6cd, 0x7a3f5a, 0x6f8f5a];

  const tall = ceiling - bottom;
  const over = pendants([-93, -90.4, -87.8, -85.2].map((x) => [x, 7.4, -12.6] as const), 0.62, tall, 0xb8893f, lamp, detail);
  const counter = [
    ...box([[left, back], [left, NOTCH.z - 0.4], [NOTCH.x, near], [one, near], [one, back]], [left, one], tall, 0x8c5f38),
    sidePanel('right', left, [0, tall], [back, SIDE_WINDOW[0]], 0xe6d3a8),
    sidePanel('right', left, [0, tall], [SIDE_WINDOW[1], NOTCH.z], 0xe6d3a8),
    sidePanel('right', left, [0, 2.7], [SIDE_WINDOW[0], SIDE_WINDOW[1]], teal),
    ...landing(one, middle - bottom),
    // 吧台、點心櫃、咖啡機、後牆的杯架與黑板。
    item(-94, -84.6, 0, 3.4, -14.4, -12.2, 0xe9dfc8),
    item(-94.2, -84.4, 3.4, 3.6, -14.6, -12, oak),
    ...(low ? [] : [0.85, 1.7, 2.55].map((y) => face(-94, -84.6, y - 0.02, y + 0.02, -12.18, 0xb5ae9c))),
    item(-90.6, -87, 3.6, 5, -14, -12.7, 0xb9bbb8),
    item(-90.8, -86.8, 5, 5.2, -14.1, -12.6, wine),
    ...spread(-93.7, -91.6, low ? 3 : 5).map((x, index) => small(detail, x - 0.17, x + 0.17, 3.6, 3.95 + 0.07 * (index % 3), -12.8, -12.3, [0xb87a38, 0x8a4f28, 0xe0c08a][index % 3] ?? 0xb87a38)),
    stocked([-94, back + 0.9], [-84.8, back + 0.9], 4, 2, GROCERY + 1, 0.37),
    ...[5.1, 6.25].map((y) => small(detail, -94.2, -84.6, y - 0.1, y, back, back + 1, oak)),
    ...[-91.8, -86.8].flatMap((x, index) => [
      small(detail, x - 2.2, x + 2.2, 7.2, 9.8, back, back + 0.2, 0x5d4026),
      face(x - 2, x + 2, 7.4, 9.6, back + 0.22, 0x23282a),
      ...(low ? [8.9, 8.1] : [9.2, 8.8, 8.4, 8, 7.65]).flatMap((y, line) => [face(x - 1.7, x + 0.3 + 0.3 * ((line + index) % 3), y, y + 0.1, back + 0.24, 0xd8d3c0), face(x + 1.3, x + 1.7, y, y + 0.1, back + 0.24, 0xe3b65a)]),
    ]),
    // 窗邊的長桌與高腳凳。
    item(-90, -82.8, 3.05, 3.2, -3.2, -1.7, oak),
    ...[-88.6, -86, -83.9].flatMap((x) => [item(x - 0.55, x + 0.55, 2.2, 2.32, -4.6, -3.7, wine), face(x - 0.07, x + 0.07, 0, 2.2, -4.1, 0x2a2622)]),
    ...customer(-88.6, -4.2, { coat: 0x4f6b86, seat: 2.32, hair: 0x3a2a1e }, detail),
    ...customer(-83.9, -4.2, { coat: 0xb0573a, seat: 2.32, hair: 0x7a5230 }, detail),
    ...customer(-92.4, -15.8, { coat: 0xe2d7bf, apron: 0x35666a, hair: 0x4a2f1c }, detail),
    ...customer(-88.2, -10.6, { coat: 0x5c3f58, away: true }, detail),
    ...over.solid,
  ];

  const lofty = ceiling - middle;
  const globes = pendants([[-79, 7, -5.4], [-76, 7.6, -8.6], [-73.2, 6.8, -5]], 0.5, lofty, 0x2f3d38, lamp, detail);
  const parlour = [
    ...box([[one, back], [one, near], [two, near], [two, back]], [one, two], lofty, 0xa87546),
    ...landing(two, high - middle),
    item(-80.8, -74.6, 0, 1.6, back + 0.2, back + 2.4, wine),
    item(-80.8, -74.6, 1.6, 3.3, back + 0.1, back + 0.7, wine),
    // 牆上一排一排的碟子。
    ...spread(-80.2, -72.4, 6).flatMap((x, index) => [4.6, 6.1, 7.6].map((y, row) => plain(polygons([circle(0.52, low ? 6 : 14).map(([u, v]) => new Vector3(x + u + 0.3 * (row % 2), y + v, back + 0.05))], plates[(index * 2 + row) % 6] ?? 0xffffff)))),
    ...table(-79, -4.4),
    ...table(-73.4, -4.2),
    ...table(-76.4, -9.6),
    ...customer(-80.2, -5.2, { coat: 0x79805a, seat: 1.6 }, detail),
    ...customer(-72.3, -5, { coat: 0xd2b48a, seat: 1.6, hair: 0x5a3a22 }, detail),
    ...customer(-77.6, -10.4, { coat: 0x364a5e, seat: 1.6, hair: 0x8a6238 }, detail),
    ...globes.solid,
  ];

  const attic = ceiling - high;
  const reading = pendants([[-67.4, 6.2, -5]], 0.62, attic, 0xb8893f, lamp, detail);
  const books = [0x7d2a26, 0x23415e, 0x2f5a48, 0xc79c42, 0xd8cdb4, 0x53324f];
  const lounge = [
    ...box([[two, back], [two, near], [right, near], [right, back]], [two, right], attic, 0x8c5f38),
    sidePanel('left', right, [0, attic], [back, near], 0xd9c294),
    ...[1, 2.5, 4, 5.5].flatMap((y, row) => [
      small(detail, -70.4, -63.4, y - 0.12, y, back, back + 1.1, oak),
      ...spread(-70.2, -63.6, low ? 7 : 22).slice(1).map((x, index) => small(detail, x - (low ? 0.84 : 0.27), x, y, y + 0.95 + 0.1 * ((index * 5 + row) % 4), back + 0.2, back + 0.9, books[(index * 7 + row * 3) % 6] ?? 0x7d2a26)),
    ]),
    // 靠窗的扶手椅、小几與盆栽。
    item(-69.6, -67.2, 0, 1.5, -6.6, -4.2, wine),
    item(-69.6, -67.2, 1.5, 3.3, -6.8, -6, wine),
    item(-65.4, -64.2, 0, 1.7, -4.6, -3.4, oak),
    ...customer(-68.4, -5.4, { coat: 0x9a8f6a, seat: 1.55, hair: 0xb9b2a4 }, detail),
    item(-65.2, -64.4, 1.7, 2.4, -4.4, -3.6, 0x9a5a3c),
    plain(polygons([[-0.9, 1], [-0.3, 2.1], [0.4, 1.9], [1, 0.9]].map(([u = 0, v = 0]) => [new Vector3(-64.9, 2.4, -4), new Vector3(-64.7, 2.4, -4), new Vector3(-64.8 + u + 0.16, 2.4 + v, -3.9), new Vector3(-64.8 + u - 0.16, 2.4 + v, -3.9)]), 0x4f6f3c)),
    ...reading.solid,
  ];
  return [...terrace(bottom, counter, over.lights), ...terrace(middle, parlour, globes.lights), ...terrace(high, lounge, reading.lights)];
}

/** 人行道上的桌椅：腳下墊著木塊，在坡上也是平的。 */
function sidewalkTable(street: Street, x: number): void {
  const { parts, sill, detail } = street;
  const lift = 0.26;
  settled({ ...street, sill: (at) => sill(at) + lift }, (local) => bistroTable(local, x, detail));
  parts.matte.push(...[-1.75, 0, 1.75].flatMap((dx) => [-0.42, 0.42].map((dz) => slab(x + dx - 0.62, x + dx + 0.62, sill(x + dx) - 0.14, sill(x + dx) + lift, 1.7 + dz - 0.14, 1.7 + dz + 0.14, 0xa87a48))));
}

export function slidingSaucer(street: Street): BuildingBlock {
  const { parts, sill, detail } = street;
  const lot = lotOn(street, X0, X1, 24);
  const heights = heightsOf(street);
  const { top } = lot;
  houseShell(street, lot, { skin: 'stucco', color: WALL, roof: 0x9d978a, cap: { height: 0.3, out: 0.1, color: 0xc7b894 }, parapet: 2.2 }, 'left');
  front(street, heights);
  corner(street, heights);
  along(street, [X0, BACK], [X0, 0], (side) => sideWall(side, heights));
  const plan = turret(street, heights);
  cornice(street, [[X0, BACK], ...plan, [X1, 0]], top, { color: TRIM, frieze: 0x2f5a5e, out: 2, wide: 0.5, pitch: 2 });
  parts.inside.push(...room(street, heights));
  sidewalkTable(street, -86.2);
  sidewalkTable(street, -76.2);
  settled(street, (local) => {
    sandwichBoard(local, -91.6, 2.6);
    pottedShrub(local, -71.2, 1.1, 0.75, 0x8a4a34, 0x4c6b3a, detail, 2441);
    pottedShrub(local, -81.4, 1, 0.62, 0x35666a, 0x587f3c, detail, 2442);
  });
  parts.stone.push(...[[-71.2, 0.75], [-81.4, 0.62]].map(([x = 0, r = 0]) => slab(x - r * 0.8, x + r * 0.8, sill(x) - 0.14, sill(x) + 0.04, 1 - r * 0.6, 1 + r * 0.6, 0x9b9384)));
  rooftopUnit(parts, -76, top - 2.2, -30, 8, detail);
  skylight(parts, -84, top - 2.2, -20);
  parts.trim.push(relief(circle(0.5, detail === 'low' ? 6 : 12), [X1 - 1.1, top - 1.9], 0.06, 0.1, TRIM));
  return blockOf(lot);
}
