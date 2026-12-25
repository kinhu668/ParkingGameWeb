// 自動調整解析度（手機與平板）：畫面跑不順就少畫一點像素，順了再慢慢試著加回來。
// 只看每一幀花了多久，不碰 DOM 與 WebGL，全部可以純函式測試；套用在 framePipeline.ts 的 setResolutionScale。

/** 像素比的倍率，由清楚到省。 */
export const RESOLUTION_SCALES = [1, 0.85, 0.7, 0.55] as const;

export const ADAPTIVE_RESOLUTION_CONFIG = {
  /** 平均一幀超過這麼久就降一級（約 50 fps）。 */
  slowFrameS: 0.02,
  /** 每累積這麼久的幀判斷一次。 */
  windowS: 0.8,
  /** 一次判斷裡最慢的這個比例不算：編譯著色器、載入聲音的卡頓降解析度也沒用。 */
  ignoredSlowest: 0.1,
  /** 單獨一幀比這還久是分頁切走或整頁卡住：這一段重新量。連續好幾幀都這麼久就是真的慢。 */
  stallS: 0.25,
  /** 剛開始與剛換解析度之後先等這麼久再量。 */
  settleS: 0.5,
  /** 順了這麼久才試著升一級；升了又變慢，下一次就等兩倍久，撐住了就減半。 */
  retryS: 10,
  maxRetryS: 160,
  /**
   * 降到底還是慢，就回全解析度量一次：全解析度的一幀沒有比最低時多這個比例，慢的就不是像素
   * （例如省電模式鎖 30 fps），留在全解析度。
   */
  usefulRatio: 1.1,
  /** 上面那個比較的結論用多久，過了再重新判斷；每次加倍。 */
  verdictS: 60,
  maxVerdictS: 480,
} as const;

const CONFIG = ADAPTIVE_RESOLUTION_CONFIG;

/** 記在 sessionStorage：進關是換頁，同一個分頁的下一關從上一關調到的倍率開始，不必每一關重降一次。 */
const STORAGE_KEY = 'parkinggame.resolutionScale';
type ScaleStorage = Pick<Storage, 'getItem' | 'setItem'>;

/** 上一關調到的倍率；沒有、讀不到就是 1。 */
export function loadResolutionScale(storage: ScaleStorage | undefined): number {
  try {
    return Number(storage?.getItem(STORAGE_KEY) ?? 1);
  } catch {
    return 1;
  }
}

export function storeResolutionScale(storage: ScaleStorage | undefined, scale: number): void {
  try {
    storage?.setItem(STORAGE_KEY, String(scale));
  } catch {
    // 存不了就每一關重新調，不影響遊戲。
  }
}

export interface AdaptiveResolution {
  /** 每個畫面幀呼叫一次：距離上一幀多久（秒）。回傳這一幀要用的倍率。 */
  frame(frameSeconds: number): number;
}

/** 去掉最慢的一成之後的平均。 */
function typicalFrameS(frames: readonly number[]): number {
  const sorted = [...frames].sort((a, b) => a - b);
  const kept = sorted.slice(0, Math.max(Math.ceil(sorted.length * (1 - CONFIG.ignoredSlowest)), 1));
  return kept.reduce((sum, value) => sum + value, 0) / kept.length;
}

/**
 * @param startScale 從哪一個倍率開始（上一關調到的）；不認得就從全解析度開始
 */
export function createAdaptiveResolution(startScale = 1): AdaptiveResolution {
  const lowest = RESOLUTION_SCALES.length - 1;
  let step = Math.max(RESOLUTION_SCALES.findIndex((scale) => scale === startScale), 0);
  let settleS: number = CONFIG.settleS;
  let frames: number[] = [];
  let measuredS = 0;
  let stalled = false;
  /** 這個解析度已經連續順了多久。 */
  let smoothS = 0;
  let retryS: number = CONFIG.retryS;
  /** 剛從下一級升上來，還沒確認撐得住。 */
  let trying = false;
  /** 正在回全解析度比較：最低解析度時一幀多久。 */
  let lowestFrameS: number | undefined;
  /** 比較的結論還有效多久；這段時間留在原地。 */
  let holdS = 0;
  let verdictS: number = CONFIG.verdictS;

  const moveTo = (next: number): void => {
    step = next;
    smoothS = 0;
    settleS = CONFIG.settleS;
  };

  const judge = (typicalS: number): void => {
    if (lowestFrameS !== undefined) {
      // 像素少了有用就回最低，沒用就留在全解析度。
      if (typicalS > lowestFrameS * CONFIG.usefulRatio) {
        moveTo(lowest);
      }
      lowestFrameS = undefined;
      holdS = verdictS;
      verdictS = Math.min(verdictS * 2, CONFIG.maxVerdictS);
      return;
    }
    if (typicalS <= CONFIG.slowFrameS) {
      holdS = 0;
      smoothS += measuredS;
      if (trying && smoothS >= CONFIG.retryS) {
        trying = false;
        retryS = Math.max(retryS / 2, CONFIG.retryS);
      }
      if (step > 0 && smoothS >= retryS) {
        trying = true;
        moveTo(step - 1);
      }
      return;
    }
    smoothS = 0;
    if (holdS > 0) {
      holdS -= measuredS;
      return;
    }
    if (trying) {
      retryS = Math.min(retryS * 2, CONFIG.maxRetryS);
      trying = false;
    }
    if (step < lowest) {
      moveTo(step + 1);
    } else {
      lowestFrameS = typicalS;
      moveTo(0);
    }
  };

  return {
    frame(frameSeconds) {
      const isolated = frameSeconds > CONFIG.stallS && !stalled;
      stalled = frameSeconds > CONFIG.stallS;
      if (isolated) {
        frames = [];
        measuredS = 0;
      } else if (settleS > 0) {
        settleS -= frameSeconds;
      } else {
        frames.push(frameSeconds);
        measuredS += frameSeconds;
        if (measuredS >= CONFIG.windowS) {
          judge(typicalFrameS(frames));
          frames = [];
          measuredS = 0;
        }
      }
      return RESOLUTION_SCALES[step] ?? 1;
    },
  };
}
