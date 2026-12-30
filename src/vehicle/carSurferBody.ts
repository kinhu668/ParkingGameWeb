// 衝浪客老休旅車的車身：1980 年前後的全尺寸四輪傳動旅行車。鈑金又平又直、角落磨圓，玻璃一扇一扇嵌在鈑金裡，
// 車頂是曬到粉化的白漆，車側與尾門貼木紋板。車體只佔碰撞盒的前面 16 ft，後面是伸出去的長板（carSurferBoards.ts）。
import { BufferAttribute, Color, Vector3, type BufferGeometry } from 'three';
import { createRng } from '../core/rng';
import type { VehicleDetail } from '../render/quality';
import { bothSides, type Place } from './carModelKit';
import { carModelDimsM } from './carModels';
import type { CarModelPart } from './carModelParts';
import { merged, steps } from './carFittings';
import { smoothstep, spline, type Knots } from './carShell';
import type { Point3 } from './facetBuilder';
import { bothHalves, createWindow, dyed, mix, moulding, seam, sheet, softened, type Quad, type Uv } from './carSurferKit';

export type Piece = readonly [CarModelPart, BufferGeometry];

const DIMS = carModelDimsM('surfer');
export const WHEEL = { radiusM: 0.37, widthM: 0.245, rimRadiusM: 0.205 };
/** 車頭鈑金與尾門的 z：前保險桿補滿到碰撞盒的車頭，後保險桿在尾門後面 10 cm。 */
export const NOSE_Z = -DIMS.lengthM / 2 + 0.135;
export const TAIL_Z = 1.935;
/** 門檻下緣、窗台、雨溝、車頂的高度。 */
const SILL_Y = 0.42;
export const BELT_Y = 1.1;
const GUTTER_Y = 1.6;
export const ROOF_Y = 1.71;
/** 這個高度以下的鈑金跟著輪拱往上讓。 */
const FOLD_Y = 1.035;
const ARCH_RADIUS_M = 0.45;
/** 車頭車尾在俯視圖上的圓角。 */
const CORNER_M = 0.09;
/** 車側與尾門的木紋板：上下緣（木框的中線）、木框的半寬，木紋與木框各凸出鈑金多少。 */
export const WOOD = { bottomYM: 0.56, topYM: 0.955, frameM: 0.013, proudM: 0.004, frameProudM: 0.011 };
/** 水箱罩與頭燈嵌在車頭的這個開口裡。 */
export const GRILLE = { halfWidthM: 0.795, bottomYM: 0.655, topYM: FOLD_Y, depthM: 0.05 };

const halfWidthAt = spline([[NOSE_Z, 0.885], [-2.2, 0.905], [-1.2, 0.914], [1.2, 0.914], [TAIL_Z, 0.9]]);
/** 車身側面在各個高度比最寬的地方往內收多少：門檻往內收，肩部圓圓地收到窗台。 */
const insetAt = spline([
  [SILL_Y, 0.05], [0.47, 0.021], [0.53, 0.006], [GRILLE.bottomYM, 0.002],
  [FOLD_Y, 0.011], [1.07, 0.026], [1.09, 0.05], [BELT_Y, 0.078],
]);

/** 車側（右）：u = z、v = 高度。尾門下半部：u = x、v = 高度。 */
export const onSide: Place = (zM, yM, proudM) => [halfWidthAt(zM) - insetAt(yM) + proudM, yM, zM];
export const onTail: Place = (xM, yM, proudM) => [xM, yM, TAIL_Z - insetAt(yM) + proudM];

