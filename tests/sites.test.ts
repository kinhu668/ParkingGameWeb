// 有基地資料（src/sites/）的每一關：畫出來的路緣就是撞得到的邊、車開不過去的地方都看得到擋著什麼、路緣漆照規則、
// 高起來的東西都在車開不到的地方，貼地的水泥與漆不會浮起來。不開 WebGL。
import { Box3, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, SRGBColorSpace, Vector3, type BufferAttribute, type Object3D } from 'three';
import { describe, expect, test } from 'vitest';
import { ftToM, mToFt } from '../src/core/units';
import { obbCorners, obbFromFt, obbsOverlap, type Obb, type ObbFt } from '../src/level/collision';
import { siteObstacles } from '../src/level/siteObstacles';
import { CURB_HEIGHT_FT, traceCurb, type CurbSample } from '../src/sites/curbPath';
import { createObstacleMeshes } from '../src/props/obstacleMeshes';
import type { PropPlacement } from '../src/props/lotLayout';
import { furnitureFootFt, raisedEdgesM, raisedRectsM } from '../src/props/site';
import { treePits } from '../src/props/siteBlocks';
import { SITE_BUILDING_IDS, createSiteBuilding, loadSiteBuildings } from '../src/props/siteBuildings';
import { createSiteGround, treeWells } from '../src/props/siteGround';
import { createSiteLayout, createSiteProps } from '../src/props/siteLayout';
import { createSitePlanting } from '../src/props/sitePlanting';
import { createSiteSigns } from '../src/props/siteSigns';
import { createStreetFurniture } from '../src/props/streetFurniture';
import { QUALITY_LEVELS } from '../src/render/quality';
import { GROUND_MARKING_CONFIG, HEADLIGHT_CONFIG, QUALITY_PRESETS } from '../src/render/renderConfig';
import { WEATHER_PRESETS } from '../src/render/weatherPresets';
import { sectionOf, type BlockPlan, type CurbRun, type LineFt, type PointFt, type SitePlan, type StreetPlan } from '../src/sites/sitePlan';
import type { ObstacleType } from '../src/level/obstacleTypes';
import { carModelDimsM } from '../src/vehicle/carModels';
import { PLAYER_CARS } from '../src/vehicle/playerCars';
import { reachOf } from './reach';
import { distanceToShape } from './shapes';
import { SITE_LEVELS } from './siteLevels';

// 每一棟房子的程式在遊戲裡是玩到那一關才下載；測試先全部載好。
await loadSiteBuildings(SITE_BUILDING_IDS);

interface Rect {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

/** 地面字與箭頭的寬、長（英尺；props/siteSigns.ts、props/paving.ts）。 */
const MARK_SIZE_FT = { stop: [6, 8], access: [4, 4], noParking: [7, 3.4], arrow: [2.6, 7] } as const;

/** 點在矩形裡多深（負的 = 在外面多遠）。 */
const depthIn = (rect: Rect, x: number, z: number): number =>
  Math.min(x - rect.minX, rect.maxX - x, z - rect.minZ, rect.maxZ - z);

/** 點到線段的距離。 */
function distanceTo([x0, z0, x1, z1]: LineFt, x: number, z: number): number {
  const [dx, dz] = [x1 - x0, z1 - z0];
  const length = dx * dx + dz * dz;
  const t = length === 0 ? 0 : Math.min(1, Math.max(0, ((x - x0) * dx + (z - z0) * dz) / length));
  return Math.hypot(x - x0 - dx * t, z - z0 - dz * t);
}

/** 點在車格（或車）裡：回傳離中心多遠（橫向、縱向；縱向往車頭那一端為正）。 */
function within(box: ObbFt, x: number, z: number): { readonly across: number; readonly along: number } {
  const turn = (box.headingDeg * Math.PI) / 180;
  const [dx, dz] = [x - box.centerXFt, z - box.centerZFt];
  return { across: dx * Math.cos(turn) + dz * Math.sin(turn), along: dx * Math.sin(turn) - dz * Math.cos(turn) };
}

/** 碰撞盒：depth 是點在裡面多深（負的 = 在外面多遠）；sides 是四邊的兩端與往外的方向。 */
function solidBox(box: ObbFt) {
  const turn = (box.headingDeg * Math.PI) / 180;
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  const [halfWidth, halfLength] = [box.widthFt / 2, box.lengthFt / 2];
  const at = (across: number, along: number): readonly [number, number] => [box.centerXFt + across * cos + along * sin, box.centerZFt + across * sin - along * cos];
  const side = (a: readonly [number, number], b: readonly [number, number], outX: number, outZ: number) => ({ line: [...a, ...b] as LineFt, outX, outZ });
  return {
    depth: (x: number, z: number): number => {
      const [dx, dz] = [x - box.centerXFt, z - box.centerZFt];
      return Math.min(halfWidth - Math.abs(dx * cos + dz * sin), halfLength - Math.abs(dx * sin - dz * cos));
    },
    sides: [
      side(at(-halfWidth, -halfLength), at(-halfWidth, halfLength), -cos, -sin),
      side(at(halfWidth, -halfLength), at(halfWidth, halfLength), cos, sin),
      side(at(-halfWidth, halfLength), at(halfWidth, halfLength), sin, -cos),
      side(at(-halfWidth, -halfLength), at(halfWidth, -halfLength), -sin, cos),
    ],
  };
}

function meshesOf(root: Object3D): Mesh[] {
  const meshes: Mesh[] = [];
  root.traverse((object) => {
    if (object instanceof Mesh) {
      meshes.push(object);
    }
  });
  return meshes;
}

/** 每一個網格與它的世界矩陣；實例化的網格每一個實例一次。 */
function* placedMeshes(root: Object3D): Generator<{ readonly mesh: Mesh; readonly matrix: Matrix4 }> {
  root.updateMatrixWorld(true);
  for (const mesh of meshesOf(root)) {
    const count = mesh instanceof InstancedMesh ? mesh.count : 1;
    for (let instance = 0; instance < count; instance += 1) {
      const matrix = mesh.matrixWorld.clone();
      if (mesh instanceof InstancedMesh) {
        mesh.getMatrixAt(instance, matrix);
        matrix.premultiply(mesh.matrixWorld);
      }
      yield { mesh, matrix };
    }
  }
}

/** 網格的每一個頂點（英尺、世界座標）。 */
function* verticesOf(root: Object3D): Generator<{ readonly name: string; readonly x: number; readonly y: number; readonly z: number }> {
  const at = new Vector3();
  for (const { mesh, matrix } of placedMeshes(root)) {
    const position = mesh.geometry.getAttribute('position');
    for (let index = 0; index < position.count; index += 1) {
      at.fromBufferAttribute(position, index).applyMatrix4(matrix);
      yield { name: mesh.name, x: mToFt(at.x), y: mToFt(at.y), z: mToFt(at.z) };
    }
  }
}

/** 長的邊中間，每一呎一點（英尺、世界座標）：從牆拉到牆的樑，頂點都在牆裡，中間那一段才在車道上面。碰不到 space 的邊不看。 */
function* edgePointsOf(root: Object3D, space: Box3): Generator<{ readonly name: string; readonly x: number; readonly y: number; readonly z: number }> {
  const corners = [new Vector3(), new Vector3(), new Vector3()] as const;
  const at = new Vector3();
  const edge = new Box3();
  for (const { mesh, matrix } of placedMeshes(root)) {
    const position = mesh.geometry.getAttribute('position');
    const index = mesh.geometry.getIndex();
    for (let first = 0; first < (index ?? position).count; first += 3) {
      corners.forEach((corner, offset) => corner.fromBufferAttribute(position, index?.getX(first + offset) ?? first + offset).applyMatrix4(matrix).multiplyScalar(mToFt(1)));
      for (const [side, from] of corners.entries()) {
        const to = corners[(side + 1) % 3] ?? from;
        const steps = edge.setFromPoints([from, to]).intersectsBox(space) ? Math.ceil(from.distanceTo(to)) : 0;
        for (let step = 1; step < steps; step += 1) {
          at.lerpVectors(from, to, step / steps);
          yield { name: mesh.name, x: at.x, y: at.y, z: at.z };
        }
      }
    }
  }
}

/** 一群模型在兩個高度（英尺）之間的部分，從上往下看的輪廓：回傳「離 (x, z) rangeFt 以內有沒有東西」。 */
function bandOf(roots: readonly Object3D[], lowFt: number, highFt: number): (x: number, z: number, rangeFt: number) => boolean {
  const cell = 2;
  const cells = new Map<string, LineFt[]>();
  const corners = [new Vector3(), new Vector3(), new Vector3()] as const;
  const add = (line: LineFt): void => {
    const [x0, z0, x1, z1] = line;
    for (let column = Math.floor(Math.min(x0, x1) / cell); column <= Math.floor(Math.max(x0, x1) / cell); column += 1) {
      for (let row = Math.floor(Math.min(z0, z1) / cell); row <= Math.floor(Math.max(z0, z1) / cell); row += 1) {
        const key = `${column},${row}`;
        cells.set(key, [...(cells.get(key) ?? []), line]);
      }
    }
  };
  /** 凸多邊形只留一邊：side 是 1 = height 以上、−1 = 以下。 */
  const keep = (face: readonly Vector3[], height: number, side: 1 | -1): Vector3[] =>
    face.flatMap((from, index) => {
      const to = face[(index + 1) % face.length] ?? from;
      const [a, b] = [side * (from.y - height), side * (to.y - height)];
      return [...(a >= 0 ? [from] : []), ...(a >= 0 === b >= 0 ? [] : [from.clone().lerp(to, a / (a - b))])];
    });
  for (const { mesh, matrix } of roots.flatMap((root) => [...placedMeshes(root)])) {
    const position = mesh.geometry.getAttribute('position') as BufferAttribute;
    const index = mesh.geometry.getIndex();
    for (let at = 0; at < (index ?? position).count; at += 3) {
      corners.forEach((corner, offset) => corner.fromBufferAttribute(position, index?.getX(at + offset) ?? at + offset).applyMatrix4(matrix).multiplyScalar(mToFt(1)));
      const heights = corners.map(({ y }) => y);
      if (Math.max(...heights) < lowFt || Math.min(...heights) > highFt) {
        continue;
      }
      const face = keep(keep(corners, lowFt, 1), highFt, -1);
      face.forEach((from, side) => {
        const to = face[(side + 1) % face.length] ?? from;
        add([from.x, from.z, to.x, to.z]);
      });
    }
  }
  return (x, z, rangeFt) => {
    for (let column = Math.floor((x - rangeFt) / cell); column <= Math.floor((x + rangeFt) / cell); column += 1) {
      for (let row = Math.floor((z - rangeFt) / cell); row <= Math.floor((z + rangeFt) / cell); row += 1) {
        if (cells.get(`${column},${row}`)?.some((line) => distanceTo(line, x, z) < rangeFt) === true) {
          return true;
        }
      }
    }
    return false;
  };
}

/** 從上往下看的高度圖（英尺）：每一格是格子中心最高的那一面；蓋不到的是 0。 */
function heightMap(meshes: readonly Mesh[], area: Rect, cell: number) {
  const [columns, rows] = [Math.ceil((area.maxX - area.minX) / cell), Math.ceil((area.maxZ - area.minZ) / cell)];
  const heights = new Float32Array(columns * rows);
  /** 蓋到 [low, high] 的格子：第幾格到第幾格。 */
  const span = (low: number, high: number, from: number, count: number): readonly [number, number] => [
    Math.max(0, Math.floor((low - from) / cell)),
    Math.min(count - 1, Math.floor((high - from) / cell)),
  ];
  for (const { geometry } of meshes) {
    const [position, index] = [geometry.getAttribute('position'), geometry.getIndex()];
    const corner = (at: number): readonly [number, number, number] => {
      const vertex = index?.getX(at) ?? at;
      return [mToFt(position.getX(vertex)), mToFt(position.getY(vertex)), mToFt(position.getZ(vertex))];
    };
    for (let at = 0; at < (index ?? position).count; at += 3) {
      const [a, b, c] = [corner(at), corner(at + 1), corner(at + 2)];
      const area2 = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]);
      if (Math.abs(area2) < 1e-9) {
        continue;
      }
      const [left, right] = span(Math.min(a[0], b[0], c[0]), Math.max(a[0], b[0], c[0]), area.minX, columns);
      const [top, bottom] = span(Math.min(a[2], b[2], c[2]), Math.max(a[2], b[2], c[2]), area.minZ, rows);
      for (let row = top; row <= bottom; row += 1) {
        for (let column = left; column <= right; column += 1) {
          const [x, z] = [area.minX + (column + 0.5) * cell - c[0], area.minZ + (row + 0.5) * cell - c[2]];
          const u = ((b[2] - c[2]) * x + (c[0] - b[0]) * z) / area2;
          const v = ((c[2] - a[2]) * x + (a[0] - c[0]) * z) / area2;
          if (u > -1e-6 && v > -1e-6 && u + v < 1 + 1e-6) {
            const cellIndex = row * columns + column;
            heights[cellIndex] = Math.max(heights[cellIndex] ?? 0, u * a[1] + v * b[1] + (1 - u - v) * c[1]);
          }
        }
      }
    }
  }
  return { columns, rows, at: (column: number, row: number): number => heights[row * columns + column] ?? 0 };
}

