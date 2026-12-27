// 3-1 的兩種水泥，都是庫裡沒有接縫的那一種（pavement）再由著色器加上工法留下的線，照世界座標畫：
// 牆與天花板是模板灌出來的（8 × 4 ft 的模板縫、螺桿孔），地面是掃把掃過的（分塊的縫、坡道上一道一道止滑的橫溝）。
// 線都算一個像素裡佔幾成：遠到比像素細也只是淡掉，不會閃。最後面是鋪在它們上面的水痕與輪跡。
import { DoubleSide, MeshStandardMaterial, type Material } from 'three';
import { extend, glslFloat, replaceOnce } from '../materials/shaderPatch';
import { createScenerySurface } from '../materials/surfaceMaterial';
import type { VehicleDetail } from '../render/quality';
import { CEILING, DOOR, FRONT, LEFT, RAMP_FOOT, RIGHT, UP_FOOT } from './publicGarageKit';

/** 在庫材質算底色之前插一段：sP 是世界座標（公尺）、sN 是法線、sG 會加到法線上。 */
function drawn(material: MeshStandardMaterial, name: string, fragment: string): MeshStandardMaterial {
  extend(material, name, (shader) => {
    shader.fragmentShader = replaceOnce(shader.fragmentShader, 'vec3 sBase =', `${fragment}\nvec3 sBase =`);
  });
  return material;
}

const FORMED = /* glsl */ `
{
  // 面上的座標（英尺）：順著牆、往上；天花板是 x 與 z。
  vec3 fAbs = abs( sN );
  bool fIsY = fAbs.y > max( fAbs.x, fAbs.z );
  bool fIsX = ! fIsY && fAbs.x > fAbs.z;
  vec3 fP = 3.28084 * sP;
  vec2 fAt = fIsY ? fP.xz : vec2( fIsX ? fP.z : fP.x, fP.y );
  vec2 fPixel = max( fwidth( fAt ), vec2( 1e-4 ) );
  // 外牆的分割縫是自己畫的，只有停車場裡面看得到模板。
  float fIn = step( fP.z, ${glslFloat(FRONT - 0.05)} ) * step( fP.y, ${glslFloat(CEILING + 0.1)} ) * step( ${glslFloat(LEFT + 0.1)}, fP.x ) * step( fP.x, ${glslFloat(RIGHT - 0.1)} );
  vec2 fSize = vec2( 8.0, 4.0 );
  vec2 fCell = floor( fAt / fSize + 0.5 );
  vec2 fOff = fAt - fCell * fSize;
  vec2 fSeam = max( min( abs( fOff ) + 0.5 * fPixel, vec2( 0.02 ) ) - max( abs( fOff ) - 0.5 * fPixel, vec2( - 0.02 ) ), vec2( 0.0 ) ) / fPixel;
  // 每一塊模板吸的水不一樣：深淺差一點；縫邊漏漿，暗一圈。
  vec2 fPanel = floor( fAt / fSize );
  float fTone = fract( sin( dot( fPanel, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 );
  float fBleed = 0.05 * exp( - 5.0 * min( abs( fOff.x ), abs( fOff.y ) ) );
  // 鎖模板的螺桿孔：每塊四個。
  vec2 fHole = ( fract( fAt / vec2( 4.0, 2.0 ) ) - 0.5 ) * vec2( 4.0, 2.0 );
  float fSoft = max( fPixel.x, fPixel.y );
  float fEdge = max( 0.055, 0.6 * fSoft );
  float fTie = fIsY ? 0.0 : ( 1.0 - smoothstep( fEdge - 0.5 * fSoft, fEdge + 0.5 * fSoft, length( fHole ) ) ) * min( 1.0, 0.003 / ( fEdge * fEdge ) );
  diffuseColor.rgb *= 1.0 - fIn * ( 1.0 - ( 0.95 + 0.08 * fTone - fBleed ) * ( 1.0 - 0.36 * max( fSeam.x, 0.85 * fSeam.y ) ) * ( 1.0 - 0.6 * fTie ) );
  vec2 fLean = - 0.9 * fIn * sign( fOff ) * fSeam * min( vec2( 1.0 ), 0.02 / fPixel );
  sG += fIsY ? vec3( fLean.x, 0.0, fLean.y ) : ( fIsX ? vec3( 0.0, fLean.y, fLean.x ) : vec3( fLean, 0.0 ) );
}`;

