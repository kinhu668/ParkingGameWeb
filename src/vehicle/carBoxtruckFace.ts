// 兩噸箱型貨車的車頭：兩排進氣口、直立的燈組、前擋與雨刷；保險桿是另一片鈑金。
import type { BufferGeometry } from 'three';
import type { VehicleDetail } from '../render/quality';
import { ahead, BUMPER, CAB } from './carBoxtruckShape';
import { box, merged, steps } from './carFittings';
import { fineLoop, line } from './carKeitruckShell';
import { bothSides, type Place } from './carModelKit';
import { createSweep } from './carPanels';
import { tube, type Uv } from './carSurferKit';
import { FacetBuilder, type Point3 } from './facetBuilder';
import { Bodywork, cornerOn, createDecal, createPad, disc, inset, rounded, sheetGeometry, tab, weave, type Outline, type Pieces } from './vanSheet';

/** 燈座的灰色；進氣口裡面的黑。 */
const BEZEL = 0x868b8d;
const INSIDE = 0x0c0d0e;
/** 頭燈的小鏡面往左右偏多少（公尺），輪流用。 */
const LEANS = [0.0024, -0.0012, 0.0016, -0.0026, 0.0004];

/** 車頭上的一點：用正面看到的 x 給。 */
const nose = (x: number, v: number): Uv => [CAB.uAtX(x, v), v];
/** 左右對稱的凸多邊形：右半邊由下往上。 */
const across = (rightHalf: readonly Uv[]): Uv[] => [...rightHalf, ...[...rightHalf].reverse().map(([u, v]): Uv => [-u, v])];
const pane = (x0: number, x1: number, v0: number, v1: number): Outline => [nose(x0, v0), nose(x1, v0), nose(x1, v1), nose(x0, v1)];

/** 一圈一圈的反射鏡：每一格是自己的一個平面，鍍鉻的光影就一格一格不一樣。 */
function facets(place: Place, rings: readonly (readonly [outline: Outline, proudM: number])[]): BufferGeometry {
  const builder = new FacetBuilder();
  rings.slice(1).forEach(([inner, innerM], ring) => {
    const [outer, outerM] = rings[ring] ?? [inner, innerM];
    outer.forEach((from, index) => {
      const next = (index + 1) % outer.length;
      const [to, innerTo, innerFrom] = [outer[next] ?? from, inner[next] ?? from, inner[index] ?? from];
      const corners = [[place(...from, outerM), place(...to, outerM)], [place(...innerFrom, innerM), place(...innerTo, innerM)]];
      const [hub, front] = [place(...from, 0), place(...from, 1)];
      builder.grid(corners, [front[0] - hub[0], front[1] - hub[1], front[2] - hub[2]]);
    });
  });
  return builder.build();
}

/** 頭燈的反射鏡：一格一格的小鏡面排成半個碗（越下面越朝天、越亮），每一格再偏一點點。reachAt(v) 是那個高度的外端。 */
function createMirrors(place: Place, [v0, v1]: Uv, reachAt: (v: number) => number): BufferGeometry {
  const builder = new FacetBuilder();
  const [rows, columns] = [steps(v0, v1, 4), 5];
  const corner = (share: number, v: number, leanM: number): Point3 => {
    const s = 0.018 + (reachAt(v) - 0.018) * share;
    return place(s, v, 0.005 + 0.8 * (s - 0.1) ** 2 + 1.1 * (v1 - v) ** 2 + leanM);
  };
  const [hub, front] = [place(0, v0, 0), place(0, v0, 1)];
  rows.slice(1).forEach((top, row) => {
    const bottom = rows[row] ?? top;
    for (let column = 0; column < columns; column += 1) {
      const [from, to, lean] = [column / columns, (column + 1) / columns, LEANS[(3 * row + 2 * column) % LEANS.length] ?? 0];
      builder.grid([[corner(from, bottom, lean), corner(to, bottom, -lean)], [corner(from, top, lean), corner(to, top, -lean)]], [front[0] - hub[0], front[1] - hub[1], front[2] - hub[2]]);
    }
  });
  return builder.build();
}

