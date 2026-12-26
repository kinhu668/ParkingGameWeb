// 電影院的海報：九部虛構的電影，色塊拼成的平面圖案加上片名與一排看不清楚的演職員表。印在背光的膠片上，亮度就是顏色（inside）。
// 每張都畫成 10 單位寬、原點在底邊的中點，一層一層由後往前疊，超出畫面的裁掉；posterArt 再縮放成要的大小（英尺，朝 +Z，z = 0 起）。
import { BufferAttribute, BufferGeometry, CircleGeometry, Color, Matrix4, PlaneGeometry, RingGeometry, Shape, ShapeGeometry, Vector2, Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createRng } from '../core/rng';
import { plain, type Rgb } from './interiorKit';
import { tinted } from './lotProps';
import { lettering } from './signLetters';
import type { BuildingOptions } from './storefrontKit';
import { polygons } from './victorianHouse';

type Spot = readonly [x: number, y: number];
/** 同一層的圖案互不重疊；後面的層蓋在前面的上面。 */
type Layers = BufferGeometry[][];

interface Sheet {
  /** 幾單位高（寬是 10）。 */
  readonly height: number;
  readonly low: boolean;
  /** 片名拆成幾行。 */
  readonly words: readonly string[];
}

// ── 圖案 ─────────────────────────────────────────────────────────────────

const shape = (outline: readonly Spot[], color: number): BufferGeometry =>
  tinted(new ShapeGeometry(new Shape(outline.map(([x, y]) => new Vector2(x, y)))), color);

/** 矩形；給 above 就是由下往上的漸層。 */
function rect(x0: number, x1: number, y0: number, y1: number, color: number, above = color): BufferGeometry {
  const geometry = tinted(new PlaneGeometry(x1 - x0, y1 - y0).translate((x0 + x1) / 2, (y0 + y1) / 2, 0), color);
  const top = new Color(above);
  const colors = geometry.getAttribute('color');
  // PlaneGeometry 的前兩個頂點在上緣。
  colors.setXYZ(0, top.r, top.g, top.b);
  colors.setXYZ(1, top.r, top.g, top.b);
  return geometry;
}

/** 上下不一樣寬的一片光，[高度, 半寬]；亮度可以大於 1。 */
function taper([y0, half0]: Spot, [y1, half1]: Spot, below: Rgb, above: Rgb): BufferGeometry {
  const geometry = shape([[-half0, y0], [half0, y0], [half1, y1], [-half1, y1]], 0xffffff);
  const [positions, colors] = [geometry.getAttribute('position'), geometry.getAttribute('color')];
  for (let index = 0; index < colors.count; index += 1) {
    colors.setXYZ(index, ...(positions.getY(index) > (y0 + y1) / 2 ? above : below));
  }
  return geometry;
}

/** 一段一段的天空：[高度, 顏色] 由下往上。 */
const sky = (stops: readonly (readonly [number, number])[]): BufferGeometry[] =>
  stops.slice(1).map(([y, color], index) => {
    const [below, from] = stops[index] ?? [y, color];
    return rect(-5, 5, below, y, from, color);
  });

const degrees = (value: number): number => (value * Math.PI) / 180;
const round = (low: boolean, radius: number): number => Math.max(6, Math.round((low ? 7 : 14) + (low ? 3 : 12) * Math.max(0, radius - (low ? 0 : 0.6))));

const circle = (low: boolean, x: number, y: number, radius: number, color: number): BufferGeometry =>
  tinted(new CircleGeometry(radius, round(low, radius)).translate(x, y, 0), color);

const hoop = (low: boolean, x: number, y: number, inner: number, outer: number, color: number, from = 0, to = 360): BufferGeometry =>
  tinted(new RingGeometry(inner, outer, Math.max(3, Math.round((round(low, outer) * (to - from)) / 360)), 1, degrees(from), degrees(to - from)).translate(x, y, 0), color);

/** 從一點往四周放射的光芒。 */
const burst = (x: number, y: number, radius: number, count: number, color: number, turn = 0): BufferGeometry =>
  polygons(
    Array.from({ length: count }, (_, index) => {
      const at = (step: number): Vector3 => new Vector3(x + radius * Math.cos(turn + (step * Math.PI) / count), y + radius * Math.sin(turn + (step * Math.PI) / count), 0);
      return [new Vector3(x, y, 0), at(2 * index), at(2 * index + 1)];
    }),
    color,
  );

/** 一段一段接起來的粗線。 */
const strokes = (points: readonly Spot[], width: number, color: number): BufferGeometry =>
  polygons(
    points.slice(1).map(([x, y], index) => {
      const [fromX, fromY] = points[index] ?? [x, y];
      const [dx, dy] = [((x - fromX) * width) / 2 / Math.hypot(x - fromX, y - fromY), ((y - fromY) * width) / 2 / Math.hypot(x - fromX, y - fromY)];
      return [
        new Vector3(fromX - dx * 0.5 + dy, fromY - dy * 0.5 - dx, 0),
        new Vector3(x + dx * 0.5 + dy, y + dy * 0.5 - dx, 0),
        new Vector3(x + dx * 0.5 - dy, y + dy * 0.5 + dx, 0),
        new Vector3(fromX - dx * 0.5 - dy, fromY - dy * 0.5 + dx, 0),
      ];
    }),
    color,
  );

/** 一行字，最寬不超過 limit。 */
function line(text: string, x: number, y: number, height: number, color: number, low: boolean, limit = 9): BufferGeometry {
  const letters = lettering(text, { x: 0, y: 0, z: 0, height, depth: 0, color }, low ? 'low' : 'high');
  letters.computeBoundingBox();
  const wide = 2 * (letters.boundingBox?.max.x ?? 0);
  return letters.scale(Math.min(1, limit / wide), 1, 1).translate(x, y, 0);
}

