// 車子的光澤（docs/web-car-plan.md）：掛在既有材質上的幾段著色器，不加幾何、不加 draw call。
// - 街道倒影：環境貼圖只有天空；反射方向往下是路面、接近水平是街邊的房子與樹，車身才有「亮的天、暗的街」那條分界線。
// - 路塵：車身下半部薄薄一層，每台車多寡不同。
// - 燈罩直紋：玻璃燈罩上一條一條的稜。
// - 車窗：停放的車沿著視線算出座椅、儀表板與另一側的車窗（interior mapping）。
// - 水珠：晚上下雨的場地（render/siteLight.ts 給 SITE_RAIN），光滑的板子上停滿水珠，各自映著附近的燈。
// 高度與位置都是車子自己的座標（公尺，輪胎著地點 y = 0）。
import { Color, MeshBasicMaterial, type Material } from 'three';
import { CAR_VISUAL_CONFIG as VISUAL, LOT_PROPS_CONFIG as LOT } from '../render/renderConfig';
import { extend, replaceOnce, type ShaderSource } from './shaderPatch';

/** 停放的車併成一個網格時，每個頂點屬於哪一種東西（gloss 屬性的第三個數）。 */
export const FINISH = { plain: 0, glass: 1, headlight: 2, lens: 3 } as const;

/** 燈罩的直紋有多寬。 */
const FLUTE_M = 0.013;
/** 水珠：一格最多一滴，一格多大（公尺）；一格至少佔幾個像素，遠了就換大一號的格子；映出來的燈有多亮。 */
const DROP = { cellM: 0.012, pixels: 3, glint: 6 } as const;

const COMMON_VERTEX = /* glsl */ `
varying vec4 vCarPos;
varying vec3 vCarStreet;
varying float vFluteAt;
#ifdef PARKED_CAR
  attribute float carSeed;
#endif
`;

const COMMON_VERTEX_MAIN = /* glsl */ `
#ifdef USE_INSTANCING
  mat4 carMatrix = modelMatrix * instanceMatrix;
#else
  mat4 carMatrix = modelMatrix;
#endif
#ifdef PARKED_CAR
  vCarPos = vec4( transformed, carSeed );
#else
  vCarPos = vec4( transformed, 0.15 );
#endif
vCarStreet = vec3( ( mat3( carMatrix ) * transformed ).xz, ( carMatrix[ 3 ].x + carMatrix[ 3 ].z ) / 12.0 );
// 直紋是直的：燈罩朝前後時沿著車寬排，朝側面時沿著車長排。
vFluteAt = abs( normal.x ) > 0.9 ? transformed.z : transformed.x;
`;

