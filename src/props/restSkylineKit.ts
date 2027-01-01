// 休息站天邊的港灣（restSkyline.ts）共用的小工具。單位是公尺，關卡的座標：x 往東、z 往南；方位 0 = 北、90 = 東。
// 每一片都先標好是哪一種表面（materials/harbourNight.ts）再放進 solid；燈與光暈放進 lights（materials 用 airfieldNight.ts 的）。
import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, Vector3 } from 'three';
import { HARBOUR, harboured, ROAD, ROOM_SIZE, type Uplight } from '../materials/harbourNight';
import type { VehicleDetail } from '../render/quality';
import { glint, VEIL, veil } from './airfieldKit';
import type { Rgb } from './interiorKit';
import { bar, type Point } from './partShapes';

export interface Skyline {
  readonly solid: BufferGeometry[];
  readonly lights: BufferGeometry[];
  readonly detail: VehicleDetail;
}
export type Spot = readonly [x: number, z: number];

/** 停車場中心往某個方位、多遠的地方。 */
export const toward = (bearingDeg: number, far: number): Spot => {
  const angle = (bearingDeg * Math.PI) / 180;
  return [far * Math.sin(angle), -far * Math.cos(angle)];
};
/** 從 [x, z] 出發，往 turnDeg 走 ahead、再往它的右邊走 side。 */
export const step = ([x, z]: Spot, turnDeg: number, ahead: number, side = 0): Spot => {
  const [aheadX, aheadZ] = toward(turnDeg, ahead);
  const [sideX, sideZ] = toward(turnDeg + 90, side);
  return [x + aheadX + sideX, z + aheadZ + sideZ];
};

/** 一片四邊形，從左下角逆時針；貼圖座標是公尺，width 是橫的多長，下緣比牆腳高 foot。 */
export function sheet(corners: readonly [Point, Point, Point, Point], color: number, width: number, foot = 0): BufferGeometry {
  const [a, b, , d] = corners.map((corner) => new Vector3(...corner)) as [Vector3, Vector3, Vector3, Vector3];
  const normal = b.clone().sub(a).cross(d.clone().sub(a)).normalize();
  const high = d.distanceTo(a);
  const geometry = new BufferGeometry();
  const fill = (name: string, size: number, values: readonly number[]): unknown => geometry.setAttribute(name, new BufferAttribute(new Float32Array(values), size));
  fill('position', 3, corners.flat());
  fill('normal', 3, corners.flatMap(() => normal.toArray()));
  fill('uv', 2, [0, foot, width, foot, width, foot + high, 0, foot + high]);
  fill('color', 3, corners.flatMap(() => new Color(color).toArray()));
  return geometry.setIndex([0, 1, 2, 0, 2, 3]);
}
/** 直立的牆：看的人的左邊是 a、右邊是 b。 */
export const wall = ([ax, az]: Spot, [bx, bz]: Spot, bottom: number, top: number, color: number, foot = 0): BufferGeometry =>
  sheet([[ax, bottom, az], [bx, bottom, bz], [bx, top, bz], [ax, top, az]], color, Math.hypot(bx - ax, bz - az), foot);
/** 平的一片：從上面看逆時針。 */
export const slab = (corners: readonly [Spot, Spot, Spot, Spot], y: number, color: number): BufferGeometry => {
  const at = corners.map(([x, z]): Point => [x, y, z]) as unknown as readonly [Point, Point, Point, Point];
  return sheet(at, color, 1);
};

/** 一個箱子的四面牆與頂：中心、往 turnDeg 那個方向多長、橫著多寬。foot 是貼圖座標從哪裡開始量（0 = 箱子自己的底）。 */
export function crate(at: Spot, turnDeg: number, [long, wide]: readonly [number, number], [bottom, top]: readonly [number, number], color: number, foot = 0): BufferGeometry[] {
  const corner = (ahead: number, side: number): Spot => step(at, turnDeg, (ahead * long) / 2, (side * wide) / 2);
  const [fl, fr, br, bl] = [corner(1, -1), corner(1, 1), corner(-1, 1), corner(-1, -1)];
  const side = (left: Spot, right: Spot): BufferGeometry => wall(left, right, bottom, top, color, foot);
  return [side(fr, fl), side(br, fr), side(bl, br), side(fl, bl), slab([bl, br, fr, fl], top, color)];
}

/** 一棟大樓：長邊幾格窗、短邊幾格窗、幾層；長邊的走向是 turnDeg。回傳它多高。 */
export interface House {
  readonly at: Spot;
  readonly turnDeg: number;
  readonly size: readonly [long: number, short: number, floors: number];
  /** 長邊、短邊的窗怎麼排（ROOMS）。 */
  readonly styles: readonly [long: number, short: number];
  readonly color: number;
  readonly seed: number;
}
export function house({ solid }: Skyline, { at, turnDeg, size: [long, short, floors], styles, color, seed }: House, uplight: Uplight): number {
  const [wide, storey] = ROOM_SIZE[styles[0]] ?? [1, 1];
  const [deepBay] = ROOM_SIZE[styles[1]] ?? [1, 1];
  const top = floors * storey;
  for (const [index, piece] of crate(at, turnDeg, [long * wide, short * deepBay], [0, top], color).entries()) {
    solid.push(harboured(piece, index === 4 ? HARBOUR.paint : HARBOUR.rooms, uplight, styles[index % 2 === 0 ? 1 : 0], seed + index));
  }
  return top;
}

