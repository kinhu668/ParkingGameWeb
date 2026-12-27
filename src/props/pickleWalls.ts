// PICKLE ROCKET 的外牆：東面（朝點餐車道）四扇大玻璃窗、南面的落地窗與雙開門。
// 綠色釉面磚的牆腳、不鏽鋼的窗台、一片一片的白色琺瑯鋼板、紅色的窗框；玻璃上貼著海報與 OPEN 霓虹。
import { createRng, type Rng } from '../core/rng';
import { EAST, place, streaks, type AlleyParts } from './alleyKit';
import { neonWord, neonTube, slab } from './nightSouthKit';
import { block, only, shade, type Point } from './partShapes';
import { frameTube } from './neonTubes';
import { cladding, CREAM, GREEN, MINT, PIERS, RED, SHOP, STAINLESS, WHITE } from './pickleKit';
import { posterArt, type Dish } from './pickleFood';
import { glassDoor, glazing, hoseBib, panel, wall, type BuildingOptions, type Opening } from './storefrontKit';

/** 磁磚與鋼板後面的牆：縫的顏色。 */
const GROUT = shade(WHITE, 0.45);
/** 磁磚牆腳的頂；牆最下面一條暗的踢腳。 */
const [TILE_TOP, KICK] = [2.56, 0.34];
/** 東牆的頂：挑簷的底面。 */
const EAVE_WALL = 14.96;

/** 東面的窗，從南到北（x 是離南牆多遠）。 */
export const EAST_WINDOWS: readonly Opening[] = PIERS.slice(0, -1).map((pier) => [pier + 1.2, pier + 12.2, SHOP.sill, SHOP.head] as const);

/** 牆腳的綠磁磚：一塊 11 × 5 英寸。 */
function tiles(side: AlleyParts, x0: number, x1: number, top: number, low: boolean, rng: Rng): void {
  const across = Math.max(1, Math.round((x1 - x0) / (low ? 3.6 : 0.92)));
  side.enamel.push(cladding([x0, x1, KICK, top], 0, [across, low ? 1 : Math.round((top - KICK) / 0.44)], GREEN, low ? 0.04 : 0.1, rng));
  side.stone.push(slab(x0, x1, 0, KICK, 0, 0.08, 0x57544e));
}

/** 玻璃裡面貼的海報：紙背著店裡的光，比店裡暗一截。 */
function windowPoster(side: AlleyParts, x: number, y: number, colors: readonly [number, number], picture: Dish, options: BuildingOptions): void {
  side.inside.push(...posterArt(picture, colors, x, y, -0.5, 2.1, options.lampsLit ? 0.6 : 0.42, options.detail === 'low'));
}

/** 窗上的霓虹字：外面一圈框。中心在 x、字底在 y。 */
function windowNeon(side: AlleyParts, text: string, x: number, y: number, z: number, height: number, options: BuildingOptions): void {
  const [half, pad] = [text.length * height * 0.43, height * 0.45];
  const { points } = frameTube(x - half, x + half, y - pad, y + height + pad, height * 0.45, options.detail);
  side.inside.push(...neonWord(text, x, y, z, height, 'red', options, 0.24), neonTube(points.map(([px, py]): Point => [px, py, z]), height * 0.032, 'green', options, true));
}

/** 東面：x 從南牆往北量，朝 +Z。 */
function eastFront(side: AlleyParts, open: string, options: BuildingOptions): void {
  const low = options.detail === 'low';
  const rng = createRng(0xea57);
  const length = SHOP.south - SHOP.north;
  side.trim.push(wall([0, length, 0, EAVE_WALL], 0, GROUT, EAST_WINDOWS, 0.62));
  tiles(side, 0, length, TILE_TOP, low, rng);
  side.steel.push(slab(-0.05, length, TILE_TOP, TILE_TOP + 0.16, 0, 0.17, STAINLESS));
  side.trim.push(slab(0, length, SHOP.head, SHOP.head + 0.2, 0, 0.13, RED));
  // 琺瑯鋼板：窗與窗之間三片，窗上面到挑簷兩排。
  const edges = [0, ...EAST_WINDOWS.flatMap(([x0, x1]) => [x0, x1]), length];
  for (let index = 0; index < edges.length; index += 2) {
    side.enamel.push(cladding([edges[index] ?? 0, edges[index + 1] ?? 0, TILE_TOP + 0.2, SHOP.head], 0, [1, low ? 1 : 3], WHITE, 0.05, rng));
  }
  side.enamel.push(cladding([0, length, SHOP.head + 0.24, EAVE_WALL], 0, [low ? 7 : 20, low ? 1 : 2], WHITE, 0.05, rng));
  for (const [x0, x1, sill, head] of EAST_WINDOWS) {
    glazing(side, -0.3, [x0 + 0.12, (x0 + x1) / 2, x1 - 0.12], [sill + 0.1, head - 0.1], RED, 0.24, 0.46);
  }
  const [near, second, third] = EAST_WINDOWS as readonly [Opening, Opening, Opening, Opening];
  windowNeon(side, open, second[0] + 2.75, 7.6, -0.46, 1.15, options);
  windowPoster(side, near[1] - 1.7, 4.7, [CREAM, RED], 'burger', options);
  windowPoster(side, third[0] + 1.75, 4.7, [MINT, GREEN], 'strawberry', options);
  hoseBib(side, 28.6, 0.06);
  // 磁磚上濺起來的泥水、窗台兩端流下來的痕跡。
  const streak = streaks(options.detail);
  side.stains.push(streak(length / 2, length, 0.95, low ? 14 : 46, 0.8, 0.1, 0x511), ...EAST_WINDOWS.flatMap(([x0, x1], index) => [streak(x0, 0.7, TILE_TOP, 3, 1.3, 0.1, 0x520 + index), streak(x1, 0.7, TILE_TOP, 3, 1.3, 0.1, 0x530 + index)]));
}

