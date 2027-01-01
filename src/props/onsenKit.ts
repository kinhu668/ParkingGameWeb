// 5-5 雪夜溫泉街西側的木造老屋共用的殼：塗得黑黑的柱樑與灰泥牆、深深的簷下一根一根頭上塗白的椽子、厚厚的雪頂、
// 積了雪的庇與陽台。窗在 onsenWindows.ts，招牌在 onsenSigns.ts，每一間的一樓與店裡在自己的檔案裡擺。
// 單位是英尺；正面朝 +Z，牆面在 z = 0，y = 0 是柏油。離地 9.8 ft 以下的東西都不能凸出牆面（車子從旁邊開過）。
import { Vector3 } from 'three';
import { EAST, raked, WEST } from './alleyKit';
import { grain, timber } from './backyardHouses';
import { cutout } from './nightNorthKit';
import { quad, spread } from './nightSouthKit';
import { block, only, polygons, shade } from './partShapes';
import type { Spot } from './plazaStores';
import { showWindow } from './showaHouseKit';
import { clapboards, facing, mortar, planks, upright, type ShowaShop } from './showaKit';
import { icicles, roofSnow, snowCap } from './snowKit';
import { panel, type BuildingBlock, type Opening } from './storefrontKit';
import { pipe } from './tubes';
import { balcony, windowBand, type Balcony, type Band } from './onsenWindows';

/** 塗了好幾層、煙燻過的木頭；椽子頭上防雨的白漆；奶油色與土黃色的灰泥。 */
export const DARK = 0x3d2b1f;
const TIP = 0xd6d0c0;
export const CREAM = 0xcdc2a8;
export const OCHRE = 0xb99f70;

/** 屋頂往兩邊鄰居伸出多少。 */
const VERGE = 0.32;
/** 屋面的木板多厚：椽子從這裡往下。 */
const DECK = 0.1;

export interface Body {
  /** 左右兩面牆、往後多深。 */
  readonly x: Spot;
  readonly depth: number;
  /** 牆線上的屋面多高、屋脊再高多少。 */
  readonly eave: number;
  readonly rise: number;
  /** 山牆朝街；不給是屋簷朝街。 */
  readonly gabled?: true;
  /** 屋頂往街上伸多遠。 */
  readonly out: number;
  /** 雪多厚。 */
  readonly snow: number;
  /** 遠的不做椽子與托樑。 */
  readonly far?: true;
}

/** 屋面上的高度：平入的給 z，妻入的給 x。 */
function surface({ x: [x0, x1], depth, eave, rise, gabled }: Body): (at: number) => number {
  const [middle, half] = gabled === true ? [(x0 + x1) / 2, (x1 - x0) / 2] : [-depth / 2, depth / 2];
  return (at) => eave + rise * (1 - Math.abs(at - middle) / half);
}

/** 擋鏡頭、擋光的方塊：高度到屋頂的一半。 */
export const massOf = ({ x: [x0, x1], depth, eave, rise }: Body): BuildingBlock => ({ x0, x1, front: 0, back: -depth, top: eave + rise / 2 });

/** 伸到街上的庇、二樓的陽台、行燈、屋簷與上面的雪：跟在後面的鏡頭過橋頭轉彎時要從前面繞過去，開場的鏡頭要從屋簷上面飛過去。 */
export const overhang = ({ x: [x0, x1], eave, rise, gabled, snow }: Body, front: number): BuildingBlock => ({ x0, x1, front, back: 0, base: 10.2, top: eave + (gabled ? rise / 2 : snow) });

// ── 屋頂 ─────────────────────────────────────────────────────────────

/** 一排椽子：從牆上斜著伸到簷口，頭上塗白；line 是屋面（往下 DECK 就是椽子的上緣）。 */
export function rafters({ parts, low, rng }: ShowaShop, xs: readonly number[], [z0, z1]: Spot, line: (z: number) => number, size: Spot, color: number): void {
  const [half, tall] = [size[0] / 2, size[1]];
  for (const x of xs) {
    const top = line(z1) - DECK;
    parts.wood.push(grain(
      only(raked(x, [z0, line(z0) - DECK], [z1, top], size[0], tall, shade(color, 0.85 + 0.3 * rng())), 'down', ...(low ? [] : (['left', 'right'] as const))), 0, rng,
    ));
    parts.trim.push(panel(x - half, x + half, top - tall, top - 0.01, z1 + 0.012, shade(TIP, 0.86 + 0.18 * rng())));
  }
}

