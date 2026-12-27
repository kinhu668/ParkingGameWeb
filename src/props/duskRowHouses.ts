// 2-4 坡街南側的 1930 年代灰泥排屋（duskHomes.ts）：每一棟都是兩層樓住在車庫或門廊上面，樣式各不相同。
// 這一側轉了 180°：本地的 x 是世界的 −x，往右是下坡。單位是英尺，座標見 duskKit.ts。
import { Vector3, type BufferGeometry } from 'three';
import { createRng, type Rng } from '../core/rng';
import {
  along,
  archHead,
  archWindow,
  BACK,
  barredWindow,
  bayWindow,
  behind,
  blockOf,
  doorwayAt,
  flank,
  flatWindow,
  floorsOf,
  garage,
  garageAt,
  hangingLantern,
  holeOf,
  homeOf,
  homeWindow,
  houseShell,
  ironBalcony,
  JAMB,
  jambs,
  ledge,
  lid,
  lotOn,
  porch,
  raised,
  repeat,
  steps,
  voussoirs,
  type Doorway,
  type Finish,
  type Glazing,
  type Home,
  type Lot,
  type Street,
} from './duskKit';
import { glowing } from './interiorKit';
import { circle, molding, relief, reveals } from './northKit';
import { block, only, polygons, shade } from './partShapes';
import { post, rail, slab, spread, thin, timberDoor, wallLantern, type Spot } from './plazaStores';
import { addressPlate, downspout, electricalBox, hoseBib, panel, pottedShrub, roofVent, skylight, stain, tube, wall, type BuildingBlock, type Opening, type Parts } from './storefrontKit';

/** 一棟的牆色、線腳色與窗框。 */
interface Look {
  readonly body: number;
  readonly trim: number;
  readonly glazing: Glazing;
}

const WOOD = 0x5a3d2a;
const CLAY = 0xb4654a;

// ── 共用的零件 ───────────────────────────────────────────────────────────

/** 陶瓦斜簷：從牆上的 y 往外、往下斜出去，一條一條的筒瓦，底下是木簷板與椽頭；沿著平面圖走。 */
function clayTiles(street: Street, plan: readonly Spot[], y: number, out: number, drop: number): void {
  const low = street.detail === 'low';
  street.parts.matte.push(...ledge(plan, [[0, y - drop - 0.3], [out - 0.14, y - drop - 0.3], [out - 0.14, y - drop], [out, y - drop], [0, y]], [shade(WOOD, 0.8), WOOD, WOOD, shade(CLAY, 0.62)]));
  const section: readonly Spot[] = low ? [[0.06, 0], [0.5, 0.22], [0.94, 0]] : [[0.05, 0], [0.24, 0.2], [0.76, 0.2], [0.95, 0]];
  const rows = low ? 1 : 3;
  plan.slice(1).forEach((to, index) =>
    along(street, plan[index] ?? to, to, ({ parts }, length) => {
      const count = Math.max(1, Math.round(length / (low ? 1.5 : 0.78)));
      const wide = length / count;
      const [faces, colors]: [Vector3[][], number[]] = [[], []];
      for (let column = 0; column < count; column += 1) {
        const tone = 0.9 + 0.07 * ((column * 7 + index) % 4);
        const at = ([u, up]: Spot, t: number, lift = 0): Vector3 => new Vector3((column + u) * wide, y - drop * t + up + lift, out * t);
        for (let row = 0; row < rows; row += 1) {
          const [far, near] = [row / rows, (row + 1) / rows];
          section.slice(1).forEach((right, side) => {
            const left = section[side] ?? right;
            faces.push([at(left, near, 0.07), at(right, near, 0.07), at(right, far), at(left, far)]);
            colors.push(shade(CLAY, tone * (0.94 + 0.06 * ((row + column) % 3))));
          });
        }
        const [first, ...rest] = section.map((point) => at(point, 1, 0.07));
        faces.push([...(first === undefined ? [] : [first]), ...rest.reverse()]);
        colors.push(shade(CLAY, 0.55));
      }
      parts.matte.push(polygons(faces, colors));
    }),
  );
  repeat(street, plan, low ? 3.4 : 1.7, (parts, x) => parts.matte.push(slab(x - 0.13, x + 0.13, y - drop - 0.62, y - drop - 0.3, 0, out - 0.34, WOOD)));
}

/** 有造型的女兒牆：從 base 立起來的一片，上緣照 outline 走，蓋一條壓頂。 */
function crest(parts: Parts, outline: readonly Spot[], base: number, color: number, cap: number): void {
  const thick = 0.9;
  const [faces, colors]: [Vector3[][], number[]] = [[], []];
  outline.slice(1).forEach((to, index) => {
    const from = outline[index] ?? to;
    const at = ([x, y]: Spot, z: number, up = 0): Vector3 => new Vector3(x, y + up, z);
    faces.push([at([from[0], base], 0), at([to[0], base], 0), at(to, 0), at(from, 0)], [at([to[0], base], -thick), at([from[0], base], -thick), at(from, -thick), at(to, -thick)]);
    faces.push([at(from, 0.2, 0.22), at(to, 0.2, 0.22), at(to, -thick - 0.1, 0.22), at(from, -thick - 0.1, 0.22)], [at(from, 0.2, -0.14), at(to, 0.2, -0.14), at(to, 0.2, 0.22), at(from, 0.2, 0.22)]);
    colors.push(color, shade(color, 0.8), shade(cap, 1.04), cap);
  });
  parts.stucco.push(polygons(faces, colors));
}

/** 灰泥牆上的方窗：退在牆裡，一條窗台、一條窗楣。 */
function squareWindow(street: Street, opening: Opening, { body, trim, glazing }: Look, home: Home, rng: Rng): void {
  const { parts, detail } = street;
  const [a, b, c, d] = opening;
  parts.stucco.push(reveals(opening, 0, 0.46, body));
  homeWindow(street, opening, -0.36, glazing, home, rng);
  parts.trim.push(slab(a - 0.22, b + 0.22, c - 0.3, c + 0.03, -0.3, 0.3, trim), thin(detail, slab, a - 0.22, b + 0.22, d, d + 0.28, 0, 0.14, trim));
}

