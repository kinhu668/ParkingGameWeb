// 2-2 北側最西邊的公寓 Pincushion Arms：1920 年代的三層樓，米黃的粉刷、兩座凸窗、挑出來的簷口、一座防火梯；
// 拱門裡是亮著的門廳：吊燈、磁磚、一整面信箱、兩扇玻璃門。大約三分之一的窗亮著。座標見 nightNorthKit.ts。
import { Vector3, type BufferGeometry } from 'three';
import { signText } from '../level/environmentSigns';
import type { LightPanel } from '../render/lightBake';
import { windowBars, type Sash, type WindowLife } from './alleyWindows';
import { glowSheet } from './cinemaKit';
import type { Lamp } from './cinemaLobby';
import { fireEscape } from './fireEscape';
import { face, glow, glowing, item, plain, turned, type Rgb } from './interiorKit';
import {
  archHead,
  archRing,
  BACK,
  createInterior,
  facet,
  floorOf,
  hollowed,
  lightUp,
  massOf,
  neckLamp,
  onSide,
  oval,
  post,
  rooftop,
  sideOf,
  solid,
  spout,
  strip,
  upperWindow,
  type NightBuilding,
  type Shop,
  type Spot,
} from './nightNorthKit';
import { bar, block, only, rod } from './partShapes';
import { lettering } from './signLetters';
import { addressPlate, DARK_STEEL, electricalBox, joint, panel, pottedShrub, shell, skylight, stain, tube, wall, type BuildingBlock, type Opening } from './storefrontKit';
import { pipe } from './tubes';
import { polygons, shade } from './victorianHouse';

const [X0, X1, TOP] = [-125, -72, 30] as const;
const PLASTER = 0xb09c78;
const TRIM = 0xd6c9a8;
const BASE = 0x8d7f69;
const SASH = 0x40352a;

/** 拱門：圓心在 spring 高的地方。 */
const ARCH = { x0: -105.2, x1: -97.8, spring: 5.6, top: 9.3, deep: 5.6 } as const;
const MIDDLE = (ARCH.x0 + ARCH.x1) / 2;
/** 牆上的拱與裡面的拱頂切得一樣細，中間才沒有縫。 */
const archSteps = (low: boolean): number => (low ? 7 : 15);
/** 兩座凸窗：中心、牆上一半寬、前緣一半寬、伸出來多少。 */
const BAYS = { at: [-115.2, -81.8], wall: 5.5, front: 3.1, out: 2.6, low: 11, high: 27.2 } as const;
/** 二樓與三樓的窗：上下。 */
const FLOORS = [[13.6, 18.7], [22, 26.6]] as const;

/** 牆上平的窗：中心、半寬、二樓與三樓裡面的樣子。 */
const FLAT: readonly (readonly [number, number, WindowLife, WindowLife])[] = [
  [-123, 0.75, 'dark', 'frosted'],
  [-107, 1.35, 'dark', 'blind'],
  [MIDDLE, 1.35, 'frosted', 'dark'],
  [-93.8, 1.35, 'tv', 'dark'],
  [-89.6, 1.35, 'dark', 'curtain'],
  [-74, 0.75, 'frosted', 'dark'],
];
/** 防火梯的下層與上層平台：左、右、高度。 */
const ESCAPE = { lower: [-97, -87.8, 12.6], upper: [-97, -92.9, 21] } as const;
/** 凸窗的四扇窗，由西往東；同一間房間，窗簾拉得不一樣。 */
type BayWindows = readonly [WindowLife, WindowLife, WindowLife, WindowLife];
const DARK: BayWindows = ['dark', 'dark', 'dark', 'dark'];
/** 兩座凸窗的二樓與三樓。 */
const BAY_ROOMS: readonly (readonly [BayWindows, BayWindows])[] = [[['curtain', 'room', 'blind', 'curtain'], DARK], [DARK, ['curtain', 'blind', 'curtain', 'blind']]];
/** 一樓的窗；有的有鐵窗。 */
const GROUND: readonly (readonly [number, WindowLife, boolean])[] = [[-118.6, 'blind', true], [-111.8, 'dark', true], [-85.2, 'curtain', false], [-78.4, 'dark', true]];
const [GROUND_SILL, GROUND_HEAD, GROUND_HALF] = [3.9, 8.7, 1.7] as const;