/** 車艙在窗台（0）到雨溝（1）之間的哪裡：側窗往內傾、尾窗往前傾。 */
const riseOf = (yM: number): number => (yM - BELT_Y) / (GUTTER_Y - BELT_Y);
const cabinHalfWidthM = (zM: number, yM: number): number => mix(0.838, 0.776, riseOf(yM)) - 0.008 * ((zM - 0.35) / 1.4) ** 2;
const tailScreenZM = (yM: number): number => mix(1.86, 1.75, riseOf(yM));
/** 車艙右側：u = z、v = 高度。尾門的窗：u = x、v = 高度。 */
export const onCabin: Place = (zM, yM, proudM) => [cabinHalfWidthM(zM, yM) + 0.992 * proudM, yM + 0.123 * proudM, zM];
export const onTailScreen: Place = (xM, yM, proudM) => [xM, yM + 0.215 * proudM, tailScreenZM(yM) + 0.977 * proudM];
/** 前擋：u = x、v = 從窗台沿著玻璃往上走多遠；俯視是一道淺弧。 */
const SCREEN = { baseZM: -1.215, riseM: GUTTER_Y - BELT_Y, runM: 0.44, bowM: 0.075 };
const SCREEN_M = Math.hypot(SCREEN.riseM, SCREEN.runM);
const onScreen: Place = (xM, alongM, proudM) => [
  xM,
  BELT_Y + (SCREEN.riseM * alongM + SCREEN.runM * proudM) / SCREEN_M,
  SCREEN.baseZM + SCREEN.bowM * (xM / 0.8) ** 2 + (SCREEN.runM * alongM - SCREEN.riseM * proudM) / SCREEN_M,
];
/** 尾門的開口（尾窗降下去了）。 */
const TAIL_OPENING = { halfWidthM: 0.66, bottomYM: 1.135, topYM: 1.545 };

/** 輪拱的弧比正圓方一點：正弦、餘弦各開這個次方。 */
const ARCH_SQUARENESS = 0.8;

/** 輪拱的邊緣（往外再放 gapM），從前往後 [z, y]。 */
export function archPath(axleZM: number, segments: number, gapM = 0): Uv[] {
  const squared = (value: number): number => Math.sign(value) * Math.abs(value) ** ARCH_SQUARENESS;
  const radiusM = ARCH_RADIUS_M + gapM;
  return steps(0, Math.PI, segments).map((angleRad): Uv => [
    axleZM - radiusM * squared(Math.cos(angleRad)),
    Math.max(WHEEL.radiusM + radiusM * squared(Math.sin(angleRad)), SILL_Y),
  ]);
}

/** 輪拱的邊緣（往外再放 gapM）在高度 yM 離輪心前後各多遠；比輪拱還高的地方是 0。 */
export function archHalfM(yM: number, gapM: number): number {
  const radiusM = ARCH_RADIUS_M + gapM;
  const sine = Math.min(Math.max((yM - WHEEL.radiusM) / radiusM, 0), 1) ** (1 / ARCH_SQUARENESS);
  return radiusM * Math.sqrt(1 - sine ** 2) ** ARCH_SQUARENESS;
}

/** 引擎蓋的外緣（俯視）；葉子板頂上往車裡折的那一段收到離它一條縫的地方。 */
const HOOD = { halfWidthM: 0.735, frontZM: NOSE_Z + 0.106, rearZM: -1.262 };
const HOOD_GAP_M = 0.006;

/** 車身一圈（右半邊，從車頭中線到車尾中線）的一站：俯視的位置與朝向、鈑金的下緣、肩部往車裡折到哪裡 [x, z]。 */
interface Station {
  readonly x: number;
  readonly z: number;
  readonly facing: Uv;
  readonly floorYM: number;
  readonly ledge: Uv;
}

const SKIN = {
  high: { rows: [SILL_Y, 0.53, GRILLE.bottomYM, FOLD_Y, 1.07, 1.09, BELT_Y], corner: 4, arch: 14 },
  low: { rows: [SILL_Y, GRILLE.bottomYM, FOLD_Y, 1.085, BELT_Y], corner: 2, arch: 6 },
} as const;

/** 鈑金在高度 yM 的法線往上仰多少（往外 1）：由側面的輪廓算出來，不看網格怎麼切，亮線才會筆直地沿著肩部走。 */
function tiltAt(yM: number): number {
  const [lowYM, highYM] = [Math.max(yM - 0.004, SILL_Y), Math.min(yM + 0.004, BELT_Y)];
  return (insetAt(highYM) - insetAt(lowYM)) / (highYM - lowYM);
}

