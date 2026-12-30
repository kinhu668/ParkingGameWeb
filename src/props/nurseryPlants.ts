// 園藝中心的植物：一盆一盆的草花、吊盆、種在桶子裡的樹。葉與花都是葉片貼圖的卡：葉團大、花團小，一朵花兩個三角形。
// 單位是英尺。
import { Color, IcosahedronGeometry, Vector3, type BufferGeometry } from 'three';
import type { Rng } from '../core/rng';
import { cardGeometry, createLeafCluster, type LeafCard } from './foliage';
import { BLACK_PLASTIC, linear, pickOne, vary, type Look, type NurseryParts } from './nurseryKit';
import { rod, shade, type Point } from './partShapes';
import { disc, tube } from './storefrontKit';
import { meshOf } from './tubes';

type Colors = readonly [number, ...number[]];

/** 一片葉團或一團花。 */
interface Tuft {
  readonly at: Vector3;
  /** 朝哪裡（長度 1）。 */
  readonly out: Vector3;
  /** 半寬、半高；直立的花穗才需要兩個不一樣。 */
  readonly half: number;
  readonly tall?: number;
  readonly color: number;
  readonly light: number;
}

/** 一串葉團合成一個幾何，各自的顏色乘在明暗上。 */
function tufts(list: readonly Tuft[], rng: Rng): BufferGeometry {
  const cards = list.map(({ at, out, half, tall, light }): LeafCard => {
    const across = tall === undefined ? new Vector3(rng() - 0.5, rng() - 0.5, rng() - 0.5).cross(out).normalize() : new Vector3(-out.z, 0, out.x).normalize();
    const up = tall === undefined ? out.clone().cross(across).multiplyScalar(half) : new Vector3(0.1 * (rng() - 0.5), 1, 0.1 * (rng() - 0.5)).multiplyScalar(tall);
    const size = tall ?? half;
    return { middle: at, across: across.multiplyScalar(half), up, normal: out, light: (corner) => light * (0.94 + (0.24 * (corner.y - at.y)) / size), warm: 0.1 * (rng() - 0.4) };
  });
  const geometry = cardGeometry(cards);
  const colors = geometry.getAttribute('color');
  for (const [card, { color }] of list.entries()) {
    const { r, g, b } = linear(color);
    for (let index = card * 4; index < card * 4 + 4; index += 1) {
      colors.setXYZ(index, colors.getX(index) * r, colors.getY(index) * g, colors.getZ(index) * b);
    }
  }
  return geometry;
}

// ── 草花 ─────────────────────────────────────────────────────────────────

/** 一種草花：葉子多寬、多高，花開在葉子上面。 */
export interface Species {
  readonly leaf: Colors;
  /** 葉團的半寬；頂離盆口多高。 */
  readonly spread: number;
  readonly tall: number;
  readonly bloom?: Colors;
  /** 花團的半寬、一盆幾朵。 */
  readonly head?: number;
  readonly heads?: number;
  /** 花穗的半高：薰衣草、鼠尾草。 */
  readonly spike?: number;
}

export const FLOWERS = {
  marigold: { leaf: [0x4d6b2b, 0x3f5c28], spread: 0.3, tall: 0.45, bloom: [0xe8841a, 0xf0a024, 0xd0600f], head: 0.15, heads: 4 },
  zinnia: { leaf: [0x557333, 0x486630], spread: 0.27, tall: 0.62, bloom: [0xe2571c, 0xf2b42c, 0xd23a35, 0xee8f2a], head: 0.13, heads: 3 },
  gazania: { leaf: [0x5f7a45, 0x50693a], spread: 0.28, tall: 0.36, bloom: [0xf2bf30, 0xe9a11f, 0xf0cf5c], head: 0.14, heads: 4 },
  viola: { leaf: [0x4a6a30, 0x5a7a3a], spread: 0.26, tall: 0.34, bloom: [0xf0c338, 0xefe0a8, 0xe58a20], head: 0.12, heads: 4 },
  petunia: { leaf: [0x5a7b3c, 0x4b6b34], spread: 0.32, tall: 0.42, bloom: [0xb03c92, 0xc85aa6, 0x8c3f9e], head: 0.16, heads: 4 },
  lavender: { leaf: [0x7f8f72, 0x6f8166], spread: 0.27, tall: 0.55, bloom: [0x8272bd, 0x7463b0, 0x9384c8], head: 0.07, heads: 5, spike: 0.24 },
  geranium: { leaf: [0x54783a, 0x476a35], spread: 0.32, tall: 0.55, bloom: [0xd6407c, 0xe06a9a, 0xc82f58], head: 0.15, heads: 3 },
  salvia: { leaf: [0x4e6d38, 0x5d7a44], spread: 0.27, tall: 0.6, bloom: [0x6a4bb0, 0x8a4fb4, 0x5945a4], head: 0.075, heads: 4, spike: 0.27 },
} satisfies Readonly<Record<string, Species>>;

