// 4-3 的沙灘：從木棧道的邊到濕沙，兩側是沙丘，一直接到山壁腳下。濕沙與水由 sea.ts 畫，兩邊用同一段著色器，接縫看不出來。
// 座標是關卡的英尺（beachProfile.ts）。
import { BufferAttribute, BufferGeometry, Color, DoubleSide, MeshStandardMaterial } from 'three';
import { mToFt } from '../core/units';
import { glslFloat, replaceOnce } from '../materials/shaderPatch';
import type { VehicleDetail } from '../render/quality';
import { BOARDWALK, LOT_EAST, WALK_WEST, WASH_FROM_Z, noise, ramp, sandHeight, shoreColumns, trodden } from './beachProfile';
import { sandTexture } from './beachTextures';
import { mixed } from './partShapes';

/** 乾沙的底色。 */
export const SAND = 0xc6b08a;
/** 長草、靠近山壁的土。 */
const EARTH = 0x8f7f5c;

/** 著色器裡把世界座標換回英尺。 */
export const FEET = glslFloat(mToFt(1));

/**
 * 沙面的細節，沙與海的著色器都用。p 是世界座標（英尺），trod 是踩得多亂。
 * 回傳 xy = 往 x、z 的坡度，z = 明暗的倍率。救生車的兩道輪胎印也在這裡：沿著沙灘走，畫在模型上要很多三角形。
 */
export const SAND_GLSL = /* glsl */ `
uniform sampler2D sandMap;
const mat2 SAND_TURN = mat2( 0.8, 0.6, - 0.6, 0.8 );
vec3 sandLook( vec2 p, float trod ) {
	vec4 prints = texture2D( sandMap, p / 21.0 );
	vec4 more = texture2D( sandMap, SAND_TURN * p / 37.0 + 0.31 );
	float wide = texture2D( sandMap, p / 190.0 ).a + 0.5 * texture2D( sandMap, SAND_TURN * p / 61.0 ).a - 0.75;
	vec2 lean = 1.5 * trod * ( prints.rg - 0.5 ) + ( 0.35 + trod ) * ( more.rg - 0.5 ) * SAND_TURN;
	float tone = 1.0 + ( 0.2 + 0.5 * trod ) * ( prints.b - 0.5 ) + 0.45 * ( more.b - 0.5 ) + 0.26 * wide;
	float track = 71.0 + 1.6 * sin( p.x * 0.021 + 1.0 ) + 0.7 * sin( p.x * 0.067 );
	float wheel = abs( abs( p.y - track ) - 2.7 );
	float pressed = smoothstep( 0.52, 0.4, wheel );
	float lugs = 1.0 - smoothstep( 1.0, 3.0, fwidth( p.x ) * 21.0 );
	lean = mix( lean, vec2( 0.2 * lugs * sin( p.x * 21.0 + 9.0 * wheel ), 0.0 ), 0.75 * pressed );
	tone = mix( tone, 0.9, 0.8 * pressed ) + 0.06 * smoothstep( 0.3, 0.0, abs( wheel - 0.72 ) );
	return vec3( lean, tone );
}
`;

/** 沙的材質：頂點顏色是底色（沙、土），貼圖座標的 x 是踩得多亂。 */
export function createSandMaterial(detail: VehicleDetail): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.96, vertexColors: true, shadowSide: DoubleSide });
  const declared = 'varying vec3 vSand;\nvoid main() {';
  material.onBeforeCompile = (shader) => {
    shader.uniforms['sandMap'] = { value: sandTexture(detail) };
    shader.vertexShader = replaceOnce(replaceOnce(shader.vertexShader, 'void main() {', declared), '#include <project_vertex>', SAND_VERTEX);
    shader.fragmentShader = replaceOnce(replaceOnce(shader.fragmentShader, 'void main() {', `${SAND_GLSL}\n${declared}`), '#include <normal_fragment_maps>', SAND_FRAGMENT);
  };
  material.customProgramCacheKey = () => 'beachSand';
  return material;
}

const SAND_VERTEX = /* glsl */ `
#include <project_vertex>
vSand = vec3( ( modelMatrix * vec4( transformed, 1.0 ) ).xz * ${FEET}, uv.x );
`;

const SAND_FRAGMENT = /* glsl */ `
#include <normal_fragment_maps>
vec3 sand = sandLook( vSand.xy, vSand.z );
diffuseColor.rgb *= sand.z;
normal = normalize( normal - ( viewMatrix * vec4( sand.x, 0.0, sand.y, 0.0 ) ).xyz );
`;

