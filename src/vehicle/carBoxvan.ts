// 家用的大廂型車。
import { greyCar } from './japanDraft';

export const createBoxvanParts = greyCar('boxvan', { wheel: { radiusM: 0.33, widthM: 0.205, rimRadiusM: 0.215 }, bodyWidthM: 1.73, beltYM: 1.05, cabinM: [0.85, 0.05] });
