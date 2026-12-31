// 5-2 河岸四周的房子：對岸一排兩到四層的公寓、小樓與住宅，街的南北兩頭也是。隔著河、隔著花看（80 ft 以外），
// 所以窗、陽台、屋頂的東西都有，但都是簡單的形狀。每一棟寫成朝 +Z、左前角在原點，再搬到定位。
import { Matrix4, Vector3, type BufferGeometry } from 'three';
import type { Rng } from '../core/rng';
import type { VehicleDetail } from '../render/quality';
import { block, lerp, mixed, only, polygons, shade } from './partShapes';
import {
  DOORSTEP_FT, FLOOR_FT, FRAME, GROUND_FT, PALE_FRAME, PARAPET_FT,
  downpipe, flatBody, hedge, pane, pick, pots, roofThings, shopAwning, sideWindows, vendingMachine, windowAt, type Body,
} from './riverHouseKit';
import { addParts, createParts, panel, type BuildingBlock, type Parts } from './storefrontKit';

export type HouseStyle = 'flats' | 'tiled' | 'home';
interface HousePlan extends Body {
  readonly floors: number;
  /** 陽台的欄板、雨棚或屋瓦的顏色。 */
  readonly accent: number;
}

const LAUNDRY = [0xd8d4ca, 0xb9c6d2, 0x7d93b0, 0xcdb98f, 0xa85f56] as const;

/** 公寓：一頭是樓梯間，其餘每一層一整排陽台；欄板後面是落地窗，兩戶之間一片隔板，有人晾著衣服。 */
function flats(parts: Parts, plan: HousePlan, rng: Rng, high: boolean): number {
  const { width, floors, wall, accent } = plan;
  const [recess, top] = [-4.2, GROUND_FT + (floors - 1) * FLOOR_FT + PARAPET_FT];
  flatBody(parts, parts.stucco, plan, recess, top, high);
  // 樓梯間：往前凸、比屋頂高一點，一層一扇小窗；底下是大門。
  const [stairsLeft, stairs] = [rng() < 0.5, 7.4];
  const [s0, s1] = stairsLeft ? [0, stairs] : [width - stairs, width];
  const [x0, x1] = stairsLeft ? [stairs, width - 0.6] : [0.6, width - stairs];
  const tower = mixed(wall, accent, 0.45);
  parts.stucco.push(
    only(block(s0, s1, 0, top + 1.6, recess, 0.9, tower), 'left', 'right', 'front', 'up'),
    only(block(s0, s1, top, top + 1.6, recess, 0.9, tower), 'back'),
    stairsLeft ? only(block(x1, width, 0, top, recess, 0, wall), 'left', 'right', 'front') : only(block(0, x0, 0, top, recess, 0, wall), 'left', 'right', 'front'),
    only(block(x0, x1, top - PARAPET_FT - 0.7, top, recess, 0, wall), 'front', 'down', 'up'),
  );
  parts.enamel.push(pane(s0 + 1.4, s1 - 1.4, DOORSTEP_FT, 7.8, 1.05, rng));
  parts.trim.push(
    only(block(s0 + 3.6, s0 + 3.8, DOORSTEP_FT, 7.8, 0.9, 1.15, FRAME), 'front'),
    only(block(s0 + 0.7, s1 - 0.7, 8, 8.5, 0.9, 3.6, shade(FRAME, 1.3)), 'front', 'down', 'up', 'left', 'right'),
  );
  const units = Math.max(1, Math.round((x1 - x0) / 14));
  const unit = (x1 - x0) / units;
  for (let floor = 1; floor < floors; floor += 1) {
    const y = GROUND_FT + (floor - 1) * FLOOR_FT;
    windowAt(parts, [s0 + 2.2, y + 2.4, stairs - 4.4, 3.6], 0.9, PALE_FRAME, rng, high);
    parts.stucco.push(
      only(block(x0, x1, y - 0.6, y, recess, 0, shade(wall, 0.95)), 'front', 'down', 'up'),
      only(block(x0, x1, y, y + 3.4, -0.32, 0, accent), 'front', 'back', 'up'),
    );
    parts.trim.push(only(block(x0, x1, y + 3.62, y + 3.78, -0.24, -0.08, 0x8f918c), 'front', 'up', 'down'));
    for (let home = 0; home < units; home += 1) {
      const x = x0 + home * unit;
      windowAt(parts, [x + 0.9, y + 0.3, Math.min(8.4, unit - 4.8), 6.6], recess, PALE_FRAME, rng, high);
      if (high) {
        windowAt(parts, [x + unit - 3, y + 3.2, 2, 3.2], recess, PALE_FRAME, rng, true);
      }
      if (home > 0) {
        parts.matte.push(only(block(x - 0.06, x + 0.06, y, y + 6.6, recess, -0.3, 0xd3d1c8), 'left', 'right', 'front'));
      }
      if (rng() < 0.4) {
        const [from, count] = [x + 1.5 + 3 * rng(), high ? 4 : 2];
        for (let piece = 0; piece < count; piece += 1) {
          const [left, low] = [from + piece * 1.7, y + 3 + 1.2 * rng()];
          parts.matte.push(only(block(left, left + 1.4, low, y + 6.4, -1.5, -1.42, pick(rng, LAUNDRY)), 'front', 'back'));
        }
      }
    }
  }
  // 一樓的住戶：落地窗前面一道樹籬。
  for (let home = 0; home < units; home += 1) {
    windowAt(parts, [x0 + home * unit + 1.2, 2.2, unit - 3, 5.2], recess, PALE_FRAME, rng, high);
  }
  hedge(parts, x0 + 0.6, x1 - 0.6, -1, 4.2, rng, high);
  if (high) {
    downpipe(parts, stairsLeft ? s1 + 0.4 : s0 - 0.4, -0.02, top - 2, shade(wall, 0.8));
  }
  return top;
}

