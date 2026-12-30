// 4-5 餐廳街南排：酒吧（WINE BAR），出口的斜對面。鼠尾草綠的灰泥樓，兩層壁柱、三個大圓拱，樓上的窗戴著三角與弧形的山花，屋頂是一圈石欄杆。
// 單位是英尺；朝 +Z 做（擺上街的時候整排轉 180 度，本地的 +x 是西邊）。
import { Vector3, type BufferGeometry } from 'three';
import { turned } from './alleyKit';
import { blade, COMMON_BRICK, cornice, dentils, fascia, flat, LAMP_OUT, LAMP_UP, massOf, sill, type Home, type House } from './diningKit';
import { beams, bottleWall, chunk, counter, pendantRow, picture, stool, tableCandle, wineRack } from './diningRoomKit';
import { archHead, between, fanlight } from './mainSouthKit';
import { cutout, oval, rim, type Shop } from './nightNorthKit';
import { chamber, emptyRoom, furnish, panelDoor, post, rail, sash, slab, spread, wallLantern } from './nightSouthKit';
import { block, only, polygons, shade } from './partShapes';
import type { Spot } from './plazaStores';
import { facade, footing, ring, roof } from './publicStreetKit';
import { pottedShrub, type Opening } from './storefrontKit';

const [X0, X1, TOP] = [-110, -78, 28.6];
const WALL = 0x8f9d84;
const STONE = 0xc3bea2;
const PAINT = 0x33403a;
const GOLD = 0xe9d9a8;
const BAYS = [-103.9, -94, -84.1] as const;
const COLUMNS = [-109, -98.95, -89.05, -79] as const;
const [HALF, SPRING, CROWN] = [3.3, 7.1, 10.4];
const BAND = [11.5, 14.3] as const;
const mass = massOf(X0, X1, TOP);

function interior({ parts, options }: Shop): void {
  const room = emptyRoom(options, 0x91e5);
  const { low, solid } = room;
  const [back, ceiling] = [-15, 11.2];
  chamber(room, [X0 + 0.6, X1 - 0.6, 0, ceiling], [back, -0.75], 0x5a4334, 0x8a5a4a, 0xa89272);
  beams(room, [X0 + 0.6, X1 - 0.6], [back, -0.9], ceiling, 5, 0x3a2c22);
  // 一整面透光的酒牆，前面是長吧台與高腳凳。
  bottleWall(room, [-107.6, -80.4], low ? [4, 6.2] : [3.9, 5.3, 6.7, 8.1], back + 0.6, 0x5a3a24, [1.45, 0.72, 0.2]);
  counter(room, [-107, -83], [back + 3.2, back + 4.8], 3.6, 0x4a3226, 0xc9b896);
  for (const x of spread(-105.6, -84.4, low ? 4 : 8)) {
    stool(room, x, back + 5.9, 0x7a2f2a, 0x9a7a4a);
  }
  wineRack(room, [-109.2, -107.8], [0.3, 9], back + 0.55, 0x5a3a24);
  // 窗邊的小高桌，一桌一根蠟燭。
  for (const x of [-105.6, -101.8, -86.2, -81.9]) {
    solid.push(turned([[0.6, 0], [0.08, 0.14], [0.08, 3.4], [1.05, 3.42], [1.05, 3.52], [0.01, 3.52]], x, 0, -3.2, 0x5f4431, room.sides));
    stool(room, x - 1.2, -3.9, 0x7a2f2a, 0x9a7a4a);
    stool(room, x + 1.1, -4.1, 0x7a2f2a, 0x9a7a4a);
    tableCandle(room, x, 3.52, -3.2);
  }
  // 東牆上的兩幅大畫，從西邊開過來看得到。
  for (const [index, z] of [-5, -9.6].entries()) {
    const art = emptyRoom(options, 70 + index);
    picture(art, 0, 6.6, 0, [3, 3.8], 0xb08a4a, [0x6a2a2a, 0xc09a5a, 0x3a4a3a]);
    solid.push(...art.solid.map((piece) => piece.rotateY(Math.PI / 2).translate(X0 + 0.62, 0, z)));
  }
  solid.push(chunk(-84.6, -83.4, 3.6, 4.5, back + 3.6, back + 4.4, 0x2f2a26));
  const lamps = [-104.6, -99.2, -93.8, -88.4];
  pendantRow(room, lamps, 7, back + 4.4, 0.4, ceiling, 0xb08a4a, [3.6, 2, 0.72]);
  furnish(parts, room, [
    ...lamps.map((x) => ({ at: [x, 6.7, back + 4.6] as const, light: [1.8, 1.02, 0.42] as const, reach: 4.6 })),
    { at: [-94, 6, back + 1.6], light: [1.5, 0.82, 0.3], reach: 7 },
    { at: [-104, 8, -4], light: [1.35, 0.76, 0.32], reach: 5 },
    { at: [-84, 8, -4], light: [1.35, 0.76, 0.32], reach: 5 },
  ]);
}

