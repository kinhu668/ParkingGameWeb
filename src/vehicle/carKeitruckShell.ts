// 平頭車共用的工具（輕型卡車、兩噸箱型貨車）：駕駛室的曲面、描在曲面上的東西，以及折出來的鋼板與型材。
// 駕駛室俯視是前面兩角收圓的方盒，每個高度各有自己的車頭位置與半寬；窗、燈、門縫都描在同一個曲面上。
import { BufferAttribute, BufferGeometry, PlaneGeometry, ShapeUtils, Vector2, Vector3 } from 'three';
import { createPlate, merged, normalized, steps } from './carFittings';
import type { Place } from './carModelKit';
import type { CarModelPart, CarModelParts, CarModelWheel } from './carModelParts';
import { spline } from './carShell';
import type { Uv } from './carSurferKit';
import { FacetBuilder, type Point3 } from './facetBuilder';
import { createLip, createPad, inset, sheetGeometry, type Bodywork, type Outline, type Pieces } from './vanSheet';

export interface CabCurves {
  /** 高度 v 的車頭中線、圓角走完（變成側面）的 z，以及車頭、側面的半寬（側面的台階不繞到車頭）。 */
  readonly frontZ: (v: number) => number;
  readonly sideZ: (v: number) => number;
  readonly noseX: (v: number) => number;
  readonly halfX: (v: number) => number;
  /** 側面鼓出來多少（輪拱的喇叭口）。 */
  readonly bulge: (z: number, v: number) => number;
  /** 這一點往上抬多少：車頂往後升、中間鼓起來。 */
  readonly lift: (x: number, v: number, z: number) => number;
  /** 車身裡的一點：鈑金的正面都背對它。 */
  readonly inside: Point3;
}

export interface CabPlaces {
  /** 車頭：u 是從中線沿外緣走多遠（左邊是負的），v 是高度。 */
  readonly nose: Place;
  /** 右側面：u 是 z，v 是高度。 */
  readonly side: Place;
  /** 車頂，高度 v 固定在 topV：u 是 x，v 是 z。 */
  readonly roof: (topV: number) => Place;
  /** 車頭上 (x, v)、圓角上 (z, v) 這一點的 u。 */
  readonly uAtX: (x: number, v: number) => number;
  readonly uAtZ: (z: number, v: number) => number;
}

/** 俯視的圓角是四次的超橢圓：正面幾乎是平的，轉角集中。turn 0 是中線、π/2 是側面；往外、往後各走到哪裡（0–1）。 */
function bend(turn: number): readonly [out: number, back: number] {
  const size = (Math.sin(turn) ** 4 + Math.cos(turn) ** 4) ** 0.25;
  return [Math.sin(turn) / size, 1 - Math.cos(turn) / size];
}

/** 曲面做成貼東西用的 Place：凸出量沿曲面的法線，背對車身裡的一點。 */
export function raisedFrom(point: (u: number, v: number) => Point3, inside: Point3): Place {
  const stepM = 0.004;
  const at = (u: number, v: number): Vector3 => new Vector3(...point(u, v));
  return (u, v, proudM) => {
    if (proudM === 0) {
      return point(u, v);
    }
    const here = at(u, v);
    const normal = at(u + stepM, v).sub(at(u - stepM, v)).cross(at(u, v + stepM).sub(at(u, v - stepM))).normalize();
    const outward = here.clone().sub(new Vector3(...inside));
    return here.addScaledVector(normal, normal.dot(outward) < 0 ? -proudM : proudM).toArray();
  };
}

