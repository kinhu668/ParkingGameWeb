// 3-3 老公寓的地下停車場（apartmentBasement.ts）各個檔案共用的尺寸與顏色。用關卡的座標（英尺），y = 0 是地面，北是 −Z。
import { Mesh, type Group, type Material } from 'three';

export const CEILING = 8;
/** 樑底：全場最低的地方。 */
export const BEAM_UNDER = 7.1;
/** 一排一排柱子的 z；每一排兩根，在 x = ±COLUMN_X。 */
export const COLUMN_ROWS_Z = [-17, 2, 21, 40] as const;
export const COLUMN_X = 12;
/** 牆頂、柱頂的切面：天花板藏起來的時候，從上面看是暗的。 */
export const CUT = 0x1a1816;

/** 牆漆：下半綠、一條米白的線、上半灰白，各從哪個高度到哪個高度。 */
export const PAINT = { green: 0x3f7f72, line: 0xf1efe4, white: 0xd9d8cf } as const;
export const PAINT_BANDS = [[0, 3.4, PAINT.green], [3.4, 3.62, PAINT.line], [3.62, CEILING, PAINT.white]] as const;

/** 北牆正中央的電梯間：門洞左右各多寬、多高。 */
export const LOBBY_DOOR = { half: 3.4, high: 6.93 } as const;
/** 電梯間左邊牆上嵌著的滅火器箱。 */
export const FIRE_CABINET = { x0: -6.5, x1: -5.6, y0: 2.95, y1: 5.05 } as const;

/** 把一組模型裡的一種料換成別的材質。 */
export function resurface(group: Group, kind: string, material: Material): Group {
  const mesh = group.getObjectByName(`${group.name}:${kind}`);
  if (mesh instanceof Mesh) {
    mesh.material = material;
  }
  return group;
}
