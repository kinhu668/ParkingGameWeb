// 一袋一袋的土：軟的枕頭，兩端是壓扁的封口、中間鼓起來。疊在棧板上時只做從外面看得到的那幾面。單位是英尺。
import { BufferGeometry, Float32BufferAttribute, Vector3 } from 'three';
import { linear } from './nurseryKit';
import { DESIGN, type Design } from './nurseryMaterials';

/** 膜上印的：一袋的每個頂點都一樣。 */
export interface Print {
  readonly design: Design;
  /** 膜的底色與第二種顏色。 */
  readonly film: number;
  readonly ink: number;
  /** 0–1：這一袋自己的皺摺與髒。 */
  readonly seed: number;
}

export interface Bag extends Print {
  /** 袋底的中心。 */
  readonly at: Vector3;
  /** 長邊朝哪裡：0 是沿著 X，往上看逆時針轉。 */
  readonly turn: number;
  /** 半長、半寬、多厚。 */
  readonly size: readonly [long: number, wide: number, thick: number];
  /** 兩端往下垂多少：伸到外面的那一頭。 */
  readonly droop: readonly [number, number];
}

/** 截面方不方：2 是橢圓；上下被壓著，所以比橢圓方。 */
const POWER = 3;
const UP = new Vector3(0, 1, 0);
const swell = (value: number): number => Math.sign(value) * Math.abs(value) ** (2 / POWER);

/** 封口從這裡開始：外面是壓平的兩層膜。 */
const SEAL = 0.94;

/** 沿著長邊的 u（−1…1）那裡有多飽滿、多寬、袋子的中線多高。 */
function sectionAt({ size: [, wide, thick], droop, seed }: Bag, u: number): { readonly high: number; readonly half: number; readonly middle: number } {
  const full = Math.max(0, 1 - Math.min(1, Math.abs(u) / SEAL) ** 7) ** 0.45;
  // 裡面的土滑到一頭：一邊厚一點、一邊薄一點。
  const slid = 1 + 0.14 * (seed - 0.5) * u;
  const hang = (u < 0 ? droop[0] : droop[1]) * Math.max(0, Math.abs(u) - 0.55) ** 2 * 4.9;
  return { high: (thick / 2) * Math.max(full * slid, 0.03), half: wide * (1 - 0.07 * full), middle: thick / 2 - hang };
}

/** 袋面上的一點，袋子自己的座標：x 沿長邊、y 往上、z 橫向；angle 0 朝 +Z、90° 朝上。 */
function onBag(bag: Bag, u: number, angle: number): Vector3 {
  const { high, half, middle } = sectionAt(bag, u);
  return new Vector3(u * bag.size[0], middle + high * swell(Math.sin(angle)), half * swell(Math.cos(angle)));
}

/** 從袋子自己的座標搬到定位。 */
const settle = (bag: Bag, point: Vector3): Vector3 => point.applyAxisAngle(UP, bag.turn).add(bag.at);

/** 沿長邊、繞一圈各切在哪裡；遠的不做封口。 */
const GRID = {
  fine: { along: [-1, -SEAL, -0.87, -0.66, 0, 0.66, 0.87, SEAL, 1], around: 12 },
  plain: { along: [-1, -SEAL, -0.84, -0.4, 0.4, 0.84, SEAL, 1], around: 8 },
  rough: { along: [-SEAL, -0.8, 0.8, SEAL], around: 6 },
} as const;
export type Grid = keyof typeof GRID;

/**
 * 一袋的網格。
 * @param shown 這一格（中心、朝向，都是定位之後的）看不看得到；看不到的不做
 */
