// 5-3 昭和商店街兩側共用的木窗：拉窗後面透光的障子、沒拉攏的窗簾或沒開燈的房間，外面的木欄杆與鐵皮小簷。
// 單位是英尺；朝 +Z，牆面在 z。
import { Vector3, type BufferGeometry } from 'three';
import { grain, tinge, timber } from './backyardHouses';
import { dim } from './cinemaKit';
import { glowing, plain, type Rgb } from './interiorKit';
import { cutout, oval } from './nightNorthKit';
import { quad, spread } from './nightSouthKit';
import { bar, only, polygons, shade } from './partShapes';
import type { Spot } from './plazaStores';
import { frame, lights, planks, powerOf, type ShowaShop } from './showaKit';
import { panel, type Opening } from './storefrontKit';

/** 窗裡的樣子：糊著紙的障子、拉著窗簾、沒開燈。 */
export type Upstairs = 'paper' | 'curtain' | 'dark';

export interface WoodWindow {
  /** 貼在沒有開洞的牆上：low 亮的那一片不往兩邊多伸，不然會從框的旁邊露出來。 */
  readonly flush?: true;
  readonly hole: Opening;
  readonly life: Upstairs;
  /** 幾扇拉窗，每一扇分幾列。 */
  readonly leaves: number;
  readonly rows?: number;
  readonly color: number;
  /** 窗外的木欄杆伸出多遠；不給就沒有。 */
  readonly rail?: number;
  /** 窗上的鐵皮小簷。 */
  readonly hood?: number;
  readonly bright?: number;
  /** 不做外框：遠處的窗。 */
  readonly plain?: true;
}
/** 紙透出來的燈光；窗簾有橘的、紅的、米色的。 */
const PAPER: Rgb = [1.18, 0.67, 0.25];
const CURTAINS: readonly Rgb[] = [[1.12, 0.6, 0.22], [1, 0.46, 0.2], [0.96, 0.66, 0.31]];

/** 四個角各自一種亮度的一片（左下、右下、右上、左上）。 */
function glowQuad([x0, x1, y0, y1]: Opening, z: number, lit: readonly Rgb[]): BufferGeometry {
  const face = panel(x0, x1, y0, y1, z, 0xffffff);
  const colors = face.getAttribute('color');
  lit.forEach((light, index) => colors.setXYZ(index, ...light));
  return plain(face);
}

