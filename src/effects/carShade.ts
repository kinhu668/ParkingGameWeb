// 車底下的暗影：低畫質的濕地不映出東西，也沒有環境光遮蔽，車底下的地和旁邊一樣亮，車看起來像浮著。
// 每台車下面鋪一塊軟邊的黑。純視覺。
import { Box3, DataTexture, InstancedMesh, LinearFilter, Matrix4, MeshBasicMaterial, PlaneGeometry, type Object3D } from 'three';
import { ftToM } from '../core/units';

/** 正中間多黑；比車身大多少；四邊淡出的寬度佔整塊的幾分之幾；離地多高。 */
const SHADE = { opacity: 0.78, outsideM: ftToM(0.9), fade: 0.25, liftM: ftToM(0.06) };
const TEXTURE_PX = 32;

/** 一塊正方形，四邊淡出。 */
function softSquare(): DataTexture {
  const ramp = Array.from({ length: TEXTURE_PX }, (_, pixel) => {
    const t = Math.min((Math.min(pixel, TEXTURE_PX - 1 - pixel) + 0.5) / TEXTURE_PX / SHADE.fade, 1);
    return t * t * (3 - 2 * t);
  });
  const data = new Uint8Array(ramp.flatMap((v) => ramp.flatMap((u) => [255, 255, 255, Math.round(255 * u * v)])));
  const texture = new DataTexture(data, TEXTURE_PX, TEXTURE_PX);
  texture.magFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/** 平放在這台車底下的一塊（車的本地座標）。 */
function under({ min, max }: Box3): Matrix4 {
  return new Matrix4()
    .makeScale(max.x - min.x + 2 * SHADE.outsideM, 1, max.z - min.z + 2 * SHADE.outsideM)
    .setPosition((max.x + min.x) / 2, SHADE.liftM, (max.z + min.z) / 2);
}

/**
 * @param scene 停放的車（佈景的、障礙物的）都已經在裡面
 * @param player 玩家的車；它的那一塊掛在車上，跟著走
 */
export function addCarShade(scene: Object3D, player: Object3D): void {
  const parked = scene.getObjectsByProperty('isInstancedMesh', true).flatMap((mesh) => {
    if (!(mesh instanceof InstancedMesh) || mesh.userData.body === undefined) {
      return [];
    }
    const shape = under(new Box3().setFromBufferAttribute(mesh.geometry.getAttribute('position')));
    return Array.from({ length: mesh.count }, (_, index) => {
      const matrix = new Matrix4();
      mesh.getMatrixAt(index, matrix);
      return matrix.multiply(shape);
    });
  });
  const flat = new PlaneGeometry().rotateX(-Math.PI / 2);
  const material = new MeshBasicMaterial({
    map: softSquare(),
    color: 0x000000,
    opacity: SHADE.opacity,
    transparent: true,
    depthWrite: false,
  });
  for (const [parent, matrices] of [
    [scene, parked],
    [player, [under(new Box3().setFromObject(player))]],
  ] as const) {
    const shade = new InstancedMesh(flat, material, matrices.length);
    matrices.forEach((matrix, index) => shade.setMatrixAt(index, matrix));
    shade.name = 'carShade';
    parent.add(shade);
  }
}
