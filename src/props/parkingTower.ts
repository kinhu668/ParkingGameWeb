// 5-6 機械停車塔（docs/web-japan-2-plan.md §2、§4）：外殼、正面、門廳、轉盤，與會動的門、鐵板、字幕燈。
// 尺寸與朝向見 parkingTowerKit.ts；車碰得到的東西在 level/obstacleOutlines.ts。
import { DoubleSide, Group, Mesh, type MeshStandardMaterial } from 'three';
import { mToFt } from '../core/units';
import { createScenerySurface } from '../materials/surfaceMaterial';
import type { LightPanel } from '../render/lightBake';
import { createSigns } from './japanSigns';
import { createBuild, type Build } from './neonKit';
import { occluderBox, registerOccluders } from './occluders';
import { createTowerFloor } from './parkingTowerFloor';
import { CANOPY, beacon, canopy, laneSign, lintel, towerFront } from './parkingTowerFront';
import { DOOR, LINTEL, LINTEL_HALF, ROOM, SHAFT, inMetres } from './parkingTowerKit';
import { reflectRoom } from './parkingTowerMirror';
import { createDoor, createPallet, createSignal, createTextSign } from './parkingTowerMoving';
import { TUBES, towerRoom } from './parkingTowerRoom';
import { hoistway, parkedAbove, towerShell } from './parkingTowerShell';
import { TRIM_FINISH, assembleBuilding, resurface, type BuildingBlock, type BuildingOptions } from './storefrontKit';

type Box = readonly [x0: number, x1: number, base: number, top: number, back: number, front: number];
const inFeet = ([x0, x1, base, top, back, front]: Box): BuildingBlock =>
  ({ x0: mToFt(x0), x1: mToFt(x1), base: mToFt(base), top: mToFt(top), back: mToFt(back), front: mToFt(front) });

const { half: OUT, back: REAR, front: FRONT, top: TOP } = SHAFT;
/** 正面的牆：門洞左右、門洞上面從 low 開始。 */
const frontWall = (inside: number, low: number): Box[] => [
  [-inside, -DOOR.half, 0, low, ROOM.front, FRONT],
  [DOOR.half, inside, 0, low, ROOM.front, FRONT],
  [-inside, inside, low, TOP, ROOM.front, FRONT],
];
/** 擋鏡頭的：門洞上面留到 LINTEL，鏡頭才跟得進門。門兩邊的牆往裡面加厚一點：太薄的不算（minFootprintM2）。 */
const WALLS = (
  [
    [-OUT, -ROOM.half, 0, TOP, REAR, FRONT],
    [ROOM.half, OUT, 0, TOP, REAR, FRONT],
    [-ROOM.half, ROOM.half, 0, TOP, REAR, ROOM.back],
    [-OUT, -DOOR.half, 0, TOP, FRONT - 0.48, FRONT],
    [DOOR.half, OUT, 0, TOP, FRONT - 0.48, FRONT],
    [-ROOM.half, ROOM.half, LINTEL, TOP, ROOM.front, FRONT],
  ] as Box[]
).map(inFeet);

/** 擋光的：牆板真的位置（柱子後面），門洞就是真的那麼高。 */
export const PARKING_TOWER_SOLIDS: readonly BuildingBlock[] = (
  [[-OUT, -3.2, 0, TOP, REAR, FRONT], [3.2, OUT, 0, TOP, REAR, FRONT], [-OUT, OUT, 0, TOP, REAR, ROOM.back - 0.06], ...frontWall(OUT, DOOR.top)] as Box[]
).map(inFeet);

/** 門廳兩側牆上的燈管。雨遮下的燈在門外，場地光只算裡面：它照在牆上的亮度畫在 parkingTowerFront.ts。 */
export const PARKING_TOWER_LIGHTS: readonly LightPanel[] = [-1, 1].flatMap((side) =>
  TUBES.z.map((z): LightPanel => {
    const at = [mToFt(side * TUBES.x), mToFt(TUBES.y), mToFt(z)] as const;
    return { at, facing: side > 0 ? 270 : 90, size: [mToFt(TUBES.long), 0.3], color: 0xf4f8ff, strength: 2 };
  }),
);

/** 烤漆鋼板：比套件的烤漆平，亮一點；雨痕淡淡的。 */
const steelPaint = (): MeshStandardMaterial =>
  createScenerySurface('plastic', {
    ...TRIM_FINISH,
    roughness: 0.62,
    normalScale: 0.08,
    overlays: { dirt: 0.22, streaks: 0.3 },
    parameters: { vertexColors: true, shadowSide: DoubleSide },
  });

/** 另外一組零件：照公尺做，合成自己的網格；掛在上面的招牌跟著它一起淡掉。 */
function separate(name: string, options: BuildingOptions, box: Box, make: (build: Build) => void, kind: { readonly roof?: true; readonly thin?: true }): Group {
  const build = createBuild(options);
  inMetres(build, make);
  const group = resurface(assembleBuilding(name, build.parts, { ...options, blocks: [inFeet(box)], ...kind }), 'trim', steelPaint());
  createSigns(name, build.faces, options).forEach((sign) => group.add(sign));
  return group;
}

/** 門廳上面一整支的塔：外殼、招牌、裡面的停車架。 */
function shaft(build: Build): void {
  towerShell(build);
  hoistway(build);
}

export function createParkingTower(options: BuildingOptions): Group {
  const build = createBuild(options);
  const low = options.detail === 'low';
  inMetres(build, (own) => {
    towerFront(own);
    towerRoom(own);
    beacon(own);
    laneSign(own);
  });
  const group = resurface(assembleBuilding('parkingTower', build.parts, { ...options, blocks: WALLS }), 'trim', steelPaint());
  // 盡頭的鏡子：低畫質只是一片亮的鋼板。
  const mirror = group.getObjectByName('parkingTower:steel');
  if (mirror instanceof Mesh && !low) {
    reflectRoom(mirror);
  }

  const door = createDoor();
  // 門開著的時候收在門楣裡：鏡頭在門外往裡看，門楣淡掉，它也要一起淡掉。
  registerOccluders(group, [{
    boxes: [occluderBox({ x: 0, y: (DOOR.top + LINTEL) / 2, z: door.position.z }, { x: 2 * DOOR.half, y: LINTEL - DOOR.top, z: 0.06 })],
    parts: [],
    meshes: [door, ...(door.children as Mesh[])],
    passable: true,
  }]);
  return group.add(
    ...createSigns('parkingTower', build.faces, options),
    separate('parkingTowerLintel', options, [-LINTEL_HALF, LINTEL_HALF, DOOR.top, LINTEL, ROOM.front, FRONT], ({ parts }) => { lintel(parts); }, { thin: true }),
    // 俯視的鏡頭要看得到門口、鐵板與整台車：上面的都看穿。
    separate('parkingTowerCanopy', options, [-CANOPY.half, CANOPY.half, 2.87, 3.2, FRONT, FRONT + CANOPY.deep], canopy, { roof: true }),
    separate('parkingTowerShaft', options, [-OUT, OUT, 4.2, TOP, REAR, FRONT], shaft, { roof: true }),
    separate('parkingTowerRacks', options, [-3.05, 3.05, 4.2, 7.4, ROOM.back, ROOM.front], parkedAbove, { roof: true }),
    createTowerFloor(),
    door,
    createSignal(door),
    createPallet(low),
    createTextSign(),
  );
}
