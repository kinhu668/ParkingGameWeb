// PICKLE ROCKET 的店裡：沿著東面玻璃的紅、綠卡座與球形吊燈、棋盤格地板、中間的長櫃台與高腳椅、
// 櫃台上面的菜單燈箱、南邊的用餐區。廚房在 pickleKitchen.ts。
// 整間靠吊燈與燈箱照亮：每個頂點依離燈的遠近算明暗，烘在頂點顏色裡（cinemaLobby.ts 的 lit）。
// 從東面、南面的玻璃往裡看，所以朝西的面不畫。
import { SphereGeometry, Vector3, type BufferGeometry } from 'three';
import { turned, type AlleyParts } from './alleyKit';
import { tinge } from './backyardHouses';
import { dim } from './cinemaKit';
import type { Lamp } from './cinemaLobby';
import { clockHands, dot, glow, glowing, type Rgb } from './interiorKit';
import { tinted } from './lotProps';
import { emptyRoom, furnish, level, sheet, side, slab, spread, type Room } from './nightSouthKit';
import { block, cylinder, only, polygons, shade } from './partShapes';
import { CHROME, INSIDE, MINT, neonPipe, onEastFace, RED, thing } from './pickleKit';
import { dish, posterArt, type Dish } from './pickleFood';
import { kitchen, KITCHEN_LAMPS } from './pickleKitchen';
import { tube, type BuildingOptions } from './storefrontKit';

/** 櫃台：前緣朝東。 */
const COUNTER = { x0: 0.9, x1: 3, south: -16, north: -40.6, top: 3.5 } as const;
/** 卡座：一格多寬、第一張桌子在哪裡、共幾張。 */
const BOOTH = { pitch: 5.7, first: -3.6, count: 7 } as const;

const CREAM_WALL = 0xecdcb4;
const VINYL = [0xb52a1c, 0x5fa98c] as const;

const WARM: Rgb = [1.2, 0.86, 0.5];
const boothsZ = Array.from({ length: BOOTH.count }, (_, index) => BOOTH.first - index * BOOTH.pitch);
/** 球形吊燈：每張卡座上面一盞，高低差一點；櫃台上一排；南邊用餐區三盞。 */
const GLOBES = [
  ...boothsZ.map((z, index) => [14.7, 7.9 + 0.5 * (index % 2), z, 0.5] as const),
  ...spread(COUNTER.south - 1.6, COUNTER.north + 1.6, 4).map((z) => [2.2, 8.6, z, 0.36] as const),
  ...([[-6, -5.2], [-12.4, -8.8], [3.4, -8.4]] as const).map(([x, z]) => [x, 8.1, z, 0.5] as const),
];
const LAMPS: readonly Lamp[] = [
  ...GLOBES.map(([x, y, z, radius]): Lamp => ({ at: [x, y, z], light: dim(WARM, radius > 0.4 ? 0.95 : 0.6), reach: radius > 0.4 ? 5.2 : 4 })),
  // 菜單燈箱照亮櫃台。
  ...[-19, -25, -31, -37].map((z): Lamp => ({ at: [-1.6, 8.2, z], light: [0.62, 0.52, 0.34], reach: 5 })),
  // 天花板四周的霓虹。
  ...[-8, -24, -38].map((z): Lamp => ({ at: [8.4, 10.9, z], light: [0.4, 0.14, 0.1], reach: 7 })),
  ...KITCHEN_LAMPS,
];

