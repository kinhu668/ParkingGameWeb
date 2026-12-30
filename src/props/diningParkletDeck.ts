// 4-5 戶外座位的木作與鐵件：墊在排水溝上面的鋼框與木地板、花箱、木架、42 吋高的欄杆，與給車看的反光片、軟桿、擋車塊。
// 單位是英尺；座標同 diningParklet.ts（北邊的馬路是 −Z、柏油是 y = 0）。
import { Vector3, type BufferGeometry } from 'three';
import type { Rng } from '../core/rng';
import type { VehicleDetail } from '../render/quality';
import { turned, type AlleyParts } from './alleyKit';
import { grain, timber } from './backyardHouses';
import { bar, block, only, polygons, shade, type BoxFace } from './partShapes';
import type { Spot } from './plazaStores';
import { wire } from './wires';

/** 木地板與人行道一樣高。 */
export const DECK = 0.5;
/** 花箱上緣、土面。 */
export const BOX = { top: 2.72, soil: 2.5 } as const;
/** 外緣；轉角讓出一塊給軟桿站。 */
const EDGE = { x: 15.97, z: 2.97, notchX: 15.45, notchZ: -1.72 } as const;
/** 花箱朝車的面比鋼框往裡退 0.2 ft（北邊的 z、兩端的 x）：常春藤垂在這一條裡，不會伸到車道上。 */
export const [STREET_FACE, END_FACE] = [-2.76, 15.76];
/** 北邊與兩端的花箱多寬。 */
const END_X = 14.66;
/** 木架的柱子：北邊的站在花箱裡，南邊的貼著路緣。 */
export const POSTS_X = [-15.1, -7.6, 0, 7.6, 15.1] as const;
export const POST_Z = { north: -2.36, south: 2.74 } as const;
/** 橫樑的底與頂、椽子的頂。 */
export const BEAM = { low: 8.7, high: 9.25, rafter: 9.67 } as const;

const CEDAR = 0x9d7a58;
const TIMBER = 0x75594a;
const STEEL = 0x26292b;

/** 沿著南北向的木板：木紋是橫的（timber 只看寬與高，會當成直的）。 */
const lengthwise = ([x0, x1]: Spot, [y0, y1]: Spot, [z0, z1]: Spot, color: number, rng: Rng, ...faces: readonly BoxFace[]): BufferGeometry =>
  grain(only(block(x0, x1, y0, y1, z0, z1, shade(color, 0.88 + 0.24 * rng())), ...faces), 0, rng);

/** 鋼框：外圈的槽鋼、底下可調的腳，中間是黑的；雨水從底下沿著路緣流。 */
function frame(parts: AlleyParts, low: boolean): void {
  const { x, z, notchX, notchZ } = EDGE;
  parts.matte.push(only(block(-notchX + 0.25, notchX - 0.25, 0, DECK - 0.04, -z + 0.25, z, 0x0c0b0a), 'back', 'left', 'right', 'up'));
  const channel = (x0: number, x1: number, z0: number, z1: number, ...faces: readonly BoxFace[]): BufferGeometry => only(block(x0, x1, 0.13, DECK - 0.02, z0, z1, STEEL), ...faces, 'down');
  parts.trim.push(channel(-notchX, notchX, -z, STREET_FACE + 0.05, 'back', 'up'), channel(-x, x, z - 0.2, z, 'front'));
  for (const side of [-1, 1] as const) {
    const [outer, inner] = [side * x, side * notchX];
    const face = side < 0 ? 'left' : 'right';
    parts.trim.push(
      channel(Math.min(inner, inner - side * 0.2), Math.max(inner, inner - side * 0.2), -z, notchZ, face),
      channel(Math.min(outer, inner), Math.max(outer, inner), notchZ, notchZ + 0.2, 'back'),
      channel(Math.min(outer, side * (END_FACE - 0.05)), Math.max(outer, side * (END_FACE - 0.05)), notchZ, z, face, 'up'),
    );
    for (const at of low ? [] : [-1.4, 0.6, 2.7]) {
      parts.metal.push(only(block(outer - side * 0.2 - 0.08, outer - side * 0.2 + 0.08, 0, 0.13, at - 0.08, at + 0.08, 0x8f9391), 'left', 'right', 'back', 'front'));
    }
  }
  for (let at = -15; at < 15.5 && !low; at += 3.75) {
    parts.metal.push(only(block(at - 0.08, at + 0.08, 0, 0.13, -z + 0.1, -z + 0.26, 0x8f9391), 'left', 'right', 'back'));
  }
}

