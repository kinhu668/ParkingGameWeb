// 關卡的障礙物與邊界（會撞到的東西）的模型：盒、圓柱、細桿的組合，全部程序化。
// 每一種一個 InstancedMesh（一個 draw call）；模型在本地座標的外框會被縮放成剛好等於碰撞盒的底面，
// 所以看到的佔地就是會撞到的範圍。停放車輛交給 createParkedCars（與背景車同一套車款與車牌）。
// 碰撞只看 level/collision.ts，不看這裡。
import {
  BoxGeometry,
  Color,
  Group,
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
  Quaternion,
  Vector3,
  type BufferGeometry,
  type Mesh,
} from 'three';
import { forward, headingToRotationY, right } from '../core/heading';
import { degToRad, ftToM } from '../core/units';
import type { BoundsFt, ObbFt } from '../level/collision';
import type { CarModelId } from '../vehicle/carModels';
import { PROP_SIGNS, signText } from '../level/environmentSigns';
import { INDOOR_ENVIRONMENT, type LevelEnvironment } from '../level/levelSchema';
import type { Terrain } from '../level/terrain';
import {
  OBSTACLE_DEFAULT_SIZE_FT,
  OBSTACLE_TYPES,
  type ObstacleType,
} from '../level/obstacleTypes';
import { createScenerySurface } from '../materials/surfaceMaterial';
import { SURFACE_SPECS, type SurfaceId } from '../materials/surfaces';
import type { VehicleDetail } from '../render/quality';
import { seatOn, standOn } from '../render/terrainView';
import { OCCLUSION_FADE_CONFIG as FADE, GARAGE_CONFIG } from '../render/renderConfig';
import { sitePlanOf } from '../sites';
import { createBinGeometry, createTrafficConeGeometry, tinted } from './lotProps';
import {
  occluderBox,
  registerCameraBlockers,
  registerOccluders,
  type Occluder,
} from './occluders';
import { createParkedCars } from './parkedCars';
import { assemble, bar, box, cylinder, lerp, roller, type Point } from './partShapes';
import { AMBULANCE_LABELS_FT, createAmbulanceGeometry } from './ambulance';
import { createDeliveryVanGeometry } from './deliveryVan';
import { createFireHydrantGeometry } from './fireHydrant';
import { FINE_LEAVES, SHRUB_COLORS, createLeafMaterial, createShrub, finishLeaves } from './foliage';
import { createFoodTruckGeometry } from './foodTruck';
import { createLampIslandGeometry, islandShrubs, type ShrubSpot } from './lampIsland';
import { createClearanceBarGeometry, createClearancePostGeometry } from './clearanceBar';
import { createColonnadeBeamGeometry } from './colonnadeBeam';
import { createGarageColumnGeometry } from './garageColumn';
import { createGarageParapetGeometry } from './garageRamp';
import { createPillarGeometry } from './pillar';
import { createPineappleStandeeGeometry } from './pineappleStandee';
import { createSurfSuvGeometry } from './surfSuv';
import { createSignMesh, type SignStyleId } from './signs';
import { createUmbrellaTableGeometry } from './umbrellaTable';

/** 要畫的東西：關卡的障礙物、（選填的）可行駛範圍與環境。LevelDefinition 本身就符合這個形狀。 */
export interface ObstacleSource {
  readonly id?: string;
  /** model：停放車輛的車款（關卡解析時決定）；不給 = 轎車。 */
  readonly obstaclesFt: readonly (ObbFt & {
    readonly type: ObstacleType;
    readonly model?: CarModelId;
  })[];
  readonly boundsFt?: BoundsFt;
  /** 決定牆與邊界畫成什麼樣子；不給 = 停車場。 */
  readonly environment?: LevelEnvironment;
}

/** 邊界怎麼畫：高度、往外的厚度、顏色（英尺）。內緣一定貼齊可行駛範圍。 */
export interface BoundsStyle {
  readonly heightFt: number;
  /** 往可行駛範圍外面長多厚（純視覺；碰撞盒的厚度在 collision.ts）。 */
  readonly depthFt: number;
  readonly color: number;
}

/** 停車場的邊界是矮路緣：不擋視線，但看得出範圍。 */
const CURB_BOUNDS: BoundsStyle = { heightFt: 0.6, depthFt: 4, color: 0xb9b4a8 };

/**
 * 各環境的邊界。街道是人行道的路緣；巷子的邊界就是兩旁的建築（很厚的一整塊，
 * 鏡頭跑到牆後面時在方塊裡面，背面不畫，所以看得穿）；室內車庫的邊界是頂到天花板的水泥牆。
 */
export const BOUNDS_STYLES: Readonly<Record<LevelEnvironment, BoundsStyle>> = {
  open_lot: CURB_BOUNDS,
  warehouse_club: CURB_BOUNDS,
  post_office: CURB_BOUNDS,
  city_street: { heightFt: 0.5, depthFt: 4, color: 0xb3afa4 },
  narrow_alley: { heightFt: 22, depthFt: 45, color: 0x70503f },
  parking_garage: { heightFt: GARAGE_CONFIG.ceilingFt, depthFt: 3, color: 0xa9a8a2 },
};

/** 牆（JSON 的 wall）的高度與顏色。 */
export const WALL_STYLES: Readonly<Record<LevelEnvironment, { heightFt: number; color: number }>> = {
  open_lot: { heightFt: 7, color: 0x9a8b7d },
  warehouse_club: { heightFt: 7, color: 0x9a8b7d },
  post_office: { heightFt: 7, color: 0x8e5a48 },
  city_street: { heightFt: 7, color: 0x9a8b7d },
  narrow_alley: { heightFt: 22, color: 0x82584a },
  parking_garage: { heightFt: GARAGE_CONFIG.ceilingFt, color: 0xa9a8a2 },
};

// ── 各種障礙物的零件（本地 X = 橫向、−Z = 前方，與車的模型相同）─────────────

