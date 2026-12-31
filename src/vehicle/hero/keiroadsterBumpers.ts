// 輕型敞篷車的前後保險桿：車牌兩旁各兩排口子、車尾車牌的凹槽。和車身是同一片曲面，切成自己的板子。右半邊。
import type { Buckets } from './bucket';
import type { HeroPart } from './finish';
import { prisms } from './grilles';
import { cutPanel } from './gtcoupeParts';
import { GAP_M, NOSE_WALL, TAIL_WALL, type KeiroadsterLines } from './keiroadsterLines';
import { tunnel } from './keiroadsterParts';
import { Skin, type FlatKnot, type Loop } from './panels';
import { FRONT_VIEW, REAR_VIEW, type Chart, type Field } from './surface';

/** 板子的下緣往裡折多深；口子的邊折多深（再往裡是 tunnel 的四壁）。 */
const RETURN_M = 0.022;
const FOLD_M = 0.005;

/** 一個口子：下緣、外端、上緣的節點 [x, y]（內端是直的）。裡面那片面板由 splitM 往外是一條一條的橫稜，往裡是黑洞。 */
interface Slot {
  readonly low: readonly FlatKnot[];
  readonly end: readonly FlatKnot[];
  readonly splitM: number;
  /** 挖到底以後剩下多大：內下角、外上角。下緣往上斜，從上面看得到車身色的一條。 */
  readonly back: readonly [FlatKnot, FlatKnot];
}
const NOSE_SLOTS: readonly Slot[] = [
  {
    low: [[0.16, 0.341], [0.489, 0.341]],
    end: [[0.487, 0.362], [0.483, 0.377], [0.475, 0.388], [0.462, 0.394], [0.444, 0.396], [0.16, 0.397]],
    splitM: 0.343,
    back: [[0.16, 0.348], [0.466, 0.397]],
  },
  {
    low: [[0.16, 0.2625], [0.45, 0.2625]],
    end: [[0.466, 0.267], [0.48, 0.283], [0.487, 0.3], [0.486, 0.316], [0.475, 0.326], [0.446, 0.327], [0.16, 0.327]],
    splitM: 0.33,
    back: [[0.16, 0.275], [0.465, 0.327]],
  },
];
const TAIL_SLOTS: readonly Slot[] = [
  {
    low: [[0.204, 0.4505], [0.521, 0.4505]],
    end: [[0.52, 0.464], [0.517, 0.471], [0.51, 0.483], [0.498, 0.498], [0.476, 0.508], [0.446, 0.51], [0.204, 0.51]],
    splitM: 0.3465,
    back: [[0.232, 0.463], [0.499, 0.51]],
  },
  {
    low: [[0.204, 0.38], [0.5, 0.38]],
    end: [[0.513, 0.387], [0.522, 0.405], [0.527, 0.425], [0.522, 0.4345], [0.508, 0.437], [0.204, 0.437]],
    splitM: 0.3465,
    back: [[0.232, 0.396], [0.503, 0.437]],
  },
];
/** 口子的底：越往外側越淺。 */
const noseFloor: Field = (x, y, z) => -z - 1.5419 - 0.37 * (y - 0.3) + 0.19 * x * x - 0.085 * x;
const tailFloor: Field = (x, _y, z) => z - 1.5915 + 0.135 * x * x - 0.058 * x;

/** 車尾車牌的凹槽：上寬下窄，底往後躺，上面深、下面幾乎和保險桿齊平。 */
const PLATE_WELL = { topYM: 0.54, lowYM: 0.341, topXM: 0.194, lowXM: 0.187 } as const;
const wellFloor: Field = (_x, y, z) => z - 1.633 + 0.06 * y;

export function buildKeiroadsterBumpers(skin: Skin, lines: KeiroadsterLines, body: Buckets<HeroPart>): void {
  const { open } = lines;
  const paint = body.of('paint');
  const dark = body.of('dark');
  const fold = skin.fine ? FOLD_M : 0;

  const noseSlots = NOSE_SLOTS.map((slot) => opening(skin, FRONT_VIEW, slot));
  cutPanel(skin, paint, dark, NOSE_WALL, lines.noseCover, noseSlots.map((loop) => ({ loop, edge: FOLD_M })), GAP_M, {
    lines: [open.archNose, open.noseLow],
    returnM: RETURN_M,
  });

  const { topYM, lowYM, topXM, lowXM } = PLATE_WELL;
  const well = skin.loop(
    [
      skin.trace(REAR_VIEW, [[0, lowYM], [lowXM, lowYM]]),
      skin.trace(REAR_VIEW, [[lowXM, lowYM], [topXM, topYM]]),
      skin.trace(REAR_VIEW, [[topXM, topYM], [0, topYM]]),
      skin.trace(REAR_VIEW, [[0, topYM], [0, lowYM]]),
    ],
    [0, 0.02, 0.024, 0],
  );
  const tailSlots = TAIL_SLOTS.map((slot) => opening(skin, REAR_VIEW, slot));
  cutPanel(skin, paint, dark, TAIL_WALL, lines.tailCover, [well, ...tailSlots].map((loop) => ({ loop, edge: FOLD_M })), GAP_M, {
    lines: [open.tailArch, open.tailLow],
    returnM: RETURN_M,
  }, lines.tailFolds);
  const floor = new Skin(wellFloor, skin.grain);
  const back = tunnel(paint, well, fold, floor, REAR_VIEW, (x, y) => [0.93 * x, lowYM + 0.002 + 0.975 * (y - lowYM)]);
  floor.fill(paint, REAR_VIEW, back, [], 0, 0);

  for (const [slots, loops, view, field] of [
    [NOSE_SLOTS, noseSlots, FRONT_VIEW, noseFloor],
    [TAIL_SLOTS, tailSlots, REAR_VIEW, tailFloor],
  ] as const) {
    slots.forEach((slot, i) => fillSlot(new Skin(field, skin.grain), view, slot, loops[i]!, fold, body));
  }
}

/** 口子在外皮上的那一圈；splitM 是上下緣各一個節點，底的那一圈才切得開。 */
function opening(skin: Skin, view: Chart, { low, end, splitM }: Slot): Loop {
  const [from, to] = [low[0]!, low[1]!];
  const top = end.at(-1)!;
  return skin.loop(
    [
      skin.trace(view, [from, [splitM, from[1]]]),
      skin.trace(view, [[splitM, from[1]], to]),
      skin.trace(view, [to, ...end.slice(0, -1)]),
      skin.trace(view, [end.at(-2)!, [splitM, top[1]]]),
      skin.trace(view, [[splitM, top[1]], top]),
      skin.trace(view, [top, from]),
    ],
    0,
  );
}

function fillSlot(floor: Skin, view: Chart, slot: Slot, loop: Loop, fromM: number, body: Buckets<HeroPart>): void {
  const [[lowX, lowY], [endX, topY]] = slot.back;
  const xs = loop.map(({ at }) => at.x);
  const ys = loop.map(({ at }) => at.y);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const back = tunnel(body.of('paint'), loop, fromM, floor, view, (x, y) => [
    lowX + ((x - x0) / (x1 - x0)) * (endX - lowX),
    lowY + ((y - y0) / (y1 - y0)) * (topY - lowY),
  ]);
  floor.fill(body.of('dark'), view, back, [], 0, 0);
  if (floor.fine) {
    const split = lowX + ((slot.splitM - x0) / (x1 - x0)) * (endX - lowX);
    prisms(floor, body.of('trim'), view, back.filter(({ at }) => at.x > split - 1e-4), 0.012, 0.004, -0.006);
  }
}
