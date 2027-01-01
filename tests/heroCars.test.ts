// 玩家的跑車（src/vehicle/hero/）：外框照車款表、幾何乾淨、面數在預算內。不開 WebGL。碰撞外形在 playerHitbox.test.ts。
import { Box3, Mesh, Vector3, type BufferGeometry, type Object3D } from 'three';
import { describe, expect, test } from 'vitest';
import { createCarMesh } from '../src/vehicle/carMesh';
import { PLAYER_CARS, PLAYER_CAR_IDS } from '../src/vehicle/playerCars';
import { VEHICLE_CONFIG_SI } from '../src/vehicle/vehicleConfig';

const IDS = PLAYER_CAR_IDS.filter((id) => id !== 'sedan');
const DETAILS = ['high', 'low'] as const;
/** 每台車高、低兩種細分；跳燈會升起來的那兩台再加開大燈的樣子。 */
const CASES = [
  ...IDS.flatMap((id) => DETAILS.map((detail) => [id, detail, false] as const)),
  ...(['liftback', 'rotary'] as const).flatMap((id) => DETAILS.map((detail) => [id, detail, true] as const)),
];
/** 整台車（含輪子與車艙）的三角形上限。 */
const MAX_TRIANGLES = { high: 165_000, low: 25_000 } as const;
/** 每台車都有的零件；車身的一種材質一個網格。 */
const PARTS = [
  'body:paint',
  'body:glass',
  'body:trim',
  'body:dark',
  'body:headlight',
  'body:taillight',
  'body:reverseLight',
  'body:indicator',
  'body:plate',
  'body:headliner',
];

/** 三角形上取的點：三個角、三邊的中點、正中間。 */
const SPOTS = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [0.5, 0.5, 0], [0, 0.5, 0.5], [0.5, 0, 0.5], [1 / 3, 1 / 3, 1 / 3]] as const;
/** 胎肩的圓角，公尺。 */
const TIRE_SHOULDER_M = 0.02;

interface Piece {
  readonly mesh: Mesh;
  readonly mirror: boolean;
}

/** 底下所有的網格（世界矩陣已更新），標出是不是後視鏡的。 */
function piecesOf(root: Object3D): Piece[] {
  const pieces: Piece[] = [];
  root.updateMatrixWorld(true);
  const walk = (object: Object3D, inMirror: boolean): void => {
    const mirror = inMirror || object.name === 'doorMirror';
    if (object instanceof Mesh) {
      pieces.push({ mesh: object, mirror });
    }
    object.children.forEach((child) => walk(child, mirror));
  };
  walk(root, false);
  return pieces;
}

/** 三角形的正面和頂點的法線相反（從外面看是破洞）的面積，平方公尺。 */
function turnedArea(geometry: BufferGeometry): number {
  const position = geometry.getAttribute('position');
  const normal = geometry.getAttribute('normal');
  const index = geometry.getIndex()?.array ?? [];
  const corners = [new Vector3(), new Vector3(), new Vector3()] as const;
  const sum = new Vector3();
  let area = 0;
  for (let i = 0; i < index.length; i += 3) {
    sum.set(0, 0, 0);
    corners.forEach((corner, k) => {
      const at = index[i + k] ?? 0;
      corner.fromBufferAttribute(position, at);
      sum.x += normal.getX(at);
      sum.y += normal.getY(at);
      sum.z += normal.getZ(at);
    });
    const [a, b, c] = corners;
    const face = b.sub(a).cross(c.sub(a));
    if (face.dot(sum) < 0) {
      area += face.length() / 2;
    }
  }
  return area;
}

