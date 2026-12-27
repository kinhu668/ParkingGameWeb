// 有基地資料的關自己的兩個鏡頭。過關鏡頭：停妥才動、慢慢移過去，到位時車在說好的位置、整台在畫面裡，
// 沒有東西擋在中間；重來立刻回到遊戲鏡頭。遠距離跟車：開場低、靠近車位時升到一般的高度。
import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, test } from 'vitest';
import { forward, right } from '../src/core/heading';
import { ftToM } from '../src/core/units';
import { LEVELS } from '../src/level/levelCatalog';
import type { ParkingSpot } from '../src/level/parkingJudge';
import { clearFraction, collectCameraBlockers } from '../src/render/cameraBlockers';
import { createOcclusionFade, pointInBox } from '../src/render/occlusionFade';
import { QUALITY_LEVELS } from '../src/render/quality';
import { GAME_CAMERA_CONFIG, QUALITY_PRESETS } from '../src/render/renderConfig';
import { createResultCamera } from '../src/render/resultCamera';
import { chaseFarFor } from '../src/render/siteCamera';
import { VEHICLE_CONFIG_SI } from '../src/vehicle/vehicleConfig';
import { buildLevelWorld } from './levelWorld';
import { SITE_LEVELS } from './siteLevels';

function gameCamera(aspect: number, spot: ParkingSpot): PerspectiveCamera {
  const camera = new PerspectiveCamera(42, aspect, 0.5, 400);
  camera.position.set(0, 4, 10);
  camera.lookAt(spot.x, 1, spot.z);
  return camera;
}

test('沒有基地資料的關：遠距離跟車不變', () => {
  expect(LEVELS.filter((level) => chaseFarFor(level) !== undefined).map(({ id }) => id)).toEqual(SITE_LEVELS.map(({ id }) => id));
});

