// 座椅：斷面沿椅背（往上）與椅墊（往前）排開。中間一塊布、兩側鼓起來的側翼、背後的殼；接縫與車線是凹進去的溝。
import { Matrix4 } from 'three';
import type { Point3 } from '../facetBuilder';
import { isTwoSeater, type Bay } from './cabinTypes';
import { lathe } from './cabinDash';
import { PartMesh, curve, look, type Look } from './partMesh';
import { bevelBox, cap, pillow, place, tube } from './partShapes';

type Fabric = 'center' | 'side' | 'shell';

/** 半邊的斷面，從正面的中央往外、繞到背面的中央：[離中央（半寬的幾分之幾）, 側翼（幾分之幾）, 厚度（幾分之幾）, 布料]。 */
const PROFILE: readonly (readonly [across: number, bolster: number, depth: number, fabric: Fabric])[] = [
  [0, 0, 0, 'center'],
  [0.3, 0.02, 0, 'center'],
  [0.54, 0.09, 0, 'center'],
  [0.58, -0.06, 0, 'center'],
  [0.58, -0.06, 0, 'side'],
  [0.64, 0.5, 0, 'side'],
  [0.71, 0.86, 0, 'side'],
  [0.8, 1, 0, 'side'],
  [0.9, 0.86, 0, 'side'],
  [0.97, 0.5, 0.04, 'side'],
  [1, 0.12, 0.2, 'side'],
  [0.99, 0, 0.55, 'side'],
  [0.9, 0, 0.96, 'side'],
  [0.9, 0, 0.96, 'shell'],
  [0.72, 0, 1.05, 'shell'],
  [0, 0, 1.1, 'shell'],
];
/** 又直又窄的高背椅：正面全是布，側面和背後是殼。 */
const HIGHBACK: typeof PROFILE = [
  [0, 0, 0, 'center'],
  [0.3, 0.02, 0, 'center'],
  [0.56, 0.08, 0, 'center'],
  [0.6, 0, 0, 'center'],
  [0.6, 0, 0, 'side'],
  [0.68, 0.5, 0, 'side'],
  [0.8, 1, 0, 'side'],
  [0.92, 0.8, 0.02, 'side'],
  [0.98, 0.4, 0.12, 'side'],
  [0.98, 0.4, 0.12, 'shell'],
  [1, 0.1, 0.35, 'shell'],
  [0.97, 0, 0.75, 'shell'],
  [0.86, 0, 1, 'shell'],
  [0, 0, 1.08, 'shell'],
];
/** 一整圈：右半邊接鏡射的左半邊。 */
const ringOf = (half: typeof PROFILE) => [
  ...half.map((point) => [1, point] as const),
  ...half.slice(1, -1).map((point) => [-1, point] as const).reverse(),
];
const RING = ringOf(PROFILE);
/** 遠看的車：只留轉折的點。 */
const PLAIN_RING = ringOf(PROFILE.filter((_, index) => [0, 3, 4, 7, 10, 12, 13, 15].includes(index)));
const RINGS = [RING, PLAIN_RING] as const;
const HIGHBACK_RINGS = [ringOf(HIGHBACK), ringOf(HIGHBACK.filter((_, index) => [0, 3, 4, 6, 8, 9, 11, 13].includes(index)))] as const;

/** 一站：沿長度的位置、半寬、側翼多高、中間鼓多少、多厚。 */
type Station = readonly [along: number, half: number, bolster: number, bulge: number, depth: number];

/** 照站排開；map 把（橫向、離坐面多高、沿長度）換成座椅的座標。站很少的是遠看的車。 */
function upholster(
  mesh: PartMesh,
  stations: readonly Station[],
  map: (across: number, out: number, along: number) => Point3,
  looks: Readonly<Record<Fabric, Look>>,
  outward: readonly [first: Point3, last: Point3],
  [near, far]: typeof RINGS = RINGS,
): void {
  const ring = stations.length > 8 ? near : far;
  const rows = stations.map(([along, half, bolster, bulge, depth]) =>
    ring.map(([side, [across, rise, thick]]) =>
      map(side * across * half, bulge * (1 - across * across) + bolster * rise - depth * thick, along),
    ),
  );
  mesh.grid(rows, (column) => looks[ring[column]?.[1][3] ?? 'side'], { closed: true });
  const [first, last] = [rows[0], rows[rows.length - 1]];
  if (first !== undefined && last !== undefined) {
    cap(mesh, first, looks.side, outward[0]);
    cap(mesh, last, looks.side, outward[1]);
  }
}

