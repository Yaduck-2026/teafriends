# Proposal

## Why

teafriends（以茶會友）目前是空的 repo。後續的心理測驗、茶系卡和 wiki 延伸閱讀都需要兩個基礎：現有南投尋茶網站（tea-taica）當基底，以及 tea-name-wiki 的知識內容。現在的 tea-taica 是 2.8 MB 的單一 HTML，圖片都以 base64 內嵌，很難再擴充；wiki 內容則放在另一個 repo，網頁無法直接讀取。這個 change 先把兩者搬進 teafriends，並確保原本的尋茶功能完全不變，後續 change 才能在上面疊加功能。

## What Changes

- 把 `reference/tea-taica-main` 複製到 teafriends 根目錄當網站基底。
- 把 `index.html` 裡 28 個 base64 圖片（favicon、品牌圖、導覽印章、地圖、23 個店家 logo）拆成 `assets/` 下的獨立檔案，HTML 改用相對路徑引用。這一步除了圖片來源之外，HTML、CSS、JS 不做任何修改；之後新增的 wiki 文章頁是唯一的程式改動。
- 把 `reference/tea-name-wiki-main` 的 wiki Markdown 內容（`wiki/`）和撰寫規則（AGENTS.md、內容指南、頁面模板、分類設定）整併進 teafriends。管理後台、簡報、raw 原件、JSON v1 歷史資料不搬。
- 新增 Node 建置腳本，把 wiki 中可公開的頁面轉成 `wiki-data.json`（含頁面 metadata、HTML 內文、依段落切開的純文字），並做結構檢查（frontmatter、id 唯一、內部連結）。
- 網頁新增 `#wiki/<id>` 路由：執行時 fetch `wiki-data.json`，顯示單篇 wiki 文章。只在進入這個路由時才讀取，讀取失敗不影響其他頁面。
- 更新 GitHub Pages 部署流程：先建置 `wiki-data.json`，再部署 `index.html`、`assets/` 和 `wiki-data.json`。
- `reference/` 和原本的 tea-taica、tea-name-wiki repo 都不修改。

## Capabilities

### New Capabilities
- `tea-finder-site`：網站基底的行為。現有首頁、開始尋茶、尋訪茶鄉、嚴選茗家維持原樣；圖片改由獨立檔案提供；部署內容完整。
- `wiki-knowledge`：wiki 知識內容在 teafriends 中的維護方式，以及轉成公開資料檔的規則（哪些頁面可公開、結構檢查、輸出格式）。
- `wiki-reader`：網頁在執行時讀取 wiki 資料，並顯示單篇文章的行為，包含讀取失敗時的處理。

### Modified Capabilities
（無，專案目前沒有既有 spec。）

## Impact

- 新增檔案：`index.html`、`assets/**`、`.nojekyll`、`wiki/**`、`docs/wiki/**`、`config/wiki-categories.json`、`scripts/*.mjs`、`package.json`、`.github/workflows/pages.yml`、`.gitignore`。
- 新增執行環境需求：Node.js 20 以上（只用內建模組，不需要 `npm install`）。
- 本機預覽方式改變：因為要 fetch `wiki-data.json`，需要先執行建置，再用本機伺服器開啟，不能直接雙擊 HTML。尋茶等既有功能仍可直接開啟使用。
- 部署：GitHub Pages 的 workflow 會多一個 Node 建置步驟；建置或檢查失敗時不部署。
- 原 repo 不受影響。之後 wiki 內容只在 teafriends 維護，和原本的 tea-name-wiki 網站會各自獨立。
