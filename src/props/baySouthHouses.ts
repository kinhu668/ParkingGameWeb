// 2-3 緩坡南側的八棟彩色排屋（bayHomes.ts）。正面背光，靠大的輪廓分別：半邊山牆、孟莎頂、三角楣、開放的陽台。
// 單位是英尺；座標見 bayHouseKit.ts：x 從這塊地的左邊界算起。面對房子的左邊是東邊、下坡，人行道往右越來越高。
import { Vector3 } from 'three';
import { shingles } from './backyardHouses';
import { entrance, entryHole, frontDoor, garageBay, garageHole, niche, railing, stepWall, type Entrance, type Garage } from './bayHouseEntry';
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
  pairs,
  pediment,
  plasterWall,
  plinth,
  ribbon,
  shingleWall,
  shrunk,
  sideWalls,
  solid,
  squareBay,
  stoneWall,
  strip,
  tileSize,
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
  roofThings,
  shutters,
  spout,
  sunburst,
  timbers,
} from './bayHouseThings';
import { bracket, circle, molding, relief, reveals, roofing } from './northKit';
import { block, only, polygons, shade } from './partShapes';
import { post, shapedParapet, slab, spread, type Spot } from './plazaStores';
import { addressPlate, louver, panel, type Opening } from './storefrontKit';

/** 淺藍：1910 年的「羅密歐」公寓。左右各一座斜角凸窗，中間每一層是一座退進去的陽台，拱頂、鐵欄杆；車庫在左邊。 */
export function romeoHouse(house: House): void {
  const { parts, wide, top, foot, ground, detail } = house;
  const [body, soft, navy, ochre, iron] = [0xafcad6, 0x8fb2c4, 0x2b4560, 0xc88a3c, 0x22282c];
  const look: WindowLook = { casing: WHITE, sash: navy, width: 0.34 };
  const garage: Garage = { x0: 1.8, x1: 10.2, height: 7.2, style: 'panels', color: 0xe9e4d6, trim: WHITE };
  const door = [11.9, 15.3, 3.2, 9.6] as const;
  const entry: Entrance = { x0: 11.2, x1: 16, top: 10, floor: 3.2, lip: -0.8, back: -4, lining: soft, stone: 0xb6b1a6, doors: [door], casing: WHITE };
  const bays = [angledBay(0.9, 9.3, 2.9), angledBay(16, 24.4, 2.9)];
  const [second, third, crown] = [10.4, 20, top - 3.4];
  const loggias: readonly Opening[] = [[9.8, 15.5, second + 0.6, 18.9], [9.8, 15.5, third + 0.6, 28.6]];
  windowWall(house, boardWall, [0, wide, foot, second], body, grid([[18.6, 21.8]], [[4, 7.8]]), look, [entryHole(house, entry), garageHole(house, garage)]);
  boardWall(house, [0, wide, second, crown], body, [], [...loggias, [0.9, 9.3, second, crown], [16, 24.4, second, crown]]);
  plinth(house, 1.9, 0x9ea7a9, [entryHole(house, entry), garageHole(house, garage)]);
  cornerBoards(house, foot, crown, WHITE);
  for (const bay of bays) {
    parts.trim.push(loft([[shrunk(bay, 0.8, 0.1), 8.8], [shrunk(bay, 0.95, 0.75), 9.6], [bay, second]], [shade(WHITE, 0.86), shade(WHITE, 0.94)]));
    bayStorey(house, { path: bay, wall: [second, third], glass: [12.6, 18.4], body, inset: soft, look });
    bayStorey(house, { path: bay, wall: [third, crown + 0.1], glass: [22.4, 28.2], body, inset: soft, look });
    band(house, bay, BELT, second, WHITE);
    band(house, bay, BELT, third - 0.2, WHITE);
  }
  // 中間的陽台：拱口、退後的門、欄杆與花箱。
  for (const [index, [x0, x1, y0, y1]] of loggias.entries()) {
    const inner: Opening = [x0 + 1.2, x1 - 1.2, y0, y1 - 1];
    parts.trim.push(...archFill(arc(x0, x1, y1 - 2, 1.9, detail === 'low' ? 5 : 12), y1, 0.09, 0.4, WHITE), slab(x0 - 0.3, x1 + 0.3, y0 - 0.5, y0 + 0.02, -3.6, 0.7, WHITE));
    niche(house, [x0, x1, y0, y1], -3.6, soft, [inner]);
    frontDoor(house, inner, -3.6, { color: WHITE, trim: WHITE, glass: 1.4 });
    railing(parts.metal, [x0, y0, 0.45], [x1, y0, 0.45], 2.9, 0.4, 0.06, iron, detail);
    flowerBox(house, [x0 + 0.4, x1 - 0.4], y0 + 1.9, 0.5, navy, index === 0 ? 0xd4687e : 0xe0b04a);
  }
  eaves(house, { path: [[0, 0], ...(bays[0] ?? []), ...(bays[1] ?? []), [wide, 0]], span: [crown, top], out: 1.8, colors: [WHITE, soft, navy], pitch: 1.7, dentils: true });
  parts.trim.push(only(block(9.4, 15.9, top - 0.1, top + 0.4, -0.6, 0.3, WHITE), 'front', 'back', 'left', 'right'));
  pediment(parts, [9.2, 16.1], top + 0.4, 1.7, 0.5, 0.28, WHITE, soft);
  garageBay(house, garage);
  const treads = entrance(house, entry);
  frontDoor(house, door, -4, { color: ochre, trim: WHITE, glass: 3 });
  const [end = 3] = treads.at(-1) ?? [];
  for (const x of [entry.x0 - 0.1, entry.x1 + 0.1]) {
    railing(parts.metal, [x, 3.2, -0.4], [x, ground(x) + 0.2, end], 2.8, 0.45, 0.06, iron, detail);
  }
  addressPlate(parts, 2243, 17.4, 7.13, 0.08);
  lantern(house, 17.4, 5.2, 0.08);
  meters(house, 22.8, 1);
  spout(house, 24.6, crown, shade(body, 0.9));
  flatRoof(house, { color: body, top: top - 1.4, tone: 0x8f9290, cap: WHITE });
  roofThings(house, top - 3.4);
}

