// 雙門四驅跑車的外部小零件：尾翼、門把、側燈、第三煞車燈、雨刷、鎖頭、排氣管、車牌、後視鏡。
import {
  CatmullRomCurve3,
  Group,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Vector3,
  type Material,
} from 'three';
import { DEFAULT_SEED } from '../../core/gameConfig';
import { CAR_VISUAL_CONFIG } from '../../render/renderConfig';
import { plateText } from '../carFittings';
import type { PlayerCar } from '../playerCars';
import { shadowMesh } from './assemble';
import { Buckets, type Bucket, type Point } from './bucket';
import type { HeroPart } from './finish';
import { exhaustPipe, numberPlate, wiper } from './fittings';
import { BOOT_WRAP, GIRTH, type GtcoupeLines } from './gtcoupeLines';
import { Skin, type FlatKnot, type Loop } from './panels';
import {
  pathOf,
  pod,
  section,
  slab,
  stud,
  sweep,
  type SectionCorner,
  type SectionPoint,
  type Station,
} from './parts';
import {
  acrossWay,
  REAR_VIEW,
  SIDE_VIEW,
  softMax,
  TOP_VIEW,
  wallChart,
  type Field,
} from './surface';

/** 端板的外形 [往後 z、高 y]：前緣斜、後上角圓；下緣比上緣往外一點。 */
const END_PLATE: readonly FlatKnot[] = [
  [1.884, 1.1306],
  [1.9034, 1.1099],
  [1.9627, 1.0901],
  [2.0515, 1.083],
  [2.1502, 1.0919],
  [2.1828, 1.1171],
  [2.1868, 1.1486],
  [2.1749, 1.1738],
  [2.1404, 1.18],
  [2.0515, 1.1728],
  [1.9528, 1.1548],
];
const END_PLATE_X = { atM: 0.686, atYM: 1.13, leanM: 0.15, thickM: 0.02 } as const;
/** 主翼與壓在它上面那片可調的黑色小翼：斷面 [往前、往上]，以 z = 2.03、y = 1.119 為原點。 */
const WING_AT = { y: 1.119, z: 2.03, halfM: 0.674 } as const;
const MAIN_WING: readonly SectionCorner[] = [
  [-0.12, 0.0095, 0.003],
  [0, 0.001, 0.05],
  [0.108, 0, 0.007],
  [0.117, 0.012, 0.007],
  [0.09, 0.022, 0.012],
  [-0.03, 0.023, 0.06],
  [-0.12, 0.0185, 0.003],
];
const FLAP: readonly SectionCorner[] = [
  [-0.119, 0.0215, 0.002],
  [0, 0.027, 0.05],
  [0.088, 0.0266, 0.002],
  [0.097, 0.0325, 0.002],
  [0, 0.0425, 0.06],
  [-0.119, 0.0565, 0.003],
];
/** 支柱：離中線多遠、上下兩端的前後範圍 [前 z、後 z]。 */
const STAND = { xM: 0.425, topYM: 1.123, top: [1.923, 2.081], low: [1.885, 2.072], wideM: 0.026 } as const;

/** 做右半邊（左邊鏡射）。 */
export function buildGtcoupeTrim(skin: Skin, body: Buckets<HeroPart>): void {
  const { fine } = skin;
  const paint = body.of('paint');
  buildWing(skin, body);

  // 門把：車身色的拉柄，前後兩頭收圓，蓋在碗的上半。
  const handle = skin.loop(
    [
      skin.trace(SIDE_VIEW, [
        [0.272, 0.818],
        [0.315, 0.846],
        [0.392, 0.8605],
        [0.522, 0.862],
      ]),
      skin.trace(SIDE_VIEW, [
        [0.522, 0.862],
        [0.513, 0.8185],
      ]),
      skin.trace(SIDE_VIEW, [
        [0.513, 0.8185],
        [0.4, 0.817],
        [0.272, 0.818],
      ]),
    ],
    [0.004, 0.012, 0.012],
  );
  skin.plate(paint, SIDE_VIEW, handle, 0.013);
  // 前輪後面的側燈：鍍鉻的框，乳白的燈罩。
  const side = skin.rect(SIDE_VIEW, [-0.889, -0.829], [0.69, 0.7265], 0.009);
  skin.plate(body.of('chrome'), SIDE_VIEW, side, 0.003);
  const face = skin.rect(SIDE_VIEW, [-0.8855, -0.8325], [0.6935, 0.723], 0.006);
  skin.plate(body.of('plate'), SIDE_VIEW, face, 0.0055);
  if (fine) {
    skin.plate(body.of('lens'), SIDE_VIEW, face, 0.007);
    // 門把與側燈四周的一圈細縫、門把後端的鎖孔。
    for (const outline of [handle, side]) {
      skin.border(body.of('dark'), outline, [
        [0, -0.0008, 0],
        [-0.0025, -0.0008, 0],
      ]);
    }
    stud(body.of('trim'), skin.spot(SIDE_VIEW, 0.499, 0.842), 0.0065, 0.0145, 12);
  }

  // 第三煞車燈：貼在行李廂蓋圓圓的後緣上，黑色的底只露一條邊。
  const high = BOOT_WRAP.flat(0, 0.957, 2.183)[1];
  const low = BOOT_WRAP.flat(0, 0.9835, 2.171)[1];
  skin.plate(
    body.of('dark'),
    BOOT_WRAP,
    skin.rect(BOOT_WRAP, [0, 0.086], [high, low], 0.006),
    0.004,
  );
  skin.plate(
    body.of('taillight'),
    BOOT_WRAP,
    skin.rect(BOOT_WRAP, [0, 0.0835], [high + 0.0025, low - 0.0025], 0.005),
    0.011,
  );
}

