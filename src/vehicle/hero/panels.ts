// 鈑金：曲面上的線圍成一塊，切成三角形，邊緣倒角、往裡折，隔壁的板子之間留真的縫。
// 線由相鄰的兩塊板子共用，每塊各退半條縫，縫寬就到處一樣。
import type { Bucket } from './bucket';
import { cast, settle, type Chart, type Field, type Ray, type SurfacePoint } from './surface';
import { triangulate } from './triangulate';

/** 切多細：一條邊最長、兩端法線最多差多少、再彎也不切得比這短、倒角的半徑（0 是不倒角）。 */
export interface Grain {
  readonly edgeM: number;
  readonly turnRad: number;
  readonly finestM: number;
  readonly bevelM: number;
}

export const FINE_GRAIN: Grain = { edgeM: 0.05, turnRad: 0.09, finestM: 0.005, bevelM: 0.002 };
export const COARSE_GRAIN: Grain = { edgeM: 0.22, turnRad: 0.3, finestM: 0.03, bevelM: 0 };
/** 霧面的塑膠（保險桿）：高光是柔的，切粗一點也看不出來。 */
export const SATIN_GRAIN: Grain = { edgeM: 0.08, turnRad: 0.14, finestM: 0.008, bevelM: 0.002 };
/** 車內的襯：霧面的布看不出稜角，邊緣照外面的線走，中間切粗一點。 */
export const LINING_GRAIN: Grain = { edgeM: 0.12, turnRad: 0.14, finestM: 0.01, bevelM: 0 };

/** 曲面上的一條線。 */
export type SurfaceLine = readonly SurfacePoint[];

/** 圖表上的平面座標。 */
export type FlatKnot = readonly [number, number];

/** 線上的一點，連同指向材料那一側的方向（轉角處加長，平移後邊才平行）。 */
interface Edge {
  readonly at: SurfacePoint;
  readonly inX: number;
  readonly inY: number;
  readonly inZ: number;
  readonly corner?: Corner;
}

/**
 * 轉角附近的點：往材料裡退 limitM 就碰到轉角的平分線了，再退下去大家一起沿平分線走（每退 1 m 走 shift），
 * 線才不會翻過來打結。limitM 的正負號：正的是材料在角裡面，負的是在外面。
 */
interface Corner {
  readonly limitM: number;
  readonly shift: Triple;
}

type Triple = readonly [number, number, number];

/** 圍成一圈的線：從外面看逆時針，材料在左手邊（圈裡面）；洞用 around() 反過來，材料在圈外。 */
export type Loop = readonly Edge[];

/** 邊緣斷面上的一點：往材料裡退多少、往車內沉多少、法線從曲面往外側倒幾度。 */
export type ProfilePoint = readonly [insetM: number, depthM: number, leanDeg: number];

/** fill 的選項，見那裡的說明。 */
interface FillOptions {
  readonly inward?: boolean;
  readonly folds?: readonly SurfaceLine[];
}

/** 板縫的一半（每台車的縫都是 4 公釐）：板子的邊離圖上畫的線這麼遠。 */
export const HALF_GAP_M = 0.002;

/** 縫裡的板子：漆面只有邊上這麼深，再往裡是黑的，並往隔壁底下伸出一片擋光。 */
export const PAINTED_EDGE_M = 0.004;
const DARK_WALL_M = 0.013;
const DARK_FLANGE_M = 0.009;
/** 離轉角這麼遠以外的點，退縮時碰不到平分線。 */
const CORNER_REACH_M = 0.04;
/** 兩條線的端點差這麼多以內算接上。 */
const JOINT_M = 0.004;
/** 摺線的端點離外框多遠。 */
const FOLD_ROOM_M = 0.003;
const PROBES = 7;
const PROBE_STEP_M = 0.03;

export class Skin {
  private readonly ray: Ray = new Float64Array(6);

  constructor(
    private readonly field: Field,
    readonly grain: Grain,
  ) {}

  /** 近看用的細分：有倒角、燈裡有東西。 */
  get fine(): boolean {
    return this.grain.bevelM > 0;
  }

  /** 圖表上 (u, v) 那一點在車身上的哪裡。 */
  spot(chart: Chart, u: number, v: number): SurfacePoint {
    chart.ray(u, v, this.ray);
    return this.hit(chart.reachM);
  }

  private hit(guess: number): SurfacePoint {
    const ray = this.ray;
    const reach = cast(this.field, ray, guess);
    return settle(
      this.field,
      ray[0]! + reach * ray[3]!,
      ray[1]! + reach * ray[4]!,
      ray[2]! + reach * ray[5]!,
    );
  }

  /** 圖表上的平滑曲線，貼到車身上；兩個點就是直線。節點可以直接給車身上的點（線與線的交會處）。 */
  trace(chart: Chart, knots: readonly (FlatKnot | SurfacePoint)[]): SurfaceLine {
    const path = smoothPath(
      knots.map((knot) => ('nx' in knot ? chart.flat(knot.x, knot.y, knot.z) : knot)),
    );
    const line: SurfacePoint[] = [];
    const point = (t: number): SurfacePoint => {
      const [u, v] = path.at(t);
      return this.spot(chart, u, v);
    };
    const refine = (from: number, start: SurfacePoint, to: number, end: SurfacePoint): void => {
      const length = apart(start, end);
      const bend = Math.abs(path.heading(from, to));
      if (
        length > 2 * this.grain.finestM &&
        (length > this.grain.edgeM ||
          between(start, end) > this.grain.turnRad ||
          bend > this.grain.turnRad)
      ) {
        const half = (from + to) / 2;
        const middle = point(half);
        refine(from, start, half, middle);
        refine(half, middle, to, end);
      } else {
        line.push(end);
      }
    };
    let before = point(0);
    line.push(before);
    for (let i = 1; i < knots.length; i += 1) {
      const next = point(i);
      refine(i - 1, before, i, next);
      before = next;
    }
    return line;
  }

