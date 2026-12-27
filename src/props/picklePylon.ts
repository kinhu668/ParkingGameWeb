// 店與車道之間的花圃裡、這一關的地標：一根鋼管頂著一條玻璃鋼的酸黃瓜火箭——一顆一顆的疣、紅色的尾翼、圓窗、
// 壓克力的火焰與霓虹；鋼管上一塊兩面的 DRIVE THRU 燈箱，箭頭指著東邊的車道。
import { TorusGeometry, Vector3, type BufferGeometry } from 'three';
import { createRng } from '../core/rng';
import { createAlleyParts, place, turned, type AlleyParts } from './alleyKit';
import { tinge } from './backyardHouses';
import { bulbs, dim, glowSheet } from './cinemaKit';
import { around, oval, skin } from './furnitureShapes';
import { glowing, type Rgb } from './interiorKit';
import { tinted } from './lotProps';
import { slab, spread } from './nightSouthKit';
import { block, cylinder, only, polygons, shade, type Point } from './partShapes';
import { CHROME, CREAM, neonPipe, RED, WHITE } from './pickleKit';
import { lettering } from './signLetters';
import { addParts, electricalBox, tube, type BuildingOptions } from './storefrontKit';

/** 鋼管的位置；黃瓜的中心在哪裡、頭往東歪多少弧度。 */
export const PYLON = { x: 28.1, z: -14, pickle: [27.5, 27], tilt: 0.42 } as const;
/** 鋼管上的燈箱：半寬、上下緣、正反兩面離鋼管多遠。 */
export const PYLON_SIGN = { half: 2.9, y0: 10.6, y1: 14, out: 0.72 } as const;

/** 黃瓜的長軸是 y：尾巴的切口、最粗的地方、鼻尖，與最粗的半徑；圓窗的高度。 */
const [TAIL, WAIST, NOSE, GIRTH, PORT] = [-7, 0.4, 9, 2.8, 2.6];
/** 尾巴那一頭的弧如果沒切掉會有多長。 */
const TAIL_ARC = 9.05;

const radiusAt = (y: number): number => GIRTH * (1 - Math.min(1, Math.abs(y - WAIST) / (y > WAIST ? NOSE - WAIST : TAIL_ARC)) ** 2.4) ** 0.588;

/** 黃瓜的皮：直的稜與一顆一顆的疣。疣的尖端黃綠、兩道稜之間深，鼻子那一頭淺。 */
function pickleSkin(low: boolean): BufferGeometry {
  const rng = createRng(0xd111);
  const [rows, sides] = low ? [15, 14] : [62, 50];
  const warts = (low ? [] : spread(TAIL + 0.9, NOSE - 1.1, 11)).flatMap((y) => {
    const [count, first] = [Math.max(4, Math.round((2 * Math.PI * radiusAt(y)) / 1.5)), rng() * 6];
    return Array.from({ length: count }, (_, index) => {
      const [angle, up, size] = [first + ((index + 0.5 * rng()) / count) * Math.PI * 2, y + 0.7 * (rng() - 0.5), 0.4 + 0.24 * rng()];
      return { at: new Vector3(Math.cos(angle) * radiusAt(up), up, Math.sin(angle) * radiusAt(up)), size, high: size * (0.42 + 0.14 * rng()) };
    });
  }).filter(({ at }) => Math.hypot(at.x, at.y - PORT) > 1.5);
  const tones: Rgb[] = [];
  const [from, to] = [Math.asin((TAIL - WAIST) / TAIL_ARC), 0.985 * (Math.PI / 2)];
  const rings = spread(from, to, rows).map((turn) => {
    const y = WAIST + Math.sin(turn) * (turn > 0 ? NOSE - WAIST : TAIL_ARC);
    return Array.from({ length: sides }, (_, side) => {
      const angle = (side / sides) * Math.PI * 2;
      const point = new Vector3(Math.cos(angle) * radiusAt(y), y, Math.sin(angle) * radiusAt(y));
      const wart = warts.reduce((most, { at, size, high }) => Math.max(most, high * Math.max(0, 1 - point.distanceToSquared(at) / (size * size)) ** 2), 0);
      const ridge = Math.cos(9 * angle + 0.5 * Math.sin(y * 0.55));
      // 直的淺色條紋從鼻子往下漸漸不見；疣的尖端是黃的。
      const pale = Math.max(0, ridge) * (0.25 + 0.75 * Math.max(0, (y + 2) / 11));
      const bright = 0.74 + 0.7 * pale;
      tones.push([bright * (0.85 + 0.55 * pale + 5 * wart), bright * (1 + 2.6 * wart), bright * (1 + 0.5 * pale + 0.8 * wart)]);
      const swell = 1 + (0.045 * ridge + wart) / Math.max(0.5, radiusAt(y));
      return point.set(point.x * swell, y, point.z * swell);
    });
  });
  // 頭尾兩個切口的頂點排在最後，沿用第一圈的顏色。
  return tinge(skin(rings, 0x628f1e), (_x, _y, _z, index) => tones[index % tones.length] ?? 1);
}