/** 貼磚的小樓：一層一排窗，一樓是有雨棚的店，旁邊是車庫的捲門。 */
function tiled(parts: Parts, plan: HousePlan, rng: Rng, high: boolean): number {
  const { width, floors, wall, accent } = plan;
  const top = GROUND_FT + (floors - 1) * FLOOR_FT + PARAPET_FT;
  flatBody(parts, parts.brick, plan, 0, top, high);
  const count = Math.max(2, Math.round(width / 9));
  const gap = width / count;
  const wide = Math.min(6, gap - 2.6);
  for (let floor = 1; floor < floors; floor += 1) {
    const y = GROUND_FT + (floor - 1) * FLOOR_FT;
    for (let column = 0; column < count; column += 1) {
      windowAt(parts, [(column + 0.5) * gap - wide / 2, y + 2.7, wide, 4.4], 0, FRAME, rng, high);
    }
    // 樓層之間一道淺色的線腳。
    parts.trim.push(only(block(-0.05, width + 0.05, y - 0.5, y, -0.1, 0.18, mixed(wall, 0xe4ddcd, 0.6)), 'front', 'up', 'down'));
  }
  const split = width * (0.5 + 0.12 * rng());
  const doors = high ? 5 : 3;
  for (let bay = 0; bay < doors; bay += 1) {
    const [from, to] = [lerp(1.2, split, bay / doors), lerp(1.2, split, (bay + 1) / doors)];
    parts.enamel.push(pane(from + 0.1, to - 0.1, DOORSTEP_FT + (bay === 1 ? 0 : 1.1), 7.6, 0.14, rng));
    parts.trim.push(only(block(to - 0.1, to + 0.1, 0, 7.6, 0, 0.24, FRAME), 'front', 'left', 'right'));
  }
  parts.trim.push(only(block(0.9, split + 0.3, 7.6, 9.2, 0, 0.3, shade(accent, 0.75)), 'front', 'down', 'up', 'left', 'right'));
  shopAwning(parts, 0.8, split + 0.4, accent, high);
  // 捲門的一節一節。
  const [s0, s1, slats] = [split + 1.6, width - 1.2, high ? 9 : 3];
  parts.trim.push(only(block(s0, s1, 0, 8.2, 0, 0.12, 0xa9aaa3), 'front', 'left', 'right', 'up'));
  for (let slat = 1; slat < slats; slat += 1) {
    parts.trim.push(panel(s0 + 0.1, s1 - 0.1, (8.2 * slat) / slats, (8.2 * slat) / slats + 0.12, 0.18, 0x83857f));
  }
  if (high) {
    pots(parts, 1.4, split - 0.4, 1.4, 3, rng);
    if (rng() < 0.6) {
      vendingMachine(parts, split + 1.8, 0.2, pick(rng, [0xb23a2e, 0xd9d9d3, 0x2f5a8c]), rng);
    }
    downpipe(parts, width - 0.5, 0, top - 0.6, shade(wall, 0.7));
  }
  return top;
}

