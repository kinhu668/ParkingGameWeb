// 高頂廂型車的鈑金：曲面取樣成一片三角形，再像裁布一樣沿著輪廓切開。沖壓的凹板、窗洞、燈座都是從同一片鈑金切出來的，
// 接口剛剛好，近看沒有浮在車身上的厚片；車身彩繪與門縫是照著鈑金起伏描上去的一層。
// 每個角帶著它在這片鈑金上的二維座標（側面是 z 與高度，車尾是橫向與高度……），輪廓就畫在那個平面上，都是凸多邊形（門縫例外）。
import { BufferAttribute, BufferGeometry, Vector3 } from 'three';
import { createRng } from '../core/rng';
import { tinted } from '../props/lotProps';
import type { VehicleDetail } from '../render/quality';
import { steps } from './carFittings';
import type { Place } from './carModelKit';
import type { CarModelPart } from './carModelParts';
import type { Point3 } from './facetBuilder';

export interface Corner {
  readonly at: Vector3;
  readonly normal: Vector3;
  readonly u: number;
  readonly v: number;
}

/** 一片鈑金：三個角一組的三角形。 */
export type Sheet = readonly Corner[];
export type Outline = readonly (readonly [number, number])[];
export type Pieces = [CarModelPart, BufferGeometry][];
/** 加工上去的東西長什麼樣：車款的材質分區，或是一個顏色（帶頂點顏色的 cargo，沒有光澤）。 */
type Look = CarModelPart | number;
/** 沒上漆的塑膠件（保險桿、防擦條、後視鏡殼）：比膠條淺一點的灰黑色。 */
export const PLASTIC = 0x2b2d30;

/** 門縫的寬度。 */
const GAP_M = 0.008;
/** 描在鈑金上的東西凸出多少（遠看才不會與鈑金搶深度），由下往上：假的斜邊、彩繪與窗框、門縫與字。 */
const LAID = { relief: 0.0015, film: 0.003, line: 0.0045 } as const;
const RIM_STEP_M = 0.25;
/** 比這個還小的碎片（二維座標上的面積）丟掉。 */
const SLIVER_M2 = 1e-8;
/** 離切線這麼近就算在線上。 */
const ON_LINE_M = 1e-6;

export function cornerOn(place: Place, u: number, v: number): Corner {
  const at = new Vector3(...place(u, v, 0));
  return { at, normal: new Vector3(...place(u, v, 1)).sub(at).normalize(), u, v };
}

/** 一排一排的角連成一片；每個三角形的正面跟著角上的法線。 */
export function weave(rows: readonly (readonly Corner[])[]): Sheet {
  const sheet: Corner[] = [];
  const edge = new Vector3();
  const add = (a: Corner, b: Corner, c: Corner): void => {
    const facing = b.at.clone().sub(a.at).cross(edge.copy(c.at).sub(a.at));
    if (facing.lengthSq() > 1e-14) {
      sheet.push(...(facing.dot(a.normal) + facing.dot(c.normal) < 0 ? [a, c, b] : [a, b, c]));
    }
  };
  for (const [index, row] of rows.slice(1).entries()) {
    const before = rows[index] ?? row;
    for (const [column, corner] of row.slice(1).entries()) {
      const [a, b, c] = [before[column] ?? corner, before[column + 1] ?? corner, row[column] ?? corner];
      add(a, b, corner);
      add(a, corner, c);
    }
  }
  return sheet;
}

/** 曲面取樣成一片鈑金：每一個 u 一行，那一行的 v 由 vsAt 給（輪拱上方的下緣不是平的）。 */
export function createSheet(place: Place, us: readonly number[], vsAt: (u: number) => readonly number[]): Sheet {
  return weave(us.map((u) => vsAt(u).map((v) => cornerOn(place, u, v))));
}

