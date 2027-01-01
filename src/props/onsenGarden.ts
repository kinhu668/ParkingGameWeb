// 5-5 旅館前庭的南北兩側：北邊是一道矮石牆圍著的庭園——兩棵用雪吊（一根柱子、一圈草繩）撐著枝條的松樹、點著燈的雪見燈籠、
// 蓋著雪的石頭與杜鵑；南邊是竹籬，後面一排開著紅花的山茶。單位是英尺，座標是關卡的。
import { Color, Vector3, type BufferGeometry } from 'three';
import { mToFt } from '../core/units';
import type { Rng } from '../core/rng';
import { turned } from './alleyKit';
import { tinge } from './backyardHouses';
import { noise, ramp } from './beachProfile';
import { cardGeometry, type LeafCard, type LeafStyle } from './foliage';
import { cloth, lampLight, skin, tapered } from './furnitureShapes';
import { glowing } from './interiorKit';
import { GRANITE, lowWall, type Mason } from './onsenStone';
import { block, lerp, only, polygons, rod, shade, type Point } from './partShapes';
import { CUSHION, moundAt, moundSnow, snowDome, type Mound } from './onsenSnowbanks';
import type { Spot } from './plazaStores';
import { SNOW, snowCap } from './snowKit';
import type { BuildingOptions, Parts } from './storefrontKit';
import { meshOf, pipe } from './tubes';

/** 庭園的四邊；牆頂。 */
const GARDEN = { west: 38.22, north: -39.37, east: 74.15, south: -24.28, top: 1.38 } as const;
/** 竹籬的正面、北緣到南緣的樹籬。 */
const FENCE = { x0: 38.3, x1: 74.1, z: 28, top: 3.44, back: 31.1 } as const;
/** 樹籬裡的瓦斯燈站在哪裡。 */
export const YARD_LAMP: Point = [mToFt(17.5), 0, mToFt(9.05)];
/** 那盞燈就在樹籬頭上兩公尺：它底下的雪壓暗，才不會一片死白。 */
const underLamp = (snow: BufferGeometry): BufferGeometry => tinge(snow, (x) => lerp(0.5, 1, ramp(1, 11, Math.abs(x - YARD_LAMP[0]))));

/** 松針：一枝二十幾束，又細又長，從中心往外散開。 */
export const NEEDLES: LeafStyle = { count: 190, halfLengths: [0.12, 0.19], reach: 0.31, sheen: 0.2, slim: 0.13 };

/** 庭園裡擺著的東西：中心、佔多大；它旁邊的雪會堆高一點。 */
const PINES = [
  { at: [mToFt(14.6), mToFt(-9.7)], high: mToFt(3.6), spread: 5.5, turn: 0.4 },
  { at: [mToFt(20.1), mToFt(-9.9)], high: mToFt(2.6), spread: 4.1, turn: 2.2 },
] as const;
const LANTERN: Spot = [mToFt(16.9), mToFt(-8.5)];
const ROCKS = [[42.7, -27.4, 1.5], [59.4, -33.4, 2.2], [61.2, -27.4, 1.25], [51.6, -28.6, 0.9]] as const;
const AZALEAS = [[42.9, -36, 1.9], [54.6, -36.6, 2.3], [71.4, -35.6, 2]] as const;

/** 庭園裡雪面的高度。 */
function gardenSnow(x: number, z: number): number {
  const mounds = [...PINES.map(({ at: [px, pz] }) => [px, pz, 1.8] as const), [...LANTERN, 1.5] as const, ...ROCKS, ...AZALEAS];
  const rise = ([mx, mz, radius]: Point): number => 0.3 * Math.exp(-((x - mx) ** 2 + (z - mz) ** 2) / (0.8 * radius + 0.9) ** 2);
  return 1.2 + 0.42 * (noise(x / 5.1, z / 4.3, 31) - 0.4) + mounds.reduce((sum, mound) => sum + rise(mound), 0);
}

/** 葉片的明暗乘上葉子的顏色。 */
function green(cards: readonly LeafCard[], color: number): BufferGeometry {
  const { r, g, b } = new Color(color);
  return tinge(cardGeometry(cards), () => [r, g, b]);
}

// ── 松樹與雪吊 ───────────────────────────────────────────────────────────

const [NEEDLE, STRAW, PINE_BARK] = [0x4f7350, 0xcbab72, 0x4a433d];

