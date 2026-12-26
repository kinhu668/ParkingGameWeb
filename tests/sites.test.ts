// 有基地資料（src/sites/）的每一關：畫出來的路緣就是撞得到的邊、車開不過去的地方都看得到擋著什麼、路緣漆照規則、
// 高起來的東西都在車開不到的地方，貼地的水泥與漆不會浮起來。不開 WebGL。
import { Box3, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, SRGBColorSpace, Vector3, type Object3D } from 'three';
import { describe, expect, test } from 'vitest';
import { ftToM, mToFt } from '../src/core/units';
import { obbCorners, obbFromFt, obbsOverlap, type Obb, type ObbFt } from '../src/level/collision';
import { CURB_HEIGHT_FT, traceCurb, type CurbSample } from '../src/props/curbs';
import { createEnvironmentLayout } from '../src/props/environmentLayout';
import { createEnvironment } from '../src/props/environments';
import type { PropPlacement } from '../src/props/lotLayout';
import { raisedRectsM } from '../src/props/site';
import { createSiteBuilding } from '../src/props/siteBuildings';
import { createSiteGround } from '../src/props/siteGround';
import { createSitePlanting } from '../src/props/sitePlanting';
import { createSiteSigns } from '../src/props/siteSigns';
import { QUALITY_LEVELS } from '../src/render/quality';
import { QUALITY_PRESETS } from '../src/render/renderConfig';
import { STREET_FT, type LineFt, type PointFt, type SitePlan } from '../src/sites/sitePlan';
import { reachOf } from './reach';
import { SITE_LEVELS } from './siteLevels';

