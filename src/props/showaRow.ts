// 5-3 昭和商店街：把一間一間的店（showaKit.ts 的 ShowaHouse）與圍籬合併成一個模型，加上招牌與舊木頭的材質。
import { Mesh, type BufferGeometry, type Group, type MeshStandardMaterial } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createRng } from '../core/rng';
import { ftToM } from '../core/units';
import { extend, PATTERNS, replaceOnce } from '../materials/shaderPatch';
import { assembleAlley } from './alleyKit';
import { createWoodMaterial } from './backyardHouses';
import { createSigns, type SignFace } from './japanSigns';
import { createShowaParts, lighter, type ShowaFence, type ShowaHouse, type ShowaParts } from './showaKit';
import { createKawara } from './showaRoofKit';
import { dimGlassAtNight, type BuildingOptions } from './storefrontKit';

/** 曬了幾十年、沒有上漆的木板：深色的木紋、一塊一塊曬成灰的；漆剝落的斑點只剩一點點。sP 沿著木紋的是 x（與 z）。 */
const OLD_WOOD = /* glsl */ `
float wLong = sP.x + sP.z;
float wFine = 1.0 - smoothstep( 0.4, 1.2, 40.0 * fwidth( sP.y ) );
diffuseColor.rgb *= 0.66 + 0.4 * mix( 0.5, noise( vec2( wLong * 0.8, sP.y * 40.0 ) ), wFine ) + 0.3 * noise( vec2( wLong * 0.45, sP.y * 7.0 ) + 11.0 );
float wGrey = 0.5 * smoothstep( 0.4, 0.8, noise( vec2( wLong * 0.6, sP.y * 1.7 ) + 5.0 ) );
diffuseColor.rgb = mix( diffuseColor.rgb, dot( diffuseColor.rgb, vec3( 0.36 ) ) * vec3( 1.1, 1.0, 0.9 ), wGrey );
vec3 sBase =`;

function createOldWood(): MeshStandardMaterial {
  const material = createWoodMaterial();
  extend(material, 'showaWood', (shader) => {
    const faded = replaceOnce(shader.fragmentShader, 'sC.rgb * uSurfOverTint', 'sC.rgb * 0.3');
    shader.fragmentShader = replaceOnce(replaceOnce(faded, '#include <common>', `#include <common>\n${PATTERNS}`), 'vec3 sBase =', OLD_WOOD);
  });
  return material;
}

/**
 * 把一排房子合併成一個模型。每一間有自己的亂數，改了一間，別間的木頭顏色不會跟著變。
 * @param fences 圍籬：不擋鏡頭，擋住車（視線穿過它的 blocks）的時候整組淡掉；裡面不要有玻璃、水痕與瓦。
 *   釘在上面的牌子用 always（自己發光，照著它的燈畫在牌面上），才會跟著一起淡掉。
 */
export function showaRow(name: string, row: readonly ShowaHouse[], fences: readonly ShowaFence[], seed: number, options: BuildingOptions): Group {
  const low = options.detail === 'low';
  const faces: SignFace[] = [];
  const raise = (pieces: readonly ShowaFence[], from: number): ShowaParts => {
    const parts = createShowaParts();
    pieces.forEach(({ build }, index) => build({ parts, faces, options, low, rng: createRng(from + index * 97) }));
    if (low) {
      Object.values(parts).forEach((pieces: BufferGeometry[]) => pieces.forEach(lighter));
    }
    // 布、塑膠與烤漆的東西合用一個網格。
    parts.trim.push(...parts.matte.splice(0));
    return parts;
  };
  const parts = raise(row, seed);
  const group = dimGlassAtNight(assembleAlley(name, parts, { ...options, blocks: row.flatMap(({ blocks }) => blocks) }), options);
  if (parts.kawara.length > 0) {
    const scale = ftToM(1);
    const roofs = new Mesh(mergeGeometries(parts.kawara).scale(scale, scale, scale), createKawara());
    roofs.name = `${name}:kawara`;
    [roofs.castShadow, roofs.receiveShadow] = [true, true];
    group.add(roofs);
  }
  const fence = assembleAlley(`${name}:fence`, raise(fences, seed + 7919), { ...options, blocks: fences.flatMap(({ blocks }) => blocks), thin: true });
  group.add(fence);
  // 圍籬淡掉的時候藏的是它的材質：木頭的材質一個網格一份，不能共用。
  group.traverse((object) => {
    if (object instanceof Mesh && object.name.endsWith(':wood')) {
      object.material = createOldWood();
    }
  });
  for (const sign of createSigns(name, faces, options)) {
    (sign.name === `${name}:screens` ? fence : group).add(sign);
  }
  return group;
}
