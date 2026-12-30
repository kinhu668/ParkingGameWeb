// 4-5 餐廳前面的戶外座位：兩格路邊停車位上搭的木平台，與人行道一樣高；朝車的那一側與兩端是花箱，上面是掛燈串的木架，裡面四張小圓桌。
// 擺在基地上時不轉：本地座標的 −Z 是馬路、+Z 是人行道，y = 0 是柏油；木平台在 x ±16、z ±3 裡，兩頭 x ±19.75 各一塊擋車塊。單位是英尺。
import { Vector3, type Group } from 'three';
import { createRng, type Rng } from '../core/rng';
import type { LightPanel } from '../render/lightBake';
import { assembleAlley, blot, createAlleyParts, smear, type AlleyParts } from './alleyKit';
import { flowerBush } from './mainSouthKit';
import { BEAM, BOX, DECK, END_FACE, POST_Z, STREET_FACE, structure } from './diningParkletDeck';
import { climber, grassTuft, lavender, trailing } from './diningPlants';
import { bistroChair, bistroTable, candle, festoon, plate, TABLE_FT, wineGlass } from './diningSeats';
import { block, only, polygons, shade, type Point } from './partShapes';
import type { Spot } from './plazaStores';
import type { BuildingBlock, BuildingOptions } from './storefrontKit';

const TABLES_X = [-11.1, -3.75, 3.75, 11.1] as const;
const TABLE_Z = 0.55;
const OLIVE = 0x4f5f42;
/** 燈串掛在樑底下。 */
const STRING_Y = BEAM.low - 0.08;

/** 一整片燈串當作一片往下照的光，桌上的蠟燭很小，另外不算。 */
export const DINING_PARKLET_LIGHTS: readonly LightPanel[] = [{ at: [0, STRING_Y - 0.6, 0.2], facing: 'down', size: [29, 4.6], color: 0xffa85a, strength: 1.5 }];
/** 花箱擋光；木架與欄杆太細，不算。 */
export const DINING_PARKLET_SOLIDS: readonly BuildingBlock[] = [
  { x0: -15.45, x1: 15.45, front: -1.75, back: STREET_FACE, top: BOX.top },
  { x0: -END_FACE, x1: -14.66, front: 2.5, back: -1.69, top: BOX.top },
  { x0: 14.66, x1: END_FACE, front: 2.5, back: -1.69, top: BOX.top },
];

/** 花箱裡混種：一叢一叢輪著來，同一種不會連在一起；往馬路那一側垂下常春藤。每一叢都窄，葉尖不伸到車道上。 */
function planting(parts: AlleyParts, options: BuildingOptions, rng: Rng): void {
  const { detail } = options;
  const low = detail === 'low';
  const soil = BOX.soil;
  const bush = (at: Point, size: number, leaf: number, petals: readonly number[] = [], heads = 0): void => {
    // low 的葉片大，自己就往外多伸一截：朝車的那個方向先收窄。
    const slim = low ? size - 0.26 : size;
    const alongStreet = Math.abs(at[0]) < 15;
    flowerBush(parts, { at, radii: [alongStreet ? size : slim, size * 0.95, alongStreet ? slim : size], leaf, petals, heads, size: 0.06, cards: 58 }, detail, rng);
  };
  const kinds: readonly ((x: number, z: number) => void)[] = [
    (x, z) => { bush([x, soil + 0.34, z], 0.56, 0x6d8746); },
    (x, z) => { grassTuft(parts, [x, soil, z], 1.75, 0.66, 0x8a9a52, detail, rng); },
    (x, z) => { bush([x, soil + 0.3, z], 0.5, 0x55763f, [0xb8323a, 0xcf4a44], 26); },
    (x, z) => { lavender(parts, [x, soil, z], 1.6, detail, rng); },
    (x, z) => { bush([x, soil + 0.26, z], 0.46, 0x8d5a50); },
    (x, z) => { grassTuft(parts, [x, soil, z], 1.35, 0.6, 0xa58a58, detail, rng); },
    (x, z) => { bush([x, soil + 0.3, z], 0.52, 0x7c9440, [0xe6dcc8, 0xe9c65a], 20); },
  ];
  const row = (from: Spot, to: Spot, start: number): void => {
    const count = Math.round(Math.hypot(to[0] - from[0], to[1] - from[1]) / (low ? 1.35 : 0.92));
    for (let index = 0; index < count; index += 1) {
      const t = (index + 0.5 + 0.3 * (rng() - 0.5)) / count;
      kinds[(start + index * 3) % kinds.length]?.(from[0] + (to[0] - from[0]) * t + (rng() - 0.5) * 0.16, from[1] + (to[1] - from[1]) * t + (rng() - 0.5) * 0.2);
    }
  };
  row([-15.2, -2.22], [15.2, -2.22], 0);
  row([-15.2, -1.3], [-15.2, 2.1], 2);
  row([15.2, -1.3], [15.2, 2.1], 5);
  const edge = BOX.top + 0.05;
  for (const [from, to] of [[-14.6, -10.2], [-6.9, -4.4], [1, 6.2], [9.4, 13]] as const) {
    trailing(parts, new Vector3(from, edge, STREET_FACE), new Vector3(to, edge, STREET_FACE), new Vector3(0, 0, -1), 1.5, 0x55763c, detail, rng);
  }
  trailing(parts, new Vector3(-END_FACE, edge, -1.4), new Vector3(-END_FACE, edge, 1.1), new Vector3(-1, 0, 0), 1.25, 0x5f8042, detail, rng);
  // 從西端的花箱爬上木架的九重葛：車頭正對著的這個角。
  const { south } = POST_Z;
  climber(parts, [[-15.2, soil, 2.3], [-15.1, 5.2, south], [-15.15, BEAM.low, south], [-13, BEAM.high + 0.2, south - 0.05], [-9.8, BEAM.high + 0.25, south]], 0.3, [0xc02e78, 0xd44a8e, 0xa8246a], detail, rng);
  climber(parts, [[-15.15, BEAM.low + 0.2, south], [-15.5, BEAM.rafter, 0.9], [-15.5, BEAM.rafter + 0.05, -0.6]], 0.26, [0xc02e78, 0xd44a8e], detail, rng);
}

