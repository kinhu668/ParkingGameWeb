// 2-2 北側的小戲院 The Teacup Theatre：左半是入口的塔樓（滿是燈泡的小雨棚、上面立著霓虹茶杯、紅門與售票窗），右半是矮一截的大廳。
// 座標見 nightNorthKit.ts。
import { LatheGeometry, Vector2, Vector3, type BufferGeometry } from 'three';
import { signText } from '../level/environmentSigns';
import type { LightPanel } from '../render/lightBake';
import { bulbs, glowSheet } from './cinemaKit';
import type { Lamp } from './cinemaLobby';
import { dot, face, glow, item, plain, sheet, turned, type Rgb } from './interiorKit';
import { tinted } from './lotProps';
import {
  BACK,
  board,
  ceilingOf,
  createInterior,
  cutout,
  facet,
  floorOf,
  glowOn,
  hollowed,
  lightUp,
  massOf,
  NEON,
  neon,
  neonText,
  onSide,
  oval,
  pleats,
  post,
  rooftop,
  sideOf,
  soffitBulbs,
  solid,
  strip,
  type NightBuilding,
  type Shop,
  type Spot,
  type Tube,
} from './nightNorthKit';
import { bar, block, lerp, only, type Point } from './partShapes';
import { lettering } from './signLetters';
import { DARK_STEEL, glazing, joint, panel, shell, tube, wall } from './storefrontKit';
import { polygons, shade } from './victorianHouse';

const PAINT = 0x3f6d68;
const CREAM = 0xdccfae;
const GOLD = 0xb48a45;
const OXBLOOD = 0x6e1a1a;
const DOOR_RED = 0x9a231d;

const TOWER = { x0: -72, x1: -49.4, top: 24 } as const;
const HALL = { x0: -49.4, x1: -34, top: 20.6 } as const;
const MIDDLE = -60.5;
/** 入口退進去的洞；雨棚的平面是梯形：靠牆寬、前緣窄。 */
const ENTRY = { x0: -68.3, x1: -52.7, top: 9.6, deep: 3 } as const;
const MARQUEE = { half: 10, tip: 5.9, front: 5.65, low: 10, high: 14.4 } as const;
const WINDOW = { x0: -47.6, x1: -36.2, sill: 2.2, transom: 8.3, head: 10.4 } as const;
/** 茶杯：杯腳站在雨棚頂上。 */
const CUP = { y: 14.6, z: 3, saucer: 2.8 } as const;

const LIGHTS: readonly LightPanel[] = [
  // 雨棚底下的燈泡、三面看板、上緣的燈泡往上照著牆。
  { at: [MIDDLE, MARQUEE.low - 0.1, 2.9], facing: 'down', size: [15, 4.4], color: 0xffc070, strength: 8 },
  { at: [MIDDLE, 12, MARQUEE.front + 0.2], facing: 180, size: [11, 3.6], color: 0xffdca6, strength: 1.3 },
  { at: [MIDDLE - 8, 12, 2.9], facing: 233, size: [6.6, 3.6], color: 0xffdca6, strength: 0.9 },
  { at: [MIDDLE + 8, 12, 2.9], facing: 127, size: [6.6, 3.6], color: 0xffdca6, strength: 0.9 },
  { at: [MIDDLE, CUP.y + 3, CUP.z], facing: 'all', size: [4, 4], color: 0xff8f9e, strength: 1.5 },
  // 大廳的窗。
  { at: [(WINDOW.x0 + WINDOW.x1) / 2, 6, 0.3], facing: 180, size: [10.6, 7.6], color: 0xffb270, strength: 1.5 },
];

/** 雨棚的三個面：從外面看由左到右。 */
const FACES: readonly (readonly [Spot, Spot])[] = [
  [[MIDDLE - MARQUEE.half, 0], [MIDDLE - MARQUEE.tip, MARQUEE.front]],
  [[MIDDLE - MARQUEE.tip, MARQUEE.front], [MIDDLE + MARQUEE.tip, MARQUEE.front]],
  [[MIDDLE + MARQUEE.tip, MARQUEE.front], [MIDDLE + MARQUEE.half, 0]],
];

// ── 雨棚 ─────────────────────────────────────────────────────────────────

