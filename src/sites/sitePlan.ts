// 基地平面圖的資料格式（docs/web-rollout-plan.md §5.2）：一關一個檔，同一套程式（props/site*.ts）照著蓋。
// 單位是英尺，北是 −Z。畫出來的路緣、牌子與街口的車也會擋車（level/siteObstacles.ts）；
// 關卡 JSON 的花圃框只是車不能去的地方，路緣要畫在它的邊上（tests/sites.test.ts 比對）。
import type { LevelBoundsFt } from '../level/levelSchema';
import type { CurbPaint } from '../props/curbs';
import type { CurbPoint } from './curbPath';
import type { SignStyleId } from '../props/signs';
import type { SiteBuildingId } from '../props/siteBuildings';
import type { FurnitureKind } from '../props/streetFurniture';
import type { TreeKind } from '../props/treeGrowth';
import type { LightOpening } from '../render/lightBake';
import type { ResultShot } from '../render/resultCamera';
import type { HemispherePreset } from '../render/weatherPresets';
import type { CarModelId } from '../vehicle/carModels';

export interface PointFt {
  readonly x: number;
  readonly z: number;
}
/** 空中的一點：東、離地高、南。 */
export type Point3Ft = readonly [x: number, up: number, z: number];
/** 與座標軸平行的矩形：西、北、東、南。 */
export type RectFt = readonly [x0: number, z0: number, x1: number, z1: number];

/** 雪地（materials/snowCover.ts）：沒寫到的地方都是厚厚的雪。 */
export interface SnowPlan {
  /** 剷開來走車的那條路，與路中間灑地下水融雪的管子：中心的 x、南北兩端。 */
  readonly road: RectFt;
  readonly pipe: { readonly x: number; readonly north: number; readonly south: number };
  /** 過河的橋（中線在 z = 0）：東西兩端、橋面的半寬，與西、東兩頭的橋口從離端點多遠開始張開（大約 45 度）。 */
  readonly bridge: { readonly x0: number; readonly x1: number; readonly half: number; readonly mouths: readonly [west: number, east: number] };
  /** 掃過的前庭，與剛掃乾淨、等著車來停的那一格。 */
  readonly yard: RectFt;
  readonly swept: RectFt;
  /** 車子轉彎壓出來的輪跡：四分之一個圓，toward 是從圓心往哪一角。 */
  readonly turns: readonly { readonly at: readonly [x: number, z: number]; readonly radius: number; readonly toward: readonly [x: 1 | -1, z: 1 | -1] }[];
}
/** 一條線的兩端。 */
export type LineFt = readonly [x0: number, z0: number, x1: number, z1: number];

/** 一段路緣：沿著它走，車道在右手邊。紅 = 不能停車；白 = 上下客；綠 = 限停 15 分鐘；藍 = 無障礙；貼著一般車格的不漆。 */
export interface CurbRun {
  readonly paint: 'plain' | CurbPaint;
  readonly points: readonly CurbPoint[];
  /** 日本的 L 型側溝：路緣腳下的水泥往車道伸出多寬。不給 = 沒有。 */
  readonly gutterFt?: number;
  /** 遠到看不出一塊一塊的：不畫縫。 */
  readonly far?: true;
}

/**
 * 街廓：路緣圍起來的人行道（街道本身就能開的關）。curbs 是靠車道的那一邊，一段接一段、漆各自不同；
 * back 是背後的邊，從最後一段的終點繞回起點（藏在建築底下）。不給 back = 路緣自己繞一圈（行人庇護島）。
 * 路緣與鋪面的高度都照坡道（ramps）算，不寫在路緣的點上。
 */
export interface BlockPlan {
  readonly curbs: readonly CurbRun[];
  readonly back?: readonly PointFt[];
  /** 隔著路口的下一個街廓：遠到看不出縫與溝緣，不畫。 */
  readonly far?: true;
}

