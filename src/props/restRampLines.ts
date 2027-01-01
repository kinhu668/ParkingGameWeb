// 5-7 休息站上空的三條高架匝道走哪裡（restRamps.ts）。單位是公尺，關卡的座標：x 往東、z 往南、y 往上。
// 跟真的匝道一樣，由直線、緩和曲線（半徑慢慢變）與圓弧接起來；彎裡路面往內側傾，變坡的地方是拋物線。
// 三條都是單行、順時針繞著停車場，所以停車場永遠在行車方向的右邊。
import { Vector3 } from 'three';
import { forward, right } from '../core/heading';
import { degToRad } from '../core/units';

/** 路線上的一點：路面中線的位置、行車方向（弧度，0 = 北）、往右的方向、曲率（1 ÷ 半徑，往右彎是正的）。 */
interface Station {
  readonly at: Vector3;
  readonly heading: number;
  readonly right: Vector3;
  readonly bend: number;
}

interface RampPlan {
  /** 從哪裡開始、往哪裡走（0 = 北、90 = 東）。 */
  readonly from: readonly [x: number, z: number, headingDeg: number];
  /** 一段多長、走到盡頭半徑變成多少（Infinity = 直的）：跟前一段一樣是圓弧，不一樣是緩和曲線。 */
  readonly pieces: readonly (readonly [length: number, radius: number])[];
  /** 變坡點：走了多遠、多高；中間是直的坡。 */
  readonly grades: readonly (readonly [s: number, y: number])[];
  /** 橋面從哪裡做到哪裡：路線兩頭都是直的，超出去的一段一直伸到霧裡看不見的地方。 */
  readonly reach: readonly [from: number, to: number];
  /** 半寬：到護欄的外面。 */
  readonly half: number;
  /** 箱型樑的底比路面低多少。 */
  readonly deep: number;
  /** 橋台：從這裡開始落到地面，兩邊是擋土牆，不再有橋墩。 */
  readonly abutment?: number;
  /** 橋墩、燈柱（正的在右邊）、伸縮縫站在哪裡；portals 是門形的那幾座橋墩。 */
  readonly piers: readonly number[];
  readonly portals?: readonly number[];
  readonly lamps: readonly number[];
  readonly joints: readonly number[];
}

export interface Ramp extends RampPlan {
  readonly stationAt: (s: number) => Station;
  /** 斷面上的一點：往右 a、比路面高 b；路面的橫坡已經算進去。 */
  readonly point: (s: number, a: number, b: number) => Vector3;
}

/** 曲率換成橫坡：半徑 81 公尺的彎大約 6%。 */
const BANKING = 4.9;
/** 豎曲線多長。 */
const VERTICAL_CURVE = 70;
/** 每隔多遠算一點，中間直線內插（半徑 81 公尺的彎差不到 2 公釐）。 */
const STEP = 1;

function heightAt(grades: RampPlan['grades'], s: number): number {
  const slope = (index: number): number => {
    const [from, to] = [grades[index], grades[index + 1]];
    return from === undefined || to === undefined ? 0 : (to[1] - from[1]) / (to[0] - from[0]);
  };
  // 在第幾段坡上：已經過了幾個變坡點。
  const on = grades.slice(1, -1).filter(([at]) => s >= at).length;
  const [s0, y0] = grades[on] ?? [0, 0];
  let y = y0 + slope(on) * (s - s0);
  for (let turn = 1; turn < grades.length - 1; turn += 1) {
    const near = Math.max(0, VERTICAL_CURVE / 2 - Math.abs(s - (grades[turn]?.[0] ?? 0)));
    y += ((slope(turn) - slope(turn - 1)) / (2 * VERTICAL_CURVE)) * near ** 2;
  }
  return y;
}

