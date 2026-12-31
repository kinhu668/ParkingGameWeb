// 5-2 的河：兩岸石牆中間一片平的水，慢慢往南流。花瓣順著水漂成一條一條的，牆腳下積得最多。
// 還是標準材質：天空與兩岸的倒影來自環境貼圖，太陽、霧與色調分級照常作用。著色器裡的座標是世界的公尺。
import { Mesh, MeshStandardMaterial, PlaneGeometry, type IUniform } from 'three';
import { ftToM } from '../core/units';
import { PATTERNS, glslFloat, replaceOnce } from '../materials/shaderPatch';
import { DRAW_ORDER } from '../render/drawOrder';
import type { VehicleDetail } from '../render/quality';
import type { SitePlan } from '../sites/sitePlan';

type RiverPlan = NonNullable<SitePlan['river']>;

/** 水面往南北各畫多遠。 */
const REACH_FT = 1200;

const HEAD = /* glsl */ `
uniform float time;
varying vec2 vRiver;
${PATTERNS}
// 水面有幾成蓋著花瓣：順著水流拉長的一條一條，靠岸的地方多。
float raft( vec2 p ) {
	float lane = noise( vec2( p.x * 0.6 + 1.6 * noise( vec2( 3.0, p.y * 0.07 ) ), p.y * 0.06 ) );
	float clump = noise( p * vec2( 1.4, 0.4 ) + 7.0 );
	float bank = 0.42 * exp( - 0.8 * min( vRiver.x - WEST, EAST - vRiver.x ) );
	return smoothstep( 0.5, 0.95, 0.6 * lane + 0.4 * clump + bank );
}
// 一格一片花瓣，位置與方向各不相同。
float petals( vec2 p, float share ) {
	vec2 cell = floor( p );
	float turn = 6.2832 * hash( cell + 17.3 );
	vec2 off = p - cell - 0.5 - 0.12 * vec2( cos( 3.0 * turn ), sin( 5.0 * turn ) );
	off = vec2( off.x * cos( turn ) + off.y * sin( turn ), off.y * cos( turn ) - off.x * sin( turn ) );
	return step( hash( cell ), share ) * ( 1.0 - smoothstep( 0.8, 1.0, length( off / vec2( 0.38, 0.27 ) ) ) );
}
float ripple( vec2 p ) {
	float height = noise( p * vec2( 1.9, 1.1 ) - vec2( 0.0, 0.8 * time ) );
	#ifdef RIVER_HIGH
		height += 0.45 * noise( p * vec2( 5.7, 3.9 ) + vec2( 0.35 * time, - 1.9 * time ) );
	#endif
	return height;
}
`;

const COLOR = /* glsl */ `
#include <color_fragment>
vec2 drift = vRiver - vec2( 0.0, 0.24 * time );
float share = raft( drift );
// 遠到一個像素蓋住好幾片：換成平均的顏色，不會閃。
float wide = length( fwidth( drift ) ) / 0.06;
float petal = petals( drift / 0.06, share );
#ifdef RIVER_HIGH
	petal = max( petal, petals( drift.yx / 0.047 + 5.5, share * share ) );
#endif
petal = mix( petal, 0.5 * share, smoothstep( 0.4, 1.3, wide ) );
diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.86, 0.66, 0.71 ), petal );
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
	slope *= 0.9 * ( 1.0 - 0.8 * petal ) / ( 1.0 + 6.0 * wide * 0.06 );
	normal = normalize( ( viewMatrix * vec4( - slope.x, 1.0, - slope.y, 0.0 ) ).xyz );
}
`;

function createRiverMaterial({ x0, x1 }: RiverPlan, detail: VehicleDetail, time: IUniform<number>): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ color: 0x33443a, roughness: 0.07 });
  const banks = `#define WEST ${glslFloat(ftToM(x0))}\n#define EAST ${glslFloat(ftToM(x1))}\n${detail === 'high' ? '#define RIVER_HIGH\n' : ''}`;
  material.onBeforeCompile = (shader) => {
    shader.uniforms['time'] = time;
    shader.vertexShader = replaceOnce(
      replaceOnce(shader.vertexShader, 'void main() {', 'varying vec2 vRiver;\nvoid main() {'),
      '#include <begin_vertex>',
      '#include <begin_vertex>\nvRiver = ( modelMatrix * vec4( position, 1.0 ) ).xz;',
    );
    shader.fragmentShader = [
      ['void main() {', `${banks}${HEAD}\nvoid main() {`],
      ['#include <color_fragment>', COLOR],
      ['#include <roughnessmap_fragment>', ROUGHNESS],
      ['#include <normal_fragment_maps>', NORMAL],
    ].reduce((source, [anchor = '', replacement = '']) => replaceOnce(source, anchor, replacement), shader.fragmentShader);
  };
  material.customProgramCacheKey = () => `river ${detail}`;
  return material;
}

/** @param time 累積的時間（秒）；定格就停住 */
export function createRiver(plan: RiverPlan, detail: VehicleDetail, time: IUniform<number>): Mesh {
  const { x0, x1, dropFt } = plan;
  const river = new Mesh(
    new PlaneGeometry(ftToM(x1 - x0), ftToM(2 * REACH_FT)).rotateX(-Math.PI / 2).translate(ftToM((x0 + x1) / 2), ftToM(-dropFt), 0),
    createRiverMaterial(plan, detail, time),
  );
  river.name = 'river';
  river.receiveShadow = true;
  river.renderOrder = DRAW_ORDER.backdrop;
  return river;
}
