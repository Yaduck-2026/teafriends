# Design

## Context

- 茶款資料在 `index.html` 的 `const teas=[...]`（10 款，欄位：id、name、area、category、bitterness、astringency、aroma、aftertaste、description）。`finderKnowledge` 另外維護三份資料：茶名別稱（`teaAliases`）、茶類群組（`teaGroups`，其中「綠茶」是空的，「包種茶」「東方美人」放在「其他茶類」，teaIds 也是空的），以及產區對應。「開始尋茶」完全同步執行，可以直接雙擊 HTML 使用。
- wiki 現有可當茶系依據的頁面：`moa-flavor-wheel`（六類風味輪與各類主調）、`light-and-roasted-styles`（清香型與焙香型；凍頂屬焙香型）、`oriental-beauty`、`six-tea-types`、`shanlinxi-qingxin-winter-example`、`qingxin-oolong`、`taiwan-tea-origins`。台灣紅茶、包種、綠茶沒有專屬頁面。
- 原 wiki 的 reference-only 定位紀錄格式：Markdown 說明加一段 JSON（id、type、title、author、url、publishedAt、accessedAt、accessStatus、supports、limitations）。teafriends 目前沒有 `raw/`；檢查器只要求來源頁有 `rawRefs`，並在 raw 檔案不存在時跳過連結檢查。
- 使用者要求新頁先標為草稿、由使用者審核後發布。這比原 wiki 規則更嚴格（原規則是 AI 複核後即可發布），以使用者要求為準。

## Goals / Non-Goals

**Goals:**
- 茶系資料只有一份來源，網站和測試讀的是同一份。
- 尋茶的比對與排序程式不改，只改資料；顯示程式只加一行主要產區提示。這樣「比對規則不變」可以直接從 diff 看出來。
- 每一筆新事實都追溯得到官方網址。

**Non-Goals:**
- 不做茶系卡、心理測驗或任何新畫面（下一個 change 再做）。
- 不重新校正原有 10 款茶的分數。
- 不重新查證既有 wiki 頁面的內容；只新增頁面，並在必要時加上互相連結。
- 不封存網頁全文，也不恢復 raw manifest 與 SHA-256 檢查。

## Decisions

### 1. 茶款資料留在 `index.html`，茶系定義放 `config/tea-systems.json`
- `teas` 每筆加上 `system`（茶系 id）和 `systemBasis`（`{ url, note }`）。新茶款另外加上 `scoreBasis`（四項分數各一句依據）和 `scoreKind: "trial"`。原有 10 款的既有欄位值不變。
- `config/tea-systems.json` 記錄六個茶系：`id`、`name`、`flavors`、`basisUrl`、`mainRegions`（陣列）、`nantouIsMain`（布林）、`regionBasisUrl`、`wikiIds`。茶系 id 用英文：`green`、`pouchong`、`light-oolong`、`roasted-oolong`、`oriental-beauty`、`black`。
- 替代方案是把茶款搬到 JSON 再 fetch。但這樣尋茶會變成非同步，而且不能直接雙擊 HTML 使用，等於改了已上線的行為，所以不採用。
- 代價是茶款在 HTML 裡、茶系在 JSON 裡，兩邊要靠測試確保一致（見決策 4）。

### 2. 建置時驗證對照表，並輸出 `teaSystems`
`build-wiki-data.mjs` 讀取 `config/tea-systems.json`，檢查以下幾點：剛好六個茶系、id 不重複、每個茶系的 `wikiIds` 有 1～3 個、每個 id 都存在於 wiki。任一項不符合，建置就失敗。
輸出時只保留已公開的文章，轉成 `{ id, title }`。如果某個茶系過濾後沒有任何文章，只顯示警告，不讓建置失敗，因為新頁在使用者審核前本來就是草稿。
同時檢查每個茶系都有 `mainRegions`（至少一個）、`nantouIsMain` 與 `regionBasisUrl`。`nantouIsMain` 為 `false` 時，建置腳本依固定格式產生 `regionNotice`：「南投非主要產區，目前主要產區為{mainRegions 以「、」連接}。」；為 `true` 時 `regionNotice` 是 `null`。
`wiki-data.json` 新增最上層欄位 `teaSystems`，每頁原有的欄位不變。

### 3. 新茶款的研究流程與停止條件
- 查找順序：茶及飲料作物改良場（含魚池分場）→ 農業部農業知識入口網與食農教育平臺 → 南投縣政府、鄉鎮公所的產業頁 → 研究單位刊物。商家網頁只能當線索，不能當佐證。
- 每個茶系先確認「南投有沒有產製」，再找能支撐風味描述的資料。每個查過的網址都記錄在研究紀錄中，包括不採用的網址和原因。
- 每個茶系也要查「主要產區」的官方依據（例如茶改場的特色茶介紹或產區說明），並判斷南投是否屬於主要產區。原有 10 款所屬的三個茶系也要查，不能直接假設南投就是主要產區。
- **停止條件**：東方美人、包種、綠茶任一茶系找不到南投產製的官方佐證時，先完成其他茶系，最後一起向使用者回報查找範圍。預設做法是：該茶系沒有南投茶款，但照常顯示主要產區提示；由使用者確認是否沿用。不自行放寬來源標準。
- 每個茶系最多新增 2 款代表茶，避免短時間內加入太多沒有校正的分數。

