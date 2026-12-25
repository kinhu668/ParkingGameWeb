// 樣板關 1-1 的基地：畫出來的路緣就是撞得到的邊（圓角最多差 1.3 ft）、花圃貼著路緣與人行道、
// 高起來的東西都在車開不到的地方，貼地的水泥與漆不會浮起來。不開 WebGL。
import { Box3, Group, InstancedMesh, Mesh, MeshStandardMaterial, SRGBColorSpace, Vector3, type Object3D } from 'three';
import { describe, expect, test } from 'vitest';
import { ftToM, mToFt } from '../src/core/units';
import { isGoldenLevel } from '../src/level/goldenLevel';
import { LEVELS, levelById } from '../src/level/levelCatalog';
import { CURB_HEIGHT_FT, traceCurb, type CurbSample } from '../src/props/curbs';
import { createEnvironmentLayout } from '../src/props/environmentLayout';
import { createEnvironment } from '../src/props/environments';
import { bedOutlines, createMarketSite, lotCurbLines, marketRaisedRects } from '../src/props/marketLot';
import { MARKET_FT } from '../src/props/marketPlan';
import { createMarketPlanting } from '../src/props/marketPlanting';
import { createMarketSigns } from '../src/props/marketSigns';
import { QUALITY_LEVELS } from '../src/render/quality';
import { QUALITY_PRESETS } from '../src/render/renderConfig';

const found = levelById('w1_l01');
if (found?.boundsFt === undefined) {
  throw new Error('沒有 w1_l01');
}
const level = found;
const bounds = found.boundsFt;

interface Rect {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}
/** 花圃與人行道的碰撞盒。 */
const ISLANDS: readonly Rect[] = level.obstaclesFt
  .filter((obstacle) => obstacle.type === 'lamp_island')
  .map((obstacle) => ({
    minX: obstacle.centerXFt - obstacle.widthFt / 2,
    maxX: obstacle.centerXFt + obstacle.widthFt / 2,
    minZ: obstacle.centerZFt - obstacle.lengthFt / 2,
    maxZ: obstacle.centerZFt + obstacle.lengthFt / 2,
  }));

/** 點在矩形裡多深（負的 = 在外面多遠）。 */
const depthIn = (rect: Rect, x: number, z: number): number =>
  Math.min(x - rect.minX, rect.maxX - x, z - rect.minZ, rect.maxZ - z);
const LOT: Rect = { minX: bounds.minXFt, maxX: bounds.maxXFt, minZ: bounds.minZFt, maxZ: bounds.maxZFt };
/** 這一點離「撞得到的東西」還有多遠：正的 = 在車開得到的地方，負的 = 在碰撞盒裡或邊界外多深。 */
const freeFt = (x: number, z: number): number =>
  Math.min(depthIn(LOT, x, z), ...ISLANDS.map((rect) => -depthIn(rect, x, z)));

const samplesOf = (centerX: number): CurbSample[] => lotCurbLines(centerX).flatMap(({ points }) => traceCurb(points));

function meshesOf(root: Object3D): Mesh[] {
  const meshes: Mesh[] = [];
  root.traverse((object) => {
    if (object instanceof Mesh) {
      meshes.push(object);
    }
  });
  return meshes;
}

describe('樣板關的範圍', () => {
  test('只有 1-1', () => {
    expect(LEVELS.filter(isGoldenLevel).map(({ id }) => id)).toEqual(['w1_l01']);
    expect(isGoldenLevel(undefined)).toBe(false);
  });
});

