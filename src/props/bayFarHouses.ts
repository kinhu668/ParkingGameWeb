// 2-3 彩色排屋兩頭遠處的房子（bayHomes.ts）：只有輪廓、顏色、凸窗與窗的節奏；路口那兩棟朝西的牆也有窗。
// 單位是英尺；座標見 bayHouseKit.ts。
import { Vector3 } from 'three';
import {
  angledBay,
  band,
  BELT,
  boardWall,
  DEEP,
  eaves,
  facet,
  facets,
  flatRoof,
  gableRoof,
  hipRoof,
  loft,
  shrunk,
  sideWalls,
  squareBay,
  type House,
} from './bayHouseKit';
import { bargeBoard, chimney } from './bayHouseThings';
import { block, only, polygons, shade } from './partShapes';
import { spread, type Spot } from './plazaStores';
import { panel, type Opening } from './storefrontKit';
import { windowPane } from './windowGlass';

/** 遠處的一棟：牆、線腳、點綴的顏色，凸窗、屋頂與大門。 */
export interface FarLook {
  readonly colors: readonly [body: number, trim: number, accent: number];
  /** 凸窗的左右；方的還是斜角的。 */
  readonly bays: readonly Spot[];
  readonly square?: boolean;
  /** 平簷、整面的山牆、只蓋住第一座凸窗的山牆、孟莎頂。 */
  readonly roof: 'cornice' | 'gable' | 'half' | 'mansard';
  /** 大門的中心。 */
  readonly door: number;
  /** 朝橫街的那一面。 */
  readonly corner?: 'left' | 'right';
}

/** 凸窗往外凸多少；兩排窗的窗台與窗頂。 */
const OUT_FT = 2.6;
const ROWS: readonly Spot[] = [[8.4, 13.6], [18.6, 23.8]];

/** 一扇窗：窗套、玻璃、中間的橫檔；high 多了窗台與窗頂。 */
function farWindow({ parts, detail, rng }: House, [x0, x1, y0, y1]: Opening, trim: number, sash: number): void {
  const middle = (y0 + y1) / 2;
  parts.trim.push(panel(x0 - 0.36, x1 + 0.36, y0 - 0.3, y1 + 0.36, 0.08, trim), panel(x0, x1, middle - 0.1, middle + 0.1, 0.16, sash));
  parts.pane.push(windowPane(x1 - x0, y1 - y0, -(x0 + x1) / 2, y0, -0.12, rng(), rng() < 0.4 ? 0 : rng()).rotateY(Math.PI));
  if (detail === 'high') {
    parts.trim.push(only(block(x0 - 0.55, x1 + 0.55, y1 + 0.36, y1 + 0.64, 0, 0.5, trim), 'front', 'down', 'up'), only(block(x0 - 0.5, x1 + 0.5, y0 - 0.55, y0 - 0.3, 0, 0.4, trim), 'front', 'up'));
  }
}

/** 一段牆上平均排開的窗，每一扇 wide 寬。 */
const evenly = ([from, to]: Spot, count: number, wide: number, rows = ROWS): Opening[] =>
  rows.flatMap(([low, high]) => spread(from, to, count * 2).filter((_, index) => index % 2 === 1).map((x): Opening => [x - wide / 2, x + wide / 2, low, high]));

