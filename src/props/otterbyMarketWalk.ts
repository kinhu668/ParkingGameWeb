// 4-1 超市門前走道上的東西：南瓜與乾草捆、西瓜、一箱一箱的柑橘、階梯花架、一排推車、冰櫃、瓦斯桶、長椅、報紙箱、腳踏車。
// 都靠著玻璃擺（z 不超過 4），外面留 6 ft 以上給人走；右邊從坡道到門口的那一段空著。單位是英尺。
import { SphereGeometry, Vector3 } from 'three';
import type { Rng } from '../core/rng';
import { signText } from '../level/environmentSigns';
import type { VehicleDetail } from '../render/quality';
import { createAlleyParts, type AlleyParts } from './alleyKit';
import { grain, tinge } from './backyardHouses';
import { bikeRack } from './bikeRack';
import { cartRow } from './clubFront';
import { createFurnitureParts, oval, skin } from './furnitureShapes';
import { pick } from './interiorKit';
import { tinted } from './lotProps';
import { flowerBush } from './mainSouthKit';
import { GLASS_Z, price, type Span } from './otterbyMarketKit';
import { block, lerp, mixed, only, polygons, rod, shade } from './partShapes';
import { lettering } from './signLetters';
import { iceChest } from './storefront';
import { addParts, bench, litterBin, newspaperBox, propaneCage, tube, type BuildingOptions } from './storefrontKit';

type Point = readonly [x: number, y: number, z: number];

const UP = new Vector3(0, 1, 0);
const [KRAFT, STRAW, TIMBER] = [0xa88758, 0xcaa65c, 0x9a7a52];

/** 套件裡的擺設，位置照正面的牆在 z = 0 做的：往玻璃靠 back 那麼多。 */
function against(parts: AlleyParts, back: number, build: (group: AlleyParts) => void): void {
  const group = createAlleyParts();
  build(group);
  addParts(parts, group, (piece) => piece.translate(0, 0, back));
}

/** 插在貨裡的價目牌：一根細棍子上一張卡片，只有數字。 */
function priceCard(parts: AlleyParts, x: number, y: number, z: number, amount: number, detail: VehicleDetail): void {
  parts.matte.push(
    only(block(x - 0.02, x + 0.02, y, y + 0.6, z - 0.02, z + 0.02, 0x6b5a42), 'front', ...(detail === 'low' ? [] : ['left', 'right'] as const)),
    only(block(x - 0.45, x + 0.45, y + 0.5, y + 1.16, z - 0.03, z + 0.03, 0xe6dfcb), 'front', 'left', 'right', 'up'),
    ...price(amount, { x, y: y + 0.62, z: z + 0.05, height: 0.44, color: 0xa8281a }, 'low'),
  );
}

/** 一顆南瓜：一瓣一瓣的肋，瓣與瓣之間凹進去、比較暗，頂上陷下去長著一截蒂。 */
function pumpkin(parts: AlleyParts, [x, y, z]: Point, radius: number, detail: VehicleDetail, rng: Rng): void {
  const low = detail === 'low';
  const sides = low ? 8 : 18;
  const turn = rng() * Math.PI;
  const tall = 0.72 + 0.14 * rng();
  const rings = (low ? [0.16, 0.8, 1.5, 2.3] : [0.14, 0.42, 0.85, 1.35, 1.85, 2.45]).map((angle) =>
    Array.from({ length: sides }, (_, side) => {
      const around = turn + (side / sides) * Math.PI * 2;
      const reach = radius * Math.sin(angle) * (side % 2 === 0 ? 1 : 0.9);
      const sunk = 0.2 * Math.exp(-((angle / 0.4) ** 2));
      return new Vector3(x + reach * Math.cos(around), y + radius * tall * (1 + Math.cos(angle) - sunk), z + reach * Math.sin(around));
    }),
  );
  const skinColor = mixed(0xd9731c, 0xb8501a, rng());
  parts.matte.push(tinge(skin(rings, skinColor, 'open'), (_x, _y, _z, index) => (index % 2 === 0 ? 1.08 : 0.66)));
  const top = y + radius * tall * 1.78;
  parts.matte.push(rod([x, top, z], [x + 0.1 * radius, top + 0.42 * radius, z + 0.06], 0.15 * radius, 0.1 * radius, 0x6d6a3c, low ? 4 : 6));
}

