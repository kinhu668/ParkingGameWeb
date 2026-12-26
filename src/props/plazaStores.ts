// 1-2 餐車日北邊的三間店，三個屋主在不同年代各自改裝的：左邊日式的麵館（燒黑的木板、杉木格柵、薄鐵雨遮）、
// 中間的老書店（漆成米白的磚、藍綠色的木造店面）、右邊奶油黃的麵包店（白框大窗、條紋布棚）。
// 共用的零件在 storefrontKit.ts，玻璃後面的店內在 plazaInterior.ts。
// 單位是英尺，最後整組換成公尺。本地座標：正面的外緣是 z = 0、朝 +Z（停車場）；x 往看的人的右手邊，原點在整排的中點；y = 0 是店前走道的頂面。
import { CircleGeometry, Color, Float32BufferAttribute, SphereGeometry, TorusGeometry, Vector3, type BufferGeometry, type Group } from 'three';
import { createRng, type Rng } from '../core/rng';
import { signText } from '../level/environmentSigns';
import type { VehicleDetail } from '../render/quality';
import { createShrubCluster } from './foliage';
import { glowing, pick, plain } from './interiorKit';
import { tinted } from './lotProps';
import { bar, block, only, type Point } from './partShapes';
import { bakeryInterior, bookInterior, bookRow, foldedCrane, loaf, noodleInterior, type Bay } from './plazaInterior';
import { lettering } from './signLetters';
import {
  addParts,
  addressPlate,
  airConditioner,
  assembleBuilding,
  bench,
  createParts,
  disc,
  downspout,
  electricalBox,
  glazing,
  gooseneck,
  hoseBib,
  joint,
  louver,
  MEMBRANE,
  panel,
  roofVent,
  shell,
  skylight,
  stain,
  tube,
  wall,
  type BuildingOptions,
  type Opening,
  type Parts,
} from './storefrontKit';
import { polygons, shade } from './victorianHouse';

const DEPTH_FT = 42;
/** 平面圖或立面圖上的一點。 */
export type Spot = readonly [number, number];
type Box = readonly [x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: number];

// ── 三間店都用的小工具 ───────────────────────────────────────────────────

/** 貼在牆上的一塊：背面看不到。 */
export const slab = (...box: Box): BufferGeometry => only(block(...box), 'front', 'left', 'right', 'up', 'down');
/** 上下兩端接著別的東西的直料，與左右兩端接著別的東西的橫料。 */
export const post = (...box: Box): BufferGeometry => only(block(...box), 'front', 'left', 'right');
export const rail = (...box: Box): BufferGeometry => only(block(...box), 'front', 'up', 'down');
/** 放在走道上的一塊：底下與背面看不到。 */
export const crate = (...box: Box): BufferGeometry => only(block(...box), 'front', 'left', 'right', 'up');

/** 細的、薄的料：low 只畫正面，側面近看才需要。 */
export const thin = (detail: VehicleDetail, shape: (...box: Box) => BufferGeometry, ...box: Box): BufferGeometry => (detail === 'low' ? only(block(...box), 'front') : shape(...box));

/** from 到 to 平均分成 count 段的每一個分點，含兩端。 */
export const spread = (from: number, to: number, count: number): number[] =>
  Array.from({ length: count + 1 }, (_, index) => from + ((to - from) * index) / count);

export const quad = (x0: number, x1: number, y0: number, y1: number, z: number): Vector3[] => [
  new Vector3(x0, y0, z),
  new Vector3(x1, y0, z),
  new Vector3(x1, y1, z),
  new Vector3(x0, y1, z),
];

/** 一排直的木板：板與板之間一道暗縫，每一塊的深淺不同。 */
function boards(x0: number, x1: number, y0: number, y1: number, z: number, width: number, color: number, rng: Rng): BufferGeometry[] {
  const edges = spread(x0, x1, Math.max(1, Math.round((x1 - x0) / width)));
  const faces = edges.slice(0, -1).map((left, index) => quad(left + 0.02, (edges[index + 1] ?? left) - 0.02, y0, y1, z));
  return [panel(x0, x1, y0, y1, z - 0.03, shade(color, 0.3)), polygons(faces, faces.map(() => shade(color, 0.78 + 0.44 * rng())))];
}

/** 分格的玻璃窗；low 的窗格只有正面。 */
export function sash(parts: Parts, z: number, xs: readonly number[], ys: readonly number[], color: number, width: number, depth: number, detail: VehicleDetail): void {
  if (detail === 'high') {
    glazing(parts, z, xs, ys, color, width, depth);
    return;
  }
  const [left, right, low, high] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const front = z + depth / 2;
  parts.glass.push(panel(left, right, low, high, z, 0xffffff));
  parts.trim.push(polygons([...xs.map((x) => quad(x - width / 2, x + width / 2, low, high, front)), ...ys.map((y) => quad(left, right, y - width / 2, y + width / 2, front - 0.03))], color));
}

/**
 * 牆面上的一層漆：沿著原來的面往外浮一點的半透明薄膜，蓋掉磚與磚之間的色差，磚縫還隱約看得到。
 * 與水痕用同一種材質；它的底色是深褐色（0x2e281f），先除回去。
 */
export function paintFilm(under: BufferGeometry, hex: number, cover: number): BufferGeometry {
  const film = under.clone().deleteAttribute('uv');
  const [positions, normals, paint, base] = [film.getAttribute('position'), film.getAttribute('normal'), new Color(hex), new Color(0x2e281f)];
  for (let index = 0; index < positions.count; index += 1) {
    positions.setXYZ(index, positions.getX(index) + normals.getX(index) * 0.02, positions.getY(index) + normals.getY(index) * 0.02, positions.getZ(index) + normals.getZ(index) * 0.02);
  }
  const rgba = Array.from({ length: positions.count }, () => [paint.r / base.r, paint.g / base.g, paint.b / base.b, cover]).flat();
  return film.setAttribute('color', new Float32BufferAttribute(rgba, 4));
}

/** 葉叢、漆過的磚乘上一個顏色（幾何自己帶著明暗；大於 1 就是提亮）。 */
export function repaint(geometry: BufferGeometry, paint: Color): BufferGeometry {
  const colors = geometry.getAttribute('color');
  for (let index = 0; index < colors.count; index += 1) {
    colors.setXYZ(index, colors.getX(index) * paint.r, colors.getY(index) * paint.g, colors.getZ(index) * paint.b);
  }
  return geometry;
}

/** 把一組在原點做好的零件（正面朝 +Z、從 x = 0 往右）轉到平面上 from → to 那一段。 */
export function place(parts: Parts, local: Parts, [ax, az]: Spot, [bx, bz]: Spot): void {
  const turn = Math.atan2(az - bz, bx - ax);
  addParts(parts, local, (piece) => piece.rotateY(turn).translate(ax, 0, az));
}

interface Coping {
  readonly height: number;
  readonly out: number;
  readonly color: number;
}

/** 造型女兒牆：outline 由左到右是牆頂的折線。正面的牆從 base 往上、背面貼防水布，壓頂沿著折線走，一段一塊、深淺不同。 */
export function shapedParapet(parts: Parts, walls: BufferGeometry[], outline: readonly Spot[], base: number, front: number, color: number, cap: Coping, rng: Rng): void {
  const back = front - 0.9;
  const segments = outline.slice(0, -1).map((from, index) => [from, outline[index + 1] ?? from] as const);
  const normals = segments.map(([[ax, ay], [bx, by]]): Spot => {
    const length = Math.hypot(bx - ax, by - ay);
    return [(ay - by) / length, (bx - ax) / length];
  });
  // 壓頂的上緣：每個折點沿著兩段法線的中間往外推，厚度才一致。
  const tops = outline.map(([x, y], index): Spot => {
    const [ax, ay] = normals[Math.max(0, index - 1)] ?? [0, 1];
    const [bx, by] = normals[Math.min(normals.length - 1, index)] ?? [0, 1];
    const push = cap.height / (1 + ax * bx + ay * by);
    return [x + (ax + bx) * push, y + (ay + by) * push];
  });
  const at = ([x, y]: Spot, z: number): Vector3 => new Vector3(x, y, z);
  const [faces, lining, stones, paints]: [Vector3[][], Vector3[][], Vector3[][], number[]] = [[], [], [], []];
  for (const [index, [from, to]] of segments.entries()) {
    const [over, next] = [tops[index] ?? from, tops[index + 1] ?? to];
    if (to[0] - from[0] > 0.01) {
      faces.push([at([from[0], base], front), at([to[0], base], front), at(to, front), at(from, front)]);
      lining.push([at([to[0], base], back), at([from[0], base], back), at(from, back), at(to, back)]);
    }
    const [near, far] = [front + cap.out, back - cap.out];
    stones.push(
      [at(from, near), at(to, near), at(next, near), at(over, near)],
      [at(over, near), at(next, near), at(next, far), at(over, far)],
      [at(from, front), at(to, front), at(to, near), at(from, near)],
      [at(to, far), at(from, far), at(over, far), at(next, far)],
    );
    const tone = shade(cap.color, 0.92 + 0.14 * rng());
    paints.push(tone, tone, shade(tone, 0.8), tone);
  }
  walls.push(polygons(faces, color));
  parts.gravel.push(polygons(lining, shade(MEMBRANE, 0.84)));
  parts.stone.push(polygons(stones, paints));
}

/** 木框玻璃門：兩旁的直梃、上下冒頭、下半的嵌板、玻璃、把手與踢腳的銅板。handleX 是把手的位置。 */
export function timberDoor(parts: Parts, x0: number, x1: number, height: number, z: number, color: number, handleX: number, detail: VehicleDetail): void {
  const [stile, panelTop, brass] = [0.4, 2.5, 0xd3c193];
  parts.glass.push(panel(x0, x1, panelTop, height, z, 0xffffff));
  parts.matte.push(
    post(x0 + 0.02, x0 + stile, 0.06, height, z - 0.09, z + 0.09, color),
    post(x1 - stile, x1 - 0.02, 0.06, height, z - 0.09, z + 0.09, color),
    thin(detail, rail, x0 + stile, x1 - stile, height - stile, height, z - 0.09, z + 0.08, color),
    thin(detail, rail, x0 + stile, x1 - stile, 0.06, panelTop - 0.2, z - 0.09, z + 0.03, shade(color, 0.86)),
    thin(detail, rail, x0 + stile, x1 - stile, panelTop - 0.32, panelTop, z - 0.09, z + 0.08, color),
    thin(detail, slab, x0 + stile + 0.2, x1 - stile - 0.2, 1, panelTop - 0.5, z + 0.03, z + 0.08, color),
  );
  parts.steel.push(thin(detail, slab, x0 + 0.1, x1 - 0.1, 0.12, 0.64, z + 0.08, z + 0.11, brass), thin(detail, slab, handleX - 0.05, handleX + 0.05, 2.9, 4.4, z + 0.18, z + 0.28, brass));
}

/** 牆上的鐵壁燈：背板、斜頂、燈罩與外面的細框。 */
export function wallLantern(parts: Parts, x: number, y: number, z: number, lampsLit: boolean, detail: VehicleDetail): void {
  const iron = 0x2a2622;
  const roof = (reach: number, up: number): Vector3[] => [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([dx = 0, dz = 0]) => new Vector3(x + dx * reach, y + up, z + 0.36 + dz * reach));
  const [eave, peak] = [roof(0.3, 1.05), roof(0.07, 1.36)];
  parts.metal.push(
    thin(detail, slab, x - 0.14, x + 0.14, y - 0.1, y + 1.3, z, z + 0.07, iron),
    polygons(eave.map((from, index) => [from, eave[(index + 1) % 4] ?? from, peak[(index + 1) % 4] ?? from, peak[index] ?? from]), iron),
    thin(detail, slab, x - 0.22, x + 0.22, y, y + 0.1, z + 0.14, z + 0.58, iron),
    ...[-0.2, 0.2].map((dx) => thin(detail, post, x + dx - 0.025, x + dx + 0.025, y + 0.1, y + 1.05, z + 0.51, z + 0.56, iron)),
    thin(detail, slab, x - 0.2, x + 0.2, y + 0.55, y + 0.6, z + 0.16, z + 0.555, iron),
  );
  parts.inside.push(glowing(post(x - 0.19, x + 0.19, y + 0.1, y + 1.04, z + 0.17, z + 0.53, 0xffffff), lampsLit ? [2.8, 2, 1.05] : [0.72, 0.64, 0.46]));
}

// ── 麵館 ─────────────────────────────────────────────────────────────────

