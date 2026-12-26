// 2-2 停車場大樓兩條車道中間的票亭島：票亭、取票機、入口（關著）與出口（開著）的兩根柵欄。
import { Vector3, type BufferGeometry } from 'three';
import { BLACK, BLUE, grid, hazard, lamp, SIDES, underLamps, YELLOW, type Lamps } from './cityGarageKit';
import { glowing } from './interiorKit';
import { bar, block, only } from './partShapes';
import { panel, tube, type BuildingBlock, type BuildingOptions, type Parts } from './storefrontKit';
import { polygons } from './victorianHouse';

export const ISLAND = { half: 1.5, back: -14, front: 4, top: 0.5 } as const;
export const BOOTH: BuildingBlock = { x0: -1.25, x1: 1.25, front: -1.5, back: -6.5, base: 0.5, top: 7.8 };

/** 柵欄：黃色的機箱與紅白相間的桿子。桿子從 pivot 往 way 伸出去。 */
function gate(parts: Parts, x: number, z: number, way: readonly [number, number], length: number, options: BuildingOptions): void {
  const low = options.detail === 'low';
  const y0 = ISLAND.top;
  parts.trim.push(
    only(block(x - 0.52, x + 0.52, y0, y0 + 3.2, z - 0.5, z + 0.5, YELLOW), ...SIDES, 'back'),
    only(block(x - 0.58, x + 0.58, y0 + 3.2, y0 + 3.38, z - 0.56, z + 0.56, 0x2d3133), ...SIDES, 'back'),
    only(block(x - 0.56, x + 0.56, y0, y0 + 0.25, z - 0.54, z + 0.54, 0x2d3133), ...SIDES, 'back'),
    hazard([x - 0.5, x + 0.5, y0 + 1.1, y0 + 1.8], z + 0.51, 0.5),
  );
  const side = Math.sign(way[0]) || 1;
  const [px, py] = [x + side * 0.62, y0 + 2.8];
  parts.metal.push(tube(0.2, 0.2, 0.34, 0, -0.17, 0, 0x3a3f41, low ? 6 : 12).rotateZ(Math.PI / 2).translate(px, py, z));
  // 桿子：一段紅一段白，朝街的一面有一排小紅燈。
  const pieces = 9;
  const step = length / pieces;
  const at = (t: number, off: number, out: number): Vector3 => new Vector3(px + way[0] * t - way[1] * off, py + way[1] * t + way[0] * off, z + out);
  const half = 0.17;
  for (let index = 0; index < pieces; index += 1) {
    const [a, b] = [index * step, (index + 1) * step];
    const color = index % 2 === 0 ? 0xb8221b : 0xe9e7df;
    const middle = at((a + b) / 2, 0, 0);
    parts.trim.push(
      polygons(
        [
          [at(a, -half, 0.05), at(b, -half, 0.05), at(b, half, 0.05), at(a, half, 0.05)],
          [at(a, -half, -0.05), at(b, -half, -0.05), at(b, half, -0.05), at(a, half, -0.05)],
          [at(a, half, 0.05), at(b, half, 0.05), at(b, half, -0.05), at(a, half, -0.05)],
          [at(a, -half, 0.05), at(b, -half, 0.05), at(b, -half, -0.05), at(a, -half, -0.05)],
        ],
        color,
        middle,
      ),
    );
    if (index > 0) {
      const dot = at(a, 0, 0.07);
      parts.inside.push(glowing(panel(dot.x - 0.05, dot.x + 0.05, dot.y - 0.05, dot.y + 0.05, dot.z, 0), lamp(options, [0.95, 0, 0], [0.2, 0.03, 0.03])));
    }
  }
}