/** 兩圈輪廓之間的斜邊（輪廓的點數相同），兩圈各凸出 outerM、innerM。 */
export function createLip(place: Place, outer: Outline, inner: Outline, outerM: number, innerM: number): Sheet {
  const rings = [
    [outer, outerM],
    [inner, innerM],
  ] as const;
  const points = rings.map(([outline, proudM]) => outline.map(([u, v]) => new Vector3(...place(u, v, proudM))));
  const [from = [], to = []] = points;
  const at = (ring: readonly Vector3[], index: number): Vector3 => ring[(index + ring.length) % ring.length] ?? new Vector3();
  // 斜邊的法線：沿著輪廓走的方向 × 往另一圈的方向，朝鈑金外面。
  const normals = outer.map(([u, v], index) => {
    const along = at(to, index + 1).clone().sub(at(to, index - 1)).add(at(from, index + 1)).sub(at(from, index - 1));
    const normal = along.cross(at(to, index).clone().sub(at(from, index))).normalize();
    return normal.dot(cornerOn(place, u, v).normal) < 0 ? normal.negate() : normal;
  });
  return weave(
    rings.map(([outline], ring) =>
      [...outline.keys(), 0].map((index): Corner => {
        const [u, v] = outline[index] ?? [0, 0];
        return { at: at(points[ring] ?? [], index), normal: normals[index] ?? new Vector3(0, 1, 0), u, v };
      }),
    ),
  );
}

/** 貼在曲面上的一片（貼紙、刮痕），凸出 proudM：從中心點展開，跟著曲面鼓起來。 */
export function createDecal(place: Place, outline: Outline, proudM: number = LAID.line): Sheet {
  const middle = [0, 1].map((axis) => outline.reduce((sum, point) => sum + (point[axis] ?? 0), 0) / outline.length);
  const rim = [...outline, ...outline.slice(0, 1)].map(([u, v]) => cornerOn(place, u, v));
  const hub = cornerOn(place, middle[0] ?? 0, middle[1] ?? 0);
  return lifted(weave([rim.map(() => hub), rim]), proudM);
}

/** 一塊凸片（燈罩、門把、鉸鏈）：四周 chamferM 寬的斜邊從 footM 升到 topM。 */
export function createPad(place: Place, outline: Outline, footM: number, topM: number, chamferM: number): Sheet {
  const top = inset(outline, chamferM);
  return [...createLip(place, outline, top, footM, topM), ...createDecal(place, top, topM)];
}

/** 塑膠保險桿上磨白的刮痕：一處一叢（中心、長、高、幾道），每一道又細又長、兩端收尖，順著保險桿的弧。 */
export function createScuffs(place: Place, patches: readonly (readonly [u: number, v: number, lengthM: number, heightM: number, count: number])[]): BufferGeometry {
  const rng = createRng(0x5c0f);
  const worn = patches.flatMap(([u, v, lengthM, heightM, count]) =>
    steps(-0.5, 0.5, count - 1).flatMap((share) => {
      const [alongM, wideM, riseM] = [lengthM * (0.25 + 0.6 * rng() ** 2), 0.0014 + 0.0032 * rng() ** 2, 0.022 * (rng() - 0.35)];
      const [fromU, atV] = [u - 0.5 * lengthM + (lengthM - alongM) * rng(), v + heightM * (share + (rng() - 0.5) / count)];
      return weave(steps(0, 1, 3).map((t) => [-1, 1].map((side) => cornerOn(place, fromU + t * alongM, atV + t * riseM + side * wideM * (0.1 + 4 * t * (1 - t))))));
    }),
  );
  return tinted(sheetGeometry(lifted(worn, LAID.relief)), 0x626362);
}

/** 沿法線往外推（負的往內推）。 */
export function lifted(sheet: Sheet, proudM: number): Sheet {
  return sheet.map((corner) => ({ ...corner, at: corner.at.clone().addScaledVector(corner.normal, proudM) }));
}

/** 左右鏡射的一片。 */
export function mirroredSheet(sheet: Sheet): Sheet {
  const flip = (vector: Vector3): Vector3 => vector.clone().setX(-vector.x);
  // 鏡射以後繞向反過來：每個三角形的角倒著排。
  return sheet.map((own, index) => {
    const corner = sheet[index - 2 * (index % 3) + 2] ?? own;
    return { ...corner, at: flip(corner.at), normal: flip(corner.normal) };
  });
}

export function sheetGeometry(sheet: Sheet): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(sheet.flatMap(({ at }) => at.toArray())), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(sheet.flatMap(({ normal }) => normal.toArray())), 3));
  geometry.setIndex([...sheet.keys()]);
  return geometry;
}

/** 還沒修圓的凸多邊形：每個角的 u、v 與圓角的大小。 */
type Corners = readonly (readonly [u: number, v: number, radiusM: number])[];