function buildWing(skin: Skin, body: Buckets<HeroPart>): void {
  const steps = skin.fine ? 3 : 0;
  const paint = body.of('paint');
  const trim = body.of('trim');
  const across: Station[] = pathOf(
    [0, 0.33, WING_AT.halfM].map((x): Point => [x, WING_AT.y, WING_AT.z]),
    [0, 1, 0],
  );
  const shape = (corners: readonly SectionCorner[]): ReturnType<typeof section> =>
    section(corners, true, steps);
  const main = shape(MAIN_WING);
  const flap = shape(FLAP);
  sweep(paint, across, () => main);
  sweep(trim, across, () => flap);
  // 小翼後緣的三個小夾子（中間那個一半在另一邊）。
  const clip = slab(0.02, 0.024, 0, 0);
  for (const [from, to] of [
    [0, 0.007],
    [0.383, 0.397],
  ] as const) {
    const ends = [from, to].map((x): Point => [x, WING_AT.y + 0.006, WING_AT.z + 0.114]);
    sweep(trim, pathOf(ends, [0, 1, 0]), () => clip, true);
  }

  // 端板：斷面躺在側面，沿厚度掃；頭尾各縮一點當倒角。a 朝車頭、b 往上往內。
  const { atM, atYM, leanM, thickM } = END_PLATE_X;
  const tilt = Math.hypot(1, leanM);
  const curve = new CatmullRomCurve3(
    END_PLATE.map(([z, y]) => new Vector3(WING_AT.z - z, (y - atYM) * tilt, 0)).reverse(),
    true,
  );
  const count = skin.fine ? 44 : 9;
  const outline = Array.from({ length: count + 1 }, (_, i): SectionPoint => {
    const [p, along] = [curve.getPoint(i / count), curve.getTangent(i / count)];
    return { a: p.x, b: p.y, na: along.y, nb: -along.x };
  });
  // 兩面的邊修圓：[沿厚度走多少, 外形往內縮多少]。
  const round = [
    [0, 0.006],
    [0.0018, 0.0018],
    [0.006, 0],
  ] as const;
  const layers = skin.fine
    ? [...round, ...[...round].reverse().map(([out, inM]) => [thickM - out, inM] as const)]
    : ([
        [0, 0],
        [thickM, 0],
      ] as const);
  const at = (outM: number): Point => [
    atM + (outM - thickM / 2) / tilt,
    atYM + ((outM - thickM / 2) * leanM) / tilt,
    WING_AT.z,
  ];
  sweep(
    paint,
    layers.map(([out]): Station => ({
      at: at(out),
      a: [0, 0, -1],
      b: [-leanM / tilt, 1 / tilt, 0],
    })),
    (i) => {
      const inM = layers[i]![1];
      return outline.map((p) => ({ ...p, a: p.a - p.na * inM, b: p.b - p.nb * inM }));
    },
    true,
  );
  if (skin.fine) {
    // 鎖端板的螺絲孔。
    const [x, y] = at(thickM);
    const hole = { x, y, z: 2.075, nx: 1 / tilt, ny: leanM / tilt, nz: 0 };
    stud(body.of('dark'), hole, 0.006, 0.0008, 10);
  }

  // 支柱與它在行李廂蓋上的長腳。
  buildStand(skin, paint);
}

