// 5-5 溫泉街樓上的窗：一整排的格子拉窗，後面是透著燈光的紙門、白的簾子、沒開燈的房間，偶爾有一個人影；
// 還有窗外的木頭陽台，扶手與地板的前緣積著雪。單位是英尺；朝 +Z，牆面在 z。
import { Vector3, type BufferGeometry } from 'three';
import { grain, timber, tinge } from './backyardHouses';
import { dim } from './cinemaKit';
import { glowing, plain, type Rgb } from './interiorKit';
import { cutout, oval } from './nightNorthKit';
import { quad, sheet, spread } from './nightSouthKit';
import { polygons, shade } from './partShapes';
import type { Spot } from './plazaStores';
import { frame, planks, powerOf, type ShowaShop } from './showaKit';
import { snowCap } from './snowKit';
import { panel, type Opening } from './storefrontKit';

/** 一扇窗裡的樣子。 */
type Pane = 'paper' | 'white' | 'curtain' | 'dark' | 'figure';
const PANES: Readonly<Record<string, Pane>> = { p: 'paper', w: 'white', c: 'curtain', d: 'dark', f: 'figure' };
/** 紙門是琥珀色的，白簾子後面的燈亮一些、沒那麼黃。 */
const LIGHT: Readonly<Record<Pane, Rgb>> = {
  paper: [1.18, 0.6, 0.17], figure: [1.26, 0.66, 0.2], white: [1.2, 0.8, 0.4], curtain: [1.02, 0.44, 0.13], dark: [0.03, 0.036, 0.052],
};

export interface Band {
  readonly hole: Opening;
  /** 一扇一個字母：p 紙門、w 白簾子、c 窗簾、d 沒開燈、f 有人影；連著一樣的是同一個房間。 */
  readonly rooms: string;
  /** 每一扇的玻璃分幾欄、幾列。 */
  readonly grid?: Spot;
  readonly bright?: number;
}

/** 坐著或站著的人影：頭、髮髻、肩膀，貼在紙門後面。 */
function figure(x: number, foot: number, tall: number, z: number, light: Rgb): BufferGeometry[] {
  const at = (points: readonly Spot[]): Spot[] => points.map(([u, v]) => [x + u * tall, foot + v * tall] as const);
  const body = at([[-0.34, 0], [0.36, 0], [0.34, 0.3], [0.25, 0.52], [0.1, 0.62], [-0.08, 0.62], [-0.23, 0.52], [-0.33, 0.3]]);
  return [body, oval(x + 0.02 * tall, foot + 0.76 * tall, 0.13 * tall, 0.155 * tall, 0, 330, 11), oval(x - 0.08 * tall, foot + 0.92 * tall, 0.075 * tall, 0.07 * tall, 0, 315, 7)]
    .map((outline) => glowing(cutout(outline, z, 0), light));
}

/** 一間房：燈在天花板的某個地方，離它遠的紙比較暗。 */
function roomLight({ parts, low, rng, options: { lampsLit } }: ShowaShop, [x0, x1, y0, y1]: Opening, z: number, life: Pane, leaves: number, bright: number): void {
  const power = (lampsLit ? 1 : 0.34) * bright * (0.82 + 0.34 * rng());
  const [lamp, high, tall] = [x0 + (x1 - x0) * (0.25 + 0.5 * rng()), y1 - 0.4, y1 - y0];
  const light = dim(LIGHT[life], life === 'dark' ? 1 : power);
  const folds = life === 'curtain' || life === 'white';
  const cells = low ? Math.ceil(leaves / 2) : leaves * (folds ? 8 : 3);
  const pane = glowing(sheet(x0, x1, y0, y1, z, 0xffffff, cells, low ? 1 : 3), light);
  const fall = (x: number, y: number): number => 1.14 - 0.5 * Math.min(1, Math.hypot(x - lamp, 1.3 * (y - high)) / 7);
  parts.inside.push(tinge(pane, (x, y) => {
    if (life === 'dark') {
      // 暗的窗映著一點天光。
      return 0.6 + 1.1 * ((y - y0) / tall);
    }
    return fall(x, y) * (folds && !low ? 0.88 + 0.12 * Math.cos(((x - x0) / (x1 - x0)) * cells * Math.PI) : 1);
  }));
  if (life === 'figure') {
    parts.inside.push(...figure(x0 + (x1 - x0) * 0.42, y0 + 0.2, tall * 0.74, z + 0.03, dim(light, 0.3)));
  }
  if ((life === 'paper' || life === 'figure') && !low) {
    // 紙門的木格背著光，只剩暗暗的褐色。
    const each = (x1 - x0) / leaves;
    const lines = spread(x0, x1, leaves).slice(0, -1).flatMap((a) => [
      quad(a, a + 0.13, y0, y1, z + 0.05), quad(a + 0.13, a + each, y0, y0 + 0.62, z + 0.045),
      ...[1, 2].map((step) => quad(a + (each * step) / 3 - 0.02, a + (each * step) / 3 + 0.02, y0, y1, z + 0.04)),
      ...[1, 2, 3].map((step) => quad(a, a + each, y0 + 0.62 + ((tall - 0.62) * step) / 4 - 0.02, y0 + 0.62 + ((tall - 0.62) * step) / 4 + 0.02, z + 0.04)),
    ]);
    parts.inside.push(plain(tinge(polygons(lines, lines.map((_, index) => (index % 7 < 2 ? 0x50331c : 0x86602f))), () => power)));
  }
}