interface Rect {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

/** 點在矩形裡多深（負的 = 在外面多遠）。 */
const depthIn = (rect: Rect, x: number, z: number): number =>
  Math.min(x - rect.minX, rect.maxX - x, z - rect.minZ, rect.maxZ - z);

/** 點到線段的距離。 */
function distanceTo([x0, z0, x1, z1]: LineFt, x: number, z: number): number {
  const [dx, dz] = [x1 - x0, z1 - z0];
  const length = dx * dx + dz * dz;
  const t = length === 0 ? 0 : Math.min(1, Math.max(0, ((x - x0) * dx + (z - z0) * dz) / length));
  return Math.hypot(x - x0 - dx * t, z - z0 - dz * t);
}

/** 點在車格（或車）裡：回傳離中心多遠（橫向、縱向；縱向往車頭那一端為正）。 */
function within(box: ObbFt, x: number, z: number): { readonly across: number; readonly along: number } {
  const turn = (box.headingDeg * Math.PI) / 180;
  const [dx, dz] = [x - box.centerXFt, z - box.centerZFt];
  return { across: dx * Math.cos(turn) + dz * Math.sin(turn), along: dx * Math.sin(turn) - dz * Math.cos(turn) };
}

function meshesOf(root: Object3D): Mesh[] {
  const meshes: Mesh[] = [];
  root.traverse((object) => {
    if (object instanceof Mesh) {
      meshes.push(object);
    }
  });
  return meshes;
}

/** 網格的每一個頂點（英尺、世界座標）；實例化的網格每一個實例都算。 */
function* verticesOf(root: Object3D): Generator<{ readonly name: string; readonly x: number; readonly y: number; readonly z: number }> {
  root.updateMatrixWorld(true);
  const at = new Vector3();
  const matrix = new Matrix4();
  for (const mesh of meshesOf(root)) {
    const position = mesh.geometry.getAttribute('position');
    const count = mesh instanceof InstancedMesh ? mesh.count : 1;
    for (let instance = 0; instance < count; instance += 1) {
      matrix.copy(mesh.matrixWorld);
      if (mesh instanceof InstancedMesh) {
        mesh.getMatrixAt(instance, matrix);
        matrix.premultiply(mesh.matrixWorld);
      }
      for (let index = 0; index < position.count; index += 1) {
        at.fromBufferAttribute(position, index).applyMatrix4(matrix);
        yield { name: mesh.name, x: mToFt(at.x), y: mToFt(at.y), z: mToFt(at.z) };
      }
    }
  }
}

/** 點在多邊形（花圃的外框）裡面。 */
function insideOutline(outline: readonly PointFt[], x: number, z: number): boolean {
  let inside = false;
  outline.forEach((a, index) => {
    const b = outline[(index + 1) % outline.length] ?? a;
    if (a.z > z !== b.z > z && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) {
      inside = !inside;
    }
  });
  return inside;
}

/** 街道座標（沿街、離停車場多遠）換成世界座標。 */
const onStreet = ({ side }: SitePlan['street'], along: number, out: number): PointFt =>
  side === 'south' ? { x: along, z: out } : { x: -out, z: along };

/** 街道看得到的邊：停車場這一側的路緣（車道開口除外），與中央分隔島的兩側。 */
function streetEdges({ street }: SitePlan): LineFt[] {
  const line = (from: number, to: number, out: number): LineFt => {
    const [a, b] = [onStreet(street, from, out), onStreet(street, to, out)];
    return [a.x, a.z, b.x, b.z];
  };
  const openings = [...street.driveways].sort((a, b) => a[0] - b[0]);
  const curbs = [...openings, [420, 420] as const].map(([to], index) => line(openings[index - 1]?.[1] ?? -420, to, street.curb));
  return [...curbs, line(-420, 420, street.curb + STREET_FT.median)];
}

/** 相鄰兩個截面之間的線段。 */
const segmentsOf = (samples: readonly CurbSample[]): LineFt[] =>
  samples.slice(1).map((sample, index) => [samples[index]?.x ?? sample.x, samples[index]?.z ?? sample.z, sample.x, sample.z]);

const boxOf = ({ x, z, headingRad, sizeX, sizeZ }: PropPlacement): Obb => ({ x, z, headingRad, halfWidthM: sizeX / 2, halfLengthM: sizeZ / 2 });

test('有基地資料的關', () => {
  expect(SITE_LEVELS.map(({ id }) => id)).toEqual(['w1_l01', 'w1_l02', 'w1_l03', 'w1_l04']);
});

describe.each(SITE_LEVELS)('$id', ({ level, plan }) => {
  const { boundsFt } = level;
  if (boundsFt === undefined) {
    throw new Error(`${level.id} 沒有邊界`);
  }
  const LOT: Rect = { minX: boundsFt.minXFt, maxX: boundsFt.maxXFt, minZ: boundsFt.minZFt, maxZ: boundsFt.maxZFt };
  /** 花圃與人行道的碰撞盒（都是正的）。 */
  const ISLANDS: readonly Rect[] = level.obstaclesFt
    .filter(({ type }) => type === 'lamp_island')
    .map(({ centerXFt: x, centerZFt: z, widthFt, lengthFt }) => ({
      minX: x - widthFt / 2,
      maxX: x + widthFt / 2,
      minZ: z - lengthFt / 2,
      maxZ: z + lengthFt / 2,
    }));
  /** 這一點離「撞得到的東西」還有多遠：正的 = 在車開得到的地方，負的 = 在碰撞盒裡或邊界外多深。 */
  const freeFt = (x: number, z: number): number =>
    Math.min(depthIn(LOT, x, z), ...ISLANDS.map((rect) => -depthIn(rect, x, z)));
  /** 從起點真的開得到的地方：被停著的車堵死的那一段不算。 */
  const reach = reachOf(level);
  /** 在可以開的範圍的邊上或裡面（鄰居的停車場不算）。 */
  const ours = (x: number, z: number): boolean => depthIn(LOT, x, z) > -1.3;

  describe('路緣', () => {
    test('直線段與邊界、花圃的碰撞盒重合；圓角處最多差 1.3 ft', () => {
      let straight = 0;
      for (const { x, z, inX, inZ } of plan.curbs.flatMap(({ points }) => traceCurb(points))) {
        if (!ours(x, z)) {
          continue;
        }
        const gap = Math.abs(freeFt(x, z));
        if (Math.abs(inX) > 0.9999 || Math.abs(inZ) > 0.9999) {
          straight += 1;
          expect(gap, `直線 (${x}, ${z})`).toBeLessThan(1e-6);
        } else {
          expect(gap, `圓角 (${x}, ${z})`).toBeLessThan(1.3);
        }
      }
      expect(straight).toBeGreaterThan(20);
    });

    test('換漆的地方首尾相接；接不到別段的那一頭降到地面，或在車開不到的地方', () => {
      const ends = plan.curbs.flatMap(({ points }) => [points[0], points.at(-1)]).filter((end) => end !== undefined);
      for (const end of ends) {
        const joined = ends.some((other) => other !== end && Math.hypot(other.x - end.x, other.z - end.z) < 1e-6);
        expect(joined || (end.height ?? 1) < 0.05 || !ours(end.x, end.z), `(${end.x}, ${end.z})`).toBe(true);
      }
    });

    test('轉角是圓弧：相鄰兩點的方向最多差 7.5 度', () => {
      for (const { points } of plan.curbs) {
        const samples = traceCurb(points);
        samples.slice(1).forEach((sample, index) => {
          const previous = samples[index];
          const turn = previous === undefined ? 1 : previous.inX * sample.inX + previous.inZ * sample.inZ;
          expect(turn).toBeGreaterThan(Math.cos((7.6 * Math.PI) / 180));
        });
      }
    });

    test('面向車道的漆紅，貼著車格與無障礙通道的不漆', () => {
      const blue = plan.stripes.filter(({ color }) => color === 'blue');
      /** 這裡算不算在車格裡：離車格（靠走道的 4.6 ft 不算）5 ft、離藍線 4 ft 以內。 */
      const beside = (x: number, z: number): boolean =>
        blue.some(({ line }) => distanceTo(line, x, z) < 4) ||
        level.stallsFt.some((stall) => {
          const { across, along } = within(stall, x, z);
          const [side, front] = [Math.abs(across) - stall.widthFt / 2, Math.abs(along + 2.3 * laneEnd(stall)) - (stall.lengthFt - 4.6) / 2];
          return Math.hypot(Math.max(side, 0), Math.max(front, 0)) < 5;
        });
      /** 車格靠走道的是車頭那一端（1）還是車尾那一端（−1）：另一端頂著路緣或對面的車格。 */
      const laneEnd = (stall: ObbFt): number => {
        const turn = (stall.headingDeg * Math.PI) / 180;
        const reach = stall.lengthFt / 2 + 3;
        const [x, z] = [stall.centerXFt + Math.sin(turn) * reach, stall.centerZFt - Math.cos(turn) * reach];
        const taken = freeFt(x, z) < 0 || level.stallsFt.some((other) => {
          const { across, along } = within(other, x, z);
          return Math.abs(across) < other.widthFt / 2 && Math.abs(along) < other.lengthFt / 2;
        });
        return taken ? -1 : 1;
      };
      const wrong: string[] = [];
      for (const { paint, points } of plan.curbs) {
        const samples = traceCurb(points);
        samples.slice(1).forEach((to, index) => {
          const from = samples[index] ?? to;
          const length = to.along - from.along;
          // 換漆的地方與轉角附近兩種都對。
          for (let step = 4; step < length - 4; step += 2) {
            const t = step / length;
            // 往車道那一側 2 ft。
            const [x, z] = [from.x + (to.x - from.x) * t - to.inX * 2, from.z + (to.z - from.z) * t - to.inZ * 2];
            if (ours(x, z) && beside(x, z) !== (paint === 'plain')) {
              wrong.push(`${paint} (${x.toFixed(1)}, ${z.toFixed(1)})`);
            }
          }
        });
      }
      expect(wrong).toEqual([]);
    });
  });

  test.each(QUALITY_LEVELS)('%s：開得到的範圍，每一段邊都看得到擋著什麼（路緣、分隔島、車）', (quality) => {
    const cars = (createEnvironmentLayout(level, QUALITY_PRESETS[quality].props)?.lot.parkedCars ?? []).map((car) => {
      const corners = obbCorners(boxOf(car)).map(({ x, z }) => ({ x: mToFt(x), z: mToFt(z) }));
      return corners.map((corner, index): LineFt => {
        const next = corners[(index + 1) % corners.length] ?? corner;
        return [corner.x, corner.z, next.x, next.z];
      });
    });
    const solid = level.obstaclesFt.filter(({ type }) => type !== 'lamp_island');
    const edges = [...plan.curbs.flatMap(({ points }) => segmentsOf(traceCurb(points))), ...streetEdges(plan)];
    const covered = (x: number, z: number): boolean =>
      edges.some((line) => distanceTo(line, x, z) < 1.35) || cars.some((sides) => sides.some((line) => distanceTo(line, x, z) < 0.6));
    const reachable = (x: number, z: number): boolean =>
      freeFt(x, z) > 0.3 &&
      reach.touches(x, z) &&
      !solid.some((box) => {
        const { across, along } = within(box, x, z);
        return Math.abs(across) < box.widthFt / 2 && Math.abs(along) < box.lengthFt / 2;
      });
    // 邊界的四邊往內看、花圃的四邊往外看，每半呎一點。
    for (const [rect, inward] of [[LOT, 1], ...ISLANDS.map((island) => [island, -1] as const)] as const) {
      for (const [x0, z0, x1, z1, nx, nz] of [
        [rect.minX, rect.minZ, rect.minX, rect.maxZ, inward, 0],
        [rect.maxX, rect.minZ, rect.maxX, rect.maxZ, -inward, 0],
        [rect.minX, rect.minZ, rect.maxX, rect.minZ, 0, inward],
        [rect.minX, rect.maxZ, rect.maxX, rect.maxZ, 0, -inward],
      ] as const) {
        const steps = Math.round(Math.hypot(x1 - x0, z1 - z0) * 2);
        let gap = 0;
        for (let step = 0; step <= steps; step += 1) {
          const [x, z] = [x0 + ((x1 - x0) * step) / steps, z0 + ((z1 - z0) * step) / steps];
          gap = covered(x, z) || !reachable(x + nx * 0.5, z + nz * 0.5) ? 0 : gap + 0.5;
          // 車寬 6 ft：更窄的縫開不進去。
          expect(gap, `(${x}, ${z}) 看不到擋著什麼`).toBeLessThan(5.5);
        }
      }
    }
  });

  test('花圃與地面影子用的矮塊都在車開不到的地方', () => {
    for (const outline of plan.beds) {
      for (const { x, z, inX, inZ } of traceCurb(outline, { closed: true })) {
        // 往內 2 ft：不會跑到開得到的地方（圓角凸出去的那一點不算）。
        expect(freeFt(x + inX * 2, z + inZ * 2), `(${x}, ${z})`).toBeLessThan(0);
      }
    }
    for (const rect of raisedRectsM(plan)) {
      const corners = [[rect.minX, rect.minZ], [rect.maxX, rect.minZ], [rect.minX, rect.maxZ], [rect.maxX, rect.maxZ]] as const;
      for (const [x, z] of corners) {
        expect(freeFt(mToFt(x), mToFt(z)), `(${mToFt(x)}, ${mToFt(z)})`).toBeLessThan(1e-6);
      }
    }
  });

  describe.each(['low', 'high'] as const)('網格（%s）', (detail) => {
    const ground = createSiteGround(plan, detail, new Group());
    /** 隨便一根柱子：底下不種灌木。 */
    const [pole = { x: 0, z: 0 }] = plan.trees;
    const planting = createSitePlanting(plan, detail, [pole]);

    test('不多的 draw call，數值都是有限的', () => {
      const meshes = [...meshesOf(ground), ...meshesOf(planting)];
      // 低、中畫質的葉子多一遍深度（三個網格）。
      expect(meshes.length).toBeLessThanOrEqual(detail === 'low' ? 14 : 11);
      for (const mesh of meshes) {
        for (const name of ['position', 'normal']) {
          expect(mesh.geometry.getAttribute(name).array.every(Number.isFinite), `${mesh.name} ${name}`).toBe(true);
        }
      }
    });

    test('車開得到的地方只有貼地的東西', () => {
      const lowest = { x: 0, y: 0, z: 0, name: '' };
      for (const { name, x, y, z } of verticesOf(ground)) {
        if (y > 0.05 && freeFt(x, z) >= 1.3) {
          // 路緣的正面有一點斜度；圓角凸出去的不到 1.3 ft。
          expect.fail(`${name} (${x}, ${y}, ${z})`);
        }
        if (y < lowest.y) {
          Object.assign(lowest, { x, y, z, name });
        }
      }
      expect(lowest.y, `${lowest.name} (${lowest.x}, ${lowest.z})`).toBeGreaterThanOrEqual(-0.06);
      // 建築、標示：14 ft 以上的（雨棚）碰不到車。
      const buildings = plan.buildings.map((building) => createSiteBuilding(building, { detail, lampsLit: false }));
      for (const root of [createSiteSigns(plan), ...buildings]) {
        for (const { name, x, y, z } of verticesOf(root)) {
          if (y > 0.05 && y < 14 && freeFt(x, z) >= 0) {
            expect.fail(`${name} (${x}, ${y}, ${z})`);
          }
        }
      }
    });

    test('覆土只在花圃與中央分隔島裡，不會蓋到鋪面上', () => {
      const mulch = meshesOf(ground).find((mesh) => mesh.name === 'siteMulch')?.geometry;
      const [at, corners] = [mulch?.getAttribute('position'), mulch?.getIndex()];
      const beds = plan.beds.map((outline) => traceCurb(outline, { closed: true }));
      const { side, curb } = plan.street;
      let outside = 0;
      for (let index = 0; index < (corners?.count ?? 0); index += 3) {
        const [x, z] = (['getX', 'getZ'] as const).map((axis) =>
          mToFt([0, 1, 2].reduce((sum, corner) => sum + (at?.[axis](corners?.getX(index + corner) ?? 0) ?? NaN), 0) / 3),
        ) as [number, number];
        const beyondCurb = (side === 'south' ? z : -x) - curb;
        const onMedian = beyondCurb > STREET_FT.median && beyondCurb < STREET_FT.median + STREET_FT.medianWidth;
        outside += onMedian || beds.some((outline) => insideOutline(outline, x, z)) ? 0 : 1;
      }
      expect(corners?.count).toBeGreaterThan(300);
      expect(outside).toBe(0);
    });

    test('車燈照在花圃與人行道上的光，不會被它們自己蓋住', () => {
      const rects = raisedRectsM(plan);
      let inside = 0;
      for (const { name, x, y, z } of verticesOf(ground)) {
        // 燈桿的水泥墩更高，不算。
        if ((name === 'siteMulch' || name === 'sitePavement') && y < 1) {
          for (const rect of rects.filter((each) => depthIn(each, ftToM(x), ftToM(z)) > 0)) {
            inside += 1;
            expect(y, `${name} (${x}, ${z})`).toBeLessThanOrEqual(mToFt(rect.topM) + 1e-6);
          }
        }
      }
      expect(inside).toBeGreaterThan(100);
    });

    test('地面字照資料的數量', () => {
      const signs = createSiteSigns(plan);
      for (const [kind, name] of [['stop', 'stopPaint'], ['access', 'accessPaint'], ['noParking', 'aislePaint']] as const) {
        const count = plan.marks.filter((mark) => mark.kind === kind).length;
        expect(count).toBeGreaterThan(0);
        expect(signs.children.filter((sign) => sign.name === name), name).toHaveLength(count);
      }
    });

    test('灌木都種在路緣後面，離樹幹留一點空', () => {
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
        expect(Math.hypot(x - pole.x, z - pole.z)).toBeGreaterThan(1.2);
      }
    });

    test('人行道的頂面與路緣同高，最高的鋪面就是 6 吋', () => {
      const pavement = meshesOf(ground).find((mesh) => mesh.name === 'sitePavement');
      const box = new Box3().setFromObject(pavement ?? ground);
      expect(mToFt(box.max.y)).toBeCloseTo(CURB_HEIGHT_FT, 2);
    });
  });

  describe('燈桿', () => {
    const { props } = QUALITY_PRESETS.high;
    const layout = createEnvironmentLayout(level, props);
    if (layout === undefined) {
      throw new Error(`${level.id} 沒有擺設`);
    }
    const environment = createEnvironment(level.layout.spot, layout, props, false);
    const pavement = meshesOf(createSiteGround(plan, 'high', environment)).find((mesh) => mesh.name === 'sitePavement');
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

  test.each(QUALITY_LEVELS)('%s：車、樹、燈的數量照畫質；樹與燈在花圃裡', (quality) => {
    const { props } = QUALITY_PRESETS[quality];
    const lot = createEnvironmentLayout(level, props)?.lot;
    expect(lot?.parkedCars.length).toBeLessThanOrEqual(props.parkedCars);
    for (const { x, z } of [...(lot?.trees ?? []), ...(lot?.lamps ?? [])].map((at) => ({ x: mToFt(at.x), z: mToFt(at.z) }))) {
      // 離路緣的正面至少 2 ft。
      expect(freeFt(x, z), `(${x}, ${z})`).toBeLessThan(-2);
      expect(plan.beds.some((outline) => insideOutline(outline, x, z)), `(${x}, ${z}) 不在花圃裡`).toBe(true);
    }
    expect(lot?.trees.length).toBeGreaterThan(3);
    expect(lot?.lamps.length).toBeGreaterThan(2);
  });

  test('車與車不重疊，輪子也不在花圃上', () => {
    const { parkedCars = [] } = createEnvironmentLayout(level, { ...QUALITY_PRESETS.ultra.props, parkedCars: plan.cars.length })?.lot ?? {};
    const cars = [...parkedCars.map(boxOf), ...level.obstaclesFt.filter(({ type }) => type !== 'lamp_island').map(obbFromFt)];
    cars.forEach((car, index) => {
      cars.slice(index + 1).forEach((other) => {
        expect(obbsOverlap(car, other), `(${mToFt(car.x)}, ${mToFt(car.z)}) 與 (${mToFt(other.x)}, ${mToFt(other.z)})`).toBe(false);
      });
      // 保險桿可以伸到路緣上面，輪子不行。
      for (const { x, z } of obbCorners({ ...car, halfLengthM: car.halfLengthM - ftToM(1.5) })) {
        expect(plan.beds.some((outline) => insideOutline(outline, mToFt(x), mToFt(z))), `(${mToFt(x)}, ${mToFt(z)}) 在花圃上`).toBe(false);
      }
    });
  });
});