const PLASTER = 0xe8dfcc;
const CHARRED = 0x3a342f;
const CEDAR = 0xab7a50;
const BLACK_STEEL = 0x1d1f20;
/** 麵館的兩段：粉牆的一段，與入口那一塊比較高、凸出來的黑木板。 */
const NOODLES = { x0: -105, x1: -42, top: 17.3, deck: 14.8 } as const;
const ENTRY = { x0: -61, x1: -42, top: 19, deck: 17.4 } as const;
const NOODLE_WINDOW = [-102.6, -66.4] as const satisfies Bay;

/** 圓紙燈籠：米黃的紙、一圈一圈的竹骨、上下的黑圈與吊繩。白天朝天的那面亮；開燈後光從裡面透出來。 */
function paperLantern(parts: Parts, x: number, y: number, z: number, ceiling: number, lampsLit: boolean, detail: VehicleDetail): void {
  const [radius, squash] = [0.72, 0.9];
  const [around, rows] = detail === 'low' ? [6, 4] : [11, 7];
  const paper = tinted(new SphereGeometry(radius, around, rows), 0xffffff);
  const [positions, colors] = [paper.getAttribute('position'), paper.getAttribute('color')];
  const [red, green, blue] = lampsLit ? [2.6, 1.85, 0.95] : [0.84, 0.7, 0.48];
  for (let index = 0; index < positions.count; index += 1) {
    const [px, py, pz] = [positions.getX(index) / radius, positions.getY(index) / radius, positions.getZ(index) / radius];
    const light = lampsLit ? 1 - 0.3 * Math.abs(py + 0.2) : 0.74 + 0.2 * py + 0.3 * Math.max(0, pz * 0.6 - px * 0.7);
    colors.setXYZ(index, light * red, light * green, light * blue);
  }
  parts.inside.push(plain(paper.scale(1, squash, 1).translate(x, y, z)));
  if (detail === 'high') {
    // 竹骨：貼在紙面上的細圈，只做朝外的半圈。
    const at = (turn: number, up: number): Vector3 => {
      const reach = Math.sqrt(radius ** 2 - up ** 2) + 0.006;
      return new Vector3(x + Math.sin(turn) * reach, y + up * squash, z + Math.cos(turn) * reach);
    };
    const turns = spread(-1.75, 1.75, 6);
    const ribs = spread(-0.8, 0.8, 8).flatMap((level) =>
      turns.slice(0, -1).map((turn, index) => {
        const [low, high, next] = [level * radius - 0.011, level * radius + 0.011, turns[index + 1] ?? turn];
        return [at(turn, low), at(next, low), at(next, high), at(turn, high)];
      }),
    );
    parts.inside.push(glowing(polygons(ribs, 0xffffff), [red * 0.56, green * 0.52, blue * 0.48]));
  }
  for (const at of detail === 'low' ? [y - radius * 0.94] : [y + radius * 0.8, y - radius * 0.94]) {
    parts.matte.push(tube(0.27, 0.27, 0.1, x, at, z, BLACK_STEEL, detail === 'low' ? 4 : 7));
  }
  parts.matte.push(thin(detail, post, x - 0.02, x + 0.02, y + radius * 0.8, ceiling, z - 0.02, z + 0.02, BLACK_STEEL));
}

/** 麵館：米白的粉牆與長排的杉木窗、入口那一塊燒黑的木板、連成一線的薄鐵雨遮、燈籠與暖簾。 */
function noodles(parts: Parts, lampsLit: boolean, detail: VehicleDetail): void {
  const rng = createRng(0x9c4a);
  const [wallZ, entryZ, screen] = [-1.2, -0.35, -64.6];
  const boardWidth = detail === 'low' ? 1.1 : 0.54;
  shell(parts, parts.stucco, { ...NOODLES, back: -DEPTH_FT, front: wallZ, base: 0, color: PLASTER, cap: { height: 0.28, out: 0.2, color: BLACK_STEEL } });
  shell(parts, parts.trim, { ...ENTRY, back: -13, front: entryZ, base: NOODLES.deck, color: CHARRED, cap: { height: 0.24, out: 0.1, color: BLACK_STEEL } });

  // 粉牆：窗上一整條，分割縫把它分成四塊；一隻折紙鶴的鐵片浮雕。
  const [glass0, glass1] = NOODLE_WINDOW;
  parts.stucco.push(panel(NOODLES.x0, screen, 10.6, 17.02, wallZ, PLASTER));
  for (const x of spread(NOODLES.x0, screen, 4).slice(1, -1)) {
    parts.stucco.push(joint(x - 0.04, x + 0.04, 10.92, 17.02, wallZ, PLASTER));
  }
  parts.trim.push(foldedCrane(5, 0x4a4643).translate(-84.8, 13.75, wallZ + 0.1));
  // 雨遮底下的牆墩釘黑木板：那裡只照得到藍的天光，粉牆會變成藍牆。
  parts.trim.push(rail(glass0, glass1, 10.4, 10.62, -2.5, wallZ + 0.06, CHARRED));
  for (const [left, right] of [[NOODLES.x0 + 0.02, glass0], [glass1, screen]] as const) {
    parts.trim.push(post(left, right, 0, 10.62, -2.5, wallZ, shade(CHARRED, 0.6)), ...boards(left, right, 0, 10.62, wallZ + 0.06, boardWidth, CHARRED, rng));
  }

  // 長窗：混凝土腳、燒黑木板的窗下牆、杉木窗台與窗框；上面的氣窗前一道一道細格柵。
  const mullions = spread(glass0 + 0.15, glass1 - 0.15, 6);
  parts.stone.push(rail(glass0, glass1, 0, 0.45, -2.4, -1.55, 0x6a665e));
  parts.trim.push(...boards(glass0, glass1, 0.45, 1.5, -1.7, boardWidth, CHARRED, rng), rail(glass0, glass1, 1.5, 1.7, -2.4, -1.4, CEDAR));
  sash(parts, -2.1, mullions, [1.8, 8, 10.28], CEDAR, 0.27, 0.5, detail);
  for (let x = glass0 + 0.5; x < glass1 - 0.3; x += detail === 'low' ? 1.3 : 0.52) {
    parts.trim.push(thin(detail, post, x - 0.045, x + 0.045, 8.12, 10.16, -1.92, -1.78, shade(CEDAR, 0.9 + 0.2 * rng())));
  }
  const posts = mullions.filter((_, index) => index % 2 === 0);
  parts.trim.push(...posts.map((x) => post(x - 0.27, x + 0.27, 0, 10.4, -2.2, -1.32, shade(CEDAR, 0.94))));

  // 入口：燒黑的直木板，左邊一片從地面到頂的杉木格柵站在牆前面。
  const [door0, door1, doorTop] = [-55.1, -46.9, 8.8];
  parts.trim.push(
    only(block(ENTRY.x0, ENTRY.x1, 0, NOODLES.deck, -1.4, entryZ, shade(CHARRED, 0.8)), 'left', 'right'),
    panel(screen, ENTRY.x0, 0, 17.1, wallZ, shade(CHARRED, 0.6)),
    panel(ENTRY.x0, door0, 0, 10.6, entryZ - 0.02, shade(CHARRED, 0.6)),
    ...boards(ENTRY.x0, ENTRY.x1, 10.6, 18.78, entryZ, boardWidth, CHARRED, rng),
    ...boards(door0, door1, doorTop, 10.6, entryZ, boardWidth, CHARRED, rng),
    ...boards(door1, ENTRY.x1, 0, 10.6, entryZ, boardWidth, CHARRED, rng),
    wall([door0, door1, -0.1, doorTop], entryZ + 0.04, CEDAR, [[door0, door1, -0.1, doorTop]], 2.1),
  );
  for (const [left, right, low, high] of [[screen, door0 - 0.45, 0.25, 10.45], [screen, ENTRY.x0 - 0.12, 10.95, 17.6]] as const) {
    const pitch = detail === 'low' ? 0.62 : 0.3;
    for (let x = left + 0.08; x < right; x += pitch) {
      parts.trim.push(post(x - pitch * 0.25, x + pitch * 0.25, low, high, -0.3, -0.02, shade(CEDAR, 0.82 + 0.34 * rng())));
    }
    for (const y of [low + 0.7, high - 0.7]) {
      parts.trim.push(rail(left, right, y, y + 0.22, -0.42, -0.31, shade(CEDAR, 0.6)));
    }
  }

  // 兩扇杉木格子拉門、上面的橫木，前面掛著靛藍的暖簾。
  const leaf = (x0: number, x1: number, z: number, pull: number): void => {
    parts.glass.push(panel(x0, x1, 1.6, 7.8, z, 0xffffff));
    parts.trim.push(
      ...[x0, x1 - 0.26].map((x) => post(x, x + 0.26, 0.05, 7.8, z - 0.08, z + 0.09, CEDAR)),
      rail(x0, x1, 0.05, 1.7, z - 0.08, z + 0.07, shade(CEDAR, 0.9)),
      rail(x0, x1, 7.55, 7.8, z - 0.08, z + 0.07, CEDAR),
      ...spread(x0 + 0.26, x1 - 0.26, detail === 'low' ? 3 : 8).slice(1, -1).map((x) => post(x - 0.035, x + 0.035, 1.7, 7.55, z, z + 0.07, CEDAR)),
      slab(pull - 0.05, pull + 0.05, 2.8, 4.7, z + 0.09, z + 0.17, BLACK_STEEL),
    );
  };
  leaf(door0 + 0.05, -50.85, -2.4, -51.05);
  leaf(-51.15, door1 - 0.05, -2.15, -50.95);
  parts.trim.push(rail(door0, door1, 7.8, doorTop, -2.5, -2, shade(CEDAR, 0.8)));
  const [rod, indigo] = [8.45, 0x4b4454];
  parts.trim.push(rail(door0, door1, rod, rod + 0.09, -0.8, -0.71, 0x8a6236));
  const cloths = spread(door0 + 0.15, door1 - 0.15, 5);
  for (const [index, left] of cloths.slice(0, -1).entries()) {
    const width = (cloths[index + 1] ?? left) - left - 0.07;
    const folds = detail === 'low' ? 1 : 4;
    const hem = 6.15 + 0.08 * rng();
    // 布順著風往外飄一點，折子一深一淺。
    const at = (fold: number, y: number): Vector3 =>
      new Vector3(left + (width * fold) / folds, y, -0.7 + ((rod - y) / 2.3) * (0.14 + 0.05 * index) + 0.05 * Math.sin(fold * 2.1 + index * 1.7));
    const faces = Array.from({ length: folds }, (_, fold) => [at(fold, hem), at(fold + 1, hem), at(fold + 1, rod), at(fold, rod)]);
    parts.matte.push(polygons(faces, faces.map(() => shade(indigo, 0.84 + 0.36 * rng()))));
  }

  // 薄鐵雨遮：槽鋼收邊、底面是杉木板，三角形的托架釘在柱子上。
  const [canopy0, canopy1, low, high, front] = [-104, -42.6, 10.5, 10.92, 3.9];
  parts.trim.push(
    slab(canopy0, canopy1, low, high, front - 0.12, front, BLACK_STEEL),
    ...[low, high - 0.05].map((y) => rail(canopy0, canopy1, y, y + 0.05, front, front + 0.13, shade(BLACK_STEEL, 1.3))),
    only(block(canopy0, canopy1, low + 0.13, high - 0.08, wallZ, front - 0.1, BLACK_STEEL), 'up', 'down', 'left', 'right'),
  );
  for (const [index, z] of spread(wallZ, front - 0.12, detail === 'low' ? 3 : 9).slice(0, -1).entries()) {
    const deep = (front - 0.12 - wallZ) / (detail === 'low' ? 3 : 9);
    const faces = spread(canopy0, canopy1, 5).slice(0, -1).map((x, piece) => {
      const [from, to] = [x + ((index * 3 + piece) % 4), x + (canopy1 - canopy0) / 5 + ((index * 3 + piece + 1) % 4)];
      const right = Math.min(to, canopy1);
      return [new Vector3(from, low + 0.1, z), new Vector3(right, low + 0.1, z), new Vector3(right, low + 0.1, z + deep - 0.03), new Vector3(from, low + 0.1, z + deep - 0.03)];
    });
    parts.trim.push(polygons(faces, faces.map(() => shade(CEDAR, 0.86 + 0.3 * rng()))));
  }
  for (const [x, z] of [...posts.map((at) => [at, -1.32] as const), [door0 - 0.3, -0.02] as const, [door1 + 0.3, entryZ] as const]) {
    parts.trim.push(
      slab(x - 0.13, x + 0.13, 8.5, low, z, z + 0.12, BLACK_STEEL),
      only(bar([x, 8.75, z], [x, low - 0.12, 2.75], 0.16, BLACK_STEEL), 'left', 'right', 'up', 'down'),
      only(block(x - 0.09, x + 0.09, low - 0.18, low, z, front - 0.12, BLACK_STEEL), 'left', 'right', 'down', 'front'),
    );
  }
  for (const x of spread(-99.55, -45, 9)) {
    paperLantern(parts, x, 9.3, 1.55, low, lampsLit, detail);
  }

  // 招牌：兩行白字直接立在黑木板上，上面一條細長的燈。
  const [first = '', second = ''] = signText('open_lot', 'PAPER CRANE NOODLES').split(/ (?=NOODLES)/);
  const middle = (ENTRY.x0 + ENTRY.x1) / 2;
  parts.letters.push(
    lettering(first, { x: middle, y: 15.35, z: entryZ + 0.02, height: 1.95, depth: 0.24, color: 0xf2ecdd }, detail),
    lettering(second, { x: middle, y: 12.45, z: entryZ + 0.02, height: 1.95, depth: 0.24, color: 0xf2ecdd, tracking: 0.4 }, detail),
  );
  parts.trim.push(
    slab(-59, -44, 18.12, 18.24, 0.5, 0.64, BLACK_STEEL),
    ...[-58, middle, -45].map((x) => only(block(x - 0.05, x + 0.05, 18.13, 18.23, entryZ, 0.5, BLACK_STEEL), 'left', 'right', 'up')),
  );
  parts.inside.push(glowing(only(block(-58.9, -44.1, 18.09, 18.11, 0.51, 0.63, 0xffffff), 'down', 'front'), lampsLit ? [3, 2.4, 1.5] : [0.5, 0.49, 0.45]));

  // 門右邊的菜單：木框裡六碗不同的麵，只有圖。
  const [menuX, menuZ] = [-44.5, entryZ + 0.06];
  parts.trim.push(slab(menuX - 1.35, menuX + 1.35, 3.2, 6.6, entryZ, menuZ, CEDAR), panel(menuX - 1.22, menuX + 1.22, 3.33, 6.47, menuZ + 0.02, 0x1f1d1b));
  for (const [index, broth] of [0xc98a45, 0x8a3b26, 0xe0c690, 0x6b4a2c, 0xd9a04c, 0xb5522e].entries()) {
    const [x, y] = [menuX + (index % 2 === 0 ? -0.58 : 0.58), 5.86 - Math.floor(index / 2) * 0.98];
    const round = (radius: number, out: number, dx: number, dy: number, color: number): BufferGeometry =>
      tinted(new CircleGeometry(radius, detail === 'low' ? 7 : 14).translate(x + dx, y + dy, menuZ + out), color);
    parts.matte.push(round(0.45, 0.04, 0, 0, index % 3 === 0 ? 0xb03a2a : 0xe8e2d2), round(0.37, 0.06, 0, 0, broth));
    if (detail === 'high') {
      // 一片叉燒、半顆蛋、插在碗邊的海苔：大小形狀都不同，才不會像兩隻眼睛。
      parts.matte.push(round(0.18, 0.08, -0.09, -0.1, 0xb98468), round(0.09, 0.1, 0.17, -0.14, 0xf0dfae), panel(x + 0.02, x + 0.27, y + 0.06, y + 0.36, menuZ + 0.08, 0x26302a));
    }
  }
  addressPlate(parts, menuX, 7.35, entryZ);

  downspout(parts, -104.1, wallZ, 17, BLACK_STEEL, detail);
  hoseBib(parts, -103.1, wallZ);
  louver(parts, -69.4, 14.9, wallZ, 2.2, 1.1, 0xcfc6b3, detail);
  parts.stains.push(
    stain(-97, 11, 16.95, 6, 2.8, wallZ, 41),
    stain(-88, 9, 16.95, 5, 1.7, wallZ, 42),
    stain(-74, 12, 16.95, 7, 3.4, wallZ, 43),
    stain((glass0 + glass1) / 2, glass1 - glass0, 1.5, 9, 0.8, -1.68, 44),
  );
}

