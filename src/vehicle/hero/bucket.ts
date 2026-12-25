// 收集三角形的桶子：一種材質一個，最後各合成一個 BufferGeometry。
import { BufferAttribute, BufferGeometry, Matrix3, Vector3, type Matrix4 } from 'three';

export type Point = readonly [number, number, number];

/** 桶子做到一半的位置。 */
interface Mark {
  readonly vertices: number;
  readonly corners: number;
}

export class Bucket {
  private position = new Float32Array(3 * 2048);
  private normal = new Float32Array(3 * 2048);
  private index = new Uint32Array(3 * 2048);
  private vertices = 0;
  private corners = 0;

  /** 位置與法線（多長都可以，存成單位長）。 */
  vertex(x: number, y: number, z: number, nx: number, ny: number, nz: number): number {
    const at = 3 * this.vertices;
    if (at === this.position.length) {
      this.position = doubled(this.position);
      this.normal = doubled(this.normal);
    }
    this.position[at] = x;
    this.position[at + 1] = y;
    this.position[at + 2] = z;
    const long = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
    this.normal[at] = nx / long;
    this.normal[at + 1] = ny / long;
    this.normal[at + 2] = nz / long;
    this.vertices += 1;
    return this.vertices - 1;
  }

  /** 同一個位置再放一個頂點，換一個法線（平的封口）。 */
  copy(from: number, normal: readonly [number, number, number]): number {
    const at = 3 * from;
    return this.vertex(
      this.position[at]!,
      this.position[at + 1]!,
      this.position[at + 2]!,
      ...normal,
    );
  }

  triangle(a: number, b: number, c: number): void {
    if (this.corners === this.index.length) {
      const more = new Uint32Array(2 * this.index.length);
      more.set(this.index);
      this.index = more;
    }
    this.index[this.corners] = a;
    this.index[this.corners + 1] = b;
    this.index[this.corners + 2] = c;
    this.corners += 3;
  }

  /** 四個角逆時針。 */
  quad(a: number, b: number, c: number, d: number): void {
    this.triangle(a, b, c);
    this.triangle(a, c, d);
  }

  /** 平的四邊形（逆時針）：自己的四個頂點，法線是面的法線。 */
  flat(a: Point, b: Point, c: Point, d: Point): void {
    const nx = (c[1] - a[1]) * (d[2] - b[2]) - (c[2] - a[2]) * (d[1] - b[1]);
    const ny = (c[2] - a[2]) * (d[0] - b[0]) - (c[0] - a[0]) * (d[2] - b[2]);
    const nz = (c[0] - a[0]) * (d[1] - b[1]) - (c[1] - a[1]) * (d[0] - b[0]);
    const [i, j, k, l] = [a, b, c, d].map((p) => this.vertex(...p, nx, ny, nz)) as [
      number,
      number,
      number,
      number,
    ];
    this.quad(i, j, k, l);
  }

  /** 收進一個現成的幾何（舊工具箱做的零件）。 */
  add(geometry: BufferGeometry, placement?: Matrix4): void {
    if (placement) {
      geometry.applyMatrix4(placement);
    }
    const position = geometry.getAttribute('position');
    const normal = geometry.getAttribute('normal');
    const from = this.vertices;
    for (let i = 0; i < position.count; i += 1) {
      this.vertex(
        position.getX(i),
        position.getY(i),
        position.getZ(i),
        normal.getX(i),
        normal.getY(i),
        normal.getZ(i),
      );
    }
    const index = geometry.getIndex();
    const corners = index ? index.count : position.count;
    for (let i = 0; i < corners; i += 3) {
      const corner = (k: number): number => from + (index ? index.getX(i + k) : i + k);
      this.triangle(corner(0), corner(1), corner(2));
    }
  }

  /** 現在做到哪裡；mirrorFrom、moveFrom 用它認出後來加進來的東西。 */
  get mark(): Mark {
    return { vertices: this.vertices, corners: this.corners };
  }

  /** mark 之後加進來的東西，再鏡射一份到左邊。 */
  mirrorFrom(mark: Mark): void {
    const shift = this.vertices - mark.vertices;
    const corners = this.corners;
    for (let i = mark.vertices; i < mark.vertices + shift; i += 1) {
      this.vertex(
        -this.position[3 * i]!,
        this.position[3 * i + 1]!,
        this.position[3 * i + 2]!,
        -this.normal[3 * i]!,
        this.normal[3 * i + 1]!,
        this.normal[3 * i + 2]!,
      );
    }
    for (let i = mark.corners; i < corners; i += 3) {
      this.triangle(this.index[i]! + shift, this.index[i + 2]! + shift, this.index[i + 1]! + shift);
    }
  }

  /** mark 之後加進來的東西搬到 placement（可以是鏡射）。 */
  moveFrom(mark: Mark, placement: Matrix4): void {
    const point = new Vector3();
    const turn = new Matrix3().getNormalMatrix(placement);
    for (let i = mark.vertices; i < this.vertices; i += 1) {
      point.fromArray(this.position, 3 * i).applyMatrix4(placement).toArray(this.position, 3 * i);
      point.fromArray(this.normal, 3 * i).applyMatrix3(turn).toArray(this.normal, 3 * i);
    }
    if (placement.determinant() < 0) {
      for (let i = mark.corners; i < this.corners; i += 3) {
        const second = this.index[i + 1]!;
        this.index[i + 1] = this.index[i + 2]!;
        this.index[i + 2] = second;
      }
    }
  }

  build(): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute(
      'position',
      new BufferAttribute(this.position.slice(0, 3 * this.vertices), 3),
    );
    geometry.setAttribute('normal', new BufferAttribute(this.normal.slice(0, 3 * this.vertices), 3));
    geometry.setIndex(new BufferAttribute(this.index.slice(0, this.corners), 1));
    return geometry;
  }
}

const EMPTY: Mark = { vertices: 0, corners: 0 };

/** 一台車的所有桶子：一種材質一個，用到才開。 */
export class Buckets<Part extends string> {
  private readonly all = new Map<Part, Bucket>();

  of(part: Part): Bucket {
    let bucket = this.all.get(part);
    if (!bucket) {
      bucket = new Bucket();
      this.all.set(part, bucket);
    }
    return bucket;
  }

  /** 做右半邊，左半邊自動有。 */
  mirrored(build: () => void): void {
    this.each(build, (bucket, mark) => bucket.mirrorFrom(mark));
  }

  /** 照原位做好，再整個搬到 placement：升起來的燈；或鏡射，做只有左邊才有的東西。 */
  moved(placement: Matrix4, build: () => void): void {
    this.each(build, (bucket, mark) => bucket.moveFrom(mark, placement));
  }

  private each(build: () => void, finish: (bucket: Bucket, mark: Mark) => void): void {
    const marks = new Map([...this.all].map(([part, bucket]) => [part, bucket.mark]));
    build();
    for (const [part, bucket] of this.all) {
      finish(bucket, marks.get(part) ?? EMPTY);
    }
  }

  build(): Map<Part, BufferGeometry> {
    return new Map([...this.all].map(([part, bucket]) => [part, bucket.build()]));
  }
}

function doubled(values: Float32Array<ArrayBuffer>): Float32Array<ArrayBuffer> {
  const more = new Float32Array(2 * values.length);
  more.set(values);
  return more;
}
