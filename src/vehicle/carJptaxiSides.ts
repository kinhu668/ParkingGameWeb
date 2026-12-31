// 高車頂的日本計程車：兩側。左側是電動滑門（底下有滑軌的縫）、右側是一般的車門；車窗下面一條鍍鉻、鍍鉻的門把，前葉子板上的後視鏡。
// 側面的輪廓都用 [z, 高度] 畫，兩側共用；最後一扇窗跨到車尾那一片鈑金上。
import type { VehicleDetail } from '../render/quality';
import { steps } from './carFittings';
import { createLoft } from './carModelKit';
import type { TallCarBody } from './tallCarBody';
import { createMirrorHead, fitHandle, type Side } from './tallCarParts';
import { beadProfile, createBead, curve, type Corners, type Neighbour, type Skin } from './tallCarSkin';
import { createPad, inset, roundedBox, type Outline, type Pieces } from './vanSheet';

const FRONT_GLASS: Corners = [[-0.93, 1.012, 0.01], [-0.02, 1.047, 0.02], [-0.026, 1.528, 0.015], [-0.36, 1.517, 0.04], [-0.449, 1.498, 0.03], [-0.668, 1.273, 0]];
const REAR_GLASS: Corners = [[0.2, 1.072, 0.05], [1.07, 1.093, 0.05], [1.04, 1.518, 0.03], [0.213, 1.488, 0.03]];
const QUARTER_GLASS: Corners = [[1.285, 1.103, 0.07], [1.797, 1.113, 0.012], [1.612, 1.524, 0.02], [1.254, 1.546, 0.012]];
/** 後門的窗框：往外鼓的一圈，比前門的窗高得多。 */
const SASH: Outline = [
  [0.226, 1.05], [0.189, 1.062], [0.168, 1.092], [0.162, 1.15], [0.172, 1.48], [0.18, 1.59], [0.19, 1.625], [0.216, 1.646], [0.26, 1.653],
  [0.98, 1.663], [1.025, 1.657], [1.054, 1.635], [1.07, 1.6], [1.092, 1.45], [1.12, 1.16], [1.119, 1.115], [1.102, 1.085], [1.06, 1.073],
];
/** 前門的縫：上緣往前，沿著前擋的柱子下來。 */
const FRONT_DOOR: Outline = [
  [0.054, 1.571], [-0.2, 1.573], [-0.36, 1.557], [-0.44, 1.527], [-0.5, 1.475], [-0.74, 1.245], [-0.96, 1.028], [-1.005, 0.955], [-1.006, 0.75], [-0.985, 0.5], [-0.965, 0.3],
];
/** 後門一整圈，前緣也是前門的後緣；上緣切進車頂的圓角。 */
const REAR_DOOR: Outline = [
  [0.034, 0.3], [0.043, 0.68], [0.024, 0.973], [0.03, 1.214], [0.054, 1.571], [0.095, 1.665], [0.17, 1.708], [0.28, 1.714], [0.95, 1.717], [1.05, 1.707], [1.096, 1.655], [1.17, 1.294], [1.22, 0.967], [1.236, 0.8], [1.222, 0.727], [1.17, 0.69], [1.095, 0.635], [1.03, 0.545], [0.98, 0.43], [0.967, 0.3],
];
/** 車窗下面的鍍鉻飾條，一路到尾燈。 */
const BELT: Outline = [[-1.022, 0.98], [-0.48, 1.002], [0.014, 1.027], [0.6, 1.049], [1.214, 1.068]];
/** 前葉子板上的後視鏡：外緣就是全車最寬的地方。 */
const MIRROR = { at: [0.8183, 1.085, -1.61], half: [0.0885, 0.052, 0.05] } as const;

