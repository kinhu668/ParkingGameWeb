// 八種輪圈。做法照真的鋁圈：一整片有弧度的盤面，在上面「開窗」，窗與窗之間留下來的就是輪輻。
// 窗緣的倒角、輪輻的稜、輪轂的凹陷都由「離窗緣多遠」與「離軸心多遠」算出高度，所以輪輻接輪轂、接外圈的地方自然是圓角。
// 盤面以外的唇、桶身、中央蓋、螺帽是旋轉面。
// 尺寸以輪圈半徑為 1；x 是離輪圈外緣那個平面多遠（負的是凹進去），最後才乘上公尺。軸沿本地 X、外側朝 +X、角度從 +Y 往 +Z。
import { Matrix4 } from 'three';
import { degToRad } from '../../core/units';
import type { VehicleDetail } from '../../render/quality';
import { PartMesh, curve, look, turn, type Look, type Ring } from './partMesh';

export type RimStyleId =
  | 'eightSpoke'
  | 'tenSpoke'
  | 'sixSpoke'
  | 'sevenSpoke'
  | 'fiveTwin'
  | 'meshTen'
  | 'steelHoles'
  | 'fiveSpoke';

/** 盤面上的一點：[y, z]。 */
type Flat = readonly [y: number, z: number];

/** 兩根輪輻之間的窗：內緣、外緣的半徑，靠輪轂與靠外圈的圓角，外緣與內緣各分幾段。 */
interface Window {
  readonly inner: number;
  readonly outer: number;
  readonly corners: readonly [inner: number, outer: number];
  readonly steps: readonly [rim: number, hub: number];
  /** 左右兩側各取幾個點，近看與遠看；不給 = 7 與 4。 */
  readonly sides?: readonly [high: number, low: number];
}

interface RimDesign {
  /** 一圈重複幾組；一組裡每根輪輻的中線在哪個角度（弧度，隨半徑變）。 */
  readonly groups: number;
  readonly spokes: readonly ((r: number) => number)[];
  /** 輪輻的半寬（隨半徑）。 */
  readonly halfWidth: (r: number) => number;
  /** 第 i 個窗在第 i 根與下一根輪輻之間。 */
  readonly windows: readonly Window[];
  /** 盤面的高度：r 是離軸心多遠，edge 是離窗緣多遠。 */
  readonly height: (r: number, edge: number) => number;
  /** 從窗緣往輪輻中線的幾列（離窗緣多遠）；重複的是摺線。 */
  readonly rows: readonly number[];
  /** 輪輻多厚。 */
  readonly thickness: number;
  /** 輪轂的半徑（窗從這外面開始）、盤面的外緣。 */
  readonly hub: number;
  readonly face: number;
  /** 盤面外緣到唇之間的階梯：[x, 半徑, 多開闊]。 */
  readonly shoulder: readonly (readonly [x: number, r: number, open?: number])[];
  /** 輪轂比盤面再陷下去多深（圓筒形的井，螺帽鎖在井底）；0 = 平的。 */
  readonly well: number;
  /** 輪轂像碗一樣陷下去：由輪轂的外緣往中央蓋，[x, 半徑, 多開闊]。 */
  readonly bowl?: readonly (readonly [x: number, r: number, open?: number])[];
  /** 盤面後面墊一片黑的（鋼圈的孔看進去是黑的），桶身也從這裡才開始。 */
  readonly backing?: number;
  /** 桶身從哪裡開始；不給 = 後面那片黑的，或外緣往內一點點。 */
  readonly barrel?: number;
  /** 中央蓋的半徑與高度。 */
  readonly cap: readonly [radius: number, rise: number];
  /** 螺帽：幾顆、離軸心多遠、第一顆的角度（度）、陷在多大的圓孔裡（0 = 直接鎖在平面上）。 */
  readonly lugs: { readonly count: number; readonly at: number; readonly from: number; readonly pocket: number };
  /** 輪輻另外做成一根一根粗指頭，蓋在盤面上：圓頭的尖端在哪裡、半寬、鼓多高（隨半徑）。 */
  readonly fingers?: { readonly tip: number; readonly halfWidth: number; readonly rise: (r: number) => number };
  /** 輪輻的外半段另外蓋一片舌片，橢圓的尖端搭在外圈的臺階上：從哪裡長出來、哪裡開始變窄、尖端在哪裡、上面與底下的高度。 */
  readonly tongues?: {
    readonly from: number;
    readonly center: number;
    readonly tip: number;
    readonly top: (r: number) => number;
    readonly foot: number;
  };
  readonly paint: Look;
  readonly lip: Look;
  readonly nut: Look;
  readonly capLook: Look;
  /** 中央蓋裡面那一片另外的顏色。 */
  readonly capFace?: Look;
}

const polar = (r: number, angle: number): Flat => [r * Math.cos(angle), r * Math.sin(angle)];
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const blend = (a: Flat, b: Flat, t: number): Flat => [mix(a[0], b[0], t), mix(a[1], b[1], t)];

/** 半徑 e 的圓角：離邊緣 d 的地方還低多少。 */
const rounded = (e: number, d: number): number => (d >= e ? 0 : e - Math.sqrt(e * e - (e - Math.max(d, 0)) ** 2));

