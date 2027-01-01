// 雪地：路的兩邊是踩實的雪，輪子壓開兩道，中間的管子灑地下水把雪融掉，也把路染成鐵鏽色；前庭掃過，剩薄薄一層。
// 全部畫在著色器裡，不加幾何；只有基地的資料裡有 snow 的關卡才接上這一段。顏色與雪粒跟 props/snowKit.ts 的雪一樣，地上的雪才接得上雪堆。
import { Color, type IUniform, type Material } from 'three';
import { ftToM, mToFt } from '../core/units';
import { PACKED_SNOW, SNOW } from '../props/snowKit';
import type { VehicleDetail } from '../render/quality';
import type { SnowPlan } from '../sites/sitePlan';
import { extend, glslFloat, PATTERNS, replaceOnce, type ShaderSource } from './shaderPatch';

/** 半融的雪泥、管子灑出來的鐵鏽、管子上的水泥與它被染過的顏色、噴嘴。 */
const [SLUSH, RUST, STRIP, STAINED, NOZZLE] = [0x7f7d79, 0x6b5a50, 0x77716a, 0x6f5b4c, 0xa39a86];
/** 管子上那條水泥的半寬、噴嘴的間隔（公尺）。 */
const [STRIP_HALF, PITCH] = [0.115, 1.6];
/** 左右兩輪離車子中線多遠（公尺）。 */
const WHEEL = 0.75;

const vec = (values: readonly number[]): string => `vec${String(values.length)}( ${values.map(glslFloat).join(', ')} )`;
const metres = (feet: readonly number[]): string => vec(feet.map(ftToM));
const rgb = (color: number): string => vec(new Color(color).toArray());

/**
 * snowField( p )：平面上的 p（公尺）。x 雪有多厚（0 沒有、0.4 雪泥、1 踩實的雪），y 有多濕，z 積水，w 鐵鏽。
 */
