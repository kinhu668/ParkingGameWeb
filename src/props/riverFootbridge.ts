// 5-2 河上那座朱紅色的拱橋：木板橋面、兩側的橫樑、三道橫桿的欄杆，柱頭戴著黑色的寶珠；河裡兩排橋腳撐著。座標是關卡的英尺。
import { LatheGeometry, Vector2, Vector3, type BufferGeometry } from 'three';
import type { Rng } from '../core/rng';
import type { VehicleDetail } from '../render/quality';
import { CURB_HEIGHT_FT } from '../sites/curbPath';
import { tinted } from './lotProps';
import { bar, block, only, polygons, shade } from './partShapes';
import { FOOTBRIDGE, RIVER } from './riverWalls';
import { tube, type Parts } from './storefrontKit';

const VERMILION = 0xc4412b;
const PLANK = 0x8f7355;
const LACQUER = 0x25211e;
/** 橋的兩端與拱起來多高。 */
const [WEST, EAST, RISE] = [13.3, 57.4, 2.7] as const;
const deckAt = (x: number): number => CURB_HEIGHT_FT + 0.04 + RISE * Math.sin((Math.PI * (x - WEST)) / (EAST - WEST));

type ArchFace = 'up' | 'down' | 'front' | 'back';
/** 順著拱走的一條方料：在 z0–z1，頂面離橋面 top、底面離橋面 low。 */
function arched(z0: number, z1: number, low: number, top: number, segments: number, color: (segment: number) => number, faces: readonly ArchFace[]): BufferGeometry {
  const at = (index: number, lift: number, z: number): Vector3 => {
    const x = WEST + ((EAST - WEST) * index) / segments;
    return new Vector3(x, deckAt(x) + lift, z);
  };
  const [shapes, colors]: [Vector3[][], number[]] = [[], []];
  for (let segment = 0; segment < segments; segment += 1) {
    const [a, b] = [segment, segment + 1];
    const sides = {
      up: [at(a, top, z1), at(b, top, z1), at(b, top, z0), at(a, top, z0)],
      down: [at(a, low, z0), at(b, low, z0), at(b, low, z1), at(a, low, z1)],
      front: [at(a, low, z1), at(b, low, z1), at(b, top, z1), at(a, top, z1)],
      back: [at(b, low, z0), at(a, low, z0), at(a, top, z0), at(b, top, z0)],
    };
    for (const face of faces) {
      shapes.push(sides[face]);
      colors.push(color(segment));
    }
  }
  return polygons(shapes, colors);
}

/** 柱頭的寶珠：頸子細、肚子圓、頂上一個尖。 */
function finial(x: number, y: number, z: number, size: number, detail: VehicleDetail): BufferGeometry {
  if (detail === 'low') {
    return tube(0.05 * size, 0.46 * size, 0.85 * size, x, y, z, LACQUER, 4);
  }
  const outline = [[0.36, 0], [0.38, 0.16], [0.24, 0.22], [0.26, 0.3], [0.4, 0.46], [0.36, 0.64], [0.16, 0.8], [0.02, 0.96]] as const;
  return tinted(new LatheGeometry(outline.map(([out, up]) => new Vector2(out * size, up * size)), 10).translate(x, y, z), LACQUER);
}

export function footbridgeParts(parts: Parts, detail: VehicleDetail, rng: Rng): void {
  const high = detail === 'high';
  const { north, south } = FOOTBRIDGE;
  const [planks, segments, sides] = high ? [44, 18, 12] : [8, 8, 5];
  const red = (): number => shade(VERMILION, 0.92 + 0.14 * rng());
  // 橋面的木板深淺不一；底下是暗的。
  parts.matte.push(
    arched(north + 0.4, south - 0.4, -0.2, 0, planks, () => shade(PLANK, 0.78 + 0.36 * rng()), ['up']),
    arched(north + 0.4, south - 0.4, -0.7, -0.2, segments, () => shade(PLANK, 0.5), ['down']),
  );
  for (const [z0, z1, outer, inner] of [[north, north + 0.55, 'back', 'front'], [south - 0.55, south, 'front', 'back']] as const) {
    const middle = (z0 + z1) / 2;
    // 側樑比橋面高一點，像門檻；上面三道橫桿。
    parts.trim.push(arched(z0, z1, -1.5, 0.35, segments, red, [outer, 'up', 'down', inner]));
    for (const [low, top, half] of [[1.35, 1.6, 0.11], [2.3, 2.55, 0.11], [3.3, 3.65, 0.19]] as const) {
      parts.trim.push(arched(middle - half, middle + half, low, top, segments, red, ['up', 'down', 'front', 'back']));
    }
    for (let post = 0; post <= 8; post += 1) {
      const end = post === 0 || post === 8;
      const [x, half, tall] = [WEST + 0.4 + ((EAST - WEST - 0.8) * post) / 8, end ? 0.42 : 0.27, end ? 4.6 : 4.1];
      const foot = deckAt(x) - (end ? 0.3 : 0.9);
      parts.trim.push(only(block(x - half, x + half, foot, deckAt(x) + tall, middle - half, middle + half, red()), 'left', 'right', 'front', 'back', 'up'));
      parts.matte.push(finial(x, deckAt(x) + tall, middle, end ? 1.35 : 0.95, detail));
    }
  }
  // 河裡的橋腳：三根柱子、兩道橫木、一對斜撐；泡在水裡的一截發黑。
  for (const x of [27.2, 43.5]) {
    const under = deckAt(x) - 1.4;
    for (const z of [north + 1.6, (north + south) / 2, south - 1.6]) {
      parts.trim.push(
        tube(0.42, 0.46, under + 5.6, x, -5.6, z, red(), sides),
        tube(0.46, 0.48, -5.6 - RIVER.bottom, x, RIVER.bottom, z, shade(VERMILION, 0.42), sides),
      );
    }
    for (const [y, size] of [[under - 0.1, 0.4], [-3.4, 0.28]] as const) {
      parts.trim.push(block(x - size, x + size, y - size, y + size, north + 0.3, south - 0.3, red()));
    }
    if (high) {
      parts.trim.push(
        bar([x, -3.3, north + 1.8], [x, under - 0.4, (north + south) / 2 - 0.3], 0.3, red()),
        bar([x, -3.3, south - 1.8], [x, under - 0.4, (north + south) / 2 + 0.3], 0.3, red()),
      );
    }
  }
}
