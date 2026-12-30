// 平頭貨車的駕駛室：造景公司與送土的貨車是同一種車（虛構的廠牌，不做標誌）。
// 俯視是前面兩角收圓的方盒，前擋往後傾、窗台以上往內收；車窗、門縫、燈、保險桿都貼在同一個曲面上。
// 輪子、車架在 truckChassis.ts，車斗在 truckBed.ts。單位是公尺，車頭朝 −Z。
import { Vector3, type BufferGeometry } from 'three';
import { block, only, rod } from '../props/partShapes';
import { lettering } from '../props/signLetters';
import { pipe } from '../props/tubes';
import type { VehicleDetail } from '../render/quality';
import { box, merged, normalized, steps } from './carFittings';
import { bothSides, createLoft, PLATE_TEXT_PROUD_M, PLATE_THICKNESS_M, type Place } from './carModelKit';
import type { CarModelPart } from './carModelParts';
import { createBand, createSweep } from './carPanels';
import { spline, type Knots } from './carShell';
import { FacetBuilder, type Point3 } from './facetBuilder';

export type Piece = readonly [CarModelPart, BufferGeometry];
type Uv = readonly [number, number];

/** 兩台車的長、寬相同：車頭的一端與外緣。 */
export const TRUCK_FRONT_Z = -3.048;
const TRUCK_HALF_WIDTH_M = 1.0668;
/** 前輪的輪心與輪拱的半徑。 */
const FRONT_AXLE = { yM: 0.395, zM: -1.9812 } as const;
const ARCH_M = 0.455;
/** 駕駛室的後壁。 */
export const CAB_REAR_Z = -1.385;
/** 鈑金的下緣；再往下是黑色的塑膠葉子板。 */
const PAINT_BOTTOM_Y = 0.875;

const F = TRUCK_FRONT_Z;
/** 各個高度的車頭鈑金、後壁的 z 與半寬。 */
const frontZ = spline([
  [0.4, F + 0.085], [0.75, F + 0.07], [1, F + 0.058], [1.2, F + 0.06], [1.27, F + 0.07],
  [1.32, F + 0.088], [2, F + 0.335], [2.07, F + 0.372], [2.13, F + 0.43], [2.165, F + 0.495], [2.19, F + 0.585],
]);
const rearZ = spline([[2.04, CAB_REAR_Z], [2.1, CAB_REAR_Z - 0.007], [2.135, CAB_REAR_Z - 0.025], [2.165, CAB_REAR_Z - 0.055], [2.19, CAB_REAR_Z - 0.115]]);
const halfWidth = spline([
  [0.4, 0.872], [0.875, 0.892], [1.1, 0.902], [1.265, 0.9], [1.32, 0.892],
  [2, 0.814], [2.07, 0.8], [2.13, 0.774], [2.165, 0.742], [2.19, 0.69],
]);

/** 前面兩角往後收多深；俯視是四次的超橢圓，正面幾乎是平的。 */
const CORNER_M = 0.34;
/** 角度 0 是車頭中線、90° 是側面：往外、往後各走到哪裡（0–1）。 */
const bend = (angle: number): Uv => [Math.sqrt(Math.sin(angle)), 1 - Math.sqrt(Math.max(0, Math.cos(angle)))];
/** 沿著車頭外緣走多遠是哪個角度。 */
const WRAP = ((): Knots => {
  let along = 0;
  let last: Uv = [0, 0];
  const angles = [...steps(0, 0.9, 18).map((x) => Math.asin(x * x)), ...steps(Math.asin(0.81), Math.PI / 2, 20).slice(1)];
  return angles.map((angle): Uv => {
    const [x, back] = bend(angle);
    const at: Uv = [x * 0.9, back * CORNER_M];
    along += Math.hypot(at[0] - last[0], at[1] - last[1]);
    last = at;
    return [along, angle];
  });
})();
const angleAt = spline(WRAP);
/** 圓角走完、進到側面的地方。 */
const SIDE_U = WRAP.at(-1)?.[0] ?? 0;