function fieldGlsl({ road, pipe, bridge, yard, swept, turns }: SnowPlan): string {
  const [pipeX, pipeNorth, pipeSouth] = [pipe.x, pipe.north, pipe.south].map((at) => glslFloat(ftToM(at)));
  const [bridgeX0, bridgeX1, bridgeHalf, mouthWest, mouthEast] = [bridge.x0, bridge.x1, bridge.half, ...bridge.mouths].map((at) => glslFloat(ftToM(at)));
  const [sweptX0, , sweptX1] = swept;
  const ruts = turns.map(({ at, radius, toward }) => `	ruts = max( ruts, snowTurn( p, ${metres(at)}, ${glslFloat(ftToM(radius))}, ${vec(toward)} ) );`).join('\n');
  return /* glsl */ `${PATTERNS}
// 在方框裡面多深（公尺；外面是負的）。
float snowInside( vec2 p, vec4 box ) {
	vec2 deep = min( p - box.xy, box.zw - p );
	return min( deep.x, deep.y );
}
float snowWheels( float off ) {
	return 1.0 - smoothstep( 0.05, 0.24, abs( abs( off ) - ${glslFloat(WHEEL)} ) );
}
// 車子轉彎壓出來的兩道輪跡：只有 toward 那四分之一圈。
float snowTurn( vec2 p, vec2 center, float radius, vec2 toward ) {
	vec2 q = ( p - center ) * toward;
	return snowWheels( length( q ) - radius ) * smoothstep( - 0.7, 0.2, min( q.x, q.y ) );
}
vec4 snowField( vec2 p ) {
	// 順著路拉長的大塊、碎的小塊、近看才有的一粒一粒。
	float drift = noise( p * vec2( 1.3, 0.42 ) + 3.7 );
	float bits = noise( p * vec2( 4.3, 2.3 ) + 11.0 );
	float grit = mix( noise( p * 19.0 ), 0.5, smoothstep( 0.01, 0.04, length( fwidth( p ) ) ) );
	float rough = 0.7 * ( drift - 0.5 ) + 0.4 * ( bits - 0.5 ) + 0.16 * ( grit - 0.5 );
	float ruts = 0.0;
${ruts}
	vec4 field = vec4( 1.0, 0.0, 0.0, 0.0 );

	// 路：離管子越遠雪越多；噴嘴正對面沖得比較開。車子轉上橋的地方早就壓光了。
	float road = smoothstep( - 0.5, 0.1, snowInside( p, ${metres(road)} ) );
	float off = abs( p.x - ${pipeX} );
	float fed = smoothstep( ${pipeNorth} - 1.2, ${pipeNorth} - 0.2, p.y ) * ( 1.0 - smoothstep( ${pipeSouth}, ${pipeSouth} + 3.0, p.y ) );
	float reach = 0.3 + 0.3 * ( noise( vec2( p.y * 0.55, 5.0 ) ) - 0.4 ) + 0.06 * cos( 6.2832 * ( p.y - ${pipeSouth} ) / ${glslFloat(PITCH)} );
	float lane = clamp( ( off - reach ) / 1.25 + 1.25 * rough * smoothstep( 0.1, 0.6, off ), 0.0, 1.0 ) * ( 1.0 - 0.55 * snowWheels( off ) );
	lane *= 1.0 - 0.8 * ( 1.0 - smoothstep( 0.55, 1.05, length( ( p - vec2( ${bridgeX0} - 1.1, 0.5 ) ) / vec2( 2.3, 3.4 ) ) + 0.5 * rough ) );
	lane *= 1.0 - 0.35 * ruts;
	float near = 1.0 - smoothstep( 0.6, 1.8, off );
	float pool = smoothstep( 0.52, 0.8, noise( p * vec2( 2.1, 0.55 ) + 27.0 ) + 0.25 * ( bits - 0.5 ) ) * ( 1.0 - smoothstep( 0.9, 1.5, off ) );
	float rust = 0.55 * exp( - 11.0 * off * off ) + ( 0.3 + 0.55 * drift ) * exp( - 1.5 * off * off );
	field = mix( field, vec4( mix( 1.0, lane, fed ), fed * near, 0.8 * fed * pool, fed * rust ), road );

	// 橋面與兩頭張開的橋口：雪掃到兩邊，中間剩薄薄的一點。
	float across = abs( p.y );
	float open = ${bridgeHalf} + 1.15 * max( ${bridgeX0} + ${mouthWest} - p.x, 0.0 ) + 1.1 * max( p.x - ${bridgeX1} + ${mouthEast}, 0.0 );
	float ragged = p.x + 0.8 * rough;
	float deck = smoothstep( ${bridgeX0} - 0.5, ${bridgeX0} + 0.1, ragged ) * ( 1.0 - smoothstep( ${bridgeX1} + 0.1, ${bridgeX1} + 1.0, ragged ) );
	deck *= step( across, open + 0.2 );
	float swath = clamp( ( across - open + 1.0 ) / 0.85 + 1.3 * rough, 0.0, 1.0 );
	swath = max( swath, 0.75 * smoothstep( 0.5, 0.95, noise( p * 0.8 + 61.0 ) + 0.7 * rough ) ) * ( 1.0 - 0.6 * snowWheels( p.y ) );
	field = mix( field, vec4( swath, 0.7, 0.0, field.w * 0.4 ), deck );

	// 前庭：掃過的薄雪，一朵一朵的，近看有一道一道的帚痕；車格裡掃得最乾淨。
	float yard = snowInside( p, ${metres(yard)} );
	vec2 bent = p + 1.3 * vec2( noise( p * 0.5 + 5.0 ), noise( p * 0.5 + 19.0 ) );
	float veil = 0.68 * noise( bent * vec2( 0.4, 0.58 ) ) + 0.32 * noise( bent * 1.5 + 9.0 );
	float broom = noise( vec2( dot( bent, vec2( 0.5, 0.87 ) ) * 7.0, dot( bent, vec2( 0.87, - 0.5 ) ) * 0.6 ) );
	float thin = 0.36 + 1.7 * ( veil - 0.5 ) + 0.16 * ( broom - 0.5 ) + 0.3 * rough + 0.55 * ( 1.0 - smoothstep( 0.1, 1.3, yard ) );
	float bay = snowInside( p, ${metres(swept)} );
	float stall = snowWheels( p.x - ${glslFloat(ftToM((sweptX0 + sweptX1) / 2))} ) * smoothstep( - 1.4, 0.0, bay );
	// 輪跡：有的地方壓到底，有的地方又蓋上新的雪。
	thin = clamp( thin, 0.0, 0.9 ) * ( 1.0 - max( ruts, stall ) * 0.55 * smoothstep( 0.25, 0.75, noise( p * 0.7 + 33.0 ) ) ) * ( 1.0 - 0.8 * smoothstep( - 0.25, 0.3, bay ) );
	field = mix( field, vec4( thin, 0.85, smoothstep( 0.46, 0.66, 1.0 - veil + 0.2 * ( bits - 0.5 ) ), 0.0 ), smoothstep( - 0.1, 0.25, yard ) );
	return field;
}
`;
}