/** 一片後掠的尾翼（朝 +X）：高度、從哪裡到哪裡、半厚；翼尖比尾巴低，像站在地上的腳。 */
const FIN = [[-2, 2.42, 2.56, 0.05], [-3.4, 2.1, 3.12, 0.17], [-5, 1.8, 3.8, 0.23], [-6.6, 1.3, 4.36, 0.24], [-7.5, 2.3, 4.62, 0.21], [-8.6, 3.5, 4.84, 0.16], [-9.6, 4.34, 4.92, 0.11], [-10.1, 4.72, 4.9, 0.05]] as const;

/** 火焰的三條火舌（x, y），每一條都是凸的；外緣一圈霓虹。 */
const TONGUES = [
  [[-1.3, -7], [-1.85, -8.7], [-1.5, -10.6], [-0.72, -9.4], [-0.45, -7]],
  [[-0.45, -7], [-0.72, -9.4], [0, -12.6], [0.72, -9.4], [0.45, -7]],
  [[0.45, -7], [0.72, -9.4], [1.5, -10.6], [1.85, -8.7], [1.3, -7]],
] as const;
const FLAME_EDGE = [[-1.3, -7], [-1.85, -8.7], [-1.5, -10.6], [-0.72, -9.4], [0, -12.6], [0.72, -9.4], [1.5, -10.6], [1.85, -8.7], [1.3, -7]] as const;

/** 一片壓克力的火焰，兩面都亮：根部橘黃、尖端紅（再亮就只剩一片白）。 */
function flame(options: BuildingOptions): BufferGeometry[] {
  const power = options.lampsLit ? 1 : 0.35;
  const plates = [1, -1].map((side) => {
    const plate = polygons(TONGUES.map((tongue) => (side > 0 ? [...tongue] : [...tongue].reverse()).map(([x, y]) => new Vector3(x, y, side * 0.05))), 0);
    return tinge(glowing(plate, [1, 1, 1]), (_x, y) => {
      const cool = Math.min(1, (TAIL - y) / 4.2);
      return dim([1.15 - 0.35 * cool, 0.32 - 0.29 * cool, 0.012 - 0.006 * cool], power);
    });
  });
  return [...plates, neonPipe(FLAME_EDGE.map(([x, y]): Point => [x, y, 0]), 0.075, 'amber', options)];
}

/** 圓窗（朝 +Z）：鍍鉻的圈、鼓出來的燈罩，中間亮、邊上暗。 */
function porthole(parts: AlleyParts, { detail, lampsLit }: BuildingOptions): void {
  const [z, sides, power] = [radiusAt(PORT) - 0.06, detail === 'low' ? 9 : 22, lampsLit ? 1 : 0.35];
  parts.steel.push(tinted(new TorusGeometry(1, 0.17, detail === 'low' ? 4 : 7, sides).translate(0, PORT, z), CHROME));
  const lens = glowing(turned([[0.95, 0], [0.78, 0.17], [0.45, 0.3], [0, 0.35]], 0, 0, 0, 0, sides).rotateX(Math.PI / 2), [1, 1, 1]);
  parts.inside.push(tinge(lens, (x, y) => dim([2.5, 1.75, 0.75], power * (1.15 - 0.6 * Math.hypot(x, y)))).translate(0, PORT, z));
}

/** 整支火箭：尾巴朝下、長軸是 y，中心在原點。 */
function rocket(options: BuildingOptions): AlleyParts {
  const low = options.detail === 'low';
  const parts = createAlleyParts();
  parts.enamel.push(pickleSkin(low));
  for (const turn of [Math.PI, Math.PI / 3, -Math.PI / 3]) {
    parts.enamel.push(...around(turn, [skin(FIN.map(([y, r0, r1, half]) => oval((r0 + r1) / 2, y, 0, (r1 - r0) / 2, half, 2.2, low ? 6 : 12)), RED)]));
    parts.inside.push(...around(turn, [neonPipe(FIN.slice(1).map(([y, , r1]): Point => [r1 + 0.1, y, 0]), 0.055, 'red', options)]));
    // 皮上的霓虹：在兩片尾翼的中間，從脖子一路到尾巴。
    parts.inside.push(...around(turn + Math.PI, [neonPipe(spread(-6.3, 6, low ? 7 : 14).map((y): Point => [radiusAt(y) + 0.24, y, 0]), 0.065, 'green', options)]));
  }
  const [neck, count] = [6.3, low ? 10 : 24];
  parts.inside.push(
    neonPipe(spread(0, Math.PI * 2, count).slice(1).map((angle): Point => [Math.cos(angle) * (radiusAt(neck) + 0.24), neck, Math.sin(angle) * (radiusAt(neck) + 0.24)]), 0.065, 'green', options, true),
    ...flame(options),
    ...around(Math.PI / 2, flame(options)),
  );
  parts.steel.push(tinted(new TorusGeometry(1.86, 0.32, low ? 4 : 10, low ? 9 : 36).rotateX(Math.PI / 2).translate(0, TAIL + 0.05, 0), CHROME));
  porthole(parts, options);
  const south = createAlleyParts();
  porthole(south, options);
  addParts(parts, south, (piece) => piece.rotateY(Math.PI));
  return parts;
}

