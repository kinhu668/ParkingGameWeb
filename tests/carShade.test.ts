// 車底下的暗影（effects/carShade.ts）：每台車一塊，比車身大一點、貼著地；玩家的那一塊跟著車走。
import { Box3, Color, Group, InstancedMesh, Matrix4, Vector3, type DataTexture, type MeshBasicMaterial } from 'three';
import { expect, it } from 'vitest';
import { ftToM } from '../src/core/units';
import { addCarShade } from '../src/effects/carShade';
import { LEVELS } from '../src/level/levelCatalog';
import { QUALITY_PRESETS } from '../src/render/renderConfig';
import { sitePlanOf } from '../src/sites';
import { createCarMesh } from '../src/vehicle/carMesh';
import { PLAYER_CARS } from '../src/vehicle/playerCars';
import { buildLevelWorld } from './levelWorld';

const shadeOf = (root: Group): InstancedMesh => {
  const shade = root.children.find(({ name }) => name === 'carShade');
  if (!(shade instanceof InstancedMesh)) {
    throw new Error('沒有暗影');
  }
  return shade;
};
/** 第 index 塊蓋住的範圍。 */
const areaOf = (shade: InstancedMesh, index: number): Box3 => {
  const matrix = new Matrix4();
  shade.getMatrixAt(index, matrix);
  shade.geometry.computeBoundingBox();
  return (shade.geometry.boundingBox ?? new Box3()).clone().applyMatrix4(matrix);
};

it('4-7：佈景與排隊的車底下各一塊，蓋住整台車、貼著地；玩家的那一塊掛在車上', () => {
  const level = LEVELS.find(({ id }) => id === 'w4_l07');
  if (level === undefined) {
    throw new Error('沒有這一關');
  }
  const world = buildLevelWorld(level, QUALITY_PRESETS.low);
  const player = createCarMesh('liftback', 'low').root;
  addCarShade(world, player);

  const parked = shadeOf(world);
  const queue = level.obstaclesFt.filter(({ type }) => type === 'parked_car');
  expect(queue.length).toBeGreaterThan(2);
  expect(parked.count).toBeGreaterThanOrEqual(queue.length + QUALITY_PRESETS.low.props.parkedCars);
  const areas = Array.from({ length: parked.count }, (_, index) => areaOf(parked, index));
  const places = [...queue.map(({ centerXFt, centerZFt }) => ({ x: centerXFt, z: centerZFt })), ...(sitePlanOf(level)?.cars.slice(0, 3) ?? [])];
  for (const { x, z } of places) {
    const under = areas.find((area) => {
      const center = area.getCenter(new Vector3());
      return Math.hypot(center.x - ftToM(x), center.z - ftToM(z)) < ftToM(1.5);
    });
    expect(under, `${String(x)}, ${String(z)}`).toBeDefined();
    expect(under?.min.y).toBeGreaterThan(0);
    expect(under?.max.y).toBeLessThan(ftToM(0.2));
    const size = under?.getSize(new Vector3()) ?? new Vector3();
    expect(Math.max(size.x, size.z)).toBeGreaterThan(ftToM(14));
    expect(Math.max(size.x, size.z)).toBeLessThan(ftToM(26));
  }

  const own = areaOf(shadeOf(player), 0).getSize(new Vector3());
  expect(own.z).toBeGreaterThan(PLAYER_CARS.liftback.lengthM);
  expect(own.x).toBeGreaterThan(PLAYER_CARS.liftback.widthM);
});

it('一塊黑：正中間最濃、邊上淡到幾乎沒有', () => {
  const root = new Group();
  addCarShade(root, createCarMesh('liftback', 'low').root);
  const { color, map } = shadeOf(root).material as MeshBasicMaterial;
  expect(color.equals(new Color(0))).toBe(true);
  const { data, width } = (map as DataTexture).image as { data: Uint8Array; width: number };
  const alpha = (u: number, v: number): number => data[(v * width + u) * 4 + 3] ?? NaN;
  const middle = width / 2;
  expect(alpha(middle, middle)).toBe(255);
  for (const [u, v] of [[0, middle], [width - 1, middle], [middle, 0], [middle, width - 1], [0, 0]] as const) {
    expect(alpha(u, v)).toBeLessThan(6);
  }
});
