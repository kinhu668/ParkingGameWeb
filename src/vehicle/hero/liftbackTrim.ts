// 三門掀背車的外部小零件：輪弧、側面飾條、門把、雨刷、噴水嘴、鎖頭、排氣管、擋泥板、車牌、後視鏡。
import { Mesh, MeshStandardMaterial, PlaneGeometry, type Group, type Material } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createAtlas, write } from '../../props/japanSigns';
import type { PlayerCar } from '../playerCars';
import type { Buckets, Point } from './bucket';
import type { HeroPart } from './finish';
import { createDoorMirrors, exhaustPipe, numberPlate, topPoints, wiper } from './fittings';
import type { LiftbackLines } from './liftbackPanels';
import { RECESS_DEPTH_M } from './liftbackTail';
import { openEdge, type FlatKnot, type ProfilePoint, type Skin } from './panels';
import { blob, boxField, pathOf, slab, stud, sweep } from './parts';
import { REAR_VIEW, SIDE_VIEW, TOP_VIEW } from './surface';

/** 輪弧的斷面（烤成亮黑色）：從鈑金斜斜隆起、略圓的外緣、折進輪拱裡。 */
const FLARE: readonly ProfilePoint[] = [
  [0.052, 0.001, -70],
  [0.05, -0.003, -45],
  [0.044, -0.006, -15],
  [0.02, -0.012, -12],
  [0.006, -0.0135, 10],
  [0.001, -0.0105, 60],
  [0, -0.006, 90],
  [0, 0.03, 90],
];
const COARSE_FLARE: readonly ProfilePoint[] = [
  [0.052, 0.001, -30],
  [0.02, -0.012, -10],
  [0, -0.006, 80],
  [0, 0.03, 90],
];

/** 側面的飾條：z = 0 的下緣高度、寬、往車尾每公尺升多少；三段各自的 z 範圍（下緣、上緣）。 */
const MOULDING = { lowYM: 0.49, widthM: 0.048, risePerM: 0.007 } as const;
const MOULDING_PIECES: readonly (readonly [low: FlatKnot, high: FlatKnot])[] = [
  [
    [-0.938, -0.735],
    [-0.971, -0.737],
  ],
  [
    [-0.7285, 0.5805],
    [-0.7305, 0.584],
  ],
  [
    [0.5875, 0.78],
    [0.591, 0.815],
  ],
];

/** 做右半邊（左邊鏡射）。 */
export function buildLiftbackTrim(
  car: PlayerCar,
  skin: Skin,
  lines: LiftbackLines,
  body: Buckets<HeroPart>,
): void {
  const { fine } = skin;
  const trim = body.of('trim');
  for (const line of [lines.frontFlare, lines.rearFlare]) {
    skin.border(body.of('gloss'), openEdge(line), fine ? FLARE : COARSE_FLARE, true);
  }
  const { lowYM, widthM, risePerM } = MOULDING;
  for (const [low, high] of MOULDING_PIECES) {
    const corners = [
      [low[0], lowYM + risePerM * low[0]],
      [low[1], lowYM + risePerM * low[1]],
      [high[1], lowYM + widthM + risePerM * high[1]],
      [high[0], lowYM + widthM + risePerM * high[0]],
    ] as const;
    const outline = skin.loop(
      corners.map((corner, i) => skin.trace(SIDE_VIEW, [corner, corners[(i + 1) % 4]!])),
      0.003,
    );
    skin.plate(body.of('accent'), SIDE_VIEW, outline, 0.008);
  }

  // 門把：黑色的底座，上半是扳手，下半是手指伸進去的凹槽。
  skin.plate(trim, SIDE_VIEW, skin.rect(SIDE_VIEW, [0.327, 0.484], [0.761, 0.798], 0.006), 0.005);
  if (fine) {
    const slot = skin.rect(SIDE_VIEW, [0.335, 0.476], [0.765, 0.776], 0.004);
    skin.fill(body.of('dark'), SIDE_VIEW, slot, [], 0, -0.0055);
    const handle = skin.rect(SIDE_VIEW, [0.333, 0.478], [0.776, 0.794], 0.005);
    skin.plate(trim, SIDE_VIEW, handle, 0.011);
    stud(body.of('chrome'), skin.spot(SIDE_VIEW, 0.465, 0.719), 0.009, 0.004, 12);
    // 引擎蓋上的噴水嘴。
    const nozzle = skin.spot(TOP_VIEW, 0.25, -1.06);
    const at: Point = [nozzle.x, nozzle.y + 0.002, nozzle.z];
    blob(trim, boxField(at, [0.008, 0.006, 0.009], 0.004), at, [0.008, 0.006, 0.009], 2);
  }

  // 擋泥板：掛在輪子後面，離地 11 cm。
  const flap = slab(0.2, 0.008, 0.003, 0);
  for (const axleZ of [-car.frontAxleM, car.rearAxleM]) {
    const hung: Point[] = [
      [0.7, 0.32, axleZ + 0.345],
      [0.7, 0.21, axleZ + 0.352],
      [0.7, 0.11, axleZ + 0.375],
    ];
    sweep(trim, pathOf(hung, [0, 0, 1]), () => flap, true);
  }
}