  /** 把幾條線首尾相接圍成一圈（方向自己對）；roundM 是每條線起點那個角的圓角半徑，一個數字就全部一樣。 */
  loop(lines: readonly SurfaceLine[], roundM: number | readonly number[]): Loop {
    const chain = joined(lines);
    const count = chain.length;
    const cuts = chain.map((line, i) =>
      cornerCut(
        chain[(i + count - 1) % count]!,
        line,
        typeof roundM === 'number' ? roundM : (roundM[i] ?? 0),
      ),
    );
    const points: SurfacePoint[] = [];
    const corners: [from: number, to: number][] = [];
    chain.forEach((line, i) => {
      const arc = this.fillet(chain[(i + count - 1) % count]!, line, cuts[i]!);
      corners.push([points.length, points.length + arc.length - 1]);
      points.push(...arc, ...trimmed(line, cuts[i]!, cuts[(i + 1) % count]!));
    });
    return cornered(framed(points), corners);
  }

  /** 圖表上的一個矩形（四個角磨圓 roundM）。u 從 0 開始的是跨過中線的矩形的右半。 */
  rect(chart: Chart, [u0, u1]: FlatKnot, [v0, v1]: FlatKnot, roundM: number): Loop {
    const corners = [
      [u0, v0],
      [u1, v0],
      [u1, v1],
      [u0, v1],
    ] as const;
    return this.loop(
      corners.map((corner, i) => this.trace(chart, [corner, corners[(i + 1) % 4]!])),
      roundM,
    );
  }

  /** 圖表上的一個圓。 */
  disc(chart: Chart, u: number, v: number, radiusM: number): Loop {
    const count = this.fine ? 24 : 10;
    return framed(
      Array.from({ length: count }, (_, i) => {
        const angle = (2 * Math.PI * i) / count;
        return this.spot(chart, u + radiusM * Math.cos(angle), v + radiusM * Math.sin(angle));
      }),
    ).ring;
  }

  /**
   * 車身上挖一個 depthM 深的淺盒：四壁與底；從 fromM 那麼深開始（上面是板子自己的折邊）。
   * 板子上的洞比畫的線大半條縫，四壁也退到那裡，中間才不會看穿。
   */
  recess(bucket: Bucket, chart: Chart, loop: Loop, fromM: number, depthM: number): void {
    this.border(bucket, loop, [
      [-HALF_GAP_M, depthM, -90],
      [-HALF_GAP_M, fromM, -90],
    ]);
    this.fill(bucket, chart, loop, [], -HALF_GAP_M, depthM);
  }

  /**
   * 一條一條的稜鏡（燈罩裡面、散熱口）：橫的（沿 u），每條高 pitchM、前後差 reliefM，最淺的地方在 depthM。
   */
  ribs(
    bucket: Bucket,
    chart: Chart,
    [u0, u1]: FlatKnot,
    [v0, v1]: FlatKnot,
    pitchM: number,
    reliefM: number,
    depthM: number,
  ): void {
    const rows = Math.max(1, Math.round((v1 - v0) / pitchM));
    const columns = this.trace(chart, [
      [u0, (v0 + v1) / 2],
      [u1, (v0 + v1) / 2],
    ]).map((p) => chart.flat(p.x, p.y, p.z)[0]);
    const at = (u: number, v: number, depth: number): [number, number, number] => {
      const p = this.spot(chart, u, v);
      return [p.x - p.nx * depth, p.y - p.ny * depth, p.z - p.nz * depth];
    };
    // 從外面看，車頭的圖表 u 是往左走的。
    if (this.mirrors(chart, (u0 + u1) / 2, (v0 + v1) / 2)) {
      columns.reverse();
    }
    const facet = (low: number, lowDepth: number, high: number, highDepth: number): void => {
      const bottom = columns.map((u) => at(u, low, lowDepth));
      const top = columns.map((u) => at(u, high, highDepth));
      for (let i = 0; i + 1 < columns.length; i += 1) {
        bucket.flat(bottom[i]!, bottom[i + 1]!, top[i + 1]!, top[i]!);
      }
    };
    for (let row = 0; row < rows; row += 1) {
      const low = v0 + ((v1 - v0) * row) / rows;
      const high = v0 + ((v1 - v0) * (row + 1)) / rows;
      const ridge = low + 0.3 * (high - low);
      facet(low, depthM + reliefM, ridge, depthM);
      facet(ridge, depthM, high, depthM + reliefM);
    }
  }

  /** 從外面看，圖表的 u → v 是不是順時針（左右相反）。 */
  private mirrors(chart: Chart, u: number, v: number): boolean {
    const step = 1e-3;
    const at = this.spot(chart, u, v);
    const right = this.spot(chart, u + step, v);
    const up = this.spot(chart, u, v + step);
    const [ax, ay, az] = [right.x - at.x, right.y - at.y, right.z - at.z];
    const [bx, by, bz] = [up.x - at.x, up.y - at.y, up.z - at.z];
    return (
      at.nx * (ay * bz - az * by) + at.ny * (az * bx - ax * bz) + at.nz * (ax * by - ay * bx) < 0
    );
  }

  /** 兩條線交會的角磨圓，從角的兩邊各切掉 cut。 */
  private fillet(before: SurfaceLine, after: SurfaceLine, cut: number): SurfacePoint[] {
    const corner = after[0]!;
    if (cut === 0) {
      return [corner];
    }
    const start = along([...before].reverse(), cut);
    const end = along(after, cut);
    const turn = cornerTurn(before, after);
    const steps = Math.max(1, Math.ceil(turn / Math.max(2 * this.grain.turnRad, 0.25)));
    const weight = Math.cos(turn / 2);
    const arc: SurfacePoint[] = [];
    for (let i = 0; i <= steps; i += 1) {
      const t = i / steps;
      const a = (1 - t) * (1 - t);
      const b = 2 * t * (1 - t) * weight;
      const c = t * t;
      const sum = a + b + c;
      arc.push(
        settle(
          this.field,
          (a * start[0] + b * corner.x + c * end[0]) / sum,
          (a * start[1] + b * corner.y + c * end[1]) / sum,
          (a * start[2] + b * corner.z + c * end[2]) / sum,
        ),
      );
    }
    return arc;
  }

