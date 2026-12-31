// 5-1 便利商店「ひのでマート」各檔共用的尺寸與形狀。單位是英尺；正面朝 +Z，x 往看的人的右手邊，y = 0 是店前走道的頂面。
import { BufferAttribute, BufferGeometry, Vector3 } from 'three';
import type { Point } from './partShapes';
import { addParts, createParts, type Parts } from './storefrontKit';

/** 店身（兩側到哪裡、背面、女兒牆的頂、屋頂板）。 */
export const STORE = { half: 29.35, back: -38, top: 13.35, deck: 12.3 } as const;
/** 店招的燈箱：牆外凸出去多少、兩側往後走多長。 */
export const BAND = { low: 9.15, high: 13.35, front: 1.56, side: 0.6, long: 12 } as const;
/** 玻璃退到柱子後面，前面才有一道淺淺的簷廊。 */
export const GLASS_Z = -1.2;
export const SOFFIT_Y = 9.4;
/** 玻璃底下那道矮牆的頂；門楣；玻璃上那條三色帶的下緣與上緣。 */
export const SILL = 1.2;
export const DOOR_HEAD = 7.1;
export const STRIPE = [3.15, 3.42] as const;
/** 窗戶分上下兩排：底下的大片與上面的氣窗在這個高度接起來。 */
export const TRANSOM = 8.14;
/** 直的窗框：門的左邊、門、門的右邊。 */
export const LEFT_FRAMES = [-27.75, -21.55, -15.35, -9.15, -2.95, 4.05] as const;
export const DOOR_FRAMES = [4.05, 6.45, 8.85, 11.25, 13.65] as const;
export const RIGHT_FRAMES = [13.65, 18.95, 24.35] as const;

/** 平面圖上的一點，或一段範圍。 */
export type Spot = readonly [number, number];
const WHOLE: Spot = [0, 1];

/** 一片四邊形：四個角從左下逆時針；u、v 取貼圖的哪一段。 */
export function patch(corners: readonly [Point, Point, Point, Point], [u0, u1]: Spot = WHOLE, [v0, v1]: Spot = WHOLE): BufferGeometry {
  const [a, b, , d] = corners.map((corner) => new Vector3(...corner)) as [Vector3, Vector3, Vector3, Vector3];
  const normal = b.sub(a).cross(d.sub(a)).normalize().toArray();
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(corners.flat()), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array([...normal, ...normal, ...normal, ...normal]), 3));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array([u0, v0, u1, v0, u1, v1, u0, v1]), 2));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  return geometry;
}

/** 直立的一片：從它的正面看，由左 [x, z] 到右 [x, z]，高 y0 到 y1；lean 是上緣往後退多少。 */
export function upright([ax, az]: Spot, [bx, bz]: Spot, [y0, y1]: Spot, u: Spot = WHOLE, v: Spot = WHOLE, lean = 0): BufferGeometry {
  const long = Math.hypot(bx - ax, bz - az);
  const [backX, backZ] = [((bz - az) / long) * lean, ((ax - bx) / long) * lean];
  return patch([[ax, y0, az], [bx, y0, bz], [bx + backX, y1, bz + backZ], [ax + backX, y1, az + backZ]], u, v);
}

/** 一面牆在「自己朝 +Z、牆面在 z = 0」的座標裡做好，再轉到定位（turn：0 朝 +Z、PI/2 朝 +X）。 */
export function onWall(parts: Parts, turn: number, x: number, z: number, build: (side: Parts) => void): void {
  const side = createParts();
  build(side);
  addParts(parts, side, (piece) => piece.rotateY(turn).translate(x, 0, z));
}

/** 從 from 到 to 每隔差不多 step 一個，兩端都有。 */
export function evenly(from: number, to: number, step: number): number[] {
  const count = Math.max(1, Math.round((to - from) / step));
  return Array.from({ length: count + 1 }, (_, index) => from + ((to - from) * index) / count);
}