/** 街道的斷面（從停車場這一側的路緣正面往外量）。 */
export interface StreetSection {
  /** 兩側的人行道多寬。 */
  readonly walk: number;
  readonly farWalk: number;
  /** 中央分隔島的兩側；沒有的話路中間是雙黃線。 */
  readonly median?: readonly [near: number, far: number];
  readonly yellowLines: readonly number[];
  /** 路邊停車的邊線。 */
  readonly whiteLines: readonly number[];
  readonly farCurb: number;
  /** 車開在哪裡：路邊停的、近的車道、對向的車道、對面路邊停的。 */
  readonly lanes: { readonly curbside: number; readonly near: number; readonly far: number; readonly farCurbside: number };
}

export const STREET_SECTIONS = {
  /** 大馬路：中間一座種了灌木的分隔島，兩邊畫了路邊停車。 */
  divided: {
    walk: 6.5,
    farWalk: 6,
    median: [21.5, 26.5],
    yellowLines: [20.5, 27.5],
    whiteLines: [9.5, 39.5],
    farCurb: 47,
    lanes: { curbside: 5.5, near: 15, far: 33.5, farCurbside: 42.7 },
  },
  /** 住宅區的街：38 ft，一來一往，兩邊路邊停車不畫線。 */
  twoLane: {
    walk: 6.5,
    farWalk: 6.5,
    yellowLines: [18.6, 19.4],
    whiteLines: [],
    farCurb: 38,
    lanes: { curbside: 4.1, near: 13.5, far: 24.1, farCurbside: 33.8 },
  },
} as const satisfies Record<string, StreetSection>;

/** 車道開口兩側，人行道往下斜的長度（6 ft 降 6 吋 = 1:12）；路緣與柏油之間的水泥溝緣多寬。 */
export const DIP_RUN_FT = 6;
export const STREET_GUTTER_FT = 2;

/** 街道。沿著街的座標：南邊的街是 x、西邊的街是 z。 */
export interface StreetPlan {
  readonly section: keyof typeof STREET_SECTIONS;
  /** 在停車場的哪一邊。 */
  readonly side: 'south' | 'west';
  /** 停車場這一側的路緣正面離原點多遠。 */
  readonly curb: number;
  /** 車道開口的兩側（沿著街）。 */
  readonly driveways: readonly (readonly [number, number])[];
  /** 停車場這一側的路緣漆紅的幾段（沿著街）。 */
  readonly redCurbs?: readonly (readonly [number, number])[];
  /** 街到這裡為止（沿著街，東或南的那一頭）；不給 = 一路到天邊。 */
  readonly end?: number;
}

export const sectionOf = ({ section }: StreetPlan): StreetSection => STREET_SECTIONS[section];

/** 人行道、步道。縫釘在世界座標的整數倍上，相鄰兩塊的縫才對得起來；不給間距 = 那個方向沒有縫。 */
export interface WalkPlan {
  readonly rect: RectFt;
  readonly jointX?: number;
  readonly jointZ?: number;
  /** 不給 = 水泥的顏色。 */
  readonly color?: number;
  /** 與柏油齊平、車開得上去的水泥（車庫前面、樓下的車格）。 */
  readonly flush?: true;
  /** 四個角的高度（西北、東北、西南、東南），中間均勻地過渡：日本的街，往車道開口、斑馬線斜下去的那幾塊。 */
  readonly heights?: readonly [northwest: number, northeast: number, southwest: number, southeast: number];
}

/** 走道中間的水泥 V 溝；不給寬度 = 3 ft。水從 line 的起點流到終點。 */
export interface GutterPlan {
  readonly line: LineFt;
  readonly width?: number;
  /** 雨剛停：溝裡還有水在流，積水聚在溝的兩旁，水泥地也還是濕的。 */
  readonly draining?: true;
}

/**
 * 從路面斜上人行道的地方：無障礙坡道、車道的開口。坡底的前緣在 z、中心在 x、平的部分半寬 half；往北（up 給了就是往南）
 * 走 run ft 升到人行道的高度，兩側各一片 flare ft 寬的斜翼。都不給 = 無障礙坡道：6 ft（1:12）、斜翼 5 ft（1:10）。
 * parallel：走道不夠深、往裡面沒有地方斜上去的，整個走道往兩側斜（1:12）。
 * 坡底往車道那邊 RAMP_FOOT_FT 以內都是平的（在圓弧上，坡底是離車道最遠的那一點）；再過去是街道對面，不歸它管。
 */
