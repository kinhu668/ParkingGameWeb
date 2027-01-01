// 皮卡的貨斗裡面（跟車鏡頭與空拍都看得到）：烤漆的內壁、黑色有肋的地板與輪拱包、圍欄上的護條、綁繩子的環。只做右半邊。
import type { Buckets, Point } from '../hero/bucket';
import type { HeroPart } from '../hero/finish';
import { openEdge, type ProfilePoint } from '../hero/panels';
import { circle, loft, pathOf, section, sweep, type SectionCorner } from '../hero/parts';
import { SIDE_VIEW } from '../hero/surface';
import { AXLE_M, BED_FRONT_M, RAIL_Y_M } from './pickupShape';
import type { BedLines } from './pickupLines';
import type { StreetSkin } from './skin';

/** 裡面的半寬、前壁與尾門內面的 z、地板的高度、輪拱包的內緣。 */
const HALF_M = 0.85;
const [FRONT_Z, REAR_Z] = [1.128, 2.516];
const FLOOR_Y = 0.838;
const HOUSE_X = 0.63;
/** 護條：外側垂下一公分半，頂面往裡蓋住側板的厚度，再垂下去。 */
const CAP: readonly ProfilePoint[] = [[0.016, 0, 20], [0.014, -0.005, 0], [-0.002, -0.006, 30], [-0.008, 0.004, 85], [-0.008, 0.102, 90], [-0.004, 0.11, 135], [0.03, 0.111, 180]];
const PLAIN_CAP: readonly ProfilePoint[] = [[0.016, -0.004, 20], [-0.008, -0.004, 90], [-0.008, 0.11, 90], [0.03, 0.111, 180]];

export function buildBedInside(skin: StreetSkin, lines: BedLines, body: Buckets<HeroPart>): void {
  const [paint, trim] = [body.of('paint'), body.of('trim')];
  const [side, gate] = lines.rails;
  skin.border(trim, openEdge([...[...side].reverse(), ...[...gate].reverse().slice(1)]), skin.fine ? CAP : PLAIN_CAP, true);

  // 側壁：中間一大片往裡壓出來；前壁與尾門內面也一樣。
  const wall = (half: number): readonly SectionCorner[] => [[half, RAIL_Y_M - 0.012], [half, 1.29], [half - 0.012, 1.275], [half - 0.012, 1.08], [half, 1.065], [half, FLOOR_Y]];
  const shape = section(wall(HALF_M), false, 0);
  sweep(paint, pathOf([[0, 0, FRONT_Z], [0, 0, REAR_Z]], [0, 1, 0]), () => shape);
  for (const [z, towards] of [[FRONT_Z, -1], [REAR_Z, 1]] as const) {
    // 沿車寬走；斷面的 a 軸朝車頭或車尾。
    const ends: Point[] = [[towards * HALF_M, 0, z], [0, 0, z]];
    const face = section(wall(0), false, 0);
    sweep(paint, pathOf(towards === 1 ? ends : [[0, 0, z], [HALF_M, 0, z]], [0, 1, 0]), () => face);
  }

  // 地板：一條一條的肋。
  const count = skin.fine ? 6 : 3;
  const pitch = HALF_M / (count + 0.5);
  const ribs: SectionCorner[] = [[HALF_M, FLOOR_Y]];
  for (let i = count; i >= 0; i -= 1) {
    const x = i * pitch;
    ribs.push([x + 0.3 * pitch, FLOOR_Y], [x + 0.2 * pitch, FLOOR_Y + 0.014]);
    ribs.push(...(i === 0 ? ([[0, FLOOR_Y + 0.014]] as const) : ([[x - 0.2 * pitch, FLOOR_Y + 0.014], [x - 0.3 * pitch, FLOOR_Y]] as const)));
  }
  const floor = section(ribs, false, 0);
  sweep(trim, pathOf([[0, 0, FRONT_Z], [0, 0, REAR_Z]], [0, 1, 0]), () => floor);

  // 輪拱包：從側壁伸進來，邊緣磨圓。
  const house = section([[-0.4, FLOOR_Y - 0.01], [0.4, FLOOR_Y - 0.01], [0.36, 0.98, 0.06], [0.24, 1.055, 0.08], [-0.24, 1.055, 0.08], [-0.36, 0.98, 0.06]], true, skin.fine ? 3 : 1);
  const shrunk = house.map((p) => ({ ...p, a: 0.95 * p.a, b: FLOOR_Y - 0.01 + 0.94 * (p.b - FLOOR_Y + 0.01) }));
  const housePath = pathOf([[HALF_M, 0, AXLE_M], [HOUSE_X + 0.014, 0, AXLE_M], [HOUSE_X, 0, AXLE_M]], [0, 1, 0]);
  sweep(trim, housePath, (i) => (i === 2 ? shrunk : house), true);

  // 前壁的頂與朝車室的那一面（縫裡是黑的）。
  const [top, gap] = [RAIL_Y_M + 0.003, BED_FRONT_M + 0.006];
  trim.flat([0, top, FRONT_Z + 0.008], [HALF_M + 0.05, top, FRONT_Z + 0.008], [HALF_M + 0.05, top, gap], [0, top, gap]);
  trim.flat([0, top - 0.03, FRONT_Z + 0.008], [HALF_M, top - 0.03, FRONT_Z + 0.008], [HALF_M, top, FRONT_Z + 0.008], [0, top, FRONT_Z + 0.008]);
  const edge = [0.47, 0.6, 0.75, 0.9, 1.05, 1.17, 1.27, RAIL_Y_M - 0.004].map((y): Point => [skin.spot(SIDE_VIEW, 1.12, y).x - 0.002, y, FRONT_Z - 0.01]);
  loft(body.of('dark'), [edge, edge.map(([, y]): Point => [0, y, gap])], () => [0, 0, -1]);

  // 車室與貨斗的縫塞到 1.26 公尺高：從側面看不會直接透到另一邊。
  body.of('dark').flat([0.84, 0.47, 1.1], [0.84, 0.47, 1.035], [0.84, 1.26, 1.035], [0.84, 1.26, 1.1]);

  if (skin.fine) {
    for (const z of [FRONT_Z + 0.13, REAR_Z - 0.13]) {
      const bend = Array.from({ length: 7 }, (_, i): Point => [HALF_M - 0.012 - 0.03 * Math.sin((Math.PI * i) / 6), 1.2, z - 0.032 * Math.cos((Math.PI * i) / 6)]);
      sweep(body.of('chrome'), pathOf(bend, [0, 1, 0]), () => circle(0.006, 6));
    }
  }
}
