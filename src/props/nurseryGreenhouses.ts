// 兩座並排的溫室：西邊鋁架玻璃（賣室內植物），東邊中空板（育苗、聖誕紅）。山牆朝南；屋脊的氣窗開著，玻璃裡面凝著一層霧。單位是英尺。
import { Vector3 } from 'three';
import { createRng } from '../core/rng';
import type { VehicleDetail } from '../render/quality';
import { CREAM, FERN_GREEN, GALVANISED, pane, toned, vary, type Look, type NurseryParts } from './nurseryKit';
import { bedding, canTree, FLOWERS, GREENS, hangingBasket, plasticCan, type Species } from './nurseryPlants';
import { block, only, rod, shade, type Point } from './partShapes';
import { lettering } from './signLetters';
import { louver } from './storefrontKit';

const [FRONT, BACK, EAVE, RIDGE] = [-27, -112, 9, 16.5];
/** 門：半寬、高。 */
const DOOR = { half: 3, high: 7.6 };
const DOOR_GREEN = 0x46584d;

interface House {
  readonly x0: number;
  readonly x1: number;
  readonly skin: 'glass' | 'twinWall';
  readonly bar: number;
  readonly film: number;
  readonly alpha: number;
  /** 氣窗開在哪一面屋頂：1 是東邊。 */
  readonly vents: 1 | -1;
}
const GLASS: House = { x0: 4, x1: 31, skin: 'glass', bar: 0xaeb4ae, film: 0xdbe4df, alpha: 0.3, vents: -1 };
const POLY: House = { x0: 33, x1: 60, skin: 'twinWall', bar: 0x9fa5a0, film: 0xc4d4ce, alpha: 0.66, vents: -1 };

/** 屋頂上的一點：side 是東（1）或西（−1）那一面，t 從簷口 0 到屋脊 1。 */
function onRoof({ x0, x1 }: House, side: 1 | -1, t: number, z: number, lift = 0): Vector3 {
  const [middle, half] = [(x0 + x1) / 2, (x1 - x0) / 2];
  const slope = Math.hypot(half, RIDGE - EAVE);
  return new Vector3(middle + side * (half * (1 - t) + (lift * (RIDGE - EAVE)) / slope), EAVE + (RIDGE - EAVE) * t + (lift * half) / slope, z);
}

/** 皮：一片一片的玻璃或中空板，從北邊往南邊疊（半透明的要後面的先畫）。 */
function skin(parts: NurseryParts, house: House, { detail, rng }: Look): void {
  const { x0, x1, skin: kind, film, alpha } = house;
  const bays = detail === 'low' ? 5 : 10;
  const add = (corners: readonly Vector3[], across: (x: number, y: number, z: number) => number, milky = 1): void => {
    parts.sheer.push(pane(corners, kind, shade(film, vary(rng, 0.05)), Math.min(0.93, alpha * milky * vary(rng, 0.16)), across));
  };
  const [byX, byZ] = [(x: number): number => x, (_x: number, _y: number, z: number): number => z];
  const middle = (x0 + x1) / 2;
  const upright = (a: number, b: number, z: number): Vector3[] => [new Vector3(a, 0.8, z), new Vector3(b, 0.8, z), new Vector3(b, EAVE, z), new Vector3(a, EAVE, z)];
  add([new Vector3(x1, 0.8, BACK), new Vector3(x0, 0.8, BACK), new Vector3(x0, EAVE, BACK), new Vector3(middle, RIDGE, BACK), new Vector3(x1, EAVE, BACK)], byX, 1.25);
  for (let bay = 0; bay < bays; bay += 1) {
    const [z0, z1] = [BACK + (bay / bays) * (FRONT - BACK), BACK + ((bay + 1) / bays) * (FRONT - BACK)];
    add([new Vector3(x1, 0.8, z1), new Vector3(x1, 0.8, z0), new Vector3(x1, EAVE, z0), new Vector3(x1, EAVE, z1)], byZ);
    add([new Vector3(x0, 0.8, z0), new Vector3(x0, 0.8, z1), new Vector3(x0, EAVE, z1), new Vector3(x0, EAVE, z0)], byZ);
    // 屋頂刷了一層白灰遮陽：比牆霧。
    add([onRoof(house, 1, 0, z1), onRoof(house, 1, 0, z0), onRoof(house, 1, 1, z0), onRoof(house, 1, 1, z1)], byZ, 1.5);
    add([onRoof(house, -1, 0, z0), onRoof(house, -1, 0, z1), onRoof(house, -1, 1, z1), onRoof(house, -1, 1, z0)], byZ, 1.5);
  }
  const [left, right] = [middle - DOOR.half, middle + DOOR.half];
  for (const [a, b] of [[x0, (x0 + left) / 2], [(x0 + left) / 2, left], [right, (right + x1) / 2], [(right + x1) / 2, x1]] as const) {
    add(upright(a, b, FRONT), byX);
  }
  add([new Vector3(left, DOOR.high + 0.2, FRONT), new Vector3(right, DOOR.high + 0.2, FRONT), new Vector3(right, EAVE, FRONT), new Vector3(left, EAVE, FRONT)], byX);
  add([new Vector3(x0, EAVE, FRONT), new Vector3(middle, EAVE, FRONT), new Vector3(middle, RIDGE, FRONT)], byX);
  add([new Vector3(middle, EAVE, FRONT), new Vector3(x1, EAVE, FRONT), new Vector3(middle, RIDGE, FRONT)], byX);
}

