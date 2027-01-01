// 白天的大樓外牆（5-6 小巷後面的大樓，props/towerSkylineWalls.ts）：一整面牆只是一片四邊形，窗、陽台、走廊都在著色器裡挖進去。
// 每一格是一個開間 × 一層樓：照視線的角度往裡面錯開，看得到窗洞的側面、陽台的天花板與後面的落地窗；太陽照同樣的角度投影。
// 貼圖座標是公尺：u 往看的人的右手邊，v 往上，從這一段牆的左下角算起。
import { MeshStandardMaterial } from 'three';
import type { VehicleDetail } from '../render/quality';
import { extend, PATTERNS, replaceOnce } from './shaderPatch';

/** plain 沒有窗、window 一格一格的窗、ribbon 一整條帶狀窗、shop 店面的大玻璃、balcony 實心的女兒牆、rail 欄杆的陽台、gallery 開放的走廊與門。 */
export const FACADES = ['plain', 'window', 'ribbon', 'shop', 'balcony', 'rail', 'gallery'] as const;

/** 一種外牆；公尺。 */
export interface Look {
  readonly style: (typeof FACADES)[number];
  /** 開間、樓高：會微調成整數格。 */
  readonly bay: number;
  readonly storey: number;
  /** 窗洞在一格裡的左、右、下、上。 */
  readonly hole: readonly [x0: number, x1: number, y0: number, y1: number];
  /** 窗或陽台的後牆退多深。 */
  readonly depth: number;
  /** 牆面多粗糙：灰泥 0.95、釉面磚 0.5、金屬板 0.35。 */
  readonly rough: number;
}

