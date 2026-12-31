// 計程車：高車身、後面是滑門。
import { greyCar } from './japanDraft';

export const createJptaxiParts = greyCar('jptaxi', { wheel: { radiusM: 0.31, widthM: 0.185, rimRadiusM: 0.2 }, bodyWidthM: 1.695, beltYM: 1, cabinM: [1, 0.25] });
