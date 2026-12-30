// 4-6 停機坪上的高燈柱與地勤的車（airfield.ts）。燈柱照出來的光是 airfieldNight.ts 算的，位置同一張表（MASTS）。
// 車都離玩家 180 ft 以上：看的是輪廓、顏色與誰在做什麼——行李正在往前面那架飛機上裝，加油車停在翅膀旁邊。
import { Vector3, type BufferGeometry } from 'three';
import { createRng } from '../core/rng';
import type { VehicleDetail } from '../render/quality';
import { glint, GROUND, hoop, loft, MASTS, paint, shining, STANDS, type FieldParts } from './airfieldKit';
import { HOLD_X, onStand } from './airfieldPlanes';
import { duct } from './airfieldTerminal';
import { block, cylinder, only, rod, shade } from './partShapes';
import { tube } from './storefrontKit';

const V = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);
const WHITE = 0xb7bab9;
const YELLOW = 0xd2a01c;
const TIRE = 0x131416;
const STEEL = 0x7f8486;
const ORANGE = 0xd4551c;

/** 高燈柱：上細下粗的鋼桿、水泥座、頂上一圈往下照的投光燈與一顆紅燈。 */
function mast(parts: FieldParts, x: number, z: number, high: number, detail: VehicleDetail): void {
  const low = detail === 'low';
  const count = low ? 4 : 8;
  parts.solid.push(
    paint(tube(0.5, 1.15, high, x, 0, z, 0x8f9496, low ? 6 : 12), 0.35),
    paint(cylinder(2.1, 2.3, 2.6, x, 0, z, 0x8a867b, low ? 6 : 12), 0.1),
    paint(tube(2.32, 2.32, 0.5, x, 1.7, z, YELLOW, low ? 6 : 12), 0.2),
    paint(cylinder(1.5, 1.5, 0.7, x, high - 1.6, z, 0x5c6163, low ? 6 : 10), 0.3),
  );
  for (let lamp = 0; lamp < count; lamp += 1) {
    const angle = ((lamp + 0.5) / count) * 2 * Math.PI;
    const at = V(x + 3 * Math.cos(angle), high - 2, z + 3 * Math.sin(angle));
    const box = (piece: BufferGeometry): BufferGeometry => piece.rotateZ(0.62).rotateY(-angle).translate(at.x, at.y, at.z);
    parts.solid.push(
      paint(box(block(-1.1, 1.1, 0, 0.75, -0.95, 0.95, 0x4b5052)), 0.3),
      shining(box(only(block(-1, 1, -0.05, 0, -0.85, 0.85, 0), 'down')), [5.4, 4.7, 3.5]),
    );
  }
  for (const [dx, dz] of [[-2.2, 1.6], [0.4, 2.6], [2.4, 1.2]] as const) {
    parts.glints.push(glint([x + dx, high - 2.4, z + dz], 0.85, [3.3, 2.85, 2.1]));
  }
  parts.glints.push(glint([x, high + 0.6, z], 0.3, [3.6, 0.2, 0.1]));
}

const wheels = (spots: readonly (readonly [x: number, z: number])[], radius: number, sides: number): BufferGeometry[] =>
  spots.map(([x, z]) => paint(cylinder(radius, radius, 0.9, 0, -0.45, 0, TIRE, sides).rotateX(Math.PI / 2).translate(x, radius, z), 0.1));

/** 一台車：車頭朝 +x，中心在原點，做好再轉過去。 */
type Rig = (detail: VehicleDetail) => { readonly solid: BufferGeometry[]; readonly lights: readonly (readonly [at: readonly [number, number, number], size: number, color: readonly [number, number, number]])[] };

const headlights = (x: number, y: number, half: number): readonly (readonly [readonly [number, number, number], number, readonly [number, number, number]])[] => [
  [[x, y, -half], 0.24, [2.6, 2.4, 1.9]],
  [[x, y, half], 0.24, [2.6, 2.4, 1.9]],
];

