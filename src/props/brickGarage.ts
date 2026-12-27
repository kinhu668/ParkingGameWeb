// 3-2 1914 年的磚造車庫（docs/web-rollout-plan.md §10）。用關卡的座標（英尺），y = 0 是地面，街在南邊。
// CUT 以上的牆、木樑、屋頂與天窗是一組（roof）：鏡頭低於木樑看得到整個室內，高過木樑就整組看穿，像剖開的模型。
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Group, Mesh, type BufferGeometry, type MeshPhysicalMaterial } from 'three';
import { degToRad, ftToM } from '../core/units';
import type { LightPanel } from '../render/lightBake';
import { directionToSun } from '../render/sky';
import { WEATHER_PRESETS, sunAzimuthDeg } from '../render/weatherPresets';
import { createAlleyParts, type AlleyParts } from './alleyKit';
import { timberRoof } from './brickGarageCeiling';
import { createOldBrick, createTimber } from './brickGarageKit';
import { BACK, CEILING, DECK, FOOT, FRONT, GIRDER, GIRDER_TOP, GIRDERS, LINTELS, PENDANTS, POSTS, ROOF, SHOP, SHOP_POSTS, SKYLIGHT_TOP, SKYLIGHT_X, SKYLIGHT_Z, TYRE_RACK, WALLS, WINDOWS } from './brickGarageLayout';
import { createShopCars } from './brickGarageCars';
import { createFloor, floorMarks } from './brickGarageFloor';
import { northWall } from './brickGarageNorth';
import { overheadThings, PENDANT_Y } from './brickGarageOverhead';
import { createPosts, upperPosts } from './brickGaragePosts';
import { neighbours } from './brickGarageRoofs';
import { southRooms } from './brickGarageRooms';
import { SHOP_WALLS, SIGN_LAMP_X, tuningShop } from './brickGarageShop';
import { DOOR_LAMP, southSide } from './brickGarageSouth';
import { tuningInside } from './brickGarageTuning';
import { eastWall } from './brickGarageWalls';
import { westWall } from './brickGarageWest';
import { assembleBuilding, resurface, type BuildingBlock, type BuildingOptions } from './storefrontKit';

/** 陽光從天窗斜斜照進來，每往下 1 ft 往東、往北走多少。 */
const TO_SUN = directionToSun(degToRad(sunAzimuthDeg('clear', 'w3_l04')), degToRad(WEATHER_PRESETS.clear.sun.elevationDeg));
const SLANT = { x: -TO_SUN.x / TO_SUN.y, z: -TO_SUN.z / TO_SUN.y };
/** 地上的一塊陽光：南緣是玻璃的南緣投下來的，北緣被天窗的木框（到格柵的底）擋掉一截。 */
const sunPatch = (z0: number, z1: number): readonly [number, number] => [z0 + SLANT.z * GIRDER_TOP, z1 + SLANT.z * SKYLIGHT_TOP];
const SKY = 0xdfe9ff;

const post = ({ x, z }: { readonly x: number; readonly z: number }, half: number, base: number, top: number): BuildingBlock => ({ x0: x - half, x1: x + half, back: z - half, front: z + half, base, top });

