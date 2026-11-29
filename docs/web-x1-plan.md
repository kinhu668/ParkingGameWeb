# 批次 X1：第 4 世界「窄位脫困／Tight Squeeze」八關

基準（BASE）：`59286cf`（C1 已部署）。核准的計畫是 `~/parking-dev/briefs/web-x-levels/plan.md`（使用者 2026-11-27 15:57 PT 核准）。
參考畫面在 `/workspace/parking-refs/flypig/`，只當設計參考，不進 repo、不進遊戲。進度檔：`~/parking-dev/logs/web-x1-progress.md`。

## 使用者的決定（不再討論）

- 八關（T1–T8）依序放進第 4 世界：`w4_l01`–`w4_l08`。
- 新的過關條件 `exit`（開出去）；T4 消防通道是唯一的停進去關。
- 新挑戰 `few_moves`（幾把內完成）；`SAVE_VERSION` 仍是 1，舊存檔照原樣讀。
- 路邊平行格可以當起點（T5 的 `start.parked`）。
- 新的停放車款 `suv`、`minivan` 由 `procedural-modeler` 做；欄杆、消防通道、COMPACT、EXIT 是程序化佈景。
- 招牌只用通用字（EXIT、FIRE LANE、NO PARKING、COMPACT）與虛構地名（Pinecrest Commons、Larkspur Court）。
- 開場時五種鏡頭都要同時看得到玩家的車與目標車位（exit 關是出口線與箭頭）。
- 第 1 世界的路線、測試、存檔不變。會動的角色不在這一批。npm 套件 0、外部素材 0。

## 設計

### 1. `exit` 目標（開出去）

- 關卡 JSON 多一個選填欄位 `goal`：`"park"`（預設，行為與現在完全相同）或 `"exit"`。
- `exit` 關的 `target` 是**出口帶**：`pos` 是帶子的中心，`heading` 是開出去的方向，`size` 是 [橫向寬, 沿 heading 的深度]。
  **出口線**是帶子靠車那一邊的邊（車先碰到的那一邊）。
- 過關：某一步車身四個角全部在出口線上或已經過線（沿 `heading` 的座標 ≥ 線），而且車身中心的橫向在帶子的寬度以內（貼著出口邊緣開出去、一個角壓在帶子外面也算；審查後從「四個角都在寬度以內」改的：有三關的出口帶比線上的通道窄一點，貼邊開出去會不算過關）。
  不用停、不看角度、沒有 1 秒的判定；成立的那一步就結算，車停住。關卡要把帶子兩側用牆或邊界封住，繞不過去。
- `exit` 關不能寫 `parking`、`head_in_heading`、`angle_tolerance`（沒有車位可停）；寫了是格式錯誤。
- 一局的階段沿用 `parked`（= 過關）；`SessionLayout.goal` 告訴判定用哪一種。
- 計分（`scoring.ts`）：1 星 = 過關；2 星 = 成績時間 ≤ `target_time`；3 星 = 2 星的條件加上 0 碰撞。沒有角度那一條：
  成績裡的角度誤差是 `null`。停進去的關完全不變。
- HUD：exit 關不顯示角度那一格，改顯示「開出去／Drive out」與出口方向的箭頭（沿用車位方向指標）；
  「車位在後方」的提示換成「出口在後方」。結算畫面不顯示角度。
- 挑戰：exit 關只有 `time`、`no_collisions`，以及有 `max_moves` 時的 `few_moves`。
  沒有 `centered`、`head_in`、`back_in`（沒有車位），也不給 `clean_exit`（與零碰撞重複）。
- 地面：出口帶畫白色的出口線、`EXIT` 字與箭頭（取代目標車位的發光框，沿用它的顏色提示）；帶子旁立一面 `EXIT` 牌。

### 2. `few_moves` 挑戰（幾把內完成）

- 關卡 JSON 多一個選填欄位 `max_moves`（正整數）。有這個欄位的關才有 `few_moves`；第 1 世界沒有，所以不變。
- 「一把」= 車往同一個方向（前進或倒車）連續開的一段。計法（`session.ts`，每個物理步）：
  車實際位移的方向與「目前這一把」相反時，把位移累加起來；累加滿 `MOVE_MIN_TRAVEL_FT`（1 ft）就算新的一把、方向換過來、累加歸零。
  第一把也一樣（車從靜止開始，往任一方向累計滿 1 ft 才算第 1 把）。累加值在算進新的一把之前不歸零：
  用很多次不到 1 ft 的小抖動原地轉向，抖動會被加總起來算成一把，不能白拿。撞到東西的那一步車退回原位，位移是 0；
  之後被彈回去滑行的距離照算（撞一下通常彈不到 1 ft，連撞幾次就會多出一把）。
