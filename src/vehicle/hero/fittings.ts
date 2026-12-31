// 每台車都有的配件：車窗、燈、輪拱的內襯、車底、雨刷、車牌、排氣管。尺寸由車子給，樣子在這裡。
import { Matrix4, Vector3, type BufferGeometry, type Group, type Material } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { DEFAULT_SEED } from '../../core/gameConfig';
import { createPlate, plateText } from '../carFittings';
import type { PlayerCar } from '../playerCars';
import { createMirrorPair } from './assemble';
import { Buckets, type Bucket, type Point } from './bucket';
import type { HeroPart } from './finish';
import {
  around,
  COARSE_GRAIN,
  FINE_GRAIN,
  Skin,
  type FlatKnot,
  type Loop,
} from './panels';
import { blob, cap, circle, pathOf, slab, stud, sweep } from './parts';
import { acrossWay, softMax, TOP_VIEW, wallChart, type Chart, type Field } from './surface';

/** 玻璃比鈑金低多少；內裝的襯離外皮多遠。 */
const GLASS_DEPTH_M = 0.007;
export const LINING_DEPTH_M = 0.02;

/** 一片窗：外面一圈黑膠條（寬 frameM）、沉下去的玻璃、朝車內的窗框。 */
export function glaze(
  skin: Skin,
  body: Buckets<HeroPart>,
  chart: Chart,
  opening: Loop,
  frameM: number,
): void {
  const trim = body.of('trim');
  if (skin.fine) {
    skin.border(trim, opening, [
      [frameM, GLASS_DEPTH_M, -60],
      [frameM - 0.002, GLASS_DEPTH_M - 0.003, -30],
      [frameM - 0.006, GLASS_DEPTH_M - 0.0042, 0],
      [0.003, 0.002, 0],
      [0.0005, 0.004, 60],
      [0, 0.012, 90],
    ]);
  } else {
    skin.border(trim, opening, [
      [frameM, GLASS_DEPTH_M, 0],
      [0, 0.004, 0],
    ]);
  }
  skin.fill(body.of('glass'), chart, opening, [], frameM - 0.003, GLASS_DEPTH_M);
  skin.border(trim, opening, [
    [frameM, LINING_DEPTH_M, -90],
    [frameM, GLASS_DEPTH_M, -90],
  ]);
}

/** 燈裡的一格：材質與它在圖表上的範圍。 */
export interface LampCell {
  readonly part: HeroPart;
  readonly across: FlatKnot;
  readonly up: FlatKnot;
}

/** 燈裡面的反光稜：離鈑金多深、間距、前後起伏多少。 */
interface Prisms {
  readonly depthM: number;
  readonly pitchM: number;
  readonly reliefM: number;
}

/** 燈罩離鈑金多深；尾燈裡面的反光稜，以及直接做在燈罩背面的細稜（方向燈）。 */
const LENS_DEPTH_M = 0.0015;
const DEEP_PRISMS: Prisms = { depthM: 0.014, pitchM: 0.0075, reliefM: 0.0026 };
export const SHALLOW_PRISMS: Prisms = { depthM: 0.0045, pitchM: 0.0065, reliefM: 0.0008 };

/** 一組燈：沉進車身的黑盒子，裡面一格一格的反光稜，外面蓋一片透明的燈罩。 */
export function lamp(
  skin: Skin,
  body: Buckets<HeroPart>,
  chart: Chart,
  opening: Loop,
  cells: readonly LampCell[],
  { depthM, pitchM, reliefM }: Prisms = DEEP_PRISMS,
): void {
  if (!skin.fine) {
    // 遠看：每一格是一片平的。
    for (const { part, across, up } of cells) {
      skin.fill(body.of(part), chart, skin.rect(chart, across, up, 0), [], 0, 0.004);
    }
    skin.fill(body.of('dark'), chart, opening, [], 0, 0.008);
    return;
  }
  skin.recess(body.of('dark'), chart, opening, 0.003, depthM + 0.012);
  for (const { part, across, up } of cells) {
    skin.ribs(body.of(part), chart, across, up, pitchM, reliefM, depthM);
  }
  skin.fill(body.of('lens'), chart, opening, [], 0.001, LENS_DEPTH_M);
}

/**
 * 自己站著的燈座（霧燈、升起來的跳燈）：正面一圈框（至少 5 mm 寬），開口裡另外放燈；
 * 外壁往後長 depthM，背後封起來。
 */
