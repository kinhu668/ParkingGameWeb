// 頭燈（與倒車燈）的光斑打在路緣上：地上的光斑是一片貼地的面片（carHeadlights.ts），路緣石、車擋、人行道
// 比它高，深度測試會把光斑切掉，路緣的頂面與立面就是黑的。這裡替每一塊矮東西在光斑範圍裡的部分補上貼片：
// 頂面一片、朝著車的立面一片，亮度用與地上光斑同一個函式（beamBrightness）在那個位置算，所以與地上的光連得起來。
// 不關深度測試：光仍然被車、牆、其他東西擋住，只是不再被路緣自己切掉。
// 一個網格、一個 draw call；頂點每幀依車的位置重填（車沒動就不重算）。純視覺。
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  DynamicDrawUsage,
  Mesh,
  MeshBasicMaterial,
} from 'three';
import { forward, right } from '../core/heading';
import { SKIP_AMBIENT_OCCLUSION } from '../render/ambientOcclusionFlag';
import { SKIP_GROUND_REFLECTION } from '../render/groundReflectionFlag';
import type { HeadlightQualitySettings } from '../render/quality';
import { HEADLIGHT_CONFIG as CONFIG } from '../render/renderConfig';
import type { VehiclePlacement } from './bicycleModel';
import { beamBrightness } from './carHeadlights';
import { carOf } from './playerCars';

const RAISED = CONFIG.raisedSurfaces;

/**
 * 一塊會擋住貼地光斑的矮東西（路緣石、車擋、人行道）：底面是一個可以轉向的矩形（世界座標，公尺），頂面在 heightM。
 * (axisX, axisZ) 是矩形第一條邊的方向（單位向量），halfAlongM 是沿這個方向的半長，halfAcrossM 是垂直方向的半寬。
 */
export interface RaisedBox {
  readonly centerX: number;
  readonly centerZ: number;
  readonly axisX: number;
  readonly axisZ: number;
  readonly halfAlongM: number;
  readonly halfAcrossM: number;
  readonly heightM: number;
}

interface GroundPoint {
  readonly x: number;
  readonly z: number;
}

/** 立面上的一點；(outX, outZ) 是朝外的方向。 */
interface FacePoint extends GroundPoint {
  readonly outX: number;
  readonly outZ: number;
  readonly heightM: number;
}

/** 有基地資料的關卡（props/site.ts）：路緣的圓角與正面照實際的路線給（世界座標，公尺），矩形只管頂面。 */
export interface RaisedEdges {
  /** 圓角的頂面：從 apex 到 rim 上每一點的扇形。 */
  readonly corners: readonly { readonly apex: GroundPoint; readonly rim: readonly GroundPoint[]; readonly heightM: number }[];
  /** 路緣的正面，一條一串。 */
  readonly faces: readonly (readonly FacePoint[])[];
}

/** 與座標軸平行的矩形（世界座標）當成矮東西。 */
export function raisedBoxFromRect(
  rect: { readonly minX: number; readonly maxX: number; readonly minZ: number; readonly maxZ: number },
  heightM: number,
): RaisedBox {
  return {
    centerX: (rect.minX + rect.maxX) / 2,
    centerZ: (rect.minZ + rect.maxZ) / 2,
    axisX: 1,
    axisZ: 0,
    halfAlongM: (rect.maxX - rect.minX) / 2,
    halfAcrossM: (rect.maxZ - rect.minZ) / 2,
    heightM,
  };
}

/**
 * 中心在 (centerX, centerZ)、朝向 headingRad（heading 約定）的矩形：sizeXM 是它自己右方向的寬、sizeZM 是前後的長。
 */
export function raisedBoxAt(
  centerX: number,
  centerZ: number,
  headingRad: number,
  sizeXM: number,
  sizeZM: number,
  heightM: number,
): RaisedBox {
  const side = right(headingRad);
  return {
    centerX,
    centerZ,
    axisX: side.x,
    axisZ: side.z,
    halfAlongM: sizeXM / 2,
    halfAcrossM: sizeZM / 2,
    heightM,
  };
}

/** 車燈的光在地面座標 (x, z) 的亮度：頭燈與倒車燈各自的 0–1（與貼地光斑同一個函式）。 */
export function lampLightAt(
  pose: VehiclePlacement,
  x: number,
  z: number,
): { readonly front: number; readonly reverse: number } {
  const ahead = forward(pose.headingRad);
  const side = right(pose.headingRad);
  const dx = x - pose.x;
  const dz = z - pose.z;
  const aheadM = dx * ahead.x + dz * ahead.z;
  const lateralM = dx * side.x + dz * side.z;
  const halfLengthM = carOf(pose).lengthM / 2;
  return {
    front: beamBrightness(CONFIG.frontPool, lateralM, aheadM - halfLengthM),
    reverse: beamBrightness(CONFIG.reversePool, lateralM, -aheadM - halfLengthM),
  };
}