/** 演職員表：兩三行細小的字，遠看是一格一格的線。 */
function credits(y: number, color: number, low: boolean, seed: number): BufferGeometry {
  const rng = createRng(seed);
  const bars: BufferGeometry[] = [];
  for (let row = 0; row < (low ? 2 : 3); row += 1) {
    const [half, high] = [3.9 - 0.7 * row, low ? 0.13 : 0.1];
    for (let x = -half; x < half; ) {
      const width = (low ? 0.9 : 0.25) + 0.7 * rng();
      const [base, right] = [y - row * (low ? 0.26 : 0.19), Math.min(x + width, half)];
      bars.push(rect(x, right, base, base + high, color));
      x = right + 0.1;
    }
  }
  return mergeGeometries(bars);
}

const moved = (geometry: BufferGeometry, x: number, y: number, size: number, turn = 0): BufferGeometry => geometry.scale(size, Math.abs(size), 1).rotateZ(turn).translate(x, y, 0);

/** 左右相反的圖形三角形會翻面：倒過來。 */
function mirrored(geometry: BufferGeometry): BufferGeometry {
  geometry.scale(-1, 1, 1);
  geometry.setIndex([...(geometry.getIndex()?.array ?? [])].reverse());
  const normals = geometry.getAttribute('normal');
  for (let index = 0; index < normals.count; index += 1) {
    normals.setXYZ(index, 0, 0, 1);
  }
  return geometry;
}

/** 幾組圖案疊在同樣的層數上。 */
const together = (...groups: readonly Layers[]): Layers =>
  Array.from({ length: Math.max(...groups.map((group) => group.length)) }, (_, index) => groups.flatMap((group) => group[index] ?? []));

// ── 角色 ─────────────────────────────────────────────────────────────────

/** 尾鰭大車的背面：4.6 寬、3.3 高。lit 是被光照到的那一側。 */
function finnedCar(low: boolean, lit: 1 | -1, body: number, glass: number, shine: number): Layers {
  const half: readonly Spot[] = [[1.95, 0.42], [2.2, 0.62], [2.32, 1.2], [2.27, 1.75], [2.32, 2.2], [2.24, 2.78], [2.05, 2.62], [1.86, 2.16], [1.45, 2.06], [1.28, 2.2], [1.06, 3.02], [0.82, 3.24]];
  const other = half.map(([x, y]): Spot => [-x, y]).reverse();
  const edge = (points: readonly Spot[], width: number): BufferGeometry => {
    const strip = [...points, ...[...points].reverse().map(([x, y]): Spot => [x - width, y])];
    const geometry = shape(strip, 0xffc04a);
    return lit > 0 ? geometry : mirrored(geometry);
  };
  return [
    [rect(-2, -1.3, 0, 0.6, 0x07060f), rect(1.3, 2, 0, 0.6, 0x07060f)],
    [shape([...half, ...other], body)],
    [
      shape([[-1.1, 2.2], [1.1, 2.2], [0.9, 2.98], [-0.9, 2.98]], glass),
      rect(-2.2, 2.2, 0.62, 0.94, 0x3b3560, 0xb9b2d6),
      strokes([[-1.7, 1.98], [-0.9, 1.4], [0.9, 1.4], [1.7, 1.98]], 0.05, 0x6a5a92),
      edge(half.slice(1, 6), 0.1),
      edge(half.slice(9, 12), 0.09),
    ],
    [
      ...[-1.93, 1.93].map((x) => circle(low, x, 1.86, 0.33, 0x6b0d12)),
      rect(-0.5, 0.5, 1.02, 1.32, 0xd8c79a),
      shape([[-0.62, 2.2], [-0.12, 2.2], [0.3, 2.98], [-0.1, 2.98]], shine),
      shape([[0.06, 2.2], [0.2, 2.2], [0.6, 2.98], [0.46, 2.98]], shine),
    ],
    [-1.93, 1.93].map((x) => circle(low, x, 1.86, 0.23, 0xff2a14)),
    [-1.93, 1.93].map((x) => circle(low, x, 1.9, 0.09, 0xffc7a0)),
  ];
}

/** 雙門跑車的側面，車頭朝右：10 長、2.9 高。 */
function coupe(low: boolean, body: number, glass: number, tire: number, hub: number): Layers {
  return [
    [
      shape(
        [[0.15, 0.62], [9.75, 0.62], [9.92, 1.02], [9.7, 1.46], [8.5, 1.8], [6.55, 2.0], [5.45, 2.7], [4.6, 2.86], [3.5, 2.8], [2.75, 2.62], [1.5, 2.06], [0.25, 2.12], [0, 1.5]],
        body,
      ),
    ],
    [
      shape([[3.05, 2.06], [4.35, 2.06], [4.35, 2.66], [3.65, 2.6]], glass),
      shape([[4.55, 2.06], [6.05, 2.06], [5.2, 2.6], [4.55, 2.68]], glass),
      circle(low, 2.05, 0.68, 0.72, tire),
      circle(low, 7.95, 0.68, 0.72, tire),
      rect(9.45, 9.8, 1.2, 1.42, 0xfff0b8),
      rect(0.05, 0.3, 1.55, 1.85, 0xff3a1c),
    ],
    [circle(low, 2.05, 0.68, 0.4, hub), circle(low, 7.95, 0.68, 0.4, hub)],
  ];
}

