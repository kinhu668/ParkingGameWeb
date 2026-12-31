// 跑車的輪子與車艙：很多種東西（烤漆鋁圈、螺帽、碟盤；塑膠、布、皮、地毯）併成一個網格，只花一個 draw call。
// 顏色寫在頂點顏色；粗糙度、金屬度、質地、「照到多少環境光」寫在 finish 屬性，由 partFinish.ts 的材質讀。
import { BufferAttribute, BufferGeometry, Color, Matrix3, Matrix4, Mesh, Vector3, type Material } from 'three';
import type { Point3 } from '../facetBuilder';

/** 表面的細紋（partFinish.ts 照這個數字畫）。 */
export const GRAIN = { smooth: 0, plastic: 1, cloth: 2, leather: 3, carpet: 4, brushed: 5, slotted: 6, zebra: 7 } as const;

/** 一種表面。 */
export interface Look {
  readonly color: Color;
  readonly rough: number;
  readonly metal: number;
  readonly grain: number;
}

export function look(color: number, rough: number, metal = 0, grain: number = GRAIN.smooth): Look {
  return { color: new Color(color), rough, metal, grain };
}

/** 旋轉面的一圈：沿軸（本地 X）的位置、半徑、表面、照到多少光。位置相同的連續兩圈是摺線。 */
export type Ring = readonly [axial: number, radius: number, look: Look, open?: number];

/** 繞一圈的角度（弧度），平均分成 count 段。 */
export function turn(count: number, from = 0): number[] {
  return Array.from({ length: count }, (_, index) => from + (2 * Math.PI * index) / count);
}

/** 通過這些點的平滑曲線（t 由小到大，範圍外取端點）；點與點之間不會衝過頭。 */
export function curve(...points: readonly (readonly [t: number, value: number])[]): (t: number) => number {
  const slope = (a: readonly [number, number], b: readonly [number, number]): number => (b[1] - a[1]) / (b[0] - a[0]);
  const tangents = points.map((point, index) => {
    const before = points[index - 1];
    const after = points[index + 1];
    if (before === undefined || after === undefined) {
      return 0;
    }
    const [s, t] = [slope(before, point), slope(point, after)];
    // 轉折的地方切線放平；同方向時取調和平均。
    return s * t <= 0 ? 0 : (2 * s * t) / (s + t);
  });
  return (t) => {
    const next = points.findIndex(([at]) => at > t);
    const a = points[next < 0 ? points.length - 1 : Math.max(next - 1, 0)] ?? [0, 0];
    const b = points[next] ?? a;
    if (next <= 0) {
      return next < 0 ? a[1] : b[1];
    }
    const width = b[0] - a[0];
    const s = (t - a[0]) / width;
    const [ta, tb] = [tangents[next - 1] ?? 0, tangents[next] ?? 0];
    return (
      a[1] * (1 + 2 * s) * (1 - s) ** 2 +
      b[1] * s * s * (3 - 2 * s) +
      width * s * (1 - s) * (ta * (1 - s) - tb * s)
    );
  };
}

export class PartMesh {
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly colors: number[] = [];
  private readonly finish: number[] = [];
  private readonly indices: number[] = [];

  /** 加一個頂點，回傳它的編號。open 是這一點照到多少環境光（1 = 全部）：凹處、底下比較暗。 */
  vertex(at: Point3, normal: Point3, { color, rough, metal, grain }: Look, open = 1): number {
    this.positions.push(at[0], at[1], at[2]);
    this.normals.push(normal[0], normal[1], normal[2]);
    this.colors.push(color.r, color.g, color.b);
    this.finish.push(rough, metal, grain, open);
    return this.positions.length / 3 - 1;
  }

  /** 三個頂點，正面看是逆時針。 */
  triangle(a: number, b: number, c: number): void {
    this.indices.push(a, b, c);
  }

  /** 四個頂點的一格：正對著它看，b 在 a 的右邊、c 在 a 的上面、d 是對角。 */
  quad(a: number, b: number, c: number, d: number): void {
    this.indices.push(a, b, c, b, d, c);
  }

  /**
   * 繞本地 X 軸的旋轉面。朝外的一側在前進方向的左手邊：往 +X 走的那一段背對軸心，往軸心走的那一段朝 +X。
   * @param angles 每一段的角度（遞增，頭尾相接）
   */
  revolve(rings: readonly Ring[], angles: readonly number[]): this {
    const base = this.positions.length / 3;
    const sides = rings.map(([x, r], index) => {
      const next = rings[index + 1] ?? [x, r];
      const length = Math.hypot(next[0] - x, next[1] - r);
      return length < 1e-6 ? undefined : ([(r - next[1]) / length, (next[0] - x) / length] as const);
    });
    for (const angle of angles) {
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
      rings.forEach(([x, r, surface, open], index) => {
        const before = sides[index - 1] ?? sides[index] ?? [1, 0];
        const after = sides[index] ?? before;
        const [nx, nr] = [before[0] + after[0], before[1] + after[1]];
        const scale = 1 / Math.max(Math.hypot(nx, nr), 1e-6);
        this.vertex([x, r * cos, r * sin], [nx * scale, nr * scale * cos, nr * scale * sin], surface, open);
      });
    }
    const count = rings.length;
    for (let segment = 0; segment < angles.length; segment += 1) {
      const here = base + segment * count;
      const there = base + ((segment + 1) % angles.length) * count;
      for (let ring = 0; ring + 1 < count; ring += 1) {
        if (sides[ring] !== undefined) {
          this.quad(here + ring, there + ring, here + ring + 1, there + ring + 1);
        }
      }
    }
    return this;
  }

