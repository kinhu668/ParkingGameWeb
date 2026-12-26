// 後巷東側的木圍籬（alleyHomes.ts）：一戶一種樣子、一種舊法。每一段都做成朝 +Z：z = 0 是碰撞的邊，木板都在它後面 0.5 ft 以內；
// 本地 x 從 0 到這一段的長度。單位是英尺。
import { Vector3, type BufferGeometry } from 'three';
import type { Rng } from '../core/rng';
import type { VehicleDetail } from '../render/quality';
import { EAST, WEST, damp, place, spans, type AlleyParts } from './alleyKit';
import { grain, tinge, timber } from './backyardHouses';
import { bar, block, only } from './partShapes';
import { panel, type BuildingBlock } from './storefrontKit';
import { mixed, polygons, shade } from './victorianHouse';

/** 削了角的直板、橫的長板、漆過有壓頂的直板、把柱子與橫木露在外面的直板。 */
type Style = 'pickets' | 'slats' | 'capped' | 'framed';

/** 圍籬：沿著 x 或 z 的一段（x0, 後, x1, 前），院子在 yard 那一側；gate 是門的左邊在本地的 x。 */
interface Run {
  readonly x0: number;
  readonly back: number;
  readonly x1: number;
  readonly front: number;
  readonly yard: 'e' | 'w' | 's' | 'n';
  readonly style: Style;
  readonly gate?: number;
}

const RUNS: readonly Run[] = [
  // 南邊的鄰居：最舊的一道，灰掉的雪松。
  { x0: 10, back: 70, x1: 10.5, front: 92, yard: 'e', style: 'pickets', gate: 6.2 },
  // 沿著街邊的人行道，到房子的牆角折回去。
  { x0: 10, back: 91.5, x1: 54, front: 92, yard: 'n', style: 'pickets' },
  { x0: 53.5, back: 86, x1: 54, front: 92, yard: 'w', style: 'pickets' },
  { x0: 10, back: 70, x1: 17, front: 70.5, yard: 's', style: 'pickets' },
  { x0: 10, back: 47.5, x1: 17, front: 48, yard: 'n', style: 'pickets' },
  { x0: 10, back: 40, x1: 10.5, front: 48, yard: 'e', style: 'pickets' },
  { x0: 10, back: 40, x1: 26, front: 40.5, yard: 's', style: 'pickets' },
  // 停皮卡的那一戶：後來換的橫板。
  { x0: 26, back: 24, x1: 26.5, front: 40, yard: 'e', style: 'slats', gate: 5.6 },
  { x0: 10, back: 23.5, x1: 26, front: 24, yard: 'n', style: 'slats' },
  { x0: 10, back: 6, x1: 10.5, front: 24, yard: 'e', style: 'slats' },
  // 自己家：與車庫同一個漆色，有壓頂。
  { x0: 10, back: -6, x1: 10.5, front: 6, yard: 'e', style: 'capped', gate: 4.4 },
  { x0: 10, back: -6, x1: 17, front: -5.5, yard: 's', style: 'capped' },
  { x0: 10, back: -28.5, x1: 17, front: -28, yard: 'n', style: 'capped' },
  { x0: 10, back: -48, x1: 10.5, front: -28, yard: 'e', style: 'capped' },
  // 北邊的鄰居：柱子朝外。
  { x0: 10, back: -48, x1: 17, front: -47.5, yard: 's', style: 'framed' },
  { x0: 10, back: -70.5, x1: 17, front: -70, yard: 'n', style: 'framed' },
  { x0: 10, back: -100, x1: 10.5, front: -70, yard: 'e', style: 'framed', gate: 24 },
];
const TOP = 6;
const GATE_WIDE = 3.4;

/** 擋光的盒子。 */
export const FENCE_SOLIDS: readonly BuildingBlock[] = RUNS.map(({ x0, back, x1, front }) => ({ x0, x1, back, front, top: TOP }));
/** 對鏡頭來說圍籬往院子那一側厚 2 ft（太薄的東西不擋鏡頭：cameraBlockers.ts）、高 9 ft（從上面越過去的時候，看得到整台車）。 */
export const FENCE_BLOCKS: readonly BuildingBlock[] = RUNS.map(({ x0, back, x1, front, yard }) => ({
  x0: yard === 'w' ? x1 - 2 : x0,
  x1: yard === 'e' ? x0 + 2 : x1,
  back: yard === 'n' ? front - 2 : back,
  front: yard === 's' ? back + 2 : front,
  top: 9,
}));

