// 基地上的建築與大件佈景：資料檔用名字指定（SitePlan.buildings）。每一個的本地座標：正面在 z = 0、朝 +Z（南），
// y = 0 是人行道的頂面。
import type { Group } from 'three';
import { ftToM } from '../core/units';
import type { VehicleDetail } from '../render/quality';
import type { SiteBuilding } from '../sites/sitePlan';
import { CURB_HEIGHT_FT } from './curbs';
import { createStorefrontRow } from './storefront';

interface BuildOptions {
  readonly detail: VehicleDetail;
  /** 天黑了：招牌與牆上的燈亮著。 */
  readonly lampsLit: boolean;
}

const BUILDERS = {
  marketRow: createStorefrontRow,
} satisfies Record<string, (options: BuildOptions) => Group>;

export type SiteBuildingId = keyof typeof BUILDERS;

export function createSiteBuilding({ id, x, z }: SiteBuilding, options: BuildOptions): Group {
  const building = BUILDERS[id](options);
  building.position.set(ftToM(x), ftToM(CURB_HEIGHT_FT), ftToM(z));
  return building;
}
