// 高架匝道的橋墩（restRamps.ts）：最低的那條是方柱與 T 形的柱頭，中間那條是包了鋼板的圓柱，主線每隔兩座是一座門形的。
// 柱頭上有支承、檢修平台的欄杆；洩水管沿著柱子下來，方柱上有帶護圈的爬梯，柱頭下面有照著樑底的燈。單位是公尺。
import { CylinderGeometry, Vector3, type BufferGeometry } from 'three';
import type { Wear } from '../materials/nightConcrete';
import type { VehicleDetail } from '../render/quality';
import { glowing } from './interiorKit';
import { tinted } from './lotProps';
import { bar, block, only, polygons, prism, shade } from './partShapes';
import { placeAt, solid, type RampParts } from './restRampKit';
import { pierGlow, pierLightAt, scaled } from './restRampLight';
import { RAMPS, type Ramp } from './restRampLines';
import { pipe } from './tubes';

const [CONCRETE, JACKET, STEEL, PIPE] = [0xa8a59b, 0xb9bdb8, 0x8d9296, 0x8a8f90] as const;
/** 柱子每澆 3 公尺一道橫線。 */
const COLUMN: Wear = [0, 0.8, 3];
/** 支承多高。 */
const BEARING = 0.3;

/** 直立的一片（x、y 的輪廓），前後各厚 half。 */
const upright = (outline: readonly (readonly [x: number, y: number])[], half: number, color: number): BufferGeometry =>
  prism(outline.map(([x, y]) => [x, -y] as const), -half, half, color).rotateX(Math.PI / 2);

/** 削了角的方柱；手機上是方的。 */
function squareColumn(x: number, wide: number, deep: number, top: number, detail: VehicleDetail): BufferGeometry {
  const [w, d, cut] = [wide / 2, deep / 2, 0.16];
  const corners = detail === 'high'
    ? [[w - cut, d], [w, d - cut], [w, cut - d], [w - cut, -d], [cut - w, -d], [-w, cut - d], [-w, d - cut], [cut - w, d]] as const
    : [[w, d], [w, -d], [-w, -d], [-w, d]] as const;
  return solid(prism(corners.map(([px, pz]) => [x + px, pz] as const), 0, top, CONCRETE), COLUMN);
}

/** 圓柱：貼圖座標是沿著圓周走了多遠。 */
function roundColumn(x: number, radius: number, y0: number, y1: number, color: number, wear: Wear, sides: number): BufferGeometry {
  const high = y1 - y0;
  const geometry = solid(tinted(new CylinderGeometry(radius, radius, high, sides, 1, true), color), wear);
  const uv = geometry.getAttribute('uv');
  const angle = new CylinderGeometry(radius, radius, high, sides, 1, true).getAttribute('uv');
  for (let index = 0; index < uv.count; index += 1) {
    uv.setX(index, angle.getX(index) * 2 * Math.PI * radius);
  }
  return geometry.translate(x, y0 + high / 2, 0);
}

interface Pier {
  readonly ramp: Ramp;
  readonly s: number;
  readonly detail: VehicleDetail;
  /** 柱頭的頂。 */
  readonly top: number;
}

/** T 形：方柱上兩邊伸出去、往外收薄的柱頭。 */
function hammerhead({ ramp: { half }, top, detail }: Pier, size: number): BufferGeometry[] {
  const reach = 3.3 * (half / 5.2);
  const under = top - 1.6 * size;
  return [
    squareColumn(0, 2 * size, 1.7 * size, under + 0.05, detail),
    solid(upright([[-reach, top], [reach, top], [reach, top - 0.75 * size], [size, under], [-size, under], [-reach, top - 0.75 * size]], 0.95 * size, CONCRETE), [0, 0.8, 0]),
  ];
}

/** 圓柱：下半截包著耐震補強的鋼板（手機上不畫），上面是往外張開的柱頭。 */
function roundPier({ top, detail }: Pier): BufferGeometry[] {
  const jacket = top * 0.62;
  return [
    ...(detail === 'high'
      ? [roundColumn(0, 1.1, jacket, top - 1.8, CONCRETE, COLUMN, 20), roundColumn(0, 1.16, 0, jacket, JACKET, [1.2, 0.5, 2.4], 20)]
      : [roundColumn(0, 1.1, 0, top - 1.8, CONCRETE, COLUMN, 8)]),
    solid(upright([[-2.8, top], [2.8, top], [2.8, top - 0.65], [1.05, top - 2.1], [-1.05, top - 2.1], [-2.8, top - 0.65]], 1.05, CONCRETE), [0, 0.8, 0]),
  ];
}

/** 門形：兩根柱子架一根大樑。 */
const portal = ({ top, detail }: Pier): BufferGeometry[] => [
  ...[-8, 8].map((x) => squareColumn(x, 1.9, 1.9, top - 1.9, detail)),
  solid(block(-9.2, 9.2, top - 2, top, -1.05, 1.05, CONCRETE), [6, 0.8, 0]),
];

/** 柱頭上的檢修平台：一圈欄杆。 */
function platform({ ramp: { half }, top }: Pier): BufferGeometry[] {
  const [x, z] = [3.2 * (half / 5.2), 0.9];
  const rail = (from: readonly [number, number], to: readonly [number, number]): BufferGeometry[] =>
    [0.55, 1.05].map((up) => bar([from[0], top + up, from[1]], [to[0], top + up, to[1]], 0.05, STEEL));
  return [
    ...[[x, z], [x, -z], [1.7, z], [1.7, -z]].map(([px = 0, pz = 0]) => only(block(px - 0.03, px + 0.03, top, top + 1.08, pz - 0.03, pz + 0.03, STEEL), 'right', 'front', 'back')),
    ...rail([1.7, z], [x, z]),
    ...rail([x, z], [x, -z]),
    ...rail([x, -z], [1.7, -z]),
  ].map((piece) => solid(piece));
}