const LIGHTS: readonly LightPanel[] = [
  { at: [MIDDLE, 4.8, 0.3], facing: 180, size: [6.4, 7.4], color: 0xffc67e, strength: 1.5 },
  { at: [MIDDLE, 7, -2.4], facing: 'all', size: [1, 1], color: 0xffc67e, strength: 0.3 },
  ...[ARCH.x0 - 1.8, ARCH.x1 + 1.8].map((x): LightPanel => ({ at: [x, 6.9, 0.95], facing: 'all', size: [0.6, 1], color: 0xffbf70, strength: 0.32 })),
  // 名牌上面的兩盞燈。
  { at: [MIDDLE, 12.4, 2.1], facing: 'down', size: [8, 1], color: 0xffcf94, strength: 0.9 },
  { at: [MIDDLE, 12.4, 2.1], facing: 0, size: [8, 1], color: 0xffcf94, strength: 1 },
];

// ── 門廳 ─────────────────────────────────────────────────────────────────

const LAMPS: readonly Lamp[] = [
  { at: [MIDDLE, 6.9, -2.4], light: [1.35, 0.9, 0.46], reach: 3.4 },
  { at: [MIDDLE, 6.6, -5], light: [0.5, 0.33, 0.16], reach: 2.6 },
];

/** 拱門裡：退進去五尺半的門廳，沒有玻璃；兩側的綠磁磚、東牆的信箱（從西邊開過來看得到）、裡面一對玻璃門。 */
function vestibule(shop: Shop): void {
  const { parts, options, low } = shop;
  const room = createInterior(shop);
  const { solid: pieces } = room;
  const glowIn = (geometry: BufferGeometry, light: Rgb): void => {
    glow(room, geometry, light);
  };
  const { x0, x1, spring, top, deep } = ARCH;
  const back = -deep;
  const [tile, plaster, wood] = [0x3f6a58, 0xcdb98e, 0x5a2f1a];
  // 拱頂一路往裡。
  const vault = oval(MIDDLE, spring, (x1 - x0) / 2, top - spring, 180, 0, archSteps(low));
  pieces.push(
    plain(
      polygons(
        vault.slice(1).flatMap(([bx, by], index) => {
          const [ax, ay] = vault[index] ?? [bx, by];
          return Array.from({ length: low ? 2 : 4 }, (_, row) => {
            const [near, far] = [-0.5 + ((back + 0.5) * row) / (low ? 2 : 4), -0.5 + ((back + 0.5) * (row + 1)) / (low ? 2 : 4)];
            return [new Vector3(ax, ay, near), new Vector3(ax, ay, far), new Vector3(bx, by, far), new Vector3(bx, by, near)];
          });
        }),
        plaster,
      ),
    ),
    floorOf(x0, x1, -2.6, 0, 0.05, 0xb9ac8e, low ? 3 : 6, 2),
    item(x0, x1, 0, 0.55, back, -2.6, 0xa89878),
    floorOf(x0, x1, back, -2.6, 0.56, 0xb9ac8e, low ? 3 : 6, 2),
    plain(panel(x0, x1, 0.55, top, back, plaster)),
  );
  for (const [x, towards] of [[x0, 1], [x1, -1]] as const) {
    pieces.push(sideOf(x, back, -0.5, 0, 4.2, towards, tile, low ? 3 : 6, low ? 2 : 3), sideOf(x, back, -0.5, 4.2, spring, towards, plaster, low ? 3 : 6, 1));
    pieces.push(...onSide([item(-2.55, 2.55, 4.1, 4.28, 0, 0.1, 0xd9cda8)], x, (back - 0.5) / 2, towards));
  }
  // 黑白的磁磚邊：地上兩道深色的線。
  for (const [a, b] of [[x0 + 0.4, x0 + 0.65], [x1 - 0.65, x1 - 0.4]] as const) {
    pieces.push(floorOf(a, b, -2.6, 0, 0.06, 0x2e2a26, 1, 1), floorOf(a, b, back, -2.6, 0.57, 0x2e2a26, 1, 1));
  }
  // 信箱：兩排黃銅的小門，每個有一條縫與名牌；上面一條長的給雜誌。
  const boxes: BufferGeometry[] = [item(-1.75, 1.75, 2.9, 5.35, 0, 0.32, 0x6a4c20)];
  const [columns, rows] = low ? [4, 2] : [6, 2];
  for (let column = 0; column < columns; column += 1) {
    for (let row = 0; row < rows; row += 1) {
      const [x, y] = [-1.65 + (column * 3.3) / columns, 3 + row * 1.12];
      boxes.push(face(x + 0.04, x + 3.3 / columns - 0.04, y, y + 1.04, 0.35, 0xc79a48));
      if (!low) {
        boxes.push(face(x + 0.12, x + 0.43, y + 0.8, y + 0.86, 0.36, 0x1c1208), face(x + 0.14, x + 0.41, y + 0.56, y + 0.68, 0.36, 0xe9dfc4));
      }
    }
  }
  pieces.push(...onSide(boxes, x1, -3.4, -1));
  // 門：一對玻璃門，後面是亮著的樓梯間。
  pieces.push(item(MIDDLE - 2.7, MIDDLE + 2.7, 7.4, 7.65, back, back + 0.24, wood));
  for (const [a, b, knob] of [[MIDDLE - 2.55, MIDDLE - 0.04, MIDDLE - 0.32], [MIDDLE + 0.04, MIDDLE + 2.55, MIDDLE + 0.32]] as const) {
    pieces.push(item(a, b, 0.56, 7.4, back, back + 0.14, wood), item(knob - 0.06, knob + 0.06, 3.3, 3.9, back + 0.14, back + 0.3, 0xd9b05a));
    glowIn(glowSheet(a + 0.38, b - 0.38, 2.4, 6.9, back + 0.16, 2, low ? 2 : 4, () => [1, 1, 1]), [0.95, 0.6, 0.27]);
    for (let baluster = 0; baluster < (low ? 0 : 4); baluster += 1) {
      const x = a + 0.62 + baluster * 0.42;
      glowIn(face(x - 0.03, x + 0.03, 2.4 + baluster * 0.24, 4 + baluster * 0.24, back + 0.17, 0), [0.24, 0.13, 0.06]);
    }
    glowIn(face(a + 0.38, b - 0.38, 2.4, 2.9, back + 0.17, 0), [0.36, 0.2, 0.09]);
  }
  // 吊燈：黑鐵的六角籠子，中間亮著。
  pieces.push(plain(rod([MIDDLE, 7.7, -2.4], [MIDDLE, top, -2.4], 0.03, 0.03, 0x1a1512, 3)), turned([[0.5, 7.35], [0.14, 7.75], [0, 7.8]], MIDDLE, -2.4, 0x1a1512, 6), turned([[0.02, 6.2], [0.34, 6.28]], MIDDLE, -2.4, 0x1a1512, 6));
  glowIn(turned([[0.3, 6.3], [0.44, 7.35]], MIDDLE, -2.4, 0, 6), low ? [2.1, 1.4, 0.65] : [3.4, 2.2, 1]);
  for (let edge = 0; edge < (low ? 0 : 6); edge += 1) {
    const angle = (edge / 6) * Math.PI * 2;
    pieces.push(plain(rod([MIDDLE + 0.31 * Math.sin(angle), 6.28, -2.4 + 0.31 * Math.cos(angle)], [MIDDLE + 0.47 * Math.sin(angle), 7.36, -2.4 + 0.47 * Math.cos(angle)], 0.03, 0.03, 0x1a1512, 3)));
  }
  lightUp(shop, room, LAMPS, 1.35);
  // 門口兩旁的壁燈：鐵架與玻璃。
  for (const x of [x0 - 1.8, x1 + 1.8]) {
    parts.trim.push(solid(x - 0.18, x + 0.18, 6.3, 7.5, 0, 0.1, DARK_STEEL), only(bar([x, 7.5, 0.05], [x, 7.7, 0.95], 0.08, DARK_STEEL), 'left', 'right', 'up', 'down'), tube(0.08, 0.32, 0.26, x, 7.35, 0.95, DARK_STEEL, low ? 4 : 6), tube(0.25, 0.14, 0.1, x, 6.34, 0.95, DARK_STEEL, low ? 4 : 6));
    parts.inside.push(glowing(tube(0.27, 0.2, 0.92, x, 6.43, 0.95, 0, low ? 4 : 6), options.lampsLit ? (low ? [2.1, 1.4, 0.65] : [3.2, 2.1, 0.95]) : [0.42, 0.38, 0.3]));
  }
}