/** 一團攤平的松針：上面朝天、邊上往外翹，像一朵雲。long 朝著 turn 的方向。 */
function needlePad(middle: Vector3, [long, wide]: Spot, turn: number, cards: number, rng: Rng): LeafCard[] {
  const [ahead, side] = [new Vector3(Math.cos(turn), 0, Math.sin(turn)), new Vector3(-Math.sin(turn), 0, Math.cos(turn))];
  return Array.from({ length: cards }, (_, index) => {
    const [reach, angle] = [Math.sqrt((index + 0.6) / cards), index * 2.39996 + rng() * 0.5];
    const out = ahead.clone().multiplyScalar(Math.cos(angle) * long).addScaledVector(side, Math.sin(angle) * wide);
    const rise = 0.34 * (1 - reach ** 2) - 0.1 * reach + 0.16 * (rng() - 0.5);
    const outward = out.clone().normalize();
    const sway = new Vector3(rng() - 0.5, 0, rng() - 0.5).multiplyScalar(0.5);
    const facing = new Vector3(0, 1, 0).addScaledVector(outward, 1.5 * reach ** 3 + 0.3 * (rng() - 0.5)).add(sway).normalize();
    const across = new Vector3(rng() - 0.5, rng() - 0.5, rng() - 0.5).cross(facing).normalize();
    const half = 0.5 + 0.24 * rng();
    return {
      middle: middle.clone().addScaledVector(out, reach).setY(middle.y + rise),
      across: across.clone().multiplyScalar(half),
      up: facing.clone().cross(across).multiplyScalar(half),
      normal: new Vector3(0, 1, 0).addScaledVector(outward, 0.9 * reach).normalize(),
      light: (corner) => 0.55 + 0.6 * ramp(-0.4, 0.5, corner.y - middle.y) + 0.25 * rng(),
      warm: 0.05 * (rng() - 0.3),
    };
  });
}

interface Pine {
  readonly at: Spot;
  readonly high: number;
  readonly spread: number;
  readonly turn: number;
}