const WEATHERED = [0x8f8474, 0xa89a86] as const;
const CEDAR = [0x9a6a42, 0xb08256] as const;
const PAINT = 0xb7bfab;
const STAINED = [0x7f6650, 0x967a60] as const;
const IRON = 0x24262a;

/** 一塊直的板子：靠地的一截吸水發黑；ears 是上面兩個削掉的角。 */
function board(x0: number, x1: number, y0: number, y1: number, z: number, color: number, ears: number, detail: VehicleDetail, rng: Rng): BufferGeometry {
  const at = (x: number, y: number, back = 0): Vector3 => new Vector3(x, y, z - back);
  const damp = y0 + 0.9 + 0.5 * rng();
  const faces =
    detail === 'low'
      ? [[at(x0, y0), at(x1, y0), at(x1, y1), at(x0, y1)]]
      : [
          [at(x0, y0), at(x1, y0), at(x1, damp), at(x0, damp)],
          ears > 0 ? [at(x0, damp), at(x1, damp), at(x1, y1 - ears), at(x1 - ears, y1), at(x0 + ears, y1), at(x0, y1 - ears)] : [at(x0, damp), at(x1, damp), at(x1, y1), at(x0, y1)],
          [at(x1, y0), at(x1, y0, 0.07), at(x1, y1 - ears, 0.07), at(x1, y1 - ears)],
          [at(x0, y0, 0.07), at(x0, y0), at(x0, y1 - ears), at(x0, y1 - ears, 0.07)],
          [at(x0 + ears, y1), at(x1 - ears, y1), at(x1 - ears, y1, 0.07), at(x0 + ears, y1, 0.07)],
        ];
  return grain(
    tinge(polygons(faces, color), (_x, y) => (y < y0 + 0.01 ? 0.5 : y < y1 - ears - 0.01 ? 0.92 : 1.04)),
    Math.PI / 2,
    rng,
  );
}

/** 柱子的位置：大約 spacing 一根，門的兩邊各一根，門中間沒有。 */
function posts(length: number, spacing: number, half: number, gate: number | undefined): number[] {
  const between = (from: number, to: number): number[] => {
    const bays = Math.max(1, Math.round((to - from) / spacing));
    return Array.from({ length: bays + 1 }, (_, index) => from + ((to - from) * index) / bays);
  };
  const [first, last] = [half + 0.01, length - half - 0.01];
  return gate === undefined ? between(first, last) : [...between(first, gate - half - 0.05), ...between(gate + GATE_WIDE + half + 0.05, last)];
}

/** 門：兩邊留縫，釘在門板上的兩條鐵鉸鏈、一個門閂。 */
function hardware(parts: AlleyParts, gate: number, z: number): void {
  for (const y of [1.15, 4.7]) {
    parts.trim.push(only(block(gate - 0.22, gate + 1.35, y, y + 0.15, z, z + 0.025, IRON), 'front', 'up', 'down', 'right'));
  }
  parts.trim.push(
    only(block(gate + GATE_WIDE - 0.62, gate + GATE_WIDE + 0.16, 3.6, 3.72, z, z + 0.035, IRON), 'front', 'up', 'down', 'left', 'right'),
    only(block(gate + GATE_WIDE - 0.4, gate + GATE_WIDE - 0.2, 3.42, 3.86, z, z + 0.028, IRON), 'front', 'left', 'right', 'up', 'down'),
    // 門縫。
    ...[gate - 0.05, gate + GATE_WIDE - 0.03].map((x) => panel(x, x + 0.08, 0.1, TOP - 0.1, z + 0.004, 0x14110e)),
  );
}

