// 車排盡頭的安全島：一圈水泥路緣（轉角是真的圓弧，兩頭漆黃）、中間略隆起的樹皮覆土、
// 中央的方形路燈基座（深色底板、四顆錨栓）、矮灌木與草叢、幾顆淺色石頭。
// 路燈本身由環境佈局擺在島的中心，所以基座頂面留空。
// 本地 X = 橫向、Z = 縱向；外框的底面（X × Z）剛好等於碰撞盒（預設 8 × 17 ft，見 obstacleTypes.ts）。
import type { BufferGeometry } from 'three';
import { OBSTACLE_DEFAULT_SIZE_FT } from '../level/obstacleTypes';
import { curbProfile, fillOutline, insetLine, sweepProfile, traceCurb, type CurbPoint } from './curbs';
import { assemble, blob, box, cylinder } from './partShapes';

const CURB = 0xb9b4a8;
const CURB_SCUFFED = 0x9f9a8f;
const NOSE_YELLOW = 0xe0b422;
const MULCH = 0x4a3a2c;
const MULCH_LIGHT = 0x5e4a38;
const FOOTING = 0xc4c0b6;
const FOOTING_BASE = 0x8a867d;
const STEEL = 0x8b9096;
const ROCK = 0xcfcabd;
const GREEN_DARK = 0x3d6a33;
const GREEN_MID = 0x55863c;
const GREEN_OLIVE = 0x7a8f45;

/** 轉角半徑：兩個短邊幾乎是半圓的圓頭。 */
const CORNER_RADIUS = 3;
/** 黃漆從圓頭往長邊多漆這麼長。 */
const PAINT_PAST_CORNER = 0.6;
/** 覆土：貼著路緣背面的高度，往內這麼遠之後是隆起的頂面。 */
const MULCH_EDGE_HEIGHT = 0.36;
const MULCH_HEIGHT = 0.5;
const MULCH_SLOPE = 1.2;

/** 安全島的幾何（公尺，底面在 y = 0，帶頂點顏色）。長的島直接照長度建、多種幾組花草，轉角的圓弧不會被拉成橢圓。 */
export function createLampIslandGeometry(
  { widthFt, lengthFt }: { readonly widthFt: number; readonly lengthFt: number } = OBSTACLE_DEFAULT_SIZE_FT.lamp_island,
): BufferGeometry {
  const halfWidth = widthFt / 2;
  const halfLength = lengthFt / 2;
  const straight = halfLength - CORNER_RADIUS - PAINT_PAST_CORNER;
  // 從上面看是逆時針：車道在右手邊、花圃在左手邊。兩頭漆黃，長邊是素的水泥；東側被輪胎蹭得比較深。
  const nose = (end: 1 | -1): CurbPoint[] => [
    { x: -end * halfWidth, z: end * straight },
    { x: -end * halfWidth, z: end * halfLength, radius: CORNER_RADIUS },
    { x: end * halfWidth, z: end * halfLength, radius: CORNER_RADIUS },
    { x: end * halfWidth, z: end * straight },
  ];
  const loop = traceCurb([...nose(1), ...nose(-1)], { closed: true });
  const parts: BufferGeometry[] = [
    ...[nose(1), nose(-1)].map((line) =>
      sweepProfile(traceCurb(line, { jointFt: 7 }), curbProfile(NOSE_YELLOW)),
    ),
    ...([[1, CURB_SCUFFED], [-1, CURB]] as const).map(([side, color]) =>
      sweepProfile(
        traceCurb([{ x: side * halfWidth, z: side * straight }, { x: side * halfWidth, z: -side * straight }]),
        curbProfile(color, CURB),
      ),
    ),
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

  const bedFt = lengthFt / Math.max(Math.round(lengthFt / OBSTACLE_DEFAULT_SIZE_FT.lamp_island.lengthFt), 1);
  for (let bed = -halfLength + bedFt / 2; bed < halfLength; bed += bedFt) {
    parts.push(...plantBed(bed));
  }
  return assemble(parts);
}

/** 一組花草，中心在縱向的 bed。 */
function plantBed(bed: number): BufferGeometry[] {
  const parts: BufferGeometry[] = [];
  // 矮灌木：底部埋在覆土裡（球底剛好在 y = 0），離基座至少 1.5 ft。[半徑, x, z, 顏色]
  const shrubs: readonly (readonly [number, number, number, number])[] = [
    [1.3, -1.2, -5.5, GREEN_DARK],
    [1.0, 1.5, -4.2, GREEN_MID],
    [0.8, 1.0, -6.5, GREEN_OLIVE],
    [0.8, -2.2, -3.5, GREEN_MID],
    [1.3, 1.1, 5.4, GREEN_DARK],
    [1.0, -1.5, 4.0, GREEN_OLIVE],
    [0.9, -0.8, 6.5, GREEN_MID],
  ];
  for (const [radius, x, z, color] of shrubs) {
    parts.push(blob(radius, x, radius, bed + z, color));
  }

  // 草叢：尖錐。[x, z, 高]
  const tufts: readonly (readonly [number, number, number])[] = [
    [2.6, -2.6, 1.0],
    [-2.7, -6.2, 0.8],
    [2.5, 6.6, 0.9],
    [-2.6, 2.6, 1.1],
    [2.7, 3.2, 0.8],
    [-2.4, 6.0, 0.9],
  ];
  for (const [x, z, height] of tufts) {
    parts.push(cylinder(0, 0.32, height, x, MULCH_HEIGHT, bed + z, GREEN_OLIVE, 5));
  }

  // 幾顆淺色石頭。[半徑, x, z]
  const rocks: readonly (readonly [number, number, number])[] = [
    [0.38, 2.4, -0.9],
    [0.28, -2.5, 0.4],
    [0.32, -0.4, -2.9],
    [0.26, 2.3, 1.9],
    [0.34, 0.3, 2.8],
  ];
  for (const [radius, x, z] of rocks) {
    parts.push(cylinder(radius * 0.6, radius, radius * 0.9, x, MULCH_HEIGHT, bed + z, ROCK, 5));
  }
  return parts;
}