/** 購物車的側面剪影，把手在左邊：約 3.4 寬、3.4 高；籃子是一格一格的鐵絲。 */
function cart(low: boolean, color: number, eyes: boolean): Layers {
  const [rails, posts] = low ? [2, 4] : [4, 8];
  const wires: BufferGeometry[] = [];
  for (let rail = 0; rail <= rails; rail += 1) {
    const t = rail / rails;
    wires.push(strokes([[-0.95 + 0.25 * t * -1, 1.5 + 1.5 * t], [1.25 + 0.55 * t, 1.75 + 1.25 * t]], 0.1, color));
  }
  for (let post = 0; post <= posts; post += 1) {
    const t = post / posts;
    wires.push(strokes([[-0.95 + 2.2 * t, 1.5 + 0.25 * t], [-1.2 + 3 * t, 3]], 0.09, color));
  }
  return [
    [
      ...wires,
      strokes([[-1.9, 3.35], [-1.25, 3.1], [-0.75, 0.75], [1.35, 0.6]], 0.16, color),
      strokes([[1.2, 1.7], [0.2, 0.72]], 0.12, color),
      circle(low, -0.75, 0.32, 0.3, color),
      circle(low, 1.25, 0.32, 0.3, color),
    ],
    eyes ? [shape([[0.2, 2.25], [0.75, 2.05], [0.72, 2.38], [0.45, 2.55]], 0xff2210), shape([[1.62, 2.38], [1.6, 2.6], [1.3, 2.55], [1.08, 2.2]], 0xff2210)] : [],
  ];
}

const place = (layers: Layers, x: number, y: number, size: number, turn = 0): Layers => layers.map((layer) => layer.map((piece) => moved(piece, x, y, size, turn)));

/** 天際線：一棟一棟的樓與亮著的窗；中間矮下去，讓出後面的月亮。 */
function skyline(low: boolean, seed: number, base: number, tall: number, color: number, light: number): Layers {
  const rng = createRng(seed);
  const [towers, windows]: [BufferGeometry[], BufferGeometry[]] = [[], []];
  for (let x = -5.2; x < 5; ) {
    const width = 0.7 + 0.7 * rng();
    const height = tall * (0.45 + 0.55 * rng()) * (0.4 + 0.6 * Math.min(1, Math.abs(x + width / 2) / 2.8));
    towers.push(rect(x, x + width - 0.05, base, base + height, color));
    if (rng() < 0.4) {
      towers.push(rect(x + width * 0.3, x + width * 0.62, base + height, base + height + 0.22 + 0.3 * rng(), color));
    }
    const pitch = low ? 0.55 : 0.24;
    for (let y = base + 0.3; y < base + height - 0.15; y += pitch) {
      for (let at = x + 0.1; at < x + width - 0.2; at += pitch * 0.72) {
        if (rng() < 0.42) {
          windows.push(rect(at, at + pitch * 0.34, y, y + pitch * 0.42, light));
        }
      }
    }
    x += width;
  }
  return [towers, windows];
}

// ── 九部電影 ─────────────────────────────────────────────────────────────

/** 兩台巨大的尾鰭車中間，唯一的空車格被一盞路燈照得發亮；後面是滿月與城市，一台小車開著大燈慢慢靠過去。 */
function lastParkingSpot({ height, low, words }: Sheet): Layers {
  const [horizon, floor] = [5, 2.95];
  const [moon, lamp, car] = [height - 3.15, height - 1.3, floor - 0.2];
  const night = 0x1a0d30;
  const rng = createRng(0x57a2);
  const stars = Array.from({ length: low ? 8 : 26 }, (): BufferGeometry => {
    const [x, y, size] = [9.6 * rng() - 4.8, height - 0.2 - 1.9 * rng() ** 1.5, 0.03 + 0.03 * rng()];
    return shape([[x - size, y], [x, y - size], [x + size, y], [x, y + size]], 0xe3c9f0);
  });
  const [the, last] = [words[0] ?? '', words[1] ?? ''];
  return [
    [...sky([[horizon, 0xffa64a], [horizon + 1.3, 0xe8503f], [horizon + 3, 0x83266f], [height, 0x1d1247]]), rect(-5, 5, floor, horizon, 0x1b1136, 0x5a2455), rect(-5, 5, 0, floor, 0x0a0716, 0x1b1136)],
    stars,
    [circle(low, 0, moon, 2.55, 0x9c2f66)],
    [circle(low, 0, moon, 2.1, 0xf0784a)],
    [circle(low, -1.05, moon + 0.8, 0.42, 0xdc6242), circle(low, 1.2, moon + 0.65, 0.32, 0xdc6242), circle(low, 1.05, moon - 0.5, 0.46, 0xdc6242), circle(low, -1.45, moon - 0.2, 0.26, 0xdc6242)],
    ...skyline(low, 71, horizon, 3.3, 0x7a2560, 0xe0703f),
    ...skyline(low, 29, horizon, 2, 0x24123f, 0xffc45c),
    // 路燈照下來的光，外面一層比較暗。
    [taper([floor + 0.35, 2.1], [lamp, 0.36], [0.3, 0.075, 0.1], [0.95, 0.42, 0.12])],
    [taper([floor + 0.35, 1.3], [lamp, 0.24], [0.62, 0.2, 0.1], [1.35, 0.82, 0.3])],
    [rect(-0.05, 0.05, horizon - 0.35, lamp, night), shape([[-0.5, lamp], [0.5, lamp], [0.24, lamp + 0.3], [0.07, lamp + 0.36], [0.07, lamp + 0.56], [-0.07, lamp + 0.56], [-0.07, lamp + 0.36], [-0.24, lamp + 0.3]], night)],
    [taper([lamp - 0.09, 0.4], [lamp + 0.02, 0.44], [2.6, 2, 1], [2.6, 2, 1])],
    // 車格的線往地平線收；空著的那一格亮得像金子。
    [-3.4, 3.4].map((x) => strokes([[x * 1.55, floor - 0.65], [x * 0.38, horizon - 0.2]], 0.1, 0xb9a7c9)),
    [taper([floor - 0.2, 1.3], [horizon - 0.3, 0.52], [2, 1.1, 0.24], [1.5, 0.7, 0.14])],
    [taper([floor - 0.1, 1.05], [horizon - 0.38, 0.4], [2.5, 1.62, 0.5], [1.9, 1.05, 0.26])],
    ...together(place(finnedCar(low, 1, 0x1a1440, 0x4a2f78, 0x7d62b4), -3.72, floor - 0.35, 1.14), place(finnedCar(low, -1, 0x34102f, 0x6b2a5a, 0xa85a94), 3.72, floor - 0.35, 1.14)),
    // 小車：影子拖向我們，兩道大燈照進車格。
    [
      shape([[-0.42, car + 0.1], [-0.52, car - 0.14], [0.52, car - 0.14], [0.42, car + 0.1]], 0x3a1c22),
      ...[-1, 1].map((side) => taper([car + 0.5, 0.1], [car + 1.5, 0.3], [2.6, 2.3, 1.6], [2.2, 1.7, 0.8]).applyMatrix4(new Matrix4().makeShear(0, 0, side * 0.12, 0, 0, 0)).translate(side * 0.36 - side * 0.12 * (car + 0.5), 0, 0)),
    ],
    [shape([[-0.5, car + 0.08], [0.5, car + 0.08], [0.52, car + 0.42], [0.34, car + 0.5], [0.24, car + 0.78], [-0.24, car + 0.78], [-0.34, car + 0.5], [-0.52, car + 0.42]], 0xc92618)],
    [
      shape([[-0.25, car + 0.51], [0.25, car + 0.51], [0.18, car + 0.72], [-0.18, car + 0.72]], 0x3b1424),
      rect(-0.48, -0.3, car + 0.26, car + 0.38, 0xffd9b0),
      rect(0.3, 0.48, car + 0.26, car + 0.38, 0xffd9b0),
      rect(-0.16, 0.16, car + 0.14, car + 0.25, 0xe8d6a4),
    ],
    [
      line(the, 0, 1.98, 0.5, 0xffc65a, low),
      ...[-1, 1].map((side) => rect(side > 0 ? 1.75 : -4.2, side > 0 ? 4.2 : -1.75, 2.19, 2.25, 0xffc65a)),
      line(last, 0, 0.82, 1.02, 0xffeec4, low, 8.9),
      credits(0.54, 0x8f7fae, low, 5),
    ],
  ];
}

