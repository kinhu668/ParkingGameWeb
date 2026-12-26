// 改 three 內建著色器時共用的小工具。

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