/** 一張桌子與兩張椅子；每一桌擺的不一樣。 */
function table(parts: AlleyParts, index: number, x: number, options: BuildingOptions, rng: Rng): void {
  const { detail } = options;
  const low = detail === 'low';
  const top = DECK + TABLE_FT;
  bistroTable(parts, [x, TABLE_Z], DECK, 1.08, 0xd8d0bf, detail);
  for (const side of [-1, 1] as const) {
    const pulled = index === 1 && side > 0 ? 0.4 : 0.1 * rng();
    bistroChair(parts, [x + side * (1.72 + pulled), TABLE_Z + 0.12 * (rng() - 0.5)], DECK, (-side * Math.PI) / 2 + 0.3 * (rng() - 0.5) + (index === 1 && side > 0 ? 0.45 : 0), OLIVE, detail);
  }
  candle(parts, x + 0.05, top, TABLE_Z - 0.1, options);
  if (low) {
    return;
  }
  const seats = [-1, 1] as const;
  const food = [0xb5532a, undefined, 0xd2b272, undefined][index];
  for (const side of seats) {
    const at = x + side * 0.62;
    if (index !== 3) {
      plate(parts, at, top, TABLE_Z + 0.04 * side, Math.PI / 2, side < 0 ? food : undefined);
    }
    wineGlass(parts, x + side * 0.32, top, TABLE_Z + side * 0.42, index !== 3 && (index + side) % 2 !== 0);
  }
  if (index % 2 === 0) {
    // 一瓶酒。
    parts.enamel.push(polygons([[new Vector3(x - 0.28, top + 0.004, TABLE_Z - 0.52), new Vector3(x - 0.08, top + 0.004, TABLE_Z - 0.58), new Vector3(x - 0.06, top + 0.004, TABLE_Z - 0.8), new Vector3(x - 0.3, top + 0.004, TABLE_Z - 0.76)]], 0xb9ae98));
  }
  // 菜單夾在小木座上立著。
  const card = only(block(-0.2, 0.2, 0.02, 0.62, -0.012, 0.012, 0xe2d8c0), 'front', 'back', 'left', 'right', 'up').rotateX(-0.16).rotateY(index * 1.1 - 0.7);
  parts.matte.push(card.translate(x - 0.05, top, TABLE_Z + 0.42));
}

/** 掉在平台邊上與擋車塊旁邊的落葉、地上的灰塵與油漬。 */
function grime(parts: AlleyParts, low: boolean, rng: Rng): void {
  const [faces, colors]: [Vector3[][], number[]] = [[], []];
  const leaf = (x: number, z: number): void => {
    const [turn, long] = [rng() * Math.PI * 2, 0.07 + 0.06 * rng()];
    const at = (along: number, side: number, lift: number): Vector3 => new Vector3(x + Math.cos(turn) * along - Math.sin(turn) * side, 0.012 + lift, z + Math.sin(turn) * along + Math.cos(turn) * side);
    faces.push([at(-long, 0, 0), at(0, long * 0.5, 0.02), at(long, 0, 0.008), at(0, -long * 0.5, 0)]);
    colors.push(shade([0x8a6a34, 0x7a4f28, 0x96803c][Math.floor(rng() * 3)] ?? 0x8a6a34, 0.8 + 0.4 * rng()));
  };
  for (let index = 0; index < (low ? 0 : 46); index += 1) {
    const side = rng() < 0.62 ? -1 : 1;
    leaf(side * (16.05 + 3.3 * rng() ** 2), 2.85 - 2.6 * rng() ** 2.4);
  }
  if (faces.length > 0) {
    parts.matte.push(polygons(faces, colors, new Vector3(0, -50, 0)));
  }
  parts.stains.push(smear([-16.7, 16.7], [-3.25, -2.9], 0.016, 0.42, 0.22), smear([-16.6, -15.7], [-2.6, 3], 0.018, 0.4, 0.4), smear([15.7, 16.6], [-2.6, 3], 0.018, 0.4, 0.4), blot(-18.1, 0.4, 0.7, 0.014, 0.3, rng), blot(18.2, -0.6, 0.9, 0.014, 0.26, rng));
}

export function createDiningParklet(options: BuildingOptions): Group {
  const { detail } = options;
  const parts = createAlleyParts();
  const rng = createRng(0x9a4c);
  structure(parts, detail, rng);
  planting(parts, options, rng);
  for (const [index, x] of TABLES_X.entries()) {
    table(parts, index, x, options, rng);
  }
  // 燈串在兩根長樑之間來回拉。
  const turns = Array.from({ length: 15 }, (_, index) => new Vector3(-14.9 + index * 2.13, STRING_Y, index % 2 === 0 ? POST_Z.south - 0.1 : POST_Z.north + 0.1));
  for (const [index, from] of turns.slice(0, -1).entries()) {
    festoon(parts, from, turns[index + 1] ?? from, 0.42, 1.75, options, rng);
  }
  grime(parts, detail === 'low', rng);
  return assembleAlley('diningParklet', parts, { ...options, blocks: [] });
}