/** 木框的拉窗，後面是透光的障子（或窗簾、暗的房間），外面一道木欄杆。牆上沒有留洞的話，z 要在牆面外 0.22 以上，而且用 low 的做法。 */
export function woodWindow(shop: ShowaShop, z: number, { hole, life, leaves, rows = 3, color, rail, hood, bright = 1, plain: bare, flush }: WoodWindow): void {
  const { parts, low, rng } = shop;
  const [x0, x1, y0, y1] = hole;
  const [wide, tall] = [x1 - x0, y1 - y0];
  const each = wide / leaves;
  if (!low) {
    // 比牆上的洞小一點點：框的側面才不會與洞口的側面疊在同一個平面上閃爍。
    frame(shop, [x0 + 0.02, x1 - 0.02, y0 + 0.02, y1 - 0.02], z + 0.09, color, 0.26, 0.5);
  } else {
    if (bare !== true) {
      const out = z + 0.09;
      parts.wood.push(planks(
        [quad(x0 - 0.24, x0, y0 - 0.16, y1 + 0.24, out), quad(x1, x1 + 0.24, y0 - 0.16, y1 + 0.24, out), quad(x0, x1, y1, y1 + 0.24, out), quad(x0, x1, y0 - 0.16, y0, out)],
        color, Math.PI / 2, rng, 0.2,
      ));
    }
    // 遠看一樣的窗：直的框一根一根，橫的框與窗條整排一道。
    const stiles = spread(x0, x1, leaves).map((x, index) => quad(Math.max(x0, x - (index === 0 ? 0 : 0.14)), Math.min(x1, x + (index === leaves ? 0 : 0.14)), y0, y1, z - 0.06));
    parts.wood.push(planks([...stiles, quad(x0, x1, y1 - 0.14, y1, z - 0.07), quad(x0, x1, y0, y0 + 0.2, z - 0.07)], color, Math.PI / 2, rng, 0.2));
    lights(shop, [x0, x1, y0 + 0.2, y1 - 0.14], z - 0.1, [1, rows], color);
  }
  for (let leaf = 0; leaf < (low ? 0 : leaves); leaf += 1) {
    const [a, b, front] = [x0 + leaf * each, x0 + (leaf + 1) * each, z - (leaf % 2 === 0 ? 0.06 : 0.18)];
    parts.wood.push(planks(
      [quad(a, a + 0.14, y0, y1, front), quad(b - 0.14, b, y0, y1, front), quad(a + 0.14, b - 0.14, y1 - 0.14, y1, front), quad(a + 0.14, b - 0.14, y0, y0 + 0.2, front)],
      color, Math.PI / 2, rng, 0.2,
    ));
    lights(shop, [a + 0.14, b - 0.14, y0 + 0.2, y1 - 0.14], front - 0.02, [1, rows], color);
  }
  // 燈在房間裡的某一邊：靠它的紙比較亮。
  const [lamp, power] = [x0 + wide * (0.2 + 0.6 * rng()), powerOf(shop) * bright * (0.85 + 0.25 * rng())];
  const at = (x: number, y: number): number => power * (1 - 0.42 * Math.min(1, Math.abs(x - lamp) / 6)) * (0.72 + 0.3 * ((y - y0) / tall));
  // low 的窗框只有正面：亮的那一片往前靠、往兩邊多伸一點，斜著看才不會從框的旁邊看穿。
  const [back, west, east] = low ? [z - 0.2, x0 - (flush ? 0 : 0.7), x1 + (flush ? 0 : 0.7)] : [z - 0.42, x0, x1];
  if (life === 'dark') {
    parts.inside.push(glowQuad([west, east, y0, y1], back, [[0.05, 0.055, 0.07], [0.05, 0.055, 0.07], [0.12, 0.13, 0.16], [0.12, 0.13, 0.16]]));
  } else if (life === 'paper') {
    const cells: [Vector3[], number][] = [];
    for (let leaf = 0; leaf < leaves; leaf += 1) {
      const [a, b] = [leaf === 0 ? west : x0 + leaf * each, leaf === leaves - 1 ? east : x0 + (leaf + 1) * each];
      parts.inside.push(glowQuad([a, b, y0, y1], back, [[a, y0], [b, y0], [b, y1], [a, y1]].map(([x = 0, y = 0]) => dim(PAPER, at(x, y) * (leaf % 2 === 0 ? 1 : 0.9)))));
      const lines = low ? [quad(a, b, y0, y0 + 0.5, back + 0.03)] : [
        ...[a, b - 0.12].map((x) => quad(x, x + 0.12, y0, y1, back + 0.03)),
        quad(a, b, y0, y0 + 0.5, back + 0.03),
        quad(a, b, y1 - 0.12, y1, back + 0.03),
        ...spread(a, b, 3).slice(1, -1).map((x) => quad(x - 0.018, x + 0.018, y0, y1, back + 0.02)),
        ...spread(y0 + 0.5, y1, 4).slice(1, -1).map((y) => quad(a, b, y - 0.018, y + 0.018, back + 0.02)),
      ];
      cells.push(...lines.map((line, index): [Vector3[], number] => [line, index < 4 ? 0x5a3a20 : 0x8a6236]));
    }
    // 障子的木格背著光，只剩暗暗的褐色。
    parts.inside.push(glowTint(polygons(cells.map(([line]) => line), cells.map(([, tone]) => tone)), power));
  } else {
    // 兩片窗簾中間沒拉攏，縫裡看得到房間的牆與一盞燈。
    const tint = CURTAINS[Math.floor(rng() * CURTAINS.length)] ?? PAPER;
    const middle = x0 + wide * (0.36 + 0.28 * rng());
    const half = wide * (0.05 + 0.05 * rng());
    parts.inside.push(glowQuad(
      [middle - half - 0.3, middle + half + 0.3, y0, y1], back - 0.07,
      [dim(PAPER, 0.34 * power), dim(PAPER, 0.34 * power), dim(PAPER, 0.7 * power), dim(PAPER, 0.7 * power)],
    ));
    parts.inside.push(glowing(
      cutout(low ? oval(middle, y1 - tall * 0.24, 0.26, 0.22, 0, 270, 3) : oval(middle, y1 - tall * 0.24, 0.24, 0.2, 0, 330, 11), back - 0.04, 0),
      dim([2.3, 1.6, 0.8], power),
    ));
    for (const [from, to] of [[west, middle - half], [middle + half, east]] as const) {
      const folds = spread(from, to, low ? 1 : Math.max(4, Math.round((to - from) / 0.42)));
      parts.inside.push(...folds.slice(1).map((right, index) => {
        const left = folds[index] ?? from;
        const [near, far] = index % 2 === 0 ? [1.06, 0.74] : [0.74, 1.06];
        return glowQuad(
          [left, right, y0, y1], back,
          [dim(tint, at(left, y0) * near), dim(tint, at(right, y0) * far), dim(tint, at(right, y1) * far * 1.15), dim(tint, at(left, y1) * near * 1.15)],
        );
      }));
    }
  }
  if (rail !== undefined) {
    handrail(shop, [x0 - 0.3, x1 + 0.3], [y0 - 0.3, y0 + Math.min(1.75, tall * 0.4)], z, rail, color);
  }
  if (hood !== undefined) {
    const [top, foot] = [y1 + 0.95, y1 + 0.5];
    const [a, b] = [x0 - 0.45, x1 + 0.45];
    parts.metal.push(polygons(
      [[new Vector3(a, foot, z + hood), new Vector3(b, foot, z + hood), new Vector3(b, top, z), new Vector3(a, top, z)], quad(a, b, foot - 0.12, foot, z + hood)],
      [0x6a5648, 0x54443a],
    ));
    parts.wood.push(
      planks([[new Vector3(a, top - 0.1, z), new Vector3(b, top - 0.1, z), new Vector3(b, foot - 0.1, z + hood), new Vector3(a, foot - 0.1, z + hood)]], shade(color, 0.8), 0, rng),
      ...[a + 0.3, b - 0.3].map((x) => grain(only(bar([x, foot - 0.7, z], [x, foot - 0.12, z + hood * 0.8], 0.14, color), 'left', 'right', 'down'), 0, rng)),
    );
  }
}