/** 行李拖車頭：低低的車身、四根柱子撐著的小頂棚。 */
const tug: Rig = (detail) => ({
  solid: [
    paint(block(-4.6, 4.8, 0.9, 3.4, -2.4, 2.4, WHITE), 0.3),
    paint(only(block(1.2, 4.9, 3.4, 4.1, -2.1, 2.1, WHITE), 'front', 'back', 'right', 'up'), 0.3),
    paint(only(block(-4.7, 4.9, 1.9, 2.3, -2.45, 2.45, ORANGE), 'front', 'back', 'left', 'right'), 0.3),
    paint(block(-2.6, 1.3, 7, 7.3, -2.2, 2.2, WHITE), 0.2),
    ...[[-2.4, -2], [-2.4, 2], [1.1, -2], [1.1, 2]].map(([x = 0, z = 0]) => paint(tube(0.1, 0.1, 3.7, x, 3.4, z, 0x2b2f32, 4), 0.2)),
    paint(block(-1.8, -0.2, 3.4, 5.9, -0.7, 0.7, 0x1f2937), 0.1),
    ...wheels([[-3, -2.3], [-3, 2.3], [3.2, -2.3], [3.2, 2.3]], 1.15, detail === 'low' ? 8 : 12),
  ],
  lights: [...headlights(4.95, 2.7, 1.7), [[-0.7, 7.6, 0], 0.26, [3.4, 1.5, 0.15]]],
});

/** 一節行李車：底盤、頂棚、塑膠門簾掀到一半，裡面是箱子。 */
const cart = (seed: number): Rig => (detail) => {
  const rng = createRng(seed);
  const bags = detail === 'low' ? 3 : 7;
  return {
    solid: [
      paint(block(-5, 5, 1.5, 1.9, -2.6, 2.6, STEEL), 0.2),
      paint(block(-5.1, 5.1, 6.9, 7.2, -2.7, 2.7, WHITE), 0.2),
      ...[-4.9, 4.9].map((x) => paint(only(block(x - 0.1, x + 0.1, 1.9, 6.9, -2.5, 2.5, shade(WHITE, 0.8)), 'left', 'right'), 0.2)),
      paint(only(block(-4.8, 4.8, 1.9, 6.9, -0.1, 0.1, 0x2b2f32), 'front', 'back'), 0.1),
      ...Array.from({ length: bags }, (_, index) => {
        const color = [0x20242b, 0x47282b, 0x243a52, 0x5b5348, 0x15161a, 0x2f4436, 0x7a3b22][Math.floor(7 * rng())] ?? 0x20242b;
        const [x, wide, high] = [-4.4 + (8.2 * index) / bags, 1.5 + 0.9 * rng(), 1.4 + 1.1 * rng()];
        const y = 1.9 + (index % 2) * 1.6;
        return paint(only(block(x, x + wide, y, y + high, 0.3, 2.3, color), 'front', 'up', 'left', 'right'), 0.25);
      }),
      paint(rod([5, 1.6, 0], [7, 1.2, 0], 0.12, 0.12, STEEL, 4), 0.2),
      ...wheels([[-3.4, -2.2], [-3.4, 2.2], [3.4, -2.2], [3.4, 2.2]], 0.75, detail === 'low' ? 6 : 10),
    ],
    lights: [],
  };
};

