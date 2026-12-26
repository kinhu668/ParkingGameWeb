// 2-3 彩色排屋（bayHomes.ts）的雕花、瓦與小東西：魚鱗瓦、筒瓦、旭日雕板、花綵、花箱、盆栽、壁燈、門牌、電表、煙囪。
// 單位是英尺；座標見 bayHouseKit.ts。
import { Vector3 } from 'three';
import { turned } from './alleyKit';
import { plant } from './backyards';
import { arc, facet, gableRoof, loft, moved, pairs, pediment, ribbon, solid, strip, type House } from './bayHouseKit';
import { bracket, circle, relief } from './northKit';
import { bar, block, only, polygons, shade } from './partShapes';
import { bicycle, post, quad, rail, slab, spread, thin, wallLantern, type Spot } from './plazaStores';
import { addressPlate, downspout, electricalBox, hoseBib, panel, pottedShrub, roofVent, skylight, tube, type Opening } from './storefrontKit';
import { houseNumber } from './signLetters';

// ── 瓦與雕花 ─────────────────────────────────────────────────────────────

/** 一排一排錯開的魚鱗瓦（牆面在 z）；span 是每個高度的左右兩端。low 一排就是一條。 */
export function fishScales({ parts, detail, rng }: House, [y0, y1]: Spot, span: (y: number) => Spot, z: number, colors: readonly [number, number]): void {
  const [tall, wide] = detail === 'low' ? [1, 0] : [0.55, 0.66];
  const rows = Math.max(1, Math.round((y1 - y0) / tall));
  const [faces, tones]: [Vector3[][], number[]] = [[], []];
  for (const [row, [low, high]] of pairs(spread(y0, y1, rows)).entries()) {
    const [[l0, r0], [l1, r1]] = [span(low), span(high)];
    const color = colors[row % 2] ?? colors[0];
    faces.push([new Vector3(l0, low, z), new Vector3(r0, low, z), new Vector3(r1, high, z), new Vector3(l1, high, z)]);
    tones.push(shade(color, wide === 0 ? (row % 2 === 0 ? 1 : 0.86) : 0.5));
    for (let x = l0 - ((row % 2) * wide) / 2; wide > 0 && x < r0; x += wide) {
      const [a, b] = [Math.max(x, l0), Math.min(x + wide, r0)];
      const [ta, tb] = [Math.max(a, l1), Math.min(b, r1)];
      if (b - a > 0.15 && tb - ta > 0.05) {
        const [nose, cut] = [(b - a) * 0.28, (high - low) * 0.42];
        faces.push([
          new Vector3(a + nose, low, z + 0.1), new Vector3(b - nose, low, z + 0.1), new Vector3(b - 0.02, low + cut, z + 0.08),
          new Vector3(tb - 0.02, high, z + 0.02), new Vector3(ta + 0.02, high, z + 0.02), new Vector3(a + 0.02, low + cut, z + 0.08),
        ]);
        tones.push(shade(color, 0.92 + 0.14 * rng()));
      }
    }
  }
  parts.trim.push(polygons(faces, tones));
}

/** 西班牙筒瓦：一直排一直排半圓的瓦，從後上方（z、y）鋪到前下方。 */
export function clayTiles({ parts, detail, rng }: House, [x0, x1]: Spot, [backZ, backY]: Spot, [frontZ, frontY]: Spot): void {
  const colors = [0xb9714f, 0xc58260, 0xa9634a, 0xcd9470, 0xb0694c];
  const columns = Math.round((x1 - x0) / 0.86);
  const [rows, sides] = detail === 'low' ? [1, 2] : [Math.max(2, Math.round(Math.hypot(backZ - frontZ, backY - frontY) / 1.25)), 4];
  const at = (x: number, t: number, lift: number): Vector3 => new Vector3(x, backY + (frontY - backY) * t + lift, backZ + (frontZ - backZ) * t);
  const [faces, tones]: [Vector3[][], number[]] = [[[at(x0, 1, 0), at(x1, 1, 0), at(x1, 0, 0), at(x0, 0, 0)]], [0x6d4030]];
  for (const [left, right] of pairs(spread(x0, x1, columns))) {
    for (const [high, low] of pairs(spread(0, 1, rows))) {
      const color = shade(colors[Math.floor(rng() * colors.length)] ?? 0xb9714f, 0.92 + 0.16 * rng());
      const rib = spread(Math.PI, 0, sides).map((angle): Spot => [(left + right) / 2 + Math.cos(angle) * 0.36, Math.sin(angle) * 0.34]);
      for (const [[ax, ay], [bx, by]] of pairs(rib)) {
        faces.push([at(ax, low, ay + 0.07), at(bx, low, by + 0.07), at(bx, high, by), at(ax, high, ay)]);
        tones.push(color);
      }
      if (low === 1) {
        faces.push(rib.map(([x, y]) => at(x, 1, y + 0.07)).reverse());
        tones.push(0x3a241c);
      }
    }
  }
  parts.trim.push(polygons(faces, tones));
}

