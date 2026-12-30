// 平頭貨車的車斗底座：鋪木板的平台、兩側插木樁的槽鋼、車尾的橫樑與燈、防鑽撞的橫桿、拖車座。
// 上面的木欄與貨物由各車自己放（carLandscaper.ts、carFlatbed.ts）。單位是公尺，車頭朝 −Z。
import { Vector3, type BufferGeometry } from 'three';
import type { Rng } from '../core/rng';
import { block, only, polygons, prism, shade } from '../props/partShapes';
import type { VehicleDetail } from '../render/quality';
import { box, merged, normalized, steps } from './carFittings';
import { bothSides } from './carModelKit';
import { FacetBuilder, type Point3 } from './facetBuilder';
import type { Piece } from './truckCab';
import { STEEL } from './truckChassis';

/** 平台的面、車尾橫樑的背面、槽鋼的外緣。 */
export const DECK_Y = 1;
const BED_REAR_Z = 2.935;
export const BED_HALF_M = 1.05;

/** 淋過雨的木頭：有的還留著漆，有的已經灰了。 */
export const TIMBER = [0x7a6044, 0x6c5540, 0x86694a, 0x70604f, 0x64503c] as const;
export const pick = <T>(rng: Rng, list: readonly [T, ...T[]]): T => list[Math.floor(rng() * list.length)] ?? list[0];

/**
 * 一片木板：長邊沿 X、立著，正面在 z = 0 朝 +Z，底邊在 y = 0。
 * @param grains 正面分成幾條深淺不同的長條（木紋）；0 = 遠看的，只有正面、背面與上緣
 */
export function plank(lengthM: number, heightM: number, thickM: number, color: number, rng: Rng, grains: number): BufferGeometry {
  if (grains === 0) {
    return only(block(-lengthM / 2, lengthM / 2, 0, heightM, -thickM, 0, color), 'front', 'back', 'up');
  }
  const cuts = [0, ...Array.from({ length: grains - 1 }, (_, index) => ((index + 0.65 + 0.7 * rng()) / grains) * heightM), heightM];
  const half = lengthM / 2;
  const strips = cuts.slice(1).map((y1, index) => {
    const y0 = cuts[index] ?? 0;
    return [new Vector3(-half, y0, 0), new Vector3(half, y0, 0), new Vector3(half, y1, 0), new Vector3(-half, y1, 0)];
  });
  return merged([polygons(strips, strips.map(() => shade(color, 0.84 + 0.3 * rng()))), only(block(-half, half, 0, heightM, -thickM, 0, shade(color, 0.92)), 'back', 'up', 'left', 'right')]);
}

/** 圓燈：黑色的橡膠圈、微凸的燈罩，朝 +Z。 */
function createRoundLamp(x: number, high: boolean): readonly [rubber: BufferGeometry, lens: BufferGeometry] {
  const [y, radiusM, sides] = [0.895, 0.052, high ? 14 : 12];
  const ring = (radius: number, out: number): Point3[] =>
    Array.from({ length: sides }, (_, side) => [x + radius * Math.cos((side / sides) * Math.PI * 2), y + radius * Math.sin((side / sides) * Math.PI * 2), BED_REAR_Z + out]);
  const [edge, face] = [ring(radiusM, 0.007), ring(0.86 * radiusM, 0.016)];
  const lens = new FacetBuilder().fan(high ? face : edge, [x, y, BED_REAR_Z + 0.019], [0, 0, 1]);
  return [
    new FacetBuilder().fan(ring(1.24 * radiusM, 0.006), [x, y, BED_REAR_Z + 0.006], [0, 0, 1]).build(),
    (high ? lens.grid([[...edge, ...edge.slice(0, 1)], [...face, ...face.slice(0, 1)]], [0, 0, 1]) : lens).build(),
  ];
}

