// 接駁車的底盤：前輪單輪、後輪雙輪（鋼圈套著拋光的飾蓋），後輪拱裡面、車底、排氣管、擋泥板、後保險桿。
// 單位與座標見 shuttleBusKit.ts。
import { LatheGeometry, Vector2, type BufferGeometry } from 'three';
import { merged, normalized, steps } from '../vehicle/carFittings';
import { bothSides, mirrored } from '../vehicle/carModelKit';
import { blockOf, sheet, softened, tube, type Uv } from '../vehicle/carSurferKit';
import type { Point3 } from '../vehicle/facetBuilder';
import { BODY, FRONT_AXLE, PAINT, REAR_AXLE, WHEEL_RADIUS, put } from './shuttleBusKit';
import { block } from './partShapes';
import type { BuildingOptions, Parts } from './storefrontKit';

type Profile = readonly (readonly [radius: number, out: number])[];

/** 剖面（離輪心多遠、往外多少；由輪心往外、由外側往裡）繞著車軸轉一圈；車軸沿 X，外側朝 +X。 */
const turned = (profile: Profile, sides: number): BufferGeometry =>
  softened(normalized(new LatheGeometry([...profile].reverse().map(([radius, out]) => new Vector2(radius, out)), sides).rotateZ(-Math.PI / 2)), 40);

const TYRE: Profile = [
  ...([[0.72, 0.31], [0.82, 0.355], [0.99, 0.375], [1.02, 0.35], [1.15, 0.33]] as const),
  ...([[WHEEL_RADIUS, 0.25], [WHEEL_RADIUS, -0.25], [1.12, -0.36], [0.7, -0.33]] as const),
];
/** 前輪的飾蓋往外鼓，後輪的往裡凹。 */
const FRONT_FACE: Profile = [[0, 0.52], [0.15, 0.52], [0.2, 0.46], [0.22, 0.32], [0.46, 0.28], [0.62, 0.2], [0.66, 0.31], [0.71, 0.35], [0.73, 0.32]];
const REAR_FACE: Profile = [[0, 0.1], [0.24, 0.1], [0.28, 0.04], [0.3, -0.1], [0.47, -0.12], [0.6, -0.08], [0.65, 0.2], [0.69, 0.35], [0.73, 0.32]];

interface Wheel {
  readonly face: Profile;
  /** 螺帽與手孔貼在飾蓋的哪裡（往外多少）。 */
  readonly nutsAt: number;
  readonly holesAt: number;
}

/** 右側的一個輪子，輪心在原點。 */
function wheel(low: boolean, { face, nutsAt, holesAt }: Wheel): { rubber: BufferGeometry; metal: BufferGeometry; holes: BufferGeometry } {
  const sides = low ? 12 : 26;
  const facing = ([radius, out]: readonly [number, number], angle: number): Point3 => [out, radius * Math.cos(angle), radius * Math.sin(angle)];
  const spots = steps(0, Math.PI * 2, 8).slice(1);
  const kept = low ? face.filter((_, index) => index % 2 === 0 || index > 5) : face;
  const nuts = low ? [] : spots.map((angle) => tube([facing([0.36, nutsAt], angle), facing([0.36, nutsAt + 0.09], angle)], 0.038, 6));
  const holes = spots.map((angle) => {
    const ring = steps(0, Math.PI * 2, low ? 4 : 8).map((turn): Point3 => {
      const [radius, along] = [0.535 + 0.055 * Math.cos(turn), angle + Math.PI / 8 + 0.13 * Math.sin(turn)];
      return facing([radius, holesAt], along);
    });
    return sheet([ring, ring.map(() => facing([0.535, holesAt], angle + Math.PI / 8))], [1, 0, 0]);
  });
  return { rubber: turned(TYRE, sides), metal: merged([turned(kept, sides), ...nuts]), holes: softened(merged(holes), 40) };
}

