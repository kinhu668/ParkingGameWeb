// 關卡目錄：把 src/levels/*.json 全部載入、驗證，依 id 排序。不 import three、不碰 DOM。
// 任何一份 JSON 不合格，或 id 與檔名不同，模組載入時就丟錯（測試與建置都會擋下來）。
import { parseLevel, PROTOTYPE_WORLD, type LevelDefinition } from './levelSchema';
import { PROTOTYPE_LEVEL } from './prototypeLayout';
import { SLOPE_TEST_LEVEL_ID, slopeTestLevel } from './slopeTestLevel';

/** 建置時由 Vite 收集：檔案路徑 → JSON 內容。只收這一層，不含子資料夾。 */
const LEVEL_FILES: Readonly<Record<string, unknown>> = import.meta.glob('../levels/*.json', {
  import: 'default',
  eager: true,
});

const JSON_EXTENSION = '.json';

/** 一個世界有幾關（關卡選擇畫面的格子數）。 */
export const LEVELS_PER_WORLD = 10;

/**
 * 關卡選擇畫面的世界分頁，依顯示順序：1 停車場入門、2 路邊停車、3 立體停車場、4 窄位脫困。
 * 還沒有任何關卡的世界也列在這裡（分頁照樣顯示，格子都是「即將推出」）。
 */
export const WORLDS: readonly number[] = [1, 2, 3, 4];

/** 沒有別的依據時，關卡選擇畫面顯示的世界。 */
const DEFAULT_WORLD = 1;

/** 關卡 id 裡的編號固定兩位數（`w1_l03`）。 */
const SLOT_NUMBER_DIGITS = 2;

/** `../levels/w1_l03.json` → `w1_l03.json`。 */
function fileNameOf(path: string): string {
  return path.slice(path.lastIndexOf('/') + 1);
}

function loadLevels(): readonly LevelDefinition[] {
  const levels = Object.entries(LEVEL_FILES).map(([path, raw]) => {
    const fileName = fileNameOf(path);
    const level = parseLevel(raw, fileName);
    if (`${level.id}${JSON_EXTENSION}` !== fileName) {
      throw new Error(`${fileName}: id 必須與檔名相同，拿到 ${JSON.stringify(level.id)}`);
    }
    return level;
  });
  // 用字元碼排序，不受執行環境的語系影響。
  return levels.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/** 全部的關卡（含原型關），依 id 排序。 */
export const LEVELS: readonly LevelDefinition[] = loadLevels();

/** id → 關卡。用 Map，`toString` 之類的 id 才不會誤中。 */
const LEVELS_BY_ID: ReadonlyMap<string, LevelDefinition> = new Map(
  LEVELS.map((level) => [level.id, level]),
);

/** 全部的關卡 id（依字母順序）。 */
export const LEVEL_IDS: readonly string[] = LEVELS.map((level) => level.id);

/** 找 id 對應的關卡；沒有就回傳 undefined。 */
export function levelById(id: string): LevelDefinition | undefined {
  return LEVELS_BY_ID.get(id);
}

/** 某個世界的關卡，依 id 排序（= 關卡順序）。 */
export function worldLevels(world: number): readonly LevelDefinition[] {
  return LEVELS.filter((level) => level.world === world);
}

/** 關卡選擇畫面上的一格：這個世界的第幾關，以及那一關（還沒做的是 undefined）。 */
export interface WorldSlot {
  /** 從 1 開始的關卡編號。 */
  readonly number: number;
  /** 這一格對應的關卡 id（`w<世界>_l<兩位數編號>`）。 */
  readonly id: string;
  /** 目錄裡有這個 id 才有值；沒有 = 這一關還沒做。 */
  readonly level: LevelDefinition | undefined;
}

/** 第 world 個世界第 number 關的 id：`w1_l03`。 */
function slotLevelId(world: number, number: number): string {
  return `w${world}_l${String(number).padStart(SLOT_NUMBER_DIGITS, '0')}`;
}

/**
 * 某個世界的全部格子（固定 LEVELS_PER_WORLD 格），依編號排序。
 * 目錄裡還沒有的關也佔一格，關卡選擇畫面顯示成「即將推出」。
 */
export function worldSlots(world: number): readonly WorldSlot[] {
  return Array.from({ length: LEVELS_PER_WORLD }, (_, index) => {
    const id = slotLevelId(world, index + 1);
    return { number: index + 1, id, level: levelById(id) };
  });
}

/**
 * 進關卡選擇畫面時顯示哪個世界：有效的 `?world=` ＞ 剛離開的那一關所在的世界 ＞ 第 1 世界。
 * @param requestedWorld `parseWorldParam` 的結果；不在 WORLDS 裡就當作沒給
 * @param currentWorld 這個分頁正在玩／剛離開的那一關所在的世界；沒有、或不在 WORLDS 裡（原型關的世界 0）就當作沒有
 */
export function entryWorld(
  requestedWorld: number | undefined,
  currentWorld: number | undefined,
): number {
  for (const world of [requestedWorld, currentWorld]) {
    if (world !== undefined && WORLDS.includes(world)) {
      return world;
    }
  }
  return DEFAULT_WORLD;
}

/** 同一個世界的下一關的 id；最後一關、原型關或不認得的 id 回傳 undefined。 */
export function nextLevelId(id: string): string | undefined {
  const level = levelById(id);
  if (level === undefined || level.world === PROTOTYPE_WORLD) {
    return undefined;
  }
  const siblings = worldLevels(level.world);
  return siblings[siblings.indexOf(level) + 1]?.id;
}

/** 網址要求的關卡決議結果。 */
export type LevelRequest =
  | { readonly kind: 'level'; readonly level: LevelDefinition }
  /** 網址給了目錄裡沒有的 id；不悄悄換成別關，由呼叫端顯示錯誤與可用清單。 */
  | { readonly kind: 'unknown'; readonly id: string };

/**
 * 決定要進哪一關。
 * @param requestedId `parseLevelParam` 的結果；undefined = 網址沒有指定，進原型關
 * @param gradePercent `parseGradeParam` 的結果；只有斜坡試作關（不在目錄裡）用得到
 */
export function resolveLevelRequest(
  requestedId: string | undefined,
  gradePercent?: number,
): LevelRequest {
  if (requestedId === undefined) {
    return { kind: 'level', level: PROTOTYPE_LEVEL };
  }
  const level =
    requestedId === SLOPE_TEST_LEVEL_ID ? slopeTestLevel(gradePercent) : levelById(requestedId);
  return level === undefined ? { kind: 'unknown', id: requestedId } : { kind: 'level', level };
}
