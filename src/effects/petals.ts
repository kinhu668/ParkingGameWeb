// 飄下來的櫻花花瓣：順著風斜斜地落，一邊翻一邊左右擺，躺在地上（或漂在河上）一下子，再從樹上重新落。
// 每一片在每一刻的位置只由時間決定，全部在頂點著色器裡算：一個 draw call，處理器不用做事。
import { BufferAttribute, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshStandardMaterial, type IUniform } from 'three';
import { createRng } from '../core/rng';
import { ftToM } from '../core/units';
import { PETAL_COLOR } from '../materials/petalLitter';
import { glslFloat, replaceOnce } from '../materials/shaderPatch';
import { SKIP_AMBIENT_OCCLUSION } from '../render/ambientOcclusionFlag';
import type { VehicleDetail } from '../render/quality';
import { CURB_HEIGHT_FT } from '../sites/curbPath';
import type { SitePlan } from '../sites/sitePlan';

/** 從多高開始落；躺多久；風（往西，一點點往北）。公尺與秒。 */
const [TOP_M, REST_S] = [6.5, 2.5] as const;
const WIND = 'vec3( - 0.55, 0.0, - 0.18 )';
const COUNT: Record<VehicleDetail, number> = { low: 1100, high: 3600 };

/** 一片花瓣，長 1：柄在原點，前端有缺口，兩側往上翹。 */
function petalGeometry(): InstancedBufferGeometry {
  const rim = [[0, 0, 0], [0.3, 0.1, 0.3], [0.38, 0.12, 0.62], [0.16, 0.06, 1], [0, 0.02, 0.84], [-0.16, 0.06, 1], [-0.38, 0.12, 0.62], [-0.3, 0.1, 0.3]] as const;
  const middle = rim.length;
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array([...rim, [0, 0, 0.5]].flat().map((value, index) => (index % 3 === 2 ? value - 0.5 : value))), 3));
  geometry.setIndex(rim.flatMap((_, index) => [middle, (index + 1) % middle, index]));
  geometry.computeVertexNormals();
  return geometry;
}

const PARS = /* glsl */ `
attribute vec3 landing;
attribute vec4 flight;
uniform float time;
mat3 petalTurn;
`;

/** flight：相位、落下的速度、翻得多快、朝向。left 是離落地還有幾秒。 */
const TURN = /* glsl */ `
float fallS = ${glslFloat(TOP_M)} / flight.y;
float cycleS = fallS + ${glslFloat(REST_S)};
float now = cycleS * fract( time / cycleS + flight.x );
float left = max( fallS - now, 0.0 );
{
	float tilt = flight.z * left;
	float yaw = flight.w + 0.4 * tilt;
	petalTurn = mat3( cos( yaw ), 0.0, - sin( yaw ), 0.0, 1.0, 0.0, sin( yaw ), 0.0, cos( yaw ) )
		* mat3( 1.0, 0.0, 0.0, 0.0, cos( tilt ), sin( tilt ), 0.0, - sin( tilt ), cos( tilt ) );
}
#include <beginnormal_vertex>
objectNormal = petalTurn * objectNormal;
`;

const PLACE = /* glsl */ `
#include <begin_vertex>
{
	vec3 at = landing + vec3( 0.0, flight.y * left, 0.0 ) - ${WIND} * left;
	at.xz += 0.3 * min( left, 1.0 ) * vec2( sin( 1.9 * left + 40.0 * flight.x ), cos( 1.4 * left + 70.0 * flight.x ) );
	// 遠的畫大一點，不會細到一閃一閃。
	float size = max( 0.034, 0.0017 * distance( cameraPosition, at ) );
	size *= smoothstep( 0.0, 0.5, now ) * ( 1.0 - smoothstep( cycleS - 0.5, cycleS, now ) );
	transformed = at + petalTurn * transformed * size;
}
`;

/** @param time 累積的時間（秒）；定格就停住 */
export function createPetals({ petals, river, walks }: SitePlan, detail: VehicleDetail, seed: number, time: IUniform<number>): Mesh | undefined {
  if (petals === undefined) {
    return undefined;
  }
  const rng = createRng(seed);
  const between = (low: number, high: number): number => low + (high - low) * rng();
  const [west, north, east, south] = petals.area;
  const [landing, flight]: [number[], number[]] = [[], []];
  for (let index = 0; index < COUNT[detail]; index += 1) {
    const [x, z] = [between(west, east), between(north, south)];
    const onWater = river !== undefined && x > river.x0 && x < river.x1;
    const onWalk = walks.some(({ rect: [x0, z0, x1, z1] }) => x > x0 && x < x1 && z > z0 && z < z1);
    landing.push(ftToM(x), ftToM(onWater ? -river.dropFt : onWalk ? CURB_HEIGHT_FT : 0) + 0.015, ftToM(z));
    flight.push(rng(), between(0.6, 1.05), between(1.5, 4.5), between(0, 2 * Math.PI));
  }
  const geometry = petalGeometry();
  geometry.setAttribute('landing', new InstancedBufferAttribute(new Float32Array(landing), 3));
  geometry.setAttribute('flight', new InstancedBufferAttribute(new Float32Array(flight), 4));
  // 薄薄的一片，背光也透著亮。
  const material = new MeshStandardMaterial({ color: PETAL_COLOR, emissive: PETAL_COLOR, emissiveIntensity: 0.12, roughness: 0.75, side: DoubleSide });
  material.onBeforeCompile = (shader) => {
    shader.uniforms['time'] = time;
    shader.vertexShader = [
      ['void main() {', `${PARS}void main() {`],
      ['#include <beginnormal_vertex>', TURN],
      ['#include <begin_vertex>', PLACE],
    ].reduce((source, [anchor = '', replacement = '']) => replaceOnce(source, anchor, replacement), shader.vertexShader);
  };
  material.customProgramCacheKey = () => 'petals';
  const mesh = new Mesh(geometry, material);
  mesh.name = 'petals';
  mesh.receiveShadow = true;
  // 位置都在著色器裡：幾何自己的包圍球沒有意義，算遮蔽的那一遍也畫不對。
  mesh.frustumCulled = false;
  mesh.userData[SKIP_AMBIENT_OCCLUSION] = true;
  return mesh;
}
