// 5-3 昭和商店街的南側：一整排店，由東到西是榻榻米、米、木屐、味噌、鐘錶眼鏡、大眾食堂、菸店、五金、洋品毛線、錢湯、文具、藥、住家。
// 店面直接立在側溝後面；原點在牆線上（關卡的 z = 10.2），正面朝北，自己的 x 往西（關卡的 −x），y = 0 是柏油。單位是英尺。
import { Mesh, type Group } from 'three';
import type { LightPanel } from '../render/lightBake';
import { timber } from './backyardHouses';
import { BATH } from './showaBath';
import { DINER } from './showaDiner';
import { DRAPERY } from './showaDrapery';
import { HARDWARE } from './showaHardware';
import type { ShowaHouse } from './showaKit';
import { MISO_SHOP } from './showaMiso';
import { showaRow } from './showaRow';
import { SOUTH_EAST, SOUTH_WEST } from './showaSouthFar';
import { TOBACCO } from './showaTobacco';
import { WATCH } from './showaWatch';
import type { BuildingBlock, BuildingOptions } from './storefrontKit';

/** 兩間房子中間只有幾寸寬的縫，釘一塊直的木板擋雨：東邊、西邊、頂。 */
const SEAMS: ShowaHouse = {
  build: ({ parts, rng }) => {
    for (const [x0, x1, top] of [[-56, -55, 17.7], [-28.5, -28, 19.7], [-2.2, -1.9, 16.8], [14.3, 14.6, 16.8], [39.5, 40, 19.7]] as const) {
      parts.wood.push(timber([x0 - 0.02, x1 + 0.02], [0.05, top], [-0.3, -0.12], 0x4a3a2c, rng, 'front'));
    }
  },
  blocks: [], solids: [], lights: [],
};
/** 由東到西；木板排在最後，不影響每一間房子的亂數。 */
const ROW: readonly ShowaHouse[] = [...SOUTH_EAST, MISO_SHOP, WATCH, DINER, TOBACCO, HARDWARE, DRAPERY, BATH, ...SOUTH_WEST, SEAMS];

export const SHOWA_SOUTH_LIGHTS: readonly LightPanel[] = ROW.flatMap(({ lights }) => lights);
export const SHOWA_SOUTH_SOLIDS: readonly BuildingBlock[] = ROW.flatMap(({ solids }) => solids);

export function createShowaSouth(options: BuildingOptions): Group {
  const row = showaRow('showaSouth', ROW, [], 0x5b0b, options);
  // 夕陽貼著這一側的牆照過來，光滑的招牌會反光反到看不清字：曬了幾十年的漆，沒有光澤。
  const signs = row.getObjectByName('showaSouth:signs');
  if (signs instanceof Mesh) {
    signs.material.setValues({ roughness: 0.95 });
  }
  return row;
}
