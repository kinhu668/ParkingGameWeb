// 店家每天在用的東西：平板推車與停車架、散裝覆土的料倉、拖板車、特價牌、水管捲盤、雨水桶、爬藤架。都在車道外面。單位是英尺。
import { Vector3, type BufferGeometry } from 'three';
import { createRng } from '../core/rng';
import type { VehicleDetail } from '../render/quality';
import { arc, turned } from './alleyKit';
import { grain, timber } from './backyardHouses';
import { cloth } from './furnitureShapes';
import { GRAVEL_Y } from './nurseryBenches';
import { BLACK_PLASTIC, CREAM, FERN_GREEN, GALVANISED, placed, shadeOf, type Look, type NurseryParts } from './nurseryKit';
import { looseBag } from './nurseryPallets';
import { bedding, canTree, FLOWERS, plasticCan } from './nurseryPlants';
import { block, only, polygons, prism, rod, shade, type Point } from './partShapes';
import { lettering } from './signLetters';
import { disc, tube } from './storefrontKit';
import { pipe } from './tubes';

const [STEEL_GREEN, JACK_RED, RUBBER, HOSE] = [0x2f5a3e, 0xa03c28, 0x25282a, 0x3b7145];

/** 輪子：軸朝 Z。 */
const wheel = (x: number, y: number, z: number, radius: number, width: number, { detail }: Look): BufferGeometry =>
  rod([x, y, z - width / 2], [x, y, z + width / 2], radius, radius, RUBBER, detail === 'low' ? 7 : 10);

// ── 推車 ─────────────────────────────────────────────────────────────────

/** 平板推車的面有多高。 */
const DECK = 1.02;

/** 平板推車：鋼架、合板的面、四個輪子、後面一個把手；車頭朝 +X。 */
function flatbedCart(parts: NurseryParts, look: Look): void {
  const { detail, rng } = look;
  const low = detail === 'low';
  parts.wood.push(timber([-2.3, 2.3], [DECK - 0.06, DECK], [-1.1, 1.1], 0x8f785a, rng));
  parts.metal.push(only(block(-2.36, 2.36, 0.82, 0.97, -1.16, 1.16, STEEL_GREEN), 'front', 'back', 'left', 'right', 'down'));
  for (const z of [-0.95, 0.95]) {
    for (const x of [-1.7, 1.7]) {
      parts.trim.push(wheel(x, 0.31, z, 0.3, 0.15, look));
      parts.metal.push(only(block(x - 0.11, x + 0.11, 0.4, 0.83, z - 0.13, z + 0.13, GALVANISED), 'front', 'back', 'left', 'right'));
    }
  }
  // 把手是一根彎成 ∩ 形的管子，中間兩道橫桿。
  parts.metal.push(pipe([[-2.3, 0.9, -1], [-2.43, 3.05, -1], [-2.47, 3.3, -0.8], [-2.47, 3.3, 0.8], [-2.43, 3.05, 1], [-2.3, 0.9, 1]], 0.055, STEEL_GREEN, low ? 3 : 6));
  for (const y of low ? [] : [1.7, 2.5]) {
    parts.metal.push(rod([-2.36, y, -1], [-2.36, y, 1], 0.035, 0.035, STEEL_GREEN, 4, 0.01));
  }
}

