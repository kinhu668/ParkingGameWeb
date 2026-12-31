// 櫻花的花：一段花枝的葉片（貼 blossomTexture.ts 的花）與花瓣的材質。一棵樹的樹冠是一百多段花枝沿著枝條排成的（cherryTrees.ts）。
import { BufferAttribute, BufferGeometry, DoubleSide, MeshDepthMaterial, MeshStandardMaterial, Vector3, type Material, type Mesh } from 'three';
import type { Rng } from '../core/rng';
import { AMBIENT_OCCLUSION_MATERIAL } from '../render/ambientOcclusionFlag';
import type { VehicleDetail } from '../render/quality';
import { FULL_BOUGHS, LOOSE_BOUGHS, blossomTexture } from './blossomTexture';
import { createLeafOcclusionMaterial } from './foliage';
import { lerp } from './partShapes';

/**
 * 每一片花繞著自己的小枝轉，永遠把寬的一面對著鏡頭：小枝在空間裡不動，花球不會壓成一條一條的白線，
 * 同樣的片數也蓋得比較滿。bough 是小枝的走向（xyz）與這個角離小枝多遠（w，有正負）。
 * 影子的鏡頭是平行光，朝著它的方向都一樣。
 */
const FACING = /* glsl */ `
#ifdef USE_INSTANCING
mat4 boughView = modelViewMatrix * instanceMatrix;
#else
mat4 boughView = modelViewMatrix;
#endif
vec3 boughEye = projectionMatrix[ 2 ][ 3 ] == 0.0 ? vec3( 0.0, 0.0, 1.0 ) : normalize( - ( boughView * vec4( position, 1.0 ) ).xyz );
vec3 boughSide = cross( bough.xyz, normalize( transpose( mat3( boughView ) ) * boughEye ) );
vBroad = length( boughSide );
vec3 transformed = position + boughSide / max( vBroad, 0.001 ) * bough.w * BOUGH_WIDE;
`;
/** @param wide 每一片畫幾倍寬 */
function facing(shader: { vertexShader: string; fragmentShader: string }, wide: number): void {
  shader.vertexShader = `attribute vec4 bough;\nvarying float vBroad;\n${shader.vertexShader}`.replace('#include <begin_vertex>', FACING.replace('BOUGH_WIDE', wide.toFixed(2)));
  shader.fragmentShader = `varying float vBroad;\n${shader.fragmentShader}`;
}

/**
 * 花瓣的受光。照平常的算法，背光的一面與影子裡會變成灰紫色；真的花瓣很薄，光一層一層透過去，暗處還是粉白的。
 * - 光繞過去：側面也照得到一半以上。
 * - 陽光的黃收掉一大半：花要是白裡透粉，不是奶油色。
 * - 不管有沒有影子都有一點透進來的光（GLOW），迎著太陽看時更亮。
 * - 影子裡的光要穿過好幾層花瓣：貼圖上暗的縫（petalDeep）更暗，花球才一球一球分得出來，不是一片平的粉紅。
 * - 沒有反光。
 */
const PETAL_LIGHT = /* glsl */ `
#include <lights_physical_pars_fragment>
#undef RE_Direct
#undef RE_IndirectDiffuse
#undef RE_IndirectSpecular
vec3 petalSun( const in vec3 color ) {
  return mix( color, vec3( dot( color, vec3( 0.3, 0.5, 0.2 ) ) ), 0.72 );
}
vec3 petalDeep( const in vec3 color ) {
  return color * mix( vec3( 1.0 ), mix( color.ggg, color, 0.4 ), 0.75 );
}
void RE_Direct_Petals( const in IncidentLight light, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir,
  const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
  float front = saturate( ( dot( geometryNormal, light.direction ) + 0.55 ) / 1.55 );
  reflectedLight.directDiffuse += petalSun( light.color ) * material.diffuseColor * RECIPROCAL_PI * front * 0.74;
}
void RE_IndirectDiffuse_Petals( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir,
  const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
  reflectedLight.indirectDiffuse += irradiance * petalDeep( material.diffuseColor ) * RECIPROCAL_PI;
}
#define RE_Direct RE_Direct_Petals
#define RE_IndirectDiffuse RE_IndirectDiffuse_Petals
`;
const PETAL_GLOW = /* glsl */ `
#include <lights_fragment_begin>
#if NUM_DIR_LIGHTS > 0
{
  float into = saturate( dot( - geometryViewDir, directionalLights[ 0 ].direction ) );
  reflectedLight.directDiffuse += petalSun( directionalLights[ 0 ].color ) * petalDeep( diffuseColor.rgb ) * vec3( 1.0, 0.95, 0.95 ) * RECIPROCAL_PI * ( 0.95 + 0.3 * into * into );
}
#endif
`;

