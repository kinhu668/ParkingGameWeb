// 5-5 溫泉旅館的裝飾：刻在樑上的雪花與棉花，和戶袋、山牆上的鏝繪（用鏝刀把上了色的灰泥一層一層堆起來的畫）。
// 每一層比後面的一層凸出來一點，簷下的燈照過去才有厚度。單位是英尺，朝 +Z。
import { Vector3, type BufferGeometry } from 'three';
import type { Rng } from '../core/rng';
import { tinge } from './backyardHouses';
import { cutout, oval, rim } from './nightNorthKit';
import { polygons, shade, type Point } from './partShapes';
import type { Spot } from './plazaStores';

/** 六出的雪花：一臂一臂的桿子，每一臂兩邊各一枝；中間一顆珠子。 */
export function snowflake([x, y, z]: Point, radius: number, color: number, low: boolean): BufferGeometry[] {
  /** 從中心往 deg 走 from 的地方長出來的一根：長 to、半寬 half，再偏 lean 度。 */
  const arm = (deg: number, from: number, to: number, half: number, lean = 0): Vector3[] => {
    const [turn, tilt] = [(deg * Math.PI) / 180, ((deg + lean) * Math.PI) / 180];
    const at = (along: number, across: number): Vector3 => new Vector3(
      x + radius * (Math.sin(turn) * from + Math.sin(tilt) * along + Math.cos(tilt) * across),
      y + radius * (Math.cos(turn) * from + Math.cos(tilt) * along - Math.sin(tilt) * across),
      z,
    );
    return [at(to, half), at(to, -half), at(0, -half), at(0, half)];
  };
  const arms = [0, 60, 120, 180, 240, 300].flatMap((deg) => [arm(deg, 0, 1, 0.09), ...(low ? [] : [arm(deg, 0.55, 0.36, 0.06, 55), arm(deg, 0.55, 0.36, 0.06, -55)])]);
  return [polygons(arms, color), cutout(oval(x, y, radius * 0.24, radius * 0.24, 0, 300, 5), z + 0.02, color)];
}

/** 一層灰泥：正面，與往後一點點的側面（low 不畫側面）。 */
const layer = (outline: readonly Spot[], z: number, color: number, thick = 0.07): BufferGeometry[] => {
  const side = rim(outline, z - thick, z, shade(color, 0.66));
  side.userData['side'] = true;
  return [cutout(outline, z, color), side];
};
const moved = (outline: readonly (readonly [number, number])[], [x, y]: Spot, scale = 1, flip = 1): Spot[] => {
  const line = outline.map(([u, v]): Spot => [x + flip * u * scale, y + v * scale]);
  return flip > 0 ? line : line.reverse();
};

const [CHALKY, INK, VERMILION, PINE, SAX] = [0xddd6c4, 0x2a2c33, 0xa83a26, 0x3f5f45, 0x6f8ba0] as const;

/** 飛過月亮前面的鶴，底下一叢積著雪的松。 */
function crane(low: boolean): BufferGeometry[] {
  const pine = ([x, y]: Spot, size: number): BufferGeometry[] => [
    ...layer(moved([[-1, 0], [1, 0], [0.86, 0.42], [0.45, 0.74], [0, 0.84], [-0.45, 0.74], [-0.86, 0.42]], [x, y], size), 0.14, PINE),
    ...layer(moved([[-0.8, 0.46], [0, 0.72], [0.8, 0.46], [0.5, 0.82], [0, 0.96], [-0.5, 0.82]], [x, y], size), 0.17, CHALKY),
    ...(low ? [] : [polygons([-60, -36, -12, 12, 36, 60].map((deg) => {
      const [sin, cos] = [Math.sin((deg * Math.PI) / 180), Math.cos((deg * Math.PI) / 180)];
      return [new Vector3(x - 0.03, y + 0.04, 0.155), new Vector3(x + 0.03, y + 0.04, 0.155), new Vector3(x + sin * size * 0.8, y + cos * size * 0.52, 0.155)];
    }), shade(PINE, 1.6))]),
  ];
  return [
    ...layer(oval(0.95, 0.75, 1.3, 1.3, 0, 337.5, 15), 0.06, 0xc19a52),
    ...pine([-1.5, -1.95], 0.8), ...pine([0.1, -2.2], 0.95), ...pine([1.6, -1.9], 0.74),
    ...layer([[-0.3, 0.3], [0.5, 0.35], [0.95, 1], [1.1, 1.9], [0.85, 2.35], [0.3, 1.7], [-0.15, 1]], 0.12, shade(CHALKY, 0.86)),
    ...layer([[-1, 0.2], [-1.72, 0.22], [-1.95, -0.02], [-1.5, -0.22], [-1, -0.1]], 0.12, INK),
    ...layer([[-2.9, -0.46], [-1.4, -0.16], [-1.4, -0.06], [-2.9, -0.36]], 0.11, INK, 0.04),
    ...layer([[0.8, 0], [1.3, 0.15], [1.75, 0.45], [2.15, 0.72], [2.08, 0.9], [1.65, 0.66], [1.2, 0.42], [0.8, 0.3]], 0.17, INK),
    ...layer([[-1.1, 0.06], [-0.5, -0.24], [0.3, -0.3], [0.95, 0], [0.9, 0.26], [0.2, 0.46], [-0.6, 0.36]], 0.2, CHALKY),
    ...layer(oval(2.2, 0.84, 0.18, 0.14, 0, 315, 7), 0.2, CHALKY), cutout(oval(2.2, 0.96, 0.11, 0.06, 0, 300, 5), 0.215, VERMILION),
    ...layer([[2.34, 0.76], [2.95, 0.9], [2.34, 0.9]], 0.18, 0x6f6a4c, 0.04),
    ...layer([
      [-2.3, 2.35], [-2, 1.9], [-2.14, 1.68], [-1.74, 1.42], [-1.8, 1.16], [-1.4, 0.92], [-1.4, 0.66], [-0.9, 0.2], [0.1, 0.1], [0.6, 0.4], [0.1, 1], [-0.7, 1.7], [-1.7, 2.3],
    ], 0.26, CHALKY),
    ...(low ? [] : [[-2.3, 2.35, -1.5, 1.86], [-2.14, 1.68, -1.2, 1.4], [-1.8, 1.16, -0.9, 0.98]].map(([a = 0, b = 0, c = 0, d = 0]) =>
      cutout([[a, b], [a + 0.24, b - 0.34], [c, d]], 0.275, INK))),
  ];
}

