// 關卡 JSON 的 schema：手寫驗證（不加套件）＋ 英尺／度 → 判定與物理用的公尺／弧度。
// 不 import three、不碰 DOM。JSON 的欄位名是規格的 snake_case；解析後一律 camelCase、單位寫在名字上。
// 座標約定（規格第 6 節）：pos 是 [x, y, z]（英尺），heading 0 朝 −Z、從上方看順時針為正（度）。
import { PARKING_RULES, SLOPE_RULES } from '../core/gameConfig';
import { forward, type GroundVector } from '../core/heading';
import { scaled } from '../core/outline';
import { degToRad, ftToM, mToFt } from '../core/units';
import { sitePlanOf } from '../sites';
import type { SitePlan } from '../sites/sitePlan';
import type { VehicleState } from '../vehicle/bicycleModel';
import {
  CAR_MODEL_DIMS_FT,
  CAR_MODEL_IDS,
  carModelMix,
  type CarModelId,
} from '../vehicle/carModels';
import { PLAYER_CARS, PLAYER_CAR_IDS, type PlayerCarId } from '../vehicle/playerCars';
import { boundsWallsFt, boxShapes, obbCorners, obbFromFt, obbsOverlap, obstacleOf, place, shapeOf, shapesOf, vehicleObb, type Obb, type ObbFt, type Obstacle } from './collision';
import { outlinesOf } from './obstacleOutlines';
import {
  OBSTACLE_DEFAULT_SIZE_FT,
  defaultObstacleSizeFt,
  isObstacleType,
  type ObstacleType,
} from './obstacleTypes';
import { parkingSpotFromFt, type ParkingSpotFt } from './parkingJudge';
import { rulesFromLevel, type SessionRules } from './scoring';
import type { SessionGoal, SessionLayout } from './session';
import { siteObstacles } from './siteObstacles';
import { rampSlope, slopedPlane, splitLevel, type Ramp, type SplitLevel, type Terrain } from './terrain';

/** `environment` 可用的值：做好擺設的場景環境。 */
export const LEVEL_ENVIRONMENTS = [
  'open_lot',
  'warehouse_club',
  'post_office',
  'city_street',
  'narrow_alley',
  'parking_garage',
] as const;

export type LevelEnvironment = (typeof LEVEL_ENVIRONMENTS)[number];

/** 車庫：燈與日光照關卡自己的天氣算好，網址換不掉；只有它有上下兩層（split）。 */
export const GARAGE_ENVIRONMENT = 'parking_garage' satisfies LevelEnvironment;

/** 戶外的七種天氣。 */
export const OUTDOOR_WEATHERS = ['clear', 'dusk', 'rain', 'wet', 'storm', 'night', 'rain_night'] as const;

/** 日光燈的「天氣」：只能配 `parking_garage`。 */
export const INDOOR_WEATHER = 'garage';

/** `weather` 可用的值。 */
export const LEVEL_WEATHERS = [...OUTDOOR_WEATHERS, INDOOR_WEATHER] as const;

export type LevelWeather = (typeof LEVEL_WEATHERS)[number];

/** `weather` 不填時的值。 */
export const DEFAULT_LEVEL_WEATHER: LevelWeather = 'clear';

/**
 * `parking` 可用的值：bay = 一般車位（車頭入庫與倒車入庫都算停妥），
 * parallel = 路邊平行停車（只接受 target.heading 那一個朝向，與車流同向）。
 */
export const LEVEL_PARKINGS = ['bay', 'parallel'] as const;

export type LevelParking = (typeof LEVEL_PARKINGS)[number];

/**
 * `goal` 可用的值：park = 停進 `target` 車位（預設）；exit = 開出去，`target` 是出口帶
 * （`heading` 是開出去的方向，`size` 是 [橫向寬, 沿方向的深]，出口線是靠車那一邊的邊）。
 */
export const LEVEL_GOALS = ['park', 'exit'] as const satisfies readonly SessionGoal[];

export type LevelGoal = (typeof LEVEL_GOALS)[number];

/** `goal` 不填時的值。 */
export const DEFAULT_LEVEL_GOAL: LevelGoal = 'park';

/** `world` 的範圍：1–5 是正式世界，0 保留給原型關（不出現在選關、不存檔）。 */
export const PROTOTYPE_WORLD = 0;
const MAX_WORLD = 5;

/** id 只能是小寫英數與底線（同時是檔名與網址參數值）。 */
const LEVEL_ID_PATTERN = /^[a-z0-9_]+$/;

/** heading 的範圍是 [0, 360)。 */
const FULL_TURN_DEG = 360;

/** `rows[].angle` 不填時的值：車位與車排垂直。 */
const DEFAULT_ROW_ANGLE_DEG = 90;

/** 車位與車排方向的夾角至少要這麼大（再小車位就疊在一起了）；剛好 0 或 180 是路邊的平行格，另外算。 */
const MIN_ROW_ANGLE_DEG = 30;

/** `rows[].size` 不填時的車位大小（英尺）：寬 9、長 18。 */
const DEFAULT_STALL_SIZE_FT = { widthFt: 9, lengthFt: 18 } as const;

/** 一排最多幾格。 */
const MAX_ROW_COUNT = 60;

/** 垂直車位的車有一部分倒車入庫：每 ROW_BACKED_IN_EVERY 格一台（斜角車位一律車頭入庫）。 */
const ROW_BACKED_IN_EVERY = 4;

/** `start.parked` 的起點方向與車位方向（或反向）最多差這麼多度。 */
const PARKED_START_HEADING_EPSILON_DEG = 0.01;

/** 夾角容許值的上限：180° 等於完全不檢查方向，再大沒有意義。 */
const MAX_ANGLE_TOLERANCE_DEG = 180;

/** 開出去的關：車頭朝外就好，跟出口的方向差 90° 以內。 */
const EXIT_ANGLE_TOLERANCE_DEG = 90;

/** 車的起始姿態（英尺、度）。 */
export interface LevelStartFt {
  readonly xFt: number;
  readonly zFt: number;
  readonly headingDeg: number;
}

/** 車排（`rows`）展開後的一格車位（英尺、度）。 */
export interface LevelStallFt {
  readonly centerXFt: number;
  readonly centerZFt: number;
  /** 車頭入庫時車頭朝的方向。 */
  readonly headingDeg: number;
  /** 橫向（垂直於 heading）的寬度。 */
  readonly widthFt: number;
  /** 縱向（沿 heading）的長度。 */
  readonly lengthFt: number;
  /** 這一格有沒有停車（有 = 展開成一台 parked_car）。 */
  readonly occupied: boolean;
  /** 路邊的平行格（`rows[].angle` 是 0 或 180）：格子沿車排方向頭尾相接。標線畫頭尾兩條，不是左右兩條。 */
  readonly parallel?: true;
}

