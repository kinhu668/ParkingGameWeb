// 3-1 對街的 SEVEN PENCILS ART SUPPLY：三層的深紅磚倉庫改成的美術用品店。一樓四個拱、樓上四座兩層高的大拱嵌著鋼窗，
// 正面一座防火梯；轉角掛一枝兩層樓高的鉛筆。東邊的山牆比隔壁的咖啡店高出一大截，曬得到早上的太陽，漆著七枝褪色的鉛筆。
// 座標見 publicStreetKit.ts；這一棟在 x 8…50。
import { Vector3, type BufferGeometry } from 'three';
import { signText } from '../level/environmentSigns';
import { place, streaks, WEST, type AlleyParts } from './alleyKit';
import { face } from './interiorKit';
import { archHead, corbels } from './mainSouthKit';
import { post, solid, strip, type Shop, type Spot } from './nightNorthKit';
import { emblem, painted, reveals } from './northKit';
import { bar, block, only, polygons, prism, shade } from './partShapes';
import { spread } from './plazaStores';
import { escape } from './publicStreetIron';
import { darkRooms, DEPTH, facade, footing, grille, inset, ring, roof, steelSash } from './publicStreetKit';
import { lettering } from './signLetters';
import { electricalBox, glassDoor, gooseneck, panel, tube, wall, type Opening } from './storefrontKit';

export const PENCILS = { x0: 8, x1: 50, top: 40 } as const;
/** 一樓四個拱洞；第三個是門。 */
export const PENCIL_BAYS = [[10.6, 18.15], [20.35, 27.9], [30.1, 37.65], [39.85, 47.4]] as const;
const PIERS = [[8, 10.6], [18.15, 20.35], [27.9, 30.1], [37.65, 39.85], [47.4, 50]] as const;
const [BRICK, RING, COMMON, LIME, IRON, YELLOW] = [0x925442, 0x96583f, 0xa8644a, 0xb8aa8e, 0x2a2e30, 0xd59d23];
/** 一樓的拱：起拱、拱頂；玻璃退進去多深。 */
const PENCIL_SHOP = { spring: 9.4, crown: 10.6, glass: -1.05 } as const;
/** 門往裡退到這裡。 */
export const PENCIL_DOOR_Z = -3.6;
/** 樓上的大拱：二樓的窗、三樓的窗、起拱、拱頂。 */
const UPPER = { sill: 16.9, two: [17.2, 23.6], three: [27.1, 31.3], crown: 34.7, deep: 0.7 } as const;

const star = (radius: number): Spot[] =>
  spread(0, Math.PI * 2, 10)
    .slice(0, -1)
    .map((angle, index): Spot => [Math.sin(-angle) * radius * (index % 2 === 0 ? 1 : 0.42), Math.cos(angle) * radius * (index % 2 === 0 ? 1 : 0.42)]);

