// 櫻花樹的樹幹與枝條：老樹皮（橫的皮孔、直的裂紋、樹瘤）與順著枝條走、越來越細的管子。
import {
  BufferAttribute, BufferGeometry, DataTexture, LinearFilter, LinearMipmapLinearFilter, MeshStandardMaterial, RGBAFormat, RepeatWrapping, SRGBColorSpace, Vector3,
} from 'three';
import { createRng, type Rng } from '../core/rng';
import type { VehicleDetail } from '../render/quality';
import type { Limb } from './cherryGrowth';
import { directionAt } from './tubes';

/** 樹皮的貼圖：一張鋪 BARK_FT 見方。 */
const BARK_PX = 256;
const BARK_FT = 2.6;

/** 樹皮：深的灰褐色，一道一道橫的皮孔，被直的裂紋切斷。左右、上下都接得起來。 */
export function barkTexels(sizePx: number): Uint8Array {
  const rng = createRng(0xba4c);
  const tone = new Float32Array(sizePx * sizePx).fill(0.33);
  const wrap = (at: number): number => ((Math.round(at) % sizePx) + sizePx) % sizePx;
  const add = (column: number, row: number, amount: number): void => {
    const at = wrap(row) * sizePx + wrap(column);
    tone[at] = (tone[at] ?? 0) + amount;
  };
  // 粗糙的老皮：大小不一的深淺斑塊，橫的比直的長。
  for (let patch = 0; patch < 420; patch += 1) {
    const [x, y, wide, tall, depth] = [rng() * sizePx, rng() * sizePx, 3 + 16 * rng(), 2 + 7 * rng(), (rng() - 0.52) * 0.16];
    for (let row = -tall; row <= tall; row += 1) {
      for (let column = -wide; column <= wide; column += 1) {
        const away = (column / wide) ** 2 + (row / tall) ** 2;
        if (away < 1) {
          add(x + column, y + row, depth * (1 - away));
        }
      }
    }
  }
  // 皮孔：橫的一道，上緣亮、下緣暗；長的繞過小半圈。
  for (let mark = 0; mark < 120; mark += 1) {
    const [x, y, half, bright] = [rng() * sizePx, rng() * sizePx, 5 + 26 * rng() ** 2, 0.07 + 0.13 * rng()];
    for (let column = -half; column <= half; column += 1) {
      const fade = 1 - (column / half) ** 2;
      const sag = Math.sin(column * 0.2 + mark) * 0.8;
      add(x + column, y + sag, bright * fade);
      add(x + column, y + sag + 1, bright * 0.7 * fade);
      add(x + column, y + sag - 1, -0.16 * fade);
    }
  }
  // 直的裂紋。
  for (let crack = 0; crack < 26; crack += 1) {
    let x = rng() * sizePx;
    const [from, length, deep] = [rng() * sizePx, 24 + 80 * rng(), 0.12 + 0.16 * rng()];
    for (let row = 0; row < length; row += 1) {
      x += (rng() - 0.5) * 1.5;
      const fade = Math.sin((row / length) * Math.PI);
      add(x, from + row, -deep * fade);
      add(x + 1, from + row, -deep * 0.6 * fade);
      add(x + 2, from + row, 0.08 * fade);
    }
  }
  const data = new Uint8Array(sizePx * sizePx * 4);
  tone.forEach((value, index) => {
    const light = Math.min(1, Math.max(0.05, value + (rng() - 0.5) * 0.05));
    data.set([255 * light, 255 * light * 0.92, 255 * light * 0.87, 255], index * 4);
  });
  return data;
}

let bark: DataTexture | undefined;

/** 樹皮；凹凸只有 high 才算。 */
export function createBarkMaterial(detail: VehicleDetail): MeshStandardMaterial {
  if (bark === undefined) {
    bark = new DataTexture(barkTexels(BARK_PX), BARK_PX, BARK_PX, RGBAFormat);
    bark.colorSpace = SRGBColorSpace;
    [bark.wrapS, bark.wrapT] = [RepeatWrapping, RepeatWrapping];
    [bark.minFilter, bark.magFilter, bark.generateMipmaps, bark.anisotropy] = [LinearMipmapLinearFilter, LinearFilter, true, 4];
    bark.needsUpdate = true;
  }
  return new MeshStandardMaterial({ map: bark, roughness: 0.92, vertexColors: true, ...(detail === 'high' ? { bumpMap: bark, bumpScale: 2.2 } : {}) });
}

