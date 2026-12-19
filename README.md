# 以茶會友｜teafriends

南投 AI 尋茶與茶知識網站。以「南投尋茶」（tea-taica）為基底，整併「茶名有解」（tea-name-wiki）的茶知識 wiki。

- 網站：`index.html`（原生 HTML／CSS／JS，沒有前端建置步驟），圖片在 `assets/`。
- 茶知識：`wiki/` 下的 Markdown 是唯一主檔；網站執行時讀取由它產生的 `wiki-data.json`。
- 南投茶城（`#regions`）：尋訪茶鄉頁上方的互動場景，見下方「南投茶城」。
- 以茶會友（`#quiz`）：6 題日常情境測驗（「你的命定茶是哪一杯？」），答完直接得到六大茶系之一的茶系卡，可以複製分享文字與連結，或下載圖片。設計文件在 `research/2026-12-19-quiz-v2-design.md`。題目、計分與分享代碼在 `assets/js/quiz-core.js`（純函式，網頁與測試共用）；茶系定義與主要產區在 `config/tea-systems.json`，建置時寫進 `wiki-data.json`。
- 規劃與規格：`openspec/`。

## 需求

Node.js 20 以上（只用內建模組，不需要 `npm install`）。

## 指令

| 指令 | 用途 |
|---|---|
| `npm run wiki:check` | 檢查 wiki 結構（frontmatter、id、來源、連結、索引）；不判定茶知識真偽，也不連網 |
| `npm run build` | 先檢查，再產生 `wiki-data.json`（只收錄可公開的頁面） |
| `npm test` | 檢查器、建置腳本、茶款資料一致性，以及以茶會友計分（`tests/quiz-core.test.mjs`）的測試 |
| `npm run test:browser` | 用無頭 Chrome／Edge 實際操作網站的檢查（見下方「瀏覽器檢查」），約 1～2 分鐘 |

## 瀏覽器檢查

`tests/browser/` 用 Chrome DevTools Protocol 驅動本機的無頭 Chrome 或 Edge，實際點選網站並逐項檢查，不需要安裝任何套件。需要 **Node.js 22 以上**（內建 WebSocket）。

```sh
npm run test:browser                 # 全部
npm run test:browser -- city quiz    # 只跑指定項目
```

執行器（`tests/browser/run.mjs`）會先建置 `wiki-data.json`，再啟動本機伺服器，依序執行下列檢查，最後關閉伺服器。任何一項沒通過時，結束碼為 1。

| 檢查 | 內容 |
|---|---|
| `base` | 尋茶的 7 組輸入和原站逐字相同、強度說法（想要回甘強、香氣強、苦一點、澀一點、少苦一點等）判成正確分數、各頁面切換、店家篩選和原站相同、圖片全部載入、沒有內嵌 base64 圖片 |
| `wiki` | 文章頁（`#wiki/<id>`）的讀取、站內與外部連結、找不到文章、非公開頁、資料檔讀取失敗與重試 |
| `quiz` | 以茶會友：入口、兩行選項、作答與返回、鍵盤、答完直接看結果、同分、四種茶系卡與 V2 建議文字、店家與延伸閱讀連結、分享文字與連結、舊版代碼、圖片下載、讀取失敗與重試 |
| `city` | 南投茶城：插畫、8 個地標（1280px 與 390px 不重疊）、介紹卡不遮住地標、小精靈進場與移動、暫停動畫、減少動態效果、鍵盤、首頁按鈕順序 |
| `mobile` | 390px 寬度下各主要畫面沒有水平捲動 |

- **比對對象**：`base`、`city`、`quiz` 會和原本的 tea-taica 網站比對。有 `reference/tea-taica-main/`（不在 git 中）時用本機副本，否則用線上的 https://yaduck-2026.github.io/tea-taica/ ，也可以用 `ORIGINAL_URL` 指定。
- **檢查線上版**：設定 `BASE_URL=https://yaduck-2026.github.io/teafriends/` 就會改檢查該網址，不啟動本機伺服器。但 `wiki`、`quiz` 中「暫時移走 `wiki-data.json`」的讀取失敗檢查，只對本機有效。
- **注意**：`wiki`、`quiz` 會暫時把 `wiki-data.json` 改名成 `wiki-data.json.hidden`，結束時會還原。如果中途強制中斷，請把它改回來，或重新執行 `npm run build`。
- 其他環境變數：`CHROME_PATH` 指定瀏覽器路徑；`VERBOSE=1` 列出每一項通過的檢查。截圖與下載的圖片放在系統暫存資料夾，路徑會顯示在輸出開頭。
- 這些檢查不在 GitHub Actions 部署流程裡，修改畫面後請在本機執行。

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

計分是專案設計的推薦假設，不是茶的風味事實：只有 Q1（飲料選擇）、Q3（香氣）、Q4（飲後感受）計分，分別替對應茶系加 1.5、3.5、1.5 分；Q3 大於 Q1＋Q4，所以 Q3 選了香氣時一定勝出。同分時先看 Q3、再看 Q4，仍分不出來就請使用者在剩下的茶系中再選一個。Q2（踩雷）、Q5（新飲料店）、Q6（甜度）不計分，只決定茶系卡上的建議文字；Q2 選怕苦或怕澀時，南投茶款會標示「較不苦」「較不澀」。權重與依據見 `openspec/changes/update-tea-quiz-v2/design.md`（歸檔後在 `openspec/changes/archive/`）。修改題目時，請把 `quiz-core.js` 的代碼版本號加一，舊的分享連結就會顯示「無法辨識」，不會被算出錯誤的結果。

## 部署

推送到 `main` 後，`.github/workflows/pages.yml` 會執行 `npm test` 和 `npm run build`，再把 `index.html`、`.nojekyll`、`assets/`、`wiki-data.json` 部署到 GitHub Pages。任一步驟失敗就不部署，線上維持上一版。

## 來源

- 網站基底：南投尋茶 tea-taica（原 repo 不修改）。
- 茶知識：茶名有解 tea-name-wiki，2026-12-18 整併（原 repo 不修改，之後不再同步）。
