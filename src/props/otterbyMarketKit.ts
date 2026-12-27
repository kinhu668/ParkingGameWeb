// 4-1 超市共用的尺寸與形狀：屋頂是一整片圓弧，封板、木頭拱、玻璃的上緣都照同一個圓心往裡退，所以處處平行。
// 單位是英尺。本地座標：正面的外緣是 z = 0、朝 +Z（停車場）；x 往看的人的右手邊，原點在正面的中點；y = 0 是店前走道的頂面。
import { Vector3, type BufferGeometry } from 'three';
import type { VehicleDetail } from '../render/quality';
import { polygons } from './partShapes';
import { lettering } from './signLetters';
import { panel, stain } from './storefrontKit';
import { meshOf } from './tubes';

export type Span = readonly [from: number, to: number];

/** 屋簷在 x = ±EAVE，離走道 SPRING 高；最高點 CROWN。 */
export const EAVE = 60.5;
const [SPRING, CROWN] = [12.8, 30];
const RADIUS = (EAVE ** 2 + (CROWN - SPRING) ** 2) / (2 * (CROWN - SPRING));
const CENTER_Y = CROWN - RADIUS;

/** 從屋頂表面往裡數，每一層的底面有多深：木板、檁條、木頭拱。檁條架在拱上，板子釘在檁條上。 */
export const DEPTH = { plank: 0.5, purlin: 1.6, arch: 4.2 } as const;

/** 屋頂的前緣與後緣；玻璃與它外面那一道拱在 GLASS_Z。 */
export const ROOF = { front: 5.5, back: -86 } as const;
export const GLASS_Z = -2.7;

/** 正面玻璃的直框，一格 7.2 ft；檁條也排在同樣的位置，屋頂的重量直直往下。 */
export const MULLIONS: readonly number[] = Array.from({ length: 16 }, (_, index) => -54 + 7.2 * index);

/** 玻璃兩旁的石牆：從這裡到側牆。 */
export const PIER: Span = [54, 60.1];
/** 平的雨遮：底面、頂面、前緣。 */
export const CANOPY = { low: 9.3, high: 11, front: 4 } as const;

/** timber 是立著的木頭：屋簷的陰影裡只照到藍藍的天光，底色要偏紅，看起來才跟朝下的木板（wood）同一種木頭。 */
export const COLORS = { white: 0xddd8ca, blue: 0x7fa3b4, wood: 0xc08a50, timber: 0xe5823c, red: 0x961a10, steel: 0x70767a, block: 0xc3b9a2 } as const;

/** 離屋頂表面 depth 的那一層，在 x 的地方有多高。 */
export const arcY = (x: number, depth: number): number => CENTER_Y + Math.sqrt((RADIUS - depth) ** 2 - x * x);

/** 弧上的一點：angle 是離最高點幾弧度，往右是正的。 */
const onArc = (angle: number, depth: number): readonly [x: number, y: number] => [
  (RADIUS - depth) * Math.sin(angle),
  CENTER_Y + (RADIUS - depth) * Math.cos(angle),
];
const angleOf = (x: number, depth: number): number => Math.asin(x / (RADIUS - depth));

/** 屋簷的端頭順著半徑切：depth 那一層從哪裡到哪裡。 */
export function eaveCut(depth: number): Span {
  const [x] = onArc(angleOf(EAVE, 0), depth);
  return [-x, x];
}

/** 屋簷正面封板的斷面，朝外；side 是 -1（左）或 1（右）。 */
export function eaveCap(side: number, [depth0, depth1]: Span, [z0, z1]: Span, color: number): BufferGeometry {
  const at = (depth: number, z: number): Vector3 => new Vector3(...onArc(side * angleOf(EAVE, 0), depth), z);
  return polygons([[at(depth0, z1), at(depth1, z1), at(depth1, z0), at(depth0, z0)]], color, new Vector3(0, 0, z0));
}

/**
 * 跟著屋頂彎的一片，左右 x0–x1、前後 z0–z1；法線照圓弧給，看不到一段一段的折線。
 * @param facing up 朝天空（屋頂），down 朝地面（屋簷底、店裡的天花板）
 */
export function arcSheet([x0, x1]: Span, [z0, z1]: Span, depth: number, facing: 'up' | 'down', steps: number, color: number): BufferGeometry {
  const out = facing === 'up' ? 1 : -1;
  const [from, to] = [angleOf(x0, depth), angleOf(x1, depth)];
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  for (let step = 0; step <= steps; step += 1) {
    const angle = from + ((to - from) * step) / steps;
    const [x, y] = onArc(angle, depth);
    for (const z of [z1, z0]) {
      positions.push(x, y, z);
      normals.push(out * Math.sin(angle), out * Math.cos(angle), 0);
    }
    if (step < steps) {
      const [near, far, nextNear, nextFar] = [step * 2, step * 2 + 1, step * 2 + 2, step * 2 + 3];
      indices.push(...(out > 0 ? [near, nextNear, nextFar, near, nextFar, far] : [near, nextFar, nextNear, near, far, nextFar]));
    }
  }
  return meshOf(positions, normals, indices, color);
}