/** 拱門的石頭：兩旁的壁柱、一塊一塊的拱石、拱心石；上面是刻著名字的石板與照著它的燈。 */
function portal(shop: Shop): void {
  const { parts, low } = shop;
  const { x0, x1, spring, top } = ARCH;
  const steps = archSteps(low);
  parts.stucco.push(archHead(x0, x1, spring, top, 0.12, 0.62, BASE, steps));
  parts.stone.push(archRing(x0, x1, spring, top, 0.95, 0.12, 0.26, [TRIM, shade(TRIM, 0.86)], steps));
  // 往門洞裡多做一點，才不會和牆洞的側面疊在同一個平面上閃爍。
  for (const x of [x0 - 0.92, x1 - 0.03]) {
    parts.stone.push(solid(x, x + 0.95, 0, spring, 0, 0.38, TRIM), solid(x - 0.1, x + 1.05, spring - 0.35, spring, 0, 0.5, shade(TRIM, 1.04)), solid(x - 0.1, x + 1.05, 0, 0.7, 0, 0.5, shade(TRIM, 0.8)));
  }
  parts.stone.push(solid(MIDDLE - 0.42, MIDDLE + 0.42, top - 0.1, top + 1, 0, 0.6, shade(TRIM, 1.05)));
  const name = signText('city_street', 'PINCUSHION ARMS');
  parts.stone.push(solid(MIDDLE - 5.8, MIDDLE + 5.8, 10.2, 11.75, 0, 0.36, shade(TRIM, 1.05)));
  parts.enamel.push(panel(MIDDLE - 5.6, MIDDLE + 5.6, 10.36, 11.59, 0.38, 0x1f3a30));
  parts.letters.push(lettering(name, { x: MIDDLE, y: 10.57, z: 0.41, height: 0.82, depth: 0, color: 0xf2e3b4, tracking: 0.26 }, 'low'));
  for (const x of [MIDDLE - 3.4, MIDDLE + 3.4]) {
    neckLamp(shop, x, 12.4, 2.1, 0.46, DARK_STEEL);
  }
}

