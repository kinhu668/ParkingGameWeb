// 接駁車（shuttleBus*.ts）共用的尺寸、顏色與造型工具。單位是英尺；建模約定同車款：車頭朝 −Z、上下車的右側是 +X、地面 y = 0，
// 最後整台才轉成車頭朝 −X（shuttleBus.ts）。鈑金一片一片拼起來再焊接，做法與衝浪客的老休旅車相同（carSurferKit.ts）。
import { BufferAttribute, type BufferGeometry } from 'three';
import { mToFt } from '../core/units';
import type { VehicleDetail } from '../render/quality';
import { CAR_VISUAL_CONFIG as VISUAL } from '../render/renderConfig';
import { createPlate, merged } from '../vehicle/carFittings';
import type { Place } from '../vehicle/carModelKit';
import { dyed, grown, offsetPath, outwardAt, roundedRing, sheet, softened, type Quad, type Uv } from '../vehicle/carSurferKit';
import type { Point3 } from '../vehicle/facetBuilder';
import type { Parts } from './storefrontKit';

/** 廂型車的底盤後面接一個玻璃纖維的車廂。 */
export const BODY = {
  half: 3.84,
  /** 側面直的那一段；再往前是頭罩、往後是車尾的圓角。 */
  from: -4.95,
  to: 11.35,
  front: -5.3,
  rear: 12.1,
  skirt: 1.25,
  floor: 2.75,
  /** 側面在這個高度開始往車頂彎，彎的半徑是 cove；車頂中間再拱起 crown。 */
  shoulder: 8.55,
  cove: 0.7,
  crown: 0.15,
} as const;
export const ROOF_Y = BODY.shoulder + BODY.cove;

/** 前後輪的輪心與輪拱的半徑。 */
export const WHEEL_RADIUS = 1.22;
export const FRONT_AXLE = { z: -9.6, arch: 1.5 } as const;
export const REAR_AXLE = { z: 5, arch: 1.62 } as const;

export const PAINT = {
  white: 0xdcdedd,
  blue: 0x1f5796,
  sky: 0x78aee6,
  black: 0x15171a,
  rubber: 0x1b1c1e,
  grey: 0x9b9f9d,
} as const;

/** 整塊一個顏色，或由位置決定。 */
export type Dye = Parameters<typeof dyed>[1];

/** 建築的零件都要有貼圖座標；這台車不貼圖，全部是 0。 */
function unmapped(geometry: BufferGeometry): BufferGeometry {
  const { count } = geometry.getAttribute('position');
  return geometry.setAttribute('uv', new BufferAttribute(new Float32Array(count * 2), 2));
}

/** 上色，變成可以放進建築的零件。 */
export const coated = (geometry: BufferGeometry, color: Dye): BufferGeometry => dyed(unmapped(geometry), color);

/** 上色之後放進一種材質。 */
export function put(kind: BufferGeometry[], color: Dye, ...pieces: readonly BufferGeometry[]): void {
  kind.push(...pieces.map((piece) => coated(piece, color)));
}

/** 已經上色的幾片鈑金焊成一片：只有窄窄的圓角在轉，大面是平的。 */
export const welded = (pieces: readonly BufferGeometry[]): BufferGeometry => unmapped(softened(merged(pieces), 50));

/** 一層一層的塗裝：curves 是每一層的上下緣（高度隨 u 變），由下往上；相鄰的兩層共用一條邊，不會有縫。 */
export function layers(place: Place, us: readonly number[], curves: readonly ((u: number) => number)[], colors: readonly Dye[]): BufferGeometry[] {
  const row = (curve: (u: number) => number): Point3[] => us.map((u) => place(u, curve(u), 0));
  return colors.map((color, layer) => {
    const [low, high] = [curves[layer], curves[layer + 1]];
    if (low === undefined || high === undefined) {
      throw new Error('每一層都要有上下緣');
    }
    return dyed(sheet([row(low), row(high)], outwardAt(place, [us[0] ?? 0, 4])), color);
  });
}

