// 把一塊鈑金的外框（可以有洞）和裡面的格點連成三角形：先切耳朵、再逐點插入並翻邊，
// 結果是限制 Delaunay（外框與摺線的邊固定）。全部在圖表的平面座標裡做，不管 3D。
import { ShapeUtils, Vector2 } from 'three';

/** 平面上的點，x、y 交錯排。 */
export type FlatPoints = Float64Array;

/** 三角形的頂點與對邊的鄰居（第 i 個頂點對面那條邊隔壁的三角形，沒有是 −1）。 */
interface Net {
  readonly corner: Int32Array;
  readonly beside: Int32Array;
  count: number;
}

const WALK_LIMIT = 400;
const FLIP_LIMIT = 200;
/** 切耳朵會丟掉剛好排成一直線的點（車身中線上的），所以先把整張圖彎一點點再切。 */
const BOW = 1e-8;

/**
 * points 的前面是各圈外框的點（rings 是每圈幾個點，第一圈逆時針、其餘是洞、順時針），後面是要插進去的格點。
 * folds 是一定要連起來的點對（摺線）。回傳逆時針的三角形索引。
 */
export function triangulate(
  points: FlatPoints,
  rings: readonly number[],
  folds: readonly (readonly [number, number])[] = [],
): Int32Array {
  const net = cutEars(points, rings);
  const queue: number[] = [];
  for (let t = 0; t < net.count; t += 1) {
    queue.push(t);
  }
  legalize(points, net, queue);
  const border = rings.reduce((sum, ring) => sum + ring, 0);
  let near = 0;
  for (let p = border; p < points.length / 2; p += 1) {
    const inside = locate(points, net, near, p);
    if (inside >= 0) {
      near = inside;
      split(points, net, inside, p, queue);
    }
  }
  if (folds.length > 0) {
    crease(points, net, folds);
  }
  return net.corner.slice(0, net.count * 3);
}

/** 把每一條摺線變成三角形的邊：擋在路上的邊一條一條翻掉，再把旁邊整理好（摺線自己不再翻）。 */
function crease(
  points: FlatPoints,
  net: Net,
  folds: readonly (readonly [number, number])[],
): void {
  const home = new Int32Array(points.length / 2).fill(-1);
  for (let k = 0; k < 3 * net.count; k += 1) {
    home[net.corner[k]!] = Math.floor(k / 3);
  }
  const locked = new Set<number>();
  const touched: number[] = [];
  for (const [from, to] of folds) {
    if (home[from]! < 0 || home[to]! < 0) {
      continue;
    }
    const blocking = crossed(points, net, home, from, to);
    for (let turns = 0; blocking.length > 0 && turns < FLIP_LIMIT; turns += 1) {
      const [a, b] = blocking.shift()!;
      const t = triangleWith(net, home, a, b);
      const i = [0, 1, 2].find((k) => net.corner[3 * t + k] !== a && net.corner[3 * t + k] !== b)!;
      const apex = net.corner[3 * t + i]!;
      const far = flip(points, net, t, i);
      if (far < 0) {
        blocking.push([a, b]);
        continue;
      }
      for (const side of [t, net.beside[3 * t + 1]!]) {
        for (let k = 0; k < 3; k += 1) {
          home[net.corner[3 * side + k]!] = side;
        }
        touched.push(side);
      }
      if (cuts(points, from, to, apex, far)) {
        blocking.push([apex, far]);
      }
    }
    locked.add(edgeKey(from, to));
  }
  legalize(points, net, touched, locked);
}

function edgeKey(a: number, b: number): number {
  return a < b ? a * 0x100000 + b : b * 0x100000 + a;
}

/** 頂點 v 周圍的三角形：先往一邊轉，碰到外框再從頭往另一邊轉。 */
function fan(net: Net, home: Int32Array, v: number): number[] {
  const start = home[v]!;
  const found = [start];
  for (const way of [1, 2]) {
    let t = start;
    do {
      const at = [0, 1, 2].find((k) => net.corner[3 * t + k] === v)!;
      t = net.beside[3 * t + ((at + way) % 3)]!;
      if (t === start) {
        return found;
      }
      if (t >= 0) {
        found.push(t);
      }
    } while (t >= 0);
  }
  return found;
}

/** 有 a–b 這條邊的一個三角形。 */
function triangleWith(net: Net, home: Int32Array, a: number, b: number): number {
  return fan(net, home, a).find((t) =>
    [0, 1, 2].some((k) => net.corner[3 * t + k] === b),
  )!;
}

/** 線段 from–to 有沒有穿過線段 a–b（共用端點不算）。 */
function cuts(points: FlatPoints, from: number, to: number, a: number, b: number): boolean {
  if (a === from || a === to || b === from || b === to) {
    return false;
  }
  return (
    turn(points, from, to, a) > 0 !== turn(points, from, to, b) > 0 &&
    turn(points, a, b, from) > 0 !== turn(points, a, b, to) > 0
  );
}