/** 曲面的取樣函式做成貼片用的 Place：凸出量沿曲面的法線，朝車外。 */
function raisedFrom(point: (u: number, v: number) => Point3): Place {
  const at = (u: number, v: number): Vector3 => new Vector3(...point(u, v));
  return (u, v, proudM) => {
    const here = at(u, v);
    const normal = at(u + 0.004, v).sub(at(u - 0.004, v)).cross(at(u, v + 0.004).sub(at(u, v - 0.004))).normalize();
    const outward = here.clone().sub(new Vector3(0, 1.4, -2.1));
    return here.addScaledVector(normal, normal.dot(outward) < 0 ? -proudM : proudM).toArray();
  };
}
/** 繞著車頭走：u 是從中線沿外緣走的距離（左邊是負的），v 是高度。 */
const wrap = raisedFrom((u, y) => {
  const along = Math.abs(u);
  const [x, back] = bend(angleAt(along));
  return [Math.sign(u) * x * halfWidth(y), y, frontZ(y) + back * CORNER_M + Math.max(0, along - SIDE_U)];
});
/** 右側面：u 是 z，v 是高度。 */
const flank = raisedFrom((z, y) => {
  const into = Math.min(1, Math.max(0, (z - frontZ(y)) / CORNER_M));
  return [halfWidth(y) * (1 - (1 - into) ** 4) ** 0.25, y, z];
});
/** 後壁：u 是 x，v 是高度。 */
const back: Place = (x, y, proudM) => [x, y, rearZ(y) + proudM];

/** 不是貨物的分區不帶顏色。 */
const bare = (geometry: BufferGeometry): BufferGeometry => normalized(geometry).deleteAttribute('color');

// ── 貼在曲面上的線與框 ───────────────────────────────────────────────────

/** 圓角多邊形的一圈點：直邊上每隔 stepM 加一點，跟著曲面彎。 */
function roundedLoop(corners: readonly Uv[], radiusM: number, arcs: number, stepM: number): Uv[] {
  const count = corners.length;
  const corner = (index: number): Uv => corners[(index + count) % count] ?? [0, 0];
  const toward = (from: Uv, to: Uv, distanceM: number): Uv => {
    const t = distanceM / Math.hypot(to[0] - from[0], to[1] - from[1]);
    return [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t];
  };
  return corners.flatMap((here, index) => {
    const next = corner(index + 1);
    const [start, end, far] = [toward(here, corner(index - 1), radiusM), toward(here, next, radiusM), toward(next, here, radiusM)];
    const arc = steps(0, 1, arcs).map((t): Uv => [
      (1 - t) ** 2 * start[0] + 2 * t * (1 - t) * here[0] + t * t * end[0],
      (1 - t) ** 2 * start[1] + 2 * t * (1 - t) * here[1] + t * t * end[1],
    ]);
    const lengthM = Math.hypot(far[0] - end[0], far[1] - end[1]);
    const edge = steps(0, 1, Math.max(1, Math.ceil(lengthM / stepM))).slice(1, -1).map((t): Uv => [end[0] + (far[0] - end[0]) * t, end[1] + (far[1] - end[1]) * t]);
    return [...arc, ...edge];
  });
}

/** 圍著一圈的膠條或燈框：外緣是 loop，寬 widthM、凸出 proudM，外側折進曲面；近看的（high）裡側也有厚度。 */
function createRim(place: Place, loop: readonly Uv[], widthM: number, proudM: number, high: boolean): BufferGeometry {
  const count = loop.length;
  const at = (index: number): Uv => loop[(index + count) % count] ?? [0, 0];
  const turning = loop.reduce((sum, [u, v], index) => sum + u * at(index + 1)[1] - at(index + 1)[0] * v, 0) < 0 ? -1 : 1;
  const inner = loop.map(([u, v], index): Uv => {
    const [a, b] = [at(index - 1), at(index + 1)];
    const lengthM = Math.hypot(b[0] - a[0], b[1] - a[1]) / (turning * widthM);
    return [u - (b[1] - a[1]) / lengthM, v + (b[0] - a[0]) / lengthM];
  });
  const row = (ring: readonly Uv[], outM: number): Point3[] => [...ring, ...ring.slice(0, 1)].map(([u, v]) => place(u, v, outM));
  const middle = loop.reduce<Uv>((sum, [u, v]) => [sum[0] + u / count, sum[1] + v / count], [0, 0]);
  const [hub, out] = [new Vector3(...place(...middle, 0)), new Vector3(...place(...middle, 1))];
  const away = (sign: number) => (center: Vector3): Point3 => center.clone().sub(hub).multiplyScalar(sign).toArray();
  const rim = new FacetBuilder().grid([row(loop, proudM), row(inner, proudM)], out.sub(hub).toArray()).grid([row(loop, -0.004), row(loop, proudM)], away(1));
  return (high ? rim.grid([row(inner, proudM), row(inner, -0.004)], away(-1)) : rim).build();
}