function layOut(plan: RampPlan): Ramp {
  const { from: [startX, startZ, headingDeg], pieces, grades } = plan;
  const track: { x: number; z: number; heading: number; bend: number }[] = [];
  let [x, z, heading, bend] = [startX, startZ, degToRad(headingDeg), 0];
  for (const [length, radius] of pieces) {
    const [steps, start, end] = [Math.round(length / STEP), bend, 1 / radius];
    for (let step = 0; step < steps; step += 1) {
      bend = start + ((end - start) * step) / steps;
      track.push({ x, z, heading, bend });
      const middle = bend + (end - start) / (2 * steps);
      const way = forward(heading + (middle * STEP) / 2);
      [x, z, heading] = [x + way.x * STEP, z + way.z * STEP, heading + middle * STEP];
    }
    bend = end;
  }
  track.push({ x, z, heading, bend });

  const stationAt = (s: number): Station => {
    const first = Math.min(track.length - 2, Math.max(0, Math.floor(s / STEP)));
    const [a, b] = [track[first], track[first + 1]];
    if (a === undefined || b === undefined) {
      throw new Error('匝道的路線是空的');
    }
    // 兩頭之外 t 小於 0 或大於 1：照著最後一步直直地延長。
    const t = s / STEP - first;
    const between = (from: number, to: number): number => from + (to - from) * t;
    const course = between(a.heading, b.heading);
    const side = right(course);
    return {
      at: new Vector3(between(a.x, b.x), heightAt(grades, s), between(a.z, b.z)),
      heading: course,
      right: new Vector3(side.x, 0, side.z),
      bend: between(a.bend, b.bend),
    };
  };
  const point = (s: number, a: number, b: number): Vector3 => {
    const { at, right: side, bend: turn } = stationAt(s);
    return at.addScaledVector(side, a).add(new Vector3(0, b - a * turn * BANKING, 0));
  };
  return { ...plan, stationAt, point };
}

const every = (from: number, to: number, pitch: number): number[] => Array.from({ length: Math.floor((to - from) / pitch) + 1 }, (_, index) => from + index * pitch);
/** 左右輪流。 */
const staggered = (from: number, to: number, pitch: number): number[] => every(from, to, pitch).map((s, index) => (index % 2 === 0 ? s : -s));

/** 最低的一條：從西南邊來，繞過店的後面，到東南邊下到地面。橋墩讓開店前的走道（那裡的一跨比較長）。 */
const NEAR = layOut({
  from: [-183.3, 196.64, 28.69],
  pieces: [[222, Infinity], [30, 80.9], [168, 80.9], [30, Infinity], [200, Infinity]],
  grades: [[0, 16.6], [470, 9.1], [650, 0.9]],
  reach: [-150, 640],
  half: 5.2,
  deep: 2.1,
  abutment: 562,
  piers: [...every(25, 221, 28), 249, 278, 308, 339, 369, 395, ...every(422, 534, 28)],
  lamps: staggered(14, 640, 27),
  joints: [81, 193, 278, 369, 478],
});
/** 中間的一條。 */
const MIDDLE = layOut({
  from: [-240.37, 111.44, 45.41],
  pieces: [[217, Infinity], [40, 90.2], [112, 90.2], [40, Infinity], [210, Infinity]],
  grades: [[0, 24.2], [619, 14.3]],
  reach: [-150, 780],
  half: 5.2,
  deep: 2.1,
  piers: every(22, 610, 30),
  lamps: staggered(8, 610, 28),
  joints: [112, 202, 292, 382, 472],
});
/** 最高、最寬的是主線。 */
const MAIN = layOut({
  from: [-285.72, -13.8, 66.91],
  pieces: [[190, Infinity], [50, 204.5], [188, 204.5], [50, Infinity], [170, Infinity]],
  grades: [[0, 30.7], [648, 21]],
  reach: [-130, 780],
  half: 6.25,
  deep: 2.6,
  piers: every(20, 640, 40),
  portals: every(60, 640, 120),
  lamps: staggered(20, 640, 30),
  joints: [100, 220, 340, 460],
});
export const RAMPS = { near: NEAR, middle: MIDDLE, main: MAIN } as const;
