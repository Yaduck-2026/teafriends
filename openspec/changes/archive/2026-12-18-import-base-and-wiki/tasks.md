# Tasks

> 每一組完成時是一個提交檢查點。實際的 git commit／push 等使用者同意後才執行。`reference/` 全程只讀。

## 1. 網站基底與圖片拆分

- [x] 1.1 建立 `.gitignore`（`wiki-data.json`、`node_modules/`、`reference/`、`.DS_Store`、`Thumbs.db`），複製 `reference/tea-taica-main` 的 `index.html`、`.nojekyll`、`assets/tea-sprite.png` 到 teafriends 根目錄；驗證：`git status` 不再列出 `reference/`，三個檔案與原檔 SHA-256 相同
- [x] 1.2 在 scratchpad 寫一次性拆圖腳本，依 design 決策 1 的命名把 28 處 data URI 寫成 `assets/brand/*`、`assets/places/<id>.webp`，並把 HTML 改成相對路徑；驗證：`grep -c 'data:image/' index.html` 為 0，共產生 4 個品牌圖與 23 個店家 logo
- [x] 1.3 逐位元還原驗證：把新 `index.html` 的圖片路徑換回原 data URI，和 `reference/tea-taica-main/index.html` 比對；並確認每個圖片檔與原 base64 解碼結果相同；驗證：兩項比對都完全相同（把指令與結果記在本任務下方）
  - 2026-12-18：`node verify-images.mjs . reference/tea-taica-main/index.html image-map.json`（scratchpad 一次性腳本）→ `restored html identical to original: true`、`image files matching base64: 27/27`。28 處 data URI 對應 27 個檔案（favicon 與品牌標誌是同一張圖）。index.html 從 2.8 MB 降到 104 KB。
- [x] 1.4 用本機伺服器開啟網站，在瀏覽器檢查 favicon、首頁標誌、導覽印章、茶鄉地圖、嚴選茗家所有 logo 都能正常顯示，Network 中沒有 404；以「我不喜歡苦跟澀，希望香氣明顯，而且喝完有回甘」實測一次，Top 3 與原線上網站相同
  - 2026-12-18：Chrome 擴充未連線，改用 headless Chrome（CDP）實測，比對對象是同一台本機伺服器上的 `reference/tea-taica-main/index.html`（與線上版同一份原檔）。結果：尋茶 Top 3（松柏長青、金萱、玉山，同等符合）與分析面板完全相同；無效輸入的提示相同；`#places?area=鹿谷&category=茶葉販售` 篩選結果相同（4 家）；五個路由切換正常；強制載入後 23/23 店家 logo 正常；favicon 200；沒有失敗請求、例外或 console 錯誤。

## 2. wiki 整併與結構檢查

- [x] 2.1 複製 `wiki/`、`research/`、`assets/images/`（8 張投影片圖片）到 teafriends 同名路徑，`config/categories.json` 複製為 `config/wiki-categories.json`；驗證：`diff -r` 確認 `wiki/` 與原 repo 完全相同
  - 2026-12-18 實作時發現 `user-update-policy`、`manual-update-policy` 兩頁連到根目錄的 `../../AGENTS.md`。經使用者決定，這兩個連結改指向 `../../docs/wiki/AGENTS.md`；`diff -r` 現在只剩這兩行差異（已同步更新 wiki-knowledge spec，並在 2.6 的 log 中記錄）。
- [x] 2.2 複製 `AGENTS.md`、`docs/content-guide.md`、`templates/*.md` 到 `docs/wiki/`，在 `docs/wiki/AGENTS.md` 開頭加上「teafriends 適用說明」（路徑、指令差異、raw 未整併、原 repo 不再同步）；驗證：正文與原檔的 diff 只有開頭新增的段落
- [x] 2.3 建立 `package.json`（`type: module`、`engines.node >=20`、scripts：`wiki:check`、`build`、`test`），原樣複製 `scripts/wiki-lib.mjs`、`scripts/markdown.mjs`；驗證：`node -e "import('./scripts/wiki-lib.mjs')"` 可正常載入
- [x] 2.4 依 design 決策 4 移植 `scripts/wiki-check.mjs`（去掉 raw manifest 與 legacy hash 檢查、raw 缺檔跳過、log 失效連結改為警告、改讀 `config/wiki-categories.json`）；驗證：`npm run wiki:check` 對整併後的 wiki 顯示 PASS，警告只有 raw、log 和孤立頁相關的項目
- [x] 2.5 在 `tests/fixtures/` 建立小型 wiki，用 `node --test` 寫檢查測試：失效連結、id 重複、已公開頁連到草稿都會失敗，指向 `raw/` 的缺檔不會失敗；驗證：`npm test` 通過
- [x] 2.6 在 `wiki/log.md` 追加一筆整併紀錄（日期、來源 repo、未整併的項目），只追加不改寫；驗證：`npm run wiki:check` 仍然 PASS

## 3. 公開資料檔