/** 一排格子拉窗：一扇前、一扇後兩道溝，玻璃一格一格。 */
export function windowBand(shop: ShowaShop, z: number, { hole, rooms, grid = [3, 4], bright = 1 }: Band, color: number): void {
  const { parts, low, rng } = shop;
  const [x0, x1, y0, y1] = hole;
  const leaves = rooms.length;
  const each = (x1 - x0) / leaves;
  if (low) {
    const out = z + 0.09;
    parts.wood.push(planks([
      quad(x0 - 0.24, x0, y0 - 0.16, y1 + 0.24, out), quad(x1, x1 + 0.24, y0 - 0.16, y1 + 0.24, out), quad(x0, x1, y1, y1 + 0.24, out), quad(x0, x1, y0 - 0.16, y0, out),
    ], color, Math.PI / 2, rng, 0.2));
  } else {
    // 比牆上的洞小一點點：框的側面才不會與洞口的側面疊在同一個平面上閃爍。
    frame(shop, [x0 + 0.02, x1 - 0.02, y0 + 0.02, y1 - 0.02], z + 0.09, color, 0.26, 0.5);
  }
  const bars: Vector3[][] = [];
  if (low) {
    // 每一扇都在同一個平面上：直的框併成一條，橫的從頭到尾一條。
    const middle = (y0 + y1) / 2;
    bars.push(
      ...spread(x0, x1, leaves).map((x) => quad(Math.max(x0, x - 0.13), Math.min(x1, x + 0.13), y0, y1, z - 0.06)),
      ...[[y0, y0 + 0.24], [middle - 0.05, middle + 0.05], [y1 - 0.13, y1]].map(([foot = 0, head = 0]) => quad(x0, x1, foot, head, z - 0.085)),
    );
  }
  for (let leaf = 0; leaf < (low ? 0 : leaves); leaf += 1) {
    const [a, b, front] = [x0 + leaf * each, x0 + (leaf + 1) * each, z - (leaf % 2 === 0 ? 0.06 : 0.17)];
    const [left, right, foot, head] = [a + 0.13, b - 0.13, y0 + 0.24, y1 - 0.13];
    bars.push(quad(a, left, y0, y1, front), quad(right, b, y0, y1, front), quad(left, right, head, y1, front), quad(left, right, y0, foot, front));
    const [columns, rows] = grid;
    bars.push(
      ...spread(left, right, columns).slice(1, -1).map((x) => quad(x - 0.032, x + 0.032, foot, head, front - 0.02)),
      ...spread(foot, head, rows).slice(1, -1).map((y) => quad(left, right, y - 0.032, y + 0.032, front - 0.025)),
    );
  }
  parts.wood.push(planks(bars, color, Math.PI / 2, rng, 0.24));
  parts.glass.push(panel(x0, x1, y0, y1, z - 0.22, 0xffffff));
  // 連著一樣的字母是同一個房間。
  let from = 0;
  for (let leaf = 1; leaf <= leaves; leaf += 1) {
    if (rooms[leaf] !== rooms[from]) {
      // low 的窗框只有正面：亮的那一片往兩邊多伸一點，斜著看才不會從框的旁邊看穿。
      const [west, east] = [from === 0 && low ? 0.3 : 0, leaf === leaves && low ? 0.3 : 0];
      roomLight(
        shop, [x0 + from * each - west, x0 + leaf * each + east, y0, y1], z - (low ? 0.26 : 0.42),
        PANES[rooms[from] ?? 'p'] ?? 'paper', leaf - from, bright * powerOf(shop),
      );
      from = leaf;
    }
  }
}

// ── 陽台 ─────────────────────────────────────────────────────────────────

export interface Balcony {
  readonly span: Spot;
  /** 地板的面、扶手的頂。 */
  readonly high: Spot;
  readonly out: number;
  /** 欄杆的樣子：一根一根的、挖了花的板子、斜的十字。 */
  readonly kind: 'bars' | 'boards' | 'cross';
}

/** 挖了花的欄板：每一塊兩邊各缺一個彎，兩塊拼起來是一個葫蘆形的洞。 */
function scallop(x0: number, x1: number, y0: number, y1: number, deep: number): Spot[] {
  const bites = [[0, 0], [0.3, 0], [0.4, 0.8], [0.5, 1], [0.6, 0.55], [0.68, 0.75], [0.78, 0], [1, 0]] as const;
  const at = (t: number): number => y0 + (y1 - y0) * t;
  return [...bites.map(([t, bite]): Spot => [x1 - bite * deep, at(t)]), ...[...bites].reverse().map(([t, bite]): Spot => [x0 + bite * deep, at(t)])];
}

