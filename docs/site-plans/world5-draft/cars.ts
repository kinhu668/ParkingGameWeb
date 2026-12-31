// 日本當地車的草模（真實尺寸，造型從簡；真的蓋的時候整台重做）。單位：車殼用公尺，方塊用英尺。
import { Vector3, type BufferGeometry } from 'three';
import { box, merged } from '/@repo/src/vehicle/carFittings.ts';
import { assembleCarModel, bothSides, createDoorMirrors, createRoundPatch, createShellArchLips, type PlateMounts } from '/@repo/src/vehicle/carModelKit.ts';
import { createBand, createSeam, onDeck, onFlank, onWrap } from '/@repo/src/vehicle/carPanels.ts';
import { createCarShell, type Knots } from '/@repo/src/vehicle/carShell.ts';
import { block, only, polygons, prism } from '/@repo/src/props/partShapes.ts';
import { CAR_MODEL_DIMS_FT, carModelDimsM } from '/@repo/src/vehicle/carModels.ts';
import { JP_CARS } from './carSizes.ts';
const FT = 0.3048;
type Piece = [string, BufferGeometry];
interface Boxy { id: string; half: number; clear: number; wheel: { radiusM: number; widthM: number; rimRadiusM: number }; rim: number; cowl: number; header: number; belt: Knots; roof: number; hood: number; nose: number; tail: number; square: number; tumble: number; pillars: number[]; sill: number; top: number; end: number; lamp: [number, number, number, number]; grille: [number, number, number, string]; rear: [number, number, number, number]; glassBack: [number, number, number]; doors: number[]; hatch: boolean }
/** 一體成形的車（廂型 kei、計程車、廂型車、泡泡車）：車殼放樣＋窗、燈、門縫。 */
function shellCar(c: Boxy) {
  return (detail: 'low' | 'high'): unknown => {
    const D = carModelDimsM(c.id as never), F = -D.lengthM / 2, R = D.lengthM / 2, fine = detail === 'high', n = (k: number): number => (fine ? k : Math.ceil(k / 2)), crown = 0.03;
    const roofY = D.heightM - crown, tailEnd = R - 0.02 - c.tail;
    const roof: Knots = c.hatch ? [[c.cowl, c.belt.find(([z]) => z >= c.cowl)![1]], [c.header - 0.12, roofY - 0.09], [c.header, roofY - 0.02], [c.header + 0.35, roofY], [R - 0.5, roofY], [R, roofY - 0.03]] : [[c.cowl, c.belt.find(([z]) => z >= c.cowl)![1]], [c.header - 0.12, roofY - 0.09], [c.header, roofY - 0.02], [c.header + 0.4, roofY], [c.end - 0.1, roofY - 0.05], [c.end + 0.42, c.belt.at(-1)![1]]];
    const shell = createCarShell({
      lengthM: D.lengthM, wheelbaseM: D.wheelbaseM, axleShiftM: (D.axlesZM[0] + D.axlesZM[1]) / 2, wheelRadiusM: c.wheel.radiusM, archGapM: 0.03, clearanceM: c.clear, halfWidth: [[F + 0.02 + c.nose, c.half - 0.012], [-D.wheelbaseM / 2, c.half], [D.wheelbaseM / 2, c.half], [tailEnd, c.half - 0.008]], flare: [[F, 0]], tuckM: 0.02,
      belt: c.belt, crownM: crown, shoulderInsetM: 0.05, shoulderRoundM: 0.045, leanM: 0.006, hoodSoftness: 0.9,
      cabin: { roof, headerZM: c.header, rearHeaderZM: c.hatch ? R : c.end, pillarsZM: [], pillarHalfWidthM: 0, tumblehomeM: c.tumble, roofRailM: 0.06 },
      nose: { insetM: 0.02, depthM: c.nose, exponent: c.square, leanTopM: 0.05, leanBottomM: 0.03, squashTop: 0.18, squashBottom: 0.1 }, tail: { insetM: 0.02, depthM: c.tail, exponent: c.square + 0.6, leanTopM: 0.03, leanBottomM: 0.02, squashTop: 0.06, squashBottom: 0.08 },
    } as never, detail);
    const nose = onWrap(shell, true), tail = onWrap(shell, false), flank = onFlank(shell), deck = onDeck(shell), out: Piece[] = [], add = (k: string, ...g: BufferGeometry[]): void => { out.push(...g.map((q): Piece => [k, q])); };
    // 側窗：一整條黑的窗框，中間隔著柱子的玻璃。
    const zs = [c.cowl + 0.12, ...c.pillars, c.end], sill = (z: number): number => c.belt.reduce((y, [bz, by], i, a) => { const q = a[i + 1]; return q && z >= bz && z <= q[0] ? by + ((q[1] - by) * (z - bz)) / (q[0] - bz) : z > bz ? by : y; }, c.belt[0]![1]) + c.sill;
    const topAt = (z: number): number => (z < c.header ? sill(c.cowl) + (c.top - sill(c.cowl)) * Math.min(1, (z - c.cowl) / (c.header - c.cowl)) : c.top);
    zs.slice(1).forEach((b, i) => { const a = zs[i]!, p = 0.035, lo: Knots = [[a + p, sill(a)], [b - p, sill(b)]], hi: Knots = [[Math.max(a + p, i === 0 ? c.header + 0.02 : a + p), c.top], [b - p, c.top]]; add('trim', bothSides(createBand(flank, [[a, sill(a) - 0.02], [b, sill(b) - 0.02]], [[i === 0 ? c.header - 0.03 : a, c.top + 0.02], [b, c.top + 0.02]], 0.003, n(12), 2))); add('glass', bothSides(createBand(flank, lo, hi, 0.007, n(12), 2))); void topAt; });
    for (const z of c.doors) add('trim', bothSides(createSeam(flank, [[z, sill(z) - 0.02], [z, c.clear + 0.1]])));
    // 車頭：燈、水箱罩、下進氣口；車尾：燈、玻璃、下保險桿。
    const [l0, l1, y0, y1] = c.lamp; add('trim', bothSides(createBand(nose, [[l0 - 0.02, y0 - 0.015], [l1 + 0.02, y0 - 0.015]], [[l0 - 0.02, y1 + 0.015], [l1 + 0.02, y1 + 0.015]], 0.006, n(12), 2))); add('headlight', bothSides(createBand(nose, [[l0, y0], [l1, y0]], [[l0, y1], [l1, y1]], 0.014, n(12), 2)));
    const [g, g0, g1, gk] = c.grille; if (g > 0) add(gk, createBand(nose, [[-g, g0], [g, g0]], [[-g, g1], [g, g1]], 0.008, n(16), 2)); add('trim', createBand(nose, [[-c.half * 0.8, c.clear + 0.05], [c.half * 0.8, c.clear + 0.05]], [[-c.half * 0.72, c.clear + 0.17], [c.half * 0.72, c.clear + 0.17]], 0.006, n(16)));
    const [t0, t1, r0, r1] = c.rear; add('taillight', bothSides(createBand(tail, [[t0, r0], [t1, r0]], [[t0, r1], [t1, r1]], 0.014, n(8), 3))); add('reverseLight', bothSides(createBand(tail, [[t0, r0 - 0.05], [t1, r0 - 0.05]], [[t0, r0 - 0.01], [t1, r0 - 0.01]], 0.012, n(6))));
    const [gw, b0, b1] = c.glassBack; if (gw > 0) { add('trim', createBand(tail, [[-gw - 0.03, b0 - 0.03], [gw + 0.03, b0 - 0.03]], [[-gw, b1 + 0.03], [gw, b1 + 0.03]], 0.004, n(14), 3)); add('glass', createBand(tail, [[-gw, b0], [gw, b0]], [[-gw + 0.02, b1], [gw - 0.02, b1]], 0.01, n(14), 3)); }
    add('trim', createBand(tail, [[-c.half, c.clear + 0.04], [c.half, c.clear + 0.04]], [[-c.half, c.clear + 0.13], [c.half, c.clear + 0.13]], 0.01, n(16)));
    if (!c.hatch || c.cowl > F + 0.5) add('trim', createBand(deck, [[-c.half * 0.8, c.cowl - 0.03], [c.half * 0.8, c.cowl - 0.03]], [[-c.half * 0.8, c.cowl + 0.04], [c.half * 0.8, c.cowl + 0.04]], 0.004, n(10)));
    add('paint', createShellArchLips(shell, c.wheel, 0.004, 0.012, detail)); const m = createDoorMirrors(D, sill(c.cowl + 0.2) + 0.1, c.cowl + 0.2); add('paint', m.shells); add('trim', m.backs);
    const py = c.clear + 0.24, plates: PlateMounts = { front: { yM: py, zM: F + 0.001 }, rear: { yM: c.hatch ? py + 0.3 : py + 0.12, zM: shell.endZM(false, 0, c.hatch ? py + 0.3 : py + 0.12) + 0.012 } }; add('trim', box([0.34, 0.17, 0.03], [0, py, F + 0.022]));
    if (EXTRA[c.id]) add2(out, EXTRA[c.id]!(D, shell));
    const x = c.half - 0.012 - c.wheel.widthM / 2; return assembleCarModel(detail, D, shell, out as never, c.wheel, [x, x], { spokes: c.rim, spokeWidth: 0.8, color: 0xa7abb0 }, plates);
  };
}
const add2 = (out: Piece[], more: Piece[]): void => { out.push(...more); };
const inFt = (g: BufferGeometry): BufferGeometry => g.scale(FT, FT, FT);
const EXTRA: Record<string, (D: { heightM: number; lengthM: number }, shell: { topPoint: (z: number, x: number) => [number, number, number] }) => Piece[]> = {
  // 計程車：車頂的燈；廂型 kei 與廂型車沒有。
  jptaxi: (_, shell) => { const [, y] = shell.topPoint(-0.25, 0); return [['headlight', inFt(prism([[-0.75, -0.3], [0.75, -0.3], [0.75, 0.3], [-0.75, 0.3]], 0, 0.42, 0xffffff)).deleteAttribute('color').translate(0, y - 0.004, -0.25)]]; },
};
/** 平頭的車（kei 貨車、宅配的箱型貨車、三輪車）：用方塊拼。單位英尺，車頭朝 −Z。 */
const V = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);
function cabCar(id: string, o: { half: number; cab: number; top: number; hood: number; screen: number; lean: number; clear: number; wheel: { radiusM: number; widthM: number; rimRadiusM: number }; bed?: [number, number]; cargo?: (half: number, back: number, cabBack: number) => Piece[]; single?: boolean }) {
  return (detail: 'low' | 'high'): unknown => {
    const D = CAR_MODEL_DIMS_FT[id as never] as { lengthFt: number; widthFt: number; heightFt: number }, F = -D.lengthFt / 2, B = D.lengthFt / 2, h = o.half, out: Piece[] = [], add = (k: string, ...g: BufferGeometry[]): void => { out.push(...g.map((q): Piece => [k, inFt(q)])); }, c = F + o.cab, t = h - 0.22, y0 = o.clear, s = o.screen, L = o.lean, e = 0.12;
    // 駕駛室：前臉下半直、上半的擋風玻璃往後斜，車頂四邊收一點。
    const cab = [[V(-h, y0, F + e), V(h, y0, F + e), V(h, s, F + e), V(-h, s, F + e)], [V(-h, s, F + e), V(h, s, F + e), V(t, o.top - 0.15, F + L), V(-t, o.top - 0.15, F + L)], [V(-t, o.top - 0.15, F + L), V(t, o.top - 0.15, F + L), V(t - 0.15, o.top, F + L + 0.35), V(-t + 0.15, o.top, F + L + 0.35)], [V(-t + 0.15, o.top, F + L + 0.35), V(t - 0.15, o.top, F + L + 0.35), V(t - 0.15, o.top, c - 0.2), V(-t + 0.15, o.top, c - 0.2)], [V(-t, o.top - 0.15, c), V(t, o.top - 0.15, c), V(h, s, c), V(-h, s, c)], [V(-h, s, c), V(h, s, c), V(h, y0, c), V(-h, y0, c)], [V(-t + 0.15, o.top, c - 0.2), V(t - 0.15, o.top, c - 0.2), V(t, o.top - 0.15, c), V(-t, o.top - 0.15, c)]];
    for (const k of [-1, 1]) cab.push([V(k * h, y0, F + e), V(k * h, y0, c), V(k * h, s, c), V(k * h, s, F + e)], [V(k * h, s, F + e), V(k * h, s, c), V(k * t, o.top - 0.15, c), V(k * t, o.top - 0.15, F + L)], [V(k * t, o.top - 0.15, F + L), V(k * t, o.top - 0.15, c), V(k * (t - 0.15), o.top, c - 0.2), V(k * (t - 0.15), o.top, F + L + 0.35)]);
    add('paint', polygons(cab, 0xffffff, V(0, (y0 + o.top) / 2, (F + c) / 2)));
    const mix = (a: Vector3, b: Vector3, u: number): Vector3 => a.clone().lerp(b, u), quad = (a: Vector3, b: Vector3, d: Vector3, f: Vector3, m: number, out_: Vector3): BufferGeometry => { const q = (u: number, v: number): Vector3 => mix(mix(a, b, u), mix(f, d, u), v).addScaledVector(out_, 0.03); return polygons([[q(m, m * 1.4), q(1 - m, m * 1.4), q(1 - m, 1 - m), q(m, 1 - m)]], 0xffffff, V(0, 0, (F + c) / 2).setY(1)); };
    add('glass', quad(V(-h, s, F + e), V(h, s, F + e), V(t, o.top - 0.15, F + L), V(-t, o.top - 0.15, F + L), 0.05, V(0, 0.3, -1)), quad(V(-h, s, c), V(h, s, c), V(t, o.top - 0.15, c), V(-t, o.top - 0.15, c), 0.12, V(0, 0, 1)));
    for (const k of [-1, 1]) add('glass', quad(V(k * h, s, F + e + 0.35), V(k * h, s, c), V(k * t, o.top - 0.15, c), V(k * t, o.top - 0.15, F + L + 0.1), 0.09, V(k, 0.1, 0)));
    for (const k of [-1, 1]) { add('headlight', only(block(k * (h - 0.95) - 0.42, k * (h - 0.95) + 0.42, s - 1.35, s - 0.75, F + e - 0.05, F + e + 0.1, 0xffffff), 'back', 'up', 'left', 'right')); add('indicator', block(k * (h - 0.2) - 0.13, k * (h - 0.2) + 0.13, s - 1.3, s - 0.8, F + e - 0.04, F + e + 0.1, 0xffffff)); add('taillight', block(k * (h - 0.45) - 0.35, k * (h - 0.45) + 0.35, y0 + 0.35, y0 + 0.75, B - 0.14, B - 0.02, 0xffffff)); add('trim', block(k * (D.widthFt / 2 - 0.16) - 0.16, k * (D.widthFt / 2 - 0.16) + 0.16, s + 0.35, s + 1.05, F + L - 0.1, F + L + 0.12, 0x222222), block(k * (h - 0.05) - 0.08, k * (h - 0.05) + 0.2 * k * 0 + 0.08, s + 0.6, s + 0.68, F + L, F + L + 0.1, 0x222222)); }
    add('trim', block(-h, h, y0 - 0.02, y0 + 0.55, F, F + e + 0.05, 0x333333), block(-h + 0.3, h - 0.3, y0 - 0.1, y0 + 0.35, c, B - 0.15, 0x2a2a2a), block(-h, h, y0 + 0.25, y0 + 0.45, B - 0.12, B, 0x2a2a2a));
    // 門縫。
    for (const k of [-1, 1]) add('trim', polygons([[V(k * (h + 0.012), y0 + 0.3, c - 0.35), V(k * (h + 0.012), y0 + 0.3, c - 0.31), V(k * (h + 0.012), s, c - 0.31), V(k * (h + 0.012), s, c - 0.35)]], 0, V(0, 1, 0)));
    if (o.bed) { const [z0, side] = o.bed; const f = y0 + 1.0; add('paint', block(-h, h, f, f + 0.18, c + z0, B - 0.1, 0xffffff)); for (const k of [-1, 1]) add('paint', block(k * h - 0.09, k * h + 0.09, f, f + side, c + z0, B - 0.1, 0xffffff)); add('paint', block(-h, h, f, f + side, B - 0.22, B - 0.06, 0xffffff), block(-h, h, f, f + side + 1.3, c + z0 - 0.05, c + z0 + 0.1, 0xffffff)); }
    if (o.cargo) out.push(...o.cargo(h, B, c).map(([k, g]): Piece => [k, inFt(g)]));
    const DM = carModelDimsM(id as never), x = h * FT - 0.02 - o.wheel.widthM / 2; const parts = assembleCarModel(detail, DM, { geometries: new Map() } as never, out as never, o.wheel, [o.single ? 0.0 : x, x], { spokes: 8, spokeWidth: 0.7, color: 0xb4b7ba }, { front: { yM: (y0 + 0.28) * FT, zM: (F - 0.02) * FT }, rear: { yM: (y0 + 0.75) * FT, zM: (B + 0.01) * FT } }); return parts;
  };
}
const KW = { radiusM: 0.27, widthM: 0.155, rimRadiusM: 0.178 };
export const JP_BUILDERS: Record<string, (detail: 'low' | 'high') => unknown> = {
  keiwagon: shellCar({ id: 'keiwagon', half: 0.7375, clear: 0.16, wheel: KW, rim: 7, cowl: -1.18, header: -0.62, belt: [[-1.5, 0.9], [-1.18, 0.96], [-0.3, 0.97], [1.45, 0.99]], roof: 1.76, hood: 0.9, nose: 0.2, tail: 0.14, square: 4.2, tumble: 0.045, pillars: [-0.42, 0.42], sill: 0.03, top: 1.58, end: 1.42, lamp: [0.42, 0.74, 0.66, 0.84], grille: [0.38, 0.7, 0.8, 'chrome'], rear: [0.6, 0.72, 0.8, 1.3], glassBack: [0.52, 1.04, 1.58], doors: [-0.95, 0.0, 0.95], hatch: true }),
  boxvan: shellCar({ id: 'boxvan', half: 0.865, clear: 0.17, wheel: { radiusM: 0.33, widthM: 0.205, rimRadiusM: 0.215 }, rim: 10, cowl: -1.5, header: -0.86, belt: [[-2.0, 0.94], [-1.5, 1.04], [-0.4, 1.05], [2.1, 1.08]], roof: 1.86, hood: 0.94, nose: 0.3, tail: 0.18, square: 3.6, tumble: 0.05, pillars: [-0.62, 0.36, 1.28], sill: 0.03, top: 1.68, end: 2.05, lamp: [0.46, 0.92, 0.72, 0.9], grille: [0.72, 0.42, 0.68, 'chrome'], rear: [0.72, 0.85, 0.86, 1.6], glassBack: [0.62, 1.14, 1.68], doors: [-1.2, -0.12, 0.9], hatch: true }),
  jptaxi: shellCar({ id: 'jptaxi', half: 0.8475, clear: 0.16, wheel: { radiusM: 0.31, widthM: 0.185, rimRadiusM: 0.2 }, rim: 6, cowl: -1.2, header: -0.55, belt: [[-1.8, 0.88], [-1.2, 1.0], [-0.2, 1.01], [1.85, 1.04]], roof: 1.72, hood: 0.9, nose: 0.42, tail: 0.3, square: 2.9, tumble: 0.07, pillars: [-0.3, 0.75], sill: 0.03, top: 1.53, end: 1.62, lamp: [0.5, 0.95, 0.68, 0.84], grille: [0.5, 0.5, 0.74, 'chrome'], rear: [0.62, 0.8, 0.88, 1.3], glassBack: [0.55, 1.12, 1.5], doors: [-0.9, 0.12, 1.12], hatch: true }),
  bubble: shellCar({ id: 'bubble', half: 0.6475, clear: 0.18, wheel: { radiusM: 0.25, widthM: 0.125, rimRadiusM: 0.13 }, rim: 0 + 5, cowl: -0.72, header: -0.32, belt: [[-1.0, 0.72], [-0.72, 0.8], [0.3, 0.84], [0.95, 0.8]], roof: 1.33, hood: 0.7, nose: 0.5, tail: 0.5, square: 2.2, tumble: 0.09, pillars: [0.18], sill: 0.03, top: 1.16, end: 0.55, lamp: [0.36, 0.56, 0.5, 0.68], grille: [0, 0, 0, 'trim'], rear: [0.42, 0.52, 0.5, 0.64], glassBack: [0, 0, 0], doors: [-0.42, 0.36], hatch: false }),
  keitruck: cabCar('keitruck', { half: 2.42, cab: 3.9, top: 5.82, hood: 0, screen: 3.25, lean: 1.0, clear: 0.75, wheel: KW, bed: [0.12, 0.98], cargo: (h, b, c) => [['cargo', block(-1.9, 0.2, 1.95, 2.9, c + 0.8, c + 2.6, 0x6f8f4a)], ['cargo', block(0.45, 1.95, 1.95, 2.75, c + 0.9, c + 2.2, 0xb08a52)], ['cargo', block(-1.6, 1.4, 1.95, 2.6, c + 3.1, c + 5, 0x7a9a55)]] }),
  boxtruck: cabCar('boxtruck', { half: 3.12, cab: 5.4, top: 6.9, hood: 0, screen: 3.9, lean: 0.9, clear: 0.95, wheel: { radiusM: 0.37, widthM: 0.23, rimRadiusM: 0.22 }, cargo: (h, b, c) => [['paint', block(-h - 0.15, h + 0.15, 2.6, 9.75, c + 0.35, b - 0.05, 0xffffff)], ['cargo', only(block(-h - 0.17, h + 0.17, 5.4, 6.2, c + 0.34, b - 0.04, 0x2f3f7a), 'left', 'right', 'front')], ['cargo', only(block(-h - 0.17, h + 0.17, 6.2, 6.45, c + 0.34, b - 0.04, 0xd8452e), 'left', 'right', 'front')], ['trim', block(-0.03, 0.03, 2.7, 9.6, b - 0.06, b - 0.02, 0x333333)]] }),
  trike: cabCar('trike', { half: 2.02, cab: 4.2, top: 4.72, hood: 0, screen: 2.75, lean: 1.0, clear: 0.7, wheel: { radiusM: 0.23, widthM: 0.12, rimRadiusM: 0.12 }, bed: [0.1, 0.85], cargo: (h, b, c) => [['cargo', block(-1.6, 0, 1.9, 3, c + 0.7, c + 2.3, 0xb5834e)], ['cargo', block(0.15, 1.6, 1.9, 2.7, c + 0.6, c + 2, 0x9a6d3e)], ['cargo', block(-1.4, 1.3, 1.9, 2.5, c + 2.7, c + 4.3, 0xc49a62)]] }),
};
void JP_CARS; void merged; void createRoundPatch;
