// 夜晚的城市（3-4 頂樓的四周）：一面牆是一片四邊形，窗戶在片段著色器裡算：哪一間亮著、什麼顏色、窗簾拉到哪裡。
// 近的樓隔著玻璃看得到房間：視線從窗面往裡走，碰到哪一面牆就是哪一面的顏色，鏡頭移動時有真的視差（只有 high）。
// 一格在畫面上小到一兩個像素，就換成整面的平均亮度，鏡頭移動時才不會閃。
// 這些樓在場地光（render/lightBake.ts）的範圍外，貼地的霧氣（render/heightFog.ts）在 48 ft 下面的街上又濃成一片黑：
// 照在牆上的光、遠近的霾都在這裡自己算。
import { BufferAttribute, ShaderMaterial, type BufferGeometry } from 'three';
import type { VehicleDetail } from '../render/quality';
import type { Direction3 } from '../render/sky';
import { glslFloat } from './shaderPatch';

/** 牆面：抹平的（水泥、石材、金屬板），或一皮一皮的磚。 */
export type Skin = 'smooth' | 'brick';

/** 一面牆的窗；單位是英尺。 */
export interface Windows {
  /** 住家：一間一間各自開燈，有窗簾。辦公室：整層一起開，看得到天花板的燈盤，有捲簾。 */
  readonly kind: 'home' | 'office';
  /** 一格的寬與高（一扇窗加兩旁的牆、一層樓）、窗洞的寬與高、窗台離樓板多高。窗洞跟格子一樣寬 = 一整條帶狀窗。 */
  readonly cell: readonly [wide: number, high: number];
  readonly pane: readonly [wide: number, high: number];
  readonly sill: number;
  /** 玻璃從牆面往裡退多深。 */
  readonly reveal: number;
  /** 窗框裡分成幾欄、幾列。 */
  readonly split: readonly [columns: number, rows: number];
  /** 一間房有幾格窗、幾成亮著。 */
  readonly room: number;
  readonly lit: number;
}

/** 照著城市的燈：月亮在哪個方向、紅色的霓虹招牌（左、右、下、上、它的 z、多亮）、車庫頂樓的燈柱（最西、最東的 x、多高、z）。 */
export interface CityLights {
  readonly moon: Direction3;
  readonly neon: readonly (readonly [x0: number, x1: number, y0: number, y1: number, z: number, power: number])[];
  readonly deck: readonly [x0: number, x1: number, y: number, z: number];
  /** 街面多高：店面與街燈的光從那裡往上，越高越淡；街燈一盞一盞站在哪裡。 */
  readonly street: number;
  readonly lamps: readonly (readonly [x: number, z: number])[];
}

/** 人行道比街面高多少。 */
export const CURB = 0.5;

/** 頂點帶的資料（四個一組）：格子與窗洞的大小；窗台、退多深、幾欄幾列；哪一種（磚牆再加 BRICK）、種子、幾成亮著、一間幾格。貼圖座標是第幾格、第幾層。 */
const KINDS = { plain: 0, glow: 1, home: 2, office: 3 } as const;
const BRICK = 8;
const skinned = (kind: keyof typeof KINDS, skin: Skin): number => KINDS[kind] + (skin === 'brick' ? BRICK : 0);

function tag(geometry: BufferGeometry, grid: readonly number[], look: readonly number[], life: readonly number[]): BufferGeometry {
  const count = geometry.getAttribute('position').count;
  for (const [name, values] of Object.entries({ grid, look, life })) {
    geometry.setAttribute(name, new BufferAttribute(new Float32Array(Array.from({ length: count }, () => values).flat()), 4));
  }
  return geometry;
}

