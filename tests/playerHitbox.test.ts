// 玩家車的碰撞外形是量模型得來的：這裡重量一次，外形要包住車身（不含後視鏡），又不能比看得到的大。
import { Mesh, Vector3, type Object3D } from 'three';
import { describe, expect, test } from 'vitest';
import type { Outline } from '../src/core/outline';
import { mToFt } from '../src/core/units';
import { CURB_HEIGHT_FT } from '../src/sites/curbPath';
import { createCarMesh } from '../src/vehicle/carMesh';
import { PLAYER_CARS, PLAYER_CAR_IDS, type PlayerCarId } from '../src/vehicle/playerCars';

interface Vertex {
  readonly right: number;
  readonly ahead: number;
  readonly up: number;
  readonly mirror: boolean;
}

/** 模型每一個頂點（英尺；車在原點、車頭朝 −Z），標出是不是後視鏡的。 */
function verticesOf(root: Object3D): Vertex[] {
  root.updateMatrixWorld(true);
  const vertices: Vertex[] = [];
  const at = new Vector3();
  const walk = (object: Object3D, inMirror: boolean): void => {
    const mirror = inMirror || object.name === 'doorMirror';
    if (object instanceof Mesh) {
      const position = object.geometry.getAttribute('position');
      for (let index = 0; index < position.count; index += 1) {
        at.fromBufferAttribute(position, index).applyMatrix4(object.matrixWorld);
        vertices.push({ right: mToFt(at.x), ahead: -mToFt(at.z), up: mToFt(at.y), mirror });
      }
    }
    object.children.forEach((child) => walk(child, mirror));
  };
  walk(root, false);
  return vertices;
}

/** 從中心往每個方向（每 5°）最遠到哪裡：兩個凸的外形，每個方向都一樣遠就是同一個。 */
function reaches(points: Iterable<readonly [right: number, ahead: number]>): number[] {
  const directions = Array.from({ length: 72 }, (_, step) => (step * Math.PI) / 36).map((angle) => [Math.sin(angle), Math.cos(angle)] as const);
  const far = directions.map(() => -Infinity);
  for (const [right, ahead] of points) {
    directions.forEach(([x, z], index) => {
      far[index] = Math.max(far[index] ?? 0, right * x + ahead * z);
    });
  }
  return far;
}

/** 跳燈升起來的時候也要在外形裡面。 */
const POP_UPS: ReadonlySet<PlayerCarId> = new Set(['liftback', 'rotary']);

const outlineFt = (outline: Outline): (readonly [number, number])[] => outline.map(([right, ahead]) => [mToFt(right), mToFt(ahead)] as const);

const CASES = PLAYER_CAR_IDS.flatMap((id) => (['low', 'high'] as const).map((detail) => [id, detail] as const));

describe.each(CASES)('%s（%s）', (id, detail) => {
  const car = PLAYER_CARS[id];
  const vertices = verticesOf(createCarMesh(id, detail, { paint: car.paints[0], lampsOn: POP_UPS.has(id) }).root);

  test('碰撞外形包住車身（差不到 0.02 ft），每個方向最多多出 0.11 ft', () => {
    const body = reaches(vertices.filter(({ mirror }) => !mirror).map(({ right, ahead }) => [right, ahead] as const));
    const outline = reaches(outlineFt(car.bodyM));
    outline.forEach((far, index) => {
      expect(far - (body[index] ?? 0)).toBeGreaterThan(-0.02);
      expect(far - (body[index] ?? 0)).toBeLessThan(0.11);
    });
  });

  test('碰撞外形是凸的，從上面看順時針', () => {
    const { bodyM } = car;
    bodyM.forEach(([right, ahead], index) => {
      const [nextRight, nextAhead] = bodyM[(index + 1) % bodyM.length] ?? [0, 0];
      const [afterRight, afterAhead] = bodyM[(index + 2) % bodyM.length] ?? [0, 0];
      expect((nextRight - right) * (afterAhead - nextAhead) - (nextAhead - ahead) * (afterRight - nextRight)).toBeLessThan(1e-9);
    });
  });

  test('輪胎：左右包住模型貼著地的那一塊，前後到輪胎在路緣高度的那一圈', () => {
    const contact = vertices.filter(({ up }) => up < 0.02);
    const radiusFt = mToFt(car.tireRadiusM);
    const reachFt = Math.sqrt(radiusFt ** 2 - (radiusFt - CURB_HEIGHT_FT) ** 2);
    expect(car.tiresM).toHaveLength(4);
    for (const tire of car.tiresM) {
      const corners = outlineFt(tire);
      const [left, right] = [Math.min(...corners.map(([u]) => u)), Math.max(...corners.map(([u]) => u))];
      const [rear, front] = [Math.min(...corners.map(([, w]) => w)), Math.max(...corners.map(([, w]) => w))];
      const axle = (rear + front) / 2;
      expect(front - rear).toBeCloseTo(2 * reachFt, 9);
      const own = contact.filter((vertex) => vertex.right * left > 0 && Math.abs(vertex.ahead - axle) < 1);
      // 胎肩是圓的：貼地的那一塊每邊窄一點，不會更寬。
      for (const narrower of [Math.min(...own.map((vertex) => vertex.right)) - left, right - Math.max(...own.map((vertex) => vertex.right))]) {
        expect(narrower).toBeGreaterThan(-0.01);
        expect(narrower).toBeLessThan(0.12);
      }
    }
  });

  // 輕型敞篷車矮很多：後視鏡的底離地 2.43 ft。
  const lowestFt = id === 'keiroadster' ? 2.4 : 2.5;
  test(`後視鏡不算碰撞面：都突出在車身外面，離地 ${lowestFt} ft 以上（比路緣、輪擋、三角錐的座都高）`, () => {
    const mirrors = vertices.filter(({ mirror }) => mirror);
    expect(Math.max(...mirrors.map(({ right }) => right))).toBeGreaterThan(mToFt(car.bodyWidthM) / 2);
    expect(Math.min(...mirrors.map(({ up }) => up))).toBeGreaterThan(lowestFt);
  });
});
