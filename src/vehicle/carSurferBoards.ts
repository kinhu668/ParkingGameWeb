// 衝浪客老休旅車的車頂：行李架、三塊衝浪板、把它們綁住的帶子、長板尾巴上的紅布條。
// 三塊都是甲板朝下、鰭朝上，翹起來的方向一致才疊得起來。長板的尾端剛好在碰撞盒的最後面、鰭尖剛好在碰撞盒的
// 最高點；右邊是中長板疊一塊短板。
import { Color, type BufferGeometry } from 'three';
import type { VehicleDetail } from '../render/quality';
import { box, createBeamGeometry, merged, steps } from './carFittings';
import { bothSides } from './carModelKit';
import { carModelDimsM } from './carModels';
import { spline, type Knots } from './carShell';
import { ROOF_Y, type Piece } from './carSurferBody';
import { blockOf, dyed, mix, offsetPath, sheet, softened, tube, type Uv } from './carSurferKit';
import { FacetBuilder, type Point3 } from './facetBuilder';

const DIMS = carModelDimsM('surfer');

/** 兩根橫桿的 z、上緣的高度，以及泡棉墊被壓住以後的上緣：板子就擱在這個高度。 */
const BARS_Z = [-0.1, 1.42] as const;
const BAR_TOP_Y = 1.806;
const PAD_TOP_Y = 1.83;
const BAR_HALF_M = 0.745;
/** 上下兩塊板子之間墊著布，隔開這麼多。 */
const STACK_GAP_M = 0.008;

/** 板子的外形：第一欄都是離板頭多遠（板長的比例）。底弧是底面往甲板那一側翹起來多少。 */
interface Shape {
  readonly halfWidthM: Knots;
  readonly thicknessM: Knots;
  readonly rockerM: Knots;
}
const LONG: Shape = {
  halfWidthM: [
    [0, 0.002], [0.004, 0.058], [0.015, 0.108], [0.04, 0.165], [0.08, 0.212], [0.14, 0.25], [0.22, 0.274], [0.32, 0.29],
    [0.44, 0.2985], [0.56, 0.2965], [0.68, 0.284], [0.78, 0.262], [0.86, 0.23], [0.92, 0.194], [0.96, 0.158], [0.985, 0.12],
    [1, 0.082],
  ],
  thicknessM: [
    [0, 0.004], [0.004, 0.018], [0.015, 0.026], [0.04, 0.036], [0.1, 0.052], [0.2, 0.068], [0.4, 0.082], [0.55, 0.084],
    [0.75, 0.074], [0.9, 0.05], [0.97, 0.036], [1, 0.028],
  ],
  rockerM: [
    [0, 0.105], [0.02, 0.093], [0.06, 0.072], [0.12, 0.048], [0.2, 0.028], [0.3, 0.012], [0.45, 0.001], [0.6, 0],
    [0.75, 0.006], [0.88, 0.024], [0.95, 0.042], [1, 0.058],
  ],
};
const SHORT: Shape = {
  halfWidthM: [
    [0, 0.002], [0.01, 0.032], [0.04, 0.074], [0.1, 0.13], [0.2, 0.187], [0.35, 0.232], [0.5, 0.245], [0.65, 0.236],
    [0.8, 0.204], [0.9, 0.16], [0.96, 0.118], [0.985, 0.09], [1, 0.062],
  ],
  thicknessM: [[0, 0.003], [0.01, 0.014], [0.04, 0.024], [0.12, 0.04], [0.3, 0.056], [0.5, 0.062], [0.7, 0.056], [0.9, 0.034], [1, 0.02]],
  rockerM: [[0, 0.12], [0.04, 0.098], [0.12, 0.062], [0.25, 0.026], [0.45, 0.002], [0.6, 0], [0.8, 0.014], [0.92, 0.036], [1, 0.054]],
};

