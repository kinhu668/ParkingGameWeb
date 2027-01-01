// 基地上的建築（src/props/siteBuildings.ts）：佔的範圍、法線、招牌的字、繪製數與三角形數、鏡頭的擋塊。
// 這裡沒有 DOM，跑得起來就代表模型都不靠 canvas；日本世界的招牌這時只有形狀（tests/japanSigns.test.ts）。
import { DoubleSide, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Raycaster, Vector3, type Material } from 'three';
import { afterAll, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest';
import { DEFAULT_SEED } from '../src/core/gameConfig';
import { ftToM, mToFt } from '../src/core/units';
import { signText, signTextsFor } from '../src/level/environmentSigns';
import type { LevelEnvironment } from '../src/level/levelSchema';
import { bluffTerrain, PLATEAU } from '../src/props/beachBluffTerrain';
import { POLES } from '../src/props/beachBluffTown';
import { createBeachParts } from '../src/props/beachKit';
import { headland, PIER } from '../src/props/beachPier';
import { sandHeight } from '../src/props/beachProfile';
import { RESTROOM } from '../src/props/beachRestroom';
import { createVilla } from '../src/props/beachVilla';
import { simple } from '../src/props/beachVillas';
import { DOORS } from '../src/props/clubFront';
import { GATE_Z, SOUTH, WALL_X } from '../src/props/clubSideKit';
import { CURB_HEIGHT_FT } from '../src/sites/curbPath';
import { cameraBlockerBoxesOf } from '../src/props/occluders';
import { parkedCarPlates } from '../src/props/parkedCars';
import { SHUTTLE_PLATE } from '../src/props/shuttleBusKit';
import { SITE_BUILDING_IDS, createSiteBuilding, lightOf, loadSiteBuildings, type SiteBuildingId } from '../src/props/siteBuildings';
import { DRAW_ORDER } from '../src/render/drawOrder';
import type { VehicleDetail } from '../src/render/quality';
import { plateText } from '../src/vehicle/carFittings';
import { SITE_LEVELS } from './siteLevels';

// 每一棟房子的程式在遊戲裡是玩到那一關才下載；測試先全部載好。
await loadSiteBuildings(SITE_BUILDING_IDS);

vi.mock('../src/level/environmentSigns', async (importOriginal) => {
  const original = await importOriginal<typeof import('../src/level/environmentSigns')>();
  return { ...original, signText: vi.fn(original.signText) };
});

/** 每一組會自己變透明的東西要分開畫：前庭的松樹與樹籬各一組，加起來最多。 */
const MAX_DRAW_CALLS = 20;
/** 浮點數的誤差（英尺）。 */
const SLACK_FT = 0.001;

/** 日本世界的招牌（src/props/japanSigns.ts）：影子由後面的板子投，自己發光的不受影。 */
const SIGN_KINDS: readonly string[] = ['signs', 'glow', 'screens', 'neon', 'textSign', 'signal'];

interface Rules {
  readonly environment: LevelEnvironment;
  /** 整棟的範圍（英尺，本地座標）；left、right 是牆的兩端，模型要剛好到那裡。 */
  readonly left: number;
  readonly right: number;
  readonly back: number;
  readonly top: number;
  /** 最低的地方；不給 = 地面。 */
  readonly bottom?: number;
  /** 招牌的字，每一塊用一次。 */
  readonly signs: readonly string[];
  readonly triangles: Readonly<Record<VehicleDetail, number>>;
  /** 屋裡擺的模型車另外算的網格數。 */
  readonly cars?: number;
  /** 超出正面（z = 0）最多多遠：地上的東西、立體字、9 ft 以上的雨遮。null = 沒有店前走道的佈景。 */
  readonly reach: { readonly ground: number; readonly letters: number; readonly above: number } | null;
  /** 沒有店前走道的：最前面（+Z）到哪裡。 */
  readonly front?: number;
}

const RULES: Readonly<Record<SiteBuildingId, Rules>> = {
  marketRow: {
    environment: 'open_lot',
    left: -103.5,
    right: 103.5,
    back: -45,
    top: 26,
    signs: ['MAPLE HOLLOW MARKET', "HANK'S HARDWARE", 'SUDS LAUNDROMAT', 'BLUE KETTLE CAFE', 'ICE'],
    triangles: { low: 12_000, high: 45_000 },
    reach: { ground: 3, letters: 1, above: 6 },
  },
  plazaRow: {
    environment: 'open_lot',
    left: -105,
    right: 105,
    back: -42,
    top: 28,
    signs: ['PAPER CRANE NOODLES', 'TIDEPOOL BOOKS', 'BUTTERCUP BAKERY'],
    triangles: { low: 14_000, high: 50_000 },
    reach: { ground: 3, letters: 1, above: 6 },
  },
  diner: {
    environment: 'open_lot',
    left: -61,
    right: 36,
    back: -44,
    top: 30,
    signs: ['PINWHEEL DINER'],
    triangles: { low: 12_000, high: 45_000 },
    reach: { ground: 3, letters: 1, above: 4.5 },
  },
  clubFront: {
    environment: 'warehouse_club',
    left: -68,
    right: 68,
    back: -80,
    top: 38,
    signs: ['BULKWORTH WHOLESALE CLUB', 'MEMBERS ENTRANCE', 'TIRE CENTER'],
    triangles: { low: 12_000, high: 45_000 },
    reach: { ground: 3, letters: 9, above: 9 },
  },
  gasStation: {
    environment: 'warehouse_club',
    left: -26,
    right: 26,
    back: -26,
    top: 22,
    signs: ['BULKWORTH FUEL'],
    triangles: { low: 9_000, high: 32_000 },
    reach: null,
    front: 26,
  },
  backyards: {
    environment: 'open_lot',
    left: -57.5,
    right: 57.5,
    back: -138,
    top: 32,
    signs: [],
    triangles: { low: 9_000, high: 32_000 },
    reach: null,
    front: 45,
  },
  mainNorth: {
    environment: 'post_office',
    left: -108,
    right: 108,
    back: -56,
    top: 34,
    signs: [
      'MAPLE HOLLOW POST OFFICE',
      'SLEEPY OTTER COFFEE',
      'BUCKET AND BOLT HARDWARE',
      'TWO SHEARS BARBER',
      'SNOWDRIFT ICE CREAM',
      'PENNY OAK SAVINGS BANK',
    ],
    triangles: { low: 16_000, high: 55_000 },
    reach: { ground: 3, letters: 1, above: 6 },
  },
  mainSouth: {
    environment: 'post_office',
    left: -108,
    right: 108,
    back: -46,
    top: 30,
    signs: ['MAPLE HOLLOW PHARMACY', 'SPINDLE RECORDS', 'TALL LOAF BAKERY', 'PUDDLE AND STEM', 'FLOWERS', 'SUNNY GRIDDLE DINER', 'OPEN', 'PAPER LADDER BOOKS'],
    triangles: { low: 16_000, high: 55_000 },
    reach: { ground: 3, letters: 1, above: 6 },
  },
  bayNorth: {
    environment: 'city_street',
    left: -300,
    right: 300,
    back: -47,
    top: 48,
    signs: [],
    triangles: { low: 30_000, high: 100_000 },
    reach: { ground: 5, letters: 1, above: 6 },
  },
  baySouth: {
    environment: 'city_street',
    left: -300,
    right: 300,
    back: -47,
    top: 48,
    signs: [],
    triangles: { low: 30_000, high: 100_000 },
    reach: { ground: 5, letters: 1, above: 6 },
  },
  duskNorth: {
    environment: 'city_street',
    left: -300,
    right: 300,
    back: -47,
    top: 60,
    signs: ['SLIDING SAUCER CAFE'],
    triangles: { low: 30_000, high: 100_000 },
    reach: { ground: 5, letters: 1, above: 6 },
  },
  duskSouth: {
    environment: 'city_street',
    left: -300,
    right: 300,
    back: -47,
    top: 48,
    signs: [],
    triangles: { low: 30_000, high: 100_000 },
    reach: { ground: 5, letters: 1, above: 6 },
  },
  rainNorth: {
    environment: 'city_street',
    left: -300,
    right: 300,
    back: -47,
    top: 48,
    signs: [],
    triangles: { low: 30_000, high: 100_000 },
    reach: { ground: 5, letters: 1, above: 6 },
  },
  // 公園的草地一路鋪到天邊。
  rainPark: {
    environment: 'city_street',
    left: -101,
    right: 300,
    back: -400,
    front: 1,
    // 草地往南慢慢升高，最裡面的樹叢最高。
    top: 24,
    signs: [],
    triangles: { low: 30_000, high: 100_000 },
    reach: null,
  },
  cityGarage: {
    environment: 'city_street',
    left: -24,
    right: 30,
    back: -56,
    top: 58,
    signs: ['PUBLIC PARKING', 'FULL', 'ENTER', 'EXIT', 'CLEARANCE 8 FT 2 IN'],
    triangles: { low: 20_000, high: 50_000 },
    // 票亭島伸到人行道上：停在入口的車左邊就是它。
    reach: { ground: 4.1, letters: 2, above: 6 },
  },
  neonWest: {
    environment: 'city_street',
    left: -116.3,
    // 街角朝橫街的那一面也有招牌與托架。
    right: 95.5,
    back: -100.3,
    top: 138,
    signs: [],
    triangles: { low: 15_000, high: 58_000 },
    // 招牌都在人行道上方 9 ft 以上，最多凸出 5.4 ft。
    reach: { ground: 3, letters: 1, above: 5.5 },
  },
  neonEast: {
    environment: 'city_street',
    // 服飾那棟朝橫街的窗框。
    left: -92.2,
    right: 133.6,
    back: -38.1,
    top: 142.2,
    signs: [],
    triangles: { low: 11_000, high: 40_000 },
    // 招牌都在人行道上方 9 ft 以上，最多凸出 5.5 ft。
    reach: { ground: 3, letters: 1, above: 5.6 },
  },
  neonCrossing: {
    environment: 'city_street',
    // 橫街的兩頭、大街南邊盡頭的那一排樓。
    left: -440,
    right: 440,
    back: -350,
    top: 206,
    signs: [],
    triangles: { low: 9_000, high: 34_000 },
    reach: null,
    front: 470,
  },
  // 一座停車場：原點是關卡的原點。鎖板掀起來才看得到的側面，平躺時藏在路面底下。
  coinLot: {
    environment: 'city_street', left: -19.5, right: 21.2, back: -27.1, top: 18, bottom: -0.65,
    signs: [], triangles: { low: 7000, high: 26_000 }, reach: null, front: 32.1,
  },
  // 溫泉旅館：玄關的屋頂伸到 7.9 ft；樓上的外廊與屋頂的雪在車頂以上。
  onsenInn: { environment: 'city_street', left: -45.1, right: 45.1, back: -41.8, top: 60, signs: [], triangles: { low: 18_000, high: 80_000 }, reach: null, front: 8.6 },
  onsenEast: { environment: 'city_street', left: 32, right: 72, back: -203, top: 52, bottom: -8.6, signs: [], triangles: { low: 12_000, high: 50_000 }, reach: null, front: 207.5 },
  parkingTower: {
    // 路邊的燈箱掛在南邊的鄰居上；兩側的小門補滿跟鄰居之間的縫。字幕燈自己的原點在中心。
    environment: 'city_street', left: -15.75, right: 13.2, back: -12.3, top: 100.2, bottom: -1.2,
    // 會動的另外算：門與它的玻璃、紅綠燈、鐵板、字幕燈。
    signs: [], triangles: { low: 12_000, high: 55_000 }, cars: 5, reach: null, front: 31,
  },
  umbrellaPeople: { environment: 'city_street', left: 17.5, right: 87.9, back: -64.3, top: 7.1, signs: [], triangles: { low: 8500, high: 32_000 }, reach: null, front: 60.1 },
  // 5-6 的窄巷兩側：沒有人行道，招牌只在 14 ft 以上才伸出來，最多 2.8 ft。
  towerWest: { environment: 'city_street', left: -197, right: 219.7, back: -46.3, top: 57.1, bottom: -0.2, signs: [], triangles: { low: 20_000, high: 90_000 }, reach: null, front: 2.9 },
  towerEast: { environment: 'city_street', left: -203.6, right: 182, back: -27.6, top: 38.8, signs: [], triangles: { low: 20_000, high: 85_000 }, reach: null, front: 2.9 },
  neonStreetside: { environment: 'city_street', left: 23.6, right: 82.2, back: -74.1, top: 27.7, signs: [], triangles: { low: 4000, high: 14_000 }, reach: null, front: 200.1 },
  nightNorth: {
    environment: 'city_street',
    left: -125,
    // 旅館的東牆朝著橫街：簷口與牆上的燈凸出去。
    right: 98.5,
    back: -50,
    top: 36,
    signs: ['PINCUSHION ARMS', 'THE TEACUP THEATRE', 'TONIGHT', 'WAITING FOR A SPOT', 'TICKETS', 'EIGHT CORNERS BILLIARDS', 'LOOSE STRING GUITARS', 'CLOSED', 'THE NIGHT LADLE', 'OPEN 24 HOURS', 'THIMBLE HOTEL'],
    triangles: { low: 16_000, high: 55_000 },
    reach: { ground: 3, letters: 6, above: 6 },
  },
  nightSouth: {
    environment: 'city_street',
    left: -97,
    right: 125,
    back: -50,
    top: 32,
    signs: ['THE CROOKED STOOL', 'CRATE NINE RECORDS', 'LITTLE STEAM RAMEN', 'MIDNIGHT SUDS', 'OPEN 24 HOURS', 'CANDLE END USED BOOKS'],
    triangles: { low: 16_000, high: 55_000 },
    reach: { ground: 3, letters: 6, above: 6 },
  },
  // 下面的用關卡的座標（一整片基地的牆，不是一棟店面）。
  alleyWest: {
    environment: 'narrow_alley',
    left: -70.5,
    right: -5,
    back: -101,
    top: 34,
    signs: ['TIN ROBIN MARKET', 'OPEN LATE', 'MARKET', 'DELI', 'DELIVERIES ONLY'],
    triangles: { low: 14_000, high: 50_000 },
    reach: null,
    front: 97,
  },
  alleyHomes: {
    environment: 'narrow_alley',
    // 接到對街兩棟的電線伸到巷子的另一邊。
    left: -10.5,
    right: 112,
    back: -101,
    top: 36,
    signs: ['NO PARKING'],
    triangles: { low: 14_000, high: 50_000 },
    reach: null,
    front: 93,
  },
  cinemaHall: {
    environment: 'open_lot',
    left: -84.5,
    right: 38.5,
    back: -121,
    top: 43,
    signs: [
      'LOW CLEARANCE',
      'HONK IF YOU DARE',
      'NIGHT OF THE SHOPPING CARTS',
      'REVERSE GEAR',
      'THE METER IS RUNNING',
      'NO STOPPING ANY TIME',
      'THREE POINT TURN',
      'ATTACK OF THE POTHOLES',
      'THE LAST PARKING SPOT',
      'EXIT',
    ],
    triangles: { low: 12_000, high: 45_000 },
    reach: null,
    front: -11,
  },
  // 四面的牆與裡面；電梯間在北牆後面。四周的土只有頂面。
  apartmentBasement: {
    environment: 'parking_garage',
    left: -74,
    right: 74,
    back: -77,
    top: 10,
    signs: ['ELECTRICAL ROOM', 'ELEVATOR', 'EXIT', 'LAUNDRY', 'RESIDENTS ONLY', 'TRASH'],
    triangles: { low: 14_000, high: 50_000 },
    reach: null,
    front: 111,
  },
  brickGarage: {
    environment: 'parking_garage',
    left: -140,
    right: 140,
    back: -110,
    top: 20.7,
    signs: ['EXIT', 'HALF CLUTCH MOTORWORKS', 'MONTHLY PARKING', 'NO SMOKING', 'OFFICE'],
    // 房子本身 25 000／70 000；改裝店裡的兩台車是照車廠做的，再加 32 000／41 000。
    triangles: { low: 57_000, high: 111_000 },
    cars: 4,
    reach: null,
    // 臨街的窗台與牆頂的壓頂凸出來一點。
    front: 69.2,
  },
  publicGarage: {
    environment: 'parking_garage',
    left: -61.1,
    right: 34.1,
    back: -69.1,
    top: 73,
    signs: ['PUBLIC PARKING', 'PARK', 'ENTER', 'EXIT', 'CLEARANCE 8 FT 2 IN', 'PAY HERE', 'UPPER LEVELS FULL', 'UMBRELLA AND SPOON', 'ELEVATOR'],
    triangles: { low: 14_000, high: 50_000 },
    reach: null,
    front: 98,
  },
  // 街的兩側一起：對面的正面在 z = 146.7，同一側的在 z = 90。
  publicStreet: {
    environment: 'parking_garage',
    left: -119,
    right: 112.1,
    back: -75,
    top: 58,
    // 防火巷的地面比人行道低半英尺。
    bottom: -0.5,
    signs: ['SEVEN PENCILS ART SUPPLY', 'THE LEFT SOCK', 'TIN ACORN TOYS', 'WOBBLY TABLE CAFE'],
    triangles: { low: 14_000, high: 50_000 },
    reach: null,
    front: 200,
  },
  // 頂樓看得到的城市也算在裡面：街面在下面 48 ft。
  garageRooftop: {
    environment: 'parking_garage',
    left: -600,
    right: 600,
    back: -600,
    // 北邊最高的那一棟，連著天線的紅燈。
    top: 256,
    bottom: -49,
    signs: ['LEVEL 5', 'STAIRS', 'ELEVATOR', 'HOTEL', 'EXIT', 'DO NOT ENTER', 'CLEARANCE 6 FT 8 IN'],
    triangles: { low: 14_000, high: 50_000 },
    reach: null,
    front: 600,
  },
  cinemaFront: {
    environment: 'open_lot',
    left: 36.5,
    right: 141,
    back: -121,
    top: 47,
    signs: ['MOONDIAL', 'NOW PLAYING', 'THE LAST PARKING SPOT', 'NIGHT OF THE SHOPPING CARTS', 'HONK IF YOU DARE', 'THREE POINT TURN', 'TICKETS'],
    triangles: { low: 14_000, high: 50_000 },
    reach: null,
    front: -10,
  },
  otterbyMarket: {
    environment: 'open_lot',
    left: -61,
    right: 61,
    back: -106,
    top: 35,
    bottom: -0.5,
    signs: ["OTTERBY'S MARKET", 'PRODUCE', 'DAIRY', 'MEAT', 'BAKERY', 'IN', 'OUT', 'ICE', 'PROPANE', 'NO SMOKING'],
    triangles: { low: 14_000, high: 50_000 },
    reach: { ground: 4, letters: 5, above: 5.5 },
  },
  nurseryYard: {
    environment: 'open_lot',
    left: -38,
    right: 60.6,
    back: -119,
    top: 26,
    bottom: -0.5,
    signs: ['DAPPLEFERN', 'NURSERY', 'SEEDS', 'PAY HERE', 'HOUSE PLANTS', 'PERENNIALS', 'SOIL AND BARK', 'LOAMWORTH', 'POTTING SOIL', 'GROUND BARK', 'COMPOST', 'PEBBLES'],
    // 這一關唯一的一座房子：貼著車道的二十一棧板（近七百袋）、八座花台、兩座看得穿的溫室都在裡面。
    triangles: { low: 30_000, high: 100_000 },
    reach: null,
    front: 32,
  },
  // 一整面山壁與上面的一排房子，兩頭都做到霧裡。
  beachBluff: { environment: 'open_lot', left: -1302, right: 641, back: -1258.2, top: 76.2, bottom: -2.6, signs: ['UNSTABLE BLUFF', 'KEEP AWAY'], triangles: { low: 48_000, high: 111_000 }, reach: null, front: 149.5 },
  // 沙灘、棧道、瞭望台、公廁、棕櫚、碼頭與岬角；15 棵棕櫚的樹幹各算一次。
  beachShore: { environment: 'open_lot', left: -1340, right: 1340, back: -134.2, top: 100.3, bottom: -2.3, signs: ['LIFEGUARD', 'RESTROOMS'], triangles: { low: 20_000, high: 67_000 }, reach: null, front: 874.2 },
  clubSide: {
    environment: 'warehouse_club',
    left: -151,
    right: 58,
    back: -177,
    top: 38,
    signs: [
      'BULKWORTH',
      'BULKWORTH WHOLESALE CLUB',
      'MEMBERS ENTRANCE',
      'RECEIVING',
      'RING BELL',
      'NO PARKING',
      'FIRE LANE',
      'KEEP CLEAR',
      'FIRE RISER',
      'FIRE DEPT CONNECTION',
      'DANGER',
      'HIGH VOLTAGE',
    ],
    triangles: { low: 17_000, high: 55_000 },
    reach: null,
    front: 101,
  },
  // 一整排九棟都看得進店裡，人行道上還有桌椅盆栽：三角形比一間店多。兩端的窗台與壁畫凸出 0.2 ft。
  diningNorth: {
    environment: 'city_street',
    left: -150.3,
    right: 138.3,
    back: -60,
    top: 34.5,
    signs: ['FLORIST', 'GALLERY', 'PIZZA', 'RAMEN', 'TAILOR', 'CAFE', 'NOODLE BAR', 'RECORDS', 'HARDWARE'],
    triangles: { low: 26_000, high: 100_000 },
    reach: { ground: 3, letters: 3, above: 6 },
  },
  // 木造店屋一整排，一樓都看得進店裡；後面有院子與第二排住家。招牌都是漢字假名（japanSigns.test.ts 檢查）。
  showaNorth: {
    environment: 'city_street',
    left: -197,
    right: 130,
    back: -85.5,
    top: 32,
    signs: [],
    triangles: { low: 16_000, high: 62_000 },
    reach: null,
    front: 3.35,
  },
  // 對面的一排；錢湯的煙囪 74.4 ft 高，立在屋頂後面。
  showaSouth: {
    environment: 'city_street',
    left: -151,
    right: 195,
    back: -40,
    top: 75,
    signs: [],
    triangles: { low: 15_000, high: 56_000 },
    reach: null,
    front: 3.35,
  },
  diningSouth: {
    environment: 'city_street',
    left: -138.3,
    right: 150.3,
    back: -60,
    top: 34,
    signs: ['BAKERY', 'WINE BAR', 'TACOS', 'OSTERIA TREMOLINA', 'BOOKS', 'GELATO', 'BARBER', 'TEA HOUSE', 'MUSIC'],
    triangles: { low: 26_000, high: 100_000 },
    reach: { ground: 3, letters: 3, above: 6 },
  },
  // 車貼著花箱開過去、要停在它旁邊：植物、桌椅、燈串都看得很近。
  diningParklet: { environment: 'city_street', left: -20, right: 20, back: -3.5, top: 10.4, signs: [], triangles: { low: 6_000, high: 26_000 }, reach: null, front: 3.5 },
  // 整座機場：五架飛機、航廈、塔台、停機坪都在同一塊遠景裡，三角形比一間店多。
  airfield: {
    environment: 'open_lot',
    left: -420,
    right: 501,
    back: -540,
    top: 173,
    bottom: -0.5,
    signs: ['AIRPORT PROPERTY', 'NO TRESPASSING', 'A', 'B2', 'TERMINAL PARKING', 'HOTEL'],
    triangles: { low: 21_000, high: 50_000 },
    reach: null,
    front: 5,
  },
  // 車道比島低 0.5 ft；價目牌站在西南邊的花圃裡，雨棚蓋住兩條車道。
  airportBooth: {
    environment: 'open_lot',
    left: -10.6,
    right: 32.1,
    back: -16.5,
    top: 17.5,
    bottom: -0.5,
    signs: [
      'LONG TERM PARKING', 'EXIT', 'PAY HERE', 'OPEN', 'INSERT TICKET', 'HELP', 'TAKE TICKET', 'CAMERAS IN USE',
      'RATES', 'FIRST HOUR', 'EACH DAY', 'EACH WEEK', 'LOST TICKET',
    ],
    triangles: { low: 6_000, high: 20_000 },
    reach: null,
    front: 19.3,
  },
  // 接駁車：整台在碰撞盒（25 × 8 ft）裡，後視鏡也是。
  shuttleBus: { environment: 'open_lot', left: -12.5, right: 12.5, back: -4, top: 10, signs: ['SHUTTLE', 'AIRPORT SHUTTLE'], triangles: { low: 6_000, high: 18_000 }, reach: null, front: 4 },
  // 垃圾間伸到西邊、野餐桌在門前、取餐窗的雨棚伸到北邊的車道旁。
  pickleRocket: { environment: 'open_lot', left: -29, right: 32.3, back: -66.5, top: 35.3, signs: ['PICKLE ROCKET', 'OPEN', 'PICK UP', 'DRIVE THRU'], triangles: { low: 14_000, high: 50_000 }, reach: null, front: 15.5 },
  orderIsland: {
    environment: 'open_lot',
    left: -17.2,
    right: 11.5,
    back: -28.8,
    top: 12.2,
    signs: [
      'BURGERS', 'PICKLE BURGER', 'DOUBLE ORBIT', 'CHEESE COMET', 'CHILI DOG',
      'SHAKES', 'STRAWBERRY', 'MINT CHIP', 'VANILLA MALT', 'DILL FLOAT',
      'SIDES', 'FRENCH FRIES', 'PICKLE SPEAR', 'ONION RINGS', 'SODA POP',
      'THANK YOU', 'ORDER HERE', 'CLOSED', 'PICK UP', 'EXIT', 'CLEARANCE 9 FT',
    ],
    triangles: { low: 6_000, high: 20_000 },
    reach: null,
    front: 29,
  },
  // 日本的便利商店：走道上的防撞欄站在 z = 6.3；兩側牆邊的室外機凸出 1.6 ft，背面的在店後的草地上。
  hinodeMart: {
    environment: 'open_lot',
    left: -31,
    right: 31,
    back: -39.7,
    top: 18.2,
    signs: [],
    triangles: { low: 14_000, high: 55_000 },
    reach: { ground: 6.6, letters: 1.7, above: 2.9 },
  },
  // 茶園與農家，四面都接到遠景的平原。
  teaFields: { environment: 'open_lot', left: -405, right: 415, back: -355, front: 445, top: 52, signs: [], triangles: { low: 16_000, high: 70_000 }, reach: null },
  // 富士山與一整圈的遠景：店的屋頂後面是山頂。
  fujiView: { environment: 'open_lot', left: -1285, right: 1295, back: -1245, front: 1335, top: 253, bottom: -7.5, signs: [], triangles: { low: 6_000, high: 26_000 }, reach: null },
  // 櫻花河岸：兩岸的樹，與河的兩面牆、對岸的房子。
  cherryTrees: {
    environment: 'city_street',
    left: -14.5,
    right: 87,
    back: -192,
    top: 37,
    // 河那一邊的花垂到牆外。
    bottom: -6,
    signs: [],
    triangles: { low: 45_000, high: 230_000 },
    reach: null,
    front: 206,
  },
  riverBanks: {
    environment: 'city_street',
    left: -71,
    right: 118,
    back: -353,
    top: 52,
    bottom: -9,
    signs: [],
    triangles: { low: 10_000, high: 40_000 },
    reach: null,
    front: 353,
  },
  showaStreetside: {
    environment: 'city_street',
    left: -197,
    right: 167,
    back: -11.4,
    top: 34.2,
    front: 10.3,
    signs: [],
    triangles: { low: 11_000, high: 40_000 },
    reach: null,
  },
  hinodeRoadside: {
    environment: 'open_lot',
    left: -421,
    right: 421,
    back: 37,
    top: 38.8,
    front: 91.2,
    signs: [],
    triangles: { low: 8_000, high: 30_000 },
    reach: null,
  },
  // 一排七間店，由南往北；最高的是書店屋頂上的水塔。人行道上的東西離店面不超過 3.6 ft，樓上的陽台伸出來比較多。
  riverShops: {
    environment: 'city_street', left: -104.4, right: 107.4, back: -42, top: 35, signs: [], triangles: { low: 17_000, high: 60_000 }, reach: { ground: 3.6, letters: 1, above: 4.2 },
  },
  // 路邊的牌子、機器與一排燈籠；最前面是南端的那根柱子。
  riverStreet: { environment: 'city_street', left: -16.7, right: 9.9, back: -98.3, front: 84.3, top: 11.7, signs: [], triangles: { low: 4_200, high: 14_000 }, reach: null },
  // 溫泉街的西側，十四間店與中間的足湯；兩頭的屋簷比牆多 0.3 ft。街上方的簷、陽台與招牌離店面不超過 4 ft。
  onsenShops: { environment: 'city_street', left: -161.4, right: 207.2, back: -30.5, front: 4, top: 34.3, signs: [], triangles: { low: 20_000, high: 85_000 }, reach: null },
  // 休息站的本館：左右是雨庇的兩端，最高的是機房的頂；最前面是路緣邊的點字磚，還在走道上。
  restStop: { environment: 'open_lot', left: -82.1, right: 69, back: -39.9, front: 14.2, top: 26.2, signs: [], triangles: { low: 14_000, high: 60_000 }, reach: null },
  // 停車場的燈桿、牌子與看車的人：左邊是指示牌的腳，右邊、前面是最外面兩根燈桿。
  restLot: { environment: 'open_lot', left: -82.1, right: 80, back: -94.9, front: 103, top: 39.6, signs: [], triangles: { low: 12_000, high: 50_000 }, reach: null },
  // 雪代橋與河的兩岸：護岸往下到河底，往南北接到遠處。
  onsenBridge: { environment: 'city_street', left: -1.5, right: 38.7, back: -229.8, front: 229.8, top: 12.6, bottom: -8.8, signs: [], triangles: { low: 14_000, high: 60_000 }, reach: null },
  // 兩邊的雪堆一直堆到看不見的地方；最高的是撐著松樹的那根柱子與柳樹。
  onsenStreetside: { environment: 'city_street', left: -17.2, right: 74.8, back: -203.1, front: 203.1, top: 18.9, bottom: -0.4, signs: [], triangles: { low: 14_000, high: 72_000 }, reach: null },
  // 街底的旅館、河的兩頭、一圈山。
  onsenHills: { environment: 'city_street', left: -622, right: 660, back: -706, front: 696, top: 242, bottom: -9, signs: [], triangles: { low: 5_000, high: 18_000 }, reach: null },
  // 四根桿子、兩頭之外各一根遠的、接到兩邊的線與深處的三個人。
  towerStreetside: { environment: 'city_street', left: 26, right: 47, back: -209, front: 217.5, top: 36.4, signs: [], triangles: { low: 6_000, high: 22_000 }, reach: null },
  // 房子後面的六棟大樓與巷子兩頭的大馬路；葉子有一點在地面下。
  towerSkyline: {
    environment: 'city_street', left: -246.5, right: 279.5, back: -294.5, front: 296, top: 170.5, bottom: -3.2, signs: [], triangles: { low: 6_000, high: 19_000 }, reach: null,
  },
  // 三條高架的匝道，兩頭一直拉到霧裡；地面在 y = 0，橋墩的基礎埋下去一點。
  restRamps: {
    environment: 'open_lot', left: -1338, right: 1231, back: -405, front: 1085.5, top: 128.5, bottom: -2.4, signs: [], triangles: { low: 10_000, high: 31_000 }, reach: null,
  },
  // 天邊的海灣、大橋、碼頭、工廠與城市：離中心 410 公尺以內，再遠鏡頭就看不到了。
  restSkyline: {
    environment: 'open_lot', left: -1346, right: 1333, back: -1336, front: 1352, top: 319, bottom: -1.2, signs: [], triangles: { low: 6_000, high: 12_500 }, reach: null,
  },
};

interface Corner {
  readonly mesh: string;
  /** 英尺，建築的本地座標。 */
  readonly position: Vector3;
  readonly normal: Vector3;
}

const build = (id: SiteBuildingId, detail: VehicleDetail, lampsLit = false): Group => createSiteBuilding({ id, x: 0, z: 0 }, { detail, lampsLit });

/** 整棟的網格；會看穿的屋頂另外成一組（Occluder.roof），也算在裡面。 */
function meshesOf(building: Group): Mesh[] {
  const meshes: Mesh[] = [];
  building.traverse((object) => {
    if (object instanceof Mesh) {
      meshes.push(object);
    }
  });
  return meshes;
}
/** 網格的名字是「建築:材質」。 */
const kindOf = (name: string): string => name.split(':')[1] ?? name;

/** 真的有畫出來的三角形（索引沒用到的頂點不算），每三個角一組；重複的東西（InstancedMesh）每一個都算。 */
function cornersOf(building: Group): Corner[] {
  return meshesOf(building).flatMap((mesh) => {
    const positions = mesh.geometry.getAttribute('position');
    const normals = mesh.geometry.getAttribute('normal');
    const count = mesh instanceof InstancedMesh ? mesh.count : 1;
    return Array.from({ length: count }, (_, instance) => {
      const place = new Matrix4();
      if (mesh instanceof InstancedMesh) {
        mesh.getMatrixAt(instance, place);
      }
      return Array.from(mesh.geometry.getIndex()?.array ?? [], (vertex) => ({
        mesh: kindOf(mesh.name),
        position: new Vector3().fromBufferAttribute(positions, vertex).applyMatrix4(place).multiplyScalar(mToFt(1)),
        normal: new Vector3().fromBufferAttribute(normals, vertex).transformDirection(place),
      }));
    }).flat();
  });
}

const IDS = Object.keys(RULES) as readonly SiteBuildingId[];
const CASES = IDS.flatMap((id) => (['low', 'high'] as const).map((detail) => ({ id, detail })));

describe.each(CASES)('$id，細節 $detail', ({ id, detail }) => {
  const { left, right, back, top, bottom = 0, triangles, cars = 0, reach, front = Infinity } = RULES[id];
  // 一棟一棟蓋，檢查完就放掉：全部一起放在記憶體裡會裝不下。
  let building = new Group();
  let corners: readonly Corner[] = [];
  beforeAll(() => {
    building = build(id, detail);
    corners = cornersOf(building);
  });
  afterAll(() => {
    building = new Group();
    corners = [];
  });

  test('在自己的範圍裡，左右剛好到邊', () => {
    const xs = corners.map(({ position }) => position.x);
    const ys = corners.map(({ position }) => position.y);
    const [low, high] = [xs.reduce((a, b) => Math.min(a, b)), xs.reduce((a, b) => Math.max(a, b))];
    expect(low).toBeGreaterThanOrEqual(left - SLACK_FT);
    expect(high).toBeLessThanOrEqual(right + SLACK_FT);
    expect(high - low).toBeGreaterThan((right - left) * 0.9);
    const zs = corners.map(({ position }) => position.z);
    expect(zs.reduce((a, b) => Math.min(a, b))).toBeGreaterThanOrEqual(back - SLACK_FT);
    expect(zs.reduce((a, b) => Math.max(a, b))).toBeLessThanOrEqual(front + SLACK_FT);
    expect(ys.reduce((a, b) => Math.min(a, b))).toBeGreaterThan(bottom - 0.2);
    expect(ys.reduce((a, b) => Math.max(a, b))).toBeLessThanOrEqual(top + SLACK_FT);
  });

  test.runIf(reach !== null)('超出正面的只有高處的雨遮、招牌的字，與走道上靠牆的東西；走道是基地自己鋪的', () => {
    const limits = reach ?? { ground: 0, letters: 0, above: 0 };
    const outside = corners.filter(({ position }) => position.z > SLACK_FT);
    expect(outside.length).toBeGreaterThan(0);
    for (const { mesh, position } of outside) {
      const limit = position.y < 9 ? limits.ground : mesh === 'letters' ? limits.letters : limits.above;
      expect(position.z, `${mesh} (${position.x.toFixed(1)}, ${position.y.toFixed(1)})`).toBeLessThanOrEqual(limit + SLACK_FT);
    }
    for (let first = 0; first < corners.length; first += 3) {
      const triangle = corners.slice(first, first + 3);
      const flat = triangle.every(({ position, normal }) => position.y < 0.2 && normal.y > 0.9);
      if (flat && triangle.some(({ position }) => position.z > SLACK_FT)) {
        const xs = triangle.map(({ position }) => position.x);
        expect(Math.max(...xs) - Math.min(...xs)).toBeLessThan(2);
      }
    }
  });

  test('座標是有限的數字，法線的長度是 1', () => {
    for (const { mesh, position, normal } of corners) {
      expect(Number.isFinite(position.x + position.y + position.z), mesh).toBe(true);
      expect(Math.abs(normal.length() - 1), mesh).toBeLessThan(0.001);
    }
  });

  test('繪製數與三角形數在預算內；實心的東西投影也受影，玻璃不擋光', () => {
    const meshes = meshesOf(building);
    expect(meshes.length).toBeLessThanOrEqual(MAX_DRAW_CALLS + cars);
    expect(corners.length / 3).toBeLessThanOrEqual(triangles[detail]);
    for (const { name, castShadow, receiveShadow, material } of meshes) {
      const solid = !['inside', 'glass', 'stains', 'wires', ...SIGN_KINDS].includes(kindOf(name));
      expect(castShadow, name).toBe(solid);
      expect(receiveShadow, name).toBe(solid || kindOf(name) === 'stains' || (SIGN_KINDS.includes(kindOf(name)) && material instanceof MeshStandardMaterial));
      // 屋頂與後牆只有一面：背面也要投影，不然陽光會從背後穿過去。
      if (['stucco', 'brick', 'stone', 'gravel', 'trim'].includes(kindOf(name))) {
        expect((material as Material).shadowSide, name).toBe(DoubleSide);
      }
    }
  });

  test('開燈只換顏色與材質，形狀不變', () => {
    expect(meshesOf(build(id, detail, true)).map(({ geometry }) => geometry.getAttribute('position').array)).toEqual(
      meshesOf(building).map(({ geometry }) => geometry.getAttribute('position').array),
    );
  });
});

/** 坡上的房子一棟一棟自己站平：照那一關真的坡度再做一次（上面是平地）。錯層的車庫自己就有高低。 */
const ON_HILLS = SITE_LEVELS.flatMap(({ level: { layout: { terrain } }, plan }) =>
  terrain === undefined || terrain.split !== undefined ? [] : plan.buildings.flatMap((site) => (['low', 'high'] as const).map((detail) => ({ id: site.id, detail, site, terrain }))),
);

test.each(ON_HILLS)('$id，細節 $detail：照那一關的坡度做，左右、繪製數與三角形數一樣在範圍裡', ({ id, detail, site, terrain }) => {
  const { left, right, triangles } = RULES[id];
  const building = createSiteBuilding(site, { detail, lampsLit: false }, terrain);
  const corners = cornersOf(building);
  for (const { mesh, position, normal } of corners) {
    expect(Number.isFinite(position.y) && Math.abs(normal.length() - 1) < 0.001, mesh).toBe(true);
    expect(position.x > left - SLACK_FT && position.x < right + SLACK_FT, `${mesh} ${position.x}`).toBe(true);
  }
  expect(meshesOf(building).length).toBeLessThanOrEqual(MAX_DRAW_CALLS);
  expect(corners.length / 3).toBeLessThanOrEqual(triangles[detail]);
});

test('車庫的地坪排在車與牆之後畫，頂樓四周的城市再更後面：被擋住的像素不用算', () => {
  const orderOf = (id: SiteBuildingId, name: string): number | undefined => meshesOf(build(id, 'low')).find((mesh) => mesh.name === name)?.renderOrder;
  expect(orderOf('publicGarage', 'publicGarageFloor')).toBe(DRAW_ORDER.paving);
  expect(orderOf('brickGarage', 'garageFloor')).toBe(DRAW_ORDER.paving);
  expect(orderOf('apartmentBasement', 'basementFloor')).toBe(DRAW_ORDER.paving);
  expect(orderOf('garageRooftop', 'rooftopFloor')).toBe(DRAW_ORDER.paving);
  expect(orderOf('garageRooftop', 'rooftopCity:inside')).toBe(DRAW_ORDER.backdrop);
});

describe.each(['low', 'high'] as const)('4-5 餐館街與 4-6 機場的細節（%s）', (detail) => {
  test('書店與冰淇淋店的掛牌在遠的跟車鏡頭上面：離街面至少 16 ft', () => {
    // 牆外 1.9 ft 以外、雨遮以上只有掛牌；y = 0 是人行道，比街面高 0.5 ft。
    const hanging = cornersOf(build('diningSouth', detail)).flatMap(({ position }) => (position.x > 7 && position.x < 21 && position.y > 8 && position.z > 1.9 ? [position] : []));
    for (const at of [9.3, 19.25]) {
      expect(hanging.some(({ x }) => Math.abs(x - at) < 0.3), `x = ${at}`).toBe(true);
    }
    expect(Math.min(...hanging.map(({ y }) => y))).toBeGreaterThan(15.5);
  });

  test('戶外座位的地板鋪到兩端的鋼框，看不到底下的地', () => {
    const parklet = build('diningParklet', detail);
    parklet.updateMatrixWorld(true);
    const solid = meshesOf(parklet).filter((mesh) => !(mesh instanceof InstancedMesh));
    const down = new Vector3(0, -1, 0);
    for (const side of [-1, 1]) {
      for (let x = 14.55; x < 15.95; x += 0.1) {
        for (const z of [2.55, 2.75, 2.95]) {
          const [hit] = new Raycaster(new Vector3(side * x, 0.62, z).multiplyScalar(ftToM(1)), down).intersectObjects(solid);
          expect(mToFt(hit?.point.y ?? 0), `(${(side * x).toFixed(2)}, ${z})`).toBeGreaterThan(0.4);
        }
      }
    }
  });

  test('接駁車前後的車牌是同一個號碼，從外面看都是正的；沒有別台車用', () => {
    const corners = cornersOf(build('shuttleBus', detail));
    /** 牌子框裡的字：從外面看，每個角離牌子的中心往右多少。end 是車頭（−1）或車尾（1），後兩個數是牌子中心的高度與左右。 */
    const digits = (end: -1 | 1, middleY: number, middleZ: number): number[] =>
      corners.flatMap(({ position: { x, y, z }, normal }) =>
        end * x > 12.12 && end * normal.x > 0.99 && Math.abs(y - middleY) < 0.13 && Math.abs(z - middleZ) < 0.55 ? [-end * (z - middleZ)] : [],
      );
    const [front, rear] = [digits(-1, 1.96, 0), digits(1, 2.87, 1.4)];
    const mean = (values: readonly number[]): number => values.reduce((sum, value) => sum + value, 0) / values.length;
    expect(front.length).toBeGreaterThan(300);
    expect(rear).toHaveLength(front.length);
    // 字的左右不對稱：寫反了，重心就會跑到另一邊。
    expect(Math.abs(mean(front))).toBeGreaterThan(0.005);
    expect(mean(rear)).toBeCloseTo(mean(front), 3);
    expect([plateText(DEFAULT_SEED), ...parkedCarPlates(60)]).not.toContain(SHUTTLE_PLATE);
  });

  test('滑行道的指示牌對著滑過來的飛機，不是對著停車場；站在巡邏道與滑行道之間', () => {
    const corners = cornersOf(build('airfield', detail));
    // 往西滑的飛機看的牌子朝東，往東的朝西。
    for (const [at, facing] of [[-5, 1], [214, -1]] as const) {
      const sign = corners.filter(({ position: { x, y, z } }) => Math.abs(x - at) < 4 && y > 0.8 && y < 4 && z > -52 && z < -28);
      const seen = (side: number): number => sign.filter(({ normal }) => side * normal.x > 0.95).length;
      // 字與箭頭都在正面，背面只有一片空白的鐵殼。
      expect(seen(facing)).toBeGreaterThan(100);
      expect(seen(-facing)).toBeLessThan(10);
      expect(Math.min(...sign.map(({ position }) => position.z))).toBeGreaterThan(-49);
      expect(Math.max(...sign.map(({ position }) => position.z))).toBeLessThan(-29);
    }
  });
});

describe('晚上的燈', () => {
  const lightsOf = (id: SiteBuildingId) => lightOf({ id, x: 0, z: 0 })?.lights ?? [];
  const withLights = IDS.filter((id) => lightsOf(id).length > 0);

  test.each(withLights.flatMap((id) => (['low', 'high'] as const).map((detail) => ({ id, detail }))))('$id（$detail）：每一片發光的面都看得到燈具', ({ id, detail }) => {
    const glowing = cornersOf(build(id, detail, true)).flatMap(({ mesh, position }) => (mesh === 'inside' || SIGN_KINDS.includes(mesh) ? [position] : []));
    // 陽光照在地上反射回來的光，本來就沒有燈具。
    for (const { at, facing, size } of lightsOf(id).filter(({ facing, at: [, y] }) => facing !== 'up' || y > 0.2)) {
      const [x, y, z] = at;
      const [wide, high] = size;
      const half = typeof facing !== 'number' ? [wide / 2, 0, high / 2] : facing % 180 === 0 ? [wide / 2, high / 2, 0] : [0, high / 2, wide / 2];
      const away = (corner: Vector3): number =>
        Math.max(Math.abs(corner.x - x) - (half[0] ?? 0), Math.abs(corner.y - y) - (half[1] ?? 0), Math.abs(corner.z - z) - (half[2] ?? 0));
      expect(glowing.reduce((nearest, corner) => Math.min(nearest, away(corner)), Infinity), `(${at.join(', ')})`).toBeLessThan(1.5);
    }
  });
});

describe('招牌與鏡頭', () => {
  beforeEach(() => {
    vi.mocked(signText).mockClear();
  });

  test.each(IDS)('%s：招牌的字全部來自自己環境的招牌表，每一塊用一次', (id) => {
    const { environment, signs } = RULES[id];
    build(id, 'low');
    const calls = vi.mocked(signText).mock.calls;
    expect(calls.every(([from]) => from === environment)).toBe(true);
    const texts = calls.map(([, text]) => text);
    expect([...texts].sort()).toEqual([...signs].sort());
    expect(texts.every((text) => signTextsFor(environment).includes(text))).toBe(true);
  });

  test.each(IDS.filter((id) => RULES[id].reach === null))('%s：擋鏡頭的方塊不超出建築的範圍', (id) => {
    const { left, right, back, top, front = Infinity } = RULES[id];
    for (const matrix of cameraBlockerBoxesOf(build(id, 'low'))) {
      const [low, high] = [new Vector3(-0.5, -0.5, -0.5), new Vector3(0.5, 0.5, 0.5)].map((corner) => corner.applyMatrix4(matrix).multiplyScalar(mToFt(1))) as [Vector3, Vector3];
      expect(Math.min(low.x, high.x)).toBeGreaterThanOrEqual(left - SLACK_FT);
      expect(Math.max(low.x, high.x)).toBeLessThanOrEqual(right + SLACK_FT);
      expect(Math.min(low.z, high.z)).toBeGreaterThanOrEqual(back - SLACK_FT);
      expect(Math.max(low.z, high.z)).toBeLessThanOrEqual(front + SLACK_FT);
      expect(high.y).toBeLessThanOrEqual(top + SLACK_FT);
    }
  });

  // 夠不夠把鏡頭擋在外面，由 siteChaseCamera.test.ts 實際開一圈來看。
  test.each(IDS.filter((id) => RULES[id].reach !== null))('%s：擋鏡頭的方塊都在建築裡：牆從地面到屋頂、前緣就是正面，雨棚與屋頂的招牌在高處', (id) => {
    const { left, right, back, top, reach } = RULES[id];
    const boxes = cameraBlockerBoxesOf(build(id, 'low')).map((matrix) => {
      const [low, high] = [new Vector3(-0.5, -0.5, -0.5), new Vector3(0.5, 0.5, 0.5)].map((corner) => corner.applyMatrix4(matrix).multiplyScalar(mToFt(1)));
      return { low: low ?? new Vector3(), high: high ?? new Vector3() };
    });
    expect(boxes.length).toBeGreaterThan(0);
    for (const { low, high } of boxes) {
      expect(low.x).toBeGreaterThanOrEqual(left - SLACK_FT);
      expect(high.x).toBeLessThanOrEqual(right + SLACK_FT);
      expect(low.z).toBeGreaterThanOrEqual(back - SLACK_FT);
      expect(high.y).toBeLessThanOrEqual(top + SLACK_FT);
      expect(high.y).toBeGreaterThan(9);
      if (low.y < SLACK_FT) {
        expect(high.z).toBeCloseTo(0, 3);
      } else {
        expect(low.y).toBeGreaterThan(9);
        expect(high.z).toBeLessThanOrEqual((reach?.above ?? 0) + SLACK_FT);
      }
    }
  });
});

describe.each(['low', 'high'] as const)('4-3 海邊，細節 %s：沒有東西懸在空中', (detail) => {
  /** 模型的角換成關卡的座標（英尺）。 */
  const placed = (id: SiteBuildingId): Corner[] => {
    const z = SITE_LEVELS.flatMap(({ plan }) => plan.buildings).find((site) => site.id === id)?.z ?? NaN;
    return cornersOf(build(id, detail)).map((corner) => ({ ...corner, position: corner.position.add(new Vector3(0, CURB_HEIGHT_FT, z)) }));
  };
  const [bluff, shore] = [placed('beachBluff'), placed('beachShore')];
  const pick = (corners: readonly Corner[], mesh: string, inside: (at: Vector3) => boolean): Vector3[] =>
    corners.flatMap(({ mesh: name, position }) => (name === mesh && inside(position) ? [position] : []));
  const lowest = (points: readonly Vector3[]): number => points.reduce((low, { y }) => Math.min(low, y), Infinity);
  const cliff = bluffTerrain(detail);
  const ground = (x: number, z: number): number => Math.max(cliff.heightAt(x, z), sandHeight(x, z));

  test('碼頭靠岸的那一頭擱在橋台上：牆腳埋在土裡，翼牆的後端插進山壁，樁與樓梯的柱子都站在地上', () => {
    const under = ({ x }: Vector3, reach: number): boolean => Math.abs(x - PIER.x) < reach;
    const walls = pick(bluff, 'stone', (at) => under(at, PIER.half + 1.7) && at.z < PIER.stair[0] + 0.2);
    const rear = walls.reduce((back, { z }) => Math.min(back, z), Infinity);
    expect(rear).toBeLessThan(PIER.from - 10);
    for (const { x, y, z } of walls) {
      if (z < rear + 0.01 || y < PIER.deck - 10) {
        expect(y, `(${x.toFixed(1)}, ${z.toFixed(1)})`).toBeLessThan(ground(x, z));
      }
    }
    // 板面厚 1 ft，底下是 1 ft 的墊木，再下面就是橋座。
    expect(walls.some(({ y, z }) => Math.abs(y - PIER.deck + 2) < 0.01 && z > PIER.from)).toBe(true);
    for (const z of [PIER.from + 12, PIER.from + 52]) {
      expect(lowest(pick(shore, 'wood', (at) => under(at, PIER.half + 2) && Math.abs(at.z - z) < 1)), `樁 ${z}`).toBeLessThan(ground(PIER.x, z));
    }
    const feet = pick(bluff, 'wood', (at) => at.x > PIER.x + PIER.half && at.x < PIER.x + PIER.half + 7 && at.y < ground(at.x, at.z) - 0.5);
    expect(new Set(feet.map(({ z }) => Math.round(z / 2))).size).toBeGreaterThanOrEqual(3);
  });

  test('電線桿的腳都在土裡，房子的草皮都鋪在崖頂上', () => {
    for (const [x, z] of POLES) {
      expect(lowest(pick(bluff, 'trim', (at) => Math.hypot(at.x - x, at.z - z) < 0.6)), `(${x}, ${z})`).toBeLessThan(cliff.heightAt(x, z));
    }
    const lawns = pick(bluff, 'land', ({ y }) => Math.abs(y - PLATEAU - 0.15) < 0.001);
    expect(lawns.length).toBeGreaterThan(150);
    for (const { x, z } of lawns) {
      expect(cliff.heightAt(x, z), `(${x.toFixed(0)}, ${z.toFixed(0)})`).toBeGreaterThan(PLATEAU - 0.3);
    }
  });

  test('岬角的起點埋在崖壁裡', () => {
    const parts = createBeachParts();
    headland(parts, detail);
    const slope = parts.stucco[0]?.getAttribute('position');
    // 一排一排，每一排的頭一點是起點。
    const columns = detail === 'high' ? 105 : 22;
    expect((slope?.count ?? 0) / columns).toBeGreaterThan(3);
    expect((slope?.count ?? 1) % columns).toBe(0);
    for (let index = 0; index < (slope?.count ?? 0); index += columns) {
      const at = new Vector3().fromBufferAttribute(slope as NonNullable<typeof slope>, index);
      expect(at.y).toBeLessThan(cliff.heightAt(at.x, at.z));
    }
  });

  test('公廁：採光罩順著屋頂斜、底座坐在屋面上；椽子不比封簷板低；落水管從天溝通到地裡', () => {
    const { west, east, north, south } = RESTROOM;
    const above = ({ x, y, z }: Vector3): boolean => x > west - 2 && x < east + 2 && z > north - 3 && z < south + 3 && y > 7;
    // 朝南的屋面是 5:12；離屋面多高。
    const [up, roof] = [new Vector3(0, 12, 5).normalize(), shore.filter(({ mesh, position }) => mesh === 'trim' && above(position))];
    const surface = Math.min(...roof.flatMap(({ position, normal }) => (normal.dot(up) > 0.999 ? [position.dot(up)] : [])));
    const dome = pick(shore, 'enamel', above);
    const heights = dome.map((at) => at.dot(up) - surface);
    expect(Math.min(...heights)).toBeGreaterThan(0.8);
    expect(Math.max(...heights)).toBeLessThan(1.6);
    const [middle] = dome.map(({ x }) => x).sort((a, b) => a - b).slice(dome.length / 2);
    expect(roof.some(({ position }) => Math.abs(position.x - (middle ?? NaN)) < 2.6 && Math.abs(position.dot(up) - surface) < 0.01)).toBe(true);

    const eave = south + 2.2;
    const board = roof.filter(({ position }) => Math.abs(position.z - eave) < 0.01).map(({ position }) => position);
    const rafters = pick(shore, 'wood', (at) => above(at) && at.z > south + 1);
    expect(lowest(rafters)).toBeGreaterThan(lowest(board));
    for (const z of [south + 0.34, north - 0.34]) {
      const pipe = pick(shore, 'trim', (at) => Math.hypot(at.x - west - 1, at.z - z) < 0.25);
      expect(lowest(pipe)).toBeLessThan(CURB_HEIGHT_FT);
      expect(Math.max(...pipe.map(({ y }) => y))).toBeGreaterThan(7);
    }
  });
});

test('4-3 崖頂後面幾排的房子：站在牆邊往上看是簷底，不會漏出天空', () => {
  for (let seed = 0; seed < 12; seed += 1) {
    const villa = createVilla('low', false, seed, () => 0);
    simple(villa, { wide: 36, body: 0, trim: 0, accent: 0, tiles: [0, 0] });
    const pieces = Object.values(villa.parts).flat().map((geometry) => new Mesh(geometry));
    for (const [x, z] of [[18, 0.7], [-0.7, -10], [36.7, -10]] as const) {
      expect(new Raycaster(new Vector3(x, 0.5, z), new Vector3(0, 1, 0)).intersectObjects(pieces).length, `${seed} (${x}, ${z})`).toBeGreaterThan(0);
    }
  }
});

describe.each(['low', 'high'] as const)('4-4 賣場側面，細節 %s', (detail) => {
  const building = build('clubSide', detail);

  test('店面的兩扇捲門關著，從停車場看不穿整棟樓', () => {
    building.updateMatrixWorld();
    for (const [x0, x1] of DOORS) {
      for (const y of [1, 6, 12]) {
        const from = new Vector3(WALL_X - 66.7 + (x0 + x1) / 2, y, SOUTH + 8).divideScalar(mToFt(1));
        const [hit] = new Raycaster(from, new Vector3(0, 0, -1)).intersectObject(building);
        expect(mToFt(hit?.point.z ?? -Infinity), `(${x0}, ${y})`).toBeGreaterThan(SOUTH);
      }
    }
  });

  test('鐵門上的兩塊牌子一樣大、一樣高、一樣的顏色', () => {
    const trim = meshesOf(building).find(({ name }) => name === 'clubSide:trim');
    const [positions, colors] = [trim?.geometry.getAttribute('position'), trim?.geometry.getAttribute('color')];
    // 兩扇門的中間；門框與柵欄在牌子後面。
    const [west = [], east = []] = [10.4, 29.8].map((middle) =>
      Array.from({ length: positions?.count ?? 0 }, (_, index) => {
        const { x, y, z } = new Vector3().fromBufferAttribute(positions as NonNullable<typeof positions>, index).multiplyScalar(mToFt(1));
        const onPlate = Math.abs(x - middle) < 2.4 && y > 4.3 && y < 6.5 && z > GATE_Z + 0.13 && z < GATE_Z + 0.27;
        return onPlate ? [x - middle, y, z, colors?.getX(index) ?? NaN, colors?.getY(index) ?? NaN, colors?.getZ(index) ?? NaN] : [];
      }).flat(),
    );
    expect(west.length).toBeGreaterThan(300);
    expect(east.length).toBe(west.length);
    expect(east.every((value, index) => Math.abs(value - (west[index] ?? NaN)) < 0.002)).toBe(true);
  });
});
