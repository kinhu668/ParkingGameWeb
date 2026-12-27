// 3-1 市中心的公共停車場（docs/web-rollout-plan.md §10）。用關卡的座標（英尺）與真的高度：街與入口是 0，
// z = 0 以北停車的那半層是 5 ft，中間是坡道。CUT（矮牆是 BEAM）以上是一組（roof）：鏡頭低於樑看得到整個室內，
// 高過樑就整組看穿，像剖開的模型。
import { Group } from 'three';
import { signText } from '../level/environmentSigns';
import type { LightPanel } from '../render/lightBake';
import { assembleAlley, createAlleyParts } from './alleyKit';
import { garageCeiling, LAMP_Y, LAMPS } from './publicGarageCeiling';
import { createColumns } from './publicGarageColumns';
import { createFormed, createStains } from './publicGarageConcrete';
import { garageDeck, LIFT_LAMP } from './publicGarageDeck';
import { upperStoreys } from './publicGarageDecks';
import { garageDoor } from './publicGarageDoor';
import { createFloor, floorMarks } from './publicGarageFloor';
import { garageFront } from './publicGarageFront';
import { ticketIsland } from './publicGarageIsland';
import {
  BACK, BEAM, BEAMS, BLADE, BOOTH, CEILING, CEILINGS, CLEARANCE_BAR, COLUMNS, CUT, DOOR, FRONT, groundAt, HIGH_WALLS, LEFT, LINTEL_WALL, LOW_WALLS, NICHE, RAMP, RAMP_FOOT, RIGHT, RISE,
  ROOMS, STOREY, TOP, TOWER, UP_FOOT, UP_TOP, upAt, type Words,
} from './publicGarageKit';
import { garagePassage, NICHE_LAMP } from './publicGaragePassage';
import { streetTower } from './publicGarageTower';
import { garageWalls } from './publicGarageWalls';
import { resurface, type BuildingBlock, type BuildingOptions } from './storefrontKit';

/** 島上的取票機與驗票機。 */
const MACHINES: readonly BuildingBlock[] = [
  { x0: 1.1, x1: 1.95, back: 61, front: 62.6, base: 0.5, top: 4.8 },
  { x0: -1.95, x1: -1.1, back: 49.8, front: 51.4, base: 0.5, top: 4.8 },
];

/** 沿著坡道把一塊切開：每一段照那裡的地面多高放低（props/occluders.ts 的 lowerBoxes）。 */
const alongRamp = (wall: BuildingBlock): BuildingBlock[] => {
  const cuts = [wall.back, ...[...RAMP.map(([z]) => z), RAMP_FOOT / 2].filter((z) => z > wall.back && z < wall.front).sort((a, b) => a - b), wall.front];
  return cuts.slice(1).map((front, index) => ({ ...wall, back: cuts[index] ?? wall.back, front }));
};

/** 斜的地板底下：一階一階的實心塊，頂面在地板底下。 */
const under = (x0: number, x1: number, z0: number, z1: number, height: (z: number) => number): BuildingBlock[] =>
  Array.from({ length: Math.ceil((z1 - z0) / 6) }, (_, index) => {
    const [back, front] = [z0 + 6 * index, Math.min(z0 + 6 * index + 6, z1)];
    return { x0, x1, back, front, top: Math.max(Math.min(height(back), height(front)) - 0.05, 0.01) };
  });

/** 擋光的盒子：與畫出來的一樣大。出口車道旁邊凹進去的那一格是空的。 */
export const PUBLIC_GARAGE_SOLIDS: readonly BuildingBlock[] = [
  ...ROOMS.slice(1),
  { x0: -33, x1: NICHE.x0, back: 0, front: FRONT, top: CEILING },
  { x0: NICHE.x0, x1: -DOOR, back: 0, front: NICHE.back, top: CEILING },
  { x0: NICHE.x0, x1: -DOOR, back: NICHE.front, front: FRONT, top: CEILING },
  { ...NICHE, base: NICHE.top, top: CEILING },
  ...HIGH_WALLS,
  ...LOW_WALLS,
  ...COLUMNS,
  ...BEAMS,
  LINTEL_WALL,
  ...CEILINGS,
  BOOTH,
  ...MACHINES,
  { x0: LEFT, x1: RIGHT, back: -67, front: 0, top: RISE - 0.05 },
  ...under(-DOOR, DOOR, 0, RAMP_FOOT, groundAt),
  ...under(-59, -33, UP_FOOT, UP_TOP[0], upAt),
  // 往樓上那條坡道的頂：再上一層的坡道。
  ...under(LEFT, -33, UP_FOOT, UP_TOP[0], (z) => upAt(z) + STOREY + 1).map((slab) => ({ ...slab, base: slab.top - 1 })),
];