// ── 牆面 ─────────────────────────────────────────────────────────────────

/** 窗上面的一條線腳。 */
const lintel = ({ low }: Shop, x0: number, x1: number, y: number): BufferGeometry =>
  low ? panel(x0 - 0.22, x1 + 0.22, y, y + 0.4, 0.06, TRIM) : solid(x0 - 0.22, x1 + 0.22, y, y + 0.4, 0, 0.12, TRIM);

/** 一座凸窗：三個面、每面兩層窗、層與層之間的飾板，底下收進牆裡，頂上一圈線腳。 */
function bay(shop: Shop, x: number, rooms: readonly [BayWindows, BayWindows]): void {
  const { parts, low } = shop;
  const { wall: half, front, out, low: y0, high: y1 } = BAYS;
  const plan = (grow: number): Spot[] => [[x - half - grow, 0], [x - front - grow * 0.5, out + grow], [x + front + grow * 0.5, out + grow], [x + half + grow, 0]];
  const corners = plan(0);
  for (const [index, to] of corners.slice(1).entries()) {
    const from = corners[index] ?? to;
    facet(shop, from, to, (side, width) => {
      const inset = index === 1 ? 1.05 : 0.5;
      const holes = FLOORS.map(([a, b]): Opening => [-width / 2 + inset, width / 2 - inset, a, b]);
      side.parts.stucco.push(wall([-width / 2, width / 2, y0, y1], 0, PLASTER, low ? [] : holes, 0.32));
      for (const [floor, [a0, a1, b0, b1]] of holes.entries()) {
        const [west, left, right, east] = rooms[floor] ?? DARK;
        const sash = (x0: number, x1: number, life: WindowLife): Sash => ({ x0, x1, y0: b0, y1: b1, life, frame: SASH, deep: low ? -0.02 : 0.32 });
        if (index === 1) {
          // 正面是兩扇並排。
          upperWindow(side, sash(a0, -0.12, left), TRIM);
          upperWindow(side, sash(0.12, a1, right), TRIM);
          side.parts.trim.push(low ? panel(-0.12, 0.12, b0, b1, 0.05, TRIM) : post(-0.12, 0.12, b0, b1, -0.32, 0.06, TRIM));
        } else {
          upperWindow(side, sash(a0, a1, index === 0 ? west : east), TRIM);
        }
        side.parts.trim.push(lintel(shop, a0, a1, b1));
      }
      // 兩層之間的飾板。
      side.parts.trim.push(...(low ? [] : [solid(-width / 2 + 0.4, width / 2 - 0.4, 19.6, 21.2, 0, 0.08, shade(PLASTER, 1.12))]));
      side.parts.matte.push(panel(-width / 2 + 0.62, width / 2 - 0.62, 19.82, 20.98, 0.085, shade(PLASTER, 0.8)));
    });
  }
  // 上下的線腳一層一層往外，底下斜著收回牆裡。
  const ring = (y: number, grow: number): Vector3[] => plan(grow).map(([px, pz]) => new Vector3(px, y, Math.max(0, pz)));
  const band = (low0: number, grow0: number, high0: number, grow1: number, color: number): BufferGeometry => {
    const [bottom, top] = [ring(low0, grow0), ring(high0, grow1)];
    return polygons([0, 1, 2].map((index) => [bottom[index], bottom[index + 1], top[index + 1], top[index]] as Vector3[]), color);
  };
  const lid = (y: number, grow: number, below: boolean): BufferGeometry => polygons([ring(y, grow)], TRIM, new Vector3(x, below ? 90 : -90, 0));
  parts.trim.push(band(y0, 0.16, y0 + 0.4, 0.16, TRIM), lid(y0 + 0.4, 0.16, false), band(y1 - 0.4, 0.05, y1, 0.3, TRIM), band(y1, 0.3, y1 + 0.3, 0.3, TRIM), lid(y1 + 0.3, 0.3, false));
  parts.stucco.push(band(9.7, -1.9, y0, 0.16, shade(PLASTER, 0.92)), polygons([ring(9.7, -1.9)], PLASTER, new Vector3(x, 90, 0)));
  if (!low) {
    parts.stains.push(stain(x, 5, y0, 5, 1.2, out - 0.4, Math.round(x * 3)));
  }
}