/** 雪蓋上去之後的樣子：薄的是半透明的雪泥，厚的才是白的；沒人剷的地方有一個一個的腳印。 */
const coverGlsl = ({ road: [x0, , x1], pipe }: SnowPlan): string => /* glsl */ `
float snowOpaque( float depth ) {
	return 0.5 * smoothstep( 0.02, 0.32, depth ) + 0.47 * smoothstep( 0.32, 0.85, depth );
}
// 腳印（徒步街上）：一格一個，前後左右差一點。
float snowPrint( vec2 p ) {
	vec2 grid = ( p + vec2( 0.0, 0.3 * step( 0.5, fract( p.x / 0.68 ) ) ) ) / vec2( 0.34, 0.66 );
	vec2 cell = floor( grid );
	vec2 at = ( fract( grid ) - 0.5 ) * vec2( 0.34, 0.66 ) - vec2( 0.1, 0.24 ) * ( vec2( hash( cell ), hash( cell + 31.7 ) ) - 0.5 );
	at.x += ( hash( cell + 7.3 ) - 0.5 ) * 0.5 * at.y;
	float middle = snowInside( p, vec4( ${glslFloat(ftToM(x0) + 1)}, -80.0, ${glslFloat(ftToM(x1) - 1.4)}, 0.0 ) );
	float here = step( p.y, ${glslFloat(ftToM(pipe.north) - 2.6)} ) * smoothstep( 0.0, 0.3, middle );
	return here * step( 0.25, hash( cell + 3.1 ) ) * ( 1.0 - smoothstep( 0.7, 1.15, length( at / vec2( 0.055, 0.14 ) ) ) );
}
vec3 snowTone( vec2 p, float depth, float rust ) {
	float shade = 0.94 + 0.16 * noise( p * 0.8 + 40.0 ) - 0.16 * noise( p * 6.0 ) - 0.25 * snowPrint( p );
	vec3 tone = mix( ${rgb(SLUSH)}, mix( ${rgb(PACKED_SNOW)}, ${rgb(SNOW)}, smoothstep( 0.7, 1.0, depth ) ), smoothstep( 0.2, 0.75, depth ) ) * shade;
	return mix( tone, tone * vec3( 0.7, 0.5, 0.36 ), min( rust, 0.8 ) );
}
`;

/** 近看的雪：一粒一粒的（跟 snowKit.ts 一樣粗細）、手掌大的起伏，厚薄交界的地方有一道坡。 */
const SLOPE = /* glsl */ `
vec3 snowRise( vec2 q ) {
	vec2 cell = floor( q );
	vec2 f = q - cell;
	vec2 u = f * f * ( 3.0 - 2.0 * f );
	float a = hash( cell );
	float b = hash( cell + vec2( 1.0, 0.0 ) ) - a;
	float c = hash( cell + vec2( 0.0, 1.0 ) ) - a;
	float d = hash( cell + 1.0 ) - a - b - c;
	return vec3( 6.0 * f * ( 1.0 - f ) * ( vec2( b, c ) + d * u.yx ), a + b * u.x + c * u.y + d * u.x * u.y );
}
vec2 snowSlope( vec2 p, float depth ) {
	vec2 feet = p * ${glslFloat(mToFt(1))};
	float pixel = length( fwidth( feet ) );
	float tall = 0.05 * smoothstep( 0.1, 0.9, depth ) - 0.035 * snowPrint( p );
	vec2 px = dFdx( p );
	vec2 py = dFdy( p );
	vec2 rise = vec2( dFdx( tall ), dFdy( tall ) );
	vec2 bank = vec2( rise.x * py.y - rise.y * px.y, rise.y * px.x - rise.x * py.x ) / ( px.x * py.y - px.y * py.x );
	vec2 grain = ( 1.0 - smoothstep( 0.012, 0.05, pixel ) ) * 0.13 * snowRise( feet * 29.0 ).xy;
	return 0.16 * snowRise( feet * 0.9 ).xy + grain + ( 1.0 - smoothstep( 0.03, 0.12, pixel ) ) * 0.4 * clamp( bank, - 0.6, 0.6 );
}
`;

