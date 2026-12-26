// 1-6 電影院的大廳與門口：玻璃大廳（店內在 cinemaLobby.ts）、流線型的立面、雨棚與直立的店名（cinemaSigns.ts）、門口的廣場（cinemaPlaza.ts）。
// 用關卡的座標（英尺），y = 0 是柏油。
import { CylinderGeometry, SphereGeometry, Vector3, type Group } from 'three';
import { signText } from '../level/environmentSigns';
import type { LightPanel } from '../render/lightBake';
import { BRASS, BRONZE, GRANITE, halfRound, IVORY, neonTube, OXBLOOD, sweep, type Station } from './cinemaKit';
import { cinemaLobby } from './cinemaLobby';
import { armLamp, posterCase } from './cinemaParking';
import { planters, redCarpet, ropeStands, sconce, ticketBooth } from './cinemaPlaza';
import { bladeSign, marquee } from './cinemaSigns';
import { glowing } from './interiorKit';
import { tinted } from './lotProps';
import { posterArt, type MovieTitle } from './moviePosters';
import { block, only } from './partShapes';
import { addParts, airConditioner, assembleBuilding, createParts, disc, glassDoor, glazing, joint, roofVent, shell, stain, wall, type BuildingBlock, type BuildingOptions, type Parts } from './storefrontKit';
import { shade } from './victorianHouse';

const LOBBY: BuildingBlock = { x0: 38, x1: 140, back: -120, front: -39, top: 30 };
const MARQUEE: BuildingBlock = { x0: 44, x1: 116, back: -39, front: -33, base: 15, top: 19 };
const BOOTH: BuildingBlock = { x0: 74, x1: 80, back: -37, front: -31, top: 9 };
/** 門口的廣場比柏油高。 */
const PLAZA_FT = 0.5;
/** 玻璃的左右、窗台、門的上緣、玻璃的上緣。 */
const GLASS = { x0: 42, x1: 118, sill: 1, door: 8.6, top: 13 } as const;
/** 一排四扇門的左緣；門一扇 3 ft。 */
const DOORS = [60.5, 81.5] as const;
/** 牆上的壁燈、海報燈箱。 */
const SCONCES = [40, 120] as const;
const CASES = [{ x: 125.4, title: 'HONK IF YOU DARE' }, { x: 133.4, title: 'THREE POINT TURN' }] as const satisfies readonly { x: number; title: MovieTitle }[];

/** 擋光的盒子：與畫出來的一樣大。 */
export const CINEMA_FRONT_SOLIDS: readonly BuildingBlock[] = [LOBBY, MARQUEE, BOOTH];
/** 燈具在這些位置。 */
export const CINEMA_FRONT_LIGHTS: readonly LightPanel[] = [
  // 雨棚底下滿滿的燈泡、雨棚正面與東西兩頭的片名看板。
  { at: [80, 14.8, -36], facing: 'down', size: [71, 5], color: 0xffc476, strength: 24 },
  { at: [80, 17, -32.8], facing: 180, size: [72, 4], color: 0xfff0d6, strength: 2.4 },
  { at: [43.8, 17, -36], facing: 270, size: [6, 4], color: 0xfff0d6, strength: 0.4 },
  { at: [116.2, 17, -36], facing: 90, size: [6, 4], color: 0xfff0d6, strength: 0.4 },
  // 雨棚頂上：立著的店名照紅後面的牆，一排往上照的小燈。
  { at: [80, 21.4, -34.8], facing: 0, size: [22, 3.4], color: 0xff4322, strength: 1.4 },
  { at: [80, 19.7, -35.9], facing: 'up', size: [36, 0.8], color: 0xffcf9a, strength: 9 },
  // 玻璃大廳、售票亭、壁燈與東邊牆上的海報。
  { at: [80, 7, -38.7], facing: 180, size: [76, 12], color: 0xffd3a0, strength: 4 },
  { at: [77, 6, -30.8], facing: 180, size: [5, 4], color: 0xffd9a8, strength: 0.3 },
  ...SCONCES.map((x): LightPanel => ({ at: [x, 7.4, -38.2], facing: 180, size: [0.9, 2.4], color: 0xffd0a0, strength: 0.4 })),
  ...CASES.map(({ x }): LightPanel => ({ at: [x, 5.7, -38.4], facing: 180, size: [4, 5.4], color: 0xffe2b8, strength: 0.3 })),
  // 直立的霓虹店名，兩面；影廳東牆上兩層樓高的海報。
  { at: [38.2, 30, -11.4], facing: 90, size: [3, 32], color: 0xff4a2a, strength: 1.4 },
  { at: [36.8, 30, -11.4], facing: 270, size: [3, 32], color: 0xff4a2a, strength: 1.4 },
  { at: [38.4, 23, -26], facing: 90, size: [20, 20], color: 0xffe0c0, strength: 1.8 },
];