/** 一樓：深一階的底座，橫的刻縫，窗與鐵窗；上面一道腰線。 */
function groundFloor(shop: Shop): void {
  const { parts, options, low } = shop;
  const holes = GROUND.map(([x]): Opening => [x - GROUND_HALF, x + GROUND_HALF, GROUND_SILL, GROUND_HEAD]);
  parts.stucco.push(wall([X0, X1, 0, 10.2], 0.12, BASE, [[ARCH.x0, ARCH.x1, 0, ARCH.top], ...holes], 0.62));
  parts.stone.push(solid(X0, ARCH.x0 - 0.95, 0, 1.5, 0.12, 0.32, shade(BASE, 0.72)), solid(ARCH.x1 + 0.95, X1, 0, 1.5, 0.12, 0.32, shade(BASE, 0.72)));
  for (const [a, b] of [[X0, ARCH.x0 - 0.95], [ARCH.x1 + 0.95, X1]] as const) {
    for (const y of low ? [3.2, 9.2] : [2.9, 9.2]) {
      parts.matte.push(joint(a, b, y, y + 0.07, 0.12, BASE));
    }
  }
  for (const [x, life, barred] of GROUND) {
    upperWindow(shop, { x0: x - GROUND_HALF, x1: x + GROUND_HALF, y0: GROUND_SILL, y1: GROUND_HEAD, life, frame: SASH, deep: 0.5 }, TRIM);
    parts.trim.push(solid(x - GROUND_HALF - 0.25, x + GROUND_HALF + 0.25, GROUND_HEAD, GROUND_HEAD + 0.5, 0.12, 0.24, TRIM));
    if (barred && low) {
      for (let index = 0; index < 6; index += 1) {
        const at = x - GROUND_HALF + index * 0.68;
        parts.rust.push(panel(at - 0.04, at + 0.04, GROUND_SILL - 0.1, GROUND_HEAD + 0.1, 0.18, 0x2b2725));
      }
      parts.rust.push(...[GROUND_SILL + 0.05, GROUND_HEAD - 0.1].map((y) => panel(x - GROUND_HALF - 0.12, x + GROUND_HALF + 0.12, y - 0.06, y + 0.06, 0.2, 0x2b2725)));
    } else if (barred) {
      windowBars(parts, x - GROUND_HALF, x + GROUND_HALF, GROUND_SILL, GROUND_HEAD, options.detail);
    }
  }
  parts.trim.push(strip(X0, X1, 10.2, 10.6, 0, 0.4, TRIM));
}

