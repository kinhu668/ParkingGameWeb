// 2-2 的拉麵店 Little Steam Ramen：杉木格柵的正面、瓦簷底下一排紅燈籠、退進去的格子門與暖簾；窗裡是吧台、一口一口冒著蒸氣的湯鍋。
// 單位是英尺，座標與整排建築相同（nightSouth.ts）。
import { BufferAttribute, LatheGeometry, Vector2, Vector3, type BufferGeometry } from 'three';
import { createRng, type Rng } from '../core/rng';
import { signText } from '../level/environmentSigns';
import type { LightPanel } from '../render/lightBake';
import { turned, type AlleyParts } from './alleyKit';
import { grain } from './backyardHouses';
import { dim, glowSheet } from './cinemaKit';
import type { Lamp } from './cinemaLobby';
import { glowing, GROCERY, pick, plain, stocked, type Rgb } from './interiorKit';
import { bar, block, only } from './partShapes';
import { lettering } from './signLetters';
import { addressPlate, airConditioner, louver, panel, pottedShrub, roofVent, shell, stain, type BuildingBlock, type BuildingOptions } from './storefrontKit';
import { boards, bothSides, chamber, crate, emptyRoom, furnish, level, pendant, post, rail, round, sash, sheet, side, signLamp, slab, slats, spread, type Room } from './nightSouthKit';
import { polygons, shade } from './victorianHouse';

const [X0, X1, TOP] = [-26, 4, 18];
/** 上半截的木板牆、下半截的格柵。 */
const [WALL_Z, SKIN_Z] = [-0.4, -0.16];
const DOOR = { x0: -24.7, x1: -16.9, head: 8.2, z: -2.8 } as const;
const WINDOW = { x0: -15.4, x1: 2.5, sill: 2.5, head: 8.3, z: -0.95 } as const;
/** 瓦簷：靠牆的高度、前緣的高度與位置。 */
const EAVE = { high: 12.3, low: 10.65, front: 3.3 } as const;
const LANTERNS = { y: 9.25, z: 2.1, count: 10 } as const;
const SIGN = { x0: -25.3, x1: -6.1, y0: 13.35, y1: 15.95 } as const;
const LIGHT_BOX = { x: 1.6, y0: 12.95, y1: 17.1, z0: 0.35, z1: 1.95, half: 0.24 } as const;

const CEDAR = 0xb07a48;
const CHARRED = 0x4a3f37;
const IRON = 0x1f1e1d;
const TILE = 0x4b5054;

export const RAMEN_SOLIDS: readonly BuildingBlock[] = [
  { x0: X0, x1: DOOR.x0, front: 0, back: -49, top: TOP },
  { x0: DOOR.x0, x1: DOOR.x1, front: DOOR.z, back: -49, top: TOP },
  { x0: DOOR.x0, x1: DOOR.x1, front: 0, back: DOOR.z, base: DOOR.head, top: TOP },
  { x0: DOOR.x1, x1: X1, front: 0, back: -49, top: TOP },
];

export const RAMEN_LIGHTS: readonly LightPanel[] = [
  // 櫥窗、掛著暖簾的門。
  { at: [(WINDOW.x0 + WINDOW.x1) / 2, 5.4, 0.1], facing: 180, size: [17.9, 5.8], color: 0xffa24c, strength: 1.9 },
  { at: [(DOOR.x0 + DOOR.x1) / 2, 4, -0.5], facing: 180, size: [7, 6], color: 0xffa24c, strength: 0.8 },
  // 一排燈籠：往下照人行道，往後照格柵。
  { at: [-11, LANTERNS.y, LANTERNS.z], facing: 'down', size: [27, 1], color: 0xff5a28, strength: 1.1 },
  { at: [-11, LANTERNS.y, LANTERNS.z], facing: 0, size: [27, 1], color: 0xff6a34, strength: 0.7 },
  // 招牌上的三盞燈、直的燈箱。
  { at: [(SIGN.x0 + SIGN.x1) / 2, 16.6, 1.9], facing: 0, size: [15, 1], color: 0xffc58a, strength: 0.6 },
  { at: [LIGHT_BOX.x, 15, 1.15], facing: 'all', size: [1.4, 1.4], color: 0xffd9a0, strength: 0.35 },
];

// ── 正面 ─────────────────────────────────────────────────────────────────

/** 紅紙燈籠：一圈一圈的竹骨、上下的黑圈；燈泡在裡面偏下，那裡最亮。 */
function lantern(parts: AlleyParts, x: number, options: BuildingOptions): void {
  const { y, z } = LANTERNS;
  const low = options.detail === 'low';
  const [radius, half, rings, sides] = [0.58, 0.74, low ? 3 : 10, low ? 6 : 10];
  const profile = spread(-1, 1, rings).map((t) => new Vector2(radius * (1 - 0.48 * Math.abs(t) ** 3), half * t));
  const paper = new LatheGeometry(profile, sides);
  const positions = paper.getAttribute('position');
  const colors: number[] = [];
  for (let index = 0; index < positions.count; index += 1) {
    const t = positions.getY(index) / half;
    const rib = !low && (index % (rings + 1)) % 2 === 1 ? 0.55 : 1;
    // low 沒有另外做上下的黑圈，兩端直接是黑的。燈泡的高度偏橘、越往兩端越紅越暗。
    const tone = low && Math.abs(t) > 0.9 ? 0.02 : rib * (0.4 + 0.6 * Math.exp(-3.2 * (t + 0.2) ** 2));
    const core = tone ** 3 * (low ? 0.5 : 1);
    colors.push(...(options.lampsLit ? ([1.35 * tone + 0.5 * core, 0.07 * tone + 0.17 * core, 0.018 * tone + 0.02 * core] as const) : dim([0.5, 0.05, 0.035], 0.8 + 0.4 * tone)));
  }
  paper.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3));
  parts.inside.push(plain(paper.translate(x, y, z)));
  if (!low) {
    const cap = (at: number, r: number, high: number): BufferGeometry => turned([[r, 0], [r, high]], x, at, z, IRON, 8);
    parts.matte.push(cap(y + half - 0.04, 0.33, 0.12), cap(y - half - 0.07, 0.31, 0.11));
    // 朝下的開口看得到燈泡；底下一束短短的穗子。
    parts.inside.push(glowing(round(0, 0, 0, 0.27, 0, 8).rotateX(Math.PI / 2).translate(x, y - half - 0.02, z), options.lampsLit ? [3.4, 1.7, 0.6] : [0.5, 0.3, 0.2]));
    parts.matte.push(only(bar([x, y - half - 0.07, z], [x, y - half - 0.42, z], 0.07, 0xc79a3c), 'left', 'right', 'up', 'down'));
  }
  parts.matte.push(only(bar([x, y + half, z], [x, 10.3, z], 0.04, IRON), 'left', 'right', 'up', 'down'));
}