/** 一樓：磚墩、石腳、四個扁拱，拱裡是黑鐵的櫥窗；第三個拱往裡退，兩扇鉛筆黃的門。 */
function groundFloor(shop: Shop): void {
  const { parts, low } = shop;
  const { spring, crown, glass } = PENCIL_SHOP;
  const { x0, x1 } = PENCILS;
  const steps = low ? 6 : 12;
  parts.brick.push(wall([x0, x1, 0, 14.3], 0, BRICK, PENCIL_BAYS.map(([a, b]): Opening => [a, b, 0, crown]), 1.2));
  for (const [a, b] of PENCIL_BAYS) {
    parts.brick.push(archHead([a, b], spring, crown, 0, 1.2, BRICK, steps));
    parts.stone.push(ring(shop, [a, b], [spring, crown], 0.8, 0.07, [RING, shade(RING, 0.86)], [20, 8]));
  }
  for (const [a, b] of PIERS) {
    parts.stone.push(...footing(shop, [a, b, 1.7], -0.6, 0.12, 0x9a9180), solid(a - (a > x0 ? 0.08 : 0), b + (b < x1 ? 0.08 : 0), 9, 9.45, -0.5, 0.11, LIME));
  }
  for (const [index, [a, b]] of PENCIL_BAYS.entries()) {
    const isDoor = index === 2;
    const z = isDoor ? PENCIL_DOOR_Z : glass;
    if (isDoor) {
      // 往裡退的門口：兩旁與天花板。
      parts.trim.push(reveals([a, b, 0, crown], -1.2, -1.2 - z, IRON));
      parts.stone.push(only(block(a, b, 0, 0.04, z, 0, 0xa79c88), 'up'));
    } else {
      parts.stone.push(strip(a, b, 0, 0.35, z - 0.2, z + 0.35, 0x8a8273));
      parts.trim.push(strip(a, b, 0.35, 1.75, z - 0.2, z + 0.16, IRON), strip(a, b, 1.75, 1.92, z - 0.2, z + 0.34, shade(IRON, 1.3)));
      for (const x of low ? [] : spread(a, b, 3).slice(0, -1)) {
        parts.trim.push(solid(x + 0.35, x + (b - a) / 3 - 0.35, 0.65, 1.5, z + 0.16, z + 0.2, shade(IRON, 1.35)));
      }
      steelSash(shop, { hole: [a, b, 1.92, 8.3], z, columns: 3, rows: 1, color: IRON });
    }
    // 門與櫥窗上面都有一排小格的氣窗，跟著拱彎。
    parts.trim.push(strip(a, b, 8.2, 8.5, z - 0.1, z + 0.14, IRON));
    if (!isDoor) {
      steelSash(shop, { hole: [a, b, 8.5, spring], z, columns: low ? 3 : 6, rows: 1, color: IRON, arch: crown - spring });
    }
  }
  // 門。
  const [a, b] = PENCIL_BAYS[2];
  const [z, middle] = [PENCIL_DOOR_Z, (a + b) / 2];
  steelSash(shop, { hole: [a, b, 7.4, crown], z, columns: 4, rows: 1, color: IRON });
  for (const [left, right, handle] of [[a + 0.9, middle, middle - 0.42], [middle, b - 0.9, middle + 0.42]] as const) {
    glassDoor(parts, left, right, 7.3, z, YELLOW, handle);
  }
  parts.trim.push(post(a, a + 0.9, 0, 7.4, z - 0.1, z + 0.08, IRON), post(b - 0.9, b, 0, 7.4, z - 0.1, z + 0.08, IRON));
}