/** 左右不對稱、或只有一個的零件。 */
export function buildLiftbackSingles(car: PlayerCar, skin: Skin, body: Buckets<HeroPart>): void {
  const { fine } = skin;
  const trim = body.of('trim');
  const onTop = topPoints(skin);
  const glass = -0.006;
  // 前雨刷停在前擋下緣，兩支同一個方向；後雨刷的軸在尾門左邊。
  const screenUp: Point = [0, 0.84, -0.54];
  wiper(
    trim,
    [onTop(-0.1, -0.86), onTop(-0.2, -0.8), onTop(-0.38, -0.727, glass)],
    [onTop(-0.62, -0.69, glass), onTop(-0.15, -0.757, glass)],
    screenUp,
    fine,
  );
  wiper(
    trim,
    [onTop(0.42, -0.83), onTop(0.32, -0.775), onTop(0.18, -0.742, glass)],
    [onTop(-0.05, -0.762, glass), onTop(0.4, -0.727, glass)],
    screenUp,
    fine,
  );
  wiper(
    trim,
    [onTop(-0.215, 1.838), onTop(-0.15, 1.782), onTop(0.35, 1.733, glass)],
    [onTop(0.14, 1.762, glass), onTop(0.56, 1.7, glass)],
    [0, 0.93, 0.37],
    fine,
  );
  if (fine) {
    stud(body.of('chrome'), skin.spot(REAR_VIEW, 0, 0.914), 0.0115, 0.006, 16);
    const jet = onTop(0, 0.972, 0.003);
    blob(trim, boxField(jet, [0.007, 0.006, 0.012], 0.004), jet, [0.007, 0.006, 0.012], 2);
  }

  exhaustPipe(
    body,
    [
      [-0.44, 0.245, 1.5],
      [-0.455, 0.235, 1.8],
      [-0.465, 0.228, 2.075],
    ],
    0.034,
    fine,
  );

  numberPlate(body, car, [0, 0.318, -2.068], -1, -0.25);
  const recess = skin.spot(REAR_VIEW, 0, 0.67);
  numberPlate(body, car, [0, 0.67, recess.z - RECESS_DEPTH_M + 0.008], 1, -0.05);
}

/** 後視鏡：黑色的殼，前面凸、往外略窄；窗角一塊三角形的黑板子。 */
export function createLiftbackMirrors(
  car: PlayerCar,
  skin: Skin,
  body: Buckets<HeroPart>,
  shell: Material,
): Group[] {
  body.mirrored(() => {
    const corners = [
      [-0.612, 0.852],
      [-0.468, 0.856],
      [-0.455, 0.965],
    ] as const;
    const sail = skin.loop(
      corners.map((corner, i) => skin.trace(SIDE_VIEW, [corner, corners[(i + 1) % 3]!])),
      0.006,
    );
    skin.plate(body.of('trim'), SIDE_VIEW, sail, 0.002);
    // 從駕駛座看得到的背面：比窗柱的飾板靠外，疊到的地方由飾板蓋住。
    skin.fill(body.of('trim'), SIDE_VIEW, sail, [], 0, 0.016, { inward: true });
  });
  const halfWidthM = 0.078;
  return createDoorMirrors(
    {
      at: [car.widthM / 2 - halfWidthM, 0.908, -0.525],
      half: [halfWidthM, 0.057, 0.06],
      foot: [0.714, 0.88, -0.525],
      stemM: [0.07, 0.058],
    },
    shell,
    skin.fine,
  );
}

/** 門上的字：從門把下面（z、車尾那一頭）到門的前緣，離地多高，比鈑金高多少。 */
const LETTERING = { tailZ: 0.36, noseZ: -0.6, lowY: 0.626, highY: 0.742, proudM: 0.0012 } as const;

/** 熊貓車在日本是豆腐店的車（docs/web-japan-plan.md 5-3）：兩邊的門上寫著店名，貼著鈑金的弧度。 */
export function createLiftbackLettering(skin: Skin): Mesh {
  const { tailZ, noseZ, lowY, highY, proudM } = LETTERING;
  const { map, on } = createAtlas(
    [{
      width: 1000,
      height: 120,
      paint: (pen, w, h) => {
        write(pen, 'まるふく豆腐店', [0, 0, w * 0.72, h], { color: '#101112', weight: 800 });
        write(pen, '（自家用）', [w * 0.73, h * 0.36, w * 0.27, h * 0.6], { color: '#101112', weight: 800 });
      },
    }],
    1024,
  );
  const sides = [1, -1].map((side) => {
    const shape = new PlaneGeometry(1, 1, skin.fine ? 24 : 8, 2);
    const [at, normal, uv] = [shape.getAttribute('position'), shape.getAttribute('normal'), shape.getAttribute('uv')];
    for (let index = 0; index < at.count; index += 1) {
      // 從外面看由左寫到右：右邊的門從車尾寫到車頭，左邊的反過來。
      const along = side > 0 ? uv.getX(index) : 1 - uv.getX(index);
      const spot = skin.spot(SIDE_VIEW, tailZ + (noseZ - tailZ) * along, lowY + (highY - lowY) * uv.getY(index));
      at.setXYZ(index, side * (spot.x + proudM * spot.nx), spot.y + proudM * spot.ny, spot.z + proudM * spot.nz);
      normal.setXYZ(index, side * spot.nx, spot.ny, spot.nz);
    }
    return on(shape, 0);
  });
  const mesh = new Mesh(mergeGeometries(sides), new MeshStandardMaterial({ map, transparent: true, depthWrite: false, roughness: 0.6 }));
  mesh.name = 'body:lettering';
  mesh.receiveShadow = true;
  return mesh;
}
