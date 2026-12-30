// 4-3 沙灘上的救生員瞭望台：木樁架高的平台、藍白的小木屋、往東下到沙上的斜板、收在平台底下的救生板。
// 座標以塔的中心、腳下的沙為原點（x 往東、z 往南），最後搬到定位。單位是英尺；從停車場看到的是北面。
import { Vector3, type BufferGeometry } from 'three';
import { createRng, type Rng } from '../core/rng';
import { signText } from '../level/environmentSigns';
import type { VehicleDetail } from '../render/quality';
import { grain, mount, siding, timber, type YardParts } from './backyardHouses';
import { boardShape } from './beachGear';
import { createBeachParts, sheet, type BeachParts } from './beachKit';
import { bar, block, cylinder, lerp, only, shade, type Point } from './partShapes';
import { slab, spread } from './plazaStores';
import { flatNumber, lettering } from './signLetters';
import { addParts, disc, stain, tube, wall, type Opening } from './storefrontKit';
import { pipe } from './tubes';

/** 平台的板面離沙多高；小屋與平台的四邊；牆高、牆厚。 */
const FLOOR = 7.2;
const CAB = { west: -4.6, east: 4.4, north: -4.6, south: 4.2, wall: 7.4, thick: 0.34 } as const;
const DECK = { west: -4.9, east: 8.9, north: -4.9, south: 8.2 } as const;
const ROOF = FLOOR + CAB.wall;
const [BLUE, WHITE, TIMBER, INSIDE] = [0x5b9cc0, 0xe2dccd, 0x8a7860, 0xc9c6b8];
/** 斜板接在平台東邊的哪一段，往東走多遠到沙上。 */
const RAMP = { north: -4.2, south: -0.2, run: 13.6 } as const;

/** 塔的編號：西面牆上與屋頂上（給直升機看的）。 */
const NUMBER = 7;

export function lifeguardTower(parts: BeachParts, [x, y, z]: Point, detail: VehicleDetail): void {
  const tower = createBeachParts();
  const rng = createRng(0x71fe);
  stilts(tower, rng);
  deck(tower, detail, rng);
  cab(tower, detail, rng);
  roof(tower, detail);
  ramp(tower, detail, rng);
  rescueGear(tower, detail);
  addParts(parts, tower, (piece) => piece.translate(x, y, z));
}

/** 欄杆的白漆鐵管。 */
const rail = (from: Point, to: Point, detail: VehicleDetail): BufferGeometry =>
  detail === 'high' ? pipe([from, to], 0.07, WHITE, 6, 'open') : only(bar(from, to, 0.13, WHITE), 'left', 'right', 'up', 'down');

/** 一段欄杆：立柱與三道橫管；from、to 是腳下的兩端。 */
function railing(parts: BeachParts, from: Point, to: Point, detail: VehicleDetail, heights: readonly number[] = [1.2, 2.35, 3.5]): void {
  const count = Math.max(1, Math.round(Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]) / 4.4));
  const at = (t: number, up: number): Point => [lerp(from[0], to[0], t), lerp(from[1], to[1], t) + up, lerp(from[2], to[2], t)];
  parts.trim.push(...heights.map((up) => rail(at(0, up), at(1, up), detail)), ...spread(0, 1, count).map((t) => rail(at(t, -0.5), at(t, heights.at(-1) ?? 0), detail)));
}

