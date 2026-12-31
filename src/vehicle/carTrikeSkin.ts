// 三輪貨車駕駛室的鈑金：曲面（carTrikeShape.ts）取樣成幾張網，每一片有自己的二維座標，窗洞、縫、燈座就畫在上面。
// 船頭與燈臂只做右半邊；車艙從擋風玻璃的中線繞過 A 柱、車門、後角到後牆的中線是同一張網，再分成前、側、後、頂四片，
// 相鄰兩片共用邊界上的點與法線，接起來沒有縫。
import { Vector3 } from 'three';
import type { VehicleDetail } from '../render/quality';
import { flippedSkin, tilted, woven, type Skin, type View } from './carBubbleNet';
import { armSkin, cabinSkin, DOOR_ZM, hoodSkin, LAMP_ZM, roofYM, screenZM, sideXM, skirtSkin } from './carTrikeShape';
import { mix } from './carSurferKit';
import type { Sheet } from './vanSheet';

/** 船頭從右前上方斜斜地看：引擎蓋、鼻子、側面在同一片裡都不會壓扁。 */
const NOSE_FROM = new Vector3(0.52, 0.42, -0.74).normalize();
const NOSE_U = new Vector3(0, 1, 0).cross(NOSE_FROM).negate().normalize();
export const TRIKE_VIEWS = {
  nose: { u: NOSE_U, v: NOSE_FROM.clone().cross(NOSE_U), from: NOSE_FROM },
  /** 順著擋風玻璃的斜度看：u = x、v = 沿玻璃往上。 */
  front: tilted((26 * Math.PI) / 180, -1),
  /** 右側：u = z、v = 高度。 */
  side: { u: new Vector3(0, 0, 1), v: new Vector3(0, 1, 0), from: new Vector3(1, 0, 0) },
  /** u = x、v = 高度。 */
  back: tilted(0, 1),
  roof: { u: new Vector3(1, 0, 0), v: new Vector3(0, 0, 1), from: new Vector3(0, 1, 0) },
} as const satisfies Record<string, View>;

/** 船頭由下往上：先是跟著裙板走的幾排 [下緣到稜的第幾成, 再往上多少]，再來是 [門縫上的高度, 中線上的高度]。最上面一排伸到前圍底下。 */
const NOSE_NET = {
  high: {
    skirt: [[0, 0], [0.5, 0], [1, -0.007], [1, 0.006], [1, 0.045], [1, 0.095]],
    hood: [[0.56, 0.692], [0.625, 0.73], [0.685, 0.768], [0.737, 0.804], [0.782, 0.838], [0.819, 0.867], [0.85, 0.893], [0.872, 0.911], [0.885, 0.92]],
    across: [0, 0.09, 0.18, 0.27, 0.36, 0.45, 0.54, 0.63, 0.72, 0.81, 0.9, 1],
  },
  low: {
    skirt: [[0, 0], [1, -0.007], [1, 0.006], [1, 0.08]],
    hood: [[0.6, 0.715], [0.7, 0.78], [0.78, 0.836], [0.833, 0.879], [0.87, 0.909], [0.885, 0.92]],
    across: [0, 0.16, 0.32, 0.48, 0.64, 0.82, 1],
  },
} as const satisfies Record<VehicleDetail, unknown>;

/** 燈臂：由燈口往後的每一圈在哪裡（0 = 燈口、1 = 門縫），一圈由下緣繞過外側到引擎蓋上（度）。 */
export const ARM_NET = {
  high: { shares: [0, 0.14, 0.34, 0.56, 0.78, 1], turns: [-90, -78, -66, -55, -46, -34, -18, 2, 22, 42, 62, 82, 100, 118, 136, 154, 172] },
  low: { shares: [0, 0.4, 1], turns: [-84, -62, -46, -20, 14, 48, 84, 122, 160] },
} as const satisfies Record<VehicleDetail, unknown>;
/** 燈臂往後只到門縫：再過去會蓋住那條縫。 */
const ARM_REAR_ZM = DOOR_ZM - 0.002;

/** 車艙的牆分幾段：玻璃、車門、後牆各在哪幾成，由腰到車頂的邊在哪幾成的高度；車頂往中線收幾圈；腰以下的車門有哪幾排。 */
const CABIN_NET = {
  high: { front: [0, 0.25, 0.5, 0.75, 1], corner: [0.25, 0.5, 0.75], side: [0.2, 0.42, 0.65, 0.86], climb: [0, 0.12, 0.3, 0.5, 0.7, 0.86, 1], roll: [0.25, 0.5, 0.75], roof: [0, 0.4, 1], door: [0.29, 0.35, 0.44, 0.56, 0.69, 0.8] },
  low: { front: [0, 0.5, 1], corner: [0.5], side: [0.35, 0.7], climb: [0, 0.2, 0.5, 0.8, 1], roll: [0.5], roof: [0, 0.5, 1], door: [0.29, 0.41, 0.57, 0.75] },
} as const satisfies Record<VehicleDetail, unknown>;
/** 牆角、車頂邊的圓角中心離牆多遠。 */
const CORNER_M = 0.05;
const REAR_CORE_ZM = 0.135;
/** 牆的下緣：前圍插進引擎蓋底下（中線、A 柱），後牆插進貨斗前板後面。 */
const FOOT_YM = { middle: 0.9, pillar: 0.86, rear: 0.83 } as const;
/** 車艙的一行：從車艙裡的哪裡（某個高度）往哪個方位看出去。 */
interface Column {
  readonly turn: number;
  readonly from: (y: number) => readonly [x: number, z: number];
  /** 腰以下的車門，這一行在哪一個 z；前牆、後牆沒有。 */
  readonly doorZM?: number;
}

