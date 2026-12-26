// 路緣石（curb）、溝緣（gutter）與人行道：把一個斷面沿著一條路線掃出來，不是用方塊拼的。
// 轉角是真的圓弧、前緣磨圓，伸縮縫跟著路線走，高度可以沿路變化（車道開口、無障礙坡道那裡降下去）。
// 單位是英尺。沿著路線前進，車道在右手邊、高的那一側（花圃、人行道）在左手邊。
import { BufferAttribute, BufferGeometry, Color, ShapeUtils, Vector2 } from 'three';
import type { PointFt } from '../sites/sitePlan';

/** 標準路緣：高 6 吋、頂寬 6 吋。 */
export const CURB_HEIGHT_FT = 0.5;
/** 車道開口與坡道底那裡，路緣降到幾乎與地面齊平。 */
export const CURB_FLUSH_FT = 0.02;
const CURB_WIDTH_FT = 0.5;
/** 路緣漆：紅 = 禁止停車（面向車道的那一側；貼著車格的維持素的水泥）、白 = 上下客、綠 = 限停 15 分鐘、藍 = 無障礙。 */
export const CURB_PAINTS = { red: 0x9c3531, white: 0xf2f0ea, green: 0x3f7a4e, blue: 0x2c5b9c } as const;
export type CurbPaint = keyof typeof CURB_PAINTS;

/** 路線上的一個點。 */
export interface CurbPoint {
  readonly x: number;
  readonly z: number;
  /** 在這裡轉彎的半徑；沒有轉彎的點不用給。0 = 直接折過去（花圃貼著人行道的直角）。 */
  readonly radius?: number;
  /** 這一點的路緣高度；兩點之間均勻變化。不給 = 標準高度。 */
  readonly height?: number;
}

/** 掃斷面用的一個截面：位置、指向高的那一側的單位向量、高度、明暗。 */
export interface CurbSample {
  readonly x: number;
  readonly z: number;
  readonly inX: number;
  readonly inZ: number;
  readonly height: number;
  /** 從起點沿路線走了多遠。 */
  readonly along: number;
  readonly shade: number;
}

export interface TraceOptions {
  /** 繞回起點的一圈。 */
  readonly closed?: boolean;
  /** 大約每隔多遠一道伸縮縫；不給 = 沒有縫。 */
  readonly jointFt?: number;
  /** 圓弧每一段最多轉幾度。 */
  readonly arcStepDeg?: number;
}

/** 斷面上的一點：離路緣正面多遠（往高的那一側為正）、高度 = y + rise × 這個截面的路緣高度。 */
export interface ProfilePoint {
  readonly inFt: number;
  readonly rise: number;
  readonly y?: number;
  readonly color: number;
}

const JOINT_HALF_WIDTH_FT = 0.035;
const JOINT_SHADE = 0.42;
/** 一段一段澆的水泥，深淺各差一點。 */
const POUR_SHADES = [1, 0.955, 1.025, 0.975, 1.035, 0.965, 1.01];
/** 轉的角度小於這個值就當成直線上的點。 */
const STRAIGHT_RAD = 1e-6;

/** 走到這一點的方向，與在這裡轉多少（弧度，正的往右）。端點只有一個方向，不轉。 */
function turnAt(before: CurbPoint | undefined, point: CurbPoint, after: CurbPoint | undefined): { start: number; turn: number } {
  const from = before ?? point;
  const to = after ?? point;
  const arrive = Math.atan2(point.z - from.z, point.x - from.x);
  const leave = Math.atan2(to.z - point.z, to.x - point.x);
  const start = before === undefined ? leave : arrive;
  const end = after === undefined ? arrive : leave;
  return { start, turn: Math.atan2(Math.sin(end - start), Math.cos(end - start)) };
}