/** 瓦簷：平瓦上一道一道的筒瓦、簷口的瓦當、靠牆的壓脊；底下是椽子與木板。 */
function eave(parts: AlleyParts, low: boolean, rng: Rng): void {
  const { high, low: foot, front } = EAVE;
  const [left, right] = [X0 + 0.12, X1 - 0.12];
  const at = (x: number, t: number, up = 0): Vector3 => new Vector3(x, high + (foot - high) * t + up, WALL_Z + (front - WALL_Z) * t);
  const courses = low ? 2 : 5;
  parts.stone.push(
    polygons(
      Array.from({ length: courses }, (_, row) => [at(left, (row + 1) / courses, 0.05), at(right, (row + 1) / courses, 0.05), at(right, row / courses), at(left, row / courses)]),
      Array.from({ length: courses }, () => shade(TILE, 0.72 + 0.12 * rng())),
    ),
  );
  const count = low ? 15 : 30;
  const pitch = (right - left) / count;
  const arcs = spread(0, Math.PI, low ? 2 : 5);
  const [faces, tones]: [Vector3[][], number[]] = [[], []];
  for (let index = 0; index < count; index += 1) {
    const x = left + (index + 0.5) * pitch;
    const tone = shade(TILE, 0.92 + 0.3 * rng());
    const reach = low ? 0.26 : 0.18;
    const edge = (angle: number, t: number): Vector3 => at(x - Math.cos(angle) * reach, t, 0.04 + Math.sin(angle) * reach);
    for (const [step, from] of arcs.slice(0, -1).entries()) {
      const to = arcs[step + 1] ?? from;
      faces.push([edge(from, 1), edge(to, 1), edge(to, 0), edge(from, 0)]);
      tones.push(tone);
    }
    parts.stone.push(round(x, foot + 0.07, front + 0.03, reach * 1.15, shade(TILE, 1.25), low ? 6 : 10));
  }
  parts.stone.push(polygons(faces, tones), slab(left, right, high - 0.1, high + 0.32, WALL_Z, 0.1, shade(TILE, 0.9)), slab(left, right, high + 0.32, high + 0.44, WALL_Z, 0.2, shade(TILE, 1.15)));
  // 底下：封簷板、斜的木板、椽子、掛燈籠的竹竿。
  const soffit = (x: number, t: number): Vector3 => at(x, t, -0.16);
  parts.wood.push(
    grain(slab(left, right, foot - 0.3, foot + 0.02, front - 0.16, front - 0.02, shade(CEDAR, 0.8)), 0, rng),
    grain(polygons([[soffit(left, 0), soffit(right, 0), soffit(right, 0.98), soffit(left, 0.98)]], shade(CEDAR, 0.72)), 0, rng),
    ...[left, right].map((x) => grain(polygons([[at(x, 0, -2.1), at(x, 0), at(x, 1), at(x, 1, -0.3)]], shade(CEDAR, 0.75), new Vector3(-11, 11, 1)), 0, rng)),
    grain(rail(left, right, 10.2, 10.34, LANTERNS.z - 0.07, LANTERNS.z + 0.07, 0xc79a5c), 0, rng),
  );
  for (const x of spread(left + 0.2, right - 0.2, low ? 8 : 22)) {
    parts.wood.push(grain(only(bar([x, high - 0.42, WALL_Z], [x, foot - 0.2, front - 0.18], 0.2, shade(CEDAR, 0.95)), 'left', 'right', 'down'), 0, rng));
  }
}

