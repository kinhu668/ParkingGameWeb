// 雙座轉子跑車的線：板縫、窗框、燈條的邊都是照片上量的空間曲線，相鄰的板子共用同一條。只做右半邊。
import { splitAt } from './gtcoupeParts';
import { Skin, type FlatKnot, type SurfaceLine } from './panels';
import { rotaryOpenings } from './rotaryOpenings';
import { rotaryField } from './rotaryShape';
import {
  cornerWay,
  FLANK_WAY,
  settle,
  SIDE_VIEW,
  TOP_VIEW,
  wallChart,
  wrapChart,
  type Chart,
  type SurfacePoint,
} from './surface';

/** 側面捲到車頂；車頭從中線繞過前角、往上捲到引擎蓋（軸在車牌底座的後面，底座上面那片檯面才斜斜地看得到）；車尾繞過後角。 */
export const GIRTH = wrapChart(FLANK_WAY, 0.36, 0.5, 0.5);
export const NOSE_WRAP = wrapChart(cornerWay(-1, { xM: 0.27, zM: -1.5 }, 0.55), 0.4, 0.4, 0.25);
export const TAIL_WALL = wallChart(cornerWay(1, { xM: 0.45, zM: 1.5 }, 0.35), 0.45);
export const GAP_M = 0.004;
/** 輪拱、車底的折邊折進去多少。 */
const RETURN_M = 0.024;
/** 門檻下緣的高度。 */
const SILL_LOW_Y_M = 0.195;

type Point = readonly [number, number, number];
export type RotaryLines = ReturnType<typeof rotaryLines>;

