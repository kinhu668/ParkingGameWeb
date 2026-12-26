// 1-4 推車地獄的會員制量販店：一座倉庫的正面。左邊是輪胎中心的展示間，中間靠牆兩排推車，右邊高起來的門廊是入口。
// 正面與右側的牆看得到，左側與背面只有素的牆。依材質合併成一種一個網格，顏色在頂點上；店內在 clubInterior.ts。
// 單位是英尺，最後整組換成公尺。本地座標：正面的外緣是 z = 0、朝 +Z（停車場）；x 往看的人的右手邊，原點在正面的中點；
// y = 0 是店前走道的頂面。主牆退在 z = −2.5：門廊與輪胎中心才凸得出來，推車也才有地方放。
import { CylinderGeometry, Vector3, type BufferGeometry, type Group } from 'three';
import { createRng, type Rng } from '../core/rng';
import { ftToM } from '../core/units';
import { signText } from '../level/environmentSigns';
import type { VehicleDetail } from '../render/quality';
import { tire, tireInterior, warehouseInterior } from './clubInterior';
import { glowing, poster } from './interiorKit';
import { createBinGeometry, tinted } from './lotProps';
import { shoppingCartParts } from './obstacleMeshes';
import { bar, block, only } from './partShapes';
import { lettering } from './signLetters';
import {
  addressPlate,
  airConditioner,
  ALUMINIUM,
  assembleBuilding,
  bench,
  createParts,
  disc,
  downspout,
  electricalBox,
  flatCanopy,
  glassDoor,
  glazing,
  gooseneck,
  hoseBib,
  joint,
  louver,
  panel,
  roofVent,
  shell,
  skylight,
  stain,
  stoneBase,
  tube,
  wall,
  type BuildingOptions,
  type Opening,
  type Parts,
} from './storefrontKit';
import { polygons, shade, shrub } from './victorianHouse';

const CREAM = 0xf6efdc;
const TEAL = 0x12706c;
const ORANGE = 0xe8822a;
const CONCRETE = 0xcdc0a6;
const PORTAL_CONCRETE = 0xe4dccb;
const SIDING = 0x98948a;
const BLOCKWORK = 0x74685a;
const SILL = 0xaea38f;
const STEEL = 0x353c3e;
const BRONZE = 0x3f3a35;
const CAP = 0x57524a;
const GALVANIZED = 0x9fa5a5;
const YELLOW = 0xd9a21f;
const TPO = 0xd9d8d0;

/** 主牆的位置：正面、右側（朝 +X）與左側；屋頂與女兒牆的高度。 */
const WALL_Z = -2.5;
const [LEFT, RIGHT] = [-67.4, 66.7];
const BACK = -80;
const [TOP, DECK] = [30, 26.4];
/** 牆由下往上：石塊牆腳、兩皮預鑄水泥板、波浪板；腰帶蓋在波浪板上。 */
const COURSES = [4.3, 8.65, 13] as const;
const BAND = { orange: 18.6, teal: 19.2, top: 24.4 } as const;

const TIRES = { x0: -61, x1: -23, z: -0.9, top: 17.6 } as const;
const PORTAL = { x0: 11, x1: 51, z: -0.45, top: 37.5 } as const;
const DOORS = [
  [19.4, 29.4, 0, 14],
  [32.6, 42.6, 0, 14],
] as const satisfies readonly Opening[];
const CANOPY = { x0: 12.6, x1: 49.4, low: 14.6, high: 16.4, z: 8.75 } as const;
/** 推車上方的斜雨遮：左右、靠牆的高度與前緣。 */
const SHELTER = { x0: -19.6, x1: 2.9, high: 12.6, low: 11, z: 4.2 } as const;

// ── 牆的零件（都朝 +Z；右側的牆做好再轉過去）────────────────────────────────────

/** 四邊磨斜角的一片板：相鄰兩片之間自然是一道 V 形的縫（預鑄水泥板、鋁板）。 */
function slab([x0, x1, y0, y1]: Opening, z: number, color: number, bevel = 0.09): BufferGeometry {
  const [a, b, c, d] = [x0 + bevel, x1 - bevel, y0 + bevel, y1 - bevel];
  const at = (x: number, y: number, back = 0): Vector3 => new Vector3(x, y, z - back);
  return polygons(
    [
      [at(a, c), at(b, c), at(b, d), at(a, d)],
      [at(x0, y0, bevel), at(x1, y0, bevel), at(b, c), at(a, c)],
      [at(a, d), at(b, d), at(x1, y1, bevel), at(x0, y1, bevel)],
      [at(x0, y0, bevel), at(a, c), at(a, d), at(x0, y1, bevel)],
      [at(b, c), at(x1, y0, bevel), at(x1, y1, bevel), at(b, d)],
    ],
    color,
  );
}

/** 直的波浪板：每呎一道梯形的肋；low 的肋又寬又疏。 */
function ribbed(x0: number, x1: number, y0: number, y1: number, z: number, detail: VehicleDetail): BufferGeometry {
  const count = Math.max(1, Math.round((x1 - x0) / (detail === 'low' ? 6 : 1)));
  const pitch = (x1 - x0) / count;
  const outline: [number, number][] = [[x0, 0]];
  for (let rib = 0; rib < count; rib += 1) {
    const middle = x0 + (rib + 0.5) * pitch;
    outline.push([middle - 0.21, 0], [middle - 0.12, 0.13], [middle + 0.12, 0.13], [middle + 0.21, 0]);
  }
  outline.push([x1, 0]);
  const faces = outline.slice(0, -1).map(([ax, az], index) => {
    const [bx, bz] = outline[index + 1] ?? [ax, az];
    return [new Vector3(ax, y0, z + az), new Vector3(bx, y0, z + bz), new Vector3(bx, y1, z + bz), new Vector3(ax, y1, z + az)];
  });
  // 一張鋼板寬 3 ft：每一張的深淺差一點點。
  return polygons(faces, outline.map(([x]) => shade(SIDING, 0.96 + 0.025 * (Math.abs(Math.floor(x / 3) * 7) % 4))));
}

/** 石塊牆腳與上面一圈滴水的蓋板；low 是一整條。 */
function plinth(parts: Parts, [x0, x1, height]: readonly [number, number, number], z0: number, z1: number, detail: VehicleDetail, rng: Rng): void {
  parts.stone.push(
    ...(detail === 'low'
      ? [only(block(x0, x1, 0, height, z0, z1, BLOCKWORK), 'front', 'left', 'right')]
      : stoneBase([x0, x1, height], z0, z1, BLOCKWORK, detail, rng)),
    only(block(x0 - 0.1, x1 + 0.1, height, height + 0.3, z0, z1 + 0.14, SILL), 'front', 'up', 'down', 'left', 'right'),
  );
}

/** 主牆的一格：兩端，與開口的上緣（這一格的牆腳空著，從那裡以上才有牆）。 */
type Bay = readonly [x0: number, x1: number, head?: number];

/** 石塊牆腳與兩皮預鑄水泥板；每一格深淺不同（分開灌的）。 */
function masonry(parts: Parts, bays: readonly Bay[], z: number, detail: VehicleDetail, rng: Rng): void {
  for (const [x0, x1, head = 0] of bays) {
    const tone = shade(CONCRETE, 0.93 + 0.12 * rng());
    for (const [index, low] of COURSES.slice(0, -1).entries()) {
      const high = COURSES[index + 1] ?? low;
      if (high > head) {
        parts.stucco.push(slab([x0, x1, Math.max(low, head), high], z + 0.12, tone));
      }
    }
    if (head === 0) {
      plinth(parts, [x0, x1, 4], z, z + 0.5, detail, rng);
    }
  }
}

/** 水泥板上面的波浪板（腰帶上下各一段）、分界的泛水條。 */
function siding(parts: Parts, x0: number, x1: number, z: number, detail: VehicleDetail, low: number = COURSES[2]): void {
  parts.trim.push(
    ribbed(x0, x1, low, BAND.orange, z, detail),
    ribbed(x0, x1, BAND.top, TOP - 0.6, z, detail),
    only(block(x0, x1, low - 0.05, low + 0.25, z, z + 0.34, CAP), 'front', 'up', 'down', 'left', 'right'),
  );
}

