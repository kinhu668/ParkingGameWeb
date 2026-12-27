// 灰盒子（暫時的）：4-6 的收費亭。真的模型蓋好就整份換掉。
import type { LightPanel } from '../render/lightBake';
import type { BuildingBlock } from './storefrontKit';
import { HOUSES } from './world4Draft';

export const AIRPORT_BOOTH_LIGHTS: readonly LightPanel[] = [];
export const AIRPORT_BOOTH_SOLIDS: readonly BuildingBlock[] = [];

export const createAirportBooth = HOUSES.booth.create;