/** 一站由下往上的點；最後一點是肩部往車裡折的那一段（引擎蓋旁邊的葉子板頂、窗台）。 */
function skinRow({ x, z, facing: [outX, outZ], floorYM, ledge }: Station, rows: readonly number[]): Point3[] {
  const at = (insetM: number, yM: number): Point3 => [x - outX * insetM, yM, z - outZ * insetM];
  return [
    ...rows.map((rowYM) => {
      const yM = rowYM < FOLD_Y ? mix(floorYM, FOLD_Y, (rowYM - SILL_Y) / (FOLD_Y - SILL_Y)) : rowYM;
      return at(insetAt(yM), yM);
    }),
    [ledge[0], BELT_Y + 0.003, ledge[1]],
  ];
}

/** 一排站別拉出來的鈑金（左右各一片），只取第 from 到第 to 個高度。 */
function skinSheet(stations: readonly Station[], rows: readonly number[], from: number, to: number): BufferGeometry {
  const lines = stations.map((station) => skinRow(station, rows).slice(from, to));
  const geometry = bothHalves(lines, [0, 0, -1]);
  const normal = new Vector3();
  const normals = [1, -1].flatMap((side) =>
    stations.flatMap(({ facing }, index) =>
      (lines[index] ?? []).flatMap(([, yM], row) => {
        const onLedge = from + row === rows.length;
        const out = onLedge ? 0 : 1;
        return normal.set(side * facing[0] * out, onLedge ? 1 : tiltAt(yM), facing[1] * out).normalize().toArray();
      }),
    ),
  );
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(normals), 3));
  return geometry;
}

/** 窗台以下的鈑金：車頭（留水箱罩的開口）、車側（留輪拱）、尾門。 */
function createSkin(detail: VehicleDetail): BufferGeometry {
  const { rows, corner, arch } = SKIN[detail];
  const front = { x: halfWidthAt(NOSE_Z + CORNER_M) - CORNER_M, z: NOSE_Z + CORNER_M };
  const rear = { x: halfWidthAt(TAIL_Z - CORNER_M) - CORNER_M, z: TAIL_Z - CORNER_M };
  const [ledgeXM, ledgeFrontZM] = [HOOD.halfWidthM + HOOD_GAP_M, HOOD.frontZM - HOOD_GAP_M];
  const turn = (center: { x: number; z: number }, fromRad: number, ledge: Uv): Station[] =>
    steps(fromRad, fromRad + Math.PI / 2, corner).map((angleRad): Station => {
      const facing: Uv = [Math.cos(angleRad), Math.sin(angleRad)];
      return { x: center.x + CORNER_M * facing[0], z: center.z + CORNER_M * facing[1], facing, floorYM: SILL_Y, ledge };
    });
  const flank = [
    ...archPath(DIMS.axlesZM[0], arch),
    ...[-1.1, -0.3].map((zM): Uv => [zM, SILL_Y]),
    ...archPath(DIMS.axlesZM[1], arch),
    [1.6, SILL_Y] as const,
  ].map(([zM, floorYM]): Station => ({ x: halfWidthAt(zM), z: zM, facing: [1, 0], floorYM, ledge: [ledgeXM, zM] }));
  const across = (xM: number, zM: number, ledgeZM: number): Station => ({
    x: xM,
    z: zM,
    facing: [0, Math.sign(zM)],
    floorYM: SILL_Y,
    ledge: [Math.min(xM, ledgeXM), ledgeZM],
  });

  const nose = [0, 0.4, front.x].map((xM) => across(xM, NOSE_Z, ledgeFrontZM));
  const openFrom = rows.findIndex((yM) => yM === GRILLE.bottomYM);
  const openTo = rows.findIndex((yM) => yM === GRILLE.topYM);
  const around = [
    ...turn(front, -Math.PI / 2, [ledgeXM, ledgeFrontZM]),
    ...flank,
    ...turn(rear, 0, [rear.x, rear.z]),
    across(0.4, TAIL_Z, TAIL_Z - 0.1),
    across(0, TAIL_Z, TAIL_Z - 0.1),
  ];
  const all = rows.length + 1;
  return merged([skinSheet(around, rows, 0, all), skinSheet(nose, rows, 0, openFrom + 1), skinSheet(nose, rows, openTo, all)]);
}

