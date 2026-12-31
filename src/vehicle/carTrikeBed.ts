// 三輪貨車的貨斗：鐵皮的側板與捲邊的上緣、圓圓的後葉子板、可以往下翻的尾板（鉸鏈、扣件）、綁繩子的鉤、尾燈；
// 引擎在座位底下，散熱的百葉只在右側。尺寸量自實車的照片。
import { Vector3, type BufferGeometry } from 'three';
import type { VehicleDetail } from '../render/quality';
import { seam } from './carBubbleKit';
import { lens } from './carBubbleLamps';
import { flowing } from './carBubbleNet';
import { createWheelWell } from './carBubbleTrim';
import { box, merged, steps } from './carFittings';
import { bothSides, type Place } from './carModelKit';
import { mix, sheet, tube, type Uv } from './carSurferKit';
import { FacetBuilder, type Point3 } from './facetBuilder';
import { Bodywork, createPad, createSheet, cut, roundedBox, tab, type Outline, type Pieces } from './vanSheet';

/** 側板的外面、前板、尾板的外面、後角的半徑；上緣的捲邊由哪裡到哪裡；側板多厚。 */
const BED = { halfXM: 0.6, frontZM: 0.2, rearZM: 1.455, cornerM: 0.042, railYM: [0.811, 0.853], wallM: 0.022 } as const;
/** 貨斗的地板；兩側在輪子上面高起來一階，輪艙才不會看到貨斗裡面。 */
const FLOOR = { yM: 0.5, halfXM: 0.43, stepYM: 0.64 } as const;
/** 側板的下緣離地多高，往車尾慢慢翹起來。 */
const sillYM = flowing([[0.19, 0.345], [0.4, 0.358], [1.15, 0.409], [1.455, 0.43]]);
/** 後葉子板：與側板的交線、外緣的唇，由前往後一一對應 [z, 高度]；唇在 lipXM。 */
const FENDER = {
  root: [[0.44, 0.35], [0.47, 0.425], [0.51, 0.483], [0.575, 0.547], [0.65, 0.594], [0.72, 0.617], [0.79, 0.625], [0.86, 0.62], [0.93, 0.603], [1, 0.567], [1.06, 0.518], [1.1, 0.46], [1.125, 0.395]],
  lip: [[0.505, 0.35], [0.53, 0.405], [0.572, 0.465], [0.62, 0.505], [0.676, 0.532], [0.73, 0.545], [0.79, 0.5485], [0.85, 0.5455], [0.9, 0.535], [0.946, 0.518], [0.99, 0.487], [1.035, 0.443], [1.085, 0.38]],
  lipXM: 0.6475,
} as const satisfies { root: Outline; lip: Outline; lipXM: number };

const onSide: Place = (z, y, outM) => [BED.halfXM + outM, y, z];
const onTail: Place = (x, y, outM) => [x, y, BED.rearZM + outM];

/** 右側板：輪拱切開、葉子板、引擎的百葉（只在右側，另外給）。 */
function createSide(detail: VehicleDetail): { both: Pieces; right: Pieces } {
  const high = detail === 'high';
  const { root, lip, lipXM } = FENDER;
  const rearZM = BED.rearZM - BED.cornerM;
  const panel = createSheet(onSide, [BED.frontZM, 0.44, 0.79, 1.14, rearZM], (z) => [sillYM(z), mix(sillYM(z), BED.railYM[0], 0.5), BED.railYM[0]]);
  const body = new Bodywork(onSide, cut(panel, [...root, [1.125, 0.2], [0.44, 0.2]]).outside, detail);
  const picked = [...root.keys()].filter((index) => high || index % 2 === 0);
  /** 葉子板的一排：0 是與側板的交線、1 是唇；先往外再往下彎。 */
  const row = (share: number): Point3[] =>
    picked.map((index) => {
      const [[rootZ, rootY], [lipZ, lipY]] = [root[index] ?? [0, 0], lip[index] ?? [0, 0]];
      const along = 1 - Math.cos((share * Math.PI) / 2);
      return [mix(BED.halfXM, lipXM, Math.sin((share * Math.PI) / 2)), mix(rootY, lipY, along), mix(rootZ, lipZ, along)];
    });
  const above: (at: Vector3) => Point3 = ({ y, z }) => [0.3, y - 0.3, z - 0.79];
  body.add('paint', sheet((high ? [0, 0.3, 0.58, 0.82, 1] : [0, 0.5, 1]).map(row), above));
  // 唇往輪子那一面捲進去。
  const curled = row(1).map(([, y, z]): Point3 => [lipXM - 0.02, y + 0.006, z]);
  body.add('paint', sheet([row(1), curled], ({ y, z }) => [0, 0.3 - y, 0.79 - z]));
  body.add('trim', createWheelWell(root.map(([z, y]): Point3 => [BED.halfXM + 0.004, y - 0.004, z]), 0.44));
  // 後輪後面的黑色擋泥板，下緣剪成鋸齒。
  const teeth = steps(0.455, 0.632, high ? 14 : 6);
  const flap = [teeth.map((x): Point3 => [x, 0.42, 1.112]), teeth.map((x, index): Point3 => [x, index % 2 === 0 ? 0.205 : 0.185, 1.13])];
  body.add('trim', sheet(flap, [0, 0, 1]), sheet(flap.map((points) => points.map(([x, y, z]): Point3 => [x, y, z - 0.004])), [0, 0, -1]));
  const louvres = steps(0.482, 0.582, high ? 5 : 2).flatMap((y): Pieces => {
    const edge = (lowM: number, outM: number): Point3[] => [0.228, 0.347].map((z) => onSide(z, y + lowM, outM));
    return [
      ['paint', sheet([edge(0.015, 0), edge(0.003, 0.0095)], [1, 1, 0])],
      ['trim', sheet([edge(0.003, 0.0095), edge(-0.0015, 0.001)], [1, -1, 0])],
    ];
  });
  return { both: body.finish(), right: louvres };
}

