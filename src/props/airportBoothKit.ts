// 4-6 出口的票亭島（airportBooth.ts）共用的尺寸、顏色與小零件。
// 本地座標（英尺）：x 往東、z 往南，y = 0 是島的頂面（車道在 −0.5）。出場車道在北（−z）、進場在南。
// 島是 x −5…33、z ±1.9 的一塊碰撞：離車道 14 ft 以內的東西都不能超出 z ±1.85。
import { CircleGeometry, Vector3, type BufferGeometry } from 'three';
import { glowing, type Rgb } from './interiorKit';
import { tinted } from './lotProps';
import { polygons } from './partShapes';
import type { BuildingOptions } from './storefrontKit';

export const LANE_Y = -0.5;
/** 雨棚：天花板離車道 15 ft 2 in。 */
export const CANOPY = { x0: -2.4, x1: 10.6, z0: -16, z1: 14.2, under: 14.7, roof: 16.5, top: 17.15 } as const;
export const CABIN = { x0: 0, x1: 8, half: 1.62, plinth: 0.33, sill: 3.46, head: 6.95, top: 8 } as const;
/** 收費機朝出場車道，取票機朝進場車道。 */
export const PAY_X = 14.6;
export const TICKET_X = 19.7;

export const BLUE = 0x2b5c86;
export const PANEL_WHITE = 0xb4b6b1;
export const GRAPHITE = 0x33383b;
export const BLACK = 0x111315;
export const YELLOW = 0xd9a516;
export const RED = 0xb3231c;
export const REFLECTIVE = 0xe6e4db;

export const AROUND = ['front', 'back', 'left', 'right'] as const;
export const SHOWN = ['front', 'left', 'right', 'up', 'down'] as const;

/** 自己發光的東西；關著的時候剩一點點。 */
export function lit(geometry: BufferGeometry, { lampsLit }: Pick<BuildingOptions, 'lampsLit'>, [red, green, blue]: Rgb): BufferGeometry {
  const on = lampsLit ? 1 : 0.12;
  return glowing(geometry, [red * on, green * on, blue * on]);
}

/** 朝 +Z 的圓片。 */
export const round = (x: number, y: number, z: number, radius: number, color: number, segments: number): BufferGeometry =>
  tinted(new CircleGeometry(radius, segments).translate(x, y, z), color);

/** 朝 +Z 的箭頭：尖端在 (x, y)，往 turnDeg 指（0 = 朝下、90 = 朝右）。 */
export function arrow(x: number, y: number, z: number, length: number, turnDeg: number, color: number): BufferGeometry {
  const [head, wide, shaft] = [0.48 * length, 0.42 * length, 0.13 * length];
  const at = (px: number, py: number): Vector3 => new Vector3(px, py, 0);
  return polygons(
    [
      [at(0, 0), at(wide, head), at(-wide, head)],
      [at(-shaft, head), at(shaft, head), at(shaft, length), at(-shaft, length)],
    ],
    color,
  )
    .rotateZ((turnDeg * Math.PI) / 180)
    .translate(x, y, z);
}