/** 粉紅：1889 年的東湖式。左邊半棟是尖的山牆、底下一座從地面起的斜角凸窗，右邊平簷、圓拱的門口；左牆朝階梯花園。 */
export function eastlakeHouse(house: House): void {
  const { parts, wide, top, foot, detail } = house;
  const [body, rose, wine, cream, gold] = [0xdfb3aa, 0xcb9189, 0x702c39, 0xf4eadb, 0xc9a25a];
  const look: WindowLook = { casing: cream, sash: wine, width: 0.36 };
  const door = [16.2, 19.8, 3, 9.6] as const;
  const entry: Entrance = { x0: 14.6, x1: 21.4, top: 11, floor: 3, lip: -0.8, back: -4, lining: cream, stone: 0xb9b0a4, doors: [door] };
  const [split, out, crown] = [13.2, 2.9, top - 3.2];
  const [eave, ridge] = [top - 5, top + 3];
  const bay = angledBay(1.4, 11.8, out);
  windowWall(house, boardWall, [0, wide, foot, crown], body, grid([[15, 17.4], [18.8, 21.2]], [[18.4, 24.2]]), { ...look, head: 'gable' }, [entryHole(house, entry), [1.4, 11.8, foot, crown]]);
  plinth(house, 1.8, 0xa99b95, [entryHole(house, entry), [1.4, 11.8, foot, 9]]);
  cornerBoards(house, foot, crown, cream);
  parts.stone.push(loft([[bay, foot], [bay, 2.4]], 0xa99b95));
  bayStorey(house, { path: bay, wall: [2.4, 14.4], glass: [5.8, 12], body, inset: rose, look: { ...look, head: 'gable' } });
  bayStorey(house, { path: bay, wall: [14.4, eave], glass: [17.8, 23.8], body, inset: rose, look });
  band(house, bay, BELT, 2.2, cream);
  band(house, [[0, 0], ...bay, [wide, 0]], BELT, 14.1, cream);
  // 半邊的山牆，蓋在凸窗上面。
  const middle = split / 2;
  const slope = (ridge - eave) / middle;
  parts.trim.push(only(block(0, split, eave - 0.05, eave, 0, out, cream), 'down'), panel(0, split, crown, top - 1.4, 0, shade(body, 0.95)));
  band(house, [[0, 0], [0, out], [split, out], [split, 0]], BELT, eave - 0.1, cream);
  fishScales(house, [eave + 0.6, ridge], (y) => [(y - eave) / slope, split - (y - eave) / slope], out, [rose, body]);
  sunburst(house, [middle, eave + 3.3], [2.3, 2.1], out + 0.1, [wine, gold]);
  parts.trim.push(slab(middle - 2.5, middle + 2.5, eave + 3, eave + 3.3, out, out + 0.3, cream));
  louver(parts, middle, eave + 1, out + 0.1, 2.6, 1.7, cream, detail);
  bargeBoard(house, [0, eave + 0.1], [middle, ridge + 0.1], out + 0.7, 0.85, cream);
  bargeBoard(house, [middle, ridge + 0.1], [split, eave + 0.1], out + 0.7, 0.85, cream);
  finial(house, middle, ridge - 0.3, out + 0.5, 2.4, wine);
  gableRoof(house, { span: [0, split], depth: [-22, out + 0.7], eave, ridge, tiles: [0x6a5550, 0x7d6660], under: body });
  // 右邊的平簷與欄杆。
  eaves(house, { path: [[split, 0], [wide, 0]], span: [crown, top], out: 1.8, colors: [cream, rose, wine], pitch: 1.3, width: 0.36, dentils: true });
  balustrade(house, split + 0.6, wide - 0.4, top, -0.4, 1.8, cream);
  // 圓拱的門口。
  parts.trim.push(...archFill(arc(14.6, 21.4, 7.6, 3.3, detail === 'low' ? 6 : 14), 11, 0.09, 0.6, cream));
  const treads = entrance(house, entry);
  frontDoor(house, door, -4, { color: wine, trim: cream, glass: 2.8, transom: 0.9 });
  for (const x of [14.2, 21.8]) {
    stepWall(house, x - 0.4, x + 0.4, treads, 0xb9b0a4);
    parts.trim.push(slab(x - 0.42, x + 0.42, 3, 11.6, 0, 0.3, cream));
  }
  parts.trim.push(
    molding([[13.6, 0], [13.6, 1.2], [22.4, 1.2], [22.4, 0]], [[-1, 11.6], [-0.9, 11.9], [0, 12.05], [0, 12.8], [0.3, 13]], cream),
    only(block(13.4, 22.6, 12.9, 13, 0, 1.3, 0xb3a99c), 'up'),
    relief(circle(0.5, 10), [18, 11.45], 0.1, 0.4, gold),
  );
  flowerBox(house, [14.8, 21.2], 17, 0.1, wine, 0xe6dccb);
  addressPlate(parts, 2257, 18, 12.15, 1.22);
  lantern(house, 21.8, 7.2, 0.32);
  doormat(house, 18, 3, -2.4, 0x5b4a3c);
  meters(house, 12.4, 1);
  spout(house, wide - 0.8, crown, shade(body, 0.9));
  // 左牆朝階梯花園。
  facet(house, [0, -DEEP], [0, 0], (side) => {
    const holes: readonly Opening[] = [...grid([[12, 14.6], [22, 24.6], [35.4, 38]], [[18.4, 24]]), [35, 37.8, 8.6, 13]];
    windowWall(side, boardWall, [0, DEEP, foot, top - 1.6], body, holes, look);
    side.parts.trim.push(...[0, DEEP - 0.5].map((x) => post(x, x + 0.5, foot, eave, 0, 0.16, cream)), slab(0, DEEP, 14.1, 14.6, 0, 0.18, cream));
    louver(side.parts, 29.4, 16, 0.08, 1.6, 1.2, cream, detail);
    spout(side, 31, eave, 0xc9bdb0);
  });
  flatRoof(house, { color: body, top: top - 1.4, tone: 0x978d86, cap: cream });
  chimney(house, 20, -20, top - 3.4, 5.4);
}

