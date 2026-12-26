// 基地的鋪面與漆：有接縫、高度可以變化的水泥，以及貼在地上的漆條。單位是英尺，北是 −Z。
import { BufferGeometry, Color, Float32BufferAttribute } from 'three';
import type { LineFt, RectFt } from '../sites/sitePlan';
import { CURB_HEIGHT_FT, sweepProfile, traceCurb } from './curbs';

export const CONCRETE = 0xbdb6a7;
export const CONCRETE_GUTTER = 0xb0a99a;
export const FLOW_LINE = 0x8d8679;
const JOINT = 0x6d675c;

/** 貼在柏油上的水泥（溝緣、V 溝）比柏油高一點點；漆再高一點。 */
export const SLAB_LIFT_FT = 0.008;
const PAINT_LIFT_FT = 0.02;

export interface PaveOptions {
  readonly heightAt?: (x: number, z: number) => number;
  /** 縫的間距；釘在世界座標的整數倍上，相鄰兩塊鋪面的縫才對得起來。不給 = 這個方向沒有縫。 */
  readonly jointX?: number | undefined;
  readonly jointZ?: number | undefined;
  /** 高度轉折的地方。 */
  readonly breaksX?: readonly number[];
  readonly breaksZ?: readonly number[];
  readonly color?: number | undefined;
  /** 四周垂直的側面，往下到地面：旁邊的花圃比鋪面低，看得到水泥的厚度。 */
  readonly skirt?: boolean;
  /** 空著不鋪的地方（樹穴）。 */
  readonly holes?: readonly RectFt[];
}

const JOINT_HALF_FT = 0.035;

/** 一個方向的切點，與每一段是不是縫、是第幾塊。 */
function cuts(from: number, to: number, joint: number | undefined, breaks: readonly number[]): { at: number; seam: boolean; slab: number }[] {
  const edges = [{ at: from, seam: false }];
  if (joint !== undefined) {
    for (let at = Math.ceil((from + 0.2) / joint) * joint; at < to - 0.2; at += joint) {
      edges.push({ at: at - JOINT_HALF_FT, seam: true }, { at: at + JOINT_HALF_FT, seam: false });
    }
  }
  const inSeam = (at: number): boolean => edges.some((edge, index) => edge.seam && at >= edge.at && at <= (edges[index + 1]?.at ?? at));
  const extra = [...new Set(breaks)].filter((at) => at > from && at < to && !inSeam(at)).map((at) => ({ at, seam: false }));
  const slabOf = (at: number): number => Math.floor((at + JOINT_HALF_FT * 1.5) / (joint ?? 1e9));
  return [...edges, ...extra, { at: to, seam: false }].sort((a, b) => a.at - b.at).map((cut) => ({ ...cut, slab: slabOf(cut.at) }));
}

/** 一片鋪面：縫是暗的細條，每一塊水泥的深淺差一點。 */
export function pave([x0, z0, x1, z1]: RectFt, options: PaveOptions = {}): BufferGeometry {
  const { heightAt = () => CURB_HEIGHT_FT, jointX, jointZ, breaksX = [], breaksZ = [], color = CONCRETE, skirt = false, holes = [] } = options;
  const xs = cuts(x0, x1, jointX, [...breaksX, ...holes.flatMap(([west, , east]) => [west, east])]);
  const zs = cuts(z0, z1, jointZ, [...breaksZ, ...holes.flatMap(([, north, , south]) => [north, south])]);
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const seam = new Color(JOINT);
  const slab = new Color();
  /** 四個角：從外面看是左上、右上、左下、右下。 */
  const quad = (corners: readonly (readonly [number, number, number])[], normal: readonly [number, number, number], paint: Color): void => {
    const first = positions.length / 3;
    for (const corner of corners) {
      positions.push(...corner);
      normals.push(...normal);
      colors.push(paint.r, paint.g, paint.b);
    }
    indices.push(first, first + 2, first + 1, first + 1, first + 2, first + 3);
  };
  xs.slice(0, -1).forEach((left, column) => {
    zs.slice(0, -1).forEach((top, row) => {
      const right = xs[column + 1]?.at ?? left.at;
      const bottom = zs[row + 1]?.at ?? top.at;
      const [x, z] = [(left.at + right) / 2, (top.at + bottom) / 2];
      if (holes.some(([west, north, east, south]) => x > west && x < east && z > north && z < south)) {
        return;
      }
      const y = [heightAt(left.at, top.at), heightAt(right, top.at), heightAt(left.at, bottom), heightAt(right, bottom)] as const;
      const slopeX = (y[1] - y[0] + y[3] - y[2]) / 2 / (right - left.at);
      const slopeZ = (y[2] - y[0] + y[3] - y[1]) / 2 / (bottom - top.at);
      const unit = Math.hypot(slopeX, 1, slopeZ);
      const tone = 1 + 0.1 * (Math.abs(Math.sin(left.slab * 12.9898 + top.slab * 78.233) * 43758.5453) % 1 - 0.5);
      const paint = left.seam || top.seam ? seam : slab.setHex(color).multiplyScalar(tone);
      quad(
        [[left.at, y[0], top.at], [right, y[1], top.at], [left.at, y[2], bottom], [right, y[3], bottom]],
        [-slopeX / unit, 1 / unit, -slopeZ / unit],
        paint,
      );
    });
  });
  if (skirt) {
    const side = (ax: number, az: number, bx: number, bz: number, normalX: number, normalZ: number): void =>
      quad([[ax, heightAt(ax, az), az], [bx, heightAt(bx, bz), bz], [ax, 0, az], [bx, 0, bz]], [normalX, 0, normalZ], slab.setHex(color));
    xs.slice(0, -1).forEach(({ at }, index) => {
      const next = xs[index + 1]?.at ?? at;
      side(next, z0, at, z0, 0, -1);
      side(at, z1, next, z1, 0, 1);
    });
    zs.slice(0, -1).forEach(({ at }, index) => {
      const next = zs[index + 1]?.at ?? at;
      side(x0, at, x0, next, -1, 0);
      side(x1, next, x1, at, 1, 0);
    });
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  return geometry;
}

/** 一條平貼地面的漆：從一點到另一點，寬 width。 */
export function paintStripe([x0, z0, x1, z1]: LineFt, width: number, color: number): BufferGeometry {
  const edge = { rise: 0, y: PAINT_LIFT_FT, color };
  return sweepProfile(traceCurb([{ x: x0, z: z0 }, { x: x1, z: z1 }]), [
    [{ inFt: -width / 2, ...edge }, { inFt: width / 2, ...edge }],
  ]).deleteAttribute('uv');
}

export const PAINT_COLORS = { white: 0xe6e3d8, blue: 0x2f62a8, yellow: 0xd9a531 } as const;
