// 4-3 從崖頂下到沙灘的木樓梯：四段折返，中間的平台架在木柱上，最上面用一道小橋接到崖頂。
// 每一段比下面那一段往山裡退一點，柱子才不必太高。座標是關卡的英尺。
import type { VehicleDetail } from '../render/quality';
import { createRng } from '../core/rng';
import type { BeachParts } from './beachKit';
import { PLATEAU, type Cliff } from './beachBluffTerrain';
import { plank } from './beachBluffToe';
import { lerp, type Point } from './partShapes';
import { spread } from './plazaStores';

const TIMBER = 0xa98f70;
/** 每一段的中心離山腳多遠；半寬；踏板多深、一段幾階；平台多長；欄杆多高。 */
const FLIGHTS = [-1.4, 7.4, 12.6, 17.8] as const;
const [HALF, TREAD, STEPS, LANDING, RAIL] = [2.1, 0.92, 16, 4.4, 3.5];
/** 小橋接到崖頂的哪裡。 */
const TOP = 32;

/**
 * @param u 沿著腳線的哪裡（樓梯的中間）
 * @param ground 地面多高：沙或山壁，取高的
 */
export function bluffStair(parts: BeachParts, cliff: Cliff, u: number, ground: (x: number, z: number) => number, detail: VehicleDetail): void {
  const rng = createRng(0x57a1 + Math.round(u));
  const high = detail === 'high';
  const [[ox, oz], [nx, nz]] = [cliff.spot(u, 0), cliff.spot(u, 1)];
  const inward = [nx - ox, nz - oz] as const;
  /** 樓梯自己的座標：along 沿著腳線、away 往山裡。 */
  const at = (along: number, y: number, away: number): Point => [ox - inward[1] * along + inward[0] * away, y, oz + inward[0] * along + inward[1] * away];
  const under = (along: number, away: number): number => {
    const [x, , z] = at(along, 0, away);
    return ground(x, z);
  };
  const wood = (a: Point, b: Point, size: readonly [number, number]): void => {
    parts.wood.push(plank(a, b, size, TIMBER, rng));
  };
  const run = (STEPS - 1) * TREAD;
  const foot = under(-run / 2, FLIGHTS[0]) + 0.1;
  const rise = (PLATEAU - foot) / (FLIGHTS.length * STEPS);
  const post = (along: number, away: number, y: number): void => {
    wood(at(along, under(along, away) - 1, away), at(along + 0.01, y, away), [0.46, 0.46]);
  };
  /** 欄杆：立柱、上面一條蓋板、兩道橫木；a、b 是腳下的兩端。 */
  const railing = (a: Point, b: Point): void => {
    const count = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / (high ? 4.6 : 9)));
    const spot = (t: number, up: number): Point => [lerp(a[0], b[0], t), lerp(a[1], b[1], t) + up, lerp(a[2], b[2], t)];
    wood(spot(0, RAIL), spot(1, RAIL), [0.42, 0.13]);
    for (const up of high ? [0.95, 1.8, 2.65] : [1.7]) {
      wood(spot(0, up), spot(1, up), [0.12, 0.3]);
    }
    for (const t of spread(0, 1, count)) {
      wood(spot(t, -0.3), spot(t + 0.0005, RAIL), [0.3, 0.3]);
    }
  };

  for (const [flight, middle] of FLIGHTS.entries()) {
    const way = flight % 2 === 0 ? 1 : -1;
    const base = foot + flight * STEPS * rise;
    const landing = base + STEPS * rise;
    const [from, to] = [(-way * run) / 2, (way * run) / 2];
    // 踏板：第一階比平台高一階，最後一階就是上面的平台。
    for (let step = 1; step < STEPS; step += 1) {
      const along = from + way * (step - 0.5) * TREAD;
      wood(at(along, base + step * rise - 0.07, middle - HALF), at(along, base + step * rise - 0.07, middle + HALF), [TREAD + 0.08, 0.14]);
    }
    for (const side of [-1, 1]) {
      const away = middle + side * (HALF - 0.1);
      wood(at(from, base - 0.05, away), at(to, landing - 0.5, away), [0.18, 0.95]);
      railing(at(from, base + 0.2, away), at(to, landing, away));
      post(way * 0.4, away, base + (STEPS / 2) * rise - 0.4);
    }
    // 平台：接到下一段；最後一段接到小橋。
    const next = FLIGHTS[flight + 1] ?? middle;
    const [near, far] = [to, to + way * LANDING];
    const [front, back] = [middle - HALF, next + HALF];
    const boards = high ? 9 : 1;
    for (const along of spread(near, far, boards).slice(0, -1).map((edge) => edge + (way * LANDING) / boards / 2)) {
      wood(at(along, landing - 0.08, front), at(along, landing - 0.08, back), [LANDING / boards - (high ? 0.04 : 0), 0.15]);
    }
    for (const away of [front + 0.1, back - 0.1]) {
      wood(at(near, landing - 0.55, away), at(far, landing - 0.55, away), [0.2, 0.8]);
      for (const along of [near + way * 0.25, far - way * 0.25]) {
        post(along, away, landing - 0.15);
      }
    }
    railing(at(far, landing, front), at(far, landing, back));
    railing(at(near, landing, front + 0.1), at(far, landing, front + 0.1));
    // 平台外側的斜撐。
    if (flight > 0) {
      const outer = far - way * 0.25;
      wood(at(outer, under(outer, front) + 0.6, front), at(outer, landing - 1, back), [0.18, 0.5]);
      if (high) {
        wood(at(outer, landing - 1, front), at(outer, under(outer, back) + 0.6, back), [0.18, 0.5]);
      }
    }
    if (flight + 1 < FLIGHTS.length) {
      railing(at(far, landing, back - 0.1), at(near, landing, back - 0.1));
    } else {
      // 小橋：兩邊的樑、直的板、欄杆，跨到崖頂。
      for (const along of [near, far]) {
        const inside = along + (along === near ? way : -way) * 0.12;
        wood(at(inside, landing - 0.6, back - 0.3), at(inside, landing - 0.6, TOP), [0.24, 0.95]);
        railing(at(inside, landing, back - 0.1), at(inside, landing, TOP));
        post(inside, (back + TOP) / 2, landing - 0.4);
      }
      const planks = high ? 26 : 3;
      for (const away of spread(back, TOP, planks).slice(0, -1).map((edge) => edge + (TOP - back) / planks / 2)) {
        wood(at(near, landing - 0.08, away), at(far, landing - 0.08, away), [(TOP - back) / planks - (high ? 0.04 : 0), 0.15]);
      }
    }
  }
}