/** 一顆西瓜：躺著的橢圓球，深淺相間的條紋。 */
function melon(parts: AlleyParts, [x, y, z]: Point, length: number, turn: number, detail: VehicleDetail, rng: Rng): void {
  const sides = detail === 'low' ? 6 : 12;
  const radius = length * 0.33;
  const rings = (detail === 'low' ? [0.4, 1.15, 2, 2.75] : [0.18, 0.6, 1.1, 1.57, 2.05, 2.55, 2.96]).map((angle) => {
    const thick = radius * Math.sin(angle);
    return oval(0, 0, 0, thick, thick, 2, sides).map((point) =>
      new Vector3((Math.cos(angle) * length) / 2, point.x, point.z).applyAxisAngle(UP, turn).add(new Vector3(x, y + radius, z)),
    );
  });
  const [dark, light] = [0.62 + 0.2 * rng(), 1.5];
  parts.matte.push(tinge(skin(rings, 0x3d6133), (_x, _y, _z, index) => (index % sides % 3 === 0 ? light : dark)));
}

/** 裝大件蔬果的瓦楞紙箱：墊在棧板上，外面印一圈色帶與圓點。 */
function bulkBin(parts: AlleyParts, [x0, x1]: Span, [z0, z1]: Span, height: number, color: number, dots: number, detail: VehicleDetail, rng: Rng): void {
  const deck = 0.42;
  for (let slat = 0; slat < 3; slat += 1) {
    const x = x0 + ((x1 - x0 - 0.35) * slat) / 2;
    parts.wood.push(grain(only(block(x, x + 0.35, 0, deck - 0.1, z0, z1, shade(TIMBER, 0.6)), 'front', 'left', 'right'), 0, rng));
  }
  parts.wood.push(grain(only(block(x0 - 0.05, x1 + 0.05, deck - 0.1, deck, z0 - 0.05, z1 + 0.05, TIMBER), 'front', 'left', 'right', 'up'), 0, rng));
  const top = deck + height;
  const band: Span = [deck + height * 0.22, deck + height * 0.74];
  parts.matte.push(
    only(block(x0, x1, deck, top, z0, z1, color), 'front', 'left', 'right'),
    only(block(x0 - 0.02, x1 + 0.02, ...band, z0, z1 + 0.02, 0xe2dac4), 'front', 'left', 'right'),
    // 紙箱的內側與厚度。
    only(block(x0, x1, top - 0.02, top, z1 - 0.09, z1, KRAFT), 'up'),
    only(block(x0, x0 + 0.09, top - 0.02, top, z0, z1, KRAFT), 'up'),
    only(block(x1 - 0.09, x1, top - 0.02, top, z0, z1, KRAFT), 'up'),
    only(block(x0 + 0.09, x1 - 0.09, top - 0.55, top - 0.5, z0, z1 - 0.09, shade(color, 0.3)), 'up'),
  );
  const across = Math.floor((x1 - x0 - 0.3) / 0.86);
  for (let dot = 0; dot < across; dot += 1) {
    const x = (x0 + x1) / 2 + (dot - (across - 1) / 2) * 0.86;
    parts.matte.push(tube(0, 0.32, 0.01, 0, 0, 0, dots, detail === 'low' ? 8 : 16).rotateX(Math.PI / 2).translate(x, (band[0] + band[1]) / 2, z1 + 0.05));
  }
}