/** 點在多邊形（花圃的外框）裡面。 */
function insideOutline(outline: readonly PointFt[], x: number, z: number): boolean {
  let inside = false;
  outline.forEach((a, index) => {
    const b = outline[(index + 1) % outline.length] ?? a;
    if (a.z > z !== b.z > z && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) {
      inside = !inside;
    }
  });
  return inside;
}

/** 街道座標（沿街、離停車場多遠）換成世界座標。 */
const onStreet = ({ side }: StreetPlan, along: number, out: number): PointFt =>
  side === 'south' ? { x: along, z: out } : { x: -out, z: along };

/** 停車場旁邊的街看得到的邊：這一側的路緣（車道開口除外），與中央分隔島（沒有的話是對面的路緣）。 */
function streetEdges({ street }: SitePlan): LineFt[] {
  if (street === null) {
    return [];
  }
  const line = (from: number, to: number, out: number): LineFt => {
    const [a, b] = [onStreet(street, from, out), onStreet(street, to, out)];
    return [a.x, a.z, b.x, b.z];
  };
  const openings = [...street.driveways].sort((a, b) => a[0] - b[0]);
  const { end = 420 } = street;
  const curbs = [...openings, [end, end] as const].map(([to], index) => line(openings[index - 1]?.[1] ?? -420, to, street.curb));
  const { median, farCurb } = sectionOf(street);
  return [...curbs, line(-420, end, street.curb + (median?.[0] ?? farCurb))];
}

/** 相鄰兩個截面之間的線段。 */
const segmentsOf = (samples: readonly CurbSample[]): LineFt[] =>
  samples.slice(1).map((sample, index) => [samples[index]?.x ?? sample.x, samples[index]?.z ?? sample.z, sample.x, sample.z]);

/** 街廓的外框：路緣走一趟，再從背後繞回來。 */
const blockOutline = ({ curbs, back = [] }: BlockPlan): PointFt[] => [...curbs.flatMap(({ points }) => traceCurb(points)), ...back];

const boxOf = ({ x, z, headingRad, sizeX, sizeZ }: PropPlacement): Obb => ({ x, z, headingRad, halfWidthM: sizeX / 2, halfLengthM: sizeZ / 2 });

/** 車開得到的地方，建築離地多高才不算擋路：一般是雨棚（14 ft）；車庫的門與樑、電影院的樓下、停車場大樓的入口、樓梯間門口的招牌、得來速的限高桿、昭和商店街店門口的燈籠、旅館的門廊、停車塔的門比較低。 */
const HEADROOM_FT: Readonly<Record<string, number>> = { w1_l08: 7, w1_l10: 10, w1_l09: 11, w3_l01: 8, w3_l03: 7, w3_l04: 10, w3_l06: 8, w4_l07: 9, w5_l03: 5.3, w5_l04: 11, w5_l05: 9.8, w5_l06: 6 };
/** 車頭伸得進去的地方，在它上方的東西：車庫牆上的儲物櫃、店門口的暖簾、旅館門廊的石階上站著的番頭與掛著的燈籠。範圍與離地多高。 */
const OVER_HOOD: Readonly<Record<string, { readonly rect: Rect; readonly low: number }>> = {
  w3_l03: { rect: { minX: 23.3, maxX: 27, minZ: -26.5, maxZ: -18 }, low: 4.55 },
  w5_l03: { rect: { minX: 12, maxX: 77, minZ: 10.1, maxZ: 12.5 }, low: 4.6 },
  w5_l05: { rect: { minX: 67.9, maxX: 77.4, minZ: -8.9, maxZ: 8.9 }, low: 4 },
};

