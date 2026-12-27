// 3-1 停車場前面那條街（publicStreet.ts）每一棟共用的：上下拉的窗、彎的玻璃、一片一片的板、屋頂，與背光那一面的光。
// 都朝 +Z 做：牆面在 z = 0、x 往看的人的右手邊、y = 0 是人行道的頂面。單位是英尺。
import { Vector3, type BufferGeometry } from 'three';
import type { Rng } from '../core/rng';
import { plain } from './interiorKit';
import type { Shop } from './nightNorthKit';
import { archPoints, between } from './mainSouthKit';
import { roofing, rooftopUnit } from './northKit';
import { thinned } from './nightSouthKit';
import { block, only, polygons, shade, type BoxFace } from './partShapes';
import { quad, spread, type Spot } from './plazaStores';
import { louver, panel, roofVent, shell, stoneBase, wall, type Cover, type Opening, type Parts, type Shell } from './storefrontKit';
import { directionAt, meshOf } from './tubes';

/** 對街那一排往後多深。 */
export const DEPTH = 49.3;

// ── 牆 ───────────────────────────────────────────────────────────────────

/** 樓上有窗的牆。low 的牆是一整片、窗貼在牆上（inset），省下每個洞的側面與切出來的格子。 */
export const facade = ({ low }: Shop, face: Opening, color: number, holes: readonly Opening[], reveal: number): BufferGeometry => wall(face, 0, color, low ? [] : holes, reveal);

/** facade 上的窗離牆面多深；low 在牆的外面一點點。 */
export const inset = ({ low }: Shop, deep: number): number => (low ? -0.1 : deep);

/** 牆腳的石塊；low 是一整塊。 */
export const footing = ({ low, rng, options: { detail } }: Shop, [x0, x1, height]: readonly [number, number, number], back: number, out: number, color: number): BufferGeometry[] =>
  low ? [only(block(x0, x1, 0, height, back, out, color), 'front', 'left', 'right', 'up')] : stoneBase([x0, x1, height], back, out, color, detail, rng);

/** 牆上的百葉；low 是一片暗的加三條亮的。 */
export function grille({ parts, low, options: { detail } }: Shop, x: number, y: number, z: number, width: number, height: number, color: number): void {
  if (!low) {
    louver(parts, x, y, z, width, height, color, detail);
    return;
  }
  const [left, right, pitch] = [x - width / 2, x + width / 2, height / 3];
  parts.metal.push(polygons([quad(left, right, y, y + height, z + 0.06), ...[0, 1, 2].map((slat) => quad(left + 0.1, right - 0.1, y + (slat + 0.15) * pitch, y + (slat + 0.7) * pitch, z + 0.12))], [shade(color, 0.45), color, color, color]));
}

/** 貼在牆上的一圈拱：一塊一塊的顏色輪流；凸得多的（out 大於 0.15）從底下看得到內緣。low 只有正面。 */
export function ring({ low }: Shop, [x0, x1]: Spot, [spring, crown]: Spot, wide: number, out: number, colors: readonly number[], [fine, coarse]: Spot): BufferGeometry {
  const [steps, rise] = [low ? coarse : fine, crown - spring];
  const [inner, outer] = [archPoints([x0, x1], spring, rise, steps), archPoints([x0 - wide, x1 + wide], spring, rise + wide, steps)];
  /** 沿著一條弧，從 near 到 far 的一圈側面。 */
  const edge = (line: readonly Spot[], near: number, far: number): Vector3[][] =>
    line.slice(0, -1).map(([ax, ay], index) => {
      const [bx, by] = line[index + 1] ?? [ax, ay];
      return [new Vector3(ax, ay, near), new Vector3(bx, by, near), new Vector3(bx, by, far), new Vector3(ax, ay, far)];
    });
  const faces = [between(inner, outer, out), ...(low ? [] : [edge(outer, out, 0)]), ...(low || out < 0.15 ? [] : [edge(inner, 0, out)])];
  return polygons(faces.flat(), faces.flatMap((side) => side.map((_, index) => colors[index % colors.length] ?? 0)));
}

// ── 樓上的窗 ─────────────────────────────────────────────────────────────

