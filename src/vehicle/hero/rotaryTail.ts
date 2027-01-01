// 雙座轉子跑車的車尾：整條亮黑的燈條、裡面的圓燈、後保險桿與車牌的凹槽、反光片與倒車燈、側面的紅燈。右半邊。
import { Vector3 } from 'three';
import type { Buckets, Point } from './bucket';
import { dish, oval, ring, sunkRim } from './dishes';
import type { HeroPart } from './finish';
import { lamp, SHALLOW_PRISMS } from './fittings';
import { prisms } from './grilles';
import { cutPanel, slantChart } from './gtcoupeParts';
import type { FlatKnot, Skin } from './panels';
import { stud } from './parts';
import { GAP_M, TAIL_WALL, type RotaryLines } from './rotaryLines';
import { niche } from './rotaryParts';
import { rotaryField } from './rotaryShape';
import { rotaryTailLines, type RotaryTailLines } from './rotaryTailLines';
import { REAR_VIEW, settle, SIDE_VIEW } from './surface';

/** 三顆圓燈：中心（在燈條的表面上）、半徑；外面那顆是方向燈，小一點。 */
const ROUND_LAMPS: readonly { readonly at: Point; readonly radiusM: number; readonly part: HeroPart }[] = [
  { at: [0.6278, 0.7291, 1.9182], radiusM: 0.0365, part: 'indicator' },
  { at: [0.5359, 0.738, 1.9476], radiusM: 0.0395, part: 'taillight' },
  { at: [0.4414, 0.743, 1.9706], radiusM: 0.0395, part: 'taillight' },
];
/** 圓燈是一顆一顆的圓頂 [半徑的幾成, 沉多深（公尺）]：正中間最亮，往邊上暗下去，才不像一張貼紙。 */
const DOME: readonly FlatKnot[] = [
  [1, 0.0165],
  [0.95, 0.0145],
  [0.86, 0.0116],
  [0.72, 0.0081],
  [0.54, 0.0051],
  [0.3, 0.0027],
  [0, 0.002],
];
/** 遠看的圓燈是鼓起來的一小片：燈條在車角轉得急，平的會被它穿過去。 */
const BULGE: readonly FlatKnot[] = [
  [1, 0],
  [0, -0.005],
];
/** 燈窗的底多深。 */
const BACK_M = 0.021;
/** 兩個燈室的接縫：在哪裡、從多高到多高。 */
const SEAM: Point = [0.5846, 0.7287, 1.934];
const SEAM_UP_M = [0.682, 0.7725] as const;
/** 車牌凹槽的底：y = 0 的地方的 z、每高 1 公尺往後多少（上面往前倒）。 */
export const PLATE_BACK = { atZM: 2.1465, slope: -0.182 } as const;
/** 側面的紅燈比保險桿凸多少。 */
const MARKER_M = 0.0035;

export function buildRotaryTail(skin: Skin, lines: RotaryLines, body: Buckets<HeroPart>): void {
  const { fine } = skin;
  const [paint, dark, gloss] = [body.of('paint'), body.of('dark'), body.of('gloss')];
  const tail = rotaryTailLines(skin);
  skin.panel(gloss, dark, TAIL_WALL, lines.barCentre, [{ loop: tail.highBrake, edge: 0.002 }], GAP_M);
  // 第三煞車燈在燻黑的罩子後面，不踩煞車幾乎看不出來。
  const brake = { part: 'taillight', across: [0, 0.134], up: [0.8015, 0.8175] } as const;
  lamp(skin, body, TAIL_WALL, tail.highBrake, [brake], SHALLOW_PRISMS);
  skin.fill(body.of('smoke'), TAIL_WALL, tail.highBrake, [], 0, -0.0004);
  // 遠看時圓燈與反光片是貼在表面上的色塊，板子不用挖洞。
  skin.panel(gloss, dark, TAIL_WALL, lines.barOuter, fine ? [{ loop: tail.window, edge: 0.002 }] : [], GAP_M);
  cutPanel(
    skin,
    paint,
    dark,
    TAIL_WALL,
    lines.rearBumper,
    [{ loop: tail.plate, edge: 0.006 }, ...(fine ? [{ loop: tail.reflector, edge: 0.003 }] : [])],
    GAP_M,
    lines.cuts,
  );
  niche(paint, tail.plate, 0.006, PLATE_BACK.atZM, PLATE_BACK.slope);
  buildRoundLamps(skin, tail, body);
  buildReflector(skin, tail, body);
  skin.plate(body.of('fog'), SIDE_VIEW, tail.marker, MARKER_M);
  if (fine) {
    skin.fill(body.of('lens'), SIDE_VIEW, tail.marker, [], 0.002, -MARKER_M - 0.0012);
    skin.border(dark, tail.marker, [
      [0, -0.0012, 0],
      [-0.0025, -0.0008, 0],
    ]);
  }
}