const STATIONS = {
  high: [0, 0.004, 0.015, 0.04, 0.08, 0.14, 0.22, 0.32, 0.44, 0.56, 0.68, 0.78, 0.86, 0.92, 0.96, 0.985, 1],
  low: [0, 0.015, 0.06, 0.16, 0.32, 0.56, 0.78, 0.92, 1],
} as const;
/** 一圈上的點離中線多遠（半寬的比例）：朝上的那一面從右到左，中間兩點是中線那一條的兩邊；朝下的那一面從左到右。 */
const AROUND = {
  high: { up: [1, 0.95, 0.78, 0.45], down: [-0.95, -0.72, 0.72, 0.95] },
  low: { up: [1, 0.8], down: [-0.8, 0.8] },
} as const;

interface Board {
  readonly shape: Shape;
  readonly xM: number;
  readonly noseZM: number;
  readonly lengthM: number;
  /** 半寬乘上多少。 */
  readonly widen: number;
  /** 中線那一條（條紋、木心）的半寬。 */
  readonly lineM: number;
}

/** 一塊擱好的板子。 */
interface LaidBoard {
  readonly board: Board;
  /** 在 z 處、離中線 share（半寬的比例）的表面高度。 */
  readonly surfaceYM: (zM: number, share: number, up: boolean) => number;
  readonly halfWidthM: (zM: number) => number;
}

/** 把板子擱上去：在兩個支點 [z, 高度] 剛好碰到，前後的傾斜就由這兩點決定。 */
function lay(board: Board, [front, rear]: readonly [Uv, Uv]): LaidBoard {
  const { shape, noseZM, lengthM } = board;
  const [widthAt, thicknessAt, rockerAt] = [spline(shape.halfWidthM), spline(shape.thicknessM), spline(shape.rockerM)];
  const alongOf = (zM: number): number => (zM - noseZM) / lengthM;
  /** 還沒擱上去的高度：朝上的底面平一點，朝下的甲板微微鼓起，兩面在板緣圓圓地接起來。 */
  const levelYM = (zM: number, share: number, up: boolean): number => {
    const at = alongOf(zM);
    const bulge = (1 - Math.abs(share) ** 2.4) ** (up ? 0.32 : 0.5);
    return -rockerAt(at) - thicknessAt(at) / 2 + ((up ? 1 : -1) * bulge * thicknessAt(at)) / 2;
  };
  const lift = ([zM, yM]: Uv): number => yM - levelYM(zM, 0, false);
  const slope = (lift(rear) - lift(front)) / (rear[0] - front[0]);
  return {
    board,
    surfaceYM: (zM, share, up) => levelYM(zM, share, up) + lift(front) + slope * (zM - front[0]),
    halfWidthM: (zM) => widthAt(alongOf(zM)) * board.widen,
  };
}

/** 板子在 z 處的一圈，從右側板緣往上繞；頭尾是同一點。 */
function sectionOf({ board, surfaceYM, halfWidthM }: LaidBoard, zM: number, detail: VehicleDetail): Point3[] {
  const halfM = halfWidthM(zM);
  const line = Math.min(board.lineM / halfM, 0.3);
  const { up, down } = AROUND[detail];
  const upper = [...up, line, -line, ...[...up].reverse().map((share) => -share)];
  const point = (share: number, isUp: boolean): Point3 => [board.xM + share * halfM, surfaceYM(zM, share, isUp), zM];
  const ring = [...upper.map((share) => point(share, true)), ...down.map((share) => point(share, false))];
  return [...ring, ring[0] ?? [0, 0, 0]];
}

