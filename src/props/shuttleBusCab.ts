// 接駁車的駕駛座：廂型車的車頭（虛構的廠牌，不做標誌）——引擎蓋、水箱罩、燈組、鍍鉻保險桿、前擋與車門、長臂的後視鏡。
// 單位與座標見 shuttleBusKit.ts。燈的亮度在 shuttleBusLamps.ts。
import type { BufferGeometry } from 'three';
import { merged, steps } from '../vehicle/carFittings';
import { bothSides, mirrored, type Place } from '../vehicle/carModelKit';
import { blockOf, dyed, mix, moulding, sheet, tube, type Quad, type Uv } from '../vehicle/carSurferKit';
import type { Point3 } from '../vehicle/facetBuilder';
import { BELT, dusty } from './shuttleBusBody';
import { BODY, FRONT_AXLE, PAINT, WHEEL_RADIUS, groove, layers, opening, patch, put, rect, welded, type Dye } from './shuttleBusKit';
import type { BuildingOptions, Parts } from './storefrontKit';

type Curve = (u: number) => number;
const clamp01 = (value: number): number => Math.max(0, Math.min(1, value));

// ── 下半身的曲面 ─────────────────────────────────────────────

const NOSE_Z = -12.06;
const CORNER = 0.8;
const FLAT = 2.5;
/** 沿著外框走到這裡，車角轉完了；再過去就是側面。 */
const SIDE_S = FLAT + (CORNER * Math.PI) / 2;
const SIDE_Z = NOSE_Z + CORNER;
/** 側面上某個 z 是外框上的哪裡。 */
const at = (z: number): number => SIDE_S + z - SIDE_Z;

/** 車頭與側面一整圈：u 是沿著外框走的距離（0 = 車頭正中央，右邊是正的），v 是高度。車頭往上微微後倒，側面上下收進去。 */
export const nosePlace: Place = (u, v, out) => {
  const along = Math.abs(u);
  const angle = Math.max(0, Math.min(Math.PI / 2, (along - FLAT) / CORNER));
  const turn = Math.sin(angle) ** 2;
  const lean = mix(-0.11 * Math.max(0, v - 2.3), -0.045 * (v - 2.9) ** 2, turn) + out;
  const side = Math.sign(u) || 1;
  return [
    side * (Math.min(along, FLAT) + (CORNER + lean) * Math.sin(angle)),
    v,
    NOSE_Z + CORNER - (CORNER + lean) * Math.cos(angle) + Math.max(0, along - SIDE_S),
  ];
};

/** 鈑金的上緣：車頭那一段是平的，沿著引擎蓋往上爬到前擋的腳，再過去是車門的窗台。 */
const NOSE_TOP = 3.66;
const COWL = { z: -9.1, y: 4.42 } as const;
const SILL = 4.55;
/** 前擋的腳到窗台，往後這麼長爬上去。 */
const SILL_RISE = 0.25;
function shoulder(u: number): number {
  const z = Math.abs(u) - SIDE_S + SIDE_Z;
  return z < COWL.z ? mix(NOSE_TOP, COWL.y, clamp01((z - SIDE_Z) / (COWL.z - SIDE_Z))) : mix(COWL.y, SILL, clamp01((z - COWL.z) / SILL_RISE));
}

/** 腰帶往前收成一個尖角。 */
const taper = (base: number) => (u: number): number => mix(base, 3.5, clamp01((-7.6 - (u - SIDE_S + SIDE_Z)) / 3.3) ** 1.6);

const archBottom = (u: number): number => {
  const across = Math.abs(u - at(FRONT_AXLE.z));
  return across < FRONT_AXLE.arch ? Math.max(1.4, WHEEL_RADIUS + Math.sqrt(FRONT_AXLE.arch ** 2 - across ** 2)) : 1.4;
};

// ── 引擎蓋 ───────────────────────────────────────────────

/** 燈組那一片鈑金從哪裡到哪裡。 */
const PANEL = { from: 1.83, to: 3.62, low: 2.2 } as const;
const panelColumns = (low: boolean): number => (low ? 3 : 6);
/** 繞過車角的切點：引擎蓋的前緣、燈組的上緣、保險桿用同一排點，接起來才沒有縫。 */
const cornerUs = (low: boolean): number[] => [...steps(PANEL.from, PANEL.to, panelColumns(low)), SIDE_S];
/** 引擎蓋兩側的縫走在其中一點上；前擋腳下的黑色飾板也到這裡為止，再外面是葉子板。 */
const SEAM = mix(PANEL.from, PANEL.to, 2 / 3);