/** 引擎蓋的高度：中間一塊鼓起來，四周留一道縫；前緣往下彎。 */
function hoodYM(xM: number, zM: number): number {
  const raised = 1 - smoothstep((Math.abs(xM) - 0.5) / 0.05);
  const edge = Math.min((HOOD.halfWidthM - Math.abs(xM)) / 0.02, 1);
  const curl = Math.max(1 - (zM - HOOD.frontZM) / 0.07, 0) ** 2;
  const crown = 1 - (xM / HOOD.halfWidthM) ** 2;
  const climb = smoothstep((zM + 2) / 0.7);
  return BELT_Y + 0.004 * edge + 0.022 * raised + 0.012 * crown - 0.02 * curl + 0.008 * climb;
}

function createHood(detail: VehicleDetail): BufferGeometry {
  const xs = detail === 'high' ? [0, 0.25, 0.47, 0.5, 0.525, 0.55, 0.6, 0.715, HOOD.halfWidthM] : [0, 0.5, 0.55, HOOD.halfWidthM];
  const zs = [0, 0.02, 0.07, 0.6, 1.1].map((at) => HOOD.frontZM + at).concat(HOOD.rearZM);
  const row = (zM: number): Point3[] => {
    const top = xs.map((xM): Point3 => [xM, hoodYM(xM, zM), zM]);
    return [...top, [HOOD.halfWidthM, BELT_Y - 0.03, zM]];
  };
  const drop = xs.map((xM): Point3 => [xM, BELT_Y - 0.03, HOOD.frontZM]);
  const lip = xs.map((xM): Point3 => [xM, hoodYM(xM, HOOD.frontZM), HOOD.frontZM]);
  return merged([bothHalves(zs.map(row), [0, 1, 0]), bothHalves([drop, lip], [0, 0, -1])]);
}

/** 車頂的一格格：離邊緣多遠、升到最高的幾成。雨溝以上全是曬到粉化的白漆，邊緣與行李架的腳邊積灰、有鏽水。 */
const ROOF_EDGE: Knots = [[0, 0], [0.008, 0.24], [0.03, 0.5], [0.08, 0.68], [0.2, 0.82], [0.45, 0.94], [0.79, 1]];
function createRoof(detail: VehicleDetail): BufferGeometry {
  const halfM = 0.79;
  const [frontZM, rearZM] = [-0.79, 1.79];
  const riseAt = spline(ROOF_EDGE);
  const edge = ROOF_EDGE.map(([at]) => at).filter((_, index) => detail === 'high' || index % 2 === 0);
  const ends = edge.filter((at) => at < 0.4);
  const alongM = [...ends, 0.8, 1.3, 1.8, ...ends.map((at) => rearZM - frontZM - at).reverse()];
  const rows = alongM.map((fromFrontM) => {
    const endM = Math.min(fromFrontM, rearZM - frontZM - fromFrontM);
    // 四個角在俯視圖上是圓的（半徑 radiusM）。
    const radiusM = 0.08;
    const cornerM = radiusM - Math.sqrt(radiusM ** 2 - Math.max(radiusM - endM, 0) ** 2);
    return [...edge].reverse().map((fromSideM): Point3 => {
      const xM = (halfM - fromSideM) * (1 - cornerM / halfM);
      const bowM = SCREEN.bowM * (xM / 0.8) ** 2 * (1 - smoothstep(fromFrontM / 0.6));
      const rise = riseAt(fromSideM) * riseAt(Math.min(endM * 2, halfM));
      return [xM, GUTTER_Y + 0.004 + (ROOF_Y - GUTTER_Y - 0.004) * rise, frontZM + fromFrontM + bowM];
    });
  });
  // 車頂的下緣往車裡收一圈：從低處往上看，車頂與窗框之間才沒有縫。
  const side = (row: readonly Point3[] | undefined): Point3 => row?.at(-1) ?? [0, 0, 0];
  const outline = [...(rows[0] ?? []), ...rows.slice(1, -1).map(side), ...[...(rows.at(-1) ?? [])].reverse()];
  const tucked = outline.map(([x, y, z]): Point3 => [
    Math.min(x, halfM - 0.045),
    y - 0.008,
    Math.min(Math.max(z, frontZM + 0.045), rearZM - 0.07),
  ]);
  const rng = createRng(4303);
  const chalk = new Color(0xd6cfbd);
  const worn = new Color(0xa79c86);
  return dyed(softened(merged([bothHalves(rows, [0, 1, 0]), bothHalves([outline, tucked], [0, -1, 0])]), 50), ({ x, y }) =>
    chalk.clone().lerp(worn, 0.55 * (1 - smoothstep((y - GUTTER_Y) / 0.09)) + 0.3 * rng() * smoothstep(Math.abs(x) / 0.5)),
  );
}

