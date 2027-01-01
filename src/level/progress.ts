// 進度：解鎖規則（關卡與世界）與「過關後怎麼更新存檔」。純函式，不 import three、不碰 DOM。
// 「已解鎖」不另外存，一律由各關星數推導（計畫 7.1）。
import { levelRecord, type SaveData, type SavedStars } from '../core/save';
import { WORLDS, levelById, nextLevelId, worldLevels } from './levelCatalog';
import { PROTOTYPE_WORLD } from './levelSchema';

/** 解鎖下一關需要的星數：前一關過關（至少 1 星）就行。 */
export const STARS_TO_UNLOCK_NEXT = 1;

/**
 * 解鎖某個世界要在「編號比它小的世界」累計拿到幾顆星（可調）。
 * 沒列的世界（第 1 世界、原型關的世界 0）一開始就開著。
 * 第 4 世界（窄位脫困）只要 6 顆，第 1 世界過六關就開：它不必等第 2、3 世界（docs/web-rollout-plan.md §6）。
 * 第 5 世界（日本）沒列：一開始就開著，換個口味隨時可以去（docs/web-japan-plan.md §5）。
 */
export const WORLD_UNLOCK_TOTAL_STARS: Readonly<Record<number, number>> = { 2: 7, 3: 14, 4: 6 };

/** 一次過關的成績（要寫進存檔的部分）。 */
export interface LevelResult {
  readonly stars: SavedStars;
  /** 成績時間（秒）。 */
  readonly timeS: number;
  /** 總分（level/points.ts）。 */
  readonly points: number;
  /** 這一次拿到的挑戰 id。 */
  readonly challenges: readonly string[];
}

/** 這一關存下來的最佳星數；沒過關是 0。 */
export function bestStars(save: SaveData, levelId: string): number {
  return levelRecord(save, levelId)?.stars ?? 0;
}

/**
 * 依「一個世界的關卡順序」判斷某一關有沒有解鎖：
 * 第 1 關預設解鎖；第 n 關在第 n−1 關拿到至少 1 星後解鎖。不在清單裡的 id 一律沒解鎖。
 * @param orderedIds 同一個世界的關卡 id，依關卡順序
 */
export function isUnlockedIn(
  orderedIds: readonly string[],
  levelId: string,
  save: SaveData,
): boolean {
  const index = orderedIds.indexOf(levelId);
  if (index < 0) {
    return false;
  }
  const previousId = orderedIds[index - 1];
  return previousId === undefined || bestStars(save, previousId) >= STARS_TO_UNLOCK_NEXT;
}

/** 某個世界現在拿到的星數（各關最佳星數的總和；只算目錄裡有的關）。 */
export function worldStars(save: SaveData, world: number): number {
  return worldLevels(world).reduce((total, level) => total + bestStars(save, level.id), 0);
}

/**
 * 還差幾顆星才解鎖這個世界；0 = 已經解鎖。
 * 算的是編號比它小的世界（1 … world − 1）累計的星數，門檻在 WORLD_UNLOCK_TOTAL_STARS。
 */
export function starsToUnlockWorld(world: number, save: SaveData): number {
  const needed = WORLD_UNLOCK_TOTAL_STARS[world];
  if (needed === undefined) {
    return 0;
  }
  let earned = 0;
  for (let earlier = 1; earlier < world; earlier += 1) {
    earned += worldStars(save, earlier);
  }
  return Math.max(needed - earned, 0);
}

/** 這個世界有沒有解鎖。`?unlock=all`（unlockAll）時每個世界都算解鎖；這只影響畫面，不會寫進存檔。 */
export function isWorldUnlocked(world: number, save: SaveData, unlockAll = false): boolean {
  return unlockAll || starsToUnlockWorld(world, save) === 0;
}

/**
 * 目錄裡的某一關有沒有解鎖：它的世界要解鎖，而且同一個世界的前一關至少 1 星。
 * 過過的關一直開著：改了順序、前一關重做而清掉紀錄、世界的門檻變了，都不會把它鎖回去。
 * `?unlock=all`（unlockAll）時目錄裡的每一關都算解鎖；這只影響畫面，不會寫進存檔。
 */
export function isUnlocked(levelId: string, save: SaveData, unlockAll = false): boolean {
  const level = levelById(levelId);
  if (level === undefined) {
    return false;
  }
  if (unlockAll || bestStars(save, levelId) > 0) {
    return true;
  }
  return (
    isWorldUnlocked(level.world, save) &&
    isUnlockedIn(
      worldLevels(level.world).map((sibling) => sibling.id),
      levelId,
      save,
    )
  );
}

