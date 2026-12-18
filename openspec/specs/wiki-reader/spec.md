# wiki-reader Specification

## Purpose

讓網站在執行時讀取 wiki 公開資料檔並顯示單篇茶知識文章，作為之後茶系卡「延伸閱讀」與知識檢索的連結目標。

## Requirements

### Requirement: 以網址開啟單篇文章
網站 SHALL 提供 `#wiki/<id>` 路由，顯示該公開頁的標題、更新日期與內文。文章內指向其他公開頁的連結 MUST 在站內以 `#wiki/<id>` 開啟；外部連結 MUST 在新分頁開啟。

#### Scenario: 開啟文章
- **WHEN** 使用者開啟 `#wiki/light-and-roasted-styles`
- **THEN** 顯示「清香型、焙香型」文章的標題、更新日期與內文

#### Scenario: 文章內連到其他頁
- **WHEN** 使用者在文章中點選指向另一個公開頁的連結
- **THEN** 網址變成該頁的 `#wiki/<id>` 並顯示該頁

#### Scenario: 外部來源連結
- **WHEN** 使用者點選文章中的外部來源網址
- **THEN** 在新分頁開啟該網址

### Requirement: 找不到文章
當網址中的 id 不在公開資料中（包含草稿頁），網站 SHALL 顯示「找不到這篇文章」的訊息並提供回首頁的方式，不得顯示任何草稿內容。

#### Scenario: 不存在的 id
- **WHEN** 使用者開啟 `#wiki/not-exist`
- **THEN** 顯示找不到文章的訊息與回首頁按鈕

### Requirement: 執行時讀取且不影響其他功能
網站 SHALL 只在第一次進入 `#wiki/` 路由時讀取公開資料檔，同一次瀏覽中重複使用已讀取的資料。讀取失敗 MUST 只在文章區顯示「知識資料暫時無法讀取」與重試方式，其他頁面與尋茶功能 MUST 照常運作。

#### Scenario: 未進入文章頁
- **WHEN** 使用者只使用首頁與開始尋茶
- **THEN** 網站不會請求公開資料檔

#### Scenario: 讀取失敗
- **WHEN** 公開資料檔無法取得，使用者開啟 `#wiki/<id>`
- **THEN** 顯示「知識資料暫時無法讀取」與重試按鈕；切換到開始尋茶仍可正常推薦

#### Scenario: 重試成功
- **WHEN** 讀取失敗後資料檔恢復，使用者按下重試
- **THEN** 顯示該篇文章
