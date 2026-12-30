// 4-3 遠處的兩樣東西：右邊一座木樁的長碼頭、左邊伸進海裡的岬角。都在幾百呎外，隔著海霧看，只做得到輪廓的部分。
// 座標是關卡的英尺。
import { Vector3 } from 'three';
import { createRng } from '../core/rng';
import type { VehicleDetail } from '../render/quality';
import { grain } from './backyardHouses';
import { WASH_FROM_Z, clamp01, noise, ramp } from './beachProfile';
import { sheet, type BeachParts } from './beachKit';
import { bar, block, lerp, mixed, only, shade, type Point } from './partShapes';
import { spread } from './plazaStores';

/** 碼頭：中心線、寬、板面多高、從哪裡（擱在山壁的橋台上，beachPierEnd.ts）伸到哪裡；東邊的欄杆在 stair 那一段空著，樓梯從那裡下到沙灘。 */
export const PIER = { x: -318, half: 11, deck: 19, from: -16, to: 640, stair: [-13.9, -9.4] } as const;
export const PIER_WOOD = 0x6e6252;

/**
 * 碼頭的欄杆：順著一串點（腳下的位置）走，每一點都有立柱，太長的中間再加。
 * @param bars 橫木各多高
 */
export function pierRailing(parts: BeachParts, path: readonly Point[], detail: VehicleDetail, bars: readonly number[] = [1.3, 2.5, 3.7]): void {
  const post = ([x, y, z]: Point): void => {
    parts.trim.push(only(block(x - 0.18, x + 0.18, y, y + 3.7, z - 0.18, z + 0.18, 0xb0a996), 'left', 'right', 'front', 'back'));
  };
  path.slice(1).forEach((b, index) => {
    const a = path[index] ?? b;
    parts.trim.push(...bars.map((up) => only(bar([a[0], a[1] + up, a[2]], [b[0], b[1] + up, b[2]], up > 3 ? 0.42 : 0.28, 0xb9b2a0), 'left', 'right', 'up', 'down')));
    const count = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / (detail === 'high' ? 10 : 24)));
    spread(0, 1, count).slice(1).forEach((t) => post([lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]));
  });
  path.slice(0, 1).forEach(post);
}