/** 暖簾：背後的光透過來的米色麻布，一片一片的摺子；中間一個碗與三道蒸氣的圖。 */
function noren(parts: AlleyParts, { lampsLit, detail }: BuildingOptions, rng: Rng): void {
  const low = detail === 'low';
  const [x0, x1, hang, z] = [DOOR.x0 + 0.25, DOOR.x1 - 0.25, 7.75, -0.62];
  const power = lampsLit ? (low ? 0.62 : 0.95) : 0.42;
  const strips = 5;
  const wide = (x1 - x0) / strips;
  const folds = low ? 2 : 6;
  const at = (strip: number, fold: number, down: number): Vector3 =>
    new Vector3(x0 + strip * wide + 0.04 + ((wide - 0.08) * fold) / folds, hang - down, z + 0.06 * Math.sin(fold * 1.9 + strip * 2.3) * (0.4 + 0.3 * down) + 0.03 * down);
  for (let strip = 0; strip < strips; strip += 1) {
    const hem = 2.35 + 0.05 * rng();
    for (let fold = 0; fold < folds; fold += 1) {
      const cloth = polygons([[at(strip, fold, hem), at(strip, fold + 1, hem), at(strip, fold + 1, 0), at(strip, fold, 0)]], 0xffffff);
      const tone = power * (0.7 + 0.3 * Math.cos(fold * 1.9 + strip * 2.3) + 0.12 * rng());
      const colors = cloth.getAttribute('color');
      for (let corner = 0; corner < 4; corner += 1) {
        colors.setXYZ(corner, ...dim(corner < 2 ? [0.92, 0.56, 0.24] : [0.6, 0.33, 0.13], tone));
      }
      parts.inside.push(plain(cloth));
    }
  }
  // 圖：碗是一個半圓，蒸氣是三道彎的線；顏色是布上的靛藍。
  const [cx, cy, ink] = [(x0 + x1) / 2, hang - 1.42, dim([0.05, 0.07, 0.15], power)];
  const wave = (dx: number): Vector3[][] =>
    spread(0, 1, low ? 3 : 7).slice(0, -1).map((t) => {
      const point = (u: number, out: number): Vector3 => new Vector3(cx + dx + 0.14 * Math.sin(u * 6.3) + out, cy + 0.2 + 0.72 * u, z + 0.2);
      const next = t + 1 / (low ? 3 : 7);
      return [point(t, 0), point(t, 0.13), point(next, 0.13), point(next, 0)];
    });
  parts.inside.push(
    glowing(round(cx, cy + 0.06, z + 0.2, 0.95, 0, low ? 7 : 16, Math.PI, Math.PI), ink),
    glowing(panel(cx - 1.12, cx + 1.12, cy + 0.02, cy + 0.16, z + 0.2, 0), ink),
    ...[-0.55, -0.06, 0.43].map((dx) => glowing(polygons(wave(dx), 0), ink)),
  );
  parts.wood.push(grain(rail(DOOR.x0, DOOR.x1, hang - 0.02, hang + 0.1, z - 0.06, z + 0.06, 0x8a6236), 0, rng));
}

/** 下半截：格柵的外皮、櫥窗、退進去的門。 */
function front(parts: AlleyParts, options: BuildingOptions, rng: Rng): void {
  const low = options.detail === 'low';
  const back = SKIN_Z - 0.2;
  const header = 10.4;
  // 格柵後面是暗的底板；窗與門上面的格柵後面是透光的紙。
  parts.matte.push(
    ...([[X0, DOOR.x0], [DOOR.x1, WINDOW.x0], [WINDOW.x1, X1]] as const).map(([a, b]) => panel(a, b, 0, 12.3, back, 0x1d1712)),
    panel(DOOR.x0, DOOR.x1, header, 12.3, back, 0x1d1712),
    panel(WINDOW.x0, WINDOW.x1, header, 12.3, back, 0x1d1712),
    panel(WINDOW.x0, WINDOW.x1, 0, WINDOW.sill, back, 0x1d1712),
  );
  parts.stone.push(...([[X0, DOOR.x0], [DOOR.x1, X1]] as const).map(([a, b]) => slab(a, b, 0, 0.34, back - 0.3, -0.02, 0x6d675e)));
  for (const [a, b, c, d] of [
    [X0, DOOR.x0, 0.34, header],
    [DOOR.x1, WINDOW.x0, 0.34, header],
    [WINDOW.x1, X1, 0.34, header],
    [WINDOW.x0, WINDOW.x1, 0.34, WINDOW.sill - 0.2],
    [DOOR.x0, DOOR.x1, DOOR.head + 0.15, header],
    [WINDOW.x0, WINDOW.x1, WINDOW.head + 0.15, header],
  ] as const) {
    parts.wood.push(...slats([a + 0.03, b - 0.03, c, d], SKIN_Z, 0.31, CEDAR, rng, low));
  }
  const paper: Rgb = options.lampsLit ? (low ? [0.62, 0.32, 0.11] : [1.05, 0.55, 0.2]) : [0.4, 0.33, 0.24];
  for (const [a, b, c] of [[DOOR.x0, DOOR.x1, DOOR.head], [WINDOW.x0, WINDOW.x1, WINDOW.head]] as const) {
    parts.inside.push(glowSheet(a, b, c, header, back - 0.05, low ? 4 : 10, 1, (u, v) => dim(paper, (0.72 + 0.28 * Math.sin(u * 19)) * (1 - 0.45 * v))));
  }
  // 橫的大料：格柵的上緣、窗的上下、門楣。
  const timber = shade(CEDAR, 0.7);
  parts.wood.push(
    grain(slab(X0, X1, header, header + 0.42, back, 0.02, timber), 0, rng),
    grain(slab(WINDOW.x0, WINDOW.x1, WINDOW.sill - 0.22, WINDOW.sill, WINDOW.z - 0.2, 0.08, CEDAR), 0, rng),
    grain(slab(WINDOW.x0, WINDOW.x1, WINDOW.head, WINDOW.head + 0.2, WINDOW.z - 0.2, -0.05, timber), 0, rng),
    grain(slab(DOOR.x0, DOOR.x1, DOOR.head, DOOR.head + 0.2, DOOR.z, -0.05, timber), 0, rng),
    ...[DOOR.x0, DOOR.x1, WINDOW.x0, WINDOW.x1].map((x) => grain(only(block(x - 0.16, x + 0.16, 0, header, WINDOW.z - 0.3, -0.04, timber), 'front', 'left', 'right'), Math.PI / 2, rng)),
  );
  sash(parts, WINDOW.z, spread(WINDOW.x0 + 0.1, WINDOW.x1 - 0.1, 4), [WINDOW.sill + 0.08, WINDOW.head - 0.08], shade(CEDAR, 0.55), 0.17, 0.3, low);

  // 門：兩側與頂上的木板、兩扇疊在右半邊的格子拉門，左半邊開著。
  parts.wood.push(
    ...[1, -1].map((turn) => grain(side(turn > 0 ? DOOR.x0 + 0.02 : DOOR.x1 - 0.02, DOOR.z, -0.3, 0, DOOR.head, shade(CEDAR, 0.62), 1, 1, turn as 1 | -1), Math.PI / 2, rng)),
    grain(level(DOOR.x0, DOOR.x1, DOOR.z, -0.3, DOOR.head, shade(CEDAR, 0.5), 1, 1, false), 0, rng),
    grain(slab(DOOR.x0, DOOR.x1, 7.55, DOOR.head, DOOR.z - 0.3, DOOR.z + 0.05, timber), 0, rng),
  );
  for (const [x0, x1, z] of [[-21, DOOR.x1, DOOR.z - 0.18], [-20.6, DOOR.x1 - 0.05, DOOR.z]] as const) {
    parts.glass.push(panel(x0, x1, 1.6, 7.55, z, 0xffffff));
    parts.wood.push(
      ...[x0, x1 - 0.24].map((x) => grain(post(x, x + 0.24, 0.05, 7.55, z - 0.07, z + 0.07, CEDAR), Math.PI / 2, rng)),
      grain(rail(x0, x1, 0.05, 1.7, z - 0.07, z + 0.05, shade(CEDAR, 0.85)), 0, rng),
      ...spread(x0 + 0.24, x1 - 0.24, low ? 3 : 7).slice(1, -1).map((x) => grain(post(x - 0.035, x + 0.035, 1.7, 7.55, z, z + 0.06, CEDAR), Math.PI / 2, rng)),
      ...[3.6, 5.6].map((y) => grain(rail(x0, x1, y, y + 0.07, z, z + 0.05, CEDAR), 0, rng)),
    );
  }
  noren(parts, options, rng);
}

