// 測試共用：有基地資料（src/sites/）的關。
import { LEVELS } from '../src/level/levelCatalog';
import type { LevelDefinition } from '../src/level/levelSchema';
import { sitePlanOf } from '../src/sites';
import type { SitePlan } from '../src/sites/sitePlan';

export interface SiteLevel {
  readonly id: string;
  readonly level: LevelDefinition;
  readonly plan: SitePlan;
}

export const SITE_LEVELS: readonly SiteLevel[] = LEVELS.flatMap((level) => {
  const plan = sitePlanOf(level);
  return plan === undefined ? [] : [{ id: level.id, level, plan }];
});
