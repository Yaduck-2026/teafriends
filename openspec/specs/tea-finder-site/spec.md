# tea-finder-site Specification

## Purpose

定義 teafriends 網站基底的行為：沿用南投尋茶網站的首頁、開始尋茶、尋訪茶鄉與嚴選茗家，並以獨立檔案提供圖片，作為後續功能的穩定基礎。

## Requirements

### Requirement: 既有頁面行為不變
網站 SHALL 提供與 tea-taica 原網站相同的首頁、開始尋茶、尋訪茶鄉、嚴選茗家四個頁面，包含相同的文字內容、互動與 hash 路由（`#home`、`#finder`、`#regions`、`#places?area=&category=`）。

#### Scenario: 切換頁面
- **WHEN** 使用者點選導覽列的任一頁面，或直接開啟對應的 hash 網址
- **THEN** 顯示的頁面內容與原網站開啟同一網址時相同

#### Scenario: 嚴選茗家篩選
- **WHEN** 使用者開啟 `#places?area=鹿谷&category=茶葉販售`
- **THEN** 顯示的店家清單與原網站相同

### Requirement: 尋茶推薦結果不變
對任何相同的輸入（自由文字與快速條件），開始尋茶 SHALL 產生與原網站相同的風味分析、Top 3 茶款、名次、符合度百分比、推薦原因與提示訊息。

#### Scenario: 口語描述推薦
- **WHEN** 使用者輸入「我不喜歡苦跟澀，希望香氣明顯，而且喝完有回甘」並按「幫我找茶」
- **THEN** 顯示的 Top 3 茶款、符合度與推薦原因與原網站相同

#### Scenario: 無法辨識的輸入
- **WHEN** 使用者輸入沒有任何口感線索的文字
- **THEN** 顯示與原網站相同的提示訊息，且不顯示推薦結果

### Requirement: 圖片以獨立檔案提供
網站的所有圖片（favicon、品牌標誌、導覽圖示、地圖、店家 logo）SHALL 以網站內的獨立圖片檔提供，HTML 中不得再有 base64 內嵌圖片。圖片內容 MUST 與原網站逐位元相同。

#### Scenario: 載入店家 logo
- **WHEN** 使用者開啟嚴選茗家
- **THEN** 每個店家 logo 由網站內的圖片檔載入，且與原網站顯示相同

#### Scenario: 頁面檔案大小
- **WHEN** 檢查網站的 `index.html`
- **THEN** 其中沒有 `data:image/` 內嵌資料

### Requirement: 部署內容完整
部署到 GitHub Pages 的網站 SHALL 包含頁面、所有圖片檔與 wiki 公開資料檔。wiki 建置或檢查失敗時 MUST 不部署，線上維持上一版。

#### Scenario: 正常部署
- **WHEN** 推送到 main 分支且建置成功
- **THEN** 線上網站可載入所有圖片，且 `wiki-data.json` 可讀取

#### Scenario: 建置失敗
- **WHEN** wiki 結構檢查失敗
- **THEN** 部署流程停止，線上網站不變