/** 木地板：沿著路的長條，接頭錯開；走得最多的地方磨得比較淺。最南邊的一條在兩端的花箱外面，一直鋪到鋼框。 */
function deck(parts: AlleyParts, low: boolean, rng: Rng): void {
  const [z0, z1, gap] = [EDGE.notchZ, EDGE.z, 0.02];
  const rows = low ? 5 : 10;
  const wide = (z1 - z0) / rows;
  for (let row = 0; row < rows; row += 1) {
    const back = z0 + row * wide;
    const worn = 1 + 0.16 * Math.exp(-((row / rows - 0.72) ** 2) * 14);
    const reach = (x: number): number => (row === rows - 1 && Math.abs(x) === END_X ? Math.sign(x) * END_FACE : x);
    for (let left = -END_X - 9 * rng(); left < END_X; left += 9.6) {
      const [from, to] = [Math.max(-END_X, left), Math.min(END_X, left + 9.6)];
      if (to - from > 0.3) {
        parts.wood.push(timber([reach(from) + gap / 2, reach(to) - gap / 2], [DECK - 0.1, DECK], [back + gap, back + wide - gap], shade(0x85705d, worn), rng, 'up'));
      }
    }
  }
  // 地板與人行道之間的鋼踏板。
  parts.metal.push(only(block(-EDGE.x, EDGE.x, DECK - 0.02, DECK + 0.02, z1 - 0.2, z1 + 0.03, 0x6d7170), 'up', 'front', 'back'));
}

/** 花箱：黑的角鋼、一條一條橫的雪松板，板與板之間露出暗縫；上緣一圈壓條。 */
function planter(parts: AlleyParts, [x0, x1]: Spot, [z0, z1]: Spot, detail: VehicleDetail, rng: Rng): void {
  const low = detail === 'low';
  const { top, soil } = BOX;
  parts.matte.push(only(block(x0 + 0.09, x1 - 0.09, DECK, soil, z0 + 0.09, z1 - 0.09, 0x1d1713), 'back', 'front', 'left', 'right'), only(block(x0 + 0.1, x1 - 0.1, soil - 0.1, soil, z0 + 0.1, z1 - 0.1, 0x2b2018), 'up'));
  const rows = low ? 3 : 5;
  const pitch = (top - DECK - 0.06) / rows;
  const edges = low ? [] : (['up', 'down'] as const);
  for (let row = 0; row < rows; row += 1) {
    const [y0, y1] = [DECK + 0.04 + row * pitch, DECK + 0.04 + (row + 1) * pitch - 0.075];
    parts.wood.push(
      timber([x0 + 0.03, x1 - 0.03], [y0, y1], [z0, z0 + 0.09], CEDAR, rng, 'back', ...edges),
      timber([x0 + 0.03, x1 - 0.03], [y0, y1], [z1 - 0.09, z1], CEDAR, rng, 'front', ...edges),
      lengthwise([x0, x0 + 0.09], [y0, y1], [z0 + 0.03, z1 - 0.03], CEDAR, rng, 'left', ...edges),
      lengthwise([x1 - 0.09, x1], [y0, y1], [z0 + 0.03, z1 - 0.03], CEDAR, rng, 'right', ...edges),
    );
  }
  for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]] as const) {
    const [left, back] = [Math.min(x, x + (x === x0 ? 0.13 : -0.13)), Math.min(z, z + (z === z0 ? 0.13 : -0.13))];
    parts.trim.push(only(block(left - 0.012, left + 0.142, DECK, top, back - 0.012, back + 0.142, STEEL), 'left', 'right', 'front', 'back'));
  }
  const cap = (a: number, b: number, c: number, d: number, ...sides: readonly BoxFace[]): BufferGeometry => timber([a, b], [top, top + 0.09], [c, d], TIMBER, rng, 'up', ...sides);
  parts.wood.push(cap(x0 - 0.02, x1 + 0.02, z0 - 0.02, z0 + 0.2, 'back', 'front', 'left', 'right'), cap(x0 - 0.02, x1 + 0.02, z1 - 0.2, z1 + 0.02, 'back', 'front', 'left', 'right'), cap(x0 - 0.02, x0 + 0.2, z0 + 0.2, z1 - 0.2, 'left', 'right'), cap(x1 - 0.2, x1 + 0.02, z0 + 0.2, z1 - 0.2, 'left', 'right'));
}

