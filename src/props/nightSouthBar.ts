// 2-2 轉角的酒吧 The Crooked Stool：兩層的老木樓。一樓漆成墨綠：小格的窗、一排彩色玻璃的氣窗；轉角斜切，門對著路口，樓上由一根鐵柱撐著。
// 正面掛出來的霓虹是一張歪一邊的高腳凳。朝路口的側牆也做完。單位是英尺，座標與整排建築相同（nightSouth.ts）。
import { BufferAttribute, CircleGeometry, Vector3, type BufferGeometry } from 'three';
import { createRng, type Rng } from '../core/rng';
import { signText } from '../level/environmentSigns';
import type { LightPanel } from '../render/lightBake';
import { arc, place, turned, WEST, type AlleyParts } from './alleyKit';
import { siding } from './backyardHouses';
import { bulbs, dim, glowSheet } from './cinemaKit';
import type { Lamp } from './cinemaLobby';
import { glowing, pick, plain, type Rgb } from './interiorKit';
import { bar, block, only, type Point } from './partShapes';
import { lettering } from './signLetters';
import { airConditioner, downspout, electricalBox, louver, panel, roofVent, shell, stain, wall, type BuildingBlock, type BuildingOptions, type Opening } from './storefrontKit';
import { along, bothSides, crate, emptyRoom, furnish, level, neonLight, neonTube, panelDoor, pendant, post, quad, rail, round, sash, sheet, side, signLamp, slab, spread, upperWindows, wallLantern, type Room, type UpperWindow } from './nightSouthKit';
import { polygons, prism, shade } from './victorianHouse';

const [X1, TOP] = [-58, 22];
/** 側牆的牆面（線腳與窗台再往外凸一點，才不會超出基地）、正面樓上的牆面。 */
const [LEFT, WALL_Z] = [-96.45, -0.45];
/** 一樓斜切的轉角：斜牆從側牆的這裡到正面的那裡。 */
const CUT = { x: -90.8, z: -6.2 } as const;
const HEAD = 9.7;
const FASCIA = { y0: 9.7, y1: 11.75 } as const;
const UPPER = { y0: 12.2, y1: 20 } as const;
/** 側牆的店面到這裡為止，再往後是漆過的磚牆。 */
const SHOP_BACK = -23;
const LAMP = { y: 12.85, out: 1.95 } as const;
const STOOL = { x: -72.4, y: 16.5, z: 2.75, wide: 1.95, tall: 2.95 } as const;

const GREEN = 0x274638;
const GOLD = 0xd9ac52;
const SIDING = 0x8b968a;
const CREAM = 0xd6cbb0;
const IRON = 0x1d2321;
const BRICK = 0xb9ad94;

export const BAR_SOLIDS: readonly BuildingBlock[] = [
  { x0: LEFT, x1: CUT.x, front: CUT.z, back: -49, top: TOP },
  { x0: LEFT, x1: CUT.x, front: 0, back: CUT.z, base: HEAD, top: TOP },
  { x0: CUT.x, x1: X1, front: 0, back: -49, top: TOP },
];

export const BAR_LIGHTS: readonly LightPanel[] = [
  // 正面的窗、朝路口的窗、轉角的吊燈。
  { at: [-79, 6.2, 0.1], facing: 180, size: [21, 6], color: 0xff9c3e, strength: 1.15 },
  { at: [LEFT - 0.1, 6.2, -14.8], facing: 270, size: [13, 6], color: 0xff9c3e, strength: 1.1 },
  { at: [-94.4, 8.3, -2.4], facing: 'all', size: [1, 1], color: 0xffb868, strength: 1 },
  // 招牌上的燈、霓虹的高腳凳。
  { at: [-78.6, LAMP.y, LAMP.out], facing: 'down', size: [22, 1], color: 0xffc27c, strength: 0.6 },
  { at: [-78.6, LAMP.y - 0.3, LAMP.out], facing: 0, size: [22, 1], color: 0xffc27c, strength: 0.6 },
  { at: [STOOL.x, STOOL.y, STOOL.z], facing: 'all', size: [1, 3], color: 0xff5326, strength: 0.55 },
];

// ── 一樓 ─────────────────────────────────────────────────────────────────

const STAINED: readonly Rgb[] = [[0.62, 0.24, 0.03], [0.6, 0.05, 0.03], [0.04, 0.32, 0.12], [0.5, 0.27, 0.06]];