  /**
   * 一片曲面：rows[i][j]，每一列點數相同；法線由相鄰的面平均，位置重複的兩列（或兩行）是摺線。
   * @param surface 一種表面，或照第幾行給（同一片上的不同布料）
   * @param outward 大致朝哪裡；不給 = 背對整片的中心（管子、封閉的形狀）
   * @param closed 每一列的頭尾相接
   */
  grid(
    rows: readonly (readonly Point3[])[],
    surface: Look | ((column: number) => Look),
    { outward, closed = false, open = 1 }: { readonly outward?: Point3; readonly closed?: boolean; readonly open?: number | ((row: number, column: number) => number) } = {},
  ): this {
    const columns = rows[0]?.length ?? 0;
    const points = rows.flat();
    const normals = new Float64Array(points.length * 3);
    const middle: [number, number, number] = [0, 0, 0];
    for (const [x, y, z] of points) {
      middle[0] += x / points.length;
      middle[1] += y / points.length;
      middle[2] += z / points.length;
    }
    const cells: (readonly [number, number, number, number])[] = [];
    let facing = 0;
    for (let row = 0; row + 1 < rows.length; row += 1) {
      for (let column = 0; column + (closed ? 0 : 1) < columns; column += 1) {
        const a = row * columns + column;
        const b = row * columns + ((column + 1) % columns);
        const cell = [a, b, a + columns, b + columns] as const;
        const [pa, pb, pc, pd] = [points[cell[0]], points[cell[1]], points[cell[2]], points[cell[3]]];
        if (pa === undefined || pb === undefined || pc === undefined || pd === undefined) {
          continue;
        }
        // 兩條對角線的外積：這一格的面積與朝向。
        const [ux, uy, uz] = [pd[0] - pa[0], pd[1] - pa[1], pd[2] - pa[2]];
        const [vx, vy, vz] = [pc[0] - pb[0], pc[1] - pb[1], pc[2] - pb[2]];
        const normal = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx] as const;
        if (Math.hypot(...normal) < 1e-12) {
          continue;
        }
        cells.push(cell);
        for (const vertex of cell) {
          for (const axis of [0, 1, 2] as const) {
            normals[vertex * 3 + axis] = (normals[vertex * 3 + axis] ?? 0) + normal[axis];
          }
        }
        const toward = outward ?? [pa[0] - middle[0], pa[1] - middle[1], pa[2] - middle[2]];
        facing += normal[0] * toward[0] + normal[1] * toward[1] + normal[2] * toward[2];
      }
    }
    const sign = facing < 0 ? -1 : 1;
    const base = this.positions.length / 3;
    points.forEach((point, index) => {
      const [x, y, z] = [normals[index * 3] ?? 0, normals[index * 3 + 1] ?? 0, normals[index * 3 + 2] ?? 0];
      const length = Math.hypot(x, y, z);
      const scale = sign / Math.max(length, 1e-20);
      const normal: Point3 = length < 1e-12 ? [0, 1, 0] : [x * scale, y * scale, z * scale];
      const column = index % columns;
      const share = typeof open === 'number' ? open : open(Math.floor(index / columns), column);
      this.vertex(point, normal, typeof surface === 'function' ? surface(column) : surface, share);
    });
    for (const [a, b, c, d] of cells) {
      if (sign > 0) {
        this.quad(base + a, base + b, base + c, base + d);
      } else {
        this.quad(base + b, base + a, base + d, base + c);
      }
    }
    return this;
  }

  /** 把另一個網格擺進來（matrix 可以是鏡射，正反面會跟著翻對）。 */
  append(part: PartMesh, matrix: Matrix4 = new Matrix4()): this {
    const base = this.positions.length / 3;
    const mirrored = matrix.determinant() < 0;
    const turned = new Matrix3().getNormalMatrix(matrix);
    const vector = new Vector3();
    for (let index = 0; index < part.positions.length; index += 3) {
      vector.fromArray(part.positions, index).applyMatrix4(matrix);
      this.positions.push(vector.x, vector.y, vector.z);
      vector.fromArray(part.normals, index).applyMatrix3(turned).normalize();
      this.normals.push(vector.x, vector.y, vector.z);
    }
    for (const value of part.colors) {
      this.colors.push(value);
    }
    for (const value of part.finish) {
      this.finish.push(value);
    }
    part.indices.forEach((vertex, index) => {
      // 鏡射之後每個三角形的第 2、3 點對調，正面才還是正面。
      const swapped = mirrored && index % 3 > 0 ? part.indices[index % 3 === 1 ? index + 1 : index - 1] : vertex;
      this.indices.push(base + (swapped ?? 0));
    });
    return this;
  }

  /** 每個頂點照到的光再乘上 share（位置與法線的函數）。 */
  shade(share: (x: number, y: number, z: number, nx: number, ny: number, nz: number) => number): this {
    const { positions, normals, finish } = this;
    for (let at = 0; at < positions.length; at += 3) {
      const light = share(positions[at] ?? 0, positions[at + 1] ?? 0, positions[at + 2] ?? 0, normals[at] ?? 0, normals[at + 1] ?? 0, normals[at + 2] ?? 0);
      const open = (at / 3) * 4 + 3;
      finish[open] = (finish[open] ?? 0) * light;
    }
    return this;
  }

  build(): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(this.positions), 3));
    geometry.setAttribute('normal', new BufferAttribute(new Float32Array(this.normals), 3));
    geometry.setAttribute('color', new BufferAttribute(new Float32Array(this.colors), 3));
    geometry.setAttribute('finish', new BufferAttribute(new Float32Array(this.finish), 4));
    geometry.setIndex(this.indices);
    return geometry;
  }
}

/** 會投影、也接得到影子的網格。 */
export function shadowMesh(name: string, geometry: BufferGeometry, material: Material): Mesh {
  const mesh = new Mesh(geometry, material);
  mesh.name = name;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}
