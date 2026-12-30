// 園藝中心自己的兩種材質：印了圖案的塑膠袋（bags），與半透明的東西（sheer：遮光網、溫室的玻璃與中空板、棧板上的膠膜、積水）。
// 圖案、皺摺、霧氣、水珠都在著色器裡算，不用貼圖。
import { DoubleSide, MeshDepthMaterial, MeshNormalMaterial, MeshStandardMaterial } from 'three';
import { extend, replaceOnce, type ShaderSource } from '../materials/shaderPatch';
import type { VehicleDetail } from '../render/quality';

const NOISE = /* glsl */ `
float yardHash( vec2 p ) {
  vec3 q = fract( vec3( p.xyx ) * 0.1031 );
  q += dot( q, q.yzx + 33.33 );
  return fract( ( q.x + q.y ) * q.z );
}
float yardNoise( vec2 p ) {
  vec2 i = floor( p );
  vec2 f = fract( p );
  f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( yardHash( i ), yardHash( i + vec2( 1.0, 0.0 ) ), f.x ), mix( yardHash( i + vec2( 0.0, 1.0 ) ), yardHash( i + vec2( 1.0, 1.0 ) ), f.x ), f.y );
}
// 高度（公尺）往畫面右邊、上面各差多少：把法線推過去。
vec3 yardDent( vec3 facing, vec3 at, vec2 slope ) {
  vec3 dx = dFdx( at );
  vec3 dy = dFdy( at );
  vec3 r1 = cross( dy, facing );
  vec3 r2 = cross( facing, dx );
  float det = dot( dx, r1 );
  return normalize( abs( det ) * facing - sign( det ) * ( slope.x * r1 + slope.y * r2 ) );
}
`;

/** 在頂點與片段著色器裡各加一段宣告，再把 vertex 接在頂點著色器的最後面。 */
function declare(shader: ShaderSource, attributes: string, varyings: string, vertex: string, functions: string): void {
  shader.vertexShader = replaceOnce(replaceOnce(shader.vertexShader, 'void main() {', `${attributes}\n${varyings}\nvoid main() {`), '#include <project_vertex>', `#include <project_vertex>\n${vertex}`);
  shader.fragmentShader = replaceOnce(shader.fragmentShader, 'void main() {', `${varyings}\n${functions}\nvoid main() {`);
}

const after = (shader: ShaderSource, anchor: string, code: string): void => {
  shader.fragmentShader = replaceOnce(shader.fragmentShader, anchor, `${anchor}\n${code}`);
};

// ── 塑膠袋 ───────────────────────────────────────────────────────────────

/** 袋子上印的東西；數字給著色器認。 */
export const DESIGN = { soil: 1, bark: 2, compost: 3, pebbles: 4, raisedBed: 5 } as const;
export type Design = keyof typeof DESIGN;

/**
 * 袋面座標 p：x 沿著長邊（兩端的封口是 ±1），y 繞著袋身一圈（正面的中線是 0、兩側的折邊是 ±1、背面的中線是 ±2）。
 * 疊起來之後從旁邊看到的是折邊，所以每一種在 ±1 附近都有一條色帶。
 */
