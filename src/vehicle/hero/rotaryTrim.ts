// 雙座轉子跑車的外部小零件：藏在窗角的門把、側燈、後視鏡、雨刷、噴水頭、排氣管、拖車鉤、車牌。
import { Matrix4, Vector3, type Group, type Material } from 'three';
import type { PlayerCar } from '../playerCars';
import { createMirrorPair } from './assemble';
import type { Bucket, Buckets, Point } from './bucket';
import { oval, ring } from './dishes';
import type { HeroPart } from './finish';
import { exhaustPipe, frontWipers, numberPlate } from './fittings';
import { Skin, type FlatKnot, type Loop } from './panels';
import { loft, pathOf, slab, stud, sweep } from './parts';
import { RIDE_M } from './rotaryShape';
import { PLATE_BACK } from './rotaryTail';
import { acrossWay, fairKnots, SIDE_VIEW, TOP_VIEW, wallChart } from './surface';

/** 後視鏡在門上的座 [x, z]。 */
const MIRROR_FOOT: FlatKnot = [0.7655, -0.275];

/** 後窗噴水頭的前後位置。 */
const JET_Z_M = 0.745;

/** 右半邊（左邊鏡射）。 */
export function buildRotaryTrim(skin: Skin, body: Buckets<HeroPart>): void {
  const { fine } = skin;
  const [trim, dark] = [body.of('trim'), body.of('dark')];
  const around = (roundM: number | readonly number[], ...sides: readonly (readonly FlatKnot[])[]): Loop =>
    skin.loop(
      sides.map((side, i) => skin.trace(SIDE_VIEW, [...side, sides[(i + 1) % sides.length]![0]!])),
      roundM,
    );

  // 門把藏在側窗後角的黑飾板裡：上半是一片蓋子，手指從下半的開口伸進去。
  const flap = around(
    0,
    [[0.711, 0.9055], [0.71, 0.913], [0.7, 0.9215]],
    [[0.68, 0.9335], [0.661, 0.9395], [0.645, 0.939]],
    [[0.631, 0.932], [0.622, 0.919], [0.621, 0.904]],
    [[0.625, 0.8955], [0.668, 0.9005]],
  );
  skin.plate(trim, SIDE_VIEW, flap, 0.003);
  const grip = around(
    [0.004, 0.02, 0.016, 0.004],
    [[0.711, 0.9045]],
    [[0.667, 0.899], [0.6255, 0.8945]],
    [[0.633, 0.8825], [0.652, 0.8785]],
    [[0.69, 0.8855]],
  );
  skin.plate(dark, SIDE_VIEW, grip, 0.0012);
  // 側窗前角那塊黑飾板上，凸起來的一個小三角形。
  const sail = around(0.007, [[-0.315, 0.8205]], [[-0.221, 0.8185]], [[-0.223, 0.9035]]);
  skin.plate(trim, SIDE_VIEW, sail, 0.0025);

  const repeater = ring(skin, SIDE_VIEW, [-0.735, 0.568], oval(0.052, 0.0215, 0, fine ? 28 : 8));
  skin.plate(body.of('indicator'), SIDE_VIEW, repeater, 0.007);
  const foot = ring(skin, TOP_VIEW, MIRROR_FOOT, oval(0.0275, 0.0395, 0, fine ? 24 : 8));
  skin.plate(body.of('paint'), TOP_VIEW, foot, 0.006);
  if (!fine) {
    return;
  }
  for (const outline of [flap, sail, repeater]) {
    skin.border(dark, outline, [
      [0, -0.0008, 0],
      [-0.0025, -0.0008, 0],
    ]);
  }
  const lock = skin.spot(SIDE_VIEW, 0.65, 0.963);
  stud(trim, lock, 0.009, 0.003, 14);
  stud(dark, lock, 0.0045, 0.0034, 8);
  // 擋風玻璃前面的噴水頭。
  stud(trim, skin.spot(TOP_VIEW, 0.1495, -0.877), 0.0075, 0.006, 10);
}