/** 膠條裡的玻璃（與前擋下緣的導流板）：薄薄一片，四周不必收邊；rows 的每一列是同一個高度，[高度, 沿著那一列的 u]。 */
function createPane(place: Place, rows: readonly (readonly [v: number, us: readonly number[]])[]): BufferGeometry {
  const [v = 0, us = []] = rows[0] ?? [];
  const [from, to] = [0, 1].map((proudM) => new Vector3(...place(us[Math.floor(us.length / 2)] ?? 0, v, proudM))) as [Vector3, Vector3];
  return new FacetBuilder().grid(rows.map(([at, along]) => along.map((u) => place(u, at, 0.004))), to.sub(from).toArray()).build();
}

/** 貼著曲面的細帶（門縫、雨刷）：只在給的點上轉折。 */
function createRibbon(place: Place, path: readonly Uv[], widthM: number, proudM: number): BufferGeometry {
  const on = path.map(([u, v]) => new Vector3(...place(u, v, 0)));
  const normals = path.map(([u, v], index) => new Vector3(...place(u, v, 1)).sub(on[index] ?? new Vector3()));
  const edge = (side: number): Point3[] =>
    on.map((here, index) => {
      const normal = normals[index] ?? new Vector3();
      const along = (on[index + 1] ?? here).clone().sub(on[index - 1] ?? here);
      return along.cross(normal).setLength((side * widthM) / 2).addScaledVector(normal, proudM).add(here).toArray();
    });
  return new FacetBuilder().grid([edge(-1), edge(1)], (normals[0] ?? new Vector3(0, 1, 0)).toArray()).build();
}

// ── 鈑金 ─────────────────────────────────────────────────────────────────

/** 車頭圓弧切在哪裡（沿外緣的距離）：玻璃跟鈑金切在同一條線上，鈑金的稜角才不會戳穿玻璃。 */
const NOSE_US = { high: [0.24, 0.44, 0.61, 0.735, 0.82, 0.885, 0.94, 0.995, SIDE_U], low: [0.5, 0.8, 0.95, SIDE_U] } as const;

/** 整個鈑金外殼：一圈一圈從下緣疊到車頂。 */
function createShell(detail: VehicleDetail): BufferGeometry {
  const rows = detail === 'high' ? [PAINT_BOTTOM_Y, 1.06, 1.2, 1.265, 1.32, 1.66, 2, 2.07, 2.13, 2.165, 2.19] : [PAINT_BOTTOM_Y, 1.265, 1.32, 2, 2.13, 2.19];
  const ring = (y: number): Point3[] => {
    const [half, rear] = [halfWidth(y), rearZ(y)];
    const right = [
      ...NOSE_US[detail].map((u) => wrap(u, y, 0)),
      ...([[0, 0.05], [0.015, 0.015], [0.05, 0]] as const).map(([inM, aheadM]): Point3 => [half - inM, y, rear - aheadM]),
    ];
    return [wrap(0, y, 0), ...right, ...right.reverse().map(([x, , z]): Point3 => [-x, y, z])];
  };
  const crown = ring(2.19).map(([x, , z]): Point3 => [0.55 * x, 2.207, -1.98 + 0.55 * (z + 1.98)]);
  return new FacetBuilder().loop([...rows.map(ring), crown]).fan(crown, [0, 2.214, -1.98], [0, 1, 0]).build();
}

