// 關卡目錄：src/levels/*.json 全部載得進來、照順序表排好、id = 檔名、name_key 兩種語言都有；
// 以及這一輪釘住的兩個方向：w1_l03 的起點 heading 是 180（面向目標）、原型關是 0。
import { describe, expect, test } from 'vitest';
import { forward } from '../src/core/heading';
import { degToRad, ftToM, mToFt, radToDeg } from '../src/core/units';
import { obbCorners, obbDistanceM, obbFromFt, obbsOverlap, vehicleHits, vehicleObb, type ObbFt } from '../src/level/collision';
import {
  LEVELS,
  LEVEL_IDS,
  WORLDS,
  entryWorld,
  levelById,
  nextLevelId,
  resolveLevelRequest,
  worldLevels,
} from '../src/level/levelCatalog';
import { PROTOTYPE_WORLD, parseLevel, type LevelDefinition } from '../src/level/levelSchema';
import {
  PROTOTYPE_LAYOUT,
  PROTOTYPE_LAYOUT_FT,
  PROTOTYPE_LEVEL,
} from '../src/level/prototypeLayout';
import { startSession, stepSession } from '../src/level/session';
import en from '../src/locale/en.json';
import zhTW from '../src/locale/zh-TW.json';
import { PLAYER_CARS, PLAYER_CAR_IDS } from '../src/vehicle/playerCars';

/** 每個世界的關，依關卡順序（docs/web-rollout-plan.md §2；還沒合併的關先排在它的合併版旁邊）。 */
const WORLD_IDS: Readonly<Record<number, readonly string[]>> = {
  0: ['prototype'],
  // 停車場入門。
  1: ['w1_l01', 'w1_l02', 'w1_l03', 'w1_l04', 'w1_l08', 'w1_l07', 'w1_l10'],
  // 路邊停車：郵局的斜車格、市區平地、三種坡度。
  2: ['w1_l05', 'w1_l09', 'w2_l01', 'w2_l03', 'w2_l02', 'w2_l04'],
  // 立體停車場。
  3: ['w3_l01', 'w3_l05', 'w3_l04', 'w3_l02', 'w3_l03', 'w3_l06'],
  // 窄位脫困。
  4: ['w4_l01', 'w4_l02', 'w4_l03', 'w4_l04', 'w4_l05', 'w4_l06', 'w4_l07', 'w4_l08'],
};
const ALL_IDS = Object.values(WORLD_IDS).flat();

/** 測試自己再讀一次原始 JSON（不經過目錄），用來對照。 */
const RAW_FILES: Record<string, unknown> = import.meta.glob('../src/levels/*.json', {
  import: 'default',
  eager: true,
});

const MESSAGES: Record<string, Record<string, string>> = { 'zh-TW': zhTW, en };

function mustFind(id: string): LevelDefinition {
  const level = levelById(id);
  if (level === undefined) {
    throw new Error(`目錄裡沒有 ${id}`);
  }
  return level;
}

/** 起點車頭方向與「起點 → 車位中心」向量的內積（ft）；> 0 = 車頭朝著車位那一側。 */
function facingTargetFt(level: LevelDefinition): number {
  const ahead = forward(degToRad(level.startFt.headingDeg));
  return (
    ahead.x * (level.spotFt.centerXFt - level.startFt.xFt) +
    ahead.z * (level.spotFt.centerZFt - level.startFt.zFt)
  );
}

describe('關卡目錄', () => {
  test('原型關、四個世界的關都載得進來，依關卡順序', () => {
    expect(LEVEL_IDS).toEqual(ALL_IDS);
    expect(LEVELS.map((level) => level.id)).toEqual(LEVEL_IDS);
  });

  test('src/levels/ 的每個 JSON 都在目錄裡，id 與檔名相同、沒有重複', () => {
    const fileIds = Object.keys(RAW_FILES)
      .map((path) => path.slice(path.lastIndexOf('/') + 1).replace(/\.json$/, ''))
      .sort();
    expect([...LEVEL_IDS].sort()).toEqual(fileIds);
    expect(new Set(LEVEL_IDS).size).toBe(LEVEL_IDS.length);
  });

  /** 地形是函式，兩次解析的不會相等：換成它的坡度向量再比。 */
  const comparable = (level: LevelDefinition | undefined): unknown =>
    level && {
      ...level,
      layout: { ...level.layout, terrain: level.layout.terrain?.gradientAt(0, 0) },
    };

  test('目錄裡的內容就是那份 JSON 解析的結果', () => {
    for (const [path, raw] of Object.entries(RAW_FILES)) {
      const level = parseLevel(raw, path);
      expect(comparable(levelById(level.id)), path).toEqual(comparable(level));
    }
  });

  test.each(Object.keys(MESSAGES))('每關的 name_key 在 %s 都有翻譯', (locale) => {
    for (const level of LEVELS) {
      expect(level.nameKey, level.id).toBe(`level.${level.id}.name`);
      expect(MESSAGES[locale]?.[level.nameKey]?.trim() ?? '', `${level.id} @ ${locale}`).not.toBe('');
    }
  });

  test('關卡名稱中文版是中文、英文版是英文', () => {
    for (const level of LEVELS) {
      expect(zhTW[level.nameKey as keyof typeof zhTW], level.id).toMatch(/[一-鿿]/);
      expect(en[level.nameKey as keyof typeof en], level.id).toMatch(/^[\x20-\x7e]+$/);
    }
  });

  test('每關：目標時間小於時間上限、車位比車身大', () => {
    for (const level of LEVELS) {
      expect(level.targetTimeS, level.id).toBeLessThan(level.timeLimitS);
      expect(level.spotFt.widthFt, level.id).toBeGreaterThan(6);
      expect(level.spotFt.lengthFt, level.id).toBeGreaterThan(15);
    }
  });

  test('levelById：找得到回傳關卡，找不到回傳 undefined（不會誤中 toString）', () => {
    expect(levelById('w1_l03')?.id).toBe('w1_l03');
    expect(levelById('w1_l99')).toBeUndefined();
    expect(levelById('toString')).toBeUndefined();
    expect(levelById('')).toBeUndefined();
    expect(levelById('W1_L03')).toBeUndefined();
  });

  test.each(Object.entries(WORLD_IDS))('worldLevels(%s)：這個世界的關，依關卡順序', (world, ids) => {
    expect(worldLevels(Number(world)).map((level) => level.id)).toEqual(ids);
  });

  test('nextLevelId：同一個世界、順序表裡的下一關；最後一關、原型關、不認得的 id 沒有下一關', () => {
    for (const [world, ids] of Object.entries(WORLD_IDS)) {
      for (const [index, id] of ids.entries()) {
        expect(nextLevelId(id), id).toBe(world === '0' ? undefined : ids[index + 1]);
      }
    }
    // 順序看表，不看 id 裡的數字。
    expect(nextLevelId('w1_l04')).toBe('w1_l08');
    expect(nextLevelId('nope')).toBeUndefined();
  });
});