/** 引擎蓋：u 沿著車頭的外框，t 由前到後（0–1）。兩側的邊剛好是葉子板的上緣。 */
function hoodAt(u: number, t: number, out = 0): Point3 {
  const [edgeX, edgeY, edgeZ] = nosePlace(mix(SIDE_S, at(COWL.z), t), shoulder(mix(SIDE_S, at(COWL.z), t)), 0);
  const [frontX, , frontZ] = nosePlace(Math.abs(u), NOSE_TOP, 0);
  const [cornerX, , cornerZ] = nosePlace(SIDE_S, NOSE_TOP, 0);
  const across = frontX / cornerX;
  const inside = clamp01((1 - across) / 0.035);
  // 中間鼓起來，正中間再高一階；離邊緣 0.1 ft 以內磨成圓角。
  const dome = 0.07 * clamp01((0.56 - across) / 0.08) * clamp01(t / 0.2);
  const rise = 0.1 * inside + 0.3 * t ** 0.65 * (1 - across ** 3.5) + dome;
  return [Math.sign(u) * across * edgeX, edgeY + rise + out, edgeZ + mix(frontZ - cornerZ, -0.55 * (1 - across ** 2), t)];
}

function hood(parts: Parts, skin: BufferGeometry[], low: boolean): void {
  const half = [0, ...(low ? [1.25] : [0.8, 1.53]), ...cornerUs(low)];
  const us = [...half.slice(1).map((u) => -u).reverse(), ...half];
  const front = us.map((u) => nosePlace(u, NOSE_TOP, 0));
  const lip = us.map((u): Point3 => {
    const [x, y, z] = hoodAt(u, 0);
    return Math.abs(u) === SIDE_S ? [x, y, z] : [x, y, z + 0.1];
  });
  const rows = (low ? [0.12, 0.5, 1] : [0.09, 0.25, 0.5, 0.75, 1]).map((t) => us.map((u) => hoodAt(u, t)));
  skin.push(dyed(sheet([front, lip, ...rows], [0, 0.5, -1]), PAINT.white));
  // 引擎蓋的縫。
  const seamAt = low ? [] : [-1, 1].map((sign) => groove(hoodAt, steps(0.06, 1, 6).map((t): Uv => [sign * SEAM, t]), 0.04));
  put(parts.matte, 0x3a3935, ...seamAt);
}

// ── 前擋與車門 ────────────────────────────────────────────

/** 前擋：u 是 −1…1，v 由下到上 0–1；往後倒，俯視是一道弧。 */
export const screen: Place = (u, v, out) => [
  u * mix(2.88, 2.52, v) + 0.3 * u * out,
  mix(4.6, 7.2, v) + 0.12 * (1 - u ** 2) + 0.55 * out,
  mix(-8.95, -7.3, v) - mix(0.52, 0.3, v) * (1 - u ** 2) - 0.8 * out,
];

/** 車門窗台以上（右側）：u = z、v = 高度；往上往內收。 */
const upper: Place = (z, y, out) => [mix(3.177, 2.77, (y - SILL) / 2.65) + out, y, z];
const pillarZ = (y: number): number => mix(-8.92, -7.12, (y - SILL) / 2.65);
/** 車門以上到頭罩底下。 */
const HEAD = 7.34;

