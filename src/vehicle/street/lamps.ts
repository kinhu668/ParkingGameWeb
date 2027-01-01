// 路邊車的燈與開口：停放的車不畫透明燈罩，所以燈殼是真的凹進去，裡面的東西自己立著。
import type { Bucket, Buckets, Point } from '../hero/bucket';
import type { HeroPart } from '../hero/finish';
import { bowl } from '../hero/fittings';
import { around, openEdge, type Loop, type ProfilePoint, type SurfaceLine } from '../hero/panels';
import { pathOf, slab, stud, sweep } from '../hero/parts';
import { prisms } from '../hero/grilles';
import type { Chart, Field } from '../hero/surface';
import { StreetSkin } from './skin';

/** 沉 depthM 的一個窩：壁（wall 的材質）與底（floor 的材質）。holes 是底上另外放東西的洞。 */
export function well(skin: StreetSkin, body: Buckets<HeroPart>, chart: Chart, opening: Loop, depthM: number, wall: HeroPart, floor: HeroPart, holes: readonly Loop[] = []): void {
  // 往外多退一點，接在鈑金的縫下面才不會透光。
  skin.border(body.of(wall), opening, [[0.004, depthM, -75], [-0.0025, 0.004, -75]]);
  skin.fill(body.of(floor), chart, opening, holes, [0.004, ...holes.map(() => 0)], depthM);
}

/** 沿著燈的上緣走的一條光條：離邊 fromM、寬 widthM，從窩底站起來到離外皮 2 公釐。線的左手邊是燈。 */
export function lightBar(skin: StreetSkin, bucket: Bucket, edge: SurfaceLine, fromM: number, widthM: number, depthM: number): void {
  const to = fromM + widthM;
  const profile: readonly ProfilePoint[] = skin.fine
    ? [[to, depthM, -80], [to, 0.005, -80], [to - 0.003, 0.002, -25], [fromM + 0.003, 0.002, 25], [fromM, 0.005, 80], [fromM, depthM, 80]]
    : [[to, 0.003, 0], [fromM, 0.003, 0]];
  skin.border(bucket, openEdge(edge), profile, skin.fine);
}

/** 窩底站著的一塊（側燈、霧燈）：頂面離外皮 depthM，壁往裡走到窩底。 */
export function chip(skin: StreetSkin, bucket: Bucket, chart: Chart, outline: Loop, depthM: number): void {
  const round = skin.fine ? 0.002 : 0;
  skin.fill(bucket, chart, outline, [], round, depthM);
  skin.border(bucket, outline, [[round, depthM, 20], [0, depthM + round, 70], [0, depthM + 0.014, 90]]);
}

/** 投射燈：窩底上的一個圓，鍍鉻的圈、往裡縮的碗，中間一顆凸的玻璃。at 是圖表上的位置。 */
export function projector(field: Field, skin: StreetSkin, body: Buckets<HeroPart>, chart: Chart, at: readonly [number, number], radiusM: number, depthM: number): Loop {
  const floor = StreetSkin.forLamps(field, skin.fine ? 'high' : 'low', depthM);
  const ring = floor.disc(chart, ...at, radiusM);
  if (!skin.fine) {
    floor.fill(body.of('headlight'), chart, ring, [], 0.006, -0.004);
    return ring;
  }
  floor.border(body.of('chrome'), ring, [[0.006, 0.002, -60], [0.005, -0.006, 0], [0.001, -0.006, 40], [0, 0, 90]]);
  const mouth = floor.disc(chart, ...at, radiusM - 0.006);
  bowl(body.of('chrome'), mouth, 0.001, 0.016);
  const { x, y, z, nx, ny, nz } = floor.spot(chart, ...at);
  const middle = { x: x - 0.012 * nx, y: y - 0.012 * ny, z: z - 0.012 * nz, nx, ny, nz };
  stud(body.of('headlight'), middle, 0.62 * radiusM, 0.013, 14);
  return ring;
}

/** 尾燈的一塊：外圈一道黑、紅色的燈面；cell 是燈面上再沉下去的一格透明稜鏡，rim 是那一格的邊。 */
export function tailLamp(skin: StreetSkin, body: Buckets<HeroPart>, chart: Chart, outline: Loop, cell: Loop, cellPart: HeroPart, rim: HeroPart = 'chrome'): void {
  const red = body.of('taillight');
  skin.border(body.of('gloss'), outline, skin.fine ? [[0.007, 0.004, -60], [0.006, 0.001, 0], [0.003, 0.001, 30], [0.0005, 0.008, 70]] : [[0.006, 0.001, 0], [0, 0.004, 0]]);
  if (!skin.fine) {
    skin.fill(red, chart, outline, [], 0.0065, 0.002);
    skin.fill(body.of(cellPart), chart, cell, [], 0, -0.002);
    return;
  }
  skin.fill(red, chart, outline, [cell], [0.0065, 0], 0.002);
  skin.border(body.of(rim), around(cell), [[0, 0.002, 60], [-0.002, 0.012, 75]]);
  prisms(skin, body.of(cellPart), chart, cell, 0.011, 0.004, 0.0075);
}

/** 開口裡的橫條：每一條沿 chart 的 v = 高度，從中線（或 from）走到 to，離外皮 depthM。 */
export function slats(skin: StreetSkin, bucket: Bucket, chart: Chart, rows: readonly { readonly v: number; readonly from: number; readonly to: number }[], tallM: number, deepM: number, depthM: number): void {
  const shape = slab(tallM, deepM, 0.35 * tallM, skin.fine ? 1 : 0);
  const count = skin.fine ? 6 : 2;
  for (const { v, from, to } of rows) {
    const path = Array.from({ length: count + 1 }, (_, i): Point => {
      const p = skin.spot(chart, from + ((to - from) * i) / count, v);
      return [p.x - p.nx * (depthM + deepM), v, p.z - p.nz * (depthM + deepM)];
    });
    const { nx, nz } = skin.spot(chart, (from + to) / 2, v);
    sweep(bucket, pathOf(path, [nx, 0, nz]), () => shape);
  }
}
