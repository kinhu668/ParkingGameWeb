// 造景公司的貨車：平頭貨車的底盤，車斗四周插木欄，載著樹苗、工具、草皮。
import { Vector3, type BufferGeometry } from 'three';
import { createRng, type Rng } from '../core/rng';
import { block, only, polygons, shade } from '../props/partShapes';
import { lettering } from '../props/signLetters';
import type { VehicleDetail } from '../render/quality';
import { merged, normalized, steps } from './carFittings';
import { mirrored } from './carModelKit';
import type { CarModelParts } from './carModelParts';
import { carModelDimsM } from './carModels';
import { createLandscaperLoad } from './landscaperLoad';
import { createBed, DECK_Y, pick, plank, TIMBER } from './truckBed';
import { createDoorLettering, createTruckCab, type Piece } from './truckCab';
import { assembleTruck, createChassis } from './truckChassis';

const DIMS = carModelDimsM('landscaper');
/** 車斗的前緣；兩側的木欄分成三片，每片三根木樁插在槽鋼的口袋裡。 */
const BED_FRONT_Z = -1.03;
const PANELS = [[-0.99, 0.29], [0.31, 1.59], [1.61, 2.86]] as const;
const STAKES_Z = PANELS.flatMap(([from, to]) => [from + 0.1, (from + to) / 2, to - 0.1]);
/** 五片木板的下緣與寬。 */
const BOARDS_Y = [1.045, 1.235, 1.425, 1.615, 1.805];
const BOARD_M = 0.142;
const BOLT = 0x74777a;

/** 一側的木欄（右邊）：木樁在外、木板在內；玩家旁邊的那一側，每個交叉點一顆螺栓。 */
function createSideRack(rng: Rng, high: boolean, bolted: boolean): BufferGeometry {
  const [inside, outside] = [0.982, 1.008];
  const toRight = (piece: BufferGeometry, x: number, y: number, z: number): BufferGeometry => piece.rotateY(Math.PI / 2).translate(x, y, z);
  const boards = PANELS.flatMap(([from, to]) =>
    BOARDS_Y.map((y) => {
      const short = 0.02 * rng();
      return toRight(plank(to - from - short, BOARD_M, outside - inside, shade(pick(rng, TIMBER), 0.88 + 0.24 * rng()), rng, high ? 3 : 0), outside, y + 0.008 * (rng() - 0.5), (from + to) / 2 + short / 2);
    }),
  );
  const stakes = STAKES_Z.map((z) => only(block(outside, 1.046, 0.9, 1.985 + 0.02 * rng(), z - 0.043, z + 0.043, shade(pick(rng, TIMBER), 0.85 + 0.2 * rng())), 'right', 'front', 'back', 'up', 'left'));
  const bolts = bolted
    ? STAKES_Z.flatMap((z) => BOARDS_Y.map((y) => [[-0.011, -0.011], [-0.011, 0.011], [0.011, 0.011], [0.011, -0.011]].map(([dz = 0, dy = 0]) => new Vector3(1.052, y + BOARD_M / 2 + dy, z - dz))))
    : [];
  return merged([...boards, ...stakes, ...(bolted ? [polygons(bolts, BOLT)] : [])].map(normalized));
}

/** 駕駛室後面那一片，擋著貨物不往前衝；柱子在前、木板在後。 */
function createHeadboard(rng: Rng, high: boolean): BufferGeometry {
  return merged(
    [
      ...BOARDS_Y.map((y) => plank(1.95, BOARD_M, 0.026, shade(pick(rng, TIMBER), 0.88 + 0.24 * rng()), rng, high ? 2 : 0).translate(0, y, -0.972)),
      ...[-0.9, -0.3, 0.3, 0.9].map((x) => only(block(x - 0.043, x + 0.043, DECK_Y, 2, -1.036, -0.998, shade(pick(rng, TIMBER), 0.9)), 'back', 'left', 'right', 'up', 'front')),
    ].map(normalized),
  );
}

/** 尾門：比兩側矮，三片木板釘在四根立柱上；兩頭各一條鐵鍊扣在木欄的後端。 */
function createTailgate(rng: Rng, high: boolean): BufferGeometry {
  const posts = [-0.86, -0.3, 0.3, 0.86];
  const [link, bolt] = [0x7f8283, 0.009];
  // 鐵鍊：一節寬、一節窄，看起來就是一環扣一環。
  const chain = [-1, 1].flatMap((side) =>
    steps(0, 1, 7).slice(0, -1).map((t, index) => {
      const at = (along: number, wide: number): Vector3 => {
        const s = t + along / 7;
        return new Vector3(side * (0.9 + 0.12 * s) + side * wide * 0.6, 1.43 + 0.13 * s - 0.17 * s * (1 - s) + wide, 2.945 - 0.05 * s);
      };
      const half = index % 2 === 0 ? 0.013 : 0.005;
      const face = [at(-0.12, 0), at(0.5, -half), at(1.12, 0), at(0.5, half)];
      return side === 1 ? face : face.reverse();
    }),
  );
  return merged(
    [
      ...[1.035, 1.185, 1.335].map((y) => plank(1.93, 0.125, 0.024, shade(pick(rng, TIMBER), 0.9 + 0.24 * rng()), rng, high ? 3 : 0).translate(0.01 * (rng() - 0.5), y, 2.902)),
      ...posts.map((x) => only(block(x - 0.036, x + 0.036, 1.005, 1.478, 2.902, 2.932, shade(pick(rng, TIMBER), 0.9 + 0.15 * rng())), 'front', 'left', 'right', 'up', 'back')),
      ...(high
        ? [
            polygons(posts.flatMap((x) => [1.095, 1.395].map((y) => [[-bolt, -bolt], [bolt, -bolt], [bolt, bolt], [-bolt, bolt]].map(([dx = 0, dy = 0]) => new Vector3(x + dx, y + dy, 2.938)))), BOLT),
            polygons(chain, link),
          ]
        : []),
    ].map(normalized),
  );
}

/** 尾門中間那片漆了公司名字的板子：綠底、米色的字，跟車門一樣。 */
function createNameBoard(): Piece[] {
  const letters = normalized(lettering('MERIDEW LANDSCAPE', { x: 0, y: 1.198, z: 2.95, height: 0.1, depth: 0, color: 0 }, 'low'));
  return [
    ['paint', normalized(only(block(-0.66, 0.66, 1.165, 1.33, 2.932, 2.944, 0), 'front', 'left', 'right', 'up', 'down')).deleteAttribute('color')],
    ['accent', letters.deleteAttribute('color')],
  ];
}

export function createLandscaperParts(detail: VehicleDetail): CarModelParts {
  const high = detail === 'high';
  const rng = createRng(0x4b1d);
  const pieces: Piece[] = [
    ...createTruckCab(detail, 'accent'),
    ['accent', createDoorLettering([{ text: 'MERIDEW', yM: 1.025, heightM: 0.13 }, { text: 'LANDSCAPE', yM: 0.905, heightM: 0.095 }], detail)],
    ...createChassis(detail, DIMS.axlesZM[0], 0x7a7d7c),
    ...createBed(detail, BED_FRONT_Z, STAKES_Z, rng),
    ['cargo', createSideRack(rng, high, high)],
    ['cargo', mirrored(createSideRack(rng, high, false))],
    ['cargo', createHeadboard(rng, high)],
    ['cargo', createTailgate(rng, high)],
    ...(high ? createNameBoard() : []),
    ['cargo', createLandscaperLoad(DIMS.heightM, rng, high)],
  ];
  return assembleTruck(detail, DIMS, 0xb4b3ad, pieces);
}
