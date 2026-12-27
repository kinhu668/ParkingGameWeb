// 4-7 點餐島上的對講機、防撞柱、兩頭的花台與矮牌子。單位英尺，朝 +Z 做好再擺；y = 0 是島面。
import { TorusGeometry, Vector3, type BufferGeometry } from 'three';
import { createRng, type Rng } from '../core/rng';
import { bent, turned, type AlleyParts } from './alleyKit';
import { tinge } from './backyardHouses';
import { bulbs, dim, glowSheet } from './cinemaKit';
import { shrub, SHRUB_COLORS } from './foliage';
import { cloth, eased } from './furnitureShapes';
import { dot, glowing } from './interiorKit';
import { tinted } from './lotProps';
import { slab, spread } from './nightSouthKit';
import { block, only, polygons, shade, type Point } from './partShapes';
import { CHROME, facet, GREEN, MINT, RED, STAINLESS } from './pickleKit';
import { lettering } from './signLetters';
import { bulb, panel, tube, type BuildingOptions } from './storefrontKit';
import { pipe } from './tubes';

/** 對講機上面那盞燈的燈口（自己的座標）。 */
export const ORDER_LAMP = { y: 7.15, z: 0.82 } as const;

/** 對講機：薄荷綠的立柱、紅色琺瑯的機頭（喇叭、亮著的按鈕、小螢幕）、ORDER HERE、頭上一盞彎頸燈。 */
export function speakerPost(parts: AlleyParts, text: string, on: boolean, options: BuildingOptions): void {
  const low = options.detail === 'low';
  const lit = on && options.lampsLit;
  const sides = low ? 7 : 16;
  parts.enamel.push(turned([[0.36, 0.08], [0.26, 0.5], [0.23, 2.9]], 0, 0, 0, MINT, sides), low ? block(-0.74, 0.74, 2.8, 5.35, -0.32, 0.32, RED) : eased(-0.74, 0.74, 2.8, 5.35, -0.32, 0.32, 0.11, RED));
  parts.metal.push(turned([[0.56, 0], [0.56, 0.08], [0.2, 0.1]], 0, 0, 0, 0x767b79, sides));
  parts.steel.push(only(block(-0.6, 0.6, 2.95, 5.2, 0.3, 0.35, STAINLESS), 'front', 'left', 'right', 'up', 'down'));
  // 喇叭：深色的圓網、三圈鍍鉻的環。
  parts.inside.push(dot(0, 4.6, 0.37, 0.43, 0x0b0b0c, sides + 4));
  for (const radius of low ? [0.43] : [0.45, 0.31, 0.17]) {
    parts.steel.push(tinted(new TorusGeometry(radius, 0.028, 4, low ? 9 : 22).translate(0, 4.6, 0.38), CHROME));
  }
  // 小螢幕：幾行綠字；沒開的那一座是暗的。
  parts.steel.push(slab(-0.52, 0.2, 3.28, 3.92, 0.35, 0.4, 0x3a3e3f));
  parts.inside.push(panel(-0.46, 0.14, 3.34, 3.86, 0.41, 0x08110c));
  for (const [line, long] of on ? [0.46, 0.34, 0.5].entries() : []) {
    parts.inside.push(glowing(panel(-0.41, -0.41 + long, 3.7 - line * 0.15, 3.76 - line * 0.15, 0.43, 0), lit ? [0.25, 1.7, 0.6] : [0.05, 0.16, 0.08]));
  }
  if (!low) {
    parts.steel.push(tinted(new TorusGeometry(0.12, 0.03, 4, 14).translate(0.42, 3.62, 0.37), CHROME));
  }
  parts.inside.push(glowing(dot(0.42, 3.62, 0.38, 0.11, 0, low ? 7 : 14), lit ? [2.6, 0.9, 0.12] : [0.12, 0.05, 0.03]));
  // ORDER HERE：機頭上面的小燈箱。
  parts.enamel.push(only(block(-0.92, 0.92, 5.42, 6, -0.14, 0.12, GREEN), 'left', 'right', 'up', 'down', 'back'));
  parts.inside.push(glowSheet(-0.92, 0.92, 5.42, 6, 0.12, 4, 1, (u) => dim([1.25, 1, 0.62], (lit ? 1 : 0.18) * (0.7 + 0.35 * Math.sin(u * Math.PI)))));
  parts.inside.push(glowing(lettering(text, { x: 0, y: 5.61, z: 0.14, height: 0.21, depth: 0, color: 0 }, options.detail), dim([0.85, 0.05, 0.02], lit ? 1 : 0.2)));
  // 彎頸燈：從機頭後面上去，往前彎到點餐的人頭上。
  const { y, z } = ORDER_LAMP;
  parts.metal.push(pipe(bent([[0, 5, -0.24], [0, y + 0.95, -0.24], [0, y + 0.95, z], [0, y + 0.42, z]], 0.42, low ? 1 : 4), 0.055, 0xc9ccc8, low ? 4 : 7));
  parts.enamel.push(turned([[0.44, 0], [0.38, 0.14], [0.2, 0.36], [0.08, 0.46]], 0, y, z, GREEN, sides));
  parts.inside.push(bulb(0.36, 0, y + 0.04, z, sides, lit));
}