/** 可行駛範圍：軸對齊矩形（英尺）。 */
export interface LevelBoundsFt {
  readonly minXFt: number;
  readonly minZFt: number;
  readonly maxXFt: number;
  readonly maxZFt: number;
}

/** 一個障礙物：碰撞盒的中心、方向與大小（英尺、度）；大小已經補上類型的預設值。 */
export interface LevelObstacleFt {
  readonly type: ObstacleType;
  readonly centerXFt: number;
  readonly centerZFt: number;
  readonly headingDeg: number;
  /** 橫向（垂直於 heading）的寬度。 */
  readonly widthFt: number;
  /** 縱向（沿 heading）的長度。 */
  readonly lengthFt: number;
  /** 停放車輛（parked_car）是哪一款車：碰撞盒就是這款車的外框。其他類型沒有這個欄位。 */
  readonly model?: CarModelId;
  /** 停放車輛的車色（#rrggbb）；不寫 = 從這款車的配色裡挑一組。 */
  readonly paint?: string;
}

/**
 * 地面標示的種類（`markings`）：不會撞到、不進判定，只是畫在地上的漆。
 * `compact` 小車位口的 COMPACT 字（字的上方朝 heading）。
 */
export const LEVEL_MARKING_TYPES = ['compact'] as const;

/** `markings[].size` 不填時的大小（英尺）。 */
const DEFAULT_MARKING_SIZE_FT = { widthFt: 6.4, lengthFt: 2.6 };

/** 一個地面標示：中心、方向與大小（英尺、度）；大小已經補上類型的預設值。 */
export interface LevelMarkingFt {
  readonly type: (typeof LEVEL_MARKING_TYPES)[number];
  readonly centerXFt: number;
  readonly centerZFt: number;
  readonly headingDeg: number;
  /** 橫向（垂直於 heading）的寬度。 */
  readonly widthFt: number;
  /** 縱向（沿 heading）的長度。 */
  readonly lengthFt: number;
}

/** 解析、驗證過的一關。選填欄位已補上預設值。 */
export interface LevelDefinition {
  /** 與檔名相同，全域唯一。 */
  readonly id: string;
  /** 關卡名稱的翻譯鍵（兩種語言都要有，由測試把關）。 */
  readonly nameKey: string;
  readonly world: number;
  readonly environment: LevelEnvironment;
  readonly weather: LevelWeather;
  /** 玩家開哪一台車，以及它的漆色（playerCars.ts 的 paints）。 */
  readonly vehicle: PlayerCarId;
  readonly paint: string;
  /** 超過就失敗（秒）。 */
  readonly timeLimitS: number;
  /** 2 星門檻（秒），一定小於 timeLimitS。 */
  readonly targetTimeS: number;
  /** 碰撞次數大於這個值才失敗。 */
  readonly maxCollisions: number;
  /** 「幾把內完成」的門檻（`max_moves`）；沒有這個欄位 = 這一關沒有這項挑戰。 */
  readonly maxMoves?: number;
  /** 可行駛範圍；沒有這個欄位 = 沒有邊界。 */
  readonly boundsFt?: LevelBoundsFt;
  readonly startFt: LevelStartFt;
  /** 過關條件：停進去，或開出去。 */
  readonly goal: LevelGoal;
  /** 停車種類；bay 的 spotFt 一定有 headInHeadingDeg，parallel 一定沒有。開出去的關沒有車位可停，沒有這個欄位。 */
  readonly parking?: LevelParking;
  /** 目標車位；angleToleranceDeg 一定有值。開出去的關是出口帶（車頭朝外就好，容許值是 90）。 */
  readonly spotFt: ParkingSpotFt;
  /** 障礙物：JSON 的 `obstacles`（依原順序）在前，`rows` 展開的停放車在後。 */
  readonly obstaclesFt: readonly LevelObstacleFt[];
  /** `rows` 展開的全部車位（含空格），依 rows 的順序；畫標線用。沒有 rows 是空的。 */
  readonly stallsFt: readonly LevelStallFt[];
  /** `markings`：地面標示（依原順序）；沒有這個欄位是空的。 */
  readonly markingsFt: readonly LevelMarkingFt[];
  /** `start.parked`：起點所在的那一格（一定是空格）。沒有 = 起點不在車位裡。 */
  readonly startStallFt?: LevelStallFt;
  /**
   * 判定、物理與算圖用的配置（公尺、弧度）。車一開始靜止、方向盤回正；
   * obstacles 是所有會擋車的東西（obstaclesOf），rules 是換成步數的時間與碰撞上限。
   */
  readonly layout: SessionLayout;
}

/** 關卡資料不合格。訊息開頭是來源（檔名）與欄位路徑（最外層沒有路徑）。 */
export class LevelFormatError extends Error {
  constructor(source: string, path: string, problem: string) {
    super(path === '' ? `${source}: ${problem}` : `${source}: ${path} ${problem}`);
    this.name = 'LevelFormatError';
  }
}

/** 驗證時帶著走的位置：來源（檔名）與目前的欄位路徑。 */
interface Cursor {
  readonly source: string;
  readonly path: string;
}

function fail(cursor: Cursor, problem: string): never {
  throw new LevelFormatError(cursor.source, cursor.path, problem);
}

/** 往下一層：欄位用 `a.b`、陣列元素用 `a[0]`。 */
function child(cursor: Cursor, key: string | number): Cursor {
  if (typeof key === 'number') {
    return { source: cursor.source, path: `${cursor.path}[${key}]` };
  }
  return { source: cursor.source, path: cursor.path === '' ? key : `${cursor.path}.${key}` };
}

/** 給錯誤訊息用的值描述。 */
function got(value: unknown): string {
  if (value === undefined) {
    return '沒有這個欄位';
  }
  return `拿到 ${JSON.stringify(value)}`;
}

/** 一個 JSON 物件的欄位讀取器：記下讀過哪些鍵，最後檢查有沒有不認得的鍵（多半是打錯字）。 */
interface Fields {
  /** 必填欄位的值與它的位置。 */
  readonly required: (key: string) => { readonly value: unknown; readonly at: Cursor };
  /** 選填欄位；沒寫回傳 undefined。 */
  readonly optional: (key: string) => { readonly value: unknown; readonly at: Cursor } | undefined;
  /** 讀完之後呼叫：有沒讀過的鍵就報錯。 */
  readonly done: () => void;
}

function fieldsOf(value: unknown, cursor: Cursor): Fields {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return fail(cursor, `必須是物件，${got(value)}`);
  }
  const record: Readonly<Record<string, unknown>> = { ...value };
  const seen = new Set<string>();
  const optional: Fields['optional'] = (key) => {
    seen.add(key);
    return Object.hasOwn(record, key) ? { value: record[key], at: child(cursor, key) } : undefined;
  };
  return {
    optional,
    required: (key) => optional(key) ?? fail(child(cursor, key), '是必填欄位'),
    done: () => {
      const unknownKeys = Object.keys(record).filter((key) => !seen.has(key));
      if (unknownKeys.length > 0) {
        fail(cursor, `有不認得的欄位：${unknownKeys.join('、')}`);
      }
    },
  };
}