/** 滿月下的山坡，一群購物車翻過來，帶頭的那一台瞪著紅眼睛。 */
function shoppingCarts({ height, low, words }: Sheet): Layers {
  const ground: Spot[] = [[-5.2, 0], [5.2, 0], [5.2, 5.5], [3, 6.15], [0.6, 6.5], [-2, 6.25], [-5.2, 5.4]];
  const herd = [[-3.9, 5.5, 0.36], [-2.75, 5.9, 0.42], [3.2, 5.85, 0.42], [4.35, 5.5, 0.36]] as const;
  return [
    sky([[5, 0xa8b52c], [8, 0x4f7a2c], [height, 0x07140f]]),
    [circle(low, 0.2, 9.4, 3.5, 0x8fa83a)],
    [circle(low, 0.2, 9.4, 3.15, 0xf3f0b4)],
    [circle(low, -1.3, 10.6, 0.55, 0xd9d88c), circle(low, 1.5, 11, 0.36, 0xd9d88c), circle(low, 1.9, 8.6, 0.5, 0xd9d88c), circle(low, -1.9, 8.5, 0.32, 0xd9d88c)],
    [shape(ground, 0x040806)],
    ...together(place(cart(low, 0x040806, true), -0.1, 6.35, 1.28), ...herd.map(([x, y, size]) => place(cart(true, 0x040806, false), x, y, size))),
    [
      line(words[0] ?? '', 0, 4.72, 0.72, 0xe9ecaf, low),
      line(words[1] ?? '', 0, 2.9, 1.58, 0xe0240f, low, 8.8),
      line(words[2] ?? '', 0, 1.12, 1.58, 0xe0240f, low),
      ...([[-3.55, 2.9, 0.55], [-1.9, 2.9, 0.3], [0.62, 2.9, 0.7], [2.9, 2.9, 0.42], [-1.6, 1.12, 0.26], [1.75, 1.12, 0.2]] as const).map(([x, y, reach]) =>
        shape([[x - 0.12, y + 0.05], [x, y - reach], [x + 0.12, y + 0.05]], 0xe0240f),
      ),
      credits(0.72, 0x6d7f3e, low, 11),
    ],
  ];
}

/** 七〇年代的彩虹條紋迴轉往回走，中間是排檔的 R。 */
function reverseGear({ height, low, words }: Sheet): Layers {
  const middle = 7.7;
  const bands = [[3.95, 0x4d2113], [3.25, 0xbf2f18], [2.55, 0xe67f22], [1.85, 0xf2bd48]] as const;
  const [brown, paper] = [0x4d2113, 0xefe0bd];
  return [
    [rect(-5, 5, 0, height, paper)],
    ...bands.map(([radius, color]) => [
      hoop(low, 0, middle, radius - 0.7, radius, color, 180, 360),
      rect(radius - 0.7, radius, middle, height + 0.2, color),
      rect(-radius, 0.7 - radius, middle, middle + 1.6, color),
    ]),
    [shape([[-5, middle + 1.55], [-0.1, middle + 1.55], [-2.55, middle + 4.3]], brown)],
    [shape([[-4.1, middle + 1.95], [-1, middle + 1.95], [-2.55, middle + 3.7]], 0xbf2f18)],
    [line(words[0] ?? '', 0, 2.22, 1.62, brown, low, 8.9), line(words[1] ?? '', -1.55, 0.98, 1.05, 0xbf2f18, low), credits(0.72, 0xa98f6a, low, 17)],
    [circle(low, 0, middle + 0.05, 1.02, brown)],
    [circle(low, 0, middle + 0.05, 0.86, 0xd6321a)],
    [line((words[0] ?? 'R').slice(0, 1), 0, middle - 0.52, 1.15, 0xfff3d6, low)],
  ];
}

