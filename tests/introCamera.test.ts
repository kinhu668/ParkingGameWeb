// 開場的空拍鏡頭（introCamera.ts、introFlight.ts）：每一關的橫式與直式，第一眼就看得到車位、一路不穿過東西、
// 不會快到看不清楚，最後剛好停在遊戲鏡頭的位置。日本的關有自己的第一眼：先看整條街，再飛到車位前面停一下。斜坡的關，場景是照平地組的，所以先當成平地測，再另外測高度；
// 錯層的車庫，建築照真的高度做，直接測真的。
import { Mesh, Triangle, Vector3, type BufferGeometry, type Object3D } from 'three';
import { describe, expect, test } from 'vitest';
import { forward, right } from '../src/core/heading';
import { degToRad, ftToM, mToFt, radToDeg } from '../src/core/units';
import { LEVELS } from '../src/level/levelCatalog';
import type { LevelDefinition } from '../src/level/levelSchema';
import type { ParkingSpot } from '../src/level/parkingJudge';
import { PROTOTYPE_LEVEL } from '../src/level/prototypeLayout';
import { blockerTopM, collectCameraBlockers } from '../src/render/cameraBlockers';
import { createGameCamera } from '../src/render/gameCamera';
import { createIntroCamera, type IntroShot } from '../src/render/introCamera';
import { pointInBox, segmentHitsBox, type SightBox } from '../src/render/occlusionFade';
import { INTRO_FLIGHT_CONFIG, QUALITY_PRESETS } from '../src/render/renderConfig';
import { chaseFarFor } from '../src/render/siteCamera';
import { viewHeightAt } from '../src/render/terrainView';
import { sitePlanOf } from '../src/sites';
import type { Point3Ft } from '../src/sites/sitePlan';
import { PASSABLE_MESHES, blockedBetween, buildLevelWorld, fadingMeshes, roofMeshes, solidMeshes } from './levelWorld';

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

/** 一路上鏡頭離街上的電線最近多遠（英尺）；沒有電線的關是無限遠。 */
function nearestWireFt(world: Object3D, shots: readonly IntroShot[]): number {
  const wires = world.getObjectByName('streetFurniture:wires');
  if (!(wires instanceof Mesh)) {
    return Infinity;
  }
  const { geometry, matrixWorld } = wires as Mesh<BufferGeometry>;
  const corners = geometry.getAttribute('position');
  const order = geometry.getIndex();
  const corner = (index: number): Vector3 => new Vector3().fromBufferAttribute(corners, order?.getX(index) ?? index).applyMatrix4(matrixWorld);
  const faces = Array.from({ length: (order ?? corners).count / 3 }, (_, face) => new Triangle(corner(face * 3), corner(face * 3 + 1), corner(face * 3 + 2)));
  const nearest = new Vector3();
  return mToFt(Math.min(...shots.map(({ camera: { position } }) => Math.min(...faces.map((face) => face.closestPointToPoint(position, nearest).distanceTo(position))))));
}

/** 車位上的九個點（四個角、每邊的中點、正中央），貼近地面（車位在 groundM 高）；往裡面縮一點點，緊貼著牆的邊才不會算進牆裡。 */
function spotPoints({ x, z, headingRad, lengthM, widthM }: ParkingSpot, groundM: number): Vector3[] {
  const ahead = forward(headingRad);
  const side = right(headingRad);
  return [-0.49, 0, 0.49].flatMap((along) =>
    [-0.49, 0, 0.49].map(
      (across) =>
        new Vector3(
          x + ahead.x * along * lengthM + side.x * across * widthM,
          groundM + ftToM(0.6),
          z + ahead.z * along * lengthM + side.z * across * widthM,
        ),
    ),
  );
}

