// 「ひのでマート」店內各檔共用的：房間的範圍、東西分三疊放、把畫好的一層貨擺上架。
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { BufferGeometry } from 'three';
import type { VehicleDetail } from '../render/quality';
import { RAIL_FT, ROW_FT, type Row } from './hinodeMartGoods';
import { GLASS_Z, upright, type Spot } from './hinodeMartKit';
import { plain } from './interiorKit';
import type { SignFace } from './japanSigns';
import { block, only } from './partShapes';

export const ROOM = { left: -28.2, right: 28.2, front: GLASS_Z - 0.35, back: -26.5, ceiling: 9.7 } as const;

/** 還沒打光的東西、自己亮的東西、畫出來的東西。 */
export interface Room {
  readonly solid: BufferGeometry[];
  readonly lamps: BufferGeometry[];
  readonly faces: SignFace[];
  readonly detail: VehicleDetail;
}

/** 一層貨怎麼擺。 */
export interface Shelving {
  readonly glow: number;
  /** 這一層多高；不給 = 畫的時候的高度。 */
  readonly tall?: number;
  /** 從那一層的哪裡開始取（0–1），相鄰的才不會一樣。 */
  readonly from?: number;
  /** 上緣往後退多少（斜放的便當）。 */
  readonly lean?: number;
}

/** 一層貨：從正面看由左 a 到右 b（x、z），底在 y。價格牌那一條往前凸，層板的前緣才有厚度。 */
export function stock({ faces, solid }: Room, { paint, high, px }: Row, a: Spot, b: Spot, y: number, { glow, tall = high, from = 0, lean = 0 }: Shelving): void {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [dx, dz] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
  const at = (along: number, out: number): Spot => [a[0] + dx * along - dz * out, a[1] + dz * along + dx * out];
  const [rail, proud] = [RAIL_FT / high, 0.1];
  const lip = y + rail * tall;
  const pieces: BufferGeometry[] = [];
  for (let [along, u] = [0, from]; along < long - 0.01; ) {
    const step = Math.min(long - along, (1 - u) * ROW_FT);
    const span: Spot = [u, u + step / ROW_FT];
    pieces.push(
      upright(at(along, 0), at(along + step, 0), [lip, y + tall], span, [rail, 1], lean),
      upright(at(along, proud), at(along + step, proud), [y, lip], span, [0, rail]),
    );
    [along, u] = [along + step, 0];
  }
  faces.push({ size: [ROW_FT, high], shape: mergeGeometries(pieces), paint, glow, always: true, px });
  const corners = [at(0, 0), at(long, proud)] as const;
  const [xs, zs] = [corners.map(([x]) => x), corners.map(([, z]) => z)];
  solid.push(plain(only(block(Math.min(...xs), Math.max(...xs), lip - 0.02, lip, Math.min(...zs), Math.max(...zs), 0xdcdad2), 'up')));
}
