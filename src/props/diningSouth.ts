// 4-5 餐廳街南側那一排兩層樓：從東邊的街角往西是麵包店、酒吧、塔可、義大利餐館、書店、冰淇淋、理髮店、茶館、琴行。
// 擺在基地上時整排轉 180 度朝北：這裡都朝 +Z 做，本地的 +x 是西邊（世界的 x = −本地的 x）、牆面在 z = 0。單位是英尺。
import type { Group } from 'three';
import type { LightPanel } from '../render/lightBake';
import { diningRow, type House } from './diningKit';
import { bakery } from './diningSouthBakery';
import { barber } from './diningSouthBarber';
import { books } from './diningSouthBooks';
import { gelato } from './diningSouthGelato';
import { music } from './diningSouthMusic';
import { osteria } from './diningSouthOsteria';
import { tacos } from './diningSouthTacos';
import { teaHouse } from './diningSouthTea';
import { wineBar } from './diningSouthWine';
import { southWalk } from './diningWalk';
import type { BuildingBlock, BuildingOptions } from './storefrontKit';

const ROW: readonly House[] = [bakery, wineBar, tacos, osteria, books, gelato, barber, teaHouse, music, southWalk];

export const DINING_SOUTH_LIGHTS: readonly LightPanel[] = ROW.flatMap(({ lights }) => lights);
export const DINING_SOUTH_SOLIDS: readonly BuildingBlock[] = ROW.flatMap(({ solids }) => solids);

export const createDiningSouth = (options: BuildingOptions): Group => diningRow('diningSouth', ROW, 0x4505, options);
