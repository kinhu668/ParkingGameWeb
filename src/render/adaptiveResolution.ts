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
  /** 比這還久的一幀是分頁切走或整頁卡住：這一段重新量。 */
  stallS: 0.25,
  /** 剛開始與剛換解析度之後先等這麼久再量。 */
  settleS: 0.5,
  /** 順了這麼久才試著升一級；升了又變慢，下一次就等兩倍久。 */
  retryS: 10,
  maxRetryS: 160,
  /** 降到底了，一幀的時間還有全解析度時的這個比例以上：慢的不是像素（例如省電模式鎖 30 fps），恢復全解析度、不再調。 */
  uselessRatio: 0.9,
} as const;

const CONFIG = ADAPTIVE_RESOLUTION_CONFIG;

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

export function createAdaptiveResolution(): AdaptiveResolution {
  let step = 0;
  let locked = false;
  let settleS: number = CONFIG.settleS;
  let frames: number[] = [];
  let measuredS = 0;
  /** 這個解析度已經順了多久。 */
  let smoothS = 0;
  let retryS: number = CONFIG.retryS;
  /** 剛從下一級升上來，還沒確認撐得住。 */
  let trying = false;
  /** 從全解析度一路降下來、中間沒順過：全解析度時一幀多久。順過就是 undefined（像素少了確實有用）。 */
  let fullFrameS: number | undefined;

  const moveTo = (next: number): void => {
    step = next;
    smoothS = 0;
    settleS = CONFIG.settleS;
  };

  const judge = (typicalS: number): void => {
    if (typicalS <= CONFIG.slowFrameS) {
      smoothS += measuredS;
      fullFrameS = undefined;
      if (smoothS >= CONFIG.retryS) {
        trying = false;
      }
      if (step > 0 && smoothS >= retryS) {
        trying = true;
        moveTo(step - 1);
      }
      return;
    }
    if (step === 0) {
      fullFrameS = typicalS;
    }
    if (trying) {
      retryS = Math.min(retryS * 2, CONFIG.maxRetryS);
      trying = false;
    }
    if (step < RESOLUTION_SCALES.length - 1) {
      moveTo(step + 1);
    } else if (fullFrameS !== undefined && typicalS > fullFrameS * CONFIG.uselessRatio) {
      locked = true;
      step = 0;
    }
  };

  return {
    frame(frameSeconds) {
      if (!locked) {
        if (frameSeconds > CONFIG.stallS) {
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
      }
      return RESOLUTION_SCALES[step] ?? 1;
    },
  };
}
