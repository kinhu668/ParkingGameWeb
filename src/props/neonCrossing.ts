// 5-4 下雨的東京夜街，丁字路口的對面：高架鐵路底下的一排小店、停著的通勤電車、後面掛著大螢幕的大樓，路口的紅綠燈，
// 與街道的幾頭。自己的座標就是關卡的座標（y = 0 是路面）。最近的地方離車也有一百多英尺。
import type { Group } from 'three';
import type { LightPanel } from '../render/lightBake';
import { createSigns } from './japanSigns';
import { AVENUE_SOUTH, streetEnds } from './neonCrossingEnds';
import { selfLit } from './neonCrossingGlow';
import { COLUMNS, FRONT, shops } from './neonCrossingShops';
import { POSTS, SIGNAL_LIGHTS, signals } from './neonCrossingSignals';
import { TOWERS, towers } from './neonCrossingTowers';
import { viaduct } from './neonCrossingViaduct';
import { createBuild } from './neonKit';
import { addParts, assembleBuilding, dimGlassAtNight, type BuildingBlock, type BuildingOptions } from './storefrontKit';

export const NEON_CROSSING_LIGHTS: readonly LightPanel[] = SIGNAL_LIGHTS;
/** 沒有東西擋在燈光算得到的範圍裡。 */
export const NEON_CROSSING_SOLIDS: readonly BuildingBlock[] = [];

export function createNeonCrossing(options: BuildingOptions): Group {
  const [build, near, far] = [createBuild(options), createBuild(options), createBuild(options)];
  for (const piece of [shops, viaduct, towers, streetEnds]) {
    piece(build);
  }
  signals(near, far);
  selfLit(build.parts, options.lampsLit);
  selfLit(far.parts, options.lampsLit);
  addParts(near.parts, far.parts, (piece) => piece);

  const blocks: readonly BuildingBlock[] = [
    { x0: COLUMNS[0] ?? 0, x1: COLUMNS.at(-1) ?? 0, front: FRONT, back: -186, top: 24 },
    ...TOWERS.map(([x0, x1, front, back, base, top]) => ({ x0, x1, front, back, base, top })),
    ...AVENUE_SOUTH,
  ];
  const posts = POSTS.map(([x, z, top]): BuildingBlock => ({ x0: x - 0.5, x1: x + 0.5, front: z + 0.5, back: z - 0.5, top }));
  const group = assembleBuilding('neonCrossing', build.parts, { ...options, blocks });
  group.add(
    assembleBuilding('neonCrossingPosts', near.parts, { ...options, blocks: posts, thin: true }),
    ...createSigns('neonCrossing', [...build.faces, ...near.faces, ...far.faces], options),
  );
  return dimGlassAtNight(group, options);
}
