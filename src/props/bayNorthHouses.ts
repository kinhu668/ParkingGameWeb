// 2-3 緩坡北側的八棟彩色排屋（bayHomes.ts），由西往東（下坡）。每一棟的樣式、凸窗、簷口、門口都不同。
// 單位是英尺；座標見 bayHouseKit.ts：x 從這塊地的左邊界算起，y = 0 是這塊地正中間的人行道。
import { entrance, entryHole, frontDoor, garageBay, garageHole, handrail, railing, stepWall, type Entrance, type Garage } from './bayHouseEntry';
import {
  angledBay,
  arc,
  archFill,
  archJambs,
  band,
  bayRoof,
  bayStorey,
  BELT,
  boardWall,
  cornerBoards,
  DEEP,
  eaves,
  extruded,
  facet,
  facets,
  flatRoof,
  gableRoof,
  grid,
  hipRoof,
  loft,
  pediment,
  plasterWall,
  plinth,
  shingleWall,
  shrunk,
  sideWalls,
  solid,
  squareBay,
  stoneWall,
  WHITE,
  windowAt,
  windowWall,
  type House,
  type WindowLook,
} from './bayHouseKit';
import {
  balustrade,
  bargeBoard,
  cellarWindow,
  chimney,
  clayTiles,
  column,
  coneRoof,
  doormat,
  finial,
  fishScales,
  flowerBox,
  hood,
  ironBalcony,
  kneeBrace,
  lantern,
  meters,
  pot,
  quoins,
  roofThings,
  spandrel,
  spout,
  sunburst,
  swag,
  turnedPost,
} from './bayHouseThings';
import { bracket, circle, molding, relief } from './northKit';
import { block, only, prism, shade } from './partShapes';
import { post, slab, spread, type Spot } from './plazaStores';
import { addressPlate, louver, type Opening } from './storefrontKit';

/** 粉紅：1924 年的地中海式。灰泥牆、車庫上面一座方凸窗、一排弧頂的窗、紅瓦的披簷；左邊一道拱門，石階在裡面。 */
export function mediterraneanHouse(house: House): void {
  const { parts, wide, top, foot } = house;
  const [body, wood, cream, tile] = [0xdba9a0, 0x5b3e2d, 0xf0e2cd, 0xb86f4e];
  const look: WindowLook = { casing: cream, sash: wood, width: 0.26, casement: true, lights: [4, 4], arch: 0.8, head: 'plain' };
  const garage: Garage = { x0: 15.8, x1: 24.2, height: 7.2, style: 'carriage', color: 0x7a5238, trim: 0x6a4732 };
  const door = [3.5, 6.9, 2.6, 9.4] as const;
  const entry: Entrance = { x0: 2.4, x1: 8, top: 10.7, floor: 2.6, lip: -1.2, back: -6, lining: cream, stone: tile, doors: [door], arch: 0.9 };
  const bay = squareBay(13.4, 26, 2.6);
  const small = { ...look, arch: 0, lights: [2, 3] } as const;
  const tall: Opening = [3, 7.4, 14.4, 19.8];
  const pair = grid([[3.2, 4.8], [5.8, 7.4]], [[22, 25.2]]);
  plasterWall(house, [0, wide, foot, top - 0.4], body, [tall, ...pair], [entryHole(house, entry), garageHole(house, garage), [13.4, 26, 9, 26]]);
  windowAt(house, tall, { ...look, arch: 1.4 });
  pair.forEach((hole) => windowAt(house, hole, small));
  parts.stucco.push(...archFill(arc(2.4, 8, 7.8, 2.8, 14), 10.7, 0.02, 0.9, body), ...archJambs([2.4, 8], [foot, 7.8], 0.02, 0.9, body));
  plinth(house, 1.9, 0xc99188, [entryHole(house, entry), garageHole(house, garage)]);
  parts.stucco.push(loft([[shrunk(bay, 0.98, 0.1), 7.8], [bay, 9]], shade(body, 0.9)));
  bayStorey(house, { path: bay, wall: [9, 18.4], glass: [11.4, 17], body, look, pitch: 4, corner: 0.3, plaster: true });
  bayStorey(house, { path: bay, wall: [18.4, 27], glass: [20.4, 25.2], body, look: small, pitch: 3, corner: 0.3, plaster: true });
  band(house, bay, BELT, 18, cream);
  // 瓦披簷：牆上一段、凸窗上一段，兩段接在同一條線上。
  clayTiles(house, [0, 13], [0, top - 0.7], [1.9, top - 2.3]);
  clayTiles(house, [12.8, 26.6], [0, top - 0.7], [4.3, top - 3]);
  parts.stucco.push(extruded(12.8, 26.6, [[0, top - 3.2], [0, top - 0.8], [4.3, top - 3.02], [4.3, top - 3.2]], cream), only(block(0, 13, top - 2.8, top - 2.3, 0, 1.9, cream), 'front', 'down'));
  ironBalcony(house, 2.2, 8.2, 14.1, 2, 0x2a2b2c);
  garageBay(house, garage);
  entrance(house, entry);
  frontDoor(house, door, -6, { color: wood, trim: 0x6a4732, glass: 4 });
  lantern(house, 9.6, 6.6, 0.05);
  addressPlate(parts, 2182, 9.6, 5.43, 0.05);
  pot(house, 1.2, 1, 0.75, tile, 0x5a7a42);
  pot(house, 9.8, 1, 0.8, tile, 0x4f7040);
  meters(house, 11.2, 1);
  spout(house, 0.8, top - 2.8, 0xb98a80);
  flatRoof(house, { color: body, top: top - 0.2, tone: 0xb7a893, cap: tile });
  roofThings(house, top - 2.2);
}

