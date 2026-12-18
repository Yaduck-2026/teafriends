# Design

## Context

- tea-taica 是單一 `index.html`（約 970 行、2.8 MB），內含 CSS 與原生 JS，沒有建置步驟。28 處 base64 圖片：第 8、154 行是同一張 JPEG（favicon 與品牌標誌），第 180 行是首頁標誌 JPEG，第 194 行是導覽印章 PNG，第 218 行是茶鄉地圖 PNG，第 630～896 行是 23 個店家 logo（WebP，在 `teaPlaces` 的 `logo` 欄位）。`assets/tea-sprite.png` 目前沒有被 HTML 引用。部署流程只複製 `index.html` 和 `.nojekyll`。
- 路由用 `route(name)` 搭配白名單 `['home','regions','finder','places']`，hash 格式是 `#name?query`。
- tea-name-wiki 的建置是 Node 20+、只用內建模組：`wiki-lib.mjs`（讀 frontmatter）、`markdown.mjs`（安全的 Markdown 轉 HTML，先跳脫再處理連結）、`check.mjs`（結構檢查，含 raw 原件 SHA-256 與舊版 JSON 備份比對）、`build.mjs`（公開頁篩選規則、移除維護註記、改寫內部連結，以及管理介面和簡報建置）。
- wiki 23 頁中，有一部分連結在 teafriends 會失效：16 個來源頁連結指向 `raw/`（原件沒有搬），`log.md` 有 8 個連結指向管理後台文件，`tea-name-slides.md` 引用 8 張 `assets/images/` 投影片圖片，`social-observation` 頁的 `researchFile` 指向 `research/`。

## Goals / Non-Goals

**Goals:**
- 能機械式證明圖片拆分沒有動到任何程式。
- 沿用 tea-name-wiki 的程式碼與規則，盡量少寫新的程式。
- wiki 資料讀取失敗時，不影響尋茶功能。

**Non-Goals:**
- 不提供 wiki 索引、搜尋、分類瀏覽頁（之後的知識檢索 change 再做）。
- 不搬管理後台、教學簡報網頁、raw 原件封存與 hash 驗證、JSON v1 歷史資料。
- 導覽列不加 wiki 入口；文章頁目前只能透過網址或之後的延伸閱讀連結進入。
- 不修改茶款、茶鄉、店家資料與任何既有文案。

## Decisions

### 1. 圖片拆分用一次性腳本，並以「還原後逐位元相同」驗證
在 scratchpad 寫一次性腳本：找出所有 `data:image/...;base64,...`，依內容雜湊去重後寫成檔案，再把 HTML 中的 data URI 換成相對路徑。命名：`assets/brand/brand-mark.jpg`、`assets/brand/hero-logo.jpg`、`assets/brand/guide-seal.png`、`assets/brand/region-map.png`、`assets/places/<店家 id>.webp`（依所在 `teaPlaces` 項目的 `id`）。
驗證：把新 HTML 中的這些路徑換回原本的 data URI，結果必須和 `reference/tea-taica-main/index.html` 逐位元相同；每個圖片檔解碼後也要與原 base64 相同。這能證明程式與文案完全沒有變動，所以 `tea-finder-site` 的「尋茶推薦結果不變」不必逐一比對輸入。
- 替代方案：手動剪貼。容易漏掉或剪壞，也無法證明沒改到其他地方。
- 腳本不放進 repo，因為只執行一次；驗證結果記錄在 tasks 中。

### 2. 圖片拆分與文章頁分兩個提交
先提交「純複製加圖片拆分」，並在這個版本上跑驗證 1；之後再提交文章頁的程式。這樣上面的逐位元驗證才有意義，第二步造成的差異也能單獨審查。

### 3. wiki 以原路徑整併，搬入 `research/` 與投影片圖片
- `wiki/` 整個複製到 teafriends 的 `wiki/`，內容不修改。
- `research/` 複製到 teafriends 的 `research/`，滿足 `researchFile` 的路徑。
- 8 張投影片圖片複製到 `assets/images/`，維持相對連結有效。這個資料夾和拆出來的 `assets/brand/`、`assets/places/` 不衝突。
- 規則與模板放在 `docs/wiki/`：`AGENTS.md`、`content-guide.md`、`templates/*.md`（只取 Markdown 模板，JSON v1 模板不搬）。`AGENTS.md` 開頭加一段「teafriends 適用說明」，列出路徑與指令的差異（例如 `npm run check` 改成 `npm run wiki:check`、raw 原件未整併），正文不改。分類設定放 `config/wiki-categories.json`。
- 替代方案：把 wiki 放在 `content/wiki/` 等子目錄。這樣頁面中指向 `../../research/` 等位置的相對連結全都要改寫，等於修改內容，所以不採用。

### 4. 結構檢查：移植 `check.mjs`，去掉原件封存的部分
`wiki-lib.mjs`、`markdown.mjs` 原樣複製。`check.mjs` 移植成 `scripts/wiki-check.mjs`，保留 frontmatter、id、分類、來源、相對連結、已公開頁不連到草稿、索引漏頁、孤立頁警告、簡報圖片規則。調整的地方：
- 拿掉 raw manifest 的 SHA-256 檢查與 `docs/legacy` 舊版比對（這些檔案沒有搬）。
- 連結指向 `raw/` 但檔案不存在時跳過，比照原本 `--public` 模式的行為。
- `log.md` 指向不存在的檔案時改為警告。log 是只能追加的歷史紀錄，依規則不能改寫，而它指向的是沒有搬過來的管理後台文件。
- 分類設定路徑改成 `config/wiki-categories.json`。