/** @param refV 沿外緣的距離以哪個高度的外緣為準 */
export function createCabPlaces({ frontZ, sideZ, noseX, halfX, bulge, lift, inside }: CabCurves, refV: number): CabPlaces {
  const [halfM, cornerM] = [noseX(refV), sideZ(refV) - frontZ(refV)];
  const turns = steps(0, Math.PI / 2, 64);
  let along = 0;
  const walked = turns.map((turn, index): readonly [number, number] => {
    const [[x0, z0], [x1, z1]] = [bend(turns[index - 1] ?? 0), bend(turn)];
    along += Math.hypot(halfM * (x1 - x0), cornerM * (z1 - z0));
    return [along, turn];
  });
  const turnAt = spline(walked);
  const alongAt = spline(walked.map(([alongM, turn]) => [turn, alongM]));
  const lifted = ([x, v, z]: Point3): Point3 => [x, v + lift(x, v, z), z];
  /** 超橢圓的一個座標換另一個。 */
  const other = (share: number): number => Math.max(0, 1 - share ** 4) ** 0.25;
  const into = (z: number, v: number): number => Math.min(1, Math.max(0, (z - frontZ(v)) / (sideZ(v) - frontZ(v))));
  return {
    nose: raisedFrom((u, v) => {
      const [out, back] = bend(turnAt(Math.abs(u)));
      return lifted([Math.sign(u) * out * noseX(v), v, frontZ(v) + back * (sideZ(v) - frontZ(v))]);
    }, inside),
    side: raisedFrom((z, v) => lifted([(halfX(v) + bulge(z, v)) * other(1 - into(z, v)), v, z]), inside),
    roof: (topV) => raisedFrom((x, z) => lifted([x, topV, z]), inside),
    uAtX: (x, v) => {
      const share = Math.min(1, Math.abs(x) / noseX(v));
      return Math.sign(x) * alongAt(Math.atan2(share, other(share)));
    },
    uAtZ: (z, v) => {
      const share = 1 - into(z, v);
      return alongAt(Math.atan2(other(share), share));
    },
  };
}

/** 折線每隔 stepM 多一個點：繞過車角時才跟得上曲面。 */
export function fine(path: Outline, stepM = 0.07): Outline {
  return path.flatMap(([u, v], index): Outline => {
    const [toU, toV] = path[index + 1] ?? [u, v];
    const count = Math.max(1, Math.ceil(Math.hypot(toU - u, toV - v) / stepM));
    return steps(0, 1, count).slice(0, -1).map((t) => [u + (toU - u) * t, v + (toV - v) * t]);
  });
}

/** 頭尾相接的輪廓。 */
export const fineLoop = (outline: Outline): Outline => fine([...outline, ...outline.slice(0, 1)]).slice(0, -1);

/** 描在鈑金上的一條細縫，一段一個四邊形。 */
export function line(work: Bodywork, path: readonly Uv[], widthM = 0.006): void {
  path.slice(1).forEach(([u1, v1], index) => {
    const [u0, v0] = path[index] ?? [u1, v1];
    const half = widthM / 2 / Math.hypot(u1 - u0, v1 - v0);
    const [alongU, alongV] = [(v0 - v1) * half, (u1 - u0) * half];
    work.lay([[u0 - alongU, v0 - alongV], [u1 - alongU, v1 - alongV], [u1 + alongU, v1 + alongV], [u0 + alongU, v0 + alongV]], 'trim');
  });
}

/** 燈座裡的一顆燈：wallM 寬的鍍鉻反射碗，中間是微微鼓起的透鏡。 */
export function createReflector(place: Place, outline: Outline, wallM: number): Pieces {
  const lens = inset(outline, wallM);
  return [
    ['chrome', sheetGeometry(createLip(place, outline, lens, 0.022, 0.004))],
    ['headlight', sheetGeometry(createPad(place, lens, 0.004, 0.013, 0.4 * wallM))],
  ];
}

/** 看不見的一小片玻璃，藏在車身或貨物裡：著色器照全部玻璃的前後範圍算座椅的位置，短短的駕駛室要補到這裡才坐得下。 */
export const createCabinMark = (x: number, yM: number, zM: number): Pieces[number] => ['glass', new PlaneGeometry(0.01, 0.01).translate(x, yM, zM)];

/** 側窗的晴雨窗：外緣 frame 貼著門框，裡緣 brim 離開玻璃。 */
export function createVisor(place: Place, frame: readonly Uv[], brim: readonly Uv[]): BufferGeometry {
  const row = (share: number, outM: number): Point3[] =>
    frame.map(([z, v], index) => {
      const [toZ, toV] = brim[index] ?? [z, v];
      return place(z + share * (toZ - z), v + share * (toV - v), outM);
    });
  return new FacetBuilder().grid([row(0, 0.001), row(0.5, 0.013), row(0.9, 0.016), row(1, 0.014)], [1, 0, 0]).build();
}

/** 車牌掛在哪裡：牌面中心的 x 與高度、字的 z、朝前（−1）或朝後（1）。 */
export interface PlateMount {
  readonly x: number;
  readonly yM: number;
  readonly zM: number;
  readonly outwardZ: 1 | -1;
}

