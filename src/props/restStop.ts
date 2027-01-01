// 5-7 東湾パーキングエリアの本館：半夜的高速公路休息站，九台販賣機、餐廳、売店、洗手間，前面一整條雨庇。
// 各部分在 restStop*.ts；這裡合起來、調玻璃、給光照圖用的燈。它是這一關每個畫面的背景。
import { DoubleSide, Mesh, MeshPhysicalMaterial, Vector3, type Group, type MeshStandardMaterial } from 'three';
import { createScenerySurface } from '../materials/surfaceMaterial';
import { addWallTiles } from '../materials/wallTiles';
import type { LightPanel } from '../render/lightBake';
import { createSigns } from './japanSigns';
import { createBuild } from './neonKit';
import { restStopFront } from './restStopFront';
import { restStopInside } from './restStopInside';
import { BAYS, CANOPY, HALL } from './restStopKit';
import { restStopShell, ROOF_LAMPS } from './restStopShell';
import { MACHINE_ROW, restStopVending } from './restStopVending';
import { assembleBuilding, resurface, type BuildingBlock, type BuildingOptions } from './storefrontKit';

/** 夜裡屋裡比外面亮：玻璃只留一點倒影，屋裡才看得清楚。low 只映得到天空，再淡一點。 */
const GLASS = {
  low: { ior: 1.6, specularIntensity: 0.5, roughness: 0.1, opacity: 0.08 },
  high: { ior: 2.2, specularIntensity: 1, roughness: 0.05, opacity: 0.14 },
} as const;

/** 玻璃的法線往下傾：映的是暗的停車場，不是天空。 */
function clearGlass(house: Group, detail: BuildingOptions['detail']): Group {
  const glass = house.getObjectByName(`${house.name}:glass`);
  if (glass instanceof Mesh && glass.material instanceof MeshPhysicalMaterial) {
    glass.material.setValues(GLASS[detail]);
    const normals = glass.geometry.getAttribute('normal');
    for (let index = 0; index < normals.count; index += 1) {
      normals.setXYZ(index, ...new Vector3(normals.getX(index), -0.3, normals.getZ(index)).normalize().toArray());
    }
  }
  return house;
}

/** 白磁磚：釉面有一點光澤。 */
function whiteTiles(): MeshStandardMaterial {
  const tiles = createScenerySurface('plastic', {
    color: 0xffffff, roughness: 0.6, normalScale: 0.12, overlays: { dirt: 0.3, streaks: 0.35 }, parameters: { vertexColors: true, shadowSide: DoubleSide },
  });
  addWallTiles(tiles);
  return tiles;
}

const HOUSE = { x0: HALL.left, x1: HALL.right, back: HALL.back, front: 0 } as const;
/** 擋光的只到屋頂板，不算女兒牆：屋頂上才算得出光。 */
export const REST_STOP_SOLIDS: readonly BuildingBlock[] = [{ ...HOUSE, top: HALL.deck }];

/** 照在走道與停車場上的光：販賣機的白、玻璃裡的暖、洗手間的白，雨庇底下的嵌燈往下照。 */
export const REST_STOP_LIGHTS: readonly LightPanel[] = [
  { at: [-32.5, 4.4, 2.95], facing: 180, size: [32.4, 5], color: 0xe4f0ff, strength: 3 },
  { at: [(BAYS.hall[0] + BAYS.door[1]) / 2, 6.2, 0.4], facing: 180, size: [BAYS.door[1] - BAYS.hall[0], 9.2], color: 0xffe0b0, strength: 4 },
  { at: [(BAYS.shop[0] + BAYS.shop[1]) / 2, 6.2, 0.4], facing: 180, size: [BAYS.shop[1] - BAYS.shop[0], 9.2], color: 0xfff0d8, strength: 3.4 },
  { at: [(BAYS.restroom[0] + BAYS.restroom[1]) / 2, 5.5, 0.4], facing: 180, size: [20, 8], color: 0xf0f8ff, strength: 2.6 },
  { at: [(CANOPY.left + CANOPY.right) / 2, 12.9, 5.4], facing: 'down', size: [142, 6], color: 0xfff4e4, strength: 8 },
  // 雨庇的底面把光反射回牆上：磁磚、販賣機的門與玻璃的框才看得清楚。
  { at: [(CANOPY.left + CANOPY.right) / 2, 10.4, 9.2], facing: 0, size: [142, 5], color: 0xfffaf2, strength: 9 },
  // 前緣的光條往上也漏一點：深色的飾板才看得出一片一片的縫。
  { at: [(CANOPY.left + CANOPY.right) / 2, 14.5, 9.9], facing: 'up', size: [142, 0.5], color: 0xeef6ff, strength: 4 },
  ...ROOF_LAMPS.map(([x, y, z]) => ({ at: [x, y, z] as const, facing: 'down' as const, size: [1, 0.6] as const, color: 0xffe2b0, strength: 1.1 })),
];

export function createRestStop(options: BuildingOptions): Group {
  const build = createBuild(options);
  restStopShell(build);
  restStopVending(build);
  restStopFront(build);
  restStopInside(build);
  const { left, right, low, high, front } = CANOPY;
  const house = assembleBuilding('restStop', build.parts, {
    ...options,
    blocks: [{ ...HOUSE, top: HALL.top }, { x0: left, x1: right, front, back: 0, base: low, top: high }, MACHINE_ROW],
  });
  return clearGlass(resurface(house, 'brick', whiteTiles()), options.detail).add(...createSigns('restStop', build.faces, options));
}
