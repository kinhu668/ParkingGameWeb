// 兩噸箱型貨車的駕駛室：一圈鈑金（車頭、兩側、車頂、後壁）、車門、前輪拱、後視鏡。車頭的細節在 carBoxtruckFace.ts。
import type { BufferGeometry } from 'three';
import { tinted } from '../props/lotProps';
import type { VehicleDetail } from '../render/quality';
import { createBumper, fitFace } from './carBoxtruckFace';
import { ahead, archRing, BELT_V, CAB, FLARE_M, joinU, joinZ, STRIPE, rearZ, TOP_V } from './carBoxtruckShape';
import { box, merged } from './carFittings';
import { createVisor, folded, line } from './carKeitruckShell';
import { bothSides, createLoft } from './carModelKit';
import { blockOf, tube, type Uv } from './carSurferKit';
import { FacetBuilder, type Point3 } from './facetBuilder';
import { Bodywork, cornerOn, createPad, disc, mirroredSheet, PLASTIC, rounded, sheetGeometry, tab, weave, type Corner, type Outline, type Pieces, type Sheet } from './vanSheet';

/** 鈑金的橫排（高度 v）、車頭的直行（從中線到分界線的比例）、側面的直行（從分界線到後緣的比例）。 */
const ROWS = {
  high: [0.545, 0.7, 0.9, BELT_V, 1.17, 1.22, 1.245, 1.262, 1.4, 1.7, 2, 2.03, 2.05, 2.066, TOP_V],
  low: [0.545, 0.7, 0.9, BELT_V, 1.22, 1.262, 1.7, 2, 2.05, TOP_V],
} as const;
const NOSE = { high: [0, 0.4, 0.6, 0.72, 0.81, 0.88, 0.94, 1], low: [0, 0.55, 0.78, 0.9, 1] } as const;
const SIDE = [0, 0.14, 0.32, 0.5, 0.68, 0.84, 1] as const;

const sideAt = (share: number, v: number): Corner => cornerOn(CAB.side, joinZ(v) + (rearZ(v) - joinZ(v)) * share, v);

function createNose(detail: VehicleDetail): Sheet {
  const shares = [...NOSE[detail].slice(1).map((share) => -share).reverse(), ...NOSE[detail]];
  return weave(ROWS[detail].map((v) => shares.map((share) => cornerOn(CAB.nose, share * joinU(v), v))));
}

/** 右側的鈑金：下半從輪拱往外排（前面幾條轉成水平，接到車頭），上半一排一排疊到車頂。 */
function createSide(detail: VehicleDetail): Sheet {
  const outer: Uv[] = [...[0.4, 0.545, 0.7, 0.9].map((v): Uv => [joinZ(v), v]), ...SIDE.filter((share) => share !== 0.14).map((share): Uv => [joinZ(BELT_V) + (rearZ(BELT_V) - joinZ(BELT_V)) * share, BELT_V])];
  const rings = (detail === 'high' ? [0.028, 0.052, 0.059, FLARE_M] : [0.028, 0.052, FLARE_M]).map(archRing);
  const rays = outer.map((to, index) => [...rings.map((ring) => ring[index] ?? to), to].map(([z, v]) => cornerOn(CAB.side, z, v)));
  return [...weave(rays), ...weave(ROWS[detail].filter((v) => v >= BELT_V).map((v) => SIDE.map((share) => sideAt(share, v))))];
}

/** 車頂的右半（大半藏在導流罩底下）：從圓角的邊接到中線。 */
function createRoof(detail: VehicleDetail): Sheet {
  const edge = [...NOSE[detail].map((share) => cornerOn(CAB.nose, share * joinU(TOP_V), TOP_V)), ...SIDE.slice(1).map((share) => sideAt(share, TOP_V))];
  const onRoof = CAB.roof(TOP_V);
  return weave(edge.map((corner) => [corner, cornerOn(onRoof, 0, corner.at.z)]));
}

// ── 車門 ─────────────────────────────────────────────────────────────────

/** 車門的門縫：前緣就是車頭的分界線，下緣繞過輪拱。 */
function doorOutline(high: boolean): Outline {
  const front = (high ? [0.42, 1.2, 1.3, 1.65, 1.98] : [0.42, 1.2, 1.98]).map((v): Uv => [joinZ(v) + 0.003, v]);
  const around = archRing(FLARE_M + 0.008).slice(1, -1).reverse();
  return [...front, [ahead(-0.7), 2.022], [ahead(0.14), 2.028], [ahead(0.205), 1.975], [ahead(0.239), 1.4], [ahead(0.24), 0.9], ...around, [ahead(-0.485), 0.42]];
}

