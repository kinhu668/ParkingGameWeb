// 2-1 大街的北側（正面朝南）：咖啡店、郵局、五金行、理髮店、冰淇淋店、銀行。
import type { Group } from 'three';
import { savingsBank } from './northBank';
import { barberShop } from './northBarber';
import { coffeeCover, coffeeShop } from './northCoffee';
import { hardwareStore } from './northHardware';
import { iceCreamCover, iceCreamShop } from './northIceCream';
import { postOffice } from './northPostOffice';
import { assembleBuilding, createParts, streetGlass, type BuildingOptions } from './storefrontKit';

/** 由西往東：左、右、屋頂多高、深度（擋鏡頭用）。 */
const SHOPS = [
  [-108, -80, 17, 46],
  [-80, 0, 24, 56],
  [0, 28, 18, 46],
  [28, 52, 26, 46],
  [52, 82, 16, 46],
  [82, 108, 28, 46],
] as const;

export function createMainNorth(options: BuildingOptions): Group {
  const parts = createParts();
  coffeeShop(parts, options);
  postOffice(parts, options);
  hardwareStore(parts, options);
  barberShop(parts, options);
  iceCreamShop(parts, options);
  savingsBank(parts, options);
  const blocks = SHOPS.map(([x0, x1, top, deep]) => ({ x0, x1, front: 0, back: -deep, top }));
  return streetGlass(assembleBuilding('mainNorth', parts, { ...options, covers: [coffeeCover, iceCreamCover], blocks }), options.detail);
}
