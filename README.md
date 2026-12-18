# 以茶會友｜teafriends

南投 AI 尋茶與茶知識網站。以「南投尋茶」（tea-taica）為基底，整併「茶名有解」（tea-name-wiki）的茶知識 wiki。

- 網站：`index.html`（原生 HTML／CSS／JS，沒有前端建置步驟），圖片在 `assets/`。
- 茶知識：`wiki/` 下的 Markdown 是唯一主檔；網站執行時讀取由它產生的 `wiki-data.json`。
- 南投茶城（`#regions`）：尋訪茶鄉頁上方的互動場景，見下方「南投茶城」。
- 以茶會友（`#quiz`）：6 題情境測驗，確認口味後得到六大茶系之一的茶系卡，可以分享連結或下載圖片。題目、計分與分享代碼在 `assets/js/quiz-core.js`（純函式，網頁與測試共用）；茶系定義與主要產區在 `config/tea-systems.json`，建置時寫進 `wiki-data.json`。
- 規劃與規格：`openspec/`。

## 需求

Node.js 20 以上（只用內建模組，不需要 `npm install`）。

## 指令

| 指令 | 用途 |
|---|---|
| `npm run wiki:check` | 檢查 wiki 結構（frontmatter、id、來源、連結、索引）；不判定茶知識真偽，也不連網 |
| `npm run build` | 先檢查，再產生 `wiki-data.json`（只收錄可公開的頁面） |
| `npm test` | 檢查器、建置腳本、茶款資料一致性，以及以茶會友計分（`tests/quiz-core.test.mjs`）的測試 |

`wiki-data.json` 是產生出來的檔案，不提交進 git；部署時由 GitHub Actions 產生。

## 本機預覽

文章頁（`#wiki/<id>`）要用 fetch 讀取 `wiki-data.json`，所以需要透過本機伺服器開啟，不能直接雙擊 HTML：

```sh
npm run build
npx serve .          # 或：python -m http.server 8000
```

然後開啟伺服器顯示的網址，例如 `http://localhost:3000/#wiki/light-and-roasted-styles`。直接雙擊 `index.html` 時，首頁、開始尋茶、尋訪茶鄉、嚴選茗家與以茶會友的作答都可以使用；文章頁和茶系卡需要 `wiki-data.json`，會顯示「暫時無法讀取」與重試。

## 維護 wiki

規則在 `docs/wiki/`：先讀 `docs/wiki/AGENTS.md`（開頭有 teafriends 適用說明），再看 `docs/wiki/content-guide.md` 和 `docs/wiki/templates/`。新增或修改頁面後執行 `npm run wiki:check`，並在 `wiki/log.md` 追加紀錄。

## 南投茶城

尋訪茶鄉頁（`#regions`）一進入就是南投茶城：南投縣輪廓插畫＋8 個茶鄉地標按鈕，點選後地標亮起、茶茶小精靈移過去，並打開介紹卡（特色、主要品種、網站收錄的茶款、店家連結）。動畫可以暫停；系統開啟「減少動態效果」時預設不播放。從導覽列或首頁的「尋訪茶鄉」進入。

- 茶鄉資料只有一份：`index.html` 的 `regions`（茶鄉卡、地標與介紹卡共用）。
- 背景插畫：`assets/brand/nantou-tea-city.webp`（4:3，1152×864）。由 Google 生成式 AI 產生（檔案內含 C2PA 出處標記，請勿重新壓縮以免移除），使用者提供。換圖時請維持 4:3、圖上不要放鄉鎮名稱文字，換完要重新調整地標位置。
- 地標位置在 `index.html` 的 `citySpots`：以鄉鎮全名為鍵，`x`、`y` 是插畫寬、高的百分比（5～95），按鈕中心會放在那個位置。動畫用的 SVG 疊層 viewBox 是 1152×864，和插畫像素一致。調整後執行 `npm test`，會檢查地標和 `regions` 一致、座標在範圍內；也請在手機寬度確認按鈕沒有重疊。
- 場景是示意圖，不是比例正確的地圖。

## 以茶會友的計分

計分是專案設計的情境線索，不是茶的風味事實：香氣題 3 分、情境題 1 分、較弱的線索 0.5 分；確認畫面的香氣或口感修正會取代對應題目的分數。怕苦、怕澀不影響茶系，只用來在茶系卡上標示「較不苦」「較不澀」的南投茶款。權重與依據見 `openspec/changes/add-tea-system-quiz/design.md`（歸檔後在 `openspec/changes/archive/`）。修改題目時，請把 `quiz-core.js` 的代碼版本號加一，舊的分享連結就會顯示「無法辨識」，不會被算出錯誤的結果。

## 部署

推送到 `main` 後，`.github/workflows/pages.yml` 會執行 `npm test` 和 `npm run build`，再把 `index.html`、`.nojekyll`、`assets/`、`wiki-data.json` 部署到 GitHub Pages。任一步驟失敗就不部署，線上維持上一版。

## 來源

- 網站基底：南投尋茶 tea-taica（原 repo 不修改）。
- 茶知識：茶名有解 tea-name-wiki，2026-12-18 整併（原 repo 不修改，之後不再同步）。
