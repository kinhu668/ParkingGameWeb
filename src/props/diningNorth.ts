// 4-5 餐廳街的北排：從 x −150 往東九棟兩層樓的店，門面朝南（+Z），整排在樹與路燈的陰影裡，靠自己的燈亮起來。
// 每一棟自己一個檔；這裡只把它們排起來。單位是英尺，本地的 x 就是基地的 x。
import type { Group } from 'three';
import type { LightPanel } from '../render/lightBake';
import { diningRow, type House } from './diningKit';
import { cafe } from './diningNorthCafe';
import { florist } from './diningNorthFlorist';
import { gallery } from './diningNorthGallery';
import { hardware } from './diningNorthHardware';
import { noodleBar } from './diningNorthNoodles';
import { pizza } from './diningNorthPizza';
import { ramen } from './diningNorthRamen';
import { records } from './diningNorthRecords';
import { tailor } from './diningNorthTailor';
import { northWalk } from './diningWalk';
import type { BuildingBlock, BuildingOptions } from './storefrontKit';

const ROW: readonly House[] = [florist, gallery, pizza, ramen, tailor, cafe, noodleBar, records, hardware, northWalk];

export const DINING_NORTH_LIGHTS: readonly LightPanel[] = ROW.flatMap(({ lights }) => lights);
export const DINING_NORTH_SOLIDS: readonly BuildingBlock[] = ROW.flatMap(({ solids }) => solids);

export const createDiningNorth = (options: BuildingOptions): Group => diningRow('diningNorth', ROW, 0x4e05, options);
