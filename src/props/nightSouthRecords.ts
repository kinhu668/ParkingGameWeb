// 2-2 的唱片行 Crate Nine Records：兩層的老磚樓，底下是漆成深藍的木造店面，門退在兩面斜的櫥窗中間；掛出來的霓虹是一張唱片。
// 單位是英尺，座標與整排建築相同（nightSouth.ts）。
import { BufferAttribute, RingGeometry, Vector3, type BufferGeometry } from 'three';
import { createRng, type Rng } from '../core/rng';
import { signText } from '../level/environmentSigns';
import type { LightPanel } from '../render/lightBake';
import { arc, turned, type AlleyParts } from './alleyKit';
import { dim } from './cinemaKit';
import type { Lamp } from './cinemaLobby';
import { glowing, pick, plain, type Rgb } from './interiorKit';
import { bar, block, only, type Point } from './partShapes';
import { lettering } from './signLetters';
import { airConditioner, downspout, electricalBox, panel, roofVent, shell, skylight, stain, wall, type BuildingBlock, type BuildingOptions } from './storefrontKit';
import { bothSides, chamber, crate, emptyRoom, furnish, level, neonLight, neonTube, panelDoor, pendant, post, quad, rail, round, sheet, shopWindow, side, signLamp, slab, spread, upperWindows, type Room } from './nightSouthKit';
import { polygons, shade } from './victorianHouse';

const [X0, X1, TOP] = [-58, -26, 26];
/** 磚牆與兩端的磚柱；木造店面的正面。 */
const [WALL_Z, FRONT_Z] = [-0.35, -0.3];
/** 店面的開口；入口前面寬、門那一端窄。 */
const SHOP = { x0: -55.9, x1: -28.1, sill: 1.95, glass: 8.1, head: 10 } as const;
const ENTRY = { x0: -45.6, x1: -38.4, door0: -43.9, door1: -40.1, back: -5.2 } as const;
const FASCIA = { y0: 10.2, y1: 12.75 } as const;
const LAMP = { y: 13.95, out: 2 } as const;
/** 掛出來的唱片：在右端的磚柱上。 */
const DISC = { x: -27.2, y: 16.7, z: 2.75, radius: 2.1 } as const;

const BRICK = 0x8c4c39;
const STONE = 0xb0a48e;
const BLUE = 0x24435a;
const MUSTARD = 0xc8932f;
const IRON = 0x202224;

export const RECORD_SOLIDS: readonly BuildingBlock[] = [
  { x0: X0, x1: ENTRY.x0, front: 0, back: -49, top: TOP },
  { x0: ENTRY.x0, x1: ENTRY.x1, front: ENTRY.back, back: -49, top: TOP },
  { x0: ENTRY.x0, x1: ENTRY.x1, front: 0, back: ENTRY.back, base: SHOP.head, top: TOP },
  { x0: ENTRY.x1, x1: X1, front: 0, back: -49, top: TOP },
];

const windowLight = (x0: number, x1: number): LightPanel => ({ at: [(x0 + x1) / 2, 5.2, 0.1], facing: 180, size: [x1 - x0, 6], color: 0xffd3a4, strength: 1.25 });
export const RECORD_LIGHTS: readonly LightPanel[] = [
  windowLight(SHOP.x0 + 0.6, ENTRY.x0),
  windowLight(ENTRY.x1, SHOP.x1 - 0.6),
  // 入口天花板的燈、招牌上的一排燈（往下，也往後照著招牌與磚牆）。
  { at: [-42, 9.6, -2.4], facing: 'down', size: [2.2, 2.2], color: 0xffd9ae, strength: 0.9 },
  { at: [-42, LAMP.y, LAMP.out], facing: 'down', size: [25, 1], color: 0xffcf96, strength: 0.7 },
  { at: [-42, LAMP.y - 0.3, LAMP.out], facing: 0, size: [25, 1], color: 0xffcf96, strength: 0.55 },
  // 霓虹唱片：粉紅的光落在旁邊的磚牆與人行道上。
  { at: [DISC.x, DISC.y, DISC.z], facing: 'all', size: [1, 3], color: 0xff2f8e, strength: 0.62 },
];

// ── 唱片封套 ─────────────────────────────────────────────────────────────

const INKS = [0xd9a441, 0xc4512d, 0x1f4e5f, 0xe8dcc0, 0x7a2433, 0x2b2d52, 0x5f8a4a, 0xe07a5f, 0x81b29a, 0xf2cc8f, 0x14171b, 0xb56576, 0x2f6fa0, 0xe9e3d3] as const;