/** 拖車的球座與球；球座的尖端就是車長的一端。 */
function createHitch(high: boolean): Piece[] {
  const ring = (radius: number, y: number): Point3[] => Array.from({ length: 8 }, (_, side) => [radius * Math.cos((side * Math.PI) / 4), y, 3 + radius * Math.sin((side * Math.PI) / 4)]);
  return [
    [
      'cargo',
      merged(
        [
          only(block(-0.045, 0.045, 0.37, 0.46, 2.5, 2.93, STEEL), 'front', 'left', 'right', 'up', 'down'),
          prism([[-0.03, 2.9], [0.03, 2.9], [0.034, 2.99], [0.02, 3.048], [-0.02, 3.048], [-0.034, 2.99]], 0.395, 0.425, 0x4a4c4c),
        ].map(normalized),
      ),
    ],
    ['chrome', high ? new FacetBuilder().loop([ring(0.013, 0.42), ring(0.013, 0.452), ring(0.027, 0.47), ring(0.02, 0.494)]).fan(ring(0.02, 0.494), [0, 0.498, 3], [0, 1, 0]).build() : box([0.036, 0.07, 0.036], [0, 0.46, 3])],
  ];
}

/** 車尾：橫樑、每邊三顆圓燈（倒車、方向、尾燈）、中間三顆小紅燈、反光條。 */
function createTail(high: boolean): Piece[] {
  const [red, white] = [0x9e1b17, 0xc9c6bb];
  const tape = steps(-0.78, 0.78, 6).slice(0, -1).map((x, index) => polygons([[[x + 0.004, 0.49], [x + 0.256, 0.49], [x + 0.256, 0.54], [x + 0.004, 0.54]].map(([px = 0, py = 0]) => new Vector3(px, py, 2.927))], index % 2 === 0 ? red : white));
  // 橫樑的背面分幾段深淺：靠近輪子的兩頭濺得比較髒，上緣磨掉了漆。
  const edges = high ? [-BED_HALF_M, -0.98, -0.5, -0.2, 0.24, 0.55, 0.99, BED_HALF_M] : [-BED_HALF_M, BED_HALF_M];
  const face = edges.slice(1).map((x1, index) => {
    const x0 = edges[index] ?? 0;
    return [new Vector3(x0, 0.8, BED_REAR_Z), new Vector3(x1, 0.8, BED_REAR_Z), new Vector3(x1, 0.992, BED_REAR_Z), new Vector3(x0, 0.992, BED_REAR_Z)];
  });
  const worn = [[-BED_HALF_M, 0.992], [BED_HALF_M, 0.992], [BED_HALF_M, DECK_Y + 0.005], [-BED_HALF_M, DECK_Y + 0.005]].map(([x = 0, y = 0]) => new Vector3(x, y, BED_REAR_Z));
  const steel = [
    polygons(face, face.map((_, index) => shade(STEEL, [1.2, 1.02, 1.12, 0.98, 1.08, 1, 1.22][index] ?? 1))),
    polygons([worn], 0x5d5b57),
    only(block(-BED_HALF_M, BED_HALF_M, 0.8, DECK_Y + 0.005, 2.86, BED_REAR_Z, STEEL), 'left', 'right', 'up', 'down'),
    // 防鑽撞的橫桿，掛在大樑下面。
    only(block(-0.8, 0.8, 0.47, 0.56, 2.86, 2.92, STEEL), 'front', 'back', 'left', 'right', 'up', 'down'),
    ...[-0.42, 0.42].map((x) => only(block(x - 0.03, x + 0.03, 0.55, 0.8, 2.85, 2.905, STEEL), 'front', 'left', 'right', 'back')),
    ...tape,
    // 拖車的電線插座。
    only(block(0.13, 0.2, 0.41, 0.468, 2.86, 2.935, 0x1a1b1c), 'front', 'left', 'right', 'down'),
  ];
  const lamps = (['reverseLight', 'indicator', 'taillight'] as const).map((part, index) => [part, createRoundLamp(0.6 + 0.145 * index, high)] as const);
  const small = (piece: BufferGeometry): BufferGeometry => normalized(piece).deleteAttribute('color');
  return [
    ['cargo', merged(steel.map(normalized))],
    ['trim', bothSides(merged(lamps.map(([, [rubber]]) => rubber)))],
    ...lamps.map(([part, [, lens]]): Piece => [part, bothSides(lens)]),
    // 中間三顆小紅燈、橫樑兩端的紅色側燈。
    ['taillight', merged([-0.15, 0, 0.15].map((x) => small(only(block(x - 0.032, x + 0.032, 0.95, 0.972, BED_REAR_Z, BED_REAR_Z + 0.016, 0), 'front', 'up', 'left', 'right'))))],
    ['taillight', bothSides(small(only(block(BED_HALF_M, BED_HALF_M + 0.01, 0.93, 0.96, 2.855, 2.915, 0), 'right', 'up', 'front', 'back')))],
    ...createHitch(high),
  ];
}

