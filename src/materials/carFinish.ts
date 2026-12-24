// 車子的光澤（docs/web-car-plan.md）：掛在既有材質上的幾段著色器，不加幾何、不加 draw call。
// - 街道倒影：環境貼圖只有天空；反射方向往下是路面、接近水平是街邊的房子與樹，車身才有「亮的天、暗的街」那條分界線。
// - 路塵：車身下半部薄薄一層，每台車多寡不同。
// - 燈罩直紋：玻璃燈罩上一條一條的稜。
// - 車窗：停放的車沿著視線算出座椅、儀表板與另一側的車窗（interior mapping）。
// 高度與位置都是車子自己的座標（公尺，輪胎著地點 y = 0）。
import { Color, type Material } from 'three';
import { CAR_VISUAL_CONFIG as VISUAL, LOT_PROPS_CONFIG as LOT } from '../render/renderConfig';

/** 停放的車併成一個網格時，每個頂點屬於哪一種東西（gloss 屬性的第三個數）。 */
export const FINISH = { plain: 0, glass: 1, headlight: 2, lens: 3 } as const;

/** 燈罩的直紋有多寬。 */
const FLUTE_M = 0.013;

const COMMON_VERTEX = /* glsl */ `
varying vec3 vCarPos;
varying float vCarSeed;
varying vec3 vCarWorld;
`;

const COMMON_VERTEX_MAIN = /* glsl */ `
vCarPos = transformed;
#ifdef USE_INSTANCING
  mat4 carMatrix = modelMatrix * instanceMatrix;
#else
  mat4 carMatrix = modelMatrix;
#endif
vCarWorld = ( carMatrix * vec4( transformed, 1.0 ) ).xyz;
#ifdef USE_INSTANCING
  vCarSeed = fract( sin( dot( instanceMatrix[ 3 ].xz, vec2( 12.9898, 78.233 ) ) ) * 437.58 );
#else
  vCarSeed = 0.15;
#endif
`;

const COMMON_FRAGMENT = /* glsl */ `
varying vec3 vCarPos;
varying float vCarSeed;
varying vec3 vCarWorld;
float carHash( float n ) { return fract( sin( n * 127.1 ) * 43758.5453 ); }
float carNoise( vec3 p ) {
  vec3 i = floor( p );
  vec3 f = fract( p );
  f = f * f * ( 3.0 - 2.0 * f );
  float n = dot( i, vec3( 1.0, 57.0, 113.0 ) );
  return mix(
    mix( mix( carHash( n ), carHash( n + 1.0 ), f.x ), mix( carHash( n + 57.0 ), carHash( n + 58.0 ), f.x ), f.y ),
    mix( mix( carHash( n + 113.0 ), carHash( n + 114.0 ), f.x ), mix( carHash( n + 170.0 ), carHash( n + 171.0 ), f.x ), f.y ),
    f.z );
}
// 這個方向（世界座標）看出去是天空（1）、街邊的房子與樹（約一半亮）還是路面（最暗）。
float streetShade( vec3 dir, float rough ) {
  float soft = 0.03 + 0.5 * rough;
  // 倒影裡的房子離車約 12 m：車往前開，倒影跟著往後滑。
  float around = atan( dir.z, dir.x ) + dot( vCarWorld.xz, vec2( - dir.z, dir.x ) ) / 12.0;
  float cell = around * 3.2;
  float roof = mix( carHash( floor( cell ) ), carHash( floor( cell ) + 1.0 ), smoothstep( 0.5 - soft, 0.5 + soft, fract( cell ) ) );
  float sky = smoothstep( - soft, soft, dir.y - 0.07 - 0.2 * roof );
  float road = smoothstep( soft, - soft, dir.y + 0.02 );
  return mix( mix( 0.42, 1.0, sky ), 0.24, road );
}
float carDust() {
  // 0.12 m 以下只有後視鏡（它的座標以自己為原點），不算。
  float low = smoothstep( 0.72, 0.22, vCarPos.y ) * step( 0.12, vCarPos.y );
  float patches = 0.45 + 0.9 * carNoise( vCarPos * vec3( 5.0, 9.0, 5.0 ) ) * carNoise( vCarPos * 23.0 );
  return clamp( low * patches * mix( 0.12, 0.6, vCarSeed ), 0.0, 1.0 );
}
`;

