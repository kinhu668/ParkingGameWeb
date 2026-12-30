// 4-6 機場的接駁車：廂型車底盤的小巴（長 25、寬 8、高 10 ft），亮著燈停在走道東端讓客人下車，車頭朝西（−X）、車門在北側（−Z）。
// 零件都照車子的慣例做（車頭朝 −Z，見 shuttleBusKit.ts），最後整台轉過來。
// 分工：shuttleBusBody.ts 車廂、shuttleBusCab.ts 車頭、shuttleBusChassis.ts 輪子與底盤、shuttleBusCabin.ts 車裡、shuttleBusLamps.ts 燈與燈牌。
import type { Group } from 'three';
import type { LightPanel } from '../render/lightBake';
import { shuttleBody } from './shuttleBusBody';
import { shuttleCab } from './shuttleBusCab';
import { shuttleCabin } from './shuttleBusCabin';
import { shuttleChassis } from './shuttleBusChassis';
import { LIGHTS, shuttleLamps } from './shuttleBusLamps';
import { addParts, assembleBuilding, createParts, dimGlassAtNight, type BuildingBlock, type BuildingOptions } from './storefrontKit';

export const SHUTTLE_BUS_LIGHTS: readonly LightPanel[] = LIGHTS;

/** 擋光與擋鏡頭的：車廂、引擎蓋、駕駛座與罩在上面的頭罩。 */
export const SHUTTLE_BUS_SOLIDS: readonly BuildingBlock[] = [
  { x0: -5.3, x1: 12.1, back: -3.8, front: 3.8, base: 1.2, top: 9.3 },
  { x0: -12.3, x1: -5.3, back: -3.2, front: 3.2, base: 1.2, top: 4.4 },
  { x0: -8.6, x1: -5.3, back: -2.9, front: 2.9, base: 4.4, top: 7.35 },
  { x0: -7.5, x1: -5.3, back: -3.7, front: 3.7, base: 7.35, top: 9.2 },
];

export function createShuttleBus(options: BuildingOptions): Group {
  const bus = createParts();
  shuttleBody(bus, options);
  shuttleCab(bus, options);
  shuttleChassis(bus, options);
  shuttleCabin(bus, options);
  shuttleLamps(bus, options);

  const parts = createParts();
  addParts(parts, bus, (piece) => piece.rotateY(Math.PI / 2));
  return dimGlassAtNight(assembleBuilding('shuttleBus', parts, { ...options, blocks: SHUTTLE_BUS_SOLIDS }), options);
}
