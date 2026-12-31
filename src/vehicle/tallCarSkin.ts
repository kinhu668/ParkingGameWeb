// 高車身日本車的鈑金加工：在廂型車那一套裁切工具（vanSheet.ts）上面，讓每一塊鈑金記著自己的材質。
// 黑色的窗框、玻璃、燈座都是從同一片鈑金裁下來換材質的，彼此齊平、接口剛好，不必一層疊一層。
import { Line3, Vector3, type BufferGeometry } from 'three';
import { tinted } from '../props/lotProps';
import type { VehicleDetail } from '../render/quality';
import { steps } from './carFittings';
import type { Place } from './carModelKit';
import type { CarModelPart } from './carModelParts';
import { FacetBuilder } from './facetBuilder';
import { createLip, cut, inset, lifted, sheetGeometry, type Corner, type Outline, type Pieces, type Sheet } from './vanSheet';

/** 長什麼樣：車款的材質分區，或是一個顏色（帶頂點顏色的 cargo，沒有光澤）。 */
export type Look = CarModelPart | number;

/** 門縫的寬度，以及描在鈑金上的線凸出多少（鈑金是折面，線要浮在最高的那一折上；low 的折面粗，浮得高一點）。縫裡是暗的：黑車身上也要比烤漆黑。 */
const GAP = { widthM: 0.0055, proudM: { high: 0.0028, low: 0.007 }, look: 0x0b0c0d } as const;
/** 斜邊從切口外面一點、鈑金底下開始：兩者之間剩下的細縫看到的是斜邊，不是看穿車身。 */
const TUCK = { high: { outM: 0.003, downM: 0.0005 }, low: { outM: 0.008, downM: 0.003 } } as const;
/** 底比斜邊的內緣再低這麼多：斜邊是直的弦，底跟著折面起伏，兩者一樣高的話底會一塊一塊地冒出來。 */
const SEAT_M = { high: 0.0015, low: 0.004 } as const;
/** 線與斜邊的弦離鈑金最多多遠，超過就在折線上多一個點。 */
const SAG_M = { high: 0.0007, low: 0.006 } as const;
/** low 不做這麼淺的凹凸，只在鈑金上貼一片別的材質。 */
const SHALLOW_M = 0.015;

/** 走在鈑金上的一個點：二維座標加上它在折面上的位置。 */
interface Footprint {
  readonly point: Point2;
  readonly at: Vector3;
}

/** 一串點只留下偏離弦超過 sagM 的（頭尾一定留）。 */
function simplified(prints: readonly Footprint[], sagM: number): readonly Footprint[] {
  const [first, last] = [prints[0], prints.at(-1)];
  if (first === undefined || last === undefined || prints.length < 3) {
    return prints;
  }
  const chord = new Line3(first.at, last.at);
  const away = prints.map(({ at }) => chord.closestPointToPoint(at, true, new Vector3()).distanceTo(at));
  const farthest = away.indexOf(Math.max(...away));
  return (away[farthest] ?? 0) < sagM ? [first, last] : [...simplified(prints.slice(0, farthest + 1), sagM).slice(0, -1), ...simplified(prints.slice(farthest), sagM)];
}

type Point2 = readonly [number, number];
/** 由 a 走到 b 再走到 c：左轉是正的，右轉是負的。 */
const turnAt = (a: Point2, b: Point2, c: Point2): number => (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);