/** 一根方的鋼樑（吊車、管架、橋墩）：只有四面，兩頭不封。 */
export function beam(from: Point, to: Point, thick: number, color: number, uplight: Uplight): BufferGeometry {
  const geometry = bar(from, to, thick, color);
  return harboured(geometry.setIndex(Array.from(geometry.getIndex()?.array ?? []).slice(0, 24)), HARBOUR.paint, uplight);
}

/** 繩索與遠處的細桿：一條永遠面朝停車場的細長片。 */
export function ribbon(from: Point, to: Point, wide: number, color: number, uplight: Uplight | ((y: number) => Uplight)): BufferGeometry {
  const [a, b] = [new Vector3(...from), new Vector3(...to)];
  const across = b.clone().sub(a).cross(a.clone().add(b).setY(0)).setLength(wide / 2);
  const edge = (end: Vector3, side: 1 | -1): Point => end.clone().addScaledVector(across, side).toArray();
  return harboured(sheet([edge(a, -1), edge(b, -1), edge(b, 1), edge(a, 1)], color, 1), HARBOUR.paint, uplight);
}

/** 一盞燈：多大（公尺）。 */
export const lamp = ({ lights }: Skyline, at: Point, size: number, color: Rgb): void => {
  lights.push(glint(at, size * 3.28084, color));
};
/** 照在地上的一圈光。 */
export const pool = ({ lights }: Skyline, [x, z]: Spot, radius: number, color: Rgb, y = 0.25): void => {
  const [west, east, north, south] = [x - radius, x + radius, z - radius, z + radius];
  lights.push(veil([[west, y, south], [east, y, south], [east, y, north], [west, y, north]], [[-1, -1], [1, -1], [1, 1], [-1, 1]], color, VEIL.glow));
};

/** 一條路：照著一串點走，兩旁各留一段草，右邊每隔 pitch 公尺一盞路燈（光畫在 materials/harbourNight.ts）。 */
export function road(city: Skyline, points: readonly Spot[], pitch: number, color: Rgb): void {
  const verge = 9;
  const curve = new CatmullRomCurve3(points.map(([x, z]) => new Vector3(x, 0.14, z)), false, 'centripetal');
  const long = curve.getLength();
  const at = (s: number, side: number): Point => {
    const ahead = curve.getTangentAt(s / long);
    const middle = curve.getPointAt(s / long);
    return [middle.x - ahead.z * side, middle.y, middle.z + ahead.x * side];
  };
  const cuts = Math.ceil(long / 14);
  for (let cut = 0; cut < cuts; cut += 1) {
    const [s, next] = [(long * cut) / cuts, (long * (cut + 1)) / cuts];
    const piece = sheet([at(s, -verge), at(s, verge), at(next, verge), at(next, -verge)], 0x2c3422, 1);
    piece.setAttribute('uv', new BufferAttribute(new Float32Array([s, -verge, s, verge, next, verge, next, -verge]), 2));
    city.solid.push(harboured(piece, HARBOUR.road, [...color, 0.01], pitch));
  }
  for (let s = pitch / 2; s < long; s += pitch) {
    const [foot, head] = [at(s, ROAD.lamp), at(s, ROAD.lamp - 1.8)];
    city.solid.push(ribbon(foot, [foot[0], ROAD.high, foot[2]], 0.2, 0x9a9ea2, [0.5, 0.5, 0.48, 1e5]));
    lamp(city, [head[0], ROAD.high, head[2]], 0.38, times(color, 2.6));
  }
}

/** 屋頂上的東西：只有底下城市的一點光。 */
export const WALL_LIGHT: Uplight = [0.03, 0.026, 0.022, 1e5];
/** 燈的顏色。 */
export const [WHITE, WARM, SODIUM, RED]: readonly [Rgb, Rgb, Rgb, Rgb] = [[0.8, 0.94, 1.1], [1.1, 0.88, 0.58], [1.2, 0.6, 0.2], [2.4, 0.12, 0.06]];
export const times = ([red, green, blue]: Rgb, k: number): Rgb => [red * k, green * k, blue * k];

/** 鏡頭會到的地方：停車場上空的一個箱子。從裡面哪裡都看不到的背面不要。 */
const EYES = [-34, 34].flatMap((x) => [-46, 46].flatMap((z) => [1, 34].map((y) => new Vector3(x, y, z))));
export function facing(geometry: BufferGeometry): BufferGeometry {
  const positions = geometry.getAttribute('position');
  const index = Array.from(geometry.getIndex()?.array ?? []);
  const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
  const kept: number[] = [];
  for (let first = 0; first < index.length; first += 3) {
    const corners = index.slice(first, first + 3) as [number, number, number];
    a.fromBufferAttribute(positions, corners[0]);
    b.fromBufferAttribute(positions, corners[1]).sub(a);
    c.fromBufferAttribute(positions, corners[2]).sub(a);
    const normal = b.cross(c);
    if (EYES.some((eye) => c.copy(eye).sub(a).dot(normal) > 0)) {
      kept.push(...corners);
    }
  }
  return geometry.setIndex(kept);
}