/** 上下拉的窗：x0、x1、y0、y1 是牆上的洞。 */
interface Sash {
  readonly x0: number;
  readonly x1: number;
  readonly y0: number;
  readonly y1: number;
  readonly frame: number;
  /** 窗框的正面離牆面多深。 */
  readonly deep: number;
  /** 捲簾放下多少（0–1）。 */
  readonly blind: number;
  /** 兩旁的窗簾；不給就沒有掛。 */
  readonly curtain?: number;
  /** 下面那扇往上推開多少。 */
  readonly open?: number;
  /** 簾子與房間多亮：曬得到太陽的那一面亮一點。 */
  readonly tone?: number;
}

/** 一扇上下拉的窗：外框、上下兩扇（下面那扇靠裡面）、玻璃、捲簾與窗簾。後面的房間整棟共用（darkRooms）。 */
export function sashWindow({ parts, low }: Shop, { x0, x1, y0, y1, frame, deep, blind, curtain, open = 0, tone = 1 }: Sash): void {
  const z = -deep;
  const middle = (y0 + y1) / 2;
  const hem = y1 - (y1 - y0) * blind;
  const [cloth, dark] = [shade(0xb5a684, tone), shade(0x2b2823, tone)];
  if (low) {
    // 遠看只剩窗框與上下兩塊玻璃：窗框一整片，玻璃裡看得到的貼在前面。貼在牆上的窗後面再墊一片暗的，看起來像退進牆裡。
    const [edge, brow] = deep < 0 ? [0.14, 0.24] : [0, 0];
    const panes = ([[y0 + 0.24, middle - 0.1], [middle + 0.1, y1 - brow - 0.2]] as const).flatMap(([from, to]) => {
      const split = Math.min(to, Math.max(from, hem));
      return ([[from, split, dark], [split, to, cloth]] as const).filter(([bottom, top]) => top - bottom > 0.02);
    });
    parts.trim.push(polygons([quad(x0 + edge, x1 - edge, y0, y1 - brow, z), ...(deep < 0 ? [quad(x0, x1, y0, y1, z - 0.05)] : [])], [frame, 0x2b2622]));
    parts.inside.push(plain(polygons(panes.map(([bottom, top]) => quad(x0 + edge + 0.2, x1 - edge - 0.2, bottom, top, z + 0.05)), panes.map(([, , color]) => color))));
    parts.glass.push(panel(x0 + edge + 0.2, x1 - edge - 0.2, y0 + 0.24, y1 - brow - 0.2, z + 0.1, 0xffffff));
    return;
  }
  const [left, right, head] = [x0 + 0.15, x1 - 0.15, y1 - 0.15];
  const [upper, lower] = [z - 0.08, z - 0.2];
  const at = (x: number, y: number, back: number): Vector3 => new Vector3(x, y, back);
  /** 一扇窗的四邊；底下那一條可以寬一點。 */
  const leaf = (bottom: number, top: number, foot: number, back: number): Vector3[][] => [
    quad(left, left + 0.14, bottom, top, back),
    quad(right - 0.14, right, bottom, top, back),
    quad(left + 0.14, right - 0.14, bottom, bottom + foot, back),
    quad(left + 0.14, right - 0.14, top - 0.14, top, back),
  ];
  parts.trim.push(
    polygons(
      [
        quad(x0, left, y0, y1, z),
        quad(right, x1, y0, y1, z),
        quad(left, right, head, y1, z),
        [at(left, y0, z), at(left, y0, lower - 0.1), at(left, head, lower - 0.1), at(left, head, z)],
        [at(right, y0, lower - 0.1), at(right, y0, z), at(right, head, z), at(right, head, lower - 0.1)],
        ...leaf(middle - 0.08, head, 0.16, upper),
        ...leaf(y0 + open, middle + 0.06 + open, 0.22, lower),
      ],
      frame,
    ),
  );
  parts.glass.push(panel(left, right, middle, head, upper - 0.04, 0xffffff), panel(left, right, y0 + 0.1 + open, middle + open, lower - 0.04, 0xffffff));
  const [faces, colors]: [Vector3[][], number[]] = [[], []];
  if (blind > 0) {
    faces.push(quad(x0, x1, hem, y1, lower - 0.18), quad(x0, x1, hem, hem + 0.1, lower - 0.16));
    colors.push(cloth, shade(cloth, 0.62));
  }
  if (curtain !== undefined) {
    const wide = (x1 - x0) * 0.24;
    for (const from of [x0, x1 - wide]) {
      for (const [fold, light] of [0.62, 0.86, 0.7].entries()) {
        faces.push(quad(from + (wide * fold) / 3, from + (wide * (fold + 1)) / 3, y0, y1, lower - 0.3));
        colors.push(shade(curtain, light * tone));
      }
    }
  }
  if (faces.length > 0) {
    parts.inside.push(plain(polygons(faces, colors)));
  }
}