/** 一面：上下兩排燈泡，中間上面是深色底的霓虹店名、下面是乳白的看板與掛上去的黑字。 */
function marqueeFace(shop: Shop, width: number, name: string, lines: readonly (readonly [text: string, height: number])[]): void {
  const { parts, options, low } = shop;
  const half = width / 2;
  const { low: y0, high: y1 } = MARQUEE;
  const [boardLow, boardHigh, nameHigh] = [y0 + 0.62, y0 + 2.5, y1 - 0.62];
  for (const [a, b] of [[y0, boardLow], [nameHigh, y1]] as const) {
    parts.enamel.push(strip(-half, half, a, b, -0.1, 0.14, OXBLOOD));
    for (const y of [a - 0.03, b - 0.07]) {
      parts.trim.push(low ? panel(-half, half, y, y + 0.1, 0.24, GOLD) : strip(-half, half, y, y + 0.1, 0, 0.24, GOLD));
    }
    const count = Math.round(width / (low ? 1.4 : 0.62));
    parts.inside.push(
      bulbs(
        Array.from({ length: count }, (_, index) => ({ point: new Vector3(-half + ((index + 0.5) * width) / count, (a + b) / 2, 0.14), out: new Vector3(0, 0, 1) })),
        low ? 0.17 : 0.13,
        options,
      ),
    );
  }
  const power = options.lampsLit ? (low ? 0.8 : 1) : 0.5;
  parts.inside.push(
    glowSheet(-half, half, boardLow, boardHigh, 0, low ? 2 : 6, low ? 1 : 3, (_u, v): Rgb => {
      const tone = power * (0.72 + 0.4 * Math.sin(Math.PI * v));
      return [1.18 * tone, 1.02 * tone, 0.76 * tone];
    }),
  );
  // 掛字的橫軌與字，一行一行由上往下。
  let y = boardHigh - (boardHigh - boardLow - lines.reduce((sum, [, height]) => sum + height + 0.16, -0.16)) / 2;
  for (const [text, height] of lines) {
    y -= height;
    parts.inside.push(plain(lettering(text, { x: 0, y, z: 0.05, height, depth: 0, color: 0x15110f, tracking: 0.15 }, options.detail)), face(-half, half, y - 0.07, y - 0.03, 0.03, 0x8d7f5e));
    y -= 0.16;
  }
  const tubes = neonText(shop, name, { x: 0, y: boardHigh + 0.24, z: 0.2, height: nameHigh - boardHigh - 0.48, tracking: 0.17 }, NEON.pink, 0.036);
  glowOn(shop, board(-half, half, boardHigh, nameHigh, 0.02, 0x2a1420, low ? 1.1 : 0.33), tubes, 0.2);
}

function marquee(shop: Shop): void {
  const { parts, options, low } = shop;
  const { half, tip, front, low: y0, high: y1 } = MARQUEE;
  const name = signText('city_street', 'THE TEACUP THEATRE');
  const play = signText('city_street', 'WAITING FOR A SPOT');
  const tonight = signText('city_street', 'TONIGHT');
  const [first, second] = [play.slice(0, 11), play.slice(12)];
  for (const [index, [from, to]] of FACES.entries()) {
    facet(shop, from, to, (side, width) => {
      if (index === 1) {
        // 小字遠遠的看不清楚，低細節省下來。
        marqueeFace(side, width, name, low ? [[play, 0.74]] : [[tonight, 0.46], [play, 0.74]]);
      } else {
        marqueeFace(side, width, name.split(' ')[1] ?? name, [[first, 0.68], [second, 0.68]]);
      }
    });
  }
  // 轉角的圓柱、頂板、底板與底下一排一排的燈泡。
  for (const x of [MIDDLE - tip, MIDDLE + tip]) {
    parts.trim.push(tube(0.24, 0.24, y1 - y0 + 0.1, x, y0 - 0.05, front, GOLD, low ? 6 : 10));
  }
  const plan = [[-half, 0], [half, 0], [tip, front], [-tip, front]] as const;
  const deck = (y: number): Vector3[] => plan.map(([x, z]) => new Vector3(MIDDLE + x, y, z));
  parts.metal.push(polygons([deck(y1 - 0.06)], 0x4a4a48, new Vector3(MIDDLE, 0, 0)));
  // 底板漆成奶油色，被自己的燈泡照亮：中間亮、靠牆與兩側暗。
  const [across, along] = low ? [4, 1] : [10, 4];
  const under = (u: number, v: number): Vector3 => new Vector3(MIDDLE + (u * 2 - 1) * lerp(half, tip, v), y0 + 0.02, front * v);
  const cells = Array.from({ length: across * along }, (_, index) => [(index % across) / across, Math.floor(index / across) / along] as const);
  const soffit = plain(polygons(cells.map(([u, v]) => [under(u, v), under(u + 1 / across, v), under(u + 1 / across, v + 1 / along), under(u, v + 1 / along)]), 0xffffff, new Vector3(MIDDLE, 90, 0)));
  const [spots, tones] = [soffit.getAttribute('position'), soffit.getAttribute('color')];
  for (let index = 0; index < tones.count; index += 1) {
    const tone = (options.lampsLit ? 0.34 : 0.2) * (1 - 0.055 * Math.abs(spots.getX(index) - MIDDLE)) * (0.62 + 0.38 * Math.sin((Math.PI * spots.getZ(index)) / front));
    tones.setXYZ(index, tone, 0.5 * tone, 0.16 * tone);
  }
  parts.inside.push(soffit);
  const lamps: Vector3[] = [];
  const pitch = low ? 2 : 1.3;
  for (let z = 0.8; z < front - 0.3; z += low ? 1.9 : 1.2) {
    const reach = half - ((half - tip) * z) / front - 0.7;
    const count = Math.round((2 * reach) / pitch);
    for (let index = 0; index <= count; index += 1) {
      lamps.push(new Vector3(MIDDLE - reach + (2 * reach * index) / count, y0 + 0.02, z));
    }
  }
  parts.inside.push(soffitBulbs(lamps, low ? 0.2 : 0.16, options));
  // 斜拉到牆上的兩根鋼桿。
  for (const x of [MIDDLE - 7.6, MIDDLE + 7.6]) {
    parts.metal.push(only(bar([x, y1, 3.3], [x + (x < MIDDLE ? 0.8 : -0.8), 20.4, 0.1], 0.11, DARK_STEEL), 'left', 'right', 'up', 'down'));
  }
}