/** 藍：1878 年的義大利式。斜角凸窗從地面到簷口、弧頂的高窗，右邊高高的石階；牆角的隅石、簷口正中一塊三角楣。 */
export function italianateHouse(house: House): void {
  const { parts, wide, top, foot, detail } = house;
  const [body, soft, navy, gold, cream] = [0x95a9bf, 0x7b92ae, 0x2f405e, 0xc9a55e, 0xf1ead9];
  const base = 0xb9b6ad;
  const look: WindowLook = { casing: cream, sash: navy, width: 0.36, arch: 0.8 };
  const door = [16.9, 20.3, 6, 13.4] as const;
  const entry: Entrance = { x0: 15.6, x1: 21.6, top: 14.4, floor: 6, lip: -4.4, back: -6.8, lining: cream, stone: 0xbfb8aa, doors: [door], tread: 0.9 };
  const bay = angledBay(2.2, 12.8, 3);
  const face = [[0, 0], ...bay, [wide, 0]] as const;
  const crown = top - 4.2;
  windowWall(house, stoneWall, [0, wide, foot, 5.2], base, [], look, [entryHole(house, entry), [2.2, 12.8, foot, 5.2]]);
  windowWall(house, boardWall, [0, wide, 5.2, crown], body, [[16.8, 20.4, 19.4, 26.2]], { ...look, arch: 1.2 }, [entryHole(house, entry), [2.2, 12.8, 5.2, crown]]);
  parts.stucco.push(loft([[bay, foot], [bay, 5.2]], base));
  facet(house, [4.6, 3], [10.4, 3], (side) => cellarWindow(side, [1.4, 4.4, 1.9, 4], cream));
  bayStorey(house, { path: bay, wall: [5.2, 16.8], glass: [8.2, 14.8], body, inset: soft, look });
  bayStorey(house, { path: bay, wall: [16.8, crown + 0.1], glass: [19.4, 26.2], body, inset: soft, look });
  band(house, face, BELT, 5, cream);
  band(house, face, BELT, 16.6, cream);
  quoins(house, 0, 1, 5.8, crown, cream);
  quoins(house, wide, -1, 5.8, crown, cream);
  eaves(house, { path: face, span: [crown, top], out: 2.3, colors: [cream, soft, navy], pitch: 1.6, width: 0.5, dentils: true });
  parts.trim.push(only(block(14.6, 23.4, top - 0.1, top + 0.5, -0.6, 0.4, cream), 'front', 'back', 'left', 'right'));
  pediment(parts, [14.4, 23.6], top + 0.5, 2, 0.6, 0.3, cream, soft);
  parts.trim.push(relief(circle(0.55, 12), [19, top + 1.25], 0.4, 0.3, gold));
  // 門口：兩旁的扁柱、托座撐著的平楣、上面一排花。
  const treads = entrance(house, entry);
  frontDoor(house, door, -6.8, { color: navy, trim: cream, glass: 2.8, transom: 1.2 });
  for (const x of [15.1, 22.1]) {
    stepWall(house, x - 0.35, x + 0.35, treads, base);
    parts.trim.push(slab(x - 0.45, x + 0.45, 6.2, 14.6, 0, 0.35, cream), bracket(x - 0.3, x + 0.3, 0.3, detail === 'low' ? [[0.1, 12.8], [1.4, 14.6]] : [[0.1, 12.6], [0.3, 12.9], [0.4, 13.6], [1, 14.1], [1.4, 14.6]], navy));
  }
  parts.trim.push(molding([[14.2, 0], [14.2, 1.6], [23, 1.6], [23, 0]], [[-0.2, 14.6], [0, 14.6], [0, 15.3], [0.2, 15.4], [0.5, 15.7], [0.5, 15.9]], cream), only(block(14, 23.2, 14.62, 15.85, 0, 1.8, 0xb7b1a4), 'up', 'down'));
  solid(house, [14, 23.2], 2.1, [14.6, 16.6]);
  flowerBox(house, [15.4, 21.8], 15.85, 0.6, navy, 0xe6dccb);
  addressPlate(parts, 2194, 18.6, 14.68, 1.65);
  meters(house, 13.6, 1);
  spout(house, 24.1, crown, shade(body, 0.9));
  flatRoof(house, { color: body, top: top - 1.4, tone: 0x8b8a86, cap: cream });
  roofThings(house, top - 3.4);
}

