// 4-6 票亭島上的兩道柵欄（都抬著）、兩頭的防撞柱與斜紋警告牌、三角錐。
// 桿子幾乎直立：離車道 14 ft 以內不能超出島（z ±1.85）。
import { Vector3, type BufferGeometry } from 'three';
import { createRng } from '../core/rng';
import type { VehicleDetail } from '../render/quality';
import { EAST, place, turned, WEST, type AlleyParts } from './alleyKit';
import { AROUND, BLACK, GRAPHITE, lit, PANEL_WHITE, RED, REFLECTIVE, round, SHOWN, YELLOW } from './airportBoothKit';
import { hazard } from './cityGarageKit';
import { block, only, polygons, shade } from './partShapes';
import { rounded } from './publicGarageIsland';
import { panel, tube, type BuildingOptions } from './storefrontKit';

const PIVOT = 2.95;

export interface Gate {
  /** 機箱的中心；桿子在它的哪一邊（+1 = 東）。 */
  readonly x: number;
  readonly side: 1 | -1;
  /** 桿子放下來是往北（−1，出場車道）還是往南。 */
  readonly lane: 1 | -1;
  readonly long: number;
}
export const GATES: Readonly<Record<'exit' | 'entry', Gate>> = {
  exit: { x: -3.52, side: 1, lane: -1, long: 11.2 },
  entry: { x: 27, side: -1, lane: 1, long: 10.4 },
};
/** 抬起來的桿子往車道那邊斜一點點。 */
const LEAN = 0.035;

/** 紅白相間的圓角鋁桿：一段一段的反光片，邊上一排小紅燈，頂端是黑色的橡皮。 */
function arm(parts: AlleyParts, { x, side, lane, long }: Gate, options: BuildingOptions): void {
  const low = options.detail === 'low';
  const at = new Vector3(x + side * 0.72, PIVOT, 0);
  const way = new Vector3(0, Math.cos(LEAN), lane * Math.sin(LEAN));
  const across = new Vector3(0, -way.z, way.y);
  const [wide, thick, cut] = [0.17, 0.085, 0.05];
  const section = low
    ? ([[-wide, -thick], [wide, -thick], [wide, thick], [-wide, thick]] as const)
    : ([[-wide, cut - thick], [cut - wide, -thick], [wide - cut, -thick], [wide, cut - thick], [wide, thick - cut], [wide - cut, thick], [cut - wide, thick], [-wide, thick - cut]] as const);
  const point = (t: number, [u, v]: readonly [number, number]): Vector3 => at.clone().addScaledVector(way, t).addScaledVector(across, u).add(new Vector3(v, 0, 0));
  const count = 9;
  const [faces, colors]: [Vector3[][], number[]] = [[], []];
  for (let piece = 0; piece < count; piece += 1) {
    const [from, to] = [0.3 + ((long - 0.3) * piece) / count, 0.3 + ((long - 0.3) * (piece + 1)) / count];
    for (const [index, corner] of section.entries()) {
      const next = section[(index + 1) % section.length] ?? corner;
      faces.push([point(from, corner), point(to, corner), point(to, next), point(from, next)]);
      colors.push(piece % 2 === 0 ? RED : REFLECTIVE);
    }
  }
  faces.push(section.map((corner) => point(long, corner)));
  colors.push(BLACK);
  parts.trim.push(polygons(faces, colors, point(long / 2, [0, 0])));
  // 軸套：桿子夾在兩片鋼板中間。
  parts.metal.push(only(block(at.x - 0.13, at.x + 0.13, PIVOT - 0.42, PIVOT + 0.5, -0.24, 0.24, 0x5b6063), ...AROUND, 'up', 'down'));
  // 小紅燈：兩面都看得到。
  for (let lamp = 1; lamp <= (low ? 3 : 5); lamp += 1) {
    const middle = point((long * lamp) / (low ? 3.4 : 5.4), [0, 0]);
    for (const out of [-1, 1]) {
      parts.inside.push(lit(round(0, 0, 0, 0.062, 0, low ? 6 : 10).rotateY((out * Math.PI) / 2).translate(middle.x + out * (thick + 0.014), middle.y, middle.z), options, [2.6, 0.08, 0.04]));
    }
  }
}