/** 斜屋頂：屋脊順著街；瓦一列一列深淺略有不同，屋簷有厚度。 */
function pitchedRoof(parts: Parts, [width, front, back, eave, ridge]: readonly [number, number, number, number, number], color: number, rng: Rng, courses: number): void {
  const [out, middle, x0, x1] = [1.6, (front + back) / 2, -0.9, width + 0.9];
  const drop = (out * (ridge - eave)) / (front - middle);
  const inside = new Vector3(width / 2, eave - 6, middle);
  for (const edge of [front + out, back - out]) {
    const at = (x: number, t: number, lift: number): Vector3 => new Vector3(x, lerp(eave - drop, ridge, t) + lift, lerp(edge, middle, t));
    const tiles = Array.from({ length: courses }, (_, course) => {
      const [t0, t1] = [course / courses, (course + 1) / courses];
      return [at(x0, t0, 0.5), at(x1, t0, 0.5), at(x1, t1, 0.5), at(x0, t1, 0.5)];
    });
    parts.matte.push(polygons(tiles, tiles.map((_, course) => shade(color, (course % 2 === 0 ? 0.94 : 1.06) + 0.05 * rng())), inside));
    parts.trim.push(
      polygons([[at(x0, 0, 0), at(x1, 0, 0), at(x1, 0, 0.5), at(x0, 0, 0.5)], ...[x0, x1].map((x) => [at(x, 0, 0), at(x, 1, 0), at(x, 1, 0.5), at(x, 0, 0.5)])], 0xc9c4b8, inside),
      polygons([[at(x0, 0, 0), at(x1, 0, 0), at(x1, 1, 0), at(x0, 1, 0)]], 0x9d978a, new Vector3(width / 2, ridge + 20, middle)),
    );
  }
}