### 4. 用 Node 測試守住資料一致性
新增 `tests/tea-data.test.mjs`：
- 從 `index.html` 擷取 `const teas=[...]`，用 `node:vm` 執行這段純資料常值，不載入 DOM。
- 比對原有 10 款茶的既有欄位，和 `tests/fixtures/original-teas.json` 是否完全相同。這份快照從 `reference/tea-taica-main` 擷取一次；因為 `reference/` 不在 git 裡，CI 改用快照比對。
- 檢查每款茶的 `system` 都是有效的茶系 id，`systemBasis` 有網址和說明；新茶款的分數是 1～5 的整數，四項都有 `scoreBasis`；產區屬於八個茶鄉。
- 檢查 `teaGroups` 與 `teaAliases` 都涵蓋新茶款。這部分同樣從 HTML 擷取：別稱的擷取範圍是 `teaReferenceAliases` 和之後的 `Object.assign` 擴充，茶類群組則從 `teaGroups:[...]` 擷取。如果擷取的方式太脆弱，改成在 HTML 中加註標記區塊。

### 5. 尋茶資料的更新方式
- 新茶款的 `category` 用茶類群組的名稱（例如「綠茶」「包種茶」），讓既有的茶類比對直接生效。
- `teaGroups`：把新茶款的 id 加到對應群組，並把「包種茶」「東方美人」從「其他茶類」移成獨立群組，讓「想喝包種茶」能夠限定在包種。「其他茶類」保留其餘名稱。
- 不修改 `similarity()`、`reasonFor()` 和任何規則式。`renderResults()` 只改一處，見決策 8。

### 8. 尋茶結果的主要產區提示
- 尋茶是同步執行的，不會讀取 `wiki-data.json`。所以在 `index.html` 加一個小的常數 `teaSystemNotices`，格式是 `{ 茶系 id: 提示文字 }`，只列出南投不是主要產區的茶系。
- `renderResults()` 的茶款卡在 `.meta` 那一行下方加上：`teaSystemNotices[t.system]` 有值時，顯示 `<p class="region-notice">…</p>`。原有 10 款所屬的茶系如果都是南投主要產區，畫面就和現在一樣。
- 一致性：`tests/tea-data.test.mjs` 從 `index.html` 擷取 `teaSystemNotices`，和依 `config/tea-systems.json` 產生的提示文字比對，必須完全相同。
- 替代方案是讓尋茶讀取 `wiki-data.json`，但這會改變「只用尋茶時不讀取 wiki 資料」的既有規格；把提示放在每款茶的資料上則會重複很多次，所以都不採用。

### 6. wiki 內容
- 新頁放在 `wiki/tea-types/`，分類用 `tea-types`：`taiwan-black-tea`（台灣紅茶，以日月潭紅茶為例）、`pouchong-tea`、`taiwan-green-tea`。東方美人沿用既有的 `oriental-beauty`，必要時另外寫一頁南投相關的補充草稿。
- 每個新來源頁都放在 `wiki/sources/`，`rawRefs` 指向 `raw/references/<id>-v1.md`，定位紀錄沿用原 wiki 的格式，`originalAvailable: false`。
- 新頁都是 `status: "draft"`。`index.md` 可以連到草稿，`log.md` 追加一筆 ingest 紀錄。已公開頁不會連到這些草稿（檢查器會擋）。
- 研究紀錄放在 `research/2026-12-18-tea-systems.md`，記錄搜尋詞、查過的網址、採用與否和原因。

### 7. 茶系對照表的初始內容
以下 id 是預定內容，最後以實際整理出的頁面為準：
- `light-oolong`：`light-and-roasted-styles`、`shanlinxi-qingxin-winter-example`、`qingxin-oolong`
- `roasted-oolong`：`light-and-roasted-styles`、`taiwan-tea-origins`
- `oriental-beauty`：`oriental-beauty`、`six-tea-types`
- `black`：`taiwan-black-tea`（草稿）、`six-tea-types`
- `pouchong`：`pouchong-tea`（草稿）、`light-and-roasted-styles`
- `green`：`taiwan-green-tea`（草稿）、`six-tea-types`

## Risks / Trade-offs

- [南投可能查不到某些茶系的官方佐證，特別是包種] → 依決策 3 停下回報；spec 允許茶系沒有南投茶款。
- [「主要產區」沒有單一官方定義，不同資料可能列出不同縣市] → 採用茶改場的特色茶或產區介紹為準，在研究紀錄寫明採用哪一份資料與日期；提示文字說「目前主要產區」，並不代表其他地方沒有生產。
- [南投實際上是不是某茶系的主要產區可能有爭議（例如清香型球形烏龍也大量產在嘉義）] → 這不影響提示，因為只要南投屬於主要產區之一就不顯示提示；資料記錄完整的主要產區清單，供茶系卡之後使用。
- [新茶款的分數沒有實際品評依據] → 標示為試作，每一項都寫依據；尋茶網頁的呈現和原有茶款一樣，因為原有分數本來也是示範值。
- [新茶款加入後，原本常見的輸入結果會改變] → 這是使用者確認過的方向；回歸測試只要求限定在原有茶款的輸入結果相同，並在 tasks 中記錄幾個常見輸入的前後差異，讓使用者知道改變了什麼。
- [從 HTML 擷取資料常值給測試用比較脆弱] → 只擷取純資料常值；擷取失敗時測試會明確報錯，不會悄悄通過。
- [查找官方網站可能被擋或連不上] → 在研究紀錄寫明，不繞過登入或權限；連不上的來源不採用。

## Migration Plan

1. 先寫茶系定義、對照表和測試，再替原有 10 款標註茶系。這一步尋茶結果應該完全不變，用瀏覽器實測確認。
2. 研究並新增茶款和 wiki 草稿；有茶系查不到時暫停回報。
3. 把新茶款加入尋茶資料，記錄常見輸入的結果差異。
4. 和 import-base-and-wiki 的歸檔 commit 一起，經使用者同意後推送。

## Open Questions

- 包種、綠茶、東方美人的南投代表茶款要實際查找後才知道，可能是零到兩款。這不影響 spec 和任務結構，只影響資料筆數。