/** 黃：1892 年的安妮女王式。整面寬的山牆伸出來，蓋住左邊的斜角凸窗與右邊兩層的門廊；魚鱗瓦、旭日雕板、車出來的細柱。 */
export function queenAnneHouse(house: House): void {
  const { parts, wide, top, foot } = house;
  const [body, deep, olive, rust] = [0xecca90, 0xdcb06c, 0x56653f, 0x9c4d38];
  const look: WindowLook = { casing: WHITE, sash: olive, width: 0.36 };
  const [eave, ridge, out] = [top - 4.4, top + 3.6, 3];
  const slope = (ridge - eave) / (wide / 2);
  const door = [17.2, 21, 3, 10.4] as const;
  const entry: Entrance = { x0: 14.8, x1: 23.4, top: 12, floor: 3, lip: -0.6, back: -3.6, lining: body, stone: 0xbab2a3, doors: [door], tread: 0.95 };
  const bay = angledBay(1.4, 12.4, out);
  windowWall(house, boardWall, [0, wide, foot, eave], body, grid([[15.6, 18.2], [20, 22.6]], [[15.4, 22]]), look, [entryHole(house, entry), [1.4, 12.4, foot, eave]]);
  plinth(house, 1.8, 0xa8a08f, [entryHole(house, entry), [1.4, 12.4, foot, 9]]);
  parts.stone.push(loft([[bay, foot], [bay, 2.6]], 0xa8a08f));
  bayStorey(house, { path: bay, wall: [2.6, 14.2], glass: [5.8, 12.2], body, inset: deep, look });
  bayStorey(house, { path: bay, wall: [16.4, eave], glass: [18, 24.4], body, look });
  facets(house, bay, (side) => fishScales(side, [14.2, 16.5], () => [0, side.wide], 0, [deep, rust]));
  band(house, bay, BELT, 2.4, WHITE);
  band(house, bay, BELT, 13.9, WHITE);
  // 山牆：底面、底邊的線腳、魚鱗瓦、一座小窗、旭日、斜簷板。
  parts.trim.push(only(block(0, wide, eave - 0.05, eave, 0, out, shade(WHITE, 0.95)), 'down'));
  band(house, squareBay(0.42, wide - 0.42, out), BELT, eave - 0.1, WHITE);
  cornerBoards(house, foot, eave, WHITE);
  fishScales(house, [eave + 0.6, ridge], (y) => [(y - eave) / slope, wide - (y - eave) / slope], out, [deep, body]);
  bayStorey(house, { path: [[9.7, out], [9.7, out + 0.5], [15.3, out + 0.5], [15.3, out]], wall: [eave + 1, eave + 5], glass: [eave + 1.6, eave + 4.4], body, look, corner: 0.25, pitch: 2.6 });
  parts.trim.push(slab(9.4, 15.6, eave + 5, eave + 5.3, out, out + 0.8, WHITE));
  sunburst(house, [wide / 2, eave + 5.35], [2.4, 1.7], out + 0.08, [rust, deep]);
  bargeBoard(house, [0, eave + 0.1], [wide / 2, ridge + 0.1], out + 0.75, 0.9, WHITE);
  bargeBoard(house, [wide / 2, ridge + 0.1], [wide, eave + 0.1], out + 0.75, 0.9, WHITE);
  finial(house, wide / 2, ridge - 0.4, out + 0.6, 2.6, olive);
  gableRoof(house, { span: [0, wide], depth: [-DEEP, out + 0.75], eave, ridge, tiles: [0x6a4c40, 0x7e5f50], under: body });
  sideWalls(house, body, eave);
  spandrel(house, 3.8, -1, eave, 3.6, out - 0.02, WHITE);
  spandrel(house, 10, 1, eave, 3.6, out - 0.02, WHITE);
  // 兩層的門廊。
  const treads = entrance(house, entry);
  frontDoor(house, door, -3.6, { color: rust, trim: WHITE, glass: 3, transom: 1.1 });
  for (const [x, side] of [[14.4, 1], [24, -1]] as const) {
    stepWall(house, x - 0.4, x + 0.4, treads, 0xbab2a3);
    parts.stone.push(only(block(x - 0.6, x + 0.6, foot, 3, 1.8, 3, 0xbab2a3), 'front', 'left', 'right', 'up'));
    turnedPost(house, x, 2.4, 3, 12.6, WHITE);
    turnedPost(house, x, 2.4, 13.4, eave, WHITE);
    spandrel(house, x + side * 0.2, side, 12.6, 2, 2.42, WHITE);
    spandrel(house, x + side * 0.2, side, eave - 0.1, 2.2, 2.42, WHITE);
  }
  solid(house, [13.6, 24.8], 2.9, [12.5, eave]);
  parts.trim.push(slab(13.6, 24.8, 12.5, 13.4, 0, 2.9, WHITE));
  for (const y of [13.4, 24.4]) {
    balustrade(house, 14.6, 23.8, y, 2.4, y > 20 ? 1.4 : 2.5, WHITE);
  }
  balustrade(house, 14.6, 23.8, 11.2, 2.4, 1.3, WHITE);
  addressPlate(parts, 2206, 19.2, 12.68, 2.93);
  lantern(house, 22.5, 7.4, -3.55);
  doormat(house, 19.1, 3, -2, 0x5d4c38);
  meters(house, 13, 1);
  spout(house, 0.7, eave - 0.4, shade(body, 0.9));
  chimney(house, 21, -15, eave + 1, 8.5);
}

