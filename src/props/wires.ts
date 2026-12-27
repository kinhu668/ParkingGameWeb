// 電線：桿子之間的、接到每一戶的。遠處的線比一個像素還細，照原樣畫會斷成一段一段的虛線；
// 所以在畫面上至少撐到一個多像素寬，撐寬多少就淡多少。單位是英尺。
import { BufferAttribute, MeshStandardMaterial, Vector4, type BufferGeometry, type Vector3 } from 'three';
import { ftToM } from '../core/units';
import type { VehicleDetail } from '../render/quality';
import { cable } from './partShapes';

/** 線的半徑在畫面上至少這麼多像素。 */
const MIN_RADIUS_PX = 0.8;

/** 一條下垂的電線，放進 storefrontKit.ts 的 wires 那一組。 */
export function wire(from: Vector3, to: Vector3, radius: number, sag: number, detail: VehicleDetail): BufferGeometry {
  const [apart, fewest] = detail === 'low' ? [21, 3] : [6, 6];
  const pieces = Math.round(Math.hypot(to.x - from.x, to.z - from.z) / apart);
  const piece = cable(from, to, radius, sag, Math.max(fewest, pieces));
  return piece.setAttribute('radiusM', new BufferAttribute(new Float32Array(piece.getAttribute('position').count).fill(ftToM(radius)), 1));
}

export function createWireMaterial(): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ color: 0x2e281f, roughness: 1, transparent: true, depthWrite: false });
  const viewport = { value: new Vector4() };
  material.onBeforeRender = (renderer) => {
    renderer.getCurrentViewport(viewport.value);
  };
  material.onBeforeCompile = (shader) => {
    shader.uniforms['viewport'] = viewport;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform vec4 viewport;\nattribute float radiusM;\nvarying float vWireOpacity;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float pixelM = -2.0 * (modelViewMatrix * vec4(position, 1.0)).z / (projectionMatrix[1][1] * viewport.w);
        float seenRadius = max(radiusM, ${MIN_RADIUS_PX} * pixelM);
        transformed += normal * (seenRadius - radiusM);
        vWireOpacity = radiusM / seenRadius;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vWireOpacity;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= vWireOpacity;');
  };
  material.customProgramCacheKey = () => 'wires';
  return material;
}
