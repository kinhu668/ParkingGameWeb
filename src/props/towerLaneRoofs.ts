// 5-6 窄巷兩側的房子（towerWest*.ts、towerEast*.ts）的外殼與屋頂：平屋頂與上面的東西、木造老房子的瓦屋頂、假的正面後面藏著的斜屋頂、樓房之間的鐵螺旋梯。
// 從街上只看得到頂端；俯視、空拍與遠鏡頭看得到全部。座標見 towerLaneKit.ts。單位是英尺。
import { PlaneGeometry, Vector3 } from 'three';
import { createRng } from '../core/rng';
import type { SignPainter } from './japanSigns';
import { tinted } from './lotProps';
import { flowerBush, type Span } from './mainSouthKit';
import { airUnit } from './neonKit';
import { bar, block, only, polygons, rod, shade, type Point } from './partShapes';
import { crate, rail, slab } from './plazaStores';
import { turned, washing, type Shop } from './riverShopsKit';
import { tank } from './riverShopsRoofs';
import { disc, louver, panel, tube } from './storefrontKit';
import { SLOT, type Lot, type Skin } from './towerLaneKit';
import { pipe } from './tubes';

const at = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);

// ── 平屋頂 ───────────────────────────────────────────────────────────────

/** 防水層：切成格子，牆腳積灰的地方暗，低的地方有積過水的痕跡。low 是一整片。 */
function membrane({ parts, low }: Shop, [x0, x1]: Span, [far, near]: Span, y: number, color: number): void {
  if (low) {
    parts.stone.push(only(block(x0, x1, y - 0.1, y, far, near, color), 'up'));
    return;
  }
  const [wide, deep, cell] = [x1 - x0, near - far, 2.4];
  const sheet = new PlaneGeometry(wide, deep, Math.round(wide / cell), Math.round(deep / cell)).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, y, (far + near) / 2);
  const rng = createRng(Math.round(wide * 97 + deep * 31) + (color % 977));
  const pools = [0, 1, 2].map(() => [x0 + wide * rng(), far + deep * rng(), 2 + 3.5 * rng()] as const);
  const [positions, colors] = [sheet.getAttribute('position'), tinted(sheet, color).getAttribute('color')];
  for (let index = 0; index < positions.count; index += 1) {
    const [x, z] = [positions.getX(index), positions.getZ(index)];
    const edge = Math.min(x - x0, x1 - x, z - far, near - z);
    const wet = pools.reduce((tone, [px, pz, reach]) => tone * (1 - 0.42 * Math.exp(-((x - px) ** 2 + (z - pz) ** 2) / reach ** 2)), 1);
    const tone = (1 - 0.42 * Math.exp(-edge / 1.5)) * (0.95 + 0.12 * rng()) * wet;
    colors.setXYZ(index, colors.getX(index) * tone, colors.getY(index) * tone, colors.getZ(index) * tone);
  }
  parts.stone.push(sheet);
}

interface Hull {
  readonly skin: Skin;
  readonly color: number;
  /** 防水層的顏色、女兒牆高出屋面多少、壓條的顏色。 */
  readonly deck: number;
  readonly parapet?: number;
  readonly cap?: number;
  /** 讓給電線桿的凹槽，從地面一直到牆頂（niche）。 */
  readonly slot?: Span;
}

