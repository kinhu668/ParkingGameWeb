// 4-3 沙灘與山壁共用的：套件的零件加上木頭與植物、平滑的一片（布、墊子、板子、地面）、最後搬到建築自己的原點。
// 所有零件都用關卡的英尺做（x 往東、z 往南、高度從柏油算起），站在沙上的東西才能直接問 beachProfile.ts。
import { BufferAttribute, Color, Mesh, type BufferGeometry, type Group, type Material, type Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ftToM } from '../core/units';
import { AMBIENT_OCCLUSION_MATERIAL, SKIP_AMBIENT_OCCLUSION } from '../render/ambientOcclusionFlag';
import { createWoodMaterial, createYardParts, type YardParts } from './backyardHouses';
import { plantMesh } from './beachPlants';
import { CURB_HEIGHT_FT } from '../sites/curbPath';
import { FINE_LEAVES, createLeafMaterial, createLeafOcclusionMaterial } from './foliage';
import { shade } from './partShapes';
import { assembleBuilding } from './storefrontKit';
import { meshOf } from './tubes';

/** 套件的零件，加上木頭（有木紋）與植物（beachPlants.ts 的葉片）。 */
export interface BeachParts extends YardParts {
  readonly plants: BufferGeometry[];
}

export const createBeachParts = (): BeachParts => ({ ...createYardParts(), plants: [] });

/** 套件沒有的料，自己一種材質；叫 wires 的是看得穿的（鐵絲網），不投影。 */
type OwnKind = readonly [kind: string, pieces: readonly BufferGeometry[], material: Material];

/** 合併成網格；originZ 是這一棟的原點在關卡的哪一條線上（x 都是 0、高度是人行道面）。 */
export function assembleBeach(name: string, { wood, plants, ...kit }: BeachParts, originZ: number, options: Parameters<typeof assembleBuilding>[2], own: readonly OwnKind[] = []): Group {
  for (const piece of [...Object.values(kit).flat(), ...wood, ...plants, ...own.flatMap(([, pieces]) => pieces)]) {
    piece.translate(0, -CURB_HEIGHT_FT, -originZ);
  }
  const group = assembleBuilding(name, kit, options);
  // 灌木跟停車場的樹籬同一種葉子，不要套件的闊葉。
  const bushes = group.getObjectByName(`${name}:leaves`);
  if (bushes instanceof Mesh) {
    bushes.material = createLeafMaterial(FINE_LEAVES);
    bushes.userData[AMBIENT_OCCLUSION_MATERIAL] = createLeafOcclusionMaterial(bushes.material);
  }
  for (const [kind, pieces, material] of [['wood', wood, createWoodMaterial()] as const, ...own]) {
    const mesh = new Mesh(mergeGeometries([...pieces]).scale(ftToM(1), ftToM(1), ftToM(1)), material);
    const solid = kind !== 'wires';
    mesh.name = `${name}:${kind}`;
    mesh.castShadow = solid;
    mesh.receiveShadow = solid;
    mesh.userData[SKIP_AMBIENT_OCCLUSION] = !solid;
    group.add(mesh);
  }
  return group.add(plantMesh(name, plants));
}

/** 一條格線：在哪裡，與那裡的顏色照哪裡取。 */
interface Cut {
  readonly at: number;
  readonly tone: number;
}

/** 條紋的邊要利落：在 cuts 那裡同一條線放兩次，一次取左邊的顏色、一次取右邊的，顏色才不會暈開。 */
export const crisp = (lines: readonly number[], cuts: readonly number[]): Cut[] =>
  [...lines.filter((at) => !cuts.includes(at)).map((at) => ({ at, tone: at })), ...cuts.flatMap((at) => [{ at, tone: at - 1e-4 }, { at, tone: at + 1e-4 }])].sort((a, b) => a.tone - b.tone);

/**
 * 一片平滑的格子：每一排的點一樣多，法線照鄰居平均。排往南、欄往東的話，正面朝上。
 * @param paint 顏色，可以每一點不同
 * @param lining 給了就連背面一起做，背面的明暗乘上它（布的另一面）
 */
export function sheet(rows: readonly (readonly Vector3[])[], paint: number | ((row: number, column: number) => number), lining = 0): BufferGeometry {
  const wide = rows[0]?.length ?? 0;
  const indices: number[] = [];
  for (let row = 0; row + 1 < rows.length; row += 1) {
    for (let column = 0; column + 1 < wide; column += 1) {
      const a = row * wide + column;
      indices.push(a, a + wide, a + 1, a + 1, a + wide, a + wide + 1);
    }
  }
  const points = rows.flat();
  const front = meshOf(points.flatMap((point) => point.toArray()), points.flatMap(() => [0, 1, 0]), indices, 0xffffff);
  front.computeVertexNormals();
  const colorAt = (index: number): number => (typeof paint === 'number' ? paint : paint(Math.floor(index / wide), index % wide));
  const tint = (geometry: BufferGeometry, scale: number): BufferGeometry => {
    const color = new Color();
    geometry.setAttribute('color', new BufferAttribute(new Float32Array(points.flatMap((_, index) => color.set(shade(colorAt(index), scale)).toArray())), 3));
    return geometry;
  };
  tint(front, 1);
  if (lining === 0) {
    return front;
  }
  const back = front.clone();
  const normals = back.getAttribute('normal');
  for (let index = 0; index < normals.count; index += 1) {
    normals.setXYZ(index, -normals.getX(index), -normals.getY(index), -normals.getZ(index));
  }
  back.setIndex(indices.map((_, index) => indices[index - (index % 3) + (2 - (index % 3))] ?? 0));
  return mergeGeometries([front, tint(back, lining)]);
}
