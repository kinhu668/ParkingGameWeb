// 灰盒子（暫時的）：4-5 的戶外座位。真的模型蓋好就整份換掉。
import type { LightPanel } from '../render/lightBake';
import type { BuildingBlock } from './storefrontKit';
import { HOUSES } from './world4Draft';

export const DINING_PARKLET_LIGHTS: readonly LightPanel[] = [];
export const DINING_PARKLET_SOLIDS: readonly BuildingBlock[] = [];

export const createDiningParklet = HOUSES.parklet.create;
