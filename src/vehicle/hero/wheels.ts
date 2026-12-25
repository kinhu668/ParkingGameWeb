// 六台跑車的輪子：輪胎、鋁圈（rims.ts）、碟盤與卡鉗。
// 層次：樞軸（轉向，繞 Y）→ 滾動軸（繞 X）→ 輪胎、輪圈與碟盤；卡鉗掛在樞軸上，不跟著滾。
// 一顆輪子的幾何外側朝 +X；左側的輪子轉半圈。
import { Group, Matrix4, Mesh, type BufferGeometry, type Material } from 'three';
import { addStreetReflection } from '../../materials/carFinish';
import type { VehicleDetail } from '../../render/quality';
import type { PlayerCar } from '../playerCars';
import type { Point3 } from '../facetBuilder';
import { createPartMaterial } from './partFinish';
import { GRAIN, PartMesh, look, turn, type Look, type Ring } from './partMesh';
import { addRim, type RimStyleId } from './rims';
import { createTireMaterial } from './tireFinish';

export type { RimStyleId } from './rims';

/** 輪圈外緣比胎壁最鼓的地方凹進去多少。 */
const LIP_INSET_M = 0.008;
/** 內側的胎唇比外側的多縮進多少；桶身一路做到這道胎唇，從車底看不到縫。 */
const INNER_BEAD_M = 0.012;

interface Brake {
  /** 碟盤外側那一面離輪圈外緣多深（輪圈半徑的比例）。 */
  readonly depth: number;
  readonly slotted: boolean;
  /** 卡鉗的顏色；前輪、後輪的卡鉗在輪軸的前面（−1）還是後面（1）。 */
  readonly caliper: Look;
  readonly sides: readonly [front: number, rear: number];
}

const BRAKES: Readonly<Record<RimStyleId, Brake>> = {
  eightSpoke: { depth: 0.68, slotted: false, caliper: look(0x35332f, 0.7, 0.4), sides: [1, -1] },
  tenSpoke: { depth: 0.42, slotted: false, caliper: look(0x6b6d6e, 0.55, 0.5), sides: [1, -1] },
  sixSpoke: { depth: 0.42, slotted: true, caliper: look(0x8a4a22, 0.42, 0.25), sides: [-1, -1] },
  sevenSpoke: { depth: 0.44, slotted: false, caliper: look(0x8c1512, 0.42), sides: [1, -1] },
  fiveTwin: { depth: 0.46, slotted: false, caliper: look(0x901712, 0.4), sides: [-1, 1] },
  meshTen: { depth: 0.46, slotted: false, caliper: look(0x94733a, 0.4, 0.3), sides: [1, 1] },
};

const IRON = look(0x9c9b98, 0.34, 0.75, GRAIN.brushed);
const SLOTTED_IRON = look(0x9c9b98, 0.34, 0.75, GRAIN.slotted);
const RUST = look(0x30241d, 0.9, 0.1);
const VENT = look(0x141210, 0.9);
const SHIELD = look(0x0d0d0e, 0.95);

/** 輪胎：外側圓潤的胎肩、護圈的凸稜，胎面略弧。花紋在材質裡（tireFinish.ts）。 */
function createTire(car: PlayerCar, detail: VehicleDetail): BufferGeometry {
  const half = car.tireWidthM / 2;
  const { tireRadiusM: outer, rimRadiusM: rim } = car;
  const wall = outer - rim;
  const lip = half - LIP_INSET_M;
  // 由內側的胎唇繞過胎面到外側的胎唇：[沿輪軸, 半徑]。
  const outline: readonly (readonly [number, number])[] =
    detail === 'high'
      ? [
          [INNER_BEAD_M - lip, rim - 0.004],
          [-half, rim + 0.4 * wall],
          [0.006 - half, outer - 0.022],
          [0.022 - half, outer - 0.005],
          [-0.5 * half, outer - 0.0005],
          [0, outer],
          [0.5 * half, outer - 0.0005],
          [0.8 * half, outer - 0.002],
          [half - 0.013, outer - 0.0075],
          [half - 0.006, outer - 0.015],
          [half - 0.0025, outer - 0.025],
          [half, rim + 0.52 * wall],
          [half - 0.0015, rim + 0.27 * wall],
          [half + 0.0005, rim + 0.2 * wall],
          [half - 0.0005, rim + 0.12 * wall],
          [lip + 0.001, rim + 0.003],
          [lip - 0.01, rim - 0.004],
        ]
      : [
          [INNER_BEAD_M - lip, rim - 0.004],
          [-half, rim + 0.5 * wall],
          [0.02 - half, outer],
          [half - 0.02, outer],
          [half - 0.004, outer - 0.02],
          [half, rim + 0.5 * wall],
          [lip, rim - 0.002],
        ];
  const rubber = look(0xffffff, 1);
  return new PartMesh()
    .revolve(
      outline.map(([x, r]) => [x, r, rubber] as const),
      turn(detail === 'high' ? 48 : 20),
    )
    .build();
}