/** 三個大拱：中間是雙開的門，兩旁是到膝蓋高的窗。 */
function arches(shop: Shop): void {
  const { parts, low, options: { detail } } = shop;
  const z = -0.5;
  for (const [index, x] of BAYS.entries()) {
    const span: Spot = [x - HALF, x + HALF];
    parts.stucco.push(archHead(span, SPRING, CROWN, 0, 0.55, WALL, low ? 6 : 16));
    parts.stone.push(ring(shop, span, [SPRING, CROWN - 0.04], 0.62, 0.16, [STONE, shade(STONE, 0.94), shade(STONE, 1.03)], [15, 5]), slab(x - 0.36, x + 0.36, CROWN - 0.2, CROWN + 0.95, 0.02, 0.32, shade(STONE, 1.04)));
    fanlight(parts, span, SPRING, CROWN - SPRING - 0.06, z, PAINT, detail);
    if (index === 1) {
      parts.stone.push(only(block(...span, 0, 0.12, -1, 0, 0xa09a86), 'up', 'front'));
      for (const side of [-1, 1]) {
        const door: Spot = side < 0 ? [x - 2.3, x] : [x, x + 2.3];
        panelDoor(parts, door, SPRING - 0.1, z, PAINT, x + side * 0.3);
        const [a, b] = side < 0 ? [span[0], x - 2.3] : [x + 2.3, span[1]];
        parts.trim.push(rail(a, b, 0.1, 2.2, z - 0.1, z + 0.08, PAINT), slab(a + 0.24, b - 0.24, 0.6, 1.8, z + 0.08, z + 0.12, shade(PAINT, 1.3)));
        sash(parts, z, [a + 0.07, b - 0.07], [2.2, SPRING - 0.1], PAINT, 0.14, 0.24, low);
      }
    } else {
      parts.stone.push(rail(...span, 0, 1.7, -0.6, -0.16, shade(STONE, 0.9)), slab(span[0] - 0.12, span[1] + 0.12, 1.7, 1.92, -0.6, 0.2, STONE));
      sash(parts, z, spread(span[0] + 0.08, span[1] - 0.08, 3), [1.98, SPRING - 0.1], PAINT, 0.16, 0.26, low);
    }
  }
}

/** 一根壁柱：柱礎、柱身、柱頭；from、to 是頭尾的高度。 */
function pilaster({ parts, low }: Shop, x: number, [from, to]: Spot, half: number, out: number): void {
  const shaft = (wide: number, y0: number, y1: number, deep: number, tone: number): BufferGeometry => slab(x - wide, x + wide, y0, y1, 0, deep, shade(STONE, tone));
  parts.stone.push(shaft(half, from + 0.5, to - 0.8, out, 1), shaft(half + 0.12, from, from + 0.5, out + 0.12, 0.94), shaft(half + 0.05, to - 0.8, to - 0.62, out + 0.06, 0.98), shaft(half + 0.14, to - 0.42, to, out + 0.16, 1.04), shaft(half, to - 0.62, to - 0.42, out, 0.92));
  if (!low) {
    // 柱身中間凹進去的一長條。
    parts.stone.push(polygons([[new Vector3(x - half + 0.26, from + 1, out + 0.02), new Vector3(x + half - 0.26, from + 1, out + 0.02), new Vector3(x + half - 0.26, to - 1.3, out + 0.02), new Vector3(x - half + 0.26, to - 1.3, out + 0.02)]], shade(STONE, 0.82)));
  }
}

