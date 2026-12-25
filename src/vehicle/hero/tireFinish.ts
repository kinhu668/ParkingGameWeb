// 跑車輪胎的材質：幾何是光面的，胎面的溝、胎壁的細圈與凸起的花紋都在著色器裡畫（法線＋明暗），遠到分不清就淡掉。
// 花紋不是字，也不像任何牌子。輪軸沿本地 X。
import { MeshStandardMaterial, Vector4 } from 'three';
import { replaceOnce } from '../../materials/shaderPatch';
import type { PlayerCar } from '../playerCars';

/** 胎面花紋一格大約多長。 */
const PITCH_M = 0.034;

const FRAGMENT = /* glsl */ `
varying vec3 vTirePos;
uniform mat3 normalMatrix;
uniform vec4 uTire; // 胎寬的一半、輪圈半徑、輪胎半徑、一圈幾格花紋
float tireHash( float n ) { return fract( sin( n * 91.345 ) * 47453.5453 ); }
// 離中心線 distance 的一道溝：half 是溝的半寬、soft 是邊緣多軟。
float slit( float distance, float halfWidth, float soft ) {
  return 1.0 - smoothstep( halfWidth - soft, halfWidth + soft, abs( distance ) );
}
// 胎面有多深（0 花塊、1 溝底）：q.x 橫向（公尺）、q.y 沿著胎面數到第幾格。
float treadDepth( vec2 q, float soft ) {
  float w = uTire.x;
  float a = abs( q.x );
  float pitch = 6.2831853 * uTire.z / uTire.w;
  // 兩道寬的直溝、中央一道窄的。
  float depth = max( slit( a - 0.34 * w, 0.0048, soft ), slit( q.x + 0.02 * w, 0.0022, soft ) );
  // 胎肩的斜溝：往外彎，左右錯開半格；兩道之間一條細縫。
  float bend = q.y + ( q.x > 0.0 ? 0.5 : 0.0 ) - 9.0 * a - 26.0 * a * a;
  float shoulder = smoothstep( 0.34 * w, 0.4 * w, a );
  depth = max( depth, shoulder * slit( ( fract( bend ) - 0.5 ) * pitch, 0.0026, soft ) );
  depth = max( depth, 0.7 * shoulder * smoothstep( 0.97 * w, 0.85 * w, a ) * slit( ( fract( bend + 0.5 ) - 0.5 ) * pitch, 0.0008, soft ) );
  // 中間兩條花塊上的短斜縫，從直溝切進來。
  float rib = smoothstep( 0.12 * w, 0.16 * w, a ) * smoothstep( 0.36 * w, 0.32 * w, a );
  return max( depth, rib * slit( ( fract( q.y + 12.0 * q.x ) - 0.5 ) * pitch, 0.0013, soft ) );
}
// 胎壁凸起多少（公尺）：v 是輪圈到胎面的比例、turnAt 是繞了幾分之幾圈。
float wallHeight( float v, float turnAt, float r, float soft ) {
  float rows = uTire.z - uTire.y;
  float height = 0.0;
  // 靠胎肩的三條細稜、花紋上下各一條線。
  for ( int i = 0; i < 3; i ++ ) {
    height += slit( ( v - 0.79 - 0.045 * float( i ) ) * rows, 0.0009, soft );
  }
  height += slit( ( v - 0.3 ) * rows, 0.0007, soft ) + slit( ( v - 0.7 ) * rows, 0.0007, soft );
  // 兩段大的、兩段小的凸塊：寬窄、上下都不一樣，看得出有壓花但讀不出字。
  float quarter = turnAt * 4.0;
  bool big = mod( floor( quarter ), 2.0 ) < 0.5;
  float along = ( fract( quarter ) - 0.5 ) * 1.5707963 * r;
  float size = big ? 0.017 : 0.0085;
  float cell = floor( along / size );
  float seed = cell + 31.0 * floor( quarter );
  float within = ( fract( along / size ) - 0.5 ) * size;
  float reach = step( abs( along ), big ? 0.085 : 0.07 );
  float halfHeight = ( big ? 0.15 : 0.07 ) * rows;
  float y = ( v - 0.5 ) * rows;
  float stroke = size * 0.36;
  float body = slit( within, stroke, soft ) * slit( y, halfHeight, soft );
  float cut = tireHash( seed ) < 0.75
    ? slit( within - ( tireHash( seed + 7.0 ) - 0.5 ) * stroke, stroke * 0.42, soft ) * slit( y - ( tireHash( seed + 3.0 ) - 0.5 ) * halfHeight * 1.4, halfHeight * 0.62, soft )
    : 0.0;
  return ( height + reach * max( body - cut, 0.0 ) ) * 0.0009;
}
`;