/** 兩側與背面的牆、平屋頂：防水層往上翻到女兒牆的內側，牆頂一圈鋁壓條。正面的牆有門窗，各間自己做。回傳屋面多高。 */
export function hull(shop: Shop, { wide, top, deep }: Lot, { skin, color, deck, parapet = 1.6, cap = 0x9a9d99, slot: gap }: Hull): number {
  const { parts, low } = shop;
  parts[skin].push(only(block(0, wide, 0, top - 0.1, -deep, 0, color), 'left', 'right', 'back'));
  const [floor, under, thick, lip] = [top - parapet, top - 0.16, 0.5, 0.08];
  const [left, right, far, near] = [thick, wide - thick, thick - deep, -thick];
  const lining = shade(deck, 0.86);
  membrane(shop, [left, right], [far, near], floor, deck);
  parts.stone.push(
    only(block(left - 0.1, left, floor, under, far, near, lining), 'right'),
    only(block(right, right + 0.1, floor, under, far, near, lining), 'left'),
    only(block(left, right, floor, under, far - 0.1, far, lining), 'front'),
    only(block(left, right, floor, under, near, near + 0.1, lining), 'back'),
  );
  // 防水層底下的濕氣從這兩支不鏽鋼的小帽子出去。
  for (const [x, z] of low ? [] : ([[0.3, 0.62], [0.72, 0.36]] as const)) {
    parts.metal.push(tube(0.16, 0.16, 0.8, wide * x, floor, -deep * z, 0xa9aeac, 8), tube(0.06, 0.36, 0.26, wide * x, floor + 0.8, -deep * z, 0xb9bdbb, 9));
  }
  if (gap === undefined) {
    parts.trim.push(block(-0.05, wide + 0.05, under, top, near - lip, 0.12, cap));
  } else {
    const [from, to] = gap;
    const inner = near - lip;
    parts.trim.push(
      block(-0.05, from, under, top, inner, 0.12, cap), block(to, wide + 0.05, under, top, inner, 0.12, cap), block(from - 0.4, from, under, top, -SLOT, inner, cap),
      block(to, to + 0.4, under, top, -SLOT, inner, cap),
      block(from - 0.4, to + 0.4, under, top, -SLOT - 0.4, -SLOT, cap),
    );
  }
  parts.trim.push(
    block(-0.05, wide + 0.05, under, top, -deep - 0.05, far + lip, cap),
    block(-0.05, left + lip, under, top, far + lip, near - lip, cap),
    block(right - lip, wide + 0.05, under, top, far + lip, near - lip, cap),
  );
  return floor;
}

interface RoofThings {
  /** 樓梯間：左右、前後、多高、牆的顏色。 */
  readonly house?: readonly [x0: number, x1: number, back: number, front: number, high: number, color: number];
  readonly tank?: Span;
  /** 天線的位置與高度。 */
  readonly mast?: Point;
  /** 一排室外機：左邊那台的中心、前後、幾台。 */
  readonly units?: Point;
  /** 曬衣架：左右、前後；hang 是曬在上面的衣服。 */
  readonly rack?: readonly [x0: number, x1: number, z: number];
  readonly hang?: SignPainter;
  /** 木棧板與一排盆栽的左後角。 */
  readonly garden?: Span;
  /** 鐵皮的儲物櫃：左前角與顏色。 */
  readonly shed?: Point;
}

/** 屋頂的電視天線：桿子、橫樑、一根一根的振子。用鐵件而不是電線的材質畫，少一個網格。 */
function aerial({ parts, low }: Shop, x: number, y: number, z: number, tall: number): void {
  const [boom, steel] = [y + tall - 0.4, 0x8f9494];
  parts.metal.push(
    tube(0.06, 0.07, tall, x, y, z, steel, low ? 4 : 6), only(block(x - 1.2, x + 2.6, boom - 0.03, boom + 0.03, z - 0.03, z + 0.03, steel), 'front', 'back', 'up', 'down'),
  );
  for (let reach = -1.1; reach < 2.6; reach += low ? 1.8 : 0.52) {
    const half = 0.78 - 0.13 * reach;
    parts.metal.push(only(block(x + reach - 0.02, x + reach + 0.02, boom + 0.03, boom + 0.07, z - half, z + half, steel), 'left', 'right', 'up', 'down'));
  }
}