export function bagShape(bag: Bag, grid: Grid, shown: (center: Vector3, out: Vector3) => boolean): BufferGeometry | undefined {
  const { along, around } = GRID[grid];
  // 從背面的中線（朝下）開始繞一圈：接縫在看不到的底下。
  const angles = Array.from({ length: around + 1 }, (_, index) => (index / around - 0.25) * Math.PI * 2);
  // 印刷沿著袋身走的距離：正面的中線是 0，一圈是 4。
  const lengths = [0];
  for (const [index, angle] of angles.slice(1).entries()) {
    lengths.push((lengths[index] ?? 0) + onBag(bag, 0, angle).distanceTo(onBag(bag, 0, angles[index] ?? 0)));
  }
  const total = lengths[around] ?? 1;
  const wrapAt = (index: number): number => 2 - (4 * (lengths[index] ?? 0)) / total;
  // 長邊也一樣，沿著膜量：圓下去的兩頭才不會把圖案拉長。封口占最外面的 0.07。
  const alongAt = (u: number): number => {
    const steps = 12;
    const reach = (to: number): number => {
      let sum = 0;
      for (let step = 0; step < steps; step += 1) {
        const [a, b] = [(to * step) / steps, (to * (step + 1)) / steps];
        sum += Math.hypot((b - a) * bag.size[0], sectionAt(bag, b).high - sectionAt(bag, a).high);
      }
      return sum;
    };
    const distance = Math.abs(u) >= SEAL ? 0.93 + (0.07 * (Math.abs(u) - SEAL)) / (1 - SEAL) : (0.93 * reach(u)) / reach(Math.sign(u) * SEAL);
    return Math.sign(u) * distance;
  };
  const printed = along.map((u) => (u === 0 ? 0 : alongAt(u)));
  const outAt = (u: number, angle: number): Vector3 => {
    const [a, b] = [Math.max(-1, u - 0.02), Math.min(1, u + 0.02)];
    return onBag(bag, b, angle).sub(onBag(bag, a, angle)).cross(onBag(bag, u, angle + 0.05).sub(onBag(bag, u, angle - 0.05))).normalize().applyAxisAngle(UP, bag.turn);
  };
  const [positions, normals, uv, indices]: [number[], number[], number[], number[]] = [[], [], [], []];
  const made = new Map<number, number>();
  const vertex = (row: number, column: number): number => {
    const key = row * 100 + column;
    const known = made.get(key);
    if (known !== undefined) {
      return known;
    }
    const [u, angle] = [along[row] ?? 0, angles[column] ?? 0];
    positions.push(...settle(bag, onBag(bag, u, angle)).toArray());
    normals.push(...outAt(u, angle).toArray());
    uv.push(printed[row] ?? 0, wrapAt(column));
    made.set(key, made.size);
    return made.size - 1;
  };
  for (let row = 0; row + 1 < along.length; row += 1) {
    for (let column = 0; column < around; column += 1) {
      const [u, angle] = [((along[row] ?? 0) + (along[row + 1] ?? 0)) / 2, ((angles[column] ?? 0) + (angles[column + 1] ?? 0)) / 2];
      if (shown(settle(bag, onBag(bag, u, angle)), outAt(u, angle))) {
        const [a, b, c, d] = [vertex(row, column), vertex(row + 1, column), vertex(row + 1, column + 1), vertex(row, column + 1)];
        indices.push(a, b, c, a, c, d);
      }
    }
  }
  return indices.length === 0 ? undefined : skin(bag, positions, normals, uv, indices);
}

function skin(print: Print, positions: number[], normals: number[], uv: number[], indices: number[]): BufferGeometry {
  const [film, ink] = [linear(print.film), linear(print.ink)];
  const each = (values: readonly number[]): number[] => Array.from({ length: positions.length / 3 }, () => values).flat();
  return new BufferGeometry()
    .setAttribute('position', new Float32BufferAttribute(positions, 3))
    .setAttribute('normal', new Float32BufferAttribute(normals, 3))
    .setAttribute('uv', new Float32BufferAttribute(uv, 2))
    .setAttribute('color', new Float32BufferAttribute(each([film.r, film.g, film.b]), 3))
    .setAttribute('ink', new Float32BufferAttribute(each([ink.r, ink.g, ink.b, DESIGN[print.design] + 0.98 * print.seed]), 4))
    .setIndex(indices);
}

/** low 的側面與背面：一層只有一片，印著折邊的花樣；上下兩緣的法線往外翻，看起來是鼓的。at 是下緣的中點，out 朝外。 */
export function bagPanel(print: Print, at: Vector3, out: Vector3, halfWide: number, tall: number): BufferGeometry {
  const right = UP.clone().cross(out);
  const [positions, normals, uv]: [number[], number[], number[]] = [[], [], []];
  for (const [side, rise] of [[-1, 0], [1, 0], [1, 1], [-1, 1]] as const) {
    positions.push(...at.clone().addScaledVector(right, side * halfWide).addScaledVector(UP, rise * tall).toArray());
    normals.push(...out.clone().addScaledVector(UP, 2 * rise - 1).normalize().toArray());
    uv.push(0.78 * side, 1.3 - 0.6 * rise);
  }
  return skin(print, positions, normals, uv, [0, 1, 2, 0, 2, 3]);
}

/** 把平的字（x 往右、y 往上、z = 0）貼到袋子朝 +Z 的折邊上，照截面的弧彎過去。 */
export function printOn(bag: Bag, flat: BufferGeometry): BufferGeometry {
  const [positions, normals] = [flat.getAttribute('position'), flat.getAttribute('normal')];
  for (let index = 0; index < positions.count; index += 1) {
    const [x, y] = [positions.getX(index), positions.getY(index)];
    const { high, half, middle } = sectionAt(bag, x / bag.size[0]);
    // 那個高度的截面往外伸多遠；字浮在膜上面一點點。
    const out = half * Math.max(0, 1 - Math.abs(y / high) ** POWER) ** (1 / POWER) + 0.012;
    const lean = (Math.abs(y / high) ** (POWER - 1) * Math.sign(y) * half) / high;
    positions.setXYZ(index, ...settle(bag, new Vector3(x, middle + y, out)).toArray());
    normals.setXYZ(index, ...new Vector3(0, lean, 1).normalize().applyAxisAngle(UP, bag.turn).toArray());
  }
  return flat;
}
