// 5-4 投幣停車場（玩家停在這裡）：三面圍籬、五格鎖板、入口的價目牌、一盞燈、繳費機與販賣機。原點是關卡的原點，單位是英尺。
// 柏油、白線、車輪擋與路緣是遊戲畫的；兩旁的牆在 neonWestLot.ts。
import { Mesh, type Group } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ftToM } from '../core/units';
import { LOCK_PLATE } from '../effects/lockPlate';
import { createScenerySurface } from '../materials/surfaceMaterial';
import type { LightPanel } from '../render/lightBake';
import { FLAP, OPEN_STALL, STALLS, flap, lotEdges } from './coinLotEdges';
import { MACHINE, PAY, VENDING, payMachine, recyclingBin, vendingMachine } from './coinLotMachines';
import { BOARD, BOARD_BLOCKS, LAMP, hoop, lotPosts, priceBoard } from './coinLotPosts';
import { createSigns } from './japanSigns';
import { createBuild, placed } from './neonKit';
import { TRIM_FINISH, assembleBuilding, dimGlassAtNight, resurface, type BuildingBlock, type BuildingOptions } from './storefrontKit';
import { createWireMaterial } from './wires';

/** 機器的正面朝東：販賣機、繳費機各在 x 的哪裡；一台一台的中線在 z 的哪裡。 */
const [VENDING_X, PAY_X] = [-15.5, -16.75];
const [VENDING_Z, PAY_Z] = [[28.46, 30.8], 25.95] as const;

/** 擋光、擋鏡頭的方塊：繳費機與兩台販賣機。 */
export const COIN_LOT_SOLIDS: readonly BuildingBlock[] = [
  { x0: PAY_X - PAY.deep, x1: PAY_X, back: PAY_Z - PAY.half, front: PAY_Z + PAY.half, top: 5.3 },
  { x0: VENDING_X - MACHINE.deep, x1: VENDING_X, back: VENDING_Z[0] - MACHINE.half, front: VENDING_Z[1] + MACHINE.half, top: MACHINE.top },
];

export const COIN_LOT_LIGHTS: readonly LightPanel[] = [
  // 往四周散開一點：正下方是隔壁的車，目標車位在兩格外。
  { at: [LAMP.x + 2.5, LAMP.y - 0.2, LAMP.z], facing: 'down', size: [3, 0.7], color: 0xf2f6ff, strength: 4.6, focus: 0.4 },
  // 價目牌的兩面：照亮車道口。
  ...[180, 0].map((facing): LightPanel => ({
    at: [BOARD.x, 10.6, BOARD.z + (facing === 180 ? 0.8 : -0.8)], facing, size: [5.2, 14], color: 0xffdf8a, strength: 1.5,
  })),
  { at: [VENDING_X + 0.4, 4.1, 29.63], facing: 90, size: [4.3, 2.7], color: 0xf0f6ff, strength: 1.5 },
  { at: [PAY_X + 0.4, 5.3, PAY_Z], facing: 'down', size: [0.3, 2.1], color: 0xf4f7ff, strength: 0.6 },
];

/** 目標車格會動的那一片自己一個網格：停好以後 effects/lockPlate.ts 轉它。 */
function lockPlate(): Mesh {
  const scale = ftToM(1);
  const plate = new Mesh(mergeGeometries(flap()).scale(scale, scale, scale), createScenerySurface('plastic', TRIM_FINISH));
  plate.name = LOCK_PLATE;
  plate.position.set(ftToM(FLAP.hinge), ftToM(FLAP.y), ftToM(STALLS.find(({ stall }) => stall === OPEN_STALL)?.z ?? 0));
  [plate.castShadow, plate.receiveShadow] = [true, true];
  return plate;
}

export function createCoinLot(options: BuildingOptions): Group {
  const build = createBuild(options);
  lotEdges(build);
  lotPosts(build);
  placed(build, 90, [PAY_X, 0, PAY_Z], payMachine);
  VENDING.forEach((look, index) => {
    placed(build, 90, [VENDING_X, 0, VENDING_Z[index] ?? 0], (side) => {
      vendingMachine(side, look);
    });
  });
  placed(build, 90, [-17.1, 0, 23.1], recyclingBin);
  hoop(build, [-18.1, 24.4], [-15.9, 24.4], 2.6);

  const group = assembleBuilding('coinLot', build.parts, { ...options, blocks: COIN_LOT_SOLIDS });
  // 鋼網是鍍鋅的，不是黑電線。
  const mesh = createWireMaterial();
  mesh.color.setHex(0x9aa2a4);
  resurface(group, 'wires', mesh);

  // 價目牌自己一組：車在它後面的時候會淡掉。會發光的牌面（glow）只有它有，所以那個網格也歸它。
  const board = createBuild(options);
  placed(board, 180, [BOARD.x, 0, BOARD.z], priceBoard);
  const sign = assembleBuilding('coinLotBoard', board.parts, { ...options, blocks: BOARD_BLOCKS, thin: true });
  for (const face of createSigns('coinLot', [...build.faces, ...board.faces], options)) {
    (face.name === 'coinLot:glow' ? sign : group).add(face);
  }
  group.add(sign, lockPlate());
  return dimGlassAtNight(group, options);
}