/** 轉角磨圓：圓心在轉過去的那一側；圓弧切成小段，每一點帶著走的方向。 */
function roundOff({ x, z }: CurbPoint, radius: number, start: number, turn: number, stepDeg = 7.5): { readonly center: PointFt; readonly arc: readonly (PointFt & { readonly direction: number })[] } {
  const tangent = radius * Math.tan(Math.abs(turn) / 2);
  const side = Math.sign(turn);
  const center = {
    x: x - Math.cos(start) * tangent - Math.sin(start) * radius * side,
    z: z - Math.sin(start) * tangent + Math.cos(start) * radius * side,
  };
  const steps = Math.ceil(Math.abs(turn) / ((stepDeg * Math.PI) / 180) - 1e-9);
  const arc = Array.from({ length: steps + 1 }, (_, step) => {
    const direction = start + (turn * step) / steps;
    return { x: center.x + Math.sin(direction) * radius * side, z: center.z - Math.cos(direction) * radius * side, direction };
  });
  return { center, arc };
}

/** 磨圓的轉角後面高起來的那一塊：從 apex 到圓弧上每一點的扇形。外凸的 apex 是圓心，內凹的是沒磨圓時的角。 */
export interface RoundedCorner {
  readonly corner: CurbPoint;
  readonly apex: PointFt;
  readonly rim: readonly PointFt[];
}

/** 一條路線（不繞回起點的）上所有磨圓的轉角。 */
export function roundedCorners(points: readonly CurbPoint[]): RoundedCorner[] {
  return points.flatMap((corner, index) => {
    const { start, turn } = turnAt(points[index - 1], corner, points[index + 1]);
    const { radius = 0 } = corner;
    if (Math.abs(turn) < STRAIGHT_RAD || radius === 0) {
      return [];
    }
    const { center, arc } = roundOff(corner, radius, start, turn);
    // 高的那一側在左手邊，所以往左轉的是外凸。
    return [{ corner, apex: turn < 0 ? center : corner, rim: arc }];
  });
}

/** 把路線攤成一個個截面：直線只留兩端，轉角切成細的圓弧，再插進伸縮縫。 */
export function traceCurb(points: readonly CurbPoint[], options: TraceOptions = {}): CurbSample[] {
  const { closed = false, jointFt, arcStepDeg } = options;
  const line: Omit<CurbSample, 'along' | 'shade'>[] = [];
  const at = (index: number): CurbPoint | undefined =>
    closed ? points[(index + points.length) % points.length] : points[index];
  points.forEach((point, index) => {
    const height = point.height ?? CURB_HEIGHT_FT;
    const { start, turn } = turnAt(at(index - 1), point, at(index + 1));
    const push = (x: number, z: number, direction: number): void => {
      line.push({ x, z, inX: Math.sin(direction), inZ: -Math.cos(direction), height });
    };
    if (Math.abs(turn) < STRAIGHT_RAD) {
      push(point.x, point.z, start);
      return;
    }
    const { radius } = point;
    if (radius === undefined) {
      throw new Error(`路緣在 (${point.x}, ${point.z}) 轉彎，要給半徑`);
    }
    if (radius === 0) {
      // 斜接：方向取中間、長度放大，往內平移之後兩邊仍然平行。
      const middle = start + turn / 2;
      const stretch = 1 / Math.cos(turn / 2);
      line.push({ x: point.x, z: point.z, inX: Math.sin(middle) * stretch, inZ: -Math.cos(middle) * stretch, height });
      return;
    }
    for (const { x, z, direction } of roundOff(point, radius, start, turn, arcStepDeg).arc) {
      push(x, z, direction);
    }
  });
  const [first] = line;
  if (closed && first !== undefined) {
    line.push(first);
  }
  let along = 0;
  const samples = line.map((sample, index) => {
    const previous = line[index - 1] ?? sample;
    along += Math.hypot(sample.x - previous.x, sample.z - previous.z);
    return { ...sample, along, shade: 1 };
  });
  return jointFt === undefined ? samples : withJoints(samples, along, jointFt, closed);
}