// ── 茶杯 ─────────────────────────────────────────────────────────────────

/** 立體的茶杯與茶托：鐵皮的杯身，杯口、腰線、茶托各一圈霓虹，粉紅的把手，三縷往上飄的熱氣。 */
function teacup(shop: Shop): void {
  const { parts, low } = shop;
  const { y, z, saucer } = CUP;
  const steps = low ? 9 : 22;
  const ring = (radius: number, height: number, light: Rgb): Tube => ({
    points: Array.from({ length: steps }, (_, index): Point => {
      const angle = (index / steps) * Math.PI * 2;
      return [MIDDLE + radius * Math.cos(angle), y + height, z + radius * Math.sin(angle)];
    }),
    closed: true,
    light,
  });
  // 把手與熱氣朝東南展開：從西邊開過來、從對面看都是側面。
  const [ax, az] = [0.8, 0.6];
  const upright = (points: readonly Spot[]): Point[] => points.map(([out, up]): Point => [MIDDLE + ax * out, y + up, z + az * out]);
  const handle: Tube = { points: upright([[2.15, 2.35], ...oval(2.75, 1.75, 0.95, 0.8, 80, -80, low ? 5 : 9), [1.8, 0.95]]), light: NEON.pink };
  const steam = ([[-1, 4.6, 0], [0.05, 5.6, 2], [1.1, 4.4, 4.2]] as const).map(([out, high, phase]): Tube => ({
    points: upright(
      Array.from({ length: low ? 8 : 15 }, (_, index): Spot => {
        const t = index / (low ? 7 : 14);
        return [out + 0.4 * Math.sin(phase + t * 7.4) * (0.5 + 0.5 * t), 3.35 + high * t];
      }),
    ),
    light: NEON.teal,
  }));
  const tubes = [ring(2.38, 3, NEON.white), ring(2.2, 2.05, NEON.pink), ring(saucer, 0.62, NEON.amber), handle, ...steam];
  neon(shop, tubes, 0.085);
  const lathe = (outline: readonly Spot[], color: number): BufferGeometry =>
    tinted(new LatheGeometry(outline.map(([radius, up]) => new Vector2(radius, up)), low ? 10 : 20).translate(MIDDLE, y, z), color);
  glowOn(
    shop,
    lathe(low ? [[0.8, 0.3], [1.1, 0.55], [2.05, 1.6], [2.3, 3]] : [[0.85, 0.2], [0.8, 0.42], [1.2, 0.62], [1.72, 1.05], [2.02, 1.6], [2.17, 2.2], [2.3, 3.02]], 0xe9e0cc),
    tubes,
    0.55,
  );
  glowOn(shop, lathe(low ? [[0.4, 0.2], [2.7, 0.55]] : [[0.4, 0.16], [1.7, 0.28], [2.45, 0.42], [2.72, 0.6]], 0xe0d4bc), tubes, 0.5);
  // 杯口的茶。
  parts.inside.push(plain(tinted(polygons([ring(2.26, 2.86, NEON.white).points.map((point) => new Vector3(...point))], 0, new Vector3(MIDDLE, 0, z)), 0x5a2c14)));
  // 撐著熱氣的鋼架與茶托底下的四隻腳。
  for (const up of [5.2, 7.1]) {
    const [left, right] = upright([[-1.5, up], [1.6, up]]) as [Point, Point];
    parts.metal.push(only(bar(left, right, 0.08, DARK_STEEL), 'left', 'right', 'up', 'down'));
    for (const x of [-0.9, 0.9]) {
      const foot = MIDDLE + ax * x;
      parts.metal.push(only(bar([foot, y + up, z + az * x], [foot, y + up + 0.4, 0], 0.08, DARK_STEEL), 'left', 'right', 'up', 'down'));
    }
  }
  for (const [dx, dz] of low ? [] : ([[-1.3, -1.3], [1.3, -1.3], [1.3, 1.3], [-1.3, 1.3]] as const)) {
    parts.metal.push(only(bar([MIDDLE + dx, y - 0.3, z + dz], [MIDDLE + dx * 0.7, y + 0.3, z + dz * 0.7], 0.12, DARK_STEEL), 'left', 'right', 'front', 'back'));
  }
}

// ── 入口 ─────────────────────────────────────────────────────────────────

