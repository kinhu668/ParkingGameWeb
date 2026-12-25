// 有基地資料的關。其他關的四周還是照環境排的擺設（props/environmentLayout.ts）。
import { CLUB_LOT } from './clubLot';
import { DINER_LOT } from './dinerLot';
import { MARKET } from './market';
import { PLAZA } from './plaza';
import type { SitePlan } from './sitePlan';

const SITES: Readonly<Record<string, SitePlan>> = {
  w1_l01: MARKET,
  w1_l02: PLAZA,
  w1_l03: DINER_LOT,
  w1_l04: CLUB_LOT,
};

/** 這一關的基地；沒有就是 undefined。 */
export function sitePlanOf(level: { readonly id?: string | undefined } | undefined): SitePlan | undefined {
  return level?.id === undefined ? undefined : SITES[level.id];
}
