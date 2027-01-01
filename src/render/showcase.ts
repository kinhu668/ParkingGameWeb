// `?show=<id>`：只展示一個物件。固定燈光、固定 3/4 視角、深色展示台，沒有玩法與 HUD。
// 之後新增模型、材質或道具時，在 SHOWCASE_OBJECTS 登錄一筆就能單獨檢視。
import {
  Box3,
  BoxGeometry,
  CircleGeometry,
  Color,
  Mesh,
  MeshStandardMaterial,
  Scene,
  Sphere,
  SphereGeometry,
  Group,
  Vector3,
  type Object3D,
} from 'three';
import { forward } from '../core/heading';
import { t } from '../core/i18n';
import { degToRad } from '../core/units';
import type { ShowAngles } from '../core/urlParams';
import { createVehicleBeacons } from '../effects/vehicleBeacons';
import { NO_ALARMS } from '../level/alarm';
import { parkingSpotFromFt } from '../level/parkingJudge';
import { PROTOTYPE_LAYOUT_FT } from '../level/prototypeLayout';
import { prepareSurfaceLibrary, surfaceChecksum } from '../materials/surfaceLibrary';
import { createSurfaceMaterial } from '../materials/surfaceMaterial';
import { SURFACE_IDS, type SurfaceId } from '../materials/surfaces';
import { DRAWN_OBSTACLE_TYPES, createObstacleShowcase } from '../props/obstacleMeshes';
import { createParkedCars } from '../props/parkedCars';
import { SITE_BUILDING_IDS, createSiteBuilding } from '../props/siteBuildings';
import { FURNITURE_KINDS, createStreetFurniture } from '../props/streetFurniture';
import { createSpotMarkings } from '../props/spotMarkings';
import { showChoicesNotice } from '../ui/notice';
import { createCarMesh } from '../vehicle/carMesh';
import { CAR_MODEL_IDS } from '../vehicle/carModels';
import { PLAYER_CARS, PLAYER_CAR_IDS } from '../vehicle/playerCars';
import { DRAW_ORDER } from './drawOrder';
import { createCamera } from './followCamera';
import { usesHdrChain, type VehicleDetail } from './quality';
import { SHOWCASE_CONFIG } from './renderConfig';
import type { RenderContext } from './renderContext';
import { addLights, addSkyEnvironment } from './scene';

/** 一種表面的樣本：一塊方塊（看三面投影在平面上的樣子）＋旁邊一顆球（看曲面上的反光）。 */
function createSurfaceSample(id: SurfaceId): Group {
  const sample = new Group();
  const sizeM = 1.4;
  const material = createSurfaceMaterial(id, {
    overlays: { dirt: 0.5, streaks: 0.5, oil: 0.5, tireMarks: 0.5 },
  });
  const box = new Mesh(new BoxGeometry(sizeM, sizeM, sizeM), material);
  const ballRadiusM = 0.42;
  const ballOffsetM = sizeM * 0.9;
  // 方塊＋球合起來的中心在原點（展示台的鏡頭對準包圍球）。
  const shiftM = -(ballOffsetM + ballRadiusM - sizeM / 2) / 2;
  box.position.set(shiftM, sizeM / 2, 0);
  const ball = new Mesh(new SphereGeometry(ballRadiusM, 48, 24), material);
  ball.position.set(shiftM + ballOffsetM, ballRadiusM, sizeM * 0.2);
  for (const mesh of [box, ball]) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  }
  sample.add(box, ball);
  sample.name = `surface:${id}`;
  return sample;
}

/** 整個材質庫：每種表面一個樣本，排成四欄。 */
function createSurfaceGrid(): Group {
  const grid = new Group();
  const columns = 4;
  const pitchM = 3;
  const rows = Math.ceil(SURFACE_IDS.length / columns);
  SURFACE_IDS.forEach((id, index) => {
    const sample = createSurfaceSample(id);
    sample.position.set(
      ((index % columns) - (columns - 1) / 2) * pitchM,
      0,
      (Math.floor(index / columns) - (rows - 1) / 2) * pitchM,
    );
    grid.add(sample);
  });
  grid.name = 'surfaceGrid';
  return grid;
}

/** 中心移到原點（基地上的建築、街上的設備）。 */
function centered(object: Object3D): Object3D {
  const center = new Box3().setFromObject(object).getCenter(new Vector3());
  object.position.set(-center.x, 0, -center.z);
  return object;
}

