// 落在地上與漂在水上的櫻花花瓣：畫在著色器裡，不加幾何。
import { Color, type Material } from 'three';
import type { VehicleDetail } from '../render/quality';
import { extend, glslFloat, PATTERNS, replaceOnce } from './shaderPatch';

/** 花瓣的顏色（effects/petals.ts 飄著的也是這個）。 */
export const PETAL_COLOR = 0xf0d3d9;
export const PETAL_RGB = `vec3( ${new Color(PETAL_COLOR).toArray().map(glslFloat).join(', ')} )`;

/** 一格一片，一格 4.5 公分。 */
const CELL_M = 0.045;

/**
 * petalCover( p, share )：平面上的 p（公尺）被花瓣蓋住幾成；share 是有幾成的格子有花瓣。
 * 遠到一個像素蓋住好幾格時，一格放大一倍、兩倍（看起來是一小撮），再遠就是平均的顏色，不會閃。
 */
export function petalPattern(detail: VehicleDetail): string {
  const layers = detail === 'high' ? 'max( petals( p / size, share ), petals( p.yx / ( 0.8 * size ) + 5.5, share * share ) )' : 'petals( p / size, share )';
  return /* glsl */ `${PATTERNS}
float petals( vec2 p, float share ) {
	vec2 cell = floor( p );
	float turn = 6.2832 * hash( cell + 17.3 );
	vec2 off = p - cell - 0.5 - 0.12 * vec2( cos( 3.0 * turn ), sin( 5.0 * turn ) );
	off = vec2( off.x * cos( turn ) + off.y * sin( turn ), off.y * cos( turn ) - off.x * sin( turn ) );
	return step( hash( cell ), share ) * ( 1.0 - smoothstep( 0.8, 1.0, length( off / vec2( 0.38, 0.27 ) ) ) );
}
float petalLayer( vec2 p, float share, float size ) {
	return ${layers};
}
float petalCover( vec2 p, float share ) {
	float wide = length( fwidth( p ) ) / ${glslFloat(CELL_M)};
	float level = clamp( log2( 2.0 * wide ), 0.0, 2.0 );
	float size = ${glslFloat(CELL_M)} * exp2( floor( level ) );
	// 格子揉歪，才不會排成一行一行的點。
	p += 0.07 * vec2( noise( 7.0 * p ), noise( 7.0 * p.yx + 9.0 ) );
	float cover = mix( petalLayer( p, share, size ), petalLayer( p, share, 2.0 * size ), ${detail === 'high' ? 'fract( level )' : '0.0'} );
	return mix( cover, share * ( 0.32 + 0.3 * share ), smoothstep( 2.0, 6.0, wide ) );
}
`;
}

/**
 * 地面的材質加上散落的花瓣：到處都有幾片，路緣、牆腳邊積成一條一條。直立的面上沒有。
 * @param along 積著花瓣的那幾條南北向的線（世界的 x，公尺）
 */
export function addPetalLitter(material: Material, along: readonly number[], detail: VehicleDetail): void {
  extend(material, `petals ${detail} ${along.join()}`, (shader) => {
    shader.vertexShader = replaceOnce(
      replaceOnce(shader.vertexShader, 'void main() {', 'varying vec3 vLitter;\nvoid main() {'),
      '#include <begin_vertex>',
      '#include <begin_vertex>\nvLitter = vec3( ( modelMatrix * vec4( position, 1.0 ) ).xz, ( modelMatrix * vec4( normal, 0.0 ) ).y );',
    );
    const edge = along.map((x) => `abs( p.x - ${glslFloat(x)} )`).reduce((nearest, line) => `min( ${nearest}, ${line} )`);
    shader.fragmentShader = replaceOnce(
      replaceOnce(
        shader.fragmentShader,
        'void main() {',
        `varying vec3 vLitter;
${petalPattern(detail)}
float litter( vec2 p ) {
	float heap = exp( - 4.0 * ${edge} ) * smoothstep( 0.25, 0.65, noise( vec2( p.x * 0.7 + 40.0, p.y * 0.4 ) ) );
	return min( 0.015 + 0.06 * smoothstep( 0.45, 0.9, noise( p * vec2( 1.1, 0.5 ) ) ) + 1.1 * heap, 0.95 );
}
void main() {`,
      ),
      '#include <lights_physical_fragment>',
      `{
	float petal = step( 0.7, vLitter.z ) * petalCover( vLitter.xy, litter( vLitter.xy ) );
	diffuseColor.rgb = mix( diffuseColor.rgb, ${PETAL_RGB}, petal );
	roughnessFactor = mix( roughnessFactor, 0.8, petal );
}
#include <lights_physical_fragment>`,
    );
  });
}