export interface RampPlan extends PointFt {
  readonly half: number;
  readonly up?: 'south';
  readonly run?: number;
  readonly flare?: number;
  readonly parallel?: true;
}
export const RAMP_RUN_FT = 6;
export const RAMP_FLARE_FT = 5;
export const RAMP_FOOT_FT = 10;

/** 鋪面從路緣的背面開始。坡道的坡底（RampPlan 的 z）要從這裡算起，不然鋪面與路緣之間會有一道黑縫。 */
export const CURB_BACK_FT = 0.45;

/**
 * 路緣的圓角後面補的水泥：直角的位置，與水泥在它的哪一側（1 = 東、南）。
 * 內凹的補滿到直角；外凸的（convex）補滿到圓心，兩邊的鋪面各停在圓心那條線上。
 */
export interface CornerFill extends PointFt {
  readonly radius: number;
  readonly sideX: 1 | -1;
  readonly sideZ: 1 | -1;
  readonly convex?: true;
  /** 不給 = 水泥。 */
  readonly color?: number;
}

/** 貼在地上的一條漆。 */
export interface StripePlan {
  readonly line: LineFt;
  readonly width: number;
  readonly color: 'white' | 'blue' | 'yellow';
}

/** 會轉彎的一條漆（日本停車格的 U 形雙線）：轉角給半徑，畫成真的圓弧。 */
export interface CurvedLinePlan extends Pick<StripePlan, 'width' | 'color'> {
  readonly points: readonly CurbPoint[];
}

/** 地面字與圖案、單行道的箭頭；headingDeg 是看的人車頭的方向。 */
export interface GroundMark extends PointFt {
  readonly kind: 'stop' | 'access' | 'noParking' | 'arrow';
  readonly headingDeg: number;
}

/** 立牌；headingDeg 是牌面朝的方向。vanAccess：無障礙的廂型車格，通道要在乘客那一側。 */
export interface SignPost extends PointFt {
  readonly kind: 'stop' | 'doNotEnter' | 'access' | 'vanAccess';
  readonly headingDeg: number;
}

/** 入口的店名矮牌，兩面都有字；(x, z) 是中心，牌面朝南北。 */
export interface MonumentPlan extends PointFt {
  readonly rows: readonly {
    readonly text: string;
    readonly style: SignStyleId;
    readonly y: number;
    readonly height: number;
  }[];
}

export interface SiteTree extends PointFt {
  /** 樹冠直徑、樹高。 */
  readonly crown: number;
  readonly height: number;
  /** 種在街邊的人行道上：腳下一個四尺見方的樹穴，每種畫質都有這棵樹。 */
  readonly pit?: true;
}

export interface SiteLamp extends PointFt {
  /** 燈臂朝的方向。 */
  readonly headingDeg: number;
}

/** 佈景的車。variant 決定車色。 */
export interface SiteCar extends PointFt {
  readonly headingDeg: number;
  readonly model: CarModelId;
  readonly variant: number;
  /** 旁邊有空位、車擠得進去的（堵住街的、停在街邊的）：撞得到，畫質低、車少的時候也在。 */
  readonly always?: true;
}

/** 一排灌木：沿著直線，每隔 step 一叢，每叢大約 size 寬。 */
export interface HedgePlan {
  readonly line: LineFt;
  readonly step: number;
  readonly size: number;
}

/** 基地外圍的一排遠樹。 */
export interface TreeLinePlan {
  readonly line: LineFt;
  readonly count: number;
  readonly width: number;
  readonly height: number;
}

