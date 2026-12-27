// 灰盒子（暫時的）：4-6 的接駁車。真的模型蓋好就整份換掉。
import type { LightPanel } from '../render/lightBake';
import type { BuildingBlock } from './storefrontKit';
import { HOUSES } from './world4Draft';

export const SHUTTLE_BUS_LIGHTS: readonly LightPanel[] = [];
export const SHUTTLE_BUS_SOLIDS: readonly BuildingBlock[] = [];

export const createShuttleBus = HOUSES.shuttle.create;
