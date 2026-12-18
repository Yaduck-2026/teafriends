# Design

## Context

- 尋訪茶鄉頁（`#regions`）目前的結構：`.region-hero` 是兩欄 grid，左邊 `.region-intro`（標題、介紹段落、8 個鄉鎮小標籤），右邊 `.map-card`（`assets/brand/region-map.png` 靜態地圖）；下方 `#regionGrid` 由 `regions` 陣列產生 8 張茶鄉卡，每張卡的「店家」按鈕呼叫 `route('places', true, 鄉鎮名)`。
- `regions` 陣列（`index.html`）是茶鄉資料的唯一來源：name、varieties、feature、color。茶款 `teas` 的 `area` 用簡稱（「鹿谷」「南投」），`renderPlaces` 用 `normalizePlaceArea` 對應全名與簡稱。
- 已收錄茶款的茶鄉：名間（3 款）、竹山、鹿谷、信義、仁愛（各 1 款）、魚池（3 款）。南投市、水里沒有收錄茶款。
- 茶茶小精靈原圖是 `assets/tea-sprite.png`（1254×1254，約 900 KB，目前頁面沒有使用）；開始尋茶頁的 `guide-seal.png` 是同一張圖。
- 網站是單一 `index.html`、原生 JS，沒有建置步驟；路由與 view 切換已經存在。

## Goals / Non-Goals

**Goals:**
- 場景、地標、介紹卡與下方茶鄉卡共用同一份 `regions` 資料，名稱或特色只要改一個地方。
- 不靠 canvas 或外部套件：SVG 負責畫面，HTML 按鈕負責互動與無障礙，CSS 負責動畫。
- 減少動態效果、暫停、鍵盤操作從一開始就納入，不是事後補。

**Non-Goals:**
- 角色自由行走、任務集章、3D 場景（需求文件列為後續擴充）。
- 「去茶鄉看看」從茶系卡或尋茶結果卡連進茶城的深層連結，以及 `#regions?area=` 網址參數（使用者這次沒有選擇）。
- 不新增茶鄉介紹文字或任何產區事實；介紹卡只用既有資料。

## Decisions

### 1. 版面：進入尋訪茶鄉，第一個看到的就是茶城（2026-12-18 使用者更正）
`.region-hero` 從兩欄改成單欄，順序是：頁面標題 → `.tea-city`（佔滿寬度）→ 原本的 `.region-intro`（內容不變）→ 8 張茶鄉卡。替代方案是沿用兩欄、只把地圖換成場景，但右欄只有約 640px，8 個地標的文字會太擠；也不採用「介紹文字在上、茶城在下」，因為使用者要求一進頁就看到茶城動畫。

### 2. 場景結構：SVG 背景 + HTML 地標按鈕
```
<div class="tea-city" style="aspect-ratio:16/10">
  <svg viewBox="0 0 1600 1000" aria-hidden="true">山丘、茶田、湖、小路、雲、各地標圖形</svg>
  <p class="city-caption">茶鄉探索示意圖</p>
  <button class="city-motion" aria-pressed>暫停動畫</button>
  <button class="city-landmark" style="--x:52;--y:38" aria-pressed="false">魚池鄉</button> ×8
  <img class="city-sprite" src="assets/brand/tea-sprite-small.png" alt="">
  <p class="city-bubble" aria-live="polite">…</p>
</div>
<section class="city-card" aria-labelledby="cityCardTitle" hidden>…</section>
```
- SVG 只是裝飾（`aria-hidden`），所有可以操作的東西都是 HTML 按鈕，螢幕閱讀器和鍵盤都能直接使用。
- 地標用百分比座標（`left:calc(var(--x)*1%)`、`top:calc(var(--y)*1%)`）。SVG 的 viewBox 是 1600×1000，和容器的 16:10 相同，所以 `(x%, y%)` 對應 SVG 的 `(x*16, y*10)`，地標圖形和按鈕會對齊。
- 介紹卡在桌機寬度時浮在場景右側；選到右半邊的地標（x > 55）時改浮在左側，避免遮住地標本身（實作時發現仁愛鄉會被蓋住）。650px 以下改成放在場景下方。
- 小精靈的對話框放在場景外層（`.city-stage`）：桌機浮在場景底部中央，650px 以下放在場景正下方，避免蓋住竹山、信義的地標（實作時依截圖調整）。