/** 遠處的樓：x、z 是正面的中心，facing 是正面朝的方向（與座標軸平行的單位向量）。 */
export interface BackdropPlan extends PointFt {
  readonly facingX: number;
  readonly facingZ: number;
  readonly width: number;
  readonly depth: number;
  readonly height: number;
  readonly wall: number;
  readonly accent: number;
  /** 晚上：樓上與兩側有窗，有幾扇（與打烊的櫥窗）亮著燈。 */
  readonly lit?: true;
  /** 白天：樓上正面有窗。 */
  readonly windows?: true;
}

/** 街上的設備（props/streetFurniture.ts）；headingDeg 是正面朝的方向。電線桿照順序一根接一根掛上電線。 */
export interface FurnitureItem extends PointFt {
  readonly kind: FurnitureKind;
  readonly headingDeg: number;
  /** 電線桿：電線接到哪幾戶，牆上的點（up 從那裡的人行道量）。 */
  readonly drops?: readonly (readonly [x: number, up: number, z: number])[];
}

/** 近處的建築與大件佈景（props/siteBuildings.ts）；(x, z) 是模型的原點。模型的正面朝南；站在街的另一側的轉過來。 */
export interface SiteBuilding extends PointFt {
  readonly id: SiteBuildingId;
  readonly facing?: 'north' | 'east' | 'west';
}

/** 模型從朝南轉過來幾度（順時針）。 */
export const turnDegOf = ({ facing }: Pick<SiteBuilding, 'facing'>): number => (facing === undefined ? 0 : { west: 90, north: 180, east: 270 }[facing]);

/** 亮著燈的車：在開的、踩著煞車的、停在路邊閃雙黃燈的。位置要對到一台真的車（佈景的或關卡 JSON 裡的）。 */
export interface LitCar extends PointFt {
  readonly lights: 'driving' | 'braking' | 'hazard';
}

/** 場地的燈光是算出來的（render/siteLight.ts）：哪一塊要算、算到多高。 */
export interface LightPlan {
  readonly area: RectFt;
  readonly height: number;
  /** 全部的燈乘上多少：濕的地面與牆吃光，下雨的場地要亮一點才看得到一圈一圈的燈光。 */
  readonly brightness: number;
  /** 月光乘上多少；不給 = 1。淺色的水泥地上，月影裡只剩暖色的燈光，太強就像一塊塊油漬。 */
  readonly moon?: number;
  /** 牆上、燈柱上的燈在空氣裡打出的光錐乘上多少；不給 = 1。燈後面是一片夜空的時候，太濃就像舞台燈。 */
  readonly lampHaze?: number;
  /** 站在哪裡拍四周：車漆與玻璃上映出來的東西。 */
  readonly reflectionAt: PointFt;
  /**
   * area 就是一棟房子的裡面：外面照天氣原本的光，從開口換過去；燈白天也亮著。
   * 不給 = 天黑時的街：area 以外沒有燈光；黃昏與雨天還有天光，燈光加在上面。
   * reflectionAt：站在裡面另外拍一張四周，白天裡外映出來的東西差很多；不給 = 全部用同一張。
   * streetByDay：只是街上的一棟，其他房子的燈照天氣，不跟著白天也亮。
   */
  readonly indoor?: { readonly openings: readonly LightOpening[]; readonly reflectionAt?: PointFt; readonly streetByDay?: true };
}

/**
 * 斜坡上的街（關卡 JSON 的 grade）：坡面從哪個 x 到哪個 x，再過去是平地（props/hillVista.ts）；人行道與房子也只蓋到這裡。
 * 坡底是草地、海灣與遠山，坡頂是橫街與公園。bridge：海灣上有吊橋、對岸有房子。
 */
export interface HillPlan {
  readonly fromX: number;
  readonly toX: number;
  readonly bridge?: true;
}

/** 標題畫面的鏡頭放在玩家車子的哪裡（render/titleCamera.ts）。 */
export interface TitleShot {
  /** 從車尾正後方繞過去幾度：正 = 往車的左邊繞，180 = 車頭正前方。 */
  readonly turnDeg: number;
  /** 離車的中心多遠、離地多高。 */
  readonly backFt: number;
  readonly heightFt: number;
}

