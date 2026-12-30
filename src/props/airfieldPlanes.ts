// 4-6 停機坪上的飛機（airfield.ts）：單走道與雙走道兩種大小，白的機身、一種顏色的尾翼，沒有航空公司。
// 飛機自己的座標（英尺）：x = 離機鼻多遠（往機尾），y = 離地多高，z = 往左翼；做好再轉到停機位上。
// 機身的窗、門、駕駛艙是 airfieldNight.ts 的著色器畫的，這裡只做形狀：一圈一圈的截面連成一張平滑的皮。
import { Vector3, type BufferGeometry } from 'three';
import type { VehicleDetail } from '../render/quality';
import { few, glint, hoop, loft, paint, shining, SURFACE, STANDS, tagged, type FieldParts, type Stand } from './airfieldKit';
import { JETS } from './airfieldNight';
import { block, cylinder, only, polygons, rod, shade } from './partShapes';

const WHITE = 0xb9bcbd;
const WING = 0x8b9095;
const METAL = 0x9aa0a4;
const RUBBER = 0x141516;

/** 一種大小的尺寸：機身中線多高、垂直尾翼多高、引擎（吸氣口的 x、離中線、離地、半徑）、主輪與鼻輪。 */
const SIZES = {
  narrow: { axis: 12.4, fin: 38.6, engine: { x: 35.5, out: 19, y: 6.1, r: 3.55 }, main: { x: 58, out: 12.4, r: 1.95, pairs: 1 }, nose: { x: 16.6, r: 1.25 } },
  wide: { axis: 17.2, fin: 56.5, engine: { x: 61, out: 30.5, y: 8.6, r: 5.1 }, main: { x: 96, out: 17.4, r: 2.25, pairs: 2 }, nose: { x: 22, r: 1.6 } },
} as const;

/** 一架飛機做得多細：最前面的兩架最細。 */
type Grade = 'near' | 'far' | 'low';

const V = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);

// ── 機身 ─────────────────────────────────────────────────────────────────

/** 離機鼻 x 的地方：半徑與中線往上偏多少。機鼻是下垂的橢圓；機尾的肚子往上收，背幾乎是平的。 */
function tubeAt(x: number, long: number, radius: number): { readonly r: number; readonly lift: number } {
  const nose = 2.9 * radius;
  if (x < nose) {
    const t = 1 - x / nose;
    return { r: radius * Math.max(0.01, (1 - t * t) ** 0.58), lift: -0.24 * radius * t * t };
  }
  const tail = 0.66 * long;
  const t = Math.max(0, (x - tail) / (long - tail));
  return { r: radius * (1 - 0.87 * t ** 1.55), lift: 0.6 * radius * t ** 1.5 };
}

function fuselage(long: number, radius: number, axis: number, tail: number, seed: number, grade: Grade): BufferGeometry[] {
  const [sides, stations] = {
    near: [28, [0, 0.004, 0.012, 0.024, 0.04, 0.06, 0.085, 0.115, 0.15, 0.3, 0.5, 0.66, 0.7, 0.74, 0.78, 0.82, 0.86, 0.9, 0.94, 0.975, 1]],
    far: [18, [0, 0.008, 0.024, 0.05, 0.085, 0.15, 0.4, 0.66, 0.73, 0.8, 0.87, 0.94, 1]],
    low: [12, [0, 0.012, 0.045, 0.09, 0.15, 0.66, 0.78, 0.89, 1]],
  }[grade] as [number, number[]];
  const ring = (x: number, scale = 1): Vector3[] => {
    const { r, lift } = tubeAt(x, long, radius);
    return hoop(V(x, axis + lift, 0), V(0, r * scale, 0), V(0, 0, r * scale), sides);
  };
  const skin = loft(stations.map((at) => ring(at * long)), true, tail);
  // 尾錐的末端是輔助動力的排氣口。
  const end = tubeAt(long, long, radius);
  return [
    tagged(skin, ({ x, y }) => [SURFACE.fuselage, x, y - axis, long + seed / 100]),
    paint(polygons([hoop(V(long, axis + end.lift, 0), V(0, end.r, 0), V(0, 0, -end.r), 8)], 0x1a1b1c)),
    // 翼根的整流罩：肚子底下鼓起來的一長條。
    paint(
      loft(
        [[0.3, 0.2], [0.34, 0.72], [0.4, 0.98], [0.5, 1], [0.56, 0.86], [0.62, 0.3]].map(([at = 0, size = 0]) =>
          hoop(V(at * long, axis - 0.62 * radius, 0), V(0, 0.56 * radius * size, 0), V(0, 0, 0.98 * radius * size), grade === 'low' ? 6 : 10),
        ),
        true,
        shade(WHITE, 0.55),
      ),
      0.5,
    ),
  ];
}

