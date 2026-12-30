// 4-6 機場長期停車場的收費口：出場（北）與進場（南）兩條車道中間的票亭島，晚上全場最亮的地方。
// 單位是英尺；本地座標：x 往東、z 往南，y = 0 是島的頂面（車道在 −0.5）。島的水泥與紅緣石是基地自己鋪的。
// 島以外、離車道 14 ft 以內什麼都不能有；雨棚在 14 ft 以上，蓋住兩條車道。
// 分工：airportBoothCanopy.ts 雨棚與柱子、airportBoothCabin.ts 票亭、airportBoothMachines.ts 收費機與取票機、
// airportBoothGates.ts 柵欄與防撞柱、airportBoothGround.ts 線圈與價目牌。
import { Group } from 'three';
import { signText } from '../level/environmentSigns';
import type { LightPanel } from '../render/lightBake';
import { assembleAlley, createAlleyParts } from './alleyKit';
import { cabin, cabinInside } from './airportBoothCabin';
import { canopy, CANOPY_LAMP_Y, CANOPY_LAMPS, canopyColumns, canopyStains, SIGNS } from './airportBoothCanopy';
import { gates, GATES, islandGuards } from './airportBoothGates';
import { laneGround, RATES, ratesBoard } from './airportBoothGround';
import { CABIN, CANOPY, PAY_X, TICKET_X } from './airportBoothKit';
import { machines } from './airportBoothMachines';
import { dimGlassAtNight, type BuildingBlock, type BuildingOptions } from './storefrontKit';

const COOL = 0xe4efff;
const WARM = 0xffd9a4;
const SIGN_Y = (CANOPY.under + CANOPY.top) / 2;

export const AIRPORT_BOOTH_LIGHTS: readonly LightPanel[] = [
  // 雨棚的嵌燈：兩條車道與島上一片冷白。
  ...CANOPY_LAMPS.map(([x, z]): LightPanel => ({ at: [x, CANOPY_LAMP_Y - 0.1, z], facing: 'down', size: [2.06, 1.36], color: COOL, strength: 4.1, focus: 2.2 })),
  // 票亭的燈從四面的玻璃透出來。
  { at: [4, 5.2, -CABIN.half - 0.25], facing: 0, size: [7.4, 3.2], color: WARM, strength: 0.55 },
  { at: [4, 5.2, CABIN.half + 0.25], facing: 180, size: [7.4, 3.2], color: WARM, strength: 0.45 },
  { at: [CABIN.x1 + 0.3, 5.1, 0], facing: 90, size: [2.1, 3.3], color: WARM, strength: 0.3 },
  // 收邊的牌子與車道號誌。
  { at: [CANOPY.x1 + 0.5, SIGN_Y, SIGNS.exit], facing: 90, size: [6.2, 1.4], color: 0xffc04a, strength: 0.4 },
  { at: [CANOPY.x1 + 0.5, SIGN_Y, SIGNS.pay], facing: 90, size: [5.1, 1.4], color: 0xf4f6ff, strength: 0.32 },
  { at: [CANOPY.x1 + 0.5, SIGN_Y, SIGNS.shut], facing: 90, size: [1.7, 1.4], color: 0xff3a24, strength: 0.14 },
  { at: [CANOPY.x0 - 0.5, SIGN_Y, SIGNS.name], facing: 270, size: [18, 1.4], color: 0xfff6e6, strength: 0.5 },
  { at: [CANOPY.x0 - 0.5, SIGN_Y, SIGNS.enter], facing: 270, size: [1.7, 1.4], color: 0x4dffb0, strength: 0.16 },
  { at: [CANOPY.x0 - 0.5, SIGN_Y, SIGNS.keepOut], facing: 270, size: [1.7, 1.4], color: 0xff3a24, strength: 0.14 },
  // 機器面板前面的一小片光。
  { at: [PAY_X, 4.1, -1.75], facing: 0, size: [1.2, 1.2], color: 0xffe2b0, strength: 0.16 },
  { at: [TICKET_X, 4.1, 1.75], facing: 180, size: [1.2, 1.2], color: 0xbfffd9, strength: 0.16 },
  { at: [RATES.x - 0.45, 5.4, RATES.z], facing: 270, size: [4.8, 4.8], color: 0xffd98c, strength: 0.3 },
];