- 過關時把數 ≤ `max_moves` 就拿到 `few_moves`。結算多一行「5 把／目標 4 把」（en：`5 moves / target 4`），不論有沒有拿到都顯示。
- 存檔：`CHALLENGE_IDS` 尾端加 `few_moves`。紀錄裡的 `challenges` 本來就是字串清單，舊存檔沒有這一項 = 還沒拿到；格式與版本不變。
- `max_moves` = 官方路線的把數（個別關卡在下表註明加 1 的才加）。

### 3. 路邊平行格當起點

- `rows[].angle` 現在至少 30°。新增：`angle` 剛好是 `0` 或 `180` = **平行格**，格子沿車排方向頭尾相接，
  間距 = 格子的長（不是寬 ÷ sin）；格子的方向 = 車排方向（180 是反向）。其他小於 30° 的夾角仍然不合格。
- 平行格與一般格一樣：有車的格子展開成 `parked_car`、空格可以當 `start.parked` 的起點（`startStall` = 那一格，「安全出車」照舊；exit 關不給這一項）。
- 標線：平行格畫靠車道那一側的 L 形角標與格線（沿用現有的格線畫法）。

### 4. 停放車款 `suv`、`minivan`（procedural-modeler）

- `CAR_MODEL_IDS` 加 `suv`、`minivan`；隨機配車（`carModelMix`）只抽原本的五款（`MIXED_CAR_MODEL_IDS`），第 1 世界每一關的車款不變。
- 關卡用 `{ "type": "parked_car", "model": "suv", ... }` 指定車款；有 `model` 的車不佔隨機配車的名額。`rows` 展開的車仍然隨機。
- 外框（英尺，含後視鏡）：`suv` 17 × 6.8 × 6.2（軸距 9.8）、`minivan` 16.5 × 6.5 × 5.7（軸距 9.9）。碰撞盒 = 外框。
- 模型：`src/vehicle/carSuv.ts`、`src/vehicle/carMinivan.ts`，與現有四款同樣的做法（`carModelKit`、low／high 細節、InstancedMesh、車牌、車燈）。
  `suv` 是方正的全尺寸大休旅（黑／深色）；`minivan` 是有滑門軌道與門縫的 MPV。通用徽飾，沒有真實品牌。
- 警報燈、遮擋半透明、被撞晃動沿用停放車的機制（依車款建表的地方都要有這兩款）。
- 對照圖：`art/renders/suv-compare.png`、`art/renders/minivan-compare.png`（與 `art/reference/` 並排）。

### 5. 佈景（程序化）

- `railing`（障礙物類型）：金屬行人欄杆，立柱＋上下橫桿＋直桿；`size` = [長, 厚]（預設 8 × 0.5 ft），碰撞盒就是這個矩形。
- 關卡 JSON 多一個選填欄位 `markings`：不會撞到的地面標示，每項 `{ type, pos, heading, size? }`。
  - `fire_lane`：`size` = [寬, 長] 的紅色斜線區，靠牆那一邊（heading 的左手邊）是紅色路緣漆，地上寫 `FIRE LANE`、`NO PARKING`。
  - `compact`：車位口的 `COMPACT` 地面字（T4 的目標格、T6 的起點格）。
- 牌子：`FIRE LANE / NO PARKING`（跟著 `fire_lane` 標示立在牆邊）與 `EXIT`（exit 關的出口帶旁）。字串登記在 `ENVIRONMENT_SIGNS`。
- 環境名稱（招牌）沿用各環境現有的虛構名稱；新字只有上面四個通用詞。

### 6. 開場鏡頭

- 沿用 `tests/openingCamera.test.ts`／`tests/targetVisibility.test.ts` 的檢查，把第 4 世界八關加進去：
  每種鏡頭（預設、追車近、追車遠、車頭、俯視）開場都要看得到玩家的車，以及目標車位（T4）或出口線中點與箭頭（exit 關）。
