# 批次 C1：選關畫面的世界分頁與世界解鎖

基準：`e508825`。核准的設計是 `~/parking-dev/briefs/web-b1-c/plan.md` 第 3.3 節，加上使用者核准的第 4 世界（2026-11-27）。
這一批沒有新關卡內容；第 4 世界的 8 關（`w4_l01`–`w4_l08`）由下一批 X1 放進 `src/levels/`。

## 設計

**四個世界分頁（依序）**

| 世界 | zh-TW | en | 現在的關卡 |
| --- | --- | --- | --- |
| 1 | 停車場入門 | Parking Lot Basics | 10 關（不變） |
| 2 | 路邊停車 | Street Parking | 沒有，10 格「即將推出」 |
| 3 | 立體停車場 | The Garage | 沒有，10 格「即將推出」 |
| 4 | 窄位脫困 | Tight Squeeze | 沒有（X1 補 8 關），10 格「即將推出」 |

- 選關畫面標題下方一排分頁（`role="tablist"`，每個分頁是 `role="tab"` 的按鈕，下面的卡片區是 `role="tabpanel"`）。
  分頁上有「第 N 世界／World N」與世界名稱；還沒解鎖的分頁多一個鎖頭。
- 一次只把選到的那個世界的 10 張卡放進 DOM（切分頁時換掉卡片區的內容），所以既有的第 1 世界 e2e 不必改。
- 還沒解鎖的分頁一樣可以打開：卡片區上方顯示「再拿 {stars} 顆星解鎖／Earn {stars} more stars to unlock」，
  裡面做好的關都鎖著（只有鎖頭，不顯示「前一關拿到 1 顆星後解鎖」那句：那不是它鎖著的原因）。
- 還沒有任何關卡的世界：分頁照樣顯示，10 格都是「即將推出」。

**解鎖規則**（`src/level/progress.ts`，一個可調的設定物件）

- `WORLD_UNLOCK_TOTAL_STARS = { 2: 12, 3: 18, 4: 10 }`：編號比它小的世界累計拿到這麼多星，這個世界就解鎖。
  沒列的世界（第 1 世界、原型關的世界 0）一開始就開著。星數只算目錄裡有的關。
- **第 4 世界的門檻是 10（監督者的決定）**：大約是第 1 世界每關 1 星全過。它比第 2、3 世界低，
  因為第 2、3 世界還沒有關卡，第 4 世界是玩家接下來會玩到的內容。
- 世界內的規則不變：前一關至少 1 星解鎖下一關。一關要可以點，它的世界也要解鎖。
- `?unlock=all` 照舊全開（世界與關卡），只影響畫面，不寫存檔。
- 存檔格式不動：`SAVE_VERSION` 仍是 1，「已解鎖」仍然不存，一律由各關星數推導。舊存檔照原樣讀進來。

**進場顯示哪個分頁**：有效的 `?world=N`（1–4）＞剛離開的那一關所在的世界（sessionStorage 的「目前的關卡」）＞第 1 世界。

- 切分頁時用 `history.replaceState` 把網址的 `world` 換成選到的世界：重新整理會留在同一頁，
  而且進關再回來時 `?world=` 與「剛離開的那一關的世界」不會互相打架。
- `navigationSearch` 換關／回選單時保留 `world`（與其他參數一樣）。
- 「目前」徽章在每個世界都有效：卡片的 `current` 只看關卡 id。

**鍵盤與觸控**

- 分頁列是標準的 ARIA tabs：Tab 鍵走到選到的那個分頁（其他分頁 `tabindex="-1"`），
  ←／→ 切到前一個／下一個世界（到頭會繞回去），Home／End 跳到第一個／最後一個；再按 Tab 進卡片區。
- 滑鼠點或手指點分頁就切換。
- 每個分頁給螢幕報讀的名稱就是它自己的文字：「第 2 世界 路邊停車 再拿 12 顆星解鎖」（兩種語言都有）。
  鎖頭圖示是 `aria-hidden`；「再拿 N 顆星解鎖」那一句在分頁上只給報讀（畫面上看得到的那一行在卡片上方）。
- 分頁列不攔組合鍵（Alt／Ctrl／⌘ 加方向鍵是瀏覽器自己的上一頁／下一頁）；方向鍵按住不放只切一次。
- 選到的世界沒有可以點的卡時（還鎖著、或還沒有關卡），卡片區自己是 Tab 的停駐點，鍵盤與螢幕報讀才到得了「再拿 N 顆星解鎖」。

**版面**

- 寬螢幕：四個分頁排一列。直式手機（寬 ≤ 600 px）：2 × 2。分頁列在標題下面，語言按鈕在右上角標題那一列，不會互擠；
  「目前」徽章在卡片裡面。

## 檔案

- 改：`src/level/progress.ts`（`WORLD_UNLOCK_TOTAL_STARS`、`worldStars`、`starsToUnlockWorld`、`isWorldUnlocked`；`isUnlocked` 多看世界）、
  `src/level/levelCatalog.ts`（`WORLDS`、`entryWorld`）、`src/core/urlParams.ts`（`parseWorldParam`、`worldSearch`）、
  `src/ui/levelSelect.ts`（分頁）、`src/main.ts`、`src/ui/style.css`、`src/locale/zh-TW.json`、`src/locale/en.json`。
- 翻譯鍵：新增 `select.worlds`（分頁列的名稱）、`select.worldNumber`（第 {number} 世界／World {number}）、
  `select.world1`–`select.world4`、`select.worldLocked`（再拿 {stars} 顆星解鎖／Earn {stars} more stars to unlock）、
  `select.worldLockedOne`（只差 1 顆時的那一句：英文要用單數）；拿掉 `select.world`。