/** 一格店面，朝 +Z、柱子的正面在 z = 0：石腳、嵌板、小格的窗、上面一排彩色玻璃。 */
function bay(parts: AlleyParts, x0: number, x1: number, options: BuildingOptions): void {
  const low = options.detail === 'low';
  const [sill, glass] = [3, 8];
  parts.stone.push(slab(x0, x1, 0, 0.32, -0.6, 0.02, 0x56534d));
  parts.trim.push(
    rail(x0, x1, 0.32, sill - 0.2, -0.6, -0.14, shade(GREEN, 0.8)),
    ...[[0.32, 0.62], [sill - 0.5, sill - 0.2]].map(([a = 0, b = 0]) => rail(x0, x1, a, b, -0.14, -0.04, GREEN)),
    slab(x0, x1, sill - 0.2, sill, -0.6, 0.12, shade(GREEN, 1.3)),
    rail(x0, x1, glass, glass + 0.26, -0.6, -0.04, GREEN),
    rail(x0, x1, HEAD - 0.12, HEAD + 0.1, -0.6, -0.04, GREEN),
  );
  const cells = spread(x0, x1, Math.max(1, Math.round((x1 - x0) / 3.4)));
  for (const [index, x] of cells.entries()) {
    const next = cells[index + 1];
    parts.trim.push(only(block(Math.max(x0, x - 0.15), Math.min(x1, x + 0.15), 0.62, sill - 0.5, -0.14, -0.04, GREEN), 'front', 'left', 'right'));
    if (next !== undefined) {
      parts.trim.push(slab(x + 0.36, next - 0.36, 0.85, sill - 0.72, -0.14, -0.06, shade(GREEN, 1.18)));
    }
  }
  const columns = Math.max(2, Math.round((x1 - x0) / (low ? 2.7 : 1.35)));
  sash(parts, -0.42, spread(x0 + 0.06, x1 - 0.06, columns), spread(sill + 0.05, glass - 0.03, low ? 2 : 4), GREEN, low ? 0.12 : 0.085, 0.16, low);
  // 彩色玻璃：每一格一塊底色，中間一顆菱形；鉛條是暗的。
  const [y0, y1, z] = [glass + 0.26, HEAD - 0.12, -0.4];
  const middle = (y0 + y1) / 2;
  const power = options.lampsLit ? (low ? 0.55 : 0.9) : 0.3;
  for (const [index, x] of spread(x0, x1, columns).slice(0, -1).entries()) {
    const wide = (x1 - x0) / columns;
    const [ground, gem] = [STAINED[index % 2 === 0 ? 0 : 3] ?? STAINED[0], STAINED[1 + (index % 2)] ?? STAINED[1]];
    const face = (points: readonly (readonly [number, number])[], out: number): BufferGeometry => polygons([points.map(([u, y]) => new Vector3(x + u * wide, y, z + out))], 0xffffff);
    parts.inside.push(
      glowing(face([[0.04, y0], [0.96, y0], [0.96, y1], [0.04, y1]], 0), dim(ground ?? [1, 1, 1], power * (0.8 + 0.2 * Math.sin(index * 2.4)))),
      glowing(face([[0.22, middle], [0.5, y0 + 0.12], [0.78, middle], [0.5, y1 - 0.12]], 0.02), dim(gem ?? [1, 1, 1], power)),
    );
    parts.trim.push(only(block(x - 0.04, x + 0.04, y0, y1, z - 0.02, z + 0.08, IRON), 'front', ...(low ? [] : (['left', 'right'] as const))));
  }
}

/** 壁柱：柱腳、凹槽的柱身、柱頭；crown 是橫匾上的那一塊（字經過的地方不放）。 */
function pilaster(parts: AlleyParts, x0: number, x1: number, low: boolean, crown = true): void {
  const middle = (x0 + x1) / 2;
  parts.trim.push(
    slab(x0 - 0.05, x1 + 0.05, 0, 1, -0.6, 0.08, shade(GREEN, 0.8)),
    post(x0, x1, 1, FASCIA.y1, -0.6, 0, GREEN),
    ...(low ? [] : [-0.24, 0, 0.24]).map((dx) => post(middle + dx - 0.05, middle + dx + 0.05, 1.3, 8.7, 0, 0.05, shade(GREEN, 1.2))),
    slab(x0 - 0.05, x1 + 0.05, 8.9, 9.15, -0.6, 0.12, GOLD),
    ...(crown ? [slab(x0 + 0.08, x1 - 0.08, FASCIA.y0, FASCIA.y1, -0.1, 0.24, shade(GREEN, 1.15))] : []),
  );
}

/** 橫匾與上面的線腳；out 是線腳往外凸多少。 */
function fascia(parts: AlleyParts, x0: number, x1: number, out: number): void {
  const { y0, y1 } = FASCIA;
  parts.trim.push(
    rail(x0, x1, y0, y1, -0.6, 0.04, shade(GREEN, 0.78)),
    ...[y0 + 0.16, y1 - 0.2].map((y) => rail(x0, x1, y, y + 0.05, 0.04, 0.07, GOLD)),
    slab(x0, x1, y1, y1 + 0.2, -0.6, out * 0.5, GREEN),
    slab(x0, x1, y1 + 0.2, UPPER.y0 + 0.02, -0.6, out, shade(GREEN, 1.25)),
  );
}