/** 屋頂的小花園：踩得發白的木棧板，後面一排高高低低的盆栽。 */
function garden({ parts, options }: Shop, x: number, y: number, z: number): void {
  const rng = createRng(Math.round(x * 31 - z * 17) + 5600);
  for (let row = 0; row < 7; row += 1) {
    parts.matte.push(only(block(x, x + 6, y + 0.14, y + 0.24, z + 0.56 * row, z + 0.56 * row + 0.48, shade(0xa08c74, 0.88 + 0.2 * rng())), 'up', 'front', 'left', 'right'));
  }
  for (let pot = 0; pot < 8; pot += 1) {
    const [px, pz, size] = [x + 0.1 + 0.84 * pot, z - 0.9 - 0.9 * rng(), 0.3 + 0.16 * rng()];
    parts.matte.push(tube(size, size * 0.72, size * 1.8, px, y, pz, [0xa65f42, 0x8f8b82, 0x4f5a5c, 0xb9744f][pot % 4] ?? 0xa65f42, 9));
    flowerBush(
      parts,
      {
        at: [px, y + size * 2.6, pz], radii: [size * 1.5, size * 1.5, size * 1.5], leaf: [0x56793c, 0x6f8f4a, 0x47683a][pot % 3] ?? 0x56793c,
        petals: [[0xd8405a, 0xf0dc8a, 0xe9d6dc][pot % 3] ?? 0xd8405a], eye: 0xe9c95a, heads: pot % 3 === 1 ? 6 : 0, size: 0.16, cards: 12,
      },
      options.detail, rng,
    );
  }
}

/** 屋頂上的東西。 */
export function roofThings(shop: Shop, deck: number, { house, tank: water, mast, units, rack, hang, garden: plot, shed }: RoofThings): void {
  const { parts, low, options } = shop;
  if (house !== undefined) {
    const [x0, x1, back, front, high, color] = house;
    const roof = deck + high;
    parts.stucco.push(only(block(x0, x1, deck, roof, back, front, color), 'front', 'back', 'left', 'right'));
    parts.stone.push(block(x0 - 0.3, x1 + 0.3, roof, roof + 0.32, back - 0.3, front + 0.3, 0xa7a59c));
    parts.trim.push(panel(x0 + 0.8, x0 + 3.5, deck + 0.3, deck + 6.5, front + 0.04, 0x87908c), slab(x0 + 0.5, x0 + 3.8, deck + 6.8, deck + 6.9, front, front + 1.2, 0x8d918e));
    if (x1 - x0 > 6) {
      louver(parts, x0 + 5.2, deck + 4.6, front, 1.5, 1.3, 0x9a9f9b, options.detail);
    }
  }
  if (water !== undefined && low) {
    parts.enamel.push(tube(1.7, 1.7, 5.6, water[0], deck, water[1], 0xc9c3a8, 7), disc(1.7, water[0], deck + 5.6, water[1], 0xbfb99e, 7));
  } else if (water !== undefined) {
    tank(shop, water[0], water[1], deck);
    parts.metal.push(only(block(water[0] + 0.5, water[0] + 0.72, deck + 0.14, deck + 0.34, water[1] + 1.5, water[1] + 8, 0x8f9492), 'up', 'left', 'right', 'front'));
  }
  if (mast !== undefined) {
    aerial(shop, mast[0], deck, mast[1], mast[2]);
  }
  if (units !== undefined) {
    const [x, z, count] = units;
    for (let index = 0; index < count; index += 1) {
      const here = x + index * 3.1;
      airUnit(shop, [here, deck + 0.3, z], false);
      if (!low) {
        // 包著白帶子的冷媒管往後走，鑽進一個防水的小盒子。
        parts.trim.push(
          only(block(here + 0.96, here + 1.14, deck + 0.1, deck + 0.28, z - 4.6, z + 0.2, 0xd2cdbd), 'up', 'left', 'right'),
          slab(here + 0.7, here + 1.4, deck, deck + 0.75, z - 5.3, z - 4.6, 0x9da2a0),
        );
      }
    }
    parts.stone.push(only(block(x - 1.6, x + (count - 1) * 3.1 + 1.6, deck, deck + 0.35, z + 0.1, z + 1.3, 0x86837a), 'front', 'left', 'right', 'up'));
  }
  if (shed !== undefined) {
    const [x, z, color] = shed;
    parts.enamel.push(crate(x, x + 5.4, deck + 0.2, deck + 6.1, z - 2.7, z, color), slab(x - 0.15, x + 5.55, deck + 6.1, deck + 6.3, z - 2.85, z + 0.2, shade(color, 0.82)));
    if (!low) {
      parts.trim.push(rail(x + 2.62, x + 2.76, deck + 0.4, deck + 5.9, z, z + 0.05, shade(color, 0.7)), rail(x + 2.3, x + 2.4, deck + 2.7, deck + 3.5, z, z + 0.06, 0x4a4f50));
    }
  }
  if (rack !== undefined && !low) {
    const [x0, x1, z] = rack;
    for (const x of [x0, x1]) {
      parts.metal.push(
        tube(0.07, 0.07, 6, x, deck, z, 0x8f9694, 6), tube(0.07, 0.07, 6, x, deck, z - 4, 0x8f9694, 6), slab(x - 0.05, x + 0.05, deck + 5.9, deck + 6, z - 4, z, 0x8f9694),
      );
    }
    for (const at of [z - 0.8, z - 3.2]) {
      parts.metal.push(only(block(x0 - 0.6, x1 + 0.6, deck + 6, deck + 6.08, at - 0.04, at + 0.04, 0xa9b6b8), 'front', 'back', 'up', 'down'));
    }
    if (hang !== undefined) {
      washing(shop, [x0 + 0.5, x1 - 0.5], deck + 5.9, z - 0.8, hang);
    }
  }
  if (plot !== undefined && !low) {
    garden(shop, plot[0], deck, plot[1]);
  }
}