/** 窗頂的山花：三角的或弧形的。 */
function pediment({ parts, low }: Shop, x: number, y: number, half: number, rise: number, curved: boolean): void {
  const outline = (scale: number): Spot[] => (curved ? oval(x, y, half * scale, rise * scale, 0, 180, low ? 4 : 11) : [[x + half * scale, y], [x, y + rise * scale], [x - half * scale, y]]);
  const [outer, inner] = [outline(1), outline(0.74)];
  parts.stone.push(cutout(inner, 0.18, shade(STONE, 0.84)), polygons(between([...inner].reverse(), [...outer].reverse(), 0.5), shade(STONE, 1.04)), rim(outer, 0, 0.5, STONE), cornice([x - half - 0.1, x + half + 0.1], [[0, y - 0.5], [0.2, y - 0.44], [0.52, y - 0.12], [0.52, y + 0.02], [0, y + 0.04]], shade(STONE, 1.02)));
}

function upstairs(shop: Shop): void {
  const { parts } = shop;
  const [y0, y1, half] = [16.1, 21, 1.75];
  parts.stucco.push(facade(shop, [X0, X1, BAND[1], 24], WALL, BAYS.map((x): Opening => [x - half, x + half, y0, y1]), 0.42));
  const lives: readonly Home[] = ['lamp', 'dark', 'blind'];
  for (const [index, x] of BAYS.entries()) {
    flat(shop, { hole: [x - half, x + half, y0, y1], life: lives[index] ?? 'dark', frame: PAINT, columns: 2, tint: [1, 0.95, 0.84], curtain: [0xb0806a, 0xb8b4a4, 0xd8c8a0][index] ?? 0xb0806a });
    parts.stone.push(...[-1, 1].map((side) => slab(Math.min(x + side * half, x + side * (half + 0.42)), Math.max(x + side * half, x + side * (half + 0.42)), y0, y1, 0, 0.16, STONE)), slab(x - half - 0.42, x + half + 0.42, y1, y1 + 0.5, 0, 0.16, STONE), sill(shop, [x - half - 0.2, x + half + 0.2], y0, shade(STONE, 0.96), 0.36));
    parts.stone.push(...[-1, 1].map((side) => slab(x + side * (half + 0.1) - 0.2, x + side * (half + 0.1) + 0.2, y0 - 0.95, y0 - 0.34, 0, 0.24, shade(STONE, 0.92))));
    pediment(shop, x, y1 + 0.98, half + 0.62, index === 1 ? 1.15 : 0.95, index !== 1);
  }
  for (const x of COLUMNS) {
    pilaster(shop, x, [BAND[1] + 0.2, 23.1], 0.74, 0.3);
  }
  // 大簷口：齒飾、挑出來的托座與線腳。
  parts.stone.push(
    slab(X0, X1, 23.1, 24, 0, 0.34, shade(STONE, 0.97)),
    dentils(shop, [X0 + 1.8, X1 - 1.8], 0.62, [24.02, 24.34], 0.5, 0.32, STONE),
    dentils(shop, [X0 + 2, X1 - 2], 1.75, [24.42, 24.92], 1.35, 0.5, shade(STONE, 0.95)),
    cornice([X0, X1], [[0, 24], [0.36, 24.02], [0.36, 24.36], [0.56, 24.4], [0.56, 24.92], [1.55, 24.94], [1.55, 25.2], [1.85, 25.46], [1.85, 25.6], [0, 25.78]], [STONE, shade(STONE, 0.86), STONE, shade(STONE, 0.9), shade(STONE, 0.8), STONE, shade(STONE, 1.05), shade(STONE, 0.9), 0x9a9a86]),
  );
}