/** 窗兩旁的木百葉。 */
function shutters(parts: Parts, [a, b, c, d]: Opening, color: number, detail: Street['detail']): void {
  const slats = detail === 'low' ? [] : spread(c + 0.2, d - 0.2, 11).slice(1);
  for (const x of [a - 1.42, b + 0.3]) {
    parts.trim.push(thin(detail, slab, x, x + 1.12, c, d, 0, 0.12, color), ...slats.map((y) => rail(x + 0.14, x + 0.98, y - 0.24, y - 0.06, 0.12, 0.19, shade(color, 1.14))));
  }
}

interface Hall extends Finish {
  readonly arch: boolean;
  readonly stairs: number;
  readonly leaf: number;
  readonly trim: number;
}

/** 入口的隧道：拱形或方的洞口、往裡走幾階磨石子樓梯、盡頭是木門，天花板吊一盞燈。 */
function entrance(street: Street, door: Doorway, body: number, hall: Hall): void {
  const { parts, detail } = street;
  const { arch, stairs, floor, leaf, trim } = hall;
  const { x0, x1, bottom, level, head } = door;
  const [middle, deep, spring] = [(x0 + x1) / 2, 3.2 + 0.95 * stairs, head - (x1 - x0) / 2];
  if (arch) {
    parts.stucco.push(archHead([x0, x1], spring, head, 0, JAMB, body, detail), ...jambs([x0, x1, level, spring], JAMB, body));
    parts.stone.push(voussoirs([x0, x1], spring, head - 0.06 - spring, 0.55, 0, trim, detail === 'low' ? 7 : 13), ...[x0 - 0.55, x1].map((x) => post(x, x + 0.55, bottom, spring, 0, 0.12, trim)));
  } else {
    parts.stucco.push(reveals([x0, x1, level, head], 0, JAMB, body));
    parts.trim.push(thin(detail, slab, x0 - 0.45, x1 + 0.45, head, head + 0.45, 0, 0.16, trim), ...[x0 - 0.45, x1].map((x) => post(x, x + 0.45, bottom, head, 0, 0.16, trim)));
  }
  parts.stucco.push(reveals([x0, x1, bottom, level + 0.02], 0, 0.3, body));
  const risers = steps(street, door, 0, shade(floor, 1.12)) + stairs;
  const landing = porch(street, door, deep, hall, [2.5, 1.66, 0.9], { stairs, handrail: risers >= 4, ...(arch ? { spring } : {}) });
  // 門的上角不能碰到圓拱的天花板。
  const clear = arch ? spring + (head - spring) * Math.sqrt(1 - (3.3 / (x1 - x0)) ** 2) : head;
  raised(parts, landing, (local) => timberDoor(local, middle - 1.65, middle + 1.65, Math.min(7, clear - landing - 0.25), -deep + 0.2, leaf, middle + 1.25, detail));
  hangingLantern(street, middle, head - 2.2, -1.5, head, 0.27);
}

/** 牆腳的雜物間小門。 */
function hatch({ parts, detail }: Street, { x0, x1, bottom, level, head }: Doorway, body: number, color: number): void {
  parts.stucco.push(reveals([x0, x1, bottom, head], 0, 0.6, body));
  parts.trim.push(slab(x0, x1, bottom, level, -0.6, -0.02, 0x8f887c), slab(x0, x1, level, head, -0.6, -0.5, color), ...[0.5, 3.6].map((y) => thin(detail, slab, x0 + 0.35, x1 - 0.35, level + y, level + y + 2.6, -0.5, -0.43, shade(color, 1.12))));
}

/** 牆腳的一條深色粉刷。 */
const skirt = (parts: Parts, { x0, x1, foot }: Lot, sill: Street['sill'], color: number, openings: readonly Opening[]): void => {
  const xs = [x0, ...openings.filter(([, , c]) => c < Math.max(sill(x0), sill(x1))).sort((a, b) => a[0] - b[0]).flatMap(([a, b]) => [a, b]), x1];
  for (let index = 0; index + 1 < xs.length; index += 2) {
    const [a, b] = [xs[index] ?? x0, xs[index + 1] ?? x1];
    parts.stucco.push(rail(a, b, foot, Math.max(sill(a), sill(b)) + 0.9, 0, 0.09, color));
  }
};

/** 一棟都有的雜物：電表、水龍頭、門牌、落水管、屋頂的通風管；drips 是簷下水痕到哪裡為止。 */
function odds(street: Street, { x0, x1, top }: Lot, look: Look, { meters, number, plate, drips = x1 }: { readonly meters: number; readonly number: number; readonly plate: Spot; readonly drips?: number }): void {
  const { parts, sill, detail } = street;
  raised(parts, sill(meters) + 0.4, (local) => electricalBox(local, meters, 2.4, 0, 6, 'elbow'));
  raised(parts, sill(meters + 1.6), (local) => hoseBib(local, meters + 1.6, 0));
  addressPlate(parts, number, plate[0], plate[1], 0.02);
  raised(parts, sill(x0 + 0.7), (local) => downspout(local, x0 + 0.6, 0, top - 2.6 - sill(x0 + 0.7), shade(look.body, 0.88), detail));
  roofVent(parts, (x0 + x1) / 2 + 4, top - 2, -16, 0.4, detail);
  skylight(parts, (x0 + x1) / 2 - 4, top - 2, -28);
  parts.stains.push(stain((x0 + drips) / 2, drips - x0 - 2, top - 1.6, detail === 'low' ? 4 : 11, 3, 0, Math.round(x0 * 11) + 3000));
}

const shellOf = (body: number, cap: number): Parameters<typeof houseShell>[2] => ({ skin: 'stucco', color: body, roof: 0x9a958a, cap: { height: 0.28, out: 0.08, color: cap }, parapet: 2 });

// ── 奶油色：西班牙殖民式，街角 ───────────────────────────────────────────