/** 購物車：鐵絲籃（上寬下窄、前面斜）、底架、四個輪子、青綠色的把手。把手在後方（+Z）。鐵絲、管子與底板都是方條，輪子另外給。 */
export function shoppingCartParts(offsetX = 0, offsetZ = 0): { readonly bars: BufferGeometry[]; readonly wheels: BufferGeometry[] } {
  const metal = 0xc4cad0;
  const wire = 0.07;
  const bars: BufferGeometry[] = [];
  const wheels: BufferGeometry[] = [];
  const at = (x: number, y: number, z: number): Point => [x + offsetX, y, z + offsetZ];
  const bottomY = 1.4;
  const topY = 2.9;
  // 籃底與籃口的四個角（前面往前斜出去）。
  const bottom = { halfX: 0.8, frontZ: -1.2, rearZ: 1.4 };
  const top = { halfX: 0.96, frontZ: -1.52, rearZ: 1.45 };
  for (const side of [-1, 1]) {
    for (const z of [-1.3, 1.3]) {
      wheels.push(roller(0.2, 0.12, side * 0.78 + offsetX, 0.2, z + offsetZ, 0x232527));
      bars.push(bar(at(side * 0.78, 0.2, z), at(side * 0.78, 0.5, z), 0.08, metal));
    }
    // 底架與後方撐起把手的立桿。
    bars.push(bar(at(side * 0.78, 0.5, -1.4), at(side * 0.78, 0.5, 1.4), 0.1, metal));
    bars.push(bar(at(side * 0.78, 0.5, 1.4), at(side * 0.92, 3.3, 1.5), 0.09, metal));
    // 籃子側面：上下兩圈、中間一圈、直條。
    for (const t of [0, 0.5, 1]) {
      const y = lerp(bottomY, topY, t);
      const halfX = lerp(bottom.halfX, top.halfX, t);
      bars.push(
        bar(
          at(side * halfX, y, lerp(bottom.frontZ, top.frontZ, t)),
          at(side * halfX, y, lerp(bottom.rearZ, top.rearZ, t)),
          wire,
          metal,
        ),
      );
    }
    for (let slat = 0; slat <= 6; slat += 1) {
      const t = slat / 6;
      bars.push(
        bar(
          at(side * bottom.halfX, bottomY, lerp(bottom.frontZ, bottom.rearZ, t)),
          at(side * top.halfX, topY, lerp(top.frontZ, top.rearZ, t)),
          wire,
          metal,
        ),
      );
    }
  }
  // 籃子前後兩面。
  for (const end of ['frontZ', 'rearZ'] as const) {
    for (const t of [0, 0.5, 1]) {
      const y = lerp(bottomY, topY, t);
      const halfX = lerp(bottom.halfX, top.halfX, t);
      const z = lerp(bottom[end], top[end], t);
      bars.push(bar(at(-halfX, y, z), at(halfX, y, z), wire, metal));
    }
    for (let slat = 1; slat <= 3; slat += 1) {
      const t = slat / 4;
      bars.push(
        bar(
          at(lerp(-bottom.halfX, bottom.halfX, t), bottomY, bottom[end]),
          at(lerp(-top.halfX, top.halfX, t), topY, top[end]),
          wire,
          metal,
        ),
      );
    }
  }
  bars.push(box(1.6, 0.05, 2.6, offsetX, bottomY - 0.02, 0.1 + offsetZ, 0x9aa1a8));
  // 把手。
  bars.push(bar(at(-0.96, 3.3, 1.5), at(0.96, 3.3, 1.5), 0.14, 0x1f8f8a));
  return { bars, wheels };
}

/** 推車回收架：兩側欄杆、封閉的前端、門形的招牌架，裡面套著幾台推車。開口在後方（+Z）。 */
function cartCorralParts(): BufferGeometry[] {
  const rail = 0x8d99a6;
  const parts: BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    for (let post = 0; post <= 4; post += 1) {
      parts.push(box(0.2, 3.6, 0.2, side * 2.9, 0, lerp(-7.9, 7.9, post / 4), rail));
    }
    for (const y of [1.4, 3.4]) {
      parts.push(box(0.14, 0.14, 16, side * 2.93, y, 0, rail));
    }
    // 招牌架的兩根立柱：包住欄杆最前面那一根。
    parts.push(box(0.27, 7.2, 0.27, side * 2.88, 0, -7.88, 0x5c6670));
  }
  for (const y of [1.4, 3.4]) {
    parts.push(box(6, 0.14, 0.14, 0, y, -7.93, rail));
  }
  // 招牌的底板（字另外貼在兩面）。
  parts.push(box(5.9, 1.7, 0.16, 0, 5.4, -7.88, 0x12706c));
  // 套在一起的推車：左邊三台、右邊兩台。
  for (const [x, z] of [
    [-1.3, -5.6],
    [-1.3, -4.4],
    [-1.3, -3.2],
    [1.3, -5.4],
    [1.3, -4.2],
  ] as const) {
    const { bars, wheels } = shoppingCartParts(x, z);
    parts.push(...bars, ...wheels);
  }
  return parts;
}

/** 垃圾子母車：深綠色的箱體、黑色的掀蓋、兩側的叉槽、四個小輪。長邊沿 X。 */
function dumpsterParts(): BufferGeometry[] {
  const body = 0x2f5d50;
  const trim = 0x234a3f;
  const parts: BufferGeometry[] = [
    box(5.4, 3.2, 3.3, 0, 0.45, 0, body),
    box(5.6, 0.2, 3.5, 0, 3.65, 0, trim),
    box(2.72, 0.16, 3.4, -1.39, 3.85, 0, 0x1e2022),
    box(2.72, 0.16, 3.4, 1.39, 3.85, 0, 0x26282b),
    box(5.5, 0.3, 0.3, 0, 3.85, 1.55, 0x1e2022),
  ];
  for (const side of [-1, 1]) {
    parts.push(box(0.3, 0.6, 2.6, side * 2.85, 1.9, 0, trim));
    for (const z of [-1.3, 1.3]) {
      parts.push(roller(0.26, 0.2, side * 2.3, 0.26, z, 0x1a1b1c));
    }
    for (const x of [-1.8, 0, 1.8]) {
      parts.push(box(0.16, 2.8, 0.1, x, 0.6, side * 1.7, trim));
    }
  }
  return parts;
}