/** 一棵修剪過的松樹，與撐著它的柱子、草繩：繩子從柱頂一圈拉到最低那兩層的枝梢。 */
function ropePine(parts: Parts, { low, rng }: Mason, { at: [x, z], high, spread, turn }: Pine): void {
  const foot = gardenSnow(x, z) - 0.3;
  const trunkAt = (t: number): Point => [x + 0.1 * spread * Math.sin(t * 5 + turn), foot + high * t, z + 0.08 * spread * Math.cos(t * 4.4 + turn)];
  const trunk = tapered(Array.from({ length: low ? 4 : 9 }, (_, index) => trunkAt((index / (low ? 3 : 8)) * 0.94)), 0.42, 0.09, PINE_BARK, low ? 5 : 9);
  parts.matte.push(tinge(trunk, (_x, y, _z, index) => 0.6 + 0.7 * noise(index * 0.7, y * 2.6, 5)));
  // 一層一層的枝：[多高, 伸多遠, 幾團]；同一層的高低、遠近、大小都不同，才像剪了幾十年的樹。
  const tiers = [[0.3, 1, 6], [0.5, 0.8, 5], [0.69, 0.56, 4], [0.87, 0.26, 2], [0.99, 0.03, 1]] as const;
  const cards: LeafCard[] = [];
  const tips: Point[] = [];
  tiers.forEach(([share, reach, count], tier) => {
    for (let index = 0; index < count; index += 1) {
      const angle = turn + (index / count) * Math.PI * 2 + tier * 1.1 + 0.6 * (rng() - 0.5);
      const far = spread * reach * (0.5 + 0.26 * rng());
      const root = trunkAt(share - 0.06);
      const size = (0.55 + 0.45 * reach) * (0.8 + 0.45 * rng());
      const [long, wide] = [0.34 * spread * size, 0.27 * spread * size];
      const middle = new Vector3(root[0] + Math.cos(angle) * far, foot + high * share + 0.13 * high * (rng() - 0.5) * (tier < 4 ? 1 : 0), root[2] + Math.sin(angle) * far);
      cards.push(...needlePad(middle, [long, wide], angle, low ? 8 : 40, rng));
      if (tier < 4) {
        const elbow: Point = [lerp(root[0], middle.x, 0.5), lerp(root[1], middle.y, 0.5) - 0.2 + 0.3 * rng(), lerp(root[2], middle.z, 0.5)];
        parts.matte.push(tapered([root, elbow, [middle.x, middle.y - 0.08, middle.z]], 0.14, 0.05, shade(PINE_BARK, 0.85), low ? 3 : 5, 'open'));
      }
      if (tier < 2) {
        tips.push([middle.x + Math.cos(angle) * long * 0.92, middle.y + 0.05, middle.z + Math.sin(angle) * long * 0.92]);
      }
      // 雪蓋住整團的上面，只露出邊上一圈松針。
      parts.gravel.push(snowDome({ low, rng }, [middle.x, middle.y - 0.08, middle.z], [0.92 * long, 0.88 * wide], 0.4 + 0.16 * rng(), 14, angle, CUSHION));
    }
  });
  parts.leaves.push(green(cards, NEEDLE));
  // 柱子立在樹幹旁邊，頂上紮著一束草。
  const [px, pz, top] = [x + 0.2, z + 0.12, foot + high * 1.3];
  parts.matte.push(rod([px, foot, pz], [px, top, pz], 0.15, 0.1, 0x8a6d48, low ? 4 : 8));
  parts.matte.push(turned([[0.13, 0], [0.3, 0.16], [0.13, 0.5], [0.2, 0.62], [0.1, 0.8], [0.02, 1.45]], px, top - 0.45, pz, STRAW, low ? 5 : 9));
  parts.gravel.push(snowCap({ low: true, rng }, [[px, top + 0.42, pz]], 0.3, 0.34));
  // 繩子一半拉到枝梢，一半綁在圍著樹的竹圈上。
  const hoop = (around: number): Point => {
    const angle = turn + around * Math.PI * 2;
    return [x + Math.cos(angle) * spread, foot + high * 0.27 + 0.07 * Math.sin(3 * angle), z + Math.sin(angle) * spread];
  };
  const [ropes, bends] = low ? [15, 12] : [34, 28];
  parts.matte.push(pipe(Array.from({ length: bends }, (_, index) => hoop(index / bends)), 0.05, 0x8a7448, low ? 3 : 4, 'joined'));
  for (let index = 0; index < ropes; index += 1) {
    const end = tips[index] ?? hoop((index - tips.length) / (ropes - tips.length));
    parts.matte.push(rod([px, top + 0.02, pz], end, 0.02, 0.02, shade(STRAW, 0.85 + 0.3 * rng()), 3));
  }
}

/** 兩棵松樹（擋住車的時候整組淡掉）。 */
export const ropePines = (parts: Parts, mason: Mason): void => {
  PINES.forEach((pine) => {
    ropePine(parts, mason, pine);
  });
};
/** 松樹佔的空間：擋不擋得住車用這兩個方塊判斷。 */
export const PINE_BLOCKS = PINES.map(({ at: [x, z], high, spread }) => {
  const reach = 0.8 * spread;
  return { x0: x - reach, x1: x + reach, back: z - reach, front: z + reach, base: 3, top: high + 3 };
});

// ── 雪見燈籠、石頭、杜鵑 ─────────────────────────────────────────────────

/** 由下往上一圈一圈的稜柱：outline 是 [半徑, 高]。 */
function faceted(outline: readonly Spot[], sides: number, turn: number, color: number): BufferGeometry {
  const corner = (index: number, [radius, y]: Spot): Vector3 => {
    const angle = turn + (index / sides) * Math.PI * 2;
    return new Vector3(radius * Math.cos(angle), y, radius * Math.sin(angle));
  };
  const heights = outline.map(([, y]) => y);
  const middle = new Vector3(0, (Math.min(...heights) + Math.max(...heights)) / 2, 0);
  const sidesOf = Array.from({ length: sides }, (_, index) => index);
  const last = outline[outline.length - 1] ?? [0, 0];
  const faces = outline.slice(1).flatMap((next, ring) => {
    const from = outline[ring] ?? next;
    return sidesOf.map((index) => [corner(index, from), corner(index + 1, from), corner(index + 1, next), corner(index, next)]);
  });
  return polygons([...faces, sidesOf.map((index) => corner(index, last)), sidesOf.map((index) => corner(index, outline[0] ?? last))], color, middle);
}

/** 雪見燈籠的紙窗（賞雪用的：四隻腳、很寬的笠）；離地多高。 */
const PAPER = 1.72;
export const LANTERN_LIGHT: Point = [LANTERN[0], gardenSnow(...LANTERN) + PAPER, LANTERN[1]];