/** 管子：路面上一條水泥、噴嘴，往兩邊各噴兩道細細的水。wash 是水的亮度，strip 是水泥那一條。 */
function pipeGlsl({ pipe }: SnowPlan): string {
  const [x, north, south] = [pipe.x, pipe.north, pipe.south].map((at) => glslFloat(ftToM(at)));
  return /* glsl */ `
uniform float uSnowTime;
vec4 snowPipe( vec2 p, vec3 under, out float water ) {
	water = 0.0;
	float off = p.x - ${x};
	vec2 wide = max( fwidth( p ), vec2( 0.0005 ) );
	if ( abs( off ) > 1.0 || p.y < ${north} - 0.1 || p.y > ${south} ) {
		return vec4( under, 0.0 );
	}
	float cell = floor( ( ${south} - p.y ) / ${glslFloat(PITCH)} );
	vec2 q = vec2( off, ${south} - p.y - ( cell + 0.5 ) * ${glslFloat(PITCH)} );
	float strip = cover( off, ${glslFloat(-STRIP_HALF)}, ${glslFloat(STRIP_HALF)}, wide.x );
	float stain = 0.35 + 0.4 * noise( p * vec2( 3.0, 1.1 ) + 8.0 ) + 0.3 * noise( p * vec2( 23.0, 7.0 ) ) + 0.3 * exp( - 7.0 * q.y * q.y );
	vec3 tone = mix( ${rgb(STRIP)}, ${rgb(STAINED)}, min( stain, 1.0 ) ) * ( 0.72 + 0.4 * noise( p * vec2( 31.0, 13.0 ) + 4.0 ) );
	// 一節一節的接縫、管子兩邊與路面之間的細縫。
	tone *= 1.0 - 0.7 * cover( abs( q.y ), 0.79, 0.81, wide.y );
	tone *= 1.0 - 0.45 * cover( abs( off ), ${glslFloat(STRIP_HALF - 0.012)}, ${glslFloat(STRIP_HALF)}, wide.x );
	float ring = length( q );
	float pixel = max( wide.x, wide.y );
	tone = mix( tone, ${rgb(NOZZLE)}, 1.0 - smoothstep( 0.05 - pixel, 0.05 + pixel, ring ) );
	tone *= 1.0 - 0.75 * ( 1.0 - smoothstep( 0.0, 0.006 + pixel, abs( ring - 0.034 ) ) ) * min( 1.0, 0.012 / pixel );
	tone *= 1.0 - 0.85 * ( 1.0 - smoothstep( 0.012, 0.012 + pixel, ring ) );
	// 水線貼著路面：從噴嘴往外彎，一滴一滴往外跑，落地的地方濺開。
	vec2 m = abs( q );
	float jet = hash( vec2( cell, dot( sign( q ), vec2( 1.0, 2.0 ) ) ) );
	float far = 0.36 + 0.2 * jet;
	float gone = m.x / far;
	float lean = 0.12 + 0.2 * fract( 7.0 * jet );
	float line = abs( m.y - lean * gone * ( 0.3 + 0.7 * gone ) ) * 0.85;
	// 越往外越散：水線斷成長短不一的水珠，左右也飄開一點。
	float flow = 9.0 * gone * gone - 3.6 * uSnowTime + 17.0 * jet;
	line = max( 0.0, line - 0.004 * gone ) + 0.02 * gone * abs( noise( vec2( 1.7 * flow, 3.0 * jet ) ) - 0.5 );
	float drops = smoothstep( 0.4, 0.62, noise( vec2( 2.6 * flow, 40.0 * jet ) ) );
	water = 0.6 * ( 1.0 - smoothstep( 0.002, 0.003 + pixel, line ) ) * min( 1.0, 0.009 / pixel ) * step( 0.045, m.x ) * step( gone, 1.0 );
	water *= mix( 0.6, drops, smoothstep( 0.0, 0.35, gone ) );
	vec2 landing = m - vec2( far, lean );
	vec2 bead = fract( p * 34.0 ) - 0.3 - 0.4 * hash( floor( p * 34.0 ) );
	float splash = step( 0.5, hash( floor( p * 34.0 ) + floor( 5.0 * uSnowTime ) ) ) * ( 1.0 - smoothstep( 0.02, 0.13, length( landing ) ) );
	water = max( water, 0.55 * ( 1.0 - smoothstep( 0.05, 0.2, length( bead ) ) ) * splash );
	return vec4( tone, strip );
}
`;
}

