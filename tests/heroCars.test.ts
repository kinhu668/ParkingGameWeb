// 玩家的跑車（src/vehicle/hero/）：外框照車款表、車身裝得進碰撞外形、幾何乾淨、面數在預算內。不開 WebGL。
import { Box3, Mesh, Vector3, type BufferGeometry, type Object3D } from 'three';
import { describe, expect, test } from 'vitest';
import { ftToM } from '../src/core/units';
import { createCarMesh } from '../src/vehicle/carMesh';
import { PLAYER_CARS, PLAYER_CAR_IDS, type PlayerCar } from '../src/vehicle/playerCars';

const IDS = PLAYER_CAR_IDS.filter((id) => id !== 'sedan');
const DETAILS = ['high', 'low'] as const;
/** 每台車高、低兩種細分；跳燈會升起來的那台再加開大燈的樣子。 */
const CASES = [
  ...IDS.flatMap((id) => DETAILS.map((detail) => [id, detail, false] as const)),
  ...DETAILS.map((detail) => ['liftback', detail, true] as const),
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

/** 一個網格每個頂點在車身座標的位置。 */
function verticesOf({ mesh }: Piece): Vector3[] {
  const position = (mesh.geometry as BufferGeometry).getAttribute('position');
  return Array.from({ length: position.count }, (_, i) =>
    new Vector3().fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld),
  );
}

/** 超出圓角矩形（碰撞外形，或同一個長寬、別的圓角半徑）多少公尺；負的是在裡面。 */
function outsideM({ x, z }: Vector3, car: PlayerCar, radius = car.cornerRadiusM): number {
  const across = Math.abs(x) - (car.bodyWidthM / 2 - radius);
  const along = Math.abs(z) - (car.lengthM / 2 - radius);
  return Math.min(Math.max(across, along), 0) + Math.hypot(Math.max(across, 0), Math.max(along, 0)) - radius;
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

  test('後視鏡以外都在碰撞外形裡；碰撞外形沒有比車身寬超過 1 cm，圓角再大 0.2 ft 就包不住車角', () => {
    let worst = -Infinity;
    let rounder = -Infinity;
    let widest = 0;
    for (const piece of pieces.filter(({ mirror }) => !mirror)) {
      for (const at of verticesOf(piece)) {
        worst = Math.max(worst, outsideM(at, car));
        rounder = Math.max(rounder, outsideM(at, car, car.cornerRadiusM + ftToM(0.2)));
        widest = Math.max(widest, Math.abs(at.x));
      }
    }
    expect(worst).toBeLessThan(1e-4);
    expect(rounder).toBeGreaterThan(1e-4);
    expect(car.bodyWidthM - 2 * widest).toBeLessThan(0.01);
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

describe.each(IDS)('玩家的跑車 %s 的外觀', (id) => {
  test('車款表的每一種漆色都做得出來，而且不一樣', () => {
    const { paints } = PLAYER_CARS[id];
    const colors = paints.map((paint) => createCarMesh(id, 'low', { paint, lampsOn: false }).paint.color);
    expect(new Set(colors).size).toBe(paints.length);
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
