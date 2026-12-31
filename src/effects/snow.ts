// 飄下來的雪：鏡頭周圍一個方塊裡的雪片，釘在世界座標上（用方塊的邊長取餘數繞回來），車開動時雪不會跟著走。
// 每一片在每一刻的位置只由時間決定，全部在頂點著色器裡算：一個 draw call，處理器不用做事。
import { BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial, type IUniform } from 'three';
import { createRng } from '../core/rng';
import { mToFt } from '../core/units';
import { glslFloat } from '../materials/shaderPatch';
import { SKIP_AMBIENT_OCCLUSION } from '../render/ambientOcclusionFlag';
import type { QualityLevel } from '../render/quality';
import type { SiteLight } from '../render/siteLight';

/** 方塊的邊長（公尺）。 */
const BOX_M = 30;
/** 離鏡頭這麼近以內的不畫（會變成一大塊白點），到後面那個距離才整片看得到（公尺）。 */
const NEAR_M = [2, 4.5] as const;
const COUNT: Record<QualityLevel, number> = { low: 1000, medium: 2000, high: 5000, ultra: 8000 };

/** flake：方塊裡的位置（0–1）與這一片自己的亂數。 */
const vertexShader = (light: SiteLight | undefined): string => /* glsl */ `
${light?.dropLight ?? ''}
attribute vec4 flake;
uniform float time;
varying vec2 vAt;
varying vec4 vLit;
void main() {
	vec3 at = flake.xyz * ${glslFloat(BOX_M)} + vec3( 0.45, - 1.0 - 0.7 * flake.w, 0.2 ) * time;
	at.xz += 0.22 * vec2( sin( 1.4 * time + 40.0 * flake.w ), cos( 1.1 * time + 70.0 * flake.w ) );
	at = cameraPosition + mod( at - cameraPosition + ${glslFloat(BOX_M / 2)}, ${glslFloat(BOX_M)} ) - ${glslFloat(BOX_M / 2)};
	float away = distance( cameraPosition, at );
	// 遠的畫大一點、淡一點，不會細到一閃一閃。
	float real = 0.008 + 0.008 * fract( 7.0 * flake.w );
	float size = max( real, 0.0012 * away );
	float shown = smoothstep( ${glslFloat(NEAR_M[0])}, ${glslFloat(NEAR_M[1])}, away ) * ( 1.0 - smoothstep( ${glslFloat(0.36 * BOX_M)}, ${glslFloat(0.5 * BOX_M)}, away ) );
	vLit = vec4( 0.1, 0.12, 0.17, 0.95 * shown * real / size );
	${light === undefined ? 'vLit.rgb *= 2.5;' : `vLit.rgb += 0.55 * min( siteRainLight( at * ${glslFloat(mToFt(1))} ), vec3( 4.0 ) );`}
	vAt = position.xy;
	vec4 mvPosition = viewMatrix * vec4( at, 1.0 );
	mvPosition.xy += position.xy * size;
	gl_Position = projectionMatrix * mvPosition;
}
`;

const FRAGMENT_SHADER = /* glsl */ `
varying vec2 vAt;
varying vec4 vLit;
void main() {
	gl_FragColor = vec4( vLit.rgb, vLit.a * ( 1.0 - smoothstep( 0.3, 1.0, length( vAt ) ) ) );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}
`;

/**
 * @param time 累積的時間（秒）；定格就停住
 * @param light 場地的燈光：燈下、車燈前面的雪比較亮；不給 = 整片一樣亮
 */
export function createSnow(level: QualityLevel, seed: number, time: IUniform<number>, light: SiteLight | undefined): Mesh {
  const rng = createRng(seed);
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.setAttribute('flake', new InstancedBufferAttribute(Float32Array.from({ length: 4 * COUNT[level] }, rng), 4));
  const mesh = new Mesh(
    geometry,
    new ShaderMaterial({ uniforms: { ...light?.uniforms, time }, vertexShader: vertexShader(light), fragmentShader: FRAGMENT_SHADER, transparent: true, depthWrite: false }),
  );
  mesh.name = 'snow';
  // 位置都在著色器裡：幾何自己的包圍球沒有意義，算遮蔽的那一遍也畫不對。
  mesh.frustumCulled = false;
  mesh.userData[SKIP_AMBIENT_OCCLUSION] = true;
  return mesh;
}