/** 奶黃：1902 年的殖民復興式。車庫上面兩層的方凸窗，扁柱、弧頂的大窗、頂上一塊三角楣；右牆朝階梯花園，午後曬得到太陽。 */
export function colonialHouse(house: House): void {
  const { parts, wide, top, foot, detail } = house;
  const [body, soft, green, blue] = [0xead09a, 0xe0bf7e, 0x2f4a3e, 0x2b5570];
  const look: WindowLook = { casing: WHITE, sash: WHITE, width: 0.38, lights: [2, 2] };
  const garage: Garage = { x0: 2.8, x1: 11.2, height: 7.2, style: 'panels', color: 0xf0ebde, trim: WHITE };
  const door = [16.8, 20.4, 3.6, 10.4] as const;
  const entry: Entrance = { x0: 15.4, x1: 21.8, top: 11, floor: 3.6, lip: -0.4, back: -3.4, lining: WHITE, stone: 0xbfb8ab, doors: [door] };
  const bay = squareBay(1.4, 12.6, 2.8);
  const face = [[0, 0], ...bay, [wide, 0]] as const;
  const crown = top - 3.2;
  const [wideWindow, pair]: [Opening, Opening[]] = [[16.4, 21.2, 14.4, 18.4], grid([[15.2, 17.3], [20.3, 22.4]], [[21.6, 27]])];
  boardWall(house, [0, wide, foot, crown], body, [...pair, wideWindow], [entryHole(house, entry), garageHole(house, garage), [1.4, 12.6, 9, crown]]);
  windowAt(house, wideWindow, { ...look, lights: [4, 2], head: 'cap' });
  for (const hole of pair) {
    windowAt(house, hole, look);
    shutters(house, hole, 0.9, green);
  }
  plinth(house, 1.8, 0xa79c86, [entryHole(house, entry), garageHole(house, garage)]);
  cornerBoards(house, foot, crown, WHITE, 0.7);
  parts.trim.push(loft([[shrunk(bay, 0.9, 0.1), 7.8], [bay, 9]], shade(WHITE, 0.9)));
  bayStorey(house, { path: bay, wall: [9, 19], glass: [11.8, 17.6], body, inset: soft, look, corner: 0.8 });
  // 凸窗的上層：正面中間一扇弧頂的大窗、兩旁窄的。
  solid(house, [1.4, 12.6], 2.8, [19, crown]);
  facets(house, bay, (side) => {
    const [narrow, great] = side.wide > 5 ? [grid([[1.3, 3.1], [8.1, 9.9]], [[21.6, 26.4]]), grid([[3.9, 7.3]], [[21.6, 28]])] : [[], []];
    boardWall(side, [0, side.wide, 19, crown + 0.1], body, [...narrow, ...great]);
    narrow.forEach((hole) => windowAt(side, hole, look));
    great.forEach((hole) => windowAt(side, hole, { ...look, arch: 1.7, lights: [4, 2] }));
    side.parts.trim.push(...[0, side.wide - 0.8].map((x) => post(x, x + 0.8, 19, crown, -0.02, 0.18, WHITE)));
  });
  band(house, bay, BELT, 9, WHITE);
  band(house, face, BELT, 18.8, WHITE);
  eaves(house, { path: face, span: [crown, top], out: 1.9, colors: [WHITE, soft, WHITE], pitch: 1.2, width: 0.4, dentils: true });
  // 凸窗頂上的三角楣與旁邊的欄杆。
  facet(house, [0.6, 3.6], [13.4, 3.6], (side) => pediment(side.parts, [0, side.wide], top, 2.6, 0.9, 0.34, WHITE, soft));
  gableRoof(house, { span: [0.6, 13.4], depth: [-5, 4.5], eave: top, ridge: top + 2.62, tiles: [0x6b6660, 0x7a746c], under: WHITE });
  balustrade(house, 14, 24.6, top, -0.3, 1.9, WHITE);
  // 門口：兩根圓柱、三角楣。
  garageBay(house, garage);
  const treads = entrance(house, entry);
  frontDoor(house, door, -3.4, { color: blue, trim: WHITE, glass: 3, transom: 1.2 });
  for (const x of [15, 22.2]) {
    stepWall(house, x - 0.4, x + 0.4, treads, 0xbfb8ab);
    parts.stone.push(only(block(x - 0.6, x + 0.6, foot, 3.6, 0, 1.6, 0xbfb8ab), 'front', 'left', 'right', 'up'));
    column(house, x, 0.9, 3.6, 10.9, 0.42, WHITE);
  }
  parts.trim.push(
    molding([[14.2, 0], [14.2, 1.7], [23, 1.7], [23, 0]], [[-0.4, 10.9], [0, 10.9], [0, 11.6], [0.3, 11.8]], WHITE),
    only(block(14.6, 22.6, 10.9, 11, 0, 1.6, WHITE), 'down'),
  );
  facet(house, [13.9, 1.1], [23.3, 1.1], (side) => pediment(side.parts, [0, side.wide], 11.8, 1.7, 0.95, 0.26, WHITE, WHITE));
  solid(house, [13.9, 23.3], 2.05, [10.9, 13.5]);
  gableRoof(house, { span: [13.9, 23.3], depth: [0, 2.05], eave: 11.8, ridge: 13.52, tiles: [0x6b6660, 0x7a746c], under: WHITE });
  addressPlate(parts, 2283, 18.6, 10.97, 1.72);
  lantern(house, 13.7, 6.2, 0.08);
  meters(house, 23.4, 1);
  // 右牆朝階梯花園。
  facet(house, [wide, 0], [wide, -DEEP], (side) => {
    const sunny = grid([[6.4, 9], [13.4, 16]], [[21.6, 26.8]]);
    const holes = [...sunny, ...grid([[31, 33.6]], [[15, 19], [21.6, 26.8]])];
    windowWall(side, boardWall, [0, DEEP, foot, crown], body, holes, look);
    sunny.forEach((hole) => shutters(side, hole, 1, green));
    side.parts.trim.push(...[0, DEEP - 0.7].map((x) => post(x, x + 0.7, foot, crown, 0, 0.17, WHITE)), slab(0, DEEP, 19.2, 19.7, 0, 0.18, WHITE));
    eaves(side, { path: [[0, 0], [DEEP, 0]], span: [crown, top], out: 1.1, colors: [WHITE, soft, WHITE], pitch: 0 });
    spout(side, 22, crown, 0xd9d2c2);
    louver(side.parts, 26, 23, 0.08, 1.4, 1.1, WHITE, detail);
  });
  flatRoof(house, { color: body, top: top - 1.4, tone: 0x9c958a, cap: WHITE });
  roofThings(house, top - 3.4);
}