const straight = (degrees: number) => (): number => degToRad(degrees);
/** 平行的一對輪輻：離那一對的中線 offset。 */
const parallel = (offset: number) => (r: number): number => Math.asin(offset / r);
/** 兩根一組的金色輪輻：根部靠攏，到外緣剛好等距（度）。 */
const splay = curve([0.3, 8], [0.5, 14], [0.9, 18]);
/** 五根寬輪輻的正面：輪轂陷下去，越往外越高。 */
const star = curve([0, -0.17], [0.33, -0.16], [0.5, -0.1], [0.72, -0.05], [0.9, -0.045]);
const STAR_EDGE = 0.035;

const DARK_NUT = look(0x2b2c2e, 0.35, 0.9);
const SHADE = look(0x060607, 0.95);
const STEEL_NUT = look(0x9b9ea2, 0.3, 1);

const DESIGNS: Readonly<Record<RimStyleId, RimDesign>> = {
  // 八根粗指頭：半圓的斷面，內端是高高翹起的圓頭；深碟，外圈有三道階梯。
  eightSpoke: {
    groups: 8,
    spokes: [straight(0)],
    halfWidth: curve([0.3, 0.09], [0.8, 0.08]),
    windows: [{ inner: 0.42, outer: 0.81, corners: [0.05, 0.05], steps: [6, 4] }],
    height: curve([0, -0.34], [0.3, -0.34], [0.5, -0.38], [0.86, -0.42]),
    rows: [0],
    thickness: 0.12,
    hub: 0.34,
    face: 0.86,
    // 三道階梯：每一道的裡角暗、稜上亮，斜斜看進去才數得出一圈一圈。
    shoulder: [
      [-0.36, 0.826, 0.25],
      [-0.29, 0.842, 1],
      [-0.28, 0.862, 0.25],
      [-0.28, 0.862, 0.25],
      [-0.19, 0.874, 1],
      [-0.18, 0.893, 0.3],
      [-0.18, 0.893, 0.3],
      [-0.09, 0.904, 1],
      [-0.08, 0.922, 0.35],
      [-0.08, 0.922, 0.35],
      [-0.015, 0.93, 1],
      [0, 0.945],
    ],
    well: 0,
    cap: [0.13, 0.08],
    lugs: { count: 4, at: 0.29, from: 22.5, pocket: 0 },
    fingers: { tip: 0.31, halfWidth: 0.112, rise: curve([0.3, 0.21], [0.5, 0.185], [0.86, 0.14]) },
    paint: look(0x3c3c3d, 0.4, 0.4),
    lip: look(0x8d9094, 0.26, 0.9),
    nut: STEEL_NUT,
    capLook: look(0x707070, 0.3, 0.9),
  },
  // 十根細輪輻直通外緣：正面一條窄平面，兩側是俐落的斜面。
  tenSpoke: {
    groups: 5,
    spokes: [straight(0), straight(36)],
    halfWidth: curve([0.28, 0.078], [0.5, 0.058], [0.9, 0.05]),
    windows: [
      { inner: 0.375, outer: 0.905, corners: [0.05, 0.02], steps: [6, 4] },
      { inner: 0.345, outer: 0.905, corners: [0.05, 0.02], steps: [6, 4] },
    ],
    height: (() => {
      const face = curve([0, -0.085], [0.3, -0.075], [0.6, -0.03], [0.92, -0.006]);
      return (r: number, edge: number): number => face(r) - 0.045 * Math.max(1 - edge / 0.034, 0);
    })(),
    rows: [0, 0.034, 0.034],
    thickness: 0.12,
    hub: 0.325,
    face: 0.935,
    shoulder: [
      [-0.012, 0.95, 0.9],
      [0, 0.96],
    ],
    well: 0,
    cap: [0.16, 0.02],
    lugs: { count: 5, at: 0.248, from: 18, pocket: 0.056 },
    paint: look(0xdcdfe1, 0.18, 0.55),
    lip: look(0xe0e3e5, 0.16, 0.8),
    nut: STEEL_NUT,
    capLook: look(0xdcdfe1, 0.18, 0.55),
  },
  // 六根寬輪輻：根部張開像星形，中間一道圓潤的稜，直接搭到外緣；螺帽藏在中央蓋底下。
  sixSpoke: {
    groups: 6,
    spokes: [straight(0)],
    halfWidth: curve([0.25, 0.185], [0.38, 0.125], [0.6, 0.086], [0.92, 0.07]),
    windows: [{ inner: 0.33, outer: 0.925, corners: [0.1, 0.025], steps: [9, 5] }],
    height: (() => {
      const face = curve([0, -0.07], [0.24, -0.06], [0.5, -0.022], [0.93, 0]);
      return (r: number, edge: number): number =>
        face(r) - 0.5 * Math.max(0.078 - edge, 0) - rounded(0.018, edge);
    })(),
    rows: [0, 0.008, 0.055],
    thickness: 0.14,
    hub: 0.275,
    face: 0.95,
    shoulder: [
      [0, 0.962],
    ],
    well: 0,
    cap: [0.2, 0.03],
    lugs: { count: 0, at: 0, from: 0, pocket: 0 },
    paint: look(0x6a6a69, 0.3, 0.65),
    lip: look(0x8b8f94, 0.25, 0.9),
    nut: DARK_NUT,
    capLook: look(0x3f3f40, 0.32, 0.85),
  },
  // 七根白輪輻：窗是圓角的水滴形，外圈一圈平的；螺帽陷在圓孔裡。
  sevenSpoke: {
    groups: 7,
    spokes: [straight(0)],
    halfWidth: curve([0.3, 0.15], [0.46, 0.112], [0.6, 0.088], [0.75, 0.08], [0.86, 0.09]),
    windows: [{ inner: 0.42, outer: 0.82, corners: [0.075, 0.085], steps: [8, 5] }],
    height: (() => {
      const face = curve([0, -0.035], [0.36, -0.04], [0.6, -0.056], [0.84, -0.03], [0.93, -0.024]);
      return (r: number, edge: number): number => face(r) - rounded(0.045, edge);
    })(),
    rows: [0, 0.013, 0.045],
    thickness: 0.17,
    hub: 0.36,
    face: 0.91,
    shoulder: [
      [-0.028, 0.94, 0.9],
      [-0.002, 0.956],
    ],
    well: 0,
    cap: [0.165, 0.012],
    lugs: { count: 5, at: 0.27, from: 180 / 35, pocket: 0.068 },
    paint: look(0xd9d5c8, 0.34),
    lip: look(0xdcd8cb, 0.32),
    nut: DARK_NUT,
    capLook: look(0xd9d5c8, 0.32),
  },
  // 五對平行的細輪輻：刀切的邊，中央是一口圓筒形的深井，螺帽鎖在井底。
  fiveTwin: {
    groups: 5,
    spokes: [parallel(-0.125), parallel(0.125)],
    halfWidth: curve([0.33, 0.05], [0.5, 0.042], [0.92, 0.04]),
    windows: [
      { inner: 0.42, outer: 0.92, corners: [0.08, 0.03], steps: [3, 4] },
      { inner: 0.4, outer: 0.92, corners: [0.045, 0.025], steps: [9, 4] },
    ],
    height: (() => {
      const face = curve([0, -0.08], [0.33, -0.08], [0.7, -0.028], [0.93, -0.008]);
      return (r: number, edge: number): number => face(r) - 0.016 * Math.max(1 - edge / 0.013, 0);
    })(),
    rows: [0, 0.013, 0.013],
    thickness: 0.14,
    hub: 0.335,
    face: 0.94,
    shoulder: [
      [-0.02, 0.948, 0.85],
      [-0.02, 0.958, 0.85],
      [0, 0.966],
    ],
    well: 0.17,
    cap: [0.15, 0.05],
    lugs: { count: 5, at: 0.245, from: 36, pocket: 0 },
    paint: look(0x8a847b, 0.33, 0.75),
    lip: look(0xa8a298, 0.25, 0.9),
    nut: STEEL_NUT,
    capLook: look(0x4b4843, 0.4, 0.8),
  },
  // 十根很細的金色輪輻：兩根一組從輪轂長出來，到外緣是等距的，搭在唇上。
  meshTen: {
    groups: 5,
    spokes: [(r) => -degToRad(splay(r)), (r) => degToRad(splay(r))],
    halfWidth: curve([0.3, 0.055], [0.45, 0.043], [0.9, 0.036]),
    windows: [
      { inner: 0.46, outer: 0.91, corners: [0.035, 0.025], steps: [6, 4] },
      { inner: 0.385, outer: 0.91, corners: [0.06, 0.025], steps: [6, 4] },
    ],
    height: (() => {
      const face = curve([0, -0.12], [0.3, -0.115], [0.45, -0.07], [0.7, -0.03], [0.92, -0.016]);
      return (r: number, edge: number): number => face(r) - 0.04 * Math.max(1 - edge / 0.026, 0);
    })(),
    rows: [0, 0.026, 0.026],
    thickness: 0.15,
    hub: 0.34,
    face: 0.925,
    shoulder: [
      [-0.03, 0.934, 0.8],
      [-0.03, 0.95, 0.8],
      [0, 0.96],
    ],
    well: 0,
    cap: [0.165, 0.016],
    lugs: { count: 5, at: 0.254, from: 36, pocket: 0.06 },
    paint: look(0x937747, 0.37, 0.6),
    lip: look(0xa88c57, 0.3, 0.75),
    nut: DARK_NUT,
    capLook: look(0x937747, 0.34, 0.6),
  },
  // 沖壓的鋼圈：一圈十五個圓孔，各坐在一個淺窪裡；盤面往中間隆起一圈，再像碗一樣陷到鎖螺帽的座，軸套從中間凸出來。
  steelHoles: {
    groups: 15,
    spokes: [straight(0)],
    halfWidth: (r) => r * Math.sin(Math.PI / 15) - 0.068,
    windows: [{ inner: 0.604, outer: 0.74, corners: [0.068, 0.068], steps: [3, 2], sides: [5, 3] }],
    height: (() => {
      const face = curve([0.36, -0.12], [0.5, -0.012], [0.55, -0.024], [0.672, -0.078], [0.805, -0.145]);
      return (r: number, edge: number): number => {
        const rise = Math.min(Math.max((edge - 0.008) / 0.036, 0), 1);
        return face(r) - 0.024 * (1 - rise * rise * (3 - 2 * rise));
      };
    })(),
    rows: [0, 0.012, 0.036],
    thickness: 0.02,
    hub: 0.5,
    face: 0.805,
    // 盤面和桶身之間一道暗縫，往外是兩道階梯，裡角暗、稜上亮。
    shoulder: [
      [-0.19, 0.812, 0.1],
      [-0.13, 0.821, 0.9],
      [-0.116, 0.85, 0.45],
      [-0.116, 0.85, 0.45],
      [-0.082, 0.877, 0.9],
      [-0.07, 0.93, 0.5],
      [-0.07, 0.93, 0.5],
      [-0.02, 0.948, 0.9],
      [0, 0.965],
    ],
    well: 0,
    bowl: [
      [-0.007, 0.482],
      [-0.016, 0.46, 0.95],
      [-0.048, 0.429, 0.8],
      [-0.1, 0.39, 0.6],
      [-0.12, 0.366, 0.55],
      [-0.12, 0.366, 0.55],
      [-0.113, 0.348, 0.9],
      [-0.12, 0.33, 0.7],
      [-0.12, 0.215, 0.7],
      [-0.108, 0.205, 0.8],
      [-0.108, 0.16, 0.6],
    ],
    backing: -0.21,
    cap: [0.136, 0.15],
    lugs: { count: 4, at: 0.263, from: 45, pocket: 0 },
    paint: look(0xb0aeaa, 0.34, 0.68),
    lip: look(0xbab8b4, 0.3, 0.72),
    nut: STEEL_NUT,
    capLook: look(0x85868a, 0.3, 0.9),
    capFace: look(0x121315, 0.25, 0.2),
  },
  // 五根寬輪輻：根部連成一顆星，外端是圓頭的舌片，搭在外圈低一階的臺階上；螺帽陷在輪輻根部的圓孔裡。
  fiveSpoke: {
    groups: 5,
    spokes: [straight(0)],
    halfWidth: curve([0.3, 0.215], [0.42, 0.178], [0.6, 0.155], [0.85, 0.15]),
    windows: [{ inner: 0.35, outer: 0.84, corners: [0.05, 0.03], steps: [8, 4] }],
    height: (() => {
      // 舌片一長出來，盤面就沉到它底下去。
      const fall = curve([0.56, 0], [0.64, 0.25], [0.8, 1]);
      return (r: number, edge: number): number => mix(star(r) - rounded(STAR_EDGE, edge), -0.14, fall(r));
    })(),
    rows: [0, 0.01, STAR_EDGE],
    thickness: 0.13,
    hub: 0.34,
    face: 0.9,
    shoulder: [
      [-0.13, 0.906, 0.4],
      [-0.04, 0.93, 0.85],
      [-0.03, 0.95, 0.8],
      [0, 0.962],
    ],
    well: 0,
    barrel: -0.14,
    cap: [0.155, 0.014],
    lugs: { count: 5, at: 0.25, from: 0, pocket: 0.068 },
    tongues: {
      from: 0.44,
      center: 0.62,
      tip: 0.9,
      top: (() => {
        const rise = curve([0.44, -0.004], [0.49, 0.003]);
        return (r: number): number => star(r) + rise(r);
      })(),
      foot: -0.16,
    },
    paint: look(0xb9bbbd, 0.34, 0.65),
    lip: look(0xd0d2d4, 0.22, 0.85),
    nut: STEEL_NUT,
    capLook: look(0xb4b6b8, 0.34, 0.65),
  },
};