const COMMON_FRAGMENT = /* glsl */ `
varying vec4 vCarPos; // xyz 是車子自己的座標，w 是這台車的亂數（0–1；展示車 1–2）
varying vec3 vCarStreet; // 相對於車子中心的水平位置（世界方向），以及車子開到哪裡
varying float vFluteAt;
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
  // 倒影裡的房子離車約 12 m，一圈 20 棟；車往前開，倒影跟著滑。
  float around = atan( dir.z, dir.x ) + dot( vCarStreet.xy, vec2( - dir.z, dir.x ) ) / 12.0 + vCarStreet.z;
  float cell = around * 20.0 / 6.2831853;
  float house = floor( cell );
  float roof = mix( carHash( mod( house, 20.0 ) ), carHash( mod( house + 1.0, 20.0 ) ), smoothstep( 0.5 - soft, 0.5 + soft, fract( cell ) ) );
  float sky = smoothstep( - soft, soft, dir.y - 0.07 - 0.2 * roof );
  float road = 1.0 - smoothstep( - soft, soft, dir.y + 0.02 );
  return mix( mix( 0.42, 1.0, sky ), 0.24, road );
}
float carDust() {
  #ifdef SITE_RAIN
    return 0.0; // 下雨：沖乾淨了
  #endif
  float low = 1.0 - smoothstep( 0.22, 0.72, vCarPos.y );
  #ifndef PARKED_CAR
    // 玩家車的烤漆在 0.12 m 以下只有後視鏡（它的座標以自己為原點），不算。
    low *= step( 0.12, vCarPos.y );
  #endif
  if ( low <= 0.0 || vCarPos.w > 1.0 ) {
    return 0.0; // 車身上半部沒有路塵，展示車洗得乾乾淨淨：噪聲不必算
  }
  float patches = 0.45 + 0.9 * carNoise( vCarPos.xyz * vec3( 5.0, 9.0, 5.0 ) ) * carNoise( vCarPos.xyz * 23.0 );
  return clamp( low * patches * mix( 0.12, 0.6, vCarPos.w ), 0.0, 1.0 );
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

const DROPS = /* glsl */ `
#ifdef SITE_RAIN
  // 平面上的位置 p 那裡的水珠：表面往哪裡斜（xy）、還有多平（z）、半徑（w，公尺；0 = 沒有水珠）。空格的比例是 empty。
  vec4 rainDrop( vec2 p, float cellM, float empty ) {
    vec2 cell = p / cellM;
    vec2 id = floor( cell );
    // 這一格的四個亂數：在格子裡的位置、大小、有沒有水珠。
    vec4 pick = fract( id.xyxy * vec4( 0.1031, 0.103, 0.0973, 0.1099 ) );
    pick += dot( pick, pick.wzxy + 33.33 );
    pick = fract( ( pick.xxyz + pick.yzzw ) * pick.zywx );
    // 小的多、大的少。
    float size = mix( 0.1, 0.47, pow3( pick.z ) );
    vec2 lean = ( cell - id - 0.5 - ( pick.xy - 0.5 ) * ( 1.0 - 2.0 * size ) ) / size;
    float rim = dot( lean, lean );
    return pick.w < empty || rim > 1.0 ? vec4( 0.0 ) : vec4( 0.9 * lean, sqrt( 1.0 - 0.81 * rim ), size * cellM );
  }
  // 水珠的法線（畫面座標）；w 是一個像素在水珠上多寬（半徑 = 1），負的是沒有水珠。
  // dx、dy、right、up：往右、往上一個像素，在車上（vCarPos）與畫面座標裡各走了多少。
  vec4 rainDrops( vec3 normal, vec3 dx, vec3 dy, vec3 right, vec3 up ) {
    // 攤平到板子最正對的那一面。
    vec3 facing = abs( cross( dx, dy ) );
    bool top = facing.y >= max( facing.x, facing.z );
    bool side = facing.x > facing.z;
    vec2 p = top ? vCarPos.xz : side ? vCarPos.zy : vCarPos.xy;
    vec2 px = top ? dx.xz : side ? dx.zy : dx.xy;
    vec2 py = top ? dy.xz : side ? dy.zy : dy.xy;
    float area = px.x * py.y - px.y * py.x;
    float pixelM = sqrt( abs( area ) );
    // 遠了換大一倍的格子：大的一顆一顆出現，小的一顆一顆不見。
    float step2 = max( log2( ${DROP.pixels.toFixed(1)} * pixelM / ${DROP.cellM.toFixed(4)} ), 0.0 );
    float cellM = ${DROP.cellM.toFixed(4)} * exp2( floor( step2 ) );
    // 直立的板子上水留不住，少一半。
    float most = top ? 0.75 : 0.4;
    vec4 drop = rainDrop( p, 2.0 * cellM, 1.0 - most * fract( step2 ) );
    if ( drop.w == 0.0 ) {
      drop = rainDrop( p, cellM, 1.0 - most + most * fract( step2 ) );
    }
    // p 的兩個方向換到畫面座標。
    vec3 tilt = ( drop.x * ( right * py.y - up * px.y ) + drop.y * ( up * px.x - right * py.x ) ) / ( pixelM < 1e-6 ? 1e-12 : area );
    return drop.w == 0.0 ? vec4( - 1.0 ) : vec4( normalize( normal * drop.z + tilt ), pixelM / drop.w );
  }