/** 往輪廓的中心縮到 share 倍。 */
const shrunk = (outline: Outline, share: number): Outline => {
  const [u, v] = [0, 1].map((axis) => outline.reduce((sum, point) => sum + (point[axis] ?? 0), 0) / outline.length);
  return outline.map(([atU, atV]) => [(u ?? 0) + (atU - (u ?? 0)) * share, (v ?? 0) + (atV - (v ?? 0)) * share]);
};

/**
 * 直立的燈組：上面是方向燈的反射碗，中間一條淺色的隔板，下面一顆大的頭燈。side：右 1、左 −1。
 * 燈殼是弧面的，裡面的燈裝在一塊平的底板上（弧面兩端連成的弦再後面一點）：s 從內側往外量，v 是高度。
 */
function fitLamps(work: Bodywork, side: 1 | -1): void {
  const high = work.detail === 'high';
  const own = (outline: Outline): Outline => outline.map(([u, v]) => [side * u, v]);
  const [fromU, toU] = [0.572, 0.878];
  const unit: Outline = [[0.567, 0.55], [0.883, 0.553], [0.886, 1.02], [0.577, 0.898]];
  const [from, to] = [work.place(side * fromU, 0.56, 0), work.place(side * toU, 0.56, 0)];
  const lengthM = Math.hypot(to[0] - from[0], to[2] - from[2]);
  const [alongX, alongZ] = [(to[0] - from[0]) / lengthM, (to[2] - from[2]) / lengthM];
  const backM = 0.014;
  const board: Place = high
    ? (s, v, proudM) => [from[0] + alongX * s + side * alongZ * (proudM - backM), v, from[2] + alongZ * s - Math.abs(alongX) * (proudM - backM)]
    : (s, v, proudM) => work.place(side * (fromU + ((toU - fromU) * s) / lengthM), v, proudM + 0.006);
  if (high) {
    // 四周一圈黑色的膠條，裡面挖空。
    const rim = fineLoop(unit);
    work.press(own(rim), 0.006, 0, 'trim', null);
    const front = inset(rim, 0.005).map(([u, v]) => work.place(side * u, v, 0));
    const floor = front.map(([x, y, z]): Point3 => board((x - from[0]) * alongX + (z - from[2]) * alongZ, y, 0));
    const middle = board(0.5 * lengthM, 0.74, 0);
    const inward = (center: { x: number; y: number }): Point3 => [middle[0] - center.x, middle[1] - center.y, 0];
    work.add(0x55595b, new FacetBuilder().grid([[...front, ...front.slice(0, 1)], [...floor, ...floor.slice(0, 1)]], inward).build());
    work.add(BEZEL, new FacetBuilder().fan(floor, middle, [0, 0, -1]).build());
  } else {
    work.lay(own(unit), 'trim', 0.003).lay(own(inset(unit, 0.01)), BEZEL, 0.0045);
  }
  // 頭燈：左邊圓、右邊直的 D 形，鍍鉻的一圈裡面是一格一格的鏡面，中間是透鏡與燈泡的遮罩。
  const lens = fineLoop([[0.014, 0.572], [0.165, 0.572], [0.197, 0.612], [0.207, 0.655], [0.197, 0.7], [0.165, 0.733], [0.014, 0.733]]).map(([s, v]): Uv => [s, v]);
  const bowl = disc(0.158, 0.89, 0.055, 0.055, high ? 12 : 7);
  work.add('headlight', high ? createPad(board, disc(0.1, 0.652, 0.042, 0.042, 10), 0.004, 0.025, 0.008) : createDecal(board, shrunk(lens, 0.8), 0.005));
  work.add('indicator', createPad(board, shrunk(bowl, high ? 0.42 : 0.6), 0.004, high ? 0.02 : 0.004, 0.006));
  if (high) {
    work.add('chrome', facets(board, [[lens, 0], [lens, 0.03], [shrunk(lens, 0.93), 0.022]]), createMirrors(board, [0.577, 0.728], (v) => 0.203 - 0.04 * (Math.abs(v - 0.6525) / 0.08) ** 2.2), facets(board, [[bowl, 0], [bowl, 0.02], [shrunk(bowl, 0.4), 0.004]]));
    // 鏡面之間的縫後面是黑的。
    work.add('trim', createDecal(board, lens, 0.001), createPad(board, disc(0.1, 0.652, 0.015, 0.015, 7), 0.02, 0.034, 0.004), createPad(board, [[0, 0.742], [lengthM - 0.02, 0.742], [lengthM - 0.02, 0.754], [0, 0.754]], 0, 0.03, 0.003));
    // 隔板的上緣是亮的，下面一排小格；燈殼外緣一條淺色的邊。
    work.add(0xd9dcdd, createPad(board, [[0.008, 0.812], [0.262, 0.812], [0.262, 0.828], [0.008, 0.828]], 0, 0.034, 0.004), createPad(board, [[lengthM - 0.02, 0.555], [lengthM, 0.555], [lengthM, 1.012], [lengthM - 0.02, 1.004]], 0, 0.013, 0.003), ...[0.05, 0.1, 0.15, 0.2].map((s) => createDecal(board, tab(s, 0.776, 0.008, 0.004, 0, 'low'), 0.027)));
    work.add(0x7d8284, createPad(board, [[0.008, 0.758], [0.262, 0.758], [0.262, 0.81], [0.008, 0.81]], 0, 0.025, 0.004));
  } else {
    work.add('chrome', createDecal(board, bowl, 0.002), createDecal(board, lens, 0.002));
    work.lay(own([[0.58, 0.8], [0.848, 0.8], [0.848, 0.824], [0.58, 0.824]]), 0xd9dcdd, 0.0065);
  }
}