/** 陶瓦屋簷繞過街角；二樓三連拱窗與鐵陽台。右側面對橫街，整面夕陽：煙囪、拱窗、樓梯間的長窗、邊門。 */
export function creamCorner(street: Street): BuildingBlock {
  const { parts, sill, detail, lampsLit } = street;
  const low = detail === 'low';
  const lot = lotOn(street, 62, 96, 30);
  const { x0, x1, foot, top } = lot;
  const rng = createRng(0x2501);
  const look: Look = { body: 0xf6e7c6, trim: 0xf8efdc, glazing: { frame: 0x4a3427, kind: 'steel' } };
  const [first = 0, second = 0] = floorsOf(top - 3, 9.6, 2);
  const green = 0x3f5a4a;
  houseShell(street, lot, shellOf(look.body, 0xb9664a), 'right');

  const hall = doorwayAt(street, 86.4, 91.8, 8.6);
  const store = doorwayAt(street, 79.2, 82.4, 6.4);
  const grilles: readonly Opening[] = [[67.6, 70.2, first - 3.4, first - 0.9], [73.4, 76, first - 3.4, first - 0.9]];
  const arches = [66.2, 70.9, 75.6].map((x): Opening => [x, x + 4.1, first + 0.5, first + 8.3]);
  const others: readonly Opening[] = [[84.8, 88, first + 2.6, first + 7.6], [67.2, 71.2, second + 2.4, second + 7.2], [75.2, 79.2, second + 2.4, second + 7.2], [86, 90, second + 2.4, second + 7.2]];
  const openings = [holeOf(hall), holeOf(store), ...grilles, ...arches, ...others];
  parts.stucco.push(wall([x0, x1, foot, top], 0, look.body, openings, 0.02));
  skirt(parts, lot, sill, 0xc9a98a, openings);
  entrance(street, hall, look.body, { arch: true, stairs: 2, walls: 0xeed9b0, dado: 0x86695c, floor: 0x9c8f86, leaf: 0x5d3a24, trim: 0xd9b48c });
  hatch(street, store, look.body, green);
  for (const opening of grilles) {
    parts.stucco.push(reveals(opening, 0, 0.5, look.body));
    barredWindow(street, opening, look.glazing, homeOf(rng, 0.3), rng);
  }
  const parlour = homeOf(rng, 1);
  for (const opening of arches) {
    archWindow(street, opening, 0.6, look, parlour, rng);
  }
  // 拱窗之間的小柱。
  parts.stone.push(...[70.6, 75.3].flatMap((x) => [tube(0.2, 0.2, 5.2, x, first + 0.6, 0.12, look.trim, low ? 6 : 10), slab(x - 0.34, x + 0.34, first + 5.8, first + 6.2, 0, 0.42, look.trim)]));
  ironBalcony(street, [65.4, 80.6], first + 0.3, 2.3, 0xd9b48c);
  for (const [index, opening] of others.entries()) {
    squareWindow(street, opening, look, homeOf(rng, 0.4), rng);
    if (index > 0) {
      shutters(parts, opening, green, detail);
    }
  }
  // 側面的屋簷在煙囪那裡斷開。
  clayTiles(street, [[x0, 0], [x1, 0], [x1, -12.4]], top + 0.1, 2.5, 1.5);
  clayTiles(street, [[x1, -17.2], [x1, BACK]], top + 0.1, 2.5, 1.5);
  odds(street, lot, look, { meters: 72, number: 1117, plate: [85, hall.level + 5.6] });

  along(street, [x1, 0], [x1, BACK], (side) => {
    const { parts: local } = side;
    const ground = side.sill(0);
    const door = doorwayAt(side, 35.4, 38.8, 7, 0.55);
    const small: readonly Opening[] = [[7.6, 10.6, first + 2.2, first + 7.4], [19.4, 22.4, first + 2.2, first + 7.4]];
    const stair: Opening = [27.4, 30.4, first + 3.6, second + 4];
    const plain: readonly Opening[] = [[5.6, 9, second + 2.4, second + 7.2], [20.4, 23.8, second + 2.4, second + 7.2], [35.6, 39, second + 2.4, second + 7.2], [40.2, 43, first + 2.6, first + 7]];
    const grates: readonly Opening[] = [[7.8, 10.4, ground + 4.4, ground + 6.6], [19.6, 22.2, ground + 4.4, ground + 6.6], [27.6, 30.2, ground + 4.4, ground + 6.6]];
    local.stucco.push(wall([0, -BACK, foot, top - 2], 0, look.body, [...small, stair, ...plain, ...grates, holeOf(door)], 0.02), slab(0, 11.4, foot, ground + 0.9, 0, 0.09, 0xc9a98a), slab(18.1, door.x0 - 0.3, foot, ground + 0.9, 0, 0.09, 0xc9a98a), slab(door.x1 + 0.3, -BACK, foot, ground + 0.9, 0, 0.09, 0xc9a98a));
    for (const opening of [...small, stair]) {
      archWindow(side, opening, 0.5, look, opening === stair ? homeOf(rng, 1) : parlour, rng);
    }
    for (const opening of plain) {
      squareWindow(side, opening, look, homeOf(rng, 0.4), rng);
    }
    for (const opening of plain.slice(0, 3)) {
      shutters(local, opening, green, detail);
    }
    for (const opening of grates) {
      local.stucco.push(reveals(opening, 0, 0.5, look.body));
      barredWindow(side, opening, look.glazing, homeOf(rng, 0.2), rng);
    }
    // 煙囪：底下寬、往上收，頂上兩個小拱洞與一頂陶瓦小帽。
    const stack = (a: number, b: number, y0: number, y1: number, out: number): BufferGeometry => only(block(a, b, y0, y1, -1.4, out, look.body), 'front', 'left', 'right', 'up', 'back');
    local.stucco.push(stack(11.2, 18.4, foot, first + 4.4, 2.3), stack(12.4, 17.2, first + 5.6, top + 3.4, 1.8), stack(12.1, 17.5, top + 3.4, top + 3.9, 2.1));
    // 收窄的兩邊是斜的。
    const at = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);
    const [y0, y1] = [first + 4.4, first + 5.6];
    local.stucco.push(polygons([[at(11.2, y0, 2.3), at(18.4, y0, 2.3), at(17.2, y1, 1.8), at(12.4, y1, 1.8)], [at(11.2, y0, 0), at(11.2, y0, 2.3), at(12.4, y1, 1.8), at(12.4, y1, 0)], [at(18.4, y0, 2.3), at(18.4, y0, 0), at(17.2, y1, 0), at(17.2, y1, 1.8)]], look.body));
    local.trim.push(...[13.1, 15.3].map((x) => slab(x, x + 1.2, top + 1.7, top + 3, 1.8, 1.83, 0x3a2f2a)));
    // 煙囪帽：四面斜的陶瓦。
    const rim = [at(11.8, top + 3.9, 2.4), at(17.8, top + 3.9, 2.4), at(17.8, top + 3.9, -1.7), at(11.8, top + 3.9, -1.7)];
    local.matte.push(polygons(rim.map((from, index) => [from, rim[(index + 1) % 4] ?? from, at(14.8, top + 5.4, 0.3)]), CLAY));
    // 邊門：小瓦簷、壁燈。
    local.stucco.push(reveals(holeOf(door), 0, 1, look.body));
    steps(side, door, 0, 0xb07a5c, 1);
    raised(local, door.level, (piece) => {
      timberDoor(piece, door.x0, door.x1, 7, -0.6, green, door.x1 - 0.4, detail);
      piece.inside.push(glowing(panel(door.x0, door.x1, 0, 7, -1, 0xffffff), lampsLit ? [1.5, 0.8, 0.28] : [0.18, 0.16, 0.15]));
      wallLantern(piece, door.x1 + 1.1, 5.2, 0, lampsLit, detail);
    });
    clayTiles(side, [[door.x0 - 0.8, 0], [door.x1 + 0.8, 0]], door.level + 9, 1.9, 0.9);
    raised(local, ground, (piece) => {
      electricalBox(piece, 24.6, 3.2, 0, 9, 'elbow');
      hoseBib(piece, 32.6, 0);
      downspout(piece, 44.8, 0, top - 2.6 - ground, shade(look.body, 0.88), detail);
      for (const [x, r] of [[3, 0.8], [5.2, 0.62], [32.8, 0.7]] as const) {
        pottedShrub(piece, x, 0.95, r, 0xa5573c, 0x5b7440, detail, 2500 + Math.round(x));
      }
    });
    local.stains.push(stain(24, 40, top - 1.8, low ? 5 : 16, 3.4, 0, 2511));
  });
  return blockOf(lot);
}