/** 綠：1887 年的「木條式」。車庫上面是方的凸窗，牆面用直的橫的木條分格，凸窗頂上一座小小的四坡塔頂。 */
export function stickHouse(house: House): void {
  const { parts, wide, top, foot, ground, detail } = house;
  const [body, soft, dark, red] = [0xa2c0a4, 0x86ab8c, 0x35503f, 0x7e3a30];
  const look: WindowLook = { casing: WHITE, sash: red, width: 0.36 };
  const garage: Garage = { x0: 13.8, x1: 22.2, height: 7.2, style: 'carriage', color: 0xe4dac4, trim: WHITE };
  const door = [3.6, 7, 3.6, 10.6] as const;
  const entry: Entrance = { x0: 2.4, x1: 8.2, top: 11.2, floor: 3.6, lip: -0.6, back: -4, lining: body, stone: 0xb9b3a7, doors: [door] };
  const bay = squareBay(12, 22.7, 2.9);
  const face = [[0, 0], ...bay, [wide, 0]] as const;
  const crown = top - 3;
  const above = grid([[2.9, 5], [5.6, 7.7]], [[14.9, 18.8], [22.2, 28]]);
  windowWall(house, boardWall, [0, wide, foot, crown], body, above, look, [entryHole(house, entry), garageHole(house, garage), [12, 22.7, 9.1, crown]]);
  plinth(house, 1.7, 0x8b988a, [entryHole(house, entry), garageHole(house, garage)]);
  // 牆上的木條：窗的兩旁直的、窗台與窗頂橫的。
  parts.trim.push(
    ...[2, 8.2, 11.7].map((x) => post(x, x + 0.34, 11.6, crown, 0.04, 0.17, WHITE)),
    ...[13.6, 21, 29.2].map((y) => slab(0.5, 12.2, y, y + 0.3, 0.04, 0.15, WHITE)),
  );
  cornerBoards(house, foot, crown, WHITE);
  parts.trim.push(loft([[shrunk(bay, 0.94, 0.1), 7.7], [bay, 9.1]], shade(WHITE, 0.9)));
  bayStorey(house, { path: bay, wall: [9.1, 19.5], glass: [12, 18], body, inset: soft, look, corner: 0.6 });
  bayStorey(house, { path: bay, wall: [19.5, crown + 0.1], glass: [22.4, 28.2], body, inset: soft, look, corner: 0.6 });
  band(house, bay, BELT, 9.1, WHITE);
  band(house, face, BELT, 19.3, WHITE);
  eaves(house, { path: face, span: [crown, top], out: 2.1, colors: [WHITE, soft, dark], pitch: 1.9 });
  hipRoof(house, [11.4, 23.7, -8, 4.4], [15.8, 19.3, -3.6, 0], [top, top + 5.4], [0x5c6964, 0x6e7c74], WHITE);
  // 塔頂比平屋頂高的那一截牆。
  parts.trim.push(only(block(11.6, 23.5, top - 1.6, top + 0.02, -7.8, 0, soft), 'left', 'right', 'back'));
  [16, 19.1].forEach((x) => finial(house, x, top + 5.5, -1.8, 2, dark));
  garageBay(house, garage);
  const treads = entrance(house, entry);
  frontDoor(house, door, -4, { color: red, trim: WHITE, glass: 3, transom: 1 });
  const [end = 3] = treads.at(-1) ?? [];
  for (const x of [entry.x0 - 0.2, entry.x1 + 0.2]) {
    railing(parts.metal, [x, 3.6, -0.4], [x, ground(x) + 0.2, end], 2.8, 0.45, 0.06, 0x25292b, detail);
  }
  hood(house, { x0: 1.6, x1: 9, y: 11.8, out: 2.6, rise: 1.7, trim: WHITE, fill: red, tiles: [0x5c6964, 0x6e7c74] });
  lantern(house, 9.3, 7.4, 0.08);
  addressPlate(parts, 2218, 9.3, 6.13, 0.08);
  meters(house, 10.6, 1);
  doormat(house, 5.3, 3.6, -2.6, 0x6d5a42);
  spout(house, wide - 0.9, crown, shade(body, 0.92));
  flatRoof(house, { color: body, top: top - 1.4, tone: 0x8d8a82, cap: WHITE });
  roofThings(house, top - 3.4);
}