  /** 線上的點往材料裡退 insetM（退完拉回曲面上）。 */
  private inset(edge: Edge, insetM: number): SurfacePoint {
    const { at, corner } = edge;
    if (insetM === 0) {
      return at;
    }
    const limit = corner?.limitM ?? insetM;
    const own = limit * insetM > 0 && Math.abs(limit) < Math.abs(insetM) ? limit : insetM;
    const [shiftX, shiftY, shiftZ] = corner?.shift ?? [0, 0, 0];
    const p = settle(
      this.field,
      at.x + edge.inX * own + shiftX * (insetM - own),
      at.y + edge.inY * own + shiftY * (insetM - own),
      at.z + edge.inZ * own + shiftZ * (insetM - own),
    );
    return at.x < 1e-6 ? { ...p, x: 0, nx: 0 } : p;
  }

  /**
   * 沿著線掃一個斷面（倒角、膠條、折邊、輪弧）；斷面從材料裡往外排。
   * open = 線的頭尾不相接（輪弧），兩頭用平面封起來。
   */
  border(bucket: Bucket, loop: Loop, profile: readonly ProfilePoint[], open = false): void {
    const rows = profile.map(([insetM, depthM, leanDeg]) => {
      const lean = (leanDeg * Math.PI) / 180;
      return loop.map((edge) => {
        const p = this.inset(edge, insetM);
        const long = Math.hypot(edge.inX, edge.inY, edge.inZ);
        const up = Math.cos(lean);
        const out = -Math.sin(lean) / long;
        return bucket.vertex(
          p.x - p.nx * depthM,
          p.y - p.ny * depthM,
          p.z - p.nz * depthM,
          p.nx * up + edge.inX * out,
          p.ny * up + edge.inY * out,
          p.nz * up + edge.inZ * out,
        );
      });
    });
    const steps = open ? loop.length - 1 : loop.length;
    for (let r = 0; r + 1 < rows.length; r += 1) {
      const inner = rows[r]!;
      const outer = rows[r + 1]!;
      for (let i = 0; i < steps; i += 1) {
        const next = (i + 1) % loop.length;
        if (loop[i]!.at.x > 1e-6 || loop[next]!.at.x > 1e-6) {
          bucket.quad(inner[i]!, outer[i]!, outer[next]!, inner[next]!);
        }
      }
    }
    if (open) {
      for (const end of [0, loop.length - 1]) {
        const { at, inX, inY, inZ } = loop[end]!;
        // 封口的法線：沿著線、朝外。
        const way = end === 0 ? 1 : -1;
        const normal = unit(
          way * (at.ny * inZ - at.nz * inY),
          way * (at.nz * inX - at.nx * inZ),
          way * (at.nx * inY - at.ny * inX),
        );
        const face = rows.map((row) => bucket.copy(row[end]!, normal));
        for (let k = 1; k + 1 < face.length; k += 1) {
          if (end === 0) {
            bucket.triangle(face[0]!, face[k + 1]!, face[k]!);
          } else {
            bucket.triangle(face[0]!, face[k]!, face[k + 1]!);
          }
        }
      }
    }
  }

  /** 貼在車身上、凸出 proudM 的一片（飾條、門把座）：邊緣磨圓，貼到車身為止。 */
  plate(bucket: Bucket, chart: Chart, outline: Loop, proudM: number): void {
    const round = this.fine ? Math.min(proudM / 2, 0.003) : 0;
    const soft = round * (1 - Math.SQRT1_2);
    this.fill(bucket, chart, outline, [], round, -proudM);
    this.border(
      bucket,
      outline,
      round === 0
        ? [
            [0, -proudM, 90],
            [0, 0.002, 90],
          ]
        : [
            [round, -proudM, 0],
            [soft, soft - proudM, 45],
            [0, round - proudM, 90],
            [0, 0.002, 90],
          ],
    );
  }