/** 一片補上去的光：四個角（世界座標）與各角的亮度（頭燈、倒車燈各 0–1）。 */
export interface LightPatch {
  readonly corners: readonly [Corner, Corner, Corner, Corner];
  /** 'top' = 頂面、'side' = 立面。 */
  readonly face: 'top' | 'side';
}

interface Corner {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly front: number;
  readonly reverse: number;
}

/** 高起來的面上的一個格點，與那裡的亮度。 */
type LitPoint = Omit<Corner, 'y'>;

/** 這麼長的一段切成幾格。 */
const cellsIn = (lengthM: number): number => Math.max(1, Math.ceil(lengthM / RAISED.cellM));

/**
 * 這些矮東西在車燈光斑範圍裡要補哪些光（頂面與朝著車的立面）。純函式：單元測試直接檢查。
 * @param reversing 倒車燈亮不亮；不亮就只算頭燈
 * @param maxPatches 最多幾片（緩衝區的大小）；超過就不再加
 * @param edges 有給的話，立面照這裡的，矩形的四邊不補（兩塊相接的地方不是立面）
 */
export function raisedLightPatches(
  boxes: readonly RaisedBox[],
  pose: VehiclePlacement,
  reversing: boolean,
  maxPatches: number = RAISED.maxPatches,
  edges?: RaisedEdges,
): LightPatch[] {
  const patches: LightPatch[] = [];
  const liftM = RAISED.liftM;
  // 光斑佔的範圍（世界座標的四個角）：頭燈那一片，倒車時再加車尾那一片。只在這個範圍裡補。
  const ahead = forward(pose.headingRad);
  const sideways = right(pose.headingRad);
  const halfLengthM = carOf(pose).lengthM / 2;
  const poolCorners: GroundPoint[] = [];
  const addPool = (shape: { readonly lengthM: number; readonly halfWidthM: number }, sign: 1 | -1): void => {
    for (const aheadM of [halfLengthM, halfLengthM + shape.lengthM]) {
      for (const lateralM of [-shape.halfWidthM, shape.halfWidthM]) {
        poolCorners.push({
          x: pose.x + sign * ahead.x * aheadM + sideways.x * lateralM,
          z: pose.z + sign * ahead.z * aheadM + sideways.z * lateralM,
        });
      }
    }
  };
  addPool(CONFIG.frontPool, 1);
  if (reversing) {
    addPool(CONFIG.reversePool, -1);
  }

  const lightOn = (x: number, z: number): LitPoint => {
    const { front, reverse } = lampLightAt(pose, x, z);
    return { x, z, front, reverse: reversing ? reverse : 0 };
  };
  const push = (face: LightPatch['face'], corners: LightPatch['corners']): void => {
    if (patches.length < maxPatches && corners.some(({ front, reverse }) => front > 0 || reverse > 0)) {
      patches.push({ corners, face });
    }
  };
  /** 頂面：格點一列一列排，每一格一片。 */
  const addTop = (rows: readonly (readonly LitPoint[])[], heightM: number): void => {
    const y = heightM + liftM;
    for (const [row, near] of rows.entries()) {
      const far = rows[row + 1];
      for (const [column, a] of near.entries()) {
        const [b, c, d] = [near[column + 1], far?.[column + 1], far?.[column]];
        if (b !== undefined && c !== undefined && d !== undefined) {
          push('top', [{ ...a, y }, { ...b, y }, { ...c, y }, { ...d, y }]);
        }
      }
    }
  };
  /** 立面上的一段。背對車的那一面本來就該是暗的。 */
  const addSide = (from: LitPoint & FacePoint, to: LitPoint & FacePoint): void => {
    if (from.outX * (pose.x - from.x) + from.outZ * (pose.z - from.z) <= 0) {
      return;
    }
    // 從貼地光斑的高度開始：再往下那一小截已經被貼地的光斑照到了，重疊會亮成一條線。
    const at = ({ x, z, front, reverse, heightM }: LitPoint & FacePoint, top: boolean): Corner => ({
      x,
      y: top ? heightM + liftM : Math.min(CONFIG.poolLiftM, heightM),
      z,
      front,
      reverse,
    });
    push('side', [at(from, false), at(to, false), at(to, true), at(from, true)]);
  };

  for (const box of boxes) {
    // 光斑在這塊矩形自己的座標裡的位置：(u, v) = 沿第一條邊、沿垂直方向。
    const pool = poolCorners.map(({ x, z }) => {
      const relX = x - box.centerX;
      const relZ = z - box.centerZ;
      return { u: relX * box.axisX + relZ * box.axisZ, v: -relX * box.axisZ + relZ * box.axisX };
    });
    const minU = Math.max(-box.halfAlongM, Math.min(...pool.map((corner) => corner.u)));
    const maxU = Math.min(box.halfAlongM, Math.max(...pool.map((corner) => corner.u)));
    const minV = Math.max(-box.halfAcrossM, Math.min(...pool.map((corner) => corner.v)));
    const maxV = Math.min(box.halfAcrossM, Math.max(...pool.map((corner) => corner.v)));
    if (minU >= maxU || minV >= maxV) {
      continue;
    }
    const [cellsU, cellsV] = [cellsIn(maxU - minU), cellsIn(maxV - minV)];
    const rows = Array.from({ length: cellsV + 1 }, (_row, row) => {
      const v = minV + ((maxV - minV) * row) / cellsV;
      return Array.from({ length: cellsU + 1 }, (_column, column) => {
        const u = minU + ((maxU - minU) * column) / cellsU;
        return lightOn(box.centerX + box.axisX * u - box.axisZ * v, box.centerZ + box.axisZ * u + box.axisX * v);
      });
    });
    addTop(rows, box.heightM);
    if (edges !== undefined) {
      continue;
    }
    // 立面：那一面要真的是矩形的邊（沒有被「光斑範圍」裁掉）。
    for (const [onEdge, normalU, normalV, edge] of [
      [minV <= -box.halfAcrossM, 0, -1, rows[0] ?? []],
      [maxV >= box.halfAcrossM, 0, 1, rows[cellsV] ?? []],
      [minU <= -box.halfAlongM, -1, 0, rows.flatMap((row) => row.slice(0, 1))],
      [maxU >= box.halfAlongM, 1, 0, rows.flatMap((row) => row.slice(-1))],
    ] as const) {
      if (onEdge) {
        const [outX, outZ] = [box.axisX * normalU - box.axisZ * normalV, box.axisZ * normalU + box.axisX * normalV];
        // 往外推一點點，不與矩形的面共面。
        const face = edge.map((point) => ({ ...point, x: point.x + outX * liftM, z: point.z + outZ * liftM, outX, outZ, heightM: box.heightM }));
        face.slice(1).forEach((to, index) => {
          addSide(face[index] ?? to, to);
        });
      }
    }
  }

  const [minX, maxX] = [Math.min(...poolCorners.map(({ x }) => x)), Math.max(...poolCorners.map(({ x }) => x))];
  const [minZ, maxZ] = [Math.min(...poolCorners.map(({ z }) => z)), Math.max(...poolCorners.map(({ z }) => z))];
  const inReach = ({ x, z }: GroundPoint): boolean => x > minX && x < maxX && z > minZ && z < maxZ;
  for (const { apex, rim, heightM } of edges?.corners ?? []) {
    if (rim.some(inReach)) {
      const rings = cellsIn(Math.max(...rim.map(({ x, z }) => Math.hypot(x - apex.x, z - apex.z))));
      addTop(
        rim.map(({ x, z }) =>
          Array.from({ length: rings + 1 }, (_ring, ring) => lightOn(apex.x + ((x - apex.x) * ring) / rings, apex.z + ((z - apex.z) * ring) / rings)),
        ),
        heightM,
      );
    }
  }
  // 路緣的正面微微往後斜，貼著底下那條線就不會共面。
  for (const face of edges?.faces ?? []) {
    face.forEach((to, index) => {
      const from = face[index - 1];
      if (from !== undefined && (inReach(from) || inReach(to))) {
        addSide({ ...from, ...lightOn(from.x, from.z) }, { ...to, ...lightOn(to.x, to.z) });
      }
    });
  }
  return patches;
}