/** 凸多邊形的每個角修圓，一個角分 count 段（0 = 尖角）。 */
export function rounded(corners: Corners, count: number): Outline {
  return corners.flatMap(([u, v, radiusM], index): (readonly [number, number])[] => {
    if (radiusM === 0 || count === 0) {
      return [[u, v]];
    }
    const toward = (other: number): readonly [number, number] => {
      const [toU, toV] = corners[(other + corners.length) % corners.length] ?? [u, v];
      const share = radiusM / Math.hypot(toU - u, toV - v);
      return [u + (toU - u) * share, v + (toV - v) * share];
    };
    const [fromU, fromV] = toward(index - 1);
    const [toU, toV] = toward(index + 1);
    return steps(0, 1, count).map((t) => [
      (1 - t) ** 2 * fromU + 2 * t * (1 - t) * u + t ** 2 * toU,
      (1 - t) ** 2 * fromV + 2 * t * (1 - t) * v + t ** 2 * toV,
    ]);
  });
}

/** 四個角都一樣圓的長方形。 */
export function roundedBox(u0: number, u1: number, v0: number, v1: number, radiusM: number, count: number): Outline {
  return rounded([[u0, v0, radiusM], [u1, v0, radiusM], [u1, v1, radiusM], [u0, v1, radiusM]], count);
}

/** 小零件（燈罩、門把、鉸鏈）的輪廓：中心在 (u, v)、半寬、半高；high 修圓角，low 是直角的。 */
export function tab(u: number, v: number, halfU: number, halfV: number, radiusM: number, detail: VehicleDetail): Outline {
  return roundedBox(u - halfU, u + halfU, v - halfV, v + halfV, detail === 'high' ? radiusM : 0, 1);
}

/** 圓形或橢圓的輪廓。 */
export function disc(u: number, v: number, radiusU: number, radiusV: number, segments: number): Outline {
  return steps(0, 2 * Math.PI, segments)
    .slice(1)
    .map((angleRad) => [u + radiusU * Math.cos(angleRad), v + radiusV * Math.sin(angleRad)]);
}

/** 有號面積：逆時針是正的。 */
function areaOf(points: Outline): number {
  return points.reduce((sum, [u, v], index) => {
    const [nextU, nextV] = points[(index + 1) % points.length] ?? [u, v];
    return sum + (u * nextV - nextU * v) / 2;
  }, 0);
}

/** 整圈往內縮 byM（負的往外放）；點數不變。 */
export function inset(outline: Outline, byM: number): Outline {
  const turn = Math.sign(areaOf(outline));
  /** 從第 index 點出發的那一邊，朝內的單位法線。 */
  const inward = (index: number): readonly [number, number] => {
    const [u, v] = outline[(index + outline.length) % outline.length] ?? [0, 0];
    const [toU, toV] = outline[(index + 1) % outline.length] ?? [0, 0];
    const length = Math.hypot(toU - u, toV - v);
    return [(-turn * (toV - v)) / length, (turn * (toU - u)) / length];
  };
  return outline.map(([u, v], index) => {
    const [a, b] = [inward(index - 1), inward(index)];
    const share = byM / (1 + a[0] * b[0] + a[1] * b[1]);
    return [u + (a[0] + b[0]) * share, v + (a[1] + b[1]) * share];
  });
}

/** 沿著輪廓內側 widthM 寬的一圈，一邊一個四邊形：[外, 外的下一點, 內的下一點, 內]。 */
function ringQuads(outline: Outline, widthM: number): Outline[] {
  const inner = inset(outline, widthM);
  return outline.map((corner, index) => {
    const next = (index + 1) % outline.length;
    return [corner, outline[next] ?? corner, inner[next] ?? corner, inner[index] ?? corner];
  });
}

/** 長邊每隔 RIM_STEP_M 多一個點：洞口的斜邊才跟得上鈑金的弧度。 */
function subdivided(outline: Outline): Outline {
  return outline.flatMap(([u, v], index): Outline => {
    const [toU, toV] = outline[(index + 1) % outline.length] ?? [u, v];
    const count = Math.ceil(Math.hypot(toU - u, toV - v) / RIM_STEP_M);
    return steps(0, 1, count).slice(0, -1).map((t) => [u + (toU - u) * t, v + (toV - v) * t]);
  });
}

function between(a: Corner, b: Corner, t: number): Corner {
  return {
    at: a.at.clone().lerp(b.at, t),
    normal: a.normal.clone().lerp(b.normal, t).normalize(),
    u: a.u + (b.u - a.u) * t,
    v: a.v + (b.v - a.v) * t,
  };
}