// ── 淺綠：流線現代 ───────────────────────────────────────────────────────

/** 圓角的凸窗、橫的鋼窗與三道速度線；門口是半圓的雨遮、玻璃磚與舷窗，一片直的鰭頂過屋頂。 */
export function sageStreamline(street: Street): BuildingBlock {
  const { parts, sill, detail, lampsLit } = street;
  const low = detail === 'low';
  const lot = lotOn(street, 34, 62, 33);
  const { x0, x1, foot, top } = lot;
  const [rng, tones] = [createRng(0x3002), createRng(0x2512)];
  const look: Look = { body: 0xb9c9a8, trim: 0xf0ead6, glazing: { frame: 0x3c5148, kind: 'steel' } };
  const [first = 0, second = 0] = floorsOf(top - 2.8, 9.7, 2);
  houseShell(street, lot, shellOf(look.body, look.trim));

  const cars = garageAt(street, 48, 7.2);
  const hall = doorwayAt(street, 36, 40.6, 7.9);
  const bricks: Opening = [41, 42.6, hall.level + 0.9, hall.head];
  const upper: Opening = [35.8, 41.2, second + 3, second + 7.2];
  const openings = [holeOf(cars), holeOf(hall), bricks, upper];
  const plan: readonly Spot[] = [[44.6, 0], [45.5, 1.7], [47.4, 2.5], [57.6, 2.5], [59.5, 1.7], [60.4, 0]];
  parts.stucco.push(wall([x0, x1, foot, top], 0, look.body, [...openings, behind(plan, first, second + 9.7)], 0.02));
  skirt(parts, lot, sill, 0x7f9179, openings);
  garage(street, cars, { paint: 0xe7dfc8, jamb: look.body, kind: 'lines' });
  entrance(street, hall, look.body, { arch: false, stairs: 1, walls: 0xd8dcc0, dado: 0x6f8f80, floor: 0x8f8a84, leaf: 0x8a3c34, trim: look.trim });
  squareWindow(street, upper, look, homeOf(rng, 0.4), rng);
  // 玻璃磚：後面的走廊亮著。
  parts.stucco.push(reveals(bricks, 0, 0.16, look.body));
  parts.trim.push(panel(bricks[0], bricks[1], bricks[2], bricks[3], -0.16, 0xb8b9a6));
  const [columns, rows] = low ? [1, 5] : [3, 11];
  const [us, vs] = [spread(bricks[0], bricks[1], columns), spread(bricks[2], bricks[3], rows)];
  parts.inside.push(
    ...vs.slice(1).flatMap((y, row) => us.slice(1).map((x, column) => {
      const level = 0.5 + 0.34 * tones();
      return glowing(panel((us[column] ?? x) + 0.04, x - 0.04, (vs[row] ?? y) + 0.04, y - 0.04, -0.1, 0xffffff), lampsLit ? [2.2 * level, 1.5 * level, 0.72 * level] : [0.3 * level, 0.34 * level, 0.33 * level]);
    })),
  );
  // 半圓的雨遮，邊上一圈亮的金屬。
  const canopy = hall.head + 0.55;
  parts.stucco.push(tube(3.1, 3.1, 0.34, 38.6, canopy, 0, look.trim, low ? 14 : 30));
  parts.steel.push(tube(3.17, 3.17, 0.1, 38.6, canopy + 0.12, 0, 0xc9ccc6, low ? 14 : 30));
  parts.gravel.push(polygons([circle(3.1, low ? 14 : 30).map(([u, v]) => new Vector3(38.6 + u, canopy + 0.34, -v))], 0xb9b6a6));
  parts.stucco.push(polygons([circle(3.1, low ? 14 : 30).map(([u, v]) => new Vector3(38.6 + u, canopy, v))], shade(look.trim, 0.8)));
  // 舷窗。
  const [px, py, sides] = [38.4, first + 5.4, low ? 10 : 24];
  const round = (radius: number, z: number): Vector3[] => circle(radius, sides).map(([u, v]) => new Vector3(px + u, py + v, z));
  parts.inside.push(glowing(polygons([round(1.1, 0.03)], 0xffffff), lampsLit ? [2.5, 1.15, 0.3] : [0.2, 0.18, 0.18]));
  parts.glass.push(polygons([round(1.08, 0.07)], 0xffffff));
  parts.trim.push(polygons(round(1.42, 0.14).flatMap((from, index, ring) => {
    const [next, inner] = [(index + 1) % ring.length, round(1.05, 0.14)];
    const [to, b, a] = [ring[next] ?? from, inner[next] ?? from, inner[index] ?? from];
    return [[from, to, b, a], [new Vector3(from.x, from.y, 0), new Vector3(to.x, to.y, 0), to, from]];
  }), look.trim));

  bayWindow(street, { plan, windows: [1, 1, 3, 1, 1], skin: 'stucco', color: look.body, trim: look.trim, glazing: look.glazing, bands: true }, [first, second], 9.7, rng);
  parts.gravel.push(lid(plan, second + 9.9, 0xb9b6a6));
  parts.trim.push(molding(plan, [[0, second + 9.5], [0.3, second + 9.6], [0.3, second + 9.9], [0, second + 9.9]], look.trim));
  // 三道速度線與直的鰭。
  parts.trim.push(...[0, 0.55, 1.1].map((y) => rail(x0, 42.4, second + 0.2 + y, second + 0.42 + y, 0, 0.14, look.trim)));
  parts.stucco.push(only(block(42.7, 44.1, canopy + 0.4, top + 3, -1, 1.1, look.trim), 'front', 'left', 'right', 'up', 'down', 'back'));
  parts.trim.push(...[43, 43.36, 43.72].map((x) => thin(detail, post, x, x + 0.14, canopy + 1.2, top + 2.5, 1.1, 1.2, 0x7f9179)));
  parts.trim.push(...[0, 0.5].map((y) => rail(x0, x1, top - 1.4 + y, top - 1.2 + y, 0, 0.12, look.trim)));
  parts.stucco.push(only(block(47, 58, top - 0.05, top + 0.9, -0.9, 0, look.body), 'front', 'left', 'right', 'back'));
  parts.trim.push(slab(46.9, 58.1, top + 0.9, top + 1.1, -1, 0.12, look.trim));
  odds(street, lot, look, { meters: 44.6, number: 1131, plate: [43.4, hall.level + 5.9], drips: 43 });
  flank(street, lot, 'right', sill(79) + 30, (side) => {
    for (const [a, b] of [[8, 11.4], [24, 27.4], [35, 38.4]] as const) {
      flatWindow(side, [a, b, second + 2.6, second + 6.8], look.trim, homeOf(rng));
    }
  });
  return blockOf(lot);
}