function shellOf({ solid, low }: Room): void {
  const { west, east, south, north, back, kitchen: split, ceiling } = INSIDE;
  const cells = (length: number): number => Math.max(1, Math.round(length / (low ? 6.5 : 2.7)));
  solid.push(
    // 南邊的用餐區與櫃台那一區的地板、天花板。
    level(west, east, COUNTER.south, south, 0.02, 0xd9ccb0, cells(35), cells(15)),
    level(back, east, split, COUNTER.south, 0.02, 0xd9ccb0, cells(20), cells(27)),
    level(west, east, COUNTER.south, south, ceiling, 0xd9cfb8, cells(35), cells(15), false),
    level(back, east, split, COUNTER.south, ceiling, 0xd9cfb8, cells(20), cells(27), false),
    // 櫃台後面的牆：下面貼薄荷綠的磚，上面掛菜單；用餐區的北牆與西牆。
    side(back, split, COUNTER.south, 0, 6.7, shade(MINT, 0.86), cells(27), cells(7), 1),
    side(back, split, COUNTER.south, 6.7, ceiling, 0x7c2a1c, cells(27), cells(5), 1),
    sheet(west, back, 0, ceiling, COUNTER.south, CREAM_WALL, cells(14), cells(11)),
    side(west, COUNTER.south, south, 0, ceiling, CREAM_WALL, cells(15), cells(11), 1),
    // 廚房的隔間：朝南的一面，中間一條紅。
    sheet(back, east, 0, 3.4, split, 0xb52a1c, cells(20), cells(3)),
    sheet(back, east, 3.4, ceiling, split, CREAM_WALL, cells(20), cells(8)),
    // 南牆與東牆的內面（從另一面玻璃斜著看得到）。
    side(east, north, south, 0, 2.7, shade(CREAM_WALL, 0.8), cells(55), 1, -1),
  );
  // 棋盤格：深綠的磚鋪在淺色的地上。
  const dark: Vector3[][] = [];
  const tile = low ? 3 : 1.5;
  for (let column = 0; column * tile < east - west - 0.1; column += 1) {
    for (let row = 0; row * tile < south - split - 0.1; row += 1) {
      const [x, z] = [west + column * tile, south - row * tile];
      const hidden = (x < back && z < COUNTER.south) || (x > 12 && z < -0.7 && !low) || (x + tile < COUNTER.x1 && z < COUNTER.south);
      if ((column + row) % 2 === 0 && !hidden) {
        dark.push([new Vector3(x, 0.05, z), new Vector3(Math.min(x + tile, east), 0.05, z), new Vector3(Math.min(x + tile, east), 0.05, z - tile), new Vector3(x, 0.05, z - tile)]);
      }
    }
  }
  solid.push(polygons(dark, 0x2f5a3a));
}

/** 一張桌子與桌上的東西：餐巾盒、番茄醬、芥末、菜單、杯子。 */
function tableTop({ solid, low, rng }: Room, x: number, z: number): void {
  const y = 2.56;
  solid.push(thing(x - 0.2, x + 0.05, y, y + 0.42, z - 0.16, z + 0.16, CHROME));
  if (low) {
    return;
  }
  solid.push(
    cylinder(0.05, 0.08, 0.5, x + 0.3, y, z - 0.08, 0xc02418, 7),
    cylinder(0.05, 0.08, 0.46, x + 0.32, y, z + 0.13, 0xe0a81c, 7),
    thing(x + 0.52, x + 0.56, y, y + 0.72, z - 0.24, z + 0.24, rng() > 0.5 ? 0xe9dfc6 : 0xc8452e),
  );
  if (rng() > 0.35) {
    const [cupX, cupZ] = [x - 1 + 0.5 * rng(), z + 0.7 * (rng() - 0.5)];
    solid.push(turned([[0.1, 0], [0.16, 0.5], [0.17, 0.52], [0, 0.52]], cupX, y, cupZ, rng() > 0.5 ? 0xe8a7b2 : 0xf0ead8, 8), turned([[0.42, 0], [0.46, 0.05], [0, 0.05]], cupX + 0.7, y, cupZ + 0.42, 0xd8452c, 10));
  }
}

