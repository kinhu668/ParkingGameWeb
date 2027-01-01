// 休息站南邊與西邊的城市：海埔新生地上的公寓（外走廊每一戶一盞燈）、辦公大樓、旅館、好幾層的物流倉庫；
// 高架匝道的兩頭就伸到它們後面。近的地方是停車場的邊：一排一排的樹、往匝道去的路與路燈。單位是公尺。
import type { BufferGeometry } from 'three';
import { HARBOUR, harboured, ROAD, ROOMS, type Uplight } from '../materials/harbourNight';
import { few } from './airfieldKit';
import type { Point } from './partShapes';
import { crate, house, lamp, RED, ribbon, road, sheet, step, times, toward, WALL_LIGHT, wall, WARM, WHITE, type Skyline, type Spot } from './restSkylineKit';

const { office, balcony, gallery, hotel, depot } = ROOMS;
type Plan = readonly [bearing: number, far: number, turnDeg: number, size: readonly [number, number, number], styles: readonly [number, number], color: number];
/** 方位、多遠、長邊的走向、幾格 × 幾格 × 幾層、長邊與短邊的窗。擋住匝道那幾棟順著匝道的方向站，離它十公尺以上。 */
const HOUSES: readonly Plan[] = [
  // 東邊：擋住主線與中間那條的盡頭。
  [108, 245, 134, [8, 3, 5], [depot, depot], 0x8e9698],
  [129, 245, 140, [9, 2, 9], [gallery, hotel], 0xa49c8c],
  // 南邊的集合住宅：陽台朝南，從這裡看到的是外走廊；新舊、高矮、方向都不一樣，路堤後面還有矮的。
  [139, 318, 104, [11, 2, 9], [gallery, hotel], 0xa49c8c],
  [147, 372, 104, [8, 2, 14], [gallery, hotel], 0x9a9c98],
  [155.5, 356, 14, [6, 2, 11], [balcony, hotel], 0xa89a84],
  [161, 384, 104, [9, 2, 11], [gallery, hotel], 0x8f949a],
  [168.5, 352, 104, [5, 2, 6], [gallery, hotel], 0xb0a898],
  [173, 396, 20, [5, 4, 29], [balcony, balcony], 0x9a958c],
  [178.5, 370, 98, [6, 3, 5], [office, office], 0x848c94],
  [186, 392, 98, [10, 2, 15], [gallery, hotel], 0xa49c8c],
  [192, 346, 8, [5, 2, 8], [balcony, hotel], 0x9c9184],
  [199.5, 376, 104, [7, 2, 12], [gallery, hotel], 0x9a9c98],
  [207, 336, 110, [9, 2, 7], [gallery, hotel], 0xb0a898],
  // 西南邊的市區。
  [218, 244, 28.7, [12, 5, 9], [office, office], 0x848c94],
  [224, 356, 130, [11, 5, 15], [hotel, hotel], 0x9c9184],
  [230, 322, 130, [12, 9, 22], [office, office], 0x6e7a88],
  [235.5, 372, 40, [5, 4, 31], [balcony, balcony], 0x9a958c],
  [241, 268, 45.4, [9, 5, 13], [hotel, hotel], 0xa09484],
  [247, 384, 130, [14, 8, 18], [office, office], 0x7c838a],
  [253, 300, 150, [9, 6, 14], [office, office], 0x8a8c8c],
  [258, 356, 60, [12, 5, 19], [hotel, hotel], 0x94897c],
  [264.5, 255, 158, [6, 2, 13], [gallery, hotel], 0xa49c8c],
  [271, 236, 164, [8, 5, 10], [office, office], 0x858d94],
  [281, 345, 150, [10, 3, 5], [depot, depot], 0x8e9698],
];
/** 路燈照在牆腳上：店、馬路。 */
const STREET: Uplight = [0.52, 0.42, 0.28, 9];

function houses(city: Skyline): void {
  const { solid, detail } = city;
  for (const [index, [bearing, far, turnDeg, size, styles, color]] of HOUSES.entries()) {
    const at = toward(bearing, far);
    const top = house(city, { at, turnDeg, size, styles, color, seed: index * 13 + (index % 2) * 0.6 }, STREET);
    // 屋頂的機房、水塔、天線；高的有航空警示燈。
    const middle = index % 2 === 0 ? -6 : 7;
    const sheds = [{ ahead: middle, size: [8, 6], high: 4.4 }, { ahead: -0.8 * middle, size: [5, 4], high: 2.6 }] as const;
    for (const { ahead, size: shed, high } of sheds.slice(0, few(detail, 1, 2))) {
      for (const piece of crate(step(at, turnDeg, ahead), turnDeg, shed, [top, top + high], color)) {
        solid.push(harboured(piece, HARBOUR.paint, WALL_LIGHT));
      }
    }
    const [x, z] = step(at, turnDeg, middle);
    if (top > 56) {
      lamp(city, [x, top + 5.6, z], 0.9, RED);
      const [cornerX, cornerZ] = step(at, turnDeg, 9, -7);
      lamp(city, [cornerX, top + 1, cornerZ], 0.8, RED);
    } else if (index % 3 === 0) {
      solid.push(ribbon([x, top + 4, z], [x, top + 13, z], 0.35, 0x9a9ea2, WALL_LIGHT));
    }
  }
}