/** 碼頭：每 20 ft 一排樁，樁頂的橫樑、之間的斜撐；兩邊的欄杆與燈；盡頭加寬，有一棟賣魚餌的小屋。 */
export function pier(parts: BeachParts, detail: VehicleDetail): void {
  const rng = createRng(0x9ee7);
  const { x, half, deck, from, to } = PIER;
  const high = detail === 'high';
  const wood = (...pieces: readonly Parameters<typeof grain>[0][]): void => {
    parts.wood.push(...pieces.map((piece) => grain(piece, Math.PI / 2, rng)));
  };
  const sides = ['left', 'right', 'front', 'back'] as const;
  const bent = (z: number, reach: number): void => {
    const piles = high ? 4 : 2;
    for (const [index, dx] of spread(-reach + 1, reach - 1, piles - 1).entries()) {
      // 外側的樁往外斜。
      const lean = index === 0 ? -1.6 : index === piles - 1 ? 1.6 : 0;
      const thick = high ? 1.15 : 1.5;
      wood(only(bar([x + dx + lean, -0.6, z], [x + dx, deck - 1.6, z], thick, shade(PIER_WOOD, 0.8 + 0.3 * rng())), 'left', 'right', 'up', 'down'));
      // 泡得到海水的那幾排長滿藤壺，顏色深。
      if (z > WASH_FROM_Z) {
        wood(only(block(x + dx + lean * 0.8 - 0.7, x + dx + lean * 0.8 + 0.7, -0.6, 4.4 + rng(), z - 0.7, z + 0.7, 0x2f2c25), ...sides));
      }
    }
    wood(only(block(x - reach - 0.6, x + reach + 0.6, deck - 2.2, deck - 1, z - 0.6, z + 0.6, shade(PIER_WOOD, 0.8)), ...sides, 'down'));
    if (high) {
      const brace = (a: Point, b: Point): void => wood(only(bar(a, b, 0.5, shade(PIER_WOOD, 0.75)), 'left', 'right', 'up', 'down'));
      brace([x - reach + 0.6, 6, z + 0.7], [x + reach - 1, deck - 2.4, z + 0.7]);
      brace([x + reach - 0.6, 6, z - 0.7], [x - reach + 1, deck - 2.4, z - 0.7]);
    }
  };
  for (let z = from + 12; z < to - 50; z += high ? 20 : 40) {
    bent(z, half);
  }
  for (const z of [to - 46, to - 24, to - 2]) {
    bent(z, half + 14);
  }
  wood(only(block(x - half, x + half, deck - 1, deck, from, to - 48, PIER_WOOD), 'left', 'right', 'up', 'down'), block(x - half - 14.5, x + half + 14.5, deck - 1, deck, to - 48, to, PIER_WOOD));
  // 靠岸的那一端頂到橋台的翼牆；盡頭加寬的那一塊圍三面。
  const [side, wide, head, last] = [half - 0.3, half + 14.2, to - 48, to - 0.3];
  for (const path of [
    [[x - side, deck, PIER.stair[0]], [x - side, deck, head]],
    [[x + side, deck, PIER.stair[1]], [x + side, deck, head]],
    [[x - wide, deck, head], [x - wide, deck, last], [x + wide, deck, last], [x + wide, deck, head]],
  ] as const) {
    pierRailing(parts, path, detail);
  }
  // 燈柱兩邊錯開。
  for (let z = from + 52, turn = 1; z < to; z += 62, turn = -turn) {
    const px = x + turn * (half - 1.4);
    parts.trim.push(only(block(px - 0.2, px + 0.2, deck, deck + 13, z - 0.2, z + 0.2, 0x4d5557), ...sides), block(px - 0.7, px + 0.7, deck + 12.6, deck + 13.4, z - 0.7, z + 0.7, 0xd3cfbf));
  }
  // 盡頭的小屋：白牆、藍屋頂；朝岸的這一面有門與窗。
  const [hut, back, front, eave] = [x + 3, to - 38, to - 12, deck + 10];
  parts.matte.push(
    only(block(hut - 11, hut + 11, deck, eave, back, front, 0xd8d2c0), ...sides),
    ...[[-7.5, 3.4, 0x2c3a42], [4, 3.4, 0x2c3a42], [-2, 0, 0x5c6c70]].map(([dx = 0, up = 0, color = 0]) => only(block(hut + dx, hut + dx + 3.6, deck + up, deck + 7.4, back - 0.1, back, color), 'left', 'right', 'up', 'back')),
  );
  const at = (dx: number, y: number, z: number): Vector3 => new Vector3(hut + dx, y, z);
  const middle = (back + front) / 2;
  parts.matte.push(
    sheet([[at(-13, eave - 0.6, back - 2), at(13, eave - 0.6, back - 2)], [at(-5, eave + 7, middle), at(5, eave + 7, middle)]], 0x3e6b85),
    sheet([[at(-5, eave + 7, middle), at(5, eave + 7, middle)], [at(-13, eave - 0.6, front + 2), at(13, eave - 0.6, front + 2)]], 0x3e6b85),
    sheet([[at(-5.02, eave + 7, middle - 0.02), at(-5, eave + 7, middle)], [at(-13, eave - 0.6, back - 2), at(-13, eave - 0.6, front + 2)]], 0x376078),
    sheet([[at(5, eave + 7, middle), at(5.02, eave + 7, middle - 0.02)], [at(13, eave - 0.6, front + 2), at(13, eave - 0.6, back - 2)]], 0x376078),
  );
}

/** 岬角的腳線：從東邊的山壁往海裡彎出去，尖端在起點畫面的左邊。 */
const FOOT = [[474, 66], [540, 150], [590, 270], [622, 410], [610, 560], [556, 690], [486, 786], [418, 850]] as const;

