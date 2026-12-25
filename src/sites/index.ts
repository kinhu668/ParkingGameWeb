// 有基地資料的關。其他關的四周還是照環境排的擺設（props/environmentLayout.ts）。
import { MARKET } from './market';
import type { SitePlan } from './sitePlan';

const SITES: Readonly<Record<string, SitePlan>> = {
  w1_l01: MARKET,
};

/** 這一關的基地；沒有就是 undefined。 */
export function sitePlanOf(level: { readonly id?: string | undefined } | undefined): SitePlan | undefined {
  return level?.id === undefined ? undefined : SITES[level.id];
}