/** 一捆乾草：一片一片壓在一起，兩道麻繩橫著綁，表面都是長短不一的草桿。 */
function hayBale(parts: AlleyParts, [x0, x1]: Span, y: number, [z0, z1]: Span, detail: VehicleDetail, rng: Rng): void {
  const low = detail === 'low';
  const [high, flakes] = [1.25, low ? 1 : 9];
  const wide = (x1 - x0) / flakes;
  for (let flake = 0; flake < flakes; flake += 1) {
    const x = x0 + flake * wide;
    const color = shade(STRAW, 0.72 + 0.24 * rng());
    parts.gravel.push(only(block(x, x + wide, y, y + high - 0.05 * rng(), z0, z1 + 0.05 * rng(), color), 'front', 'left', 'right', 'up'));
  }
  for (const level of [0.38, 0.87]) {
    parts.matte.push(only(block(x0 - 0.01, x1 + 0.01, y + level - 0.02, y + level + 0.02, z0, z1 + 0.09, 0x7a4c2c), 'front', 'left', 'right', 'up', 'down'));
  }
  const [straws, tones]: [Vector3[][], number[]] = [[], []];
  for (let straw = 0; straw < (low ? 0 : 110); straw += 1) {
    const onTop = straw % 4 === 0;
    const foot = onTop
      ? new Vector3(lerp(x0, x1, rng()), y + high, lerp(z0, z1, rng()))
      : new Vector3(lerp(x0, x1, rng()), y + high * rng(), z1 + 0.05);
    const angle = 0.9 * (rng() - 0.5) + (rng() < 0.5 ? 0 : Math.PI);
    const [along, side] = [Math.cos(angle), Math.sin(angle)];
    const reach = 0.2 + 0.4 * rng();
    const lift = 0.02 + 0.1 * rng() ** 3;
    const at = (forward: number, across: number, out: number): Vector3 =>
      onTop
        ? new Vector3(foot.x + along * forward - side * across, foot.y + out, foot.z + side * forward + along * across)
        : new Vector3(foot.x + along * forward - side * across, foot.y + side * forward + along * across, foot.z + out);
    straws.push([at(0, -0.014, 0.01), at(0, 0.014, 0.01), at(reach, 0, lift)]);
    tones.push(shade(STRAW, 0.8 + 0.45 * rng()));
  }
  if (straws.length > 0) {
    parts.matte.push(polygons(straws, tones, new Vector3((x0 + x1) / 2, y + high / 2, (z0 + z1) / 2)));
  }
}

/** 秋天的南瓜攤：橘色的大紙箱堆滿，旁邊兩捆乾草上也擺幾顆。 */
function pumpkins(parts: AlleyParts, detail: VehicleDetail, rng: Rng): void {
  const [x0, x1, z0, z1] = [-15.8, -11.1, -2, 1];
  bulkBin(parts, [x0, x1], [z0, z1], 2.2, 0xc4611f, 0xc4611f, detail, rng);
  const rows = detail === 'low' ? [[0.35, 3], [-1.1, 3]] : [[0.4, 5], [-0.55, 5], [-1.5, 4]];
  for (const [row, [z = 0, count = 0]] of rows.entries()) {
    for (let index = 0; index < count; index += 1) {
      const pitch = (x1 - x0 - 0.7) / count;
      const x = x0 + 0.35 + pitch * (index + 0.5) + 0.12 * (rng() - 0.5);
      pumpkin(parts, [x, 1.95 + 0.42 * row * (index % 2 === 0 ? 1 : 0.6) + 0.12 * rng(), z], pitch * (0.5 + 0.08 * rng()), detail, rng);
    }
  }
  hayBale(parts, [-19.7, -16.7], 0, [-1.7, 0], detail, rng);
  hayBale(parts, [-19.2, -16.4], 1.25, [-1.9, -0.3], detail, rng);
  for (const [x, y, z, radius] of [[-18.5, 2.5, -1, 0.55], [-17.3, 2.5, -1.1, 0.42], [-19.5, 1.25, -0.14, 0.2], [-19, 0, 0.6, 0.6], [-17.6, 0, 0.75, 0.48], [-16.8, 0, 0.5, 0.36]] as const) {
    pumpkin(parts, [x, y, z], radius, detail, rng);
  }
  priceCard(parts, -13.2, 2.9, 0.72, 499, detail);
}

/** 藍色紙箱裡的西瓜。 */
function melons(parts: AlleyParts, detail: VehicleDetail, rng: Rng): void {
  const [x0, x1, z0, z1] = [-8.7, -4.5, -2.1, 0.8];
  bulkBin(parts, [x0, x1], [z0, z1], 2.05, 0x2f6d94, 0x4f8a4a, detail, rng);
  const rows = detail === 'low' ? [[0, 1.75, 3], [-1.3, 2.1, 3]] : [[-0.02, 1.76, 4], [-1.4, 1.8, 4], [-0.7, 2.32, 3]];
  for (const [z = 0, y = 0, count = 0] of rows) {
    for (let index = 0; index < count; index += 1) {
      const pitch = (x1 - x0 - 0.5) / count;
      melon(parts, [x0 + 0.25 + pitch * (index + 0.5), y + 0.1 * rng(), z], 1.2 + 0.14 * rng(), Math.PI / 2 + 0.5 * (rng() - 0.5), detail, rng);
    }
  }
  priceCard(parts, -5.4, 2.5, 0.55, 599, detail);
}