// ── 斜屋頂 ───────────────────────────────────────────────────────────────

/** 一面斜坡：從簷口 [z, y] 到屋脊。瓦是一排壓一排，每一行鼓起一條；metal 是整片的鐵皮，一條一條的瓦棒。 */
function tiles({ parts, low }: Shop, [x0, x1]: Span, eave: Span, ridge: Span, color: number, metal = false): void {
  const [[z0, y0], [z1, y1]] = [eave, ridge];
  const rows = low || metal ? 1 : Math.round(Math.hypot(z1 - z0, y1 - y0) / 0.86);
  const [faces, tones]: [Vector3[][], number[]] = [[], []];
  // 後坡的簷口在後面：左右對調，面才朝上。
  const [left, right] = z0 > z1 ? [x0, x1] : [x1, x0];
  const on = (row: number, x: number, lift: number): Vector3 => at(x, y0 + ((y1 - y0) * row) / rows + lift, z0 + ((z1 - z0) * row) / rows);
  for (let row = 0; row < rows; row += 1) {
    faces.push(
      [on(row, left, 0.1), on(row, right, 0.1), on(row + 1, right, 0), on(row + 1, left, 0)],
      [on(row, left, -0.02), on(row, right, -0.02), on(row, right, 0.1), on(row, left, 0.1)],
    );
    tones.push(shade(color, 0.94 + 0.05 * ((row * 5) % 4)), shade(color, 0.6));
  }
  const skin = metal ? parts.metal : parts.stone;
  skin.push(polygons(faces, tones));
  const pitch = (metal ? 1.47 : 0.9) * (low ? 3 : 1);
  for (let x = x0 + pitch / 2; x < x1; x += pitch) {
    skin.push(only(bar([x, y0 + 0.13, z0], [x, y1 + 0.05, z1], metal ? 0.12 : 0.17, shade(color, 1.08)), 'up', 'left', 'right', 'front'));
  }
}

