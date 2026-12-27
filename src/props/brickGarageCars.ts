// 3-2 改裝店裡的兩台車：舉升機上的黃色敞篷車、地上拆了前輪的藍色轎跑車。遊戲自己的車一台有三十幾個網格，
// 這裡烘成四個：烤漆一台一個（街道倒影照車子自己的座標算），其餘不透明的併成一個，玻璃併成一個。單位是英尺，出來是公尺。
import { BufferAttribute, BufferGeometry, Color, CylinderGeometry, DoubleSide, Group, Matrix4, Mesh, MeshStandardMaterial, Vector3, type Material } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ftToM } from '../core/units';
import { headingToRotationY } from '../core/heading';
import { SKIP_AMBIENT_OCCLUSION } from '../render/ambientOcclusionFlag';
import type { VehicleDetail } from '../render/quality';
import { createCarMesh } from '../vehicle/carMesh';
import { createPartMaterial } from '../vehicle/hero/partFinish';

/** 車離地多高（舉升機）、輪子垂下來多少、拆下來的前輪。 */
interface ShopCar {
  readonly id: 'softtop' | 'gtcoupe';
  readonly paint: string;
  readonly name: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly headingDeg: number;
  /** 前面抬起來幾度（頂車架）。 */
  readonly nose: number;
  readonly droop: number;
  /** 拆下來的兩個前輪疊在哪裡（車邊的地上）；沒有就是裝在車上。 */
  readonly wheelsAt?: { readonly x: number; readonly z: number };
}

/** 舉升機上的車底、頂起來的車頭。 */
export const LIFTED_CAR: ShopCar = { id: 'softtop', paint: 'yellow', name: 'yellow', x: 19, y: 4.2, z: -11, headingDeg: 180, nose: 0, droop: 0.28 };
export const FLOOR_CAR: ShopCar = { id: 'gtcoupe', paint: 'blue', name: 'blue', x: 18, y: 0.03, z: 14, headingDeg: 0, nose: 2.6, droop: 0, wheelsAt: { x: 23.2, z: 6.2 } };

/** 從外面看不到的：儀表的字、後照鏡的鏡面、號碼牌；燈上的薄膜是透明的，也不要。low 連車艙都不做，玻璃深一點。 */
const HIDDEN = /gauges|:glass$|plate|smoke|rearViewMirror/;
const CABIN = /cabin|steeringWheel/;

/** 剩下的不透明零件：位置搬到定位，粗糙度、金屬度寫進頂點（partFinish.ts 的材質會讀）。 */
function baked(mesh: Mesh, matrix: Matrix4): BufferGeometry {
  const source = mesh.geometry;
  const piece = new BufferGeometry();
  const count = source.getAttribute('position').count;
  piece.setAttribute('position', source.getAttribute('position').clone());
  piece.setAttribute('normal', source.getAttribute('normal').clone());
  // 車底的黑色是 Lambert 材質，沒有粗糙度；輪胎的顏色在材質上，不在頂點上。
  const { color: own, roughness = 1, metalness = 0, vertexColors } = mesh.material as MeshStandardMaterial;
  // 店裡的燈是暖黃的：橡膠的底色偏冷，照起來才是黑的，不是咖啡色。
  const color = mesh.name === 'wheel:tire' ? new Color(0x080d18) : own;
  const [colors, finish] = vertexColors ? [source.getAttribute('color'), source.getAttribute('finish')] : [];
  piece.setAttribute('color', colors?.clone() ?? new BufferAttribute(new Float32Array(Array(count).fill([color.r, color.g, color.b]).flat()), 3));
  piece.setAttribute('finish', finish?.clone() ?? new BufferAttribute(new Float32Array(Array(count).fill([roughness, metalness, 0, 1]).flat()), 4));
  const index = [...(source.getIndex()?.array ?? Array.from({ length: count }, (_, vertex) => vertex))];
  // 左右鏡射的零件（後視鏡）：三角形的方向要翻回來。
  piece.setIndex(matrix.determinant() < 0 ? index.map((_, corner) => index[corner + (corner % 3 === 0 ? 0 : corner % 3 === 1 ? 1 : -1)] ?? 0) : index);
  return piece.applyMatrix4(matrix);
}

/** 一片圓的零件：半徑、厚、顏色、粗糙度、金屬度。 */
type Disc = readonly [radius: number, wide: number, color: number, rough: number, metal: number];
/** 碟盤與中間的軸頭。 */
const BRAKE: readonly Disc[] = [
  [0.5, 0.09, 0x8f8e8b, 0.34, 0.7],
  [0.22, 0.24, 0x3a2f28, 0.8, 0.2],
];
/** 車廠的輪圈只有外面那一側；舉升機上的車從底下看得到裡面，補一片深色的底。 */
const RIM_INSIDE: Disc = [0.755, 0.03, 0x1d1c1b, 0.9, 0];