/** 防撞柱：圓頂、黃漆、兩圈反光帶。 */
export function bollard(parts: AlleyParts, x: number, z: number, low: boolean): void {
  const sides = low ? 6 : 16;
  const dome = low ? [[0.24, 3.32], [0.12, 3.42]] as const : [[0.285, 3.21], [0.24, 3.31], [0.17, 3.39], [0.09, 3.435]] as const;
  parts.metal.push(turned([[0.3, 0], [0.3, 3.1], ...dome, [0, 3.45]], x, 0, z, 0xd9a51a, sides));
  parts.trim.push(...[2.2, 2.62].map((y) => tube(0.31, 0.31, 0.24, x, y, z, 0xc8c5ba, sides)));
}

/** 矮燈牌（兩面）：前面的字、箭頭往哪一邊（朝著看的人）。底在 y。 */
export function lowSign(parts: AlleyParts, text: string, arrow: 1 | -1, y: number, options: BuildingOptions): void {
  const low = options.detail === 'low';
  const [half, high, front] = [1.32, 0.95, 0.16];
  const power = options.lampsLit ? 1 : 0.4;
  parts.inside.push(glowSheet(-half, half, y, y + high, front, low ? 3 : 8, low ? 1 : 3, (u, v) => dim([0.045, 0.34, 0.1], power * (0.75 + 0.5 * Math.sin(u * Math.PI) * Math.sin(v * Math.PI)))));
  parts.steel.push(...[y, y + high].map((at) => slab(-half - 0.05, half + 0.05, at - 0.05, at + 0.05, front - 0.05, front + 0.05, CHROME)), ...[-half, half].map((x) => slab(x - 0.05, x + 0.05, y, y + high, front - 0.05, front + 0.05, CHROME)));
  const light = dim([1.7, 1.45, 0.95], power);
  const at = (x: number, up: number): Point => [arrow * x, y + high / 2 + up, front + 0.02];
  parts.inside.push(
    glowing(lettering(text, { x: -arrow * 0.32, y: y + 0.28, z: front + 0.02, height: 0.4, depth: 0, color: 0 }, options.detail), light),
    glowing(facet([at(0.72, -0.06), at(0.98, -0.06), at(0.98, 0.06), at(0.72, 0.06)], [0, 0, 1], 0), light),
    glowing(facet([at(0.96, -0.2), at(1.22, 0), at(0.96, 0.2)], [0, 0, 1], 0), light),
  );
}

