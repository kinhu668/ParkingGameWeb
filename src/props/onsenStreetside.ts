// 5-5 街上與前庭的雪景：剷到兩邊的雪、擋住徒步街的雪堆與牌子、河邊的柳樹、庭園的雪吊松樹與竹籬、停著的車頂上的雪、散步的住宿客。
// 座標是關卡的英尺（原點在橋的西端、北 = −Z）；雪堆朝車的那一面照 src/levels/w5_l05.json 的 snow_bank。
import type { BufferGeometry, Group, Mesh } from 'three';
import { createRng } from '../core/rng';
import { mToFt } from '../core/units';
import { AMBIENT_OCCLUSION_MATERIAL } from '../render/ambientOcclusionFlag';
import type { LightPanel } from '../render/lightBake';
import { createLeafMaterial, createLeafOcclusionMaterial } from './foliage';
import { solid } from './furnitureShapes';
import { createGasLamps } from './gasLamp';
import { createSigns, fillBox, flat, write, type SignPainter } from './japanSigns';
import { gardens, hedge, HEDGE_BLOCK, LANTERN_LIGHT, NEEDLES, PINE_BLOCKS, ropePines, YARD_LAMP } from './onsenGarden';
import { guests } from './onsenGuests';
import { BOXVAN, carSnow, cornerHeap, createPlowedSnow, KEIWAGON, plowed, type Bank } from './onsenSnowbanks';
import { createGranite, type Mason } from './onsenStone';
import { createWillows } from './onsenWillows';
import { rod } from './partShapes';
import type { Spot } from './plazaStores';
import { snowCap, snowy } from './snowKit';
import { assembleBuilding, createParts, resurface, type BuildingBlock, type BuildingOptions, type Parts } from './storefrontKit';

/** 樹籬裡的那盞燈：燈的中心多高。 */
const LAMP_Y = mToFt(3.3);

export const ONSEN_STREETSIDE_LIGHTS: readonly LightPanel[] = [
  { at: [YARD_LAMP[0], LAMP_Y, YARD_LAMP[2]], facing: 'all', size: [1.18, 1.18], color: 0xffd6a2, strength: 4 },
  { at: LANTERN_LIGHT, facing: 'all', size: [0.8, 0.45], color: 0xffb866, strength: 0.5 },
];

/** 店門口（南北的位置）：牛乳布丁、射的的攤子兩個口、蕎麥麵；起點後面那一家是蒸饅頭的。 */
const DOORS = [76.7, 61.6, 49.4, 31.4] as const;
const BUNS_DOOR = 99.7;
/** 徒步街上的：土產店、賣酒的。 */
const WALK_DOORS = [-28.9, -54.1] as const;
/** 車子起步的地方再往南，看不到細的凹凸；前後兩段的頭尾都收到地上，要疊一截中間才不會缺一個口。 */
const [SOUTH, FAR, OVERLAP] = [96, 203, 3.2] as const;
const BANKS: readonly Bank[] = [
  // 街的西邊靠著店，東邊靠著河的欄杆。
  { from: [-14.76, SOUTH], to: [-14.76, 18.37], wide: 2.3, high: 2.05, dips: DOORS.map((z): Spot => [SOUTH - z, 1.7]), step: 0.5 },
  { from: [-14.76, FAR], to: [-14.76, SOUTH - OVERLAP], wide: 2.3, high: 1.9, dips: [[FAR - BUNS_DOOR, 1.7]], step: 2.6 },
  { from: [-2.79, 19.03], to: [-2.79, SOUTH], wide: 1.99, high: 1.85, step: 0.5 },
  { from: [-2.79, SOUTH - OVERLAP], to: [-2.79, FAR], wide: 1.99, high: 1.75, step: 2.6 },
  // 擋住徒步街的一條。
  { from: [-17.06, -24.28], to: [-0.82, -24.28], wide: 2.3, high: 2.75, free: true, step: 0.5 },
  // 徒步街的兩邊，中間踩出一條路。
  { from: [-11.8, -26.4], to: [-11.8, -203], wide: 5.3, high: 1.7, dips: WALK_DOORS.map((z): Spot => [-26.4 - z, 1.7]), step: 4.4 },
  { from: [-5.58, -203], to: [-5.58, -26.4], wide: 4.78, high: 1.65, step: 4.4 },
];

/** 停了一整天、車頂積著雪的兩台車：位置與方向跟 src/levels/w5_l05.json 的 parked_car 一樣。 */
export const SNOWY_CARS = [
  { model: 'boxvan', shell: BOXVAN, at: [45.013, 19.193], heading: 0, thick: 0.42 },
  { model: 'keiwagon', shell: KEIWAGON, at: [61.68, 17.717], heading: 180, thick: 0.4 },
] as const;