/** 燻黑的燈窗：底是黑的，三顆圓燈像鼓一樣立在裡面，外面的燈罩和燈條一樣平。 */
function buildRoundLamps(skin: Skin, { window }: RotaryTailLines, body: Buckets<HeroPart>): void {
  if (skin.fine) {
    skin.recess(body.of('dark'), TAIL_WALL, window, 0.002, BACK_M);
    skin.fill(body.of('lens'), TAIL_WALL, window, [], 0.0005, 0.0006);
    // 方向燈與紅燈是兩個燈室，中間有一道接縫。
    const [u] = TAIL_WALL.flat(...SEAM);
    const seam = skin.rect(TAIL_WALL, [u - 0.0005, u + 0.0005], SEAM_UP_M, 0);
    skin.fill(body.of('chrome'), TAIL_WALL, seam, [], 0, 0.002);
  }
  for (const { at, radiusM, part } of ROUND_LAMPS) {
    const { x, y, z, nx, ny, nz } = settle(rotaryField, ...at);
    // 正對著法線看才是圓的。
    const view = slantChart([x - 0.4 * nx, y - 0.4 * ny, z - 0.4 * nz], [nx, ny, nz], 0.4);
    const axis = new Vector3(nx, ny, nz);
    const rim = ring(skin, view, [0, 0], oval(radiusM, radiusM, 0, skin.fine ? 32 : 12));
    if (skin.fine) {
      dish(body.of(part), sunkRim(rim, 0), axis, DOME);
      skin.border(body.of('dark'), rim, [
        [0, DOME[0]![1], 90],
        [0, BACK_M, 90],
      ]);
    } else {
      dish(body.of(part), sunkRim(rim, -0.001), axis, BULGE);
    }
  }
}

/** 保險桿上的紅色反光片，靠車牌那一頭嵌著透明的倒車燈。 */
function buildReflector(skin: Skin, { reflector, clear }: RotaryTailLines, body: Buckets<HeroPart>): void {
  const [red, white] = [body.of('fog'), body.of('reverseLight')];
  if (!skin.fine) {
    skin.fill(red, REAR_VIEW, reflector, [], 0, -0.004);
    skin.fill(white, REAR_VIEW, clear, [], 0, -0.006);
    return;
  }
  skin.recess(body.of('dark'), REAR_VIEW, reflector, 0.003, 0.018);
  prisms(skin, red, REAR_VIEW, reflector, 0.0065, 0.0012, 0.006);
  prisms(skin, white, REAR_VIEW, clear, 0.0045, 0.0006, 0.002);
  skin.border(white, clear, [
    [0, 0.003, 90],
    [0, 0.008, 90],
  ]);
  skin.fill(body.of('lens'), REAR_VIEW, reflector, [], 0.001, 0.0008);
}

/** 掀背門的鎖孔：只有一個，在中線上。 */
export function buildRotaryLock(skin: Skin, body: Buckets<HeroPart>): void {
  const lock = skin.spot(REAR_VIEW, 0, 0.6535);
  stud(body.of('chrome'), lock, 0.0155, 0.0025, skin.fine ? 20 : 6);
  if (skin.fine) {
    stud(body.of('trim'), lock, 0.0085, 0.0035, 12);
  }
}