// ── 書店 ─────────────────────────────────────────────────────────────────

const PAINTED_BRICK = 0xe9dcc0;
const RAW_BRICK = 0x8f5a46;
const TEAL = 0x1b5557;
const GOLD = 0xc9a357;
const CAST_STONE = 0xc4b79e;
/** 漆過的磚比原來的磚亮幾倍。 */
const PAINT_LIFT = 1.35;
const BOOKS = { x0: -42, x1: 26, top: 22 } as const;
/** 店面的中線、四面櫥窗的左右兩端，與中間內縮的入口（前面寬、門那一端窄）。 */
const BOOK_CENTER = -8;
const BOOK_WINDOWS = [[-37.5, -27.45], [-26.35, -16.3], [0.3, 10.35], [11.45, 21.5]] as const satisfies readonly Bay[];
const RECESS = { x0: -15.2, x1: -0.8, door0: -11.3, door1: -4.7, front: -0.85, back: -6.4, soffit: 10.32 } as const;

/** 書店的一面櫥窗：石腳、嵌板的窗下牆、窗台、大玻璃、上面一排小格的氣窗。入口兩旁的那兩面是斜的。 */
function shopWindow(parts: Parts, from: Spot, to: Spot, panes: number, detail: VehicleDetail): void {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const local = createParts();
  local.stone.push(thin(detail, rail, 0, length, 0, 0.42, -0.4, 0.08, 0x57544e));
  local.matte.push(
    thin(detail, rail, 0, length, 0.42, 2.34, -0.4, -0.12, shade(TEAL, 0.82)),
    thin(detail, rail, 0, length, 0.42, 0.72, -0.12, 0, TEAL),
    thin(detail, rail, 0, length, 2.04, 2.34, -0.12, 0, TEAL),
    rail(0, length, 2.34, 2.54, -0.8, 0.2, shade(TEAL, 1.15)),
    rail(0, length, 8.36, 8.68, -0.95, -0.35, TEAL),
    thin(detail, rail, 0, length, 8.44, 8.52, -0.35, -0.29, GOLD),
  );
  const cells = spread(0, length, detail === 'low' ? 1 : panes);
  for (const [index, x] of cells.entries()) {
    local.matte.push(thin(detail, post, Math.max(0, x - 0.17), Math.min(length, x + 0.17), 0.72, 2.04, -0.12, 0, TEAL));
    const next = cells[index + 1];
    if (next !== undefined) {
      local.matte.push(thin(detail, slab, x + 0.42, next - 0.42, 0.98, 1.78, -0.12, -0.05, shade(TEAL, 1.12)));
    }
  }
  sash(local, -0.75, spread(0.08, length - 0.08, panes), [2.6, 8.36], TEAL, 0.17, 0.3, detail);
  sash(local, -0.75, spread(0.08, length - 0.08, panes * (detail === 'low' ? 2 : 3)), [8.72, 10.34], TEAL, 0.11, 0.22, detail);
  place(parts, local, from, to);
}

/** 入口地上的小磚：米白的底、邊上一圈藍綠，中間零星幾塊深色的花。越往裡越窄，靠邊的磚切成斜的。 */
function tileFloor(parts: Parts, detail: VehicleDetail): void {
  const { x0, x1, door0, door1, front, back } = RECESS;
  const size = detail === 'low' ? 1.4 : 0.42;
  const near = -0.5;
  const side = (z: number, a: number, b: number): number => a + ((b - a) * Math.max(0, front - z)) / (front - back);
  const [faces, colors]: [Vector3[][], number[]] = [[], []];
  const rng = createRng(0x711e);
  const rows = Math.round((near - back) / size);
  const columns = Math.ceil((x1 - x0) / 2 / size);
  const gap = 0.018;
  for (let row = 0; row < rows; row += 1) {
    const [z0, z1] = [near - row * size - gap, near - (row + 1) * size + gap];
    const inset = size * 1.2;
    for (let column = -columns; column < columns; column += 1) {
      const [left, right] = [BOOK_CENTER + column * size + gap, BOOK_CENTER + (column + 1) * size - gap];
      const clip = (x: number, z: number): number => Math.min(side(z, x1, door1) - 0.05, Math.max(side(z, x0, door0) + 0.05, x));
      if (clip(right, z1) - clip(left, z1) < 0.03) {
        continue;
      }
      const middle = (left + right) / 2;
      const border = row === 1 || middle < side(z0, x0, door0) + inset || middle > side(z0, x1, door1) - inset;
      const flower = (column + 60) % 6 === 3 && row % 6 === 4;
      faces.push([[left, z0], [right, z0], [right, z1], [left, z1]].map(([x = 0, z = 0]) => new Vector3(clip(x, z), 0.09, z)));
      colors.push(shade(border || flower ? TEAL : 0xd8cdb4, 0.86 + 0.24 * rng()));
    }
  }
  const grout = [[x0, near], [x1, near], [x1, front], [door1, back], [door0, back], [x0, front]] as const;
  parts.stone.push(polygons([grout.map(([x, z]) => new Vector3(x, 0.05, z))], 0x6f695e));
  parts.enamel.push(polygons(faces, colors));
}

/** 貼在櫥窗玻璃裡側的活動傳單：底色、一條色帶、一塊圖，沒有字。 */
function flyers(parts: Parts, from: Spot, to: Spot, detail: VehicleDetail): void {
  const rng = createRng(0xf1e5);
  const local = createParts();
  const [faces, colors]: [Vector3[][], number[]] = [[], []];
  const sheets = [
    [0.55, 2.95, 0xe9dfc6, 0xb5483a],
    [1.3, 3.2, 0xd9a83e, 0x2c4a5e],
    [0.7, 4.15, 0x9fb7a8, 0xf0e8d4],
    [4.9, 2.9, 0xe9dfc6, 0x3f6f68],
    [5.6, 3.05, 0xc96a4a, 0xf0e8d4],
  ] as const;
  for (const [x, y, paper, ink] of sheets) {
    const [wide, tall] = [0.56 + 0.12 * rng(), 0.78 + 0.16 * rng()];
    faces.push(
      quad(x, x + wide, y, y + tall, -0.8),
      quad(x + 0.07, x + wide - 0.07, y + tall * 0.34, y + tall * 0.72, -0.785),
      quad(x + 0.07, x + wide * 0.8, y + tall * 0.82, y + tall * 0.9, -0.785),
    );
    colors.push(paper, ink, ink);
  }
  if (detail === 'high') {
    local.matte.push(polygons(faces, colors));
    place(parts, local, from, to);
  }
}

/** 掛在牆上的招牌：鐵架吊著一塊圓牌，兩面都是一道捲起來的浪，沒有字。 */
function bladeSign(parts: Parts, x: number, y: number, z: number, wallZ: number, detail: VehicleDetail): void {
  const [radius, half, gilt] = [1.62, 0.09, 0x94763f];
  const segments = detail === 'low' ? 10 : 28;
  const center = new Vector3(x, y, z);
  const ring = (reach: number, out: number): Vector3[] =>
    spread(0, Math.PI * 2, segments).slice(0, -1).map((angle) => new Vector3(out, y + Math.sin(angle) * reach, z - Math.cos(angle) * reach));
  const [rimA, rimB] = [ring(radius, x - half), ring(radius, x + half)];
  parts.trim.push(polygons(rimA.map((from, index) => [from, rimA[(index + 1) % segments] ?? from, rimB[(index + 1) % segments] ?? from, rimB[index] ?? from]), gilt, center));
  // 浪：沿著往內收的螺旋，由粗到細捲過去；底下一片水面。
  const curl = spread(0, 1, detail === 'low' ? 7 : 20).map((t) => {
    const angle = ((205 - 350 * t) * Math.PI) / 180;
    const outer = 1.4 - 1.02 * t ** 0.8;
    const at = (reach: number): Spot => [0.24 + Math.cos(angle) * reach, 0.14 + Math.sin(angle) * reach];
    return [at(outer), at(outer - 0.62 * (1 - t) - 0.07)] as const;
  });
  const reach = radius * 0.86;
  const water = spread(-1, 1, detail === 'low' ? 4 : 14).map((t): readonly [Spot, Spot] => {
    const u = t * reach * 0.88;
    return [[u, -0.5 - 0.1 * Math.sin(t * 7)], [u, -Math.sqrt(reach * reach - u * u)]];
  });
  for (const side of [-1, 1]) {
    const out = x + side * half;
    const at = ([u, v]: Spot): Vector3 => new Vector3(out + side * 0.05, y + v, z - side * u);
    const strip = (line: readonly (readonly [Spot, Spot])[]): Vector3[][] =>
      line.slice(0, -1).map(([a, b], index) => {
        const [c, d] = line[index + 1] ?? [a, b];
        return [at(a), at(c), at(d), at(b)];
      });
    const [wave, sea] = [strip(curl), strip(water)];
    parts.trim.push(
      polygons([ring(radius, out)], gilt, center),
      polygons([ring(radius * 0.92, out + side * 0.025)], TEAL, center),
      polygons([...wave, ...sea], [...wave.map(() => 0xf0e6cc), ...sea.map(() => 0x86b3a8)], center),
    );
  }
  const top = y + radius + 0.42;
  parts.metal.push(
    slab(x - 0.22, x + 0.22, top - 1.7, top + 0.35, wallZ, wallZ + 0.1, 0x25282a),
    block(x - 0.06, x + 0.06, top, top + 0.12, wallZ, z + radius + 0.25, 0x25282a),
    bar([x, top - 1.5, wallZ + 0.08], [x, top, wallZ + 1.6], 0.1, 0x25282a),
    ...[-0.9, 0.9].map((dz) => bar([x, y + radius * 0.8, z + dz], [x, top, z + dz], 0.06, 0x25282a)),
  );
}