// ── 淺褐：地中海式 ───────────────────────────────────────────────────────

/** 拱形的入口隧道、寬的觀景窗凸出來一點、上面一片陶瓦；二樓兩扇拱門開向小鐵陽台。 */
export function tanMediterranean(street: Street): BuildingBlock {
  const { parts, sill } = street;
  const lot = lotOn(street, 6, 34, 31);
  const { x0, x1, foot, top } = lot;
  const rng = createRng(0x2503);
  const look: Look = { body: 0xe6cca8, trim: 0xf0e2c8, glazing: { frame: 0x54382a, kind: 'steel' } };
  const [first = 0, second = 0] = floorsOf(top - 3, 9.7, 2);
  houseShell(street, lot, shellOf(look.body, 0xb9664a));
  const hall = doorwayAt(street, 8.4, 13.6, 9.6);
  const store = doorwayAt(street, 28.8, 32.2, 6.5);
  const grilles = [[17.2, 19.8], [22.6, 25.2]].map(([a = 0, b = 0]): Opening => [a, b, first - 4.6, first - 2.2]);
  const doors = [[18.4, 21.8], [26.2, 29.6]].map(([a = 0, b = 0]): Opening => [a, b, second + 0.6, second + 7.8]);
  const leaded: Opening = [9.4, 12.6, second + 2.4, second + 7];
  const openings = [holeOf(hall), holeOf(store), ...grilles, ...doors, leaded];
  const plan: readonly Spot[] = [[16.4, 0], [16.4, 1.8], [31.6, 1.8], [31.6, 0]];
  parts.stucco.push(wall([x0, x1, foot, top], 0, look.body, [...openings, behind(plan, first, first + 8.4)], 0.02));
  skirt(parts, lot, sill, 0xb8937a, openings);
  entrance(street, hall, look.body, { arch: true, stairs: 3, walls: 0xe8cfa4, dado: 0x75665b, floor: 0x9a8c80, leaf: 0x4c5f58, trim: look.trim });
  hatch(street, store, look.body, 0x4c5f58);
  for (const opening of grilles) {
    parts.stucco.push(reveals(opening, 0, 0.5, look.body));
    barredWindow(street, opening, look.glazing, homeOf(rng, 0.3), rng);
  }
  const bedroom = homeOf(rng, 0.8);
  for (const opening of doors) {
    archWindow(street, opening, 0.5, look, bedroom, rng);
  }
  ironBalcony(street, [17.4, 30.6], second + 0.4, 2, look.trim);
  archWindow(street, leaded, 0.5, look, homeOf(rng, 0.4), rng);
  // 方的凸窗：中間一大片玻璃，上面是陶瓦的小斜頂。
  bayWindow(street, { plan, windows: [0, 1, 0], skin: 'stucco', color: look.body, trim: look.trim, glazing: { frame: 0x54382a, kind: 'picture' } }, [first], 8.4, rng);
  parts.matte.push(molding(plan, [[0, first + 8.4], [-1.7, first + 9]], shade(CLAY, 0.62)));
  clayTiles(street, [[16.2, 0.9], [31.8, 0.9]], first + 9.1, 1.7, 0.8);
  clayTiles(street, [[x0, 0], [x1, 0]], top - 0.1, 1.5, 1);
  // 門旁邊的彩磚。
  parts.enamel.push(...spread(14.6, 15.8, 2).slice(1).flatMap((x, column) => [0, 1, 2, 3].map((row) => panel(x - 0.56, x - 0.04, hall.level + 3 + row * 0.56, hall.level + 3.52 + row * 0.56, 0.03, [0x2f6f78, 0xd9a441, 0xa8432f][(row + column) % 3] ?? 0x2f6f78))));
  odds(street, lot, look, { meters: 26.6, number: 1137, plate: [15.1, hall.level + 6] });
  flank(street, lot, 'right', sill(48) + 33, () => undefined);
  return blockOf(lot);
}