/** 鈑金下面的黑色塑膠葉子板：輪拱挖空，裡面有內襯。 */
function createFenders(high: boolean): BufferGeometry {
  const top = PAINT_BOTTOM_Y + 0.01;
  const start = 0.1;
  const arch = steps(start, Math.PI - start, high ? 12 : 6).map((angle): Uv => [FRONT_AXLE.zM - ARCH_M * Math.cos(angle), FRONT_AXLE.yM + ARCH_M * Math.sin(angle)]);
  const lowest = arch[0]?.[1] ?? 0;
  const front = [0, 0.5, 0.8, 0.93, 1.02].map((u): readonly [Point3, Point3] => [wrap(u, lowest, 0), wrap(u, top, 0)]);
  const side = [[-2.5, lowest] as const, ...arch, [-1.47, lowest] as const, [CAB_REAR_Z, 0.5] as const].map(([z, y]): readonly [Point3, Point3] => [flank(z, y, 0), flank(z, top, 0)]);
  const outside = [...front, ...side];
  const deep = 0.53;
  return bothSides(
    new FacetBuilder()
      .grid([outside.map(([low]) => low), outside.map(([, high_]) => high_)], (center) => [center.x, 0, center.z < -2.9 ? -1 : 0])
      .grid([arch.map(([z, y]) => flank(z, y, 0)), arch.map(([z, y]): Point3 => [deep, y, z])], ({ y, z }) => [0, FRONT_AXLE.yM - y, FRONT_AXLE.zM - z])
      .fan(arch.map(([z, y]): Point3 => [deep, y, z]), [deep, FRONT_AXLE.yM + 0.06, FRONT_AXLE.zM], [1, 0, 0])
      .build(),
  );
}

// ── 窗與門 ───────────────────────────────────────────────────────────────

/** 車門玻璃：前下角往下降，看得到路邊。依序是後下、轉折、前下、前上、後上。 */
const DOOR_GLASS: readonly Uv[] = [[-1.655, 1.325], [-2.28, 1.325], [-2.67, 1.2], [-2.43, 1.975], [-1.655, 1.975]];
const RUBBER_M = 0.028;

function createWindows(detail: VehicleDetail): Piece[] {
  const high = detail === 'high';
  const [arcs, step] = high ? [3, 0.2] : [1, 0.32];
  const windscreen: readonly Uv[] = [[-0.89, 1.335], [0.89, 1.335], [0.868, 1.985], [-0.868, 1.985]];
  const rear: readonly Uv[] = [[-0.56, 1.45], [0.56, 1.45], [0.53, 1.87], [-0.53, 1.87]];
  /** 橫過車頭的一列點，兩端在 ±edge：中間 until 以內的照鈑金的線切。 */
  const across = (edge: number, until: number): number[] => {
    const inner = NOSE_US[detail].filter((u) => u < until);
    return [-edge, ...[...inner].reverse().map((u) => -u), 0, ...inner, edge];
  };
  // 前擋的玻璃，兩端收在膠條底下。
  const front = [1.347, 1.66, 1.973].map((y) => {
    const edge = 0.878 - 0.0335 * (y - 1.347);
    return [y, across(edge, edge - 0.02)] as const;
  });
  // 車門的玻璃：窗台以下只有前面一小塊。
  const [a, bend_, low, high_, top] = DOOR_GLASS as readonly [Uv, Uv, Uv, Uv, Uv];
  const slant = (y: number): number => low[0] + ((high_[0] - low[0]) * (y - low[1])) / (high_[1] - low[1]) + 0.012;
  const sill = (y: number): number => Math.min(a[0] - 0.012, low[0] + ((bend_[0] - low[0]) * (y - low[1])) / (bend_[1] - low[1]) - 0.02);
  const door = [1.225, 1.265, 1.325].map((y) => [y, [slant(y), sill(y)]] as const);
  return [
    ['trim', createRim(wrap, roundedLoop(windscreen, 0.07, arcs, step), RUBBER_M, 0.013, high)],
    ['glass', createPane(wrap, front)],
    ['trim', bothSides(createRim(flank, roundedLoop(DOOR_GLASS, 0.055, high ? 2 : 1, high ? 0.35 : 1), RUBBER_M, 0.012, high))],
    ['glass', bothSides(merged([createPane(flank, door), createPane(flank, [1.325, 1.66, top[1] - 0.012].map((y) => [y, [slant(y), a[0] - 0.012]] as const))]))],
    ['trim', createRim(back, roundedLoop(rear, 0.06, arcs, 1), RUBBER_M, 0.012, high)],
    ['glass', createPane(back, [[1.462, [-0.548, 0.548]], [1.858, [-0.518, 0.518]]])],
    // 前擋下緣的黑色導流板（兩端斜斜收到膠條的圓角）與兩支雨刷。
    ['trim', createPane(wrap, [[1.276, across(0.76, 0.75)], [1.34, across(high ? 0.82 : 0.8, 0.75)]])],
    ...([[-0.66, -0.06], [0.02, 0.62]] as const).flatMap(([from, to]): Piece[] => [
      ['trim', createRibbon(wrap, steps(from, to, 3).map((u): Uv => [u, 1.378 + 0.05 * ((u - from) / (to - from))]), 0.022, 0.024)],
      ['trim', createRibbon(wrap, [[to - 0.02, 1.29], [to - 0.12, 1.34], [(from + to) / 2, 1.405]], 0.018, 0.028)],
    ]),
  ];
}

