// 儀表板：斷面沿車寬排開的一片曲面，上面貼飾板、出風口、手套箱；駕駛前面一個儀表罩，中央一座中控台接到中央通道。
import { Matrix4, Vector3 } from 'three';
import type { Point3 } from '../facetBuilder';
import { UNDER_FRAME_M, type Bay, type StackItem } from './cabinTypes';
import { GRAIN, PartMesh, look, turn, type Look, type Ring } from './partMesh';
import { bevelBox, cap, outline, pillow, place, roundPath, tile, tube, type Surface } from './partShapes';

const BLACK = look(0x0b0b0c, 0.75);
const GAP = look(0x060607, 0.95);
const GLOSS = look(0x101113, 0.18);
const SEAM = look(0x101113, 0.95);
const BUTTON = look(0x26272a, 0.5);
const MARK = look(0xb9bcc0, 0.6);
const RED = look(0xb3231c, 0.45);

/** 軸朝 +Z（朝著看的人）的旋轉面。 */
export const lathe = (rings: readonly Ring[], count: number): PartMesh =>
  new PartMesh().append(new PartMesh().revolve(rings, turn(count)), new Matrix4().makeRotationY(-Math.PI / 2));

/** 曲面上一點的座標系：X 往右、Y 往上、Z 朝外；離曲面 height。 */
export function onSurface(surface: Surface, u: number, v: number, height = 0): Matrix4 {
  const probe = 0.002;
  const right = new Vector3(...surface(u + probe, v)).sub(new Vector3(...surface(u - probe, v))).normalize();
  const up = new Vector3(...surface(u, v + probe)).sub(new Vector3(...surface(u, v - probe))).normalize();
  const out = new Vector3().crossVectors(right, up).normalize();
  const at = new Vector3(...surface(u, v)).addScaledVector(out, height);
  return new Matrix4().makeBasis(right, new Vector3().crossVectors(out, right), out).setPosition(at);
}

/** 每個 u 一條斷面（[z, y] 的折線），接成一片曲面；v 從第 origin 點量起。 */
function sectionSurface(section: (x: number) => readonly (readonly [number, number])[], origin: number): Surface {
  const cache = new Map<number, { readonly points: readonly (readonly [number, number])[]; readonly at: readonly number[] }>();
  const sectionAt = (x: number) => {
    const known = cache.get(x);
    if (known !== undefined) {
      return known;
    }
    const points = section(x);
    const at = [0];
    points.slice(1).forEach(([z, y], index) => {
      const [z0, y0] = points[index] ?? [z, y];
      at.push((at[index] ?? 0) + Math.hypot(z - z0, y - y0));
    });
    const start = at[origin] ?? 0;
    const made = { points, at: at.map((length) => length - start) };
    cache.set(x, made);
    return made;
  };
  return (x, v) => {
    const { points, at } = sectionAt(x);
    const next = Math.min(Math.max(at.findIndex((length) => length > v), 1), at.length - 1);
    const index = v >= (at[at.length - 1] ?? 0) ? at.length - 1 : next;
    const [a, b] = [points[index - 1] ?? [0, 0], points[index] ?? [0, 0]];
    const span = Math.max((at[index] ?? 0) - (at[index - 1] ?? 0), 1e-6);
    const t = (v - (at[index - 1] ?? 0)) / span;
    return [x, a[1] + (b[1] - a[1]) * t, a[0] + (b[0] - a[0]) * t];
  };
}

export interface DashParts {
  /** 塑膠件，以及會發光的錶面與螢幕。 */
  readonly solid: PartMesh;
  readonly glow: PartMesh;
  /** 中控台一路到中央扶手的曲面：u 是車的 X，v 往上往前，0 在中控台的上緣。 */
  readonly console: Surface;
  /** 中控台的底（v）：從這裡往後是中央扶手。 */
  readonly consoleV: number;
}

/** 出風口：框、暗的裡面、一排葉片。 */
function vent(mesh: PartMesh, surface: Surface, [u0, u1, v0, v1]: readonly [number, number, number, number], frame: Look, high: boolean): void {
  tile(mesh, surface, [u0, u1, v0, v1], frame, { raise: 0.007, bevel: 0.003 });
  const [a, b, c, d] = [u0 + 0.006, u1 - 0.006, v0 + 0.006, v1 - 0.006];
  tile(mesh, surface, [a, b, c, d], BLACK, { raise: 0.0074, bevel: 0.0005, open: 0.25 });
  if (!high) {
    return;
  }
  const slats = Math.max(Math.round((d - c) / 0.0095), 3);
  for (let index = 0; index < slats; index += 1) {
    const v = c + ((index + 0.5) * (d - c)) / slats;
    tile(mesh, surface, [a, b, v - 0.0015, v + 0.0015], BUTTON, { raise: 0.0095, bevel: 0.0008, open: 0.8 });
  }
  // 調方向的小撥片。
  const middle = (a + b) / 2;
  tile(mesh, surface, [middle - 0.005, middle + 0.005, (c + d) / 2 - 0.006, (c + d) / 2 + 0.006], BUTTON, { raise: 0.0125, bevel: 0.001 });
}