### 3. 地標位置與圖形（簡化示意，北方在上）
新增 `const citySpots`，以鄉鎮全名為鍵，`regions` 仍是唯一的茶鄉資料來源：

| 鄉鎮 | x | y | 圖形 |
|---|---|---|---|
| 南投市 | 14 | 30 | 茶亭 |
| 名間鄉 | 15 | 58 | 整齊茶田 |
| 竹山鎮 | 25 | 82 | 山景 A：雲霧緩坡（杉林溪） |
| 鹿谷鄉 | 42 | 72 | 茶屋＋茶杯 |
| 水里鄉 | 57 | 60 | 茶亭 |
| 魚池鄉 | 52 | 36 | 湖水＋紅茶杯 |
| 信義鄉 | 77 | 78 | 山景 B：雙峰（玉山方向） |
| 仁愛鄉 | 78 | 22 | 山景 C：高山雲海（合歡山方向） |

位置大致依照各鄉鎮的相對方位（西側平地、中間魚池、東側高山），但不是比例正確的地圖，場景標示「茶鄉探索示意圖」。

### 4. 介紹卡內容
- 標題：鄉鎮名稱；徽章：`feature`（區域特色）；「主要品種」：`varieties`。
- 「網站收錄的茶款」：`teas.filter(t => t.area === 鄉鎮名去掉「鄉／鎮／市」)`，只列茶名與茶類。不用 `normalizePlaceArea`，因為它不會去掉「市」，「南投市」對不到茶款的簡稱「南投」。沒有茶款時顯示「目前尚未收錄可推薦的茶款，可以先看看這裡的店家。」
- 「看這裡的店家 →」：`route('places', true, region.name)`，和茶鄉卡的店家按鈕同一個行為。
- 小精靈的對話：「這裡是{鄉鎮}，{feature}就在這裡！」，全部取自既有資料。

### 5. 互動與焦點
- 點選地標：取消前一個地標的 `aria-pressed`，設定新的地標，小精靈移到地標旁（偏左上 6%，避免蓋住文字），更新對話，打開介紹卡並把焦點移到卡片標題。
- 關閉：卡片的「關閉」按鈕或 Esc，焦點回到目前選取的地標；地標維持選取狀態，讓使用者知道剛剛看的是哪裡。
- 每次進入尋訪茶鄉頁（從導覽列、首頁按鈕或直接開 `#regions`）：介紹卡關閉、沒有選取的地標，並播放進場動畫：小精靈從場景左下角飛到中央小路（約 1.2 秒），同時環境動畫開始。減少動態效果時不播放進場動畫，小精靈直接出現在中央小路。

### 6. 動畫
- 環境：雲朵 `translateX` 慢速循環（40～60 秒）、魚池與鹿谷茶杯上的蒸氣上升淡出（4 秒），都用 CSS `@keyframes`。
- 地標回饋：`.city-landmark[aria-pressed=true]` 放大 1.12 倍並加暖金色光暈，0.25 秒 transition。
- 小精靈：`left`／`top` 0.6 秒 transition，加一個輕微上下浮動的 keyframe。
- 暫停：`.tea-city.is-paused` 讓所有 keyframe 動畫 `animation-play-state: paused`，小精靈改為不使用 transition。按鈕用 `aria-pressed` 和文字（「暫停動畫」／「播放動畫」）表示狀態。
- 減少動態效果：初始化時讀取 `matchMedia('(prefers-reduced-motion: reduce)')`，符合時預設 `is-paused`；CSS 也在 `@media (prefers-reduced-motion: reduce)` 中關掉 transition，作為雙重保險。使用者仍然可以按「播放動畫」主動開啟。

### 7. 小精靈圖片
用 headless Chrome 的 canvas 把 `assets/tea-sprite.png` 縮成 240×240 PNG，存成 `assets/brand/tea-sprite-small.png`（一次性腳本，不放進 repo），目標檔案小於 80 KB。原圖保留，不動既有檔案。

