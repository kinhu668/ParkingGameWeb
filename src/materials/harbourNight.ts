// 夜裡的港灣（5-7 的天邊，props/restSkyline.ts）：離停車場一百公尺以外，場地光（render/lightBake.ts）照不到，所以自己算：
// 天空與底下的燈照到多少、哪幾扇窗亮著、貨櫃的顏色、樹的輪廓、水面上拖長的倒影。單位是公尺，關卡的座標。
// 霧是關卡的顏色，但淡得多（HAZE）：關卡的霧在 307 公尺以外就全是霧色，360 公尺外的跨海大橋會整座不見。
import { BufferAttribute, ShaderMaterial, UniformsLib, UniformsUtils, type BufferGeometry } from 'three';
import { glslFloat as f, PATTERNS } from './shaderPatch';

/** 一片東西是什麼。harboured 的 style：paint 每隔幾公尺一道橫的接縫（0 = 沒有）、rooms 哪一種窗、boxes 疊幾層（負的 = 看到的是櫃門）、
 * trees 最高幾公尺、road 每隔幾公尺一盞路燈；seed 100 以上的 trees 前面有網籬。 */
export const HARBOUR = { paint: 0, light: 1, rooms: 2, boxes: 3, trees: 4, water: 5, road: 6 } as const;
/** rooms 的窗怎麼排：辦公室一整層亮、公寓的陽台、公寓的外走廊（每一戶門口一盞燈）、旅館、好幾層的物流倉庫。一格寬、一層高。 */
export const ROOMS = { office: 0, balcony: 1, gallery: 2, hotel: 3, depot: 4 } as const;
export const ROOM_SIZE: readonly (readonly [bay: number, storey: number])[] = [[3.2, 3.9], [6.2, 2.95], [6.2, 2.95], [3.6, 3.2], [9.6, 6.3]];
/** 貨櫃：一格 12.2 × 2.6 公尺。 */
export const BOX_SIZE = [12.35, 2.62] as const;
/** 路面半寬（外面是草）、路燈站在中線的哪一邊多遠、多高。 */
export const ROAD = { half: 3.9, lamp: 5, high: 9 } as const;
/** 大橋的中心、走向（單位向量）、燈一路亮到哪裡、兩座塔離中心多遠：水面的倒影照這個算。 */
export const BRIDGE = { at: [150, -330], along: [0.9954, 0.0958], from: -360, to: 132, tower: 72, lamps: 9.2 } as const;

/** 從下面照上來的光：顏色、往上每多少公尺剩三分之一。 */
export type Uplight = readonly [red: number, green: number, blue: number, high: number];

/** 每一片幾何都要先經過這裡。貼圖座標是公尺：u 沿著牆面橫著走，v 從牆腳往上量。 */
export function harboured(geometry: BufferGeometry, kind: number, uplight: Uplight | ((y: number) => Uplight) = [0, 0, 0, 1], style = 0, seed = 0): BufferGeometry {
  const positions = geometry.getAttribute('position');
  const vertices = Array.from({ length: positions.count }, (_, index) => positions.getY(index));
  geometry.setAttribute('surface', new BufferAttribute(new Float32Array(vertices.flatMap(() => [kind, style, seed])), 3));
  return geometry.setAttribute('uplight', new BufferAttribute(new Float32Array(vertices.flatMap((y) => (typeof uplight === 'function' ? uplight(y) : uplight))), 4));
}

/** 遠處的霧：離鏡頭多遠、多高。越靠近地面越厚。匝道（nightConcrete.ts）也用這一種，前後才一致；要先有 fogFar。 */
export const HAZE = /* glsl */ `
float nightHaze( float away, float high ) {
  return 1.0 - exp( - pow( away / ( 1.25 * fogFar ), 1.5 ) * mix( 0.55, 1.15, exp( - max( high, 0.0 ) / 30.0 ) ) );
}
`;

const VERTEX = /* glsl */ `
attribute vec3 surface;
attribute vec4 uplight;
varying vec3 vAt;
varying vec2 vFace;
varying vec3 vOut;
varying vec3 vPaint;
varying vec4 vUplight;
flat varying vec3 vSurface;
void main() {
  vec4 world = modelMatrix * vec4( position, 1.0 );
  vAt = world.xyz;
  vFace = uv;
  vOut = normal;
  vPaint = color;
  vUplight = uplight;
  vSurface = surface;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

const SIZES = ROOM_SIZE.map(([bay, storey]) => `vec2( ${f(bay)}, ${f(storey)} )`).join(', ');

const FRAGMENT = /* glsl */ `
uniform vec3 fogColor;
uniform float fogFar;
uniform float power;
varying vec3 vAt;
varying vec2 vFace;
varying vec3 vOut;
varying vec3 vPaint;
varying vec4 vUplight;
flat varying vec3 vSurface;
const vec2 SIZES[ ${ROOM_SIZE.length} ] = vec2[ ${ROOM_SIZE.length} ]( ${SIZES} );
${PATTERNS}
${HAZE}