/** 一排樹：從左到右、最高多高。近的照得到停車場的燈。 */
function trees({ solid }: Skyline, from: Spot, to: Spot, high: number, color: number, light: number, seed: number): void {
  solid.push(harboured(wall(from, to, -0.3, high * 1.2 + 1.4, color), HARBOUR.trees, [0.85 * light, light, 1.05 * light, 1e5], high, seed));
}

/** 匝道落地以後繞一圈開進停車場的路；匝道外面、岸邊與廠區之間的路。 */
const LOOP: readonly Spot[] = [[119, 206], [127, 228], [127, 252], [111, 270], [84, 275], [55, 266], [33, 244], [21, 212], [14, 174], [9, 134], [5, 98], [3, 70]];
const SERVICE: readonly Spot[] = [
  [-158, 128], [-176, 78], [-180, 20], [-168, -40], [-142, -90], [-102, -119], [-50, -129], [10, -130],
  [66, -126], [112, -110], [144, -80], [162, -36], [170, 14], [168, 62], [154, 112], [143, 160], [137, 204],
];

/** 南邊的高速公路路堤：草坡、車道，後面一道隔音牆擋住公寓那一邊；路燈照在牆上一圈一圈。 */
function embankment(city: Skyline): void {
  const { solid } = city;
  const [west, east] = [[-236, 262], [150, 318]] as const;
  const long = Math.hypot(east[0] - west[0], east[1] - west[1]);
  const [aheadX, aheadZ] = [(east[0] - west[0]) / long, (east[1] - west[1]) / long];
  /** 從西頭走 s，往北（停車場這一邊）近 near。 */
  const at = (s: number, near: number, y: number): Point => [west[0] + aheadX * s + aheadZ * near, y, west[1] + aheadZ * s - aheadX * near];
  const [top, pitch] = [5.2, 32] as const;
  // 從停車場看過去，左邊是東。
  const band = (near: number, [low, high]: readonly [number, number], lean: number, color: number): BufferGeometry =>
    sheet([at(long, near + lean, low), at(0, near + lean, low), at(0, near, high), at(long, near, high)], color, long, low - top);
  solid.push(
    harboured(band(9, [0, top], 8, 0x2c3422), HARBOUR.paint, [0.07, 0.075, 0.07, 1e5]),
    harboured(band(9, [top, top + 0.8], 0, 0xb8bcbc), HARBOUR.paint, [0.16, 0.17, 0.17, 1e5]),
    harboured(band(-9, [top, top + 4.2], 0, 0x8b9488), HARBOUR.road, [0.5, 0.46, 0.38, 0.01], pitch),
  );
  // 牆的貼圖座標從東頭開始量。
  for (let s = long - pitch / 2; s > 0; s -= pitch) {
    const [x, , z] = at(s, -8.6, 0);
    solid.push(ribbon([x, top, z], [x, top + ROAD.high, z], 0.24, 0x9a9ea2, [0.4, 0.4, 0.36, 1e5]));
    lamp(city, at(s, -6.6, top + ROAD.high), 0.55, times(WARM, 2.8));
  }
  // 往西的車看到的是頭燈，往東的是尾燈。
  for (const [s, color] of [[64, WHITE], [71, WHITE], [118, RED], [163, WHITE], [226, RED], [232, RED], [289, WHITE], [341, RED]] as const) {
    lamp(city, at(s, color === RED ? -3 : 3, top + 1.1), 0.36, times(color, color === RED ? 0.7 : 1.6));
  }
}

export function town(city: Skyline): void {
  houses(city);
  embankment(city);
  road(city, LOOP, 29, [0.62, 0.7, 0.78]);
  road(city, SERVICE, 38, [0.7, 0.55, 0.34]);
  // 停車場的邊：西、南、東各兩層，前面矮的那一層有網籬。
  const LEAF = 0x3f4f30;
  trees(city, [-74, 86], [-68, 4], 7.5, LEAF, 0.13, 1);
  trees(city, [-61, 82], [-62, 12], 2.6, LEAF, 0.2, 102);
  trees(city, [-6, 96], [-66, 90], 6.5, LEAF, 0.13, 3);
  trees(city, [-10, 86], [-60, 84], 2.4, LEAF, 0.2, 103);
  trees(city, [70, 88], [18, 96], 7, LEAF, 0.13, 4);
  trees(city, [64, 84], [20, 86], 2.4, LEAF, 0.2, 104);
  trees(city, [70, 12], [74, 84], 7, LEAF, 0.13, 5);
  trees(city, [-112, -134], [-62, -138], 6, LEAF, 0.04, 6);
  trees(city, [-192, -76], [-150, -112], 7, LEAF, 0.04, 7);
  trees(city, [-190, 76], [-194, -56], 7, LEAF, 0.04, 8);
  trees(city, [156, -96], [184, 20], 7, LEAF, 0.04, 9);
  trees(city, [184, 30], [156, 170], 7, LEAF, 0.05, 10);
  trees(city, [140, 296], [40, 290], 7, LEAF, 0.05, 11);
  trees(city, [-30, 268], [-120, 254], 6, LEAF, 0.05, 12);
  trees(city, [-122, 226], [-196, 96], 7, LEAF, 0.04, 13);
}
