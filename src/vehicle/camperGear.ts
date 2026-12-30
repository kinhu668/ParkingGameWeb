// 露營車加裝的東西：右側的遮陽篷盒、車頂架與太陽能板、天窗風扇、後門上的梯子與套著布罩的備胎、鋼板折的後保險桿。
import type { BufferGeometry } from 'three';
import { tinted } from '../props/lotProps';
import { block, only } from '../props/partShapes';
import { pipe } from '../props/tubes';
import type { VehicleDetail } from '../render/quality';
import { merged, normalized, steps } from './carFittings';
import { bothSides, createLoft, type Place } from './carModelKit';
import { carModelDimsM } from './carModels';
import { FacetBuilder, type Point3 } from './facetBuilder';
import { HALF_LENGTH_M, onTop } from './vanShape';
import { createDecal, createPad, disc, inset, PLASTIC, roundedBox, sheetGeometry, tab, type Outline, type Pieces } from './vanSheet';

/** 黑色粉體烤漆的鋼件、鋁擠型、備胎的布罩。 */
const STEEL = 0x1d2022;
const ALUMINIUM = 0x9da1a2;
const VINYL = 0x25272b;

/** 遮陽篷盒：貼在車頂下緣的一條鋁擠型，兩端套著塑膠蓋，正面下緣是拉桿的縫。 */
function createAwning(high: boolean): BufferGeometry[] {
  const [fromZM, toZM, middleY] = [-0.7, 2.34, 2.41];
  const profile = high
    ? ([[0.9, 2.325], [0.995, 2.322], [1.028, 2.345], [1.036, 2.405], [1.022, 2.462], [0.975, 2.49], [0.9, 2.495]] as const)
    : ([[0.9, 2.325], [1.02, 2.33], [1.036, 2.41], [0.99, 2.49], [0.9, 2.495]] as const);
  const ring = (zM: number, growM: number): Point3[] => profile.map(([xM, yM]) => [xM + growM, yM + Math.sign(yM - middleY) * growM, zM]);
  const cap = (endZM: number, outM: number): BufferGeometry => tinted(createLoft([ring(endZM - outM, 0.007), ring(endZM + outM, 0.007)]), PLASTIC);
  return [
    tinted(new FacetBuilder().loop([ring(fromZM, 0), ring(toZM, 0)]).build(), 0xb7b6ae),
    only(block(1.02, 1.0345, 2.364, 2.373, fromZM, toZM, PLASTIC), 'right'),
    cap(fromZM, 0.03),
    cap(toZM, 0.03),
  ];
}

/** 車頂架：兩根縱樑、橫桿、短腳，前面一片擋風板。 */
function createRack(high: boolean): BufferGeometry[] {
  const railXM = 0.7;
  const rail = [
    block(railXM - 0.016, railXM + 0.016, 2.772, 2.818, -0.4, 2.42, STEEL),
    ...steps(-0.24, 2.26, high ? 3 : 2).map((zM) => only(block(railXM - 0.022, railXM + 0.022, 2.68, 2.775, zM - 0.05, zM + 0.05, STEEL), 'right', 'left', 'front', 'back')),
  ];
  const bars = (high ? [-0.33, 0.36, 1.14, 1.92, 2.16, 2.39] : [-0.33, 1.14, 2.39]).map((zM) =>
    only(block(-railXM, railXM, 2.782, 2.806, zM - 0.02, zM + 0.02, STEEL), 'up', 'down', 'front', 'back'),
  );
  const xs = steps(-0.68, 0.68, high ? 6 : 2);
  const fairing = [xs.map((xM) => onTop(xM, -0.52, -0.004)), xs.map((xM): Point3 => [xM * 0.97, 2.832, -0.41])];
  return [
    bothSides(merged(rail.map(normalized))),
    ...bars,
    tinted(new FacetBuilder().grid(fairing, [0, 0.5, -1]).grid(fairing, [0, -0.5, 1]).build(), STEEL),
  ];
}

/** 兩片太陽能板：鋁框裡深藍色的電池片。 */
function createSolarPanels(high: boolean): BufferGeometry[] {
  return [0.45, 1.18].flatMap((zM) => [
    only(block(-0.62, 0.62, 2.806, 2.842, zM, zM + 0.66, ALUMINIUM), 'up', 'down', 'right', 'left', 'front', 'back'),
    only(block(-0.6, 0.6, 2.83, 2.8435, zM + 0.02, zM + 0.64, 0x141b2c), 'up'),
    ...(high ? steps(-0.4, 0.4, 4).map((xM) => only(block(xM - 0.003, xM + 0.003, 2.83, 2.8445, zM + 0.02, zM + 0.64, 0x59616c), 'up')) : []),
  ]);
}

/** 天窗風扇：白色的底框與關著的煙色罩子；罩子的頂就是車高。 */
function createFanVent(high: boolean): BufferGeometry[] {
  const topYM = carModelDimsM('camper').heightM;
  const ring = (halfM: number, yM: number): Point3[] => roundedBox(-halfM, halfM, -halfM, halfM, 0.3 * halfM, high ? 2 : 1).map(([xM, zM]) => [xM, yM, zM + 0.02]);
  const lid = [ring(0.235, topYM - 0.09), ring(0.235, topYM - 0.045), ...(high ? [ring(0.215, topYM - 0.015)] : []), ring(0.15, topYM)];
  return [only(block(-0.21, 0.21, 2.72, 2.815, -0.19, 0.23, 0xcbc9c0), 'right', 'left', 'front', 'back'), tinted(createLoft(lid), 0x3d4144)];
}