describe('世界分頁（WORLDS）與第 4 世界的 id', () => {
  test('四個世界，依分頁順序 1–4；目錄裡每一關的世界不是原型關的 0 就在這裡面', () => {
    expect(WORLDS).toEqual([1, 2, 3, 4]);
    for (const level of LEVELS) {
      expect(level.world === 0 || WORLDS.includes(level.world), level.id).toBe(true);
    }
  });

  test('關卡 JSON 可以是第 4 世界的 id（w4_l01 … w4_l08）：world 4 與 id 都驗得過', () => {
    const raw = RAW_FILES['../src/levels/w1_l01.json'];
    expect(raw).toBeDefined();
    for (const id of ['w4_l01', 'w4_l08']) {
      const level = parseLevel({ ...(raw as Record<string, unknown>), id, world: 4 }, `${id}.json`);
      expect(level.id).toBe(id);
      expect(level.world).toBe(4);
    }
  });

  test('entryWorld：有效的 ?world= 優先，不管剛離開的那一關在哪個世界', () => {
    for (const world of WORLDS) {
      for (const currentWorld of [undefined, 0, ...WORLDS]) {
        expect(entryWorld(world, currentWorld)).toBe(world);
      }
    }
  });

  test('entryWorld：沒給或無效的 ?world= → 剛離開的那一關所在的世界', () => {
    for (const requested of [undefined, 0, 5, 9]) {
      for (const world of WORLDS) {
        expect(entryWorld(requested, world), `${requested} / ${world}`).toBe(world);
      }
    }
  });

  test('entryWorld：都沒有（第一次來、原型關的世界 0、沒有這個世界）→ 第 1 世界', () => {
    expect(entryWorld(undefined, undefined)).toBe(1);
    expect(entryWorld(undefined, 0)).toBe(1);
    expect(entryWorld(undefined, 5)).toBe(1);
    expect(entryWorld(7, 0)).toBe(1);
    expect(entryWorld(0, undefined)).toBe(1);
  });
});

describe('resolveLevelRequest：網址要求的關卡', () => {
  test('沒有指定（undefined）→ 這一輪仍進原型關', () => {
    expect(resolveLevelRequest(undefined)).toEqual({ kind: 'level', level: PROTOTYPE_LEVEL });
  });

  test.each(ALL_IDS)('%s → 那一關', (id) => {
    expect(resolveLevelRequest(id)).toEqual({ kind: 'level', level: mustFind(id) });
  });

  test.each(['w1_l11', 'w2_l05', 'nope', 'W1_L03', 'toString', 'w1_l03.json'])(
    '不認得的 id %j → unknown（明確錯誤，不悄悄退回原型關）',
    (id) => {
      expect(resolveLevelRequest(id)).toEqual({ kind: 'unknown', id });
    },
  );
});

describe('原型關（prototype.json）', () => {
  const level = mustFind('prototype');

  test('world 0、open_lot、dusk、沒有邊界、沒有障礙物', () => {
    expect(level.world).toBe(0);
    expect(level.environment).toBe('open_lot');
    expect(level.weather).toBe('dusk');
    expect('boundsFt' in level).toBe(false);
    expect(level.obstaclesFt).toEqual([]);
    expect(level.timeLimitS).toBe(600);
  });

  test('起點 (0, 0) heading 0（不是 180），車位 (0, −60) heading 0、9 × 18 ft', () => {
    expect(level.startFt).toEqual({ xFt: 0, zFt: 0, headingDeg: 0 });
    expect(level.spotFt).toEqual({
      centerXFt: 0,
      centerZFt: -60,
      widthFt: 9,
      lengthFt: 18,
      headingDeg: 0,
      headInHeadingDeg: 0,
      angleToleranceDeg: 8,
    });
  });

  test('heading 0 朝 −Z，車位在正前方 60 ft', () => {
    expect(forward(degToRad(level.startFt.headingDeg))).toEqual({ x: 0, z: -1 });
    expect(facingTargetFt(level)).toBe(60);
  });

  test('PROTOTYPE_LAYOUT 與 PROTOTYPE_LAYOUT_FT 就是這份 JSON 推導出來的', () => {
    expect(PROTOTYPE_LEVEL).toEqual(level);
    expect(PROTOTYPE_LAYOUT).toEqual(level.layout);
    expect(PROTOTYPE_LAYOUT_FT).toEqual({ spot: level.spotFt, start: level.startFt });
    expect(PROTOTYPE_LAYOUT.startState).toEqual({
      x: 0,
      z: 0,
      headingRad: 0,
      speedMps: 0,
      steerRad: 0,
      car: PLAYER_CARS.sedan,
    });
  });
});

