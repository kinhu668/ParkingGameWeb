// 日本第一批四關的草稿平面（英尺，北 = −Z），格式就是遊戲的 SitePlan；會擋車的在 ../sites/levels.mjs。
import { CURB_FLUSH_FT, type CurbPoint } from '/@repo/src/sites/curbPath.ts';
import { stripe } from '/@repo/src/sites/pieces.ts';
import type { SitePlan, StripePlan } from '/@repo/src/sites/sitePlan.ts';
import { KONBINI as K1, SAKURA as K2, SHOWA as K3, NEON as K4 } from '/@sites/levels.mjs';

const at = (x: number, z: number, radius?: number): CurbPoint => (radius === undefined ? { x, z } : { x, z, radius });
const low = (x: number, z: number): CurbPoint => ({ x, z, height: CURB_FLUSH_FT });
/** 車道開口兩側的路緣用 75 公分降下去（一塊斜的路緣石）。 */
const DIP = 2.46;
const EMPTY = { street: null, curbs: [], blocks: [], beds: [], planters: [], walks: [], ramps: [], warningTiles: [], cornerFills: [], gutters: [], inlets: [], stripes: [], marks: [], posts: [], monument: null, bollards: [], furniture: [], trees: [], lamps: [], cars: [], hedges: [], buildings: [], treeLines: [], backdrops: [], groundCover: [], raised: [] };
const SHOT = { eyeFt: [-30, 10, 30] as const, landscape: { carX: 0, carY: 0, fovDeg: 50 }, portrait: { carX: 0, carY: 0, fovDeg: 60 } };
/** 白虛線：一段 5 公尺、空 5 公尺。 */
const dashes = (line: (from: number, to: number) => readonly [number, number, number, number], from: number, to: number, on = 16.4, off = 16.4): StripePlan[] => Array.from({ length: Math.ceil((to - from) / (on + off)) }, (_, i) => from + i * (on + off)).map((a) => stripe(line(a, Math.min(a + on, to)), 'white', 0.49));
/** U 形的雙線車格：兩格中間兩條線，靠店的那一頭是半圓（草稿用一小段橫線）。 */
const doubleLines = (xs: readonly number[], near: number, head: number): StripePlan[] => xs.flatMap((x) => [stripe([x - 0.5, near, x - 0.5, head], 'white', 0.33), stripe([x + 0.5, near, x + 0.5, head], 'white', 0.33), stripe([x - 0.66, near, x + 0.66, near], 'white', 0.33)]);