/** 盤面上的一個洞與它的外框：從洞緣往外框一列一列鋪滿。 */
interface Hole {
  /** 離洞緣多遠（洞裡是負的）。 */
  readonly depth: (at: Flat) => number;
  /** 洞的中心、朝外的方向（角度）、往外與往旁邊大約多大。 */
  readonly center: Flat;
  readonly angle: number;
  readonly reach: readonly [number, number];
  /** 外框的四段：左邊（由內往外）、外緣、右邊（由外往內）、內緣；頭尾相接。相鄰的格子共用同樣的點，不會有縫。 */
  readonly frame: readonly (readonly Flat[])[];
}

/** 追洞緣時一圈看幾個方向。 */
const TRACE_RAYS = 96;
/** 轉彎的地方點要密一點：轉 1 弧度抵得上這麼長的直線。 */
const TURN_WEIGHT = 0.1;

/** 沿折線取 count 個點（含起點、不含終點）：直的地方疏、彎的地方密。 */
function resample(path: readonly Flat[], count: number): Flat[] {
  const travelled = [0];
  let heading: number | undefined;
  for (let index = 1; index < path.length; index += 1) {
    const [a, b] = [path[index - 1] ?? [0, 0], path[index] ?? [0, 0]];
    const next = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const bend = heading === undefined ? 0 : Math.abs(Math.atan2(Math.sin(next - heading), Math.cos(next - heading)));
    heading = next;
    travelled.push((travelled[index - 1] ?? 0) + Math.hypot(b[0] - a[0], b[1] - a[1]) + TURN_WEIGHT * bend);
  }
  const total = travelled[travelled.length - 1] ?? 0;
  return Array.from({ length: count }, (_, index) => {
    const want = (total * index) / count;
    const next = Math.max(travelled.findIndex((length) => length > want), 1);
    const [before, after] = [travelled[next - 1] ?? 0, travelled[next] ?? 1];
    return blend(path[next - 1] ?? [0, 0], path[next] ?? [0, 0], (want - before) / (after - before));
  });
}