/** 窗後面的房間：一整片暗的，兩端往前折回來，斜著看進去也不會看穿到樓的外面。 */
export function darkRooms({ parts }: Shop, [x0, x1, y0, y1]: Opening, z: number, tone = 1): void {
  const at = (x: number, y: number, back: number): Vector3 => new Vector3(x, y, back);
  const color = shade(0x2b2823, tone);
  parts.inside.push(
    plain(polygons([quad(x0, x1, y0, y1, z), [at(x0, y0, 0), at(x0, y0, z), at(x0, y1, z), at(x0, y1, 0)], [at(x1, y0, z), at(x1, y0, 0), at(x1, y1, 0), at(x1, y1, z)]], [color, shade(color, 0.7), shade(color, 0.7)])),
  );
}

/** 工業用的鋼窗：細細的窗格，中間一塊往外斜開；arch 是上緣再往上拱起多少。 */
interface SteelSash {
  readonly hole: Opening;
  readonly z: number;
  readonly columns: number;
  readonly rows: number;
  readonly color: number;
  readonly arch?: number;
  /** 斜開的那一塊：從第幾欄、第幾列起，幾欄幾列，下緣往外推多少。 */
  readonly vent?: readonly [column: number, row: number, wide: number, tall: number, out: number];
}

export function steelSash({ parts, low }: Shop, { hole: [x0, x1, y0, y1], z, columns, rows, color, arch = 0, vent }: SteelSash): void {
  const [middle, half, thin] = [(x0 + x1) / 2, (x1 - x0) / 2, 0.075];
  const [xs, ys] = [spread(x0, x1, columns), spread(y0, y1, rows)];
  const crown = (x: number): number => y1 + arch * Math.sqrt(Math.max(0, 1 - ((x - middle) / half) ** 2));
  const steps = low ? 6 : 12;
  const rim = 0.15;
  const bars = [
    ...xs.slice(1, -1).map((x) => quad(x - thin / 2, x + thin / 2, y0, crown(x), z)),
    ...ys.slice(1, arch > 0 ? undefined : -1).map((y) => quad(x0, x1, y - thin / 2, y + thin / 2, z + 0.01)),
    quad(x0, x0 + rim, y0, y1, z + 0.05),
    quad(x1 - rim, x1, y0, y1, z + 0.05),
    quad(x0, x1, y0, y0 + rim, z + 0.05),
    ...(arch > 0 ? between(archPoints([x0 + rim, x1 - rim], y1, arch - rim, steps), archPoints([x0, x1], y1, arch, steps), z + 0.05) : [quad(x0, x1, y1 - rim, y1, z + 0.05)]),
  ];
  parts.trim.push(polygons(bars, color));
  parts.glass.push(panel(x0, x1, y0, y1, z - 0.03, 0xffffff));
  if (arch > 0) {
    parts.glass.push(archFill([x0, x1], y1, arch, z - 0.03, 0xffffff, steps));
  }
  if (vent !== undefined) {
    const [column, row, wide, tall, out] = vent;
    const [left, right, foot, head] = [xs[column] ?? x0, xs[column + wide] ?? x1, ys[row] ?? y0, ys[row + tall] ?? y1];
    const at = (x: number, y: number): Vector3 => new Vector3(x, y, z + 0.06 + out * ((head - y) / (head - foot)));
    const strip = (a: number, b: number, c: number, d: number): Vector3[] => [at(a, c), at(b, c), at(b, d), at(a, d)];
    parts.trim.push(
      polygons([strip(left, left + 0.12, foot, head), strip(right - 0.12, right, foot, head), strip(left, right, foot, foot + 0.12), strip(left, right, head - 0.12, head), ...xs.slice(column + 1, column + wide).map((x) => strip(x - thin / 2, x + thin / 2, foot, head))], shade(color, 1.25)),
    );
    parts.glass.push(polygons([strip(left, right, foot, head)], 0xffffff));
  }
}