/** 日本的關，車開的就是街：街往外繼續，邊界的那一段沒有東西擋著。 */
const STREET_ENDS: Readonly<Record<string, readonly LineFt[]>> = {
  w5_l01: [[-120, 52.2, -120, 78.44], [100, 52.2, 100, 78.44]],
  w5_l02: [[-13.9, -92, 7.4, -92], [-13.9, 96, 7.4, 96]],
  w5_l03: [[-74, -10.2, -74, 10.2], [96, -10.2, 96, 10.2]],
  w5_l04: [[30, -78, 75.9, -78], [30, 100, 75.9, 100]],
  w5_l05: [[-13.6, 111.55, -2.8, 111.55]],
  w5_l06: [[26.6, -72.18, 44.7, -72.18], [26.6, 111.55, 44.7, 111.55]],
  w5_l07: [[-33.63, 91.86, 33.63, 91.86], ...[-33.63, 33.63].flatMap((x): LineFt[] => [[x, 62.34, x, 91.86], [x, -85.3, x, -60.7]])],
};

test('有基地資料的關：五個世界的每一關', () => {
  expect(SITE_LEVELS.map(({ id }) => id)).toEqual(['w1_l01', 'w1_l02', 'w1_l03', 'w1_l04', 'w1_l08', 'w1_l10', 'w1_l05', 'w1_l09', 'w2_l01', 'w2_l03', 'w2_l04', 'w3_l01', 'w3_l04', 'w3_l03', 'w3_l06', 'w4_l01', 'w4_l02', 'w4_l03', 'w4_l04', 'w4_l05', 'w4_l06', 'w4_l07', 'w5_l01', 'w5_l02', 'w5_l03', 'w5_l04', 'w5_l05', 'w5_l06', 'w5_l07']);
  // 街道本身就是能開的地方：街廓只有這種關有；日本的街，人行道與路緣一塊一塊給。
  for (const { id, level, plan } of SITE_LEVELS) {
    expect(plan.blocks.length > 0, id).toBe(plan.street === null && plan.japan === undefined && level.environment !== 'parking_garage');
  }
});

test('基地裡擺著的車都停在格子裡，車底下沒有線', () => {
  for (const { id, plan } of SITE_LEVELS) {
    const lines = plan.stripes.map(({ line: [x0, z0, x1, z1], width }) =>
      obbFromFt({ centerXFt: (x0 + x1) / 2, centerZFt: (z0 + z1) / 2, widthFt: width, lengthFt: Math.hypot(x1 - x0, z1 - z0), headingDeg: (Math.atan2(x1 - x0, z0 - z1) * 180) / Math.PI }),
    );
    for (const { x, z, headingDeg } of plan.cars) {
      const under = obbFromFt({ centerXFt: x, centerZFt: z, widthFt: 4, lengthFt: 12, headingDeg });
      expect(lines.filter((line) => obbsOverlap(line, under)), `${id} (${x}, ${z})`).toEqual([]);
    }
  }
});

test('1-5：每一扇車庫門前面的水泥上都沒有停車，也沒有畫車格', () => {
  const { level, plan } = SITE_LEVELS.find(({ id }) => id === 'w1_l08') ?? { level: undefined, plan: undefined };
  // 門前的水泥 7 ft 深；停皮卡的那一格深得多。
  const aprons = (plan?.walks ?? []).filter(({ flush, rect: [x0, , x1] }) => flush === true && x1 - x0 < 8);
  expect(aprons.length).toBe(3);
  const parked = [...(level?.obstaclesFt ?? []).filter(({ type }) => type === 'parked_car'), ...(level?.stallsFt ?? [])].map(obbFromFt);
  expect(parked.length).toBeGreaterThan(10);
  for (const { rect: [x0, z0, x1, z1] } of aprons) {
    const apron = obbFromFt({ centerXFt: (x0 + x1) / 2, centerZFt: (z0 + z1) / 2, widthFt: x1 - x0, lengthFt: z1 - z0, headingDeg: 0 });
    expect(parked.filter((box) => obbsOverlap(box, apron)), `(${x0}, ${z0})`).toEqual([]);
  }
});