/** 屋簷朝街的屋頂：簷底、椽子、出桁與托著它的腕木、兩端的破風板。 */
function eavesRoof(shop: ShowaShop, body: Body): void {
  const { parts, low, rng } = shop;
  const { x: [x0, x1], depth, eave, rise, out, snow, far = false } = body;
  const [at, a, b, rear, ridge] = [surface(body), x0 - VERGE, x1 + VERGE, -depth - 1.1, -depth / 2];
  const edge = at(out);
  parts.wood.push(
    planks([[new Vector3(a, at(0) - DECK, 0), new Vector3(b, at(0) - DECK, 0), new Vector3(b, edge - DECK, out), new Vector3(a, edge - DECK, out)]], 0x54402f, 0, rng),
    timber([a, b], [edge - DECK - 0.05, edge + 0.05], [out - 0.05, out + 0.05], DARK, rng, 'front', 'down'),
    timber([a, b], [at(rear) - 0.35, at(rear) + 0.03], [rear, rear + 0.1], DARK, rng, 'back'),
    ...[a, b].flatMap((x, index) => ([[ridge, out], [rear, ridge]] as const).map(([from, to]) => grain(only(
      raked(x + (index === 0 ? 0.07 : -0.07), [from, at(from) + 0.04], [to, at(to) + 0.04], 0.14, 0.66, shade(DARK, 1.15)), index === 0 ? 'left' : 'right', 'down', 'front',
    ), 0, rng))),
  );
  if (!far) {
    rafters(shop, spread(x0 + 0.2, x1 - 0.2, Math.round((x1 - x0) / (low ? 2.7 : 1.32))), [0, out - 0.06], at, [0.18, 0.27], DARK);
    // 出桁：簷下離牆一尺多的地方再架一根樑，一根一根的腕木托著。
    const [beam, z] = [at(1.45) - DECK - 0.3, 1.45];
    parts.wood.push(
      timber([x0, x1], [beam - 0.42, beam], [z - 0.17, z + 0.17], DARK, rng, 'front', 'down', 'left', 'right'),
      ...spread(x0 + 0.24, x1 - 0.24, low ? 2 : 4).map((x) => timber([x - 0.16, x + 0.16], [beam - 0.8, beam - 0.42], [0, z + 0.42], DARK, rng, 'left', 'right', 'down')),
    );
    parts.trim.push(...spread(x0 + 0.24, x1 - 0.24, low ? 2 : 4).map((x) => panel(x - 0.16, x + 0.16, beam - 0.8, beam - 0.42, z + 0.43, TIP)));
  }
  parts.gravel.push(roofSnow(shop, {
    along: 'x', span: [a, b], line: [[rear, at(rear)], [ridge, eave + rise], [out, edge]],
    thick: snow, rear: true, far: far && shop.options.detail === 'low',
  }));
}

