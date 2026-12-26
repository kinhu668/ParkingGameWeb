// 斜坡街道的兩旁與坡底（docs/web-c3-plan.md §9）：維多利亞式排屋與街上的東西；兩頭的遠景在 hillVista.ts。
// 整組掛在剪切那一組底下，自己先乘上剪切的反矩陣，所以房子仍然水平垂直，座標就是世界座標。
// 純視覺：不進物理、不進碰撞。
import {
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Vector3,
  type Material,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { DEFAULT_SEED } from '../core/gameConfig';
import { headingToRotationY } from '../core/heading';
import { degToRad, ftToM } from '../core/units';
import type { BoundsFt } from '../level/collision';
import type { Terrain } from '../level/terrain';
import { createScenerySurface } from '../materials/surfaceMaterial';
import { AMBIENT_OCCLUSION_MATERIAL, SKIP_AMBIENT_OCCLUSION } from '../render/ambientOcclusionFlag';
import type { VehicleDetail } from '../render/quality';
import { unshearMatrix } from '../render/terrainView';
import { SIDEWALK_HEIGHT_FT } from './environmentLayout';
import { createLeafMaterial, createLeafOcclusionMaterial } from './foliage';
import { createHillVista, hillEnds, type VistaAir } from './hillVista';
import { occluderBox, registerCameraBlockers, registerOccluders } from './occluders';
import { createWindowMaterial } from './windowGlass';
import { createCappedShadowDepthMaterial } from './shadowReach';
import {
  createBins,
  createPavingDetails,
  createPoleGeometry,
  createWires,
  POLE_SIZE_FT,
  polesAt,
  withClearDriveways,
  type PointFt,
} from './streetDetails';
import { garageOf, HOUSE_SETBACK_FT, PORCH_FT, victorianLotParts, type LotParts } from './victorianHouse';
import { LOT_DEPTH_FT, streetSpan, victorianLots, type VictorianLot } from './victorianRow';

const SEED_OFFSET = 0x5f1;
const HOUSE_HEIGHT_FT = 40;
const HOUSE_FRONT_FT = HOUSE_SETBACK_FT - PORCH_FT;

/** 一塊地的本地座標（英尺）→ 世界座標（公尺）。只有平移、繞 Y 轉與等比例縮放。 */
export function lotMatrix(lot: VictorianLot): Matrix4 {
  const scale = ftToM(1);
  return new Matrix4()
    .makeTranslation(ftToM(lot.xFt), ftToM(lot.baseFt), ftToM(lot.zFt))
    .multiply(new Matrix4().makeRotationY(headingToRotationY(degToRad(lot.facingDeg))))
    .scale(new Vector3(scale, scale, scale));
}

/** 這一條街之外、建街景要知道的事。 */
export interface HillStreetSetting {
  /** 天黑了：一部分的窗亮著燈。 */
  readonly lampsOn?: boolean;
  /** 行道樹的位置：腳下畫樹穴，正前方不開車庫。 */
  readonly trees?: readonly PointFt[];
  /** 路燈的位置：正前方不開車庫。 */
  readonly lamps?: readonly PointFt[];
  /** 這種天氣的霧：遠山照它蒙上霾。 */
  readonly air?: VistaAir;
  /** 房子在陰影貼圖裡離地最高算多高（shadowReach.ts）；不給 = 照實投影。 */
  readonly shadowHeightM?: number;
}

const CLEAR_AIR: VistaAir = { color: 0xa9bfd6, farM: ftToM(1400) };

/**
 * @param startXFt 車的起點（花園的位置跟著它）
 * @param detail low：雨淋板與托架較疏
 */
export function createHillStreet(
  bounds: BoundsFt,
  startXFt: number,
  terrain: Terrain,
  detail: VehicleDetail,
  { lampsOn = false, trees = [], lamps = [], air = CLEAR_AIR, shadowHeightM = Infinity }: HillStreetSetting = {},
): Group {
  const group = new Group();
  group.name = 'hillStreet';
  const level = new Group();
  level.name = 'hillStreetLevel';
  level.matrixAutoUpdate = false;
  level.matrix.copy(unshearMatrix(terrain));
  group.add(level);

  const poleSpots = polesAt(bounds);
  const lots = withClearDriveways(
    victorianLots(bounds, startXFt, terrain, DEFAULT_SEED + SEED_OFFSET),
    [...trees, ...lamps, ...poleSpots],
  );
  const vertexColors = { vertexColors: true };
  // 髒污的牆腳是照世界高度算的，坡上不適用：只留雨痕。牆腳與簷下的積灰在頂點顏色裡（victorianHouse.ts）。
  const paint = createScenerySurface('paintedWood', {
    color: 0xffffff,
    overlays: { dirt: 0, streaks: 0.3 },
    parameters: vertexColors,
  });
  const leaves = createLeafMaterial();
  const materials: Record<keyof LotParts, Material> = {
    painted: paint,
    fine: paint,
    roof: createScenerySurface('shingle', {
      color: 0xffffff,
      overlays: { dirt: 0, streaks: 0.35 },
      parameters: vertexColors,
    }),
    stone: createScenerySurface('concrete', {
      color: 0xffffff,
      overlays: { dirt: 0, streaks: 0.4 },
      parameters: vertexColors,
    }),
    glass: createWindowMaterial(lampsOn),
    leaves,
    stains: new MeshStandardMaterial({
      color: 0x2e281f,
      roughness: 1,
      transparent: true,
      depthWrite: false,
      ...vertexColors,
    }),
  };
  const shadowDepth = Number.isFinite(shadowHeightM) 
    ? createCappedShadowDepthMaterial(shadowHeightM, terrain, ftToM(hillEnds(streetSpan(bounds), terrain).foot.heightFt))
    : undefined;
  // 南側一組，北側與坡底一組：不在畫面裡的那一組整組略過。
  for (const south of [true, false]) {
    const parts = lots
      .filter((lot) => (lot.facingDeg === 0) === south)
      .map((lot) => ({ matrix: lotMatrix(lot), parts: victorianLotParts(lot, detail) }));
    for (const kind of ['painted', 'fine', 'roof', 'stone', 'glass', 'leaves', 'stains'] as const) {
      const pieces = parts.flatMap((lot) => lot.parts[kind].map((piece) => piece.applyMatrix4(lot.matrix)));
      const mesh = new Mesh(mergeGeometries(pieces), materials[kind]);
      mesh.name = `victorian:${kind}`;
      mesh.castShadow = kind === 'painted' || kind === 'roof' || kind === 'stone';
      if (mesh.castShadow && shadowDepth !== undefined) {
        mesh.customDepthMaterial = shadowDepth;
      }
      mesh.receiveShadow = true;
      // 水痕沒有實體表面。
      mesh.userData[SKIP_AMBIENT_OCCLUSION] = kind === 'stains';
      if (kind === 'leaves') {
        mesh.userData[AMBIENT_OCCLUSION_MATERIAL] = createLeafOcclusionMaterial(leaves);
      }
      level.add(mesh);
    }
  }

  const placed = lots.map((lot) => ({ lot, matrix: lotMatrix(lot) }));
  const upright = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, ...vertexColors });
  const bins = new Mesh(createBins(placed), upright);
  bins.name = 'wheeledBins';
  const poles = new InstancedMesh(createPoleGeometry(), upright, poleSpots.length);
  poles.name = 'utilityPoles';
  poleSpots.forEach(({ xFt, zFt }, index) => {
    const [x, z] = [ftToM(xFt), ftToM(zFt)];
    poles.setMatrixAt(index, new Matrix4().makeTranslation(x, terrain.heightAt(x, z) + ftToM(SIDEWALK_HEIGHT_FT), z));
  });
  for (const mesh of [bins, poles]) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  }
  // 擋到跟車鏡頭時整根淡掉，鏡頭不讓位（同路燈）。方塊照平地的座標登記。
  registerOccluders(
    group,
    poleSpots.map(({ xFt, zFt }, index) => ({
      boxes: [
        occluderBox(
          { x: ftToM(xFt), y: ftToM(POLE_SIZE_FT.height / 2), z: ftToM(zFt) },
          { x: ftToM(POLE_SIZE_FT.width), y: ftToM(POLE_SIZE_FT.height), z: ftToM(POLE_SIZE_FT.width) },
        ),
      ],
      parts: [{ mesh: poles, index }],
      passable: true,
    })),
  );
  const wires = new Mesh(
    createWires(bounds, terrain, placed, detail),
    new MeshStandardMaterial({ color: 0x1d1d1f, roughness: 0.7 }),
  );
  wires.name = 'wires';
  wires.userData[SKIP_AMBIENT_OCCLUSION] = true;
  level.add(bins, poles, wires);
  // 人行道上的圖案跟著坡面剪切，所以掛在外面那一組。
  const paving = new Mesh(
    createPavingDetails(bounds, lots, trees, detail, DEFAULT_SEED + SEED_OFFSET + 1),
    new MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.92,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      ...vertexColors,
    }),
  );
  paving.name = 'paving';
  paving.receiveShadow = true;
  paving.userData[SKIP_AMBIENT_OCCLUSION] = true;
  group.add(paving);

  level.add(createHillVista(streetSpan(bounds), terrain, detail, air));

  // 跟車鏡頭不能跑進房子裡（從門廊與凸窗的前緣算起）。擋塊照平地的座標登記（鏡頭的避讓是在平地上算的，見 terrainView.ts）。
  const blocker = (lot: VictorianLot, centerX: number, widthFt: number, z0: number, z1: number, heightFt: number): Matrix4 => {
    const middle = new Vector3(centerX, 0, (z0 + z1) / 2).applyMatrix4(lotMatrix(lot));
    return occluderBox(
      { x: middle.x, y: ftToM(heightFt / 2), z: middle.z },
      { x: ftToM(widthFt), y: ftToM(heightFt), z: ftToM(z1 - z0) },
      headingToRotationY(degToRad(lot.facingDeg)),
    );
  };
  registerCameraBlockers(
    group,
    lots
      .filter((lot) => lot.kind === 'house')
      .flatMap((lot) => {
        const garage = garageOf(lot);
        return [
          blocker(lot, 0, lot.widthFt, HOUSE_FRONT_FT, LOT_DEPTH_FT, HOUSE_HEIGHT_FT),
          // 車庫連屋頂的欄杆，比門前的人行道高這麼多。
          ...(garage === undefined
            ? []
            : [blocker(lot, garage.centerX, garage.widthFt, 0, HOUSE_FRONT_FT, garage.topFt - garage.floorFt + 5)]),
        ];
      }),
  );
  return group;
}
