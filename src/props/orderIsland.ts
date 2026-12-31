// 4-7 得來速的點餐島：每條車道一座菜單燈箱與一支對講機（左邊那條今天沒開，掛著 CLOSED）、入口的限高桿、
// 島兩頭的花台與矮燈牌。燈箱 orderIslandBoard.ts、對講機與花台 orderIslandPosts.ts、限高桿 orderIslandClearance.ts。
// 單位英尺；本地座標：原點在島的正中央，+Z 朝南（入口），+X 朝東（右邊的車道）；y = 0 是島面，比柏油高半英尺。
import { DoubleSide, Group } from 'three';
import { signText } from '../level/environmentSigns';
import { createScenerySurface } from '../materials/surfaceMaterial';
import type { LightPanel } from '../render/lightBake';
import { assembleAlley, createAlleyParts, place, type AlleyParts } from './alleyKit';
import { menuBoard, closedSign, BOARD, type MenuPanel } from './orderIslandBoard';
import { CLEARANCE, hangingBars, mast } from './orderIslandClearance';
import { bollard, lowSign, ORDER_LAMP, planter, speakerPost, spike } from './orderIslandPosts';
import { block, only } from './partShapes';
import { WHITE } from './pickleKit';
import { DARK_STEEL, resurface, type BuildingBlock, type BuildingOptions } from './storefrontKit';

/** 菜單燈箱：島上一座給右邊的車道，店那一側的花圃裡一座給左邊的。正面從南往東轉，朝著車裡的人。 */
const BOARDS = [{ x: 0, z: -9 }, { x: -15.4, z: -9 }] as const;
const BOARD_TURN = (62 * Math.PI) / 180;
/** 對講機：再往南一點，轉得更朝車道；花圃裡的那一支站在矮樹前面。 */
const POSTS = [{ x: -0.35, z: -1.6 }, { x: -14.75, z: -0.6 }] as const;
const POST_TURN = (78 * Math.PI) / 180;
/** 限高桿、兩座花台（裡面那一端、半圓那一端）。 */
const BAR_Z = 27;
const PLANTERS = { north: [-17.6, -28.8], south: [15.2, 28.8] } as const;
/** 北邊花台裡的矮燈牌。 */
const LOW_SIGN = { z: -19.4, y: 1.35 } as const;

/** 物件前面 out 那麼遠的地方（轉過角度之後的座標）。 */
const ahead = ({ x, z }: { readonly x: number; readonly z: number }, turn: number, out: number): readonly [number, number] => [x + Math.sin(turn) * out, z + Math.cos(turn) * out];
const towards = (turn: number): number => 180 - (turn * 180) / Math.PI;

const [openX, openZ] = ahead(BOARDS[0], BOARD_TURN, BOARD.front + 0.4);
const [closedX, closedZ] = ahead(BOARDS[1], BOARD_TURN, 1);
const [lampX, lampZ] = ahead(POSTS[0], POST_TURN, ORDER_LAMP.z);

export const ORDER_ISLAND_LIGHTS: readonly LightPanel[] = [
  { at: [openX, (BOARD.y0 + BOARD.y1) / 2, openZ], facing: towards(BOARD_TURN), size: [5.4, 5], color: 0xffe2b0, strength: 1.5 },
  { at: [closedX, 5, closedZ], facing: towards(BOARD_TURN), size: [3.2, 0.8], color: 0xff3a1c, strength: 0.45 },
  { at: [lampX, ORDER_LAMP.y - 0.05, lampZ], facing: 'down', size: [0.7, 0.7], color: 0xffdca6, strength: 1.1 },
  { at: [0, LOW_SIGN.y + 0.5, LOW_SIGN.z + 0.5], facing: 180, size: [2.5, 0.9], color: 0x8dff9e, strength: 0.35 },
  { at: [0, LOW_SIGN.y + 0.5, LOW_SIGN.z - 0.5], facing: 0, size: [2.5, 0.9], color: 0x8dff9e, strength: 0.35 },
];

/** 燈箱是斜的、又薄，擋光的盒子只有花台的矮牆。 */
export const ORDER_ISLAND_SOLIDS: readonly BuildingBlock[] = [PLANTERS.north, PLANTERS.south].map(([from, to]) => ({ x0: -1.4, x1: 1.4, back: Math.min(from, to), front: Math.max(from, to), top: 0.5 }));

/** 兩座燈箱對鏡頭來說是方的一塊：不可以隔著它們看車。 */
const BOARD_BLOCKS: readonly BuildingBlock[] = BOARDS.map(({ x, z }) => ({ x0: x - 1.6, x1: x + 1.6, back: z - BOARD.half, front: z + BOARD.half, top: BOARD.y1 }));

const sign = (text: string): string => signText('open_lot', text);

