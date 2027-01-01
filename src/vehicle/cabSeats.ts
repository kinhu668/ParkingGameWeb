// 工作車（快遞車、露營車、兩台平頭貨車）的駕駛室：玻璃又高又大，看得到整張椅子，椅子就要有椅子的形狀。
// 其他車的車艙是 materials/carFinish.ts 的 seeCabin，椅子、方向盤是同一套；這裡換成 seeCab：坐得高，位置從駕駛室的後壁算，
// 不加幾何、不加 draw call。單位是公尺。兩張椅子左右對稱、方向盤在 driverSide 那一邊，前後的位置從玻璃的後緣往前算。
import { Color, type Material } from 'three';
import { extend, replaceOnce } from '../materials/shaderPatch';
import { CAR_VISUAL_CONFIG as VISUAL } from '../render/renderConfig';

const vec3Of = (hex: number): string => `vec3( ${new Color(hex).toArray().map((value) => value.toFixed(4)).join(', ')} )`;

const CAB = /* glsl */ `
// 離座椅、方向盤的表面多遠。p 從兩張椅子中間、臀部的高度量起；part 是最近的那一件：0 布、1 頭枕的鐵桿、2 方向盤。
float cabGap( vec3 p, out float part ) {
  float x = abs( abs( p.x ) - 0.42 );
  float gap = chairGap( x, x, p.yz, part );
  float wheel = wheelGap( p - vec3( driverSide * 0.42, 0.33, - 0.42 ) );
  if ( wheel < gap ) { gap = wheel; part = 2.0; }
  return gap;
}
void seeCab( out vec3 inside, out float through ) {
  float sill = vCabin.x;
  float roof = vCabin.y;
  vec3 from = vCarPos.xyz;
  vec3 ray = normalize( vCarRay );
  ray = mix( ray, vec3( 1e-4 ), lessThan( abs( ray ), vec3( 1e-4 ) ) );
  // 走到駕駛室的另一面：車頂、門板、地板，或另一側的玻璃。
  vec3 wall = max( ( vec3( - 0.9, sill - 0.55, vCabin.z ) - from ) / ray, ( vec3( 0.9, roof - 0.04, vCabin.w ) - from ) / ray );
  float nearest = max( min( wall.x, min( wall.y, wall.z ) ), 0.02 );
  vec3 hit = from + ray * nearest;
  through = step( sill + 0.02, hit.y ) * step( hit.y, roof - 0.07 );
  inside = hit.y > roof - 0.07 ? ${vec3Of(VISUAL.headlinerColor)} * 0.5 : ${vec3Of(VISUAL.cabinTrimColor)} * 0.5;

  // 車頂低的（輕型卡車）坐得低一點，儀表板跟著。
  vec3 hip = vec3( 0.0, min( 1.05, roof - 0.85 ), vCabin.w - 0.6 );
  float dashHalf = 0.5 * ( hip.z - 0.62 - vCabin.z );
  float dash = boxEntry( from, ray, vec3( 0.0, hip.y + 0.03, vCabin.z + dashHalf ), vec3( 0.88, 0.25, dashHalf ) );
  if ( dash < nearest ) {
    nearest = dash;
    inside = ${vec3Of(VISUAL.dashboardColor)} * ( from.y + ray.y * dash > hip.y + 0.279 ? 0.8 : 0.4 );
    through = 0.0;
  }
  // 視線經過椅子那一帶才走：每一步走「離最近的表面多遠」。
  vec3 a = ( hip + vec3( - 0.7, - 0.26, - 0.6 ) - from ) / ray;
  vec3 b = ( hip + vec3( 0.7, 0.8, 0.36 ) - from ) / ray;
  vec3 enter = min( a, b );
  vec3 leave = max( a, b );
  float t = max( max( enter.x, enter.y ), max( enter.z, 0.0 ) );
  float end = min( min( leave.x, leave.y ), min( leave.z, nearest ) );
  float part;
  float other;
  for ( int i = 0; i < 64 && t < end; i ++ ) {
    vec3 at = from + ray * t - hip;
    float gap = cabGap( at, part );
    if ( gap < 0.002 ) {
      vec2 e = vec2( 0.003, - 0.003 );
      vec3 out_ = normalize( e.xyy * cabGap( at + e.xyy, other ) + e.yyx * cabGap( at + e.yyx, other ) + e.yxy * cabGap( at + e.yxy, other ) + e.xxx * cabGap( at + e.xxx, other ) );
      // 深灰的布，中間那一片淺一點，接縫是暗的；光從前擋與兩側的窗進來，窗台以下越來越暗。
      float x = abs( abs( at.x ) - 0.42 );
      vec3 cloth = vec3( 0.030, 0.031, 0.034 ) * ( x < 0.13 ? 1.3 : 0.9 ) * ( 0.5 + 0.5 * smoothstep( 0.003, 0.008, abs( x - 0.13 ) ) );
      inside = ( part < 0.5 ? cloth : part < 1.5 ? vec3( 0.25 ) : vec3( 0.016 ) )
        * ( 0.55 + 0.35 * out_.y - 0.35 * out_.z )
        * mix( 0.3, 1.0, smoothstep( 0.0, 0.45, at.y ) )
        * ( 0.45 + 0.55 * clamp( cabGap( at + out_ * 0.06, other ) / 0.06, 0.0, 1.0 ) );
      through = 0.0;
      break;
    }
    t += 0.95 * gap;
  }
  // 玻璃上下緣的黑邊（膠條與陶瓷印刷）。
  float rim = min( from.y - sill, roof - from.y );
  float seal = 1.0 - smoothstep( 0.02, 0.03, rim );
  inside = mix( inside, vec3( 0.006 ), seal );
  through *= 1.0 - seal;
}
`;

/** 掛在停放車輛的材質（addPartsFinish）上面：車窗後面改用這一間駕駛室。 */
export function addCabSeats(material: Material): void {
  extend(material, 'cabSeats', (shader) => {
    const source = replaceOnce(shader.fragmentShader, 'void main() {', `${CAB}\nvoid main() {`);
    shader.fragmentShader = replaceOnce(source, 'seeCabin( diffuseColor.rgb, carThrough );', 'seeCab( diffuseColor.rgb, carThrough );');
  });
}