/** 樓上：四座兩層高的拱，中間夾著磚的腰牆與固定樓板的鐵星；窗裡是倉庫與畫室。 */
function upperFloors(shop: Shop): void {
  const { parts, low, options: { detail } } = shop;
  const { x0, x1, top } = PENCILS;
  const { sill, two, three, crown, deep } = UPPER;
  const spring = three[1];
  const holes = PENCIL_BAYS.map(([a, b]) => [a + 0.4, b - 0.4] as const);
  parts.brick.push(wall([x0, x1, 14.3, 35.6], 0, BRICK, holes.map(([a, b]): Opening => [a, b, sill, crown]), deep));
  const vents = [[1, 1, 2, 2, 0.9], undefined, [1, 0, 2, 2, 0.6], undefined] as const;
  const blinds = [0.18, 0.5, 0, 0.32];
  for (const [index, [a, b]] of holes.entries()) {
    const middle = (a + b) / 2;
    parts.brick.push(
      archHead([a, b], spring, crown, 0, deep, BRICK, low ? 7 : 16),
      only(block(a, b, two[1], three[0] - 0.35, -deep - 0.1, -0.3, shade(BRICK, 0.94)), 'front', 'up', 'down'),
    );
    parts.stone.push(ring(shop, [a, b], [spring, crown], 0.85, 0.08, [RING, shade(RING, 0.86)], [24, 9]), solid(a - 0.25, b + 0.25, sill - 0.36, sill, -0.3, 0.24, LIME), strip(a, b, three[0] - 0.36, three[0], -deep, -0.1, LIME));
    parts.metal.push(emblem(star(0.62), [middle, 25.2], -0.3, 0.12, 0x3a3532, detail));
    const [low2, high2] = two;
    const vent = vents[index];
    steelSash(shop, { hole: [a, b, sill, high2], z: -deep, columns: 4, rows: low ? 2 : 4, color: IRON, ...(vent === undefined ? {} : { vent }) });
    steelSash(shop, { hole: [a, b, three[0], spring], z: -deep, columns: 4, rows: low ? 2 : 3, color: IRON, arch: crown - spring, ...(index === 3 ? { vent: [1, 0, 2, 2, 0.8] as const } : {}) });
    const drop = (blinds[index] ?? 0) * (high2 - low2);
    parts.inside.push(...(drop > 0 ? [face(a, b, high2 - drop, high2, -deep - 0.35, 0x8d8063), face(a, b, high2 - drop, high2 - drop + 0.12, -deep - 0.33, 0x4a4234)] : []));
  }
  // 倉庫的紙箱、畫室靠窗的畫布：每一格不一樣。
  const things: readonly (readonly [x0: number, x1: number, y0: number, y1: number, color: number])[] = [
    [11.6, 13.4, 17, 19, 0x7d6242], [13.6, 14.9, 17, 18.3, 0x8d7250], [21.4, 23.6, 17, 18.6, 0x75593a], [31, 32.2, 17, 20.4, 0x5b6a63], [32.6, 35.4, 17, 18.2, 0x86694a],
    [11.7, 14.3, 27.2, 30.6, 0xc7bca2], [11.95, 14.05, 27.5, 28.9, 0x4f6f74], [11.95, 14.05, 28.9, 30.35, 0xc08a4a],
    [15.2, 17, 27.2, 29.4, 0x9f4a36], [31.2, 33, 27.2, 29.8, 0xb9ae95], [31.4, 32.8, 27.5, 29.5, 0x6b7f56], [41, 41.9, 27.2, 31, 0x4c6b45], [44.9, 46.5, 27.2, 28.6, 0x5a4a3a],
  ];
  parts.inside.push(...things.map(([a, b, c, d, color], index) => face(a, b, c, d, -2 + 0.02 * index, shade(color, 0.62))));
  darkRooms(shop, [x0 + 0.3, x1 - 0.3, sill - 0.4, crown + 0.4], -2.6);

  // 簷口：石頭的腰帶、一排磚牛腿、往外疊三層的磚。
  parts.stone.push(solid(x0, x1, 14.3, 14.75, -0.1, 0.22, LIME));
  const color = shade(BRICK, 1.04);
  parts.brick.push(
    corbels(spread(x0 + 1, x1 - 1, low ? 12 : 25), [35.9, 37], 0, 0.3, low ? 1.1 : 0.7, color),
    solid(x0, x1, 37, 37.45, -0.1, 0.32, color),
    solid(x0, x1, 37.45, 37.9, -0.1, 0.42, shade(color, 1.05)),
    panel(x0, x1, 35.6, top - 0.5, 0, BRICK),
  );
}

/** 掛在轉角磚墩上的鉛筆：六角的筆身、削尖的木頭、筆芯朝下，上面是鐵箍與橡皮擦。 */
function pencilSign({ parts, low }: Shop): void {
  const [x, z, radius] = [9.35, 1.55, 0.78];
  const ring = (size: number): (readonly [number, number])[] => spread(0, Math.PI * 2, 6).slice(0, -1).map((angle) => [x + Math.sin(angle) * size, z + Math.cos(angle) * size] as const);
  const cone = (from: number, to: number, small: number, big: number, color: number): BufferGeometry => {
    const [under, over] = [ring(small), ring(big)];
    return polygons(
      under.map(([ax, az], index) => {
        const [bx, bz] = under[(index + 1) % 6] ?? [ax, az];
        const [cx, cz] = over[(index + 1) % 6] ?? [ax, az];
        const [dx, dz] = over[index] ?? [ax, az];
        return [new Vector3(ax, from, az), new Vector3(bx, from, bz), new Vector3(cx, to, cz), new Vector3(dx, to, dz)];
      }),
      under.map((_, index) => shade(color, [1, 0.86, 0.96, 1.04, 0.9, 1.06][index] ?? 1)),
    );
  };
  parts.trim.push(
    cone(16.6, 17.4, 0.04, 0.24, 0x2f4257),
    cone(17.4, 19.4, 0.24, radius, 0xd8b483),
    cone(19.4, 28, radius, radius, YELLOW),
    ...(low ? [] : [cone(26.4, 26.7, radius + 0.015, radius + 0.015, 0x3a5b46), cone(26.9, 27, radius + 0.015, radius + 0.015, 0xe8d9ae)]),
  );
  parts.metal.push(cone(28, 29.1, radius + 0.05, radius + 0.05, 0xb3b0a4), ...(low ? [] : [28.25, 28.75].map((y) => cone(y, y + 0.12, radius + 0.1, radius + 0.1, 0x8f8b80))));
  parts.matte.push(prism(ring(radius * 0.96), 29.1, 30.1, 0xc98379));
  for (const y of [20.6, 27.2]) {
    parts.metal.push(
      only(bar([x - 0.35, y, 0], [x - 0.35, y, z], 0.14, IRON), 'left', 'right', 'up', 'down'),
      only(bar([x + 0.35, y, 0], [x + 0.35, y, z], 0.14, IRON), 'left', 'right', 'up', 'down'),
      cone(y - 0.12, y + 0.12, radius + 0.05, radius + 0.05, IRON),
      solid(x - 0.6, x + 0.6, y - 0.35, y + 0.35, 0, 0.08, IRON),
    );
  }
}