export function rotaryLines(skin: Skin) {
  const line = (chart: Chart, ...knots: readonly (FlatKnot | SurfacePoint)[]): SurfaceLine =>
    skin.trace(chart, knots);
  /** 照片上量到的點拉到曲面上。 */
  const near = (point: Point): SurfacePoint => settle(rotaryField, ...point);
  const through = (chart: Chart, ...points: readonly (Point | SurfacePoint)[]): SurfaceLine =>
    skin.trace(chart, points.map((p) => ('nx' in p ? p : near(p))));

  // 引擎蓋與掀起式頭燈的蓋子：蓋子是一片杏仁，引擎蓋、翼子板、保險桿的縫各接在它的一段上。
  const noseTop = skin.spot(TOP_VIEW, 0, -1.8865);
  const lidIn = skin.spot(TOP_VIEW, 0.458, -1.8135);
  const lidRear = skin.spot(TOP_VIEW, 0.683, -1.543);
  const lidOut = skin.spot(TOP_VIEW, 0.7055, -1.743);
  const bonnetFront = line(TOP_VIEW, noseTop, [0.1, -1.8815], [0.21, -1.866], [0.317, -1.843], [0.4, -1.825], lidIn);
  const lidInner = line(
    TOP_VIEW,
    lidIn,
    [0.4605, -1.743],
    [0.4645, -1.685],
    [0.4685, -1.63],
    [0.48, -1.5935],
    [0.502, -1.5635],
    [0.532, -1.545],
    [0.568, -1.5365],
    [0.606, -1.534],
    [0.644, -1.5375],
    lidRear,
  );
  const lidOuter = line(
    TOP_VIEW,
    lidRear,
    [0.704, -1.545],
    [0.7235, -1.5525],
    [0.7385, -1.5655],
    [0.7475, -1.585],
    [0.749, -1.607],
    [0.7455, -1.634],
    [0.735, -1.668],
    [0.7215, -1.702],
    lidOut,
  );
  const lidFront = line(
    TOP_VIEW,
    lidOut,
    [0.69, -1.7595],
    [0.666, -1.78],
    [0.633, -1.8005],
    [0.598, -1.8155],
    [0.56, -1.828],
    [0.525, -1.8375],
    [0.5, -1.8405],
    [0.48, -1.8375],
    [0.4655, -1.828],
    lidIn,
  );
  const bonnetRear = skin.spot(TOP_VIEW, 0.676, -0.562);
  const wingGap = line(
    TOP_VIEW,
    lidRear,
    [0.685, -1.45],
    [0.6885, -1.33],
    [0.6915, -1.2],
    [0.692, -1.08],
    [0.69, -0.97],
    [0.686, -0.85],
    [0.682, -0.72],
    bonnetRear,
  );
  const cowlCentre = skin.spot(TOP_VIEW, 0, -0.804);
  const bonnetBack = line(TOP_VIEW, cowlCentre, [0.15, -0.7945], [0.3, -0.7695], [0.42, -0.733], [0.52, -0.687], [0.61, -0.62], bonnetRear);

  // 前輪拱：一條線，翼子板和保險桿各分一段。
  const wingLow = skin.spot(SIDE_VIEW, -0.884, SILL_LOW_Y_M);
  const archBumperF = near([0.861, 0.476, -1.5515]);
  const lipEnd = near([0.817, 0.224, -1.59]);
  const archF = line(
    SIDE_VIEW,
    wingLow,
    [-0.8845, 0.265],
    [-0.8875, 0.35],
    [-0.9172, 0.4552],
    [-0.9753, 0.5482],
    [-1.0461, 0.6059],
    [-1.143, 0.6409],
    [-1.2419, 0.648],
    [-1.3331, 0.6322],
    [-1.4134, 0.5991],
    [-1.4823, 0.5509],
    archBumperF,
    [-1.5855, 0.415],
    [-1.6025, 0.345],
    [-1.6015, 0.28],
    lipEnd,
  );
  const [archFTop, archFNose] = splitAt(archF, archBumperF);
  const wingCorner = near([0.8352, 0.4805, -1.6615]);
  const bumperGap = through(
    NOSE_WRAP,
    lidOut,
    [0.7235, 0.6006, -1.7379],
    [0.7441, 0.5938, -1.732],
    [0.7624, 0.5853, -1.7252],
    [0.7877, 0.5677, -1.7123],
    [0.8039, 0.55, -1.7015],
    [0.8147, 0.5333, -1.6927],
    [0.8227, 0.5176, -1.6837],
    wingCorner,
  );
  const bumperLevel = through(NOSE_WRAP, wingCorner, [0.8436, 0.4763, -1.6305], [0.85, 0.4755, -1.6047], archBumperF);

  // 車門：前緣一條；下緣從前下角一路彎到側窗的尖角，是一條大弧線。
  const screenFoot = skin.spot(TOP_VIEW, 0.6945, -0.4775);
  const doorTop = near([0.7087, 0.7936, -0.4111]);
  const doorLow = near([0.8166, 0.2449, -0.485]);
  const windowFront = near([0.7045, 0.8, -0.3575]);
  const windowTip = near([0.7058, 0.866, 0.7311]);
  const doorFront = through(
    GIRTH,
    doorTop,
    [0.7835, 0.757, -0.4614],
    [0.8308, 0.7127, -0.4911],
    [0.8506, 0.6699, -0.5035],
    [0.8597, 0.6333, -0.5086],
    [0.8656, 0.5466, -0.5147],
    [0.8585, 0.4604, -0.5206],
    [0.8438, 0.3797, -0.5203],
    [0.8257, 0.293, -0.5037],
    doorLow,
  );
  const doorRear = through(
    GIRTH,
    doorLow,
    [0.8165, 0.2428, -0.4109],
    [0.8161, 0.2485, -0.3253],
    [0.8158, 0.2565, -0.24],
    [0.8143, 0.2645, -0.067],
    [0.814, 0.2704, 0.0423],
    [0.8162, 0.2857, 0.1676],
    [0.8201, 0.3099, 0.3143],
    [0.8272, 0.358, 0.473],
    [0.8434, 0.4372, 0.5884],
    [0.866, 0.566, 0.6764],
    [0.8372, 0.7151, 0.7214],
    [0.7249, 0.848, 0.7334],
    windowTip,
  );
  const wingSill = line(SIDE_VIEW, doorLow, [-0.47, SILL_LOW_Y_M]);
  const sillF = wingSill.at(-1)!;

  // 側窗：下緣是門的上緣，上緣從 A 柱底一路彎到尖角。
  const beltFront = line(SIDE_VIEW, doorTop, windowFront);
  const belt = line(
    SIDE_VIEW,
    windowFront,
    [-0.278, 0.8002],
    [-0.114, 0.8018],
    [0.038, 0.8046],
    [0.12, 0.8075],
    [0.2, 0.811],
    [0.283, 0.8152],
    [0.365, 0.8202],
    [0.435, 0.8257],
    [0.5165, 0.8341],
    [0.5985, 0.8443],
    [0.668, 0.853],
    windowTip,
  );
  const windowTop = line(
    SIDE_VIEW,
    windowFront,
    [-0.3182, 0.8446],
    [-0.2324, 0.9151],
    [-0.1616, 0.9632],
    [-0.1065, 1.0014],
    [-0.0624, 1.0288],
    [-0.0114, 1.0576],
    [0.0432, 1.0849],
    [0.1068, 1.1103],
    [0.1842, 1.1309],
    [0.279, 1.1434],
    [0.3842, 1.1441],
    [0.47, 1.1365],
    [0.549, 1.1194],
    [0.624, 1.0845],
    [0.6836, 1.0325],
    [0.719, 0.9665],
    [0.7345, 0.9],
    windowTip,
  );

  // 前擋與 A 柱的腳。
  const roofFront = skin.spot(TOP_VIEW, 0, -0.052);
  const screenCorner = skin.spot(TOP_VIEW, 0.533, 0.0335);
  const screenTop = line(TOP_VIEW, roofFront, [0.11, -0.0485], [0.25, -0.033], [0.36, -0.0125], [0.45, 0.009], screenCorner);
  const screenSide = line(
    TOP_VIEW,
    screenFoot,
    [0.6737, -0.4397],
    [0.6568, -0.3764],
    [0.6415, -0.3178],
    [0.624, -0.2541],
    [0.6052, -0.1911],
    [0.5866, -0.1338],
    [0.5654, -0.0726],
    screenCorner,
  );
  const screenLowCentre = skin.spot(TOP_VIEW, 0, -0.772);
  const screenLow = line(TOP_VIEW, screenLowCentre, [0.15, -0.7625], [0.3, -0.7375], [0.42, -0.7], [0.52, -0.6505], [0.61, -0.577], screenFoot);
  const cowlSide = line(TOP_VIEW, bonnetRear, screenFoot);
  const pillarFoot = line(GIRTH, screenFoot, doorTop);

  // 後擋那片掀背門：縫沿著車頂、後窗兩旁，斜斜地接到燈條。
  const roofRear = skin.spot(TOP_VIEW, 0, 0.716);
  const barCentre = near([0, 0.848, 1.988]);
  const hatchLow = near([0.598, 0.8045, 1.847]);
  const hatchSide = line(
    TOP_VIEW,
    roofRear,
    [0.15, 0.714],
    [0.28, 0.711],
    [0.37, 0.716],
    [0.45, 0.733],
    [0.512, 0.757],
    [0.547, 0.786],
    [0.58, 0.826],
    [0.607, 0.873],
    [0.628, 0.921],
    [0.644, 0.968],
    [0.656, 1.01],
    [0.664, 1.055],
    [0.6665, 1.11],
    [0.664, 1.17],
    [0.6575, 1.24],
    [0.65, 1.33],
    [0.6415, 1.43],
    [0.632, 1.54],
    [0.622, 1.64],
    [0.61, 1.74],
    hatchLow,
  );

  // 後窗（連著黑邊）：下緣藏在尾翼後面。
  const rearWindowLow = skin.spot(TOP_VIEW, 0, 1.632);
  const rearWindowTop = skin.spot(TOP_VIEW, 0, 0.794);
  const rearWindow = line(
    TOP_VIEW,
    rearWindowTop,
    [0.15, 0.788],
    [0.25, 0.779],
    [0.33, 0.776],
    [0.4, 0.785],
    [0.465, 0.806],
    [0.517, 0.84],
    [0.556, 0.878],
    [0.59, 0.932],
    [0.611, 0.981],
    [0.622, 1.03],
    [0.627, 1.085],
    [0.622, 1.15],
    [0.603, 1.225],
    [0.568, 1.31],
    [0.525, 1.385],
    [0.467, 1.457],
    [0.4, 1.51],
    [0.331, 1.5535],
    [0.24, 1.593],
    [0.12, 1.623],
    rearWindowLow,
  );

  // 燈條：上緣、外側的圓頭、下緣（中間窄，往外低一階）。
  const cornerTop = near([0.74, 0.661, 1.83]);
  const stepTop = near([0.31, 0.7545, 1.989]);
  const stepLow = near([0.42, 0.669, 1.974]);
  // 燈條是三片：中間一片，兩旁各一片連著圓燈的。
  const seamTop = near([0.361, 0.8285, 1.932]);
  const seamLow = near([0.3362, 0.753, 1.9855]);
  const barTop = through(
    TAIL_WALL,
    barCentre,
    [0.12, 0.845, 1.98],
    [0.19, 0.842, 1.97],
    [0.26, 0.836, 1.961],
    [0.33, 0.83, 1.943],
    seamTop,
    [0.4, 0.8265, 1.917],
    [0.46, 0.82, 1.898],
    [0.52, 0.814, 1.876],
    hatchLow,
  );
  const barEnd = through(
    TAIL_WALL,
    hatchLow,
    [0.629, 0.8, 1.836],
    [0.66, 0.793, 1.826],
    [0.689, 0.781, 1.82],
    [0.713, 0.766, 1.812],
    [0.732, 0.747, 1.804],
    [0.745, 0.724, 1.799],
    [0.7515, 0.7, 1.799],
    [0.7505, 0.677, 1.808],
    cornerTop,
  );
  const barLow = through(
    TAIL_WALL,
    cornerTop,
    [0.727, 0.657, 1.853],
    [0.705, 0.6545, 1.88],
    [0.643, 0.6545, 1.917],
    [0.54, 0.658, 1.947],
    [0.47, 0.6625, 1.962],
    stepLow,
  );
  const barStep = through(
    TAIL_WALL,
    stepLow,
    [0.404, 0.676, 1.9785],
    [0.392, 0.692, 1.981],
    [0.382, 0.712, 1.982],
    [0.372, 0.7295, 1.981],
    [0.358, 0.745, 1.983],
    seamLow,
    stepTop,
  );
  const seam = through(TAIL_WALL, seamTop, [0.367, 0.8134, 1.969], [0.3625, 0.802, 1.9806], [0.348, 0.779, 1.987], seamLow);
  const [barTopIn, barTopOut] = splitAt(barTop, seamTop);
  const [barStepOut, barStepIn] = splitAt(barStep, seamLow);
  const barLowCentre = near([0, 0.7715, 2.018]);
  const barMiddle = through(TAIL_WALL, stepTop, [0.21, 0.7625, 2], [0.1, 0.769, 2.012], barLowCentre);

  // 後輪拱、後保險桿。
  const sillR = skin.spot(SIDE_VIEW, 0.7855, SILL_LOW_Y_M);
  const archLowR = skin.spot(SIDE_VIEW, 1.522, 0.254);
  const archR = line(
    SIDE_VIEW,
    sillR,
    [0.7835, 0.2798],
    [0.7925, 0.3741],
    [0.8215, 0.4634],
    [0.8705, 0.5452],
    [0.9298, 0.6035],
    [1.0165, 0.6479],
    [1.1125, 0.6634],
    [1.2094, 0.6567],
    [1.3026, 0.6263],
    [1.3845, 0.5701],
    [1.4447, 0.5076],
    [1.5014, 0.4202],
    [1.525, 0.3352],
    archLowR,
  );
  const cornerLow = near([0.734, 0.277, 1.75]);
  const cornerGap = through(
    TAIL_WALL,
    cornerTop,
    [0.74, 0.637, 1.825],
    [0.7435, 0.608, 1.824],
    [0.7515, 0.572, 1.821],
    [0.7585, 0.5412, 1.813],
    [0.761, 0.505, 1.8],
    [0.76, 0.4426, 1.7935],
    [0.758, 0.377, 1.795],
    [0.751, 0.315, 1.783],
    cornerLow,
  );
  const quarterLow = through(GIRTH, archLowR, [0.787, 0.264, 1.58], [0.77, 0.272, 1.66], cornerLow);
  const tailLowCentre = skin.spot(TAIL_WALL, 0, 0.272);
  const bumperLow = through(
    TAIL_WALL,
    cornerLow,
    [0.7, 0.27, 1.79],
    [0.65, 0.268, 1.82],
    [0.635, 0.285, 1.87],
    [0.605, 0.318, 1.945],
    skin.spot(TAIL_WALL, 0.5, 0.327),
    skin.spot(TAIL_WALL, 0.42, 0.322),
    skin.spot(TAIL_WALL, 0.34, 0.305),
    skin.spot(TAIL_WALL, 0.25, 0.285),
    skin.spot(TAIL_WALL, 0.14, 0.275),
    tailLowCentre,
  );

  // 前保險桿的下緣：接著黑色的下巴。
  const chinCentre = near([0, 0.2095, -2.067]);
  const chin = through(
    NOSE_WRAP,
    lipEnd,
    [0.815, 0.2305, -1.65],
    [0.804, 0.2325, -1.74],
    [0.78, 0.229, -1.835],
    [0.745, 0.226, -1.876],
    [0.7, 0.2165, -1.9],
    [0.653, 0.2135, -1.913],
    [0.574, 0.206, -1.928],
    [0.484, 0.1985, -1.948],
    [0.397, 0.197, -1.975],
    [0.31, 0.2, -2.005],
    [0.16, 0.2075, -2.05],
    chinCentre,
  );
  const wingFoot = line(SIDE_VIEW, wingLow, sillF);
  const sillEdge = line(SIDE_VIEW, sillF, [0.15, SILL_LOW_Y_M], sillR);

  return {
    chin,
    bonnet: skin.loop(
      [bonnetFront, lidInner, wingGap, bonnetBack, line(TOP_VIEW, cowlCentre, noseTop)],
      [0, 0.01, 0.012, 0.03, 0],
    ),
    lid: skin.loop([lidInner, lidOuter, lidFront], [0.016, 0, 0]),
    wing: skin.loop(
      [wingGap, lidOuter, bumperGap, bumperLevel, archFTop, wingFoot, wingSill, doorFront, pillarFoot, cowlSide],
      [0.03, 0.01, 0.01, 0.014, 0, 0.02, 0, 0, 0, 0],
    ),
    door: skin.loop([doorFront, beltFront, belt, doorRear], [0.02, 0, 0, 0]),
    quarter: skin.loop(
      [
        line(TOP_VIEW, roofFront, roofRear),
        hatchSide,
        barEnd,
        cornerGap,
        quarterLow,
        archR,
        sillEdge,
        wingSill,
        doorRear,
        windowTop,
        beltFront,
        pillarFoot,
        screenSide,
        screenTop,
      ],
      [0, 0, 0.012, 0, 0, 0.025, 0.02, 0, 0, 0.012, 0.012, 0, 0, 0.05],
    ),
    hatch: skin.loop([hatchSide, barTop, line(TAIL_WALL, barCentre, [0, 0.85]), line(TOP_VIEW, skin.spot(TAIL_WALL, 0, 0.85), roofRear)], 0),
    barCentre: skin.loop([barTopIn, seam, barStepIn, barMiddle, line(TAIL_WALL, barLowCentre, barCentre)], 0),
    barOuter: skin.loop([barTopOut, barEnd, barLow, barStepOut, seam], 0),
    rearBumper: skin.loop(
      [barMiddle, barStep, barLow, cornerGap, bumperLow, line(TAIL_WALL, tailLowCentre, barLowCentre)],
      [0, 0, 0, 0.01, 0, 0],
    ),
    frontBumper: skin.loop(
      [bonnetFront, lidFront, bumperGap, bumperLevel, archFNose, chin, line(NOSE_WRAP, chinCentre, noseTop)],
      [0, 0.016, 0.01, 0.014, 0, 0, 0],
    ),
    cowl: skin.loop([bonnetBack, cowlSide, screenLow, line(TOP_VIEW, screenLowCentre, cowlCentre)], [0, 0.03, 0, 0]),
    windscreen: skin.loop([screenLow, screenSide, screenTop, line(TOP_VIEW, roofFront, screenLowCentre)], [0, 0.03, 0.05, 0]),
    sideWindow: skin.loop([belt, windowTop], 0.012),
    rearWindow: skin.loop([rearWindow, line(TOP_VIEW, rearWindowLow, rearWindowTop)], 0),
    ...rotaryOpenings(skin),
    /** 車裡的襯沿著走的窗緣。 */
    frames: { screenSide, screenTop, rearWindow },
    /** 沒有隔壁的邊。 */
    cuts: { returnM: RETURN_M, lines: [archF, archR, wingFoot, sillEdge, quarterLow, bumperLow] },
  };
}