/** 滾帶車：矮的底盤上一條斜的輸送帶，前端伸進貨艙，帶子上有幾件行李。車頭朝 +x，前端高。 */
const beltLoader: Rig = (detail) => {
  const [low, high] = [V(-13, 2.9, 0), V(13, 8.2, 0)];
  const bags = [[0.16, 0x23262c], [0.36, 0x5a2d28], [0.55, 0x2a4258], [0.8, 0x1b1d20]] as const;
  return {
    solid: [
      paint(block(-8, 8, 1, 2.7, -3, 3, YELLOW), 0.3),
      paint(duct(low, high, 3.2, 0.9, 0x5d6264), 0.25),
      paint(duct(low.clone().add(V(0, 0.9, 0)), high.clone().add(V(0, 0.9, 0)), 2.4, 0.08, 0x1b1c1e), 0.1),
      ...[-1.75, 1.75].map((z) => paint(rod([-9, 6.3, z], [12, 10.7, z], 0.09, 0.09, YELLOW, 4), 0.2)),
      paint(block(1.5, 3.4, 2.7, 6, 1.3, 2.9, 0x2a2e31), 0.2),
      ...bags.map(([t, color]) => {
        const at = low.clone().lerp(high, t);
        return paint(only(block(at.x - 1.2, at.x + 1.1, at.y + 1, at.y + 2.3, -0.8, 0.8, color), 'front', 'back', 'left', 'right', 'up'), 0.25);
      }),
      ...wheels([[-5.6, -2.8], [-5.6, 2.8], [5.6, -2.8], [5.6, 2.8]], 1.1, detail === 'low' ? 8 : 12),
    ],
    lights: [[[2.4, 6.4, 2.1], 0.26, [3.4, 1.5, 0.15]]],
  };
};

/** 加油車：短的車頭、橢圓的油罐、一圈紅漆、罐頂的走道。 */
const refueller: Rig = (detail) => {
  const sides = detail === 'low' ? 8 : 18;
  const shell = (x: number, size: number): Vector3[] => hoop(V(x, 6.6, 0), V(0, 3.1 * size, 0), V(0, 0, 3.7 * size), sides);
  return {
    solid: [
      paint(loft([[-18, 0.02], [-17.9, 0.72], [-17.2, 0.95], [-15.8, 1], [6.6, 1], [8, 0.95], [8.7, 0.72], [8.8, 0.02]].map(([x = 0, size = 0]) => shell(x, size)), true, 0x8d9396), 0.7),
      paint(loft([shell(-6.6, 1.012), shell(-5.2, 1.012)], true, 0xa32b22), 0.6),
      paint(block(-18, 9.6, 2.2, 3.4, -2.4, 2.4, 0x2b2f32), 0.2),
      paint(block(10.2, 16.6, 1.9, 5.2, -3.9, 3.9, WHITE), 0.5),
      paint(only(block(10.4, 15, 5.2, 8.7, -3.7, 3.7, 0x14181c), 'front', 'back', 'right'), 0.9),
      paint(block(10.2, 15.2, 8.5, 9, -3.8, 3.8, WHITE), 0.4),
      paint(only(block(-14, 5, 9.7, 9.9, -0.9, 0.9, STEEL), 'up', 'front', 'back'), 0.2),
      ...wheels([[-14.6, -3.2], [-14.6, 3.2], [-10.4, -3.2], [-10.4, 3.2], [12.8, -3.3], [12.8, 3.3]], 1.75, detail === 'low' ? 8 : 14),
    ],
    lights: [...headlights(16.7, 3.4, 2.9), [[12.6, 9.4, 0], 0.3, [3.6, 1.6, 0.15]]],
  };
};

/** 推飛機的拖車：很矮、很重，前後都有駕駛座；拖桿接到鼻輪。 */
const pushback: Rig = (detail) => ({
  solid: [
    paint(block(-10, 10, 1, 3.7, -4.4, 4.4, YELLOW), 0.3),
    paint(only(block(-9.9, -4.6, 3.7, 6.6, -3.9, 3.9, 0x14181c), 'front', 'back', 'left', 'right'), 0.9),
    paint(block(-10.1, -4.4, 6.4, 6.9, -4, 4, YELLOW), 0.3),
    paint(rod([-10, 1.7, 0], [-23, 1.4, 0], 0.22, 0.22, ORANGE, 6), 0.2),
    ...wheels([[-6.6, -3.9], [-6.6, 3.9], [6.6, -3.9], [6.6, 3.9]], 1.7, detail === 'low' ? 8 : 14),
  ],
  lights: [[[-7, 7.3, 0], 0.3, [3.6, 1.6, 0.15]]],
});

