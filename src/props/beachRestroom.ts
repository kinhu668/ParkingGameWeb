// 4-3 停車場東邊的公廁：下半截是劈面磚、上半截是奶油色的灰泥，牆與屋頂之間一圈通風的百葉，紅色的立縫鐵皮屋頂；門口是水泥地，角落有沖腳的淋浴。
// 門上是加州規定的幾何標誌（圓、三角、圓裡一個三角），不用字。座標是關卡的英尺；山牆朝停車場，門朝海。
import { Vector3, type BufferGeometry } from 'three';
import { createRng, type Rng } from '../core/rng';
import { signText } from '../level/environmentSigns';
import type { VehicleDetail } from '../render/quality';
import { grain, mount, tinge, type YardParts } from './backyardHouses';
import { sheet, type BeachParts } from './beachKit';
import { noise } from './beachProfile';
import { drinkingFountains, gutter, skylight } from './beachRestroomFittings';
import { CURB_HEIGHT_FT } from '../sites/curbPath';
import { bar, block, cylinder, only, polygons, shade, type Point } from './partShapes';
import { quad, slab, spread } from './plazaStores';
import { lettering } from './signLetters';
import { bulb, disc, electricalBox, hoseBib, louver, panel, roofVent, stain, tube, wall, type BuildingOptions, type Opening } from './storefrontKit';
import { pipe } from './tubes';

/** 牆的四邊；門口的水泥地；磚牆、灰泥牆與屋簷各多高（從水泥地算起）。 */
export const RESTROOM = { west: 83, east: 111, north: -14, south: 3.6 } as const;
const PLAZA = { west: 78, east: 115, south: 17.84 } as const;
const [BLOCK_TOP, WALL_TOP, EAVE] = [3.36, 8, 9.2];
const PITCH = 5 / 12;
const OVER = { eave: 2.2, gable: 1.7 } as const;
const [BLOCK, CREAM, ROOF, BROWN, DOOR] = [0xa39478, 0xd3c5a4, 0xa34a30, 0x5f4b38, 0x3d6479];
const FLOOR = CURB_HEIGHT_FT;

export function restroom(parts: BeachParts, { detail, lampsLit }: BuildingOptions): void {
  const rng = createRng(0x2e57);
  plaza(parts, detail, rng);
  const { west, east, north, south } = RESTROOM;
  const [wide, deep] = [east - west, south - north];
  mount(parts, 0, west, south, (side) => front(side, wide, detail, lampsLit, rng));
  mount(parts, -Math.PI / 2, west, north, (side) => gable(side, deep, detail, rng, true));
  mount(parts, Math.PI / 2, east, south, (side) => gable(side, deep, detail, rng, false));
  mount(parts, Math.PI, east, north, (side) => {
    masonry(side, wide, [], detail, rng);
    louver(side, 7, FLOOR + 5, 0.05, 2.6, 1.5, 0x7d837f, detail);
    side.stains.push(stain(14, 22, FLOOR + WALL_TOP, 7, 4, 0.06, 71));
  });
  parts.matte.push(only(block(west + 0.4, east - 0.4, FLOOR, FLOOR + 0.05, north + 0.4, south - 0.4, 0x55544f), 'up'));
  roof(parts, detail, rng);
  showers(parts, detail);
}

/** 水泥地：一格一格，縫是暗的；每一格深淺不同。 */
function plaza(parts: BeachParts, detail: VehicleDetail, rng: Rng): void {
  const { west, east, south } = PLAZA;
  const color = 0xb1a893;
  parts.stone.push(only(block(west, east, -0.3, FLOOR - 0.03, RESTROOM.north - 1.5, south, shade(color, 0.5)), 'up', 'front', 'left', 'right', 'back'));
  const [columns, rows] = detail === 'high' ? [8, 7] : [4, 4];
  const [xs, zs] = [spread(west, east, columns), spread(RESTROOM.north - 1.5, south, rows)];
  xs.slice(1).forEach((x1, column) => {
    zs.slice(1).forEach((z1, row) => {
      parts.stone.push(only(block((xs[column] ?? 0) + 0.03, x1 - 0.03, FLOOR - 0.1, FLOOR, (zs[row] ?? 0) + 0.03, z1 - 0.03, shade(color, 0.9 + 0.18 * rng())), 'up'));
    });
  });
}

