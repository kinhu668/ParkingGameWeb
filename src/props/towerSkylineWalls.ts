// 5-6 小巷後面的大樓（towerSkyline.ts）：幾種外牆的尺寸，與一棟樓的四面牆、屋頂。牆面是 materials/facade.ts 畫的，一段牆只要兩個三角形。
// 位置與牆的尺寸用公尺，屋頂用 5-4 大樓的零件（英尺）。
import { BufferAttribute, PlaneGeometry, type BufferGeometry } from 'three';
import { createRng } from '../core/rng';
import { mToFt } from '../core/units';
import { FACADES, type Look } from '../materials/facade';
import { tinted } from './lotProps';
import { fireStair, placed, roofTop, type Build } from './neonKit';
import { bar, block, only, shade } from './partShapes';
import { panel } from './storefrontKit';

const LOOKS = {
  /** 沒有窗的側牆；樓梯間與廁所，一層一個小窗。 */
  blank: { style: 'plain', bay: 4.5, storey: 2.95, hole: [0, 0, 0, 0], depth: 0.1, rough: 0.9 },
  stairs: { style: 'window', bay: 3.2, storey: 2.95, hole: [1.05, 2.15, 1, 2.1], depth: 0.14, rough: 0.9 },
  /** 辦公室：一格一格的窗、一根一根柱子中間的窄窗、一整條的帶狀窗。 */
  punched: { style: 'window', bay: 3, storey: 3.5, hole: [0.45, 2.55, 0.9, 2.65], depth: 0.22, rough: 0.5 },
  piers: { style: 'window', bay: 1.75, storey: 3.5, hole: [0.32, 1.43, 0.8, 2.85], depth: 0.4, rough: 0.6 },
  ribbon: { style: 'ribbon', bay: 1.6, storey: 3.5, hole: [0, 1.6, 0.95, 2.65], depth: 0.16, rough: 0.4 },
  /** 公寓：南面是陽台，北面是走廊與每一戶的門。 */
  balcony: { style: 'balcony', bay: 6.2, storey: 2.9, hole: [0.14, 6.06, 1.18, 2.7], depth: 1.3, rough: 0.6 },
  rail: { style: 'rail', bay: 6, storey: 2.9, hole: [0.12, 5.88, 0.2, 2.7], depth: 1.3, rough: 0.85 },
  gallery: { style: 'gallery', bay: 6, storey: 2.9, hole: [0, 6, 1.2, 2.7], depth: 1.4, rough: 0.85 },
  /** 一樓的店。 */
  shop: { style: 'shop', bay: 4.2, storey: 4, hole: [0.2, 4, 0.3, 3.05], depth: 0.45, rough: 0.5 },
} as const satisfies Readonly<Record<string, Look>>;

/** 一段牆：多寬（0 是剩下的全部）、哪一種、比整棟深或淺多少。 */
type Stretch = readonly [wide: number, look: keyof typeof LOOKS, tone?: number];

export interface Tower {
  /** 地盤與女兒牆頂的高度。 */
  readonly at: readonly [x0: number, x1: number, back: number, front: number];
  readonly top: number;
  readonly color: number;
  /** 四面牆，從外面看由左到右。 */
  readonly south: readonly Stretch[];
  readonly north: readonly Stretch[];
  readonly east: readonly Stretch[];
  readonly west: readonly Stretch[];
  /** 哪一面的一樓是店。 */
  readonly shops?: 'south' | 'north';
  /** 屋頂上：水塔、一排室外機；超過三十三公尺的有航空障礙燈。 */
  readonly tank?: true;
  readonly units?: number;
  /** 東面牆外的鐵梯：從最高的一層往下幾層。 */
  readonly stair?: number;
}

/** 屋頂的女兒牆高出屋面多少（roofTop 是 3.2 ft）。 */
const PARAPET = 0.975;
const SHOP_FLOOR = 4;

/** 一段牆：朝 +Z、在 z = 0，從左下角 (x0, y0) 到右上角 (x1, y1)；開間與樓高調成整數格，多出來的寬度留給柱子。 */
function facade([x0, x1, y0, y1]: readonly [number, number, number, number], look: Look, color: number, seed: number): BufferGeometry {
  const { style, bay, storey, hole: [left, right, sill, head], depth, rough } = look;
  const [wide, high] = [x1 - x0, y1 - y0];
  const [across, up] = [wide / Math.max(1, Math.round(wide / bay)), high / Math.max(1, Math.round(high / storey))];
  // 從這一邊連到那一邊的洞（帶狀窗、走廊）跟著開間變寬；其他的留在正中間。
  const through = left === 0 && right === bay;
  const shift = through ? 0 : (across - bay) / 2;
  const geometry = tinted(new PlaneGeometry(wide, high).translate((x0 + x1) / 2, (y0 + y1) / 2, 0), color);
  const uv = geometry.getAttribute('uv');
  for (let index = 0; index < uv.count; index += 1) {
    uv.setXY(index, uv.getX(index) * wide, uv.getY(index) * high);
  }
  const set = (name: string, values: readonly number[]): void => {
    geometry.setAttribute(name, new BufferAttribute(new Float32Array(Array.from({ length: uv.count }, () => values).flat()), values.length));
  };
  set('cell', [across, up, FACADES.indexOf(style), seed]);
  set('hole', [left + shift, through ? across : right + shift, sill, Math.min(head, up - 0.12)]);
  set('more', [depth, high, rough]);
  return geometry;
}

