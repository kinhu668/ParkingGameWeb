// 「正在玩／剛離開」的是哪一關，同一個鍵記在兩個地方，都不進存檔：
// sessionStorage（這個分頁）給關卡選擇標出那張卡，關掉分頁就沒了；localStorage（這台裝置）給標題畫面的「繼續」。

/** sessionStorage 與 localStorage 裡的鍵。 */
export const CURRENT_LEVEL_STORAGE_KEY = 'parkinggame.currentLevel';

/** 只用到讀與寫；測試可以注入同樣形狀的物件。 */
export type CurrentLevelStorage = Pick<Storage, 'getItem' | 'setItem'>;

/** 進關時記下關卡 id；沒有 storage 或寫入失敗就算了（關卡選擇不標示而已）。 */
export function storeCurrentLevel(storage: CurrentLevelStorage | undefined, levelId: string): void {
  try {
    storage?.setItem(CURRENT_LEVEL_STORAGE_KEY, levelId);
  } catch {
    // 存不了不影響遊戲。
  }
}

/** 最近進過的關卡 id；沒進過、沒有 storage 或讀取失敗 → undefined。 */
export function loadCurrentLevel(storage: CurrentLevelStorage | undefined): string | undefined {
  try {
    return storage?.getItem(CURRENT_LEVEL_STORAGE_KEY) ?? undefined;
  } catch {
    return undefined;
  }
}
