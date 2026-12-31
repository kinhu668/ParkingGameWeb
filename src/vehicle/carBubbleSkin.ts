// 圓頂小車的鈑金：曲面（carBubbleShape.ts）取樣成一張網，分成車頭、車頂、車尾、右側四片（左側鏡射）。
// 相鄰兩片共用邊界上的點與法線，接起來沒有縫；每一片有自己的二維座標，窗洞、縫、燈座就畫在上面（vanSheet.ts 的裁切）。
import { Vector3 } from 'three';
import type { VehicleDetail } from '../render/quality';
import { flippedSkin, onFacets, tilted, woven, type Skin, type View } from './carBubbleNet';
import { skinNormal, skinPoint } from './carBubbleShape';
import { steps } from './carFittings';
import type { Place } from './carModelKit';
import { spline } from './carShell';
import type { Sheet } from './vanSheet';

/** 車頭、車尾斜斜地看：直立的鼻子與躺平的引擎蓋在同一片裡都不會壓扁。 */
const FRONT_TILT_RAD = (40 * Math.PI) / 180;
const REAR_TILT_RAD = (35 * Math.PI) / 180;
const VIEWS = {
  /** u = x、v = 沿車頭往上往後。 */
  front: tilted(FRONT_TILT_RAD, -1),
  /** u = x、v = z。 */
  roof: { u: new Vector3(1, 0, 0), v: new Vector3(0, 0, 1), from: new Vector3(0, 1, 0) },
  /** u = x、v = 沿車尾往上往前。 */
  rear: tilted(REAR_TILT_RAD, 1),
  /** 右側：u = z、v = 高度。 */
  side: { u: new Vector3(0, 0, 1), v: new Vector3(0, 1, 0), from: new Vector3(1, 0, 0) },
} as const satisfies Record<string, View>;
type PanelId = keyof typeof VIEWS;

/** 車外、離車身最遠的地方，從那裡看進來。 */
const FAR_M = 1.6;

/** 鈑金上的一點（u、v 是那一片的座標），往外凸 proudM。 */
export function onPanel(id: PanelId): Place {
  const { u: alongU, v: alongV, from } = VIEWS[id];
  const toward = from.clone().negate();
  return (u, v, proudM) => {
    const start = alongU.clone().multiplyScalar(u).addScaledVector(alongV, v).addScaledVector(from, FAR_M);
    const at = skinPoint(start, toward);
    if (proudM !== 0) {
      at.addScaledVector(skinNormal(at), proudM);
    }
    return [at.x, at.y, at.z];
  };
}

/** 照片上量到的點（車的本地座標）在那一片上的 u、v。 */
function panelUv(id: PanelId, x: number, y: number, z: number): [number, number] {
  const at = new Vector3(x, y, z);
  return [at.dot(VIEWS[id].u), at.dot(VIEWS[id].v)];
}

/** 做好的那一片鈑金上的一點；落在這一片外面的（門縫的兩端、輪拱的下緣）照真正的曲面。 */
export const onSheet = (id: PanelId, sheet: Sheet): Place => onFacets(sheet, onPanel(id));

/** 右側與車頭、車頂、車尾的分界 [z, 高度]：葉子板的外肩、A 柱、車頂的膠條，再順著後窗旁邊下來到車尾的轉角。 */
const EDGE_Y = spline([
  [-1.17, 0.69], [-1.08, 0.725], [-0.95, 0.75], [-0.75, 0.77], [-0.6, 0.79], [-0.5, 0.835], [-0.44, 0.885], [-0.395, 0.95], [-0.34, 1.06],
  [-0.28, 1.16], [-0.22, 1.225], [-0.16, 1.263], [-0.09, 1.279], [0.07, 1.278], [0.264, 1.265], [0.433, 1.25], [0.572, 1.231], [0.684, 1.204],
  [0.772, 1.171], [0.836, 1.139], [0.94, 1.064], [1.02, 0.985], [1.05, 0.935], [1.07, 0.88], [1.088, 0.832], [1.105, 0.797], [1.125, 0.76], [1.15, 0.722], [1.178, 0.69], [1.2, 0.65], [1.24, 0.56],
]);
/** 右側的下緣：車頭車尾低，兩個輪子之間是門檻。 */
const FOOT_Y = spline([[-1.17, 0.35], [-1.13, 0.335], [-0.62, 0.305], [-0.56, 0.335], [0.55, 0.335], [0.61, 0.275], [1.15, 0.265], [1.24, 0.27]]);
/** 葉子板與車艙相接的那條凹線：這裡彎得最急，網格的橫線順著它走、排得密，反光才不會變成鋸齒。 */
const WAIST_Y = spline([[-1.17, 0.57], [-1, 0.63], [-0.75, 0.68], [-0.55, 0.74], [-0.42, 0.82], [-0.25, 0.815], [0, 0.75], [0.3, 0.695], [0.55, 0.7], [0.8, 0.74], [1, 0.76], [1.1, 0.67], [1.24, 0.46]]);
/** 右側的一行由下往上第幾成是哪個高度。 */
function heightsAt(zM: number, rows: number): number[] {
  const [footM, waistM, edgeM] = [FOOT_Y(zM), WAIST_Y(zM), EDGE_Y(zM)];
  const climb = spline([[0, footM], [0.42, waistM - 0.05], [0.68, waistM + 0.05], [1, edgeM]]);
  return steps(0, 1, rows).map(climb);
}
/** 車頂那一片從第幾站到第幾站：前緣在擋風玻璃上面，後緣是後窗的上緣。 */
const ROOF_FROM_ZM = -0.09;
const ROOF_TO_ZM = 0.85;
/** 中線上車頂的前後緣 [高度, z]；車頭、車尾的下緣離地多高。 */
const ROOF_MIDDLE = { front: [1.313, -0.172], rear: [1.156, 0.863] } as const;
const END_FOOT_Y = { front: 0.34, rear: 0.275 } as const;

