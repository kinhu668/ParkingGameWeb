// 第一次畫一個場景之前，把它所有材質的著色器一起送去編譯：瀏覽器可以同時編譯好幾支，
// 不必畫到哪一支才編哪一支、一支等一支。只影響載入要多久，畫出來的東西一樣。
import type { Camera, Scene, WebGLRenderer, WebGLRenderTarget } from 'three';

const CHORES = new WeakMap<Scene, () => void>();

/** 編譯在別的執行緒跑，主執行緒只是在等：第一次畫這個場景之前要算好的東西，留到那段時間再算。 */
export function doWhileCompiling(scene: Scene, chore: () => void): void {
  CHORES.set(scene, chore);
}

/** @param target 場景會畫進哪裡（輸出的色域不同，著色器就不同）；null = 畫布 */
export function compileTogether(
  renderer: WebGLRenderer,
  scene: Scene,
  camera: Camera,
  target: WebGLRenderTarget | null,
): void {
  const previous = renderer.getRenderTarget();
  renderer.setRenderTarget(target);
  renderer.compile(scene, camera);
  renderer.setRenderTarget(previous);
  const chore = CHORES.get(scene);
  if (chore !== undefined) {
    CHORES.delete(scene);
    // 編譯的命令馬上送出去，才會真的同時跑。
    renderer.getContext().flush();
    chore();
  }
}