#endif
`;

/** 水珠把清漆（沒有清漆的是整個表面）換成自己的法線；只有光滑的東西留得住。 */
const DROPS_NORMAL = /* glsl */ `
#ifdef SITE_RAIN
  vec3 panelNormal = normal;
  vec4 drop = vec4( - 1.0 );
  vec3 dropX = dFdx( vCarPos.xyz );
  vec3 dropY = dFdy( vCarPos.xyz );
  vec3 dropRight = - dFdx( vViewPosition );
  vec3 dropUp = - dFdy( vViewPosition );
  #ifdef USE_CLEARCOAT
    drop = rainDrops( normal, dropX, dropY, dropRight, dropUp );
    clearcoatNormal = drop.w > 0.0 ? drop.xyz : clearcoatNormal;
  #else
    if ( roughnessFactor < 0.4 ) {
      drop = rainDrops( normal, dropX, dropY, dropRight, dropUp );
      normal = drop.w > 0.0 ? drop.xyz : normal;
    }
  #endif
#endif
`;

/**
 * 每一滴映著附近的燈（siteLamp）：板子差不多把燈反射到眼睛的地方最密，背著燈的那一面幾乎沒有。
 * 亮點最小是水珠的 6%，但至少一個像素：遠了就變大變暗，不會閃。水珠像透鏡：靠燈的那一半暗、另一半亮。
 */
const DROPS_GLINT = /* glsl */ `
#ifdef SITE_RAIN
  if ( drop.w > 0.0 ) {
    vec3 lampWay;
    vec3 lampLight = siteLamp( siteAt, lampWay );
    vec3 toLamp = normalize( ( viewMatrix * vec4( lampWay, 0.0 ) ).xyz );
    float spot = max( 0.6 * drop.w, 0.06 );
    float glint = exp( - 2.0 * ( 1.0 - dot( drop.xyz, normalize( geometryViewDir + toLamp ) ) ) / ( spot * spot ) ) * pow2( 0.06 / spot );
    outgoingLight *= 1.0 - 0.5 * dot( drop.xyz - panelNormal, toLamp );
    outgoingLight += min( ${DROP.glint.toFixed(1)} * glint * lampLight, vec3( 1.5 ) ) / diffuseColor.a;
  }
#endif
`;

/** 直紋：u 是沿著燈罩橫向的位置（公尺）。回傳 −1–1 的斜率；遠到分不清一條一條的時候淡掉。 */
const FLUTES = /* glsl */ `
float flutes( float u ) {
  float phase = u / ${FLUTE_M.toFixed(4)};
  return sin( phase * 6.2831853 ) * ( 1.0 - smoothstep( 0.2, 0.6, fwidth( phase ) ) );
}
`;

/** 依序把每個 [插入點, 換成什麼] 套進著色器。 */
function patch(source: string, edits: readonly (readonly [string, string])[]): string {
  return edits.reduce((text, [anchor, replacement]) => replaceOnce(text, anchor, replacement), source);
}

/** @param parked 停放的車：幾何要有每台車一個值的 carSeed 屬性（車有多髒、座椅的顏色）；玩家的車是固定值 */
function addCommon(shader: ShaderSource, parked: boolean): void {
  const define = parked ? '#define PARKED_CAR\n' : '';
  shader.vertexShader = patch(shader.vertexShader, [
    ['void main() {', `${define}${COMMON_VERTEX}\nvoid main() {`],
    ['#include <project_vertex>', `#include <project_vertex>\n${COMMON_VERTEX_MAIN}`],
  ]);
  shader.fragmentShader = patch(shader.fragmentShader, [
    ['void main() {', `${define}${COMMON_FRAGMENT}\n${FLUTES}\n${DROPS}\nvoid main() {`],
    ['#include <clearcoat_normal_fragment_maps>', `#include <clearcoat_normal_fragment_maps>\n${DROPS_NORMAL}`],
    ['#include <lights_fragment_maps>', `#include <lights_fragment_maps>\n${REFLECTION}`],
    ['#include <opaque_fragment>', `${DROPS_GLINT}\n#include <opaque_fragment>`],
  ]);
}