// ── 粉紅：教會式 ─────────────────────────────────────────────────────────

/** 女兒牆是教會的曲線，中間一扇四葉窗；二樓退進去的三連拱涼廊，低的那一頭是拱形的大門。 */
export function pinkMission(street: Street): BuildingBlock {
  const { parts, sill, detail } = street;
  const low = detail === 'low';
  const lot = lotOn(street, -22, 6, 34);
  const { x0, x1, foot, top } = lot;
  const rng = createRng(0x2504);
  const look: Look = { body: 0xe0a896, trim: 0xf3e4d0, glazing: { frame: 0x3f4f55, kind: 'hung' } };
  const [first = 0, second = 0] = floorsOf(top - 3, 9.9, 2);
  houseShell(street, lot, shellOf(look.body, look.trim));
  const hall = doorwayAt(street, -1.4, 4, 9);
  const grilles = [[-19.6, -16.8], [-13.4, -10.6]].map(([a = 0, b = 0]): Opening => [a, b, first - 4.4, first - 1.4]);
  const loggia = [-19.4, -13.9, -8.4].map((x): Opening => [x, x + 4.9, first + 0.6, first + 8.4]);
  const uppers = [[-19, -15.4], [-10.8, -5.2], [-1, 2.8]].map(([a = 0, b = 0]): Opening => [a, b, second + 2.4, second + 7.2]);
  const niche: Opening = [-0.2, 2.8, first + 2.6, first + 7.4];
  const openings = [holeOf(hall), ...grilles, ...loggia, ...uppers, niche];
  parts.stucco.push(wall([x0, x1, foot, top], 0, look.body, openings, 0.02));
  skirt(parts, lot, sill, 0xc08c7e, openings);
  entrance(street, hall, look.body, { arch: true, stairs: 2, walls: 0xf0c9a8, dado: 0x846461, floor: 0x968a86, leaf: 0x3f5f66, trim: look.trim });
  for (const opening of grilles) {
    parts.stucco.push(reveals(opening, 0, 0.5, look.body));
    barredWindow(street, opening, look.glazing, homeOf(rng, 0.3), rng);
  }
  const living = homeOf(rng, 1);
  for (const opening of loggia) {
    archWindow(street, opening, 1.7, { ...look, glazing: { ...look.glazing, kind: 'steel' } }, living, rng);
  }
  parts.stone.push(...[-14.2, -8.7].flatMap((x) => [tube(0.24, 0.24, 4.9, x, first + 0.8, 0.02, look.trim, low ? 6 : 10), slab(x - 0.4, x + 0.4, first + 5.7, first + 6.15, -0.4, 0.42, look.trim)]));
  ironBalcony(street, [-20, -2.9], first + 0.4, 1.5, look.trim);
  archWindow(street, niche, 0.5, { ...look, glazing: { ...look.glazing, kind: 'steel' } }, homeOf(rng, 0.4), rng);
  for (const [index, opening] of uppers.entries()) {
    squareWindow(street, opening, index === 1 ? { ...look, glazing: { ...look.glazing, kind: 'picture' } } : look, homeOf(rng, 0.45), rng);
    if (index !== 1) {
      shutters(parts, opening, 0x3f5f66, detail);
    }
  }
  // 女兒牆的曲線：兩邊的肩膀、往上收的兩道弧、圓的頂。
  const half = spread(0, 1, low ? 5 : 12).map((t): Spot => [14 * t, t < 0.36 ? 3.9 - 1.2 * (t / 0.36) ** 2 : t < 0.62 ? 2.7 - 1.7 * Math.sin(((t - 0.36) / 0.26) * (Math.PI / 2)) : 1]);
  const middle = (x0 + x1) / 2;
  crest(parts, [...half.slice(1).reverse().map(([x, y]): Spot => [middle - x, top + y]), ...half.map(([x, y]): Spot => [middle + x, top + y])], top - 0.1, look.body, look.trim);
  const leaf = low ? 5 : 9;
  parts.trim.push(...[[0, 0.42], [0.42, 0], [0, -0.42], [-0.42, 0]].map(([u = 0, v = 0]) => relief(circle(0.5, leaf), [middle + u, top + 1.5 + v], 0.07, 0.05, 0x4a3230)), relief(circle(1.25, low ? 8 : 18), [middle, top + 1.5], 0.03, 0.01, look.trim));
  parts.trim.push(...ledge([[x0, 0], [x1, 0]], [[0, top - 1.5], [0.2, top - 1.4], [0.34, top - 1.1], [0.34, top - 0.95], [0, top - 0.85]], look.trim));
  odds(street, lot, look, { meters: -8.4, number: 1143, plate: [-2.6, hall.level + 5.6] });
  flank(street, lot, 'right', sill(20) + 31, (side) => {
    for (const [a, b] of [[9, 12], [28, 31]] as const) {
      flatWindow(side, [a, b, second + 3.4, second + 7.4], look.trim, homeOf(rng));
    }
  });
  return blockOf(lot);
}