/** 四箱柑橘：柳橙、檸檬、葡萄柚、萊姆；顏色、半徑、多長（檸檬是長的）、價錢。 */
const CITRUS = [
  [0xe07f1a, 0.15, 1, 99],
  [0xe5bf35, 0.13, 1.3, 129],
  [0xdc8430, 0.19, 1, 79],
  [0x8fa338, 0.13, 1.15, 89],
] as const;

/** 柑橘的斜台：綠色的木頭攤子；四個木箱先平放著排好，再整片往前傾。 */
function citrus(parts: AlleyParts, detail: VehicleDetail, rng: Rng): void {
  const low = detail === 'low';
  const [x0, x1, front, back] = [-0.4, 6.2, 0.9, -1.7];
  const [sill, tilt, green] = [1.8, 0.42, 0x4c7a3f];
  const deep = (front - back) / Math.cos(tilt);
  const rear = sill + deep * Math.sin(tilt);
  parts.matte.push(only(block(x0, x1, 0.2, sill, front - 0.2, front - 0.1, 0x1c2418), 'front'));
  for (const y of [0.38, 0.86, 1.34]) {
    parts.wood.push(grain(only(block(x0, x1, y, y + 0.45, front - 0.08, front, shade(green, 0.92 + 0.16 * rng())), 'front', 'left', 'right', 'up'), 0, rng));
  }
  for (const x of [x0, x1]) {
    const side = [new Vector3(x, 0.38, front - 0.08), new Vector3(x, 0.38, back), new Vector3(x, rear, back), new Vector3(x, sill, front - 0.08)];
    parts.wood.push(grain(polygons([side], shade(green, 0.94), new Vector3(3, 1, 0)), 0, rng));
    for (const [z, top] of [[front - 0.1, sill], [back + 0.1, rear]] as const) {
      parts.wood.push(grain(only(block(x - 0.12, x + 0.12, 0, top, z - 0.12, z + 0.12, shade(green, 0.8)), 'front', 'left', 'right'), Math.PI / 2, rng));
    }
  }
  const bed = createAlleyParts();
  const wide = (x1 - x0) / CITRUS.length;
  const board = (from: number, to: number, z0: number, z1: number): void => {
    bed.wood.push(grain(only(block(from, to, -0.1, 0.34, z0, z1, shade(KRAFT, 0.9 + 0.2 * rng())), 'front', 'back', 'left', 'right', 'up'), 0, rng));
  };
  board(x1 - 0.04, x1 + 0.04, -deep, 0);
  for (const [crate, [color, radius, long, amount]] of CITRUS.entries()) {
    const [left, right] = [x0 + crate * wide, x0 + (crate + 1) * wide];
    board(left + 0.04, right - 0.04, -0.07, 0);
    board(left + 0.04, right - 0.04, -deep, 0.07 - deep);
    board(left - 0.04, left + 0.04, -deep, 0);
    // 縫裡看到的是底下那一層，暗的。
    bed.matte.push(only(block(left, right, 0, 0.16, -deep, 0, shade(color, 0.32)), 'up'));
    const size = low ? radius * 1.7 : radius;
    const fruit = (x: number, y: number, z: number): void => {
      const ball = new SphereGeometry(size * (0.92 + 0.14 * rng()), low ? 5 : 7, 2, 0, Math.PI * 2, 0, 1.7).scale(long, 1, 1).rotateY(3 * rng());
      bed.matte.push(tinted(ball.translate(x, y, z), shade(color, 0.84 + 0.26 * rng())));
    };
    const [across, up] = [size * (1 + long) * 1.02, size * 1.78];
    for (let row = 0; 0.1 + size + row * up < deep - size; row += 1) {
      for (let x = left + 0.05 + size * long + (row % 2) * across * 0.5; x < right - size * 0.9; x += across) {
        fruit(x + 0.03 * (rng() - 0.5), 0.24 + 0.05 * rng(), -(0.1 + size + row * up));
      }
    }
    // 疊在上面的幾顆。
    for (let extra = 0; extra < (low ? 0 : 5); extra += 1) {
      fruit(lerp(left + 0.3, right - 0.3, rng()), 0.24 + size * 1.3, -lerp(0.7, deep - 0.3, rng()));
    }
    priceCard(parts, (left + right) / 2, rear - 0.1, back + 0.35, amount, detail);
  }
  addParts(parts, bed, (piece) => piece.rotateX(tilt).translate(0, sill + 0.1, front));
}

