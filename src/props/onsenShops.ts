// 5-5 雪夜溫泉街的西側：一排兩三層樓的老木屋，中間橋頭那一格退進去，是大家泡腳的足湯。
// 原點在橋的中線、店面的牆線上；正面朝 +Z（東），x 往北。單位是英尺，y = 0 是柏油。
import { DoubleSide, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, NormalBlending, type Group } from 'three';
import { mToFt } from '../core/units';
import { extend, glslFloat, replaceOnce } from '../materials/shaderPatch';
import { createScenerySurface } from '../materials/surfaceMaterial';
import type { LightPanel } from '../render/lightBake';
import { ONSEN_LIT } from '../sites/onsenStreet';
import { BUNS } from './onsenBuns';
import { FAR_NORTH, FAR_SOUTH } from './onsenFar';
import { createFootbathWater, FOOTBATH } from './onsenFootbath';
import { GALLERY } from './onsenGallery';
import { GIFTS } from './onsenGift';
import { gap } from './onsenKit';
import { MILK_SHOP } from './onsenMilk';
import { SOBA } from './onsenSoba';
import type { ShowaHouse } from './showaKit';
import { showaRow } from './showaRow';
import { snowy } from './snowKit';
import { resurface, type BuildingBlock, type BuildingOptions } from './storefrontKit';

/** 由南到北。 */
const HOUSES: readonly ShowaHouse[] = [...FAR_SOUTH, BUNS, MILK_SHOP, GALLERY, SOBA, FOOTBATH, GIFTS, ...FAR_NORTH];

/** 兩間屋子中間的縫：足湯的屋頂貼著兩邊的牆，沒有縫。 */
const GAPS: ShowaHouse = {
  build: (shop) => {
    for (const [index, { blocks: [left] }] of HOUSES.entries()) {
      const right = HOUSES[index + 1]?.blocks[0];
      if (left !== undefined && right !== undefined && right.x0 - left.x1 > 0.3) {
        gap(shop, [left.x1, right.x0], Math.min(left.top, right.top) - 3);
      }
    }
  },
  blocks: [],
  lights: [],
  solids: [],
};
const ROW: readonly ShowaHouse[] = [...HOUSES, GAPS];

export const ONSEN_SHOPS_LIGHTS: readonly LightPanel[] = ROW.flatMap(({ lights }) => lights);
export const ONSEN_SHOPS_SOLIDS: readonly BuildingBlock[] = ROW.flatMap(({ solids }) => solids);

/** 漆喰：抹得很平的石灰牆，只有淡淡的起伏；套件的灰泥是噴出來的粗面。 */
const createPlaster = () =>
  createScenerySurface('plaster', {
    color: 0xffffff, normalScale: 0.22, tileM: 3.4, overlays: { dirt: 0.55, streaks: 0.5 }, parameters: { vertexColors: true, shadowSide: DoubleSide },
  });

/** 木頭的紋路照世界座標畫，這一排轉了 90 度：平放的板子（椅面、簷底）的紋路改成順著街。 */
function alongStreet(material: MeshStandardMaterial): void {
  extend(material, 'onsenWood', (shader) => {
    const turned = replaceOnce(shader.fragmentShader, 'vec3 sP = vSurfPos;', `vec3 sP = vSurfPos;
  bool sFlat = abs( vTilt.y ) < 0.01 && abs( sN.y ) > 0.7;
  sP = sFlat ? sP.zxx : sP;`);
    shader.fragmentShader = replaceOnce(turned, 'vec3 sBase =', 'sG = sFlat ? sG.zyx : sG;\nvec3 sBase =');
  });
}

/** 烘的燈光算到這裡為止（自己的 x 是關卡的 −z），最後 15 ft 淡掉。 */
const [BAKED_SOUTH, BAKED_NORTH] = [-ONSEN_LIT[3], -ONSEN_LIT[1]] as const;
/** 再過去的店：庇下的一排小燈照著自己的門面，樓上的窗映在雪上；屋頂的後面沒有光。 */
const BEYOND = /* glsl */ `
#include <emissivemap_fragment>
float shopBeyond = 1.0 - smoothstep( 0.0, 15.0, min( vShop.x - ${glslFloat(BAKED_SOUTH)}, ${glslFloat(BAKED_NORTH)} - vShop.x ) );
float shopLamp = 0.07 + 0.24 * exp( - 0.06 * pow( vShop.y - 9.5, 2.0 ) ) * ( 1.0 - clamp( 1.6 * vShopFace.y, 0.0, 1.0 ) ) + 0.12 * exp( - 0.016 * pow( vShop.y - 18.0, 2.0 ) );
totalEmissiveRadiance += diffuseColor.rgb * vec3( 1.0, 0.6, 0.29 ) * ( shopBeyond * shopLamp * ( 0.5 + 0.5 * max( vShopFace.z, 0.0 ) ) * smoothstep( -3.0, 0.0, vShop.z ) );
`;

function lightBeyond(material: MeshStandardMaterial): void {
  const declared = 'varying vec3 vShop;\nvarying vec3 vShopFace;\nvoid main() {';
  extend(material, 'onsenBeyond', (shader) => {
    shader.vertexShader = replaceOnce(
      replaceOnce(shader.vertexShader, 'void main() {', declared), '#include <project_vertex>',
      `#include <project_vertex>\nvShop = position * ${glslFloat(mToFt(1))};\nvShopFace = normal;`,
    );
    shader.fragmentShader = replaceOnce(replaceOnce(shader.fragmentShader, 'void main() {', declared), '#include <emissivemap_fragment>', BEYOND);
  });
}

export function createOnsenShops(options: BuildingOptions): Group {
  const group = resurface(snowy(showaRow('onsenShops', ROW, [], 0x5501, options), options.detail), 'stucco', createPlaster());
  for (const mesh of group.children) {
    if (options.detail === 'low' && mesh instanceof Mesh && mesh.material instanceof MeshPhysicalMaterial) {
      // low 沒有後製，調色在材質裡做：玻璃的黑被調成夜的藍，整片加上去，黃的窗會變白、暗的木頭會變紫。
      mesh.material.setValues({ blending: NormalBlending, opacity: 0.1 });
    }
    if (mesh instanceof Mesh && mesh.material instanceof MeshStandardMaterial && !mesh.material.transparent) {
      if (mesh.name.endsWith(':wood')) {
        alongStreet(mesh.material);
      }
      if (options.lampsLit) {
        lightBeyond(mesh.material);
      }
    }
  }
  return group.add(createFootbathWater('onsenShops', options.detail));
}