/** 剪紙風格：一台黃色小車卡在路中間，三支箭頭繞著它。 */
function threePointTurn({ height, low, words }: Sheet): Layers {
  const [black, cream] = [0x14110f, 0xf4e7c8];
  const arrow = (points: readonly Spot[], tip: readonly [Spot, Spot, Spot], color: number): BufferGeometry[] => [strokes(points, 0.62, color), shape(tip, color)];
  const bend = (x: number, y: number, radius: number, from: number, to: number): Spot[] =>
    Array.from({ length: low ? 6 : 14 }, (_, index) => {
      const angle = degrees(from + ((to - from) * index) / (low ? 5 : 13));
      return [x + radius * Math.cos(angle), y + radius * Math.sin(angle)];
    });
  return [
    [rect(-5, 5, 0, height, 0xd8431c)],
    [shape([[-5.2, 5.9], [5.2, 5.5], [5.2, 11.7], [-5.2, 12.3]], black)],
    [shape([[-5.2, 5.55], [5.2, 5.15], [5.2, 5.5], [-5.2, 5.9]], cream), shape([[-5.2, 12.3], [5.2, 11.7], [5.2, 12.05], [-5.2, 12.65]], cream)],
    [
      ...arrow(bend(-0.7, 11.3, 4.3, 262, 336), [[3.55, 10.6], [2.55, 9.2], [3.95, 9.1]], 0x2e9d95),
      ...arrow([[-2.7, 6.9], [-1.1, 9.4]], [[-3.35, 7.35], [-2.95, 6.1], [-1.95, 6.75]], cream),
      ...arrow([[1.6, 6.5], [4.2, 6.45]], [[1.8, 7.05], [0.7, 6.5], [1.8, 5.95]], 0x2e9d95),
    ],
    [moved(rect(-0.95, 0.95, -1.75, 1.75, 0xf5b81f), 0.55, 8.75, 1, -0.5)],
    [
      moved(rect(-0.72, 0.72, 0.05, 0.62, black), 0.55, 8.75, 1, -0.5),
      moved(rect(-0.72, 0.72, -1.22, -0.8, black), 0.55, 8.75, 1, -0.5),
      moved(rect(-0.85, -0.5, 1.58, 1.76, cream), 0.55, 8.75, 1, -0.5),
      moved(rect(0.5, 0.85, 1.58, 1.76, cream), 0.55, 8.75, 1, -0.5),
    ],
    [
      moved(line(words[0] ?? '', 0, 0, 1.25, cream, low), -1.25, 3.95, 1, 0.03),
      moved(line(words[1] ?? '', 0, 0, 1.25, black, low), 1.0, 2.5, 1, -0.03),
      moved(line(words[2] ?? '', 0, 0, 1.25, cream, low), -1.4, 1.1, 1, 0.02),
      credits(0.72, 0x7c2410, low, 23),
    ],
  ];
}

/** 公路上張開一張長滿牙齒的大嘴，一台車正栽進去。 */
function potholes({ height, low, words }: Sheet): Layers {
  const [mouthX, mouthY, wide, tall] = [0, 4.35, 3.9, 1.75];
  const rimAt = (angle: number, scale: number): Spot => [mouthX + wide * scale * Math.cos(angle), mouthY + tall * scale * Math.sin(angle)];
  const teeth = low ? 12 : 18;
  const oval = (scale: number, color: number): BufferGeometry => shape(Array.from({ length: low ? 14 : 30 }, (_, index) => rimAt((index * 2 * Math.PI) / (low ? 14 : 30), scale * (1 + 0.05 * Math.sin(index * 2.7)))), color);
  return [
    sky([[7.6, 0xf5c02f], [9.4, 0xf08a1e], [height, 0xc52b12]]),
    [burst(0, 7.6, 11, low ? 9 : 14, 0xf7d25a, 0.05)],
    [rect(-5, 5, 0, 7.6, 0x5a1a10, 0xa33a16)],
    [shape([[-7, 0], [7, 0], [0.55, 7.7], [-0.55, 7.7]], 0x1f1a24)],
    [shape([[-5.2, 7.6], [-3.2, 8.5], [-1.9, 7.9], [-0.55, 7.6]], 0x6d1f10), shape([[0.55, 7.6], [2.3, 8.2], [3.6, 7.8], [5.2, 8.7], [5.2, 7.6]], 0x6d1f10), shape([[-0.09, 6.3], [0.09, 6.3], [0.05, 7.4], [-0.05, 7.4]], 0xf5c02f)],
    [oval(1.13, 0x4a4252)],
    [oval(1, 0x09060a)],
    [oval(0.6, 0x8c0f10)],
    [
      ...Array.from({ length: teeth }, (_, index) => {
        const [a, b] = [index, index + 0.86].map((step) => (step * 2 * Math.PI) / teeth) as [number, number];
        return shape([rimAt(a, 0.99), rimAt(b, 0.99), rimAt((a + b) / 2, index % 2 === 0 ? 0.6 : 0.7)], 0xfbf3da);
      }),
      // 路面上的一對眼睛。
      shape([[-2.5, 6.35], [-0.95, 6.1], [-1.35, 6.75], [-2.2, 6.95]], 0xf6e24a),
      shape([[0.95, 6.1], [2.5, 6.35], [2.2, 6.95], [1.35, 6.75]], 0xf6e24a),
    ],
    [circle(low, -1.55, 6.5, 0.2, 0xb0120c), circle(low, 1.55, 6.5, 0.2, 0xb0120c)],
    ...place(coupe(low, 0x2c8f9c, 0x0e2a33, 0x0b0a0d, 0xd6d2c2), 2.05, 6.9, 0.4, -2.1),
    [line(words[0] ?? '', 0, height - 1.5, 0.82, 0x1f1a24, low), line(words[1] ?? '', 0, height - 3.5, 1.72, 0xfff3cf, low, 9), credits(0.72, 0xd59a4a, low, 31)],
  ];
}