/** 山牆上的七枝鉛筆：漆褪了色，磚縫透得出來。u 是本地的 x（往街上是正的）。 */
function mural(side: AlleyParts, low: boolean): void {
  const rect = (a: number, b: number, c: number, d: number): Spot[] => [[a, c], [b, c], [b, d], [a, d]];
  const coat = (faces: readonly Spot[][], lift: number, color: number, cover: number): void => {
    side.stains.push(painted(faces, lift, color, cover));
  };
  // 底色的上緣一段高一段低：以前刷到梯子搆得到的地方。
  const field = low ? [rect(-27.2, -1.5, 13.6, 37)] : spread(-27.2, -1.5, 14).slice(0, -1).map((a, index) => rect(a, a + 25.7 / 14, 13.6, 36.7 + 0.35 * Math.sin(index * 2.4)));
  coat(field, 0, 0x3b6772, 0.8);
  const pencils = [[0x9a4a86, 34], [0x2f6d9c, 35.3], [0x3f8a5c, 33.5], [0xe0b83a, 35.9], [0xdc7f2c, 34.4], [0xc23f34, 35.6], [0xe9e1cd, 33.9]] as const;
  for (const [index, [color, tip]] of pencils.entries()) {
    const [middle, half] = [-24.9 + index * 3.52, 1.28];
    const [left, right] = [middle - half, middle + half];
    const [neck, lead] = [tip - 4.4, tip - 1.25];
    const third = (half * 2) / 3;
    const wave = (from: number): Spot[] => spread(0, Math.PI, low ? 2 : 6).map((angle): Spot => [from + third / 2 + (Math.cos(angle) * third) / 2, neck + Math.sin(angle) * 0.62]);
    coat([[[left, neck], [right, neck], [middle + 0.36, lead], [middle - 0.36, lead]]], 0.02, 0xdcc096, 0.9);
    coat([[[middle + 0.2, neck], [right, neck], [middle + 0.36, lead], [middle + 0.05, lead]]], 0.04, 0xb99a6e, 0.6);
    coat([[[middle - 0.36, lead], [middle + 0.36, lead], [middle, tip]]], 0.02, shade(color, 0.86), 0.92);
    for (const [facet, light] of [0.86, 1.06, 0.72].entries()) {
      const from = left + facet * third;
      coat([rect(from, from + third, 13.6, neck), wave(from)], 0.06, shade(color, light), 0.9);
    }
  }
}

