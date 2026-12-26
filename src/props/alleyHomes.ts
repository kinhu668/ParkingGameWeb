// 1-5 後巷的東側：木圍籬、鄰居的車庫、自己家開著門的車庫、房子。用關卡的座標（英尺），y = 0 是柏油。
import { Group, InstancedMesh, Matrix4 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ftToM } from '../core/units';
import { createScenerySurface } from '../materials/surfaceMaterial';
import type { LightPanel } from '../render/lightBake';
import { glowing } from './interiorKit';
import { occluderBox, registerOccluders } from './occluders';
import { block } from './partShapes';
import { assembleBuilding, createParts, type BuildingBlock, type BuildingOptions } from './storefrontKit';

/** 圍籬：沿著 x 或 z 的一段（x0, 後, x1, 前），院子在 yard 那一側。 */
const FENCES = [
  [10, 70, 10.5, 92, 'e'],
  [10, 70, 17, 70.5, 's'],
  [10, 47.5, 17, 48, 'n'],
  [10, 40, 10.5, 48, 'e'],
  [10, 40, 26, 40.5, 's'],
  [26, 24, 26.5, 40, 'e'],
  [10, 23.5, 26, 24, 'n'],
  [10, -6, 10.5, 24, 'e'],
  [10, -6, 17, -5.5, 's'],
  [10, -28.5, 17, -28, 'n'],
  [10, -48, 10.5, -28, 'e'],
  [10, -48, 17, -47.5, 's'],
  [10, -70.5, 17, -70, 'n'],
  [10, -100, 10.5, -70, 'e'],
] as const;
const FENCE_TOP = 6;
/** 對鏡頭來說圍籬往院子那一側厚 2 ft（太薄的東西不擋鏡頭：cameraBlockers.ts）、高 9 ft（從上面越過去的時候，看得到整台車）。 */
const FENCE_BLOCKS: readonly BuildingBlock[] = FENCES.map(([x0, back, x1, front, yard]) => ({
  x0,
  x1: yard === 'e' ? x0 + 2 : x1,
  back: yard === 'n' ? front - 2 : back,
  front: yard === 's' ? back + 2 : front,
  top: 9,
}));

const HOUSES: readonly BuildingBlock[] = [
  { x0: 17, x1: 40, back: 48, front: 70, top: 11 },
  { x0: 17, x1: 40, back: -70, front: -48, top: 11 },
  { x0: 54, x1: 110, back: 52, front: 86, top: 14 },
  { x0: 60, x1: 110, back: -40, front: -7, top: 23 },
  { x0: 58, x1: 110, back: 7, front: 40, top: 14 },
  { x0: 58, x1: 110, back: -100, front: -52, top: 14 },
];

/** 自己家的車庫：四面牆，門那一面只有兩邊的短牆（對鏡頭來說往裡面多厚 3 ft，理由同圍籬）。 */
const JAMBS: readonly BuildingBlock[] = [
  { x0: 17, x1: 17.5, back: -9, front: -6, top: 9 },
  { x0: 17, x1: 17.5, back: -28, front: -25, top: 9 },
];
const GARAGE: readonly BuildingBlock[] = [
  { x0: 17.5, x1: 40, back: -6.5, front: -6, top: 9 },
  { x0: 17.5, x1: 40, back: -28, front: -27.5, top: 9 },
  { x0: 39.5, x1: 40, back: -27.5, front: -6.5, top: 9 },
];
const ROOF: readonly BuildingBlock[] = [
  { x0: 17, x1: 17.5, back: -25, front: -9, base: 7, top: 9 },
  { x0: 16, x1: 41, back: -29, front: -5, base: 9, top: 9.6 },
  { x0: 16, x1: 41, back: -23, front: -11, base: 9.6, top: 12.4 },
];

/** 木頭的電線桿，34 ft 高；燈臂伸到巷子上面，燈頭在桿子以西 LAMP_REACH、離地 LAMP_Y。 */
const POLES = [
  { x: 11.4, z: 46 },
  { x: 11.4, z: -46 },
] as const;
const [LAMP_REACH, LAMP_Y] = [7.9, 25];