/** 沿著玻璃的卡座：兩張椅背之間一張桌子；椅背的頂是一條圓的滾邊。 */
function booths(room: Room): void {
  const { solid, low } = room;
  for (let index = 0; index <= BOOTH.count; index += 1) {
    const z = BOOTH.first + BOOTH.pitch / 2 - index * BOOTH.pitch;
    const color = VINYL[index % 2 === 0 ? 0 : 1];
    const [x0, x1] = [12.3, 17.2];
    // 一格一格的車縫：深淺相間。
    const seams = spread(x0, x1, low ? 1 : 7);
    for (const facing of ['front', 'back'] as const) {
      solid.push(...seams.slice(0, -1).map((left, seam) => only(block(left, seams[seam + 1] ?? left, 1.5, 4.1, z - 0.3, z + 0.3, shade(color, seam % 2 === 0 ? 1.04 : 0.88)), facing)));
    }
    solid.push(
      only(block(x0, x1, 0, 4.1, z - 0.3, z + 0.3, shade(color, 0.9)), 'left', 'right', 'up'),
      (low ? tube : cylinder)(0.33, 0.33, x1 - x0, 0, 0, 0, 0xefe6d0, low ? 6 : 10).rotateZ(-Math.PI / 2).translate(x0, 4.12, z),
      ...([[z + 0.3, z + 1.65], [z - 1.65, z - 0.3]] as const).filter((_, half) => !(index === 0 && half === 0) && !(index === BOOTH.count && half === 1)).flatMap(([from, to]) => [
        thing(x0 + 0.1, x1, 1, 1.56, from, to, color),
        only(block(x0 + 0.2, x1, 0, 1, from, to, 0x3b3f3e), 'left', 'front', 'back'),
      ]),
    );
  }
  for (const z of boothsZ) {
    solid.push(
      only(block(12.5, 17.2, 2.4, 2.54, z - 1.2, z + 1.2, 0xe5d3a8), 'up', 'down'),
      only(block(12.5, 17.2, 2.36, 2.56, z - 1.22, z + 1.22, CHROME), 'left', 'front', 'back'),
      tube(0.12, 0.12, 2.36, 13.4, 0, z, CHROME, low ? 5 : 8),
    );
    tableTop(room, 16.2, z);
  }
}

/** 球形吊燈：毛玻璃的球、細桿；球的下緣亮一點。 */
function globes(room: Room): void {
  const { solid, low, power, lights } = room;
  for (const [x, y, z, radius] of GLOBES) {
    solid.push(tube(0.03, 0.03, INSIDE.ceiling - y - radius, x, y + radius * 0.9, z, 0x8d7440, low ? 3 : 5));
    if (!low) {
      solid.push(cylinder(radius * 0.36, radius * 0.4, 0.14, x, y + radius * 0.88, z, 0xb08d45, 9));
    }
    // 毛玻璃：中間透亮，邊緣（法線朝旁邊的地方）暗一點，看得出是球。
    const ball = glowing(tinted(new SphereGeometry(radius, low ? 6 : 12, low ? 4 : 8), 0xffffff), dim([1.75, 1.3, 0.74], power));
    lights.push(tinge(ball, (_x, up) => 0.78 - (0.3 * up) / radius).translate(x, y, z));
  }
}

/** 高腳椅：一根鍍鉻的柱子、圓座墊。 */
const stool = (x: number, z: number, color: number, low: boolean): BufferGeometry[] => [
  turned(low ? [[0.5, 0], [0.09, 0.14], [0.09, 2.2]] : [[0.5, 0], [0.42, 0.08], [0.09, 0.14], [0.09, 2.2]], x, 0.02, z, CHROME, low ? 5 : 9),
  turned(low ? [[0.56, 2.2], [0.56, 2.5], [0, 2.56]] : [[0.5, 2.2], [0.58, 2.32], [0.56, 2.5], [0, 2.56]], x, 0, z, color, low ? 6 : 12),
];

/** 長櫃台：一格一格的不鏽鋼面板、紅色的檯緣；檯面上是收銀機、派櫃、吸管筒。 */
function counter(room: Room): void {
  const { solid, low, rng } = room;
  const { x0, x1, south, north, top } = COUNTER;
  const bays = spread(-south, -north, low ? 6 : 14);
  solid.push(
    ...onEastFace(x1, bays.slice(0, -1).map((from, index) => sheet(from + 0.05, (bays[index + 1] ?? from) - 0.05, 0.4, top - 0.42, 0.02, index % 2 === 0 ? 0x9fc9b4 : 0xd8d2bf, 1, low ? 1 : 2))),
    only(block(x0, x1, 0, top - 0.3, north, south, 0x6d706c), 'right', 'front', 'back'),
    only(block(x0 - 0.1, x1 + 0.7, top - 0.22, top, north - 0.15, south + 0.15, 0xe6dcc0), 'up'),
    only(block(x0 - 0.1, x1 + 0.72, top - 0.32, top - 0.02, north - 0.17, south + 0.17, RED), 'right', 'front', 'back'),
  );
  for (const [index, z] of spread(south - 1.1, north + 1.1, low ? 7 : 9).entries()) {
    solid.push(...stool(4.75, z, index % 3 === 1 ? VINYL[1] : VINYL[0], low));
  }
  // 收銀機兩台：斜的鍵盤與金色的抽屜。
  for (const z of [south - 5.2, north + 5]) {
    solid.push(thing(x0 + 0.5, x0 + 1.6, top, top + 0.62, z - 0.7, z + 0.7, 0xb8bdb8), thing(x0 + 0.5, x0 + 1.05, top + 0.62, top + 1.35, z - 0.62, z + 0.62, 0xc9cfc8), thing(x0 + 0.6, x0 + 0.9, top + 1.35, top + 1.7, z - 0.4, z + 0.4, 0x39413d));
  }
  // 玻璃罩裡的派與蛋糕：三層的盤子。
  for (const [shelf, tone] of [0xc98a45, 0xe2b8a0, 0x8d5a30].entries()) {
    const y = top + 0.15 + shelf * 0.62;
    solid.push(turned([[0.66, 0], [0.66, 0.04], [0, 0.04]], x0 + 1.1, y, -28, CHROME, low ? 6 : 12), turned([[0.5, 0.05], [0.46, 0.26], [0, 0.3]], x0 + 1.1, y, -28, tone, low ? 6 : 12));
  }
  for (const z of low ? [] : [-18.2, -24.4, -30.6, -33.2, -38.4]) {
    solid.push(thing(2.3, 2.6, top, top + 0.5, z - 0.2, z + 0.2, CHROME), cylinder(0.12, 0.12, 0.62, 2.45, top, z + 0.6, rng() > 0.5 ? RED : 0xe8e0c8, 7));
  }
}