describe('每一關開的車（docs/web-jdm-cars-plan.md §3）', () => {
  const levels = LEVELS.filter((level) => level.world !== PROTOTYPE_WORLD);

  test('相鄰的兩關不是同一台車、也不是同一個顏色，跨世界也一樣；規格的房車只留給原型關', () => {
    levels.slice(1).forEach((level, index) => {
      expect(level.vehicle, `${levels[index]?.id} 與下一關`).not.toBe(levels[index]?.vehicle);
      expect(level.paint, `${levels[index]?.id} 與下一關`).not.toBe(levels[index]?.paint);
    });
    expect(levels.map((level) => level.vehicle)).not.toContain('sedan');
    expect(PROTOTYPE_LEVEL.vehicle).toBe('sedan');
  });

  test('六台都出場至少 4 關，每一種漆色都看得到', () => {
    for (const id of PLAYER_CAR_IDS.filter((car) => car !== 'sedan')) {
      const own = levels.filter((level) => level.vehicle === id);
      expect(own.length, id).toBeGreaterThanOrEqual(4);
      expect(new Set(own.map((level) => level.paint)), id).toEqual(new Set(PLAYER_CARS[id].paints));
    }
  });

  test('敞篷的 softtop 只在不下雨的關卡；1-1 是黑白的 liftback', () => {
    for (const level of levels.filter((each) => each.vehicle === 'softtop')) {
      expect(['clear', 'dusk', 'night', 'garage'], level.id).toContain(level.weather);
    }
    expect(mustFind('w1_l01')).toMatchObject({ vehicle: 'liftback', paint: 'panda' });
  });
});

/**
 * 從起點開得到的地方：車身不管怎麼轉，中間都含著一個半個車寬的圓，圓過不去的縫車一定過不去。
 * 每半呎一格，圓縮小半格的對角線，所以只會多算、不會漏掉開得過去的縫。
 * @param closed 另外封起來的地方
 */
function reaches(level: LevelDefinition, target: { x: number; z: number }, closed: (x: number, z: number) => boolean): boolean {
  const { boundsFt } = level;
  if (boundsFt === undefined) {
    throw new Error(`${level.id} 沒有 bounds`);
  }
  const { minXFt, maxXFt, minZFt, maxZFt } = boundsFt;
  const radiusFt = mToFt(PLAYER_CARS[level.vehicle].bodyWidthM) / 2 - Math.SQRT1_2 / 2;
  const boxes = level.obstaclesFt.map(obbFromFt);
  const free = (x: number, z: number): boolean =>
    Math.min(x - minXFt, maxXFt - x, z - minZFt, maxZFt - z) >= radiusFt &&
    !closed(x, z) &&
    boxes.every((box) => obbDistanceM({ x: ftToM(x), z: ftToM(z), halfWidthM: 0, halfLengthM: 0, headingRad: 0 }, box) >= ftToM(radiusFt));
  const queue = [{ x: level.startFt.xFt, z: level.startFt.zFt }];
  const seen = new Set<string>();
  for (const { x, z } of queue) {
    if (Math.hypot(x - target.x, z - target.z) < 1) {
      return true;
    }
    for (const [dx, dz] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [-1, 1], [1, -1], [1, 1]] as const) {
      const next = { x: x + dx / 2, z: z + dz / 2 };
      const key = `${next.x},${next.z}`;
      if (!seen.has(key)) {
        seen.add(key);
        if (free(next.x, next.z)) {
          queue.push(next);
        }
      }
    }
  }
  return false;
}

describe('w1_l02（餐車日）', () => {
  const level = mustFind('w1_l02');
  const target = { x: level.spotFt.centerXFt, z: level.spotFt.centerZFt };

  test('餐車與拒馬把西邊的走道封死：只能繞東邊的走道，沒有捷徑', () => {
    expect(reaches(level, target, () => false)).toBe(true);
    expect(reaches(level, target, (x, z) => x > 48 && Math.abs(z) < 3)).toBe(false);
  });

  test('目標在西邊走道的北半段、雙排車格的西排：左右兩格都停著車，對面那一格也是', () => {
    expect(level.spotFt).toMatchObject({ centerXFt: 21, centerZFt: -4.5, widthFt: 9, lengthFt: 18, headingDeg: 90 });
    const parked = level.obstaclesFt.filter(({ type }) => type === 'parked_car');
    for (const [x, z] of [[21, 4.5], [21, -13.5], [39, -4.5]] as const) {
      expect(parked.some((car) => Math.hypot(car.centerXFt - x, car.centerZFt - z) < 0.5), `(${x}, ${z})`).toBe(true);
    }
  });
});