// 一格一間：窗多亮；沒亮的窗是黑的玻璃。
vec3 rooms( inout vec3 wall, vec2 at, vec2 wide, int style, float seed ) {
  vec2 size = SIZES[ style ];
  vec2 cell = floor( at / size );
  vec2 p = at - cell * size;
  float pick = hash( cell + seed );
  float tone = hash( cell * 1.7 + seed + 40.0 );
  float dim = 0.3 + 0.7 * hash( cell.yx + seed + 9.0 );
  vec3 lamp = tone < 0.55 ? vec3( 1.0, 0.68, 0.38 ) : tone < 0.85 ? vec3( 1.0, 0.86, 0.64 ) : vec3( 0.78, 0.92, 1.0 );
  wall *= 0.86 + 0.28 * noise( at * vec2( 0.35, 0.09 ) + seed );
  const vec3 DARK = vec3( 0.012, 0.016, 0.022 );
  if ( style == ${ROOMS.office} ) {
    // 還有人的那幾層一整排是亮的，其餘零零星星；天花板的燈管在上半截。
    float hole = cover( p.x, 0.14, size.x - 0.14, wide.x ) * cover( p.y, 1.0, 3.2, wide.y );
    float busy = step( hash( vec2( cell.y, seed ) ), 0.24 );
    float on = max( busy * step( pick, 0.88 ), step( pick, 0.07 ) );
    wall = mix( wall, DARK, hole );
    // 有的拉下一半的百葉；中間一根窗框。
    float blind = mix( 1.0, 0.5, step( tone, 0.45 ) * cover( p.y, 3.2 - 2.2 * dim * dim, 3.2, wide.y ) );
    float tubes = 0.55 + 0.6 * smoothstep( 1.3, 3.0, p.y ) + 0.9 * cover( p.y, 2.72, 2.92, wide.y );
    vec3 white = mix( vec3( 0.80, 0.95, 1.0 ), vec3( 1.0, 0.92, 0.74 ), step( 0.62, hash( vec2( cell.y, seed + 3.0 ) ) ) );
    return white * hole * on * ( 0.2 + 0.24 * dim ) * tubes * blind * ( 1.0 - 0.7 * cover( p.x, 1.55, 1.65, wide.x ) );
  }
  if ( style == ${ROOMS.balcony} ) {
    // 陽台的欄板擋掉下半截，上面是落地窗，旁邊一扇小窗；每一戶之間有隔板。
    float rail = cover( p.y, 0.0, 1.15, wide.y );
    float open = cover( p.y, 1.15, 2.5, wide.y );
    float big = cover( p.x, 0.5, 3.5, wide.x ) * ( 1.0 - 0.7 * cover( p.x, 1.94, 2.06, wide.x ) );
    float small = cover( p.x, 4.3, 5.5, wide.x );
    float party = cover( p.x, -0.1, 0.12, wide.x ) + cover( p.x, size.x - 0.1, size.x + 0.1, wide.x );
    wall *= mix( 0.62, 1.15, rail ) * ( 1.0 + 0.5 * party * open );
    float on = step( pick, 0.42 );
    float next = step( hash( cell + seed + 77.0 ), 0.3 );
    wall = mix( wall, DARK, open * max( big, small ) );
    // 陽台的天花板也被自己的窗照亮一點。
    return lamp * dim * open * ( 0.62 * big * on + 0.5 * small * next + 0.07 * on );
  }
  if ( style == ${ROOMS.gallery} ) {
    // 外走廊：每一層每一戶門口一盞一樣的燈，整晚都亮；牆上一圈光，門是深的。
    float rail = cover( p.y, 0.0, 1.2, wide.y );
    float open = cover( p.y, 1.2, 2.72, wide.y );
    vec2 off = p - vec2( 3.1, 2.5 );
    float glow = exp( - 0.42 * off.x * off.x - 1.1 * off.y * off.y );
    float door = cover( p.x, 1.0, 1.9, wide.x ) + cover( p.x, 4.4, 5.3, wide.x );
    float bulb = cover( p.x, 2.85, 3.35, wide.x ) * cover( p.y, 2.42, 2.62, wide.y );
    vec3 shine = fract( seed * 0.37 ) > 0.4 ? vec3( 1.0, 0.92, 0.76 ) : vec3( 0.80, 0.96, 1.0 );
    // 每五戶一座樓梯與電梯：一整片牆，每一層的平台一扇直的窗。
    if ( mod( cell.x + floor( seed ), 5.0 ) < 0.5 ) {
      return shine * 0.55 * cover( p.x, 2.4, 3.7, wide.x ) * cover( p.y, 0.5, 2.3, wide.y );
    }
    // 壞掉的、關掉的燈。
    glow *= step( 0.08, pick );
    bulb *= step( 0.08, pick );
    wall *= mix( 0.5, 1.2, rail );
    return shine * ( open * ( glow * ( 0.3 - 0.2 * door ) + 0.045 + 1.5 * bulb ) + 0.02 * rail );
  }
  if ( style == ${ROOMS.depot} ) {
    // 貨車開得上來的每一層：護欄、裡面的白燈、一根一根的柱子，有的碼頭停著貨車。
    float rail = cover( p.y, 0.0, 1.5, wide.y );
    float open = cover( p.y, 1.5, 5.2, wide.y );
    float post = cover( abs( p.x - 0.5 * size.x ), 0.5 * size.x - 0.45, 0.5 * size.x, wide.x );
    float truck = cover( p.x, 1.6, 4.1, wide.x ) * cover( p.y, 1.5, 4.3, wide.y ) * step( tone, 0.45 );
    truck += cover( p.x, 5.4, 7.9, wide.x ) * cover( p.y, 1.5, 4.2, wide.y ) * step( dim, 0.6 );
    float tubes = cover( p.y, 4.75, 4.95, wide.y ) * cover( abs( p.x - 0.5 * size.x ), 0.0, 2.6, wide.x );
    wall *= mix( 0.45, 1.25, rail );
    return vec3( 0.95, 0.97, 0.9 ) * open * step( pick, 0.8 ) * ( 1.0 - post ) * ( 0.13 * ( 1.0 - 0.75 * min( truck, 1.0 ) ) + 0.9 * tubes );
  }
  float hole = cover( p.x, 0.75, 2.85, wide.x ) * cover( p.y, 0.95, 2.45, wide.y );
  // 窗簾拉了一半。
  float drawn = 1.0 - 0.75 * cover( p.x, 0.75, 0.75 + 2.1 * hash( cell + seed + 5.0 ), wide.x ) * step( tone, 0.6 );
  wall = mix( wall, DARK, hole );
  return lamp * hole * step( pick, 0.4 ) * dim * drawn * 0.62;
}