function readNumber(value: unknown, at: Cursor): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fail(at, `必須是有限的數字，${got(value)}`);
  }
  return value;
}

function readPositive(value: unknown, at: Cursor): number {
  const number = readNumber(value, at);
  return number > 0 ? number : fail(at, `必須大於 0，${got(value)}`);
}

function readInteger(value: unknown, at: Cursor, min: number, max: number): number {
  const number = readNumber(value, at);
  if (!Number.isInteger(number) || number < min || number > max) {
    const range = Number.isFinite(max) ? `${min}–${max}` : `≥ ${min}`;
    return fail(at, `必須是 ${range} 的整數，${got(value)}`);
  }
  return number;
}

function readString(value: unknown, at: Cursor): string {
  if (typeof value !== 'string' || value.trim() === '') {
    return fail(at, `必須是非空字串，${got(value)}`);
  }
  return value;
}

function readOneOf<T extends string>(value: unknown, at: Cursor, allowed: readonly T[]): T {
  const found = allowed.find((candidate) => candidate === value);
  return found ?? fail(at, `必須是 ${allowed.join('、')} 其中之一，${got(value)}`);
}

/** heading（度）：[0, 360)。 */
function readHeadingDeg(value: unknown, at: Cursor): number {
  const degrees = readNumber(value, at);
  if (degrees < 0 || degrees >= FULL_TURN_DEG) {
    return fail(at, `必須在 0（含）到 360（不含）之間，${got(value)}`);
  }
  return degrees;
}

/** 固定長度的數字陣列。 */
function readNumberTuple(value: unknown, at: Cursor, length: number): readonly number[] {
  if (!Array.isArray(value) || value.length !== length) {
    return fail(at, `必須是 ${length} 個數字的陣列，${got(value)}`);
  }
  const items: readonly unknown[] = value;
  return items.map((item, index) => readNumber(item, child(at, index)));
}

/** `pos`：[x, y, z]（英尺）。y 必須是 0：高度由地形（`grade`）決定，不寫在位置裡。 */
function readGroundPos(value: unknown, at: Cursor): { readonly xFt: number; readonly zFt: number } {
  const [xFt = 0, yFt = 0, zFt = 0] = readNumberTuple(value, at, 3);
  if (yFt !== 0) {
    fail(child(at, 1), `（y）本階段必須是 0，${got(yFt)}`);
  }
  return { xFt, zFt };
}

/** `[x, z]`（英尺）。 */
function readGroundPoint(value: unknown, at: Cursor): { readonly xFt: number; readonly zFt: number } {
  const [xFt = 0, zFt = 0] = readNumberTuple(value, at, 2);
  return { xFt, zFt };
}

/** `size`：[橫向寬, 沿 heading 的長]（英尺），都要大於 0。 */
function readSize(
  value: unknown,
  at: Cursor,
): { readonly widthFt: number; readonly lengthFt: number } {
  const [widthFt = 0, lengthFt = 0] = readNumberTuple(value, at, 2);
  readPositive(widthFt, child(at, 0));
  readPositive(lengthFt, child(at, 1));
  return { widthFt, lengthFt };
}

function readBoolean(value: unknown, at: Cursor): boolean {
  return typeof value === 'boolean' ? value : fail(at, `必須是 true 或 false，${got(value)}`);
}

/** `start`：位置、方向，以及（選填）`parked` = 起點停在 `rows` 的一個空格裡。 */
function readStart(value: unknown, at: Cursor): LevelStartFt & { readonly parked: boolean } {
  const fields = fieldsOf(value, at);
  const pos = fields.required('pos');
  const heading = fields.required('heading');
  const parked = fields.optional('parked');
  fields.done();
  return {
    ...readGroundPos(pos.value, pos.at),
    headingDeg: readHeadingDeg(heading.value, heading.at),
    parked: parked === undefined ? false : readBoolean(parked.value, parked.at),
  };
}

/**
 * `rows[]` 的一排車位：`pos` 是第 0 格的中心，`heading` 是車排的方向（格子往這個方向排下去）。
 * `angle` 是從車排方向順時針轉到「車頭入庫方向」的角度：90（預設）= 車頭朝車排方向的右手邊、
 * 270 = 朝左手邊、45 或 135 之類 = 斜角車位。`count` 是格數，`empty` 是不停車的格子索引，
 * `size` 是每一格的 [寬, 長]（預設 9 × 18）。相鄰兩格的間距 = 車位寬 ÷ |sin(angle)|。
 * `angle` 剛好是 0 或 180 = 路邊的平行格：格子沿車排方向頭尾相接（間距 = 車位長），車頭朝車排方向（180 是反向）。
 */
function readRow(value: unknown, at: Cursor, rowIndex: number): readonly LevelStallFt[] {
  const fields = fieldsOf(value, at);
  const pos = fields.required('pos');
  const heading = fields.required('heading');
  const count = fields.required('count');
  const angle = fields.optional('angle');
  const empty = fields.optional('empty');
  const size = fields.optional('size');
  fields.done();

  const origin = readGroundPos(pos.value, pos.at);
  const rowHeadingDeg = readHeadingDeg(heading.value, heading.at);
  const stallCount = readInteger(count.value, count.at, 1, MAX_ROW_COUNT);
  const angleDeg = angle === undefined ? DEFAULT_ROW_ANGLE_DEG : readHeadingDeg(angle.value, angle.at);
  const sine = Math.sin(degToRad(angleDeg));
  const parallel = angleDeg % (FULL_TURN_DEG / 2) === 0;
  if (!parallel && Math.abs(sine) < Math.sin(degToRad(MIN_ROW_ANGLE_DEG)) - 1e-9) {
    fail(
      angle?.at ?? at,
      `與車排方向的夾角至少要 ${MIN_ROW_ANGLE_DEG} 度（平行格寫 0 或 180），${got(angleDeg)}`,
    );
  }
  const emptyIndices = new Set<number>();
  if (empty !== undefined) {
    if (!Array.isArray(empty.value)) {
      fail(empty.at, `必須是格子索引的陣列，${got(empty.value)}`);
    }
    const items: readonly unknown[] = empty.value;
    items.forEach((item, index) => {
      const itemAt = child(empty.at, index);
      const stallIndex = readInteger(item, itemAt, 0, stallCount - 1);
      if (emptyIndices.has(stallIndex)) {
        fail(itemAt, `重複了，${got(stallIndex)}`);
      }
      emptyIndices.add(stallIndex);
    });
  }
  const { widthFt, lengthFt } =
    size === undefined ? DEFAULT_STALL_SIZE_FT : readSize(size.value, size.at);
  const pitchFt = parallel ? lengthFt : widthFt / Math.abs(sine);
  const rowRad = degToRad(rowHeadingDeg);
  // heading 0 朝 −Z、順時針為正：前進方向 = (sin, −cos)。
  // 取到 1e-9 ft：cos 90° 不是剛好 0，不取整的話軸向的車排會帶著 1e-15 的零頭。
  const snap = (valueFt: number): number => Math.round(valueFt * 1e9) / 1e9;
  const stepXFt = snap(Math.sin(rowRad) * pitchFt);
  const stepZFt = snap(-Math.cos(rowRad) * pitchFt);
  const headInDeg = (rowHeadingDeg + angleDeg) % FULL_TURN_DEG;
  const perpendicular = angleDeg % (FULL_TURN_DEG / 2) === DEFAULT_ROW_ANGLE_DEG;
  return Array.from({ length: stallCount }, (_, index) => ({
    centerXFt: origin.xFt + stepXFt * index,
    centerZFt: origin.zFt + stepZFt * index,
    headingDeg: headInDeg,
    widthFt,
    lengthFt,
    occupied: !emptyIndices.has(index),
    ...(parallel ? { parallel } : {}),
    // 垂直車位每隔幾格有一台倒車入庫的（每一排錯開）；格子本身的方向不變，只有車掉頭。
    ...(perpendicular && (index + rowIndex) % ROW_BACKED_IN_EVERY === ROW_BACKED_IN_EVERY - 1
      ? { backedIn: true }
      : {}),
  }));
}

