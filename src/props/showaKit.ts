// 5-3 昭和商店街兩側共用的木造店屋：下見板與灰泥的牆、玻璃格子的拉門、格子、招牌的板子、笠燈、簾子、鐘。
// 一排房子合併成一個模型在 showaRow.ts，整間的殼與一樓的柱子在 showaHouseKit.ts，樓上的窗在 showaWindowKit.ts，
// 屋頂在 showaRoofKit.ts，招牌怎麼畫在 showaSignKit.ts。
// 單位是英尺；每一間都朝 +Z 做，牆面在 z = 0、y = 0 是柏油路面。
import { Vector3, type BufferGeometry } from 'three';
import type { Rng } from '../core/rng';
import type { LightPanel } from '../render/lightBake';
import { createAlleyParts, film, streaks, turned, type AlleyParts } from './alleyKit';
import { timber, tinge } from './backyardHouses';
import { dim } from './cinemaKit';
import { glowing, type Rgb } from './interiorKit';
import { flat, type SignFace, type SignPainter } from './japanSigns';
import { cutout, oval } from './nightNorthKit';
import { quad, sheet, spread, thinned } from './nightSouthKit';
import { bar, block, only, polygons, shade, type Point } from './partShapes';
import type { Spot } from './plazaStores';
import { addParts, panel, wall, type BuildingBlock, type BuildingOptions, type Opening } from './storefrontKit';
import { pipe } from './tubes';

// ── 一間店 ───────────────────────────────────────────────────────────────

/** 套件的零件，加上黑瓦（showaRoofKit.ts）。 */
export interface ShowaParts extends AlleyParts {
  readonly kawara: BufferGeometry[];
}
export const createShowaParts = (): ShowaParts => ({ ...createAlleyParts(), kawara: [] });

/** 正在做的這一間：零件與招牌往哪裡放、畫質與開不開燈、自己的亂數。 */
export interface ShowaShop {
  readonly parts: ShowaParts;
  readonly faces: SignFace[];
  readonly options: BuildingOptions;
  readonly low: boolean;
  readonly rng: Rng;
}

/** 一間店：模型、擋鏡頭的盒子、燈、擋光的牆。 */
export interface ShowaHouse {
  readonly build: (shop: ShowaShop) => void;
  readonly blocks: readonly BuildingBlock[];
  readonly lights: readonly LightPanel[];
  readonly solids: readonly BuildingBlock[];
}

/** 圍籬：沒有燈，不擋光。 */
export type ShowaFence = Pick<ShowaHouse, 'build' | 'blocks'>;

/** low 也要留著每一面的盒子。 */
export function whole(piece: BufferGeometry): BufferGeometry {
  piece.userData['whole'] = true;
  return piece;
}
/** low：盒子的小側面不畫。轉了方向的牆要在轉之前做（正面朝 +Z 才留得住），做過的就不再動。 */
export const lighter = (piece: BufferGeometry): BufferGeometry => (piece.userData['whole'] === true ? piece : whole(thinned(piece)));

/** 別的方向的牆：朝 +Z 做好，繞 Y 轉 turn、移到 (x, z)。朝東（PI/2）的本地 x 往北，朝西（−PI/2）的往南，朝北（PI）的往西。 */
export function facing(shop: ShowaShop, turn: number, x: number, z: number, build: (side: ShowaShop) => void): void {
  const side: ShowaShop = { ...shop, parts: createShowaParts(), faces: [] };
  build(side);
  const move = (piece: BufferGeometry): BufferGeometry => (shop.low ? lighter(piece) : piece).rotateY(turn).translate(x, 0, z);
  addParts(shop.parts, side.parts, move);
  shop.faces.push(...side.faces.map((face) => ({ ...face, shape: move(face.shape) })));
}

/** 開燈時的亮度；白天店裡只剩一點光。 */
export const powerOf = ({ options: { lampsLit } }: ShowaShop): number => (lampsLit ? 1 : 0.34);