/** 切掉的轉角：斜牆上一對門、兩盞燈籠、彩色玻璃；頭上是二樓的底板與吊燈，外角一根鐵柱。 */
function corner(parts: AlleyParts, options: BuildingOptions): void {
  const { lampsLit, detail } = options;
  const low = detail === 'low';
  along(parts, [LEFT, CUT.z], [CUT.x, 0], (part, length) => {
    const middle = length / 2;
    const [x0, x1, high] = [middle - 2.5, middle + 2.5, 7.6];
    part.trim.push(
      ...[[0, x0], [x1, length]].map(([a = 0, b = 0]) => rail(a, b, 0.3, HEAD, -0.4, -0.05, GREEN)),
      ...[[0.3, x0 - 0.35], [x1 + 0.35, length - 0.3]].map(([a = 0, b = 0]) => slab(a, b, 0.7, 4.4, -0.05, 0.02, shade(GREEN, 1.2))),
      ...[x0, x1].map((x) => post(x - 0.18, x + 0.18, 0, HEAD, -0.4, 0.06, shade(GREEN, 1.1))),
      rail(x0, x1, high, high + 0.35, -0.4, 0, GREEN),
      rail(x0, x1, 9.4, HEAD, -0.4, 0, GREEN),
      // 彩色玻璃之間的鉛條：後面一整片深色的底。
      panel(x0, x1, high + 0.3, 9.45, -0.26, IRON),
    );
    // 牆腳的石條與門檻。
    part.stone.push(slab(0, x0, 0, 0.3, -0.4, 0.02, 0x56534d), slab(x1, length, 0, 0.3, -0.4, 0.02, 0x56534d), only(block(x0, x1, 0, 0.1, -0.45, 0.06, 0x7d766a), 'up', 'front'));
    panelDoor(part, [x0 + 0.18, middle - 0.02], high, -0.28, 0x6e2a1f, middle - 0.24);
    panelDoor(part, [middle + 0.02, x1 - 0.18], high, -0.28, 0x6e2a1f, middle + 0.24);
    const power = lampsLit ? (low ? 0.55 : 0.9) : 0.3;
    const lights = spread(x0 + 0.18, x1 - 0.18, 5);
    for (const [index, x] of lights.slice(0, -1).entries()) {
      part.inside.push(glowing(panel(x + 0.04, (lights[index + 1] ?? x) - 0.04, high + 0.35, 9.4, -0.2, 0), dim(STAINED[index % 4] ?? [1, 1, 1], power)));
    }
    for (const x of [x0 - 0.85, x1 + 0.85]) {
      wallLantern(part, x, 5.6, 0, options);
    }
  });
  const outline = [new Vector3(LEFT, 0, CUT.z), new Vector3(LEFT, 0, -0.1), new Vector3(CUT.x, 0, -0.1)];
  const flat = (y: number, inset: number): Vector3[] => {
    const centre = outline.reduce((sum, point) => sum.add(point), new Vector3()).divideScalar(3);
    return outline.map((point) => point.clone().lerp(centre, inset).setY(y));
  };
  parts.enamel.push(polygons([flat(0.03, 0)], 0x2f3b36), polygons([flat(0.04, 0.09)], 0xb7aa8c), polygons([flat(0.05, 0.16)], 0x7d3a2b), polygons([flat(0.06, 0.2)], 0xb7aa8c));
  parts.trim.push(polygons([flat(HEAD, 0).reverse()], shade(CREAM, 0.8)));
  // 吊燈：一根鏈子、六角的玻璃罩。
  const [x, y, z, sides] = [-94.4, 7.9, -2.4, low ? 6 : 8];
  parts.metal.push(turned([[0.42, 0.95], [0.12, 1.25], [0.02, 1.3]], x, y, z, IRON, sides), turned([[0.02, -0.1], [0.3, -0.06], [0.32, 0]], x, y, z, IRON, sides), only(block(x - 0.03, x + 0.03, y + 1.25, HEAD, z - 0.03, z + 0.03, IRON), 'front', 'left', 'right', 'back'));
  parts.inside.push(glowing(turned([[0.3, 0], [0.38, 0.95]], x, y, z, 0, sides), lampsLit ? (low ? [2, 1.3, 0.55] : [3.2, 2, 0.85]) : [0.7, 0.6, 0.42]));
  // 鐵柱。
  const [px, pz] = [LEFT + 0.42, -0.62];
  const shaft = low ? 5 : 12;
  parts.metal.push(
    prism([[px - 0.4, pz - 0.4], [px + 0.4, pz - 0.4], [px + 0.4, pz + 0.4], [px - 0.4, pz + 0.4]], 0, 0.8, IRON),
    turned([[0.36, 0.8], [0.36, 1], [0.25, 1.15], [0.22, 8.3], [0.3, 8.42], [0.26, 8.55], [0.4, 9.2]], px, 0, pz, IRON, shaft),
    turned([[0.31, 0], [0.31, 0.12]], px, 8.3, pz, GOLD, shaft),
    prism([[px - 0.42, pz - 0.42], [px + 0.42, pz - 0.42], [px + 0.42, pz + 0.42], [px - 0.42, pz + 0.42]], 9.2, HEAD, IRON),
  );
}

/** 右端上樓的門：素面的門、一格氣窗、信箱與門鈴。 */
function flatDoor(parts: AlleyParts, x0: number, x1: number, options: BuildingOptions): void {
  const [door0, door1, z] = [x0 + 2.2, x0 + 5.4, -0.9];
  parts.trim.push(
    ...[[x0, door0], [door1, x1]].map(([a = 0, b = 0]) => post(a, b, 0, HEAD, -0.95, -0.08, GREEN)),
    rail(door0, door1, 7.2, 7.5, -0.95, -0.08, GREEN),
    rail(door0, door1, 8.7, HEAD, -0.95, -0.08, GREEN),
    slab(x0 + 0.35, door0 - 0.35, 0.8, 8.8, -0.08, -0.01, shade(GREEN, 1.18)),
    slab(door1 + 0.35, x1 - 0.35, 5, 8.8, -0.08, -0.01, shade(GREEN, 1.18)),
    rail(door0, door1, 0.05, 7.2, z - 0.05, z, 0x7a3325),
    ...[[0.6, 2.6], [3, 6.6]].flatMap(([a = 0, b = 0]) => [door0 + 0.35, (door0 + door1) / 2 + 0.12].map((x) => slab(x, x + 1.13, a, b, z, z + 0.06, 0x8c3f2e))),
  );
  parts.inside.push(glowing(panel(door0, door1, 7.5, 8.7, -0.6, 0), options.lampsLit ? [0.62, 0.36, 0.13] : [0.2, 0.19, 0.17]));
  parts.steel.push(slab(door1 - 0.36, door1 - 0.22, 3.1, 3.5, z, z + 0.14, 0xd3b169));
  // 四格信箱。
  parts.metal.push(slab(door1 + 0.5, x1 - 0.5, 3.1, 4.6, -0.08, 0.06, 0x9a8a5c), ...[0, 1].flatMap((row) => [0, 1].map((column) => panel(door1 + 0.56 + column * 0.62, door1 + 1.08 + column * 0.62, 3.18 + row * 0.72, 3.8 + row * 0.72, 0.07, 0xb9a66e))));
}

