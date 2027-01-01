// 5-7 停車場上的東西：八根燈桿、牌子（restLotPosts.ts）與半夜來看車的人（restLotPeople.ts）。
// 原點是關卡的原點，y = 0 是柏油的頂面。單位是英尺。
import { DoubleSide, Group, type MeshStandardMaterial } from 'three';
import { createScenerySurface } from '../materials/surfaceMaterial';
import type { LightPanel } from '../render/lightBake';
import { createInteriorMaterial } from './interiorKit';
import { createSigns } from './japanSigns';
import { createBuild, type Build } from './neonKit';
import { HERO_BLOCK, lotCrowd, lotHero } from './restLotPeople';
import { addMasts, lotSigns, MAST_LIGHTS, SIGN_BLOCKS } from './restLotPosts';
import { assembleBuilding, resurface, type BuildingBlock, type BuildingOptions } from './storefrontKit';

/** 整個停車場只靠這八盞燈照亮：強度跟這一關的亮度一起調好的。 */
export const REST_LOT_LIGHTS: readonly LightPanel[] = MAST_LIGHTS.map((at) => ({ at, facing: 'down', size: [5.25, 5.25], color: 0xe6f0ff, strength: 34, focus: 0.7 }));

/** 衣服背後的圖與手機的畫面都很小，貼圖不必像招牌那麼大。 */
const PRINT_PX = 512;

const parameters = { vertexColors: true, shadowSide: DoubleSide };
/** 熱浸鍍鋅的鋼：灰灰的、有一點花紋。 */
const galvanised = (): MeshStandardMaterial => createScenerySurface('galvanized', { color: 0xffffff, roughness: 0.52, metalness: 0.3, overlayTint: 0.35, parameters });

export function createRestLot(options: BuildingOptions): Group {
  const lot = new Group();
  lot.name = 'restLot';
  addMasts(lot, lot.name, options.detail, options.lampsLit, {
    stone: createScenerySurface('concrete', { color: 0xffffff, overlays: { tireMarks: 0, oil: 0 }, parameters }),
    steel: galvanised(),
    lens: createInteriorMaterial(options.detail),
  });
  /** 牌面、衣服上的字放進同一個群組：thin 的群組擋住鏡頭時是整組一起淡。 */
  const add = ({ parts, faces }: Build, how: { readonly blocks: readonly BuildingBlock[]; readonly thin?: boolean }, side?: number): Group => {
    const group = assembleBuilding(lot.name, parts, { ...options, ...how });
    createSigns(lot.name, faces, options, side).forEach((mesh) => group.add(mesh));
    lot.add(group);
    return group;
  };
  const signs = createBuild(options);
  lotSigns(signs);
  resurface(add(signs, { blocks: SIGN_BLOCKS, thin: true }), 'metal', galvanised());
  add(lotCrowd(options), { blocks: [] }, PRINT_PX);
  add(lotHero(options), { blocks: [HERO_BLOCK], thin: true }, PRINT_PX);
  return lot;
}