/** A 柱的前緣（窗台與雨溝處的 z），以及尾門那一側車艙圓角的起點。 */
const pillarAZM = (yM: number): number => mix(-1.1, -0.68, riseOf(yM));
const TAIL_CORNER_M = 0.05;
const pillarDZM = (yM: number): number => tailScreenZM(yM) - TAIL_CORNER_M;
/** 前門的前緣，以及前後門之間、後門與後車廂之間的柱子（中線）的 z。 */
export const FRONT_DOOR_Z = -1.13;
export const B_PILLAR_Z = -0.02;
export const C_PILLAR_Z = 0.9;
/** 側窗開口與車艙鈑金的上下緣。 */
const WINDOW_Y = [1.135, 1.552] as const;
const CABIN_Y = [BELT_Y - 0.008, GUTTER_Y] as const;

/** 車艙：側窗、前擋、尾門的窗框，A 柱與 D 柱。車頂另外做。 */
function createCabin(detail: VehicleDetail): Piece[] {
  const arc = detail === 'high' ? 2 : 1;
  /** 玻璃凹進去多深；low 沒有膠條，玻璃幾乎與鈑金齊平才不會看到縫。 */
  const depth = (highM: number): number => (detail === 'high' ? highM : 0.002);
  const [bottomYM, topYM] = CABIN_Y;
  const [holeBottomYM, holeTopYM] = WINDOW_Y;
  const upright = (fromZM: (yM: number) => number, toZM: (yM: number) => number, low: number, high: number): Quad => [
    [fromZM(low), low], [toZM(low), low], [toZM(high), high], [fromZM(high), high],
  ];
  const sides = (
    [
      [pillarAZM, () => B_PILLAR_Z, (yM: number) => pillarAZM(yM) + 0.075, () => B_PILLAR_Z - 0.042],
      [() => B_PILLAR_Z, () => C_PILLAR_Z, () => B_PILLAR_Z + 0.042, () => C_PILLAR_Z - 0.042],
      [() => C_PILLAR_Z, pillarDZM, () => C_PILLAR_Z + 0.042, (yM: number) => pillarDZM(yM) - 0.055],
    ] as const
  ).map(([cellFrom, cellTo, holeFrom, holeTo]) =>
    createWindow(
      onCabin,
      upright(cellFrom, cellTo, bottomYM, topYM),
      upright(holeFrom, holeTo, holeBottomYM, holeTopYM),
      { radiusM: 0.035, depthM: depth(0.012), arc, columns: 1 },
    ),
  );
  const screenEdge = (alongM: number): number => mix(0.79, 0.715, alongM / SCREEN_M);
  const trapezoid = (insetM: number, low: number, high: number): Quad => [
    [-screenEdge(low) + insetM, low],
    [screenEdge(low) - insetM, low],
    [screenEdge(high) - insetM, high],
    [-screenEdge(high) + insetM, high],
  ];
  const windshield = createWindow(onScreen, trapezoid(0, 0, SCREEN_M), trapezoid(0.035, 0.03, SCREEN_M - 0.045), {
    radiusM: 0.05, depthM: depth(0.008), arc, columns: detail === 'high' ? 6 : 4,
  });
  const tailHalfM = (yM: number): number => cabinHalfWidthM(pillarDZM(yM), yM) - TAIL_CORNER_M;
  const { halfWidthM, bottomYM: openBottomYM, topYM: openTopYM } = TAIL_OPENING;
  const tail = createWindow(
    onTailScreen,
    [[-tailHalfM(bottomYM), bottomYM], [tailHalfM(bottomYM), bottomYM], [tailHalfM(topYM), topYM], [-tailHalfM(topYM), topYM]],
    [[-halfWidthM, openBottomYM], [halfWidthM, openBottomYM], [halfWidthM - 0.03, openTopYM], [-halfWidthM + 0.03, openTopYM]],
    { radiusM: 0.05, depthM: 0.035, arc, columns: 1 },
  );

  // A 柱：前擋的邊到側窗的鈑金，中間鼓出來一點；D 柱：車尾的圓角。
  const pillarA = steps(0, 1, 2).map((t): Point3[] =>
    CABIN_Y.map((yM) => {
      const [fromX, , fromZ] = onScreen(screenEdge(riseOf(yM) * SCREEN_M), riseOf(yM) * SCREEN_M, 0);
      const [toX, , toZ] = onCabin(pillarAZM(yM), yM, 0);
      const bulgeM = 0.012 * (1 - (2 * t - 1) ** 2);
      return [mix(fromX, toX, t) + bulgeM, yM, mix(fromZ, toZ, t) - bulgeM];
    }),
  );
  const pillarD = steps(0, Math.PI / 2, arc + 1).map((angleRad): Point3[] =>
    CABIN_Y.map((yM) => [tailHalfM(yM) + TAIL_CORNER_M * Math.cos(angleRad), yM, pillarDZM(yM) + TAIL_CORNER_M * Math.sin(angleRad)]),
  );
  // 雨溝：從 A 柱底沿著車頂的邊走到車尾的一道亮條。
  const gutter: Uv[] = [
    ...[BELT_Y + 0.02, GUTTER_Y - 0.03].map((yM): Uv => [pillarAZM(yM) + 0.012, yM]),
    [-0.6, GUTTER_Y],
    [0.4, GUTTER_Y],
    [pillarDZM(GUTTER_Y) + 0.02, GUTTER_Y],
  ];
  const side = (part: 'panel' | 'bright' | 'rubber' | 'glass'): BufferGeometry => bothSides(merged(sides.map((window) => window[part])));
  return [
    ['paint', merged([side('panel'), windshield.panel, tail.panel, bothHalves(pillarA, [1, 0, -0.4]), bothHalves(pillarD, [1, 0, 0])])],
    ['glass', merged([side('glass'), windshield.glass])],
    ['chrome', bothSides(moulding(detail, onCabin, gutter, 0.022, 0.014))],
    ...(detail === 'high'
      ? ([
          ['trim', merged([side('rubber'), windshield.rubber, tail.rubber])],
          ['chrome', merged([side('bright'), windshield.bright, tail.bright])],
        ] as const)
      : []),
  ];
}

