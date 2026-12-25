// 三門掀背車的外部小零件：側裙、輪拱的折邊、側面飾條、門把、側方向燈、水溝條、雨刷、排氣管、車牌、後視鏡。
import { Matrix4, type Group, type Material } from 'three';
import { DEFAULT_SEED } from '../../core/gameConfig';
import { plateText } from '../carFittings';
import type { PlayerCar } from '../playerCars';
import type { Buckets, Point } from './bucket';
import type { HeroPart } from './finish';
import { bowl, exhaustPipe, numberPlate, wiper } from './fittings';
import { hothatchDishField, hothatchSillField } from './hothatchAddons';
import { GIRTH, HANDLE_EDGE_M, type HothatchLines } from './hothatchPanels';
import { apron, bead, createPodMirrors } from './hothatchParts';
import { hothatchField } from './hothatchShape';
import { openEdge, Skin, type FlatKnot, type Loop } from './panels';
import { blob, boxField, stud } from './parts';
import { REAR_VIEW, SIDE_VIEW, TOP_VIEW } from './surface';

/** 側面的飾條：z = 0 處的下緣與上緣、往車尾每公尺升多少；三段在門縫斷開，頭尾兩端是圓的。 */
const STRIP = { lowYM: 0.4722, highYM: 0.5146, risePerM: 0.013, roundM: 0.014 } as const;
const STRIP_PIECES: readonly (readonly [from: number, to: number])[] = [
  [-0.8425, -0.709],
  [-0.701, 0.566],
  [0.575, 1.026],
];

/** 兩支雨刷，俯視的 (x, z)：軸、肘、刷片的中間；刷片的兩頭。 */
const WIPERS: readonly {
  readonly arm: readonly [pivot: FlatKnot, elbow: FlatKnot, middle: FlatKnot];
  readonly blade: readonly [from: FlatKnot, to: FlatKnot];
}[] = [
  {
    arm: [
      [-0.53, -0.846],
      [-0.45, -0.862],
      [-0.345, -0.862],
    ],
    blade: [
      [-0.585, -0.803],
      [-0.105, -0.918],
    ],
  },
  {
    arm: [
      [0.075, -0.943],
      [0.15, -0.925],
      [0.26, -0.882],
    ],
    blade: [
      [0.02, -0.925],
      [0.5, -0.836],
    ],
  },
];

/** 做右半邊（左邊鏡射）。 */
export function buildHothatchTrim(skin: Skin, lines: HothatchLines, body: Buckets<HeroPart>): void {
  const paint = body.of('paint');
  const accent = body.of('accent');
  buildSill(new Skin(hothatchSillField, skin.grain), lines, body);
  for (const arch of [lines.frontArch, lines.rearArch]) {
    skin.border(
      paint,
      openEdge(arch),
      [
        [0.002, 0.0035, 60],
        [0, 0.006, 90],
        [0, 0.0125, 90],
      ],
      true,
    );
  }
  const { lowYM, highYM, risePerM, roundM } = STRIP;
  STRIP_PIECES.forEach(([from, to], i) => {
    const [head, tail] = [i === 0 ? roundM : 0.002, i === 2 ? roundM : 0.002];
    const outline = sideLoop(
      skin,
      [
        [from, lowYM + risePerM * from],
        [to, lowYM + risePerM * to],
        [to, highYM + risePerM * to],
        [from, highYM + risePerM * from],
      ],
      [head, tail, tail, head],
    );
    bead(skin, accent, SIDE_VIEW, outline, 0.009);
  });
  const marker = skin.rect(SIDE_VIEW, [-0.901, -0.805], [0.605, 0.635], 0.006);
  skin.plate(body.of('indicator'), SIDE_VIEW, marker, 0.004);
  if (!skin.fine) {
    return;
  }
  // 門把：橢圓的凹盤，上半浮著一片車身色的扳手（中間高、往前收），底下一道往後變細的陰影，後端是鑰匙孔。
  bowl(paint, skin.rect(SIDE_VIEW, [0.262, 0.43], [0.716, 0.792], 0.032), HANDLE_EDGE_M, 0.02);
  const paddle = new Skin((x, y, z) => hothatchField(x, y, z) - 0.003, skin.grain);
  const leaf = sideLoop(
    paddle,
    [
      [0.273, 0.748],
      [0.418, 0.752],
      [0.421, 0.77],
      [0.37, 0.787],
      [0.274, 0.766],
    ],
    [0.005, 0.005, 0.008, 0.04, 0.008],
  );
  apron(paddle, accent, SIDE_VIEW, leaf, 0.014);
  const shade = sideLoop(
    skin,
    [
      [0.284, 0.7405],
      [0.402, 0.7485],
      [0.402, 0.758],
      [0.284, 0.758],
    ],
    0.002,
  );
  skin.fill(body.of('dark'), SIDE_VIEW, shade, [], 0, 0.013);
  const lock = skin.spot(SIDE_VIEW, 0.414, 0.742);
  stud(body.of('chrome'), { ...lock, x: lock.x - 0.012 }, 0.007, 0.004, 10);
  skin.border(
    body.of('trim'),
    openEdge(lines.gutter),
    [
      [0.006, 0, -90],
      [0.005, -0.0015, 0],
      [-0.005, -0.0015, 0],
      [-0.006, 0, 90],
    ],
    true,
  );
  // 引擎蓋上的噴水嘴。
  const nozzle = skin.spot(TOP_VIEW, 0.226, -1.077);
  const at: Point = [nozzle.x, nozzle.y + 0.002, nozzle.z];
  blob(body.of('trim'), boxField(at, [0.009, 0.006, 0.01], 0.004), at, [0.009, 0.006, 0.01], 2);
}