/** 一對紅門：門扇、亮著的圓頂玻璃、黃銅的推板與踢腳。牆面在 z。 */
function doors(shop: Shop, x0: number, x1: number, z: number): void {
  const { parts, options, low } = shop;
  const middle = (x0 + x1) / 2;
  const power = options.lampsLit ? 1 : 0.3;
  parts.trim.push(strip(x0 - 0.16, x1 + 0.16, 7.5, 7.75, z, z + 0.3, GOLD), post(x0 - 0.16, x0, 0, 7.5, z, z + 0.3, GOLD), post(x1, x1 + 0.16, 0, 7.5, z, z + 0.3, GOLD));
  for (const [a, b, pull] of [[x0, middle - 0.02, middle - 0.3], [middle + 0.02, x1, middle + 0.3]] as const) {
    const glass = (a + b) / 2;
    parts.enamel.push(post(a, b, 0.05, 7.5, z, z + 0.14, DOOR_RED));
    const arch = [[glass - 0.62, 3.9], [glass + 0.62, 3.9], ...oval(glass, 6, 0.62, 0.62, 0, 180, low ? 4 : 8)] as const;
    parts.trim.push(cutout(arch.map(([x, y]) => [glass + (x - glass) * 1.18, 5.2 + (y - 5.2) * 1.08] as const), z + 0.15, GOLD));
    // 玻璃後面的大廳：下面暗、上面亮。
    const pane = plain(cutout(arch, z + 0.17, 0xffffff));
    const [positions, colors] = [pane.getAttribute('position'), pane.getAttribute('color')];
    for (let index = 0; index < colors.count; index += 1) {
      const tone = power * (0.25 + 0.85 * ((positions.getY(index) - 3.9) / 2.7));
      colors.setXYZ(index, 1.25 * tone, 0.72 * tone, 0.34 * tone);
    }
    parts.inside.push(pane);
    parts.trim.push(solid(a + 0.12, b - 0.12, 0.15, 0.95, z + 0.14, z + 0.17, 0xa9853f), post(pull - 0.05, pull + 0.05, 2.7, 4.6, z + 0.2, z + 0.32, 0xc9a55c));
  }
}

/** 兩對門中間的售票窗：半圓的窗洞、檯面、裡面的燈與售票口；上面一塊小燈箱。 */
function boxOffice(shop: Shop, x0: number, x1: number, z: number): void {
  const { parts, options, low } = shop;
  const power = options.lampsLit ? 1 : 0.35;
  const middle = (x0 + x1) / 2;
  const front = z + 1.3;
  parts.enamel.push(solid(x0, x1, 0, 3.4, z, front, shade(OXBLOOD, 1.15)), solid(x0, x1, 6.9, 8.6, z, front, OXBLOOD));
  parts.trim.push(solid(x0 - 0.12, x1 + 0.12, 3.4, 3.55, z, front + 0.3, 0xa9853f), strip(x0, x1, 6.8, 6.95, z, front + 0.08, GOLD), strip(x0, x1, 8.5, 8.65, z, front + 0.1, GOLD));
  for (const x of [x0, x1 - 0.2, middle - 0.09]) {
    parts.trim.push(post(x, x + 0.2, 3.55, 6.9, front - 0.2, front, GOLD));
  }
  parts.inside.push(
    glowSheet(x0, x1, 3.5, 6.9, z + 0.05, 4, 3, (u, v): Rgb => {
      const tone = power * (0.16 + 0.62 * Math.max(0, 1 - Math.hypot(u - 0.5, (v - 0.85) * 0.8) * 1.2));
      return [1.3 * tone, 0.8 * tone, 0.36 * tone];
    }),
    // 票夾、收銀機與一盞綠罩的檯燈。
    face(x0 + 0.3, x0 + 1.3, 3.55, 4.4, z + 0.5, 0x3a2a20),
    face(x0 + 0.45, x0 + 1.15, 4, 4.3, z + 0.52, 0xc8b88c),
    face(x1 - 1.2, x1 - 0.5, 4.5, 4.75, z + 0.6, 0x3c8a5a),
    face(x1 - 0.88, x1 - 0.82, 3.55, 4.5, z + 0.6, 0x8a6a34),
    ...[0.3, 0.75, 1.2].map((dx, index) => face(middle - 0.9 + dx, middle - 0.6 + dx, 5.3, 6.1, z + 0.1, [0x9a2f28, 0x2f6b78, 0xcaa24a][index] ?? 0)),
  );
  if (!low) {
    // 櫃台正面的兩塊線板與黃銅踢腳、玻璃、說話的圓孔、遞票的洞。
    for (const [a, b] of [[x0 + 0.25, middle - 0.15], [middle + 0.15, x1 - 0.25]] as const) {
      parts.trim.push(...[[a, b, 0.75, 0.83], [a, b, 2.97, 3.05], [a, a + 0.08, 0.83, 2.97], [b - 0.08, b, 0.83, 2.97]].map(([left = 0, right = 0, bottom = 0, up = 0]) => panel(left, right, bottom, up, front + 0.02, GOLD)));
    }
    parts.trim.push(panel(x0, x1, 0, 0.5, front + 0.02, shade(GOLD, 0.8)));
    parts.glass.push(panel(x0, x1, 3.55, 6.9, front - 0.1, 0xffffff));
    parts.trim.push(...[x0 + 0.95, x1 - 0.95].flatMap((x) => [cutout(oval(x, 5.1, 0.26, 0.26, 0, 330, 11), front - 0.06, GOLD), cutout(oval(x, 5.1, 0.17, 0.17, 0, 330, 11), front - 0.05, 0x1c1410), panel(x - 0.36, x + 0.36, 3.56, 3.8, front - 0.06, shade(GOLD, 0.85)), panel(x - 0.28, x + 0.28, 3.56, 3.74, front - 0.05, 0x1c1410)]));
  }
  const tickets = signText('city_street', 'TICKETS');
  parts.inside.push(
    glowSheet(x0 + 0.25, x1 - 0.25, 7.2, 8.25, front + 0.03, 2, 2, (_u, v): Rgb => {
      const tone = power * (0.85 + 0.3 * Math.sin(Math.PI * v));
      return [1.2 * tone, 0.95 * tone, 0.6 * tone];
    }),
    plain(lettering(tickets, { x: middle, y: 7.44, z: front + 0.06, height: 0.56, depth: 0, color: 0x4a0d0c }, low ? 'low' : 'high')),
  );
}