/** 花台：水泥矮牆圍一圈（外端是半圓），樹皮覆土、灌木與幾叢劍葉的麻蘭。from 是裡面那一端、to 是半圓那一端的 z。 */
export function planter(parts: AlleyParts, from: number, to: number, plants: readonly (readonly [x: number, z: number, radius: number])[], flax: readonly (readonly [x: number, z: number])[], options: BuildingOptions, seed: number): void {
  const low = options.detail === 'low';
  const rng = createRng(seed);
  const [half, thick, high, out] = [1.5, 0.3, 0.52, Math.sign(to - from)];
  const centre = to - out * half;
  const steps = low ? 6 : 14;
  /** 外緣往內縮 inset 的一圈：從裡面那一端的西南角繞過半圓。 */
  const loop = (inset: number): Vector3[] => [
    new Vector3(-half + inset, 0, from + out * inset),
    ...spread(0, Math.PI, steps).map((angle) => new Vector3(-Math.cos(angle) * (half - inset), 0, centre + out * Math.sin(angle) * (half - inset))),
    new Vector3(half - inset, 0, from + out * inset),
  ];
  const [outer, inner] = [loop(0), loop(thick)];
  const middle = new Vector3(0, 0.2, (from + centre) / 2);
  const lift = (point: Vector3, y: number): Vector3 => point.clone().setY(y);
  const sides: Vector3[][] = [];
  const caps: Vector3[][] = [];
  for (const [index, a] of outer.entries()) {
    const next = (index + 1) % outer.length;
    const [b, c, d] = [outer[next] ?? a, inner[next] ?? a, inner[index] ?? a];
    sides.push([a, b, lift(b, high), lift(a, high)]);
    caps.push([lift(a, high), lift(b, high), lift(c, high), lift(d, high)]);
  }
  parts.stone.push(polygons(sides, 0x9a9587, middle), polygons(caps, 0xaaa597, new Vector3(0, -9, middle.z)));
  // 覆土：中間高、邊上低，還有一點起伏。
  const soil = cloth(4, low ? 5 : 12, (u, v) => {
    const z = from + out * thick + (to - from - 2 * out * thick) * v;
    const past = Math.max(0, (z - centre) * out) / (half - thick);
    const wide = (half - thick) * Math.sqrt(Math.max(0.0004, 1 - past * past));
    const side = out < 0 ? u * 2 - 1 : 1 - u * 2;
    return new Vector3(side * wide, 0.4 + 0.2 * (1 - side * side) * (1 - past * past) + 0.05 * (rng() - 0.5), z);
  }, 0x5a4431, false);
  parts.gravel.push(soil);
  for (const [index, [x, z, radius]] of plants.entries()) {
    parts.leaves.push(shrub(radius, x, 0.42 + radius * 0.72, z, SHRUB_COLORS[index % SHRUB_COLORS.length] ?? 0x4a602c, options.detail, seed + index));
  }
  for (const [x, z] of flax) {
    parts.matte.push(blades(x, z, low, rng));
  }
}

/** 一叢麻蘭：劍一樣的葉子往外彎，越往尖端越紅；每一片兩面都畫。 */
function blades(x: number, z: number, low: boolean, rng: Rng): BufferGeometry {
  const faces: Vector3[][] = [];
  const colors: number[] = [];
  for (let blade = 0; blade < (low ? 9 : 24); blade += 1) {
    // 葉尖不伸過島的路緣。
    const [turn, long, lean] = [rng() * Math.PI * 2, 1.5 + 0.9 * rng(), 0.15 + 0.5 * rng()];
    const across = new Vector3(Math.cos(turn + Math.PI / 2), 0, Math.sin(turn + Math.PI / 2));
    const at = (t: number, wide: number): Vector3[] => {
      const reach = lean * long * t * t * 0.75;
      const spine = new Vector3(x + Math.cos(turn) * (0.08 + reach), 0.42 + long * t * (1 - 0.32 * lean * t), z + Math.sin(turn) * (0.08 + reach));
      return [spine.clone().addScaledVector(across, -wide), spine.clone().addScaledVector(across, wide)];
    };
    const rows = low ? [at(0, 0.11), at(1, 0.02)] : [at(0, 0.055), at(0.5, 0.075), at(0.82, 0.05), at(1, 0.012)];
    const paint = shade(0x4c5f36, 0.8 + 0.4 * rng());
    for (const [index, [a = new Vector3(), b = new Vector3()]] of rows.slice(0, -1).entries()) {
      const [d = a, c = b] = rows[index + 1] ?? [];
      faces.push([a, b, c, d], [d, c, b, a]);
      colors.push(paint, paint);
    }
  }
  return tinge(polygons(faces, colors), (_x, y) => {
    const ripe = Math.min(1, Math.max(0, (y - 0.7) / 1.3));
    return [1 + 2.4 * ripe, 1 - 0.4 * ripe, 1 - 0.1 * ripe];
  });
}

/** 花台邊的小地燈，往上照著牌子。 */
export function spike(parts: AlleyParts, x: number, z: number, options: BuildingOptions): void {
  parts.metal.push(tube(0.12, 0.12, 0.3, x, 0.5, z, 0x26292a, options.detail === 'low' ? 5 : 9));
  parts.inside.push(bulbs([{ point: new Vector3(x, 0.8, z), out: new Vector3(0, 1, 0) }], 0.1, options));
}