/** 走道上的兩台：一台客人剛挑好的花與一棵茶花，一台載了三袋土。停車架裡再停兩台。 */
function carts(parts: NurseryParts, look: Look): void {
  const { detail, rng } = look;
  const low = detail === 'low';
  placed(parts, 0.09, [31.4, 0, 3.4], (side) => {
    flatbedCart(side, look);
    for (const [x, kind] of [[0.45, FLOWERS.marigold], [1.62, FLOWERS.petunia]] as const) {
      side.trim.push(only(block(x - 0.5, x + 0.5, DECK, DECK + 0.2, -0.98, 0.98, BLACK_PLASTIC), 'front', 'back', 'left', 'right', 'up'));
      bedding(side, [x - 0.52, x + 0.52], [-1, 1], DECK + 0.16, kind, look, 0.62);
    }
    // 矮的：跟車鏡頭從這上面看車，高過 4 ft 就擋住了。
    canTree(side, [-1.25, plasticCan(side, -1.25, 0.2, DECK, 0.5, 0.95, detail), 0.2], 'camellia', 1.7, look);
  });
  placed(parts, -0.42, [-9.4, 0, 3.6], (side) => {
    flatbedCart(side, look);
    looseBag(side, 'soil', new Vector3(-0.85, DECK, 0), 1.5, look);
    looseBag(side, 'soil', new Vector3(0.62, DECK, 0.03), 1.64, look);
    looseBag(side, 'bark', new Vector3(-0.2, DECK + 0.4, 0.05), 0.12, look);
  });
  const [x0, x1] = [49.4, 59.6];
  for (const x of [x0 + 2.7, x0 + 7.6]) {
    placed(parts, Math.PI + 0.05 * (rng() - 0.5), [x, GRAVEL_Y, -4.2 + 0.2 * (rng() - 0.5)], (side) => flatbedCart(side, look));
  }
  // 停車架：兩道鋼管欄杆。
  const sides = low ? 4 : 6;
  for (const z of [-5.8, -2.6]) {
    for (const x of [x0, (x0 + x1) / 2, x1]) {
      parts.rust.push(rod([x, 0, z], [x, 3.1, z], 0.08, 0.08, GALVANISED, sides, 0.02));
    }
    for (const y of [1.6, 3.1]) {
      parts.rust.push(rod([x0, y, z], [x1, y, z], 0.07, 0.07, GALVANISED, sides, 0.02));
    }
  }
}

/** 拖板車：卸完貨停在走道上，叉子放到底。叉子朝 −X，把手朝 +X。 */
function palletJack(parts: NurseryParts, look: Look): void {
  const low = look.detail === 'low';
  placed(parts, 0.2, [24.2, 0, 3.7], (side) => {
    for (const z of [-0.6, 0.6]) {
      side.metal.push(prism([[-2.3, z + 0.09], [-2.02, z + 0.25], [1.7, z + 0.27], [1.7, z - 0.27], [-2.02, z - 0.25], [-2.3, z - 0.09]], 0.12, 0.28, JACK_RED));
      side.trim.push(wheel(-1.8, 0.12, z, 0.12, 0.3, look));
    }
    // 叉子後面的橫樑與兩根斜撐，夾著油壓缸。
    side.metal.push(only(block(1.62, 1.9, 0.14, 0.86, -0.87, 0.87, JACK_RED), 'front', 'back', 'left', 'right', 'up'));
    for (const z of [-1, 1]) {
      side.metal.push(rod([1.76, 0.8, z * 0.72], [1.95, 1.66, z * 0.17], 0.08, 0.07, JACK_RED, low ? 3 : 5, 0.02));
      side.trim.push(wheel(2.2, 0.3, z * 0.14, 0.3, 0.19, look));
    }
    side.metal.push(tube(0.17, 0.21, 1, 2.16, 0.6, 0, shade(JACK_RED, 0.8), low ? 6 : 10), disc(0.17, 2.16, 1.6, 0, shade(JACK_RED, 0.8), low ? 6 : 10));
    side.rust.push(rod([2.16, 1.6, 0], [2.16, 1.86, 0], 0.08, 0.08, GALVANISED, 6));
    side.trim.push(rod([2.2, 1.35, 0], [2.92, 3.42, 0], 0.075, 0.06, 0x2c2f2e, low ? 4 : 6));
    side.trim.push(pipe([[2.92, 3.42, 0], [2.98, 3.6, -0.3], [3.08, 3.88, -0.36], [3.18, 4.12, -0.26], [3.2, 4.18, 0], [3.18, 4.12, 0.26], [3.08, 3.88, 0.36], [2.98, 3.6, 0.3]], 0.045, 0x2c2f2e, low ? 3 : 5, 'joined'));
  });
}

// ── 散裝的覆土 ───────────────────────────────────────────────────────────