function greenhouse(parts: Parts, skin: BufferGeometry[], { detail }: BuildingOptions): void {
  const low = detail === 'low';
  // 前擋：玻璃四周印黑邊。
  const glass = opening(detail, screen, rect(-1, 1, 0, 1), rect(-0.95, 0.95, 0.05, 0.94), {
    radius: 0.05,
    frame: [0.012, 0.012],
    depth: 0.01,
    columns: low ? 4 : 8,
  });
  put(parts.enamel, PAINT.black, glass.skin);
  put(parts.glass, 0xffffff, glass.pane);

  // 車門的窗。
  const cell: Quad = [[pillarZ(SILL), SILL], [BODY.front, SILL], [BODY.front, HEAD], [pillarZ(HEAD), HEAD]];
  const hole: Quad = [[-8.5, 4.72], [-5.75, 4.72], [-5.75, 6.95], [-7, 6.95]];
  const window = opening(detail, upper, cell, hole, { radius: 0.16, frame: [0.07, 0.03], depth: 0.05 });
  skin.push(bothSides(dyed(window.skin, PAINT.white)));
  put(parts.enamel, PAINT.black, bothSides(window.frame));
  put(parts.glass, 0xffffff, bothSides(window.pane));

  // 前擋與車門之間的柱子。
  const heights = low ? [0, 1] : [0, 0.33, 0.67, 1];
  const pillar = sheet(
    [
      heights.map((v) => screen(1, v, 0)),
      heights.map((v) => upper(pillarZ(mix(SILL, HEAD, v)), mix(SILL, HEAD, v), 0)),
    ],
    [0.6, 0.3, -1],
  );
  // 前擋上緣到頭罩底下的一條，兩端剛好接到柱子的頂。
  const over = steps(-1, 1, low ? 4 : 8).map((u) => screen(u, 1, 0));
  const [cornerX, , cornerZ] = screen(1, 1, 0);
  const [topX, , topZ] = upper(pillarZ(HEAD), HEAD, 0);
  const header = sheet([over, over.map(([x, , z]): Point3 => [(x * topX) / cornerX, HEAD, z + topZ - cornerZ])], [0, 0.5, -1]);
  skin.push(bothSides(dyed(pillar, PAINT.white)), dyed(header, PAINT.white));

  // 引擎蓋與前擋之間：中間是黑色的飾板；兩端的鈑金把柱子的腳、葉子板與窗台接起來。
  const us = steps(-SEAM, SEAM, low ? 4 : 8);
  const cowl = sheet([us.map((u) => hoodAt(u, 1, -0.05)), us.map((u) => screen(u / SIDE_S, 0.01, 0))], [0, 1, -0.3]);
  put(parts.matte, PAINT.rubber, cowl);
  const ends = cornerUs(low).filter((u) => u > SEAM - 0.01);
  const fender = hoodAt(SIDE_S, 1);
  const foot = sheet(
    [
      [...ends.map((u) => hoodAt(u, 1)), fender, fender],
      [...ends.map((u) => screen(u / SIDE_S, 0, 0)), upper(pillarZ(SILL), SILL, 0), upper(COWL.z + SILL_RISE, SILL, 0)],
    ],
    [0.4, 1, -0.5],
  );
  skin.push(bothSides(dyed(foot, PAINT.white)));
  // 兩支雨刷。
  const wipers = ([[-0.72, 0.04], [0.02, 0.76]] as const).flatMap(([from, to]) => [
    tube([screen((from + to) / 2 - 0.06, -0.03, 0.05), screen((from + to) / 2 + 0.05, 0.1, 0.09)], 0.03, 4, 'open'),
    tube(steps(from, to, low ? 1 : 4).map((u) => screen(u, 0.09 + 0.05 * ((u - from) / (to - from)), 0.05)), 0.028, 3, 'open'),
  ]);
  put(parts.matte, PAINT.rubber, ...wipers);
}