/** 碟盤：外緣中間一道散熱的暗縫、磨亮的盤面、生鏽的帽；後面一片擋泥板，從輪輻之間看不穿到車底另一邊。 */
function addDisc(mesh: PartMesh, rim: number, faceX: number, slotted: boolean, detail: VehicleDetail): void {
  const [outer, inner, hat] = [0.69 * rim, 0.43 * rim, 0.38 * rim];
  const back = faceX - 0.022;
  if (detail === 'low') {
    mesh.revolve(
      [
        [faceX, 0.95 * rim, SHIELD],
        [faceX, outer, SHIELD],
        [faceX, outer, IRON, 0.6],
        [faceX, 0, IRON, 0.4],
      ],
      turn(12),
    );
    return;
  }
  mesh
    .revolve(
      [
        [back, outer, IRON, 0.5],
        [back + 0.011, outer, VENT, 0.4],
        [faceX, outer, IRON, 0.7],
        [faceX, outer, IRON, 0.75],
        ...(slotted
          ? ([
              [faceX, outer - 0.006, IRON, 0.75],
              [faceX, outer - 0.006, SLOTTED_IRON, 0.75],
              [faceX, inner + 0.006, SLOTTED_IRON, 0.65],
              [faceX, inner + 0.006, IRON, 0.65],
            ] satisfies Ring[])
          : []),
        [faceX, inner, IRON, 0.6],
        [faceX, inner, RUST, 0.6],
        [faceX, hat, RUST, 0.45],
        [faceX, hat, RUST, 0.45],
        [faceX + 0.03, hat - 0.004, RUST, 0.6],
        [faceX + 0.034, 0.5 * hat, RUST, 0.6],
      ],
      turn(36),
    )
    .revolve(
      [
        [back - 0.012, 0.93 * rim, SHIELD, 0.4],
        [back - 0.012, 0.3 * rim, SHIELD, 0.4],
      ],
      turn(20),
    )
    .revolve(
      [
        [back - 0.014, 0, SHIELD, 0.4],
        [back - 0.014, 0.93 * rim, SHIELD, 0.4],
      ],
      turn(20),
    );
}