/** 旋轉成形的東西（瓶罐、水桶、煙囪）；low 的圈數與邊數都減半。 */
export const lathe = (low: boolean, outline: readonly Spot[], x: number, y: number, z: number, color: number, sides: number): BufferGeometry =>
  turned(
    low && outline.length > 2 ? outline.filter((_, index) => index % 2 === 0 || index === outline.length - 1) : outline, x, y, z, color,
    low ? Math.max(5, Math.round(sides / 2.4)) : sides,
  );

// ── 牆 ───────────────────────────────────────────────────────────────────

/** 一塊一塊的板子（每一面四個角）：深淺與木紋都不一樣；tilt 是木紋的走向（0 橫、PI/2 直）。 */
export function planks(faces: readonly (readonly Vector3[])[], color: number, tilt: number, rng: Rng, vary = 0.36): BufferGeometry {
  const geometry = polygons(faces, faces.map(() => shade(color, 1 - vary / 2 + vary * rng())));
  const uv = geometry.getAttribute('uv');
  for (let index = 0, offset = 0; index < uv.count; index += 1) {
    offset = index % 4 === 0 ? 40 * rng() : offset;
    uv.setXY(index, offset, tilt);
  }
  return geometry;
}

/** x0 到 x1 扣掉 y 那個高度的洞，剩下的幾段。 */
function clearOf([x0, x1]: Spot, y: number, holes: readonly Opening[]): Spot[] {
  const cuts = holes.filter(([, , low, high]) => y > low && y < high).sort(([a], [b]) => a - b);
  let from = x0;
  return [...cuts.map(([left, right]) => [left, right] as const), [x1, x1] as const].flatMap(([left, right]): Spot[] => {
    const span: Spot = [from, left];
    from = Math.max(from, right);
    return span[1] - span[0] > 0.04 ? [span] : [];
  });
}

interface Cladding {
  readonly color: number;
  /** 一片露出來多高；押縁（釘在外面的直木條）隔多遠，0 = 沒有。 */
  readonly pitch?: number;
  readonly battens?: number;
}

/** 下見板：一片壓著一片的橫板，外面隔一段釘一根押縁；最外面離 z 不到 0.05。holes 是門窗的洞。 */
export function clapboards(
  { parts, low, rng }: ShowaShop, [x0, x1, y0, y1]: Opening, z: number, { color, pitch = 0.62, battens = 1.49 }: Cladding,
  holes: readonly Opening[] = [],
): void {
  // 板子的縫對齊窗的上下緣，窗框旁邊才不會露出沒有板子的地方。
  const edges = [...new Set([y0, y1, ...holes.flatMap(([, , bottom, top]) => [bottom, top])])].filter((y) => y >= y0 && y <= y1).sort((a, b) => a - b);
  const rows = [
    y0,
    ...edges.slice(1).flatMap((to, index) => spread(edges[index] ?? y0, to, Math.max(1, Math.round((to - (edges[index] ?? y0)) / (low ? pitch * 2.5 : pitch)))).slice(1)),
  ];
  const faces = rows.slice(1).flatMap((high, index) => {
    const foot = rows[index] ?? y0;
    // 上緣多伸 0.07 到上面那一片的後面，從底下往上看才不會看穿。
    return clearOf([x0, x1], (foot + high) / 2, holes).map(([left, right]) => [
      new Vector3(left, foot, z + 0.03), new Vector3(right, foot, z + 0.03), new Vector3(right, high + 0.07, z - 0.003),
      new Vector3(left, high + 0.07, z - 0.003),
    ]);
  });
  // 最下面那一片的底，封住它跟牆中間的縫。
  faces.push(...clearOf([x0, x1], y0 + 0.01, holes).map(([left, right]) => [
    new Vector3(left, y0, z - 0.1), new Vector3(right, y0, z - 0.1), new Vector3(right, y0, z + 0.03), new Vector3(left, y0, z + 0.03),
  ]));
  // 上緣被上面那一片壓出一道影子。
  parts.wood.push(tinge(planks(faces, color, 0, rng), (_x, _y, _z, index) => (index % 4 < 2 ? 1.12 : 0.62)));
  if (battens > 0) {
    const across = spread(x0 + 0.05, x1 - 0.05, Math.max(1, Math.round((x1 - x0) / (low ? battens * 2 : battens))));
    for (const x of across) {
      for (const [foot, high] of clearOf([y0, y1], x, holes.map(([a, b, c, d]) => [c, d, a, b]))) {
        parts.wood.push(timber([x - 0.05, x + 0.05], [foot, high], [z, z + 0.05], shade(color, 0.86), rng, 'front', ...(low ? [] : (['left', 'right'] as const))));
      }
    }
  }
}