/**
 * 一張封套：底色加上一種抽象的圖（太陽與地平線、同心圓、斜切、橫條、角落的大圓、方框、山）。
 * 朝 +Z，底邊的中心在 (x, y, z)，往後靠 lean（弧度）。
 */
function sleeve(x: number, y: number, z: number, size: number, lean: number, rng: Rng, sides: number): BufferGeometry {
  const [up, away] = [Math.cos(lean), Math.sin(lean)];
  const at = (u: number, v: number, out: number): Vector3 => new Vector3(x + u * size, y + v * size * up + out * away, z - v * size * away + out * up);
  const ink = (): number => pick(rng, INKS, 0xd9a441);
  const [base, first, second] = [ink(), ink(), ink()];
  const faces: Vector3[][] = [[at(-0.5, 0, 0), at(0.5, 0, 0), at(0.5, 1, 0), at(-0.5, 1, 0)]];
  const colors: number[] = [base];
  const box = (u0: number, u1: number, v0: number, v1: number, out: number, color: number): void => {
    faces.push([at(u0, v0, out), at(u1, v0, out), at(u1, v1, out), at(u0, v1, out)]);
    colors.push(color);
  };
  const disc = (u: number, v: number, radius: number, out: number, color: number, from = 0, to = 360): void => {
    faces.push(arc(u, v, 0, radius, from, to, Math.max(3, Math.round((sides * (to - from)) / 360))).slice(0, to - from === 360 ? -1 : undefined).map(([a, b]) => at(a, b, out)));
    colors.push(color);
  };
  const kind = Math.floor(rng() * 7);
  if (kind === 0) {
    disc(0, 0.58, 0.27, 0.01, first);
    box(-0.5, 0.5, 0, 0.42, 0.015, second);
  } else if (kind === 1) {
    disc(0, 0.5, 0.4, 0.01, first);
    disc(0, 0.5, 0.26, 0.015, second);
    disc(0, 0.5, 0.11, 0.02, base);
  } else if (kind === 2) {
    faces.push([at(-0.5, 0, 0.01), at(0.5, 0, 0.01), at(0.5, 1, 0.01)]);
    colors.push(first);
    disc(-0.18, 0.72, 0.12, 0.015, second);
  } else if (kind === 3) {
    for (const v of [0.18, 0.42, 0.66]) {
      box(-0.5, 0.5, v, v + 0.12, 0.01, v === 0.42 ? second : first);
    }
  } else if (kind === 4) {
    disc(-0.5, 0, 0.78, 0.01, first, 0, 90);
    disc(-0.5, 0, 0.42, 0.015, second, 0, 90);
  } else if (kind === 5) {
    box(-0.36, 0.36, 0.14, 0.74, 0.01, first);
    disc(0.02, 0.36, 0.17, 0.015, second);
    box(-0.36, 0.1, 0.84, 0.9, 0.01, second);
  } else {
    faces.push([at(-0.5, 0.1, 0.01), at(0.2, 0.1, 0.01), at(-0.15, 0.72, 0.01)], [at(-0.1, 0.1, 0.015), at(0.5, 0.1, 0.015), at(0.24, 0.55, 0.015)]);
    colors.push(first, second);
    box(-0.5, 0.5, 0, 0.12, 0.02, shade(first, 0.6));
  }
  return polygons(faces, colors);
}

/** 一張黑膠：盤面兩道反光、彩色的圓標。 */
function vinyl(x: number, y: number, z: number, radius: number, label: number, low: boolean): BufferGeometry[] {
  const sides = low ? 8 : 18;
  return [
    round(x, y, z, radius, 0x101114, sides),
    ...[0.6, 0.6 + Math.PI].map((from) => round(x, y, z + 0.008, radius * 0.97, 0x3a3c44, 3, from, 0.42)),
    round(x, y, z + 0.016, radius * 0.36, label, low ? 6 : 12),
  ];
}

// ── 店面 ─────────────────────────────────────────────────────────────────

/** 門：漆成芥末黃的木門，兩側的門框，上面一格氣窗；玻璃上貼一張小海報。 */
function door(parts: AlleyParts, low: boolean): void {
  const { door0, door1, back: z } = ENTRY;
  const [x0, x1, high] = [door0 + 0.32, door1 - 0.32, 7.7];
  parts.trim.push(
    ...[[door0, x0], [x1, door1]].map(([a = 0, b = 0]) => post(a, b, 0, SHOP.head, z - 0.2, z + 0.14, BLUE)),
    rail(x0, x1, high, high + 0.4, z - 0.2, z + 0.14, BLUE),
  );
  parts.glass.push(panel(x0, x1, high + 0.4, SHOP.head, z, 0xffffff));
  panelDoor(parts, [x0, x1], high, z, MUSTARD, x1 - 0.23);
  if (!low) {
    parts.matte.push(panel(x0 + 0.6, x0 + 1.5, 4.9, 6, z + 0.02, 0xe9e3d3), panel(x0 + 0.7, x0 + 1.4, 5.3, 5.85, z + 0.03, 0xc4512d));
  }
}

