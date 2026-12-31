// 兩噸箱型貨車車頂的導流罩：底下一圈裙邊，往後升到貨廂的頂；兩側上下兩片翼之間是一道越往後越深的風口，裡面看得到冷凍機的散熱柵。
import type { BufferGeometry } from 'three';
import type { VehicleDetail } from '../render/quality';
import { deflectorU, onDeflector } from './carBoxtruckShape';
import { fine, line } from './carKeitruckShell';
import { bothSides } from './carModelKit';
import { FacetBuilder, type Point3 } from './facetBuilder';
import { Bodywork, cornerOn, createDecal, cut, sheetGeometry, weave, type Corner, type Outline, type Pieces, type Sheet } from './vanSheet';

const TOP_V = 2.93;
/** 後緣的 z（從前軸量起）。 */
const REAR = 0.445;
const ROWS = { high: [2.085, 2.12, 2.15, 2.17, 2.19, 2.215, 2.24, 2.3, 2.45, 2.6, 2.75, 2.87, TOP_V], low: [2.085, 2.15, 2.19, 2.24, 2.6, TOP_V] } as const;
const COLUMNS = { high: [0, 0.3, 0.48, 0.6, 0.68, 0.76, 0.84, 0.91], low: [0, 0.5, 0.7, 0.91] } as const;

/** 風口：上緣是上翼的下緣（中間往下折），下緣是側板的上緣。前後拆成兩塊凸多邊形來切。 */
const VENT = { tip: [0.556, 2.589], top: [0.785, 2.499], topRear: [deflectorU(REAR + 0.01, 2.733), 2.733], low: [0.8, 2.449], lowRear: [deflectorU(REAR + 0.01, 2.551), 2.551] } as const;
const OPENINGS: readonly Outline[] = [
  [VENT.tip, VENT.low, VENT.top],
  [VENT.low, VENT.lowRear, VENT.topRear, VENT.top],
];
const depthAt = (u: number): number => -Math.min(0.06, 0.003 + 0.25 * (u - VENT.tip[0]));

/** 切開風口：剩下的鈑金、陷下去的底、上下兩道壁、底上的散熱柵。 */
function cutVent(sheet: Sheet): { sheet: Sheet; pieces: Pieces } {
  const pieces: Pieces = [];
  let rest = sheet;
  for (const outline of OPENINGS) {
    const { inside, outside } = cut(rest, outline);
    rest = outside;
    pieces.push(['paint', sheetGeometry(inside.map((corner) => ({ ...corner, at: corner.at.clone().addScaledVector(corner.normal, depthAt(corner.u)) })))]);
  }
  for (const [path, facing] of [[[VENT.tip, VENT.top, VENT.topRear], -1], [[VENT.tip, VENT.low, VENT.lowRear], 1]] as const) {
    const along = fine(path, 0.12);
    pieces.push(['paint', new FacetBuilder().grid([along.map(([u, v]) => onDeflector(u, v, 0)), along.map(([u, v]) => onDeflector(u, v, depthAt(u)))], [0, facing, 0]).build()]);
  }
  const slots = [[0.02, 2.545], [0.1, 2.575], [0.18, 2.605], [0.26, 2.635], [0.34, 2.665]].map(([z = 0, v = 0]) =>
    createDecal(onDeflector, [[deflectorU(z, v), v], [deflectorU(0.42, v), v], [deflectorU(0.42, v), v + 0.014], [deflectorU(z + 0.03, v), v + 0.014]], -0.054),
  );
  pieces.push(['trim', sheetGeometry(slots.flat())]);
  return { sheet: rest, pieces };
}

/** 前擋上面、裙邊底下的黑色導水條：中間高、兩端低。 */
function createGutter(high: boolean): Pieces[number] {
  const knots = high ? ([[0, 2.099], [0.43, 2.096], [0.5, 2.083], [0.6, 2.08], [0.69, 2.077]] as const) : ([[0, 2.097], [0.45, 2.095], [0.69, 2.079]] as const);
  const all = [...knots.slice(1).map(([x, v]) => [-x, v] as const).reverse(), ...knots];
  const profile = [[-0.017, 0.03], [-0.015, -0.018], [0.015, -0.018], [0.017, 0.02]] as const;
  return ['trim', new FacetBuilder().grid(all.map(([x, v]) => {
    const [, , z] = onDeflector(Math.abs(x), 2.1, 0);
    return profile.map(([up, back]): Point3 => [x, v + up, z + back]);
  }), [0, 0, -1]).build()];
}

/** 從外緣鋪到車子中線的一片平面：頂上朝上、底下朝下。 */
const lid = (edge: readonly Point3[], facing: 1 | -1): BufferGeometry => new FacetBuilder().grid([edge, edge.map(([, y, z]): Point3 => [0, y, z + 0.01])], [0, facing, 0]).build();

export function createDeflector(detail: VehicleDetail): Pieces {
  const high = detail === 'high';
  const rearShares = high ? [0.4, 1] : [1];
  const cornersAt = (v: number): Corner[] => {
    const bend = COLUMNS[detail].at(-1) ?? 0;
    return [...COLUMNS[detail], ...rearShares.map((share) => bend + share * (deflectorU(REAR, v) - bend))].map((u) => cornerOn(onDeflector, u, v));
  };
  // 側板的後下角斜斜切掉，底下是駕駛室的後上角。
  const whole = cut(weave(ROWS[detail].map(cornersAt)), [[deflectorU(0.17, 2.08), 2.08], [deflectorU(0.5, 2.08), 2.08], [deflectorU(0.5, 2.2), 2.2]]).outside;
  const vent = high ? cutVent(whole) : { sheet: whole, pieces: [] };
  const work = new Bodywork(onDeflector, vent.sheet, detail);
  if (high) {
    // 中間與側面兩塊的接縫：走過裙邊的台階，從照片的角度看還是一條直線。
    line(work, fine([[0.653, 2.527], [0.661, 2.45], [0.657, 2.3], [0.672, 2.24], [0.704, 2.215], [0.753, 2.19], [0.778, 2.17], [0.79, 2.15], [0.801, 2.12], [0.808, 2.087]]), 0.005);
  } else {
    OPENINGS.forEach((outline) => work.lay(outline, 0x8b8f91));
  }
  const point = ({ at }: Corner): Point3 => at.toArray();
  const [top, base] = [cornersAt(TOP_V).map(point), [...COLUMNS[detail].map((u) => onDeflector(u, 2.085, 0)), onDeflector(deflectorU(0.17, 2.085), 2.085, 0), onDeflector(deflectorU(REAR, 2.183), 2.183, 0)]];
  const back = ROWS[detail].filter((v) => v > 2.16).map((v) => onDeflector(deflectorU(REAR, v), v, 0));
  return [
    ...[
      ...work.finish(),
      ...vent.pieces,
      // 頂上與後緣接到貨廂；底下是黑的。
      ['paint', lid(top, 1)] satisfies Pieces[number],
      ['paint', new FacetBuilder().grid([back, back.map(([x, y, z]): Point3 => [x - 0.04, y, z])], [0, 0, 1]).build()] satisfies Pieces[number],
      ['trim', lid(base, -1)] satisfies Pieces[number],
    ].map(([part, geometry]): Pieces[number] => [part, bothSides(geometry)]),
    createGutter(high),
  ];
}