/** 山牆朝街的屋頂：伸出來的簷底、兩片破風板與懸魚、托著屋頂的桁。 */
function gableRoof(shop: ShowaShop, body: Body): void {
  const { parts, low, rng } = shop;
  const { x: [x0, x1], depth, eave, rise, out, snow, far = false } = body;
  const [at, a, b, middle, peak, rear] = [surface(body), x0 - VERGE, x1 + VERGE, (x0 + x1) / 2, eave + rise, -depth - 1.1];
  const slopes: readonly Spot[] = [[a, middle], [middle, b]];
  /** 沿著屋面的一條：從屋面往下 from 到 to，正面在 z。 */
  const strip = (z: number, from: number, to: number): Vector3[][] =>
    slopes.map(([l, r]) => [new Vector3(l, at(l) - to, z), new Vector3(r, at(r) - to, z), new Vector3(r, at(r) - from, z), new Vector3(l, at(l) - from, z)]);
  const under = (z0: number, z1: number, drop: number): Vector3[][] =>
    slopes.map(([l, r]) => [new Vector3(l, at(l) - drop, z0), new Vector3(r, at(r) - drop, z0), new Vector3(r, at(r) - drop, z1), new Vector3(l, at(l) - drop, z1)]);
  const sideEdge = (x: number, from: number, to: number): Vector3[] =>
    [[from, -0.42], [to, -0.42], [to, 0.03], [from, 0.03]].map(([z = 0, up = 0]) => new Vector3(x, at(x) + up, z));
  parts.wood.push(
    planks(under(0, out, DECK), 0x54402f, 0, rng),
    // 破風板兩層：下面寬的一片，上面壓著一條曬淡了的。
    planks([...strip(out, 0.12, 1.02), ...under(out - 0.18, out, 1.02)], shade(DARK, 1.12), 0, rng, 0.2),
    planks([...strip(out + 0.09, -0.04, 0.24), ...under(out, out + 0.09, 0.24)], 0x6b543f, 0, rng, 0.2),
    // 兩側的簷口。
    planks([sideEdge(a, rear, out), sideEdge(b, out, rear)], DARK, 0, rng),
  );
  if (!far) {
    // 桁與母屋：從牆裡伸出來，頂住屋面。
    for (const x of low ? [x0 + 0.3, x1 - 0.3] : [x0 + 0.3, (x0 + middle) / 2, middle, (middle + x1) / 2, x1 - 0.3]) {
      const top = at(x) - DECK - 0.04;
      parts.wood.push(timber([x - 0.19, x + 0.19], [top - 0.5, top - 0.09], [0, out - 0.3], DARK, rng, 'front', 'left', 'right', 'down'));
      parts.trim.push(panel(x - 0.19, x + 0.19, top - 0.5, top - 0.09, out - 0.285, TIP));
    }
    const fish: readonly Spot[] = [
      [0, -1.55], [0.26, -1.16], [0.66, -0.98], [0.5, -0.6], [0.8, -0.2], [0.42, 0.16], [-0.42, 0.16], [-0.8, -0.2], [-0.5, -0.6], [-0.66, -0.98], [-0.26, -1.16],
    ];
    parts.wood.push(cutout(fish.map(([x, y]) => [middle + x, peak - 0.92 + y] as const), out + 0.06, 0x57422f));
  }
  parts.gravel.push(roofSnow(shop, {
    along: 'z', span: [rear, out + 0.12], line: [[a, at(a)], [middle, peak], [b, at(b)]],
    thick: snow, over: 0.3 * snow, rear: true, far: far && shop.options.detail === 'low',
  }));
}

// ── 牆 ───────────────────────────────────────────────────────────────

/** 牆的做法：灰泥，或一片壓著一片的下見板。 */
export interface Cladding {
  readonly clad: 'plaster' | 'boards';
  readonly color: number;
}

export interface Storey extends Cladding {
  /** 這一層從哪裡到哪裡高。 */
  readonly span: Spot;
  readonly bands: readonly Band[];
  /** 兩端以外的柱子（中心的 x）。 */
  readonly posts?: readonly number[];
  readonly rail?: Balcony;
}