/** 片段的開頭：自己的世界座標。 */
function place(shader: ShaderSource, functions: string): void {
  shader.vertexShader = replaceOnce(
    replaceOnce(shader.vertexShader, 'void main() {', 'varying vec2 vSnowAt;\nvoid main() {'),
    '#include <begin_vertex>',
    '#include <begin_vertex>\nvSnowAt = ( modelMatrix * vec4( position, 1.0 ) ).xz;',
  );
  shader.fragmentShader = replaceOnce(shader.fragmentShader, 'void main() {', `varying vec2 vSnowAt;\n${functions}\nvoid main() {`);
}

/** 大片的柏油（props/groundShader.ts）：雪底下沒有倒影，灑水的地方更濕。 */
export function addSnowToGround(material: Material, plan: SnowPlan, detail: VehicleDetail, time: IUniform<number>): void {
  extend(material, `snow ground ${detail} ${JSON.stringify(plan)}`, (shader) => {
    shader.uniforms['uSnowTime'] = time;
    place(shader, `${fieldGlsl(plan)}${coverGlsl(plan)}${SLOPE}${pipeGlsl(plan)}`);
    let fragment = shader.fragmentShader;
    fragment = replaceOnce(
      fragment,
      'float groundWet = 0.0;',
      'vec4 snow = snowField( vSnowAt );\nfloat snowHides = snowOpaque( snow.x );\nfloat groundWet = 0.0;',
    );
    // 舊的柏油帶點土色，濕了也不會全黑。
    fragment = replaceOnce(
      fragment,
      'groundColor *= 1.0 - uGroundWet.z * groundWet;',
      `groundWet = max( groundWet, snow.y ) * ( 1.0 - snowHides );
	groundPuddle = max( groundPuddle * 0.5, snow.z ) * ( 1.0 - smoothstep( 0.0, 0.5, snow.x ) );
	groundColor = groundColor * vec3( 1.5, 1.42, 1.32 ) * ( 1.0 - 0.7 * uGroundWet.z * groundWet );`,
    );
    fragment = replaceOnce(
      fragment,
      'diffuseColor.rgb = groundColor;',
      `groundColor = mix( groundColor, ${rgb(RUST)} * ( 0.5 + 0.6 * groundCoarse ), 0.62 * min( snow.w, 1.0 ) );
float snowWater;
vec4 snowStrip = snowPipe( vSnowAt, groundColor, snowWater );
groundColor = mix( groundColor, snowStrip.rgb, snowStrip.a );
snowHides *= 1.0 - snowStrip.a;
groundColor = mix( groundColor, snowTone( vSnowAt, snow.x, snow.w ), snowHides );
groundColor = mix( groundColor, vec3( 0.62, 0.66, 0.72 ), snowWater );
diffuseColor.rgb = groundColor;`,
    );
    if (detail === 'high') {
      fragment = replaceOnce(fragment, 'groundSlope += groundRipple;', 'groundSlope += groundRipple;\n	groundSlope = mix( groundSlope, snowSlope( vSnowAt, snow.x ), snowHides );');
    }
    shader.fragmentShader = replaceOnce(
      fragment,
      '#include <lights_physical_fragment>',
      'roughnessFactor = mix( roughnessFactor, mix( 0.5, 0.95, smoothstep( 0.2, 0.7, snow.x ) ), snowHides );\n#include <lights_physical_fragment>',
    );
  });
}

/**
 * 平放在地上的別的東西（畫的線、橋面的石板）：一樣的雪蓋上去，露出來的地方是濕的。
 * @param most 雪最多蓋掉幾成：車格的線留三成，才看得出來
 */
export function addSnowOver(material: Material, plan: SnowPlan, most: number): void {
  extend(material, `snow over ${String(most)} ${JSON.stringify(plan)}`, (shader) => {
    place(shader, `${fieldGlsl(plan)}${coverGlsl(plan)}`);
    shader.fragmentShader = replaceOnce(
      shader.fragmentShader,
      '#include <lights_physical_fragment>',
      `{
	vec4 snow = snowField( vSnowAt );
	float hides = ${glslFloat(most)} * snowOpaque( snow.x );
	diffuseColor.rgb = mix( diffuseColor.rgb * ( 1.0 - 0.3 * snow.y ), snowTone( vSnowAt, snow.x, snow.w ), hides );
	roughnessFactor = mix( mix( roughnessFactor, 0.3, 0.8 * snow.y ), 0.9, hides );
}
#include <lights_physical_fragment>`,
    );
  });
}