/** 六根木樁往外撐開，中間交叉的斜撐；木頭在水邊曬久了，灰裡帶一點褐。 */
function stilts(parts: BeachParts, rng: Rng): void {
  const tone = (): number => shade(TIMBER, 0.86 + 0.24 * rng());
  const top = FLOOR - 0.85;
  const leg = (column: number, side: number, up: number): Point => {
    const [x, z] = [[DECK.west + 0.5, 2.1, DECK.east - 0.5][column] ?? 0, side < 0 ? DECK.north + 0.5 : DECK.south - 0.5];
    const out = (1 - up / top) * 0.85;
    return [x + (column - 1) * out, up, z + side * out];
  };
  const skew = (from: Point, to: Point, thick: number, tilt: number): BufferGeometry => grain(only(bar(from, to, thick, tone()), 'left', 'right', 'up', 'down'), tilt, rng);
  for (const side of [-1, 1]) {
    for (const column of [0, 1, 2]) {
      parts.wood.push(skew(leg(column, side, -1), leg(column, side, top + 0.3), 0.52, Math.PI / 2));
    }
    const z = side < 0 ? DECK.north + 0.5 : DECK.south - 0.5;
    parts.wood.push(timber([DECK.west - 0.05, DECK.east + 0.05], [top - 0.62, top], [z - 0.3, z + 0.3], TIMBER, rng));
    const outward = ([x, y, z0]: Point, by: number): Point => [x, y, z0 + side * by];
    for (const column of [0, 1]) {
      parts.wood.push(
        skew(outward(leg(column, side, 0.7), 0.34), outward(leg(column + 1, side, top - 0.9), 0.34), 0.2, 0.7),
        skew(outward(leg(column + 1, side, 0.7), 0.52), outward(leg(column, side, top - 0.9), 0.52), 0.2, 0.7),
      );
    }
  }
  for (const column of [0, 2]) {
    parts.wood.push(skew(leg(column, -1, 0.9), leg(column, 1, top - 0.8), 0.2, 0.5), skew(leg(column, 1, 0.9), leg(column, -1, top - 0.8), 0.2, 0.5));
  }
}

/** 平台：一片一片的木板、底下的格柵、四周白漆的封板與欄杆。 */
function deck(parts: BeachParts, detail: VehicleDetail, rng: Rng): void {
  const { west, east, north, south } = DECK;
  if (detail === 'high') {
    for (let z = north; z < south - 0.1; z += 0.504) {
      parts.wood.push(timber([west, east], [FLOOR - 0.16, FLOOR], [z, z + 0.47], 0x9a8b74, rng, 'up', 'down', 'left', 'right'));
    }
    for (const x of spread(west + 0.2, east - 0.2, 9)) {
      parts.wood.push(timber([x - 0.08, x + 0.08], [FLOOR - 0.85, FLOOR - 0.16], [north, south], TIMBER, rng, 'left', 'right', 'down'));
    }
  } else {
    parts.wood.push(timber([west, east], [FLOOR - 0.2, FLOOR], [north, south], 0x8f806a, rng, 'up', 'down'));
  }
  const rim = [FLOOR - 0.88, FLOOR + 0.03] as const;
  parts.trim.push(
    block(west - 0.12, east + 0.12, ...rim, north - 0.12, north, WHITE),
    block(west - 0.12, east + 0.12, ...rim, south, south + 0.12, WHITE),
    block(west - 0.12, west, ...rim, north, south, WHITE),
    block(east, east + 0.12, ...rim, north, south, WHITE),
  );
  const [w, e, n, s] = [west + 0.15, east - 0.15, north + 0.15, south - 0.15];
  railing(parts, [w, FLOOR, CAB.south + 0.2], [w, FLOOR, s], detail);
  railing(parts, [w, FLOOR, s], [e, FLOOR, s], detail);
  railing(parts, [e, FLOOR, s], [e, FLOOR, RAMP.south + 0.1], detail);
  railing(parts, [e, FLOOR, n], [CAB.east + 0.25, FLOOR, n], detail);
}

/** 小屋的一面牆，朝 +Z、中心在 x = 0：外面是雨淋板，窗洞看得到牆的厚度，裡面是淺色的木板；窗套與轉角是白的。 */
function cabWall(side: YardParts, half: number, openings: readonly Opening[], detail: VehicleDetail, rng: Rng): void {
  const mirrored = openings.map(([a, b, c, d]): Opening => [-b, -a, c, d]);
  side.trim.push(
    siding([FLOOR, ROOF], () => [-half, half], BLUE, openings, detail, rng, []),
    wall([-half, half, FLOOR, ROOF], -0.02, shade(BLUE, 0.5), openings, 0.05),
    ...[-half - 0.08, half - 0.3].map((x) => block(x, x + 0.38, FLOOR, ROOF, -0.05, 0.12, WHITE)),
    ...openings.flatMap(([a, b, c, d]) => [
      slab(a - 0.3, a, c - 0.3, d + 0.3, 0, 0.15, WHITE),
      slab(b, b + 0.3, c - 0.3, d + 0.3, 0, 0.15, WHITE),
      slab(a - 0.3, b + 0.3, d, d + 0.32, 0, 0.17, WHITE),
      ...(c > FLOOR + 0.5 ? [slab(a - 0.38, b + 0.38, c - 0.24, c, 0, 0.3, WHITE)] : []),
    ]),
  );
  side.matte.push(wall([-half, half, FLOOR, ROOF], CAB.thick, INSIDE, mirrored, CAB.thick - 0.03).rotateY(Math.PI));
}

