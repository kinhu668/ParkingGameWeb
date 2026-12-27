// 3-1 街上的防火梯：近看的用後巷那一座（fireEscape.ts，一根一根的鐵條）；低細節只留看得出來的輪廓。
import { Vector3 } from 'three';
import type { VehicleDetail } from '../render/quality';
import { fireEscape } from './fireEscape';
import type { Shop } from './nightNorthKit';
import { bar, block, only, polygons } from './partShapes';
import { quad, spread } from './plazaStores';

type Landing = readonly [x0: number, x1: number, y: number];

interface Escape {
  readonly lower: Landing;
  readonly upper: Landing;
  readonly roofY: number;
  /** 鐵條多密：離街遠的那一座用疏的。 */
  readonly bars: VehicleDetail;
  /** 除了正面，還會從哪一頭看過來。 */
  readonly from: -1 | 1;
}

/** 牆面在 z = 0 的防火梯。 */
export function escape({ parts, low }: Shop, { lower, upper, roofY, bars, from }: Escape): void {
  if (!low) {
    fireEscape(parts, lower, upper, roofY, bars);
    return;
  }
  const [iron, out, inner, outer] = [0x4b4744, 3.65, 1.3, 3.3];
  /** 一根直的鐵條只有一片：斜 45°，從正面與從街的那一頭看都有寬度。 */
  const rod = (x: number, z: number, y0: number, y1: number): Vector3[] => ([[-0.06, y0], [0.06, y0], [0.06, y1], [-0.06, y1]] as const).map(([d, y]) => new Vector3(x + d, y, z - from * d));
  const flat: Vector3[][] = [];
  for (const [x0, x1, y] of [lower, upper]) {
    parts.rust.push(only(block(x0, x1, y - 0.3, y, 0.15, out, iron), 'front', 'left', 'right', 'down'), only(block(x0, x1, y + 3, y + 3.12, 0.15, out, iron), 'front', 'left', 'right'));
    flat.push(...spread(x0, x1, Math.round((x1 - x0) / 1.3)).map((x) => rod(x, out, y, y + 3)), ...[1.3, 2.5].map((z) => rod(from < 0 ? x0 : x1, z, y, y + 3)));
    for (const x of [x0 + 0.3, x1 - 0.3]) {
      parts.rust.push(only(bar([x, y - 0.3, out - 0.3], [x, y - 3, 0.05], 0.16, iron), 'left', 'right', 'down'));
    }
  }
  // 斜梯：兩片側板、一條扶手；近街的那一座看得到一階一階。
  const [[x0, y0], [x1, y1]] = [[lower[1] - 1.1, lower[2]], [upper[1], upper[2]]] as const;
  for (const [up, thick, z] of [[0.2, 0.55, inner], [0.2, 0.55, outer], [2.9, 0.12, outer]] as const) {
    flat.push([new Vector3(x1, y1 + up - thick, z), new Vector3(x0, y0 + up - thick, z), new Vector3(x0, y0 + up, z), new Vector3(x1, y1 + up, z)]);
  }
  const [near, far] = from < 0 ? [inner, outer] : [outer, inner];
  for (const t of bars === 'high' ? spread(0, 1, 9).slice(1, -1) : []) {
    const [x, y] = [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t];
    flat.push([new Vector3(x, y - 0.14, near), new Vector3(x, y - 0.14, far), new Vector3(x, y, far), new Vector3(x, y, near)]);
  }
  // 吊梯與翻過女兒牆的爬梯。
  for (const [x, foot, head, z] of [[lower[0] + 1.05, lower[2] - 1.3, lower[2] + 7.4, out + 0.1], [upper[0] + 1.1, upper[2], roofY + 2.6, 0.5]] as const) {
    flat.push(rod(x - 0.7, z, foot, head), rod(x + 0.7, z, foot, head), ...[0.2, 0.4, 0.6, 0.8].map((t) => quad(x - 0.7, x + 0.7, foot + (head - foot) * t, foot + (head - foot) * t + 0.1, z)));
  }
  parts.rust.push(polygons(flat, iron));
}
