// 錯層車庫的坡道：坡道的側牆、上半層邊緣的擋土牆、坡道面上的止滑條與警示漆，以及擋住高低落差的矮牆。
// 地坪本身（兩層與坡道面）是車庫外殼的地板沿著坡道折起來的（garageShell.ts）；矮牆是障礙物，有碰撞。
import { ExtrudeGeometry, Shape, type BufferGeometry } from 'three';
import { mToFt } from '../core/units';
import type { BoundsFt } from '../level/collision';
import type { Ramp } from '../level/terrain';
import { tinted } from './lotProps';
import { assemble, box } from './partShapes';

const CONCRETE = 0xa7a59e;
const CONCRETE_DARK = 0x8f8d86;
const HAZARD_YELLOW = 0xd9ae22;
const RUBBER = 0x2a2b2d;

/** 矮牆高（英尺）。 */
export const PARAPET_HEIGHT_FT = 3;

/** 矮牆的幾何（公尺，底面在 y = 0）：0.7 × 10 ft，長度方向 = 本地 Z，由關卡的 size 拉長。 */
export function createGarageParapetGeometry(): BufferGeometry {
  return assemble([
    box(0.62, PARAPET_HEIGHT_FT - 0.2, 10, 0, 0, 0, CONCRETE),
    box(0.7, 0.2, 10, 0, PARAPET_HEIGHT_FT - 0.2, 0, HAZARD_YELLOW),
    box(0.7, 0.35, 10, 0, 1.4, 0, RUBBER),
    box(0.68, 0.3, 10, 0, 0, 0, CONCRETE_DARK),
  ]);
}

/**
 * 坡道的側牆與擋土牆（英尺，世界座標）；四周的牆在坡道那一段的天花板斜上去，牆腳另外補到下半層的地坪。
 * @param wallFt 四周的牆的厚度
 */
export function rampWalls(ramp: Ramp, bounds: BoundsFt, wallFt: number): BufferGeometry[] {
  const [minX, maxX, minZ, maxZ, rise] = [ramp.minX, ramp.maxX, ramp.minZ, ramp.maxZ, ramp.riseM].map(mToFt) as [
    number,
    number,
    number,
    number,
    number,
  ];
  const { minXFt, maxXFt } = bounds;
  const topZ = ramp.up < 0 ? minZ : maxZ;
  const bottomZ = ramp.up < 0 ? maxZ : minZ;
  const thickness = 0.3;
  // 側牆：沿坡道的三角形，從下半層的地坪到坡道面。畫在 (z, y) 平面上再轉到場地上。
  const side = (x: number): BufferGeometry => {
    const profile = new Shape();
    profile.moveTo(-bottomZ, 0);
    profile.lineTo(-topZ, 0);
    profile.lineTo(-topZ, rise);
    profile.closePath();
    return tinted(
      new ExtrudeGeometry(profile, { depth: thickness, bevelEnabled: false }).rotateY(Math.PI / 2).translate(x, 0, 0),
      CONCRETE,
    );
  };
  const retaining = (fromX: number, toX: number): BufferGeometry =>
    box(toX - fromX, rise - 0.02, thickness, (fromX + toX) / 2, 0, topZ + (ramp.up * thickness) / 2, CONCRETE).toNonIndexed();
  const foot = (x: number): BufferGeometry =>
    box(wallFt, rise, maxZ - minZ, x, 0, (minZ + maxZ) / 2, CONCRETE).toNonIndexed();
  return [
    side(minX),
    side(maxX - thickness),
    retaining(minXFt, minX),
    retaining(maxX, maxXFt),
    foot(minXFt - wallFt / 2),
    foot(maxXFt + wallFt / 2),
  ];
}

/** 坡道面上的止滑條與坡道頭尾的黃線（英尺，照平地擺，之後跟著地坪一起折起來）。 */
export function rampSurfaceMarks(ramp: Ramp): BufferGeometry[] {
  const [minX, maxX, minZ, maxZ] = [ramp.minX, ramp.maxX, ramp.minZ, ramp.maxZ].map(mToFt) as [
    number,
    number,
    number,
    number,
  ];
  const width = maxX - minX - 1.8;
  const centerX = (minX + maxX) / 2;
  const marks = [minZ + 0.4, maxZ - 0.4].map((z) => box(width, 0.03, 0.5, centerX, 0, z, HAZARD_YELLOW));
  for (let z = minZ + 1.6; z < maxZ - 1.2; z += 1.2) {
    marks.push(box(width, 0.025, 0.16, centerX, 0, z, RUBBER));
  }
  return marks;
}