/** 左右不對稱、或只有一個的零件。 */
export function buildRotarySingles(car: PlayerCar, skin: Skin, body: Buckets<HeroPart>): void {
  const { fine } = skin;
  const trim = body.of('trim');
  frontWipers(car, body, () => {
    buildWiper(
      skin,
      trim,
      [[-0.06, -0.786], [0.04, -0.77], [0.13, -0.75], [0.2, -0.709]],
      [[-0.06, -0.738], [0.06, -0.729], [0.2, -0.709], [0.33, -0.69], [0.46, -0.668]],
    );
    buildWiper(
      skin,
      trim,
      [[-0.55, -0.653], [-0.45, -0.694], [-0.35, -0.71], [-0.27, -0.686]],
      [[-0.47, -0.635], [-0.38, -0.665], [-0.27, -0.686], [-0.15, -0.7], [-0.03, -0.712]],
    );
  });
  // 後雨刷的軸在掀背門左邊，停在後窗的左緣。
  buildWiper(
    skin,
    trim,
    [[-0.367, 1.589], [-0.405, 1.33], [-0.408, 1.2], [-0.383, 1.085]],
    [[-0.372, 1.33], [-0.379, 1.2], [-0.383, 1.085], [-0.39, 0.93]],
  );
  if (fine) {
    const axle = skin.spot(TOP_VIEW, 0.367, 1.589);
    stud(trim, { ...axle, x: -axle.x, nx: -axle.nx }, 0.021, 0.014, 18);
    // 後窗的噴水頭：後窗上緣中間一顆黑色的小方塊。
    const jet = skin.spot(TOP_VIEW, 0, JET_Z_M);
    const [wide, narrow] = [slab(0.023, 0.034, 0.006, 2), slab(0.015, 0.02, 0.005, 2)];
    sweep(trim, pathOf([[0, jet.y - 0.004, JET_Z_M], [0, jet.y + 0.022, JET_Z_M + 0.007]], [0, 0, 1]), (i) => (i === 0 ? wide : narrow), true);
  }

  // 排氣管：右邊兩根，消音器藏在保險桿後面。
  for (const [x, y] of [[0.5245, 0.303], [0.4565, 0.2905]] as const) {
    exhaustPipe(body, [[x, y, 1.84], [x, y, 1.93], [x, y, 2.02]], 0.0305, fine);
  }
  const drum = slab(0.34, 0.15, 0.07, fine ? 4 : 1);
  sweep(trim, pathOf([[0.44, 0.3, 1.58], [0.44, 0.305, 1.88]], [0, 1, 0]), () => drum, true);
  if (fine) {
    const hook: Point[] = [[-0.535, 0.4, 1.95], [-0.53, 0.362, 1.955], [-0.516, 0.35, 1.957], [-0.502, 0.362, 1.955], [-0.497, 0.4, 1.95]];
    const rod = slab(0.011, 0.011, 0.005, 2);
    sweep(trim, pathOf(hook, [0, 0, 1]), () => rod);
  }

  numberPlate(body, car, [0, 0.4075, -2.092], -1, 0);
  numberPlate(body, car, [0, 0.409, 0.012 + PLATE_BACK.atZM + PLATE_BACK.slope * 0.409], 1, Math.atan(PLATE_BACK.slope));
}

/** 一支雨刷，點是玻璃上的 [x, z]：刷片順著玻璃的弧（直的會陷進玻璃裡），搖臂從軸伸到它中間。 */
function buildWiper(skin: Skin, bucket: Bucket, arm: readonly FlatKnot[], blade: readonly FlatKnot[]): void {
  const steps = skin.fine ? 2 : 0;
  const above = (knots: readonly FlatKnot[], byM: (i: number) => number): Point[] =>
    knots.map(([x, z], i) => {
      const p = skin.spot(TOP_VIEW, Math.abs(x), z);
      const out = byM(i);
      return [Math.sign(x) * (p.x + out * p.nx), p.y + out * p.ny, p.z + out * p.nz];
    });
  const up: Point = [0, 1, 0];
  const last = blade.length - 1;
  const thin = slab(0.007, 0.006, 0.002, steps);
  const wide = slab(0.012, 0.009, 0.003, steps);
  sweep(bucket, pathOf(above(blade, () => 0.0115), up), (i) => (i % last === 0 ? thin : wide), true);
  const rubber = slab(0.004, 0.014, 0, 0);
  sweep(bucket, pathOf(above(blade, () => 0.002), up), () => rubber, true);
  const bars = arm.map((_, i) => slab(0.019 - (0.009 * i) / (arm.length - 1), 0.012 - (0.006 * i) / (arm.length - 1), 0.003, steps));
  sweep(bucket, pathOf(above(arm, (i) => (i === 0 ? 0.01 : 0.021)), up), (i) => bars[i]!, true);
  if (skin.fine) {
    const [x, z] = arm[0]!;
    const axle = skin.spot(TOP_VIEW, Math.abs(x), z);
    stud(bucket, { ...axle, x: Math.sign(x) * axle.x, nx: Math.sign(x) * axle.nx }, 0.013, 0.014, 12);
  }
}

/**
 * 後視鏡（右邊的）像一根球棒：從門上的座往上、往外長，越往外越胖，外端圓圓的。整支繞著座往後折了一點
 * （這台車的鏡子本來就很長，車寬只算到 6 呎）。沒折的時候每一站：往外多遠、多高，往哪邊長（度：0 往外、
 * 90 往上），半高，前緣與後緣在座的後面多遠，後面兩個角多圓（鏡殼上只留一圈窄邊，中間是平的）。
 */