/** 圓形的出風口。 */
function roundVent(mesh: PartMesh, surface: Surface, u: number, v: number, radius: number, frame: Look, high: boolean): void {
  const at = onSurface(surface, u, v);
  mesh.append(
    lathe(
      [
        [-0.002, radius, frame],
        [0.008, radius, frame],
        [0.011, 0.93 * radius, frame],
        [0.009, 0.84 * radius, frame, 0.8],
        [0.009, 0.84 * radius, BLACK, 0.4],
        [0.002, 0.78 * radius, BLACK, 0.2],
        [0.002, 0, BLACK, 0.2],
      ],
      high ? 24 : 10,
    ),
    at,
  );
  if (!high) {
    return;
  }
  for (const y of [-0.45, 0, 0.45]) {
    const half = 0.8 * radius * Math.sqrt(1 - y * y);
    mesh.append(bevelBox([2 * half, 0.003, 0.004], 0.001, BUTTON, 0.8), at.clone().multiply(place([0, y * radius, 0.006])));
  }
}

/** 旋鈕：裙邊、握把、一條指示線。 */
function knob(mesh: PartMesh, at: Matrix4, radius: number, surface: Look, high: boolean): void {
  mesh.append(
    lathe(
      [
        [0, radius, surface, 0.6],
        [0.004, radius, surface],
        [0.006, 0.8 * radius, surface],
        [0.016, 0.74 * radius, surface],
        [0.018, 0.64 * radius, surface],
        [0.018, 0, surface],
      ],
      high ? 16 : 8,
    ),
    at,
  );
  if (high) {
    mesh.append(bevelBox([0.0018, 0.5 * radius, 0.001], 0.0003, MARK), at.clone().multiply(place([0, 0.4 * radius, 0.0182])));
  }
}

