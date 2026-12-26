// 2-1 的冰淇淋店：1930 年代流線型的矮房子——奶油色的琺瑯板、薄荷綠的橫線、兩端圓弧的雨遮與霓虹燈管。
// 左邊一扇大窗，中間是外帶窗口、不鏽鋼檯面與三張固定的圓凳，右邊兩面圓弧的牆往裡收到門口；雨遮上站著一支大甜筒。
// 店內在 northShopRooms.ts。單位是英尺。
import { SphereGeometry, Vector3 } from 'three';
import { createRng } from '../core/rng';
import { signText } from '../level/environmentSigns';
import type { VehicleDetail } from '../render/quality';
import { glowing, type Rgb } from './interiorKit';
import { tinted } from './lotProps';
import { molding, roofing, rooftopUnit, roundedPath } from './northKit';
import { iceCreamRoom } from './northShopRooms';
import { block, only } from './partShapes';
import { crate, rail, slab, spread, sash, type Spot } from './plazaStores';
import { lettering } from './signLetters';
import { addressPlate, bulb, createParts, disc, glassDoor, panel, roofVent, shell, stain, tube, wall, type BuildingOptions, type Parts } from './storefrontKit';
import { pipe } from './tubes';
import { polygons, shade } from './victorianHouse';

const [X0, X1, BACK, TOP, DECK] = [52, 82, -46, 16, 13.2];
const FACE_Z = -0.3;
const TILE = 0xe6dabd;
/** 雨遮的影子裡只有天光，偏藍：那裡的磚與窗框先調暖。 */
const SHADED_TILE = 0xfddfc0;
const MINT = 0x86b3a0;
const SHADED_MINT = 0xb4cfa6;
const STEEL = 0xc2c6c5;
const BERRY = 0x9a3546;

/** 大窗、外帶窗口、門口（正面的左右兩端），與兩扇窗的窗台、共同的窗頂。 */
const [WINDOW, HATCH, PORCH] = [[54.2, 61], [63.2, 71.4], [73.4, 80.4]] as const;
const [WINDOW_SILL, HATCH_SILL, HEAD] = [2.5, 3.4, 8.7];
const DOOR_Z = -3.5;
const SOFFIT = 9.55;

/** 門口兩旁的圓弧牆（從外面看由左到右）：從正面彎進去，到門的兩旁。 */
function porchWalls(steps: number): readonly [Spot[], Spot[]] {
  const [wide, deep] = [1.75, FACE_Z - DOOR_Z];
  const curve = spread(0, Math.PI / 2, steps).map((angle): Spot => [Math.sin(angle) * wide, FACE_Z - (1 - Math.cos(angle)) * deep]);
  return [curve.map(([x, z]): Spot => [PORCH[0] + x, z]), [...curve].reverse().map(([x, z]): Spot => [PORCH[1] - x, z])];
}

/** 牆：一塊一塊的琺瑯板（縫對齊窗邊，一路到頂）、三道薄荷綠的橫線、圓弧的門口。 */
function tiledWalls(parts: Parts, detail: VehicleDetail): void {
  const low = detail === 'low';
  const rng = createRng(0x5a0d);
  const pitch = low ? 1 : 3;
  const columns = [X0, WINDOW[0], WINDOW[1], HATCH[0], HATCH[1], PORCH[0], PORCH[1], X1].flatMap((x, index, all) => {
    const next = all[index + 1];
    return next === undefined ? [x] : spread(x, next, next - x > 5 ? pitch : 1).slice(0, -1);
  });
  const rows = [0, WINDOW_SILL, ...(low ? [5.6] : [4.05, 5.6, 7.15]), HEAD, SOFFIT, 12.45, 14.5];
  const holes = [[...WINDOW, WINDOW_SILL, HEAD], [...HATCH, HATCH_SILL, HEAD], [...PORCH, 0, SOFFIT]] as const;
  parts.trim.push(wall([X0, X1, 0, 14.5], FACE_Z - 0.02, shade(TILE, 0.6), holes, 0.02));
  for (const [index, left] of columns.slice(0, -1).entries()) {
    const right = columns[index + 1] ?? left;
    const [, , low0, low1] = holes.find(([a, b]) => left > a - 0.01 && right < b + 0.01) ?? [0, 0, 0, 0];
    for (const [row, bottom] of rows.slice(0, -1).entries()) {
      const top = rows[row + 1] ?? bottom;
      // 窗洞上下剩下的部分；沒有洞就是整塊。
      for (const [y0, y1] of low1 > bottom && low0 < top ? [[bottom, low0], [low1, top]] as const : [[bottom, top]] as const) {
        if (y1 - y0 > 0.05) {
          const tint = y0 > 5 && y1 < SOFFIT + 0.01 ? SHADED_TILE : TILE;
          parts.trim.push(panel(left + 0.015, right - 0.015, y0 + 0.015, y1 - 0.015, FACE_Z, shade(tint, 0.96 + 0.07 * rng())));
        }
      }
    }
  }
  const curves = porchWalls(low ? 3 : 8);
  parts.trim.push(...curves.map((path) => molding(path, [[0, 0], [0, SOFFIT]], shade(SHADED_TILE, 0.94))));
  // 牆腳與三道橫線：沿著正面走，彎進門口。
  const runs: readonly (readonly Spot[])[] = [[[X0, FACE_Z], ...curves[0]], [...curves[1], [X1, FACE_Z]]];
  const line = (y: number): readonly Spot[] => [[0.01, y], [0.08, y], [0.08, y + 0.17], [0.01, y + 0.17]];
  for (const path of runs) {
    parts.enamel.push(molding(path, [[0.1, 0], [0.1, 0.55], [0, 0.6]], 0x3f5f56), ...[1.05, 1.5, 1.95].map((y) => molding(path, line(y), MINT)));
  }
  // 屋頂的牆：三道橫線與不鏽鋼的壓頂。
  const straight: readonly Spot[] = [[X0, FACE_Z], [X1, FACE_Z]];
  parts.enamel.push(panel(X0, X1, 14.5, TOP - 0.2, FACE_Z, MINT), ...[14.5, 14.98, 15.46].map((y) => molding(straight, [[0, y], [0.13, y], [0.13, y + 0.2], [0, y + 0.2]], TILE)));
  parts.metal.push(molding(straight, [[0, TOP - 0.24], [0.2, TOP - 0.24], [0.2, TOP], [-1.2, TOP]], STEEL));
  parts.stains.push(stain(67, 28, 14.45, low ? 5 : 16, 2, FACE_Z, 910));
}

