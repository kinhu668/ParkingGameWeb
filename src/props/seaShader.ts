// 4-3 海面的著色器：幾道浪一波接一波往岸上走，越近岸越高越陡，破了變成白浪，後面拖著一張泡沫的網；水舌在沙上衝上來又退下去，留下濕沙。
// 座標全用關卡的英尺：x 往東、z 往南；s 是離水邊多遠（往外海為正，沙上是負的）。頂點與片段用同一組公式，泡沫才貼著浪。
import { glslFloat } from '../materials/shaderPatch';
import { SHORE_Z } from './beachProfile';
import { FEET, SAND, SAND_GLSL } from './beachSand';
import { Color } from 'three';

/** 兩道浪相隔多遠；一道浪走到下一道的位置要幾秒。 */
export const WAVE_FT = 62;
const PERIOD_S = 7.4;
/** 一開始（定格）停在浪的哪裡：這一刻有一道剛破、一道正在捲起來。 */
const FROZEN_AT = 0.36;
/** 浪只畫到離岸這麼遠，再出去是平的長浪。 */
export const SURF_FT = 5 * WAVE_FT;

const COMMON = /* glsl */ `
uniform sampler2D seaMap;
uniform float time;
const float WAVE = ${glslFloat(WAVE_FT)};
const float SURF = ${glslFloat(SURF_FT)};

float beatNow() { return time / ${glslFloat(PERIOD_S)} + ${glslFloat(FROZEN_AT)}; }

// 浪頭不是一直線：沙洲深淺不一，有的地方走得快。水邊與最外面不彎，才接得上別的部分。
float bend( float x, float s ) {
	return ( 7.0 * sin( x * 0.0163 + 0.6 ) + 3.4 * sin( x * 0.041 + 2.1 ) ) * smoothstep( 0.0, 50.0, s ) * smoothstep( SURF, SURF - 70.0, s );
}

// 第 id 道浪在 x 那裡的脾氣，大約 0 到 1：大一點的、早一點破的。
float mood( float x, float id ) {
	return clamp( ( textureLod( seaMap, vec2( x / 560.0 + 0.37 * id, 0.21 + 0.43 * id ), 2.0 ).b - 0.5 ) * 1.9 + 0.5, 0.0, 1.0 );
}

// 離這個點最近的浪頭：x = 離浪頭多遠（負的在靠岸那一側）、y = 浪頭離岸多遠、z = 脾氣、w = 破在離岸多遠
vec4 nearest( float s, float x ) {
	float beat = s / WAVE + beatNow();
	float id = floor( beat + 0.5 );
	float off = ( beat - id ) * WAVE;
	float m = mood( x, id );
	return vec4( off, s - off, m, mix( 62.0, 138.0, m ) );
}

// 海面高出平均多少（英尺）：遠的是緩緩的長浪，越近岸越高、前面越陡；破了以後越來越矮。
float swell( float s, float x ) {
	vec4 wave = nearest( s, x );
	float crest = wave.y;
	float tall = 2.75 * mix( 0.72, 1.12, wave.z ) * min( mix( 0.24, 1.0, crest / wave.w ), mix( 1.0, 0.2, smoothstep( wave.w, 330.0, crest ) ) ) * smoothstep( - 6.0, 16.0, crest );
	float steep = mix( 3.3, 15.0, smoothstep( wave.w, wave.w + 120.0, crest ) );
	float off = wave.x < 0.0 ? wave.x / steep : wave.x / 13.0;
	return tall * exp( - ( wave.x < 0.0 ? off * off : pow( off, 1.4 ) ) ) * smoothstep( SURF, SURF - 80.0, s );
}

// 水舌現在衝到水邊以上多遠
float surge( float x, float lobes ) {
	float beat = beatNow();
	float id = floor( beat );
	float t = beat - id;
	float reach = mix( 7.0, 17.0, mood( x * 1.6, id ) ) + 7.0 * ( lobes - 0.5 );
	return reach * ( t < 0.26 ? sin( t * 6.0415 ) : pow( cos( ( t - 0.26 ) * 2.1227 ), 1.25 ) );
}
`;