/** 一塊 2 ft 高的混凝土塊：上緣是倒角；頂上那一層的還看得到吊裝的鋼筋環。 */
function ecoBlock(parts: NurseryParts, [x0, x1]: readonly [number, number], [z0, z1]: readonly [number, number], y: number, ring: boolean, { detail, rng }: Look): void {
  const cut = 0.1;
  const level = (inset: number, at: number): Vector3[] => [new Vector3(x0 + inset, at, z1 - inset), new Vector3(x1 - inset, at, z1 - inset), new Vector3(x1 - inset, at, z0 + inset), new Vector3(x0 + inset, at, z0 + inset)];
  const rings = [level(0, y), level(0, y + 2 - cut), level(cut, y + 1.99)];
  const faces = rings.slice(1).flatMap((over, row) => {
    const under = rings[row] ?? over;
    return under.map((corner, index) => {
      const next = (index + 1) % 4;
      return [corner, under[next] ?? corner, over[next] ?? corner, over[index] ?? corner];
    });
  });
  parts.stone.push(polygons([...faces, rings[2] ?? []], shadeOf(0x9d978b, rng, 0.1)));
  if (ring && detail === 'high') {
    parts.rust.push(pipe(arc(0, 0, 0, 0.17, 0, 180, 5), 0.028, 0x7a6a5c, 4, 'open').translate((x0 + x1) / 2, y + 1.98, (z0 + z1) / 2));
  }
}

/** 一格裡的一堆：靠著後牆（x = back），往外照安息角斜下來，有一邊剛被鏟掉一塊；中間的腳灑到料倉外面。 */
function heap(parts: NurseryParts, back: number, [z0, z1]: readonly [number, number], color: number, high: number, { detail, rng }: Look): void {
  const [columns, rows] = detail === 'low' ? [6, 4] : [14, 13];
  const phase = 5 * rng();
  const at = (u: number, v: number): Vector3 => {
    const toe = back - 6.6 - 2.9 * Math.sin(Math.PI * v) ** 0.7 + 0.3 * Math.sin(v * 7 + phase);
    const [x, z] = [toe - 0.1 + u * (back - toe + 0.1), z1 + v * (z0 - z1)];
    const scooped = 1.1 * Math.exp(-(((v - 0.36) / 0.2) ** 2)) * Math.exp(-(((x - toe - 2.4) / 1.6) ** 2));
    const slope = 0.74 * (x - toe) - scooped;
    const lumps = 0.07 * Math.sin(x * 3.1 + phase) * Math.sin(z * 3.7 + phase) + 0.05 * Math.sin(x * 7.3 + z * 5.1);
    const body = slope <= 0 ? 0 : high * (1 - Math.exp(-((slope / high) ** 1.6) * 1.5));
    return new Vector3(x, GRAVEL_Y + 0.02 + body + lumps * Math.min(1, body * 2), z);
  };
  parts.gravel.push(cloth(columns, rows, at, color, false));
}

/** 牌子上的價錢：大的是元、右上角小的是分。 */
function price(parts: NurseryParts, [dollars, cents]: readonly [string, string], [x, y, z]: Point, height: number, color: number): void {
  const wide = dollars.length * height * 0.55;
  parts.matte.push(
    lettering(dollars, { x: x - 0.2 * height, y, z, height, depth: 0, color }, 'low'),
    lettering(cents, { x: x + wide * 0.5 + 0.2 * height, y: y + height * 0.5, z, height: height * 0.5, depth: 0, color, tracking: 0.04 }, 'low'),
  );
}

