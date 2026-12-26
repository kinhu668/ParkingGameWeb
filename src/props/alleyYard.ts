// 後巷西側中間那一段（alleyWest.ts）：東拼西補的鐵皮圍籬、拉上的滑門、往院子裡傾的刺鐵絲，圍籬後面商店的背面。
// 都朝東做成朝 +Z：本地 x 是從 z 44 往北數的英尺。圍籬的 z = 0 是碰撞的邊（x −10），整片往後退，柱子才不會凸進巷子。
import { BufferAttribute, BufferGeometry, Color, Vector3 } from 'three';
import type { Rng } from '../core/rng';
import type { LightPanel } from '../render/lightBake';
import type { VehicleDetail } from '../render/quality';
import { EAST, RIDGED, bent, damp, place, spans, streaks, type AlleyParts } from './alleyKit';
import { domeLamp, glowPanel, mixed } from './alleyWindows';
import { bar, block, only, roller, type Point } from './partShapes';
import { airConditioner, louver, MEMBRANE, panel, roofVent, tube, type BuildingBlock } from './storefrontKit';
import { cable } from './streetDetails';
import { pipe } from './tubes';
import { polygons, shade } from './victorianHouse';

const LENGTH = 88;
const FRONT_Z = 44;
export const YARD_FENCE: BuildingBlock = { x0: -10.5, x1: -10, back: -44, front: FRONT_Z, top: 7 };
export const SHOP_BACK: BuildingBlock = { x0: -70, x1: -34, back: -44, front: FRONT_Z, top: 14 };
/** 院子裡的燈：在商店背面的牆上，離牆 1.2 ft。 */
const YARD_LAMP = { x: 50, y: 10.5, out: 1.2 } as const;
/** 圍籬上的燈：立在加高的柱子頂上，伸進巷子上面。 */
const FENCE_LAMP = { x: 24.6, y: 9.4, out: 1.1 } as const;
export const YARD_LIGHTS: readonly LightPanel[] = [
  { at: [YARD_FENCE.x1 + FENCE_LAMP.out, FENCE_LAMP.y, FRONT_Z - FENCE_LAMP.x], facing: 'down', size: [1, 1], color: 0xffb765, strength: 1 },
  { at: [SHOP_BACK.x1 + YARD_LAMP.out, YARD_LAMP.y, FRONT_Z - YARD_LAMP.x], facing: 'down', size: [1, 1], color: 0xffcf94, strength: 1 },
];

/** 鐵皮的面離碰撞的邊多遠；波浪的高低。 */
const [SHEET_Z, WAVE] = [-0.27, 0.05];
/** 滑門：左右；自己的軌道在圍籬前面一點點。 */
const GATE = { x0: 49, x1: 67.5 } as const;
/** 蓋掉塗鴉的油漆：左、右、下、上、顏色。 */
const PAINTED = [
  [9.6, 17.4, 1.1, 5.2, 0xa9a08c],
  [15.2, 21.6, 1.9, 5.9, 0x8d938c],
  [30.4, 36.8, 0.9, 4.6, 0xb1a78f],
  [35.2, 42.4, 1.6, 5.6, 0x7f8a83],
  [52.6, 60.2, 1.3, 5.1, 0xa59c87],
  [72.6, 79.6, 1.2, 5.4, 0x969a90],
] as const;

type Rgb = readonly [number, number, number];
const linear = (color: number): Rgb => new Color(color).toArray() as unknown as Rgb;

/** 鏽：薄的一層、厚的一層；遮塗鴉的油漆蓋得住大半。 */
const [RUST, SCALE] = [linear(0x5c3b27), linear(0x2e1c12)];
/** 一道波多寬。 */
const PITCH = 0.3;

/**
 * 一片直紋的浪板。顏色由下往上變：下緣鏽得最深，上緣與釘孔有往下流的鏽，每一道流得不一樣長。
 * high 的波浪是真的幾何，法線照波浪算；low 是平的，波浪由著色器畫（alleyKit.ts 的 RIDGED）。
 * @param y 下緣與上緣
 * @param age 這一片多老舊（0–1）
 */
