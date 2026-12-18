# Spec Delta

## MODIFIED Requirements

### Requirement: 既有頁面行為不變
網站 SHALL 提供與 tea-taica 原網站相同的首頁、開始尋茶、尋訪茶鄉、嚴選茗家四個頁面，包含相同的文字內容、互動與 hash 路由（`#home`、`#finder`、`#regions`、`#places?area=&category=`）。唯一的例外是：首頁主要按鈕區與導覽列各多出一個「以茶會友」入口；原有的按鈕、文字與順序 MUST 保持不變。

#### Scenario: 切換頁面
- **WHEN** 使用者點選導覽列的任一頁面，或直接開啟對應的 hash 網址
- **THEN** 顯示的頁面內容與原網站開啟同一網址時相同，只多出「以茶會友」入口

#### Scenario: 嚴選茗家篩選
- **WHEN** 使用者開啟 `#places?area=鹿谷&category=茶葉販售`
- **THEN** 顯示的店家清單與原網站相同

#### Scenario: 新增的入口
- **WHEN** 比對首頁與導覽列和原網站
- **THEN** 原有的按鈕、文字與順序都相同，差異只有新增的「以茶會友」按鈕