const BAG_PRINT = /* glsl */ `
float inside( float low, float high, float value, float soft ) {
  return smoothstep( low - soft, low + soft, value ) * ( 1.0 - smoothstep( high - soft, high + soft, value ) );
}
// 一行一行的小字：近看是長短不一的短線，遠看淡成一片。
float smallPrint( vec2 q ) {
  float row = floor( q.y );
  float word = smoothstep( 0.22, 0.3, yardNoise( vec2( q.x * 2.3 + 3.7 * row, row * 5.0 ) ) );
  float line = word * ( 1.0 - smoothstep( 0.2, 0.34, abs( fract( q.y ) - 0.5 ) ) );
  return mix( 0.34, line, 1.0 - smoothstep( 0.2, 0.7, fwidth( q.y ) ) );
}
// 一格一塊的石頭或樹皮：x 是離邊緣多遠，y 是那一塊的亂數。
vec2 pieces( vec2 p ) {
  vec2 i = floor( p );
  vec2 f = fract( p );
  float first = 8.0;
  float second = 8.0;
  float id = 0.0;
  for ( int y = -1; y <= 1; y ++ ) {
    for ( int x = -1; x <= 1; x ++ ) {
      vec2 g = vec2( float( x ), float( y ) );
      float r = yardHash( i + g );
      vec2 d = g + 0.5 + 0.36 * vec2( sin( 6.28 * r ), cos( 17.0 * r ) ) - f;
      float away = dot( d, d );
      if ( away < first ) {
        second = first;
        first = away;
        id = r;
      } else if ( away < second ) {
        second = away;
      }
    }
  }
  return vec2( sqrt( second ) - sqrt( first ), id );
}
vec3 bagPrint( vec3 film, vec3 ink, int design, float seed, vec2 p ) {
  float side = abs( p.y );
  vec2 w = fwidth( p ) + 0.0005;
  float far = smoothstep( 0.02, 0.09, max( w.x, w.y ) );
  vec3 color = film;
  if ( design == 1 ) {
    // 培養土：折邊一條米色帶；正面一個橢圓，裡面一輪太陽、幾行字（上半留給印上去的牌子）。
    float oval = 1.0 - smoothstep( 1.0 - 3.0 * w.x, 1.0 + 3.0 * w.x, length( p / vec2( 0.7, 0.52 ) ) );
    color = mix( color, ink, max( oval, inside( 0.8, 1.2, side, w.y ) ) );
    float sun = 1.0 - smoothstep( 0.23 - w.y, 0.23 + w.y, length( p - vec2( 0.36, 0.02 ) ) );
    color = mix( color, vec3( 0.78, 0.23, 0.02 ), sun * oval );
    color = mix( color, film * 0.7, oval * inside( -0.52, 0.06, p.x, w.x ) * inside( 0.04, 0.3, p.y, w.y ) * smallPrint( vec2( p.x * 9.0, p.y * 19.0 ) ) );
    color = mix( color, vec3( 0.78, 0.23, 0.02 ), inside( 0.8, 0.86, abs( p.x ), w.x ) );
  } else if ( design == 2 ) {
    // 樹皮：滿版的木片照片，正面橫過一條米色的底、上面有字；折邊細細的兩條線。
    mat2 lean = mat2( 0.88, -0.47, 0.47, 0.88 );
    vec2 big = pieces( lean * p * vec2( 8.0, 21.0 ) + 40.0 * seed );
    vec2 small = pieces( p * lean * vec2( 17.0, 34.0 ) + 71.0 * seed );
    vec2 chip = mix( small, big, step( 0.42, big.y ) );
    vec3 tint = mix( vec3( 1.15, 0.95, 0.8 ), vec3( 0.8, 0.95, 1.1 ), fract( chip.y * 9.0 ) );
    vec3 chips = film * tint * ( 0.42 + 1.25 * fract( chip.y * 5.0 ) ) * ( 0.35 + 0.65 * smoothstep( 0.04, 0.28, chip.x ) );
    chips = mix( chips, film * 0.72, smoothstep( 0.012, 0.045, max( w.x, w.y ) ) );
    color = mix( color, chips, inside( -0.74, 0.74, p.x, w.x ) * ( 1.0 - inside( 0.86, 1.14, side, w.y ) ) );
    float plate = inside( -0.62, 0.62, p.x, w.x ) * inside( -0.3, 0.3, p.y, w.y );
    color = mix( color, ink, max( plate, max( inside( 0.86, 0.9, side, w.y ), inside( 1.1, 1.14, side, w.y ) ) ) );
    color = mix( color, film * 0.5, plate * inside( -0.5, 0.5, p.x, w.x ) * inside( -0.22, 0.22, p.y, w.y ) * smallPrint( vec2( p.x * 6.0, p.y * 10.0 ) ) );
  } else if ( design == 3 ) {
    // 堆肥：黑袋，草綠的寬邊；正面一片葉子。
    color = mix( color, ink, inside( 0.82, 1.16, side, w.y ) );
    color = mix( color, ink, inside( 0.7, 0.735, side, w.y ) );
    vec2 q = vec2( p.x, p.y ) / vec2( 0.42, 0.34 );
    float leaf = 1.0 - smoothstep( 1.0 - 4.0 * w.x, 1.0 + 4.0 * w.x, abs( q.y ) + q.x * q.x * ( 1.0 + 0.3 * q.x ) );
    float vein = inside( -0.03, 0.03, q.y, 3.0 * w.y );
    color = mix( color, ink, leaf * ( 1.0 - vein ) );
    color = mix( color, vec3( 0.23, 0.24, 0.2 ), inside( 0.5, 0.76, abs( p.x ), w.x ) * inside( -0.4, 0.4, p.y, w.y ) * smallPrint( vec2( p.x * 14.0, p.y * 20.0 ) ) );
  } else if ( design == 4 ) {
    // 卵石：透明的袋子看得到裡面的石頭，正面貼一張白標。
    vec2 stone = pieces( p * vec2( 13.0, 10.5 ) + 53.0 * seed );
    vec3 tone = mix( vec3( 0.36, 0.31, 0.26 ), vec3( 0.12, 0.12, 0.13 ), step( 0.62, stone.y ) );
    tone = mix( tone, vec3( 0.5, 0.42, 0.33 ), step( 0.86, stone.y ) ) * ( 0.75 + 0.6 * fract( stone.y * 7.0 ) );
    color = film * tone * mix( 0.2 + 1.1 * smoothstep( 0.0, 0.55, stone.x ), 0.85, far );
    float label = inside( -0.46, 0.46, p.x, w.x ) * inside( -0.46, 0.46, p.y, w.y );
    vec3 paper = mix( vec3( 0.66, 0.64, 0.58 ), ink, inside( -0.46, -0.12, p.y, w.y ) );
    paper = mix( paper, ink * 0.5, inside( -0.36, 0.36, p.x, w.x ) * inside( -0.04, 0.38, p.y, w.y ) * smallPrint( vec2( p.x * 11.0, p.y * 18.0 ) ) );
    color = mix( color, paper, label );
    color = mix( color, ink, inside( 0.84, 0.9, abs( p.x ), w.x ) );
  } else {
    // 花壇土：淺色袋，正面綠色的坡、坡上幾朵大花；折邊兩條色線。
    float hill = 0.08 + 0.16 * sin( 2.6 * p.x + 0.6 );
    color = mix( color, vec3( 0.07, 0.2, 0.06 ), inside( - hill, 0.78, p.y, w.y ) );
    for ( int k = 0; k < 4; k ++ ) {
      vec2 at = vec2( -0.66 + 0.44 * float( k ), -0.16 - 0.12 * sin( 2.6 * float( k ) ) );
      vec2 d = p - at;
      float petals = 0.15 + 0.035 * cos( 6.0 * atan( d.y, d.x ) );
      float r = length( d );
      color = mix( color, k == 1 ? vec3( 0.75, 0.2, 0.03 ) : ink, 1.0 - smoothstep( petals - w.x, petals + w.x, r ) );
      color = mix( color, vec3( 0.8, 0.5, 0.05 ), 1.0 - smoothstep( 0.045 - w.x, 0.045 + w.x, r ) );
    }
    color = mix( color, ink, inside( 0.84, 0.95, side, w.y ) );
    color = mix( color, vec3( 0.07, 0.2, 0.06 ), inside( 1.03, 1.12, side, w.y ) );
  }
  // 背面：說明文字。
  color = mix( color, mix( ink, film, 0.35 ), inside( 1.42, 2.1, side, w.y ) * inside( -0.7, 0.7, p.x, w.x ) * smallPrint( vec2( p.x * 12.0, p.y * 22.0 ) ) * 0.6 );
  // 兩端的封口：壓出來的細橫紋，膜在那裡是單獨兩層，看起來比較淺。
  float seal = smoothstep( 0.93 - 0.5 * w.x, 0.93 + 0.5 * w.x, abs( p.x ) );
  float crimp = mix( 0.5 + 0.5 * cos( p.x * 520.0 ), 0.5, smoothstep( 0.002, 0.008, w.x ) );
  return mix( color, film * 0.8 + 0.06, seal * ( 0.45 + 0.4 * crimp ) );
}
`;