/** 貨斗俯視的外緣（右半邊）：從前板的中線、繞過前角與圓圓的後角，到尾板的中線。每一站帶著朝外的方向。 */
function outline(detail: VehicleDetail): { x: number; z: number; outX: number; outZ: number }[] {
  const corner = steps(0, Math.PI / 2, detail === 'high' ? 4 : 2).map((turnRad) => ({
    x: BED.halfXM - BED.cornerM * (1 - Math.cos(turnRad)), z: BED.rearZM - BED.cornerM * (1 - Math.sin(turnRad)), outX: Math.cos(turnRad), outZ: Math.sin(turnRad),
  }));
  return [
    { x: 0, z: BED.frontZM, outX: 0, outZ: -1 }, { x: BED.halfXM - 0.012, z: BED.frontZM, outX: 0.2, outZ: -1 }, { x: BED.halfXM, z: BED.frontZM + 0.012, outX: 1, outZ: -0.2 },
    ...corner,
    { x: 0, z: BED.rearZM, outX: 0, outZ: 1 },
  ];
}

/** 上緣一圈捲起來的邊、後角與貨斗裡面。 */
function createTub(detail: VehicleDetail): Pieces {
  const path = outline(detail);
  // 斷面由下往上、先往外斜：第一片（在前板上）朝前、朝下。
  const band = (section: readonly Uv[]): BufferGeometry =>
    bothSides(sheet(section.map(([outM, y]) => path.map(({ x, z, outX, outZ }): Point3 => [x + outX * outM, y, z + outZ * outM])), [0, -1, -1]));
  const [low, top] = BED.railYM;
  const [insideXM, insideZM] = [BED.halfXM - BED.wallM, [BED.frontZM + BED.wallM, BED.rearZM - BED.wallM] as const];
  const [front, rear] = insideZM;
  /** 貨斗裡沿著車長的一條邊；由中線的地板往右、往上走到側板的上緣。 */
  const edge = (x: number, y: number): Point3[] => [[x, y, front], [x, y, rear]];
  const across = (z: number, y: number, halfXM: number): Point3[] => [[-halfXM, y, z], [halfXM, y, z]];
  return [
    ['paint', band(detail === 'high' ? [[-0.002, low - 0.002], [0.007, low + 0.003], [0.008, top - 0.007], [0.002, top], [-0.018, top], [-0.022, top - 0.006]] : [[0, low - 0.002], [0.007, low + 0.003], [0.007, top], [-0.022, top]])],
    // 捲邊底下的一道影子。
    ['trim', band([[0.0022, low - 0.005], [0.0058, low + 0.0012]])],
    ['paint', bothSides(sheet([path.slice(3, -1).map(({ x, z }): Point3 => [x, sillYM(z), z]), path.slice(3, -1).map(({ x, z }): Point3 => [x, low, z])], [1, 0, 1]))],
    // 前板的外面：從駕駛座與貨斗之間的縫看得到。
    ['paint', sheet([across(BED.frontZM, 0.34, BED.halfXM), across(BED.frontZM, low, BED.halfXM)], [0, 0, -1])],
    ['paint', bothSides(sheet([edge(0, FLOOR.yM), edge(FLOOR.halfXM, FLOOR.yM), edge(FLOOR.halfXM, FLOOR.stepYM), edge(insideXM, FLOOR.stepYM), edge(insideXM, top)], [0, 1, 0]))],
    ...([[front, 1], [rear, -1]] as const).map(([z, toward]): Pieces[number] => ['paint', sheet([across(z, FLOOR.yM, insideXM), across(z, top, insideXM)], [0, 0, toward])]),
  ];
}

/** 尾板的縫、鉸鏈、扣件，兩支尾燈在角柱上。 */
const TAILGATE = { halfXM: 0.47, sillYM: 0.455 } as const;
const TAIL_LAMP = [0.4835, 0.5415, 0.557, 0.697] as const;