/** 階梯花架：三層木板，盆花一群一群同一個顏色。 */
function flowerStand(parts: AlleyParts, detail: VehicleDetail, rng: Rng): void {
  const low = detail === 'low';
  const [x0, x1] = [-38.2, -26.8];
  const petals = [[0xd8a322, 0xe3bb45], [0xb0522a, 0xc2652f], [0x86487f, 0x9a5c94], [0xded6c4, 0xe6dfcf], [0x7d2c39, 0x923746], [0xd2822c, 0xdb9a3f]] as const;
  for (const [tier, [y, z]] of ([[0.55, 0.55], [1.35, -0.4], [2.15, -1.35]] as const).entries()) {
    for (const dz of [-0.26, 0.02, 0.3]) {
      parts.wood.push(grain(only(block(x0, x1, y - 0.08, y, z + dz - 0.13, z + dz + 0.13, shade(0x8d9a90, 0.9 + 0.2 * rng())), 'front', 'left', 'right', 'up'), 0, rng));
    }
    for (const x of [x0 + 0.3, (x0 + x1) / 2, x1 - 0.3]) {
      parts.wood.push(grain(only(block(x - 0.08, x + 0.08, 0, y - 0.08, z - 0.25, z + 0.25, 0x77837a), 'front', 'left', 'right'), Math.PI / 2, rng));
    }
    const pots = low ? 6 : 10 + (tier % 2);
    const pitch = (x1 - x0 - 0.3) / pots;
    let color = petals[0] as readonly number[];
    for (let pot = 0; pot < pots; pot += 1) {
      if (pot === 0 || rng() < 0.42) {
        color = pick(rng, petals, petals[0]);
      }
      // 偶爾賣掉了一盆。
      if (rng() < 0.07) {
        continue;
      }
      const x = x0 + 0.15 + pitch * (pot + 0.5) + 0.12 * (rng() - 0.5);
      parts.matte.push(tube(0.36, 0.26, 0.55, x, y, z, rng() < 0.7 ? 0x3a4a40 : 0x9a5636, low ? 6 : 10));
      flowerBush(
        parts,
        { at: [x, y + 0.82, z], radii: [0.52, 0.4 + 0.1 * rng(), 0.5], leaf: 0x56783f, petals: color, heads: low ? 20 : 24, size: low ? 0.15 : 0.12, cards: low ? 28 : 14 },
        detail,
        rng,
      );
    }
  }
  priceCard(parts, -34.4, 0.6, 1.1, 279, detail);
  priceCard(parts, -29.2, 0.6, 1.1, 279, detail);
}

/** 換瓦斯桶的鐵籠，紅牌上寫著是什麼、不准抽菸。 */
function propane(parts: AlleyParts, x: number, detail: VehicleDetail): void {
  propaneCage(parts, x, GLASS_Z + 0.1, detail);
  for (const [words, y, height] of [['PROPANE', 4.83, 0.31], ['NO SMOKING', 4.54, 0.2]] as const) {
    parts.matte.push(lettering(signText('open_lot', words), { x, y, z: GLASS_Z + 3.02, height, depth: 0, color: 0xefe6d2 }, detail));
  }
}

/** 門前走道上的全部東西。 */
export function walkGoods(parts: AlleyParts, options: BuildingOptions, rng: Rng): void {
  const { detail } = options;
  pumpkins(parts, detail, rng);
  melons(parts, detail, rng);
  citrus(parts, detail, rng);
  flowerStand(parts, detail, rng);
  cartRow(parts, 9.4, 21.2, GLASS_Z + 1.6, detail);
  against(parts, GLASS_Z + 0.4, (group) => {
    iceChest(group, 25.4, detail);
    bench(group, -44.4);
    newspaperBox(group, -52.2, 0x9c3427);
    newspaperBox(group, -50.4, 0x2f5a86);
    newspaperBox(group, -48.7, 0xc49a2c);
  });
  propane(parts, 35.2, detail);
  litterBin(parts, -23.4, -1, detail);
  // 腳踏車架在左邊石牆前面；車頭朝走道的外側斜一點。
  const { openings, ...rack } = createFurnitureParts();
  bikeRack({ ...rack, openings }, options);
  addParts(parts, rack, (piece) => piece.rotateY(0.12).translate(-57.6, 0, 1.4));
}