/**
 * 烤漆：街道倒影＋路塵。
 * @param parked 停放的車（每台髒的程度不同，見 addCommon）
 */
export function addPaintFinish(material: Material, parked: boolean): void {
  extend(material, parked ? 'parkedPaint' : 'carPaint', (shader) => {
    addCommon(shader, parked);
    shader.fragmentShader = patch(shader.fragmentShader, [
      ['#include <clearcoat_normal_fragment_begin>', `${DUST}\n#include <clearcoat_normal_fragment_begin>`],
      [
        '#include <lights_physical_fragment>',
        '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat *= 1.0 - 0.85 * dust;\n#endif',
      ],
      ['#include <lights_fragment_end>', `#include <lights_fragment_end>\n${parked ? PARKED_GLARE : ''}`],
    ]);
  });
}

/** 停放的車：太陽與車燈在漆面上的亮點有上限（顏色不變），光暈才不會把整塊車門蓋成一片白。 */
const PARKED_GLARE = /* glsl */ `
reflectedLight.directSpecular *= min( 1.0, 0.7 / max( max3( reflectedLight.directSpecular ), 1e-4 ) );
#ifdef USE_CLEARCOAT
  clearcoatSpecularDirect *= min( 1.0, 1.0 / max( max3( clearcoatSpecularDirect ), 1e-4 ) );
#endif
`;

/** 玻璃、鍍鉻：只有街道倒影。 */
export function addStreetReflection(material: Material): void {
  extend(material, 'carGloss', (shader) => {
    addCommon(shader, false);
  });
}

/** 玩家車的燈罩：直紋讓亮度一條一條的（平均亮度不變）。 */
export function addLensFlutes(material: Material): void {
  extend(material, 'carLens', (shader) => {
    addCommon(shader, false);
    shader.fragmentShader = replaceOnce(
      shader.fragmentShader,
      '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= 1.0 + 0.34 * flutes( vFluteAt );',
    );
  });
}