/** 淡紫：1905 年前後的愛德華式。圓弧的凸窗從地面一路到簷口，右邊是兩根圓柱的門廊，門廊頂上是陽台。 */
export function bowHouse(house: House): void {
  const { parts, wide, top, foot, detail } = house;
  const [body, soft, dark] = [0xbfb2d6, 0xab9cc9, 0x4c3a68];
  const plain: WindowLook = { casing: WHITE, sash: dark, width: 0.34 };
  const look: WindowLook = { ...plain, lights: [3, 2] };
  const door = [17.4, 20.8, 2.6, 10.8] as const;
  const entry: Entrance = { x0: 15.6, x1: 22.6, top: 11.6, floor: 2.6, lip: -0.4, back: -4.4, lining: WHITE, stone: 0xc2bcb0, doors: [door] };
  const bow = arc(2, 13.4, 0, 3.2, 5);
  const face = [[0, 0], ...bow, [wide, 0]] as const;
  const crown = top - 3.8;
  windowWall(house, boardWall, [0, wide, foot, crown], body, [[16.8, 21.4, 14.4, 22.8]], { ...look, lights: [4, 2] }, [entryHole(house, entry), [2, 13.4, foot, crown]]);
  plinth(house, 1.8, 0xb1a9a0, [entryHole(house, entry), [2, 13.4, foot, 9]]);
  cornerBoards(house, foot, crown, WHITE);
  parts.stone.push(loft([[bow, foot], [bow, 2.8]], 0xb9b2a8));
  bayStorey(house, { path: bow, wall: [2.8, 14.8], glass: [6, 12.6], body, inset: soft, look: plain, pitch: 9 });
  bayStorey(house, { path: bow, wall: [14.8, crown + 0.1], glass: [17.6, 24], body, inset: soft, look, pitch: 9 });
  band(house, bow, BELT, 2.6, WHITE);
  band(house, face, BELT, 14.4, WHITE);
  facets(house, bow, (side) => swag(side, 0.45, side.wide - 0.45, 25.9, 0.5, 0.02, WHITE));
  eaves(house, { path: face, span: [crown, top], out: 1.9, colors: [WHITE, soft, WHITE], pitch: 1.3, width: 0.5, dentils: true });
  const treads = entrance(house, entry);
  frontDoor(house, door, -4.4, { color: 0x6e2f45, trim: WHITE, glass: 2.6, transom: 1.4 });
  // 門廊：兩座石墩、圓柱、簷部與頂上的欄杆。
  for (const x of [entry.x0 - 0.5, entry.x1 + 0.5]) {
    stepWall(house, x - 0.4, x + 0.4, treads, 0xc2bcb0);
    parts.stone.push(only(block(x - 0.75, x + 0.75, foot, 2.6, 0, 2, 0xc2bcb0), 'front', 'left', 'right', 'up'));
    column(house, x, 1.1, 2.6, 11.5, 0.46, WHITE);
    column(house, x, -0.2, 2.6, 11.5, 0.4, WHITE);
  }
  const porch = [[14, 0], [14, 2.2], [24.2, 2.2], [24.2, 0]] as const;
  parts.trim.push(
    molding(porch, [[-0.5, 11.5], [0, 11.5], [0, 12.5], [0.12, 12.6], [0.2, 12.9], [0.6, 13.2], [0.6, 13.4]], WHITE),
    only(block(14.4, 23.8, 11.5, 11.6, 0, 1.8, WHITE), 'down'),
    only(block(13.4, 24.8, 13.3, 13.4, 0, 2.8, 0xb7b1a4), 'up'),
  );
  solid(house, [13.4, 24.8], 2.8, [11.5, 16.1]);
  balustrade(house, 14.4, 23.8, 13.4, 2.1, 2.4, WHITE);
  facets(house, [[14.2, 0], [14.2, 1.9]], (side) => balustrade(side, 0, side.wide, 13.4, 0, 2.4, WHITE));
  facets(house, [[24, 1.9], [24, 0]], (side) => balustrade(side, 0, side.wide, 13.4, 0, 2.4, WHITE));
  parts.trim.push(...[14.2, 24].map((x) => slab(x - 0.36, x + 0.36, 13.4, 16.1, 1.75, 2.45, WHITE)));
  addressPlate(parts, 2236, 19.1, 11.93, 2.22);
  doormat(house, 19.1, 2.6, -2.8, 0x5b4a3c);
  meters(house, 14, 1);
  pot(house, 23.9, 3.1, 0.62, 0xa85f42, 0x4a6a3a);
  spout(house, 0.9, crown, shade(body, 0.92));
  flatRoof(house, { color: body, top: top - 1.4, tone: 0x9a958a, cap: WHITE });
  roofThings(house, top - 3.4);
  if (detail === 'high') {
    parts.trim.push(relief(circle(0.6, 14), [19.1, 24.9], 0.05, 0.3, WHITE));
  }
}