### 5. 公開資料檔：從 `build.mjs` 抽出公開規則，輸出 `wiki-data.json`
新寫 `scripts/build-wiki-data.mjs`：先執行檢查，再沿用 `build.mjs` 的篩選條件 `allowed`、`publicBody`（移除維護註記、非公開連結只留文字）與 `renderMarkdown`。內部連結改寫成 `#wiki/<id>`，外部連結維持 `target="_blank" rel="noopener noreferrer"`。
每頁輸出 `{ id, kind, title, summary, categoryId, aliases, updated, sources, related, html, sections }`，`sections` 依 `## ` 切開，每段是 `{ heading, text }`，`text` 去掉 Markdown 標記（連結只留文字、去掉粗體與表格分隔線）。最上層另有 `generatedAt` 和 `categories`。
- `sections` 是為之後的知識檢索預先準備的資料。現在就決定格式，之後不必再改資料檔結構。
- 輸出位置是 repo 根目錄的 `wiki-data.json`，列在 `.gitignore`，由 `npm run build` 在本機或 CI 產生。替代方案是把產生的檔案提交進 repo，但這樣容易和 wiki 不同步，所以不採用。

### 6. 文章頁：在現有路由加一個 `wiki` view，第一次進入時才讀取
- 新增 `<section class="view page" id="view-wiki">`，沿用現有 `.page` 樣式，只補文章排版所需的少量 CSS（標題、段落、表格捲動、引用）。
- 白名單加入 `wiki`；`restoreRouteFromHash` 支援 `#wiki/<id>`（以 `/` 切出 id）。文章頁不在導覽列上，所以在文章頁時導覽列沒有任何一項標示為目前頁。文章內 `#wiki/` 連結的點擊由文章容器攔截，改走 `route('wiki')`，這樣瀏覽紀錄和返回鍵的行為會和其他頁面一致。
- 讀取：模組層級保存一個 `wikiDataPromise`，第一次進入時才執行 `fetch('./wiki-data.json')`；失敗時清掉這個 promise，讓重試能重新讀取。
- 顯示：從 `html` 欄位直接放進文章容器。HTML 由建置端的 `renderMarkdown` 產生，已跳脫原始 HTML，內容只來自 repo 內受控的 wiki，所以不在瀏覽器端再過濾一次。
- 替代方案：iframe 嵌入原本的 wiki 網站。但原 repo 不再是內容來源，而且 iframe 無法和後續的茶系卡整合。

### 7. 部署與指令
`package.json`（`type: module`、`engines.node >= 20`，不需要安裝任何套件）：
- `npm run wiki:check`：只做檢查
- `npm run build`：檢查並產生 `wiki-data.json`
- `npm test`：用 `node --test` 跑建置腳本的測試，以 `tests/fixtures/` 的小型 wiki 驗證篩選、維護註記、連結改寫、跳脫與段落切分

`pages.yml` 加入 `actions/setup-node`（Node 22）和 `npm test && npm run build`，再把 `index.html`、`.nojekyll`、`assets/`、`wiki-data.json` 複製到 `_site`。任何步驟失敗，workflow 就停止，不會部署。

## Risks / Trade-offs

- [本機直接雙擊 `index.html` 時，文章頁會因為 `file://` 無法 fetch 而失敗] → 依規格顯示「暫時無法讀取」，尋茶功能不受影響；README 說明預覽方式：先 `npm run build`，再執行 `npx serve .` 或 `python -m http.server`。
- [teafriends 的 wiki 和原本的 tea-name-wiki 會逐漸不同] → 這是使用者決定的方向（原 repo 不動）。在 `docs/wiki/AGENTS.md` 的適用說明和 `wiki/log.md` 追加一筆整併紀錄，註明整併日期與來源版本。
- [移植的檢查放寬了 raw 和 log 的連結規則] → 只對這兩類放寬，其他頁面的失效連結仍然是錯誤；放寬的項目會以警告列出，不會悄悄略過。
- [文章頁用 innerHTML 放入建置產生的 HTML] → HTML 只來自 repo 內的 wiki，並經過 `renderMarkdown` 跳脫；測試涵蓋 `<script>` 文字的案例。
- [`assets/` 整個部署，會連帶部署未使用的 `tea-sprite.png` 和投影片圖片] → 檔案很小，接受。之後茶城 change 會用到 sprite。

## Migration Plan

1. 提交基底與圖片拆分，完成逐位元驗證。
2. 提交 wiki 整併、腳本與測試，確認 `npm test`、`npm run build` 通過。
3. 提交文章頁與部署流程，在本機伺服器上用瀏覽器實測。
4. 推送到 GitHub 後確認 Pages 部署成功。如果失敗，線上維持上一版；也可以還原 `pages.yml`。

teafriends 目前還沒有部署過，不需要處理舊網址的相容性。