export const GREENS = {
  succulent: { leaf: [0x7f9c8a, 0x92a892, 0x6f8a86, 0x8f7f8c, 0x9aa870], spread: 0.23, tall: 0.18 },
  basil: { leaf: [0x6a9438, 0x5b8632, 0x76a044], spread: 0.27, tall: 0.5 },
  sage: { leaf: [0x8a9a7c, 0x788b6c, 0x6b8558], spread: 0.26, tall: 0.42 },
  hosta: { leaf: [0x6f9444, 0x8aa65c, 0x5c8440], spread: 0.36, tall: 0.45 },
  fern: { leaf: [0x5f9038, 0x75a046, 0x507d32], spread: 0.36, tall: 0.62 },
  coleus: { leaf: [0x9aa83c, 0x8c3a3c, 0xb0b04a, 0x7c3040], spread: 0.29, tall: 0.5 },
  ivy: { leaf: [0x47692f, 0x56783a, 0x3c5c2c], spread: 0.32, tall: 0.36 },
  boxwood: { leaf: [0x46682c, 0x3d5c28, 0x527632], spread: 0.3, tall: 0.55 },
} satisfies Readonly<Record<string, Species>>;

/** 葉子最多垂到花台外面這麼遠：溫室裡的才不會穿過玻璃。 */
const OVERHANG = 0.9;
/** 半寬 half 的一片（隨便怎麼轉），把中心移到不會垂出去太遠的地方。 */
const inside = (at: number, half: number, from: number, to: number): number => Math.max(from - OVERHANG + 1.42 * half, Math.min(to + OVERHANG - 1.42 * half, at));