/** 取票機：斜斜地朝著開進來的車；螢幕、按鈕與票口亮著。 */
function ticketMachine(parts: Parts, x: number, z: number, options: BuildingOptions): void {
  const y0 = ISLAND.top;
  const place = (piece: BufferGeometry): BufferGeometry => piece.rotateY(0.85).translate(x, y0, z);
  const body = 0xd9d8d0;
  parts.trim.push(
    ...[
      only(block(-0.42, 0.42, 0, 0.3, -0.32, 0.32, 0x2d3133), ...SIDES, 'back'),
      only(block(-0.55, 0.55, 0.3, 4.3, -0.42, 0.42, body), ...SIDES, 'back'),
      only(block(-0.62, 0.62, 4.3, 4.5, -0.5, 0.62, BLUE), ...SIDES, 'back'),
      panel(-0.55, 0.55, 0.45, 1.5, 0.425, BLUE),
    ].map(place),
  );
  parts.enamel.push(place(panel(-0.44, 0.44, 1.9, 4.15, 0.43, 0x0e1113)));
  const light = (piece: BufferGeometry, on: readonly [number, number, number]): BufferGeometry => place(glowing(piece, lamp(options, on, [0.05, 0.06, 0.06])));
  parts.inside.push(
    light(panel(-0.34, 0.34, 3.35, 4, 0.44, 0), [0.35, 0.95, 1.5]),
    light(panel(-0.26, 0.26, 3.72, 3.9, 0.45, 0), [1.7, 1.75, 1.7]),
    light(panel(-0.26, 0.1, 3.46, 3.54, 0.45, 0), [1.1, 1.3, 1.4]),
    light(panel(-0.12, 0.12, 2.75, 2.99, 0.44, 0), [0.15, 2.2, 0.5]),
    light(panel(-0.26, 0.26, 2.28, 2.36, 0.44, 0), [1.6, 1.2, 0.3]),
  );
}

/** 票亭：矮牆、四面窗、平屋頂；裡面一盞檯燈、一張高腳凳、螢幕。 */
function booth(parts: Parts, options: BuildingOptions): void {
  const { x0, x1, front, back, top } = BOOTH;
  const low = options.detail === 'low';
  const [y0, sill, head] = [ISLAND.top, 3.7, top - 0.75];
  const white = 0xd6d4ca;
  parts.trim.push(
    only(block(x0, x1, y0, sill, back, front, white), 'front', 'back', 'left', 'right'),
    only(block(x0 - 0.02, x1 + 0.02, y0 + 0.9, y0 + 1.75, back - 0.02, front + 0.02, BLUE), 'front', 'back', 'left', 'right'),
    only(block(x0 - 0.12, x1 + 0.12, sill, sill + 0.12, back - 0.12, front + 0.12, 0x9da1a0), 'front', 'back', 'left', 'right', 'up', 'down'),
    only(block(-1.48, 1.48, head, top, back - 0.3, front + 0.3, white), 'front', 'back', 'left', 'right', 'up', 'down'),
    only(block(-1.5, 1.5, head + 0.22, head + 0.5, back - 0.32, front + 0.32, BLUE), 'front', 'back', 'left', 'right'),
  );
  const posts = [back + 0.09, (back + front) / 2, front - 0.09];
  for (const x of [x0 + 0.09, x1 - 0.09]) {
    for (const z of posts) {
      parts.trim.push(only(block(x - 0.09, x + 0.09, sill, head, z - 0.09, z + 0.09, 0x9da1a0), 'front', 'back', 'left', 'right'));
    }
  }
  const wide = back - front;
  parts.glass.push(
    panel(x0, x1, sill, head, front - 0.05, 0xffffff),
    grid([x1 - 0.05, sill, front], [0, 0, wide], [0, head - sill, 0], 1, 1, 0xffffff),
    grid([x0 + 0.05, sill, back], [0, 0, -wide], [0, head - sill, 0], 1, 1, 0xffffff),
  );
  // 裡面：桌面、檯燈、螢幕、凳子、掛著的外套，天花板一小片燈。
  const lamps: Lamps = { at: [[0.55, 5, -2.5], [0, 6.6, -4]], power: options.lampsLit ? 6 : 0, fill: options.lampsLit ? 0.14 : 0.04, tint: [1.1, 0.88, 0.58] };
  const things = [
    block(x0 + 0.1, x1 - 0.1, 3.62, 3.78, back + 0.1, back + 1.3, 0x7a6048),
    block(-0.2, x1 - 0.12, 3.62, 3.78, -3.4, front - 0.15, 0x7a6048),
    only(block(x0 + 0.1, x1 - 0.1, 0.52, head, back + 0.04, back + 0.1, 0xb9b3a4), 'front'),
    only(block(x0 + 0.1, x1 - 0.1, head - 0.04, head, back, front, 0xd9d5c8), 'down'),
    // 凳子與椅背。
    tube(0.06, 0.06, 2.6, -0.35, 0.6, -4.2, 0x5b6062, 5),
    block(-0.85, 0.15, 3.2, 3.42, -4.7, -3.7, 0x262a2c),
    block(-0.8, 0.1, 3.9, 5.1, -4.85, -4.7, 0x262a2c),
    // 外套、時鐘、保溫瓶。
    block(-1.02, -0.5, 4.3, 6.2, back + 0.12, back + 0.45, 0x32485c),
    block(0.35, 0.85, 5.7, 6.2, back + 0.1, back + 0.16, 0xe8e5da),
    block(-0.05, 0.16, 3.78, 4.5, -2.2, -1.98, 0x2f6b57),
    // 檯燈的底座與彎臂。
    block(0.75, 1.05, 3.78, 3.86, -2.75, -2.45, 0x22272a),
    only(bar([0.9, 3.86, -2.6], [1, 5.1, -2.75], 0.06, 0x22272a), 'left', 'right', 'up', 'down'),
    only(bar([1, 5.1, -2.75], [0.55, 5.25, -2.5], 0.06, 0x22272a), 'left', 'right', 'up', 'down'),
    tube(0.1, 0.3, 0.3, 0.5, 5, -2.48, 0x1f5a44, low ? 6 : 12),
    block(0.05, 0.75, 3.95, 4.55, back + 0.7, back + 0.8, 0x1b1f21),
  ];
  parts.inside.push(...things.map((piece) => underLamps(piece, lamps)));
  parts.inside.push(
    glowing(only(block(0.3, 0.7, 4.96, 5.02, -2.68, -2.28, 0), 'down', 'front', 'left', 'right'), lamp(options, [3.4, 2.4, 1.1], [0.4, 0.38, 0.33])),
    glowing(panel(0.1, 0.7, 4, 4.5, back + 0.81, 0), lamp(options, [0.5, 0.85, 1.15], [0.04, 0.05, 0.05])),
    glowing(only(block(-0.55, 0.55, head - 0.1, head - 0.05, -4.6, -3.4, 0), 'down', 'front'), lamp(options, [1.7, 1.4, 0.95], [0.4, 0.4, 0.37])),
  );
}