/** 窗外的陽台：地板與頭上塗白的腕木、扶手、欄杆，兩端轉回牆上；雪積在扶手與地板的前緣。 */
export function balcony(shop: ShowaShop, { span: [x0, x1], high: [foot, top], out, kind }: Balcony, color: number): void {
  const { parts, low, rng } = shop;
  const line = out - 0.12;
  // low 看不到底下的腕木，也不做地板前緣的雪。
  const arms = low ? [] : spread(x0 + 0.3, x1 - 0.3, Math.max(1, Math.round((x1 - x0) / 4.4)));
  parts.wood.push(
    timber([x0, x1], [foot - 0.2, foot], [0, out], shade(color, 1.1), rng, 'front', 'down', 'left', 'right', 'up'),
    timber([x0 - 0.1, x1 + 0.1], [top - 0.15, top], [line - 0.12, line + 0.12], color, rng, 'front', 'back', 'up', 'down', 'left', 'right'),
    ...[foot + 0.28, top - 0.52].map((y) => timber([x0, x1], [y, y + 0.1], [line - 0.05, line + 0.05], shade(color, 1.1), rng, 'front', ...(low ? [] : (['up', 'down'] as const)))),
    ...arms.map((x) => timber([x - 0.13, x + 0.13], [foot - 0.52, foot - 0.2], [0, out - 0.14], color, rng, 'left', 'right', 'down')),
    ...spread(x0 + 0.09, x1 - 0.09, Math.max(1, Math.round((x1 - x0) / (low ? 6 : 3)))).map((x) => timber(
      [x - 0.1, x + 0.1], [foot, top + 0.02], [line - 0.1, line + 0.1], color, rng, 'front', ...(low ? [] : (['left', 'right', 'back'] as const)),
    )),
  );
  parts.trim.push(...arms.map((x) => panel(x - 0.13, x + 0.13, foot - 0.52, foot - 0.2, out - 0.13, 0xcfc8b8)));
  // 兩端：從牆上接到扶手，斜著看過來最清楚。
  for (const [x, side] of [[x0 + 0.05, 'left'], [x1 - 0.05, 'right']] as const) {
    parts.wood.push(
      ...[[top - 0.15, top], [foot + 0.28, foot + 0.38]].map(([a = 0, b = 0]) => timber([x - 0.06, x + 0.06], [a, b], [0, line], color, rng, side, 'up', 'down')),
      ...(low ? [] : [0.3, 0.6, 0.9].filter((t) => t < line - 0.2).map((z) => timber([x - 0.05, x + 0.05], [foot, top - 0.15], [z, z + 0.1], color, rng, side, 'front'))),
    );
  }
  const [low_, head] = [foot + 0.38, top - 0.52];
  if (kind === 'boards' && !low) {
    const count = Math.round((x1 - x0) / 0.86);
    const edges = spread(x0 + 0.1, x1 - 0.1, count);
    parts.wood.push(...edges.slice(1).map((right, index) => grain(
      cutout(scallop((edges[index] ?? x0) + 0.02, right - 0.02, low_, head, 0.2), line, shade(color, 0.95 + 0.35 * rng())), Math.PI / 2, rng,
    )));
  } else if (kind === 'cross') {
    const cells = spread(x0 + 0.1, x1 - 0.1, Math.round((x1 - x0) / (low ? 6 : 3)));
    parts.wood.push(planks(cells.slice(1).flatMap((right, index) => {
      const left = cells[index] ?? x0;
      const cross = (a: number, b: number): Vector3[] => [
        new Vector3(left, a - 0.05, line), new Vector3(right, b - 0.05, line),
        new Vector3(right, b + 0.05, line), new Vector3(left, a + 0.05, line),
      ];
      return [cross(low_, head), cross(head, low_), quad((left + right) / 2 - 0.05, (left + right) / 2 + 0.05, low_, head, line - 0.01)];
    }), shade(color, 1.1), 0, rng));
  } else {
    const xs = spread(x0 + 0.1, x1 - 0.1, Math.round((x1 - x0) / (low ? 1.7 : 0.46))).slice(1, -1);
    parts.wood.push(planks(xs.map((x) => quad(x - 0.055, x + 0.055, foot, top - 0.15, line + 0.02)), shade(color, 1.05), Math.PI / 2, rng));
    if (!low) {
      // 斜著看得到的側面。
      parts.wood.push(planks(xs.map((x) => [
        new Vector3(x - 0.055, foot, line - 0.08), new Vector3(x - 0.055, foot, line + 0.02),
        new Vector3(x - 0.055, top - 0.15, line + 0.02), new Vector3(x - 0.055, top - 0.15, line - 0.08),
      ]), shade(color, 0.85), Math.PI / 2, rng));
    }
  }
  parts.gravel.push(
    snowCap(shop, [[x0 - 0.06, top, line], [x1 + 0.06, top, line]], 0.3, 0.3),
    ...(low ? [] : [snowCap(shop, [[x0 + 0.05, foot, out - 0.2], [x1 - 0.05, foot, out - 0.2]], 0.42, 0.24)]),
  );
}