/** 木架：柱子（底下是鋼座）、兩根長樑、一排椽子，柱頭的斜撐讓它不會往旁邊倒。 */
function pergola(parts: AlleyParts, low: boolean, rng: Rng): void {
  const half = 0.155;
  for (const x of POSTS_X) {
    for (const [z, foot] of [[POST_Z.north, BOX.soil - 0.1], [POST_Z.south, DECK]] as const) {
      parts.wood.push(timber([x - half, x + half], [foot, BEAM.low], [z - half, z + half], TIMBER, rng, 'left', 'right', 'front', 'back'));
      for (const side of [-1, 1]) {
        if (Math.abs(x + side * 0.9) < EDGE.x) {
          parts.wood.push(only(bar([x + side * 0.1, BEAM.low - 0.95, z], [x + side * 0.95, BEAM.low + 0.05, z], 0.17, shade(TIMBER, 0.92)), 'left', 'right', 'up', 'down'));
        }
      }
    }
    if (!low) {
      const shoe = half + 0.02;
      parts.trim.push(only(block(x - shoe, x + shoe, DECK, DECK + 0.42, POST_Z.south - shoe, POST_Z.south + shoe, STEEL), 'left', 'right', 'front', 'back', 'up'), only(block(x - 0.3, x + 0.3, DECK, DECK + 0.04, POST_Z.south - 0.22, POST_Z.south + 0.22, STEEL), 'left', 'right', 'back', 'up'));
    }
  }
  for (const z of [POST_Z.north, POST_Z.south]) {
    parts.wood.push(timber([-EDGE.x, EDGE.x], [BEAM.low, BEAM.high], [z - 0.13, z + 0.13], TIMBER, rng));
  }
  const count = low ? 8 : 15;
  for (let index = 0; index <= count; index += 1) {
    const x = -15.7 + (31.4 * index) / count;
    parts.wood.push(rafter(x, shade(TIMBER, 0.9 + 0.24 * rng())));
  }
}

/** 一根椽子：兩端的下角斜切。 */
function rafter(x: number, color: number): BufferGeometry {
  const [half, tip, low, high] = [0.07, EDGE.z, BEAM.high, BEAM.rafter];
  const side: readonly Spot[] = [[-tip + 0.32, low], [tip - 0.32, low], [tip, low + 0.24], [tip, high], [-tip, high], [-tip, low + 0.24]];
  const at = (px: number, [z, y]: Spot): Vector3 => new Vector3(px, y, z);
  const edges = side.map((from, index) => {
    const to = side[(index + 1) % side.length] ?? from;
    return [at(x - half, from), at(x + half, from), at(x + half, to), at(x - half, to)];
  });
  return polygons([side.map((spot) => at(x - half, spot)), side.map((spot) => at(x + half, spot)), ...edges], color, new Vector3(x, (low + high) / 2, 0));
}

