// 一關的場地，一次組好：基地（鋪面與路緣）、植栽、標示、建築。遊戲場景與測試（tests/levelWorld.ts）用同一份。
import type { Object3D } from 'three';
import { ftToM, mToFt } from '../core/units';
import type { VehicleDetail } from '../render/quality';
import { sectionOf, type SitePlan } from '../sites/sitePlan';
import { CURB_HEIGHT_FT } from './curbs';
import type { PropPlacement } from './lotLayout';
import { createSiteBuilding } from './siteBuildings';
import { createSiteGround, MULCH_TOP_FT, type SiteRain } from './siteGround';
import { createSitePlanting } from './sitePlanting';
import { createSiteSigns } from './siteSigns';

/**
 * @param environment 停車場的擺設（燈桿從這裡拿來換材質）
 * @param poles 樹與燈桿：底下不種灌木
 * @param lampsOn 建築與招牌的燈亮著
 * @param rain 正在下雨才給
 */
export function createSite(
  plan: SitePlan,
  detail: VehicleDetail,
  environment: Object3D,
  poles: readonly PropPlacement[],
  lampsOn: boolean,
  rain?: SiteRain,
): Object3D[] {
  const keepClear = poles.map(({ x, z }) => ({ x: mToFt(x), z: mToFt(z) }));
  return [
    createSiteGround(plan, detail, environment, rain),
    createSitePlanting(plan, detail, keepClear),
    createSiteSigns(plan),
    ...plan.buildings.map((building) => createSiteBuilding(building, { detail, lampsLit: lampsOn })),
  ];
}

export interface RaisedRect {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
  /** 頂面：人行道與路緣一樣高，花圃的覆土隆起來再高一點。 */
  readonly topM: number;
}

/** 路緣後面高起來的地方（公尺）：地面的影子與車燈的光斑要用。 */
export function raisedRectsM({ raised, walks, street }: SitePlan): RaisedRect[] {
  return raised.map(([x0, z0, x1, z1]) => {
    const [x, z] = [(x0 + x1) / 2, (z0 + z1) / 2];
    // 離街邊的路緣多遠：在街邊人行道裡的也是鋪面。
    const back = street.curb - (street.side === 'south' ? z : -x);
    const paved =
      (back > 0 && back < sectionOf(street).walk) ||
      walks.some(({ rect: [west, north, east, south] }) => x > west && x < east && z > north && z < south);
    return {
      minX: ftToM(x0),
      maxX: ftToM(x1),
      minZ: ftToM(z0),
      maxZ: ftToM(z1),
      topM: ftToM(paved ? CURB_HEIGHT_FT : MULCH_TOP_FT),
    };
  });
}