/** 袋子的皺摺、裡面一團一團的土、表面的雨珠：高度，單位是英尺。 */
const BAG_FOLDS = /* glsl */ `
float bagHeight( vec2 p, float seed, float drops ) {
  vec2 q = p + 31.0 * seed;
  float ends = smoothstep( 0.3, 1.0, abs( p.x ) );
  float folds = yardNoise( vec2( q.x * 1.7, q.y * 9.0 ) ) * ends;
  float lumps = yardNoise( q * vec2( 3.4, 3.0 ) ) + 0.2 * yardNoise( q * vec2( 11.0, 8.0 ) );
  float crease = 1.0 - abs( 2.0 * yardNoise( q * vec2( 1.6, 5.3 ) + 5.0 ) - 1.0 );
  float fine = 1.0 - abs( 2.0 * yardNoise( vec2( q.x * 5.0 + q.y * 3.0, q.y * 15.0 ) + 11.0 ) - 1.0 );
  float height = 0.05 * folds + 0.03 * lumps + 0.03 * crease * crease * crease * crease + 0.006 * fine * fine * fine;
  vec2 cell = q * vec2( 21.0, 17.0 );
  vec2 at = floor( cell );
  float r = yardHash( at );
  float size = 0.08 + 0.26 * yardHash( at + 13.0 );
  float d = length( fract( cell ) - 0.5 - ( 0.9 - 2.0 * size ) * vec2( yardHash( at + 7.0 ) - 0.5, yardHash( at + 3.0 ) - 0.5 ) ) / size;
  return height + drops * step( 0.66, r ) * ( size / 40.0 ) * sqrt( max( 0.0, 1.0 - d * d ) );
}
`;