/**
 * 過關後的「下一關」：同一個世界的下一關；這個世界玩完了，就是後面的世界裡第一個開著的關；
 * 後面沒有了，回頭找第一個還沒過的關，全部都過了就從第 1 關再來。原型關與不認得的 id 沒有下一關。
 * @param save 已經記進這一次成績的存檔：剛拿到的星可能正好打開下一個世界
 */
export function nextOpenLevelId(
  levelId: string,
  save: SaveData,
  unlockAll = false,
): string | undefined {
  const world = levelById(levelId)?.world;
  const sibling = nextLevelId(levelId);
  if (sibling !== undefined || world === undefined || world === PROTOTYPE_WORLD) {
    return sibling;
  }
  const open = WORLDS.flatMap(worldLevels).filter(({ id }) => isUnlocked(id, save, unlockAll));
  const next =
    open.find((level) => level.world > world) ??
    open.find(({ id }) => bestStars(save, id) === 0) ??
    open[0];
  return next?.id;
}

/**
 * 標題畫面上「開始／繼續」要進的關：上次離開時還沒過的那一關；過了就是它的下一關。
 * 沒有上次（第一次來、加這個功能之前的存檔），或上次那一關還鎖著（用網址直接進去的）：第一個開著、還沒過的關；全部過了就是第 1 關。
 * @param lastLevelId 這台裝置上次進的關
 */
export function titleLevelId(save: SaveData, lastLevelId: string | undefined): string {
  if (lastLevelId !== undefined && isUnlocked(lastLevelId, save)) {
    const next = bestStars(save, lastLevelId) === 0 ? lastLevelId : nextOpenLevelId(lastLevelId, save);
    if (next !== undefined) {
      return next;
    }
  }
  const ids = WORLDS.flatMap(worldLevels).map(({ id }) => id);
  const first = ids.find((id) => isUnlocked(id, save) && bestStars(save, id) === 0) ?? ids[0];
  if (first === undefined) {
    throw new Error('關卡目錄是空的');
  }
  return first;
}

/** 全部關卡加起來的成績（標題畫面用）。 */
export interface ProgressTotals {
  /** 過了幾關、一共幾關。 */
  readonly cleared: number;
  readonly levels: number;
  readonly stars: number;
  /** 各關最高分的總和；還沒有分數的關算 0。 */
  readonly points: number;
}

export function progressTotals(save: SaveData): ProgressTotals {
  const records = WORLDS.flatMap(worldLevels).map(({ id }) => levelRecord(save, id));
  return {
    cleared: records.filter((record) => record !== undefined).length,
    levels: records.length,
    stars: records.reduce((total, record) => total + (record?.stars ?? 0), 0),
    points: records.reduce((total, record) => total + (record?.points ?? 0), 0),
  };
}

/** 這一關存檔裡曾經拿過的挑戰 id；沒過關是空的。 */
export function bestChallenges(save: SaveData, levelId: string): readonly string[] {
  return levelRecord(save, levelId)?.challenges ?? [];
}

/** 這一關存下來的最高分；沒過關、或是加計分之前過的關是 undefined。 */
export function bestPoints(save: SaveData, levelId: string): number | undefined {
  return levelRecord(save, levelId)?.points;
}

/**
 * 把一次過關的成績併進存檔：星數取大、時間取小、分數取大、挑戰取聯集（各自取最好的，不一定來自同一次）。
 * 回傳新的存檔，不改傳進來的那一份。
 */
export function recordResult(save: SaveData, levelId: string, result: LevelResult): SaveData {
  const previous = levelRecord(save, levelId);
  const stars: SavedStars =
    previous !== undefined && previous.stars > result.stars ? previous.stars : result.stars;
  const bestTimeS =
    previous !== undefined ? Math.min(previous.bestTimeS, result.timeS) : result.timeS;
  const points = Math.max(previous?.points ?? 0, result.points);
  // 聯集：先前拿過的照原本的順序，後面接這一次新拿到的。
  const challenges = [...new Set([...(previous?.challenges ?? []), ...result.challenges])];
  return { ...save, levels: { ...save.levels, [levelId]: { stars, bestTimeS, points, challenges } } };
}