function cabinColumns(detail: VehicleDetail): Column[] {
  const { front, corner, side } = CABIN_NET[detail];
  const pillar = (y: number): readonly [number, number] => {
    const x = sideXM(y, screenZM(0.5, y)) - CORNER_M;
    return [x, screenZM(x, y) + CORNER_M];
  };
  const rearX = (y: number): number => sideXM(y, REAR_CORE_ZM) - CORNER_M;
  const doorFrom = DOOR_ZM + 0.035;
  return [
    ...front.map((share): Column => ({ turn: 0, from: (y) => [share * pillar(y)[0], pillar(y)[1]] })),
    ...corner.map((turn): Column => ({ turn, from: pillar, doorZM: DOOR_ZM + Math.max(turn - 0.5, 0) * 0.05 })),
    ...[0, ...side, 1].map((share): Column => ({ turn: 1, from: (y) => [pillar(y)[0] - 0.05, mix(pillar(y)[1], REAR_CORE_ZM, share)], doorZM: mix(doorFrom, REAR_CORE_ZM, share) })),
    ...corner.map((turn): Column => ({ turn: 1 + turn, from: (y) => [rearX(y), REAR_CORE_ZM], doorZM: REAR_CORE_ZM })),
    ...[...front].reverse().map((share): Column => ({ turn: 2, from: (y) => [share * rearX(y), REAR_CORE_ZM] })),
  ];
}

export interface TrikePanels {
  /** 右半邊的船頭與燈臂。 */
  readonly nose: Sheet;
  readonly arm: Sheet;
  readonly front: Sheet;
  /** 右側：車門與後面的柱子。 */
  readonly side: Sheet;
  readonly back: Sheet;
  readonly roof: Sheet;
  /** 車門的前緣（右側），由下往上：前、側兩片的分界。 */
  readonly doorEdge: readonly Skin[];
}

/** 整個駕駛室的鈑金，還沒開洞。 */
export function createTrikePanels(detail: VehicleDetail): TrikePanels {
  const { skirt, hood, across } = NOSE_NET[detail];
  const nose = [
    ...skirt.map(([share, upM]) => across.map((at) => skirtSkin(at, share, upM))),
    ...hood.map(([doorYM, middleYM]) => across.map((at) => hoodSkin(at, doorYM, middleYM))),
  ];
  const { shares, turns } = ARM_NET[detail];
  const arm = shares.map((share) => turns.map((turnDeg) => armSkin(mix(LAMP_ZM, ARM_REAR_ZM, share), (turnDeg * Math.PI) / 180)));

  const net = CABIN_NET[detail];
  const columns = cabinColumns(detail).map(({ turn, from, doorZM }) => {
    // 牆的上緣在車頂底下一個圓角的地方；車頂的高度隨位置變，往上找兩次就準了。
    const topYM = [1.36, 1.38].reduce((y) => roofYM(...from(y)) - CORNER_M, 1.36);
    const footYM = turn > 1 ? FOOT_YM.rear : mix(FOOT_YM.middle, FOOT_YM.pillar, Math.min((from(FOOT_YM.middle)[0] / 0.5) ** 2, 1));
    const look = (y: number, lift: number): Skin => {
      const [x, z] = from(y);
      return cabinSkin(new Vector3(x, y, z), turn, lift);
    };
    const door = doorZM === undefined ? [] : net.door.map((y) => cabinSkin(new Vector3(0.4, y, doorZM), Math.max(turn, 1), 0));
    const wall = [...net.climb.map((share) => look(mix(footYM, topYM, share), 0)), ...net.roll.map((lift) => look(topYM, lift))];
    const [edgeX, edgeZ] = from(topYM);
    const roof = net.roof.map((share) => cabinSkin(new Vector3(mix(edgeX, 0, share), 1.2, mix(edgeZ, Math.min(Math.max(edgeZ, -0.24), 0), share)), 0, 1));
    return { door, wall, roof };
  });
  // 前牆與側牆的分界在 A 柱的 45 度，牆與車頂的分界在圓角的一半。
  const split = Math.floor(net.corner.length / 2);
  const [pillarAt, rearAt] = [net.front.length + split, columns.length - net.front.length - net.corner.length + split];
  const wallRows = net.climb.length + split + 1;
  const middleOut = (own: readonly (typeof columns)[number][]): Skin[][] => [...own.slice(1).reverse().map(({ wall }) => wall.map(flippedSkin)), ...own.map(({ wall }) => wall)];
  const edge = columns[pillarAt];
  const roofColumns = columns.map(({ wall, roof }) => [...wall.slice(wallRows - 1), ...roof]);
  return {
    nose: woven(TRIKE_VIEWS.nose, nose),
    arm: woven(TRIKE_VIEWS.nose, arm),
    front: woven(TRIKE_VIEWS.front, middleOut(columns.slice(0, pillarAt + 1)).map((wall) => wall.slice(0, wallRows))),
    side: woven(TRIKE_VIEWS.side, columns.slice(pillarAt, rearAt + 1).map(({ door, wall }) => [...door, ...wall.slice(0, wallRows)])),
    back: woven(TRIKE_VIEWS.back, middleOut(columns.slice(rearAt).reverse()).map((wall) => wall.slice(0, wallRows))),
    roof: [...woven(TRIKE_VIEWS.roof, roofColumns), ...woven(TRIKE_VIEWS.roof, roofColumns.map((column) => column.map(flippedSkin)))],
    doorEdge: [...(edge?.door ?? []), ...(edge?.wall.slice(0, wallRows) ?? [])],
  };
}