/** 往上撐開的窗板：鉸鏈在窗頂，兩根撐桿頂著；打開時是一片小雨棚，窗洞在它的影子裡。 */
function shutter(side: YardParts, [a, b, c, d]: Opening, open: number, detail: VehicleDetail): void {
  const long = d - c + 0.35;
  const swing = (piece: BufferGeometry): BufferGeometry => piece.rotateX(-open).translate(0, d + 0.22, 0.2);
  side.trim.push(
    swing(block(a - 0.25, b + 0.25, -long, 0, -0.05, 0.05, BLUE)),
    swing(block(a - 0.25, b + 0.25, -long - 0.02, -long + 0.28, 0.05, 0.1, WHITE)),
    swing(block(a - 0.25, a + 0.03, -long, 0, 0.05, 0.1, WHITE)),
    swing(block(b - 0.03, b + 0.25, -long, 0, 0.05, 0.1, WHITE)),
  );
  if (detail === 'high') {
    for (const x of [a - 0.12, b + 0.12]) {
      side.metal.push(only(bar([x, c + 0.1, 0.2], [x, d + 0.22 - Math.cos(open) * long * 0.86, 0.2 + Math.sin(open) * long * 0.86], 0.07, 0x8c918f), 'left', 'right', 'up', 'down'));
    }
  }
}

function cab(parts: BeachParts, detail: VehicleDetail, rng: Rng): void {
  const [middleX, middleZ] = [(CAB.west + CAB.east) / 2, (CAB.north + CAB.south) / 2];
  const [halfX, halfZ] = [(CAB.east - CAB.west) / 2, (CAB.south - CAB.north) / 2];
  const [sill, head] = [FLOOR + 3.1, FLOOR + 6.2];
  mount(parts, Math.PI, middleX, CAB.north, (side) => {
    const hole: Opening = [-2.1, 2.1, sill + 0.35, head];
    cabWall(side, halfX, [hole], detail, rng);
    shutter(side, hole, 1.15, detail);
    side.trim.push(slab(-3.85, 3.85, FLOOR + 0.92, FLOOR + 2.72, 0.07, 0.17, 0xe4dcc8), slab(-3.95, 3.95, FLOOR + 0.82, FLOOR + 0.94, 0.07, 0.21, shade(BLUE, 0.6)), slab(-3.95, 3.95, FLOOR + 2.7, FLOOR + 2.82, 0.07, 0.21, shade(BLUE, 0.6)));
    side.letters.push(lettering(signText('open_lot', 'LIFEGUARD'), { x: 0, y: FLOOR + 1.27, z: 0.17, height: 1.1, depth: 0.05, color: 0xa3291c }, detail));
    side.stains.push(stain(0, 7.4, FLOOR + 0.8, 5, 0.7, 0.09, 611));
  });
  mount(parts, 0, middleX, CAB.south, (side) => {
    const hole: Opening = [-3.7, 3.7, sill, head];
    cabWall(side, halfX, [hole], detail, rng);
    shutter(side, hole, 1.35, detail);
  });
  mount(parts, -Math.PI / 2, CAB.west, middleZ, (side) => {
    const hole: Opening = [-0.6, 3.5, sill, head];
    cabWall(side, halfZ, [hole], detail, rng);
    shutter(side, hole, 1.25, detail);
    side.trim.push(flatNumber(NUMBER, -2.5, FLOOR + 4.7, 0.1, 2.1, WHITE));
    side.stains.push(stain(-2.4, 2, FLOOR + 3.4, 3, 1.8, 0.09, 613));
  });
  mount(parts, Math.PI / 2, CAB.east, middleZ, (side) => {
    // 本地 x 往北：門在靠斜板的那一頭。
    const [door, view]: readonly [Opening, Opening] = [[0.9, 3.9, FLOOR, FLOOR + 6.6], [-3.6, -0.4, sill, head]];
    cabWall(side, halfZ, [door, view], detail, rng);
    shutter(side, view, 1.25, detail);
    // 門往外開著，靠在牆上。
    side.trim.push(block(0.6, 0.76, FLOOR + 0.1, FLOOR + 6.5, 0.16, 3, 0xd8d4c6), block(0.52, 0.6, FLOOR + 3.1, FLOOR + 3.35, 2.6, 2.9, 0x6f7475));
  });
  // 屋裡：靠海的那一面一張長桌，一張高腳凳，一個櫃子。
  parts.matte.push(
    block(CAB.west + 0.5, CAB.east - 0.5, FLOOR + 2.7, FLOOR + 2.85, CAB.south - 2, CAB.south - 0.4, 0x9c7a52),
    block(CAB.west + 0.5, CAB.west + 2.4, FLOOR, FLOOR + 2.7, CAB.south - 1.9, CAB.south - 0.4, 0x6d7f86),
    cylinder(0.62, 0.62, 0.16, 0.6, FLOOR + 2.1, 0.7, 0x2f3437, 10),
    cylinder(0.1, 0.42, 2.1, 0.6, FLOOR, 0.7, 0x555a5c, 7),
  );
}

