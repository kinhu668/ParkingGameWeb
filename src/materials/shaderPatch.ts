// 改 three 內建著色器時共用的小工具。
import type { IUniform, Material } from 'three';

/** 著色器原始碼（頂點＋片段）。 */
export interface ShaderSource {
  vertexShader: string;
  fragmentShader: string;
}

/** 著色器裡的浮點常數：一定帶小數點。 */
export function glslFloat(value: number): string {
  const text = value.toPrecision(8);
  return /[.e]/.test(text) ? text : `${text}.0`;
}

/** 把 anchor 換成 replacement；找不到就丟錯（three 改版把片段改名時，寧可立刻發現，不要悄悄變回沒改過的樣子）。 */
export function replaceOnce(source: string, anchor: string, replacement: string): string {
  if (!source.includes(anchor)) {
    throw new Error(`著色器：找不到插入點 ${anchor}`);
  }
  return source.replace(anchor, () => replacement);
}

/** 在材質原本的 onBeforeCompile 之後再接一段；key 是這一段的名字（同名 = 同一支著色器）。 */
export function extend(material: Material, key: string, edit: (shader: ShaderSource & { readonly uniforms: Record<string, IUniform> }) => void): void {
  const compile = material.onBeforeCompile;
  const cacheKey = material.customProgramCacheKey.bind(material);
  material.onBeforeCompile = (shader, renderer) => {
    compile.call(material, shader, renderer);
    edit(shader);
  };
  material.customProgramCacheKey = () => `${cacheKey()}|${key}`;
}

/**
 * 自己寫的著色器共用的小函式：hash 是固定的雜湊（Dave Hoskins 的 hash12，同樣的座標永遠得到同樣的數）、noise 是它的平滑雜訊；
 * cover 是一個像素（中心在 x、寬 wide）有幾成在 a 到 b 裡面，線比像素細也只是變淡，不會閃。
 */
export const PATTERNS = /* glsl */ `
#ifndef PATTERNS
#define PATTERNS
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
float cover( float x, float a, float b, float wide ) {
  return clamp( ( min( x + 0.5 * wide, b ) - max( x - 0.5 * wide, a ) ) / wide, 0.0, 1.0 );
}
#endif
`;