/** 板子的殼，分成中線那一條與其餘的部分；尾端是切平的。 */
function createBoard(laid: LaidBoard, detail: VehicleDetail): { shell: BufferGeometry; line: BufferGeometry } {
  const { board, surfaceYM } = laid;
  const rings = STATIONS[detail].map((at) => sectionOf(laid, board.noseZM + at * board.lengthM, detail));
  const lineAt = AROUND[detail].up.length;
  const outward = ({ x, y, z }: { x: number; y: number; z: number }): Point3 => {
    const middleYM = (surfaceYM(z, 0, true) + surfaceYM(z, 0, false)) / 2;
    return [x - board.xM, 9 * (y - middleYM), 0];
  };
  const tail = rings.at(-1) ?? [];
  const tailZM = board.noseZM + board.lengthM;
  const cap = new FacetBuilder().fan(tail.slice(1), [board.xM, surfaceYM(tailZM, 0, false) + 0.012, tailZM], [0, 0, 1]).build();
  const shell = merged([
    sheet(rings.map((ring) => ring.slice(0, lineAt + 1)), outward),
    sheet(rings.map((ring) => ring.slice(lineAt + 1)), outward),
    cap,
  ]);
  return {
    shell: softened(shell, 55),
    line: softened(sheet(rings.map((ring) => ring.slice(lineAt, lineAt + 2)), [0, 1, 0]), 55),
  };
}

/** 往後掠的鰭：[高度的比例, 前緣, 後緣]，前後緣是離鰭根前端多遠（鰭高的比例）。 */
const FIN: readonly (readonly [number, number, number])[] = [
  [0, 0, 0.64], [0.25, 0.16, 0.6], [0.5, 0.36, 0.66], [0.75, 0.6, 0.78], [0.93, 0.82, 0.92], [1, 0.94, 0.96],
];
/** @param foot 鰭根前端的位置；leanM：鰭尖往外側歪多少 */
function createFin([xM, footYM, zM]: Point3, tipYM: number, detail: VehicleDetail, leanM = 0): BufferGeometry {
  const heightM = tipYM - footYM;
  const levels = FIN.filter((_, index) => detail === 'high' || index % 2 === 0 || index === FIN.length - 1);
  const rings = levels.map(([up, front, rear]): Point3[] => {
    const [frontZM, rearZM] = [zM + front * heightM, zM + rear * heightM];
    const halfM = 0.02 * heightM * (1.25 - up);
    const middleXM = xM + leanM * up;
    const yM = footYM + up * heightM;
    const thickestZM = mix(frontZM, rearZM, 0.35);
    return [[middleXM, yM, frontZM], [middleXM + halfM, yM, thickestZM], [middleXM, yM, rearZM], [middleXM - halfM, yM, thickestZM]];
  });
  return softened(new FacetBuilder().loop(rings).build(), 40);
}

/** 拉緊的帶子走的路：一群點的上緣凸包，從左到右。 */
function tautOver(points: readonly Uv[]): Uv[] {
  const hull: Uv[] = [];
  for (const point of [...points].sort((a, b) => a[0] - b[0])) {
    const bendsUp = (): boolean => {
      const [from, over] = [hull.at(-2), hull.at(-1)];
      return from !== undefined && over !== undefined && (over[0] - from[0]) * (point[1] - from[1]) >= (over[1] - from[1]) * (point[0] - from[0]);
    };
    while (bendsUp()) {
      hull.pop();
    }
    hull.push(point);
  }
  return hull;
}

/** x-y 平面上的一條路徑拉出來的帶子（寬度沿 z），正反兩面。 */
function strap(path: readonly Uv[], zM: number, widthM: number): BufferGeometry {
  const face = (offM: number): Point3[][] => {
    const line = offsetPath(path, offM, false);
    return [-0.5, 0.5].map((across) => line.map(([x, y]): Point3 => [x, y, zM + across * widthM]));
  };
  const [first, second] = [path[0] ?? [0, 0], path[1] ?? [0, 0]];
  const left: Point3 = [first[1] - second[1], second[0] - first[0], 0];
  return merged([sheet(face(0.005), left), sheet(face(0.002), [-left[0], -left[1], 0])]);
}