/** `rows`：每一排展開成車位，接成一個陣列。 */
function readRows(value: unknown, at: Cursor): readonly (LevelStallFt & { readonly backedIn?: boolean })[] {
  if (!Array.isArray(value)) {
    return fail(at, `必須是陣列，${got(value)}`);
  }
  const items: readonly unknown[] = value;
  return items.flatMap((item, index) => readRow(item, child(at, index), index));
}

/** 停在車位裡的車：碰撞盒先用預設值，車款決定之後換成那款車的外框。 */
function stallCar(stall: LevelStallFt & { readonly backedIn?: boolean }): LevelObstacleFt {
  return {
    type: 'parked_car',
    centerXFt: stall.centerXFt,
    centerZFt: stall.centerZFt,
    headingDeg:
      stall.backedIn === true ? (stall.headingDeg + FULL_TURN_DEG / 2) % FULL_TURN_DEG : stall.headingDeg,
    ...OBSTACLE_DEFAULT_SIZE_FT.parked_car,
  };
}

/**
 * `start.parked` 的起點在哪一格：位置在一個空格裡面，方向與車位方向相同或相反。找不到就報錯。
 */
function startStallOf(
  startFt: LevelStartFt,
  stalls: readonly LevelStallFt[],
  at: Cursor,
): LevelStallFt {
  const found = stalls.find((stall) => {
    if (stall.occupied) {
      return false;
    }
    const headingRad = degToRad(stall.headingDeg);
    const dx = startFt.xFt - stall.centerXFt;
    const dz = startFt.zFt - stall.centerZFt;
    const along = dx * Math.sin(headingRad) - dz * Math.cos(headingRad);
    const across = dx * Math.cos(headingRad) + dz * Math.sin(headingRad);
    // 兩個方向差幾度（0 到 90；車頭、車尾朝裡都算停在格子裡）。JS 的 % 對負數會給負值，先折回 0 到 180。
    const turnDeg = Math.abs((((startFt.headingDeg - stall.headingDeg + 90) % 180) + 180) % 180 - 90);
    return (
      Math.abs(along) <= stall.lengthFt / 2 &&
      Math.abs(across) <= stall.widthFt / 2 &&
      turnDeg <= PARKED_START_HEADING_EPSILON_DEG
    );
  });
  return found ?? fail(at, 'parked 是 true 時，pos 必須在 rows 的一個空格裡，heading 與那一格同向或反向');
}

function readTarget(value: unknown, at: Cursor, angleToleranceDeg: number): ParkingSpotFt {
  const fields = fieldsOf(value, at);
  const pos = fields.required('pos');
  const heading = fields.required('heading');
  const size = fields.required('size');
  fields.done();
  const center = readGroundPos(pos.value, pos.at);
  return {
    centerXFt: center.xFt,
    centerZFt: center.zFt,
    ...readSize(size.value, size.at),
    headingDeg: readHeadingDeg(heading.value, heading.at),
    angleToleranceDeg,
  };
}

/**
 * `head_in_heading`：一般車位必填、路邊平行停車不能有（回傳 undefined）。
 * 值是車頭入庫時車頭朝的方向，只能是車位的 heading 或它的反向（車位只有這兩個朝向）。
 * @param at `head_in_heading` 的位置（沒寫這個欄位時錯誤訊息也指向它）
 */
function readHeadInHeading(
  parking: LevelParking,
  value: unknown,
  at: Cursor,
  spotHeadingDeg: number,
): number | undefined {
  if (parking === 'parallel') {
    return value === undefined ? undefined : fail(at, 'parking 是 parallel 時不能有這個欄位');
  }
  if (value === undefined) {
    return fail(at, 'parking 是 bay 時是必填欄位');
  }
  const headInDeg = readHeadingDeg(value, at);
  const turnDeg = (headInDeg - spotHeadingDeg + FULL_TURN_DEG) % FULL_TURN_DEG;
  if (turnDeg !== 0 && turnDeg !== FULL_TURN_DEG / 2) {
    return fail(at, `必須是 target.heading（${spotHeadingDeg}）或它的反向，${got(headInDeg)}`);
  }
  return headInDeg;
}

function readBounds(value: unknown, at: Cursor): LevelBoundsFt {
  const fields = fieldsOf(value, at);
  const min = fields.required('min');
  const max = fields.required('max');
  fields.done();
  const minPoint = readGroundPoint(min.value, min.at);
  const maxPoint = readGroundPoint(max.value, max.at);
  if (minPoint.xFt >= maxPoint.xFt || minPoint.zFt >= maxPoint.zFt) {
    fail(at, 'min 的 x、z 都必須小於 max');
  }
  return {
    minXFt: minPoint.xFt,
    minZFt: minPoint.zFt,
    maxXFt: maxPoint.xFt,
    maxZFt: maxPoint.zFt,
  };
}

/**
 * `grade`：整關是一片傾斜的平面。`downhill` 是下坡的方向（度，與 heading 同一個約定），`percent` 是坡度（0–25）。
 * 0% 就是平地：回傳 undefined，與沒寫這個欄位完全相同。
 */
