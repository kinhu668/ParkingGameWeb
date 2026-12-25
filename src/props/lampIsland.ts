// 車排盡頭的安全島：一圈水泥路緣（轉角是真的圓弧，面向車道的三邊漆紅）、中間略隆起的樹皮覆土、
// 中央的方形路燈基座（深色底板、四顆錨栓）、幾顆淺色石頭。灌木的位置也在這裡（islandShrubs），葉子由 obstacleMeshes.ts 種上。
// 路燈本身由環境佈局擺在島的中心，所以基座頂面留空。
// 本地 X = 橫向、Z = 縱向；外框的底面（X × Z）剛好等於碰撞盒（預設 8 × 17 ft，見 obstacleTypes.ts）。
// −X 那條長邊（heading 的左手邊）貼著車排的最後一格，其餘三邊面向車道：關卡裡擺的方向要對（obstacleMeshes.test.ts）。
import type { BufferGeometry } from 'three';
import { OBSTACLE_DEFAULT_SIZE_FT } from '../level/obstacleTypes';
import { CURB_RED, curbProfile, fillOutline, insetLine, sweepProfile, traceCurb, type CurbPoint } from './curbs';
import { assemble, box, cylinder } from './partShapes';

const CURB = 0xb9b4a8;
const MULCH = 0x4a3a2c;
const MULCH_LIGHT = 0x5e4a38;
const FOOTING = 0xc4c0b6;
const FOOTING_BASE = 0x8a867d;
const STEEL = 0x8b9096;
const ROCK = 0xcfcabd;

/** 轉角半徑：兩個短邊幾乎是半圓的圓頭。 */
const CORNER_RADIUS = 3;
/** 紅漆從圓頭往貼著車格的長邊多漆這麼長。 */
const PAINT_PAST_CORNER = 0.6;
/** 覆土：貼著路緣背面的高度，往內這麼遠之後是隆起的頂面。 */
const MULCH_EDGE_HEIGHT = 0.36;
const MULCH_HEIGHT = 0.5;
const MULCH_SLOPE = 1.2;

/** 一叢灌木在模型裡的位置與大小（英尺）：中心與半徑。 */
export interface ShrubSpot {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly radius: number;
}

/** 每 17 ft 一組花草；長的島多種幾組。回傳各組在縱向的中心。 */
function bedCenters(lengthFt: number): number[] {
  const count = Math.max(Math.round(lengthFt / OBSTACLE_DEFAULT_SIZE_FT.lamp_island.lengthFt), 1);
  return Array.from({ length: count }, (_, index) => ((index + 0.5) / count - 0.5) * lengthFt);
}

/** 一組的灌木與矮草叢，離基座至少 1.5 ft。[半徑, x, z] */
const SHRUBS: readonly (readonly [number, number, number])[] = [
  [1.5, -1.2, -5.5],
  [1.2, 1.5, -4.2],
  [1.1, 1.0, -6.5],
  [1.0, -2.2, -3.5],
  [1.5, 1.1, 5.4],
  [1.2, -1.5, 4.0],
  [1.1, -0.8, 6.5],
  [0.6, 2.6, -2.6],
  [0.6, 2.7, 3.2],
  [0.6, -2.6, 2.6],
];

/** 島上的灌木：底部埋在覆土裡。 */
export function islandShrubs(lengthFt: number): ShrubSpot[] {
  return bedCenters(lengthFt).flatMap((bed) =>
    SHRUBS.map(([radius, x, z]) => ({ x, y: MULCH_HEIGHT + 0.6 * radius, z: bed + z, radius })),
  );
}

/** 安全島的幾何（公尺，底面在 y = 0，帶頂點顏色）。長的島直接照長度建，轉角的圓弧不會被拉成橢圓。 */
export function createLampIslandGeometry(
  { widthFt, lengthFt }: { readonly widthFt: number; readonly lengthFt: number } = OBSTACLE_DEFAULT_SIZE_FT.lamp_island,
): BufferGeometry {
  const halfWidth = widthFt / 2;
  const halfLength = lengthFt / 2;
  const straight = halfLength - CORNER_RADIUS - PAINT_PAST_CORNER;
  // 從上面看是逆時針：車道在右手邊、花圃在左手邊。
  const corner = (x: 1 | -1, z: 1 | -1): CurbPoint => ({ x: x * halfWidth, z: z * halfLength, radius: CORNER_RADIUS });
  const stallSide: readonly CurbPoint[] = [{ x: -halfWidth, z: -straight }, { x: -halfWidth, z: straight }];
  const aisleSides: readonly CurbPoint[] = [
    { x: -halfWidth, z: straight },
    corner(-1, 1),
    corner(1, 1),
    corner(1, -1),
    corner(-1, -1),
    { x: -halfWidth, z: -straight },
  ];
  const loop = traceCurb(aisleSides, { closed: true });
  const parts: BufferGeometry[] = [
    sweepProfile(traceCurb(aisleSides, { jointFt: 7 }), curbProfile(CURB_RED)),
    sweepProfile(traceCurb(stallSide), curbProfile(CURB)),
    sweepProfile(loop, [
      [
        { inFt: 0.48, rise: 0, y: MULCH_EDGE_HEIGHT, color: MULCH_LIGHT },
        { inFt: MULCH_SLOPE, rise: 0, y: MULCH_HEIGHT, color: MULCH },
      ],
    ]),
    fillOutline(insetLine(loop, MULCH_SLOPE), MULCH_HEIGHT, MULCH),
    // 中央的路燈基座：深色底板、淺色水泥塊，頂面留給燈桿。
    box(2.2, 0.12, 2.2, 0, MULCH_HEIGHT, 0, FOOTING_BASE),
    box(1.8, 1.5, 1.8, 0, MULCH_HEIGHT, 0, FOOTING),
  ];

  // 基座四角的錨栓。
  for (const sideX of [-1, 1]) {
    for (const sideZ of [-1, 1]) {
      parts.push(cylinder(0.07, 0.07, 0.1, sideX * 0.68, MULCH_HEIGHT + 1.5, sideZ * 0.68, STEEL, 6));
    }
  }

  // 幾顆淺色石頭。[半徑, x, z]
  const rocks: readonly (readonly [number, number, number])[] = [
    [0.38, 2.4, -0.9],
    [0.28, -2.5, 0.4],
    [0.32, -0.4, -2.9],
    [0.26, 2.3, 1.9],
    [0.34, 0.3, 2.8],
  ];
  for (const bed of bedCenters(lengthFt)) {
    for (const [radius, x, z] of rocks) {
      parts.push(cylinder(radius * 0.6, radius, radius * 0.9, x, MULCH_HEIGHT, bed + z, ROCK, 5));
    }
  }
  return assemble(parts);
}