/** 停車收費錶長出兩條腿，拔腿就跑。 */
function runningMeter({ height, low, words }: Sheet): Layers {
  const [navy, teal, red] = [0x14233a, 0x1f8f8d, 0xd22a18];
  const meter = (x: number, y: number, size: number, color: number): BufferGeometry[] => [
    moved(mergeGeometries([circle(low, 0, 2.2, 0.85, color), rect(-0.85, 0.85, 0.9, 2.2, color), rect(-0.14, 0.14, -1.6, 0.9, color)]), x, y, size),
  ];
  const speed = [[-4.7, -2.7, 9.9], [-4.3, -2.2, 9.1], [-4.8, -2.4, 8.2], [-4.4, -1.9, 7.3], [-4.7, -2.9, 6.5]] as const;
  const [x, y, tilt] = [0.55, 8.4, -0.2];
  return [
    [rect(-5, 5, 0, height, 0xf3bf32)],
    [rect(-5, 5, 5.3, 6.1, 0xd99a1e), ...[-3.6, -1.2, 1.4, 3.9].flatMap((at) => meter(at, 7.3, 0.7, 0xe2a727))],
    [shape([[-2.6, 5.5], [3.4, 5.5], [2.7, 5.8], [-1.8, 5.8]], 0xa86f12), ...speed.map(([a, b, at]) => rect(a, b, at, at + 0.14, 0xfff4d0))],
    // 手與腳。
    [
      strokes([[x - 0.35, y - 0.6], [x - 1.35, y - 1.35], [x - 2.35, y - 0.75]], 0.38, navy),
      strokes([[x + 0.2, y - 0.6], [x + 1.45, y - 1.25], [x + 1.2, y - 2.35]], 0.38, navy),
      strokes([[x - 0.95, y + 1.35], [x - 1.9, y + 0.6], [x - 1.5, y - 0.25]], 0.28, navy),
      strokes([[x + 1.3, y + 1.1], [x + 2.1, y + 0.35], [x + 2.75, y + 1.15]], 0.28, navy),
    ],
    [
      shape([[x - 2.75, y - 0.55], [x - 2.1, y - 0.95], [x - 1.95, y - 0.25], [x - 2.55, y + 0.35], [x - 2.9, y + 0.1]], red),
      shape([[x + 0.95, y - 2.75], [x + 2.15, y - 2.75], [x + 2.1, y - 2.4], [x + 1.45, y - 2.2], [x + 1, y - 2.2]], red),
      moved(mergeGeometries([circle(low, 0, 2.3, 1.55, navy), rect(-1.55, 1.55, -0.55, 2.3, navy), rect(-1.2, 1.2, -0.85, -0.55, navy)]), x, y, 1, tilt),
    ],
    [
      moved(mergeGeometries([circle(low, 0, 2.3, 1.36, teal), rect(-1.36, 1.36, -0.36, 2.3, teal)]), x, y, 1, tilt),
    ],
    [
      moved(mergeGeometries([hoop(low, 0, 2.2, 0, 1.08, 0xf8eed2, 0, 180), rect(-1.08, 1.08, 1.75, 2.2, 0xf8eed2)]), x, y, 1, tilt),
      moved(rect(-0.75, 0.75, 0.75, 1.3, navy), x, y, 1, tilt),
      moved(circle(low, 0, 0.12, 0.3, navy), x, y, 1, tilt),
    ],
    // 指針指到紅的那一頭。
    [
      moved(hoop(low, 0, 1.95, 0.72, 0.98, red, 20, 75), x, y, 1, tilt),
      moved(rect(-0.45, 0.45, 0.96, 1.08, 0xf3bf32), x, y, 1, tilt),
    ],
    [moved(strokes([[0, 1.95], [0.55, 2.75]], 0.13, navy), x, y, 1, tilt)],
    [line(words[0] ?? '', 0, 3.4, 1.22, navy, low, 8.2), line(words[1] ?? '', 0, 1.25, 1.72, red, low, 8.9), credits(0.72, 0x9a6c14, low, 41)],
  ];
}