/** 側面量的一圈角；rounds 是每個角的圓角。 */
function sideLoop(skin: Skin, corners: readonly FlatKnot[], rounds: number | readonly number[]): Loop {
  return skin.loop(
    corners.map((corner, i) => skin.trace(SIDE_VIEW, [corner, corners[(i + 1) % corners.length]!])),
    rounds,
  );
}

/** 側裙：從前輪拱到後輪拱，上緣接在車門與門檻的下緣。 */
function buildSill(skin: Skin, { sill }: HothatchLines, body: Buckets<HeroPart>): void {
  const front = skin.spot(SIDE_VIEW, -0.862, 0.186);
  const rear = skin.spot(SIDE_VIEW, 1.04, 0.192);
  const outline = skin.loop(
    [
      sill,
      skin.trace(SIDE_VIEW, [sill.at(-1)!, rear]),
      skin.trace(SIDE_VIEW, [rear, front]),
      skin.trace(SIDE_VIEW, [front, sill[0]!]),
    ],
    [0, 0, 0.004, 0.004],
  );
  apron(skin, body.of('paint'), SIDE_VIEW, outline, 0.03);
}

/** 左右不對稱、或只有一個的零件。 */
export function buildHothatchSingles(skin: Skin, body: Buckets<HeroPart>): void {
  const { fine } = skin;
  /** 上面 (x, z) 那一點；左邊照右邊鏡射。 */
  const onTop = (x: number, z: number, byM = 0): Point => {
    const { y, z: at } = skin.spot(TOP_VIEW, Math.abs(x), z);
    return [x, y + byM, at];
  };
  // 雨刷停在前擋的下緣，大半藏在引擎蓋的後緣後面。
  const glass = -0.006;
  const screenUp: Point = [0, 0.86, -0.51];
  for (const { arm: [pivot, elbow, middle], blade: [from, to] } of WIPERS) {
    wiper(
      body.of('trim'),
      [onTop(...pivot), onTop(...elbow), onTop(...middle, glass)],
      [onTop(...from, glass), onTop(...to, glass)],
      screenUp,
      fine,
    );
  }
  exhaustPipe(
    body,
    [
      [0.4, 0.255, 1.6],
      [0.415, 0.25, 1.85],
      [0.42, 0.248, 2.04],
    ],
    0.045,
    fine,
  );
  if (fine) {
    const dish = new Skin(hothatchDishField, skin.grain);
    stud(body.of('chrome'), dish.spot(REAR_VIEW, 0.1876, 0.7096), 0.011, 0.004, 14);
  }
  const text = plateText(DEFAULT_SEED);
  framedPlate(body, text, [0, 0.4, -2.087], -1, 0.03);
  framedPlate(body, text, [0, 0.7745, 1.9545], 1, -0.215);
}

/** 車牌連後面一圈黑框。 */
function framedPlate(
  body: Buckets<HeroPart>,
  text: string,
  at: Point,
  towards: 1 | -1,
  leanRad: number,
): void {
  numberPlate(body, text, at, towards, leanRad);
  const behind = new Matrix4().makeRotationX(leanRad).setPosition(at[0], at[1], at[2] - 0.006 * towards);
  body.moved(behind, () => {
    const half: Point = [0.174, 0.091, 0.005];
    blob(body.of('trim'), boxField([0, 0, 0], half, 0.006), [0, 0, 0], half, 3);
  });
}

/** 後視鏡：車身色的殼，裝在窗角那塊也是車身色的三角板上；底下是黑色的座。 */
export function createHothatchMirrors(
  car: PlayerCar,
  skin: Skin,
  lines: HothatchLines,
  body: Buckets<HeroPart>,
  shell: Material,
): Group[] {
  body.mirrored(() => {
    // 三角板和窗框之間留 4 mm 的黑膠條；車內那一面也是黑的。
    const { sail } = lines;
    skin.fill(body.of('accent'), GIRTH, sail, [], 0.006, -0.001);
    skin.border(body.of('accent'), sail, [
      [0.006, -0.001, 0],
      [0.0045, 0, 45],
      [0.004, 0.002, 90],
    ]);
    skin.border(body.of('trim'), sail, [
      [0.004, 0.002, 90],
      [0.004, 0.012, 90],
    ]);
    skin.fill(body.of('trim'), GIRTH, sail, [], 0.004, 0.012, { inward: true });
    const foot: Point = [0.778, 0.868, -0.455];
    const half: Point = [0.022, 0.012, 0.04];
    blob(body.of('trim'), boxField(foot, half, 0.01), foot, half, 3);
  });
  return createPodMirrors(
    {
      outerXM: car.widthM / 2,
      innerXM: 0.773,
      yM: 0.937,
      zM: -0.3,
      noseM: 0.215,
      halfHeightM: 0.064,
    },
    hothatchField,
    shell,
    skin.fine,
  );
}