/** 流線型的雨遮：圓弧的兩端、一圈一圈的不鏽鋼線、底下一排嵌燈、邊上兩圈霓虹燈管。 */
function canopy(parts: Parts, lampsLit: boolean, detail: VehicleDetail): void {
  const low = detail === 'low';
  const path = roundedPath(X0 + 0.7, X1 - 0.7, FACE_Z, 2.55, 1.9, low ? 2 : 7);
  const [y0, y1] = [SOFFIT, 10.45];
  const flat = (y: number): Vector3[] => path.map(([x, z]) => new Vector3(x, y, z));
  // 邊緣的剖面（往外凸多少、比底面高多少）：三圈凸出來的不鏽鋼，中間凹的是薄荷綠。
  const ribs: readonly Spot[] = low
    ? [[0, 0], [0.06, 0.14], [0.06, 0.4], [0.06, 0.52], [0, 0.9]]
    : [[0, 0], [0.07, 0.02], [0.07, 0.13], [0, 0.15], [0, 0.37], [0.07, 0.39], [0.07, 0.5], [0, 0.52], [0, 0.75], [0.07, 0.77], [0.07, 0.9], [-0.1, 0.9]];
  parts.enamel.push(molding(path, ribs.map(([out, up]): Spot => [out, y0 + up]), ribs.map((_, index) => (index % (low ? 2 : 4) === (low ? 1 : 3) ? MINT : STEEL))));
  // 實心的底面藏在會亮的天花板後面，投影子用的。
  parts.trim.push(polygons([flat(y1 - 0.02), flat(y0 + 0.04).reverse()], 0x9fa8a2));
  // 白色的天花板從人行道反射上來的光；材質自己不受光，直接給亮度。
  parts.inside.push(glowing(polygons([flat(y0 + 0.01).reverse()], 0xffffff), lampsLit ? [1.05, 0.95, 0.76] : [0.46, 0.44, 0.38]));
  parts.inside.push(glowing(only(block(PORCH[0], PORCH[1], SOFFIT + 0.01, SOFFIT + 0.1, DOOR_Z - 0.2, FACE_Z + 0.02, 0xffffff), 'down'), lampsLit ? [0.9, 0.8, 0.62] : [0.33, 0.31, 0.26]));
  for (const x of spread(55.5, 78.5, low ? 4 : 7)) {
    parts.inside.push(bulb(0.27, x, y0 - 0.01, 1.15, low ? 6 : 10, lampsLit));
  }
  const neon = (color: Rgb, day: number, y: number, out: number): void => {
    const around = roundedPath(X0 + 0.7 - out, X1 - 0.7 + out, FACE_Z + 0.1, 2.55 + out, 1.9 + out, low ? 2 : 7);
    const [red, green, blue] = color.map((part) => part * (lampsLit ? 2.4 : day)) as [number, number, number];
    parts.inside.push(glowing(pipe(around.map(([x, z]) => [x, y, z] as const), 0.045, 0xffffff, low ? 3 : 6, 'open'), [red, green, blue]));
  };
  neon([0.62, 1.1, 0.88], 0.8, y0 + 0.26, 0.07);
  neon([1.15, 0.5, 0.56], 0.82, y0 + 0.64, 0.07);
}

