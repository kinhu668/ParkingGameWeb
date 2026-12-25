// 敞篷雙座跑車的車尾燈：黑色的燈室裡，由外往內是紅色反光片、大紅圓、橘圓、倒車燈；後緣中間一片杏仁形的第三煞車燈。右半邊。
import type { Buckets, Point } from './bucket';
import type { HeroPart } from './finish';
import { bowl } from './fittings';
import { Skin, type Grain } from './panels';
import { TAIL_WALL, wallLine, type SofttopLines } from './softtopPanels';
import { upperBody } from './softtopShape';

const ROOM_M = 0.05;

/** 一盞圓燈：中心（車身座標）、半徑、外圈的鍍鉻框多寬。 */
interface Round {
  readonly part: HeroPart;
  readonly at: Point;
  readonly radiusM: number;
  readonly rimM: number;
}

const ROUNDS: readonly Round[] = [
  { part: 'taillight', at: [0.684, 0.731, 1.842], radiusM: 0.05, rimM: 0.006 },
  { part: 'indicator', at: [0.57, 0.725, 1.92], radiusM: 0.036, rimM: 0.0 },
  { part: 'reverseLight', at: [0.452, 0.705, 1.951], radiusM: 0.028, rimM: 0.005 },
];
const REFLECTOR: readonly Point[] = [
  [0.7375, 0.765, 1.741],
  [0.715, 0.767, 1.79],
  [0.718, 0.7, 1.798],
  [0.7375, 0.694, 1.758],
];

/** 橘圓外面那圈紅的多寬。 */
const AMBER_RING_M = 0.014;

/** 燈罩貼著保險桿上面的車身，不跟著凹線翹。 */
export function buildSofttopTail({ grain }: { readonly grain: Grain }, lines: SofttopLines, body: Buckets<HeroPart>): void {
  const skin = new Skin(upperBody, grain);
  const { tailLamp, brakeLamp } = lines;
  const { fine } = skin;
  const reflector = skin.loop(
    REFLECTOR.map((from, i) =>
      skin.trace(TAIL_WALL, [TAIL_WALL.flat(...from), TAIL_WALL.flat(...REFLECTOR[(i + 1) % 4]!)]),
    ),
    0.004,
  );
  const inside = fine ? 0.012 : 0.001;
  const discs = ROUNDS.map(({ part, at, radiusM }) =>
    skin.disc(TAIL_WALL, ...TAIL_WALL.flat(...at), fine && part === 'indicator' ? radiusM + AMBER_RING_M : radiusM),
  );
  if (fine) {
    skin.recess(body.of('dark'), TAIL_WALL, tailLamp, 0.003, ROOM_M);
    skin.fill(body.of('gloss'), TAIL_WALL, tailLamp, discs, 0.002, 0.024);
  } else {
    skin.fill(body.of('gloss'), TAIL_WALL, tailLamp, [], 0, 0.004);
  }
  skin.fill(body.of('taillight'), TAIL_WALL, reflector, [], 0, inside);
  ROUNDS.forEach(({ part, at, radiusM, rimM }, i) => {
    if (!fine) {
      skin.fill(body.of(part), TAIL_WALL, discs[i]!, [], 0, inside);
      return;
    }
    // 橘圓外面還有一圈紅的。
    const ring = part === 'indicator' ? skin.disc(TAIL_WALL, ...TAIL_WALL.flat(...at), radiusM) : discs[i]!;
    if (part === 'indicator') {
      skin.fill(body.of('taillight'), TAIL_WALL, discs[i]!, [ring], 0, inside + 0.004);
      skin.border(body.of('taillight'), discs[i]!, [
        [0, inside + 0.004, 0],
        [0, inside + 0.012, 90],
      ]);
    }
    skin.border(body.of('chrome'), ring, [
      [0.002, inside + 0.003, -30],
      [0, inside, 0],
      [-rimM, inside + 0.001, 30],
      [-rimM, inside + 0.02, 90],
    ]);
    bowl(body.of(part), ring, inside + 0.002, 0.022);
  });
  if (fine) {
    skin.fill(body.of('lens'), TAIL_WALL, tailLamp, [], 0.001, 0.0015);
  }

  // 第三煞車燈：整片紅，兩端燻黑。
  skin.fill(body.of('taillight'), TAIL_WALL, brakeLamp, [], 0, 0.004);
  // 燈片不投影，緊貼在後面要有一片黑的，太陽才不會從這裡照進影子裡。
  skin.fill(body.of('dark'), TAIL_WALL, brakeLamp, [], 0, 0.007);
  const smoked = skin.loop(
    [
      wallLine(skin, TAIL_WALL, [0.165, 0.8745, 1.954], [0.23, 0.8655, 1.955], [0.336, 0.8455, 1.953]),
      wallLine(skin, TAIL_WALL, [0.336, 0.8455, 1.953], [0.22, 0.8385, 1.968], [0.165, 0.8365, 1.97]),
      wallLine(skin, TAIL_WALL, [0.165, 0.8365, 1.97], [0.165, 0.8745, 1.954]),
    ],
    0,
  );
  skin.fill(body.of('smoke'), TAIL_WALL, smoked, [], 0.001, 0.003);
}