/** 塑膠袋：頂點顏色是膜的底色；ink 是第二種顏色，加上圖樣的編號（整數）與這一袋自己的亂數（小數）。 */
export function createBagMaterial(detail: VehicleDetail): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.36, vertexColors: true });
  extend(material, `nurseryBags ${detail}`, (shader) => {
    const varyings = 'varying vec2 vPrint;\nvarying vec4 vInk;';
    declare(shader, 'attribute vec4 ink;', varyings, 'vPrint = uv;\nvInk = ink;', NOISE + BAG_PRINT + BAG_FOLDS);
    after(
      shader,
      '#include <color_fragment>',
      `float bagSeed = fract( vInk.w );
      diffuseColor.rgb = bagPrint( vColor.rgb, vInk.rgb, int( floor( vInk.w ) ), bagSeed, vPrint );
      // 泥：一抹一抹很淡的，加上零星的土粒。
      vec2 bagAt = vPrint + 90.0 * bagSeed;
      float bagSmear = yardNoise( bagAt * vec2( 1.3, 2.4 ) ) * yardNoise( bagAt * vec2( 9.0, 21.0 ) );
      vec2 bagCell = floor( bagAt * vec2( 34.0, 28.0 ) );
      float bagGrain = yardHash( bagCell );
      float bagCrumb = 1.0 - smoothstep( 0.3, 0.45, length( fract( bagAt * vec2( 34.0, 28.0 ) ) - 0.5 - 0.3 * vec2( bagGrain - 0.5, yardHash( bagCell + 5.0 ) - 0.5 ) ) / ( 0.35 + 0.65 * fract( bagGrain * 77.0 ) ) );
      bagCrumb *= step( 0.93, bagGrain ) * step( 0.5, yardNoise( bagAt * 2.6 ) ) * ( 1.0 - smoothstep( 0.008, 0.02, fwidth( vPrint.y ) ) );
      diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.085, 0.058, 0.04 ), max( 0.42 * smoothstep( 0.2, 0.7, bagSmear ), 0.75 * bagCrumb ) );`,
    );
    if (detail === 'high') {
      after(
        shader,
        '#include <normal_fragment_maps>',
        `{
          vec2 dpx = dFdx( vPrint );
          vec2 dpy = dFdy( vPrint );
          float grain = max( length( dpx ), length( dpy ) );
          float drops = ( 1.0 - smoothstep( 0.004, 0.012, grain ) ) * smoothstep( 0.35, 0.7, inverseTransformDirection( normal, viewMatrix ).y );
          float height = bagHeight( vPrint, bagSeed, drops );
          vec2 slope = vec2( bagHeight( vPrint + dpx, bagSeed, drops ), bagHeight( vPrint + dpy, bagSeed, drops ) ) - height;
          normal = yardDent( normal, - vViewPosition, 0.3048 * slope * ( 1.0 - smoothstep( 0.05, 0.2, grain ) ) );
        }`,
      );
    }
  });
  return material;
}

// ── 半透明的 ─────────────────────────────────────────────────────────────