function menuPanels(): readonly MenuPanel[] {
  return [
    { title: sign('BURGERS'), items: [[sign('PICKLE BURGER'), 8, 95], [sign('DOUBLE ORBIT'), 10, 50], [sign('CHEESE COMET'), 7, 75], [sign('CHILI DOG'), 6, 25]], hero: 'burger', pair: ['hotDog', 'fries'] },
    { title: sign('SHAKES'), items: [[sign('STRAWBERRY'), 5, 95], [sign('MINT CHIP'), 5, 95], [sign('VANILLA MALT'), 6, 45], [sign('DILL FLOAT'), 4, 75]], hero: 'strawberry', pair: ['mint', 'vanilla'] },
    { title: sign('SIDES'), items: [[sign('FRENCH FRIES'), 3, 95], [sign('PICKLE SPEAR'), 1, 50], [sign('ONION RINGS'), 4, 25], [sign('SODA POP'), 2, 75]], hero: 'pickle', pair: ['fries', 'soda'] },
  ];
}

function onTheGround(parts: AlleyParts, options: BuildingOptions): void {
  const low = options.detail === 'low';
  const [panels, thanks, order] = [menuPanels(), sign('THANK YOU'), sign('ORDER HERE')];
  for (const [lane, { x, z }] of BOARDS.entries()) {
    place(parts, BOARD_TURN, x, z, (side) => menuBoard(side, panels, thanks, lane === 0, options));
  }
  place(parts, BOARD_TURN, BOARDS[1].x, BOARDS[1].z, (side) => {
    closedSign(side, sign('CLOSED'), options);
    // 這一座站在花圃裡：柱腳是高出覆土的水泥墩。
    side.stone.push(...[-1.75, 1.75].map((post) => only(block(post - 0.5, post + 0.5, -0.1, 0.32, -0.58, 0.42, 0x9a9587), 'front', 'back', 'left', 'right', 'up')));
  });
  for (const [lane, { x, z }] of POSTS.entries()) {
    place(parts, POST_TURN, x, z, (side) => speakerPost(side, order, lane === 0, options));
  }
  for (const [x, z] of [[1.15, -13.4], [1.15, 1.6], [-1.15, 1.6], [-1.15, -13.4], [1.15, 13.6]] as const) {
    bollard(parts, x, z, low);
  }
  planter(parts, ...PLANTERS.north, [[-0.72, -21.6, 0.62], [0.66, -22.4, 0.7], [-0.3, -24.2, 0.78], [0.72, -25.6, 0.55], [-0.62, -26.6, 0.6]], [[0.05, -27.2]], options, 0x15a1);
  planter(parts, ...PLANTERS.south, [[0.62, 16.5, 0.62], [-0.68, 17.6, 0.72], [0.5, 19, 0.75], [-0.5, 21.4, 0.66], [0.62, 23.6, 0.7], [-0.72, 24.9, 0.56], [0.7, 25.6, 0.5], [0.05, 28.05, 0.42]], [[0.1, 20.4], [-0.35, 23.2]], options, 0x15a2);
  const { z, y } = LOW_SIGN;
  place(parts, 0, 0, z, (side) => lowSign(side, sign('PICK UP'), -1, y, options));
  place(parts, Math.PI, 0, z, (side) => lowSign(side, sign('EXIT'), 1, y, options));
  parts.trim.push(only(block(-1.32, 1.32, y, y + 0.95, z - 0.15, z + 0.15, WHITE), 'left', 'right', 'up', 'down'), ...[-0.95, 0.95].map((x) => only(block(x - 0.07, x + 0.07, 0.3, y, z - 0.07, z + 0.07, DARK_STEEL), 'front', 'back', 'left', 'right')));
  spike(parts, -0.5, z + 1.1, options);
  place(parts, 0, 0, BAR_Z, (side) => mast(side, low));
}

export function createOrderIsland(options: BuildingOptions): Group {
  const island = new Group();
  island.name = 'orderIsland';
  const [ground, above] = [createAlleyParts(), createAlleyParts()];
  onTheGround(ground, options);
  place(above, 0, 0, BAR_Z, (side) => hangingBars(side, sign('CLEARANCE 9 FT'), options));
  const mulch = createScenerySurface('mulch', { color: 0xffffff, parameters: { vertexColors: true, shadowSide: DoubleSide } });
  const { x, half, y0, arm } = CLEARANCE;
  island.add(
    resurface(assembleAlley('islandPosts', ground, { ...options, blocks: [...ORDER_ISLAND_SOLIDS, ...BOARD_BLOCKS] }), 'gravel', mulch),
    // 車從底下開過去的時候整個看穿。
    assembleAlley('clearanceBar', above, { ...options, blocks: [{ x0: -x - half, x1: x + half, back: BAR_Z - 0.2, front: BAR_Z + 0.2, base: y0, top: arm + 0.2 }], roof: true }),
  );
  return island;
}