/** 一面牆（朝 +Z，x 從 0 到 wide）：底下四皮劈面磚，上面是灰泥，中間一道凸出的線；門洞退後。 */
function masonry(side: YardParts, wide: number, openings: readonly Opening[], detail: VehicleDetail, rng: Rng): void {
  const top = FLOOR + BLOCK_TOP;
  const holes = openings.map(([a, b]): Opening => [a, b, FLOOR, FLOOR + 7.1]);
  const [long, tall] = detail === 'high' ? [1.333, 0.672] : [4, 0.84];
  // 劈面磚：每一塊的面凸出不一樣多，錯縫；後面一層是灰縫。
  side.stone.push(wall([0, wide, FLOOR - 0.6, top], -0.05, shade(BLOCK, 0.62), holes, 0.9));
  const faces: Vector3[][] = [];
  const paints: number[] = [];
  const courses = Math.round(BLOCK_TOP / tall);
  for (let course = 0; course < courses; course += 1) {
    for (let x = -(course % 2) * long * 0.5; x < wide; x += long) {
      const cuts = holes.flatMap(([a, b]) => [a, b]);
      const [left, right] = [Math.max(0, x) + 0.025, Math.min(wide, x + long) - 0.025];
      const inside = holes.some(([a, b]) => left < b && right > a);
      if (right - left > 0.2 && !inside) {
        const [low, high] = [FLOOR + course * tall + 0.02, FLOOR + (course + 1) * tall - 0.02];
        const out = 0.03 + 0.07 * rng();
        faces.push([new Vector3(left, low, out * 0.6), new Vector3(right, low, out), new Vector3(right, high, out * 0.8), new Vector3(left, high, out)]);
        paints.push(shade(BLOCK, 0.84 + 0.3 * rng()));
      } else if (inside && cuts.length > 0) {
        for (const [a, b] of holes) {
          for (const [from, to] of [[left, a - 0.02], [b + 0.02, right]] as const) {
            if (from >= left - 0.01 && to <= right + 0.01 && to - from > 0.12) {
              faces.push(quad(from, to, FLOOR + course * tall + 0.02, FLOOR + (course + 1) * tall - 0.02, 0.05));
              paints.push(shade(BLOCK, 0.84 + 0.3 * rng()));
            }
          }
        }
      }
    }
  }
  side.stone.push(polygons(faces, paints));
  side.stucco.push(
    tinge(wall([0, wide, top + 0.2, FLOOR + WALL_TOP], 0, CREAM, holes.map(([a, b, , d]): Opening => [a, b, top + 0.2, d]), 0.9), (_x, y) => 0.86 + 0.14 * Math.min(1, (y - top) / 1.6)),
  );
  // 磚頂的一道水泥壓條，碰到門就斷開。
  const stops = [0, ...holes.flatMap(([a, b]) => [a, b]), wide];
  for (let index = 0; index + 1 < stops.length; index += 2) {
    side.stone.push(slab((stops[index] ?? 0) - 0.06, (stops[index + 1] ?? 0) + 0.06, top, top + 0.22, -0.05, 0.16, 0xb9ae96));
  }
  // 牆頂到屋簷：一圈通風的百葉，每 4 ft 一根短柱。
  side.matte.push(panel(0, wide, FLOOR + WALL_TOP, FLOOR + EAVE + 0.3, -0.5, 0x191b1a));
  side.trim.push(slab(-0.05, wide + 0.05, FLOOR + WALL_TOP - 0.12, FLOOR + WALL_TOP + 0.08, -0.6, 0.12, BROWN));
  for (const x of spread(0.15, wide - 0.15, Math.round(wide / 4.4))) {
    side.trim.push(only(block(x - 0.15, x + 0.15, FLOOR + WALL_TOP, FLOOR + EAVE + 0.3, -0.42, -0.1, BROWN), 'front', 'left', 'right'));
  }
  const slats = detail === 'high' ? 5 : 2;
  for (const y of spread(WALL_TOP + 0.2, EAVE + 0.05, slats)) {
    side.metal.push(only(block(0, wide, FLOOR + y, FLOOR + y + 0.6 / slats, -0.34, -0.22, 0x8b8f88), 'front', 'up', 'down'));
  }
}