/** 自己發光的東西乘上亮度。 */
function glowTint(geometry: BufferGeometry, power: number): BufferGeometry {
  return plain(tinge(geometry, () => power));
}

/** 木欄杆：地板的一條、扶手、一根一根的欄杆，兩端轉回牆上；底下的腕木撐著。 */
export function handrail({ parts, low, rng }: ShowaShop, [x0, x1]: Spot, [y0, y1]: Spot, z: number, out: number, color: number): void {
  const front = z + out;
  const count = Math.round((x1 - x0) / (low ? 1.1 : 0.42));
  // low 只留從街上看得到的面。
  const [ends, sides, above, below] = low ? [[], [], [], []] : ([['left', 'right'], ['left', 'right', 'up'], ['up'], ['down']] as const);
  parts.wood.push(
    timber([x0, x1], [y0 - 0.14, y0], [z, front + 0.06], color, rng, 'front', 'down', ...above, ...ends),
    timber([x0 - 0.12, x1 + 0.12], [y1 - 0.13, y1], [front - 0.1, front + 0.06], color, rng, 'front', 'up', ...ends),
    timber([x0, x1], [y0 + 0.2, y0 + 0.29], [front - 0.05, front], shade(color, 0.9), rng, 'front', ...above),
    ...[x0, (x0 + x1) / 2, x1].map((x) => timber([x - 0.08, x + 0.08], [y0, y1 + 0.16], [front - 0.1, front + 0.05], color, rng, 'front', ...sides)),
    ...[x0, x1].map((x) => timber([x - 0.05, x + 0.05], [y1 - 0.12, y1 - 0.02], [z, front - 0.1], color, rng, x === x0 ? 'left' : 'right', ...above, ...below)),
    ...[x0 + 0.5, x1 - 0.5].map((x) => timber([x - 0.09, x + 0.09], [y0 - 0.42, y0 - 0.14], [z, front - 0.1], color, rng, 'front', ...below, ...ends)),
    planks(spread(x0, x1, count).slice(1, -1).map((x) => quad(x - 0.045, x + 0.045, y0, y1 - 0.12, front - 0.02)), color, Math.PI / 2, rng),
  );
  if (!low) {
    // 斜著看得到的側面。
    parts.wood.push(planks(
      spread(x0, x1, count).slice(1, -1).map((x) => [
        new Vector3(x + 0.045, y0, front - 0.02), new Vector3(x + 0.045, y0, front - 0.1), new Vector3(x + 0.045, y1 - 0.12, front - 0.1),
        new Vector3(x + 0.045, y1 - 0.12, front - 0.02),
      ]),
      shade(color, 0.8), Math.PI / 2, rng,
    ));
  }
}
