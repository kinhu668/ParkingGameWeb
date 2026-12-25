// 敞篷雙座跑車的大燈：深色的燈室裡，中間是投射燈、旁邊一個反光碗、後面兩個琥珀色的方向燈，外面一整片清玻璃。右半邊。
import type { Bucket, Buckets, Point } from './bucket';
import type { HeroPart } from './finish';
import { bowl } from './fittings';
import { Skin, type Grain, type Loop } from './panels';
import { blob, cap } from './parts';
import { NOSE_WALL, type SofttopLines } from './softtopPanels';
import { ellipse, loft } from './softtopParts';
import { upperBody } from './softtopShape';
import { FRONT_VIEW, type Field } from './surface';

/** 燈室的底：和燈罩差不多斜的一片平面，z = at + x·right + y·up。燈罩的尖角轉得急，照它的法線往裡挖會自己穿過自己。 */
const ROOM_BACK = { at: -2.465, right: 0.88, up: 0.45 } as const;
/** 燈都朝前、略往外側轉：每往外 1 m 就往後退這麼多。 */
const SWEEP = 0.55;

/** 一盞朝前的燈：中心、碗口的半寬與半高、碗多深、裡面的燈泡或玻璃球多大。 */
interface Beam {
  readonly part: HeroPart;
  readonly at: Point;
  readonly halfM: readonly [number, number];
  readonly depthM: number;
  readonly bulbM: number;
}

/** 由內往外：投射燈（近燈）、反光碗（遠燈）、兩個琥珀色的方向燈。 */
const BEAMS: readonly Beam[] = [
  { part: 'chrome', at: [0.533, 0.6, -1.79], halfM: [0.044, 0.05], depthM: 0.035, bulbM: 0.022 },
  { part: 'chrome', at: [0.605, 0.606, -1.73], halfM: [0.034, 0.05], depthM: 0.045, bulbM: 0.009 },
  { part: 'indicator', at: [0.654, 0.617, -1.68], halfM: [0.027, 0.049], depthM: 0.035, bulbM: 0 },
  { part: 'indicator', at: [0.692, 0.633, -1.63], halfM: [0.024, 0.039], depthM: 0.03, bulbM: 0 },
];

/** 曲面換成保險桿後面的車身：燈罩的下緣才不會跟著凹線翹起來。 */
export function buildSofttopNose({ grain }: { readonly grain: Grain }, lines: SofttopLines, body: Buckets<HeroPart>): void {
  const skin = new Skin(upperBody, grain);
  const { headlamp } = lines;
  if (!skin.fine) {
    skin.fill(body.of('gloss'), NOSE_WALL, headlamp, [], 0, 0.004);
    for (const { part, at, halfM } of BEAMS) {
      const spot = ellipse(skin, NOSE_WALL, NOSE_WALL.flat(...at), halfM);
      skin.fill(body.of(part === 'chrome' ? 'headlight' : part), NOSE_WALL, spot, [], 0, 0.001);
    }
    return;
  }
  buildRoom(body.of('dark'), headlamp);
  for (const { part, at, halfM, depthM, bulbM } of BEAMS) {
    const [x0, y0, z0] = at;
    const face = new Skin((x, _y, z) => z0 - z + SWEEP * (x - x0), grain);
    const ring = ellipse(face, FRONT_VIEW, [x0, y0], halfM);
    face.border(body.of('chrome'), ring, [
      [0.004, 0.002, -30],
      [0.001, 0, 0],
      [-0.002, 0.001, 40],
      [-0.002, 0.02, 90],
    ]);
    bowl(body.of(part), ring, 0.003, depthM);
    if (bulbM > 0) {
      // 玻璃球坐在一個黑色的圈裡。
      const collar = ellipse(face, FRONT_VIEW, [x0, y0], [1.35 * bulbM, 1.35 * bulbM]);
      face.fill(body.of('gloss'), FRONT_VIEW, collar, [], 0, 0.014);
      const ball: Point = [x0 + 0.004, y0, z0 + 0.012];
      const round: Field = (x, y, z) =>
        Math.hypot(x - ball[0], y - ball[1], z - ball[2]) - bulbM;
      blob(body.of('headlight'), round, ball, [bulbM, bulbM, bulbM], 5);
    }
  }
  skin.fill(body.of('lens'), NOSE_WALL, headlamp, [], 0.001, 0.0015);
}

/** 黑的燈室：牆由燈罩的邊筆直往車尾，到斜的底。 */
function buildRoom(dark: Bucket, headlamp: Loop): void {
  const { at, right, up } = ROOM_BACK;
  const edge = headlamp.map(({ at: p }): Point => [p.x - 0.003 * p.nx, p.y - 0.003 * p.ny, p.z - 0.003 * p.nz]);
  const back = edge.map(([x, y]): Point => [x, y, at + right * x + up * y]);
  loft(dark, [edge, back].map((row) => [...row, row[0]!]));
  cap(
    dark,
    { at: [0, 0, at], a: [1, 0, right], b: [0, 1, up] },
    back.map(([a, b]) => ({ a, b, na: 0, nb: 0 })),
    false,
  );
}