describe.each(CASES)('玩家的跑車 %s（%s，開大燈：%s）', (id, detail, lampsOn) => {
  const car = PLAYER_CARS[id];
  const look = { paint: car.paints[0], lampsOn };
  const mesh = createCarMesh(id, detail, look);
  const pieces = piecesOf(mesh.root);

  test('外框（含後視鏡與輪胎）就是車款表的長寬高', () => {
    const box = new Box3().setFromObject(mesh.root, true);
    const halfWidth = car.widthM / 2;
    const halfLength = car.lengthM / 2;
    for (const [value, wanted] of [
      [box.min.x, -halfWidth],
      [box.max.x, halfWidth],
      [box.min.y, 0],
      [box.max.y, car.heightM],
      [box.min.z, -halfLength],
      [box.max.z, halfLength],
    ] as const) {
      expect(Math.abs(value - wanted)).toBeLessThan(0.001);
    }
  });

  test('位置是有限的數字、法線是單位長、索引在範圍內，三角形的正面朝著法線', () => {
    for (const { mesh: piece } of pieces) {
      const geometry = piece.geometry as BufferGeometry;
      const position = geometry.getAttribute('position');
      const normal = geometry.getAttribute('normal');
      const index = Array.from(geometry.getIndex()?.array ?? []);
      expect(Array.from(position.array).every(Number.isFinite), piece.name).toBe(true);
      expect(index.length, piece.name).toBeGreaterThan(0);
      expect(index.every((at) => at < position.count), piece.name).toBe(true);
      let worst = 0;
      for (let i = 0; i < normal.count; i += 1) {
        const length = Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i));
        worst = Math.max(worst, Math.abs(length - 1));
      }
      expect(worst, piece.name).toBeLessThan(1e-3);
      expect(turnedArea(geometry), piece.name).toBeLessThan(1e-4);
    }
  });

  test('三角形在預算內', () => {
    const triangles = pieces.reduce(
      (sum, { mesh: piece }) => sum + ((piece.geometry as BufferGeometry).getIndex()?.count ?? 0) / 3,
      0,
    );
    expect(triangles).toBeLessThanOrEqual(MAX_TRIANGLES[detail]);
  });

  test('輪子在車款表的軸距與輪距上，前輪的樞軸會轉向', () => {
    const half = car.trackM / 2;
    const wanted = [
      [-half, -car.frontAxleM],
      [half, -car.frontAxleM],
      [-half, car.rearAxleM],
      [half, car.rearAxleM],
    ] as const;
    expect(mesh.wheelSpinners).toHaveLength(4);
    mesh.wheelSpinners.forEach((spinner, i) => {
      const at = spinner.getWorldPosition(new Vector3());
      expect(at.x).toBeCloseTo(wanted[i]?.[0] ?? NaN, 6);
      expect(at.y).toBeCloseTo(car.tireRadiusM, 6);
      expect(at.z).toBeCloseTo(wanted[i]?.[1] ?? NaN, 6);
    });
    expect(mesh.wheelRadiusM).toBe(car.tireRadiusM);
    expect(mesh.wheelSpinners[0]?.parent).toBe(mesh.frontWheelPivots[0]);
    expect(mesh.wheelSpinners[1]?.parent).toBe(mesh.frontWheelPivots[1]);
  });

  test('方向盤打到底，前輪胎不會穿過車身', () => {
    const [radius, half] = [car.tireRadiusM, car.tireWidthM / 2];
    const corners = [new Vector3(), new Vector3(), new Vector3()] as const;
    const spot = new Vector3();
    const cut = new Set<string>();
    for (const pivot of mesh.frontWheelPivots) {
      pivot.rotation.y = -VEHICLE_CONFIG_SI.maxSteerRad;
      pivot.updateWorldMatrix(true, false);
      const toWheel = pivot.matrixWorld.clone().invert();
      for (const { mesh: piece } of pieces.filter(({ mesh: { name } }) => name.startsWith('body:'))) {
        const position = (piece.geometry as BufferGeometry).getAttribute('position');
        const index = (piece.geometry as BufferGeometry).getIndex()?.array ?? [];
        for (let first = 0; first < index.length; first += 3) {
          corners.forEach((corner, k) => corner.fromBufferAttribute(position, index[first + k] ?? 0).applyMatrix4(piece.matrixWorld).applyMatrix4(toWheel));
          for (const [a, b, c] of SPOTS) {
            spot.set(0, 0, 0).addScaledVector(corners[0], a).addScaledVector(corners[1], b).addScaledVector(corners[2], c);
            const [aside, out] = [Math.abs(spot.x), Math.hypot(spot.y, spot.z)];
            const round = Math.max(0, aside - (half - TIRE_SHOULDER_M));
            if (aside < half && out < radius - TIRE_SHOULDER_M + Math.sqrt(TIRE_SHOULDER_M ** 2 - round ** 2)) {
              cut.add(piece.name);
            }
          }
        }
      }
      pivot.rotation.y = 0;
      pivot.updateWorldMatrix(false, true);
    }
    expect([...cut]).toEqual([]);
  });

  test('零件齊全：一種材質一個網格、兩支後視鏡，車殼與玻璃是對的那兩個', () => {
    const lit = piecesOf(createCarMesh(id, detail, { paint: car.paints[0], lampsOn: true }).root);
    const names = lit.map(({ mesh: piece }) => piece.name).filter((name) => name.startsWith('body:'));
    expect(new Set(names).size).toBe(names.length);
    expect(names).toEqual(expect.arrayContaining(PARTS));
    expect(mesh.body.name).toBe('body:paint');
    expect(mesh.glass.name).toBe('body:glass');
    expect(mesh.root.getObjectsByProperty('name', 'doorMirror')).toHaveLength(2);
    expect(mesh.root.getObjectsByProperty('name', 'doorMirror:frame')).toHaveLength(2);
  });

  test('同樣的參數做兩次，每個頂點都一樣', () => {
    const again = piecesOf(createCarMesh(id, detail, look).root);
    expect(again.map(({ mesh: piece }) => piece.name)).toEqual(pieces.map(({ mesh: piece }) => piece.name));
    again.forEach(({ mesh: piece }, i) => {
      const own = (pieces[i]?.mesh.geometry as BufferGeometry).getAttribute('position').array;
      const other = (piece.geometry as BufferGeometry).getAttribute('position').array;
      expect(other.length).toBe(own.length);
      expect(other.every((value, k) => value === own[k])).toBe(true);
    });
  });
});

