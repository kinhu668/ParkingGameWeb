// 接駁車的燈：車頭燈、方向燈、車頂的示寬燈、尾燈、點陣的 SHUTTLE 燈牌，以及它們照到四周的光（建築的座標）。
// 單位與座標見 shuttleBusKit.ts；開不開燈只差顏色。
import type { BufferGeometry } from 'three';
import { signText } from '../level/environmentSigns';
import type { LightPanel } from '../render/lightBake';
import { merged, steps } from '../vehicle/carFittings';
import { bothSides, type Place } from '../vehicle/carModelKit';
import { boss, sheet, type Uv } from '../vehicle/carSurferKit';
import type { Point3 } from '../vehicle/facetBuilder';
import { tinge } from './backyardHouses';
import { glowing, type Rgb } from './interiorKit';
import { capFront, slotAt, tailFace } from './shuttleBusBody';
import { LAMP, nosePlace } from './shuttleBusCab';
import { BODY, PAINT, coated, opening, patch, put, rect } from './shuttleBusKit';
import { lettering } from './signLetters';
import type { BuildingOptions, Parts } from './storefrontKit';

const WARM = 0xffd6a0;

/** 照到四周的光；座標是建築的：x = 往車尾、z = 往駕駛的那一側（車頭朝 −X）。 */
export const LIGHTS: readonly LightPanel[] = [
  ...[-2.5, 2.5].map((z): LightPanel => ({ at: [-12.7, 3, z], facing: 270, size: [1, 0.7], color: 0xfff0dc, strength: 5, focus: 14, lowBeam: true })),
  // 車廂的燈從兩側的窗、門洞與前擋透出來。
  { at: [slotAt(2)[0] + 1.2, 6.5, 4], facing: 180, size: [13.3, 2.7], color: WARM, strength: 0.5 },
  { at: [slotAt(3)[0] - 0.1, 6.5, -4], facing: 0, size: [10.6, 2.7], color: WARM, strength: 0.4 },
  { at: [-3.5, 4.4, -4], facing: 0, size: [2.4, 6], color: WARM, strength: 0.5 },
  { at: [-3.5, 1.9, -4], facing: 0, size: [2.2, 0.8], color: 0xf4f6ff, strength: 0.3 },
  { at: [-9.4, 6, 0], facing: 270, size: [4.6, 2], color: WARM, strength: 0.1 },
  { at: [-7.9, 7.9, 0], facing: 270, size: [4.2, 0.8], color: 0xff9a2a, strength: 0.08 },
  ...[-2.88, 2.88].map((z): LightPanel => ({ at: [12.35, 3.4, z], facing: 90, size: [0.4, 0.8], color: 0xff1c10, strength: 0.12 })),
];

/** 發光的片；關燈時剩下燈罩的顏色。低細節沒有泛光，太亮只會變成白的。 */
function lens(parts: Parts, { lampsLit, detail }: BuildingOptions, geometry: BufferGeometry, on: Rgb, off: Rgb): BufferGeometry {
  const power = detail === 'low' ? 0.42 : 1;
  const piece = glowing(coated(geometry, 0xffffff), lampsLit ? [on[0] * power, on[1] * power, on[2] * power] : off);
  parts.inside.push(piece);
  return piece;
}

const AMBER: readonly [Rgb, Rgb] = [[1.7, 0.56, 0.03], [0.42, 0.2, 0.04]];
const RED: readonly [Rgb, Rgb] = [[1.25, 0.035, 0.02], [0.24, 0.025, 0.02]];

