# Tasks

> 外部研究僅限茶系與南投茶款，這是使用者授權的範圍。git commit 依計畫在本機進行；push 要等使用者同意，並和 import-base-and-wiki 的歸檔 commit 一起推送。

## 1. 茶系定義與資料測試

- [x] 1.1 從 `reference/tea-taica-main/index.html` 擷取原有 10 款茶，存成 `tests/fixtures/original-teas.json`；驗證：10 筆資料，欄位與原檔逐一相同
- [x] 1.2 建立 `config/tea-systems.json`（六個茶系，含 id、name、flavors、basisUrl、mainRegions、nantouIsMain、regionBasisUrl、wikiIds，內容依 design 決策 7）；`basisUrl` 先用 wiki 已有的官方來源網址，主要產區欄位先填暫定值並標記「待 2.1／3.x 查證」；驗證：JSON 可正常解析，剛好六筆
- [x] 1.3 在 `scripts/build-wiki-data.mjs` 加入對照表驗證（六個茶系、id 不重複、wikiIds 1～3 個且存在、主要產區欄位齊全）並輸出 `teaSystems`（只保留已公開的文章，`nantouIsMain` 為 false 時產生 `regionNotice`）；在 `tests/build-wiki-data.test.mjs` 加測試：已公開與草稿混合、id 不存在、超過 3 篇、全是草稿時只警告、缺少產區依據時失敗、提示文字格式；驗證：`npm test`、`npm run build` 都通過，且 `wiki-data.json` 有六個 `teaSystems`
- [x] 1.4 新增 `tests/tea-data.test.mjs`：從 `index.html` 擷取 `teas` 與 `teaSystemNotices`，檢查原有 10 款與快照相同、每款茶都有有效的 `system` 與 `systemBasis`、新茶款的分數範圍與 `scoreBasis`、產區屬於八個茶鄉、`teaSystemNotices` 與 `config/tea-systems.json` 產生的提示完全一致；驗證：在標註茶系前執行，會因為缺少 `system` 而失敗

## 2. 原有茶款標註茶系

- [x] 2.1 查官方來源，確認原有 10 款的茶系歸屬（清香型球形烏龍：松柏長青、金萱、四季春、杉林溪、玉山、合歡山；焙香型球形烏龍：凍頂；台灣紅茶：紅玉、紅韻、阿薩姆），把搜尋詞、網址、採用與否記在 `research/2026-12-18-tea-systems.md`；驗證：每款茶至少對應一個可點開的官方網址，有疑義的歸類（例如凍頂在現代也有清香做法）在研究紀錄中寫明
- [x] 2.2 查官方來源，確認六個茶系的主要產區，以及南投是否屬於主要產區，更新 `config/tea-systems.json` 的 `mainRegions`、`nantouIsMain`、`regionBasisUrl`；驗證：每個茶系都有官方依據網址，研究紀錄寫明採用哪份資料與日期
- [x] 2.3 在 `index.html` 的 `teas` 加上 `system` 與 `systemBasis`（原有欄位不改），加入 `teaSystemNotices` 常數與 `.region-notice` 樣式，並在 `renderResults()` 的茶款卡顯示提示；驗證：`npm test` 通過；用 headless Chrome 跑 import-base-and-wiki 的尋茶檢查，結果仍與原站完全相同（原有 10 款所屬茶系若都是南投主要產區，就不會出現提示）
  - 2026-12-18：10 款茶加上 system 與 systemBasis（研究紀錄 2.1 表），新增 teaSystemNotices（只有綠茶、包種、東方美人三個茶系）與 .region-notice 樣式。npm test 28 項全部通過；headless Chrome 跑尋茶、無效輸入、店家篩選的檢查，結果仍和原站完全相同；6 組常見輸入的結果卡片都沒有出現產區提示。

## 3. 研究並補南投茶款（東方美人、包種、綠茶）

- [x] 3.1 依 design 決策 3 查找東方美人的南投產製佐證，記入研究紀錄；驗證：結論是「找到（附網址）」或「找不到（附查找範圍）」
- [x] 3.2 查找清香型條形包種茶的南投產製佐證，記入研究紀錄；驗證：同 3.1
- [x] 3.3 查找台灣綠茶的南投產製佐證，記入研究紀錄；驗證：同 3.1
- [x] 3.4 檢查點：如果 3.1～3.3 中有任何茶系找不到佐證，暫停並向使用者回報查找範圍，並提出預設做法（該茶系沒有南投茶款，但顯示主要產區提示），等使用者決定後再繼續；驗證：使用者的決定記在本任務下方
  - 2026-12-18 使用者決定：東方美人、條形包種、綠茶三個茶系都不收錄南投茶款，只顯示「南投非主要產區」提示。綠茶那則 2012 年農業部的間接資料也不採用。
- [x] 3.5 為每個新茶款訂定四項試作分數與 `scoreBasis`（引用來源描述，或比照哪一款原有茶款），整理成草稿表給使用者看過；驗證：每項分數都有依據，使用者確認的結果記在本任務下方
  - 不適用：依 3.4 的決定沒有新增茶款，所以不需要訂試作分數。

## 4. wiki 內容（草稿）

- [x] 4.1 為 2.1、3.x 採用的每個新來源建立 `wiki/sources/<id>.md`（草稿）與 `raw/references/<id>-v1.md`（reference-only 定位紀錄）；驗證：`npm run wiki:check` 通過，來源頁的 `rawRefs` 指向存在的定位紀錄
  - 2026-12-18：新增 7 個來源頁（tbrs-tea-classification、tbrs-oriental-beauty、tbrs-wenshan-pouchong、tbrs-biluochun-green-tea、tbrs-high-mountain-oolong、tbrs-dongding-oolong、tbrs-central-south-tea-regions），全部標為草稿，各有 raw/references 定位紀錄。東方美人沒有南投資料，所以不另寫補充頁。