/** 頂點：beat.x 是這一排在浪裡的位置（幾個浪長；固定不動的排是負的），beat.y 是沙被踩得多亂。 */
export const SEA_VERTEX_HEAD = /* glsl */ `
${COMMON}
attribute vec2 beat;
varying vec4 vSea;
varying vec2 vLean;
`;
export const SEA_VERTEX = /* glsl */ `
#include <begin_vertex>
vec3 spot = transformed * ${FEET};
vLean = vec2( 0.0 );
float lift = 0.0;
if ( beat.x >= 0.0 ) {
	float row = clamp( WAVE * ( beat.x - fract( beatNow() ) ), 0.0, SURF );
	spot.z = ${glslFloat(SHORE_Z)} + row - bend( spot.x, row );
	float s = spot.z - ${glslFloat(SHORE_Z)};
	float x = spot.x;
	lift = swell( s + bend( x, s ), x );
	vLean = ( vec2( swell( s + bend( x + 3.0, s ), x + 3.0 ), swell( s + 0.9 + bend( x, s + 0.9 ), x ) ) - lift ) / vec2( 3.0, 0.9 );
	spot.y += lift;
}
vSea = vec4( spot.x, lift, spot.z, beat.y );
transformed = spot / ${FEET};
`;

const sand = new Color(SAND);

export const SEA_FRAGMENT_HEAD = /* glsl */ `
${COMMON}
${SAND_GLSL}
varying vec4 vSea;
varying vec2 vLean;

// 映出多少天空；這裡是水（1）還是沙（0）。
float seaShine;
float seaDeep;

// 天空在這個方向的亮度（視角空間）。不用環境貼圖：那是在停車場中間拍的，水面會映出瞭望台與車的影子。
vec3 skyAt( vec3 toward ) {
	float up = max( dot( toward, viewMatrix[ 1 ].xyz ), 0.0 );
	vec3 sky = min( vec3( 0.036, 0.108, 0.31 ) / ( up + vec3( 0.0, 0.015, 0.04 ) ), vec3( 0.45, 0.95, 1.4 ) );
	#if NUM_DIR_LIGHTS > 0
		float sunward = max( dot( toward, directionalLights[ 0 ].direction ), 0.0 );
		sky *= 1.0 + 1.5 * sunward * sunward * sunward * sunward;
	#endif
	#ifdef USE_FOG
		float haze = max( 0.0, 1.0 - up / 0.156 );
		sky = mix( sky, fogColor, haze * haze );
	#endif
	return sky;
}

// 照名次拉平的泡沫網：cover 是要佔多少面積。遠處一個像素蓋住好幾格，門檻放寬成平均的灰。
float foamAt( float web, float cover, float blur ) {
	float soft = mix( 0.09, 0.6, blur );
	return smoothstep( 1.0 - cover - soft, 1.0 - cover + soft, web ) * smoothstep( 0.0, 0.06, cover );
}
`;