/** 燈箱的一面（朝 +Z）：紅色的壓克力、兩行字、一圈燈泡，底下一支箭頭。toEast：東邊在哪一側。 */
function driveThru(side: AlleyParts, words: readonly string[], toEast: 1 | -1, options: BuildingOptions): void {
  const { half, y0, y1, out } = PYLON_SIGN;
  const low = options.detail === 'low';
  const power = options.lampsLit ? 1 : 0.4;
  side.inside.push(glowSheet(-half, half, y0, y1, out, low ? 4 : 10, low ? 2 : 6, (u, v) => dim([1.05, 0.085, 0.035], power * (0.55 + 0.75 * Math.sin(u * Math.PI) * Math.sin(v * Math.PI)))));
  side.steel.push(
    ...[y0, y1].map((y) => slab(-half - 0.08, half + 0.08, y - 0.08, y + 0.08, out - 0.1, out + 0.08, CHROME)),
    ...[-half, half].map((x) => slab(x - 0.08, x + 0.08, y0, y1, out - 0.1, out + 0.08, CHROME)),
  );
  for (const [line, word] of words.entries()) {
    side.letters.push(lettering(word, { x: 0, y: y1 - 1.48 - line * 1.42, z: out + 0.03, height: 1.12, depth: 0.12, color: 0xf3e6c4 }, options.detail));
  }
  const arrow = [[-half, 9], [1.7, 9], [1.7, 8.3], [half + 0.75, 9.35], [1.7, 10.4], [1.7, 9.7], [-half, 9.7]] as const;
  const at = (x: number, y: number, z: number): Vector3 => new Vector3(x * toEast, y, z);
  const [a, b, c, d, e, f, g] = arrow.map(([x, y]) => at(x, y, out)) as [Vector3, Vector3, Vector3, Vector3, Vector3, Vector3, Vector3];
  const plates = [[a, b, f, g], [c, d, e]].map((plate) => (toEast > 0 ? plate : plate.reverse()));
  const rim = arrow.map(([x, y], index) => {
    const [nextX, nextY] = arrow[(index + 1) % arrow.length] ?? [x, y];
    return [at(x, y, out - 0.24), at(nextX, nextY, out - 0.24), at(nextX, nextY, out), at(x, y, out)];
  });
  side.enamel.push(polygons(plates, 0xd99a1e), polygons(toEast > 0 ? rim : rim.map((face) => face.reverse()), CREAM));
  const lamps = [...spread(-half + 0.35, 1.5, low ? 4 : 8).map((x) => [x, 9.35] as const), [2.25, 9], [2.25, 9.7], [2.95, 9.35]] as const;
  side.inside.push(bulbs(lamps.map(([x, y]) => ({ point: at(x, y, out), out: new Vector3(0, 0, 1) })), 0.13, options));
}

export function rocketPylon(parts: AlleyParts, text: string, options: BuildingOptions): void {
  const low = options.detail === 'low';
  const { x, z, pickle: [pickleX, pickleY], tilt } = PYLON;
  addParts(parts, rocket(options), (piece) => piece.rotateZ(-tilt).translate(pickleX, pickleY, z));
  // 鋼管插進黃瓜的肚子，接縫套一圈紅色的托座。
  parts.trim.push(tube(0.47, 0.6, 23, x, 0.4, z, WHITE, low ? 8 : 18));
  parts.enamel.push(turned([[0.56, 20.4], [0.7, 20.6], [1.1, 22.6]], x, 0, z, RED, low ? 8 : 18));
  // 混凝土基座、底板與螺栓。
  parts.stone.push(cylinder(1.2, 1.25, 0.7, x, 0, z, 0x8f8b81, low ? 8 : 20));
  parts.metal.push(only(block(x - 0.92, x + 0.92, 0.35, 0.45, z - 0.92, z + 0.92, 0x6f7472), 'front', 'back', 'left', 'right', 'up'));
  for (const [dx, dz] of low ? [] : ([[-0.72, -0.72], [0.72, -0.72], [0.72, 0.72], [-0.72, 0.72]] as const)) {
    parts.metal.push(cylinder(0.07, 0.07, 0.3, x + dx, 0.58, z + dz, 0x7d8280, 6));
  }
  const words = text.split(' ');
  const { half, y0, y1, out } = PYLON_SIGN;
  parts.trim.push(only(block(x - half, x + half, y0, y1, z - out, z + out, shade(WHITE, 0.9)), 'left', 'right', 'up', 'down'));
  place(parts, 0, x, z, (side) => driveThru(side, words, 1, options));
  place(parts, Math.PI, x, z, (side) => driveThru(side, words, -1, options));
  // 開關箱，電線管往下進基座。
  place(parts, Math.PI, x, z - 0.56, (side) => electricalBox(side, 0, 4.4, 0, 6.6));
}
