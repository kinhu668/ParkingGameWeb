// 加州各關的樹冠：每一團葉子是許多小枝（貼圖是一枝帶葉子的細枝，根朝裡、梢朝外），輪廓才是一枝一枝的，不是一顆球。
import type { BufferGeometry } from 'three';
import { Vector3 } from 'three';
import { createRng } from '../core/rng';
import { cardGeometry, type LeafCard, type LeafStyle } from './foliage';
import { CROWN_LIMIT, type GrownTree, type TreeKind } from './treeGrowth';

/** 每一種樹的小枝：榆樹葉子細長成排、懸鈴木葉子大而寬、橡樹葉子小而密。 */
export const SPRIGS: Readonly<Record<TreeKind, LeafStyle>> = {
  round: { count: 104, halfLengths: [0.032, 0.046], reach: 0.4, sheen: 0.25, slim: 0.95, twigs: 7 },
  upright: { count: 84, halfLengths: [0.034, 0.052], reach: 0.42, sheen: 0.25, slim: 1.3, twigs: 7 },
  oak: { count: 210, halfLengths: [0.025, 0.036], reach: 0.5, sheen: 0.3, slim: 1.2, twigs: 12 },
};

/** 幾成的小枝貼著葉團的表面長（其餘的往外伸）：越多輪廓越圓、越密。 */
const LYING: Readonly<Record<TreeKind, number>> = { round: 0.12, upright: 0.2, oak: 0.35 };

/** 葉色：春夏的黃綠、懸鈴木的中綠、常綠橡樹的暗橄欖。 */
export const KIND_COLORS: Readonly<Record<TreeKind, readonly number[]>> = {
  round: [0x66803a, 0x748a3e, 0x5b7634, 0x7c8c42],
  upright: [0x5f7c36, 0x547233, 0x6c863d, 0x647a36],
  oak: [0x6c8245, 0x788c44, 0x637a45, 0x82914f],
};

/** 幾枝、每枝的邊長（樹冠半徑的比例）。 */
export interface CrownFinish {
  readonly cards: number;
  readonly cardSize: number;
}

/** 一棵樹的葉子，併成一個幾何。頂點顏色是明暗：葉團朝上、朝外的亮，底下與樹冠裡面的暗。 */
export function crownGeometry(seed: number, kind: TreeKind, { masses, size }: GrownTree, { cards, cardSize }: CrownFinish): BufferGeometry {
  const rng = createRng(seed);
  const { radius, height, base } = size;
  const [low, high] = [base * height, CROWN_LIMIT.top * height];
  const half = (high - low) / 2;
  const middleOf = new Vector3(0, low + half, 0);
  // 大團的分到比較多枝；照面積累加，再用黃金比例輪流挑，前一半的葉片也平均分在每一團上（低細節的影子只畫前一半）。
  const shares: number[] = [];
  let total = 0;
  for (const { wide, tall } of masses) {
    total += wide * (wide + tall);
    shares.push(total);
  }
  const buried = (point: Vector3, own: number): boolean =>
    masses.some(({ center, wide, tall }, index) => index !== own && ((point.x - center.x) / wide) ** 2 + ((point.y - center.y) / tall) ** 2 + ((point.z - center.z) / wide) ** 2 < 0.5);
  const placed: LeafCard[] = [];
  for (let card = 0; card < cards; card += 1) {
    const pick = ((card * 0.61803) % 1) * total;
    const own = shares.findIndex((share) => share > pick);
    const mass = masses[own];
    if (mass === undefined) {
      continue;
    }
    const { center, wide, tall } = mass;
    const outward = new Vector3();
    const middle = new Vector3();
    const edge = (cardSize * radius * (0.75 + 0.5 * rng())) / 2;
    // 埋在別團裡面的看不到，換個方向再長。
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const y = -0.55 + 1.55 * rng();
      const [around, level] = [rng() * 6.283, Math.sqrt(1 - y * y)];
      outward.set(Math.cos(around) * level, y, Math.sin(around) * level);
      const deep = 0.38 + 0.84 * rng() ** 0.8;
      middle.set(outward.x * wide, outward.y * tall, outward.z * wide).multiplyScalar(deep).add(center);
      if (!buried(middle, own)) {
        break;
      }
    }
    // 小枝往外長、梢微微往上或往下垂；葉面繞著小枝隨意轉。
    const askew = new Vector3(rng() - 0.5, rng() - 0.5, rng() - 0.5);
    const lying = rng() < LYING[kind];
    const up = lying ? outward.clone().cross(askew).addScaledVector(outward, 0.25).normalize() : outward.clone().addScaledVector(askew, 1.3).normalize();
    const across = up.clone().cross(lying ? outward : new Vector3(rng() - 0.5, rng() + 0.3, rng() - 0.5)).normalize();
    // 整片都留在樹冠的外框裡。
    const [away, most] = [Math.hypot(middle.x, middle.z), CROWN_LIMIT.side * radius - edge * 1.42];
    if (away > most) {
      middle.x *= most / away;
      middle.z *= most / away;
    }
    middle.y = Math.min(Math.max(middle.y, low + edge * 1.42), high - edge * 1.42);
    const fromCrown = middle.clone().sub(middleOf).divide(new Vector3(radius, half, radius));
    const normal = outward.clone().addScaledVector(fromCrown, 0.8).addScaledVector(askew, 0.35).normalize();
    const tone = 0.06 * (rng() - 0.5);
    placed.push({
      middle,
      across: across.multiplyScalar(edge),
      up: up.multiplyScalar(edge),
      normal,
      light: (corner) => {
        const [x, y, z] = [(corner.x - center.x) / wide, (corner.y - center.y) / tall, (corner.z - center.z) / wide];
        const out = Math.min(1.2, Math.hypot(x, y, z));
        const crown = Math.min(1, Math.hypot(corner.x / radius, (corner.y - low - half) / half, corner.z / radius));
        return (0.66 + 0.5 * out * out) * (0.9 + 0.2 * Math.min(1, Math.max(-1, y))) * (0.72 + 0.48 * crown) + tone;
      },
      warm: 0.05 + (rng() - 0.42) * 0.16,
    });
  }
  return cardGeometry(placed);
}