/** 機箱：圓角的白鋼箱、深色的頂蓋（四周一圈綠燈：桿子抬著）、檢修門與鎖、黃黑的踢腳。 */
function cabinet(parts: AlleyParts, { x, side }: Gate, options: BuildingOptions): void {
  const low = options.detail === 'low';
  const steps = low ? 1 : 5;
  const box = { x0: x - 0.5, x1: x + 0.5, back: -0.56, front: 0.56, top: 0 };
  parts.metal.push(only(block(x - 0.62, x + 0.62, 0, 0.09, -0.68, 0.68, 0x686b69), ...AROUND, 'up'));
  parts.trim.push(
    ...rounded(box, 0.15, steps, [[0.03, 0.09], [0.03, 0.4]], GRAPHITE),
    ...rounded(box, 0.15, steps, [[0, 0.4], [0, 3.42]], PANEL_WHITE),
    ...rounded(box, 0.15, steps, [[0.015, 3.5], [0, 3.52], [0.02, 3.66], [0.14, 3.76], [0.3, 3.79]], GRAPHITE),
  );
  // rounded 的最後一圈會封頂：燈圈只要側面那一段。
  const [glow] = rounded(box, 0.15, steps, [[0.02, 3.42], [0.02, 3.5]], 0xffffff);
  if (glow !== undefined) {
    parts.inside.push(lit(glow, options, [0.1, 1.9, 0.62]));
  }
  // 門開在背著桿子的那一面。
  place(parts, side > 0 ? WEST : EAST, x - side * 0.5, 0, (front) => {
    front.trim.push(
      panel(-0.36, 0.36, 0.62, 3.1, 0.008, shade(PANEL_WHITE, 0.55)),
      panel(-0.345, 0.345, 0.635, 3.085, 0.014, shade(PANEL_WHITE, 0.96)),
      hazard([-0.345, 0.345, 0.66, 1.3], 0.02, 0.36),
    );
    front.metal.push(only(block(0.22, 0.3, 1.75, 1.95, 0.014, 0.05, 0x6f7472), ...SHOWN));
  });
  parts.metal.push(only(block(Math.min(x + side * 0.5, x + side * 0.6), Math.max(x + side * 0.5, x + side * 0.6), PIVOT - 0.2, PIVOT + 0.2, -0.2, 0.2, 0x3b4042), ...AROUND, 'up', 'down'));
}

export function gates(parts: AlleyParts, options: BuildingOptions): void {
  for (const gate of [GATES.exit, GATES.entry]) {
    cabinet(parts, gate, options);
    arm(parts, gate, options);
  }
}

