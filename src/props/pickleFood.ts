// PICKLE ROCKET 菜單燈箱與海報上的照片：漢堡、奶昔、酸黃瓜、薯條、汽水、熱狗。
// 一層一層疊起來的色塊，每一層中間亮、邊上暗，看起來就有厚度。朝 +Z、中心在原點、大約 1 ft 高；顏色直接是亮度，放進 inside。
import { BufferAttribute, Color, Vector3, type BufferGeometry } from 'three';
import { tinge } from './backyardHouses';
import { plain } from './interiorKit';
import { mixed, polygons, shade } from './partShapes';
import { RED } from './pickleKit';

type Spot = readonly [x: number, y: number];
/** 一層離下一層多遠。 */
const LAYER = 0.02;

/** 從中心往外一片一片的扇形：中間是 inner、邊上是 outer。輪廓逆時針、從中心看得到每一點。 */
function layer(outline: readonly Spot[], depth: number, inner: number, outer: number, [cx, cy]: Spot = [0, 0]): BufferGeometry {
  const z = depth * LAYER;
  const faces = outline.map(([x, y], index) => {
    const [nextX, nextY] = outline[(index + 1) % outline.length] ?? [x, y];
    return [new Vector3(cx, cy, z), new Vector3(x, y, z), new Vector3(nextX, nextY, z)];
  });
  const geometry = polygons(faces, 0);
  const [middle, edge] = [new Color(inner), new Color(outer)];
  const colors = faces.flatMap(() => [middle, edge, edge].flatMap((color) => color.toArray()));
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3));
  return geometry;
}

/** 橢圓或它的一段（弧度）。 */
const arch = (x: number, y: number, rx: number, ry: number, steps: number, from = 0, to = Math.PI * 2): Spot[] =>
  Array.from({ length: to - from > 6.2 ? steps : steps + 1 }, (_, index) => {
    const angle = from + ((to - from) * index) / steps;
    return [x + Math.cos(angle) * rx, y + Math.sin(angle) * ry];
  });
