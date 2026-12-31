// 跑車的輪子與車艙的材質：一般的 MeshStandardMaterial，顏色讀頂點顏色，其餘讀 finish 屬性（partMesh.ts）。
import { MeshStandardMaterial } from 'three';
import { replaceOnce } from '../../materials/shaderPatch';
import { GRAIN } from './partMesh';

const VERTEX = /* glsl */ `
attribute vec4 finish;
varying vec4 vFinish; // 粗糙度、金屬度、質地、看得到多少天空
varying vec3 vPartPos;
varying vec3 vPartNormal;
`;

const FRAGMENT = /* glsl */ `
varying vec4 vFinish;
varying vec3 vPartPos;
varying vec3 vPartNormal;
uniform float uPartGlow;
uniform float uPartRoom;
uniform float uPartNight;
uniform mat3 normalMatrix;
float partHash( float n ) { return fract( sin( n * 12.9898 ) * 43758.5453 ); }
float partSpeck( vec2 p ) { return fract( sin( dot( p, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ); }
float partNoise( vec2 p ) {
  vec2 cell = floor( p );
  vec2 f = fract( p );
  f = f * f * ( 3.0 - 2.0 * f );
  return mix(
    mix( partSpeck( cell ), partSpeck( cell + vec2( 1.0, 0.0 ) ), f.x ),
    mix( partSpeck( cell + vec2( 0.0, 1.0 ) ), partSpeck( cell + 1.0 ), f.x ),
    f.y
  );
}
/** 布料與塑膠的細紋有多高（0–1）；p 是公尺。 */
float partRelief( int grain, vec2 p ) {
  if ( grain == GRAIN_CLOTH ) {
    // 一上一下的織紋。
    vec2 thread = p * 420.0;
    vec2 wave = abs( sin( thread * 3.14159265 ) );
    float over = mod( floor( thread.x ) + floor( thread.y ), 2.0 );
    return mix( wave.x, wave.y, over );
  }
  if ( grain == GRAIN_CARPET ) {
    return partNoise( p * 480.0 );
  }
  if ( grain == GRAIN_LEATHER ) {
    // 皮的細摺：雜訊的谷線。
    float fold = abs( 2.0 * partNoise( p * 520.0 ) - 1.0 );
    return smoothstep( 0.0, 0.5, fold );
  }
  return partNoise( p * 620.0 );
}
/** 斑馬紋的布：1 是亮的底、0 是黑的條紋。條紋順著 p.y，左右搖擺、粗細不一，有的地方併在一起；太遠分不清就變成一片灰。 */
float partZebra( vec2 p ) {
  float sway = 3.6 * partNoise( p * vec2( 5.0, 8.0 ) ) + 1.1 * partNoise( p * vec2( 15.0, 24.0 ) + 5.0 );
  float at = p.x * 42.0 + sway;
  float wave = abs( 2.0 * fract( at ) - 1.0 );
  float edge = 0.48 + 0.6 * ( partNoise( p * vec2( 30.0, 18.0 ) + 11.0 ) - 0.5 );
  float soft = 0.05 + fwidth( p.x * 42.0 ) + fwidth( sway );
  return mix( smoothstep( edge - soft, edge + soft, wave ), 0.52, smoothstep( 0.5, 1.1, soft ) );
}
`
  .replaceAll('GRAIN_CLOTH', String(GRAIN.cloth))
  .replaceAll('GRAIN_CARPET', String(GRAIN.carpet))
  .replaceAll('GRAIN_LEATHER', String(GRAIN.leather));