/** 沒有窗的東西：頂點顏色是它自己的顏色，受街燈、月光與招牌的光。 */
export const bare = (geometry: BufferGeometry, skin: Skin = 'smooth'): BufferGeometry => tag(geometry, [1, 1, 0, 0], [0, 0, 1, 1], [skinned('plain', skin), 0, 0, 1]);
/** 自己發光的東西：頂點顏色就是亮度。 */
export const shining = (geometry: BufferGeometry): BufferGeometry => tag(geometry, [1, 1, 0, 0], [0, 0, 1, 1], [KINDS.glow, 0, 0, 1]);

/** 有窗的一面牆（直立的四邊形）：寬、高各湊成整數格，貼圖座標改成第幾格、第幾層。 */
export function windowed(geometry: BufferGeometry, wide: number, high: number, windows: Windows, skin: Skin, seed: number): BufferGeometry {
  const { kind, cell, pane, sill, reveal, split, room, lit } = windows;
  const [columns, rows] = [Math.max(1, Math.round(wide / cell[0])), Math.max(1, Math.round(high / cell[1]))];
  const uv = geometry.getAttribute('uv');
  for (let index = 0; index < uv.count; index += 1) {
    uv.setXY(index, uv.getX(index) * columns, uv.getY(index) * rows);
  }
  const [across, storey] = [wide / columns, high / rows];
  const glass = pane[0] >= cell[0] ? across : Math.min(pane[0], across - 0.5);
  return tag(geometry, [across, storey, glass, Math.min(pane[1], storey - sill - 0.5)], [sill, reveal, ...split], [skinned(kind, skin), seed, lit, room]);
}

const VERTEX = /* glsl */ `
attribute vec4 grid;
attribute vec4 look;
attribute vec4 life;
varying vec2 vCell;
varying vec3 vPoint;
varying vec3 vOut;
varying vec3 vPaint;
flat varying vec4 vGrid;
flat varying vec4 vLook;
flat varying vec4 vLife;
void main() {
  vec4 at = modelMatrix * vec4( position, 1.0 );
  vCell = uv;
  vPoint = at.xyz * 3.28084;
  vOut = mat3( modelMatrix ) * normal;
  vPaint = color;
  vGrid = grid;
  vLook = look;
  vLife = life;
  gl_Position = projectionMatrix * viewMatrix * at;
}
`;