/** 櫃台後面的工作檯與機器：奶昔攪拌機、咖啡壺、果汁機、汽水機，上面一層一層的杯子。 */
function backBar(room: Room): void {
  const { solid, low, power, lights } = room;
  const x = INSIDE.back;
  const [south, north] = [COUNTER.south - 0.6, INSIDE.kitchen];
  solid.push(only(block(x, x + 1.9, 0, 3.1, north, south, 0x8f9593), 'right', 'up'), only(block(x, x + 1.95, 3, 3.14, north, south, 0xc6cbc9), 'right', 'up'));
  for (const z of [-18, -19.1, -20.2]) {
    solid.push(thing(x + 0.5, x + 0.8, 3.14, 4.7, z - 0.18, z + 0.18, MINT), thing(x + 0.5, x + 1.3, 4.4, 4.85, z - 0.24, z + 0.24, shade(MINT, 0.9)), cylinder(0.17, 0.13, 0.62, x + 1.1, 3.4, z, CHROME, low ? 5 : 8));
  }
  for (const [z, radius, high] of [[-22.4, 0.44, 1.5], [-23.5, 0.44, 1.5], [-35.4, 0.36, 1.2]] as const) {
    solid.push(turned([[radius, 0], [radius, high], [radius * 0.7, high + 0.16], [0.08, high + 0.22]], x + 0.9, 3.14, z, 0xb9bebc, low ? 6 : 12), thing(x + 0.9 + radius, x + 1.1 + radius, 3.4, 3.6, z - 0.08, z + 0.08, 0x2c2c2a));
  }
  // 果汁機：會發亮的橘色、紅色圓缸。
  for (const [z, light] of [[-25.6, [1.5, 0.62, 0.06]], [-26.6, [1.25, 0.12, 0.1]], [-27.6, [0.5, 1.1, 0.2]]] as const) {
    solid.push(thing(x + 0.5, x + 1.4, 3.14, 3.7, z - 0.4, z + 0.4, 0xd9d6ca));
    glow({ lights, power }, cylinder(0.38, 0.38, 1, x + 0.95, 3.7, z, 0xffffff, low ? 6 : 12), light);
  }
  // 汽水機：紅色的箱子、亮著的牌子、一排龍頭。
  solid.push(thing(x + 0.3, x + 1.6, 3.14, 5.9, -32.6, -29.4, 0xb52a1c), thing(x + 1.6, x + 1.72, 3.3, 4.7, -32.4, -29.6, 0x8b908e));
  lights.push(...onEastFace(x + 1.64, [sheet(29.6, 32.4, 4.9, 5.75, 0, 0xffffff)]).map((piece) => tint(piece, dim([1.5, 1.2, 0.75], power))));
  solid.push(...[29.95, 30.65, 31.35, 32.05].map((z) => thing(x + 1.72, x + 1.9, 4.1, 4.55, -z - 0.12, -z + 0.12, 0x26292a)));
  // 層板上的玻璃杯與紙杯。
  for (const y of [5.1, 6]) {
    solid.push(thing(x, x + 0.75, y - 0.06, y, -28.4, -17.4, CHROME));
    for (let z = -17.8; z > -28; z -= low ? 1.6 : 0.55) {
      solid.push(thing(x + 0.25, x + 0.55, y, y + 0.46, z - 0.17, z + 0.17, room.rng() > 0.6 ? 0xd4482f : 0xe6e8e0));
    }
  }
}