test.each(['softtop', 'hothatch', 'turbosedan', 'boxersedan', 'keiroadster', 'rotary'] as const)('%s：右駕的前雨刷是左駕的鏡射', (id) => {
  const paint = PLAYER_CARS[id].paints[0];
  /** 黑飾條的每一個頂點（0.1 mm），x 乘上 side。 */
  const points = (japan: string | undefined, side: 1 | -1): Set<string> => {
    const trim = createCarMesh(id, 'low', { paint, lampsOn: false, japan }).root.getObjectByName('body:trim') as Mesh;
    const at = trim.geometry.getAttribute('position');
    return new Set(Array.from({ length: at.count }, (_, index) => [side * at.getX(index), at.getY(index), at.getZ(index)].map((value) => Math.round(value * 1e4)).join()));
  };
  const onlyIn = (some: Set<string>, others: Set<string>): string[] => [...some].filter((point) => !others.has(point));
  // 右駕才有的點鏡射過去，全部是左駕才有的（左駕的還多了加州車牌的字）。
  const right = onlyIn(points('東都', -1), points(undefined, -1));
  expect(right.length).toBeGreaterThan(30);
  expect(onlyIn(points(undefined, 1), points('東都', 1))).toEqual(expect.arrayContaining(right));
});

describe.each(IDS)('玩家的跑車 %s 的外觀', (id) => {
  test('車款表的每一種漆色都做得出來，而且不一樣', () => {
    const { paints } = PLAYER_CARS[id];
    const colors = paints.map((paint) => createCarMesh(id, 'low', { paint, lampsOn: false }).paint.color);
    expect(new Set(colors).size).toBe(paints.length);
  });

  test('日本的車是右駕：方向盤在右邊，外框和左駕的一樣', () => {
    const paint = PLAYER_CARS[id].paints[0];
    const [left, right] = [undefined, '東都'].map((japan) => {
      const { root, steeringWheel } = createCarMesh(id, 'low', { paint, lampsOn: false, japan });
      const box = new Box3().setFromObject(root, true);
      return { wheelX: steeringWheel.getWorldPosition(new Vector3()).x, corners: [...box.min, ...box.max] };
    });
    expect(left?.wheelX).toBeCloseTo(PLAYER_CARS[id].eyeM[0], 6);
    expect(right?.wheelX).toBeCloseTo(-PLAYER_CARS[id].eyeM[0], 6);
    // 日本車牌的貼面比牌子高 1 mm。
    right?.corners.forEach((corner, at) => expect(corner).toBeCloseTo(left?.corners[at] ?? NaN, 2));
  });

  test('白天尾燈幾乎不亮，開大燈的天氣才亮', () => {
    const paint = PLAYER_CARS[id].paints[0];
    const [day, night] = [false, true].map((lampsOn) => createCarMesh(id, 'low', { paint, lampsOn }));
    expect(day?.tailGlow).toBeLessThan(0.1);
    expect(night?.tailGlow).toBeGreaterThan(0.5);
    for (const car of [day, night]) {
      expect(car?.taillightMaterial.emissiveIntensity).toBe(car?.tailGlow);
      expect(car?.reverseLightMaterial.emissiveIntensity).toBe(0);
    }
  });
});