/** 只在日本世界出現的車：展示時也掛日本的車牌。 */
const JAPANESE = new Set<string>(['keiroadster', 'rotary', 'keiwagon', 'keitruck', 'jptaxi', 'boxvan', 'boxtruck', 'bubble', 'trike']);
const plateRegion = (id: string): string | undefined => (JAPANESE.has(id) || id.startsWith('show_') ? '日の出' : undefined);

/** 展示登錄表：id → 建立物件（擺在原點、車頭／車位前方朝 −Z）。用 Map，`toString` 之類的 id 才不會誤中。 */
const SHOWCASE_OBJECTS: ReadonlyMap<string, (detail: VehicleDetail) => Object3D> = new Map([
  // 玩家開的車：`car_<id>` 是第一種漆色；其他漆色是 `car_<id>_<漆色>`，大燈開著（跳燈升起來）。
  ...PLAYER_CAR_IDS.flatMap((id) =>
    PLAYER_CARS[id].paints.map(
      (paint, index) =>
        [
          index === 0 ? `car_${id}` : `car_${id}_${paint}`,
          (detail: VehicleDetail): Object3D => createCarMesh(id, detail, { paint, lampsOn: index > 0, japan: plateRegion(id) }).root,
        ] as const,
    ),
  ),
  // 停放用的車款（`car_rally`、`car_widebody`…）：一台停著的車，用這款車配色表的第一組顏色。
  ...CAR_MODEL_IDS.filter((model) => model !== 'sedan').map(
    (model) =>
      [
        `car_${model}`,
        (detail: VehicleDetail): Object3D =>
          createParkedCars(
            [{ x: 0, y: 0, z: 0, headingRad: 0, variant: 0, model }],
            detail,
            undefined,
            0,
            plateRegion(model),
          ),
      ] as const,
  ),
  [
    'parking_spot',
    (): Object3D =>
      createSpotMarkings(
        parkingSpotFromFt({ ...PROTOTYPE_LAYOUT_FT.spot, centerXFt: 0, centerZFt: 0 }),
      ),
  ],
  // 材質庫：`materials` 是全部表面，`material_<id>` 是單一種表面的特寫。
  ['materials', (): Object3D => createSurfaceGrid()],
  ...SURFACE_IDS.map(
    (id) => [`material_${id}`, (): Object3D => createSurfaceSample(id)] as const,
  ),
  // 關卡的障礙物：`obstacle_cone`、`obstacle_shopping_cart`…每種一筆（只有碰撞盒的沒有）。
  ...DRAWN_OBSTACLE_TYPES.map(
    (type) =>
      [
        `obstacle_${type}`,
        (detail: VehicleDetail): Object3D => createObstacleShowcase(type, detail),
      ] as const,
  ),
  // 街上的設備：`furniture_meter`…，正面朝鏡頭。
  ...FURNITURE_KINDS.map(
    (kind) =>
      [
        `furniture_${kind}`,
        (detail: VehicleDetail): Object3D =>
          centered(createStreetFurniture([{ kind, x: 0, z: 0, headingDeg: 180 }], { detail, lampsLit: false }, () => 0)),
      ] as const,
  ),
  // 基地上的建築：`building_diner`…；加上 `_lit` 是天黑後燈亮著的樣子。
  ...SITE_BUILDING_IDS.flatMap((id) =>
    [false, true].map(
      (lampsLit) =>
        [
          `building_${id}${lampsLit ? '_lit' : ''}`,
          (detail: VehicleDetail): Object3D => centered(createSiteBuilding({ id, x: 0, z: 0 }, { detail, lampsLit })),
        ] as const,
    ),
  ),
]);

/** 可用的展示 id（依登錄順序）。 */
export const SHOWCASE_IDS: readonly string[] = [...SHOWCASE_OBJECTS.keys()];

/** 建立 id 對應的展示物件（detail：車模的細分程度）；沒有登錄就回傳 undefined。 */
export function createShowcaseObject(
  id: string,
  detail: VehicleDetail = 'high',
): Object3D | undefined {
  return SHOWCASE_OBJECTS.get(id)?.(detail);
}

