// 半夜還在高架匝道上跑的幾台車（restRamps.ts），停在那一瞬間：從下面只看得到護欄上面露出來的部分——貨車的車廂、
// 廂型車的車頂、計程車的頂燈——與照在護欄上的車燈。單位是公尺，車頭朝 −z，y = 0 是路面。
import { Vector3, type BufferGeometry } from 'three';
import type { Wear } from '../materials/nightConcrete';
import { glowing, type Rgb } from './interiorKit';
import { block, only, polygons, prism, shade } from './partShapes';
import { placeAt, solid, type RampParts } from './restRampKit';
import type { Glow } from './restRampLight';
import { RAMPS, type Ramp } from './restRampLines';

type Spot = readonly [ahead: number, y: number];
const [GLASS, TYRE] = [0x14181c, 0x121314] as const;
const [HEAD, TAIL, AMBER, GREEN]: readonly [Rgb, Rgb, Rgb, Rgb] = [[7, 6.6, 5.8], [4.6, 0.2, 0.1], [3.4, 1.5, 0.25], [0.5, 3, 1.1]];

/** 側面的輪廓（凸的）往左右各拉 half。 */
const profile = (outline: readonly Spot[], half: number, color: number, wear?: Wear): BufferGeometry =>
  solid(prism(outline.map(([ahead, y]) => [ahead, -y] as const), -half, half, color).rotateX(Math.PI / 2).rotateY(Math.PI / 2), wear);
/** 貼在兩側的一片（玻璃）。 */
const sides = (outline: readonly Spot[], half: number, color: number): BufferGeometry =>
  solid(polygons([-1, 1].map((side) => {
    const corners = outline.map(([ahead, y]) => new Vector3(side * (half + 0.012), y, -ahead));
    return side === 1 ? corners : corners.reverse();
  }), color, new Vector3()));
/** 橫過車頭或車尾的一片玻璃：由下往上。 */
const screen = ([low, high]: readonly [Spot, Spot], half: number, way: 1 | -1): BufferGeometry => {
  const at = (side: number, [ahead, y]: Spot): Vector3 => new Vector3(side * half, y, -ahead - 0.015 * way);
  return solid(polygons([[at(-1, low), at(1, low), at(1, high), at(-1, high)]], GLASS, new Vector3()));
};
const lamp = (x: number, y: number, z: number, wide: number, high: number, light: Rgb): BufferGeometry =>
  solid(glowing(only(block(x - wide / 2, x + wide / 2, y - high / 2, y + high / 2, z - 0.03, z + 0.03, 0), 'left', 'right', 'front', 'back'), light));

interface Vehicle {
  readonly body: readonly BufferGeometry[];
  readonly lamps: readonly BufferGeometry[];
  /** 車頭、車尾離中心多遠。 */
  readonly nose: number;
}

/** 箱型貨車：鋁的車廂一格一格的浪板，車頭有導流罩與三顆綠色的車速燈，車廂下緣一排琥珀色的邊燈。 */
function truck(): Vehicle {
  const cab = 0x2d5c86;
  return {
    nose: 5.9,
    body: [
      profile([[-5.9, 1.15], [3.3, 1.15], [3.3, 3.72], [-5.9, 3.72]], 1.24, 0xb2c4c8, [0.9, 0.12, 0]),
      profile([[3.5, 0.6], [5.9, 0.6], [5.95, 1.6], [5.65, 2.75], [3.5, 2.85]], 1.2, cab),
      profile([[3.5, 2.8], [5.3, 2.8], [3.75, 3.62], [3.5, 3.62]], 1.08, shade(cab, 1.1)),
      profile([[-5.6, 0.1], [5.4, 0.1], [5.4, 1.15], [-5.6, 1.15]], 0.95, TYRE),
      sides([[4.55, 1.75], [5.62, 1.7], [5.4, 2.5], [4.55, 2.5]], 1.2, GLASS),
      screen([[5.93, 1.72], [5.7, 2.6]], 1.05, 1),
    ],
    lamps: [
      ...[-0.95, 0.95].flatMap((x) => [lamp(x, 0.85, -5.98, 0.3, 0.16, HEAD), lamp(x, 0.95, 5.93, 0.45, 0.14, TAIL), lamp(x, 3.6, 5.93, 0.12, 0.08, TAIL)]),
      ...[-0.55, 0, 0.55].map((x) => lamp(x, 2.9, -5.36, 0.12, 0.07, GREEN)),
      ...[-5.4, -3.5, -1.6, 0.3, 2.2].map((ahead) => lamp(1.26, 1.22, -ahead, 0.05, 0.07, AMBER)),
    ],
  };
}