describe('路緣＝碰撞', () => {
  test('直線段與邊界、花圃的碰撞盒重合；圓角處最多差 1.3 ft', () => {
    let straight = 0;
    for (const { x, z, inX, inZ } of samplesOf(0)) {
      const gap = freeFt(x, z);
      if (Math.abs(inX) > 0.9999 || Math.abs(inZ) > 0.9999) {
        straight += 1;
        expect(Math.abs(gap), `直線 (${x}, ${z})`).toBeLessThan(1e-6);
      } else {
        expect(Math.abs(gap), `圓角 (${x}, ${z})`).toBeLessThan(1.3);
      }
    }
    expect(straight).toBeGreaterThan(20);
  });

  test('五段漆色首尾相接，左右兩塊停車場是同一套路緣平移', () => {
    const lines = lotCurbLines(0);
    expect(lines.map(({ paint }) => paint)).toEqual(['yellow', 'plain', 'red', 'plain', 'yellow']);
    lines.slice(1).forEach((line, index) => {
      const end = lines[index]?.points.at(-1);
      expect(line.points[0]).toMatchObject({ x: end?.x, z: end?.z });
    });
    const middle = samplesOf(0);
    samplesOf(71).forEach((sample, index) => {
      expect(sample.x - 71).toBeCloseTo(middle[index]?.x ?? NaN, 9);
      expect(sample.z).toBeCloseTo(middle[index]?.z ?? NaN, 9);
    });
  });

  test('轉角是圓弧：相鄰兩點的方向最多差 7.5 度', () => {
    for (const { points } of lotCurbLines(0)) {
      const samples = traceCurb(points);
      samples.slice(1).forEach((sample, index) => {
        const previous = samples[index];
        const turn = previous === undefined ? 1 : previous.inX * sample.inX + previous.inZ * sample.inZ;
        expect(turn).toBeGreaterThan(Math.cos((7.6 * Math.PI) / 180));
      });
    }
  });

  test('車道開口：路緣降到平，人行道那一段開得過去', () => {
    const [first] = lotCurbLines(0);
    expect(first?.points[0]?.height).toBeLessThan(0.05);
    for (const z of [MARKET_FT.walkBackZ, MARKET_FT.streetCurbZ, MARKET_FT.gutterZ]) {
      for (const x of [-12.5, 0, 12.5]) {
        expect(freeFt(x, z)).toBeGreaterThan(0.4);
      }
    }
    // 倒出開口時，後面到分隔島還有一整台車的長度。
    expect(bounds.maxZFt).toBe(MARKET_FT.medianNorthZ);
    expect(bounds.maxZFt - MARKET_FT.gutterZ).toBeGreaterThan(18);
  });

  test('花圃：每一圈都是逆時針、轉角平順，全部在車開不到的地方', () => {
    const outlines = bedOutlines();
    expect(outlines).toHaveLength(5);
    for (const outline of outlines) {
      const loop = traceCurb(outline, { closed: true });
      for (const { x, z, inX, inZ } of loop) {
        // 往內 2 ft：不會跑到開得到的地方（圓角凸出去的那一點不算）。
        expect(freeFt(x + inX * 2, z + inZ * 2), `(${x}, ${z})`).toBeLessThan(0);
      }
    }
  });

  test('地面影子與光斑用的矮塊不凸出路緣線', () => {
    for (const rect of marketRaisedRects()) {
      const corners = [[rect.minX, rect.minZ], [rect.maxX, rect.minZ], [rect.minX, rect.maxZ], [rect.maxX, rect.maxZ]] as const;
      for (const [x, z] of corners) {
        expect(freeFt(mToFt(x), mToFt(z)), `(${mToFt(x)}, ${mToFt(z)})`).toBeLessThan(1e-6);
      }
    }
  });
});

describe.each(['low', 'high'] as const)('基地的網格（%s）', (detail) => {
  const site = createMarketSite(detail, new Group());
  const planting = createMarketPlanting(detail, new Group(), [{ x: 23.5, z: 44 }]);

  test('不多的 draw call，數值都是有限的', () => {
    const meshes = [...meshesOf(site), ...meshesOf(planting)];
    // 低、中畫質的葉子多一遍深度（三個網格）。
    expect(meshes.length).toBeLessThanOrEqual(detail === 'low' ? 14 : 11);
    for (const mesh of meshes) {
      const at = mesh.geometry.getAttribute('position').array;
      expect(at.every(Number.isFinite), mesh.name).toBe(true);
    }
  });

  test('車開得到的地方只有貼地的東西', () => {
    for (const mesh of meshesOf(site)) {
      const at = mesh.geometry.getAttribute('position');
      for (let index = 0; index < at.count; index += 1) {
        const [x, y, z] = [mToFt(at.getX(index)), mToFt(at.getY(index)), mToFt(at.getZ(index))];
        if (y > 0.05) {
          // 路緣的正面有一點斜度；圓角凸出去的不到 1.3 ft。
          expect(freeFt(x, z), `${mesh.name} (${x}, ${y}, ${z})`).toBeLessThan(1.3);
        }
        expect(y).toBeGreaterThanOrEqual(-0.06);
      }
    }
  });

  test('標示：三塊停車場各有停車再開、無障礙車格與禁停的地面字；立牌都在車開不到的地方', () => {
    const signs = createMarketSigns();
    signs.updateMatrixWorld(true);
    for (const name of ['stopPaint', 'accessPaint', 'aislePaint']) {
      expect(signs.children.filter((sign) => sign.name === name), name).toHaveLength(3);
    }
    const at = new Vector3();
    for (const mesh of meshesOf(signs)) {
      const position = mesh.geometry.getAttribute('position');
      for (let index = 0; index < position.count; index += 1) {
        mesh.localToWorld(at.fromBufferAttribute(position, index));
        if (mToFt(at.y) > 0.05) {
          expect(freeFt(mToFt(at.x), mToFt(at.z)), `${mesh.name} (${mToFt(at.x)}, ${mToFt(at.z)})`).toBeLessThan(0);
        }
      }
    }
  });

  test('灌木都種在路緣後面，離燈桿與樹幹留一點空', () => {
    const shrubs = meshesOf(planting).find((mesh) => mesh.name === 'shrubs');
    expect(shrubs).toBeInstanceOf(InstancedMesh);
    if (!(shrubs instanceof InstancedMesh)) {
      return;
    }
    expect(shrubs.count).toBeGreaterThan(60);
    const at = shrubs.instanceMatrix.array;
    for (let index = 0; index < shrubs.count; index += 1) {
      const [x, z] = [mToFt(at[index * 16 + 12] ?? NaN), mToFt(at[index * 16 + 14] ?? NaN)];
      expect(freeFt(x, z), `(${x}, ${z})`).toBeLessThan(-0.7);
      expect(Math.hypot(x - 23.5, z - 44)).toBeGreaterThan(1.2);
    }
  });

  test('人行道的頂面與路緣同高，最高的鋪面就是 6 吋', () => {
    const pavement = meshesOf(site).find((mesh) => mesh.name === 'sitePavement');
    const box = new Box3().setFromObject(pavement ?? site);
    expect(mToFt(box.max.y)).toBeCloseTo(CURB_HEIGHT_FT, 2);
  });
});