function readGrade(value: unknown, at: Cursor): Terrain | undefined {
  const fields = fieldsOf(value, at);
  const downhill = fields.required('downhill');
  const percent = fields.required('percent');
  fields.done();
  const downhillRad = degToRad(readHeadingDeg(downhill.value, downhill.at));
  const gradePercent = readNumber(percent.value, percent.at);
  if (gradePercent < 0 || gradePercent > SLOPE_RULES.maxGradePercent) {
    fail(percent.at, `必須在 0 到 ${SLOPE_RULES.maxGradePercent} 之間，${got(gradePercent)}`);
  }
  return gradePercent === 0 ? undefined : slopedPlane(downhillRad, gradePercent);
}

/** `split.ramps[]`：`pos` 是中心、`size` 是寬與長（南北向）、`ease` 是頭尾各多長的緩和段（一半的坡度）。 */
function readSplitRamp(value: unknown, at: Cursor, edgeFt: number, riseM: number): Ramp {
  const fields = fieldsOf(value, at);
  const pos = fields.required('pos');
  const size = fields.required('size');
  const ease = fields.required('ease');
  fields.done();
  const { xFt, zFt } = readGroundPos(pos.value, pos.at);
  const { widthFt, lengthFt } = readSize(size.value, size.at);
  const easeFt = readNumber(ease.value, ease.at);
  if (easeFt < 0 || 2 * easeFt > lengthFt) {
    fail(ease.at, `必須在 0 到坡道長度（${lengthFt} ft）的一半之間，${got(easeFt)}`);
  }
  if (Math.abs(edgeFt - zFt) > lengthFt / 2) {
    fail(at, `必須碰到上下兩層的分界（z = ${edgeFt}）`);
  }
  const ramp: Ramp = {
    minX: ftToM(xFt - widthFt / 2),
    maxX: ftToM(xFt + widthFt / 2),
    minZ: ftToM(zFt - lengthFt / 2),
    maxZ: ftToM(zFt + lengthFt / 2),
    easeM: ftToM(easeFt),
  };
  const gradePercent = 100 * rampSlope(ramp, riseM);
  if (gradePercent > SLOPE_RULES.maxGradePercent) {
    fail(at, `最陡的地方不能超過 ${SLOPE_RULES.maxGradePercent}%，現在是 ${gradePercent.toFixed(1)}%`);
  }
  return ramp;
}

/**
 * `split`：錯層的車庫。z = `edge` 那條線以北是上半層，高 `rise` 英尺；`ramps` 是連接上下兩層的坡道，都往北爬。
 * 跟車鏡頭跟著第一條坡道升高，所以開得到的坡道都要跟它同一段 z。
 */
function readSplit(value: unknown, at: Cursor): Terrain {
  const fields = fieldsOf(value, at);
  const edge = fields.required('edge');
  const rise = fields.required('rise');
  const ramps = fields.required('ramps');
  fields.done();
  const edgeFt = readNumber(edge.value, edge.at);
  const riseM = ftToM(readPositive(rise.value, rise.at));
  if (!Array.isArray(ramps.value)) {
    return fail(ramps.at, `必須是陣列，${got(ramps.value)}`);
  }
  const items: readonly unknown[] = ramps.value;
  const [first, ...rest] = items.map((item, index) => readSplitRamp(item, child(ramps.at, index), edgeFt, riseM));
  return first === undefined ? fail(ramps.at, '至少要有一條坡道') : splitLevel(riseM, ftToM(edgeFt), [first, ...rest]);
}

/** 高低落差：每隔多遠檢查一次、差多少才算、牆與牆的接縫容許多少誤差（英尺）。 */
const LEDGE = { step: 0.5, drop: 0.05, seam: 0.05 } as const;

/** 錯層的車庫：box 整個在同一層的平地上（沒有碰到坡道，也沒有跨過高低落差）。 */
function onFlatDeck(box: Obb, { ramps, ground }: SplitLevel): boolean {
  const heights = obbCorners(box).map(({ x, z }) => ground.heightAt(x, z));
  return (
    Math.max(...heights) === Math.min(...heights) &&
    !ramps.some(({ minX, maxX, minZ, maxZ }) =>
      obbsOverlap(box, {
        x: (minX + maxX) / 2,
        z: (minZ + maxZ) / 2,
        halfWidthM: (maxX - minX) / 2,
        halfLengthM: (maxZ - minZ) / 2,
        headingRad: 0,
      }),
    )
  );
}

/** 高低落差（坡道兩側、上下兩層的分界）上，第一個沒有牆擋住的點；全部擋住了就是 undefined。 */
function openLedge(
  { ramps, ground, edgeZ }: SplitLevel,
  bounds: LevelBoundsFt,
  obstacles: readonly LevelObstacleFt[],
): GroundVector | undefined {
  const seamM = ftToM(LEDGE.seam);
  const walls = obstacles
    .filter(({ type }) => type === 'wall')
    .map(obbFromFt)
    .map((box) => ({ ...box, halfWidthM: box.halfWidthM + seamM, halfLengthM: box.halfLengthM + seamM }));
  /** 沿一條線一點一點看：兩邊（across 的前後）差超過一點點的才是落差。 */
  const drops = (from: GroundVector, to: GroundVector, across: GroundVector): GroundVector[] => {
    const steps = Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / ftToM(LEDGE.step));
    const points = Array.from({ length: steps + 1 }, (_, step) => ({
      x: from.x + ((to.x - from.x) * step) / steps,
      z: from.z + ((to.z - from.z) * step) / steps,
    }));
    return points.filter(
      ({ x, z }) =>
        Math.abs(ground.heightAt(x + across.x, z + across.z) - ground.heightAt(x - across.x, z - across.z)) >
        ftToM(LEDGE.drop),
    );
  };
  const aside = 1e-6;
  const ledges = [
    ...ramps.flatMap(({ minX, maxX, minZ, maxZ }) =>
      [minX, maxX].flatMap((x) => drops({ x, z: minZ }, { x, z: maxZ }, { x: aside, z: 0 })),
    ),
    ...drops({ x: ftToM(bounds.minXFt), z: edgeZ }, { x: ftToM(bounds.maxXFt), z: edgeZ }, { x: 0, z: aside }),
  ];
  const pointSize = { halfWidthM: 1e-6, halfLengthM: 1e-6, headingRad: 0 };
  return ledges.find((point) => !walls.some((box) => obbsOverlap(box, { ...point, ...pointSize })));
}

