// 樣板關 1-1 的場地，一次組好：基地（鋪面與路緣）、植栽、標示、店面。遊戲場景與測試（tests/levelWorld.ts）用同一份。
import type { Object3D } from 'three';
import { mToFt } from '../core/units';
import type { VehicleDetail } from '../render/quality';
import type { PropPlacement } from './lotLayout';
import { createMarketSite, createMarketStores } from './marketLot';
import { createMarketPlanting } from './marketPlanting';
import { createMarketSigns } from './marketSigns';

/**
 * @param environment 停車場的擺設（燈桿、樹從這裡拿來換材質與葉子）
 * @param poles 樹與燈桿：底下不種灌木
 * @param lampsOn 店面與招牌的燈亮著
 */
export function createMarket(
  detail: VehicleDetail,
  environment: Object3D,
  poles: readonly PropPlacement[],
  lampsOn: boolean,
): Object3D[] {
  const keepClear = poles.map(({ x, z }) => ({ x: mToFt(x), z: mToFt(z) }));
  return [
    createMarketSite(detail, environment),
    createMarketPlanting(detail, environment, keepClear),
    createMarketSigns(),
    createMarketStores(detail, lampsOn),
  ];
}