/** 岬角：臨海的陡壁、壁頂的緩坡，往尖端越來越低；腳邊一道白浪。 */
export function headland(parts: BeachParts, detail: VehicleDetail): void {
  const along = spread(0, FOOT.length - 1, detail === 'high' ? 104 : 21);
  // 離腳線多遠、佔全高的幾成。
  const slope = detail === 'high' ? ([[-3, -0.02], [6, 0.12], [16, 0.42], [30, 0.72], [52, 0.86], [120, 0.96], [260, 1.12]] as const) : ([[-3, -0.02], [26, 0.66], [110, 0.92], [260, 1.12]] as const);
  const inland = (index: number): readonly [number, number] => {
    const [[ax, az], [bx, bz]] = [FOOT[index] ?? [0, 0], FOOT[index + 1] ?? [0, 0]];
    const length = Math.hypot(bx - ax, bz - az);
    return [(bz - az) / length, (ax - bx) / length];
  };
  const foot = (t: number): readonly [number, number, number, number] => {
    const index = Math.min(FOOT.length - 2, Math.floor(t));
    const [[ax, az], [bx, bz], [nx, nz], [mx, mz]] = [FOOT[index] ?? [0, 0], FOOT[index + 1] ?? [0, 0], inland(index), inland(1)];
    // 第一段慢慢轉到第二段的方向：這裡看得到後緣，轉角折一下天際線就多一階。
    const turn = index === 0 ? t : 0;
    return [lerp(ax, bx, t - index), lerp(az, bz, t - index), lerp(nx, mx, turn), lerp(nz, mz, turn)];
  };
  // 起點那一頭是斷的：矮到停車場後面那片崖頂底下埋起來，再慢慢高上去，斷口才不會懸在天上。
  const buried = (t: number): number => lerp(0.36, 1, ramp(0, 2, t));
  const tall = (t: number): number => 78 * buried(t) * ramp(FOOT.length - 0.86, FOOT.length - 4.4, t) * (0.72 + 0.42 * noise(t * 1.3, 2.5, 41) + 0.16 * noise(t * 4.1, 6.5, 40));
  const at = (t: number, out: number, share: number): Vector3 => {
    const [x, z, nx, nz] = foot(t);
    // 雨水沖出來的溝：窄的凹、寬的凸，太陽從西邊照過來一明一暗。
    const gully = 22 * Math.abs(noise(t * 2.7, 0.5, 42) - 0.5) + 15 * Math.abs(noise(t * 6.4, 1.5, 43) - 0.5);
    const deep = out * clamp01(0.25 + tall(t) / 90) + gully * ramp(0, 0.4, share);
    return new Vector3(x + nx * deep, share * tall(t) + (share > 0.6 ? 4 * (noise(t * 5, out / 40, 44) - 0.5) : 0), z + nz * deep);
  };
  const paint = (row: number, column: number): number => {
    const share = slope[slope.length - 1 - row]?.[1] ?? 0;
    const t = along[column] ?? 0;
    const cliff = mixed(0x9c8462, 0x745f45, noise(share * 9, t * 2, 45));
    const hollow = 1 - 0.5 * ramp(0.16, 0.02, Math.abs(noise(t * 2.7, 0.5, 42) - 0.5));
    return shade(mixed(cliff, 0x4f5634, ramp(0.5, 0.8, share + 0.5 * (noise(t * 6, share * 6, 46) - 0.5))), hollow * (0.85 + 0.3 * noise(t * 13, share * 3, 47)));
  };
  parts.stucco.push(sheet([...slope].reverse().map(([out, share]) => along.map((t) => at(t, out, share))), paint));
  const foam = (out: number): Vector3[] => along.filter((t) => t > 1.2).map((t) => at(t, out - 5 * noise(t * 5, 3.5, 48), 0).setY(0.62));
  parts.matte.push(sheet([foam(3), foam(-7)], 0xd9ddda));
}