/** 平屋頂：白的封板、淺灰的防水布，靠海的那一邊多伸出一截遮太陽；上面有編號、太陽能板、天線與喇叭。 */
function roof(parts: BeachParts, detail: VehicleDetail): void {
  const [west, east, north, south] = [CAB.west - 1.1, CAB.east + 1.1, CAB.north - 1.2, CAB.south + 3];
  parts.trim.push(only(block(west, east, ROOF, ROOF + 0.6, north, south, WHITE), 'front', 'back', 'left', 'right', 'down'), block(west - 0.08, east + 0.08, ROOF + 0.5, ROOF + 0.66, north - 0.08, south + 0.08, 0xc8cbc6));
  parts.matte.push(only(block(west + 0.15, east - 0.15, ROOF + 0.6, ROOF + 0.7, north + 0.15, south - 0.15, 0xb4b5ad), 'up'));
  parts.trim.push(flatNumber(NUMBER, 0, 0, 0, 3.4, 0x2c5b75).rotateX(-Math.PI / 2).rotateY(Math.PI).translate(-0.4, ROOF + 0.73, -2.2));
  const solar = block(-1.7, 1.7, 0, 0.12, -1.1, 1.1, 0x1b2a3d).rotateX(0.42).translate(1.9, ROOF + 1.35, 4.4);
  parts.enamel.push(solar);
  parts.trim.push(bar([0.6, ROOF + 0.65, 3.5], [0.6, ROOF + 1.7, 3.5], 0.1, 0x8d9290), bar([3.2, ROOF + 0.65, 3.5], [3.2, ROOF + 1.7, 3.5], 0.1, 0x8d9290));
  // 旗桿釘在東北角，海風把旗往陸地吹。黃旗：浪普通，小心。
  const [px, pz] = [CAB.east + 0.35, CAB.north - 0.1];
  parts.trim.push(tube(0.05, 0.09, 13.6, px, FLOOR + 3, pz, 0xd6d4ca, detail === 'high' ? 7 : 4));
  const [long, tall] = [4.3, 2.8];
  const columns = detail === 'high' ? 10 : 4;
  const wave = (u: number, v: number): Vector3 => new Vector3(px + 0.1 + long * u * 0.93, FLOOR + 16.4 - tall * v - 0.75 * u * u, pz - long * 0.22 * u + 0.36 * Math.sin(u * 7.4 + v * 1.1) * u);
  parts.matte.push(sheet(spread(0, 1, 3).map((v) => spread(0, 1, columns).map((u) => wave(u, v))), 0xe2b02a, 0.94));
  if (detail === 'high') {
    parts.trim.push(
      rail([-4.3, ROOF + 0.6, 1.4], [-4.3, ROOF + 6.4, 1.4], detail),
      // 牆上往沙灘喊話的喇叭。
      cylinder(0.12, 0.5, 0.75, 0, 0, 0, 0xc9c7ba, 10).rotateX(-1.25).translate(-3.6, ROOF + 1.05, 6.6),
    );
    parts.metal.push(tube(0.28, 0.28, 0.8, -3, ROOF + 0.6, -2.8, 0x9da19c, 9), disc(0.28, -3, ROOF + 1.4, -2.8, 0x5d605d, 9));
  }
}

