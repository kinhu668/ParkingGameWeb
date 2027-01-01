// 5-6 巷子的東側：從北到南 16 間兩、三層的老店，一間一個行業、一間一個樣子。
// 自己的座標：正面朝 +Z（巷子），x 往南，y = 0 是柏油，正面的牆就在巷子的邊上（z = 0）。單位是英尺。
import type { Group } from 'three';
import { createShop } from './riverShopsKit';
import type { BuildingOptions, Cover } from './storefrontKit';
import { barber, bookShop, teaShop } from './towerEastBooks';
import { bento, ramen, tavern } from './towerEastFood';
import { acupuncture, frameShop, hardware, meetingRooms, pharmacy, sakeShop, scrollMounter, sealCarver, tatamiMaker, watchmaker } from './towerEastTrades';
import { finishLane } from './towerLaneFinish';
import { lane, type House } from './towerLaneKit';

const HOUSES: readonly House[] = [
  { x0: -203.4, x1: -178.5, top: 29.5, build: meetingRooms },
  { x0: -178, x1: -154.5, top: 21.65, build: tatamiMaker },
  { x0: -154, x1: -132.5, top: 31.5, build: sealCarver },
  { x0: -132, x1: -106.5, top: 31.5, build: acupuncture },
  { x0: -106, x1: -83.5, top: 21.65, build: pharmacy },
  { x0: -83, x1: -58.5, top: 21.65, build: watchmaker },
  { x0: -58, x1: -34.5, top: 21.65, build: hardware },
  { x0: -34, x1: -12.5, top: 31.5, build: barber },
  { x0: -12, x1: 13.5, top: 31.5, build: bookShop },
  { x0: 14, x1: 36.5, top: 21.65, build: bento },
  { x0: 37, x1: 61.5, top: 21.65, build: ramen },
  { x0: 62, x1: 85.5, top: 21.65, build: tavern },
  { x0: 86, x1: 107.5, top: 31.5, build: teaShop },
  { x0: 108, x1: 133.5, top: 31.5, build: frameShop },
  { x0: 134, x1: 156.5, top: 21.65, build: scrollMounter },
  { x0: 157, x1: 181.5, top: 21.65, build: sakeShop },
];
const COVERS: readonly Cover[] = [{ x0: 22, x1: 36.3, y: 7.4 }, { x0: -11, x1: 12.5, y: 8.2 }, { x0: 75, x1: 84.7, y: 8 }];

export function createTowerEast(options: BuildingOptions): Group {
  const shop = createShop(options);
  return finishLane('towerEast', shop, { blocks: lane(shop, HOUSES, 26.25), covers: COVERS });
}