/** 直的板子或一張一張的浪板：從 base 往上到 line 那麼高；歪的頂（山牆）也接得上。wide 是一片多寬。 */
export function upright({ low, rng }: ShowaShop, [x0, x1]: Spot, base: number, line: (x: number) => number, z: number, wide: number, color: number, peak?: number): BufferGeometry {
  const cuts = [...spread(x0, x1, Math.max(1, Math.round((x1 - x0) / (low ? wide * 2.4 : wide)))), ...(peak === undefined ? [] : [peak])].sort((a, b) => a - b);
  const faces = cuts.slice(1).flatMap((right, index) => {
    const left = cuts[index] ?? x0;
    return right - left < 0.02 ? [] : [[new Vector3(left, base, z), new Vector3(right, base, z), new Vector3(right, line(right), z), new Vector3(left, line(left), z)]];
  });
  return planks(faces, color, Math.PI / 2, rng);
}

/** 灰泥的牆：窗台底下往下流的雨痕（不流到地面以下）；reveal 是洞口往裡多深。 */
export function mortar({ parts, options, rng }: ShowaShop, opening: Opening, z: number, color: number, holes: readonly Opening[] = [], reveal = 0.4): void {
  parts.stucco.push(whole(wall(opening, z, color, holes, reveal)));
  for (const [a, b, low] of holes) {
    if (low > opening[2] + 1) {
      const count = Math.ceil((b - a) * (options.detail === 'low' ? 0.7 : 1.6));
      parts.stains.push(streaks(options.detail)((a + b) / 2, b - a, low - 0.1, count, Math.min(2.4, low - 0.2), z, Math.floor(rng() * 9000)));
    }
  }
}

/** 灰泥上的一道細裂縫：從一點往 deg 的方向彎彎曲曲走 length 那麼遠，頭粗尾細。 */
export function crack({ parts, low, rng }: ShowaShop, [x, y]: Spot, deg: number, length: number, z: number): void {
  const steps = low ? 2 : 7;
  let [px, py, angle] = [x, y, (deg * Math.PI) / 180];
  const points = Array.from({ length: steps + 1 }, (_, step) => {
    const wide = 0.011 * (1 - 0.7 * (step / steps));
    const [nx, ny] = [-Math.sin(angle) * wide, Math.cos(angle) * wide];
    const pair = [[px - nx, py - ny, z + 0.02, 0.6], [px + nx, py + ny, z + 0.02, 0.6]] as const;
    angle += (rng() - 0.5) * 1.1;
    [px, py] = [px + (Math.cos(angle) * length) / steps, py + (Math.sin(angle) * length) / steps];
    return pair;
  }).flat();
  parts.stains.push(film(points, [0, 0, 1], Array.from({ length: steps }, (_, step) => step * 2).flatMap((at) => [at, at + 2, at + 3, at, at + 3, at + 1])));
}

// ── 門與格子 ─────────────────────────────────────────────────────────────

