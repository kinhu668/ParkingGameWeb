// 很多片面向鏡頭的小薄片：每一片在哪裡、多大、多亮，全部在頂點著色器裡由時間算出來。
// 一個 draw call，處理器不用做事。飄雪（snow.ts）與熱氣（steam.ts）共用。
import { BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial, type IUniform } from 'three';
import { SKIP_AMBIENT_OCCLUSION } from '../render/ambientOcclusionFlag';

/** @param each 每一片自己的數字：著色器裡的 vec4 屬性 */
export function createFlecks(
  name: string,
  each: Readonly<Record<string, Float32Array>>,
  shaders: { readonly vertexShader: string; readonly fragmentShader: string; readonly uniforms: Record<string, IUniform> },
): Mesh {
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  for (const [attribute, numbers] of Object.entries(each)) {
    geometry.setAttribute(attribute, new InstancedBufferAttribute(numbers, 4));
  }
  const mesh = new Mesh(geometry, new ShaderMaterial({ ...shaders, transparent: true, depthWrite: false }));
  mesh.name = name;
  // 位置都在著色器裡：幾何自己的包圍球沒有意義，算遮蔽的那一遍也畫不對。
  mesh.frustumCulled = false;
  mesh.userData[SKIP_AMBIENT_OCCLUSION] = true;
  return mesh;
}
