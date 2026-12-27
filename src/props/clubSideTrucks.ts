// 鐵門後面卸貨的院子裡的車（clubSide.ts）：倒進碼頭的兩台 28 呎短拖車與一台拖板車頭。車道只有 40 ft 寬，53 呎的長車轉不進來。
// 隔著鐵門、從 40 ft 外看，所以大塊的形狀與板子的縫要對，細的不用。沒有公司名字。單位是英尺。
import { Vector3, type BufferGeometry } from 'three';
import { createRng } from '../core/rng';
import type { VehicleDetail } from '../render/quality';
import { tinge } from './backyardHouses';
import { knob } from './clubFront';
import { AROUND, place, round, type SideParts } from './clubSideKit';
import { bar, block, only, polygons, shade } from './partShapes';
import { panel, tube } from './storefrontKit';

const RUBBER = 0x1d1e1f;
const FRAME = 0x33373a;

/** 一個輪子：胎、鋼圈、輪轂。軸沿 x（side 是朝外的那一側）或沿 z。 */
function wheel(parts: SideParts, turn: number, [x, y, z]: readonly [number, number, number], radius: number, width: number, detail: VehicleDetail): void {
  const sides = detail === 'low' ? 10 : 20;
  const mount = (piece: BufferGeometry): BufferGeometry => piece.rotateY(turn).translate(x, y, z);
  parts.matte.push(mount(knob(0, 0, -width, 0, radius, RUBBER, sides)));
  parts.trim.push(mount(round(0, 0, 0.02, radius * 0.58, 0xa8a89f, sides)), mount(round(0, 0, 0.04, radius * 0.4, 0x4c4f4e, sides)));
  if (detail === 'high') {
    parts.trim.push(mount(knob(0, 0, 0, 0.16, radius * 0.2, 0x8a8b85, 6)));
  }
}

interface Trailer {
  readonly z: number;
  readonly paint: number;
  /** 車頭那一面掛著冷凍機。 */
  readonly cold: boolean;
}

/** 短拖車：車尾貼著碼頭（x 小的那一端），車廂的側板一片一片、上下的鋁框、紅白相間的反光帶、收起來撐在地上的腳架。 */
function trailer(parts: SideParts, { z, paint, cold }: Trailer, detail: VehicleDetail): void {
  const rng = createRng(Math.round(-z));
  const [rear, nose, half, floor, roof] = [0.9, 29, 4.2, 3.9, 13.3];
  place(parts, 0, [0, 0, z], (side) => {
    const skin = only(block(rear, nose, floor + 0.5, roof - 0.3, -half, half, paint), ...AROUND);
    side.trim.push(
      skin,
      only(block(rear, nose, roof - 0.3, roof, -half - 0.03, half + 0.03, 0xa9aba6), ...AROUND),
      only(block(rear, nose, floor, floor + 0.5, -half - 0.05, half + 0.05, 0x9ea19d), ...AROUND, 'down'),
      ...[rear, nose - 0.25].map((x) => only(block(x, x + 0.25, floor, roof, half, half + 0.06, 0xb4b6b0), 'front', 'left', 'right')),
      only(block(nose, nose + 0.12, floor, roof, -half, half, shade(paint, 0.94)), 'right', 'front', 'back', 'up'),
    );
    // 側板的接縫與鉚釘條：每 2 ft 一道；舊的那幾片比較黃。
    const pitch = detail === 'low' ? 4 : 2;
    for (let x = rear + pitch; x < nose - 0.5; x += pitch) {
      side.trim.push(only(block(x - 0.05, x + 0.05, floor + 0.5, roof - 0.3, half, half + 0.1, shade(paint, 0.86)), 'front', 'left', 'right'));
      if (detail === 'high' && rng() < 0.45) {
        side.trim.push(panel(x + 0.06, x + pitch - 0.06, floor + 0.52, roof - 0.32, half + 0.06, shade(paint, 0.93 + 0.05 * rng())));
      }
    }
    for (let x = rear + 0.2; x < nose - 1; x += 1) {
      side.enamel.push(panel(x, x + 0.98, floor + 0.16, floor + 0.33, half + 0.14, Math.round(x) % 2 === 0 ? 0xc8c6bd : 0xa3261f));
    }
    side.enamel.push(...[rear + 0.3, nose - 0.5].map((x) => panel(x - 0.12, x + 0.12, roof - 0.22, roof - 0.1, half + 0.14, 0xb5521f)));

    // 底盤：大樑、輪軸、擋泥板、腳架。
    side.trim.push(...[-1.7, 1.5].map((dz) => only(block(rear + 1, nose - 1.5, 3.2, floor, dz, dz + 0.2, FRAME), 'front', 'back', 'down', 'left', 'right')));
    side.matte.push(only(block(2.4, 2.46, 0.7, 3.4, half - 2.2, half - 0.1, RUBBER), 'left', 'right'));
    wheel(side, 0, [5.2, 1.68, half - 0.05], 1.68, 1.9, detail);
    if (detail === 'high') {
      wheel(side, Math.PI, [5.2, 1.68, -half + 0.05], 1.68, 1.9, 'low');
    }
    for (const dz of [-2.6, 2.6]) {
      side.trim.push(
        only(block(21.6, 21.95, 0.22, floor, dz - 0.17, dz + 0.17, FRAME), 'front', 'back', 'left', 'right'),
        only(block(21.35, 22.2, 0, 0.22, dz - 0.4, dz + 0.4, 0x474c4e), ...AROUND),
      );
    }
    side.trim.push(bar([21.8, 1.5, 2.4], [24.3, floor, 2.4], 0.14, FRAME), bar([21.8, 2.2, -2.6], [21.8, 2.2, 2.6], 0.12, FRAME));
    if (cold) {
      side.trim.push(
        only(block(nose + 0.12, nose + 1.9, 7.4, 12.9, -3.1, 3.1, 0xc4c3ba), 'right', 'front', 'back', 'up', 'down'),
        panel(nose + 0.3, nose + 1.7, 7.7, 9.3, 3.12, 0x3a3d3d),
      );
    }
    // 車身下半截的泥，往上淡掉。
    tinge(skin, (_, y) => (y < 6 ? 0.88 : 1));
  });
}