/** 哪一種：寫在貼圖座標的 y；x 是織紋、中空板直條、膠膜一圈一圈的那個方向的座標（英尺）。 */
export const SHEER = { net: 0, glass: 1, twinWall: 2, wrap: 3, water: 4 } as const;
export type Sheer = keyof typeof SHEER;

const SHEER_COLOR = /* glsl */ `
int sheer = int( vSheer.y + 0.5 );
float sheerShine = 1.0;
float sheerThrough = 0.0;
float sheerRough = 0.3;
if ( sheer == 0 ) {
  // 遮光網：針織的橫紋，一段鬆一段緊。
  float weave = 1.0 - smoothstep( 0.25, 0.8, fwidth( vSheer.x * 18.0 ) );
  float loose = yardNoise( vSheerAt.xz * vec2( 0.5, 1.7 ) );
  diffuseColor.a *= ( 0.86 + 0.2 * loose ) * ( 1.0 - 0.5 * weave * step( 0.55, fract( vSheer.x * 18.0 ) ) );
  sheerShine = 0.12;
  sheerThrough = 1.0;
  sheerRough = 0.75;
} else if ( sheer == 1 ) {
  // 溫室的玻璃：裡面凝著一層霧，水滴往下流的地方是透明的。
  vec2 q = vec2( vSheer.x, vSheerAt.y );
  float runs = smoothstep( 0.55, 0.8, yardNoise( q * vec2( 9.0, 0.7 ) ) ) * smoothstep( 0.3, 0.7, yardNoise( q * vec2( 2.0, 0.5 ) + 9.0 ) );
  float mist = 0.55 + 0.9 * yardNoise( q * vec2( 0.55, 0.8 ) + 3.0 );
  diffuseColor.a = clamp( diffuseColor.a * mist * ( 1.0 - 0.55 * runs ), 0.06, 0.95 );
  sheerThrough = 0.9;
  sheerRough = 0.07;
  sheerShine = 1.6;
} else if ( sheer == 2 ) {
  // 中空板：一條一條直的隔層（遠看只剩粗的幾條）；裡面的水氣聚在下半截，牆腳長了一點青苔。
  float fine = fwidth( vSheer.x );
  float ribs = 0.16 * ( 1.0 - smoothstep( 0.2, 0.7, fine * 26.0 ) ) * step( 0.8, fract( vSheer.x * 26.0 ) );
  float bands = 0.1 * ( 1.0 - smoothstep( 0.25, 0.8, fine * 3.0 ) ) * yardNoise( vec2( vSheer.x * 3.0, 0.5 ) );
  float damp = yardNoise( vec2( vSheer.x * 0.7, vSheerAt.y * 0.4 ) + 7.0 ) * ( 1.0 - smoothstep( 2.0, 8.0, vSheerAt.y ) );
  float moss = ( 1.0 - smoothstep( 0.8, 2.4 + 1.5 * yardNoise( vec2( vSheer.x * 1.9, 3.0 ) ), vSheerAt.y ) );
  diffuseColor.rgb *= ( 1.0 - ribs - bands ) * mix( vec3( 1.0 ), vec3( 0.72, 0.8, 0.62 ), 0.55 * moss );
  diffuseColor.a *= 1.0 - 0.22 * damp;
  sheerThrough = 1.0;
  sheerRough = 0.24;
} else if ( sheer == 3 ) {
  // 膠膜：一圈壓一圈的邊、繃緊的斜紋。
  vec2 q = vec2( vSheer.x, vSheerAt.y );
  float lap = abs( fract( q.y * 1.35 + 0.05 * q.x + 0.12 * yardNoise( q * vec2( 0.8, 2.0 ) ) ) - 0.5 );
  float pull = yardNoise( vec2( q.x * 1.1 + q.y * 0.4, q.y * 13.0 ) );
  diffuseColor.a *= 0.3 + 1.5 * smoothstep( 0.47, 0.5, lap ) + 1.3 * smoothstep( 0.62, 0.95, pull );
  sheerRough = 0.16;
  sheerShine = 1.5;
} else {
  // 積水：水面映著天，邊上淡掉。
  sheerShine = smoothstep( 0.02, 0.2, diffuseColor.a );
  sheerRough = 0.03;
}
`;

