// 休息站東邊的工廠夜景：水泥圓庫、煉油廠的蒸餾塔與管架（每一層平台都有燈）、油槽區、球形瓦斯槽、
// 發電廠三支紅白相間的煙囪（紅燈一直亮著）。單位是公尺。
import { SphereGeometry } from 'three';
import { HARBOUR, harboured, ROOMS, type Uplight } from '../materials/harbourNight';
import { few } from './airfieldKit';
import { tinted } from './lotProps';
import { cylinder, type Point } from './partShapes';
import { beam, crate, lamp, pool, RED, ribbon, SODIUM, step, times, toward, WARM, WHITE, type Skyline, type Spot } from './restSkylineKit';

type Span = readonly [number, number];
/** 直立的圓筒：圓心、半徑（底、頂）、從多高到多高。 */
function drum({ solid }: Skyline, [x, z]: Spot, [low, high]: Span, [bottom, top]: Span, color: number, uplight: Uplight, sides: number, seams = 0): void {
  solid.push(harboured(cylinder(high, low, top - bottom, x, bottom, z, color, sides), HARBOUR.paint, uplight, seams));
}

/** 煙囪：上半截漆成紅白相間（航空障礙），最上面與中間各一圈紅燈。 */
function chimney(city: Skyline, at: Spot, high: number): void {
  const radius = (y: number): number => 4.2 - (1.6 * y) / high;
  const band = high / 12;
  const edges = [0, high - 7 * band, ...Array.from({ length: 7 }, (_, index) => high - (6 - index) * band)];
  for (const [index, top] of edges.slice(1).entries()) {
    const bottom = edges[index] ?? 0;
    const color = index === 0 ? 0xb9bcbc : index % 2 === 1 ? 0xb03020 : 0xd8d8d4;
    drum(city, at, [radius(bottom), radius(top)], [bottom, top], color, index === 0 ? [0.42, 0.38, 0.3, 26] : [0.13, 0.12, 0.115, 1e5], few(city.detail, 8, 14));
  }
  for (const y of [high + 0.6, high * 0.56]) {
    for (const turn of [0, 120, 240]) {
      const [x, z] = step(at, turn, radius(y) + 0.5);
      lamp(city, [x, y, z], 0.9, RED);
    }
  }
}

/** 蒸餾塔：一支圓筒，旁邊貼著爬梯，每隔幾公尺一層平台、一盞燈。 */
function column(city: Skyline, at: Spot, radius: number, high: number, seed: number): void {
  const [x, z] = at;
  drum(city, at, [radius, radius], [0, high], 0xaeb2b2, [0.62, 0.5, 0.34, 40], few(city.detail, 7, 12));
  const levels = Math.floor(high / 6.5);
  for (let level = 1; level <= levels; level += 1) {
    const y = level * 6.5 - 1;
    const side = (level + seed) % 2 === 0 ? 1 : -1;
    const [lampX, lampZ] = step(at, 140 + side * 75, radius + 1.1);
    if (city.detail === 'high') {
      drum(city, at, [radius + 1, radius + 1], [y - 1.6, y - 1.3], 0x6a6e70, [0.7, 0.56, 0.36, 1e5], 8);
    }
    lamp(city, [lampX, y, lampZ], 0.5, times((level + seed) % 3 === 0 ? WHITE : SODIUM, 2));
  }
  lamp(city, [x, high + 1, z], 0.6, high > 45 ? RED : times(WHITE, 1.6));
}

/** 蒸餾塔：沿著廠區多遠、偏哪一邊、半徑、多高。 */
const COLUMNS = [[-34, 4, 2.2, 47], [-25, -8, 1.5, 31], [-15, 6, 2.8, 58], [-5, -4, 1.7, 38], [6, 8, 2.1, 44], [15, -6, 1.4, 27], [27, 3, 2.5, 35]] as const;

function refinery(city: Skyline): void {
  const { solid, detail } = city;
  const middle = toward(57, 318);
  const at = (ahead: number, side: number): Spot => step(middle, 147, ahead, side);
  for (const [index, [ahead, side, radius, high]] of COLUMNS.entries()) {
    column(city, at(ahead, side), radius, high, index);
  }
  // 管架：兩層，一排燈。
  for (const y of [6, 10]) {
    const [[x0, z0], [x1, z1]] = [at(-52, 16), at(48, 16)];
    solid.push(beam([x0, y, z0], [x1, y, z1], 1.5, 0x8d8f8c, [0.5, 0.4, 0.26, 1e5]));
  }
  for (let ahead = -50; ahead <= 46; ahead += few(detail, 16, 8)) {
    const [x, z] = at(ahead, 17);
    solid.push(ribbon([x, 0, z], [x, 10, z], 0.6, 0x8d8f8c, [0.5, 0.4, 0.26, 1e5]));
    lamp(city, [x, 12, z], 0.45, times(SODIUM, 2));
  }
  // 加熱爐與廠房。
  for (const [ahead, side, size, high] of [[38, -4, [16, 12], 17], [-46, -6, [14, 12], 13], [4, 24, [30, 12], 9]] as const) {
    for (const piece of crate(at(ahead, side), 147, size, [0, high], 0x8a8a84)) {
      solid.push(harboured(piece, HARBOUR.paint, [0.7, 0.54, 0.32, 14]));
    }
  }
  drum(city, at(38, -4), [1.3, 1.1], [17, 40], 0x9a9c9a, [0.3, 0.26, 0.2, 90], 8);
  // 廢氣燃燒塔：頂上一點火。
  const [flareX, flareZ] = at(-62, 0);
  solid.push(ribbon([flareX, 0, flareZ], [flareX, 62, flareZ], 1.1, 0x9a9c9a, [0.4, 0.32, 0.2, 40]));
  lamp(city, [flareX, 64.5, flareZ], 2.4, [3.4, 1.5, 0.35]);
  lamp(city, [flareX, 40, flareZ], 0.7, RED);
  for (const ahead of [-36, 0, 34]) {
    pool(city, at(ahead, 22), 34, [0.24, 0.15, 0.06]);
  }
}

