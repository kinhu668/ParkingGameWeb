// 跑車車身的形狀：F(x, y, z) < 0 在裡面的一個函數。幾個平緩的大面，交接處用給定寬度的圓角接起來；
// 位置是「從圖表打一條射線到 F = 0」，法線是 F 的梯度，和三角形怎麼切無關，亮光才會平順。
// 車身座標：車頭朝 −Z、右側 +X、公尺。只管右半邊（x ≥ 0），左半邊鏡射。

export type Curve = (t: number) => number;
export type Knot = readonly [at: number, value: number];
export type Field = (x: number, y: number, z: number) => number;

/** 曲面上的一點與朝外的單位法線。 */
export interface SurfacePoint {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly nx: number;
  readonly ny: number;
  readonly nz: number;
}

/** 曲線表每一格多長；兩端各多留幾格給內插用。 */
const CURVE_STEP_M = 0.02;
const CURVE_MARGIN = 3;

/**
 * 貼近幾個節點、三階差分最小的曲線。手打的節點用樣條硬接會有看不見的波浪，亮光一掃就現形；
 * calmM 是「比這更短的起伏都抹掉」的尺度。讀表用均勻三次 B 樣條，曲率連續；節點範圍外照端點的斜率直走。
 */
export function fairCurve(knots: readonly Knot[], calmM = 0.2): Curve {
  const first = (knots[0] as Knot)[0] - CURVE_MARGIN * CURVE_STEP_M;
  const last = (knots.at(-1) as Knot)[0] + CURVE_MARGIN * CURVE_STEP_M;
  const count = Math.ceil((last - first) / CURVE_STEP_M) + 1;
  // 對稱帶狀矩陣 band[k][i] = A[i][i + k]。
  const band = [0, 1, 2, 3].map(() => new Float64Array(count));
  const [d0, d1, d2, d3] = band as [Float64Array, Float64Array, Float64Array, Float64Array];
  const value = new Float64Array(count);
  for (const [at, target] of knots) {
    const cell = (at - first) / CURVE_STEP_M;
    const i = Math.min(Math.floor(cell), count - 2);
    const f = cell - i;
    d0[i]! += (1 - f) * (1 - f);
    d0[i + 1]! += f * f;
    d1[i]! += f * (1 - f);
    value[i]! += (1 - f) * target;
    value[i + 1]! += f * target;
  }
  const stiff = (calmM / CURVE_STEP_M) ** 5;
  const third = [-1, 3, -3, 1];
  for (let row = 0; row + 3 < count; row += 1) {
    for (let a = 0; a < 4; a += 1) {
      for (let b = a; b < 4; b += 1) {
        (band[b - a] as Float64Array)[row + a]! += stiff * third[a]! * third[b]!;
      }
    }
  }
  // LDLᵀ 分解、前代、回代。
  for (let i = 0; i < count; i += 1) {
    const pivot = d0[i]!;
    const l1 = d1[i]! / pivot;
    const l2 = d2[i]! / pivot;
    const l3 = d3[i]! / pivot;
    if (i + 1 < count) {
      d0[i + 1]! -= l1 * d1[i]!;
      d1[i + 1]! -= l1 * d2[i]!;
      d2[i + 1]! -= l1 * d3[i]!;
      value[i + 1]! -= l1 * value[i]!;
    }
    if (i + 2 < count) {
      d0[i + 2]! -= l2 * d2[i]!;
      d1[i + 2]! -= l2 * d3[i]!;
      value[i + 2]! -= l2 * value[i]!;
    }
    if (i + 3 < count) {
      d0[i + 3]! -= l3 * d3[i]!;
      value[i + 3]! -= l3 * value[i]!;
    }
    d1[i] = l1;
    d2[i] = l2;
    d3[i] = l3;
  }
  for (let i = count - 1; i >= 0; i -= 1) {
    value[i] =
      value[i]! / d0[i]! -
      (d1[i]! * (value[i + 1] ?? 0) + d2[i]! * (value[i + 2] ?? 0) + d3[i]! * (value[i + 3] ?? 0));
  }
  const from = first + CURVE_STEP_M;
  const to = first + (count - 2) * CURVE_STEP_M;
  const read = (t: number): number => {
    const cell = (t - first) / CURVE_STEP_M;
    const i = Math.min(Math.max(Math.floor(cell), 1), count - 3);
    const f = cell - i;
    const g = 1 - f;
    return (
      (g * g * g * value[i - 1]! +
        (4 - 6 * f * f + 3 * f * f * f) * value[i]! +
        (4 - 6 * g * g + 3 * g * g * g) * value[i + 1]! +
        f * f * f * value[i + 2]!) /
      6
    );
  };
  const startSlope = (read(from + 1e-4) - read(from)) / 1e-4;
  const endSlope = (read(to) - read(to - 1e-4)) / 1e-4;
  return (t) =>
    t < from
      ? read(from) + (t - from) * startSlope
      : t > to
        ? read(to) + (t - to) * endSlope
        : read(t);
}

