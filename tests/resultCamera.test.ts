// 有基地資料的關自己的兩個鏡頭。過關鏡頭：停妥才動、慢慢移過去（在車的另一邊就直接切），到位時車在說好的位置、
// 整台在畫面裡，沒有東西擋在中間；重來立刻回到遊戲鏡頭。遠距離跟車：開場低、靠近車位時升到一般的高度。
import { MathUtils, PerspectiveCamera, Quaternion, Vector3 } from 'three';
import { describe, expect, test } from 'vitest';
import { forward, right } from '../src/core/heading';
import { ftToM } from '../src/core/units';
import { LOCK_PLATE } from '../src/effects/lockPlate';
import { LEVELS } from '../src/level/levelCatalog';
import type { ParkingSpot } from '../src/level/parkingJudge';
import { clearFraction, collectCameraBlockers } from '../src/render/cameraBlockers';
import { createGameCamera } from '../src/render/gameCamera';
import { createOcclusionFade, pointInBox } from '../src/render/occlusionFade';
import { QUALITY_LEVELS } from '../src/render/quality';
import { GAME_CAMERA_CONFIG, QUALITY_PRESETS } from '../src/render/renderConfig';
import { FIRST_SECONDS, createResultCamera, type ResultShot } from '../src/render/resultCamera';
import { chaseFarFor } from '../src/render/siteCamera';
import { carOf } from '../src/vehicle/playerCars';
import { buildLevelWorld, decksOf } from './levelWorld';
import { SITE_LEVELS } from './siteLevels';

/** 跟過關鏡頭在車的同一邊、比較遠也比較高的遊戲鏡頭。 */
function gameCamera(aspect: number, spot: ParkingSpot, { eyeFt }: ResultShot): PerspectiveCamera {
  const camera = new PerspectiveCamera(42, aspect, 0.5, 400);
  const [x, , z] = eyeFt.map(ftToM) as [number, number, number];
  camera.position.set(spot.x + (x - spot.x) * 1.5, 7, spot.z + (z - spot.z) * 1.5);
  camera.lookAt(spot.x, 1, spot.z);
  return camera;
}

test('沒有基地資料的關：遠距離跟車不變', () => {
  expect(LEVELS.filter((level) => chaseFarFor(level) !== undefined).map(({ id }) => id)).toEqual(SITE_LEVELS.map(({ id }) => id));
});

