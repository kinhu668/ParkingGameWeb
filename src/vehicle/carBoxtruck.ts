// 送貨的兩噸箱型貨車。
import { greyCar } from './japanDraft';

export const createBoxtruckParts = greyCar('boxtruck', { wheel: { radiusM: 0.37, widthM: 0.23, rimRadiusM: 0.22 }, bodyWidthM: 1.995, beltYM: 1.3, cabinM: [0.12, 0.05] });