/** 地板上 42 吋高的扶手，中間拉兩條鋼索。 */
function railing(parts: AlleyParts, low: boolean): void {
  const top = DECK + 3.5;
  const { north, south } = POST_Z;
  const [first, last] = [POSTS_X[0], POSTS_X[POSTS_X.length - 1] ?? 0];
  parts.trim.push(block(first, last, top - 0.09, top, north - 0.07, north + 0.07, STEEL), ...[first, last].map((x) => block(x - 0.07, x + 0.07, top - 0.09, top, north, south, STEEL)));
  for (const y of low ? [] : [top - 0.42, top - 0.8]) {
    parts.wires.push(wire(new Vector3(first, y, north), new Vector3(last, y, north), 0.014, 0.01, 'low'), ...[first, last].map((x) => wire(new Vector3(x, y, north), new Vector3(x, y, south), 0.014, 0.01, 'low')));
  }
}

/** 黃黑斜紋的反光牌，朝西（車開過來的方向）；斜紋往車流那一側低下去。 */
function objectMarker(parts: AlleyParts, x: number, [y0, y1]: Spot, [z0, z1]: Spot): void {
  parts.enamel.push(only(block(x, x + 0.04, y0, y1, z0, z1, 0xe3b21c), 'left', 'up', 'front', 'back'));
  const [wide, drop] = [z1 - z0, 0.75];
  const faces: Vector3[][] = [];
  for (let y = y0 - drop; y < y1; y += 0.52) {
    // 每一道黑紋是一片平行四邊形，上下超出牌子的切掉。
    const clip = (value: number): number => Math.min(y1 - 0.02, Math.max(y0 + 0.02, value));
    const corner = (z: number, value: number): Vector3 => new Vector3(x - 0.012, clip(value), z);
    const steps = 6;
    for (let step = 0; step < steps; step += 1) {
      const [a, b] = [step / steps, (step + 1) / steps];
      const [za, zb] = [z0 + wide * a, z0 + wide * b];
      const [low, high] = [corner(za, y + drop * a), corner(zb, y + drop * b)];
      const [lowTop, highTop] = [corner(za, y + drop * a + 0.26), corner(zb, y + drop * b + 0.26)];
      if (lowTop.y - low.y > 0.01 || highTop.y - high.y > 0.01) {
        faces.push([low, high, highTop, lowTop].filter((point, index, all) => index === 0 || point.distanceTo(all[index - 1] ?? point) > 0.001));
      }
    }
  }
  parts.enamel.push(polygons(faces.filter((face) => face.length > 2), 0x1b1b1a));
}

/** 橘色的軟桿：黑橡膠座、兩圈白的反光帶。 */
function delineator(parts: AlleyParts, x: number, z: number, low: boolean): void {
  const sides = low ? 6 : 14;
  const ring = (radius: number, y0: number, y1: number, color: number): BufferGeometry => turned([[radius, y0], [radius, y1]], x, 0, z, color, sides);
  parts.matte.push(turned([[0.2, 0.01], [0.2, 0.07], [0.14, 0.13], [0.01, 0.14]], x, 0, z, 0x1a1b1c, sides));
  parts.enamel.push(turned([[0.1, 0.1], [0.095, 3.15], [0.075, 3.24], [0.01, 3.26]], x, 0, z, 0xd9541e, sides), ring(0.106, 2.05, 2.35, 0xe6e4da), ring(0.106, 2.6, 2.9, 0xe6e4da));
}

