// 4-3 停車場南邊的沙灘：沙、木棧道的邊與欄杆、瞭望台、傘與浴巾、排球網、公廁、停車場兩邊的棕櫚、兩側的沙丘，遠處的碼頭與岬角。
// 沙從木棧道的邊（z = 31.6）斜斜地下到濕沙，再過去由 sea.ts 畫。全部用關卡的英尺做，最後搬到自己的原點。
import type { Group } from 'three';
import { dunes } from './beachDunes';
import { barrel, beachCamps, volleyballNet } from './beachGear';
import { assembleBeach, createBeachParts } from './beachKit';
import { headland, pier } from './beachPier';
import { fadingTrunks, palm, type PalmPlan } from './beachPlants';
import { BOARDWALK } from './beachProfile';
import { RESTROOM, restroom } from './beachRestroom';
import { createSandMaterial, sandGeometry, sandSurface } from './beachSand';
import { lifeguardTower } from './beachTower';
import { boardwalkEdge } from './beachWalk';
import { CURB_HEIGHT_FT } from '../sites/curbPath';
import { resurface, type BuildingOptions } from './storefrontKit';

/** 瞭望台在哪裡：起點往左前方看得到，不擋中間的浪。 */
const TOWER = { x: 27, z: 63.5 } as const;
const COURT = { x: -48, z: 53 } as const;

/** 木棧道外側的一排棕櫚：高矮、彎的方向都不一樣；矮的在起點的畫面裡看得到整個樹冠。 */
const PALMS: readonly Omit<PalmPlan, 'y'>[] = [
  { x: -119, z: 36.5, height: 47, lean: [3.5, 1.2], skirt: 5 },
  { x: -76.5, z: 35.4, height: 34, lean: [2.4, -1.6], skirt: 3 },
  { x: -70.5, z: 37.2, height: 52, lean: [4.6, 1], skirt: 7 },
  { x: -31.5, z: 36.2, height: 27, lean: [2.6, 1.4], skirt: 3.4 },
  { x: 37.5, z: 35.8, height: 25, lean: [3, 1.8], skirt: 2.6 },
  { x: 43, z: 38, height: 33, lean: [4.4, 0.6], skirt: 4.6 },
  { x: 70, z: 35.6, height: 45, lean: [3.2, 2.2], skirt: 6 },
  { x: 100.5, z: 36.4, height: 50, lean: [4.8, -0.8], skirt: 5 },
  { x: 121, z: 28, height: 39, lean: [2.2, 2.6], skirt: 3.6 },
  { x: -139, z: 33, height: 41, lean: [3.8, 1.6], skirt: 4.4 },
];
/** 停車場北邊花圃裡的幾棵。中間空著：倒車出來時跟車鏡頭在那上面；三根路燈旁邊也不種。 */
const BED_PALMS: readonly Omit<PalmPlan, 'y'>[] = [
  { x: -62.6, z: -40.2, height: 45, lean: [2.4, 0.8], skirt: 2.5 },
  { x: -45, z: -33.4, height: 38, lean: [1.6, 0.9], skirt: 3.5 },
  { x: 43, z: -33.4, height: 47, lean: [3.4, 0.5], skirt: 4.5 },
  { x: 49.6, z: -33.8, height: 36, lean: [2.2, 1.1], skirt: 5.5 },
  { x: 73, z: -31, height: 42, lean: [2.8, 0.7], skirt: 6.5 },
];

export function createBeachShore(options: BuildingOptions): Group {
  const { detail } = options;
  const parts = createBeachParts();
  const ground = sandSurface(detail);
  parts.gravel.push(sandGeometry(detail));
  boardwalkEdge(parts, ground, detail);
  lifeguardTower(parts, [TOWER.x, ground(TOWER.x, TOWER.z), TOWER.z], detail);
  volleyballNet(parts, [COURT.x, COURT.z], ground, detail);
  beachCamps(parts, ground, detail);
  restroom(parts, options);
  for (const [index, [x, z, color]] of ([[-18.4, 34.6, 0x35608a], [-20.6, 35, 0x8d8a3a], [62.8, 34.4, 0x35608a], [36.6, 58.4, 0xb9a23c], [81, 6.2, 0x4a6a4d]] as const).entries()) {
    barrel(parts, [x, z], color, x > 80 ? () => 0.65 : ground, detail, 700 + index);
  }
  const planted = [...PALMS.map((plan) => ({ ...plan, y: ground(plan.x, plan.z) })), ...BED_PALMS.map((plan) => ({ ...plan, y: CURB_HEIGHT_FT }))];
  const trunks = planted.map((plan, index) => palm(parts.plants, plan, detail, 400 + index * 17));
  dunes(parts, ground, detail);
  pier(parts, detail);
  headland(parts, detail);
  const { west, east, north, south } = RESTROOM;
  const group = assembleBeach('beachShore', parts, BOARDWALK.south, {
    ...options,
    blocks: [{ x0: west, x1: east, front: south - BOARDWALK.south, back: north - BOARDWALK.south, top: 13 }],
  });
  fadingTrunks(group, trunks, BOARDWALK.south, detail);
  return resurface(group, 'gravel', createSandMaterial(detail));
}