// ── 樓上 ─────────────────────────────────────────────────────────────────

/** 樓上的一面：雨淋板、窗與窗套、轉角板、托座撐著的大簷口；朝 +Z、牆面在 z = 0。out 是簷口往外凸多少。 */
function storey(parts: AlleyParts, [x0, x1]: readonly [number, number], windows: readonly UpperWindow[], out: number, options: BuildingOptions, rng: Rng): void {
  const low = options.detail === 'low';
  const [half, y0, y1] = [1.3, 14.4, 18.8];
  const holes: Opening[] = upperWindows(parts, windows, { half, y0, y1, z: 0, deep: 0.4, frame: CREAM, stone: CREAM, bright: 1.2 }, options, rng);
  parts.trim.push(
    siding([UPPER.y0, UPPER.y1], () => [x0, x1], SIDING, holes, options.detail, rng, []),
    // 窗套：兩側的板子與窗洞的頂面（從街上往上看得到）。
    ...holes.flatMap(([a, b, c, d]) => [post(a - 0.34, a, c - 0.05, d, -0.42, 0.2, CREAM), post(b, b + 0.34, c - 0.05, d, -0.42, 0.2, CREAM), only(block(a, b, d, d + 0.2, -0.45, 0.1, CREAM), 'down')]),
    ...[[x0, x0 + 0.5], [x1 - 0.5, x1]].map(([a = 0, b = 0]) => post(a, b, UPPER.y0, UPPER.y1, 0, 0.14, CREAM)),
    // 簷口：橫帶、上面的線腳與挑出來的簷。
    rail(x0, x1, UPPER.y1, 21.1, -0.2, 0.14, CREAM),
    rail(x0, x1, UPPER.y1, UPPER.y1 + 0.14, 0.14, 0.2, shade(CREAM, 1.1)),
    slab(x0, x1, 21.1, 21.4, -0.4, out * 0.82, shade(CREAM, 0.95)),
    slab(x0, x1, 21.4, TOP, -0.4, out, CREAM),
  );
  const pitch = low ? 5.5 : 2.72;
  for (const x of spread(x0 + 0.32, x1 - 0.32, Math.round((x1 - x0) / pitch))) {
    parts.trim.push(only(block(x - 0.16, x + 0.16, 20.55, 21.1, 0.14, out * 0.74, CREAM), 'front', 'left', 'right', 'down'), ...(low ? [] : [only(block(x - 0.13, x + 0.13, 20.1, 20.55, 0.14, out * 0.4, CREAM), 'front', 'left', 'right', 'down')]));
  }
}

/** 兩面牆在轉角接起來的地方：橫匾、線腳、轉角板與簷口各補一塊，才不會從縫裡看到天空。 */
function cornerJoint(parts: AlleyParts): void {
  const joint = (out: number, front: number, y0: number, y1: number, color: number): BufferGeometry => slab(LEFT - out, LEFT + 0.4, y0, y1, -1.4, front, color);
  parts.trim.push(
    joint(0.04, 0.04, FASCIA.y0, FASCIA.y1, shade(GREEN, 0.78)),
    joint(0.2, 0.31, FASCIA.y1, FASCIA.y1 + 0.2, GREEN),
    joint(0.4, 0.62, FASCIA.y1 + 0.2, UPPER.y0 + 0.02, shade(GREEN, 1.25)),
    joint(0.15, WALL_Z + 0.15, UPPER.y0, 21.1, CREAM),
    joint(0.33, WALL_Z + 1.43, 21.1, 21.4, shade(CREAM, 0.95)),
    joint(0.4, WALL_Z + 1.75, 21.4, TOP, CREAM),
  );
}