/** 書店：漆成米白的老磚牆與造型女兒牆，底下一整面藍綠色的木造店面，中間的入口往裡縮。 */
function books(parts: Parts, lampsLit: boolean, detail: VehicleDetail): void {
  const rng = createRng(0x71de);
  const low = detail === 'low';
  const wallZ = -0.9;
  const pierZ = wallZ + 0.32;
  const [front0, front1] = [BOOK_CENTER - 30.6, BOOK_CENTER + 30.6];
  const mirrored = (offset: number): readonly [number, number] => [BOOK_CENTER - offset, BOOK_CENTER + offset];
  shell(parts, parts.brick, { ...BOOKS, top: 18.9, deck: 16.2, back: -DEPTH_FT, front: wallZ - 0.3, base: 0, color: RAW_BRICK, cap: { height: 0.3, out: 0, color: 0xa99e8a } });
  // 漆過的磚：灰縫也蓋在漆底下，所以整面比沒漆的亮；做完再一起提亮，蓋上一層漆。
  const [painted, teeth]: [BufferGeometry[], BufferGeometry[]] = [[], []];

  // 女兒牆：兩肩是平的，中間高起來，兩側是往內凹的弧。
  const curve = spread(0, Math.PI / 2, low ? 3 : 8).map((angle): Spot => [7.8 + 4.8 * (1 - Math.cos(angle)), 21.6 - 1.9 * Math.sin(angle)]);
  const halfTop: Spot[] = [...spread(0, 7.8, low ? 1 : 2).slice(0, -1).map((x): Spot => [x, 21.6]), ...curve, ...spread(12.6, 34, low ? 1 : 6).slice(1).map((x): Spot => [x, 19.7])];
  const outline = [...halfTop.slice(1).reverse().map(([x, y]): Spot => [BOOK_CENTER - x, y]), ...halfTop.map(([x, y]): Spot => [BOOK_CENTER + x, y])];
  shapedParapet(parts, painted, outline, 13, wallZ, PAINTED_BRICK, { height: 0.42, out: 0.24, color: CAST_STONE }, rng);

  painted.push(only(block(BOOKS.x0, BOOKS.x1, 18.3, 19.7, wallZ - 0.32, wallZ, PAINTED_BRICK), 'left', 'right'));

  // 兩端的磚柱；中間的牆上一道腰線、牙子，與磚砌的長方框，框角是石塊。
  for (const side of [-1, 1]) {
    const [outer, inner] = [BOOK_CENTER + side * 34, BOOK_CENTER + side * 30.6];
    const [left, right] = [Math.min(outer, inner), Math.max(outer, inner)];
    painted.push(post(left, right, 1.15, 18.3, wallZ - 0.32, pierZ, PAINTED_BRICK));
    parts.stone.push(
      slab(left - (side > 0 ? 0.06 : 0), right + (side > 0 ? 0 : 0.06), 0, 1.15, wallZ - 0.32, pierZ + 0.1, 0x8f8574),
      slab(left, right, 18.3, 18.62, wallZ, pierZ + 0.16, CAST_STONE),
    );
    const [from, to] = side < 0 ? [right, BOOK_CENTER - 13] : [BOOK_CENTER + 13, left];
    painted.push(rail(from, to, 18.72, 19.15, wallZ, wallZ + 0.24, PAINTED_BRICK), rail(from, to, 15.1, 15.32, wallZ, wallZ + 0.12, PAINTED_BRICK));
    for (const x of low ? [] : spread(from + 0.3, to - 0.3, 24)) {
      teeth.push(slab(x - 0.16, x + 0.16, 18.36, 18.72, wallZ, wallZ + 0.2, PAINTED_BRICK));
    }
    const [frame0, frame1, sill, head] = [from + 0.8, to - 0.8, 15.8, 17.95];
    for (const y of [sill, head - 0.24]) {
      painted.push(rail(frame0, frame1, y, y + 0.24, wallZ, wallZ + 0.1, PAINTED_BRICK));
    }
    for (const x of [frame0, frame1 - 0.24]) {
      painted.push(post(x, x + 0.24, sill, head, wallZ, wallZ + 0.1, PAINTED_BRICK));
      parts.stone.push(...[sill - 0.04, head - 0.28].map((y) => thin(detail, slab, x - 0.04, x + 0.28, y, y + 0.32, wallZ, wallZ + 0.16, CAST_STONE)));
    }
    // 屋頂樑的錨板：老磚牆的耐震補強，一排鐵片。
    for (const x of spread(from + 2.6, to - 2.6, 2)) {
      parts.metal.push(
        thin(detail, slab, x - 0.27, x + 0.27, 16.6, 17.14, wallZ, wallZ + 0.06, 0x4a4540),
        thin(detail, slab, x - 0.08, x + 0.08, 16.79, 16.95, wallZ + 0.06, wallZ + 0.16, 0x37332f),
      );
    }
    downspout(parts, side < 0 ? BOOKS.x0 + 0.62 : BOOKS.x1 - 0.62, pierZ, 18.2, 0x9c9078, detail);
  }

  // 中間的圓窗：石框、藍綠色的百葉。
  const [eyeY, eyeR] = [18.3, 1.3];
  const arcs = spread(0, Math.PI * 2, low ? 8 : 20);
  const rim = (angle: number, radius: number, z: number): Vector3 => new Vector3(BOOK_CENTER + Math.cos(angle) * radius, eyeY + Math.sin(angle) * radius, z);
  const stones = arcs.slice(0, -1).map((from, index) => {
    const to = arcs[index + 1] ?? from;
    return [
      [rim(from, eyeR + 0.42, wallZ + 0.14), rim(to, eyeR + 0.42, wallZ + 0.14), rim(to, eyeR, wallZ + 0.14), rim(from, eyeR, wallZ + 0.14)],
      [rim(from, eyeR, wallZ + 0.14), rim(to, eyeR, wallZ + 0.14), rim(to, eyeR, wallZ + 0.02), rim(from, eyeR, wallZ + 0.02)],
      [rim(to, eyeR + 0.42, wallZ + 0.14), rim(from, eyeR + 0.42, wallZ + 0.14), rim(from, eyeR + 0.42, wallZ), rim(to, eyeR + 0.42, wallZ)],
    ];
  });
  parts.stone.push(polygons(stones.flat(), stones.flatMap(() => Array.from({ length: 3 }, () => shade(CAST_STONE, 0.92 + 0.14 * rng())))));
  parts.trim.push(tinted(new CircleGeometry(eyeR, arcs.length - 1).translate(BOOK_CENTER, eyeY, wallZ + 0.03), shade(TEAL, 0.4)));
  for (const y of spread(-1, 1, low ? 4 : 8).slice(1, -1)) {
    const reach = Math.sqrt(eyeR ** 2 - (Math.abs(y) + 0.08) ** 2);
    parts.trim.push(rail(BOOK_CENTER - reach, BOOK_CENTER + reach, eyeY + y - 0.07, eyeY + y + 0.07, wallZ + 0.03, wallZ + 0.1, TEAL));
  }

  // 漆剝落的地方：一塊一塊露出來的紅磚，越往外越稀。
  const [chips, tones]: [Vector3[][], number[]] = [[], []];
  for (const [x, y, columns, rows] of [[-40.6, 17.2, 2, 6], [-27.6, 19.2, 5, 3], [17.4, 15.4, 4, 3], [1.6, 15.2, 3, 2], [24.4, 2.9, 3, 7], [-40, 2.1, 2, 5]] as const) {
    const z = (x < front0 || x > front1 ? pierZ : wallZ) + 0.035;
    for (let row = -rows; row <= rows; row += 1) {
      for (let column = -columns; column <= columns; column += 1) {
        const away = (column / columns) ** 2 + (row / rows) ** 2;
        const left = x + column * 0.7 + (row % 2 === 0 ? 0 : 0.35);
        if (rng() > 1.05 - away || left < BOOKS.x0 + 0.05 || left + 0.67 > BOOKS.x1 - 0.05 || low) {
          continue;
        }
        chips.push(quad(left, left + 0.67 * (0.55 + 0.45 * rng()), y + row * 0.21, y + row * 0.21 + 0.185, z));
        tones.push(shade(0xa05f49, 0.8 + 0.4 * rng()));
      }
    }
  }
  parts.stone.push(polygons(chips, tones));

  // 木造店面：壁柱、四面櫥窗、招牌的橫匾、托架與挑出的簷口。
  for (const [left, right] of BOOK_WINDOWS) {
    shopWindow(parts, [left, -0.85], [right, -0.85], 3, detail);
  }
  for (const offset of [30.05, 18.9, 7.75]) {
    for (const x of mirrored(offset)) {
      parts.matte.push(
        slab(x - 0.63, x + 0.63, 0, 0.72, -1.7, -0.1, shade(TEAL, 0.8)),
        post(x - 0.55, x + 0.55, 0.72, 10.1, -1.7, -0.25, TEAL),
        thin(detail, slab, x - 0.31, x + 0.31, 1, 2.2, -0.25, -0.18, shade(TEAL, 1.14)),
        thin(detail, slab, x - 0.31, x + 0.31, 2.7, 9.3, -0.25, -0.18, shade(TEAL, 1.14)),
        slab(x - 0.72, x + 0.72, 10.22, 10.5, -1.7, -0.02, shade(TEAL, 1.1)),
      );
      if (!low) {
        parts.matte.push(slab(x - 0.64, x + 0.64, 10, 10.22, -1.7, -0.12, TEAL), rail(x - 0.64, x + 0.64, 10.08, 10.14, -0.12, -0.08, GOLD));
      }
      // 橫匾上的托座只有外側四根：中間兩根的位置是字。
      if (offset > 10) {
        parts.matte.push(
          post(x - 0.42, x + 0.42, 10.75, 13.1, -0.5, -0.1, TEAL),
          slab(x - 0.3, x + 0.3, 12.2, 13.1, -0.1, 0.35, shade(TEAL, 1.1)),
          thin(detail, slab, x - 0.3, x + 0.3, 11.2, 12.2, -0.1, 0.1, shade(TEAL, 1.05)),
        );
      }
    }
  }
  parts.matte.push(
    rail(front0, front1, 10.34, 10.75, -1.7, -0.3, TEAL),
    rail(front0, front1, 10.75, 13.1, -0.9, -0.5, shade(TEAL, 0.94)),
    ...[10.98, 12.8].map((y) => thin(detail, rail, front0 + 1.3, front1 - 1.3, y, y + 0.06, -0.5, -0.46, GOLD)),
    slab(front0 - 0.1, front1 + 0.1, 13.1, 13.42, -0.9, -0.05, shade(TEAL, 1.08)),
    rail(front0, front1, 13.42, 13.98, -0.9, -0.2, shade(TEAL, 0.8)),
    slab(front0 - 0.15, front1 + 0.15, 13.98, 14.3, -0.9, 0.95, TEAL),
    slab(front0 - 0.25, front1 + 0.25, 14.3, 14.55, -0.9, 1.15, shade(TEAL, 1.12)),
    // 簷口頂上往外斜的鉛皮。
    polygons([[new Vector3(front0 - 0.25, 14.56, 1.12), new Vector3(front1 + 0.25, 14.56, 1.12), new Vector3(front1 + 0.25, 14.95, wallZ), new Vector3(front0 - 0.25, 14.95, wallZ)]], 0x8b8f8d),
  );
  for (const x of spread(front0 + 0.5, front1 - 0.5, low ? 14 : 32)) {
    parts.matte.push(only(block(x - 0.14, x + 0.14, 13.42, 13.98, -0.2, 0.7, shade(TEAL, 1.1)), 'front', 'left', 'right', 'down'));
  }
  parts.letters.push(lettering(signText('open_lot', 'TIDEPOOL BOOKS'), { x: BOOK_CENTER, y: 10.98, z: -0.48, height: 1.9, depth: 0.24, color: 0xf0e2bb, tracking: 0.24 }, detail));

  // 入口：兩面斜的櫥窗、地磚、天花板的木板與吊燈、兩扇木門、門上的氣窗與封板。
  const { x0, x1, door0, door1, back, soffit } = RECESS;
  const straight = parts.glass.length;
  shopWindow(parts, [x0, RECESS.front], [door0, back], 2, detail);
  shopWindow(parts, [door1, back], [x1, RECESS.front], 2, detail);
  // 斜的玻璃幾乎側著看時會映出一條刺眼的天空；真的店面映到的是對面深色的木作。法線轉向街道，那道白光就收掉了。
  for (const pane of parts.glass.slice(straight)) {
    const normals = pane.getAttribute('normal');
    for (let index = 0; index < normals.count; index += 1) {
      const facing = new Vector3().fromBufferAttribute(normals, index).add(new Vector3(0, 0, 1)).normalize();
      normals.setXYZ(index, facing.x, facing.y, facing.z);
    }
  }
  tileFloor(parts, detail);
  parts.matte.push(
    polygons([[new Vector3(door0 - 0.8, soffit, back - 1), new Vector3(door1 + 0.8, soffit, back - 1), new Vector3(x1, soffit, -0.4), new Vector3(x0, soffit, -0.4)]], 0xd6caac),
    ...[door0, door1 - 0.3].map((x) => post(x, x + 0.3, 0, soffit, back - 0.3, back + 0.12, TEAL)),
    // 斜的櫥窗退在窗台後面，和門框之間各補一根轉角的柱子。
    ...[door0 - 0.62, door1].map((x) => post(x, x + 0.62, 2.5, soffit, back - 0.75, back - 0.3, TEAL)),
    rail(door0, door1, 7.5, 7.8, back - 0.3, back + 0.08, TEAL),
    rail(door0, door1, 9.4, soffit, back - 0.3, back + 0.08, TEAL),
    slab(door0 + 0.6, door1 - 0.6, 9.58, 10.14, back + 0.08, back + 0.12, shade(TEAL, 1.14)),
  );
  parts.glass.push(panel(door0, door1, 7.8, 9.4, back - 0.1, 0xffffff));
  timberDoor(parts, door0 + 0.3, BOOK_CENTER, 7.5, back - 0.05, shade(TEAL, 1.1), BOOK_CENTER - 0.25, detail);
  timberDoor(parts, BOOK_CENTER, door1 - 0.3, 7.5, back - 0.05, shade(TEAL, 1.1), BOOK_CENTER + 0.25, detail);
  flyers(parts, [x0, RECESS.front], [door0, back], detail);
  const segments = low ? 4 : 8;
  const iron = 0x2a2622;
  parts.metal.push(
    tube(0.06, 0.4, 0.35, BOOK_CENTER, 8.45, -3.2, iron, segments),
    tube(0.4, 0.4, 0.06, BOOK_CENTER, 7.6, -3.2, iron, segments),
    post(BOOK_CENTER - 0.02, BOOK_CENTER + 0.02, 8.8, soffit, -3.22, -3.18, iron),
  );
  parts.inside.push(glowing(tube(0.34, 0.3, 0.8, BOOK_CENTER, 7.65, -3.2, 0xffffff, segments), lampsLit ? [2.8, 2, 1.05] : [0.95, 0.84, 0.6]));

  // 兩端磚柱上的壁燈、圓招牌、門牌、電表。
  for (const x of [front0 - 1.5, front1 + 1.5]) {
    wallLantern(parts, x, 7.4, pierZ, lampsLit, detail);
  }
  bladeSign(parts, front1 + 1.5, 12.1, 1.75, pierZ, detail);
  addressPlate(parts, front1 + 1.4, 5.7, pierZ);
  electricalBox(parts, front0 - 1.45, 3.2, pierZ, 6.6);
  parts.brick.push(...[...painted, ...teeth].map((piece) => repaint(piece, new Color().setScalar(PAINT_LIFT))));
  parts.stains.push(
    ...painted.map((piece) => paintFilm(piece, 0xe4d3b0, 0.5)),
    stain(-31, 15, 18.3, low ? 4 : 8, 2.4, wallZ, 51),
    stain(12, 14, 18.3, low ? 4 : 7, 3, wallZ, 52),
    stain(BOOK_CENTER, 3, eyeY - 1.6, low ? 2 : 4, 2, wallZ, 53),
    stain(-40.2, 2.6, 18.2, low ? 2 : 4, 5, pierZ, 54),
    stain(24.6, 2.6, 18.2, low ? 2 : 4, 6, pierZ, 55),
  );
  if (!low) {
    // 木作上的：簷口底下與窗台底下。
    parts.stains.push(
      stain(-24, 22, 13.08, 9, 1.7, -0.5, 56),
      stain(13, 24, 13.08, 9, 1.9, -0.5, 57),
      stain(-26.9, 20, 2.32, 10, 1.6, -0.97, 58),
      stain(10.9, 20, 2.32, 10, 1.8, -0.97, 59),
    );
  }
}

