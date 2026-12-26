// 2-2 晚上的市區，北側（正面朝南）：公寓、小戲院、撞球間、樂器行、宵夜、旅館。每一棟一個檔案，共用的零件在 nightNorthKit.ts。
import { Mesh, MeshPhysicalMaterial, type Group } from 'three';
import { createRng } from '../core/rng';
import type { LightPanel } from '../render/lightBake';
import { assembleAlley, createAlleyParts } from './alleyKit';
import { APARTMENT } from './nightNorthApartment';
import { BILLIARDS } from './nightNorthBilliards';
import { GUITARS } from './nightNorthGuitars';
import { LADLE } from './nightNorthLadle';
import { HOTEL } from './nightNorthHotel';
import { frontOnly, type NightBuilding } from './nightNorthKit';
import { THEATRE } from './nightNorthTheatre';
import type { BuildingBlock, BuildingOptions } from './storefrontKit';

/**
 * 店面的玻璃（interiorKit.ts 的 createStorefrontGlass）是照白天調的；晚上店裡比街上亮，倒影要淡，店裡也才不會暗一截。
 * 低細節只映得到藍色的天空，要更淡，紅色的牆才不會變成桃紅。
 */
const NIGHT_GLASS = { high: { specularIntensity: 3, opacity: 0.25 }, low: { specularIntensity: 0.25, opacity: 0.2 } } as const;

/** 由西往東。 */
const ROW: readonly NightBuilding[] = [APARTMENT, THEATRE, BILLIARDS, GUITARS, LADLE, HOTEL];

/** 擋光的盒子：與畫出來的牆一樣大，門口挖空。 */
export const NIGHT_NORTH_SOLIDS: readonly BuildingBlock[] = ROW.flatMap(({ solids }) => solids);
/** 櫥窗、招牌與門口的燈。 */
export const NIGHT_NORTH_LIGHTS: readonly LightPanel[] = ROW.flatMap(({ lights }) => lights);

export function createNightNorth(options: BuildingOptions): Group {
  const parts = createAlleyParts();
  for (const [index, { build }] of ROW.entries()) {
    build({ parts, options, low: options.detail === 'low', rng: createRng(0x2200 + index) });
  }
  parts.inside.forEach(frontOnly);
  const row = assembleAlley('nightNorth', parts, { ...options, blocks: ROW.flatMap(({ blocks }) => blocks) });
  const glass = row.getObjectByName('nightNorth:glass');
  if (options.lampsLit && glass instanceof Mesh && glass.material instanceof MeshPhysicalMaterial) {
    Object.assign(glass.material, NIGHT_GLASS[options.detail]);
  }
  return row;
}