/** 回收橡膠的擋車塊：上窄下寬、黃色的反光斜紋、兩根打進柏油的釘。 */
function wheelStop(parts: AlleyParts, x: number, low: boolean): void {
  const [z0, z1, foot, head, high] = [-1.1, 1.9, 0.25, 0.17, 0.4];
  const at = (side: number, y: number, z: number, out = 0): Vector3 => new Vector3(x + side * (foot + (head - foot) * (y / high) + out), y, z);
  const body = [
    [at(-1, 0, z0), at(-1, 0, z1), at(-1, high, z1), at(-1, high, z0)],
    [at(1, 0, z0), at(1, 0, z1), at(1, high, z1), at(1, high, z0)],
    [at(-1, high, z0), at(1, high, z0), at(1, high, z1), at(-1, high, z1)],
    [at(-1, 0, z0), at(1, 0, z0), at(1, high, z0), at(-1, high, z0)],
    [at(-1, 0, z1), at(1, 0, z1), at(1, high, z1), at(-1, high, z1)],
  ];
  parts.matte.push(polygons(body, 0x2b2c2d, new Vector3(x, high / 2, (z0 + z1) / 2)));
  for (const middle of low ? [-0.5, 1.3] : [-0.75, -0.05, 0.85, 1.55]) {
    const lift = 0.012;
    const band = (z: number): Vector3[] => [at(-1, 0.06, z, lift), at(-1, high, z, lift).setY(high + lift), at(1, high, z, lift).setY(high + lift), at(1, 0.06, z, lift)];
    const [near, far] = [band(middle - 0.13), band(middle + 0.13)];
    parts.enamel.push(polygons([0, 1, 2].map((edge) => [near[edge], near[edge + 1], far[edge + 1], far[edge]] as Vector3[]), 0xe2ad1e, new Vector3(x, 0, middle)));
  }
  for (const z of low ? [] : [z0 + 0.62, z1 - 0.62]) {
    parts.metal.push(turned([[0.075, 0], [0.06, 0.035], [0.01, 0.04]], x, high, z, 0x8d8f8c, 8));
  }
}

/** 北側花箱的角上直的黃色反光條，與鋼框上一顆一顆的琥珀色反光片。 */
function reflectors(parts: AlleyParts, low: boolean): void {
  const back = (face: number, x0: number, x1: number, y0: number, y1: number, color: number): BufferGeometry => only(block(x0, x1, y0, y1, face - 0.028, face, color), 'back', 'left', 'right');
  for (const x of low ? [-15.3, 15.3] : [-15.3, -7.85, -7.35, -0.25, 0.25, 7.35, 7.85, 15.3]) {
    parts.enamel.push(back(STREET_FACE, x - 0.05, x + 0.05, 1.1, 2.3, 0xd9a91c));
  }
  for (let x = -13.6; x < 14 && !low; x += 3.9) {
    parts.enamel.push(back(-EDGE.z, x - 0.13, x + 0.13, 0.22, 0.36, 0xc26a14));
  }
}

/** 全部的木作與鐵件。 */
export function structure(parts: AlleyParts, detail: VehicleDetail, rng: Rng): void {
  const low = detail === 'low';
  const { notchX, notchZ } = EDGE;
  frame(parts, low);
  deck(parts, low, rng);
  // 北邊四個花箱站在柱子之間，兩端各一個；中間留 0.06 的縫。
  for (const [from, to] of [[-notchX, -7.62], [-7.56, -0.03], [0.03, 7.56], [7.62, notchX]] as const) {
    planter(parts, [from, to], [STREET_FACE, notchZ - 0.03], detail, rng);
  }
  planter(parts, [-END_FACE, -END_X], [notchZ + 0.03, 2.5], detail, rng);
  planter(parts, [END_X, END_FACE], [notchZ + 0.03, 2.5], detail, rng);
  pergola(parts, low, rng);
  railing(parts, low);
  objectMarker(parts, -notchX - 0.07, [0.72, 2.66], [-2.74, -1.8]);
  reflectors(parts, low);
  for (const side of [-1, 1]) {
    delineator(parts, side * 15.74, -2.74, low);
    wheelStop(parts, side * 19.75, low);
  }
}