const SURFACE = /* glsl */ `
#include <color_fragment>
vec3 fUp = normalize( viewMatrix[ 1 ].xyz );
vec3 fOut = normalize( vNormal );
vec3 fRight = cross( fUp, fOut );
float fRough = vMore.z;
float fMetal = 0.0;
vec2 fTilt = vec2( 0.0 );
{
  vec2 wide = max( fwidth( vAt ), vec2( 1e-3 ) );
  vec2 pitch = vCell.xy;
  int style = int( vCell.z + 0.5 );
  bool deep = style >= 4;
  vec2 id = floor( vAt / pitch );
  vec2 p = vAt - id * pitch;
  float h1 = hash( id + vCell.w );
  float h2 = hash( id * 1.7 + vCell.w + 31.0 );
  float h3 = hash( id * 2.3 + vCell.w + 57.0 );
  vec3 toEye = normalize( vViewPosition );
  // 往裡面每深 1 公尺，看到的位置錯開多少；太陽照得進來的地方往外錯開多少。
  vec2 slip = - vec2( dot( toEye, fRight ), dot( toEye, fUp ) ) / max( dot( toEye, fOut ), 0.12 );
  vec2 lean = vec2( 0.0 );
  float sunny = 0.0;
  #if NUM_DIR_LIGHTS > 0
    vec3 sun = directionalLights[ 0 ].direction;
    sunny = smoothstep( 0.0, 0.1, dot( sun, fOut ) );
    lean = vec2( dot( sun, fRight ), dot( sun, fUp ) ) / max( dot( sun, fOut ), 0.08 );
  #endif

  // 牆：一塊一塊的深淺、樓板的線、雨水的痕跡，越靠近屋頂越髒。
  vec3 wall = diffuseColor.rgb * ( 0.9 + 0.1 * noise( vAt * 0.31 + vCell.w ) + 0.07 * noise( vAt * vec2( 1.3, 1.9 ) + vCell.w ) );
  float run = noise( vec2( vAt.x * 1.5, vAt.y * 0.09 + vCell.w ) );
  wall *= 1.0 - 0.3 * smoothstep( 0.45, 0.95, run ) * ( 0.25 + 0.75 * exp( - 0.35 * ( vMore.y - vAt.y ) ) );
  float seam = max( cover( p.y, 0.0, 0.03, wide.y ), cover( p.x, 0.0, 0.025, wide.x ) * step( 0.5, hash( vec2( id.x, vCell.w ) ) ) );
  wall *= 1.0 - 0.28 * seam;
  #ifdef FINE
    // 小磚：近看才有的橫縫與直縫。
    vec2 tile = vAt / vec2( 0.24, 0.07 );
    wall *= 1.0 - 0.12 * max( cover( fract( tile.y ), 0.0, 0.14, wide.y / 0.07 ), cover( fract( tile.x + 0.5 * floor( tile.y ) ), 0.0, 0.05, wide.x / 0.24 ) );
  #endif
  vec3 color = wall;

  if ( style > 0 ) {
    float open = cover( p.x, vHole.x, vHole.y, wide.x ) * cover( p.y, vHole.z, vHole.w, wide.y );
    // 窗台兩角往下流的水痕。
    float drip = smoothstep( 0.16, 0.0, min( abs( p.x - vHole.x ), abs( p.x - vHole.y ) ) ) * step( p.y, vHole.z ) * exp( - 1.4 * max( vHole.z - p.y, 0.0 ) );
    color *= 1.0 - 0.3 * drip * h2;
    vec2 q = p + slip * vMore.x;
    vec2 lit = q + lean * vMore.x;
    float sunlit = mix( 1.0, cover( lit.x, vHole.x, vHole.y, 0.05 ) * cover( lit.y, vHole.z, vHole.w, 0.05 ), sunny );
    // 玻璃後面的樣子由 pane 決定：左下角算起的位置、大小、一個亂數。
    vec2 pane = q - vHole.xz;
    vec2 size = vHole.yw - vHole.xz;
    float kind = h1;
    float glass = 1.0;
    vec3 back = wall;

    if ( ! deep ) {
      // 看到的不是玻璃，是窗洞的側面：上緣暗、窗台亮。
      glass = cover( q.x, vHole.x, vHole.y, wide.x ) * cover( q.y, vHole.z, vHole.w, wide.y );
      back *= q.y > vHole.w ? 0.42 : q.y < vHole.z ? 1.0 : 0.68;
    } else {
      // 陽台與走廊：天花板、地板、隔板，再來才是後牆。
      float ground = 0.16;
      back *= 0.82;
      if ( style == 6 ) {
        // 走廊：每一戶一扇鐵門、一扇有鐵窗的小窗、瓦斯表的箱子。
        back = mix( back, vec3( 0.2, 0.25, 0.25 ), cover( q.x, 0.5, 1.4, wide.x ) * cover( q.y, ground, 2.15, wide.y ) );
        back = mix( back, vec3( 0.5, 0.5, 0.46 ), cover( q.x, 1.62, 2.05, wide.x ) * cover( q.y, 0.4, 1.5, wide.y ) );
        pane = q - vec2( 2.6, 1.05 );
        size = vec2( 1.5, 0.95 );
      } else {
        // 陽台：兩扇落地窗。
        float middle = pitch.x * 0.5;
        float which = step( middle, q.x );
        pane = q - vec2( mix( 0.55, middle + 0.35, which ), ground );
        size = vec2( min( 2.1, middle - 0.9 ), 1.95 );
        kind = hash( vec2( h1 * 91.0, which + vCell.w ) );
      }
      glass = cover( pane.x, 0.0, size.x, wide.x ) * cover( pane.y, 0.0, size.y, wide.y );
      if ( q.y > vHole.w ) {
        back = wall * mix( 0.62, 0.3, clamp( ( vHole.w - p.y ) / max( slip.y, 1e-3 ), 0.0, vMore.x ) / vMore.x );
        glass = 0.0;
      } else if ( q.y < ground ) {
        back = vec3( 0.36, 0.35, 0.33 );
        glass = 0.0;
      } else if ( q.x < vHole.x || q.x > vHole.y ) {
        back = vec3( 0.36, 0.37, 0.35 );
        glass = 0.0;
      }
      #ifdef FINE
        if ( style < 6 ) {
          // 牆角的室外機，與曬著的衣服：一根竿子、一件一件。
          vec2 unit = p + slip * 0.85;
          back = mix( back, vec3( 0.66, 0.65, 0.6 ), cover( unit.x, vHole.y - 1.05, vHole.y - 0.25, wide.x ) * cover( unit.y, ground, 0.78, wide.y ) );
          vec2 line = p + slip * 0.4;
          if ( h2 < 0.42 && line.y < vHole.w ) {
            float piece = floor( line.x / 0.46 );
            float tail = mix( 1.0, 1.55, hash( vec2( piece + 9.0, h2 * 37.0 ) ) );
            float hung = step( 0.35, hash( vec2( piece, h2 * 77.0 ) ) ) * cover( fract( line.x / 0.46 ) * 0.46, 0.04, 0.42, wide.x )
              * cover( line.y, tail, 1.98, wide.y ) * cover( line.x, vHole.x + 0.4, vHole.y - 1.2, wide.x );
            float dye = hash( vec2( piece + 4.0, h2 * 53.0 ) );
            vec3 cloth = dye < 0.45 ? vec3( 0.72, 0.72, 0.7 ) : dye < 0.62 ? vec3( 0.2, 0.3, 0.46 ) : dye < 0.78 ? vec3( 0.55, 0.24, 0.2 ) : vec3( 0.5, 0.52, 0.36 );
            back = mix( back, cloth, hung );
            glass *= 1.0 - hung;
          }
        }
      #endif
    }

    vec3 seen = back;
    if ( glass > 0.0 ) {
      // 鋁框：四邊與中間的召合；帶狀窗每一格一道直框。
      float bar = style == 2 ? 0.035 : 0.05;
      float edge = 1.0 - cover( pane.x, bar, size.x - bar, wide.x ) * cover( pane.y, bar, size.y - bar, wide.y );
      float frame = max( edge, cover( pane.x, 0.5 * size.x - 0.03, 0.5 * size.x + 0.03, wide.x ) );
      // 裡面：暗的房間（往上看是天花板，辦公室的燈管一排一排）、蕾絲窗簾、百葉簾拉到一半。
      vec2 far = pane + slip * 2.4;
      float roof = smoothstep( size.y + 0.1, size.y + 0.4, far.y );
      vec3 room = mix( vec3( 0.045, 0.052, 0.056 ), vec3( 0.13, 0.135, 0.13 ), roof );
      float veil = 0.0;
      vec3 drape = vec3( 0.6, 0.585, 0.53 );
      if ( style == 3 ) {
        // 店：三扇大玻璃，裡面比外面暗、架子模模糊糊，天花板的日光燈亮著；有的玻璃上貼著海報。
        float third = size.x / 3.0;
        float leaf = mod( pane.x, third );
        vec2 inside = ( pane + slip * 1.6 ) * vec2( 1.9, 2.6 ) + h1 * 40.0;
        room = mix( vec3( 0.1, 0.092, 0.08 ), vec3( 0.25, 0.22, 0.17 ), noise( inside ) * step( far.y, 1.7 ) ) * ( 0.6 + 0.25 * clamp( pane.y, 0.0, 2.0 ) );
        room = mix( room, vec3( 0.2, 0.21, 0.2 ) + 0.6 * cover( fract( far.y / 2.2 ) * 2.2, 0.0, 0.2, 2.0 * wide.y ), roof );
        float paper = hash( vec2( floor( pane.x / third ) + h1 * 53.0, h2 * 19.0 ) );
        float tall = 0.9 + 0.4 * paper;
        veil = step( paper, 0.42 ) * cover( leaf, 0.3, 0.3 + 0.62, wide.x ) * cover( pane.y, tall, tall + 0.85, wide.y );
        drape = paper < 0.16 ? vec3( 0.62, 0.6, 0.52 ) : paper < 0.26 ? vec3( 0.6, 0.45, 0.12 ) : paper < 0.34 ? vec3( 0.5, 0.13, 0.1 ) : vec3( 0.2, 0.33, 0.45 );
        drape *= 1.0 - 0.35 * step( fract( pane.y / 0.21 ), 0.5 ) * step( 0.4, leaf );
        frame = max( frame, cover( leaf, 0.0, 0.05, wide.x ) );
      } else {
        #ifdef FINE
          if ( ! deep && h3 > 0.35 ) {
            room += vec3( 0.55, 0.6, 0.58 ) * roof * cover( fract( far.y / 1.7 ) * 1.7, 0.0, 0.16, 2.0 * wide.y ) * cover( fract( far.x / 1.5 ) * 1.5, 0.15, 1.35, wide.x );
          }
        #endif
        if ( kind < 0.3 ) {
          veil = 0.85;
          drape *= 1.0 + 0.14 * sin( pane.x * 42.0 ) * ( 1.0 - smoothstep( 0.03, 0.07, wide.x ) );
        } else if ( kind < 0.62 ) {
          float down = size.y * ( 1.0 - ( kind < 0.42 ? 1.0 : 0.25 + 0.6 * h2 ) );
          veil = smoothstep( down - wide.y, down + wide.y, pane.y ) * 0.9;
          drape = vec3( 0.55, 0.57, 0.55 ) * ( 1.0 - 0.3 * cover( fract( pane.y / 0.09 ), 0.0, 0.3, wide.y / 0.09 ) );
        } else if ( kind < 0.7 ) {
          veil = 0.9 * cover( pane.x, 0.0, size.x * 0.35, wide.x );
          drape = vec3( 0.42, 0.34, 0.25 );
        }
      }
      // 玻璃本身：灰藍色，金屬度換來映著天空的倒影；有簾子的比較看得透。
      vec3 inner = mix( vec3( 0.15, 0.18, 0.2 ), mix( room, drape * 0.8, veil ), style == 3 ? 0.8 : 0.45 + 0.5 * veil );
      seen = mix( back, mix( inner, vec3( 0.4, 0.41, 0.4 ), frame ), glass );
      float mirror = glass * ( 1.0 - frame ) * open;
      fMetal = mirror * ( style == 3 ? 0.15 : mix( 0.5, 0.12, veil ) );
      fRough = mix( fRough, 0.09, mirror );
      // 每一扇玻璃都有一點點歪，倒影才不會連成一片。
      fTilt = ( vec2( hash( vec2( h1 * 61.0, floor( 2.0 * pane.x / size.x ) ) ), h2 ) - 0.5 ) * 0.03 * mirror;
    }
    // 照不到太陽的只剩天光；越深的地方天光越少。
    seen *= mix( 0.4, 1.0, sunlit ) * ( 1.0 - 0.22 * min( vMore.x, 1.0 ) * ( 1.0 - sunny * sunlit ) );
    if ( style == 5 ) {
      // 鋁欄杆：直的細條與上面的扶手，擋在洞口前面。
      float bars = max( cover( fract( p.x / 0.12 ) * 0.12, 0.0, 0.028, wide.x ), cover( p.y, 1.1, 1.18, wide.y ) ) * cover( p.y, vHole.z, 1.18, wide.y );
      seen = mix( seen, vec3( 0.5, 0.51, 0.5 ), bars );
      fMetal *= 1.0 - bars;
    } else if ( style == 4 && h3 < 0.1 ) {
      // 曬在女兒牆上的棉被。
      color = mix( color, h2 < 0.5 ? vec3( 0.64, 0.62, 0.6 ) : vec3( 0.5, 0.56, 0.62 ), cover( p.x, 1.2, 2.5, wide.x ) * cover( p.y, 0.42, vHole.z + 0.06, wide.y ) );
    }
    color = mix( color, seen, open );
  }
  diffuseColor.rgb = color;
}
`;