function sheet(x0: number, x1: number, [low, high]: readonly [number, number], z: number, color: number, age: number, detail: VehicleDetail, rng: Rng): BufferGeometry {
  const flat = detail === 'low';
  const waves = Math.max(2, Math.round((x1 - x0) / PITCH));
  const count = flat ? Math.max(2, Math.round((x1 - x0) / 0.62)) : waves * 4;
  // low 的一片最多一塊油漆。
  const cover = PAINTED.filter(([a, b]) => a < x1 && b > x0).slice(0, flat ? 1 : PAINTED.length);
  const edges = cover.flatMap(([, , a, b]) => [a, a + 0.001, b, b + 0.001]);
  const middle = flat ? (edges.length > 0 ? [] : [low + 1.2]) : [low + 0.35, low + 1.1, high - 1.5];
  const levels = [...new Set([low, ...middle, ...edges, high])].sort((a, b) => a - b);
  const paint = linear(color);
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const k = (Math.PI * 2 * waves) / (x1 - x0);
  // 鏽一道一道往下流：隔幾道波才有一條長的。
  let [foot, drip] = [0, 0];
  for (let column = 0; column <= count; column += 1) {
    const x = x0 + ((x1 - x0) * column) / count;
    const angle = k * (x - x0);
    const [wave, lean] = flat ? [0, 0] : [Math.cos(angle) * WAVE, Math.sin(angle) * WAVE * k];
    const length = Math.hypot(lean, 1);
    if (flat || column % 4 === 0) {
      foot = 0.3 + 1.3 * age * rng();
      drip = rng() < 0.3 + 0.45 * age ? 1.3 + 3.8 * age * rng() : 0.35;
    }
    for (const y of levels) {
      positions.push(x, y, z + wave);
      normals.push(lean / length, 0, 1 / length);
      uvs.push(((x - x0) / (x1 - x0)) * waves, flat ? RIDGED : 0);
      const hidden = cover.find(([a, b, c, d]) => x >= a && x <= b && y >= c + 0.0005 && y <= d);
      const aged = Math.max(1.25 * Math.max(0, 1 - (y - low) / foot), (0.55 + 0.5 * age) * Math.max(0, 1 - (high - y) / drip), 0.4 * age * age) * (hidden === undefined ? 1 : 0.3);
      // 波谷積水積灰，比波峰暗。
      const tone = flat ? 1 : 0.8 + 0.26 * Math.cos(angle);
      const [thin, thick] = [Math.min(1, aged / 0.7), Math.min(1, Math.max(0, (aged - 0.7) / 0.5))];
      const base = hidden === undefined ? paint : linear(hidden[4]);
      colors.push(
        ...base.map((channel, index) => {
          const rusty = channel + ((RUST[index] ?? 0) - channel) * thin;
          return (rusty + ((SCALE[index] ?? 0) - rusty) * thick) * tone;
        }),
      );
    }
  }
  const rows = levels.length;
  for (let column = 0; column < count; column += 1) {
    for (let row = 0; row + 1 < rows; row += 1) {
      if ((levels[row + 1] ?? 0) - (levels[row] ?? 0) > 0.002) {
        const at = column * rows + row;
        indices.push(at, at + rows, at + rows + 1, at, at + rows + 1, at + 1);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(normals), 3));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2));
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3));
  geometry.setIndex(indices);
  return geometry;
}

/** 鐵皮：顏色、多老舊。大多是發灰的鍍鋅鋼，夾一兩片上過漆的與快爛掉的。 */
const SHEETS = [[0xa3b0b8, 0.25], [0x8f9ca5, 0.45], [0xb1bcc1, 0.15], [0x8b949a, 0.95], [0x76908a, 0.5], [0x9ba7ad, 0.6], [0x7f8083, 1], [0xa7b1b4, 0.35]] as const;
const pick = (rng: Rng): (typeof SHEETS)[number] => SHEETS[Math.floor(rng() * SHEETS.length)] ?? SHEETS[0];

