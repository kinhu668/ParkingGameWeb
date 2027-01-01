// 5-6 巷子的西側：從南到北 14 間老店與事務所，中間一間小小的稻荷神社，停車塔前面空著一塊地。
// 自己的座標：正面朝 +Z（巷子），x 往北，y = 0 是柏油，正面的牆就在巷子的邊上（z = 0）。單位是英尺。
import type { Group } from 'three';
import { createShop, turned } from './riverShopsKit';
import type { BuildingOptions, Cover } from './storefrontKit';
import { finishLane } from './towerLaneFinish';
import { lane, type House } from './towerLaneKit';
import { coffeeHouse, stationery } from './towerWestCafe';
import { shrineHall } from './towerWestHall';
import { boneSetter, cutletShop, dentist, keyCutter, paperMerchant, pawnShop, printer, travelAgency } from './towerWestNorth';
import { shrineYard } from './towerWestShrine';
import { florist, laundry, officeSupplies, sobaStand } from './towerWestSouth';

const DEEP = 45.9;
/** 神社空地正面的中間。 */
const SHRINE = -78.9;
const HOUSES: readonly House[] = [
  { x0: -196.8, x1: -168.9, top: 31.5, build: officeSupplies },
  { x0: -168.4, x1: -143.9, top: 21.65, build: florist },
  { x0: -143.4, x1: -117.9, top: 31.5, build: laundry },
  { x0: -117.4, x1: -93.8, top: 21.65, build: sobaStand },
  { x0: -64.1, x1: -40.35, top: 21.65, build: stationery },
  { x0: -39.9, x1: -13.4, top: 21.65, build: coffeeHouse },
  { x0: 13.4, x1: 40.85, top: 49.2, build: printer },
  { x0: 41.35, x1: 66.85, top: 49.2, build: paperMerchant },
  { x0: 67.35, x1: 90.85, top: 39.4, build: dentist },
  { x0: 91.35, x1: 115.85, top: 39.4, build: keyCutter },
  { x0: 116.35, x1: 142.85, top: 39.4, build: boneSetter },
  { x0: 143.35, x1: 166.85, top: 39.4, build: cutletShop },
  { x0: 167.35, x1: 193.1, top: 49.2, build: travelAgency },
  { x0: 193.6, x1: 219.5, top: 39.4, build: pawnShop },
];
const COVERS: readonly Cover[] = [{ x0: -168, x1: -144.3, y: 7.8 }, { x0: -64, x1: -40.4, y: 8.35 }, { x0: -39.4, x1: -13.6, y: 8.2 }];

export function createTowerWest(options: BuildingOptions): Group {
  const [shop, fences] = [createShop(options), createShop(options)];
  const blocks = lane(shop, HOUSES, DEEP);
  turned(shop, 180, [SHRINE, 0, 0], (yard) => {
    turned(fences, 180, [SHRINE, 0, 0], (thin) => {
      shrineYard(yard, thin);
      shrineHall(yard, thin);
    });
  });
  // 花店的葉子跟神社的樹合用一個網格。
  fences.parts.leaves.push(...shop.parts.leaves.splice(0));
  const stoneFences = [-9.69, 9.69].map((x) => ({ x0: SHRINE + x - 4.76, x1: SHRINE + x + 4.76, front: -0.3, back: -0.95, top: 3.8 }));
  return finishLane('towerWest', shop, {
    blocks: [...blocks, { x0: SHRINE - 14.7, x1: SHRINE + 14.7, front: -30, back: -DEEP, top: 22.4 }],
    covers: COVERS,
    fences: { shop: fences, blocks: [...stoneFences, { x0: SHRINE - 6, x1: SHRINE + 6, front: -2, back: -3, base: 7.5, top: 11.2 }] },
  });
}