/**
 * 伸縮縫：等分整條路線，每一道是一小段暗的截面；縫與縫之間各是一次澆的，深淺不同。
 * 縫的兩邊各有兩個重疊的截面，深淺直接換掉、不漸層：漸層的細條在遠處不到一個像素，多重取樣會外插成黑點與白點。
 */
function withJoints(samples: readonly CurbSample[], length: number, jointFt: number, closed: boolean): CurbSample[] {
  const count = Math.max(1, Math.round(length / jointFt));
  const shift = closed ? 0.5 : 0;
  const pour = (index: number): number => POUR_SHADES[((index % count) + count) % count % POUR_SHADES.length] ?? 1;
  const joints: CurbSample[] = [];
  for (let index = closed ? 0 : 1; index < count; index += 1) {
    const middle = ((index + shift) * length) / count;
    for (const [side, shade] of [[-1, pour(index - 1)], [-1, JOINT_SHADE], [1, JOINT_SHADE], [1, pour(index)]] as const) {
      joints.push({ ...sampleAt(samples, middle + side * JOINT_HALF_WIDTH_FT), shade });
    }
  }
  const poured = samples.map((sample) => ({ ...sample, shade: pour(Math.floor((sample.along / length) * count - shift)) }));
  return [...poured, ...joints].sort((a, b) => a.along - b.along);
}

/** 路線上某個距離的截面。 */
export function sampleAt(samples: readonly CurbSample[], along: number): CurbSample {
  const index = samples.findIndex((sample) => sample.along >= along);
  const to = samples[index === -1 ? samples.length - 1 : index];
  const from = samples[Math.max(0, (index === -1 ? samples.length : index) - 1)];
  if (from === undefined || to === undefined) {
    throw new Error('路線是空的');
  }
  const gap = to.along - from.along;
  const t = gap === 0 ? 0 : (along - from.along) / gap;
  const mix = (a: number, b: number): number => a + (b - a) * t;
  const inX = mix(from.inX, to.inX);
  const inZ = mix(from.inZ, to.inZ);
  const unit = Math.hypot(inX, inZ);
  return {
    x: mix(from.x, to.x),
    z: mix(from.z, to.z),
    inX: inX / unit,
    inZ: inZ / unit,
    height: mix(from.height, to.height),
    along,
    shade: 1,
  };
}

/** 路緣的高度跟著後面的人行道走：坡道轉折的地方（cutsX、cutsZ）各插一個截面，兩個截面之間均勻變化。 */
export function drapeCurb(
  samples: readonly CurbSample[],
  heightAt: (x: number, z: number) => number,
  cutsX: readonly number[],
  cutsZ: readonly number[],
): CurbSample[] {
  return samples.flatMap((from, index) => {
    const to = samples[index + 1] ?? from;
    const crossings = [...cutsX.map((at) => (at - from.x) / (to.x - from.x)), ...cutsZ.map((at) => (at - from.z) / (to.z - from.z))]
      .filter((t) => t > 1e-6 && t < 1 - 1e-6)
      .sort((a, b) => a - b)
      .map((t) => ({ ...sampleAt(samples, from.along + (to.along - from.along) * t), shade: from.shade }));
    return [from, ...crossings].map((sample) => ({ ...sample, height: heightAt(sample.x, sample.z) }));
  });
}

/** 路線往高的那一側平移 inFt 之後的點（花圃、人行道的鋪面從這裡開始）。 */
export function insetLine(samples: readonly CurbSample[], inFt: number): Vector2[] {
  return samples.map(({ x, z, inX, inZ }) => new Vector2(x + inX * inFt, z + inZ * inFt));
}

/**
 * 把斷面沿著截面掃成一片。斷面分成幾條：同一條裡面的轉折是平滑的（磨圓的前緣），條與條之間是銳利的邊。
 * 斷面從車道往高的那一側走。
 */