/** 一段圍籬：兩根柱子之間，三四片顏色、高低不同的浪板，後面的疊在前面的底下。 */
function bay(parts: AlleyParts, x0: number, x1: number, detail: VehicleDetail, rng: Rng): void {
  let index = 0;
  for (let x = x0; x < x1 - 0.4; index += 1) {
    const wide = Math.min(x1 - x, 2.3 + 1.1 * rng());
    const right = x1 - x - wide < 0.9 ? x1 : x + wide;
    const [color, age] = pick(rng);
    parts.rust.push(sheet(x - 0.1, right + 0.1, [0.12 + 0.16 * rng(), 6.62 + 0.36 * rng()], SHEET_Z - 0.03 * (index % 2), color, age, detail, rng));
    // 自攻螺絲：上下兩排。
    if (detail === 'high') {
      for (const y of [1.2, 6]) {
        parts.rust.push(panel(x + 0.3, x + 0.36, y, y + 0.06, SHEET_Z + WAVE + 0.012, 0x3a2a20), panel(right - 0.42, right - 0.36, y, y + 0.06, SHEET_Z + WAVE + 0.012, 0x3a2a20));
      }
    }
    x = right;
  }
}

/** 滑門：方管的外框與斜撐、兩排輪子與地上的軌道、門鎖那一邊的鐵鍊與掛鎖。 */
function gate(parts: AlleyParts, detail: VehicleDetail, rng: Rng): void {
  const { x0, x1 } = GATE;
  const steel = 0x5b5550;
  const z = [-0.2, 0.01] as const;
  const middle = (x0 + x1) / 2;
  for (const [a, b] of [[x0 + 0.1, middle], [middle, x1 - 0.1]] as const) {
    for (let x = a; x < b - 0.2; x += (b - a) / 3) {
      const [color, age] = pick(rng);
      parts.rust.push(sheet(x - 0.05, x + (b - a) / 3 + 0.05, [0.62, 6.72], SHEET_Z, color, 0.7 * age, detail, rng));
    }
  }
  const beam = (a: number, b: number, c: number, d: number): void => {
    parts.rust.push(only(block(a, b, c, d, z[0], z[1], steel), 'front', 'left', 'right', 'up', 'down'));
  };
  beam(x0, x1, 0.45, 0.72);
  beam(x0, x1, 6.72, 6.98);
  beam(x0, x1, 3.62, 3.8);
  for (const x of [x0, middle - 0.12, x1 - 0.24]) {
    beam(x, x + 0.24, 0.72, 6.72);
  }
  for (const [from, to] of [[[x0 + 0.2, 0.75], [middle - 0.2, 3.6]], [[x1 - 0.2, 0.75], [middle + 0.2, 3.6]]] as const) {
    parts.rust.push(only(bar([from[0], from[1], -0.12], [to[0], to[1], -0.12], 0.15, steel), 'left', 'right', 'up', 'down'));
  }
  // 輪子與軌道。
  for (const x of [x0 + 1.2, middle - 0.4, middle + 0.4, x1 - 1.2]) {
    parts.rust.push(only(block(x - 0.26, x + 0.26, 0.2, 0.5, -0.2, -0.02, 0x46413d), 'front', 'left', 'right'), roller(0.2, 0.1, 0, 0, 0, 0x2d2a28).rotateY(Math.PI / 2).translate(x, 0.2, -0.06));
  }
  parts.rust.push(only(block(x0 - 9, x1 + 0.4, -0.02, 0.05, -0.14, -0.06, 0x6a4a36), 'up', 'front', 'back'));
  // 鎖鍊。
  parts.rust.push(pipe([[x1 - 0.12, 3.5, 0], [x1 + 0.06, 3.32, 0.01], [x1 + 0.2, 3.38, 0.01], [x1 + 0.34, 3.6, 0]], 0.035, 0x7a7670, detail === 'low' ? 3 : 5));
  parts.trim.push(only(block(x1 + 0.03, x1 + 0.21, 3.02, 3.26, -0.08, 0.04, 0xa88b45), 'front', 'left', 'right', 'up', 'down'));
}