/**
 * 整個平台。
 * @param frontZM 平台的前緣
 * @param pocketsZM 兩側插木樁的口袋在哪裡
 */
export function createBed(detail: VehicleDetail, frontZM: number, pocketsZM: readonly number[], rng: Rng): Piece[] {
  const high = detail === 'high';
  const count = high ? 9 : 5;
  const wide = (2 * (BED_HALF_M - 0.05)) / count;
  const boards = Array.from({ length: count }, (_, index) => {
    const x = -BED_HALF_M + 0.05 + index * wide;
    return [new Vector3(x + 0.006, DECK_Y, BED_REAR_Z - 0.075), new Vector3(x + wide - 0.006, DECK_Y, BED_REAR_Z - 0.075), new Vector3(x + wide - 0.006, DECK_Y, frontZM + 0.04), new Vector3(x + 0.006, DECK_Y, frontZM + 0.04)];
  });
  const [out, inner] = [BED_HALF_M, BED_HALF_M - 0.05];
  const side = [
    // 槽鋼：凹進去的腹板、上下兩片翼板。
    only(block(inner, out - 0.014, 0.885, 0.99, frontZM, 2.86, STEEL), 'right', 'front', 'back'),
    only(block(inner, out, 0.985, DECK_Y + 0.005, frontZM, 2.86, STEEL), 'right', 'up', 'down', 'left', 'back'),
    only(block(inner, out, 0.865, 0.885, frontZM, 2.86, STEEL), 'right', 'up', 'down', 'back'),
    ...pocketsZM.map((z) => only(block(out - 0.014, out + 0.012, 0.88, 0.99, z - 0.062, z + 0.062, shade(STEEL, 0.9)), 'right', ...(high ? (['front', 'back'] as const) : []))),
  ];
  const pitch = (BED_REAR_Z - frontZM) / 9;
  return [
    [
      'cargo',
      merged(
        [
          only(block(-inner, inner, 0.95, DECK_Y - 0.012, frontZM, 2.87, 0x1c1916), 'up', 'down', 'back'),
          polygons(boards, boards.map(() => shade(pick(rng, [TIMBER[1], TIMBER[3], TIMBER[4]]), 0.78 + 0.16 * rng()))),
          only(block(-out, out, 0.865, DECK_Y + 0.005, frontZM - 0.04, frontZM + 0.04, STEEL), 'back', 'up', 'left', 'right', 'down'),
          // 橫樑：架在大樑上。
          ...steps(frontZM + pitch, BED_REAR_Z - pitch, high ? 7 : 3).map((z) => only(block(0.02 - inner, inner - 0.02, 0.787, 0.95, z - 0.03, z + 0.03, STEEL), 'front', 'back', 'left', 'right', 'down')),
        ].map(normalized),
      ),
    ],
    ['cargo', bothSides(merged(side.map(normalized)))],
    ...createTail(high),
  ];
}
