// 「看得到的就是撞得到的」：一關畫出來的東西與會擋車的東西，高、低兩種畫質都對一遍。
// 一關要開好幾萬個位置，全部的關分成幾組、一組一個測試檔（realHits1–10.test.ts），同時跑才快。
import { describe, expect, test } from 'vitest';
import { mToFt } from '../src/core/units';
import { LEVELS } from '../src/level/levelCatalog';
import type { LevelDefinition } from '../src/level/levelSchema';
import { QUALITY_PRESETS } from '../src/render/renderConfig';
import type { VehicleState } from '../src/vehicle/bicycleModel';
import { drive, gapAt, overlapIn, seenIn } from './realHits';

export const GROUPS: readonly (readonly string[])[] = [
  ['w1_l02', 'w4_l05'],
  ['w1_l04', 'w4_l04'],
  ['w1_l08', 'w1_l10', 'w1_l05'],
  ['w1_l01', 'w1_l03', 'w1_l09', 'w3_l03'],
  ['w2_l01', 'w2_l03', 'w2_l04'],
  ['w3_l01', 'w3_l04'],
  ['w3_l06', 'w4_l01', 'w4_l07'],
  ['w4_l02', 'w4_l03', 'w4_l06'],
  ['w5_l01', 'w5_l02', 'w5_l03', 'w5_l04'],
  ['w5_l05', 'w5_l06', 'w5_l07'],
];

/** 差這麼多（英尺，大約 9 公分）以內算對得上：門把、鉚釘、葉片的尖端不一根一根量。 */
const TOLERANCE_FT = 0.3;

/** 對不上的地方，一樣東西一筆（差最多的那一處）；都對得上就是空的。 */
export function mismatches(level: LevelDefinition): string[] {
  const obstacles = level.layout.obstacles ?? [];
  const found = new Map<string, { readonly gap: number; readonly text: string }>();
  const report = (what: string, gap: number, x: number, z: number): void => {
    if (gap > (found.get(what)?.gap ?? -1)) {
      found.set(what, { gap, text: `${what} (${x.toFixed(1)}, ${z.toFixed(1)})${Number.isFinite(gap) && gap > 0 ? ` ${gap.toFixed(2)} ft` : ''}` });
    }
  };
  const looks = (['low', 'high'] as const).map((quality) => {
    const seen = seenIn(level, QUALITY_PRESETS[quality]);
    return { quality, seen, overlap: overlapIn(level, seen, TOLERANCE_FT) };
  });
  const through = (pose: VehicleState): void => {
    for (const { quality, overlap } of looks) {
      const hit = overlap(pose);
      if (hit !== undefined) {
        report(`${quality}：看得到，車卻穿過去：${hit.name}`, 0, hit.x, hit.z);
      }
    }
  };
  drive(level, through, ({ index, free, touching }) => {
    through(free);
    const obstacle = obstacles[index];
    if (obstacle === undefined || obstacle.limit === true) {
      return;
    }
    const type = level.obstaclesFt[index]?.type;
    for (const { quality, seen } of looks) {
      const gap = gapAt(touching, obstacle, seen, 1.5, type === 'pallet');
      if (gap > TOLERANCE_FT) {
        report(`${quality}：算碰撞，那裡卻沒有東西：第 ${index} 個 ${type ?? '基地的東西'}`, gap, mToFt(touching.x), mToFt(touching.z));
      }
    }
  });
  return [...found.values()].map(({ text }) => text);
}

export function testGroup(group: number): void {
  describe.each(GROUPS[group] ?? [])('%s', (id) => {
    test('從起點往外每 1 ft、每 22.5 度找一遍：算碰撞的地方看得到東西，看得到的東西車穿不過去', { timeout: 180_000 }, () => {
      const level = LEVELS.find((candidate) => candidate.id === id);
      if (level === undefined) {
        throw new Error(`沒有 ${id}`);
      }
      expect(mismatches(level)).toEqual([]);
    });
  });
}
