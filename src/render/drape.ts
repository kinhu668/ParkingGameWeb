// 錯層的車庫：照平地蓋好的幾何搬到分區的高度上（docs/web-c4-plan.md）。
// 整關一個坡面的關用矩陣剪切整組場景（terrainView.ts）；這裡的高度有好幾塊平面，矩陣做不到，改成逐頂點抬高。
import { BufferAttribute, BufferGeometry, InstancedMesh, Matrix4, Mesh, type Object3D } from 'three';
import type { PiecewiseSurface, Surface } from '../level/terrain';

/** 一個頂點：全部屬性接成一排，前三個是位置。 */
type Vertex = readonly number[];

/** 把凸多邊形沿 axis（0 = x、2 = z）= value 切成兩半；沒有跨過就原樣放在其中一邊。 */
function cut(polygon: readonly Vertex[], axis: 0 | 2, value: number): Vertex[][] {
  const side = (vertex: Vertex): number => (vertex[axis] ?? 0) - value;
  const halves = [-1, 1].map((sign) => {
    const kept: Vertex[] = [];
    polygon.forEach((from, index) => {
      const to = polygon[(index + 1) % polygon.length] ?? from;
      const [a, b] = [side(from) * sign, side(to) * sign];
      if (a >= 0) {
        kept.push(from);
      }
      if ((a > 0 && b < 0) || (a < 0 && b > 0)) {
        const t = a / (a - b);
        kept.push(from.map((component, k) => component + ((to[k] ?? 0) - component) * t));
      }
    });
    return kept;
  });
  // 剛好貼在切線上的那一半只剩一條邊或一個點。
  return halves.filter((half) => half.some((vertex) => Math.abs(side(vertex)) > 1e-6) && half.length >= 3);
}

/**
 * 幾何的每一點加上那裡的高度；跨過切線的三角形先切開，折角才會落在切線上。
 * @param unitM 幾何的一個單位是幾公尺
 * @returns 新的幾何（沒有索引）
 */
export function drape(geometry: BufferGeometry, surface: PiecewiseSurface, unitM = 1): BufferGeometry {
  const flat = geometry.index === null ? geometry : geometry.toNonIndexed();
  const names = ['position', ...Object.keys(flat.attributes).filter((name) => name !== 'position')];
  const attributes = names.map((name) => flat.getAttribute(name));
  const normalAt = attributes
    .slice(0, Math.max(names.indexOf('normal'), 0))
    .reduce((sum, attribute) => sum + attribute.itemSize, 0);
  const count = flat.getAttribute('position').count;
  const vertexAt = (index: number): Vertex =>
    attributes.flatMap((attribute) =>
      Array.from({ length: attribute.itemSize }, (_, component) => attribute.getComponent(index, component)),
    );

  const vertices: number[][] = [];
  for (let first = 0; first < count; first += 3) {
    let pieces: Vertex[][] = [[vertexAt(first), vertexAt(first + 1), vertexAt(first + 2)]];
    for (const x of surface.cutsX) {
      pieces = pieces.flatMap((piece) => cut(piece, 0, x / unitM));
    }
    for (const z of surface.cutsZ) {
      pieces = pieces.flatMap((piece) => cut(piece, 2, z / unitM));
    }
    for (const piece of pieces) {
      // 整片在同一塊平面裡：用重心那一點的平面算，頂點剛好在切線上也不會落到隔壁那一塊。
      const centerX = (piece.reduce((sum, vertex) => sum + (vertex[0] ?? 0), 0) / piece.length) * unitM;
      const centerZ = (piece.reduce((sum, vertex) => sum + (vertex[2] ?? 0), 0) / piece.length) * unitM;
      const height = surface.heightAt(centerX, centerZ);
      const gradient = surface.gradientAt(centerX, centerZ);
      const lifted = piece.map((vertex) => {
        const next = [...vertex];
        const [x = 0, y = 0, z = 0] = vertex;
        next[1] =
          y + (height + gradient.x * (x * unitM - centerX) + gradient.z * (z * unitM - centerZ)) / unitM;
        if (normalAt > 0) {
          const [nx = 0, ny = 0, nz = 0] = vertex.slice(normalAt, normalAt + 3);
          const [tx, tz] = [nx - gradient.x * ny, nz - gradient.z * ny];
          const length = Math.hypot(tx, ny, tz) || 1;
          next.splice(normalAt, 3, tx / length, ny / length, tz / length);
        }
        return next;
      });
      for (let index = 2; index < lifted.length; index += 1) {
        vertices.push(lifted[0] ?? [], lifted[index - 1] ?? [], lifted[index] ?? []);
      }
    }
  }

  const draped = new BufferGeometry();
  let offset = 0;
  names.forEach((name, index) => {
    const itemSize = attributes[index]?.itemSize ?? 0;
    const values = new Float32Array(vertices.length * itemSize);
    vertices.forEach((vertex, row) => {
      for (let component = 0; component < itemSize; component += 1) {
        values[row * itemSize + component] = vertex[offset + component] ?? 0;
      }
    });
    draped.setAttribute(name, new BufferAttribute(values, itemSize));
    offset += itemSize;
  });
  return draped;
}

/** root 底下的實例化網格：每一個實例整個抬到它腳下那一層的高度（只用在整個站在平地上的東西）。 */
export function liftInstances(root: Object3D, surface: Surface): void {
  const matrix = new Matrix4();
  root.traverse((object) => {
    if (!(object instanceof InstancedMesh)) {
      return;
    }
    for (let index = 0; index < object.count; index += 1) {
      object.getMatrixAt(index, matrix);
      const [x = 0, z = 0] = [matrix.elements[12], matrix.elements[14]];
      object.setMatrixAt(index, matrix.premultiply(new Matrix4().makeTranslation(0, surface.heightAt(x, z), 0)));
    }
    object.instanceMatrix.needsUpdate = true;
  });
}

/** roots 底下的網格全部折到 surface 上；幾何要是世界座標，網格自己沒有位置。 */
export function drapeMeshes(roots: readonly Object3D[], surface: PiecewiseSurface): void {
  for (const root of roots) {
    root.traverse((object) => {
      if (object instanceof Mesh) {
        object.geometry = drape(object.geometry as BufferGeometry, surface);
      }
    });
  }
}
