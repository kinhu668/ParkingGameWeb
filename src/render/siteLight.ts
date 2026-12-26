// 晚上的場地光：把 lightBake.ts 算好的光存成貼圖，掛進 three 的著色器（與高度霧同一種做法，見 heightFog.ts）。
// 每個吃光的材質（地面、牆、車）自動都有，每個畫質級別都一樣：漫射直接查表；粗糙的表面連反射也查表，
// 光滑的照舊映環境貼圖。沒有這種光的關卡用回 three 原本的片段，一個字都不改。
import { Data3DTexture, DataTexture, DataUtils, HalfFloatType, LinearFilter, RGBAFormat, ShaderChunk, ShaderLib, type IUniform } from 'three';
import { mToFt } from '../core/units';
import { glslFloat } from '../materials/shaderPatch';
import type { BakedLight, LightGrid, LightTexels } from './lightBake';

/** 從表面往外移這麼遠再查（英尺）：查到的是表面前面那一格，不是牆裡面的。 */
const STAND_OFF_FT = 1.2;
/** 地面圖用在這麼高以下、朝上的面（路緣、人行道、花圃都算）；再高一點就淡成格子裡的光。 */
const FLOOR_TOP_FT = [0.75, 1.15] as const;
/** 場地的邊緣淡到 0：外面沒有算。 */
const EDGE_FT = 15;
/** 玩家的車不在烘好的光裡：腳下另外壓暗，從車身邊緣的裡面淡到外面（英尺），最暗留多少。 */
const CAR_SHADE_FT = [-1.6, 0.7] as const;
const CAR_SHADE_FLOOR = 0.12;

/** three 原本的片段（模組載入時記下來）。 */
const STOCK_CHUNKS = {
  lights_pars_begin: ShaderChunk.lights_pars_begin,
  lights_fragment_maps: ShaderChunk.lights_fragment_maps,
} as const;
/** 吃光的材質：標準（與物理）、Lambert。 */
const LIT_SHADERS = [ShaderLib.physical, ShaderLib.lambert];

const vec = (values: readonly number[]): string => `vec${String(values.length)}( ${values.map(glslFloat).join(', ')} )`;
const highOf = ({ low, cells, cellFt }: LightGrid): number[] => low.map((start, axis) => start + (cells[axis] ?? 0) * cellFt);
const facesOf = ({ low, cells, cellFt, firstRow }: LightGrid): string =>
  `siteFaces( from, normal, ${vec(low)}, ${vec(cells)}, ${glslFloat(cellFt)}, ${glslFloat(firstRow)}, onFloor, floorLight )`;

/** 查表的函式；座標與法線是世界的（英尺）。 */
function lookupGlsl({ texels, grids: [site, ...rooms], floor, floorTexelFt }: BakedLight): string {
  if (site === undefined) {
    return '';
  }
  const [lowX, , lowZ] = site.low;
  const [highX = 0, , highZ = 0] = highOf(site);
  return /* glsl */ `
uniform highp sampler3D siteCells;
uniform sampler2D siteFloor;
uniform float siteCar[ 6 ];

vec3 siteTexel( vec3 cell, float row ) {
	return textureLod( siteCells, vec3( cell.x, row + cell.y, cell.z ) / ${vec(texels.size)}, 0.0 ).rgb;
}
// 六個方向是 +X、−X、+Y、−Y、+Z、−Z：照法線挑三個。
vec3 siteFaces( vec3 at, vec3 normal, vec3 low, vec3 cells, float cellFt, float firstRow, float onFloor, vec3 floorLight ) {
	vec3 cell = clamp( ( at - low ) / cellFt, vec3( 0.5 ), cells - 0.5 );
	vec3 rows = firstRow + cells.y * ( vec3( 0.0, 2.0, 4.0 ) + step( normal, vec3( 0.0 ) ) );
	vec3 amount = abs( normal );
	return amount.x * siteTexel( cell, rows.x )
		+ amount.y * mix( siteTexel( cell, rows.y ), floorLight, onFloor )
		+ amount.z * siteTexel( cell, rows.z );
}
// 玩家的車腳下：中心座標、車頭方向的餘弦與正弦、半寬、半長。
float siteCarShade( vec2 at ) {
	at -= vec2( siteCar[ 0 ], siteCar[ 1 ] );
	vec2 beyond = abs( vec2( at.x * siteCar[ 2 ] + at.y * siteCar[ 3 ], at.y * siteCar[ 2 ] - at.x * siteCar[ 3 ] ) ) - vec2( siteCar[ 4 ], siteCar[ 5 ] );
	float gap = length( max( beyond, 0.0 ) ) + min( max( beyond.x, beyond.y ), 0.0 );
	return mix( ${glslFloat(CAR_SHADE_FLOOR)}, 1.0, smoothstep( ${glslFloat(CAR_SHADE_FT[0])}, ${glslFloat(CAR_SHADE_FT[1])}, gap ) );
}
vec3 siteLight( vec3 at, vec3 normal ) {
	float onFloor = normal.y > 0.0 ? 1.0 - smoothstep( ${glslFloat(FLOOR_TOP_FT[0])}, ${glslFloat(FLOOR_TOP_FT[1])}, at.y ) : 0.0;
	vec3 floorLight = textureLod( siteFloor, ( at.xz - ${vec([lowX, lowZ])} ) / ${vec([floor.size[0] * floorTexelFt, floor.size[1] * floorTexelFt])}, 0.0 ).rgb * siteCarShade( at.xz );
	vec3 from = at + normal * ${glslFloat(STAND_OFF_FT)};
${rooms
  .map((room) => `	if ( all( greaterThan( from, ${vec(room.low)} ) ) && all( lessThan( from, ${vec(highOf(room))} ) ) ) {\n		return ${facesOf(room)};\n	}`)
  .join('\n')}
	vec2 inside = min( at.xz - ${vec([lowX, lowZ])}, ${vec([highX, highZ])} - at.xz );
	return smoothstep( 0.0, ${glslFloat(EDGE_FT)}, min( inside.x, inside.y ) ) * ${facesOf(site)};
}
`;
}