/** 削了角的雪松板：高低不齊、換過幾片新的，少了一片的地方露出後面的橫木。 */
function pickets(parts: AlleyParts, length: number, gate: number | undefined, detail: VehicleDetail, rng: Rng): void {
  const z = -0.05;
  const step = 0.475;
  const count = Math.round(length / step);
  for (let index = 0; index < count; index += 1) {
    const [x0, x1] = [(length * index) / count, (length * (index + 1)) / count];
    const fate = rng();
    if (fate < 0.02 && x0 > 1 && x1 < length - 1) {
      continue;
    }
    const color = fate > 0.94 ? mixed(...CEDAR, rng()) : mixed(...WEATHERED, rng());
    const inGate = gate !== undefined && x0 > gate - 0.2 && x1 < gate + GATE_WIDE + 0.2;
    const top = (inGate ? 5.86 : 5.98) - 0.13 * rng() * rng();
    parts.wood.push(board(x0 + 0.012, x1 - 0.012 - 0.03 * rng(), 0.05 + 0.08 * rng(), top, z - 0.018 * rng(), shade(color, 0.86 + 0.26 * rng()), 0.1, detail, rng));
  }
  parts.wood.push(timber([0, length], [0, 0.42], [-0.12, -0.012], shade(WEATHERED[0], 0.72), rng, 'front', 'up'), ...[1.1, 4.7].map((y) => timber([0, length], [y, y + 0.3], [-0.3, -0.16], shade(WEATHERED[0], 0.8), rng, 'front')));
  if (gate !== undefined) {
    hardware(parts, gate, z);
  }
}

/** 橫的長板：柱子在板子前面，頂上一片壓頂。 */
function slats(parts: AlleyParts, length: number, gate: number | undefined, detail: VehicleDetail, rng: Rng): void {
  const spots = posts(length, 7.4, 0.15, gate);
  const rows = 11;
  const pitch = 5.72 / rows;
  for (const [index, x] of spots.slice(0, -1).entries()) {
    const [a, b] = [index === 0 ? 0 : x, index === spots.length - 2 ? length : (spots[index + 1] ?? length)];
    for (let row = 0; row < rows; row += 1) {
      const y = 0.12 + row * pitch;
      const color = shade(mixed(...CEDAR, rng()), row === 0 ? 0.62 : 0.84 + 0.22 * rng());
      parts.wood.push(timber([a, b], [y, y + pitch - 0.055], [-0.26, -0.2 + 0.014 * rng()], color, rng, 'front', ...(detail === 'low' ? [] : (['up', 'down'] as const))));
    }
  }
  for (const x of spots) {
    parts.wood.push(timber([x - 0.15, x + 0.15], [0, 5.86], [-0.31, -0.01], shade(CEDAR[0], 0.86), rng, 'front', 'left', 'right'));
  }
  parts.wood.push(timber([0, length], [5.84, 5.98], [-0.42, 0.03], shade(CEDAR[1], 0.95), rng, 'front', 'up', 'down', 'back'));
  if (gate !== undefined) {
    parts.wood.push(timber([gate, gate + 0.3], [0.2, 5.8], [-0.2, -0.1], CEDAR[0], rng, 'front', 'left', 'right'), timber([gate + GATE_WIDE - 0.3, gate + GATE_WIDE], [0.2, 5.8], [-0.2, -0.1], CEDAR[0], rng, 'front', 'left', 'right'));
    hardware(parts, gate, -0.1);
  }
}