/** 腰帶：青綠的鋁板一片一片，下面一條橘色的線；從壁柱前面整條繞過去。 */
function band(parts: Parts, x0: number, x1: number, z: number): void {
  const count = Math.round((x1 - x0) / 8.2);
  const wide = (x1 - x0) / count;
  for (let index = 0; index < count; index += 1) {
    const left = x0 + index * wide;
    parts.trim.push(slab([left, left + wide, BAND.teal, BAND.top - 0.1], z + 0.6, shade(TEAL, 0.94 + 0.05 * ((index * 5) % 3)), 0.05));
  }
  parts.trim.push(
    only(block(x0, x1, BAND.top - 0.1, BAND.top + 0.05, z, z + 0.7, shade(TEAL, 0.7)), 'front', 'up', 'down', 'left', 'right'),
    only(block(x0 - 0.1, x1 + 0.1, BAND.orange, BAND.teal, z, z + 0.78, ORANGE), 'front', 'up', 'down', 'left', 'right'),
  );
}

/** 預鑄的壁柱：從牆腳到女兒牆，腰帶從它前面過去。 */
function pier(parts: Parts, x0: number, x1: number, z: number, detail: VehicleDetail, rng: Rng): void {
  parts.stucco.push(
    only(block(x0, x1, COURSES[0], TOP - 0.6, z, z + 0.42, PORTAL_CONCRETE), 'front', 'left', 'right'),
    ...[8.65, 13, 27].map((y) => joint(x0, x1, y - 0.05, y + 0.05, z + 0.43, PORTAL_CONCRETE)),
  );
  plinth(parts, [x0 - 0.33, x1 + 0.33, 4], z, z + 0.75, detail, rng);
}

/** 軸朝 +Z 的短圓柱：輪子、消防接頭、警鈴。 */
function knob(x: number, y: number, z0: number, z1: number, radius: number, color: number, segments: number): BufferGeometry {
  return tinted(new CylinderGeometry(radius, radius, z1 - z0, segments).rotateX(Math.PI / 2).translate(x, y, (z0 + z1) / 2), color);
}

/** 牆上的投光燈：斜的燈罩、朝下的燈面與上面一根電線管。 */
function wallPack(parts: Parts, x: number, y: number, z: number, conduitTop: number, lampsLit: boolean): void {
  const outline = [[0, 0], [0.12, 0], [0.66, 0.3], [0.5, 0.85], [0, 0.85]] as const;
  const at = (side: number, index: number): Vector3 => {
    const [out, up] = outline[index] ?? [0, 0];
    return new Vector3(x + side * 0.6, y + up, z + out);
  };
  const strip = (from: number): Vector3[] => [at(-1, from), at(1, from), at(1, from + 1), at(-1, from + 1)];
  parts.trim.push(
    polygons([strip(2), strip(3), [0, 1, 2, 3, 4].map((index) => at(1, index)), [4, 3, 2, 1, 0].map((index) => at(-1, index))], STEEL),
    only(block(x - 0.05, x + 0.05, y + 0.85, conduitTop, z, z + 0.1, GALVANIZED), 'front', 'left', 'right'),
  );
  parts.inside.push(glowing(polygons([strip(1)], 0xffffff), lampsLit ? [3.6, 3, 2] : [0.62, 0.6, 0.54]));
}

/** 女兒牆的溢流孔：鍍鋅的框、黑的洞、滴水的舌頭；底下的水痕流過波浪板與腰帶。 */
function scupper(parts: Parts, x: number, z: number): void {
  const y = DECK + 0.15;
  parts.metal.push(
    only(block(x - 0.7, x + 0.7, y - 0.12, y + 0.72, z, z + 0.18, GALVANIZED), 'front', 'left', 'right', 'up', 'down'),
    panel(x - 0.52, x + 0.52, y, y + 0.56, z + 0.2, 0x15181a),
    only(block(x - 0.56, x + 0.56, y - 0.06, y, z + 0.18, z + 0.55, GALVANIZED), 'front', 'left', 'right', 'up', 'down'),
  );
  parts.stains.push(stain(x, 1.5, y - 0.1, 6, 2.1, z + 0.12, 500 + Math.round(x)), stain(x, 1.6, BAND.top - 0.1, 6, 4.6, z + 0.6, 600 + Math.round(x)));
}

/** 素面的鋼門（安全門）：鋼門框、門片、踢板、鉸鏈與門上的小雨遮。 */
function steelDoor(parts: Parts, x0: number, x1: number, head: number, z: number): void {
  const frame = 0x55524a;
  parts.metal.push(
    only(block(x0, x0 + 0.25, 0, head, z - 0.4, z + 0.3, frame), 'front', 'left', 'right'),
    only(block(x1 - 0.25, x1, 0, head, z - 0.4, z + 0.3, frame), 'front', 'left', 'right'),
    only(block(x0, x1, head - 0.25, head, z - 0.4, z + 0.3, frame), 'front', 'up', 'down'),
    panel(x0 + 0.25, x1 - 0.25, 0, head - 0.25, z - 0.1, 0x7f7a6c),
    panel(x0 + 0.35, x1 - 0.35, 0.12, 1, z - 0.06, 0x9fa3a2),
    ...[0.8, head / 2, head - 1].map((y) => only(block(x0 + 0.2, x0 + 0.34, y, y + 0.4, z - 0.1, z - 0.02, 0x4a4a46), 'front', 'right')),
    only(block(x1 - 0.62, x1 - 0.42, 3.3, 3.7, z - 0.1, z + 0.04, 0xb8bab6), 'front', 'left', 'right', 'up'),
  );
  parts.trim.push(only(block(x0 - 0.35, x1 + 0.35, head + 0.3, head + 0.46, z, z + 1.2, STEEL), 'front', 'left', 'right', 'up', 'down'));
}

// ── 正面與右側的主牆 ───────────────────────────────────────────────────────────

/** 正面的主牆：輪胎中心與門廊之外的部分。中間有一個掛著塑膠條的小門（推車從這裡推進去），右邊一扇安全門。 */
function frontWall(parts: Parts, lampsLit: boolean, detail: VehicleDetail): void {
  const rng = createRng(0x4c1b);
  const z = WALL_Z;
  const [cart0, cart1, cartHead] = [3.4, 9.6, 8.2];
  const [exit0, exit1, exitHead] = [59.2, 62.8, 7.5];
  masonry(
    parts,
    [
      [LEFT + 2.5, TIRES.x0],
      [-20, -8.4],
      [-8.4, cart0],
      [cart0, cart1, cartHead],
      [cart1, PORTAL.x0],
      [PORTAL.x1, exit0],
      [exit0, exit1, exitHead],
      [exit1, 64.3],
    ],
    z,
    detail,
    rng,
  );
  siding(parts, LEFT + 2.5, TIRES.x0, z, detail);
  siding(parts, TIRES.x0, TIRES.x1, z, detail, TIRES.top);
  siding(parts, TIRES.x1, PORTAL.x0, z, detail);
  siding(parts, PORTAL.x1, 64.3, z, detail);
  for (const [x0, x1] of [[LEFT, LEFT + 2.6], [-22.9, -20], [64.2, RIGHT + 0.42]] as const) {
    pier(parts, x0, x1, z, detail, rng);
  }
  band(parts, LEFT - 0.5, PORTAL.x0, z);
  band(parts, PORTAL.x1, RIGHT + 0.6, z);

  // 推車的門：鋼框裡一條一條透明的塑膠條，疊起來的地方比較白；最右邊的被推開了。
  parts.metal.push(
    only(block(cart0, cart0 + 0.3, 0, cartHead, z - 0.6, z + 0.56, STEEL), 'front', 'left', 'right'),
    only(block(cart1 - 0.3, cart1, 0, cartHead, z - 0.6, z + 0.56, STEEL), 'front', 'left', 'right'),
    only(block(cart0, cart1, cartHead - 0.45, cartHead, z - 0.6, z + 0.3, STEEL), 'front', 'up', 'down'),
  );
  parts.glass.push(panel(cart0 + 0.3, cart1 - 0.9, 0.2, cartHead - 0.4, z - 0.45, 0xffffff));
  for (let x = cart0 + 0.34; x < cart1 - 0.8; x += 0.42 + 0.16 * rng()) {
    parts.matte.push(panel(x, x + 0.06, 0.08 + 0.2 * rng(), cartHead - 0.4, z - 0.42, shade(0x8f9a92, 0.7 + 0.4 * rng())));
  }
  steelDoor(parts, exit0, exit1, exitHead, z);

  for (const x of [-44, -9, 57]) {
    scupper(parts, x, z);
  }
  for (const x of [6.5, 61]) {
    wallPack(parts, x, 9.8, z + 0.12, COURSES[2], lampsLit);
  }
  for (const x of [10.3, 51.9]) {
    downspout(parts, x, z + 0.12, BAND.orange, shade(CONCRETE, 0.8), detail);
  }
  fireConnection(parts, -21.45, z, detail);
  electricalBox(parts, -63, 5.2, z + 0.12, COURSES[2]);
  parts.stains.push(
    stain(57, 11, COURSES[2] - 0.05, 6, 3, z + 0.12, 72),
    stain(-28, 70, BAND.teal - 0.6, 22, 2.6, z + 0.14, 73),
    stain(-24, 80, TOP - 0.6, 30, 2.2, z + 0.13, 74),
    stain(57, 12, TOP - 0.6, 7, 2, z + 0.13, 75),
  );
}

