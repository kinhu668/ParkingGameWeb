// 場地的燈光：把 lightBake.ts 算好的光存成貼圖，掛進 three 的著色器（與高度霧同一種做法，見 heightFog.ts）。
// 每個吃光的材質（地面、牆、車）自動都有，每個畫質級別都一樣：漫射直接查表；粗糙的表面連反射也查表，
// 光滑的照舊映環境貼圖。沒有這種光的關卡用回 three 原本的片段，一個字都不改。
// 場地是一棟房子的裡面時（車庫），只換裡面的：外面照天氣原本的光，在開口外面幾呎換過去。
// 黃昏與下雨的白天還有天光：燈光加在天光上面。
import {
  AdditiveBlending,
  CubeTexture,
  Data3DTexture,
  DataTexture,
  DataUtils,
  HalfFloatType,
  LinearFilter,
  RGBAFormat,
  ShaderChunk,
  ShaderLib,
  type IUniform,
  type LineBasicMaterial,
  type Texture,
  type WebGLRenderer,
} from 'three';
import { mToFt } from '../core/units';
import { glslFloat, replaceOnce } from '../materials/shaderPatch';
import type { CarLights } from '../vehicle/carMesh';
import type { BakedLight, LightGrid, LightOpening, LightTexels, Vec3 } from './lightBake';

/** 從表面往外移這麼遠再查（英尺）：查到的是表面前面那一格，不是牆裡面的。 */
const STAND_OFF_FT = 1.2;
/** 地面圖用在這麼高以下、朝上的面（路緣、人行道、花圃都算）；再高一點就淡成格子裡的光。 */
const FLOOR_TOP_FT = [0.75, 1.15] as const;
/**
 * 法線在一個軸上的分量比這個小，就不算朝那個軸。地面圖從 0 到這裡慢慢換上去：牆面不查，不然牆腳會一點一點地閃；
 * 粗糙的面（路緣的立面）每個像素的法線都不一樣，一刀切開會變成一顆一顆的雜點。
 */
const FACING = 0.2;
/** 查到的光連燈本身都算在內；鏡子與車漆映出來的多半是牆與車，只有這麼亮（沒有拍下四周的畫質才用得到）。 */
const SEEN_IN_GLOSS = 0.3;
/** 場地的邊緣淡到 0：外面沒有算。 */
const EDGE_FT = 15;
/** 房子裡面：牆的內側算裡面（往外多算這麼多）；開口外面多遠之內從裡面的光換成外面的。 */
const WALL_FT = 0.3;
const OPENING_FT = 9;
/** 門關上以後，從門上的窗還透出來多少。 */
const SHUT_DOOR = 0.12;
/** 玩家的車不在烘好的光裡：腳下另外壓暗，從車身邊緣的裡面淡到外面（英尺），最暗留多少。 */
const CAR_SHADE_FT = [-1.6, 0.7] as const;
const CAR_SHADE_FLOOR = 0.12;
/** 玩家的車燈打在雨上的亮度（車頭前 10 ft 內）。 */
const HEADLIGHT_IN_RAIN = [1.6, 1.45, 1.2] as const;
/** 玩家車尾的燈照在後面的地上與牆上（正後方 1 ft 的照度）：平常的尾燈、踩著煞車、倒車燈。 */
const REAR_LAMPS = { tail: [2.4, 0.14, 0.08], brake: [12, 0.7, 0.4], reverse: [9, 9.4, 10] } as const;

/** three 原本的片段（模組載入時記下來）。 */
const STOCK_CHUNKS = {
  lights_pars_begin: ShaderChunk.lights_pars_begin,
  lights_fragment_maps: ShaderChunk.lights_fragment_maps,
} as const;
/** 吃光的材質：標準（與物理）、Lambert。 */
const LIT_SHADERS = [ShaderLib.physical, ShaderLib.lambert];