describe.each(SITE_LEVELS)('$id', ({ level, plan }) => {
  const { spot } = level.layout;
  const shot = plan.resultShot;

  test('遠距離跟車：起點是低的擺位，往車位開時一路升高，到車位就是一般的那一種', () => {
    const rigAt = chaseFarFor(level);
    const { startState } = level.layout;
    // 每 1.7 ft 看一次。
    const steps = Math.round(Math.hypot(spot.x - startState.x, spot.z - startState.z) / ftToM(1.7));
    const heights = Array.from({ length: steps + 1 }, (_, step) => {
      const along = step / steps;
      const x = startState.x + (spot.x - startState.x) * along;
      return rigAt?.({ x, z: startState.z + (spot.z - startState.z) * along }).heightM ?? NaN;
    });
    expect(heights[0]).toBeCloseTo(ftToM(14.5), 6);
    heights.slice(1).forEach((height, index) => {
      expect(height).toBeGreaterThanOrEqual(heights[index] ?? NaN);
      expect(height - (heights[index] ?? NaN)).toBeLessThan(ftToM(1.05));
    });
    expect(rigAt?.(spot)).toEqual(GAME_CAMERA_CONFIG.chaseFar);
  });

  test('還沒停妥、剛重來：就是遊戲鏡頭那一台，而且沒有被動過', () => {
    const game = gameCamera(16 / 9, spot);
    const before = game.clone();
    const result = createResultCamera(shot);
    expect(result.update(game, false, spot, 1, false)).toBe(game);
    expect(result.update(game, true, spot, 0.5, false)).not.toBe(game);
    expect(result.update(game, false, spot, 0.5, false)).toBe(game);
    expect(game.position).toEqual(before.position);
    expect(game.quaternion.toArray()).toEqual(before.quaternion.toArray());
    expect(game.fov).toBe(before.fov);
  });

  test('慢慢移過去：一開始離遊戲鏡頭很近，每一幀都不跳；減少動態效果、鏡頭本來在車上時直接到位', () => {
    const game = gameCamera(16 / 9, spot);
    const goal = createResultCamera(shot).update(game, true, spot, 1 / 60, true).position.clone();
    expect(goal.distanceTo(new Vector3(...shot.eyeFt.map(ftToM)))).toBeLessThan(1e-9);
    const result = createResultCamera(shot);
    let last = game.position.clone();
    const whole = last.distanceTo(goal);
    for (let frame = 0; frame < 120; frame += 1) {
      const now = result.update(game, true, spot, 1 / 60, false).position.clone();
      expect(now.distanceTo(last)).toBeLessThan(whole * 0.03);
      last = now;
    }
    expect(last.distanceTo(goal)).toBeLessThan(1e-9);
  });

  describe.each([
    ['橫式', 16 / 9, shot.landscape],
    ['寬螢幕 21:9', 21 / 9, shot.landscape],
    ['平板橫式 4:3', 4 / 3, shot.landscape],
    ['手機橫式', 844 / 390, shot.landscape],
    ['手機直式', 390 / 844, shot.portrait],
  ])('%s', (_, aspect, framing) => {
    test.each([0, 180])('車頭轉 %d° 停：車在說好的位置，整台在畫面裡、不在面板那一側', (turnDeg) => {
      const { terrain } = level.layout;
      const ground = (x: number, z: number): number => terrain?.heightAt(x, z) ?? 0;
      const camera = createResultCamera(shot, terrain).update(gameCamera(aspect, spot), true, spot, 1, true);
      camera.updateMatrixWorld(true);
      const middle = new Vector3(spot.x, 0.7 + ground(spot.x, spot.z), spot.z).project(camera);
      expect(middle.x).toBeCloseTo(framing.carX, 1);
      expect(middle.y).toBeCloseTo(framing.carY, 1);
      const heading = spot.headingRad + (turnDeg * Math.PI) / 180;
      const ahead = forward(heading);
      const side = right(heading);
      for (const along of [-0.5, 0.5]) {
        for (const across of [-0.5, 0.5]) {
          for (const y of [0, VEHICLE_CONFIG_SI.heightM]) {
            const x = spot.x + ahead.x * along * VEHICLE_CONFIG_SI.lengthM + side.x * across * VEHICLE_CONFIG_SI.widthM;
            const z = spot.z + ahead.z * along * VEHICLE_CONFIG_SI.lengthM + side.z * across * VEHICLE_CONFIG_SI.widthM;
            const corner = new Vector3(x, y + ground(x, z), z).project(camera);
            expect(Math.abs(corner.y)).toBeLessThan(0.95);
            expect(corner.x).toBeLessThan(0.95);
            // 橫式的面板在左邊三成、直式的在下面。
            if (aspect > 1) {
              expect(corner.x).toBeGreaterThan(-0.4);
            } else {
              expect(corner.x).toBeGreaterThan(-0.95);
              expect(corner.y).toBeGreaterThan(-0.05);
            }
          }
        }
      }
    });
  });

  test.each(QUALITY_LEVELS)('%s：鏡頭不在實心的東西裡，看得到停好的車，前面沒有東西要變半透明', (quality) => {
    const world = buildLevelWorld(level, QUALITY_PRESETS[quality]);
    const blockers = collectCameraBlockers(world);
    const [x, y, z] = shot.eyeFt.map(ftToM) as [number, number, number];
    const eye = new Vector3(x, y, z);
    expect(blockers.some((box) => pointInBox(eye, box, ftToM(1)))).toBe(false);
    for (const height of [0.4, 1.2]) {
      expect(clearFraction({ x: spot.x, y: height, z: spot.z }, eye, blockers, 0.1)).toBe(1);
    }
    const fade = createOcclusionFade(world);
    for (const headingRad of [spot.headingRad, spot.headingRad + Math.PI]) {
      fade.update(eye, { ...level.layout.startState, x: spot.x, z: spot.z, headingRad }, true, 1);
      expect(fade.fadedCount()).toBe(0);
    }
  });
});