/** 四面牆、女兒牆與屋頂上的東西。walls 是公尺，其他的是英尺。 */
export function raise(build: Build, walls: BufferGeometry[], tower: Tower, seed: number): void {
  const { at: [x0, x1, back, front], top, color, shops, tank, units, stair } = tower;
  const [wide, deep, deck] = [x1 - x0, front - back, top - PARAPET];
  const rng = createRng(seed * 131 + 7);
  for (const [side, long, turn, x, z] of [['south', wide, 0, x0, front], ['east', deep, 1, x1, front], ['north', wide, 2, x1, back], ['west', deep, 3, x0, back]] as const) {
    const stretches = tower[side];
    const rest = long - stretches.reduce((sum, [part]) => sum + part, 0);
    let from = 0;
    const foot = shops === side ? SHOP_FLOOR : 0;
    const pieces = stretches.map(([part, look, tone = 1], index) => {
      const to = from + (part === 0 ? rest : part);
      const piece = facade([from, to, foot, deck], LOOKS[look], shade(color, tone), Math.floor(rng() * 900) + index);
      from = to;
      return piece;
    });
    if (foot > 0) {
      pieces.push(facade([0, long, 0, foot], LOOKS.shop, shade(color, 0.8), Math.floor(rng() * 900)));
    }
    walls.push(...pieces.map((piece) => piece.rotateY((turn * Math.PI) / 2).translate(x, 0, z)));
  }

  const [w, d, h] = [wide, deep, top].map(mToFt) as [number, number, number];
  if (stair !== undefined && !build.low) {
    // 逃生梯：一層一個平台，跟著樓板的高度。
    const storey = mToFt(deck / Math.round(deck / LOOKS.stairs.storey));
    placed(build, 90, [mToFt(x1), 0, mToFt(front)], (wall) => {
      fireStair(wall, [d - 22, d - 5], 4.6, Array.from({ length: stair }, (_, index) => mToFt(deck) - storey * (stair - index) + 0.4), 0x8c8a80);
    });
  }
  placed(build, 180, [mToFt(x0), 0, mToFt(front)], (roof) => {
    // 屋頂的邊；南邊街上的那一排只有它與屋面。
    roof.parts.stucco.push(panel(0, w, h - 3.2, h - 0.3, 0, shade(color, 0.94)));
    if (build.low && shops === 'north') {
      roof.parts.gravel.push(only(block(0, w, h - 0.4, h - 0.3, -d, 0, 0x8f8d86), 'up', 'left', 'right', 'back'));
      return;
    }
    // 樓梯間（電梯機房）靠著北邊，左右看運氣；水塔在另一頭。
    const [left, far] = [2 + rng() * Math.max(0, w - 26), -d + 2 + rng() * Math.max(0, d - 26)];
    const other = left > w / 2 - 9 ? 7 : w - 7;
    roofTop(roof, {
      x0: 0, x1: w, back: -d, top: h, skin: 'stucco', color: shade(color, 0.94), house: [left, left + 13 + 7 * rng(), far, far + 12 + 6 * rng(), 10 + 3 * rng()],
      ...(tank === true ? { tank: [other, -d / 2] as const } : {}),
      ...(units === undefined || build.low ? {} : { units: [Math.min(w - 4, 6 + 10 * rng()), -d * 0.3, units] as const }),
    });
    // 避雷針；高的那幾棟頂上有紅色的航空障礙燈。
    const [mast, tall] = [[left + 2, h + 7.5, far + 2] as const, top > 33];
    roof.parts.trim.push(only(bar([mast[0], h + 5, mast[2]], [mast[0], h + (tall ? 19 : 14), mast[2]], 0.2, 0x8b8f90), 'left', 'right', 'up', 'down'));
    for (const [x, z] of tall ? ([[0.6, -0.6], [w - 0.6, -0.6], [w - 0.6, 0.6 - d], [0.6, 0.6 - d]] as const) : []) {
      roof.parts.enamel.push(only(block(x - 0.35, x + 0.35, h, h + 1.3, z - 0.35, z + 0.35, 0xa32019), 'front', 'back', 'left', 'right', 'up'));
    }
  });
}