/** 投遞箱：四支腳、深綠色的箱體、圓頂、米白色的腰帶、前面的投信口。字（MAIL）另外貼。 */
function mailboxParts(): BufferGeometry[] {
  const green = 0x1f5b3a;
  const parts: BufferGeometry[] = [
    box(1.8, 2.3, 1.8, 0, 0.9, 0, green),
    roller(0.9, 1.8, 0, 3.2, 0, green),
    box(1.8, 0.22, 1.8, 0, 1.25, 0, 0xe9e2cf),
    // 投信口的拉門與把手。
    box(1.4, 0.5, 0.05, 0, 3.05, -0.875, 0x163f29),
    box(0.9, 0.08, 0.05, 0, 3.2, -0.875, 0xc9ced3),
  ];
  for (const x of [-0.72, 0.72]) {
    for (const z of [-0.72, 0.72]) {
      parts.push(box(0.18, 0.9, 0.18, x, 0, z, 0x163f29));
    }
  }
  return parts;
}

/** 木棧板：三根縱樑、底板、上面七片面板（深淺交錯）。 */
function palletParts(): BufferGeometry[] {
  const parts: BufferGeometry[] = [];
  for (const x of [-1.55, 0, 1.55]) {
    parts.push(box(0.3, 0.3, 4, x, 0.08, 0, 0x8f6c41));
  }
  for (const z of [-1.75, 0, 1.75]) {
    parts.push(box(3.4, 0.08, 0.5, 0, 0, z, 0x9c7748));
  }
  for (let board = 0; board < 7; board += 1) {
    parts.push(
      box(3.4, 0.1, 0.46, 0, 0.38, lerp(-1.77, 1.77, board / 6), board % 2 === 0 ? 0xb08a5a : 0xa27d4f),
    );
  }
  return parts;
}

/** 疊高的棧板貨物：棧板上兩層紙箱（各四箱）、淺色的纏膜頂蓋與綑帶。 */
function palletStackParts(): BufferGeometry[] {
  const parts = palletParts();
  const tones = [0xb9925e, 0xa9834f, 0xc19a66, 0xb08a58];
  [0.5, 2.22].forEach((y, tier) => {
    [-1, 1].forEach((sideX, column) => {
      [-1, 1].forEach((sideZ, row) => {
        parts.push(
          box(1.58, 1.68, 1.86, sideX * 0.82, y, sideZ * 0.96, tones[(tier + column + row) % tones.length] ?? 0xb9925e),
        );
      });
    });
  });
  parts.push(box(3.3, 0.06, 3.9, 0, 3.92, 0, 0xd9dee2));
  for (const x of [-0.85, 0.85]) {
    parts.push(box(0.16, 3.5, 3.98, x, 0.48, 0, 0xdfe6ea));
  }
  return parts;
}

/** 護柱：黃色的鋼柱、白色反光帶、圓頂。 */
function bollardParts(): BufferGeometry[] {
  return [
    cylinder(0.4, 0.4, 0.08, 0, 0, 0, 0x4a4d52),
    cylinder(0.34, 0.36, 2.7, 0, 0, 0, 0xe2c33b),
    cylinder(0.37, 0.37, 0.3, 0, 2, 0, 0xf2f2ee),
    cylinder(0.12, 0.34, 0.3, 0, 2.7, 0, 0xe2c33b),
  ];
}

/** 橫桿路障：兩支 A 字腳、上下兩條橘白相間的橫板。長邊沿 X。 */
function barrierParts(): BufferGeometry[] {
  const leg = 0xd9d9d4;
  const parts: BufferGeometry[] = [];
  for (const x of [-2.6, 2.6]) {
    parts.push(box(0.26, 0.14, 1.5, x, 0, 0, leg));
    parts.push(bar([x, 0.1, -0.68], [x, 3.1, 0], 0.16, leg));
    parts.push(bar([x, 0.1, 0.68], [x, 3.1, 0], 0.16, leg));
  }
  for (let stripe = 0; stripe < 8; stripe += 1) {
    const x = -2.625 + 0.75 * stripe;
    parts.push(box(0.75, 0.62, 0.12, x, 2.35, 0, stripe % 2 === 0 ? 0xf26a1b : 0xf4f1e8));
    parts.push(box(0.75, 0.36, 0.12, x, 1.2, 0, stripe % 2 === 0 ? 0xf4f1e8 : 0xf26a1b));
  }
  return parts;
}

/** 行人欄杆的一節（8 × 0.5 ft、高 3.6 ft）：兩端的立柱與底板、扶手、下橫桿、中間一排直桿。長邊沿 X。 */
function railingParts(): BufferGeometry[] {
  const metal = 0x8d99a6;
  const parts: BufferGeometry[] = [box(8, 0.2, 0.24, 0, 3.4, 0, metal), box(7.5, 0.12, 0.12, 0, 0.45, 0, metal)];
  for (const x of [-3.875, 3.875]) {
    parts.push(box(0.25, 3.4, 0.25, x, 0, 0, metal));
    parts.push(box(0.24, 0.06, 0.5, x, 0, 0, 0x5c6670));
  }
  const balusters = 15;
  for (let index = 0; index < balusters; index += 1) {
    parts.push(box(0.07, 2.83, 0.07, lerp(-3.3, 3.3, index / (balusters - 1)), 0.57, 0, metal));
  }
  return parts;
}

/** 花台：水泥箱、深色的土；灌木另外種（shrubsOn）。 */
function planterParts(): BufferGeometry[] {
  return [box(4, 1.5, 4, 0, 0, 0, 0x9a9a8e), box(3.5, 0.14, 3.5, 0, 1.5, 0, 0x3b2e24)];
}

