// 各環境的招牌文字（計畫 §3.2）。全部是虛構的英文名稱，不用真實商標。不 import three、不碰 DOM。
// 這裡只定資料；招牌的模型與貼圖之後由 props/ 讀這張表來畫。
import type { LevelEnvironment } from './levelSchema';

/** 一個環境的招牌文字。 */
export interface EnvironmentSigns {
  /** 主招牌（建築正面）；沒有建築的環境是 null。 */
  readonly main: string | null;
  /** 次要招牌、店面、路牌、牆上的字。 */
  readonly secondary: readonly string[];
}

export const ENVIRONMENT_SIGNS: Readonly<Record<LevelEnvironment, EnvironmentSigns>> = {
  // 街邊的停車場：1-1 的一排店面（props/storefront.ts）與入口的店名矮牌、1-2 的三間店、1-3 的餐館、1-6 的電影院與片名（片子都是虛構的）。
  open_lot: {
    main: 'MAPLE HOLLOW MARKET',
    secondary: [
      "HANK'S HARDWARE",
      'SUDS LAUNDROMAT',
      'BLUE KETTLE CAFE',
      'ICE',
      'PAPER CRANE NOODLES',
      'TIDEPOOL BOOKS',
      'BUTTERCUP BAKERY',
      'PINWHEEL DINER',
      'MOONDIAL',
      'NOW PLAYING',
      'TICKETS',
      'EXIT',
      'THE LAST PARKING SPOT',
      'NIGHT OF THE SHOPPING CARTS',
      'REVERSE GEAR',
      'THREE POINT TURN',
      'ATTACK OF THE POTHOLES',
      'THE METER IS RUNNING',
      'HONK IF YOU DARE',
      'LOW CLEARANCE',
      'NO STOPPING ANY TIME',
      "OTTERBY'S MARKET",
      'PRODUCE',
      'DAIRY',
      'MEAT',
      'BAKERY',
      'IN',
      'OUT',
      'DAPPLEFERN',
      'NURSERY',
      'LIFEGUARD',
      'RESTROOMS',
      'UNSTABLE BLUFF',
      'KEEP AWAY',
      'LOAMWORTH',
      'POTTING SOIL',
      'GROUND BARK',
      'COMPOST',
      'PEBBLES',
      'SOIL AND BARK',
      'HOUSE PLANTS',
      'PERENNIALS',
      'SEEDS',
      'PAY HERE',
      // 4-6 機場的長期停車場：收費口、價目牌、機坪的鐵網與航廈的登機門。
      'LONG TERM PARKING',
      'OPEN',
      'INSERT TICKET',
      'TAKE TICKET',
      'HELP',
      'CAMERAS IN USE',
      'RATES',
      'FIRST HOUR',
      'EACH DAY',
      'EACH WEEK',
      'LOST TICKET',
      'AIRPORT PROPERTY',
      'NO TRESPASSING',
      'A',
      'B2',
      'TERMINAL PARKING',
      'HOTEL',
      'SHUTTLE',
      'AIRPORT SHUTTLE',
      // 4-7 下雨的漢堡得來速。
      'PICKLE ROCKET',
      'PICK UP',
      'DRIVE THRU',
      'ORDER HERE',
      'THANK YOU',
      'CLOSED',
      'CLEARANCE 9 FT',
      'BURGERS',
      'PICKLE BURGER',
      'DOUBLE ORBIT',
      'CHEESE COMET',
      'CHILI DOG',
      'SHAKES',
      'STRAWBERRY',
      'MINT CHIP',
      'VANILLA MALT',
      'DILL FLOAT',
      'SIDES',
      'FRENCH FRIES',
      'PICKLE SPEAR',
      'ONION RINGS',
      'SODA POP',
    ],
  },
  warehouse_club: {
    main: 'BULKWORTH WHOLESALE CLUB',
    secondary: [
      'MEMBERS ENTRANCE',
      'TIRE CENTER',
      'CART RETURN',
      'BULKWORTH FUEL',
      'BULKWORTH',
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
  },
  // 郵局前的大街（2-1）：兩排店面。
  post_office: {
    main: 'MAPLE HOLLOW POST OFFICE',
    secondary: [
      'MAIL',
      '15 MIN PARKING',
      'SLEEPY OTTER COFFEE',
      'BUCKET AND BOLT HARDWARE',
      'TWO SHEARS BARBER',
      'SNOWDRIFT ICE CREAM',
      'PENNY OAK SAVINGS BANK',
      'MAPLE HOLLOW PHARMACY',
      'SPINDLE RECORDS',
      'TALL LOAF BAKERY',
      'PUDDLE AND STEM',
      'FLOWERS',
      'SUNNY GRIDDLE DINER',
      'PAPER LADDER BOOKS',
      'OPEN',
    ],
  },
  // 街道：沒有基地資料的關（前七個）；2-2 晚上的市區與客滿的停車場。
  city_street: {
    main: null,
    secondary: [
      "DELLA'S DINER",
      'CORNER BOOKS',
      'SUDS LAUNDROMAT',
      "HANK'S HARDWARE",
      'BLUE KETTLE CAFE',
      'OAK ST',
      '2 HR PARKING',
      'PUBLIC PARKING',
      'FULL',
      'LOT FULL',
      'SLIDING SAUCER CAFE',
      'ENTER',
      'EXIT',
      'CLEARANCE 8 FT 2 IN',
      'THE CROOKED STOOL',
      'CRATE NINE RECORDS',
      'LITTLE STEAM RAMEN',
      'MIDNIGHT SUDS',
      'CANDLE END USED BOOKS',
      'PINCUSHION ARMS',
      'THE TEACUP THEATRE',
      'TONIGHT',
      'WAITING FOR A SPOT',
      'TICKETS',
      'EIGHT CORNERS BILLIARDS',
      'LOOSE STRING GUITARS',
      'CLOSED',
      'THE NIGHT LADLE',
      'OPEN 24 HOURS',
      'THIMBLE HOTEL',
      // 4-5 餐廳街：兩排的店名（只有一家有名字，其他就寫賣什麼）。
      'BAKERY',
      'WINE BAR',
      'TACOS',
      'OSTERIA TREMOLINA',
      'BOOKS',
      'GELATO',
      'BARBER',
      'TEA HOUSE',
      'MUSIC',
      'FLORIST',
      'GALLERY',
      'PIZZA',
      'RAMEN',
      'TAILOR',
      'CAFE',
      'NOODLE BAR',
      'RECORDS',
      'HARDWARE',
    ],
  },
  // 後巷：街角的店（店名、櫥窗裡與牆上的霓虹）、倉庫的卸貨門、鄰居的車庫門。
  narrow_alley: {
    main: 'TIN ROBIN MARKET',
    secondary: ['MARKET', 'DELI', 'OPEN LATE', 'DELIVERIES ONLY', 'NO PARKING'],
  },
  // 四座車庫的牌子（限高、進出口、樓層）、各個房間的門，還有街上和屋頂的店名、旅館名（店名都是虛構的）。
  parking_garage: {
    main: null,
    secondary: ['CLEARANCE 6 FT 8 IN', 'EXIT', 'ELEVATOR', 'TRASH', 'LAUNDRY', 'ELECTRICAL ROOM', 'RESIDENTS ONLY', 'HALF CLUTCH MOTORWORKS', 'MONTHLY PARKING', 'OFFICE', 'NO SMOKING', 'PUBLIC PARKING', 'PARK', 'ENTER', 'CLEARANCE 8 FT 2 IN', 'PAY HERE', 'UPPER LEVELS FULL', 'UMBRELLA AND SPOON', 'WOBBLY TABLE CAFE', 'SEVEN PENCILS ART SUPPLY', 'TIN ACORN TOYS', 'THE LEFT SOCK', 'LEVEL 5', 'STAIRS', 'HOTEL', 'DO NOT ENTER'],
  },
};

/**
 * 貼在哪個環境都會出現的道具上的字：餐車車頂招牌的店名、併排貨車車身的字樣、救護車的單位名稱／車尾／編號、出口的地面字與牌子。
 * 同樣是虛構名稱（MAPLE HOLLOW 是遊戲裡的鎮名；MEDIC 7 是很多單位都有的通用編號，不是哪一個單位的名稱）。
 */
export const PROP_SIGNS = {
  foodTruck: 'LUAU LUNCHBOX',
  deliveryVan: 'PELICAN PARCEL',
  ambulance: 'MAPLE HOLLOW AMBULANCE',
  ambulanceRear: 'AMBULANCE',
  ambulanceUnit: 'MEDIC 7',
  /** exit 關出口帶的地面字與牌子（通用字，不是名稱）。 */
  exit: 'EXIT',
  /** 小車位口的地面字（`markings` 的 compact；通用字，不是名稱）。 */
  compact: 'COMPACT',
  /** 停車場的交通標示（通用字）：禁停區的地面字、出口的停車再開、只出不進的車道口、無障礙車格的立牌。 */
  noParking: 'NO PARKING',
  stop: 'STOP',
  doNotEnter: 'DO NOT ENTER',
  vanAccessible: 'VAN ACCESSIBLE',
  minimumFine: 'MINIMUM FINE $250',
  /** 施工牌（roadSigns.ts），三行。 */
  roadWork: 'ROAD WORK AHEAD',
  /** 電線桿上直著釘的編號牌。 */
  poleTag: '2417',
} as const;

/** 一個環境的全部招牌文字（主招牌在最前面）。 */
export function signTextsFor(environment: LevelEnvironment): readonly string[] {
  const { main, secondary } = ENVIRONMENT_SIGNS[environment];
  return main === null ? secondary : [main, ...secondary];
}

/**
 * 取一塊招牌的文字，同時確認它真的在這個環境的表裡（畫招牌的程式只能透過這裡拿字）。
 * 表裡沒有就丟錯：招牌文字不能在別的地方自己發明。
 */
export function signText(environment: LevelEnvironment, text: string): string {
  if (!signTextsFor(environment).includes(text)) {
    throw new Error(`招牌文字「${text}」不在 ${environment} 的表裡`);
  }
  return text;
}
