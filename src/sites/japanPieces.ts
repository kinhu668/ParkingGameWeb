// 日本的街常用的幾樣：降下去的路緣、白虛線、U 形的雙線車格、斑馬線。尺寸的出處在 docs/web-japan-plan.md §4。
// 單位是英尺，不 import three。
import { CURB_BACK_FT, type CurbRun, type CurvedLinePlan, type LineFt, type RectFt, type StripePlan, type WalkPlan } from './sitePlan';
import { CURB_FLUSH_FT, CURB_HEIGHT_FT, type CurbPoint } from './curbPath';
import { at, stripe } from './pieces';

/** 車道開口兩側的路緣用一塊 75 公分的斜路緣石降下去。 */
export const DIP_FT = 2.46;
/** 街上的線寬 15 公分。 */
export const ROAD_LINE_FT = 0.49;
/** 虛線一段 5 公尺、空 5 公尺。 */
const DASH_FT = 16.4;
/** 斑馬線一條 45 公分、空 45 公分。 */
const ZEBRA_FT = 1.48;
/** 側溝的水泥蓋一塊 60 公分。 */
export const LID_FT = 1.97;
/** 離基地這麼遠的路緣不畫接縫。 */
const NEAR_FT = 160;

/** 降到與地面齊平的路緣。遊戲的地面是平的，真的還有 5 公分的高低差，沒有做。 */
export const low = (x: number, z: number): CurbPoint => ({ x, z, height: CURB_FLUSH_FT });

/** 一整條街的路緣，頭尾在 ±420：中間那一段的點照給的，兩頭接上看不清接縫的遠段。沿 x（東西向）或沿 z。 */
export function streetCurb(axis: 'x' | 'z', fixed: number, from: 1 | -1, gutterFt: number, between: readonly CurbPoint[] = []): CurbRun[] {
  const point = (along: number): CurbPoint => (axis === 'x' ? at(along, fixed) : at(fixed, along));
  return [
    { paint: 'plain', gutterFt, far: true, points: [point(from * 420), point(from * NEAR_FT)] },
    { paint: 'plain', gutterFt, points: [point(from * NEAR_FT), ...between, point(-from * NEAR_FT)] },
    { paint: 'plain', gutterFt, far: true, points: [point(-from * NEAR_FT), point(-from * 420)] },
  ];
}

type Span = readonly [from: number, to: number];

/** 一塊斜的人行道：along 沿著路緣、across 橫過人行道，heightAt 給四個角的高度。axis 是路緣的方向。 */
function sloped(axis: 'x' | 'z', [a0, a1]: Span, across: Span, heightAt: (along: number, across: number) => number, color?: number): WalkPlan {
  const [c0, c1] = [Math.min(...across), Math.max(...across)];
  const rect: RectFt = axis === 'x' ? [a0, c0, a1, c1] : [c0, a0, c1, a1];
  const at = (x: number, z: number): number => (axis === 'x' ? heightAt(x, z) : heightAt(z, x));
  const [x0, z0, x1, z1] = rect;
  return { rect, heights: [at(x0, z0), at(x1, z0), at(x0, z1), at(x1, z1)], ...(color === undefined ? {} : { color }) };
}

/** 路緣降下去的地方（m0 到 m1，兩旁各 DIP_FT 一塊斜的）人行道降了幾成。 */
const lowered = (along: number, [m0, m1]: Span): number => Math.min(1, Math.max(0, 1 - Math.max(m0 - along, along - m1) / DIP_FT));
const DROP_FT = CURB_HEIGHT_FT - CURB_FLUSH_FT;

/** 車道開口兩旁的人行道：整個寬度都往開口斜下去。back 是人行道的後緣，curb 是路緣。 */
export function mouthWings(axis: 'x' | 'z', mouth: Span, back: number, curb: number, color?: number): WalkPlan[] {
  const across = [back, curb + Math.sign(back - curb) * CURB_BACK_FT] as const;
  const wing = (from: number, to: number): WalkPlan => sloped(axis, [from, to], across, (along) => CURB_HEIGHT_FT - DROP_FT * lowered(along, mouth), color);
  return [wing(mouth[0] - DIP_FT, mouth[0]), wing(mouth[1], mouth[1] + DIP_FT)];
}

/** 斑馬線前面，人行道往路緣斜下去多寬。 */
const LANDING_FT = 3.6;

/** 斑馬線前面的人行道：後半是平的，前半往路緣斜下去，兩旁跟著斜的路緣收回來。 */
export function crossingLanding(axis: 'x' | 'z', crossing: Span, back: number, curb: number, color: number): WalkPlan[] {
  const inward = Math.sign(back - curb);
  const [foot, top] = [curb + inward * CURB_BACK_FT, curb + inward * (CURB_BACK_FT + LANDING_FT)];
  const [from, to] = [crossing[0] - DIP_FT, crossing[1] + DIP_FT];
  const heightAt = (along: number, across: number): number => CURB_HEIGHT_FT - (across === foot ? DROP_FT * lowered(along, crossing) : 0);
  const [near, far] = [Math.min(top, back), Math.max(top, back)];
  return [
    { rect: axis === 'x' ? [from, near, to, far] : [near, from, far, to], color },
    ...([[from, crossing[0]], crossing, [crossing[1], to]] as const).map((span) => sloped(axis, span, [foot, top], heightAt, color)),
  ];
}

/** 白虛線：line 把沿路的兩個位置換成一段線。 */
export function dashes(line: (from: number, to: number) => LineFt, from: number, to: number): StripePlan[] {
  const count = Math.ceil((to - from) / (2 * DASH_FT));
  return Array.from({ length: count }, (_, index) => {
    const start = from + index * 2 * DASH_FT;
    return stripe(line(start, Math.min(start + DASH_FT, to)), 'white', ROAD_LINE_FT);
  });
}

/** 斑馬線：每一條都順著車行的方向；axis 是人走的方向。 */
export function zebra(axis: 'x' | 'z', [x0, z0, x1, z1]: RectFt): StripePlan[] {
  const [from, to] = axis === 'x' ? [x0, x1] : [z0, z1];
  const count = Math.floor((to - from) / (2 * ZEBRA_FT));
  const first = (from + to) / 2 - (count - 1) * ZEBRA_FT;
  return Array.from({ length: count }, (_, index) => {
    const at = first + index * 2 * ZEBRA_FT;
    return stripe(axis === 'x' ? [at, z0, at, z1] : [x0, at, x1, at], 'white', ZEBRA_FT);
  });
}

/** 兩格中間的雙線，靠走道的那一頭彎成半圓（U 形線）。 */
export const uLine = (x: number, near: number, head: number): CurvedLinePlan => ({
  points: [at(x - 0.5, head), at(x - 0.5, near, 0.5), at(x + 0.5, near, 0.5), at(x + 0.5, head)],
  width: 0.33,
  color: 'white',
});