/** 往院子傾的托架與三條刺鐵絲。 */
function barbed(parts: AlleyParts, posts: readonly number[], detail: VehicleDetail, rng: Rng): void {
  const strands = [0.28, 0.74, 1.2] as const;
  const spot = (along: number): readonly [y: number, z: number] => [7.05 + along * 0.72, -0.3 - along * 0.7];
  for (const x of posts) {
    const [y, z] = spot(1.32);
    parts.rust.push(only(bar([x, 6.9, -0.28], [x, y, z], 0.11, 0x4d4742), 'left', 'right', 'up', 'down', 'front', 'back'));
  }
  const barbs: Vector3[][] = [];
  for (const along of strands) {
    const [y, z] = spot(along);
    for (const [index, x] of posts.slice(0, -1).entries()) {
      const next = posts[index + 1] ?? x;
      const sag = 0.05 + 0.13 * rng();
      const wire = cable(new Vector3(x, y, z), new Vector3(next, y, z), 0.022, sag, detail === 'low' ? 2 : 4);
      const count = wire.getAttribute('position').count;
      wire.setAttribute('uv', new BufferAttribute(new Float32Array(count * 2), 2));
      wire.setAttribute('color', new BufferAttribute(new Float32Array(count * 3).fill(0.12), 3));
      parts.trim.push(wire);
      if (detail === 'high') {
        for (let at = x + 0.3; at < next; at += 0.62) {
          const t = (at - x) / (next - x);
          const drop = y - sag * 4 * t * (1 - t);
          const tilt = 0.09 * (rng() < 0.5 ? -1 : 1);
          barbs.push([new Vector3(at - 0.014, drop - 0.09, z + 0.02), new Vector3(at + 0.014, drop - 0.09, z + 0.02), new Vector3(at + tilt + 0.014, drop + 0.09, z + 0.02), new Vector3(at + tilt - 0.014, drop + 0.09, z + 0.02)]);
        }
      }
    }
  }
  if (barbs.length > 0) {
    parts.trim.push(polygons(barbs, 0x6d7071));
  }
}

function fence(parts: AlleyParts, lampsLit: boolean, detail: VehicleDetail, rng: Rng): void {
  const posts = [0.2, 8.4, 16.4, 24.6, 32.5, 40.8, GATE.x0 - 0.3, GATE.x1 + 0.45, 75.4, LENGTH - 0.2];
  for (const [index, x] of posts.entries()) {
    const next = posts[index + 1];
    // 柱子：方的鋼柱，腳下一圈水泥，頂上焊一片蓋板。
    parts.rust.push(only(block(x - 0.17, x + 0.17, 0, 7.02, -0.32, 0.02, shade(0x75645a, 0.85 + 0.3 * rng())), 'front', 'left', 'right', 'up'));
    parts.stone.push(only(block(x - 0.42, x + 0.42, -0.1, 0.09, -0.6, 0.03, 0x7b766b), 'front', 'left', 'right', 'up'));
    if (next !== undefined && x < GATE.x0 - 1) {
      bay(parts, x + 0.17, next - 0.17, detail, rng);
    } else if (next !== undefined && x > GATE.x1) {
      bay(parts, x + 0.17, next - 0.17, detail, rng);
    }
  }
  gate(parts, detail, rng);
  barbed(parts, posts, detail, rng);
  // 加高的那根柱子與燈。
  parts.rust.push(only(block(FENCE_LAMP.x - 0.13, FENCE_LAMP.x + 0.13, 7, 10.9, -0.28, -0.02, 0x4d4742), 'front', 'left', 'right', 'back', 'up'));
  domeLamp(parts, FENCE_LAMP.x, FENCE_LAMP.y, FENCE_LAMP.out, 0.62, [2.6, 1.6, 0.62], lampsLit, detail, 0x3a4440);
  // 橫的扁鐵把鐵皮夾在柱子上。
  for (const [from, to] of [[0, GATE.x0 - 0.3], [GATE.x1 + 0.45, LENGTH]] as const) {
    for (const y of [1.05, 5.86]) {
      parts.rust.push(only(block(from, to, y, y + 0.16, SHEET_Z + WAVE, SHEET_Z + WAVE + 0.03, 0x7d6c5e), 'front', 'up', 'down'));
    }
  }
  // 底下的縫後面是黑的：不要看到院子裡被天光照藍的地。
  parts.matte.push(panel(0, LENGTH, -0.1, 0.75, SHEET_Z - WAVE - 0.05, 0x0b0b0b));
  // 腳下積的泥與流出來的鏽。
  for (const [x, wide] of [...spans(0, GATE.x0, 8), ...spans(GATE.x1, LENGTH, 8)]) {
    parts.stains.push(damp(detail)(x, wide, 0.3, 1.2, 9, SHEET_Z + WAVE - 0.02, Math.round(x * 13 + 5)));
  }
}