/** 半木構造的木條：貼在牆面 z 上，一根一根從一點到一點，wide 寬。 */
export function timbers({ parts, detail }: House, lines: readonly (readonly [from: Spot, to: Spot])[], z: number, wide: number, color: number): void {
  const faces = lines.flatMap(([[ax, ay], [bx, by]]) => {
    const half = wide / 2 / Math.hypot(bx - ax, by - ay);
    const at = (x: number, y: number, side: 1 | -1, out: number): Vector3 => new Vector3(x + (ay - by) * half * side, y + (bx - ax) * half * side, z + out);
    const edge = (side: 1 | -1, out: number): Vector3[] => [at(ax, ay, side, out), at(bx, by, side, out)];
    const front = [...edge(-1, 0.12), ...edge(1, 0.12).reverse()];
    return detail === 'low' ? [front] : [front, [...edge(-1, 0), ...edge(-1, 0.12).reverse()], [...edge(1, 0).reverse(), ...edge(1, 0.12)]];
  });
  parts.trim.push(polygons(faces, color));
}

/** 旭日雕板：一道道往外散的稜，中心在 (x, y)，左右 reach、往上 rise。 */
export function sunburst({ parts, detail }: House, [x, y]: Spot, [reach, rise]: Spot, z: number, colors: readonly [number, number]): void {
  const rays = detail === 'low' ? 7 : 11;
  const at = (angle: number, out: number): Vector3 => new Vector3(x + Math.cos(angle) * reach, y + Math.sin(angle) * rise, z + out);
  const center = new Vector3(x, y, z + 0.05);
  const fan = pairs(spread(0, Math.PI, rays * 2));
  parts.trim.push(
    polygons(fan.map(([from, to], index) => [center, at(from, index % 2 === 0 ? 0 : 0.2), at(to, index % 2 === 0 ? 0.2 : 0)]), fan.map((_, index) => colors[Math.floor(index / 2) % 2] ?? colors[0])),
    relief(circle(0.42, 8), [x, y + 0.1], z + 0.04, 0.22, colors[1]),
  );
}

/** 花綵：兩端掛著、中間垂下來的一條花葉，兩頭各一朵。low 不做。 */
export function swag({ parts, detail }: House, x0: number, x1: number, y: number, drop: number, z: number, color: number): void {
  if (detail === 'low') {
    return;
  }
  const at = (t: number, side: number): Vector3 => {
    const thick = side * (0.08 + 0.2 * Math.sin(Math.PI * t));
    return new Vector3(x0 + (x1 - x0) * t, y - drop * 4 * t * (1 - t) + thick, z + (side === 0 ? 0.2 : 0));
  };
  parts.trim.push(
    polygons(pairs(spread(0, 1, 7)).flatMap(([a, b]) => [[at(a, -1), at(b, -1), at(b, 0), at(a, 0)], [at(a, 0), at(b, 0), at(b, 1), at(a, 1)]]), color),
    ...[x0, x1].map((x) => relief(circle(0.24, 7), [x, y], z, 0.2, color)),
  );
}

/** 一格一格的欄杆柱：上下兩道橫料，中間一根一根車出來的短柱。 */
export function balustrade({ parts, detail }: House, x0: number, x1: number, y: number, z: number, tall: number, color: number): void {
  const count = Math.round((x1 - x0) / (detail === 'low' ? 1.2 : 0.62));
  parts.trim.push(
    slab(x0, x1, y + tall - 0.24, y + tall, z - 0.24, z + 0.24, color),
    thin(detail, rail, x0, x1, y, y + 0.22, z - 0.2, z + 0.2, color),
    ...spread(x0, x1, count).slice(1, -1).map((x) =>
      detail === 'low'
        ? only(block(x - 0.13, x + 0.13, y + 0.2, y + tall - 0.2, z - 0.1, z + 0.1, color), 'front', 'left')
        : tube(0.07, 0.15, tall - 0.44, x, y + 0.22, z, color, 5),
    ),
  );
}

