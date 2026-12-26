// 流動的水：下雨時順著水泥 V 溝往街上流、沿著斜坡上的路緣往下流，映出上面的燈（倒影貼圖就是地面那一張，render/groundReflection.ts）。
import { CustomBlending, Mesh, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, ShaderMaterial, type IUniform } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ftToM } from '../core/units';
import type { GroundReflectionUniforms } from '../render/groundReflection';
import { SKIP_AMBIENT_OCCLUSION } from '../render/ambientOcclusionFlag';
import { SKIP_GROUND_REFLECTION } from '../render/groundReflectionFlag';
import type { GutterPlan } from '../sites/sitePlan';
import { SLAB_LIFT_FT } from './paving';

/** 水面佔溝寬的多少（邊緣再彎進彎出一點）。 */
const FILL = 0.72;

const VERTEX = /* glsl */ `
varying vec2 vFlow;
varying vec3 vWorld;
void main() {
	// x 沿著溝往下游（公尺）、y 橫向（−1 到 1）。
	vFlow = uv;
	vWorld = ( modelMatrix * vec4( position, 1.0 ) ).xyz;
	gl_Position = projectionMatrix * viewMatrix * vec4( vWorld, 1.0 );
}
`;

const FRAGMENT = /* glsl */ `
uniform sampler2D reflection;
uniform mat4 reflectionMatrix;
uniform vec3 reflectionUp;
uniform float reflectionStrength;
uniform float flowTime;
varying vec2 vFlow;
varying vec3 vWorld;

float hash( vec2 cell ) {
	vec3 q = fract( vec3( cell.xyx ) * 0.1031 );
	q += dot( q, q.yzx + 33.33 );
	return fract( ( q.x + q.y ) * q.z );
}
float noise( vec2 p ) {
	vec2 cell = floor( p );
	vec2 f = p - cell;
	f = f * f * ( 3.0 - 2.0 * f );
	return mix( mix( hash( cell ), hash( cell + vec2( 1, 0 ) ), f.x ), mix( hash( cell + vec2( 0, 1 ) ), hash( cell + 1.0 ), f.x ), f.y );
}
// 往下游走的波紋：拉長的大波、快一點的小波。
float waves( vec2 p ) {
	return noise( vec2( p.x * 1.7 - flowTime * 1.1, p.y * 2.2 ) ) + 0.5 * noise( vec2( p.x * 5.3 - flowTime * 4.6, p.y * 5.1 + 9.0 ) );
}

void main() {
	float height = waves( vFlow );
	vec2 slope = vec2( waves( vFlow + vec2( 0.0, 0.08 ) ), waves( vFlow + vec2( 0.05, 0.0 ) ) ) - height;
	float shore = 1.0 - smoothstep( ${FILL.toFixed(2)} - 0.12, ${FILL.toFixed(2)} + 0.12, abs( vFlow.y ) + 0.22 * ( noise( vFlow * vec2( 0.9, 1.0 ) ) - 0.5 ) );
	vec4 at = reflectionMatrix * vec4( vWorld.x, 0.0, vWorld.z, 1.0 );
	vec2 uv = at.xy / at.w + slope * vec2( 0.03, 0.09 );
	vec3 mirrored = vec3( 0.0 );
	for ( int tap = - 1; tap <= 1; tap ++ ) {
		mirrored += textureLod( reflection, uv + vec2( 0.0, float( tap ) * 0.012 ), 1.2 ).rgb;
	}
	float down = dot( normalize( cameraPosition - vWorld ), reflectionUp );
	float fresnel = mix( 0.07, 1.0, pow( 1.0 - down, 2.5 ) );
	gl_FragColor = vec4( mirrored / 3.0 * reflectionStrength * fresnel, 0.45 + 0.5 * fresnel ) * shore;
}
`;

/**
 * @param reflection 地面的平面反射；用別的鏡頭畫的時候它的強度是 0，水就只是比較暗
 * @param time 累積的時間（秒）；定格就停住
 */
export function createGutterWater(gutters: readonly GutterPlan[], reflection: GroundReflectionUniforms, time: IUniform<number>): Mesh {
  const strips = gutters.map(({ line: [x0, z0, x1, z1], width = 3 }) => {
    const lengthM = Math.hypot(ftToM(x1 - x0), ftToM(z1 - z0));
    const strip = new PlaneGeometry(lengthM, ftToM(width));
    const uv = strip.getAttribute('uv');
    for (let index = 0; index < uv.count; index += 1) {
      uv.setXY(index, uv.getX(index) * lengthM, uv.getY(index) * 2 - 1);
    }
    return strip
      .rotateX(-Math.PI / 2)
      .rotateY(-Math.atan2(z1 - z0, x1 - x0))
      .translate(ftToM((x0 + x1) / 2), ftToM(SLAB_LIFT_FT + 0.006), ftToM((z0 + z1) / 2));
  });
  const water = new Mesh(
    mergeGeometries(strips),
    new ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      uniforms: {
        reflection: reflection.texture,
        reflectionMatrix: reflection.matrix,
        reflectionUp: reflection.up,
        reflectionStrength: reflection.strength,
        flowTime: time,
      },
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      // 顏色已經乘過遮蓋率：映出來的光加上去，底下的水泥照遮蓋率變暗。
      blending: CustomBlending,
      blendSrc: OneFactor,
      blendDst: OneMinusSrcAlphaFactor,
    }),
  );
  water.name = 'gutterWater';
  water.userData[SKIP_AMBIENT_OCCLUSION] = true;
  water.userData[SKIP_GROUND_REFLECTION] = true;
  return water;
}