/** 輪拱：往裡折的邊、黑色的內襯（擋住車底）、一圈亮條。 */
function createArches(detail: VehicleDetail): Piece[] {
  const { arch } = SKIN[detail];
  const pieces = DIMS.axlesZM.map((axleZM) => {
    const path = archPath(axleZM, arch);
    const toward = ({ y, z }: Vector3): Point3 => [0, WHEEL.radiusM - y, axleZM - z];
    const at = (xOf: (z: number, y: number) => number): Point3[] => path.map(([z, y]) => [xOf(z, y), y, z]);
    const edge = at((z, y) => onSide(z, y, 0)[0]);
    const lip = at((z, y) => onSide(z, y, 0)[0] - 0.045);
    const back = at(() => 0.5);
    const wall = [0.36, 0.86].map((yM) => [-0.5, 0.5].map((offZM): Point3 => [0.5, yM, axleZM + offZM]));
    return {
      lip: bothSides(sheet([edge, lip], toward)),
      liner: bothSides(merged([sheet([lip, back], toward), sheet(wall, [1, 0, 0])])),
      bright: bothSides(moulding(detail, onSide, path.map(([z, y]): Uv => {
        const awayM = Math.hypot(z - axleZM, y - WHEEL.radiusM);
        return [z + (0.014 * (z - axleZM)) / awayM, y + (0.014 * (y - WHEEL.radiusM)) / awayM];
      }), 0.028, 0.007)),
    };
  });
  return [
    ['paint', merged(pieces.map(({ lip }) => lip))],
    ['trim', merged(pieces.map(({ liner }) => liner))],
    ...(detail === 'high' ? [['chrome', merged(pieces.map(({ bright }) => bright))] as const] : []),
  ];
}