/**
 * 邊緣交給 MSAA 一點一點淡掉（alphaToCoverage），遠處才不會變成一粒一粒的雜點。
 * 小枝正對著鏡頭的那幾片還是會壓扁，淡掉。
 * 擋到鏡頭而淡掉的替身：alpha 已經乘上不透明度，先除回來才能挖洞；它又混色又算覆蓋率，兩次加起來才是要的不透明度，所以開根號。
 */
const PETAL_CUT = /* glsl */ `
float petals = diffuseColor.a / opacity;
petals = smoothstep( alphaTest, alphaTest + max( fwidth( petals ), 0.02 ), petals );
petals *= smoothstep( 0.3, 0.5, vBroad );
if ( petals < 0.05 ) discard;
diffuseColor.a = petals * sqrt( opacity );
`;

export function createPetalMaterial(detail: VehicleDetail): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ map: blossomTexture(detail), alphaTest: 0.45, alphaToCoverage: true, side: DoubleSide, vertexColors: true });
  material.onBeforeCompile = (shader) => {
    facing(shader, 1);
    shader.fragmentShader = shader.fragmentShader
      // 貼圖取清楚一點的那一層：花球的輪廓才不會糊掉。
      .replace('#include <map_fragment>', 'diffuseColor *= texture2D( map, vMapUv, - 0.5 );')
      .replace('#include <alphatest_fragment>', PETAL_CUT)
      // 正反兩面都用花枝的法線，整團的明暗才平順。
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize( vNormal );')
      .replace('#include <lights_physical_pars_fragment>', PETAL_LIGHT)
      .replace('#include <lights_fragment_begin>', PETAL_GLOW)
      .replace('#include <lights_fragment_end>', 'irradiance += iblIrradiance;\n#include <lights_fragment_end>');
  };
  material.customProgramCacheKey = () => 'cherryPetals';
  return material;
}

/** 花瓣透光、縫隙多：影子裡的每一片畫窄一點，地上才有一點一點的陽光。 */
const SHADOW_WIDE = 0.6;

/** 影子與環境光遮蔽那兩遍用別的材質畫：花要跟著一起轉。 */
export function facePasses(mesh: Mesh<BufferGeometry, MeshStandardMaterial>): void {
  const turned = <M extends Material>(material: M, key: string, wide: number): M => {
    const own = material.onBeforeCompile;
    material.onBeforeCompile = (shader, renderer) => {
      own.call(material, shader, renderer);
      facing(shader, wide);
    };
    material.customProgramCacheKey = () => key;
    return material;
  };
  mesh.customDepthMaterial = turned(new MeshDepthMaterial(), 'cherryPetalsShadow', SHADOW_WIDE);
  mesh.userData[AMBIENT_OCCLUSION_MATERIAL] = turned(createLeafOcclusionMaterial(mesh.material), 'cherryPetalsOcclusion', 1);
}

/** 幾片，每一片多長（英尺，最短到最長）。 */
type Cards = readonly [count: number, shortest: number, longest: number];
/** 一段花枝：枝條順著 X 從 −half 到 half（英尺）；full 是開滿的側枝，像羽毛一樣貼著枝條往前鋪；loose 是往外伸的疏的小枝。 */
interface SpraySize {
  readonly half: number;
  readonly full: Cards;
  readonly loose: Cards;
}
/** near：近看的；far：遠看的與手機用的，片大、片數少。 */
export const SPRAYS = {
  near: { half: 1.6, full: [12, 2.2, 3.1], loose: [13, 1.7, 2.7] },
  far: { half: 1.9, full: [7, 3.3, 4.2], loose: [4, 2.6, 3.4] },
} as const satisfies Readonly<Record<string, SpraySize>>;