/** 門縫、門把、鑰匙孔。 */
function createDoors(): Piece[] {
  const front: readonly Uv[] = [[-2.72, PAINT_BOTTOM_Y], [-2.72, 1.06], [-2.72, 1.2], [-2.7, 1.265], [-2.683, 1.32], [-2.578, 1.66], [-2.472, 2], [-2.455, 2.028]];
  const rear: readonly Uv[] = [[-1.6, 2.028], [-1.6, 2], [-1.6, 1.32], [-1.6, 1.265], [-1.6, 1.06], [-1.6, PAINT_BOTTOM_Y]];
  const [x, y, z] = flank(-1.7, 1.235, 0);
  return [
    ['trim', bothSides(merged([createRibbon(flank, front, 0.009, 0.005), createRibbon(flank, [[-2.455, 2.028], [-1.6, 2.028]], 0.009, 0.005), createRibbon(flank, rear, 0.009, 0.005)]))],
    ['trim', bothSides(createBand(flank, [[z - 0.075, y - 0.032], [z + 0.075, y - 0.032]], [[z - 0.075, y + 0.032], [z + 0.075, y + 0.032]], 0.003, 1))],
    ['chrome', bothSides(merged([box([0.022, 0.02, 0.13], [x + 0.022, y + 0.008, z]), box([0.004, 0.014, 0.014], [x + 0.005, y - 0.055, z + 0.05])]))],
  ];
}

/** 車門上的字：左右兩側各自從左讀到右。 */
export function createDoorLettering(lines: readonly { readonly text: string; readonly yM: number; readonly heightM: number }[], detail: VehicleDetail): BufferGeometry {
  const middle = -2.13;
  return merged(
    [1, -1].flatMap((side) =>
      lines.map(({ text, yM, heightM }) => {
        const letters = bare(lettering(text, { x: 0, y: yM, z: 0, height: heightM, depth: 0, color: 0 }, detail));
        const [positions, normals] = [letters.getAttribute('position'), letters.getAttribute('normal')];
        for (let index = 0; index < positions.count; index += 1) {
          const [z, y] = [middle - side * positions.getX(index), positions.getY(index)];
          const [x] = flank(z, y, 0.006);
          positions.setXYZ(index, side * x, y, z);
          normals.setXYZ(index, side, 0, 0);
        }
        return letters;
      }),
    ),
  );
}

// ── 車頭 ─────────────────────────────────────────────────────────────────

/** 平的一片貼在車頭上：左右兩端與上下緣。 */
const onNose = (u0: number, u1: number, y0: number, y1: number, proudM: number, columns: number): BufferGeometry => createBand(wrap, [[u0, y0], [u1, y0]], [[u0, y1], [u1, y1]], proudM, columns);