export interface RaisedPoolLight {
  /** 加進場景的網格（世界座標）。 */
  readonly mesh: Mesh;
  /** 依車的位置重填貼片；車與倒車燈都沒變就什麼都不做。 */
  update(pose: VehiclePlacement, reversing: boolean): void;
}

const VERTICES_PER_PATCH = 4;
const INDICES_PER_PATCH = 6;
/** 與貼地的光斑同一個順位：排在標線、輪胎痕之後畫。 */
const PATCH_RENDER_ORDER = 2;

/**
 * 建立「光斑打在路緣上」的貼片。這個畫質級別沒有貼地光斑（low）或場景裡沒有矮東西就回傳 undefined。
 * @param boxes 場景裡的路緣石、車擋、人行道（世界座標）
 * @param hdr 這個級別是不是走高動態範圍的後製鏈（決定亮度，與貼地光斑相同）
 * @param edges 有基地資料的關卡才給：路緣實際的路線
 */
export function createRaisedPoolLight(
  boxes: readonly RaisedBox[],
  settings: HeadlightQualitySettings,
  hdr: boolean,
  poolScale = 1,
  edges?: RaisedEdges,
): RaisedPoolLight | undefined {
  if (!settings.groundPool || boxes.length === 0) {
    return undefined;
  }
  const maxPatches = RAISED.maxPatches;
  const positions = new Float32Array(maxPatches * VERTICES_PER_PATCH * 3);
  const colors = new Float32Array(maxPatches * VERTICES_PER_PATCH * 3);
  const indices = new Uint16Array(maxPatches * INDICES_PER_PATCH);
  for (let patch = 0; patch < maxPatches; patch += 1) {
    const vertex = patch * VERTICES_PER_PATCH;
    indices.set(
      [vertex, vertex + 1, vertex + 2, vertex, vertex + 2, vertex + 3],
      patch * INDICES_PER_PATCH,
    );
  }
  const geometry = new BufferGeometry();
  const positionAttribute = new BufferAttribute(positions, 3).setUsage(DynamicDrawUsage);
  const colorAttribute = new BufferAttribute(colors, 3).setUsage(DynamicDrawUsage);
  geometry.setAttribute('position', positionAttribute);
  geometry.setAttribute('color', colorAttribute);
  geometry.setIndex(new BufferAttribute(indices, 1));
  geometry.setDrawRange(0, 0);

  // 亮度與貼地的光斑相同（poolScale 也是同一個倍率）：有真光源時只補一點形狀。
  const frontScale =
    (hdr ? CONFIG.poolBrightness.hdr : CONFIG.poolBrightness.direct) *
    (settings.spotLights > 0 ? CONFIG.poolWithLightScale : 1) *
    poolScale;
  const frontColor = new Color(CONFIG.color).multiplyScalar(frontScale);
  const reverseColor = new Color(CONFIG.reverseColor).multiplyScalar(
    hdr ? CONFIG.reverseBrightness.hdr : CONFIG.reverseBrightness.direct,
  );

  const mesh = new Mesh(
    geometry,
    new MeshBasicMaterial({
      color: 0xffffff,
      vertexColors: true,
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
      fog: false,
      toneMapped: false,
      // 立面的貼片從兩側都看得到（鏡頭可能在路緣的任何一邊）。
      side: DoubleSide,
      // 貼片與路緣的面幾乎共面：往鏡頭推一點，不閃。
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -4,
    }),
  );
  mesh.name = 'headlightRaisedPool';
  mesh.renderOrder = PATCH_RENDER_ORDER;
  mesh.frustumCulled = false;
  mesh.userData[SKIP_AMBIENT_OCCLUSION] = true;
  mesh.userData[SKIP_GROUND_REFLECTION] = true;

  let shown: { x: number; z: number; headingRad: number; reversing: boolean } | undefined;
  return {
    mesh,
    update(pose, reversing) {
      if (
        shown !== undefined &&
        shown.x === pose.x &&
        shown.z === pose.z &&
        shown.headingRad === pose.headingRad &&
        shown.reversing === reversing
      ) {
        return;
      }
      shown = { x: pose.x, z: pose.z, headingRad: pose.headingRad, reversing };
      const patches = raisedLightPatches(boxes, pose, reversing, maxPatches, edges);
      patches.forEach((patch, patchIndex) => {
        patch.corners.forEach((corner, cornerIndex) => {
          const offset = (patchIndex * VERTICES_PER_PATCH + cornerIndex) * 3;
          positions[offset] = corner.x;
          positions[offset + 1] = corner.y;
          positions[offset + 2] = corner.z;
          colors[offset] = frontColor.r * corner.front + reverseColor.r * corner.reverse;
          colors[offset + 1] = frontColor.g * corner.front + reverseColor.g * corner.reverse;
          colors[offset + 2] = frontColor.b * corner.front + reverseColor.b * corner.reverse;
        });
      });
      positionAttribute.needsUpdate = true;
      colorAttribute.needsUpdate = true;
      geometry.setDrawRange(0, patches.length * INDICES_PER_PATCH);
    },
  };
}
