// 有基地資料的關。其他關的四周還是照環境排的擺設（props/environmentLayout.ts）。
import { AIRPORT_LOT } from './airportLot';
import { BASEMENT } from './basement';
import { BAY_HILL } from './bayHill';
import { BEACH } from './beach';
import { BRICK_GARAGE } from './brickGarage';
import { CINEMA } from './cinema';
import { CLUB_LOT } from './clubLot';
import { CLUB_SIDE } from './clubSide';
import { DINER_LOT } from './dinerLot';
import { DINING_STREET } from './diningStreet';
import { DOWNTOWN } from './downtown';
import { DRIVE_THRU } from './driveThru';
import { DUSK_HILL } from './duskHill';
import { GROCERY } from './grocery';
import { HOME_ALLEY } from './homeAlley';
import { MAIN_STREET } from './mainStreet';
import { MARKET } from './market';
import { NURSERY } from './nursery';
import { PLAZA } from './plaza';
import { PUBLIC_GARAGE } from './publicGarage';
import { RAIN_HILL } from './rainHill';
import { ROOFTOP } from './rooftop';
import type { SitePlan } from './sitePlan';

const SITES: Readonly<Record<string, SitePlan>> = {
  w1_l01: MARKET,
  w1_l02: PLAZA,
  w1_l03: DINER_LOT,
  w1_l04: CLUB_LOT,
  w1_l05: MAIN_STREET,
  w1_l08: HOME_ALLEY,
  w1_l09: DOWNTOWN,
  w1_l10: CINEMA,
  w2_l01: BAY_HILL,
  w2_l03: DUSK_HILL,
  w2_l04: RAIN_HILL,
  w3_l01: PUBLIC_GARAGE,
  w3_l03: BASEMENT,
  w3_l04: BRICK_GARAGE,
  w3_l06: ROOFTOP,
  w4_l01: GROCERY,
  w4_l02: NURSERY,
  w4_l03: BEACH,
  w4_l04: CLUB_SIDE,
  w4_l05: DINING_STREET,
  w4_l06: AIRPORT_LOT,
  w4_l07: DRIVE_THRU,
};

/** 這一關的基地；沒有就是 undefined。 */
export function sitePlanOf(level: { readonly id?: string | undefined } | undefined): SitePlan | undefined {
  return level?.id === undefined ? undefined : SITES[level.id];
}