/** 整圈往內縮 byM：每一邊往內平移再兩兩相交；圓角比縮的寬度還小的那幾小段會反過來走，整段拿掉、讓兩旁的邊延長到相交。 */
function shrunk(ring: Outline, byM: number): Outline {
  const winding = Math.sign(ring.reduce((sum, [u, v], index) => sum + turnAt([0, 0], [u, v], ring[(index + 1) % ring.length] ?? [0, 0]), 0));
  let edges = ring.map(([u, v], index) => {
    const [toU, toV] = ring[(index + 1) % ring.length] ?? [u, v];
    const lengthM = Math.hypot(toU - u, toV - v);
    const [alongU, alongV] = [(toU - u) / lengthM, (toV - v) / lengthM];
    return { alongU, alongV, atU: u - winding * alongV * byM, atV: v + winding * alongU * byM };
  });
  for (;;) {
    const corners = edges.map((edge, index): Point2 => {
      const before = edges[(index + edges.length - 1) % edges.length] ?? edge;
      const sine = before.alongU * edge.alongV - before.alongV * edge.alongU;
      const walkM = Math.abs(sine) < 1e-6 ? 0 : (before.alongU * (before.atV - edge.atV) - before.alongV * (before.atU - edge.atU)) / sine;
      return [edge.atU + edge.alongU * walkM, edge.atV + edge.alongV * walkM];
    });
    const kept = edges.filter(({ alongU, alongV }, index) => {
      const [[fromU, fromV], [toU, toV]] = [corners[index] ?? [0, 0], corners[(index + 1) % corners.length] ?? [0, 0]];
      return (toU - fromU) * alongU + (toV - fromV) * alongV > 1e-7;
    });
    if (kept.length === edges.length || kept.length < 3) {
      return corners;
    }
    edges = kept;
  }
}

/** 有凹角的輪廓拆成幾塊凸的（裁切只吃凸多邊形）：從凹角拉一條最短的對角線把它分成兩半，再各自拆下去。 */
function convexTiles(ring: Outline): Outline[] {
  const at = (index: number): Point2 => ring[(index + ring.length) % ring.length] ?? [0, 0];
  const winding = Math.sign(ring.reduce((sum, point, index) => sum + point[0] * at(index + 1)[1] - point[1] * at(index + 1)[0], 0));
  // 彎得極小的凹角當作直的：為了不到 0.1 公釐多拆一塊不值得。
  const notch = ring.findIndex((point, index) => winding * turnAt(at(index - 1), point, at(index + 1)) < -1e-5);
  if (notch < 0) {
    return [ring];
  }
  const from = at(notch);
  const isInside = ([u, v]: Point2): boolean =>
    ring.reduce((inside, [fromU, fromV], index) => {
      const [toU, toV] = at(index + 1);
      return fromV > v !== toV > v && u < fromU + ((toU - fromU) * (v - fromV)) / (toV - fromV) ? !inside : inside;
    }, false);
  const isClear = (to: Point2): boolean =>
    isInside([(from[0] + to[0]) / 2, (from[1] + to[1]) / 2]) &&
    ring.every((a, index) => {
      const b = at(index + 1);
      return a === from || b === from || a === to || b === to || turnAt(from, to, a) * turnAt(from, to, b) > 0 || turnAt(a, b, from) * turnAt(a, b, to) > 0;
    });
  const reaches = ring
    .map((to, index) => ({ index, lengthM: Math.hypot(to[0] - from[0], to[1] - from[1]) }))
    .filter(({ index }) => Math.min((index - notch + ring.length) % ring.length, (notch - index + ring.length) % ring.length) > 1 && isClear(at(index)))
    .sort((a, b) => a.lengthM - b.lengthM);
  const [nearest] = reaches;
  if (nearest === undefined) {
    return [ring];
  }
  const [low, high] = [Math.min(notch, nearest.index), Math.max(notch, nearest.index)];
  return [...convexTiles(ring.slice(low, high + 1)), ...convexTiles([...ring.slice(high), ...ring.slice(0, low + 1)])];
}

/** 順著幾個點走的平滑曲線（每兩點之間分 count 段）：門縫、飾條轉彎的地方才不是一折一折的。 */
export function curve(points: Outline, count: number): Outline {
  const at = (index: number): Point2 => points[Math.min(Math.max(index, 0), points.length - 1)] ?? [0, 0];
  return points.flatMap((point, index): Outline => {
    if (index === points.length - 1) {
      return [point];
    }
    const [before, next, after] = [at(index - 1), at(index + 1), at(index + 2)];
    return steps(0, 1, count).slice(0, -1).map((t) => {
      const mix = (axis: 0 | 1): number =>
        0.5 * (2 * point[axis] + (next[axis] - before[axis]) * t + (2 * before[axis] - 5 * point[axis] + 4 * next[axis] - after[axis]) * t * t + (3 * (point[axis] - next[axis]) + after[axis] - before[axis]) * t ** 3);
      return [mix(0), mix(1)] as const;
    });
  });
}

