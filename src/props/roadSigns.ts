// 擋在路上的牌子：停車場客滿的拒馬（fullSign）與施工牌（roadWorkSign）。
// 單位是英尺，正面朝 +Z，y = 0 是地面。
import { SphereGeometry, Vector3, type BufferGeometry } from 'three';
import { createRng } from '../core/rng';
import { PROP_SIGNS, signText } from '../level/environmentSigns';
import { turned } from './alleyKit';
import { tinge } from './backyardHouses';
import { cloth, type FurnitureParts, GALVANISED, lampLight, type LampLight, oval, skin, solid } from './furnitureShapes';
import { dot, glowing } from './interiorKit';
import { tinted } from './lotProps';
import { bar, block, cylinder, lerp, only, polygons, rod, shade } from './partShapes';
import { lettering } from './signLetters';
import { disc, panel, type BuildingOptions } from './storefrontKit';

const RED = 0xa8201b;
const WHITE = 0xd6d3c8;
const ORANGE = 0xe0601a;
const INK = 0x1b1a19;

// ── LOT FULL 的拒馬 ──────────────────────────────────────────────────────

/** 整座拒馬：半寬、兩個 A 字腳架的位置、橫板的上緣與下緣、整面往後靠多少（弧度）。 */
const BARRICADE = { half: 4.5, legs: 3.5, rails: [[0.98, 1.65], [2.1, 2.77]], lean: 0.075 } as const;
const AMBER: LampLight = { day: [0.62, 0.27, 0.03], night: [5.8, 1.9, 0.12], nightLow: [1.5, 0.52, 0.03] };

/** 沿著直線 x = edge 切掉一邊（keep 是留下來的那一側）。 */
function cut(outline: readonly Vector3[], edge: number, keep: 1 | -1): Vector3[] {
  return outline.flatMap((from, index) => {
    const to = outline[(index + 1) % outline.length] ?? from;
    const [a, b] = [(from.x - edge) * keep, (to.x - edge) * keep];
    return [...(a >= 0 ? [from] : []), ...(a * b < 0 ? [from.clone().lerp(to, a / (a - b))] : [])];
  });
}

/** 45° 的反光斜條，寬 6 吋、間隔 6 吋；上緣往 lean 那一邊偏，兩端照板子切齊。 */
function diagonals(x0: number, x1: number, y0: number, y1: number, z: number, lean: 1 | -1, color: number): BufferGeometry {
  const rise = y1 - y0;
  const faces: Vector3[][] = [];
  for (let start = x0 - 1; start < x1 + 1; start += 1) {
    const stripe = [new Vector3(start, y0, z), new Vector3(start + 0.5, y0, z), new Vector3(start + 0.5 + lean * rise, y1, z), new Vector3(start + lean * rise, y1, z)];
    const inside = cut(cut(stripe, x0, 1), x1, -1);
    if (inside.length > 2) {
      faces.push(inside);
    }
  }
  return polygons(faces, color);
}

/** 沙包躺在地上的截面，沿著長度一圈一圈：[位置 0–1, 半高, 半寬]；一頭是車縫的扁邊，另一頭束起來。 */
const SANDBAG = [[0, 0.03, 0.2], [0.05, 0.1, 0.26], [0.18, 0.19, 0.3], [0.42, 0.21, 0.29], [0.68, 0.19, 0.31], [0.86, 0.13, 0.25], [0.94, 0.06, 0.1], [1, 0.09, 0.13]] as const;

/** 沙包：沿著 x 躺在地上，布面微微皺。 */
function sandbag(x: number, z: number, length: number, color: number, low: boolean, seed: number): BufferGeometry {
  const rng = createRng(seed);
  const rings = SANDBAG.filter((_, index) => !low || index % 2 === 0).map(([t, high, wide]) =>
    oval(0, 0, 0, high, wide, 2.7, low ? 5 : 10).map((point) => new Vector3(x + (t - 0.5) * length, Math.max(0, (point.x + high) * (0.94 + 0.12 * rng())), z + point.z * (0.94 + 0.12 * rng()))),
  );
  return tinge(skin(rings, color), (_x, y) => 0.6 + 0.95 * y + 0.12 * rng());
}

