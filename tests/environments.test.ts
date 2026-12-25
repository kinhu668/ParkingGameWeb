// 關卡四周的環境：bounds 裡沒有「看得見、穿得過」的東西（計畫 §6.2）；四個環境各有自己的建築與招牌；
// 招牌文字只來自 environmentSigns 的表；原型關不走這裡。不開 WebGL。
import { InstancedMesh } from 'three';
import { describe, expect, test, vi } from 'vitest';
import { ftToM, mToFt } from '../src/core/units';
import { isGoldenLevel } from '../src/level/goldenLevel';
import { ENVIRONMENT_SIGNS, signText, signTextsFor } from '../src/level/environmentSigns';
import { LEVELS, levelById } from '../src/level/levelCatalog';
import {
  DECAL_DEPTH_FT,
  createEnvironmentLayout,
  facingSide,
  type EnvironmentLayout,
} from '../src/props/environmentLayout';
import { createEnvironment, createSpotArrow } from '../src/props/environments';
import {
  FLAT_PROP_CATEGORIES,
  PROP_CATEGORIES,
  placementFootprint,
} from '../src/props/lotLayout';
import { SIGN_STYLES, SIGN_TEXTURE_MAX_PX, createSignMesh, signTextureSize } from '../src/props/signs';
import { QUALITY_LEVELS } from '../src/render/quality';
import { QUALITY_PRESETS } from '../src/render/renderConfig';

const ULTRA = QUALITY_PRESETS.ultra.props;
const BOUNDED = LEVELS.filter((level) => level.boundsFt !== undefined);
/** 容許的誤差（公尺）。 */
const EPSILON_M = 1e-6;

function layoutOf(id: string): EnvironmentLayout {
  const level = levelById(id);
  const layout = level === undefined ? undefined : createEnvironmentLayout(level, ULTRA);
  if (layout === undefined) {
    throw new Error(`${id} 沒有環境佈局`);
  }
  return layout;
}

describe('環境佈局', () => {
  test('原型關沒有 bounds → 不走環境模組（仍是原本的停車場）', () => {
    const prototype = levelById('prototype');
    expect(prototype?.boundsFt).toBeUndefined();
    expect(prototype === undefined ? null : createEnvironmentLayout(prototype, ULTRA)).toBeUndefined();
  });

  test('原型關以外的每一關（第 1 世界 10 關與第 4 世界）都有 bounds，都有環境佈局', () => {
    expect(BOUNDED.map((level) => level.id)).toEqual(
      LEVELS.filter((level) => level.world !== 0).map((level) => level.id),
    );
    expect(BOUNDED.filter((level) => level.world === 1)).toHaveLength(10);
  });

  test('車一開始面對哪一邊', () => {
    expect(facingSide(0)).toBe('n');
    expect(facingSide(90)).toBe('e');
    expect(facingSide(180)).toBe('s');
    expect(facingSide(270)).toBe('w');
  });
});