/** 一塊同一種的草花：一盆一盆交錯排，偶爾缺一盆（賣掉了）。size 大於 1 的是大一號的（遮光網下面的蕨與繡球）。 */
export function bedding(
  parts: NurseryParts,
  [x0, x1]: readonly [number, number],
  [z0, z1]: readonly [number, number],
  y: number,
  { leaf, spread, tall, bloom, head = 0, heads = 0, spike }: Species,
  { detail, rng }: Look,
  size = 1,
): void {
  const low = detail === 'low';
  const apart = size * (low ? 1.15 : 0.6);
  const [columns, rows] = [Math.max(1, Math.round((x1 - x0) / apart)), Math.max(1, Math.round((z1 - z0) / apart))];
  const list: Tuft[] = [];
  const widest = (Math.min(x1 - x0, z1 - z0) + 2 * OVERHANG) / 3.2;
  // low 的葉團越大放得越平：豎著的會從溫室的花台垂到地板底下。
  const lean = 1 / Math.max(1, size / 1.6);
  const toward = (tilt: number): Vector3 => {
    const angle = rng() * Math.PI * 2;
    return new Vector3(Math.cos(angle) * Math.sin(tilt), Math.cos(tilt), Math.sin(angle) * Math.sin(tilt));
  };
  for (let row = 0; row < rows; row += 1) {
    // 一種花有三、四個顏色時，一段一段地放，不是每一盆都換。
    for (let column = 0; column < columns; column += 1) {
      if (rng() < 0.05) {
        continue;
      }
      const [px, pz] = [x0 + ((column + 0.5 + 0.16 * (rng() - 0.5)) / columns) * (x1 - x0), z0 + ((row + 0.5 + 0.2 * (rng() - 0.5)) / rows) * (z1 - z0)];
      const grown = size * vary(rng, 0.18);
      const green = leaf[Math.floor((column / columns) * leaf.length + 0.8 * rng()) % leaf.length] ?? leaf[0];
      const wide = Math.min(widest, size * spread * (low ? 2.4 : 1.2));
      for (let card = 0; card < (low ? 2 : 3); card += 1) {
        const rise = low ? 0.35 + 0.4 * card : (card + 0.6) / 3;
        const out = toward(low ? lean * (1.15 - 0.5 * card) : 1.25 - 0.8 * rise * rng());
        const half = wide * vary(rng, 0.12);
        const at = new Vector3(inside(px + 0.35 * wide * out.x, half, x0, x1), y + tall * grown * rise, inside(pz + 0.35 * wide * out.z, half, z0, z1));
        list.push({ at, out, half, color: shade(green, vary(rng, 0.12)), light: 0.62 + 0.5 * rise });
      }
      if (bloom === undefined) {
        continue;
      }
      const color = bloom[Math.floor((column / columns) * bloom.length + 0.7 * rng()) % bloom.length] ?? bloom[0];
      for (let flower = 0; flower < (low ? 1 : heads); flower += 1) {
        const out = toward(low ? 0.75 : 0.25 + 0.75 * rng());
        const reach = wide * (low ? 0.2 : 0.95);
        const at = new Vector3(px + reach * out.x, y + (tall + (spike ?? 0.05) + 0.1 * rng()) * grown, pz + reach * out.z);
        const flat = spike === undefined ? {} : { tall: spike * size * (low ? 1.2 : 1) * vary(rng, 0.2) };
        const half = Math.min(0.6 * widest, size * head * (low ? 3.1 : 1.3)) * vary(rng, 0.2);
        at.setX(inside(at.x, half, x0, x1)).setZ(inside(at.z, half, z0, z1));
        list.push({ at, out: spike === undefined ? out : new Vector3(out.x, 0.35, out.z).normalize(), half, ...flat, color: shade(color, vary(rng, 0.12)), light: 1.1 });
      }
    }
  }
  parts.leaves.push(tufts(list, rng));
}

/** 朝 out（弧度，0 是朝南）的半個盆子，一整排合成一個幾何。 */
export function potRow(spots: readonly Point[], [top, bottom, high]: readonly [number, number, number], color: number, out: number, sides: number): BufferGeometry {
  const [positions, normals, indices]: [number[], number[], number[]] = [[], [], []];
  for (const [x, y, z] of spots) {
    const first = positions.length / 3;
    for (let side = 0; side <= sides; side += 1) {
      const angle = out - Math.PI / 2 + (side / sides) * Math.PI;
      const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
      positions.push(x + sin * bottom, y, z + cos * bottom, x + sin * top, y + high, z + cos * top);
      normals.push(sin, 0, cos, sin, 0, cos);
      if (side < sides) {
        const at = first + side * 2;
        indices.push(at, at + 2, at + 3, at, at + 3, at + 1);
      }
    }
  }
  return meshOf(positions, normals, indices, color);
}

// ── 吊盆 ─────────────────────────────────────────────────────────────────

/** 掛在鉤子上的一盆：盆子被葉子遮住一半，花垂到盆底下。at 是鉤子。 */
export function hangingBasket(parts: NurseryParts, [x, y, z]: Point, drop: number, { leaf, bloom = leaf, head = 0.14 }: Species, { detail, rng }: Look): void {
  const low = detail === 'low';
  const rim = y - drop;
  parts.trim.push(tube(0.46, 0.3, 0.42, x, rim - 0.42, z, pickOne(rng, [0x3b4a34, 0x5a4634, 0x2d3130]), low ? 5 : 8));
  for (const angle of low ? [0.4] : [0.4, 2.5, 4.6]) {
    parts.matte.push(rod([x + (low ? 0 : 0.44 * Math.cos(angle)), rim, z + (low ? 0 : 0.44 * Math.sin(angle))], [x, y, z], 0.013, 0.013, 0x4a4c48, 3, 0.01));
  }
  const around = (count: number, radius: number, half: number, colors: Colors, light: number): Tuft[] =>
    Array.from({ length: count }, () => {
      const [angle, lift] = [rng() * Math.PI * 2, -0.75 + 1.75 * rng()];
      const out = new Vector3(Math.cos(angle) * Math.cos(lift), Math.sin(lift), Math.sin(angle) * Math.cos(lift));
      return { at: new Vector3(x + out.x * radius, rim - 0.08 + out.y * radius * 0.85, z + out.z * radius), out, half: half * vary(rng, 0.2), color: shade(pickOne(rng, colors), vary(rng, 0.12)), light: light * (0.72 + 0.28 * out.y) };
    });
  parts.leaves.push(tufts([...around(low ? 6 : 20, 0.66, low ? 0.66 : 0.44, leaf, 1.05), ...around(low ? 6 : 24, 0.9, head * (low ? 2.2 : 1.35), bloom, 1.2)], rng));
}

