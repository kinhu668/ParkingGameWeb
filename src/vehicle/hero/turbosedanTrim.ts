// 四門渦輪房車的外部小零件：車頂飾條、門把、側燈、雨刷、噴水嘴、鎖頭、排氣管、車牌、後視鏡。
import { Matrix4, type Group, type Material } from 'three';
import { DEFAULT_SEED } from '../../core/gameConfig';
import { plateText } from '../carFittings';
import type { PlayerCar } from '../playerCars';
import type { Bucket, Buckets, Point } from './bucket';
import type { HeroPart } from './finish';
import { createDoorMirrors, exhaustPipe, numberPlate, wiper } from './fittings';
import { openEdge, Skin, type FlatKnot, type ProfilePoint } from './panels';
import { blob, boxField, stud } from './parts';
import { REAR_VIEW, SIDE_VIEW, TOP_VIEW } from './surface';
import { platePanel } from './turbosedanAdds';
import type { TurbosedanLines } from './turbosedanLines';
import { loft } from './turbosedanParts';

/** 車頂兩側黑色飾條的斷面：寬 14 公釐、微凸。 */
const DRIP: readonly ProfilePoint[] = [
  [0.007, 0.0008, -70],
  [0.0052, -0.0022, -35],
  [0, -0.0032, 0],
  [-0.0052, -0.0022, 35],
  [-0.007, 0.0008, 70],
];
const COARSE_DRIP: readonly ProfilePoint[] = [
  [0.007, -0.0015, 0],
  [-0.007, -0.0015, 0],
];

/** 前後門的門把 [z, y]：車身色，前端方的、後端往下收成尖的；手指伸進去的凹槽在車門板子上。 */
const HANDLES: readonly (readonly FlatKnot[])[] = [
  [
    [0.001, 0.766],
    [0.204, 0.775],
    [0.152, 0.802],
    [0.002, 0.797],
  ],
  [
    [0.952, 0.798],
    [1.154, 0.804],
    [1.109, 0.838],
    [0.953, 0.833],
  ],
];

/** 做右半邊（左邊鏡射）。 */
export function buildTurbosedanTrim(
  skin: Skin,
  lines: TurbosedanLines,
  body: Buckets<HeroPart>,
): void {
  const { fine } = skin;
  skin.border(body.of('trim'), openEdge(lines.drip), fine ? DRIP : COARSE_DRIP, true);
  for (const corners of HANDLES) {
    const outline = skin.loop(
      corners.map((corner, i) => skin.trace(SIDE_VIEW, [corner, corners[(i + 1) % 4]!])),
      0.006,
    );
    skin.plate(body.of('paint'), SIDE_VIEW, outline, 0.01);
  }
  buildMirrorArm(skin, body.of('paint'));
  const marker = skin.rect(SIDE_VIEW, [-0.951, -0.871], [0.662, 0.695], 0.0155);
  skin.plate(body.of('indicator'), SIDE_VIEW, marker, 0.007);
  if (fine) {
    stud(body.of('chrome'), skin.spot(SIDE_VIEW, 0.178, 0.8), 0.0085, 0.004, 12);
    const { x, y, z } = skin.spot(TOP_VIEW, 0.306, -1.229);
    const at: Point = [x, y + 0.002, z];
    blob(body.of('trim'), boxField(at, [0.008, 0.006, 0.009], 0.004), at, [0.008, 0.006, 0.009], 2);
  }
}

/**
 * 後視鏡的支臂：從車窗前面的三角板貼著長出來，往後伸進鏡殼。共用的支臂根部是斜切的，
 * 藏不進外皮和內襯之間那兩公分，所以露在外面的這一段自己做。
 */
function buildMirrorArm(skin: Skin, paint: Bucket): void {
  const count = skin.fine ? 14 : 6;
  const oval = (middle: FlatKnot, half: FlatKnot, xAt: (z: number, y: number) => number): Point[] =>
    Array.from({ length: count + 1 }, (_, i): Point => {
      const angle = (2 * Math.PI * (i % count)) / count;
      const z = middle[0] + half[0] * Math.cos(angle);
      const y = middle[1] + half[1] * Math.sin(angle);
      return [xAt(z, y), y, z];
    });
  loft(
    paint,
    [
      oval([-0.583, 0.915], [0.042, 0.024], (z, y) => skin.spot(SIDE_VIEW, z, y).x - 0.006),
      oval([-0.487, 0.935], [0.05, 0.02], () => 0.8),
    ],
    ([, y]) => [0, y - 0.925, 0],
  );
}

/** 左右不對稱、或只有一個的零件。 */
export function buildTurbosedanSingles(skin: Skin, body: Buckets<HeroPart>): void {
  const { fine } = skin;
  /** 上面 (x, z) 那一點；左邊照右邊鏡射。 */
  const onTop = (x: number, z: number, byM = 0): Point => {
    const { y, z: at } = skin.spot(TOP_VIEW, Math.abs(x), z);
    return [x, y + byM, at];
  };
  // 右駕車：兩支雨刷的軸都在左邊，刷片往右倒。
  const glass = -0.006;
  const screenUp: Point = [0, 0.866, -0.5];
  wiper(
    body.of('trim'),
    [onTop(-0.042, -0.982), onTop(0.05, -0.955), onTop(0.21, -0.918, glass)],
    [onTop(0.47, -0.853, glass), onTop(-0.05, -0.928, glass)],
    screenUp,
    fine,
  );
  wiper(
    body.of('trim'),
    [onTop(-0.655, -0.862), onTop(-0.57, -0.85), onTop(-0.36, -0.88, glass)],
    [onTop(-0.1, -0.926, glass), onTop(-0.58, -0.822, glass)],
    screenUp,
    fine,
  );
  exhaustPipe(
    body,
    [
      [-0.48, 0.28, 1.55],
      [-0.48, 0.305, 1.85],
      [-0.48, 0.328, 2.15],
    ],
    0.036,
    fine,
  );

  const text = plateText(DEFAULT_SEED);
  // 前車牌偏車子的左邊，讓開散熱器，跟著保險桿的弧斜。
  const aside = new Matrix4().makeRotationY(0.127).setPosition(-0.356, 0.389, -2.147);
  body.moved(aside, () => numberPlate(body, text, [0, 0, 0], -1, 0));
  const panel = new Skin(platePanel, skin.grain);
  const [low, middle, high] = [0.72, 0.79, 0.86].map((y) => panel.spot(REAR_VIEW, 0, y).z) as [
    number,
    number,
    number,
  ];
  numberPlate(body, text, [0, 0.79, middle + 0.008], 1, Math.atan((high - low) / 0.14));
  if (fine) {
    stud(body.of('chrome'), panel.spot(REAR_VIEW, 0.301, 0.766), 0.0125, 0.006, 16);
  }
}

/** 後視鏡：車身色的殼。真車左右再寬一點，照車款表的全寬收進來。 */
export function createTurbosedanMirrors(car: PlayerCar, shell: Material, fine: boolean): Group[] {
  const halfWidthM = 0.08;
  return createDoorMirrors(
    {
      at: [car.widthM / 2 - halfWidthM, 0.968, -0.487],
      half: [halfWidthM, 0.0625, 0.075],
      foot: [car.widthM / 2 - 1.9 * halfWidthM, 0.952, -0.487],
      stemM: [0.02, 0.02],
    },
    shell,
    fine,
  );
}