// ── 翅膀 ─────────────────────────────────────────────────────────────────

/** 翼型的截面：弦上的位置與厚度（相對於厚度的一半）。 */
const FOIL = {
  fine: [[0, 0], [0.05, 0.62], [0.28, 1.15], [0.65, 0.75], [1, 0.05], [0.65, -0.35], [0.28, -0.7], [0.05, -0.5]],
  plain: [[0, 0], [0.22, 1.1], [0.65, 0.75], [1, 0.03], [0.4, -0.65]],
  fin: [[0, 0], [0.12, 0.8], [0.4, 1], [1, 0.04], [1, -0.04], [0.4, -1], [0.12, -0.8]],
} as const;

/** 一片翼面：每一站給前緣的位置、弦長、厚度，與「上面」朝哪裡。 */
interface Station {
  readonly at: Vector3;
  readonly chord: number;
  readonly thick: number;
  readonly up: Vector3;
}
const surfaceOf = (stations: readonly Station[], foil: readonly (readonly [number, number])[], color: number): BufferGeometry =>
  loft(stations.map(({ at, chord, thick, up }) => foil.map(([along, high]) => at.clone().add(V(along * chord, 0, 0)).addScaledVector(up, high * thick))), true, color);

const UP = V(0, 1, 0);

/** 主翼：後掠、往上翹、翼尖彎成小翼。影子（airfieldNight.ts）照同一組比例。 */
function wing(size: keyof typeof JETS, side: 1 | -1, grade: Grade): BufferGeometry[] {
  const { long, radius, half } = JETS[size];
  const root = SIZES[size].axis - 0.62 * radius;
  const at = (out: number): Station => ({
    at: V(long * (0.33 + 0.24 * out), root + 0.075 * out * half, side * out * half),
    chord: long * (out < 0.36 ? 0.19 - 0.19 * out : 0.122 - 0.118 * (out - 0.36)),
    thick: long * (0.0125 - 0.0098 * out),
    up: UP,
  });
  const tip = at(0.96);
  const curl = (back: number, lift: number, out: number, chord: number, lean: number): Station => ({
    at: tip.at.clone().add(V(back * long, lift * half, side * out * half)),
    chord: chord * long,
    thick: 0.0022 * long,
    up: V(0, Math.cos(lean), -side * Math.sin(lean)),
  });
  const stations = [at(0.04), at(0.2), at(0.36), ...(grade === 'low' ? [] : [at(0.65)]), tip, curl(0.012, 0.018, 0.026, 0.043, 0.7), curl(0.037, 0.12, 0.045, 0.02, 1.35)];
  const pieces = [paint(surfaceOf(stations, grade === 'low' ? FOIL.plain : FOIL.fine, WING), 0.45)];
  if (grade === 'near') {
    // 襟翼滑軌的整流罩。
    for (const out of [0.24, 0.44, 0.62]) {
      const { at: lead, chord } = at(out);
      const y = lead.y - 0.006 * long;
      pieces.push(paint(loft([[0.55, 0.1], [0.72, 1], [0.95, 0.9], [1.14, 0.12]].map(([along = 0, fat = 0]) => hoop(V(lead.x + along * chord, y - 0.004 * long * along, lead.z), V(0, 0.0085 * long * fat, 0), V(0, 0, 0.0055 * long * fat), 6)), true, shade(WING, 0.85)), 0.4));
    }
  }
  return pieces;
}