/** 放射的光芒中間一個大方向盤，正中央是紅色的喇叭鈕。 */
function honk({ height, low, words }: Sheet): Layers {
  const [x, y, black] = [0, 5.35, 0x161216];
  return [
    [rect(-5, 5, 0, height, 0xf2dfae)],
    [burst(x, y, 13, low ? 12 : 18, 0xd4301a)],
    [circle(low, x, y, 4.15, 0xf2dfae)],
    [hoop(low, x, y, 3.2, 3.95, black)],
    [
      hoop(low, x, y, 3.5, 3.6, 0x6e6160),
      shape([[-3.35, y + 0.5], [-0.9, y + 0.75], [-0.9, y - 0.35], [-3.4, y - 0.15]], black),
      shape([[3.35, y + 0.5], [3.4, y - 0.15], [0.9, y - 0.35], [0.9, y + 0.75]], black),
      shape([[-0.45, y - 0.8], [0.45, y - 0.8], [0.36, y - 3.4], [-0.36, y - 3.4]], black),
    ],
    [circle(low, x, y, 1.5, black)],
    [circle(low, x, y, 1.25, 0xd4301a)],
    // 喇叭的圖案與聲波。
    [
      shape([[-0.82, y - 0.16], [-0.3, y - 0.12], [0.3, y - 0.48], [0.3, y + 0.48], [-0.3, y + 0.12], [-0.82, y + 0.16]], 0xfff3d2),
      hoop(low, 0.3, y, 0.42, 0.52, 0xfff3d2, -45, 45),
      hoop(low, 0.3, y, 0.62, 0.72, 0xfff3d2, -45, 45),
    ],
    [rect(-5, 5, height - 4.45, height, black), rect(-5, 5, 0, 1.12, black)],
    [line(words[0] ?? '', 0, height - 2.95, 2.3, 0xf8c22e, low, 8.9), line(words[1] ?? '', 0, height - 4.15, 0.95, 0xfff3d2, low, 8.9), credits(0.82, 0x8c7c64, low, 53)],
  ];
}

/** 天橋太低：貨車卡在黃黑斜紋的橫樑底下，火花四濺。 */
function lowClearance({ height, low, words }: Sheet): Layers {
  const [steel, dark, beam] = [0x2a2440, 0x120e1f, 8.7];
  const spark = (x: number, y: number, radius: number, color: number): BufferGeometry =>
    shape(Array.from({ length: 14 }, (_, index): Spot => {
      const reach = index % 2 === 0 ? radius * (index % 4 === 0 ? 1 : 0.72) : radius * 0.3;
      return [x + reach * Math.cos((index * Math.PI) / 7 + 0.2), y + reach * Math.sin((index * Math.PI) / 7 + 0.2)];
    }), color);
  return [
    [...sky([[3.4, 0xf58a2a], [7, 0xd6402e], [height, 0x4a1a4c]]), rect(-5, 5, 0, 3.4, dark)],
    [rect(-5, -3.7, 3.4, beam, steel), rect(3.7, 5, 3.4, beam, steel), shape([[-3, 3.4], [3, 3.4], [4.6, 0], [-4.6, 0]], 0x1f1930)],
    // 貨車：貨廂、車頭、擋風玻璃。
    [rect(-2.75, 2.75, 4.6, beam + 0.55, 0xe9dfc6), rect(-2.1, -1.4, 3.2, 3.9, 0x0b0910), rect(1.4, 2.1, 3.2, 3.9, 0x0b0910)],
    [rect(-2.3, 2.3, 3.7, 6.3, 0xb8261c)],
    [
      shape([[-1.95, 5.05], [1.95, 5.05], [1.7, 6.15], [-1.7, 6.15]], 0x2f5d74),
      rect(-1.2, 1.2, 4.2, 4.75, dark),
      rect(-2.4, 2.4, 3.65, 3.95, 0xcfc7b4),
      circle(low, -1.72, 4.45, 0.46, 0xf5b13c),
      circle(low, 1.72, 4.45, 0.46, 0xf5b13c),
    ],
    [circle(low, -1.72, 4.45, 0.32, 0xfff6d8), circle(low, 1.72, 4.45, 0.32, 0xfff6d8), shape([[-1.95, 5.05], [-1, 5.05], [-0.4, 6.15], [-1.2, 6.15]], 0x7fb0b8)],
    // 橫樑。
    [rect(-5, 5, beam, beam + 2.1, steel), rect(-5, 5, beam + 2.1, beam + 2.35, dark)],
    [
      rect(-5, 5, beam, beam + 0.85, 0xf4c01f),
      ...[-4.4, -3.3, -2.2, -1.1, 0, 1.1, 2.2, 3.3, 4.4].map((x) => circle(true, x, beam + 1.55, 0.13, 0x6a5f86)),
    ],
    Array.from({ length: 9 }, (_, index) => {
      const x = -5.4 + index * 1.25;
      return shape([[x, beam], [x + 0.6, beam], [x + 1.25, beam + 0.85], [x + 0.65, beam + 0.85]], dark);
    }),
    [[-2.7, 1.15], [2.75, 1.3], [0.4, 0.8]].map(([x = 0, size = 1]) => spark(x, beam - 0.05, size, 0xf7a21f)),
    [spark(-2.7, beam - 0.05, 0.62, 0xfff8d0), spark(2.75, beam - 0.05, 0.7, 0xfff8d0), spark(0.4, beam - 0.05, 0.42, 0xfff8d0)],
    [
      line(words[0] ?? '', 0, height - 1.75, 1.15, 0xf4c01f, low).scale(1.9, 1, 1),
      line(words[1] ?? '', 0, 1.2, 1.45, 0xfff0cc, low, 8.9),
      credits(0.76, 0x7d6a8c, low, 61),
    ],
  ];
}

/** 黑色跑車從禁止標誌裡衝出來。 */
function noStopping({ height, low, words }: Sheet): Layers {
  const [x, y, night] = [0, 8.85, 0x0f1c3f];
  return [
    [rect(-5, 5, 0, height, 0x17306a, 0x0b1534)],
    [burst(x, y, 12, low ? 9 : 14, 0x1f418a, 0.1)],
    [circle(low, x, y, 4.2, 0xfaf0d6)],
    [hoop(low, x, y, 3.25, 4.02, 0xd22417), moved(rect(-0.4, 0.4, -3.4, 3.4, 0xd22417), x, y, 1, 0.785)],
    [
      ...([[-5, -2.6, 8.4], [-5, -3.1, 7.9], [-5, -2.7, 7.35], [-5, -3.5, 8.95]] as const).map(([a, b, at]) => rect(a, b, at, at + 0.17, 0xf4b52a)),
      rect(-5, 5, 6.52, 6.62, 0xfaf0d6),
    ],
    ...place(coupe(low, night, 0xf4b52a, 0x05070f, 0xb8b4a6), -3.35, 6.55, 0.8),
    [line(words[0] ?? '', 0, 3.35, 1.45, 0xfaf0d6, low, 8.9), line(words[1] ?? '', 0, 1.2, 1.75, 0xf4b52a, low, 8.9), credits(0.74, 0x5b74ac, low, 67)],
  ];
}

