// 斜坡街道的兩旁與坡底（docs/web-c3-plan.md §9）：維多利亞式排屋，以及坡底的平地、海灣與遠山。
// 整組掛在剪切那一組底下，自己先乘上剪切的反矩陣，所以房子仍然水平垂直，座標就是世界座標。
// 純視覺：不進物理、不進碰撞。
import {
  BufferGeometry,
  Group,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  SphereGeometry,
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
import { SKIP_AMBIENT_OCCLUSION } from '../render/ambientOcclusionFlag';
import type { VehicleDetail } from '../render/quality';
import { unshearMatrix } from '../render/terrainView';
import { SIDEWALK_FT } from './environmentLayout';
import { createLeafMaterial } from './foliage';
import { tinted } from './lotProps';
import { occluderBox, registerCameraBlockers } from './occluders';
import { createWindowMaterial } from './windowGlass';
import { createPavingDetails, createPolesAndBins, createWires, type PointFt } from './streetDetails';
import { garageOf, HOUSE_SETBACK_FT, PORCH_FT, victorianLotParts, type LotParts } from './victorianHouse';
import { CROSS_STREET_FT, hillFoot, LOT_DEPTH_FT, victorianLots, type HillFoot, type VictorianLot } from './victorianRow';

const SEED_OFFSET = 0x5f1;
const HOUSE_HEIGHT_FT = 40;
const HOUSE_FRONT_FT = HOUSE_SETBACK_FT - PORCH_FT;

/** 坡底的遠景（英尺）：往外延伸多遠，以及平地上的草地、往前的路、海灣與遠山（距離都從坡底算起）。 */
const VISTA = {
  reachFt: 1300,
  groundColor: 0x64666b,
  /** 橫街那一排房子後面到水邊是草地，中間一條路，兩邊是人行道。 */
  parkFromFt: 100,
  parkColor: 0x5d7f42,
  roadHalfFt: 16,
  walkHalfFt: 25,
  walkColor: 0xb3afa4,
  lineColor: 0xd6b23a,
  waterFromFt: 330,
  waterColor: 0x3f6f96,
  /** [離坡底多遠, 橫向, 半寬, 高] */
  hills: [
    [1130, -560, 460, 62],
    [1190, -90, 380, 84],
    [1170, 330, 420, 58],
    [1100, 760, 360, 74],
  ],
  hillColor: 0x5c7560,
} as const;

/** 一塊地的本地座標（英尺）→ 世界座標（公尺）。只有平移、繞 Y 轉與等比例縮放。 */
export function lotMatrix(lot: VictorianLot): Matrix4 {
  const scale = ftToM(1);
  return new Matrix4()
    .makeTranslation(ftToM(lot.xFt), ftToM(lot.baseFt), ftToM(lot.zFt))
    .multiply(new Matrix4().makeRotationY(headingToRotationY(degToRad(lot.facingDeg))))
    .scale(new Vector3(scale, scale, scale));
}

/** 坡底的平地、海灣與遠山，合成一個幾何（世界座標）。 */
function vistaGeometry(foot: HillFoot): BufferGeometry {
  const { direction, startXFt, heightFt } = foot;
  /** 水平的矩形：離坡底 from–to、橫向 across ± half，比平地高 lift。 */
  const sheet = (from: number, to: number, across: number, half: number, lift: number, color: number): BufferGeometry =>
    tinted(
      new PlaneGeometry(to - from, 2 * half)
        .rotateX(-Math.PI / 2)
        .translate(startXFt + (direction * (from + to)) / 2, heightFt + lift, across),
      color,
    );
  const { reachFt, parkFromFt, waterFromFt, roadHalfFt, walkHalfFt } = VISTA;
  const parkHalf = (reachFt - walkHalfFt) / 2;
  const walkHalf = (walkHalfFt - roadHalfFt) / 2;
  const geometry = mergeGeometries([
    sheet(0, waterFromFt, 0, reachFt, 0, VISTA.groundColor),
    sheet(waterFromFt, reachFt, 0, reachFt, 0, VISTA.waterColor),
    ...[-1, 1].flatMap((side) => [
      sheet(parkFromFt, waterFromFt, side * (walkHalfFt + parkHalf), parkHalf, 0.4, VISTA.parkColor),
      sheet(CROSS_STREET_FT - SIDEWALK_FT, waterFromFt, side * (roadHalfFt + walkHalf), walkHalf, 0.5, VISTA.walkColor),
    ]),
    // 水邊的步道，與路中間的黃虛線。
    sheet(waterFromFt - 14, waterFromFt, 0, reachFt, 0.6, VISTA.walkColor),
    ...Array.from({ length: 9 }, (_, index) =>
      sheet(CROSS_STREET_FT + index * 30, CROSS_STREET_FT + index * 30 + 12, 0, 0.3, 0.3, VISTA.lineColor),
    ),
    ...VISTA.hills.map(([distance, across, halfWidth, height]) =>
      tinted(
        new SphereGeometry(1, 24, 12)
          .scale(120, height, halfWidth)
          .translate(startXFt + direction * distance, heightFt, across),
        VISTA.hillColor,
      ),
    ),
  ]);
  const scale = ftToM(1);
  return geometry.scale(scale, scale, scale);
}

/**
 * @param startXFt 車的起點（花園的位置跟著它）
 * @param detail low：雨淋板與托架較疏
 * @param lampsOn 天黑了：一部分的窗亮著燈
 * @param trees 行道樹的位置：腳下畫樹穴，正前方不開車庫
 */
export function createHillStreet(
  bounds: BoundsFt,
  startXFt: number,
  terrain: Terrain,
  detail: VehicleDetail,
  lampsOn: boolean,
  trees: readonly PointFt[] = [],
): Group {
  const group = new Group();
  group.name = 'hillStreet';
  const level = new Group();
  level.name = 'hillStreetLevel';
  level.matrixAutoUpdate = false;
  level.matrix.copy(unshearMatrix(terrain));
  group.add(level);

  const lots = victorianLots(bounds, startXFt, terrain, DEFAULT_SEED + SEED_OFFSET).map((lot) => {
    const garage = garageOf(lot);
    const driveX = lot.xFt + (lot.facingDeg === 180 ? -1 : 1) * (garage?.centerX ?? 0);
    const inTheWay = trees.some(
      ({ xFt, zFt }) => Math.abs(xFt - driveX) < 6.5 && Math.abs(zFt - lot.zFt) < SIDEWALK_FT,
    );
    return inTheWay ? { ...lot, garage: false } : lot;
  });
  const vertexColors = { vertexColors: true };
  // 髒污的牆腳是照世界高度算的，坡上不適用：只留雨痕。牆腳與簷下的積灰在頂點顏色裡（victorianHouse.ts）。
  const paint = createScenerySurface('paintedWood', {
    color: 0xffffff,
    overlays: { dirt: 0, streaks: 0.3 },
    parameters: vertexColors,
  });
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
    leaves: createLeafMaterial(),
    stains: new MeshStandardMaterial({
      color: 0x2e281f,
      roughness: 1,
      transparent: true,
      depthWrite: false,
      ...vertexColors,
    }),
  };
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
      mesh.receiveShadow = true;
      // 鏤空的葉子在算遮蔽的那一遍會變成整片的方塊；水痕沒有實體表面。
      mesh.userData[SKIP_AMBIENT_OCCLUSION] = kind === 'leaves' || kind === 'stains';
      level.add(mesh);
    }
  }

  const placed = lots.map((lot) => ({ lot, matrix: lotMatrix(lot) }));
  const poles = new Mesh(
    createPolesAndBins(bounds, terrain, placed),
    new MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, ...vertexColors }),
  );
  poles.name = 'polesAndBins';
  poles.castShadow = true;
  poles.receiveShadow = true;
  const wires = new Mesh(
    createWires(bounds, terrain, placed, detail),
    new MeshStandardMaterial({ color: 0x1d1d1f, roughness: 0.7 }),
  );
  wires.name = 'wires';
  wires.userData[SKIP_AMBIENT_OCCLUSION] = true;
  level.add(poles, wires);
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

  const vista = new Mesh(
    vistaGeometry(hillFoot(bounds, terrain)),
    new MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, vertexColors: true }),
  );
  vista.name = 'hillVista';
  vista.receiveShadow = true;
  level.add(vista);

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
