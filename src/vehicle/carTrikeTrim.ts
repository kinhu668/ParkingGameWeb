// 三輪貨車另外裝上去的東西：順著船頭下緣翹起來的細保險桿、立在燈臂上的圓後視鏡、前輪的叉子，
// 以及船頭底下看得到的內面——下緣捲進去的一圈烤漆、黑黑的輪艙與車底。
import type { BufferGeometry } from 'three';
import type { VehicleDetail } from '../render/quality';
import { sparse } from './carBubbleKit';
import { createBumper, createRoundMirror } from './carBubbleTrim';
import { box, merged, steps } from './carFittings';
import { bothSides, createLoft, rectRing, type Place } from './carModelKit';
import { sheet, tube, type Uv } from './carSurferKit';
import type { Point3 } from './facetBuilder';
import { cheekAt, DOOR_ZM, lipYM } from './carTrikeShape';
import { createPad, disc, sheetGeometry, type Pieces } from './vanSheet';

/** 保險桿從中線到右端 [x, 高度, z]：中間最高、最前面剛好是車長的一端，順著船頭的下緣往兩邊垂下去。 */
const BUMPER: readonly Point3[] = [
  [0, 0.535, -1.4745], [0.065, 0.531, -1.4695], [0.13, 0.522, -1.45], [0.19, 0.505, -1.421], [0.24, 0.484, -1.382], [0.288, 0.459, -1.335], [0.33, 0.432, -1.283], [0.369, 0.406, -1.226], [0.392, 0.39, -1.185], [0.4, 0.384, -1.168],
];
const BUMPER_SECTION: readonly Uv[] = [[-0.006, 0.0115], [0.004, 0.0125], [0.0095, 0.006], [0.0099, -0.004], [0.005, -0.0115], [-0.006, -0.0115]];

/** 後視鏡（右邊）：桿子從燈臂上立起來，往外折、繞到鏡子的前面。最外緣剛好是車寬的一半。 */
const MIRROR = { at: [0.643, 1.031, -0.783], radiusM: 0.058, foot: [0.448, 0.884, -0.848] } as const;
const MIRROR_STALK: readonly Point3[] = [MIRROR.foot, [0.45, 0.905, -0.848], [0.457, 0.93, -0.848], [0.5, 0.952, -0.842], [0.62, 0.994, -0.823], [0.64, 1.01, -0.815], [0.643, 1.03, -0.806]];

/** 船頭的內面，由車門往鼻尖一站一站：下緣往裡捲、再往上，頂上是輪艙的天花板。 */
const INNER_ZM = { high: [DOOR_ZM, -0.8, -0.95, -1.08, -1.2, -1.3, -1.37, -1.41, -1.432], low: [DOOR_ZM, -0.95, -1.2, -1.37, -1.432] } as const satisfies Record<VehicleDetail, readonly number[]>;

function createInside(detail: VehicleDetail): Pieces {
  const stations = INNER_ZM[detail].map((z) => ({ z, lipY: lipYM(z), halfXM: Math.max(cheekAt(lipYM(z) + 0.01, z).x, 0.02) }));
  const row = (inM: number, upM: number): Point3[] => stations.map(({ z, lipY, halfXM }) => [Math.max(halfXM - inM, 0), lipY + upM, z]);
  const roof = row(0.03, 0.075);
  return [
    ['paint', bothSides(sheet([row(0, 0), row(0.014, 0.004), row(0.03, 0.075)], ({ x, y }) => [-x, 0.3 - y, 0]))],
    ['trim', bothSides(sheet([roof, roof.map(([, y, z]): Point3 => [0, y + 0.03, z])], [0, -1, 0]))],
  ];
}

/** 前輪的叉子：兩支腿從輪艙的頂下來，下端往前一小截搖臂接著輪軸。 */
function createFork(detail: VehicleDetail, axleZM: number): BufferGeometry {
  const sides = detail === 'high' ? 6 : 4;
  const leg = (x: number): BufferGeometry[] => [
    tube([[x, 0.52, axleZM + 0.13], [x, 0.29, axleZM + 0.1]], 0.02, sides),
    tube([[x, 0.3, axleZM + 0.11], [x, 0.25, axleZM]], 0.017, sides),
  ];
  return merged([...leg(0.095), ...leg(-0.095), tube([[-0.11, 0.25, axleZM], [0.11, 0.25, axleZM]], 0.013, sides)]);
}

export function createTrikeTrim(detail: VehicleDetail, axleZM: number): Pieces {
  const high = detail === 'high';
  const onArm: Place = (u, v, outM) => [MIRROR.foot[0] + u, MIRROR.foot[1] - 0.004 + outM, MIRROR.foot[2] + v];
  return [
    ...createInside(detail),
    ['chrome', createBumper('front', sparse(BUMPER, detail), high ? BUMPER_SECTION : BUMPER_SECTION.filter((_, index) => index % 2 === 0))],
    ['chrome', bothSides(createRoundMirror(MIRROR.at, MIRROR.radiusM, MIRROR_STALK, detail))],
    ...(high ? [['chrome', bothSides(sheetGeometry(createPad(onArm, disc(0, 0, 0.017, 0.017, 10), 0, 0.012, 0.007)))] as Pieces[number]] : []),
    ['trim', createFork(detail, axleZM)],
    // 引擎與踏板底下的黑色底盤：前輪後面一道牆，往前往下斜成一個淺斗。
    ['trim', createLoft([rectRing([0, 0.225, -0.42], 0.6, 0.86), rectRing([0, 0.31, -0.3], 0.94, 1.0)])],
    ['trim', box([0.9, 0.3, 0.02], [0, 0.43, -0.8])],
    ['trim', box([0.98, 0.05, 0.8], [0, 0.325, -0.21])],
    // 保險桿的三個托架。
    ...steps(-1, 1, 2).map((side): Pieces[number] => ['trim', box([0.03, 0.022, 0.05], side === 0 ? [0, 0.535, -1.449] : [side * 0.365, 0.408, -1.2])]),
  ];
}
