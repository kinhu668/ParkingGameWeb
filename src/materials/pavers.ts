// 人行道的小磚：20 × 10 公分，東西向排，每一排錯開半塊，每一塊的深淺與冷暖差一點（日本的街）。畫在著色器裡，不多三角形。
import type { MeshStandardMaterial } from 'three';
import { extend, PATTERNS, replaceOnce } from './shaderPatch';

/** 鋪面的材質加上小磚：頂點屬性 paver 是 1 的地方才有。 */
export function addPavers(material: MeshStandardMaterial): void {
  extend(material, 'pavers', (shader) => {
    shader.vertexShader = replaceOnce(
      replaceOnce(shader.vertexShader, 'void main() {', 'attribute float paver;\nvarying vec3 vPaver;\nvoid main() {'),
      '#include <begin_vertex>',
      '#include <begin_vertex>\nvPaver = vec3( ( modelMatrix * vec4( position, 1.0 ) ).xz, paver );',
    );
    shader.fragmentShader = replaceOnce(
      replaceOnce(shader.fragmentShader, 'void main() {', `varying vec3 vPaver;\n${PATTERNS}\nvoid main() {`),
      '#include <color_fragment>',
      `#include <color_fragment>
if ( vPaver.z > 0.5 ) {
  const vec2 size = vec2( 0.2, 0.1 );
  vec2 grid = vPaver.xy / size;
  grid.x += 0.5 * mod( floor( grid.y ), 2.0 );
  vec2 wide = fwidth( vPaver.xy );
  // 縫：5 公釐，比像素細就只是變淡。
  vec2 from = fract( grid ) * size;
  float joint = max( cover( from.x, 0.0, 0.005, wide.x ), cover( from.y, 0.0, 0.005, wide.y ) );
  // 遠到分不出一塊一塊時，深淺平均掉。
  float seen = 1.0 - smoothstep( 0.35, 1.0, max( wide.x / size.x, wide.y / size.y ) );
  vec2 brick = floor( grid );
  vec3 tint = mix( vec3( 0.97, 1.0, 1.04 ), vec3( 1.06, 0.99, 0.9 ), hash( brick + 31.7 ) );
  diffuseColor.rgb *= mix( vec3( 1.0 ), ( 0.82 + 0.34 * hash( brick ) ) * tint, seen ) * ( 1.0 - 0.5 * joint );
}`,
    );
  });
}