// ── 淺藍：1940 年代的建商房子 ────────────────────────────────────────────

/** 車庫上面一座淺淺的斜面凸窗，白線腳；階梯狀的女兒牆，中間一枚徽章。入口的樓梯在高的那一頭。 */
export function paleBlue(street: Street): BuildingBlock {
  const { parts, sill, detail } = street;
  const lot = lotOn(street, -50, -22, 32);
  const { x0, x1, foot, top } = lot;
  const rng = createRng(0x2505);
  const look: Look = { body: 0xa9bfca, trim: 0xf4efe2, glazing: { frame: 0xeee8da, kind: 'hung' } };
  const [first = 0, second = 0] = floorsOf(top - 2.6, 9.5, 2);
  houseShell(street, lot, shellOf(look.body, look.trim));
  const cars = garageAt(street, -36, 7.1);
  const hall = doorwayAt(street, -48.2, -43.6, 8);
  const singles = [first, second].map((floor): Opening => [-47.4, -44.2, floor + 2.8, floor + 7.4]);
  const openings = [holeOf(cars), holeOf(hall), ...singles, [-41.6, -39.8, second + 4.2, second + 7.4] as const];
  const plan: readonly Spot[] = [[-39, 0], [-36.4, 2.1], [-26.4, 2.1], [-23.8, 0]];
  parts.stucco.push(wall([x0, x1, foot, top], 0, look.body, [...openings, behind(plan, first, second + 9.5)], 0.02));
  skirt(parts, lot, sill, 0x74868f, openings);
  garage(street, cars, { paint: 0xe9e4d6, jamb: look.body, kind: 'panels' });
  entrance(street, hall, look.body, { arch: false, stairs: 3, walls: 0xdfe0d2, dado: 0x64808e, floor: 0x99938e, leaf: 0x9a3b30, trim: look.trim });
  for (const opening of openings.slice(2)) {
    squareWindow(street, opening, look, homeOf(rng, 0.4), rng);
  }
  // 門上的小雨遮：斜的鐵皮頂。
  parts.trim.push(molding([[-48.9, 0], [-48.9, 2.2], [-42.9, 2.2], [-42.9, 0]], [[0, hall.head + 0.6], [0, hall.head + 0.95], [-2.1, hall.head + 1.9]], [look.trim, shade(look.body, 0.72)]), slab(-48.9, -42.9, hall.head + 0.52, hall.head + 0.6, 0, 2.2, shade(look.trim, 0.85)));
  bayWindow(street, { plan, windows: [1, 1, 1], skin: 'stucco', color: shade(look.body, 1.05), trim: look.trim, glazing: { ...look.glazing, kind: 'picture' } }, [first, second], 9.5, rng);
  parts.gravel.push(lid(plan, top - 1.55, 0x9a958a));
  const front: readonly Spot[] = [[x0, 0], ...plan, [x1, 0]];
  parts.trim.push(...ledge(front, [[0, top - 2.65], [0.22, top - 2.35], [0.4, top - 1.95], [0.4, top - 1.6], [0, top - 1.5]], look.trim));
  // 階梯狀的女兒牆。
  for (const [a, b, high] of [[-44, -28, 1.1], [-40.6, -31.4, 2]] as const) {
    parts.stucco.push(only(block(a, b, top - 0.05, top + high, -0.9, 0, look.body), 'front', 'left', 'right', 'back'));
    parts.trim.push(slab(a - 0.1, b + 0.1, top + high, top + high + 0.22, -1, 0.14, look.trim));
  }
  parts.trim.push(relief(circle(0.72, detail === 'low' ? 8 : 16), [-36, top + 0.7], 0, 0.2, look.trim), ...[-1, 1].map((side) => relief(circle(0.34, 6), [-36 + side * 1.5, top + 0.62], 0, 0.14, look.trim)));
  odds(street, lot, look, { meters: -41, number: 1155, plate: [-42.6, hall.level + 5.2] });
  flank(street, lot, 'right', sill(-8) + 34, () => undefined);
  return blockOf(lot);
}

// ── 鵝黃：弓形窗 ─────────────────────────────────────────────────────────

/** 五面的弓形窗戴一頂自己的陶瓦帽；拱形的大門在低的那一頭，上面兩層各一扇拱窗。 */
export function yellowBow(street: Street): BuildingBlock {
  const { parts, sill } = street;
  const lot = lotOn(street, -78, -50, 34);
  const { x0, x1, foot, top } = lot;
  const rng = createRng(0x2506);
  const look: Look = { body: 0xf5e5b6, trim: 0xf8efd8, glazing: { frame: 0x5b4636, kind: 'steel' } };
  const [first = 0, second = 0] = floorsOf(top - 3.6, 9.6, 2);
  houseShell(street, lot, shellOf(look.body, 0xb9664a));
  const hall = doorwayAt(street, -56.8, -51.6, 9);
  const grilles = [[-75.6, -72.6], [-69, -66]].map(([a = 0, b = 0]): Opening => [a, b, first - 4.8, first - 2.1]);
  const over: readonly Opening[] = [first, second].map((floor): Opening => [-56.2, -52.4, floor + 2.6, floor + 7.8]);
  const openings = [holeOf(hall), ...grilles, ...over];
  const plan = [-1, -0.62, -0.22, 0.22, 0.62, 1].map((t): Spot => [-67.6 + 7 * t, 2.9 * Math.sqrt(1 - t * t)]);
  parts.stucco.push(wall([x0, x1, foot, top], 0, look.body, [...openings, behind(plan, first, second + 9.6)], 0.02));
  skirt(parts, lot, sill, 0xc9ab76, openings);
  entrance(street, hall, look.body, { arch: true, stairs: 2, walls: 0xf0d6a0, dado: 0x857659, floor: 0x9a8e80, leaf: 0x4a3222, trim: look.trim });
  for (const opening of grilles) {
    parts.stucco.push(reveals(opening, 0, 0.5, look.body));
    barredWindow(street, opening, look.glazing, homeOf(rng, 0.3), rng);
  }
  for (const opening of over) {
    archWindow(street, opening, 0.5, look, homeOf(rng, 0.5), rng);
  }
  bayWindow(street, { plan, windows: [1, 1, 1, 1, 1], skin: 'stucco', color: shade(look.body, 1.04), trim: look.trim, glazing: look.glazing }, [first, second], 9.6, rng);
  parts.matte.push(molding(plan, [[0.5, second + 9.6], [0.5, second + 9.8], [-1.2, second + 11.2], [-2.6, second + 11.9]], [WOOD, CLAY, shade(CLAY, 0.92)]));
  clayTiles(street, [[x0, 0], [x1, 0]], top + 0.1, 1.3, 0.9);
  odds(street, lot, look, { meters: -62, number: 1161, plate: [-58, hall.level + 5.6] });
  flank(street, lot, 'right', sill(-36) + 32, (side) => {
    for (const [a, b] of [[10, 13], [30, 33]] as const) {
      flatWindow(side, [a, b, second + 3, second + 7], look.trim, homeOf(rng));
    }
  });
  return blockOf(lot);
}

