// 5-6 窄巷兩側（towerWest.ts、towerEast.ts）：把一整排房子合成網格，換上噴塗的灰泥、小磚與淡的玻璃，貼上招牌。
import { DoubleSide, MathUtils, Mesh, MeshPhysicalMaterial, Vector3, type Group, type MeshStandardMaterial } from 'three';
import { ftToM } from '../core/units';
import { extend, PATTERNS, replaceOnce } from '../materials/shaderPatch';
import { createScenerySurface } from '../materials/surfaceMaterial';
import { createSigns } from './japanSigns';
import type { Shop } from './riverShopsKit';
import { assembleBuilding, resurface, type BuildingBlock, type BuildingOptions, type Cover } from './storefrontKit';

/** 店裡要看得清楚：倒影比一般的店面淡（與 riverShops.ts 相同）。low 只映得到天空，再淡一點。 */
const GLASS = {
  low: { ior: 1.6, specularIntensity: 0.45, roughness: 0.1, opacity: 0.12 },
  high: { ior: 2.4, specularIntensity: 1, roughness: 0.06, opacity: 0.28 },
} as const;

/** 玻璃的法線：樓上的微微仰著，映著天空；一樓的下緣往下傾，映的是暗的馬路，店裡才看得清楚，越往上映到越多天空。 */
function clearGlass(row: Group, detail: BuildingOptions['detail']): void {
  const glass = row.getObjectByName(`${row.name}:glass`);
  if (glass instanceof Mesh && glass.material instanceof MeshPhysicalMaterial) {
    glass.material.setValues(GLASS[detail]);
    const [positions, normals] = [glass.geometry.getAttribute('position'), glass.geometry.getAttribute('normal')];
    for (let index = 0; index < normals.count; index += 1) {
      const high = positions.getY(index) / ftToM(1);
      const lean = high > 10.5 ? 0.12 : MathUtils.mapLinear(Math.min(8, Math.max(2, high)), 2, 8, -0.3, 0.06);
      normals.setXYZ(index, ...new Vector3(normals.getX(index), lean, normals.getZ(index)).normalize().toArray());
    }
  }
}

/** 噴塗的灰泥：細細的顆粒。老房子的牆離車只有一公尺，一般灰泥的大裂縫看起來會像土牆；裂紋與水痕一條一條另外畫。 */
const sprayed = (): MeshStandardMaterial =>
  Object.assign(
    createScenerySurface('pavement', {
      color: 0xffffff, tileM: 0.9, normalScale: 0.24, roughness: 0.94, overlayTint: 0.9, overlays: { dirt: 0.42, streaks: 0.5, oil: 0, tireMarks: 0 },
      parameters: { vertexColors: true },
    }),
    { shadowSide: DoubleSide },
  );

/** 花崗石、洗石子、砂地：同樣的顆粒，粗一點。內建的水泥有一格一格的板縫，畫在石柱與砂地上不對。 */
function granite(): MeshStandardMaterial {
  const material = createScenerySurface('pavement', {
    color: 0xffffff, tileM: 0.62, normalScale: 0.5, roughness: 0.92, overlayTint: 0.8, overlays: { dirt: 0.5, streaks: 0.35, oil: 0, tireMarks: 0 },
    parameters: { vertexColors: true },
  });
  extend(material, 'laneRoofs', (shader) => {
    // 屋頂從空中看是一大片：紋路放大五倍，才不會排成一格一格的點。
    shader.fragmentShader = replaceOnce(shader.fragmentShader, 'vec3 sQ = sP * uSurfParams.x;', 'vec3 sQ = sP * uSurfParams.x * ( sN.y > 0.7 && sP.y > 4.0 ? 0.19 : 1.0 );');
  });
  return Object.assign(material, { shadowSide: DoubleSide });
}