/** 側窗：下緣往前降下去，中間一個轉折。先把轉折以下的鈑金描起來，再開一個凸的洞。 */
function fitWindow(work: Bodywork): void {
  const [low, knee, high]: readonly [Uv, Uv, Uv] = [[ahead(-0.752), 1.17], [ahead(-0.063), 1.434], [ahead(0.111), 1.462]];
  work.lay([low, high, knee], 'paint', 0.001);
  line(work, [low, knee, high].map(([z, v]): Uv => [z, v + 0.011]), 0.024);
  work.glaze([[...low, 0.02], [...high, 0.05], [ahead(0.055), 2.0, 0.09], [ahead(-0.66), 1.985, 0.07]], 0.024, 0.01);
}

function fitDoor(work: Bodywork): void {
  const { place, detail } = work;
  const high = detail === 'high';
  fitWindow(work);
  work.gap(doorOutline(high), high ? 0.006 : 0.009);
  // 晴雨窗：前後兩端都往下彎一小段。
  const at = (points: readonly Uv[]): Uv[] => points.map(([z, v]) => [ahead(z), v]);
  work.add('trim', createVisor(place, at([[0.085, 1.87], [0.066, 1.985], [0.02, 2.02], [-0.6, 2.01], [-0.66, 1.985], [-0.7, 1.89]]), at([[0.05, 1.872], [0.028, 1.92], [-0.015, 1.945], [-0.57, 1.94], [-0.622, 1.92], [-0.66, 1.88]])));
  if (high) {
    // 直的門把：黑色的凹盤裡一支拉柄；鑰匙孔。
    work.press(tab(ahead(0.12), 1.056, 0.03, 0.116, 0.012, detail), 0.008, -0.02, 'trim');
    work.add('trim', createPad(place, tab(ahead(0.12), 1.075, 0.015, 0.082, 0.008, detail), -0.012, 0.007, 0.006));
    // A 柱上通風的黑色飾條。
    work.add('trim', createPad(place, [[ahead(-0.822), 1.69], [ahead(-0.803), 1.69], [ahead(-0.777), 1.84], [ahead(-0.79), 1.845]], 0, 0.006, 0.003));
  } else {
    work.lay(tab(ahead(0.12), 1.056, 0.028, 0.112, 0, detail), 'trim');
  }
  // 車門下角的側燈：黑框，前面一小格是透明的。
  work.add('trim', createPad(place, tab(ahead(-0.672), 0.58, 0.122, 0.048, 0.01, detail), 0, 0.024, 0.008));
  work.add('indicator', createPad(place, tab(ahead(-0.64), 0.581, 0.076, 0.036, 0.008, detail), 0.024, 0.032, 0.006));
  work.add('chrome', createPad(place, tab(ahead(-0.757), 0.581, 0.024, 0.036, 0.006, detail), 0.024, 0.03, 0.006));
}

// ── 輪拱與底下 ───────────────────────────────────────────────────────────

/** 輪拱的黑色膠唇、裡面的襯裡、輪子後面的擋泥板、門檻、駕駛室的底。 */
function createUnderside(detail: VehicleDetail): Pieces {
  const high = detail === 'high';
  const onSide = (outline: readonly Uv[], proudM: number): Point3[] => outline.map(([z, v]) => CAB.side(z, v, proudM));
  const [inner, outer] = [archRing(0), archRing(0.036)];
  const lip = onSide(inner, 0.008);
  const inward = ({ y, z }: { y: number; z: number }): Point3 => [0, 0.35 - y, ahead(0) - z];
  const deepX = 0.5;
  const deep = inner.map(([z, y]): Point3 => [deepX, y + 0.012, z]);
  const [front, rear] = [ahead(-0.872), ahead(0.345)];
  /** 擋泥板：順著輪子往後往下的一片，下半截是軟的膠皮。 */
  const guard = ([[0.12, 0.795], [0.25, 0.775], [0.36, 0.7], [0.425, 0.58], [0.445, 0.44], [0.45, 0.17]] as const).map(([z, y]): Uv => [-ahead(z), y]);
  const flap = [...guard, ...[...guard].reverse().map(([z, y]): Uv => [z - 0.012, y + 0.008])];
  const right: BufferGeometry[] = [
    new FacetBuilder().grid([onSide(outer, 0.003), onSide(inner, 0.01)], [1, 0, 0]).grid([lip, lip.map(([x, y, z]): Point3 => [x - 0.05, y, z])], inward).build(),
    new FacetBuilder().grid([inner.map(([z, y]): Point3 => [0.83, y + 0.012, z]), deep], inward).fan([...deep, [deepX, 0.4, rear], [deepX, 0.3, front]], [deepX, 0.6, ahead(-0.1)], [1, 0, 0]).build(),
    folded('x', flap, 0.62, 0.925),
    // 門檻：車門底下往裡縮的黑色飾板。
    box([0.06, 0.075, 0.47], [0.812, 0.366, ahead(-0.64)]),
    box([0.26, 0.03, 0.4], [0.68, 0.345, ahead(-0.64)]),
  ];
  return [
    ['trim', bothSides(merged(right))],
    ['trim', merged([box([1.02, 0.02, 1.2], [0, 0.545, ahead(-0.26)]), box([1.56, 1.1, 0.012], [0, 1.36, ahead(0.372)])])],
    ['cargo', tinted(bothSides(box([0.006, 0.03, 0.11], [0.844, 0.368, ahead(-0.71)])), STRIPE)],
    // 翻起駕駛室的鎖扣。
    ...(high ? ([['paint', bothSides(merged([box([0.05, 0.13, 0.03], [0.74, 0.73, ahead(0.31)]), box([0.07, 0.05, 0.05], [0.75, 0.8, ahead(0.31)])]))]] satisfies Pieces) : []),
  ];
}