function tailFeathers(size: keyof typeof JETS, tail: number, grade: Grade): BufferGeometry[] {
  const { long, radius } = JETS[size];
  const { axis, fin } = SIZES[size];
  const base = axis + 0.62 * radius;
  const upright = (x: number, y: number, chord: number, thick: number): Station => ({ at: V(x * long, y, 0), chord: chord * long, thick: thick * long, up: V(0, 0, 1) });
  const flat = (side: 1 | -1, out: number): Station => ({
    at: V((0.866 + 0.078 * out) * long, axis + 0.36 * radius + 0.018 * out * long, side * out * 0.166 * long),
    chord: (0.108 - 0.066 * out) * long,
    thick: (0.0055 - 0.0032 * out) * long,
    up: UP,
  });
  const foil = grade === 'low' ? FOIL.plain : FOIL.fine;
  return [
    // 垂直尾翼：根部往前伸出一段背鰭。平尾上的投光燈從底下照上來，晚上也看得到顏色，越往上越暗。
    tagged(surfaceOf([upright(0.755, base - 0.12 * radius, 0.2, 0.004), upright(0.8, base + 0.09 * (fin - base), 0.152, 0.0066), upright(0.867, base + 0.55 * (fin - base), 0.105, 0.0048), upright(0.934, fin, 0.058, 0.003)], FOIL.fin, tail), ({ y }) => [SURFACE.paint, 0.55, 0.4 - 0.27 * Math.max(0, (y - base) / (fin - base)), 0]),
    ...([1, -1] as const).map((side) => paint(surfaceOf([flat(side, 0.05), flat(side, 1)], foil, WING), 0.45)),
  ];
}

// ── 引擎與起落架 ─────────────────────────────────────────────────────────

/** 沿著 x 軸的旋轉體：[離吸氣口多遠, 半徑]。 */
const spun = (profile: readonly (readonly [number, number])[], x: number, y: number, z: number, color: number, sides: number): BufferGeometry =>
  loft(profile.map(([along, r]) => hoop(V(x + along, y, z), V(0, r, 0), V(0, 0, r), sides)), true, color);

/** 圓盤（朝機鼻），扇葉一片深一片淺。 */
function fan(x: number, y: number, z: number, r: number, blades: number): BufferGeometry {
  const rim = hoop(V(x, y, z), V(0, r, 0), V(0, 0, r), blades);
  return polygons(
    rim.map((point, index) => [V(x, y, z), point, rim[(index + 1) % blades] ?? point]),
    rim.map((_, index) => (index % 2 === 0 ? 0x5c6167 : 0x1c1e21)),
    V(x + 1, y, z),
  );
}