/** 上半截：燒黑的木板、招牌與三盞燈、直的燈箱、通風口、壓頂。 */
function upper(parts: AlleyParts, options: BuildingOptions, rng: Rng): void {
  const low = options.detail === 'low';
  parts.wood.push(...boards([X0, X1, EAVE.high, TOP - 0.3], WALL_Z, low ? 1.2 : 0.62, CHARRED, Math.PI / 2, rng));
  parts.trim.push(slab(X0, X1, TOP - 0.3, TOP, -1.2, 0, IRON));
  const { x0, x1, y0, y1 } = SIGN;
  const z = 0.02;
  // 招牌是三塊厚木板拼的，用鐵條釘在牆上。
  for (const [index, y] of spread(y0, y1, 3).slice(0, -1).entries()) {
    parts.wood.push(grain(slab(x0 + 0.12 * (index % 2), x1 - 0.1 * ((index + 1) % 2), y + 0.015, y + (y1 - y0) / 3 - 0.015, WALL_Z, z, shade(0x6b4426, 0.9 + 0.2 * rng())), 0, rng));
  }
  for (const x of [x0 + 1, x1 - 1]) {
    parts.metal.push(slab(x - 0.12, x + 0.12, y0 - 0.16, y1 + 0.16, WALL_Z, z + 0.05, IRON));
  }
  parts.letters.push(lettering(signText('city_street', 'LITTLE STEAM RAMEN'), { x: (x0 + x1) / 2, y: 13.98, z, height: 1.34, depth: 0.2, color: 0xf6e3bd }, options.detail));
  for (const x of [-22.4, -15.7, -9]) {
    signLamp(parts, x, 16.55, WALL_Z, 1.9 - WALL_Z, IRON, [2.7, 1.9, 1], options);
  }
  lightBox(parts, options);
  louver(parts, -2.6, 14.2, WALL_Z, 2.2, 1.3, 0x5b5148, options.detail);
  parts.stains.push(stain(-3, 7, TOP - 0.35, low ? 3 : 6, 2.6, WALL_Z, 71), stain(-15, 16, y0 - 0.1, low ? 3 : 7, 0.9, WALL_Z, 72));
}

/** 直的燈箱：黑鐵框、兩面透光的板子，上面是碗與蒸氣的圖。 */
function lightBox(parts: AlleyParts, { lampsLit, detail }: BuildingOptions): void {
  const low = detail === 'low';
  const { x, y0, y1, z0, z1, half } = LIGHT_BOX;
  const power = lampsLit ? (low ? 0.8 : 1.35) : 0.5;
  parts.metal.push(
    only(block(x - half, x + half, y0 - 0.1, y0, z0 - 0.1, z1 + 0.1, IRON), 'front', 'left', 'right', 'down', 'up'),
    only(block(x - half, x + half, y1, y1 + 0.1, z0 - 0.1, z1 + 0.1, IRON), 'front', 'left', 'right', 'down', 'up'),
    only(block(x - half, x + half, y0, y1, z1, z1 + 0.1, IRON), 'front', 'left', 'right', 'back'),
    only(block(x - half, x + half, y0, y1, z0 - 0.1, z0, IRON), 'left', 'right', 'back'),
    ...[y0 + 0.5, y1 - 0.5].map((y) => only(block(x - 0.06, x + 0.06, y - 0.06, y + 0.06, WALL_Z, z0, IRON), 'left', 'right', 'up', 'down')),
  );
  const [wide, tall] = [z1 - z0, y1 - y0];
  const red = dim([1, 0.07, 0.03], power * 0.8);
  const steps = low ? 3 : 6;
  const steam = (dx: number): Vector3[][] =>
    spread(0, 1, steps).slice(0, -1).map((t) => {
      const point = (u: number, out: number): Vector3 => new Vector3(dx - 0.05 + 0.09 * Math.sin(u * 6.3) + out, 1.2 * u - 0.3, 0.02);
      return [point(t, 0), point(t, 0.11), point(t + 1 / steps, 0.11), point(t + 1 / steps, 0)];
    });
  parts.inside.push(
    ...bothSides([x, (y0 + y1) / 2, (z0 + z1) / 2], half, () => [
      glowSheet(-wide / 2, wide / 2, -tall / 2, tall / 2, 0, 2, steps, (u, v) => dim([1.15, 0.86, 0.5], power * (0.72 + 0.34 * Math.sin(Math.PI * v)) * (0.86 + 0.14 * Math.sin(Math.PI * u)))),
      glowing(round(0, -0.55, 0.02, 0.55, 0, low ? 7 : 14, Math.PI, Math.PI), red),
      glowing(panel(-0.64, 0.64, -0.58, -0.46, 0.02, 0), red),
      ...[-0.34, 0, 0.34].map((dx) => glowing(polygons(steam(dx), 0), red)),
    ]),
  );
}

