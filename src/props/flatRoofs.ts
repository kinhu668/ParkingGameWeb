// 磚造建築的平屋頂。磚的紋路是三面投影，方塊朝上的那一面也會鋪成一片磚牆；所以有屋頂的磚盒不畫頂面（openTop），
// 上面改成退下去的灰色防水層、女兒牆內側的收邊與牆頂的壓頂。壓頂的頂面就是磚盒原來的頂面，鏡頭看到的建築高度不變。
import { Mesh, Quaternion, Vector3, type BufferGeometry, type Matrix4 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mToFt } from '../core/units';
import { createScenerySurface } from '../materials/surfaceMaterial';
import { assemble, block, only } from './partShapes';

const MEMBRANE = 0x757674;
const LINING = 0x646563;
const SEAM = 0x5a5b59;
const COPING = 0xa5a49d;

/** 英尺：女兒牆多厚、比屋面高多少；壓頂多厚、兩側各挑出多少；防水層一幅多寬。 */
const PARAPET = { thick: 1, high: 2 } as const;
const CAP = { thick: 0.3, lip: 0.12 } as const;
const SHEET = 10;

/** 磚盒去掉頂面（直接改這個幾何）。 */
export function openTop(box: BufferGeometry): BufferGeometry {
  return only(box, 'front', 'back', 'left', 'right');
}

/**
 * 每一棟的屋頂，合成一個網格（世界座標）。材質是它自己的，可以跟著牆一起淡（Occluder.meshes）。
 * @param buildings 每一棟佔的方塊，與登記給鏡頭的相同（occluderBox）
 */
export function createFlatRoofs(buildings: readonly Matrix4[]): Mesh {
  const roofs = buildings.map((building) => {
    const [center, turn, size] = [new Vector3(), new Quaternion(), new Vector3()];
    building.decompose(center, turn, size);
    // 原點在方塊的中心。
    const [x, top, z] = size.multiplyScalar(mToFt(0.5)).toArray();
    const deck = top - PARAPET.high;
    const under = top - CAP.thick;
    const [inX, inZ] = [x - PARAPET.thick, z - PARAPET.thick];
    // 四面女兒牆的佔地，與朝屋頂裡面的是哪一面。
    const sides = [
      [-x, x, -z, -inZ, 'front'],
      [-x, x, inZ, z, 'back'],
      [-x, -inX, -inZ, inZ, 'right'],
      [inX, x, -inZ, inZ, 'left'],
    ] as const;
    const seams = Array.from({ length: Math.ceil((2 * inX) / SHEET) - 1 }, (_, index) => (index + 1) * SHEET - inX);
    return assemble([
      only(block(-inX, inX, deck - 0.1, deck, -inZ, inZ, MEMBRANE), 'up'),
      ...seams.map((at) => only(block(at - 0.35, at, deck, deck + 0.02, -inZ, inZ, SEAM), 'up')),
      ...sides.flatMap(([x0, x1, z0, z1, inside]) => [
        only(block(x0, x1, deck, under, z0, z1, LINING), inside),
        // 藏在收邊後面的一片：影子從它算起，女兒牆腳才不會漏出一條光。
        only(block(x0 + 0.3, x1 - 0.3, deck, under, z0 + 0.3, z1 - 0.3, LINING), inside),
        block(x0 - CAP.lip, x1 + CAP.lip, under, top, z0 - CAP.lip, z1 + CAP.lip, COPING),
      ]),
    ])
      .applyQuaternion(turn)
      .translate(...center.toArray());
  });
  const mesh = new Mesh(
    mergeGeometries(roofs),
    createScenerySurface('plastic', {
      color: 0xffffff,
      roughness: 0.85,
      tileM: 3,
      overlays: { dirt: 0.5 },
      parameters: { vertexColors: true },
    }),
  );
  mesh.name = 'flatRoofs';
  mesh.receiveShadow = true;
  return mesh;
}