/** 分格的玻璃：直的、橫的木條與後面一片玻璃，外框另外做。 */
export function lights({ parts, low, rng }: ShowaShop, [x0, x1, y0, y1]: Opening, z: number, [columns, rows]: Spot, color: number, bars = 0.08): void {
  const half = (low ? 1.5 : 1) * bars * 0.5;
  const upright = spread(x0, x1, columns).slice(1, -1).map((x) => quad(x - half, x + half, y0, y1, z + 0.02));
  const level = spread(y0, y1, rows).slice(1, -1).map((y) => quad(x0, x1, y - half, y + half, z + 0.025));
  parts.glass.push(panel(x0, x1, y0, y1, z - 0.03, 0xffffff));
  if (upright.length + level.length > 0) {
    parts.wood.push(planks([...upright, ...level], color, Math.PI / 2, rng, 0.2));
  }
}

export interface Doors {
  readonly leaves: number;
  /** 腰板的頂；不給就是一整扇玻璃的窗。 */
  readonly kick?: number;
  /** 每一扇的玻璃分幾欄、幾列。 */
  readonly grid: Spot;
  readonly color: number;
  /** 從腰板往上到這個高度是霧玻璃，後面透著店裡的光；不給就全是透明的。 */
  readonly frosted?: { readonly top: number; readonly light: Rgb };
  /** 拉開的那幾扇：往右（負的往左）推多遠。 */
  readonly slid?: Readonly<Record<number, number>>;
}

/** 木框的玻璃拉門：一扇前、一扇後兩道溝，下面是直板的腰板。z 是前面那一道的正面。 */
export function slidingDoors(shop: ShowaShop, [x0, x1, y0, y1]: Opening, z: number, { leaves, kick, grid, color, frosted: milky, slid = {} }: Doors): void {
  const { parts, low, rng } = shop;
  const each = (x1 - x0) / leaves;
  const sides = low ? [] : (['left', 'right'] as const);
  for (let leaf = 0; leaf < leaves; leaf += 1) {
    const [a, b] = [x0 + leaf * each - (leaf > 0 ? 0.07 : 0), x0 + (leaf + 1) * each + (leaf < leaves - 1 ? 0.07 : 0)].map((x) => x + (slid[leaf] ?? 0)) as [number, number];
    const front = z - (leaf % 2 === 0 ? 0 : 0.15);
    const [left, right] = [a + 0.19, b - 0.19];
    const foot = kick === undefined ? y0 + 0.24 : kick + 0.09;
    const ledge = low ? [] : (['up'] as const);
    parts.wood.push(
      timber([a, left], [y0, y1], [front - 0.11, front], color, rng, 'front', ...sides),
      timber([right, b], [y0, y1], [front - 0.11, front], color, rng, 'front', ...sides),
      timber([left, right], [y1 - 0.19, y1], [front - 0.11, front], color, rng, 'front'),
      timber([left, right], [y0, y0 + 0.24], [front - 0.11, front], color, rng, 'front', ...ledge),
    );
    if (kick !== undefined) {
      const cuts = spread(left, right, low ? 1 : 4);
      parts.wood.push(
        timber([left, right], [kick - 0.09, foot], [front - 0.11, front], color, rng, 'front', ...ledge),
        planks(cuts.slice(1).map((to, index) => quad(cuts[index] ?? left, to - 0.015, y0 + 0.24, kick - 0.09, front - 0.05)), shade(color, 0.92), Math.PI / 2, rng),
      );
    }
    lights(shop, [left, right, foot, y1 - 0.19], front - 0.05, grid, color);
    if (milky !== undefined) {
      parts.inside.push(frosted(shop, [left, right, foot, milky.top], front - 0.1, dim(milky.light, powerOf(shop) * (0.8 + 0.4 * rng()))));
    }
    if (!low) {
      // 手指扣著拉的那一小塊凹槽。
      const pull = leaf % 2 === 0 ? b - 0.1 : a + 0.1;
      parts.metal.push(panel(pull - 0.035, pull + 0.035, foot + 0.65, foot + 1, front + 0.012, 0x2a241d));
    }
  }
}