export function housing(
  skin: Skin,
  bucket: Bucket,
  chart: Chart,
  outline: Loop,
  opening: Loop,
  depthM: number,
): void {
  const soft = skin.fine ? 0.002 : 0;
  skin.fill(bucket, chart, outline, [opening], soft, 0);
  skin.border(bucket, outline, [
    ...(skin.fine ? ([[soft, 0, 0], [0.3 * soft, 0.3 * soft, 45]] as const) : []),
    [0, soft, 90],
    [0, depthM, 90],
  ]);
  skin.border(bucket, around(opening), [
    ...(skin.fine ? ([[soft, 0, 0], [0.3 * soft, 0.3 * soft, 45]] as const) : []),
    [0, soft, 90],
    [0, 0.012, 90],
  ]);
  skin.fill(bucket, chart, outline, [], 0, depthM, { inward: true });
}

/** 反光碗：從燈口（沉 fromM 深）一圈一圈縮到底，拋物面。 */
export function bowl(bucket: Bucket, opening: Loop, fromM: number, depthM: number): void {
  const rings = 6;
  const middle = { x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0 };
  for (const { at } of opening) {
    middle.x += at.x / opening.length;
    middle.y += at.y / opening.length;
    middle.z += at.z / opening.length;
    middle.nx += at.nx / opening.length;
    middle.ny += at.ny / opening.length;
    middle.nz += at.nz / opening.length;
  }
  const rows = Array.from({ length: rings + 1 }, (_, k) => {
    const share = 1 - k / rings;
    const depth = fromM + depthM * (1 - share * share);
    return opening.map(({ at }) => {
      const [x, y, z] = [at.x - middle.x, at.y - middle.y, at.z - middle.z];
      const reach = Math.hypot(x, y, z);
      const slope = (2 * depthM * share) / reach;
      return bucket.vertex(
        middle.x + x * share - middle.nx * depth,
        middle.y + y * share - middle.ny * depth,
        middle.z + z * share - middle.nz * depth,
        middle.nx - (x / reach) * slope,
        middle.ny - (y / reach) * slope,
        middle.nz - (z / reach) * slope,
      );
    });
  });
  for (let k = 0; k < rings; k += 1) {
    opening.forEach((_, i) => {
      const next = (i + 1) % opening.length;
      bucket.quad(rows[k]![i]!, rows[k]![next]!, rows[k + 1]![next]!, rows[k + 1]![i]!);
    });
  }
}

/** 車底最低的板子離地多高（輪拱的內襯、底板都到這裡）。 */
export const FLOOR_Y_M = 0.2;

/** 輪拱的內襯（右邊）：從 innerXM 到鈑金內側的半圓筒，加上靠車身中線的那面牆。 */
export function wheelWell(
  bucket: Bucket,
  { axleZM, hubYM, radiusM, innerXM }: {
    readonly axleZM: number;
    readonly hubYM: number;
    readonly radiusM: number;
    readonly innerXM: number;
  },
  outerXM: (zM: number, yM: number) => number,
  steps: number,
): void {
  const low = Math.asin((FLOOR_Y_M - hubYM) / radiusM);
  const rim = Array.from({ length: steps + 1 }, (_, i) => {
    const angle = low + ((Math.PI - 2 * low) * i) / steps;
    return [-Math.cos(angle), Math.sin(angle)] as const;
  });
  const wall = bucket.vertex(innerXM, FLOOR_Y_M, axleZM, 1, 0, 0);
  const rows = rim.map(([ahead, up]) => {
    const [y, z] = [hubYM + radiusM * up, axleZM + radiusM * ahead];
    return [
      bucket.vertex(innerXM, y, z, 0, -up, -ahead),
      bucket.vertex(outerXM(z, y), y, z, 0, -up, -ahead),
      bucket.vertex(innerXM, y, z, 1, 0, 0),
    ] as const;
  });
  for (let i = 0; i < steps; i += 1) {
    const [a, b, c] = rows[i]!;
    const [d, e, f] = rows[i + 1]!;
    bucket.quad(a, b, e, d);
    bucket.triangle(wall, c, f);
  }
}

/**
 * 水平的板子（底板、行李廂的地板），右半邊；stations 由前到後：[z, 高度, 半寬]。
 * 同一個 z 換一個高度是一階直的，換一個半寬是缺口（輪子）。
 */
export function deck(
  bucket: Bucket,
  stations: readonly Point[],
  facing: 'up' | 'down',
): void {
  for (let i = 0; i + 1 < stations.length; i += 1) {
    const [z0, y0, half0] = stations[i]!;
    const [z1, y1, half1] = stations[i + 1]!;
    if (z1 - z0 < 1e-6 && Math.abs(y1 - y0) < 1e-6) {
      continue;
    }
    const corners: [Point, Point, Point, Point] = [
      [0, y0, z0],
      [half0, y0, z0],
      [half1, y1, z1],
      [0, y1, z1],
    ];
    if (facing === 'up') {
      corners.reverse();
    }
    bucket.flat(...corners);
  }
}