/** 方柱右面的爬梯：兩根直桿、一階一階的橫桿，2.4 公尺以上有護圈。 */
function ladder({ top }: Pier): BufferGeometry[] {
  const [x, foot, head] = [1.14, 1.6, top - 1.3];
  const strip = (y0: number, y1: number, z0: number, z1: number, out = x): BufferGeometry => only(block(out - 0.03, out, y0, y1, z0, z1, STEEL), 'right');
  const pieces = [strip(foot, head, -0.26, -0.2), strip(foot, head, 0.2, 0.26)];
  for (let y = foot + 0.3; y < head; y += 0.5) {
    pieces.push(strip(y, y + 0.04, -0.2, 0.2));
  }
  for (let y = foot + 1; y < head; y += 1.1) {
    pieces.push(strip(y, y + 0.06, -0.36, 0.36, x + 0.66), ...[-0.36, 0.33].map((z) => only(block(x, x + 0.66, y, y + 0.06, z, z + 0.03, STEEL), 'front', 'back')));
  }
  return [...pieces, strip(foot + 1, head, -0.03, 0.03, x + 0.67)].map((piece) => solid(piece));
}

/** 洩水管：從護欄腳下的集水井出來，斜著接到柱子，一路到地上。 */
function drain({ ramp: { half, deep }, top }: Pier, side: number): BufferGeometry[] {
  const [out, z] = [half - 0.75, 1.35];
  const soffit = top + BEARING + deep;
  return [
    solid(block(out - 0.22, out + 0.22, soffit - 0.75, soffit - 0.3, z - 0.22, z + 0.22, PIPE)),
    solid(pipe([[out, soffit - 0.7, z], [out, soffit - 1.5, z], [side + 0.12, top - 2.1, z * 0.6], [side + 0.12, 0.4, z * 0.6]], 0.1, PIPE, 5, 'open')),
  ];
}

function pier(parts: RampParts, ramp: Ramp, s: number, index: number, detail: VehicleDetail): void {
  const { at: { x, y, z } } = ramp.stationAt(s);
  const it: Pier = { ramp, s, detail, top: y - ramp.deep - BEARING };
  const near = detail === 'high' && Math.hypot(x, z) < 125;
  const shape = ramp === RAMPS.near ? 'square' : ramp === RAMPS.middle ? 'round' : ramp.portals?.includes(s) === true ? 'portal' : 'large';
  const pieces = shape === 'round' ? roundPier(it) : shape === 'portal' ? portal(it) : hammerhead(it, shape === 'large' ? 1.25 : 1);
  // 支承：樑坐在上面，跟著橫坡一高一低。
  for (const a of [-1.55, 1.55]) {
    const under = ramp.point(s, a, -ramp.deep).y;
    pieces.push(solid(only(block(a - 0.35, a + 0.35, it.top - 0.02, under + 0.06, -0.35, 0.35, 0x4d5154), 'right', ...(near ? ['front', 'back'] as const : []))));
  }
  if (it.top > 3 && shape !== 'portal') {
    pieces.push(solid(only(block(-1.9, 1.9, 0, 0.45, -1.8, 1.8, shade(CONCRETE, 0.8)), 'right', 'left', 'up', 'front', 'back')));
  }
  if (near && shape !== 'portal') {
    pieces.push(...drain(it, shape === 'round' ? 1.16 : 1));
    if (shape !== 'round') {
      pieces.push(...platform(it));
    }
    if (shape === 'square' && index % 2 === 1) {
      pieces.push(...ladder(it));
    }
  }
  const place = placeAt(ramp, s, 0, true);
  parts.under.push(...pieces.map((piece) => piece.applyMatrix4(place)));

  const lamp = pierLightAt(ramp, s);
  const face = glowing(only(block(-0.28, 0.28, -0.07, 0.05, -0.18, 0.18, 0), 'right', 'down', ...(near ? ['front', 'back'] as const : [])), scaled(pierGlow(lamp), 6));
  parts.glow.push(solid(face).applyMatrix4(place.clone().setPosition(lamp)));
}

/** 引道：橋台的正面，後面兩道越來越矮的擋土牆，中間填土。 */
function approach(parts: RampParts, ramp: Ramp, from: number): void {
  const [, to] = ramp.reach;
  const a = ramp.half - 0.06;
  const ground = ({ x, z }: Vector3): Vector3 => new Vector3(x, -0.2, z);
  const wall = (ends: readonly [Vector3, Vector3], inside: Vector3): void => {
    parts.under.push(solid(polygons([[ground(ends[0]), ground(ends[1]), ends[1], ends[0]]], CONCRETE, inside), [5, 0.8, 0]));
  };
  wall([ramp.point(from, -a, -ramp.deep), ramp.point(from, a, -ramp.deep)], ramp.point(from + 5, 0, -2));
  const steps = Math.ceil((to - from) / 13);
  for (let step = 0; step < steps; step += 1) {
    const [s, next] = [from + ((to - from) * step) / steps, from + ((to - from) * (step + 1)) / steps];
    for (const side of [-a, a]) {
      wall([ramp.point(s, side, 0), ramp.point(next, side, 0)], ramp.point((s + next) / 2, 0, 0));
    }
  }
}

export function piers(parts: RampParts, detail: VehicleDetail): void {
  for (const ramp of Object.values(RAMPS)) {
    ramp.piers.forEach((s, index) => pier(parts, ramp, s, index, detail));
    if (ramp.abutment !== undefined) {
      approach(parts, ramp, ramp.abutment);
    }
  }
}