/** 網格：右側有哪幾站、一站由下到上分幾格；其他三片從中線到邊界在哪幾成的地方有直線（葉子板與車頂的邊彎得急，排得密）。 */
const GRID = {
  high: {
    zs: [
      -1.17, -1.09, -1.01, -0.92, -0.82, -0.72, -0.62, -0.54, -0.47, -0.41, -0.355, -0.3, -0.235, -0.16, ROOF_FROM_ZM,
      0.04, 0.17, 0.3, 0.43, 0.55, 0.66, 0.76, ROOF_TO_ZM, 0.925, 0.995, 1.05, 1.085, 1.13, 1.185, 1.24,
    ],
    rows: 10,
    shares: [0, 0.24, 0.45, 0.62, 0.76, 0.89],
  },
  low: {
    zs: [-1.17, -1.02, -0.84, -0.63, -0.48, -0.37, -0.27, -0.155, ROOF_FROM_ZM, 0.15, 0.39, 0.62, ROOF_TO_ZM, 0.975, 1.05, 1.105, 1.185, 1.24],
    rows: 6,
    shares: [0, 0.34, 0.62, 0.83],
  },
} as const satisfies Record<VehicleDetail, unknown>;

type Row = readonly Skin[];

const skinAt = (id: PanelId, u: number, v: number): Skin => {
  const at = new Vector3(...onPanel(id)(u, v, 0));
  return { at, normal: skinNormal(at) };
};

/** 橫過車身的一排點：兩端是右側邊界上的點與它的鏡射，中間各在 vAt（從中線算起第幾成）的地方，左右對稱。 */
function acrossRow(id: PanelId, edge: Skin, shares: readonly number[], vAt: (share: number) => number): Row {
  const right = [...shares.map((share) => skinAt(id, share * edge.at.x, vAt(share))), edge];
  return [...right.slice(1).reverse().map(flippedSkin), ...right];
}

/** 整台車的鈑金，還沒開洞。 */
export function createBubblePanels(detail: VehicleDetail): Record<PanelId, Sheet> {
  const { zs, rows, shares } = GRID[detail];
  const side = zs.map((zM) => heightsAt(zM, rows).map((yM) => skinAt('side', zM, yM)));
  const tops = side.flatMap((column) => column.slice(-1));
  const [roofFrom, roofTo] = [ROOF_FROM_ZM, ROOF_TO_ZM].map((zM) => zs.findIndex((at) => at === zM)) as [number, number];

  /** 車頭或車尾：沿著邊界由下往上一排一排。邊界的前 rows 格是右側的第一行（或最後一行），其餘是右側的上緣。 */
  const endRows = (id: 'front' | 'rear', edge: readonly Skin[]): Row[] => {
    const vOf = ({ at }: Skin): number => at.dot(VIEWS[id].v);
    const ahead = new Vector3(0, 0, id === 'front' ? -1 : 1);
    /** 下緣是水平的：從正前方看，x 的地方離地 END_FOOT_Y。 */
    const footV = (x: number): number =>
      skinPoint(ahead.clone().multiplyScalar(FAR_M).add(new Vector3(x, END_FOOT_Y[id], 0)), ahead.clone().negate()).dot(VIEWS[id].v);
    const [lowest, corner, highest] = [edge[0], edge[rows], edge.at(-1)].map((skin) => (skin === undefined ? 0 : vOf(skin))) as [number, number, number];
    const [roofYM, roofZM] = ROOF_MIDDLE[id];
    const topV = panelUv(id, 0, roofYM, roofZM)[1];
    /** 邊界在 v 的那一排，中線在哪裡；兩者之間是拋物線。 */
    const slanted = (v: number, share: number): number => {
      const middleV = footV(0) + ((topV - footV(0)) * (v - lowest)) / (highest - lowest);
      return middleV + (v - middleV) * share ** 2;
    };
    return edge.map((skin, index) => {
      const v = vOf(skin);
      return acrossRow(id, skin, shares, (share) => {
        const lowV = footV(share * skin.at.x);
        return index < rows ? lowV + ((slanted(corner, share) - lowV) * (v - lowest)) / (corner - lowest) : slanted(v, share);
      });
    });
  };
  const front = endRows('front', [...(side[0] ?? []), ...tops.slice(1, roofFrom + 1)]);
  const rear = endRows('rear', [...(side.at(-1) ?? []), ...tops.slice(roofTo, -1).reverse()]);
  // 車頂的頭尾兩排就是車頭、車尾最上面的一排；中間的每一排都在同一個 z，往兩側慢慢彎到邊界上。
  const [fromZM, toZM] = [ROOF_MIDDLE.front[1], ROOF_MIDDLE.rear[1]];
  const roof = tops.slice(roofFrom + 1, roofTo).map((skin) => {
    const middleZM = fromZM + ((toZM - fromZM) * (skin.at.z - ROOF_FROM_ZM)) / (ROOF_TO_ZM - ROOF_FROM_ZM);
    return acrossRow('roof', skin, shares, (share) => middleZM + (skin.at.z - middleZM) * share ** 2);
  });
  return {
    front: woven(VIEWS.front, front),
    roof: woven(VIEWS.roof, [front.at(-1) ?? [], ...roof, rear.at(-1) ?? []]),
    rear: woven(VIEWS.rear, rear),
    side: woven(VIEWS.side, side),
  };
}