/** 外牆的小磚，接在法線算好之後；小於一個像素的縫只是變淡，遠了每一塊的深淺就平均掉。 */
const TILES = /* glsl */ `
vec3 tileN = abs( ( vec4( normal, 0.0 ) * viewMatrix ).xyz );
vec2 tileAt = tileN.x > tileN.z ? vSurfPos.zy : vSurfPos.xy;
vec2 tileWide = fwidth( tileAt );
if ( tileN.y < 0.6 ) {
  // 紅磚色的是二丁掛（227 × 60 公釐），其他是 95 × 45；縫寬 5 公釐，一排錯開半塊。
  vec2 size = vColor.r > 3.0 * vColor.g ? vec2( 0.232, 0.066 ) : vec2( 0.1, 0.05 );
  vec2 grid = tileAt / size;
  grid.x += 0.5 * mod( floor( grid.y ), 2.0 );
  vec2 from = fract( grid ) * size;
  float joint = max( cover( from.x, 0.0, 0.005, tileWide.x ), cover( from.y, 0.0, 0.005, tileWide.y ) );
  float seen = 1.0 - smoothstep( 0.35, 1.0, max( tileWide.x / size.x, tileWide.y / size.y ) );
  vec2 one = floor( grid );
  diffuseColor.rgb *= 1.0 + seen * ( 0.26 * hash( one ) - 0.13 );
  diffuseColor.rgb = mix( diffuseColor.rgb, 0.45 * diffuseColor.rgb + vec3( 0.1, 0.098, 0.092 ), joint );
  roughnessFactor = mix( roughnessFactor, 1.0, joint );
  // 貼磚的人手：每一塊歪一點點，釉面的反光就不會整片一樣。
  normal = normalize( normal + seen * 0.06 * ( vec3( hash( one + 3.1 ), hash( one + 7.7 ), hash( one + 11.3 ) ) - 0.5 ) );
}
`;
/** 貼小磚的牆：磚與縫畫在著色器裡。 */
function wallTiles(): MeshStandardMaterial {
  const material = createScenerySurface('pavement', {
    color: 0xffffff, tileM: 1.3, normalScale: 0.08, roughness: 0.4, overlayTint: 0.9, overlays: { dirt: 0.4, streaks: 0.5, oil: 0, tireMarks: 0 },
    parameters: { vertexColors: true },
  });
  extend(material, 'laneTiles', (shader) => {
    shader.fragmentShader = replaceOnce(
      replaceOnce(shader.fragmentShader, 'void main() {', `${PATTERNS}\nvoid main() {`), '#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${TILES}`,
    );
  });
  return Object.assign(material, { shadowSide: DoubleSide });
}

/** 風管、水管、室外機的鐵皮：乾淨的烤漆，只有雨痕。內建的塗裝鋼有七公分大的掉漆，貼在小東西上像豹紋。 */
const sheetMetal = (): MeshStandardMaterial =>
  Object.assign(
    createScenerySurface('plastic', {
      color: 0xffffff, tileM: 0.5, normalScale: 0.15, roughness: 0.5, metalness: 0.2, overlayTint: 1, overlays: { dirt: 0.4, streaks: 0.6, oil: 0, tireMarks: 0 },
      parameters: { vertexColors: true },
    }),
    { shadowSide: DoubleSide },
  );

interface Lane {
  /** 擋鏡頭的房子；雨棚底下照不到天光的地方。 */
  readonly blocks: readonly BuildingBlock[];
  readonly covers: readonly Cover[];
  /** 玉垣、鳥居、樹：不擋鏡頭，擋住車的時候整組淡掉。 */
  readonly fences?: { readonly shop: Shop; readonly blocks: readonly BuildingBlock[] };
}
/** 合成一整排。 */
export function finishLane(name: string, { parts, faces: own, options }: Shop, { blocks, covers, fences }: Lane): Group {
  const row = assembleBuilding(name, parts, { ...options, covers, blocks });
  resurface(row, 'stucco', sprayed());
  resurface(row, 'brick', wallTiles());
  resurface(row, 'stone', granite());
  resurface(row, 'metal', sheetMetal());
  clearGlass(row, options.detail);
  if (fences !== undefined) {
    const thin = assembleBuilding(name, fences.shop.parts, { ...options, blocks: fences.blocks, thin: true });
    resurface(thin, 'stone', granite());
    row.add(thin);
  }
  // 牌子與布全部在同一張大圖上。
  const faces = [...own, ...(fences?.shop.faces ?? [])];
  // 室外機是借來的零件，牌面沒有給亮度：給一個，才不會多一個網格。
  const lit = faces.map((face) => (face.cloth === true || face.glow !== undefined ? face : { ...face, glow: 0.4 }));
  return row.add(...createSigns(name, lit, options));
}
