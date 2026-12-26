// 1-5 後巷的東側：木圍籬（alleyFences.ts）、鄰居關著門的車庫（alleyNeighbours.ts）、自己家開著門的車庫（homeGarage.ts）、
// 圍籬後面的房子（alleyHouses.ts）、電線桿與電線（alleyPoles.ts）。用關卡的座標（英尺），y = 0 是柏油。
import { Group } from 'three';
import { createRng } from '../core/rng';
import type { LightPanel } from '../render/lightBake';
import { FENCE_BLOCKS, FENCE_SOLIDS, alleyFences } from './alleyFences';
import { HOUSE_LIGHTS, HOUSE_SOLIDS, alleyHouses } from './alleyHouses';
import { assembleAlley, createAlleyParts } from './alleyKit';
import { NEIGHBOUR_BLOCKS, NEIGHBOUR_LIGHTS, NEIGHBOUR_SOLIDS, neighbourGarages } from './alleyNeighbours';
import { POLE_LIGHTS, createPoles, polesAndWires } from './alleyPoles';
import { HOME_GARAGE_LIGHTS, HOME_JAMBS, HOME_ROOF, HOME_WALLS, homeGarage } from './homeGarage';
import type { BuildingBlock, BuildingOptions } from './storefrontKit';

/** 擋光的盒子：與畫出來的圍籬、牆、屋頂一樣大。 */
export const ALLEY_HOMES_SOLIDS: readonly BuildingBlock[] = [...FENCE_SOLIDS, ...NEIGHBOUR_SOLIDS, ...HOUSE_SOLIDS, ...HOME_JAMBS, ...HOME_WALLS, ...HOME_ROOF];
export { HOME_GARAGE_ROOM } from './homeGarage';
/** 燈具在這些位置。 */
export const ALLEY_HOMES_LIGHTS: readonly LightPanel[] = [...POLE_LIGHTS, ...HOME_GARAGE_LIGHTS, ...NEIGHBOUR_LIGHTS, ...HOUSE_LIGHTS];

/** 自己家車庫的牆，對鏡頭來說有半英尺厚（太薄的東西不擋鏡頭：cameraBlockers.ts）。 */
const GARAGE_BLOCKS: readonly BuildingBlock[] = [
  ...HOME_JAMBS.map((jamb) => ({ ...jamb, x1: 20.5 })),
  { x0: 17.5, x1: 40, back: -6.5, front: -6, top: 9 },
  { x0: 17.5, x1: 40, back: -28, front: -27.5, top: 9 },
  { x0: 39.5, x1: 40, back: -27.5, front: -6.5, top: 9 },
];

export function createAlleyHomes(options: BuildingOptions): Group {
  const { lampsLit, detail } = options;
  const [parts, roof] = [createAlleyParts(), createAlleyParts()];
  const rng = createRng(0x4c0b);
  homeGarage(parts, roof, options);
  alleyFences(parts, detail, rng);
  neighbourGarages(parts, lampsLit, detail, rng);
  alleyHouses(parts, lampsLit, detail, rng);
  polesAndWires(parts, lampsLit, detail);
  const group = new Group();
  group.add(
    createPoles(detail),
    assembleAlley('alleyHomes', parts, { ...options, blocks: [...FENCE_BLOCKS, ...NEIGHBOUR_BLOCKS, ...HOUSE_SOLIDS.filter(({ base }) => base === undefined), ...GARAGE_BLOCKS] }),
    assembleAlley('homeRoof', roof, { ...options, blocks: HOME_ROOF, roof: true }),
  );
  return group;
}