/** 清水模：牆、樑、天花板與外牆。 */
export const createFormed = (): Material =>
  drawn(
    createScenerySurface('pavement', {
      color: 0xffffff,
      roughness: 0.86,
      normalScale: 0.45,
      overlays: { dirt: 0.4, streaks: 0.4, oil: 0, tireMarks: 0 },
      parameters: { vertexColors: true, shadowSide: DoubleSide },
    }),
    'formedConcrete',
    FORMED,
  );

const BROOMED = /* glsl */ `
{
  vec2 bAt = 3.28084 * sP.xz;
  vec2 bPixel = max( fwidth( bAt ), vec2( 1e-4 ) );
  bool bPassage = bAt.y > 0.0;
  bool bUpper = bAt.x < - 33.0;
  // 分塊的縫：車道每 11.4 ft 一道；停車的那半層順著樑 18 ft、東西向 13 ft。
  vec2 bSize = bPassage && ! bUpper ? vec2( 13.0, ${glslFloat(RAMP_FOOT / 4)} ) : vec2( 13.0, 18.0 );
  vec2 bFrom = bAt - vec2( 0.0, bPassage && ! bUpper ? 0.0 : - 1.0 );
  vec2 bOff = bFrom - floor( bFrom / bSize + 0.5 ) * bSize;
  vec2 bSeam = max( min( abs( bOff ) + 0.5 * bPixel, vec2( 0.022 ) ) - max( abs( bOff ) - 0.5 * bPixel, vec2( - 0.022 ) ), vec2( 0.0 ) ) / bPixel;
  float bTone = fract( sin( dot( floor( bFrom / bSize ), vec2( 12.9898, 78.233 ) ) ) * 43758.5453 );
  // 坡道的止滑溝：每 9 in 一道，離兩邊的牆 10 in。
  float bRamp = bUpper ? step( bAt.x, - 33.9 ) * step( - 58.1, bAt.x ) * step( ${glslFloat(UP_FOOT + 0.6)}, bAt.y ) : step( abs( bAt.x ), ${glslFloat(DOOR - 0.85)} ) * step( 0.6, bAt.y ) * step( bAt.y, ${glslFloat(RAMP_FOOT - 0.6)} );
  float bA = ( bAt.y + 0.5 * bPixel.y ) / 0.75;
  float bB = ( bAt.y - 0.5 * bPixel.y ) / 0.75;
  float bGroove = bRamp * ( floor( bA ) * 0.13 + min( fract( bA ), 0.13 ) - floor( bB ) * 0.13 - min( fract( bB ), 0.13 ) ) * 0.75 / bPixel.y;
  float bSide = sign( fract( bAt.y / 0.75 ) - 0.065 ) * step( fract( bAt.y / 0.75 ), 0.13 );
  diffuseColor.rgb *= ( 0.965 + 0.06 * bTone ) * ( 1.0 - 0.42 * max( bSeam.x, bSeam.y ) ) * ( 1.0 - 0.34 * bGroove );
  sG.xz -= 0.9 * sign( bOff ) * bSeam * min( vec2( 1.0 ), 0.022 / bPixel );
  sG.z -= 0.8 * bSide * bGroove * min( 1.0, 0.05 / bPixel.y );
}`;

/**
 * 掃過的水泥地。胎痕與機油自己畫（publicGarageFloor.ts），庫裡的每隔一段就重複一次。
 * 低畫質沒有拍車庫裡的倒影、映的是天空，斜斜看過去會發白：地磨粗一點。
 */
export const createBroomed = (detail: VehicleDetail): Material =>
  drawn(
    createScenerySurface('pavement', { color: 0x9d998f, roughness: detail === 'low' ? 0.85 : 0.7, overlays: { dirt: 0.4, oil: 0, tireMarks: 0 } }),
    'broomedConcrete',
    BROOMED,
  );

/**
 * 水痕與輪跡，濃淡存在頂點上。上坡的時候坡頂的地面幾乎是側著看，三角形比一個像素還扁，內插出來的濃淡會衝出範圍，
 * 變成一閃一閃的白點與黑點：夾住，斜到快看不到的時候淡掉。
 */
export function createStains(): Material {
  const material = new MeshStandardMaterial({ color: 0x2e281f, roughness: 1, transparent: true, depthWrite: false, vertexColors: true });
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = replaceOnce(
      shader.fragmentShader,
      '#include <color_fragment>',
      /* glsl */ `#include <color_fragment>
diffuseColor.a = clamp( diffuseColor.a, 0.0, 0.8 ) * smoothstep( 0.004, 0.04, abs( dot( normalize( vViewPosition ), normalize( vNormal ) ) ) );`,
    );
  };
  material.customProgramCacheKey = () => 'garageStains';
  return material;
}