// 一格一個貨櫃，中間是黑的縫；看到櫃門的那一邊，最上面一層有的已經吊走了。
vec3 boxes( vec2 at, vec2 wide, float tiers, float seed ) {
  vec2 size = vec2( ${BOX_SIZE.map(f).join(', ')} );
  vec2 cell = floor( at / size );
  vec2 p = at - cell * size;
  float pick = hash( cell + seed ) * 9.0;
  if ( tiers < 0.0 && cell.y > - tiers - 1.5 && hash( vec2( cell.x, seed + 5.0 ) ) < 0.4 ) discard;
  vec3 color = pick < 1.9 ? vec3( 0.17, 0.045, 0.032 ) : pick < 3.4 ? vec3( 0.030, 0.055, 0.115 ) : pick < 4.2 ? vec3( 0.035, 0.085, 0.058 )
    : pick < 5.0 ? vec3( 0.24, 0.105, 0.035 ) : pick < 6.6 ? vec3( 0.22, 0.23, 0.225 ) : pick < 7.8 ? vec3( 0.085, 0.030, 0.034 ) : vec3( 0.045, 0.105, 0.125 );
  // 浪板一格一格的深淺、櫃門中間的縫、舊了的鏽與灰。
  color *= ( 0.7 + 0.5 * hash( cell.yx + seed ) ) * ( 0.82 + 0.36 * noise( vec2( at.x * 0.9, at.y * 0.3 + seed ) ) );
  float door = tiers < 0.0 ? 1.0 - 0.5 * cover( p.x, 0.48 * size.x, 0.52 * size.x, wide.x ) : 1.0;
  float gap = tiers < 0.0 ? 0.045 * size.x : 0.16;
  float whole = cover( p.x, gap, size.x - gap, wide.x ) * cover( p.y, 0.05, size.y - 0.08, wide.y );
  return mix( vec3( 0.005 ), color * door, whole );
}

