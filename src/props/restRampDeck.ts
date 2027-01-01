// 高架匝道的橋面（restRamps.ts）：水泥的箱型樑與兩邊的護欄、靠停車場那一邊的鋼欄杆、店後面那一段防止東西掉下來的網、
// 中間那條有一段隔音牆（下面是鋁板，上面是透明板），還有掛在樑旁邊的電纜槽。沿著路線掃出來，單位是公尺。
import { BufferAttribute, BufferGeometry, Color } from 'three';
import { ROAD, SMOOTH, weathered, type Wear } from '../materials/nightConcrete';
import type { VehicleDetail } from '../render/quality';
import type { RampParts } from './restRampKit';
import { LAMP } from './restRampLight';
import { RAMPS, type Ramp } from './restRampLines';

type Spot = readonly [a: number, b: number];
/** 斷面上的一片，照行車方向看是順時針：從哪裡到哪裡、顏色、兩個邊的明暗（轉角裡比較暗）。 */
interface Side {
  readonly from: Spot;
  readonly to: Spot;
  readonly color: number;
  readonly dim?: Spot;
  readonly wear?: Wear;
}

const CONCRETE = { near: 0xb3b0a6, middle: 0xaaa9a4, main: 0x9fa09e } as const;
const [STEEL, RAIL, ALUMINIUM] = [0x8d9296, 0xa7acae, 0xa9b3ae] as const;
/** 護欄比路面線高多少、多厚。 */
const PARAPET = { top: 1.25, thick: 0.22 } as const;

/** 一段路切成幾步：弦離弧最多 sag，直的路最多 most（燈照出來的一圈一圈要有頂點）；離停車場越遠步子越大。 */
function stationsOf(ramp: Ramp, from: number, to: number, detail: VehicleDetail): number[] {
  const [sag, most] = detail === 'high' ? [0.016, 5] : [0.1, 13];
  const list: number[] = [];
  for (let s = from; s < to - 0.5; ) {
    list.push(s);
    const { at: { x, z }, bend } = ramp.stationAt(s);
    const far = Math.hypot(x, z);
    s += Math.min(most, Math.sqrt((8 * sag) / Math.max(1e-6, Math.abs(bend)))) * (far < 125 ? 1 : far < 260 ? 3 : 8);
  }
  return [...list, to];
}

/** 沿著路線掃出斷面上的每一片。貼圖座標：走了多遠、離這一片的上緣多遠；路面是離中線多遠。 */
function sweep(ramp: Ramp, along: readonly number[], sides: readonly Side[]): BufferGeometry[] {
  return sides.map(({ from, to, color, dim = [1, 1], wear = SMOOTH }) => {
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const paints = dim.map((k) => new Color(color).multiplyScalar(k));
    const corners = along.flatMap((s) => {
      const out = ramp.stationAt(s).right.multiplyScalar((from[1] - to[1]) / long).setY((to[0] - from[0]) / long).normalize();
      return [from, to].map((spot, index) => ({
        at: ramp.point(s, ...spot),
        out,
        uv: [s, wear === ROAD ? spot[0] : (from[1] >= to[1] ? index : 1 - index) * long],
        paint: paints[index] ?? new Color(),
      }));
    });
    const geometry = new BufferGeometry();
    const set = (name: string, values: readonly number[], size: number): void => {
      geometry.setAttribute(name, new BufferAttribute(new Float32Array(values), size));
    };
    set('position', corners.flatMap(({ at }) => at.toArray()), 3);
    set('normal', corners.flatMap(({ out }) => out.toArray()), 3);
    set('uv', corners.flatMap(({ uv }) => uv), 2);
    set('color', corners.flatMap(({ paint }) => paint.toArray()), 3);
    geometry.setIndex(along.slice(1).flatMap((_, step) => [0, 1, 3, 0, 3, 2].map((corner) => 2 * step + corner)));
    return weathered(geometry, wear);
  });
}

