// 車頭燈照到牆或前車為止：正前方有多遠是空的。燈不投影，沒有這個，停進車庫之後光會穿過後牆照在院子裡（從上面看得到）。
import { forward, right } from '../core/heading';
import { ftToM, mToFt } from '../core/units';
import type { Terrain } from '../level/terrain';
import type { LightBlock, Vec3 } from '../render/lightBake';
import { HEADLIGHT_CONFIG } from '../render/renderConfig';
import type { VehiclePlacement } from './bicycleModel';
import type { PlayerCar } from './playerCars';

/** 燈殼離地多高（英尺）：蓋住這個高度的盒子才擋得住光。 */
const LAMP_FT = 2.2;
/** 比這薄的擋不住（坡道前面、上一層樓板的邊）：光從上面和下面過去。 */
const THIN_FT = 1;
/** 正對著才算整個擋住；越斜，光斑有越多照得到旁邊，斜到這個餘弦就當作沒有東西。 */
const FACING = { none: 0.6, full: 0.9 };
/** 從左燈到右燈取五條光線再平均：開過前車的車角時一條一條脫離，光才不會一跳跳到遠處。 */
const ACROSS = [-1, -0.5, 0, 0.5, 1];

/** 從 (x, z)、高 y 的燈往 ahead 走多遠（英尺）碰到盒子。 */
function clearFt(blocks: readonly LightBlock[], [x, y, z]: Vec3, ahead: { readonly x: number; readonly z: number }): number {
  let clear = mToFt(HEADLIGHT_CONFIG.lightDistanceM);
  for (const { x: midX, z: midZ, halfX, halfZ, base, top, cos, sin } of blocks) {
    if (base > y || top < y || top - base < THIN_FT) {
      continue;
    }
    // 盒子的兩個方向各切出光線上的一段；兩段都進去了才碰到。平行的方向用很小的數代替 0。
    const [dx, dz] = [midX - x, midZ - z];
    const alongU = ahead.x * cos + ahead.z * sin || 1e-9;
    const alongV = ahead.z * cos - ahead.x * sin || 1e-9;
    const [midU, spanU] = [(dx * cos + dz * sin) / alongU, Math.abs(halfX / alongU)];
    const [midV, spanV] = [(dz * cos - dx * sin) / alongV, Math.abs(halfZ / alongV)];
    const enter = Math.max(midU - spanU, midV - spanV);
    if (enter > 0 && enter < Math.min(midU + spanU, midV + spanV)) {
      const facing = Math.abs(midU - spanU > midV - spanV ? alongU : alongV);
      clear = Math.min(clear, enter / Math.min(Math.max((facing - FACING.none) / (FACING.full - FACING.none), 0), 1));
    }
  }
  return clear;
}

/**
 * 車頭前面有多遠（公尺）是空的；最多就是頭燈照得到的距離。
 * @param terrain 錯層的車庫：燈在車那一層的高度。整關一個坡面的，盒子與車都照平地算（畫面最後才一起搬到坡面上）
 */
export function clearAheadM(
  blocks: readonly LightBlock[],
  { x, z, headingRad }: VehiclePlacement,
  { lengthM, lampOffsetM }: Pick<PlayerCar, 'lengthM' | 'lampOffsetM'>,
  terrain?: Terrain,
): number {
  const [ahead, side] = [forward(headingRad), right(headingRad)];
  const lampFt = mToFt(terrain?.split?.ground.heightAt(x, z) ?? 0) + LAMP_FT;
  const clear = ACROSS.map((part) =>
    clearFt(
      blocks,
      [
        mToFt(x + (ahead.x * lengthM) / 2 + side.x * part * lampOffsetM),
        lampFt,
        mToFt(z + (ahead.z * lengthM) / 2 + side.z * part * lampOffsetM),
      ],
      ahead,
    ),
  );
  return ftToM(clear.reduce((sum, each) => sum + each, 0) / clear.length);
}
