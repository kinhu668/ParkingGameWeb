// 太陽的影子省著畫：會投影的東西幾乎都不動，陰影貼圖裡的靜物只畫一次、存起來；之後每一幀拷回來，再補畫會動的（玩家的車）。
// 靜物動了（被撞的車在晃）或太陽照的範圍移了，就叫 redraw，下一幀整張重畫。看起來和每一幀全部重畫一樣。
// three 沒有「畫到一半」的掛鉤，只在畫每個東西的影子之前呼叫它的 onBeforeShadow：所以存與拷都掛在一個看不見的記號上，
// 場景裡的順序一定要是「靜物、記號、會動的」。
import {
  BufferAttribute,
  BufferGeometry,
  DepthTexture,
  LessEqualCompare,
  LinearFilter,
  Mesh,
  MeshBasicMaterial,
  RedFormat,
  UnsignedShortType,
  WebGLRenderTarget,
  type DirectionalLight,
  type Object3D,
  type Scene,
} from 'three';

/** 會動的東西多在這一層；平常的幀，陰影只畫這一層。主畫面的鏡頭看的是第 0 層，不受影響。 */
export const MOVING_LAYER = 1;

/** 會投影的靜物少於這麼多樣（車庫、巷子）就照舊每一幀全部重畫：拷貝整張貼圖反而比較慢。 */
const WORTH_KEEPING = 14;

export interface StaticShadow {
  /** 靜物的影子過期了：下一幀整張重畫、重新存一次。 */
  redraw(): void;
}

/**
 * 與 three 自己建的陰影貼圖一樣用，只有深度改成 16 位元：每一幀要整張拷貝，小一半就快一倍。
 * 一階是陰影範圍的六萬分之一（幾公釐），比陰影的偏移小很多。
 */
function createShadowMap(widthPx: number, heightPx: number): { target: WebGLRenderTarget; depth: DepthTexture } {
  const depth = new DepthTexture(widthPx, heightPx, UnsignedShortType);
  depth.compareFunction = LessEqualCompare;
  depth.minFilter = LinearFilter;
  depth.magFilter = LinearFilter;
  return { target: new WebGLRenderTarget(widthPx, heightPx, { format: RedFormat, depthTexture: depth }), depth };
}

/**
 * 場景的東西都放好之後呼叫；mover 會移到場景的最後面。
 * @param sun 會投影的太陽
 * @param mover 會動、會投影的東西（場景的直接子物件）
 */
export function keepStaticShadow(scene: Scene, sun: DirectionalLight, mover: Object3D): StaticShadow {
  mover.removeFromParent();
  let casters = 0;
  scene.traverse((object) => {
    casters += object instanceof Mesh && object.castShadow ? 1 : 0;
  });
  if (casters < WORTH_KEEPING) {
    scene.add(mover);
    return { redraw: () => undefined };
  }

  const { shadow } = sun;
  const shown = createShadowMap(shadow.mapSize.width, shadow.mapSize.height);
  const saved = createShadowMap(shadow.mapSize.width, shadow.mapSize.height);
  shadow.map = shown.target;
  // three 只在自己建貼圖的時候更新它。
  shadow.camera.updateProjectionMatrix();
  const { layers } = shadow.camera;

  const marker = new Mesh(new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(9), 3)), new MeshBasicMaterial());
  marker.name = 'staticShadowMarker';
  marker.castShadow = true;
  marker.frustumCulled = false;
  marker.layers.set(MOVING_LAYER);
  marker.onBeforeShadow = (renderer) => {
    renderer.initRenderTarget(saved.target);
    if (layers.isEnabled(0)) {
      renderer.copyTextureToTexture(shown.depth, saved.depth);
      layers.disable(0);
    } else {
      renderer.copyTextureToTexture(saved.depth, shown.depth);
    }
    // 拷貝會換掉正在畫的緩衝區：接回陰影貼圖，後面的車才畫得進去。
    renderer.setRenderTarget(shown.target);
  };

  mover.traverse((object) => {
    object.layers.enable(MOVING_LAYER);
  });
  scene.add(marker, mover);
  layers.enable(MOVING_LAYER);
  return {
    redraw() {
      layers.enable(0);
    },
  };
}
