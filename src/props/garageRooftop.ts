// 3-4 錯層車庫的頂樓（docs/web-rollout-plan.md §10）。用關卡的座標（英尺）與真的高度：z = 0 以南的半層是 0，以北的是 5 ft；
// 街面在下面 48 ft。四條坡道：兩條連著上下兩個半層，兩條通到樓下。
import { DoubleSide, Group } from 'three';
import { signText } from '../level/environmentSigns';
import { createScenerySurface } from '../materials/surfaceMaterial';
import type { LightPanel } from '../render/lightBake';
import { levelBelow, MOUTH_LIGHTS } from './garageRooftopBelow';
import { createCastWall } from './garageRooftopConcrete';
import { createDeck, deckMarks, SLABS } from './garageRooftopDeck';
import { HIGH, NORTH, RAMP_END, RISE, TOWER, TOWER_TOP } from './garageRooftopKit';
import { lampPosts, POLE_LIGHTS, rampLamps, RAMP_LIGHTS } from './garageRooftopLamps';
import { smallThings } from './garageRooftopThings';
import { createTowerPaint, stairTower, TOWER_LIGHTS } from './garageRooftopTower';
import { rooftopWalls, SLOPED_WALLS, WALLS } from './garageRooftopWalls';
import { createCity } from './rooftopCity';
import { addParts, assembleBuilding, createParts, dimGlassAtNight, resurface, TRIM_FINISH, type BuildingBlock, type BuildingOptions } from './storefrontKit';

/** 擋光的盒子：與畫出來的一樣大。 */
export const GARAGE_ROOFTOP_SOLIDS: readonly BuildingBlock[] = [
  ...WALLS,
  ...SLOPED_WALLS.flatMap(([x0, x1]) => [
    { x0, x1, back: 0, front: 9, base: -6, top: 5.1 },
    { x0, x1, back: 9, front: RAMP_END, base: -6, top: 3.9 },
  ]),
  ...TOWER,
  ...SLABS,
];

export const GARAGE_ROOFTOP_LIGHTS: readonly LightPanel[] = [...POLE_LIGHTS, ...RAMP_LIGHTS, ...TOWER_LIGHTS, ...MOUTH_LIGHTS];

export function createGarageRooftop(options: BuildingOptions): Group {
  const parts = createParts();
  rooftopWalls(parts, options);
  deckMarks(parts, options);
  lampPosts(parts, options);
  rampLamps(parts, options);
  levelBelow(parts, { exit: signText('parking_garage', 'EXIT'), stay: signText('parking_garage', 'DO NOT ENTER'), clearance: signText('parking_garage', 'CLEARANCE 6 FT 8 IN') }, options);
  smallThings(parts, options);
  const tower = createParts();
  stairTower(tower, { level: signText('parking_garage', 'LEVEL 5'), stairs: signText('parking_garage', 'STAIRS'), elevator: signText('parking_garage', 'ELEVATOR') }, options);
  addParts(parts, tower, (piece) => piece.translate(0, RISE, 0));

  // 鏡頭都在矮牆上面，不用讓；只有車屁股貼著坡道口那兩道牆的時候，鏡頭要抬高一點才看得到車。
  const blocks = [
    { x0: 4.75, x1: 23, back: NORTH, front: -36, base: RISE, top: TOWER_TOP },
    ...[[-76, -62], [6, 20.7]].map(([x0 = 0, x1 = 0]) => ({ x0, x1, back: -RAMP_END - 0.7, front: -RAMP_END + 0.4, base: RISE, top: HIGH + 0.25 })),
  ];
  const roof = assembleBuilding('rooftop', parts, { ...options, blocks });
  resurface(roof, 'stucco', createTowerPaint());
  resurface(roof, 'stone', createCastWall());
  // 壁燈從正上方貼著窗框往下照，一點點凹凸就變成皮革的紋路：這裡的烤漆是平的。
  resurface(roof, 'trim', createScenerySurface('plastic', { ...TRIM_FINISH, normalScale: 0, parameters: { vertexColors: true, shadowSide: DoubleSide } }));
  const building = new Group();
  building.name = 'garageRooftop';
  building.add(
    createCity(options, signText('parking_garage', 'HOTEL')),
    createDeck(),
    dimGlassAtNight(roof, options),
  );
  return building;
}