// ── 種在桶子裡的樹 ───────────────────────────────────────────────────────

/** 葉團乘上顏色。 */
function painted(geometry: BufferGeometry, color: number): BufferGeometry {
  const { r, g, b } = new Color(color);
  const colors = geometry.getAttribute('color');
  for (let index = 0; index < colors.count; index += 1) {
    colors.setXYZ(index, colors.getX(index) * r, colors.getY(index) * g, colors.getZ(index) * b);
  }
  return geometry;
}

/** 橘子、檸檬：二十面體，法線當成球。 */
function fruit(at: Vector3, radius: number, color: number): BufferGeometry {
  const corners = new IcosahedronGeometry(1, 0).getAttribute('position');
  const normals = Array.from(corners.array);
  return meshOf(normals.map((value, index) => value * radius + (at.toArray()[index % 3] ?? 0)), normals, normals.slice(0, corners.count).map((_, index) => index), color);
}

export type TreeKind = 'orange' | 'lemon' | 'maple' | 'greenMaple' | 'olive' | 'cypress' | 'camellia';
const TREES: Readonly<Record<TreeKind, { readonly leaf: number; readonly bark: number; readonly clear: number; readonly flat: number; readonly clumps: number }>> = {
  orange: { leaf: 0x4d7032, bark: 0x6b5f4c, clear: 0.42, flat: 0.95, clumps: 5 },
  lemon: { leaf: 0x688a3a, bark: 0x746853, clear: 0.4, flat: 1, clumps: 6 },
  maple: { leaf: 0x93372a, bark: 0x5d544a, clear: 0.4, flat: 0.68, clumps: 9 },
  greenMaple: { leaf: 0x87a045, bark: 0x5f5a48, clear: 0.42, flat: 0.7, clumps: 9 },
  olive: { leaf: 0x87967a, bark: 0x7a7060, clear: 0.45, flat: 0.95, clumps: 8 },
  cypress: { leaf: 0x3f5f34, bark: 0x5a4a3a, clear: 0.06, flat: 1, clumps: 1 },
  camellia: { leaf: 0x3d5c2c, bark: 0x6a5c4a, clear: 0.2, flat: 1.1, clumps: 5 },
};