/** 洞緣：分成和外框一樣的四段，每段的點數也一樣。 */
function traceHole({ depth, center, angle, reach, frame }: Hole): Flat[] {
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const edge = turn(TRACE_RAYS).map((ray) => {
    const [u, v] = [Math.cos(ray) * reach[0], Math.sin(ray) * reach[1]];
    const at = (t: number): Flat => [center[0] + t * (u * cos - v * sin), center[1] + t * (u * sin + v * cos)];
    let [inside, outside] = [0, 2];
    for (let step = 0; step < 16; step += 1) {
      const middle = (inside + outside) / 2;
      if (depth(at(middle)) < 0) {
        inside = middle;
      } else {
        outside = middle;
      }
    }
    return { at: at(inside), u: Math.cos(ray) * inside, v: Math.sin(ray) * inside };
  });
  /** 最靠近外框某一角的那一點。 */
  const corner = (alongSign: number, acrossSign: number): number => {
    const scores = edge.map(({ u, v }) => alongSign * u + acrossSign * v);
    return scores.indexOf(Math.max(...scores));
  };
  const corners = [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)];
  return frame.flatMap((section, index) => {
    const from = corners[index] ?? 0;
    const steps = ((corners[(index + 1) % 4] ?? 0) - from + TRACE_RAYS) % TRACE_RAYS;
    const path = Array.from({ length: steps + 1 }, (_, step) => edge[(from + step) % TRACE_RAYS]?.at ?? center);
    return resample(path, section.length - 1);
  });
}