/** 兩支雨刷都倒向左邊（駕駛座在右邊）：轉軸的蓋子、伸出來的臂、前擋下緣的刷條。 */
function createWipers(place: Place, high: boolean): BufferGeometry[] {
  return ([[0.59, 0.27, [0.29, 1.343], [-0.23, 1.336]], [-0.025, 0.55, [-0.34, 1.326], [-0.85, 1.414]]] as const).flatMap(([pivotU, share, from, to]) => {
    const at = (t: number): Uv => [from[0] + t * (to[0] - from[0]), from[1] + t * (to[1] - from[1])];
    const [holdU, holdV] = at(share);
    return [
      ...(high ? [sheetGeometry(createPad(place, disc(pivotU, 1.229, 0.021, 0.021, 8), 0, 0.034, 0.005))] : []),
      tube([place(pivotU, 1.229, 0.03), place(0.62 * pivotU + 0.38 * holdU, 0.62 * 1.229 + 0.38 * holdV + 0.012, 0.045), place(holdU, holdV + 0.006, 0.034)], 0.0075, high ? 4 : 3, 'open'),
      tube(steps(0, 1, high ? 5 : 3).map((t) => place(...at(t), 0.014)), 0.0085, high ? 4 : 3, 'open'),
    ];
  });
}

/** 兩排進氣口之間、最下面開口的上緣各一條圓潤的橫桿，兩端收平。 */
const createBar = (place: Place, v0: number, v1: number, high: boolean): BufferGeometry =>
  createSweep(place, high ? [-0.54, -0.52, -0.48, -0.42, -0.2, 0, 0.2, 0.42, 0.48, 0.52, 0.54] : [-0.54, -0.42, 0.42, 0.54], (u) => {
    const proudM = 0.016 * Math.min(1, (0.54 - Math.abs(u)) / 0.12) ** 0.7;
    return [[v0, -0.003], [v0 + 0.012, 0.6 * proudM], [0.5 * (v0 + v1), proudM], [v1 - 0.012, 0.6 * proudM], [v1, -0.003]];
  });

