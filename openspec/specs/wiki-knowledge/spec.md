# wiki-knowledge Specification

## Purpose

定義茶知識 wiki 在 teafriends 中的維護方式，以及把 Markdown 知識轉成網站可讀的公開資料檔時，哪些內容可以公開、要通過哪些檢查、輸出哪些欄位。

## Requirements

### Requirement: wiki 是知識的唯一主檔
teafriends SHALL 以 repo 內 `wiki/` 的 Markdown 頁面作為茶知識的唯一主檔，並保留 tea-name-wiki 的撰寫規則、頁面模板與分類設定。公開資料檔 MUST 由 wiki 產生，不得人工維護第二份內容。

#### Scenario: 整併後的內容
- **WHEN** 比對 teafriends 的 `wiki/` 與 tea-name-wiki 的 `wiki/`
- **THEN** 兩者的頁面相同；內容只差在指向規則文件的連結（原本是根目錄的 `AGENTS.md`，改為 `docs/wiki/AGENTS.md`），這項差異記錄在 wiki 操作紀錄中

#### Scenario: 更新知識
- **WHEN** 維護者修改某個 wiki 頁面並重新建置
- **THEN** 公開資料檔反映修改後的內容

### Requirement: 只公開可公開的頁面
公開資料檔 SHALL 只收錄 `status` 為 `published`，且 kind 為 concept、tea-name、source（使用者訊息除外），或帶有證據等級的 synthesis 頁面。草稿、審核中、索引、操作紀錄、總覽、教學簡報頁 MUST 不收錄。

#### Scenario: 草稿頁
- **WHEN** 某頁 `status` 為 `draft`
- **THEN** 公開資料檔中沒有這一頁

#### Scenario: 索引與紀錄
- **WHEN** 建置公開資料檔
- **THEN** 其中不含 index、log、overview 頁

### Requirement: 公開內容不洩漏維護資訊
公開內容 SHALL 移除「維護註記」段落；連到非公開頁面或本地原件的連結 MUST 只保留文字，不輸出連結。

#### Scenario: 連到不公開頁的連結
- **WHEN** 公開頁內有連結指向不收錄的頁面（例如索引、操作紀錄或教學簡報）
- **THEN** 公開資料中該處只顯示連結文字

#### Scenario: 維護註記
- **WHEN** 公開頁含有「## 維護註記」段落
- **THEN** 公開資料中沒有該段落

### Requirement: 建置前結構檢查
建置 SHALL 先沿用 tea-name-wiki 的結構規則檢查每頁：frontmatter 格式與必要欄位、id 與檔名一致且全站唯一、`sources` 與 `related` 指向存在的頁面、內部相對連結指向存在的檔案、已公開頁不連到草稿、索引收錄所有頁面。任一項失敗 MUST 中止建置並列出錯誤，不產生公開資料檔。

#### Scenario: 連結失效
- **WHEN** 某頁的相對連結指向不存在的檔案
- **THEN** 建置失敗，錯誤訊息指出頁面與連結

#### Scenario: 已公開頁連到草稿
- **WHEN** 某個 published 頁的內文連結指向 draft 頁
- **THEN** 建置失敗，錯誤訊息指出兩個頁面

#### Scenario: 指向原件的連結
- **WHEN** 來源頁的連結指向 `raw/` 下沒有整併進來的原件
- **THEN** 建置不因此失敗，公開資料中該處只顯示連結文字

#### Scenario: id 重複
- **WHEN** 兩個頁面有相同 id
- **THEN** 建置失敗，錯誤訊息指出兩個檔案

### Requirement: 公開資料檔格式
公開資料檔 SHALL 是單一 JSON 檔，每個公開頁包含 id、kind、title、summary、categoryId、aliases、updated、sources、related、可安全顯示的 HTML 內文，以及依二級標題切分的段落（標題與純文字）。內文 HTML MUST 已跳脫原始 HTML，不可執行任何腳本。

#### Scenario: 頁面欄位
- **WHEN** 讀取公開資料檔中的任一頁
- **THEN** 該頁具備上述所有欄位

#### Scenario: 段落切分
- **WHEN** 某頁有三個二級標題段落
- **THEN** 該頁的段落清單有三筆，各有標題與不含 Markdown 標記的純文字

#### Scenario: 內容含 HTML 標籤
- **WHEN** wiki 內文含有 `<script>` 文字
- **THEN** 公開資料中的 HTML 以跳脫後的文字呈現，不會成為可執行標籤