/** 節點的位置一排、數值一排。 */
export function fairKnots(at: readonly number[], value: readonly number[], calmM: number): Curve {
  return fairCurve(
    at.map((t, i) => [t, value[i]!] as const),
    calmM,
  );
}

/** 左右對稱的俯視外形：中線上斜率是 0，才不會有一條折線。 */
export function evenCurve(knots: readonly Knot[], calmM: number): Curve {
  const left = knots.slice(1).map(([x, z]): Knot => [-x, z]);
  return fairCurve([...left.reverse(), ...knots], calmM);
}

/** 兩個面相交（取大）處的圓角：寬 widthM 的過渡，曲率連續。直角時圓角半徑約 widthM / 1.76。 */
export function softMax(a: number, b: number, widthM: number): number {
  const h = widthM - Math.abs(a - b);
  const top = a > b ? a : b;
  return h > 0 ? top + (h * h * h) / (6 * widthM * widthM) : top;
}

/** 兩個形體相加（取小）處的凹圓角。 */
export function softMin(a: number, b: number, widthM: number): number {
  return -softMax(-a, -b, widthM);
}

/** 0 到 1 的平滑坡道（兩頭曲率連續）：t ≤ 0 是 0、t ≥ 1 是 1。 */
export function ramp(t: number): number {
  const s = Math.min(Math.max(t, 0), 1);
  return s * s * s * (s * (6 * s - 15) + 10);
}

/** 射線：起點與單位方向。 */
export type Ray = Float64Array;

const CAST_TOLERANCE_M = 1e-9;
const CAST_MAX_STEP_M = 0.25;

/** 沿射線走到 F = 0 的距離（割線法）；guessM 是起跳點，給鄰點的答案最快。 */
export function cast(field: Field, ray: Ray, guessM: number): number {
  const ox = ray[0]!;
  const oy = ray[1]!;
  const oz = ray[2]!;
  const dx = ray[3]!;
  const dy = ray[4]!;
  const dz = ray[5]!;
  let before = guessM;
  let fBefore = field(ox + dx * before, oy + dy * before, oz + dz * before);
  let at = before - Math.min(Math.max(fBefore, -CAST_MAX_STEP_M), CAST_MAX_STEP_M);
  for (let i = 0; i < 30 && at !== before; i += 1) {
    const f = field(ox + dx * at, oy + dy * at, oz + dz * at);
    if (Math.abs(f) < CAST_TOLERANCE_M) {
      break;
    }
    // 斜率不對（跨過圓角）時當成 1，慢慢走。
    const slope = Math.max((f - fBefore) / (at - before), 0.2);
    before = at;
    fBefore = f;
    at -= Math.min(Math.max(f / slope, -CAST_MAX_STEP_M), CAST_MAX_STEP_M);
  }
  return at;
}

const GRADIENT_STEP_M = 1e-5;

/** 曲面上那一點連同法線；離曲面一點點的點先沿梯度拉回來。 */
export function settle(field: Field, x: number, y: number, z: number): SurfacePoint {
  const f = field(x, y, z);
  const gx = (field(x + GRADIENT_STEP_M, y, z) - f) / GRADIENT_STEP_M;
  const gy = (field(x, y + GRADIENT_STEP_M, z) - f) / GRADIENT_STEP_M;
  const gz = (field(x, y, z + GRADIENT_STEP_M) - f) / GRADIENT_STEP_M;
  const square = gx * gx + gy * gy + gz * gz;
  const length = Math.sqrt(square);
  const back = f / square;
  return {
    x: x - gx * back,
    y: y - gy * back,
    z: z - gz * back,
    nx: gx / length,
    ny: gy / length,
    nz: gz / length,
  };
}

/** 圖表：平面座標 (u, v) 對應一條射線，射線碰到曲面的地方就是車身上的點。 */
export interface Chart {
  /** 射線通常走多遠碰到車身（找交點的起跳點）。 */
  readonly reachM: number;
  ray(u: number, v: number, out: Ray): void;
  /** 空間中的點落在平面座標的哪裡。 */
  flat(x: number, y: number, z: number): readonly [u: number, v: number];
}