/** 電池警示燈：黃色的電池盒，上面一顆前後都看得到的琥珀色圓燈；燈心離地 3.28 ft。 */
function warningLamp(parts: FurnitureParts, x: number, options: BuildingOptions): void {
  const { detail } = options;
  const low = detail === 'low';
  const [y, radius, half] = [3.28, 0.27, 0.075];
  parts.trim.push(solid(detail)(x - 0.24, x + 0.24, 2.74, 3.04, -0.15, 0.13, 0.035, 0xc99a1c));
  parts.trim.push(cylinder(radius + 0.03, radius + 0.03, 2 * half, 0, -half, 0, 0x2a2b2a, low ? 7 : 18).rotateX(Math.PI / 2).translate(x, y, 0));
  const light = lampLight(AMBER, options);
  for (const side of [1, -1]) {
    const face = low
      ? dot(0, 0, 0.01, radius, 0xffffff, 8)
      : tinted(new SphereGeometry(0.62, 16, 5, 0, Math.PI * 2, 0, Math.asin(radius / 0.62)).rotateX(Math.PI / 2).translate(0, 0, -0.558), 0xffffff);
    // 菲涅耳透鏡：中心最亮，往外一圈亮一圈暗。
    const lens = tinge(glowing(face, light), (px, py) => 1.1 - 0.62 * (Math.hypot(px, py) / radius) + 0.1 * Math.cos((Math.hypot(px, py) / radius) * 15.7));
    parts.inside.push(lens.rotateY(side > 0 ? 0 : Math.PI).translate(x, y, side * half));
  }
}

export function fullSign(parts: FurnitureParts, options: BuildingOptions): void {
  const { detail } = options;
  const low = detail === 'low';
  const make = solid(detail);
  const { half, legs, rails, lean } = BARRICADE;
  /** 前面這一片（橫板與牌子）是直立著做的，再一起往後靠。 */
  const leaning = (piece: BufferGeometry): BufferGeometry => piece.rotateX(-lean).translate(0, 0, 0.31);
  /** 貼了反光膜的面：低、中畫質沒有真的車頭燈照過來，晚上直接畫亮。 */
  const sheeting = low && options.lampsLit ? 2.8 : 1;
  const reflective = (piece: BufferGeometry): BufferGeometry => tinge(leaning(piece), () => sheeting);
  for (const [y0, y1] of rails) {
    parts.trim.push(reflective(make(-half, half, y0, y1, -0.035, 0.035, 0.015, WHITE)), reflective(diagonals(-half, 0, y0, y1, 0.041, 1, RED)), reflective(diagonals(0, half, y0, y1, 0.041, -1, RED)));
  }
  for (const side of [-1, 1]) {
    const x = side * legs;
    parts.rust.push(
      leaning(block(x - 0.075, x + 0.075, 0.04, 2.9, -0.185, -0.035, GALVANISED)),
      bar([x, 0.04, -0.36], [x, 2.86, 0.06], 0.13, GALVANISED),
      bar([x, 0.62, -0.28], [x, 0.62, 0.2], 0.08, shade(GALVANISED, 0.85)),
    );
    parts.trim.push(sandbag(x - side * 0.12, -0.02, 1.7, side < 0 ? 0xa39677 : 0x988c70, low, side + 40));
    warningLamp(parts, x, options);
  }
  // 中間的牌子：紅底白字、一圈白邊，鎖在兩條橫板上。
  const [w, y0, y1] = [1.42, 0.92, 2.86];
  const face = 0.112;
  parts.trim.push(reflective(make(-w, w, y0, y1, 0.045, face, 0.025, RED)));
  const edge = (x0: number, x1: number, low0: number, high0: number): BufferGeometry => reflective(panel(x0, x1, low0, high0, face + 0.006, WHITE));
  parts.trim.push(edge(-w + 0.07, w - 0.07, y1 - 0.12, y1 - 0.07), edge(-w + 0.07, w - 0.07, y0 + 0.07, y0 + 0.12), edge(-w + 0.07, -w + 0.12, y0 + 0.12, y1 - 0.12), edge(w - 0.12, w - 0.07, y0 + 0.12, y1 - 0.12));
  signText('city_street', 'LOT FULL')
    .split(' ')
    .forEach((word, line) => parts.trim.push(reflective(lettering(word, { x: 0, y: 1.94 - 0.83 * line, z: face + 0.006, height: 0.7, depth: 0, color: 0xc9c6bb, tracking: 0.16 }, detail))));
  if (low) {
    return;
  }
  // 螺栓：牌子四顆、每條橫板兩端各兩顆；腳架上一排沖孔。
  const bolt = (x: number, y: number, z: number): void => {
    parts.rust.push(leaning(disc(0.035, 0, 0, 0, 0x8b8e8c, 6).rotateX(Math.PI / 2).translate(x, y, z)));
  };
  for (const side of [-1, 1]) {
    for (const [y] of rails) {
      bolt(side * 1.15, y + 0.33, face + 0.012);
      bolt(side * legs, y + 0.2, 0.05);
      bolt(side * legs, y + 0.47, 0.05);
    }
    for (let y = 0.25; y < 2.85; y += 0.17) {
      if (!rails.some(([low0, high0]) => y > low0 - 0.03 && y < high0 + 0.03)) {
        parts.rust.push(leaning(panel(side * legs - 0.022, side * legs + 0.022, y, y + 0.044, -0.03, 0x232526)));
      }
    }
  }
}