describe('w1_l03（先出來）', () => {
  const level = mustFind('w1_l03');

  test('起點停在南排的車位裡、車頭朝南（heading 180）：要先倒車出庫', () => {
    expect(level.startFt).toEqual({ xFt: -18, zFt: 21, headingDeg: 180 });
    expect(level.startStallFt).toMatchObject({ centerXFt: -18, centerZFt: 21, headingDeg: 180, occupied: false });
    expect(level.layout.startStall).toBeDefined();
  });

  test('起始車位兩側都有車，正後方（對面那一排）也有車', () => {
    const carAt = (xFt: number, zFt: number): boolean =>
      level.obstaclesFt.some(
        (obstacle) => obstacle.type === 'parked_car' && obstacle.centerXFt === xFt && obstacle.centerZFt === zFt,
      );
    expect(carAt(-27, 21)).toBe(true);
    expect(carAt(-9, 21)).toBe(true);
    expect(carAt(-18, -21)).toBe(true);
  });

  test('目標車位在對面那一排、往東 5 格：(27, −21) heading 0、9 × 18 ft；warehouse_club、dusk', () => {
    expect(level.spotFt).toMatchObject({ centerXFt: 27, centerZFt: -21, widthFt: 9, lengthFt: 18, headingDeg: 0 });
    expect((level.spotFt.centerXFt - level.startFt.xFt) / 9).toBe(5);
    expect(level.environment).toBe('warehouse_club');
    expect(level.weather).toBe('dusk');
    // 目標那一格是空的。
    expect(level.stallsFt.find((stall) => stall.centerXFt === 27 && stall.centerZFt === -21)?.occupied).toBe(false);
  });

  test('購物車回收架佔南排的一格；兩排車位夾一條 24 ft 的走道', () => {
    const corral = level.obstaclesFt.find((obstacle) => obstacle.type === 'cart_corral');
    expect(corral).toMatchObject({ centerXFt: 9, centerZFt: 21 });
    expect(level.stallsFt.find((stall) => stall.centerXFt === 9 && stall.centerZFt === 21)?.occupied).toBe(false);
    const mouths = level.stallsFt.map((stall) => Math.abs(stall.centerZFt) - stall.lengthFt / 2);
    expect(new Set(mouths)).toEqual(new Set([12]));
  });
});

describe('起點停在車位裡的關卡（安全出車）', () => {
  // 開出去的關（第 4 世界）不給「安全出車」，它們的起點另外由 tests/world4Levels.test.ts 的掃描把關。
  const parked = LEVELS.filter((level) => level.goal === 'park' && level.layout.startStall !== undefined);
  const cases = parked.map((level) => [level.id, level] as const);

  /**
   * 油門踩到底、不打方向盤，第一次碰撞之前車走了多遠（ft），以及撞到的是什麼
   * （障礙物的類型；場地邊緣是 'bounds'；8 秒內什麼都沒撞到是 'nothing'）。
   */
  function firstBump(level: LevelDefinition): { freeFt: number; what: string } {
    const start = level.layout.startState;
    let session = startSession(level.layout);
    while (session.collisions === 0 && session.stepCount < 8 * 60) {
      session = stepSession(session, { throttle: 1, steer: 0 });
    }
    const index = session.contactUntil.findIndex((until) => until > 0);
    return {
      freeFt: mToFt(Math.hypot(session.vehicle.x - start.x, session.vehicle.z - start.z)),
      what: index < 0 ? 'nothing' : (level.obstaclesFt[index]?.type ?? 'bounds'),
    };
  }

  test('是 w1_l03、w1_l07、w1_l10（第 1 世界的後半）', () => {
    expect(parked.map((level) => level.id)).toEqual(['w1_l03', 'w1_l07', 'w1_l10']);
  });

  test.each([-1, -0.5, 0, 0.5, 1].flatMap((steer) => cases.map(([id, level]) => [id, steer, level] as const)))(
    '%s（方向盤 %s）：車頭前面擋著，往前開不出去（只能倒車出庫，不能從前面那一格穿過去抄捷徑）',
    (_id, steer, level) => {
      let session = startSession(level.layout);
      // 油門踩到底 8 秒：前面沒有東西擋的話，早就穿過前面那一格、開進下一條走道了。
      for (let step = 0; step < 8 * 60; step += 1) {
        session = stepSession(session, { throttle: 1, steer });
      }
      expect(session.exitCollisions).toBeGreaterThan(0);
      expect(session.inStartStall).toBe(true);
    },
  );

  // 玩家回報（2026-11-18）：w1_l07 的兩個交通錐貼在車頭前 3 ft，開場鏡頭被車頭擋住看不到，一踩油門就白撞一次。
  test.each(cases)(
    '%s：沒有貼著車頭擺的障礙物：直直往前，先碰到的不是自己那一格底的路緣（場地邊緣），就是 10 ft 以外的東西',
    (_id, level) => {
      const { freeFt, what } = firstBump(level);
      expect(what).not.toBe('nothing');
      if (what !== 'bounds') {
        expect(freeFt).toBeGreaterThan(10);
      }
    },
  );

  test.each(['w1_l07', 'w1_l10'])(
    '%s：擋路的是對面那一格深處的兩個交通錐，一左一右、中線留空（引擎蓋鏡頭的正前方看得穿）',
    (id) => {
      const level = mustFind(id);
      expect(firstBump(level).what).toBe('cone');
      // 正前方那一格（背對背的那一排）裡的交通錐：離車頭 10 ft 以上，還在那一格裡（兩旁有停放車夾著，繞不過去）。
      const ahead = level.obstaclesFt.filter(
        (obstacle) =>
          obstacle.type === 'cone' &&
          Math.abs(obstacle.centerXFt - level.startFt.xFt) < 4.5 &&
          obstacle.centerZFt > 3 &&
          obstacle.centerZFt < 21,
      );
      expect(ahead.map((cone) => cone.centerXFt - level.startFt.xFt).sort((a, b) => a - b)).toEqual([
        expect.closeTo(-1.6, 6),
        expect.closeTo(1.6, 6),
      ]);
      for (const cone of ahead) {
        expect(level.startFt.zFt - 7.5 - (cone.centerZFt + cone.lengthFt / 2)).toBeGreaterThan(10);
      }
    },
  );

  test('w1_l03：車頭對著場地邊緣，往前不到 2 ft 就是自己那一格底的路緣（不是另外擺的障礙物）', () => {
    const level = mustFind('w1_l03');
    const { freeFt, what } = firstBump(level);
    expect(what).toBe('bounds');
    const noseFt = level.startFt.zFt + mToFt(PLAYER_CARS[level.vehicle].lengthM) / 2;
    const roomFt = (level.boundsFt?.maxZFt ?? Infinity) - noseFt;
    expect(roomFt).toBeLessThan(2);
    expect(freeFt).toBeGreaterThan(roomFt - 0.2);
    expect(freeFt).toBeLessThanOrEqual(roomFt);
  });
});