/** 樹幹上鼓起來的地方：哪個方向、多高、多鼓、多大。 */
interface Knob {
  readonly turn: number;
  readonly y: number;
  readonly rise: number;
  readonly wide: number;
}

/**
 * 一根枝的網格：每 stride 點放一圈（兩端一定有）。主幹的截面不是圓的：幾道稜往上轉，還有幾個樹瘤；
 * 4 ft 以下只鼓一點點，車撞到的是畫出來的樣子。顏色：越細越深；朝上的一面淺一點；樹幹朝北的腳邊有一點青苔。
 */
export function limbGeometry(limb: Limb, sides: number, stride: number, rng: Rng): BufferGeometry {
  const { order } = limb;
  const kept = (_: unknown, index: number): boolean => index % stride === 0 || index === limb.points.length - 1;
  const [points, radii] = [limb.points.filter(kept), limb.radii.filter(kept)];
  const [positions, normals, colors, uvs, indices]: [number[], number[], number[], number[], number[]] = [[], [], [], [], []];
  const phase = rng() * 6;
  const knobs: Knob[] = Array.from({ length: order === 0 ? 5 : 0 }, (_, index) => (
    { turn: rng() * 6.28, y: 1 + index * 1.1 + rng(), rise: index < 3 ? 0.1 : 0.22, wide: 0.45 + 0.3 * rng() }
  ));
  const bulge = (turn: number, y: number): number =>
    order !== 0
      ? 0
      : 0.05 * Math.sin(3 * turn + phase + y * 0.35) + 0.035 * Math.sin(5 * turn - phase - y * 0.5) +
        knobs.reduce((sum, knob) => sum + knob.rise * Math.exp(-((Math.sin((turn - knob.turn) / 2) * 2) ** 2 + ((y - knob.y) / 0.9) ** 2) / knob.wide ** 2), 0);
  const repeats = Math.max(1, Math.round((2 * Math.PI * (radii[0] ?? 1)) / BARK_FT));
  const tone = [1, 1, 0.9][order] ?? 1;
  let across = Math.abs(directionAt(points, 0, false).y) > 0.9 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0);
  let along = 0;
  points.forEach((point, ring) => {
    const heading = directionAt(points, ring, false);
    across = across.clone().addScaledVector(heading, -across.dot(heading)).normalize();
    const up = heading.clone().cross(across);
    along += ring === 0 ? 0 : point.distanceTo(points[ring - 1] ?? point);
    for (let side = 0; side <= sides; side += 1) {
      const turn = ((side % sides) / sides) * Math.PI * 2;
      const outward = across.clone().multiplyScalar(Math.cos(turn)).addScaledVector(up, Math.sin(turn));
      const at = point.clone().addScaledVector(outward, (radii[ring] ?? 0) + bulge(turn, point.y) * Math.min(1, radii[ring] ?? 0));
      const moss = order === 0 ? Math.max(0, -outward.z) * Math.max(0, 1 - point.y / 3.2) * 0.5 : 0;
      const light = tone * (1 + 0.16 * Math.max(0, outward.y)) * (0.94 + 0.12 * Math.sin(ring * 2.3 + phase));
      positions.push(...at.toArray());
      normals.push(...outward.toArray());
      colors.push(light * (1 - 0.35 * moss), light * (1 + 0.1 * moss), light * (1 - 0.45 * moss));
      uvs.push((side / sides) * repeats, along / BARK_FT);
      if (ring > 0 && side < sides) {
        const [a, b] = [(ring - 1) * (sides + 1) + side, ring * (sides + 1) + side];
        indices.push(a, a + 1, b + 1, a, b + 1, b);
      }
    }
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(normals), 3));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2));
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3));
  geometry.setIndex(indices);
  return geometry;
}