export const SEA_FRAGMENT = /* glsl */ `
#include <normal_fragment_maps>
{
	vec2 p = vSea.xz;
	float s = p.y - ${glslFloat(SHORE_Z)};
	s += bend( p.x, s );
	float away = length( vViewPosition ) * ${FEET};
	float eye = max( cameraPosition.y * ${FEET} - vSea.y, 2.5 );
	// 一個像素往遠處蓋住幾英尺：波紋要比它大才看得見。
	float span = away * away * 0.0011 / eye;
	float blur = smoothstep( 1.0, 9.0, span );
	float now = time;

	// ── 泡沫 ──
	vec4 web = texture2D( seaMap, p / vec2( 44.0, 36.0 ) + vec2( 0.004, - 0.011 ) * now );
	float fineWeb = texture2D( seaMap, vec2( p.y, p.x ) / 15.0 + 0.02 * now ).a;
	float laceWeb = mix( web.a, fineWeb, 0.38 );
	vec4 wave = nearest( s, p.x );
	// 白浪的前緣是一團一團往前滾的，不是一條線。
	vec4 boil = texture2D( seaMap, vec2( p.x / 19.0, ( p.y + 5.0 * now ) / 13.0 ) );
	float off = wave.x + 3.4 * ( boil.b - 0.5 ) + 2.2 * ( web.b - 0.5 );
	float broken = smoothstep( wave.w + 6.0, wave.w - 12.0, wave.y ) * smoothstep( - 4.0, 10.0, wave.y );
	float churn = smoothstep( - 5.8, - 3.4, off ) * smoothstep( 7.0, 0.5, off );
	float trail = off > 0.0 ? exp( - off / ( 9.0 + 16.0 * wave.z ) ) : 0.0;
	float cover = broken * max( churn, 0.86 * trail ) + 0.26 * smoothstep( 120.0, 20.0, s );
	// 快要破的浪頭先白一條邊。
	cover = max( cover, 0.8 * smoothstep( wave.w + 34.0, wave.w, wave.y ) * smoothstep( 1.7, 0.2, abs( off - 0.4 ) ) );
	float foam = foamAt( laceWeb, clamp( cover, 0.0, 1.0 ), blur );
	foam = max( foam, broken * smoothstep( 0.1, 0.75, churn + 0.5 * ( boil.a - 0.5 ) ) );

	// ── 水 ──
	// 兩層細波交錯著走，加一層大一點的；貼圖的 mipmap 會把遠處的抹平。
	vec2 lean = 0.95 * ( texture2D( seaMap, p / 23.0 + vec2( 0.03, 0.14 ) * now ).rg - 0.5 );
	#ifdef SEA_HIGH
		lean += 0.8 * ( texture2D( seaMap, SAND_TURN * p / 57.0 + vec2( - 0.02, 0.07 ) * now ).rg - 0.5 ) * SAND_TURN;
	#endif
	// 遠處：波紋的大小跟著距離一級一級放大，在畫面上一直是那麼細長的一道一道，不會糊成一片，也不會閃。
	float level = log2( max( span * 16.0, 40.0 ) );
	float tile = exp2( floor( level ) );
	float turned = 0.16 * mod( floor( level ), 2.0 ) - 0.08;
	vec2 far = vec2( 0.36 * p.x, p.y + 2.4 * now );
	vec4 streak = mix( texture2D( seaMap, ( far + vec2( 0.0, turned * p.x ) ) / tile ), texture2D( seaMap, ( far - vec2( 0.0, turned * p.x ) ) / ( 2.0 * tile ) ), fract( level ) );
	// 有的地方風大、有的地方平：大片大片的，水面才不會像一塊布。
	float gust = texture2D( seaMap, p / vec2( 1130.0, 420.0 ) + 0.4 ).b;
	lean += vec2( 0.25, 0.7 ) * smoothstep( 0.2, 0.75, gust ) * ( streak.rg - 0.5 );
	// 貼著水面看，看得到的都是朝著自己的那一面：法線往鏡頭倒一點，遠海才是深藍色，不是一面映著天邊的鏡子。
	vec3 toEye = normalize( cameraPosition * ${FEET} - vec3( vSea.x, vSea.y, vSea.z ) );
	float facing = 0.17 * smoothstep( 0.6, 0.05, toEye.y );
	vec3 up = normalize( vec3( toEye.x * facing - vLean.x - lean.x, 1.0, toEye.z * facing - vLean.y - lean.y ) );

	float patches = texture2D( seaMap, p / vec2( 610.0, 290.0 ) ).b - 0.5;
	float deep = s + 260.0 * patches * smoothstep( 40.0, 300.0, s );
	vec3 water = mix( vec3( 0.17, 0.23, 0.17 ), vec3( 0.062, 0.235, 0.215 ), smoothstep( 4.0, 46.0, s ) );
	water = mix( water, vec3( 0.02, 0.145, 0.175 ), smoothstep( 90.0, 260.0, deep ) );
	water = mix( water, vec3( 0.006, 0.05, 0.1 ), smoothstep( 230.0, 620.0, deep ) );
	water *= 1.0 + 0.7 * ( streak.b - 0.5 );
	// 立起來的浪面很薄，陽光從後面透過來。
	float wall = smoothstep( 0.7, 2.6, vSea.y ) * smoothstep( 7.0, - 1.0, off );
	water = mix( water, vec3( 0.085, 0.4, 0.33 ), 0.8 * wall );

	// ── 沙：乾的、濕的、水膜底下的 ──
	float above = - s;
	float lobes = texture2D( seaMap, vec2( p.x / 95.0, 0.37 ) ).b;
	float tongue = surge( p.x, lobes ) + 1.6 * ( web.b - 0.5 );
	float highWater = 18.5 + 9.0 * ( lobes - 0.5 );
	float wet = smoothstep( highWater + 2.2, highWater - 3.0, above );
	float film = smoothstep( - 0.35, 0.5, tongue - above );
	vec3 ground = sandLook( p, vSea.w );
	vec3 sandColor = vec3( ${glslFloat(sand.r)}, ${glslFloat(sand.g)}, ${glslFloat(sand.b)} ) * ground.z * mix( vec3( 1.0 ), vec3( 0.4, 0.37, 0.34 ), wet );
	// 滿潮線：海帶的碎屑斷斷續續堆成一條。
	float wrack = smoothstep( 1.9, 0.1, abs( above - highWater - 1.8 - 2.4 * ( web.b - 0.5 ) ) ) * smoothstep( 0.5, 0.95, texture2D( seaMap, p / 4.7 ).a );
	sandColor = mix( sandColor, vec3( 0.075, 0.052, 0.026 ), 0.62 * wrack );
	sandColor = mix( sandColor, vec3( 0.13, 0.15, 0.11 ), 0.45 * film );
	// 水舌的邊是一道厚的白沫，後面拖著越來越疏的網。
	float behind = tongue - above;
	float edge = film * ( 0.95 * smoothstep( 2.6, 0.3, behind ) + 0.34 * smoothstep( 17.0, 2.0, behind ) );
	float shoreFoam = foamAt( laceWeb, clamp( edge, 0.0, 1.0 ), blur );
	vec3 bed = normalize( normalize( ( vec4( normal, 0.0 ) * viewMatrix ).xyz ) - ( 1.0 - 0.94 * wet ) * vec3( ground.x, 0.0, ground.y ) );
	float shine = wet * mix( 0.62, 1.0, max( film, smoothstep( 9.0, 0.0, above - tongue ) ) );

	// ── 合在一起 ──
	float sea = smoothstep( - 1.0, 15.0, s );
	foam = mix( shoreFoam, foam, smoothstep( - 2.0, 5.0, s ) );
	diffuseColor.rgb = mix( sandColor, water, sea );
	// 薄的泡沫透出底下的水；白浪裡面一團亮一團暗，腳下最暗。
	float roller = broken * churn;
	float froth = mix( 0.86, 0.66 + 0.5 * boil.a, roller ) - 0.3 * roller * smoothstep( - 1.5, - 5.0, off );
	diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.93, 1.0, 1.05 ) * froth, foam * mix( 0.72 + 0.28 * laceWeb, 1.0, roller ) );
	seaDeep = sea;
	seaShine = max( sea, shine ) * ( 1.0 - 0.9 * foam );
	roughnessFactor = mix( mix( 0.96, mix( 0.42, 0.09, shine ), wet ), mix( 0.1, 0.3, blur ), sea );
	roughnessFactor = mix( roughnessFactor, 0.9, foam );
	vec3 tilted = mix( bed, up, sea );
	// 泡沫是一團一團的：照著網的疏密鼓起來。
	vec2 lumps = 0.7 * ( web.rg - 0.5 ) + 1.9 * roller * ( boil.rg - 0.5 );
	tilted = normalize( mix( tilted, normalize( vec3( lumps.x - vLean.x, 1.0, lumps.y - 0.8 * vLean.y ) ), 0.8 * foam ) );
	normal = normalize( ( viewMatrix * vec4( tilted, 0.0 ) ).xyz );
}
`;

export const SEA_REFLECTION = /* glsl */ `
#include <lights_fragment_maps>
vec3 mirrored = skyAt( reflect( - geometryViewDir, geometryNormal ) );
// 濕沙映出來的天空沒有水面那麼藍，也暗一點。
mirrored = mix( dot( mirrored, vec3( 0.3, 0.55, 0.15 ) ) * vec3( 0.9, 0.86, 0.8 ), mirrored, mix( 0.32, 1.0, seaDeep ) );
radiance = mix( radiance, mirrored, seaShine );
`;