function snowLantern(parts: Parts, mason: Mason, options: BuildingOptions): void {
  const { low } = mason;
  const [x, z] = LANTERN;
  const ground = gardenSnow(x, z);
  const put = (piece: BufferGeometry): BufferGeometry => piece.translate(x, ground, z);
  const legs = [0, 1, 2, 3].map((leg) => {
    const angle = Math.PI / 4 + (leg * Math.PI) / 2;
    const at = (radius: number, y: number): Point => [radius * Math.cos(angle), y, radius * Math.sin(angle)];
    return tapered(low ? [at(0.92, -0.2), at(0.5, 1.1)] : [at(0.94, -0.2), at(0.92, 0.35), at(0.78, 0.82), at(0.48, 1.12)], 0.15, 0.2, GRANITE, low ? 4 : 7, 'open');
  });
  parts.stone.push(
    ...legs.map(put),
    put(faceted([[0.62, 1.06], [0.74, 1.12], [0.74, 1.26], [0.58, 1.36]], 6, 0, shade(GRANITE, 1.05))),
    put(faceted([[0.46, 1.36], [0.46, 2.06]], 6, 0, shade(GRANITE, 0.95))),
    put(faceted([[1.16, 2.04], [1.3, 2.1], [1.28, 2.2], [0.72, 2.46], [0.24, 2.62], [0.2, 2.72]], 6, 0, shade(GRANITE, 1.08))),
  );
  // 六面糊著紙的小窗，燭光在下面。
  const paper = lampLight({ day: [0.66, 0.6, 0.5], night: [5.2, 2.9, 1.05], nightLow: [1.25, 0.82, 0.38] }, options);
  for (let side = 0; side < 6; side += 1) {
    const window = only(block(-0.165, 0.165, 1.46, 1.94, 0.39, 0.412, 0xffffff), 'front').rotateY(((side + 0.5) * Math.PI) / 3 + Math.PI / 6);
    parts.inside.push(put(tinge(glowing(window, paper), (_x, y) => lerp(1.15, 0.55, ramp(1.46, 1.94, y)))));
  }
  parts.gravel.push(snowDome(mason, [x, ground + 2.17, z], [1.2, 1.12], 0.95, 22));
}

/** 雪底下露出來的一圈（石頭、灌木裡面的暗處），一直到地面下。 */
const girth = (mound: Mound, low: boolean, color: number): BufferGeometry =>
  skin((low ? [-0.6, 0.1, 0.7] : [-0.6, 0, 0.16, 0.34, 0.52, 0.72]).map((up) =>
    Array.from({ length: low ? 7 : 16 }, (_, side) => moundAt(mound, (side / (low ? 7 : 16)) * Math.PI * 2, up))), color, 'open');

/** 半埋的石頭，與剪得圓圓矮矮的杜鵑：雪從頂上蓋下來，底下露出石頭或一圈葉子。 */
function mounds(parts: Parts, mason: Mason): void {
  const { low, rng } = mason;
  ROCKS.forEach(([x, z, radius], index) => {
    const rock: Mound = { at: [x, gardenSnow(x, z) - 0.2, z], half: [1.15 * radius, 0.9 * radius], high: 0.3 + 0.5 * radius, boxy: 0.92, rough: 1.1, seed: 40 + index };
    parts.stone.push(girth(rock, low, shade(GRANITE, 0.5 + 0.1 * (index % 3))));
    parts.gravel.push(moundSnow(mason, rock, [0.02, 0.66], 0.2 + 0.07 * radius));
  });
  const cards = AZALEAS.flatMap(([x, z, radius], index) => {
    const bush: Mound = { at: [x, gardenSnow(x, z) - 0.15, z], half: [radius, 0.9 * radius], high: 0.8 * radius, boxy: 0.95, rough: 0.5, seed: 50 + index };
    parts.matte.push(girth(bush, low, 0x2c3827));
    parts.gravel.push(moundSnow(mason, bush, [0.05, 0.55], 0.34));
    return Array.from({ length: low ? 13 : 105 }, (_, leaf): LeafCard => {
      const [angle, up] = [leaf * 2.39996, 0.5 * rng()];
      const out = new Vector3(Math.cos(angle), 0.2 + up, Math.sin(angle)).normalize();
      const side = new Vector3(rng() - 0.5, rng() - 0.5, rng() - 0.5).cross(out).normalize();
      const half = low ? 0.62 : 0.34;
      return {
        middle: moundAt(bush, angle, up, 0.04), across: side.clone().multiplyScalar(half), up: out.clone().cross(side).multiplyScalar(half),
        normal: out, light: () => 0.85 + 0.5 * up + 0.3 * rng(), warm: 0.04,
      };
    });
  });
  parts.leaves.push(green(cards, 0x5a6e46));
}

