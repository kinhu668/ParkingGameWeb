// 輕型卡車的車頭：頭燈、進氣口、保險桿上的大開口、前擋與雨刷。都描在或挖在 carKeitruckShape.ts 的曲面上。
import type { BufferGeometry } from 'three';
import { steps } from './carFittings';
import type { Place } from './carModelKit';
import { createReflector, fine, fineLoop, line } from './carKeitruckShell';
import { CAB, joinU } from './carKeitruckShape';
import { createSweep } from './carPanels';
import { tube, type Uv } from './carSurferKit';
import { FacetBuilder, type Point3 } from './facetBuilder';
import { createDecal, createPad, createSheet, disc, lifted, PLASTIC, sheetGeometry, tab, type Bodywork, type Outline, type Pieces } from './vanSheet';

/** 車頭上的一點，用正面看到的 x 給。 */
const nose = (x: number, v: number): Uv => [CAB.uAtX(x, v), v];
/** 左右對稱的凸多邊形：右半邊由下往上。 */
const across = (rightHalf: readonly Uv[]): Outline => [...rightHalf.map(([x, v]) => nose(x, v)), ...[...rightHalf].reverse().map(([x, v]) => nose(-x, v))];

/**
 * 開口下緣要留下來的一塊三角形鈑金：from、to 在開口的邊上，經過 peak 的上緣往裡折 depthM。
 * 開口的黑邊順著真正的曲面，會從折面的鈑金裡戳出來：這一塊也直接取在曲面上，下緣再多蓋一點。
 */
function keep(work: Bodywork, [from, peak, to]: readonly [Uv, Uv, Uv], depthM: number): void {
  const proudM = 0.0015;
  const us = [...fine([from, to]).map(([u]) => u), peak[0]].sort((a, b) => a - b);
  const between = ([u0, v0]: Uv, [u1, v1]: Uv, u: number): number => v0 + ((v1 - v0) * (u - u0)) / (u1 - u0);
  const top = (u: number): number => ((u - peak[0]) * (to[0] - from[0]) < 0 ? between(from, peak, u) : between(peak, to, u));
  const fold = (outM: number): Point3[] => us.map((u) => work.place(u, top(u), outM));
  work.add('paint', lifted(createSheet(work.place, us, (u) => [between(from, to, u) - 0.006, top(u)]), proudM), new FacetBuilder().grid([fold(proudM), fold(-depthM)], [0, 1, 0]).build());
}

/** 頭燈：深色的燈座一直包到門縫；下緣靠內側往下凸一塊，那裡是日行燈。side：右 1、左 −1。 */
function fitHeadlamp(work: Bodywork, side: 1 | -1): void {
  const high = work.detail === 'high';
  const sides = high ? 12 : 7;
  const end = (v: number, inM: number): Uv => [joinU(v) - inM, v];
  const [corner, notch] = [nose(0.411, 0.802), nose(0.54, 0.8)];
  const aside = ([u, v]: Uv): Uv => [side * u, v];
  const depthM = 0.042;
  // low 的燈座是描上去的，裡面的東西疊在它外面。
  const sunk: Place = (u, v, proudM) => work.place(side * u, v, proudM - (high ? depthM : -0.003));
  // 凸出來的那一塊以外，下緣的鈑金留著。
  if (high) {
    keep(work, [aside(notch), aside(nose(0.571, 0.836)), aside(end(0.852, 0.009))], depthM);
  }
  // 斜邊再陡一點，上緣繞過車角的那幾面就會翻過去。
  work.press(fineLoop([corner, notch, end(0.852, 0.009), end(0.998, 0.009), nose(0.454, 0.947)].map(aside)), 0.015, -depthM, 'trim');
  const pieces: Pieces = [
    ...createReflector(sunk, [nose(0.474, 0.857), nose(0.548, 0.859), nose(0.553, 0.928), nose(0.486, 0.926)], 0.02),
    ...createReflector(sunk, disc(...nose(0.622, 0.899), 0.036, 0.036, sides), 0.013),
    ...createReflector(sunk, disc(...nose(0.694, 0.916), 0.031, 0.031, sides), 0.011),
    ['headlight', sheetGeometry(createPad(sunk, [nose(0.445, 0.813), nose(0.53, 0.813), nose(0.536, 0.837), nose(0.452, 0.837)], 0.004, 0.028, 0.004))],
    ['indicator', sheetGeometry(createPad(sunk, [end(0.87, 0.04), end(0.873, 0.019), end(0.982, 0.019), end(0.976, 0.04)], 0.002, 0.02, 0.005))],
  ];
  pieces.forEach(([part, geometry]) => work.add(part, geometry));
}

