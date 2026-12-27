// 灰盒子（暫時的）：4-7 的點餐島。真的模型蓋好就整份換掉。
import type { LightPanel } from '../render/lightBake';
import type { BuildingBlock } from './storefrontKit';
import { HOUSES } from './world4Draft';

export const ORDER_ISLAND_LIGHTS: readonly LightPanel[] = [];
export const ORDER_ISLAND_SOLIDS: readonly BuildingBlock[] = [];

export const createOrderIsland = HOUSES.orderIsland.create;