/** 撞過的防撞柱：黃漆、黑圈、圓頂；歪一點，車門高的地方漆刮掉了。 */
function bollard(parts: AlleyParts, [x, z]: readonly [number, number], leanX: number, leanZ: number, detail: VehicleDetail): void {
  const sides = detail === 'low' ? 8 : 18;
  const lean = (piece: BufferGeometry): BufferGeometry => piece.rotateZ(leanX).rotateX(leanZ).translate(x, 0, z);
  const radius = 0.28;
  parts.trim.push(
    ...[[0, 0.85, YELLOW], [0.85, 1.4, BLACK], [1.4, 1.95, YELLOW], [1.95, 2.5, BLACK], [2.5, 3.05, YELLOW]].map(([y0 = 0, y1 = 0, color = 0]) => lean(tube(radius, radius, y1 - y0, 0, y0, 0, color, sides))),
    lean(turned([[radius, 3.05], ...(detail === 'low' ? [[0.19, 3.23]] as const : [[0.255, 3.16], [0.16, 3.25]] as const), [0.001, 3.29]], 0, 0, 0, YELLOW, sides)),
  );
  parts.stone.push(tube(0.42, 0.46, 0.06, x, 0, z, 0x827e74, sides), only(block(x - 0.3, x + 0.3, 0.05, 0.06, z - 0.3, z + 0.3, 0x827e74), 'up'));
  if (detail === 'high') {
    // 保險桿擦過去的刮痕：車從島的旁邊過，一道一道橫的，長短高低不一，露出灰底與一點鏽。
    const rng = createRng(Math.round(x * 100 + z * 10));
    for (let scrape = 0; scrape < 9; scrape += 1) {
      const [turn, y, wide, half] = [(scrape % 2 === 0 ? 0 : Math.PI) + 1.6 * (rng() - 0.5), 1.35 + 0.75 * (rng() - 0.5), 0.35 + 0.8 * rng(), 0.012 + 0.03 * rng() ** 2];
      const on = (step: number, side: number): Vector3 => {
        const angle = turn + wide * (step / 4 - 0.5);
        return new Vector3(Math.sin(angle) * (radius + 0.02), y + side * half * Math.sin((Math.PI * (step + 0.4)) / 4.8), Math.cos(angle) * (radius + 0.02));
      };
      const color = [0x8f918d, 0xb9b8b0, 0x6e4a33][scrape % 3] ?? 0x8f918d;
      parts.trim.push(lean(polygons([0, 1, 2, 3].map((step) => [on(step, -1), on(step + 1, -1), on(step + 1, 1), on(step, 1)]), color)));
    }
  }
}

/** 島頭的斜紋警告牌：兩個方向開過來的車都從牌子的右邊過，斜紋往右下。 */
function marker(parts: AlleyParts, x: number, turn: number, detail: VehicleDetail): void {
  parts.metal.push(tube(0.075, 0.075, 5.2, x, 0, 0, 0x969a98, detail === 'low' ? 5 : 9), tube(0.13, 0.17, 0.16, x, 0, 0, 0x5d615f, detail === 'low' ? 5 : 9));
  place(parts, turn, x, 0, (side) => {
    side.trim.push(only(block(-0.5, 0.5, 2.1, 5.1, 0.085, 0.105, 0x6d706d), ...AROUND, 'up', 'down'), hazard([-0.48, 0.48, 2.12, 5.08], 0.12, 0.7, -1));
  });
}

/** 三角錐：方底座、兩圈反光。 */
function cone(parts: AlleyParts, x: number, z: number, turn: number, detail: VehicleDetail): void {
  const sides = detail === 'low' ? 8 : 16;
  const orange = 0xd2521e;
  const radius = (y: number): number => 0.42 - 0.137 * y;
  parts.trim.push(
    only(block(-0.55, 0.55, 0, 0.08, -0.55, 0.55, 0x2a2c2d), ...AROUND, 'up').rotateY(turn).translate(x, 0, z),
    ...[[0.08, 1.05, orange], [1.05, 1.45, REFLECTIVE], [1.45, 1.75, orange], [1.75, 2, REFLECTIVE], [2, 2.4, orange]].map(([y0 = 0, y1 = 0, color = 0]) => tube(radius(y1), radius(y0), y1 - y0, x, y0, z, color, sides)),
  );
}

export function islandGuards(parts: AlleyParts, detail: VehicleDetail): void {
  bollard(parts, [-4.5, 0], 0.03, 0.02, detail);
  bollard(parts, [31.5, -0.72], -0.045, -0.035, detail);
  bollard(parts, [31.5, 0.72], -0.02, 0.015, detail);
  bollard(parts, [17.2, -1.4], 0, 0, detail);
  bollard(parts, [22.4, 1.4], 0.012, 0, detail);
  marker(parts, 30.3, EAST, detail);
  cone(parts, 24.4, 0.6, 0.5, detail);
  cone(parts, 25.1, -0.7, 0.2, detail);
}