// ── 米色的一對 ───────────────────────────────────────────────────────────

/** 坡頂的一對小房子：同一個建商、兩種門面。左邊是瓦簷與方凸窗，右邊是法式長窗與中間高起來的女兒牆。 */
export const beigePair: readonly ((street: Street) => BuildingBlock)[] = [
  (street) => {
    const { parts, sill } = street;
    const lot = lotOn(street, -126, -102, 31);
    const { x0, x1, foot, top } = lot;
    const rng = createRng(0x2507);
    const look: Look = { body: 0xe2d2b6, trim: 0xf4ebd8, glazing: { frame: 0x4c4036, kind: 'hung' } };
    const [first = 0, second = 0] = floorsOf(top - 3, 9.5, 2);
    houseShell(street, lot, shellOf(look.body, 0xb9664a));
    const hall = doorwayAt(street, -108.6, -104, 8.4);
    const over = [first, second].map((floor): Opening => [-108, -104.6, floor + 2.6, floor + 7.4]);
    const openings = [holeOf(hall), ...over];
    parts.stucco.push(wall([x0, x1, foot, top], 0, look.body, openings, 0.02));
    skirt(parts, lot, sill, 0xa08c70, openings);
    entrance(street, hall, look.body, { arch: true, stairs: 1, walls: 0xe8d5ac, dado: 0x8a6a4c, floor: 0x8f857c, leaf: 0x5d3a24, trim: look.trim });
    for (const opening of over) {
      squareWindow(street, opening, look, homeOf(rng, 0.4), rng);
    }
    const plan: readonly Spot[] = [[-123.4, 0], [-123.4, 2.2], [-111.6, 2.2], [-111.6, 0]];
    bayWindow(street, { plan, windows: [0, 3, 0], skin: 'stucco', color: look.body, trim: look.trim, glazing: look.glazing }, [first, second], 9.5, rng);
    parts.gravel.push(lid(plan, second + 9.5, 0x9a958a));
    clayTiles(street, [[x0, 0], [x1, 0]], top + 0.1, 2.6, 1.5);
    odds(street, lot, look, { meters: -115, number: 1179, plate: [-109.8, hall.level + 5.4] });
    flank(street, lot, 'right', sill(-90) + 31, () => undefined);
    return blockOf(lot);
  },
  (street) => {
    const { parts, sill, detail } = street;
    const lot = lotOn(street, -102, -78, 31);
    const { x0, x1, foot, top } = lot;
    const rng = createRng(0x2508);
    const look: Look = { body: 0xd8c5b2, trim: 0xf3eada, glazing: { frame: 0xe9e2d2, kind: 'steel' } };
    const [first = 0, second = 0] = floorsOf(top - 2.8, 9.6, 2);
    houseShell(street, lot, shellOf(look.body, look.trim));
    const hall = doorwayAt(street, -84.4, -80, 8.2);
    const french = [first, second].flatMap((floor) => [-99.4, -94.2, -89].map((x): Opening => [x, x + 3.2, floor + 1, floor + 7.8]));
    const over = [first, second].map((floor): Opening => [-83.8, -80.6, floor + 2.8, floor + 7.4]);
    const openings = [holeOf(hall), ...french, ...over];
    parts.stucco.push(wall([x0, x1, foot, top], 0, look.body, openings, 0.02));
    skirt(parts, lot, sill, 0x96826f, openings);
    entrance(street, hall, look.body, { arch: false, stairs: 1, walls: 0xe2d4bc, dado: 0x5d6a6c, floor: 0x857c76, leaf: 0x34474c, trim: look.trim });
    for (const [index, opening] of [...french, ...over].entries()) {
      squareWindow(street, opening, look, homeOf(rng, 0.38), rng);
      if (index < 6) {
        shutters(parts, opening, 0x51646a, detail);
      }
    }
    for (const floor of [first, second]) {
      ironBalcony(street, [-100.8, -84.9], floor + 0.8, 1.2, look.trim);
    }
    parts.trim.push(...ledge([[x0, 0], [x1, 0]], [[0, top - 1.8], [0.24, top - 1.7], [0.5, top - 1.3], [0.5, top - 1.1], [0, top - 1]], look.trim));
    crest(parts, [[-97, top + 0.4], [-95, top + 1.7], [-90, top + 2.2], [-85, top + 1.7], [-83, top + 0.4]], top - 0.1, look.body, look.trim);
    odds(street, lot, look, { meters: -92, number: 1173, plate: [-85.6, hall.level + 5.2] });
    flank(street, lot, 'right', sill(-64) + 34, () => undefined);
    return blockOf(lot);
  },
];