/** 消防車的接水口（前面要空著，所以裝在兩間店中間的壁柱上）：紅色的底座上兩個銅接頭，高一點的地方一個紅色的警鈴。 */
function fireConnection(parts: Parts, x: number, z: number, detail: VehicleDetail): void {
  const segments = detail === 'low' ? 7 : 14;
  parts.metal.push(
    knob(x, 2.7, z + 0.75, z + 0.84, 0.62, 0xa3261f, segments),
    ...[-0.32, 0.32].flatMap((dx) => [
      knob(x + dx, 2.7, z + 0.84, z + 1.25, 0.2, 0xa8874a, segments),
      knob(x + dx, 2.7, z + 1.25, z + 1.37, 0.26, 0xc09a52, segments),
    ]),
    knob(x, 10.4, z + 0.42, z + 0.7, 0.42, 0xa3261f, segments),
    only(block(x - 0.05, x + 0.05, 10.8, BAND.orange, z + 0.42, z + 0.52, GALVANIZED), 'front', 'left', 'right'),
  );
}

/** 推車上方的斜雨遮：深古銅色的立縫鋼板、撐在牆上的三角托架、前緣的天溝；推車與等車的人淋不到雨。 */
function cartShelter(parts: Parts, lampsLit: boolean, detail: VehicleDetail): void {
  const { x0, x1, high, low, z } = SHELTER;
  const wallZ = WALL_Z + 0.14;
  const at = (x: number, out: number, lift: number): readonly [number, number, number] => [x, high + (low - high) * out + lift, wallZ + (z - wallZ) * out];
  const sheet = (lift: number, color: number, flip: boolean): BufferGeometry => {
    const corners = [at(x0, 1, lift), at(x1, 1, lift), at(x1, 0, lift), at(x0, 0, lift)].map((corner) => new Vector3(...corner));
    return polygons([flip ? corners.reverse() : corners], color);
  };
  parts.trim.push(
    sheet(0.1, BRONZE, false),
    sheet(0, 0x8d877a, true),
    // 天溝與兩側的封邊。
    only(block(x0 - 0.12, x1 + 0.12, low - 0.42, low + 0.16, z, z + 0.36, BRONZE), 'front', 'up', 'down', 'left', 'right', 'back'),
    ...[x0, x1].map((x) => only(bar(at(x, 0, -0.1), at(x, 1, -0.1), 0.3, BRONZE), 'left', 'right', 'up', 'down')),
  );
  const seams = detail === 'low' ? 5 : 16;
  for (let seam = 1; seam < seams; seam += 1) {
    const x = x0 + ((x1 - x0) * seam) / seams;
    parts.trim.push(only(bar(at(x, 0, 0.16), at(x, 1, 0.16), 0.13, BRONZE), 'left', 'right', 'up'));
  }
  for (const x of [x0 + 0.5, -14.1, -8.4, -2.7, x1 - 0.5]) {
    parts.trim.push(
      only(bar(at(x, 0, -0.16), at(x, 0.97, -0.16), 0.24, STEEL), 'left', 'right', 'down'),
      only(bar([x, 8.9, wallZ], at(x, 0.62, -0.2), 0.2, STEEL), 'left', 'right', 'up', 'down'),
      only(block(x - 0.2, x + 0.2, 8.6, high - 0.1, wallZ - 0.02, wallZ + 0.12, STEEL), 'front', 'left', 'right'),
    );
  }
  for (const x of [-16.9, -11.2, -5.5, 0.1]) {
    const [, y, lampZ] = at(x, 0.5, -0.12);
    parts.inside.push(glowing(only(block(x - 1.6, x + 1.6, y, y + 0.1, lampZ - 0.2, lampZ + 0.2, 0xffffff), 'front', 'down'), lampsLit ? [3.4, 3, 2.3] : [1.2, 1.15, 1]));
  }
  parts.stains.push(stain((x0 + x1) / 2, x1 - x0, 8.6, 9, 3.2, WALL_Z + 0.12, 71));
}

/** 右側的牆：和正面同一套，先照朝 +Z 的做好（x = 離正面多遠）再轉成朝 +X。 */
function sideWall(parts: Parts, lampsLit: boolean, detail: VehicleDetail): void {
  const rng = createRng(0x51de);
  const side = createParts();
  const [front, back] = [-WALL_Z, -BACK - 0.5];
  const [exit0, exit1, exitHead] = [43, 46.6, 7.5];
  masonry(side, [[5, 16.6], [16.6, 28.2], [30.8, exit0], [exit0, exit1, exitHead], [exit1, 53.4], [56, 67], [67, 77.4]], RIGHT, detail, rng);
  for (const [x0, x1] of [[5, 28.2], [30.8, 53.4], [56, 77.4]] as const) {
    siding(side, x0, x1, RIGHT, detail);
  }
  for (const [x0, x1] of [[front - 0.42, 5], [28.2, 30.8], [53.4, 56], [77.4, back - 0.4]] as const) {
    pier(side, x0, x1, RIGHT, detail, rng);
  }
  band(side, front - 0.6, back, RIGHT);
  steelDoor(side, exit0, exit1, exitHead, RIGHT);
  for (const x of [16.6, 44.8, 66]) {
    wallPack(side, x, 10.4, RIGHT + 0.12, COURSES[2], lampsLit);
  }
  for (const x of [20, 49, 71]) {
    scupper(side, x, RIGHT);
  }
  for (const x of [27.4, 57.2]) {
    downspout(side, x, RIGHT + 0.12, BAND.orange, shade(CONCRETE, 0.8), detail);
  }
  for (const [index, x] of [10.8, 22, 36.6].entries()) {
    greenScreen(side, x, RIGHT, 900 + 20 * index, detail);
  }
  louver(side, 36.6, 14.2, RIGHT + 0.13, 3.6, 2.4, 0x8c887c, detail);
  electricalBox(side, 73, 4.6, RIGHT + 0.12, COURSES[2]);
  roofLadder(side, 62.5, RIGHT, detail);
  side.stains.push(stain(38, 66, TOP - 0.6, 26, 2.4, RIGHT + 0.13, 81), stain(34, 60, COURSES[2], 18, 3.2, RIGHT + 0.12, 82));
  for (const kind of Object.keys(side) as (keyof Parts)[]) {
    parts[kind].push(...side[kind].map((geometry) => geometry.rotateY(Math.PI / 2)));
  }
}

