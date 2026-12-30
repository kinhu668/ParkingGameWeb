// 4-3 山壁上的植物：貼著土坡的冰花（一大片一大片，從崖頂垂下來）、海岸的灌木、崖邊與岩層上的草，與掉下來的石頭。
// 長在土上的多、岩石上的少。座標是關卡的英尺。
import { Vector3, type BufferGeometry } from 'three';
import { createRng } from '../core/rng';
import type { VehicleDetail } from '../render/quality';
import type { BeachParts } from './beachKit';
import { iceCover, type Cliff, type CliffSpot } from './beachBluffTerrain';
import { boulder } from './beachBluffToe';
import { noise } from './beachProfile';
import { grassTuft, groundMat, iceColor } from './beachPlants';
import { shrub } from './foliage';
import { mixed } from './partShapes';

/** 郊狼灌木、加州鼠尾草、漆樹、蕎麥（花乾了是鏽色的）。 */
const SCRUB = [0x7a8a4a, 0x969a72, 0x587540, 0x8c7a50] as const;

/** 往太陽的方向。 */
const SUN = new Vector3(-0.801, 0.588, 0.113).normalize();

/** 山壁的一段：沿著腳線從哪裡到哪裡；near 是鏡頭看得清楚的，種得密、一片一片比較小。 */
export interface Stretch {
  readonly from: number;
  readonly to: number;
  readonly near: boolean;
}

/**
 * @param land 石頭放進哪一組：跟山壁同一種材質
 * @param keep 平面上的這一點能不能種（樓梯、水溝要空出來）；flat 是貼著地長的冰花
 */
export function dress(parts: BeachParts, land: BufferGeometry[], cliff: Cliff, { from, to, near }: Stretch, keep: (x: number, z: number, flat: boolean) => boolean, detail: VehicleDetail, seed: number): void {
  const rng = createRng(seed);
  const high = detail === 'high';
  const plant = (perFoot: number, level: () => number, make: (spot: CliffSpot, u: number) => void, flat = false): void => {
    for (let index = 0; index < perFoot * (near ? 1 : 0.35) * (to - from); index += 1) {
      const u = from + (to - from) * rng();
      const spot = cliff.on(u, level());
      if (keep(spot.at.x, spot.at.z, flat)) {
        make(spot, u);
      }
    }
  };
  const point = ({ at }: CliffSpot): [number, number, number] => [at.x, at.y, at.z];
  // 排數：0–3 山腳外、4–8 土坡、9–20 岩層、21–23 階地土、24–26 崖頂的邊（beachBluffTerrain.ts 的 SECTION）。
  plant(high ? 34 : 10, () => 0.5 + 25.5 * rng(), (spot, u) => {
    if (rng() > spot.rock * 1.6 && iceCover(u, spot.at.y) > 0.2 + 0.5 * rng()) {
      const size = (near && high ? 2.5 : 4.1) * (0.6 + 0.9 * rng() ** 1.5);
      parts.plants.push(unlit(groundMat(point(spot), spot.normal, size, iceColor(u / 9, spot.at.y / 5), rng), spot.sun));
    }
  }, true);
  plant(high ? 0.95 : 0.5, () => 3.5 + 22 * rng(), (spot, u) => {
    if (rng() > spot.rock * 1.4 && noise(u / 19, spot.at.y / 9, 303) > 0.43) {
      const size = 0.8 + 2.2 * rng() ** 2.4;
      const color = SCRUB[Math.floor(rng() ** 1.3 * SCRUB.length)] ?? SCRUB[0];
      parts.leaves.push(unlit(shrub(1, 0, 0, 0, color, near && size > 1.5 ? detail : 'low', Math.floor(rng() * 9000)).scale(size * 1.2, size * (0.6 + 0.3 * rng()), size * 1.1).translate(spot.at.x, spot.at.y + size * 0.2, spot.at.z), spot.sun));
    }
  });
  // 草：崖頂的邊上最多，岩層的平台上零星幾叢。
  plant(high ? 2.4 : 0.8, () => (rng() < 0.7 ? 23.5 + 2.4 * rng() : 11 + 9 * rng()), (spot, u) => {
    if (noise(u / 8, spot.at.y / 3, 306) > 0.5) {
      for (const card of grassTuft(point(spot), 0.7 + 1.3 * rng() ** 2, mixed(0xb0a468, 0x8b9258, rng()), 'low', rng)) {
        parts.plants.push(unlit(card, spot.sun));
      }
    }
  });
  // 石頭：滾到土坡底下的多，大的少。
  plant(high ? 0.2 : 0.08, () => 2.5 + 5 * rng() ** 1.6, (spot) => {
    land.push(boulder(point(spot), 0.45 + 1.3 * rng() ** 2.2, 0xc4a77e, spot.sun, detail, rng));
  });
}

/** 整片在影子裡的那一面：陰影貼圖沒有畫到這麼遠，把法線轉到跟陽光垂直，直射光就是零。 */
function unlit(geometry: BufferGeometry, sun: number): BufferGeometry {
  if (sun > 0.5) {
    return geometry;
  }
  const [normals, normal] = [geometry.getAttribute('normal'), new Vector3()];
  for (let index = 0; index < normals.count; index += 1) {
    normal.fromBufferAttribute(normals, index);
    normal.addScaledVector(SUN, -normal.dot(SUN) - 0.02);
    // 剛好朝著太陽的：朝天。
    normal.lengthSq() < 0.01 ? normal.set(0.59, 0.8, 0) : normal.normalize();
    normals.setXYZ(index, normal.x, normal.y, normal.z);
  }
  return geometry;
}