/** 車頭燈、方向燈、水箱罩、保險桿。 */
function createFace(high: boolean, bumper: CarModelPart): Piece[] {
  /** 保險桿的正面在車牌後面：每個高度凸出多少，正面才是直的。 */
  const proudAt = (y: number): number => frontZ(y) - (F + PLATE_THICKNESS_M + PLATE_TEXT_PROUD_M);
  const bumperUs = high ? [0.25, 0.5, 0.68, 0.78, 0.85, 0.9, 0.94, 0.97, 0.985] : [0.5, 0.78, 0.9, 0.985];
  const stations = [...[...bumperUs].reverse().map((u) => -u), 0, ...bumperUs];
  const lamp = (u0: number, u1: number): Piece[] => [
    ['headlight', bothSides(onNose(u0, u1, 0.79, 0.915, 0.02, high ? 3 : 1))],
    ...(high ? [['chrome', bothSides(createRim(wrap, roundedLoop([[u0 - 0.01, 0.78], [u1 + 0.01, 0.78], [u1 + 0.01, 0.925], [u0 - 0.01, 0.925]], 0.018, 1, 0.2), 0.013, 0.034, true))] as const] : []),
  ];
  return [
    // 燈與水箱罩後面的黑底，兩端包過車角、往後收窄。
    ['trim', createBand(wrap, [[-1.03, 0.75], [1.03, 0.75]], [[-1.03, 0.9], [-0.9, 0.955], [0, 0.96], [0.9, 0.955], [1.03, 0.9]], 0.01, high ? 14 : 10)],
    ['paint', merged([0.785, 0.835, 0.885].map((y) => onNose(-0.44, 0.44, y, y + 0.026, 0.03, high ? 4 : 2)))],
    ...lamp(0.49, 0.645),
    ...lamp(0.672, 0.827),
    ['indicator', bothSides(createBand(wrap, [[0.855, 0.79], [0.99, 0.79]], [[0.855, 0.915], [0.99, 0.9]], 0.022, high ? 5 : 1))],
    // 上面那排細長的進氣口。
    ['trim', onNose(-0.36, 0.36, 1.085, 1.145, 0.004, high ? 4 : 2)],
    ...(high ? [['paint', merged([1.099, 1.122].map((y) => onNose(-0.35, 0.35, y, y + 0.01, 0.012, 2)))] as const] : []),
    [bumper, createSweep(wrap, [-1, ...stations, 1], (u) =>
      ([[0.43, 0], [0.436, 0.6], [0.458, 1], [0.665, 1], [0.69, 0.6], [0.697, 0]] as const).map(([y, share]): Uv => [y, Math.abs(u) === 1 || share === 0 ? -0.01 : share * proudAt(y)]))],
    // 保險桿上的霧燈、拖車孔，下面的黑色下巴。
    ['trim', bothSides(merged([onNose(0.55, 0.73, 0.51, 0.61, proudAt(0.56) + 0.004, 1), ...(high ? [onNose(0.3, 0.38, 0.47, 0.51, proudAt(0.49) + 0.004, 1)] : [])]))],
    ['headlight', bothSides(onNose(0.57, 0.71, 0.527, 0.593, proudAt(0.56) + 0.01, 1))],
    ['trim', onNose(-0.9, 0.9, 0.34, 0.44, 0.004, high ? 8 : 4)],
    // 擦玻璃用的扶手。
    ...(high ? [['trim', bothSides(bare(pipe([wrap(0.5, 1.19, 0), wrap(0.505, 1.19, 0.034), wrap(0.675, 1.19, 0.034), wrap(0.68, 1.19, 0)], 0.008, 0, 5, 'open')))] as const] : []),
  ];
}

// ── 後視鏡與其他 ─────────────────────────────────────────────────────────

/** 直立的鏡頭：前面收圓的黑殼、朝後的鏡面；外緣剛好在車寬的一半。 */
function createMirrorHead(yM: number, heightM: number, high: boolean): { shell: BufferGeometry; glass: BufferGeometry } {
  const [halfX, halfY, z] = [0.085, heightM / 2, -2.76];
  const x = TRUCK_HALF_WIDTH_M - halfX;
  const cut = high ? 0.022 : 0;
  const ring = (scale: number, atZ: number): Point3[] => {
    const [a, b] = [halfX * scale, halfY - halfX * (1 - scale)];
    const corners = high ? [[a - cut, -b], [a, cut - b], [a, b - cut], [a - cut, b], [cut - a, b], [-a, b - cut], [-a, cut - b], [cut - a, -b]] : [[a, -b], [a, b], [-a, b], [-a, -b]];
    return corners.map(([dx = 0, dy = 0]): Point3 => [x + dx, yM + dy, atZ]);
  };
  return {
    shell: createLoft(high ? [ring(0.55, z - 0.062), ring(0.9, z - 0.045), ring(1, z - 0.012), ring(1, z)] : [ring(0.7, z - 0.055), ring(1, z)]),
    glass: only(block(x + 0.013 - halfX, x + halfX - 0.013, yM + 0.013 - halfY, yM + halfY - 0.013, z, z + 0.006, 0), 'front'),
  };
}

