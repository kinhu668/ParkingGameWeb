// 外牆的小磁磚：95 × 45 公釐，直縫對齊，每一塊的深淺差一點點（1990 年代的公共建築）。畫在著色器裡，不多三角形。
import type { MeshStandardMaterial } from 'three';
import { extend, PATTERNS, replaceOnce } from './shaderPatch';

export function addWallTiles(material: MeshStandardMaterial): void {
  extend(material, 'wallTiles', (shader) => {
    shader.vertexShader = replaceOnce(
      replaceOnce(shader.vertexShader, 'void main() {', 'varying vec2 vWallTile;\nvoid main() {'),
      '#include <begin_vertex>',
      `#include <begin_vertex>
vec3 tileAt = ( modelMatrix * vec4( position, 1.0 ) ).xyz;
vWallTile = vec2( abs( normal.x ) > 0.5 ? tileAt.z : tileAt.x, tileAt.y );`,
    );
    shader.fragmentShader = replaceOnce(
      replaceOnce(shader.fragmentShader, 'void main() {', `varying vec2 vWallTile;\n${PATTERNS}\nvoid main() {`),
      '#include <color_fragment>',
      `#include <color_fragment>
{
  const vec2 size = vec2( 0.1, 0.05 );
  vec2 wide = fwidth( vWallTile );
  vec2 from = fract( vWallTile / size ) * size;
  float joint = max( cover( from.x, 0.0, 0.005, wide.x ), cover( from.y, 0.0, 0.005, wide.y ) );
  // 遠到分不出一塊一塊時，深淺平均掉。
  float seen = 1.0 - smoothstep( 0.35, 1.0, max( wide.x / size.x, wide.y / size.y ) );
  diffuseColor.rgb *= mix( 1.0, 0.9 + 0.2 * hash( floor( vWallTile / size ) ), seen ) * ( 1.0 - 0.4 * joint );
}`,
    );
  });
}
