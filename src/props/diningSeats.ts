// 4-5 餐廳街戶外的桌椅與燈串：鐵的小圓桌、折疊椅、桌上的東西，與掛著燈泡的電線。人行道上（diningWalk.ts）與戶外座位（diningParklet.ts）共用。
// 單位是英尺。椅子在原點做好（地面是 y = 0、坐的人朝 +Z），再轉到定位。
import { Vector3, type BufferGeometry } from 'three';
import type { Rng } from '../core/rng';
import type { VehicleDetail } from '../render/quality';
import { createAlleyParts, turned, type AlleyParts } from './alleyKit';
import { dim } from './cinemaKit';
import { glowing, type Rgb } from './interiorKit';
import { bar, block, only, polygons, shade, type Point } from './partShapes';
import { addParts, type BuildingOptions } from './storefrontKit';
import { pipe } from './tubes';
import { wire } from './wires';

/** 桌面離地多高。 */
export const TABLE_FT = 2.45;
const IRON = 0x24272a;

/** 一根彎的扁鐵條（椅背）：中間往後凹 bow，前後兩面都看得到。 */
function backSlat(y: number, high: number, z: number, lean: number, color: number, steps: number): BufferGeometry {
  const at = (step: number, up: number): Vector3 => {
    const t = (step / steps) * 2 - 1;
    return new Vector3(t * 0.66, y + up, z - 0.1 * (1 - t * t) - lean * up);
  };
  const faces = Array.from({ length: steps }, (_, step) => [at(step, 0), at(step + 1, 0), at(step + 1, high), at(step, high)]);
  return polygons([...faces, ...faces.map((face) => [...face].reverse())], color);
}

/** 折疊的小鐵椅：兩邊各一對交叉的腳、五根鐵條的椅面、兩根彎的椅背。turn 是坐的人面向哪裡（弧度，0 = +Z）。 */
export function bistroChair(parts: AlleyParts, [x, z]: readonly [number, number], floor: number, turn: number, color: number, detail: VehicleDetail): void {
  const low = detail === 'low';
  const local = createAlleyParts();
  const seat = 1.47;
  const tubes = (points: readonly Point[]): BufferGeometry => pipe(points, low ? 0.045 : 0.036, color, low ? 3 : 5, 'open');
  for (const side of [-0.66, 0.66]) {
    local.trim.push(tubes([[side, 0, 0.7], [side, seat, -0.47], [side, 2.72, -0.86]]), tubes([[side, 0, -0.76], [side, seat, 0.56]]));
  }
  if (low) {
    local.trim.push(only(block(-0.66, 0.66, seat, seat + 0.06, -0.46, 0.58, color), 'up', 'front', 'back'), backSlat(2.06, 0.62, -0.64, 0.28, color, 1));
  } else {
    for (let slat = 0; slat < 5; slat += 1) {
      const back = -0.46 + slat * 0.21;
      local.trim.push(only(block(-0.7, 0.7, seat, seat + 0.05, back, back + 0.17, shade(color, 0.94 + 0.05 * (slat % 3))), 'up', 'front', 'back', 'left', 'right'));
    }
    local.trim.push(backSlat(2.04, 0.23, -0.64, 0.28, color, 5), backSlat(2.42, 0.25, -0.75, 0.28, color, 5));
    // 兩對腳中間的橫桿。
    for (const [y, back] of [[0.34, 0.43], [0.34, -0.45]] as const) {
      local.trim.push(pipe([[-0.66, y, back], [0.66, y, back]], 0.028, color, 4, 'open'));
    }
  }
  addParts(parts, local, (piece) => piece.rotateY(turn).translate(x, floor, z));
}

/** 鑄鐵單腳的小圓桌。 */
export function bistroTable(parts: AlleyParts, [x, z]: readonly [number, number], floor: number, radius: number, top: number, detail: VehicleDetail): void {
  const low = detail === 'low';
  const sides = low ? 9 : 22;
  parts.enamel.push(turned([[0.02, 0], [radius - 0.05, 0], [radius, 0.03], [radius, 0.09], [radius - 0.03, 0.12], [0.02, 0.12]], x, floor + TABLE_FT - 0.12, z, top, sides));
  parts.trim.push(turned(low ? [[0.62, 0], [0.09, 0.16], [0.07, TABLE_FT - 0.12]] : [[0.68, 0], [0.68, 0.05], [0.34, 0.12], [0.12, 0.24], [0.075, 0.4], [0.075, 2.1], [0.3, TABLE_FT - 0.12]], x, floor, z, IRON, low ? 5 : 14));
}