/** 棉花：彎彎的枝子、裂開的殼裡一團一團的棉絮、分成三瓣的葉子。 */
function cottonBranch(low: boolean): BufferGeometry[] {
  const leaf: readonly Spot[] = [[0, 0], [0.32, -0.12], [0.86, 0.02], [0.52, 0.2], [0.78, 0.62], [0.34, 0.44], [0.16, 0.86], [-0.02, 0.4]];
  const boll = ([x, y]: Spot, size: number): BufferGeometry[] => [
    ...layer(moved([[-0.72, -0.1], [-0.3, -0.62], [0.3, -0.62], [0.72, -0.1], [0.36, -0.2], [0, -0.06], [-0.36, -0.2]], [x, y], size), 0.2, 0x7d5a35),
    ...[[-0.3, 0.06, 0.4], [0.3, 0.08, 0.4], [0, 0.36, 0.42], [0, -0.08, 0.36]].flatMap(([u = 0, v = 0, r = 0], index) =>
      layer(oval(x + u * size, y + v * size, r * size, r * size, 0, 324, low ? 6 : 9), 0.24 + 0.03 * index, shade(CHALKY, 1 - 0.04 * index))),
  ];
  return [
    ...layer([[-2.3, -2.1], [-2.12, -2.2], [-1, -0.8], [0.2, 0.2], [1.9, 1.5], [1.82, 1.62], [0, 0.32], [-1.16, -0.68]], 0.08, 0x6b4a2c),
    ...layer([[-0.62, -0.42], [-0.5, -0.48], [-0.86, 1.2], [-0.96, 1.18]], 0.08, 0x6b4a2c), ...layer([[0.16, 0.24], [0.2, 0.1], [1.5, -0.62], [1.54, -0.52]], 0.08, 0x6b4a2c),
    ...layer(moved(leaf, [-1.4, -1.1], 1.1, -1), 0.11, 0x55704a), ...layer(moved(leaf, [0.5, 0.5], 0.95, -1), 0.12, 0x6a8452),
    ...layer(moved(leaf, [0.4, 0.1], 0.9), 0.11, 0x55704a), ...layer(moved(leaf, [-0.8, -0.72], 0.9), 0.12, 0x6a8452),
    ...boll([-0.95, 1.5], 0.95), ...boll([1.95, 1.75], 1), ...boll([1.7, -0.7], 0.86),
  ];
}

/** 雪輪：邊緣六個凹口的圓，三個疊在一起，最大的裡面一朵雪花。 */
function snowWheels(low: boolean): BufferGeometry[] {
  const steps = low ? 24 : 60;
  const wheel = ([x, y]: Spot, radius: number): Spot[] => Array.from({ length: steps }, (_, index) => {
    const angle = (index / steps) * Math.PI * 2;
    const reach = radius * (0.8 + 0.2 * Math.abs(Math.cos(3 * angle)) ** 0.45);
    return [x + reach * Math.cos(angle), y + reach * Math.sin(angle)];
  });
  return [
    ...layer(wheel([-1.15, -0.85], 1.25), 0.08, SAX), ...layer(wheel([1.25, -1.05], 0.92), 0.1, 0xc6a05a),
    ...layer(wheel([0.25, 0.65], 1.6), 0.18, CHALKY), ...layer(wheel([0.25, 0.65], 1.34), 0.2, 0x44607e, 0.03),
    ...snowflake([0.25, 0.65, 0.23], 1.02, CHALKY, low), ...(low ? [] : snowflake([-1.45, -1.15, 0.1], 0.5, CHALKY, low)),
  ];
}