/** 自己家的：漆過的直板嵌在上下兩根橫木中間，柱子有四角錐的柱帽。 */
function capped(parts: AlleyParts, length: number, gate: number | undefined, detail: VehicleDetail, rng: Rng): void {
  const step = 0.52;
  const count = Math.round(length / step);
  for (let index = 0; index < count; index += 1) {
    const [x0, x1] = [(length * index) / count, (length * (index + 1)) / count];
    parts.wood.push(board(x0 + 0.01, x1 - 0.01, 0.1, 5.5, -0.22, shade(PAINT, 0.9 + 0.14 * rng()), 0, detail, rng));
  }
  parts.wood.push(
    timber([0, length], [0.12, 0.6], [-0.3, -0.08], shade(PAINT, 0.7), rng, 'front', 'up'),
    timber([0, length], [5.3, 5.66], [-0.3, -0.08], PAINT, rng, 'front', 'up', 'down'),
    timber([0, length], [5.66, 5.8], [-0.44, 0.03], shade(PAINT, 1.06), rng, 'front', 'up', 'down', 'back'),
  );
  for (const x of posts(length, 6.6, 0.19, gate)) {
    parts.wood.push(timber([x - 0.19, x + 0.19], [0, 6.02], [-0.42, 0.02], shade(PAINT, 1.02), rng, 'front', 'left', 'right', 'back'));
    const [r, y] = [0.25, 6.02];
    const at = (dx: number, up: number, dz: number): Vector3 => new Vector3(x + dx, y + up, -0.2 + dz);
    const corners = [[-r, r], [r, r], [r, -r], [-r, -r]] as const;
    parts.wood.push(
      grain(
        polygons(
          corners.flatMap(([ax, az], index) => {
            const [bx, bz] = corners[(index + 1) % 4] ?? [ax, az];
            return [[at(ax, 0, az), at(bx, 0, bz), at(bx, 0.07, bz), at(ax, 0.07, az)], [at(ax, 0.07, az), at(bx, 0.07, bz), at(0, 0.26, 0)]];
          }),
          shade(PAINT, 1.05),
        ),
        0,
        rng,
      ),
    );
  }
  if (gate !== undefined) {
    // 門上的 Z 形木條。
    parts.wood.push(
      ...[0.9, 4.55].map((y) => timber([gate, gate + GATE_WIDE], [y, y + 0.42], [-0.22, -0.13], PAINT, rng, 'front', 'up', 'down')),
      grain(only(bar([gate + 0.2, 1.3, -0.17], [gate + GATE_WIDE - 0.2, 4.6, -0.17], 0.1, PAINT), 'left', 'right', 'up', 'down'), 0, rng),
    );
    hardware(parts, gate, -0.12);
  }
}

/** 柱子與三根橫木露在巷子這一面，板子釘在後面。 */
function framed(parts: AlleyParts, length: number, gate: number | undefined, detail: VehicleDetail, rng: Rng): void {
  const step = 0.62;
  const count = Math.round(length / step);
  for (let index = 0; index < count; index += 1) {
    const [x0, x1] = [(length * index) / count, (length * (index + 1)) / count];
    parts.wood.push(board(x0 + 0.02, x1 - 0.02, 0.06, 5.94 - 0.1 * rng(), -0.4, shade(mixed(...STAINED, rng()), 0.86 + 0.24 * rng()), 0, detail, rng));
  }
  for (const y of [0.75, 2.95, 5.2]) {
    parts.wood.push(timber([0, length], [y, y + 0.3], [-0.38, -0.24], shade(STAINED[1], 1.05), rng, 'front', 'up', 'down'));
  }
  for (const x of posts(length, 7.5, 0.15, gate)) {
    parts.wood.push(timber([x - 0.15, x + 0.15], [0, 6], [-0.3, 0], STAINED[0], rng, 'front', 'left', 'right', 'up'));
  }
  if (gate !== undefined) {
    hardware(parts, gate, -0.24);
  }
}

const BUILD = { pickets, slats, capped, framed } as const;
/** 每一種圍籬的板面在 z 多少：牆腳的水痕貼著它。 */
const FACE = { pickets: -0.006, slats: -0.18, capped: -0.214, framed: -0.394 } as const;

/** 全部的圍籬。 */
export function alleyFences(parts: AlleyParts, detail: VehicleDetail, rng: Rng): void {
  for (const { x0, back, x1, front, yard, style, gate } of RUNS) {
    const length = yard === 'e' || yard === 'w' ? front - back : x1 - x0;
    const [turn, x, z] = { e: [WEST, x0, back], w: [EAST, x1, front], s: [Math.PI, x1, back], n: [0, x0, front] }[yard] as [number, number, number];
    place(parts, turn, x, z, (side) => {
      BUILD[style](side, length, gate, detail, rng);
      // 板縫後面是黑的；從院子那一側看過來是一整面木板。
      side.matte.push(panel(0, length, 0, TOP - 0.45, -0.45, 0x171310));
      side.wood.push(timber([0, length], [0, TOP - 0.1], [-0.5, -0.46], shade(STAINED[0], 0.8), rng, 'back'));
      for (const [at, wide] of spans(0, length, 5.2)) {
        side.stains.push(damp(detail)(at, wide, style === 'capped' ? 0.6 : 0.16, 1.5, 8, FACE[style] - 0.03, Math.round(at * 31 + x0 * 7 + back)));
      }
    });
  }
}