/** 俯視的一條路（右半邊），每一點有一個朝外的水平方向；圖表沿著它走。 */
export interface Way {
  /** [x, z, 朝外的 x, 朝外的 z]。 */
  at(u: number): readonly [number, number, number, number];
  /** 空間中的點對著路上的哪裡、離路多遠。 */
  find(x: number, z: number): readonly [u: number, outM: number];
}

/** 沿車長走，朝右：u = z。 */
export const FLANK_WAY: Way = {
  at: (u) => [0, u, 1, 0],
  find: (x, z) => [z, x],
};

/** 橫過車尾（towards = 1）或車頭（−1）：u = x。 */
export function acrossWay(towards: 1 | -1): Way {
  return {
    at: (u) => [u, 0, 0, towards],
    find: (x, z) => [x, z * towards],
  };
}

/** 從車頭（−1）或車尾（1）的中線繞過車角到側面。hub 是轉角的中心；u 從中線算起，轉角那一段用半徑 radiusM 計長。 */
export function cornerWay(towards: 1 | -1, hub: { xM: number; zM: number }, radiusM: number): Way {
  const quarter = (radiusM * Math.PI) / 2;
  return {
    at: (u) => {
      if (u <= hub.xM) {
        return [u, hub.zM, 0, towards];
      }
      const angle = (u - hub.xM) / radiusM;
      return u <= hub.xM + quarter
        ? [hub.xM, hub.zM, Math.sin(angle), towards * Math.cos(angle)]
        : [hub.xM, hub.zM - towards * (u - hub.xM - quarter), 1, 0];
    },
    find: (x, z) => {
      const right = x - hub.xM;
      const ahead = (z - hub.zM) * towards;
      if (right <= 0) {
        return [x, ahead];
      }
      return ahead >= 0
        ? [hub.xM + radiusM * Math.atan2(right, ahead), Math.hypot(right, ahead)]
        : [hub.xM + quarter - ahead, right];
    },
  };
}

/**
 * 沿著路從側面一路捲到頂面的圖表：levelM 以下水平射線（v = 高度），
 * 以上繞著「離路 hubM、高 levelM」的軸轉，轉過 90° 之後是垂直射線。radiusM 把角度換成長度。
 */
export function wrapChart(way: Way, hubM: number, levelM: number, radiusM: number): Chart {
  const quarter = (radiusM * Math.PI) / 2;
  return {
    reachM: 0.5,
    ray: (u, v, out) => {
      const [x, z, outX, outZ] = way.at(u);
      const turn = Math.min(Math.max((v - levelM) / radiusM, 0), Math.PI / 2);
      const reach = hubM - Math.max(v - levelM - quarter, 0);
      const flat = Math.cos(turn);
      out[0] = x + reach * outX;
      out[1] = Math.min(v, levelM);
      out[2] = z + reach * outZ;
      out[3] = flat * outX;
      out[4] = Math.sin(turn);
      out[5] = flat * outZ;
    },
    flat: (x, y, z) => {
      const [u, reach] = way.find(x, z);
      if (y <= levelM) {
        return [u, y];
      }
      return reach >= hubM
        ? [u, levelM + radiusM * Math.atan2(y - levelM, reach - hubM)]
        : [u, levelM + quarter + hubM - reach];
    },
  };
}

/** 沿著路的水平射線，不往上捲：u 是沿路的距離、v 是高度。 */
export function wallChart(way: Way, reachM = 0.2): Chart {
  return {
    reachM,
    ray: (u, v, out) => {
      const [x, z, outX, outZ] = way.at(u);
      out[0] = x;
      out[1] = v;
      out[2] = z;
      out[3] = outX;
      out[4] = 0;
      out[5] = outZ;
    },
    flat: (x, y, z) => [way.find(x, z)[0], y],
  };
}

/** 正對著車看的四個方向：側面 (z, y)、車頭與車尾 (x, y)、上面 (x, z)。 */
export const SIDE_VIEW = wallChart(FLANK_WAY, 0.7);
export const FRONT_VIEW = wallChart(acrossWay(-1), 1.9);
export const REAR_VIEW = wallChart(acrossWay(1), 1.9);
export const TOP_VIEW: Chart = {
  reachM: 1,
  ray: (u, v, out) => {
    out[0] = u;
    out[1] = 0;
    out[2] = v;
    out[3] = 0;
    out[4] = 1;
    out[5] = 0;
  },
  flat: (x, _y, z) => [x, z],
};