- [x] 4.2 撰寫茶系頁草稿 `taiwan-black-tea`、`pouchong-tea`、`taiwan-green-tea`（至少三節、至少一個具體例子，每段都以相對連結標出來源；包種、綠茶若南投查不到茶款，頁面照寫，只是不提南投茶款），東方美人若有南投資料就另寫補充草稿；驗證：`npm run wiki:check` 通過，`npm run build` 輸出中沒有這些草稿
  - 2026-12-18：taiwan-black-tea、pouchong-tea、taiwan-green-tea 三頁草稿，各有 4 節以上與具體例子，段落都標出來源；wiki:check 通過；build 輸出 16 個公開頁，不含任何新草稿。
- [x] 4.3 更新 `wiki/index.md`（列出新頁）並在 `wiki/log.md` 追加 ingest 紀錄（來源、新頁、結論、限制、未找到的部分）；驗證：`npm run wiki:check` 沒有「索引漏頁」錯誤
  - 2026-12-18：index 在「茶類」「來源摘要」兩節加入 10 個新頁並標「（草稿）」；log 追加 ingest 紀錄。wiki:check：33 頁、0 errors。
- [x] 4.4 依實際頁面調整 `config/tea-systems.json` 的 `wikiIds`，並把茶系的 `basisUrl` 換成最直接的官方依據；驗證：`npm run build` 通過，建置警告列出哪些茶系因為文章還是草稿而沒有延伸閱讀
  - 2026-12-18：green、pouchong、black 分別加入新的茶系頁（草稿），並保留一篇已公開文章，所以審核前每個茶系仍有 1 篇延伸閱讀，build 沒有「沒有延伸閱讀」的警告。basisUrl 統一用茶改場〈臺灣特色茶分類及加工製程簡介〉，regionBasisUrl 用各茶類的專頁。

## 5. 新茶款加入尋茶

- [x] 5.1 在 `teas` 加入新茶款（含 `system`、`systemBasis`、`scoreKind`、`scoreBasis`），更新 `teaReferenceAliases`、`teaGroups`（「包種茶」「東方美人」改成獨立群組，加入新茶款 id）；驗證：`npm test` 通過
  - 不適用：依 3.4 的決定沒有新增茶款。teaReferenceAliases 與 teaGroups 都沒有改（design 決策 5 拆分「包種茶」「東方美人」群組的前提是有新茶款，沒有茶款時拆分也不會改變結果，所以不動）。
- [x] 5.2 用 headless Chrome 驗證 tea-finder-site 的修改：「我想喝紅茶，不喜歡苦跟澀，希望香氣明顯」與無效輸入的結果與原站相同；「想喝綠茶」（或其他已收錄的新茶類）會限定在該茶類；提到新茶款名稱會被當成風味參考；屬於南投非主要產區茶系的茶款卡片顯示主要產區提示，其他卡片不顯示；驗證：結果記在本任務下方
  - 2026-12-18：headless Chrome 對同一台本機伺服器上的本站與原站（reference/tea-taica-main）各跑 9 組輸入，逐字比對 Top 3、符合度、產區提示、錯誤訊息與結果說明，全部相同。「我想喝紅茶…」與無效輸入（「今天天氣很好」）都和原站相同。「想喝綠茶」因為沒有收錄綠茶，仍顯示原本的「沒有符合條件」訊息，所以 spec 中「已收錄該茶類時限定在該茶類」與「提到新茶款名稱」兩個條件式 scenario 目前不會觸發。所有結果卡片都沒有出現產區提示，因為原有 10 款都屬於南投主要產區的茶系。
- [x] 5.3 記錄 5 個常見輸入在加入新茶款前後的 Top 3 差異（例如原本的示範句、「喜歡焙火香」、「想要回甘強」、「不要太香」、「喜歡花果香」）；驗證：差異表記在本任務下方，並在完成回報時提供給使用者
  - 2026-12-18：沒有新增茶款，所以加入前後的 Top 3 沒有差異。比對 6 組常見輸入（原本的示範句、喜歡焙火香、想要回甘強、不要太香、喜歡花果香、想喝紅茶）和原站完全相同，差異表為空。

## 6. 收尾

- [x] 6.1 全部檢查：`npm test`、`npm run wiki:check`、`npm run build` 都通過；在本機伺服器上，文章頁、尋茶和既有四個頁面都正常；驗證：指令輸出與瀏覽器檢查結果記在本任務下方
  - 2026-12-18：npm test 28 項通過；npm run wiki:check 33 頁、0 errors、18 warnings（raw 連結、log 歷史連結、原文未封存、孤立頁）；npm run build 輸出 16 個公開頁與 6 個 teaSystems。headless Chrome：wiki-reader 21 項全部 PASS；基底檢查（尋茶、無效輸入、店家篩選、五個路由、圖片、favicon）和原站相同，沒有失敗請求或例外。
- [x] 6.2 向使用者列出待審核的草稿頁清單與審核方式（看過後把 `status` 改成 `published`，再執行 `npm run wiki:check`）；驗證：清單已提供給使用者
  - 2026-12-18：已在完成回報中列出 10 個待審核的草稿頁與審核方式。

## Workflow follow-up

- 使用者審核草稿並發布後，再跑一次 `npm run build`，確認茶系的延伸閱讀都有 1～3 篇。
- 經使用者同意後，推送這個 change 和 import-base-and-wiki 的歸檔 commit，再用 `/opsx:archive` 歸檔。