/** 一條線把多邊形分成兩半：asideOf 是正的那一半、負的那一半；線上的點兩邊都有。 */
function split(polygon: readonly Corner[], asideOf: (corner: Corner) => number): [Corner[], Corner[]] {
  const near: Corner[] = [];
  const far: Corner[] = [];
  polygon.forEach((corner, index) => {
    const next = polygon[(index + 1) % polygon.length] ?? corner;
    const [here, there] = [asideOf(corner), asideOf(next)];
    if (here >= 0) {
      near.push(corner);
    }
    if (here <= 0) {
      far.push(corner);
    }
    if (here * there < 0) {
      const crossing = between(corner, next, here / (here - there));
      near.push(crossing);
      far.push(crossing);
    }
  });
  return [near, far];
}

const isSliver = (polygon: readonly Corner[]): boolean => Math.abs(areaOf(polygon.map(({ u, v }) => [u, v]))) < SLIVER_M2;

/** 凸多邊形拆成三角形。 */
function fan(polygon: readonly Corner[]): Corner[] {
  const [hub] = polygon;
  return hub === undefined
    ? []
    : polygon.slice(1, -1).flatMap((corner, index) => {
        const triangle = [hub, corner, polygon[index + 2] ?? corner];
        return isSliver(triangle) ? [] : triangle;
      });
}

/** 沿著凸多邊形把一片鈑金切成裡外兩塊；切口上的位置與法線照原來的三角形內插。 */
export function cut(sheet: Sheet, outline: Outline): { inside: Sheet; outside: Sheet } {
  const turn = Math.sign(areaOf(outline));
  const lines = outline.map(([u, v], index) => {
    const [toU, toV] = outline[(index + 1) % outline.length] ?? [u, v];
    const length = turn * Math.hypot(toU - u, toV - v);
    return (corner: Corner): number => {
      const asideM = ((toU - u) * (corner.v - v) - (toV - v) * (corner.u - u)) / length;
      return Math.abs(asideM) < ON_LINE_M ? 0 : asideM;
    };
  });
  const inside: Corner[] = [];
  const outside: Corner[] = [];
  for (let first = 0; first < sheet.length; first += 3) {
    const triangle = sheet.slice(first, first + 3);
    // 多半的三角形離輪廓很遠：整個在某一條線的外側就不必切。
    const isFar = lines.some((asideOf) => triangle.every((corner) => asideOf(corner) <= 0));
    const hole = isFar ? [] : lines.reduce<Corner[]>((kept, asideOf) => split(kept, asideOf)[0], triangle);
    if (isSliver(hole)) {
      outside.push(...triangle);
      continue;
    }
    inside.push(...fan(hole));
    // 只沿著真的圍住洞口的那幾條線切：別條線的延長線不必把鈑金切碎。
    let rest: Corner[] = triangle;
    for (const asideOf of lines.filter((line) => hole.filter((corner) => line(corner) === 0).length > 1)) {
      const [near, far] = split(rest, asideOf);
      outside.push(...fan(far));
      rest = near;
    }
  }
  return { inside, outside };
}

/**
 * 一片正在加工的鈑金：每一步切走、推動或描上去一塊，別的材質收在 pieces。
 * low 不切也不推：洞、凹板、彩繪全部描在原來的鈑金上，面數少一半以上，隔幾公尺看是一樣的。
 */
export class Bodywork {
  readonly pieces: Pieces = [];

  constructor(
    readonly place: Place,
    private sheet: Sheet,
    readonly detail: VehicleDetail,
  ) {}

  add(look: Look, ...shapes: readonly (Sheet | BufferGeometry)[]): this {
    for (const shape of shapes) {
      const geometry = shape instanceof BufferGeometry ? shape : sheetGeometry(shape);
      this.pieces.push(typeof look === 'number' ? ['cargo', tinted(geometry, look)] : [look, geometry]);
    }
    return this;
  }

  /** 照著鈑金起伏描上去的一片，鈑金不切開。 */
  lay(outline: Outline, look: Look, proudM: number = LAID.line): this {
    return this.add(look, lifted(cut(this.sheet, outline).inside, proudM));
  }

  /** 沿著輪廓一圈的門縫；輪廓可以有凹進去的地方。 */
  gap(outline: Outline, widthM = GAP_M): this {
    for (const quad of ringQuads(outline, widthM)) {
      this.lay(quad, 'trim');
    }
    return this;
  }

  /** 彩繪：烤漆外面的一層膜。烤漆留著不切：停放的車只有烤漆投影子，切掉的地方陽光會從擋風玻璃穿過來，在影子裡漏成一條亮線。 */
  dye(outline: Outline, look: Look): this {
    return this.lay(outline, look, LAID.film);
  }