/** 海報框：黃銅的框、裡面亮著的海報；art 在 1 × 1.7 的範圍裡畫（原點在底邊中點），再放大到 width 寬。 */
function posterCase(shop: Shop, x: number, y: number, width: number, art: readonly BufferGeometry[]): void {
  const { parts, options } = shop;
  const [half, high] = [width / 2, width * 1.7];
  for (const [c, d] of [[high, high + 0.18], [-0.18, 0]] as const) {
    parts.trim.push(solid(x - half - 0.16, x + half + 0.16, y + c, y + d, 0, 0.3, GOLD));
  }
  for (const a of [-half - 0.16, half]) {
    parts.trim.push(post(x + a, x + a + 0.16, y, y + high, 0, 0.3, GOLD));
  }
  const power = options.lampsLit ? 1 : 0.55;
  for (const [index, piece] of art.entries()) {
    const colors = piece.getAttribute('color');
    for (let vertex = 0; vertex < colors.count; vertex += 1) {
      colors.setXYZ(vertex, colors.getX(vertex) * power, colors.getY(vertex) * power, colors.getZ(vertex) * power * 0.9);
    }
    parts.inside.push(plain(piece.scale(width, width, 1).translate(x, y, 0.06 + index * 0.004)));
  }
}

const rect = (x0: number, x1: number, y0: number, y1: number, color: number): BufferGeometry => panel(x0, x1, y0, y1, 0, color);
const lines = (color: number): BufferGeometry[] => [[-0.36, 0.36, 0.17], [-0.26, 0.26, 0.11], [-0.31, 0.31, 0.05]].map(([a = 0, b = 0, y = 0]) => rect(a, b, y, y + 0.03, color));

/** 茶杯與一輪太陽。 */
const cupPoster = (steps: number): BufferGeometry[] => [
  rect(-0.5, 0.5, 0, 1.7, 0xc2452c),
  dot(0, 1.02, 0, 0.42, 0xf0b04a, steps * 2),
  cutout(oval(0.3, 0.72, 0.17, 0.14, -90, 270, steps * 2), 0, 0x1f4a4c),
  cutout(oval(0.3, 0.72, 0.1, 0.08, -90, 270, steps * 2), 0, 0xc2452c),
  cutout([[-0.34, 0.92], ...oval(0, 0.92, 0.34, 0.46, 180, 360, steps)], 0, 0x1f4a4c),
  rect(-0.3, 0.3, 0.38, 0.44, 0xf3e6c4),
  ...lines(0xf3e6c4),
];
/** 月亮、一棵光禿禿的樹、一支等不到車的投幣器。 */
const treePoster = (steps: number): BufferGeometry[] => {
  const branch = (ax: number, ay: number, bx: number, by: number, wide: number): BufferGeometry => {
    const [dx, dy] = [bx - ax, by - ay];
    const side = wide / 2 / Math.hypot(dx, dy);
    return cutout([[ax + dy * side, ay - dx * side], [bx + (dy * side) / 3, by - (dx * side) / 3], [bx - (dy * side) / 3, by + (dx * side) / 3], [ax - dy * side, ay + dx * side]], 0, 0x0d1220);
  };
  return [
    rect(-0.5, 0.5, 0, 1.7, 0x2b4a86),
    dot(0.16, 1.22, 0, 0.28, 0xf4ecd0, steps * 2),
    rect(-0.5, 0.5, 0.26, 0.42, 0x0d1220),
    branch(-0.2, 0.4, -0.14, 1.12, 0.09),
    branch(-0.16, 0.86, 0.1, 1.3, 0.05),
    branch(-0.15, 1, -0.38, 1.38, 0.05),
    branch(-0.14, 1.1, -0.02, 1.52, 0.04),
    rect(0.24, 0.27, 0.42, 0.78, 0x0d1220),
    cutout([[0.18, 0.76], [0.33, 0.76], ...oval(0.255, 0.92, 0.075, 0.07, 0, 180, steps)], 0, 0x0d1220),
    dot(0.255, 0.91, 0, 0.04, 0xd8402c, steps),
    ...lines(0xd9cfa8),
  ];
};

