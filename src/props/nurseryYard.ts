// 4-2 園藝中心的裝貨區（DAPPLEFERN NURSERY）：走道上一棧板一棧板的土，後面是花台、遮光網、溫室與賣店。
// 半透明的東西照放進零件表的順序畫，所以由北往南（遠的先）放。
import type { Group } from 'three';
import { signText } from '../level/environmentSigns';
import { benches } from './nurseryBenches';
import { clutter } from './nurseryClutter';
import { gate } from './nurseryGate';
import { greenhouses } from './nurseryGreenhouses';
import { ground } from './nurseryGround';
import { assembleNursery, createNurseryParts } from './nurseryKit';
import { pallets } from './nurseryPallets';
import { pottery } from './nurseryPottery';
import { shadeHouse } from './nurseryShade';
import { shop } from './nurseryShop';
import type { BuildingBlock, BuildingOptions } from './storefrontKit';

/** 溫室、賣店與門架上的牌子和大樑：鏡頭不可以跑進去，也不可以隔著它們看車。 */
const BLOCKS: readonly BuildingBlock[] = [
  { x0: 4, x1: 60, front: -27, back: -112, top: 12 },
  { x0: -36, x1: -4, front: -54, back: -98, top: 20 },
  { x0: 56.8, x1: 59.2, front: 31.8, back: 6.2, base: 11.6, top: 16 },
];

export function createNurseryYard({ detail, lampsLit }: BuildingOptions): Group {
  const parts = createNurseryParts();
  const words = (['LOAMWORTH', 'POTTING SOIL', 'GROUND BARK', 'COMPOST', 'PEBBLES'] as const).map((text) => signText('open_lot', text));
  const [brand = '', soil = '', bark = '', compost = '', pebbles = ''] = words;
  const sign = (text: string): string => signText('open_lot', text);
  const name = sign('DAPPLEFERN');
  ground(parts, detail);
  shop(parts, { name, nursery: sign('NURSERY'), seeds: sign('SEEDS'), till: sign('PAY HERE') }, { detail, lampsLit });
  greenhouses(parts, sign('HOUSE PLANTS'), detail);
  shadeHouse(parts, detail);
  pottery(parts, detail);
  benches(parts, sign('PERENNIALS'), detail);
  clutter(parts, sign('SOIL AND BARK'), detail);
  gate(parts, name, detail);
  pallets(parts, { brand, soil, bark, compost, pebbles }, detail);
  return assembleNursery('nurseryYard', parts, { detail, lampsLit, blocks: BLOCKS });
}
