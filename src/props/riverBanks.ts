// 5-2 櫻花河岸的河與四周（src/sites/riverside.ts；水是遊戲畫的）：兩岸的石牆與欄杆、對岸的街與房子、朱紅色的拱橋，
// 還有街的南北兩頭：各有一條橫過來的街，河在橋的後面轉彎，不管往哪邊看都是房子。座標是關卡的英尺。
import { Group } from 'three';
import { createRng } from '../core/rng';
import { CROSSING, crossing, farPoles } from './riverEnds';
import { footbridgeParts } from './riverFootbridge';
import { houseRow, type HouseRow } from './riverHouses';
import { BANKS_END, BEND, RAIL_RUNS, createRiverWalls, farWalkParts, railingParts } from './riverWalls';
import { assembleBuilding, createParts, type BuildingOptions } from './storefrontKit';

/** 一排店（riverShops）只蓋到南北各 107 ft：再過去的房子從這裡接起來。 */
const SHOPS_END = 108;

const ROWS: readonly HouseRow[] = [
  // 對岸。
  { from: -BANKS_END, to: SHOPS_END, front: 82, facing: 270, styles: ['flats', 'home', 'tiled', 'flats', 'tiled', 'home', 'home', 'flats'], depth: 33 },
  { from: SHOPS_END, to: BANKS_END, front: 82, facing: 270, styles: ['tiled', 'flats', 'home', 'flats'], depth: 33, plain: true },
  // 店的兩頭。
  { from: -BANKS_END, to: -SHOPS_END, front: -24, facing: 90, styles: ['tiled', 'flats', 'home', 'tiled'], depth: 36 },
  { from: SHOPS_END, to: BANKS_END, front: -24, facing: 90, styles: ['flats', 'tiled', 'home', 'flats'], depth: 36, plain: true },
  // 橫街的對面，與河轉彎的地方。
  { from: CROSSING.west, to: 12, front: -CROSSING.back, facing: 0, styles: ['flats', 'tiled', 'home'], depth: 34 },
  { from: 58, to: CROSSING.east, front: -CROSSING.back, facing: 0, styles: ['tiled'], depth: 34, plain: true },
  { from: 4, to: 68, front: -BEND - 3, facing: 0, styles: ['flats', 'tiled'], depth: 30, plain: true },
  { from: CROSSING.west, to: 12, front: CROSSING.back, facing: 180, styles: ['tiled', 'flats', 'tiled'], depth: 34, plain: true },
  { from: 58, to: CROSSING.east, front: CROSSING.back, facing: 180, styles: ['flats'], depth: 34, plain: true },
  { from: 4, to: 68, front: BEND + 3, facing: 180, styles: ['tiled', 'flats'], depth: 30, plain: true },
];

export function createRiverBanks(options: BuildingOptions): Group {
  const { detail } = options;
  const rng = createRng(0x71be);
  const [houses, rail, ground] = [createParts(), createParts(), createParts()];
  const blocks = ROWS.flatMap((row) => houseRow(houses, row, detail, rng));
  farWalkParts(ground, detail, rng);
  farPoles(ground, detail, rng);
  footbridgeParts(ground, detail, rng);
  for (const run of RAIL_RUNS) {
    railingParts(rail, run, 'near', detail, rng);
    railingParts(ground, run, 'far', detail, rng);
  }
  crossing(ground, -1, detail, rng);
  crossing(ground, 1, detail, rng);
  const group = new Group();
  group.name = 'riverBanks';
  return group.add(
    createRiverWalls('riverBanksWalls', detail),
    assembleBuilding('riverBanksHouses', houses, { ...options, blocks }),
    assembleBuilding('riverBanksGround', ground, { ...options, blocks: [] }),
    // 街邊的欄杆：鏡頭繞到河上看車時會擋在中間，淡掉。
    assembleBuilding('riverBanksRailing', rail, {
      ...options,
      thin: true,
      blocks: RAIL_RUNS.map(([back, front]) => ({ x0: 13.25, x1: 14.9, back, front, base: 0.4, top: 4.1 })),
    }),
  );
}