describe.each(SITE_LEVELS)('$id', ({ level, plan }) => {
  const { boundsFt } = level;
  if (boundsFt === undefined) {
    throw new Error(`${level.id} 沒有邊界`);
  }
  const LOT: Rect = { minX: boundsFt.minXFt, maxX: boundsFt.maxXFt, minZ: boundsFt.minZFt, maxZ: boundsFt.maxZFt };
  const split = level.layout.terrain?.split;
  /** 錯層的車庫，建築照真的高度做：這一點的地面多高（英尺）。別的關，模型是平的，畫的時候才貼到坡上。 */
  const floorFt = (x: number, z: number): number => (split === undefined ? 0 : mToFt(split.ground.heightAt(ftToM(x), ftToM(z))));
  /** 不會動的碰撞盒：花圃與人行道，牆與柱子，建築一起畫的一棧板一棧板的貨。 */
  const boxesOf = (types: readonly ObstacleType[]) => level.obstaclesFt.filter(({ type }) => types.includes(type)).map(solidBox);
  const WALLS = boxesOf(['wall', 'garage_column', 'pallet', 'snow_bank']);
  const ISLANDS = [...boxesOf(['lamp_island']), ...WALLS];
  /** 這一點離「撞得到的東西」還有多遠：正的 = 在車開得到的地方，負的 = 在碰撞盒裡或邊界外多深。 */
  const freeFt = (x: number, z: number): number =>
    Math.min(depthIn(LOT, x, z), ...ISLANDS.map(({ depth }) => -depth(x, z)));
  /** 停車場的路緣，或街廓的（隔著路口的不算）。 */
  const CURBS = [...plan.curbs, ...plan.blocks.filter(({ far }) => far === undefined).flatMap(({ curbs }) => curbs)];
  /** 街邊的花圃與樹穴。 */
  const PLANTERS = [...plan.planters, ...treePits(plan)].map((outline) => traceCurb(outline, { closed: true }));
  /** 挖馬路的工地外面的一圈交通錐，頭尾靠著路緣。 */
  const CONES = plan.furniture.some(({ kind }) => kind === 'roadWork') ? level.obstaclesFt.filter(({ type }) => type === 'cone') : [];
  const fenced = (x: number, z: number): boolean => insideOutline(CONES.map((cone) => ({ x: cone.centerXFt, z: cone.centerZFt })), x, z);
  /** 從起點真的開得到的地方：被停著的車堵死的那一段、交通錐圍起來的地方不算。 */
  const reach = reachOf(level, fenced);
  /** 同上，但車怎麼樣都碰不到的地方（圍起來的院子）一律當成在裡面。 */
  const openFt = (x: number, z: number): number => (reach.touches(x, z) ? freeFt(x, z) : -Infinity);
  /** 車道的開口（停車場大樓的入口）：與路面齊平，車開得過去。 */
  const openings = plan.ramps.filter(({ parallel }) => parallel === true);
  const inOpening = (x: number, z: number): boolean => openings.some((ramp) => Math.abs(x - ramp.x) <= ramp.half && (ramp.up === 'south' ? z >= ramp.z : z <= ramp.z));
  /** 日本的車道開口：路緣降到與路面齊平，車從上面開過去；兩旁的人行道斜下去，看得出來到哪裡。 */
  const lowered = ({ height }: CurbSample): boolean => plan.japan !== undefined && height < CURB_HEIGHT_FT - 1e-6;
  const wings = plan.walks.flatMap(({ rect: [x0, z0, x1, z1], heights }): LineFt[] =>
    heights === undefined ? [] : [[x0, z0, x1, z0], [x0, z1, x1, z1], [x0, z0, x0, z1], [x1, z0, x1, z1]],
  );
  /** 只擋輪胎的東西上面：車輪擋、停車塔鐵板的擋邊、門廊的台階。 */
  const lowShapes = siteObstacles(plan, boundsFt).flatMap(({ shapes = [] }) => shapes.filter(({ low }) => low === true));
  const onLowThing = (x: number, z: number): boolean => lowShapes.some(({ points }) => distanceToShape({ x: ftToM(x), z: ftToM(z) }, points) < ftToM(0.1));
  /** 在可以開的範圍的邊上或裡面（鄰居的停車場不算）。 */
  const ours = (x: number, z: number): boolean => depthIn(LOT, x, z) > -1.3;

  test.runIf(CONES.length > 0)('交通錐與交通錐之間比車窄：車開不進工地', () => {
    const { bodyWidthM } = PLAYER_CARS[level.vehicle];
    CONES.slice(1).forEach((cone, index) => {
      const last = CONES[index] ?? cone;
      const gap = Math.hypot(cone.centerXFt - last.centerXFt, cone.centerZFt - last.centerZFt) - cone.widthFt;
      expect(gap, `第 ${index + 2} 個`).toBeLessThan(mToFt(bodyWidthM));
    });
  });

  test('同一關的車，車牌號碼都不一樣', () => {
    const platesOf = (scene: Object3D): string[] => {
      const plates: string[] = [];
      scene.traverse(({ userData }) => plates.push(...((userData['plates'] as string[] | undefined) ?? [])));
      return plates;
    };
    const props = QUALITY_PRESETS.high.props;
    const plates = [...platesOf(createObstacleMeshes(level, 'low')), ...platesOf(createSiteProps(createSiteLayout(plan, props), props, false))];
    // 停車塔那一關路上沒有別的車。
    const others = plan.cars.length + level.obstaclesFt.filter(({ type }) => type === 'parked_car').length;
    expect(plates.length > 0).toBe(others > 0);
    expect(new Set(plates).size).toBe(plates.length);
  });

  test.runIf(level.goal === 'exit')('EXIT 牌立在出口右手邊的路緣後面：牌面不伸到車道上，也不挨著別的東西', () => {
    const { exitSign } = plan;
    if (exitSign === undefined) {
      throw new Error('沒有 EXIT 牌');
    }
    const { x, z, headingRad, widthM, lengthM } = level.layout.spot;
    const [widthFt, lengthFt] = [mToFt(widthM), mToFt(lengthM)];
    const { across, along } = within({ centerXFt: mToFt(x), centerZFt: mToFt(z), widthFt, lengthFt, headingDeg: (headingRad * 180) / Math.PI }, exitSign.x, exitSign.z);
    expect(Math.abs(along)).toBeLessThanOrEqual(lengthFt / 2);
    expect(across - widthFt / 2).toBeGreaterThan(1);
    expect(across - widthFt / 2).toBeLessThan(12);
    const half = GROUND_MARKING_CONFIG.sign.widthFt / 2;
    for (const edge of [-half, 0, half]) {
      expect(openFt(exitSign.x + Math.cos(headingRad) * edge, exitSign.z + Math.sin(headingRad) * edge)).toBeLessThanOrEqual(-1);
    }
    for (const other of [...plan.posts, ...plan.trees, ...plan.lamps, ...plan.furniture]) {
      expect(Math.hypot(other.x - exitSign.x, other.z - exitSign.z), `(${other.x}, ${other.z})`).toBeGreaterThan(2.5);
    }
  });

  describe('路緣', () => {
    test('直線段與邊界、花圃的碰撞盒重合；圓角處最多差 1.3 ft', () => {
      // 街道的關只看車碰得到的地方：路口的大圓角被等停車標誌的車擋著。
      const near = (x: number, z: number): boolean => ours(x, z) && (plan.street !== null || reach.touches(x, z));
      const gapAt = (x: number, z: number): number => (near(x, z) && !inOpening(x, z) ? Math.abs(freeFt(x, z)) : 0);
      for (const { points } of CURBS) {
        const samples = traceCurb(points);
        samples.forEach((sample, index) => {
          const { x, z, inX, inZ, along } = sample;
          if (lowered(sample)) {
            return;
          }
          // 圓弧的中間也可能剛好朝正北、正東：直線上的點跟前一個或後一個同方向。
          const straight = [samples[index - 1], samples[index + 1]].some((other) => other !== undefined && other.inX * inX + other.inZ * inZ > 1 - 1e-9);
          if (straight && (Math.abs(inX) > 0.9999 || Math.abs(inZ) > 0.9999)) {
            expect(gapAt(x, z), `直線 (${x}, ${z})`).toBeLessThan(1e-6);
          } else {
            expect(gapAt(x, z), `圓角 (${x}, ${z})`).toBeLessThan(1.3);
          }
          // 斜的直線段（圓弧的一小段不到 2 ft）：關卡 JSON 的座標只到 0.01 ft。
          const next = samples[index + 1];
          if (next !== undefined && !lowered(next) && next.along - along > 2.2) {
            const [middleX, middleZ] = [(x + next.x) / 2, (z + next.z) / 2];
            expect(gapAt(middleX, middleZ), `線段中間 (${middleX}, ${middleZ})`).toBeLessThan(0.02);
          }
        });
      }
    });

    test('換漆的地方首尾相接；接不到別段的那一頭降到地面、頂到牆或柱子、接上街的盡頭，或在車開不到的地方', () => {
      const streetEnd = streetEdges(plan).map(([, , x, z]) => ({ x, z }));
      const ends = CURBS.flatMap(({ points }) => [points[0], points.at(-1)]).filter((end) => end !== undefined);
      for (const end of ends) {
        const joined = ends.filter((other) => Math.hypot(other.x - end.x, other.z - end.z) < 1e-6).length > 1;
        const meetsWall = WALLS.some(({ depth }) => Math.abs(depth(end.x, end.z)) < 1e-6);
        const meetsStreet = streetEnd.some(({ x, z }) => Math.hypot(x - end.x, z - end.z) < 1e-6);
        expect(joined || (end.height ?? 1) < 0.05 || meetsWall || meetsStreet || !ours(end.x, end.z), `(${end.x}, ${end.z})`).toBe(true);
      }
    });

    test('轉角是圓弧：相鄰兩點的方向最多差 7.5 度', () => {
      for (const { points } of CURBS) {
        const samples = traceCurb(points);
        samples.slice(1).forEach((sample, index) => {
          const previous = samples[index];
          const turn = previous === undefined ? 1 : previous.inX * sample.inX + previous.inZ * sample.inZ;
          expect(turn).toBeGreaterThan(Math.cos((7.6 * Math.PI) / 180));
        });
      }
    });

    test.runIf(plan.street !== null)('停車場裡：面向車道的漆紅（上下客的漆白），貼著車格與無障礙通道的不漆', () => {
      const stalls = [...level.stallsFt, ...(level.goal === 'park' ? [level.spotFt] : [])];
      const blue = plan.stripes.filter(({ color }) => color === 'blue');
      /** 這裡算不算在車格裡：離車格（靠走道的 4.6 ft 不算）5 ft、離藍線 4 ft 以內。 */
      const beside = (x: number, z: number): boolean =>
        blue.some(({ line }) => distanceTo(line, x, z) < 4) ||
        stalls.some((stall) => {
          const { across, along } = within(stall, x, z);
          const [side, front] = [Math.abs(across) - stall.widthFt / 2, Math.abs(along + 2.3 * laneEnd(stall)) - (stall.lengthFt - 4.6) / 2];
          return Math.hypot(Math.max(side, 0), Math.max(front, 0)) < 5;
        });
      /** 車格靠走道的是車頭那一端（1）還是車尾那一端（−1）：另一端頂著路緣或對面的車格。 */
      const laneEnd = (stall: ObbFt): number => {
        const turn = (stall.headingDeg * Math.PI) / 180;
        const reach = stall.lengthFt / 2 + 3;
        const [x, z] = [stall.centerXFt + Math.sin(turn) * reach, stall.centerZFt - Math.cos(turn) * reach];
        const taken = freeFt(x, z) < 0 || stalls.some((other) => {
          const { across, along } = within(other, x, z);
          return Math.abs(across) < other.widthFt / 2 && Math.abs(along) < other.lengthFt / 2;
        });
        return taken ? -1 : 1;
      };
      const wrong: string[] = [];
      for (const { paint, points } of plan.curbs) {
        const samples = traceCurb(points);
        samples.slice(1).forEach((to, index) => {
          const from = samples[index] ?? to;
          const length = to.along - from.along;
          // 換漆的地方與轉角附近兩種都對。
          for (let step = 4; step < length - 4; step += 2) {
            const t = step / length;
            // 往車道那一側 2 ft。
            const [x, z] = [from.x + (to.x - from.x) * t - to.inX * 2, from.z + (to.z - from.z) * t - to.inZ * 2];
            if (ours(x, z) && beside(x, z) !== (paint === 'plain')) {
              wrong.push(`${paint} (${x.toFixed(1)}, ${z.toFixed(1)})`);
            }
          }
        });
      }
      expect(wrong).toEqual([]);
    });
  });

  test.each(QUALITY_LEVELS)('%s：開得到的範圍，每一段邊都看得到擋著什麼（路緣、分隔島、車、牆）', (quality) => {
    const detail = QUALITY_PRESETS[quality].props.meshDetail;
    const buildings = plan.buildings.map((building) => createSiteBuilding(building, { detail, lampsLit: false }));
    // 保險桿到引擎蓋的高度（牆、閘桿、鐵鍊）；錯層的車庫，上半層與下半層各一張。車庫裡面的安全島是建築畫的：路緣的高度。
    const [lower, upper] = [0, mToFt(split?.riseM ?? 0)].map((floor) => bandOf(buildings, floor + 1, floor + 3.5));
    const kerbs = bandOf(buildings, 0.2, CURB_HEIGHT_FT);
    const walls: typeof lower = (x, z, rangeFt) => (split !== undefined && z < mToFt(split.edgeZ) ? upper : lower)?.(x, z, rangeFt) ?? false;
    const cars = createSiteLayout(plan, QUALITY_PRESETS[quality].props).parkedCars.map((car) => {
      const corners = obbCorners(boxOf(car)).map(({ x, z }) => ({ x: mToFt(x), z: mToFt(z) }));
      return corners.map((corner, index): LineFt => {
        const next = corners[(index + 1) % corners.length] ?? corner;
        return [corner.x, corner.z, next.x, next.z];
      });
    });
    const solid = level.obstaclesFt.filter(({ type }) => !['lamp_island', 'wall', 'garage_column', 'pallet', 'snow_bank'].includes(type));
    const edges = [...CURBS.flatMap(({ points }) => segmentsOf(traceCurb(points))), ...streetEdges(plan), ...wings, ...(STREET_ENDS[level.id] ?? [])];
    const covered = (x: number, z: number): boolean =>
      edges.some((line) => distanceTo(line, x, z) < 1.35 && !inOpening(x, z)) ||
      plan.bollards.some((bollard) => Math.hypot(bollard.x - x, bollard.z - z) < 1.35) ||
      walls(x, z, 1.35) ||
      cars.some((sides) => sides.some((line) => distanceTo(line, x, z) < 0.6));
    const reachable = (x: number, z: number): boolean =>
      freeFt(x, z) > 0.3 &&
      reach.touches(x, z) &&
      !solid.some((box) => {
        const { across, along } = within(box, x, z);
        return Math.abs(across) < box.widthFt / 2 && Math.abs(along) < box.lengthFt / 2;
      });
    // 邊界的四邊往內看、花圃的四邊往外看，每半呎一點。車寬 6 ft：更窄的縫開不進去。
    const invisible: string[] = [];
    const lot = solidBox({ centerXFt: (LOT.minX + LOT.maxX) / 2, centerZFt: (LOT.minZ + LOT.maxZ) / 2, widthFt: LOT.maxX - LOT.minX, lengthFt: LOT.maxZ - LOT.minZ, headingDeg: 0 });
    for (const { line: [x0, z0, x1, z1], outX, outZ, kerb } of [
      ...lot.sides.map((side) => ({ ...side, outX: -side.outX, outZ: -side.outZ, kerb: false })),
      ...boxesOf(['lamp_island']).flatMap(({ sides }) => sides.map((side) => ({ ...side, kerb: true }))),
      ...WALLS.flatMap(({ sides }) => sides.map((side) => ({ ...side, kerb: false }))),
    ]) {
      const steps = Math.round(Math.hypot(x1 - x0, z1 - z0) * 2);
      let gap = 0;
      for (let step = 0; step <= steps; step += 1) {
        const [x, z] = [x0 + ((x1 - x0) * step) / steps, z0 + ((z1 - z0) * step) / steps];
        gap = covered(x, z) || (kerb && kerbs(x, z, 0.3)) || !reachable(x + outX * 0.5, z + outZ * 0.5) ? 0 : gap + 0.5;
        if (gap === 5.5) {
          invisible.push(`(${x.toFixed(1)}, ${z.toFixed(1)})`);
        }
      }
    }
    expect(invisible).toEqual([]);
    // 柱子與整板的貨比上面的 5 ft 窄：車碰得到的每一邊，中間都要真的有東西。
    const hollow = boxesOf(['garage_column', 'pallet']).flatMap(({ sides }) =>
      sides.flatMap(({ line: [x0, z0, x1, z1], outX, outZ }) => {
        const [x, z] = [(x0 + x1) / 2, (z0 + z1) / 2];
        return walls(x, z, 0.6) || !reachable(x + outX * 0.5, z + outZ * 0.5) ? [] : [`(${x.toFixed(1)}, ${z.toFixed(1)})`];
      }),
    );
    expect(hollow).toEqual([]);
  });

  test.runIf(level.environment === 'parking_garage')('車庫畫出來的地坪就是車開的地面，坡道上也是', () => {
    const floors = plan.buildings.flatMap((building) => meshesOf(createSiteBuilding(building, { detail: 'low', lampsLit: false }))).filter(({ name }) => name.endsWith('Floor'));
    expect(floors).toHaveLength(1);
    const map = heightMap(floors, LOT, 1);
    for (let row = 0; row < map.rows; row += 1) {
      for (let column = 0; column < map.columns; column += 1) {
        const [x, z] = [LOT.minX + column + 0.5, LOT.minZ + row + 0.5];
        if (openFt(x, z) > 0.1) {
          expect(Math.abs(map.at(column, row) - floorFt(x, z)), `(${x}, ${z})`).toBeLessThan(0.05);
        }
      }
    }
  });

  test('花圃與地面影子用的矮塊都在車開不到的地方', () => {
    for (const outline of plan.beds) {
      for (const { x, z, inX, inZ } of traceCurb(outline, { closed: true })) {
        // 往內 2 ft：不會跑到開得到的地方（圓角凸出去的那一點不算）。
        expect(freeFt(x + inX * 2, z + inZ * 2), `(${x}, ${z})`).toBeLessThan(0);
      }
    }
    for (const rect of raisedRectsM(plan)) {
      const corners = [[rect.minX, rect.minZ], [rect.maxX, rect.minZ], [rect.minX, rect.maxZ], [rect.maxX, rect.maxZ]] as const;
      for (const [x, z] of corners) {
        expect(freeFt(mToFt(x), mToFt(z)), `(${mToFt(x)}, ${mToFt(z)})`).toBeLessThan(1e-6);
      }
    }
  });

  // 斜坡上沒有這種光（scene.ts）。
  test.runIf(WEATHER_PRESETS[level.weather].lampsOn && level.layout.terrain === undefined)('車燈照在路緣上的光：圓角接著旁邊的頂面，不漏也不重疊；每一段正面後面都有頂面', () => {
    const rects = raisedRectsM(plan);
    const { corners, faces } = raisedEdgesM(plan, 0.8);
    /** 這一點補了幾層光。 */
    const layers = (x: number, z: number): number =>
      rects.filter((rect) => depthIn(rect, x, z) > 0).length + corners.filter(({ apex, rim }) => insideOutline([apex, ...rim], x, z)).length;
    const expectLayers = (x: number, z: number, count: number): void => {
      expect(layers(x, z), `(${mToFt(x).toFixed(2)}, ${mToFt(z).toFixed(2)})`).toBe(count);
    };
    // 離車開得到的地方太遠的，車燈照不到。
    const lit = ({ x, z }: PointFt): boolean => depthIn(LOT, mToFt(x), mToFt(z)) > -mToFt(HEADLIGHT_CONFIG.frontPool.lengthM) * 0.8;
    const near = ftToM(0.25);
    for (const { apex, rim } of corners.filter((corner) => lit(corner.apex))) {
      for (const end of [rim[0], rim.at(-1)]) {
        const [dx, dz] = [(end?.x ?? NaN) - apex.x, (end?.z ?? NaN) - apex.z];
        const length = Math.hypot(dx, dz);
        for (const side of [-near, near]) {
          expectLayers(apex.x + dx * 0.3 - (dz / length) * side, apex.z + dz * 0.3 + (dx / length) * side, 1);
        }
      }
    }
    // 斜下去的車道開口與坡道不算。
    const full = faces.map((face) => face.map((point) => ({ ...point, full: point.heightM >= ftToM(CURB_HEIGHT_FT) })));
    for (const face of full) {
      face.forEach((from, index) => {
        const to = face[index + 1];
        if (to !== undefined && from.full && to.full && lit(from)) {
          const [x, z] = [(from.x + to.x) / 2, (from.z + to.z) / 2];
          expectLayers(x - from.outX * near, z - from.outZ * near, 1);
          expectLayers(x + from.outX * near, z + from.outZ * near, 0);
        }
      });
    }
  });

  test('人行道上的每一個樹穴，每種畫質都種著樹', () => {
    for (const quality of QUALITY_LEVELS) {
      const planted = createSiteLayout(plan, QUALITY_PRESETS[quality].props).trees;
      const wells = treeWells(plan).map(([west, north, east, south]) => [{ x: west, z: north }, { x: east, z: north }, { x: east, z: south }, { x: west, z: south }]);
      for (const well of [...wells, ...treePits(plan)]) {
        const inside = planted.filter(({ x, z }) => insideOutline(well, mToFt(x), mToFt(z)));
        expect(inside, `${quality} (${well[0]?.x}, ${well[0]?.z})`).toHaveLength(1);
      }
    }
  });

  describe.each(['low', 'high'] as const)('網格（%s）', (detail) => {
    const ground = createSiteGround(plan, detail, new Group());
    /** 隨便一根柱子：底下不種灌木。 */
    const [pole = { x: 0, z: 0 }] = plan.trees;
    const planting = createSitePlanting(plan, detail, [pole]);

    test('不多的 draw call，數值都是有限的', () => {
      const meshes = [...meshesOf(ground), ...meshesOf(planting)];
      // 低、中畫質的葉子多一遍深度（三個網格）；晚上遠處樓房亮著的窗也多一個。
      const lit = plan.backdrops.some((backdrop) => backdrop.lit === true) ? 1 : 0;
      expect(meshes.length).toBeLessThanOrEqual((detail === 'low' ? 14 : 11) + lit);
      for (const mesh of meshes) {
        for (const name of ['position', 'normal']) {
          expect(mesh.geometry.getAttribute(name).array.every(Number.isFinite), `${mesh.name} ${name}`).toBe(true);
        }
      }
    });

    test('車開得到的地方只有貼地的東西', () => {
      const lowest = { x: 0, y: 0, z: 0, name: '' };
      for (const { name, x, y, z } of verticesOf(ground)) {
        if (y > 0.05 && openFt(x, z) >= 1.3 && !onLowThing(x, z)) {
          // 路緣的正面有一點斜度；圓角凸出去的不到 1.3 ft。
          expect.fail(`${name} (${x}, ${y}, ${z})`);
        }
        if (y < lowest.y) {
          Object.assign(lowest, { x, y, z, name });
        }
      }
      expect(lowest.y, `${lowest.name} (${lowest.x}, ${lowest.z})`).toBeGreaterThanOrEqual(-0.06);
      // 建築、標示：夠高的（雨棚、樓上）碰不到車。4 ft 以下的，realHits 用真的車開過去比。
      const headroomFt = HEADROOM_FT[level.id] ?? 14;
      const overHood = OVER_HOOD[level.id];
      const space = new Box3(new Vector3(LOT.minX, 4, LOT.minZ), new Vector3(LOT.maxX, headroomFt + mToFt(split?.riseM ?? 0), LOT.maxZ));
      const buildings = plan.buildings.map((building) => createSiteBuilding(building, { detail, lampsLit: false }));
      // 站在街上的電線桿、郵筒、販賣機：車會撞到它，不會開到它裡面。
      const posts = siteObstacles(plan, boundsFt).flatMap(({ limit, shapes = [] }) => (limit === true ? [] : shapes.filter(({ low }) => low === undefined)));
      // 停著的車頂上的雪也一樣：先撞到那台車。
      const parked = boxesOf(['parked_car']);
      const inPost = (x: number, z: number): boolean =>
        posts.some(({ points }) => distanceToShape({ x: ftToM(x), z: ftToM(z) }, points) < ftToM(0.1)) || parked.some(({ depth }) => depth(x, z) > 0);
      const furniture = createStreetFurniture(plan.furniture, { detail, lampsLit: false }, (item) => furnitureFootFt(plan, item));
      for (const root of [createSiteSigns(plan), furniture, ...buildings]) {
        for (const points of [verticesOf(root), edgePointsOf(root, space)]) {
          for (const { name, x, y: height, z } of points) {
            const y = height - floorFt(x, z);
            // 牆上的管線與壁燈凸出來不到 1 ft：車頂比車身窄，碰不到。
            if (y > 4 && y < headroomFt - 0.1 && openFt(x, z) > 1 && !inPost(x, z) && !(overHood !== undefined && y > overHood.low && depthIn(overHood.rect, x, z) > 0)) {
              expect.fail(`${name} (${x}, ${height}, ${z})`);
            }
          }
        }
      }
    });

    test.runIf(plan.beds.length + PLANTERS.length > 0)('覆土只在花圃、樹穴與中央分隔島裡，不會蓋到鋪面上', () => {
      const mulch = meshesOf(ground).find((mesh) => mesh.name === 'siteMulch')?.geometry;
      const [at, corners] = [mulch?.getAttribute('position'), mulch?.getIndex()];
      const beds = [...plan.beds.map((outline) => traceCurb(outline, { closed: true })), ...PLANTERS];
      const { side, curb } = plan.street ?? { side: 'south', curb: 0 };
      const { median } = plan.street === null ? {} : sectionOf(plan.street);
      let outside = 0;
      for (let index = 0; index < (corners?.count ?? 0); index += 3) {
        const [x, z] = (['getX', 'getZ'] as const).map((axis) =>
          mToFt([0, 1, 2].reduce((sum, corner) => sum + (at?.[axis](corners?.getX(index + corner) ?? 0) ?? NaN), 0) / 3),
        ) as [number, number];
        const beyondCurb = (side === 'south' ? z : -x) - curb;
        const onMedian = beyondCurb > (median?.[0] ?? Infinity) && beyondCurb < (median?.[1] ?? Infinity);
        outside += onMedian || beds.some((outline) => insideOutline(outline, x, z)) ? 0 : 1;
      }
      expect(corners?.count).toBeGreaterThan(plan.beds.length > 0 ? 300 : 0);
      expect(outside).toBe(0);
    });

    test.runIf(plan.raised.length > 0)('車燈照在花圃與人行道上的光，不會被它們自己蓋住', () => {
      const rects = raisedRectsM(plan);
      let inside = 0;
      for (const { name, x, y, z } of verticesOf(ground)) {
        // 燈桿的水泥墩、人行道上的花圃更高，不算。
        if ((name === 'siteMulch' || name === 'sitePavement') && y < 1 && !PLANTERS.some((outline) => outline.some((at) => Math.hypot(at.x - x, at.z - z) < 0.5) || insideOutline(outline, x, z))) {
          for (const rect of rects.filter((each) => depthIn(each, ftToM(x), ftToM(z)) > 0)) {
            inside += 1;
            expect(y, `${name} (${x}, ${z})`).toBeLessThanOrEqual(mToFt(rect.topM) + 1e-6);
          }
        }
      }
      expect(inside).toBeGreaterThan(100);
    });

    test('地面字照資料的數量', () => {
      const signs = meshesOf(createSiteSigns(plan));
      for (const [kind, name] of [['stop', 'stopPaint'], ['access', 'accessPaint'], ['noParking', 'aislePaint']] as const) {
        const count = plan.marks.filter((mark) => mark.kind === kind).length;
        // 一個字是一片四個頂點的平面；沒有這種字就沒有這個網格。
        expect(signs.find((sign) => sign.name === name)?.geometry.getAttribute('position').count ?? 0, name).toBe(count * 4);
      }
    });

    test.runIf(plan.hedges.length > 0)('灌木都種在路緣後面，離樹幹留一點空', () => {
      const shrubs = meshesOf(planting).find((mesh) => mesh.name === 'shrubs');
      expect(shrubs).toBeInstanceOf(InstancedMesh);
      if (!(shrubs instanceof InstancedMesh)) {
        return;
      }
      expect(shrubs.count).toBeGreaterThan(20);
      const at = shrubs.instanceMatrix.array;
      for (let index = 0; index < shrubs.count; index += 1) {
        const [x, z] = [mToFt(at[index * 16 + 12] ?? NaN), mToFt(at[index * 16 + 14] ?? NaN)];
        expect(openFt(x, z), `(${x}, ${z})`).toBeLessThan(-0.7);
        expect(Math.hypot(x - pole.x, z - pole.z)).toBeGreaterThan(1.2);
      }
    });

    test.runIf(plan.raised.length > 0)('人行道的頂面與路緣同高，最高的鋪面就是 6 吋', () => {
      const pavement = meshesOf(ground).find((mesh) => mesh.name === 'sitePavement');
      const box = new Box3().setFromObject(pavement ?? ground);
      // 街邊的花圃與樹穴有一圈矮邊，高 0.2 ft。
      expect(mToFt(box.max.y)).toBeCloseTo(CURB_HEIGHT_FT + (PLANTERS.length > 0 ? 0.2 : 0), 2);
    });
  });

  describe('地面', () => {
    const ground = meshesOf(createSiteGround(plan, 'high', new Group()));
    const named = (...names: readonly string[]): Mesh[] => ground.filter(({ name }) => names.includes(name));

    test('高起來的鋪面、花圃與路緣之間沒有露出路面的縫', () => {
      const cell = 0.15;
      const area: Rect = { minX: LOT.minX - 40, maxX: LOT.maxX + 40, minZ: LOT.minZ - 40, maxZ: LOT.maxZ + 40 };
      const map = heightMap(named('sitePavement', 'sitePaintedCurbs', 'siteMulch', 'siteGroundCover'), area, cell);
      const slots = new Set<string>();
      for (const [lines, length, height] of [
        [map.rows, map.columns, (line: number, along: number) => map.at(along, line)],
        [map.columns, map.rows, (line: number, along: number) => map.at(line, along)],
      ] as const) {
        for (let line = 0; line < lines; line += 1) {
          /** 上一格高起來的東西，之後只有路面。 */
          let raised = -Infinity;
          for (let along = 0; along < length; along += 1) {
            const y = height(line, along);
            if (y > 0.33) {
              // 0.3 到 1 ft 寬。
              if (along - raised > 2 && along - raised < 8) {
                const [column, row] = lines === map.rows ? [along, line] : [line, along];
                slots.add(`(${(area.minX + column * cell).toFixed(0)}, ${(area.minZ + row * cell).toFixed(0)})`);
              }
              raised = along;
            } else if (y > 0.12) {
              raised = -Infinity;
            }
          }
        }
      }
      expect([...slots]).toEqual([]);
    });

    test('花圃的覆土鋪到外框，側面封到地面', () => {
      const foot = [...named('siteMulch').flatMap((mesh) => [...verticesOf(mesh)])].filter(({ y }) => Math.abs(y) < 1e-6);
      for (const { x, z } of plan.beds.flatMap((outline) => traceCurb(outline, { closed: true }))) {
        expect(Math.min(...foot.map((at) => Math.hypot(at.x - x, at.z - z))), `(${x}, ${z})`).toBeLessThan(0.05);
      }
    });

    test('防撞柱的腳都碰得到鋪面', () => {
      const posts = named('siteFittings').flatMap((mesh) => [...verticesOf(mesh)]);
      for (const { x, z } of plan.bollards) {
        const foot = Math.min(...posts.filter((at) => Math.hypot(at.x - x, at.z - z) < 0.31).map(({ y }) => y));
        const paving = heightMap(named('sitePavement'), { minX: x - 0.05, maxX: x + 0.05, minZ: z - 0.05, maxZ: z + 0.05 }, 0.1).at(0, 0);
        expect(paving, `(${x}, ${z})`).toBeGreaterThan(0);
        expect(foot, `(${x}, ${z})`).toBeLessThanOrEqual(paving);
      }
    });
  });

  test('路邊的雨水貼著路緣往下坡流，每個排水口都是一段的終點', () => {
    const ends = (plan.runoff ?? []).map(({ line: [x0, z0, x1, z1] }) => {
      const downhill = level.layout.terrain?.gradientAt(0, 0) ?? { x: 0, z: 0 };
      expect((x1 - x0) * downhill.x + (z1 - z0) * downhill.z).toBeLessThan(0);
      return { x: x1, z: z1 };
    });
    if (ends.length > 0) {
      for (const inlet of plan.inlets) {
        expect(Math.min(...ends.map(({ x, z }) => Math.hypot(x - inlet.x, z - inlet.z))), `(${inlet.x}, ${inlet.z})`).toBeLessThan(0.5);
      }
    }
  });

  const flowing = plan.gutters.filter(({ draining }) => draining === true || WEATHER_PRESETS[level.weather].rain > 0);
  test.runIf(flowing.length > 0 && plan.inlets.length > 0)('水溝裡的水往集水井流', () => {
    for (const { line: [, , x1, z1] } of flowing) {
      expect(Math.min(...plan.inlets.map(({ x, z }) => Math.hypot(x - x1, z - z1))), `(${x1}, ${z1})`).toBeLessThan(2);
    }
  });

  test.runIf(level.goal === 'exit')('出口上除了 EXIT 沒有別的地面字，也沒有別的箭頭', () => {
    const band = obbFromFt({ ...level.spotFt, headingDeg: level.spotFt.headingDeg ?? 0 });
    for (const { kind, x, z, headingDeg } of plan.marks) {
      const [widthFt, lengthFt] = MARK_SIZE_FT[kind];
      expect(obbsOverlap(band, obbFromFt({ centerXFt: x, centerZFt: z, widthFt, lengthFt, headingDeg })), `${kind} (${x}, ${z})`).toBe(false);
    }
  });

  test('廂型車的無障礙車格：車頭朝著立牌停，通道在右手邊（乘客那一側）', () => {
    for (const { x, z, headingDeg } of plan.posts.filter(({ kind }) => kind === 'vanAccess')) {
      // 牌面對著車頭；heading 的右手邊是 (cos, sin)。
      const nose = ((headingDeg + 180) * Math.PI) / 180;
      const beside = plan.marks
        .filter(({ kind }) => kind === 'noParking')
        .map((mark) => ({ right: (mark.x - x) * Math.cos(nose) + (mark.z - z) * Math.sin(nose), away: Math.hypot(mark.x - x, mark.z - z) }))
        .sort((a, b) => a.away - b.away)[0];
      // 半個車格加半條通道。
      expect(beside?.right, `(${x}, ${z})`).toBeGreaterThan(8);
      expect(beside?.right, `(${x}, ${z})`).toBeLessThan(9.5);
    }
  });

  /** 樹可以種在院子裡，或街邊人行道的樹穴裡；路燈也可以立在街兩邊的人行道上。 */
  const inYard = (x: number, z: number): boolean =>
    plan.groundCover.some(([minX, minZ, maxX, maxZ]) => depthIn({ minX, maxX, minZ, maxZ }, x, z) > 0) ||
    // 2-5 的公園：草地比人行道高，跟矮牆一起做（props/rainHomes.ts）。
    (plan.buildings.some(({ id }) => id === 'rainPark') && x < 101 && z > 28.5);

  test('外圍的樹不長在街上與人行道上', () => {
    const planting = createSitePlanting(plan, 'high', []);
    const trunks = planting.getObjectByName('backdropTrunks');
    expect(trunks).toBeInstanceOf(InstancedMesh);
    const walks = plan.blocks.map(blockOutline);
    for (const { x, y, z } of verticesOf(trunks ?? planting)) {
      if (y > 4) {
        // 樹枝可以伸出來。
        continue;
      }
      if (plan.street === null) {
        // 可以開的範圍外面，行道樹種在人行道上。
        expect(inYard(x, z) || (!ours(x, z) && walks.some((outline) => insideOutline(outline, x, z))), `(${x}, ${z})`).toBe(true);
        continue;
      }
      const { walk, farCurb, farWalk } = sectionOf(plan.street);
      const out = (plan.street.side === 'south' ? z : -x) - plan.street.curb;
      expect(out < -walk || out > farCurb + farWalk, `(${x}, ${z})`).toBe(true);
    }
  });

  describe.runIf(plan.lamps.length > 0)('燈桿', () => {
    const { props } = QUALITY_PRESETS.high;
    const layout = createSiteLayout(plan, props);
    const siteProps = createSiteProps(layout, props, false);
    const pavement = meshesOf(createSiteGround(plan, 'high', siteProps)).find((mesh) => mesh.name === 'sitePavement');
    const lamps = layout.lamps.map(({ x, z }) => ({ x: mToFt(x), z: mToFt(z) }));

    test.runIf(plan.street !== null)('每一根腳下都有水泥墩，高出路緣的鋪面只有這些墩', () => {
      const at = pavement?.geometry.getAttribute('position');
      const seen = new Set<number>();
      for (let index = 0; index < (at?.count ?? 0); index += 1) {
        if (mToFt(at?.getY(index) ?? 0) < CURB_HEIGHT_FT + 0.05) {
          continue;
        }
        const [x, z] = [mToFt(at?.getX(index) ?? NaN), mToFt(at?.getZ(index) ?? NaN)];
        const lamp = lamps.findIndex((base) => Math.hypot(x - base.x, z - base.z) < 1.01);
        expect(lamp, `(${x}, ${z})`).toBeGreaterThanOrEqual(0);
        seen.add(lamp);
      }
      expect(seen.size).toBe(lamps.length);
    });

    test('桿子是淺灰色', () => {
      const posts = siteProps.getObjectByName('lampPosts');
      expect(posts).toBeInstanceOf(InstancedMesh);
      const { material } = posts as InstancedMesh;
      expect(material).toBeInstanceOf(MeshStandardMaterial);
      expect((material as MeshStandardMaterial).color.getHSL({ h: 0, s: 0, l: 0 }, SRGBColorSpace).l).toBeGreaterThan(0.6);
    });
  });

  const onWalk = (x: number, z: number): boolean => {
    if (plan.street === null) {
      return plan.blocks.some((block) => insideOutline(blockOutline(block), x, z));
    }
    const { walk, farCurb, farWalk } = sectionOf(plan.street);
    const out = z - plan.street.curb;
    return (out < 0 && out > -walk) || (out > farCurb && out < farCurb + farWalk);
  };

  test.each(QUALITY_LEVELS)('%s：車、樹、燈的數量照畫質；樹與燈在花圃裡', (quality) => {
    const { props } = QUALITY_PRESETS[quality];
    const lot = createSiteLayout(plan, props);
    // 堵住街的車，低畫質也不能少。
    expect(lot.parkedCars.length).toBe(plan.cars.filter(({ always }, index) => always === true || index < props.parkedCars).length);
    const trees = lot.trees.map((at) => ({ x: mToFt(at.x), z: mToFt(at.z), planted: inYard(mToFt(at.x), mToFt(at.z)) || onWalk(mToFt(at.x), mToFt(at.z)) }));
    const lamps = lot.lamps.map((at) => ({ x: mToFt(at.x), z: mToFt(at.z), planted: onWalk(mToFt(at.x), mToFt(at.z)) }));
    for (const { x, z, planted } of [...trees, ...lamps]) {
      // 離路緣的正面至少 2 ft；人行道上的樹種得近一點，留走路的地方。
      expect(openFt(x, z), `(${x}, ${z})`).toBeLessThanOrEqual(planted ? -1.5 : -2);
      expect(planted || plan.beds.some((outline) => insideOutline(outline, x, z)), `(${x}, ${z}) 不在花圃裡`).toBe(true);
    }
    // 樹穴裡的樹，低畫質也不能少。
    expect(trees.length).toBe(plan.trees.filter(({ pit }, index) => pit === true || index < props.trees).length);
    expect(lamps.length).toBe(Math.min(plan.lamps.length, props.lampHeads));
  });

  test('車與車不重疊，輪子也不在花圃上', () => {
    const { parkedCars } = createSiteLayout(plan, { ...QUALITY_PRESETS.ultra.props, parkedCars: plan.cars.length });
    const cars = [...parkedCars.map(boxOf), ...level.obstaclesFt.filter(({ type }) => !['lamp_island', 'snow_bank', 'wall', 'garage_column'].includes(type)).map(obbFromFt)];
    const walls = level.obstaclesFt.filter(({ type }) => type === 'wall' || type === 'garage_column').map(obbFromFt);
    cars.forEach((car, index) => {
      // 院子裡的佈景車停在圍籬後面：那裡整塊都是撞得到的牆。
      const others = index < parkedCars.length ? cars.slice(index + 1) : [...cars.slice(index + 1), ...walls];
      others.forEach((other) => {
        expect(obbsOverlap(car, other), `(${mToFt(car.x)}, ${mToFt(car.z)}) 與 (${mToFt(other.x)}, ${mToFt(other.z)})`).toBe(false);
      });
      // 保險桿可以伸到路緣上面，輪子不行。
      for (const { x, z } of obbCorners({ ...car, halfLengthM: car.halfLengthM - ftToM(1.5) })) {
        const raised = [...plan.beds, ...plan.blocks.map(blockOutline)];
        expect(!inOpening(mToFt(x), mToFt(z)) && raised.some((outline) => insideOutline(outline, mToFt(x), mToFt(z))), `(${mToFt(x)}, ${mToFt(z)}) 在花圃或人行道上`).toBe(false);
      }
    });
  });

  describe.runIf(plan.blocks.length > 0)('沿著路緣停的車', () => {
    const curbLines = (runs: readonly CurbRun[]): LineFt[] => runs.flatMap(({ points }) => segmentsOf(traceCurb(points)));
    const curbs = curbLines(plan.blocks.flatMap((block) => block.curbs));
    const cars = [
      ...level.obstaclesFt.filter(({ type }) => type === 'parked_car'),
      ...plan.cars.map(({ x, z, headingDeg, model }) => {
        const { widthM, lengthM } = carModelDimsM(model);
        return { centerXFt: x, centerZFt: z, widthFt: mToFt(widthM), lengthFt: mToFt(lengthM), headingDeg };
      }),
    ];
    // 街都是東西向。車道上等紅燈的離路緣遠得多；斜著、橫著停的不算。
    const parked = cars
      .filter(({ centerXFt, centerZFt, headingDeg }) => headingDeg % 180 === 90 && curbs.some((line) => distanceTo(line, centerXFt, centerZFt) < 4.6))
      .map(({ centerXFt: x, centerZFt: z, lengthFt, headingDeg }) => ({ x, z, half: lengthFt / 2, east: headingDeg === 90 ? 1 : -1 }));

    test('不壓到紅線，也不擋住車庫口', () => {
      const red = curbLines(CURBS.filter(({ paint }) => paint === 'red'));
      const mouths = plan.ramps.filter(({ run, parallel }) => run !== undefined || parallel === true);
      for (const { x, z, half } of parked) {
        const beside = red.filter(([x0, z0, x1, z1]) => Math.min(Math.abs(z0 - z), Math.abs(z1 - z)) < 4.6 && Math.min(x0, x1) < x + half - 0.01 && Math.max(x0, x1) > x - half + 0.01);
        expect(beside, `(${x}, ${z}) 壓到紅線`).toEqual([]);
        expect(mouths.filter((mouth) => mouth.z * z > 0 && Math.abs(mouth.x - x) < half + mouth.half + (mouth.flare ?? 0)), `(${x}, ${z}) 擋住車庫口`).toEqual([]);
      }
    });

    test('消防栓左右各 15 ft 的路緣漆紅', () => {
      const red = curbLines(CURBS.filter(({ paint }) => paint === 'red'));
      for (const { x, z } of plan.furniture.filter(({ kind }) => kind === 'hydrant')) {
        for (let along = -14.75; along < 15; along += 0.5) {
          const beside = (lines: readonly LineFt[]): boolean =>
            lines.some(([x0, z0, x1, z1]) => Math.abs((z0 + z1) / 2 - z) < 6 && Math.min(x0, x1) <= x + along && Math.max(x0, x1) >= x + along);
          expect(!beside(curbs) || beside(red), `消防栓 (${x}, ${z}) 旁邊的 x = ${x + along} 沒有漆紅`).toBe(true);
        }
      }
    });

    test('離消防栓至少 15 ft；行人穿越道前面空出 20 ft', () => {
      const hydrants = plan.furniture.filter(({ kind }) => kind === 'hydrant');
      const crossings = plan.stripes.filter(({ color, width }) => color === 'white' && width === 2).map(({ line: [x0, , x1] }) => [Math.min(x0, x1), Math.max(x0, x1)] as const);
      expect(hydrants.length * crossings.length).toBeGreaterThan(0);
      for (const { x, z, half, east } of parked) {
        for (const hydrant of hydrants) {
          expect(hydrant.z * z < 0 || Math.abs(hydrant.x - x) - half >= 15, `(${x}, ${z}) 離消防栓太近`).toBe(true);
        }
        for (const [west, end] of crossings) {
          const ahead = east > 0 ? west - (x + half) : x - half - end;
          expect(ahead >= 20 || ahead <= west - end - 2 * half, `(${x}, ${z}) 離行人穿越道太近`).toBe(true);
        }
      }
    });

    test('坡上的前輪：車頭往下坡的打向路緣，往上坡的打離路緣；車道上的、平的街上的不打', () => {
      const { terrain } = level.layout;
      const wheels = createObstacleMeshes(level, 'low', terrain).getObjectByName('parkedCars')?.children.filter(({ name }) => name.endsWith(':rest')) ?? [];
      const steered = wheels.flatMap((mesh) =>
        [...(mesh as Mesh).geometry.getAttribute('carSteer').array].map((steer, index) => ({ steer, car: level.obstaclesFt[(mesh.userData.obstacleIndices as number[])[index] ?? 0] })));
      expect(steered.length).toBe(level.obstaclesFt.filter(({ type }) => type === 'parked_car').length);
      for (const { steer, car } of steered) {
        const spot = parked.find(({ x, z }) => x === car?.centerXFt && z === car.centerZFt);
        // 往東升高的坡：車頭朝東的在上坡。右（路緣那一邊）是正的。
        const uphill = (terrain?.gradientAt(0, 0).x ?? 0) * (spot?.east ?? 0);
        expect(Math.sign(steer) + Math.sign(uphill), `(${car?.centerXFt}, ${car?.centerZFt})`).toBe(0);
      }
    });
  });
});
