// 圓頂小車另外裝上去的東西：前後兩條細細的鍍鉻保險桿、葉子板上的圓後視鏡、雨刷，以及輪拱裡面與車底看得到的深色鈑金。
import { CatmullRomCurve3, Vector3, type BufferGeometry } from 'three';
import type { VehicleDetail } from '../render/quality';
import { ARCHES } from './carBubbleBody';
import { sparse, swept } from './carBubbleKit';
import { onPanel } from './carBubbleSkin';
import { box, merged, steps } from './carFittings';
import { bothSides, type Place } from './carModelKit';
import { sheet, tube, type Uv } from './carSurferKit';
import { FacetBuilder, type Point3 } from './facetBuilder';
import { createPad, disc, sheetGeometry, type Pieces } from './vanSheet';

/** 保險桿的斷面 [往外, 往上]：上半截鼓鼓的，下面一道淺溝，再一道窄邊。 */
const BUMPER_SECTION: readonly Uv[] = [[-0.012, 0.029], [0.003, 0.0325], [0.016, 0.025], [0.022, 0.009], [0.0175, -0.007], [0.0185, -0.016], [0.012, -0.028], [-0.01, -0.0315]];
/** 保險桿從中線到右端 [x, 高度, z]，兩端往車身捲進去。 */
const BUMPERS: Readonly<Record<'front' | 'rear', readonly Point3[]>> = {
  front: [
    [0, 0.381, -1.4675], [0.15, 0.381, -1.464], [0.3, 0.38, -1.4505], [0.42, 0.379, -1.4275], [0.52, 0.377, -1.39], [0.59, 0.375, -1.346], [0.629, 0.373, -1.3], [0.638, 0.372, -1.262], [0.622, 0.371, -1.24],
  ],
  rear: [
    [0, 0.316, 1.4761], [0.15, 0.316, 1.4725], [0.3, 0.316, 1.4585], [0.41, 0.316, 1.4365], [0.505, 0.316, 1.401], [0.57, 0.316, 1.358], [0.61, 0.316, 1.31], [0.62, 0.316, 1.272], [0.604, 0.316, 1.25],
  ],
};

/** 一條彎彎的保險桿：right 是從中線到右端的點，section 是斷面 [往外, 往上]。兩端收圓。 */
export function createBumper(end: 'front' | 'rear', right: readonly Point3[], section: readonly Uv[]): BufferGeometry {
  const left = right.slice(1).map(([x, y, z]): Point3 => [-x, y, z]).reverse();
  // 車頭由左往右、車尾由右往左走，朝外的方向都是「上 × 前進方向」。
  const path = (end === 'front' ? [...left, ...right] : [...left, ...right].reverse()).map((point) => new Vector3(...point));
  const stations = path.map((at, index) => {
    const along = (path[index + 1] ?? at).clone().sub(path[index - 1] ?? at);
    // 最後一站縮成一小截，端面看起來是圓的。
    const fromEnd = Math.min(index, path.length - 1 - index);
    return { at, normal: new Vector3(0, 1, 0).cross(along).normalize(), scale: [0.35, 0.86][fromEnd] ?? 1 };
  });
  return swept(stations, section);
}

/** 葉子板上的圓後視鏡（右邊）：鏡殼是個淺碗，鏡面朝後；細桿從葉子板的肩上彎彎地繞到碗的正面。最外緣剛好是車寬的一半。 */
const MIRROR = { at: [0.6408, 0.892, -0.93], radiusM: 0.045 } as const;
const MIRROR_BOWL = { high: [[0.022, -0.026], [0.0385, -0.013], [0.045, 0.003], [0.0425, 0.008]], low: [[0.03, -0.02], [0.045, 0.003]] } as const satisfies Record<VehicleDetail, readonly Uv[]>;
/** 細桿的根在葉子板上哪裡（車頭那一片的座標），以及往上繞的彎。 */
const MIRROR_FOOT: Uv = [0.546, -0.034];
const MIRROR_BENDS: readonly Point3[] = [[0.55, 0.818, -0.997], [0.574, 0.846, -0.999], [0.608, 0.861, -0.987], [0.632, 0.877, -0.972], [0.6395, 0.891, -0.955]];

/** 一個圓後視鏡：at 是鏡面的中心；細桿依序通過 stalk 的點，接在碗的正面。 */
export function createRoundMirror([xM, yM, zM]: Point3, radiusM: number, stalk: readonly Point3[], detail: VehicleDetail): BufferGeometry {
  const bowl = MIRROR_BOWL[detail].map(([ownM, behindM]): Uv => [(ownM * radiusM) / MIRROR.radiusM, behindM]);
  const ring = ([ownM, behindM]: Uv): Point3[] =>
    steps(0, 2 * Math.PI, detail === 'high' ? 14 : 8).slice(1).map((angleRad) => [xM + ownM * Math.cos(angleRad), yM + ownM * Math.sin(angleRad), zM + behindM]);
  const [front, back] = [ring(bowl[0] ?? [0, 0]), ring(bowl.at(-1) ?? [0, 0])];
  const bends = new CatmullRomCurve3(stalk.map((point) => new Vector3(...point)));
  return merged([
    new FacetBuilder().loop(bowl.map(ring)).fan(front, [xM, yM, zM - 0.03], [0, 0, -1]).fan(back, [xM, yM, back[0]?.[2] ?? zM], [0, 0, 1]).build(),
    tube(bends.getPoints(detail === 'high' ? 7 : 3).map((point): Point3 => point.toArray()), 0.0052, detail === 'high' ? 5 : 3),
  ]);
}

