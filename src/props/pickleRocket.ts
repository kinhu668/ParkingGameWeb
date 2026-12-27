// 灰盒子（暫時的）：4-7 的速食店。真的模型蓋好就整份換掉。
import type { LightPanel } from '../render/lightBake';
import type { BuildingBlock } from './storefrontKit';
import { HOUSES } from './world4Draft';

export const PICKLE_ROCKET_LIGHTS: readonly LightPanel[] = [];
export const PICKLE_ROCKET_SOLIDS: readonly BuildingBlock[] = [];

export const createPickleRocket = HOUSES.pickle.create;