/** 門窗的外框：兩根柱子、上面的楣、下面的檻；depth 是從 z 往裡多深。 */
export function frame({ parts, low, rng }: ShowaShop, [x0, x1, y0, y1]: Opening, z: number, color: number, wide = 0.3, depth = 0.7, sill = true): void {
  // 朝外的側面只凸出一點點，low 不做。
  const [west, east] = low ? [[], []] : ([['left'], ['right']] as const);
  parts.wood.push(
    timber([x0 - wide, x0], [y0, y1 + wide], [z - depth, z], color, rng, 'front', 'right', ...west),
    timber([x1, x1 + wide], [y0, y1 + wide], [z - depth, z], color, rng, 'front', 'left', ...east),
    timber([x0, x1], [y1, y1 + wide], [z - depth, z], color, rng, 'front', 'down'),
    ...(sill ? [timber([x0, x1], [y0 - 0.16, y0], [z - depth, z + 0.02], shade(color, 0.9), rng, 'front', 'up')] : []),
  );
}

/** 直格子：細的木條一根一根，中間幾道橫的貫。 */
export function lattice({ parts, low, rng }: ShowaShop, [x0, x1, y0, y1]: Opening, z: number, color: number, pitch = 0.26): void {
  const count = Math.round((x1 - x0) / (low ? pitch * 2.6 : pitch));
  const half = ((x1 - x0) / count) * (low ? 0.3 : 0.24);
  const xs = spread(x0, x1, count).slice(1, -1);
  parts.wood.push(
    ...(low ? [planks(xs.map((x) => quad(x - half, x + half, y0, y1, z)), color, Math.PI / 2, rng)] : xs.map((x) => timber(
      [x - half, x + half], [y0, y1], [z - 0.12, z], color, rng, 'front', 'left', 'right',
    ))),
    ...spread(y0, y1, Math.max(2, Math.round((y1 - y0) / 2.2))).map((y) => timber(
      [x0, x1], [Math.max(y0, y - 0.06), Math.min(y1, y + 0.06)], [z - 0.1, z - 0.04], shade(color, 0.85), rng, 'front', 'down',
    )),
  );
}

/** 霧玻璃：燈在下面，越往上越暗；裡面擺著東西的地方透出一塊一塊模糊的暗影。 */
export function frosted({ low, rng }: ShowaShop, [x0, x1, y0, y1]: Opening, z: number, light: Rgb): BufferGeometry {
  const cells = (length: number): number => (low ? 1 : Math.max(2, Math.round(length / 1.05)));
  const pane = glowing(sheet(x0, x1, y0, y1, z, 0, cells(x1 - x0), cells(y1 - y0)), light);
  return tinge(pane, (_x, y) => (1.12 - (0.36 * (y - y0)) / (y1 - y0)) * (low ? 1 : 0.68 + 0.46 * rng()));
}

// ── 招牌與燈 ─────────────────────────────────────────────────────────────

/** 牆上的橫招牌：木頭的箱子、一圈框、畫好的牌面。z 是牌面。 */
export function signBoard(
  { parts, faces, low, rng }: ShowaShop, [x0, x1, y0, y1]: Opening, z: number, paint: SignPainter, edge: number,
  { thick = 0.4, glow, px }: { readonly thick?: number; readonly glow?: number; readonly px?: number } = {},
): void {
  const [level, upright_] = low ? [[], []] : ([['up', 'down'], ['left', 'right']] as const);
  parts.wood.push(
    timber([x0, x1], [y0, y1], [z - thick, z - (low ? 0.03 : 0.05)], shade(edge, 0.8), rng, 'left', 'right', 'up', 'down'),
    ...[y0, y1 - 0.13].map((y) => timber([x0, x1], [y, y + 0.13], [z - 0.05, z + 0.05], edge, rng, 'front', ...level)),
    ...[x0, x1 - 0.13].map((x) => timber([x, x + 0.13], [y0 + 0.13, y1 - 0.13], [z - 0.05, z + 0.05], edge, rng, 'front', ...upright_)),
  );
  const size = [x1 - x0 - 0.26, y1 - y0 - 0.26] as const;
  faces.push({ size, shape: flat(size, [(x0 + x1) / 2, (y0 + y1) / 2, z]), paint, ...(glow === undefined ? {} : { glow }), ...(px === undefined ? {} : { px }) });
}