const vec = (values: readonly number[]): string => `vec${String(values.length)}( ${values.map(glslFloat).join(', ')} )`;
const facesOf = ({ low, cells, cellFt, firstRow }: LightGrid): string =>
  `siteFaces( from, normal, ray, ${vec(low)}, ${vec(cells)}, ${glslFloat(cellFt)}, ${glslFloat(firstRow)}, onFloor, floorLight )`;

/** 一個開口：外面的這一點有多少光是裡面來的。 */
function spillGlsl({ line, out, wallFt }: LightOpening): string {
  const nearest = `clamp( at.xz, ${vec(line.slice(0, 2))}, ${vec(line.slice(2))} )`;
  const fade = `( 1.0 - smoothstep( 0.0, ${glslFloat(OPENING_FT)}, distance( at.xz, ${nearest} ) ) ) * ( 1.0 - max( dot( normal.xz, ${vec(out)} ), 0.0 ) )`;
  // 往外多少、往旁邊多少：離牆越遠，光往兩邊散得越開；門關下來就跟著收掉。
  const [ahead, aside] = [[out[0], out[1]], [out[1], out[0]]].map((way) => `dot( at.xz - ${nearest}, ${vec(way)} )`);
  const beam = wallFt === undefined ? '' : ` * ( 1.0 - smoothstep( 0.0, 0.15 + 0.5 * max( ${ahead ?? ''} - ${glslFloat(wallFt)}, 0.0 ), abs( ${aside ?? ''} ) ) ) * siteCar[ 10 ]`;
  return `	share = max( share, ${fade}${beam} );`;
}

/** 厚牆上的門，外面的地：地面圖裡門的兩旁是牆（黑的），往旁邊散開的光查門口那一段。 */
function doorstepGlsl({ line: [x0, z0, x1, z1], out: [outX, outZ], wallFt }: LightOpening, texelFt: number): string {
  if (wallFt === undefined) {
    return '';
  }
  const [insetX, insetZ] = [(Math.abs(outZ) * texelFt) / 2, (Math.abs(outX) * texelFt) / 2];
  const step = `clamp( floorAt, ${vec([x0 + insetX, z0 + insetZ])}, ${vec([x1 - insetX, z1 - insetZ])} )`;
  return `	if ( dot( at.xz - ${vec([x0, z0])}, ${vec([outX, outZ])} ) > 0.0 ) {
		floorAt = mix( ${step}, floorAt, ${vec([Math.abs(outX), Math.abs(outZ)])} );
	}
`;
}

/**
 * 房子裡面：這一點有多少光是算好的。開口外面只換地面與旁邊的東西，朝外的牆面不換。
 * @param mapAt 四周的照片是站在哪裡拍的；不給 = 這個畫質沒有照片
 */
function indoorGlsl(site: LightGrid, openings: readonly LightOpening[], mapAt: Vec3 | undefined): string {
  const [low, high] = [site.low.map((edge) => edge - WALL_FT), site.high.map((edge) => edge + WALL_FT)];
  return /* glsl */ `
#define SITE_INDOOR
${
  mapAt === undefined
    ? ''
    : `#define SITE_INDOOR_MAP
uniform samplerCube siteIndoorMap;
// 從 at 往 ray 看過去，先碰到房間的哪一面：照片裡就看那一點。燈管映在地上與車身上的位置才對，車開過去也跟著動。
vec3 siteReflected( vec3 at, vec3 ray ) {
	vec3 far = max( ( ${vec(site.low)} - at ) / ray, ( ${vec(site.high)} - at ) / ray );
	return at + ray * max( min( min( far.x, far.y ), far.z ), 0.0 ) - ${vec(mapAt)};
}`
}
float siteInside( vec3 at, vec3 normal ) {
	if ( all( greaterThan( at, ${vec(low)} ) ) && all( lessThan( at, ${vec(high)} ) ) ) {
		return 1.0;
	}
	float share = 0.0;
${openings.map(spillGlsl).join('\n')}
	return share * step( at.y, ${glslFloat(high[1] ?? 0)} );
}
`;
}