// ── 竹籬與山茶 ───────────────────────────────────────────────────────────

const [BAMBOO, TWINE, CAMELLIA] = [0x8d8160, 0x1b1a18, 0x4a6a44];

/** 建仁寺垣：一片一片直的竹片排滿，前面三道橫竹竿用黑繩紮著，上面蓋一根對剖的竹子。 */
function bambooFence(parts: Parts, { low, rng }: Mason): void {
  const { x0, x1, z, top } = FENCE;
  const count = Math.round((x1 - x0) / (low ? 0.9 : 0.21));
  const [positions, normals, colors, indices]: [number[], number[], number[], number[]] = [[], [], [], []];
  for (let slat = 0; slat < count; slat += 1) {
    const [from, to] = [lerp(x0, x1, slat / count), lerp(x0, x1, (slat + 1) / count)];
    const tone = new Color(BAMBOO).multiplyScalar(0.7 + 0.5 * rng()).lerp(new Color(0x6f7355), 0.4 * rng());
    const first = positions.length / 3;
    // 竹片中間鼓、兩邊貼著隔壁那一片。
    for (const [x, out, lean] of [[from, 0, -0.75], [(from + to) / 2, 0.05, 0], [to, 0, 0.75]] as const) {
      for (const y of [0, top - 0.1]) {
        positions.push(x, y, z + 0.1 - (low ? 0 : out));
        const normal = new Vector3(low ? 0 : lean, 0, -1).normalize();
        normals.push(...normal.toArray());
        const shaded = tone.clone().multiplyScalar((lean === 0 || low ? 1 : 0.6) * (y === 0 ? 0.55 : 1));
        colors.push(...shaded.toArray());
      }
    }
    indices.push(first, first + 1, first + 3, first, first + 3, first + 2, first + 2, first + 3, first + 5, first + 2, first + 5, first + 4);
  }
  const slats = meshOf(positions, normals, indices, 0xffffff);
  slats.getAttribute('color').array.set(colors);
  parts.matte.push(slats, only(block(x0, x1, 0, top - 0.1, z + 0.1, z + 0.22, 0x4a4332), 'back', 'up', 'left', 'right'));
  for (const y of [0.62, 1.72, 2.76]) {
    parts.matte.push(rod([x0, y, z + 0.02], [x1, y, z + 0.02], 0.075, 0.075, shade(BAMBOO, 1.12), low ? 4 : 7));
    for (let x = x0 + 1.4; x < x1 && !low; x += 2.9) {
      parts.matte.push(only(block(x - 0.045, x + 0.045, y - 0.1, y + 0.1, z - 0.08, z + 0.02, TWINE), 'back', 'up', 'down', 'left', 'right'));
    }
  }
  parts.matte.push(rod([x0, top - 0.08, z + 0.1], [x1, top - 0.08, z + 0.1], 0.13, 0.13, shade(BAMBOO, 1.05), low ? 5 : 9));
  for (let x = x0 + 0.1; x <= x1; x += (x1 - x0 - 0.2) / 6) {
    parts.matte.push(rod([x, 0, z + 0.14], [x, top + 0.2, z + 0.14], 0.17, 0.16, 0x33271d, low ? 5 : 9));
  }
}