/** 門口：候位的長凳、盆栽、立著的菜單牌（只有圖）、門牌與小燈籠。 */
function pavement(parts: AlleyParts, { detail }: BuildingOptions, rng: Rng): void {
  const low = detail === 'low';
  const wood = 0x8a5f38;
  for (const z of [0.5, 0.92, 1.34]) {
    parts.wood.push(grain(crate(-9.4, -3.6, 1.42, 1.56, z - 0.17, z + 0.17, shade(wood, 0.9 + 0.2 * rng())), 0, rng));
  }
  for (const x of [-8.9, -4.1]) {
    parts.wood.push(grain(crate(x - 0.12, x + 0.12, 0, 1.42, 0.4, 1.44, shade(wood, 0.7)), Math.PI / 2, rng));
  }
  pottedShrub(parts, 1.4, 0.95, 0.72, 0x3a3f42, 0x55784a, detail, 611);
  // 斜靠著的菜單牌：六碗麵。
  const board = [
    ...[-0.95, 0.95].map((x) => grain(post(x - 0.08, x + 0.08, 0, 3.5, -0.05, 0.05, wood), Math.PI / 2, rng)),
    grain(slab(-0.95, 0.95, 0.7, 3.42, -0.02, 0.03, 0x231d19), 0, rng),
  ].map((piece) => piece.rotateX(-0.17).translate(-13.6, 0, 1.2));
  parts.wood.push(...board);
  for (const [index, broth] of [0xc98a45, 0x9a3b22, 0xe0c690, 0x6b4a2c, 0xd9a04c, 0xb5522e].entries()) {
    const [x, y] = [index % 2 === 0 ? -0.44 : 0.44, 3 - Math.floor(index / 2) * 0.84];
    parts.matte.push(...[round(x, y, 0.05, 0.35, index % 3 === 0 ? 0x9a2f22 : 0xe8e2d2, low ? 6 : 12), round(x, y, 0.065, 0.28, broth, low ? 6 : 12), round(x - 0.08, y - 0.06, 0.08, 0.1, 0xf0dfae, 6)].map((piece) => piece.rotateX(-0.17).translate(-13.6, 0, 1.2)));
  }
  addressPlate(parts, 3.2, 6.3, SKIN_Z);
}

/** 屋頂：女兒牆、廚房的排煙管、冷氣、通風帽。 */
function roof(parts: AlleyParts, { detail }: BuildingOptions): void {
  const deck = 15.6;
  shell(parts, parts.stucco, { x0: X0, x1: X1, back: -49, front: WALL_Z - 0.1, base: 0, top: TOP, deck, color: 0x8d8375, cap: { height: 0.3, out: 0, color: 0x4d4a46 } });
  airConditioner(parts, -18, deck, -30, 6, detail);
  const sides = detail === 'low' ? 5 : 14;
  const steel = 0xb3b7b8;
  parts.metal.push(
    crate(-9.4, -5.6, deck, deck + 0.8, -21.9, -18.1, 0x9b9a92),
    turned([[1.2, 0.8], [1.2, 3.4], [1.75, 3.6], [1.75, 4.3], [1.3, 4.7], [0.02, 4.75]], -7.5, deck, -20, steel, sides),
    turned([[0.32, 0], [0.32, 5.4], [0.52, 5.5], [0.5, 5.9], [0.02, 6]], -2.2, deck, -14, shade(steel, 0.8), sides),
  );
  roofVent(parts, -22, deck, -12, 0.4, detail);
}

// ── 店裡 ─────────────────────────────────────────────────────────────────

const ROOM = { x0: -25.3, x1: 3.4, top: 9.8, back: -17 } as const;
const COUNTER = { x0: -14.4, x1: 3, front: -8, back: -9.4, top: 3.45 } as const;
const POTS = [-6.9, -3.6, -0.3] as const;
const PENDANTS = spread(-13, 1.8, 5);
const warm: Rgb = [1.3, 0.76, 0.34];
const LAMPS: readonly Lamp[] = [
  ...PENDANTS.map((x): Lamp => ({ at: [x, 6, -8.4], light: warm, reach: 3.6 })),
  // 排煙罩下面、門口的天花板、窗台上面的燈條、後面角落的小燈。
  ...[-6, -1].map((x): Lamp => ({ at: [x, 6.2, -12.8], light: [1.25, 0.95, 0.6], reach: 3.6 })),
  { at: [-20.6, 9, -6.4], light: [1.1, 0.62, 0.27], reach: 6 },
  { at: [-20.6, 8.2, -13], light: [0.9, 0.5, 0.22], reach: 5 },
  ...[-12, -6.4, -0.8].map((x): Lamp => ({ at: [x, 7.8, -1.3], light: [0.95, 0.6, 0.28], reach: 3 })),
];

/** 一碗麵：碗、湯、叉燒、半顆蛋、海苔。 */
function bowl({ solid, low, sides }: Room, x: number, y: number, z: number, radius: number, color: number, broth: number): void {
  const rim = [[radius * 0.94, radius * 0.5], [radius, radius * 0.72]] as const;
  solid.push(turned(low ? [[radius * 0.4, 0], [radius, radius * 0.72]] : [[radius * 0.42, 0], [radius * 0.5, 0.06], ...rim], x, y, z, color, sides), level(x - radius * 0.62, x + radius * 0.62, z - radius * 0.62, z + radius * 0.62, y + radius * 0.6, broth, 1, 1));
  if (!low) {
    const at = y + radius * 0.66;
    solid.push(
      round(0, 0, 0, radius * 0.36, 0xb98468, 8).rotateX(-1.2).translate(x - radius * 0.28, at + 0.04, z + radius * 0.1),
      round(0, 0, 0, radius * 0.24, 0xf4e6bc, 8).rotateX(-1.1).translate(x + radius * 0.34, at + 0.05, z + radius * 0.2),
      round(0, 0, 0, radius * 0.12, 0xe08a28, 6).rotateX(-1.1).translate(x + radius * 0.34, at + 0.08, z + radius * 0.23),
      panel(x + radius * 0.02, x + radius * 0.5, at, at + radius * 0.75, z - radius * 0.45, 0x1d2620),
    );
  }
}