const REFLECTION = /* glsl */ `
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
{
  vec3 mirrored = inverseTransformDirection( reflect( - geometryViewDir, geometryNormal ), viewMatrix );
  radiance *= streetShade( mirrored, material.roughness );
  #ifdef USE_CLEARCOAT
    mirrored = inverseTransformDirection( reflect( - geometryViewDir, geometryClearcoatNormal ), viewMatrix );
    clearcoatRadiance *= streetShade( mirrored, material.clearcoatRoughness );
  #endif
}
#endif
`;

const DUST = /* glsl */ `
float dust = carDust();
diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.2, 0.175, 0.145 ), dust );
roughnessFactor = mix( roughnessFactor, 0.95, dust );
metalnessFactor *= 1.0 - dust;
`;

/** 直紋：u 是橫向的位置（公尺）。回傳 −1–1 的斜率；遠到分不清一條一條的時候淡掉。 */
const FLUTES = /* glsl */ `
float flutes( float u ) {
  float phase = u / ${FLUTE_M.toFixed(4)};
  return sin( phase * 6.2831853 ) * smoothstep( 0.6, 0.2, fwidth( phase ) );
}
`;

interface ShaderSource {
  vertexShader: string;
  fragmentShader: string;
}

/** 在材質原本的 onBeforeCompile 之後再接一段；key 是這一段的名字（同名 = 同一支著色器）。 */
function extend(material: Material, key: string, edit: (shader: ShaderSource) => void): void {
  const compile = material.onBeforeCompile;
  const cacheKey = material.customProgramCacheKey.bind(material);
  material.onBeforeCompile = (shader, renderer) => {
    compile.call(material, shader, renderer);
    edit(shader);
  };
  material.customProgramCacheKey = () => `${cacheKey()}|${key}`;
}

function addCommon(shader: ShaderSource): void {
  shader.vertexShader = shader.vertexShader
    .replace('void main() {', `${COMMON_VERTEX}\nvoid main() {`)
    .replace('#include <project_vertex>', `#include <project_vertex>\n${COMMON_VERTEX_MAIN}`);
  shader.fragmentShader = shader.fragmentShader
    .replace('void main() {', `${COMMON_FRAGMENT}\n${FLUTES}\nvoid main() {`)
    .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>\n${REFLECTION}`);
}

/** 烤漆：街道倒影＋路塵。 */
export function addPaintFinish(material: Material): void {
  extend(material, 'carPaint', (shader) => {
    addCommon(shader);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <clearcoat_normal_fragment_begin>', `${DUST}\n#include <clearcoat_normal_fragment_begin>`)
      .replace(
        '#include <lights_physical_fragment>',
        '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat *= 1.0 - 0.85 * dust;\n#endif',
      );
  });
}

/** 玻璃、鍍鉻：只有街道倒影。 */
export function addStreetReflection(material: Material): void {
  extend(material, 'carGloss', addCommon);
}

/** 玩家車的燈罩：直紋讓亮度一條一條的，中間比四周亮。 */
export function addLensFlutes(material: Material): void {
  extend(material, 'carLens', (shader) => {
    addCommon(shader);
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= 0.78 + 0.34 * flutes( vCarPos.x );',
    );
  });
}

const vec3Of = (hex: number): string => {
  const { r, g, b } = new Color(hex);
  return `vec3( ${r.toFixed(4)}, ${g.toFixed(4)}, ${b.toFixed(4)} )`;
};