// ── 麵包店 ───────────────────────────────────────────────────────────────

const BUTTER = 0xf0d9a2;
const WHITE = 0xf2e8d3;
/** 布棚底下的白漆：那裡只照得到藍的天光，漆調暖一點看起來才是白的。 */
const SHADED_WHITE = 0xf8e2c4;
const BLUE = 0x35608f;
/** 麵包店的兩段：門面（中間有弧形的山頭）與右邊矮一點的廚房。 */
const BAKERY = { x0: 26, x1: 69, top: 16.8, deck: 14.2 } as const;
const KITCHEN = { x0: 69, x1: 105, top: 15.4, deck: 12.9 } as const;
const BAKERY_CENTER = 47.5;
const BAKERY_WINDOWS = [[28.4, 41.4], [53.6, 66.6], [78.2, 88.6], [91.6, 102]] as const satisfies readonly Bay[];
const BAKERY_DOOR = [44, 51] as const satisfies Bay;
const DUTCH_DOOR = [72, 75.7] as const satisfies Bay;

/** 條紋布棚：一條一條的布、扇形的垂邊、兩側三角形的素布；底面看得到布的背面。 */
export function stripedAwning(parts: Parts, x0: number, x1: number, wallZ: number, detail: VehicleDetail, [cream, dyed]: readonly [number, number] = [0xf0e9d8, 0xe0b54e]): void {
  const [backY, frontY, frontZ, valance] = [11.4, 9.3, 2.75, 0.62];
  const count = Math.round((x1 - x0) / (detail === 'low' ? 1.5 : 0.8) / 2) * 2 + 1;
  const width = (x1 - x0) / count;
  const [faces, colors]: [Vector3[][], number[]] = [[], []];
  const at = (x: number, t: number): Vector3 => new Vector3(x, backY + (frontY - backY) * t - 0.1 * Math.sin(Math.PI * t), wallZ + (frontZ - wallZ) * t);
  for (let stripe = 0; stripe < count; stripe += 1) {
    const [left, right] = [x0 + stripe * width, x0 + (stripe + 1) * width];
    const cloth = stripe % 2 === 0 ? cream : dyed;
    faces.push([at(left, 0.5), at(right, 0.5), at(right, 0), at(left, 0)], [at(left, 1), at(right, 1), at(right, 0.5), at(left, 0.5)]);
    colors.push(cloth, shade(cloth, 1.03));
    // 垂邊：每一條布的下緣是半圓。
    const scallop = spread(Math.PI, Math.PI * 2, detail === 'low' ? 2 : 6).map(
      (angle) => new Vector3((left + right) / 2 + (Math.cos(angle) * width) / 2, frontY - valance + Math.sin(angle) * 0.3, frontZ + 0.03),
    );
    faces.push([...scallop, new Vector3(right, frontY, frontZ), new Vector3(left, frontY, frontZ)]);
    colors.push(shade(cloth, 0.94));
  }
  faces.push([at(x0, 0), at(x1, 0), at(x1, 1), at(x0, 1)].map((point) => point.setY(point.y - 0.08)));
  colors.push(shade(cream, 0.62));
  for (const x of [x0, x1]) {
    // 從後下角開始：布往下凹，沿著上緣的三點算出來的法線會反過來。
    const side = [new Vector3(x, frontY - 0.1, wallZ), at(x, 0), at(x, 0.5), at(x, 1), new Vector3(x, frontY - valance, frontZ), new Vector3(x, frontY - valance, frontZ - 0.1)];
    faces.push(side, [...side].reverse());
    colors.push(cream, shade(cream, 0.8));
  }
  parts.matte.push(polygons(faces, colors));
}

/** 窗下的花箱：白漆的木箱、兩個托架、連成一排的葉叢，上面一球一球的天竺葵。 */
function flowerBox(parts: Parts, [x0, x1]: Bay, wallZ: number, paint: number, detail: VehicleDetail, seed: number): void {
  const rng = createRng(0xf10a + seed);
  const low = detail === 'low';
  parts.matte.push(slab(x0, x1, 1.72, 2.5, wallZ, 0.12, paint));
  parts.matte.push(only(block(x0 + 0.08, x1 - 0.08, 2.5, 2.57, wallZ, 0.06, 0x2f261b), 'up'));
  if (!low) {
    parts.matte.push(
      rail(x0 - 0.05, x1 + 0.05, 2.42, 2.55, 0.08, 0.18, shade(paint, 1.04)),
      ...[x0 + 0.9, x1 - 0.9].map((x) => slab(x - 0.12, x + 0.12, 1.3, 1.72, wallZ, -0.2, shade(paint, 0.9))),
    );
  }
  const [y, z] = [2.62, -0.38];
  for (const x of low ? spread(x0 + 1.6, x1 - 1.6, 3) : spread(x0 + 0.9, x1 - 0.9, Math.round((x1 - x0) / 2))) {
    const clump = low ? createShrubCluster(rng, 9, 1) : createShrubCluster(rng, 44, 0.44);
    parts.leaves.push(repaint(clump, new Color(pick(rng, [0x4c7336, 0x587f3c, 0x43692f], 0x4c7336))).scale(low ? 1.7 : 1.3, 0.62 + 0.24 * rng(), 0.52).translate(x, y, z));
  }
  // 花球：朝外、朝上的一片圓，裡面疊一片小的、亮的，遠看就是一球；同一段多半是同一種顏色。
  const [faces, colors]: [Vector3[][], number[]] = [[], []];
  const petals = [0xb93450, 0xe6dccb, 0xd06a88, 0xb93450, 0xd99a3c] as const;
  for (const at of spread(x0 + 0.3, x1 - 0.3, Math.round((x1 - x0) * (low ? 0.8 : 2.4)))) {
    const [size, turn] = [(low ? 0.24 : 0.15) * (0.75 + 0.5 * rng()), 0.35 + 0.95 * rng()];
    const middle = new Vector3(at + 0.3 * (rng() - 0.5), y + 0.12 + Math.sin(turn) * 0.66, z + Math.cos(turn) * 0.52);
    const color = petals[Math.floor(((at - x0) / 2.8 + seed + (rng() < 0.15 ? 1 : 0)) % petals.length)] ?? petals[0];
    const lift = new Vector3(0, 0.74, -0.67);
    const ball = (radius: number, out: number, sides: number): Vector3[] =>
      spread(0, Math.PI * 2, sides)
        .slice(0, -1)
        .map((angle) => middle.clone().add(new Vector3(Math.cos(angle) * radius, 0.67 * out, 0.74 * out)).addScaledVector(lift, Math.sin(angle) * radius));
    faces.push(ball(size, 0, low ? 4 : 7));
    colors.push(shade(color, 0.74 + 0.2 * rng()));
    if (!low) {
      faces.push(ball(size * 0.62, 0.05, 5).map((point) => point.addScaledVector(lift, size * 0.2)));
      colors.push(shade(color, 1.1));
    }
  }
  parts.matte.push(polygons(faces, colors));
}

/** 白框的大窗：窗套、窗台、分格的玻璃與上面一排小格。 */
function bakeryWindow(parts: Parts, [x0, x1]: Bay, wallZ: number, paint: number, detail: VehicleDetail): void {
  const [sill, head] = [2.6, 9.7];
  const panes = Math.round((x1 - x0) / 3.3);
  parts.matte.push(
    // 往裡一直包到玻璃，蓋掉牆的黃色側面。
    ...[x0 - 0.36, x1 - 0.03].map((x) => post(x, x + 0.39, sill - 0.1, head + 0.05, wallZ - 0.9, wallZ + 0.16, paint)),
    slab(x0 - 0.5, x1 + 0.5, head - 0.03, head + 0.48, wallZ - 0.9, wallZ + 0.24, paint),
    slab(x0 - 0.5, x1 + 0.5, sill - 0.2, sill + 0.02, wallZ - 0.9, wallZ + 0.42, paint),
  );
  sash(parts, wallZ - 0.75, spread(x0 + 0.1, x1 - 0.1, panes), [sill + 0.12, 7.7, head - 0.1], paint, 0.24, 0.4, detail);
  for (const x of spread(x0 + 0.1, x1 - 0.1, panes * (detail === 'low' ? 2 : 3))) {
    parts.matte.push(thin(detail, post, x - 0.045, x + 0.045, 7.82, head - 0.2, wallZ - 0.72, wallZ - 0.62, paint));
  }
}

