// 停滿 2-2 停車場大樓的車。離鏡頭都在 45 ft 以上、大半被胸牆與前面的車擋住，而真的車型一台要一萬個三角形，
// 所以自己放樣：一圈一圈的截面接成車殼與車艙，車頭、車尾的燈與水箱罩是格子的顏色。沒有廠牌。
// 車頭朝 +Z，原點是車頭正下方的地面，車身往 −Z；單位是英尺。
import { BufferAttribute, BufferGeometry, CircleGeometry, Color, Vector3 } from 'three';
import { spline, type Knots } from '../vehicle/carShell';
import { lamp } from './cityGarageKit';
import { glowing, type Rgb } from './interiorKit';
import { tinted } from './lotProps';
import { bar, block, lerp, only } from './partShapes';
import { tube, type BuildingOptions } from './storefrontKit';
import { polygons } from './victorianHouse';

/** gloss 是車漆、玻璃與燈，dull 是輪胎與黑色的塑膠；glow 是燈管在車漆與玻璃上的倒影、擋風玻璃後面的座椅，顏色就是亮度。 */
interface CarParts {
  readonly gloss: BufferGeometry[];
  readonly dull: BufferGeometry[];
  readonly glow: BufferGeometry[];
}

interface Shape {
  readonly length: number;
  readonly width: number;
  readonly roof: number;
  /** 引擎蓋、腰線、行李廂的上緣：[離車頭多遠, 多高]。 */
  readonly top: Knots;
  /** 前擋的下緣、上緣，後擋的上緣、下緣，各離車頭多遠。 */
  readonly cabin: readonly [number, number, number, number];
  readonly axles: readonly [number, number];
  readonly tire: number;
  /** 車頭的格子：由下往上五列，由左到右五欄（見 PAINTS）。 */
  readonly nose: readonly [string, string, string, string, string];
  readonly tail: readonly [string, string, string, string, string];
}

/** 格子的顏色；P 是車漆。 */
const PAINTS: Readonly<Record<string, number>> = { D: 0x101113, G: 0x08090a, L: 0x596066, W: 0xb9bab4, R: 0x8d120e };
const GLASS = 0x07090b;

export const SHAPES = {
  sedan: {
    length: 15.6,
    width: 5.95,
    roof: 4.75,
    top: [[0, 2.3], [0.3, 2.52], [1.2, 2.76], [3, 3], [4.3, 3.16], [8, 3.3], [12.4, 3.42], [14.6, 3.36], [15.3, 3.2], [15.6, 3]],
    cabin: [4.3, 7.1, 10.4, 13],
    axles: [2.95, 12],
    tire: 1.08,
    nose: ['DDDDD', 'PDDDP', 'PPPPP', 'LGGGL', 'LGGGL'],
    tail: ['DDDDD', 'PPPPP', 'PPWPP', 'RPPPR', 'RRPRR'],
  },
  hatch: {
    length: 13.8,
    width: 5.8,
    roof: 4.9,
    top: [[0, 2.36], [0.3, 2.62], [1.1, 2.86], [2.6, 3.1], [3.7, 3.26], [8, 3.36], [13, 3.42], [13.8, 3.2]],
    cabin: [3.6, 6.3, 11.9, 13.5],
    axles: [2.6, 11.1],
    tire: 1.06,
    nose: ['DDDDD', 'DGGGD', 'PPPPP', 'LGGGL', 'LPPPL'],
    tail: ['DDDDD', 'PPPPP', 'PPWPP', 'RPPPR', 'RPPPR'],
  },
  crossover: {
    length: 15.4,
    width: 6.15,
    roof: 5.6,
    top: [[0, 2.78], [0.25, 3.05], [1, 3.28], [2.8, 3.5], [4, 3.62], [9, 3.74], [14.4, 3.84], [15.4, 3.5]],
    cabin: [3.95, 6.6, 13.3, 14.9],
    axles: [3, 12.1],
    tire: 1.2,
    nose: ['DDDDD', 'DGGGD', 'PPPPP', 'LGGGL', 'LGGGL'],
    tail: ['DDDDD', 'DPPPD', 'PPWPP', 'RPPPR', 'RRPRR'],
  },
  van: {
    length: 16.6,
    width: 6.45,
    roof: 5.85,
    top: [[0, 2.55], [0.3, 2.85], [1.2, 3.14], [2.6, 3.42], [3.4, 3.58], [9, 3.7], [15.6, 3.74], [16.6, 3.4]],
    cabin: [3.3, 6.5, 15.3, 16.3],
    axles: [3, 12.9],
    tire: 1.14,
    nose: ['DDDDD', 'PDDDP', 'PGGGP', 'LGGGL', 'LPPPL'],
    tail: ['DDDDD', 'PPPPP', 'PPWPP', 'RPPPR', 'RPPPR'],
  },
} as const satisfies Record<string, Shape>;
export type CarShape = keyof typeof SHAPES;

