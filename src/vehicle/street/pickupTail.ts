// 皮卡的車尾：直立的尾燈、尾門的把手與倒車鏡頭、第三煞車燈、可以踩的後保險桿與拖車座。
import type { VehicleDetail } from '../../render/quality';
import type { Buckets } from '../hero/bucket';
import type { HeroPart } from '../hero/finish';
import { pathOf, slab, stud, sweep } from '../hero/parts';
import { REAR_VIEW, SIDE_VIEW } from '../hero/surface';
import { tailLamp } from './lamps';
import { TAIL_WALL, type BedLines } from './pickupLines';
import { thickPlate } from './pickupNose';
import { rearBumperField } from './pickupShape';
import { StreetSkin } from './skin';

/** 後保險桿：下緣、烤漆的上緣、踏面；兩側停在輪子後面。 */
const [LOW_Y, WING_Y, STEP_Y] = [0.515, 0.692, 0.75];
const END_Z = 2.335;

export function buildTailLamp(skin: StreetSkin, lines: BedLines, body: Buckets<HeroPart>): void {
  const clear = skin.polygon(TAIL_WALL, skin.near(TAIL_WALL, [0.8, 0.945, 2.57], [0.852, 0.945, 2.52], [0.852, 1.046, 2.52], [0.8, 1.046, 2.57]), 0.006);
  tailLamp(skin, body, TAIL_WALL, lines.tailLamp, clear, 'reverseLight');
  // 上下兩格中間的一道黑，上面那一格再框一圈凸起來的光條。
  const bar = skin.polygon(TAIL_WALL, skin.near(TAIL_WALL, [0.795, 1.066, 2.57], [0.918, 1.066, 2.43], [0.922, 1.076, 2.42], [0.795, 1.076, 2.57]), 0);
  skin.fill(body.of('gloss'), TAIL_WALL, bar, [], 0, -0.0005);
  if (skin.fine) {
    const frame = skin.polygon(TAIL_WALL, skin.near(TAIL_WALL, [0.806, 1.1, 2.56], [0.91, 1.1, 2.45], [0.921, 1.122, 2.42], [0.921, 1.194, 2.42], [0.806, 1.2, 2.56]), 0.01);
    const inner = skin.polygon(TAIL_WALL, skin.near(TAIL_WALL, [0.822, 1.116, 2.54], [0.9, 1.116, 2.46], [0.907, 1.13, 2.45], [0.907, 1.18, 2.45], [0.822, 1.184, 2.54]), 0.006);
    thickPlate(skin, body.of('taillight'), TAIL_WALL, frame, [inner], -0.006, 0.003);
  }
}

/** 尾門把手的底座、手伸進去的暗槽、底下的倒車鏡頭。 */
export function buildGateHandle(skin: StreetSkin, body: Buckets<HeroPart>): void {
  const base = skin.polygon(REAR_VIEW, [[0, 1.238], [0.1, 1.238], [0.135, 1.262], [0.142, 1.328], [0, 1.328]], [0, 0.02, 0.02, 0.008, 0]);
  skin.plate(body.of('paint'), REAR_VIEW, base, 0.014);
  skin.plate(body.of('dark'), REAR_VIEW, skin.rect(REAR_VIEW, [0, 0.088], [1.276, 1.302], 0), 0.0155);
  skin.plate(body.of('paint'), REAR_VIEW, skin.rect(REAR_VIEW, [0, 0.082], [1.292, 1.316], 0.006), 0.024);
  if (skin.fine) {
    const eye = skin.spot(REAR_VIEW, 0, 1.255);
    stud(body.of('gloss'), { ...eye, x: 0.0001 }, 0.011, 0.019, 12);
  }
}

/** 第三煞車燈，兩邊是照貨斗的白燈。 */
export function buildCargoLamp(skin: StreetSkin, body: Buckets<HeroPart>): void {
  const [low, high] = [1.777, 1.803];
  skin.plate(body.of('gloss'), REAR_VIEW, skin.rect(REAR_VIEW, [0, 0.165], [low - 0.006, high + 0.006], 0), 0.004);
  skin.plate(body.of('taillight'), REAR_VIEW, skin.rect(REAR_VIEW, [0, 0.07], [low, high], 0), 0.008);
  skin.plate(body.of('smoke'), REAR_VIEW, skin.rect(REAR_VIEW, [0.076, 0.157], [low, high], 0), 0.008);
}

export function buildRearBumper(detail: VehicleDetail, body: Buckets<HeroPart>): void {
  const skin = StreetSkin.forTruck(rearBumperField, detail);
  const trim = body.of('trim');
  const at = (y: number) => skin.spot(SIDE_VIEW, END_Z, y);
  const [lowEnd, wingEnd, stepEnd] = [at(LOW_Y + 0.015), at(WING_Y), at(STEP_Y)];
  const [lowIn, wingIn] = [skin.spot(REAR_VIEW, 0.3, LOW_Y), skin.spot(REAR_VIEW, 0.235, WING_Y)];
  const [lowCentre, stepCentre] = [skin.spot(REAR_VIEW, 0, LOW_Y), skin.spot(REAR_VIEW, 0, STEP_Y)];
  const slant = skin.trace(REAR_VIEW, [lowIn, wingIn]);
  const shelf = skin.trace(TAIL_WALL, [wingIn, wingEnd]);
  const wing = skin.loop([skin.trace(TAIL_WALL, [lowIn, ...skin.near(TAIL_WALL, [0.75, LOW_Y, 2.7]), lowEnd]), skin.trace(SIDE_VIEW, [lowEnd, wingEnd]), shelf, slant], [0.02, 0.012, 0.01, 0.02]);
  const rest = skin.loop([skin.trace(REAR_VIEW, [lowCentre, lowIn]), slant, shelf, skin.trace(SIDE_VIEW, [wingEnd, stepEnd]), skin.trace(TAIL_WALL, [stepEnd, stepCentre]), skin.trace(REAR_VIEW, [stepCentre, lowCentre])], [0, 0.006, 0.02, 0, 0.01, 0]);
  thickPlate(skin, body.of('paint'), TAIL_WALL, wing, [], -0.0005, 0.12);
  thickPlate(skin, trim, TAIL_WALL, rest, [], 0.006, 0.13);
  // 踏面底下到尾門之間：從上面看下去是黑的。
  trim.flat([0, 0.5, 2.53], [0.78, 0.5, 2.53], [0.78, 0.79, 2.53], [0, 0.79, 2.53]);
  // 拖車座的方管：管口朝後，裡面是空的。
  const tube = pathOf([[0, 0.4, 2.3], [0, 0.4, 2.69]], [0, 1, 0]);
  sweep(trim, tube, () => slab(0.076, 0.076, 0.008, skin.fine ? 2 : 0), true);
  body.of('dark').flat([-0.026, 0.412, 2.6915], [0.026, 0.412, 2.6915], [0.026, 0.464, 2.6915], [-0.026, 0.464, 2.6915]);
}
