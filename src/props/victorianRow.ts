// 斜坡街道兩旁的維多利亞式排屋擺在哪裡（docs/web-c3-plan.md §9）：只做計算，固定種子，不建立網格。
// 每一塊地自己一個水平的高度：平台比正面最高的路面高一點，地基伸到地底下最低的地方，所以整排房子沿著坡一階一階往下。
// 單位是英尺，x、z、高度都是世界座標；街道沿 X（與 environmentLayout.ts 的 city_street 相同）。
import { forward, right } from '../core/heading';
import { createRng } from '../core/rng';
import { degToRad, ftToM, mToFt } from '../core/units';
import type { BoundsFt } from '../level/collision';
import type { Terrain } from '../level/terrain';
import { SIDEWALK_FT, SIDEWALK_HEIGHT_FT, STREET_OVERRUN_FT } from './environmentLayout';

/** 屋頂的樣子：陡山牆、轉角的塔樓、平屋頂配厚重的簷口。 */
export type VictorianRoof = 'gable' | 'turret' | 'cornice';

export interface VictorianPalette {
  readonly body: number;
  readonly trim: number;
  readonly accent: number;
  /** 山牆的木瓦。 */
  readonly shingle: number;
}

/** 淡彩的外牆配淺色的線腳；accent 是門、窗框與浮雕的深色。 */
export const VICTORIAN_PALETTES: readonly VictorianPalette[] = [
  { body: 0xe3a9a4, trim: 0xf7f0e2, accent: 0x8a3a48, shingle: 0xc98882 },
  { body: 0x93b6d6, trim: 0xf6f4ee, accent: 0x2c4870, shingle: 0x6f94b8 },
  { body: 0xefd287, trim: 0xf8f2e0, accent: 0x9a552a, shingle: 0xd6ae5c },
  { body: 0xa6cfb2, trim: 0xf5efdf, accent: 0x2d6150, shingle: 0x7fae8e },
  { body: 0xbba6d4, trim: 0xf6f2f0, accent: 0x553a7a, shingle: 0x9680b4 },
  { body: 0xf0b58a, trim: 0xf7efe0, accent: 0x3a6070, shingle: 0xd28f64 },
  { body: 0xe8dcc0, trim: 0xfbf8f0, accent: 0x7a362e, shingle: 0xc4b08a },
  { body: 0x93cbc8, trim: 0xf6f0e2, accent: 0xa9523a, shingle: 0x6ba5a4 },
];

/** 一塊地：房子，或只有平台與草木的花園。 */
export interface VictorianLot {
  readonly kind: 'house' | 'garden';
  /** 正面（人行道內緣）的中點。 */
  readonly xFt: number;
  readonly zFt: number;
  /** 正面朝哪個方向（heading，度）。 */
  readonly facingDeg: number;
  readonly widthFt: number;
  /** 平台（房子的 ±0）的高度。 */
  readonly baseFt: number;
  /** 地基底部的高度：比這塊地底下最低的地面還低。 */
  readonly footFt: number;
  /** 正面中點的地面（兩側是人行道的頂面）高度，以及沿著正面往右（面向 facingDeg 的右手邊）每走 1 ft 地面高多少。 */
  readonly groundFt: number;
  readonly groundSlope: number;
  readonly palette: VictorianPalette;
  readonly roof: VictorianRoof;
  /** 下坡那一側有沒有車庫（門開在人行道上）。 */
  readonly garage: boolean;
  /** 哪幾面側牆旁邊沒有房子（−1 = 左、1 = 右，面向街道時）：看得到的側牆才開窗。 */
  readonly openSides: readonly (-1 | 1)[];
  /** 0–1：窗簾、灌木這些小變化。 */
  readonly variant: number;
}

export const LOT_DEPTH_FT = 50;
/** 平台比正面最高的地面高多少；地基比最低的地面深多少。 */
const TERRACE_LIFT_FT = 0.5;
const FOOTING_DEPTH_FT = 1.5;
/** 南側正對起點、中心離起點這麼近的地是花園：`?cam=follow` 的固定鏡頭在那裡的上空，蓋了房子會擋住它。 */
const GARDEN_HALF_WIDTH_FT = 34;
/** 坡底的平地從街道盡頭再過去這麼遠開始；橫街的另一邊是面向上坡的一排房子，中間留給往前的路。 */
const FOOT_START_FT = 6;
export const CROSS_STREET_FT = 46;
const FOOT_ROW_REACH_FT = 135;
const FOOT_ROAD_HALF_FT = 30;

/** 坡的一端接著的平地：高度，以及從哪個 x 開始、往哪一邊（1 = +X）。 */
export interface HillEnd {
  readonly heightFt: number;
  readonly startXFt: number;
  readonly direction: 1 | -1;
}

/** 坡底的平地。 */
export function hillFoot(bounds: BoundsFt, terrain: Terrain): HillEnd {
  return hillEnd(bounds, terrain, terrain.gradientAt(0, 0).x > 0 ? -1 : 1);
}

/** 坡頂的平地。 */
export function hillTop(bounds: BoundsFt, terrain: Terrain): HillEnd {
  return hillEnd(bounds, terrain, terrain.gradientAt(0, 0).x > 0 ? 1 : -1);
}