/** 掛出牆外、兩面都有字的直招牌；中心在 (x, z)。 */
export function bladeSign(
  { parts, faces, low }: ShowaShop, x: number, [y0, y1]: Spot, [near, far]: Spot, paint: SignPainter, edge: number,
  { thick = 0.5, glow, px }: { readonly thick?: number; readonly glow?: number; readonly px?: number } = {},
): void {
  const half = thick / 2;
  parts.metal.push(
    only(block(x - half, x + half, y0, y1, far - 0.1, far, edge), 'front', 'left', 'right'),
    only(block(x - half, x + half, y0, y1, near, near + 0.1, edge), 'back', 'left', 'right'),
    ...[y0, y1 - 0.1].map((y) => only(block(x - half, x + half, y, y + 0.1, near, far, edge), 'left', 'right', 'up', 'down')),
    // 字的後面有底板，影子才是一整片，不是一個框。
    only(block(x - half + 0.02, x + half - 0.02, y0, y1, near, far, edge), 'left', 'right'),
    ...[y0 + 0.7, y1 - 0.7].map((y) => only(bar([x, y, 0], [x, y, near], 0.13, 0x3a3632), 'left', 'right', 'up', 'down')),
  );
  if (!low) {
    parts.metal.push(only(bar([x, y1 + 0.5, 0], [x, y1 - 0.05, far - 0.5], 0.07, 0x3a3632), 'left', 'right', 'up', 'down'));
  }
  // low 沒有盒子的側邊，字的那一面做到滿。
  const rim = low ? 0 : 0.16;
  const size = [far - near - rim, y1 - y0 - rim] as const;
  for (const [out, deg] of [[1, 90], [-1, 270]] as const) {
    faces.push({
      size,
      shape: flat(size, [x + out * (half + 0.01), (y0 + y1) / 2, (near + far) / 2], deg), paint, ...(glow === undefined ? {} : { glow }),
      ...(px === undefined ? {} : { px }),
    });
  }
}

/** 燈泡的光。 */
export const BULB: Rgb = [3.1, 2.15, 1.05];

/** 一顆燈泡：玻璃與上面的燈頭；y 是燈頭的底。 */
export function bulb(shop: ShowaShop, x: number, y: number, z: number, radius = 0.12, light = BULB): void {
  const { parts, low } = shop;
  const outline: readonly Spot[] = low ? [[0.02, -2.2 * radius], [radius, -1.1 * radius], [0.05, 0]] : [
    [0.02, -2.2 * radius], [0.72 * radius, -1.9 * radius], [radius, -1.25 * radius], [0.72 * radius, -0.55 * radius], [0.4 * radius, 0],
  ];
  parts.inside.push(glowing(turned(outline, x, y, z, 0, low ? 4 : 8), dim(light, powerOf(shop) === 1 ? 1 : 0.24)));
  if (!low) {
    parts.metal.push(turned([[0.06, 0], [0.06, 0.16]], x, y, z, 0x2a2622, 6));
  }
}