/** 行李架：兩側的亮管與支腳、兩根黑色橫桿與上面的泡棉墊。 */
function createRack(detail: VehicleDetail): Piece[] {
  const railXM = 0.7;
  const railYM = BAR_TOP_Y - 0.034;
  const footYM = ROOF_Y - 0.045;
  const [frontZM, rearZM] = [-0.42, 1.68];
  const railPath: Point3[] = [
    [railXM, footYM, frontZM - 0.05], [railXM, railYM - 0.02, frontZM - 0.012], [railXM, railYM, frontZM + 0.02],
    [railXM, railYM, rearZM - 0.02], [railXM, railYM - 0.02, rearZM + 0.012], [railXM, footYM, rearZM + 0.05],
  ];
  const rail = tube(railPath, 0.011, detail === 'high' ? 6 : 4, 'open');
  const feet = [-0.1, 0.66, 1.42].map((zM) => createBeamGeometry([railXM, footYM, zM], [railXM, railYM, zM], 0.02));
  const pads = BARS_Z.flatMap((zM) =>
    [-0.4, 0.36].map((xM) => blockOf(detail, [0.5, 0.05, 0.085], [xM, PAD_TOP_Y - 0.027, zM], 0.014)),
  );
  return [
    ['chrome', bothSides(rail)],
    ['trim', merged([...feet.map(bothSides), ...BARS_Z.map((zM) => box([2 * BAR_HALF_M, 0.026, 0.042], [0, BAR_TOP_Y - 0.013, zM]))])],
    ['cargo', dyed(merged(pads), 0x2c3440)],
  ];
}

/** 長板尾巴上的紅布條：緊貼著板子繞一圈打結，剩下的往下垂，越往下皺摺越大。 */
function createRag(laid: LaidBoard, detail: VehicleDetail): BufferGeometry {
  const zM = 2.775;
  const { xM } = laid.board;
  const middleYM = (laid.surfaceYM(zM, 0, true) + laid.surfaceYM(zM, 0, false)) / 2;
  const band = [-0.022, 0.022].map((offZM) =>
    sectionOf(laid, zM + offZM, detail).map(([x, y, z]): Point3 => [x + 0.005 * Math.sign(x - xM), y + 0.005 * Math.sign(y - middleYM), z]),
  );
  const knot: Point3 = [xM + 0.06, laid.surfaceYM(zM, 0, false) - 0.012, zM];
  const cloth = (offM: number): Point3[][] =>
    steps(0, 1, detail === 'high' ? 5 : 3).map((down) =>
      steps(-1, 1, detail === 'high' ? 8 : 4).map((across): Point3 => {
        const halfM = mix(0.018, 0.115, down ** 0.7);
        const fold = mix(0.006, 0.024, down) * Math.sin(5.6 * across + 1.8 * down);
        return [knot[0] + halfM * across + 0.03 * down, knot[1] - (0.27 + 0.045 * Math.sin(2.4 * across + 0.7)) * down, knot[2] + fold + offM];
      }),
    );
  return dyed(
    merged([
      sheet(band, (at) => [at.x - xM, 5 * (at.y - middleYM), 0]),
      blockOf(detail, [0.05, 0.034, 0.04], knot, 0.012),
      sheet(cloth(0.002), [0, 0, 1]),
      sheet(cloth(-0.002), [0, 0, -1]),
    ]),
    0x8f1a17,
  );
}