const ALL_BUT_BACK = ['front', 'left', 'right', 'up', 'down'] as const;
const FACADE = 0xd2bb93;
/** 從正面的牆往外多遠。 */
const ahead = (ft: number): number => LOBBY.front + ft;

/** 影廳東牆上兩層樓高的海報：古銅色的框、上緣一排長桿燈。 */
function billboard(parts: Parts, title: MovieTitle, options: BuildingOptions): void {
  const unit = createParts();
  const [half, low, high, wide, deep] = [10, 13, 33, 0.5, 0.45];
  for (const [a, b, c, d] of [[-half, half, high - wide, high], [-half, half, low, low + wide], [-half, wide - half, low, high], [half - wide, half, low, high]] as const) {
    unit.trim.push(only(block(a, b, c, d, 0, deep, BRONZE), ...ALL_BUT_BACK), only(block(a + 0.14, b - 0.14, c + 0.14, d - 0.14, deep, deep + 0.05, BRASS), ...ALL_BUT_BACK));
  }
  unit.inside.push(posterArt(title, 2 * (half - wide), high - low - 2 * wide, 0, 1.1, options).translate(0, low + wide, 0.12));
  for (const x of [-7.6, -3.8, 0, 3.8, 7.6]) {
    armLamp(unit, x, high + 1.1, 0, 2.4, options);
  }
  addParts(parts, unit, (piece) => piece.rotateY(Math.PI / 2).translate(LOBBY.x0, 0, -26));
}

/** 中間的塔：一排直的圓稜，頂上往中間一階一階高起來，邊緣走一條海綠色的霓虹。 */
function crown(parts: Parts, options: BuildingOptions): void {
  const low = options.detail === 'low';
  const middle = (MARQUEE.x0 + MARQUEE.x1) / 2;
  const face = LOBBY.front + 0.5;
  const back = LOBBY.front - 1.2;
  /** 每一階的半寬與頂的高度。 */
  const steps = [[18.4, 29.4], [13.8, 31.6], [9.2, 33.8], [4.6, 36]] as const;
  for (const [index, [half, top]] of steps.entries()) {
    const from = steps[index - 1]?.[1] ?? MARQUEE.top;
    parts.stucco.push(only(block(middle - half, middle + half, from, top, back, face, IVORY), 'front', 'left', 'right', 'back'));
    // 壓頂只蓋露在外面的兩端；最高的那一階蓋滿。
    const inner = steps[index + 1]?.[0] ?? 0;
    for (const side of [-1, 1]) {
      const [a, b] = [middle + side * inner, middle + side * (half + 0.16)];
      parts.trim.push(only(block(Math.min(a, b), Math.max(a, b), top, top + 0.36, back - 0.1, face + 0.24, OXBLOOD), 'front', 'back', 'left', 'right', 'up', 'down'));
    }
  }
  const topAt = (x: number): number => Math.max(...steps.filter(([half]) => Math.abs(x) < half).map(([, top]) => top));
  const pitch = 2.3;
  for (let index = -8; index < 8; index += 1) {
    const x = (index + 0.5) * pitch;
    const top = topAt(x) - 1;
    parts.trim.push(
      tinted(new CylinderGeometry(0.62, 0.62, top - MARQUEE.top, low ? 3 : 10, 1, true, -Math.PI / 2, Math.PI).translate(middle + x, (MARQUEE.top + top) / 2, face), IVORY),
    );
    if (!low) {
      // 頂上收成圓的。
      parts.trim.push(tinted(new SphereGeometry(0.62, 10, 4, 0, Math.PI, 0, Math.PI / 2).translate(middle + x, top, face), IVORY));
    }
  }
  // 每一階的溝裡一條金色的直管。
  for (const x of [-13.8, -9.2, -4.6, 0, 4.6, 9.2, 13.8]) {
    parts.inside.push(neonTube([new Vector3(middle + x, MARQUEE.top + 4.6, face + 0.2), new Vector3(middle + x, topAt(x) - 0.9, face + 0.2)], 0.06, 'gold', options));
  }
  const half = steps.flatMap(([wide, top], index) => [[wide, steps[index - 1]?.[1] ?? MARQUEE.top + 0.6], [wide, top]] as const);
  const outline = [...half.map(([x, y]) => [-x, y] as const), ...half.map(([x, y]) => [x, y] as const).reverse()];
  parts.inside.push(neonTube(outline.map(([x, y]) => new Vector3(middle + x, y + 0.18, face + 0.32)), 0.075, 'sea', options));
}