/** 波上的兔子：月亮前面跳過一排浪頭，浪尖捲起來、飛著水沫。 */
function rabbit(low: boolean): BufferGeometry[] {
  const curl: readonly Spot[] = [
    [-1.5, -1.1], [1.5, -1.1], [1.2, -0.55], [0.75, -0.1], [0.3, 0.24], [-0.2, 0.42], [-0.68, 0.36], [-0.96, 0.1], [-0.92, -0.16], [-0.7, -0.24], [-0.56, -0.08],
    [-0.6, 0.08], [-0.36, 0.12], [-0.2, -0.04], [-0.3, -0.3], [-0.72, -0.56],
  ];
  const foam: readonly Spot[] = [[-0.84, 0.06], [-0.6, 0.24], [-0.2, 0.28], [0.24, 0.12], [0.3, 0.24], [-0.2, 0.42], [-0.68, 0.36], [-0.96, 0.1]];
  const wave = (at: Spot, size: number, z: number, color: number): BufferGeometry[] =>
    [...layer(moved(curl, at, size), z, color), ...layer(moved(foam, at, size), z + 0.04, CHALKY, 0.04)];
  const ear: readonly Spot[] = [[-1.05, 1.05], [-0.72, 1.02], [-0.1, 1.34], [0.42, 1.72], [0.3, 1.8], [-0.35, 1.62], [-0.85, 1.38]];
  const far = shade(CHALKY, 0.8);
  return [
    ...layer(oval(0.55, 0.95, 1.5, 1.5, 0, 345, 23), 0.05, 0xc19a52),
    ...wave([1.55, -1.15], 1, 0.09, 0x44607e), ...wave([-1.5, -1.3], 1.05, 0.09, 0x44607e), ...wave([0.35, -1.62], 1.05, 0.14, SAX),
    ...wave([-2, -2], 0.8, 0.19, SAX), ...wave([2, -2], 0.8, 0.19, SAX),
    ...(low ? [] : [[-1.05, -0.72, 0.09], [-0.75, -0.5, 0.06], [0.6, -1, 0.07], [-2.35, -1, 0.07], [1, -0.55, 0.06]].flatMap(([x = 0, y = 0, r = 0]) =>
      layer(oval(x, y, r, r, 0, 300, 5), 0.2, CHALKY, 0.05))),
    ...layer([[0.55, 0.1], [0.9, -0.3], [1.45, -0.62], [2, -0.7], [2.06, -0.54], [1.62, -0.36], [1.35, 0], [1.2, 0.4]], 0.16, far),
    ...layer([[-0.9, 0.5], [-1.35, 0.1], [-1.95, -0.12], [-1.92, -0.28], [-1.3, -0.18], [-0.55, 0.05], [-0.35, 0.3]], 0.16, far), ...layer(moved(ear, [-0.12, 0.1]), 0.16, far),
    ...layer([[-1, 0.35], [-0.55, 0.06], [0.1, 0], [0.75, 0.02], [1.2, 0.22], [1.36, 0.62], [1.12, 1], [0.6, 1.2], [0, 1.16], [-0.5, 1.02], [-0.95, 0.92]], 0.24, CHALKY, 0.12),
    ...layer(oval(1.42, 0.86, 0.2, 0.17, 0, 315, 7), 0.22, CHALKY), ...layer(oval(-1.25, 0.84, 0.44, 0.34, 0, 330, 11), 0.28, CHALKY), ...layer(ear, 0.3, CHALKY),
    cutout([[-0.7, 1.14], [-0.1, 1.42], [0.2, 1.64], [-0.3, 1.5], [-0.7, 1.26]], 0.315, 0xcd9682), cutout(oval(-1.36, 0.92, 0.07, 0.07, 0, 300, 5), 0.295, VERMILION),
  ];
}

export type Motif = 'crane' | 'cotton' | 'snow' | 'rabbit';
const MOTIFS: Readonly<Record<Motif, (low: boolean) => BufferGeometry[]>> = { crane, cotton: cottonBranch, snow: snowWheels, rabbit };

/** 一幅鏝繪，中心在 (x, y)、底貼著 z；scale 1 大約 5 ft 見方。放進 parts.stucco。 */
export const relief = (motif: Motif, [x, y, z]: Point, scale: number, low: boolean, rng: Rng): BufferGeometry[] =>
  MOTIFS[motif](low).filter((piece) => !low || piece.userData['side'] !== true).map((piece) => tinge(piece.scale(scale, scale, 1).translate(x, y, z), () => 0.92 + 0.12 * rng()));