/** 斷面右半邊的外皮，由上往下：護欄的外面、懸臂的底、斜角、腹板。 */
function outerSides({ half, deep }: Ramp, color: number): readonly [Side, Side, Side, Side] {
  const wide = half / 5.2;
  const [edge, root, haunch, foot]: readonly [Spot, Spot, Spot, Spot] = [[half, -0.05], [3.3 * wide, -0.36], [2.72 * wide, -0.82], [2.2 * wide, -deep]];
  return [
    { from: [half, PARAPET.top], to: edge, color, wear: [10, 1, 0] },
    { from: edge, to: root, color, dim: [0.85, 0.5], wear: [5, 0.3, 0] },
    { from: root, to: haunch, color, dim: [0.5, 0.62], wear: [5, 0.3, 0] },
    { from: haunch, to: foot, color, dim: [0.68, 1], wear: [5, 0.75, 0] },
  ];
}
const mirrored = ({ from, to, dim = [1, 1], ...rest }: Side): Side => ({ ...rest, from: [-to[0], to[1]], to: [-from[0], from[1]], dim: [dim[1], dim[0]] });
/** 往外浮一點點：貼在外皮上的東西。 */
function lifted({ from, to }: Side, by: number, color: number): Side {
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const [a, b] = [(by * (from[1] - to[1])) / long, (by * (to[0] - from[0])) / long];
  return { from: [from[0] + a, from[1] + b], to: [to[0] + a, to[1] + b], color };
}

function girder(parts: RampParts, ramp: Ramp, color: number, detail: VehicleDetail): void {
  const along = stationsOf(ramp, ...ramp.reach, detail);
  const { half } = ramp;
  const right = outerSides(ramp, color);
  const foot = right[3].to;
  const bottom: Side = { from: foot, to: [-foot[0], foot[1]], color, dim: [1, 0.8], wear: [5, 0, 0] };
  // 左邊背對停車場，手機上不畫。
  parts.under.push(...sweep(ramp, along, [...right, bottom, ...(detail === 'high' ? right.map(mirrored).reverse() : [])]));
  const [top, face, curb]: readonly [Spot, Spot, Spot] = [[half, PARAPET.top], [half - PARAPET.thick, PARAPET.top], [half - 0.36, 0.16]];
  const left = ([a, b]: Spot): Spot => [-a, b];
  // 路面在燈頭下面多一條邊，燈照出來的亮塊才在路上。
  const lane: Spot = [half - LAMP.arm, 0.16];
  parts.over.push(...sweep(ramp, along, [
    { from: left(top), to: left(face), color },
    { from: left(face), to: left(curb), color, wear: [10, 0.6, 0] },
    ...[[left(curb), left(lane)], [left(lane), lane], [lane, curb]].map(([from = lane, to = lane]): Side => ({ from, to, color: 0x54565a, wear: ROAD })),
    { from: curb, to: face, color, wear: [10, 0.6, 0] },
    { from: face, to: top, color },
  ]));
  // 伸縮縫：一圈黑的縫，護欄外面蓋著一片鋼板。
  for (const s of ramp.joints) {
    parts.under.push(
      ...sweep(ramp, [s - 0.06, s + 0.06], [...right, bottom].map((side) => lifted(side, 0.02, 0x232426))),
      ...sweep(ramp, [s - 0.42, s + 0.42], [{ from: [half + 0.05, 1.2], to: [half + 0.05, 0.02], color: STEEL }]),
    );
  }
}

