// 5-3 昭和商店街的北側：十三間店，豆腐店與理髮店中間是玩家要倒進去的停車格。
// 地基沒有人行道，店面直接立在側溝後面；原點在牆線上（關卡的 z = −10.2），y = 0 是柏油。單位是英尺。
import type { Group } from 'three';
import type { LightPanel } from '../render/lightBake';
import { BARBER } from './showaBarber';
import { CAFE } from './showaCafe';
import { ELECTRIC } from './showaElectric';
import { FAR_EAST, FAR_WEST } from './showaFar';
import { GREENS } from './showaGreens';
import type { ShowaHouse } from './showaKit';
import { PHOTO } from './showaPhoto';
import { showaRow } from './showaRow';
import { SWEETS } from './showaSweets';
import { TOFU } from './showaTofu';
import { SLOT_FENCE, YARD_FENCES, YARDS } from './showaYards';
import type { BuildingBlock, BuildingOptions } from './storefrontKit';

/** 由西到東；豆腐店與理髮店中間空著的就是停車格。 */
const ROW: readonly ShowaHouse[] = [...FAR_WEST, CAFE, SWEETS, TOFU, BARBER, ELECTRIC, GREENS, PHOTO, ...FAR_EAST, YARDS];

export const SHOWA_NORTH_LIGHTS: readonly LightPanel[] = ROW.flatMap(({ lights }) => lights);
export const SHOWA_NORTH_SOLIDS: readonly BuildingBlock[] = ROW.flatMap(({ solids }) => solids);

export const createShowaNorth = (options: BuildingOptions): Group => showaRow('showaNorth', ROW, [SLOT_FENCE, YARD_FENCES], 0x5a0a, options);
