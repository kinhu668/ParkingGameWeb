// 基地上的建築與大件佈景：資料檔用名字指定（SitePlan.buildings）。每一個的本地座標：正面在 z = 0、朝 +Z（南），
// y = 0 是人行道的頂面；加油站站在柏油上，原點是棚子的中心；籬笆後面的房子朝 −Z。
// 車開得進去的（電影院樓下、後巷的車庫）直接用關卡的座標，y = 0 是柏油。
import type { Group } from 'three';
import { ftToM } from '../core/units';
import type { SiteBuilding } from '../sites/sitePlan';
import { createAlleyHomes } from './alleyHomes';
import { createAlleyWest } from './alleyWest';
import { createBackyards } from './backyards';
import { createCinemaFront } from './cinemaFront';
import { createCinemaHall } from './cinemaHall';
import { createClubFront } from './clubFront';
import { CURB_HEIGHT_FT } from './curbs';
import { createDiner } from './diner';
import { createGasStation } from './gasStation';
import { createPlazaRow } from './plazaStores';
import { createStorefrontRow } from './storefront';
import type { BuildingOptions } from './storefrontKit';

const BUILDERS = {
  marketRow: { create: createStorefrontRow, baseFt: CURB_HEIGHT_FT },
  plazaRow: { create: createPlazaRow, baseFt: CURB_HEIGHT_FT },
  diner: { create: createDiner, baseFt: CURB_HEIGHT_FT },
  clubFront: { create: createClubFront, baseFt: CURB_HEIGHT_FT },
  gasStation: { create: createGasStation, baseFt: 0 },
  backyards: { create: createBackyards, baseFt: CURB_HEIGHT_FT },
  alleyWest: { create: createAlleyWest, baseFt: 0 },
  alleyHomes: { create: createAlleyHomes, baseFt: 0 },
  cinemaHall: { create: createCinemaHall, baseFt: 0 },
  cinemaFront: { create: createCinemaFront, baseFt: 0 },
} satisfies Record<string, { readonly create: (options: BuildingOptions) => Group; readonly baseFt: number }>;

export type SiteBuildingId = keyof typeof BUILDERS;
export const SITE_BUILDING_IDS = Object.keys(BUILDERS) as readonly SiteBuildingId[];

export function createSiteBuilding({ id, x, z }: SiteBuilding, options: BuildingOptions): Group {
  const { create, baseFt } = BUILDERS[id];
  const building = create(options);
  building.position.set(ftToM(x), ftToM(baseFt), ftToM(z));
  return building;
}
