// 冬天晚上河面與溫泉上的熱氣：一團一團慢慢升、散開、淡掉。面向鏡頭的直立薄片，燈旁邊的比較亮。
// 每一團在每一刻的樣子只由時間決定，全部在著色器裡算：一個 draw call，處理器不用做事。
import { BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial, type IUniform } from 'three';
import { createRng } from '../core/rng';
import { ftToM, mToFt } from '../core/units';
import { glslFloat } from '../materials/shaderPatch';
import { SKIP_AMBIENT_OCCLUSION } from '../render/ambientOcclusionFlag';
import type { QualityLevel } from '../render/quality';
import type { SiteLight } from '../render/siteLight';
import type { SitePlan } from '../sites/sitePlan';

/** 各級畫質畫幾成。 */
const SHARE: Record<QualityLevel, number> = { low: 0.3, medium: 0.5, high: 1, ultra: 1 };

/** source：從哪裡冒出來、最後多大；puff：相位、活幾秒、升多高、多濃（都是公尺與秒）。 */
const vertexShader = (light: SiteLight | undefined): string => /* glsl */ `
${light?.dropLight ?? ''}
attribute vec4 source;
attribute vec4 puff;
uniform float time;
varying vec2 vAt;
varying vec4 vLit;
varying vec2 vDrift;
void main() {
	float age = fract( time / puff.y + puff.x );
	float size = source.w * ( 0.4 + 0.6 * age );
	vec3 at = source.xyz + vec3( 0.9 * age, puff.z * age + 0.7 * size, 0.25 * age );
	float away = distance( cameraPosition, at );
	// 剛冒出來與散掉的時候淡；貼著鏡頭的會蓋住整個畫面，不畫。
	float shown = smoothstep( 0.0, 0.3, age ) * ( 1.0 - smoothstep( 0.4, 1.0, age ) )
		* smoothstep( source.w, source.w + 4.0, away ) * ( 1.0 - smoothstep( 45.0, 75.0, away ) );
	vLit = vec4( 0.055, 0.065, 0.09, puff.w * shown );
	${light === undefined ? 'vLit.rgb *= 2.5;' : `vLit.rgb += 0.3 * min( siteRainLight( at * ${glslFloat(mToFt(1))} ), vec3( 2.5 ) );`}
	vAt = position.xy;
	vDrift = vec2( 31.0 * puff.x, 17.0 * puff.x - 1.6 * age );
	vec3 side = normalize( vec3( viewMatrix[ 0 ][ 0 ], 0.0, viewMatrix[ 2 ][ 0 ] ) );
	gl_Position = projectionMatrix * viewMatrix * vec4( at + size * ( side * position.x + vec3( 0.0, 0.8 * position.y, 0.0 ) ), 1.0 );
}
`;

const FRAGMENT_SHADER = /* glsl */ `
varying vec2 vAt;
varying vec4 vLit;
varying vec2 vDrift;
float dice( vec2 at ) { return fract( sin( dot( at, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ); }
float cloud( vec2 at ) {
	vec2 cell = floor( at );
	vec2 f = fract( at );
	f = f * f * ( 3.0 - 2.0 * f );
	return mix( mix( dice( cell ), dice( cell + vec2( 1.0, 0.0 ) ), f.x ), mix( dice( cell + vec2( 0.0, 1.0 ) ), dice( cell + 1.0 ), f.x ), f.y );
}
void main() {
	float wisp = 0.6 * cloud( 1.7 * vAt + vDrift ) + 0.4 * cloud( 4.1 * vAt + 2.0 * vDrift );
	float body = 1.0 - smoothstep( 0.1, 1.0, length( vAt ) );
	gl_FragColor = vec4( vLit.rgb, vLit.a * body * smoothstep( 0.25, 0.8, wisp ) );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}
`;

/**
 * @param time 累積的時間（秒）；定格就停住
 * @param light 場地的燈光；不給 = 整片一樣亮
 */
export function createSteam(steam: NonNullable<SitePlan['steam']>, level: QualityLevel, seed: number, time: IUniform<number>, light: SiteLight | undefined): Mesh {
  const rng = createRng(seed);
  const between = (low: number, high: number): number => low + (high - low) * rng();
  const [source, puff]: [number[], number[]] = [[], []];
  for (const { rect: [west, north, east, south], heightFt, puffs, sizeFt, riseFt, strength } of steam) {
    for (let index = 0; index < puffs * SHARE[level]; index += 1) {
      source.push(ftToM(between(west, east)), ftToM(heightFt), ftToM(between(north, south)), ftToM(sizeFt) * between(0.7, 1.2));
      puff.push(rng(), between(7, 13), ftToM(riseFt) * between(0.7, 1.2), strength * between(0.6, 1));
    }
  }
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.setAttribute('source', new InstancedBufferAttribute(new Float32Array(source), 4));
  geometry.setAttribute('puff', new InstancedBufferAttribute(new Float32Array(puff), 4));
  const mesh = new Mesh(
    geometry,
    new ShaderMaterial({ uniforms: { ...light?.uniforms, time }, vertexShader: vertexShader(light), fragmentShader: FRAGMENT_SHADER, transparent: true, depthWrite: false }),
  );
  mesh.name = 'steam';
  // 位置都在著色器裡：幾何自己的包圍球沒有意義，算遮蔽的那一遍也畫不對。
  mesh.frustumCulled = false;
  mesh.userData[SKIP_AMBIENT_OCCLUSION] = true;
  return mesh;
}