describe('w1_l01（第一格）', () => {
  const level = mustFind('w1_l01');
  const cars = level.obstaclesFt.filter((obstacle) => obstacle.type === 'parked_car');
  /** 車完全在這一格的白線裡（兩排的車格都是東西向，車最多停歪一度）。 */
  const inStall = (car: (typeof cars)[number], stall: (typeof level.stallsFt)[number]): boolean =>
    Math.abs(car.centerXFt - stall.centerXFt) + car.lengthFt / 2 <= stall.lengthFt / 2 + 0.05 &&
    Math.abs(car.centerZFt - stall.centerZFt) + car.widthFt / 2 < stall.widthFt / 2;

  test('從街道的車道開口進來、靠右走；車位在左手邊 60 多英尺：起點朝北（heading 0），車位朝西（heading 270）、9 × 18 ft', () => {
    expect(level.startFt).toEqual({ xFt: 4, zFt: 55, headingDeg: 0 });
    expect(level.spotFt).toMatchObject({ centerXFt: -21, centerZFt: -8, widthFt: 9, lengthFt: 18, headingDeg: 270 });
    // 起點到車位那一格的走道口，直行 60 ft 左右。
    expect(level.startFt.zFt - level.spotFt.centerZFt).toBeGreaterThan(55);
  });

  test('兩排車位夾一條 24 ft 的走道；目標車位與左右各一格都是空的', () => {
    expect(level.stallsFt).toHaveLength(17);
    const east = level.stallsFt.filter((stall) => stall.centerXFt > 0);
    const west = level.stallsFt.filter((stall) => stall.centerXFt < 0);
    // 兩排車位的開口相距 24 ft。
    expect(Math.min(...east.map((stall) => stall.centerXFt - stall.lengthFt / 2))).toBe(12);
    expect(Math.max(...west.map((stall) => stall.centerXFt + stall.lengthFt / 2))).toBe(-12);
    // 西側最北那一格（−35）是無障礙車格，留著不停。
    expect(west.filter((stall) => !cars.some((car) => inStall(car, stall))).map((stall) => stall.centerZFt)).toEqual([1, -8, -17, -35]);
    // 其餘是開口兩旁的花圃與人行道、東側佔一格的推車回收架。
    const others = level.obstaclesFt.filter((obstacle) => obstacle.type !== 'parked_car').map((obstacle) => obstacle.type);
    expect(others).toEqual(['lamp_island', 'lamp_island', 'lamp_island', 'lamp_island', 'cart_corral']);
  });

  test('停著的十台車一台一台指定：四款日常車都有、各在自己的車格裡，停歪一點點，也有倒車停的', () => {
    expect(cars).toHaveLength(10);
    const taken = cars.map((car) => level.stallsFt.findIndex((stall) => inStall(car, stall)));
    expect(taken).not.toContain(-1);
    expect(new Set(taken).size).toBe(cars.length);
    expect([...new Set(cars.map(({ model }) => model))].sort()).toEqual(['crossover', 'hatchback', 'midsize', 'pickup']);
    const reversed = cars.filter((car, index) => Math.abs(car.headingDeg - (level.stallsFt[taken[index] ?? 0]?.headingDeg ?? 0)) > 90);
    expect(reversed.length).toBeGreaterThanOrEqual(2);
  });

  test('有邊界；起點與每一格車位都在邊界內', () => {
    const bounds = level.boundsFt;
    expect(bounds).toBeDefined();
    if (bounds === undefined) {
      return;
    }
    expect(level.startFt.zFt + 7.5).toBeLessThan(bounds.maxZFt);
    for (const stall of level.stallsFt) {
      expect(Math.abs(stall.centerXFt) + stall.lengthFt / 2).toBeLessThanOrEqual(bounds.maxXFt);
      expect(stall.centerZFt - stall.widthFt / 2).toBeGreaterThan(bounds.minZFt);
      expect(stall.centerZFt + stall.widthFt / 2).toBeLessThan(bounds.maxZFt);
    }
  });
});