/** 大燈：中間最亮、往四周暗下來；外側繞過車角的一格是方向燈，夜裡當示寬燈亮著。 */
function headlamps(parts: Parts, options: BuildingOptions): void {
  const low = options.detail === 'low';
  const [columns, rows] = low ? [2, 2] : [8, 6];
  const [u0, u1, v0, v1] = [LAMP.from + 0.05, LAMP.split - 0.04, LAMP.low + 0.05, LAMP.high - 0.05];
  const middle = (v0 + v1) / 2;
  const glass = sheet(
    steps(v0, v1, rows).map((v) => steps(u0, u1, columns).map((u) => nosePlace(u, v, -0.2 * (v - middle) ** 2))),
    [0.3, 0, -1],
  );
  const [centerX] = nosePlace((u0 + u1) / 2, middle, 0);
  tinge(lens(parts, options, bothSides(glass), [9, 8.4, 7.2], [0.42, 0.44, 0.45]), (x, y) =>
    options.lampsLit ? 0.05 + 0.95 * Math.exp(-(((Math.abs(x) - centerX) / 0.25) ** 2) - ((y - middle) / 0.22) ** 2) : 1,
  );
  const turn = patch(nosePlace, rect(LAMP.split + 0.03, LAMP.to - 0.04, v0, v1), 0, low ? 1 : 4);
  lens(parts, options, bothSides(turn), [1.1, 0.4, 0.03], AMBER[1]);
}

/** 車頂前後各五盞、兩側前後各一盞的示寬燈，與側面的反光片。 */
function clearanceLamps(parts: Parts, options: BuildingOptions): void {
  const row = [-2.75, -0.62, 0, 0.62, 2.75];
  const lamp = (place: Place, u: number, v: number, half = 0.17): BufferGeometry => boss(place, [u - half, v - 0.055], [u + half, v + 0.055], 0.07, 0.025);
  const right: Place = (z, y, out) => [BODY.half + out, y, z];
  lens(parts, options, merged(row.map((x) => lamp(capFront, x, 8.44))), ...AMBER);
  lens(parts, options, merged(row.map((x) => lamp(tailFace, x, 8.36))), ...RED);
  lens(parts, options, bothSides(lamp(right, -4.6, 8.3)), ...AMBER);
  lens(parts, options, bothSides(lamp(right, 11, 8.3)), ...RED);
  put(parts.enamel, 0x9a1812, bothSides(merged([lamp(right, 10.9, 1.9, 0.2)])));
}

function tailLamps(parts: Parts, options: BuildingOptions): void {
  const { detail } = options;
  const [inner, outer] = [2.72, 3.06];
  for (const side of [-1, 1]) {
    const span = (v0: number, v1: number) => (side > 0 ? rect(inner, outer, v0, v1) : rect(-outer, -inner, v0, v1));
    for (const [v0, v1, kind] of [[2.95, 3.6, 'red'], [3.76, 4.24, 'amber'], [4.4, 4.88, 'clear']] as const) {
      const cup = opening(detail, tailFace, span(v0, v1), span(v0, v1), { radius: 0.09, frame: [0.05, 0.05], depth: -0.03 });
      put(parts.matte, PAINT.black, cup.frame);
      if (kind === 'red') {
        lens(parts, options, cup.pane, ...RED);
      } else {
        put(parts.enamel, kind === 'amber' ? 0xa85a12 : 0xb9bcba, cup.pane);
      }
    }
  }
  lens(parts, options, boss(tailFace, [-0.7, 8.08], [0.7, 8.18], 0.05, 0.02), ...RED);
  const plate = opening(detail, tailFace, rect(-1.9, -0.9, 2.62, 3.12), rect(-1.9, -0.9, 2.62, 3.12), { radius: 0.05, frame: [0.03, 0.04], depth: -0.025 });
  put(parts.matte, PAINT.black, plate.frame);
  put(parts.enamel, 0xcfcab9, plate.pane);
}

// ── 點陣燈牌 ──────────────────────────────────────────────

/** 5×7 的點陣字，一列五個位元，由上到下。 */
const GLYPHS: Readonly<Record<string, readonly number[]>> = {
  S: [0b01111, 0b10000, 0b10000, 0b01110, 0b00001, 0b00001, 0b11110],
  H: [0b10001, 0b10001, 0b10001, 0b11111, 0b10001, 0b10001, 0b10001],
  U: [0b10001, 0b10001, 0b10001, 0b10001, 0b10001, 0b10001, 0b01110],
  T: [0b11111, 0b00100, 0b00100, 0b00100, 0b00100, 0b00100, 0b00100],
  L: [0b10000, 0b10000, 0b10000, 0b10000, 0b10000, 0b10000, 0b11111],
  E: [0b11111, 0b10000, 0b10000, 0b11110, 0b10000, 0b10000, 0b11111],
};
const SIGN = { half: 2.2, low: 7.47, high: 8.29, pitch: 0.1 } as const;