/** 簷口：一排托座撐著往外挑的線腳。 */
function cornice({ parts, low }: Shop): void {
  parts.trim.push(strip(X0, X1, 27.7, 28, 0, 0.3, TRIM), strip(X0, X1, 28.7, 29.1, 0, 1.9, TRIM), strip(X0, X1, 29.1, 29.6, 0, 2.3, shade(TRIM, 1.04)));
  const pitch = low ? 5.3 : 2.65;
  for (let x = X0 + 0.7; x + 0.5 < X1; x += pitch) {
    const bracket = block(x, x + 0.5, 28, 28.7, 0, 1.5, shade(TRIM, 0.95));
    parts.trim.push(low ? only(bracket, 'front', 'down') : only(bracket, 'front', 'left', 'right', 'down'));
  }
}

/** 低細節的防火梯：兩層平台與欄杆、中間的斜梯、左端收起來的吊梯、往屋頂的爬梯，只有從街上看得到的面。 */
function farEscape({ parts }: Shop): void {
  const iron = 0x4b4744;
  const out = 3.65;
  const bars = (x0: number, x1: number, y0: number, y1: number, z = out): void => {
    parts.rust.push(panel(x0, x1, y0, y1, z, iron));
  };
  for (const [x0, x1, y] of [ESCAPE.lower, ESCAPE.upper]) {
    parts.rust.push(only(block(x0, x1, y - 0.3, y, 0.15, out, iron), 'front', 'left', 'right', 'down'));
    for (const up of [1.55, 3]) {
      parts.rust.push(only(block(x0, x1, y + up, y + up + 0.12, 0.15, out, iron), 'front', 'left', 'right'));
    }
    const count = Math.round((x1 - x0) / 0.95);
    for (let index = 0; index <= count; index += 1) {
      const x = x0 + ((x1 - x0) * index) / count;
      bars(x - 0.04, x + 0.04, y, y + 3);
    }
    for (const x of [x0 + 0.3, x1 - 0.3]) {
      parts.rust.push(only(bar([x, y - 0.3, out - 0.3], [x, y - 3, 0.05], 0.14, iron), 'left', 'right', 'up', 'down'));
    }
  }
  const [from, to] = [new Vector3(ESCAPE.lower[1] - 1.1, ESCAPE.lower[2], 3.3), new Vector3(ESCAPE.upper[1], ESCAPE.upper[2], 3.3)];
  for (const [up, thick] of [[0, 0.3], [2.9, 0.1]] as const) {
    parts.rust.push(polygons([[new Vector3(to.x, to.y + up, 3.3), new Vector3(to.x, to.y + up - thick, 3.3), new Vector3(from.x, from.y + up - thick, 3.3), new Vector3(from.x, from.y + up, 3.3)]], iron, new Vector3(-95, 16, -9)));
  }
  for (let step = 1; step < 10; step += 1) {
    const at = from.clone().lerp(to, step / 10);
    bars(at.x - 0.4, at.x + 0.4, at.y - 0.05, at.y + 0.05, 3.2);
  }
  const ladder = ESCAPE.lower[0] + 1.05;
  for (const [x, y0, y1, z] of [[ladder, 11.3, 20, out + 0.1], [ESCAPE.upper[0] + 1.1, 21, TOP + 2.6, 0.5]] as const) {
    bars(x - 0.75, x - 0.65, y0, y1, z);
    bars(x + 0.65, x + 0.75, y0, y1, z);
    for (let y = y0 + 0.5; y < y1; y += 1.6) {
      bars(x - 0.7, x + 0.7, y, y + 0.08, z);
    }
  }
}