/** 一棵種在桶子裡的樹；y 是桶口（土面），high 是樹有多高。 */
export function canTree(parts: NurseryParts, [x, y, z]: Point, kind: TreeKind, high: number, { detail, rng }: Look): void {
  const low = detail === 'low';
  const { leaf, bark, clear, flat, clumps } = TREES[kind];
  const lean = [0.25 * (rng() - 0.5), 0.25 * (rng() - 0.5)] as const;
  const fork = new Vector3(x + lean[0], y + high * clear, z + lean[1]);
  if (kind === 'cypress') {
    // 一根直的綠柱：葉團貼著柱面往上長，越高越細。
    const count = low ? 16 : 64;
    const column = Array.from({ length: count }, (_, index): Tuft => {
      const [t, angle] = [(index + 0.5) / count, index * 2.4 + rng()];
      const radius = high * 0.12 * Math.sin(Math.PI * (0.16 + 0.8 * (1 - t))) ** 0.7;
      const out = new Vector3(Math.cos(angle), 0.45, Math.sin(angle)).normalize();
      return { at: new Vector3(x + lean[0] * t + Math.cos(angle) * radius, y + high * (0.04 + 0.92 * t), z + lean[1] * t + Math.sin(angle) * radius), out, half: high * (low ? 0.13 : 0.075), tall: high * (low ? 0.15 : 0.095), color: shade(leaf, vary(rng, 0.14)), light: 0.72 + 0.3 * t };
    });
    parts.leaves.push(tufts(column, rng));
    parts.matte.push(rod([x, y - 0.1, z], [x + lean[0], y + high * 0.8, z + lean[1]], 0.1, 0.04, shade(bark, 0.6), low ? 4 : 5, 0.01));
    return;
  }
  const radius = (high * (1 - clear)) / (1.7 * flat);
  const middle = new Vector3(fork.x, y + high - radius * flat, fork.z);
  parts.matte.push(rod([x, y - 0.1, z], fork.toArray(), 0.075, 0.055, bark, low ? 4 : 6, 0.01));
  for (let branch = 0; branch < (low ? 2 : 4); branch += 1) {
    const angle = branch * (low ? 3.1 : 1.6) + rng();
    parts.matte.push(rod(fork.toArray(), [fork.x + Math.cos(angle) * radius * 0.6, middle.y + 0.1 * radius, fork.z + Math.sin(angle) * radius * 0.6], 0.045, 0.018, bark, low ? 3 : 4, 0.01));
  }
  const cards = kind === 'maple' || kind === 'greenMaple' ? 84 : 72;
  const crown = createLeafCluster(rng, low ? { cards: 18, cardSize: 0.95, clumps } : { cards, cardSize: 0.5, clumps }).scale(radius, radius * flat, radius).translate(middle.x, middle.y, middle.z);
  parts.leaves.push(painted(crown, leaf));
  // 花與果子長在外圍的葉團上，才不會浮在空中。
  const outside = leafMiddles(crown).filter((at) => at.distanceTo(middle) > 0.62 * radius);
  const grown = (count: number): readonly { readonly at: Vector3; readonly out: Vector3 }[] =>
    Array.from({ length: Math.min(count, outside.length) }, (_, index) => {
      const at = outside[Math.floor(((index + rng()) / count) * outside.length)] ?? middle;
      const out = at.clone().sub(middle).normalize();
      return { at: at.clone().addScaledVector(out, 0.06), out };
    });
  if (kind === 'camellia') {
    parts.leaves.push(tufts(grown(low ? 6 : 22).map(({ at, out }): Tuft => ({ at, out, half: low ? 0.24 : 0.13, color: pickOne(rng, [0xd84a72, 0xe27a98, 0xc83a5c]), light: 1.05 })), rng));
  }
  if (kind === 'orange' || kind === 'lemon') {
    for (const { at } of grown(low ? 4 : 11)) {
      parts.enamel.push(fruit(at.setY(at.y - 0.1), kind === 'orange' ? 0.15 : 0.13, shade(kind === 'orange' ? 0xe07a14 : 0xe8c62a, vary(rng, 0.08))));
    }
  }
}

/** 每一片葉卡的中心（一片四個頂點，0 與 2 是對角）。 */
function leafMiddles(crown: BufferGeometry): Vector3[] {
  const corners = crown.getAttribute('position');
  return Array.from({ length: corners.count / 4 }, (_, card) => new Vector3().fromBufferAttribute(corners, card * 4).lerp(new Vector3().fromBufferAttribute(corners, card * 4 + 2), 0.5));
}

/** 黑色的塑膠桶：有一圈捲邊，裡面是土。y 是地面；回傳土面多高。 */
export function plasticCan(parts: NurseryParts, x: number, z: number, y: number, radius: number, high: number, detail: Look['detail'], color = BLACK_PLASTIC): number {
  const sides = detail === 'low' ? 6 : 10;
  parts.trim.push(tube(radius, radius * 0.84, high, x, y, z, color, sides));
  if (detail === 'high') {
    parts.trim.push(tube(radius * 1.05, radius * 1.05, 0.1, x, y + high - 0.12, z, shade(color, 1.25), sides));
  }
  parts.matte.push(disc(radius * 0.99, x, y + high - 0.09, z, 0x33261b, sides));
  return y + high - 0.09;
}