/** 杏色：1908 年的雙併。左右各一座斜角的凸窗，中間是兩扇並排的大門、上面一座欄杆陽台；車庫在右邊的凸窗底下。 */
export function twinHouse(house: House): void {
  const { parts, wide, top, foot } = house;
  const [body, soft, teal, brick] = [0xe8bb92, 0xdaa67a, 0x2f5a5e, 0x8c4a34];
  const ivory = 0xf5ecd9;
  const look: WindowLook = { casing: ivory, sash: teal, width: 0.36 };
  const garage: Garage = { x0: 28.8, x1: 37.2, height: 7.2, style: 'panels', color: 0xede6d8, trim: ivory };
  const doors = [[15.6, 19, 3.6, 11], [21, 24.4, 3.6, 11]] as const;
  const entry: Entrance = { x0: 14.4, x1: 25.6, top: 11.8, floor: 3.6, lip: 0.1, back: -4, lining: ivory, stone: 0xc4bdaf, doors, tread: 0.9 };
  const bays = [angledBay(2, 13.2, 3), angledBay(26.8, 38, 3)];
  const face = [[0, 0], ...(bays[0] ?? []), ...(bays[1] ?? []), [wide, 0]] as const;
  const crown = top - 3.4;
  const middle = grid([[15.4, 18], [22, 24.6]], [[13.4, 19.4], [22.6, 28.2]]);
  windowWall(house, boardWall, [0, wide, foot, crown], body, [...middle, ...grid([[4.4, 6.8], [8.4, 10.8]], [[2.9, 7]])], look, [
    entryHole(house, entry), garageHole(house, garage), [2, 13.2, 9.4, crown], [26.8, 38, 9.4, crown],
  ]);
  plinth(house, 1.9, 0xa89a88, [entryHole(house, entry), garageHole(house, garage)]);
  cornerBoards(house, foot, crown, ivory);
  for (const bay of bays) {
    parts.trim.push(loft([[shrunk(bay, 0.8, 0.08), 7.7], [shrunk(bay, 0.94, 0.7), 8.6], [bay, 9.4]], [shade(ivory, 0.86), shade(ivory, 0.94)]));
    bayStorey(house, { path: bay, wall: [9.4, 19.8], glass: [12.2, 18.2], body, inset: soft, look });
    bayStorey(house, { path: bay, wall: [19.8, crown + 0.1], glass: [22.6, 28.2], body, inset: soft, look });
    band(house, bay, BELT, 9.4, ivory);
    facets(house, bay, (side) => swag(side, 0.5, side.wide - 0.5, 20.9, 0.55, 0.06, ivory));
  }
  band(house, face, BELT, 19.6, ivory);
  eaves(house, { path: face, span: [crown, top], out: 1.9, colors: [ivory, soft, ivory], pitch: 1.7, dentils: true });
  balustrade(house, 13.8, 26.2, top, -0.3, 2, ivory);
  parts.trim.push(...[13.4, 26.6].map((x) => slab(x - 0.6, x + 0.6, top, top + 2.4, -0.9, 0.3, ivory)));
  garageBay(house, garage);
  const treads = entrance(house, entry);
  [brick, teal].forEach((color, index) => frontDoor(house, doors[index] ?? doors[0], -4, { color, trim: ivory, glass: 3, transom: 1.2 }));
  [14, 26].forEach((x) => stepWall(house, x - 0.4, x + 0.4, treads, 0xc4bdaf));
  [15, 20, 25].forEach((x) => column(house, x, -0.45, 3.6, 11.8, 0.42, ivory));
  // 兩扇門上面的陽台。
  const porch = [[13.8, 0], [13.8, 2.4], [26.2, 2.4], [26.2, 0]] as const;
  parts.trim.push(
    molding(porch, [[-1, 11.8], [-0.3, 11.8], [-0.3, 12.2], [0, 12.3], [0, 12.7], [0.24, 12.9], [0.24, 13.1]], ivory),
    only(block(13.8, 26.2, 11.82, 13.05, 0, 2.6, 0xb7ab97), 'up', 'down'),
  );
  solid(house, [13.5, 26.5], 2.6, [11.8, 15.6]);
  balustrade(house, 14, 26, 13.05, 2.2, 2.3, ivory);
  parts.trim.push(...[14.1, 20, 25.9].map((x) => slab(x - 0.32, x + 0.32, 13.05, 15.6, 1.9, 2.5, ivory)));
  lantern(house, 20, 16.4, 0.08);
  addressPlate(parts, 2250, 17.3, 12.23, 2.42);
  addressPlate(parts, 2252, 22.7, 12.23, 2.42);
  flowerBox(house, [15.2, 18.2], 21.6, 0.1, teal, 0xc23a4e);
  flowerBox(house, [21.8, 24.8], 21.6, 0.1, teal, 0xd86a8a);
  meters(house, 11.6, 2);
  spout(house, wide - 0.9, crown, shade(body, 0.92));
  spout(house, 0.9, crown, shade(body, 0.92));
  flatRoof(house, { color: body, top: top - 1.4, tone: 0x9d9382, cap: ivory });
  roofThings(house, top - 3.4);
}