const rect = (x0: number, x1: number, y0: number, y1: number): Spot[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
/** 斜的一條：從 a 到 b，半寬 half。 */
function stick([ax, ay]: Spot, [bx, by]: Spot, half: number): Spot[] {
  const long = Math.hypot(bx - ax, by - ay);
  const [nx, ny] = [(-(by - ay) / long) * half, ((bx - ax) / long) * half];
  return [[ax - nx, ay - ny], [bx - nx, by - ny], [bx + nx, by + ny], [ax + nx, ay + ny]];
}
const centre = (outline: readonly Spot[]): Spot => [outline.reduce((sum, [x]) => sum + x, 0) / outline.length, outline.reduce((sum, [, y]) => sum + y, 0) / outline.length];
const flat = (outline: readonly Spot[], depth: number, inner: number, outer = inner): BufferGeometry => layer(outline, depth, inner, outer, centre(outline));

function burger(steps: number): BufferGeometry[] {
  const leaf = Array.from({ length: 13 }, (_, index): Spot => [0.6 - index * 0.1, index % 2 === 0 ? -0.08 : 0]).concat([[-0.55, -0.2], [0, -0.24], [0.55, -0.2]]);
  return [
    layer([...arch(0, -0.24, 0.52, 0.2, steps, Math.PI, Math.PI * 2)], 0, 0xd89a4a, 0x8c5220, [0, -0.3]),
    layer(leaf, 1, 0x9ad14a, 0x4f8f22, [0, -0.13]),
    flat([[-0.55, -0.1], [0.55, -0.1], [0.58, -0.02], [0.52, 0.06], [-0.52, 0.06], [-0.58, -0.02]], 2, 0x6a3517, 0x321408),
    flat([[-0.56, 0.05], [-0.3, -0.05], [-0.06, 0.05], [0.2, -0.08], [0.42, 0.05], [0.58, 0.02], [0.52, 0.1], [-0.52, 0.1]], 3, 0xffc535, 0xe89a12),
    flat([[-0.54, 0.09], [0.54, 0.09], [0.52, 0.15], [-0.52, 0.15]], 4, 0xe0482a, 0xa3260f),
    layer(arch(0, 0.14, 0.56, 0.42, steps, 0, Math.PI), 5, 0xf0b463, 0x9c5a1f, [-0.12, 0.34]),
    ...([[-0.3, 0.36], [-0.12, 0.46], [0.08, 0.42], [0.26, 0.36], [-0.02, 0.31], [0.16, 0.27], [-0.22, 0.25]] as const).map(([x, y]) => flat(stick([x - 0.03, y - 0.01], [x + 0.03, y + 0.01], 0.014), 6, 0xfff0c8)),
  ];
}

function shake(steps: number, drink: number): BufferGeometry[] {
  return [
    flat(stick([0.06, 0.2], [0.2, 0.72], 0.028), 0, 0xe0301e),
    flat([[-0.16, -0.52], [0.16, -0.52], [0.05, -0.42], [0.05, -0.36], [-0.05, -0.36], [-0.05, -0.42]], 0, 0xd8e2e0, 0x8fa3a3),
    flat([[-0.13, -0.38], [0.13, -0.38], [0.27, 0.24], [-0.27, 0.24]], 1, drink, shade(drink, 0.72)),
    flat([[-0.19, -0.2], [-0.15, -0.24], [-0.19, 0.16], [-0.23, 0.16]], 2, 0xfff4ee),
    layer(arch(0, 0.27, 0.31, 0.13, steps), 3, 0xffffff, 0xd8cdbd, [-0.05, 0.3]),
    layer(arch(0.02, 0.4, 0.2, 0.11, steps), 4, 0xffffff, 0xd8cdbd, [-0.03, 0.43]),
    layer(arch(0.01, 0.52, 0.075, 0.075, 8), 5, 0xff5a44, 0xa81414, [-0.02, 0.54]),
  ];
}

function pickle(steps: number): BufferGeometry[] {
  const spear = (dx: number, dy: number, depth: number): BufferGeometry[] => [
    layer(arch(0, 0, 0.56, 0.17, steps), depth, 0xa9d052, 0x3f7a1c, [-0.08, 0.05]),
    ...([[-0.34, 0.03], [-0.16, -0.05], [0.04, 0.07], [0.2, -0.04], [0.36, 0.04]] as const).map(([x, y]) => layer(arch(x, y, 0.045, 0.034, 6), depth + 1, 0xdcee9a, 0x86b53c, [x, y])),
  ].map((piece) => piece.rotateZ(0.55).translate(dx, dy, 0));
  return [...spear(-0.08, 0.16, 0), ...spear(0.1, -0.16, 2)];
}

function fries(): BufferGeometry[] {
  const chips = [[-0.26, 0.36], [-0.19, 0.5], [-0.11, 0.42], [-0.03, 0.56], [0.05, 0.46], [0.12, 0.54], [0.2, 0.4], [0.27, 0.46]] as const;
  return [
    ...chips.map(([x, top], index) => flat(stick([x * 0.7, -0.1], [x * 1.12, top], 0.042), index % 2, 0xffd75e, 0xd9952a)),
    flat([[-0.22, -0.5], [0.22, -0.5], [0.33, 0.12], [0.1, 0.04], [-0.1, 0.04], [-0.33, 0.12]], 2, 0xe43a22, 0x9c1c10),
    layer(arch(0, -0.2, 0.13, 0.13, 10), 3, 0xfff3d2, 0xf0d79a, [0, -0.2]),
  ];
}

function soda(): BufferGeometry[] {
  return [
    flat(stick([0.02, 0.3], [0.14, 0.68], 0.026), 0, 0xf6f2e6),
    flat([[-0.18, -0.5], [0.18, -0.5], [0.26, 0.28], [-0.26, 0.28]], 1, 0xf7ead0, 0xc9b48a),
    flat([[-0.206, -0.24], [0.206, -0.24], [0.238, 0.06], [-0.238, 0.06]], 2, 0x3fb08e, 0x1f7a60),
    flat(rect(-0.29, 0.29, 0.27, 0.35), 2, 0xffffff, 0xc4c8c6),
  ];
}

function hotDog(steps: number): BufferGeometry[] {
  const mustard = Array.from({ length: 9 }, (_, index): Spot => [-0.44 + index * 0.11, index % 2 === 0 ? 0.03 : 0.12]);
  return [
    layer(arch(0, 0.02, 0.6, 0.24, steps), 0, 0xe9ad5c, 0x9a5a22, [0, 0.12]),
    layer(arch(0, 0.07, 0.66, 0.115, steps), 1, 0xd5492a, 0x7e1f10, [-0.1, 0.1]),
    ...mustard.slice(1).map((to, index) => flat(stick(mustard[index] ?? to, to, 0.02), 2, 0xffd23a)),
    layer([[-0.56, -0.02], ...arch(0, -0.02, 0.58, 0.24, steps, Math.PI, Math.PI * 2)], 3, 0xf0b767, 0x96571f, [0, -0.1]),
  ];
}

export type Dish = 'burger' | 'strawberry' | 'mint' | 'vanilla' | 'pickle' | 'fries' | 'soda' | 'hotDog';

/** 一張照片：中心在 (x, y)、貼在 z 的前面、size 是高；power 是燈箱多亮。 */
export function dish(kind: Dish, x: number, y: number, z: number, size: number, power: number, low: boolean): BufferGeometry[] {
  const steps = low ? 7 : 14;
  const layers = {
    burger: () => burger(steps),
    strawberry: () => shake(steps, 0xf58fa6),
    mint: () => shake(steps, 0x8fdcb4),
    vanilla: () => shake(steps, 0xf6e3b0),
    pickle: () => pickle(steps),
    fries,
    soda,
    hotDog: () => hotDog(steps),
  }[kind]();
  return layers.map((piece) => tinge(plain(piece), () => power).scale(size, size, 1).translate(x, y, z));
}

/** 海報：紙、細框、放射狀的光芒、一張照片、底下一條色帶（兩行字太小，只剩線條）與一個價錢的圓點。寬 width、中心在 (x, y)。 */
export function posterArt(kind: Dish, [paper, accent]: readonly [number, number], x: number, y: number, z: number, width: number, power: number, low: boolean): BufferGeometry[] {
  const [w, h] = [0.5, 0.71];
  const rays = arch(0, 0.12, 0.43, 0.43, low ? 8 : 32);
  const pale = mixed(paper, accent, 0.28);
  const wedge = (index: number): BufferGeometry => {
    const [from = [0, 0], to = [0, 0]] = [rays[index], rays[(index + 1) % rays.length]];
    return flat([[0, 0.12], from, to], 1, pale, mixed(paper, accent, 0.5));
  };
  const art = [
    layer(rect(-w, w, -h, h), 0, paper, shade(paper, 0.8), [0, 0.12]),
    ...rays.flatMap((_, index) => ((low ? index % 2 === 0 : index % 4 < 2) ? [wedge(index)] : [])),
    ...(low ? [] : [-1, 1]).flatMap((side) => [flat(rect(side * 0.455 - 0.008, side * 0.455 + 0.008, -0.665, 0.665), 1, accent), flat(rect(-0.455, 0.455, side * 0.665 - 0.008, side * 0.665 + 0.008), 1, accent)]),
    flat(rect(-0.4, 0.4, -0.6, -0.37), 2, accent, shade(accent, 0.8)),
    flat(rect(-0.32, 0.12, -0.46, -0.425), 3, 0xf6ecd2),
    flat(rect(-0.32, 0, -0.55, -0.52), 3, 0xf6ecd2),
    layer(arch(0.27, -0.42, 0.13, 0.13, low ? 8 : 16), 3, 0xffd24a, 0xe09a1e, [0.27, -0.42]),
  ];
  return [
    ...art.map((piece) => tinge(plain(piece), () => power).scale(width, width, 1).translate(x, y, z)),
    ...dish(kind, x, y + 0.12 * width, z + 3 * LAYER, 0.62 * width, 1.1 * power, low),
  ];
}

/** 漆在鐵板上的商標：三條彩帶拖著一支酸黃瓜火箭往右上飛。朝 +Z、寬 5 ft，中心在原點；這是油漆的顏色，不是亮度。 */
export function badge(low: boolean): BufferGeometry[] {
  const oval = (y: number, rx: number, ry: number, steps: number): Spot[] => arch(0, y, rx, ry, low ? 9 : steps);
  // 火箭先直的畫好，再往右倒。
  const rocket = [
    flat([[-0.21, -0.86], [0.21, -0.86], [0.12, -1.24], [0, -1.62], [-0.12, -1.24]], 1, 0xe58a1f),
    flat([[-0.1, -0.86], [0.1, -0.86], [0, -1.3]], 2, 0xf3cf5a),
    flat([[0.3, -0.1], [0.26, -0.78], [0.72, -1.18], [0.7, -0.8]], 1, RED),
    flat([[-0.3, -0.1], [-0.7, -0.8], [-0.72, -1.18], [-0.26, -0.78]], 1, RED),
    flat(oval(0.1, 0.42, 1.02, 24), 2, 0x4f8d33),
    ...(low ? [] : [-0.18, 0.06]).map((x) => flat([[x, -0.6], [x + 0.07, -0.6], [x + 0.09, 0.2], [x + 0.05, 0.85], [x + 0.01, 0.2]], 3, 0x86b552)),
    flat(oval(0.34, 0.2, 0.2, 16), 4, 0xd8d2bd),
    flat(oval(0.34, 0.14, 0.14, 16), 5, 0x2f5f6b),
  ].map((piece) => piece.rotateZ(-1.02).translate(1.45, 0.48, LAYER));
  const bands = [RED, 0xe0a63a, 0x5fa58a].map((color, index) => {
    const [end, from, to] = [0.62 - index * 0.12, index * 0.26 - 1.48, index * 0.22 - 0.28];
    return flat([[-2.55, from], [end, to], [end, to + 0.17], [-2.55, from + 0.2]], 1, color);
  });
  return [...bands, ...rocket];
}