/** 錯層的車庫：起點、目標、車位、停著的車都在平的地方，而且車開不出任何一段高低落差。牆自己可以跨過落差。 */
function checkSplitLevel(
  split: SplitLevel,
  at: Cursor,
  level: {
    readonly startState: VehicleState;
    readonly spotFt: ObbFt;
    readonly stallsFt: readonly LevelStallFt[];
    readonly obstaclesFt: readonly LevelObstacleFt[];
    readonly boundsFt: LevelBoundsFt;
  },
): void {
  const { startState, spotFt, stallsFt, obstaclesFt, boundsFt } = level;
  const outside = split.ramps.some(
    ({ minX, maxX, minZ, maxZ }) =>
      minX < ftToM(boundsFt.minXFt) ||
      maxX > ftToM(boundsFt.maxXFt) ||
      minZ < ftToM(boundsFt.minZFt) ||
      maxZ > ftToM(boundsFt.maxZFt),
  );
  if (outside) {
    fail(at, '坡道必須整條在 bounds 內');
  }
  if (!onFlatDeck(vehicleObb(startState), split)) {
    fail(at, '起點必須整個在平的地方');
  }
  if (!onFlatDeck(obbFromFt(spotFt), split)) {
    fail(at, '目標車位必須整個在平的地方');
  }
  const standing = [
    ...stallsFt,
    ...obstaclesFt.filter(({ type }) => type !== 'wall'),
  ];
  const tilted = standing.find((box) => !onFlatDeck(obbFromFt(box), split));
  if (tilted !== undefined) {
    fail(at, `(${tilted.centerXFt}, ${tilted.centerZFt}) 的障礙物或車位必須整個在平的地方`);
  }
  const open = openLedge(split, boundsFt, obstaclesFt);
  if (open !== undefined) {
    fail(at, `(${mToFt(open.x).toFixed(1)}, ${mToFt(open.z).toFixed(1)}) 的高低落差沒有牆擋住`);
  }
}

/**
 * `curb`：`{ "side": "left" | "right" }`，路緣在目標車位 heading 的哪一側。回傳停妥時前輪該打向哪一邊：
 * 車頭朝下坡 = 路緣那一側，朝上坡 = 另一側。只能用在坡上的路邊車位（朝向只有一個，所以在這裡就能決定）。
 */
function readCurbSteer(
  value: unknown,
  at: Cursor,
  parking: LevelParking | undefined,
  spotHeadingDeg: number,
  terrain: Terrain | undefined,
): 1 | -1 {
  const fields = fieldsOf(value, at);
  const side = fields.required('side');
  fields.done();
  const curb = readOneOf(side.value, side.at, ['left', 'right'] as const) === 'right' ? 1 : -1;
  if (parking !== 'parallel') {
    fail(at, '只能用在 parking 是 parallel 的關');
  }
  const ahead = forward(degToRad(spotHeadingDeg));
  const gradient = terrain?.gradientAt(0, 0) ?? { x: 0, z: 0 };
  const climb = gradient.x * ahead.x + gradient.z * ahead.z;
  if (Math.abs(climb) * 100 < SLOPE_RULES.curbMinGradePercent) {
    fail(at, `沿車位方向的坡度至少要 ${SLOPE_RULES.curbMinGradePercent}%`);
  }
  return climb < 0 ? curb : curb === 1 ? -1 : 1;
}

function readObstacle(value: unknown, at: Cursor): LevelObstacleFt {
  const fields = fieldsOf(value, at);
  const typeField = fields.required('type');
  const pos = fields.required('pos');
  const heading = fields.optional('heading');
  const size = fields.optional('size');
  const model = fields.optional('model');
  const paint = fields.optional('paint');
  fields.done();

  const typeName = readString(typeField.value, typeField.at);
  if (!isObstacleType(typeName)) {
    return fail(typeField.at, `是不認得的障礙物類型，${got(typeName)}`);
  }
  if (typeName === 'parked_car' && size !== undefined) {
    return fail(size.at, '不能用在 parked_car：碰撞盒就是車款的外框');
  }
  const carOnly = model ?? paint;
  if (typeName !== 'parked_car' && carOnly !== undefined) {
    return fail(carOnly.at, '只能用在 parked_car');
  }
  if (paint !== undefined && !/^#[0-9a-f]{6}$/.test(readString(paint.value, paint.at))) {
    return fail(paint.at, `要寫成 #rrggbb，${got(paint.value)}`);
  }
  // 指定車款的停放車（比轎車大的休旅車、MPV 只能這樣放）；不寫 = 由關卡 id 隨機配車。
  const modelId = model === undefined ? undefined : readOneOf(model.value, model.at, CAR_MODEL_IDS);
  const center = readGroundPos(pos.value, pos.at);
  const footprint =
    size === undefined ? defaultObstacleSizeFt(typeName) : readSize(size.value, size.at);
  if (footprint === null) {
    return fail(child(at, 'size'), `是必填欄位（${typeName} 沒有預設大小）`);
  }
  return {
    type: typeName,
    centerXFt: center.xFt,
    centerZFt: center.zFt,
    // 不填 = 0（規格範例的 cone 就沒寫）。
    headingDeg: heading === undefined ? 0 : readHeadingDeg(heading.value, heading.at),
    widthFt: footprint.widthFt,
    lengthFt: footprint.lengthFt,
    ...(modelId === undefined ? {} : { model: modelId }),
    ...(paint === undefined ? {} : { paint: readString(paint.value, paint.at) }),
  };
}

function readMarking(value: unknown, at: Cursor): LevelMarkingFt {
  const fields = fieldsOf(value, at);
  const typeField = fields.required('type');
  const pos = fields.required('pos');
  const heading = fields.required('heading');
  const size = fields.optional('size');
  fields.done();

  const type = readOneOf(typeField.value, typeField.at, LEVEL_MARKING_TYPES);
  const center = readGroundPos(pos.value, pos.at);
  const footprint = size === undefined ? DEFAULT_MARKING_SIZE_FT : readSize(size.value, size.at);
  return {
    type,
    centerXFt: center.xFt,
    centerZFt: center.zFt,
    headingDeg: readHeadingDeg(heading.value, heading.at),
    widthFt: footprint.widthFt,
    lengthFt: footprint.lengthFt,
  };
}

function readMarkings(value: unknown, at: Cursor): readonly LevelMarkingFt[] {
  if (!Array.isArray(value)) {
    return fail(at, `必須是陣列，${got(value)}`);
  }
  const items: readonly unknown[] = value;
  return items.map((item, index) => readMarking(item, child(at, index)));
}

/**
 * 障礙物清單：JSON 的 `obstacles` 在前，`rows` 展開的停放車（rowCars）在後。停放車輛的車款由關卡 id 決定（固定種子，同一關永遠是同一組），碰撞盒換成那款車的外框：
 * 看到的車有多大，會撞到的範圍就有多大。JSON 裡用 `model` 指定了車款的車照指定的，不佔隨機配車的名額。
 */
