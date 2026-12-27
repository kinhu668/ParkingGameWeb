// 3-2 改裝店北面的輪胎架：兩層，一條挨一條立著放。單位是英尺，y = 0 是地面。
import { CircleGeometry, Color, Float32BufferAttribute, Vector3, type BufferGeometry } from 'three';
import type { Rng } from '../core/rng';
import type { AlleyParts } from './alleyKit';
import { SIDES } from './brickGarageKit';
import { TYRE_RACK } from './brickGarageLayout';
import { tinted } from './lotProps';
import { block, only, polygons, shade } from './partShapes';
import type { BuildingOptions } from './storefrontKit';
import { meshOf } from './tubes';

/** 套件的水痕材質的顏色。 */
const STAIN = 0x2e281f;

/** 一條輪胎：軸沿 X，中心在原點。 */
export function tyre(radius: number, rim: number, width: number, color: number, low: boolean): BufferGeometry {
  const half = width / 2;
  // 剖面：[離中心面多遠、半徑]。
  const profile = low
    ? [[-half, rim], [-half * 0.86, radius], [half * 0.86, radius], [half, rim]]
    : [[-half * 0.8, rim], [-half, (rim + radius) / 2], [-half * 0.74, radius], [half * 0.74, radius], [half, (rim + radius) / 2], [half * 0.8, rim]];
  const segments = low ? 10 : 16;
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  for (let segment = 0; segment <= segments; segment += 1) {
    const angle = (segment / segments) * Math.PI * 2;
    profile.forEach(([x = 0, r = 0], index) => {
      const [before, after] = [profile[Math.max(0, index - 1)] ?? [x, r], profile[Math.min(profile.length - 1, index + 1)] ?? [x, r]];
      const slope = new Vector3(-((after[1] ?? 0) - (before[1] ?? 0)), (after[0] ?? 0) - (before[0] ?? 0), 0).normalize();
      positions.push(x, r * Math.cos(angle), r * Math.sin(angle));
      normals.push(slope.x, slope.y * Math.cos(angle), slope.y * Math.sin(angle));
    });
  }
  const row = profile.length;
  for (let segment = 0; segment < segments; segment += 1) {
    for (let index = 0; index + 1 < row; index += 1) {
      const a = segment * row + index;
      indices.push(a, a + row, a + 1, a + 1, a + row, a + row + 1);
    }
  }
  return meshOf(positions, normals, indices, color);
}

export function tyreRack(parts: AlleyParts, options: BuildingOptions, rng: Rng): void {
  const low = options.detail === 'low';
  const steel = 0x4c5358;
  const { x0: left, x1: right, back: near, front: far } = TYRE_RACK;
  const [z0, z1] = [near + 0.55, far - 0.45];
  const middle = (z0 + z1) / 2;
  for (const x of [left + 0.12, (left + right) / 2, right - 0.12]) {
    for (const z of [z0, z1]) {
      parts.metal.push(only(block(x - 0.08, x + 0.08, 0, 3.4, z - 0.08, z + 0.08, steel), ...SIDES, 'up'));
    }
    for (const y of [0.3, 2.55]) {
      parts.metal.push(only(block(x - 0.06, x + 0.06, y - 0.05, y + 0.05, z0, z1, steel), 'left', 'right', 'up', 'down'));
    }
  }
  const radius = 1.02;
  // 兩根橫桿托著輪胎：桿子的間距小於輪胎的直徑。
  const rail = 0.62;
  const lift = Math.sqrt((radius + 0.05) ** 2 - rail ** 2);
  for (const y of [0.42, 2.62]) {
    for (const z of [middle - rail, middle + rail]) {
      parts.metal.push(only(block(left, right, y - 0.06, y + 0.06, z - 0.06, z + 0.06, steel), 'front', 'back', 'up', 'down'));
    }
    const count = low ? 5 : 6;
    for (const half of [-1, 1]) {
      const [from, to] = half < 0 ? [left + 0.25, (left + right) / 2 - 0.12] : [(left + right) / 2 + 0.12, right - 0.25];
      const wide = (to - from) / count;
      // 架子上空了一格才像在做生意；一排的頭尾也算空的。
      const isEmpty = (index: number): boolean => index < 0 || index >= count || (y > 1 && half > 0 && index === count - 2);
      for (let index = 0; index < count; index += 1) {
        if (isEmpty(index)) {
          continue;
        }
        const x = from + (index + 0.5) * wide;
        const size = radius - 0.03 * rng();
        const turn = 0.6 * rng();
        parts.matte.push(tyre(size, 0.66, wide * 0.94, shade(0x1a1b1e, 0.85 + 0.35 * rng()), low).rotateX(turn).translate(x, y + lift, middle));
        if (low) {
          // 從旁邊看得到洞的那幾條：洞裡是暗的。
          for (const side of [-1, 1].filter((step) => isEmpty(index + step))) {
            parts.matte.push(tinted(new CircleGeometry(0.68, 10).rotateY((side * Math.PI) / 2).translate(x + side * 0.4 * wide, y + lift, middle), 0x0a0a0b));
          }
          continue;
        }
        const band = (offset: number, width: number, color: number, from = 7, to = 16): void =>
          void parts.stains.push(tyreBand(size + 0.008, width, color, from, to).rotateX(turn).translate(x + offset * wide, y + lift, middle));
        // 胎面的兩道溝；新輪胎出廠有一圈色線，有的還貼著標籤。
        band(-0.15, 0.05, 0x050506);
        band(0.15, 0.05, 0x050506);
        const luck = rng();
        const line = [-0.27, 0, 0.27][Math.floor(rng() * 3)] ?? 0;
        if (luck < 0.6) {
          band(line, 0.04, [0xc9b23a, 0xb8c0c4, 0xa83a2c, 0x4a78a8][Math.floor(rng() * 4)] ?? 0xb8c0c4);
        } else if (luck < 0.85) {
          const at = 10 + Math.floor(rng() * 3);
          band(0, 0.26 * wide, 0xd6d1c0, at, at + 1);
        }
      }
    }
  }
}

/**
 * 胎面上的一條帶子：從輪胎的第幾段到第幾段（共 16 段，8–16 朝北）；段落要跟輪胎一樣，才不會一截一截陷進胎面。
 * 畫成水痕那一種薄膜：不算環境光遮蔽，邊上才不會有一圈雜點。
 */
function tyreBand(radius: number, width: number, color: number, from: number, to: number): BufferGeometry {
  const points = Array.from({ length: to - from + 1 }, (_, index) => {
    const angle = ((from + index) * Math.PI) / 8;
    return new Vector3(0, radius * Math.cos(angle), radius * Math.sin(angle));
  });
  const strip = polygons(
    points.slice(0, -1).map((point, index) => {
      const next = points[index + 1] ?? point;
      return [point.clone().setX(-width / 2), point.clone().setX(width / 2), next.clone().setX(width / 2), next.clone().setX(-width / 2)];
    }),
    color,
    new Vector3(0, 0, 0),
  );
  // 水痕的材質本身是深褐色：頂點的顏色先除掉它。
  const [paint, film] = [new Color(color), new Color(STAIN)];
  const tint = [paint.r / film.r, paint.g / film.g, paint.b / film.b, 1];
  strip.deleteAttribute('uv');
  strip.setAttribute('color', new Float32BufferAttribute(Array.from({ length: strip.getAttribute('position').count }, () => tint).flat(), 4));
  return strip;
}