/** 查表的函式；座標與法線是世界的（英尺）。 */
function lookupGlsl({ texels, grids: [site, ...rooms], floor, floorTexelFt, indoor }: BakedLight, indoorMapAt?: Vec3): string {
  if (site === undefined) {
    return '';
  }
  const [lowX, , lowZ] = site.low;
  const [highX, , highZ] = site.high;
  return /* glsl */ `
uniform highp sampler3D siteCells;
uniform sampler2D siteFloor;
uniform float siteCar[ 11 ];
${indoor === undefined ? '' : indoorGlsl(site, indoor, indoorMapAt)}
vec3 siteTexel( vec3 cell, float row ) {
	return textureLod( siteCells, vec3( cell.x, row + cell.y, cell.z ) / ${vec(texels.size)}, 0.0 ).rgb;
}
// 六個方向是 +X、−X、+Y、−Y、+Z、−Z。漫射看法線、反射看 ray，兩個一起查：
// 每個軸挑法線朝的那邊；法線幾乎不朝那個軸，漫射用不到它，就挑反射的那邊。
mat2x3 siteFaces( vec3 at, vec3 normal, vec3 ray, vec3 low, vec3 cells, float cellFt, float firstRow, float onFloor, vec3 floorLight ) {
	vec3 cell = clamp( ( at - low ) / cellFt, vec3( 0.5 ), cells - 0.5 );
	vec3 rows = firstRow + cells.y * ( vec3( 0.0, 2.0, 4.0 ) + step( mix( ray, normal, step( ${glslFloat(FACING)}, abs( normal ) ) ), vec3( 0.0 ) ) );
	mat3 faces = mat3( siteTexel( cell, rows.x ), mix( siteTexel( cell, rows.y ), floorLight, onFloor ), siteTexel( cell, rows.z ) );
	return mat2x3( faces * abs( normal ), faces * abs( ray ) );
}
// 玩家的車腳下：中心座標、車頭方向的餘弦與正弦、半寬、半長。
float siteCarShade( vec2 at ) {
	at -= vec2( siteCar[ 0 ], siteCar[ 1 ] );
	vec2 beyond = abs( vec2( at.x * siteCar[ 2 ] + at.y * siteCar[ 3 ], at.y * siteCar[ 2 ] - at.x * siteCar[ 3 ] ) ) - vec2( siteCar[ 4 ], siteCar[ 5 ] );
	float gap = length( max( beyond, 0.0 ) ) + min( max( beyond.x, beyond.y ), 0.0 );
	return mix( ${glslFloat(CAR_SHADE_FLOOR)}, 1.0, smoothstep( ${glslFloat(CAR_SHADE_FT[0])}, ${glslFloat(CAR_SHADE_FT[1])}, gap ) );
}
// 玩家車尾的燈：保險桿後面一片光，往後、往兩邊淡掉。
mat2x3 siteRearLight( vec3 at, vec3 normal, vec3 ray ) {
	vec2 off = at.xz - vec2( siteCar[ 0 ], siteCar[ 1 ] );
	vec3 beam = vec3( off.x * siteCar[ 2 ] + off.y * siteCar[ 3 ], at.y - siteCar[ 9 ] - 2.6, off.y * siteCar[ 2 ] - off.x * siteCar[ 3 ] - siteCar[ 5 ] );
	// 左右兩盞當成一條橫的燈。
	beam.x -= clamp( beam.x, 0.7 - siteCar[ 4 ], siteCar[ 4 ] - 0.7 );
	float squared = dot( beam, beam ) + 0.01;
	vec3 lamps = vec3( siteCar[ 6 ], siteCar[ 7 ], siteCar[ 8 ] ) * max( beam.z, 0.0 ) / ( squared * ( squared + 1.0 ) );
	// 轉回世界的方向，再看表面朝著它多少。
	beam = vec3( beam.x * siteCar[ 2 ] - beam.z * siteCar[ 3 ], beam.y, beam.x * siteCar[ 3 ] + beam.z * siteCar[ 2 ] );
	return mat2x3( lamps * max( - dot( beam, normal ), 0.0 ), lamps * max( - dot( beam, ray ), 0.0 ) );
}
// 照到這裡的光：第一欄是漫射（朝 normal），第二欄是從 ray 那邊來的（粗糙表面的反射）。
mat2x3 siteLight( vec3 at, vec3 normal, vec3 ray ) {
	// 房間的牆比地面圖的一格還薄：貼著牆的地面往自己那一側挪半格再查，光才不會漏到牆的另一邊。
	vec2 floorAt = at.xz;
${(indoor ?? []).map((opening) => doorstepGlsl(opening, floorTexelFt)).join('')}	vec2 off;
	vec2 beyond;
	float gap;
${rooms
  .map((room) => {
    const [[x0, , z0], [x1, , z1]] = [room.low, room.high];
    return `	off = at.xz - ${vec([(x0 + x1) / 2, (z0 + z1) / 2])};
	beyond = abs( off ) - ${vec([(x1 - x0) / 2, (z1 - z0) / 2])};
	gap = max( beyond.x, beyond.y );
	if ( abs( gap ) < ${glslFloat(floorTexelFt / 2)} ) {
		floorAt += sign( off ) * step( beyond.yx, beyond ) * ( sign( gap ) * ${glslFloat(floorTexelFt / 2)} - gap );
	}`;
  })
  .join('\n')}
	floorAt = ( floorAt - ${vec([lowX, lowZ])} ) / ${vec([floor.size[0] * floorTexelFt, floor.size[1] * floorTexelFt])};
	vec4 ground = textureLod( siteFloor, floorAt, 0.0 );
	float onFloor = smoothstep( 0.0, ${glslFloat(FACING)}, normal.y ) * ( 1.0 - smoothstep( ${glslFloat(FLOOR_TOP_FT[0])}, ${glslFloat(FLOOR_TOP_FT[1])}, abs( at.y - ground.a ) ) );
	vec3 floorLight = ground.rgb * siteCarShade( at.xz );
	vec3 from = at + normal * ${glslFloat(STAND_OFF_FT)};
	mat2x3 rear = siteRearLight( at, normal, ray );
	// 自己與往外站一步的位置都在房間裡，才查房間的格子：外牆腳下斜斜的土坡不會借到裡面的光。
	vec3 beside = vec3( at.x, from.y, at.z );
${rooms
  .map((room) => `	if ( all( greaterThan( min( from, beside ), ${vec(room.low)} ) ) && all( lessThan( max( from, beside ), ${vec(room.high)} ) ) ) {\n		return rear + ${facesOf(room)};\n	}`)
  .join('\n')}
${
  indoor === undefined
    ? `	vec2 inside = min( at.xz - ${vec([lowX, lowZ])}, ${vec([highX, highZ])} - at.xz );
	return rear + smoothstep( 0.0, ${glslFloat(EDGE_FT)}, min( inside.x, inside.y ) ) * ${facesOf(site)};`
    : `	return rear + ${facesOf(site)};`
}
}
// 六個方向的光加起來；way 是光主要從哪裡來。只查場地的大格子：房間裡差不多就好。
vec3 siteLamp( vec3 at, out vec3 way ) {
	vec3 cell = clamp( ( at - ${vec(site.low)} ) / ${glslFloat(site.cellFt)}, vec3( 0.5 ), ${vec(site.cells)} - 0.5 );
	vec3 sum = vec3( 0.0 );
	way = vec3( 0.0, 1e-3, 0.0 );
	for ( int axis = 0; axis < 3; axis ++ ) {
		vec3 ahead = siteTexel( cell, float( 2 * axis ) * ${glslFloat(site.cells[1])} );
		vec3 behind = siteTexel( cell, float( 2 * axis + 1 ) * ${glslFloat(site.cells[1])} );
		sum += ahead + behind;
		way[ axis ] += dot( ahead - behind, vec3( 1.0 ) );
	}
	return sum;
}
// 一滴雨（一片雪）吃到的光：六個方向平均，再加上自己的車燈（在烘好的光之外）。車庫裡沒有雨。
vec3 siteRainLight( vec3 at ) {
${rooms
  .map((room) => `	if ( all( greaterThan( at, ${vec(room.low)} ) ) && all( lessThan( at, ${vec(room.high)} ) ) ) {\n		return vec3( 0.0 );\n	}`)
  .join('\n')}
	vec3 way;
	vec2 off = at.xz - vec2( siteCar[ 0 ], siteCar[ 1 ] );
	vec3 beam = vec3( off.x * siteCar[ 2 ] + off.y * siteCar[ 3 ], at.y - 2.2, off.x * siteCar[ 3 ] - off.y * siteCar[ 2 ] - siteCar[ 5 ] );
	float away = length( beam );
	return siteLamp( at, way ) / 6.0 + ${vec(HEADLIGHT_IN_RAIN)} * pow( max( beam.z / away, 0.0 ), 60.0 ) / ( 1.0 + away * away * 0.01 );
}
`;
}