function entry(shop: Shop): void {
  const { parts, low } = shop;
  const { x0, x1, top, deep } = ENTRY;
  const back = -deep;
  // 後牆、兩側的磁磚、地上的磨石子與黃銅的邊。
  parts.enamel.push(panel(x0, x1, 0, top, back, 0x5c1716), only(block(x0 - 0.1, x0 + 0.02, 0, top, back, 0, shade(CREAM, 0.8)), 'right'), only(block(x1 - 0.02, x1 + 0.1, 0, top, back, 0, shade(CREAM, 0.8)), 'left'));
  parts.stone.push(only(block(x0, x1, -0.1, 0.03, back, -0.05, 0x8d7f6c), 'up', 'front'));
  parts.trim.push(strip(x0, x1, top - 0.2, top, back, back + 0.3, GOLD), only(block(x0, x1, top - 0.02, top + 0.1, back, 0.1, shade(CREAM, 0.9)), 'down'));
  const [left, right] = [x0 + 0.5, x1 - 0.5];
  doors(shop, left, left + 5.1, back);
  doors(shop, right - 5.1, right, back);
  boxOffice(shop, left + 5.55, right - 5.55, back);
  // 門上的氣窗：一格一格的彩色玻璃。
  const colors = [0xe0a23c, 0xb8412c, 0x3c8a86, 0xe8d9a8];
  const cells = low ? 3 : 7;
  const power = shop.options.lampsLit ? 0.95 : 0.3;
  for (const from of [left, right - 5.1]) {
    for (let cell = 0; cell < cells; cell += 1) {
      const [a, b] = [from + (5.1 * cell) / cells, from + (5.1 * (cell + 1)) / cells - 0.06];
      parts.inside.push(lit(face(a, b, 7.95, 9.2, back + 0.08, colors[(cell * 3) % 4] ?? 0), power));
    }
  }
}

const lit = (geometry: BufferGeometry, power: number): BufferGeometry => {
  const colors = geometry.getAttribute('color');
  for (let index = 0; index < colors.count * 3; index += 1) {
    colors.array[index] = (colors.array[index] ?? 0) * power;
  }
  return geometry;
};

// ── 大廳 ─────────────────────────────────────────────────────────────────

const ROOM = { x0: -48.8, x1: -35, back: -14, front: -0.8, top: 11 } as const;
const LAMPS: readonly Lamp[] = [
  { at: [-42, 7.8, -6], light: [1.25, 0.8, 0.42], reach: 6 },
  { at: [-38.6, 6.9, -12], light: [1.2, 0.8, 0.44], reach: 3.6 },
  { at: [-35.9, 6.4, -5], light: [0.9, 0.55, 0.26], reach: 3 },
  { at: [-45, 4.6, -12.8], light: [0.16, 0.24, 0.85], reach: 3.2 },
];