/**
 * 一段花枝的幾何：每一片是一根小枝，四個角都在小枝上，寬度由著色器張開（FACING）。
 * 頂點顏色：貼著枝條的地方暗、粉，每一片的深淺都差一點。開滿的片都排在前面。
 */
export function createBlossomSpray(rng: Rng, { half, full, loose }: SpraySize): BufferGeometry {
  const count = full[0] + loose[0];
  const [positions, normals, colors] = [new Float32Array(count * 12), new Float32Array(count * 12), new Float32Array(count * 12)];
  const [uvs, boughs] = [new Float32Array(count * 8), new Float32Array(count * 16)];
  const indices: number[] = [];
  const reach = full[2] * 0.7;
  const askew = (scale: number): Vector3 => new Vector3(rng() - 0.5, rng() - 0.5, rng() - 0.5).multiplyScalar(2 * scale);
  for (let card = 0; card < count; card += 1) {
    const isFull = card < full[0];
    const index = isFull ? card : card - full[0];
    // 平均撒在整段枝條上、繞著它轉一圈（兩個互相不成比例的數）。
    const [along, around] = [2 * ((index * 0.7549 + (isFull ? 0.13 : 0.4)) % 1) - 1, ((index * 0.5698 + (isFull ? 0 : 0.21)) % 1) * Math.PI * 2];
    const outward = new Vector3(0, Math.cos(around), Math.sin(around));
    const [, shortest, longest] = isFull ? full : loose;
    const length = lerp(shortest, longest, rng());
    const forward = new Vector3(isFull ? 0.8 : 0.25 + 0.6 * rng(), 0, 0).addScaledVector(outward, isFull ? 0.35 + 0.5 * rng() : 0.85).add(askew(0.3)).normalize();
    const base = new Vector3(along * half, 0.18 * Math.sin(along * 2.6), 0.18 * Math.cos(along * 2.1));
    if (isFull) {
      base.addScaledVector(outward, 0.15 + 0.35 * rng()).addScaledVector(forward, -length * 0.3);
    }
    const patches = isFull ? FULL_BOUGHS : LOOSE_BOUGHS;
    const { u, v, tall } = patches[index % patches.length] ?? { u: 0, v: 0, tall: 1 };
    const [flip, tone, pink] = [rng() < 0.5, 0.86 + 0.22 * rng(), 0.035 * rng()];
    for (let corner = 0; corner < 4; corner += 1) {
      const [right, top] = [corner === 1 || corner === 2 ? 1 : 0, corner >= 2 ? 1 : 0];
      const at = base.clone().addScaledVector(forward, right * length);
      const away = Math.min(1, Math.hypot(at.y, at.z) / reach);
      const light = tone * lerp(0.6, 1, away);
      const vertex = card * 4 + corner;
      positions.set(at.toArray(), vertex * 3);
      const normal = new Vector3((0.35 * at.x) / half, 0, 0).addScaledVector(outward, 0.7).addScaledVector(new Vector3(0, at.y, at.z), 0.35 / reach);
      normals.set(normal.normalize().toArray(), vertex * 3);
      colors.set([light, light * (1 - pink - 0.06 * (1 - away)), light * (1 - pink * 0.8 - 0.05 * (1 - away))], vertex * 3);
      uvs.set([u + 0.002 + right * 0.496, v + 0.002 + (flip ? 1 - top : top) * (0.5 * tall - 0.004)], vertex * 2);
      boughs.set([...forward.toArray(), (top - 0.5) * length * tall], vertex * 4);
    }
    const first = card * 4;
    indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new BufferAttribute(normals, 3));
  geometry.setAttribute('color', new BufferAttribute(colors, 3));
  geometry.setAttribute('uv', new BufferAttribute(uvs, 2));
  geometry.setAttribute('bough', new BufferAttribute(boughs, 4));
  geometry.setIndex(indices);
  return geometry;
}