function destinationSign(parts: Parts, options: BuildingOptions): void {
  const { detail } = options;
  const text = signText('open_lot', 'SHUTTLE');
  const window = opening(detail, capFront, rect(-SIGN.half, SIGN.half, SIGN.low, SIGN.high), rect(-SIGN.half, SIGN.half, SIGN.low, SIGN.high), {
    radius: 0.08,
    frame: [0.09, 0.07],
    depth: -0.03,
    columns: detail === 'low' ? 2 : 8,
  });
  put(parts.enamel, PAINT.black, window.frame);
  put(parts.matte, 0x080807, window.pane);
  const middle = (SIGN.low + SIGN.high) / 2;
  const lit: Rgb = [2.3, 0.88, 0.05];

  if (detail === 'low') {
    // 遠看點都糊在一起：直接用一筆一畫的字，貼到傾斜的燈牌上。從車頭看過去，右邊是 −X。
    const letters = lettering(text, { x: 0, y: middle - 0.32, z: 0.05, height: 0.64, depth: 0, color: 0xffffff }, 'low');
    const positions = letters.getAttribute('position');
    for (let index = 0; index < positions.count; index += 1) {
      positions.setXYZ(index, ...(capFront(-positions.getX(index), positions.getY(index), 0.05) as [number, number, number]));
    }
    letters.computeVertexNormals();
    lens(parts, options, letters, lit, [0.2, 0.13, 0.05]);
    return;
  }
  const columns = text.length * 6 - 1;
  const dots: Record<'lit' | 'halo' | 'dark', BufferGeometry[]> = { lit: [], halo: [], dark: [] };
  for (let column = 0; column < columns; column += 1) {
    const rows = GLYPHS[text[Math.floor(column / 6)] ?? ''];
    if (rows === undefined) {
      throw new Error(`點陣字裡沒有「${text}」的每一個字`);
    }
    for (let row = 0; row < 7; row += 1) {
      const on = column % 6 < 5 && (((rows[row] ?? 0) >> (4 - (column % 6))) & 1) === 1;
      const [u, v] = [((columns - 1) / 2 - column) * SIGN.pitch, middle + (3 - row) * SIGN.pitch];
      if (on) {
        // 亮的燈把後面那一格也映亮：遠看一筆一畫才是連著的。
        dots.lit.push(dot(u, v));
        dots.halo.push(patch(capFront, rect(u - 0.05, u + 0.05, v - 0.05, v + 0.05), 0.04));
      } else {
        dots.dark.push(patch(capFront, rect(u - 0.022, u + 0.022, v - 0.022, v + 0.022), 0.045));
      }
    }
  }
  lens(parts, options, merged(dots.lit), lit, [0.13, 0.085, 0.035]);
  lens(parts, options, merged(dots.halo), [0.75, 0.26, 0.01], [0.012, 0.011, 0.01]);
  lens(parts, options, merged(dots.dark), [0.03, 0.018, 0.006], [0.05, 0.04, 0.03]);
}

/** 一顆亮著的燈：六角形的一片。 */
function dot(u: number, v: number): BufferGeometry {
  const corner = (index: number): Uv => [u + 0.046 * Math.cos((index * Math.PI) / 3), v + 0.046 * Math.sin((index * Math.PI) / 3)];
  const row = (indices: readonly number[]): Point3[] => indices.map((index) => capFront(...corner(index), 0.065));
  return sheet([row([1, 2]), row([0, 3]), row([5, 4])], [0, 0, -1]);
}

export function shuttleLamps(parts: Parts, options: BuildingOptions): void {
  headlamps(parts, options);
  clearanceLamps(parts, options);
  tailLamps(parts, options);
  destinationSign(parts, options);
}