// ── ROAD WORK AHEAD ─────────────────────────────────────────────────────

/** 捲起來收的菱形布牌：中心的高度、中心到尖角。 */
const DIAMOND = { y: 3.36, reach: 2 } as const;

/** 布面上 (x, y) 的深度：四個角撐在十字的玻璃纖維條上，條與條之間的布微微鼓起。low 的格子太疏，鼓起來會蓋住字，所以是平的。 */
const billow = (x: number, y: number, low: boolean): number => 0.13 + (low ? 0 : 0.06 * Math.abs(x * (y - DIAMOND.y)));

/** 菱形上的一點：a、b 是沿著兩組邊的方向（−1 到 1）；沒有撐著的邊往裡收一點。 */
function onDiamond(a: number, b: number, lift: number, low: boolean): Vector3 {
  const [wide, narrow] = [Math.max(Math.abs(a), Math.abs(b)), Math.min(Math.abs(a), Math.abs(b))];
  const reach = (DIAMOND.reach / 2) * (1 - 0.05 * wide ** 2 * (1 - narrow ** 2));
  const [x, y] = [(a - b) * reach, DIAMOND.y + (a + b) * reach];
  return new Vector3(x, y, billow(x, y, low) + lift);
}

/** 牌子頂上斜斜往外插的一面小旗：桿子從牌子的頂端上去，布從桿子的上半截垂下來。 */
function flag(parts: FurnitureParts, side: 1 | -1, low: boolean): void {
  const [foot, tip] = [new Vector3(side * 0.05, 5.15, 0.04), new Vector3(side * 0.78, 6.5, -0.05)];
  parts.trim.push(rod([foot.x, foot.y, foot.z], [tip.x, tip.y, tip.z], 0.024, 0.016, 0xb99c66, low ? 3 : 5));
  const down = foot.clone().sub(tip).normalize();
  const hung = (u: number, v: number): Vector3 => {
    const wave = Math.sin(u * 5.2 + v * 1.6 + side) * 0.11 * u;
    return tip.clone().addScaledVector(down, 0.03 + 1.12 * v).add(new Vector3(side * 1.12 * u * (1 - 0.1 * v), -0.42 * u * u - 0.14 * u, wave));
  };
  parts.matte.push(cloth(low ? 2 : 4, low ? 1 : 3, hung, 0xd2461a));
}