/** 接在環境貼圖的取樣後面：晚上漫射整個換掉（環境貼圖是在場地中間拍的，暗的角落也會跟著亮）；還有天光的時候加上去。 */
const USE_LIGHT = /* glsl */ `
#if defined( RE_IndirectDiffuse )
	vec3 siteAt = ( ( vec4( geometryPosition, 1.0 ) - viewMatrix[ 3 ] ) * viewMatrix ).xyz * ${glslFloat(mToFt(1))};
	vec3 siteNormal = transformNormalByInverseViewMatrix( geometryNormal, viewMatrix );
	float siteOpen = 1.0;
	#ifdef CAR_CABIN
		// 車艙裡：有車頂擋著，只剩窗戶進來的光。
		siteOpen = 0.25;
	#endif
	vec3 siteRay = geometryNormal;
	#if defined( RE_IndirectSpecular )
		siteRay = normalize( mix( reflect( - geometryViewDir, geometryNormal ), geometryNormal, pow4( material.roughness ) ) );
	#endif
	siteRay = transformDirectionByInverseViewMatrix( siteRay, viewMatrix );
	mat2x3 siteLit = siteOpen * siteLight( siteAt, siteNormal, siteRay );
	#ifdef SITE_INDOOR
		float siteShare = siteInside( siteAt, siteNormal );
		irradiance *= 1.0 - siteShare;
		iblIrradiance = mix( iblIrradiance, siteLit[ 0 ], siteShare );
		#if defined( RE_IndirectSpecular )
			#if defined( SITE_INDOOR_MAP ) && defined( ENVMAP_TYPE_PMREM )
				radiance = mix( radiance, textureLod( siteIndoorMap, siteReflected( siteAt, siteRay ), roughnessToMip( material.roughness ) ).rgb, siteShare );
				#ifdef USE_CLEARCOAT
					vec3 siteCoatRay = transformDirectionByInverseViewMatrix( reflect( - geometryViewDir, geometryClearcoatNormal ), viewMatrix );
					clearcoatRadiance = mix( clearcoatRadiance, textureLod( siteIndoorMap, siteReflected( siteAt, siteCoatRay ), roughnessToMip( material.clearcoatRoughness ) ).rgb, siteShare );
				#endif
				radiance = mix( radiance, siteLit[ 1 ] * RECIPROCAL_PI, siteShare * smoothstep( 0.25, 0.75, material.roughness ) );
			#else
				// 沒有照片：光滑的也查表，不然車頂會映出外面的天空。
				vec3 siteSheen = siteLit[ 1 ] * RECIPROCAL_PI;
				radiance = mix( radiance, siteSheen * mix( ${glslFloat(SEEN_IN_GLOSS)}, 1.0, smoothstep( 0.1, 0.6, material.roughness ) ), siteShare );
				#ifdef USE_CLEARCOAT
					clearcoatRadiance = mix( clearcoatRadiance, siteSheen * ${glslFloat(SEEN_IN_GLOSS)}, siteShare );
				#endif
			#endif
		#endif
	#elif defined( SITE_DAYLIGHT )
		iblIrradiance += siteLit[ 0 ];
		#if defined( RE_IndirectSpecular )
			radiance += siteLit[ 1 ] * RECIPROCAL_PI * smoothstep( 0.25, 0.75, material.roughness );
		#endif
	#else
		iblIrradiance = siteLit[ 0 ];
		#if defined( RE_IndirectSpecular )
			radiance = mix( radiance, siteLit[ 1 ] * RECIPROCAL_PI, smoothstep( 0.25, 0.75, material.roughness ) );
		#endif
	#endif
#endif
`;