/** 兩格料倉，開口朝西（推車的路）：下層的牆長、上層的短一塊；後牆的縫和側牆錯開。 */
function bulkBins(parts: NurseryParts, look: Look): void {
  const [west, east, base] = [50.6, 60.2, GRAVEL_Y - 0.03];
  const walls = [-7.9, -15.4, -22.9] as const;
  for (const z of walls) {
    ecoBlock(parts, [west, west + 5.97], [z - 1, z + 1], base, false, look);
    ecoBlock(parts, [west + 6, east], [z - 1, z + 1], base, false, look);
    ecoBlock(parts, [west + 1.9, east - 2.03], [z - 1, z + 1], base + 2, true, look);
  }
  const back = [walls[0] + 1, walls[2] - 1] as const;
  const long = (back[0] - back[1]) / 3;
  for (let index = 0; index < 3; index += 1) {
    ecoBlock(parts, [east - 2, east], [back[0] - (index + 1) * long + 0.03, back[0] - index * long], base + 2, true, look);
  }
  for (const [index, [color, high, accent, cost]] of ([[0x6e4229, 3.7, 0xa3231c, ['38', '50']], [0x2b221b, 3.2, 0x2c5a3a, ['45', '00']]] as const).entries()) {
    const [z1, z0] = [(walls[index] ?? 0) - 1, (walls[index + 1] ?? 0) + 1];
    ecoBlock(parts, [east - 2, east], [z0 + 0.02, z1 - 0.02], base, false, look);
    heap(parts, east - 2, [z0, z1], color, high, look);
    // 後牆上的價錢牌：兩根角材夾著一塊板子。
    const middle = (z0 + z1) / 2;
    placed(parts, -Math.PI / 2, [east - 1.2, base + 3.9, middle], (side) => {
      for (const x of [-0.7, 0.7]) {
        side.wood.push(timber([x - 0.07, x + 0.07], [0, 2.7], [-0.12, 0], 0x9a7f5a, look.rng));
      }
      side.matte.push(only(block(-1.25, 1.25, 1.05, 2.75, 0, 0.06, CREAM), 'front', 'back', 'left', 'right', 'up', 'down'), only(block(-1.25, 1.25, 2.3, 2.75, 0.06, 0.09, accent), 'front', 'down'));
      price(side, cost, [-0.15, 1.3, 0.09], 0.76, 0x2b2a28);
    });
  }
  // 靠在中間那道牆頭上的平鏟。
  const z = walls[1] + 0.35;
  parts.wood.push(rod([49.98, 1.1, z], [51.22, 4.9, z], 0.055, 0.05, 0xa88a5c, look.detail === 'low' ? 4 : 6));
  parts.metal.push(
    rod([51.22, 4.9, z - 0.24], [51.22, 4.9, z + 0.24], 0.06, 0.06, 0x2c2f2e, 5),
    block(-0.42, 0.42, 0, 1.15, -0.02, 0.02, 0x8a8f8c).rotateY(-Math.PI / 2).rotateZ(-0.315).translate(49.64, GRAVEL_Y, z),
  );
}

// ── 牌子 ─────────────────────────────────────────────────────────────────