function readObstacles(
  value: unknown,
  at: Cursor,
  levelId: string,
  rowCars: readonly LevelObstacleFt[],
): readonly LevelObstacleFt[] {
  if (!Array.isArray(value)) {
    return fail(at, `必須是陣列（可以是空的），${got(value)}`);
  }
  const items: readonly unknown[] = value;
  const obstacles = [...items.map((item, index) => readObstacle(item, child(at, index))), ...rowCars];
  const models = carModelMix(
    levelId,
    obstacles.filter((obstacle) => obstacle.type === 'parked_car' && obstacle.model === undefined)
      .length,
  );
  let mixed = 0;
  return obstacles.map((obstacle) => {
    if (obstacle.type !== 'parked_car') {
      return obstacle;
    }
    let { model } = obstacle;
    if (model === undefined) {
      model = models[mixed] ?? 'sedan';
      mixed += 1;
    }
    const { widthFt, lengthFt } = CAR_MODEL_DIMS_FT[model];
    return { ...obstacle, widthFt, lengthFt, model };
  });
}

/** 基地上不能去的地方（花圃與人行道的框、場地的邊界）從畫出來的路緣往外退多少：先碰到的是路緣，圓角也不會被方方的框擋住。 */
const LIMIT_SETBACK_FT = 1.4;

/** 兩塊牆離不到這麼遠就算連在一起。 */
const WALL_JOINT_M = ftToM(0.1);

/** 建築的牆與柱子，JSON 裡一塊一塊寫；連在一起的是同一個東西，從這一塊擦到那一塊不會多計一次。 */
const BUILDING_TYPES: readonly ObstacleType[] = ['wall', 'garage_column'];

/** 連在一起的牆併成一個障礙物，放在它們的第一塊那裡；其他幾塊留著空位，索引才對得上 JSON。 */
function joinWalls(obstacles: readonly Obstacle[], levelObstacles: readonly LevelObstacleFt[]): Obstacle[] {
  const joined = [...obstacles];
  const isWall = (index: number): boolean => BUILDING_TYPES.includes(levelObstacles[index]?.type ?? 'cone');
  const taken = new Set<number>();
  obstacles.forEach((first, start) => {
    if (!isWall(start) || taken.has(start)) {
      return;
    }
    const group = [first];
    taken.add(start);
    // group 邊走邊長：新加進來的那一塊，也要找它自己連著誰。
    for (const wall of group) {
      const reach = { ...wall, halfWidthM: wall.halfWidthM + WALL_JOINT_M, halfLengthM: wall.halfLengthM + WALL_JOINT_M };
      obstacles.forEach((other, index) => {
        if (isWall(index) && !taken.has(index) && obbsOverlap(reach, other)) {
          taken.add(index);
          group.push(other);
          joined[index] = { ...other, shapes: [] };
        }
      });
    }
    if (group.length > 1) {
      joined[start] = obstacleOf(group.flatMap(shapesOf));
    }
  });
  return joined;
}

/** 會擋車的東西，依序：關卡的障礙物（JSON 的順序）、bounds 的四面邊界（西、東、北、南）、基地的路緣與街上的東西。 */
function obstaclesOf(obstaclesFt: readonly LevelObstacleFt[], boundsFt: LevelBoundsFt | undefined, site: SitePlan | undefined): Obstacle[] {
  const solid = (obstacle: LevelObstacleFt): Obstacle => {
    const box = obbFromFt(obstacle);
    return { ...box, shapes: outlinesOf(obstacle).map((outline) => shapeOf(place(scaled(outline, ftToM(1)), box))) };
  };
  const limit = (box: ObbFt): Obstacle => {
    const half = (sizeFt: number): number => ftToM(Math.max(sizeFt / 2 - LIMIT_SETBACK_FT, 0.05));
    const inner = { ...obbFromFt(box), halfWidthM: half(box.widthFt), halfLengthM: half(box.lengthFt) };
    return { ...inner, shapes: boxShapes(inner), limit: true };
  };
  const own = joinWalls(obstaclesFt.map((obstacle) => (obstacle.type === 'lamp_island' ? limit(obstacle) : solid(obstacle))), obstaclesFt);
  if (boundsFt === undefined) {
    return own;
  }
  const walls = boundsWallsFt(boundsFt);
  // 沒有基地資料的原型關沒有畫出來的路緣：邊界就是牆。
  return site === undefined ? [...own, ...walls.map(obbFromFt)] : [...own, ...walls.map(limit), ...siteObstacles(site, boundsFt)];
}

/** 英尺／度的關卡資料 → 一局的配置（公尺、弧度）。 */
function layoutOf(
  levelId: string,
  startState: VehicleState,
  spotFt: ParkingSpotFt,
  obstaclesFt: readonly LevelObstacleFt[],
  boundsFt: LevelBoundsFt | undefined,
  rules: SessionRules,
  startStallFt: LevelStallFt | undefined,
  goal: LevelGoal,
  maxMoves: number | undefined,
  terrain: Terrain | undefined,
  curbSteer: 1 | -1 | undefined,
): SessionLayout {
  return {
    ...(goal === DEFAULT_LEVEL_GOAL ? {} : { goal }),
    spot: parkingSpotFromFt(spotFt),
    startState,
    obstacles: obstaclesOf(obstaclesFt, boundsFt, sitePlanOf({ id: levelId })),
    rules,
    ...(startStallFt === undefined ? {} : { startStall: obbFromFt(startStallFt) }),
    ...(maxMoves === undefined ? {} : { maxMoves }),
    ...(curbSteer === undefined ? {} : { curbSteer }),
    ...(terrain === undefined ? {} : { terrain }),
  };
}

/**
 * 驗證一份關卡 JSON（已經 JSON.parse 過的值）並換成 LevelDefinition。
 * 任何欄位缺少、型別不對、數值不合理或多出不認得的欄位都丟 LevelFormatError。
 * @param raw JSON 的內容
 * @param source 寫進錯誤訊息的來源，通常是檔名（例如 `w1_l03.json`）
 */