/** 高度與法線差分用的步長；摺線兩側各往自己那邊挪一點再量。 */
const PROBE = 0.004;
const CREASE_SHIFT = 0.006;

/** 洞的四周怎麼鋪。 */
interface Plate {
  readonly heightAt: (at: Flat) => number;
  readonly rows: readonly number[];
  /** 洞壁多深、往裡面收多少（每深 1 收多少），前緣與底部多開闊。 */
  readonly wall: { readonly depth: number; readonly draft: number; readonly open: readonly [number, number] };
  readonly paint: Look;
  /** 每一格轉到哪些角度。 */
  readonly turns: readonly number[];
}

/** 把洞的四周鋪滿、洞壁往裡面長，照 turns 複製。place 把盤面座標換成公尺。 */
function punch(
  mesh: PartMesh,
  hole: Hole,
  { heightAt, rows, wall, paint, turns }: Plate,
  place: (x: number, y: number, z: number) => readonly [number, number, number],
): void {
  const { depth } = hole;
  const edge = traceHole(hole);
  const frame = hole.frame.flatMap((section) => section.slice(0, -1));
  const slope = (of: (at: Flat) => number, [y, z]: Flat): Flat => [
    (of([y + PROBE, z]) - of([y - PROBE, z])) / (2 * PROBE),
    (of([y, z + PROBE]) - of([y, z - PROBE])) / (2 * PROBE),
  ];
  interface Spot {
    readonly x: number;
    readonly at: Flat;
    readonly normal: readonly [number, number, number];
    readonly open: number;
  }
  const faceSpot = (at: Flat, feel: Flat): Spot => {
    const [dy, dz] = slope(heightAt, feel);
    const length = Math.hypot(1, dy, dz);
    return { x: heightAt(at), at, normal: [1 / length, -dy / length, -dz / length], open: 1 };
  };
  const wallLine = (deep: 0 | 1): Spot[] =>
    edge.map((at) => {
      const [dy, dz] = slope(depth, at);
      const length = Math.max(Math.hypot(dy, dz), 1e-9);
      const shift = deep * wall.draft * wall.depth;
      const tilt = Math.hypot(1, wall.draft);
      return {
        x: heightAt(at) - deep * wall.depth,
        at: [at[0] - (dy / length) * shift, at[1] - (dz / length) * shift],
        normal: [wall.draft / tilt, -dy / length / tilt, -dz / length / tilt],
        open: wall.open[deep],
      };
    });
  /** 從洞緣走向外框，走到離洞緣 want 的地方（走幾分之幾）。 */
  const walk = (from: Flat, to: Flat, want: number): number => {
    const far = depth(to);
    let t = far <= want ? 1 : want / far;
    for (let step = 0; step < 4 && t < 1; step += 1) {
      t = Math.min(Math.max(t + (want - depth(blend(from, to, t))) / far, 0), 1);
    }
    return t;
  };
  const lines: Spot[][] = [wallLine(1), wallLine(0)];
  rows.forEach((want, index) => {
    const side = rows[index + 1] === want ? -1 : 1;
    lines.push(
      edge.map((from, column) => {
        const to = frame[column] ?? from;
        const t = walk(from, to, want);
        const nudge = (side * CREASE_SHIFT) / Math.max(Math.hypot(to[0] - from[0], to[1] - from[1]), CREASE_SHIFT);
        return faceSpot(blend(from, to, t), blend(from, to, Math.min(Math.max(t + nudge, 0), 1)));
      }),
    );
  });
  lines.push(frame.map((at) => faceSpot(at, at)));

  for (const angle of turns) {
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const ids = lines.map((line) =>
      line.map(({ x, at: [y, z], normal: [nx, ny, nz], open }) =>
        mesh.vertex(
          place(x, y * cos - z * sin, y * sin + z * cos),
          [nx, ny * cos - nz * sin, ny * sin + nz * cos],
          paint,
          open,
        ),
      ),
    );
    ids.forEach((line, row) => {
      const next = ids[row + 1];
      // 洞壁的前緣與盤面的第一列是同一圈點，摺線的兩列也是：中間不必接。
      if (next === undefined || row === 1 || (row > 1 && rows[row - 2] === rows[row - 1])) {
        return;
      }
      line.forEach((id, column) => {
        const after = (column + 1) % line.length;
        mesh.quad(next[column] ?? 0, next[after] ?? 0, id, line[after] ?? 0);
      });
    });
  }
}