/** 淡紫：1883 年的第二帝國式。兩層的牆、陡的孟莎頂鋪石板，兩座老虎窗；左邊的凸窗頂上是陽台。 */
export function mansardHouse(house: House): void {
  const { parts, wide, top, foot, detail } = house;
  const [body, soft, plum, cream, iron] = [0xc3b4d0, 0xa793ba, 0x5b3352, 0xf2e9da, 0x2a2a30];
  const look: WindowLook = { casing: cream, sash: plum, width: 0.36, arch: 0.6 };
  const doors = [[15.5, 17.4, 3.2, 10.4], [17.8, 19.7, 3.2, 10.4]] as const;
  const entry: Entrance = { x0: 14.6, x1: 20.6, top: 11, floor: 3.2, lip: -0.6, back: -2.6, lining: cream, stone: 0xb5ada4, doors, casing: cream };
  const bay = angledBay(1.8, 11.4, 2.8);
  const face = [[0, 0], ...bay, [wide, 0]] as const;
  const line = top - 7.6;
  windowWall(house, boardWall, [0, wide, foot, line - 1.5], body, grid([[14.4, 16.8], [18.6, 21]], [[14.4, 19.6]]), look, [entryHole(house, entry), [1.8, 11.4, foot, line - 1.5]]);
  plinth(house, 1.9, 0xa19a9c, [entryHole(house, entry), [1.8, 11.4, foot, 9]]);
  cornerBoards(house, foot, line - 1.5, cream);
  parts.stone.push(loft([[bay, foot], [bay, 2.4]], 0xa19a9c));
  bayStorey(house, { path: bay, wall: [2.4, 12.4], glass: [5.4, 11], body, inset: soft, look });
  bayStorey(house, { path: bay, wall: [12.4, line - 1.4], glass: [14.4, 19.6], body, inset: soft, look });
  band(house, bay, BELT, 2.2, cream);
  band(house, face, BELT, 12.1, cream);
  eaves(house, { path: face, span: [line - 1.6, line + 0.7], out: 1.5, colors: [cream, soft, plum], pitch: 1.4, width: 0.36 });
  facets(house, bay, (side) => railing(side.parts.metal, [0, line + 0.7, 0], [side.wide, line + 0.7, 0], 2.6, 0.42, 0.06, iron, detail));
  // 孟莎頂：很陡的一圈，上緣一排鐵花。
  hipRoof(house, [0, wide, -DEEP, -0.3], [1.4, wide - 1.4, 1.6 - DEEP, -2.3], [line + 0.6, top], [0x56606b, 0x767f8b], cream);
  railing(parts.metal, [1.6, top + 0.2, -2.2], [wide - 1.6, top + 0.2, -2.2], 1.1, 0.5, 0.05, iron, detail);
  sideWalls(house, body, line + 0.6);
  dormer(house, 6.6, line + 0.8, cream, plum);
  dormer(house, 17.6, line + 0.8, cream, plum);
  const treads = entrance(house, entry);
  doors.forEach((door) => frontDoor(house, door, -2.6, { color: plum, trim: cream, glass: 2.6, transom: 1.1 }));
  [13.7, 21.5].forEach((x) => stepWall(house, x - 0.4, x + 0.4, treads, 0xb5ada4));
  hood(house, { x0: 13.9, x1: 21.3, y: 11.3, out: 2.2, rise: 1.3, trim: cream, fill: soft });
  addressPlate(parts, 2301, 17.6, 10.83, 0.25);
  lantern(house, 22.6, 6.4, 0.08);
  pot(house, 22.8, 1.1, 0.7, 0x6d5a78, 0x5a7a42);
  doormat(house, 17.6, 3.2, -1.7, 0x4c4350);
  meters(house, 12.3, 1);
  spout(house, wide - 0.8, line - 1.4, shade(body, 0.9));
  chimney(house, 21.4, -16, top - 1, 5.6);
}

/** 孟莎頂上的老虎窗：凸出來的小牆、一扇窗、弧形的頂。 */
function dormer(house: House, x: number, y: number, trim: number, sash: number): void {
  const { parts, detail } = house;
  const [half, front, high] = [1.9, -0.35, y + 5];
  facet(house, [x - half, front], [x + half, front], (side) => windowWall(side, boardWall, [0, half * 2, y, high], trim, [[0.8, half * 2 - 0.8, y + 0.8, y + 4.5]], { casing: trim, sash, width: 0.3, arch: 0.5 }));
  const curve = arc(x - half - 0.35, x + half + 0.35, high, 1.1, detail === 'low' ? 4 : 8);
  parts.trim.push(
    only(block(x - half, x + half, y, high, -4, front, trim), 'left', 'right'),
    only(block(x - half - 0.35, x + half + 0.35, high - 0.3, high, -4, front + 0.4, trim), 'left', 'right', 'down'),
    strip(curve.map(([at]): Spot => [at, high - 0.3]), curve, front + 0.4, trim),
  );
  parts.gravel.push(ribbon(curve, -4, front + 0.46, 0x56606b));
}