/** 東邊的山牆：一般的紅磚，砌起來的舊窗、以前隔壁屋頂留下的瀝青線、牆腳的泛水鐵皮。 */
function partyWall(shop: Shop): void {
  const { low, options: { detail } } = shop;
  place(shop.parts, WEST, PENCILS.x0, 0, (side) => {
    const old: readonly Opening[] = [[-47, -43.2, 19.4, 25.6], [-39.4, -35.6, 19.4, 25.6], [-47, -43.2, 29, 34.6], [-39.4, -35.6, 29, 34.6]];
    side.brick.push(facade(shop, [-DEPTH, 0, 0, PENCILS.top - 0.5], COMMON, old, 0.32));
    for (const [index, [a, b, c, d]] of old.entries()) {
      side.brick.push(panel(a, b, c, d, -inset(shop, 0.32), [0xb07a5e, 0x9c5f4a, 0xb8876c, 0xa36b52][index] ?? COMMON));
      side.stone.push(solid(a - 0.25, b + 0.25, c - 0.34, c, -0.3, 0.14, 0xa79a80));
      side.brick.push(solid(a - 0.3, b + 0.3, d, d + 0.75, 0, 0.05, shade(COMMON, 0.8)));
    }
    mural(side, low);
    side.stains.push(
      painted([[[-49, 23.4], [-28.4, 17.6], [-28.4, 18], [-49, 23.8]]], 0, 0x2b2725, 0.62),
      ...([[-45, 4, 19, 5], [-37.5, 4, 19, 5], [-45, 4, 28.6, 3], [-33, 9, 39.2, 9], [-14, 22, 39.2, 12], [-5, 6, 36, 6]] as const).map(([x, width, y, count], index) => streaks(detail)(x, width, y, count, 5 + index, 0.1, 900 + index)),
    );
    // 固定樓板的鐵星、冷凝水管、屋頂邊的泛水。
    side.metal.push(...(low ? [] : [...[-31.6, -20, -10.4].map((x) => emblem(star(0.6), [x, 38], 0.12, 0.1, 0x3a3532, detail)), solid(-33.4, -33.1, 13.6, 30, 0, 0.22, 0x8f8f88), solid(-33.55, -32.95, 29.6, 30.4, 0, 0.32, 0x8f8f88)]));
    side.trim.push(solid(-DEPTH, 0, 13.6, 14.5, 0, 0.09, 0x8a8c88));
    grille({ ...shop, parts: side }, -30.2, 31, 0, 1.6, 1.6, 0x7a736a);
  });
}

export function pencils(shop: Shop): void {
  const { parts, low, options: { detail, lampsLit } } = shop;
  const { x0, x1, top } = PENCILS;
  groundFloor(shop);
  upperFloors(shop);
  partyWall(shop);
  pencilSign(shop);
  // 店名一個字一個字站在槽鋼上。
  parts.trim.push(solid(14.6, 43.4, 11.72, 11.95, 0.14, 0.6, IRON), ...[17, 25, 33, 41].map((x) => solid(x - 0.1, x + 0.1, 11.5, 11.72, 0, 0.5, IRON)));
  parts.letters.push(lettering(signText('parking_garage', 'SEVEN PENCILS ART SUPPLY'), { x: 29, y: 11.95, z: 0.24, height: 1.6, depth: 0.24, color: 0xd3c29a }, detail));
  escape(shop, { lower: [26.5, 39, 17], upper: [24.5, 31, 26.75], roofY: top, bars: 'high', from: -1 });
  for (const x of low ? [] : [14.4, 24, 34, 43.6]) {
    gooseneck(parts, x, 15.3, 0.1, lampsLit, detail);
  }
  // 磚墩上：消防送水口、電表。
  parts.steel.push(...[-0.32, 0.32].map((dx) => tube(0.2, 0.2, 0.42, 0, 0, 0, 0xc9a55a, low ? 6 : 10).rotateX(Math.PI / 2).translate(19.25 + dx, 2.6, 0.05)));
  parts.trim.push(solid(18.55, 19.95, 2.25, 2.95, 0, 0.06, 0x9b2f25));
  if (!low) {
    electricalBox(parts, 48.9, 3.4, 0, 14.3);
  }
  parts.stains.push(...PENCIL_BAYS.map(([a, b], index) => streaks(detail)((a + b) / 2, b - a, UPPER.sill - 0.36, 6, 2, 0, 700 + index)), streaks(detail)(29, 41, 35.6, 14, 4, 0, 720));
  roof(shop, parts.brick, { sides: ['back'], x0, x1, back: -DEPTH, front: 0, base: 0, top, deck: 37, color: COMMON, tone: 0x9d9a90, cap: { height: 0.5, out: 0.14, color: 0xa99c82 }, units: [[21, -24, 8]], vents: [[38, -20, 0.8], [31, -36, 0.45], [13, -40, 0.45]] });
}