/** 站在右邊護欄上的一排柱子：只有看得到的那一面。 */
function posts(ramp: Ramp, from: number, to: number, pitch: number, high: number, thick: number, color: number): BufferGeometry[] {
  const a = ramp.half - 0.08;
  return Array.from({ length: Math.round((to - from) / pitch) + 1 }, (_, index) => from + index * pitch).flatMap((s) =>
    sweep(ramp, [s - thick / 2, s + thick / 2], [{ from: [a, PARAPET.top + high], to: [a, PARAPET.top], color }]),
  );
}
/** 順著右邊的護欄走的一根橫桿，比護欄高 high：正面與底面。 */
function railing(ramp: Ramp, along: readonly number[], high: number, thick: number, color: number): BufferGeometry[] {
  const [a, b] = [ramp.half - 0.06, PARAPET.top + high];
  return sweep(ramp, along, [
    { from: [a, b], to: [a, b - thick], color },
    { from: [a, b - thick], to: [a - thick, b - thick], color },
  ]);
}

/** 店後面那一段的網、中間那條的隔音牆：從哪裡到哪裡、比護欄高多少。 */
const NET = { from: 286, to: 346, high: 1.7 } as const;
const SCREEN = { from: 224, to: 312, high: 2.4, solid: 0.6 } as const;

function edges(parts: RampParts, detail: VehicleDetail): void {
  const { near, middle, main } = RAMPS;
  const pitch = detail === 'high' ? 2 : 4;
  const stretch = (ramp: Ramp, from: number, to: number): number[] => stationsOf(ramp, from, to, detail);
  for (const [ramp, from, to] of [[near, 100, NET.from], [near, NET.to, 520], [middle, 100, SCREEN.from], [middle, SCREEN.to, 520], [main, 60, 560]] as const) {
    parts.over.push(...railing(ramp, stretch(ramp, from, to), 0.48, 0.11, RAIL));
    if (detail === 'high') {
      parts.over.push(...posts(ramp, from + 1, to - 1, pitch, 0.4, 0.09, RAIL));
    }
  }
  const net = stretch(near, NET.from, NET.to);
  parts.over.push(...posts(near, NET.from, NET.to, pitch, NET.high, 0.09, RAIL), ...[0.12, NET.high * 0.55, NET.high].flatMap((high) => railing(near, net, high, 0.07, RAIL)));
  parts.clear.push(...sweep(near, net, [{ from: [near.half - 0.07, PARAPET.top + NET.high], to: [near.half - 0.07, PARAPET.top], color: 0x9aa4aa }]));

  const wall = stretch(middle, SCREEN.from, SCREEN.to);
  const { high, solid } = SCREEN;
  const a = middle.half - 0.1;
  parts.over.push(
    ...posts(middle, SCREEN.from, SCREEN.to, pitch, high, 0.14, STEEL),
    ...railing(middle, wall, high + 0.06, 0.1, STEEL),
    ...sweep(middle, wall, [{ from: [a, PARAPET.top + solid], to: [a, PARAPET.top], color: ALUMINIUM, wear: [2, 0.4, 0.3] }]),
  );
  parts.clear.push(...sweep(middle, wall, [{ from: [a, PARAPET.top + high], to: [a, PARAPET.top + solid], color: 0xa9c8c0 }]));
}

/** 掛在懸臂底下的電纜槽。 */
function cableTray(parts: RampParts, ramp: Ramp, from: number, to: number, detail: VehicleDetail): void {
  const [a, b] = [ramp.half - 1.5, -0.62];
  parts.under.push(...sweep(ramp, stationsOf(ramp, from, to, detail), [
    { from: [a, b], to: [a, b - 0.2], color: STEEL },
    { from: [a, b - 0.2], to: [a - 0.36, b - 0.2], color: STEEL, dim: [0.8, 0.8] },
  ]));
}

export function decks(parts: RampParts, detail: VehicleDetail): void {
  const { near, middle, main } = RAMPS;
  girder(parts, near, CONCRETE.near, detail);
  girder(parts, middle, CONCRETE.middle, detail);
  girder(parts, main, CONCRETE.main, detail);
  edges(parts, detail);
  cableTray(parts, near, 120, 500, detail);
  cableTray(parts, middle, 130, 480, detail);
}