/** 掛出來的霓虹：橢圓的鐵盤、外圈綠、中間一張歪一邊的高腳凳；兩面一樣。 */
function neonStool(parts: AlleyParts, options: BuildingOptions): void {
  const low = options.detail === 'low';
  const { x, y, z, wide, tall } = STOOL;
  const [half, steps] = [0.18, low ? 12 : 24];
  const oval = (scale: number, out: number): Point[] => arc(0, 0, out, 1, 0, 360, steps).slice(1).map(([a, b, c]) => [a * wide * scale, b * tall * scale, c]);
  // 凳子往右歪：先直著畫，再轉一個角度。
  const tilt = -0.24;
  const at = (a: number, b: number): Point => [a * Math.cos(tilt) - b * Math.sin(tilt), a * Math.sin(tilt) + b * Math.cos(tilt) - 0.05, 0.16];
  const seat = arc(0, 0, 0, 1, 0, 360, low ? 6 : 12).slice(1).map(([a, b]) => at(a * 0.92, 1.25 + b * 0.24));
  const [green, red] = [neonLight('green', options), neonLight('red', options)];
  const face = (): BufferGeometry[] => {
    const plate = new CircleGeometry(1, steps).scale(wide, tall, 1);
    const positions = plate.getAttribute('position');
    const colors: number[] = [];
    for (let index = 0; index < positions.count; index += 1) {
      const lit = options.lampsLit ? (index === 0 ? dim(red, 0.028) : dim(green, 0.035)) : ([0, 0, 0] as const);
      colors.push(lit[0] + 0.01, lit[1] + 0.014, lit[2] + 0.012);
    }
    plate.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3));
    return [
      plain(plate),
      neonTube(oval(0.9, 0.16), 0.06, 'green', options, true),
      neonTube(seat, 0.075, 'red', options, true),
      ...[[-0.72, -1.02], [0.72, 1.02], [-0.24, -0.4], [0.24, 0.4]].map(([top = 0, foot = 0]) => neonTube([at(top, 1.02), at(foot, Math.abs(foot) > 0.5 ? -1.95 : -1.55)], 0.06, 'amber', options)),
      ...[[-0.25, 0.86], [-1.05, 0.93]].map(([b = 0, reach = 0]) => neonTube([at(-reach, b), at(reach, b)], 0.05, 'amber', options)),
    ];
  };
  parts.inside.push(...bothSides([x, y, z], half, face));
  const rim = arc(0, 0, 0, 1, 0, 360, steps).map(([a, b]) => [a * wide, b * tall] as const);
  parts.metal.push(
    polygons(
      rim.slice(0, -1).map(([a, b], index) => {
        const [c, d] = rim[index + 1] ?? [a, b];
        return [new Vector3(x - half, y + b, z + a), new Vector3(x + half, y + b, z + a), new Vector3(x + half, y + d, z + c), new Vector3(x - half, y + d, z + c)];
      }),
      IRON,
      new Vector3(x, y, z),
    ),
    slab(x - 0.25, x + 0.25, y - 1.9, y + 2.2, WALL_Z, WALL_Z + 0.24, IRON),
    ...[y - 1.4, y + 1.6].map((up) => only(bar([x, up, WALL_Z], [x, up, z - wide * 0.8], 0.13, IRON), 'left', 'right', 'up', 'down')),
    only(bar([x, y + 3.3, WALL_Z], [x, y + tall - 0.08, z + 0.2], 0.05, IRON), 'left', 'right', 'up', 'down'),
  );
}

function outside(parts: AlleyParts, options: BuildingOptions, rng: Rng): void {
  const { detail } = options;
  const low = detail === 'low';
  // 正面：兩格店面、上樓的門、橫匾與招牌。
  bay(parts, -89.9, -79.2, options);
  bay(parts, -78.2, -67.6, options);
  flatDoor(parts, -66.6, -59, options);
  for (const [a, b] of [[CUT.x, -89.9], [-79.2, -78.2], [-67.6, -66.6], [-59, X1]] as const) {
    pilaster(parts, a, b, low, a !== -79.2);
  }
  fascia(parts, LEFT, X1, 0.62);
  parts.letters.push(lettering(signText('city_street', 'THE CROOKED STOOL'), { x: -78.7, y: FASCIA.y0 + 0.39, z: 0.05, height: 1.24, depth: 0, color: 0xffd98c }, detail));
  for (const x of spread(-88.4, -69, 4)) {
    signLamp(parts, x, LAMP.y, WALL_Z, LAMP.out - WALL_Z, 0x2c4a3c, [2.7, 1.8, 0.9], options);
  }
  place(parts, 0, 0, WALL_Z, (part) => {
    storey(part, [LEFT, X1], [{ x: -93.1, life: 'dark' }, { x: -89.3, life: 'curtain' }, { x: -81.9, life: 'dark' }, { x: -78.1, life: 'dark' }, { x: -66.6, life: 'tv' }, { x: -62.8, life: 'dark' }], 1.75, options, rng);
  });
  cornerJoint(parts);
  neonStool(parts, options);
  corner(parts, options);

  // 朝路口的側牆：前段是店面，後段是漆成兩色的磚牆。
  place(parts, WEST, LEFT, 0, (part) => {
    const shopEnd = CUT.z - 0.05;
    bay(part, SHOP_BACK + 1, shopEnd - 1, options);
    pilaster(part, SHOP_BACK, SHOP_BACK + 1, low);
    pilaster(part, shopEnd - 1, shopEnd, low);
    fascia(part, SHOP_BACK, WALL_Z, 0.4);
    storey(part, [-49, WALL_Z], [{ x: -4.6, life: 'dark' }, { x: -13, life: 'blind' }, { x: -21.4, life: 'dark' }, { x: -31, life: 'dark' }, { x: -41, life: 'curtain' }], 0.4, options, rng);
    const door: Opening = [-33.6, -30, 0, 7.4];
    part.brick.push(wall([-49, SHOP_BACK, 3.6, UPPER.y0], 0, BRICK, [door], 0.5), wall([-49, SHOP_BACK, 0, 3.6], 0, shade(GREEN, 1.2), [door], 0.5));
    part.trim.push(rail(-49, SHOP_BACK, UPPER.y0 - 0.15, UPPER.y0 + 0.1, 0, 0.18, CREAM), rail(door[0], door[1], 0.05, 7.4, -0.5, -0.4, 0x5a4334), slab(door[0] + 0.3, door[1] - 0.3, 0.5, 6.9, -0.4, -0.36, 0x6b5140));
    // 後門上的壁燈。
    part.trim.push(slab(-32.15, -31.45, 8.2, 8.62, 0, 0.45, IRON));
    part.inside.push(glowing(panel(-32.08, -31.52, 7.9, 8.2, 0.34, 0), options.lampsLit ? [1.9, 1.25, 0.65] : [0.5, 0.45, 0.35]));
    downspout(part, -24.2, 0, 20.4, 0x5b5f58, detail);
    electricalBox(part, -37, 3.6, 0, 11.6);
    louver(part, -42.6, 6.6, 0, 2, 1.5, 0x8d8674, detail);
    part.stains.push(stain(-36, 24, UPPER.y0 - 0.2, low ? 3 : 10, 3.6, 0, 411), stain(-42.6, 2.4, 6.6, low ? 1 : 4, 3, 0, 412));
  });
  // 側牆比基地的邊退進來一點：牆腳補一條水泥，接上人行道（正面 3 呎內基地自己有鋪）。
  parts.stone.push(level(-97, LEFT + 0.1, -49, -3, 0.02, 0xb3afa4, 1, low ? 4 : 12));
  parts.stains.push(stain(-90, 12, UPPER.y1 - 0.05, low ? 2 : 7, 2.4, WALL_Z + 0.08, 413), stain(-66, 14, UPPER.y1 - 0.05, low ? 2 : 7, 2.2, WALL_Z + 0.08, 414));
}