export function sweepProfile(samples: readonly CurbSample[], strips: readonly (readonly ProfilePoint[])[]): BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const paint = new Color();
  for (const strip of strips) {
    const first = positions.length / 3;
    samples.forEach((sample, ring) => {
      const points = strip.map(({ inFt, rise, y = 0 }) => ({ u: inFt, v: y + rise * sample.height }));
      strip.forEach(({ inFt, color }, index) => {
        const here = points[index] ?? { u: 0, v: 0 };
        const before = points[index - 1] ?? here;
        const after = points[index + 1] ?? here;
        // 相鄰兩段的法線相加：(−dv, du) 朝車道與朝上。
        let normalIn = 0;
        let normalUp = 0;
        for (const [a, b] of [[before, here], [here, after]] as const) {
          const length = Math.hypot(b.u - a.u, b.v - a.v);
          if (length > 0) {
            normalIn -= (b.v - a.v) / length;
            normalUp += (b.u - a.u) / length;
          }
        }
        const unit = Math.hypot(normalIn, normalUp) || 1;
        positions.push(sample.x + sample.inX * here.u, here.v, sample.z + sample.inZ * here.u);
        normals.push((sample.inX * normalIn) / unit, normalUp / unit, (sample.inZ * normalIn) / unit);
        paint.setHex(color).multiplyScalar(sample.shade);
        colors.push(paint.r, paint.g, paint.b);
        uvs.push(sample.along, inFt);
        if (ring + 1 < samples.length && index + 1 < strip.length) {
          const a = first + ring * strip.length + index;
          const b = a + strip.length;
          indices.push(a, b, a + 1, b, b + 1, a + 1);
        }
      });
    });
  }
  return meshOf(positions, normals, colors, uvs, indices);
}

/** 填滿一圈路線的內側：平的一片，朝上。 */
export function fillOutline(outline: readonly Vector2[], y: number, color: number): BufferGeometry {
  // 去掉重複的點（繞回起點的那一點、伸縮縫旁邊太近的點），三角化才不會有退化的三角形。
  const points = outline.filter((point, index) => {
    const previous = outline[(index + outline.length - 1) % outline.length];
    return previous === undefined || point.distanceTo(previous) > 1e-4;
  });
  const { r, g, b } = new Color(color);
  // 三角化的結果固定是同一個方向；地面座標的 z 朝南，反過來才朝上。
  const indices = ShapeUtils.triangulateShape(points, []).flatMap(([a = 0, second = 0, c = 0]) => [a, c, second]);
  return meshOf(
    points.flatMap(({ x, y: z }) => [x, y, z]),
    points.flatMap(() => [0, 1, 0]),
    points.flatMap(() => [r, g, b]),
    points.flatMap(({ x, y: z }) => [x, z]),
    indices,
  );
}

function meshOf(
  positions: readonly number[],
  normals: readonly number[],
  colors: readonly number[],
  uvs: readonly number[],
  indices: number[],
): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(normals), 3));
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2));
  geometry.setIndex(indices);
  return geometry;
}

/** 路緣的斷面：微微往後傾的正面、磨圓的前緣、平的頂面、埋進土裡的背面。背面兩小條各自是平的（法線不漸變，理由同伸縮縫）。 */
export function curbProfile(color: number): ProfilePoint[][] {
  const nose = Array.from({ length: 5 }, (_, index) => {
    const angle = (index / 4) * (Math.PI / 2);
    return { inFt: 0.15 - 0.1 * Math.cos(angle), rise: 0.8 + 0.2 * Math.sin(angle), color };
  });
  return [
    [
      { inFt: 0, rise: 0, color },
      ...nose,
      { inFt: 0.3, rise: 1, color },
      { inFt: CURB_WIDTH_FT - 0.05, rise: 1, color },
    ],
    [
      { inFt: CURB_WIDTH_FT - 0.05, rise: 1, color },
      { inFt: CURB_WIDTH_FT - 0.01, rise: 0.94, color },
    ],
    [
      { inFt: CURB_WIDTH_FT - 0.01, rise: 0.94, color },
      { inFt: CURB_WIDTH_FT, rise: 0.4, color },
    ],
  ];
}