/** 亮著的燈罩，疊在車身的燈罩上：不受光，直接就是頂點的顏色；直紋與一排排反光杯的明暗平均是 1。往鏡頭偏一點深度，不閃爍。 */
export function createLitLensMaterial(): MeshBasicMaterial {
  const material = new MeshBasicMaterial({ vertexColors: true, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  extend(material, 'litLens', (shader) => {
    shader.vertexShader = patch(shader.vertexShader, [
      ['void main() {', 'varying vec2 vLens;\nvoid main() {'],
      // 沿著燈罩包過車角：車寬與車長兩個方向接成一條。
      ['#include <project_vertex>', '#include <project_vertex>\nvLens = vec2( abs( transformed.x ) - abs( transformed.z ), transformed.y );'],
    ]);
    shader.fragmentShader = patch(shader.fragmentShader, [
      ['void main() {', `varying vec2 vLens;\n${FLUTES}\nvoid main() {`],
      [
        '#include <color_fragment>',
        `#include <color_fragment>
float row = vLens.y / 0.034;
float cup = mix( 1.0 - smoothstep( 0.2, 0.5, abs( fract( row ) - 0.5 ) ), 0.7, smoothstep( 0.2, 0.6, fwidth( row ) ) );
diffuseColor.rgb *= ( 1.0 + 0.3 * flutes( vLens.x ) ) * ( 0.4 + 0.86 * cup );`,
      ],
    ]);
  });
  return material;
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
// 駕駛坐哪一邊：日本的車在右（props/parkedCars.ts）。
#ifdef RIGHT_HAND_DRIVE
const float driverSide = 1.0;
#else
const float driverSide = - 1.0;
#endif
// 一塊墊子：正面是圓角（corner）的長方形，前後的邊磨圓（bevel）。
float cabPad( vec3 p, vec3 halfSize, float corner, float bevel ) {
  vec2 q = abs( p.xy ) - halfSize.xy + corner;
  vec2 edge = vec2( length( max( q, 0.0 ) ) + min( max( q.x, q.y ), 0.0 ) - corner, abs( p.z ) - halfSize.z ) + bevel;
  return length( max( edge, 0.0 ) ) + min( max( edge.x, edge.y ), 0.0 ) - bevel;
}
// 離一張椅子的表面多遠。x、headX：離椅子、頭枕的中線多遠；p（y、z）從臀部量起；part：0 布、1 頭枕的鐵桿。
float chairGap( float x, float headX, vec2 p, out float part ) {
  // 椅背往後仰 13 度：u 沿著椅背往上，w 往後。
  float u = 0.974 * p.x + 0.225 * p.y;
  float w = 0.974 * p.y - 0.225 * p.x;
  // 椅背往上收窄、兩側往前包；頭枕；坐墊。
  float gap = cabPad( vec3( x + 0.1 * clamp( u, 0.0, 0.6 ), u - 0.23, w - 0.15 + 0.02 * smoothstep( 0.1, 0.2, x ) ), vec3( 0.25, 0.33, 0.055 ), 0.09, 0.035 );
  gap = min( gap, cabPad( vec3( headX + 0.1 * ( u - 0.7 ), u - 0.705, w - 0.13 ), vec3( 0.135, 0.088, 0.045 ), 0.055, 0.035 ) );
  gap = min( gap, cabPad( vec3( x, p.yx + vec2( 0.17 ) ), vec3( 0.25, 0.27, 0.08 ), 0.07, 0.05 ) );
  float post = max( length( vec2( headX - 0.065, w - 0.14 ) ) - 0.008, abs( u - 0.6 ) - 0.06 );
  part = post < gap ? 1.0 : 0.0;
  return min( gap, post );
}
// 離方向盤多遠：一圈、中間的蓋子、一根橫桿；軸朝駕駛的胸口斜。
float wheelGap( vec3 q ) {
  q.yz = vec2( 0.743 * q.y - 0.669 * q.z, 0.669 * q.y + 0.743 * q.z );
  float wheel = length( vec2( length( q.xy ) - 0.195, q.z ) ) - 0.014;
  q.z += 0.02;
  return min( wheel, min( cabPad( q, vec3( 0.07, 0.05, 0.025 ), 0.03, 0.02 ), cabPad( q, vec3( 0.19, 0.018, 0.008 ), 0.01, 0.006 ) ) );
}
// 轎車、休旅車的座椅與方向盤。p 從兩張前座中間、臀部的高度量起；rows：後座有幾排；part 2 = 方向盤。
float cabinGap( vec3 p, float rows, out float part ) {
  float x = abs( abs( p.x ) - 0.37 );
  float gap = chairGap( x, x, p.yz, part );
  if ( rows > 0.5 ) {
    // 後座是一整張長椅，兩個頭枕；第三排與第二排一樣。
    float back = p.z - 0.84;
    // 兩排的交界：一步最多跨到那裡再多一點，才不會從第三排直接跳過第二排的頭枕。
    float border = rows > 1.5 ? abs( back - 0.37 ) + 0.03 : 1e3;
    back -= 0.84 * step( 0.37, back ) * step( 1.5, rows );
    float other;
    float bench = chairGap( max( abs( p.x ) - 0.38, 0.0 ), x, vec2( p.y - 0.02, back ), other );
    if ( bench < gap ) { gap = bench; part = other; }
    gap = min( gap, border );
  }
  float wheel = wheelGap( p - vec3( driverSide * 0.37, 0.33, - 0.42 ) );
  if ( wheel < gap ) { gap = wheel; part = 2.0; }
  return gap;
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
  vec3 from = vCarPos.xyz;
  vec3 ray = normalize( vCarRay );
  ray = mix( ray, vec3( 1e-4 ), lessThan( abs( ray ), vec3( 1e-4 ) ) );
  // 走到車艙的另一面：車頂、門板、地板，或另一側的玻璃。
  vec3 lo = vec3( - 0.78, sill - 0.55, vCabin.z );
  vec3 hi = vec3( 0.78, roof - 0.04, vCabin.w );
  vec3 wall = max( ( lo - from ) / ray, ( hi - from ) / ray );
  float nearest = max( min( wall.x, min( wall.y, wall.z ) ), 0.02 );
  vec3 hit = from + ray * nearest;
  through = step( sill + 0.02, hit.y ) * step( hit.y, roof - 0.07 );
  inside = hit.y > roof - 0.07 ? ${vec3Of(VISUAL.headlinerColor)} * 0.5 : ${vec3Of(VISUAL.cabinTrimColor)} * 0.5;

  // 前座在玻璃全長的中間偏前；車身長的（休旅車、廂型車）前座不跟著往後，多出來的是第二、第三排。
  vec3 hip = vec3( 0.0, roof - 0.92, vCabin.z + min( 0.5 * lengthM, 1.5 ) - 0.2 );
  float rows = clamp( floor( ( vCabin.w - hip.z - 0.35 ) / 0.84 ), 0.0, 2.0 );
  float dashHalf = 0.5 * ( hip.z - 0.6 - vCabin.z );
  float dash = boxEntry( from, ray, vec3( 0.0, sill - 0.2, vCabin.z + dashHalf ), vec3( 0.75, 0.21, dashHalf ) );
  if ( dash < nearest ) {
    nearest = dash;
    inside = ${vec3Of(VISUAL.dashboardColor)} * ( from.y + ray.y * dash > sill ? 0.8 : 0.4 );
    through = 0.0;
  }
  // 視線經過椅子那一帶才走：每一步走「離最近的表面多遠」。
  vec3 a = ( hip + vec3( - 0.66, - 0.26, - 0.6 ) - from ) / ray;
  vec3 b = ( hip + vec3( 0.66, 0.81, 0.36 + 0.84 * rows ) - from ) / ray;
  vec3 enter = min( a, b );
  vec3 leave = max( a, b );
  float t = max( max( enter.x, enter.y ), max( enter.z, 0.0 ) );
  float end = min( min( leave.x, leave.y ), min( leave.z, nearest ) );
  float part;
  float other;
  for ( int i = 0; i < 40 && t < end; i ++ ) {
    vec3 at = from + ray * t - hip;
    float gap = cabinGap( at, rows, part );
    if ( gap < 0.003 ) {
      vec2 e = vec2( 0.003, - 0.003 );
      vec3 facing = normalize( e.xyy * cabinGap( at + e.xyy, rows, other ) + e.yyx * cabinGap( at + e.yyx, rows, other ) + e.yxy * cabinGap( at + e.yxy, rows, other ) + e.xxx * cabinGap( at + e.xxx, rows, other ) );
      // 米色或黑色的布，中間那一片淺一點，接縫是暗的；光從四面的窗進來，窗台以下越來越暗。
      float x = abs( abs( at.x ) - 0.37 );
      vec3 cloth = mix( ${vec3Of(VISUAL.seatColor)}, vec3( 0.045, 0.047, 0.05 ), step( 0.5, vCarPos.w ) )
        * ( x < 0.13 ? 0.66 : 0.5 ) * ( 0.6 + 0.4 * smoothstep( 0.003, 0.008, abs( x - 0.13 ) ) );
      inside = ( part < 0.5 ? cloth : part < 1.5 ? vec3( 0.25 ) : vec3( 0.014 ) )
        * ( 0.72 + 0.28 * facing.y + 0.12 * abs( facing.x ) )
        * mix( 0.35, 1.0, smoothstep( sill - 0.3, sill + 0.15, at.y + hip.y ) );
      through = 0.0;
      break;
    }
    t += 0.95 * gap;
  }
  // 玻璃上下緣的黑邊（膠條與陶瓷印刷）。
  float edge = min( from.y - sill, roof - from.y );
  float seal = 1.0 - smoothstep( 0.02, 0.03, edge );
  inside = mix( inside, vec3( 0.006 ), seal );
  through *= 1.0 - seal;
}
`;

/**
 * 停放車輛烤漆以外的部分（頂點顏色＋gloss 屬性：粗糙度、金屬度、FINISH；cabin 屬性：車窗後面的車艙；
 * kingpin 屬性：前輪的輪心，與每台車一個值的 carSteer：前輪打多少）。
 */
export function addPartsFinish(material: Material): void {
  extend(material, 'carParts', (shader) => {
    addCommon(shader, true);
    shader.vertexShader = patch(shader.vertexShader, [
      [
        'void main() {',
        `attribute vec3 gloss;
attribute vec4 cabin;
attribute vec2 kingpin;
attribute float carSteer;
varying vec3 vGloss;
varying vec4 vCabin;
varying vec3 vCarRay;
varying vec3 vFluteAxis;
void main() {
  // 前輪繞著自己的輪心打方向（kingpin：輪心的 x、z；其他部位是 0）。
  float turn = kingpin.y < 0.0 ? carSteer : 0.0;
  mat2 turning = mat2( cos( turn ), sin( turn ), - sin( turn ), cos( turn ) );`,
      ],
      ['#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal.xz = turning * objectNormal.xz;'],
      ['#include <begin_vertex>', '#include <begin_vertex>\ntransformed.xz = kingpin + turning * ( transformed.xz - kingpin );'],
      [
        COMMON_VERTEX_MAIN,
        `${COMMON_VERTEX_MAIN}
vGloss = gloss;
vCabin = cabin;
vCarRay = gloss.z == ${FINISH.glass.toFixed(1)} ? transformed - ( inverse( carMatrix ) * vec4( cameraPosition, 1.0 ) ).xyz : vec3( 0.0 );
vFluteAxis = mat3( viewMatrix ) * mat3( carMatrix ) * ( abs( normal.x ) > 0.9 ? vec3( 0.0, 0.0, 1.0 ) : vec3( 1.0, 0.0, 0.0 ) );`,
      ],
    ]);
    shader.fragmentShader = patch(shader.fragmentShader, [
      [
        'void main() {',
        `varying vec3 vGloss;\nvarying vec4 vCabin;\nvarying vec3 vCarRay;\nvarying vec3 vFluteAxis;\n${CABIN}\nvoid main() {\nfloat carThrough = 0.0;`,
      ],
      // 細得不到一個像素的三角形（輪圈、煞車盤的邊），頂點上的值會推到範圍外面：不夾住就閃出一個一個亮點。
      ['#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\ndiffuseColor.rgb = clamp( diffuseColor.rgb, 0.0, 1.0 );\nroughnessFactor = clamp( vGloss.x, 0.05, 1.0 );'],
      ['#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = clamp( vGloss.y, 0.0, 1.0 );'],
      [
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
int finish = int( vGloss.z + 0.5 );
vec3 lensGlow = vec3( 0.0 );
float slope = flutes( vFluteAt );
if ( finish == ${FINISH.glass} ) {
  seeCabin( diffuseColor.rgb, carThrough );
} else if ( finish == ${FINISH.headlight} || finish == ${FINISH.lens} ) {
  // 直紋把反射打散；頭燈後面是反光碗，尾燈是透光的紅塑膠。
  normal = normalize( normal + 0.3 * slope * vFluteAxis );
  float row = abs( fract( vCarPos.y / 0.034 ) - 0.5 );
  if ( finish == ${FINISH.headlight} ) {
    metalnessFactor = 0.6;
    diffuseColor.rgb = vec3( 0.86, 0.88, 0.9 ) * ( 0.85 + 0.15 * slope );
  } else {
    diffuseColor.rgb *= 0.62 + 0.2 * slope + 0.3 * ( 1.0 - smoothstep( 0.3, 0.5, row ) );
    lensGlow = diffuseColor.rgb * 0.05;
  }
}
if ( finish != ${FINISH.glass} ) {
  ${DUST}
}`,
      ],
      ['#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += lensGlow;'],
      [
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
      ],
    ]);
  });
}