/** 小路口上的特價牌，朝車道：柱子埋在地裡，柱腳各圍著半個種了花的橡木桶；下半是三種貨的袋子和價錢。 */
function soilSign(parts: NurseryParts, text: string, look: Look): void {
  const { detail, rng } = look;
  // 人從兩根柱子中間走過去：板子的下緣要高過 80 吋。這麼高、又在走道後面，也擋不到跟車鏡頭。
  const [x, z, under] = [3, -0.7, 6.75];
  const sides = detail === 'low' ? 7 : 12;
  for (const at of [x - 2.85, x + 2.85]) {
    parts.wood.push(
      timber([at - 0.16, at + 0.16], [0, under + 2.6], [z - 0.16, z + 0.16], 0x8a6a48, rng),
      grain(turned([[0.74, 0], [0.86, 0.6], [0.9, 1.2], [0.8, 1.2]], at, GRAVEL_Y, z, 0x86684a, sides), Math.PI / 2, rng),
    );
    parts.trim.push(tube(0.81, 0.785, 0.12, at, 0.2, z, 0x3a3c3a, sides), tube(0.905, 0.89, 0.12, at, 0.98, z, 0x3a3c3a, sides));
    parts.matte.push(disc(0.84, at, 1.14, z, 0x33261b, sides));
    bedding(parts, [at - 0.74, at + 0.74], [z - 0.74, z + 0.74], 1.14, FLOWERS.geranium, look, detail === 'low' ? 0.75 : 1.2);
  }
  const face = z + 0.26;
  for (let board = 0; board < 3; board += 1) {
    parts.wood.push(timber([x - 3.1, x + 3.1], [under + 0.8 * board, under + 0.8 * board + 0.78], [z + 0.16, face], CREAM, rng));
  }
  parts.matte.push(only(block(x - 3, x + 3, under + 1.5, under + 2.3, face, face + 0.03, FERN_GREEN), 'front', 'up', 'down', 'left', 'right'));
  parts.letters.push(lettering(text, { x, y: under + 1.64, z: face + 0.04, height: 0.52, depth: 0, color: CREAM, tracking: 0.12 }, detail));
  const wares = [[0x2a6133, 0xcfc294, ['3', '99']], [0x664330, 0xc9b88e, ['4', '49']], [0x2c587c, 0xe4dfd2, ['5', '99']]] as const;
  for (const [index, [film, ink, cost]] of wares.entries()) {
    const left = x - 2.42 + index * 1.98;
    // 袋子：兩頭收窄的枕頭，中間一塊橢圓的標籤，上下兩道封口。
    const outline = [[-0.3, 0], [0.3, 0], [0.36, 0.14], [0.36, 0.86], [0.3, 1], [-0.3, 1], [-0.36, 0.86], [-0.36, 0.14]] as const;
    const pillow = outline.map(([u, v]) => new Vector3(left + 1.08 * u, under + 0.23 + 1.08 * v, face + 0.02));
    const label = Array.from({ length: 12 }, (_, step) => new Vector3(left + 0.27 * Math.cos(step * 0.5236), under + 0.81 + 0.24 * Math.sin(step * 0.5236), face + 0.04));
    const seal = (y: number): Vector3[] => [[-0.32, 0], [0.32, 0], [0.32, 0.05], [-0.32, 0.05]].map(([u = 0, v = 0]) => new Vector3(left + u, y + v, face + 0.04));
    parts.matte.push(polygons([pillow, label, seal(under + 0.29), seal(under + 1.2)], [film, ink, shade(film, 1.5), shade(film, 1.5)]));
    price(parts, cost, [left + 0.78, under + 0.37, face + 0.02], 0.72, 0xa3231c);
  }
}

// ── 水管、水桶、爬藤架 ───────────────────────────────────────────────────

/** 有輪子的水管捲盤：綠水管拖在碎石上，頭上接著澆水的長槍。 */
function hoseReel(parts: NurseryParts, look: Look): void {
  const low = look.detail === 'low';
  const [x, z] = [37.4, -3.4];
  placed(parts, 0.5, [x, GRAVEL_Y, z], (side) => {
    // 捲盤的軸沿著 X；一圈一圈的水管是有稜的滾筒。
    const coils = low ? 3 : 7;
    const ridges = Array.from({ length: coils * 2 + 1 }, (_, index) => [index % 2 === 0 ? 0.56 : 0.65, -0.55 + (index / (coils * 2)) * 1.1] as const);
    const drum = (outline: readonly (readonly [number, number])[], color: number): BufferGeometry => turned(outline, 0, 0, 0, color, low ? 9 : 18).rotateZ(Math.PI / 2).translate(0, 1.15, 0);
    side.trim.push(drum(ridges, HOSE));
    for (const at of [-0.6, 0.6]) {
      side.enamel.push(drum([[0.02, at - 0.03], [0.82, at - 0.03], [0.82, at + 0.03], [0.02, at + 0.03]], shade(STEEL_GREEN, 1.1)));
      side.metal.push(pipe([[at * 1.25, 0.08, 0.95], [at * 1.25, 1.15, 0], [at * 1.25, 3.05, -0.75], [at * 1.05, 3.2, -0.85], [0, 3.2, -0.85]], 0.045, STEEL_GREEN, low ? 3 : 5, 'open'));
      side.trim.push(rod([at * 1.35, 0.42, -0.55], [at * 1.62, 0.42, -0.55], 0.42, 0.42, RUBBER, low ? 8 : 14));
      side.metal.push(rod([at * 1.25, 0.42, -0.55], [at * 1.25, 1.15, 0], 0.045, 0.045, STEEL_GREEN, 4, 0.02));
    }
    side.metal.push(pipe([[0.7, 1.15, 0], [0.98, 1.15, 0], [1, 1.5, 0.12], [1.22, 1.5, 0.12]], 0.035, GALVANISED, 4));
  });
  // 拖在地上的那一段，鬆鬆地彎過去。
  const steps = low ? 9 : 34;
  const lying = Array.from({ length: steps + 1 }, (_, index): Point => {
    const t = index / steps;
    return [x + 0.3 + 1.5 * Math.sin(t * 7.2) * t ** 0.6 - 0.7 * t, GRAVEL_Y + 0.05 + 1.4 * Math.max(0, 1 - t * 12), z - 0.5 - 8.2 * t + 0.5 * Math.sin(t * 13)];
  });
  parts.trim.push(pipe(lying, 0.05, HOSE, low ? 3 : 5));
  const end = lying[steps] ?? [x, GRAVEL_Y, z];
  parts.rust.push(rod(end, [end[0] - 1.5, GRAVEL_Y + 0.1, end[2] - 2], 0.03, 0.03, GALVANISED, 4), rod([end[0] - 1.5, GRAVEL_Y + 0.1, end[2] - 2], [end[0] - 1.6, GRAVEL_Y + 0.11, end[2] - 2.13], 0.05, 0.12, GALVANISED, 6));
}