/** 樓上的一層：牆與一排窗、露在外面的柱子、上下兩道大樑、窗上的長押。 */
export function storey(shop: ShowaShop, { x: [x0, x1] }: Body, { clad, color, span: [foot, top], bands, posts = [], rail }: Storey): void {
  const { parts, low, rng } = shop;
  const holes = bands.map(({ hole }) => hole);
  if (clad === 'boards') {
    clapboards(shop, [x0 + 0.4, x1 - 0.4, foot, top], 0, { color, pitch: 0.72, battens: 2.95 }, holes);
  } else {
    mortar(shop, [x0 + 0.4, x1 - 0.4, foot, top], 0, color, holes, 0.4);
  }
  // 柱子讓開窗洞：窗子整排的時候只剩上下兩截。
  const pieces = posts.flatMap((x): Opening[] => {
    const cut = holes.find(([a, b]) => x > a && x < b);
    return cut === undefined ? [[x - 0.2, x + 0.2, foot, top]] : [[x - 0.2, x + 0.2, foot, cut[2] - 0.2], [x - 0.2, x + 0.2, cut[3] + 0.24, top]];
  });
  parts.wood.push(
    ...[x0, x1 - 0.44].map((x) => timber([x, x + 0.44], [foot, top], [-0.3, 0.12], DARK, rng, 'front', 'left', 'right')),
    ...pieces.filter(([, , low_, high]) => high - low_ > 0.3).map(([a, b, low_, high]) => timber([a, b], [low_, high], [0, 0.1], DARK, rng, 'front', 'left', 'right')),
    timber([x0, x1], [foot, foot + 0.62], [0, 0.2], DARK, rng, 'front', 'up', 'down'),
    timber([x0, x1], [top - 0.56, top], [0, 0.18], DARK, rng, 'front', 'down', ...(low ? [] : (['up'] as const))),
  );
  for (const band of bands) {
    windowBand(shop, 0.02, band, DARK);
  }
  if (rail !== undefined) {
    balcony(shop, rail, DARK);
  }
}

/** 山牆的三角：灰泥、樑與束，頂上的格子通風口。貼在 z = 0。 */
export function gableFace(shop: ShowaShop, body: Body, base: number, { clad, color }: Cladding, struts = true): void {
  const { parts, low, rng } = shop;
  const { x: [x0, x1], eave, rise } = body;
  const [at, middle] = [surface(body), (x0 + x1) / 2];
  if (clad === 'boards') {
    parts.wood.push(upright(shop, [x0, x1], base, at, 0, 0.8, color, middle));
  } else {
    // 收成一點的地方給兩個角一樣的高度，才不會有三點一線的面。
    parts.stucco.push(polygons([...(base < eave ? [quad(x0, x1, base, eave, 0)] : []), [
      new Vector3(x0, eave, 0), new Vector3(x1, eave, 0), new Vector3(middle, eave + rise, 0),
    ]], color));
  }
  const half = (y: number): number => ((x1 - x0) / 2) * (1 - (y - eave) / rise);
  const levels = struts ? [eave + 0.1, eave + rise * 0.42] : [eave + 0.1];
  parts.wood.push(...levels.map((y) => timber([middle - half(y) + 0.1, middle + half(y) - 0.1], [y - 0.42, y], [0, 0.17], DARK, rng, 'front', 'up', 'down')));
  if (struts) {
    const step = (x1 - x0) / 8;
    for (const x of low ? [0] : [-2 * step, -step, 0, step, 2 * step]) {
      parts.wood.push(timber([middle + x - 0.17, middle + x + 0.17], [eave + 0.1, at(middle + x) - 0.5], [0, 0.13], DARK, rng, 'front', 'left', 'right'));
    }
  }
}

export interface Flank extends Cladding {
  /** 1 = 右邊（+x）的牆，−1 = 左邊的。 */
  readonly side: 1 | -1;
  /** 從多高開始做：更低的地方被鄰居擋住，看不到。 */
  readonly from: number;
  /** 下半截釘木板，釘到多高。 */
  readonly skirt?: number;
  /** 窗；hole 的左右是離正面多遠。 */
  readonly bands?: readonly Band[];
  /** 柱子與樑露在外面：哪幾個高度有樑。 */
  readonly beams?: readonly number[];
  /** 牆上別的東西；本地的 x 是 along(離正面多遠)。 */
  readonly build?: (wall: ShowaShop, along: (deep: number) => number) => void;
}

