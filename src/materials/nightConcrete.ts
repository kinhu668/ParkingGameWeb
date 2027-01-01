// 夜裡的水泥（5-7 的高架匝道，props/restRamps.ts）：在場地光（render/lightBake.ts）的範圍外，照到多少光已經乘在頂點顏色裡，
// 這裡只畫表面：一大片一大片的深淺、一塊一塊澆的接縫、模板的橫線、雨水流下來的痕跡；霧跟天邊的港灣同一種（harbourNight.ts）。
// 貼圖座標是公尺：u 沿著牆面橫著走，v 從這一面的上緣往下量。
import { BufferAttribute, MeshBasicMaterial, type BufferGeometry } from 'three';
import type { VehicleDetail } from '../render/quality';
import { HAZE } from './harbourNight';
import { extend, PATTERNS, replaceOnce } from './shaderPatch';

/** 一種表面：每隔幾公尺一道直的接縫、雨痕多重（0–1）、每隔幾公尺一道橫線；0 = 沒有。 */
export type Wear = readonly [seams: number, streaks: number, lifts: number];
/** 沒有花樣的東西（鋼管、車、燈）。 */
export const SMOOTH: Wear = [0, 0, 0];
/** 柏油路面：u 是走了多遠、v 是離中線多遠，畫車道線。 */
export const ROAD: Wear = [0, -1, 0];

export function weathered(geometry: BufferGeometry, wear: Wear): BufferGeometry {
  const { count } = geometry.getAttribute('position');
  return geometry.setAttribute('wear', new BufferAttribute(new Float32Array(Array.from({ length: count }, () => wear).flat()), 3));
}

const SURFACE = /* glsl */ `
#include <color_fragment>
{
  vec2 wide = max( fwidth( vAt ), vec2( 1e-3 ) );
  float tone = 0.8 + 0.26 * noise( vAt * vec2( 0.13, 0.3 ) ) + 0.14 * noise( vAt * vec2( 0.8, 1.0 ) + 17.0 );
  #ifdef FINE
    tone += 0.12 * ( noise( vAt * 4.7 + 3.0 ) - 0.5 );
  #endif
  vec3 stain = vec3( 1.0 );
  if ( vWear.x > 0.0 ) {
    float block = vAt.x / vWear.x;
    float seam = cover( abs( fract( block - 0.5 ) - 0.5 ) * vWear.x, -1.0, 0.04, wide.x );
    tone *= ( 0.93 + 0.14 * hash( vec2( floor( block ), vWear.x ) ) ) * ( 1.0 - 0.45 * seam );
  }
  if ( vWear.y > 0.0 ) {
    // 一條一條往下流的黑痕：上緣最深，流一兩公尺就淡了。
    float run = smoothstep( 0.42, 0.9, noise( vec2( vAt.x * 1.7, vAt.y * 0.12 + 5.0 ) ) ) * ( 0.55 + 0.45 * noise( vec2( vAt.x * 0.21, 9.0 ) ) );
    stain = mix( stain, vec3( 0.52, 0.5, 0.45 ), vWear.y * run * exp( - 0.55 * max( vAt.y, 0.0 ) ) );
  }
  if ( vWear.z > 0.0 ) {
    tone *= 1.0 - 0.22 * cover( abs( fract( vAt.y / vWear.z - 0.5 ) - 0.5 ) * vWear.z, -1.0, 0.03, wide.y );
  }
  if ( vWear.y < 0.0 ) {
    // 兩邊的實線與中間 6 公尺一段的虛線。
    float line = max( cover( abs( vAt.y ), 3.75, 3.92, wide.y ), cover( vAt.y, -0.07, 0.07, wide.y ) * step( mod( vAt.x, 15.0 ), 6.0 ) );
    tone += 5.0 * line;
  }
  diffuseColor.rgb *= tone * stain;
}
`;

const FOG = /* glsl */ `
#ifdef USE_FOG
  gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, nightHaze( distance( cameraPosition, vWorld ), vWorld.y ) );
#endif
`;

/** 每一片幾何都要先經過 weathered。 */
export function createNightConcrete(detail: VehicleDetail): MeshBasicMaterial {
  const material = new MeshBasicMaterial({ vertexColors: true });
  material.defines = detail === 'high' ? { FINE: '' } : {};
  extend(material, 'nightConcrete', (shader) => {
    const varyings = 'varying vec2 vAt;\nvarying vec3 vWear;\nvarying vec3 vWorld;\n';
    const passed = 'vAt = uv;\nvWear = wear;\nvWorld = ( modelMatrix * vec4( position, 1.0 ) ).xyz;';
    shader.vertexShader = replaceOnce(shader.vertexShader, 'void main() {', `attribute vec3 wear;\n${varyings}void main() {\n${passed}`);
    shader.fragmentShader = replaceOnce(shader.fragmentShader, 'void main() {', `${varyings}${PATTERNS}\n#ifdef USE_FOG\n${HAZE}#endif\nvoid main() {`);
    shader.fragmentShader = replaceOnce(shader.fragmentShader, '#include <color_fragment>', SURFACE);
    shader.fragmentShader = replaceOnce(shader.fragmentShader, '#include <fog_fragment>', FOG);
  });
  return material;
}