/** 中控台上的一格，填滿 [u0, u1] × [v0, v1]。 */
function stackItem(
  { solid, glow, console: surface }: Pick<DashParts, 'solid' | 'glow' | 'console'>,
  kind: StackItem[0],
  [u0, u1, v0, v1]: readonly [number, number, number, number],
  accent: Look,
  high: boolean,
): void {
  const [middle, center] = [(u0 + u1) / 2, (v0 + v1) / 2];
  const half = (u1 - u0) / 2;
  const row = (count: number, v: number, height: number, finish: Look): void => {
    const step = (u1 - u0) / count;
    for (let index = 0; index < count; index += 1) {
      const u = u0 + index * step;
      tile(solid, surface, [u + 0.0015, u + step - 0.0015, v - height / 2, v + height / 2], finish, { raise: 0.004, bevel: 0.0012 });
    }
  };
  switch (kind) {
    case 'vents':
      vent(solid, surface, [u0, middle - 0.002, v0, v1], accent, high);
      vent(solid, surface, [middle + 0.002, u1, v0, v1], accent, high);
      return;
    case 'display':
      tile(solid, surface, [u0, u1, v0, v1], accent, { raise: 0.012, bevel: 0.004 });
      tile(glow, surface, [u0 + 0.008, u1 - 0.008, v0 + 0.01, v1 - 0.008], look(0x16324a, 0.15), { raise: 0.0128, bevel: 0.0006 });
      if (high) {
        // 螢幕裡的三個小圓錶與一條長條。
        const line = look(0x8fd3ff, 0.4);
        for (const side of [-1, 0, 1]) {
          const at = onSurface(surface, middle + side * 0.5 * half, center + 0.004, 0.0132);
          glow.append(lathe([[0, 0.3 * half * 0.62, line], [0.0002, 0.26 * half * 0.62, line]], 16), at);
          glow.append(bevelBox([0.0012, 0.15 * half, 0.0004], 0.0001, line), at.clone().multiply(place([0, 0.05 * half, 0], 0, 0, side * 0.7 + 0.5)));
        }
        tile(glow, surface, [u0 + 0.02, middle, v0 + 0.014, v0 + 0.018], line, { raise: 0.0132, bevel: 0.0002 });
      }
      return;
    case 'radio':
      tile(solid, surface, [u0, u1, v0, v1], GLOSS, { raise: 0.004, bevel: 0.0015 });
      tile(glow, surface, [middle - 0.45 * half, middle + 0.5 * half, center, v1 - 0.007], look(0x16281f, 0.2), { raise: 0.0046, bevel: 0.0004 });
      if (high) {
        // 液晶上的時鐘。
        const [clock, ink] = [new PartMesh(), look(0x79d9a0, 0.4)];
        const height = 0.55 * (v1 - 0.007 - center);
        writeNumber(clock, '10', [-1.15 * height, 0, 0], height, ink);
        writeNumber(clock, '24', [1.15 * height, 0, 0], height, ink);
        for (const y of [-0.2 * height, 0.2 * height]) {
          clock.append(bevelBox([0.12 * height, 0.12 * height, 0.0002], 0.00005, ink), place([0, y, 0]));
        }
        glow.append(clock, onSurface(surface, middle + 0.025 * half, (center + v1 - 0.007) / 2, 0.005));
        for (const side of [-1, 1]) {
          knob(solid, onSurface(surface, middle + side * 0.8 * half, center, 0.004), 0.0105, BUTTON, high);
        }
        const step = (0.95 * half) / 6;
        for (let index = 0; index < 6; index += 1) {
          const u = middle - 0.45 * half + index * step;
          tile(solid, surface, [u, u + step - 0.002, v0 + 0.005, center - 0.004], BUTTON, { raise: 0.0062, bevel: 0.0008 });
        }
      }
      return;
    case 'sliders':
      tile(solid, surface, [u0, u1, v0, v1], BLACK, { raise: 0.003, bevel: 0.0015 });
      if (high) {
        [0.3, 0.7].forEach((share, index) => {
          const v = v0 + share * (v1 - v0);
          tile(solid, surface, [u0 + 0.02, u1 - 0.02, v - 0.0015, v + 0.0015], SEAM, { raise: 0.0034, bevel: 0.0002 });
          const u = u0 + (index === 0 ? 0.3 : 0.62) * (u1 - u0);
          tile(solid, surface, [u - 0.006, u + 0.006, v - 0.0055, v + 0.0055], BUTTON, { raise: 0.011, bevel: 0.0015 });
          tile(solid, surface, [u - 0.0007, u + 0.0007, v - 0.0035, v + 0.0035], MARK, { raise: 0.0113, bevel: 0.0001 });
        });
      }
      return;
    case 'knobs':
    case 'hazard':
      tile(solid, surface, [u0, u1, v0, v1], accent, { raise: 0.003, bevel: 0.0015 });
      for (const side of [-1, 0, 1]) {
        const radius = Math.min(0.42 * (v1 - v0), 0.27 * half);
        const at = onSurface(surface, middle + side * 0.64 * half, center, 0.003);
        if (kind === 'hazard' && side < 0) {
          // 左邊的旋鈕換成紅色的警示燈按鈕。
          solid.append(lathe([[0, 0.6 * radius, RED], [0.008, 0.56 * radius, RED], [0.009, 0, RED]], high ? 16 : 6), at);
          continue;
        }
        solid.append(lathe([[0, 1.2 * radius, BLACK, 0.6], [0.002, 1.17 * radius, BLACK]], high ? 20 : 8), at);
        knob(solid, at, radius, BUTTON, high);
      }
      return;
    case 'buttons':
      row(high ? 5 : 1, center, v1 - v0, BUTTON);
      return;
    case 'cover':
      tile(solid, surface, [u0, u1, v0, v1], look(0x9a9da1, 0.32, 0.85), { raise: 0.005, bevel: 0.003 });
      return;
    case 'tray':
      tile(solid, surface, [u0, u1, v0, v1], accent, { raise: 0.005, bevel: 0.0025 });
      tile(solid, surface, [u0 + 0.008, u1 - 0.008, v0 + 0.008, v1 - 0.006], SEAM, { raise: 0.0055, bevel: 0.0004, open: 0.3 });
      return;
  }
}

/** 儀表罩的開口由中間往上、往下各多高。 */
const HOOD_HALF_M = 0.08;
/** 罩緣到錶板的邊往內縮多少。 */
const HOOD_INSET_M = 0.016;

/** 錶板的座標系：X 往右、Y 沿錶板往上、Z 朝駕駛的眼睛。 */
function gaugePanel({ eye, style }: Bay): { readonly at: Matrix4; readonly tilt: number; readonly center: Point3 } {
  const { hood } = style;
  const ahead = hood.ahead + 0.075;
  const drop = hood.drop + HOOD_HALF_M;
  const tilt = Math.atan2(drop, ahead);
  const center: Point3 = [eye[0], eye[1] - drop, eye[2] - ahead];
  return { at: place(center, -tilt), tilt, center };
}