// 一棵一棵高矮胖瘦不一的樹連成一排：有的是圓的、有的尖，偶爾缺一棵。
float crowns( float x, float high, float seed ) {
  float top = 0.0;
  for ( float near = - 2.0; near < 2.5; near ++ ) {
    float tree = floor( x / 3.4 ) + near;
    vec3 pick = vec3( hash( vec2( tree, seed ) ), hash( vec2( tree, seed + 3.0 ) ), hash( vec2( tree, seed + 7.0 ) ) );
    float off = abs( x - ( tree + pick.x ) * 3.4 ) / ( 1.5 + 2.6 * pick.y );
    float shape = pow( max( 1.0 - pow( off, 1.5 + 1.5 * pick.z ), 0.0 ), 0.55 );
    top = max( top, high * step( 0.12, pick.z ) * ( 0.36 + 0.64 * pick.x * pick.x + 0.2 * pick.y ) * shape );
  }
  return top;
}

// 掠過水面看過去：映的是天邊的天色；橋上的燈拖成一條一條直的光，被波浪切成一段一段。
vec3 water( vec3 toEye, float away ) {
  vec2 way = - normalize( toEye.xz );
  float across = vAt.x * way.y - vAt.z * way.x;
  float wave = noise( vec2( across * 0.55, away * 0.22 ) );
  float chop = noise( vec2( across * 2.1 + 9.0, away * 0.75 ) );
  vec3 color = vec3( 0.0036, 0.0056, 0.0155 ) * ( 1.1 + 1.3 * smoothstep( 0.35, 0.8, 0.6 * wave + 0.4 * chop ) );
  // 這條視線在橋的哪一段底下穿過去。
  const vec2 ALONG = vec2( ${BRIDGE.along.map(f).join(', ')} );
  vec2 from = cameraPosition.xz - vec2( ${BRIDGE.at.map(f).join(', ')} );
  float s = ( from.x * way.y - from.y * way.x ) / ( ALONG.x * way.y - ALONG.y * way.x );
  float lit = step( ${f(BRIDGE.from)}, s ) * step( s, ${f(BRIDGE.to)} );
  float bulb = ( fract( s / ${f(BRIDGE.lamps)} + 0.5 ) - 0.5 ) * ${f(BRIDGE.lamps)};
  float tower = min( abs( s - ${f(BRIDGE.tower)} ), abs( s + ${f(BRIDGE.tower)} ) );
  float broken = 0.25 + 1.5 * smoothstep( 0.3, 0.75, 0.5 * wave + 0.5 * chop );
  float far = smoothstep( 120.0, 330.0, away );
  color += power * lit * broken * far * ( vec3( 0.20, 0.24, 0.30 ) * exp( - bulb * bulb / 1.6 ) + vec3( 0.16, 0.22, 0.30 ) * exp( - tower * tower / 14.0 ) );
  // 對岸的燈，離得遠，混成一片。
  float shore = noise( vec2( atan( way.x, - way.y ) * 46.0, 3.0 ) );
  return color + power * broken * far * vec3( 0.16, 0.10, 0.05 ) * smoothstep( 0.62, 0.95, shore );
}

