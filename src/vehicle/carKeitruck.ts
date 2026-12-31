// 輕型卡車：駕駛室坐在前輪上面，後面是三面放得下來的貨斗。
import { greyCar } from './japanDraft';

export const createKeitruckParts = greyCar('keitruck', { wheel: { radiusM: 0.285, widthM: 0.145, rimRadiusM: 0.16 }, bodyWidthM: 1.475, beltYM: 0.98, cabinM: [0.1, 2.05] });