- [x] 3.1 依 design 決策 5 撰寫 `scripts/build-wiki-data.mjs`：先跑檢查，再套用公開篩選、移除維護註記、內部連結改成 `#wiki/<id>`、依 `## ` 切出 sections，輸出根目錄的 `wiki-data.json`；驗證：`npm run build` 成功，輸出中沒有 index、log、overview、slide-deck 頁，也沒有「維護註記」字樣
- [x] 3.2 為建置腳本加測試（fixture）：草稿不輸出、維護註記移除、不公開頁的連結只留文字、`<script>` 被跳脫、sections 筆數與純文字正確、每頁欄位齊全；驗證：`npm test` 通過
- [x] 3.3 撰寫 `README.md`：專案說明、`npm run build`／`npm test`／`npm run wiki:check`、本機預覽方式（先 build 再用本機伺服器開啟）、wiki 維護規則在 `docs/wiki/`；驗證：照 README 的步驟從頭執行一次可以成功
  - 2026-12-18：刪除 `wiki-data.json` 後依序執行 `wiki:check`、`test`、`build`，三者都成功，產生 16 個公開頁；用本機 Node 靜態伺服器取得 `wiki-data.json` 回應 200。README 寫的 `npx serve` 需要連網下載，這次沒有實際跑（`python -m http.server` 在這台電腦的 python 也無法執行），所以用同樣功能的本機伺服器代替。

## 4. wiki 文章頁

- [x] 4.1 在 `index.html` 新增 `view-wiki` 區塊與文章樣式，路由白名單加入 `wiki`，`restoreRouteFromHash` 支援 `#wiki/<id>`；驗證：開啟 `#wiki/light-and-roasted-styles` 會切換到文章頁，導覽列沒有項目被標示為目前頁
- [x] 4.2 實作延遲讀取：第一次進入文章頁時才 fetch `./wiki-data.json`，之後重複使用快取，失敗時清掉快取；顯示標題、更新日期與內文；找不到 id 時顯示「找不到這篇文章」和回首頁按鈕；讀取失敗時顯示「知識資料暫時無法讀取」和重試按鈕；驗證：瀏覽器實測 `wiki-reader` spec 的所有 scenario（包含先移走 `wiki-data.json` 測試失敗與重試，以及只用尋茶時 Network 沒有請求 `wiki-data.json`）
  - 2026-12-18：headless Chrome 21 項檢查全部 PASS，包括：只用尋茶時不請求資料檔；開啟文章時顯示標題、日期與內文；站內連結切換到 `#wiki/moa-flavor-wheel`，瀏覽器返回可回到上一篇；外部連結設定 `_blank` 與 `noopener noreferrer`；同一次瀏覽只讀取資料檔 1 次；不存在的 id、index、使用者訊息來源都顯示「找不到這篇文章」，回首頁按鈕可用；移走資料檔後顯示「暫時無法讀取」與重試，此時尋茶 Top 3 正常；還原資料檔後按重試可顯示文章；沒有 JS 例外。
- [x] 4.3 回歸檢查：加入文章頁之後，重做 1.4 的尋茶實測與四個既有頁面的切換；驗證：結果與 1.4 相同，Console 沒有錯誤
  - 2026-12-18：重跑與 1.4 相同的檢查，結果相同：尋茶結果與原檔一致、無效輸入提示一致、店家篩選一致、23/23 logo 正常（#places 的 14 張「未載入」是延遲載入圖片在畫面外，和 1.4 一樣）、favicon 200、沒有失敗請求、例外或 console 錯誤。

## 5. 部署

- [x] 5.1 更新 `.github/workflows/pages.yml`：加入 setup-node（Node 22），執行 `npm test && npm run build`，把 `index.html`、`.nojekyll`、`assets/`、`wiki-data.json` 複製到 `_site`；驗證：在本機依 workflow 相同的指令組出 `_site/`，用本機伺服器開啟後首頁、尋茶、文章頁都正常
  - 2026-12-18：本機依 workflow 的指令組出 `_site/`（39 個檔案，4.5 MB），用另一個 port 開啟：基底檢查全部與原檔一致，wiki-reader 21 項全部 PASS。GitHub Actions 本身（setup-node、Pages actions）要到 5.2 推送後才會實際執行。`_site/` 已列入 `.gitignore`。
- [x] 5.2 經使用者同意後推送到 GitHub，確認 Actions 成功，線上網站的圖片、尋茶與 `#wiki/light-and-roasted-styles` 都正常；驗證：線上實測結果記錄在本任務下方
  - 2026-12-18：使用者同意後，以 3 個 commit（a9d88b5、64c7dff、5ea19bc）推送到 `main`，Actions run 50311844399 成功。用 headless Chrome 測 https://yaduck-2026.github.io/teafriends/ ：尋茶結果、無效輸入提示、鹿谷店家篩選都和線上 tea-taica 原站完全相同；`#wiki/light-and-roasted-styles` 正常顯示，站內連結可切換到 `#wiki/moa-flavor-wheel`；強制載入後 23/23 店家 logo 正常；favicon、`wiki-data.json` 都回應 200；沒有失敗請求或 JS 例外。

## Workflow follow-up

- 全部任務完成並經使用者確認後，執行 `/opsx:archive` 歸檔這個 change。