/** 兩支雨刷都倒向左邊（駕駛座在右邊）：從轉軸伸出來的臂，貼著前擋下緣的刷條。 */
function createWipers(place: Place, high: boolean): BufferGeometry[] {
  return ([[0.468, 0.4, -0.07], [-0.018, -0.1, -0.53]] as const).flatMap(([pivotX, fromX, toX]) => {
    const arm = [place(...nose(pivotX, 1.068), 0.012), place(...nose(pivotX - 0.16, 1.128), 0.024), place(...nose(0.5 * (fromX + toX), 1.143), 0.024)];
    const [fromU, toU] = [CAB.uAtX(fromX, 1.12), CAB.uAtX(toX, 1.12)];
    return [
      tube(arm, 0.006, high ? 4 : 3, 'open'),
      createSweep(place, steps(fromU, toU, high ? 4 : 2), (u) => {
        const v = 1.121 + (0.03 * (fromU - u)) / (fromU - toU);
        return [[v, 0.002], [v + 0.002, 0.02], [v + 0.009, 0.02], [v + 0.011, 0.002]];
      }),
    ];
  });
}

export function fitFace(work: Bodywork): void {
  const { place, detail } = work;
  const high = detail === 'high';
  // 笑臉形的飾板：上緣縮在商標板下面，下緣一道順著嘴角彎上去的縫；裡面上下兩條黑色的進氣口；保險桿上的大開口。
  const smile: Uv[] = [[0.3, 0.668], [0.39, 0.675], [0.45, 0.692], [0.497, 0.723], [0.528, 0.765], [0.545, 0.808]];
  if (high) {
    // 先描縫、再壓下去：縫才不會在折線上裂成兩條。
    line(work, [...[...smile].reverse().map(([x, v]) => nose(-x, v)), ...smile.map(([x, v]) => nose(x, v))], 0.006);
    work.press(across(smile), 0.004, -0.005);
  }
  for (const side of high ? [1, -1] : []) {
    // 大開口下面兩角的台階。
    keep(work, [nose(side * 0.251, 0.429), nose(side * 0.325, 0.499), nose(side * 0.444, 0.503)], 0.045);
  }
  work
    // 尖角磨掉一點：兩面牆共用一條法線，太尖就有一面翻過去。
    .press(across([[0.337, 0.924], [0.357, 0.937], [0.354, 0.941]]), 0.004, -0.014, 'trim')
    .press(across([[0.296, 0.717], [0.349, 0.797]]), 0.012, -0.03, 'trim')
    .press(across([[0.251, 0.429], [0.444, 0.503], [0.444, 0.606], [0.422, 0.628]]), 0.01, -0.045, 'trim');
  for (const side of [1, -1] as const) {
    fitHeadlamp(work, side);
    const at = (x: number, v: number): Uv => nose(side * x, v);
    if (high) {
      // 保險桿角塊、引擎室蓋的縫；倒車雷達。
      line(work, [at(0.446, 0.5), at(0.443, 0.336)], 0.005);
      line(work, [at(0.361, 0.944), at(0.456, 0.949)], 0.005);
      line(work, [at(0.572, 0.955), at(0.583, 0.98), at(0.6, 1.06), at(0.6, 1.085)], 0.005);
      const sensor = at(0.668, 0.464);
      work.add('trim', createDecal(place, disc(...sensor, 0.0185, 0.0185, 10), 0.0015)).add('paint', createPad(place, disc(...sensor, 0.016, 0.016, 10), 0, 0.004, 0.003));
    }
  }
  // 保險桿與上面鈑金的接縫。
  line(work, steps(-1, 1, high ? 12 : 6).map((share): Uv => [share * joinU(0.653), 0.653]), high ? 0.006 : 0.009);
  if (high) {
    // 大開口裡的橫格柵、前擋下面的噴水口。
    const slat = (v: number, halfM: number): BufferGeometry => createSweep(place, [-halfM, 0, halfM], () => [[v, -0.04], [v + 0.002, -0.022], [v + 0.013, -0.022], [v + 0.015, -0.04]]);
    work.add(PLASTIC, slat(0.462, 0.27), slat(0.51, 0.42), slat(0.553, 0.42), slat(0.593, 0.42));
    work.add('trim', ...[0.12, -0.34].map((x) => createPad(place, tab(...nose(x, 1.055), 0.012, 0.007, 0.004, detail), 0, 0.007, 0.003)));
  }
  // 前擋與鈑金齊平：四周一圈黑邊印在玻璃上。
  work.glaze(across([[0.676, 1.106], [0.606, 1.624]]).map(([u, v]) => [u, v, 0.055]), 0.034, 0).add('trim', ...createWipers(place, high));
}