/** 骨架：混凝土的牆腳、柱、簷口的水槽、屋脊、一根一根的椽子與裡面的桁架。 */
function frame(parts: NurseryParts, house: House, { detail, rng }: Look): void {
  const { x0, x1, bar } = house;
  const low = detail === 'low';
  const middle = (x0 + x1) / 2;
  const [left, right] = [middle - DOOR.half, middle + DOOR.half];
  const curb = (a: number, b: number, z0: number, z1: number): void => {
    parts.stone.push(toned(only(block(a, b, 0, 0.82, z0, z1, 0xa39e93), 'front', 'left', 'right', 'up'), (_x, y) => (y < 0.4 ? 0.74 : 1)));
  };
  curb(x0 - 0.25, x0 + 0.25, BACK, FRONT + 0.2);
  curb(x1 - 0.25, x1 + 0.25, BACK, FRONT + 0.2);
  curb(x0, left - 0.1, FRONT - 0.25, FRONT + 0.2);
  curb(right + 0.1, x1, FRONT - 0.25, FRONT + 0.2);
  parts.stone.push(only(block(x0, x1, 0, 0.1, BACK, FRONT, 0x837f76), 'up'));

  const metal = (a: Point, b: Point, radius: number, sides = 4): void => {
    parts.metal.push(rod(a, b, radius, radius, shade(bar, vary(rng, 0.04)), sides, 0.02));
  };
  const plain = (a: number, b: number, y0: number, y1: number, z0: number, z1: number, color = bar): void => {
    parts.metal.push(only(block(a, b, y0, y1, z0, z1, color), 'front', 'left', 'right', 'up', 'down'));
  };
  const posts = low ? 5 : 10;
  for (let index = 0; index <= posts; index += 1) {
    const z = FRONT + (index / posts) * (BACK - FRONT);
    for (const x of [x0, x1]) {
      plain(x - 0.13, x + 0.13, 0.8, EAVE, z - 0.1, z + 0.1);
    }
    if (index % (low ? 5 : 2) === 0) {
      // 桁架：下弦與兩根斜撐。
      metal([x0, EAVE, z], [x1, EAVE, z], 0.07, 3);
      metal([middle, RIDGE - 0.2, z], [middle, EAVE, z], 0.05, 3);
      for (const side of low ? [] : [-1, 1]) {
        metal([middle + side * 6.4, EAVE, z], [middle + side * 6.4, EAVE + 3.9, z], 0.045, 3);
      }
    }
  }
  const rafters = low ? 5 : 20;
  for (const side of [-1, 1] as const) {
    for (let index = 0; index <= rafters; index += 1) {
      const z = FRONT + (index / rafters) * (BACK - FRONT);
      const heavy = index === 0 || index === rafters;
      metal(onRoof(house, side, 0, z, 0.06).toArray(), onRoof(house, side, 1, z, 0.06).toArray(), heavy ? 0.13 : 0.085, heavy ? 4 : 3);
    }
    for (const t of low ? [0.5] : [0.34, 0.68]) {
      metal(onRoof(house, side, t, FRONT, -0.08).toArray(), onRoof(house, side, t, BACK, -0.08).toArray(), 0.05, 3);
    }
    // 簷口的水槽，積著葉子與鏽水的痕跡。
    const x = side < 0 ? x0 : x1;
    parts.metal.push(toned(only(block(x - 0.26, x + 0.26, EAVE - 0.12, EAVE + 0.2, BACK - 0.2, FRONT + 0.25, shade(bar, 0.9)), 'left', 'right', 'front', 'up', 'down'), (_x, y) => (y > EAVE ? 1 : 0.78)));
  }
  parts.metal.push(only(block(middle - 0.2, middle + 0.2, RIDGE - 0.08, RIDGE + 0.14, BACK - 0.1, FRONT + 0.12, bar), 'left', 'right', 'up', 'front'));

  // 山牆：門框、直樑、兩道橫檔。
  for (const x of [(x0 + left) / 2, (right + x1) / 2]) {
    plain(x - 0.09, x + 0.09, 0.8, EAVE + 2.8, FRONT - 0.05, FRONT + 0.12);
  }
  for (const x of [left, right]) {
    plain(x - 0.12, x + 0.12, 0, EAVE, FRONT - 0.08, FRONT + 0.16, DOOR_GREEN);
  }
  plain(left - 0.12, right + 0.12, DOOR.high, DOOR.high + 0.24, FRONT - 0.08, FRONT + 0.18, DOOR_GREEN);
  plain(x0, x1, EAVE - 0.1, EAVE + 0.1, FRONT - 0.04, FRONT + 0.14);
  plain(x0, left, 3.3, 3.46, FRONT - 0.03, FRONT + 0.1);
  plain(right, x1, 3.3, 3.46, FRONT - 0.03, FRONT + 0.1);
  // 水從簷口的水槽下來，接到前面的角落。
  for (const x of [x0 + 0.1, x1 - 0.1]) {
    metal([x, EAVE, FRONT + 0.32], [x, 0.3, FRONT + 0.32], 0.11, low ? 4 : 6);
  }
}