/** from 到 to 的路上會穿過哪些邊；已經是一條邊、或中間隔著洞時是空的。 */
function crossed(
  points: FlatPoints,
  net: Net,
  home: Int32Array,
  from: number,
  to: number,
): [number, number][] {
  const found: [number, number][] = [];
  const around = fan(net, home, from);
  if (around.some((t) => [0, 1, 2].some((k) => net.corner[3 * t + k] === to))) {
    return found;
  }
  for (const start of around) {
    const at = [0, 1, 2].find((k) => net.corner[3 * start + k] === from)!;
    let a = net.corner[3 * start + ((at + 1) % 3)]!;
    let b = net.corner[3 * start + ((at + 2) % 3)]!;
    if (!cuts(points, from, to, a, b)) {
      continue;
    }
    let t = net.beside[3 * start + at]!;
    while (t >= 0) {
      found.push([a, b]);
      const far = [0, 1, 2]
        .map((k) => net.corner[3 * t + k]!)
        .find((corner) => corner !== a && corner !== b)!;
      if (far === to) {
        return found;
      }
      const k = [0, 1, 2].find((i) => {
        const p = net.corner[3 * t + ((i + 1) % 3)]!;
        const q = net.corner[3 * t + ((i + 2) % 3)]!;
        return edgeKey(p, q) !== edgeKey(a, b) && cuts(points, from, to, p, q);
      });
      if (k === undefined) {
        return [];
      }
      a = net.corner[3 * t + ((k + 1) % 3)]!;
      b = net.corner[3 * t + ((k + 2) % 3)]!;
      t = net.beside[3 * t + k]!;
    }
    return [];
  }
  return found;
}

function cutEars(points: FlatPoints, rings: readonly number[]): Net {
  const bent = points.map((value, i) => value + BOW * points[i ^ 1]! ** 2);
  let from = 0;
  const loops = rings.map((length) => {
    const loop: Vector2[] = [];
    for (let i = from; i < from + length; i += 1) {
      loop.push(new Vector2(bent[2 * i], bent[2 * i + 1]));
    }
    from += length;
    return loop;
  });
  const faces = ShapeUtils.triangulateShape(loops[0] ?? [], loops.slice(1));
  const room = faces.length + points.length - 2 * from + 8;
  const corner = new Int32Array(room * 3);
  const beside = new Int32Array(room * 3).fill(-1);
  const open = new Map<number, number>();
  faces.forEach((face, t) => {
    let [a, b, c] = face as [number, number, number];
    if (turn(bent, a, b, c) < 0) {
      [b, c] = [c, b];
    }
    corner.set([a, b, c], 3 * t);
    for (let i = 0; i < 3; i += 1) {
      const from = corner[3 * t + ((i + 1) % 3)]!;
      const to = corner[3 * t + ((i + 2) % 3)]!;
      const twin = open.get(to * 0x100000 + from);
      if (twin === undefined) {
        open.set(from * 0x100000 + to, 3 * t + i);
      } else {
        beside[3 * t + i] = Math.floor(twin / 3);
        beside[twin] = t;
      }
    }
  });
  return { corner, beside, count: faces.length };
}

/** a→b→c 左轉為正（兩倍面積）。 */
function turn(points: FlatPoints, a: number, b: number, c: number): number {
  const ax = points[2 * a]!;
  const ay = points[2 * a + 1]!;
  return (
    (points[2 * b]! - ax) * (points[2 * c + 1]! - ay) -
    (points[2 * b + 1]! - ay) * (points[2 * c]! - ax)
  );
}

/** p 在 i、j、k（逆時針）的外接圓裡面。 */
function inCircle(points: FlatPoints, i: number, j: number, k: number, p: number): boolean {
  const px = points[2 * p]!;
  const py = points[2 * p + 1]!;
  const ax = points[2 * i]! - px;
  const ay = points[2 * i + 1]! - py;
  const bx = points[2 * j]! - px;
  const by = points[2 * j + 1]! - py;
  const cx = points[2 * k]! - px;
  const cy = points[2 * k + 1]! - py;
  const a = (ax * ax + ay * ay) * (bx * cy - by * cx);
  const b = (bx * bx + by * by) * (cx * ay - cy * ax);
  const c = (cx * cx + cy * cy) * (ax * by - ay * bx);
  // 四點幾乎共圓（方格子）時不翻，對角線才會整齊。
  return a + b + c > 1e-9 * (Math.abs(a) + Math.abs(b) + Math.abs(c));
}