/** 窗裡的大廳：紅壁紙、往觀眾席的絨布幕、賣茶水的吧台與一整面茶杯、吊燈、圓沙發。 */
function lobby(shop: Shop): void {
  const { low } = shop;
  const room = createInterior(shop);
  const { solid: pieces } = room;
  const { x0, x1, back, front, top } = ROOM;
  const [red, wood, brass] = [0x8a2a2c, 0x4a2415, 0xc09a4c];
  const sides = low ? 6 : 12;
  pieces.push(
    floorOf(x0, x1, back, front, 0.04, 0x6a2b22, low ? 3 : 8, low ? 3 : 8),
    ceilingOf(x0, x1, back, front, top, 0xc9b48a, low ? 3 : 8, low ? 2 : 7),
    sheet(x0, x1, 3, top, back, red, low ? 4 : 10, low ? 2 : 5),
    sheet(x0, x1, 0, 3, back + 0.05, wood, low ? 3 : 8, low ? 1 : 2),
    item(x0, x1, 3, 3.15, back, back + 0.14, brass),
    sideOf(x1, back, front, 0, top, -1, red, low ? 4 : 8, low ? 3 : 6),
    sideOf(x0, back, front, 0, top, 1, red, low ? 2 : 6, low ? 2 : 3),
  );
  // 往觀眾席的門洞：裡面是舞台的藍光，兩片拉開的絨布幕。
  glow(room, panel(-47.2, -42.6, 0, 7.6, back + 0.1, 0), [0.05, 0.08, 0.24]);
  glow(room, panel(-45.7, -44.1, 0.4, 5.4, back + 0.12, 0), [0.16, 0.3, 0.95]);
  pieces.push(pleats(-47.5, -45.4, 0, 8, back + 0.35, low ? 4 : 9, 0xa01c22), pleats(-44.4, -42.3, 0, 8, back + 0.35, low ? 4 : 9, 0xa01c22), pleats(-47.8, -42, 7.4, 8.7, back + 0.6, low ? 6 : 15, 0xb02a24));
  // 吧台：深色木頭、黃銅的腳踏與檯面的邊；後面三層架子排滿茶杯。
  pieces.push(item(-41.2, -36, 0, 3.4, -10.6, -9.2, wood), item(-41.4, -35.8, 3.4, 3.55, -10.8, -8.95, brass), item(-41, -36.2, 0.5, 0.62, -9.2, -8.8, brass));
  for (const x of low ? [] : [-40.4, -39.1, -37.8, -36.6]) {
    pieces.push(face(x - 0.5, x + 0.5, 0.9, 3, -9.18, shade(wood, 1.5)));
  }
  glow(room, panel(-41, -35.4, 3.7, 8, back + 0.1, 0), [0.75, 0.46, 0.2]);
  const cups = [0xefe6d2, 0x5fa7a0, 0xd9a24a, 0xc9503c];
  for (const [shelf, y] of [4.1, 5.4, 6.7].entries()) {
    pieces.push(item(-41, -35.4, y - 0.1, y, back + 0.1, back + 0.9, wood));
    for (let index = 0; index < (low ? 5 : 9); index += 1) {
      const x = -40.6 + (index * 4.9) / (low ? 4 : 8);
      pieces.push(plain(cutout([[x - 0.17, y + 0.02], [x + 0.17, y + 0.02], [x + 0.24, y + 0.42], [x - 0.24, y + 0.42]], back + 0.7, cups[(index * 3 + shelf) % 4] ?? 0)));
    }
  }
  // 檯面上：茶炊、蛋糕罩、一疊節目單。
  pieces.push(
    turned(low ? [[0.34, 3.55], [0.46, 4.5], [0.06, 5.1]] : [[0.3, 3.55], [0.42, 3.8], [0.46, 4.5], [0.2, 4.9], [0.06, 5.1]], -40.2, -9.9, 0xd8b264, sides),
    turned(low ? [[0.12, 3.55], [0.55, 3.9], [0, 4.6]] : [[0.12, 3.55], [0.1, 3.8], [0.55, 3.86], [0.5, 4.3], [0.2, 4.55], [0, 4.6]], -38.4, -9.8, 0xd8c8a4, sides),
    item(-37.3, -36.7, 3.55, 3.85, -10.1, -9.5, 0x3c7f7c),
  );
  // 吊燈：黃銅的圈與一圈蠟燭燈泡。
  pieces.push(turned([[0.03, 8.4], [0.03, top]], -42, -6, brass, 4), turned([[0.1, 7.2], [0.3, 7.5], [0.08, 8.4]], -42, -6, brass, low ? 4 : 12), turned(low ? [[1.4, 7.7], [1.4, 7.9]] : [[1.35, 7.7], [1.45, 7.8], [1.35, 7.9]], -42, -6, brass, sides));
  const candles = low ? 5 : 9;
  for (let index = 0; index < candles; index += 1) {
    const angle = (index / candles) * Math.PI * 2;
    glow(room, turned([[0.09, 7.95], [0.13, 8.15], [0, 8.45]], -42 + 1.4 * Math.sin(angle), -6 + 1.4 * Math.cos(angle), 0, low ? 3 : 5), low ? [2.2, 1.5, 0.75] : [6, 3.9, 1.8]);
  }
  // 圓沙發與矮桌。
  pieces.push(turned(low ? [[1.9, 0.1], [1.95, 1.4], [0.7, 1.5], [0.6, 3], [0, 3.1]] : [[1.9, 0.1], [2, 0.9], [1.9, 1.4], [0.7, 1.5], [0.6, 2.9], [0.3, 3.1], [0, 3.1]], -44.2, -5.4, 0x2f7470, low ? 7 : 16));
  pieces.push(turned(low ? [[0.1, 0.1], [0.85, 2.36], [0, 2.4]] : [[0.5, 0.1], [0.08, 0.25], [0.08, 2.3], [0.85, 2.36], [0, 2.4]], -38.4, -3.6, wood, sides), turned([[0.14, 2.4], [0.2, 2.7], [0, 2.7]], -38.2, -3.5, 0xefe6d2, low ? 4 : 12));
  // 朝西的那面牆：一整面劇照與一盞壁燈。
  const frames: BufferGeometry[] = [];
  for (const [index, [x, y, wide, high]] of ([[-1.6, 4.6, 1.5, 2], [0.5, 5, 1.3, 1.6], [-3.6, 4.9, 1.6, 1.4], [0.4, 3.3, 1.2, 1.3], [-3.5, 3.4, 1.2, 1.2], [-1.7, 7.1, 1.3, 1.1]] as const).entries()) {
    frames.push(face(x - wide / 2, x + wide / 2, y, y + high, 0.06, 0x1c120c), face(x - wide / 2 + 0.12, x + wide / 2 - 0.12, y + 0.12, y + high - 0.12, 0.08, [0xc9b894, 0x7f9a96, 0xb9855a][index % 3] ?? 0));
    frames.push(plain(cutout(oval(x, y + high * 0.42, wide * 0.18, high * 0.28, 0, 360, low ? 5 : 9).slice(1), 0.1, 0x3a2a20)));
  }
  pieces.push(...onSide(frames, x1, -5.2, -1));
  lightUp(shop, room, LAMPS, 1.4);
}

