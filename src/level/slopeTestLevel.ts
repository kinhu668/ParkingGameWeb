// 斜坡的技術試作關（docs/web-c3-plan.md）：一條整片傾斜的測試街道，只能用 `?level=c3_slope&grade=<坡度>` 進去。
// JSON 放在 src/levels/dev/，關卡目錄不收，所以不出現在選關、不算解鎖、不存檔。
import slopeJson from '../levels/dev/c3_slope.json';
import { parseLevel, type LevelDefinition } from './levelSchema';

export const SLOPE_TEST_LEVEL_ID = slopeJson.id;

/** @param gradePercent 坡度（%，0–25）；不給 = JSON 裡的坡度 */
export function slopeTestLevel(gradePercent: number = slopeJson.grade.percent): LevelDefinition {
  return parseLevel(
    { ...slopeJson, grade: { ...slopeJson.grade, percent: gradePercent } },
    'dev/c3_slope.json',
  );
}