/** 古典的圓柱：方的柱腳、微微收的柱身、柱頭與柱頂板。 */
export function column({ parts, detail }: House, x: number, z: number, y0: number, y1: number, radius: number, color: number): void {
  const [foot, tall, wide] = [radius * 0.7, y1 - y0, radius * 1.4];
  parts.trim.push(
    slab(x - wide, x + wide, y0, y0 + foot, z - wide, z + wide, color),
    slab(x - wide, x + wide, y1 - foot * 0.6, y1, z - wide, z + wide, color),
    detail === 'low'
      ? tube(radius * 0.84, radius, tall - foot, x, y0 + foot, z, color, 7)
      : turned([[radius * 1.28, foot], [radius * 1.28, foot + 0.12], [radius, foot + 0.24], [radius, tall * 0.36], [radius * 0.84, tall - foot * 0.6 - 0.62], [radius, tall - foot * 0.6 - 0.54], [radius * 0.86, tall - foot * 0.6 - 0.42], [radius * 1.3, tall - foot * 0.6]], x, y0, z, color, 12),
  );
}

/** 維多利亞式的細柱：上下兩截是方的，中間車出一節一節的圓。 */
export function turnedPost({ parts, detail }: House, x: number, z: number, y0: number, y1: number, color: number): void {
  const [half, low, high] = [0.24, y0 + 2.4, y1 - 1.6];
  if (detail === 'low') {
    parts.trim.push(post(x - 0.19, x + 0.19, y0, y1, z - 0.19, z + 0.19, color));
    return;
  }
  parts.trim.push(
    slab(x - half, x + half, y0, low, z - half, z + half, color),
    slab(x - half, x + half, high, y1, z - half, z + half, color),
    turned([[0.12, low], [0.24, low + 0.14], [0.12, low + 0.3], [0.2, low + 0.7], [0.21, (low + high) / 2], [0.14, high - 0.4], [0.24, high - 0.2], [0.14, high]], x, 0, z, color, 8),
  );
}

/** 轉角的雕花托板：一邊靠著柱子或牆角 x、往 side 那一邊伸出去 reach，底下挖成圓弧。 */
export function spandrel({ parts, detail }: House, x: number, side: 1 | -1, y: number, reach: number, z: number, color: number): void {
  const low = spread(0, 1, detail === 'low' ? 3 : 6).map((t): Spot => [x + side * reach * (1 - t), y - 0.25 - reach * (1 - Math.sqrt(1 - t * t))]);
  const curve = side > 0 ? low.reverse() : low;
  parts.trim.push(strip(curve, curve.map(([at]): Spot => [at, y]), z, color));
}

interface Hood {
  /** 雨遮的左右、底、往外凸多少、中間高起來多少。 */
  readonly x0: number;
  readonly x1: number;
  readonly y: number;
  readonly out: number;
  readonly rise: number;
  readonly trim: number;
  readonly fill: number;
  /** 兩面斜的鋪瓦；不給就是一片弧形的鐵皮頂。 */
  readonly tiles?: readonly [number, number];
}

/** 門口上面的雨遮：兩個托座、一塊平板，上面是三角的或弧形的楣。 */
export function hood(house: House, { x0, x1, y, out, rise, trim, fill, tiles }: Hood): void {
  const { parts, detail } = house;
  const eave = y + 0.42;
  const [left, right, front] = [x0 - 0.2, x1 + 0.2, out + 0.25];
  solid(house, [left, right], front, [y, eave + rise]);
  parts.trim.push(slab(x0, x1, y, eave, 0, out, trim));
  if (tiles === undefined) {
    const curve = arc(left, right, eave + 0.2, rise, detail === 'low' ? 5 : 10);
    const inner = arc(left + 0.5, right - 0.5, eave + 0.2, rise - 0.35, detail === 'low' ? 5 : 10);
    parts.trim.push(slab(left, right, eave - 0.05, eave + 0.2, 0, front, trim), strip(inner.map(([x]): Spot => [x, eave + 0.18]), inner, front - 0.3, fill), strip(inner, curve, front, trim), ribbon([...inner].reverse(), front - 0.3, front, shade(trim, 0.8)));
    parts.metal.push(ribbon(curve, 0, front, 0x8f9391));
  } else {
    pediment(parts, [left, right], eave, rise, front, 0.26, trim, fill);
    gableRoof(house, { span: [left, right], depth: [0, front], eave: eave + 0.04, ridge: eave + rise + 0.04, tiles, under: trim });
  }
  const side: readonly Spot[] = detail === 'low' ? [[0.2, y - 2], [out * 0.8, y]] : [[0.2, y - 2.3], [0.3, y - 1.9], [0.36, y - 1.2], [out * 0.42, y - 0.62], [out * 0.8, y - 0.3], [out * 0.86, y]];
  parts.trim.push(...[x0 + 0.1, x1 - 0.5].map((x) => bracket(x, x + 0.4, 0, side, trim)));
}

