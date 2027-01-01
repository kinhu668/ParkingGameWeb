// 5-6 小巷外面的城市：兩排老店後面六棟一九七〇到兩千年代的大樓，與巷子兩頭各一條大馬路、對面的一排樓。
// 車開得到的地方只看得到屋頂上面的半截，與巷子盡頭的一條縫；整條街的樣子從開場的空中鏡頭才看得到。
// 原點是關卡的原點，y = 0 是路面。位置照圖用公尺寫（docs/web-japan-2-plan.md §4）。
import { Group, Mesh, type BufferGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mToFt } from '../core/units';
import { createFacadeMaterial } from '../materials/facade';
import { createSigns } from './japanSigns';
import { createBuild } from './neonKit';
import { assembleBuilding, type BuildingOptions } from './storefrontKit';
import { crossStreet, NORTH, SOUTH, yard } from './towerSkylineStreets';
import { raise, type Tower } from './towerSkylineWalls';

const NAME = 'towerSkyline';

/** 房子後面的六棟：每一棟至少兩種牆。 */
const BEHIND: readonly Tower[] = [
  // 停車塔後面的辦公大樓：灰白的磚、帶狀窗。
  {
    at: [-26, -8, -16, -1], top: 34, color: 0xa9b1b4, tank: true, units: 4,
    south: [[3.4, 'stairs'], [0, 'ribbon']], east: [[0, 'punched'], [3.4, 'stairs']], north: [[0, 'ribbon'], [3.4, 'stairs']], west: [[0, 'punched']],
  },
  // 神社空地上面看得到的公寓：米色的磚，南面一整排陽台。
  {
    at: [-24, -8, 2, 19], top: 26, color: 0xc2b39c, tank: true, stair: 5,
    south: [[0, 'balcony']], east: [[0, 'stairs'], [6.8, 'blank', 0.9]], north: [[0, 'gallery'], [3.4, 'stairs']], west: [[0, 'stairs']],
  },
  // 最高的一棟。
  {
    at: [-40, -12, -44, -20], top: 46, color: 0x8d9aa4, units: 5,
    south: [[6, 'blank'], [0, 'piers']], east: [[0, 'piers'], [5, 'stairs', 0.88]], north: [[0, 'piers'], [6, 'blank']], west: [[0, 'punched']],
  },
  {
    at: [-34, -10, 24, 46], top: 38, color: 0xb7b0a4, tank: true,
    south: [[0, 'rail']], east: [[0, 'rail'], [3.6, 'stairs', 0.85]], north: [[3.6, 'stairs'], [0, 'gallery']], west: [[0, 'stairs']],
  },
  {
    at: [30, 52, -40, -14], top: 40, color: 0xa3adb4, units: 4,
    south: [[0, 'punched'], [4.6, 'blank']], east: [[0, 'punched']], north: [[4.6, 'stairs'], [0, 'ribbon']], west: [[4.6, 'stairs'], [0, 'ribbon']],
  },
  {
    at: [32, 54, 8, 30], top: 31, color: 0xb98f74, tank: true,
    south: [[0, 'balcony']], east: [[0, 'stairs']], north: [[0, 'gallery']], west: [[3.4, 'blank', 0.86], [0, 'stairs']],
  },
];

/** 大馬路對面的一排：由西到東，每一棟的左右、多高、顏色、朝馬路的是哪一種牆。 */
type House = readonly [x0: number, x1: number, top: number, color: number, front: Tower['south'], extra?: Pick<Tower, 'tank' | 'units'>];
const row = (houses: readonly House[], side: 'south' | 'north', back: number, front: number): Tower[] =>
  houses.map(([x0, x1, top, color, face, extra]) => {
    const rear = [[0, 'stairs']] as const;
    const [south, north] = side === 'south' ? [face, rear] : [rear, face];
    return { at: [x0, x1, back, front], top, color, east: [[0, 'blank']], west: [[0, 'blank']], south, north, shops: side, ...extra };
  });
const ACROSS: readonly Tower[] = [
  ...row([
    [-70, -52.4, 22, 0xc7bda9, [[0, 'rail']], { tank: true }], [-52, -36.6, 27, 0x9aa6ad, [[3, 'stairs'], [0, 'ribbon']]],
    [-36, -22.4, 19, 0x8f5f48, [[0, 'punched']], { tank: true }],
    [-22, -6.3, 30, 0xb9beba, [[0, 'piers']], { units: 3 }], [-5.8, 2.5, 16.5, 0x6d7478, [[0, 'ribbon']]],
    // 正對著巷子的一棟。
    [3, 24, 28.5, 0xc9c0ae, [[3.6, 'stairs', 0.84], [0, 'ribbon']], { units: 4 }],
    [24.5, 33.2, 18, 0xa3593f, [[0, 'punched']], { tank: true }], [33.6, 52, 25, 0xbfb6a6, [[0, 'balcony']], { tank: true }],
    [52.6, 66, 20.5, 0x7f8a90, [[0, 'punched']]], [66.5, 80, 29, 0xb5b0a6, [[0, 'piers']]],
  ], 'south', -89.6, NORTH.front),
  ...row([
    [-70, -48.4, 20, 0xb3aa9b, [[0, 'gallery']]], [-48, -30.4, 24, 0x93a0a8, [[0, 'ribbon']]], [-30, -14.4, 15, 0xa8785c, [[0, 'punched']]],
    [-14, 4, 22, 0xbdb5a5, [[0, 'gallery'], [3.4, 'stairs']], { tank: true }],
    [4.4, 18.5, 18.5, 0x8b9498, [[0, 'punched']]], [19, 41, 23.8, 0xb7b3a9, [[0, 'ribbon']]],
    [41.5, 60, 17, 0xa2806a, [[0, 'punched']]], [60.4, 80, 22.5, 0xb0a898, [[0, 'piers']]],
  ], 'north', SOUTH.front, 90),
];

export function createTowerSkyline(options: BuildingOptions): Group {
  const build = createBuild(options);
  const walls: BufferGeometry[] = [];
  const towers = [...BEHIND, ...ACROSS];
  towers.forEach((tower, index) => raise(build, walls, tower, index + 1));
  BEHIND.forEach(({ at }, index) => yard(build, at, index));
  crossStreet(build, NORTH);
  crossStreet(build, SOUTH);

  const group = assembleBuilding(NAME, build.parts, {
    ...options, blocks: towers.map(({ at: [x0, x1, back, front], top }) => ({ x0: mToFt(x0), x1: mToFt(x1), front: mToFt(front), back: mToFt(back), top: mToFt(top) })),
  });
  const facades = new Mesh(mergeGeometries(walls), createFacadeMaterial(options.detail));
  facades.name = `${NAME}:facades`;
  [facades.castShadow, facades.receiveShadow] = [true, true];
  return group.add(facades, ...createSigns(NAME, build.faces, options));
}