/** 側面的鈑金：前輪拱、收成尖角的腰帶、門縫、門把、踏板。 */
function flanks(parts: Parts, skin: BufferGeometry[], { detail }: BuildingOptions): void {
  const low = detail === 'low';
  const arch = steps(0, Math.PI, low ? 6 : 14).map((angle) => at(FRONT_AXLE.z - FRONT_AXLE.arch * Math.cos(angle)));
  // 前擋腳下的轉折也要有切點，上緣才跟引擎蓋、窗台接得起來。
  const bends = low ? [] : [COWL.z, COWL.z + SILL_RISE, -7.6, -7, -6.2].map(at);
  const us = [SIDE_S, ...arch, ...bends, at(BODY.front)].sort((a, b) => a - b);
  const [pinLow, pinHigh, bandLow, bandHigh] = BELT.map(taper) as [Curve, Curve, Curve, Curve];
  const colors: readonly Dye[] = [dusty, PAINT.sky, PAINT.white, PAINT.blue, PAINT.white];
  skin.push(bothSides(merged(layers(nosePlace, us, [archBottom, pinLow, pinHigh, bandLow, bandHigh, shoulder], colors))));

  const lip = steps(0.12, Math.PI - 0.12, low ? 6 : 14).map((angle): Uv => [at(FRONT_AXLE.z) - 1.55 * Math.cos(angle), WHEEL_RADIUS + 1.55 * Math.sin(angle)]);
  put(parts.enamel, dusty, bothSides(moulding(detail, nosePlace, lip, 0.14, 0.05)));
  // 門下的踏板。
  put(parts.matte, PAINT.rubber, bothSides(blockOf(detail, [0.62, 0.16, 2.6], [3.12, 1.32, -6.72], 0.05)));
  const [handleX, , handleZ] = nosePlace(at(-5.98), 4.16, 0);
  put(parts.matte, PAINT.rubber, bothSides(blockOf(detail, [0.1, 0.14, 0.5], [handleX + 0.05, 4.16, handleZ], 0.03)));
  if (!low) {
    const front = merged([
      groove(nosePlace, [[at(-8.6), 2.55], [at(-8.72), 3.4], [at(-8.72), 4.5]]),
      groove(nosePlace, [[at(-7.95), 1.62], [at(-5.62), 1.62], [at(-5.56), 1.7], [at(-5.56), 4.5]]),
      groove(upper, [[-5.56, 4.56], [-5.56, 7.12]]),
      groove(nosePlace, [[SIDE_S, 2.32], [SIDE_S, NOSE_TOP]]),
    ]);
    put(parts.matte, 0x3a3935, bothSides(front));
  }
}

// ── 車頭 ───────────────────────────────────────────────

/** 燈組：u 從哪裡到哪裡；外側那一格是方向燈。 */
export const LAMP = { from: 1.98, split: 3.04, to: 3.5, low: 2.54, high: 3.44 } as const;
const GRILLE = 1.68;

function nose(parts: Parts, skin: BufferGeometry[], { detail }: BuildingOptions): void {
  const low = detail === 'low';
  // 兩側的燈組。洞的上面到引擎蓋、外側到車角轉完，各另外做一條。
  const top = LAMP.high + 0.09;
  const lamp = opening(detail, nosePlace, rect(PANEL.from, PANEL.to, PANEL.low, top), rect(LAMP.from, LAMP.to, LAMP.low, LAMP.high), {
    radius: 0.1,
    frame: [0.05, 0.035],
    depth: 0.12,
    columns: panelColumns(low),
  });
  const strip = (us: readonly number[], vs: readonly number[]): BufferGeometry => sheet(vs.map((v) => us.map((u) => nosePlace(u, v, 0))), [0.5, 0, -1]);
  const around = [strip(cornerUs(low), [top, NOSE_TOP]), strip([PANEL.to, SIDE_S], [PANEL.low, top])];
  skin.push(bothSides(dyed(merged([lamp.skin, ...around]), PAINT.white)));
  put(parts.steel, 0xc3c6c6, bothSides(lamp.frame));
  put(parts.matte, 0x26282b, bothSides(merged([lamp.reveal, lamp.pane])));

  // 水箱罩：鍍鉻的框、黑色的底、橫的葉片。
  const cell = rect(-PANEL.from, PANEL.from, PANEL.low, NOSE_TOP);
  const grille = opening(detail, nosePlace, cell, rect(-GRILLE, GRILLE, 2.52, 3.46), { radius: 0.14, frame: [0.07, 0.06], depth: 0.16 });
  skin.push(dyed(grille.skin, PAINT.white));
  put(parts.steel, 0xc3c6c6, grille.frame);
  put(parts.matte, 0x0c0d0e, grille.reveal, grille.pane);
  const inner: Place = (u, v, out) => nosePlace(u, v, out - 0.11);
  const slats = (low ? [2.75, 3, 3.24] : [2.66, 2.8, 2.94, 3.08, 3.22, 3.34]).map((y) =>
    moulding(detail, inner, [[-GRILLE, y], [GRILLE, y]], low ? 0.11 : 0.07, 0.05),
  );
  const posts = (low ? [] : [-0.56, 0.56]).map((u) => moulding(detail, inner, [[u, 2.52], [u, 3.46]], 0.05, 0.06));
  put(parts.enamel, 0x2f3335, ...slats, ...posts);
}