  /**
   * 填滿一圈線（holes 是裡面的洞，和外圈一樣逆時針）；整片沉進車身 depthM。
   * insetM 是邊退多少：一個數字，或外框與每個洞各自的。
   * inward = 正面朝車內（內裝）。folds 是曲面上的摺線：三角形的邊沿著它排，窄的摺線才不會鋸齒。
   */
  fill(
    bucket: Bucket,
    chart: Chart,
    outline: Loop,
    holes: readonly Loop[],
    insetM: number | readonly number[],
    depthM: number,
    { inward = false, folds = [] }: FillOptions = {},
  ): void {
    const rings = notched(
      [outline, ...holes.map(around)].map((loop, i) => {
        const inset = typeof insetM === 'number' ? insetM : (insetM[i] ?? 0);
        return loop.map((edge) => this.inset(edge, inset));
      }),
    ).map((ring) => this.closeCentre(chart, ring));
    // 圖表可能是鏡像的（從外面看順時針），三角形就反著收。
    const flat = rings.map((ring) => ring.map((p) => chart.flat(p.x, p.y, p.z)));
    const flipped = area(flat[0]!) < 0;
    if (flipped) {
      rings.forEach((ring) => ring.reverse());
      flat.forEach((ring) => ring.reverse());
    }
    const creases = folds.flatMap((fold) => this.clipped(chart, flat, fold));
    const flatCreases = creases.map((crease) => crease.map((p) => chart.flat(p.x, p.y, p.z)));
    const across = this.cells(chart, flat, flatCreases, 0);
    const up = this.cells(chart, flat, flatCreases, 1);
    const inner = lattice(flat, flatCreases, across.lines, up.lines);
    // 連線時的座標用「第幾格」：彎的地方格子窄、平的地方寬，這樣量每一格都是方的，邊才不會跨過彎處。
    const flatPoints = [...flat.flat(), ...flatCreases.flat(), ...inner];
    const points = new Float64Array(2 * flatPoints.length);
    flatPoints.forEach(([u, v], i) => {
      points[2 * i] = across.count(u);
      points[2 * i + 1] = up.count(v);
    });
    let next = flat.reduce((sum, ring) => sum + ring.length, 0);
    const pairs = creases.flatMap((crease) => {
      const from = next;
      next += crease.length;
      return crease.slice(1).map((_, i) => [from + i, from + i + 1] as const);
    });
    const faces = triangulate(
      points,
      flat.map((ring) => ring.length),
      pairs,
    );
    checkCover(flat, flatPoints, faces);
    const face = inward ? -1 : 1;
    const put = (p: SurfacePoint): number =>
      bucket.vertex(
        p.x - p.nx * depthM,
        p.y - p.ny * depthM,
        p.z - p.nz * depthM,
        face * p.nx,
        face * p.ny,
        face * p.nz,
      );
    const vertices = [...rings, ...creases].flatMap((line) => line.map(put));
    let guess = chart.reachM;
    for (const [u, v] of inner) {
      chart.ray(u, v, this.ray);
      const p = this.hit(guess);
      guess =
        (p.x - this.ray[0]!) * this.ray[3]! +
        (p.y - this.ray[1]!) * this.ray[4]! +
        (p.z - this.ray[2]!) * this.ray[5]!;
      vertices.push(put(p));
    }
    for (let i = 0; i < faces.length; i += 3) {
      const a = vertices[faces[i]!]!;
      const b = vertices[faces[i + 1]!]!;
      const c = vertices[faces[i + 2]!]!;
      if (flipped !== inward) {
        bucket.triangle(a, c, b);
      } else {
        bucket.triangle(a, b, c);
      }
    }
  }

  /**
   * 中線上的那幾段重新取點（x 固定是 0，左右兩半才對得起來）：只留頭尾，
   * 因為外框退縮之後，原來中間的點可能已經跑到頭尾的外面。
   */
  private closeCentre(chart: Chart, ring: readonly SurfacePoint[]): SurfacePoint[] {
    const ends = ring.filter((p, i) => {
      const before = ring[(i + ring.length - 1) % ring.length]!;
      const after = ring[(i + 1) % ring.length]!;
      return Math.max(before.x, p.x, after.x) > 1e-6;
    });
    return ends.flatMap((from, i) => {
      const to = ends[(i + 1) % ends.length]!;
      if (from.x > 1e-6 || to.x > 1e-6) {
        return [from];
      }
      const [u0, v0] = chart.flat(0, from.y, from.z);
      const [u1, v1] = chart.flat(0, to.y, to.z);
      const line = [from];
      const refine = (t0: number, start: SurfacePoint, t1: number, end: SurfacePoint): void => {
        const length = apart(start, end);
        if (length <= 2 * this.grain.finestM) {
          return;
        }
        const t = (t0 + t1) / 2;
        chart.ray(u0 + (u1 - u0) * t, v0 + (v1 - v0) * t, this.ray);
        const middle = { ...this.hit(chart.reachM), x: 0, nx: 0 };
        // 也跟中點比：一階的兩頭可以朝同一個方向。
        const turn = Math.max(between(start, end), between(start, middle), between(middle, end));
        if (length > this.grain.edgeM || turn > this.grain.turnRad) {
          refine(t0, start, t, middle);
          line.push(middle);
          refine(t, middle, t1, end);
        }
      };
      refine(0, from, 1, to);
      return line;
    });
  }

  /** 摺線在外框裡面的那幾段（兩頭離外框一點點）。 */
  private clipped(
    chart: Chart,
    rings: readonly (readonly FlatKnot[])[],
    fold: SurfaceLine,
  ): SurfacePoint[][] {
    const inside = ([u, v]: FlatKnot): boolean =>
      clear(crossings(rings, 1, v), u, FOLD_ROOM_M) && clear(crossings(rings, 0, u), v, FOLD_ROOM_M);
    const flat = fold.map((p) => chart.flat(p.x, p.y, p.z));
    const keep = flat.map(inside);
    /** 從裡面的 a 往外面的 b，走到快碰到外框為止。 */
    const end = (a: FlatKnot, b: FlatKnot): SurfacePoint => {
      let [near, far] = [0, 1];
      const at = (t: number): FlatKnot => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      for (let i = 0; i < 12; i += 1) {
        const t = (near + far) / 2;
        [near, far] = inside(at(t)) ? [t, far] : [near, t];
      }
      return this.spot(chart, ...at(near));
    };
    const pieces: SurfacePoint[][] = [];
    fold.forEach((p, i) => {
      if (!keep[i]) {
        return;
      }
      if (i === 0 || !keep[i - 1]) {
        pieces.push(i === 0 ? [] : [end(flat[i]!, flat[i - 1]!)]);
      }
      const piece = pieces.at(-1)!;
      piece.push(p);
      if (i + 1 < fold.length && !keep[i + 1]) {
        piece.push(end(flat[i]!, flat[i + 1]!));
      }
    });
    // 切出來的端點可能剛好落在下一點上。
    return pieces.map((piece) => piece.filter((p, i) => i === 0 || apart(p, piece[i - 1]!) > 1e-3));
  }

