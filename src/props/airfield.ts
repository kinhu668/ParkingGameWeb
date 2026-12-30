// 4-6 停車場北邊的機場，晚上：鐵網、巡邏道、滑行道的藍燈、停在登機口的飛機、亮著的航廈、塔台、遠處的跑道與山；
// 西邊隔著街是停車樓與旅館。單位是英尺；本地座標：原點在鐵網中間，x 往東、z 往南，y = 0 是人行道的頂面。
// 分工：airfieldFence.ts 鐵網（一般的材質，吃場地的燈光）；其餘離玩家 60 ft 以上，自己算光（airfieldNight.ts），
// 合成兩個網格：不透明的一個、半透明的（玻璃、天邊的光、一盞一盞的燈）一個。
// 地面 airfieldGround.ts、飛機 airfieldPlanes.ts、地勤與燈柱 airfieldApron.ts、航廈 airfieldTerminal.ts、
// 塔台 airfieldTower.ts、遠景 airfieldSkyline.ts。
import { Group, Mesh, MeshNormalMaterial, NoBlending } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { degToRad, ftToM } from '../core/units';
import { signText } from '../level/environmentSigns';
import { AMBIENT_OCCLUSION_MATERIAL, SKIP_AMBIENT_OCCLUSION } from '../render/ambientOcclusionFlag';
import { DRAW_ORDER } from '../render/drawOrder';
import type { LightPanel } from '../render/lightBake';
import { directionToSun } from '../render/sky';
import { sunAzimuthDeg, WEATHER_PRESETS } from '../render/weatherPresets';
import { apron } from './airfieldApron';
import { createFence, VEIL_ORDER } from './airfieldFence';
import { ground } from './airfieldGround';
import { createFieldParts } from './airfieldKit';
import { createFieldMaterial, createVeilMaterial } from './airfieldNight';
import { planes } from './airfieldPlanes';
import { skyline } from './airfieldSkyline';
import { terminal } from './airfieldTerminal';
import { tower } from './airfieldTower';
import type { BuildingBlock, BuildingOptions } from './storefrontKit';

export const AIRFIELD_LIGHTS: readonly LightPanel[] = [];
export const AIRFIELD_SOLIDS: readonly BuildingBlock[] = [];

export function createAirfield(options: BuildingOptions): Group {
  const { detail, lampsLit } = options;
  const text = (words: string): string => signText('open_lot', words);
  const parts = createFieldParts();
  ground(parts, { here: text('A'), there: text('B2') }, detail);
  planes(parts, detail);
  apron(parts, detail);
  terminal(parts, detail);
  tower(parts, detail);
  skyline(parts, { garage: text('TERMINAL PARKING'), hotel: text('HOTEL') }, detail);

  const airfield = new Group();
  airfield.name = 'airfield';
  airfield.add(createFence({ property: text('AIRPORT PROPERTY'), trespass: text('NO TRESPASSING') }, options));
  const scale = ftToM(1);
  const moon = directionToSun(degToRad(sunAzimuthDeg('night', 'w4_l06')), degToRad(WEATHER_PRESETS.night.sun.elevationDeg));
  const field = new Mesh(mergeGeometries(parts.solid).scale(scale, scale, scale), createFieldMaterial(lampsLit, moon));
  field.name = 'airfieldFar:inside';
  // 每個像素都要算燈：被車與票亭擋住的不要算。
  field.renderOrder = DRAW_ORDER.backdrop;
  // 自己算光，不吃環境光遮蔽；深度照寫，景深才對。
  field.userData[AMBIENT_OCCLUSION_MATERIAL] = new MeshNormalMaterial({ opacity: 0, blending: NoBlending, allowOverride: false });
  const veils = new Mesh(mergeGeometries([...parts.haze, ...parts.glints]).scale(scale, scale, scale), createVeilMaterial(lampsLit));
  veils.name = 'airfieldVeil:glass';
  veils.renderOrder = VEIL_ORDER;
  veils.userData[SKIP_AMBIENT_OCCLUSION] = true;
  airfield.add(field, veils);
  return airfield;
}
