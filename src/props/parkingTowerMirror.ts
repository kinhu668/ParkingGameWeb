// 5-6 門廳盡頭的鏡子：開進來的人看得到自己的車頭一路靠過來。
// 眼睛對鏡面的鏡像站在牆後面，往房間看，視角剛好框住鏡面：鏡子照不到的東西都不畫，貼圖座標就是鏡面的 0–1。
// 鏡子不在畫面裡、離得太遠、或眼睛在它背後，就一筆都不畫。
import { BufferAttribute, HalfFloatType, MeshBasicMaterial, PerspectiveCamera, Vector3, WebGLCubeRenderTarget, WebGLRenderTarget, type Mesh } from 'three';
import { MIRROR } from './parkingTowerKit';

/** 離鏡子多近才畫、從鏡面往外畫到多遠（公尺）。 */
const [WITHIN_M, REACH_M] = [25, 30];
/** 鏡子在畫面上不大：貼圖多寬（像素）。 */
const WIDE_PX = 512;

const { half, foot, top } = MIRROR;
const WIDE = 2 * half;
const TALL = Math.hypot(top.y - foot.y, top.z - foot.z);

const [corner, right, up, back, eye] = [new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector3()];

/** 讓這一片網格（MIRROR 的四個角，公尺）每一幀照出前面真的東西。 */
export function reflectRoom(mirror: Mesh): void {
  const { geometry } = mirror;
  const at = geometry.getAttribute('position');
  // 從牆後面看過去，左右是反的。
  const uv = Array.from({ length: at.count }, (_, vertex) => [0.5 - at.getX(vertex) / WIDE, (at.getY(vertex) - foot.y) / (top.y - foot.y)]);
  geometry.setAttribute('uv', new BufferAttribute(Float32Array.from(uv.flat()), 2));
  const target = new WebGLRenderTarget(WIDE_PX, Math.round((WIDE_PX * TALL) / WIDE), { type: HalfFloatType, samples: 4 });
  const material = new MeshBasicMaterial({ map: target.texture, color: 0xdde5e2, fog: false });
  mirror.material = material;
  const behind = new PerspectiveCamera();
  mirror.onBeforeRender = (renderer, scene, camera, _geometry, drawn) => {
    const into = renderer.getRenderTarget();
    // 環境光遮蔽那一遍、拍四周照片的時候都用不到。
    if (drawn !== material || into instanceof WebGLCubeRenderTarget) {
      return;
    }
    corner.set(half, foot.y, foot.z).applyMatrix4(mirror.matrixWorld);
    right.set(-1, 0, 0).transformDirection(mirror.matrixWorld);
    up.set(0, top.y - foot.y, top.z - foot.z).transformDirection(mirror.matrixWorld);
    back.crossVectors(right, up);
    eye.setFromMatrixPosition(camera.matrixWorld);
    const away = -eye.sub(corner).dot(back);
    if (away < 0.1 || eye.length() > WITHIN_M) {
      return;
    }
    // 眼睛從左下角量的位置，翻到鏡面後面。
    eye.addScaledVector(back, 2 * away);
    const [x, y] = [-eye.dot(right), -eye.dot(up)];
    behind.matrix.makeBasis(right, up, back).setPosition(eye.add(corner)).decompose(behind.position, behind.quaternion, behind.scale);
    behind.projectionMatrix.makePerspective(x, x + WIDE, y + TALL, y, away, away + REACH_M);
    behind.projectionMatrixInverse.copy(behind.projectionMatrix).invert();

    const { autoClear, shadowMap } = renderer;
    const [shadows, matrices] = [shadowMap.autoUpdate, scene.matrixWorldAutoUpdate];
    // 影子與每樣東西的位置，這一幀外面那一遍已經算好了。
    [renderer.autoClear, shadowMap.autoUpdate, scene.matrixWorldAutoUpdate, mirror.visible] = [true, false, false, false];
    renderer.setRenderTarget(target);
    renderer.render(scene, behind);
    renderer.setRenderTarget(into);
    [renderer.autoClear, shadowMap.autoUpdate, scene.matrixWorldAutoUpdate, mirror.visible] = [autoClear, shadows, matrices, true];
  };
}