interface CarLook {
  readonly color: number;
  readonly lower: readonly Spot[];
  readonly cabin: readonly Spot[];
  readonly half: number;
  /** 車頂上的燈（計程車）。 */
  readonly roofLamp?: true;
}
function car({ color, lower, cabin, half, roofLamp }: CarLook): Vehicle {
  const [rearFoot, frontFoot, frontTop, rearTop] = cabin as readonly [Spot, Spot, Spot, Spot];
  const nose = Math.max(...lower.map(([ahead]) => ahead));
  const tail = Math.min(...lower.map(([ahead]) => ahead));
  const inset = ([ahead, y]: Spot, back: number, up: number): Spot => [ahead + back, y + up];
  return {
    nose,
    body: [
      profile(lower, half, color),
      profile(cabin, half - 0.1, color),
      sides([inset(rearFoot, 0.25, 0.08), inset(frontFoot, -0.35, 0.08), inset(frontTop, -0.1, -0.1), inset(rearTop, 0.15, -0.1)], half - 0.1, GLASS),
      screen([inset(frontFoot, -0.12, 0.08), inset(frontTop, 0.08, -0.05)], half - 0.24, 1),
      profile([[tail + 0.4, 0.05], [nose - 0.4, 0.05], [nose - 0.4, 0.35], [tail + 0.4, 0.35]], half - 0.12, TYRE),
    ],
    lamps: [
      ...[-1, 1].flatMap((side) => [lamp(side * (half - 0.25), 0.68, -nose, 0.32, 0.14, HEAD), lamp(side * (half - 0.2), 0.88, -tail, 0.3, 0.16, TAIL)]),
      ...(roofLamp === undefined ? [] : [lamp(0, (frontTop[1] + rearTop[1]) / 2 + 0.12, -(frontTop[0] + rearTop[0]) / 2, 0.55, 0.16, [2.6, 2.2, 1.2])]),
    ],
  };
}
const SEDAN = {
  lower: [[-2.25, 0.3], [2.25, 0.3], [2.32, 0.72], [1.35, 0.93], [-2.3, 0.98]], cabin: [[-1.75, 0.95], [1.3, 0.9], [0.45, 1.42], [-0.95, 1.46]], half: 0.86,
} as const;
const VAN = {
  lower: [[-2.3, 0.3], [2.25, 0.3], [2.35, 0.72], [2.12, 0.98], [-2.35, 1.06]], cabin: [[-2.3, 1.03], [1.5, 0.97], [0.55, 1.84], [-2.05, 1.88]], half: 0.86,
} as const;

/** 哪一條匝道、走到哪裡、離中線往右多遠（慢車靠左）。 */
const TRAFFIC: readonly (readonly [ramp: Ramp, s: number, a: number, vehicle: () => Vehicle])[] = [
  [RAMPS.near, 358, -1.9, truck],
  [RAMPS.near, 322, 1.9, () => car({ ...VAN, color: 0xd6d6d2 })],
  [RAMPS.near, 236, 1.9, () => car({ ...SEDAN, color: 0xc8962c, roofLamp: true })],
  [RAMPS.near, 426, 1.9, () => car({ ...VAN, color: 0x8e9aa6 })],
  [RAMPS.middle, 268, 1.9, () => car({ ...SEDAN, color: 0xb9bcbe })],
  [RAMPS.middle, 372, 1.9, () => car({ ...VAN, color: 0x7d2a24 })],
  [RAMPS.main, 344, 2.4, () => car({ ...VAN, color: 0xc9ccd0 })],
];

/** 車放進 parts；回傳車燈，照在護欄、欄杆與隔音牆上。 */
export function traffic(parts: RampParts): Glow[] {
  return TRAFFIC.flatMap(([ramp, s, a, make]) => {
    const { body, lamps, nose } = make();
    const place = placeAt(ramp, s, a);
    // 路面比路線高一點（restRampDeck.ts 的斷面）。
    place.setPosition(ramp.point(s, a, 0.16));
    parts.over.push(...body.map((piece) => piece.applyMatrix4(place)));
    parts.glow.push(...lamps.map((piece) => piece.applyMatrix4(place)));
    return [
      { at: ramp.point(s + nose + 6, a + 0.6, 1.1), color: [1.5, 1.4, 1.2], reach: 5 },
      { at: ramp.point(s - nose - 1.2, a, 1), color: [0.4, 0.03, 0.02], reach: 1.5 },
    ] satisfies Glow[];
  });
}
