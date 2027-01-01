// 標題畫面的鏡頭：每一關、每一種螢幕、左右擺動的一整趟，車都整台在畫面裡、不在按鈕那一側，鏡頭不在東西裡面，也沒有東西擋住車。
import { Vector3, type PerspectiveCamera } from 'three';
import { describe, expect, test } from 'vitest';
import { forward, right } from '../src/core/heading';
import { ftToM } from '../src/core/units';
import { LEVELS } from '../src/level/levelCatalog';
import { clearFraction, collectCameraBlockers } from '../src/render/cameraBlockers';
import { pointInBox } from '../src/render/occlusionFade';
import { QUALITY_PRESETS } from '../src/render/renderConfig';
import { DEFAULT_TITLE_SHOT, createTitleCamera } from '../src/render/titleCamera';
import { viewHeightAt } from '../src/render/terrainView';
import { sitePlanOf } from '../src/sites';
import { carOf } from '../src/vehicle/playerCars';
import { PASSABLE_MESHES, blockedBetween, buildLevelWorld, solidMeshes } from './levelWorld';

/** 左右擺一趟 40 秒：中間、最左、最右與它們之間。 */
const SWAY_TIMES_S = [0, 5, 10, 25, 30];
const TITLE_LEVELS = LEVELS.filter(({ world }) => world > 0);

describe.each(TITLE_LEVELS)('$id', (level) => {
  const { startState, terrain } = level.layout;
  const shot = sitePlanOf(level)?.titleShot ?? DEFAULT_TITLE_SHOT;
  const cameraAt = (seconds: number, aspect: number): PerspectiveCamera =>
    createTitleCamera(level.layout, shot, 0.2, 1000, false).advance(seconds, aspect);

  test.each([['橫式', 16 / 9], ['平板橫式', 4 / 3], ['手機橫式', 844 / 390], ['手機直式', 390 / 844]] as const)('%s：整台車在畫面裡，不在按鈕那一側', (_, aspect) => {
    const { lengthM, widthM, heightM } = carOf(startState);
    const ahead = forward(startState.headingRad);
    const side = right(startState.headingRad);
    for (const seconds of SWAY_TIMES_S) {
      const camera = cameraAt(seconds, aspect);
      for (const along of [-0.5, 0.5]) {
        for (const across of [-0.5, 0.5]) {
          for (const up of [0, heightM]) {
            const x = startState.x + ahead.x * along * lengthM + side.x * across * widthM;
            const z = startState.z + ahead.z * along * lengthM + side.z * across * widthM;
            const corner = new Vector3(x, up + (terrain === undefined ? 0 : viewHeightAt(terrain, x, z)), z).project(camera);
            expect(corner.x).toBeLessThan(0.99);
            expect(corner.x).toBeGreaterThan(aspect > 1 ? -0.35 : -0.95);
            expect(corner.y).toBeLessThan(aspect > 1 ? 0.7 : 0.45);
            expect(corner.y).toBeGreaterThan(aspect > 1 ? -0.95 : -0.42);
          }
        }
      }
    }
  });

  test('鏡頭不在東西裡面，也沒有東西擋住車', () => {
    const world = buildLevelWorld(level, QUALITY_PRESETS.high);
    const blockers = collectCameraBlockers(world);
    const solid = solidMeshes(world).filter(({ name }) => !PASSABLE_MESHES.has(name));
    for (const seconds of SWAY_TIMES_S) {
      const { x, y, z } = cameraAt(seconds, 16 / 9).position;
      const eye = new Vector3(x, y - (terrain === undefined ? 0 : viewHeightAt(terrain, x, z)), z);
      expect(blockers.filter((box) => pointInBox(eye, box, ftToM(0.7))).map(({ center }) => center), `第 ${seconds} 秒`).toEqual([]);
      for (const height of [0.5, 1.1]) {
        const car = new Vector3(startState.x, height, startState.z);
        expect(clearFraction(car, eye, blockers, 0.1), `第 ${seconds} 秒`).toBe(1);
        expect(blockedBetween(eye, car, solid), `第 ${seconds} 秒`).toBeUndefined();
      }
    }
  });
});
