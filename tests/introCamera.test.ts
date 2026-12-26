// 開場的空拍鏡頭（introCamera.ts、introFlight.ts）：每一關的橫式與直式，第一眼就看得到車位、一路不穿過東西、
// 不會快到看不清楚，最後剛好停在遊戲鏡頭的位置。場景是照平地組的，所以先當成平地測，坡道的關再另外測高度。
import { Vector3 } from 'three';
import { describe, expect, test } from 'vitest';
import { forward, right } from '../src/core/heading';
import { ftToM, mToFt, radToDeg } from '../src/core/units';
import { LEVELS } from '../src/level/levelCatalog';
import type { LevelDefinition } from '../src/level/levelSchema';
import type { ParkingSpot } from '../src/level/parkingJudge';
import { PROTOTYPE_LEVEL } from '../src/level/prototypeLayout';
import { collectCameraBlockers } from '../src/render/cameraBlockers';
import { createGameCamera } from '../src/render/gameCamera';
import { createIntroCamera, type IntroShot } from '../src/render/introCamera';
import { pointInBox, type SightBox } from '../src/render/occlusionFade';
import { INTRO_FLIGHT_CONFIG, QUALITY_PRESETS } from '../src/render/renderConfig';
import { chaseFarFor } from '../src/render/siteCamera';
import { viewHeightAt } from '../src/render/terrainView';
import { PASSABLE_MESHES, blockedBetween, buildLevelWorld, roofMeshes, solidMeshes } from './levelWorld';

/** 桌面與直拿的手機，各用它們平常的畫質；平常用近距離跟車的人，飛行的終點不同。 */
const SCREENS = [
  { screen: '橫式 16:9', aspect: 16 / 9, quality: 'high', view: 'chase_far' },
  { screen: '直式 412×892', aspect: 412 / 892, quality: 'medium', view: 'chase_far' },
  { screen: '橫式 16:9、近距離跟車', aspect: 16 / 9, quality: 'medium', view: 'chase_near' },
] as const;

const FRAME_S = 1 / 20;

/** 車在起點、遊戲鏡頭就位之後。 */
function setUp(
  level: LevelDefinition,
  blockers: readonly SightBox[],
  { aspect, view }: (typeof SCREENS)[number],
  still = false,
) {
  const { startState, terrain } = level.layout;
  const game = createGameCamera(view, startState, blockers, terrain, chaseFarFor(level));
  game.camera.aspect = aspect;
  game.snapTo(startState);
  return { arrival: game.camera, intro: createIntroCamera(level, game.camera, blockers, still) };
}

/** 從頭播到完的每一幀。 */
function film({ intro }: ReturnType<typeof setUp>): IntroShot[] {
  const shots: IntroShot[] = [];
  for (let shot = intro.advance(0); shot !== null; shot = intro.advance(FRAME_S)) {
    shots.push({ ...shot, camera: shot.camera.clone() });
  }
  return shots;
}

/** 車位上的九個點（四個角、每邊的中點、正中央），貼近地面。 */
function spotPoints({ x, z, headingRad, lengthM, widthM }: ParkingSpot): Vector3[] {
  const ahead = forward(headingRad);
  const side = right(headingRad);
  return [-0.5, 0, 0.5].flatMap((along) =>
    [-0.5, 0, 0.5].map(
      (across) =>
        new Vector3(
          x + ahead.x * along * lengthM + side.x * across * widthM,
          ftToM(0.6),
          z + ahead.z * along * lengthM + side.z * across * widthM,
        ),
    ),
  );
}