/** 牌子：中心、大小；兩個馬椅站在雪堆後面。比雪堆高一點就好，不擋跟車的鏡頭。 */
const BOARD = { x: mToFt(-2.7), y: 3.52, z: -28.45, size: [11.8, 1.66] } as const;
const paintBoard: SignPainter = (pen, width, height) => {
  fillBox(pen, '#e6dfcc', 0, 0, width, height);
  fillBox(pen, '#9c241c', 0, 0, width, height * 0.045);
  fillBox(pen, '#9c241c', 0, height * 0.955, width, height * 0.045);
  write(pen, 'この先　歩行者専用', [width * 0.04, height * 0.14, width * 0.92, height * 0.72], { color: '#a3231b', weight: 900 });
  // 雨水與雪水留下的髒。
  for (let streak = 0; streak < 26; streak += 1) {
    const [left, long] = [(streak * 0.381) % 1, 0.2 + 0.6 * ((streak * 0.618) % 1)];
    fillBox(pen, `rgba(70,58,44,${String(0.04 + 0.01 * ((streak * 7) % 5))})`, width * left, height * 0.05, width * 0.004, height * long);
  }
};

function board(parts: Parts, mason: Mason, options: BuildingOptions): void {
  const { x, y, z, size: [wide, tall] } = BOARD;
  const timber = solid(options.detail);
  const [left, right, top] = [x - wide / 2, x + wide / 2, y + tall / 2];
  const leg = (foot: number, side: number, out: number): BufferGeometry =>
    rod([foot + side * 0.62, -0.1, z + out], [foot + side * 0.08, 4.38, z + (out < 0 ? -0.24 : -0.14)], 0.075, 0.075, 0x75593a, mason.low ? 4 : 6);
  parts.matte.push(
    timber(left, right, y - tall / 2, top, z - 0.1, z - 0.012, 0.03, 0x8d8064),
    ...[mToFt(-3.9), mToFt(-1.5)].flatMap((foot) => [
      timber(foot - 0.08, foot + 0.08, 2.36, 2.69, z - 0.75, z + 0.16, 0.02, 0x6b5136),
      ...[-0.68, 0.08].flatMap((out) => [-1, 1].map((side) => leg(foot, side, out))),
      timber(foot - 0.5, foot + 0.5, 1.2, 1.36, z - 0.62, z - 0.5, 0.02, 0x6b5136),
    ]),
  );
  parts.gravel.push(snowCap(mason, [[left + 0.05, top - 0.02, z - 0.06], [x, top - 0.02, z - 0.06], [right - 0.05, top - 0.02, z - 0.06]], 0.3, 0.22));
}

export function createOnsenStreetside(options: BuildingOptions): Group {
  const { detail } = options;
  const low = detail === 'low';
  const mason: Mason = { low, rng: createRng(0x5e77) };
  const parts = createParts();
  parts.trim.push(
    ...BANKS.map((bank) => plowed(mason, bank)),
    cornerHeap(mason, { box: [62.99, -24.28, 74.15, -15.75], open: 'south', high: 4.5, back: [3.6, 1.5] }),
    cornerHeap(mason, { box: [65.62, 12.47, 74.15, 27.95], open: 'north', high: 3.6, back: [0.6, 2.9] }),
  );
  parts.gravel.push(...SNOWY_CARS.flatMap(({ shell, at, heading, thick }) => carSnow(mason, shell, at, heading, thick)));
  gardens(parts, mason, options);
  const fence = createParts();
  hedge(fence, mason);
  board(parts, mason, options);
  guests(parts, options);
  const pines = createParts();
  ropePines(pines, { low, rng: createRng(0x91e) });

  const group = snowy(assembleBuilding('onsenStreetside', parts, { ...options, blocks: [] }), detail);
  resurface(resurface(group, 'stone', createGranite(detail)), 'trim', createPlowedSnow(detail));
  /** 擋住車的時候整組淡掉的。 */
  const thin = (pieces: Parts, blocks: readonly BuildingBlock[]): Group =>
    snowy(assembleBuilding('onsenStreetside', pieces, { ...options, blocks, thin: true }), detail);
  const trees = thin(pines, PINE_BLOCKS);
  const needles = createLeafMaterial(NEEDLES);
  const foliage = resurface(trees, 'leaves', needles).getObjectByName('onsenStreetside:leaves') as Mesh;
  foliage.userData[AMBIENT_OCCLUSION_MATERIAL] = createLeafOcclusionMaterial(needles);
  const { x, y, z, size } = BOARD;
  group.add(
    trees,
    thin(fence, [HEDGE_BLOCK]),
    createWillows('onsenStreetside', options),
    createGasLamps('onsenStreetside', [YARD_LAMP], LAMP_Y, options),
    ...createSigns('onsenStreetside', [{ size, shape: flat(size, [x, y, z], 180), paint: paintBoard, glow: 0.4 }], options),
  );
  return group;
}