/** 廚房：白磁磚的牆、湯鍋與往上冒的蒸氣（畫在後面的磁磚上）、排煙罩、掛著的杓子與鍋子。 */
function kitchen(room: Room): void {
  const { solid, lights, low, sides, rng, power } = room;
  const [x0, x1, back] = [COUNTER.x0 + 0.4, COUNTER.x1 - 0.2, ROOM.back + 0.06];
  // 磁磚被罩子底下的燈照亮；每口鍋子上面一團往上散開的蒸氣。
  const steam = (x: number, y: number): number =>
    POTS.reduce((sum, pot) => {
      const rise = Math.max(0, y - 4.4);
      const drift = 0.22 * Math.sin(rise * 2.1 + pot);
      return sum + Math.exp(-(((x - pot - drift) / (0.5 + 0.28 * rise)) ** 2)) * Math.min(1, rise * 1.6) * Math.exp(-rise * 0.34);
    }, 0);
  lights.push(
    glowSheet(x0, x1, 0, 8.6, back, low ? 10 : 28, low ? 4 : 11, (u, v) => {
      const [x, y] = [x0 + (x1 - x0) * u, 8.6 * v];
      const lamp = [-6, -1].reduce((sum, at) => sum + 0.55 / (1 + ((x - at) ** 2 + (y - 6) ** 2) / 9), 0.05);
      const cloud = 0.62 * steam(x, y);
      return dim([0.95 * lamp + cloud, 0.78 * lamp + cloud * 0.86, 0.54 * lamp + cloud * 0.62], power);
    }),
  );
  const steel = 0xa9aeae;
  solid.push(crate(x0, x1, 0, 3, -14.8, -12.8, steel), crate(x0 - 0.05, x1, 3, 3.1, -14.9, -12.7, 0xd0d4d4));
  for (const x of POTS) {
    solid.push(turned(low ? [[1, 0], [1.02, 1.86]] : [[0.98, 0], [1, 0.1], [1, 1.75], [1.08, 1.8], [1.02, 1.86]], x, 3.1, -13.7, 0xb9bdbc, sides), level(x - 0.7, x + 0.7, -14.4, -13, 4.86, 0xd8b98a, 1, 1), slab(x - 1.24, x - 0.96, 4.3, 4.42, -13.9, -13.5, 0x5a5d5d), slab(x + 0.96, x + 1.24, 4.3, 4.42, -13.9, -13.5, 0x5a5d5d));
    // 鍋底的爐火。
    lights.push(glowing(panel(x - 0.7, x + 0.7, 2.72, 2.95, -12.78, 0), dim([0.5, 0.9, 2.4], power)));
  }
  // 排煙罩。
  const lean = (x: number, t: number): Vector3 => new Vector3(x + (x < -3 ? 2 : -1.2) * t, 6.6 + 1.9 * t, -12.2 - 1.8 * t);
  solid.push(polygons([[lean(-9.6, 0), lean(2.6, 0), lean(2.6, 1), lean(-9.6, 1)]], 0x8c9394), slab(-9.6, 2.6, 6.25, 6.62, -12.6, -12.18, 0xc4c9c9), sheet(-7.6, 1.4, 8.5, ROOM.top, -14, 0x7e8586));
  lights.push(glowing(rail(-9.4, 2.4, 6.16, 6.25, -12.5, -12.3, 0), dim([2.5, 1.9, 1.15], power)));
  for (let x = -9.1; x < 2.3; x += low ? 2.2 : 0.95) {
    const radius = 0.2 + 0.18 * rng();
    const pan = pick(rng, [0x2b2d2f, 0x3b3e40, 0x7d8486, 0x9a6238], 0x3b3e40);
    solid.push(sheet(x - 0.035, x + 0.035, 5.35, 6.2, -12.2, shade(pan, 0.8)), round(x, 5.25, -12.16, radius, shade(pan, 1.25), low ? 6 : 12));
  }
  // 左邊的碗架：三層疊著的碗。
  for (const y of [4.4, 5.7, 7]) {
    solid.push(crate(x0 + 0.1, x0 + 3.6, y - 0.1, y, -16.4, -15.2, 0x7a4f2c));
    for (let x = x0 + 0.55; x < x0 + 3.4; x += low ? 1.4 : 0.72) {
      solid.push(turned([[0.2, 0], [0.32, 0.26 + 0.12 * Math.floor(1 + 3 * rng())]], x, y, -15.7, pick(rng, [0xe9e4d6, 0x9a2f22, 0x24324a, 0xe9e4d6], 0xe9e4d6), low ? 4 : 7));
    }
  }
}