interface Gabled {
  readonly skin: Skin;
  readonly color: number;
  readonly tile: number;
  /** 前面的簷口多高；屋脊就是 lot.top。 */
  readonly eave: number;
}
/** 木造老房子的外殼：屋脊與巷子平行的瓦屋頂、兩側山牆、後牆；簷口底下是木板與椽子。正面的牆各間自己做到 eave。 */
export function gabled(shop: Shop, { wide, top, deep }: Lot, { skin, color, tile, eave }: Gabled): void {
  const { parts, low } = shop;
  const [middle, front, back, peak] = [-deep / 2, 1.05, -deep - 0.9, top - 0.3];
  const slope = (peak - eave) / -middle;
  const under = (z: number): number => (z > middle ? eave - slope * z : eave + slope * (z + deep));
  const side = (x: number): Vector3[] => [at(x, 0, 0), at(x, 0, -deep), at(x, under(-deep) - 0.05, -deep), at(x, peak - 0.05, middle), at(x, under(0) - 0.05, 0)];
  parts[skin].push(polygons([side(0).reverse(), side(wide)], color), only(block(0, wide, 0, eave, -deep, -0.02, color), 'back'));
  tiles(shop, [-0.2, wide + 0.2], [front, under(front) + 0.18], [middle, peak + 0.12], tile);
  tiles(shop, [-0.2, wide + 0.2], [back, under(back) + 0.18], [middle, peak + 0.12], tile);
  // 屋脊、簷口底下的木板、椽子、博風板。
  parts.stone.push(only(block(-0.3, wide + 0.3, peak + 0.02, top, middle - 0.42, middle + 0.42, shade(tile, 1.12)), 'front', 'back', 'left', 'right', 'up'));
  const [soffit, plank] = [0x6a5644, shade(0x6a5644, 0.8)];
  parts.matte.push(polygons(
    [[at(0, under(0) - 0.02, 0), at(wide, under(0) - 0.02, 0), at(wide, under(front) - 0.02, front - 0.05), at(0, under(front) - 0.02, front - 0.05)].reverse()], soffit,
  ));
  parts.matte.push(only(block(-0.2, wide + 0.2, under(front) - 0.12, under(front) + 0.14, front - 0.1, front, plank), 'front', 'down', 'back'));
  for (let x = 0.5; !low && x < wide; x += 1.5) {
    parts.matte.push(only(bar([x, under(0) - 0.12, 0], [x, under(front) - 0.12, front - 0.12], 0.17, plank), 'left', 'right', 'down'));
  }
  for (const x of [-0.12, wide + 0.12]) {
    parts.matte.push(
      only(bar([x, under(front) + 0.02, front], [x, peak - 0.05, middle], 0.34, plank), 'left', 'right', 'down', 'front'),
      only(bar([x, under(back) + 0.02, back], [x, peak - 0.05, middle], 0.34, plank), 'left', 'right', 'down', 'back'),
    );
  }
  // 簷溝與落水管。
  parts.metal.push(rod([-0.1, under(front) - 0.02, front - 0.12], [wide + 0.1, under(front) - 0.08, front - 0.12], 0.14, 0.14, 0x7a6a58, low ? 4 : 7));
}

interface FalseFront {
  readonly skin: Skin;
  readonly color: number;
  readonly tile: number;
  readonly metal?: boolean;
  /** 兩側的簷口多高。 */
  readonly eave: number;
  readonly cap?: number;
}
/** 看板建築的外殼：正面的牆一路高到 top，像一棟樓；從上面才看得到，後面是一間山牆朝著巷子的老房子。回傳屋脊多高。 */
export function falseFront(shop: Shop, { wide, top, deep }: Lot, { skin, color, tile, metal = false, eave, cap = 0x9a9d99 }: FalseFront): number {
  const { parts } = shop;
  const [middle, ridge, near, far] = [wide / 2, top - 1.5, 0.5, deep + 0.18];
  parts[skin].push(
    only(block(0, wide, 0, eave, -deep, 0, color), 'left', 'right'),
    polygons([[at(wide, 0, -deep), at(0, 0, -deep), at(0, eave, -deep), at(middle, ridge, -deep), at(wide, eave, -deep)]], color),
    only(block(0, wide, eave, top - 0.1, -0.55, 0, shade(color, 0.9)), 'left', 'right', 'back'),
  );
  parts.trim.push(block(-0.05, wide + 0.05, top - 0.16, top, -0.62, 0.12, cap));
  for (const [facing, x, span] of [[90, wide, [near, far]], [270, 0, [-far, -near]]] as const) {
    turned(shop, facing, [x, 0, 0], (side) => {
      tiles(side, span, [0.2, eave], [-middle, ridge], tile, metal);
    });
  }
  parts[metal ? 'metal' : 'stone'].push(only(block(middle - 0.42, middle + 0.42, ridge - 0.1, ridge + 0.3, -far, -near, shade(tile, 1.12)), 'back', 'left', 'right', 'up'));
  return ridge + 0.3;
}