/** 每一片幾何都要帶著 cell、hole、more（towerSkylineWalls.ts 的 facade()）。 */
export function createFacadeMaterial(detail: VehicleDetail): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ vertexColors: true });
  material.defines = { ...material.defines, ...(detail === 'high' ? { FINE: '' } : {}) };
  extend(material, 'facade', (shader) => {
    // flat：同一段牆的這些數字不能有一點點內插的誤差，不然雜湊會變成雪花。
    const varyings = 'varying vec2 vAt;\nflat varying vec4 vCell;\nflat varying vec4 vHole;\nflat varying vec3 vMore;\n';
    const attributes = 'attribute vec4 cell;\nattribute vec4 hole;\nattribute vec3 more;\n';
    shader.vertexShader = replaceOnce(
      shader.vertexShader, 'void main() {', `${attributes}${varyings}void main() {\nvAt = uv;\nvCell = cell;\nvHole = hole;\nvMore = more;`,
    );
    let source = replaceOnce(shader.fragmentShader, 'void main() {', `${varyings}${PATTERNS}\nvoid main() {`);
    source = replaceOnce(source, '#include <color_fragment>', SURFACE);
    source = replaceOnce(source, '#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = fRough;');
    source = replaceOnce(source, '#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = fMetal;');
    shader.fragmentShader = replaceOnce(
      source, '#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize( normal + fTilt.x * fRight + fTilt.y * fUp );',
    );
  });
  return material;
}