describe('w1_l08（死巷角落）', () => {
  const level = mustFind('w1_l08');
  const spot = level.spotFt;
  /** 牆塊（heading 0）在 x、z 兩個方向佔的範圍（ft）。 */
  const walls = level.obstaclesFt
    .filter((obstacle) => obstacle.type === 'wall')
    .map((wall) => ({
      minX: wall.centerXFt - wall.widthFt / 2,
      maxX: wall.centerXFt + wall.widthFt / 2,
      minZ: wall.centerZFt - wall.lengthFt / 2,
      maxZ: wall.centerZFt + wall.lengthFt / 2,
    }));

  test('巷口朝北出發；窄巷、雨天、角度容許 6°；卸貨位 9 × 17.5 ft、heading 180（車頭朝外 = 倒車入庫）', () => {
    expect(level.startFt).toEqual({ xFt: 1.3, zFt: 80, headingDeg: 0 });
    expect(level.environment).toBe('narrow_alley');
    expect(level.weather).toBe('rain');
    expect(level.parking).toBe('bay');
    expect(spot).toMatchObject({
      centerXFt: 46,
      centerZFt: -25.75,
      widthFt: 9,
      lengthFt: 17.5,
      headingDeg: 180,
      angleToleranceDeg: 6,
    });
  });

  test('卸貨位是死巷底北側的凹槽：兩側的牆相距 10 ft（車位 9 ft 寬），底是北邊界，開口在 z = −17', () => {
    const beside = walls.filter((wall) => wall.minZ < spot.centerZFt && wall.maxZ > spot.centerZFt);
    expect(beside).toHaveLength(2);
    expect(Math.max(...beside.map((wall) => wall.minX))).toBe(51);
    expect(Math.min(...beside.map((wall) => wall.maxX))).toBe(41);
    expect(beside.map((wall) => wall.maxZ)).toEqual([-17, -17]);
    expect(level.boundsFt?.minZFt).toBe(spot.centerZFt - spot.lengthFt / 2);
  });

  test('死巷：東邊界只比車位中線多 9 ft（15 ft 長的車開不過去再倒進來）；第二段巷子寬 17 ft', () => {
    expect((level.boundsFt?.maxXFt ?? 0) - spot.centerXFt).toBe(9);
    // 第二段巷子夾在北側牆塊的南緣（z = −17）與南側牆塊的北緣（z = 0）之間。
    const south = walls.filter((wall) => wall.minZ >= 0);
    expect(south).toHaveLength(2);
    expect(Math.min(...south.map((wall) => wall.minZ))).toBe(0);
  });

  test('凹槽正對面是迴轉用的短巷（17.5 ft 寬、26 ft 深）：車頭朝南停進去，直直倒車就停進卸貨位', () => {
    // 短巷：西側牆塊的東緣 x = 37.5 到東邊界 x = 55；南端被另一個牆塊在 z = 26 封住。
    const south = walls.filter((wall) => wall.minZ >= 0);
    expect(Math.max(...south.map((wall) => wall.maxX).filter((maxX) => maxX < spot.centerXFt))).toBe(37.5);
    expect(Math.min(...south.filter((wall) => wall.maxX > spot.centerXFt).map((wall) => wall.minZ))).toBe(26);
    // 車停在短巷裡、對正車位中線、車頭朝南：只踩倒車，不打方向盤。
    let session = startSession({
      ...level.layout,
      startState: { ...level.layout.startState, x: ftToM(46), z: ftToM(11), headingRad: degToRad(180) },
    });
    for (let step = 0; step < 40 * 60 && session.status !== 'parked'; step += 1) {
      const slow = Math.abs(session.vehicle.speedMps) < 1.2;
      const inBay = session.vehicle.z <= ftToM(spot.centerZFt + 1);
      session = stepSession(session, { throttle: slow && !inBay ? -1 : 0, steer: 0, brake: inBay });
    }
    expect(session.status).toBe('parked');
    expect(session.collisions).toBe(0);
  });
});

describe('w1_l08：車頭一把轉不進凹槽（要三點調頭，或倒車進去）', () => {
  /** 開始把方向盤打到底時車身中心的 x（ft）：掃描的範圍。 */
  const TURN_IN_FROM_FT = 28;
  const TURN_IN_TO_FT = 41;

  /**
   * 從第二段巷子朝東的每一條車道、每一個時機把方向盤往左打到底，轉正之後直行進車位；
   * 回傳沒有碰撞就停妥的那幾次（車道 z、開始打方向盤時車身中心的 x，ft）。
   */
  function cleanNoseIns(level: LevelDefinition): { laneZFt: number; turnInXFt: number }[] {
    const clean: { laneZFt: number; turnInXFt: number }[] = [];
    for (let laneZFt = -13.5; laneZFt <= -3.5; laneZFt += 0.5) {
      for (let turnInXFt = TURN_IN_FROM_FT; turnInXFt <= TURN_IN_TO_FT; turnInXFt += 0.25) {
        const startState = { ...level.layout.startState, x: ftToM(turnInXFt), z: ftToM(laneZFt), headingRad: degToRad(90) };
        // 起跑的位置壓在垃圾箱上的（最南邊的車道、太早的時機）不算一次嘗試。
        if (vehicleHits(startState, level.layout.obstacles ?? []).length > 0) {
          continue;
        }
        let session = startSession({ ...level.layout, startState });
        let straight = false;
        for (let step = 0; step < 30 * 60 && session.status !== 'parked' && session.collisions === 0; step += 1) {
          const headingDeg = radToDeg(session.vehicle.headingRad);
          straight = straight || headingDeg < 1.5 || headingDeg > 358.5;
          const inBay = session.vehicle.z <= ftToM(level.spotFt.centerZFt + 1.5);
          const slow = Math.abs(session.vehicle.speedMps) < 1.2;
          session = stepSession(session, { throttle: slow && !inBay ? 1 : 0, steer: straight ? 0 : -1, brake: inBay });
        }
        if (session.status === 'parked' && session.collisions === 0) {
          clean.push({ laneZFt, turnInXFt });
        }
      }
    }
    return clean;
  }

  test('凹槽 13 ft 寬的話一把就轉得進去（對照組）；10 ft 寬就不行', () => {
    const raw = RAW_FILES['../src/levels/w1_l08.json'] as { obstacles: { type: string; pos: number[]; size?: number[] }[] };
    const wide = parseLevel(
      {
        ...raw,
        obstacles: raw.obstacles.map((obstacle) =>
          obstacle.type !== 'wall' || obstacle.pos[2] !== -25.75
            ? obstacle
            : (obstacle.pos[0] ?? 0) < 46
              ? { ...obstacle, pos: [16.25, 0, -25.75], size: [46.5, 17.5] }
              : { ...obstacle, pos: [53.75, 0, -25.75], size: [2.5, 17.5] },
        ),
      },
      'w1_l08（13 ft 凹槽）',
    );
    const control = cleanNoseIns(wide);
    expect(control.length).toBeGreaterThan(0);
    // 掃描的時機範圍兩頭都比對照組成功的時機寬：沒有把解切掉。
    expect(Math.min(...control.map((attempt) => attempt.turnInXFt))).toBeGreaterThan(TURN_IN_FROM_FT + 2);
    expect(Math.max(...control.map((attempt) => attempt.turnInXFt))).toBeLessThan(TURN_IN_TO_FT - 2);
    expect(cleanNoseIns(mustFind('w1_l08'))).toEqual([]);
  });
});

