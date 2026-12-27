// 3-2 磚造車庫吊在屋頂下的東西：消防水管與灑水頭、電線管、改裝店與南邊房間的吊燈、走道上早就不亮的搪瓷燈罩。單位是英尺。
// 主管走在格柵之間（樑的上面），支管貼著格柵的底：全部在 16.3 ft 以上，只有房間裡的吊燈低。
import { createRng } from '../core/rng';
import { bent, turned, type AlleyParts } from './alleyKit';
import { BLACK_IRON, SIDES } from './brickGarageKit';
import { GIRDER_TOP, PENDANTS } from './brickGarageLayout';
import { glowing } from './interiorKit';
import { block, only, shade } from './partShapes';
import { disc, tube, type BuildingOptions } from './storefrontKit';
import { pipe } from './tubes';

/** 吊燈的燈面多高（光源清單也用）。 */
export const PENDANT_Y = 10.4;
const PIPE = 0x2b2a29;
const HANGER = 0x3a3835;

/** 消防水管：南北向一根主管，每兩根樑之間接一根東西向的支管，每 9 ft 一個灑水頭。南端沿著候車室的牆下來，接總閥，再穿進牆裡。 */
function sprinklers(parts: AlleyParts, low: boolean): void {
  const sides = low ? 4 : 7;
  const [main, y, branch] = [-12, 18.35, GIRDER_TOP - 0.13];
  const [riser, wall] = [-11.2, 49.55];
  parts.trim.push(
    pipe(bent([[main, y, -49], [main, y, wall], [riser, y, wall], [riser, 7, wall], [riser, 7, 50]], 0.35, low ? 1 : 4), 0.17, PIPE, sides, 'open'),
    // 穿進牆裡的地方一片圓蓋板。
    pipe([[riser, 7, 49.92], [riser, 7, 50]], 0.36, 0x57524c, low ? 6 : 14),
    // 總閥：法蘭夾著閥體，紅色的手輪朝外。
    ...[8.1, 8.9].map((flange) => pipe([[riser, flange, wall], [riser, flange + 0.1, wall]], 0.3, PIPE, low ? 6 : 12)),
    tube(0.23, 0.23, 0.8, riser, 8.15, wall, PIPE, low ? 6 : 12),
    pipe([[riser, 8.55, wall - 0.2], [riser, 8.55, wall - 0.44]], 0.05, HANGER, 4),
    pipe([[riser, 8.55, wall - 0.42], [riser, 8.55, wall - 0.48]], 0.34, 0x9c231b, low ? 7 : 14),
  );
  // 支管都在天窗與天窗中間，不會橫過天窗。
  for (const z of [-49, -29.4, -10.9, 7.1, 29, 48]) {
    const [from, to] = [-46.5, z === 48 ? main : 41.5];
    parts.trim.push(pipe([[from, branch, z], [to, branch, z]], 0.085, PIPE, sides), tube(0.14, 0.14, y - branch, main, branch, z, PIPE, sides));
    for (let x = from + 1.5; !low && x < to; x += 9) {
      // 吊桿；灑水頭：短短的接頭、最底下一片散水盤。
      parts.trim.push(
        only(block(x + 1.98, x + 2.02, branch, GIRDER_TOP + 0.3, z - 0.02, z + 0.02, HANGER), ...SIDES),
        only(block(x - 0.05, x + 0.05, branch - 0.32, branch - 0.06, z - 0.05, z + 0.05, 0x8a7440), ...SIDES),
        disc(0.12, 0, 0, 0, 0x9a8450, 7).rotateX(Math.PI).translate(x, branch - 0.33, z),
      );
    }
  }
}

/** 搪瓷燈罩：外面深綠、裡面白，上面一個鐵帽。y 是燈罩的下緣。 */
function enamelShade(parts: AlleyParts, x: number, y: number, z: number, radius: number, low: boolean): void {
  const sides = low ? 7 : 14;
  // 往外翻的一圈邊、碗形的罩子、頸子。
  const outside: [number, number][] = low ? [[radius, 0], [radius * 0.76, 0.32], [0.05, 0.94]] : [[radius, 0], [radius * 1.02, 0.06], [radius * 0.76, 0.32], [radius * 0.28, 0.58], [radius * 0.2, 0.86], [0.05, 0.94]];
  // 罩子裡面：從下面看的那一面。
  const inside: [number, number][] = low ? [[0, 0.5], [radius * 0.98, 0.01]] : [[0, 0.52], [radius * 0.72, 0.28], [radius * 0.98, 0.01]];
  parts.trim.push(turned(outside, x, y, z, 0x27493b, sides), turned(inside, x, y, z, 0xcfc8b6, sides));
}

/** 亮著的吊燈：從格柵垂下來的電線、搪瓷燈罩、燈泡。 */
function pendants(parts: AlleyParts, low: boolean): void {
  for (const { x, z } of PENDANTS) {
    enamelShade(parts, x, PENDANT_Y + 0.1, z, 0.85, low);
    parts.trim.push(tube(0.028, 0.028, GIRDER_TOP - PENDANT_Y - 1, x, PENDANT_Y + 1, z, 0x141414, 4), tube(0.16, 0.16, 0.12, x, GIRDER_TOP - 0.12, z, BLACK_IRON, low ? 6 : 10));
    // 罩子裡亮著的一片，中間的燈泡最亮。
    parts.inside.push(glowing(disc(0.62, 0, 0, 0, 0xffffff, low ? 10 : 20).rotateX(Math.PI).translate(x, PENDANT_Y + 0.34, z), [2.1, 1.45, 0.72]));
    if (!low) {
      parts.inside.push(glowing(turned([[0, 0], [0.13, 0.04], [0.19, 0.16], [0.13, 0.3]], x, PENDANT_Y + 0.04, z, 0xffffff, 12), [4.2, 3, 1.55]));
    }
  }
}

/** 走道上的老燈：一根電線管沿著樑走，每隔一段接一個圓盒，底下吊著不亮的燈罩。 */
function oldLamps(parts: AlleyParts, low: boolean): void {
  const y = GIRDER_TOP - 0.06;
  for (const [z, x0, x1, lamps] of [[-38.6, -46, 30, [-38, -4, 21]], [0.6, -46, -14.6, [-39]], [37.6, -46, 29.6, [-38, 4, 19]]] as const) {
    parts.trim.push(pipe([[x0, y, z], [x1, y, z]], 0.045, 0x55585a, low ? 4 : 6, 'open'));
    for (const x of lamps) {
      parts.trim.push(tube(0.2, 0.2, 0.14, x, y - 0.1, z, 0x55585a, low ? 6 : 10), tube(0.04, 0.04, 0.32, x, y - 0.42, z, BLACK_IRON, 5));
      enamelShade(parts, x, y - 1.28, z, 0.66, low);
    }
  }
}

/** 接線盒之間的電線管：從主管旁邊直直往北。 */
function conduitRuns(parts: AlleyParts, low: boolean): void {
  const rng = createRng(0x3251);
  for (const [x, from, to] of [[-10, -46, 44], [29.4, -48, 26]] as const) {
    parts.trim.push(pipe([[x, 18.1, from], [x, 18.1, to]], 0.045, shade(0x55585a, 0.9 + 0.2 * rng()), low ? 4 : 6, 'open'));
  }
}

export function overheadThings(roof: AlleyParts, { detail }: BuildingOptions): void {
  const low = detail === 'low';
  sprinklers(roof, low);
  pendants(roof, low);
  oldLamps(roof, low);
  conduitRuns(roof, low);
}