/** 爬藤的鋼網：加州的量販店常用它遮住長長的素牆。藤從牆腳的矮花槽往上爬，一層一層錯開，上面的稀。 */
function greenScreen(parts: Parts, x: number, z: number, seed: number, detail: VehicleDetail): void {
  const rng = createRng(seed);
  const [half, low, top, out] = [3.9, 1.2, 9.6, z + 0.84];
  parts.trim.push(
    ...[-half, half].map((dx) => only(block(x + dx - 0.06, x + dx + 0.06, low, top, out - 0.06, out + 0.06, 0x787e7c), 'front', 'left', 'right')),
    ...[low, top].map((y) => only(block(x - half, x + half, y - 0.06, y + 0.06, out - 0.06, out + 0.06, 0x787e7c), 'front', 'up', 'down')),
  );
  for (let line = 1; line < 8 && detail === 'high'; line += 1) {
    parts.trim.push(panel(x - half + line * 0.975 - 0.02, x - half + line * 0.975 + 0.02, low, top, out, GALVANIZED), panel(x - half, x + half, low + line * 1.05 - 0.02, low + line * 1.05 + 0.02, out, GALVANIZED));
  }
  parts.stone.push(only(block(x - half - 0.3, x + half + 0.3, 0, 1.1, z + 0.5, z + 1.28, SILL), 'front', 'up', 'left', 'right'));
  const [rows, columns, wide, tall] = detail === 'low' ? [1, 2, 1.9, 1.6] : [3, 3, 1.5, 1.2];
  for (let clump = 0; clump < rows * columns; clump += 1) {
    const row = Math.floor(clump / columns);
    const size = wide * (1.05 - 0.12 * row + 0.2 * rng());
    const across = ((clump % columns) - (columns - 1) / 2) * (row === 1 ? 1.6 : 2.5) + (rng() - 0.5) * 1.2;
    parts.leaves.push(
      shrub(1, 0, 0, 0, shade(0x6f8a4a, 0.75 + 0.4 * rng()), detail, seed + clump)
        .scale(size * 1.1, size * tall, 0.3)
        .translate(x + across, 0.6 + 1.2 * tall * size + row * (2 + 0.5 * rng()), out + 0.06),
    );
  }
}

/** 上屋頂的鐵梯：兩根直桿、橫檔、固定在牆上的短臂，下段用鐵板鎖住。 */
function roofLadder(parts: Parts, x: number, z: number, detail: VehicleDetail): void {
  const [near, far] = [z + 0.92, z + 1.08];
  for (const side of [x - 0.75, x + 0.75]) {
    parts.metal.push(only(block(side - 0.06, side + 0.06, 1.2, TOP + 3.4, near, far, GALVANIZED), 'front', 'left', 'right', 'up'));
    for (const y of [3, 11, 17, 27]) {
      parts.metal.push(only(block(side - 0.05, side + 0.05, y, y + 0.12, z, near, GALVANIZED), 'left', 'right', 'up', 'down'));
    }
  }
  for (let y = 1.6; y < TOP + 3; y += detail === 'low' ? 3 : 1) {
    parts.metal.push(only(block(x - 0.7, x + 0.7, y, y + 0.08, near + 0.03, far - 0.03, GALVANIZED), 'front', 'up', 'down'));
  }
  parts.metal.push(only(block(x - 0.85, x + 0.85, 1.2, 9, far, far + 0.05, 0xc7a13a), 'front', 'left', 'right', 'up', 'down'), panel(x + 0.45, x + 0.7, 4.6, 5.1, far + 0.08, 0x3a3c3b));
}

// ── 入口的門廊 ─────────────────────────────────────────────────────────────

/** 門廊：高起來的一整塊，兩個大開口、上面一大片青綠的牌面與店名。 */
function portal(parts: Parts, lampsLit: boolean, detail: VehicleDetail): void {
  const rng = createRng(0x90a7);
  const { x0, x1, z, top } = PORTAL;
  shell(parts, parts.stucco, {
    x0,
    x1,
    back: -17,
    front: z,
    base: DECK,
    top,
    deck: 34,
    color: PORTAL_CONCRETE,
    cap: { height: 0.6, out: 0.4, color: CAP },
  });
  const field: Opening = [x0 + 1.6, x1 - 1.6, BAND.orange, 33.8];
  parts.stucco.push(
    wall([x0, x1, 4.3, BAND.orange], z, PORTAL_CONCRETE, DOORS, 2.4),
    wall([x0, x1, BAND.orange, top - 0.6], z, PORTAL_CONCRETE, [field], 0.5),
    only(block(x0, x1, 4.3, DECK, WALL_Z, z, PORTAL_CONCRETE), 'left', 'right'),
    // 壓頂下面凸出一圈的線腳。
    only(block(x0 - 0.22, x1 + 0.22, 35.9, 36.7, z, z + 0.24, PORTAL_CONCRETE), 'front', 'up', 'down', 'left', 'right'),
    ...[8.65, 13].flatMap((y) => [
      joint(x0, DOORS[0][0], y - 0.06, y + 0.06, z + 0.01, PORTAL_CONCRETE),
      joint(DOORS[0][1], DOORS[1][0], y - 0.06, y + 0.06, z + 0.01, PORTAL_CONCRETE),
      joint(DOORS[1][1], x1, y - 0.06, y + 0.06, z + 0.01, PORTAL_CONCRETE),
    ]),
    ...[21, 31, 41].map((x) => joint(x - 0.04, x + 0.04, 33.8, 35.9, z + 0.01, PORTAL_CONCRETE)),
    ...[8.65, 13, BAND.orange, 27, 33.8].map((y) => only(block(x0 - 0.02, x1 + 0.02, y - 0.05, y + 0.05, -17, z - 0.02, shade(PORTAL_CONCRETE, 0.5)), 'left', 'right')),
  );
  for (const [a, b] of [[x0, DOORS[0][0]], [DOORS[0][1], DOORS[1][0]], [DOORS[1][1], x1]] as const) {
    plinth(parts, [a, b, 4], WALL_Z, z + 0.35, detail, rng);
  }

  // 牌面：鋁板一格一格，字分兩行；下緣的橘線接著兩旁的腰帶。
  const [left, right, , high] = field;
  const [columns, face] = [detail === 'low' ? 5 : 9, z - 0.42];
  const wide = (right - left) / columns;
  for (let column = 0; column < columns; column += 1) {
    for (const [a, b] of [[BAND.teal, 26.4], [26.4, high]] as const) {
      const x = left + column * wide;
      parts.trim.push(slab([x, x + wide, a, b], face, shade(TEAL, 0.95 + 0.04 * ((column * 5 + Math.round(a)) % 3)), 0.04));
    }
  }
  parts.trim.push(only(block(left, right, BAND.orange, BAND.teal, face, z + 0.3, ORANGE), 'front', 'up', 'down'));
  const name = signText('warehouse_club', 'BULKWORTH WHOLESALE CLUB');
  const split = name.indexOf(' ');
  const letters = { x: (x0 + x1) / 2, z: face, depth: 0.5, color: CREAM };
  parts.letters.push(
    lettering(name.slice(0, split), { ...letters, y: 26.5, height: 5 }, detail),
    lettering(name.slice(split + 1), { ...letters, y: 21.2, height: 3.1 }, detail),
  );
  for (let lamp = 0; lamp < 6; lamp += detail === 'low' ? 2 : 1) {
    gooseneck(parts, x0 + 3.6 + lamp * 6.56, 34.6, z, lampsLit, detail);
  }

  // 兩個開口：捲上去的鐵捲門露出最下面一截、兩側的滑軌、裡面防撞的矮柱與門檻的排水溝。
  for (const [a, b, , head] of DOORS) {
    const slats: Vector3[][] = [];
    for (let y = head - 1.15; y < head - 0.05; y += 0.28) {
      const at = (x: number, up: number, out: number): Vector3 => new Vector3(x, up, WALL_Z + out);
      slats.push([at(a, y, 0), at(b, y, 0), at(b, y + 0.17, 0.08), at(a, y + 0.17, 0.08)], [at(a, y + 0.17, 0.08), at(b, y + 0.17, 0.08), at(b, y + 0.28, 0), at(a, y + 0.28, 0)]);
    }
    parts.metal.push(
      polygons(slats, 0xa4aaa9),
      only(block(a, b, head - 1.4, head - 1.13, WALL_Z - 0.1, WALL_Z + 0.14, 0x3c4446), 'front', 'down'),
      only(block(a, a + 0.35, 0, head, WALL_Z - 0.2, WALL_Z + 0.3, STEEL), 'front', 'right'),
      only(block(b - 0.35, b, 0, head, WALL_Z - 0.2, WALL_Z + 0.3, STEEL), 'front', 'left'),
      only(block(a, b, 0, 0.04, WALL_Z - 0.2, WALL_Z + 0.35, 0x4a4f50), 'up', 'front'),
    );
    for (const x of [a + 0.7, b - 0.7]) {
      parts.metal.push(tube(0.28, 0.28, 3.4, x, 0, -1.35, YELLOW, 10), disc(0.28, x, 3.4, -1.35, YELLOW, 10));
    }
  }
  // 兩個門中間的牆墩：請出示會員卡的牌子——畫著一張卡，下面兩行小字遠看是兩道線。
  parts.trim.push(only(block(30, 32, 5.2, 7.9, z, z + 0.12, STEEL), 'front', 'left', 'right', 'up', 'down'));
  parts.matte.push(
    panel(30.1, 31.9, 5.3, 7.8, z + 0.15, TEAL),
    panel(30.35, 31.65, 6.6, 7.45, z + 0.17, 0xd8d0bc),
    panel(30.35, 31.65, 7.1, 7.28, z + 0.19, ORANGE),
    panel(30.45, 31.1, 6.72, 6.82, z + 0.19, 0x5d6a68),
    panel(30.35, 31.6, 6.05, 6.17, z + 0.17, 0xb9b7a6),
    panel(30.35, 31.2, 5.75, 5.87, z + 0.17, 0xb9b7a6),
  );

  // 兩旁的牆墩：玻璃框裡的海報、門牌、監視器。
  for (const [x, colors, offset] of [
    [15.2, [0xeee6d2, 0xc8641c, 0x1f8f8a], 0.15],
    [46.8, [0x1f8f8a, 0xf2ead6, 0xe8822a], 0.55],
  ] as const) {
    parts.trim.push(only(block(x - 1.75, x + 1.75, 5.2, 10, z, z + 0.16, STEEL), 'front', 'left', 'right', 'up', 'down'));
    parts.inside.push(...poster(x, 5.45, z + 0.2, 3.05, colors, offset));
    parts.glass.push(panel(x - 1.55, x + 1.55, 5.4, 9.8, z + 0.26, 0xffffff));
  }
  addressPlate(parts, 44, 10.8, z);
  hoseBib(parts, 18.7, z + 0.35);
  for (const x of [x0 + 1, x1 - 1]) {
    parts.trim.push(
      only(block(x - 0.2, x + 0.2, 17.2, 17.6, z, z + 0.12, 0xd5d6d2), 'front', 'left', 'right', 'up', 'down'),
      bar([x, 17.4, z + 0.1], [x, 17.3, z + 0.7], 0.1, 0xd5d6d2),
      bar([x, 17.35, z + 0.5], [x - Math.sign(x - 31) * 0.25, 17.05, z + 1.5], 0.32, 0xd5d6d2),
    );
  }
  parts.stains.push(
    stain(15.2, 8, 12.95, 5, 3, z, 91),
    stain(46.8, 8, 12.95, 5, 3, z, 92),
    stain(31, 38, 35.9, 18, 1.9, z, 93),
    stain(31, 36, BAND.orange, 12, 1.9, z, 94),
  );
}