const PLANTER_SHRUBS: readonly ShrubSpot[] = [
  { x: -0.75, y: 2.2, z: -0.6, radius: 1.05 },
  { x: 0.7, y: 2.3, z: 0.5, radius: 1.15 },
  { x: -0.5, y: 2.1, z: 0.9, radius: 0.85 },
  { x: 0.8, y: 2, z: -0.9, radius: 0.8 },
];

/** 畫成實例化模型的類型（停放車輛另外走 createParkedCars）。 */
export type ModelObstacleType = Exclude<ObstacleType, 'parked_car'>;

/** 每一種的幾何（公尺）。牆是單位方塊（底面在 y = 0），高度與顏色由實例決定。 */
export function createObstacleGeometry(type: ModelObstacleType): BufferGeometry {
  switch (type) {
    case 'cone':
      return createTrafficConeGeometry();
    case 'trash_bin':
      return createBinGeometry();
    case 'shopping_cart': {
      const { bars, wheels } = shoppingCartParts();
      return assemble([...bars, ...wheels]);
    }
    case 'cart_corral':
      return assemble(cartCorralParts());
    case 'dumpster':
      return assemble(dumpsterParts());
    case 'mailbox':
      return assemble(mailboxParts());
    case 'pallet':
      return assemble(palletParts());
    case 'pallet_stack':
      return assemble(palletStackParts());
    case 'bollard':
      return assemble(bollardParts());
    case 'barrier':
      return assemble(barrierParts());
    case 'planter':
      return assemble(planterParts());
    case 'lamp_island':
      return createLampIslandGeometry();
    case 'pillar':
      return createPillarGeometry();
    case 'food_truck':
      return createFoodTruckGeometry();
    case 'delivery_van':
      return createDeliveryVanGeometry();
    case 'ambulance':
      return createAmbulanceGeometry();
    case 'surf_suv':
      return createSurfSuvGeometry();
    case 'pineapple_standee':
      return createPineappleStandeeGeometry();
    case 'umbrella_table':
      return createUmbrellaTableGeometry();
    case 'fire_hydrant':
      return createFireHydrantGeometry();
    case 'railing':
      return assemble(railingParts());
    case 'garage_column':
      return createGarageColumnGeometry();
    case 'clearance_post':
      return createClearancePostGeometry();
    case 'garage_parapet':
      return createGarageParapetGeometry();
    case 'wall':
      return tinted(new BoxGeometry(1, 1, 1).translate(0, 0.5, 0), 0xffffff);
  }
}

const MODEL_ROUGHNESS = 0.78;
const OBSTACLE_METALNESS_MAX = 0.45;

/** 斜坡上仍然直立的障礙物：固定在地上的消防栓、放平的垃圾桶。其餘的（車、交通錐…）貼著坡面。 */
const UPRIGHT_OBSTACLES: ReadonlySet<ObstacleType> = new Set(['fire_hydrant', 'trash_bin']);

/** 每種障礙物是什麼表面（牆另外依環境決定，見 WALL_SURFACES）。 */
export const OBSTACLE_SURFACES: Readonly<Record<Exclude<ObstacleType, 'parked_car' | 'wall'>, SurfaceId>> = {
  cone: 'plastic',
  shopping_cart: 'galvanized',
  cart_corral: 'galvanized',
  trash_bin: 'paintedMetal',
  dumpster: 'rustedIron',
  mailbox: 'paintedMetal',
  pallet: 'plaster',
  pallet_stack: 'plaster',
  bollard: 'paintedMetal',
  barrier: 'plastic',
  planter: 'concrete',
  lamp_island: 'pavement',
  pillar: 'concrete',
  // 這幾台車用車漆（沒有髒污與水痕的疊層）：塗裝鋼的鏽斑會點在深色的玻璃與輪胎上。
  food_truck: 'carPaint',
  delivery_van: 'carPaint',
  ambulance: 'carPaint',
  surf_suv: 'carPaint',
  pineapple_standee: 'plastic',
  umbrella_table: 'plastic',
  fire_hydrant: 'paintedMetal',
  railing: 'galvanized',
  garage_column: 'concrete',
  clearance_post: 'paintedMetal',
  garage_parapet: 'concrete',
};

/** 牆（JSON 的 wall 與巷子的邊界）在各環境是什麼表面：郵局與巷子是磚，其餘是水泥。 */
export const WALL_SURFACES: Readonly<Record<LevelEnvironment, SurfaceId>> = {
  open_lot: 'concrete',
  warehouse_club: 'concrete',
  post_office: 'brick',
  city_street: 'concrete',
  narrow_alley: 'brick',
  parking_garage: 'concrete',
};

/** 障礙物在世界座標的矩陣：模型的外框（本地 X、Z）縮放成碰撞盒的寬與長，立在地面上。 */
function obstacleMatrix(obstacle: ObbFt, geometry: BufferGeometry, heightScale = 1): Matrix4 {
  geometry.computeBoundingBox();
  const size = new Vector3();
  const center = new Vector3();
  geometry.boundingBox?.getSize(size);
  geometry.boundingBox?.getCenter(center);
  const scale = new Vector3(ftToM(obstacle.widthFt) / size.x, heightScale, ftToM(obstacle.lengthFt) / size.z);
  const rotation = new Quaternion().setFromAxisAngle(
    new Vector3(0, 1, 0),
    headingToRotationY(degToRad(obstacle.headingDeg)),
  );
  // 先把模型外框的中心移到原點，再縮放、旋轉、擺到碰撞盒的中心。
  return new Matrix4()
    .compose(new Vector3(ftToM(obstacle.centerXFt), 0, ftToM(obstacle.centerZFt)), rotation, scale)
    .multiply(new Matrix4().makeTranslation(-center.x, 0, -center.z));
}

