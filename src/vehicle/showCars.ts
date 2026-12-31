// 展示車（docs/web-japan-2-plan.md §3）：停在那裡的主角車。模型就是玩家開的那一台（hero/），
// 這裡把它的網格併成停放車輛的分區，props/parkedCars.ts 才能整批實例化：一款三個 draw call，不是四十個。
// 有車頂的車，玻璃後面的車艙照停放車輛的做法由著色器算；敞篷的車從上面看得到裡面，做好的車艙整個留著，擋風玻璃也是透明的。
import {
  BufferAttribute,
  BufferGeometry,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Vector3,
  type Group,
  type MeshLambertMaterial,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { VehicleDetail } from '../render/quality';
import { createCarMesh } from './carMesh';
import type { CarModelPart, CarModelParts } from './carModelParts';
import { plateLettering } from './hero/fittings';
import { STRIPE } from './hero/liftbackPanels';
import { GRAIN } from './hero/partMesh';
import { facedPlates } from './japanPlates';
import { PLAYER_CARS, type PlayerCarId } from './playerCars';

/** 斑馬紋的布，黑白平均起來是底色的幾成（hero/partFinish.ts 的 partZebra）。 */
const ZEBRA_GREY = 0.55;
/** 敞篷車的內裝在車門圍起來的凹處，照不到整片天空：顏色暗一些、不反光（主角車由 partFinish.ts 的車艙光算）。 */
const IN_CABIN = { shade: 0.65, roughness: 1 };
/** 篷子收起來的車。 */
const OPEN: readonly PlayerCarId[] = ['softtop', 'keiroadster'];
/** 停放車輛有自己一種畫法的零件；其他的（黑飾板、板縫、燈殼、霧燈、後視鏡的鏡面…）都照自己的材質，併進 cargo。 */
const PARTS: Readonly<Record<string, CarModelPart>> = {
  'body:glass': 'glass',
  'body:trim': 'trim',
  'body:plate': 'plate',
  'body:chrome': 'chrome',
  'body:headlight': 'headlight',
  'body:taillight': 'taillight',
  'body:reverseLight': 'reverseLight',
  'body:indicator': 'indicator',
};
/** 不畫的：透明的燈罩（燈本身就有反光）、車門上的字、車內後視鏡的鏡面；車牌的字與輪子另外做。 */
const LEFT_OUT = /^(body:(lens|lettering|plateFace)|rearViewMirror:glass|wheel:.*)$/;
const CABIN = /^(cabin:|rearViewMirror:|steeringWheel:|body:(headliner|cabinTrim)$)/;

/** 把一個網格的幾何搬到它在 origin 底下的位置：只留位置與法線。 */
function placed(mesh: Mesh, origin: Group): BufferGeometry {
  const piece = new BufferGeometry();
  piece.setAttribute('position', mesh.geometry.getAttribute('position').clone());
  piece.setAttribute('normal', mesh.geometry.getAttribute('normal').clone());
  piece.setIndex(mesh.geometry.getIndex());
  return piece.applyMatrix4(origin.matrixWorld.clone().invert().multiply(mesh.matrixWorld));
}

/**
 * 顏色與光澤（粗糙度、金屬度）寫在頂點上：輪子與車艙的零件讀自己的 finish 屬性（hero/partMesh.ts：
 * 粗糙度、金屬度、質地、照到多少環境光；質地遠看不出來，光直接乘進顏色，斑馬紋的布遠看是一片灰），其他的整塊照材質。
 */
function coloured(mesh: Mesh, origin: Group, inCabin = false): BufferGeometry {
  const piece = placed(mesh, origin);
  const { count } = piece.getAttribute('position');
  const [colors, gloss] = [new Float32Array(3 * count), new Float32Array(3 * count)];
  const own = mesh.geometry.getAttribute('color');
  const finish = mesh.geometry.getAttribute('finish');
  const { color, roughness = 1, metalness = 0 } = mesh.material as MeshLambertMaterial & Partial<MeshStandardMaterial>;
  for (let vertex = 0; vertex < count; vertex += 1) {
    if (own === undefined || finish === undefined) {
      color.toArray(colors, 3 * vertex);
      gloss.set([roughness, metalness, 0], 3 * vertex);
    } else {
      const open = finish.getW(vertex) * (finish.getZ(vertex) === GRAIN.zebra ? ZEBRA_GREY : 1) * (inCabin ? IN_CABIN.shade : 1);
      colors.set([own.getX(vertex) * open, own.getY(vertex) * open, own.getZ(vertex) * open], 3 * vertex);
      gloss.set([inCabin ? IN_CABIN.roughness : finish.getX(vertex), finish.getY(vertex), 0], 3 * vertex);
    }
  }
  return piece.setAttribute('color', new BufferAttribute(colors, 3)).setAttribute('gloss', new BufferAttribute(gloss, 3));
}

/** 沿著雙色車漆的分界線把鈑金切成兩塊：[上半, 下半]。跨過線的三角形切開，邊才是直的。 */
export function splitAtStripe(source: BufferGeometry): [BufferGeometry, BufferGeometry] {
  const [position, normal, index] = [source.getAttribute('position'), source.getAttribute('normal'), source.getIndex()];
  const halves = [0, 1].map(() => ({ positions: [] as number[], normals: [] as number[] }));
  type Corner = readonly [at: Vector3, normal: Vector3, above: number];
  const cornerAt = (vertex: number): Corner => {
    const at = new Vector3().fromBufferAttribute(position, vertex);
    return [at, new Vector3().fromBufferAttribute(normal, vertex), at.y - STRIPE.topYM - STRIPE.risePerM * at.z];
  };
  for (let first = 0; first < (index?.count ?? position.count); first += 3) {
    const corners = [0, 1, 2].map((next) => cornerAt(index?.getX(first + next) ?? first + next));
    halves.forEach(({ positions, normals }, half) => {
      const side = half === 0 ? 1 : -1;
      // 繞一圈：留下這一側的角，跨過分界的邊在線上補一點。
      const kept = corners.flatMap((corner, at): Corner[] => {
        const next = corners[(at + 1) % 3] ?? corner;
        const inside = corner[2] * side >= 0;
        const share = corner[2] / (corner[2] - next[2]);
        const crossing: Corner[] = inside === next[2] * side >= 0 ? [] : [[corner[0].clone().lerp(next[0], share), corner[1].clone().lerp(next[1], share).normalize(), 0]];
        return [...(inside ? [corner] : []), ...crossing];
      });
      for (let fan = 2; fan < kept.length; fan += 1) {
        for (const [at, facing] of [kept[0]!, kept[fan - 1]!, kept[fan]!]) {
          positions.push(at.x, at.y, at.z);
          normals.push(facing.x, facing.y, facing.z);
        }
      }
    });
  }
  const [above, below] = halves.map(({ positions, normals }) => {
    const piece = new BufferGeometry();
    piece.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
    piece.setAttribute('normal', new BufferAttribute(new Float32Array(normals), 3));
    piece.setIndex(Array.from({ length: positions.length / 3 }, (_, vertex) => vertex));
    return piece;
  });
  return [above!, below!];
}

/** 一款展示車。大燈關著；右駕、掛日本車牌（只出現在日本的關）。 */
export function createShowCarParts(id: PlayerCarId, detail: VehicleDetail): CarModelParts {
  const car = PLAYER_CARS[id];
  const { root, frontWheelPivots } = createCarMesh(id, detail, { paint: car.paints[0], lampsOn: false, japan: '' });
  root.updateMatrixWorld(true);
  const pieces = new Map<CarModelPart, BufferGeometry[]>();
  const keep = (part: CarModelPart, piece: BufferGeometry): void => {
    pieces.set(part, [...(pieces.get(part) ?? []), piece]);
  };
  root.traverse((mesh) => {
    if (!(mesh instanceof Mesh)) {
      return;
    }
    const { name } = mesh;
    if (LEFT_OUT.test(name) || (CABIN.test(name) && !OPEN.includes(id))) {
      return;
    }
    const own = PARTS[name] ?? 'cargo';
    const part = mesh.material instanceof MeshPhysicalMaterial ? 'paint' : CABIN.test(name) ? 'upholstery' : own === 'glass' && OPEN.includes(id) ? 'windscreen' : own;
    const piece = part === 'cargo' || part === 'upholstery' ? coloured(mesh, root, part === 'upholstery') : placed(mesh, root);
    if (id === 'liftback' && name === 'body:paint') {
      const [above, below] = splitAtStripe(piece);
      keep('accent', below);
      keep(part, above);
    } else {
      keep(part, piece);
    }
  });
  const [, right] = frontWheelPivots;
  const wheel = (name: string): Mesh => right.getObjectByName(`wheel:${name}`) as Mesh;
  const plateFaces = facedPlates(placed(root.getObjectByName('body:plateFace') as Mesh, root));
  return {
    body: new Map([...pieces].map(([part, list]) => [part, mergeGeometries(list)])),
    wheel: {
      radiusM: car.tireRadiusM,
      widthM: car.tireWidthM,
      rimRadiusM: car.rimRadiusM,
      tire: placed(wheel('tire'), right),
      rim: mergeGeometries([coloured(wheel('rim'), right), coloured(wheel('caliper'), right)]),
      centers: [
        [car.trackM / 2, car.tireRadiusM, -car.frontAxleM],
        [car.trackM / 2, car.tireRadiusM, car.rearAxleM],
      ],
    },
    plateText: (text) => plateLettering(plateFaces, text),
    plateFaces,
  };
}