export function createSurferBoards(detail: VehicleDetail): Piece[] {
  const onPads: readonly [Uv, Uv] = [[BARS_Z[0], PAD_TOP_Y], [BARS_Z[1], PAD_TOP_Y]];
  const longM = 3.353;
  const long = lay({ shape: LONG, xM: -0.4, noseZM: DIMS.lengthM / 2 - longM, lengthM: longM, widen: 1, lineM: 0.05 }, onPads);
  const middle = lay({ shape: LONG, xM: 0.35, noseZM: -0.3, lengthM: 2.36, widen: 0.92, lineM: 0.005 }, onPads);
  const restZM = [0.15, 1.15] as const;
  // 短板比底下的中長板往左多出一點：4-3 的太陽在正後方，中長板的左緣露出來的話，影子的邊會在上面鋸齒。
  const shortXM = 0.27;
  const short = lay(
    { shape: SHORT, xM: shortXM, noseZM: -0.22, lengthM: 1.83, widen: 1, lineM: 0.004 },
    [[restZM[0], middle.surfaceYM(restZM[0], 0, true) + STACK_GAP_M], [restZM[1], middle.surfaceYM(restZM[1], 0, true) + STACK_GAP_M]],
  );
  const boards = [long, middle, short];
  const [longShell, middleShell, shortShell] = boards.map((laid) => createBoard(laid, detail)) as [ReturnType<typeof createBoard>, ReturnType<typeof createBoard>, ReturnType<typeof createBoard>];

  // 帶子：每根橫桿旁邊一條，左端是帶扣，多出來的一截垂在車窗外面。
  const straps = BARS_Z.map((barZM) => {
    const zM = barZM + 0.06;
    const ends: Uv[] = [[-BAR_HALF_M - 0.004, BAR_TOP_Y - 0.03], [BAR_HALF_M + 0.004, BAR_TOP_Y - 0.03]];
    const over = boards.flatMap((laid) => sectionOf(laid, zM, detail).map(([x, y]): Uv => [x, y]));
    return strap(tautOver([...ends, ...over]), zM, 0.03);
  });
  const looseEnds = [
    strap([[-0.752, 1.79], [-0.81, 1.71], [-0.826, 1.6], [-0.83, 1.5]], BARS_Z[0] + 0.06, 0.026),
    strap([[0.752, 1.79], [0.8, 1.72], [0.815, 1.64]], BARS_Z[1] + 0.06, 0.03),
  ];
  const buckles = BARS_Z.map((barZM) => box([0.014, 0.05, 0.042], [-BAR_HALF_M - 0.006, BAR_TOP_Y + 0.004, barZM + 0.06]));

  const [longFinZM, middleFinZM] = [2.38, 1.76];
  const [shortTailZM, shortTop] = [1.61, (zM: number): number => short.surfaceYM(zM, 0.4, true) - 0.004];
  const shortFins = [
    createFin([shortXM, short.surfaceYM(shortTailZM - 0.14, 0, true) - 0.004, shortTailZM - 0.14], shortTop(shortTailZM - 0.14) + 0.115, detail),
    ...[-1, 1].map((side) => createFin([shortXM + side * 0.105, shortTop(shortTailZM - 0.29), shortTailZM - 0.29], shortTop(shortTailZM - 0.29) + 0.11, detail, side * 0.012)),
  ];
  const foam = new Color(0xd9d2bd);
  const tipped = new Color(0x2f6f8f);
  return [
    ...createRack(detail),
    ['accent', longShell.shell],
    ['cargo', merged([
      dyed(longShell.line, 0xd9765a),
      dyed(middleShell.shell, 0xc48536),
      dyed(middleShell.line, 0x5a3a20),
      dyed(shortShell.shell, ({ z }) => (z < 0.12 ? tipped : foam)),
      dyed(shortShell.line, 0x8a6a45),
      dyed(createFin([long.board.xM, long.surfaceYM(longFinZM, 0, true) - 0.006, longFinZM], DIMS.heightM, detail), 0x74191c),
      dyed(createFin([middle.board.xM, middle.surfaceYM(middleFinZM, 0, true) - 0.005, middleFinZM], middle.surfaceYM(middleFinZM, 0, true) + 0.17, detail), 0xc9c2ac),
      dyed(merged(shortFins), 0x1d3b46),
      dyed(merged([...straps, ...looseEnds]), 0x24272c),
      createRag(long, detail),
    ])],
    ['chrome', merged(buckles)],
  ];
}