// ── 正面的鐵件 ───────────────────────────────────────────────────────────

/** 鐵的螺旋梯：中間一根柱子、一階一階的扇形踏板、外圈的扶手與細桿。(x, z) 是柱心；從地坪爬到 high。 */
export function spiralStair({ parts, low }: Shop, [x, z]: Span, radius: number, [from, high]: Span, color: number): void {
  const [each, turn] = [0.68, 0.46];
  const steps = Math.floor((high - from) / each);
  const around = (index: number, r: number, y: number): Point => [x + r * Math.cos(index * turn + 0.6), y, z + r * Math.sin(index * turn + 0.6)];
  parts.metal.push(tube(0.16, 0.16, high - from + 3.2, x, from, z, color, low ? 5 : 9));
  for (let step = 0; step < steps; step += 1) {
    const y = from + each * (step + 1);
    const [a, b, c, d] = [around(step, 0.12, y), around(step, radius, y), around(step + 1.12, radius, y), around(step + 1.12, 0.12, y)].map((point) => at(...point));
    if (a === undefined || b === undefined || c === undefined || d === undefined) {
      continue;
    }
    const drop = (corner: Vector3): Vector3 => corner.clone().setY(y - 0.13);
    parts.metal.push(polygons(
      [[d, c, b, a], [drop(a), drop(b), drop(c), drop(d)], [drop(b), drop(a), a, b], [drop(c), drop(b), b, c], [drop(d), drop(c), c, d]], shade(color, 0.92 + 0.05 * (step % 3)),
    ));
    if (!low || step % 3 === 0) {
      parts.metal.push(rod(around(step + 0.5, radius - 0.05, y), around(step + 0.5, radius - 0.05, y + 2.95), 0.035, 0.035, color, 4));
    }
  }
  parts.metal.push(pipe(Array.from({ length: steps + 1 }, (_, step) => around(step + 0.5, radius - 0.05, from + each * (step + 1) + 2.95)), 0.07, color, low ? 3 : 5, 'open'));
}

/** 銅板一片一片斜斜地貼成菱形，長了綠鏽：昭和初年的「看板建築」。 */
export function copperScales(
  { parts, low }: Shop, [x0, x1, y0, y1]: readonly [number, number, number, number], holes: readonly (readonly [number, number, number, number])[], z: number,
): void {
  const [wide, tall] = low ? [2.4, 2] : [1.2, 1];
  const [faces, tones]: [Vector3[][], number[]] = [[], []];
  const greens = [0x6f9a86, 0x5f8a78, 0x7aa38c, 0x688f80, 0x5a7d6a, 0x86a890];
  const area = (a: Vector3, b: Vector3, c: Vector3): number => new Vector3().subVectors(b, a).cross(new Vector3().subVectors(c, a)).length();
  for (let row = 0, y = y0 - tall / 2; y < y1; row += 1, y += tall / 2) {
    for (let index = 0, x = x0 - (row % 2) * (wide / 2); x < x1 + wide / 2; index += 1, x += wide) {
      const clip = (px: number, py: number, lift: number): Vector3 => at(Math.min(x1, Math.max(x0, px)), Math.min(y1, Math.max(y0, py)), z + lift);
      const inHole = holes.some(([h0, h1, k0, k1]) => x > h0 - wide * 0.4 && x < h1 + wide * 0.4 && y > k0 - tall * 0.4 && y < k1 + tall * 0.4);
      const [down, right, up, left] = [clip(x, y - tall / 2, 0.05), clip(x + wide / 2, y, 0.025), clip(x, y + tall / 2, 0), clip(x - wide / 2, y, 0.025)];
      // 邊上被切掉一半的只剩三個角：四個角裡有三個在一條線上的不要。
      if (!inHole && area(down, right, up) > 1e-3 && area(down, up, left) > 1e-3) {
        faces.push([down, right, up, left]);
        tones.push(shade(greens[(index * 7 + row * 5) % 6] ?? 0x6f9a86, 0.92 + 0.04 * ((index + row * 3) % 5)));
      }
    }
  }
  parts.metal.push(polygons(faces, tones));
}
