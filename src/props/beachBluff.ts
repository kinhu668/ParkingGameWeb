// 4-3 停車場北邊的山壁：砂岩與沖蝕溝、山腳的擋土牆、木樓梯、碼頭靠岸的橋台、冰花與灌木，上面一排房子與電線桿。
import type { BufferGeometry, Group } from 'three';
import { dress } from './beachBluffPlants';
import { createBluffMaterial } from './beachBluffRock';
import { bluffStair } from './beachBluffStair';
import { bluffTerrain } from './beachBluffTerrain';
import { createNetMaterial, downDrain, toeWall } from './beachBluffToe';
import { bluffTown } from './beachBluffTown';
import { assembleBeach, createBeachParts } from './beachKit';
import { pierEnd, underAbutment } from './beachPierEnd';
import { sandHeight } from './beachProfile';
import type { BuildingBlock, BuildingOptions } from './storefrontKit';
import { createWindowMaterial } from './windowGlass';

/** 建築的原點在關卡的哪一條線上。 */
const ORIGIN_Z = -42;

/** 擋鏡頭的方塊：一階一階照著山壁往上，每一階的高度是那裡的土最低的地方。 */
const step = (x0: number, x1: number, front: number, back: number, top: number): BuildingBlock => ({ x0, x1, front: front - ORIGIN_Z, back: back - ORIGIN_Z, top });
const BLOCKS = [
  step(-22, 150, -56, -60, 8),
  step(-28, 150, -60, -68, 11),
  step(-34, 260, -68, -76, 20),
  step(-38, 260, -76, -260, 34),
  step(-330, -150, -78, -260, 34),
];

export function createBeachBluff(options: BuildingOptions): Group {
  const { detail, lampsLit } = options;
  const parts = createBeachParts();
  const cliff = bluffTerrain(detail);
  const [land, nets, panes]: [BufferGeometry[], BufferGeometry[], BufferGeometry[]] = [[cliff.surface], [], []];
  toeWall(parts, nets, cliff, detail);
  downDrain(parts, cliff, cliff.along(-4, -42.9), detail);
  const ground = (x: number, z: number): number => Math.max(cliff.heightAt(x, z), sandHeight(x, z));
  bluffStair(parts, cliff, cliff.along(-137, -28), ground, detail);
  pierEnd(parts, ground, detail);
  bluffTown(parts, cliff, { panes, land }, detail, lampsLit);

  const inDitch = (x: number, z: number): boolean => x > -60 && x < 122 && z > -70 && cliff.heightAt(x, z) < 4.6;
  // 樓梯底下只有貼著地長的，最底下那幾階前面空著。
  const onStair = (x: number, z: number, flat: boolean): boolean => (flat ? Math.hypot(x + 142, z + 23) < 5 : Math.hypot(x + 143, z + 35) < 15);
  const free = (x: number, z: number, flat: boolean): boolean => !inDitch(x, z) && !onStair(x, z, flat);
  // 由西往東：沙灘那一面、對街、街的東邊、停車場後面、往岬角。
  const [beach, corner, street, back, lot, headland, end] = [[-420, 7], [-235, -12], [-122.1, -180], [-66.2, -260], [-66.2, -150], [130, -42.5], [262, -11]].map(([x = 0, z = 0]) => cliff.along(x, z)) as [number, number, number, number, number, number, number];
  const stretches = [[beach, corner, false], [corner, street, true], [street, back, false], [back, lot, false], [lot, headland, true], [headland, end, false]] as const;
  stretches.forEach(([from, to, near], index) => dress(parts, land, cliff, { from, to, near }, free, detail, 0x51 + index));
  // 橋台那一塊種好了再拔掉：一開始就不種的話，後面每一叢都會換位置。
  const clear = (piece: BufferGeometry): boolean => !underAbutment(piece.getAttribute('position').getX(0), piece.getAttribute('position').getZ(0));
  for (const pieces of [parts.plants, parts.leaves, land]) {
    pieces.splice(0, pieces.length, ...pieces.filter(clear));
  }
  return assembleBeach('beachBluff', parts, ORIGIN_Z, { ...options, blocks: BLOCKS }, [
    ['land', land, createBluffMaterial(detail)],
    ['pane', panes, createWindowMaterial(lampsLit)],
    ['wires', nets, createNetMaterial()],
  ]);
}