function createTail(detail: VehicleDetail): Pieces {
  const high = detail === 'high';
  const wideXM = BED.halfXM - BED.cornerM;
  const body = new Bodywork(onTail, createSheet(onTail, [-wideXM, -TAILGATE.halfXM, 0, TAILGATE.halfXM, wideXM], () => [sillYM(BED.rearZM), BED.railYM[0]]), detail);
  seam(body, [[-TAILGATE.halfXM, BED.railYM[1]], [-TAILGATE.halfXM, TAILGATE.sillYM], [TAILGATE.halfXM, TAILGATE.sillYM], [TAILGATE.halfXM, BED.railYM[1]]], 0.0065);
  for (const x of [-0.384, 0, 0.384]) {
    // 鉸鏈：上半片在尾板上，下半片在樑上，中間一根軸。
    body.add('paint', createPad(onTail, tab(x, 0.4565, 0.04, 0.0085, 0.005, detail), 0, 0.0294, 0.004), createPad(onTail, tab(x, 0.42, 0.036, 0.024, 0.006, detail), -0.004, 0.018, 0.004));
    if (high) {
      body.add('trim', createPad(onTail, tab(x, 0.4425, 0.037, 0.0035, 0, detail), 0, 0.0205, 0.0005));
    }
  }
  for (const side of [-1, 1]) {
    // 扣件橫跨尾板與角柱：底座、扣環、往下垂的把手。
    const at = side * TAILGATE.halfXM;
    body.add('paint', createPad(onTail, tab(at - side * 0.011, 0.782, 0.058, 0.0105, 0.004, detail), 0, 0.015, 0.004));
    body.add('trim', createPad(onTail, tab(at - side * 0.011, 0.763, 0.054, 0.0095, 0.004, detail), 0, 0.009, 0.003));
    body.add('paint', createPad(onTail, tab(at - side * 0.045, 0.752, 0.0085, 0.034, 0.004, detail), 0, 0.02, 0.005));
    const middle = [(TAIL_LAMP[0] + TAIL_LAMP[1]) / 2, (TAIL_LAMP[2] + TAIL_LAMP[3]) / 2] as const;
    const [halfU, halfV] = [(TAIL_LAMP[1] - TAIL_LAMP[0]) / 2, (TAIL_LAMP[3] - TAIL_LAMP[2]) / 2];
    lens(body, (inM) => roundedBox(side * middle[0] - halfU + inM, side * middle[0] + halfU - inM, middle[1] - halfV + inM, middle[1] + halfV - inM, Math.max(0.028 - inM, 0.004), high ? 2 : 1), halfU, 'trim', 'taillight', 0.006, 0.021);
  }
  return body.finish();
}

/** 綁繩子的鉤：從捲邊上翻過來、往下彎。側面各四個，尾板上兩個。 */
export const HOOKS_ZM = [0.36, 0.7, 1.037, 1.367] as const;
const createHook = (place: Place, u: number): BufferGeometry =>
  tube([place(u, 0.846, 0.004), place(u, 0.842, 0.019), place(u, 0.818, 0.0245), place(u, 0.796, 0.018)], 0.0048, 3);

/** 車底：大樑、後軸與差速器、牌照的架子與 U 形的黑管（從牌照背後繞過去）。 */
function createChassis(detail: VehicleDetail, axleZM: number): BufferGeometry {
  const sides = detail === 'high' ? 5 : 4;
  const bar = [[0.44, 0.425, 1.4], [0.41, 0.35, 1.425], [0.35, 0.302, 1.439], [0.2, 0.29, 1.441]] as const satisfies readonly Point3[];
  return merged([
    box([0.86, 0.085, 1.21], [0, 0.445, 0.815]),
    ...[-0.25, 0.25].map((x) => box([0.05, 0.075, 1.36], [x, 0.375, 0.72])),
    tube([[-0.5, 0.25, axleZM], [0.5, 0.25, axleZM]], 0.032, sides),
    new FacetBuilder().loop(([[-0.085, 0.04], [-0.04, 0.09], [0.04, 0.09], [0.085, 0.04]] as const).map(([x, radiusM]) => steps(0, 2 * Math.PI, 8).slice(1).map((turnRad): Point3 => [x, 0.25 + radiusM * Math.cos(turnRad), axleZM + radiusM * Math.sin(turnRad)]))).build(),
    ...(detail === 'high' ? [tube([...bar, ...bar.map(([x, y, z]): Point3 => [-x, y, z]).reverse()], 0.0125, sides), box([0.2, 0.1, 0.01], [0, 0.39, 1.445])] : []),
  ]);
}

export function createTrikeBed(detail: VehicleDetail, axleZM: number): Pieces {
  const { both, right } = createSide(detail);
  const hooks = detail === 'high' ? [bothSides(merged(HOOKS_ZM.map((z) => createHook(onSide, z)))), ...[-0.22, 0.22].map((x) => createHook(onTail, x))] : [];
  return [
    ...both.map(([part, geometry]): Pieces[number] => [part, bothSides(geometry)]),
    ...right,
    ...createTub(detail),
    ...createTail(detail),
    ...hooks.map((geometry): Pieces[number] => ['paint', geometry]),
    ['trim', createChassis(detail, axleZM)],
  ];
}