/** 牆腳的白瓷磚：一格一格的縫，中間一道細的藍線。 */
function tileDado(parts: Parts, x0: number, x1: number, z: number, detail: VehicleDetail): void {
  const [low, line, high] = [0.32, 1.4, 2.4];
  parts.stone.push(crate(x0, x1, 0, low, z - 0.45, z + 0.06, 0x8d887c));
  parts.enamel.push(post(x0, x1, low, high, z - 0.45, z, 0xe6e4da), panel(x0, x1, line, line + 0.13, z + 0.022, BLUE));
  const joints = [
    ...[0.86, 1.4, 1.53, 1.97].map((y) => quad(x0, x1, y - 0.012, y + 0.012, z + 0.03)),
    ...spread(x0, x1, Math.max(1, Math.round((x1 - x0) / (detail === 'low' ? 2.2 : 0.54)))).slice(1, -1).map((x) => quad(x - 0.012, x + 0.012, low, high, z + 0.03)),
  ];
  parts.matte.push(polygons(joints, 0x9c988c));
}

/** 麵包店：奶油黃的粉牆、白色的線腳與大窗、條紋布棚；右邊是矮一截的廚房，門是上下兩半的荷蘭門。 */
function bakery(parts: Parts, lampsLit: boolean, detail: VehicleDetail): void {
  const rng = createRng(0xba6e);
  const [wallZ, kitchenZ] = [-1, -1.4];
  const cap = { height: 0.3, out: 0.3, color: WHITE };
  // 店裡是打通的一間：兩段之間的牆只從屋頂下面開始，再往下是一圈共同的外牆。
  const base = 12;
  shell(parts, parts.stucco, { ...BAKERY, back: -DEPTH_FT, front: wallZ - 0.3, base, color: BUTTER, cap: { ...cap, out: 0 } });
  shell(parts, parts.stucco, { ...KITCHEN, back: -DEPTH_FT, front: kitchenZ, base, color: shade(BUTTER, 0.97), cap });
  parts.stucco.push(only(block(BAKERY.x0, KITCHEN.x1, 0, base, -DEPTH_FT, kitchenZ - 0.02, shade(BUTTER, 0.97)), 'right', 'back'));

  // 門面的女兒牆：中間一段弧形的山頭，白色壓頂。
  const arch = spread(-12.6, 12.6, detail === 'low' ? 6 : 16).map((x): Spot => [BAKERY_CENTER + x, 16.5 + 1.75 * Math.cos((x / 12.6) * (Math.PI / 2)) ** 0.8]);
  const outline: Spot[] = [[BAKERY.x0, 16.5], [BAKERY_CENTER - 14, 16.5], ...arch.slice(1, -1), [BAKERY_CENTER + 14, 16.5], [BAKERY.x1, 16.5]];
  shapedParapet(parts, parts.stucco, outline, 12, wallZ, BUTTER, { height: 0.34, out: 0.34, color: 0xe9e2d2 }, rng);

  const holes = BAKERY_WINDOWS.map(([x0, x1]): Opening => [x0, x1, 2.5, 9.7]);
  parts.stucco.push(
    wall([BAKERY.x0, BAKERY.x1, -0.1, 12], wallZ, BUTTER, [...holes.slice(0, 2), [BAKERY_DOOR[0], BAKERY_DOOR[1], -0.1, 9.7]], 1),
    wall([KITCHEN.x0, KITCHEN.x1, -0.1, 15.1], kitchenZ, shade(BUTTER, 0.97), [...holes.slice(2), [DUTCH_DOOR[0], DUTCH_DOOR[1], -0.1, 7.7]], 1),
  );
  // 門面比廚房凸出來的那一截側面。
  parts.stucco.push(
    only(block(BAKERY.x0, BAKERY.x1, 2.4, base, kitchenZ - 0.02, wallZ, BUTTER), 'right'),
    only(block(BAKERY.x0, BAKERY.x1, base, 16.5, wallZ - 0.32, wallZ, BUTTER), 'right'),
  );
  // 白色的線腳：布棚上面一道、廚房那一段接著走。
  parts.matte.push(
    slab(BAKERY.x0, BAKERY.x1, 11.75, 12.05, wallZ, wallZ + 0.22, WHITE),
    slab(BAKERY.x0, BAKERY.x1, 11.62, 11.75, wallZ, wallZ + 0.12, WHITE),
    slab(KITCHEN.x0, KITCHEN.x1, 11.75, 12.05, kitchenZ, kitchenZ + 0.22, WHITE),
  );
  // 門面的窗與門之間是白漆的木作：一根一根嵌板的壁柱。
  for (const [x0, x1] of [[BAKERY.x0, 28.04], [41.76, 43.6], [51.4, 53.24], [66.96, BAKERY.x1]] as const) {
    parts.matte.push(post(x0, x1, 2.4, 11.62, wallZ, wallZ + 0.1, SHADED_WHITE), thin(detail, slab, x0 + 0.36, x1 - 0.36, 3, 9.2, wallZ + 0.1, wallZ + 0.16, shade(SHADED_WHITE, 1.03)));
  }
  for (const [index, bay] of BAKERY_WINDOWS.entries()) {
    const [z, paint] = index < 2 ? [wallZ, SHADED_WHITE] : [kitchenZ, WHITE];
    bakeryWindow(parts, bay, z, paint, detail);
    flowerBox(parts, bay, z, paint, detail, index + 1);
  }
  tileDado(parts, BAKERY.x0, BAKERY_DOOR[0] - 0.4, wallZ + 0.12, detail);
  tileDado(parts, BAKERY_DOOR[1] + 0.4, BAKERY.x1, wallZ + 0.12, detail);
  tileDado(parts, KITCHEN.x0, DUTCH_DOOR[0] - 0.4, kitchenZ + 0.12, detail);
  tileDado(parts, DUTCH_DOOR[1] + 0.4, KITCHEN.x1 - 0.02, kitchenZ + 0.12, detail);

  // 大門：兩扇白框玻璃門、兩側與上面的固定玻璃。
  const [door0, door1] = BAKERY_DOOR;
  const doorZ = wallZ - 0.8;
  sash(parts, doorZ - 0.06, [door0 + 0.1, door1 - 0.1], [7.6, 9.6], SHADED_WHITE, 0.24, 0.4, detail);
  parts.matte.push(...[door0, door1 - 0.3].map((x) => post(x, x + 0.3, 0, 9.7, doorZ - 0.2, doorZ + 0.2, SHADED_WHITE)));
  timberDoor(parts, door0 + 0.3, BAKERY_CENTER, 7.5, doorZ, SHADED_WHITE, BAKERY_CENTER - 0.24, detail);
  timberDoor(parts, BAKERY_CENTER, door1 - 0.3, 7.5, doorZ, SHADED_WHITE, BAKERY_CENTER + 0.24, detail);
  for (const x of [door0 - 0.4, door1 - 0.03]) {
    parts.matte.push(post(x, x + 0.43, 0, 9.7, doorZ, wallZ + 0.16, SHADED_WHITE));
  }

  // 荷蘭門（曬舊的藍）：下半關著、頂上一塊擱板，上半往裡開。
  const [dutch0, dutch1] = DUTCH_DOOR;
  const [dutchZ, faded] = [kitchenZ - 0.5, 0x64788a];
  parts.matte.push(
    ...[dutch0 - 0.4, dutch1 - 0.03].map((x) => post(x, x + 0.43, 0, 7.75, kitchenZ - 1, kitchenZ + 0.16, WHITE)),
    slab(dutch0 - 0.5, dutch1 + 0.5, 7.67, 8.15, kitchenZ - 1, kitchenZ + 0.24, WHITE),
    rail(dutch0, dutch1, 0.05, 3.5, dutchZ - 0.15, dutchZ, faded),
    slab(dutch0 + 0.35, dutch1 - 0.35, 0.5, 3, dutchZ, dutchZ + 0.05, shade(faded, 1.12)),
    slab(dutch0 - 0.05, dutch1 + 0.05, 3.5, 3.64, dutchZ - 0.5, dutchZ + 0.75, WHITE),
    slab(dutch0 + 0.02, dutch0 + 0.2, 3.7, 7.6, dutchZ - 3.2, dutchZ - 0.1, faded),
  );

  for (const [x0, x1] of [[27.7, 42.1], [43.3, 51.7], [52.9, 67.3]] as const) {
    stripedAwning(parts, x0, x1, wallZ, detail);
  }

  // 招牌：白底、藍邊、藍字，上面一排彎頸燈。
  const [board0, board1, low, high] = [BAKERY_CENTER - 12.9, BAKERY_CENTER + 12.9, 12.55, 15.55];
  const faceZ = wallZ + 0.3;
  const ends = spread(-Math.PI / 2, Math.PI / 2, detail === 'low' ? 3 : 10);
  const pill = (inset: number, z: number): Vector3[] => {
    const radius = (high - low) / 2 - inset;
    const middle = (high + low) / 2;
    return [
      ...ends.map((angle) => new Vector3(board1 - (high - low) / 2 + Math.cos(angle) * radius, middle + Math.sin(angle) * radius, z)),
      ...ends.map((angle) => new Vector3(board0 + (high - low) / 2 - Math.cos(angle) * radius, middle - Math.sin(angle) * radius, z)),
    ];
  };
  const [edge, behind] = [pill(0, faceZ), pill(0, wallZ)];
  parts.matte.push(
    polygons([pill(0, faceZ)], WHITE),
    polygons([pill(0.14, faceZ + 0.025)], BLUE),
    polygons([pill(0.24, faceZ + 0.05)], 0xf4efe2),
    polygons(edge.map((from, index) => [from, behind[index] ?? from, behind[(index + 1) % edge.length] ?? from, edge[(index + 1) % edge.length] ?? from]), WHITE),
  );
  parts.letters.push(lettering(signText('open_lot', 'BUTTERCUP BAKERY'), { x: BAKERY_CENTER, y: 13.1, z: faceZ + 0.05, height: 1.9, depth: 0.22, color: BLUE }, detail));
  for (const x of spread(board0 + 2.6, board1 - 2.6, detail === 'low' ? 2 : 4)) {
    gooseneck(parts, x, high + 0.42, wallZ + 0.05, lampsLit, detail);
  }

  downspout(parts, KITCHEN.x0 + 0.7, kitchenZ, 15, WHITE, detail);
  downspout(parts, KITCHEN.x1 - 0.95, kitchenZ, 15, WHITE, detail);
  electricalBox(parts, 90.1, 4.2, kitchenZ + 0.06, 11.7);
  louver(parts, 96.8, 12.9, kitchenZ, 2.4, 1.2, WHITE, detail);
  louver(parts, 83.4, 12.9, kitchenZ, 2.4, 1.2, WHITE, detail);
  hoseBib(parts, 77, kitchenZ + 0.14);
  addressPlate(parts, 52.32, 8.2, wallZ + 0.16);
  for (const x of [71.2, 76.6]) {
    gooseneck(parts, x, 9.2, kitchenZ + 0.1, lampsLit, detail);
  }
  parts.stains.push(
    stain(30, 7, 16.4, 4, 2.6, wallZ, 61),
    stain(64.6, 7, 16.4, 5, 3.2, wallZ, 62),
    stain(80, 14, 15, 7, 2.4, kitchenZ, 63),
    stain(97, 12, 15, 6, 3.2, kitchenZ, 64),
  );
}

// ── 走道上的東西 ─────────────────────────────────────────────────────────