/** 擋光的：票亭（窗戶那一段透光）、雨棚、機箱與機器。 */
const CABIN_BLOCK = { x0: CABIN.x0, x1: CABIN.x1, back: -CABIN.half, front: CABIN.half } as const;
export const AIRPORT_BOOTH_SOLIDS: readonly BuildingBlock[] = [
  { ...CABIN_BLOCK, top: CABIN.sill },
  { ...CABIN_BLOCK, x0: CABIN.x0 - 0.3, x1: CABIN.x1 + 0.3, base: CABIN.head, top: CABIN.top },
  { x0: CANOPY.x0, x1: CANOPY.x1, back: CANOPY.z0, front: CANOPY.z1, base: CANOPY.under, top: CANOPY.top },
  ...[GATES.exit, GATES.entry].map(({ x }) => ({ x0: x - 0.5, x1: x + 0.5, back: -0.56, front: 0.56, top: 3.8 })),
  { x0: PAY_X - 0.72, x1: PAY_X + 0.72, back: -1.42, front: -0.36, top: 4.9 },
  { x0: TICKET_X - 0.72, x1: TICKET_X + 0.72, back: 0.36, front: 1.42, top: 4.9 },
  ...[CABIN.x0 - 1.1, CABIN.x1 + 1.1].flatMap((x) => [-1.38, 1.38].map((z) => ({ x0: x - 0.25, x1: x + 0.25, back: z - 0.25, front: z + 0.25, top: CANOPY.under }))),
  { x0: RATES.x, x1: RATES.x + 0.36, back: RATES.z - RATES.half, front: RATES.z + RATES.half, base: RATES.low, top: RATES.high },
];

export function createAirportBooth(options: BuildingOptions): Group {
  const { detail } = options;
  const text = (words: string): string => signText('open_lot', words);
  const [island, overhead] = [createAlleyParts(), createAlleyParts()];
  canopyColumns(island, detail);
  cabin(island, text('OPEN'), options);
  cabinInside(island, options);
  machines(island, { insert: text('INSERT TICKET'), help: text('HELP'), take: text('TAKE TICKET'), cameras: text('CAMERAS IN USE') }, options);
  gates(island, options);
  islandGuards(island, detail);
  laneGround(island, detail);
  ratesBoard(island, { title: text('RATES'), rows: ['FIRST HOUR', 'EACH DAY', 'EACH WEEK', 'LOST TICKET'].map(text) }, options);
  canopy(overhead, { name: text('LONG TERM PARKING'), exit: text('EXIT'), pay: text('PAY HERE') }, options);
  canopyStains(island, detail);

  const blocks: readonly BuildingBlock[] = [
    { x0: CABIN.x0 - 0.3, x1: CABIN.x1 + 0.3, back: -1.84, front: 1.84, top: CABIN.top },
    // 東邊的島頭：機箱、斜紋牌、防撞柱算一塊，車停在島的前面時鏡頭才會抬高，不會躲在它們後面。
    { x0: GATES.entry.x - 0.9, x1: 31.9, back: -1, front: 1, top: 5.2 },
  ];
  const building = new Group();
  building.name = 'airportBooth';
  building.add(
    dimGlassAtNight(assembleAlley('boothIsland', island, { ...options, blocks }), options),
    assembleAlley('boothCanopy', overhead, { ...options, blocks: [{ x0: CANOPY.x0, x1: CANOPY.x1, back: CANOPY.z0, front: CANOPY.z1, base: CANOPY.under, top: CANOPY.top }], roof: true }),
  );
  return building;
}