/** 屋脊旁邊的氣窗：掀開的一片一片，下面有撐桿。 */
function ridgeVents(parts: NurseryParts, house: House, { detail, rng }: Look): void {
  const { vents, film, skin: kind, bar, alpha } = house;
  const [count, long, wide] = [5, 12.6, 3.4];
  const half = (house.x1 - house.x0) / 2;
  const slope = Math.atan2(RIDGE - EAVE, half);
  for (let index = 0; index < count; index += 1) {
    const [z1, open] = [FRONT - 5 - index * 15.4, index === 3 ? 0.08 : 0.52 + 0.06 * rng()];
    const z0 = z1 - long;
    const hinge = onRoof(house, vents, 1, 0, 0.12);
    const reach = (t: number, z: number): Vector3 => new Vector3(hinge.x + vents * wide * t * Math.cos(slope - open), hinge.y + 0.06 - wide * t * Math.sin(slope - open), z);
    const corners = vents > 0 ? [reach(1, z1), reach(1, z0), reach(0, z0), reach(0, z1)] : [reach(1, z0), reach(1, z1), reach(0, z1), reach(0, z0)];
    parts.sheer.push(pane(corners, kind, film, Math.min(0.9, alpha * 1.7), (_x, _y, z) => z));
    const edge = (a: Vector3, b: Vector3): void => {
      parts.metal.push(rod(a.toArray(), b.toArray(), 0.07, 0.07, bar, 3, 0.02));
    };
    edge(reach(1, z0), reach(1, z1));
    edge(reach(0, z0), reach(1, z0));
    edge(reach(0, z1), reach(1, z1));
    for (const z of detail === 'low' ? [] : [z0 + 2, (z0 + z1) / 2, z1 - 2]) {
      edge(onRoof(house, vents, 1 - (wide * 0.85) / (half / Math.cos(slope)), z), reach(0.85, z));
    }
  }
}

/** 裡面一長條的花台：前面的看得到一盆一盆，後面的只剩輪廓。 */
function table(parts: NurseryParts, x: readonly [number, number], near: Species, far: Species, size: number, look: Look): void {
  const { detail } = look;
  const top = 2.5;
  parts.metal.push(only(block(x[0], x[1], top - 0.18, top, BACK + 4, FRONT - 3, 0x8f958f), 'front', 'left', 'right', 'up'));
  for (let z = FRONT - 4; z > BACK + 6; z -= detail === 'low' ? 26 : 9) {
    parts.rust.push(only(block(x[0] + 0.2, x[1] - 0.2, 0.1, top - 0.15, z - 0.07, z + 0.07, GALVANISED), 'front'));
  }
  bedding(parts, x, [FRONT - 19, FRONT - 3], top, near, look, size);
  bedding(parts, x, [BACK + 4, FRONT - 19], top, far, look, 2.1 * size);
}

const FERN_BASKET: Species = { ...GREENS.fern, bloom: GREENS.ivy.leaf, head: 0.2 };
const TROPICAL: Species = { leaf: [0x4f8136, 0x6a9a44, 0x3f6f30], spread: 0.42, tall: 1.1 };
const POINSETTIA: Species = { leaf: [0x3f6a32, 0x4a7638], spread: 0.32, tall: 0.55, bloom: [0xc22a2a, 0xd23c34, 0xe8d8c4], head: 0.22, heads: 3 };
const SEEDLINGS: Species = { leaf: [0x86ad48, 0x749c40], spread: 0.26, tall: 0.2 };

