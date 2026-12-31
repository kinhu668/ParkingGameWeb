// 輕型敞篷車的燈：細長的頭燈（透明罩裡有一片琥珀色的方向燈）、上橘下紅帶圓形倒車燈的尾燈、前輪後面的橘色圓燈。右半邊。
import { Vector3 } from 'three';
import type { Buckets, Point } from './bucket';
import { dish, sunkRim } from './dishes';
import type { HeroPart } from './finish';
import { prisms, turned } from './grilles';
import { NOSE_WALL, TAIL_WALL, type KeiroadsterLines } from './keiroadsterLines';
import { keiroadsterField } from './keiroadsterShape';
import { Skin, type FlatKnot, type Loop, type ProfilePoint } from './panels';
import { SIDE_VIEW } from './surface';

/** 燈罩四周的黑膠條；燈裡面的黑牆由膠條底下開始。 */
const GASKET: readonly ProfilePoint[] = [
  [0.0085, 0.003, -50],
  [0.0065, -0.001, -10],
  [0.0025, -0.001, 10],
  [0.0005, 0.002, 60],
  [0.0005, 0.012, 90],
];
/** 燈室多深：車頭車尾的轉角很圓，再深裡面的牆就會打結。 */
const ROOM_M = 0.0125;

export function buildKeiroadsterLamps(skin: Skin, lines: KeiroadsterLines, body: Buckets<HeroPart>): void {
  buildHeadlamp(skin, lines, body);
  buildTailLamp(skin, lines, body);
  buildMarker(lines.side, body);
}

/** 頭燈裡的主燈（亮的那一塊）與方向燈片的四條邊：車身座標大概的一點（只用來找它在圖表上的位置）。 */
const BEAM: readonly (readonly Point[])[] = [
  [[0.386, 0.462, -1.607], [0.503, 0.462, -1.577]],
  [[0.503, 0.462, -1.577], [0.492, 0.534, -1.532]],
  [[0.492, 0.534, -1.532], [0.386, 0.529, -1.57]],
  [[0.386, 0.529, -1.57], [0.386, 0.462, -1.607]],
];
const AMBER: readonly (readonly Point[])[] = [
  [[0.576, 0.46, -1.54], [0.655, 0.4635, -1.45]],
  [[0.655, 0.4635, -1.45], [0.657, 0.48, -1.43], [0.655, 0.496, -1.42], [0.648, 0.515, -1.41], [0.639, 0.53, -1.41], [0.628, 0.5425, -1.42]],
  [[0.628, 0.5425, -1.42], [0.563, 0.5385, -1.48]],
  [[0.563, 0.5385, -1.48], [0.576, 0.46, -1.54]],
];

function buildHeadlamp(skin: Skin, { headlamp }: KeiroadsterLines, body: Buckets<HeroPart>): void {
  const flat = (at: Point): FlatKnot => NOSE_WALL.flat(...at) as FlatKnot;
  const field = (edges: typeof BEAM, round: number): Loop => skin.loop(edges.map((edge) => skin.trace(NOSE_WALL, edge.map(flat))), round);
  const [beam, amber] = [field(BEAM, 0.014), field(AMBER, 0)];
  if (!skin.fine) {
    skin.fill(body.of('accent'), NOSE_WALL, headlamp, [], 0, 0.005);
    skin.fill(body.of('headlight'), NOSE_WALL, beam, [], 0, 0.002);
    skin.fill(body.of('indicator'), NOSE_WALL, amber, [], 0, 0.002);
    return;
  }
  skin.recess(body.of('dark'), NOSE_WALL, headlamp, 0.003, ROOM_M);
  // 反光面用銀白的底：鏡面的鉻在藍天底下是藍的，照片裡整盞燈是白的。
  prisms(skin, body.of('accent'), turned(NOSE_WALL), headlamp, 0.009, 0.0025, 0.0085);
  prisms(skin, body.of('headlight'), turned(NOSE_WALL), beam, 0.013, 0.0022, 0.0045);
  prisms(skin, body.of('indicator'), turned(NOSE_WALL), amber, 0.0055, 0.0014, 0.006);
  // 燈罩：下緣一條亮邊，外端的斷面是銀灰的，朝著輪子。
  skin.border(body.of('chrome'), headlamp, [
    [0.0055, 0.006, -50],
    [0.0035, 0.002, -20],
  ]);
  skin.border(body.of('trim'), headlamp, [
    [0.0035, 0.002, -40],
    [0.0012, 0.0008, 10],
    [0, 0.003, 90],
    [0, 0.012, 90],
  ]);
  skin.fill(body.of('lens'), NOSE_WALL, headlamp, [], 0.003, 0.0008);
}