- 窄位關的出口都排在離起點 60 ft 以內、而且在開場鏡頭的視野裡；做不到的關才用下面的規格提案 4（單關預設鏡頭）。

## 關卡表（實際數字，與 tests/world4Levels.test.ts 的 PLAN 一致）

| id | 名稱（zh-TW／en） | 參考 | 目標 | 環境、天氣 | 佈局重點 | max_moves | target_time／time_limit（秒） | 碰撞上限 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| w4_l01 | 退一點就好／Just a Little Back | P1 | exit | open_lot、clear | 車頭朝內停在一排中間；24 ft 走道上一台違停的大休旅橫在車後 15.6 ft；出口在走道西端 | 4 | 45／120 | 5 |
| w4_l02 | 窄道出庫／Narrow Aisle Exit | P4 | exit | warehouse_club、wet | 垂直車位、16 ft 走道，對面整排停滿，正對面那台車尾凸出 | 3 | 50／130 | 5 |
| w4_l03 | 左右平移／Side Step | P2 | exit | city_street、clear | 路邊垂直車位（車頭朝內）；兩台大車斜斜併排違停，車位後面只剩 12 ft；出口在西端 | 4 | 70／160 | 6 |
| w4_l04 | 消防通道／Fire Lane | P5 | park | warehouse_club、clear | 牆邊消防通道（紅線、斜線、牌子），對面 MPV 停進消防通道；目標是盡頭 8 × 16 ft 的 COMPACT 格，鄰格大休旅 | 4 | 60／150 | 5 |
| w4_l05 | 被併排堵住／Boxed In at the Curb | P3 | exit | city_street、dusk | 起點在路邊平行格，前後各一台車，左前方併排一台 `delivery_van`（車尾在前葉子板旁）；出口在東端 | 4 | 50／130 | 5 |
| w4_l06 | 夾在兩台大車中間／Between Two SUVs | P6 | exit | open_lot、night | 起點在 COMPACT 格，兩邊 `suv`，對面 `minivan` 車頭凸出 | 4 | 60／150 | 6 |
| w4_l07 | 髮夾彎／Hairpin | P7 | exit | narrow_alley、rain | 兩條 12 ft 窄道中間一道分隔護欄、四周欄杆；繞過護欄盡頭 17 ft 深的口袋調頭 180°（14 ft 要 9 把、18 ft 只要 3 把）；左道在起點後面封住；口袋與出口道各一個 EXIT 箭頭 | 5 | 75／170 | 6 |
| w4_l08 | 歪停鄰居／Crooked Neighbor | P1 | exit | warehouse_club、storm（雨夜） | 同 w4_l01（走道上一台大休旅），右邊鄰格的 MPV 倒車入庫歪 8°、車頭在格口壓線 0.5 ft（x=-8.4；-8.0 要 6 把）；w4_l01 的路線最後一把倒車會掃到它 | 4 | 60／150 | 6 |

- 「N 秒內」的 N = round(0.7 × target_time)，官方路線（零碰撞、把數 ≤ max_moves）要在 N 以內。
- 每關一個「一把出不去」的掃描測試（`tests/levelCatalog.test.ts`，比照 l07 的 anti-skip）：
  直線倒車、直線前進、左右各一個打到底的弧線（前進與倒車、幾個方向盤值），每一種都要撞到東西或沒有過線／沒有停妥。

## 檔案

- 判定與資料：`src/level/levelSchema.ts`（`goal`、`max_moves`、平行格、`model`、`markings`）、`src/level/parkingJudge.ts`（`exitCrossed`）、
  `src/level/scoring.ts`、`src/level/session.ts`（`goal`、把數）、`src/level/challenges.ts`（`few_moves`、exit 關的清單、八關的 N）、
  `src/level/obstacleTypes.ts`（`railing`）、`src/level/environmentSigns.ts`、`src/vehicle/carModels.ts`。
- 畫面：`src/ui/hud.ts`、`src/ui/results.ts`、`src/locale/*.json`、`src/props/spotMarkings.ts`／`spotGlow.ts`（出口帶）、
  新的 `src/props/railing.ts`、`src/props/groundMarkings.ts`（消防通道、COMPACT、EXIT）、`src/props/obstacleMeshes.ts`、`src/props/parkedCars.ts`、
  `src/vehicle/carSuv.ts`、`src/vehicle/carMinivan.ts`、`src/vehicle/carModelParts.ts`、`src/render/renderConfig.ts`（車漆）。
