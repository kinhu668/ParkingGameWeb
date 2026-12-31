// 第二批三關的草稿平面（遊戲的 SitePlan 格式，英尺）；會擋車的在 ../sites/levels.mjs。
import { CURB_FLUSH_FT, type CurbPoint } from '/@repo/src/sites/curbPath.ts';
import { stripe } from '/@repo/src/sites/pieces.ts';
import type { SitePlan, StripePlan } from '/@repo/src/sites/sitePlan.ts';
import { ONSEN as K5, PA as K7, TOWER as K6 } from '/@sites/levels.mjs';
export const K = 1 / 0.3048;
export const at = (x: number, z: number, radius?: number): CurbPoint => (radius === undefined ? { x: x * K, z: z * K } : { x: x * K, z: z * K, radius: radius * K });
export const low = (x: number, z: number): CurbPoint => ({ x: x * K, z: z * K, height: CURB_FLUSH_FT });
/** 一條線（公尺），寬也是公尺。 */
export const line = (x0: number, z0: number, x1: number, z1: number, wide = 0.15, color: StripePlan['color'] = 'white'): StripePlan => stripe([x0 * K, z0 * K, x1 * K, z1 * K], color, wide * K);
export const EMPTY = { street: null, curbs: [], blocks: [], beds: [], planters: [], walks: [], ramps: [], warningTiles: [], cornerFills: [], gutters: [], inlets: [], stripes: [], marks: [], posts: [], monument: null, bollards: [], furniture: [], trees: [], lamps: [], cars: [], hedges: [], buildings: [], treeLines: [], backdrops: [], groundCover: [], raised: [] };
export const SHOT = { eyeFt: [-30, 10, 30] as const, landscape: { carX: 0, carY: 0, fovDeg: 50 }, portrait: { carX: 0, carY: 0, fovDeg: 60 } };
export const rect = (x0: number, z0: number, x1: number, z1: number): [number, number, number, number] => [x0 * K, z0 * K, x1 * K, z1 * K];
// ── 5-7 深夜休息站 ──────────────────────────────────────────
const [sx, cz] = [Math.sin(Math.PI / 3) * 2.5, Math.cos(Math.PI / 3) * 2.5];
/** 斜車格的線：11 條；side −1 = 西排（車頭朝東北）、1 = 東排（車頭朝西北）。 */
const rows = [-1, 1].flatMap((s) => Array.from({ length: 11 }, (_, i) => { const z = (4.5 - i) * K7.PITCH, x = s * K7.X; return line(x + s * sx, z + cz, x - s * sx, z - cz, 0.15); }));
const pa: SitePlan = {
  ...EMPTY, japan: '東湾',
  curbs: [{ paint: 'plain', points: [at(60, -26), at(-60, -26)].reverse() }],
  stripes: [...rows, ...[-1, 1].map((s) => line(s * 10.3, -15, s * 10.3, 15, 0.15)), ...[-1, 1].flatMap((s) => Array.from({ length: 11 }, (_, i) => line(s * 10.3, -13.75 + i * 2.75, s * 15.3, -13.75 + i * 2.75, 0.15)))],
  marks: [{ kind: 'arrow', x: 0, z: 14 * K, headingDeg: 0 }, { kind: 'arrow', x: 0, z: -8.5 * K, headingDeg: 0 }],
  spotOutlined: true,
  cars: [[12.8, 11, 270, 'midsize', 0.3], [12.8, 5.5, 270, 'keiwagon', 0.6], [12.8, -2.75, 270, 'hatchback', 0.2], [12.8, -8.25, 270, 'minivan', 0.8], [-12.8, 8.25, 90, 'hatchback', 0.7], [-12.8, 0, 90, 'crossover', 0.1], [-12.8, -5.5, 90, 'keiwagon', 0.4]].map(([x, z, headingDeg, model, variant]) => ({ x: (x as number) * K, z: (z as number) * K, headingDeg: headingDeg as number, model: model as never, variant: variant as number })),
  shadow: { minXFt: -60, maxXFt: 60, minZFt: -105, maxZFt: 90 }, resultShot: SHOT, openHorizon: 'all', hazeScale: 2.4,
  light: { area: rect(-30, -33, 30, 30), height: 42, brightness: 1.2, reflectionAt: { x: 0, z: 10 } }, buildings: [{ id: 'paScene' as never, x: 0, z: 0 }],
};
// ── 5-5 雪夜溫泉街 ──────────────────────────────────────────
const onsen: SitePlan = {
  ...EMPTY, japan: '雪代', spotOutlined: true, river: { x0: 0, x1: K5.EAST * K, dropFt: 7 },
  shadow: { minXFt: -40, maxXFt: 90, minZFt: -70, maxZFt: 100 }, resultShot: SHOT, openHorizon: 'all', hazeScale: 1.6,
  light: { area: rect(-8, -16, 23, 34), height: 34, brightness: 1.5, reflectionAt: { x: 17 * K, z: 1 * K } }, buildings: [{ id: 'onsenScene' as never, x: 0, z: 0 }],
};
// ── 5-6 機械停車塔 ──────────────────────────────────────────
const [E, F] = [K6.DOOR + K6.FORE, K6.DOOR + K6.FORE + K6.ROAD];
const tower: SitePlan = {
  ...EMPTY, japan: '汐見', spotOutlined: true, stripes: [line(E + 0.75, -60, E + 0.75, -K6.NOTCH, 0.15), line(E + 0.75, K6.NOTCH, E + 0.75, 60, 0.15), line(F - 0.75, -60, F - 0.75, 60, 0.15)],
  marks: [{ kind: 'arrow', x: ((E + F) / 2) * K, z: 13 * K, headingDeg: 0 }, { kind: 'arrow', x: ((E + F) / 2) * K, z: -14 * K, headingDeg: 0 }],
  shadow: { minXFt: -30, maxXFt: 60, minZFt: -60, maxZFt: 90 }, resultShot: SHOT, openHorizon: 'all', hazeScale: 2.5, shade: { sky: 0.7, fill: { skyColor: 0xe2eaf2, groundColor: 0xa89c8a, intensity: 3.6 } }, buildings: [{ id: 'towerScene' as never, x: 0, z: 0 }],
};
export const DRAFTS: Record<string, SitePlan> = { pa, onsen, tower };