/** 藍：1876 年的窄面義大利式，街角的最後一棟。凸窗只到二樓，上面是一排小閣樓窗與厚重的簷口；左牆朝橫街。 */
export function narrowHouse(house: House): void {
  const { parts, wide, top, foot, ground, detail } = house;
  const [body, soft, dark, red] = [0x7d93ae, 0x667d9b, 0x27364c, 0x9a3a32];
  const base = 0xa9a9a4;
  const look: WindowLook = { casing: WHITE, sash: dark, width: 0.34, head: 'gable' };
  const plain: WindowLook = { ...look, head: 'cap' };
  const door = [11.1, 14.3, 3.4, 11] as const;
  const entry: Entrance = { x0: 10.6, x1: 14.8, top: 11.4, floor: 3.4, lip: -0.6, back: -2.8, lining: soft, stone: 0xb6b2aa, doors: [door], casing: WHITE };
  const bay = angledBay(0.9, 9.3, 2.7);
  const crown = top - 4.4;
  const attic = grid([[1.6, 3.4], [4.4, 6.2], [9.8, 11.6], [12.8, 14.6]], [[24, 25.6]]);
  windowWall(house, stoneWall, [0, wide, foot, 3], base, [], look, [entryHole(house, entry), [0.9, 9.3, foot, 3]]);
  boardWall(house, [0, wide, 3, crown], body, [...attic, [11.4, 14, 15, 21]], [entryHole(house, entry), [0.9, 9.3, 3, 22.4]]);
  attic.forEach((hole) => windowAt(house, hole, { ...plain, width: 0.24, head: 'plain' }));
  windowAt(house, [11.4, 14, 15, 21], look);
  parts.stucco.push(loft([[bay, foot], [bay, 3]], base));
  bayStorey(house, { path: bay, wall: [3, 13], glass: [5.8, 11.4], body, inset: soft, look: plain });
  bayStorey(house, { path: bay, wall: [13, 22.4], glass: [15.4, 21], body, inset: soft, look: plain });
  band(house, bay, BELT, 2.8, WHITE);
  band(house, [[0, 0], ...bay, [wide, 0]], BELT, 12.7, WHITE);
  band(house, bay, BELT, 21.8, WHITE);
  bayRoof(house, bay, 22.5, 1.3, [0x4d565e, 0x606a72], WHITE);
  cornerBoards(house, 3, crown, WHITE);
  eaves(house, { path: [[0, 0], [wide, 0]], span: [crown, top], out: 2.4, colors: [WHITE, soft, dark], pitch: 2, width: 0.5, dentils: true });
  const treads = entrance(house, entry);
  frontDoor(house, door, -2.8, { color: red, trim: WHITE, glass: 3, transom: 1.4 });
  const [end = 3] = treads.at(-1) ?? [];
  for (const x of [10.3, 15.1]) {
    railing(parts.metal, [x, 3.4, 0], [x, ground(x) + 0.2, end], 2.8, 0.45, 0.06, 0x22262a, detail);
  }
  hood(house, { x0: 10.3, x1: 15.1, y: 11.8, out: 2, rise: 1.3, trim: WHITE, fill: soft, tiles: [0x4d565e, 0x606a72] });
  addressPlate(parts, 2319, 12.7, 11.33, 0.22);
  spout(house, wide - 0.7, crown, shade(body, 0.9));
  // 左牆朝橫街，門口的人行道是平的。
  facet(house, [0, -DEEP], [0, 0], (side) => {
    const street = ground(0);
    const oriel = squareBay(24.6, 32.6, 2.2);
    const holes = grid([[6, 8.4], [13.4, 15.8], [38, 40.4]], [[6.4, 11.6], [15.6, 21]]);
    const line = [[0, 0], [DEEP, 0]] as const;
    windowWall(side, stoneWall, [0, DEEP, foot, 3], base, [], look);
    windowWall(side, boardWall, [0, DEEP, 3, crown], body, holes, plain, [[24.6, 32.6, 5, 21.6]]);
    side.parts.trim.push(loft([[shrunk(oriel, 0.8, 0.1), 3.8], [oriel, 5]], shade(WHITE, 0.88)));
    bayStorey(side, { path: oriel, wall: [5, 13.4], glass: [7.2, 12], body, inset: soft, look: plain, corner: 0.35 });
    bayStorey(side, { path: oriel, wall: [13.4, 21.6], glass: [15.8, 20.6], body, inset: soft, look: plain, corner: 0.35 });
    bayRoof(side, oriel, 21.6, 1.2, [0x4d565e, 0x606a72], WHITE);
    band(side, line, BELT, 2.8, WHITE);
    eaves(side, { path: line, span: [crown, top], out: 1.6, colors: [WHITE, soft, dark], pitch: 3, width: 0.5 });
    [9.6, 18.8, 36].forEach((x) => cellarWindow(side, [x, x + 2.6, street + 1.2, street + 2.8], WHITE));
    side.parts.trim.push(...[0, DEEP - 0.5].map((x) => post(x, x + 0.5, 3, crown, 0, 0.17, WHITE)));
    meters(side, 2.4, 2);
    spout(side, 20.6, crown, shade(body, 0.9));
    pot(side, 44.4, 1.1, 0.7, 0x59636b, 0x4f7040);
  });
  flatRoof(house, { color: body, top: top - 1.4, tone: 0x868a8c, cap: WHITE });
  roofThings(house, top - 3.4);
}