describe.each(LEVELS)('$id', (level) => {
  const { terrain, ...layout } = level.layout;
  const staged: LevelDefinition = terrain?.split === undefined ? { ...level, layout } : level;
  const firstLook = sitePlanOf(level)?.firstLook;
  /** 避讓是在平地上算的：把鏡頭放回平地。 */
  const onFlat = ({ x, y, z }: Vector3): Vector3 => new Vector3(x, y - (staged === level && terrain !== undefined ? viewHeightAt(terrain, x, z) : 0), z);

  describe.each(SCREENS)('$screen', (screen) => {
    const world = buildLevelWorld(staged, QUALITY_PRESETS[screen.quality]);
    const blockers = collectCameraBlockers(world);
    // 燈桿、樹、柱子與屋頂擋到時會變透明，可以穿過去。
    const [roofs, fading] = [roofMeshes(world), fadingMeshes(world)];
    const solid = solidMeshes(world).filter(
      (mesh) => !PASSABLE_MESHES.has(mesh.name) && !roofs.has(mesh) && !fading.has(mesh),
    );
    const stage = setUp(staged, blockers, screen);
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
    /** 看車位的那一幀：平常是第一幀；有自己第一眼的關，是飛到車位前面停的那一下（離開第一眼以後最慢的一幀）。 */
    const paused = steps.map(({ ftPerS }, index) => ({ ftPerS, shot: shots[index + 1] })).filter(({ shot }, index) => index * FRAME_S > INTRO_FLIGHT_CONFIG.holdSeconds + 0.5 && shot?.landed === 0);
    const spotShot = firstLook === undefined ? shots[0] : paused.reduce((slowest, step) => (step.ftPerS < slowest.ftPerS ? step : slowest), paused[0] ?? { ftPerS: Infinity, shot: undefined }).shot;

    if (firstLook !== undefined) {
      test('這一關自己的第一眼：從基地說的地方看出去，前面沒有東西擋著', () => {
        const [eye, lookAt] = [firstLook.eye, firstLook.lookAt].map(([x, y, z]: Point3Ft) => new Vector3(ftToM(x), ftToM(y), ftToM(z)));
        const camera = shots[0]?.camera ?? stage.arrival;
        expect(camera.position.distanceTo(eye ?? camera.up)).toBeLessThan(ftToM(0.1));
        const { x, y } = (lookAt ?? camera.up).clone().project(camera);
        expect(Math.hypot(x, y)).toBeLessThan(0.01);
        expect(blockedBetween(camera.position, lookAt ?? camera.up, solid)).toBeUndefined();
        // 長鏡頭的第一眼：直式的畫面不會比平常窄，飛到車位前面已經拉開。
        const { fovDeg: usualDeg, minWidthDeg } = INTRO_FLIGHT_CONFIG;
        const widthDeg = radToDeg(2 * Math.atan(Math.tan(degToRad(camera.fov / 2)) * camera.aspect));
        expect(widthDeg).toBeGreaterThan(minWidthDeg - 0.1);
        if (camera.aspect > 1) {
          expect(camera.fov).toBeCloseTo(firstLook.fovDeg ?? usualDeg, 1);
        }
        expect(spotShot?.camera.fov).toBeGreaterThanOrEqual(usualDeg);
      });
    }

    test('看車位的那一眼：標示在畫面中間，車位看得到、沒被擋住', () => {
      const { camera, spotScreen } = spotShot ?? {};
      expect(Math.abs(spotScreen?.x ?? 1)).toBeLessThan(0.05);
      expect(Math.abs(spotScreen?.y ?? 1)).toBeLessThan(0.3);
      const seen = spotPoints(layout.spot, staged.layout.terrain?.heightAt(layout.spot.x, layout.spot.z) ?? 0).filter((point) => {
        const { x, y } = point.clone().project(camera ?? stage.arrival);
        return (
          Math.abs(x) < 1 &&
          Math.abs(y) < 1 &&
          blockedBetween(camera?.position ?? point, point, solid) === undefined
        );
      });
      // 出口的框比直式的畫面寬：左右兩邊會在外面。
      expect(seen.length).toBeGreaterThanOrEqual(layout.goal === 'exit' ? 3 : 7);
      // 畫面下緣的中間是地面，不是廂型車、貨車的車頂。
      const eye = onFlat(camera?.position ?? stage.arrival.position);
      const low = onFlat(new Vector3(0, -0.8, 0.5).unproject(camera ?? stage.arrival)).sub(eye);
      const ground = eye.clone().addScaledVector(low, -eye.y / low.y);
      expect(blockers.filter((box) => mToFt(blockerTopM(box)) > 8 && segmentHitsBox(eye, ground, box))).toEqual([]);
    });

    test('標示只有看得到車位的時候才出現，不會貼在前面的樓房上', () => {
      const pin = new Vector3(layout.spot.x, INTRO_FLIGHT_CONFIG.pinHeightM, layout.spot.z);
      const tall = blockers.filter((box) => blockerTopM(box) > INTRO_FLIGHT_CONFIG.goAroundTopM);
      expect(
        shots.filter(({ camera, spotScreen }) => spotScreen !== null && tall.some((box) => segmentHitsBox(onFlat(camera.position), pin, box))),
      ).toEqual([]);
    });

    test('一路不穿過東西，不會太快，五秒上下就到（有自己第一眼的關多一秒）', () => {
      expect(steps.map(({ hit }) => hit).filter((hit) => hit !== undefined)).toEqual([]);
      expect(
        shots.filter(({ camera }) => blockers.some((box) => pointInBox(onFlat(camera.position), box, ftToM(0.5)))),
      ).toEqual([]);
      expect(Math.max(...steps.map(({ ftPerS }) => ftPerS))).toBeLessThan(125);
      expect(Math.max(...steps.map(({ degPerS }) => degPerS))).toBeLessThan(130);
      expect(shots.length * FRAME_S).toBeGreaterThan(3.5);
      expect(shots.length * FRAME_S).toBeLessThan(firstLook === undefined ? 6 : 7);
    });

    test('不從電線旁邊擦過去：近的電線會整條橫在畫面上', () => {
      expect(nearestWireFt(world, shots)).toBeGreaterThan(8);
    });

    test('最後停在遊戲鏡頭的位置，方向與視角也一樣', () => {
      const { camera, landed } = shots.at(-1) ?? {};
      expect(landed).toBeGreaterThan(0.98);
      expect(camera?.position.distanceTo(stage.arrival.position)).toBeLessThan(ftToM(0.1));
      expect(radToDeg(camera?.quaternion.angleTo(stage.arrival.quaternion) ?? NaN)).toBeLessThan(0.2);
      expect(camera?.fov).toBeCloseTo(stage.arrival.fov, 1);
    });

    if (terrain !== undefined && staged !== level) {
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