function engine(size: keyof typeof JETS, side: 1 | -1, grade: Grade): BufferGeometry[] {
  const { engine: { x, out, y, r } } = SIZES[size];
  const z = side * out;
  const sides = { near: 22, far: 12, low: 9 }[grade];
  const cowl = grade === 'low' ? [[0, 0.86], [0.7, 1], [1.7, 0.98], [2.75, 0.78]] : [[0.02, 0.9], [0.22, 0.96], [0.7, 1.02], [1.3, 1.03], [1.9, 0.96], [2.45, 0.84], [2.75, 0.76]];
  const grown = (profile: readonly (readonly number[])[]): [number, number][] => profile.map(([along = 0, wide = 0]) => [along * r, wide * r]);
  const wingY = SIZES[size].axis - 0.62 * JETS[size].radius + 0.075 * out;
  const pylon = (along: number, top: number, bottom: number, half: number): Vector3[] => [V(x + along * r, bottom, z - half), V(x + along * r, top, z - half), V(x + along * r, top, z + half), V(x + along * r, bottom, z + half)];
  return [
    paint(spun(grown(cowl), x, y, z, shade(WHITE, 0.92), sides), 0.6),
    // 吸氣口：亮的前緣往裡捲，深處是扇葉與錐形的整流罩。
    paint(spun(grown(grade === 'low' ? [[0.55, 0.78], [0, 0.86], [0.04, 0.915]] : [[0.55, 0.78], [0.2, 0.8], [0.02, 0.84], [0, 0.88], [0.04, 0.915]]), x, y, z, METAL, sides), 0.8),
    paint(fan(x + 0.55 * r, y, z, 0.79 * r, grade === 'near' ? 24 : 10), 0.35),
    ...(grade === 'low' ? [] : [paint(spun(grown([[0.2, 0.02], [0.36, 0.14], [0.54, 0.25]]), x, y, z, 0x3c4045, 10), 0.4)]),
    // 排氣口：風扇的出口後面露出一截深色的核心與尾錐。
    paint(spun(grown(grade === 'low' ? [[2.5, 0.62], [3.5, 0.42], [4, 0.06]] : [[2.5, 0.62], [3.1, 0.52], [3.5, 0.42], [3.52, 0.28], [4, 0.06]]), x, y, z, 0x3a3734, Math.max(8, sides - 8)), 0.45),
    paint(
      loft([pylon(0.75, y + 1.06 * r, y + 0.9 * r, 0.12), pylon(1.5, wingY + 0.1 * r, y + 0.95 * r, 0.42), pylon(2.6, wingY, y + 0.7 * r, 0.42), pylon(4.4, wingY - 0.05 * r, wingY - 0.45 * r, 0.12)], true, shade(WHITE, 0.8)),
      0.4,
    ),
  ];
}

function gear(size: keyof typeof JETS, grade: Grade): BufferGeometry[] {
  const { axis, main, nose } = SIZES[size];
  const { radius } = JETS[size];
  const sides = { near: 16, far: 10, low: 7 }[grade];
  const wheel = (x: number, z: number, r: number, wide: number): BufferGeometry[] => [
    paint(cylinder(r, r, wide, 0, -wide / 2, 0, RUBBER, sides).rotateX(Math.PI / 2).translate(x, r, z)),
    ...(grade === 'low' ? [] : [paint(cylinder(0.55 * r, 0.55 * r, wide + 0.06, 0, -wide / 2 - 0.03, 0, 0x83878a, 8).rotateX(Math.PI / 2).translate(x, r, z))]),
  ];
  const leg = (x: number, z: number, r: number, thick: number, lean: number): BufferGeometry => paint(rod([x, r, z], [x - 0.4, axis - 0.55 * radius, z * lean], thick, thick * 1.25, 0x9da1a3, grade === 'low' ? 5 : 8), 0.4);
  const legs = [-1, 1].flatMap((side) => {
    const z = side * main.out;
    const rows = main.pairs === 1 ? [0] : [-main.r - 0.15, main.r + 0.15];
    return [
      ...rows.flatMap((row) => [-1, 1].flatMap((pair) => wheel(main.x + row, z + pair * 0.62 * main.r, main.r, 0.72 * main.r))),
      leg(main.x, z, main.r, 0.16 * main.r, 0.94),
      paint(only(block(main.x - 1.5, main.x + 1.3, main.r + 1.6, axis - 0.75 * radius, z + side * 1.1 - 0.06, z + side * 1.1 + 0.06, shade(WHITE, 0.75)), 'front', 'back', 'left', 'right'), 0.4),
    ];
  });
  return [
    ...legs,
    ...[-1, 1].flatMap((pair) => wheel(nose.x, pair * 0.7 * nose.r, nose.r, 0.6 * nose.r)),
    leg(nose.x, 0, nose.r, 0.2 * nose.r, 1),
    // 鼻輪兩旁打開的艙門。
    ...[-1, 1].map((side) => paint(only(block(nose.x - 3.4, nose.x + 0.4, axis - radius - 1.7, axis - 0.93 * radius, side * 1.35 - 0.05, side * 1.35 + 0.05, WHITE), 'front', 'back', 'left', 'right'), 0.4)),
  ];
}

