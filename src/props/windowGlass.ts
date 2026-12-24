// 看得進去的窗玻璃（docs/web-c3r-plan.md 第 3 步）：一片玻璃只有兩個三角形，窗簾、捲簾與後面的房間在著色器裡
// 沿著視線算（interior mapping），走過去時會有前後的視差。天空的倒影來自環境貼圖。
// 只給直立的牆用：窗的上方就是世界的 +Y。窗的座標（uv）是英尺；視線只用到方向，與世界的公尺無關。
import { BufferAttribute, BufferGeometry, MeshPhysicalMaterial } from 'three';
import { LOT_PROPS_CONFIG } from '../render/renderConfig';

/** 晚上亮著燈的窗佔幾成。 */
const LIT_SHARE = 0.45;

/**
 * 一片玻璃：寬 width、高 height（英尺），下緣中點在 (x, y, z)，朝 −Z。
 * @param seed 0–1：窗簾的樣子、顏色、晚上亮不亮
 * @param blind 捲簾拉下多少（0–1）
 */
export function windowPane(
  width: number,
  height: number,
  x: number,
  y: number,
  z: number,
  seed: number,
  blind: number,
): BufferGeometry {
  const half = width / 2;
  const geometry = new BufferGeometry();
  const each = (values: readonly number[]): Float32Array => new Float32Array([...values, ...values, ...values, ...values]);
  geometry.setAttribute(
    'position',
    new BufferAttribute(
      new Float32Array([x + half, y, z, x - half, y, z, x - half, y + height, z, x + half, y + height, z]),
      3,
    ),
  );
  geometry.setAttribute('normal', new BufferAttribute(each([0, 0, -1]), 3));
  // 從外面看：左邊是 +X。u 往右、v 往上，單位是英尺，u 的原點在正中間。
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array([-half, 0, half, 0, half, height, -half, height]), 2));
  geometry.setAttribute('pane', new BufferAttribute(each([half, height, seed, blind]), 4));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  return geometry;
}

const VERTEX_DECLARATIONS = /* glsl */ `
attribute vec4 pane;
varying vec4 vPane;
varying vec2 vPaneFt;
varying vec3 vPaneWorld;
varying vec3 vPaneNormal;
`;

const VERTEX_MAIN = /* glsl */ `
vPane = pane;
vPaneFt = uv;
vPaneWorld = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;
vPaneNormal = mat3( modelMatrix ) * normal;
`;

const FRAGMENT_DECLARATIONS = /* glsl */ `
varying vec4 vPane;
varying vec2 vPaneFt;
varying vec3 vPaneWorld;
varying vec3 vPaneNormal;
uniform vec3 uWindowLit;
float paneHash( float n ) { return fract( n * 91.17 + fract( n * 7.31 ) * 13.7 ); }
`;