/** 擋光的盒子：與畫出來的一樣大。 */
export const BRICK_GARAGE_SOLIDS: readonly BuildingBlock[] = [
  ...WALLS,
  ...LINTELS,
  ...SHOP_WALLS,
  TYRE_RACK,
  ...GIRDERS,
  ...DECK,
  ...POSTS.flatMap((place) => [post(place, 1, 0, FOOT), post(place, 0.55, FOOT, GIRDER)]),
  ...SHOP_POSTS.map((place) => post(place, 0.55, SHOP.sill, GIRDER)),
  // 店裡的兩台車：舉起來的黃車底下是暗的。
  { x0: 16.8, x1: 21.2, back: -16.8, front: -5.2, base: 4.9, top: 7.6 },
  { x0: 15.8, x1: 20.2, back: 7.5, front: 20.5, base: 0.5, top: 3.6 },
];
export const BRICK_GARAGE_LIGHTS: readonly LightPanel[] = [
  // 天窗與高窗外面的天空。
  ...SKYLIGHT_X.flatMap(([x0, x1]) =>
    SKYLIGHT_Z.map(([z0, z1]): LightPanel => ({ at: [(x0 + x1) / 2, CEILING - 0.2, (z0 + z1) / 2], facing: 'down', size: [x1 - x0, z1 - z0], color: SKY, strength: ((x1 - x0) * (z1 - z0)) / 42 })),
  ),
  ...WINDOWS.map(({ x0, x1, y0, y1 }): LightPanel => ({ at: [(x0 + x1) / 2, (y0 + y1) / 2, BACK + 0.2], facing: 180, size: [x1 - x0, y1 - y0], color: SKY, strength: 1.9 })),
  // 照在地上的陽光反射回來。
  ...SKYLIGHT_X.flatMap(([x0, x1]) =>
    SKYLIGHT_Z.map(([z0, z1]) => sunPatch(z0, z1))
      .filter(([north]) => north > BACK)
      .map(([north, south]): LightPanel => ({ at: [(x0 + x1) / 2 + SLANT.x * CEILING, 0.1, (north + south) / 2], facing: 'up', size: [x1 - x0, south - north], color: 0xffd9a8, strength: 1 })),
  ),
  // 店裡與房間裡暖黃的吊燈、招牌上面的兩盞小燈、儲藏室門口的一盞；候車室的窗。
  ...PENDANTS.map(({ x, z, strength }): LightPanel => ({ at: [x, PENDANT_Y, z], facing: 'down', size: [1.4, 1.4], color: 0xffbf72, strength })),
  ...SIGN_LAMP_X.map((x): LightPanel => ({ at: [x, 8.95, -28.75], facing: 'down', size: [0.4, 0.4], color: 0xffbf72, strength: 0.35 })),
  { at: [DOOR_LAMP.x, DOOR_LAMP.y - 0.2, 49.1], facing: 'down', size: [0.5, 0.5], color: 0xffbf72, strength: 0.7 },
  { at: [6, 5.6, 49.8], facing: 0, size: [9, 4], color: 0xffd9a0, strength: 0.5 },
];

/** 店面的玻璃是照白天的街道調的，倒影放大了九倍；室內裡外差不多亮，倒影淡一點、糊一點，店裡才看得清楚。 */
const INDOOR_GLASS = { high: { specularIntensity: 1.8, opacity: 0.14, roughness: 0.2 }, low: { specularIntensity: 0.5, opacity: 0.12 } } as const;

/** 套件的材質照套件的做法，磚換成舊磚，木頭另外一個網格；生鏽的鐵與水泥地併進相近的材質，省繪製數。 */
function assemble(name: string, { wood, rust, slab, ...kit }: AlleyParts, options: Parameters<typeof assembleBuilding>[2]): Group {
  kit.metal.push(...rust);
  kit.stone.push(...slab);
  const group = resurface(assembleBuilding(name, kit, options), 'brick', createOldBrick());
  const glass = group.getObjectByName(`${name}:glass`) as Mesh<BufferGeometry, MeshPhysicalMaterial> | undefined;
  glass?.material.setValues(INDOOR_GLASS[options.detail]);
  if (wood.length > 0) {
    const scale = ftToM(1);
    const mesh = new Mesh(mergeGeometries(wood).scale(scale, scale, scale), createTimber());
    mesh.name = `${name}:wood`;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}

export function createBrickGarage(options: BuildingOptions): Group {
  const building = new Group();
  building.name = 'brickGarage';
  const room = createAlleyParts();
  const roof = createAlleyParts();
  eastWall(room, roof, options);
  westWall(room, roof, options);
  northWall(room, roof, options);
  tuningShop(room, roof, options);
  tuningInside(room, options);
  southSide(room, roof, options);
  southRooms(room, options);
  neighbours(room, options);
  floorMarks(room, options);
  timberRoof(roof, options);
  const postTops = upperPosts(roof, options);
  overheadThings(roof, options);
  // 鏡頭一高過木樑的底面就看穿。
  const overhead = assemble('garageRoof', roof, { ...options, blocks: [{ x0: -50, x1: 45, back: -69, front: FRONT, base: GIRDER - 0.2, top: ROOF }], roof: true });
  building.add(
    createFloor(options),
    // 店比 9 ft 高一點：鏡頭不會抬高到店的上面去，隔著店的牆看車。
    assemble('garageRoom', room, { ...options, blocks: [...WALLS, { ...SHOP, top: SHOP.top + 1 }] }),
    createPosts(options, overhead.getObjectByName('garageRoof:wood') as Mesh, postTops),
    createShopCars(options.detail),
    overhead,
  );
  return building;
}