/** 竹籬後面的山茶：深綠的葉子、零星的紅花，頂上的雪一段一段的。 */
function camellias(parts: Parts, mason: Mason): void {
  const { low, rng } = mason;
  const { x0, x1, z, back } = FENCE;
  // 跟竹籬差不多高：車倒進車格的時候，後面的鏡頭要從上面看得過去。
  const topAt = (x: number): number => 3.58 + 0.4 * (noise(x / 3.3, 4, 77) - 0.5);
  parts.matte.push(only(block(x0, x1, 0, 3.05, z + 0.85, back - 0.3, 0x18211a), 'front', 'back', 'left', 'right', 'up'));
  const count = low ? 90 : 420;
  parts.leaves.push(green(Array.from({ length: count }, (_, index): LeafCard => {
    const x = lerp(x0 + 0.3, x1 - 0.3, (index + rng()) / count);
    // 頂面、朝車格的一面、背面。
    const [turn, crown] = [rng(), topAt(x)];
    const [y, across, out] =
      turn < 0.5 ? [crown, lerp(z + 0.5, back - 0.2, rng()), new Vector3(0, 1, 0)]
      : turn < 0.84 ? [lerp(2.6, crown, rng()), z + 0.6, new Vector3(0, 0.4, -1)]
      : [lerp(0.6, crown, rng()), back, new Vector3(0, 0.4, 1)];
    const facing = out.clone().add(new Vector3(rng() - 0.5, rng() - 0.3, rng() - 0.5)).normalize();
    const side = new Vector3(rng() - 0.5, rng() - 0.5, rng() - 0.5).cross(facing).normalize();
    const half = (low ? 0.62 : 0.36) + 0.14 * rng();
    return {
      middle: new Vector3(x, y - 0.15 * rng(), across),
      across: side.clone().multiplyScalar(half),
      up: facing.clone().cross(side).multiplyScalar(half),
      normal: out.clone().normalize(),
      light: () => 0.7 + 0.4 * rng(),
      warm: 0.02,
    };
  }), CAMELLIA));
  for (let index = 0; index < (low ? 14 : 34); index += 1) {
    const x = lerp(x0 + 0.5, x1 - 0.5, rng());
    const [y, across] = rng() < 0.6 ? [topAt(x) + 0.12, z + 0.5] : [topAt(x) + 0.05, lerp(z + 0.5, back - 0.6, rng())];
    // 紅花瓣、黃花蕊。
    const flower = turned([[0.05, -0.05], [0.15, 0.05], [0.04, 0.02]], 0, 0, 0, 0x9c1f2b, low ? 4 : 6);
    parts.matte.push(flower.rotateX(-1 + 0.6 * rng()).rotateZ(0.8 * (rng() - 0.5)).translate(x, y, across));
  }
  for (let x = x0 + 0.4; x < x1 - 1.5;) {
    const long = Math.min(x1 - 0.4 - x, 2.2 + 5 * rng());
    const wide = 1.3 + 0.8 * rng();
    const middle = lerp(z + 0.55 + wide / 2, back - 0.2 - wide / 2, rng());
    const cushion = snowDome(mason, [x + long / 2, topAt(x + long / 2) - 0.12, middle], [0.55 * long, 0.55 * wide], 0.36 + 0.12 * rng(), 14, 0, CUSHION);
    parts.gravel.push(underLamp(cushion));
    x += long + 0.8 + 1.8 * rng();
  }
}

/** 停車格後面的竹籬、山茶與上面的雪：倒車的時候在鏡頭與車子中間，整組淡掉。 */
export function hedge(parts: Parts, mason: Mason): void {
  bambooFence(parts, mason);
  camellias(parts, mason);
  const cap: Point[] = Array.from({ length: 13 }, (_, index) => [lerp(FENCE.x0, FENCE.x1, index / 12), FENCE.top + 0.02, FENCE.z + 0.12]);
  parts.gravel.push(underLamp(snowCap(mason, cap, 0.44, 0.3)));
}
export const HEDGE_BLOCK = { x0: FENCE.x0, x1: FENCE.x1, back: FENCE.z, front: FENCE.back, top: 4.2 } as const;

/** 庭園的牆、雪、燈籠、石頭與杜鵑。 */
export function gardens(parts: Parts, mason: Mason, options: BuildingOptions): void {
  const { low } = mason;
  const { west, north, east, south, top } = GARDEN;
  parts.stone.push(...lowWall([west, south - 0.42], [east, south - 0.42], 0.84, top, mason));
  parts.gravel.push(snowCap(mason, [[west + 0.2, top - 0.02, south - 0.42], [64, top - 0.02, south - 0.42]], 0.94, 0.42));
  parts.gravel.push(cloth(low ? 9 : 34, low ? 4 : 14, (u, v) => {
    const [x, z] = [lerp(west - 0.05, east, u), lerp(north - 0.2, south - 0.7, v)];
    return new Vector3(x, gardenSnow(x, z), z);
  }, SNOW, false));
  snowLantern(parts, mason, options);
  mounds(parts, mason);
}