/** 深的平雨遮：槽鋼的邊框、底下露出來的鋼樑與燈、立在水泥墩上的鋼柱；MEMBERS ENTRANCE 在左邊（進場）的開口上方。 */
function canopy(parts: Parts, lampsLit: boolean, detail: VehicleDetail): void {
  const { x0, x1, low, high, z } = CANOPY;
  const wallZ = PORTAL.z;
  const segments = detail === 'low' ? 8 : 18;
  const steel = 0x4b5456;
  parts.trim.push(
    only(block(x0, x1, low, high, z - 0.3, z, TEAL), 'front', 'back', 'down'),
    only(block(x0, x0 + 0.3, low, high, wallZ, z, TEAL), 'left', 'right', 'down'),
    only(block(x1 - 0.3, x1, low, high, wallZ, z, TEAL), 'left', 'right', 'down'),
    only(block(x0 - 0.05, x1 + 0.05, high, high + 0.14, wallZ, z + 0.05, CAP), 'front', 'left', 'right'),
    only(block(x0 - 0.05, x1 + 0.05, high + 0.04, high + 0.14, wallZ, z + 0.05, TPO), 'up'),
    only(block(x0 - 0.04, x1 + 0.04, low - 0.02, low + 0.26, z - 0.02, z + 0.06, ORANGE), 'front', 'up', 'down', 'left', 'right'),
    only(block(x0 - 0.05, x0, low - 0.02, low + 0.26, wallZ, z, ORANGE), 'left', 'up', 'down'),
    only(block(x1, x1 + 0.05, low - 0.02, low + 0.26, wallZ, z, ORANGE), 'right', 'up', 'down'),
    // 底面：浪板，漆成淺色。
    only(block(x0 + 0.3, x1 - 0.3, low + 0.95, low + 1.05, wallZ, z - 0.3, 0xefe9d9), 'down'),
  );
  // 往外挑的鋼樑（腹板與下翼板），與柱頭上橫的一根。
  const girderZ = 2.15;
  for (let index = 0; index <= 8; index += 1) {
    const x = x0 + 2.7 + (index * (x1 - x0 - 5.4)) / 8;
    parts.trim.push(
      only(block(x - 0.05, x + 0.05, low + 0.12, low + 0.95, wallZ, z - 0.3, steel), 'left', 'right'),
      only(block(x - 0.3, x + 0.3, low + 0.02, low + 0.12, wallZ, z - 0.3, steel), 'down', 'left', 'right', 'up'),
    );
  }
  parts.trim.push(only(block(x0 + 0.3, x1 - 0.3, low - 0.8, low + 0.02, girderZ - 0.3, girderZ + 0.3, steel), 'front', 'down', 'up', 'left', 'right'));
  for (const x of [16.6, 45.4]) {
    parts.trim.push(
      tube(0.44, 0.44, low - 0.8 - 2.6, x, 2.6, girderZ, steel, segments),
      only(block(x - 0.7, x + 0.7, low - 0.95, low - 0.8, girderZ - 0.6, girderZ + 0.6, steel), 'front', 'left', 'right', 'down'),
    );
    parts.stone.push(tube(0.7, 0.74, 2.6, x, 0, girderZ, YELLOW, segments), disc(0.7, x, 2.6, girderZ, shade(YELLOW, 0.9), segments));
  }
  for (let index = 0; index < 8; index += 1) {
    const x = x0 + 4.7 + (index * (x1 - x0 - 5.4)) / 8;
    parts.inside.push(glowing(only(block(x - 0.35, x + 0.35, low + 0.85, low + 0.92, 3.4, 7.4, 0xffffff), 'down'), lampsLit ? [3.4, 3, 2.3] : [1.35, 1.3, 1.15]));
  }
  parts.letters.push(
    lettering(signText('warehouse_club', 'MEMBERS ENTRANCE'), { x: 24.4, y: low + 0.46, z, height: 1.15, depth: 0.16, color: CREAM, tracking: 0.17 }, detail),
  );
  for (let x = x0 + 6.13; x < x1 - 1; x += 6.13) {
    parts.trim.push(joint(x - 0.03, x + 0.03, low + 0.28, high, z + 0.01, TEAL));
  }
  parts.stains.push(stain(31, 34, high, 16, 1.2, z, 95));
}

// ── 輪胎中心 ─────────────────────────────────────────────────────────────