void main() {
  vec3 toEye = cameraPosition - vAt;
  float away = length( toEye );
  int kind = int( vSurface.x + 0.5 );
  float seed = vSurface.z;
  vec2 wide = max( fwidth( vFace ), vec2( 1e-3 ) );
  vec3 color = vPaint * power;
  if ( kind == ${HARBOUR.water} ) {
    color = water( toEye, away );
  } else if ( kind != ${HARBOUR.light} ) {
    vec3 outward = normalize( vOut );
    // 燈在看的人的左前方：箱子與圓筒才看得出立體。
    vec2 near = - normalize( vAt.xz );
    float facing = 0.34 + 0.66 * max( dot( outward, vec3( 0.62 * near.x - 0.74 * near.y, 0.25, 0.74 * near.x + 0.62 * near.y ) ), 0.0 );
    vec3 light = mix( vec3( 0.022, 0.019, 0.017 ), vec3( 0.030, 0.042, 0.070 ), 0.5 + 0.5 * outward.y );
    light = mix( vec3( 0.6 * facing + 0.2 ), light + vUplight.rgb * exp( - max( vAt.y, 0.0 ) / vUplight.a ) * facing, power );
    vec3 paint = vPaint;
    vec3 glow = vec3( 0.0 );
    if ( kind == ${HARBOUR.rooms} ) {
      glow = rooms( paint, vFace, wide, int( vSurface.y + 0.5 ), seed );
    } else if ( kind == ${HARBOUR.boxes} ) {
      paint = boxes( vFace, wide, vSurface.y, seed );
      // 燈在頂上：越下面越暗。
      paint *= 0.35 + 0.65 * vFace.y / ( abs( vSurface.y ) * ${f(BOX_SIZE[1])} );
    } else if ( kind == ${HARBOUR.road} ) {
      // 一盞一盞路燈照出來的一圈一圈。平的是路：兩邊的白線、中間的虛線、外面的草；直的是隔音牆：H 型鋼柱與一片一片的板子。
      float gap = ( fract( vFace.x / vSurface.y ) - 0.5 ) * vSurface.y;
      float reach = length( vec2( gap, outward.y > 0.5 ? vFace.y - ${f(ROAD.lamp)} : 1.4 * ( vFace.y - ${f(ROAD.high)} ) ) );
      light += power * vUplight.rgb * 1.6 / ( 1.0 + 0.02 * reach * reach );
      if ( outward.y > 0.5 ) {
        float side = abs( vFace.y );
        float line = cover( side, ${f(ROAD.half - 0.45)}, ${f(ROAD.half - 0.25)}, wide.y ) + cover( vFace.y, - 0.08, 0.08, wide.y ) * step( fract( vFace.x / 10.0 ), 0.5 );
        paint = mix( vPaint, vec3( 0.05 ), cover( side, 0.0, ${f(ROAD.half)}, wide.y ) ) * ( 0.75 + 0.5 * noise( vAt.xz * 0.35 ) ) + 0.4 * line;
      } else {
        paint *= 1.0 - 0.5 * cover( abs( fract( vFace.x / 4.0 ) - 0.5 ) * 4.0, 1.9, 2.0, wide.x );
        paint *= ( 1.0 - 0.3 * cover( fract( vFace.y ), 0.0, 0.08, wide.y ) ) * ( 0.85 + 0.3 * hash( floor( vFace.xx / 4.0 ) ) );
      }
    } else if ( kind == ${HARBOUR.trees} ) {
      float leaves = noise( vFace * 1.5 + seed ) + 0.6 * noise( vFace * 4.3 );
      float top = max( crowns( vFace.x, vSurface.y, seed ), 0.9 + 1.1 * noise( vec2( vFace.x * 0.23, seed ) ) ) + 1.5 * ( leaves - 0.8 );
      if ( vFace.y > top ) discard;
      // 樹冠裡一團一團的葉子，越往下越暗。
      paint *= ( 0.12 + 1.05 * leaves * leaves ) * ( 0.4 + 0.6 * smoothstep( 0.0, 0.8, vFace.y / top ) );
      if ( seed > 99.5 ) {
        // 前面一道 1.8 公尺高的網籬：柱子、上緣的橫桿；網子遠遠看只是淡淡的一層。
        float post = max( cover( abs( fract( vFace.x / 2.0 ) - 0.5 ) * 2.0, 0.95, 1.0, wide.x ) * step( vFace.y, 1.8 ), cover( vFace.y, 1.72, 1.8, wide.y ) );
        paint = mix( paint, vec3( 0.34 ), max( 0.8 * post, 0.10 * step( vFace.y, 1.75 ) ) );
      }
    } else {
      // 雨水留下來的直痕；油槽與船身一圈一圈的焊縫。
      paint *= 0.8 + 0.4 * noise( vec2( ( vAt.x - vAt.z ) * 0.42, vAt.y * 0.05 ) );
      if ( vSurface.y > 0.0 ) {
        float seam = 0.5 * vSurface.y;
        paint *= 1.0 - 0.28 * cover( abs( fract( vAt.y / vSurface.y ) - 0.5 ) * vSurface.y, seam - 0.05, seam, max( fwidth( vAt.y ), 1e-3 ) );
      }
    }
    color = paint * light + glow * power;
  }
  gl_FragColor = vec4( color, 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  // 跟 three 的霧一樣最後才混：fogColor 已經是送上畫面的顏色。
  gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, nightHaze( away, vAt.y ) );
}
`;

export function createHarbourMaterial(lampsLit: boolean): ShaderMaterial {
  return new ShaderMaterial({
    name: 'HarbourNightShader',
    uniforms: UniformsUtils.merge([UniformsLib.fog, { power: { value: lampsLit ? 1 : 0 } }]),
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    vertexColors: true,
    fog: true,
  });
}