// ── 掛在牆上的 ───────────────────────────────────────────────────────────

/** 花箱：木箱、兩個托架，一排開著花的植物。 */
export function flowerBox(house: House, [x0, x1]: Spot, y: number, z: number, box: number, flower: number): void {
  const { parts, detail, rng } = house;
  parts.trim.push(slab(x0, x1, y, y + 0.62, z, z + 0.8, box), ...[x0 + 0.3, x1 - 0.5].map((x) => thin(detail, slab, x, x + 0.2, y - 0.45, y, z, z + 0.5, shade(box, 0.85))));
  const count = Math.max(2, Math.round((x1 - x0) / 0.95));
  for (const [index, [a, b]] of pairs(spread(x0, x1, count)).entries()) {
    plant(parts, { at: [(a + b) / 2, y + 0.86, z + 0.46], reach: [0.66, 0.5 + 0.22 * rng(), 0.52], leaf: index % 2 === 0 ? 0x55703a : 0x66803a, flower }, detail, rng);
  }
}

/** 窗兩旁的百葉窗板；low 只有一片板。 */
export function shutters({ parts, detail }: House, [x0, x1, y0, y1]: Opening, wide: number, color: number): void {
  for (const x of [x0 - 0.42 - wide, x1 + 0.42]) {
    parts.trim.push(thin(detail, slab, x, x + wide, y0, y1, 0.08, 0.2, color));
    if (detail === 'high') {
      const middle = (y0 + y1) / 2;
      const slats = [[y0 + 0.22, middle - 0.1], [middle + 0.1, y1 - 0.22]].flatMap(([a = 0, b = 0]) => spread(a, b, Math.round((b - a) / 0.26)).slice(0, -1));
      parts.trim.push(polygons(slats.map((y) => quad(x + 0.16, x + wide - 0.16, y, y + 0.13, 0.21)), shade(color, 0.7)));
    }
  }
}

/** 壁燈（店面的那一種）。 */
export const lantern = ({ parts, lampsLit, detail }: House, x: number, y: number, z: number): void => wallLantern(parts, x, y, z, lampsLit, detail);

/** 門牌；low 只有一塊牌子與幾道刻痕。 */
export function numbers({ parts, detail }: House, value: number, x: number, y: number, z: number): void {
  if (detail === 'low') {
    addressPlate(parts, x, y - 0.27, z);
    return;
  }
  parts.matte.push(...houseNumber(value, 0, 0, -0.1).map((piece) => piece.scale(0.62, 0.62, 0.62).rotateY(Math.PI).translate(x, y, z)));
}

/** 電表與瓦斯表、它們的管子、牆上的水龍頭：跟著門口的人行道。 */
export function meters(house: House, x: number, count: number, z = 0): void {
  moved(house, [0, house.ground(x), 0], (parts) => {
    for (let index = 0; index < count; index += 1) {
      electricalBox(parts, x + index * 1.35, 3.6, z + 0.02, 8.2);
      parts.metal.push(tube(0.3, 0.3, 0.3, x + index * 1.35, 0, 0, 0xbfc3c1, 10).rotateX(Math.PI / 2).translate(0, 4.9, z + 0.44));
    }
    hoseBib(parts, x + count * 1.35 + 0.4, z);
  });
}

/** 地下室的小窗：鐵柵後面的暗玻璃。 */
export function cellarWindow({ parts, detail }: House, [x0, x1, y0, y1]: Opening, trim: number): void {
  parts.trim.push(...[[x0 - 0.22, x1 + 0.22, y1, y1 + 0.24], [x0 - 0.22, x1 + 0.22, y0 - 0.24, y0], [x0 - 0.22, x0, y0, y1], [x1, x1 + 0.22, y0, y1]].map(([a = 0, b = 0, c = 0, d = 0]) => slab(a, b, c, d, 0, 0.16, trim)));
  parts.enamel.push(panel(x0, x1, y0, y1, 0.03, 0x23292c));
  parts.metal.push(...spread(x0, x1, detail === 'low' ? 4 : 7).slice(1, -1).map((x) => post(x - 0.035, x + 0.035, y0, y1, 0.05, 0.13, 0x2b2d2e)));
}