/** 屋頂前緣的石欄杆：墩子、一支一支的瓶形欄杆、壓頂，四個墩子上各一顆石球。 */
function balustrade({ parts, low }: Shop): void {
  const [y0, y1, z0, z1] = [25.7, 28, -1.05, -0.35];
  const stone = (x0: number, x1: number, a: number, b: number, tone: number, more = 0): BufferGeometry => only(block(x0, x1, a, b, z0 - more, z1 + more, shade(STONE, tone)), 'front', 'back', 'left', 'right', 'up', 'down');
  parts.stone.push(stone(X0, X1, y0, y0 + 0.4, 0.95), stone(X0, X1, y1 - 0.36, y1, 1.03, 0.1));
  for (const [index, x] of COLUMNS.entries()) {
    parts.stone.push(stone(x - 0.8, x + 0.8, y0 + 0.4, y1 - 0.36, 1), turned([[0.3, 0], [0.16, 0.16], [0.4, 0.42], [0.48, 0.72], [0.38, 1.02], [0.02, 1.2]], x, y1, (z0 + z1) / 2, STONE, low ? 5 : 10));
    const next = COLUMNS[index + 1];
    for (const at of next === undefined ? [] : spread(x + 1.25, next - 1.25, low ? 4 : 9)) {
      parts.stone.push(low ? post(at - 0.14, at + 0.14, y0 + 0.4, y1 - 0.36, -0.8, -0.58, STONE) : turned([[0.13, 0], [0.2, 0.52], [0.08, 1.2], [0.17, 1.54]], at, y0 + 0.4, (z0 + z1) / 2, STONE, 6));
    }
  }
}

/** 門邊當桌子用的橡木桶：一片一片的桶板、鐵箍，上面兩杯酒與一根蠟燭。 */
function barrel({ parts, low }: Shop, x: number, z: number): void {
  const sides = low ? 8 : 16;
  const profile: readonly Spot[] = low ? [[0.94, 0], [1.16, 1.5], [0.94, 3]] : [[0.94, 0], [1.1, 0.7], [1.16, 1.5], [1.1, 2.3], [0.94, 3]];
  const at = (stave: number, [radius, y]: Spot): Vector3 => new Vector3(x + Math.sin((stave / sides) * Math.PI * 2) * radius, y, z + Math.cos((stave / sides) * Math.PI * 2) * radius);
  const [faces, colors]: [Vector3[][], number[]] = [[], []];
  for (let stave = 0; stave < sides; stave += 1) {
    for (const [row, high] of profile.slice(1).entries()) {
      const under = profile[row] ?? high;
      faces.push([at(stave, under), at(stave + 1, under), at(stave + 1, high), at(stave, high)]);
      colors.push(shade(0x8a623e, 0.82 + 0.09 * ((stave * 5) % 4)));
    }
  }
  parts.matte.push(polygons(faces, colors));
  parts.metal.push(...[0.24, 0.92, 2.02, 2.72].map((y) => turned([[1.05 + (y > 0.5 && y < 2.5 ? 0.12 : 0), y], [1.05 + (y > 0.5 && y < 2.5 ? 0.12 : 0), y + 0.13]], x, 0, z, 0x4a4640, sides)));
  parts.trim.push(turned([[1.2, 3], [1.2, 3.12], [0.01, 3.12]], x, 0, z, 0x6d4a30, sides));
}