// ── 商店的背面 ───────────────────────────────────────────────────────────

/** 圍籬上面看得到的一層的店：刷過幾次漆的牆、鐵門、鐵窗、女兒牆與屋頂上的機器。 */
function shopBack(parts: AlleyParts, lampsLit: boolean, detail: VehicleDetail, rng: Rng): void {
  const stain = streaks(detail);
  const { top } = SHOP_BACK;
  // 三間店各自刷自己的顏色。
  const shops = [[0, 28, 0xb3a88f], [28, 61, 0x9aa39a], [61, LENGTH, 0xb79c82]] as const;
  for (const [x0, x1, color] of shops) {
    parts.stucco.push(panel(x0, x1, -0.1, top - 0.4, 0, color), panel(x0, x1, -0.1, 3.4, 0.01, shade(color, 0.72)));
    parts.stone.push(only(block(x0, x1, top - 0.42, top, -0.8, 0.16, shade(color, 0.8)), 'front', 'back', 'up', 'down', 'left', 'right'));
    for (let x = x0 + 3; x < x1; x += 6) {
      parts.stains.push(stain(x, 5.6, top - 0.45, 7, 5.2, 0.012, Math.round(x * 11)));
    }
    // 補過、還沒刷漆的一塊。
    const patch = x0 + 4 + (x1 - x0 - 10) * rng();
    parts.stucco.push(panel(patch, patch + 3.4, 7.6, 10.4, 0.012, mixed(color, 0xcfc8b6, 0.6)));
    parts.metal.push(only(block(x0 + 1.05, x0 + 1.4, 0.2, top - 0.9, 0, 0.3, 0x6e6a60), 'front', 'left', 'right'), only(block(x0 + 0.8, x0 + 1.65, top - 1.7, top - 0.9, 0, 0.5, 0x6e6a60), 'front', 'left', 'right', 'up', 'down'));
  }
  // 鐵門與它們上面的小雨遮；一扇門上的氣窗亮著。
  for (const [x, color, lit] of [[9, 0x4d5a55, false], [34, 0x6b4a3a, true], [YARD_LAMP.x, 0x4a4f57, false], [73, 0x59564a, false]] as const) {
    parts.metal.push(only(block(x - 1.7, x + 1.7, 0, 7.4, 0, 0.1, 0x3a3d3c), 'front', 'left', 'right', 'up'), panel(x - 1.5, x + 1.5, 0.1, 7.2, 0.12, color), only(block(x - 2.3, x + 2.3, 8.7, 8.85, 0, 1.9, 0x5a5f5c), 'front', 'left', 'right', 'up', 'down'));
    for (const side of [-2.1, 2.1]) {
      parts.trim.push(only(bar([x + side, 10, 0.02], [x + side, 8.8, 1.7], 0.06, 0x3a3d3c), 'left', 'right', 'up', 'down'));
    }
    if (lit) {
      const by = lampsLit ? 0.7 : 0.15;
      parts.inside.push(glowPanel(x - 1.4, x + 1.4, 7.55, 8.45, 0.05, [0.9 * by, 0.6 * by, 0.28 * by], [1.5 * by, 1.02 * by, 0.5 * by]));
    }
  }
  // 高窗：鐵絲網玻璃，一扇亮著冷白的日光燈。
  for (const [x, lit] of [[17, false], [23, true], [41.5, false], [57, false], [66, true], [81, false]] as const) {
    const by = lampsLit ? 1 : 0.2;
    parts.trim.push(only(block(x - 1.85, x + 1.85, 9.3, 12, 0, 0.12, 0x55595a), 'front', 'left', 'right', 'up', 'down'));
    if (lit) {
      parts.inside.push(glowPanel(x - 1.7, x + 1.7, 9.45, 11.85, 0.13, [0.32 * by, 0.42 * by, 0.36 * by], [0.72 * by, 0.86 * by, 0.7 * by]));
    } else {
      parts.enamel.push(panel(x - 1.7, x + 1.7, 9.45, 11.85, 0.13, 0x0b0e11));
    }
    for (const dx of [-0.57, 0.57]) {
      parts.trim.push(panel(x + dx - 0.05, x + dx + 0.05, 9.45, 11.85, 0.14, 0x55595a));
    }
    parts.trim.push(panel(x - 1.7, x + 1.7, 10.6, 10.7, 0.14, 0x55595a));
  }
  louver(parts, 46, 9.6, 0, 2.4, 1.6, 0x858a87, detail);
  louver(parts, 77, 9.8, 0, 2, 1.5, 0x858a87, detail);
  domeLamp(parts, YARD_LAMP.x, YARD_LAMP.y, YARD_LAMP.out, 0.62, [2.6, 1.8, 0.85], lampsLit, detail);
  const conduit = (points: readonly Point[], radius: number): void => {
    parts.metal.push(pipe(bent(points, 0.4, detail === 'low' ? 1 : 3), radius, 0x757b7b, detail === 'low' ? 4 : 7));
  };
  conduit([[28.6, 12.4, 0.1], [60, 12.4, 0.1], [60, 14, 0.1]], 0.07);
  conduit([[50, 12.4, 0.1], [50, 11.4, 0.1]], 0.05);
}