// ── 放在門口的 ───────────────────────────────────────────────────────────

/** 盆栽；y 不給就站在斜的人行道上。 */
export function pot(house: House, x: number, z: number, radius: number, color: number, leaf: number, y = house.ground(x)): void {
  moved(house, [0, y, 0], (parts) => pottedShrub(parts, x, z, radius, color, leaf, house.detail, Math.round(x * 53 + radius * 977)));
}

/** 靠牆的腳踏車：跟著坡度斜。 */
export function parkedBike(house: House, x: number): void {
  const slope = Math.atan(house.ground(1) - house.ground(0));
  moved(house, [x, house.ground(x), -0.75], (parts) => {
    bicycle(parts, 0, house.detail);
    Object.values(parts).flat().forEach((piece) => piece.rotateZ(slope));
  });
}

/** 踏腳墊。 */
export const doormat = ({ parts }: House, x: number, y: number, z: number, color: number): void => {
  parts.matte.push(only(block(x - 0.95, x + 0.95, y, y + 0.06, z - 0.55, z + 0.55, color), 'up', 'front'));
};

// ── 屋頂上的 ─────────────────────────────────────────────────────────────

/** 磚煙囪與兩根陶管。 */
export function chimney({ parts }: House, x: number, z: number, deck: number, tall: number): void {
  const sides = ['front', 'back', 'left', 'right'] as const;
  parts.brick.push(only(block(x - 1.2, x + 1.2, deck, deck + tall, z - 0.9, z + 0.9, 0xa8745c), ...sides), only(block(x - 1.36, x + 1.36, deck + tall - 0.7, deck + tall - 0.2, z - 1.06, z + 1.06, 0xb07c62), ...sides, 'up', 'down'));
  parts.stone.push(only(block(x - 1.3, x + 1.3, deck + tall, deck + tall + 0.2, z - 1, z + 1, 0xa39d90), ...sides, 'up'));
  parts.matte.push(...[-0.55, 0.55].map((dx) => tube(0.3, 0.36, 0.9, x + dx, deck + tall + 0.2, z, 0xb06f50, 7)));
}

/** 平屋頂上常見的：天窗、通風管、煙囪。 */
export function roofThings(house: House, deck: number): void {
  const { parts, wide, detail, rng } = house;
  skylight(parts, wide * (0.3 + 0.4 * rng()), deck, -18 - 8 * rng());
  for (const [x, z] of [[0.2, -9], [0.75, -13], [0.35, -33], [0.8, -36]] as const) {
    roofVent(parts, wide * x, deck, z - 3 * rng(), 0.28 + 0.12 * rng(), detail);
  }
  chimney(house, rng() < 0.5 ? 2.2 : wide - 2.2, -12 - 16 * rng(), deck, 4.6);
}

/** 托著屋簷的木撐架：伸出去的梁、貼牆的短柱與斜撐；y 是屋簷底。 */
export function kneeBrace({ parts, detail }: House, x: number, y: number, out: number, color: number): void {
  parts.trim.push(
    slab(x - 0.22, x + 0.22, y - 0.5, y, 0, out, color),
    thin(detail, slab, x - 0.2, x + 0.2, y - 2.9, y - 0.5, 0, 0.3, color),
    only(bar([x, y - 2.6, 0.2], [x, y - 0.5, out - 0.5], 0.3, color), 'left', 'right', 'up', 'down'),
  );
}

/** 牆角一長一短交錯的隅石；side 是往哪一邊長（1 往右、−1 往左）。 */
export function quoins({ parts, detail }: House, x: number, side: 1 | -1, y0: number, y1: number, color: number): void {
  for (const [index, [low, high]] of pairs(spread(y0, y1, Math.round((y1 - y0) / (detail === 'low' ? 1.8 : 0.95)))).entries()) {
    const end = x + side * (index % 2 === 0 ? 1.5 : 0.95);
    parts.trim.push(thin(detail, slab, Math.min(x, end), Math.max(x, end), low + 0.03, high - 0.03, 0, 0.16, color));
  }
}