- 測試：`tests/progress.test.ts`、`tests/urlParams.test.ts`、`tests/levelCatalog.test.ts`、`tests/levelSelect.test.ts`、
  `tests/locale.test.ts`、新的 `tests/worldUnlock.test.ts`（用假目錄測跨世界的累計）、新的 `e2e/worlds.spec.ts`。

## 步驟

1. 這份計畫檔。
2. 解鎖規則、`?world=`、目錄的純函式與單元測試；翻譯鍵。
3. 分頁介面、`main.ts` 接線、樣式（含直式與橫式手機）。
4. `e2e/worlds.spec.ts` 與截圖（桌機 zh-TW 1280×720、直式手機 en 412×892）。
5. `stage-reviewer` 審查 `e508825..HEAD`，修掉找到的問題。
6. 最後的 HEAD：typecheck、vitest、build、e2e（worlds、levelFlow、level、levels）。

## 驗收

- 四個分頁可切換（點、鍵盤）；第 2、3、4 世界照門檻上鎖並顯示還差幾顆星；10 顆星時第 4 世界解鎖。
- `?world=N` 開在那一頁；從某一關回來開在那一關的世界，那張卡有「目前」徽章。
- 第 1 世界的行為、存檔、路線、既有測試完全不變。`package.json` 的相依不變。

## 做完的狀態（2026-11-27）

- 步驟 1–5 都做了：四個分頁、解鎖規則、`?world=`、兩種語言、鍵盤與觸控、直式與橫式手機的版面、單元測試與 `e2e/worlds.spec.ts`（7 個測試）。
- `entryWorld(requestedWorld, currentWorld)` 收的是「剛離開的那一關所在的世界」（`main.ts` 用 `levelById` 查），
  所以不必等第 2–4 世界有關卡，單元測試就蓋得到那一條。
- 審查（`stage-reviewer`）沒有擋住交付的問題；找到的都修了：分頁列攔了組合鍵、按住方向鍵會連續改網址、
  沒有可點的卡時卡片區 Tab 不到、`isWorldUnlocked` 的 `unlockAll` 只有測試在用、兩個測不出東西的測試、
  e2e 的網址檢查改成輪詢、這份文件與程式不一致的幾處。
  留著沒改的：分頁上的 `data-locked` 只有 e2e 在讀（與卡片上的 `data-stars` 同一種給測試看的屬性）；
  `tests/worldUnlock.test.ts` 用 `vi.mock` 換掉關卡目錄（見下面給 X1 的備註）；Shift＋←／→ 仍會切分頁（沒有別的用途，無害）。
- 截圖：`e2e/output/worlds-desktop-zh.png`（桌機 zh-TW，第 1 世界、有「目前」標籤）、`worlds-phone-locked-en.png`（直式手機 en，鎖著的第 2 世界）、
  `worlds-phone-world1-{en,zh-TW}.png`、`worlds-landscape-locked-{en,zh-TW}.png`；交付用的 JPG 是同名的 `.jpg`（由 e2e 用 `type: 'jpeg'` 存，品質 92）。
- 怎麼試：首頁就是選關畫面；`/?world=2` 開在第 2 個分頁、`/?unlock=all` 全開；鍵盤 Tab 到分頁列後 ←／→／Home／End。

## 給 X1 的備註

- 關卡 JSON 的 `"world": 4`、id `w4_l01`–`w4_l08` 現在就能載入（`levelSchema` 的世界範圍是 0–5、id 樣式不限世界），
  放進 `src/levels/` 就會出現在第 4 個分頁；關卡名稱的翻譯鍵照 `level.w4_l01.name` 的寫法加進兩份語系檔。
- 新關卡沒有「N 秒內」挑戰時間與官方路線也能載入；要有的話分別加在 `src/level/challenges.ts` 與 `src/level/levelRoutes.ts`。
- 還沒有 e2e 的兩件事（這一批沒有第 1 世界以外的關卡，測不到），第 4 世界有關卡後補進 `e2e/worlds.spec.ts`：
  (1) 從 `/?level=w4_l01` 回選單會開在第 4 個分頁、那張卡有「目前」標籤；
  (2) 世界還鎖著時，裡面做好的關只有鎖頭、沒有「前一關拿到 1 顆星後解鎖」那一句，世界解鎖後第 1 關可以點。
  `e2e/worlds.spec.ts` 現在斷言第 4 世界 10 格都是「即將推出」，放進關卡後那幾行要跟著改。
- `tests/worldUnlock.test.ts` 用 `vi.mock` 換掉關卡目錄的兩個函式（`levelById`、`worldLevels`）；`progress.ts` 之後多 import 目錄的別的東西時，那個 mock 要跟著補。

## Spec proposals

只列提案，沒有改任何規格檔。

1. 規格第 6 節的世界清單加上第 4 世界「窄位脫困／Tight Squeeze」（8 關窄位關卡，id `w4_l01`–`w4_l08`），
   並註明原本規劃給第 4 世界的大型車內容往後順延或改號。
2. 規格的解鎖規則補上世界解鎖：「之前所有世界累計的星數」達到 `{ 2: 12, 3: 18, 4: 10 }`；世界內仍是前一關 1 星。
3. 規格的網址參數表加上 `?world=N`（選關畫面開在第 N 個世界）。
4. 規格第 11 節（存檔）列了「已解鎖世界」：實作不存這一項，世界與關卡的解鎖一律由各關星數推導
   （存檔格式不必升版，舊存檔照原樣可用）。建議把那一句改成「每關最佳星數與時間、設定」，解鎖規則寫在第 6 節。
