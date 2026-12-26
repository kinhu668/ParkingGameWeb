// 站在場地裡拍一次四周（六個方向），烘成環境貼圖：車漆與玻璃映出真的店面、樹與地面，
// 陰影裡的補光也來自四周，不再只有一片天空。只在建好場景時拍一次；會動的東西（玩家的車、車位標記）不拍進去。
import {
  CubeCamera,
  HalfFloatType,
  Light,
  LinearFilter,
  PerspectiveCamera,
  PMREMGenerator,
  WebGLCubeRenderTarget,
  type Object3D,
  type Scene,
  type WebGLRenderer,
} from 'three';
import { compileTogether } from './compileTogether';
import { SKY_CONFIG } from './renderConfig';

/** 每一面的邊長（像素）：與天空的環境貼圖一樣大，材質的著色器才不必因為換了環境貼圖再編譯一次。 */
const FACE_SIZE_PX = SKY_CONFIG.environmentCubeSizePx;

/**
 * 把會動的東西藏起來（連同影子），回傳「放回去」。
 * 裡面的燈只關掉、不拿掉：場景的燈一變少，每個材質的著色器都要重編一次，載入多等半秒。
 */
function hide(movers: readonly Object3D[]): () => void {
  const undo: (() => void)[] = [];
  for (const mover of movers) {
    mover.traverse((part) => {
      if (part instanceof Light) {
        const { intensity } = part;
        part.intensity = 0;
        undo.push(() => {
          part.intensity = intensity;
        });
      } else {
        const { mask } = part.layers;
        part.layers.mask = 0;
        undo.push(() => {
          part.layers.mask = mask;
        });
      }
    });
  }
  return () => {
    for (const restore of undo) {
      restore();
    }
  };
}

/**
 * 把場景的環境貼圖換成在 position 拍到的四周。
 * @param movers 會動的東西：拍的時候藏起來
 */
export function captureLocalReflection(
  renderer: WebGLRenderer,
  scene: Scene,
  position: { readonly x: number; readonly y: number; readonly z: number },
  movers: readonly Object3D[],
): void {
  const target = new WebGLCubeRenderTarget(FACE_SIZE_PX, {
    type: HalfFloatType,
    generateMipmaps: false,
    minFilter: LinearFilter,
    magFilter: LinearFilter,
  });
  const probe = new CubeCamera(0.3, 900, target);
  probe.position.set(position.x, position.y, position.z);
  const putBack = hide(movers);
  compileTogether(renderer, scene, new PerspectiveCamera(), target);
  probe.update(renderer, scene);
  putBack();
  const generator = new PMREMGenerator(renderer);
  scene.environment = generator.fromCubemap(target.texture).texture;
  scene.environmentIntensity = 1;
  generator.dispose();
  target.dispose();
}