function hillEnd(bounds: BoundsFt, terrain: Terrain, direction: 1 | -1): HillEnd {
  const end = direction > 0 ? bounds.maxXFt : bounds.minXFt;
  const startXFt = end + direction * (STREET_OVERRUN_FT + FOOT_START_FT);
  return { startXFt, direction, heightFt: mToFt(terrain.heightAt(ftToM(startXFt), 0)) };
}

/**
 * 兩側與坡底的每一塊地。
 * @param startXFt 車的起點（決定花園在哪裡）
 */
export function victorianLots(
  bounds: BoundsFt,
  startXFt: number,
  terrain: Terrain,
  seed: number,
): VictorianLot[] {
  const rng = createRng(seed);
  const foot = hillFoot(bounds, terrain);
  const lots: VictorianLot[] = [];
  let palette = 0;

  /** 一排：從 from 到 to 一塊接一塊；at 把沿著這一排的位置換成正面中點的 x、z。 */
  const addRow = (
    from: number,
    to: number,
    facingDeg: number,
    at: (along: number) => { x: number; z: number },
    groundAt: (xFt: number, zFt: number) => number,
    isGarden: (along: number) => boolean,
  ): void => {
    const count = Math.round((to - from) / 25);
    const cuts = Array.from({ length: count + 1 }, (_, index) =>
      from + ((to - from) * index) / count + (index === 0 || index === count ? 0 : (rng() * 2 - 1) * 0.9),
    );
    const side = right(degToRad(facingDeg));
    const ahead = forward(degToRad(facingDeg));
    const gardens = Array.from({ length: count }, (_, index) =>
      isGarden(((cuts[index] ?? 0) + (cuts[index + 1] ?? 0)) / 2),
    );
    // 這一排往前數是往左還是往右（面向街道時）。
    const first = at(from);
    const last = at(to);
    const step = (last.x - first.x) * side.x + (last.z - first.z) * side.z > 0 ? 1 : -1;
    for (let index = 0; index < count; index += 1) {
      const a = cuts[index] ?? 0;
      const b = cuts[index + 1] ?? 0;
      const center = (a + b) / 2;
      const widthFt = b - a;
      const { x, z } = at(center);
      const ground = (across: number, back: number): number =>
        groundAt(x + side.x * across - ahead.x * back, z + side.z * across - ahead.z * back);
      const half = widthFt / 2;
      const front = [ground(-half, 0), ground(half, 0)];
      const rear = [ground(-half, LOT_DEPTH_FT), ground(half, LOT_DEPTH_FT)];
      // 與上一棟一定不同色；每一塊抽一樣多次亂數，花園不影響別棟的樣子。
      palette = (palette + 1 + Math.floor(rng() * (VICTORIAN_PALETTES.length - 1))) % VICTORIAN_PALETTES.length;
      const roofDraw = rng();
      const variant = rng();
      const colors = VICTORIAN_PALETTES[palette];
      if (colors === undefined) {
        throw new Error(`沒有第 ${palette} 組配色`);
      }
      lots.push({
        kind: gardens[index] === true ? 'garden' : 'house',
        xFt: x,
        zFt: z,
        facingDeg,
        widthFt,
        baseFt: Math.max(...front) + TERRACE_LIFT_FT,
        footFt: Math.min(...front, ...rear) - FOOTING_DEPTH_FT,
        groundFt: ground(0, 0),
        groundSlope: ((front[1] ?? 0) - (front[0] ?? 0)) / widthFt,
        palette: colors,
        openSides: ([-1, 1] as const).filter((sign) => {
          const neighbour = index + sign * step;
          return neighbour < 0 || neighbour >= count || gardens[neighbour] === true;
        }),
        roof: roofDraw < 0.6 ? 'gable' : roofDraw < 0.8 ? 'turret' : 'cornice',
        garage: gardens[index] !== true && front[0] !== front[1] && (variant * 19) % 1 < 0.6,
        variant,
      });
    }
  };

  const onSlope = (xFt: number, zFt: number): number =>
    mToFt(terrain.heightAt(ftToM(xFt), ftToM(zFt))) + SIDEWALK_HEIGHT_FT;
  const fromX = bounds.minXFt - STREET_OVERRUN_FT;
  const toX = bounds.maxXFt + STREET_OVERRUN_FT;
  const northZ = bounds.minZFt - SIDEWALK_FT;
  const southZ = bounds.maxZFt + SIDEWALK_FT;
  addRow(fromX, toX, 180, (along) => ({ x: along, z: northZ }), onSlope, () => false);
  addRow(
    fromX,
    toX,
    0,
    (along) => ({ x: along, z: southZ }),
    onSlope,
    (along) => Math.abs(along - startXFt) < GARDEN_HALF_WIDTH_FT,
  );
  // 坡底：橫街對面的一排，面向上坡，全部在同一個高度。
  const rowX = foot.startXFt + foot.direction * CROSS_STREET_FT;
  const middleZ = (bounds.minZFt + bounds.maxZFt) / 2;
  for (const [from, to] of [
    [-FOOT_ROW_REACH_FT, -FOOT_ROAD_HALF_FT],
    [FOOT_ROAD_HALF_FT, FOOT_ROW_REACH_FT],
  ] as const) {
    addRow(
      from,
      to,
      foot.direction > 0 ? 270 : 90,
      (along) => ({ x: rowX, z: middleZ + along }),
      () => foot.heightFt,
      () => false,
    );
  }
  return lots;
}
