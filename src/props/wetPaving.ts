// 下雨時的水泥地（人行道、車庫前的水泥、溝）：整片蒙著一層水膜，映出上面的燈，粗糙的表面把倒影沿畫面上下拉長。
// 用的就是地面那一張倒影貼圖（render/groundReflection.ts）；人行道高 6 吋，拉長之後看不出差別。
// 拉長靠貼圖的各向異性過濾：給它一個上下很長的範圍，顯示卡自己取平均。
import type { MeshStandardMaterial } from 'three';
import { replaceOnce } from '../materials/shaderPatch';
import type { GroundReflectionUniforms } from '../render/groundReflection';

const PARS = /* glsl */ `
uniform sampler2D wetReflection;
uniform mat4 wetReflectionMatrix;
uniform vec3 wetReflectionUp;
uniform float wetReflectionStrength;
`;

// geometryViewDir、geometryNormal 與 wetUp（地面的上方）都在視角座標。
const FILM = /* glsl */ `
{
	vec3 wetAt = ( ( vec4( geometryPosition, 1.0 ) - viewMatrix[ 3 ] ) * viewMatrix ).xyz;
	vec3 wetUp = ( viewMatrix * vec4( wetReflectionUp, 0.0 ) ).xyz;
	// 水膜厚薄不一：髒的地方積得多。
	float wetFilm = mix( 0.55, 1.15, texture2D( uSurfOverlayMap, wetAt.xz * 0.21 ).r ) * smoothstep( 0.6, 0.95, dot( geometryNormal, wetUp ) );
	wetFilm *= mix( 0.06, 0.8, pow( 1.0 - saturate( dot( geometryViewDir, wetUp ) ), 3.0 ) );
	vec4 wetClip = wetReflectionMatrix * vec4( wetAt.x, 0.0, wetAt.z, 1.0 );
	vec2 wetUv = wetClip.xy / wetClip.w + ( normal - geometryNormal ).xy * 0.05;
	// 一短一長兩段疊起來，中間亮、往兩頭淡掉。
	vec3 wetMirror = 0.5 * textureGrad( wetReflection, wetUv, vec2( 0.006, 0.0 ), vec2( 0.0, 0.05 ) ).rgb
		+ 0.5 * textureGrad( wetReflection, wetUv, vec2( 0.012, 0.0 ), vec2( 0.0, 0.2 ) ).rgb;
	reflectedLight.indirectDiffuse *= 1.0 - wetFilm;
	reflectedLight.indirectSpecular = mix( reflectedLight.indirectSpecular, wetMirror * wetFilm, wetReflectionStrength );
}
`;

/** 讓一個庫材質（surfaceMaterial.ts，要有髒污疊加的）映出地面的倒影。 */
export function mirrorWetPaving(material: MeshStandardMaterial, { texture, matrix, up, strength }: GroundReflectionUniforms): void {
  const [patchSurface, surfaceKey] = [material.onBeforeCompile.bind(material), material.customProgramCacheKey.bind(material)];
  material.onBeforeCompile = (shader, renderer) => {
    patchSurface(shader, renderer);
    Object.assign(shader.uniforms, { wetReflection: texture, wetReflectionMatrix: matrix, wetReflectionUp: up, wetReflectionStrength: strength });
    shader.fragmentShader = replaceOnce(replaceOnce(shader.fragmentShader, 'void main() {', `${PARS}\nvoid main() {`), 'vec3 totalDiffuse =', `${FILM}\nvec3 totalDiffuse =`);
  };
  material.customProgramCacheKey = () => `${surfaceKey()}:wet`;
}