/** 吧台：木板的檯身、圓凳、碗筷，上面一排吊燈與一條一條的菜單紙。 */
function counter(room: Room): void {
  const { solid, low, sides, rng } = room;
  const { x0, x1, front: near, back: far, top } = COUNTER;
  solid.push(sheet(x0, x1, 0, top - 0.2, near, 0x4d2f1c, low ? 5 : 14, 2), crate(x0 - 0.3, x1, top - 0.2, top, far, near + 0.45, 0xb98450), side(x0, far, near, 0, top - 0.2, 0x4d2f1c, 1, 1, -1), crate(x0, x1, top + 0.5, top + 0.62, far - 0.3, far + 0.35, 0x9a6a3c));
  for (let x = x0 + 0.5; x < x1; x += low ? 1.8 : 0.6) {
    solid.push(sheet(x - 0.05, x + 0.05, 0.2, top - 0.25, near + 0.03, 0x6e452a));
  }
  for (const [index, x] of spread(-13.1, 1.9, 6).entries()) {
    solid.push(
      low ? crate(x - 0.5, x + 0.5, 2.1, 2.4, -7.2, -6.2, 0x8f2a1e) : turned([[0.52, 0], [0.56, 0.08], [0.56, 0.24], [0.5, 0.3], [0.01, 0.31]], x, 2.1, -6.7, 0x8f2a1e, sides),
      low ? sheet(x - 0.08, x + 0.08, 0, 2.1, -6.7, 0x8c8f8e) : turned([[0.42, 0], [0.4, 0.06], [0.07, 0.1], [0.07, 2.1]], x, 0, -6.7, 0x8c8f8e, 7),
    );
    if (!low) {
      solid.push(turned([[0.13, 0], [0.13, 0.42]], x + 1.15, top, -8.9, 0x7a2a1c, 6), turned([[0.09, 0], [0.09, 0.34], [0.03, 0.46]], x + 1.42, top, -8.86, 0x20160f, 6));
    }
    if (low ? index % 3 === 0 : index % 3 !== 1) {
      bowl(room, x, top, -8.35, 0.44, index % 2 === 0 ? 0x24324a : 0x9a2f22, [0xc98a45, 0xb5522e, 0xe0c690][index % 3] ?? 0xc98a45);
    }
  }
  for (const x of PENDANTS) {
    pendant(room, x, 6.15, -8.4, 0.48, ROOM.top, 0x2a1d15, [4.2, 2.6, 1.05]);
  }
  // 菜單：掛在吧台上方的一條條白紙，墨色的短線當作字。
  solid.push(sheet(x0, x1, 8.95, 9.05, -9.6, 0x3a2416));
  for (let x = x0 + 0.5; x < x1 - 0.3; x += low ? 1.5 : 0.78) {
    const hem = 7.15 + 0.2 * rng();
    solid.push(sheet(x - 0.23, x + 0.23, hem, 8.95, -9.58, pick(rng, [0xf0e6cc, 0xf0e6cc, 0xe9c98a], 0xf0e6cc)));
    for (let y = hem + 0.2; y < 8.6 && !low; y += 0.46) {
      solid.push(sheet(x - 0.13, x + 0.04 + 0.1 * rng(), y, y + 0.07, -9.56, 0x3b1c14), sheet(x - 0.05, x + 0.02, y - 0.1, y + 0.2, -9.56, 0x3b1c14));
    }
    solid.push(sheet(x - 0.23, x + 0.23, hem, hem + 0.12, -9.555, 0xa82a1c));
  }
}

/** 進門的這一邊：左牆的木牆裙、畫與層架、兩張小桌、會發光的飲料冰箱、往後面的暖簾。 */
function entrance(room: Room): void {
  const { solid, goods, lights, low, rng, power } = room;
  const { x0, back, top } = ROOM;
  const wall = x0 + 0.05;
  // 左右兩邊的牆：木牆裙、幾張裱框的畫（一個圓當太陽）。
  for (const [x, turn, front_, frames] of [
    [wall, 1, -3, [[-5.2, 0xb8402a, 0xf0e2bc], [-8.4, 0x24324a, 0xe9b04a], [-11.6, 0xe2cfa0, 0x9a2f22]]],
    [ROOM.x1 - 0.05, -1, -1.4, [[-3.4, 0xe2cfa0, 0xb8402a], [-6.3, 0x24324a, 0xf0e2bc]]],
  ] as const) {
    const at = (out: number): number => x + out * turn;
    solid.push(side(x, back, front_, 0, 3.6, 0x6b4226, low ? 3 : 7, 1, turn), side(at(0.03), back, front_, 3.6, 3.78, 0xa8743e, low ? 3 : 7, 1, turn));
    for (const [z, color, mark] of frames) {
      solid.push(side(at(0.05), z - 1.15, z + 1.15, 4.6, 8, 0x2a1a10, 1, 1, turn), side(at(0.08), z - 1, z + 1, 4.75, 7.85, color, 1, 2, turn), round(0, 0, 0, 0.66, mark, low ? 8 : 18).rotateY((turn * Math.PI) / 2).translate(at(0.11), 6.5, z));
    }
  }
  for (const z of [-5.4, -9.4]) {
    solid.push(crate(x0 + 0.4, x0 + 3, 2.4, 2.54, z - 1.1, z + 1.1, 0xb98450), crate(x0 + 1.55, x0 + 1.85, 0, 2.4, z - 0.15, z + 0.15, 0x2a1d15), crate(x0 + 1.4, x0 + 1.75, 2.54, 3.05, z - 0.4, z - 0.1, 0x7a2a1c));
    bowl(room, x0 + 2.2, 2.54, z + 0.4, 0.42, 0xe8e2d2, 0xc98a45);
    for (const dz of [-1.75, 1.75]) {
      solid.push(crate(x0 + 1, x0 + 2.4, 1.3, 1.45, z + dz - 0.45, z + dz + 0.45, 0x8a5f38), crate(x0 + 1.1, x0 + 2.3, 0, 1.3, z + dz - 0.06, z + dz + 0.06, 0x4d2f1c));
    }
  }
  // 冰箱：玻璃門後面一層一層的瓶子，冷白的光。
  const [cold0, cold1, coldZ] = [-18.7, -15.6, back + 2.2];
  solid.push(crate(cold0 - 0.2, cold1 + 0.2, 0, 7.1, back, coldZ - 0.05, 0x9a2f22));
  const drinks = stocked([cold0, coldZ], [cold1, coldZ], 0.7, 5, GROCERY, 0.36);
  const paint = drinks.getAttribute('color');
  for (let corner = 0; corner < paint.count; corner += 1) {
    paint.setXYZ(corner, 1.25 * power, 1.4 * power, 1.4 * power);
  }
  lights.push(drinks, glowing(panel(cold0, cold1, 6.45, 6.95, coldZ, 0), dim([0.95, 0.75, 0.5], power)));
  goods.push(stocked([-24.6, back + 0.9], [-20.4, back + 0.9], 6.4, 1, GROCERY + 4, 0.7));
  solid.push(crate(-24.8, -20.2, 6.28, 6.4, back, back + 1, 0x7a4f2c));
  for (const x of spread(-24.4, -20.6, 4).slice(0, -1)) {
    solid.push(sheet(x + 0.03, x + 0.92, 3.4 + 0.1 * rng(), 5.9, back + 0.2, shade(0x3a4d78, 0.85 + 0.3 * rng())));
  }
  solid.push(sheet(-24.6, -20.4, 0, 5.9, back + 0.08, 0x120c08));
  // 門口天花板的燈：紙的方燈籠。
  for (const z of [-6.4, -13]) {
    solid.push(sheet(-20.62, -20.58, 8.7, top, z, 0x14110f));
    lights.push(glowing(only(block(-21.5, -19.7, 7.8, 8.7, z - 0.9, z + 0.9, 0), 'front', 'left', 'right', 'down'), dim([1.7, 1.05, 0.48], power)));
    solid.push(...[-21.5, -20.6, -19.7].map((x) => sheet(x - 0.04, x + 0.04, 7.8, 8.7, z + 0.92, 0x2a1a10)));
  }
}