/** 長條的鐵花槽，種一排細竹子：竹竿往上越來越細、尾端彎下來，葉子一簇一簇長在上半段。 */
function bambooPlanter(parts: Parts, x0: number, x1: number, detail: VehicleDetail): void {
  const rng = createRng(0xba3b);
  const low = detail === 'low';
  parts.matte.push(
    crate(x0, x1, 0.12, 1.7, 0.55, 1.75, 0x35312d),
    post(x0 + 0.1, x1 - 0.1, 0, 0.12, 0.65, 1.65, 0x191817),
    only(block(x0 + 0.08, x1 - 0.08, 1.6, 1.72, 0.63, 1.67, 0x3a2c20), 'up'),
  );
  const [blades, greens]: [Vector3[][], number[]] = [[], []];
  for (const x of spread(x0 + 0.35, x1 - 0.35, low ? 6 : 15)) {
    const z = 0.85 + 0.65 * rng();
    const [bend, height] = [(rng() - 0.5) * 1.5, 6.6 + 2.6 * rng()];
    const elbow = 1.6 + (height - 1.6) * 0.62;
    const middle = x + bend * 0.22;
    const culm = shade(pick(rng, [0x7d8a40, 0x8f9448, 0x687a36], 0x7d8a40), 0.8 + 0.35 * rng());
    parts.matte.push(only(bar([x, 1.6, z], [middle, elbow, z], low ? 0.1 : 0.075, culm), ...(low ? (['down'] as const) : (['left', 'right', 'down'] as const))));
    parts.matte.push(only(bar([middle, elbow, z], [x + bend, height, z + 0.25], low ? 0.07 : 0.04, shade(culm, 1.1)), ...(low ? (['down'] as const) : (['left', 'right', 'down'] as const))));
    const nodes = low ? 4 : 11;
    for (let node = 0; node < nodes; node += 1) {
      const t = 0.3 + (0.72 * node) / (nodes - 1);
      const y = 1.6 + (height - 1.6) * t;
      const stem = t < 0.62 ? x + (middle - x) * (t / 0.62) : middle + (x + bend - middle) * ((t - 0.62) / 0.38);
      // 一節一簇：葉子從同一點往外散開、往下垂。
      const fan = rng() * Math.PI * 2;
      for (let leaf = 0; leaf < (low ? 3 : 5); leaf += 1) {
        const [turn, long] = [fan + (leaf - 2) * 0.62 + 0.3 * rng(), (low ? 0.95 : 0.6) * (0.7 + 0.5 * rng())];
        const base = new Vector3(stem, y, z);
        const along = new Vector3(Math.cos(turn), -0.25 - 0.8 * rng(), 0.35 + 0.5 * Math.sin(turn)).normalize().multiplyScalar(long);
        const wide = new Vector3(0, 0, 1).cross(along).normalize().multiplyScalar(long * 0.09);
        const belly = base.clone().addScaledVector(along, 0.38);
        blades.push([base, belly.clone().sub(wide), base.clone().add(along), belly.clone().add(wide)]);
        greens.push(shade(pick(rng, [0x5f8436, 0x779640, 0x4d7030, 0x8b9c48], 0x5f8436), 0.7 + 0.5 * rng()));
      }
    }
  }
  parts.matte.push(polygons(blades, greens));
}

/** 特價書的推車：兩個大木輪、斜著擺的兩層書、把手。 */
function bookCart(parts: Parts, x: number, detail: VehicleDetail): void {
  const rng = createRng(0xca27);
  const [wood, low] = [0x8a5c34, detail === 'low'];
  const [left, right] = [x - 2.7, x + 2.7];
  for (const wheel of [x - 1.6, x + 1.6]) {
    parts.trim.push(tinted(new TorusGeometry(0.92, 0.09, low ? 3 : 6, low ? 9 : 16).translate(wheel, 1.01, 2.5), 0x5a3b22));
    for (const angle of spread(0, Math.PI, low ? 2 : 4).slice(0, -1)) {
      const [dx, dy] = [Math.cos(angle) * 0.9, Math.sin(angle) * 0.9];
      parts.trim.push(only(bar([wheel - dx, 1.01 - dy, 2.5], [wheel + dx, 1.01 + dy, 2.5], 0.09, 0x6b4627), 'left', 'right', 'up', 'down'));
    }
  }
  parts.trim.push(
    crate(left, right, 1.7, 1.95, 0.5, 2.36, wood),
    ...[left, right - 0.12].map((side) => crate(side, side + 0.12, 1.95, 4.5, 0.5, 1.5, shade(wood, 0.9))),
    ...[left, right - 0.12].map((side) => crate(side, side + 0.12, 1.95, 2.7, 1.5, 2.33, shade(wood, 0.9))),
    crate(left + 0.03, right - 0.03, 1.95, 2.55, 2.28, 2.36, shade(wood, 1.1)),
    crate(left + 0.03, right - 0.03, 3.2, 3.34, 0.5, 1.45, wood),
    crate(left + 0.03, right - 0.03, 3.34, 3.7, 1.37, 1.45, shade(wood, 1.1)),
    crate(left - 0.05, right + 0.05, 4.5, 4.62, 0.45, 1.55, wood),
    panel(left, right, 1.95, 4.5, 0.52, shade(wood, 0.45)),
    ...[x - 2.2, x + 2.2].map((leg) => crate(leg - 0.09, leg + 0.09, 0, 1.7, 0.6, 0.78, shade(wood, 0.8))),
  );
  const thick = low ? 4 : 1;
  for (const [z, y, room] of [[2.2, 1.97, 1.15], [1.28, 3.36, 1.08], [1.75, 2, 1.15]] as const) {
    parts.matte.push(bookRow([left + 0.15, z], [right - 0.15, z], y, room, thick, rng));
  }
}

/** 方的木花箱，種一棵修成圓球的灌木。 */
function boxPlanter(parts: Parts, x: number, z: number, detail: VehicleDetail, seed: number): void {
  const [half, tall] = [0.85, 1.75];
  parts.matte.push(crate(x - half, x + half, 0.1, tall, z - half, z + half, shade(TEAL, 0.9)));
  for (const side of [-1, 1]) {
    parts.matte.push(crate(x + side * (half - 0.09) - 0.1, x + side * (half - 0.09) + 0.1, 0, tall + 0.12, z + half - 0.12, z + half + 0.05, shade(TEAL, 1.2)));
  }
  parts.matte.push(thin(detail, rail, x - half, x + half, tall - 0.24, tall, z + half, z + half + 0.04, shade(TEAL, 1.2)));
  parts.matte.push(only(block(x - half + 0.1, x + half - 0.1, tall - 0.1, tall + 0.01, z - half + 0.1, z + half - 0.1, 0x33261c), 'up'));
  const ball = detail === 'low' ? createShrubCluster(createRng(seed), 26, 0.84) : createShrubCluster(createRng(seed), 170, 0.34);
  parts.leaves.push(repaint(ball, new Color(0x4c7336)).scale(1.12, 1.2, 1.12).translate(x, tall + 1, z));
}

/** 麵館門邊的立燈：細木框、四面和紙，正面一隻紙鶴的剪影。 */
function paperLamp(parts: Parts, x: number, z: number, lampsLit: boolean, detail: VehicleDetail): void {
  const [half, wood] = [0.44, 0x2b2420];
  parts.inside.push(glowing(post(x - half, x + half, 0.4, 2.85, z - half, z + half, 0xffffff), lampsLit ? [2.4, 1.72, 0.9] : [0.7, 0.62, 0.46]));
  parts.trim.push(
    ...[-1, 1].map((side) => crate(x + side * half - 0.06, x + side * half + 0.06, 0, 3, z + half - 0.04, z + half + 0.06, wood)),
    crate(x - half - 0.06, x + half + 0.06, 2.85, 3, z - half, z + half + 0.06, wood),
    slab(x - half, x + half, 0.28, 0.4, z - half, z + half + 0.05, wood),
    thin(detail, rail, x - half, x + half, 2.2, 2.25, z + half, z + half + 0.05, wood),
    foldedCrane(0.62, 0x4a3a30).translate(x, 1.35, z + half + 0.01),
  );
}

/** 麵包店門口的 A 字黑板：白漆的框、粉筆畫的杯子蛋糕與兩道花邊，沒有字。 */
function chalkboard(parts: Parts, x: number, z: number, detail: VehicleDetail): void {
  /** 往後斜的板面上的一點：u 是左右、v 是沿著板子往上。 */
  const at = (u: number, v: number, out = 0): Vector3 => new Vector3(x + u, 0.12 + v * 0.98, z + 0.55 - v * 0.19 + out);
  const patch = (u0: number, u1: number, v0: number, v1: number, out: number): Vector3[] => [at(u0, v0, out), at(u1, v0, out), at(u1, v1, out), at(u0, v1, out)];
  const puff = (v: number, wide: number, tall: number): Vector3[] =>
    spread(0, Math.PI * 2, detail === 'low' ? 6 : 12).slice(0, -1).map((angle) => at(Math.cos(angle) * wide, v + Math.sin(angle) * tall, 0.03));
  parts.matte.push(
    polygons([patch(-1, 1, 0, 3.3, 0), [at(1, 0), at(1, 0, -0.08), at(1, 3.3, -0.08), at(1, 3.3)], [at(-1, 3.3), at(1, 3.3), at(1, 3.3, -0.08), at(-1, 3.3, -0.08)]], 0xd8ccb2),
    // 後面撐開的兩支腳。
    ...[-0.9, 0.9].map((u) => only(bar([x + u, 0, z - 0.75], [x + u, 3.2, z - 0.1], 0.13, 0xb7aa90), 'left', 'right', 'down')),
  );
  parts.matte.push(
    polygons(
      [
        // 板面、上下兩道線、蛋糕的紙杯、三層奶油、一顆櫻桃。
        patch(-0.84, 0.84, 0.3, 3.14, 0.015),
        patch(-0.6, 0.6, 2.72, 2.76, 0.03),
        patch(-0.6, 0.6, 0.62, 0.66, 0.03),
        [at(-0.3, 1, 0.03), at(0.3, 1, 0.03), at(0.44, 1.6, 0.03), at(-0.44, 1.6, 0.03)],
        puff(1.72, 0.52, 0.2),
        puff(1.98, 0.38, 0.18),
        puff(2.2, 0.22, 0.14),
        puff(2.4, 0.09, 0.09),
      ],
      [0x262b2c, 0xd9d6c8, 0xd9d6c8, 0xc98a5a, 0xe9dccb, 0xf0e4d4, 0xf6ecdf, 0xb8382f],
    ),
  );
}

/** 小圓桌與兩張彎管椅：白石桌面、黑鐵腳，桌上一杯咖啡與一個可頌。 */
export function bistroTable(parts: Parts, x: number, detail: VehicleDetail): void {
  const z = 1.7;
  const [iron, cane, low] = [0x23282b, 0xc9a46a, detail === 'low'];
  const segments = low ? 7 : 18;
  /** 細鐵管（由下往上給）：low 只畫正面。 */
  const rod = (from: Point, to: Point): BufferGeometry => (low ? only(bar(from, to, 0.08, iron), 'down') : bar(from, to, 0.07, iron));
  parts.enamel.push(disc(0.98, x, 2.46, z, 0xe9e6dd, segments), tube(0.98, 0.98, 0.09, x, 2.37, z, 0xd2cec2, segments));
  parts.trim.push(tube(0.07, 0.07, 2.3, x, 0.08, z, iron, low ? 3 : 6));
  for (const angle of [0.5, 2.6, 4.7]) {
    parts.trim.push(only(bar([x + Math.cos(angle) * 0.72, 0.03, z + Math.sin(angle) * 0.72], [x, 0.35, z], 0.08, iron), 'left', 'right', 'up'));
  }
  if (!low) {
    parts.enamel.push(tube(0.15, 0.1, 0.2, x - 0.35, 2.48, z + 0.25, 0xf2efe6, 8), disc(0.27, x - 0.35, 2.48, z + 0.25, 0xf2efe6, 10), disc(0.27, x + 0.32, 2.48, z - 0.1, 0xf2efe6, 10));
    parts.matte.push(...loaf(x + 0.32, 2.5, z - 0.1, 0.42, 0.22, 0.15, 0xb87a38, detail));
  }
  for (const side of [-1, 1]) {
    const seat = x + side * 1.75;
    const back = seat + side * 0.6;
    parts.matte.push(disc(0.64, seat, 1.53, z, cane, segments), tube(0.64, 0.64, 0.09, seat, 1.44, z, iron, segments));
    for (const dz of [-0.42, 0.42]) {
      parts.trim.push(
        rod([seat - side * 0.46, 0, z + dz * 1.15], [seat - side * 0.36, 1.45, z + dz]),
        rod([seat + side * 0.56, 0, z + dz * 1.15], [seat + side * 0.36, 1.45, z + dz]),
        rod([seat + side * 0.46, 1.5, z + dz], [back + side * 0.12, 2.75, z + dz * 0.9]),
      );
    }
    // 椅背：上緣一道彎管，中間一塊藤編。
    parts.trim.push(bar([back + side * 0.12, 2.75, z - 0.38], [back + side * 0.2, 3, z], 0.07, iron), bar([back + side * 0.2, 3, z], [back + side * 0.12, 2.75, z + 0.38], 0.07, iron));
    parts.matte.push(only(block(back + side * 0.04 - 0.03, back + side * 0.04 + 0.03, 2, 2.68, z - 0.34, z + 0.34, cane), 'left', 'right', 'front', 'up'));
  }
}