/** 輪廓少幾個點：離兩端連線不到 byM 的都拿掉（low 用）。頭尾一定留著，所以一圈的起點要放在角上。 */
export function coarse(outline: Outline, byM: number): Outline {
  return simplified(outline.map((point) => ({ point, at: new Vector3(point[0], point[1], 0) })), byM).map(({ point }) => point);
}

/** 左右對稱的另一半。 */
export const flipped = (outline: Outline): Outline => outline.map(([u, v]) => [-u, v] as const).reverse();
/** 左右對稱的一條邊：給右半邊，由正中往外。 */
export const across = (half: Outline): Outline => [...flipped(half.slice(1)), ...half];
/** 上下兩條邊（都是由左到右）圍成一圈。 */
export const band = (lower: Outline, upper: Outline): Outline => [...lower, ...[...upper].reverse()];
/** 左右對稱的整圈：給右半邊，頭尾都在正中。 */
export const whole = (half: Corners): Corners => [...half, ...half.slice(1, -1).map(([u, v, radiusM]) => [-u, v, radiusM] as const).reverse()];

/**
 * 斷面沿著一條路徑走：門縫、鍍鉻飾條、滑軌、導光圈。profile 是斷面的 [離路徑多遠（往前進方向的左側）, 凸出多少]，折角是硬的還是圓的由 isHard 決定。
 * closed：路徑頭尾相接。
 */
export function createBead(place: Place, path: Outline, profile: Outline, { closed = false, isHard = false } = {}): BufferGeometry {
  const at = (index: number): readonly [number, number] => path[closed ? (index + path.length) % path.length : Math.min(Math.max(index, 0), path.length - 1)] ?? [0, 0];
  const direction = (from: readonly [number, number], to: readonly [number, number]): Vector3 => new Vector3(to[0] - from[0], to[1] - from[1], 0).normalize();
  const rows = path.map(([u, v], index) => {
    const [before, after] = [direction(at(index - 1), [u, v]), direction([u, v], at(index + 1))];
    const along = before.clone().add(after).normalize();
    // 轉角的地方斷面放寬，兩邊的寬度才一樣。
    const widen = 1 / Math.max(along.dot(before.lengthSq() > 0 ? before : after), 0.4);
    return profile.map(([asideM, proudM]) => place(u - along.y * asideM * widen, v + along.x * asideM * widen, proudM));
  });
  const [u, v] = at(0);
  const inside = new Vector3(...place(u, v, -0.05));
  const all = closed ? [...rows, rows[0] ?? []] : rows;
  const strips = isHard ? profile.slice(1).map((_, side) => all.map((row) => row.slice(side, side + 2))) : [all];
  return strips
    .reduce((builder, strip) => builder.grid(strip, (center) => {
      const away = center.clone().sub(inside);
      return [away.x, away.y, away.z];
    }), new FacetBuilder())
    .build();
}

/** 圓頂的飾條斷面：寬 widthM、凸出 proudM，兩側收進鈑金裡。 */
export const beadProfile = (widthM: number, proudM: number): Outline => [
  [-0.5 * widthM, -0.002],
  [-0.36 * widthM, 0.8 * proudM],
  [0, proudM],
  [0.36 * widthM, 0.8 * proudM],
  [0.5 * widthM, -0.002],
];

/** 一條折線：每一點自己帶凸出量。 */
export type Fold = readonly (readonly [u: number, v: number, proudM: number])[];

/** 沿著幾條折線折出來的面（寬的橫飾、刀鋒狀的飾板、燈裡的反光片）：點數一樣多、依序排開，折線之間是一整條平順的面，折角是硬的。 */
export function createFolds(place: Place, folds: readonly Fold[]): BufferGeometry {
  const rows = folds.map((fold) => fold.map((point) => place(...point)));
  const [u, v] = folds[0]?.[0] ?? [0, 0];
  const outward = new Vector3(...place(u, v, 1)).sub(new Vector3(...place(u, v, 0))).toArray();
  return rows.slice(1).reduce((builder, row, index) => builder.grid([rows[index] ?? [], row], outward), new FacetBuilder()).build();
}