const PATTERN = /* glsl */ `
float tireOpen = 1.0;
{
  float r = length( vTirePos.yz );
  float turnAt = atan( vTirePos.z, vTirePos.y ) / 6.2831853 + 0.5;
  float pixel = length( fwidth( vTirePos ) );
  vec3 around = vec3( 0.0, - vTirePos.z, vTirePos.y ) / r;
  float soft = max( 0.0006, 0.7 * pixel );
  float v = ( r - uTire.y ) / ( uTire.z - uTire.y );
  vec3 slope = vec3( 0.0 );
  if ( v > 0.86 ) {
    float near = 1.0 - smoothstep( 0.0025, 0.009, pixel );
    vec2 q = vec2( vTirePos.x, turnAt * uTire.w );
    float pitch = 6.2831853 * uTire.z / uTire.w;
    float step = max( 0.0008, pixel );
    float depth = treadDepth( q, soft );
    float acrossSlope = ( treadDepth( q + vec2( step, 0.0 ), soft ) - depth ) / step;
    float aroundSlope = ( treadDepth( q + vec2( 0.0, step / pitch ), soft ) - depth ) / step;
    slope = near * 0.0011 * ( acrossSlope * vec3( 1.0, 0.0, 0.0 ) + aroundSlope * around );
    // 遠到分不清的時候是平均的深淺；接觸路面的花塊表面沾著灰。
    float worn = smoothstep( 0.95, 0.985, v );
    diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.03, 0.028, 0.026 ), 0.8 * worn );
    tireOpen = 1.0 - 0.8 * mix( 0.2 * worn, depth, near );
    diffuseColor.rgb *= mix( 0.4, 1.0, tireOpen );
    roughnessFactor = mix( roughnessFactor, 0.95, worn );
  } else {
    float near = 1.0 - smoothstep( 0.0015, 0.005, pixel );
    float step = max( 0.0006, pixel );
    float rows = uTire.z - uTire.y;
    float height = wallHeight( v, turnAt, r, soft );
    float outSlope = ( wallHeight( v + step / rows, turnAt, r, soft ) - height ) / step;
    float aroundSlope = ( wallHeight( v, turnAt + step / ( 6.2831853 * r ), r, soft ) - height ) / step;
    slope = - near * ( outSlope * vec3( 0.0, vTirePos.yz / r ) + aroundSlope * around );
    diffuseColor.rgb *= 1.0 + near * 120.0 * height;
  }
  normal = normalize( normal + normalMatrix * slope );
}
`;

/** 輪胎：胎寬、輪圈與輪胎的半徑決定花紋的位置。 */
export function createTireMaterial({ tireWidthM, rimRadiusM, tireRadiusM }: PlayerCar): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ color: 0x131314, roughness: 0.78 });
  const pitches = Math.round((2 * Math.PI * tireRadiusM) / PITCH_M);
  const size = new Vector4(tireWidthM / 2, rimRadiusM, tireRadiusM, pitches);
  material.onBeforeCompile = (shader) => {
    shader.uniforms['uTire'] = { value: size };
    shader.vertexShader = replaceOnce(
      replaceOnce(shader.vertexShader, 'void main() {', 'varying vec3 vTirePos;\nvoid main() {'),
      '#include <project_vertex>',
      '#include <project_vertex>\nvTirePos = transformed;',
    );
    shader.fragmentShader = replaceOnce(
      replaceOnce(shader.fragmentShader, 'void main() {', `${FRAGMENT}\nvoid main() {`),
      '#include <normal_fragment_maps>',
      `#include <normal_fragment_maps>\n${PATTERN}`,
    );
    shader.fragmentShader = replaceOnce(
      shader.fragmentShader,
      '#include <aomap_fragment>',
      'reflectedLight.indirectDiffuse *= tireOpen;\nreflectedLight.indirectSpecular *= tireOpen;\nreflectedLight.directDiffuse *= tireOpen;',
    );
  };
  material.customProgramCacheKey = () => 'heroTire';
  return material;
}