// ── 後視鏡 ───────────────────────────────────────────────────────────────

/** 右側的後視鏡：車角上白色的座、彎出去的黑桿子、直立的鏡子；外緣剛好是車寬的一半。 */
function createMirror(outerX: number, detail: VehicleDetail): Pieces {
  const high = detail === 'high';
  const z = ahead(-0.955);
  const [innerX, y0, y1] = [outerX - 0.178, 1.345, 1.655];
  const ring = (aheadM: number, inM: number): Point3[] =>
    rounded([[innerX + inM, y0 + inM, 0.035], [outerX - inM, y0 + inM, 0.035], [outerX - inM, y1 - inM, 0.04], [innerX + inM, y1 - inM, 0.04]], high ? 2 : 1).map(([x, y]): Point3 => [x, y, z - aheadM]);
  const shell = high ? [ring(-0.012, 0.004), ring(0.03, 0), ring(0.062, 0.012), ring(0.076, 0.035)] : [ring(-0.012, 0), ring(0.07, 0.015)];
  const arm: Point3[] = [[0.752, 1.2, ahead(-1.0)], [0.755, 1.25, ahead(-1.005)], [0.8, 1.262, ahead(-1.01)], [0.94, 1.262, ahead(-0.995)], [0.985, 1.285, ahead(-0.99)], [0.992, 1.4, ahead(-0.985)]];
  return [
    ['paint', blockOf(detail, [0.105, 0.135, 0.13], [0.752, 1.166, ahead(-0.99)], 0.026)],
    ['cargo', tinted(merged([createLoft(shell), tube(high ? arm : arm.filter((_, index) => index !== 1 && index !== 4), 0.0125, high ? 6 : 4), ...(high ? [blockOf(detail, [0.07, 0.03, 0.07], [0.755, 1.244, ahead(-1.0)], 0.01)] : [])]), PLASTIC)],
    ['chrome', new FacetBuilder().fan(ring(-0.0135, 0.014), [0.5 * (innerX + outerX), 1.5, z + 0.0135], [0, 0, 1]).build()],
  ];
}

/** 左前角多出來的兩面：桿子上看車頭正下方的圓鏡、前擋左下角看路邊的小方鏡。鏡面朝後，斜斜往下。 */
function createKerbMirrors(detail: VehicleDetail): Pieces {
  const high = detail === 'high';
  const bowl = (backM: number, radiusM: number): Point3[] => disc(-0.905, 1.33, radiusM, radiusM, high ? 12 : 7).map(([x, y]): Point3 => [x, y, ahead(-1.0) + backM + 0.5 * (y - 1.33)]);
  return [
    ['cargo', tinted(merged([createLoft([bowl(-0.004, 0.072), bowl(-0.02, 0.074), bowl(-0.05, 0.05)]), blockOf(detail, [0.09, 0.15, 0.05], [-0.7, 1.4, ahead(-1.045)], 0.014), tube([[-0.735, 1.24, ahead(-1.03)], [-0.72, 1.33, ahead(-1.05)]], 0.008, 4)]), PLASTIC)],
    ['chrome', merged([new FacetBuilder().fan(bowl(-0.003, 0.064), [-0.905, 1.33, ahead(-0.997)], [0, 0, 1]).build(), box([0.07, 0.125, 0.002], [-0.7, 1.4, ahead(-1.018)])])],
  ];
}

/** 整個駕駛室。 @param mirrorX 後視鏡外緣的 x */
export function createCab(detail: VehicleDetail, mirrorX: number): Pieces {
  const front = new Bodywork(CAB.nose, createNose(detail), detail);
  fitFace(front);
  const side = new Bodywork(CAB.side, createSide(detail), detail);
  fitDoor(side);
  const roof = createRoof(detail);
  const rear = [0.817, ...ROWS[detail].filter((v) => v >= BELT_V)].map((v): Point3[] => [CAB.side(rearZ(v), v, 0), mirroredPoint(CAB.side(rearZ(v), v, 0))]);
  return [
    ...front.finish(),
    ...createBumper(detail),
    ...[...side.finish(), ...createMirror(mirrorX, detail)].map(([part, geometry]): Pieces[number] => [part, bothSides(geometry)]),
    ...createKerbMirrors(detail),
    ['paint', merged([roof, mirroredSheet(roof)].map(sheetGeometry))],
    ['paint', new FacetBuilder().grid(rear, [0, 0, 1]).build()],
    ...createUnderside(detail),
  ];
}

const mirroredPoint = ([x, y, z]: Point3): Point3 => [-x, y, z];