/** 獨棟的住宅：兩層或三層、斜屋頂，二樓凸出一個小陽台；前面有一小塊院子：矮牆、樹籬、木門，與停車的地方。 */
function home(parts: Parts, plan: HousePlan, rng: Rng, high: boolean): number {
  const { width, depth, floors, wall, accent } = plan;
  const front = -5.5;
  const [eave, back, middle] = [GROUND_FT + (floors - 1) * FLOOR_FT - 0.6, -depth, (front - depth) / 2];
  const ridge = eave + Math.min(7.5, depth * 0.24);
  parts.stucco.push(
    only(block(0, width, 0, eave, back, front, wall), 'left', 'right', 'front', 'back'),
    polygons([0, width].map((x) => [new Vector3(x, eave, front), new Vector3(x, eave, back), new Vector3(x, ridge, middle)]), wall, new Vector3(width / 2, eave, middle)),
  );
  pitchedRoof(parts, [width, front, back, eave, ridge], accent, rng, high ? 9 : 2);
  const count = Math.max(2, Math.round(width / 10));
  for (let floor = 1; floor < floors; floor += 1) {
    const y = GROUND_FT + (floor - 1) * FLOOR_FT;
    for (let column = 0; column < count; column += 1) {
      const balcony = floor === 1 && column === 0;
      const [wide, tall] = balcony ? [6.4, 6.2] : [3 + 2 * rng(), 3.8];
      const [left, low] = [((column + 0.5) * width) / count - wide / 2, y + (balcony ? 0.3 : 2.6)];
      windowAt(parts, [left, low, wide, tall], front, FRAME, rng, high);
      if (high && !balcony) {
        // 收雨戶的鐵盒子，貼在窗的一邊。
        const shutters = block(left + wide + 0.2, left + wide * 1.5 + 0.2, low - 0.1, low + tall + 0.1, front, front + 0.42, shade(wall, 0.82));
        parts.trim.push(only(shutters, 'front', 'left', 'right', 'up', 'down'));
      }
    }
  }
  // 小陽台：三面的欄板與底板。
  const [x0, x1, y, light] = [1, width / count + 1.4, GROUND_FT, mixed(wall, 0xe6e0d4, 0.5)];
  parts.stucco.push(
    only(block(x0, x1, y - 0.7, y + 3.3, front + 2.9, front + 3.2, light), 'front', 'back', 'up', 'left', 'right', 'down'),
    ...[x0, x1 - 0.3].map((x) => only(block(x, x + 0.3, y - 0.7, y + 3.3, front, front + 2.9, light), 'left', 'right', 'up', 'down')),
    only(block(x0, x1, y - 0.7, y - 0.1, front, front + 2.9, shade(wall, 0.9)), 'down', 'up'),
  );
  // 一樓：木頭的大門、一扇窗、車庫的捲門。
  const door = width * 0.44;
  parts.matte.push(only(block(door, door + 3.2, DOORSTEP_FT, 7.8, front, front + 0.16, 0x7a5238), 'front', 'left', 'right', 'up'));
  parts.trim.push(
    only(block(door - 0.8, door + 4, 8.1, 8.5, front, front + 2.6, 0x77726a), 'front', 'left', 'right', 'up', 'down'),
    only(block(width * 0.7, width - 0.9, 0, 7.8, front, front + 0.12, 0x9b958a), 'front', 'left', 'right', 'up'),
  );
  windowAt(parts, [1.8, 3, 5.4, 3.8], front, FRAME, rng, high);
  // 院子：矮牆圍到大門，牆後面的樹籬高一點。
  const gate = door - 1;
  parts.stucco.push(only(block(0, gate, 0, 3.6, -0.5, 0, shade(wall, 0.9)), 'front', 'back', 'up', 'left', 'right'));
  hedge(parts, 0.4, gate - 0.4, -1.8, 5.4, rng, high);
  if (high) {
    downpipe(parts, width - 0.4, front, eave - 0.4, shade(wall, 0.75));
  }
  return ridge;
}

/** 牆的顏色與陽台欄板（或雨棚、屋瓦）的顏色。正面多半背光：牆都挑淺的、暖的。 */
const PAINTS = {
  flats: [[0xe2dac9, 0xb98f6d], [0xdcd6c9, 0xe4dfd3], [0xd9c8a9, 0xe2d9c6], [0xe3ddd0, 0x93735b], [0xcdc6b8, 0xb9b2a3]],
  tiled: [[0xb5795a, 0x3e6353], [0xc6a47e, 0x7d3a30], [0xa8694d, 0x35506b], [0xd3bb92, 0x4f5f3c], [0xbd8a68, 0xa8483a]],
  home: [[0xe3dbca, 0x565b5e], [0xd8c9ab, 0x6b5346], [0xd2c8b6, 0x4a5258], [0xe4ddcf, 0x7a5c4c], [0xc7b698, 0x55504b]],
} as const satisfies Readonly<Record<HouseStyle, readonly (readonly [wall: number, accent: number])[]>>;
const BUILD = { flats, tiled, home } as const;