- 關卡：`src/levels/w4_l01.json`–`w4_l08.json`、`src/levels/routes/w4_l01.json`–`w4_l08.json`。
- 測試：`tests/parkingJudge.test.ts`、`scoring`、`session`、`challenges`、`levelSchema`、`hud`、`results`、`save`、`locale`、
  `levelCatalog`（每關的掃描測試）、`levelSolvable`、`openingCamera`／`targetVisibility`、`carModels`／`parkedCarMix`、`obstacleMeshes`；
  e2e：新的 `e2e/tightSqueeze.spec.ts`（exit 過關、結算的把數、截圖），`worlds.spec.ts` 補第 4 世界有卡片。

## 步驟

1. 這份計畫檔。
2. exit 目標：判定、計分、格式驗證、HUD、結算、語系、測試。
3. `few_moves`：把數、挑戰、結算、存檔清單、測試。
4. 平行格（`rows[].angle` 0／180）與 `start.parked`。
5. `procedural-modeler` 做 `suv`、`minivan`（與 2–4 同時進行）；主場接車款表、指定車款、車漆。
6. 佈景：`railing`、`markings`（消防通道、COMPACT）、出口帶的地面字與牌子。
7. 八關，一關一個 commit：佈局、官方路線、掃描測試、開場鏡頭檢查。
8. 截圖（`e2e/output/` 的 PNG 與 `/workspace/parking-web-x1-*.jpg`）。
9. `stage-reviewer` 審查 `59286cf..HEAD`，修掉找到的問題。
10. 最後的 HEAD：typecheck、vitest、build、e2e（tightSqueeze、worlds、levelFlow、level、levels、camera、challenges）。

## 驗收

- 八條官方路線零碰撞、把數 ≤ `max_moves`、時間在 N 以內；八關都有「一把出不去」的測試。
- exit 關：四個角過線就結算，星數照 1／2／3 的新規則；HUD 與結算沒有角度；沒有 `clean_exit`。
- `few_moves`：結算顯示「幾把／目標幾把」，拿到的寫進存檔；舊存檔（沒有這一項）照樣讀得進來。
- 每一關開場，五種鏡頭都同時看得到車與目標（車位或出口線）。
- 第 1 世界的關卡、路線、測試、存檔完全不變。`package.json` 的相依不變。

## 規格修改提案（只列在這裡，沒有改規格檔）

1. 第 6 節：世界列表加第 4 世界「窄位脫困／Tight Squeeze」（C1 已提）。
2. 第 2 節：加「開出去」過關條件（`goal: "exit"`，四個角過出口線）與 exit 關的星數（1 過關、2 目標時間內、3 再加零碰撞，不看角度）。
3. 第 2 節：挑戰加 `few_moves`（把數 ≤ 關卡的 `max_moves`；一把的定義見上面第 2 點）；exit 關的挑戰清單只有 `time`、`no_collisions`、`few_moves`。
4. 第 5 節：允許單關指定預設鏡頭（窄位關預設俯視）。這一批先不做，開場檢查過不了的關才用。
5. 第 6 節（關卡格式）：`goal`、`max_moves`、`markings`、`rows[].angle` 的 0／180（平行格）、`obstacles[].model`（指定停放車款）、障礙物類型 `railing`。
6. 第 6 節（車款）：停放車款加 `suv`、`minivan`，外框比轎車大，只能由關卡指定，不進隨機配車。

## 進度（每輪更新）

- 第 1 輪（2026-11-27）：計畫檔；exit 目標的判定、計分、一局、關卡格式（`goal`）、挑戰清單、結算面板（沒有角度、標題換成「成功脫困／脫困失敗」）；
  把數的計法（`session.moves`、`MOVE_RULES.minTravelFt`）與 `max_moves` 欄位；隨機配車改抽 `MIXED_CAR_MODEL_IDS`；
  `suv` 車款接上車款表、第一版 `src/vehicle/carSuv.ts`（還沒拍圖對照）。
- 還沒做：HUD 的 exit 提示、出口帶的地面字與牌子、`few_moves` 挑戰本身（清單、結算那一行、存檔測試）、平行格、
  `minivan`、`suv` 的外觀與對照圖、欄杆、消防通道、COMPACT、八關、截圖、審查。