/** 圓形地台：承接陰影，也讓平貼地面的物件（車位標線）有底色可襯。 */
function createFloor(): Mesh {
  const floor = new Mesh(
    new CircleGeometry(SHOWCASE_CONFIG.floorRadiusM, SHOWCASE_CONFIG.floorSegments),
    new MeshStandardMaterial({
      color: SHOWCASE_CONFIG.floorColor,
      roughness: SHOWCASE_CONFIG.floorRoughness,
      metalness: 0,
    }),
  );
  // CircleGeometry 立在 XY 平面、面朝 +Z；繞 X 轉 −90° 讓它躺平、面朝 +Y。
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  // 與關卡的路面同一個順序：工地的坑（streetFurniture.ts 的洞口）才不會被地台蓋住。
  floor.renderOrder = DRAW_ORDER.ground;
  return floor;
}

/**
 * 啟動展示模式。畫出完整的一幀後在 `<body>` 設 `data-shot-ready="true"`。
 * @param angles 鏡頭角度（`?az=`、`?el=`）；沒給的用 SHOWCASE_CONFIG 的預設視角
 */
export function runShowcase(
  { renderer, quality, pipeline }: RenderContext,
  id: string,
  angles: ShowAngles = {},
): void {
  // 材質庫的貼圖在這裡用 GPU 烘一次；展示台把檢查碼寫在 <body> 上（同一個種子每次都要相同）。
  prepareSurfaceLibrary(renderer, quality.materials);
  if (id === 'materials') {
    document.body.dataset.surfaceChecksum = String(surfaceChecksum(renderer));
  }
  const scene = new Scene();
  scene.background = new Color(SHOWCASE_CONFIG.backgroundColor);
  // 背景是深色展示台，但反射與補光用遊戲裡同一片黃昏天空，物件在這裡與在遊戲裡的質感才一致。
  addSkyEnvironment(scene, renderer, quality);
  addLights(scene, SHOWCASE_CONFIG.directionToKeyLight, quality, {
    color: SHOWCASE_CONFIG.keyLightColor,
    intensity: SHOWCASE_CONFIG.keyLightIntensity,
  });

  const floor = createFloor();
  scene.add(floor);

  const object = createShowcaseObject(id, quality.vehicleDetail);
  if (object === undefined) {
    // 未知 id：在畫面上列出可用清單。
    showChoicesNotice('show-notice', t('show.unknown'), SHOWCASE_IDS);
  } else {
    scene.add(object);
    if (object instanceof Group && id.startsWith('obstacle_')) {
      // 救護車的燈條在展示台上也亮著（定格的相位：左組的鏡片與光暈；不打地上的光、不加光源）。
      // 其他障礙物沒有平常就亮的燈，什麼都不會多畫。
      const beacons = createVehicleBeacons(
        object,
        { groundPool: false, spotLights: 0 },
        usesHdrChain(quality),
        false,
      );
      beacons.update(NO_ALARMS, 'frozen');
      scene.add(beacons.root);
    }
  }

  // 鏡頭對準物件的包圍球；沒有物件（未知 id）時對準空的地台。
  const subject = new Box3().setFromObject(object ?? floor).getBoundingSphere(new Sphere());
  const azimuth = forward(degToRad(angles.azimuthDeg ?? SHOWCASE_CONFIG.cameraAzimuthDeg));
  const elevationRad = degToRad(angles.elevationDeg ?? SHOWCASE_CONFIG.cameraElevationDeg);
  const camera = createCamera();

  function frame(): void {
    pipeline.fit(camera);

    // 以垂直與水平視角中窄的那一邊算「包圍球塞滿畫面」的距離；視窗改變長寬比時跟著調整。
    const verticalHalfRad = degToRad(camera.fov) / 2;
    const horizontalHalfRad = Math.atan(Math.tan(verticalHalfRad) * camera.aspect);
    const distanceM =
      (subject.radius / Math.sin(Math.min(verticalHalfRad, horizontalHalfRad))) *
      SHOWCASE_CONFIG.fitScale;
    const horizontalM = distanceM * Math.cos(elevationRad);
    camera.position.set(
      subject.center.x + azimuth.x * horizontalM,
      subject.center.y + distanceM * Math.sin(elevationRad),
      subject.center.z + azimuth.z * horizontalM,
    );
    camera.lookAt(subject.center);

    pipeline.render(scene, camera);
    // 後製鏈的非同步資源（SMAA 的查表貼圖）載入後畫出來的幀才算數。
    if (pipelineReady) {
      document.body.dataset.shotReady = 'true';
    }
    requestAnimationFrame(frame);
  }

  let pipelineReady = false;
  void pipeline.ready.then(() => {
    pipelineReady = true;
  });
  requestAnimationFrame(frame);
}