/** 安全島與花台裡的灌木：葉子有自己的材質，不能併進障礙物的模型。 */
function shrubsOn(type: ObstacleType, obstacles: readonly ObbFt[], detail: VehicleDetail): InstancedMesh | undefined {
  const matrices = obstacles.flatMap((obstacle, index) => {
    const spots = type === 'lamp_island' ? islandShrubs(obstacle.lengthFt) : type === 'planter' ? PLANTER_SHRUBS : [];
    const place = new Matrix4()
      .makeTranslation(ftToM(obstacle.centerXFt), 0, ftToM(obstacle.centerZFt))
      .multiply(new Matrix4().makeRotationY(headingToRotationY(degToRad(obstacle.headingDeg))));
    return spots.map(({ x, y, z, radius }, spot) =>
      new Matrix4()
        .compose(
          new Vector3(ftToM(x), ftToM(y), ftToM(z)),
          new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), (index + spot) * 2.399),
          new Vector3(1, 0.85, 1).multiplyScalar(ftToM(radius)),
        )
        .premultiply(place),
    );
  });
  if (matrices.length === 0) {
    return undefined;
  }
  const shrubs = new InstancedMesh(createShrub(detail), createLeafMaterial(FINE_LEAVES, detail === 'low'), matrices.length);
  matrices.forEach((matrix, index) => {
    shrubs.setMatrixAt(index, matrix);
    shrubs.setColorAt(index, new Color(SHRUB_COLORS[index % SHRUB_COLORS.length]));
  });
  shrubs.name = 'obstacleShrubs';
  finishLeaves(shrubs);
  return shrubs;
}

/** 邊界四面的視覺方塊（英尺）：北、南、西、東。內緣貼齊可行駛範圍，南北兩面把轉角補滿。 */
export function boundsVisualBoxesFt(bounds: BoundsFt, depthFt: number): readonly ObbFt[] {
  const widthFt = bounds.maxXFt - bounds.minXFt;
  const lengthFt = bounds.maxZFt - bounds.minZFt;
  const centerXFt = (bounds.minXFt + bounds.maxXFt) / 2;
  const centerZFt = (bounds.minZFt + bounds.maxZFt) / 2;
  const across = { centerXFt, widthFt: widthFt + 2 * depthFt, lengthFt: depthFt, headingDeg: 0 };
  const along = { centerZFt, widthFt: depthFt, lengthFt, headingDeg: 0 };
  return [
    { ...across, centerZFt: bounds.minZFt - depthFt / 2 },
    { ...across, centerZFt: bounds.maxZFt + depthFt / 2 },
    { ...along, centerXFt: bounds.minXFt - depthFt / 2 },
    { ...along, centerXFt: bounds.maxXFt + depthFt / 2 },
  ];
}

/** 巷子四面建築的高度倍數與明暗（北、南、西、東），屋頂才不會是同一個平面。 */
const BOUNDS_SIDE_VARIATION = [
  { height: 1.18, shade: 0.92 },
  { height: 0.9, shade: 1.06 },
  { height: 1, shade: 1 },
  { height: 1.1, shade: 0.86 },
] as const;

/**
 * 貼在模型上的字：投遞箱前面的 MAIL、推車回收架招牌兩面的 CART RETURN、餐車車頂招牌兩面的店名、
 * 貨車車身兩側的字樣。其他種類沒有。
 * 每一片都有自己專用的材質，所以可以跟著它的模型一起淡（遮擋半透明）。
 */
function obstacleLabels(type: ModelObstacleType, obstacle: ObbFt): Mesh[] {
  const headingRad = degToRad(obstacle.headingDeg);
  const ahead = forward(headingRad);
  const side = right(headingRad);
  const x = ftToM(obstacle.centerXFt);
  const z = ftToM(obstacle.centerZFt);
  /** 車身兩側各一片：牌面中心在模型本地（右 rightFt、前 aheadFt、高 yFt），字朝車外。 */
  const sidePlates = (
    text: string,
    style: SignStyleId,
    rightFt: readonly [number, number],
    aheadFt: number,
    yFt: number,
    widthFt: number,
    heightFt: number,
    glow: number,
  ): Mesh[] =>
    rightFt.map((offsetFt, index) =>
      createSignMesh({
        text,
        style,
        x: x + ftToM(side.x * offsetFt + ahead.x * aheadFt),
        y: ftToM(yFt),
        z: z + ftToM(side.z * offsetFt + ahead.z * aheadFt),
        facingRad: headingRad + (index === 0 ? Math.PI / 2 : -Math.PI / 2),
        widthM: ftToM(widthFt),
        heightM: ftToM(heightFt),
        glow,
      }),
    );
  if (type === 'food_truck') {
    // 車頂招牌板的兩面（foodTruck.ts 的 marqueeParts：板面在本地 X = 2.35 與 2.05）。
    return sidePlates(PROP_SIGNS.foodTruck, 'foodTruck', [2.37, 2.03], -1.5, 11.15, 9, 1.3, 0.3);
  }
  if (type === 'delivery_van') {
    // 貨廂兩側、色帶上方的字樣（deliveryVan.ts：車身側面在本地 X = ±3.22）。
    return sidePlates(PROP_SIGNS.deliveryVan, 'parcel', [3.27, -3.27], -3.2, 6.7, 7.5, 1.5, 0);
  }
  if (type === 'ambulance') {
    // 車廂兩側的單位名稱與編號、車尾門上方的 AMBULANCE（位置在 ambulance.ts 的 AMBULANCE_LABELS_FT）。
    const { side: name, unit, rear } = AMBULANCE_LABELS_FT;
    const plates = (text: string, plate: typeof name): Mesh[] =>
      sidePlates(
        text,
        'ambulance',
        [plate.rightFt, -plate.rightFt],
        plate.aheadFt,
        plate.yFt,
        plate.widthFt,
        plate.heightFt,
        0,
      );
    return [
      ...plates(PROP_SIGNS.ambulance, name),
      ...plates(PROP_SIGNS.ambulanceUnit, unit),
      createSignMesh({
        text: PROP_SIGNS.ambulanceRear,
        style: 'ambulance',
        x: x + ftToM(ahead.x * rear.aheadFt),
        y: ftToM(rear.yFt),
        z: z + ftToM(ahead.z * rear.aheadFt),
        facingRad: headingRad + Math.PI,
        widthM: ftToM(rear.widthFt),
        heightM: ftToM(rear.heightFt),
        glow: 0,
      }),
    ];
  }
  if (type === 'mailbox') {
    const outM = ftToM(obstacle.lengthFt / 2 + 0.03);
    return [
      createSignMesh({
        text: signText('post_office', 'MAIL'),
        style: 'mail',
        x: x + ahead.x * outM,
        y: ftToM(2.15),
        z: z + ahead.z * outM,
        facingRad: headingRad,
        widthM: ftToM(1.3),
        heightM: ftToM(0.55),
        glow: 0,
      }),
    ];
  }
  if (type === 'cart_corral') {
    return [1, -1].map((face) => {
      const outM = ftToM(obstacle.lengthFt / 2 - 0.12 + face * 0.1);
      return createSignMesh({
        text: signText('warehouse_club', 'CART RETURN'),
        style: 'club',
        x: x + ahead.x * outM,
        y: ftToM(6.25),
        z: z + ahead.z * outM,
        facingRad: face > 0 ? headingRad : headingRad + Math.PI,
        widthM: ftToM(5.6),
        heightM: ftToM(1.45),
        glow: 0.25,
      });
    });
  }
  return [];
}