describe.each(LEVELS)('$id', (level) => {
  const { terrain, ...layout } = level.layout;
  const flat: LevelDefinition = { ...level, layout };

  describe.each(SCREENS)('$screen', (screen) => {
    const world = buildLevelWorld(flat, QUALITY_PRESETS[screen.quality]);
    const blockers = collectCameraBlockers(world);
    // 燈桿、樹與屋頂擋到時會變透明，可以穿過去。
    const roofs = roofMeshes(world);
    const solid = solidMeshes(world).filter(
      (mesh) => !PASSABLE_MESHES.has(mesh.name) && !roofs.has(mesh),
    );
    const stage = setUp(flat, blockers, screen);
    const shots = film(stage);
    const steps = shots.slice(1).map((shot, index) => {
      const { camera } = shots[index] ?? shot;
      const movedM = shot.camera.position.distanceTo(camera.position);
      return {
        hit: movedM < 1e-3 ? undefined : blockedBetween(camera.position, shot.camera.position, solid),
        ftPerS: mToFt(movedM) / FRAME_S,
        degPerS: radToDeg(shot.camera.quaternion.angleTo(camera.quaternion)) / FRAME_S,
      };
    });

    test('第一眼：標示在畫面中間，車位看得到、沒被擋住', () => {
      const { camera, spotScreen } = shots[0] ?? {};
      expect(Math.abs(spotScreen?.x ?? 1)).toBeLessThan(0.05);
      expect(Math.abs(spotScreen?.y ?? 1)).toBeLessThan(0.3);
      const seen = spotPoints(layout.spot).filter((point) => {
        const { x, y } = point.clone().project(camera ?? stage.arrival);
        return (
          Math.abs(x) < 1 &&
          Math.abs(y) < 1 &&
          blockedBetween(camera?.position ?? point, point, solid) === undefined
        );
      });
      // 出口的框比直式的畫面寬：左右兩邊會在外面。
      expect(seen.length).toBeGreaterThanOrEqual(layout.goal === 'exit' ? 3 : 7);
    });

    test('一路不穿過東西，不會太快，五秒上下就到', () => {
      expect(steps.map(({ hit }) => hit).filter((hit) => hit !== undefined)).toEqual([]);
      expect(
        shots.filter(({ camera }) => blockers.some((box) => pointInBox(camera.position, box, ftToM(0.5)))),
      ).toEqual([]);
      expect(Math.max(...steps.map(({ ftPerS }) => ftPerS))).toBeLessThan(125);
      expect(Math.max(...steps.map(({ degPerS }) => degPerS))).toBeLessThan(130);
      expect(shots.length * FRAME_S).toBeGreaterThan(3.5);
      expect(shots.length * FRAME_S).toBeLessThan(6);
    });

    test('最後停在遊戲鏡頭的位置，方向與視角也一樣', () => {
      const { camera, landed } = shots.at(-1) ?? {};
      expect(landed).toBeGreaterThan(0.98);
      expect(camera?.position.distanceTo(stage.arrival.position)).toBeLessThan(ftToM(0.1));
      expect(radToDeg(camera?.quaternion.angleTo(stage.arrival.quaternion) ?? NaN)).toBeLessThan(0.2);
      expect(camera?.fov).toBeCloseTo(stage.arrival.fov, 1);
    });

    if (terrain !== undefined) {
      test('坡道：離地的高度與平地一樣，最後也停在遊戲鏡頭的位置', () => {
        const slope = setUp(level, blockers, screen);
        const onSlope = film(slope);
        expect(onSlope).toHaveLength(shots.length);
        onSlope
          .filter(({ landed }) => landed === 0)
          .forEach(({ camera: { position } }, index) => {
            const flatEye = shots[index]?.camera.position;
            expect(position.x).toBeCloseTo(flatEye?.x ?? NaN, 6);
            expect(position.z).toBeCloseTo(flatEye?.z ?? NaN, 6);
            expect(position.y - viewHeightAt(terrain, position.x, position.z)).toBeCloseTo(flatEye?.y ?? NaN, 6);
          });
        expect(
          onSlope.at(-1)?.camera.position.distanceTo(slope.arrival.position),
        ).toBeLessThan(ftToM(0.1));
      });
    }
  });
});

describe('時間', () => {
  test('減少動態效果：不飛，停在車位前面，兩秒就結束', () => {
    const shots = film(setUp(PROTOTYPE_LEVEL, [], SCREENS[0], true));
    expect(shots.length * FRAME_S).toBeCloseTo(INTRO_FLIGHT_CONFIG.stillSeconds, 1);
    expect(shots.filter(({ camera }) => !camera.position.equals(shots[0]?.camera.position ?? new Vector3()))).toEqual([]);
    expect(shots.every(({ landed }) => landed === 0)).toBe(true);
  });

  test('載入後那一幀卡很久：開頭也不會被跳過去', () => {
    const { intro } = setUp(PROTOTYPE_LEVEL, [], SCREENS[0]);
    const start = intro.advance(0)?.camera.position.clone();
    expect(intro.advance(5)?.camera.position).toEqual(start);
  });
});
