// 陶器：一疊一疊套起來的紅陶盆、上釉的大花盆、三層的噴水池。單位是英尺。
import { createRng } from '../core/rng';
import type { VehicleDetail } from '../render/quality';
import { turned } from './alleyKit';
import { timber } from './backyardHouses';
import { GRAVEL_Y } from './nurseryBenches';
import { pickOne, puddle, shadeOf, toned, type Look, type NurseryParts } from './nurseryKit';
import { bedding, GREENS, FLOWERS } from './nurseryPlants';
import { shade } from './partShapes';
import { disc, tube } from './storefrontKit';

const TERRACOTTA = [0xb4633f, 0xa95a38, 0xbd7450, 0x9f5a3e] as const;
type Outline = readonly (readonly [radius: number, y: number])[];

/** count 個套在一起：外面看得到的是一圈一圈的盆口，兩圈之間露出下一個的一小截；最上面的一個是空的。 */
function nested(parts: NurseryParts, [x, z]: readonly [number, number], radius: number, rim: number, count: number, { detail, rng }: Look): void {
  const sides = detail === 'low' ? 7 : 12;
  const clay = pickOne(rng, TERRACOTTA);
  const [apart, foot] = [rim * 1.26, 0.02 + rim * 0.3];
  parts.matte.push(tube(radius * 0.92, radius * 0.88, foot + (count - 1) * apart, x, 0.02, z, shade(clay, 0.55), sides));
  for (let index = 0; index < count; index += 1) {
    const [color, px, pz, y] = [shadeOf(clay, rng, 0.09), x + 0.03 * (rng() - 0.5), z + 0.03 * (rng() - 0.5), foot + index * apart];
    if (index < count - 1) {
      parts.matte.push(tube(radius, radius * 0.97, rim, px, y, pz, color, sides), disc(radius, px, y + rim, pz, shade(color, 0.7), sides));
    } else {
      parts.matte.push(turned([[radius * 0.97, y], [radius, y + rim * 0.92], [radius * 0.95, y + rim], [radius * 0.87, y + rim * 0.94], [radius * 0.8, y - rim * 0.8]], px, 0, pz, color, sides), disc(radius * 0.82, px, y - rim * 0.7, pz, shade(color, 0.4), sides));
    }
  }
}

/** 一個花盆：腳、肚子、捲邊、往裡收的口。 */
const planter = (radius: number, high: number, belly: number): Outline => [
  [radius * 0.62, 0],
  [radius * 0.7, high * 0.06],
  [radius * belly, high * 0.45],
  [radius * 0.93, high * 0.84],
  [radius * 1.04, high * 0.87],
  [radius * 1.04, high],
  [radius * 0.88, high],
  [radius * 0.84, high * 0.86],
];

/** 走道後緣的一排：左邊紅陶、右邊上釉的。 */
function potRows(parts: NurseryParts, { detail, rng }: Look): void {
  const low = detail === 'low';
  const stacks: readonly (readonly [x: number, z: number, radius: number, rim: number, count: number])[] = [
    [-32.6, 0.5, 0.72, 0.2, 4],
    [-31, 0.35, 0.62, 0.18, 5],
    [-29.6, 0.6, 0.5, 0.16, 7],
    [-28.4, 0.3, 0.5, 0.16, 5],
    [-27.3, 0.55, 0.4, 0.13, 8],
    [-26.4, 0.35, 0.4, 0.13, 6],
    [-25.5, 0.6, 0.33, 0.11, 9],
  ];
  for (const [x, z, radius, rim, count] of stacks) {
    nested(parts, [x, z], radius, rim, count, { detail, rng });
  }
  const glazes = [0x1d4258, 0x3f6450, 0x8a622e, 0x5a2620, 0x6c878a, 0x2a3846] as const;
  const glazed: readonly (readonly [x: number, z: number, radius: number, high: number, belly: number])[] = [
    [-23.4, 0.4, 0.95, 2.1, 0.98],
    [-21.3, 0.55, 0.8, 1.5, 1.05],
    [-19.5, 0.35, 0.72, 2.4, 0.8],
    [-17.7, 0.6, 0.86, 1.4, 1.02],
    [-15.9, 0.4, 0.6, 1.9, 0.86],
    [-14.4, 0.55, 0.7, 1.2, 1.06],
  ];
  for (const [index, [x, z, radius, high, belly]] of glazed.entries()) {
    const color = shadeOf(glazes[index % glazes.length] ?? glazes[0], rng, 0.08);
    const profile = planter(radius, high, belly);
    const pot = turned(low ? profile.filter((_, point) => point !== 1 && point !== 6) : profile, x, 0.02, z, color, low ? 9 : 20);
    // 釉往下流：底下積得厚、顏色深，肩膀上薄的地方透出底胎。
    parts.enamel.push(toned(pot, (px, y, pz) => 0.55 + 0.5 * Math.min(1, y / (high * 0.75)) + 0.09 * Math.sin(5 * Math.atan2(pz - z, px - x) + 9 * y)));
    parts.matte.push(disc(radius * 0.86, x, high * 0.86, z, 0x2c2119, low ? 7 : 14));
    if (index % 2 === 1) {
      bedding(parts, [x - radius * 0.68, x + radius * 0.68], [z - radius * 0.68, z + radius * 0.68], high * 0.86, index === 1 ? FLOWERS.geranium : index === 3 ? GREENS.succulent : FLOWERS.viola, { detail, rng }, 0.9);
    }
  }
  // 盆子站在兩條 4×4 上，雨水才流得過去。
  for (const z of [0.05, 0.85]) {
    parts.wood.push(timber([-24.6, -13.6], [-0.02, 0.05], [z - 0.14, z + 0.14], 0x6d5a48, rng, 'up', 'front', 'left', 'right'));
  }
}

/** 三層的噴水池：混凝土澆鑄的，水滿出來的地方長了青苔。 */
function fountain(parts: NurseryParts, x: number, z: number, look: Look): void {
  const { detail } = look;
  const low = detail === 'low';
  const outline: Outline = [
    [1.75, 0], [1.75, 0.22], [1.5, 0.3], [1.62, 1.05], [1.78, 1.18], [1.78, 1.36], [1.6, 1.38], [1.5, 1.1],
    [0.42, 1.06], [0.36, 1.5], [0.24, 1.7], [0.3, 2.35], [0.62, 2.62], [1.12, 2.86], [1.16, 2.98], [1.04, 3],
    [0.3, 2.84], [0.2, 3.1], [0.16, 3.5], [0.4, 3.78], [0.72, 3.95], [0.74, 4.05], [0.64, 4.06],
    [0.16, 3.96], [0.14, 4.2], [0.24, 4.42], [0.18, 4.66], [0.02, 4.86],
  ];
  const used = low ? outline.filter((_, index) => index % 3 !== 1) : outline;
  const body = turned(used, x, GRAVEL_Y, z, 0xa89f8e, low ? 8 : 18);
  parts.stone.push(toned(body, (px, y, pz) => 0.72 + 0.28 * Math.min(1, y / 1.4) - 0.16 * Math.max(0, Math.sin(9 * Math.atan2(pz - z, px - x))) * (y < 3 ? 1 : 0.4)));
  for (const [radius, y] of [[1.52, 1.27], [1.02, 2.95], [0.62, 4.02]] as const) {
    parts.sheer.push(puddle(x, z, [radius * 1.1, radius * 1.1], y, look));
  }
}

export function pottery(parts: NurseryParts, detail: VehicleDetail): void {
  const look: Look = { detail, rng: createRng(0x4a61) };
  potRows(parts, look);
  fountain(parts, 3, -19.4, look);
}