export const PUBLIC_GARAGE_LIGHTS: readonly LightPanel[] = [
  ...LAMPS.map(({ x, z }): LightPanel => ({ at: [x, LAMP_Y - 0.15, z], facing: 'all', size: [8, 0.4], color: 0xe8efff, strength: 1.6 })),
  // 往樓上那條坡道的盡頭：樓上外牆的開口透進來的天光。
  { at: [-46, 16.6, 41], facing: 0, size: [24, 1.6], color: 0xdfe9f5, strength: 1.2 },
  // 電梯門口樑底的暖光、儲藏室門上的壁燈。
  { at: [LIFT_LAMP.x, LIFT_LAMP.y - 0.1, LIFT_LAMP.z], facing: 'down', size: [LIFT_LAMP.long, 0.5], color: 0xffd9a3, strength: 2.6 },
  { at: [NICHE_LAMP[0] + 1.2, NICHE_LAMP[1], NICHE_LAMP[2]], facing: 'all', size: [0.9, 0.5], color: 0xffe3b8, strength: 0.9 },
  // 照進門口的陽光從地上反射回來。
  { at: [-2, 0.1, 85.5], facing: 'up', size: [22, 6], color: 0xffe2b8, strength: 1.6 },
];

export function createPublicGarage(options: BuildingOptions): Group {
  const building = new Group();
  building.name = 'publicGarage';
  const [below, above] = [createAlleyParts(), createAlleyParts()];
  const words: Words = {
    name: signText('parking_garage', 'PUBLIC PARKING'),
    blade: signText('parking_garage', 'PARK'),
    enter: signText('parking_garage', 'ENTER'),
    exit: signText('parking_garage', 'EXIT'),
    clearance: signText('parking_garage', 'CLEARANCE 8 FT 2 IN'),
    pay: signText('parking_garage', 'PAY HERE'),
    full: signText('parking_garage', 'UPPER LEVELS FULL'),
    shop: signText('parking_garage', 'UMBRELLA AND SPOON'),
    lift: signText('parking_garage', 'ELEVATOR'),
  };
  garageWalls(below, options);
  floorMarks(below, options.detail);
  ticketIsland(below, options);
  garagePassage(below, above, words, options);
  garageDeck(below, above, words, options);
  garageDoor(below, above, words, options);
  garageCeiling(above, options);
  garageFront(below, above, words, options);
  upperStoreys(above, options);
  streetTower(above, words, options);
  building.add(
    createFloor(options.detail),
    createColumns(options.detail),
    resurface(
      resurface(
        assembleAlley('garageRoom', below, {
          ...options,
          blocks: [...ROOMS.map((wall) => ({ ...wall, top: BEAM })).flatMap(alongRamp), ...HIGH_WALLS.map((wall) => ({ ...wall, top: BEAM + 2 })), { ...BOOTH, base: 0, top: 10 }],
        }),
        'stone',
        createFormed(),
      ),
      'stains',
      createStains(),
    ),
    // 鏡頭一高過樑的底面就看穿。看穿的時候藏的是材質，所以兩組各要一份自己的水泥。
    resurface(
      assembleAlley('garageRoof', above, {
        ...options,
        blocks: [
          ...ROOMS.map((wall) => ({ ...wall, base: CUT, top: BEAM })).flatMap(alongRamp),
          ...alongRamp({ x0: LEFT, x1: RIGHT, back: BACK, front: FRONT, base: BEAM, top: TOP }),
          { ...LINTEL_WALL, top: BEAM },
          CLEARANCE_BAR,
          { ...TOWER, back: FRONT },
          BLADE,
        ],
        roof: true,
      }),
      'stone',
      createFormed(),
    ),
  );
  return building;
}