/** 儀表罩：一圈圓角的外框，往前擋的方向慢慢沉到儀表板底下（endY），往裡面折進去到錶板。 */
function addHood(mesh: PartMesh, bay: Bay, endY: number): void {
  const { eye, style, high } = bay;
  const { ahead, drop, halfWidth, power, length, overhang } = style.hood;
  const { center, tilt } = gaugePanel(bay);
  const lip = eye[2] - ahead;
  const top = eye[1] - drop;
  const half = HOOD_HALF_M;
  /** 一圈：沿 z 的位置、往內縮多少、上半截壓低成幾分之幾、罩緣上面比下面多伸出來多少。 */
  const ring = (z: number, inset: number, squash: number, lean: number): Point3[] =>
    outline(halfWidth - inset, half - inset, power, high ? 32 : 18).map(([x, y]) => [
      eye[0] + x,
      center[1] + (y > 0 ? y * squash : y),
      z + (lean * y) / half,
    ]);
  const back = (high ? [1, 0.85, 0.65, 0.4, 0.2] : [1, 0.55]).map((share) =>
    ring(lip - 0.014 - share * (length - 0.014), 0.012 * share ** 2, 1 - ((top - endY) / half) * share ** 2.2, overhang * (1 - share)),
  );
  const fold = ring(lip - 0.003, 0.0125, 1, overhang);
  mesh.grid([...back, ring(lip - 0.014, 0, 1, overhang), ring(lip - 0.004, 0.0015, 1, overhang), ring(lip, 0.007, 1, overhang), fold], style.dash.pad, {
    closed: true,
  });
  const inside = ring(0, HOOD_INSET_M, 1, 0).map(([x, y]): Point3 => [x, y, center[2] - (y - center[1]) * Math.tan(tilt)]);
  mesh.grid([fold, inside], look(0x1b1c1f, 0.85), { closed: true, outward: [0, 0, 1], open: 0.6 });
  cap(mesh, inside, look(0x141517, 0.6), [0, Math.sin(tilt), Math.cos(tilt)], 0.6);
}

/** 各自獨立的圓筒錶座：捲過的筒口朝著駕駛，後半截收進儀表板裡；中間一塊同色的座把它們連起來。 */
function addPods(mesh: PartMesh, bay: Bay, finish: Look): void {
  const { dials } = bay.style.gauges;
  const panel = gaugePanel(bay).at;
  for (const { at, radius } of dials) {
    const [outer, inner] = [1.45 * radius, 1.1 * radius];
    mesh.append(
      lathe(
        [
          [-0.15, 0.62 * outer, finish],
          [-0.08, 0.9 * outer, finish],
          [-0.02, 0.99 * outer, finish],
          [0.034, outer, finish],
          [0.041, 0.975 * outer, finish],
          [0.043, 0.93 * outer, finish],
          [0.04, inner + 0.002, finish],
          [0.004, inner, BLACK, 0.4],
        ],
        bay.high ? 36 : 14,
      ),
      panel.clone().multiply(place([at[0], at[1], 0])),
    );
  }
  const [first, last] = [dials[0], dials[dials.length - 1]];
  if (first !== undefined && last !== undefined) {
    const width = last.at[0] - first.at[0];
    mesh.append(pillow([width, 0.075, 0.14], 0.03, finish, { steps: bay.high ? [14, 3] : [8, 1], power: 4 }), panel.clone().multiply(place([(first.at[0] + last.at[0]) / 2, -0.012, -0.075])));
  }
}

/** 圓錶一圈的角度：從左下（0）順時針到右下（1）。 */
const dialAngle = (share: number): number => ((225 - 270 * share) * Math.PI) / 180;

/** 七段數字的七劃：[x0, y0, x1, y1]，字寬 1、字高 2；以及 0–9 各亮哪幾劃（位元）。 */
const STROKES = [[0, 2, 1, 2], [1, 1, 1, 2], [1, 0, 1, 1], [0, 0, 1, 0], [0, 0, 0, 1], [0, 1, 0, 2], [0, 1, 1, 1]] as const;
const LIT = [0x3f, 0x06, 0x5b, 0x4f, 0x66, 0x6d, 0x7d, 0x07, 0x7f, 0x6f];

/** 寫一個數字，中心在 [x, y]，字高 height。 */
function writeNumber(mesh: PartMesh, value: string, [x, y, z]: Point3, height: number, ink: Look): void {
  const [unit, pen] = [height / 2, 0.075 * height];
  const pitch = 1.55 * unit;
  [...value].forEach((digit, index) => {
    const left = x + (index - value.length / 2) * pitch + (pitch - unit) / 2;
    STROKES.forEach(([x0, y0, x1, y1], stroke) => {
      if ((((LIT[Number(digit)] ?? 0) >> stroke) & 1) === 0) {
        return;
      }
      const [l, r] = [left + x0 * unit - pen, left + x1 * unit + pen];
      const [b, t] = [y + (y0 - 1) * unit - pen, y + (y1 - 1) * unit + pen];
      cap(mesh, [[l, b, z], [r, b, z], [r, t, z], [l, t, z]], ink, [0, 0, 1]);
    });
  });
}

