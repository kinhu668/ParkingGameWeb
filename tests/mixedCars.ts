// 測試共用：隨機配車抽得到的車款（洗八輪，四款跑車各輪過兩次）。
import { carModelMix } from '../src/vehicle/carModels';

export const MIXED_CAR_MODEL_IDS = [...new Set(carModelMix('mixed', 40))];