// 接在 color_fragment 後面：diffuseColor 是「窗簾與房間被外面照亮的樣子」，paneGlow 是晚上室內的燈。
const FRAGMENT_COLOR = /* glsl */ `
vec3 paneGlow = vec3( 0.0 );
{
  float halfWidth = vPane.x;
  float height = vPane.y;
  float seed = vPane.z;
  vec3 inward = - normalize( vPaneNormal );
  vec3 across = normalize( cross( inward, vec3( 0.0, 1.0, 0.0 ) ) );
  vec3 look = normalize( vPaneWorld - cameraPosition );
  vec3 ray = vec3( dot( look, across ), look.y, max( dot( look, inward ), 0.05 ) );
  float lit = step( 1.0 - ${LIT_SHARE.toFixed(2)}, paneHash( seed + 0.37 ) );

  // 窗後 0.35 ft 的窗簾：兩邊各一片，寬度每扇不同；上面是捲簾。
  vec2 drape = vPaneFt + ray.xy / ray.z * 0.35;
  float open = mix( 0.35, 0.95, paneHash( seed + 0.11 ) );
  float fold = 0.5 + 0.5 * sin( drape.x * 17.0 + 1.3 * sin( drape.y * 0.7 + seed * 40.0 ) );
  float side = smoothstep( open * halfWidth - 0.02, open * halfWidth + 0.02, abs( drape.x ) );
  float shade = step( height * ( 1.0 - 0.6 * vPane.w ), drape.y ) * step( 0.25, vPane.w );
  vec3 cloth = mix( vec3( 0.62, 0.57, 0.48 ), vec3( 0.55, 0.6, 0.62 ), paneHash( seed + 0.53 ) );

  // 房間：往裡 9 ft，兩側與上下比窗寬；近的面亮、深處暗。
  vec3 toWall = vec3(
    ( sign( ray.x ) * ( halfWidth + 3.0 ) - vPaneFt.x ) / ( abs( ray.x ) < 1e-3 ? 1e-3 * ( ray.x < 0.0 ? - 1.0 : 1.0 ) : ray.x ),
    ( ( ray.y > 0.0 ? height + 1.5 : - 2.2 ) - vPaneFt.y ) / ( abs( ray.y ) < 1e-3 ? 1e-3 * ( ray.y < 0.0 ? - 1.0 : 1.0 ) : ray.y ),
    9.0 / ray.z
  );
  float reach = min( toWall.x, min( toWall.y, toWall.z ) );
  vec3 hit = vec3( vPaneFt, 0.0 ) + ray * reach;
  vec3 wall = mix( vec3( 0.5, 0.42, 0.32 ), vec3( 0.36, 0.4, 0.38 ), paneHash( seed + 0.71 ) );
  if ( reach == toWall.y ) wall = ray.y > 0.0 ? vec3( 0.6 ) : vec3( 0.2, 0.13, 0.08 );
  // 後牆上掛一幅畫。
  if ( reach == toWall.z ) {
    vec2 frame = abs( hit.xy - vec2( mix( - 1.5, 1.5, paneHash( seed + 0.9 ) ), 3.4 ) ) - vec2( 0.9, 0.7 );
    wall = max( frame.x, frame.y ) < 0.0 ? vec3( 0.12, 0.1, 0.09 ) : wall;
  }
  float deep = 1.0 - 0.75 * clamp( hit.z / 9.0, 0.0, 1.0 );

  float covered = max( side * ( 1.0 - shade ), shade );
  vec3 fabric = mix( cloth * ( 0.55 + 0.45 * fold ), vec3( 0.66, 0.62, 0.52 ), shade );
  diffuseColor.rgb = mix( wall * 0.16 * deep, fabric * 0.55, covered );
  // 亮燈：房間是暖色的，窗簾從背後透光。
  paneGlow = uWindowLit * lit * mix( wall * ( 0.7 + 0.6 * deep ), fabric * 0.55, covered );
}
`;

// 老玻璃不是完全平的：法線微微起伏，天空的倒影才不會像一面鏡子。
const FRAGMENT_NORMAL = /* glsl */ `
{
  vec2 wave = vPaneFt * vec2( 1.7, 2.3 ) + vPane.z * 30.0;
  normal = normalize( normal + 0.012 * vec3( sin( wave.y + sin( wave.x ) ), cos( wave.x + 0.8 * sin( wave.y ) ), 0.0 ) );
}
`;

/** @param lit 天黑了：一部分的窗亮著燈 */
export function createWindowMaterial(lit: boolean): MeshPhysicalMaterial {
  // ior 比單片玻璃高一點：窗有內外兩個面，都會反射。
  const material = new MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.05, metalness: 0, ior: 1.85 });
  const glow = LOT_PROPS_CONFIG.buildingWindowLitColor;
  const uWindowLit = { value: lit ? [glow.r, glow.g, glow.b] : [0, 0, 0] };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uWindowLit = uWindowLit;
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', `${VERTEX_DECLARATIONS}\nvoid main() {`)
      .replace('#include <project_vertex>', `#include <project_vertex>\n${VERTEX_MAIN}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `${FRAGMENT_DECLARATIONS}\nvoid main() {`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${FRAGMENT_COLOR}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${FRAGMENT_NORMAL}`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += paneGlow;');
  };
  material.customProgramCacheKey = () => 'windowGlass';
  return material;
}
