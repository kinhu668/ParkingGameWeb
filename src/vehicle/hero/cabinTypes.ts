// 車艙：車身給的形狀（CabinShape）、每台車的樣子（CabinStyle）、各部分共用的位置（Bay）。
import type { Point3 } from '../facetBuilder';
import type { Look } from './partMesh';

export interface CabinShape {
  /** 車身中線上的三個點：前擋下緣、前擋上緣（車頂前緣）、後擋上緣；都是窗框朝車內那一側的邊。 */
  readonly cowl: { readonly zM: number; readonly yM: number };
  readonly header: { readonly zM: number; readonly yM: number };
  readonly rear: { readonly zM: number; readonly yM: number };
  /** 窗台高度（車門內側上緣）、地板高度 */
  readonly sillYM: number;
  readonly floorYM: number;
  /** 車門內側離中線多遠：外皮往裡 5 公分。內裝都在它裡面，只有窗框底下的兩條伸出去（UNDER_FRAME_M）。 */
  readonly halfWidthM: (yM: number, zM: number) => number;
}

/** 沒有後座，座椅後面就是隔板。 */
export const isTwoSeater = ({ open, coupe = false }: CabinStyle): boolean => open || coupe;

/** 中控台由上往下的一格：種類與高度。 */
export type StackItem = readonly [
  kind: 'vents' | 'display' | 'radio' | 'sliders' | 'knobs' | 'hazard' | 'buttons' | 'cover' | 'tray',
  heightM: number,
];

/** 一個圓錶：在錶板上的位置、半徑、指針停在哪（0–1）、大刻度幾格、每格的數字差多少（0 = 不寫）、紅區從哪裡開始（0–1，1 = 沒有）。 */
export interface Dial {
  readonly at: readonly [x: number, y: number];
  readonly radius: number;
  readonly needle: number;
  readonly marks: number;
  readonly step: number;
  readonly red: number;
}

export interface CabinStyle {
  /** 敞篷的兩人座：沒有車頂、沒有後座，座椅後面是隔板。 */
  readonly open: boolean;
  /** 有車頂的兩人座：沒有後座，座椅後面是隔板；再後面的行李廂由車身那邊做。 */
  readonly coupe?: boolean;
  /** 儀表板。位置都從駕駛的眼睛量：ahead 是前方多遠、drop 是下方多低。 */
  readonly dash: {
    readonly ahead: number;
    readonly drop: number;
    /** 上緣的圓角、正面多高、下緣往前收多少、兩端往後包多少。 */
    readonly round: number;
    readonly height: number;
    readonly tuck: number;
    readonly wrap: number;
    readonly pad: Look;
    readonly lower: Look;
    readonly accent: Look;
    /** 兩側的出風口。 */
    readonly sideVent: 'round' | 'square';
    /** 副駕駛座前面有安全氣囊的蓋子（沒有的是一道置物槽）。 */
    readonly airbag: boolean;
    /** 副駕駛座前面是一整條光滑的圓筒（沒有手套箱和置物槽），中間一道高起來的脊由前擋接到中控台，兩邊各一個橢圓的喇叭。 */
    readonly roll?: boolean;
    /** 兩端比中間低多少：前面的腰線比儀表板低的車，兩端往下彎才碰得到車門。 */
    readonly droop?: number;
  };
  /** 儀表罩：罩緣在眼睛前方多遠、頂端多低；半寬、多方（超橢圓的次方）、往前擋延伸多長、上緣比下緣多伸出來多少。 */
  readonly hood: {
    readonly ahead: number;
    readonly drop: number;
    readonly halfWidth: number;
    readonly power: number;
    readonly length: number;
    readonly overhang: number;
    /** 沒有共用的罩子：每個圓錶自己一個這種表面的圓筒，立在儀表板前面。 */
    readonly pods?: Look;
  };
  readonly gauges: {
    readonly dials: readonly Dial[];
    /** 琥珀色的弧形數位轉速表（沒有指針）。 */
    readonly bars: boolean;
    readonly face: Look;
    readonly ink: Look;
    readonly needle: Look;
    readonly ring: Look;
    /** 白天、夜裡開燈時自己發多少光。 */
    readonly glow: readonly [day: number, night: number];
  };
  /** 中控台：半寬、比儀表板凸出多少、底部比頂部靠後多少、面板的表面、由上往下的內容。 */
  readonly stack: {
    readonly halfWidth: number;
    readonly raise: number;
    readonly lean: number;
    readonly panel: Look;
    readonly items: readonly StackItem[];
  };
  /**
   * 方向盤：半徑、握把的粗細；輪輻朝哪裡（度，0 = 右、逆時針）、半寬、有沒有減重孔；
   * 中央蓋的半寬半高與多方、往輪輻伸出去多長；握把、輪輻、握把上的車線。
   */
  readonly wheel: {
    readonly radius: number;
    readonly grip: number;
    readonly spokes: readonly number[];
    readonly spokeHalf: number;
    readonly holes: boolean;
    readonly pad: readonly [halfWidth: number, halfHeight: number, power: number];
    readonly arm: number;
    readonly rim: Look;
    readonly spoke: Look;
    readonly seam: Look;
  };
  readonly seats: {
    /** sport：頭枕是分開的；bucket：頭枕連著椅背；harness：再加肩上兩個安全帶孔；highback：又直又窄的一整片，圓頂。 */
    readonly kind: 'sport' | 'bucket' | 'harness' | 'highback';
    readonly center: Look;
    readonly side: Look;
    readonly shell: Look;
  };
  readonly trim: {
    readonly doors: 2 | 4;
    /** 前門後緣的 Z（照片量的）：安全帶掛在它後面的柱子上。 */
    readonly doorEndM: number;
    readonly door: Look;
    /** 門板中間那一塊。 */
    readonly insert: Look;
    readonly carpet: Look;
    /** 腳踏墊；不給 = 和地毯一樣。 */
    readonly mat?: Look;
    /** 遮陽板；不給 = 淺灰色，和淺色的頂篷一樣。 */
    readonly visor?: Look;
    /** 中央通道的高度（離地板）。 */
    readonly tunnel: number;
    /** 排檔桿：桿露出多長、頭的半徑、頭與防塵套。 */
    readonly lever: { readonly length: number; readonly radius: number; readonly knob: Look; readonly boot: Look };
  };
}

/**
 * 門頂與前擋底下的溝比 Bay.shape 的內側面（外皮往裡 6 公分）多伸出去多少：伸到外皮往裡 1.7 公分，
 * 插進窗框和窗柱飾板（外皮往裡 2 公分）的後面，才不會漏光。
 */
export const UNDER_FRAME_M = 0.043;

/** 各部分共用的東西。 */
export interface Bay {
  readonly eye: Point3;
  readonly shape: CabinShape;
  readonly style: CabinStyle;
  /** 要不要細節。 */
  readonly high: boolean;
  /** 後座椅背底部的 Z；敞篷車是座椅後面的隔板。 */
  readonly rearZ: number;
  /** 後輪拱在車裡凸出來的一塊（兩門車連著後座旁邊的扶手台）：前緣、頂端的高度、內側離中線多遠。 */
  readonly arch: { readonly zM: number; readonly yM: number; readonly halfM: number };
}