/** 大窗、外帶窗口與檯面、圓凳、門。 */
function openings(parts: Parts, lampsLit: boolean, detail: VehicleDetail): void {
  const low = detail === 'low';
  const frame = ([x0, x1, y0, y1]: readonly [number, number, number, number]): void => {
    const wide = 0.24;
    parts.enamel.push(
      ...[x0, x1 - wide].map((x) => slab(x, x + wide, y0, y1, FACE_Z - 0.75, FACE_Z + 0.12, SHADED_MINT)),
      ...[y0, y1 - wide].map((y) => slab(x0, x1, y, y + wide, FACE_Z - 0.75, FACE_Z + 0.12, SHADED_MINT)),
    );
  };
  frame([...WINDOW, WINDOW_SILL, HEAD]);
  frame([...HATCH, HATCH_SILL, HEAD]);
  sash(parts, FACE_Z - 0.5, [WINDOW[0] + 0.3, 57.6, WINDOW[1] - 0.3], [WINDOW_SILL + 0.3, HEAD - 0.28], STEEL, 0.12, 0.2, detail);
  // 外帶窗口：兩旁的玻璃拉門，中間開著；上面一格固定的玻璃。
  const [h0, h1] = HATCH;
  sash(parts, FACE_Z - 0.5, spread(h0 + 0.3, h1 - 0.3, 3), [7.1, HEAD - 0.28], STEEL, 0.1, 0.18, detail);
  for (const [a, b] of [[h0 + 0.3, h0 + 2.5], [h1 - 2.5, h1 - 0.3]] as const) {
    sash(parts, FACE_Z - 0.6, [a, b], [3.75, 7.05], STEEL, 0.1, 0.14, detail);
  }
  parts.trim.push(slab(h0 - 0.35, h1 + 0.35, 3.32, 3.48, FACE_Z - 0.7, 0.95, 0xcdc8bb));
  parts.metal.push(...[h0 + 0.5, (h0 + h1) / 2, h1 - 0.5].map((x) => only(block(x - 0.05, x + 0.05, 2.5, 3.32, FACE_Z, 0.7, 0x8f9492), 'front', 'left', 'right', 'down')));
  // 檯面上：吸管筒、餐巾盒、一杯聖代。
  parts.steel.push(crate(65, 65.6, 3.48, 3.95, 0.2, 0.55, STEEL), tube(0.13, 0.13, 0.5, 66.1, 3.48, 0.35, STEEL, low ? 5 : 8));
  parts.matte.push(tube(0.2, 0.09, 0.42, 68.9, 3.48, 0.4, 0xe9dcc2, low ? 5 : 8), tube(0.05, 0.22, 0.24, 68.9, 3.9, 0.4, 0xc77f86, low ? 5 : 8));
  for (const x of [64.6, 67.3, 70]) {
    const segments = low ? 7 : 16;
    parts.metal.push(tube(0.5, 0.56, 0.08, x, 0, 2.05, 0xa7acab, segments), tube(0.09, 0.09, 2.2, x, 0.08, 2.05, 0xb6bab9, low ? 4 : 8), tube(0.56, 0.5, 0.12, x, 2.26, 2.05, 0xb6bab9, segments));
    parts.enamel.push(tube(0.5, 0.56, 0.18, x, 2.38, 2.05, BERRY, segments), disc(0.5, x, 2.56, 2.05, shade(BERRY, 1.1), segments));
  }
  // 門、兩旁的玻璃、天花板、磨石子地上的一片雪花。
  const [d0, d1] = [PORCH[0] + 1.75, PORCH[1] - 1.75];
  // 門口裡只有反射進來的光：不鏽鋼的門框直接給亮度，不然會變成深藍色。
  const door = createParts();
  glassDoor(door, d0 + 0.1, d1 - 0.1, 7.6, DOOR_Z - 0.1, 0xffffff, d0 + 0.5);
  door.trim.push(rail(d0, d1, 7.6, 7.8, DOOR_Z - 0.2, DOOR_Z + 0.06, 0xffffff));
  parts.inside.push(...door.trim.map((piece, index) => glowing(piece, (lampsLit ? [0.62, 0.58, 0.5] : [0.24, 0.25, 0.235]).map((part) => part * (1 - 0.06 * (index % 3))) as [number, number, number])));
  parts.glass.push(...door.glass, panel(d0, d1, 7.75, SOFFIT, DOOR_Z - 0.12, 0xffffff));
  const [cx, cz] = [(PORCH[0] + PORCH[1]) / 2, -1.7];
  parts.trim.push(only(block(PORCH[0], PORCH[1], 0, 0.05, DOOR_Z - 0.2, FACE_Z, 0xd3c9b2), 'up'));
  const flake = spread(0, Math.PI * 2, 6).slice(0, -1).flatMap((angle) => {
    const at = (along: number, side: number): Vector3 => new Vector3(cx + Math.cos(angle) * along - Math.sin(angle) * side, 0.06, cz - Math.sin(angle) * along - Math.cos(angle) * side);
    const twig = (from: number, side: number): Vector3[] => {
      const points = [at(from, 0), at(from + 0.14, 0), at(from + 0.42, side * 0.3), at(from + 0.28, side * 0.3)];
      return side > 0 ? points : points.reverse();
    };
    return [[at(0.1, -0.05), at(1.15, -0.05), at(1.15, 0.05), at(0.1, 0.05)], ...(low ? [] : [twig(0.55, 1), twig(0.55, -1), twig(0.25, 1), twig(0.25, -1)])];
  });
  parts.trim.push(polygons(flake, 0x5f8f7f));
}