/** 牆邊的瓦斯表：地上冒出來的總管，一戶一個灰色的表，後面的管子彎進牆裡。 */
function gasMeters({ parts, low }: Shop): void {
  const [pipeColor, body] = [0x8d8f8a, 0xa3a69f];
  const at = [-92.6, -91.1, -89.6];
  for (const x of at) {
    const box = block(x - 0.36, x + 0.36, 1.55, 2.4, 0.42, 0.86, body);
    parts.metal.push(low ? only(box, 'front', 'up') : only(box, 'front', 'left', 'right', 'up', 'down'));
    if (!low) {
      parts.metal.push(
        panel(x - 0.22, x + 0.22, 2.06, 2.28, 0.87, 0xe4e2d6),
        pipe([[x - 0.26, 0.9, 0.64], [x - 0.26, 2.75, 0.64], [x - 0.14, 2.75, 0.64], [x - 0.14, 2.35, 0.64]], 0.06, pipeColor, 5, 'open'),
        pipe([[x + 0.2, 2.35, 0.64], [x + 0.2, 2.9, 0.64], [x + 0.2, 3, 0.1]], 0.06, pipeColor, 5, 'open'),
      );
    }
  }
  const [first = 0, , last = 0] = at;
  parts.metal.push(low ? panel(first - 0.5, last, 0.84, 0.96, 0.7, pipeColor) : pipe([[first - 0.7, 0, 0.64], [first - 0.7, 0.9, 0.64], [last, 0.9, 0.64]], 0.08, pipeColor, 6, 'open'));
}