export interface PressStyle {
  /** 四周斜邊多寬、裡面推出來多少（負的陷下去）。 */
  readonly lipM: number;
  readonly proudM: number;
  readonly wall?: Look;
  /** null：留一個洞。 */
  readonly floor?: Look | null;
}

/** 還沒修圓的輪廓：每個角的 u、v 與圓角的大小。 */
export type Corners = readonly (readonly [u: number, v: number, radiusM: number])[];

/** 輪廓跨過兩片鈑金的接縫（側面與車尾）：旁邊那一片，這一片的點換到那一片上的位置，以及車身上的一點在這一片的位置。 */
export interface Neighbour {
  readonly skin: Skin;
  readonly across: (point: Point2) => Point2;
  readonly back: (at: Vector3) => Point2;
}

/** 一片正在加工的鈑金。 */
export class Skin {
  private layers: (readonly [Look, Sheet])[];
  private readonly pieces: Pieces = [];

  constructor(
    readonly place: Place,
    sheet: Sheet,
    readonly detail: VehicleDetail,
  ) {
    this.layers = [['paint', sheet]];
  }

  /** 鈑金本身（折面）上的一點與那裡的法線；洞裡與鈑金外面沒有。beyond：出了邊緣一點點，就順著最近的那一折延伸出去（三角形大小的幾成）。 */
  private facetAt(u: number, v: number, beyond = 1e-6): { at: Vector3; normal: Vector3 } | undefined {
    let best = -beyond;
    let found: { at: Vector3; normal: Vector3 } | undefined;
    for (const [, sheet] of this.layers) {
      for (let first = 0; first < sheet.length && (found === undefined || best < -1e-6); first += 3) {
        const [a, b, c] = [sheet[first], sheet[first + 1], sheet[first + 2]];
        if (a === undefined || b === undefined || c === undefined) {
          break;
        }
        const area = (b.u - a.u) * (c.v - a.v) - (c.u - a.u) * (b.v - a.v);
        const shareB = ((u - a.u) * (c.v - a.v) - (c.u - a.u) * (v - a.v)) / area;
        if (shareB <= best) {
          continue;
        }
        const shareC = ((b.u - a.u) * (v - a.v) - (u - a.u) * (b.v - a.v)) / area;
        const least = Math.min(shareB, shareC, 1 - shareB - shareC);
        if (least > best) {
          const mix = (of: 'at' | 'normal'): Vector3 => a[of].clone().multiplyScalar(1 - shareB - shareC).addScaledVector(b[of], shareB).addScaledVector(c[of], shareC);
          best = least;
          found = { at: mix('at'), normal: mix('normal').normalize() };
        }
      }
    }
    return found;
  }

  /** 折面上的一點往外 proudM，捲過圓角的地方也跟得上；沒有鈑金的地方用算出來的曲面。 */
  readonly onSheet: Place = (u, v, proudM) => {
    const facet = this.facetAt(u, v, 0.1);
    if (facet === undefined) {
      return this.place(u, v, proudM);
    }
    const { x, y, z } = facet.at.addScaledVector(facet.normal, proudM);
    return [x, y, z];
  };

  /** from 到 to 這一段跨過的每一條折線（不照順序）。 */
  private folds(from: Point2, to: Point2): Footprint[] {
    const [alongU, alongV] = [to[0] - from[0], to[1] - from[1]];
    const asideOf = ({ u, v }: Corner): number => alongU * (v - from[1]) - alongV * (u - from[0]);
    const shareOf = ({ u, v }: Corner): number => ((u - from[0]) * alongU + (v - from[1]) * alongV) / (alongU ** 2 + alongV ** 2);
    const found: Footprint[] = [];
    for (const [, sheet] of this.layers) {
      for (let index = 0; index < sheet.length; index += 1) {
        const [a, b] = [sheet[index], sheet[index % 3 === 2 ? index - 2 : index + 1]];
        if (a === undefined || b === undefined) {
          break;
        }
        const [asideA, asideB] = [asideOf(a), asideOf(b)];
        if (asideA * asideB >= 0) {
          continue;
        }
        const t = asideA / (asideA - asideB);
        const share = shareOf(a) * (1 - t) + shareOf(b) * t;
        if (share > 1e-4 && share < 1 - 1e-4) {
          found.push({ point: [from[0] + alongU * share, from[1] + alongV * share], at: a.at.clone().lerp(b.at, t) });
        }
      }
    }
    return found;
  }