/** 從 start 走到含有 p 的三角形；走不到（中間隔著洞）就整張找。 */
function locate(points: FlatPoints, net: Net, start: number, p: number): number {
  let t = start;
  for (let step = 0; step < WALK_LIMIT; step += 1) {
    let next = -2;
    for (let i = 0; i < 3; i += 1) {
      const a = net.corner[3 * t + ((i + 1) % 3)]!;
      const b = net.corner[3 * t + ((i + 2) % 3)]!;
      if (turn(points, a, b, p) < 0) {
        next = net.beside[3 * t + i]!;
        if (next >= 0) {
          break;
        }
      }
    }
    if (next === -2) {
      return t;
    }
    if (next === -1) {
      break;
    }
    t = next;
  }
  for (t = 0; t < net.count; t += 1) {
    const a = net.corner[3 * t]!;
    const b = net.corner[3 * t + 1]!;
    const c = net.corner[3 * t + 2]!;
    if (turn(points, a, b, p) >= 0 && turn(points, b, c, p) >= 0 && turn(points, c, a, p) >= 0) {
      return t;
    }
  }
  return -1;
}

/** 把 t 從 p 分成三個。 */
function split(points: FlatPoints, net: Net, t: number, p: number, queue: number[]): void {
  const { corner, beside } = net;
  const a = corner[3 * t]!;
  const b = corner[3 * t + 1]!;
  const c = corner[3 * t + 2]!;
  const besideA = beside[3 * t]!;
  const besideB = beside[3 * t + 1]!;
  const besideC = beside[3 * t + 2]!;
  const u = net.count;
  const v = net.count + 1;
  net.count += 2;
  put(net, t, a, b, p, u, v, besideC);
  put(net, u, b, c, p, v, t, besideA);
  put(net, v, c, a, p, t, u, besideB);
  relink(net, besideA, t, u);
  relink(net, besideB, t, v);
  queue.push(t, u, v);
  legalize(points, net, queue);
}

function put(
  net: Net,
  t: number,
  a: number,
  b: number,
  c: number,
  besideA: number,
  besideB: number,
  besideC: number,
): void {
  net.corner[3 * t] = a;
  net.corner[3 * t + 1] = b;
  net.corner[3 * t + 2] = c;
  net.beside[3 * t] = besideA;
  net.beside[3 * t + 1] = besideB;
  net.beside[3 * t + 2] = besideC;
}

/** 三角形 t 的鄰居 was 換成 now。 */
function relink(net: Net, t: number, was: number, now: number): void {
  if (t < 0) {
    return;
  }
  for (let i = 0; i < 3; i += 1) {
    if (net.beside[3 * t + i] === was) {
      net.beside[3 * t + i] = now;
      return;
    }
  }
}

/** 翻邊直到每一條內邊都合乎 Delaunay；locked 裡的邊（摺線）不翻。 */
function legalize(points: FlatPoints, net: Net, queue: number[], locked?: Set<number>): void {
  const { corner, beside } = net;
  for (let t = queue.pop(); t !== undefined; t = queue.pop()) {
    for (let i = 0; i < 3; i += 1) {
      const other: number = beside[3 * t + i]!;
      if (other < 0) {
        continue;
      }
      const a = corner[3 * t + ((i + 1) % 3)]!;
      const b = corner[3 * t + ((i + 2) % 3)]!;
      if (
        inCircle(points, b, a, corner[3 * other + opposite(net, other, t)]!, corner[3 * t + i]!) &&
        !locked?.has(edgeKey(a, b)) &&
        flip(points, net, t, i) >= 0
      ) {
        queue.push(t, other);
        break;
      }
    }
  }
}

/** 三角形 t 的哪個頂點對著鄰居 other。 */
function opposite(net: Net, t: number, other: number): number {
  let i = 0;
  while (net.beside[3 * t + i] !== other) {
    i += 1;
  }
  return i;
}

/** 三角形 t 第 i 個頂點對面的邊換成另一條對角線，回傳對面那個頂點；四邊形不是凸的就不換，回傳 −1。 */
function flip(points: FlatPoints, net: Net, t: number, i: number): number {
  const { corner, beside } = net;
  const other = beside[3 * t + i]!;
  if (other < 0) {
    return -1;
  }
  const apex = corner[3 * t + i]!;
  const a = corner[3 * t + ((i + 1) % 3)]!;
  const b = corner[3 * t + ((i + 2) % 3)]!;
  const j = opposite(net, other, t);
  const far = corner[3 * other + j]!;
  if (turn(points, apex, a, far) <= 0 || turn(points, apex, far, b) <= 0) {
    return -1;
  }
  const besideA = beside[3 * t + ((i + 1) % 3)]!;
  const besideB = beside[3 * t + ((i + 2) % 3)]!;
  const farA = beside[3 * other + ((j + 1) % 3)]!;
  const farB = beside[3 * other + ((j + 2) % 3)]!;
  // t 變成 apex–a–far，other 變成 apex–far–b。
  put(net, t, apex, a, far, farA, other, besideB);
  put(net, other, apex, far, b, farB, besideA, t);
  relink(net, farA, other, t);
  relink(net, besideA, t, other);
  return far;
}