/**
 * 車窗裡面。cabin = [窗台高度, 車頂高度, 前擋下緣 z, 後擋下緣 z]。
 * carInside：看到的座椅、儀表板、門板的顏色；carThrough：視線從另一側的車窗穿出去的比例。
 */
const CABIN = /* glsl */ `
float boxEntry( vec3 from, vec3 ray, vec3 center, vec3 halfSize ) {
  vec3 inv = 1.0 / ray;
  vec3 a = ( center - halfSize - from ) * inv;
  vec3 b = ( center + halfSize - from ) * inv;
  vec3 near = min( a, b );
  vec3 far = max( a, b );
  float enter = max( near.x, max( near.y, near.z ) );
  float leave = min( far.x, min( far.y, far.z ) );
  return enter < leave && leave > 0.0 ? max( enter, 0.0 ) : 1e3;
}
void seeCabin( out vec3 inside, out float through ) {
  float sill = vCabin.x;
  float roof = vCabin.y;
  if ( roof <= sill ) {
    // 敞篷車的前擋：後面就是做好的座椅，這裡只是一片深色的玻璃。
    inside = vec3( 0.01 );
    through = 0.7;
    return;
  }
  float lengthM = vCabin.w - vCabin.z;
  vec3 from = vCarPos;
  vec3 ray = normalize( vCarRay );
  ray = mix( ray, vec3( 1e-4 ), lessThan( abs( ray ), vec3( 1e-4 ) ) );
  // 走到車艙的另一面：車頂、門板、地板，或另一側的玻璃。
  vec3 lo = vec3( - 0.78, sill - 0.55, vCabin.z );
  vec3 hi = vec3( 0.78, roof - 0.04, vCabin.w );
  vec3 wall = max( ( lo - from ) / ray, ( hi - from ) / ray );
  float reach = max( min( wall.x, min( wall.y, wall.z ) ), 0.02 );
  vec3 hit = from + ray * reach;
  through = step( sill + 0.02, hit.y ) * step( hit.y, roof - 0.07 );
  inside = hit.y > roof - 0.07 ? ${vec3Of(VISUAL.headlinerColor)} * 0.5 : ${vec3Of(VISUAL.cabinTrimColor)} * 0.5;

  vec3 cloth = mix( ${vec3Of(VISUAL.seatColor)}, vec3( 0.045, 0.047, 0.05 ), step( 0.5, vCarSeed ) ) * 0.6;
  float front = vCabin.z + 0.5 * lengthM;
  float nearest = reach;
  for ( int i = 0; i < 2; i ++ ) {
    float x = i == 0 ? - 0.36 : 0.36;
    float back = boxEntry( from, ray, vec3( x, sill - 0.16, front ), vec3( 0.235, 0.33, 0.07 ) );
    float head = boxEntry( from, ray, vec3( x, sill + 0.25, front + 0.03 ), vec3( 0.125, 0.075, 0.05 ) );
    float seat = min( back, head );
    if ( seat < nearest ) {
      nearest = seat;
      vec3 at = from + ray * seat;
      inside = cloth * ( 0.55 + 0.45 * smoothstep( sill - 0.35, sill + 0.2, at.y ) )
        * ( 0.8 + 0.2 * smoothstep( 0.02, 0.05, abs( abs( at.x - x ) - 0.15 ) ) );
      through = 0.0;
    }
  }
  float bench = boxEntry( from, ray, vec3( 0.0, sill - 0.2, vCabin.z + 0.78 * lengthM ), vec3( 0.66, 0.3, 0.09 ) );
  if ( bench < nearest ) { nearest = bench; inside = cloth * 0.7; through = 0.0; }
  float dash = boxEntry( from, ray, vec3( 0.0, sill - 0.2, vCabin.z + 0.16 * lengthM ), vec3( 0.75, 0.22, 0.13 * lengthM ) );
  if ( dash < nearest ) { nearest = dash; inside = ${vec3Of(VISUAL.dashboardColor)} * 0.8; through = 0.0; }
  // 左駕的方向盤：直立的一圈。
  float wheel = ( vCabin.z + 0.34 * lengthM - from.z ) / ray.z;
  float ring = abs( length( ( from + ray * wheel ).xy - vec2( - 0.36, sill - 0.02 ) ) - 0.17 );
  if ( wheel > 0.0 && wheel < nearest && ring < 0.016 ) { inside = vec3( 0.012 ); through = 0.0; }
  // 玻璃上下緣的黑邊（膠條與陶瓷印刷）。
  float edge = min( from.y - sill, roof - from.y );
  float seal = smoothstep( 0.03, 0.02, edge );
  inside = mix( inside, vec3( 0.006 ), seal );
  through *= 1.0 - seal;
}
`;