export const farHouse = ({ colors: [body, trim, accent], bays, square = false, roof, door, corner }: FarLook) => (house: House): void => {
  const { parts, wide, top, foot, ground, detail } = house;
  const far: House = { ...house, detail: 'low' };
  const tiles = [0x5f5a56, 0x746d66] as const;
  const line = roof === 'mansard' ? top - 7 : roof === 'gable' ? top - 8 : top;
  const crown = roof === 'gable' ? line : line - 3;
  const paths = bays.map(([x0, x1]) => (square ? squareBay(x0, x1, OUT_FT) : angledBay(x0, x1, OUT_FT)));
  const face: readonly Spot[] = [[0, 0], ...paths.flat(), [wide, 0]];
  const window = (side: House, hole: Opening): void => farWindow(side, hole, trim, accent);
  // 牆、牆座、凸窗。路口的兩棟離得近，high 看得到一條一條的木板。
  const front = (side: House): void => {
    if (corner !== undefined && detail === 'high') {
      boardWall({ ...side, detail: 'low' }, [0, side.wide, foot, crown + 0.1], body);
    } else {
      side.parts.trim.push(panel(0, side.wide, foot, crown + 0.1, 0, body));
    }
  };
  front(house);
  parts.stone.push(only(block(0, wide, foot, 3, 0, 0.18, 0xaba69b), 'front', 'up'));
  for (const path of paths) {
    parts.trim.push(loft([[shrunk(path, 0.84, 0.1), 5], [path, 6.2], [path, crown + 0.1]], [shade(trim, 0.88), body]));
    facets(house, path, (side) => evenly([0, side.wide], side.wide > 5.5 ? 2 : side.wide > 2 ? 1 : 0, Math.min(2.4, side.wide - 1)).forEach((hole) => window(side, hole)));
  }
  // 凸窗之間的牆上：樓上有窗，樓下留給大門。
  const free = [0, ...bays.flat(), wide];
  for (let index = 0; index < free.length; index += 2) {
    const [from, to] = [free[index] ?? 0, free[index + 1] ?? wide];
    if (to - from > 3.4) {
      evenly([from, to], to - from > 8.4 ? 2 : 1, 2.3, door > from && door < to ? ROWS.slice(1) : ROWS).forEach((hole) => window(house, hole));
    }
  }
  // 大門與石階。
  const risers = detail === 'low' ? 2 : 5;
  parts.trim.push(panel(door - 2.2, door + 2.2, 3.4, 12.2, 0.1, trim), panel(door - 1.6, door + 1.6, 3.4, 11.4, 0.14, accent));
  parts.stone.push(...spread(4, 0, risers).slice(0, -1).map((z, index) => only(block(door - 2.4, door + 2.4, foot, ground(door) + ((3.4 - ground(door)) * (index + 1)) / risers, 0, z, 0xbab5a9), 'front', 'up', 'left', 'right')));
  if (detail === 'high') {
    band(far, face, BELT, 15.4, trim);
  }
  // 屋頂。
  if (roof === 'gable' || roof === 'half') {
    const [span, eave] = roof === 'gable' ? [[0, wide], line] as const : [[0, (bays[0]?.[1] ?? wide) + 1], top - 3.4] as const;
    const [middle, ridge] = [(span[0] + span[1]) / 2, roof === 'gable' ? top + 1 : top + 2.6];
    // 比凸窗的正面多一點點，兩片才不會互相閃。
    const face = OUT_FT + 0.03;
    parts.trim.push(polygons([[new Vector3(span[0], eave, face), new Vector3(span[1], eave, face), new Vector3(middle, ridge, face)]], shade(body, 0.93)), only(block(span[0], span[1], eave - 0.2, eave, 0, face, trim), 'down', 'front', 'left', 'right'));
    facet(house, [span[0], face], [span[1], face], (side) => window(side, [side.wide / 2 - 1, side.wide / 2 + 1, eave + 1.1, eave + (ridge - eave) * 0.55]));
    bargeBoard(far, [span[0], eave], [middle, ridge], OUT_FT + 0.6, 0.7, trim);
    bargeBoard(far, [middle, ridge], [span[1], eave], OUT_FT + 0.6, 0.7, trim);
    gableRoof(far, { span, depth: [roof === 'gable' ? -DEEP : -24, OUT_FT + 0.6], eave, ridge, tiles, under: body });
  }
  if (roof === 'mansard') {
    hipRoof(far, [0, wide, -DEEP, -0.2], [1.3, wide - 1.3, 1.5 - DEEP, -2], [line - 0.1, top], tiles, trim);
    for (const x of [wide * 0.28, wide * 0.72]) {
      parts.trim.push(only(block(x - 1.7, x + 1.7, line + 0.4, line + 5.4, -3, -0.2, trim), 'front', 'left', 'right', 'up'));
      facet(house, [x - 1.7, -0.2], [x + 1.7, -0.2], (side) => window(side, [0.7, 2.7, line + 1.2, line + 4.6]));
    }
  }
  if (roof !== 'gable') {
    const path = roof === 'half' ? [[(bays[0]?.[1] ?? 0) + 1, 0], [wide, 0]] as const : face;
    if (detail === 'high') {
      eaves(far, { path, span: [line - 3.1, line], out: 1.7, colors: [trim, shade(body, 0.9), accent], pitch: 1.7, width: 0.45 });
    } else {
      band(house, path, [[0, -3], [0.3, -2.8], [0.3, -1.1], [1.55, -0.7], [1.55, -0.2], [0, 0]], line, trim);
    }
  }
  if (detail === 'low') {
    // 側牆與屋頂只有一個盒子，頂比簷口的蓋板低一點點；路口那一面在下面。
    parts.trim.push(only(block(0, wide, foot, line - 0.02, -DEEP, 0, shade(body, 0.92)), 'back', 'up', ...(['left', 'right'] as const).filter((side) => side !== corner)));
  } else {
    if (roof === 'cornice' || roof === 'half') {
      flatRoof(far, { color: body, top: top - 1, tone: 0x908c86, cap: trim });
    } else {
      sideWalls(far, body, line);
    }
    chimney(house, wide - 3, -14, top - 3, 5.4);
  }
  // 路口的那一面：兩排窗、一座凸窗。
  if (corner !== undefined) {
    const [from, to]: [Spot, Spot] = corner === 'left' ? [[0, -DEEP], [0, 0]] : [[wide, 0], [wide, -DEEP]];
    facet(house, from, to, (side) => {
      const path = squareBay(18, 26, 2.2);
      front(side);
      side.parts.trim.push(loft([[shrunk(path, 0.84, 0.1), 5], [path, 6.2], [path, 25]], [shade(trim, 0.88), body]), only(block(17.6, 26.4, 25, 25.6, 0, 2.6, trim), 'front', 'left', 'right', 'up', 'down'));
      side.parts.stone.push(only(block(0, DEEP, foot, 3, 0, 0.18, 0xaba69b), 'front', 'up'));
      facets(side, path, (bay) => evenly([0, bay.wide], bay.wide > 5 ? 2 : 0, 2.4).forEach((hole) => window(bay, hole)));
      [...evenly([2, 16], 2, 2.3), ...evenly([28, 44], 2, 2.3)].forEach((hole) => window(side, hole));
      eaves({ ...side, detail: 'low' }, { path: [[0, 0], [DEEP, 0]], span: [line - 3.1, line], out: 1.3, colors: [trim, shade(body, 0.9), accent], pitch: 0 });
    });
  }
};
