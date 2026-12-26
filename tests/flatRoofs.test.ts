// 磚造建築的平屋頂（props/flatRoofs.ts）：從正上方看到的是屋頂，不是平鋪的磚；建築的高度不變。不開 WebGL。
import { Box3, InstancedMesh, Matrix4, MeshStandardMaterial, Raycaster, Vector3 } from 'three';
import { expect, test } from 'vitest';
import { ftToM, mToFt } from '../src/core/units';
import { levelById } from '../src/level/levelCatalog';
import { surfaceOf } from '../src/materials/surfaceMaterial';
import { QUALITY_PRESETS } from '../src/render/renderConfig';
import { buildLevelWorld, solidMeshes } from './levelWorld';

// 巷子：三面 JSON 的牆加四面邊界；郵局：一棟。
test.each([['w4_l07', 7], ['w1_l05', 1]] as const)('%s 的 %i 棟磚造建築：女兒牆頂就是原來的牆頂，裡面是退下去的屋面', (id, count) => {
  const level = levelById(id);
  if (level === undefined) {
    throw new Error(`找不到 ${id}`);
  }
  const meshes = solidMeshes(buildLevelWorld(level, QUALITY_PRESETS.medium));
  const bricks = meshes.filter(
    (mesh): mesh is InstancedMesh =>
      mesh instanceof InstancedMesh && mesh.material instanceof MeshStandardMaterial && surfaceOf(mesh.material) === 'brick',
  );
  const surfaces = [...bricks, ...meshes.filter(({ name }) => name === 'flatRoofs')];
  const buildings = bricks.flatMap((mesh) => {
    mesh.geometry.computeBoundingBox();
    return Array.from({ length: mesh.count }, (_, index) => {
      const matrix = new Matrix4();
      mesh.getMatrixAt(index, matrix);
      return (mesh.geometry.boundingBox ?? new Box3()).clone().applyMatrix4(matrix);
    });
  });
  expect(buildings).toHaveLength(count);
  for (const { min, max } of buildings) {
    /** 從正上方看這一點：看到哪個網格、比牆頂低多少英尺。 */
    const seen = (x: number, z: number): { readonly name: string | undefined; readonly belowFt: number } => {
      const hit = new Raycaster(new Vector3(x, max.y + 1, z), new Vector3(0, -1, 0)).intersectObjects(surfaces, false)[0];
      return { name: hit?.object.name, belowFt: mToFt(max.y - (hit?.point.y ?? 0)) };
    };
    const [middleX, middleZ, inset] = [(min.x + max.x) / 2, (min.z + max.z) / 2, ftToM(0.3)];
    for (const [x, z] of [[min.x + inset, middleZ], [max.x - inset, middleZ], [middleX, min.z + inset], [middleX, max.z - inset]] as const) {
      expect(seen(x, z)).toEqual({ name: 'flatRoofs', belowFt: expect.closeTo(0, 4) });
    }
    expect(seen(middleX, middleZ)).toEqual({ name: 'flatRoofs', belowFt: expect.closeTo(2, 1) });
  }
});