/** 相鄰兩根柱子的中心相距不超過這麼多英尺，柱頭上就跨一根橫樑（柱列的柱距是 10.5 ft）。 */
const PILLAR_BEAM_MAX_SPAN_FT = 14;
/** 限高桿：兩根立柱的中心相距不超過這麼多英尺，中間就架一根橫桿（一個車道 10–20 ft）。 */
const CLEARANCE_BAR_MAX_SPAN_FT = 22;
/** 限高牌（橫桿兩面各一塊）：最寬多寬、多高（英尺）。 */
const CLEARANCE_SIGN_FT = { maxWidth: 9, height: 0.8 } as const;

/** 一對立柱之間的跨距：長度（英尺，取到 0.01）、正中間的位置（英尺）與兩根的連線方向。 */
interface PostSpan {
  readonly spanFt: number;
  readonly centerXFt: number;
  readonly centerZFt: number;
  readonly dxFt: number;
  readonly dzFt: number;
}

/** 每一對中心相距不超過 maxSpanFt 的立柱。 */
function postSpans(posts: readonly ObbFt[], maxSpanFt: number): PostSpan[] {
  const spans: PostSpan[] = [];
  posts.forEach((from, index) => {
    for (const to of posts.slice(index + 1)) {
      const dxFt = to.centerXFt - from.centerXFt;
      const dzFt = to.centerZFt - from.centerZFt;
      const spanFt = Math.round(Math.hypot(dxFt, dzFt) * 100) / 100;
      if (spanFt <= maxSpanFt) {
        spans.push({
          spanFt,
          centerXFt: (from.centerXFt + to.centerXFt) / 2,
          centerZFt: (from.centerZFt + to.centerZFt) / 2,
          dxFt,
          dzFt,
        });
      }
    }
  });
  return spans;
}

/**
 * 跨在一對對立柱之間的東西（柱列頂上的橫樑、限高桿的橫桿）：模型的本地 Z 對準兩根立柱的連線，原點在正中間、高度 yM。
 * 只是裝飾，不是障礙物：車從下面過。同一種跨距共用一個 InstancedMesh。
 */
function createSpanMeshes(
  spans: readonly PostSpan[],
  yM: number,
  createGeometry: (spanFt: number) => BufferGeometry,
  material: MeshStandardMaterial,
  name: string,
): InstancedMesh[] {
  const matricesBySpan = new Map<number, Matrix4[]>();
  for (const span of spans) {
    const matrix = new Matrix4().compose(
      new Vector3(ftToM(span.centerXFt), yM, ftToM(span.centerZFt)),
      new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.atan2(span.dxFt, span.dzFt)),
      new Vector3(1, 1, 1),
    );
    matricesBySpan.set(span.spanFt, [...(matricesBySpan.get(span.spanFt) ?? []), matrix]);
  }
  return [...matricesBySpan].map(([spanFt, matrices]) => {
    const mesh = new InstancedMesh(createGeometry(spanFt), material, matrices.length);
    matrices.forEach((matrix, instance) => mesh.setMatrixAt(instance, matrix));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.name = name;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  });
}

/** 限高牌：每一根橫桿的兩面各一塊，寫樑底的高度。牌子的下緣與橫桿的底面齊平。 */
function clearanceSigns(spans: readonly PostSpan[]): Mesh[] {
  return spans.flatMap((span) => {
    // 牌面朝橫桿的兩側（與兩根立柱的連線垂直）。
    const facingRad = Math.atan2(-span.dzFt, -span.dxFt);
    return [0, Math.PI].map((turnRad) => {
      const ahead = forward(facingRad + turnRad);
      const outFt = 0.23;
      return createSignMesh({
        text: signText('parking_garage', 'CLEARANCE 6 FT 8 IN'),
        style: 'alley',
        x: ftToM(span.centerXFt + ahead.x * outFt),
        y: ftToM(GARAGE_CONFIG.beamClearFt + CLEARANCE_SIGN_FT.height / 2),
        z: ftToM(span.centerZFt + ahead.z * outFt),
        facingRad: facingRad + turnRad,
        widthM: ftToM(Math.min(CLEARANCE_SIGN_FT.maxWidth, span.spanFt - 3)),
        heightM: ftToM(CLEARANCE_SIGN_FT.height),
        glow: 0,
      });
    });
  });
}

/**
 * 建立障礙物與邊界的模型。
 * 子物件：每種障礙物一個 InstancedMesh（`obstacle:<type>`，userData.obstacleIndices 是各實例在 JSON 裡的索引）、
 * 停放車輛的群組（`parkedCars`，同樣有 obstacleIndices）、邊界（`bounds`）、貼在障礙物上的字（`sign`）、
 * 柱列頂上的橫樑（`pillarBeams`）。
 * @param detail 停放車輛輪圈的細分（跟著畫質級別）
 * @param terrain 斜坡關：車與會倒的東西坐到坡面上，UPRIGHT_OBSTACLES 直立（邊界與柱列的橫樑不動；
 *   擋住鏡頭的範圍仍然照平地登記）；不給 = 平地
 */