/** 側面的牆，一直做到屋面底下。牆面退進去一點點，不與屋角的柱子疊在一起。 */
export function flank(shop: ShowaShop, body: Body, { side, from, clad, color, skirt = from, bands = [], beams = [], build }: Flank): void {
  const { x: [x0, x1], depth, eave, rise, gabled } = body;
  // 右邊的牆本地 x 往後，左邊的往前。
  const along = (deep: number): number => side * deep;
  const top = (x: number): number => (gabled === true ? eave : eave + rise * (1 - Math.abs(Math.abs(x) - depth / 2) / (depth / 2)));
  const span: Spot = side > 0 ? [0, depth] : [-depth, 0];
  const windows = bands.map((band): Band => {
    const [near, deep, foot, head] = band.hole;
    return { ...band, hole: side > 0 ? [near, deep, foot, head] : [-deep, -near, foot, head] };
  });
  const holes = windows.map(({ hole }) => hole);
  facing(shop, side > 0 ? EAST : WEST, side > 0 ? x1 : x0, 0, (wall) => {
    const { parts, low, rng } = wall;
    const middle = along(depth / 2);
    if (skirt > from) {
      clapboards(wall, [...span, from, skirt], -0.02, { color: 0x4f3927, pitch: 0.8, battens: 2.6 }, holes.filter(([, , , head]) => head < skirt));
    }
    const upper = holes.filter(([, , foot]) => foot > skirt);
    if (clad === 'boards' && upper.length === 0) {
      parts.wood.push(upright(wall, span, skirt, top, -0.02, 1.1, color, middle));
    } else {
      if (clad === 'boards') {
        clapboards(wall, [...span, skirt, eave], -0.02, { color, pitch: 0.8, battens: 2.6 }, upper);
      } else {
        mortar(wall, [...span, skirt, eave], -0.02, color, upper, 0.4);
      }
      if (gabled !== true) {
        const peak = [new Vector3(span[0], eave, -0.02), new Vector3(span[1], eave, -0.02), new Vector3(middle, eave + rise, -0.02)];
        (clad === 'boards' ? parts.wood : parts.stucco).push(clad === 'boards' ? planks([peak], color, Math.PI / 2, rng) : polygons([peak], color));
      }
    }
    for (const band of windows) {
      windowBand(wall, 0.02, band, DARK);
    }
    if (beams.length > 0) {
      const xs = spread(0.2, depth - 0.2, low ? 2 : 4).map(along);
      parts.wood.push(
        ...beams.map((y) => timber(span, [y - 0.4, y], [-0.02, 0.03], DARK, rng, 'front')),
        ...xs.map((x) => timber([x - 0.19, x + 0.19], [skirt, top(x) - 0.3], [-0.02, 0.022], DARK, rng, 'front')),
      );
    }
    build?.(wall, along);
  });
}

/** 屋頂、後面的牆。 */
export function shell(shop: ShowaShop, body: Body, rear: number): void {
  const { x: [x0, x1], depth, eave, rise, gabled } = body;
  if (gabled === true) {
    gableRoof(shop, body);
  } else {
    eavesRoof(shop, body);
  }
  facing(shop, Math.PI, 0, -depth, ({ parts }) => {
    parts.stucco.push(polygons([
      quad(-x1, -x0, 0, eave, 0), ...(gabled === true ? [[new Vector3(-x1, eave, 0), new Vector3(-x0, eave, 0), new Vector3(-(x0 + x1) / 2, eave + rise, 0)]] : []),
    ], rear));
  });
}

// ── 庇 ───────────────────────────────────────────────────────────────

export interface Pent {
  readonly span: Spot;
  /** 接牆的地方、簷口：屋面多高。 */
  readonly high: number;
  readonly foot: number;
  readonly out: number;
  readonly snow: number;
  /** 冰柱最短、最長；不給就沒有。 */
  readonly ice?: Spot;
  /** 遠的：low 不做椽子，雪也粗一點。 */
  readonly far?: boolean;
}