/** 六角螺帽，軸沿 +X、底在原點（公尺）。 */
function createNut(surface: Look): PartMesh {
  const nut = new PartMesh();
  const [radius, height] = [0.0118, 0.015];
  const corners = turn(7).map((_, index) => polar(radius, (Math.PI / 3) * index));
  corners.slice(1).forEach(([y, z], index) => {
    const [y0, z0] = corners[index] ?? [0, 0];
    nut.grid(
      [
        [[0, y0, z0], [0, y, z]],
        [[height, y0, z0], [height, y, z]],
      ],
      surface,
      { outward: [0, y + y0, z + z0], open: (row) => (row === 0 ? 0.5 : 1) },
    );
  });
  // 頂面：倒角之後是平的，中央露出螺栓的端面。
  return nut.revolve(
    [
      [height, radius, surface],
      [height + 0.003, 0.8 * radius, surface],
      [height + 0.003, 0.8 * radius, surface],
      [height + 0.003, 0.5 * radius, surface],
      [height + 0.001, 0, surface, 0.4],
    ],
    turn(6),
  );
}

/** 一段圓弧上的點（含兩端）。 */
const arc = (r: number, from: number, to: number, count: number): Flat[] =>
  Array.from({ length: count + 1 }, (_, index) => polar(r, mix(from, to, index / count)));