/** 拖板車頭：只坐一個人的高駕駛室偏在一邊，旁邊是矮矮的引擎蓋，後面露出大樑與可以抬高的轉盤。朝 +Z。 */
function yardTractor(parts: SideParts, detail: VehicleDetail): void {
  const paint = 0xc08d25;
  const dark = 0x161c1f;
  const at = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);
  parts.trim.push(
    ...[-1.45, 1.15].map((x) => only(block(x, x + 0.3, 2.3, 3.1, -7, 6.6, FRAME), ...AROUND, 'down')),
    only(block(-4, 4, 1.5, 2.75, 6.7, 7.3, FRAME), ...AROUND, 'down'),
    // 引擎蓋：前面斜一點，左右一整塊。
    polygons(
      [
        [at(-3.9, 2.75, 6.9), at(-0.1, 2.75, 6.9), at(-0.1, 5, 6.5), at(-3.9, 5, 6.5)],
        [at(-3.9, 5, 6.5), at(-0.1, 5, 6.5), at(-0.1, 5.5, 1.9), at(-3.9, 5.5, 1.9)],
        [at(-3.9, 2.75, 1.9), at(-3.9, 2.75, 6.9), at(-3.9, 5, 6.5), at(-3.9, 5.5, 1.9)],
        [at(-0.1, 2.75, 1.9), at(-3.9, 2.75, 1.9), at(-3.9, 5.5, 1.9), at(-0.1, 5.5, 1.9)],
      ],
      [paint, shade(paint, 1.05), shade(paint, 0.95), shade(paint, 0.8)],
    ),
    // 駕駛室：下半是鐵板、四根柱子、屋頂。
    only(block(0, 3.9, 2.75, 5.6, 1.7, 6.9, paint), ...AROUND),
    only(block(-0.05, 3.95, 9.5, 9.85, 1.6, 6.7, shade(paint, 1.05)), ...AROUND, 'down'),
    ...[[0, 6.45], [3.62, 6.45], [0, 1.7], [3.62, 1.7]].map(([x = 0, z = 0]) => only(block(x, x + 0.28, 5.6, 9.5, z, z + 0.28, paint), 'front', 'back', 'left', 'right')),
    panel(-3.4, -0.6, 3, 4.6, 6.95, 0x24282a),
    only(block(1.7, 3.6, 0.9, 1.2, 1.9, 3.6, FRAME), ...AROUND),
  );
  parts.enamel.push(
    only(block(0.1, 3.8, 5.6, 9.5, 1.85, 6.6, dark), 'front', 'back', 'left', 'right'),
    ...[-3.3, 3.3].map((x) => only(block(x - 0.45, x + 0.45, 1.85, 2.4, 7.3, 7.36, 0xc9c8bd), 'front')),
    ...[-3.85, 3.6].map((x) => only(block(x, x + 0.25, 2.9, 3.2, 6.9, 7, 0xc0701e), 'front', 'left', 'right')),
    tube(0.16, 0.2, 0.36, 1.95, 9.85, 3.4, 0xc8661a, detail === 'low' ? 6 : 10),
  );
  // 雨刷、後照鏡、排氣管、油箱。
  parts.matte.push(bar([1, 5.7, 6.75], [2.6, 7.3, 6.75], 0.06, RUBBER), only(block(4.2, 4.35, 6.2, 7.6, 6, 6.5, RUBBER), 'front', 'back', 'left', 'right', 'up'));
  parts.trim.push(bar([3.9, 7.7, 6.4], [4.3, 7.7, 6.2], 0.07, FRAME));
  parts.metal.push(tube(0.2, 0.2, 5.6, -3.3, 3.6, 1.3, 0x8d8f89, 8), tube(0.3, 0.3, 2.2, -3.3, 5.2, 1.3, 0x6f716c, 8));
  parts.trim.push(only(block(-3.9, -1.7, 1.5, 2.9, -1.6, 1.2, 0x4a4f50), ...AROUND, 'down'));
  // 轉盤與抬高它的臂。
  parts.trim.push(
    only(block(-1.5, 1.5, 3.75, 3.95, -5.8, -2.8, 0x2b2d2d), ...AROUND, 'down'),
    bar([-0.9, 3, 0.4], [-0.9, 3.8, -3], 0.3, FRAME),
    bar([0.9, 3, 0.4], [0.9, 3.8, -3], 0.3, FRAME),
  );
  for (const side of [1, -1] as const) {
    wheel(parts, (side * Math.PI) / 2, [side * 3.95, 1.68, 4.4], 1.68, 0.95, detail);
    wheel(parts, (side * Math.PI) / 2, [side * 3.95, 1.68, -4.4], 1.68, 1.95, detail);
  }
}

export function yardTrucks(parts: SideParts, detail: VehicleDetail): void {
  trailer(parts, { z: -86, paint: 0xcac8be, cold: false }, detail);
  trailer(parts, { z: -104, paint: 0xbfc4c4, cold: true }, detail);
  place(parts, 0.04, [34.6, 0, -68], (side) => yardTractor(side, detail));
}