/** 入口的地：磨石子，中間嵌著一張黑膠；頂上的板子與一盞圓燈。 */
function entryFloor(parts: AlleyParts, { lampsLit, detail }: BuildingOptions): void {
  const { x0, x1, door0, door1, back } = ENTRY;
  const flat = (y: number): Vector3[] => [new Vector3(x0, y, FRONT_Z), new Vector3(x1, y, FRONT_Z), new Vector3(door1, y, back), new Vector3(door0, y, back)];
  const sides = detail === 'low' ? 10 : 28;
  const lay = (radius: number, y: number, color: number): BufferGeometry => round(0, 0, 0, radius, color, sides).rotateX(-Math.PI / 2).translate(-42, y, -2.6);
  parts.stone.push(polygons([flat(0.03)], 0xb9ab92));
  parts.enamel.push(lay(1.72, 0.036, 0xb08a42), lay(1.64, 0.04, 0x17181b), lay(1.18, 0.044, 0x2c2e33), lay(1.12, 0.048, 0x17181b), lay(0.6, 0.052, 0xb8402a), lay(0.1, 0.056, 0xd9cdb4));
  parts.trim.push(polygons([flat(SHOP.head).reverse()], shade(BLUE, 0.8)));
  parts.inside.push(glowing(turned([[0.01, 0], [0.5, 0.06], [0.7, 0.24], [0.7, 0.32]], -42, SHOP.head - 0.34, -2.4, 0, detail === 'low' ? 5 : 14), lampsLit ? [2.2, 1.75, 1.15] : [0.6, 0.58, 0.52]));
}

function shopfront(parts: AlleyParts, options: BuildingOptions): void {
  const low = options.detail === 'low';
  const style = { ...SHOP, color: BLUE, line: MUSTARD };
  shopWindow(parts, [SHOP.x0 + 0.85, FRONT_Z], [ENTRY.x0, FRONT_Z], 2, style, low);
  shopWindow(parts, [ENTRY.x1, FRONT_Z], [SHOP.x1 - 0.85, FRONT_Z], 2, style, low);
  shopWindow(parts, [ENTRY.x0, FRONT_Z], [ENTRY.door0, ENTRY.back], 1, style, low);
  shopWindow(parts, [ENTRY.door1, ENTRY.back], [ENTRY.x1, FRONT_Z], 1, style, low);
  // 轉角的細柱、兩端的壁柱：柱腳、柱頭、凹進去的嵌板。
  for (const x of [ENTRY.x0, ENTRY.x1]) {
    parts.trim.push(slab(x - 0.17, x + 0.17, 0.34, SHOP.head, FRONT_Z - 0.3, FRONT_Z + 0.08, shade(BLUE, 1.1)));
  }
  for (const [a, b] of [[SHOP.x0, SHOP.x0 + 0.9], [SHOP.x1 - 0.9, SHOP.x1]] as const) {
    parts.trim.push(
      slab(a, b, 0, 0.9, -0.7, 0.02, shade(BLUE, 0.75)),
      post(a + 0.05, b - 0.05, 0.9, SHOP.head + 0.2, -0.7, -0.08, BLUE),
      slab(a + 0.24, b - 0.24, 1.4, SHOP.head - 0.7, -0.08, -0.03, shade(BLUE, 1.2)),
      slab(a - 0.04, b + 0.04, SHOP.head - 0.35, SHOP.head + 0.2, -0.7, 0.06, shade(BLUE, 1.15)),
    );
  }
  door(parts, low);
  entryFloor(parts, options);

  // 橫匾：底板、上下的線腳、挑出來的簷口，與一排彎頸燈。
  const { y0, y1 } = FASCIA;
  parts.trim.push(
    slab(SHOP.x0, SHOP.x1, y0, y1, -0.6, 0.02, shade(BLUE, 0.92)),
    rail(SHOP.x0 + 0.5, SHOP.x1 - 0.5, y0 + 0.3, y0 + 0.36, 0.02, 0.06, MUSTARD),
    rail(SHOP.x0 + 0.5, SHOP.x1 - 0.5, y1 - 0.36, y1 - 0.3, 0.02, 0.06, MUSTARD),
    slab(SHOP.x0 - 0.1, SHOP.x1 + 0.1, y1, y1 + 0.2, -0.5, 0.3, BLUE),
    slab(SHOP.x0 - 0.2, SHOP.x1 + 0.2, y1 + 0.2, y1 + 0.42, -0.5, 0.62, shade(BLUE, 1.2)),
  );
  parts.letters.push(lettering(signText('city_street', 'CRATE NINE RECORDS'), { x: -42, y: y0 + 0.58, z: 0.03, height: 1.4, depth: 0.2, color: 0xffe2a6 }, options.detail));
  for (const x of spread(-52, -32, 4)) {
    signLamp(parts, x, LAMP.y, WALL_Z, LAMP.out - WALL_Z, IRON, [2.7, 2, 1.15], options);
  }
}