describe.each(BOUNDED.map((level) => [level.id, level] as const))('%s 的環境', (_id, level) => {
  const bounds = level.boundsFt ?? { minXFt: 0, maxXFt: 0, minZFt: 0, maxZFt: 0 };
  const minX = ftToM(bounds.minXFt);
  const maxX = ftToM(bounds.maxXFt);
  const minZ = ftToM(bounds.minZFt);
  const maxZ = ftToM(bounds.maxZFt);
  const inside = (x: number, z: number, marginM = EPSILON_M): boolean =>
    x > minX + marginM && x < maxX - marginM && z > minZ + marginM && z < maxZ - marginM;

  /** 這個擺設是不是立在某一座安全島（或花圃）上：桿子或樹幹離碰撞盒的邊至少 2 ft。安全島都是正的。 */
  const onIsland = (placement: { x: number; z: number }): boolean =>
    level.obstaclesFt.some((obstacle) => {
      const turned = obstacle.headingDeg % 180 !== 0;
      const halfX = (turned ? obstacle.lengthFt : obstacle.widthFt) / 2 - 2;
      const halfZ = (turned ? obstacle.widthFt : obstacle.lengthFt) / 2 - 2;
      return (
        obstacle.type === 'lamp_island' &&
        Math.abs(mToFt(placement.x) - obstacle.centerXFt) <= halfX &&
        Math.abs(mToFt(placement.z) - obstacle.centerZFt) <= halfZ
      );
    });

  test.each(QUALITY_LEVELS)('%s 畫質：bounds 裡沒有背景車、路燈、樹、建築、桶、錐、標誌（安全島上的燈與樹除外）', (quality) => {
    const layout = createEnvironmentLayout(level, QUALITY_PRESETS[quality].props);
    expect(layout).toBeDefined();
    for (const category of PROP_CATEGORIES) {
      if (FLAT_PROP_CATEGORIES.includes(category) || category === 'windows') {
        continue;
      }
      for (const placement of layout?.lot[category] ?? []) {
        // 例外：立在關卡 JSON 的安全島（會撞到）上的路燈、掛在那盞燈上的監視器，與花圃裡的樹。
        if (['lamps', 'cameras', 'trees'].includes(category) && onIsland(placement)) {
          continue;
        }
        // 樣板關的樹種在車頭前面的花圃裡，樹冠從車頂上方蓋過車格：只看樹幹。
        const overhead = category === 'trees' && isGoldenLevel(level);
        for (const point of overhead ? [placement] : placementFootprint(placement)) {
          expect(inside(point.x, point.z), `${category} @ ${placement.x}, ${placement.z}`).toBe(false);
        }
      }
    }
  });

  test('立體的方塊都在 bounds 外；貼在牆上的薄片與窗只凸出牆面一點點；標線平貼地面', () => {
    const layout = createEnvironmentLayout(level, ULTRA);
    const decalM = ftToM(DECAL_DEPTH_FT + 0.06);
    for (const slab of layout?.slabs ?? []) {
      const overlaps = (marginM: number): boolean =>
        slab.maxX > minX + marginM && slab.minX < maxX - marginM && slab.maxZ > minZ + marginM && slab.minZ < maxZ - marginM;
      if (slab.kind === 'solid') {
        expect(overlaps(EPSILON_M), `solid ${slab.minX},${slab.minZ}`).toBe(false);
      } else if (slab.kind === 'decal') {
        // JSON 的牆朝巷子的那一面也可以貼；那種薄片整片在 bounds 裡，但厚度一樣很薄。
        const thin = Math.min(slab.maxX - slab.minX, slab.maxZ - slab.minZ);
        expect(thin).toBeLessThanOrEqual(decalM);
      } else {
        expect(slab.maxY).toBeLessThan(ftToM(0.1));
      }
    }
    for (const window of layout?.lot.windows ?? []) {
      const thin = Math.min(window.sizeX, window.sizeZ);
      if (inside(window.x, window.z, -thin)) {
        expect(thin).toBeLessThanOrEqual(ftToM(2 * DECAL_DEPTH_FT) + EPSILON_M);
      }
    }
    for (const line of layout?.lot.stallLines ?? []) {
      expect(line.y + line.sizeY).toBeLessThan(ftToM(0.1));
    }
  });

  test('招牌文字都來自這個環境的表；同樣的種子得到同一份佈局', () => {
    const layout = createEnvironmentLayout(level, ULTRA);
    const allowed = signTextsFor(level.environment);
    for (const sign of layout?.signs ?? []) {
      expect(allowed).toContain(sign.text);
      expect(sign.widthM / sign.heightM).toBeGreaterThan(1);
    }
    expect(createEnvironmentLayout(level, ULTRA)).toEqual(layout);
  });

  test('建得出網格（不需要 WebGL、不需要 DOM），有目標車位的方向箭頭', () => {
    const layout = createEnvironmentLayout(level, QUALITY_PRESETS.low.props);
    if (layout === undefined) {
      throw new Error('沒有佈局');
    }
    const group = createEnvironment(level.layout.spot, layout, QUALITY_PRESETS.low.props, false);
    const names: string[] = [];
    group.traverse((child) => names.push(child.name));
    expect(names).toContain('lotProps');
    expect(names).toContain('spotArrow');
    expect(names.filter((name) => name === 'sign')).toHaveLength(layout.signs.length);
  });

  test('建立網格時 three 沒有印出錯誤（沒有招牌的環境也一樣）', () => {
    const layout = createEnvironmentLayout(level, ULTRA);
    if (layout === undefined) {
      throw new Error('沒有佈局');
    }
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      createEnvironment(level.layout.spot, layout, ULTRA, true);
      expect(errors).not.toHaveBeenCalled();
    } finally {
      errors.mockRestore();
    }
  });
});