const SHEER_NORMAL = /* glsl */ `
if ( sheer == 3 ) {
  // 膜上的橫皺，亮光才會斷成一絲一絲。
  vec2 q = vec2( vSheer.x, vSheerAt.y );
  vec2 dqx = dFdx( q );
  vec2 dqy = dFdy( q );
  #define PULL( at ) yardNoise( vec2( ( at ).x * 1.1 + ( at ).y * 0.4, ( at ).y * 13.0 ) )
  float flat3 = 1.0 - smoothstep( 0.03, 0.12, length( dqy ) + length( dqx ) );
  normal = yardDent( normal, - vViewPosition, 0.004 * flat3 * ( vec2( PULL( q + dqx ), PULL( q + dqy ) ) - PULL( q ) ) );
}
`;

/** 陽光從背後照過來時透出的光（同 foliage.ts 的葉片）：網子、中空板、起霧的玻璃才會亮起來。 */
const SHEER_THROUGH = /* glsl */ `
#if NUM_DIR_LIGHTS > 0
  reflectedLight.directDiffuse += directLight.color * diffuseColor.rgb * sheerThrough * saturate( - dot( normal, directLight.direction ) ) * RECIPROCAL_PI;
#endif
`;

/** 半透明的布與板：頂點顏色的 A 是不透明度。兩面都看得到；倒影不跟著變淡（水與玻璃越透明越要靠倒影才看得到）。 */
export function createSheerMaterial(detail: VehicleDetail): MeshStandardMaterial {
  const material = new MeshStandardMaterial({
    color: 0xffffff,
    side: DoubleSide,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    // 不透明度最後才乘：low 直接畫到畫面上，色調映射之前就乘的話，薄薄一層膜會亮成一片白。
    premultipliedAlpha: true,
  });
  extend(material, `nurserySheer ${detail}`, (shader) => {
    declare(shader, '', 'varying vec2 vSheer;\nvarying vec3 vSheerAt;', 'vSheer = uv;\nvSheerAt = transformed / 0.3048;', NOISE);
    after(shader, '#include <color_fragment>', SHEER_COLOR);
    after(shader, '#include <roughnessmap_fragment>', 'roughnessFactor = sheerRough;');
    if (detail === 'high') {
      after(shader, '#include <normal_fragment_maps>', SHEER_NORMAL);
    }
    after(shader, '#include <lights_fragment_begin>', SHEER_THROUGH);
    shader.fragmentShader = replaceOnce(shader.fragmentShader, '#include <opaque_fragment>', 'outgoingLight = totalDiffuse + totalSpecular * sheerShine / max( diffuseColor.a, 0.01 );\n#include <opaque_fragment>');
  });
  return material;
}

/** 半透明的東西的影子：陰影貼圖的每四格依濃淡挖掉幾格，柔邊之後就是一片淡的影子。膠膜與水沒有影子。 */
export function createSheerShadow(): MeshDepthMaterial {
  const material = new MeshDepthMaterial({ side: DoubleSide });
  extend(material, 'nurserySheerShadow', (shader) => {
    declare(shader, 'attribute vec4 color;', 'varying float vShade;', 'vShade = color.a * ( uv.y < 0.5 ? 0.95 : uv.y < 1.5 ? 0.5 : uv.y < 2.5 ? 0.7 : 0.0 );', '');
    after(
      shader,
      'void main() {',
      `vec2 cell = mod( floor( gl_FragCoord.xy ), 2.0 );
      if ( vShade < ( cell.x + 2.0 * abs( cell.x - cell.y ) + 0.5 ) / 4.0 ) discard;`,
    );
  });
  return material;
}

/** 算環境光遮蔽的那一遍：網子、中空板與起霧的玻璃當成實心的，後面細碎的葉子與桁架才不會在玻璃上留下一點一點的黑；膠膜與水不畫，遮蔽算在它們後面的東西上。 */
export function createSheerOcclusion(): MeshNormalMaterial {
  const material = new MeshNormalMaterial({ side: DoubleSide });
  material.allowOverride = false;
  extend(material, 'nurserySheerOcclusion', (shader) => {
    declare(shader, '', 'varying float vSolid;', 'vSolid = uv.y < 2.5 ? 1.0 : 0.0;', '');
    after(shader, 'void main() {', 'if ( vSolid < 0.5 ) discard;');
  });
  return material;
}