// ── 磚牆 ─────────────────────────────────────────────────────────────────

function masonry(parts: AlleyParts, options: BuildingOptions, rng: Rng): void {
  const low = options.detail === 'low';
  const holes = upperWindows(
    parts,
    [{ x: -52.4, life: 'dark' }, { x: -45.6, life: 'curtain' }, { x: -38.6, life: 'dark' }, { x: -31.8, life: 'room' }],
    { half: 1.6, y0: 16, y1: 21.4, z: WALL_Z, deep: 0.5, frame: 0x6f7f78, stone: STONE, bright: 1.3 },
    options,
    rng,
  );
  parts.brick.push(
    wall([SHOP.x0, SHOP.x1, FASCIA.y1, 25.5], WALL_Z, BRICK, holes, 0.55),
    ...[[X0, SHOP.x0], [SHOP.x1, X1]].map(([a = 0, b = 0]) => only(block(a, b, 0.9, 25.5, -0.9, 0, BRICK), 'front', 'left', 'right')),
  );
  parts.stone.push(
    ...[[X0, SHOP.x0], [SHOP.x1, X1]].map(([a = 0, b = 0]) => slab(a, b, 0, 0.9, -0.9, 0.06, shade(STONE, 0.7))),
    rail(SHOP.x0, SHOP.x1, 15.2, 15.6, WALL_Z, 0, STONE),
    // 壓頂。
    slab(X0, X1, 25.5, 26, -1.2, 0.3, STONE),
  );
  // 磚砌的簷口：一層一層往外挑，中間一排牙子；一塊一塊深淺不同的磚。
  parts.brick.push(rail(SHOP.x0, SHOP.x1, 22.7, 23.1, WALL_Z, -0.16, shade(BRICK, 0.95)), rail(SHOP.x0, SHOP.x1, 24, 24.6, WALL_Z, 0.12, BRICK), rail(SHOP.x0, SHOP.x1, 24.6, 25.5, WALL_Z, 0.02, shade(BRICK, 0.92)));
  for (const x of spread(SHOP.x0 + 0.5, SHOP.x1 - 0.5, low ? 13 : 32)) {
    parts.brick.push(only(block(x - (low ? 0.4 : 0.2), x + (low ? 0.4 : 0.2), 23.3, 24, WALL_Z, -0.02, shade(BRICK, 1.08)), 'front', 'left', 'right', 'down'));
  }
  for (let patch = 0; patch < (low ? 0 : 26); patch += 1) {
    const [x, y] = [SHOP.x0 + 0.5 + 26 * rng(), 13.6 + 0.225 * Math.floor(38 * rng())];
    if (!holes.some(([a, b, c, d]) => x + 0.7 > a - 0.4 && x < b + 0.4 && y > c - 0.6 && y < d + 0.7)) {
      parts.brick.push(panel(x, x + 0.66, y, y + 0.2, WALL_Z + 0.01, shade(BRICK, pick(rng, [0.62, 0.78, 1.25], 0.8))));
    }
  }
  // 耐震補強的錨板。
  for (const x of [-55.2, -49, -42.1, -35.2, -28.8]) {
    parts.metal.push(slab(x - 0.26, x + 0.26, 14.4, 14.92, WALL_Z, WALL_Z + 0.07, 0x3d3733), slab(x - 0.08, x + 0.08, 14.58, 14.74, WALL_Z + 0.07, WALL_Z + 0.2, 0x2d2927));
  }
  downspout(parts, X0 + 0.75, 0, 25.2, 0x4d4640, options.detail);
  electricalBox(parts, X1 - 0.95, 3.2, 0, 9.4);
  parts.stains.push(stain(-49, 12, 25.3, low ? 4 : 8, 3.2, 0.13, 211), stain(-34, 10, 25.3, low ? 3 : 7, 2.6, 0.13, 212), stain(-42, 24, 15.2, low ? 4 : 9, 1.5, WALL_Z, 213));
}