describe('四個環境各自認得出來', () => {
  const texts = (id: string): string[] => layoutOf(id).signs.map((sign) => sign.text);

  test('大賣場：主招牌 BULKWORTH WHOLESALE CLUB 自發光，還有會員入口與輪胎中心；有一棟大建築', () => {
    for (const id of ['w1_l03', 'w1_l04', 'w1_l07']) {
      const layout = layoutOf(id);
      const main = layout.signs.find((sign) => sign.text === ENVIRONMENT_SIGNS.warehouse_club.main);
      expect(main?.glow).toBeGreaterThan(0.5);
      expect(texts(id)).toEqual(expect.arrayContaining(['MEMBERS ENTRANCE', 'TIRE CENTER']));
      const biggest = Math.max(...layout.slabs.map((slab) => (slab.maxX - slab.minX) * (slab.maxZ - slab.minZ)));
      expect(biggest).toBeGreaterThan(ftToM(100) * ftToM(100));
    }
  });

  test('郵局：主招牌 MAPLE HOLLOW POST OFFICE，還有 MAIL 與 15 MIN PARKING', () => {
    for (const id of ['w1_l05']) {
      expect(texts(id)).toEqual(
        expect.arrayContaining(['MAPLE HOLLOW POST OFFICE', 'MAIL', '15 MIN PARKING']),
      );
    }
  });

  test('街道：五間店的招牌、OAK ST、2 HR PARKING；兩旁有人行道、一側是店面，沒有假車位裡的背景車', () => {
    for (const id of ['w1_l09']) {
      expect([...texts(id)].sort()).toEqual([...signTextsFor('city_street')].sort());
      expect(layoutOf(id).lot.parkedCars).toHaveLength(0);
      expect(layoutOf(id).slabs.filter((slab) => slab.kind === 'flat').length).toBeGreaterThan(3);
    }
  });

  test('窄巷：LOADING ZONE、DELIVERIES ONLY、NO PARKING；牆上有後門與捲門，沒有背景車與樹', () => {
    const layout = layoutOf('w1_l08');
    expect([...new Set(texts('w1_l08'))].sort()).toEqual([...signTextsFor('narrow_alley')].sort());
    expect(layout.slabs.filter((slab) => slab.kind === 'decal').length).toBeGreaterThan(5);
    expect(layout.lot.parkedCars).toHaveLength(0);
    expect(layout.lot.trees).toHaveLength(0);
  });

  test('w1_l08：卸貨口凹在兩道牆之間（10 ft），LOADING ZONE 比凹槽窄；DELIVERIES ONLY 只有一塊，掛在死巷底露在外面的牆上', () => {
    const signs = layoutOf('w1_l08').signs;
    const loading = signs.filter((sign) => sign.text === 'LOADING ZONE');
    expect(loading).toHaveLength(1);
    expect(mToFt(loading[0]?.x ?? 0)).toBeCloseTo(46, 5);
    expect(mToFt(loading[0]?.widthM ?? 0)).toBe(9.5);
    const notices = signs.filter((sign) => sign.text === 'DELIVERIES ONLY');
    expect(notices).toHaveLength(1);
    // 死巷底的牆在 x = 55；整塊告示都在第二段巷子（z −17..0）的範圍裡。
    expect(mToFt(notices[0]?.x ?? 0)).toBeCloseTo(55, 0);
    const centerZ = mToFt(notices[0]?.z ?? 0);
    const half = mToFt(notices[0]?.widthM ?? 0) / 2;
    expect(centerZ - half).toBeGreaterThan(-17);
    expect(centerZ + half).toBeLessThan(0);
  });

  test('卸貨口那面牆沒被夾住時（把 w1_l08 凹槽兩側的牆拿掉）：LOADING ZONE 是 13 ft，DELIVERIES ONLY 掛在同一面牆上', () => {
    const level = levelById('w1_l08');
    if (level === undefined) {
      throw new Error('找不到 w1_l08');
    }
    const open = {
      ...level,
      obstaclesFt: level.obstaclesFt.filter((obstacle) => !(obstacle.type === 'wall' && obstacle.centerZFt === -25.75)),
    };
    const signs = createEnvironmentLayout(open, ULTRA)?.signs ?? [];
    const loading = signs.find((sign) => sign.text === 'LOADING ZONE');
    expect(mToFt(loading?.widthM ?? 0)).toBeCloseTo(13, 6);
    const notices = signs.filter((sign) => sign.text === 'DELIVERIES ONLY');
    expect(notices).toHaveLength(1);
    expect(notices[0]?.z).toBe(loading?.z);
  });

  test('空地：沒有招牌，四周是假車位與背景車', () => {
    const layout = layoutOf('w1_l02');
    expect(layout.signs).toHaveLength(0);
    expect(layout.lot.parkedCars.length).toBeGreaterThan(5);
  });
});