function build(shop: Shop): void {
  const { parts, options, low } = shop;
  const { detail } = options;
  const flat = (low ? [] : FLAT).flatMap(([x, half]) => FLOORS.map(([a, b]): Opening => [x - half, x + half, a, b]));
  parts.stucco.push(wall([X0, X1, 10.2, TOP - 0.5], 0, PLASTER, flat, 0.36));
  shell(parts, parts.stucco, { x0: X0, x1: X1, back: BACK, front: 0, base: 0, top: TOP, deck: 27.4, color: shade(PLASTER, 0.82), cap: { height: 0.5, out: 2.4, color: shade(TRIM, 0.95) } });
  groundFloor(shop);
  portal(shop);
  vestibule(shop);
  for (const [index, x] of BAYS.at.entries()) {
    bay(shop, x, BAY_ROOMS[index] ?? [DARK, DARK]);
  }
  for (const [x, half, ...lives] of FLAT) {
    for (const [floor, [y0, y1]] of FLOORS.entries()) {
      upperWindow(shop, { x0: x - half, x1: x + half, y0, y1, life: lives[floor] ?? 'dark', frame: SASH, deep: low ? -0.02 : 0.36 }, TRIM);
      parts.trim.push(lintel(shop, x - half, x + half, y1));
    }
  }
  cornice(shop);
  if (low) {
    farEscape(shop);
  } else {
    fireEscape(parts, ESCAPE.lower, ESCAPE.upper, TOP, detail);
  }
  // 門口的兩盆樹、門鈴、門牌、電表、瓦斯表、兩根落水管與牆上的水痕。
  pottedShrub(parts, ARCH.x0 - 3.2, 1.2, 0.62, 0x7c3f2a, 0x3f5a34, detail, 2201);
  pottedShrub(parts, ARCH.x1 + 3.2, 1.2, 0.62, 0x7c3f2a, 0x3f5a34, detail, 2202);
  parts.metal.push(solid(ARCH.x1 + 1.35, ARCH.x1 + 1.75, 3.7, 5, 0.12, 0.2, 0xb29a62));
  addressPlate(parts, ARCH.x0 - 1.8, 5.2, 0.12);
  electricalBox(parts, -75.2, 3.2, 0.12, 9.9);
  gasMeters(shop);
  spout(shop, -109.2, 0.12, 27.6, shade(PLASTER, 0.62));
  spout(shop, -72.6, 0.12, 27.6, shade(PLASTER, 0.62));
  const flows: readonly (readonly [number, number, number])[] = [[-100, 16, 27.6], [-117, 14, 9.8], [-82, 14, 9.8]];
  parts.stains.push(...flows.map(([x, width, y]) => stain(x, width, y, low ? 4 : 9, 4, 0.13, Math.round(x * 17) + 9000)));
  // 屋頂：樓梯間、天窗、通風管、天線。
  parts.stucco.push(block(-104, -96, 27.4, 34.6, -30, -21, shade(PLASTER, 0.85)));
  parts.trim.push(block(-104.3, -95.7, 34.6, 34.9, -30.3, -20.7, TRIM), solid(-101.4, -98.4, 27.5, 34, -21, -20.9, 0x4c5350));
  skylight(parts, -112, 27.4, -26);
  rooftop(shop, 27.4, [[-84, -28, 6]], [[-118, -12, 0.5], [-90, -12, 0.5], [-78, -40, 0.5]]);
}

const MASS = massOf(X0, X1, TOP);

/** 擋鏡頭的：整棟，加上高處伸出來的凸窗、防火梯與簷口。 */
const BLOCKS: readonly BuildingBlock[] = [
  MASS,
  ...BAYS.at.map((x): BuildingBlock => ({ x0: x - BAYS.wall, x1: x + BAYS.wall, front: BAYS.out + 0.3, back: 0, base: 9.7, top: 27.5 })),
  { x0: ESCAPE.lower[0], x1: ESCAPE.lower[1], front: 3.8, back: 0, base: 9.2, top: 24.2 },
  { x0: X0, x1: X1, front: 2.4, back: 0, base: 28, top: TOP },
];

export const APARTMENT: NightBuilding = { build, blocks: BLOCKS, lights: LIGHTS, solids: hollowed(MASS, ARCH) };