export function greenhouses(parts: NurseryParts, housePlants: string, detail: VehicleDetail): void {
  const look: Look = { detail, rng: createRng(0x4a31) };
  const { rng } = look;
  const low = detail === 'low';
  // 玻璃的那一座：中間是走道，兩邊各兩排；門口一對高的，桁架下掛著吊盆。
  table(parts, [5.2, 9], GREENS.fern, GREENS.fern, 1.9, look);
  table(parts, [10.6, 14.2], TROPICAL, GREENS.basil, 1.9, look);
  table(parts, [20.8, 24.4], GREENS.coleus, GREENS.basil, 1.9, look);
  table(parts, [26, 29.8], TROPICAL, GREENS.fern, 1.9, look);
  for (const [x, z] of [[13.2, -29.3], [21.9, -29.35]] as const) {
    canTree(parts, [x, plasticCan(parts, x, z, 0.1, 0.62, 1, detail, 0xa9563a), z], 'lemon', 5, look);
  }
  for (const [x, z] of low ? [] : ([[8, -31], [12.4, -33], [22.6, -32], [27.4, -34], [16, -44]] as const)) {
    hangingBasket(parts, [x, EAVE, z], 1.7, rng() < 0.5 ? FERN_BASKET : FLOWERS.petunia, look);
  }
  // 中空板的那一座：聖誕紅一片紅，另外一邊是育苗盤。
  table(parts, [34.4, 41.4], POINSETTIA, POINSETTIA, 1.9, look);
  table(parts, [51.6, 58.6], SEEDLINGS, SEEDLINGS, 1.9, look);
  for (const house of [GLASS, POLY]) {
    frame(parts, house, look);
    skin(parts, house, look);
    ridgeVents(parts, house, look);
  }

  // 玻璃溫室：拉門開了一扇，門楣上的招牌。
  const middle = (GLASS.x0 + GLASS.x1) / 2;
  const leaf = (x0: number, z: number): void => {
    const [x1, y1] = [x0 + 3, DOOR.high - 0.05];
    for (const [a, b, c, d] of [[x0, x0 + 0.22, 0.12, y1], [x1 - 0.22, x1, 0.12, y1], [x0, x1, 0.12, 0.9], [x0, x1, 3.3, 3.5], [x0, x1, y1 - 0.25, y1]] as const) {
      parts.metal.push(only(block(a, b, c, d, z - 0.05, z + 0.05, DOOR_GREEN), 'front', 'left', 'right', 'up', 'back'));
    }
    parts.sheer.push(pane([new Vector3(x0, 0.8, z), new Vector3(x1, 0.8, z), new Vector3(x1, y1, z), new Vector3(x0, y1, z)], 'glass', GLASS.film, 0.26));
  };
  leaf(middle - 3, FRONT + 0.05);
  leaf(middle - 2.7, FRONT + 0.24);
  const board = [middle - 4.6, middle + 4.6, EAVE + 0.3, EAVE + 1.75] as const;
  parts.matte.push(only(block(...board, FRONT + 0.14, FRONT + 0.26, FERN_GREEN), 'front', 'left', 'right', 'up', 'down'));
  parts.letters.push(lettering(housePlants, { x: middle, y: EAVE + 0.68, z: FRONT + 0.27, height: 0.72, depth: low ? 0 : 0.05, color: CREAM }, detail));

  // 中空板溫室：兩扇門往外推開，靠在牆上；門上面是排風的百葉。
  const [poly0, poly1] = [(POLY.x0 + POLY.x1) / 2 - DOOR.half, (POLY.x0 + POLY.x1) / 2 + DOOR.half];
  for (const x of [poly0 - 2.95, poly1 + 0.05]) {
    for (const [a, b, c, d] of [[0, 0.24, 0.15, 7.4], [2.66, 2.9, 0.15, 7.4], [0, 2.9, 0.15, 0.5], [0, 2.9, 3.4, 3.65], [0, 2.9, 7.1, 7.4]] as const) {
      parts.metal.push(only(block(x + a, x + b, c, d, FRONT + 0.2, FRONT + 0.32, DOOR_GREEN), 'front', 'left', 'right', 'up'));
    }
    parts.sheer.push(pane([new Vector3(x, 0.3, FRONT + 0.24), new Vector3(x + 2.9, 0.3, FRONT + 0.24), new Vector3(x + 2.9, 7.3, FRONT + 0.24), new Vector3(x, 7.3, FRONT + 0.24)], 'twinWall', POLY.film, 0.7));
  }
  louver(parts, (POLY.x0 + POLY.x1) / 2, 10, FRONT + 0.1, 3.2, 2.6, 0x7f8782, detail);
}