/** 溫室的落水管接到雨水桶。 */
function rainBarrel(parts: NurseryParts, { detail }: Look): void {
  const [x, z, color, sides] = [2.6, -25.7, 0x31503c, detail === 'low' ? 8 : 16];
  parts.trim.push(turned([[0.82, 0], [0.92, 0.7], [0.96, 1.4], [0.92, 2.2], [0.84, 2.9]], x, GRAVEL_Y, z, color, sides));
  for (const y of [0.75, 2.1]) {
    parts.trim.push(tube(0.97, 0.97, 0.13, x, y, z, shade(color, 1.2), sides));
  }
  parts.matte.push(disc(0.83, x, GRAVEL_Y + 2.86, z, 0x131a1d, sides));
  parts.metal.push(pipe([[4.1, 3.9, -26.68], [3.5, 3.55, -26.4], [2.95, 3.3, -26.05], [2.8, 2.9, -25.9]], 0.1, 0x9fa5a0, detail === 'low' ? 4 : 6));
}

/** 扇形的爬藤架，一疊靠在玻璃溫室的牆腳。 */
function trellises(parts: NurseryParts, { detail, rng }: Look): void {
  const wood = 'front' as const;
  for (const [index, lean] of (detail === 'low' ? [0] : [0, 0.12, 0.26]).entries()) {
    const settle = (piece: BufferGeometry): BufferGeometry => piece.rotateX(-0.09).translate(27.6 + index * 0.5, GRAVEL_Y, -26.2 + lean);
    for (let slat = -3; slat <= 3; slat += 1) {
      parts.wood.push(settle(timber([-0.04, 0.04], [0, 6 - 0.12 * Math.abs(slat)], [-0.03, 0.03], 0xa07a50, rng, wood, 'left', 'right').rotateZ(-0.11 * slat)));
    }
    for (const y of [1.6, 3, 4.6]) {
      parts.wood.push(settle(timber([-0.34 * y - 0.1, 0.34 * y + 0.1], [y - 0.04, y + 0.04], [0.03, 0.07], 0x8f6a44, rng, wood, 'up')));
    }
  }
}

export function clutter(parts: NurseryParts, soil: string, detail: VehicleDetail): void {
  const look: Look = { detail, rng: createRng(0x4a71) };
  rainBarrel(parts, look);
  trellises(parts, look);
  bulkBins(parts, look);
  hoseReel(parts, look);
  carts(parts, look);
  soilSign(parts, soil, look);
  palletJack(parts, look);
}
