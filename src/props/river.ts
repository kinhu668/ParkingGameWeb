// 5-2、5-5 的河：兩岸石牆中間一片平的水，慢慢往南流。有落櫻的關，花瓣順著水漂成一條一條的，牆腳下積得最多。
// 還是標準材質：天空與兩岸的倒影來自環境貼圖，太陽、霧與色調分級照常作用。著色器裡的座標是世界的公尺。
// 低、中畫質的環境貼圖只有天空，倒影會是一整片深藍：調成石牆的灰色，有花的帶一點粉。
import { Mesh, MeshStandardMaterial, PlaneGeometry, type IUniform } from 'three';
import { ftToM } from '../core/units';
import { PETAL_RGB, petalPattern } from '../materials/petalLitter';
import { glslFloat, replaceOnce } from '../materials/shaderPatch';
import { DRAW_ORDER } from '../render/drawOrder';
import type { VehicleDetail } from '../render/quality';
import type { SitePlan } from '../sites/sitePlan';

type RiverPlan = NonNullable<SitePlan['river']>;

/** 水面往南北各畫多遠。 */
const REACH_FT = 1200;

const head = (detail: VehicleDetail): string => /* glsl */ `
uniform float time;
varying vec2 vRiver;
${petalPattern(detail)}
#ifdef RIVER_PETALS
// 水面有幾成蓋著花瓣：順著水流拉長的一條一條，靠岸的地方多。
float raft( vec2 p ) {
	float lane = noise( vec2( p.x * 0.6 + 1.6 * noise( vec2( 3.0, p.y * 0.07 ) ), p.y * 0.06 ) );
	float clump = noise( p * vec2( 1.4, 0.4 ) + 7.0 );
	float bank = 0.42 * exp( - 0.8 * min( vRiver.x - WEST, EAST - vRiver.x ) );
	return 0.012 + 0.85 * smoothstep( 0.52, 1.0, 0.6 * lane + 0.4 * clump + bank );
}
#endif
float ripple( vec2 p ) {
	#ifndef RIVER_PETALS
		// 晚上有燈的倒影，沒有花瓣蓋著：水紋轉個方向、扭歪，從上面看才不是一格一格的。
		p += vec2( 0.9, - 0.6 ) * noise( p * 0.8 - vec2( 0.0, 0.5 * time ) );
		p = mat2( 0.82, 0.57, - 0.57, 0.82 ) * p;
	#endif
	float height = noise( p * vec2( 1.9, 1.1 ) - vec2( 0.0, 0.8 * time ) );
	#ifdef RIVER_HIGH
		height += 0.45 * noise( p * vec2( 5.7, 3.9 ) + vec2( 0.35 * time, - 1.9 * time ) );
	#endif
	return height;
}
`;

const COLOR = /* glsl */ `
#include <color_fragment>
float petal = 0.0;
#ifdef RIVER_PETALS
	vec2 drift = vRiver - vec2( 0.0, 0.24 * time );
	petal = petalCover( drift, raft( drift ) );
	diffuseColor.rgb = mix( diffuseColor.rgb, ${PETAL_RGB}, petal );
#endif
`;

const ROUGHNESS = /* glsl */ `
#include <roughnessmap_fragment>
roughnessFactor = mix( roughnessFactor, 0.85, petal );
`;

const NORMAL = /* glsl */ `
#include <normal_fragment_maps>
{
	float here = ripple( vRiver );
	vec2 slope = vec2( ripple( vRiver + vec2( 0.05, 0.0 ) ), ripple( vRiver + vec2( 0.0, 0.05 ) ) ) - here;
	slope *= 0.9 * ( 1.0 - 0.8 * petal ) / ( 1.0 + 6.0 * length( fwidth( vRiver ) ) );
	normal = normalize( ( viewMatrix * vec4( - slope.x, 1.0, - slope.y, 0.0 ) ).xyz );
}
`;

const LOW_REFLECTION = /* glsl */ `
#include <lights_fragment_maps>
#ifndef RIVER_HIGH
	radiance = mix( vec3( dot( radiance, vec3( 0.3, 0.6, 0.1 ) ) ), radiance, 0.25 );
	#ifdef RIVER_PETALS
		radiance *= vec3( 1.0, 0.88, 0.86 );
	#endif
#endif
`;

function createRiverMaterial({ x0, x1 }: RiverPlan, petals: boolean, detail: VehicleDetail, time: IUniform<number>): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ color: 0x33443a, roughness: 0.07 });
  const kinds = `${detail === 'high' ? '#define RIVER_HIGH\n' : ''}${petals ? '#define RIVER_PETALS\n' : ''}`;
  const banks = `#define WEST ${glslFloat(ftToM(x0))}\n#define EAST ${glslFloat(ftToM(x1))}\n`;
  material.onBeforeCompile = (shader) => {
    shader.uniforms['time'] = time;
    shader.vertexShader = replaceOnce(
      replaceOnce(shader.vertexShader, 'void main() {', 'varying vec2 vRiver;\nvoid main() {'),
      '#include <begin_vertex>',
      '#include <begin_vertex>\nvRiver = ( modelMatrix * vec4( position, 1.0 ) ).xz;',
    );
    shader.fragmentShader = [
      ['void main() {', `${kinds}${banks}${head(detail)}\nvoid main() {`],
      ['#include <color_fragment>', COLOR],
      ['#include <roughnessmap_fragment>', ROUGHNESS],
      ['#include <normal_fragment_maps>', NORMAL],
      ['#include <lights_fragment_maps>', LOW_REFLECTION],
    ].reduce((source, [anchor = '', replacement = '']) => replaceOnce(source, anchor, replacement), shader.fragmentShader);
  };
  material.customProgramCacheKey = () => `river ${kinds}`;
  return material;
}

/**
 * @param petals 有落櫻的關（SitePlan.petals）：花瓣順著水漂
 * @param time 累積的時間（秒）；定格就停住
 */
export function createRiver(plan: RiverPlan, petals: boolean, detail: VehicleDetail, time: IUniform<number>): Mesh {
  const { x0, x1, dropFt } = plan;
  const river = new Mesh(
    new PlaneGeometry(ftToM(x1 - x0), ftToM(2 * REACH_FT)).rotateX(-Math.PI / 2).translate(ftToM((x0 + x1) / 2), ftToM(-dropFt), 0),
    createRiverMaterial(plan, petals, detail, time),
  );
  river.name = 'river';
  river.receiveShadow = true;
  river.renderOrder = DRAW_ORDER.backdrop;
  return river;
}