/** 依材質分區併成一台車。 @param wheelXs 右前輪、右後輪輪心的 x */
export function assembled(pieces: Pieces, plates: readonly PlateMount[], wheel: Omit<CarModelWheel, 'centers'>, wheelXs: readonly [number, number], axlesZM: readonly [number, number]): CarModelParts {
  const mounted = (text: string): { plate: BufferGeometry; text: BufferGeometry }[] =>
    plates.map(({ x, yM, zM, outwardZ }) => {
      const { plate, text: letters } = createPlate(text, yM, zM, outwardZ);
      return { plate: plate.translate(x, 0, 0), text: letters.translate(x, 0, 0) };
    });
  const byPart = new Map<CarModelPart, BufferGeometry[]>();
  for (const [part, geometry] of [...pieces, ...mounted('').map(({ plate }): Pieces[number] => ['plate', plate])]) {
    byPart.set(part, [...(byPart.get(part) ?? []), normalized(geometry)]);
  }
  return {
    body: new Map([...byPart].map(([part, geometries]) => [part, merged(geometries)])),
    wheel: { ...wheel, centers: [[wheelXs[0], wheel.radiusM, axlesZM[0]], [wheelXs[1], wheel.radiusM, axlesZM[1]]] },
    plateText: (text) => merged(mounted(text).map((plate) => plate.text)),
  };
}

/** 型材的斷面放在哪個平面上：x、z 的斷面是 [往前, 高度]、[x, 高度]；y（直立的）是 [x, 往前]。 */
type Axis = 'x' | 'y' | 'z';

/**
 * 折出來的鋼板或型材：斷面沿 axis 從 from 拉到 to。
 * 窄的一面（圓角、倒角）兩端的法線借旁邊寬的那一面，光影就在那裡滑過去；一樣寬的兩面之間、沖壓的台階是硬邊。
 * @param shape closed 頭尾相接、兩端封起來；sleeve 頭尾相接、兩端不封；open 一條鋼板，只看得到走向的右手邊
 */
export function folded(axis: Axis, outline: Outline, from: number, to: number, shape: 'closed' | 'sleeve' | 'open' = 'closed'): BufferGeometry {
  const flat = outline.map(([u, v]) => new Vector2(u, v));
  const points = shape !== 'open' && ShapeUtils.isClockWise(flat) ? flat.reverse() : flat;
  const count = shape === 'open' ? points.length - 1 : points.length;
  const faces = Array.from({ length: count }, (_, index) => {
    const [a, b] = [points[index] ?? new Vector2(), points[(index + 1) % points.length] ?? new Vector2()];
    const along = b.clone().sub(a);
    return { a, b, lengthM: along.length(), normal: new Vector2(along.y, -along.x).normalize() };
  });
  type Face = (typeof faces)[number];
  const wraps = shape !== 'open';
  const near = (index: number): Face | undefined => faces[index] ?? (wraps ? faces[(index + count) % count] : undefined);
  /** 前後兩面朝同一個方向，中間這一面就是台階，不是圓角。 */
  const isStep = (index: number): boolean => (near(index - 1)?.normal.dot(near(index + 1)?.normal ?? new Vector2()) ?? 0) > 0.95;
  const shared = (own: Face, beside: Face | undefined): Vector2 => {
    if (beside === undefined || own.lengthM > 2 * beside.lengthM) {
      return own.normal;
    }
    if (beside.lengthM > 2 * own.lengthM) {
      return beside.normal;
    }
    return own.normal.dot(beside.normal) > 0.76 ? own.normal.clone().add(beside.normal).normalize() : own.normal;
  };
  const positions: number[] = [];
  const normals: number[] = [];
  const put = (point: Vector2, alongM: number, normal: Point3): void => {
    positions.push(point.x, point.y, alongM);
    normals.push(...normal);
  };
  faces.forEach((face, index) => {
    const [start, end] = isStep(index) ? [face.normal, face.normal] : [shared(face, near(index - 1)), shared(face, near(index + 1))];
    for (const [point, normal, alongM] of [[face.a, start, from], [face.b, end, from], [face.b, end, to], [face.a, start, from], [face.b, end, to], [face.a, start, to]] as const) {
      put(point, alongM, [normal.x, normal.y, 0]);
    }
  });
  if (shape === 'closed') {
    for (const corners of ShapeUtils.triangulateShape(points, [])) {
      corners.forEach((corner) => put(points[corner] ?? new Vector2(), to, [0, 0, 1]));
      [...corners].reverse().forEach((corner) => put(points[corner] ?? new Vector2(), from, [0, 0, -1]));
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(normals), 3));
  geometry.setIndex([...Array(positions.length / 3).keys()]);
  return axis === 'x' ? geometry.rotateY(Math.PI / 2) : axis === 'y' ? geometry.rotateX(-Math.PI / 2) : geometry;
}