/** 擋光的盒子：與畫出來的圍籬、牆、屋頂一樣大。 */
export const ALLEY_HOMES_SOLIDS: readonly BuildingBlock[] = [
  ...FENCES.map(([x0, back, x1, front]) => ({ x0, x1, back, front, top: FENCE_TOP })),
  ...HOUSES,
  ...JAMBS,
  ...GARAGE,
  ...ROOF,
];
/** 自己家的車庫裡面：牆只有半英尺厚，光要分開算。 */
export const HOME_GARAGE_ROOM: BuildingBlock = { x0: 17.5, x1: 39.5, back: -27.5, front: -6.5, top: 9 };
/** 燈具在這些位置。 */
export const ALLEY_HOMES_LIGHTS: readonly LightPanel[] = [
  // 電線桿上的路燈。
  ...POLES.map(({ x, z }): LightPanel => ({ at: [x - LAMP_REACH, LAMP_Y, z], facing: 'down', size: [2, 1], color: 0xffb066, strength: 8 })),
  // 自己家的車庫：兩組 4 ft 的日光燈，在兩台車中間的正上方；門的兩邊各一盞壁燈。
  { at: [24, 8.7, -17], facing: 'down', size: [4, 1], color: 0xffedd2, strength: 1.6, focus: 0.5 },
  { at: [33, 8.7, -17], facing: 'down', size: [4, 1], color: 0xffedd2, strength: 1.6, focus: 0.5 },
  { at: [16.4, 6.6, -7.5], facing: 'all', size: [0.5, 0.5], color: 0xffc27a, strength: 0.16 },
  { at: [16.4, 6.6, -26.5], facing: 'all', size: [0.5, 0.5], color: 0xffc27a, strength: 0.16 },
  // 南邊鄰居車庫旁的壁燈。
  { at: [16.4, 6.6, 68.5], facing: 'all', size: [0.5, 0.5], color: 0xffc27a, strength: 0.16 },
];

const solid = ({ x0, x1, front, back, base = 0, top }: BuildingBlock, color: number) => block(x0, x1, base, top, back, front, color);

/** 電線桿一根一個實例：擋在鏡頭與車之間的那一根自己淡掉。 */
function createPoles(): Group {
  const poles = new InstancedMesh(
    mergeGeometries([
      block(-0.5, 0.5, 0, 34, -0.5, 0.5, 0x4a3b2c),
      block(-4, 4, 29.4, 29.8, -0.2, 0.2, 0x4a3b2c),
      block(-LAMP_REACH - 1, 0, LAMP_Y + 0.2, LAMP_Y + 0.5, -0.2, 0.2, 0x6a6a66),
    ]).scale(ftToM(1), ftToM(1), ftToM(1)),
    createScenerySurface('mulch', { color: 0xffffff, parameters: { vertexColors: true } }),
    POLES.length,
  );
  poles.name = 'alleyPoles';
  poles.castShadow = true;
  poles.receiveShadow = true;
  POLES.forEach(({ x, z }, index) => {
    poles.setMatrixAt(index, new Matrix4().makeTranslation(ftToM(x), 0, ftToM(z)));
  });
  const group = new Group();
  group.add(poles);
  registerOccluders(
    group,
    POLES.map(({ x, z }, index) => ({
      boxes: [occluderBox({ x: ftToM(x), y: ftToM(17), z: ftToM(z) }, { x: ftToM(1), y: ftToM(34), z: ftToM(1) })],
      parts: [{ mesh: poles, index }],
      passable: true,
    })),
  );
  return group;
}

export function createAlleyHomes(options: BuildingOptions): Group {
  const parts = createParts();
  parts.matte.push(...FENCES.map(([x0, back, x1, front]) => solid({ x0, back, x1, front, top: FENCE_TOP }, 0x7a5a3c)));
  parts.stucco.push(...HOUSES.map((house) => solid(house, 0xb9ad98)), ...[...JAMBS, ...GARAGE].map((wall) => solid(wall, 0xc9c0ae)));
  parts.stone.push(block(17.5, 39.5, -0.1, 0.04, -27.5, -6.5, 0xb0aca4));
  parts.inside.push(...[-7.5, -26.5, 68.5].map((z) => glowing(block(16.2, 16.6, 6.2, 7, z - 0.2, z + 0.2, 0xffffff), [2, 1.6, 1.1])));
  parts.metal.push(block(38.3, 39.5, 0, 6.5, -17.5, -9, 0x8a8f92));
  const roof = createParts();
  roof.matte.push(...ROOF.map((piece) => solid(piece, 0x54504a)));
  roof.inside.push(...[24, 33].map((x) => glowing(block(x - 2, x + 2, 8.8, 8.95, -17.5, -16.5, 0xffffff), [6, 5.4, 4.4])));
  parts.inside.push(...POLES.map(({ x, z }) => glowing(block(x - LAMP_REACH - 1, x - LAMP_REACH + 1, LAMP_Y, LAMP_Y + 0.2, z - 0.5, z + 0.5, 0xffffff), [8, 5.5, 3.2])));
  const group = new Group();
  group.add(
    createPoles(),
    assembleBuilding('alleyHomes', parts, {
      ...options,
      blocks: [...FENCE_BLOCKS, ...HOUSES, ...JAMBS.map((jamb) => ({ ...jamb, x1: 20.5 })), ...GARAGE],
    }),
    assembleBuilding('homeRoof', roof, { ...options, blocks: ROOF, roof: true }),
  );
  return group;
}