/** 往外照的牆：花崗石的牆腳、灰泥、三道流線（中間夾著霓虹）、屋頂的機器。 */
function facade(parts: Parts, options: BuildingOptions): void {
  const { detail } = options;
  const low = detail === 'low';
  const { x0, x1, back, front, top } = LOBBY;
  const walls = [wall([x0, x1, 0, top - 0.8], front, FACADE, [[GLASS.x0, GLASS.x1, PLAZA_FT, GLASS.top]], 0.6)];
  shell(parts, walls, { x0, x1, back, front, base: 0, top, deck: 27.4, color: FACADE, cap: { height: 0.8, out: 0.24, color: IVORY } });
  parts.stucco.push(...walls);
  crown(parts, options);
  const line = (from: number, to: number): Station[] => [{ x: from, z: front, nx: 0, nz: 1 }, { x: to, z: front, nx: 0, nz: 1 }];
  for (const [from, to] of [[x0, 61.4], [98.6, x1]] as const) {
    for (const y of [22.4, 23.8, 25.2]) {
      parts.trim.push(sweep(line(from, to), halfRound(0, y, 0.26, low ? 2 : 5), OXBLOOD, true));
    }
    for (const y of [23.1, 24.5]) {
      parts.inside.push(neonTube([new Vector3(from + 0.3, y, front + 0.16), new Vector3(to - 0.3, y, front + 0.16)], 0.06, 'red', options));
    }
  }
  for (const x of [50, 110, 125]) {
    parts.stucco.push(joint(x - 0.04, x + 0.04, 19, top - 1, front, FACADE));
  }
  // 玻璃兩邊的牆：花崗石的牆腳與黃銅的收邊；玻璃上面是酒紅的琺瑯帶。
  for (const [from, to] of [[x0, GLASS.x0], [GLASS.x1, x1]] as const) {
    parts.enamel.push(only(block(from, to, 0, 2.6, front, front + 0.16, GRANITE), 'front', 'left', 'right', 'up'), sweep(line(from, to), halfRound(0.12, 2.6, 0.08, low ? 2 : 4), BRASS, true));
  }
  parts.enamel.push(only(block(x0, x1, GLASS.top, 15.4, front, front + 0.2, OXBLOOD), 'front', 'left', 'right', 'down', 'up'));
  for (const y of [13.12, 13.6, 14.08]) {
    parts.enamel.push(sweep(line(x0, x1), halfRound(0.18, y, 0.07, low ? 2 : 4), BRASS, true));
  }
  parts.stains.push(...[45, 57, 104, 118, 131].map((x, index) => stain(x, 4, top - 0.8, 5, 3, front, 610 + index)));
  airConditioner(parts, 116, 27.4, -76, 12, detail);
  for (const [x, z] of [[60, -52], [96, -58], [128, -48]] as const) {
    roofVent(parts, x, 27.4, z, 0.6, detail);
  }
}