const fragment = ({ moon, neon, deck, street, lamps }: CityLights): string => /* glsl */ `
const vec4 NEON[ ${neon.length} ] = vec4[]( ${neon.map((sign) => `vec4( ${sign.slice(0, 4).map(glslFloat).join(', ')} )`).join(', ')} );
const vec2 NEON_AT[ ${neon.length} ] = vec2[]( ${neon.map(([, , , , z, power]) => `vec2( ${glslFloat(z)}, ${glslFloat(power)} )`).join(', ')} );
const vec2 LAMPS[ ${lamps.length} ] = vec2[]( ${lamps.map(([x, z]) => `vec2( ${glslFloat(x)}, ${glslFloat(z)} )`).join(', ')} );
varying vec2 vCell;
varying vec3 vPoint;
varying vec3 vOut;
varying vec3 vPaint;
flat varying vec4 vGrid;
flat varying vec4 vLook;
flat varying vec4 vLife;

float hash( vec2 p ) {
  vec3 q = fract( p.xyx * 0.1031 );
  q += dot( q, q.yzx + 33.33 );
  return fract( ( q.x + q.y ) * q.z );
}
float noise( vec2 p ) {
  vec2 cell = floor( p );
  vec2 t = smoothstep( 0.0, 1.0, p - cell );
  return mix( mix( hash( cell ), hash( cell + vec2( 1.0, 0.0 ) ), t.x ), mix( hash( cell + vec2( 0.0, 1.0 ) ), hash( cell + 1.0 ), t.x ), t.y );
}
// 一個像素（中心在 x、寬 wide）有幾成在 a 到 b 裡面：線比像素細也只是變淡，不會閃。
float cover( float x, float a, float b, float wide ) {
  return clamp( ( min( x + 0.5 * wide, b ) - max( x - 0.5 * wide, a ) ) / wide, 0.0, 1.0 );
}
float box( vec2 p, vec2 low, vec2 high, vec2 wide ) {
  return cover( p.x, low.x, high.x, wide.x ) * cover( p.y, low.y, high.y, wide.y );
}
// 每隔 pitch 一根桿子。
float bars( float x, float pitch, float thin, float wide ) {
  return cover( mod( x + 0.5 * pitch, pitch ) - 0.5 * pitch, - thin, thin, wide );
}

// 夜裡照在牆上的光：暗藍的天、月亮、從街上往上照的、車庫頂樓的燈、旅館的紅字。
vec3 nightLight( vec3 at, vec3 n ) {
  float above = max( at.y - ${glslFloat(street)}, 0.0 );
  vec3 light = vec3( 0.034, 0.046, 0.078 ) * ( 0.7 + 0.3 * n.y );
  light += vec3( 0.10, 0.13, 0.22 ) * max( dot( n, vec3( ${[moon.x, moon.y, moon.z].map(glslFloat).join(', ')} ) ), 0.0 );
  light += vec3( 0.52, 0.30, 0.14 ) * exp( - above / 22.0 ) * ( 0.8 - 0.4 * n.y );
  // 街燈在地上的光：只有路面與車子那麼低的東西才一盞一盞算。
  if ( above < 6.0 ) {
    for ( int index = 0; index < ${lamps.length}; index ++ ) {
      vec2 gap = at.xz - LAMPS[ index ];
      float spread = dot( gap, gap ) + 420.0;
      light += vec3( 1.0, 0.68, 0.40 ) * 7600.0 / ( spread * sqrt( spread ) );
    }
  }
  vec3 lamps = vec3( clamp( at.x, ${glslFloat(deck[0])}, ${glslFloat(deck[1])} ), ${glslFloat(deck[2])}, ${glslFloat(deck[3])} ) - at;
  float far = dot( lamps, lamps );
  light += vec3( 1.0, 0.74, 0.46 ) * 620.0 * max( dot( n, lamps ), 0.0 ) / ( far * sqrt( far ) + 1.0 );
  for ( int index = 0; index < ${neon.length}; index ++ ) {
    vec4 board = NEON[ index ];
    vec3 letters = vec3( clamp( at.x, board.x, board.y ), clamp( at.y, board.z, board.w ), NEON_AT[ index ].x ) - at;
    far = dot( letters, letters );
    light += vec3( 1.0, 0.07, 0.04 ) * NEON_AT[ index ].y * max( dot( n, letters ), 0.0 ) / ( sqrt( far ) * ( far + 26.0 ) + 0.001 );
  }
  return light;
}

#ifdef ROOMS
// 視線穿過窗戶看到的房間：at 是玻璃上的位置，房間的左下角是原點，z 往裡。回傳的還沒乘上燈的顏色與亮度。
vec3 roomSeen( vec2 at, vec3 way, vec3 room, vec4 dice, bool office ) {
  vec3 from = vec3( at, 0.0 );
  vec3 away = ( step( 0.0, way ) * room - from ) / way;
  float reach = min( away.x, min( away.y, away.z ) );
  vec3 hit = from + way * reach;
  bool level = away.y <= reach;
  vec3 paint = mix( vec3( 0.84, 0.79, 0.70 ), vec3( 0.52, 0.60, 0.60 ), step( 0.64, dice.z ) );
  if ( office ) {
    if ( level && way.y > 0.0 ) {
      // 天花板上一排一排的燈盤。
      vec2 tile = abs( mod( hit.xz, vec2( 8.0, 7.0 ) ) - vec2( 4.0, 3.5 ) );
      return vec3( 0.5 ) + 2.4 * smoothstep( 2.2, 1.8, tile.x ) * smoothstep( 1.15, 0.85, tile.y );
    }
    // 隔間與桌子擋掉下半截。
    return paint * ( hit.y < 3.8 + 1.4 * step( 0.5, fract( hit.x * 0.09 + dice.w ) ) ? 0.36 : 0.74 );
  }
  if ( level ) {
    paint = way.y > 0.0 ? vec3( 0.92 ) : vec3( 0.36, 0.26, 0.19 );
  } else if ( away.z <= reach ) {
    // 後牆：掛畫、一扇門或書架、沙發。
    vec2 frame = abs( hit.xy - vec2( room.x * ( 0.25 + 0.4 * dice.y ), 5.4 ) );
    paint *= 1.0 - 0.6 * step( frame.x, 1.3 ) * step( frame.y, 0.9 );
    float door = room.x * fract( dice.z * 7.3 );
    paint *= 1.0 - 0.45 * step( abs( hit.x - door ), 1.5 ) * step( hit.y, 6.8 );
    paint *= 1.0 - 0.5 * step( hit.y, 2.7 ) * step( abs( hit.x - room.x * fract( dice.w * 5.1 ) ), 3.2 );
  } else {
    paint *= 0.86;
  }
  vec3 lamp = vec3( room.x * ( 0.28 + 0.44 * dice.w ), room.y - 1.5, room.z * ( 0.3 + 0.3 * dice.x ) );
  vec3 gap = hit - lamp;
  vec3 color = paint * ( 0.3 + 15.0 / ( 17.0 + dot( gap, gap ) ) );
  // 吊燈的燈罩。
  vec3 sight = normalize( way );
  float along = dot( lamp - from, sight );
  float miss = length( lamp - from - sight * along );
  return color + 0.8 * smoothstep( 0.5, 0.3, miss ) * step( along, reach * length( way ) );
}
#endif

vec3 facade( vec3 ray, vec3 n, vec3 wall, vec3 light, vec2 wide, bool office ) {
  vec2 size = vGrid.xy;
  float seed = vLife.y;
  bool ribbon = vGrid.z > size.x - 0.01;
  vec2 foot = wide * size;
  // 視線在牆面座標裡：往右、往上、往裡。玻璃退進牆裡，斜著看的時候被窗洞的側邊擋住一截。
  vec3 way = vec3( dot( ray, vec3( n.z, 0.0, - n.x ) ), ray.y, max( - dot( ray, n ), 0.04 ) );
  way.xy += step( abs( way.xy ), vec2( 1e-4 ) ) * 2e-4;
  vec2 slip = way.xy / way.z * vLook.y;
  vec2 cell = floor( vec2( vCell.x + ( ribbon ? slip.x / size.x : 0.0 ), vCell.y ) );
  vec2 p = ( vCell - cell ) * size;
  vec2 q = p + slip;
  vec2 low = vec2( 0.5 * ( size.x - vGrid.z ), vLook.x );
  vec2 high = low + vGrid.zw;
  vec2 open = vec2( ribbon ? 1e4 : 0.0, 0.0 );
  float hole = box( p, low - open, high + open, foot );
  float glass = box( q, low - open, high + open, foot );
  if ( ribbon ) {
    // 窗間牆是一片一片的板子。
    wall *= 1.0 - 0.45 * bars( p.x, size.x, 0.05, foot.x );
  } else if ( ! office ) {
    // 石頭的窗台與窗楣。
    wall *= 1.0 + 1.1 * box( p, vec2( low.x - 0.35, low.y - 0.45 ), vec2( high.x + 0.35, low.y ), foot ) + 0.6 * box( p, vec2( low.x - 0.35, high.y ), vec2( high.x + 0.35, high.y + 0.8 ), foot );
  }

  // 誰家的燈亮著、多亮、什麼顏色：多半是暗的，少數幾間很亮。
  vec2 room = vec2( floor( cell.x / vLife.w ), cell.y );
  vec4 dice = vec4( hash( room + seed ), hash( room + seed + 41.7 ), hash( room + seed + 71.3 ), hash( room + seed + 97.1 ) );
  vec2 own = vec2( hash( cell + seed + 113.9 ), hash( cell + seed + 151.3 ) );
  float share = vLife.z;
  float bright = 0.09 + 0.26 * dice.y * dice.y + 0.55 * smoothstep( 0.84, 0.98, dice.y );
  vec3 tint = dice.w < 0.56 ? vec3( 1.0, 0.67, 0.36 ) : dice.w < 0.82 ? vec3( 1.0, 0.79, 0.55 ) : dice.w < 0.94 ? vec3( 0.95, 0.94, 0.84 ) : vec3( 0.30, 0.44, 0.80 );
  vec3 mean = vec3( 0.97, 0.73, 0.46 ) * 0.22 * share;
  if ( office ) {
    float crew = hash( vec2( cell.y, seed + 7.7 ) );
    mean = vec3( 0.92, 0.88, 0.70 ) * 0.36 * ( 0.12 + 0.8 * share );
    share = crew < share ? 0.93 : 0.12;
    bright = 0.26 + 0.24 * hash( vec2( cell.y, seed + 19.1 ) );
    tint = mix( vec3( 1.0, 0.86, 0.60 ), vec3( 0.84, 0.95, 0.88 ), step( 0.5, hash( vec2( cell.y, seed + 29.3 ) ) ) );
  }
  float on = step( dice.x, share );

  // 玻璃後面：房間，或（遠了、low）越往上越亮的一片；前面是窗簾。
  vec2 at = ( q - low ) / vGrid.zw;
  vec3 seen = vec3( 0.55 + 0.45 * clamp( at.y, 0.0, 1.0 ) ) * ( 0.8 + 0.4 * own.y );
  #ifdef ROOMS
    float near = 1.0 - smoothstep( 0.05, 0.13, max( wide.x, wide.y ) );
    if ( near * on > 0.0 ) {
      vec3 inside = vec3( vLife.w * size.x, size.y - 0.8, office ? 26.0 : 13.0 );
      seen = mix( seen, roomSeen( vec2( q.x + ( cell.x - room.x * vLife.w ) * size.x, q.y ), way, inside, dice, office ), near );
    }
  #endif
  float drawn = office ? 0.0 : own.x < 0.36 ? 0.08 + 0.26 * own.y : own.x < 0.5 ? 0.51 : 0.0;
  float blind = office ? 0.8 * floor( own.x * own.x * 5.0 ) / 5.0 : own.x > 0.62 ? 0.12 + 0.75 * own.y * own.y : 0.0;
  float along = ribbon ? fract( at.x ) : at.x;
  float cloth = max( cover( min( along, 1.0 - along ), - 1.0, drawn, foot.x / vGrid.z ), cover( at.y, 1.0 - blind, 9.0, foot.y / vGrid.w ) );
  float folds = 0.5 + 0.5 * sin( q.x * 9.0 + 6.0 * own.y ) * step( foot.x, 0.25 ) * step( own.x, 0.5 );
  seen = mix( seen, vec3( 0.34 + 0.16 * folds + 0.14 * at.y ), cloth );
  vec3 mirror = reflect( ray, n );
  vec3 behind = on * seen * tint * bright
    + ( 1.0 - on ) * ( vec3( 0.0030, 0.0036, 0.0055 ) + cloth * light * 0.08 )
    + mix( vec3( 0.030, 0.021, 0.014 ), vec3( 0.006, 0.020, 0.046 ), smoothstep( - 0.1, 0.35, mirror.y ) ) * ( 0.09 + 0.6 * pow( 1.0 - way.z, 5.0 ) );

  // 窗框：住家漆成淺色，辦公室是深色的鋁框。
  vec2 pitch = vGrid.zw / vLook.zw;
  float thin = office ? 0.09 : 0.12;
  float frame = max( bars( q.x - low.x, pitch.x, thin, foot.x ), bars( q.y - low.y, pitch.y, thin, foot.y ) );
  vec3 window = mix( behind, light * ( office || ribbon ? 0.05 : 0.34 ), frame );
  vec3 jamb = wall * 0.45 + on * tint * bright * 0.09;
  vec3 color = mix( wall, mix( jamb, window, glass ), hole );

  float part = vGrid.z * vGrid.w / ( size.x * size.y );
  return mix( color, mix( wall, mean, part ), smoothstep( 0.4, 0.95, max( wide.x, wide.y ) ) );
}

void main() {
  vec3 ray = vPoint - cameraPosition * 3.28084;
  float reach = length( ray );
  ray /= reach;
  vec3 n = normalize( vOut );
  vec2 wide = max( fwidth( vCell ), vec2( 1e-4 ) );
  // 牆面上的座標：往右、往上；屋頂與地面是平面的座標。
  vec2 at = abs( n.y ) > 0.5 ? vPoint.xz : vec2( dot( vPoint, vec3( n.z, 0.0, - n.x ) ), vPoint.y );
  vec2 pixel = max( fwidth( at ), vec2( 1e-4 ) );
  bool brick = vLife.x > ${glslFloat(BRICK - 0.5)};
  float kind = brick ? vLife.x - ${glslFloat(BRICK)} : vLife.x;
  vec3 color = vPaint;
  if ( kind != ${glslFloat(KINDS.glow)} ) {
    vec3 light = nightLight( vPoint, n );
    // 煤煙一大片一大片的，深淺不一；直的牆上再加淡淡的、往下流的雨痕（太濃太密就像木板）。
    bool level = abs( n.y ) > 0.5;
    color = vPaint * light * ( level
      ? 0.62 + 0.3 * noise( at * 0.07 ) + 0.16 * noise( at * 0.3 + 9.0 )
      : 0.72 + 0.32 * noise( at * vec2( 0.12, 0.09 ) ) + 0.18 * noise( at * vec2( 0.7, 0.05 ) + 9.0 ) );
    if ( level && abs( vPoint.y - ${glslFloat(street + CURB)} ) < 0.1 ) {
      // 人行道：5 ft 一格。
      color *= 1.0 - 0.4 * max( bars( at.x, 5.0, 0.04, pixel.x ), bars( at.y, 5.0, 0.04, pixel.y ) );
    }
    if ( brick ) {
      // 一皮 8 in 的三分之一、一塊 8 in；一皮不到兩三個像素就只剩整片的顏色。
      vec2 size = vec2( 0.667, 0.2222 );
      vec2 course = vec2( at.x / size.x + 0.5 * mod( floor( at.y / size.y ), 2.0 ), at.y / size.y );
      float seam = max( bars( course.x * size.x, size.x, 0.02, pixel.x ), bars( at.y, size.y, 0.02, pixel.y ) );
      color *= 1.0 + ( 1.0 - smoothstep( 0.045, 0.10, max( pixel.x * 0.5, pixel.y ) ) ) * ( 0.7 * ( hash( floor( course ) ) - 0.5 ) + 0.5 * seam );
    }
    if ( kind > ${glslFloat(KINDS.glow + 0.5)} ) {
      color = facade( ray, n, color, light, wide, kind > ${glslFloat(KINDS.home + 0.5)} );
    }
  }
  // 霾：遠的樓融進夜色，街上的那一層是暖的。
  float low = exp( - max( vPoint.y - ${glslFloat(street)}, 0.0 ) / 26.0 );
  color = mix( color, mix( vec3( 0.0065, 0.0100, 0.0220 ), vec3( 0.042, 0.026, 0.016 ), low ), 1.0 - exp( - reach / mix( 1300.0, 480.0, low ) ) );
  gl_FragColor = vec4( color, 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 城市的材質：每一片幾何都要先經過 windowed、bare 或 shining。 */
export function createCityMaterial(detail: VehicleDetail, lights: CityLights): ShaderMaterial {
  return new ShaderMaterial({
    name: 'CityWindowsShader',
    defines: detail === 'high' ? { ROOMS: '' } : {},
    vertexShader: VERTEX,
    fragmentShader: fragment(lights),
    vertexColors: true,
  });
}