// ── 印出來 ───────────────────────────────────────────────────────────────

/** 一部電影：片名每一行有幾個字，與怎麼畫。 */
interface Movie {
  readonly rows: readonly number[];
  readonly draw: (sheet: Sheet) => Layers;
}

/** 燈箱由西到東的順序。 */
export const MOVIES = {
  'LOW CLEARANCE': { rows: [1, 1], draw: lowClearance },
  'HONK IF YOU DARE': { rows: [1, 3], draw: honk },
  'NIGHT OF THE SHOPPING CARTS': { rows: [3, 1, 1], draw: shoppingCarts },
  'REVERSE GEAR': { rows: [1, 1], draw: reverseGear },
  'THE METER IS RUNNING': { rows: [2, 2], draw: runningMeter },
  'NO STOPPING ANY TIME': { rows: [2, 2], draw: noStopping },
  'THREE POINT TURN': { rows: [1, 1, 1], draw: threePointTurn },
  'ATTACK OF THE POTHOLES': { rows: [3, 1], draw: potholes },
  'THE LAST PARKING SPOT': { rows: [2, 2], draw: lastParkingSpot },
} as const satisfies Record<string, Movie>;
export type MovieTitle = keyof typeof MOVIES;

/** 裁掉左右與上下超出去的部分；頂點顏色跟著內插。 */
function cropped(geometry: BufferGeometry, height: number): BufferGeometry {
  const [positions, tones] = [geometry.getAttribute('position'), geometry.getAttribute('color')];
  const index = geometry.getIndex()?.array ?? [];
  type Vertex = readonly number[];
  const kept: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const limits = [[0, 1, 5], [0, -1, 5], [1, 1, height], [1, -1, 0]] as const;
  for (let corner = 0; corner < index.length; corner += 3) {
    let polygon: Vertex[] = [0, 1, 2].map((step) => {
      const at = index[corner + step] ?? 0;
      return [positions.getX(at), positions.getY(at), positions.getZ(at), tones.getX(at), tones.getY(at), tones.getZ(at)];
    });
    for (const [axis, sign, limit] of limits) {
      const beyond = (vertex: Vertex): number => (vertex[axis] ?? 0) * sign - limit;
      polygon = polygon.flatMap((from, step) => {
        const to = polygon[(step + 1) % polygon.length] ?? from;
        const [a, b] = [beyond(from), beyond(to)];
        const inside = a <= 0 ? [from] : [];
        return a <= 0 === b <= 0 ? inside : [...inside, from.map((value, channel) => value + (((to[channel] ?? 0) - value) * a) / (a - b))];
      });
    }
    const first = kept.length / 3;
    for (const [x = 0, y = 0, z = 0, r = 0, g = 0, b = 0] of polygon) {
      kept.push(x, y, z);
      colors.push(r, g, b);
    }
    for (let step = 1; step + 1 < polygon.length; step += 1) {
      indices.push(first, first + step, first + step + 1);
    }
  }
  const result = new BufferGeometry();
  result.setAttribute('position', new BufferAttribute(new Float32Array(kept), 3));
  result.setAttribute('normal', new BufferAttribute(new Float32Array(kept.map((_, at) => (at % 3 === 2 ? 1 : 0))), 3));
  result.setAttribute('uv', new BufferAttribute(new Float32Array((kept.length / 3) * 2), 2));
  result.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3));
  result.setIndex(indices);
  return result;
}

/** 層與層之間隔多遠（英尺）：夠分得出前後，又看不出厚度。 */
const LAYER_FT = 0.006;

/**
 * 一張海報：底邊的中點在原點、朝 +Z。
 * @param border 四周留的紙邊（英尺）；0 = 滿版
 */
export function posterArt(title: MovieTitle, width: number, height: number, border: number, power: number, { detail, lampsLit }: BuildingOptions): BufferGeometry {
  const { rows, draw } = MOVIES[title];
  const words = title.split(' ');
  const lines = rows.map((count, row) => words.slice(rows.slice(0, row).reduce((sum, before) => sum + before, 0)).slice(0, count).join(' '));
  const scale = (width - 2 * border) / 10;
  const tall = (height - 2 * border) / scale;
  const layers = draw({ height: tall, low: detail === 'low', words: lines });
  const art = cropped(mergeGeometries(layers.flatMap((layer, index) => layer.map((piece) => piece.translate(0, 0, ((index + 1) * LAYER_FT) / scale)))), tall)
    .scale(scale, scale, scale)
    .translate(0, border, 0);
  const paper = rect(-width / 2, width / 2, 0, height, 0xf1e6cc);
  const printed = plain(mergeGeometries([paper, art]));
  // 背光的燈管：中間亮、四周暗一點；白天沒亮。
  const [positions, colors] = [printed.getAttribute('position'), printed.getAttribute('color')];
  for (let index = 0; index < positions.count; index += 1) {
    const [u, v] = [(2 * positions.getX(index)) / width, (2 * positions.getY(index)) / height - 1];
    const tone = (lampsLit ? power : 0.5) * (1.06 - 0.16 * u * u - 0.16 * v * v);
    colors.setXYZ(index, colors.getX(index) * tone, colors.getY(index) * tone, colors.getZ(index) * tone);
  }
  return printed;
}
