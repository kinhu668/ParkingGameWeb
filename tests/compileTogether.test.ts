// 等著色器編譯的空檔做的事（render/compileTogether.ts）。
import { PerspectiveCamera, Scene, type WebGLRenderer } from 'three';
import { expect, it } from 'vitest';
import { compileTogether, doWhileCompiling } from '../src/render/compileTogether';

it('編譯送出去之後才做，只做一次；別的場景沒有事', () => {
  const done: string[] = [];
  const renderer = {
    getRenderTarget: () => null,
    setRenderTarget: () => undefined,
    compile: () => done.push('compile'),
    getContext: () => ({ flush: () => done.push('flush') }),
  } as unknown as WebGLRenderer;
  const [scene, other] = [new Scene(), new Scene()];
  doWhileCompiling(scene, () => done.push('chore'));
  for (const each of [other, scene, scene]) {
    compileTogether(renderer, each, new PerspectiveCamera(), null);
  }
  expect(done).toEqual(['compile', 'compile', 'flush', 'chore', 'compile']);
});