describe('w1_ 開頭的關：停車場入門，加上搬到第 2 世界的郵局與市區平地', () => {
  /** id、環境、天氣、起點是不是停在車位裡、這一關少不了的障礙物類型。 */
  const PLAN: readonly (readonly [string, string, string, boolean, readonly string[]])[] = [
    ['w1_l01', 'open_lot', 'clear', false, ['parked_car', 'lamp_island', 'cart_corral']],
    ['w1_l02', 'open_lot', 'clear', false, ['parked_car', 'lamp_island', 'food_truck', 'barrier', 'pineapple_standee', 'umbrella_table']],
    ['w1_l03', 'warehouse_club', 'dusk', true, ['parked_car', 'cart_corral']],
    ['w1_l04', 'warehouse_club', 'wet', false, ['parked_car', 'shopping_cart', 'cart_corral']],
    ['w1_l05', 'post_office', 'clear', false, ['parked_car', 'delivery_van', 'mailbox']],
    ['w1_l07', 'warehouse_club', 'storm', true, ['parked_car', 'pillar', 'surf_suv', 'cone']],
    ['w1_l08', 'narrow_alley', 'rain', false, ['wall', 'dumpster', 'pallet', 'pallet_stack', 'trash_bin']],
    ['w1_l09', 'city_street', 'night', false, ['parked_car', 'ambulance', 'cone', 'planter', 'fire_hydrant']],
    [
      'w1_l10',
      'warehouse_club',
      'rain',
      true,
      ['parked_car', 'pillar', 'food_truck', 'shopping_cart', 'cart_corral', 'pineapple_standee', 'lamp_island', 'cone'],
    ],
  ];

  test.each(PLAN)('%s：%s、%s，起點在車位裡 = %s，障礙物類型齊全', (id, environment, weather, parked, obstacleTypes) => {
    const level = mustFind(id);
    expect(level.environment).toBe(environment);
    expect(level.weather).toBe(weather);
    expect(level.layout.startStall !== undefined).toBe(parked);
    const types = new Set<string>(level.obstaclesFt.map((obstacle) => obstacle.type));
    for (const type of obstacleTypes) {
      expect(types.has(type), `${id} 應該有 ${type}`).toBe(true);
    }
    expect(level.boundsFt, `${id} 必須有邊界`).toBeDefined();
  });

  test('w1_l09 並排停車的是救護車（第一個障礙物，碰撞盒與原本的貨車相同）；這幾關裡只有它有', () => {
    expect(mustFind('w1_l09').obstaclesFt[0]).toMatchObject({
      type: 'ambulance',
      centerXFt: -50,
      centerZFt: 2.6,
      headingDeg: 90,
      widthFt: 7,
      lengthFt: 20,
    });
    for (const [id] of PLAN) {
      const ambulances = mustFind(id).obstaclesFt.filter((obstacle) => obstacle.type === 'ambulance');
      expect(ambulances.length, id).toBe(id === 'w1_l09' ? 1 : 0);
    }
  });

  test('六種環境、七種天氣都用到', () => {
    expect(new Set(LEVELS.map((level) => level.environment)).size).toBe(6);
    expect(new Set(LEVELS.map((level) => level.weather)).size).toBe(7);
  });

  test('路邊平行停車都在第 2 世界', () => {
    const parallel = LEVELS.filter((level) => level.parking === 'parallel');
    expect(parallel.map((level) => level.id)).toEqual(['w1_l09', 'w2_l01', 'w2_l02', 'w2_l04']);
    expect(new Set(parallel.map((level) => level.world))).toEqual(new Set([2]));
  });

  test('w1_l09：車位長邊沿著路（比寬邊長得多），前後各有一台同向的停放車', () => {
    const level = mustFind('w1_l09');
    expect(level.spotFt.lengthFt).toBeGreaterThan(level.spotFt.widthFt * 2.5);
    const neighbours = level.obstaclesFt.filter(
      (obstacle) =>
        obstacle.type === 'parked_car' &&
        obstacle.headingDeg === level.spotFt.headingDeg &&
        Math.abs(obstacle.centerXFt - level.spotFt.centerXFt) < 25,
    );
    expect(neighbours).toHaveLength(2);
  });

  test.each([...PLAN.map(([id]) => mustFind(id)), ...worldLevels(4)].map((level) => [level.id, level] as const))(
    '%s：障礙物、每一格車位、目標（車位或出口帶）與起點都在 bounds 裡；沒有東西壓在目標或起點的車身上',
    (id, level) => {
      const bounds = level.boundsFt;
      if (bounds === undefined) {
        throw new Error(`${id} 沒有 bounds`);
      }
      const slack = ftToM(0.01);
      const inside = (box: ObbFt, what: string): void => {
        for (const corner of obbCorners(obbFromFt(box))) {
          expect(corner.x, `${id} ${what} x`).toBeGreaterThanOrEqual(ftToM(bounds.minXFt) - slack);
          expect(corner.x, `${id} ${what} x`).toBeLessThanOrEqual(ftToM(bounds.maxXFt) + slack);
          expect(corner.z, `${id} ${what} z`).toBeGreaterThanOrEqual(ftToM(bounds.minZFt) - slack);
          expect(corner.z, `${id} ${what} z`).toBeLessThanOrEqual(ftToM(bounds.maxZFt) + slack);
        }
      };
      const spotBox: ObbFt = { ...level.spotFt, headingDeg: level.spotFt.headingDeg ?? 0 };
      inside(spotBox, '目標車位');
      level.stallsFt.forEach((stall, index) => inside(stall, `車位 ${index}`));
      const spot = obbFromFt(spotBox);
      const car = vehicleObb(level.layout.startState);
      level.obstaclesFt.forEach((obstacle, index) => {
        const what = `${obstacle.type} ${index} (${obstacle.centerXFt}, ${obstacle.centerZFt})`;
        inside(obstacle, what);
        const box = obbFromFt(obstacle);
        expect(obbsOverlap(box, spot), `${id} ${what} 壓到目標車位`).toBe(false);
        expect(obbsOverlap(box, car), `${id} ${what} 壓到起點的車`).toBe(false);
      });
    },
  );
});