function build(shop: Shop): void {
  const { parts, low, options } = shop;
  parts.stucco.push(facade({ ...shop, low: false }, [X0, X1, 0, BAND[0]], WALL, BAYS.map((x): Opening => [x - HALF, x + HALF, 0, CROWN]), 0.55));
  for (const [from, to] of [[X0, -107.2], [-100.6, -97.3], [-90.7, -87.4], [-80.8, X1]] as const) {
    parts.stone.push(...footing(shop, [from, to, 1.5], -0.5, 0.08, shade(STONE, 0.86)));
  }
  arches(shop);
  interior(shop);
  for (const x of COLUMNS) {
    pilaster(shop, x, [1.5, BAND[0]], 0.74, 0.3);
  }
  // 兩層之間的一道：招牌掛在這裡。
  parts.stucco.push(slab(X0, X1, BAND[0], BAND[1], 0, 0.3, WALL));
  parts.stone.push(cornice([X0, X1], [[0.3, BAND[0]], [0.44, BAND[0] + 0.06], [0.44, BAND[0] + 0.26], [0.3, BAND[0] + 0.32]], STONE), cornice([X0, X1], [[0.3, BAND[1] - 0.3], [0.52, BAND[1] - 0.18], [0.78, BAND[1] + 0.06], [0.78, BAND[1] + 0.2], [0, BAND[1] + 0.3]], [STONE, STONE, shade(STONE, 1.05), shade(STONE, 0.9)]));
  fascia(shop, { text: 'WINE BAR', box: [-101.6, -86.4, 11.94, 13.86], board: PAINT, ink: GOLD, height: 1.16, tracking: 0.5, lamps: low ? [-94] : [-98.6, -94, -89.4], z: 0.3 });
  for (const x of [COLUMNS[1], COLUMNS[2]]) {
    wallLantern(parts, x, 7.4, 0.32, options);
  }
  upstairs(shop);
  balustrade(shop);
  // 一杯紅酒。
  blade(shop, -79, 10, 2.1, spread(0, Math.PI * 2, low ? 10 : 24).slice(0, -1).map((angle): Spot => [1.05 * Math.cos(angle), 1.35 * Math.sin(angle)]), [PAINT, GOLD], () => [
    cutout([[-0.06, -0.86], [0.06, -0.86], [0.06, -0.1], [-0.06, -0.1]], 0.03, GOLD),
    cutout([[-0.36, -0.98], [0.36, -0.98], [0.3, -0.86], [-0.3, -0.86]], 0.03, GOLD),
    cutout([...oval(0, 0.32, 0.46, 0.5, 180, 360, low ? 6 : 12), [0.36, 0.92], [-0.36, 0.92]], 0.03, GOLD),
    cutout([...oval(0, 0.32, 0.36, 0.4, 180, 360, low ? 6 : 12)], 0.045, 0x8a2a30),
  ]);
  barrel(shop, -100.2, 1.75);
  barrel(shop, -87.6, 1.75);
  for (const x of [-97.9, -90.1]) {
    pottedShrub(parts, x, 1.15, 0.62, 0x4a4f4a, 0x5d7a45, options.detail, Math.round(x * 7));
  }
  const party: BufferGeometry[] = [];
  roof(shop, party, { x0: X0, x1: X1, back: mass.back, front: -1.05, base: 0, top: 27.4, deck: 25.7, color: COMMON_BRICK, cap: { height: 0.3, out: 0.06, color: 0x9a9184 }, sides: ['left', 'right', 'back'], tone: 0x9a958a, units: [[-98, -26, 7], [-86, -42, 6]], vents: [[-104, -14, 0.45], [-90, -12, 0.5]] });
  party.push(only(block(X0, X1, 0, 25.7, -1.1, 0, COMMON_BRICK), 'left', 'right'));
  parts.brick.push(...party);
}

export const wineBar: House = {
  build,
  blocks: [mass],
  solids: [mass],
  lights: [
    ...BAYS.map((x) => ({ at: [x, 5.6, 0.5] as const, facing: 180, size: [6, 7.4] as const, color: 0xffa04e, strength: 1.35 })),
    ...[COLUMNS[1], COLUMNS[2]].map((x) => ({ at: [x, 7.9, 1.15] as const, facing: 180, size: [0.5, 1] as const, color: 0xffb45e, strength: 0.45 })),
    { at: [-94, 13.86 + LAMP_UP - 0.1, 0.3 + LAMP_OUT], facing: 'down', size: [9.8, 0.8], color: 0xffc27c, strength: 0.7 },
    { at: [-94, 13.86 + LAMP_UP - 0.1, 0.1 + LAMP_OUT], facing: 0, size: [9.8, 0.8], color: 0xffc27c, strength: 0.7 },
  ],
};
