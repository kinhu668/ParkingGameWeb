// 高頂的輕型車（kei）。
import { greyCar } from './japanDraft';

export const createKeiwagonParts = greyCar('keiwagon', { wheel: { radiusM: 0.285, widthM: 0.155, rimRadiusM: 0.183 }, bodyWidthM: 1.475, beltYM: 0.97, cabinM: [0.55, 0.05] });