/** 沙面的高度與坡度決定的法線。 */
export function sandNormal(x: number, z: number): readonly [number, number, number] {
  const run = 0.6;
  const [dx, dz] = [(sandHeight(x + run, z) - sandHeight(x - run, z)) / (2 * run), (sandHeight(x, z + run) - sandHeight(x, z - run)) / (2 * run)];
  const length = Math.hypot(dx, 1, dz);
  return [-dx / length, 1 / length, -dz / length];
}

/** 這裡有多少土：兩側靠近山壁的地方，以及花圃與公廁旁邊。 */
const earthy = (x: number, z: number): number => ramp(BOARDWALK.south - 4, 4, z + 9 * (noise(x / 13, z / 13, 21) - 0.5));

/** 沙面這一點的底色。 */
export const sandColor = (x: number, z: number): number => mixed(SAND, EARTH, earthy(x, z));

/** 停車場、街道與木棧道的範圍：那裡是遊戲自己的地面。木棧道從 BOARDS_FROM_Z 開始。 */
const BOARDS_FROM_Z = 17.4;
const paved = (x: number, z: number): boolean => (z < BOARDS_FROM_Z ? x > WALK_WEST && x < LOT_EAST : x > BOARDWALK.west && x < BOARDWALK.east && z < BOARDWALK.south);

/** 沙面網格的直線與橫線。 */
function sandGrid(detail: VehicleDetail): { readonly columns: readonly number[]; readonly rows: readonly number[] } {
  const high = detail === 'high';
  const steps = high ? 13 : 4;
  return {
    columns: shoreColumns(detail).filter((x) => Math.abs(x) <= 1400),
    rows: [
      ...(high ? [-58, -46, -34, -24, -14, -6, 2, 10, BOARDS_FROM_Z, 25] : [-58, -34, -14, 2, BOARDS_FROM_Z]),
      ...Array.from({ length: steps + 1 }, (_, index) => BOARDWALK.south + ((WASH_FROM_Z - BOARDWALK.south) * index) / steps),
    ],
  };
}

/** 沙面的網格在這一點多高（不是公式，是三角形上的高度）：擺在沙上的東西照它放，才不會浮著或陷下去。 */
export function sandSurface(detail: VehicleDetail): (x: number, z: number) => number {
  const { columns, rows } = sandGrid(detail);
  const cell = (cuts: readonly number[], at: number): readonly [number, number] => {
    const next = cuts.find((cut) => cut > at) ?? at + 1;
    return [cuts[cuts.indexOf(next) - 1] ?? at, next];
  };
  return (x, z) => {
    if (z >= WASH_FROM_Z) {
      return sandHeight(x, z);
    }
    const [[x0, x1], [z0, z1]] = [cell(columns, x), cell(rows, z)];
    const [u, v] = [(x - x0) / (x1 - x0), (z - z0) / (z1 - z0)];
    const [east, south] = [sandHeight(x1, z0), sandHeight(x0, z1)];
    return u + v < 1
      ? (1 - u - v) * sandHeight(x0, z0) + u * east + v * south
      : (u + v - 1) * sandHeight(x1, z1) + (1 - v) * east + (1 - u) * south;
  };
}

/** 整片沙灘的網格（關卡的英尺）。 */
export function sandGeometry(detail: VehicleDetail): BufferGeometry {
  const { columns, rows } = sandGrid(detail);
  const [positions, normals, colors, uvs, indices]: [number[], number[], number[], number[], number[]] = [[], [], [], [], []];
  const paint = new Color();
  const made = new Map<string, number>();
  /** 用到的點才放進去：街與停車場底下沒有沙。 */
  const vertex = (x: number, z: number): number => {
    const known = made.get(`${x} ${z}`);
    if (known !== undefined) {
      return known;
    }
    positions.push(x, sandHeight(x, z), z);
    normals.push(...sandNormal(x, z));
    paint.set(sandColor(x, z));
    colors.push(paint.r, paint.g, paint.b);
    uvs.push(trodden(x, z), 0);
    made.set(`${x} ${z}`, made.size);
    return made.size - 1;
  };
  rows.slice(1).forEach((south, row) => {
    columns.slice(1).forEach((east, column) => {
      const [west, north] = [columns[column] ?? east, rows[row] ?? south];
      if (!paved((west + east) / 2, (north + south) / 2)) {
        const [a, b, c, d] = [vertex(west, north), vertex(west, south), vertex(east, north), vertex(east, south)];
        indices.push(a, b, c, c, b, d);
      }
    });
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(normals), 3));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2));
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3));
  return geometry.setIndex(indices);
}
