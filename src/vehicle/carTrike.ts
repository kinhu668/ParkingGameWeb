// 昭和的三輪貨車：前面只有一輪。
import { greyCar } from './japanDraft';

export const createTrikeParts = greyCar('trike', { wheel: { radiusM: 0.285, widthM: 0.12, rimRadiusM: 0.14 }, bodyWidthM: 1.295, beltYM: 0.85, cabinM: [0.4, 1.6], singleFront: true });