/** 輪圈：盤面、唇、桶身、中央蓋、螺帽、氣嘴。faceX 是輪圈外緣那個平面的位置，depthM 是桶身往內多深。 */
export function addRim(
  mesh: PartMesh,
  style: RimStyleId,
  radiusM: number,
  faceX: number,
  depthM: number,
  detail: VehicleDetail,
): void {
  const design = DESIGNS[style];
  const high = detail === 'high';
  const { groups, spokes, windows, halfWidth, paint, hub, face, cap, lugs, tongues } = design;
  // 遠看不做舌片，輪輻的外半段直接做到舌片的高度。
  const height: RimDesign['height'] =
    high || tongues === undefined ? design.height : (r, edge) => (r > tongues.from ? tongues.top(r) : design.height(r, edge));
  const period = (2 * Math.PI) / groups;
  /** 第 index 根輪輻的中線（可以數到隔壁組）。 */
  const spokeAt = (index: number) => (r: number): number => {
    const group = Math.floor(index / spokes.length);
    return (spokes[index - group * spokes.length]?.(r) ?? 0) + group * period;
  };
  /** 離第 index 根輪輻的中線多遠（往角度大的那一側為正）。 */
  const offLine = (index: number, r: number, angle: number): number => {
    const line = spokeAt(index);
    const skew = (r * (line(r + PROBE) - line(r - PROBE))) / (2 * PROBE);
    return (r * Math.sin(angle - line(r))) / Math.hypot(1, skew);
  };
  /** 離第 index 個窗的窗緣多遠：四邊距離的圓角聯集。 */
  const windowDepth = ({ inner, outer, corners }: Window, index: number) => (at: Flat): number => {
    const r = Math.hypot(...at);
    const angle = Math.atan2(at[1], at[0]);
    const s = Math.min(Math.max((r - inner) / (outer - inner), 0), 1);
    const corner = mix(corners[0], corners[1], s * s * (3 - 2 * s));
    const half = halfWidth(r);
    const short = (distance: number): number => Math.max(corner - distance, 0);
    return (
      Math.hypot(
        short(offLine(index, r, angle) - half),
        short(-offLine(index + 1, r, angle) - half),
        short(r - inner),
        short(outer - r),
      ) - corner
    );
  };
  const depths = windows.map(windowDepth);
  // 隔壁組的窗也算：輪輻中線兩側算出來的高度才會一樣。
  const [first, last] = [windows[0], windows[windows.length - 1]];
  const around = [...depths, ...(first && last ? [windowDepth(last, -1), windowDepth(first, windows.length)] : [])];
  const heightAt = (at: Flat): number => {
    const r = Math.hypot(...at);
    return height(r, Math.min(...around.map((depth) => depth(at))));
  };
  /** 沒有窗的地方盤面多高。 */
  const plain = (r: number): number => height(r, 1);
  const place = (x: number, y: number, z: number) => [faceX + x * radiusM, y * radiusM, z * radiusM] as const;

  const rimAngles: number[] = [];
  const hubAngles: number[] = [];
  const turns = turn(groups);
  windows.forEach(({ inner, outer, steps, sides: [near, far] = [7, 4] }, index) => {
    const [left, right] = [spokeAt(index), spokeAt(index + 1)];
    const [rimSteps, hubSteps] = high ? steps : [Math.ceil(steps[0] / 3), Math.ceil(steps[1] / 4)];
    const radii = turn(high ? near : far).map((_, step, all) => mix(hub, face, step / (all.length - 1)));
    const middle = (inner + outer) / 2;
    const angle = (left(middle) + right(middle)) / 2;
    punch(
      mesh,
      {
        depth: depths[index] ?? (() => 1),
        center: polar(middle, angle),
        angle,
        reach: [(outer - inner) / 2, (middle * (right(middle) - left(middle))) / 2 - halfWidth(middle)],
        frame: [
          radii.map((r) => polar(r, left(r))),
          arc(face, left(face), right(face), rimSteps),
          [...radii].reverse().map((r) => polar(r, right(r))),
          arc(hub, right(hub), left(hub), hubSteps),
        ],
      },
      {
        heightAt,
        rows: high ? design.rows : [0],
        wall: { depth: design.thickness, draft: 0.08, open: [0.8, 0.25] },
        paint,
        turns,
      },
      place,
    );
    for (const from of turns) {
      for (let step = 0; step < rimSteps; step += 1) {
        rimAngles.push(from + mix(left(face), right(face), step / rimSteps));
      }
      for (let step = 0; step < hubSteps; step += 1) {
        hubAngles.push(from + mix(left(hub), right(hub), step / hubSteps));
      }
    }
  });
  rimAngles.sort((a, b) => a - b);
  hubAngles.sort((a, b) => a - b);

  const revolve = (rings: readonly Ring[], angles: readonly number[]): void => {
    mesh.revolve(rings.map(([x, r, surface, open]) => [faceX + x * radiusM, r * radiusM, surface, open ?? 1] as const), angles);
  };
  // 唇：盤面外緣的階梯，最外面一圈車過的亮邊，捲進輪胎裡。遠看的車只留亮邊與一片斜面。
  revolve(
    high
      ? [
          [-0.06, 1.003, design.lip],
          [-0.014, 1, design.lip],
          [-0.002, 0.99, design.lip],
          [0, 0.977, design.lip],
          [0, 0.977, paint],
          ...[...design.shoulder].reverse().map(([x, r, open]): Ring => [x, r, paint, open ?? 1]),
          // 盤面靠外緣的地方高低不平（窗緣的倒角）：唇的內側往裡面折一段，兩片之間才沒有縫。
          [plain(face), face, paint],
          [plain(face), face, paint],
          [plain(face) - 0.08, face, paint, 0.6],
        ]
      : [
          [-0.03, 1.003, design.lip],
          [0, 0.977, design.lip],
          [0, 0.977, paint],
          [plain(face), face, paint],
        ],
    rimAngles,
  );
  // 桶身：從窗外緣後面往內，落到最窄的那一段，再張開到內側的胎唇。
  const back = -depthM / radiusM;
  const throat = Math.max(...windows.map(({ outer }) => outer)) + 0.012;
  const mouth = design.barrel ?? design.backing ?? -0.05;
  revolve(
    high
      ? [
          [mouth, throat, paint, 0.75],
          [-0.36, throat - 0.01, paint, 0.5],
          [-0.36, throat - 0.01, paint, 0.5],
          [-0.4, 0.84, paint, 0.45],
          [back + 0.12, 0.85, paint, 0.25],
          [back, 0.985, paint, 0.15],
        ]
      : [
          [mouth, throat, paint, 0.75],
          [back, 0.985, paint, 0.2],
        ],
    turn(high ? 32 : 14),
  );
  if (design.backing !== undefined) {
    revolve([[mouth, throat, SHADE, 0.3], [mouth, hub, SHADE, 0.3]], turn(14));
  }

  if (design.fingers !== undefined) {
    // 一根指頭：斷面是半個橢圓加兩側往下的邊，內端照圓頭收攏，外端埋進桶身的牆裡。
    const { tip, halfWidth: half, rise } = design.fingers;
    const stations = (high ? [0, 25, 50, 90] : [0, 90]).map((degrees) => {
      const bend = degToRad(degrees);
      return [tip + half * (1 - Math.cos(bend)), Math.sin(bend)] as const;
    });
    const rows = [...stations, [0.6, 1] as const, [face, 1] as const].map(([r, swell]) => {
      const bump = (across: number, up: number): readonly [number, number, number] =>
        place(plain(r) + up * swell, r, across * half * swell);
      const arch = (high ? [-90, -60, -30, 0, 30, 60, 90] : [0]).map(degToRad);
      return [
        bump(-1, -0.12),
        ...arch.map((a) => bump(Math.sin(a), rise(r) * Math.cos(a))),
        bump(1, -0.12),
      ];
    });
    const finger = new PartMesh().grid(rows, paint, { outward: [1, 0, 0] });
    for (const angle of turns) {
      mesh.append(finger, new Matrix4().makeRotationX(angle));
    }
  }

  if (high && tongues !== undefined) {
    // 一片舌片：沿著一側往外、繞過尖端、從另一側回來；每一站由底下爬上來，翻過圓角走到中線。
    const { from, center, tip, top, foot } = tongues;
    const wider = (r: number): number => halfWidth(r) + 0.003;
    const side = [0, 0.35, 0.7].map((share) => {
      const r = mix(from, center, share);
      return { r, across: wider(r), middle: r };
    });
    const round = [0, 22.5, 45, 67.5, 90].map((degrees) => ({
      r: center + (tip - center) * Math.sin(degToRad(degrees)),
      across: wider(center) * Math.cos(degToRad(degrees)),
      middle: center,
    }));
    const half = [...side, ...round];
    const path = [...half, ...half.slice(0, -1).reverse().map((spot) => ({ ...spot, across: -spot.across }))];
    const rows = path.map(({ r, across, middle }) => {
      const reach = Math.hypot(r - middle, across);
      const at = (inset: number, sink: number): readonly [number, number, number] => {
        const keep = 1 - Math.min(inset / reach, 1);
        const along = middle + (r - middle) * keep;
        return place(Math.max(top(along) - sink, foot), along, across * keep);
      };
      const bend = STAR_EDGE * (1 - Math.SQRT1_2);
      return [at(0, 1), at(0, STAR_EDGE), at(bend, bend), at(STAR_EDGE, 0), at(1, 0)];
    });
    const tongue = new PartMesh().grid(rows, paint, { outward: [1, 0, 0], open: (_, column) => (column === 0 ? 0.4 : 1) });
    for (const angle of turns) {
      mesh.append(tongue, new Matrix4().makeRotationX(angle));
    }
  }

  const [capRadius, capRise] = cap;
  const lugTurns = turn(lugs.count, degToRad(lugs.from));
  if (high && lugs.pocket > 0) {
    // 輪轂分成幾格，每格一個螺帽孔；外框就是輪輻那一圈的點。
    const half = Math.PI / lugs.count;
    const middle = lugTurns[0] ?? 0;
    const rimPoints = hubAngles
      .map((angle) => Math.atan2(Math.sin(angle - middle), Math.cos(angle - middle)))
      .filter((angle) => Math.abs(angle) < half + 1e-6)
      .sort((a, b) => a - b);
    const side = [capRadius - 0.012, (capRadius + hub) / 2, hub];
    const center = polar(lugs.at, 0);
    punch(
      mesh,
      {
        depth: (at) => Math.hypot(at[0] - center[0], at[1] - center[1]) - lugs.pocket,
        center,
        angle: 0,
        reach: [lugs.pocket, lugs.pocket],
        frame: [
          side.map((r) => polar(r, -half)),
          rimPoints.map((angle) => polar(hub, angle)),
          [...side].reverse().map((r) => polar(r, half)),
          arc(side[0] ?? 0, half, -half, 4),
        ],
      },
      {
        heightAt: (at) => {
          const edge = Math.hypot(at[0] - center[0], at[1] - center[1]) - lugs.pocket;
          return plain(Math.hypot(...at)) - 0.012 * Math.max(1 - edge / 0.012, 0);
        },
        rows: [0, 0.012, 0.012],
        wall: { depth: 0.08, draft: 0.05, open: [0.7, 0.3] },
        paint,
        turns: lugTurns,
      },
      place,
    );
  } else {
    const { well } = design;
    revolve(
      [
        [plain(hub), hub, paint],
        ...(well > 0
          ? ([
              [plain(hub), hub - 0.012, paint],
              [plain(hub), hub - 0.012, paint, 0.8],
              [plain(hub) - well, hub - 0.022, paint, 0.45],
              [plain(hub) - well, hub - 0.022, paint, 0.45],
            ] satisfies Ring[])
          : []),
        ...(high ? (design.bowl ?? []).map(([x, r, open]): Ring => [x, r, paint, open ?? 1]) : []),
        [plain(capRadius) - well, capRadius - 0.012, paint, well > 0 ? 0.55 : 0.7],
      ],
      hubAngles,
    );
  }
  // 中央蓋：外面一圈邊、裡面略低的一片微鼓的蓋子，沒有徽飾。
  const capX = plain(capRadius) - design.well;
  const { capFace = design.capLook } = design;
  revolve(
    [
      [capX - 0.02, capRadius, design.capLook, 0.6],
      [capX + capRise - 0.01, capRadius, design.capLook],
      [capX + capRise, capRadius - 0.01, design.capLook],
      [capX + capRise, 0.86 * capRadius, design.capLook],
      ...(high
        ? ([
            [capX + capRise, 0.86 * capRadius, design.capLook],
            [capX + capRise - 0.01, 0.8 * capRadius, design.capLook, 0.7],
            [capX + capRise - 0.01, 0.8 * capRadius, capFace],
            [capX + capRise, 0.4 * capRadius, capFace],
          ] satisfies Ring[])
        : []),
      [capX + capRise + 0.003, 0, capFace],
    ],
    turn(high ? 24 : 8),
  );
  if (!high) {
    return;
  }
  // 螺帽；陷在孔裡的下面墊一片孔底。
  const seatX = faceX + (plain(lugs.at) - design.well - (lugs.pocket > 0 ? 0.075 : 0)) * radiusM;
  const nut = createNut(design.nut);
  if (lugs.pocket > 0) {
    nut.revolve(
      [
        [0.001, 1.05 * lugs.pocket * radiusM, paint, 0.3],
        [0.001, 0, paint, 0.3],
      ],
      turn(10),
    );
  }
  for (const angle of lugTurns) {
    const [y, z] = polar(lugs.at * radiusM, angle);
    mesh.append(nut, new Matrix4().makeTranslation(seatX, y, z));
  }
  // 氣嘴：從桶身斜斜伸出來的一小根黑膠。
  const rubber = look(0x101011, 0.6);
  const valve = new PartMesh().revolve(
    [
      [0, 0.005, rubber, 0.6],
      [0.022, 0.0038, rubber],
      [0.022, 0.0038, rubber],
      [0.024, 0, rubber],
    ],
    turn(8),
  );
  const middle = ((spokeAt(0)(0.8) + spokeAt(1)(0.8)) / 2) + period * 2;
  const [y, z] = polar((throat - 0.03) * radiusM, middle);
  mesh.append(valve, new Matrix4().makeTranslation(faceX + (design.shoulder[0]?.[0] ?? 0) * radiusM - 0.03, y, z));
}