/** 朝海的正面：三扇鐵門，門上的標誌與門楣上的燈；飲水機。 */
function front(side: YardParts, wide: number, detail: VehicleDetail, lampsLit: boolean, rng: Rng): void {
  const doors = [4.2, 13.2, 22.4].map((x): Opening => [x, x + 3.5, FLOOR, FLOOR + 7.1]);
  masonry(side, wide, doors, detail, rng);
  const round = detail === 'high' ? 24 : 10;
  doors.forEach(([a, b], index) => {
    const middle = (a + b) / 2;
    const [z, top] = [-0.72, FLOOR + 7.1];
    side.trim.push(
      panel(a, b, FLOOR, top, z, shade(DOOR, 0.94 + 0.06 * index)),
      slab(a, a + 0.18, FLOOR, top, z, z + 0.14, shade(DOOR, 0.7)),
      slab(b - 0.18, b, FLOOR, top, z, z + 0.14, shade(DOOR, 0.7)),
      slab(a, b, top - 0.18, top, z, z + 0.14, shade(DOOR, 0.7)),
      // 門底的不鏽鋼踢板，與下半截的通風百葉。
      slab(a + 0.35, b - 0.35, FLOOR + 0.1, FLOOR + 0.95, z, z + 0.03, 0x9a9d9b),
    );
    side.metal.push(slab(b - 0.66, b - 0.56, FLOOR + 2.9, FLOOR + 4, z + 0.1, z + 0.22, 0xaaadab), slab(b - 0.68, b - 0.54, FLOOR + 2.8, FLOOR + 4.1, z, z + 0.04, 0x9a9d9b));
    for (const y of [1, 3.6, 6.2]) {
      side.metal.push(slab(a + 0.16, a + 0.26, FLOOR + y, FLOOR + y + 0.42, z, z + 0.2, 0x8c8f8d));
    }
    // 十二吋的標誌，中心離地 60 in：三角、圓、圓裡一個三角。
    const at = (radius: number, sides: number, turn: number, out: number, color: number): BufferGeometry =>
      polygons([Array.from({ length: sides }, (_, corner) => new Vector3(middle + radius * Math.sin(turn - (corner / sides) * Math.PI * 2), FLOOR + 5 + radius * Math.cos(turn - (corner / sides) * Math.PI * 2), z + out))], color);
    side.trim.push(...(index === 0 ? [at(0.58, 3, 0, 0.04, 0xd9d6cb)] : [at(0.5, round, 0, 0.04, index === 1 ? 0xd9d6cb : 0xd9d6cb)]), ...(index === 1 ? [at(0.5, 3, 0, 0.07, 0x24507a)] : []));
    // 防破壞的壁燈。
    side.trim.push(slab(middle - 0.5, middle + 0.5, top + 0.24, top + 0.62, 0, 0.42, 0x3a3f41));
    side.inside.push(bulb(0.26, middle, top + 0.235, 0.22, 8, lampsLit));
  });
  drinkingFountains(side, 10.45, detail);
  side.stains.push(stain(10.45, 2, FLOOR + 1.7, 4, 1.2, 0.12, 83));
  hoseBib(side, 19.6, 0.12);
  // 門楣上面與門邊的手印、水痕。
  side.stains.push(stain(wide / 2, wide - 2, FLOOR + WALL_TOP - 0.1, detail === 'high' ? 9 : 4, 2.4, 0.03, 89));
}

/** 山牆：牆到屋簷高為止，上面的三角形也是灰泥，中間一個百葉；朝停車場的那一面有字、電表箱與管道間的門。 */
function gable(side: YardParts, deep: number, detail: VehicleDetail, rng: Rng, toLot: boolean): void {
  masonry(side, deep, [], detail, rng);
  const [low, middle] = [FLOOR + EAVE + 0.3, deep / 2];
  const peak = low + middle * PITCH;
  side.stucco.push(polygons([[new Vector3(0, low, 0), new Vector3(deep, low, 0), new Vector3(middle, peak, 0)]], CREAM));
  side.trim.push(slab(-0.05, deep + 0.05, low - 0.2, low + 0.12, -0.4, 0.14, BROWN));
  louver(side, middle, low + 0.75, 0, 2.6, 1.5, 0x8b8f88, detail);
  if (!toLot) {
    electricalBox(side, 4, FLOOR + 3.9, 0.02, FLOOR + WALL_TOP - 0.12);
    return;
  }
  side.letters.push(lettering(signText('open_lot', 'RESTROOMS'), { x: middle, y: FLOOR + 6, z: 0.02, height: 1.05, depth: 0.1, color: 0x2c4a5c }, detail));
  side.stains.push(stain(middle, 7, FLOOR + 5.95, 6, 1.6, 0.02, 97));
  // 管道間的門：整扇百葉。
  const [a, b] = [13.2, 16];
  side.trim.push(slab(a - 0.2, b + 0.2, FLOOR, FLOOR + 5.6, 0.1, 0.2, shade(DOOR, 0.7)), slab(a, b, FLOOR + 0.1, FLOOR + 5.4, 0.2, 0.27, DOOR), slab(b - 0.45, b - 0.3, FLOOR + 2.6, FLOOR + 3, 0.27, 0.42, 0x9a9d9b));
  for (const y of spread(0.6, 2, detail === 'high' ? 6 : 2)) {
    side.trim.push(slab(a + 0.4, b - 0.4, FLOOR + y, FLOOR + y + 0.12, 0.27, 0.34, shade(DOOR, 0.8)));
  }
  hoseBib(side, 11.4, 0.12);
}