/** 杏：1926 年的都鐸復興式。灰泥牆與深色的木構架，右邊一座陡的大山牆從二樓挑出來，左邊小山牆底下是磚砌的拱門。 */
export function tudorHouse(house: House): void {
  const { parts, wide, top, foot, detail, rng } = house;
  const [body, timber, cream, brick, moss] = [0xf4c296, 0x5c4031, 0xeadcc2, 0xa5654c, 0x3f5c46];
  const tiles = [0x6a5648, 0x7f6a58] as const;
  const look: WindowLook = { casing: timber, sash: cream, width: 0.2, head: 'plain', lights: [4, 5], casement: true };
  const door = [3, 6.2, 3.4, 10] as const;
  const entry: Entrance = { x0: 1.8, x1: 7.4, top: 10.8, floor: 3.4, lip: -2.3, back: -5.2, lining: body, stone: 0xb09a86, doors: [door], arch: 0.9 };
  const [left, right, middle, out, eave, ridge] = [10.2, 24.9, 17.55, 1.8, 20.2, top + 1.6];
  const windows = [...grid([[2.6, 4.6], [5, 7]], [[15, 19.2]]), ...grid([[12.8, 15], [15.4, 17.6], [18, 20.2], [20.6, 22.8]], [[6.4, 11.2]])];
  windowWall(house, plasterWall, [0, wide, foot, eave + 0.2], body, windows, look, [entryHole(house, entry), [left, right, 12.4, eave + 0.2]]);
  for (const [from, to] of [[0, 1.8], [7.4, wide]] as const) {
    parts.brick.push(only(block(from, to, foot, 3.2, 0, 0.3, brick), 'front', 'left', 'right'));
    parts.stone.push(slab(from, to, 3.2, 3.5, 0, 0.42, cream));
  }
  facet(house, [0, 0.3], [wide, 0.3], (side) => cellarWindow(side, [14.6, 17.6, 1.3, 2.6], cream));
  // 門口：磚砌的圓拱。
  const steps = detail === 'low' ? 6 : 14;
  const [inner, outer] = [arc(1.8, 7.4, 7.7, 2.8, steps), arc(0.9, 8.3, 7.7, 3.7, steps)];
  parts.stucco.push(...archFill(inner, 10.8, 0.02, 0.9, body), ...archJambs([1.8, 7.4], [foot, 7.7], 0.02, 0.9, body));
  parts.brick.push(strip(inner, outer, 0.3, brick), ribbon(outer, 0, 0.3, brick), ...[0.9, 7.4].map((x) => only(block(x, x + 0.9, 3.5, 7.7, 0, 0.3, brick), 'front', 'left', 'right')));
  const treads = entrance(house, entry);
  frontDoor(house, door, -5.2, { color: moss, trim: timber, glass: 4 });
  [1.4, 7.8].forEach((x) => stepWall(house, x - 0.4, x + 0.4, treads, 0xcdb79c));
  // 左邊的小山牆。
  parts.stucco.push(polygons([[new Vector3(0.4, 19.4, 0.02), new Vector3(9.8, 19.4, 0.02), new Vector3(5.1, 26.2, 0.02)]], body));
  timbers(house, [[[0.8, 20.3], [9.4, 20.3]], [[5.1, 20.4], [5.1, 25.6]], [[2.6, 20.5], [4.9, 23.6]], [[7.6, 20.5], [5.3, 23.6]]], 0.02, 0.42, timber);
  bargeBoard(house, [0.3, 19.5], [5.1, 26.4], 0.8, 0.7, timber);
  bargeBoard(house, [5.1, 26.4], [9.9, 19.5], 0.8, 0.7, timber);
  gableRoof(house, { span: [0.3, 9.9], depth: [-8, 0.8], eave: 19.4, ridge: 26.3, tiles, under: cream });
  flowerBox(house, [2.4, 7.2], 14, 0.1, timber, 0xd4687e);
  // 右邊挑出來的二樓：梁頭、托座、立柱與斜撐。
  solid(house, [left, right], out + 0.9, [11.8, 26]);
  parts.trim.push(
    slab(left - 0.08, right + 0.08, 12.2, 12.95, 0, out + 0.12, timber),
    ...spread(left + 0.8, right - 0.8, 8).map((x) => only(block(x - 0.2, x + 0.2, 11.75, 12.2, 0, out - 0.15, timber), 'front', 'left', 'right', 'down')),
    ...[left + 0.1, right - 0.6].map((x) => bracket(x, x + 0.5, 0, [[0.2, 9.4], [0.4, 10.5], [1, 11.4], [1.5, 11.8]], timber)),
  );
  facets(house, squareBay(left, right, out), (side) => {
    const front = side.wide > 5;
    windowWall(side, plasterWall, [0, side.wide, 12.4, eave], body, front ? grid([[4, 6.05], [6.35, 8.35], [8.65, 10.7]], [[15.2, 20]]) : [], look);
    timbers(side, [0.25, ...(front ? [3.6, 11.1] : []), side.wide - 0.25].map((x) => [[x, 12.9], [x, eave]]), 0, 0.48, timber);
  });
  facet(house, [left, out], [right, out], (side) => {
    const attic = [6.4, 8.3, 23.6, 26.8] as const;
    const slope = (ridge - eave) / (side.wide / 2);
    const [from, to] = [(y: number): number => (y - eave) / slope, (y: number): number => side.wide - (y - eave) / slope];
    const fill = (y0: number, y1: number, a = from, b = to): number => side.parts.stucco.push(strip([[a(y0), y0], [b(y0), y0]], [[a(y1), y1], [b(y1), y1]], 0, body));
    fill(eave, attic[2]);
    fill(attic[2], attic[3], from, () => attic[0]);
    fill(attic[2], attic[3], () => attic[1], to);
    fill(attic[3], ridge - 0.1);
    side.parts.stucco.push(reveals(attic, 0, 0.5, shade(body, 0.88)));
    windowAt(side, attic, { ...look, lights: [3, 4] });
    timbers(side, [
      [[0.4, 14.7], [3.6, 14.7]], [[3.6, 14.7], [11.1, 14.7]], [[11.1, 14.7], [side.wide - 0.4, 14.7]], [[0, eave + 0.3], [side.wide, eave + 0.3]], [[from(23.2), 23.2], [to(23.2), 23.2]], [[from(27.3), 27.3], [to(27.3), 27.3]],
      [[0.6, 15.1], [3.3, 19.8]], [[14.1, 15.1], [11.4, 19.8]], [[2.6, eave + 0.5], [2.6, 23.4]], [[5.1, eave + 0.5], [5.1, 27]], [[9.6, eave + 0.5], [9.6, 27]], [[12.1, eave + 0.5], [12.1, 23.4]], [[7.35, 27.5], [7.35, 30.6]],
    ], 0, 0.42, timber);
  });
  bargeBoard(house, [left - 0.1, eave], [middle, ridge + 0.1], out + 0.9, 0.85, timber);
  bargeBoard(house, [middle, ridge + 0.1], [right + 0.1, eave], out + 0.9, 0.85, timber);
  gableRoof(house, { span: [left - 0.1, right + 0.1], depth: [-10, out + 0.9], eave: eave - 0.1, ridge, tiles, under: cream });
  // 後面橫的大屋頂，屋脊跟街平行。
  const at = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);
  const size = tileSize(detail);
  parts.gravel.push(
    shingles([at(0, eave, 0.9), at(wide, eave, 0.9), at(wide, top, -11), at(0, top, -11)], tiles, size, rng),
    shingles([at(wide, eave, -23), at(0, eave, -23), at(0, top, -11), at(wide, top, -11)], tiles, size, rng),
  );
  parts.trim.push(slab(0, wide, eave - 0.4, eave, 0, 0.9, timber));
  roofing(parts, [0, wide], [-DEEP, -23], eave, 0x8f8a82, detail);
  sideWalls(house, body, eave);
  chimney(house, 10, -4.4, eave, 12.4);
  addressPlate(parts, 2235, 4.6, 11.8, 0.02);
  lantern(house, 9.2, 6.9, 0.02);
  meters(house, 23.6, 1, 0.3);
  spout(house, 10, eave - 0.6, timber);
}