/** 靠在停車架上的女式腳踏車，前面掛一個藤籃。車頭朝右。 */
function bicycle(parts: Parts, x: number, detail: VehicleDetail): void {
  const z = 1.6;
  const low = detail === 'low';
  const [paint, dark, chrome] = [0x3f7f78, 0x1d1f20, 0xc3c5c1];
  const [rear, head] = [x - 1.75, x + 1.75];
  const hub = 1.12;
  const tubeOf = (from: Spot, to: Spot, thickness: number, color: number, dz = 0): BufferGeometry =>
    only(bar([from[0], from[1], z + dz], [to[0], to[1], z + dz], thickness, color), 'left', 'right', 'up', 'down');
  for (const wheel of [rear, head]) {
    parts.matte.push(tinted(new TorusGeometry(1.06, 0.06, low ? 3 : 4, low ? 10 : 22).translate(wheel, hub, z), dark));
    if (!low) {
      parts.steel.push(tinted(new TorusGeometry(0.98, 0.03, 3, 18).translate(wheel, hub, z), chrome));
      for (const angle of spread(0, Math.PI, 7).slice(0, -1)) {
        parts.trim.push(tubeOf([wheel - Math.cos(angle) * 0.97, hub - Math.sin(angle) * 0.97], [wheel + Math.cos(angle) * 0.97, hub + Math.sin(angle) * 0.97], 0.014, 0x9a9c98));
      }
      // 擋泥板：輪子上半圈。
      parts.trim.push(tinted(new TorusGeometry(1.17, 0.04, 3, 10, Math.PI * 0.75).rotateZ(Math.PI * 0.2).translate(wheel, hub, z), paint));
    }
  }
  const [crank, saddle, neck]: [Spot, Spot, Spot] = [[x - 0.25, 0.98], [x - 0.85, 2.75], [x + 1.18, 2.75]];
  parts.trim.push(
    tubeOf(crank, saddle, 0.1, paint),
    tubeOf(crank, [neck[0] + 0.06, neck[1] - 0.35], 0.11, paint),
    tubeOf([x - 0.45, 1.55], [neck[0], neck[1] - 0.1], 0.09, paint),
    tubeOf([rear, hub], crank, 0.07, paint),
    tubeOf([rear, hub], [x - 0.72, 2.35], 0.07, paint),
    tubeOf([neck[0] - 0.12, 3.35], [head, hub], 0.09, paint),
    // 車把往後彎、座墊。
    only(bar([neck[0] - 0.1, 3.35, z - 0.75], [neck[0] - 0.1, 3.35, z + 0.75], 0.07, chrome), 'left', 'right', 'up', 'front'),
    crate(saddle[0] - 0.42, saddle[0] + 0.36, 2.92, 3.08, z - 0.24, z + 0.24, 0x5a3b22),
  );
  if (!low) {
    // 握把、鏈蓋、曲柄與踏板。
    parts.trim.push(
      ...[-0.75, 0.75].map((dz) => tubeOf([neck[0] - 0.1, 3.35], [neck[0] - 0.6, 3.32], 0.1, 0x5a3b22, dz)),
      crate(crank[0] - 0.9, crank[0] + 0.3, 0.86, 1.16, z + 0.08, z + 0.14, shade(paint, 0.9)),
      tubeOf([crank[0] - 0.2, 0.5], [crank[0] + 0.2, 1.46], 0.07, chrome, 0.2),
      crate(crank[0] - 0.36, crank[0] - 0.04, 0.46, 0.54, z + 0.2, z + 0.5, dark),
    );
  }
  // 前面的籃子與倒 U 形的停車架。
  const cane = 0x9a7a4e;
  parts.matte.push(
    only(block(x + 1.45, x + 2.3, 2.45, 3.15, z - 0.45, z + 0.45, cane), 'front', 'left', 'right'),
    only(block(x + 1.5, x + 2.25, 2.9, 2.95, z - 0.4, z + 0.4, 0x4a3420), 'up'),
    ...(low ? [] : [2.53, 2.67, 2.81, 2.95].map((y) => panel(x + 1.45, x + 2.3, y, y + 0.05, z + 0.47, shade(cane, 0.62)))),
    ...(low ? [] : [panel(x + 1.41, x + 2.34, 3.07, 3.17, z + 0.49, shade(cane, 1.2))]),
  );
  parts.steel.push(...[x - 0.9, x + 0.7].map((leg) => post(leg - 0.065, leg + 0.065, 0, 2.77, z - 0.42, z - 0.29, chrome)), rail(x - 0.9, x + 0.7, 2.64, 2.77, z - 0.42, z - 0.29, chrome));
}

/** 走道上靠牆放的東西，由左到右。 */
function walkway(parts: Parts, lampsLit: boolean, detail: VehicleDetail): void {
  bambooPlanter(parts, -64, -57.6, detail);
  paperLamp(parts, -56.4, 0.75, lampsLit, detail);
  // 麵館窗下的長凳：一塊厚杉木板、兩片鐵腳。
  for (const x of [-90.5, -78.4]) {
    parts.trim.push(
      crate(x - 2.9, x + 2.9, 1.28, 1.56, 0.5, 1.85, CEDAR),
      ...[x - 2.2, x + 2.2].map((leg) => crate(leg - 0.06, leg + 0.06, 0, 1.28, 0.62, 1.73, BLACK_STEEL)),
    );
  }
  bookCart(parts, 6, detail);
  bench(parts, -32.4);
  boxPlanter(parts, -17.4, 1.15, detail, 71);
  boxPlanter(parts, 1.4, 1.15, detail, 75);
  bistroTable(parts, 32.2, detail);
  bistroTable(parts, 38.4, detail);
  chalkboard(parts, 52.6, 1.4, detail);
  bicycle(parts, 59.6, detail);
}

// ── 屋頂 ─────────────────────────────────────────────────────────────────

/** 屋頂：冷氣機組、天窗、通風管、廚房的排煙與三種顏色的防水層。 */
function roofs(parts: Parts, detail: VehicleDetail): void {
  const books = 16.2;
  const low = detail === 'low';
  const units = [[-92, NOODLES.deck, -24, 9], [-22, books, -28, 10], [54, BAKERY.deck, -28, 9], [98, KITCHEN.deck, -14, 7]] as const;
  for (const [x, y, z, length] of units) {
    airConditioner(parts, x, y, z, length, detail);
  }
  skylight(parts, -72, NOODLES.deck, -28);
  skylight(parts, -2, books, -22);
  skylight(parts, 8, books, -22);
  skylight(parts, 38, BAKERY.deck, -20);
  const vents = [
    [-66, -36, NOODLES.deck, 0.4],
    [18, -34, books, 0.45],
    [63, -12, BAKERY.deck, 0.35],
    [76, -34, KITCHEN.deck, 0.4],
    [-100, -10, NOODLES.deck, 0.3],
    [-34, -12, books, 0.35],
    [32, -36, BAKERY.deck, 0.3],
  ] as const;
  for (const [x, z, y, radius] of low ? vents.slice(0, 4) : vents) {
    roofVent(parts, x, y, z, radius, detail);
  }
  // 廚房的排煙：麵館一座蘑菇形的風扇，麵包店一根烤箱的煙囪。
  const segments = low ? 6 : 14;
  parts.stone.push(only(block(-88, -84, NOODLES.deck, NOODLES.deck + 1.3, -14, -10, 0xa9a498), 'front', 'left', 'right', 'back', 'up'));
  parts.metal.push(
    tube(1.25, 1.25, 1.1, -86, NOODLES.deck + 1.3, -12, 0xb9bcb8, segments),
    tube(1.9, 1.5, 0.7, -86, NOODLES.deck + 2.4, -12, 0xc6c9c4, segments),
    tube(0.7, 1.9, 0.6, -86, NOODLES.deck + 3.1, -12, 0xc6c9c4, segments),
    disc(0.7, -86, NOODLES.deck + 3.7, -12, 0xb0b3ae, segments),
  );
  parts.brick.push(only(block(88.2, 91.8, KITCHEN.deck, 21.4, -26, -22.6, 0x9a604a), 'front', 'left', 'right', 'back'));
  parts.stone.push(only(block(87.9, 92.1, 21.4, 21.8, -26.3, -22.3, 0xb3a994), 'front', 'left', 'right', 'back', 'up'));
  parts.metal.push(tube(0.6, 0.6, 1.6, 90, 21.8, -24.3, 0x8c8f8a, segments), tube(0.3, 1, 0.5, 90, 23.5, -24.3, 0x8c8f8a, segments));
  // 檢修口；三個屋主的三種屋頂：深灰的瀝青毯、鋪碎石的、後來換的白防水布，一捲一捲的接縫。
  parts.trim.push(only(block(-54.5, -51.5, NOODLES.deck, NOODLES.deck + 1.1, -30, -26, 0xc9c7bd), 'front', 'left', 'right', 'back', 'up'));
  const sheets = [
    [NOODLES, NOODLES.deck, 0x8d897f],
    [BOOKS, books, 0xa99b84],
    [BAKERY, BAKERY.deck, 0xd8d5ca],
    [KITCHEN, KITCHEN.deck, 0xcbc6ba],
  ] as const;
  for (const [{ x0, x1 }, y, tone] of sheets) {
    parts.gravel.push(only(block(x0 + 1.7, x1 - 1.7, y, y + 0.025, -DEPTH_FT + 1.7, -3.6, tone), 'up'));
    for (const z of low ? [-21] : [-9, -17, -25, -33]) {
      parts.gravel.push(only(block(x0 + 1.7, x1 - 1.7, y, y + 0.05, z - 0.12, z + 0.12, shade(tone, 0.84)), 'up'));
    }
  }
  if (!low) {
    // 接到冷氣機的瓦斯管架在一塊一塊的墊木上；幾塊後來補的防水布。
    for (const [x, y, z] of units) {
      const [pipe, back] = [x - 1.6, z - 2.6];
      parts.metal.push(
        only(block(pipe - 0.07, pipe + 0.07, y + 0.32, y + 0.46, -DEPTH_FT + 1, back, 0xb8a052), 'left', 'right', 'up'),
        crate(pipe - 0.07, pipe + 0.07, y + 0.32, y + 1.9, back, back + 0.14, 0xb8a052),
      );
      const sleepers = spread(-DEPTH_FT + 2, back - 0.5, Math.max(1, Math.round((back + DEPTH_FT) / 4)));
      parts.stone.push(...sleepers.map((at) => crate(pipe - 0.35, pipe + 0.35, y, y + 0.32, at - 0.15, at + 0.15, 0x7b6a55)));
    }
    const patches = [
      [-60, -56, -22, -19, NOODLES.deck, 0.62],
      [-101, -98.4, -33, -28, NOODLES.deck, 0.86],
      [-37, -31, -24, -21.5, books, 1.02],
      [13, 16, -15, -9, books, 0.76],
      [44, 48, -14, -11.6, BAKERY.deck, 0.96],
      [73, 79, -18, -15, KITCHEN.deck, 0.92],
    ] as const;
    for (const [x0, x1, z0, z1, y, tone] of patches) {
      parts.gravel.push(only(block(x0, x1, y, y + 0.08, z0, z1, shade(MEMBRANE, tone)), 'up'));
    }
  }
}

/** 雨遮的範圍：底下的牆與東西照到的天光比較少。 */
const COVERS = [
  { x0: -104, x1: -42.6, y: 10.5 },
  { x0: RECESS.x0, x1: RECESS.x1, y: RECESS.soffit },
  { x0: 27.7, x1: 67.3, y: 9.7 },
] as const;

/** 1-2 餐車日北邊的一排店：麵館、書店、麵包店。 */
export function createPlazaRow({ detail, lampsLit }: BuildingOptions): Group {
  const parts = createParts();
  noodles(parts, lampsLit, detail);
  books(parts, lampsLit, detail);
  bakery(parts, lampsLit, detail);
  walkway(parts, lampsLit, detail);
  roofs(parts, detail);
  parts.inside.push(...noodleInterior(NOODLE_WINDOW, detail), ...bookInterior(BOOK_WINDOWS, detail), ...bakeryInterior(BAKERY_WINDOWS, detail));
  return assembleBuilding('plaza', parts, {
    detail,
    lampsLit,
    covers: COVERS,
    blocks: [
      ...[NOODLES, BOOKS, BAKERY, KITCHEN].map(({ x0, x1, top }) => ({ x0, x1, front: 0, back: -DEPTH_FT, top })),
      // 麵館門口的雨遮。
      { x0: -104, x1: -42.6, front: 3.9, back: 0, base: 10.5, top: 10.92 },
    ],
  });
}