/** 屋頂：立縫鐵皮，每 16 in 一道縫；露在外面的椽子、封簷板、天溝、脊蓋；上面有通氣管與採光罩。 */
function roof(parts: BeachParts, detail: VehicleDetail, rng: Rng): void {
  const { west, east, north, south } = RESTROOM;
  const [x0, x1] = [west - OVER.gable, east + OVER.gable];
  const middle = (north + south) / 2;
  const half = (south - north) / 2 + OVER.eave;
  const low = FLOOR + EAVE + 0.34 - OVER.eave * PITCH;
  const ridge = low + half * PITCH;
  const thick = 0.42;
  // 鐵皮伸出封簷板一點，水才滴得進天溝；椽子頂著屋面板，尾端切在封簷板的背面，板子要蓋得住它的下緣。
  const drip = half + 0.24;
  const lip = ridge + thick - drip * PITCH;
  const rafter = { thick: 0.34, below: 0.184 } as const;
  for (const side of [-1, 1]) {
    // 往北斜的桿子（bar）是翻過來的：它的「上面」朝下。
    const [topFace, underside] = side > 0 ? (['up', 'down'] as const) : (['down', 'up'] as const);
    const at = (x: number, out: number, up: number): Vector3 => new Vector3(x, ridge - out * PITCH + up, middle + side * out);
    // 朝北的那一面，左右反過來，面才朝上。
    const across = side > 0 ? [x0, x1] : [x1, x0];
    const plane = (up: number, reach: number, color: number, down = false): BufferGeometry => {
      const xs = down ? [...across].reverse() : across;
      return sheet([xs.map((x) => at(x, 0, up)), xs.map((x) => at(x, reach, up))], color);
    };
    parts.trim.push(plane(thick, drip, ROOF));
    parts.wood.push(grain(plane(0, half, 0x8f7550, true), 0.01, rng));
    const seams = spread(x0 + 0.08, x1 - 0.08, detail === 'high' ? 23 : 8);
    parts.trim.push(...seams.map((x) => only(bar([x, ridge + thick + 0.05, middle], [x, lip + 0.05, middle + side * drip], 0.13, shade(ROOF, 0.95 + 0.1 * rng())), 'left', 'right', topFace)));
    const eaveZ = middle + side * half;
    parts.trim.push(only(block(x0, x1, low - 2 * rafter.below - 0.04, low + thick - 0.07, Math.min(eaveZ, eaveZ + side * 0.12), Math.max(eaveZ, eaveZ + side * 0.12), BROWN), 'front', 'back', 'left', 'right', 'down'));
    for (const x of spread(west + 0.4, east - 0.4, detail === 'high' ? 11 : 5)) {
      parts.wood.push(grain(only(bar([x, ridge - rafter.below, middle], [x, low - rafter.below, eaveZ], rafter.thick, 0x7a6244), 'left', 'right', underside), 0.01, rng));
    }
    // 落水管都在靠停車場的那一頭。
    const [turn, corner, spout] = side > 0 ? [0, west, 1] : [Math.PI, east, east - west - 1];
    mount(parts, turn, corner, side > 0 ? south : north, (eave) => gutter(eave, [-OVER.gable, east - west + OVER.gable], OVER.eave + 0.12, lip - 0.03, spout, BROWN, detail));
    // 山牆兩頭的封簷板。
    for (const x of [x0, x1]) {
      parts.trim.push(only(bar([x, ridge + 0.12, middle], [x, low + 0.12, middle + side * half], 0.5, BROWN), 'left', 'right', 'up', 'down', 'front'));
    }
  }
  // 脊蓋：一條往兩邊折下去的鐵皮，兩頭多伸出一點蓋住封簷板的接縫。
  parts.trim.push(...[-1, 1].map((side) => sheet([[x0 - 0.3, x1 + 0.3].map((x) => new Vector3(x, ridge + thick + 0.17, middle)), [x0 - 0.3, x1 + 0.3].map((x) => new Vector3(x, ridge + thick - 0.04, middle + side * 0.55))].map((row) => (side > 0 ? row : row.reverse())), shade(ROOF, 0.88), 0.7)));
  parts.trim.push(...[x0 - 0.28, x1 + 0.02].map((x) => only(block(x, x + 0.26, ridge - 0.12, ridge + thick + 0.1, middle - 0.3, middle + 0.3, BROWN), 'left', 'right', 'down', 'front', 'back')));
  roofVent(parts, west + 6, ridge - 1.2, middle - 4, 0.2, detail);
  roofVent(parts, west + 21, ridge - 1.4, middle - 4.4, 0.32, detail);
  skylight(parts, [west + 14, ridge + thick - 5 * PITCH, middle + 5], PITCH, ROOF, detail);
}