/** 細紋：接在法線算好之後，改底色、粗糙度與法線。 */
const GRAINS = /* glsl */ `
int grain = int( vFinish.z + 0.5 );
if ( grain == ${GRAIN.brushed} || grain == ${GRAIN.slotted} ) {
  // 來令片磨出來的同心圓；打了溝的碟盤再加幾道斜溝。
  float r = length( vPartPos.yz );
  float line = r * 900.0;
  float mark = mix( partHash( floor( line ) ), partHash( floor( line ) + 1.0 ), fract( line ) );
  mark = mix( 0.5, mark, 1.0 - smoothstep( 0.4, 1.2, fwidth( line ) ) );
  float wave = 0.5 + 0.5 * sin( r * 420.0 );
  diffuseColor.rgb *= 0.86 + 0.14 * mark + 0.06 * wave;
  roughnessFactor += 0.12 * mark;
  if ( grain == ${GRAIN.slotted} ) {
    float at = ( atan( vPartPos.z, vPartPos.y ) + 9.0 * r ) * 12.0 / 6.2831853;
    float off = abs( fract( at ) - 0.5 ) * 6.2831853 * r / 12.0;
    float soft = 0.0006 + 0.5 * fwidth( r );
    float slot = 1.0 - smoothstep( 0.0013 - soft, 0.0013 + soft, off );
    diffuseColor.rgb *= 1.0 - 0.85 * slot;
    metalnessFactor *= 1.0 - slot;
  }
} else if ( grain > 0 ) {
  // 塑膠、布、皮、地毯：照法線最朝哪個軸挑一個平面，用高度差推歪法線。太遠看不清楚的就淡掉。
  vec3 facing = abs( vPartNormal );
  bool alongX = facing.x > facing.y && facing.x > facing.z;
  bool alongY = ! alongX && facing.y > facing.z;
  vec2 p = alongX ? vPartPos.zy : ( alongY ? vPartPos.xz : vPartPos.xy );
  vec3 uAxis = alongX ? vec3( 0.0, 0.0, 1.0 ) : vec3( 1.0, 0.0, 0.0 );
  vec3 vAxis = alongY ? vec3( 0.0, 0.0, 1.0 ) : vec3( 0.0, 1.0, 0.0 );
  float seen = 1.0 - smoothstep( 0.0005, 0.0016, length( fwidth( p ) ) );
  if ( grain == ${GRAIN.zebra} ) {
    diffuseColor.rgb *= mix( 0.07, 1.0, partZebra( p ) );
    grain = ${GRAIN.cloth};
  }
  float relief = partRelief( grain, p );
  float reach = 0.0006;
  vec2 lean = vec2( partRelief( grain, p + vec2( reach, 0.0 ) ), partRelief( grain, p + vec2( 0.0, reach ) ) ) - relief;
  float strength = grain == ${GRAIN.plastic} ? 0.16 : ( grain == ${GRAIN.leather} ? 0.07 : 0.4 );
  normal = normalize( normal - normalize( normalMatrix * uAxis ) * lean.x * strength * seen - normalize( normalMatrix * vAxis ) * lean.y * strength * seen );
  float depth = grain == ${GRAIN.plastic} ? 0.08 : ( grain == ${GRAIN.leather} ? 0.06 : 0.34 );
  // 遠看還留著的斑駁：地毯與布不是一片死色。
  float mottle = grain == ${GRAIN.cloth} || grain == ${GRAIN.carpet} ? 0.1 * ( partNoise( p * 90.0 ) - 0.5 ) : 0.0;
  diffuseColor.rgb *= 1.0 + depth * ( relief - 0.5 ) * seen + mottle;
}
`;

/**
 * @param room 車艙裡看不到窗外的地方有多少光（windowLight 的底）；0 = 在外面
 * @param glow 自己發出多少顏色（夜裡的儀表）；0 = 不發光
 * @param night 夜裡街燈從窗戶照進來的一點光，越靠近窗戶越多；沒有它，內裝在藍黑的夜色裡只剩一團黑
 */
export function createPartMaterial(room = 0, glow = 0, night = 0): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ vertexColors: true });
  if (room > 0) {
    // 晚上的場地光（render/siteLight.ts）認得這個記號：車艙裡比外面暗。
    material.defines = { ...material.defines, CAR_CABIN: '' };
  }
  material.onBeforeCompile = (shader) => {
    shader.uniforms['uPartRoom'] = { value: room };
    shader.uniforms['uPartGlow'] = { value: glow };
    shader.uniforms['uPartNight'] = { value: night };
    shader.vertexShader = [
      ['void main() {', `${VERTEX}\nvoid main() {`],
      [
        '#include <project_vertex>',
        '#include <project_vertex>\nvFinish = finish;\nvPartPos = transformed;\nvPartNormal = normal;',
      ],
    ].reduce((source, [anchor = '', text = '']) => replaceOnce(source, anchor, text), shader.vertexShader);
    shader.fragmentShader = [
      ['void main() {', `${FRAGMENT}\nvoid main() {`],
      ['#include <roughnessmap_fragment>', 'float roughnessFactor = vFinish.x;'],
      ['#include <metalnessmap_fragment>', 'float metalnessFactor = vFinish.y;'],
      ['#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${GRAINS}`],
      [
        '#include <emissivemap_fragment>',
        'totalEmissiveRadiance += diffuseColor.rgb * ( uPartGlow + uPartNight * max( vFinish.w - 0.8 * uPartRoom, 0.0 ) );',
      ],
      [
        '#include <aomap_fragment>',
        `// 車艙裡：從窗戶來的光（超過 uPartRoom 的部分）帶一點天空的顏色，其餘是內裝互相反射的，沒有顏色、也不亮。
float window = uPartRoom > 0.0 ? 0.6 * clamp( vFinish.w - uPartRoom, 0.0, 1.0 ) : 1.0;
vec3 grey = vec3( 0.3333 );
vec3 bounced = diffuseColor.rgb * dot( reflectedLight.indirectDiffuse / max( diffuseColor.rgb, 0.001 ), grey );
reflectedLight.indirectDiffuse = mix( bounced, reflectedLight.indirectDiffuse, window ) * vFinish.w;
vec3 dull = vec3( 0.35 * dot( reflectedLight.indirectSpecular, grey ) );
reflectedLight.indirectSpecular = mix( dull, reflectedLight.indirectSpecular, window ) * min( vFinish.w, 1.0 );
reflectedLight.directDiffuse *= mix( 1.0, min( vFinish.w, 1.0 ), 0.5 );
reflectedLight.directSpecular *= mix( 1.0, min( vFinish.w, 1.0 ), 0.5 );`,
      ],
    ].reduce((source, [anchor = '', text = '']) => replaceOnce(source, anchor, text), shader.fragmentShader);
  };
  material.customProgramCacheKey = () => 'heroParts';
  return material;
}