/** 送餐車：貨箱用剪刀架升到機門的高度。 */
const catering: Rig = (detail) => ({
  solid: [
    paint(block(-11, 6, 9, 17.4, -3.9, 3.9, WHITE), 0.35),
    paint(only(block(-11.1, 6.1, 11.6, 12.5, -3.95, 3.95, 0x2f6b56), 'front', 'back', 'left'), 0.35),
    paint(block(6, 9.4, 8.8, 9.2, -3.6, 3.6, STEEL), 0.2),
    ...[-3.2, 3.2].flatMap((z) => [paint(rod([-9.5, 3.2, z], [4.5, 9, z], 0.24, 0.24, 0x3a3f42, 4), 0.2), paint(rod([4.5, 3.2, z], [-9.5, 9, z], 0.24, 0.24, 0x3a3f42, 4), 0.2)]),
    paint(block(-11, 14, 2.2, 3.4, -2.8, 2.8, 0x2b2f32), 0.2),
    paint(block(7.4, 13.8, 1.9, 5, -3.8, 3.8, WHITE), 0.5),
    paint(only(block(7.6, 12.4, 5, 8.2, -3.6, 3.6, 0x14181c), 'front', 'back', 'right', 'up'), 0.9),
    ...wheels([[-8, -3.2], [-8, 3.2], [10.4, -3.3], [10.4, 3.3]], 1.65, detail === 'low' ? 8 : 14),
  ],
  lights: [[[10, 8.6, 0], 0.3, [3.6, 1.6, 0.15]]],
});

/** 登機梯車：沒有空橋的停機位用的。梯子頂端朝 +x。 */
const stairs: Rig = (detail) => ({
  solid: [
    paint(block(-13, 8, 1.6, 3, -3.2, 3.2, 0x2b2f32), 0.2),
    paint(duct(V(-14, 0.7, 0), V(9, 10.4, 0), 4.6, 0.8, STEEL), 0.3),
    paint(block(9, 13.6, 10.2, 10.9, -2.6, 2.6, STEEL), 0.3),
    ...[-2.4, 2.4].map((z) => paint(duct(V(-14, 2, z), V(9, 11.7, z), 0.12, 2.4, WHITE), 0.3)),
    ...[-3, 3].map((z) => paint(rod([7, 3, z * 0.8], [9.6, 10.2, z * 0.8], 0.2, 0.2, STEEL, 4), 0.2)),
    paint(block(3.4, 8.4, 3, 7, -3.1, -0.6, WHITE), 0.4),
    ...wheels([[-9, -2.8], [-9, 2.8], [5, -2.8], [5, 2.8]], 1.4, detail === 'low' ? 8 : 12),
  ],
  lights: [[[8, 9.6, 0], 0.22, [1.8, 1.6, 1.2]]],
});

/** 誰停在哪裡：x、z、車頭朝哪裡（0 = 北、90 = 東）。 */
const RIGS: readonly (readonly [rig: Rig, x: number, z: number, headingDeg: number])[] = [
  [tug, -14, -186, 262],
  [cart(1), 1, -184, 265],
  [cart(2), 13.4, -183.4, 268],
  [cart(3), 25.8, -184, 276],
  [refueller, 62, -184.5, 268],
  [pushback, 134, -226, 90],
  [catering, 24, -300, 288],
  [stairs, 352, -208, 0],
];
/** 離得遠、多半被擋住的車：手機上不畫。 */
const FAR_RIGS: typeof RIGS = [
  [cart(4), -36, -262, 200],
  [cart(5), -40.4, -274, 200],
  [tug, 262, -176, 95],
  [cart(6), 246.6, -177, 92],
  [cart(7), 234, -177, 88],
  [refueller, 330, -300, 200],
];