/** 輪胎中心：深色鋁板的框、整面的櫥窗與客人的門、薄的雨遮、店名。 */
function tireCenter(parts: Parts, lampsLit: boolean, detail: VehicleDetail): void {
  const rng = createRng(0x7123);
  const { x0, x1, z, top } = TIRES;
  const opening: Opening = [x0 + 2.4, x1 - 2.4, 0, 10.4];
  const [left, right, , head] = opening;
  parts.enamel.push(
    wall([x0, x1, 0, top], z, STEEL, [opening], 1.6),
    only(block(x0, x1, 0, top, WALL_Z, z, STEEL), 'left', 'right', 'up'),
    ...[-54.7, -48.4, -42, -35.6, -29.3].map((x) => joint(x - 0.04, x + 0.04, 12.15, top, z + 0.01, STEEL)),
  );
  parts.trim.push(
    only(block(x0 - 0.12, x1 + 0.12, top, top + 0.3, WALL_Z, z + 0.14, shade(STEEL, 1.3)), 'front', 'left', 'right', 'up', 'down'),
    only(block(x0, x1, 11.9, 12.15, z, z + 0.08, ORANGE), 'front', 'up', 'down', 'left', 'right'),
  );
  for (const [a, b] of [[x0, left], [right, x1]] as const) {
    plinth(parts, [a - 0.1, b + 0.1, 2.7], z - 1.6, z + 0.25, detail, rng);
  }
  // 櫥窗：矮的石塊窗台、鋁框；靠右是兩扇門。
  const glassZ = -2.35;
  const [door0, door1] = [-35.6, -29.2];
  for (const [a, b, count] of [[left, door0, 5], [door1, right, 1]] as const) {
    plinth(parts, [a, b, 0.9], glassZ - 0.4, z - 0.7, detail, rng);
    glazing(parts, glassZ, Array.from({ length: count + 1 }, (_, index) => a + 0.1 + ((b - a - 0.2) * index) / count), [1.3, 8, head - 0.1], ALUMINIUM);
  }
  glazing(parts, glassZ, [door0, (door0 + door1) / 2, door1], [7.7, head - 0.1], ALUMINIUM);
  const middle = (door0 + door1) / 2;
  glassDoor(parts, door0 + 0.1, middle - 0.03, 7.6, glassZ, ALUMINIUM, middle - 0.45);
  glassDoor(parts, middle + 0.03, door1 - 0.1, 7.6, glassZ, ALUMINIUM, middle + 0.45);
  parts.stone.push(only(block(door0, door1, -0.02, 0.06, glassZ - 0.3, z + 0.3, 0x8f897d), 'front', 'up'));
  flatCanopy(parts, [x0 + 0.6, x1 - 0.6], [10.5, 11.2], [z, 3.7], TEAL, 0xd8d3c4, lampsLit, detail);
  parts.letters.push(
    lettering(signText('warehouse_club', 'TIRE CENTER'), { x: (x0 + x1) / 2, y: 13, z, height: 2.9, depth: 0.34, color: CREAM }, detail),
  );
  for (const x of detail === 'low' ? [-46.7, -37.3] : [-56, -46.7, -37.3, -28]) {
    gooseneck(parts, x, 16.9, z, lampsLit, detail);
  }
  parts.stains.push(stain((x0 + x1) / 2, 34, top, 14, 2, z, 111));
}

// ── 走道上的東西（z 在 3 ft 以內）────────────────────────────────────────────────

/** 一排套在一起的推車，把手朝右（入口）：兩端是完整的一台，中間的只露出把手、後框與輪子，籃子的鐵絲連成一長條。 */
function cartRow(parts: Parts, x0: number, x1: number, z: number, detail: VehicleDetail): void {
  const [metal, rubber] = [0xb4babf, 0x232527];
  const pitch = detail === 'low' ? 1.75 : 0.94;
  const [near, far] = [z + 0.93, z - 0.93];
  for (let x = x1 - 1.5; x > x0 + 2.6; x -= pitch) {
    parts.trim.push(
      only(bar([x + 1.5, 3.3, far], [x + 1.5, 3.3, near + 0.05], 0.15, 0x1f8f8a), 'front', 'left', 'right', 'up'),
      only(bar([x + 1.4, 0.5, near], [x + 1.5, 3.3, near], 0.09, metal), 'left', 'right', 'up', 'down'),
    );
    if (detail === 'low') {
      parts.trim.push(panel(x + 1.15, x + 1.49, 0, 0.42, near, rubber));
    } else {
      parts.trim.push(
        only(bar([x + 1.4, 0.5, far], [x + 1.5, 3.3, far], 0.09, metal), 'left', 'right', 'up', 'down'),
        // 小孩座的塑膠背板，與後輪。
        only(block(x + 1.28, x + 1.34, 2.25, 2.95, far + 0.15, near - 0.15, 0x1f8f8a), 'right', 'front', 'up'),
        knob(x + 1.32, 0.21, near - 0.1, near + 0.04, 0.2, rubber, 8),
        knob(x + 1.32, 0.21, far - 0.04, far + 0.1, 0.2, rubber, 8),
      );
    }
  }
  for (const side of detail === 'low' ? [near] : [near, far]) {
    for (const [y, inset] of [[0.5, 0.15], [1.4, 0.13], [2.15, 0.06], [2.9, 0]] as const) {
      const out = side === near ? side - inset : side + inset;
      parts.trim.push(only(block(x0 + 1.2, x1 - 0.1, y - 0.035, y + 0.035, out - 0.035, out + 0.035, metal), 'front', 'up', 'down'));
    }
    for (let x = x0 + 1.3; x < x1 - 0.1; x += detail === 'low' ? 1.1 : 0.31) {
      parts.trim.push(panel(x - 0.02, x + 0.02, 1.4, 2.9, side - (side === near ? 0.05 : 0), metal));
    }
  }
  if (detail === 'high') {
    for (const x of [x0 + 1.55, x1 - 1.5]) {
      const { bars, wheels } = shoppingCartParts(-z, x);
      parts.trim.push(...[...bars.map((part) => only(part, 'left', 'right', 'up', 'down')), ...wheels].map((part) => part.rotateY(Math.PI / 2)));
    }
  }
}

/** 搬大件用的平板車：低低的鋼板、一端立著的推把、四個輪子。 */
function flatbed(parts: Parts, x: number, z: number, detail: VehicleDetail): void {
  const deck = 0x5d686b;
  parts.trim.push(
    only(block(x - 2.3, x + 2.3, 0.72, 0.9, z - 1.1, z + 1.1, deck), 'front', 'up', 'left', 'right'),
    ...[-1, 1].map((side) => bar([x + 2.15, 0.9, z + side], [x + 2.45, 3.5, z + side], 0.13, GALVANIZED)),
    bar([x + 2.45, 3.5, z - 1.06], [x + 2.45, 3.5, z + 1.06], 0.15, 0x1f8f8a),
    bar([x + 2.3, 2.2, z - 1], [x + 2.3, 2.2, z + 1], 0.1, GALVANIZED),
    ...[-1.7, 1.7].flatMap((dx) => (detail === 'low' ? [0.85] : [-0.85, 0.85]).map((dz) => knob(x + dx, 0.3, z + dz - 0.08, z + dz + 0.08, 0.3, 0x232527, detail === 'low' ? 6 : 10))),
  );
}

/** 黃色的鐵管護欄：推車那一排的兩端。 */
function hoop(parts: Parts, x: number, z0: number, z1: number): void {
  parts.metal.push(
    bar([x, 0, z0], [x, 3.4, z0], 0.24, YELLOW),
    bar([x, 0, z1], [x, 3.4, z1], 0.24, YELLOW),
    bar([x, 3.4, z0 - 0.12], [x, 3.4, z1 + 0.12], 0.24, YELLOW),
    bar([x, 1.8, z0], [x, 1.8, z1], 0.18, YELLOW),
  );
}

/** 一個棧板的瓶裝水：木棧板、一層一層整箱的水（瓶身、標籤、瓶蓋），外面包著收縮膜。 */
function waterPallet(parts: Parts, x0: number, z0: number, layers: number, detail: VehicleDetail): void {
  const [x1, z1] = [x0 + 3.9, z0 + 2.85];
  const [low, tall] = [0.46, 0.78];
  const top = low + layers * tall;
  for (const z of [z0 + 0.2, (z0 + z1) / 2, z1 - 0.2]) {
    parts.matte.push(only(block(x0, x1, 0.06, 0.36, z - 0.16, z + 0.16, 0x7d6240), 'front', 'left', 'right'));
  }
  parts.matte.push(only(block(x0, x1, 0.36, low, z0, z1, 0x9a7a50), 'front', 'left', 'right'));
  parts.enamel.push(only(block(x0 + 0.05, x1 - 0.05, low, top - 0.1, z0 + 0.05, z1 - 0.05, 0x8ea3ab), 'front', 'left', 'right', 'up'));
  for (let layer = 0; layer < layers; layer += 1) {
    const y = low + layer * tall;
    for (const [from, to, color] of [[0.2, 0.44, 0x2f618c], [0.6, 0.7, 0xd9e0e2]] as const) {
      parts.enamel.push(only(block(x0 + 0.03, x1 - 0.03, y + from, y + to, z0 + 0.03, z1 - 0.03, color), 'front', 'left', 'right'));
    }
    parts.enamel.push(only(block(x0 + 0.02, x1 - 0.02, y + tall - 0.05, y + tall, z0 + 0.02, z1 - 0.02, 0x5d6f78), 'front', 'left', 'right'));
  }
  // 一瓶一瓶之間的暗縫。
  for (let x = x0 + 0.33; detail === 'high' && x < x1 - 0.1; x += 0.33) {
    parts.enamel.push(panel(x - 0.03, x + 0.03, low, top, z1 + 0.01, 0x5d6f78));
  }
}

