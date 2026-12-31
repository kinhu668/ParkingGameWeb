// 家用的大廂型車：兩側。矮的車窗下緣、黑色的門柱、前擋柱子後面的三角窗、兩側都是電動滑門（底下有滑軌），後窗繞過車角接到尾門。
// 側面的輪廓都用 [z, 高度] 畫，兩側共用；後窗與滑軌跨到車尾那一片鈑金上。
import type { VehicleDetail } from '../render/quality';
import type { TallCarBody } from './tallCarBody';
import { createDoorMirror, fitHandle, type Side } from './tallCarParts';
import { coarse, createBead, curve, type Corners, type Neighbour } from './tallCarSkin';
import type { Outline, Pieces } from './vanSheet';

/** 車窗那一長條：窗框、門柱、窗底下的飾條都是黑的；車尾收在尾門的縫與尾燈的上緣。 */
const WINDOW_BAND: Outline = [
  [-1.42, 1.032], [-0.96, 1.062], [-0.45, 1.083], [0.4, 1.1], [1.172, 1.13], [1.45, 1.16], [1.8, 1.232], [1.925, 1.27], [1.96, 1.302], [2.135, 1.306],
  [2.072, 1.505], [1.992, 1.694], [1.775, 1.662], [1.726, 1.659], [1.62, 1.684], [1.15, 1.682], [0.13, 1.664], [-0.2, 1.652], [-0.38, 1.634], [-0.5, 1.6], [-0.7, 1.493], [-0.9, 1.373], [-1.33, 1.1],
];
const FRONT_QUARTER: Corners = [[-1.36, 1.063, 0.008], [-0.99, 1.09, 0.02], [-0.935, 1.18, 0], [-0.82, 1.32, 0], [-0.71, 1.448, 0.012], [-0.9, 1.342, 0], [-1.14, 1.19, 0]];
const FRONT_GLASS: Corners = [[-0.888, 1.103, 0.02], [0.002, 1.128, 0.015], [0.036, 1.634, 0.015], [-0.2, 1.624, 0], [-0.36, 1.606, 0.03], [-0.462, 1.578, 0.03], [-0.567, 1.478, 0], [-0.722, 1.316, 0], [-0.842, 1.178, 0]];
const SLIDE_GLASS: Corners = [[0.206, 1.13, 0.015], [1.02, 1.16, 0.015], [1.05, 1.65, 0.015], [0.234, 1.636, 0.015]];
/** 後窗：前緣貼著滑門的縫，後面整片包到尾門旁邊；下緣往車尾揚起來，上緣有一個小小的缺口。 */
const REAR_GLASS: Outline = [
  [1.186, 1.157], [1.45, 1.184], [1.8, 1.255], [1.915, 1.293], [1.975, 1.318], [2.1, 1.322], [2.04, 1.5], [1.972, 1.68], [1.775, 1.65], [1.726, 1.647], [1.62, 1.672], [1.182, 1.67],
];
const FRONT_DOOR: Outline = [
  [-0.93, 0.296], [-0.945, 0.36], [-1, 0.5], [-1.065, 0.64], [-1.098, 0.78], [-1.09, 0.9], [-1.035, 1], [-0.965, 1.06], [-0.915, 1.13], [-0.8, 1.29], [-0.65, 1.46], [-0.52, 1.594], [-0.42, 1.648], [-0.2, 1.676], [0.09, 1.692],
];
/** 滑門的縫：前緣也是前門的後緣，後緣在輪拱上面往後鼓。 */
const SLIDING_DOOR: Outline = [
  [0.16, 0.296], [0.14, 0.45], [0.115, 0.7], [0.1, 0.9], [0.098, 1.09], [0.113, 1.4], [0.13, 1.66], [0.143, 1.692], [0.18, 1.7], [1.08, 1.722], [1.125, 1.714], [1.146, 1.68], [1.16, 1.4], [1.172, 1.14], [1.2, 1.08], [1.252, 1.015], [1.262, 0.95], [1.248, 0.872], [1.195, 0.775], [1.107, 0.667], [1.02, 0.555], [0.99, 0.49], [0.972, 0.4], [0.968, 0.296],
];
const RAIL: Outline = [[1.262, 1.016], [1.7, 1.031], [2.092, 1.043], [2.096, 1.072], [1.7, 1.061], [1.262, 1.046]];
const FUEL_LID: Corners = [[1.545, 0.855, 0.03], [1.715, 0.86, 0.03], [1.715, 0.993, 0.03], [1.545, 0.988, 0.03]];

function fitSide(body: TallCarBody, side: Side): void {
  const { hull, tail, shape, tailEndM, detail } = body;
  const high = detail === 'high';
  const own = (outline: Outline): Outline => (high ? outline : coarse(outline, 0.012)).map(([zM, yM]) => [side * shape.hullAtZ(zM, yM), yM] as const);
  const smooth = (outline: Outline): Outline => own(high ? curve(outline, 2) : outline);
  /** 車尾那一片上的同一點。 */
  const toTail: Neighbour = {
    skin: tail,
    across: ([u, yM]) => [side * shape.tailAtZ(shape.onHull(u, yM, 0)[2], yM), yM],
    back: ({ y, z }) => [side * shape.hullAtZ(z, y), y],
  };
  hull.dye(own(WINDOW_BAND), 'trim', toTail).dye(own(REAR_GLASS), 'glass', toTail).dye(own(hull.round(FRONT_QUARTER)), 'glass');
  for (const corners of [FRONT_GLASS, SLIDE_GLASS]) {
    hull.press(own(hull.round(corners)), { lipM: 0.008, proudM: -0.006, wall: 'trim', floor: 'glass' });
  }
  hull.press(own(RAIL), { lipM: 0.003, proudM: -0.015, wall: 'trim' }, toTail);
  hull.gap(smooth(FRONT_DOOR), true).gap(smooth(SLIDING_DOOR), true).gap(own([[-0.93, 0.296], [0.02, 0.292], [0.968, 0.296]]), true, 0.0045);
  if (high) {
    // 三角窗與前門玻璃之間的窗框，往外鼓的一條。
    hull.add('trim', createBead(hull.place, own([[-0.94, 1.09], [-0.888, 1.18], [-0.77, 1.32], [-0.62, 1.482], [-0.53, 1.572]]), [[-0.014, -0.002], [-0.01, 0.004], [0.01, 0.004], [0.014, -0.002]]));
  }
  for (const [zM, yM] of [[-0.151, 0.957], [0.247, 0.962]] as const) {
    fitHandle(hull, side * shape.hullAtZ(zM, yM), yM);
  }
  // 後保險桿的上緣：輪拱上面往後走到車尾。
  const seamZM = shape.onTail(tailEndM, 0.68, 0)[2];
  hull.gap(own([[1.7, 0.664], [seamZM, 0.6775]]), true, 0.004);
  tail.gap(own([[seamZM, 0.6775], [2.02, 0.683]]).map(toTail.across).concat([[side * 0.843, 0.692], [side * 0.687, 0.693]]), true, 0.004);
  if (side < 0) {
    hull.gap(own(hull.round(FUEL_LID)), false, 0.004);
  }
}

export function fitBoxvanSides(body: TallCarBody, detail: VehicleDetail): Pieces {
  return ([1, -1] as const).flatMap((side): Pieces => {
    fitSide(body, side);
    return createDoorMirror(side, [0.8613, 1.205, -0.735], [0.076, 0.068, 0.1], 0.785, detail, 0.42);
  });
}