export function parseLevel(raw: unknown, source: string): LevelDefinition {
  const fields = fieldsOf(raw, { source, path: '' });

  const id = fields.required('id');
  const nameKey = fields.required('name_key');
  const world = fields.required('world');
  const environment = fields.required('environment');
  const weather = fields.optional('weather');
  const vehicle = fields.required('vehicle');
  const paint = fields.optional('paint');
  const timeLimit = fields.required('time_limit');
  const targetTime = fields.required('target_time');
  const maxCollisions = fields.required('max_collisions');
  const maxMovesField = fields.optional('max_moves');
  const angleTolerance = fields.optional('angle_tolerance');
  const goalField = fields.optional('goal');
  const parkingField = fields.optional('parking');
  const headInHeading = fields.optional('head_in_heading');
  const grade = fields.optional('grade');
  const splitField = fields.optional('split');
  const curb = fields.optional('curb');
  const bounds = fields.optional('bounds');
  const start = fields.required('start');
  const target = fields.required('target');
  const obstacles = fields.required('obstacles');
  const rows = fields.optional('rows');
  const markings = fields.optional('markings');
  fields.done();

  const levelId = readString(id.value, id.at);
  if (!LEVEL_ID_PATTERN.test(levelId)) {
    fail(id.at, `只能用小寫英數與底線，${got(levelId)}`);
  }

  const timeLimitS = readPositive(timeLimit.value, timeLimit.at);
  const targetTimeS = readPositive(targetTime.value, targetTime.at);
  if (targetTimeS >= timeLimitS) {
    fail(targetTime.at, `必須小於 time_limit（${timeLimitS}），${got(targetTimeS)}`);
  }

  const goal =
    goalField === undefined
      ? DEFAULT_LEVEL_GOAL
      : readOneOf(goalField.value, goalField.at, LEVEL_GOALS);
  if (goal === 'exit') {
    // 開出去的關沒有車位可停：停車種類、車頭入庫的方向、角度容許值都不能寫。
    for (const field of [parkingField, headInHeading, angleTolerance]) {
      if (field !== undefined) {
        fail(field.at, 'goal 是 exit 時不能有這個欄位');
      }
    }
  }

  const angleToleranceDeg =
    goal === 'exit'
      ? EXIT_ANGLE_TOLERANCE_DEG
      : angleTolerance === undefined
        ? PARKING_RULES.defaultAngleToleranceDeg
        : readPositive(angleTolerance.value, angleTolerance.at);
  if (angleTolerance !== undefined && angleToleranceDeg > MAX_ANGLE_TOLERANCE_DEG) {
    fail(angleTolerance.at, `不能超過 ${MAX_ANGLE_TOLERANCE_DEG}，${got(angleToleranceDeg)}`);
  }

  const vehicleId = readOneOf(vehicle.value, vehicle.at, PLAYER_CAR_IDS);
  const car = PLAYER_CARS[vehicleId];
  const { parked: startParked, ...startFt } = readStart(start.value, start.at);
  const startState: VehicleState = {
    x: ftToM(startFt.xFt),
    z: ftToM(startFt.zFt),
    headingRad: degToRad(startFt.headingDeg),
    speedMps: 0,
    steerRad: 0,
    car,
  };
  const parkingAt =
    goal === 'exit' ? undefined : (parkingField ?? fail({ source, path: 'parking' }, '是必填欄位'));
  const parking =
    parkingAt === undefined ? undefined : readOneOf(parkingAt.value, parkingAt.at, LEVEL_PARKINGS);
  const strictSpotFt = readTarget(target.value, target.at, angleToleranceDeg);
  const headInHeadingDeg =
    parking === undefined
      ? undefined
      : readHeadInHeading(
          parking,
          headInHeading?.value,
          { source, path: 'head_in_heading' },
          strictSpotFt.headingDeg,
        );
  const spotFt =
    headInHeadingDeg === undefined ? strictSpotFt : { ...strictSpotFt, headInHeadingDeg };
  const maxCollisionCount = readInteger(maxCollisions.value, maxCollisions.at, 0, Infinity);
  const maxMoves =
    maxMovesField === undefined
      ? undefined
      : readInteger(maxMovesField.value, maxMovesField.at, 1, Infinity);
  const boundsFt = bounds === undefined ? undefined : readBounds(bounds.value, bounds.at);
  const rowStalls = rows === undefined ? [] : readRows(rows.value, rows.at);
  const obstaclesFt = readObstacles(
    obstacles.value,
    obstacles.at,
    levelId,
    rowStalls.filter((stall) => stall.occupied).map(stallCar),
  );
  // backedIn 只有展開成車的時候用得到，不留在車位上。
  const stallsFt: readonly LevelStallFt[] = rowStalls.map(({ backedIn: _backedIn, ...stall }) => stall);
  const startStallFt = startParked ? startStallOf(startFt, stallsFt, start.at) : undefined;

  const environmentId = readOneOf(environment.value, environment.at, LEVEL_ENVIRONMENTS);
  const weatherId =
    weather === undefined
      ? DEFAULT_LEVEL_WEATHER
      : readOneOf(weather.value, weather.at, LEVEL_WEATHERS);
  if (weather !== undefined && weatherId === INDOOR_WEATHER && environmentId !== GARAGE_ENVIRONMENT) {
    fail(weather.at, `${INDOOR_WEATHER} 只能用在 ${GARAGE_ENVIRONMENT}，environment 是 ${environmentId}`);
  }
  // 車庫一定有開得到的範圍：外面就是牆或落差。
  if (environmentId === GARAGE_ENVIRONMENT && boundsFt === undefined) {
    fail({ source, path: 'bounds' }, `在 ${GARAGE_ENVIRONMENT} 是必填欄位`);
  }

  // 整片斜面（grade）用在戶外，錯層（split）用在車庫。
  if (grade !== undefined && environmentId === GARAGE_ENVIRONMENT) {
    fail(grade.at, `不能用在 ${GARAGE_ENVIRONMENT}`);
  }
  let terrain = grade === undefined ? undefined : readGrade(grade.value, grade.at);
  if (splitField !== undefined) {
    if (environmentId !== GARAGE_ENVIRONMENT || boundsFt === undefined) {
      return fail(splitField.at, `只能用在 ${GARAGE_ENVIRONMENT}`);
    }
    if (markings !== undefined) {
      fail(markings.at, '還不能和 split 一起用');
    }
    terrain = readSplit(splitField.value, splitField.at);
    if (terrain.split !== undefined) {
      checkSplitLevel(terrain.split, splitField.at, { startState, spotFt, stallsFt, obstaclesFt, boundsFt });
    }
  }

  return {
    id: levelId,
    nameKey: readString(nameKey.value, nameKey.at),
    world: readInteger(world.value, world.at, PROTOTYPE_WORLD, MAX_WORLD),
    environment: environmentId,
    weather: weatherId,
    vehicle: vehicleId,
    paint: paint === undefined ? car.paints[0] : readOneOf(paint.value, paint.at, car.paints),
    timeLimitS,
    targetTimeS,
    maxCollisions: maxCollisionCount,
    ...(maxMoves === undefined ? {} : { maxMoves }),
    ...(boundsFt === undefined ? {} : { boundsFt }),
    startFt,
    goal,
    ...(parking === undefined ? {} : { parking }),
    spotFt,
    obstaclesFt,
    stallsFt,
    markingsFt: markings === undefined ? [] : readMarkings(markings.value, markings.at),
    ...(startStallFt === undefined ? {} : { startStallFt }),
    layout: layoutOf(
      levelId,
      startState,
      spotFt,
      obstaclesFt,
      boundsFt,
      rulesFromLevel(timeLimitS, targetTimeS, maxCollisionCount),
      startStallFt,
      goal,
      maxMoves,
      terrain,
      curb === undefined
        ? undefined
        : readCurbSteer(curb.value, curb.at, parking, spotFt.headingDeg, terrain),
    ),
  };
}