function buildStand(skin: Skin, paint: Bucket): void {
  const { xM, topYM, top, low, wideM } = STAND;
  const foot = skin.rect(BOOT_WRAP, [0.35, 0.458], [topOf(1.872), topOf(2.138)], 0.02);
  skin.plate(paint, BOOT_WRAP, foot, 0.011);
  const deck = skin.spot(TOP_VIEW, xM, 1.98).y + 0.008;
  // 由下往上：a 朝右、b 朝車頭，a × b 朝上。下端張開，接到腳上。
  const levels = skin.fine ? [0, 0.08, 0.25, 0.6, 1] : [0, 1];
  sweep(
    paint,
    levels.map((t): Station => ({
      at: [xM, deck + (topYM - deck) * t, low[1] + (top[1] - low[1]) * t],
      a: [1, 0, 0],
      b: [0, 0, -1],
    })),
    (i) => {
      const t = levels[i]!;
      const flare = (skin.fine ? 0.02 : 0) * Math.max(1 - t / 0.25, 0) ** 2;
      const long = low[1] - low[0] + (top[1] - top[0] - low[1] + low[0]) * t;
      return slab(wideM + 2 * flare, long, 0.45 * wideM, skin.fine ? 4 : 0);
    },
  );
}

/** 行李廂蓋頂上某個 z 在 BOOT_WRAP 的哪裡。 */
function topOf(z: number): number {
  return BOOT_WRAP.flat(0.4, 1.0, z)[1];
}

/** 左右不對稱、或只有一個的零件。 */
export function buildGtcoupeSingles(skin: Skin, body: Buckets<HeroPart>): void {
  const { fine } = skin;
  const trim = body.of('trim');
  /** 上面 (x, z) 那一點；左邊照右邊鏡射。 */
  const onTop = (x: number, z: number, byM = 0): Point => {
    const { y, z: at } = skin.spot(TOP_VIEW, Math.abs(x), z);
    return [x, y + byM, at];
  };
  const glass = -0.006;
  const screenUp: Point = [0, 0.88, -0.47];
  wiper(
    trim,
    [onTop(-0.08, -0.905), onTop(-0.19, -0.845), onTop(-0.39, -0.765, glass)],
    [onTop(-0.63, -0.7, glass), onTop(-0.13, -0.795, glass)],
    screenUp,
    fine,
  );
  wiper(
    trim,
    [onTop(0.45, -0.87), onTop(0.34, -0.81), onTop(0.18, -0.785, glass)],
    [onTop(-0.08, -0.805, glass), onTop(0.42, -0.758, glass)],
    screenUp,
    fine,
  );
  for (const x of [-0.435, -0.35]) {
    exhaustPipe(
      body,
      [
        [x, 0.3, 1.7],
        [x, 0.305, 1.95],
        [x, 0.3085, 2.2045],
      ],
      0.037,
      fine,
    );
  }
  // 行李廂的鎖孔：黑圈、亮的芯。
  const lock = skin.spot(REAR_VIEW, 0.2588, 0.8569);
  stud(body.of('trim'), lock, 0.0205, 0.004, fine ? 20 : 6);
  if (fine) {
    stud(body.of('chrome'), lock, 0.0135, 0.0075, 16);
  }
  const text = plateText(DEFAULT_SEED);
  numberPlate(body, text, [0, 0.409, -2.249], -1, -0.29);
  numberPlate(body, text, [0, 0.483, 2.226], 1, -0.03);
}

/** 後視鏡（右邊的）：鏡殼內端離窗多遠就到哪裡，外端剛好是車寬；底是平的一塊，支臂貼著它。 */
const MIRROR = {
  heightM: 0.984,
  zM: -0.43,
  innerXM: 0.762,
  halfYM: 0.063,
  /** 鏡面在中心後面多遠；前面先直的一段，再收成圓頭。 */
  backM: 0.04,
  straightM: 0.055,
  noseM: 0.1,
  /** 支臂從車門到鏡殼底下：先正正地往外長（斜的根部會有一角戳進車裡），再往後彎。 */
  arm: [
    [0.7605, 0.932, -0.5],
    [0.8, 0.934, -0.495],
    [0.84, 0.937, -0.45],
  ],
} as const;
/** 鏡面的外形，從鏡殼中心算、占半寬的幾成：上緣跟著鏡殼往車身斜下去。 */
const MIRROR_GLASS: readonly FlatKnot[] = [
  [-0.74, -0.74],
  [0.78, -0.74],
  [0.78, 0.76],
  [0, 0.76],
  [-0.74, 0.16],
];
const MIRROR_BACK = wallChart(acrossWay(1), 0.05);