/** 兩層樓中間的庇：椽子、簷口的板子、兩端的側板、上面的雪與簷口的冰柱。 */
export function snowPent(shop: ShowaShop, { span: [x0, x1], high, foot, out, snow, ice, far = false }: Pent): void {
  const { parts, low, rng, options } = shop;
  const plain = far && options.detail === 'low';
  const line = (z: number): number => high + ((foot - high) * z) / out;
  parts.wood.push(
    planks([[new Vector3(x0, high - DECK, 0), new Vector3(x1, high - DECK, 0), new Vector3(x1, foot - DECK, out), new Vector3(x0, foot - DECK, out)]], 0x54402f, 0, rng),
    timber([x0, x1], [foot - DECK - 0.05, foot + 0.04], [out - 0.04, out + 0.05], shade(DARK, 1.2), rng, 'front', 'down'),
    ...[x0, x1].map((x, index) => grain(only(
      raked(x + (index === 0 ? 0.06 : -0.06), [0, high + 0.03], [out, foot + 0.03], 0.12, 0.42, shade(DARK, 1.1)), index === 0 ? 'left' : 'right', 'down', 'front',
    ), 0, rng)),
  );
  if (out > 1.4 && !plain) {
    rafters(shop, spread(x0 + 0.3, x1 - 0.3, Math.round((x1 - x0) / (low ? 2.6 : 1.25))), [0, out - 0.05], line, [0.15, 0.22], DARK);
  }
  parts.gravel.push(roofSnow(shop, { along: 'x', span: [x0, x1], line: [[0, high], [out, foot]], thick: snow, wall: 'first', over: Math.min(0.55, 0.45 * snow), far: plain }));
  if (ice !== undefined) {
    parts.enamel.push(...icicles(shop, [x0 + 0.2, foot - 0.02, out + 0.1], [x1 - 0.2, foot - 0.02, out + 0.1], ice, 0.42));
  }
}

/** 窗上、門上的一條小簷：一片木板、上面一條雪。 */
export function ledge(shop: ShowaShop, [x0, x1]: Spot, y: number, out: number, snow = 0.34): void {
  const { parts, rng } = shop;
  parts.wood.push(timber([x0, x1], [y - 0.14, y], [0, out], shade(DARK, 1.1), rng, 'front', 'down', 'left', 'right'));
  parts.gravel.push(snowCap(shop, [[x0 + 0.05, y, out * 0.52], [x1 - 0.05, y, out * 0.52]], out * 0.98, snow));
}

/** 店面的櫥窗：大玻璃，窗台下是橫的木板，最底下一排石頭。 */
export function displayWindow(shop: ShowaShop, opening: Opening, panes: number): void {
  const [x0, x1, sill] = opening;
  showWindow(shop, opening, panes, DARK);
  clapboards(shop, [x0, x1, 0.4, sill], -0.03, { color: 0x4a3524, battens: 0 });
  shop.parts.stone.push(only(block(x0, x1, 0, 0.4, -0.3, 0.02, 0x7c776c), 'front', 'up'));
}

/** 兩間屋子中間的縫：裡面用板子封住，前面一根落水管、一根細的電線管。 */
export function gap({ parts, low, rng }: ShowaShop, [x0, x1]: Spot, top: number): void {
  const [x, wide] = [x0 + (x1 - x0) * 0.42, x1 - x0];
  const side = (at: number, front: number, back: number): Vector3[] => [new Vector3(at, 0, front), new Vector3(at, 0, back), new Vector3(at, 11, back), new Vector3(at, 11, front)];
  // 兩邊的牆也要封：從縫裡斜著看，才不會看到店裡面。
  parts.wood.push(planks([quad(x0, x1, 0, top, -1.3), side(x0, 0, -1.3), side(x1, -1.3, 0)], 0x3a2c21, Math.PI / 2, rng));
  parts.metal.push(pipe(
    low ? [[x, top - 0.6, -0.6], [x, 0, -0.6]] : [[x, top - 0.6, -0.6], [x, 0.5, -0.6], [x, 0.16, -0.25]],
    0.24 * wide, shade(0x6a6458, 0.8 + 0.4 * rng()), low ? 4 : 9, 'open',
  ));
  if (!low) {
    parts.metal.push(
      pipe([[x1 - 0.1, top - 2, -0.5], [x1 - 0.1, 0.3, -0.5]], 0.05, 0x8a867c, 5, 'open'),
      ...[3.2, 7.4, 11.6].filter((y) => y < top - 1).map((y) => only(
        block(x - 0.3 * wide, x + 0.3 * wide, y, y + 0.09, -0.86, -0.33, 0x4a453d), 'front', 'left', 'right', 'up', 'down',
      )),
    );
  }
}