/** 換瓦斯桶的鐵籠：框架、鐵絲網、兩層鋼瓶、門上一塊紅色的牌子。 */
function propaneCage(parts: Parts, x: number, z: number, detail: VehicleDetail): void {
  const [half, deep, top] = [2.1, 2.4, 5.8];
  const steel = 0x8f9695;
  for (const px of [x - half, x, x + half]) {
    parts.metal.push(...[z, z + deep].map((pz) => only(block(px - 0.07, px + 0.07, 0, top, pz - 0.07, pz + 0.07, steel), 'front', 'left', 'right')));
  }
  for (const y of [0.3, 3, top]) {
    parts.metal.push(only(block(x - half, x + half, y - 0.06, y + 0.06, z, z + deep, steel), 'front', 'left', 'right', 'up'));
  }
  const step = detail === 'low' ? 0.84 : 0.3;
  for (let px = x - half + step; px < x + half - 0.05; px += step) {
    parts.metal.push(panel(px - 0.018, px + 0.018, 0.3, top, z + deep + 0.02, steel));
  }
  for (let pz = z + step; pz < z + deep; pz += step) {
    parts.metal.push(...[x - half, x + half].map((px) => only(block(px - 0.018, px + 0.018, 0.3, top, pz - 0.018, pz + 0.018, steel), 'left', 'right')));
  }
  const segments = detail === 'low' ? 6 : 10;
  for (const y of [0.36, 3.06]) {
    for (const dx of [-1.55, -0.52, 0.52, 1.55]) {
      parts.metal.push(tube(0.46, 0.46, 1.1, x + dx, y + 0.1, z + deep - 0.65, 0xd6d8d4, segments), tube(0.2, 0.46, 0.26, x + dx, y + 1.2, z + deep - 0.65, 0xd6d8d4, segments));
      if (detail === 'high') {
        parts.metal.push(tube(0.25, 0.25, 0.3, x + dx, y + 1.46, z + deep - 0.65, 0xb9bdba, segments));
      }
    }
  }
  parts.trim.push(only(block(x - 1.8, x - 0.3, 3.4, 4.5, z + deep + 0.03, z + deep + 0.08, 0xa32a22), 'front', 'left', 'right', 'up', 'down'));
}

/** 店門口的輪胎架：下面有輪子可以推，兩層輪胎斜著擺。 */
function tireStand(parts: Parts, x0: number, x1: number, detail: VehicleDetail): void {
  const z = 1.45;
  for (const x of [x0, x1]) {
    parts.trim.push(
      bar([x, 0.35, z - 0.85], [x, 5.6, z - 0.35], 0.16, ORANGE),
      bar([x, 0.35, z + 0.85], [x, 5.6, z - 0.35], 0.16, ORANGE),
      bar([x, 0.4, z - 0.9], [x, 0.4, z + 0.9], 0.14, ORANGE),
      ...[z - 0.85, z + 0.85].map((pz) => knob(x, 0.18, pz - 0.08, pz + 0.08, 0.18, 0x1e1f20, detail === 'low' ? 5 : 8)),
    );
  }
  for (const [y, reach] of [[0.62, 0.62], [3.05, 0.36]] as const) {
    parts.trim.push(...[-reach, reach - 0.25].map((dz) => bar([x0, y, z + dz], [x1, y, z + dz], 0.12, ORANGE)));
    for (let x = x0 + 0.75; x < x1 - 0.4; x += 1.02) {
      parts.matte.push(...tire(x, y, z - 0.12, 0.95, detail, y > 1 && detail === 'high' ? 0xa4a7a9 : undefined));
    }
  }
}

/** 入口旁賣盆花的層架車：鍍鋅的四根柱子、三層，每層一排小盆與一叢葉子和花。 */
function plantTrolley(parts: Parts, x0: number, z0: number, detail: VehicleDetail): void {
  const [x1, z1] = [x0 + 3.4, z0 + 1.5];
  for (const x of [x0, x1]) {
    parts.trim.push(...[z0, z1].map((z) => only(block(x - 0.06, x + 0.06, 0.25, 5.6, z - 0.06, z + 0.06, GALVANIZED), 'front', 'left', 'right')), knob(x, 0.17, z1 - 0.07, z1 + 0.07, 0.17, 0x232527, 8));
  }
  // 0xc8607e 是 shrub 認得的花色：一半是花、一半是葉子。
  for (const [y, colors] of [[0.45, [0x5f8a45, 0x476e3a]], [2.15, [0xc8607e, 0x5f8a45]], [3.85, [0x6f9450, 0xc8607e]]] as const) {
    parts.trim.push(only(block(x0, x1, y - 0.1, y, z0, z1, GALVANIZED), 'front', 'up', 'left', 'right'));
    parts.matte.push(only(block(x0 + 0.12, x1 - 0.12, y, y + 0.42, z0 + 0.15, z1 - 0.15, 0x3a2c24), 'front', 'left', 'right', 'up'));
    for (const [index, color] of (detail === 'low' ? colors.slice(0, 1) : colors).entries()) {
      const [x, wide] = detail === 'low' ? [x0 + 1.7, 1.7] : [x0 + 0.88 + index * 1.62, 0.92];
      parts.leaves.push(shrub(1, 0, 0, 0, color, detail, 940 + Math.round(y * 10) + index).scale(wide, 0.5, 0.66).translate(x, y + 0.78, (z0 + z1) / 2 + 0.05));
    }
  }
}

/** 垃圾桶：和停車場的同一種；low 只有桶身與蓋子。 */
function bin(parts: Parts, x: number, z: number, detail: VehicleDetail): void {
  if (detail === 'low') {
    parts.metal.push(tube(1, 0.85, 3, x, 0, z, 0x2c4a3a, 8), tube(0.8, 1.04, 0.9, x, 3, z, 0x24282a, 8), disc(0.8, x, 3.9, z, 0x24282a, 8));
    return;
  }
  const metresToFeet = 1 / ftToM(1);
  parts.metal.push(createBinGeometry().scale(metresToFeet, metresToFeet, metresToFeet).translate(x, 0, z));
}

function walkway(parts: Parts, detail: VehicleDetail): void {
  cartRow(parts, -18.4, 1.5, -0.55, detail);
  cartRow(parts, -18.4, -8.4, 1.85, detail);
  flatbed(parts, -5.4, 1.7, detail);
  flatbed(parts, -0.4, 1.6, detail);
  hoop(parts, -18.9, -1.4, 2.7);
  hoop(parts, 2.85, -1.4, 2.7);
  tireStand(parts, -56.6, -50.4, detail);
  bench(parts, -43);
  waterPallet(parts, 46.4, 0.03, 5, detail);
  waterPallet(parts, 50.6, -0.02, 4, detail);
  propaneCage(parts, 56.7, -1.7, detail);
  plantTrolley(parts, 11.6, 0.35, detail);
  bin(parts, 43.7, 1.4, detail);
  bin(parts, -26.4, 1.2, detail);
}

// ── 屋頂 ─────────────────────────────────────────────────────────────────