/** 桌上的小蠟燭：琥珀色的玻璃杯，火焰的高度最亮。 */
export function candle(parts: AlleyParts, x: number, y: number, z: number, { lampsLit, detail }: BuildingOptions): void {
  const sides = detail === 'low' ? 5 : 10;
  const cup = (from: number, to: number, light: Rgb): BufferGeometry => glowing(turned([[0.1, from], [0.115, to]], x, y, z, 0, sides), dim(light, lampsLit ? 1 : 0.3));
  parts.inside.push(cup(0, 0.09, [1.15, 0.42, 0.08]), cup(0.09, 0.19, [2.6, 1.25, 0.32]), cup(0.19, 0.27, [0.95, 0.34, 0.07]), glowing(turned([[0.004, 0], [0.026, 0.05], [0.004, 0.13]], x, y + 0.16, z, 0, 4), dim([7, 4.2, 1.4], lampsLit ? 1 : 0.2)));
}

/** 高腳杯；有酒的杯身是深紅的。 */
export function wineGlass(parts: AlleyParts, x: number, y: number, z: number, wine: boolean): void {
  parts.glass.push(turned([[0.11, 0.01], [0.018, 0.03], [0.018, 0.34], [0.1, 0.44], [0.125, 0.56], [0.1, 0.74]], x, y, z, 0xffffff, 8));
  if (wine) {
    parts.enamel.push(turned([[0.02, 0.36], [0.09, 0.45], [0.112, 0.55], [0.01, 0.55]], x, y, z, 0x4b0d18, 8));
  }
}

/** 盤子與旁邊的刀叉；food 是盤子裡的東西的顏色。 */
export function plate(parts: AlleyParts, x: number, y: number, z: number, turn: number, food?: number): void {
  parts.enamel.push(turned([[0.27, 0], [0.37, 0.045], [0.345, 0.05], [0.23, 0.022], [0.01, 0.022]], x, y, z, 0xd9d4c7, 14));
  if (food !== undefined) {
    parts.matte.push(turned([[0.24, 0.035], [0.21, 0.09], [0.08, 0.13], [0.01, 0.13]], x, y, z, food, 9));
  }
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  for (const side of [-0.47, 0.47]) {
    const at = (along: number): Point => [x + cos * side - sin * along, y + 0.02, z + sin * side + cos * along];
    parts.steel.push(only(bar(at(-0.26), at(0.26), 0.035, 0xd8d6cf), 'up', 'left', 'right'));
  }
}

/** 燈泡、燈泡上面的燈座；從 at 往下掛。 */
function bulb(parts: AlleyParts, at: Vector3, { lampsLit, detail }: BuildingOptions): void {
  const low = detail === 'low';
  const outline = low ? [[0.03, -0.44], [0.13, -0.3], [0.06, -0.12]] as const : [[0.006, -0.47], [0.075, -0.435], [0.118, -0.34], [0.108, -0.26], [0.062, -0.17]] as const;
  const glass = turned(outline, at.x, at.y, at.z, 0xffffff, low ? 5 : 9);
  // 燈絲在中間：球肚子最亮，往燈座暗下來。
  const [positions, colors] = [glowing(glass, [1, 1, 1]).getAttribute('position'), glass.getAttribute('color')];
  for (let index = 0; index < positions.count; index += 1) {
    const near = 1 - Math.min(1, Math.abs(positions.getY(index) - at.y + 0.34) / 0.2);
    const [r, g, b] = lampsLit ? dim(low ? [2.6, 1.6, 0.66] : [4.2, 2.05, 0.56], 0.42 + 0.58 * near) : ([0.72, 0.62, 0.44] as const);
    colors.setXYZ(index, r, g, b);
  }
  parts.inside.push(glass);
  if (!low) {
    parts.matte.push(turned([[0.066, -0.2], [0.066, -0.02], [0.02, 0.02]], at.x, at.y, at.z, 0x17191a, 7));
  }
}

/** 一串燈：from 到 to 微微下垂的電線，每隔 pitch 掛一顆燈泡；low 的燈泡少一半。 */
export function festoon(parts: AlleyParts, from: Vector3, to: Vector3, sag: number, pitch: number, options: BuildingOptions, rng: Rng): void {
  parts.wires.push(wire(from, to, 0.022, sag, options.detail));
  const count = Math.max(2, Math.round(from.distanceTo(to) / (options.detail === 'low' ? pitch * 1.8 : pitch)));
  for (let index = 0; index < count; index += 1) {
    const t = (index + 0.5 + 0.12 * (rng() - 0.5)) / count;
    const at = from.clone().lerp(to, t);
    at.y -= 4 * sag * t * (1 - t);
    bulb(parts, at, options);
  }
}