/** 卡鉗：一塊跨過碟盤外緣的弧形鑄件，外側兩個圓圓的活塞座。中心在正上方（+Y）。 */
function createCaliper(rim: number, faceX: number, paint: Look, detail: VehicleDetail): BufferGeometry {
  const mesh = new PartMesh();
  const [low, top] = [0.43 * rim, 0.79 * rim];
  const front = faceX + 0.006;
  const back = faceX - 0.028;
  /** 斷面：外側的裡緣 → 外側面 → 跨過去 → 內側面。shrink 是往兩端收掉多少。 */
  const section = (angle: number, shrink: number): Point3[] =>
    (
      [
        [front, low + 0.02 * shrink],
        [front + 0.026 - 0.012 * shrink, low + 0.004 + 0.02 * shrink],
        [front + 0.036 - 0.018 * shrink, low + 0.014 + 0.02 * shrink],
        [front + 0.036 - 0.018 * shrink, top - 0.02 - 0.006 * shrink],
        [front + 0.026 - 0.014 * shrink, top - 0.004 - 0.006 * shrink],
        [front + 0.01, top - 0.006 * shrink],
        [back - 0.01, top - 0.006 * shrink],
        [back - 0.026, low + 0.01],
      ] as const
    ).map(([x, r]): Point3 => [x, r * Math.cos(angle), r * Math.sin(angle)]);
  const reach = 0.56;
  const stations = detail === 'high' ? [-1, -0.94, -0.7, -0.35, 0, 0.35, 0.7, 0.94, 1] : [-1, 1];
  const rows = stations.map((at) => section(at * reach, Math.abs(at) > 0.97 ? 1 : Math.abs(at) > 0.9 ? 0.35 : 0));
  mesh.grid(rows, paint, { outward: [1, 1, 0], open: 0.8 });
  for (const end of [rows[0], rows[rows.length - 1]]) {
    const middle = section(end === rows[0] ? -reach : reach, 1).reduce<[number, number, number]>(
      (sum, [x, y, z]) => [sum[0] + x / 8, sum[1] + y / 8, sum[2] + z / 8],
      [0, 0, 0],
    );
    mesh.grid([end ?? [], (end ?? []).map(() => middle)], paint, {
      outward: [0, 0, end === rows[0] ? -1 : 1],
      open: 0.7,
    });
  }
  if (detail === 'high') {
    for (const side of [-1, 1]) {
      const at = 0.5 * reach * side;
      const r = 0.61 * rim;
      const piston = new PartMesh().revolve(
        [
          [0, 0.1 * rim, paint, 0.9],
          [0.004, 0.092 * rim, paint],
          [0.006, 0.05 * rim, paint],
          [0.0065, 0, paint],
        ],
        turn(12),
      );
      mesh.append(piston, new Matrix4().makeTranslation(front + 0.036, r * Math.cos(at), r * Math.sin(at)));
    }
  }
  return mesh.build();
}

function shadowMesh(name: string, geometry: BufferGeometry, material: Material): Mesh {
  const mesh = new Mesh(geometry, material);
  mesh.name = name;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** 四個輪子：樞軸（轉向，繞 Y）→ 滾動軸（繞 X）→ 輪胎、輪圈、碟盤；卡鉗掛在樞軸上，不跟著滾。 */
export function createHeroWheels(
  car: PlayerCar,
  style: RimStyleId,
  detail: VehicleDetail,
): { readonly root: Group; readonly pivots: readonly [Group, Group]; readonly spinners: readonly Group[] } {
  const rim = car.rimRadiusM;
  const faceX = car.tireWidthM / 2 - LIP_INSET_M;
  const { depth, slotted, caliper, sides } = BRAKES[style];
  const discX = faceX - depth * rim;

  const rubber = createTireMaterial(car);
  const metal = createPartMaterial();
  addStreetReflection(metal);
  const tireGeometry = createTire(car, detail);
  const rimMesh = new PartMesh();
  addRim(rimMesh, style, rim, faceX, 2 * faceX - INNER_BEAD_M, detail);
  addDisc(rimMesh, rim, discX, slotted, detail);
  const rimGeometry = rimMesh.build();
  const caliperGeometry = createCaliper(rim, discX, caliper, detail);

  const root = new Group();
  root.name = 'wheels';
  const spinners: Group[] = [];
  const pivots = ([0, 1] as const).flatMap((axle) =>
    [-1, 1].map((side) => {
      const pivot = new Group();
      pivot.position.set((side * car.trackM) / 2, car.tireRadiusM, axle === 0 ? -car.frontAxleM : car.rearAxleM);
      const turned = side < 0 ? Math.PI : 0;
      const spinner = new Group();
      const outward = new Group();
      outward.rotation.y = turned;
      outward.add(shadowMesh('wheel:tire', tireGeometry, rubber), shadowMesh('wheel:rim', rimGeometry, metal));
      spinner.add(outward);
      // 卡鉗的中心轉到輪軸的前面或後面、略高於輪心；左側的輪子整個轉了半圈，前後要對調。
      const clamp = shadowMesh('wheel:caliper', caliperGeometry, metal);
      clamp.rotation.set(sides[axle] * side * 1.35, turned, 0, 'YXZ');
      pivot.add(spinner, clamp);
      root.add(pivot);
      spinners.push(spinner);
      return pivot;
    }),
  );
  const [left = new Group(), right = new Group()] = pivots;
  return { root, pivots: [left, right], spinners };
}
