// 灰盒子（暫時的）：4-6 圍籬外面的機場。真的模型蓋好就整份換掉。
import type { LightPanel } from '../render/lightBake';
import type { BuildingBlock } from './storefrontKit';
import { HOUSES } from './world4Draft';

export const AIRFIELD_LIGHTS: readonly LightPanel[] = [];
export const AIRFIELD_SOLIDS: readonly BuildingBlock[] = [];

export const createAirfield = HOUSES.airfield.create;