const tint = (piece: BufferGeometry, light: Rgb): BufferGeometry => {
  const holder: BufferGeometry[] = [];
  glow({ lights: holder, power: 1 }, piece, light);
  return holder[0] ?? piece;
};

/** 廚房隔間朝用餐區的那一面：兩張框起來的海報，中間一個星芒時鐘。 */
function wallArt({ solid, low }: Room): void {
  const wall = INSIDE.kitchen;
  const [x, y] = [12.3, 8];
  for (const [at, dish, accent] of [[15.4, 'burger', RED], [9.1, 'strawberry', 0x3c7a5c]] as const) {
    solid.push(slab(at - 1.22, at + 1.22, y - 2.7, y + 0.72, wall, wall + 0.06, 0x3a2a1c), ...posterArt(dish, [0xf0e2bd, accent], at, y - 0.99, wall + 0.08, 2.2, 1, low));
  }
  const rays = Array.from({ length: low ? 8 : 12 }, (_, index) => {
    const [angle, reach] = [(index / (low ? 8 : 12)) * Math.PI * 2, index % 2 === 0 ? 1.15 : 0.82];
    return sheet(-0.045, 0.045, 0.3, reach, 0, 0xc79a3e).rotateZ(angle).translate(x, y, wall + 0.05);
  });
  solid.push(...rays, dot(x, y, wall + 0.09, 0.48, 0xc79a3e, low ? 9 : 20), dot(x, y, wall + 0.12, 0.4, 0xf4ead0, low ? 9 : 20), ...clockHands(x, y, wall + 0.15, 0.32, 0x1c1c1c));
}

/** 櫃台上面的菜單燈箱：五塊，每一塊一個標題色帶、兩張照片、幾行字的灰線與價錢。 */
function menuBoards({ lights, low, power }: Room): void {
  const dishes: readonly (readonly [Dish, Dish])[] = [['burger', 'fries'], ['strawberry', 'mint'], ['hotDog', 'soda'], ['burger', 'pickle'], ['vanilla', 'strawberry']];
  const boards = spread(17.2, 41.8, dishes.length);
  const pieces = dishes.flatMap(([first, second], index) => {
    const [x0, x1] = [(boards[index] ?? 0) + 0.12, (boards[index + 1] ?? 0) - 0.12];
    const middle = (x0 + x1) / 2;
    const [y0, y1] = [7.2, 10.3];
    const header: Rgb = index % 2 === 0 ? [1.25, 0.16, 0.08] : [0.16, 0.72, 0.34];
    return [
      tint(sheet(x0, x1, y0, y1, 0, 0xffffff, low ? 1 : 3, low ? 1 : 2), dim([1.18, 0.98, 0.66], power)),
      tint(sheet(x0, x1, y1 - 0.62, y1, 0.02, 0xffffff), dim(header, power)),
      ...dish(first, x0 + 1.05, 8.62, 0.02, 1.5, 1.15 * power, true),
      ...dish(second, x1 - 1.05, 8.62, 0.02, 1.5, 1.15 * power, true),
      ...(low ? [] : [7.42, 7.62].flatMap((y) => [tint(sheet(x0 + 0.3, middle - 0.25, y, y + 0.09, 0.02, 0xffffff), dim([0.2, 0.09, 0.05], power)), tint(sheet(middle + 0.25, x1 - 0.3, y, y + 0.09, 0.02, 0xffffff), dim([0.2, 0.09, 0.05], power))])),
    ];
  });
  lights.push(...onEastFace(INSIDE.back + 0.5, pieces));
  lights.push(...onEastFace(INSIDE.back + 0.44, [tint(sheet(17.1, 41.9, 7.08, 10.42, 0, 0xffffff), [0.05, 0.045, 0.04])]));
}