/** 站在雨遮上的大甜筒：斜格紋的餅乾筒、三球冰淇淋與一顆櫻桃。 */
function giantCone(parts: Parts, x: number, detail: VehicleDetail): void {
  const [z, tip, rim, radius] = [0.95, 10.45, 13.1, 0.86];
  const [around, rows] = detail === 'low' ? [8, 2] : [16, 6];
  const at = (turn: number, t: number): Vector3 => {
    const [angle, reach] = [(turn / around) * Math.PI * 2, 0.12 + (radius - 0.12) * t];
    return new Vector3(x + Math.sin(angle) * reach, tip + (rim - tip) * t, z + Math.cos(angle) * reach);
  };
  const [faces, colors]: [Vector3[][], number[]] = [[], []];
  for (let row = 0; row < rows; row += 1) {
    for (let turn = 0; turn < around; turn += 1) {
      const [low, high] = [row / rows, (row + 1) / rows];
      faces.push([at(turn, low), at(turn + 1, low), at(turn + 1, high), at(turn, high)]);
      colors.push((turn + row) % 2 === 0 ? 0xc08a4b : 0xa8713a);
    }
  }
  const [long, tall] = detail === 'low' ? [7, 4] : [16, 10];
  const scoop = (size: number, dx: number, y: number, color: number) => tinted(new SphereGeometry(size, long, tall).translate(x + dx, y, z), color);
  parts.matte.push(polygons(faces, colors), tube(0.98, 0.88, 0.3, x, rim - 0.18, z, 0xb67f43, long));
  parts.trim.push(scoop(0.96, 0, 13.45, 0xe9ddc0), scoop(0.84, 0.08, 14.35, 0xc98088), scoop(0.62, -0.05, 15.05, 0x93b89c));
  parts.enamel.push(tinted(new SphereGeometry(0.19, detail === 'low' ? 4 : 9, detail === 'low' ? 3 : 6).translate(x - 0.05, 15.72, z), 0x9a2330));
}

export function iceCreamShop(parts: Parts, { detail, lampsLit }: BuildingOptions): void {
  tiledWalls(parts, detail);
  canopy(parts, lampsLit, detail);
  openings(parts, lampsLit, detail);
  giantCone(parts, 55.6, detail);
  parts.letters.push(lettering(signText('post_office', 'SNOWDRIFT ICE CREAM'), { x: 69.4, y: 11.55, z: FACE_Z, height: 1.55, depth: 0.32, color: BERRY }, detail));
  addressPlate(parts, 72.4, 7.4, FACE_Z);
  shell(parts, parts.brick, { x0: X0, x1: X1, back: BACK, front: FACE_Z - 0.05, base: 0, top: TOP - 0.05, deck: DECK, color: 0xc7a58c, cap: { height: 0.3, out: 0, color: 0xaeb2ae } });
  roofing(parts, [X0, X1], [BACK, FACE_Z], DECK, 0xd3d1c8, detail);
  rooftopUnit(parts, 74, DECK, -26, 9, detail);
  // 冰櫃的兩台冷凝機。
  parts.metal.push(...[60, 64.5].map((x) => only(block(x - 1.6, x + 1.6, DECK, DECK + 2.6, -33, -30.4, 0xb4b8b2), 'front', 'left', 'right', 'up', 'back')));
  roofVent(parts, 57, DECK, -16, 0.5, detail);
  parts.inside.push(...iceCreamRoom([X0 + 0.6, X1 - 0.6], detail));
}

export const iceCreamCover = { x0: X0 + 0.7, x1: X1 - 0.7, y: SOFFIT } as const;