/** 後門左扇的梯子：兩根圓管從保險桿上來，翻過車頂後緣接到車頂架；踏階與固定在門上的短桿。 */
function createLadder(doorZM: number, high: boolean): BufferGeometry[] {
  const xs = [-0.66, -0.31] as const;
  const zAt = (yM: number): number => doorZM + 0.15 - 0.016 * (yM - 0.6);
  const tube = (points: readonly Point3[], radiusM: number): BufferGeometry => pipe(points, radiusM, STEEL, high ? 6 : 4, 'open');
  return [
    ...xs.map((xM) => tube([[xM, 0.56, zAt(0.56)], [xM, 2.52, zAt(2.52)], [xM, 2.74, doorZM + 0.07], [xM, 2.815, doorZM - 0.08], [xM, 2.8, doorZM - 0.3]], 0.017)),
    ...steps(0.84, 2.4, 6).map((yM) => tube([[xs[0], yM, zAt(yM)], [xs[1], yM, zAt(yM)]], 0.013)),
    ...(high ? xs.flatMap((xM) => [1.0, 2.24].map((yM) => tube([[xM, yM, zAt(yM)], [xM, yM, doorZM - 0.04]], 0.01))) : []),
  ];
}

/** 後門右扇的備胎：套著布罩，罩子上印著太陽與山；從保險桿伸上來的支架撐著。 */
function createSpare(doorZM: number, high: boolean): BufferGeometry[] {
  const [xM, yM, backZM] = [0.425, 1.235, doorZM + 0.035];
  const ring = (radiusM: number, zM: number): Point3[] => disc(xM, yM, radiusM, radiusM, high ? 28 : 12).map(([u, v]) => [u, v, backZM + zM]);
  const cover = high ? [ring(0.36, 0), ring(0.39, 0.025), ring(0.393, 0.18), ring(0.378, 0.211), ring(0.34, 0.225)] : [ring(0.385, 0), ring(0.39, 0.19), ring(0.34, 0.225)];
  const onCover: Place = (u, v, proudM) => [xM + u, yM + v, backZM + 0.225 + proudM];
  const print = (outline: Outline, color: number, proudM: number): BufferGeometry => tinted(sheetGeometry(createDecal(onCover, outline, proudM)), color);
  const hills: Outline = [[-0.236, -0.05], [-0.12, 0.075], [-0.045, 0], [0.05, 0.045], [0.236, -0.05], [0.21, -0.12], [0.12, -0.208], [0, -0.24], [-0.12, -0.208], [-0.21, -0.12]];
  return [
    tinted(createLoft(cover), VINYL),
    print(disc(0, 0, 0.255, 0.255, high ? 24 : 12), 0xcdbf9f, 0.002),
    print(disc(0.07, 0.085, 0.075, 0.075, high ? 14 : 8), 0xc4672f, 0.004),
    print(hills, 0x2e4a4c, 0.006),
    only(block(0.78, 0.82, 0.55, 1.255, doorZM + 0.03, doorZM + 0.07, STEEL), 'right', 'left', 'front', 'up'),
    only(block(0.42, 0.8, 1.215, 1.255, doorZM + 0.03, doorZM + 0.07, STEEL), 'up', 'down', 'front'),
  ];
}

/** 鋼板折的後保險桿：兩角斜切，中間下面是拖車座；兩側的反光片。車牌鎖在它的左半邊。 */
function createSteelBumper(detail: VehicleDetail): Pieces {
  const [bottomY, topY, bevelM, faceZM] = [0.325, 0.565, 0.012, HALF_LENGTH_M - 0.009];
  const plan: Outline = [[-0.985, 2.54], [-0.985, 2.83], [-0.72, faceZM], [0.72, faceZM], [0.985, 2.83], [0.985, 2.54]];
  const ring = (outline: Outline, yM: number): Point3[] => outline.map(([xM, zM]) => [xM, yM, zM]);
  const edge = inset(plan, bevelM);
  const rings = [ring(edge, bottomY), ring(plan, bottomY + bevelM), ring(plan, topY - bevelM), ring(edge, topY)];
  const builder = new FacetBuilder().fan(ring(edge, topY), [0, topY, 2.8], [0, 1, 0]).fan(ring(edge, bottomY), [0, bottomY, 2.8], [0, -1, 0]);
  for (const corner of plan.keys()) {
    const next = (corner + 1) % plan.length;
    // 每一段各自一片，折角才是利的。
    builder.grid(rings.map((points) => [points[corner] ?? [0, 0, 0], points[next] ?? [0, 0, 0]]), (center) => [center.x, 0, center.z - 2.7]);
  }
  const onFace: Place = (u, v, proudM) => [u, v, faceZM + proudM];
  return [
    ['cargo', tinted(builder.build(), STEEL)],
    ['cargo', only(block(-0.036, 0.036, 0.25, bottomY, 2.8, faceZM - 0.01, STEEL), 'right', 'left', 'front', 'down')],
    ['cargo', only(block(-0.024, 0.024, 0.262, 0.31, 2.9, faceZM - 0.008, 0x050505), 'front')],
    ['taillight', bothSides(sheetGeometry(createPad(onFace, tab(0.61, 0.47, 0.06, 0.02, 0, detail), 0, 0.005, 0.003)))],
  ];
}

/** 全部加裝的東西；doorZM 是後門的外面。 */
export function createCamperGear(doorZM: number, detail: VehicleDetail): Pieces {
  const high = detail === 'high';
  const gear = [...createAwning(high), ...createRack(high), ...createSolarPanels(high), ...createFanVent(high), ...createLadder(doorZM, high), ...createSpare(doorZM, high)];
  return [...gear.map((geometry): Pieces[number] => ['cargo', geometry]), ...createSteelBumper(detail)];
}