function roof(parts: AlleyParts, { detail }: BuildingOptions): void {
  const deck = 20.2;
  // 側牆自己做，外殼只從簷口開始；右邊與背面的牆補到地。
  const [stucco, front] = [0x8f8a7c, WALL_Z - 0.2];
  shell(parts, parts.stucco, { x0: LEFT, x1: X1, back: -49, front, base: UPPER.y1, top: TOP, deck, color: stucco, cap: { height: 0.2, out: 0, color: 0x6f6c62 } });
  parts.stucco.push(only(block(LEFT, X1, 0, UPPER.y1, -49, front, stucco), 'right', 'back'));
  // 磚煙囪與兩個陶管、冷氣、通風帽。
  parts.brick.push(only(block(-68, -65.2, deck, 26.2, -28, -25, 0x7d4a3a), 'front', 'left', 'right', 'back'));
  parts.stone.push(block(-68.25, -64.95, 26.2, 26.6, -28.25, -24.75, 0xa59a86), ...[-67.3, -65.9].map((x) => turned(detail === 'low' ? [[0.34, 0], [0.4, 1.35]] : [[0.36, 0], [0.32, 1.1], [0.4, 1.2], [0.4, 1.35]], x, 26.6, -26.5, 0xa9573a, detail === 'low' ? 4 : 10)));
  airConditioner(parts, -84, deck, -32, 6.5, detail);
  roofVent(parts, -75, deck, -14, 0.45, detail);
}

// ── 店裡 ─────────────────────────────────────────────────────────────────

const ROOM = { x0: -95.9, x1: -58.7, top: 9.55, back: -20, front: -0.75 } as const;
const COUNTER = { x0: -89, x1: -67.5, z0: -12.6, z1: -10.9, top: 3.6 } as const;
const SHADES = spread(-87, -69.5, 5);
const LAMPS: readonly Lamp[] = [
  ...SHADES.map((x): Lamp => ({ at: [x, 6, -11.6], light: [1.15, 0.62, 0.22], reach: 3.4 })),
  // 酒架底下的光、窗邊的小桌燈、飛鏢盤的燈、門口。
  ...[-86, -78.5, -71].map((x): Lamp => ({ at: [x, 5.4, -17.4], light: [1, 0.52, 0.16], reach: 4 })),
  ...[-85, -73].map((x): Lamp => ({ at: [x, 5, -4.4], light: [0.8, 0.42, 0.15], reach: 3.6 })),
  { at: [-62.4, 8.2, -17.6], light: [1.1, 0.8, 0.44], reach: 3.6 },
  { at: [-92.6, 8, -11], light: [0.7, 0.38, 0.15], reach: 5 },
];

/** 酒架：背後透光的玻璃、一排一排的瓶子；兩側的木柱與頂上的簷。 */
function backBar({ solid, lights, low, power, rng }: Room): void {
  const [x0, x1, z, wood] = [COUNTER.x0, COUNTER.x1, ROOM.back + 1.6, 0x4a2a1a];
  solid.push(crate(x0, x1, 0, 3.2, ROOM.back, z + 0.5, wood), crate(x0 - 0.1, x1 + 0.1, 3.2, 3.32, ROOM.back, z + 0.6, 0x7a4a2a), slab(x0 - 0.2, x1 + 0.2, 8.4, 9, ROOM.back, z + 0.5, wood));
  const glass = (u: number, v: number): Rgb => dim([1.15, 0.58, 0.17], power * (0.45 + 0.55 * Math.abs(Math.sin(u * Math.PI * 3))) * (0.7 + 0.5 * Math.abs(Math.sin(v * Math.PI * 3.4))));
  lights.push(glowSheet(x0, x1, 3.4, 8.4, z - 0.5, low ? 6 : 12, low ? 3 : 6, glass));
  for (const x of spread(x0, x1, 3)) {
    solid.push(slab(x - 0.32, x + 0.32, 3.32, 8.4, z - 0.4, z + 0.3, shade(wood, 1.25)), slab(x - 0.42, x + 0.42, 7.9, 8.4, z - 0.4, z + 0.42, 0x7a4a2a));
  }
  const tones: readonly Rgb[] = [[0.14, 0.32, 0.1], [0.62, 0.26, 0.05], [0.95, 0.72, 0.4], [0.32, 0.06, 0.03], [0.1, 0.18, 0.28], [0.8, 0.44, 0.08]];
  for (const y of [3.4, 5.05, 6.7]) {
    solid.push(slab(x0, x1, y - 0.1, y, z - 0.45, z, 0x7a4a2a));
    for (let x = x0 + 0.6; x < x1 - 0.5; x += low ? 1.3 : 0.44 + 0.14 * rng()) {
      const [half, tall, tone] = [(low ? 0.24 : 0.12) + 0.05 * rng(), 0.78 + 0.34 * rng(), dim(pick(rng, tones, [0.6, 0.3, 0.1]), power * (0.7 + 0.5 * rng()))];
      const neck = low ? [] : [quad(x - half * 0.36, x + half * 0.36, y + tall * 0.7, y + tall, z - 0.1)];
      lights.push(glowing(polygons([quad(x - half, x + half, y, y + tall * 0.7, z - 0.1), ...neck], 0), tone));
    }
  }
}