/** 南面：門在中間，兩邊是落地窗。 */
function southFront(side: AlleyParts, options: BuildingOptions): void {
  const low = options.detail === 'low';
  const rng = createRng(0x50f7);
  const [door, glassFrom, glassTo, base, transom] = [2.75, 3.4, 16, 0.55, 7.8];
  const openings: Opening[] = [[-glassTo, -glassFrom, base, SHOP.head], [-door, door, 0, SHOP.head], [glassFrom, glassTo, base, SHOP.head]];
  side.trim.push(wall([SHOP.west, SHOP.east, 0, SHOP.head], 0, GROUT, openings, 0.62));
  for (const [x0, x1] of [[SHOP.west, -glassTo], [glassTo, SHOP.east]] as const) {
    tiles(side, x0, x1, TILE_TOP, low, rng);
    side.enamel.push(cladding([x0, x1, TILE_TOP, SHOP.head], 0, [1, low ? 1 : 3], WHITE, 0.05, rng));
  }
  for (const [x0, x1] of [[-glassFrom, -door], [door, glassFrom]] as const) {
    side.enamel.push(cladding([x0, x1, 0, SHOP.head], 0, [1, 1], WHITE, 0.05, rng));
  }
  for (const [x0, x1] of openings.filter((_, index) => index !== 1)) {
    side.enamel.push(cladding([x0, x1, 0.04, base], 0, [low ? 3 : 14, 1], GREEN, 0.1, rng));
    side.steel.push(slab(x0, x1, base, base + 0.1, -0.2, 0.12, STAINLESS));
    glazing(side, -0.3, [x0 + 0.12, x0 + (x1 - x0) / 3, x1 - (x1 - x0) / 3, x1 - 0.12], [base + 0.1, transom, SHOP.head - 0.1], RED, 0.24, 0.46);
  }
  // 雙開門：紅框、上面一片氣窗、門口的踏墊。
  glassDoor(side, -door + 0.1, -0.02, transom, -0.3, RED, -0.42);
  glassDoor(side, 0.02, door - 0.1, transom, -0.3, RED, 0.42);
  glazing(side, -0.3, [-door + 0.1, door - 0.1], [transom + 0.12, SHOP.head - 0.1], RED, 0.24, 0.46);
  side.matte.push(only(block(-2.3, 2.3, 0, 0.05, 0.5, 3.6, 0x24292a), 'up', 'front', 'left', 'right'));
  windowPoster(side, -14, 3.4, [CREAM, GREEN], 'hotDog', options);
  windowPoster(side, 14, 3.4, [CREAM, RED], 'fries', options);
  windowPoster(side, 5.4, 3.4, [MINT, RED], 'vanilla', options);
  side.trim.push(panel(1.5, 2.3, 4.4, 5.1, -0.26, 0xe8e2d2), panel(1.6, 2.2, 4.82, 5, -0.24, RED));
}

export function walls(parts: AlleyParts, open: string, options: BuildingOptions): void {
  place(parts, EAST, SHOP.east, 0, (side) => eastFront(side, open, options));
  place(parts, 0, 0, SHOP.south, (side) => southFront(side, options));
  // 兩個轉角：東南與西南的收邊。
  for (const x of [SHOP.west, SHOP.east]) {
    parts.trim.push(only(block(x - 0.1, x + 0.1, 0, SHOP.beam, -0.1, 0.1, WHITE), 'front', 'left', 'right', 'back'));
  }
}