/** 綠：1904 年的木瓦式。整面都是木瓦，二樓往外挑一點，上面一座很寬的折線山牆（荷蘭穀倉的那一種），正中一扇帕拉底歐窗。 */
export function gambrelHouse(house: House): void {
  const { parts, wide, top, foot, detail, rng } = house;
  const [sage, light, cream, wine, wood, stone] = [0x93a685, 0xa5b594, 0xf1e6cf, 0x5d2c30, 0x84492f, 0xb3aa98];
  const tiles = [0x5f564c, 0x766b5e] as const;
  const look: WindowLook = { casing: cream, sash: wine, width: 0.34, lights: [3, 2] };
  const door = [16.9, 20.3, 4, 10.8] as const;
  const entry: Entrance = { x0: 14.4, x1: 22.6, top: 11.4, floor: 4, lip: -1.4, back: -5.4, lining: cream, stone: 0xbbb4a6, doors: [door], stairs: [16, 21.2], casing: cream };
  const [eave, knee, ridge, out, porch] = [20.4, 28.4, top + 1.4, 1.8, [[14.4, 16], [21.2, 22.6]] as const];
  const bay = angledBay(1.6, 12.2, 1.6, 2.4);
  stoneWall(house, [0, wide, foot, 3.4], stone, [], [[16, 21.2, foot, 3.4], [1.6, 12.2, foot, 3.4]]);
  shingleWall(house, [0, wide, 3.4, 12.8], sage, [], [entryHole(house, entry), [1.6, 12.2, 3.4, 12.8]]);
  parts.stucco.push(loft([[bay, foot], [bay, 3.4]], stone));
  bayStorey(house, { path: bay, wall: [3.4, 12.8], glass: [6.4, 11.4], body: sage, inset: light, look, pitch: 3 });
  band(house, [[0, 0], ...bay, [13.9, 0]], BELT, 3.1, cream);
  cornerBoards(house, 3.4, eave, cream, 0.4);
  // 門廊：兩截木瓦的矮牆，上面各一根胖胖的圓柱。
  for (const [x0, x1] of porch) {
    shingleWall(house, [x0, x1, 3.4, 6.6], sage);
    parts.trim.push(only(block(x0, x1, foot, 6.6, -0.9, 0, sage), 'left', 'right', 'back'), slab(x0 - 0.1, x1 + 0.1, 6.6, 6.85, -1, 0.2, cream));
    column(house, (x0 + x1) / 2, -0.42, 6.85, 11.3, 0.38, cream);
  }
  parts.trim.push(...archFill(arc(14.4, 22.6, 10.1, 1.2, detail === 'low' ? 5 : 12), 11.4, 0.05, 0.9, cream));
  const treads = entrance(house, entry);
  frontDoor(house, door, -5.4, { color: wood, trim: cream, glass: 3.2 });
  [15.6, 21.6].forEach((x) => stepWall(house, x - 0.4, x + 0.4, treads, stone));
  // 二樓：一排連著的窗，牆往外挑，底下三個托座。
  const face = squareBay(0.25, 24.75, out);
  solid(house, [0, wide], 2.8, [12.6, knee]);
  shingleWall(house, [0, wide, 12.8, eave], sage, [], [[0.25, 24.75, 12.8, eave]]);
  facets(house, face, (side) => {
    const [row, great] = side.wide > 5 ? [grid([[4.2, 6.4], [7.1, 9.3], [15.2, 17.4], [18.1, 20.3]], [[15, 19.8]]), grid([[10, 14.5]], [[15, 19.8]])] : [[], []];
    shingleWall(side, [0, side.wide, 12.8, eave], sage, [...row, ...great]);
    row.forEach((hole) => windowAt(side, hole, look));
    great.forEach((hole) => windowAt(side, hole, { ...look, lights: [6, 2] }));
    side.parts.trim.push(...[0, side.wide - 0.4].map((x) => post(x, x + 0.4, 12.8, eave, -0.02, 0.17, cream)));
  });
  band(house, face, BELT, 12.6, cream);
  parts.trim.push(
    ...[12.7, eave - 0.05].map((y) => only(block(0, wide, y, y + 0.05, 0, out, cream), 'down')),
    ...[0.5, 13, 23.9].map((x) => bracket(x, x + 0.6, 0, [[0.2, 10.3], [0.4, 11.2], [1, 12], [1.6, 12.7]], cream)),
    ...[[0, 2.6], [22.4, 25]].map(([from = 0, to = 0]) => slab(from, to, eave - 0.5, eave + 0.1, out, 2.8, cream)),
  );
  flowerBox(house, [7.4, 17.4], 13.9, out + 0.15, wine, 0xe8d9c0);
  // 折線山牆：越往上木瓦的顏色越花，正中三扇一組的窗。
  facet(house, [0.25, out], [24.75, out], (side) => {
    const inset = (y: number): number => (y < knee ? ((y - eave) / (knee - eave)) * 4.5 - 0.25 : 4.25 + ((y - knee) / (ridge - knee)) * (side.wide / 2 - 4.25));
    const end = (y: number): number => side.wide - inset(y);
    const [x0, x1, y0, y1] = [8.4, 16.1, 22.2, 29.4];
    const holes = [[9, 10.6, 23.2, 26.4], [11.1, 13.4, 23.2, 28.6], [13.9, 15.5, 23.2, 26.4]] as const;
    fishScales(side, [eave, y0], (y) => [inset(y), end(y)], 0, [sage, light]);
    fishScales(side, [y0, y1], (y) => [inset(y), x0], 0, [sage, light]);
    fishScales(side, [y0, y1], (y) => [x1, end(y)], 0, [sage, light]);
    fishScales(side, [y1, ridge - 0.2], (y) => [inset(y), end(y)], 0, [sage, light]);
    boardWall(side, [x0, x1, y0, y1], cream, holes);
    holes.forEach((hole, index) => windowAt(side, hole, { casing: cream, sash: wine, width: 0.24, ...(index === 1 ? { arch: 1.15 } : { head: 'plain' }) }));
    side.parts.trim.push(
      slab(x0 - 0.3, x1 + 0.3, y0 - 0.3, y0, 0, 0.35, cream),
      slab(x0 - 0.2, x1 + 0.2, y1, y1 + 0.35, 0, 0.35, cream),
      ...[x0, x1].map((x) => post(x - 0.17, x + 0.17, y0, y1, 0, 0.17, cream)),
    );
  });
  const outline: readonly Spot[] = [[0, eave], [4.5, knee], [wide / 2, ridge], [wide - 4.5, knee], [wide, eave]];
  const size = tileSize(detail);
  for (const [index, [[ax, ay], [bx, by]]] of pairs(outline).entries()) {
    bargeBoard(house, [ax, ay + 0.08], [bx, by + 0.08], 2.7, 0.6, cream);
    const [[low, y0], [high, y1], near, far] = index < 2 ? [[ax, ay], [bx, by], 2.7, -26] as const : [[bx, by], [ax, ay], -26, 2.7] as const;
    parts.gravel.push(shingles([new Vector3(low, y0, far), new Vector3(low, y0, near), new Vector3(high, y1, near), new Vector3(high, y1, far)], tiles, size, rng));
  }
  parts.trim.push(ribbon([...outline].reverse(), out, 2.7, shade(cream, 0.8)), polygons([outline.map(([x, y]) => new Vector3(x, y, -26))], shade(sage, 0.9)));
  roofing(parts, [0, wide], [-DEEP, -26], eave, 0x8c8a80, detail);
  sideWalls(house, sage, eave);
  chimney(house, 18.6, -11, 27, 8.4);
  addressPlate(parts, 2221, 18.5, 11.15, 0.2);
  lantern(house, 13.2, 7, 0.1);
  doormat(house, 18.6, 4, -4.2, 0x59483a);
  pot(house, 23.9, 1.1, 0.7, 0xa9694c, 0x54703a);
  spout(house, 24.5, 12.6, shade(sage, 0.9));
}