/** 油槽：圓筒、淺淺的錐形頂，沿著側面繞上去的樓梯有幾盞燈。 */
function tank(city: Skyline, at: Spot, radius: number, high: number, color: number): void {
  const { detail } = city;
  drum(city, at, [radius, radius], [0, high], color, [0.52, 0.47, 0.36, 11], few(detail, 14, 28), 2.4);
  // 上緣一圈抗風樑。
  drum(city, at, [radius + 0.5, radius + 0.5], [high - 1.3, high - 1], color, [0.3, 0.27, 0.2, 1e5], few(detail, 14, 28));
  const stairs: Point[] = Array.from({ length: 6 }, (_, index) => {
    const bearing = (Math.atan2(-at[0], at[1]) * 180) / Math.PI - 62 + index * 22;
    const [x, z] = step(at, bearing, radius + 0.6);
    return [x, 1 + ((high - 0.6) * index) / 5, z];
  });
  for (const [index, from] of stairs.slice(0, -1).entries()) {
    const to = stairs[index + 1] ?? from;
    city.solid.push(ribbon(from, to, 0.7, 0x8e9294, [0.55, 0.5, 0.4, 1e5]));
  }
  for (const spot of [stairs[1], stairs[3], stairs[5]]) {
    if (spot !== undefined) {
      lamp(city, [spot[0], spot[1] + 2.2, spot[2]], 0.4, times(WARM, 1.8));
    }
  }
}

/** 球形瓦斯槽：一圈斜撐的腳。 */
function sphere(city: Skyline, [x, z]: Spot, radius: number): void {
  const { solid, detail } = city;
  const middle = radius + 3.4;
  solid.push(harboured(tinted(new SphereGeometry(radius, few(detail, 12, 20), few(detail, 8, 14)).translate(x, middle, z), 0xcfd4cc), HARBOUR.paint, [0.72, 0.68, 0.56, 13]));
  for (let leg = 0; leg < 10; leg += 1) {
    const [footX, footZ] = step([x, z], leg * 36, radius * 0.98);
    solid.push(ribbon([footX, 0, footZ], [footX, middle, footZ], 0.6, 0xaab0ac, [0.5, 0.47, 0.38, 20]));
  }
  lamp(city, [x, middle + radius + 1.4, z], 0.5, times(WHITE, 1.8));
}

export function works(city: Skyline): void {
  const { solid, detail } = city;
  // 水泥圓庫：一排緊挨著，頂上一道輸送帶的長屋，斜的輸送帶通到地面。大橋的引橋就伸到它後面。
  const silos = toward(45.6, 330);
  const silo = (ahead: number): Spot => step(silos, 130, ahead);
  for (let index = 0; index < 4; index += 1) {
    drum(city, silo((index - 1.5) * 12.6), [6.2, 6.2], [0, 30], 0x9c9c94, [0.46, 0.38, 0.26, 15], few(detail, 9, 14));
  }
  for (const piece of crate(silos, 130, [52, 7], [30, 35], 0x7a7e7e)) {
    solid.push(harboured(piece, HARBOUR.paint, [0.12, 0.11, 0.09, 1e5]));
  }
  for (const piece of crate(silo(21), 130, [9, 9], [30, 42], 0x7a7e7e)) {
    solid.push(harboured(piece, HARBOUR.paint, [0.12, 0.11, 0.09, 1e5]));
  }
  const [[topX, topZ], [footX, footZ]] = [silo(25), silo(78)];
  solid.push(beam([topX, 38, topZ], [footX, 5, footZ], 2.6, 0x7a7e7e, [0.16, 0.13, 0.09, 1e5]));
  for (const ahead of [-23, -8, 8]) {
    const [x, z] = step(silo(ahead), 220, 4.4);
    lamp(city, [x, 32.4, z], 0.45, times(WARM, 2));
  }
  const [redX, redZ] = silo(21);
  lamp(city, [redX, 43, redZ], 0.6, RED);

  refinery(city);

  // 油槽區。
  for (const [bearing, far, radius, high, color] of [
    [67, 232, 15, 14, 0xc8ccc4], [75.5, 250, 17, 15, 0xb9c6b6], [84, 226, 13, 13, 0xd0d0c8], [71, 292, 18, 16, 0xc8ccc4], [80, 300, 18, 16, 0xbfc6c0],
  ] as const) {
    tank(city, toward(bearing, far), radius, high, color);
  }
  sphere(city, toward(91.5, 236), 8.6);
  sphere(city, toward(96.8, 250), 8.6);
  for (const [bearing, far] of [[71, 214], [80, 212], [88, 216], [94, 222]] as const) {
    const [x, z] = toward(bearing, far);
    solid.push(ribbon([x, 0, z], [x, 16, z], 0.5, 0x9a9ea2, [0.4, 0.34, 0.24, 1e5]));
    lamp(city, [x, 16.4, z], 1.1, times(SODIUM, 2.6));
    pool(city, [x, z], 26, [0.3, 0.17, 0.06], 0.3);
  }

  // 發電廠：三支煙囪與汽機房。
  chimney(city, toward(74, 356), 92);
  chimney(city, toward(78.6, 352), 92);
  chimney(city, toward(85.5, 362), 70);
  for (const piece of crate(toward(79, 372), 169, [88, 34], [0, 33], 0x8c9294)) {
    solid.push(harboured(piece, HARBOUR.rooms, [0.4, 0.37, 0.3, 24], ROOMS.office, 11));
  }
}