type Curve = (t: number) => number;

/** 從曲線取站；seams 是橫的車線：那裡的布往下凹。 */
function sample(at: readonly number[], seams: readonly number[], [half, bolster, bulge, depth]: readonly [Curve, Curve, Curve, Curve]): Station[] {
  return [...at, ...seams.flatMap((seam) => [seam - 0.011, seam, seam + 0.011])]
    .sort((a, b) => a - b)
    .map((t) => [t, half(t), bolster(t), bulge(t) - (seams.includes(t) ? 0.007 : 0), depth(t)]);
}

/** 椅背後仰多少。 */
const RECLINE_RAD = 0.36;

/** 一張前座。原點在椅墊與椅背相接的地方（坐面的高度），朝 −Z。 */
function createSeat({ style, shape, eye, high }: Bay, seatY: number): PartMesh {
  const { kind, center, side, shell } = style.seats;
  const looks = { center, side, shell };
  const mesh = new PartMesh();
  const pick = (all: readonly number[], few: readonly number[]): readonly number[] => (high ? all : few);
  const sew = (seams: readonly number[]): readonly number[] => (high ? seams : []);

  const back = new PartMesh();
  const onBack = (across: number, out: number, along: number): Point3 => [across, along, -out];
  if (kind === 'sport') {
    upholster(
      back,
      sample(
        pick([-0.04, 0.03, 0.2, 0.32, 0.42, 0.48, 0.52, 0.545, 0.562, 0.572, 0.577], [-0.04, 0.12, 0.3, 0.46, 0.55, 0.575]),
        sew([0.1, 0.17, 0.24, 0.31, 0.38, 0.45]),
        [
          curve([-0.04, 0.23], [0.1, 0.248], [0.3, 0.244], [0.46, 0.235], [0.53, 0.215], [0.56, 0.19], [0.577, 0.15]),
          curve([-0.04, 0.05], [0.12, 0.085], [0.32, 0.075], [0.48, 0.04], [0.577, 0.004]),
          curve([-0.04, 0], [0.12, 0.022], [0.32, 0.006], [0.5, 0.012], [0.577, 0]),
          curve([-0.04, 0.09], [0.2, 0.1], [0.48, 0.08], [0.56, 0.055], [0.577, 0.025]),
        ],
      ),
      onBack,
      looks,
      [[0, -1, 0], [0, 1, 0]],
    );
    // 分開的頭枕，兩根鍍鉻的桿。
    back.append(pillow([0.25, 0.155, 0.095], 0.034, side, { steps: high ? [18, 4] : [8, 1] }), place([0, 0.69, 0.012]));
    if (high) {
      back.append(pillow([0.16, 0.115, 0.03], 0.013, center, { steps: [14, 3] }), place([0, 0.69, -0.026]));
      for (const sign of [-1, 1]) {
        tube(back, [[sign * 0.055, 0.55, 0.03], [sign * 0.055, 0.64, 0.02]], 0.006, 8, look(0xb8babd, 0.25, 1));
      }
    }
  } else if (kind === 'highback') {
    upholster(
      back,
      sample(
        pick(
          [-0.02, 0.03, 0.12, 0.22, 0.32, 0.4, 0.46, 0.57, 0.61, 0.64, 0.662, 0.678, 0.69, 0.697, 0.7],
          [-0.02, 0.12, 0.3, 0.45, 0.6, 0.66, 0.7],
        ),
        sew([0.525]),
        [
          curve([-0.04, 0.2], [0.08, 0.222], [0.25, 0.225], [0.36, 0.2], [0.45, 0.163], [0.545, 0.139], [0.605, 0.131], [0.64, 0.12], [0.668, 0.1], [0.685, 0.078], [0.7, 0.03]),
          curve([-0.04, 0.04], [0.1, 0.075], [0.28, 0.068], [0.42, 0.035], [0.55, 0.012], [0.7, 0.002]),
          curve([-0.04, 0], [0.12, 0.02], [0.3, 0.006], [0.5, 0.01], [0.6, 0.022], [0.7, 0.004]),
          curve([-0.04, 0.09], [0.2, 0.1], [0.45, 0.078], [0.6, 0.062], [0.67, 0.045], [0.7, 0.018]),
        ],
      ),
      // 坐得低、椅背高：頂端照照片在眼睛上面 4 公分。
      (across, out, along) => onBack(across, out, 1.05 * along),
      looks,
      [[0, -1, 0], [0, 1, 0]],
      HIGHBACK_RINGS,
    );
  } else {
    upholster(
      back,
      sample(
        pick(
          [-0.04, 0.03, 0.2, 0.32, 0.41, 0.48, 0.52, 0.55, 0.58, 0.62, 0.66, 0.71, 0.75, 0.78, 0.8, 0.812, 0.818],
          [-0.04, 0.12, 0.3, 0.46, 0.57, 0.62, 0.74, 0.818],
        ),
        sew([0.1, 0.19, 0.28, 0.37]),
        [
          curve([-0.04, 0.235], [0.1, 0.25], [0.25, 0.245], [0.42, 0.272], [0.5, 0.262], [0.56, 0.2], [0.62, 0.138], [0.74, 0.128], [0.785, 0.112], [0.818, 0.07]),
          curve([-0.04, 0.06], [0.12, 0.105], [0.3, 0.085], [0.44, 0.1], [0.56, 0.035], [0.62, 0.012], [0.74, 0.02], [0.818, 0.004]),
          curve([-0.04, 0], [0.12, 0.022], [0.3, 0.006], [0.56, 0.01], [0.68, 0.045], [0.79, 0.032], [0.818, 0.016]),
          curve([-0.04, 0.09], [0.2, 0.1], [0.5, 0.075], [0.62, 0.055], [0.74, 0.05], [0.8, 0.036], [0.818, 0.018]),
        ],
      ),
      onBack,
      looks,
      [[0, -1, 0], [0, 1, 0]],
    );
    if (kind === 'harness' && high) {
      const hole = look(0x070708, 0.95);
      const rim = look(0x1f2022, 0.6);
      for (const sign of [-1, 1]) {
        back.append(
          lathe([[-0.012, 0.029, rim], [0.001, 0.029, rim], [0.003, 0.0265, rim], [0.001, 0.0245, rim], [-0.002, 0.0235, hole, 0.3], [-0.002, 0, hole, 0.3]], 18),
          place([sign * 0.092, 0.545, -0.024], 0.1, Math.PI, sign * 0.35).multiply(new Matrix4().makeScale(1.45, 0.8, 1)),
        );
      }
    }
  }
  mesh.append(back, place([0, 0, 0], RECLINE_RAD));

  // 椅墊：從椅背的底往前，前緣往下圓。
  const narrow = kind === 'highback' ? 0.9 : 1;
  const drop = curve([0, 0.02], [0.18, 0], [0.38, 0.022], [0.43, 0.017], [0.465, 0], [0.485, -0.02], [0.495, -0.045]);
  upholster(
    mesh,
    sample(
      pick([0, 0.06, 0.22, 0.3, 0.36, 0.4, 0.43, 0.455, 0.473, 0.486, 0.495], [0, 0.18, 0.38, 0.495]),
      sew(kind === 'highback' ? [] : [0.12, 0.19, 0.26]),
      [
        curve([0, narrow * 0.225], [0.18, narrow * 0.245], [0.38, narrow * 0.25], [0.45, narrow * 0.243], [0.495, narrow * 0.215]),
        curve([0, 0.03], [0.18, 0.06], [0.38, 0.05], [0.44, 0.034], [0.495, 0.004]),
        curve([0, 0], [0.2, 0.004], [0.4, 0.016], [0.495, 0]),
        curve([0, 0.12], [0.3, 0.13], [0.44, 0.12], [0.495, 0.06]),
      ],
    ),
    (across, out, along) => [across, out + drop(along), 0.03 - along],
    { center, side, shell: side },
    [[0, 0, 1], [0, 0, -1]],
  );
  // 底下的滑軌座。
  const rail = look(0x1d1e20, 0.85);
  const height = seatY - 0.12 - shape.floorYM;
  if (height > 0.02) {
    mesh.append(bevelBox([0.38, height, 0.4], 0.01, rail, 0.5), place([0, -0.12 - height / 2, -0.2]));
  }
  if (high) {
    // 靠中央通道的安全帶插座，紅色的按鈕。
    const inner = eye[0] < 0 ? 1 : -1;
    const at = [inner * 0.262, 0.02, -0.01] as const;
    tube(mesh, [[at[0], -0.1, 0.03], at], 0.008, 6, rail);
    mesh.append(bevelBox([0.022, 0.06, 0.036], 0.004, look(0x26272a, 0.5)), place([at[0], 0.045, -0.012], -0.15));
    mesh.append(bevelBox([0.014, 0.004, 0.018], 0.001, look(0xb3231c, 0.45)), place([at[0], 0.0765, -0.0165], -0.15));
  }
  return mesh;
}

