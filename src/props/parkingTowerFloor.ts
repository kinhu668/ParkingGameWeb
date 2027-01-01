// 5-6 停車塔門廳的地：上了漆的水泥、直徑 5.6 公尺的轉盤（花紋鋼板、黃邊）、門檻的水溝蓋。
// 花紋、黃邊、螺栓都由著色器照位置畫：不用幾千個三角形，遠看也不會閃。
import { Color, Mesh, PlaneGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PATTERNS, extend, glslFloat, replaceOnce } from '../materials/shaderPatch';
import { createSurfaceMaterial } from '../materials/surfaceMaterial';
import { DRAW_ORDER } from '../render/drawOrder';
import { DOOR, PAINT, PALLET, ROOM, SHAFT, TABLE } from './parkingTowerKit';

/** 地比柏油高一點點；車開得到，不能超過 1.5 公分。 */
const FLOOR_Y = 0.006;

/** 顏色與長度寫進著色器。 */
const paint = (hex: number): string => {
  const { r, g, b } = new Color(hex);
  return `vec3( ${glslFloat(r)}, ${glslFloat(g)}, ${glslFloat(b)} )`;
};

/** p 是模型自己的座標（公尺）：x 往北、y 往門口。 */
const FLOOR_FRAGMENT = /* glsl */ `
{
  vec2 p = sP.xz;
  vec2 wide = max( fwidth( p ), vec2( 1e-4 ) );
  float px = max( wide.x, wide.y );
  float r = length( p );
  float turn = atan( p.y, p.x );
  float grit = 0.6 * noise( p * 6.0 ) + 0.4 * noise( p * 41.0 );
  // 水泥：灰色的地板漆，磨掉的地方比較霧。
  vec3 tone = ${paint(0x8f9593)} * ( 0.84 + 0.3 * grit );
  float rough = 0.36 + 0.36 * grit;
  float metal = 0.0;
  // 四個角落：轉盤外面不能站人的地方，黃黑斜紋。
  float lane = ( turn * 3.0 + r ) / 0.21;
  float stripe = cover( abs( fract( lane ) - 0.5 ), - 1.0, 0.25, fwidth( lane ) );
  float arc = cover( r, 2.9, 3.06, px ) * step( 0.86, abs( sin( 2.0 * turn ) ) );
  tone = mix( tone, mix( ${paint(PAINT.yellow)}, ${paint(PAINT.black)}, stripe ) * ( 0.75 + 0.35 * grit ), arc * smoothstep( 0.2, 0.42, grit ) );

  // 轉盤：花紋鋼板，凸起來的地方磨得比較亮。
  float table = cover( r, - 1.0, ${glslFloat(TABLE)}, px );
  vec2 at = p / 0.05;
  vec2 cell = floor( at );
  float way = mod( cell.x + cell.y, 2.0 ) * 2.0 - 1.0;
  vec2 q = fract( at ) - 0.5;
  vec2 lens = 0.7071 * vec2( q.x + way * q.y, q.y - way * q.x ) / vec2( 0.52, 0.17 );
  float near = clamp( 1.5 - 45.0 * px, 0.0, 1.0 );
  float lug = smoothstep( 0.0, 0.3, 1.0 - dot( lens, lens ) ) * near;
  vec3 plate = ${paint(0x596165)} * ( 0.72 + 0.5 * grit ) * ( 1.0 + 0.55 * lug );
  // 一片一片的接縫、外圈的螺栓。
  float slice = abs( fract( turn / 0.5236 + 0.5 ) - 0.5 ) * 0.5236 * r;
  float seam = max( cover( r - 1.95, - 0.003, 0.003, px ), cover( slice, - 1.0, 0.003, px ) * step( 1.95, r ) );
  vec2 head = vec2( ( fract( turn * 7.6394 ) - 0.5 ) * 0.1309 * r, r - 2.6 );
  float bolt = 1.0 - smoothstep( 0.013, 0.013 + px, length( head ) );
  plate *= ( 1.0 - 0.7 * seam ) * ( 1.0 + 0.7 * bolt );
  // 黃邊：輪胎每天壓過的地方掉漆。
  float rim = cover( r, ${glslFloat(TABLE - 0.085)}, ${glslFloat(TABLE)}, px );
  float worn = smoothstep( 0.5, 0.72, grit + 0.22 * smoothstep( 0.25, 0.0, abs( abs( p.x ) - 0.76 ) ) );
  plate = mix( plate, ${paint(PAINT.yellow)} * ( 0.8 + 0.3 * grit ), rim * ( 1.0 - 0.75 * worn ) );
  tone = mix( tone, plate, table );
  rough = mix( rough, 0.5 - 0.12 * lug, table );
  metal = 0.45 * table * ( 1.0 - rim );
  tone *= 1.0 - 0.85 * cover( r, ${glslFloat(TABLE)}, ${glslFloat(TABLE + 0.014)}, px );
  vec2 slope = lens * near * table * ( 1.0 - rim ) * step( dot( lens, lens ), 1.0 );
  sG += 0.5 * vec3( 0.7071 * ( slope.x - way * slope.y * 2.0 ), 0.0, 0.7071 * ( way * slope.x + slope.y * 2.0 ) );

  // 進來的兩道胎痕。
  float track = smoothstep( 0.17, 0.05, abs( abs( p.x ) - 0.76 ) ) * smoothstep( 1.6, 3.3, p.y );
  tone *= 1.0 - 0.45 * track * ( 0.45 + 0.55 * noise( vec2( p.x * 38.0, p.y * 2.3 ) ) );
  // 鐵板升上去以後露出來的淺坑。
  float pit = cover( abs( p.x ), - 1.0, ${glslFloat(PALLET.half + 0.02)}, wide.x ) * cover( abs( p.y ), - 1.0, ${glslFloat(PALLET.long + 0.02)}, wide.y );
  tone = mix( tone, vec3( 0.012, 0.014, 0.015 ), pit );

  // 門檻：鋼板與一條水溝的格柵。
  float sill = step( ${glslFloat(ROOM.front)}, p.y );
  float grate = cover( p.y, 3.755, 3.875, wide.y );
  float slot = cover( abs( fract( p.x / 0.03 ) - 0.5 ), - 1.0, 0.27, wide.x / 0.03 ) * cover( p.y, 3.77, 3.86, wide.y );
  vec3 iron = ${paint(0x8b9294)} * ( 0.7 + 0.45 * grit ) * ( 1.0 - 0.25 * grate ) * ( 1.0 - 0.9 * slot );
  tone = mix( tone, iron, sill );
  rough = mix( rough, 0.5, sill );
  metal = mix( metal, 0.5, sill );

  diffuseColor.rgb = tone;
  roughnessFactor = rough;
  metalnessFactor = metal;
}
vec3 sBase =`;

export function createTowerFloor(): Mesh {
  const piece = (half: number, z0: number, z1: number): PlaneGeometry => new PlaneGeometry(2 * half, z1 - z0).rotateX(-Math.PI / 2).translate(0, FLOOR_Y, (z0 + z1) / 2);
  const material = createSurfaceMaterial('pavement', { space: 'local', color: 0xffffff, metalness: 1 });
  extend(material, 'towerFloor', (shader) => {
    shader.fragmentShader = replaceOnce(replaceOnce(shader.fragmentShader, '#include <common>', `#include <common>\n${PATTERNS}`), 'vec3 sBase =', FLOOR_FRAGMENT);
  });
  const mesh = new Mesh(mergeGeometries([piece(3.2, ROOM.back - 0.06, ROOM.front), piece(DOOR.half + 0.04, ROOM.front, SHAFT.front)]), material);
  mesh.name = 'parkingTowerFloor:plate';
  [mesh.castShadow, mesh.receiveShadow] = [true, true];
  mesh.renderOrder = DRAW_ORDER.paving;
  return mesh;
}