/** 三角錐：橘色、一圈反光白，圍著翼尖、引擎與機尾。 */
const CONES = [[48, -160], [55, -164], [66, -197], [90, -199], [-6, -216], [-6, -236], [44, -286], [-52, -214], [-70, -262], [196, -168], [306, -152], [330, -150]] as const;
/** 地勤：反光背心在燈下最亮。 */
const CREW = [[39, -203, 0], [30, -209, 2], [18, -194, 1], [74, -203, 3], [128, -213, 2], [8, -178, 4], [-28, -254, 1], [252, -188, 3]] as const;

export function apron(parts: FieldParts, detail: VehicleDetail): void {
  for (const { x, z, high } of MASTS) {
    mast(parts, x, z, high, detail);
  }
  for (const [rig, x, z, headingDeg] of detail === 'low' ? RIGS : [...RIGS, ...FAR_RIGS]) {
    const { solid, lights } = rig(detail);
    const turn = ((90 - headingDeg) * Math.PI) / 180;
    const put = (piece: BufferGeometry): BufferGeometry => piece.rotateY(turn).translate(x, GROUND, z);
    parts.solid.push(...solid.map(put));
    parts.glints.push(...lights.map(([at, size, color]) => put(glint(at, size, color))));
  }
  // 滾帶車對準前面那架飛機的貨艙門：在飛機自己的座標裡擺。
  const [first] = STANDS;
  if (first !== undefined) {
    const { solid, lights } = beltLoader(detail);
    const put = (piece: BufferGeometry): BufferGeometry => onStand(first)(piece.rotateY(-Math.PI / 2).translate(HOLD_X[first.size], GROUND, -20.4));
    parts.solid.push(...solid.map(put));
    parts.glints.push(...lights.map(([at, size, color]) => put(glint(at, size, color))));
  }
  const sides = detail === 'low' ? 5 : 8;
  for (const [x, z] of detail === 'low' ? CONES.slice(0, 6) : CONES) {
    parts.solid.push(paint(cylinder(0.08, 0.5, 2.3, x, GROUND + 0.1, z, ORANGE, sides), 0.2, 0.05), paint(tube(0.27, 0.38, 0.55, x, GROUND + 1.05, z, 0xd8d6cc, sides), 0.3, 0.05), paint(block(x - 0.65, x + 0.65, GROUND, GROUND + 0.12, z - 0.65, z + 0.65, 0x1c1c1c), 0.1));
  }
  for (const [x, z, dress] of detail === 'low' ? CREW.slice(0, 4) : CREW) {
    const trousers = [0x1d2430, 0x23262a, 0x1f2a24][dress % 3] ?? 0x1d2430;
    parts.solid.push(
      paint(cylinder(0.42, 0.34, 2.9, x, GROUND, z, trousers, 6), 0.1),
      paint(cylinder(0.5, 0.56, 2, x, GROUND + 2.8, z, dress % 2 === 0 ? 0xc2d62a : 0xe0641c, 7), 0.1, 0.08),
      paint(cylinder(0.3, 0.36, 0.85, x, GROUND + 4.95, z, 0xd9d2c4, 7), 0.2),
    );
  }
  // 登機廊南邊角落的鋁製貨櫃。
  for (const [x, z, tone] of [[158, -184, 1], [165.4, -183.4, 0.9], [172.6, -184.6, 0.96]] as const) {
    parts.solid.push(paint(block(x - 3.3, x + 3.3, 0.9, 6.2, z - 2.5, z + 2.5, shade(0x9ca0a2, tone)), 0.55), paint(block(x - 3.4, x + 3.4, 0.4, 0.9, z - 2.6, z + 2.6, YELLOW), 0.2), paint(only(block(x - 2.6, x + 2.6, 1.6, 5.7, z + 2.5, z + 2.58, 0x3a4a5c), 'front'), 0.15));
  }
}