/** 米白：1912 年的教會復興式，全街最寬的一棟。正中弧形的女兒牆，底下三個拱的門廊，兩旁是筒瓦的披簷。 */
export function missionHouse(house: House): void {
  const { parts, wide, top, foot, detail, rng } = house;
  const [body, soft, green, tile, wood] = [0xf3e2bf, 0xf7efdf, 0x30503f, 0xb5714f, 0x6b442e];
  const look: WindowLook = { casing: soft, sash: green, width: 0.26, lights: [3, 2] };
  const door = [16.7, 20.3, 3.2, 10.4] as const;
  const rooms = grid([[11.2, 14], [23, 25.8]], [[5.4, 9.8]]);
  const entry: Entrance = { x0: 10, x1: 27, top: 11.4, floor: 3.2, lip: -0.6, back: -5.6, lining: soft, stone: 0xb98a6c, doors: [door, ...rooms], stairs: [16, 21], arch: 0.9 };
  const [wings, middle, lower] = [grid([[2.2, 4.4], [5.2, 7.4], [29.6, 31.8], [32.6, 34.8]], [[15.6, 20.6]]), grid([[11.6, 14.2], [17.2, 19.8], [22.8, 25.4]], [[15.6, 21.8]]), grid([[2.6, 7], [30, 34.4]], [[5.8, 11]])];
  plasterWall(house, [0, wide, foot, 26.4], body, [...wings, ...middle, ...lower], [[16, 21, foot, 11.4], [10, 15, 5.2, 11.4], [22, 27, 5.2, 11.4]]);
  wings.forEach((hole) => windowAt(house, hole, look));
  middle.forEach((hole) => windowAt(house, hole, { ...look, arch: 1.3 }));
  lower.forEach((hole) => windowAt(house, hole, { ...look, arch: 1.5, lights: [5, 2] }));
  plinth(house, 1.5, 0xcbb994, [[15.4, 21.6, foot, 11.4]]);
  band(house, [[0, 0], [wide, 0]], BELT, 13, soft);
  // 三個拱的門廊：柱子與矮牆都有厚度，後面是大門與兩扇窗。
  for (const [x0, x1, low] of [[10, 15, 5.2], [16, 21, foot], [22, 27, 5.2]] as const) {
    parts.stucco.push(...archFill(arc(x0, x1, 8.4, 2.5, detail === 'low' ? 6 : 14), 11.4, 0, 0.9, body), ...archJambs([x0, x1], [low, 8.4], 0, 0.9, body));
  }
  for (const [x0, x1] of [[10, 15], [22, 27]] as const) {
    parts.stucco.push(only(block(x0, x1, foot, 5.2, -0.9, 0, body), 'back'));
    parts.stone.push(slab(x0, x1, 5.2, 5.45, -1, 0.16, tile));
  }
  parts.stucco.push(...[15, 21].map((x) => only(block(x, x + 1, foot, 11.4, -0.9, 0, body), 'back')));
  const treads = entrance(house, entry);
  frontDoor(house, door, -5.6, { color: wood, trim: soft, glass: 3.4 });
  facet(house, [0, -5.6], [wide, -5.6], (side) => rooms.forEach((hole) => windowAt(side, hole, look)));
  [15.6, 21.4].forEach((x) => stepWall(house, x - 0.4, x + 0.4, treads, body));
  // 弧形的女兒牆：兩肩往內凹，正中一段圓弧、一扇圓窗。
  const steps = detail === 'low' ? 4 : 9;
  const shoulder: readonly Spot[] = [[0, 27.6], [9.4, 27.6], ...spread(0, Math.PI / 2, steps).map((angle): Spot => [9.4 + 3 * Math.sin(angle), top - 0.8 - 1.6 * Math.cos(angle)])];
  const outline = [...shoulder, ...arc(13.2, 23.8, top - 0.8, 2.6, steps * 2), ...shoulder.map(([x, y]): Spot => [wide - x, y]).reverse()];
  shapedParapet(parts, parts.stucco, outline, 26.4, 0, body, { height: 0.4, out: 0.24, color: soft }, rng);
  parts.trim.push(relief(circle(1.25, 14), [wide / 2, 28.6], 0.01, 0.35, soft), relief(circle(0.8, 14), [wide / 2, 28.6], 0.3, 0.08, 0x26332c));
  for (const x of [0.3, 27.6]) {
    clayTiles(house, [x, x + 9.1], [0, 26.6], [2.3, 24.8]);
    parts.stucco.push(extruded(x, x + 9.1, [[0, 24.6], [0, 26.4], [2.3, 24.78], [2.3, 24.6]], soft));
    [x + 0.8, x + 4.5, x + 8.2].forEach((at) => kneeBrace(house, at, 24.6, 1.8, wood));
  }
  ironBalcony(house, 15.4, 21.6, 15.2, 2, 0x2a2b2c);
  [15.5, 21.5].forEach((x) => lantern(house, x, 6.8, 0.02));
  addressPlate(parts, 2207, wide / 2, 12.03, 0.02);
  [13.8, 23.2].forEach((x) => pot(house, x, 1.2, 0.85, tile, 0x4f7040));
  meters(house, 28.6, 2);
  spout(house, 9.6, 24.6, shade(body, 0.92));
  flatRoof(house, { color: body, top: 27.4, tone: 0xb5a78f, cap: soft, front: -0.6 });
  roofThings(house, 25.4);
}