/**
 * 停放車輛烤漆以外的部分（頂點顏色＋gloss 屬性：粗糙度、金屬度、FINISH；cabin 屬性：車窗後面的車艙）。
 */
export function addPartsFinish(material: Material): void {
  extend(material, 'carParts', (shader) => {
    addCommon(shader);
    shader.vertexShader = shader.vertexShader
      .replace(
        'void main() {',
        'attribute vec3 gloss;\nattribute vec4 cabin;\nvarying vec3 vGloss;\nvarying vec4 vCabin;\nvarying vec3 vCarRay;\nvoid main() {',
      )
      .replace(
        COMMON_VERTEX_MAIN,
        `${COMMON_VERTEX_MAIN}
vGloss = gloss;
vCabin = cabin;
vCarRay = gloss.z == ${FINISH.glass.toFixed(1)} ? transformed - ( inverse( carMatrix ) * vec4( cameraPosition, 1.0 ) ).xyz : vec3( 0.0 );`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        'void main() {',
        `varying vec3 vGloss;\nvarying vec4 vCabin;\nvarying vec3 vCarRay;\n${CABIN}\nvoid main() {\nfloat carThrough = 0.0;`,
      )
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = vGloss.x;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = vGloss.y;')
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
int finish = int( vGloss.z + 0.5 );
vec3 lensGlow = vec3( 0.0 );
if ( finish == ${FINISH.glass} ) {
  seeCabin( diffuseColor.rgb, carThrough );
} else if ( finish == ${FINISH.headlight} || finish == ${FINISH.lens} ) {
  // 直紋把反射打散；頭燈後面是反光碗，尾燈是透光的紅塑膠。
  float slope = flutes( vCarPos.x );
  normal = normalize( normal + 0.3 * slope * normalize( ( viewMatrix * vec4( 1.0, 0.0, 0.0, 0.0 ) ).xyz ) );
  float row = abs( fract( vCarPos.y / 0.034 ) - 0.5 );
  if ( finish == ${FINISH.headlight} ) {
    metalnessFactor = 0.6;
    diffuseColor.rgb = vec3( 0.86, 0.88, 0.9 ) * ( 0.85 + 0.15 * slope );
  } else {
    diffuseColor.rgb *= 0.62 + 0.2 * slope + 0.3 * smoothstep( 0.5, 0.3, row );
    lensGlow = diffuseColor.rgb * 0.05;
  }
}
if ( finish != ${FINISH.glass} ) {
  ${DUST}
}`,
      )
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += lensGlow;')
      .replace(
        REFLECTION,
        `${REFLECTION}
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
if ( carThrough > 0.0 ) {
  // 兩層深色玻璃後面的街景。
  vec3 outward = inverseTransformDirection( - geometryViewDir, viewMatrix );
  float open = streetShade( outward, 0.3 ) * carThrough;
  totalEmissiveRadiance += open * getIBLRadiance( geometryViewDir, - geometryViewDir, 1.0 ) * ${vec3Of(LOT.carGlassTintColor)};
}
#endif`,
      );
  });
}