/** 圓錶：錶圈、錶面、刻度與數字、紅區、指針。 */
function addDial(solid: PartMesh, glow: PartMesh, at: Matrix4, bay: Bay, dial: Bay['style']['gauges']['dials'][number]): void {
  const { face, ink, needle, ring } = bay.style.gauges;
  const { radius: r, marks, step } = dial;
  const here = at.clone().multiply(place([dial.at[0], dial.at[1], 0]));
  const sides = bay.high ? 32 : 20;
  solid.append(
    lathe(
      [
        [0, 1.1 * r, ring, 0.6],
        [0.009, 1.07 * r, ring],
        [0.0105, 1.04 * r, ring],
        [0.009, 1.01 * r, ring],
        [0.002, r, BLACK, 0.5],
      ],
      sides,
    ),
    here,
  );
  const disc = new PartMesh();
  cap(disc, turn(sides).map((angle): Point3 => [r * Math.cos(angle), r * Math.sin(angle), 0.002]), face, [0, 0, 1]);
  /** 從圓心看 angle 方向上的一條：離圓心 from 到 to，半寬 half。 */
  const bar = (angle: number, from: number, to: number, half: number, z: number, surface: Look): void => {
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const point = (along: number, across: number): Point3 => [along * cos - across * sin, along * sin + across * cos, z];
    cap(disc, [point(from, -half), point(to, -half), point(to, half), point(from, half)], surface, [0, 0, 1]);
  };
  const red = look(0xc22a1c, 0.6);
  const minor = bay.high ? 5 : 1;
  for (let index = 0; index <= marks * minor; index += 1) {
    const share = index / (marks * minor);
    const big = index % minor === 0;
    const paint = dial.red < 1 && share >= dial.red ? red : ink;
    const angle = dialAngle(share);
    bar(angle, (big ? 0.83 : 0.9) * r, 0.96 * r, big ? 0.0009 : 0.0005, 0.0026, paint);
    if (big && bay.high && step > 0) {
      const text = String((index / minor) * step);
      writeNumber(disc, text, [0.66 * r * Math.cos(angle), 0.66 * r * Math.sin(angle), 0.0026], (text.length > 1 ? 0.15 : 0.19) * r, paint);
    }
  }
  bar(dialAngle(dial.needle), -0.16 * r, 0.86 * r, 0.0011, 0.0056, needle);
  glow.append(disc, here);
  solid.append(lathe([[0.004, 0.13 * r, BLACK], [0.0075, 0.11 * r, BLACK], [0.008, 0, BLACK]], bay.high ? 14 : 6), here);
}

/** 弧形的數位轉速表：一格一格的琥珀色長條，右端是紅的；下面一排短的（油量、水溫）。 */
function addBars(glow: PartMesh, at: Matrix4, high: boolean): void {
  const lit = look(0xffa31a, 0.5);
  const dim = look(0x4a2f0c, 0.6);
  const red = look(0xff3b1f, 0.5);
  const count = high ? 40 : 14;
  const disc = new PartMesh();
  const quad = (x0: number, x1: number, y0: number, y1: number, lean: number, surface: Look): void =>
    cap(disc, [[x0, y0, 0.003], [x1, y0, 0.003], [x1 + lean, y1, 0.003], [x0 + lean, y1, 0.003]], surface, [0, 0, 1]);
  for (let index = 0; index < count; index += 1) {
    const share = (index + 0.5) / count;
    const x = (share - 0.5) * 0.236;
    const half = (0.236 / count) * 0.34;
    // 弧：兩端低、中間高，長條朝弧心略斜。
    const y = 0.024 - 1.55 * x * x;
    quad(x - half, x + half, y, y + 0.012 + 0.006 * share, 0.12 * x, share > 0.86 ? red : share < 0.14 ? lit : dim);
  }
  for (const side of [-1, 1]) {
    for (let index = 0; index < (high ? 8 : 3); index += 1) {
      const x = side * (0.046 + 0.0085 * index);
      quad(x - 0.0028, x + 0.0028, -0.026, -0.018, 0, index < 6 ? lit : dim);
    }
  }
  // 中央的數位時速：沒亮的筆劃淡淡的，停著所以是 0。
  if (high) {
    writeNumber(disc, '88', [-0.0113, 0, 0.0028], 0.028, look(0x2e1e0a, 0.6));
  }
  writeNumber(disc, '0', [0.0217, 0, 0.003], 0.028, lit);
  glow.append(disc, at);
}

