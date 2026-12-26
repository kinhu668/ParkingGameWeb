// 2-2 的停車場大樓（擺在基地上時轉 180°，正面朝北）：1960 年代的清水混凝土、一層一層開放的停車層，客滿。
// 入口在右半邊、出口在左半邊，中間是票亭島；右邊是亮著燈的大廳與樓梯間。
// 原點在車道開口的正中央；車開得進去，所以 y = 0 是路面，人行道的頂面在 CURB_HEIGHT_FT。單位是英尺。
import type { Group } from 'three';
import { signText } from '../level/environmentSigns';
import type { LightPanel } from '../render/lightBake';
import { upperDecks } from './cityGarageDecks';
import { DOOR_LAMP, garageFront, LOBBY, TOWER } from './cityGarageFront';
import { garageInterior, GROUND_SOLIDS, GROUND_TUBE_Y, GROUND_TUBES, HEADER_XS } from './cityGarageInterior';
import { BOOTH } from './cityGarageIsland';
import { CLEAR, HALF_OPENING, LEFT, RIGHT, ROOF, ROOM, type Words } from './cityGarageKit';
import { BLADE, CLEARANCE, FULL_BOX, garageSigns, RATE_BOARD } from './cityGarageSigns';
import { assembleBuilding, createParts, type BuildingBlock, type BuildingOptions } from './storefrontKit';

/** 一樓的裡面自己算一份細的光：來回反射，也不受場地邊緣變暗的影響。 */
export const CITY_GARAGE_ROOM: BuildingBlock = { x0: LEFT, x1: RIGHT, front: ROOM.front, back: ROOM.back, top: 12 };

/** 擋光的盒子：與畫出來的一樣大。 */
export const CITY_GARAGE_SOLIDS: readonly BuildingBlock[] = [
  { x0: LEFT, x1: RIGHT, front: 0, back: -51, base: CLEAR, top: ROOF },
  { x0: TOWER.x0, x1: RIGHT, front: TOWER.front, back: 0, base: CLEAR, top: ROOF },
  { x0: HALF_OPENING, x1: LOBBY.x0, front: 0, back: -2.6, top: CLEAR },
  { x0: LOBBY.x1, x1: RIGHT, front: 0, back: -2.6, top: CLEAR },
  ...GROUND_SOLIDS,
];

const WHITE = 0xe2edff;
const fullMiddle = [(FULL_BOX.x0 + FULL_BOX.x1) / 2, (FULL_BOX.y0 + FULL_BOX.y1) / 2] as const;
const fullSize = [FULL_BOX.x1 - FULL_BOX.x0, FULL_BOX.y1 - FULL_BOX.y0] as const;
export const CITY_GARAGE_LIGHTS: readonly LightPanel[] = [
  // 燈管沒有罩子：天花板也照得到。
  ...GROUND_TUBES.map(({ x, z }): LightPanel => ({ at: [x, GROUND_TUBE_Y - 0.15, z], facing: 'all', size: [8, 0.4], color: WHITE, strength: 1.5 })),
  // 開口底下的嵌燈：照著限高桿、車道與停在門口的車。
  ...HEADER_XS.map((x): LightPanel => ({ at: [x, CLEAR - 0.12, -1.35], facing: 'down', size: [8, 0.5], color: WHITE, strength: 1.3 })),
  // 「客滿」：往街上照的紅光，與照在四周水泥上的一圈。
  { at: [...fullMiddle, FULL_BOX.z + 0.1], facing: 180, size: fullSize, color: 0xff1c0c, strength: 0.9 },
  { at: [...fullMiddle, FULL_BOX.z + 1.3], facing: 0, size: [5, 2], color: 0xff1c0c, strength: 0.34 },
  // 小門的燈、大廳的玻璃、大廳門口的嵌燈。
  { at: [DOOR_LAMP.x, DOOR_LAMP.y, DOOR_LAMP.out], facing: 'down', size: [0.9, 0.9], color: 0xffb566, strength: 1 },
  { at: [(LOBBY.x0 + LOBBY.x1) / 2, 5.4, LOBBY.z + 0.3], facing: 180, size: [10.6, 8.6], color: 0xffecd0, strength: 0.7 },
  { at: [23.9, CLEAR - 0.1, -0.4], facing: 'down', size: [8.6, 0.7], color: 0xffe2b8, strength: 0.7 },
  // 收費牌。
  { at: [(RATE_BOARD.x0 + RATE_BOARD.x1) / 2, 6.9, RATE_BOARD.z + 0.1], facing: 180, size: [3.4, 3.6], color: 0xe9f0ff, strength: 0.22 },
  // 懸著的直招牌：兩面。
  ...([90, 270] as const).map((facing): LightPanel => ({ at: [BLADE.x + (facing === 90 ? 1 : -1) * (BLADE.half + 0.1), 24, (BLADE.z0 + BLADE.z1) / 2], facing, size: [4, 11.8], color: 0x9fc4ff, strength: 0.35 })),
];

export function createCityGarage(options: BuildingOptions): Group {
  const parts = createParts();
  const text = (name: string): string => signText('city_street', name);
  const words: Words = { name: text('PUBLIC PARKING'), full: text('FULL'), enter: text('ENTER'), exit: text('EXIT'), clearance: text('CLEARANCE 8 FT 2 IN') };
  garageFront(parts, words, options);
  garageSigns(parts, words, options);
  garageInterior(parts, words, options);
  upperDecks(parts, words, options);
  const solid = { front: 0, back: -49, top: ROOF } as const;
  return assembleBuilding('cityGarage', parts, {
    ...options,
    blocks: [
      { ...solid, x0: LEFT, x1: -HALF_OPENING },
      { ...solid, x0: HALF_OPENING, x1: RIGHT },
      { ...solid, x0: -HALF_OPENING, x1: HALF_OPENING, base: CLEAR },
      { x0: BOOTH.x0, x1: BOOTH.x1, front: 0, back: BOOTH.back, top: CLEAR },
      { x0: TOWER.x0, x1: RIGHT, front: TOWER.front, back: 0, base: CLEAR, top: ROOF },
      // 直招牌與限高桿：車在另一邊時鏡頭停在它們前面。佔地太小的方塊鏡頭不理，直招牌的寬一點。
      { x0: BLADE.x - 1, x1: BLADE.x + 1, front: BLADE.z1, back: 0, base: BLADE.y0, top: BLADE.y1 },
      { x0: CLEARANCE.x0, x1: CLEARANCE.x1, front: CLEARANCE.z + 0.8, back: CLEARANCE.z - 1, base: 9.05, top: CLEAR },
    ],
  });
}