/** 一關的基地。有先後的清單（車、樹、燈）最重要的排前面：低畫質只取前幾個。 */
export interface SitePlan {
  /** 停車場旁邊的街；null = 街道本身就是能開的地方，人行道是 blocks。 */
  readonly street: StreetPlan | null;
  readonly curbs: readonly CurbRun[];
  readonly blocks: readonly BlockPlan[];
  /** 花圃的外框（從上面看逆時針一圈）：靠車道的轉角跟著路緣走，貼著人行道的是直角。 */
  readonly beds: readonly (readonly CurbPoint[])[];
  /** 人行道上的花圃（走向同上）：一圈矮邊，中間是土。 */
  readonly planters: readonly (readonly CurbPoint[])[];
  readonly walks: readonly WalkPlan[];
  /** 人行道鋪的是 20 × 10 公分的小磚（materials/pavers.ts），不是一大片水泥。 */
  readonly pavers?: true;
  readonly ramps: readonly RampPlan[];
  /** 坡道底的黃色警示磚。 */
  readonly warningTiles: readonly RectFt[];
  readonly cornerFills: readonly CornerFill[];
  /** 走道中間的水泥 V 溝，與集水井的格柵（V 溝中間的 3 ft 見方；街邊的貼著路緣，depth 比較淺；southward = 溝是南北向的）。 */
  readonly gutters: readonly GutterPlan[];
  /** 斜坡上的街下雨時，沿著路緣往下流的水（從上游畫到下游）。 */
  readonly runoff?: readonly GutterPlan[];
  readonly inlets: readonly (PointFt & { readonly depth?: number; readonly southward?: true })[];
  readonly stripes: readonly StripePlan[];
  readonly curvedLines?: readonly CurvedLinePlan[];
  /** 目標車位的線已經畫在 stripes、curvedLines 裡，不再另外畫一圈。 */
  readonly spotOutlined?: true;
  readonly marks: readonly GroundMark[];
  readonly posts: readonly SignPost[];
  readonly monument: MonumentPlan | null;
  /** 立在人行道上的防撞柱。 */
  readonly bollards: readonly PointFt[];
  readonly furniture: readonly FurnitureItem[];
  readonly trees: readonly SiteTree[];
  /** 這一關的樹（近的、外圍的）是哪一種；不給 = 停車場的圓冠樹。 */
  readonly treeKind?: TreeKind;
  readonly lamps: readonly SiteLamp[];
  readonly cars: readonly SiteCar[];
  readonly hedges: readonly HedgePlan[];
  readonly buildings: readonly SiteBuilding[];
  /** 外圍的遠樹、遠處的樓、地被（免得柏油一路鋪到天邊）。 */
  readonly treeLines: readonly TreeLinePlan[];
  readonly backdrops: readonly BackdropPlan[];
  readonly groundCover: readonly RectFt[];
  /**
   * 路緣後面整片高起來的地方：會擋住貼地光斑、也在地面上落影子。
   * 矩形不能伸出外凸的圓角：那裡的影子由陰影貼圖來，車燈的光照路緣自己的路線算（props/site.ts 的 raisedEdgesM）。
   */
  readonly raised: readonly RectFt[];
  /** 太陽的陰影貼圖要蓋到的範圍：整塊基地與建築，不只是車開得到的那一塊。 */
  readonly shadow: LevelBoundsFt;
  /** 過關鏡頭。 */
  readonly resultShot: ResultShot;
  /** 標題畫面的鏡頭；不給 = 車尾的左斜後方。 */
  readonly titleShot?: TitleShot;
  /** 停妥的那一刻先看這裡，再切到過關鏡頭：投幣停車場的鎖板正從車底升起來。 */
  readonly parkedLook?: ResultShot;
  /** 白天只有閃雙黃燈的看得到。 */
  readonly litCars?: readonly LitCar[];
  /** 給了的話，燈光是算出來的；不給就是每一盞路燈地上一圈光。 */
  readonly light?: LightPlan;
  /** 斜坡上的街才有。上面全部的座標都照平地寫，蓋好之後才搬到坡面上。 */
  readonly hill?: HillPlan;
  /** 海在南邊：水邊的 z（props/sea.ts）。 */
  readonly sea?: { readonly shoreZ: number };
  /** 天邊的樹林空出哪一邊：北邊是跑道，或是四面都空（海灘：南邊是海，北邊是山壁）。不給 = 繞一圈。 */
  readonly openHorizon?: 'north' | 'all';
  /** 霾比這種天氣原本的退遠幾倍：從坡上才看得到坡底的海灣，從頂樓才看得到四周的樓。不填 = 1。 */
  readonly hazeScale?: number;
  /** 開出去的關：EXIT 牌的桿子，在出口右手邊的路緣後面。 */
  readonly exitSign?: PointFt;
  /** 黃昏的天邊有晚霞。 */
  readonly afterglow?: true;
  /** 整條街都在樹蔭底下：低、中畫質不拍四周，陰影只照到藍天會變成深藍，改用這組補光（sky = 天空那一份留幾成）。 */
  readonly shade?: { readonly sky: number; readonly fill: HemispherePreset };
  /** false = 四周沒有戶外的地面：不鋪那一大片柏油，天邊也沒有樹林（地下室的四周是土，頂樓的四周是半空中）。 */
  readonly outdoors?: false;
  /** 日本的街，靠左走：玩家的車是右駕，路緣一塊 60 公分，遠的跟車鏡頭全程放低，看得到天空與招牌。值是車牌上的地名（編的）。 */
  readonly japan?: string;
  /** 開場第一眼從哪裡看向哪裡，看完再飛到車位；不給 = 直接從車位前面開始。fovDeg = 長鏡頭的垂直視角，遠的山、招牌看起來大，看完再拉開。 */
  readonly firstLook?: { readonly eye: Point3Ft; readonly lookAt: Point3Ft; readonly fovDeg?: number };
  /** 遠的跟車鏡頭開進這一塊時收近、放低一點：停車場口旁邊有招牌，離車太遠會先貼到它。 */
  readonly tightView?: RectFt;
  /** 遠的跟車鏡頭開進這一塊時降到門楣底下：機械停車塔裡面，從門口看得到車。 */
  readonly lowView?: RectFt;
  /** 車位在機械停車塔裡：後牆有字幕燈，畫面上同時說出它的意思。 */
  readonly towerSign?: true;
  /** 車輪擋：輪胎碰到就停住，不算碰撞。headingDeg 是車朝它開過去（或倒過去）的方向。這三樣都在 props/japanStreet.ts。 */
  readonly wheelStops?: readonly (PointFt & { readonly headingDeg: number })[];
  /** 沒有人行道的街，兩邊的側溝：沿著中線一塊一塊 60 公分的水泥蓋，由西往東或由北往南；wide 是蓋子的寬。 */
  readonly gutterLids?: readonly { readonly line: LineFt; readonly wide?: number }[];
  /** 路中間下水道的圓形人孔蓋。 */
  readonly manholes?: readonly PointFt[];
  /** 導盲磚：一條黃色的磚，凸起的長條順著長的那一邊。 */
  readonly tactile?: readonly RectFt[];
  /** 南北向的河：地面在兩岸（x）之間挖空，水面比路面低 dropFt（props/river.ts）。 */
  readonly river?: { readonly x0: number; readonly x1: number; readonly dropFt: number };
  /** 落櫻：area 裡一直有花瓣飄下來（effects/petals.ts）；地上到處散著幾片，along（x）是積成一條的路緣與牆腳。 */
  readonly petals?: { readonly area: RectFt; readonly along: readonly number[] };
  /** 熱氣從哪裡冒出來（effects/steam.ts）：離地多高、幾團、一團最後多大、升多高（英尺）、多濃（0–1）。 */
  readonly steam?: readonly {
    readonly rect: RectFt;
    readonly heightFt: number;
    readonly puffs: number;
    readonly sizeFt: number;
    readonly riseFt: number;
    readonly strength: number;
  }[];
  /** 積雪的地面；不給 = 沒有雪。 */
  readonly snow?: SnowPlan;
}