const CLUB = [
  [0, 0.781, 58, 0.031, -0.038, 0.038, 0.026],
  [0.01, 0.7935, 52, 0.031, -0.039, 0.0375, 0.026],
  [0.024, 0.813, 47, 0.0335, -0.042, 0.037, 0.024],
  [0.042, 0.834, 38, 0.039, -0.047, 0.0365, 0.018],
  [0.064, 0.852, 26, 0.0455, -0.053, 0.036, 0.01],
  [0.087, 0.863, 13, 0.0505, -0.056, 0.036, 0.007],
  [0.108, 0.867, 4, 0.051, -0.054, 0.036, 0.007],
  [0.126, 0.868, 0, 0.0455, -0.047, 0.036, 0.007],
  [0.1405, 0.868, 0, 0.0345, -0.035, 0.0355, 0.0075],
  [0.1495, 0.868, 0, 0.021, -0.019, 0.032, 0.009],
  [0.154, 0.868, 0, 0, 0.012, 0.012, 0],
] as const;
const FOLD = (25 * Math.PI) / 180;
/** 鏡面：貼在殼後面那片平面上，四個圓角的外形 [往外多遠, 高]，往車身那一頭跟著殼往下收。 */
const MIRROR_GLASS: readonly FlatKnot[] = [
  [0.08, 0.821],
  [0.1445, 0.826],
  [0.1445, 0.91],
  [0.072, 0.904],
  [0.049, 0.851],
];
const MIRROR_CHART = wallChart(acrossWay(1), 0.05);

/** 後視鏡：車身色的殼和支臂是一體的，外端剛好到車寬。 */
export function createRotaryMirrors(car: PlayerCar, skin: Skin, shell: Material): Group[] {
  const { fine } = skin;
  const way = CLUB.map(([out, y], i) => {
    const [fromOut, fromY] = CLUB[Math.max(i - 1, 0)]!;
    return Math.hypot(out - fromOut, y - fromY);
  }).reduce<number[]>((sum, step) => [...sum, (sum.at(-1) ?? 0) + step], []);
  const columns = CLUB[0].map((_, k) => fairKnots(way, CLUB.map((station) => station[k]!), 0.008));
  const row = (t: number): Point[] => {
    const [out, y, degrees, half, front, back, round] = columns.map((column) => column(t)) as [number, number, number, number, number, number, number];
    const [across, up] = [-Math.sin((degrees * Math.PI) / 180), Math.cos((degrees * Math.PI) / 180)];
    const corner = (fine ? [0, 30, 60, 90] : [0, 90]).map((angle): FlatKnot => {
      const turn = (angle * Math.PI) / 180;
      return [half - round + round * Math.cos(turn), back - round + round * Math.sin(turn)];
    });
    const count = fine ? 12 : 4;
    const nose = Array.from({ length: count - 1 }, (_, i): FlatKnot => {
      const turn = (Math.PI * (i + 1)) / count;
      return [half * Math.cos(turn), back - round - (back - round - front) * Math.sin(turn)];
    });
    const profile = [...[...corner].reverse(), ...nose, ...corner.map(([n, z]): FlatKnot => [-n, z])];
    return [...profile, profile[0]!].map(([n, z]) => [out + n * across, y + n * up, z]);
  };
  const shares = fine ? [0, 0.1, 0.2, 0.29, 0.38, 0.46, 0.54, 0.62, 0.7, 0.77, 0.83, 0.88, 0.92, 0.95, 0.975, 0.99] : [0, 0.25, 0.5, 0.75, 0.93];
  const [tipOut, tipY, , , tipZ] = CLUB.at(-1)!;
  const rows = [...shares.map((share) => row(share * way.at(-1)!)), row(0).map((): Point => [tipOut, tipY, tipZ])];

  const placement = new Matrix4().makeRotationY(-FOLD).setPosition(MIRROR_FOOT[0], 0, MIRROR_FOOT[1]);
  const reach = Math.max(...rows.flat().map((p) => new Vector3(...p).applyMatrix4(placement).x));
  const at: Point = [0.845, 0.865, -0.24];
  placement.premultiply(new Matrix4().makeTranslation(car.widthM / 2 - reach, -at[1], -at[2]));
  const backZM = CLUB[6][5];
  const back = new Skin((_x, _y, z) => z - backZM, skin.grain);
  const pane = back.loop(
    MIRROR_GLASS.map((corner, i) =>
      back.trace(
        MIRROR_CHART,
        [corner, MIRROR_GLASS[(i + 1) % MIRROR_GLASS.length]!],
      ),
    ),
    [0.02, 0.032, 0.032, 0.03, 0.03],
  );
  return createMirrorPair([at[0], at[1] + RIDE_M, at[2]], shell, (parts) => {
    parts.moved(placement, () => {
      loft(parts.of('shell'), rows, ([x, y, z]) => [x - 0.09, y - 0.862, z]);
      back.fill(parts.of('glass'), MIRROR_CHART, pane, [], 0, -0.001);
    });
  });
}