/** 保險桿：一條鍍鉻的剖面繞過車角；上緣是黑色的踏墊，下面是進氣口與氣壩。 */
function bumper(parts: Parts, { detail }: BuildingOptions): void {
  const low = detail === 'low';
  const reach = at(-11.16);
  const corner = [...cornerUs(low), reach];
  const us = [...[...corner].reverse().map((u) => -u), ...corner];
  const sweepOf = (profile: readonly (readonly [out: number, y: number])[]): BufferGeometry =>
    sheet(profile.map(([out, y]) => us.map((u) => nosePlace(u, y, out))), [-0.3, 0, -1]);
  const profile = low
    ? ([[0.02, 1.36], [0.28, 1.5], [0.35, 1.8], [0.28, 2.22]] as const)
    : ([[0.02, 1.36], [0.19, 1.39], [0.29, 1.5], [0.34, 1.66], [0.35, 1.95], [0.325, 2.14], [0.25, 2.23]] as const);
  put(parts.steel, 0xb4b7b7, sweepOf(profile));
  put(parts.matte, PAINT.rubber, sweepOf([[low ? 0.28 : 0.25, 2.23], [0.22, 2.3], [-0.02, 2.31]]), sweepOf([[-0.12, 0.98], [0.02, 1.38]]));

  put(parts.matte, 0x0c0d0e, patch(nosePlace, rect(-1.5, 1.5, 1.48, 1.68), 0.375));
  // 沒有號碼的車牌。
  const blank = rect(-0.48, 0.48, 1.73, 2.19);
  const plate = opening(detail, nosePlace, blank, blank, { radius: 0.05, frame: [0.03, 0.44], depth: -0.41 });
  put(parts.matte, PAINT.black, plate.frame);
  put(parts.enamel, 0xcfcab9, plate.pane);
}

/** 後視鏡：兩支長臂撐著直的大鏡子，下面一面小的凸面鏡。 */
function mirrors(parts: Parts, { detail }: BuildingOptions): void {
  const sides = detail === 'low' ? 3 : 6;
  const [x, z] = [3.68, -8.95];
  const arms = [
    tube([[2.92, 5.92, -7.86], [3.4, 6.02, -8.5], [x, 5.98, z + 0.1]], 0.04, sides, 'open'),
    tube([[3.11, 4.75, -8.6], [3.42, 4.72, -8.82], [x, 4.86, z + 0.1]], 0.04, sides, 'open'),
  ];
  const shells = [blockOf(detail, [0.62, 1.02, 0.24], [x, 5.5, z], 0.08), blockOf(detail, [0.62, 0.42, 0.22], [x, 4.72, z], 0.08)];
  put(parts.matte, PAINT.rubber, bothSides(merged([...arms, ...shells])));
  const glass: Place = (u, v, out) => [x + u, v, z + 0.12 + out];
  put(parts.steel, 0x8d959a, bothSides(merged([patch(glass, rect(-0.25, 0.25, 5.05, 5.95), 0.012), patch(glass, rect(-0.25, 0.25, 4.57, 4.87), 0.012)])));
}

/** 前輪拱裡面：黑色的內襯與後壁。 */
function wheelWell(parts: Parts, low: boolean): void {
  const { z: center, arch } = FRONT_AXLE;
  const arc = steps(0, Math.PI, low ? 5 : 10).map((angle): Uv => [center - arch * Math.cos(angle), WHEEL_RADIUS + arch * Math.sin(angle)]);
  const row = (x: number): Point3[] => arc.map(([z, y]) => [x, y, z]);
  const deep = row(1.9);
  const back = sheet([deep, deep.map(([x, , z]): Point3 => [x, 1, z])], [1, 0, 0]);
  const liner = sheet([row(3.27), deep], ({ y, z }) => [0, WHEEL_RADIUS - y, center - z]);
  put(parts.matte, 0x0e0e0f, liner, back, mirrored(liner), mirrored(back));
}

export function shuttleCab(parts: Parts, options: BuildingOptions): void {
  const skin: BufferGeometry[] = [];
  const low = options.detail === 'low';
  hood(parts, skin, low);
  greenhouse(parts, skin, options);
  flanks(parts, skin, options);
  nose(parts, skin, options);
  parts.enamel.push(welded(skin));
  bumper(parts, options);
  mirrors(parts, options);
  wheelWell(parts, low);
}