  /** 路徑走在折面上：每跨過一條折線、弦離開鈑金的地方多一個點，斜邊的外緣才與鈑金的切口是同一條線。 */
  private traced(path: Outline, closed: boolean, on: Place, next?: Neighbour): Outline {
    const ends = closed ? [...path, ...path.slice(0, 1)] : path;
    const print = (point: Point2): Footprint => ({ point, at: new Vector3(...on(...point, 0)) });
    const points = [
      ...ends.slice(1).flatMap((to, index) => {
        const from = ends[index] ?? to;
        const beyond = next?.skin.folds(next.across(from), next.across(to)).map(({ at }) => ({ at, point: next.back(at) })) ?? [];
        const shareOf = ({ point }: Footprint): number => (point[0] - from[0]) * (to[0] - from[0]) + (point[1] - from[1]) * (to[1] - from[1]);
        const folds = [...this.folds(from, to), ...beyond].sort((a, b) => shareOf(a) - shareOf(b));
        return simplified([print(from), ...folds, print(to)], SAG_M[this.detail]).slice(0, -1).map(({ point }) => point);
      }),
      ...(closed ? [] : path.slice(-1)),
    ];
    // 兩片的接縫在兩邊各算到一次：擠在一起的點只留一個，斜邊往外推的時候才不會打結。
    return points.filter(([u, v], index) => index === 0 || Math.hypot(u - (points[index - 1]?.[0] ?? 0), v - (points[index - 1]?.[1] ?? 0)) > 0.002);
  }

  /** 修圓：大的圓角在 high 分兩段，其他切一刀就好；兩個角會撞在一起的，縮到剛好放得下。 */
  round(corners: Corners): Outline {
    return corners.flatMap(([u, v, radiusM], index): Outline => {
      if (radiusM === 0) {
        return [[u, v]];
      }
      const toward = (other: number): Point2 => {
        const [toU, toV] = corners[(other + corners.length) % corners.length] ?? [u, v];
        const share = Math.min(radiusM / Math.hypot(toU - u, toV - v), 0.48);
        return [u + (toU - u) * share, v + (toV - v) * share];
      };
      const [from, to] = [toward(index - 1), toward(index + 1)];
      return steps(0, 1, this.detail === 'high' && radiusM > 0.014 ? 2 : 1).map((t) => [
        (1 - t) ** 2 * from[0] + 2 * t * (1 - t) * u + t ** 2 * to[0],
        (1 - t) ** 2 * from[1] + 2 * t * (1 - t) * v + t ** 2 * to[1],
      ]);
    });
  }

  add(look: Look, ...shapes: readonly (Sheet | BufferGeometry)[]): this {
    for (const shape of shapes) {
      const geometry = Array.isArray(shape) ? sheetGeometry(shape as Sheet) : (shape as BufferGeometry);
      this.pieces.push(typeof look === 'number' ? ['cargo', tinted(geometry, look)] : [look, geometry]);
    }
    return this;
  }

  /** 輪廓裡的整塊裁下來，不管原來是什麼材質；鈑金上留下洞。 */
  take(outline: Outline): Sheet {
    return convexTiles(outline).flatMap((tile) => {
      const taken = this.layers.map(([look, sheet]) => ({ look, ...cut(sheet, tile) }));
      this.layers = taken.map(({ look, outside }) => [look, outside] as const);
      return taken.flatMap(({ inside }) => inside);
    });
  }

  /**
   * 從側面看過去切掉一塊，傳回切下來的：輪廓是 [z, 高度]，只切 side 那一側。輪拱會切到車角，那裡的 u 隨高度變，在 (u, v) 上畫不成凸多邊形。
   * uAt：切口上的點換回 u。
   */
  carve(outline: Outline, side: 1 | -1, uAt: (zM: number, yM: number) => number): Sheet {
    const back = (corner: Corner): Corner => ({ ...corner, u: side * uAt(corner.at.z, corner.at.y), v: corner.at.y });
    const taken: Corner[] = [];
    this.layers = this.layers.map(([look, sheet]) => {
      const kept: Corner[] = [];
      for (let first = 0; first < sheet.length; first += 3) {
        const triangle = sheet.slice(first, first + 3);
        const { inside, outside } = cut(triangle.every(({ at }) => at.x * side > 0) ? triangle.map((corner) => ({ ...corner, u: corner.at.z, v: corner.at.y })) : [], outline);
        kept.push(...(inside.length > 0 ? outside.map(back) : triangle));
        taken.push(...inside.map(back));
      }
      return [look, kept] as const;
    });
    return taken;
  }