interface OpeningSize {
  readonly radius: number;
  /** 四周的框多寬、凸出鈑金多少。 */
  readonly frame: readonly [width: number, proud: number];
  /** 裡面那一片比鈑金凹進去多少。 */
  readonly depth: number;
  /** 上下兩條長邊各切幾段，跟著曲面彎。 */
  readonly columns?: number;
}

/**
 * 鈑金上圓角的開口：cell 是它分到的鈑金，hole 是洞。
 * @returns skin：洞四周的鈑金；frame：凸起來的框；reveal：往裡折的側面；pane：凹進去的那一片（玻璃、燈罩、底板）
 */
export function opening(
  detail: VehicleDetail,
  place: Place,
  cell: Quad,
  hole: Quad,
  { radius, frame: [width, proud], depth, columns = 1 }: OpeningSize,
): Record<'skin' | 'frame' | 'reveal' | 'pane', BufferGeometry> {
  const loop = (quad: Quad, corner: number, out: number): Point3[] =>
    roundedRing(quad, corner, detail === 'low' ? 1 : 3, columns).map(([u, v]) => place(u, v, out));
  const middle: Uv = [(hole[0][0] + hole[2][0]) / 2, (hole[0][1] + hole[2][1]) / 2];
  const outward = outwardAt(place, middle);
  const [x, y, z] = place(...middle, 0);
  return {
    skin: sheet([loop(cell, 1e-3, 0), loop(hole, radius, 0)], outward),
    frame: sheet(
      [loop(grown(hole, width), radius + width, 0), loop(grown(hole, width * 0.7), radius + width * 0.7, proud), loop(hole, radius, proud)],
      outward,
    ),
    reveal: sheet([loop(hole, radius, proud), loop(hole, radius, -depth)], (at) => [x - at.x, y - at.y, z - at.z]),
    pane: patch(place, hole, -depth, columns),
  };
}

/** 四邊形的一片，貼著曲面、凸出 out。 */
export function patch(place: Place, [a, b, c, d]: Quad, out: number, columns = 1): BufferGeometry {
  const row = ([u0, v0]: Uv, [u1, v1]: Uv): Point3[] =>
    Array.from({ length: columns + 1 }, (_, step) => place(u0 + ((u1 - u0) * step) / columns, v0 + ((v1 - v0) * step) / columns, out));
  return sheet([row(a, b), row(d, c)], outwardAt(place, a));
}

/** 正的四邊形。 */
export const rect = (u0: number, u1: number, v0: number, v1: number): Quad => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];

/** 接駁車的號碼：前後兩塊相同，沒有別台車用。 */
export const SHUTTLE_PLATE = 'HYT-7147';

/** 車牌：大小、顏色、字都和停著的車一樣（carFittings.ts），四周多一圈黑框。out 是牌面離鈑金多遠。 */
export function licensePlate(parts: Parts, detail: VehicleDetail, place: Place, [u, v]: Uv, out: number): void {
  const edge = rect(u - 0.59, u + 0.59, v - 0.19, v + 0.19);
  const { frame, pane } = opening(detail, place, edge, edge, { radius: 0.05, frame: [0.03, out + 0.02], depth: -out });
  const [x, y, z] = place(u, v, out + 0.02);
  const { text } = createPlate(SHUTTLE_PLATE, 0, 0, Math.sign(z));
  const scale = mToFt(1);
  put(parts.enamel, VISUAL.plateColor, pane);
  put(parts.matte, PAINT.black, frame, text.scale(scale, scale, scale).translate(x, y, z));
}

/** 鈑金上的縫：貼著鈑金的深色細帶。 */
export function groove(place: Place, path: readonly Uv[], width = 0.035): BufferGeometry {
  return sheet(
    [-0.5, 0.5].map((across) => offsetPath(path, across * width, false).map(([u, v]) => place(u, v, 0.02))),
    outwardAt(place, path[0] ?? [0, 0]),
  );
}

/** 一個矩形的縫（小門、蓋子）。 */
export const hatchLine = (place: Place, [a, b, c, d]: Quad, width?: number): BufferGeometry =>
  merged([groove(place, [a, b, c, d], width), groove(place, [d, a], width)]);