### 8. 移除靜態地圖
`.map-card` 的 HTML、CSS 和 `assets/brand/region-map.png` 被場景取代後就沒有用了，一起移除。部署流程會複製整個 `assets/`，所以不需要改 workflow。

### 9. 不新增首頁按鈕（2026-12-18 使用者決定移除「走進南投茶城」）
茶城的入口就是導覽列與首頁原有的「尋訪茶鄉」按鈕。

### 10. 首頁按鈕順序與導覽列一致（2026-12-18 使用者決定）
首頁按鈕改成和導覽列相同的順序：尋訪茶鄉、開始尋茶、以茶會友、嚴選茗家。只調整順序，不改按鈕樣式，所以「開始尋茶」仍是唯一的主按鈕（橘色），只是位置改成第二個。原 tea-taica 的首頁（開始尋茶→尋訪茶鄉）和導覽列（尋訪茶鄉→開始尋茶）本來就不一致，使用者選擇以導覽列為準。
尋訪茶鄉頁上 8 個鄉鎮出現三次（茶城地標、介紹文字下的鄉鎮標籤、茶鄉卡），使用者決定維持現狀不處理。

### 12. 背景改用使用者提供的插畫（2026-12-19）
使用者提供 `南投茶城.webp`（1152×864，4:3，113 KB，Google 生成式 AI 產生並帶 C2PA 出處標記），取代決策 2、3 的手寫 SVG 場景：
- 檔案移到 `assets/brand/nantou-tea-city.webp`，不重新壓縮，保留出處標記；README 註明來源。
- 場景改為 4:3、最大寬度 1000px 置中，背景用 `<img class="city-bg">`（裝飾用，alt 為空）。程式畫的地標圖形、山丘與小路全部移除；保留一層 viewBox 1152×864 的 SVG，只放兩朵飄動的雲與水里茶壺的蒸氣，維持「環境飄動」動畫。
- `citySpots` 只留 x、y，改對到插畫中各鄉鎮的特色（見 spec「地標對應插畫特色」）。手機寬度量測後，把鹿谷移到 y=65、竹山移到 y=76，避免按鈕重疊。
- 介紹卡固定放在右側，寬度不超過場景的 28%：插畫右側是空白背景，不會蓋到任何地標。決策 2 中「選到右半邊的地標時卡片改放左側」的做法因此取消（左右兩側都有地標，換邊反而會蓋住其他地標）。
- 小精靈的中央位置改成插畫東側的空地 (63, 48)，進場起點改為 (10, 88)。

### 11. 測試
- Node：`tests/tea-data.test.mjs` 加一項，從 `index.html` 擷取 `citySpots` 與 `regions`，檢查鍵完全一致、座標在 5～95 之間、圖形類型有效。
- 瀏覽器（headless Chrome）：逐項跑 spec scenario；在 390px 與 1280px 量 8 個地標按鈕的位置，確認彼此不重疊、都在場景範圍內；用 `Emulation.setEmulatedMedia` 模擬減少動態效果。

## Risks / Trade-offs

- [手機寬度下場景只有約 240px 高，8 個地標可能擠在一起] → 地標字級在 650px 以下縮小到 12px 並減少內距；測試量測按鈕不重疊。仍然太擠時，把場景在手機上改成 4:3，並同步調整 SVG 的 viewBox 與座標（只動 CSS 變數）。
- [靜態地圖原本有「茶種與茶區分布概況」的資訊] → 這些資訊（主要品種、區域特色）都在下方茶鄉卡與介紹卡中，沒有遺失；地圖圖片本身沒有其他文字資料。
- [手繪 SVG 的美術品質有限] → 這次只求清楚、一致，風格用網站既有的配色與圓角；之後要換成插畫，只需要替換 SVG，地標與互動不受影響。
- [修改 tea-finder-site 規格] → 只放寬尋訪茶鄉的地圖區與首頁按鈕，並用瀏覽器比對介紹文字與 8 張茶鄉卡和原站相同。

## Migration Plan

1. 產生小精靈小圖、畫場景與地標、接上介紹卡與動畫，依序完成並在瀏覽器檢查。
2. 本機 commit；推送前先問使用者。