/** 南邊的用餐區：小圓桌與椅子、西牆的太空壁畫、點唱機。 */
function dining(room: Room, options: BuildingOptions): void {
  const { solid, low, power, lights } = room;
  for (const [x, z, color] of [[-6, -5.2, VINYL[1]], [-12.4, -8.8, VINYL[0]], [3.4, -8.4, VINYL[1]]] as const) {
    solid.push(turned([[1.55, 2.4], [1.6, 2.46], [1.55, 2.54], [0, 2.54]], x, 0, z, 0xe9ddc0, low ? 8 : 18), turned([[0.8, 0], [0.7, 0.1], [0.12, 0.2], [0.12, 2.4]], x, 0.02, z, CHROME, low ? 5 : 9));
    for (const turn of [0.5, 2.6, 4.6]) {
      const [cx, cz] = [x + 2.1 * Math.cos(turn), z + 2.1 * Math.sin(turn)];
      solid.push(
        turned([[0.62, 1.5], [0.64, 1.62], [0, 1.66]], cx, 0, cz, color, low ? 6 : 12),
        turned([[0.5, 0], [0.07, 0.1], [0.07, 1.5]], cx, 0.02, cz, CHROME, low ? 4 : 7),
        only(block(-0.7, 0.7, 1.9, 3.1, -0.06, 0.06, color), 'front', 'back', 'up', 'left', 'right').translate(0, 0, 0.72).rotateY(Math.PI / 2 - turn).translate(cx, 0, cz),
      );
    }
  }
  // 壁畫：深藍的夜空、有環的行星、月亮與星星。
  const { west } = INSIDE;
  const steps = low ? 10 : 26;
  const mural = [sheet(2, 14.6, 2.9, 10.2, 0.03, 0x1d3a63, low ? 2 : 6, low ? 1 : 4), dot(5, 7.6, 0.06, 1.35, 0xe08a35, steps), dot(4.7, 7.9, 0.09, 0.9, 0xf0a850, steps), dot(12.2, 8.9, 0.06, 0.7, 0xf2ead0, steps), dot(9.2, 1.2, 0.05, 3.1, 0x4f9a58, steps, 0.5, 2.1)];
  mural.push(sheet(3, 7, 7.5, 7.7, 0.12, 0xf6d9a0).translate(-5, -7.6, 0).rotateZ(0.32).translate(5, 7.6, 0));
  mural.push(...[[3, 9.4], [7.4, 9.5], [8.2, 6.6], [10.2, 9.7], [11, 6.9], [13.8, 7.2], [6.8, 5.4], [13.4, 5.4]].map(([x = 0, y = 0]) => dot(x, y, 0.06, 0.12, 0xfff3c4, 5)));
  solid.push(...onEastFace(west, mural));
  // 點唱機：圓頂、會發光的彩色管子。
  solid.push(thing(-9.6, -6.8, 0, 4.6, -15.9, -14.2, 0x6b3a1e), sheet(-9.4, -7, 2, 2.9, -14.17, 0xd9d2be));
  lights.push(neonPipe([[-9.4, 0.6, -14.1], [-9.4, 3.7, -14.1], [-9, 4.4, -14.1], [-8.2, 4.7, -14.1], [-7.4, 4.4, -14.1], [-7, 3.7, -14.1], [-7, 0.6, -14.1]], 0.09, 'amber', options), tint(sheet(-9, -7.4, 3.1, 4.2, -14.12, 0xffffff), dim([0.9, 0.35, 0.75], power)));
}

export function interior(parts: AlleyParts, options: BuildingOptions): void {
  const room = emptyRoom(options, 0x1d0c);
  shellOf(room);
  booths(room);
  globes(room);
  counter(room);
  backBar(room);
  menuBoards(room);
  dining(room, options);
  wallArt(room);
  kitchen(room);
  // 天花板四周的兩圈霓虹。
  const { east, south, kitchen: split, ceiling, back } = INSIDE;
  room.lights.push(
    neonPipe([[east - 1.1, ceiling - 0.16, split + 0.4], [east - 1.1, ceiling - 0.16, south - 1], [-14, ceiling - 0.16, south - 1]], 0.05, 'red', options),
    neonPipe([[back + 2.4, ceiling - 0.16, split + 0.4], [back + 2.4, ceiling - 0.16, COUNTER.south + 1.2], [-14, ceiling - 0.16, COUNTER.south + 1.2]], 0.05, 'ice', options),
  );
  furnish(parts, room, LAMPS);
}