describe('招牌', () => {
  test('signText 只給表裡有的字', () => {
    expect(signText('post_office', 'MAIL')).toBe('MAIL');
    expect(() => signText('post_office', 'CART RETURN')).toThrow();
    expect(() => signText('open_lot', 'PARKING')).toThrow();
  });

  test('貼圖不超過 512 × 128', () => {
    for (const aspect of [0.5, 1, 2.5, 4, 6, 10, 20]) {
      const size = signTextureSize(aspect);
      expect(size.width).toBeLessThanOrEqual(SIGN_TEXTURE_MAX_PX.width);
      expect(size.height).toBeLessThanOrEqual(SIGN_TEXTURE_MAX_PX.height);
      expect(size.width / size.height).toBeCloseTo(aspect, 0);
    }
  });

  test('每個環境的招牌貼圖不超過 8 張（同樣的字共用一張）', () => {
    for (const level of BOUNDED) {
      const layout = createEnvironmentLayout(level, ULTRA);
      expect(new Set(layout?.signs.map((sign) => `${sign.text}|${sign.style}`)).size).toBeLessThanOrEqual(8);
    }
  });

  test('樣式的顏色都是 #rrggbb；沒有 DOM 時退回成一片底色的牌子，位置與大小不變', () => {
    for (const style of Object.values(SIGN_STYLES)) {
      expect(style.background).toMatch(/^#[0-9a-f]{6}$/);
      expect(style.color).toMatch(/^#[0-9a-f]{6}$/);
    }
    // 只有救護車的字樣是直接漆在車身上的（貼圖沒有底）；其他都是有底色的牌子。
    expect(
      Object.entries(SIGN_STYLES)
        .filter(([, style]) => 'painted' in style)
        .map(([id]) => id),
    ).toEqual(['ambulance']);
    const mesh = createSignMesh({
      text: 'MAIL', style: 'mail', x: 1, y: 2, z: 3, facingRad: 0, widthM: 2, heightM: 1, glow: 0,
    });
    expect(mesh.position.toArray()).toEqual([1, 2, 3]);
    expect(mesh.userData.signText).toBe('MAIL');
    expect(mesh).not.toBeInstanceOf(InstancedMesh);
    expect(createSpotArrow(LEVELS[0]?.layout.spot ?? { x: 0, z: 0, widthM: 3, lengthM: 6, headingRad: 0, headInHeadingRad: null, angleToleranceRad: 0.1 }).children).toHaveLength(1);
  });
});

describe('場內車排（rows）的車位線', () => {
  const found = levelById('w1_l02');
  if (found === undefined) {
    throw new Error('沒有 w1_l02');
  }
  /** 拿掉這一關自己的車排，只看測試給的那幾格。 */
  const base = { ...found, stallsFt: [] };
  const { spotFt } = base;
  /** 目標車位那一格，加上它右邊緊鄰的兩格（同方向、9 × 18）。 */
  const across = { x: Math.cos((spotFt.headingDeg * Math.PI) / 180), z: Math.sin((spotFt.headingDeg * Math.PI) / 180) };
  const stallAt = (index: number) => ({
    centerXFt: spotFt.centerXFt + across.x * 9 * index,
    centerZFt: spotFt.centerZFt + across.z * 9 * index,
    headingDeg: spotFt.headingDeg,
    widthFt: 9,
    lengthFt: 18,
  });
  const plain = createEnvironmentLayout(base, ULTRA)?.lot.stallLines ?? [];
  const linesWith = (stallsFt: readonly (ReturnType<typeof stallAt> & { readonly parallel?: true })[]) =>
    (createEnvironmentLayout({ ...base, stallsFt }, ULTRA)?.lot.stallLines ?? []).slice(plain.length);

  test('沒有 stallsFt 或是空的：與原本一樣', () => {
    expect(linesWith([])).toEqual([]);
    const { stallsFt: _dropped, ...withoutField } = found;
    expect(createEnvironmentLayout(withoutField, ULTRA)).toEqual(createEnvironmentLayout(base, ULTRA));
  });

  test('相鄰兩格：共用的線只畫一次（3 條）；線沿車位方向、與車位一樣長、平貼地面', () => {
    const lines = linesWith([stallAt(1), stallAt(2)]);
    expect(lines).toHaveLength(3);
    for (const line of lines) {
      expect(line.headingRad).toBeCloseTo((spotFt.headingDeg * Math.PI) / 180, 9);
      expect(line.sizeZ).toBeCloseTo(ftToM(18), 9);
      expect(line.sizeX).toBeLessThan(ftToM(0.6));
      expect(line.y + line.sizeY).toBeLessThan(ftToM(0.1));
    }
    // 三條線在 1.5、2.5 個車位寬再加一條 0.5 的位置。
    const offsets = lines
      .map((line) => ((line.x - ftToM(spotFt.centerXFt)) * across.x + (line.z - ftToM(spotFt.centerZFt)) * across.z) / ftToM(9))
      .sort((a, b) => a - b);
    expect(offsets[0]).toBeCloseTo(0.5, 6);
    expect(offsets[1]).toBeCloseTo(1.5, 6);
    expect(offsets[2]).toBeCloseTo(2.5, 6);
  });

  test('目標車位那一格不畫白線（它有自己的發光框線）', () => {
    expect(linesWith([stallAt(0)])).toEqual([]);
    expect(linesWith([stallAt(0), stallAt(1)])).toHaveLength(2);
  });

  test('斜角車位：線跟著車位的方向斜', () => {
    const angled = { ...stallAt(3), headingDeg: 45 };
    const lines = linesWith([angled]);
    expect(lines).toHaveLength(2);
    for (const line of lines) {
      expect(line.headingRad).toBeCloseTo(Math.PI / 4, 9);
    }
  });

  test('路邊的平行格：畫頭尾兩條（橫跨格寬）；頭尾相接的兩格共用中間那一條（3 條）', () => {
    // 朝東的兩格平行格，8 × 22，頭尾相接（中心相距 22 ft）。
    const curbStall = (index: number) => ({
      centerXFt: spotFt.centerXFt + 40 + 22 * index,
      centerZFt: spotFt.centerZFt + 40,
      headingDeg: 90,
      widthFt: 8,
      lengthFt: 22,
      parallel: true as const,
    });
    const lines = linesWith([curbStall(0), curbStall(1)]);
    expect(lines).toHaveLength(3);
    for (const line of lines) {
      expect(line.headingRad).toBeCloseTo(Math.PI / 2, 9);
      // 線的長邊橫跨格寬（本地 X），短邊是線寬。
      expect(line.sizeX).toBeCloseTo(ftToM(8), 9);
      expect(line.sizeZ).toBeLessThan(ftToM(0.6));
      expect(line.z).toBeCloseTo(ftToM(spotFt.centerZFt + 40), 9);
    }
    const alongFt = lines.map((line) => line.x / ftToM(1) - (spotFt.centerXFt + 40)).sort((a, b) => a - b);
    expect(alongFt[0]).toBeCloseTo(-11, 6);
    expect(alongFt[1]).toBeCloseTo(11, 6);
    expect(alongFt[2]).toBeCloseTo(33, 6);
  });
});

describe('場內的安全島（lamp_island）上的路燈', () => {
  const level = levelById('w1_l02');
  if (level === undefined) {
    throw new Error('沒有 w1_l02');
  }
  const island = {
    type: 'lamp_island' as const,
    centerXFt: 3,
    centerZFt: -20,
    headingDeg: 90,
    widthFt: 8,
    lengthFt: 17,
  };
  const withIsland = { ...level, obstaclesFt: [...level.obstaclesFt, island] };
  const lampsAt = <T extends { x: number; z: number }>(lamps: readonly T[]): T[] =>
    lamps.filter((lamp) => Math.abs(lamp.x - ftToM(3)) < EPSILON_M && Math.abs(lamp.z - ftToM(-20)) < EPSILON_M);

  test('每一座安全島的中心立一盞路燈；沒有安全島就沒有這盞燈', () => {
    expect(lampsAt(createEnvironmentLayout(level, ULTRA)?.lot.lamps ?? [])).toHaveLength(0);
    const lamps = createEnvironmentLayout(withIsland, ULTRA)?.lot.lamps ?? [];
    expect(lampsAt(lamps)).toHaveLength(1);
    expect(lampsAt(lamps)[0]?.headingRad).toBeCloseTo(Math.PI / 2, 9);
  });

  test.each(QUALITY_LEVELS)('%s 畫質：路燈由近到遠取，離車位近的安全島的燈每一級都留著', (quality) => {
    const near = { ...island, centerXFt: level.spotFt.centerXFt - 20, centerZFt: level.spotFt.centerZFt };
    const lamps =
      createEnvironmentLayout({ ...level, obstaclesFt: [near] }, QUALITY_PRESETS[quality].props)?.lot.lamps ?? [];
    const kept = lamps.filter(
      (lamp) => Math.abs(lamp.x - ftToM(near.centerXFt)) < EPSILON_M && Math.abs(lamp.z - ftToM(near.centerZFt)) < EPSILON_M,
    );
    expect(kept).toHaveLength(QUALITY_PRESETS[quality].props.lampHeads > 0 ? 1 : 0);
  });
});