/** 背光的正面照得到對面反過來的光（曬到太陽的街、水面、花）；遊戲的環境光沒有算這一份，不補的話整排是暗灰色。 */
const BOUNCE = [1.62, 1.5, 1.38] as const;
function bounced(piece: BufferGeometry): BufferGeometry {
  const [normals, colors] = [piece.getAttribute('normal'), piece.getAttribute('color')];
  for (let index = 0; index < colors.count; index += 1) {
    if (normals.getZ(index) > 0.5) {
      colors.setXYZ(index, colors.getX(index) * BOUNCE[0], colors.getY(index) * BOUNCE[1], colors.getZ(index) * BOUNCE[2]);
    }
  }
  return piece;
}

/** 一排房子：沿著街從 from 排到 to，正面在 front 那條線上；facing 是正面朝哪邊（度：0 = 南、90 = 東、180 = 北、270 = 西）。 */
export interface HouseRow {
  readonly from: number;
  readonly to: number;
  readonly front: number;
  readonly facing: 0 | 90 | 180 | 270;
  /** 一棟一棟的樣子；排完了再從頭。 */
  readonly styles: readonly HouseStyle[];
  readonly depth: number;
  /** 開車時幾乎看不到，或很遠的一排：最好的畫質也用手機的版本。 */
  readonly plain?: boolean;
}

/** 把一排房子加進 parts，回傳每一棟擋鏡頭的方塊（關卡的英尺）。 */
export function houseRow(parts: Parts, { from, to, front, facing, styles, depth, plain = false }: HouseRow, detail: VehicleDetail, rng: Rng): BuildingBlock[] {
  const high = detail === 'high' && !plain;
  const turn = (facing * Math.PI) / 180;
  const [cos, sin] = [Math.round(Math.cos(turn)), Math.round(Math.sin(turn))];
  const row = Array.from({ length: Math.max(1, Math.round((to - from) / 31)) }, (_, index) => {
    const style = styles[index % styles.length] ?? 'flats';
    return { style, share: (style === 'home' ? 0.85 : 1.05) + 0.3 * rng(), paint: Math.floor(rng() * 5) };
  });
  const total = row.reduce((sum, { share }) => sum + share, 0);
  let along = 0;
  return row.map(({ style, share, paint }) => {
    const slot = (share / total) * (to - from);
    const [wall, accent] = PAINTS[style][paint] ?? PAINTS[style][0];
    const plan: HousePlan = {
      width: slot - 0.8 - 1.4 * rng(),
      depth: depth * (0.85 + 0.15 * rng()),
      floors: style === 'home' ? 2 + Math.round(0.8 * rng()) : 3 + Math.round(0.9 * rng()),
      wall: shade(wall, 0.95 + 0.08 * rng()),
      accent,
    };
    const house = createParts();
    const top = BUILD[style](house, plan, rng, high);
    if (style !== 'home') {
      roofThings(house, plan, top, rng, high);
    }
    if (high) {
      sideWindows(house, plan, plan.floors, rng);
    }
    // 沿著街的方向是 (cos, −sin)、往外是 (sin, cos)：左前角從這一格靠哪一頭算起，看它朝哪邊。
    const [setback, left] = [2 * rng(), along + (slot - plan.width) / 2];
    const start = cos - sin > 0 ? from + left : from + left + plan.width;
    const [x, z] = sin === 0 ? [start, front - cos * setback] : [front - sin * setback, start];
    const place = new Matrix4().makeRotationY(turn).setPosition(x, 0, z);
    addParts(parts, house, (piece) => (facing >= 180 ? bounced(piece) : piece).applyMatrix4(place));
    along += slot;
    const [a, b] = [new Vector3(0, 0, 0).applyMatrix4(place), new Vector3(plan.width, 0, -plan.depth).applyMatrix4(place)];
    return { x0: Math.min(a.x, b.x), x1: Math.max(a.x, b.x), back: Math.min(a.z, b.z), front: Math.max(a.z, b.z), top };
  });
}