/** 接在環境貼圖的取樣後面：漫射整個換掉（環境貼圖是在場地中間拍的，暗的角落也會跟著亮）。 */
const USE_LIGHT = /* glsl */ `
#if defined( RE_IndirectDiffuse )
	vec3 siteAt = ( ( vec4( geometryPosition, 1.0 ) - viewMatrix[ 3 ] ) * viewMatrix ).xyz * ${glslFloat(mToFt(1))};
	iblIrradiance = siteLight( siteAt, transformNormalByInverseViewMatrix( geometryNormal, viewMatrix ) );
	#if defined( RE_IndirectSpecular )
		vec3 siteRay = normalize( mix( reflect( - geometryViewDir, geometryNormal ), geometryNormal, pow4( material.roughness ) ) );
		vec3 siteGloss = siteLight( siteAt, transformDirectionByInverseViewMatrix( siteRay, viewMatrix ) ) * RECIPROCAL_PI;
		radiance = mix( radiance, siteGloss, smoothstep( 0.25, 0.75, material.roughness ) );
	#endif
#endif
`;

const halfFloats = ({ data }: LightTexels): Uint16Array<ArrayBuffer> => Uint16Array.from(data, DataUtils.toHalfFloat);

function toTexture<T extends DataTexture | Data3DTexture>(texture: T): T {
  texture.format = RGBAFormat;
  texture.type = HalfFloatType;
  texture.minFilter = LinearFilter;
  texture.magFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

export interface SiteLight {
  readonly uniforms: Readonly<Record<string, IUniform>>;
  /** 玩家的車在哪裡（世界座標，公尺；大小也是公尺）：腳下的地面跟著暗。每幀呼叫。 */
  moveCar(pose: { readonly x: number; readonly z: number; readonly headingRad: number }, widthM: number, lengthM: number): void;
}

/** 把烘好的光掛進 three（之後才編譯的材質都用它）；不給 = 用回 three 原本的。建立場景時、畫第一幀之前呼叫。 */
export function installSiteLight(baked: BakedLight): SiteLight;
export function installSiteLight(baked: BakedLight | undefined): SiteLight | undefined;
export function installSiteLight(baked: BakedLight | undefined): SiteLight | undefined {
  if (baked === undefined) {
    Object.assign(ShaderChunk, STOCK_CHUNKS);
    return undefined;
  }
  ShaderChunk.lights_pars_begin = STOCK_CHUNKS.lights_pars_begin + lookupGlsl(baked);
  ShaderChunk.lights_fragment_maps = STOCK_CHUNKS.lights_fragment_maps + USE_LIGHT;
  // 每個材質各拿一份 uniform，但貼圖與這個陣列是共用的：改一次，全部的材質都跟著變。
  const car = new Float32Array(6);
  const uniforms = {
    siteCells: { value: toTexture(new Data3DTexture(halfFloats(baked.texels), ...baked.texels.size)) },
    siteFloor: { value: toTexture(new DataTexture(halfFloats(baked.floor), baked.floor.size[0], baked.floor.size[1])) },
    siteCar: { value: car },
  };
  for (const shader of LIT_SHADERS) {
    Object.assign(shader.uniforms, uniforms);
  }
  return {
    uniforms,
    moveCar({ x, z, headingRad }, widthM, lengthM) {
      car.set([mToFt(x), mToFt(z), Math.cos(headingRad), Math.sin(headingRad), mToFt(widthM) / 2, mToFt(lengthM) / 2]);
    },
  };
}