function createMirrors(high: boolean): Piece[] {
  const heads = [createMirrorHead(1.655, 0.36, high), createMirrorHead(1.375, 0.145, high)];
  const x = TRUCK_HALF_WIDTH_M - 0.085;
  // C 形的鋼管：上下兩頭鎖在 A 柱與車門前緣，鏡子夾在直的那一段。
  const arm: Point3[] = [flank(-2.56, 1.93, -0.005), [x - 0.03, 1.925, -2.8], [x, 1.89, -2.815], [x, 1.27, -2.815], [x - 0.03, 1.235, -2.8], flank(-2.76, 1.225, -0.005)];
  return [
    ['trim', bothSides(merged([...heads.map(({ shell }) => shell), bare(pipe(high ? arm : arm.filter((_, index) => index !== 1 && index !== 4), 0.011, 0, high ? 5 : 3, 'open'))]))],
    ['chrome', bothSides(merged(heads.map(({ glass }) => bare(glass))))],
  ];
}

const AMBER = 0xd9801c;

/**
 * 整個駕駛室。
 * @param bumper 前保險桿用哪個分區的顏色
 */
export function createTruckCab(detail: VehicleDetail, bumper: CarModelPart): Piece[] {
  const high = detail === 'high';
  const markers = [-0.66, -0.17, 0, 0.17, 0.66].map((u) => {
    const [x, y, z] = wrap(u, 2.15, 0);
    return normalized(only(block(x - 0.038, x + 0.038, y - 0.012, y + 0.026, z - 0.018, z + 0.03, AMBER), 'back', 'up', 'left', 'right'));
  });
  return [
    ['paint', createShell(detail)],
    ['trim', createFenders(high)],
    // 擋住底下與後面看進來的空洞。
    ['trim', merged([box([0.9, 0.52, 1.4], [0, 0.68, -2.11]), box([1.72, 0.4, 0.02], [0, 0.69, CAB_REAR_Z - 0.012])])],
    ...createWindows(detail),
    ...(high ? createDoors() : createDoors().slice(0, 1)),
    ...createFace(high, bumper),
    ...createMirrors(high),
    ['cargo', merged(markers)],
    // 前輪前面的兩階踏板。
    ['cargo', bothSides(merged([0.455, 0.655].map((y) => normalized(only(block(0.8, 0.915, y, y + 0.028, -2.735, -2.475, 0x8b8e8d), 'up', 'right', 'front', 'back')))))],
    // 左後方的進氣管（頂上有防雨罩）與天線。
    ['trim', box([0.13, 1.02, 0.1], [-0.66, 1.42, CAB_REAR_Z + 0.075])],
    ...(high
      ? ([
          ['trim', createLoft([[0.075, 1.93], [0.085, 1.96], [0.085, 2.05], [0.06, 2.08]].map(([half = 0, y = 0]): Point3[] => [[-0.66 - half, y, CAB_REAR_Z + 0.02], [-0.66 - half, y, CAB_REAR_Z + 0.15], [-0.66 + half, y, CAB_REAR_Z + 0.15], [-0.66 + half, y, CAB_REAR_Z + 0.02]]))],
          ['trim', bare(rod([-0.795, 2.02, -2.43], [-0.795, 2.07, -2.42], 0.018, 0.01, 0, 6))],
          ['trim', bare(rod([-0.795, 2.06, -2.42], [-0.795, 2.3, -2.3], 0.005, 0.003, 0, 4))],
        ] as const)
      : []),
  ];
}