/** 掛在鐵架上的霓虹唱片：黑鐵盤、外圈粉紅、裡圈藍、發亮的圓標、一支白的唱臂；兩面一樣。 */
function neonRecord(parts: AlleyParts, options: BuildingOptions): void {
  const low = options.detail === 'low';
  const { x, y, z, radius } = DISC;
  const [half, steps] = [0.2, low ? 14 : 24];
  const [outer, inner] = [radius - 0.2, radius * 0.62];
  const [pink, blue] = [neonLight('pink', options), neonLight('blue', options)];
  const ring = (reach: number): Point[] => arc(0, 0, 0.16, reach, 0, 360, steps).slice(1);
  const label: Rgb = options.lampsLit ? (low ? [0.95, 0.5, 0.1] : [2.1, 1.05, 0.22]) : [0.6, 0.4, 0.12];
  parts.inside.push(
    ...bothSides([x, y, z], half, () => {
      // 盤面：離管子越近越亮，溝紋是一圈一圈的暗線。
      const plate = new RingGeometry(0.4, radius, steps, low ? 2 : 7);
      const positions = plate.getAttribute('position');
      const colors: number[] = [];
      for (let index = 0; index < positions.count; index += 1) {
        const reach = Math.hypot(positions.getX(index), positions.getY(index));
        const near = (at: number): number => (options.lampsLit ? 0.0045 / (0.09 + (reach - at) ** 2 * 6) : 0);
        const groove = !low && Math.round(reach * 4.12) % 2 === 0 ? 0.6 : 1;
        colors.push(...pink.map((value, channel) => 0.008 + groove * (value * near(outer) + (blue[channel] ?? 0) * near(inner))));
      }
      plate.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3));
      return [
        plain(plate),
        glowing(round(0, 0, 0.03, 0.62, 0, low ? 10 : 24), label),
        glowing(round(0, 0, 0.04, 0.12, 0, 8), [0.02, 0.02, 0.02]),
        neonTube(ring(outer), 0.075, 'pink', options, true),
        neonTube(ring(inner), 0.06, 'blue', options, true),
        neonTube([[1.32, 1.3, 0.3], [1.2, 0.5, 0.3], [0.62, -0.42, 0.3]], 0.06, 'white', options),
      ];
    }),
  );
  const rim = arc(0, 0, 0, radius, 0, 360, steps);
  parts.metal.push(
    polygons(
      rim.slice(0, -1).map(([a, b], index) => {
        const [c, d] = rim[index + 1] ?? [a, b];
        return [new Vector3(x - half, y + b, z + a), new Vector3(x + half, y + b, z + a), new Vector3(x + half, y + d, z + c), new Vector3(x - half, y + d, z + c)];
      }),
      IRON,
      new Vector3(x, y, z),
    ),
    slab(x - 0.28, x + 0.28, y - 1.6, y + 1.9, 0, 0.12, IRON),
    ...[y - 1.1, y + 1.4].map((at) => only(bar([x, at, 0.1], [x, at, z - radius * 0.72], 0.14, IRON), 'left', 'right', 'up', 'down')),
    only(bar([x, y + 3.6, 0], [x, y + radius - 0.05, z + 0.5], 0.05, IRON), 'left', 'right', 'up', 'down'),
  );
}

function roof(parts: AlleyParts, { detail }: BuildingOptions): void {
  const deck = 23.6;
  shell(parts, parts.brick, { x0: X0, x1: X1, back: -49, front: -0.9, base: 0, top: TOP, deck, color: shade(BRICK, 0.86), cap: { height: 0.4, out: 0, color: 0x8f8574 } });
  airConditioner(parts, -36, deck, -32, 7, detail);
  skylight(parts, -48, deck, -20);
  for (const [x, z] of [[-32, -12], [-54, -38]] as const) {
    roofVent(parts, x, deck, z, 0.45, detail);
  }
}

// ── 店裡 ─────────────────────────────────────────────────────────────────

const ROOM = { x0: -56.6, x1: -27.4, top: 10.7, back: -24 } as const;
const PENDANTS = [-53, -48, -42, -36, -31].flatMap((x) => [-8.4, -15].map((z) => ({ x, z })));
const LAMPS: readonly Lamp[] = [
  ...PENDANTS.map(({ x, z }): Lamp => ({ at: [x, 7.4, z], light: [0.62, 0.48, 0.31], reach: 5 })),
  // 後牆與左牆的投射燈、櫥窗裡的燈。
  ...[-52, -42, -32].map((x): Lamp => ({ at: [x, 9.6, -21], light: [0.95, 0.78, 0.54], reach: 4.6 })),
  ...[-9, -15].map((z): Lamp => ({ at: [-53.6, 9.4, z], light: [0.6, 0.46, 0.3], reach: 4 })),
  ...[-53.4, -48.4, -35.6, -30.6].map((x): Lamp => ({ at: [x, 7.7, -1.5], light: [1.05, 0.84, 0.56], reach: 3.8 })),
  // 後面櫃台的粉紅與藍的霓虹。
  { at: [-45, 7.4, -22.6], light: [0.75, 0.08, 0.32], reach: 4 },
  { at: [-39, 7.4, -22.6], light: [0.05, 0.22, 0.85], reach: 4 },
];