describe('燈桿', () => {
  const { props } = QUALITY_PRESETS.high;
  const layout = createEnvironmentLayout(level, props);
  if (layout === undefined) {
    throw new Error('沒有 1-1 的擺設');
  }
  const environment = createEnvironment(level.layout.spot, layout, props, false);
  const pavement = meshesOf(createMarketSite('high', environment)).find((mesh) => mesh.name === 'sitePavement');
  const lamps = layout.lot.lamps.map(({ x, z }) => ({ x: mToFt(x), z: mToFt(z) }));

  test('每一根腳下都有水泥墩，高出路緣的鋪面只有這些墩', () => {
    const at = pavement?.geometry.getAttribute('position');
    const seen = new Set<number>();
    for (let index = 0; index < (at?.count ?? 0); index += 1) {
      if (mToFt(at?.getY(index) ?? 0) < CURB_HEIGHT_FT + 0.05) {
        continue;
      }
      const [x, z] = [mToFt(at?.getX(index) ?? NaN), mToFt(at?.getZ(index) ?? NaN)];
      const lamp = lamps.findIndex((base) => Math.hypot(x - base.x, z - base.z) < 1.01);
      expect(lamp, `(${x}, ${z})`).toBeGreaterThanOrEqual(0);
      seen.add(lamp);
    }
    expect(seen.size).toBe(lamps.length);
  });

  test('桿子是淺灰色', () => {
    const posts = environment.getObjectByName('lampPosts');
    expect(posts).toBeInstanceOf(InstancedMesh);
    const { material } = posts as InstancedMesh;
    expect(material).toBeInstanceOf(MeshStandardMaterial);
    expect((material as MeshStandardMaterial).color.getHSL({ h: 0, s: 0, l: 0 }, SRGBColorSpace).l).toBeGreaterThan(0.6);
  });
});

describe('擺設', () => {
  test.each(QUALITY_LEVELS)('%s：界線那裡的四台街車每一級都有；車、樹、燈的數量照畫質', (quality) => {
    const props = QUALITY_PRESETS[quality].props;
    const lot = createEnvironmentLayout(level, props)?.lot;
    const cars = lot?.parkedCars ?? [];
    expect(cars.length).toBeLessThanOrEqual(props.parkedCars);
    const beside = cars.filter(({ x, z }) => Math.abs(mToFt(x)) < 48 && z > ftToM(MARKET_FT.gutterZ) && z < ftToM(MARKET_FT.medianNorthZ));
    expect(beside).toHaveLength(4);
    for (const car of beside) {
      expect(Math.abs(mToFt(car.x)) - mToFt(car.sizeZ) / 2).toBeGreaterThan(MARKET_FT.lotHalf);
      expect(Math.abs(mToFt(car.x)) - mToFt(car.sizeZ) / 2).toBeLessThan(MARKET_FT.lotHalf + 0.5);
    }
    // 樹幹、燈桿都在花圃裡：車開不到的地方，離路緣的正面至少 2 ft。
    for (const { x, z } of [...(lot?.trees ?? []), ...(lot?.lamps ?? [])]) {
      expect(freeFt(mToFt(x), mToFt(z)), `(${mToFt(x)}, ${mToFt(z)})`).toBeLessThan(-2);
    }
    expect(lot?.trees.length).toBeGreaterThan(3);
    expect(lot?.lamps.length).toBeGreaterThan(2);
  });
});