/** 倒車燈：橘紅交界上靠車身中線的一個圓，裡面一圈一圈的紋。 */
const REVERSE: Point = [0.355, 0.699, 1.583];
const REVERSE_M = 0.0305;

function buildTailLamp(skin: Skin, { tailLamp, tailAmber, tailRed }: KeiroadsterLines, body: Buckets<HeroPart>): void {
  const [u, v] = TAIL_WALL.flat(...REVERSE);
  const round = skin.disc(TAIL_WALL, u, v, REVERSE_M);
  const halves: readonly (readonly [HeroPart, Loop])[] = [['indicator', tailAmber], ['taillight', tailRed]];
  if (!skin.fine) {
    for (const [part, half] of halves) {
      skin.fill(body.of(part), TAIL_WALL, half, [], 0, 0.003);
    }
    skin.fill(body.of('reverseLight'), TAIL_WALL, round, [], 0, 0.001);
    skin.border(body.of('trim'), tailLamp, [[0.0085, 0.002, 0], [0, 0.002, 0]]);
    return;
  }
  // 燈的兩個下角壓在保險桿凸出來的肩上：格子切小，每一層才都跟著那個彎，後面的不會從前面冒出來。
  const close = new Skin(keiroadsterField, { ...skin.grain, edgeM: 0.012 });
  close.recess(body.of('dark'), TAIL_WALL, tailLamp, 0.003, ROOM_M);
  for (const [part, half] of halves) {
    prisms(close, body.of(part), TAIL_WALL, half, 0.0075, 0.0024, 0.0055);
  }
  const { nx, ny, nz } = skin.spot(TAIL_WALL, u, v);
  const way = new Vector3(nx, ny, nz);
  const rings = [0.86, 0.66, 0.46, 0.26].flatMap((share): FlatKnot[] => [[share, 0.0022], [share - 0.08, 0.0007], [share - 0.13, 0.0022]]);
  dish(body.of('reverseLight'), sunkRim(round, 0.0018), way, [[1, 0], [0.93, 0.0004], [0.88, 0.0022], ...rings, [0, 0.0022]]);
  skin.border(body.of('reverseLight'), round, [[0, 0.0018, 60], [0, 0.009, 90]]);
  skin.border(body.of('trim'), tailLamp, GASKET);
  close.fill(body.of('lens'), TAIL_WALL, tailLamp, [], 0.007, -0.0004);
}

/** 前輪後面的圓燈：一圈底座、一片微微凸的橘色燈罩。 */
const MARKER: FlatKnot = [-0.759, 0.555];
const MARKER_M = 0.034;

function buildMarker(side: Skin, body: Buckets<HeroPart>): void {
  const rim = side.disc(SIDE_VIEW, ...MARKER, MARKER_M);
  const { nx, ny, nz } = side.spot(SIDE_VIEW, ...MARKER);
  const way = new Vector3(nx, ny, nz);
  dish(body.of('trim'), sunkRim(rim, 0), way, side.fine ? [[1, 0], [0.99, -0.0025], [0.93, -0.0035], [0.9, -0.002]] : [[1, 0], [0.9, -0.002]]);
  dish(body.of('indicator'), sunkRim(rim, 0), way, side.fine ? [[0.905, -0.002], [0.88, -0.0055], [0.7, -0.0085], [0.35, -0.0105], [0, -0.011]] : [[0.9, -0.002], [0, -0.008]]);
}