/** 圓塔的尖頂：一圈一圈深淺相間的瓦，簷邊稍微往外翹；r 是簷邊的半徑。 */
export function coneRoof(house: House, [x, z]: Spot, r: number, y: number, tall: number, [dark, light]: Spot, trim: number): void {
  const low = house.detail === 'low';
  const ring = (radius: number): Spot[] => spread(Math.PI, -Math.PI, low ? 10 : 16).map((angle): Spot => [x + Math.cos(angle) * radius, z + Math.sin(angle) * radius]);
  const steps = spread(0, 1, low ? 4 : 14);
  house.parts.gravel.push(loft(steps.map((t) => [ring(Math.max(0.12, r * (1 - t) * (1 - 0.32 * Math.sin(Math.PI * t)))), y + tall * t]), steps.slice(1).map((_, index) => ([1, 4, 5, 9].includes(index) ? light : dark))));
  finial(house, x, y + tall - 0.1, z, 2.6, trim);
}

/** 山牆的斜簷板：外面一道、裡面一道，尖上一根收頭。 */
export function bargeBoard({ parts, detail }: House, [x0, y0]: Spot, [x1, y1]: Spot, z: number, wide: number, color: number): void {
  const at = (x: number, y: number, out: number): Vector3 => new Vector3(x, y, z + out);
  const drop = wide / Math.cos(Math.atan2(Math.abs(y1 - y0), Math.abs(x1 - x0)));
  parts.trim.push(polygons([[at(x0, y0 - drop, 0), at(x1, y1 - drop, 0), at(x1, y1, 0), at(x0, y0, 0)]], color));
  if (detail === 'high') {
    parts.trim.push(
      polygons([[at(x0, y0 - drop, -0.3), at(x1, y1 - drop, -0.3), at(x1, y1 - drop, 0), at(x0, y0 - drop, 0)]], shade(color, 0.8)),
      polygons([[at(x0, y0 - drop * 0.3, 0.12), at(x1, y1 - drop * 0.3, 0.12), at(x1, y1, 0.12), at(x0, y0, 0.12)]], shade(color, 1.05)),
      polygons([[at(x0, y0 - drop * 0.3, 0), at(x1, y1 - drop * 0.3, 0), at(x1, y1 - drop * 0.3, 0.12), at(x0, y0 - drop * 0.3, 0.12)]], shade(color, 0.7)),
    );
  }
}

/** 車出來的尖頂。 */
export function finial({ parts }: House, x: number, y: number, z: number, tall: number, color: number): void {
  parts.trim.push(tube(0.1, 0.2, tall * 0.4, x, y, z, color, 6), tube(0.24, 0.1, tall * 0.14, x, y + tall * 0.4, z, color, 6), tube(0.02, 0.24, tall * 0.46, x, y + tall * 0.54, z, color, 6));
}

/** 落水管：從簷口下到門口的人行道。漆過的，用木作的材質，沒有鏽點。 */
export function spout(house: House, x: number, top: number, color: number): void {
  const y = house.ground(x);
  moved(house, [0, y, 0], (parts) => downspout({ ...parts, metal: parts.trim }, x, 0.05, top - y, color, house.detail));
}

/** 一段鐵欄杆的小陽台：托著它的底板、三面的欄杆。 */
export function ironBalcony(house: House, x0: number, x1: number, y: number, out: number, color: number): void {
  const { parts, detail } = house;
  solid(house, [x0, x1], out, [y - 0.3, y + 3]);
  parts.stone.push(slab(x0, x1, y - 0.3, y, 0, out, 0xbab3a4));
  for (const [from, to] of pairs<Spot>([[x0 + 0.1, 0], [x0 + 0.1, out - 0.1], [x1 - 0.1, out - 0.1], [x1 - 0.1, 0]])) {
    facet(house, from, to, (side) => {
      const count = Math.max(2, Math.round(side.wide / (detail === 'low' ? 0.9 : 0.36)));
      side.parts.metal.push(
        slab(0, side.wide, y + 2.9, y + 3.02, -0.06, 0.06, color),
        thin(detail, rail, 0, side.wide, y + 0.25, y + 0.33, -0.04, 0.04, color),
        ...spread(0, side.wide, count).map((x) => post(x - 0.03, x + 0.03, y, y + 2.9, -0.03, 0.03, color)),
      );
    });
  }
}