/** 前座兩張（左右鏡射）與後座。 */
export function addSeats(mesh: PartMesh, bay: Bay): void {
  const { eye, style, shape, high, rearZ, arch } = bay;
  // 眼睛到坐面大約 66 公分；椅背底部在眼睛後面一點點。
  const seatY = eye[1] - 0.665;
  const seat = createSeat(bay, seatY);
  const driver: Point3 = [eye[0], seatY, eye[2] + 0.045];
  mesh.append(seat, place(driver));
  mesh.append(seat, place([-driver[0], driver[1], driver[2]]).multiply(new Matrix4().makeScale(-1, 1, 1)));
  if (isTwoSeater(style)) {
    return;
  }
  const { center, side } = style.seats;
  const looks = { center, side, shell: side };
  const cushionY = Math.min(seatY + 0.04, shape.floorYM + 0.27);
  const top = Math.min(shape.sillYM - 0.02, cushionY + 0.52) - cushionY;
  /** 一片墊子由一端到另一端：邊緣磨圓。 */
  const stations = (half: number, depth: number, swell: number): Station[] =>
    (high ? [0, 0.01, 0.035, 0.08, 0.15, 0.3, 0.5, 0.7, 0.85, 0.92, 0.965, 0.99, 1] : [0, 0.08, 0.92, 1]).map((share): Station => {
      const end = Math.max(1 - Math.min(share, 1 - share) / 0.15, 0);
      const inset = 1 - Math.sqrt(1 - end ** 2);
      return [share, half * (1 - 0.1 * inset), swell * (1 - inset), 0.012 * (1 - inset), depth * (1 - 0.6 * inset)];
    });
  // 兩個座位各一片，中間隔著一截窄的。椅背夾在輪拱之間；四門車的椅墊寬到車門。
  const backHalf = (arch.halfM - 0.06) / 2;
  const cushionHalf = style.trim.doors === 2 ? backHalf : (shape.halfWidthM(cushionY, rearZ - 0.3) - 0.11) / 2;
  const back = new PartMesh();
  upholster(back, stations(backHalf, 0.13, 0.03), (across, out, share) => [across, -0.05 + share * (top + 0.05), -out], looks, [[0, -1, 0], [0, 1, 0]]);
  const cushion = new PartMesh();
  upholster(cushion, stations(cushionHalf, 0.16, 0.025), (across, out, share) => [across, out, -0.42 * share], looks, [[0, 0, 1], [0, 0, -1]]);
  const lean = new Matrix4().multiplyMatrices(place([0, cushionY + 0.005, rearZ]), place([0, 0, 0], 0.35));
  for (const sign of [-1, 1]) {
    mesh.append(back, lean.clone().multiply(place([sign * (0.05 + backHalf), 0, 0])));
    mesh.append(cushion, place([sign * (0.05 + cushionHalf), cushionY, rearZ], 0.05));
  }
  const steps = high ? ([14, 3] as const) : ([8, 1] as const);
  mesh.append(pillow([0.11, 0.15, 0.4], 0.035, side, { steps }), place([0, cushionY - 0.08, rearZ - 0.2], 0.05));
  mesh.append(pillow([0.11, top, 0.12], 0.035, side, { steps }), lean.clone().multiply(place([0, top / 2 - 0.02, 0.06])));
  // 椅背兩旁、輪拱上面的固定側墊。
  const outer = shape.halfWidthM(shape.sillYM - 0.02, rearZ + 0.25) - 0.004;
  const above = shape.sillYM - 0.02 - arch.yM;
  if (above > 0.05) {
    for (const sign of [-1, 1]) {
      const rise = arch.yM + above / 2 - cushionY;
      const at: Point3 = [(sign * (arch.halfM - 0.02 + outer)) / 2, rise / Math.cos(0.35), 0.07];
      mesh.append(pillow([outer - arch.halfM + 0.02, above, 0.14], 0.03, side, { steps }), lean.clone().multiply(place(at)));
    }
  }
}
