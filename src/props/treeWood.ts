// 加州各關的樹皮與枝條的網格：榆樹與黃連木直裂的灰褐色、懸鈴木一塊塊剝落的淺色、橡樹龜裂的深灰。
// 管子順著枝條走、越來越細；樹腳張開的地方有幾道稜。單位是英尺。
import {
  BufferAttribute, BufferGeometry, Color, DataTexture, LinearFilter, LinearMipmapLinearFilter, MeshStandardMaterial, RGBAFormat, RepeatWrapping, SRGBColorSpace, Vector3,
} from 'three';
import { createRng, type Rng } from '../core/rng';
import type { VehicleDetail } from '../render/quality';
import type { Bough, TreeKind } from './treeGrowth';
import { directionAt } from './tubes';

const BARK_PX = 128;
/** 一張樹皮鋪幾呎（沿著枝條）。 */
const BARK_FT = 1.6;

/** 左右、上下都接得起來的格子雜訊：across × along 格，0–1。 */
function patches(rng: Rng, across: number, along: number): (u: number, v: number) => { readonly edge: number; readonly tone: number } {
  const cells = Array.from({ length: across * along }, () => ({ x: rng(), y: rng(), tone: rng() }));
  const wrap = (at: number, size: number): number => ((at % size) + size) % size;
  return (u, v) => {
    let [near, next, tone] = [9, 9, 0];
    const [column, row] = [Math.floor(u * across), Math.floor(v * along)];
    for (let down = row - 1; down <= row + 1; down += 1) {
      for (let over = column - 1; over <= column + 1; over += 1) {
        const cell = cells[wrap(down, along) * across + wrap(over, across)];
        if (cell === undefined) {
          continue;
        }
        const away = Math.hypot(over + cell.x - u * across, down + cell.y - v * along);
        if (away < near) {
          [next, near, tone] = [near, away, cell.tone];
        } else if (away < next) {
          next = away;
        }
      }
    }
    return { edge: next - near, tone };
  };
}

const BARKS: Readonly<Record<TreeKind, { readonly seed: number; readonly cells: readonly [number, number]; readonly colors: readonly number[]; readonly groove: number; readonly width: number }>> = {
  // 長條的裂片，縫又深又密。
  round: { seed: 0xe1a, cells: [10, 5], colors: [0x6e6253, 0x766a5b, 0x685d50, 0x7b6f60], groove: 0.58, width: 0.36 },
  // 大小不一的薄片剝落後，露出奶油色、橄欖色與灰色。
  upright: { seed: 0x91a, cells: [5, 5], colors: [0xb5ad96, 0x9d977c, 0x89876d, 0xc2bba6, 0x827a65, 0xada48d], groove: 0.9, width: 0.07 },
  oak: { seed: 0x0ac, cells: [7, 5], colors: [0x554c41, 0x62584b, 0x484037, 0x6c6254], groove: 0.38, width: 0.26 },
};

function barkTexture(kind: TreeKind): DataTexture {
  const { seed, cells, colors, groove, width } = BARKS[kind];
  const rng = createRng(seed);
  const [plates, chips] = [patches(rng, ...cells), patches(rng, 16, 12)];
  const palette = colors.map((hex) => new Color(hex).convertLinearToSRGB());
  const data = new Uint8Array(BARK_PX * BARK_PX * 4);
  for (let row = 0; row < BARK_PX; row += 1) {
    for (let column = 0; column < BARK_PX; column += 1) {
      const [u, v] = [column / BARK_PX, row / BARK_PX];
      // 邊緣彎一點，不是直線拼的。
      const bent = u + 0.03 * Math.sin(6.283 * (2 * v + 0.3 * Math.sin(6.283 * u)));
      const plate = plates(bent, v + 0.03 * Math.sin(6.283 * 3 * u));
      const chip = chips(u, v);
      const color = palette[Math.floor(plate.tone * palette.length)] ?? palette[0];
      const light = (groove + (1 - groove) * Math.min(1, plate.edge / width)) * (0.86 + 0.2 * chip.tone) * (0.95 + 0.1 * rng());
      data.set([color?.r ?? 0, color?.g ?? 0, color?.b ?? 0].map((channel) => Math.min(255, 255 * channel * light)), (row * BARK_PX + column) * 4);
      data[(row * BARK_PX + column) * 4 + 3] = 255;
    }
  }
  const texture = new DataTexture(data, BARK_PX, BARK_PX, RGBAFormat);
  texture.colorSpace = SRGBColorSpace;
  [texture.wrapS, texture.wrapT] = [RepeatWrapping, RepeatWrapping];
  [texture.minFilter, texture.magFilter, texture.generateMipmaps, texture.anisotropy] = [LinearMipmapLinearFilter, LinearFilter, true, 4];
  texture.needsUpdate = true;
  return texture;
}