/** 拱裡面填滿的一片：起拱線以上到拱邊。 */
export const archFill = (span: readonly [number, number], spring: number, rise: number, z: number, color: number, steps: number): BufferGeometry =>
  polygons([archPoints(span, spring, rise, steps).reverse().map(([x, y]) => new Vector3(x, y, z))], color);

/** 店裡平的一塊顏色，任意形狀（逆時針、凸的）。 */
export const patch = (outline: readonly Spot[], z: number, color: number): BufferGeometry => plain(polygons([outline.map(([x, y]) => new Vector3(x, y, z))], color));

// ── 平面圖上的東西 ───────────────────────────────────────────────────────

/** 平面圖上的一段圓弧：角度 0 朝街（+Z）、往右轉是正的。 */
export const bend = ([x, z]: Spot, radius: number, from: number, to: number, steps: number): Spot[] =>
  spread(from, to, steps).map((angle): Spot => [x + radius * Math.sin((angle * Math.PI) / 180), z + radius * Math.cos((angle * Math.PI) / 180)]);

/** 沿著平面圖上的折線（從外面看由左到右）立起來的玻璃：法線是連續的，彎的地方倒影才順。 */
export function bentGlass(path: readonly Spot[], y0: number, y1: number): BufferGeometry {
  const points = path.map(([x, z]) => new Vector3(x, 0, z));
  const [positions, normals, indices]: [number[], number[], number[]] = [[], [], []];
  for (const [index, { x, z }] of points.entries()) {
    const along = directionAt(points, index, false);
    positions.push(x, y0, z, x, y1, z);
    normals.push(-along.z, 0, along.x, -along.z, 0, along.x);
    if (index > 0) {
      const at = index * 2;
      indices.push(at - 2, at, at + 1, at - 2, at + 1, at - 1);
    }
  }
  return meshOf(positions, normals, indices, 0xffffff);
}

/** 水平的一片：outline 從上面看是逆時針（左後、左前、右前、右後）。 */
export const plate = (outline: readonly Spot[], y: number, color: number, side: 'up' | 'down'): BufferGeometry => {
  const points = outline.map(([x, z]) => new Vector3(x, y, z));
  return polygons([side === 'up' ? points : points.reverse()], color);
};

/** 一片一片的板（琺瑯、石板）：縫是後面暗的底，每一片的深淺差一點點。 */
export function plates([x0, x1, y0, y1]: Opening, z: number, columns: number, rows: number, color: number, rng: Rng): BufferGeometry {
  const [xs, ys] = [spread(x0, x1, columns), spread(y0, y1, rows)];
  const [faces, colors]: [Vector3[][], number[]] = [[quad(x0, x1, y0, y1, z - 0.03)], [shade(color, 0.5)]];
  for (const [row, bottom] of ys.slice(0, -1).entries()) {
    for (const [column, left] of xs.slice(0, -1).entries()) {
      faces.push(quad(left + 0.025, (xs[column + 1] ?? left) - 0.025, bottom + 0.025, (ys[row + 1] ?? bottom) - 0.025, z));
      colors.push(shade(color, 0.95 + 0.07 * rng()));
    }
  }
  return polygons(faces, colors);
}

// ── 屋頂 ─────────────────────────────────────────────────────────────────

interface Roof extends Shell {
  /** 看得到、或要擋住太陽的牆：正面另外做，做得比較細的側牆也不在這裡。 */
  readonly sides: readonly BoxFace[];
  /** 防水層的顏色。 */
  readonly tone: number;
  readonly units: readonly (readonly [x: number, z: number, length: number])[];
  readonly vents: readonly (readonly [x: number, z: number, radius: number])[];
}