/** 一排唱片箱：木櫃上面一格一格，每一格一疊往後靠的唱片，看得到最前面那一張與後面露出來的邊。 */
function crates({ solid, low, rng }: Room, x0: number, x1: number, z: number): void {
  const wood = 0x8a5a34;
  solid.push(crate(x0, x1, 0, 2.3, z - 2.2, z, 0x3a2b22), crate(x0 - 0.06, x1 + 0.06, 2.3, 2.46, z - 2.3, z + 0.08, wood), rail(x0, x1, 2.46, 2.95, z - 0.04, z + 0.06, wood));
  const count = Math.round((x1 - x0) / (low ? 1.6 : 1.18));
  const pitch = (x1 - x0) / count;
  for (let index = 0; index < count; index += 1) {
    const x = x0 + (index + 0.5) * pitch;
    const behind = low ? 1 : 3;
    for (let row = behind; row > 0; row -= 1) {
      const [y, back] = [2.62 + 0.05 * row + 0.05 * rng(), z - 0.2 - row * 0.46];
      solid.push(polygons([quad(x - 0.5, x + 0.5, y + 0.55, y + 1.02 + 0.05 * rng(), back)], shade(pick(rng, INKS, 0xd9a441), 0.85)));
    }
    solid.push(sleeve(x, 2.5, z - 0.14, 1.02, 0.28, rng, low ? 4 : 10));
    solid.push(sheet(x - pitch / 2 - 0.03, x - pitch / 2 + 0.03, 2.46, 3.2, z - 0.1, wood));
  }
}

/** 牆上一格一格掛著的封套；at 把（橫的第幾張、高度）變成牆上的位置。 */
function hung({ solid, low, rng }: Room, count: number, rows: readonly number[], put: (piece: BufferGeometry, index: number) => BufferGeometry, y0: number): void {
  for (const [level_, y] of rows.entries()) {
    for (let index = 0; index < count; index += 1) {
      if (rng() > 0.06) {
        solid.push(put(sleeve(0, y0 + y, 0, 1.04, 0.05, rng, low ? 4 : 9), index));
      }
    }
    solid.push(put(crate((level_ % 2) * 0.001 - 0.62, (count - 1) * 1.24 + 0.62, y0 + y - 0.08, y0 + y, -0.02, 0.16, 0x4a3324), 0));
  }
}