function hub(discs: readonly Disc[], matrix: Matrix4, around: number): BufferGeometry[] {
  return discs.map(([radius, wide, color, roughness, metalness]) => {
    const disc = new CylinderGeometry(ftToM(radius), ftToM(radius), ftToM(wide), around).rotateZ(Math.PI / 2);
    return baked(new Mesh(disc, new MeshStandardMaterial({ color: new Color(color), roughness, metalness })), matrix);
  });
}

function parkCar({ id, paint, name, x, y, z, headingDeg, nose, droop, wheelsAt }: ShopCar, detail: VehicleDetail, rest: BufferGeometry[], glass: BufferGeometry[]): { readonly body: Mesh; readonly glassMaterial: Material } {
  const car = createCarMesh(id, 'low', { paint, lampsOn: false });
  const place = new Matrix4().makeTranslation(ftToM(x), ftToM(y), ftToM(z)).multiply(new Matrix4().makeRotationY(headingToRotationY((headingDeg * Math.PI) / 180)));
  // 以後輪為軸，車頭抬高。
  const pivot = ftToM(4.4);
  place.multiply(new Matrix4().makeTranslation(0, 0, pivot)).multiply(new Matrix4().makeRotationX((nose * Math.PI) / 180)).multiply(new Matrix4().makeTranslation(0, 0, -pivot));
  car.root.updateMatrixWorld(true);
  glass.push(baked(car.glass as Mesh, place.clone().multiply(car.glass.matrixWorld)));
  const centre = new Vector3();
  car.root.traverse((object) => {
    if (!(object instanceof Mesh) || object === car.body || HIDDEN.test(object.name) || (detail === 'low' && CABIN.test(object.name))) {
      return;
    }
    const matrix = place.clone().multiply(object.matrixWorld);
    if (object.name.startsWith('wheel:')) {
      centre.setFromMatrixPosition(object.matrixWorld);
      const removed = centre.z < 0 ? wheelsAt : undefined;
      if (object.name === 'wheel:rim' && (removed !== undefined || y > 1)) {
        // 拆了輪子的：碟盤在卡鉗夾著的地方。舉升機上的：靠裡面那一側。
        const [discs, inset] = removed === undefined ? [[RIM_INSIDE, ...BRAKE], 0.9] : [BRAKE, 1];
        rest.push(...hub(discs, place.clone().multiply(new Matrix4().makeTranslation(centre.x * inset, centre.y - ftToM(droop), centre.z)), detail === 'low' ? 10 : 20));
      }
      if (removed !== undefined && object.name !== 'wheel:caliper') {
        // 躺平疊起來：外側朝上。
        const left = centre.x < 0;
        const lying = new Matrix4()
          .makeTranslation(ftToM(removed.x + (left ? 0.12 : 0)), ftToM(left ? 0.4 : 1.12), ftToM(removed.z + (left ? -0.08 : 0)))
          .multiply(new Matrix4().makeRotationZ(left ? -Math.PI / 2 : Math.PI / 2))
          .multiply(new Matrix4().makeTranslation(-centre.x, -centre.y, -centre.z));
        rest.push(baked(object, lying.multiply(object.matrixWorld)));
        return;
      }
      matrix.premultiply(new Matrix4().makeTranslation(0, ftToM(-droop), 0));
    }
    rest.push(baked(object, matrix));
  });
  const body = new Mesh(car.body.geometry, car.body.material);
  body.name = `shopCars:${name}`;
  body.applyMatrix4(place);
  return { body, glassMaterial: car.glass.material as Material };
}

/** 店裡的兩台車：四個網格。 */
export function createShopCars(detail: VehicleDetail): Group {
  const [rest, glass]: [BufferGeometry[], BufferGeometry[]] = [[], []];
  const parked = [LIFTED_CAR, FLOOR_CAR].map((car) => parkCar(car, detail, rest, glass));
  const others = new Mesh(mergeGeometries(rest), createPartMaterial());
  others.name = 'shopCars:rest';
  const windows = new Mesh(mergeGeometries(glass), parked[0]?.glassMaterial);
  windows.name = 'shopCars:glass';
  windows.userData[SKIP_AMBIENT_OCCLUSION] = true;
  if (detail === 'low') {
    windows.material = new MeshStandardMaterial({ color: 0x10161a, roughness: 0.12, transparent: true, opacity: 0.9, side: DoubleSide });
  }
  const group = new Group();
  group.name = 'shopCars';
  for (const mesh of [...parked.map(({ body }) => body), others]) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  group.add(windows);
  return group;
}