  /** 補上一塊，後面的步驟一樣切得到。 */
  weld(look: Look, sheet: Sheet): this {
    this.layers.push([look, sheet]);
    return this;
  }

  /** 輪廓裡換成別的材質，與四周齊平。 */
  dye(outline: Outline, look: Look, next?: Neighbour): this {
    next?.skin.dye(outline.map(next.across), look);
    return this.weld(look, this.take(outline));
  }

  /** 輪廓裡的一塊陷下去或推出來，四周是斜邊。推出來的疊在鈑金上，底下的鈑金看不到，不必切。 */
  press(outline: Outline, { lipM, proudM, wall = 'paint', floor = wall }: PressStyle, next?: Neighbour): this {
    if (this.detail === 'low' && Math.abs(proudM) < SHALLOW_M && floor !== null) {
      next?.skin.lay(outline.map(next.across), floor);
      return this.lay(outline, floor);
    }
    /** 兩片的折面接起來的樣子。 */
    const on: Place = (u, v, awayM) => (next === undefined || this.facetAt(u, v) !== undefined ? this.onSheet(u, v, awayM) : next.skin.onSheet(...next.across([u, v]), awayM));
    const rim = this.traced(outline, true, on, next);
    const inner = shrunk(rim, lipM);
    const nearest = ([u, v]: Point2): Point2 => inner.reduce((best, point) => (Math.hypot(point[0] - u, point[1] - v) < Math.hypot(best[0] - u, best[1] - v) ? point : best));
    const { outM, downM } = TUCK[this.detail];
    const lip = createLip(on, inset(rim, -outM), inset(rim, lipM).map(nearest), -downM, proudM);
    const seatM = SEAT_M[this.detail];
    if (proudM > 0) {
      // 底往斜邊底下多伸一點，剛好不會從斜面上冒出來。
      return floor === null ? this.add(wall, lip) : this.add(wall, lip).lay(inset(inner, (-0.8 * seatM * lipM) / proudM), floor, proudM - seatM);
    }
    // 陷下去的底一直鋪到輪廓邊，墊在斜邊後面。
    const inside = [...this.take(rim), ...(next?.skin.take(outline.map(next.across)) ?? [])];
    this.weld(wall, lip);
    return floor === null ? this : this.weld(floor, lifted(inside, proudM - seatM));
  }

  /** 照著鈑金的起伏描上去的一片，鈑金不切開。 */
  lay(outline: Outline, look: Look, proudM = 0.003): this {
    const tiles = convexTiles(outline);
    return this.add(look, ...this.layers.flatMap(([, sheet]) => tiles.map((tile) => lifted(cut(sheet, tile).inside, proudM))).filter((sheet) => sheet.length > 0));
  }

  /** 貼著折面走的一條飾條；closed：頭尾相接的一圈。 */
  bead(look: Look, path: Outline, profile: Outline, closed = false): this {
    return this.add(look, createBead(this.onSheet, this.traced(path, closed, this.onSheet), profile, { closed }));
  }

  /** 沿著一圈輪廓（或一條路徑）的門縫。 */
  gap(path: Outline, open = false, widthM: number = GAP.widthM): this {
    const proudM = GAP.proudM[this.detail];
    return this.bead(GAP.look, path, [[-0.5 * widthM, proudM], [0.5 * widthM, proudM]], !open);
  }

  finish(): Pieces {
    return [
      ...this.layers.filter(([, sheet]) => sheet.length > 0).map(([look, sheet]): Pieces[number] => (typeof look === 'number' ? ['cargo', tinted(sheetGeometry(sheet), look)] : [look, sheetGeometry(sheet)])),
      ...this.pieces,
    ];
  }
}