  /**
   * 沿一個方向量曲面走了多遠、轉了幾度，決定格線放哪裡；count 是某個位置在第幾格。
   * 摺線附近的轉彎不算：那裡有摺線自己的點。
   */
  private cells(
    chart: Chart,
    rings: readonly (readonly FlatKnot[])[],
    folds: readonly (readonly FlatKnot[])[],
    axis: 0 | 1,
  ): { readonly lines: readonly number[]; count(at: number): number } {
    const span = (k: 0 | 1): readonly [number, number] => {
      const values = rings[0]!.map((p) => p[k]);
      return [Math.min(...values), Math.max(...values)];
    };
    const [from, to] = span(axis);
    const [sideFrom, sideTo] = span(axis === 0 ? 1 : 0);
    const bins = Math.max(1, Math.ceil((to - from) / PROBE_STEP_M));
    const step = (to - from) / bins;
    const need = new Float64Array(bins).fill(step / this.grain.edgeM);
    for (let k = 0; k < PROBES; k += 1) {
      const side = sideFrom + ((k + 0.5) / PROBES) * (sideTo - sideFrom);
      const inside = crossings(rings, axis === 0 ? 1 : 0, side);
      const folded = crossings(folds, axis === 0 ? 1 : 0, side, false);
      let before: SurfacePoint | undefined;
      let guess = chart.reachM;
      for (let i = 0; i <= bins; i += 1) {
        const at = from + i * step;
        if (!clear(inside, at, 0)) {
          before = undefined;
          continue;
        }
        chart.ray(axis === 0 ? at : side, axis === 0 ? side : at, this.ray);
        const p = this.hit(guess);
        guess = Math.hypot(p.x - this.ray[0]!, p.y - this.ray[1]!, p.z - this.ray[2]!);
        if (before) {
          const length = apart(before, p);
          const onFold = folded.some((fold) => fold > at - 2 * step && fold < at + step);
          const wanted = Math.max(
            length / this.grain.edgeM,
            onFold ? 0 : between(before, p) / this.grain.turnRad,
          );
          need[i - 1] = Math.max(need[i - 1]!, Math.min(wanted, length / this.grain.finestM));
        }
        before = p;
      }
    }
    // 每一格的起點累計到第幾格（取整數格，兩端剛好在外框上）。
    const starts = new Float64Array(bins + 1);
    need.forEach((cells, i) => {
      starts[i + 1] = starts[i]! + cells;
    });
    const scale = Math.ceil(starts[bins]!) / starts[bins]!;
    const lines: number[] = [];
    for (let i = 0; i < bins; i += 1) {
      const next = starts[i + 1]! * scale;
      while (lines.length + 1 < next - 1e-9) {
        const share = (lines.length + 1 - starts[i]! * scale) / (next - starts[i]! * scale);
        lines.push(from + (i + share) * step);
      }
    }
    return {
      lines,
      count: (at) => {
        const cell = (at - from) / step;
        const i = Math.min(Math.max(Math.floor(cell), 0), bins - 1);
        return (starts[i]! + (cell - i) * (starts[i + 1]! - starts[i]!)) * scale;
      },
    };
  }

  /**
   * 一塊鈑金：外框退半條縫、倒角、往裡折、背後擋光。openings 是裡面的洞：
   * 'gap' 和外框一樣留縫（油箱蓋、燈），數字是只折進去那麼深（窗框，裡面另外有膠條與玻璃）。
   */
  panel(
    paint: Bucket,
    dark: Bucket,
    chart: Chart,
    outline: Loop,
    openings: readonly { readonly loop: Loop; readonly edge: 'gap' | number }[],
    gapM: number,
    folds: readonly SurfaceLine[] = [],
  ): void {
    const { bevelM } = this.grain;
    const half = gapM / 2;
    this.fill(
      paint,
      chart,
      outline,
      openings.map(({ loop }) => loop),
      half + bevelM,
      0,
      { folds },
    );
    for (const { loop, edge } of [
      { loop: outline, edge: 'gap' as const },
      ...openings.map((opening) => ({ loop: around(opening.loop), edge: opening.edge })),
    ]) {
      const painted = edge === 'gap' ? PAINTED_EDGE_M : edge;
      if (bevelM > 0) {
        const soft = bevelM * (1 - Math.SQRT1_2);
        // 折進去的那一面，法線只轉 60°：轉滿 90° 會映出地平線，逆光時沿著板縫亮成一串白點。
        this.border(paint, loop, [
          [half + bevelM, 0, 0],
          [half + soft, soft, 45],
          [half, bevelM, 60],
          [half, painted, 60],
        ]);
      }
      if (edge === 'gap') {
        this.seam(dark, loop, gapM);
      }
    }
  }

  /**
   * 板縫的黑邊：漆面折進去之後的黑牆，和往隔壁底下伸出去擋光的一片（flange）。
   * 兩塊板子的擋光片疊在同一個面上，法線一樣，才不會閃出條紋；旁邊沒有板子的就不要那一片。open 和 border 的一樣。
   */
  seam(dark: Bucket, loop: Loop, gapM: number, { open = false, flange = true } = {}): void {
    const half = gapM / 2;
    this.border(
      dark,
      loop,
      [
        [half, this.fine ? PAINTED_EDGE_M : 0, 90],
        [half, DARK_WALL_M, 90],
      ],
      open,
    );
    if (flange) {
      this.border(
        dark,
        loop,
        [
          [half, DARK_WALL_M, 0],
          [-DARK_FLANGE_M, DARK_WALL_M, 0],
        ],
        open,
      );
    }
  }
}

/** 開在中線上的洞（後擋、前擋）在半邊的板子上是一個缺口：併進外框，左右兩半才接得起來。 */
function notched(rings: readonly (readonly SurfacePoint[])[]): (readonly SurfacePoint[])[] {
  const [outline = [], ...holes] = rings;
  let frame = outline;
  const inside: (readonly SurfacePoint[])[] = [];
  for (const hole of holes) {
    if (hole.some((p) => p.x < 1e-6)) {
      frame = [...awayFromCentre(frame), ...awayFromCentre(hole)];
    } else {
      inside.push(hole);
    }
  }
  return [frame, ...inside];
}