/** 車底離地多高；從車底到引擎蓋分成五列，每一列的邊在百分之幾的高度、多寬、車頭車尾的端面在那裡往內退多少。 */
const SILL = 0.74;
const ROWS = [
  [0, 0.9, 0.24],
  [0.16, 0.98, 0.05],
  [0.42, 1, 0],
  [0.58, 1, 0.03],
  [0.8, 0.985, 0.13],
  [1, 0.93, 0.34],
] as const;
/** 引擎蓋上三道縱線的位置（半寬的比例）。 */
const TOPS = [0.62, 0, -0.62] as const;

/**
 * 一圈一圈的截面接成的面。每一圈由右往左；往下一圈是往車尾（端面是往上）。
 * 相鄰的格子轉得不多就平滑，轉折大的地方是稜線。
 */
function loft(rings: readonly (readonly Vector3[])[], paint: (span: number, strip: number) => number | undefined): BufferGeometry {
  const at = (span: number, strip: number): Vector3 => rings[span]?.[strip] ?? new Vector3();
  const strips = (rings[0]?.length ?? 1) - 1;
  // 每一格的法線，長度是面積。
  const faces = rings.slice(0, -1).map((_, span) =>
    Array.from({ length: strips }, (_unused, strip) =>
      at(span + 1, strip + 1).clone().sub(at(span, strip)).cross(at(span, strip + 1).clone().sub(at(span + 1, strip))),
    ),
  );
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const tone = new Color();
  for (const [span, row] of faces.entries()) {
    for (const [strip, face] of row.entries()) {
      const color = paint(span, strip);
      if (color === undefined || face.length() < 1e-5) {
        continue;
      }
      const own = face.clone().normalize();
      const first = positions.length / 3;
      tone.setHex(color);
      for (const [i, j] of [[span, strip], [span + 1, strip], [span + 1, strip + 1], [span, strip + 1]] as const) {
        const normal = own.clone().multiplyScalar(1e-4);
        for (const near of [faces[i - 1]?.[j - 1], faces[i - 1]?.[j], faces[i]?.[j - 1], faces[i]?.[j]]) {
          if (near !== undefined && near.dot(own) > 0.72 * near.length()) {
            normal.add(near);
          }
        }
        positions.push(...at(i, j).toArray());
        normals.push(...normal.normalize().toArray());
        colors.push(tone.r, tone.g, tone.b);
      }
      indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(normals), 3));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array((positions.length / 3) * 2), 2));
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3));
  geometry.setIndex(indices);
  return geometry;
}

/**
 * 一台車。
 * @param whole 看得到輪子的；樓上胸牆後面的只有上半截，不畫輪子與車底
 */
