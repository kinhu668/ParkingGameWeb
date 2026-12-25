// 一關的場地，一次組好：基地（鋪面與路緣）、植栽、標示、建築。遊戲場景與測試（tests/levelWorld.ts）用同一份。
import type { Object3D } from 'three';
import { ftToM, mToFt } from '../core/units';
import type { VehicleDetail } from '../render/quality';
import type { SitePlan } from '../sites/sitePlan';
import type { PropPlacement } from './lotLayout';
import { createSiteBuilding } from './siteBuildings';
import { createSiteGround } from './siteGround';
import { createSitePlanting } from './sitePlanting';
import { createSiteSigns } from './siteSigns';

/**
 * @param environment 停車場的擺設（燈桿從這裡拿來換材質）
 * @param poles 樹與燈桿：底下不種灌木
 * @param lampsOn 建築與招牌的燈亮著
 */
export function createSite(
  plan: SitePlan,
  detail: VehicleDetail,
  environment: Object3D,
  poles: readonly PropPlacement[],
  lampsOn: boolean,
): Object3D[] {
  const keepClear = poles.map(({ x, z }) => ({ x: mToFt(x), z: mToFt(z) }));
  return [
    createSiteGround(plan, detail, environment),
    createSitePlanting(plan, detail, keepClear),
    createSiteSigns(plan),
    ...plan.buildings.map((building) => createSiteBuilding(building, { detail, lampsLit: lampsOn })),
  ];
}

/** 路緣後面高起來的地方（公尺）：地面的影子與貼地的光斑要用。 */
export function raisedRectsM({ raised }: SitePlan): { readonly minX: number; readonly maxX: number; readonly minZ: number; readonly maxZ: number }[] {
  return raised.map(([x0, z0, x1, z1]) => ({ minX: ftToM(x0), maxX: ftToM(x1), minZ: ftToM(z0), maxZ: ftToM(z1) }));
}