/** 從中線出發、繞一圈再回到中線的那一段（兩頭各留一個中線上的點）。 */
function awayFromCentre(ring: readonly SurfacePoint[]): SurfacePoint[] {
  const onCentre = (i: number): boolean => ring[(i + ring.length) % ring.length]!.x < 1e-6;
  const start = ring.findIndex((_, i) => onCentre(i) && !onCentre(i + 1));
  const turned = [...ring.slice(start), ...ring.slice(0, start)];
  const end = turned.findIndex((p, i) => i > 0 && p.x < 1e-6);
  return turned.slice(0, end + 1);
}

/** 同一圈線，材料換到圈外（鈑金上的洞）。 */
export function around(loop: Loop): Loop {
  return [...loop].reverse().map(({ at, inX, inY, inZ, corner }) => ({
    at,
    inX: -inX,
    inY: -inY,
    inZ: -inZ,
    ...(corner && {
      corner: {
        limitM: -corner.limitM,
        shift: [-corner.shift[0], -corner.shift[1], -corner.shift[2]],
      },
    }),
  }));
}

function apart(a: SurfacePoint, b: SurfacePoint): number {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

/** 兩點法線的夾角。 */
function between(a: SurfacePoint, b: SurfacePoint): number {
  return 2 * Math.asin(Math.min(1, Math.hypot(a.nx - b.nx, a.ny - b.ny, a.nz - b.nz) / 2));
}

/** 線的方向自己對：每一條的起點接上一條的終點。 */
function joined(lines: readonly SurfaceLine[]): SurfaceLine[] {
  const ends = (line: SurfaceLine): readonly [SurfacePoint, SurfacePoint] => [
    line[0]!,
    line.at(-1)!,
  ];
  const chain: SurfaceLine[] = [];
  lines.forEach((line, i) => {
    const [start, end] = ends(line);
    let backwards: boolean;
    if (i === 0) {
      const [a, b] = ends(lines[1] ?? line);
      backwards =
        Math.min(apart(start, a), apart(start, b)) < Math.min(apart(end, a), apart(end, b));
    } else {
      const last = chain[i - 1]!.at(-1)!;
      backwards = apart(last, end) < apart(last, start);
    }
    chain.push(backwards ? [...line].reverse() : line);
  });
  chain.forEach((line, i) => {
    const next = chain[(i + 1) % chain.length]!;
    const gap = apart(line.at(-1)!, next[0]!);
    if (gap > JOINT_M) {
      throw new Error(`外框第 ${i} 條線的終點和下一條差 ${(gap * 1000).toFixed(1)} mm`);
    }
  });
  return chain;
}

/** 沿線走 lengthM 到哪裡。 */
function along(line: SurfaceLine, lengthM: number): Triple {
  let left = lengthM;
  for (let i = 0; i + 1 < line.length; i += 1) {
    const a = line[i]!;
    const b = line[i + 1]!;
    const step = apart(a, b);
    if (step >= left) {
      const t = left / step;
      return [a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t];
    }
    left -= step;
  }
  const end = line.at(-1)!;
  return [end.x, end.y, end.z];
}

function lengthOf(line: SurfaceLine): number {
  return line.reduce((sum, p, i) => (i === 0 ? 0 : sum + apart(line[i - 1]!, p)), 0);
}

/** 兩條線交會處轉了幾度（弧度）。 */
function cornerTurn(before: SurfaceLine, after: SurfaceLine): number {
  const corner = after[0]!;
  const reach = Math.min(0.01, 0.5 * lengthOf(before), 0.5 * lengthOf(after));
  const [ax, ay, az] = along([...before].reverse(), reach);
  const [bx, by, bz] = along(after, reach);
  const dot =
    (corner.x - ax) * (bx - corner.x) +
    (corner.y - ay) * (by - corner.y) +
    (corner.z - az) * (bz - corner.z);
  const long =
    Math.hypot(corner.x - ax, corner.y - ay, corner.z - az) *
    Math.hypot(bx - corner.x, by - corner.y, bz - corner.z);
  return Math.acos(Math.min(Math.max(dot / long, -1), 1));
}

/** 磨圓要從角的兩邊各切掉多長；不必磨時是 0。車身中線上的點鏡射後自然相連，也不磨。 */
function cornerCut(before: SurfaceLine, after: SurfaceLine, radiusM: number): number {
  if (radiusM === 0 || after[0]!.x < 1e-6) {
    return 0;
  }
  const turn = cornerTurn(before, after);
  return turn < 0.1
    ? 0
    : Math.min(radiusM * Math.tan(turn / 2), 0.45 * lengthOf(before), 0.45 * lengthOf(after));
}

/** 一條線去掉兩端被圓角吃掉的部分（不含端點）。 */
function trimmed(line: SurfaceLine, headM: number, tailM: number): SurfacePoint[] {
  const total = lengthOf(line);
  let gone = 0;
  return line.filter((p, i) => {
    gone += i === 0 ? 0 : apart(line[i - 1]!, p);
    return i > 0 && i < line.length - 1 && gone > headM + 1e-4 && gone < total - tailM - 1e-4;
  });
}

/** 補上每一點往圈裡的方向，順便轉成從外面看逆時針（turned = 原本是順時針）。 */
function framed(points: readonly SurfacePoint[]): { ring: Edge[]; turned: boolean } {
  let turnX = 0;
  let turnY = 0;
  let turnZ = 0;
  let nx = 0;
  let ny = 0;
  let nz = 0;
  points.forEach((a, i) => {
    const b = points[(i + 1) % points.length]!;
    turnX += a.y * b.z - a.z * b.y;
    turnY += a.z * b.x - a.x * b.z;
    turnZ += a.x * b.y - a.y * b.x;
    nx += a.nx;
    ny += a.ny;
    nz += a.nz;
  });
  const turned = turnX * nx + turnY * ny + turnZ * nz < 0;
  const ring = turned ? [...points].reverse() : points;
  return {
    turned,
    ring: ring.map((at, i) =>
      edgeAt(ring[(i + ring.length - 1) % ring.length]!, at, ring[(i + 1) % ring.length]!),
    ),
  };
}

/** 每個轉角（圓角的頭尾，framed 轉向之前的編號）附近的點記下自己的極限，見 Corner。 */
function cornered(
  { ring, turned }: { ring: readonly Edge[]; turned: boolean },
  corners: readonly (readonly [number, number])[],
): Loop {
  const loop = [...ring];
  const count = ring.length;
  for (const [from, to] of corners) {
    const [first, last] = turned ? [count - 1 - to, count - 1 - from] : [from, to];
    // 轉角兩邊的線往裡的方向（單位長）。
    const [a, b] = [sideOf(ring, first - 1, first), sideOf(ring, last, last + 1)];
    const cos = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    if (cos > 0.99) {
      continue;
    }
    const start = ring[first]!.at;
    const end = ring[last]!.at;
    const turn: Triple = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const shift: Triple = [(a[0] + b[0]) / (1 + cos), (a[1] + b[1]) / (1 + cos), (a[2] + b[2]) / (1 + cos)];
    const across: Triple = [start.x - end.x, start.y - end.y, start.z - end.z];
    /** 圓角半徑，正負號同 limitM；尖角是 0，正負號看線往哪邊轉。 */
    const roundM =
      (across[0] * turn[0] + across[1] * turn[1] + across[2] * turn[2]) / (2 - 2 * cos);
    const before = ring[(first + count - 1) % count]!.at;
    const inside =
      (start.x - before.x) * turn[0] + (start.y - before.y) * turn[1] + (start.z - before.z) * turn[2] < 0;
    const sign = inside ? 1 : -1;
    const slope = Math.sqrt((1 - cos) / (1 + cos));
    if (last > first) {
      for (let i = first; i <= last; i += 1) {
        loop[i] = { ...ring[i]!, corner: { limitM: 0.8 * roundM, shift } };
      }
    }
    // 兩邊線上的點離轉角越遠，越晚才碰到平分線。
    const cutM = Math.abs(roundM) * slope;
    for (const [edge, way] of [
      [first, -1],
      [last, 1],
    ] as const) {
      let gone = cutM;
      for (let k = 1; k < count; k += 1) {
        const i = (edge + way * k + 2 * count) % count;
        gone += apart(ring[i]!.at, ring[(i - way + count) % count]!.at);
        const limitM = 0.95 * (gone / slope - 0.2 * Math.abs(roundM));
        if (limitM > CORNER_REACH_M || corners.some(([p, q]) => {
          const j = turned ? count - 1 - i : i;
          return j >= p && j <= q;
        })) {
          break;
        }
        loop[i] = { ...ring[i]!, corner: { limitM: sign * limitM, shift } };
      }
    }
  }
  return loop;
}

/** i 到 k 那一段線往材料裡的方向（單位長、垂直於線）。 */
function sideOf(ring: readonly Edge[], i: number, k: number): Triple {
  const count = ring.length;
  const a = ring[(i + count) % count]!.at;
  const b = ring[(k + count) % count]!.at;
  const [x, y, z] = [b.x - a.x, b.y - a.y, b.z - a.z];
  return unit(a.ny * z - a.nz * y, a.nz * x - a.nx * z, a.nx * y - a.ny * x);
}

/** 一條開的線當成板子的邊：沿著線走，材料在左手邊（從外面看）。 */
export function openEdge(line: SurfaceLine): Loop {
  return line.map((at, i) => edgeAt(line[Math.max(i - 1, 0)]!, at, line[i + 1] ?? at));
}

/** 線上的一點和前後兩點 → 往材料裡的方向。 */
function edgeAt(before: SurfacePoint, at: SurfacePoint, after: SurfacePoint): Edge {
  let [ax, ay, az] = unit(at.x - before.x, at.y - before.y, at.z - before.z);
  let [bx, by, bz] = unit(after.x - at.x, after.y - at.y, after.z - at.z);
  if (before === at) {
    [ax, ay, az] = [bx, by, bz];
  } else if (after === at) {
    [bx, by, bz] = [ax, ay, az];
  } else if (at.x < 1e-6 && after.x < 1e-6) {
    // 中線上的點：隔壁那一段是鏡像，不是沿著中線走的那一段。
    [bx, by, bz] = [ax < 0 ? -1 : 1, 0, 0];
    [ax, ay, az] = [bx, 0, 0];
  } else if (at.x < 1e-6 && before.x < 1e-6) {
    [ax, ay, az] = [bx < 0 ? -1 : 1, 0, 0];
    [bx, by, bz] = [ax, 0, 0];
  }
  const [tx, ty, tz] = unit(ax + bx, ay + by, az + bz);
  const stretch = 1 / Math.max(Math.sqrt((1 + ax * bx + ay * by + az * bz) / 2), 0.5);
  return {
    at,
    inX: (at.ny * tz - at.nz * ty) * stretch,
    inY: (at.nz * tx - at.nx * tz) * stretch,
    inZ: (at.nx * ty - at.ny * tx) * stretch,
  };
}

function unit(x: number, y: number, z: number): Triple {
  const long = Math.hypot(x, y, z) || 1;
  return [x / long, y / long, z / long];
}

function area(ring: readonly FlatKnot[]): number {
  return ring.reduce((sum, [u, v], i) => {
    const [nextU, nextV] = ring[(i + 1) % ring.length]!;
    return sum + (u * nextV - v * nextU) / 2;
  }, 0);
}

/** 三角形加起來要剛好蓋滿外框；對不上就是退縮之後線打結了（洞離外框比兩邊的倒角還近）。 */
function checkCover(
  rings: readonly (readonly FlatKnot[])[],
  points: readonly FlatKnot[],
  faces: ArrayLike<number>,
): void {
  const wanted = rings.reduce((sum, ring) => sum + area(ring), 0);
  let covered = 0;
  for (let i = 0; i < faces.length; i += 3) {
    covered += Math.abs(area([points[faces[i]!]!, points[faces[i + 1]!]!, points[faces[i + 2]!]!]));
  }
  if (Math.abs(covered - wanted) > 1e-3 * wanted) {
    const [u, v] = rings[0]![0]!;
    throw new Error(
      `板子的線打結了：圖表 (${u.toFixed(3)}, ${v.toFixed(3)}) 開始的那一圈，洞離外框太近，或圓角太小`,
    );
  }
}

/** 外框裡的格點；和外框、摺線太近的不要。 */
function lattice(
  rings: readonly (readonly FlatKnot[])[],
  folds: readonly (readonly FlatKnot[])[],
  across: readonly number[],
  up: readonly number[],
): FlatKnot[] {
  const columns = across.map((u) => ({
    border: crossings(rings, 0, u),
    fold: crossings(folds, 0, u, false),
  }));
  const points: FlatKnot[] = [];
  up.forEach((v, j) => {
    const row = crossings(rings, 1, v);
    const rowFold = crossings(folds, 1, v, false);
    const roomV = 0.4 * spacing(up, j);
    const line: FlatKnot[] = [];
    across.forEach((u, i) => {
      const { border, fold } = columns[i]!;
      const roomU = 0.4 * spacing(across, i);
      if (
        clear(row, u, roomU) &&
        clear(border, v, roomV) &&
        rowFold.every((at) => Math.abs(at - u) > roomU) &&
        fold.every((at) => Math.abs(at - v) > roomV)
      ) {
        line.push([u, v]);
      }
    });
    points.push(...(j % 2 === 0 ? line : line.reverse()));
  });
  return points;
}

/** 一條格線穿過外框（closed）或摺線的位置，由小到大；axis 是被固定的那個座標。 */
function crossings(
  rings: readonly (readonly FlatKnot[])[],
  axis: 0 | 1,
  at: number,
  closed = true,
): number[] {
  const other = axis === 0 ? 1 : 0;
  const found: number[] = [];
  for (const ring of rings) {
    for (let i = 0; i < ring.length - (closed ? 0 : 1); i += 1) {
      const a = ring[i]!;
      const b = ring[(i + 1) % ring.length]!;
      if (a[axis] <= at !== b[axis] <= at) {
        found.push(a[other] + ((b[other] - a[other]) * (at - a[axis])) / (b[axis] - a[axis]));
      }
    }
  }
  return found.sort((a, b) => a - b);
}

/** 在框裡，而且離兩邊都超過 roomM。 */
function clear(found: readonly number[], at: number, roomM: number): boolean {
  for (let i = 0; i + 1 < found.length; i += 2) {
    if (at > found[i]! + roomM && at < found[i + 1]! - roomM) {
      return true;
    }
  }
  return false;
}

function spacing(lines: readonly number[], i: number): number {
  const before = lines[i - 1];
  const after = lines[i + 1];
  const at = lines[i]!;
  return Math.min(at - (before ?? at - 1), (after ?? at + 1) - at);
}

/** 通過每個點、曲率連續的平面曲線（自然三次樣條，參數是第幾個點）。 */
function smoothPath(knots: readonly FlatKnot[]): {
  at(t: number): FlatKnot;
  heading(from: number, to: number): number;
} {
  const chord = knots.map((p, i) =>
    i === 0 ? 0 : Math.hypot(p[0] - knots[i - 1]![0], p[1] - knots[i - 1]![1]),
  );
  const bends = [0, 1].map((axis) =>
    secondDerivatives(
      knots.map((p) => p[axis as 0 | 1]),
      chord,
    ),
  );
  const read = (axis: 0 | 1, t: number, slope: boolean): number => {
    const i = Math.min(Math.floor(t), knots.length - 2);
    const long = chord[i + 1]!;
    const g = t - i;
    const f = 1 - g;
    const a = knots[i]![axis];
    const b = knots[i + 1]![axis];
    const ma = bends[axis]![i]!;
    const mb = bends[axis]![i + 1]!;
    return slope
      ? (b - a) / long + (long * ((1 - 3 * f * f) * ma + (3 * g * g - 1) * mb)) / 6
      : f * a + g * b + (long * long * ((f * f * f - f) * ma + (g * g * g - g) * mb)) / 6;
  };
  return {
    at: (t) => [read(0, t, false), read(1, t, false)],
    heading: (from, to) => {
      // 同一段裡比較兩端的切線；終點落在節點上時往回一點點，才不會讀到下一段。
      const end = to - 1e-9;
      const ax = read(0, from, true);
      const ay = read(1, from, true);
      const bx = read(0, end, true);
      const by = read(1, end, true);
      return Math.atan2(ax * by - ay * bx, ax * bx + ay * by);
    },
  };
}

/** 自然樣條的二階導數（三對角方程）。 */
function secondDerivatives(values: readonly number[], chord: readonly number[]): number[] {
  const count = values.length;
  const bend = new Array<number>(count).fill(0);
  const carry = new Array<number>(count).fill(0);
  for (let i = 1; i + 1 < count; i += 1) {
    const before = chord[i]!;
    const after = chord[i + 1]!;
    const pivot = 2 * (before + after) - before * carry[i - 1]!;
    const jump =
      (values[i + 1]! - values[i]!) / after - (values[i]! - values[i - 1]!) / before;
    carry[i] = after / pivot;
    bend[i] = (6 * jump - before * bend[i - 1]!) / pivot;
  }
  for (let i = count - 2; i > 0; i -= 1) {
    bend[i] = bend[i]! - carry[i]! * bend[i + 1]!;
  }
  return bend;
}