function createMirror(detail: VehicleDetail): BufferGeometry {
  const place = onPanel('front');
  return merged([
    createRoundMirror(MIRROR.at, MIRROR.radiusM, [place(...MIRROR_FOOT, 0), ...MIRROR_BENDS], detail),
    ...(detail === 'high' ? [sheetGeometry(createPad(place, disc(...MIRROR_FOOT, 0.015, 0.012, 8), -0.002, 0.008, 0.006))] : []),
  ]);
}

/**
 * 雨刷（右駕車：停下來時兩支都倒向右邊）：[轉軸, 桿子的中段, 桿子抓住雨刷片的地方, 雨刷片的兩端]，車頭那一片的座標。
 */
const WIPERS: readonly (readonly [Uv, Uv, Uv, Uv, Uv])[] = [
  [[-0.229, 0.303], [-0.146, 0.349], [-0.025, 0.392], [-0.131, 0.369], [0.145, 0.417]],
  [[0.101, 0.307], [0.191, 0.355], [0.307, 0.409], [0.196, 0.392], [0.475, 0.452]],
];

function createWipers(detail: VehicleDetail): BufferGeometry {
  const front = onPanel('front');
  // low 的玻璃是折面、又描在鈑金外面：雨刷離遠一點。
  const place: Place = (u, v, proudM) => front(u, v, proudM + (detail === 'high' ? 0 : 0.014));
  return merged(
    WIPERS.flatMap(([pivot, elbow, clip, from, to]) => {
      const middle: Uv = [(from[0] + to[0]) / 2, Math.max((from[1] + to[1]) / 2, clip[1])];
      return [
        tube([place(...pivot, 0.016), place(...elbow, 0.026), place(...clip, 0.016)], 0.0042, detail === 'high' ? 4 : 3),
        tube([place(...from, 0.01), place(...middle, 0.012), place(...to, 0.01)], 0.0036, detail === 'high' ? 4 : 3),
        ...(detail === 'high' ? [sheetGeometry(createPad(place, disc(...pivot, 0.012, 0.012, 8), 0, 0.021, 0.003))] : []),
      ];
    }),
  );
}

/** 輪艙深到離中線多遠：再往裡是底盤。 */
const WELL_DEPTH_XM = 0.36;

/** 輪拱裡面的輪艙（右側）：從輪拱的邊 rim（由前往後）往車裡延伸到 innerXM，最裡面一道牆。 */
export function createWheelWell(rim: readonly Point3[], innerXM: number): BufferGeometry {
  const inner = rim.map(([, yM, zM]): Point3 => [innerXM, yM, zM]);
  const middleZM = ((rim[0]?.[2] ?? 0) + (rim.at(-1)?.[2] ?? 0)) / 2;
  return merged([
    sheet([rim, inner], ({ y, z }) => [0, 0.3 - y, middleZM - z]),
    new FacetBuilder().fan(inner, [innerXM, 0.3, middleZM], [1, 0, 0]).build(),
  ]);
}

export function createBubbleTrim(detail: VehicleDetail): Pieces {
  const side = onPanel('side');
  const section = detail === 'high' ? BUMPER_SECTION : BUMPER_SECTION.filter((_, index) => [0, 2, 3, 6].includes(index));
  return [
    ...(['front', 'rear'] as const).map((end): Pieces[number] => ['chrome', createBumper(end, sparse(BUMPERS[end], detail), section)]),
    ['chrome', bothSides(createMirror(detail))],
    ['chrome', createWipers(detail)],
    ['chrome', tube([[-0.33, 0.215, 1.2], [-0.33, 0.205, 1.43]], 0.014, detail === 'high' ? 8 : 4)],
    ['trim', bothSides(merged(ARCHES.map(({ path }) => createWheelWell(path.map(([zM, yM]) => side(zM, yM, -0.02)), WELL_DEPTH_XM))))],
    // 底盤：兩側輪艙之間的中段、前後輪之間的門檻，都比鈑金的下緣縮進去。
    ['trim', box([2 * WELL_DEPTH_XM, 0.11, 2.4], [0, 0.295, 0])],
    ['trim', box([1.02, 0.09, 1.22], [0, 0.305, -0.01])],
  ];
}