/** 櫥窗台：一排食物模型、清酒瓶、招財貓，上面一條暖色的燈。 */
function display(room: Room): void {
  const { solid, lights, low, sides, power } = room;
  const { x0, x1, sill, head } = WINDOW;
  solid.push(crate(x0, x1, 0, sill, -2.7, -1.12, 0x5e3d24), sheet(x0, x1, sill, sill + 0.06, -1.1, 0xa8743e, 6, 1));
  lights.push(glowing(rail(x0 + 0.2, x1 - 0.2, head - 0.16, head - 0.08, -1.32, -1.2, 0), dim([2.6, 1.6, 0.72], power)));
  for (const [index, broth] of [0xc98a45, 0xb5402a, 0xe0c690, 0xd9a04c, 0x8a4a26].entries()) {
    const x = x0 + 1.5 + index * 1.25;
    solid.push(crate(x - 0.52, x + 0.52, sill, sill + 0.14 + 0.24 * (index % 2), -2.3, -1.4, 0x2a1a10));
    bowl(room, x, sill + 0.14 + 0.24 * (index % 2), -1.85, 0.46, index % 2 === 0 ? 0x9a2f22 : 0x24324a, broth);
  }
  // 清酒瓶：有高有矮，瓶肩收成細頸，中間一圈標籤。
  for (const [index, x] of (low ? [-1, 0.6] : [-6.2, -5.5, -4.8, -1, -0.3, 0.4, 1.1]).entries()) {
    const [tall, glass] = [0.95 + 0.2 * (index % 3), [0x2f4a34, 0x3a2416, 0x7f9a94][index % 3] ?? 0x2f4a34];
    solid.push(turned([[0.2, 0], [0.2, tall * 0.62], [0.08, tall * 0.82], [0.08, tall]], x, sill, -1.9, glass, low ? 4 : 7), turned([[0.205, tall * 0.18], [0.205, tall * 0.5]], x, sill, -1.9, index % 2 === 0 ? 0xefe3c4 : 0xb8402a, low ? 4 : 7));
  }
  // 招財貓：身體、頭、耳朵、舉起來的手、金色的鈴鐺。
  const [cat, white] = [-3, 0xf0e8d6];
  solid.push(
    turned([[0.3, 0], [0.38, 0.12], [0.36, 0.45], [0.22, 0.66]], cat, sill, -1.8, white, sides),
    turned([[0.1, 0.56], [0.29, 0.72], [0.3, 0.88], [0.2, 1.06], [0.01, 1.1]], cat, sill, -1.8, white, sides),
    polygons([[new Vector3(cat - 0.26, sill + 1, -1.7), new Vector3(cat - 0.06, sill + 1.06, -1.7), new Vector3(cat - 0.2, sill + 1.26, -1.7)], [new Vector3(cat + 0.06, sill + 1.06, -1.7), new Vector3(cat + 0.26, sill + 1, -1.7), new Vector3(cat + 0.2, sill + 1.26, -1.7)]], 0xb8402a),
    only(bar([cat + 0.3, sill + 0.4, -1.7], [cat + 0.42, sill + 1.12, -1.62], 0.17, white), 'left', 'right', 'up', 'down', 'front'),
    round(cat, sill + 0.6, -1.4, 0.09, 0xe0a83a, 6),
  );
}

function interior(parts: AlleyParts, options: BuildingOptions): void {
  const room = emptyRoom(options, 0x4a3e);
  chamber(room, [ROOM.x0, ROOM.x1, 0.02, ROOM.top], [ROOM.back, WINDOW.z - 0.1], 0x54483d, 0xb58f63, 0x3a2a1e);
  kitchen(room);
  counter(room);
  entrance(room);
  display(room);
  // 天花板的木樑。
  for (const x of spread(ROOM.x0 + 2, ROOM.x1 - 2, 6)) {
    room.solid.push(only(block(x - 0.18, x + 0.18, ROOM.top - 0.42, ROOM.top, ROOM.back, -1.2, 0x4d2f1c), 'left', 'right', 'down'));
  }
  furnish(parts, room, LAMPS);
}

export function littleSteamRamen(parts: AlleyParts, options: BuildingOptions): void {
  const rng = createRng(0x3a7e);
  front(parts, options, rng);
  eave(parts, options.detail === 'low', rng);
  for (const x of spread(X0 + 1.4, X1 - 1.4, LANTERNS.count - 1)) {
    lantern(parts, x, options);
  }
  upper(parts, options, rng);
  pavement(parts, options, rng);
  roof(parts, options);
  interior(parts, options);
}