/** 淺藍：1912 年的工匠式。磚砌的牆腳與矮柱、方的淺凸窗、樓上釘木瓦，低矮的山牆伸出來、底下一排木撐架。 */
export function craftsmanHouse(house: House): void {
  const { parts, wide, top, foot, detail } = house;
  const [body, soft, cream, oak, brick] = [0xa8c1cd, 0x8eafc0, 0xf0e7d4, 0x6d4a34, 0x9c6049];
  const look: WindowLook = { casing: cream, sash: 0x33535c, lights: [3, 2], width: 0.4 };
  const [eave, ridge] = [top - 4.6, top + 0.6];
  const slope = (ridge - eave) / (wide / 2);
  const roofAt = (x: number): number => ridge - Math.abs(x - wide / 2) * slope;
  const door = [16.8, 20.8, 2.8, 10.6] as const;
  const entry: Entrance = { x0: 14.4, x1: 23.2, top: 11.8, floor: 2.8, lip: -0.2, back: -5, lining: shade(body, 0.9), stone: 0xb7ab9c, doors: [door], stairs: [15.9, 21.7] };
  const box = squareBay(1.8, 12.6, 1.8);
  windowWall(house, boardWall, [0, wide, foot, 15.4], body, [], look, [entryHole(house, entry), [1.8, 12.6, 4.4, 15.4]]);
  windowWall(house, shingleWall, [0, wide, 15.4, eave], soft, grid([[2.4, 5.2], [5.9, 8.9], [9.6, 12.4], [15.6, 18.5], [19.2, 22.1]], [[18.2, 24]]), look);
  parts.brick.push(...[[0, 14.4], [23.2, wide]].map(([a = 0, b = 0]) => only(block(a, b, foot, 4.2, 0, 0.3, brick), 'front', 'up', 'left', 'right')));
  bayStorey(house, { path: box, wall: [4.4, 14.4], glass: [7, 13], body, inset: soft, look, corner: 0.35 });
  parts.brick.push(loft([[box, foot], [box, 4.4]], brick));
  bayRoof(house, box, 14.4, 1.5, [0x5a5148, 0x6d6257], cream);
  band(house, [[0, 0], [wide, 0]], BELT, 15.2, cream);
  parts.trim.push(slab(1.6, 22.9, 24.5, 25, 0, 0.3, cream), slab(1.6, 22.9, 17.2, 17.6, 0, 0.36, cream));
  cornerBoards(house, 4.2, eave, cream);
  // 山牆：魚鱗瓦、通風的百葉、五個撐架與斜簷板。
  fishScales(house, [eave, ridge], (y) => [Math.max(0, (y - eave) / slope), Math.min(wide, wide - (y - eave) / slope)], 0.02, [body, soft]);
  louver(parts, wide / 2, eave + 0.7, 0.12, 4.4, 1.7, cream, detail);
  [0.4, 6.4, 12.5, 18.6, 24.6].forEach((x) => kneeBrace(house, x, roofAt(x) - 0.12, 2.5, oak));
  bargeBoard(house, [0, eave + 0.06], [wide / 2, ridge + 0.06], 2.7, 0.8, cream);
  bargeBoard(house, [wide / 2, ridge + 0.06], [wide, eave + 0.06], 2.7, 0.8, cream);
  gableRoof(house, { span: [0, wide], depth: [-DEEP, 2.7], eave, ridge, tiles: [0x5a5148, 0x72675b], under: body });
  sideWalls(house, body, eave);
  // 門廊：磚墩上兩根往上收的方柱，大梁的兩端露出來。
  const treads = entrance(house, entry);
  const [end = 3] = treads.at(-1) ?? [];
  frontDoor(house, door, -5, { color: oak, trim: cream, glass: 4.4 });
  for (const x of [15.1, 22.5]) {
    parts.brick.push(only(block(x - 0.75, x + 0.75, foot, 6, -1.3, 0.35, brick), 'front', 'back', 'left', 'right'), only(block(x - 0.6, x + 0.6, foot, 2.8, 0.35, end - 0.6, brick), 'front', 'left', 'right'));
    parts.stone.push(slab(x - 0.9, x + 0.9, 6, 6.3, -1.45, 0.5, 0xc3b9a8), slab(x - 0.75, x + 0.75, 2.8, 3.05, 0.3, end - 0.45, 0xc3b9a8));
    parts.trim.push(prism([[x - 0.55, -1], [x + 0.55, -1], [x + 0.55, 0.1], [x - 0.55, 0.1]], 6.3, 11, cream));
    pot(house, x, 1.6, 0.5, 0x8b5a42, 0x5a7a42, 3.05);
  }
  [16.1, 21.5].forEach((x) => handrail(house, x, treads));
  parts.trim.push(slab(13.8, 23.8, 11, 12.2, -1.2, 0.5, cream), ...[13.4, 23.4].map((x) => slab(x, x + 0.8, 11.2, 12, -0.9, 0.9, oak)));
  lantern(house, 21.9, 8.2, -4.95);
  addressPlate(parts, 2264, 18.8, 11.33, 0.52);
  doormat(house, 18.8, 2.8, -3.6, 0x50483c);
  meters(house, 13, 1);
  spout(house, 24.2, eave, shade(cream, 0.9));
  chimney(house, 3.4, -14, eave - 0.5, 8);
}