  /** 沖壓：輪廓裡的一塊推出來 proudM（負的凹進去），四周 lipM 寬的斜邊。斜邊與底可以換成別的材質（燈座、水箱罩）；底是 null 就留一個洞。 */
  press(outline: Outline, lipM: number, proudM: number, wall: Look = 'paint', floor: Look | null = wall): this {
    if (this.detail === 'low') {
      return wall === 'paint' ? this.shade(outline, lipM, proudM) : this.lay(outline, floor ?? wall, LAID.film);
    }
    // 凹進去的底一直鋪到輪廓邊、墊在斜邊後面：斜邊順著真正的曲面，鈑金是折面，兩者之間的細縫才不會看穿車身。
    const inside = this.take(outline);
    const face = proudM < 0 ? inside : cut(inside, inset(outline, lipM)).inside;
    const rim = subdivided(outline);
    for (const [look, sheet] of [[wall, createLip(this.place, rim, inset(rim, lipM), 0, proudM)], [floor, lifted(face, proudM)]] as const) {
      // 還是烤漆的留在鈑金上，後面的步驟才切得到。
      if (look === 'paint') {
        this.sheet = [...this.sheet, ...sheet];
      } else if (look !== null) {
        this.add(look, sheet);
      }
    }
    return this;
  }

  /** 開一扇窗：frameM 寬的黑框與鈑金齊平，裡面的玻璃陷進去 depthM。 */
  glaze(corners: Corners, frameM: number, depthM: number): this {
    const bends = this.detail === 'high' ? 3 : 1;
    // 先縮小再修圓：修圓的銳角往內縮會打結。
    const within = (byM: number): Outline =>
      rounded(inset(corners.map(([u, v]) => [u, v]), byM).map(([u, v], index) => [u, v, Math.max((corners[index]?.[2] ?? 0) - byM, 0.012)]), bends);
    const [outline, opening] = [rounded(corners, bends), within(frameM)];
    if (this.detail === 'low') {
      return this.lay(outline, 'trim', LAID.film).lay(opening, 'glass', 2 * LAID.film);
    }
    const { inside, outside } = cut(this.take(outline), opening);
    this.add('trim', outside);
    if (depthM === 0) {
      return this.add('glass', inside);
    }
    return this.add('trim', createLip(this.place, opening, within(frameM + 0.004), 0, -depthM)).add('glass', lifted(inside, -depthM));
  }

  /** 加工完：剩下的鈑金，加上別的材質。 */
  finish(): Pieces {
    return [['paint', sheetGeometry(this.sheet)], ...this.pieces];
  }

  /** 切下輪廓裡的一塊，鈑金上留下洞。 */
  private take(outline: Outline): Sheet {
    const { inside, outside } = cut(this.sheet, outline);
    this.sheet = outside;
    return inside;
  }

  /** 省面的沖壓：只在斜邊的位置描一圈烤漆，法線照著斜邊的坡度傾斜，光影就像真的。 */
  private shade(outline: Outline, lipM: number, proudM: number): this {
    for (const quad of ringQuads(outline, lipM)) {
      const [outer, inner] = [quad[0], quad[3]].map((corner) => new Vector3(...this.place(corner?.[0] ?? 0, corner?.[1] ?? 0, 0)));
      const inward = (inner ?? new Vector3()).sub(outer ?? new Vector3()).normalize();
      const lip = lifted(cut(this.sheet, quad).inside, LAID.relief);
      this.add('paint', lip.map((corner) => ({ ...corner, normal: corner.normal.clone().addScaledVector(inward, -proudM / lipM).normalize() })));
    }
    return this;
  }
}

/** 曲面做成貼東西用的 Place：凸出量沿曲面的法線，朝車外（遠離車身裡的一根軸）。 */
export function alongNormal(point: (u: number, v: number) => Point3): Place {
  const stepM = 0.004;
  const minus = (a: Point3, b: Point3): Vector3 => new Vector3(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  return (u, v, proudM) => {
    const at = point(u, v);
    if (proudM === 0) {
      return at;
    }
    const normal = minus(point(u + stepM, v), point(u - stepM, v)).cross(minus(point(u, v + stepM), point(u, v - stepM))).normalize();
    const outward = minus(at, [0, 0.6, Math.min(Math.max(at[2], -2), 2.2)]);
    normal.multiplyScalar(normal.dot(outward) < 0 ? -proudM : proudM);
    return [at[0] + normal.x, at[1] + normal.y, at[2] + normal.z];
  };
}
