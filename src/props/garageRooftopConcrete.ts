// 3-4 頂樓的兩種水泥：模板灌出來的牆（一片一片的模板縫、一排一排的鐵絲孔），與掃帚紋的甲板（伸縮縫、坡道上一道一道的止滑溝）。
// 縫、孔、溝都在著色器裡算：幾百條不用三角形，比像素細的時候只是淡掉，鏡頭移動也不會閃。
import { DoubleSide, type Material, type MeshStandardMaterial } from 'three';
import { extend, glslFloat, replaceOnce } from '../materials/shaderPatch';
import { createScenerySurface } from '../materials/surfaceMaterial';
import { BETWEEN, DOWNSTAIRS, RAMP_END, WEST } from './garageRooftopKit';

const LINE = /* glsl */ `
// 每隔 pitch 一條 thin 寬的線：一個像素（中心在 x、寬 wide）有幾成在線上。
float kLine( float x, float pitch, float thin, float wide ) {
  float off = abs( fract( x / pitch + 0.5 ) - 0.5 ) * pitch;
  return clamp( min( off + 0.5 * wide, 0.5 * thin ) - max( off - 0.5 * wide, - 0.5 * thin ), 0.0, wide ) / wide;
}
// 線的兩邊往線裡斜：法線往哪邊偏。
float kLean( float x, float pitch ) {
  return - sign( fract( x / pitch + 0.5 ) - 0.5 );
}
void main() {`;

/** 牆：8 ft 一片的模板，每一片的顏色差一點；一次灌 5 ft 高；鐵絲孔離縫 2 ft、上下兩排。 */
const CAST_FRAGMENT = /* glsl */ `
if ( abs( sN.y ) < 0.5 ) {
  bool kIsX = abs( sN.x ) > abs( sN.z );
  vec2 kAt = 3.28084 * vec2( kIsX ? sP.z : sP.x, sP.y );
  vec2 kPixel = max( fwidth( kAt ), vec2( 1e-4 ) );
  vec2 kForm = floor( kAt / vec2( 8.0, 5.0 ) );
  float kTone = fract( sin( dot( kForm, vec2( 12.9898, 78.233 ) ) + ( kIsX ? 3.1 : 0.0 ) ) * 43758.5453 );
  float kSeam = kLine( kAt.x, 8.0, 0.05, kPixel.x );
  float kLift = kLine( kAt.y, 5.0, 0.06, kPixel.y );
  vec2 kTie = vec2( ( fract( kAt.x / 4.0 ) - 0.5 ) * 4.0, abs( mod( kAt.y, 5.0 ) - 1.75 ) - 1.0 );
  float kWide = max( kPixel.x, kPixel.y );
  float kHole = smoothstep( 0.075 + 0.6 * kWide, 0.075 - 0.6 * kWide, length( kTie ) ) * min( 1.0, 0.15 / kWide );
  diffuseColor.rgb *= ( 0.9 + 0.18 * kTone ) * ( 1.0 - 0.42 * kSeam ) * ( 1.0 - 0.3 * kLift ) * ( 1.0 - 0.5 * kHole );
  float kTilt = 1.2 * kSeam * kLean( kAt.x, 8.0 ) * min( 1.0, 0.05 / kPixel.x );
  sG += kIsX ? vec3( 0.0, 0.0, kTilt ) : vec3( kTilt, 0.0, 0.0 );
}
vec3 sBase =`;

/** 離最近的一條坡道的中線多遠。 */
const ACROSS_RAMP = [...BETWEEN, ...DOWNSTAIRS].map(([x0, x1]) => `abs( kAt.x - ( ${glslFloat((x0 + x1) / 2)} ) )`).reduce((nearest, ramp) => `min( ${nearest}, ${ramp} )`);
/** 甲板：18.75 × 18 ft 一塊的伸縮縫，灌著黑色的填縫膠；四條坡道是橫的止滑溝，離牆半尺就停。 */
const DECK_FRAGMENT = /* glsl */ `
if ( sN.y > 0.5 ) {
  vec2 kAt = 3.28084 * sP.xz;
  vec2 kPixel = max( fwidth( kAt ), vec2( 1e-4 ) );
  float kAcross = ${ACROSS_RAMP};
  if ( kAcross < 6.0 && abs( kAt.y ) < ${glslFloat(RAMP_END)} ) {
    float kGroove = kLine( kAt.y, 0.75, 0.085, kPixel.y ) * smoothstep( 5.5, 5.4, kAcross ) * smoothstep( ${glslFloat(RAMP_END - 0.2)}, ${glslFloat(RAMP_END - 0.3)}, abs( kAt.y ) );
    diffuseColor.rgb *= 1.0 - 0.5 * kGroove;
    sG.z += 1.5 * kGroove * kLean( kAt.y, 0.75 ) * min( 1.0, 0.085 / kPixel.y );
  } else {
    vec2 kFrom = kAt - vec2( ${glslFloat(WEST)}, 0.0 );
    vec2 kSize = vec2( 18.75, ${glslFloat(RAMP_END)} );
    float kSeal = max( kLine( kFrom.x, kSize.x, 0.07, kPixel.x ), kLine( kFrom.y, kSize.y, 0.07, kPixel.y ) );
    float kEdge = max( kLine( kFrom.x, kSize.x, 0.3, kPixel.x ), kLine( kFrom.y, kSize.y, 0.3, kPixel.y ) );
    vec2 kSlab = floor( kFrom / kSize );
    // 一塊一塊不同天灌的：深淺差一點。
    diffuseColor.rgb *= 0.95 + 0.1 * fract( sin( dot( kSlab, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 );
    diffuseColor.rgb *= ( 1.0 - 0.12 * kEdge ) * ( 1.0 - 0.72 * kSeal );
  }
}
vec3 sBase =`;

function patched(material: MeshStandardMaterial, name: string, fragment: string): Material {
  extend(material, name, (shader) => {
    shader.fragmentShader = replaceOnce(replaceOnce(shader.fragmentShader, 'void main() {', LINE), 'vec3 sBase =', fragment);
  });
  return material;
}

/** 清水模的牆：細砂面，凹凸要淺，貼著牆開的時候才不會像海綿；整面全霧面（粗糙度 2，見 createTowerPaint）。 */
export const createCastWall = (): Material =>
  patched(
    createScenerySurface('pavement', { color: 0xffffff, roughness: 2, normalScale: 0.14, overlays: { dirt: 0.55, streaks: 0.5, oil: 0, tireMarks: 0 }, parameters: { vertexColors: true, shadowSide: DoubleSide } }),
    'rooftopWall',
    CAST_FRAGMENT,
  );

/** 甲板：塗過防水層、磨舊的掃帚紋水泥。胎痕與機油自己畫（garageRooftopDeck.ts），庫裡的每隔幾尺就重複一次。 */
export const createDeckSurface = (): Material =>
  patched(createScenerySurface('pavement', { color: 0x87857f, roughness: 0.78, normalScale: 0.45, overlays: { dirt: 0.55, streaks: 0, oil: 0, tireMarks: 0 }, parameters: { shadowSide: DoubleSide } }), 'rooftopDeck', DECK_FRAGMENT);