function wheels(parts: Parts, low: boolean): void {
  const axles = [
    { z: FRONT_AXLE.z, x: 2.82, look: { face: FRONT_FACE, nutsAt: 0.3, holesAt: 0.29 } },
    { z: REAR_AXLE.z, x: 3.3, look: { face: REAR_FACE, nutsAt: -0.12, holesAt: -0.075 } },
  ];
  for (const { z, x, look } of axles) {
    const { rubber, metal, holes } = wheel(low, look);
    const place = (piece: BufferGeometry): BufferGeometry => bothSides(piece.translate(x, WHEEL_RADIUS, z));
    put(parts.matte, 0x18191a, place(rubber));
    put(parts.steel, 0xb8bbbb, place(metal));
    put(parts.matte, 0x101112, place(holes));
  }
  // 後輪裡面的那一個：只看得到胎面。
  const inner: Profile = [[0.9, 0.34], [WHEEL_RADIUS, 0.25], [WHEEL_RADIUS, -0.3]];
  put(parts.matte, 0x141516, bothSides(turned(inner, low ? 10 : 20).translate(2.5, WHEEL_RADIUS, REAR_AXLE.z)));
}

/** 後輪拱裡面的黑色內襯與後壁。 */
function rearWell(parts: Parts, low: boolean): void {
  const { z: center, arch } = REAR_AXLE;
  const arc = steps(0, Math.PI, low ? 5 : 10).map((angle): Uv => [center - arch * Math.cos(angle), WHEEL_RADIUS + arch * Math.sin(angle)]);
  const row = (x: number): Point3[] => arc.map(([z, y]) => [x, y, z]);
  const deep = row(2);
  const liner = sheet([row(BODY.half - 0.01), deep], ({ y, z }) => [0, WHEEL_RADIUS - y, center - z]);
  const back = sheet([deep, deep.map(([x, , z]): Point3 => [x, 1, z])], [1, 0, 0]);
  put(parts.matte, 0x0e0e0f, liner, back, mirrored(liner), mirrored(back));
}

function underneath(parts: Parts, { detail }: BuildingOptions): void {
  const low = detail === 'low';
  parts.matte.push(block(-1.9, 1.9, 0.95, 2.2, -11.7, 11.8, 0x111213));
  // 油箱、電池箱、後懸的橫樑；側裙底下看得到一點。
  parts.matte.push(
    block(-3.5, -2, 0.98, 1.3, -3.9, 0.4, 0x17181a),
    block(2, 3.4, 0.98, 1.3, 0.2, 2.6, 0x17181a),
    block(-3.3, 3.3, 1.02, 1.3, 9.4, 11.6, 0x17181a),
  );
  // 排氣管從左後輪後面彎出來。
  const pipe = tube([[-2.6, 1.05, 6.4], [-2.8, 1.05, 7.9], [-3.2, 0.98, 8.35], [-3.8, 0.93, 8.5]], 0.13, low ? 5 : 10);
  put(parts.metal, 0x6d6a66, pipe);
  // 後輪的擋泥板。
  put(parts.matte, PAINT.rubber, bothSides(blockOf(detail, [1.75, 1.45, 0.06], [2.95, 1.15, 6.78], 0.02)));
}

/** 後保險桿：鋼的橫樑、防滑的上緣，兩端的橡膠塊。 */
function rearBumper(parts: Parts, { detail }: BuildingOptions): void {
  const z = BODY.rear + 0.2;
  put(parts.steel, 0x9fa3a3, blockOf(detail, [6.3, 0.62, 0.36], [0, 1.62, z], 0.06));
  const ends = [-1, 1].map((side) => blockOf(detail, [0.34, 0.7, 0.38], [side * 3.2, 1.62, z], 0.05));
  put(parts.matte, PAINT.rubber, blockOf(detail, [5.9, 0.05, 0.3], [0, 1.95, z], 0.02), ...ends);
}

export function shuttleChassis(parts: Parts, options: BuildingOptions): void {
  const low = options.detail === 'low';
  wheels(parts, low);
  rearWell(parts, low);
  underneath(parts, options);
  rearBumper(parts, options);
}
