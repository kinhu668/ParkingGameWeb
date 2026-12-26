// 基地平面圖的資料格式（docs/web-rollout-plan.md §5.2）：一關一個檔，同一套程式（props/site*.ts）照著蓋。
// 單位是英尺，北是 −Z。會擋車的東西只在關卡 JSON；這裡的路緣要畫在它的邊上（tests/sites.test.ts 比對）。
import type { LevelBoundsFt } from '../level/levelSchema';
import type { CurbPoint } from '../props/curbs';
import type { SignStyleId } from '../props/signs';
import type { SiteBuildingId } from '../props/siteBuildings';
import type { ResultShot } from '../render/resultCamera';
import type { CarModelId } from '../vehicle/carModels';

export interface PointFt {
  readonly x: number;
  readonly z: number;
}
/** 與座標軸平行的矩形：西、北、東、南。 */
export type RectFt = readonly [x0: number, z0: number, x1: number, z1: number];
/** 一條線的兩端。 */
export type LineFt = readonly [x0: number, z0: number, x1: number, z1: number];

/** 停車場裡的一段路緣：沿著它走，車道在右手邊。紅 = 面向車道、不能停車；貼著車格的不漆。 */
export interface CurbRun {
  readonly paint: 'plain' | 'red';
  readonly points: readonly CurbPoint[];
}

/** 街道：斷面每一關都一樣（STREET_FT），這裡只有位置。 */
export interface StreetPlan {
  /** 在停車場的哪一邊。 */
  readonly side: 'south' | 'west';
  /** 停車場這一側的路緣正面離原點多遠。 */
  readonly curb: number;
  /** 車道開口的兩側（沿著街的座標：南邊的街是 x、西邊的街是 z）。 */
  readonly driveways: readonly (readonly [number, number])[];
}

/** 街道的斷面（從停車場這一側的路緣正面往外量）。 */
export const STREET_FT = {
  /** 停車場這一側的人行道多寬；車道開口兩側往下斜的長度（6 ft 降 6 吋 = 1:12）。 */
  walk: 6.5,
  dipRun: 6,
  gutter: 2,
  /** 路邊停車的邊線。 */
  parkingLine: 9.5,
  /** 中央分隔島的正面與寬度。 */
  median: 21.5,
  medianWidth: 5,
  farParkingLine: 39.5,
  farCurb: 47,
  farWalk: 6,
} as const;

/** 人行道、步道。縫釘在世界座標的整數倍上，相鄰兩塊的縫才對得起來；不給間距 = 那個方向沒有縫。 */
export interface WalkPlan {
  readonly rect: RectFt;
  readonly jointX?: number;
  readonly jointZ?: number;
}

/** 無障礙坡道：坡底的前緣在 z、中心在 x，往北 6 ft 升到人行道的高度（1:12），兩側的斜翼 1:10。 */
export interface RampPlan extends PointFt {
  readonly half: number;
}
export const RAMP_RUN_FT = 6;
export const RAMP_FLARE_FT = 5;

/** 路緣內凹的圓角後面，水泥補滿到直角：直角的位置，與水泥在它的哪一側（1 = 東、南）。 */
export interface CornerFill extends PointFt {
  readonly radius: number;
  readonly sideX: 1 | -1;
  readonly sideZ: 1 | -1;
}

/** 貼在地上的一條漆。 */
export interface StripePlan {
  readonly line: LineFt;
  readonly width: number;
  readonly color: 'white' | 'blue' | 'yellow';
}

/** 地面字與圖案；headingDeg 是看的人車頭的方向。 */
export interface GroundMark extends PointFt {
  readonly kind: 'stop' | 'access' | 'noParking';
  readonly headingDeg: number;
}

/** 立牌；headingDeg 是牌面朝的方向。vanAccess：無障礙的廂型車格，通道要在乘客那一側。 */
export interface SignPost extends PointFt {
  readonly kind: 'stop' | 'access' | 'vanAccess';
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
}

export interface SiteLamp extends PointFt {
  /** 燈臂朝的方向。 */
  readonly headingDeg: number;
}

/** 佈景的車（可以開的範圍外面）。variant 決定車色。 */
export interface SiteCar extends PointFt {
  readonly headingDeg: number;
  readonly model: CarModelId;
  readonly variant: number;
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
}

/** 近處的建築與大件佈景（props/siteBuildings.ts）；(x, z) 是模型的原點。 */
export interface SiteBuilding extends PointFt {
  readonly id: SiteBuildingId;
}

/** 一關的基地。有先後的清單（車、樹、燈）最重要的排前面：低畫質只取前幾個。 */
export interface SitePlan {
  readonly street: StreetPlan;
  readonly curbs: readonly CurbRun[];
  /** 花圃的外框（從上面看逆時針一圈）：靠車道的轉角跟著路緣走，貼著人行道的是直角。 */
  readonly beds: readonly (readonly CurbPoint[])[];
  readonly walks: readonly WalkPlan[];
  readonly ramps: readonly RampPlan[];
  /** 坡道底的黃色警示磚。 */
  readonly warningTiles: readonly RectFt[];
  readonly cornerFills: readonly CornerFill[];
  /** 走道中間 3 ft 寬的水泥 V 溝，與它流進去的集水井。 */
  readonly gutters: readonly LineFt[];
  readonly inlets: readonly PointFt[];
  readonly stripes: readonly StripePlan[];
  readonly marks: readonly GroundMark[];
  readonly posts: readonly SignPost[];
  readonly monument: MonumentPlan | null;
  /** 立在人行道上的防撞柱。 */
  readonly bollards: readonly PointFt[];
  readonly trees: readonly SiteTree[];
  readonly lamps: readonly SiteLamp[];
  readonly cars: readonly SiteCar[];
  readonly hedges: readonly HedgePlan[];
  readonly buildings: readonly SiteBuilding[];
  /** 外圍的遠樹、遠處的樓、地被（免得柏油一路鋪到天邊）。 */
  readonly treeLines: readonly TreeLinePlan[];
  readonly backdrops: readonly BackdropPlan[];
  readonly groundCover: readonly RectFt[];
  /** 路緣後面整片高起來的地方：會擋住貼地光斑、也在地面上落影子。只給直線段，圓角的影子由陰影貼圖來。 */
  readonly raised: readonly RectFt[];
  /** 太陽的陰影貼圖要蓋到的範圍：整塊基地與建築，不只是車開得到的那一塊。 */
  readonly shadow: LevelBoundsFt;
  /** 過關鏡頭。 */
  readonly resultShot: ResultShot;
}