/** 車身上面 (x, z) 那一點，再抬高 byM；左邊照右邊鏡射。 */
export function topPoints(skin: Skin): (x: number, z: number, byM?: number) => Point {
  return (x, z, byM = 0) => {
    const { y, z: at } = skin.spot(TOP_VIEW, Math.abs(x), z);
    return [x, y + byM, at];
  };
}

/** 一支雨刷：軸、搖臂、刷片。arm、blade 是玻璃上的點（表面），up 是那裡大概的法線。 */
export function wiper(
  bucket: Bucket,
  arm: readonly [Point, Point, Point],
  blade: readonly [Point, Point],
  up: Point,
  fine: boolean,
): void {
  const lifted = ([x, y, z]: Point, byM: number): Point => [
    x + up[0] * byM,
    y + up[1] * byM,
    z + up[2] * byM,
  ];
  const bar = (widthM: number, heightM: number): ReturnType<typeof slab> =>
    slab(widthM, heightM, 0.3 * Math.min(widthM, heightM), fine ? 2 : 0);
  const armBars = [bar(0.02, 0.018), bar(0.016, 0.012), bar(0.009, 0.007)];
  sweep(bucket, pathOf([lifted(arm[0], 0.004), lifted(arm[1], 0.014), lifted(arm[2], 0.02)], up), (i) => armBars[i]!, true);
  const [from, to] = blade;
  const middle: Point = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2];
  const bladeBars = [bar(0.008, 0.01), bar(0.013, 0.015), bar(0.008, 0.01)];
  sweep(bucket, pathOf([lifted(from, 0.008), lifted(middle, 0.01), lifted(to, 0.008)], up), (i) => bladeBars[i]!, true);
  const rubber = bar(0.004, 0.01);
  sweep(bucket, pathOf([from, to], up), () => rubber, true);
  if (fine) {
    const [x, y, z] = arm[0];
    stud(bucket, { x, y, z, nx: up[0], ny: up[1], nz: up[2] }, 0.015, 0.024, 12);
  }
}

/** 前雨刷：build 照左駕擺（軸偏左、刷片往右倒），右駕的是它的鏡射。 */
export function frontWipers(car: PlayerCar, body: Buckets<HeroPart>, build: () => void): void {
  body.moved(new Matrix4().makeScale(-Math.sign(car.eyeM[0]), 1, 1), build);
}

/** 日本車牌比遊戲共用的牌面窄而高（33 × 16.5 cm）。 */
const PLATE_SCALE = new Vector3(0.92, 1.43, 1);
/** 牌子後面的黑底框、日本車牌貼圖的那一面（縮放前的半寬、半高、比牌面高多少）：框四邊各露出 6 mm，白車上才看得出牌子的邊。 */
const PLATE_FRAME = [0.1865, 0.0617, -0.003] as const;
const PLATE_FACE = [0.18, 0.0575, 0.001] as const;

/** 車牌：遊戲共用的牌面與字，搬到車身上並往後仰 leanRad；towards 是朝哪邊（1 車尾、−1 車頭）。日本的車（car.japan）字用貼的。 */
export function numberPlate(
  body: Buckets<HeroPart>,
  car: PlayerCar,
  [x, y, z]: Point,
  towards: 1 | -1,
  leanRad: number,
): void {
  const { plate, text } = createPlate(car.japan === undefined ? plateText(DEFAULT_SEED) : '', 0, 0, towards);
  const placement = new Matrix4().makeRotationX(leanRad).scale(PLATE_SCALE).setPosition(x, y, z);
  body.of('plate').add(plate, placement);
  body.of('trim').add(text, placement);
  const sheet = (part: HeroPart, [halfWidthM, h, proudM]: typeof PLATE_FRAME | typeof PLATE_FACE): void => {
    const [w, out] = [towards * halfWidthM, towards * proudM];
    body.moved(placement, () => body.of(part).flat([-w, -h, out], [w, -h, out], [w, h, out], [-w, h, out]));
  };
  sheet('trim', PLATE_FRAME);
  if (car.japan !== undefined) {
    sheet('plateFace', PLATE_FACE);
  }
}

/** 停著的主角車（showCars.ts）掛加州的牌子時，每台車自己的號碼：貼在 numberPlate 做的牌面 faces 上。 */
export function plateLettering(faces: BufferGeometry, text: string): BufferGeometry {
  const position = faces.getAttribute('position');
  const corner = (vertex: number): Vector3 => new Vector3().fromBufferAttribute(position, vertex);
  return mergeGeometries(
    Array.from({ length: position.count / 4 }, (_, plate) => {
      const from = corner(4 * plate);
      const across = corner(4 * plate + 1).sub(from).divideScalar(2 * PLATE_FACE[0]);
      const up = corner(4 * plate + 3).sub(from).divideScalar(2 * PLATE_FACE[1]);
      const middle = corner(4 * plate + 2).add(from).divideScalar(2);
      const { text: letters } = createPlate(text, 0, 0, 1);
      return letters.applyMatrix4(new Matrix4().makeBasis(across, up, across.clone().cross(up).normalize()).setPosition(middle));
    }),
  );
}