describe.each(SITE_LEVELS)('$id', ({ level, plan }) => {
  const { spot } = level.layout;
  const shot = plan.resultShot;

  test(plan.japan === undefined ? '遠距離跟車：起點是低的擺位，往車位開時一路升高，到車位就是一般的那一種' : '遠距離跟車：在日本全程都是低的擺位，一直看得到遠方', () => {
    const rigAt = chaseFarFor(level);
    const { startState } = level.layout;
    if (plan.japan !== undefined) {
      expect(rigAt?.(startState)).toMatchObject({ heightM: ftToM(13), lookAtHeightM: ftToM(6) });
      expect(rigAt?.(spot)).toEqual(rigAt?.(startState));
      return;
    }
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
      expect(height - (heights[index] ?? NaN)).toBeLessThan(ftToM(1.1));
    });
    expect(rigAt?.(spot)).toEqual(GAME_CAMERA_CONFIG.chaseFar);
  });

  test('還沒停妥、剛重來：就是遊戲鏡頭那一台，而且沒有被動過', () => {
    const game = gameCamera(16 / 9, spot, shot);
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
    const game = gameCamera(16 / 9, spot, shot);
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

  test.each([[90, '慢慢移'], [130, '慢慢移'], [140, '直接切'], [180, '直接切']] as const)('視線要轉 %d°：%s過去', (turnDeg, how) => {
    const goal = createResultCamera(shot).update(gameCamera(16 / 9, spot, shot), true, spot, 1 / 60, true).clone();
    const game = goal.clone();
    game.position.y += 3;
    game.quaternion.multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), MathUtils.degToRad(turnDeg)));
    const first = createResultCamera(shot).update(game, true, spot, 1 / 60, false);
    const from = how === '直接切' ? goal : game;
    expect(first.position.distanceTo(from.position)).toBeLessThan(0.01);
    expect(first.quaternion.angleTo(from.quaternion)).toBeLessThan(0.01);
  });

  test.each([0, 180])('車頭轉 %d° 停，從跟車鏡頭移過去：一路上畫面都不歪', (turnDeg) => {
    const decks = decksOf(level);
    const blockers = collectCameraBlockers(buildLevelWorld(level, QUALITY_PRESETS.low));
    const pose = { ...level.layout.startState, x: spot.x, z: spot.z, headingRad: spot.headingRad + MathUtils.degToRad(turnDeg) };
    for (const view of ['chase_near', 'chase_far'] as const) {
      const game = createGameCamera(view, pose, blockers, decks, chaseFarFor(level));
      game.camera.aspect = 16 / 9;
      game.snapTo(pose);
      const result = createResultCamera(shot, level.layout.terrain);
      for (let frame = 0; frame < 100; frame += 1) {
        const { quaternion } = result.update(game.camera, true, spot, 1 / 60, false);
        // 鏡頭的右邊有多不水平。擺位本身把車轉到畫面旁邊，歪 5° 上下。
        expect(Math.abs(MathUtils.radToDeg(Math.asin(new Vector3(1, 0, 0).applyQuaternion(quaternion).y)))).toBeLessThan(12);
      }
    }
  });

  describe.each([
    ['橫式', 16 / 9, shot.landscape],
    ['寬螢幕 21:9', 21 / 9, shot.landscape],
    ['平板橫式 4:3', 4 / 3, shot.landscape],
    ['手機橫式', 844 / 390, shot.landscape],
    ['手機直式', 390 / 844, shot.portrait],
  ])('%s', (_, aspect, framing) => {
    test.each([0, 180])('車頭轉 %d° 停：車在說好的位置，整台在畫面裡、不在面板那一側', (turnDeg) => {
      const { terrain, startState } = level.layout;
      const { lengthM, widthM, heightM } = carOf(startState);
      const ground = (x: number, z: number): number => terrain?.heightAt(x, z) ?? 0;
      const camera = createResultCamera(shot, terrain).update(gameCamera(aspect, spot, shot), true, spot, 1, true);
      camera.updateMatrixWorld(true);
      const middle = new Vector3(spot.x, 0.7 + ground(spot.x, spot.z), spot.z).project(camera);
      expect(middle.x).toBeCloseTo(framing.carX, 1);
      expect(middle.y).toBeCloseTo(framing.carY, 1);
      const heading = spot.headingRad + (turnDeg * Math.PI) / 180;
      const ahead = forward(heading);
      const side = right(heading);
      for (const along of [-0.5, 0.5]) {
        for (const across of [-0.5, 0.5]) {
          for (const y of [0, heightM]) {
            const x = spot.x + ahead.x * along * lengthM + side.x * across * widthM;
            const z = spot.z + ahead.z * along * lengthM + side.z * across * widthM;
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

const FIRST_LOOKS = SITE_LEVELS.flatMap(({ level, plan }) => (plan.parkedLook === undefined ? [] : [{ id: level.id, level, shot: plan.resultShot, look: plan.parkedLook }]));

describe.each(FIRST_LOOKS)('$id：停妥先看鎖板升起來', ({ level, shot, look }) => {
  const { spot } = level.layout;
  const world = buildLevelWorld(level, QUALITY_PRESETS.high);
  const plate = world.getObjectByName(LOCK_PLATE)?.getWorldPosition(new Vector3()) ?? new Vector3(NaN);
  const eye = new Vector3(...look.eyeFt.map(ftToM));

  test('看完直接切到過關的畫面；重來之後再停，又從頭看一次', () => {
    const game = gameCamera(16 / 9, spot, shot);
    const result = createResultCamera(shot, undefined, look);
    for (let again = 0; again < 2; again += 1) {
      expect(result.update(game, true, spot, FIRST_SECONDS - 0.1, false).position.distanceTo(eye)).toBeLessThan(1e-9);
      expect(result.update(game, true, spot, 0.2, false).position.distanceTo(eye)).toBeLessThan(1e-9);
      const after = result.update(game, true, spot, 0.1, false);
      expect(after.position.distanceTo(new Vector3(...shot.eyeFt.map(ftToM)))).toBeLessThan(1e-9);
      expect(result.update(game, false, spot, 0.1, false)).toBe(game);
    }
  });

  test.each([['橫式', 16 / 9], ['寬螢幕 21:9', 21 / 9], ['平板橫式 4:3', 4 / 3], ['手機橫式', 844 / 390], ['手機直式', 390 / 844]])('%s：鎖板在畫面裡，沒有被面板蓋住', (_, aspect) => {
    const camera = createResultCamera(shot, undefined, look).update(gameCamera(aspect, spot, shot), true, spot, 0.1, false);
    camera.updateMatrixWorld(true);
    const at = plate.clone().project(camera);
    expect(at.z).toBeLessThan(1);
    expect(Math.abs(at.x)).toBeLessThan(0.6);
    expect(at.x).toBeGreaterThan(aspect > 1 ? -0.3 : -0.6);
    expect(at.y).toBeGreaterThan(aspect > 1 ? -0.8 : -0.1);
    expect(at.y).toBeLessThan(0.8);
  });

  test('鏡頭不在東西裡面，和鎖板之間也沒有東西', () => {
    const blockers = collectCameraBlockers(world);
    expect(blockers.some((box) => pointInBox(eye, box, ftToM(1)))).toBe(false);
    expect(clearFraction({ x: plate.x, y: ftToM(0.3), z: plate.z }, eye, blockers, 0.1)).toBe(1);
  });
});