/** 把光的數字裝進貼圖。 */
function fill(texture: DataTexture | Data3DTexture, { data }: LightTexels): void {
  const halves = texture.image.data as Uint16Array;
  // 幾百萬個數字：用迴圈，Uint16Array.from 加上函式慢十倍。
  for (let index = 0; index < data.length; index += 1) {
    halves[index] = DataUtils.toHalfFloat(data[index] ?? 0);
  }
  texture.needsUpdate = true;
}

function toTexture<T extends DataTexture | Data3DTexture>(texture: T): T {
  texture.format = RGBAFormat;
  texture.type = HalfFloatType;
  texture.minFilter = LinearFilter;
  texture.magFilter = LinearFilter;
  // three 替每個材質複製一份 uniform，貼圖也跟著複製，而每複製一次整張就重傳一次：大家用同一個。
  return Object.assign(texture, { clone: () => texture });
}

export interface SiteLight {
  readonly uniforms: Readonly<Record<string, IUniform>>;
  /** 光算好了：裝進貼圖。要在第一次畫之前。 */
  upload(): void;
  /** 雪片自己算多亮用的 GLSL：vec3 siteRainLight( vec3 at )，at 是英尺；要的 uniform 在 uniforms。 */
  readonly dropLight: string;
  /** 雨只在光裡看得到：這個材質的線段照它那裡的光決定多亮，沒有光的地方看不見。 */
  lightRain(material: LineBasicMaterial): void;
  /** 房子裡面拍到的四周（localReflection.ts）：裡面的車漆與玻璃映它，不映外面的那一張。 */
  showIndoors(renderer: WebGLRenderer, captured: Texture): void;
  /** 玩家車尾亮著哪些燈。 */
  setRearLamps(lights: CarLights): void;
  /** 玩家的車在哪裡、站在多高的地面上（世界座標，公尺；大小也是公尺）：腳下的地面跟著暗，車尾的光跟著走。每幀呼叫。 */
  moveCar(pose: { readonly x: number; readonly z: number; readonly headingRad: number }, groundM: number, widthM: number, lengthM: number): void;
  /** 有門的房間（LightOpening.wallFt）：門開著多少，0 是關上、1 是全開。門口外面地上的光跟著收起來。 */
  setDoor(open: number): void;
}

