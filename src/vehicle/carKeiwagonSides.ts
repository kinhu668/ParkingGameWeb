// 軽自動車的高頂旅行車：兩側。黑柱子的一長條車窗、前門與電動滑門、車尾的滑軌槽、左側的加油口、後視鏡。
// 側面的輪廓都用 [z, 高度] 畫，兩側共用；分左右的只有加油口。
import type { VehicleDetail } from '../render/quality';
import type { TallCarBody } from './tallCarBody';
import { createDoorMirror, fitHandle, type Side } from './tallCarParts';
import { type Corners, type Skin } from './tallCarSkin';
import { disc, type Outline, type Pieces } from './vanSheet';

/** 車窗那一長條：前擋的柱子、門框、門柱都是黑的，一直到後窗後緣。 */
const WINDOW_BAND: Outline = [
  [-1.25, 1.104], [-0.84, 1.104], [-0.4, 1.118], [0.06, 1.137], [0.58, 1.156], [1, 1.174], [1.27, 1.196], [1.332, 1.216], [1.353, 1.275], [1.352, 1.436], [1.33, 1.568], [1.29, 1.606],
  [1.19, 1.642], [1.09, 1.652], [0.69, 1.662], [0.056, 1.655], [-0.418, 1.648],
  // 柱頂捲進車頂的地方在攤平的座標裡擠成一小段：這幾點要準，黑邊才接得上前擋上緣。
  [-0.7, 1.63], [-0.772, 1.6185], [-0.8036, 1.6115], [-0.8117, 1.601], [-0.8231, 1.5796], [-0.85, 1.55], [-1.25, 1.55],
];
const GLASSES: readonly Corners[] = [
  // 前擋柱子後面多一塊斜的小窗。
  [[-0.9, 1.128, 0.03], [-0.805, 1.128, 0.02], [-0.592, 1.622, 0.012], [-0.735, 1.614, 0.012], [-0.95, 1.2, 0.04]],
  [[-0.642, 1.131, 0.02], [0.002, 1.153, 0.012], [0.046, 1.638, 0.012], [-0.527, 1.633, 0.02]],
  [[0.215, 1.162, 0.012], [0.83, 1.186, 0.012], [0.862, 1.645, 0.012], [0.262, 1.641, 0.012]],
  [[0.945, 1.19, 0.012], [1.268, 1.212, 0.05], [1.33, 1.232, 0.05], [1.338, 1.436, 0.05], [1.31, 1.578, 0.06], [1.17, 1.634, 0.04], [0.985, 1.642, 0.012]],
];
const FRONT_DOOR: Outline = [[-0.84, 1.1], [-0.868, 1.04], [-0.874, 0.93], [-0.862, 0.62], [-0.858, 0.34], [0.1, 0.34], [0.108, 1.128]];
const SLIDING_DOOR: Outline = [[0.1, 0.34], [0.885, 0.34], [0.93, 0.47], [1.005, 0.6], [1.034, 0.72], [1.012, 0.8], [1.036, 0.96], [0.962, 1.165]];
/** 滑軌：門柱後面開始、到尾燈下面的一道槽，前端是滾輪進出的缺口。 */
const RAIL: Outline = [[1.05, 0.712], [1.1, 0.727], [1.622, 0.7365], [1.626, 0.748], [1.1, 0.7405], [1.05, 0.74]];

/** 把 [z, 高度] 換成鈑金上的 (u, v)。 */
const along = (shape: TallCarBody['shape'], side: Side, outline: Outline): Outline => outline.map(([zM, yM]) => [side * shape.hullAtZ(zM, yM), yM] as const);

function fitSide(hull: Skin, { shape, detail }: TallCarBody, side: Side): void {
  const high = detail === 'high';
  const own = (outline: Outline): Outline => along(shape, side, outline);
  // 雙色車的車頂一直包到車窗上緣，接縫從後窗的後角往後走。
  hull.dye(own([[-1.3, 1.572], [2, 1.572], [2, 2], [-1.3, 2]]), 'accent').dye(own(WINDOW_BAND), 'trim');
  for (const glass of GLASSES) {
    hull.press(own(hull.round(glass)), { lipM: 0.004, proudM: -0.006, wall: 'trim', floor: 'glass' });
  }
  for (const zM of [-0.13, 0.27]) {
    fitHandle(hull, side * shape.hullAtZ(zM, 1), zM < 0 ? 1.0 : 1.012);
  }
  hull.press(own(RAIL), { lipM: 0.002, proudM: -0.014, wall: 'trim' });
  hull.gap(own(FRONT_DOOR), true).gap(own(SLIDING_DOOR), true);
  if (side < 0) {
    hull.gap(own(disc(1.4, 1.018, 0.084, 0.082, high ? 16 : 10)), false, 0.004);
  }
  // 滑軌上面的飾板縫、後保險桿與葉子板的縫。
  hull.gap(own([[1.036, 0.888], [1.55, 0.912]]), true, 0.004).gap(own([[1.535, 0.5], [1.545, 0.6], [1.556, 0.655]]), true, 0.004);
}

export function fitKeiwagonSides(body: TallCarBody, detail: VehicleDetail): Pieces {
  const { hull } = body;
  return ([1, -1] as const).flatMap((side): Pieces => {
    fitSide(hull, body, side);
    return createDoorMirror(side, [0.7506, 1.19, -0.565], [0.08, 0.08, 0.062], 0.685, detail);
  });
}