/** 兩側與背面的牆、女兒牆、防水層與上面的機器；從空中飛過、從車庫的停車層都看得到。 */
export function roof({ parts, options: { detail }, low }: Shop, walls: BufferGeometry[], { sides, tone, units, vents, ...mass }: Roof): void {
  const { x0, x1, back, front, base, top, color, cap } = mass;
  shell(parts, [], mass);
  walls.push(only(block(x0, x1, base, top - cap.height, back, front - 0.02, color), ...sides));
  // 影子只算背對太陽的面：空心的樓在屋頂下面與東牆的裡面各補一片，太陽才不會穿過整棟樓、從窗洞照到街上。
  const [under, dim] = [mass.deck - 0.4, 0x2b2823];
  parts.gravel.push(only(block(x0 + 0.1, x1 - 0.1, under, under + 0.1, back + 0.1, front - 0.1, dim), 'down'), only(block(x0 + 0.1, x0 + 0.2, base, under, back + 0.1, front - 1.2, dim), 'right'));
  roofing(parts, [mass.x0, mass.x1], [mass.back, mass.front], mass.deck, tone, detail);
  for (const [x, z, length] of units) {
    rooftopUnit(parts, x, mass.deck, z, length, detail);
  }
  for (const [x, z, radius] of low ? [] : vents) {
    roofVent(parts, x, mass.deck, z, radius, detail);
  }
}

/** low：盒子的小側面在畫面上不到一兩個像素，不畫（thinned）。要在每一排自己的座標裡做：朝街的那一面一定留著。 */
export function thinOut({ parts, low }: Shop): void {
  if (!low) {
    return;
  }
  for (const kind of ['brick', 'stone', 'trim', 'metal', 'matte', 'enamel', 'steel'] as const) {
    parts[kind].forEach((piece) => thinned(piece));
  }
}

// ── 光 ───────────────────────────────────────────────────────────────────

const LIT = ['stucco', 'brick', 'stone', 'trim', 'metal', 'enamel', 'matte', 'letters', 'leaves'] as const;

/**
 * 雨棚底下只照得到一半的天空：越靠近棚子越暗。
 * 套件的 covers 只看 x 與 y，對街那一排也會跟著變暗，所以每一棟在擺到街上以前自己先算。
 */
export function shadeUnder(parts: Parts, covers: readonly Cover[]): void {
  for (const piece of LIT.flatMap((kind) => parts[kind])) {
    const [positions, colors] = [piece.getAttribute('position'), piece.getAttribute('color')];
    for (let index = 0; index < positions.count; index += 1) {
      const [x, y] = [positions.getX(index), positions.getY(index)];
      const cover = covers.find(({ x0, x1, y: under }) => x > x0 - 0.05 && x < x1 + 0.05 && y < under + 0.05);
      if (cover !== undefined && positions.getZ(index) > -8) {
        const light = 1 - 0.38 * Math.max(0, 1 - (cover.y - y) / 11);
        colors.setXYZ(index, colors.getX(index) * light, colors.getY(index) * light, colors.getZ(index) * light);
      }
    }
  }
}

/** 朝北的那一排整天背光，但是馬路與對面的停車場曬得到太陽，暖光反射回來：每種材質提亮多少。 */
const BOUNCE = { stucco: 0.95, brick: 0.6, stone: 0.45, trim: 0.55, metal: 0.4, enamel: 0.5, matte: 0.5, letters: 0.6, leaves: 0.3 } as const satisfies Record<(typeof LIT)[number], number>;

export function bounceLight(parts: Parts): void {
  for (const kind of LIT) {
    for (const piece of parts[kind]) {
      const [positions, normals, colors] = [piece.getAttribute('position'), piece.getAttribute('normal'), piece.getAttribute('color')];
      for (let index = 0; index < positions.count; index += 1) {
        // 簷底與凸出來的東西的側面也照得到從地面反射上來的光；屋裡與屋頂後面的不算。
        const z = positions.getZ(index);
        const light = z < -5 ? 0 : BOUNCE[kind] * Math.max(0, normals.getZ(index), -0.6 * normals.getY(index), z > 0.01 ? 0.55 * Math.abs(normals.getX(index)) : 0);
        colors.setXYZ(index, colors.getX(index) * (1 + light * 1.1), colors.getY(index) * (1 + light), colors.getZ(index) * (1 + light * 0.8));
      }
    }
  }
}