export function createDash(bay: Bay): DashParts {
  const { eye, shape, style, high } = bay;
  const { dash, stack, hood, trim } = style;
  const solid = new PartMesh();
  const glow = new PartMesh();
  const bend = high ? 4 : 2;

  // 斷面：正面的下緣 → 膝蓋 → 靠駕駛的上緣（圓角）→ 前擋底下。
  const edge = { z: eye[2] - dash.ahead, y: eye[1] - dash.drop };
  const reach = shape.halfWidthM(edge.y, edge.z);
  const front = { z: shape.cowl.zM + 0.02, y: shape.cowl.yM - 0.04 };
  const lip = eye[2] - hood.ahead;
  /** 副駕駛在哪一邊：1 = 右（左駕）、−1 = 左（右駕）。 */
  const passenger = -Math.sign(eye[0]);
  /** 靠駕駛的上緣有多高。 */
  const level = (x: number): number => edge.y - (dash.droop ?? 0) * (x / reach) ** 4;
  /** 軟墊的上面是平的：從上緣直直接到前擋底下。 */
  const top = (x: number) => {
    const near = edge.z + dash.wrap * (x / reach) ** 2;
    const far = Math.min(front.z + 0.17 * x * x, near - 0.06);
    return { near, far, height: (z: number): number => level(x) + ((front.y - level(x)) * (near - z)) / (near - far) };
  };
  /** pit：儀表罩底下往下挖多深，錶板才不會埋在儀表板裡。 */
  const section = (x: number, pit = 0): readonly (readonly [number, number])[] => {
    const { near, far, height } = top(x);
    const back = Math.max(lip - 0.11, far + 0.01);
    return roundPath(
      [
        // 圓滾滾的儀表板底下還有一片直的暗板子，其他的往前收到腳踏板上面。
        dash.roll === true
          ? [near - dash.tuck - 0.03, edge.y - dash.height - 0.09, 0]
          : [near - dash.tuck - 0.13, edge.y - dash.height - 0.05, 0],
        [near - dash.tuck, edge.y - dash.height, 0.03],
        [near - (dash.tuck * pit) / dash.height, level(x) - pit, pit > 0 ? 0.004 : dash.round],
        [back, pit > 0 ? edge.y - pit : height(back), 0],
        [back - 0.004, height(back - 0.004), 0],
        [far, front.y, 0],
      ],
      bend,
    );
  };
  const surface = sectionSurface(section, 1 + bend + 1 + bend / 2);
  // 儀表板往兩側彎：近看的車站要夠密，貼在上面的縫才不會被弦蓋住。照左駕排，駕駛那一側的站在下面。
  const shares = high ? [-1, -0.97, -0.85, 0.12, 0.25, 0.37, 0.5, 0.6, 0.7, 0.78, 0.85, 0.97, 1] : [-1, 0.2, 0.6, 1];
  // 坑比罩子的內壁寬一點點、比外壁窄，才看不到；邊上那一站重複一次，成為摺線。
  const pitHalf = hood.halfWidth - 0.012;
  const pitM = hood.pods === undefined ? 0.125 : 0;
  const stations = [
    ...shares.map((share) => ({ x: passenger * share * reach, pit: 0, end: Math.abs(share) === 1 ? passenger * share : 0 })),
    ...(high ? [-1 / 3, 1 / 3] : []).map((share) => ({ x: eye[0] + share * pitHalf, pit: pitM, end: 0 })),
    ...[-1, 1].flatMap((side) => [
      { x: eye[0] + side * (pitHalf + 0.0015), pit: 0, end: 0 },
      { x: eye[0] + side * (pitHalf + 0.0015), pit: 0, end: 0 },
      { x: eye[0] + side * pitHalf, pit: pitM, end: 0 },
    ]),
  ].sort((a, b) => a.x - b.x);
  solid.grid(
    stations.map(({ x, pit, end }) =>
      section(x, pit).map(([z, y]): Point3 => {
        // 車身往前收窄：靠兩端的斷面也不能超過車門。
        const wall = shape.halfWidthM(y, z);
        return [end === 0 ? Math.min(Math.max(x, 0.004 - wall), wall - 0.004) : end * wall, y, z];
      }),
    ),
    // 上面的軟墊到正面的一半；以下是下半截的顏色。
    (column) => (column < 1 + bend ? dash.lower : dash.pad),
    { outward: [0, 0.6, 0.8], open: (_row, column) => (column < 1 + bend ? 0.75 : 1) },
  );
  // 前擋底下的溝：從儀表板的前緣往前伸到引擎蓋後緣的底下，再往上收，黑的。從駕駛座看過去，玻璃的下框和儀表板之間才不會漏光。
  // 玻璃的下緣越往兩邊越靠後、越低，溝跟著彎；兩端伸到窗柱的飾板後面，再貼著車身往回折一小段，柱腳底下才沒有縫。
  const { cowl } = shape;
  const columns = high ? 12 : 6;
  const trough = [
    [cowl.yM - 0.003, cowl.zM - 0.05, UNDER_FRAME_M],
    [cowl.yM - 0.045, cowl.zM - 0.045, UNDER_FRAME_M],
    [front.y - 0.012, front.z + 0.004, -0.002],
  ] as const;
  solid.grid(
    trough.map(([y, z, out]) => {
      const bent = (x: number): Point3 => [x, y - 0.045 * x * x, z + 0.17 * x * x];
      const [, sideY, sideZ] = bent(reach);
      const half = shape.halfWidthM(sideY, sideZ) + out;
      const across = Array.from({ length: columns + 1 }, (_, index) => bent(((2 * index) / columns - 1) * half));
      const fold = (side: number): Point3 => [side * (shape.halfWidthM(sideY, sideZ + 0.05) + out), sideY, sideZ + 0.05];
      return [fold(-1), ...across, fold(1)];
    }),
    GAP,
    { outward: [0, 0.5, 1] },
  );

  // 中控台：上緣在儀表板的軟墊底下，往下、往後接到中央通道上面的扶手。
  const consoleY = shape.floorYM + trim.tunnel + 0.03;
  const stackTop = { z: edge.z + stack.raise, y: edge.y - dash.round - 0.004 };
  const foot = stackTop.z + stack.lean;
  const consoleSurface = sectionSurface(
    () =>
      roundPath(
        [
          [eye[2] + 0.12, consoleY + 0.01, 0],
          [foot, consoleY, 0.05],
          [stackTop.z, stackTop.y, 0],
        ],
        high ? 6 : 2,
      ),
    high ? 1 + 7 : 1 + 3,
  );
  const stackHeight = Math.hypot(stackTop.y - consoleY, stack.lean);
  const consoleV = -stackHeight;
  const consoleEnd = consoleV - (eye[2] + 0.1 - foot);
  tile(solid, consoleSurface, [-stack.halfWidth, stack.halfWidth, consoleEnd, 0], stack.panel, {
    raise: 0,
    bevel: 0.012,
    skirt: 0.14,
    steps: [1, high ? 18 : 6],
  });
  const parts = { solid, glow, console: consoleSurface };
  let v = -0.012;
  for (const [kind, height] of stack.items) {
    stackItem(parts, kind, [-stack.halfWidth + 0.014, stack.halfWidth - 0.014, v - height, v], dash.accent, high);
    v -= height + 0.007;
  }

  // 兩側的出風口。
  const ventV = -dash.round - 0.045;
  for (const side of [-1, 1]) {
    const u = side * (reach - 0.075);
    if (dash.sideVent === 'round') {
      roundVent(solid, surface, u, ventV, 0.036, dash.accent, high);
    } else {
      vent(solid, surface, [u - 0.048, u + 0.048, ventV - 0.03, ventV + 0.03], dash.accent, high);
    }
  }
  // 副駕駛座前面：手套箱的蓋子、上面的氣囊蓋或置物槽。
  const [inner, outer] = [stack.halfWidth + 0.035, reach - 0.135];
  const faceEnd = -dash.round - dash.height + 0.03;
  /** 照左駕寫的一塊，右駕的左右對調。 */
  const onSide = (from: number, to: number, low: number, up: number): readonly [number, number, number, number] =>
    passenger > 0 ? [from, to, low, up] : [-to, -from, low, up];
  /** 四周一圈暗縫的蓋板。 */
  const lid = (rect: readonly [number, number, number, number], finish: Look): void => {
    const gap = 0.0022;
    tile(solid, surface, [rect[0] - gap, rect[1] + gap, rect[2] - gap, rect[3] + gap], SEAM, { raise: 0.0008, bevel: 0.0004, steps: [3, 3] });
    tile(solid, surface, rect, finish, { raise: 0.0018, bevel: 0.0014, steps: [3, 3] });
  };
  if (high && dash.roll !== true) {
    lid(onSide(inner, outer, faceEnd, faceEnd + 0.56 * dash.height), dash.lower);
    tile(solid, surface, onSide((inner + outer) / 2 - 0.03, (inner + outer) / 2 + 0.03, faceEnd + 0.56 * dash.height - 0.024, faceEnd + 0.56 * dash.height - 0.008), BUTTON, { raise: 0.009, bevel: 0.002 });
    if (dash.airbag) {
      lid(onSide(inner + 0.02, outer - 0.02, dash.round + 0.012, dash.round + 0.13), dash.pad);
    } else {
      tile(solid, surface, onSide(inner, reach - 0.14, -dash.round - 0.055, -dash.round - 0.012), SEAM, { raise: 0.001, bevel: 0.0006, open: 0.35 });
      tile(solid, surface, onSide(inner - 0.004, reach - 0.136, -dash.round - 0.063, -dash.round - 0.055), dash.pad, { raise: 0.012, bevel: 0.004 });
    }
  }
  const far = Math.hypot(edge.z - front.z, edge.y - front.y);
  if (high) {
    // 除霧的長條出風口，以及駕駛膝蓋前面的飾板。
    for (const side of [-1, 1]) {
      const [near, end] = [0.07, reach - 0.2];
      const [low, up] = [far - 0.062, far - 0.044];
      tile(solid, surface, side < 0 ? [-end, -near, low, up] : [near, end, low, up], SEAM, { raise: 0.0012, bevel: 0.0006, steps: [6, 1], open: 0.4 });
      const ribs = Math.round((end - near) / 0.022);
      for (let index = 1; index < ribs; index += 1) {
        const u = side * (near + (index * (end - near)) / ribs);
        tile(solid, surface, [u - 0.0014, u + 0.0014, low, up], dash.lower, { raise: 0.002, bevel: 0.0008, skirt: 0.002 });
      }
    }
    lid(onSide(-reach + 0.03, -stack.halfWidth - 0.03, faceEnd, faceEnd + 0.4 * dash.height), dash.lower);
  }

  if (dash.roll === true) {
    const spine = stack.halfWidth + 0.004;
    tile(solid, surface, [-spine, spine, -dash.round - 0.012, far - 0.075], dash.pad, { raise: 0.018, bevel: 0.011, skirt: 0.02, steps: [2, high ? 24 : 12] });
    // 喇叭：一圈鼓起來的邊，裡面是黑的網。
    for (const side of [-1, 1]) {
      const at = onSurface(surface, side * (spine + 0.135), dash.round + 0.085).multiply(new Matrix4().makeScale(0.095, 0.052, 1));
      solid.append(
        lathe([[-0.012, 1.3, dash.pad], [0.012, 1.17, dash.pad], [0.019, 1.04, dash.pad], [0.017, 0.98, dash.pad], [0.017, 0.98, SEAM], [0.021, 0.5, SEAM], [0.022, 0, SEAM]], high ? 30 : 10),
        at,
      );
    }
  }
  if (hood.pods === undefined) {
    addHood(solid, bay, top(eye[0]).height(lip - hood.length) - 0.012);
  } else {
    addPods(solid, bay, hood.pods);
  }
  const panel = gaugePanel(bay).at;
  if (style.gauges.bars) {
    addBars(glow, panel, high);
  }
  for (const dial of style.gauges.dials) {
    addDial(solid, glow, panel, bay, dial);
  }
  // 儀表罩兩側的開關。
  if (high) {
    for (const side of [-1, 1]) {
      const u = eye[0] + side * (hood.halfWidth + 0.035);
      for (const index of [0, 1]) {
        const v0 = -dash.round - 0.03 - index * 0.026;
        tile(solid, surface, [u - 0.014, u + 0.014, v0 - 0.02, v0], BUTTON, { raise: 0.005, bevel: 0.0015 });
      }
    }
  }
  return { solid, glow, console: consoleSurface, consoleV };
}

/** 轉向柱的護套與兩根撥桿（方向盤的本地座標：軸沿 Z，朝駕駛是正的）。 */
export function createColumn(mesh: PartMesh, at: Matrix4, high: boolean): void {
  const shroud = look(0x2b2c2f, 0.7, 0, GRAIN.plastic);
  const local = new PartMesh();
  local.append(pillow([0.11, 0.105, 0.2], 0.03, shroud, { steps: high ? [14, 2] : [8, 1] }), place([0, -0.008, -0.165]));
  if (high) {
    for (const side of [-1, 1]) {
      const path: Point3[] = [
        [side * 0.045, 0.012, -0.085],
        [side * 0.09, 0.02, -0.08],
        [side * 0.135, 0.026, -0.07],
        [side * 0.165, 0.028, -0.062],
      ];
      tube(local, path, (step) => [0.006, 0.0055, 0.0075, 0.0085][step] ?? 0.007, 8, BUTTON);
    }
  }
  mesh.append(local, at);
}
