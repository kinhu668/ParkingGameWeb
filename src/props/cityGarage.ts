// 2-2 的停車場大樓（擺在基地上時轉 180°，正面朝北）：客滿的公共停車場，入口在右半邊、出口在左半邊，中間是票亭島。
// 原點在車道開口的正中央；車開得進去，所以 y = 0 是路面，人行道的頂面在 CURB_HEIGHT_FT。
import type { Group } from 'three';
import type { LightPanel } from '../render/lightBake';
import { glowing } from './interiorKit';
import { block } from './partShapes';
import { assembleBuilding, createParts, type BuildingBlock, type BuildingOptions } from './storefrontKit';

const [LEFT, RIGHT, TOP, HALF_OPENING, CLEAR, BACK] = [-24, 30, 46, 12, 11.5, -49];
/** 票亭。 */
const BOOTH: BuildingBlock = { x0: -1.4, x1: 1.4, front: 0, back: -6, top: 8 };

/** 擋光的盒子：與畫出來的一樣大。 */
export const CITY_GARAGE_SOLIDS: readonly BuildingBlock[] = [
  { x0: LEFT, x1: -HALF_OPENING, front: 0, back: BACK, top: TOP },
  { x0: HALF_OPENING, x1: RIGHT, front: 0, back: BACK, top: TOP },
  { x0: -HALF_OPENING, x1: HALF_OPENING, front: 0, back: BACK, base: CLEAR, top: TOP },
  { x0: -HALF_OPENING, x1: HALF_OPENING, front: -48, back: BACK, top: CLEAR },
  BOOTH,
];
/** 天花板的燈管（一支 8 ft）；入口上面的「客滿」燈箱。 */
const TUBES = [-7, 6.5].flatMap((x) => [-6, -18, -30, -42].map((z) => ({ x, z })));
const FULL_BOX = { x: 6.5, y: 14, width: 7, height: 2.4 } as const;
export const CITY_GARAGE_LIGHTS: readonly LightPanel[] = [
  ...TUBES.map(({ x, z }): LightPanel => ({ at: [x, CLEAR - 0.4, z], facing: 'down', size: [0.6, 8], color: 0xe6efff, strength: 2.4 })),
  { at: [FULL_BOX.x, FULL_BOX.y, 0.6], facing: 180, size: [FULL_BOX.width, FULL_BOX.height], color: 0xff2a14, strength: 0.8 },
];

export function createCityGarage(options: BuildingOptions): Group {
  const parts = createParts();
  const floor = 0.05;
  parts.stucco.push(
    ...CITY_GARAGE_SOLIDS.map(({ x0, x1, front, back, base = floor, top }) => block(x0, x1, base, top, back, front, 0x8f8d88)),
    block(-HALF_OPENING, HALF_OPENING, floor - 0.1, floor, -48, 0, 0x6d6b67),
    // 票亭島。
    block(-1.5, 1.5, floor, floor + 0.5, -14, 4, 0xb23a2e),
  );
  parts.inside.push(
    ...TUBES.map(({ x, z }) => glowing(block(x - 0.3, x + 0.3, CLEAR - 0.4, CLEAR - 0.1, z - 4, z + 4, 0xffffff), options.lampsLit ? [2.6, 2.8, 3] : [0.6, 0.62, 0.64])),
    glowing(
      block(FULL_BOX.x - FULL_BOX.width / 2, FULL_BOX.x + FULL_BOX.width / 2, FULL_BOX.y - FULL_BOX.height / 2, FULL_BOX.y + FULL_BOX.height / 2, 0, 0.6, 0xffffff),
      options.lampsLit ? [2.4, 0.16, 0.08] : [0.3, 0.04, 0.03],
    ),
  );
  return assembleBuilding('cityGarage', parts, {
    ...options,
    blocks: [...CITY_GARAGE_SOLIDS.filter(({ front, back }) => front === 0 && back === BACK), { ...BOOTH, top: CLEAR }],
  });
}