/** 斜板：兩根斜樑、一片片橫的木板與止滑條，兩邊的扶手；中間一個小腳架。 */
function ramp(parts: BeachParts, detail: VehicleDetail, rng: Rng): void {
  const { north, south, run } = RAMP;
  const drop = FLOOR + 0.35;
  const [long, tilt] = [Math.hypot(run, drop), Math.atan2(drop, run)];
  const lay = (piece: BufferGeometry): BufferGeometry => piece.rotateZ(-tilt).translate(DECK.east + 0.1, FLOOR, 0);
  const planks = detail === 'high' ? 28 : 1;
  for (let plank = 0; plank < planks; plank += 1) {
    const [from, to] = [(long * plank) / planks, (long * (plank + 1)) / planks - 0.03];
    parts.wood.push(lay(timber([from, to], [-0.16, 0], [north, south], 0x9a8b74, rng, 'up', 'down', 'front', 'back')));
    if (detail === 'high' && plank % 2 === 1) {
      parts.wood.push(lay(timber([from + 0.1, from + 0.26], [0, 0.07], [north + 0.3, south - 0.3], 0x7d6c56, rng, 'up', 'left', 'right')));
    }
  }
  for (const z of [north + 0.1, south - 0.1]) {
    parts.wood.push(lay(timber([0, long], [-0.95, -0.16], [z - 0.09, z + 0.09], TIMBER, rng)));
  }
  const at = (t: number, up: number, z: number): Point => [DECK.east + 0.1 + run * t, FLOOR - drop * t + up, z];
  for (const z of [north + 0.05, south - 0.05]) {
    railing(parts, at(0, 0, z), at(0.93, 0, z), detail, [1.5, 3]);
    parts.wood.push(grain(only(bar([DECK.east + run * 0.52, -0.8, z], at(0.52, -0.5, z), 0.34, TIMBER), 'left', 'right', 'up', 'down'), Math.PI / 2, rng));
  }
}

/** 救生板掛在平台底下，兩個紅色的浮筒掛在欄杆上，牆上一個救生圈。 */
function rescueGear(parts: BeachParts, detail: VehicleDetail): void {
  const paint = { base: 0xe0ad1f, line: [0xb3261b, 0.24], band: [0xe2dccd, 0.12, 0.2] } as const;
  // 板面朝北立著：看得到顏色。
  parts.enamel.push(boardShape(10.6, 1.95, 0.36, paint, detail).rotateX(-Math.PI / 2).translate(-0.1, FLOOR - 2.15, DECK.north - 0.28));
  parts.metal.push(...[-3.2, 3].map((x) => block(x - 0.06, x + 0.06, FLOOR - 3.25, FLOOR - 0.85, DECK.north - 0.02, DECK.north + 0.08, 0x9a9f9d)), ...[-3.2, 3].map((x) => block(x - 0.07, x + 0.07, FLOOR - 3.3, FLOOR - 3.16, DECK.north - 0.62, DECK.north + 0.06, 0x9a9f9d)));
  const sides = detail === 'high' ? 10 : 5;
  for (const [x, z, turn] of [[DECK.east - 0.02, 2.6, 0.1], [DECK.east - 0.02, 5.6, -0.15]] as const) {
    const can = [tube(0.36, 0.36, 1.7, 0, -0.85, 0, 0xc2361f, sides), tube(0.12, 0.36, 0.5, 0, 0.85, 0, 0xc2361f, sides), tube(0.36, 0.12, 0.5, 0, -1.35, 0, 0xc2361f, sides)];
    parts.enamel.push(...can.map((piece) => piece.rotateX(Math.PI / 2 + turn).translate(x + 0.36, FLOOR + 2.4, z)));
  }
  if (detail === 'high') {
    const around = Array.from({ length: 16 }, (_, index) => (index / 16) * Math.PI * 2);
    parts.enamel.push(pipe(around.map((angle): Point => [CAB.east + 0.42, FLOOR + 5 + 1.05 * Math.sin(angle), CAB.south - 0.6 - 1.05 * (1 - Math.cos(angle))]), 0.2, 0xd9541f, 7, 'joined'));
  }
}