/** 左邊的櫥窗：三階的檯子上一排一排封套，上面吊著黑膠；右邊的：唱盤、兩支喇叭、幾張封套與一張大海報。 */
function windows(room: Room): void {
  const { solid, lights, low, rng, power, sides } = room;
  for (const [x0, x1, depth0, depth1] of [[SHOP.x0 + 1, ENTRY.x0 + 0.1, ENTRY.x0 + 0.2, ENTRY.door0 - 0.1], [ENTRY.x1 - 0.1, SHOP.x1 - 1, ENTRY.x1 - 0.2, ENTRY.door1 + 0.1]] as const) {
    // 檯面跟著斜的櫥窗往裡走。
    const near = FRONT_Z - 0.42;
    const far = -4.7;
    const inner = depth0 > (x0 + x1) / 2;
    const outline = inner ? [[x0, near], [x1, near], [depth1, far], [x0, far]] : [[x0, near], [x1, near], [x1, far], [depth1, far]];
    solid.push(polygons([outline.map(([x = 0, z = 0]) => new Vector3(x, SHOP.sill - 0.02, z))], 0x9a7046));
    // 櫥窗頂上的一條燈。
    lights.push(glowing(rail(x0 + 0.2, x1 - 0.2, SHOP.glass - 0.1, SHOP.glass, near - 0.35, near - 0.2, 0), dim([2.4, 1.9, 1.2], power)));
  }
  const left = SHOP.x0 + 1.2;
  for (const [step, [y, z, count]] of ([[SHOP.sill, -1.35, 7], [SHOP.sill + 0.95, -2.3, 7], [SHOP.sill + 1.9, -3.2, 6]] as const).entries()) {
    if (step > 0) {
      solid.push(crate(left - 0.3, left + 8.6, SHOP.sill, y, z - 0.7, z + 0.35, shade(0x9a7046, 0.8)));
    }
    for (let index = 0; index < count; index += low ? 2 : 1) {
      const x = left + 0.4 + index * 1.22 + 0.3 * step + 0.1 * rng();
      if (step === 0 && index === 3) {
        // 斜靠著的一張黑膠，封套在後面。
        solid.push(...vinyl(x + 0.1, y + 0.5, z + 0.18, 0.48, 0xc4512d, low));
      }
      solid.push(sleeve(x, y + 0.02, z, 1.05, 0.2, rng, low ? 6 : 14));
    }
  }
  // 右邊：矮櫃上的唱盤。
  const [deck, deckZ] = [-34.4, -2.2];
  const top = SHOP.sill + 1.3;
  solid.push(
    crate(deck - 1.5, deck + 1.5, SHOP.sill, top - 0.1, deckZ - 0.9, deckZ + 0.8, 0x7a4c2a),
    ...[-0.72, 0.72].map((dx) => slab(deck + dx - 0.62, deck + dx + 0.62, SHOP.sill + 0.15, top - 0.25, deckZ + 0.8, deckZ + 0.84, 0x8c5a34)),
    crate(deck - 1.05, deck + 1.05, top - 0.1, top + 0.22, deckZ - 0.75, deckZ + 0.65, 0x24201d),
    crate(deck - 1.05, deck + 1.05, top + 0.22, top + 0.26, deckZ - 0.75, deckZ + 0.65, 0xb98a56),
    turned([[0.62, 0], [0.62, 0.09], [0.01, 0.1]], deck - 0.25, top + 0.26, deckZ - 0.05, 0x17181b, sides),
    turned([[0.22, 0], [0.01, 0.015]], deck - 0.25, top + 0.36, deckZ - 0.05, 0xc4512d, sides),
  );
  if (!low) {
    solid.push(
      turned([[0.13, 0], [0.13, 0.2]], deck + 0.75, top + 0.26, deckZ - 0.45, 0xb9bcbc, sides),
      only(bar([deck + 0.75, top + 0.44, deckZ - 0.45], [deck + 0.6, top + 0.42, deckZ + 0.2], 0.05, 0xd9dcdc), 'left', 'right', 'up', 'front'),
      only(bar([deck + 0.6, top + 0.42, deckZ + 0.2], [deck + 0.2, top + 0.4, deckZ + 0.34], 0.06, 0xd9dcdc), 'left', 'right', 'up', 'front'),
    );
  }
  for (const x of [deck - 2.7, deck + 2.7]) {
    // 喇叭：胡桃木箱、黑的面板、高音與低音單體。
    const high = SHOP.sill + 2.9;
    solid.push(crate(x - 0.72, x + 0.72, SHOP.sill, high, deckZ - 0.9, deckZ + 0.4, 0x6b4226), sheet(x - 0.62, x + 0.62, SHOP.sill + 0.12, high - 0.12, deckZ + 0.42, 0x1b1a19));
    for (const [y, radius] of [[SHOP.sill + 0.85, 0.5], [SHOP.sill + 1.85, 0.26], [SHOP.sill + 2.45, 0.14]] as const) {
      solid.push(round(x, y, deckZ + 0.44, radius, 0x8f8a80, low ? 7 : 9), ...(low ? [] : [round(x, y, deckZ + 0.45, radius * 0.86, 0x33302d, 9), round(x, y, deckZ + 0.46, radius * 0.34, 0xc9b48a, 9)]));
    }
  }
  for (const [x, y] of low ? [[-37.4, SHOP.sill]] as const : ([[-37.6, SHOP.sill], [-36.6, SHOP.sill], [-30.6, SHOP.sill], [-29.7, SHOP.sill]] as const)) {
    solid.push(sleeve(x + 0.2, y, -1.2, 1.05, 0.22, rng, low ? 6 : 14));
  }
  // 吊著的黑膠：釣魚線看不清楚，只畫一點點。
  const discs = [[-54, 6.4], [-52.4, 7.1], [-50.7, 6.2], [-49, 6.9], [-47.2, 6.3], [-37, 6.5], [-35.2, 7], [-33.6, 6.2], [-31.8, 6.9], [-30.2, 6.4]] as const;
  for (const [index, [x, y]] of discs.entries()) {
    if (!low || index % 2 === 0) {
      solid.push(...vinyl(x, y, -2.1 - 0.5 * (index % 3), 0.5, INKS[(index * 3 + 1) % INKS.length] ?? 0xd9a441, low), sheet(x - 0.008, x + 0.008, y + 0.5, ROOM.top, -2.1 - 0.5 * (index % 3), 0x55504a));
    }
  }
}