function fitSide(body: TallCarBody, side: Side): void {
  const { hull, tail, shape, tailEndM, detail } = body;
  const high = detail === 'high';
  const own = (outline: Outline): Outline => outline.map(([zM, yM]) => [side * shape.hullAtZ(zM, yM), yM] as const);
  const smooth = (outline: Outline): Outline => own(high ? curve(outline, 2) : outline);
  /** 車尾那一片上的同一點。 */
  const toTail: Neighbour = {
    skin: tail,
    across: ([u, yM]) => [side * shape.tailAtZ(shape.onHull(u, yM, 0)[2], yM), yM],
    back: ({ y, z }) => [side * shape.hullAtZ(z, y), y],
  };
  for (const corners of [FRONT_GLASS, REAR_GLASS, QUARTER_GLASS]) {
    // 玻璃四周一圈黑色的窗框膠條，往裡斜下去。
    hull.press(own(high ? inset(hull.round(corners), -0.016) : hull.round(corners)), { lipM: 0.019, proudM: -0.006, wall: 'trim', floor: 'glass' }, corners === QUARTER_GLASS ? toTail : undefined);
  }
  hull
    .add('trim', createBead(hull.place, own([[0.925, 1.088], [0.913, 1.514]]), [[-0.012, -0.004], [-0.011, 0.001], [0.011, 0.001], [0.012, -0.004]]))
    .gap(smooth(FRONT_DOOR), true)
    .gap(smooth(REAR_DOOR), true)
    // 門檻上一條亮的踏板飾條、前葉子板上的側燈。
    .add('chrome', createBead(hull.place, own([[0.03, 0.252], [0.92, 0.273]]), beadProfile(0.02, 0.005)))
    .add('reverseLight', createPad(hull.place, own(roundedBox(-1.2, -1.126, 0.827, 0.871, 0.012, high ? 2 : 1)), -0.002, 0.007, 0.004));
  if (high) {
    hull.add('paint', createBead(hull.place, own(SASH), [[-0.012, -0.001], [-0.004, 0.0045], [0.004, 0.0045], [0.012, -0.001]], { closed: true }));
  }
  const handles = side > 0 ? [[-0.13, 0.883], [0.95, 0.9]] as const : [[-0.13, 0.883], [0.17, 0.894]] as const;
  for (const [zM, yM] of handles) {
    fitHandle(hull, side * shape.hullAtZ(zM, yM), yM, 'chrome', 0.215);
  }
  /** 跨過車尾接縫的一條線：前半段貼在側面，後半段貼在車尾那一片上；joint 是接縫在那個高度的點。 */
  const joint = (yM: number): readonly [number, number] => [shape.onTail(tailEndM, yM, 0)[2], yM];
  const across = (front: Outline, rear: Outline, draw: (skin: Skin, path: Outline) => void): void => {
    draw(hull, own(front));
    draw(tail, own(rear).map(toTail.across));
  };
  const seam = (skin: Skin, path: Outline): void => {
    skin.gap(path, true, 0.004);
  };
  across([...BELT, joint(1.0765)], [joint(1.0765), [1.79, 1.0805]], (skin, path) => skin.bead('chrome', path, beadProfile(0.014, 0.006)));
  if (side < 0) {
    // 滑軌：滑門後緣到尾門。
    across([[1.232, 0.747], joint(0.752)], [joint(0.752), [2, 0.758], [2.1, 0.762], [2.163, 0.766]], seam);
  } else {
    // 加氣口的蓋子，在後輪拱的後上方。
    across([joint(0.655), [1.69, 0.66], [1.652, 0.71], [1.64, 0.745], [1.66, 0.76], joint(0.764)], [joint(0.764), [1.85, 0.768], [1.866, 0.75], [1.835, 0.665], [1.82, 0.655], joint(0.655)], seam);
  }
}

/** 前葉子板上的後視鏡：鍍鉻的殼、從內側往下彎到葉子板上的黑色支架。 */
function createFenderMirror(side: Side, detail: VehicleDetail): Pieces {
  const rings = ([[0.752, 1.062, 0.017], [0.744, 1.02, 0.02], [0.72, 0.962, 0.036]] as const).map(([xM, yM, radiusM]) =>
    steps(0, 2 * Math.PI, detail === 'high' ? 8 : 4).slice(1).map((angleRad) => [side * xM + radiusM * Math.cos(angleRad), yM, MIRROR.at[2] + 0.01 + radiusM * Math.sin(angleRad)] as const),
  );
  return [...createMirrorHead(side, MIRROR.at, MIRROR.half, 'chrome', detail), ['trim', createLoft(rings)]];
}

export function fitJptaxiSides(body: TallCarBody, detail: VehicleDetail): Pieces {
  return ([1, -1] as const).flatMap((side): Pieces => {
    fitSide(body, side);
    return createFenderMirror(side, detail);
  });
}
