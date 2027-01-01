// 5-5 溫泉街的四周：窄窄的山谷，兩邊的山坡直接從房子後面升起來，雪地上種滿了杉木；北邊河流出來的地方是一個缺口，
// 後面還有一層更遠的山。街的北端是一間四層樓的旅館（onsenEndInn.ts）。單位是英尺，座標是關卡的（北 = −Z）。
import { Mesh, Vector3, type BufferGeometry, type Group } from 'three';
import { createRng, type Rng } from '../core/rng';
import { ftToM } from '../core/units';
import { SKIP_AMBIENT_OCCLUSION } from '../render/ambientOcclusionFlag';
import { DRAW_ORDER } from '../render/drawOrder';
import { tinge } from './backyardHouses';
import { curve, noise, ramp } from './beachProfile';
import { cloth } from './furnitureShapes';
import { createWoodsMaterial, woods, type Tree } from './onsenCedars';
import { endInn, INN_BLOCK, riverEnds } from './onsenEndInn';
import { lerp } from './partShapes';
import type { Spot } from './plazaStores';
import { SNOW, snowy } from './snowKit';
import { assembleBuilding, createParts, type BuildingOptions } from './storefrontKit';

const CENTER = { x: 19, z: -5 } as const;
/** 山腳、稜線離中心多遠：東西、南北（橢圓）。 */
const [FOOT, CREST]: readonly [Spot, Spot] = [[176, 276], [300, 412]];
/** 稜線多高：[方位（度，0 是北，順時針）, 高]。北邊的缺口是河的上游，南邊是下游。 */
const SKYLINE = [
  [-180, 86], [-158, 128], [-125, 170], [-90, 158], [-60, 170], [-27, 178], [-9, 124], [5, 82], [18, 138], [40, 186], [90, 152], [130, 170], [163, 114], [180, 86],
] as const;

/** 繞一圈接得起來的雜訊，−0.5 到 0.5；size 越大越細。 */
const around = (way: number, size: number, seed: number): number => noise(50 + size * Math.sin(way), 50 + size * Math.cos(way), seed) - 0.5;

/** 山坡上的一點：way 是方位（弧度），up 是 0（山腳）到 1（稜線），再過去是背面。 */
function slope(way: number, up: number): Vector3 {
  // 一道一道的山脊與山溝。
  const spur = 74 * around(way, 3.4, 3) * Math.sin(Math.PI * Math.min(1, Math.max(0, up)) ** 0.8);
  const [rx, rz] = [lerp(FOOT[0], CREST[0], up) - spur, lerp(FOOT[1], CREST[1], up) - spur];
  const crest = curve(SKYLINE, (way * 180) / Math.PI) + 40 * around(way, 9, 5) + 16 * around(way, 26, 7);
  const rise = up <= 1 ? Math.max(0, up) ** 1.12 : 1 - 1.6 * (up - 1);
  const [x, z] = [CENTER.x + rx * Math.sin(way), CENTER.z - rz * Math.cos(way)];
  return new Vector3(x, crest * rise + 13 * (noise(x / 38, z / 38, 11) - 0.5) * ramp(0, 0.25, up) - 0.6, z);
}

/** 樹種不住的地方：雪崩走過的溝、伐木的空地。 */
const bare = (way: number, up: number): number => ramp(0.6, 0.78, noise(50 + 7 * Math.sin(way), 50 + 7 * Math.cos(way) + 0.9 * up, 21) + 0.12 * up);

/** 月亮在西南西：北邊與東邊的山坡亮一點。 */
const moonlit = (way: number): number => 0.86 + 0.2 * Math.cos(way - 0.6);

function plant(low: boolean, rng: Rng): Tree[] {
  const [columns, rows] = low ? [120, 13] : [262, 21];
  return Array.from({ length: rows * columns }, (_, index): Tree | undefined => {
    const [column, row] = [index % columns, Math.floor(index / columns)];
    const way = (((column + (row % 2) / 2 + 0.8 * (rng() - 0.5)) / columns) * 2 - 1) * Math.PI;
    const up = row === rows - 1 ? 1 : ((row + 0.9 * rng()) / rows) * 1.06 - 0.06;
    const foot = slope(way, up);
    if (rng() < 0.94 * bare(way, up) || (Math.abs(foot.x - 19) < 24 && up < 0.05)) {
      return undefined;
    }
    const kind = rng() < lerp(0.4, 0.05, ramp(0, 0.5, up)) ? 'broadleaf' : 'cedar';
    const tall = (kind === 'cedar' ? 25 + 12 * rng() : 21 + 7 * rng()) * (low ? 1.3 : 1);
    return { foot: foot.setY(foot.y - 1), tall, turn: -way + 0.5 * (rng() - 0.5), kind, tone: moonlit(way) * (0.72 + 0.5 * rng()) };
  }).filter((tree) => tree !== undefined);
}

/** 缺口後面更遠的一層山：幾乎只剩霧的顏色。 */
function farRidge(low: boolean): BufferGeometry {
  return tinge(cloth(low ? 40 : 110, 1, (u, v) => {
    const way = (2 * u - 1) * Math.PI;
    const crest = 176 + 120 * around(way, 4, 31) + 40 * around(way, 13, 33) + 14 * around(way, 60, 35);
    return new Vector3(CENTER.x + 640 * Math.sin(way), v === 0 ? -8 : crest, CENTER.z - 700 * Math.cos(way));
  }, 0xffffff, false), () => [0.24, 0.26, 0.28]);
}

export function createOnsenHills(options: BuildingOptions): Group {
  const { detail } = options;
  const low = detail === 'low';
  const rng = createRng(0x4177);
  const parts = createParts();
  endInn(parts, { low, rng }, options);
  riverEnds(parts, { low, rng });
  parts.gravel.push(cloth(low ? 56 : 128, low ? 5 : 9, (u, v) => slope((2 * u - 1) * Math.PI, v * 1.24), SNOW, false));
  const group = snowy(assembleBuilding('onsenHills', parts, { ...options, blocks: [INN_BLOCK] }), detail);
  const scale = ftToM(1);
  const forest = new Mesh(woods(plant(low, rng), [farRidge(low)], rng).scale(scale, scale, scale), createWoodsMaterial());
  forest.name = 'onsenHillsWoods:inside';
  forest.renderOrder = DRAW_ORDER.backdrop;
  forest.userData[SKIP_AMBIENT_OCCLUSION] = true;
  return group.add(forest);
}