export function fitFace(work: Bodywork): void {
  const { place, detail } = work;
  const high = detail === 'high';
  // 兩排進氣口：中間一格長的、兩邊各一格短的；最下面一條大開口在保險桿上緣。
  for (const [low, top] of [[0.774, 0.824], [0.645, 0.696]] as const) {
    for (const [x0, x1] of [[-0.203, 0.203], [0.322, 0.508], [-0.508, -0.322]] as const) {
      work.press(pane(x0, x1, low, top), 0.006, -0.045, 'trim', INSIDE);
    }
  }
  // 尖角磨掉一點：兩面牆共用一條法線，太尖就有一面翻過去。
  work.press(across([nose(0.53, 0.547), nose(0.535, 0.557), nose(0.5, 0.59)]), 0.006, -0.05, 'trim', INSIDE);
  work.add('paint', createBar(place, 0.702, 0.768, high), createBar(place, 0.594, 0.638, high));
  for (const side of [1, -1] as const) {
    fitLamps(work, side);
    if (high) {
      // 前面板兩邊的縫，頂端斜斜接到前擋的下角。
      line(work, ([[0.577, 0.902], [0.584, 1.024], [0.59, 1.187], [0.66, 1.219], [0.632, 1.258]] as const).map(([u, v]) => [side * u, v]), 0.005);
    }
  }
  if (high) {
    line(work, steps(-0.59, 0.59, 6).map((x) => nose(x, 1.187)), 0.006);
    line(work, steps(-0.572, 0.572, 6).map((x) => nose(x, 0.832)), 0.005);
    work.add('trim', ...[0.31, -0.31].map((x) => createPad(place, tab(...nose(x, 1.226), 0.014, 0.011, 0.005, detail), 0, 0.016, 0.005)));
  }
  // 前擋與鈑金齊平：下面兩角的圓弧很大。
  const corners = [[0.56, 1.248, 0.06], [0.805, 1.316, 0.064], [0.868, 1.4, 0.034], [0.886, 1.995, 0.085], [0.6, 2.018, 0.02]] as const;
  work.glaze([...corners, ...[...corners].reverse().map(([u, v, radiusM]) => [-u, v, radiusM] as const)], 0.028, 0).add('trim', ...createWipers(place, high));
}

/** 保險桿：上下緣是圓的，中間兩個開口、兩端各一片霧燈的蓋板；頂面往後接到車頭，底下與兩端都封起來。 */
export function createBumper(detail: VehicleDetail): Pieces {
  const high = detail === 'high';
  const rows = high ? [0.35, 0.36, 0.38, 0.505, 0.526, 0.538] : [0.35, 0.38, 0.505, 0.538];
  const shares = high ? [0, 0.5, 0.7, 0.8, 0.87, 0.92, 0.96, 1] : [0, 0.6, 0.85, 1];
  const endU = (v: number): number => BUMPER.uAtZ(ahead(-0.885), v);
  const all = [...shares.slice(1).map((share) => -share).reverse(), ...shares];
  const at = (x: number, v: number): Uv => [BUMPER.uAtX(x, v), v];
  const work = new Bodywork(BUMPER.nose, weave(rows.map((v) => all.map((share) => cornerOn(BUMPER.nose, share * endU(v), v)))), detail);
  for (const side of [1, -1] as const) {
    const opening = (corners: readonly (readonly [x: number, v: number])[]): Outline => rounded(corners.map(([x, v]) => [...at(side * x, v), 0.012]), high ? 1 : 0);
    work.press(opening([[0.274, 0.377], [0.463, 0.377], [0.459, 0.466], [0.278, 0.466]]), 0.01, -0.045, 'trim');
    // 沒有裝霧燈的蓋板。
    work.gap(opening([[0.63, 0.392], [0.762, 0.392], [0.752, 0.462], [0.636, 0.462]]), 0.006);
  }
  const edge = (v: number): Point3[] => all.map((share) => BUMPER.nose(share * endU(v), v, 0));
  const end = rows.map((v) => BUMPER.nose(endU(v), v, 0));
  const [top, bottom] = [edge(0.538), edge(0.35)];
  const [endX, , endZ] = end[0] ?? [0, 0, 0];
  return [
    ...work.finish(),
    ['paint', new FacetBuilder().grid([top, top.map(([x, y, z]): Point3 => [0.97 * x, y + 0.002, z + 0.075])], [0, 1, 0]).build()],
    ['paint', bothSides(new FacetBuilder().grid([end, end.map(([x, y, z]): Point3 => [x - 0.1, y, z])], [0, 0, 1]).build())],
    ['trim', merged([
      new FacetBuilder().grid([bottom, bottom.map(([x, y]): Point3 => [x, y, ahead(-0.8)])], [0, -1, 0]).build(),
      // 保險桿與車頭之間的黑底，連同兩端的角落。
      box([1.08, 0.24, 0.02], [0, 0.48, ahead(-1)]),
      bothSides(new FacetBuilder().grid([0.42, 0.565].map((y) => [endX - 0.15, endX - 0.012].map((x): Point3 => [x, y, endZ + 0.012])), [0, 0, -1]).build()),
    ])],
  ];
}