/** 笠燈：牆上伸出一根彎管，搪瓷的圓笠底下一顆燈泡；[x, y, z] 是笠口的中心，wallZ 是牆面。 */
export function shadeLamp(shop: ShowaShop, [x, y, z]: Point, wallZ: number, shell: number): void {
  const { parts, low } = shop;
  const out = z - wallZ;
  parts.enamel.push(
    lathe(low, [[0.52, 0], [0.5, 0.04], [0.32, 0.16], [0.13, 0.24], [0.11, 0.36]], x, y, z, shell, 14),
    // 笠的裡面是白的，被燈泡照亮。
    lathe(low, [[0.13, 0.22], [0.32, 0.14], [0.5, 0.01]], x, y, z, 0xe8e2d2, 14),
  );
  parts.metal.push(pipe(
    low ? [[x, y + 0.72, wallZ], [x, y + 0.34, z]] : [
      [x, y + 0.62, wallZ], [x, y + 0.72, wallZ + out * 0.35], [x, y + 0.74, wallZ + out * 0.72], [x, y + 0.62, wallZ + out * 0.95], [x, y + 0.34, z],
    ],
    0.045, 0x34302b, low ? 3 : 5, 'open',
  ));
  bulb(shop, x, y + 0.16, z, 0.13);
}

/** 掛在外面的簾子：竹片畫在布上，上下各一根細竹。 */
export function reedBlind({ parts, faces }: ShowaShop, [x0, x1]: Spot, [y0, y1]: Spot, z: number, paint: SignPainter): void {
  const size = [x1 - x0, y1 - y0] as const;
  faces.push({ size, shape: flat(size, [(x0 + x1) / 2, (y0 + y1) / 2, z]), paint, cloth: true, px: 36 });
  parts.metal.push(...[y0, y1].map((y) => only(bar([x0 - 0.05, y, z], [x1 + 0.05, y, z], 0.07, 0x6a5232), 'left', 'right', 'up', 'down')));
}

/** 圓的鐘，指著五點十分（太陽正好這麼低的時候）；中心 (x, y)，背面在 z。 */
export function clockDial(low: boolean, [x, y, z]: Point, radius: number, edge: number): BufferGeometry[] {
  const sides = low ? 10 : 24;
  const face = (share: number, out: number, color: number): BufferGeometry => cutout(oval(x, y, radius * share, radius * share, 0, 360 - 360 / sides, sides - 1), z + out, color);
  const hand = (deg: number, from: number, to: number, half: number, out: number): Vector3[] => {
    const [sin, cos] = [Math.sin((deg * Math.PI) / 180), Math.cos((deg * Math.PI) / 180)];
    return [[from, half], [from, -half], [to, -half], [to, half]].map(([along = 0, across = 0]) => new Vector3(
      x + radius * (sin * along - cos * across), y + radius * (cos * along + sin * across), z + out,
    ));
  };
  const marks = Array.from({ length: low ? 4 : 12 }, (_, index) => hand(index * (low ? 90 : 30), 0.68, 0.8, low || index % 3 === 0 ? 0.037 : 0.02, 0.05));
  return [face(1, 0, edge), face(0.87, 0.03, 0xe9e2cc), polygons([...marks, hand(155, -0.1, 0.46, 0.042, 0.07), hand(60, -0.11, 0.7, 0.027, 0.09)], 0x1e1b18)];
}

/** 屋頂的電視天線：桿子、橫桿與一根根的振子。 */
export function antenna({ parts, low }: ShowaShop, [x, y, z]: Point, high: number, deg: number): void {
  const [cos, sin] = [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)];
  const steel = 0x8f9290;
  const stick = (from: Point, to: Point, thick: number): BufferGeometry => only(bar(from, to, thick, steel), 'left', 'right', 'up', 'down');
  const boom = (t: number, up: number): Point => [x + cos * t, y + high + up, z + sin * t];
  parts.metal.push(stick([x, y, z], [x, y + high + 0.3, z], 0.09), stick(boom(-2, 0), boom(2.2, 0), 0.06));
  for (const [index, t] of spread(-1.9, 2.1, low ? 2 : 7).entries()) {
    const half = 1.75 - 0.13 * index * (low ? 3.5 : 1);
    const [cx, cy, cz] = boom(t, 0.04);
    parts.metal.push(stick([cx - sin * half, cy, cz + cos * half], [cx + sin * half, cy, cz - cos * half], 0.05));
  }
}