export interface SiteLightOptions {
  /** 下著雨：車漆與車窗上有水珠（materials/carFinish.ts）。 */
  readonly raining: boolean;
  /** 還有天光（黃昏、下雨的白天）：燈光加在天光上面。 */
  readonly daylight: boolean;
  /** 站在房子裡面的哪裡另外拍一張四周（英尺），拍好之後交給 showIndoors；不給 = 不拍。 */
  readonly indoorMapAt?: Vec3 | undefined;
}

/**
 * 把場地的光掛進 three（之後才編譯的材質都用它）；不給 = 用回 three 原本的。建立場景時、建立材質之前呼叫。
 * @param baked 格子排好就可以掛；光算好之後再呼叫 upload
 */
export function installSiteLight(baked: BakedLight, options: SiteLightOptions): SiteLight;
export function installSiteLight(baked: BakedLight | undefined, options: SiteLightOptions): SiteLight | undefined;
export function installSiteLight(baked: BakedLight | undefined, { raining, daylight, indoorMapAt }: SiteLightOptions): SiteLight | undefined {
  if (baked === undefined) {
    Object.assign(ShaderChunk, STOCK_CHUNKS);
    return undefined;
  }
  ShaderChunk.lights_pars_begin =
    STOCK_CHUNKS.lights_pars_begin +
    (raining ? '\n#define SITE_RAIN\n' : '') +
    (daylight ? '\n#define SITE_DAYLIGHT\n' : '') +
    lookupGlsl(baked, indoorMapAt);
  ShaderChunk.lights_fragment_maps = STOCK_CHUNKS.lights_fragment_maps + USE_LIGHT;
  // 每個材質各拿一份 uniform，但貼圖與這個陣列是共用的：改一次，全部的材質都跟著變。
  const car = new Float32Array(11);
  car.set(REAR_LAMPS.tail, 6);
  car[10] = 1;
  const { texels, floor } = baked;
  const cells = toTexture(new Data3DTexture(new Uint16Array(texels.data.length), ...texels.size));
  const ground = toTexture(new DataTexture(new Uint16Array(floor.data.length), floor.size[0], floor.size[1]));
  const indoors = new CubeTexture();
  Object.assign(indoors, { clone: () => indoors });
  const uniforms = {
    siteCells: { value: cells },
    siteFloor: { value: ground },
    siteCar: { value: car },
    ...(indoorMapAt === undefined ? {} : { siteIndoorMap: { value: indoors } }),
  };
  for (const shader of LIT_SHADERS) {
    Object.assign(shader.uniforms, uniforms);
  }
  const dropLight = lookupGlsl(baked);
  return {
    uniforms,
    dropLight,
    upload() {
      fill(cells, texels);
      fill(ground, floor);
    },
    lightRain(material) {
      material.blending = AdditiveBlending;
      material.toneMapped = false;
      material.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, uniforms);
        shader.vertexShader = replaceOnce(
          replaceOnce(shader.vertexShader, '#include <common>', `#include <common>\n${dropLight}\nvarying vec3 vRainLight;`),
          '#include <project_vertex>',
          // 每一條的亮度不同，尾巴（第二個頂點）淡掉。
          `#include <project_vertex>
	float rainStreak = fract( float( gl_VertexID / 2 ) * 0.618034 );
	vRainLight = siteRainLight( position * ${glslFloat(mToFt(1))} ) * ( 0.3 + 0.7 * rainStreak ) * ( 1.0 - float( gl_VertexID % 2 ) )
		// 貼著鏡頭的那幾條會變成又長又白的線：先淡掉。
		* smoothstep( 1.5, 6.0, - mvPosition.z );`,
        );
        shader.fragmentShader = replaceOnce(
          replaceOnce(shader.fragmentShader, '#include <common>', '#include <common>\nvarying vec3 vRainLight;'),
          'vec4( diffuse, opacity )',
          'vec4( diffuse * min( vRainLight, vec3( 3.0 ) ), opacity )',
        );
      };
    },
    showIndoors(renderer, captured) {
      // 每個材質手上都已經是 indoors 這一個：把拍好的那一張接到它底下，不用一個一個換。
      const textureOf = (texture: Texture) => renderer.properties.get(texture) as { __webglTexture?: WebGLTexture };
      Object.assign(textureOf(indoors), { __webglTexture: textureOf(captured).__webglTexture });
    },
    setRearLamps({ braking, reversing }) {
      const red = braking ? REAR_LAMPS.brake : REAR_LAMPS.tail;
      car.set(reversing ? red.map((value, channel) => value + (REAR_LAMPS.reverse[channel] ?? 0)) : red, 6);
    },
    moveCar({ x, z, headingRad }, groundM, widthM, lengthM) {
      car.set([mToFt(x), mToFt(z), Math.cos(headingRad), Math.sin(headingRad), mToFt(widthM) / 2, mToFt(lengthM) / 2]);
      car[9] = mToFt(groundM);
    },
    setDoor(open) {
      car[10] = SHUT_DOOR + (1 - SHUT_DOOR) * open;
    },
  };
}
