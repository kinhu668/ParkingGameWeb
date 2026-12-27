// 3-3 老公寓的地下停車場（docs/web-rollout-plan.md §10）。用關卡的座標（英尺），y = 0 是地面；整棟都在地下。
import { Group } from 'three';
import { signText } from '../level/environmentSigns';
import type { LightPanel } from '../render/lightBake';
import { assembleAlley, createAlleyParts, place, type AlleyParts } from './alleyKit';
import { CABINET_SOLIDS, cabinetOverTarget, storageCabinets } from './apartmentBasementCabinets';
import { basementCeiling, BEAMS, createCastSlab, SLAB, TUBE_Y, TUBES } from './apartmentBasementCeiling';
import { createBasementColumns } from './apartmentBasementColumns';
import { basementFloor, createFloor } from './apartmentBasementFloor';
import { rollUpGate } from './apartmentBasementGate';
import { CEILING, COLUMN_ROWS_Z, COLUMN_X, CUT } from './apartmentBasementKit';
import { elevatorLobby } from './apartmentBasementLobby';
import { basementThings } from './apartmentBasementThings';
import { basementWalls, createBlockPaint } from './apartmentBasementWalls';
import { block, only } from './partShapes';
import { assembleBuilding, createParts, dimGlassAtNight, resurface, type BuildingBlock, type BuildingOptions } from './storefrontKit';

/** 四面的牆、南邊的捲門、兩間鎖著的房間：機房與洗衣間。 */
const WALLS: readonly BuildingBlock[] = [
  { x0: -29, x1: 29, back: -32, front: -30, top: CEILING },
  { x0: 9, x1: 29, back: -30, front: -26.5, top: CEILING },
  { x0: -29, x1: -27, back: -30, front: 66, top: CEILING },
  { x0: 27, x1: 29, back: -26.5, front: 66, top: CEILING },
  { x0: -27, x1: -9, back: 50, front: 62, top: CEILING },
  { x0: 9, x1: 27, back: 50, front: 62, top: CEILING },
  { x0: -27, x1: 27, back: 62, front: 66, top: CEILING },
];
/** 擋鏡頭的牆當成更高一點：太高越不過去，鏡頭就留在房間裡、靠近車，不會跑到牆外隔著牆看。 */
const CAMERA_WALLS = WALLS.map((wall) => ({ ...wall, top: 10 }));
/** 擋光的盒子：與畫出來的一樣大。 */
export const APARTMENT_BASEMENT_SOLIDS: readonly BuildingBlock[] = [
  ...WALLS,
  SLAB,
  ...BEAMS,
  ...COLUMN_ROWS_Z.flatMap((z) => [-COLUMN_X, COLUMN_X].map((x) => ({ x0: x - 1, x1: x + 1, back: z - 1, front: z + 1, top: CEILING }))),
  ...CABINET_SOLIDS,
];
export const APARTMENT_BASEMENT_LIGHTS: readonly LightPanel[] = [
  ...TUBES.map(({ x, z, color, strength }): LightPanel => ({ at: [x, TUBE_Y - 0.1, z], facing: 'all', size: [0.4, 8], color, strength })),
  // 電梯間：玻璃門裡暖黃的光。
  { at: [0, 3.6, -29.7], facing: 180, size: [5.8, 6.6], color: 0xffd38a, strength: 1.6 },
];

/** 牆外面的土：天花板藏起來的時候也是切面，不然車燈會照在牆外的地上。 */
const EARTH: readonly BuildingBlock[] = [
  { x0: -74, x1: -29, back: -77, front: 111, top: CEILING },
  { x0: 29, x1: 74, back: -77, front: 111, top: CEILING },
  { x0: -29, x1: -5, back: -77, front: -32, top: CEILING },
  { x0: 5, x1: 29, back: -77, front: -32, top: CEILING },
  { x0: -5, x1: 5, back: -77, front: -39, top: CEILING },
  { x0: -29, x1: 29, back: 66, front: 111, top: CEILING },
];

/** 牆、電梯間與四周的土的頂面：天花板藏起來的時候，從上面看到的是暗的切面。電梯間在牆外面，另外三面也要擋住，才不會從旁邊看進去。 */
function caps(parts: AlleyParts): void {
  parts.trim.push(
    ...[...WALLS, ...EARTH].map(({ x0, x1, back, front, top }) => only(block(x0, x1, 0, top, back, front, CUT), 'up')),
    only(block(-5, 5, 0, CEILING, -39, -32, CUT), 'up', 'left', 'right', 'back'),
  );
}

export function createApartmentBasement(options: BuildingOptions): Group {
  const building = new Group();
  building.name = 'apartmentBasement';
  const room = createAlleyParts();
  const roof = createParts();
  caps(room);
  const words = {
    trash: signText('parking_garage', 'TRASH'),
    electrical: signText('parking_garage', 'ELECTRICAL ROOM'),
    laundry: signText('parking_garage', 'LAUNDRY'),
  };
  basementWalls(room, words, options);
  place(room, 0, 0, -30, (wall) => {
    elevatorLobby(wall, signText('parking_garage', 'ELEVATOR'), options);
  });
  place(room, Math.PI, 0, 62, (wall) => {
    rollUpGate(wall, signText('parking_garage', 'EXIT'), options);
  });
  storageCabinets(room, options);
  basementFloor(room, options.detail);
  basementThings(room, options.detail);
  basementCeiling(roof, signText('parking_garage', 'RESIDENTS ONLY'), options);
  cabinetOverTarget(roof, options);
  building.add(
    createFloor(options.detail),
    dimGlassAtNight(resurface(assembleAlley('basementRoom', room, { ...options, blocks: CAMERA_WALLS }), 'stucco', createBlockPaint()), options),
    createBasementColumns(options.detail),
    resurface(assembleBuilding('basementCeiling', roof, { ...options, blocks: [SLAB], roof: true }), 'stone', createCastSlab()),
  );
  return building;
}