/** 後視鏡：車身色、外端圓的殼，平的鏡面，扁的支臂；門窗前角一塊車身色的三角座。 */
export function createGtcoupeMirrors(
  car: PlayerCar,
  skin: Skin,
  lines: GtcoupeLines,
  body: Buckets<HeroPart>,
  shell: Material,
): Group[] {
  const { fine } = skin;
  const front = lines.doorWindow.reduce((a, b) => (a.at.z < b.at.z ? a : b)).at;
  body.mirrored(() => {
    const sail = (rearZ: number, topY: number): Loop => {
      const corners: readonly FlatKnot[] = [
        [front.z + 0.03, front.y + 0.004],
        [rearZ, 0.9105],
        [rearZ, topY],
      ];
      return skin.loop(
        corners.map((corner, i) => skin.trace(SIDE_VIEW, [corner, corners[(i + 1) % 3]!])),
        0.004,
      );
    };
    skin.plate(body.of('paint'), GIRTH, sail(-0.455, 1.066), 0.005);
    // 車裡那一面是黑的，寬一點：從駕駛座斜著看才蓋得住外面那片的邊。
    skin.fill(body.of('trim'), GIRTH, sail(-0.422, 1.088), [], 0, 0.012, { inward: true });
  });

  const { heightM, zM, innerXM, halfYM, backM, straightM, noseM, arm } = MIRROR;
  const halfXM = (car.widthM / 2 - innerXM) / 2;
  const middleXM = innerXM + halfXM;
  const field: Field = (x, y, z) => {
    const out = (x - middleXM) / halfXM;
    // 上緣外半段是平的，往車身彎下去；底是平的，轉角比較利。
    const share = 1 - 0.5 * Math.max(-out, 0) ** 1.6;
    const up = (y + halfYM * (1 - share)) / (halfYM * share);
    const ahead = Math.max(backM - straightM - z, 0) / noseM;
    const square = up < 0 ? 4.5 : 3.2;
    const round = (Math.abs(out) ** square + Math.abs(up) ** square + ahead ** 2.2) ** (1 / square);
    return softMax(0.06 * (round - 1), z - backM, 0.016);
  };
  const back = new Skin((_x, _y, z) => z - backM, skin.grain);
  const pane = back.loop(
    MIRROR_GLASS.map((corner, i) =>
      back.trace(
        MIRROR_BACK,
        [corner, MIRROR_GLASS[(i + 1) % 5]!].map(([x, y]): FlatKnot => [
          middleXM + x * halfXM,
          y * halfYM,
        ]),
      ),
    ),
    [0.012, 0.016, 0.022, 0.03, 0.016],
  );
  const glass = new MeshStandardMaterial({
    color: CAR_VISUAL_CONFIG.mirrorGlassColor,
    roughness: CAR_VISUAL_CONFIG.minGlossRoughness,
    metalness: 1,
  });
  return [-1, 1].map((side) => {
    const parts = new Buckets<'shell' | 'glass'>();
    const placement = new Matrix4()
      .makeScale(side, 1, 1)
      .multiply(new Matrix4().makeTranslation(-middleXM, 0, 0));
    parts.moved(placement, () => {
      const around = fine
        ? [0.7, 0.9, 1, 1.05, 1.15, 1.3, 1.45, 1.6, 1.75, 1.88, 2]
        : [0.7, 1, 1.1, 1.5, 1.75, 2];
      const hub: Point = [middleXM, 0, backM - straightM];
      pod(parts.of('shell'), field, hub, backM - 0.006, fine ? 48 : 16, around);
      const stem = slab(0.08, 0.026, 0.01, fine ? 2 : 0);
      const path = arm.map(([x, y, z]): Point => [x, y - heightM, z - zM]);
      sweep(parts.of('shell'), pathOf(path, [0, 1, 0]), () => stem);
      back.fill(parts.of('glass'), MIRROR_BACK, pane, [], 0, -0.0008);
    });
    const built = parts.build();
    const mirror = new Group();
    mirror.name = 'doorMirror';
    mirror.position.set(side * middleXM, heightM, zM);
    const frame = shadowMesh(built.get('shell')!, shell);
    frame.name = 'doorMirror:frame';
    const face = new Mesh(built.get('glass')!, glass);
    face.name = 'doorMirror:glass';
    mirror.add(frame, face);
    return mirror;
  });
}