/** 立著的一片，朝 +Z：上緣在 depth 那一層弧上，下緣照 low 給（另一層弧，或水平的一條線）。 */
function standing(x0: number, x1: number, depth: number, z: number, steps: number, color: number, low: (angle: number, x: number) => readonly [number, number]): BufferGeometry {
  const [from, to] = [angleOf(x0, depth), angleOf(x1, depth)];
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  for (let step = 0; step <= steps; step += 1) {
    const angle = from + ((to - from) * step) / steps;
    const [x, y] = onArc(angle, depth);
    positions.push(x, y, z, ...low(angle, x), z);
    normals.push(0, 0, 1, 0, 0, 1);
    if (step < steps) {
      const [top, bottom, nextTop, nextBottom] = [step * 2, step * 2 + 1, step * 2 + 2, step * 2 + 3];
      indices.push(bottom, nextBottom, nextTop, bottom, nextTop, top);
    }
  }
  return meshOf(positions, normals, indices, color);
}

/** 弧形的帶子，從 depth0 那一層到 depth1 那一層：屋簷的封板、木頭拱的一面。 */
export const arcBand = ([x0, x1]: Span, [depth0, depth1]: Span, z: number, steps: number, color: number): BufferGeometry =>
  standing(x0, x1, depth0, z, steps, color, (angle) => onArc(angle, depth1));

/** 從 y0 往上一直到弧的牆或玻璃。 */
export const arcWall = ([x0, x1]: Span, y0: number, depth: number, z: number, steps: number, color: number): BufferGeometry =>
  standing(x0, x1, depth, z, steps, color, (_angle, x) => [x, y0]);

/** 鐵皮接縫底下一條細細的水痕，從 y 往下流 reach 那麼長。 */
export const seep = (x: number, y: number, reach: number, z: number, seed: number): BufferGeometry =>
  stain(0, 0, y, 1, reach, z, seed).scale(0.4, 1, 1).translate(x, 0, 0);

/** 超市的價錢：元寫得大；分寫得小、抬高，底下一道線。不到一元的只寫分，後面一個 ¢。 */
export function price(amount: number, { x, y, z, height, color }: { x: number; y: number; z: number; height: number; color: number }, detail: VehicleDetail): BufferGeometry[] {
  const write = (text: string, right: number, up: number, size: number): BufferGeometry =>
    lettering(text, { x: x + right * height, y: y + up * height, z, height: size * height, depth: 0, color, tracking: 0.1 }, detail);
  const bar = (right: number, halfWide: number, low: number, high: number): BufferGeometry =>
    panel(x + (right - halfWide) * height, x + (right + halfWide) * height, y + low * height, y + high * height, z, color);
  const [dollars, cents] = [Math.floor(amount / 100), String(amount % 100).padStart(2, '0')];
  return dollars > 0
    ? [write(String(dollars), -0.42, 0, 1), write(cents, 0.36, 0.42, 0.58), bar(0.36, 0.38, 0.24, 0.32)]
    : [write(cents, -0.24, 0, 1), write('C', 0.72, 0.42, 0.5), bar(0.72, 0.035, 0.34, 1)];
}

/** 順著屋頂前後走的一根方木或方鋼，跟著弧傾斜；頂面貼著 depth0 那一層，看得到底面與兩側。 */
export function purlin(x: number, [depth0, depth1]: Span, width: number, [z0, z1]: Span, color: number): BufferGeometry {
  const angle = angleOf(x, depth0);
  const corner = (side: number, depth: number, z: number): Vector3 => {
    const [cx, cy] = onArc(angle, depth);
    return new Vector3(cx + ((side * width) / 2) * Math.cos(angle), cy - ((side * width) / 2) * Math.sin(angle), z);
  };
  const run = (a: readonly [number, number], b: readonly [number, number]): Vector3[] => [corner(...a, z1), corner(...b, z1), corner(...b, z0), corner(...a, z0)];
  return polygons(
    [run([-1, depth0], [-1, depth1]), run([-1, depth1], [1, depth1]), run([1, depth1], [1, depth0])],
    color,
    corner(0, (depth0 + depth1) / 2, (z0 + z1) / 2),
  );
}
