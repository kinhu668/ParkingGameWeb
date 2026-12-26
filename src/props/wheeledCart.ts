// 有輪子的 96 加侖垃圾桶（後巷的 trash_bin）：上寬下窄的塑膠桶身、往後掀的蓋子、後面的把手與兩個輪子。
// 本地座標：正面（蓋子掀開的那一邊）朝 −X、輪子與把手朝 +X；底在 y 0。桶身是接近白的灰，顏色由實例的顏色乘上去。
import { TorusGeometry, Vector3, type BufferGeometry } from 'three';
import { tinge } from './backyardHouses';
import { tinted } from './lotProps';
import { assemble, bar, block, only, roller } from './partShapes';
import { polygons, shade } from './victorianHouse';

/** 黑（垃圾）、綠（院子的枝葉）、藍（回收），照關卡裡出現的順序。 */
export const CART_COLORS = [0x2b2e31, 0x2e6146, 0x2b5689] as const;

const BODY = 0xe6e6e6;
const DARK = 0x2a2a2a;

/** 削掉四個角的長方形（逆時針，從上往下看）：每一圈的左右、前後與高度。 */
type Ring = readonly [x0: number, x1: number, half: number, y: number, corner: number];
const corners = ([x0, x1, half, y, corner]: Ring): Vector3[] =>
  ([
    [x0 + corner, half],
    [x1 - corner, half],
    [x1, half - corner],
    [x1, -half + corner],
    [x1 - corner, -half],
    [x0 + corner, -half],
    [x0, -half + corner],
    [x0, half - corner],
  ] as const).map(([x, z]) => new Vector3(x, y, z));

/** 一圈一圈往上疊的殼。 */
function shellOf(rings: readonly Ring[], color: number, capped: boolean): BufferGeometry {
  const loops = rings.map(corners);
  const faces = loops.slice(0, -1).flatMap((loop, index) => {
    const above = loops[index + 1] ?? loop;
    return loop.map((corner, at) => {
      const next = (at + 1) % loop.length;
      return [corner, loop[next] ?? corner, above[next] ?? corner, above[at] ?? corner];
    });
  });
  const last = loops[loops.length - 1];
  return polygons(capped && last !== undefined ? [...faces, last] : faces, color);
}

export function createWheeledCartGeometry(): BufferGeometry {
  const parts: BufferGeometry[] = [];
  // 桶身：下面收窄，上緣一圈加厚；離地 0.18 ft，前面底下有一條站得穩的腳。
  parts.push(
    tinge(shellOf([[-0.86, 0.66, 0.78, 0.18, 0.12], [-0.92, 0.76, 0.84, 1.1, 0.13], [-1.08, 0.98, 1, 2.98, 0.14]], BODY, false), (_x, y) => (y < 0.3 ? 0.55 : y < 1.2 ? 0.86 : 1)),
    shellOf([[-1.16, 1.04, 1.07, 2.96, 0.15], [-1.18, 1.05, 1.09, 3.2, 0.15]], shade(BODY, 0.9), false),
    only(block(-0.84, -0.5, 0, 0.2, -0.7, 0.7, shade(BODY, 0.6)), 'left', 'right', 'front', 'back'),
  );
  // 前面給垃圾車夾的橫桿與它上下的凹槽、桶身側面壓出來的幾道肋。
  parts.push(
    only(block(-1.12, -0.96, 1.86, 2.36, -0.7, 0.7, shade(BODY, 0.42)), 'left', 'up', 'down', 'front', 'back'),
    roller(0.075, 1.4, 0, 0, 0, shade(BODY, 0.75)).rotateY(Math.PI / 2).translate(-1.15, 2.1, 0),
  );
  for (const side of [-1, 1]) {
    for (const x of [-0.5, 0, 0.5]) {
      parts.push(only(bar([x * 0.86 - 0.04, 0.5, side * 0.8], [x - 0.04, 2.9, side * 1.0], 0.1, shade(BODY, 0.93)), 'left', 'right', 'up', 'down'));
    }
  }
  // 蓋子：往前斜下去一點、中間鼓起來，前緣一條好掀的唇。
  parts.push(
    shellOf([[-1.26, 1.14, 1.15, 3.2, 0.16], [-1.24, 1.12, 1.14, 3.32, 0.18], [-1.02, 0.94, 0.94, 3.52, 0.2], [-0.8, 0.8, 0.74, 3.56, 0.2]], shade(BODY, 1.04), true),
    only(block(-1.34, -1.2, 3.18, 3.28, -0.62, 0.62, shade(BODY, 0.95)), 'left', 'up', 'down', 'front', 'back'),
  );
  for (const z of [-0.5, 0, 0.5]) {
    parts.push(only(block(-0.72, 0.72, 3.56, 3.6, z - 0.06, z + 0.06, shade(BODY, 0.95)), 'left', 'right', 'up', 'front', 'back'));
  }
  // 後面：鉸鏈座、橫的把手、輪軸、兩個輪子。
  for (const z of [-0.62, 0.62]) {
    parts.push(only(block(1, 1.24, 3.02, 3.42, z - 0.1, z + 0.1, shade(BODY, 0.85)), 'right', 'up', 'down', 'front', 'back'));
  }
  parts.push(roller(0.06, 1.5, 0, 0, 0, shade(BODY, 0.8)).rotateY(Math.PI / 2).translate(1.2, 3.3, 0), roller(0.05, 2, 0, 0, 0, DARK).rotateY(Math.PI / 2).translate(0.78, 0.42, 0));
  for (const z of [-0.98, 0.98]) {
    parts.push(
      roller(0.4, 0.17, 0, 0, 0, DARK).rotateY(Math.PI / 2).translate(0.78, 0.4, z),
      tinted(new TorusGeometry(0.35, 0.06, 5, 14).translate(0.78, 0.41, z * 1.07), 0x1c1c1c),
      roller(0.2, 0.2, 0, 0, 0, 0x6a6a6a).rotateY(Math.PI / 2).translate(0.78, 0.4, z),
    );
  }
  return assemble(parts);
}