/** 貨艙門（右舷、中線以下）：往上掀開的門板，裡面亮著。 */
function hold(size: keyof typeof JETS, x: number): BufferGeometry[] {
  const { radius } = JETS[size];
  const { axis } = SIZES[size];
  const around = (degrees: number, out: number): Vector3 => V(0, axis + (radius + out) * Math.sin((degrees * Math.PI) / 180), -(radius + out) * Math.cos((degrees * Math.PI) / 180));
  const [wide, faces] = [3.1, [-46, -36, -26, -16]];
  const curved = (out: number): Vector3[][] => faces.slice(1).map((to, index) => {
    const [low, high] = [around(faces[index] ?? to, out), around(to, out)];
    return [V(x + wide, low.y, low.z), V(x - wide, low.y, low.z), V(x - wide, high.y, high.z), V(x + wide, high.y, high.z)];
  });
  const [hinge, edge] = [around(-13, 0.15), around(-13, 0.15).add(V(0, 2.4, -4.2))];
  return [
    shining(polygons(curved(0.06), 0), [0.36, 0.33, 0.27]),
    paint(polygons([[V(x + wide, hinge.y, hinge.z), V(x - wide, hinge.y, hinge.z), V(x - wide, edge.y, edge.z), V(x + wide, edge.y, edge.z)], [V(x - wide, hinge.y, hinge.z), V(x + wide, hinge.y, hinge.z), V(x + wide, edge.y, edge.z), V(x - wide, edge.y, edge.z)]], shade(WHITE, 0.8)), 0.4),
  ];
}

// ── 合起來 ───────────────────────────────────────────────────────────────

/** 停機位自己的座標轉到機場上：x 往機尾、z 往左翼。 */
export const onStand = ({ x, z, headingDeg }: Stand) => (piece: BufferGeometry): BufferGeometry => piece.rotateY(-((headingDeg + 90) * Math.PI) / 180).translate(x, 0, z);

/** 機身右舷的前後貨艙門在哪裡（行李車停在那裡）。 */
export const HOLD_X = { narrow: 87, wide: 60 } as const;

export function planes(parts: FieldParts, detail: VehicleDetail): void {
  for (const [index, stand] of STANDS.entries()) {
    const { size, tail } = stand;
    const { long, radius, half } = JETS[size];
    const { axis } = SIZES[size];
    const grade: Grade = few(detail, 'low', index === 0 || index === 2 ? 'near' : 'far');
    const put = onStand(stand);
    parts.solid.push(
      ...[
        ...fuselage(long, radius, axis, tail, 11 + 17 * index, grade),
        ...([1, -1] as const).flatMap((side) => [...wing(size, side, grade), ...engine(size, side, grade)]),
        ...tailFeathers(size, tail, grade),
        ...gear(size, grade),
        ...(index === 0 ? hold(size, HOLD_X[size]) : []),
      ].map(put),
    );
    // 翼尖的航行燈左紅右綠、機尾白的；前面那架準備要走了，背上的紅燈在閃。
    const tipX = long * 0.575;
    const tipY = axis - 0.62 * radius + 0.075 * half + 0.6;
    parts.glints.push(
      ...[
        glint([tipX, tipY, half * 0.985], 0.28, [3.4, 0.25, 0.12]),
        glint([tipX, tipY, -half * 0.985], 0.28, [0.2, 2.6, 0.9]),
        glint([long + 0.4, axis + 0.5 * radius, 0], 0.24, [2.6, 2.6, 2.4]),
        ...(index === 0 || index === 3 ? [glint([0.44 * long, axis + radius + 0.5, 0], 0.42, [6, 0.35, 0.2])] : []),
      ].map(put),
    );
  }
}