/** 玻璃大廳：黃銅的框、兩組四扇的門、門旁的花崗石柱、窗台。 */
function glassFront(parts: Parts): void {
  const z = ahead(-0.25);
  const { x0, x1, sill, door, top } = GLASS;
  const [west, east] = DOORS;
  const windows = [[x0, 47.7, 53.3, 59], [72.5, 77, 81.5], [95, 102.7, 110.3, x1]];
  glazing(parts, z, [x0, 47.7, 53.3, 59, west, west + 6, west + 12, 77, east, east + 6, east + 12, 95, 102.7, 110.3, x1], [door, top], BRASS, 0.22);
  for (const xs of windows) {
    glazing(parts, z, xs, [sill, door], BRASS);
    const [from, to] = [xs[0] ?? x0, xs[xs.length - 1] ?? x1];
    parts.enamel.push(only(block(from, to, 0, sill, ahead(-0.55), ahead(0.12), GRANITE), 'front', 'up', 'left', 'right'));
  }
  const doors = createParts();
  for (const left of DOORS) {
    for (const [leaf, handle] of [2.62, 0.38, 2.62, 0.38].entries()) {
      const from = left + leaf * 3;
      glassDoor(doors, from + 0.04, from + 2.96, door - PLAZA_FT - 0.12, z, BRASS, from + handle);
    }
  }
  addParts(parts, doors, (piece) => piece.translate(0, PLAZA_FT, 0));
  // 門與窗之間的花崗石柱，鑲三條黃銅。
  for (const x of [59, 93.5]) {
    parts.enamel.push(only(block(x, x + 1.5, 0, top, ahead(-0.5), ahead(0.34), GRANITE), 'front', 'left', 'right'));
    for (const dx of [0.35, 0.75, 1.15]) {
      parts.enamel.push(only(block(x + dx - 0.05, x + dx + 0.05, 0.9, top - 0.1, ahead(0.34), ahead(0.4), BRASS), 'front', 'left', 'right'));
    }
  }
}

/** 雨棚頂上往上照的一排小燈。 */
function uplights(parts: Parts, { detail, lampsLit }: BuildingOptions): void {
  for (let x = 63; x < 98; x += 4.25) {
    parts.metal.push(only(block(x - 0.45, x + 0.45, MARQUEE.top, MARQUEE.top + 0.5, -36.2, -35.6, shade(BRONZE, 0.7)), 'front', 'back', 'left', 'right', 'up'));
    parts.inside.push(glowing(disc(0.24, x, MARQUEE.top + 0.52, -35.9, 0, detail === 'low' ? 5 : 10), lampsLit ? [3.6, 2.6, 1.4] : [0.5, 0.48, 0.42]));
  }
}

export function createCinemaFront(options: BuildingOptions): Group {
  const parts = createParts();
  const name = signText('open_lot', 'MOONDIAL');
  const feature = signText('open_lot', 'THE LAST PARKING SPOT') as MovieTitle;
  const posters = CASES.map(({ x, title }) => ({ x, title: signText('open_lot', title) as MovieTitle }));
  facade(parts, options);
  glassFront(parts);
  parts.inside.push(...cinemaLobby(options));
  uplights(parts, options);
  billboard(parts, feature, options);
  bladeSign(parts, name, options);
  const left = signText('open_lot', 'NIGHT OF THE SHOPPING CARTS');
  marquee(parts, MARQUEE, { name, nowPlaying: signText('open_lot', 'NOW PLAYING'), middle: feature, left, right: CASES[0].title }, options);

  ticketBooth(parts, BOOTH, PLAZA_FT, signText('open_lot', 'TICKETS'), options);
  redCarpet(parts, [73, 81, LOBBY.front, -21.1], PLAZA_FT, options);
  ropeStands(parts, [72.4, 81.6], [-24.4, -37.4], PLAZA_FT, options);
  planters(parts, [57, 97], options.detail === 'low' ? [50.5] : [50.5, 106.5], LOBBY.front, PLAZA_FT, options);
  const wallUnit = createParts();
  for (const x of SCONCES) {
    sconce(wallUnit, x, 6.2, 0, options);
  }
  for (const { x, title } of posters) {
    posterCase(wallUnit, x, 3, title, options);
  }
  addParts(parts, wallUnit, (piece) => piece.translate(0, 0, LOBBY.front));
  return assembleBuilding('cinemaFront', parts, { ...options, blocks: [LOBBY, MARQUEE] });
}