/** 平屋頂：防水層、冷氣、排風扇、天線。關卡座標。 */
function shopRoof(parts: AlleyParts, detail: VehicleDetail): void {
  const { x0, x1, back, front } = SHOP_BACK;
  const deck = 13;
  parts.gravel.push(only(block(x0, x1 - 0.8, deck - 0.1, deck, back, front, shade(MEMBRANE, 0.8)), 'up'));
  for (const [x, z, length] of [[-42, 26, 6], [-44, 2, 7], [-41, -27, 6]] as const) {
    airConditioner(parts, x, deck, z, length, detail);
  }
  for (const [x, z] of [[-39, 14], [-40.5, -14], [-38, 37], [-39.5, -38]] as const) {
    roofVent(parts, x, deck, z, 0.55, detail);
  }
  // 廚房的排風扇：蘑菇形的罩子；屋頂後面的一根天線。
  parts.metal.push(tube(1, 0.9, 0.9, -37.4, deck, -4, 0x9a9e9c, detail === 'low' ? 7 : 14), tube(0.3, 1.35, 0.8, -37.4, deck + 0.9, -4, 0xa9adaa, detail === 'low' ? 7 : 14));
  parts.trim.push(tube(0.06, 0.06, 9, -47, deck, 17, 0x6c7072, 5), ...[7, 7.8, 8.6].map((y) => bar([-48.6 + (y - 7) * 0.5, deck + y, 17], [-45.4 - (y - 7) * 0.5, deck + y, 17], 0.05, 0x6c7072)));
}

/** 圍籬與它後面的店。 */
export function alleyYard(parts: AlleyParts, lampsLit: boolean, detail: VehicleDetail, rng: Rng): void {
  place(parts, EAST, YARD_FENCE.x1, FRONT_Z, (side) => fence(side, lampsLit, detail, rng));
  place(parts, EAST, SHOP_BACK.x1, FRONT_Z, (side) => shopBack(side, lampsLit, detail, rng));
  shopRoof(parts, detail);
}