/** 門縫從窗台往下走，切過木紋板與它的上下兩條木框（凸出來的地方，縫也跟著凸）。 */
const DOOR_BOTTOM_Y = 0.475;
const onDoor: Place = (zM, yM, proudM) => {
  const inWood = yM > WOOD.bottomYM - WOOD.frameM && yM < WOOD.topYM + WOOD.frameM;
  const inFrame = inWood && Math.min(Math.abs(yM - WOOD.bottomYM), Math.abs(yM - WOOD.topYM)) < WOOD.frameM;
  return onSide(zM, yM, proudM + (inFrame ? WOOD.frameProudM : inWood ? WOOD.proudM : 0));
};
const doorEdge = (zM: number, detail: VehicleDetail): Uv[] => {
  const overFrame = detail === 'high' ? [1.08, 0.92, -0.92, -1.08] : [1.08, -1.08];
  const frames = [WOOD.topYM, WOOD.bottomYM].flatMap((yM) => overFrame.map((share) => yM + share * WOOD.frameM));
  return [BELT_Y - 0.006, FOLD_Y, ...frames, DOOR_BOTTOM_Y].map((yM): Uv => [zM, yM]);
};

/** 前門的前緣、前後門之間、後門的後緣（碰到輪拱就沿著弧形往前收下去），以及門的下緣。 */
function createSeams(detail: VehicleDetail): BufferGeometry {
  const rearAxle = DIMS.axlesZM[1];
  const aroundWheel = archPath(rearAxle, detail === 'high' ? 16 : 8, 0.085)
    .filter(([zM, yM]) => zM < rearAxle - 0.05 && yM > DOOR_BOTTOM_Y)
    .reverse();
  const bottom: Uv[] = [[B_PILLAR_Z, DOOR_BOTTOM_Y], [rearAxle - archHalfM(DOOR_BOTTOM_Y, 0.085), DOOR_BOTTOM_Y]];
  return bothSides(
    merged([
      seam(onDoor, [...doorEdge(FRONT_DOOR_Z, detail), ...bottom]),
      seam(onDoor, doorEdge(B_PILLAR_Z, detail)),
      seam(onDoor, [...doorEdge(C_PILLAR_Z, detail).filter(([, yM]) => yM > WOOD.topYM - 0.03), ...aroundWheel]),
    ]),
  );
}

/** 窗台以下、車頂、車艙：這台車的鈑金與玻璃。 */
export function createSurferBody(detail: VehicleDetail): Piece[] {
  const cabin = createCabin(detail);
  const arches = createArches(detail);
  const isPaint = ([part]: Piece): boolean => part === 'paint';
  const panels = [createHood(detail), ...[...cabin, ...arches].filter(isPaint).map(([, geometry]) => geometry)];
  return [
    ['paint', createSkin(detail)],
    ['paint', softened(merged(panels), 35)],
    ...[...cabin, ...arches].filter((piece) => !isPaint(piece)),
    ['trim', createSeams(detail)],
    ['cargo', createRoof(detail)],
    // 引擎蓋與葉子板之間的縫底下、前擋前面的導風板。
    ['trim', sheet([-0.81, 0.81].map((xM): Point3[] => [NOSE_Z + 0.08, -1.12].map((zM) => [xM, BELT_Y - 0.025, zM])), [0, 1, 0])],
  ];
}