/** 屋頂上的一排太陽能板：橫放（6.6 × 3.4 ft 一片）、朝本地 +Z 微微傾斜，淺色的框把深藍的板子分開。 */
function solarRow(parts: Parts, x0: number, x1: number, z: number): void {
  const [low, high, deep] = [DECK + 0.7, DECK + 1.5, 3.4];
  const strip = (left: number, right: number, lift: number): Vector3[] => [
    new Vector3(left, low + lift, z),
    new Vector3(right, low + lift, z),
    new Vector3(right, high + lift, z - deep),
    new Vector3(left, high + lift, z - deep),
  ];
  const count = Math.round((x1 - x0) / 6.6);
  const frames = Array.from({ length: count + 1 }, (_, index) => x0 + ((x1 - x0) * index) / count);
  parts.enamel.push(polygons([strip(x0, x1, 0), ...frames.map((x) => strip(x - 0.05, x + 0.05, 0.02))], [0x16222f, ...frames.map(() => 0x9ba3a8)]));
  parts.trim.push(only(block(x0, x1, DECK, low - 0.02, z - 0.3, z - 0.1, GALVANIZED), 'front'), only(block(x0, x1, DECK, high - 0.05, z - deep, z - deep + 0.1, GALVANIZED), 'back'));
}

/** 整座倉庫的屋頂：白色的防水膜、焊縫、往溢流孔排水的小斜坡、女兒牆與壓頂，以及冷氣、天窗、通風管與出屋頂的蓋子。 */
function roof(parts: Parts, detail: VehicleDetail): void {
  const thick = 0.9;
  const [left, right, far, near] = [LEFT + thick, RIGHT - thick, BACK + thick, WALL_Z - thick];
  const under = TOP - 0.6;
  const lining = shade(TPO, 0.88);
  parts.stucco.push(only(block(LEFT, RIGHT, 0, under, BACK, WALL_Z, CONCRETE), 'left', 'right', 'back'));
  // 左側的牆從轉角看得到：牆腳與腰帶繞過去，只是沒有接縫。
  parts.stone.push(only(block(LEFT - 0.42, LEFT, 0, 4, BACK, WALL_Z, BLOCKWORK), 'left', 'up'));
  parts.trim.push(
    only(block(LEFT - 0.6, LEFT, BAND.orange, BAND.teal, BACK, WALL_Z, ORANGE), 'left', 'up', 'down'),
    only(block(LEFT - 0.5, LEFT, BAND.teal, BAND.top, BACK, WALL_Z + 0.55, TEAL), 'left', 'up'),
    only(block(left, right, DECK - 0.1, DECK, far, near, TPO), 'up'),
    only(block(left - 0.1, left, DECK, under, far, near, lining), 'right'),
    only(block(right, right + 0.1, DECK, under, far, near, lining), 'left'),
    only(block(left, right, DECK, under, far - 0.1, far, lining), 'front'),
    only(block(left, right, DECK, under, near, near + 0.1, lining), 'back'),
    // 壓頂：比牆寬，蓋住波浪板的上緣。
    block(-68, RIGHT + 0.9, under, TOP, near - 0.15, WALL_Z + 0.9, CAP),
    block(-68, RIGHT + 0.9, under, TOP, BACK, far + 0.15, CAP),
    block(-68, left + 0.15, under, TOP, far + 0.15, near - 0.15, CAP),
    block(right - 0.15, RIGHT + 0.9, under, TOP, far + 0.15, near - 0.15, CAP),
  );
  // 兩個溢流孔之間墊高的三角斜坡，水才會流到孔口。
  const cricket = (x0: number, x1: number, edge: number, reach: number): void => {
    const at = (x: number, z: number, up: number): Vector3 => new Vector3(x, DECK + 0.03 + up, z);
    const [middle, apex] = [(x0 + x1) / 2, at((x0 + x1) / 2, edge + reach, 0)];
    const ridge = at(middle, edge, 0.5);
    parts.trim.push(polygons([[at(x0, edge, 0), apex, ridge], [apex, at(x1, edge, 0), ridge]], [shade(TPO, 0.93), shade(TPO, 1.04)], new Vector3(middle, DECK - 5, edge)));
  };
  for (const [x0, x1] of [[left, -44], [-44, -9], [-9, 11]] as const) {
    cricket(x0, x1, near, -7);
  }
  for (const [x0, x1] of [[left, -30], [-30, 8], [8, 40], [40, right]] as const) {
    cricket(x0, x1, far, 7);
  }
  for (let x = left + 8; x < right - 3; x += 10) {
    parts.trim.push(only(block(x, x + 0.3, DECK, DECK + 0.02, far, near, shade(TPO, 0.82)), 'up'));
  }
  for (const z of [-28, -54]) {
    parts.trim.push(only(block(left, right, DECK, DECK + 0.025, z, z + 0.3, shade(TPO, 0.84)), 'up'));
  }
  // 冷氣與瓦斯管：主管走兩排天窗中間的空檔，從那裡分到每一台。
  const [gasZ, gasColor] = [-41.5, 0xb39a4c];
  parts.metal.push(only(block(left, 48.1, DECK + 0.26, DECK + 0.44, gasZ - 0.09, gasZ + 0.09, gasColor), 'front', 'back', 'up'));
  for (const [x, z, length] of [[-59, -16, 10], [-57, -64, 10], [-36, -62, 13], [12, -62, 13], [30, -37, 11], [47, -62, 12]] as const) {
    airConditioner(parts, x, DECK, z, length, detail);
    parts.metal.push(only(bar([x + 1, DECK + 0.35, z], [x + 1, DECK + 0.35, gasZ], 0.18, gasColor), 'left', 'right', 'up'));
  }
  for (const x of [-60, -44, -28, -12, 4, 20, 36, 58]) {
    skylight(parts, x, DECK, -48);
    if (x < 10) {
      skylight(parts, x + 6, DECK, -33);
    }
  }
  for (const [x, z, radius] of [[-64, -36, 0.5], [30, -68, 0.6], [44, -28, 0.45], [60, -20, 0.8], [7, -24, 0.4]] as const) {
    roofVent(parts, x, DECK, z, radius, detail);
  }
  // 太陽能板離冷氣、天窗與女兒牆至少 3 ft：消防與維修的人要走得過去。
  for (const [x0, x1, z] of [[-49.6, 3.2, -9], [-25.6, 0.8, -58]] as const) {
    for (let row = 0; row < 3; row += 1) {
      solarRow(parts, x0, x1, z - row * 5);
    }
  }
  // 出屋頂的蓋子與通到鐵梯的步道墊。
  parts.metal.push(block(58.4, 61.6, DECK, DECK + 1.3, -36, -32.4, 0xb9bbb5), block(58.2, 61.8, DECK + 1.3, DECK + 1.55, -36.2, -32.2, 0xd0d1cb));
  for (let z = -60; z < -38; z += 3.4) {
    parts.trim.push(only(block(62, 64.6, DECK, DECK + 0.06, z, z + 2.9, 0x9d9a8e), 'up'));
  }
}

/** 整座量販店的正面（公尺，本地座標見檔頭）。 */
export function createClubFront({ detail, lampsLit }: BuildingOptions): Group {
  const parts = createParts();
  frontWall(parts, lampsLit, detail);
  sideWall(parts, lampsLit, detail);
  cartShelter(parts, lampsLit, detail);
  portal(parts, lampsLit, detail);
  canopy(parts, lampsLit, detail);
  tireCenter(parts, lampsLit, detail);
  walkway(parts, detail);
  roof(parts, detail);
  parts.inside.push(...warehouseInterior(detail), ...tireInterior(detail));
  // low 的水痕只留一半。
  const stains = detail === 'low' ? parts.stains.filter((_, index) => index % 2 === 0) : parts.stains;
  return assembleBuilding('club', { ...parts, stains }, {
    detail,
    lampsLit,
    covers: [
      { x0: CANOPY.x0, x1: CANOPY.x1, y: CANOPY.low },
      { x0: SHELTER.x0, x1: SHELTER.x1, y: SHELTER.low },
      { x0: TIRES.x0 + 0.6, x1: TIRES.x1 - 0.6, y: 10.5 },
    ],
    blocks: [
      { x0: -68, x1: 68, front: 0, back: BACK, top: TOP },
      { x0: PORTAL.x0, x1: PORTAL.x1, front: 0, back: -17, top: PORTAL.top },
      { x0: CANOPY.x0, x1: CANOPY.x1, front: CANOPY.z, back: 0, base: CANOPY.low, top: CANOPY.high },
    ],
  });
}
