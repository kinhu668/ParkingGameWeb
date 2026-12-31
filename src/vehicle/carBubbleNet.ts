// 圓的車（圓頂小車 carBubble*.ts、三輪貨車 carTrike*.ts）怎麼從曲面做出鈑金：通過控制點的平滑曲線、把兩塊融在一起、
// 曲面上取樣的點織成一片，以及在織好的那一片上找位置。
import { Vector3 } from 'three';
import type { Place } from './carModelKit';
import type { Knots } from './carShell';
import { weave, type Corner, type Sheet } from './vanSheet';

/** 通過控制點的自然三次曲線：曲率是連續的，鈑金上的反光才不會折。範圍外取端點的值。 */
export function flowing(knots: Knots): (at: number) => number {
  const spans = knots.slice(1).map(([toAt, toValue], index) => {
    const [fromAt, fromValue] = knots[index] ?? [0, 0];
    return { fromAt, fromValue, toAt, toValue, length: toAt - fromAt, slope: (toValue - fromValue) / (toAt - fromAt) };
  });
  // 每個控制點的彎曲程度（二階導數）：相鄰兩段在控制點上接得順，兩端是直的。先由前往後消去，再由後往前代回。
  const shares = [0];
  const loads = [0];
  for (const [index, after] of spans.slice(1).entries()) {
    const before = spans[index] ?? after;
    const pivot = 2 * (before.length + after.length) - before.length * (shares[index] ?? 0);
    shares.push(after.length / pivot);
    loads.push((6 * (after.slope - before.slope) - before.length * (loads[index] ?? 0)) / pivot);
  }
  const bends = [0];
  for (let index = spans.length - 1; index >= 0; index -= 1) {
    bends.unshift((loads[index] ?? 0) - (shares[index] ?? 0) * (bends[0] ?? 0));
  }
  bends[0] = 0;
  const pieces = spans.map((span, index) => ({ ...span, fromBend: bends[index] ?? 0, toBend: bends[index + 1] ?? 0 }));
  const [first, last] = [pieces[0], pieces.at(-1)];
  return (at) => {
    if (first === undefined || last === undefined || at <= first.fromAt) {
      return first?.fromValue ?? 0;
    }
    for (const { fromAt, fromValue, toAt, toValue, length, fromBend, toBend } of pieces) {
      if (at <= toAt) {
        const [before, after] = [at - fromAt, toAt - at];
        return (
          (fromBend * after ** 3 + toBend * before ** 3) / (6 * length) +
          (fromValue / length - (fromBend * length) / 6) * after +
          (toValue / length - (toBend * length) / 6) * before
        );
      }
    }
    return last.toValue;
  };
}

/** 兩塊圓滑地融在一起（min 是合起來的外皮）；差 blend 以內開始融。 */
export function melt(a: number, b: number, blend: number): number {
  const h = Math.max(blend - Math.abs(a - b), 0) / blend;
  return Math.min(a, b) - (h * h * blend) / 4;
}

/** 一片鈑金的二維座標：u、v 各是哪個方向，從哪個方向（單位長）看過去。 */
export interface View {
  readonly u: Vector3;
  readonly v: Vector3;
  readonly from: Vector3;
}

/** 橫過車身的一片，從正前方（out = −1）或正後方（1）抬高 rad 看過去：u = x、v = 往上並往車裡倒。 */
export function tilted(rad: number, out: 1 | -1): View {
  return {
    u: new Vector3(1, 0, 0),
    v: new Vector3(0, Math.cos(rad), -out * Math.sin(rad)),
    from: new Vector3(0, Math.sin(rad), out * Math.cos(rad)),
  };
}

/** 曲面上取樣的一點。 */
export interface Skin {
  readonly at: Vector3;
  readonly normal: Vector3;
}

/** 左右鏡射的那一點。 */
export const flippedSkin = ({ at, normal }: Skin): Skin => ({ at: at.clone().setX(-at.x), normal: normal.clone().setX(-normal.x) });

/** 一排一排的點織成一片，每個角標上這一片的座標。 */
export function woven({ u, v }: View, rows: readonly (readonly Skin[])[]): Sheet {
  return weave(rows.map((row) => row.map(({ at, normal }): Corner => ({ at, normal, u: at.dot(u), v: at.dot(v) }))));
}

/**
 * 做好的那一片鈑金上的一點。鈑金是折面，比真正的曲面低一兩公釐：窗框、縫、燈座照著折面走，
 * 才不會一半埋進去、一半浮起來。落在這一片外面的點由 beyond 決定。
 */
export function onFacets(sheet: Sheet, beyond: Place): Place {
  const faces = Array.from({ length: sheet.length / 3 }, (_, index) => {
    const [a, b, c] = sheet.slice(3 * index, 3 * index + 3) as [Corner, Corner, Corner];
    return { a, b, c, area: (b.u - a.u) * (c.v - a.v) - (c.u - a.u) * (b.v - a.v) };
  });
  /** 上一點落在第幾個三角形：下一點多半就在旁邊，從那裡找起。 */
  let near = 0;
  return (u, v, proudM) => {
    for (let step = 0; step < faces.length; step += 1) {
      const index = (near + step) % faces.length;
      const { a, b, c, area } = faces[index] as (typeof faces)[number];
      const toB = ((u - a.u) * (c.v - a.v) - (c.u - a.u) * (v - a.v)) / area;
      const toC = ((b.u - a.u) * (v - a.v) - (u - a.u) * (b.v - a.v)) / area;
      if (toB >= -1e-6 && toC >= -1e-6 && toB + toC <= 1 + 1e-6) {
        near = index;
        const blend = (of: (corner: Corner) => Vector3): Vector3 =>
          of(a).clone().multiplyScalar(1 - toB - toC).addScaledVector(of(b), toB).addScaledVector(of(c), toC);
        const { x, y, z } = blend(({ at }) => at).addScaledVector(blend(({ normal }) => normal).normalize(), proudM);
        return [x, y, z];
      }
    }
    return beyond(u, v, proudM);
  };
}