export function createObstacleMeshes(
  source: ObstacleSource,
  detail: VehicleDetail = 'high',
  terrain?: Terrain,
): Group {
  const group = new Group();
  group.name = 'obstacles';
  const seat = terrain === undefined ? undefined : seatOn(terrain);
  const environment = source.environment ?? 'open_lot';
  // 每種障礙物一種表面（各部分的顏色仍在頂點顏色裡）；同一種表面共用一個材質。
  const materials = new Map<SurfaceId, MeshStandardMaterial>();
  const materialFor = (surface: SurfaceId): MeshStandardMaterial => {
    const existing = materials.get(surface);
    if (existing !== undefined) {
      return existing;
    }
    const created = createScenerySurface(surface, {
      color: 0xffffff,
      roughness: MODEL_ROUGHNESS,
      // 模型上的金屬是上了漆的：金屬度壓低，顏色才是頂點顏色，不是一面鏡子。
      metalness: Math.min(SURFACE_SPECS[surface].metalness, OBSTACLE_METALNESS_MAX),
      // 巷子與郵局的舊磚牆：灰縫也跟著暗，不是一格一格的白線。
      ...(surface === 'brick' ? { overlayTint: 0.6 } : {}),
      parameters: { vertexColors: true },
    });
    materials.set(surface, created);
    return created;
  };
  const wallSurface = WALL_SURFACES[environment];

  const indicesByType = new Map<ObstacleType, number[]>();
  source.obstaclesFt.forEach((obstacle, index) => {
    const list = indicesByType.get(obstacle.type) ?? [];
    list.push(index);
    indicesByType.set(obstacle.type, list);
  });
  const obstacleAt = (index: number): ObstacleSource['obstaclesFt'][number] => {
    const obstacle = source.obstaclesFt[index];
    if (obstacle === undefined) {
      throw new Error(`沒有第 ${index} 個障礙物`);
    }
    return obstacle;
  };

  // 有基地資料的關，花圃、人行道與路緣是一整片基地（siteGround.ts），不是一個個障礙物的模型。
  const hasSite = sitePlanOf(source) !== undefined;
  for (const type of OBSTACLE_TYPES) {
    const indices = indicesByType.get(type);
    if (indices === undefined || (hasSite && type === 'lamp_island')) {
      continue;
    }
    if (type === 'parked_car') {
      // 與背景車同一套車款；車色由障礙物在 JSON 裡的索引決定（固定，不用亂數）。
      const placements = indices.map((index) => {
        const car = obstacleAt(index);
        return {
          x: ftToM(car.centerXFt),
          z: ftToM(car.centerZFt),
          y: 0,
          headingRad: degToRad(car.headingDeg),
          variant: ((index * 0.381966 + 0.07) % 1 + 1) % 1,
          model: car.model ?? 'sedan',
        };
      });
      const cars = createParkedCars(placements, detail, seat);
      cars.userData.obstacleIndices = indices;
      // 每一款的網格也記下各實例是哪個障礙物（obstacleInstances 用）。
      for (const child of cars.children) {
        const members = child.userData.cars as readonly number[] | undefined;
        if (members !== undefined) {
          child.userData.obstacleIndices = members.map((car) => indices[car]);
        }
      }
      group.add(cars);
      continue;
    }
    // 安全島照這一關的尺寸建（同一關裡的都一樣大）；其餘的用預設尺寸的模型。
    const geometry =
      type === 'lamp_island' ? createLampIslandGeometry(obstacleAt(indices[0] ?? 0)) : createObstacleGeometry(type);
    geometry.computeBoundingBox();
    const mesh = new InstancedMesh(
      geometry,
      materialFor(type === 'wall' ? wallSurface : OBSTACLE_SURFACES[type]),
      indices.length,
    );
    const wall = WALL_STYLES[environment];
    // 夠高、擋得住跟車鏡頭的才登記（牆、子母車、疊高的棧板、回收架…）；交通錐、推車這些矮的不淡。
    const heightM = (geometry.boundingBox?.max.y ?? 0) * (type === 'wall' ? ftToM(wall.heightFt) : 1);
    const occluders: Occluder[] = [];
    // 車庫裡的牆和四周的牆一樣只擋鏡頭、不淡：牆面的漆、防撞條、轉角的鏡子與牆頂的蓋板都在外殼裡（garageShell.ts），
    // 牆淡掉時它們會留在半空中。
    const blockers: Matrix4[] = [];
    indices.forEach((index, instance) => {
      const obstacle = obstacleAt(index);
      const x = ftToM(obstacle.centerXFt);
      const z = ftToM(obstacle.centerZFt);
      const seated =
        terrain !== undefined && UPRIGHT_OBSTACLES.has(type)
          ? standOn(terrain, x, z, ftToM(obstacle.widthFt / 2))
          : seat?.(x, z);
      const matrix = obstacleMatrix(obstacle, geometry, type === 'wall' ? ftToM(wall.heightFt) : 1);
      mesh.setMatrixAt(instance, seated === undefined ? matrix : matrix.premultiply(seated));
      // 貼在模型上的字（投遞箱的 MAIL、回收架的 CART RETURN）：跟著這一個模型一起淡。
      const labels = obstacleLabels(type, obstacle);
      if (labels.length > 0) {
        // 這幾片字屬於哪個障礙物（被撞的車晃動時跟著走：effects/swayMeshes.ts）。
        for (const label of labels) {
          label.userData.obstacleIndex = index;
          if (seated !== undefined) {
            label.applyMatrix4(seated);
          }
        }
        group.add(...labels);
      }
      if (heightM >= FADE.minHeightM) {
        const space = occluderBox(
          { x: ftToM(obstacle.centerXFt), y: heightM / 2, z: ftToM(obstacle.centerZFt) },
          { x: ftToM(obstacle.widthFt), y: heightM, z: ftToM(obstacle.lengthFt) },
          headingToRotationY(degToRad(obstacle.headingDeg)),
        );
        if (type === 'wall' && environment === INDOOR_ENVIRONMENT) {
          blockers.push(space);
        } else {
          occluders.push({
            boxes: [space],
            parts: [{ mesh, index: instance }],
            ...(labels.length > 0 ? { meshes: labels } : {}),
          });
        }
      }
      if (type === 'wall') {
        mesh.setColorAt(instance, new Color(wall.color));
      }
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.name = `obstacle:${type}`;
    mesh.userData.obstacleIndices = indices;
    // 每一種障礙物都投影，巷子的高牆也是：巷子裡一邊（甚至大半）在影子裡才是對的。
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    const shrubs = shrubsOn(type, indices.map(obstacleAt), detail);
    if (shrubs !== undefined) {
      group.add(shrubs);
    }
    registerOccluders(group, occluders);
    registerCameraBlockers(group, blockers);
    // 柱列頂上的橫樑：相鄰的柱子連成一道拱廊，不是一根根孤立的柱子。
    const beams =
      type === 'pillar'
        ? createSpanMeshes(
            postSpans(indices.map(obstacleAt), PILLAR_BEAM_MAX_SPAN_FT),
            heightM,
            createColonnadeBeamGeometry,
            materialFor(OBSTACLE_SURFACES.pillar),
            'pillarBeams',
          )
        : [];
    if (beams.length > 0) {
      group.add(...beams);
    }
    if (type === 'clearance_post') {
      const spans = postSpans(indices.map(obstacleAt), CLEARANCE_BAR_MAX_SPAN_FT);
      const bars = createSpanMeshes(
        spans,
        ftToM(GARAGE_CONFIG.beamClearFt),
        createClearanceBarGeometry,
        materialFor(OBSTACLE_SURFACES.clearance_post),
        'clearanceBars',
      );
      if (bars.length > 0) {
        group.add(...bars, ...clearanceSigns(spans));
      }
    }
  }

  if (source.boundsFt !== undefined && !hasSite) {
    const style = BOUNDS_STYLES[environment];
    const geometry = createObstacleGeometry('wall');
    const boxes = boundsVisualBoxesFt(source.boundsFt, style.depthFt);
    // 矮路緣是水泥；巷子的邊界是兩旁建築的牆，與 JSON 的牆同一種表面。
    const tall = style.heightFt > 10;
    const mesh = new InstancedMesh(geometry, materialFor(tall ? wallSurface : 'concrete'), boxes.length);
    // 只有巷子的建築四面高矮、明暗不同；路緣與車庫的牆四面一樣高（車庫的牆上面要接天花板）。
    const variations = boxes.map((_, instance) => (tall ? BOUNDS_SIDE_VARIATION[instance] : undefined));
    boxes.forEach((wallBox, instance) => {
      const variation = variations[instance];
      const heightFt = style.heightFt * (variation?.height ?? 1);
      mesh.setMatrixAt(instance, obstacleMatrix(wallBox, geometry, ftToM(heightFt)));
      mesh.setColorAt(instance, new Color(style.color).multiplyScalar(variation?.shade ?? 1));
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.name = 'bounds';
    // 邊界也投影：矮路緣的影子很短；巷子的高牆把影子投在巷子的地面與對面的牆上。
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    // 巷子兩旁的建築、車庫四周的牆：跟車鏡頭不能跑進去或跑到屋頂上（從屋頂往下看只看得到屋頂）。不登記成會淡的東西：
    // 車貼著牆開時整棟樓忽明忽暗比被擋住更糟。矮路緣擋不到鏡頭，不登記。
    if (ftToM(style.heightFt) >= FADE.minHeightM) {
      registerCameraBlockers(
        group,
        boxes.map((wallBox, instance) => {
          const heightM = ftToM(style.heightFt * (variations[instance]?.height ?? 1));
          return occluderBox(
            { x: ftToM(wallBox.centerXFt), y: heightM / 2, z: ftToM(wallBox.centerZFt) },
            { x: ftToM(wallBox.widthFt), y: heightM, z: ftToM(wallBox.lengthFt) },
            headingToRotationY(degToRad(wallBox.headingDeg)),
          );
        }),
      );
    }
  }
  return group;
}

/** 一個實例化的障礙物：它在關卡 `obstaclesFt` 裡的索引，以及模型那個實例的矩陣。 */
export interface ObstacleInstance {
  readonly index: number;
  readonly matrix: Matrix4;
}

/**
 * 某個實例化網格（`obstacle:<type>`，或停放車輛的 `parkedCars:<車款>:rest`）的全部實例。
 * 警報燈的疊加層（effects/vehicleBeacons.ts）用同一個矩陣，亮起來的鏡片才會剛好蓋在車身的燈上。
 * @param obstacles createObstacleMeshes 的回傳值
 */
export function obstacleInstances(obstacles: Group, meshName: string): ObstacleInstance[] {
  const mesh = obstacles.getObjectByName(meshName);
  if (!(mesh instanceof InstancedMesh)) {
    return [];
  }
  const indices = mesh.userData.obstacleIndices as readonly number[];
  return indices.map((index, instance) => {
    const matrix = new Matrix4();
    mesh.getMatrixAt(instance, matrix);
    return { index, matrix };
  });
}

/** `?show=obstacle_<type>` 用：原點上一個這種障礙物（預設大小；牆給一段 12 × 1 ft）。 */
export function createObstacleShowcase(type: ObstacleType, detail: VehicleDetail = 'high'): Group {
  const size = OBSTACLE_DEFAULT_SIZE_FT[type] ?? { widthFt: 12, lengthFt: 1 };
  return createObstacleMeshes(
    {
      obstaclesFt: [{ type, centerXFt: 0, centerZFt: 0, headingDeg: 0, ...size }],
      environment: type === 'mailbox' ? 'post_office' : 'warehouse_club',
    },
    detail,
  );
}
