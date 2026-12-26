// 1-5 後巷的西側：街角的店（cornerStore.ts、cornerAlley.ts）、商店後院的鐵皮圍籬與一層的店（alleyYard.ts）、磚造的倉庫（alleyWarehouse.ts）。
// 用關卡的座標（英尺），y = 0 是柏油。
import type { Group } from 'three';
import { createRng } from '../core/rng';
import type { LightPanel } from '../render/lightBake';
import { assembleAlley, createAlleyParts } from './alleyKit';
import { WAREHOUSE, WAREHOUSE_LIGHTS, alleyWarehouse } from './alleyWarehouse';
import { SHOP_BACK, YARD_FENCE, YARD_LIGHTS, alleyYard } from './alleyYard';
import { STORE, STORE_ALLEY_BLOCKS, STORE_ALLEY_LIGHTS, STORE_ALLEY_X } from './cornerAlley';
import { STORE_FRONT_LIGHTS, cornerStore } from './cornerStore';
import type { BuildingBlock, BuildingOptions } from './storefrontKit';

const BLOCKS: readonly BuildingBlock[] = [{ x0: -70, x1: STORE_ALLEY_X, back: STORE.back, front: STORE.front, top: STORE.top }, SHOP_BACK, ...WAREHOUSE];

/** 擋光的盒子：與畫出來的牆一樣大。 */
export const ALLEY_WEST_SOLIDS: readonly BuildingBlock[] = [...BLOCKS, YARD_FENCE];
/** 燈具在這些位置。 */
export const ALLEY_WEST_LIGHTS: readonly LightPanel[] = [...STORE_FRONT_LIGHTS, ...STORE_ALLEY_LIGHTS, ...YARD_LIGHTS, ...WAREHOUSE_LIGHTS];

export function createAlleyWest(options: BuildingOptions): Group {
  const { lampsLit, detail } = options;
  const parts = createAlleyParts();
  const rng = createRng(0x5a17);
  cornerStore(parts, options);
  alleyYard(parts, lampsLit, detail, rng);
  alleyWarehouse(parts, lampsLit, detail, rng);
  // 圍籬對鏡頭來說厚 2 ft（太薄的東西不擋鏡頭：cameraBlockers.ts）、高 9 ft（從上面越過去的時候，看得到整台車）。
  return assembleAlley('alleyWest', parts, { ...options, blocks: [...BLOCKS, ...STORE_ALLEY_BLOCKS, { ...YARD_FENCE, x0: -12, top: 9 }] });
}