/** 排氣管：沿 points 走，管口是空的，裡面黑。 */
export function exhaustPipe(
  body: Buckets<HeroPart>,
  points: readonly Point[],
  radiusM: number,
  fine: boolean,
): void {
  const count = fine ? 24 : 8;
  const path = pathOf(points, [0, 1, 0]);
  const wallM = 0.0025;
  const outside = circle(radiusM, count);
  sweep(body.of('chrome'), path, () => outside);
  const end = path.at(-1)!;
  const before = path.at(-2)!;
  const deep = 0.12 / Math.hypot(...end.at.map((value, i) => value - before.at[i]!));
  const inside = {
    ...end,
    at: end.at.map((value, i) => value - (value - before.at[i]!) * Math.min(deep, 1)) as [number, number, number],
  };
  // 管口的唇、內壁、最裡面的黑底。
  const chrome = body.of('chrome');
  const lip = [circle(radiusM, count), circle(radiusM - wallM, count)].map((ring) =>
    ring.map((p) =>
      chrome.vertex(
        end.at[0] + end.a[0] * p.a + end.b[0] * p.b,
        end.at[1] + end.a[1] * p.a + end.b[1] * p.b,
        end.at[2] + end.a[2] * p.a + end.b[2] * p.b,
        end.a[1] * end.b[2] - end.a[2] * end.b[1],
        end.a[2] * end.b[0] - end.a[0] * end.b[2],
        end.a[0] * end.b[1] - end.a[1] * end.b[0],
      ),
    ),
  );
  for (let i = 0; i < count; i += 1) {
    chrome.quad(lip[0]![i]!, lip[0]![i + 1]!, lip[1]![i + 1]!, lip[1]![i]!);
  }
  const bore = circle(radiusM - wallM, count, true);
  sweep(body.of('dark'), [inside, end], () => bore);
  cap(body.of('dark'), inside, circle(radiusM - wallM, count), true);
}

/** 門上的後視鏡（右邊的）：鏡殼的中心與半寬（x、y、z）、支臂從車門的哪裡長出來、支臂的前後與高度。 */
export interface MirrorShape {
  readonly at: Point;
  readonly half: Point;
  readonly foot: Point;
  readonly stemM: readonly [depth: number, height: number];
}

/** 正對著鏡面看；高度與前後從鏡殼的中心算起。 */
const MIRROR_BACK = wallChart(acrossWay(1), 0.05);

/** 兩邊的後視鏡，各自一個群組：前面凸的殼、朝後的鏡面、支臂。 */
export function createDoorMirrors(
  { at, half, foot, stemM }: MirrorShape,
  shell: Material,
  fine: boolean,
): Group[] {
  const [middleXM, middleYM, middleZM] = at;
  const [hx, hy, hz] = half;
  // 前面往兩側彎、往外端略收；後面是平的，邊上留一圈當鏡框。
  const field: Field = (x, y, z) => {
    const out = (x - middleXM) / hx;
    const sides = softMax(Math.abs(x - middleXM) - hx, Math.abs(y) - hy * (1 - 0.06 * out), 0.035);
    const front = -z - hz + 0.012 * out + 0.022 * out * out;
    return softMax(softMax(sides, front, 0.05), z - hz, 0.012);
  };
  const back = new Skin((_x, _y, z) => z - hz, fine ? FINE_GRAIN : COARSE_GRAIN);
  const pane = back.rect(
    MIRROR_BACK,
    [middleXM - hx + 0.013, middleXM + hx - 0.013],
    [-hy + 0.013, hy - 0.013],
    0.014,
  );
  return createMirrorPair(at, shell, (parts) => {
    blob(parts.of('shell'), field, [middleXM, 0, 0], half, fine ? 10 : 4);
    const arm: Point[] = [
      [foot[0], foot[1] - middleYM, foot[2] - middleZM],
      [middleXM - 0.75 * hx, -0.25 * hy, 0],
      [middleXM - 0.3 * hx, -0.25 * hy, 0],
    ];
    const stem = slab(...stemM, 0.3 * Math.min(...stemM), fine ? 2 : 0);
    sweep(parts.of('shell'), pathOf(arm, [0, 1, 0]), () => stem);
    back.fill(parts.of('glass'), MIRROR_BACK, pane, [], 0, -0.0008);
  });
}