/** 右半邊：大窗、磁磚的矮牆、窗上的橫條與三扇小窗、往外伸的布旗。 */
function hall(shop: Shop): void {
  const { parts, low, options } = shop;
  const { x0, x1, sill, transom, head } = WINDOW;
  parts.enamel.push(solid(x0 - 0.2, x1 + 0.2, 0, sill - 0.2, -0.5, 0.12, OXBLOOD));
  parts.trim.push(solid(x0 - 0.3, x1 + 0.3, sill - 0.2, sill, -0.5, 0.3, CREAM), strip(x0 - 0.4, x1 + 0.4, head, head + 0.5, -0.1, 0.35, CREAM), strip(x0 - 0.4, x1 + 0.4, head + 0.5, head + 0.62, -0.1, 0.5, GOLD));
  const columns = 4;
  const xs = Array.from({ length: columns + 1 }, (_, index) => x0 + ((x1 - x0) * index) / columns);
  glazing(parts, -0.5, xs, [sill, transom, head], 0x6b4a26, 0.2, 0.34);
  lobby(shop);
  // 上面的牆：三扇細長的彩玻璃窗、一道一道的橫線、簷口。
  const power = options.lampsLit ? 0.8 : 0.3;
  for (const [index, x] of [-45.4, -41.9, -38.4].entries()) {
    parts.trim.push(solid(x - 0.75, x + 0.75, 13, 17.8, 0, 0.16, shade(CREAM, 0.92)));
    for (const [row, color] of [0xd98a34, 0xa8382a, 0x3a7f7c, 0xd9b05c].entries()) {
      parts.inside.push(lit(face(x - 0.5, x + 0.5, 13.3 + row * 1.08, 14.3 + row * 1.08, 0.2, color), power * (index === 1 ? 1 : 0.7) * (0.6 + 0.12 * row)));
    }
  }
  for (const y of low ? [12.2, 18.8] : [11.9, 12.2, 18.6, 18.9]) {
    parts.matte.push(joint(HALL.x0, HALL.x1, y, y + 0.06, 0, PAINT));
  }
  parts.trim.push(strip(HALL.x0, HALL.x1, 19.4, 19.8, 0, 0.3, CREAM));
}

// ── 整棟 ─────────────────────────────────────────────────────────────────

function build(shop: Shop): void {
  const { parts, low } = shop;
  const { x0, x1, sill, head } = WINDOW;
  parts.stucco.push(
    wall([TOWER.x0, TOWER.x1, 0, TOWER.top - 0.5], 0, PAINT, [[ENTRY.x0, ENTRY.x1, 0, ENTRY.top]], ENTRY.deep),
    wall([HALL.x0, HALL.x1, 0, HALL.top - 0.5], 0, PAINT, [[x0, x1, sill, head]], 0.6),
  );
  shell(parts, parts.stucco, { x0: TOWER.x0, x1: TOWER.x1, back: BACK, front: 0, base: 0, top: TOWER.top, deck: 21.6, color: shade(PAINT, 0.8), cap: { height: 0.5, out: 0.35, color: CREAM } });
  shell(parts, parts.stucco, { x0: HALL.x0, x1: HALL.x1, back: BACK, front: 0, base: 0, top: HALL.top, deck: 18.4, color: shade(PAINT, 0.8), cap: { height: 0.5, out: 0.3, color: CREAM } });
  // 塔樓：兩側有凹槽的壁柱、中間一片直的摺紋、頂上一階一階的飾塊。
  for (const x of [TOWER.x0, TOWER.x1 - 1.7]) {
    parts.trim.push(solid(x, x + 1.7, 0, TOWER.top + 0.6, 0, 0.5, shade(CREAM, 0.96)));
    for (const dx of low ? [] : [0.45, 0.85, 1.25]) {
      parts.matte.push(panel(x + dx - 0.07, x + dx + 0.07, 3, TOWER.top - 0.6, 0.505, shade(CREAM, 0.5)));
    }
  }
  const [from, to] = [-69.4, -51.6];
  const folds = low ? 9 : 24;
  const wide = (to - from) / folds;
  parts.stucco.push(
    polygons(
      Array.from({ length: folds }, (_, index) => {
        const [a, b] = [from + index * wide, from + (index + 1) * wide];
        const middle = (a + b) / 2;
        const at = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);
        return [
          [at(a, 14.6, 0.02), at(middle, 14.6, 0.3), at(middle, 22.6, 0.3), at(a, 22.6, 0.02)],
          [at(middle, 14.6, 0.3), at(b, 14.6, 0.02), at(b, 22.6, 0.02), at(middle, 22.6, 0.3)],
        ];
      }).flat(),
      shade(PAINT, 0.72),
    ),
  );
  parts.trim.push(
    strip(from - 0.4, to + 0.4, 22.6, 23, 0, 0.45, GOLD),
    solid(MIDDLE - 5.4, MIDDLE + 5.4, TOWER.top, TOWER.top + 0.8, -0.8, 0.45, CREAM),
    solid(MIDDLE - 3.2, MIDDLE + 3.2, TOWER.top + 0.8, TOWER.top + 1.5, -0.8, 0.5, CREAM),
  );
  marquee(shop);
  teacup(shop);
  entry(shop);
  posterCase(shop, -70.05, 3, 2.3, cupPoster(low ? 4 : 9));
  posterCase(shop, -51, 3, 2.1, treePoster(low ? 4 : 9));
  hall(shop);
  rooftop(shop, 21.6, [[-58, -26, 7]], [[-66, -13, 0.8], [-54, -38, 0.6]]);
  rooftop(shop, 18.4, [], [[-42, -14, 0.8], [-39, -28, 0.5]]);
}

const [TOWER_MASS, HALL_MASS] = [massOf(TOWER.x0, TOWER.x1, TOWER.top), massOf(HALL.x0, HALL.x1, HALL.top)];

export const THEATRE: NightBuilding = {
  build,
  // 雨棚與上面的茶杯也擋鏡頭。
  blocks: [TOWER_MASS, HALL_MASS, { x0: MIDDLE - MARQUEE.half, x1: MIDDLE + MARQUEE.half, front: 5.9, back: 0, base: 9.9, top: 18 }],
  lights: LIGHTS,
  solids: [...hollowed(TOWER_MASS, ENTRY), HALL_MASS],
};