export function roadWorkSign(parts: FurnitureParts, { detail }: BuildingOptions): void {
  const low = detail === 'low';
  const make = solid(detail);
  const steps = low ? 2 : 6;
  parts.matte.push(cloth(steps, steps, (u, v) => onDiamond(u * 2 - 1, v * 2 - 1, 0, low), ORANGE));
  // 一圈黑框：四邊各一條，照著布的邊往裡退。
  for (let quarter = 0; quarter < 4; quarter += 1) {
    const [cos, sin] = [[1, 0], [0, 1], [-1, 0], [0, -1]][quarter] as [number, number];
    const edge = (u: number, v: number): Vector3 => {
      const inset = 0.9 - 0.045 * v;
      const along = (u * 2 - 1) * inset;
      return onDiamond(cos * inset - sin * along, sin * inset + cos * along, 0.025, low);
    };
    parts.matte.push(cloth(low ? 1 : 6, 1, edge, INK, false));
  }
  PROP_SIGNS.roadWork.split(' ').forEach((word, line) => {
    const letters = lettering(word, { x: 0, y: DIAMOND.y + 0.35 - 0.55 * line, z: 0, height: 0.4, depth: 0, color: INK }, detail);
    const positions = letters.getAttribute('position');
    for (let index = 0; index < positions.count; index += 1) {
      positions.setZ(index, billow(positions.getX(index), positions.getY(index), low) + 0.014);
    }
    parts.matte.push(letters);
  });
  flag(parts, -1, low);
  flag(parts, 1, low);
  // 腳架：鐵座、四根往外撐開的伸縮腳、兩根彈簧，上面是撐著布牌的直桿與橫桿。
  const [seat, dark] = [0.6, 0x2b2d2e];
  parts.trim.push(make(-0.27, 0.27, seat - 0.16, seat + 0.14, -0.17, 0.17, 0.04, dark), make(-0.24, 0.24, 1.2, 1.32, -0.11, 0.11, 0.03, dark));
  for (const [x, z] of [[1.52, 1.22], [-1.48, 1.3], [1.42, -1.32], [-1.55, -1.18]] as const) {
    const knee = [x * 0.52, lerp(seat, 0.05, 0.48), z * 0.52] as const;
    const sides = ['left', 'right', 'up', 'down'] as const;
    parts.rust.push(only(bar([x * 0.08, seat, z * 0.08], knee, 0.12, GALVANISED), ...sides), only(bar([x * 0.48, lerp(seat, 0.05, 0.44), z * 0.48], [x, 0.05, z], 0.08, shade(GALVANISED, 0.92)), ...sides));
    if (!low) {
      parts.trim.push(block(x - 0.09, x + 0.09, 0, 0.09, z - 0.09, z + 0.09, 0x1c1d1d));
    }
  }
  for (const x of low ? [0] : [-0.12, 0.12]) {
    const outline = low ? ([[0.2, 0], [0.2, 0.46]] as const) : ([0, 1, 2, 3, 4, 5, 6] as const).map((turn) => [turn % 2 === 0 ? 0.062 : 0.095, turn * 0.077] as const);
    parts.rust.push(turned(outline, x, seat + 0.14, 0, 0x4a4c4b, low ? 5 : 6));
  }
  parts.rust.push(block(-0.05, 0.05, 1.32, DIAMOND.y + DIAMOND.reach - 0.06, -0.03, 0.07, shade(GALVANISED, 0.95)));
  parts.trim.push(only(block(-1.9, 1.9, DIAMOND.y - 0.035, DIAMOND.y + 0.035, 0.075, 0.115, 0xd0cdbf), 'back', 'up', 'down', 'left', 'right'));
}
