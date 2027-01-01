// 高架匝道（restRamps.ts）的零件怎麼分、怎麼擺。單位是公尺；零件在自己的座標裡做好：x 往右、−z 往前（行車方向）、y 往上。
import { Matrix4, type BufferGeometry } from 'three';
import { SMOOTH, weathered, type Wear } from '../materials/nightConcrete';
import type { Ramp } from './restRampLines';

/** 一籃零件：under 是從下面照的（樑底、橋墩）、over 是匝道的路燈照的、glow 自己發光、clear 是半透明的板子。 */
export interface RampParts {
  readonly under: BufferGeometry[];
  readonly over: BufferGeometry[];
  readonly glow: BufferGeometry[];
  readonly clear: BufferGeometry[];
}

/** 一般的零件配上水泥的貼圖座標：直的面是橫著多遠、離頂端多遠；平的面是平面的座標。 */
export function solid(geometry: BufferGeometry, wear: Wear = SMOOTH): BufferGeometry {
  geometry.computeBoundingBox();
  const top = geometry.boundingBox?.max.y ?? 0;
  const [positions, normals, uvs] = [geometry.getAttribute('position'), geometry.getAttribute('normal'), geometry.getAttribute('uv')];
  for (let index = 0; index < positions.count; index += 1) {
    const [x, y, z] = [positions.getX(index), positions.getY(index), positions.getZ(index)];
    if (Math.abs(normals.getY(index)) > 0.7) {
      uvs.setXY(index, x, z);
    } else {
      uvs.setXY(index, Math.abs(normals.getX(index)) > Math.abs(normals.getZ(index)) ? z : x, top - y);
    }
  }
  return weathered(geometry, wear);
}

/** 走了 s、離中線往右 a 的地方：路面上，或（ground）正下方的地上。零件轉到行車方向。 */
export function placeAt(ramp: Ramp, s: number, a = 0, ground = false): Matrix4 {
  const { x, y, z } = ramp.point(s, a, 0);
  return new Matrix4().makeRotationY(-ramp.stationAt(s).heading).setPosition(x, ground ? 0 : y, z);
}
