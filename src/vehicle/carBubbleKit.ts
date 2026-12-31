// 圓頂小車（carBubble*.ts）的加工工具：通過量到的點的圓滑輪廓，以及貼著鈑金走的框、縫、長孔、膠條。
import { CatmullRomCurve3, Line3, Vector3, type BufferGeometry } from 'three';
import type { VehicleDetail } from '../render/quality';
import { steps } from './carFittings';
import type { Place } from './carModelKit';
import type { CarModelPart } from './carModelParts';
import { mix, offsetPath, outwardAt, sheet, type Uv } from './carSurferKit';
import type { Point3 } from './facetBuilder';
import { createLip, inset, type Bodywork, type Outline } from './vanSheet';

/** 輪廓上的點連起來，離圓滑的曲線最多多遠：彎的地方點密、直的地方點疏。 */
const LOOSE_M = { high: 0.0026, low: 0.008 } as const satisfies Record<VehicleDetail, number>;

interface Dot {
  readonly uv: Uv;
  /** 在車上的哪裡：直直的輪廓落在鼓鼓的鈑金上也是彎的。 */
  readonly at: Vector3;
}

/** 一串密密的點裡，只留下連起來還貼著曲線的那幾個（不含最後一點）。 */
function thinned(dots: readonly Dot[], looseM: number): Dot[] {
  const [from, to] = [dots[0], dots.at(-1)];
  if (from === undefined || to === undefined) {
    return [];
  }
  const chord = new Line3(from.at, to.at);
  const offs = dots.map(({ at }) => chord.closestPointToPoint(at, true, new Vector3()).distanceTo(at));
  const widestM = Math.max(...offs);
  const far = offs.indexOf(widestM);
  return widestM <= looseM ? [from] : [...thinned(dots.slice(0, far + 1), looseM), ...thinned(dots.slice(far), looseM)];
}

/** 依序通過幾個量到的點的圓滑封閉曲線，密密地取點（頭尾是同一點）。 */
export const smoothPoints = (points: Outline): Uv[] =>
  new CatmullRomCurve3(points.map(([u, v]) => new Vector3(u, v, 0)), true, 'centripetal').getPoints(12 * points.length).map(({ x, y }) => [x, y]);

/** 同上，只留下看得出彎的點；place 是輪廓落在哪一片鈑金上（描在鈑金上的縫不必給）。 */
export function smoothLoop(points: Outline, detail: VehicleDetail, place: Place = (u, v) => [u, v, 0]): Outline {
  const dense = smoothPoints(points).map((uv): Dot => ({ uv, at: new Vector3(...place(...uv, 0)) }));
  const half = Math.floor(dense.length / 2);
  return [...thinned(dense.slice(0, half + 1), LOOSE_M[detail]), ...thinned(dense.slice(half), LOOSE_M[detail])].map(({ uv }) => uv);
}

// 這兩個是 function 而不是箭頭函數：各檔案開頭的輪廓常數就要用，而車款之間的 import 是繞成一圈的，常數可能還沒準備好。
export function flipped(outline: Outline): Uv[] {
  return outline.map(([u, v]) => [-u, v]);
}
/** 左右對稱的輪廓：只寫右半邊，頭尾兩點在中線上。 */
export function symmetric(half: Outline): Outline {
  return [...half, ...flipped(half.slice(1, -1)).reverse()];
}

/** 同一個輪廓的一圈一圈：越大越往裡面。各圈的點一一對應。 */
export type Loops = (inM: number) => Outline;
export const insetLoops = (outline: Outline): Loops => (inM) => inset(outline, inM);
/** 從外往內一圈一圈的框：[往裡多遠, 凸出多少, 這一圈的材質]。 */
export type Rings = readonly (readonly [number, number, CarModelPart])[];

export function frame(body: Bodywork, loopAt: Loops, from: readonly [number, number], rings: Rings): void {
  rings.forEach(([toM, outM, look], index) => {
    const [startM, startOutM] = rings[index - 1] ?? from;
    body.add(look, createLip(body.place, loopAt(startM), loopAt(toM), startOutM, outM));
  });
}

/** 浮在曲面上的一條細帶。 */
export const ribbon = (place: Place, path: readonly Uv[], widthM: number, proudM: number): BufferGeometry =>
  sheet([-0.5, 0.5].map((side) => offsetPath(path, side * widthM, false).map(([u, v]) => place(u, v, proudM))), outwardAt(place, path[0] ?? [0, 0]));

/** 沒有封閉的縫（門縫）：沿著路徑一段一段描在鈑金上。 */
export function seam(body: Bodywork, path: Outline, widthM = 0.006): void {
  const [left, right] = [0.5, -0.5].map((side) => offsetPath(path, side * widthM, false)) as [Uv[], Uv[]];
  for (const [index, corner] of left.slice(1).entries()) {
    body.lay([left[index] ?? corner, corner, right[index + 1] ?? corner, right[index] ?? corner], 'trim', 0.002);
  }
}

/** 沖出來的長孔（或孔裡看得到的濾網）：貼著鈑金的一條。low 的折面大，孔的中間可能壓著一道稜，浮得高一點。 */
export function slot(body: Bodywork, from: Uv, to: Uv, widthM: number, look: CarModelPart = 'trim', proudM = 0.002): void {
  const high = body.detail === 'high';
  const path = steps(0, 1, high ? 3 : 2).map((t): Uv => [mix(from[0], to[0], t), mix(from[1], to[1], t)]);
  body.add(look, ribbon(body.place, path, widthM, high ? proudM : 2 * proudM));
}

/** low 只留路徑上每隔一點，頭尾都在。 */
export const sparse = <T>(points: readonly T[], detail: VehicleDetail): readonly T[] =>
  points.filter((_, index) => detail === 'high' || index % 2 === 0 || index === points.length - 1);

/** 路徑上的一站：在哪裡、哪一邊朝外（單位長）、斷面在這裡縮成幾成（不給 = 不縮）。 */
export interface Station {
  readonly at: Vector3;
  readonly normal: Vector3;
  readonly scale?: number;
}

/** 斷面沿著一串站掃過去：斷面上的點是 [往外多遠, 往旁邊多遠]，原點在路徑上；「旁邊」是行進方向 × 朝外。 */
export function swept(stations: readonly Station[], section: readonly Uv[]): BufferGeometry {
  const frames = stations.map(({ at, normal, scale = 1 }, index) => {
    const along = (stations[index + 1]?.at ?? at).clone().sub(stations[index - 1]?.at ?? at);
    return { at, out: normal.clone().multiplyScalar(scale), aside: along.cross(normal).setLength(scale) };
  });
  const rows = section.map(([outM, asideM]) =>
    frames.map(({ at, out, aside }): Point3 => at.clone().addScaledVector(out, outM).addScaledVector(aside, asideM).toArray()),
  );
  const [first] = stations;
  return sheet(rows, (center) => center.clone().sub(first?.at ?? center).toArray());
}