/** 奶油：1895 年的街角房子。一樓是畫石縫的灰泥牆座，右前角一座圓塔、尖頂；側面朝橫街，有凸窗與側門。 */
export function cornerHouse(house: House): void {
  const { parts, wide, top, foot, detail, ground } = house;
  const [body, soft, sage, wine, trim] = [0xe8d9ad, 0xd9c48f, 0x6f9079, 0x75303a, 0xf7f0de];
  const base = 0xcfc3a6;
  const look: WindowLook = { casing: trim, sash: wine, width: 0.36 };
  const garage: Garage = { x0: 15.8, x1: 24.2, height: 7.4, style: 'slats', color: 0xddd3bd, trim };
  const door = [3.4, 7, 1.9, 8.4] as const;
  const entry: Entrance = { x0: 2.2, x1: 8.2, top: 9.1, floor: 1.9, lip: -0.3, back: -4, lining: trim, stone: 0xbfb6a6, doors: [door], arch: 0.6 };
  const [second, crown] = [9.8, top - 3.4];
  const bay = angledBay(1.6, 12, 2.8);
  // 圓塔在平面圖上的一段弧：從正面的牆繞過轉角，回到側面的牆。
  const [cx, cz, r] = [24.4, -3.2, 5.4];
  const turret = spread(2.506, -0.841, detail === 'low' ? 5 : 7).map((angle): Spot => [cx + Math.cos(angle) * r, cz + Math.sin(angle) * r]);
  const [near, far] = [turret[0]?.[0] ?? 0, -(turret.at(-1)?.[1] ?? 0)];
  windowWall(house, stoneWall, [0, wide, foot, second], base, [], look, [entryHole(house, entry), garageHole(house, garage)]);
  windowWall(house, boardWall, [0, near, second, crown], body, grid([[14.2, 17.2]], [[12.8, 19], [23, 28.8]]), { ...look, arch: 0.9 }, [[1.6, 12, second, crown]]);
  parts.stucco.push(...archFill(arc(2.2, 8.2, 7, 2, 12), 9.1, 0.02, 0.6, base), ...archJambs([2.2, 8.2], [foot, 7], 0.02, 0.6, base));
  parts.trim.push(loft([[shrunk(bay, 0.86, 0.1), 8.4], [shrunk(bay, 0.96, 0.8), 9.1], [bay, second - 0.4]], [shade(trim, 0.88), shade(trim, 0.95)]));
  parts.trim.push(loft([[turret.map(([x, z]): Spot => [cx + (x - cx) * 0.62, cz + (z - cz) * 0.62]), 7.6], [turret.map(([x, z]): Spot => [cx + (x - cx) * 0.9, cz + (z - cz) * 0.9]), 8.7], [turret, second - 0.4]], [shade(trim, 0.86), shade(trim, 0.94)]));
  for (const [path, pitch] of [[bay, 3.6], [turret, 9]] as const) {
    bayStorey(house, { path, wall: [second, 20.4], glass: [12.8, 19], body, inset: soft, look, pitch });
    bayStorey(house, { path, wall: [20.4, crown + 0.1], glass: [23, 28.8], body, inset: soft, look, pitch });
    band(house, path, BELT, 20.2, trim);
  }
  band(house, [[0, 0], ...bay, [near, 0]], BELT, second - 0.4, trim);
  band(house, turret, BELT, second - 0.4, trim);
  eaves(house, { path: [[0, 0], ...bay, [near, 0]], span: [crown, top], out: 1.8, colors: [trim, soft, sage], pitch: 1.6 });
  eaves(house, { path: turret, span: [crown, top + 0.2], out: 1.2, colors: [trim, soft, sage], pitch: 1.2, width: 0.34 });
  const drum = spread(Math.PI, -Math.PI, 12).map((angle): Spot => [cx + Math.cos(angle) * 5.3, cz + Math.sin(angle) * 5.3]);
  parts.trim.push(loft([[drum, crown - 1.5], [drum, top + 0.2]], shade(body, 0.92)));
  coneRoof(house, [cx, cz], r + 1.2, top + 0.02, 8.6, [0x5b6d76, 0x7d9098], sage);
  // 側面：朝橫街，門口的人行道是平的。
  facet(house, [wide, 0], [wide, -DEEP], (side) => {
    const street = ground(wide);
    const sideBay = angledBay(19, 29, 2.6);
    const back: Entrance = { x0: 33.4, x1: 37, top: 7.4, floor: street + 0.6, lip: 0.2, back: -1.4, lining: trim, stone: 0xbfb6a6, doors: [[33.6, 36.8, street + 0.6, 7]], casing: trim };
    windowWall(side, stoneWall, [0, DEEP, foot, second], base, [], look, [entryHole(side, back)]);
    windowWall(side, boardWall, [far, DEEP, second, crown], body, grid([[9.4, 11.8], [14.2, 16.6], [31.6, 34], [38.4, 40.8]], [[12.8, 19], [23, 28.8]]), { ...look, arch: 0.7 }, [[19, 29, second, crown]]);
    side.parts.trim.push(loft([[shrunk(sideBay, 0.86, 0.1), 8.2], [sideBay, second - 0.4]], shade(trim, 0.9)));
    bayStorey(side, { path: sideBay, wall: [second, 20.4], glass: [12.8, 19], body, inset: soft, look });
    bayStorey(side, { path: sideBay, wall: [20.4, crown + 0.1], glass: [23, 28.8], body, inset: soft, look });
    const line = [[far, 0], ...sideBay, [DEEP, 0]] as const;
    band(side, line, BELT, second - 0.4, trim);
    band(side, line, BELT, 20.2, trim);
    eaves(side, { path: line, span: [crown, top], out: 1.8, colors: [trim, soft, sage], pitch: 1.9 });
    [[10, 12.6], [21, 23.6], [25, 27.6]].forEach(([a = 0, b = 0]) => cellarWindow(side, [a, b, 3.4, 5.8], trim));
    entrance(side, back);
    frontDoor(side, [33.6, 36.8, street + 0.6, 7], -1.4, { color: sage, trim, glass: 3.2 });
    lantern(side, 38.6, 5.4, 0.05);
    meters(side, 41.4, 2);
    spout(side, 45, crown, shade(body, 0.9));
    side.parts.trim.push(post(DEEP - 0.5, DEEP, second, crown, 0, 0.17, trim));
  });
  garageBay(house, garage);
  entrance(house, entry);
  frontDoor(house, door, -4, { color: wine, trim, glass: 2.8 });
  lantern(house, 9.6, 6, 0.05);
  addressPlate(parts, 2290, 9.6, 4.73, 0.05);
  pot(house, 1, 1, 0.6, 0x4a5f58, 0x5a7a42);
  pot(house, 9.4, 1, 0.7, 0x4a5f58, 0x4f7040);
  meters(house, 11.4, 1);
  cornerBoards(house, second, crown, trim);
  flatRoof(house, { color: body, top: top - 1.4, tone: 0x989286, cap: trim });
  roofThings(house, top - 3.4);
}