export function parkedCar(name: CarShape, paint: number, options: BuildingOptions, whole: boolean): CarParts {
  const low = options.detail === 'low';
  const shape: Shape = SHAPES[name];
  const { length, width, roof, cabin, axles, tire } = shape;
  const half = width / 2;
  const topAt = spline(shape.top);
  const [cowl, header, rearHeader, rearBase] = cabin;

  // ── 車殼 ──
  /** 俯視的半寬：車頭車尾收圓。 */
  const planAt = (d: number): number => half * (1 - 0.24 * Math.max(0, 1 - Math.min(d, length - d) / 1.25) ** 2.2);
  const endOf = (d: number): 1 | -1 => (d < length / 2 ? 1 : -1);
  /** 車身上的一點：離車頭 d、橫向 x、高 y；車頭車尾的中間比兩邊凸，端面在那個高度再往內退 recess。 */
  const point = (d: number, x: number, y: number, recess: number): Vector3 => {
    const near = Math.min(d, length - d);
    const inset = 0.36 * (x / half) ** 2 * Math.max(0, 1 - near / 2.4) + recess * Math.max(0, 1 - near / 0.9);
    return new Vector3(x, y, -d - endOf(d) * inset);
  };
  const ring = (d: number): Vector3[] => {
    const [wide, top] = [planAt(d), topAt(d)];
    const side = ROWS.map(([row, out, recess]) => ({ x: out * wide, y: SILL + row * (top - SILL) + (row === 1 ? 0.1 * (1 - out) : 0), recess }));
    return [
      ...side.map(({ x, y, recess }) => point(d, x, y, recess)),
      ...TOPS.map((t) => point(d, t * wide, top + 0.1 * (1 - Math.abs(t)), 0.34)),
      ...side.reverse().map(({ x, y, recess }) => point(d, -x, y, recess)),
    ];
  };
  const stations = low
    ? [0, 0.5, 1.5, cowl, rearBase, length - 0.8, length]
    : [0, 0.2, 0.55, 1.1, 2.2, cowl, (cowl + rearBase) / 2, rearBase, length - 1.3, length - 0.55, length - 0.2, length];
  /** 端面的五欄；由右往左，與截面同一個方向。 */
  const cells = (rows: Shape['nose'], row: number, column: number): number | undefined => {
    const letter = rows[row]?.[column] ?? 'P';
    return letter === 'P' ? paint : PAINTS[letter];
  };
  const endFace = (d: number): Vector3[][] =>
    ROWS.map(([row, out, recess]) => {
      const [wide, top] = [planAt(d), topAt(d)];
      return [out, 0.62, 0.3, -0.3, -0.62, -out].map((t) => point(d, t * wide, SILL + row * (top - SILL) + (row === 1 ? 0.1 * (1 - Math.abs(t)) : 0), recess));
    });
  const spans = stations.length - 1;
  const shell = loft(stations.map(ring), (span, strip) => {
    // 側面是兩邊各五列；燈從端面包過轉角。
    const row = strip < 5 ? strip : strip > 8 ? 13 - strip : undefined;
    const wraps = low ? 1 : 2;
    if (row === undefined) {
      return paint;
    }
    const end = span < wraps ? shape.nose : span >= spans - wraps ? shape.tail : undefined;
    const lamp = row >= 3 ? end?.[row]?.[0] : undefined;
    return row === 0 ? PAINTS.D : lamp === 'L' || lamp === 'R' ? PAINTS[lamp] : paint;
  });
  const gloss = [
    shell,
    loft(endFace(0), (row, column) => cells(shape.nose, row, column)),
    loft(endFace(length).reverse(), (row, column) => cells(shape.tail, 4 - row, column)),
  ];

  // ── 車艙 ──
  const roofHalf = half - 0.74;
  /** 車艙的一圈：玻璃底、玻璃頂、車頂的邊、車頂；up = 0 是還貼著車身的那一圈（擋風玻璃的下緣）。 */
  const hoop = (d: number, up: number, bow: number): Vector3[] => {
    const base = planAt(d) - 0.26;
    const deck = topAt(d) - 0.04;
    const right = [
      [base, deck],
      [base + (roofHalf + 0.13 - base) * up, deck + (roof - 0.36 - deck) * up],
      [base - 0.04 + (roofHalf - base + 0.04) * up, deck + (roof - 0.15 - deck) * up],
      [0.56 * (base + (roofHalf - base) * up), deck + (roof - 0.035 - deck) * up + 0.03],
    ] as const;
    const at = ([x, y]: readonly [number, number]): Vector3 => new Vector3(x, y, -d + bow * (1 - (x / base) ** 2));
    return [...right.map(at), at([0, deck + (roof - deck) * up + 0.03]), ...right.map(([x, y]) => at([-x, y])).reverse()];
  };
  const middle = (header + rearHeader) / 2;
  const hoops = [hoop(cowl, 0, 0.55), hoop(header, 1, 0.35), ...(low ? [] : [hoop(middle, 1, 0)]), hoop(rearHeader, 1, -0.25), hoop(rearBase, 0, -0.4)];
  const lastSpan = hoops.length - 2;
  gloss.push(
    loft(hoops, (span, strip) => {
      const across = Math.min(strip, 7 - strip);
      const ends = span === 0 || span === lastSpan;
      return across === 0 ? (span === lastSpan ? paint : GLASS) : across === 1 ? paint : ends ? GLASS : paint;
    }),
  );
  for (const side of [-1, 1]) {
    // 車窗中間的柱子、後視鏡。
    const foot: readonly [number, number, number] = [side * (planAt(middle) - 0.25), topAt(middle), -middle];
    gloss.push(
      only(bar(foot, [side * (roofHalf + 0.14), roof - 0.36, -middle], 0.2, PAINTS.D ?? 0), 'left', 'right', 'up', 'down'),
      only(block(side * (half + 0.22) - 0.26, side * (half + 0.22) + 0.26, topAt(cowl) + 0.08, topAt(cowl) + 0.52, -cowl - 1.15, -cowl - 0.8, paint), ...(['front', 'left', 'right', 'up', 'back'] as const)),
    );
  }

  // ── 車頭：大燈、水箱罩、車牌 ──
  /** 車頭端面上的一點：橫向是半寬的 t 倍，height 是車底到引擎蓋的幾分之幾，再往外 out。 */
  const nose = (t: number, height: number, out: number): Vector3 => {
    const above = Math.max(1, ROWS.findIndex(([row]) => row >= height));
    const [from, to] = [ROWS[above - 1] ?? ROWS[0], ROWS[above] ?? ROWS[0]];
    const recess = lerp(from[2], to[2], (height - from[0]) / (to[0] - from[0]));
    return point(0, t * planAt(0), SILL + height * (topAt(0) - SILL), recess).add(new Vector3(0, 0, out));
  };
  const front = (corners: readonly (readonly [number, number])[], out: number, color: number): BufferGeometry =>
    polygons([corners.map(([t, height]) => nose(t, height, out))], color, new Vector3(0, 1, -length));
  const rect = (t0: number, t1: number, h0: number, h1: number, out: number, color: number): BufferGeometry => front([[t0, h0], [t1, h0], [t1, h1], [t0, h1]], out, color);
  gloss.push(rect(-0.18, 0.18, 0.3, 0.55, 0.05, 0xc9cbc4), rect(-0.13, 0.13, 0.36, 0.46, 0.06, 0x39496b));
  for (const side of [-1, 1]) {
    // 燈殼是暗的，裡面一顆亮的燈碗與一條日行燈。
    const eye = nose(side * 0.76, 0.72, 0.05);
    gloss.push(tinted(new CircleGeometry(low ? 0.17 : 0.2, low ? 6 : 12).translate(eye.x, eye.y, eye.z), 0xcfd6da), rect(side * 0.805 - 0.145, side * 0.805 + 0.145, 0.87, 0.93, 0.05, 0xdfe5e8));
  }
  if (!low) {
    gloss.push(...[0.64, 0.72, 0.8].map((height) => rect(-0.58, 0.58, height, height + 0.022, 0.03, 0x74797d)), rect(-0.07, 0.07, 0.7, 0.78, 0.045, 0xc4c9cb));
  }

  // ── 倒影：吊在上面的燈管是橫的，在引擎蓋、擋風玻璃與車頂的前緣上是一條一條細的亮線 ──
  const glow: BufferGeometry[] = [];
  const back = new Vector3(0, -20, -length / 2);
  /** 一條橫的帶子：at(t, 0) 是下緣、at(t, 1) 是上緣。 */
  const band = (at: (t: number, edge: 0 | 1) => Vector3, t0: number, t1: number, light: Rgb): void => {
    const cells = low ? 2 : 5;
    const faces = Array.from({ length: cells }, (_, cell) => {
      const [a, b] = [lerp(t0, t1, cell / cells), lerp(t0, t1, (cell + 1) / cells)];
      return [at(a, 0), at(b, 0), at(b, 1), at(a, 1)];
    });
    glow.push(glowing(polygons(faces, 0xffffff, back), lamp(options, light, [0.02, 0.022, 0.025])));
  };
  const hood = (d: number, deep: number) => (t: number, edge: 0 | 1): Vector3 => {
    const at = d - edge * deep;
    return point(at, t * planAt(at), topAt(at) + 0.1 * (1 - Math.abs(t)) + 0.02, 0.34);
  };
  /** 擋風玻璃上的一點：u 橫向 −1..1，v 由下往上 0..1。 */
  const screen = (u: number, v: number, out = 0.03): Vector3 => {
    const x = u * lerp(planAt(cowl) - 0.3, roofHalf - 0.08, v);
    const bow = 1 - u ** 2;
    return new Vector3(x, lerp(topAt(cowl) - 0.02, roof - 0.13 + 0.12 * bow, v) + out, lerp(-cowl + 0.55 * bow, -header + 0.35 * bow, v) + out);
  };
  const pane = (corners: readonly (readonly [number, number])[], light: Rgb): void => {
    glow.push(glowing(polygons([corners.map(([u, v]) => screen(u, v))], 0xffffff, back), lamp(options, light, [0.012, 0.013, 0.015])));
  };
  // 座椅與頭枕的影子、後視鏡。
  for (const side of [-1, 1]) {
    const u = 0.43 * side;
    pane([[u - 0.22, 0.05], [u + 0.22, 0.05], [u + 0.19, 0.4], [u + 0.12, 0.47], [u - 0.12, 0.47], [u - 0.19, 0.4]], [0.05, 0.05, 0.052]);
    pane([[u - 0.1, 0.5], [u + 0.1, 0.5], [u + 0.085, 0.68], [u - 0.085, 0.68]], [0.066, 0.066, 0.07]);
  }
  const line = (v: number, tall: number) => (t: number, edge: 0 | 1): Vector3 => screen(t, v + edge * tall, 0.045);
  band(line(0.8, 0.055), -0.72, 0.34, [0.62, 0.66, 0.68]);
  band(line(0.58, 0.03), -0.3, 0.66, [0.2, 0.215, 0.225]);
  band(hood(1.15, 0.09), -0.66, 0.2, [0.62, 0.66, 0.68]);
  band(hood(cowl * 0.66, 0.13), -0.3, 0.62, [0.42, 0.45, 0.47]);
  band((t, edge) => new Vector3(t * roofHalf, roof - 0.13 + 0.12 * (1 - t ** 2) + 0.05, -header - 0.1 + edge * 0.12 + 0.35 * (1 - t ** 2)), -0.8, 0.7, [0.5, 0.53, 0.55]);

  // ── 引擎蓋與行李廂的縫 ──
  if (!low) {
    const lines: Vector3[][] = [];
    const cut = (from: readonly [number, number], to: readonly [number, number]): void => {
      const lift = ([x, d]: readonly [number, number], out: number): Vector3 => {
        const crown = topAt(d) + 0.1 * (1 - Math.min(1, Math.abs(x) / planAt(d))) + 0.012;
        const across = Math.abs(from[0] - to[0]) > Math.abs(from[1] - to[1]);
        return new Vector3(x + (across ? 0 : out), crown, -d - (across ? out : 0));
      };
      lines.push([lift(from, -0.022), lift(to, -0.022), lift(to, 0.022), lift(from, 0.022)]);
    };
    for (const side of [-1, 1]) {
      const x = side * half * 0.74;
      cut([x * 0.94, 0.5], [x, 1.3]);
      cut([x, 1.3], [x, cowl - 0.35]);
      if (length - rearBase > 1.5) {
        cut([x, rearBase + 0.2], [x, length - 0.5]);
      }
    }
    gloss.push(polygons(lines, 0x0a0b0c, new Vector3(0, -50, -length / 2)));
  }

  // ── 輪子與車底 ──
  const dull: BufferGeometry[] = [];
  if (whole) {
    const segments = low ? 7 : 14;
    dull.push(only(block(-half + 0.5, half - 0.5, 0.42, 0.9, 0.7 - length, -0.7, 0x0a0a0b), 'front', 'back', 'left', 'right'));
    for (const d of axles) {
      for (const side of [-1, 1]) {
        const x = side * (half - 0.34);
        const face = (radius: number, out: number, color: number): BufferGeometry =>
          tinted(new CircleGeometry(radius, segments).rotateY((side * Math.PI) / 2).translate(x + side * out, tire, -d), color);
        dull.push(
          face(tire * 1.16, 0.36, 0x050506).translate(0, 0.03, 0),
          face(tire, 0.37, 0x141415),
          face(tire * 0.66, 0.38, 0x7d8184),
          face(tire * 0.2, 0.39, 0x2c2e30),
          tube(tire, tire, 0.68, 0, -0.34, 0, 0x141415, segments).rotateZ(Math.PI / 2).translate(x, tire, -d),
        );
      }
    }
  }
  return { gloss, dull, glow };
}