describe('停車種類與車頭入庫的方向（挑戰計畫 §1）', () => {
  /** 每一關車頭入庫時車頭朝的方向（度）；路邊平行停車是 null。 */
  const HEAD_IN_DEG: ReadonlyArray<readonly [string, number | null]> = [
    ['prototype', 0],
    ['w1_l01', 270],
    ['w1_l02', 90],
    ['w1_l03', 0],
    ['w1_l04', 90],
    ['w1_l05', 45],
    ['w1_l07', 0],
    ['w1_l08', 0],
    ['w1_l09', null],
    ['w1_l10', 0],
    ['w2_l01', null],
    ['w2_l02', null],
    ['w2_l03', 180],
    ['w2_l04', null],
    ['w3_l01', 90],
    ['w3_l02', 0],
    ['w3_l03', 90],
    ['w3_l04', 0],
    ['w3_l05', 270],
    ['w3_l06', 0],
    ['w4_l04', 180],
  ];

  test('表涵蓋目錄裡每一個停進去的關；開出去的關沒有車位可停：沒有停車種類，也沒有車頭入庫的方向', () => {
    expect(HEAD_IN_DEG.map(([id]) => id).sort()).toEqual(
      LEVELS.filter((level) => level.goal === 'park').map((level) => level.id).sort(),
    );
    for (const level of LEVELS.filter((candidate) => candidate.goal === 'exit')) {
      expect(level.parking, level.id).toBeUndefined();
      expect(level.spotFt.headInHeadingDeg, level.id).toBeUndefined();
      expect(level.layout.spot.headInHeadingRad, level.id).toBeNull();
    }
  });

  test.each(HEAD_IN_DEG)('%s：車頭入庫的方向 %s（null = 路邊平行停車，只接受單一朝向）', (id, headInDeg) => {
    const level = levelById(id);
    expect(level?.parking).toBe(headInDeg === null ? 'parallel' : 'bay');
    expect(level?.spotFt.headInHeadingDeg).toBe(headInDeg ?? undefined);
    expect(level?.layout.spot.headInHeadingRad).toBe(headInDeg === null ? null : degToRad(headInDeg));
  });

  test('一般車位的底部（車頭入庫時車頭朝的那一端）被擋住：邊界、障礙物或另一排車位；車尾那一端是通道', () => {
    /** 點 (x, z) 在不在這個矩形裡（英尺）。 */
    const inBox = (
      box: { centerXFt: number; centerZFt: number; widthFt: number; lengthFt: number; headingDeg: number },
      x: number,
      z: number,
    ): boolean => {
      const along = forward(degToRad(box.headingDeg));
      const dx = x - box.centerXFt;
      const dz = z - box.centerZFt;
      return (
        Math.abs(dx * along.x + dz * along.z) <= box.lengthFt / 2 &&
        Math.abs(dx * -along.z + dz * along.x) <= box.widthFt / 2
      );
    };
    for (const level of LEVELS) {
      const { boundsFt, spotFt } = level;
      if (boundsFt === undefined || spotFt.headInHeadingDeg === undefined) {
        continue;
      }
      const toward = forward(degToRad(spotFt.headInHeadingDeg));
      /** 從車位中心往車頭（+1）或車尾（−1）走一個車位長的那一點，是不是被擋住。 */
      const blocked = (sign: 1 | -1): boolean => {
        const x = spotFt.centerXFt + toward.x * sign * spotFt.lengthFt;
        const z = spotFt.centerZFt + toward.z * sign * spotFt.lengthFt;
        const outside = x <= boundsFt.minXFt || x >= boundsFt.maxXFt || z <= boundsFt.minZFt || z >= boundsFt.maxZFt;
        return outside || [...level.obstaclesFt, ...level.stallsFt].some((box) => inBox(box, x, z));
      };
      expect(blocked(1), `${level.id} 車頭那一端`).toBe(true);
      expect(blocked(-1), `${level.id} 車尾那一端`).toBe(false);
    }
  });
});