/** 地上的一片濕：邊是不規則的。 */
function puddle(x: number, z: number, radius: number, lift: number, color: number, sides: number): BufferGeometry {
  const rim = Array.from({ length: sides }, (_, index) => {
    const angle = -(index / sides) * Math.PI * 2;
    const reach = radius * (0.66 + 0.6 * noise(3 + 2.1 * Math.cos(angle), 5 + 2.1 * Math.sin(angle) + radius, 61));
    return new Vector3(x + Math.cos(angle) * reach, FLOOR + lift, z + Math.sin(angle) * reach);
  });
  const middle = new Vector3(x, FLOOR + lift, z);
  return polygons(rim.map((point, index) => [middle, point, rim[(index + 1) % sides] ?? point]), color);
}

/** 沖沙的淋浴：一根水泥柱三個蓮蓬頭、一根沖腳的矮管；地上一個排水孔與一片濕的。 */
function showers(parts: BeachParts, detail: VehicleDetail): void {
  const [x, z, high] = [82.2, 11.6, detail === 'high'];
  const sides = high ? 14 : 7;
  parts.stone.push(cylinder(0.62, 0.68, 7.9, x, FLOOR - 0.1, z, 0xb9ae98, sides), cylinder(0.74, 0.74, 0.22, x, FLOOR + 7.8, z, 0xc3b9a4, sides), puddle(x + 0.3, z + 0.6, 3.9, 0.02, 0x7b7567, high ? 40 : 12), puddle(x + 0.8, z + 0.9, 2.6, 0.04, 0x615c52, high ? 32 : 10));
  parts.metal.push(disc(0.55, x + 1.9, FLOOR + 0.07, z + 1.7, 0x3a3c3b, high ? 14 : 8));
  for (const angle of [0.4, 2.5, 4.6]) {
    const at = (out: number, y: number): Point => [x + Math.cos(angle) * out, FLOOR + y, z + Math.sin(angle) * out];
    parts.steel.push(
      high ? pipe([at(0.5, 6.7), at(1, 6.95), at(1.4, 6.9), at(1.62, 6.66)], 0.055, 0xb9bcba, 6) : bar(at(0.5, 6.7), at(1.6, 6.8), 0.12, 0xb9bcba),
      tube(0.07, 0.24, 0.2, at(1.64, 0)[0], FLOOR + 6.46, at(1.64, 0)[2], 0xb9bcba, high ? 10 : 5),
      cylinder(0.12, 0.12, 0.1, 0, 0, 0, 0xc3c5c3, 8).rotateX(Math.PI / 2).rotateY(-angle + Math.PI / 2).translate(...at(0.7, 3.8)),
    );
  }
  const [fx, fz] = [x + 0.4, z + 4.4];
  parts.steel.push(cylinder(0.14, 0.14, 2.7, fx, FLOOR, fz, 0xb6b9b7, high ? 9 : 5), bar([fx, FLOOR + 1.5, fz], [fx - 0.7, FLOOR + 1.35, fz], 0.1, 0xb6b9b7), bar([fx, FLOOR + 1.5, fz], [fx + 0.7, FLOOR + 1.35, fz], 0.1, 0xb6b9b7), cylinder(0.2, 0.2, 0.08, fx, FLOOR + 2.7, fz, 0xc3c5c3, 9));
}