// ── 5-1 富士山便利商店 ───────────────────────────────────────
const [W0, W1] = K1.WEST as [number, number], [E0, E1] = K1.EAST as [number, number], [LX0, LX1] = K1.LOT as [number, number], [SX0, SX1] = K1.STORE as [number, number];
const konbini: SitePlan = {
  ...EMPTY,
  curbs: [
    // 街邊：北側的路緣，兩個開口降到平；對面一條。
    { paint: 'plain', points: [at(-420, K1.KERB), at(W0 - DIP, K1.KERB), low(W0, K1.KERB), low(W1, K1.KERB), at(W1 + DIP, K1.KERB), at(E0 - DIP, K1.KERB), low(E0, K1.KERB), low(E1, K1.KERB), at(E1 + DIP, K1.KERB), at(420, K1.KERB)] },
    // 停車場的一圈：西開口的西側 → 西邊界 → 後院 → 店門口的走道 → 後院 → 東邊界 → 東開口的東側。
    { paint: 'plain', points: [at(W0, K1.WALK), at(W0, K1.BED, 1), at(LX0, K1.BED, 1), at(LX0, K1.YARD, 1), at(SX0, K1.YARD, 0), at(SX0, 0, 0.8), at(13.5, 0), low(16, 0), low(20.5, 0), at(22.8, 0), at(SX1, 0, 0.8), at(SX1, K1.YARD, 0), at(LX1, K1.YARD, 1), at(LX1, K1.BED, 1), at(E1, K1.BED, 1), at(E1, K1.WALK)] },
    { paint: 'plain', points: [at(E0, K1.WALK), at(E0, K1.BED, 1), at(W1, K1.BED, 1), at(W1, K1.WALK)] },
    { paint: 'plain', points: [at(420, K1.FAR), at(-420, K1.FAR)] },
  ],
  stripes: [
    ...doubleLines(K1.LINES.slice(1, -1).filter((x) => x !== 10.8 && x !== 22.3), K1.DEEP, 1.2),
    ...[K1.LINES[0]! + 0.4, K1.LINES.at(-1)! - 0.4, 10.8, 22.3].map((x) => stripe([x, K1.DEEP, x, 1.2], 'white', 0.33)),
    stripe([-420, K1.EDGE, W0 - 1, K1.EDGE], 'white', 0.49), stripe([W1 + 1, K1.EDGE, E0 - 1, K1.EDGE], 'white', 0.49), stripe([E1 + 1, K1.EDGE, 420, K1.EDGE], 'white', 0.49), stripe([-420, K1.EDGE2, 420, K1.EDGE2], 'white', 0.49),
    ...dashes((a, b) => [a, K1.MID, b, K1.MID], -418, 418),
  ],
  shadow: { minXFt: -100, maxXFt: 100, minZFt: -50, maxZFt: 82 }, resultShot: SHOT, hazeScale: 3, openHorizon: 'all',
  buildings: [{ id: 'hinodeMart' as never, x: 0, z: 0 }, { id: 'hinodeScene' as never, x: 0, z: 0 }],
  hedges: [{ line: [W1 + 2, 42.6, E0 - 2, 42.6], step: 2.1, size: 2.7 }],
};
// ── 5-2 櫻花河岸 ───────────────────────────────────────────
const sakura: SitePlan = {
  ...EMPTY,
  curbs: [{ paint: 'plain', points: [at(K2.KERB, 420), at(K2.KERB, -420)] }, { paint: 'plain', points: [at(K2.EAST, -420), at(K2.EAST, 420)] }],
  stripes: [
    ...[-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5].flatMap((i) => { const z = i * K2.BAY; return [stripe([K2.X - 3.12, z - 8.2, K2.X + 3.28, z - 8.2], 'white', 0.4)]; }),
    stripe([K2.LANE[0]!, -5.5 * K2.BAY, K2.LANE[0]!, 5.5 * K2.BAY - 16.4], 'white', 0.4), stripe([K2.X - 3.28, -5.5 * K2.BAY, K2.X - 3.28, 5.5 * K2.BAY - 16.4], 'white', 0.4),
    stripe([K2.LANE[1]!, -420, K2.LANE[1]!, 420], 'white', 0.49),
  ],
  shadow: { minXFt: -40, maxXFt: 62, minZFt: -96, maxZFt: 100 }, resultShot: SHOT, openHorizon: 'all', buildings: [{ id: 'sakuraScene' as never, x: 0, z: 0 }],
};
// ── 5-3 昭和商店街 ──────────────────────────────────────────
const showa: SitePlan = {
  ...EMPTY,
  stripes: [...[-1, 1].flatMap((s) => (s < 0 ? [stripe([-420, -7.6, -K3.SLOT - 1, -7.6], 'white', 0.4), stripe([K3.SLOT + 1, -7.6, 420, -7.6], 'white', 0.4)] : [stripe([-420, 7.6, 420, 7.6], 'white', 0.4)]))],
  shadow: { minXFt: -90, maxXFt: 100, minZFt: -34, maxZFt: 34 }, resultShot: SHOT, afterglow: true, openHorizon: 'all', hazeScale: 2, buildings: [{ id: 'showaScene' as never, x: 0, z: 0 }],
};
// ── 5-4 東京不夜街 ──────────────────────────────────────────
const [M0, M1] = K4.MOUTH as [number, number];
const neon: SitePlan = {
  ...EMPTY,
  curbs: [
    { paint: 'plain', points: [at(K4.KERB, 420), at(K4.KERB, M1 + DIP), low(K4.KERB, M1), low(K4.KERB, M0), at(K4.KERB, M0 - DIP), at(K4.KERB, -96)] },
    { paint: 'plain', points: [at(K4.EAST, -96), at(K4.EAST, 420)] },
  ],
  stripes: [
    ...(K4.LINES as number[]).map((z) => stripe([K4.BACK + 0.4, z, K4.AISLE[0]!, z], 'white', 0.33)),
    ...dashes((a, b) => [42.24, a, 42.24, b], -70, 420), ...dashes((a, b) => [63.65, a, 63.65, b], -70, 420), stripe([K4.MID, -72, K4.MID, 420], 'white', 0.66), stripe([31.6, -72, 31.6, M0 - 1], 'white', 0.49), stripe([31.6, M1 + 1, 31.6, 420], 'white', 0.49), stripe([74.3, -72, 74.3, 420], 'white', 0.49),
    stripe([31.6, -72, K4.MID - 0.4, -72], 'white', 1.5),
  ],
  shadow: { minXFt: -24, maxXFt: 96, minZFt: -80, maxZFt: 100 }, resultShot: SHOT, openHorizon: 'all',
  light: { area: [-24, -130, 96, 110], height: 40, brightness: 1.5, reflectionAt: { x: 36, z: 10 } }, buildings: [{ id: 'neonScene' as never, x: 0, z: 0 }],
};
export const DRAFTS: Record<string, SitePlan> = { konbini, sakura, showa, neon };
