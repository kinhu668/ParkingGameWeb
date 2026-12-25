// 靜物的影子只畫一次、存起來，之後每一幀拷回來再補畫會動的車。
import { DirectionalLight, Group, Mesh, Scene, type DepthTexture, type WebGLRenderer } from 'three';
import { expect, test } from 'vitest';
import { keepStaticShadow } from '../src/render/staticShadow';

/** 照 three 畫陰影貼圖的順序走一遍場景；回傳畫了哪些東西、拷了哪一張到哪一張。 */
function drawShadow(scene: Scene, sun: DirectionalLight): { drawn: string[]; copied: [DepthTexture, DepthTexture][]; bound: unknown } {
  const drawn: string[] = [];
  const copied: [DepthTexture, DepthTexture][] = [];
  let bound: unknown = sun.shadow.map;
  const renderer = {
    initRenderTarget: () => undefined,
    copyTextureToTexture: (from: DepthTexture, to: DepthTexture) => {
      copied.push([from, to]);
      bound = null;
    },
    setRenderTarget: (target: unknown) => {
      bound = target;
    },
  } as unknown as WebGLRenderer;
  const { layers } = sun.shadow.camera;
  scene.traverse((object) => {
    if (object instanceof Mesh && object.castShadow && object.layers.test(layers)) {
      // 其他的引數用不到。
      (object.onBeforeShadow as (renderer: WebGLRenderer) => void)(renderer);
      drawn.push(object.name);
    }
  });
  return { drawn, copied, bound };
}

function setup(walls: number): { scene: Scene; sun: DirectionalLight; redraw: () => void } {
  const caster = (name: string): Mesh => {
    const mesh = new Mesh();
    mesh.name = name;
    mesh.castShadow = true;
    return mesh;
  };
  const sun = new DirectionalLight();
  // 車先放進場景：呼叫之後它要排到靜物與記號的後面。
  const car = new Group().add(caster('body'), new Group().add(caster('wheel')));
  const scene = new Scene().add(sun, car, caster('tree'), ...Array.from({ length: walls }, () => caster('wall')));
  const { redraw } = keepStaticShadow(scene, sun, car);
  return { scene, sun, redraw };
}

test('第一幀全部都畫，在畫車之前把靜物存起來；之後拷回來、只補畫車', () => {
  const { scene, sun } = setup(20);
  const first = drawShadow(scene, sun);
  expect(first.drawn).toEqual(['tree', ...Array<string>(20).fill('wall'), 'staticShadowMarker', 'body', 'wheel']);
  const [shown, saved] = first.copied[0] ?? [];
  expect(shown).toBe(sun.shadow.map?.depthTexture);

  for (let frame = 0; frame < 3; frame += 1) {
    const next = drawShadow(scene, sun);
    expect(next.drawn).toEqual(['staticShadowMarker', 'body', 'wheel']);
    expect(next.copied).toEqual([[saved, shown]]);
    // 車要畫進陰影貼圖，不是拷貝之後留下的空緩衝區。
    expect(next.bound).toBe(sun.shadow.map);
  }
});

test('靜物動了就整張重畫一次，存下新的', () => {
  const { scene, sun, redraw } = setup(20);
  drawShadow(scene, sun);
  drawShadow(scene, sun);
  redraw();
  const again = drawShadow(scene, sun);
  expect(again.drawn).toContain('tree');
  expect(again.copied[0]?.[0]).toBe(sun.shadow.map?.depthTexture);
  expect(drawShadow(scene, sun).drawn).not.toContain('tree');
});

test('靜物很少的關照舊每一幀全部重畫', () => {
  const { scene, sun, redraw } = setup(3);
  for (let frame = 0; frame < 2; frame += 1) {
    const { drawn, copied } = drawShadow(scene, sun);
    expect(drawn).toEqual(['tree', 'wall', 'wall', 'wall', 'body', 'wheel']);
    expect(copied).toEqual([]);
    redraw();
  }
});
