// 測試共用：平地的停車場、郵局與市區（w1_ 開頭）：第 1 世界，加上搬到第 2 世界的 w1_l05 與 w1_l09。
import { LEVELS } from '../src/level/levelCatalog';

export const FLAT_LEVELS = LEVELS.filter(({ id }) => id.startsWith('w1_'));
