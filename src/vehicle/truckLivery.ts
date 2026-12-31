// 送貨卡車車身上的店名（docs/web-japan-plan.md 5-1）：便利商店的店徽與店名，貼滿貨廂兩側與車尾升降台的色帶，與車牌畫在同一張圖上。
import { PlaneGeometry, type BufferGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { INDIGO, sunrise } from '../props/hinodeMartSigns';
import { fillBox, write, type AtlasCell } from '../props/japanSigns';
import { BAND, BOX } from './carBoxtruckShape';

/** 色帶（公尺，車的本地座標）：右邊從前柱、左邊從小門後面開始，都到車尾；升降台的邊框中間 1.38 公尺寬。 */
const FRONT_Z = { right: BOX.frontZ + 0.058, left: -0.65 } as const;
const REAR_Z = BOX.rearZ - 0.07;
const LONG_M = REAR_Z - FRONT_Z.right;
const TAIL = { wideM: 1.38, z: 3.0375 } as const;
const HIGH_M = BAND.y1 - BAND.y0;
const MIDDLE_Y = (BAND.y0 + BAND.y1) / 2;
/** 比漆的色帶高一點點，遠看才不會跟它搶。 */
const PROUD_M = 0.003;

/** 兩側的、車尾的。 */
export const TRUCK_LIVERY: readonly AtlasCell[] = [
  {
    width: 1000,
    height: Math.round((1000 * HIGH_M) / LONG_M),
    paint: (pen, w, h) => {
      fillBox(pen, INDIGO, 0, 0, w, h);
      sunrise(pen, w * 0.21, h * 0.82, h * 0.36);
      write(pen, 'ひのでマート', [w * 0.3, h * 0.12, w * 0.55, h * 0.76]);
    },
  },
  {
    width: 480,
    height: Math.round((480 * HIGH_M) / TAIL.wideM),
    paint: (pen, w, h) => {
      fillBox(pen, INDIGO, 0, 0, w, h);
      sunrise(pen, w * 0.16, h * 0.66, h * 0.19);
      write(pen, 'ひのでマート', [w * 0.32, h * 0.29, w * 0.63, h * 0.42]);
    },
  },
];

/** on 把形狀貼到第幾張圖上。左邊的色帶短一截，兩頭切掉，字一樣在正中間。 */
export function truckLivery(on: (shape: BufferGeometry, cell: number) => BufferGeometry): BufferGeometry {
  const sides = ([['right', 1], ['left', -1]] as const).map(([name, side]) => {
    const longM = REAR_Z - FRONT_Z[name];
    const film = new PlaneGeometry(longM, HIGH_M);
    const uv = film.getAttribute('uv');
    for (let vertex = 0; vertex < uv.count; vertex += 1) {
      uv.setX(vertex, 0.5 + (uv.getX(vertex) - 0.5) * (longM / LONG_M));
    }
    return on(film.rotateY((side * Math.PI) / 2).translate(side * (BOX.x + PROUD_M), MIDDLE_Y, (REAR_Z + FRONT_Z[name]) / 2), 0);
  });
  return mergeGeometries([...sides, on(new PlaneGeometry(TAIL.wideM, HIGH_M).translate(0, MIDDLE_Y, TAIL.z), 1)]);
}