export function garageIsland(parts: Parts, options: BuildingOptions): void {
  const { half, back, front, top } = ISLAND;
  parts.stone.push(only(block(-half, half, 0, top, back, front, 0xaaa69b), 'up'));
  // 漆成黃色的緣石；朝街的一頭是黃黑斜紋。
  parts.trim.push(
    only(block(-half, half, 0, top, back, front, YELLOW), 'left', 'right'),
    only(block(-half, half, top, top + 0.012, back, front - 0.01, YELLOW), 'front'),
    hazard([-half, half, 0, top], front + 0.005, 0.8),
    ...[-half, half - 0.3].map((x) => only(block(x, x + 0.3, top - 0.01, top + 0.01, back, front, YELLOW), 'up')),
  );
  // 島頭的防撞柱：黃漆、兩圈反光。
  const low = options.detail === 'low';
  const [x, z] = [0.55, 3.35];
  parts.trim.push(
    tube(0.3, 0.3, 3.1, x, top, z, YELLOW, low ? 7 : 14),
    tube(0.06, 0.3, 0.16, x, top + 3.1, z, YELLOW, low ? 7 : 14),
    ...[1.9, 2.5].map((y) => tube(0.306, 0.306, 0.28, x, top + y, z, BLACK, low ? 7 : 14)),
  );
  ticketMachine(parts, 0.62, 0.95, options);
  booth(parts, options);
  gate(parts, 0.75, -9.4, [1, 0], 9.9, options);
  // 開著的桿子往車道斜一點；車高以下不超出島的邊。
  gate(parts, -0.5, 2.6, [-0.05, 0.9987], 9.4, options);
}