function interior(parts: AlleyParts, options: BuildingOptions): void {
  const room = emptyRoom(options, 0x9e2c);
  const { solid, lights, low, rng, power } = room;
  const { x0, x1, back, top } = ROOM;
  chamber(room, [x0, x1, 0.02, top], [back, FRONT_Z - 0.4], 0x6b4a30, 0xb4a58c, 0x2c2a33);
  for (const z of low ? [-8, -14] : [-7.6, -12.2, -16.8]) {
    crates(room, x0 + 1, -46.6, z);
    crates(room, -37.4, x1 - 1, z);
  }
  // 走道的地毯。
  solid.push(level(-44.6, -39.4, -17.5, -5.8, 0.04, 0x7a2a2c, 2, low ? 3 : 7), level(-44.2, -39.8, -17.1, -6.2, 0.05, 0xc79a5a, 2, low ? 3 : 7), level(-43.9, -40.1, -16.8, -6.5, 0.06, 0x5a2030, 2, low ? 3 : 7));
  // 後牆：櫃台兩邊各一面封套，中間是粉紅與藍的霓虹；左右兩邊的牆也掛滿。
  hung(room, low ? 7 : 9, low ? [0, 2.5] : [0, 1.24, 2.48, 3.72], (piece, index) => piece.translate(x0 + 1.4 + index * 1.24, 0, back + 0.12), 4.4);
  hung(room, low ? 6 : 7, low ? [0, 2.5] : [0, 1.24, 2.48, 3.72], (piece, index) => piece.translate(-36.4 + index * 1.24, 0, back + 0.12), 4.4);
  hung(room, low ? 7 : 13, low ? [1.2] : [0, 1.24, 2.48], (piece, index) => piece.rotateY(Math.PI / 2).translate(x0 + 0.12, 0, -4.6 - index * (low ? 2.4 : 1.3)), 4.6);
  // 右邊的牆：四張大海報（放大的封套），底下一排貼紙一樣的小封套。
  for (const [index, z] of [-3.4, -7, -10.6, -14.2].entries()) {
    solid.push(side(x1 - 0.04, z - 1.55, z + 1.55, 4.5, 7.9, 0x1c1a1c, 1, 1, -1), sleeve(0, 0, 0, 2.9, 0, rng, low ? 8 : 16).rotateY(-Math.PI / 2).translate(x1 - 0.07, 4.65 + 0.12 * (index % 2), z));
  }
  solid.push(
    crate(-46, -38, 0, 3.4, -20.8, -18.8, 0x24435a),
    crate(-46.2, -37.8, 3.4, 3.56, -21, -18.6, 0xb98a56),
    crate(-39.8, -38.6, 3.56, 4.5, -20.2, -19.4, 0x2a2826),
    crate(-45.4, -43.6, 3.56, 3.9, -20.4, -19.2, 0x3a2b22),
    sheet(-46.4, -37.6, 4, 9.6, back + 0.1, 0x33303c, low ? 3 : 8, low ? 2 : 6),
  );
  for (let index = 0; index < 4; index += 1) {
    solid.push(sleeve(-42.9 + index * 0.95, 1.4, -18.7, 1.02, 0.04, rng, low ? 5 : 10));
  }
  const circle = (x: number, radius: number): Point[] => arc(x, 6.9, back + 0.4, radius, 0, 360, low ? 8 : 16).slice(1);
  lights.push(neonTube(circle(-42, 1.75), 0.06, 'pink', options, true), neonTube(circle(-42, 1.15), 0.05, 'blue', options, true), glowing(round(-42, 6.9, back + 0.3, 0.45, 0, low ? 8 : 16), dim([1.5, 0.8, 0.2], power)));
  windows(room);
  for (const { x, z } of low ? PENDANTS.filter((_, index) => index % 2 === 0) : PENDANTS) {
    pendant(room, x, 7.5, z, 0.55, top, 0x23272b, [3.2, 2.6, 1.7]);
  }
  // 天花板的木樑與一支風管。
  for (const z of low ? [-6, -12, -18] : spread(-4, -22, 9)) {
    solid.push(only(block(x0, x1, top - 0.5, top, z - 0.14, z + 0.14, 0x4a3a30), 'front', 'down'));
  }
  furnish(parts, room, LAMPS);
}

export function crateNineRecords(parts: AlleyParts, options: BuildingOptions): void {
  const rng = createRng(0x6c09);
  shopfront(parts, options);
  masonry(parts, options, rng);
  neonRecord(parts, options);
  roof(parts, options);
  interior(parts, options);
}