/** 點唱機：圓拱的木箱，一圈一圈彩色的光管。 */
function jukebox({ solid, lights, low, power }: Room, x: number, z: number): void {
  const steps = low ? 6 : 14;
  const arch = (radius: number, out: number): Vector3[] => [new Vector3(x - radius, 0.2, z + out), new Vector3(x + radius, 0.2, z + out), ...arc(x, 3.1, z + out, radius, 0, 180, steps).map(([a, b, c]) => new Vector3(a, b, c))];
  solid.push(polygons([arch(1.5, 0)], 0x5a3220));
  for (const [radius, light] of [[1.4, [1.7, 0.42, 0.1]], [1.2, [1.5, 1, 0.24]], [1, [0.3, 0.75, 1.5]], [0.82, [0.12, 0.05, 0.03]]] as const) {
    lights.push(glowing(polygons([arch(radius, 0.05 + (1.5 - radius) * 0.1)], 0), dim(light, power)));
  }
  lights.push(glowing(panel(x - 0.62, x + 0.62, 2.3, 3.5, z + 0.2, 0), dim([1.5, 1.1, 0.6], power)));
  solid.push(sheet(x - 0.7, x + 0.7, 0.4, 1.9, z + 0.2, 0x8a5a30));
}

function interior(parts: AlleyParts, options: BuildingOptions): void {
  const room = emptyRoom(options, 0xc4f3);
  const { solid, lights, low, power, sides, rng } = room;
  const { x0, x1, top, back, front } = ROOM;
  const [wood, plaster, tin, floor] = [0x4c2a19, 0x574226, 0x33281d, 0x55392a];
  const [cutX, cutZ] = [CUT.x, CUT.z - 0.4];
  // 轉角切掉的房間：兩塊地板與天花板，牆從斜門的內側繞一圈。
  const step = low ? 2.7 : 1;
  solid.push(
    level(cutX, x1, back, front, 0.02, floor, Math.round(14 / step), Math.round(8 / step)),
    level(x0, cutX, back, cutZ, 0.02, floor, 2, Math.round(6 / step)),
    level(cutX, x1, back, front, top, tin, Math.round(14 / step), Math.round(8 / step), false),
    level(x0, cutX, back, cutZ, top, tin, 2, Math.round(6 / step), false),
    sheet(x0, x1, 3.6, top, back, plaster, Math.round(16 / step), Math.round(4 / step)),
    sheet(x0, x1, 0, 3.6, back, wood, Math.round(16 / step), 1),
    side(x0, back, cutZ, 0, top, plaster, Math.round(6 / step), Math.round(4 / step), 1),
    side(x1, back, front, 3.6, top, plaster, Math.round(8 / step), Math.round(4 / step), -1),
    side(x1, back, front, 0, 3.6, wood, Math.round(8 / step), 1, -1),
  );
  backBar(room);
  // 吧台：嵌板、黃銅的踏腳桿、啤酒的龍頭、杯子。
  const { x0: left, x1: right, z0, z1, top: high } = COUNTER;
  solid.push(sheet(left, right, 0, high - 0.16, z1, 0x5e3420, low ? 6 : 14, 2), crate(left - 0.2, right + 0.2, high - 0.16, high, z0, z1 + 0.35, 0x9a6034), side(left, z0, z1, 0, high - 0.16, 0x5e3420, 1, 1, -1), rail(left, right, 0.55, 0.66, z1 + 0.42, z1 + 0.52, 0xcfa050));
  for (const [index, x] of spread(left, right, low ? 6 : 12).slice(0, -1).entries()) {
    solid.push(sheet(x + 0.22, x + (right - left) / (low ? 6 : 12) - 0.22, 0.9, 2.9, z1 + 0.03, index % 2 === 0 ? 0x74432a : 0x6c3d26));
  }
  const taps = -78.4;
  solid.push(crate(taps - 1.5, taps + 1.5, high + 0.75, high + 1.05, -12, -11.6, 0xd2a65a), ...[-1.2, 1.2].map((dx) => crate(taps + dx - 0.12, taps + dx + 0.12, high, high + 0.75, -11.92, -11.68, 0xd2a65a)));
  for (const [index, dx] of (low ? [] : [-1.1, -0.55, 0, 0.55, 1.1]).entries()) {
    solid.push(slab(taps + dx - 0.07, taps + dx + 0.07, high + 1.05, high + 1.75, -11.86, -11.7, [0xa83a26, 0x2f5a40, 0xe0c890, 0x24324a, 0xc98a2f][index] ?? 0xa83a26), slab(taps + dx - 0.03, taps + dx + 0.03, high + 0.5, high + 0.8, -11.6, -11.5, 0xd9dcdc));
  }
  for (const x of low ? [] : [-87.6, -85.2, -82.4, -75.2, -72.6, -69.8]) {
    // 一杯啤酒：琥珀色，上面一圈泡沫。
    lights.push(glowing(turned([[0.13, 0], [0.17, 0.44]], x, high, -11.3, 0, low ? 4 : 6), dim([1.1, 0.55, 0.08], power)), glowing(turned([[0.175, 0.44], [0.175, 0.56]], x, high, -11.3, 0, low ? 4 : 6), dim([1.1, 1, 0.8], power)));
  }
  // 高腳凳：紅皮的椅面、木腳；最右邊那一張是歪的。
  const stools = spread(-87.8, -68.8, low ? 5 : 8);
  for (const [index, x] of stools.entries()) {
    const lean = index === stools.length - 1 ? 0.16 : 0;
    const pieces = [
      low ? crate(-0.56, 0.56, 2.5, 2.78, -0.56, 0.56, 0x8c2a20) : turned([[0.62, 0], [0.58, 0.26], [0.02, 0.3]], 0, 2.5, 0, 0x8c2a20, sides),
      ...(low ? [[1, 1], [-1, 1]] : [[-1, -1], [1, -1], [1, 1], [-1, 1]]).map(([sx = 0, sz = 0]) => only(bar([sx * 0.55, 0, sz * 0.55], [sx * 0.34, 2.5, sz * 0.34], 0.1, 0x7a4a2a), 'down', ...(low ? [] : (['left', 'right'] as const)))),
    ];
    solid.push(...pieces.map((piece) => piece.rotateZ(-lean).translate(x, 0, -9)));
  }
  for (const x of SHADES) {
    pendant(room, x, 6.2, -11.6, 0.55, top, 0x1f5c3e, [3.6, 2.1, 0.8]);
  }
  // 窗邊兩張小圓桌與桌燈；右邊的飛鏢盤、點唱機、相框。
  for (const x of [-85, -73]) {
    solid.push(turned([[1.15, 3.3], [1.15, 3.42], [0.01, 3.43]], x, 0, -4.4, 0x8a5630, low ? 6 : 14), sheet(x - 0.1, x + 0.1, 0, 3.3, -4.4, 0x2a1d15));
    lights.push(glowing(turned([[0.2, 0], [0.24, 0.42]], x, 3.45, -4.4, 0, sides), dim([1.9, 0.6, 0.14], power)));
  }
  const [dartX, dartY] = [-62.4, 5.9];
  for (const [index, [radius, color]] of ([[1.25, 0x2a1a10], [0.86, 0x191816], [0.8, 0xc9b68a], [0.56, 0x8f2a1c], [0.5, 0xc9b68a], [0.3, 0x2c5a3c], [0.1, 0xa8301f]] as const).entries()) {
    solid.push(round(dartX, dartY, back + 0.06 + index * 0.012, radius, color, low ? 8 : 20));
  }
  jukebox(room, -65.4, back + 1.5);
  for (const [x, y, wide] of [[-60.4, 5.6, 0.7], [-93.6, 5.6, 1], [-91.4, 6.1, 0.7]] as const) {
    solid.push(sheet(x - wide, x + wide, y - 0.9, y + 0.9, back + 0.06, 0x2a1a10), sheet(x - wide + 0.14, x + wide - 0.14, y - 0.76, y + 0.76, back + 0.08, pick(rng, [0xb58a50, 0x4f6a5a, 0x9a4a30], 0xb58a50), 1, 2));
  }
  // 天花板底下一串一串的小燈泡。
  const count = low ? 9 : 22;
  for (const z of low ? [-6] : [-3.4, -7.4]) {
    const string = Array.from({ length: count + 1 }, (_, index) => new Vector3(cutX + 0.6 + ((x1 - cutX - 1.2) * index) / count, top - 0.35 - 0.55 * Math.abs(Math.sin((index / count) * Math.PI * 4)), z));
    lights.push(bulbs(string.map((point) => ({ point, out: new Vector3(0, -0.3, 0.95).normalize() })), low ? 0.12 : 0.085, options));
  }
  // 窗裡的霓虹：一杯啤酒。
  const [mug, mugY, z] = [-70, 4.2, -0.75];
  lights.push(
    neonTube([[mug - 0.6, mugY + 1.7, z], [mug - 0.5, mugY, z], [mug + 0.5, mugY, z], [mug + 0.6, mugY + 1.7, z]], 0.055, 'amber', options),
    neonTube([[mug + 0.58, mugY + 1.35, z], [mug + 1.05, mugY + 1.25, z], [mug + 1.05, mugY + 0.5, z], [mug + 0.54, mugY + 0.35, z]], 0.055, 'amber', options),
    neonTube([...arc(mug - 0.4, mugY + 1.85, z, 0.27, 210, 60, low ? 2 : 5), ...arc(mug + 0.05, mugY + 2.02, z, 0.27, 150, 30, low ? 2 : 5), ...arc(mug + 0.47, mugY + 1.85, z, 0.24, 120, -30, low ? 2 : 5)], 0.055, 'white', options),
  );
  furnish(parts, room, LAMPS);
}

export function crookedStool(parts: AlleyParts, options: BuildingOptions): void {
  const rng = createRng(0x7001);
  outside(parts, options, rng);
  roof(parts, options);
  interior(parts, options);
}
