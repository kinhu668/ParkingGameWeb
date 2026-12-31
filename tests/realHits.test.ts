// 「看得到的就是撞得到的」的比對本身：每一關都在某一組裡，而且故意擺錯的地方真的抓得到。
import { describe, expect, test } from 'vitest';
import { obbFromFt, type Obstacle } from '../src/level/collision';
import { levelById } from '../src/level/levelCatalog';
import type { LevelDefinition } from '../src/level/levelSchema';
import { GROUPS, mismatches } from './realHitsLevels';
import { SITE_LEVELS } from './siteLevels';

test('每一關都比對過，不多不少', () => {
  // 原型關沒有基地資料，不在遊戲裡。
  expect(GROUPS.flat().sort()).toEqual(SITE_LEVELS.map(({ id }) => id).sort());
});

describe('故意擺錯（w3_l03）', () => {
  const level = levelById('w3_l03');
  if (level === undefined) {
    throw new Error('找不到 w3_l03');
  }
  const obstacles = level.layout.obstacles ?? [];
  const withObstacles = (changed: readonly Obstacle[]): LevelDefinition => ({ ...level, layout: { ...level.layout, obstacles: changed } });

  test('多一個看不見的東西：抓得到', { timeout: 60_000 }, () => {
    const { xFt, zFt } = level.startFt;
    const ghost = obbFromFt({ centerXFt: xFt, centerZFt: zFt - 14, widthFt: 1, lengthFt: 1, headingDeg: 0 });
    expect(mismatches(withObstacles([...obstacles, ghost]))).toEqual([expect.stringContaining(`low：算碰撞，那裡卻沒有東西：第 ${obstacles.length} 個`), expect.stringContaining('high：算碰撞')]);
  });

  test('一台停著的車撞不到：抓得到', { timeout: 60_000 }, () => {
    const missing = level.obstaclesFt.findIndex(({ type }) => type === 'parked_car');
    const found = mismatches(withObstacles(obstacles.map((obstacle, index) => (index === missing ? { ...obstacle, shapes: [] } : obstacle))));
    expect(found.some((line) => line.startsWith('high：看得到，車卻穿過去'))).toBe(true);
    expect(found.some((line) => line.startsWith('low：看得到，車卻穿過去'))).toBe(true);
  });
});