const barks = new Map<TreeKind, DataTexture>();

/** 樹皮；凹凸只有 high 才算。 */
export function createTreeBark(kind: TreeKind, detail: VehicleDetail): MeshStandardMaterial {
  const map = barks.get(kind) ?? barkTexture(kind);
  barks.set(kind, map);
  return new MeshStandardMaterial({ map, roughness: 0.93, vertexColors: true, ...(detail === 'high' ? { bumpMap: map, bumpScale: 1.6 } : {}) });
}

/** 一根枝幾面、每幾點放一圈；0 面 = 不畫。 */
export interface WoodFinish {
  readonly sides: readonly [trunk: number, limb: number, branch: number, twig: number];
  readonly stride: number;
}

/** 一棵樹全部的枝，併成一個幾何。頂點顏色：葉團裡的細枝暗一點，樹腳沾著土。 */
export function woodGeometry(boughs: readonly Bough[], { sides: sidesOf, stride }: WoodFinish): BufferGeometry {
  const [positions, normals, colors, uvs, indices]: [number[], number[], number[], number[], number[]] = [[], [], [], [], []];
  for (const bough of boughs) {
    const sides = sidesOf[bough.order];
    if (sides === 0) {
      continue;
    }
    const kept = (_: unknown, index: number): boolean => index % stride === 0 || index === bough.points.length - 1;
    const [points, radii] = [bough.points.filter(kept), bough.radii.filter(kept)];
    const repeats = Math.max(1, Math.round((6.283 * (bough.radii[3] ?? bough.radii[0] ?? 0)) / BARK_FT));
    const first = positions.length / 3;
    let across = new Vector3(1, 0, 0);
    let along = 0;
    points.forEach((point, ring) => {
      const heading = directionAt(points, ring, false);
      across = across.clone().addScaledVector(heading, -across.dot(heading)).normalize();
      const up = heading.clone().cross(across);
      along += ring === 0 ? 0 : point.distanceTo(points[ring - 1] ?? point);
      for (let side = 0; side <= sides; side += 1) {
        const turn = ((side % sides) / sides) * 6.28319;
        const outward = across.clone().multiplyScalar(Math.cos(turn)).addScaledVector(up, Math.sin(turn));
        // 樹腳的根張成幾道稜，往上就圓了。
        const root = bough.order === 0 ? 0.14 * Math.max(0, 1 - point.y / 1.2) * Math.sin(5 * turn) : 0;
        positions.push(...point.clone().addScaledVector(outward, (radii[ring] ?? 0) * (1 + root)).toArray());
        normals.push(...outward.toArray());
        const light = [1, 0.95, 0.85, 0.6][bough.order] ?? 1;
        const soil = bough.order === 0 ? 0.3 * Math.max(0, 1 - point.y / 0.6) : 0;
        colors.push(light * (1 - soil), light * (1 - 1.15 * soil), light * (1 - 1.35 * soil));
        uvs.push((side / sides) * repeats, along / BARK_FT);
        if (ring > 0 && side < sides) {
          const [a, b] = [first + (ring - 1) * (sides + 1) + side, first + ring * (sides + 1) + side];
          indices.push(a, a + 1, b + 1, a, b + 1, b);
        }
      }
    });
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(normals), 3));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2));
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3));
  geometry.setIndex(indices);
  return geometry;
}
