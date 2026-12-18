> **teafriends 適用說明（2026-12-18 整併時加入）**
>
> 本文件原樣複製自 tea-name-wiki 的 `AGENTS.md`，以下正文未修改。在 teafriends 中閱讀時，請依下列對照：
>
> - 本文件位置：`docs/wiki/AGENTS.md`；內容指南：`docs/wiki/content-guide.md`；模板：`docs/wiki/templates/*.md`（JSON v1 模板未整併）。
> - 分類設定：`config/categories.json` → `config/wiki-categories.json`。
> - 指令：`npm run check` → `npm run wiki:check`；公開資料由 `npm run build` 產生 `wiki-data.json`。`npm run index`、`npm run query`、管理後台、教學簡報網站未整併。
> - `raw/` 原件、`raw/manifest.json`、`docs/legacy/` 未整併，因此檢查器不驗證 raw hashes；來源頁指向 `raw/` 的連結在公開資料中只顯示文字。新增來源頁時 raw 版本如何保存，待之後的 change 決定。
> - `README.md`、`docs/karpathy-architecture-plan.md` 等文中提到的其他文件，指的是原 tea-name-wiki repo，不在 teafriends 中。
> - teafriends 與原 tea-name-wiki repo 不再同步；原 repo 不修改。整併紀錄見 `wiki/log.md`。

# 茶名有解｜TeaWIKI 的 AI 協作規則

本文件是 schema，規定 AI 如何維護 tea-name-wiki 的 Wiki。先讀本文件、README.md、docs/content-guide.md，再讀 wiki/index.md 找相關頁。使用者最新指示優先；規則變更須同步模板、指南及檢查器。

## 1. 知識庫與寫作原則

以台灣茶為主的繁體中文知識庫，介紹六大茶類，從完整茶名拆解連到知識。參考 Karpathy 的 LLM Wiki 模式，以持續整合的 Markdown Wiki 為內容主檔；公開網站只是閱讀介面。原文參考與遷移歷程見 docs/karpathy-architecture-plan.md。

- 主分類依 config/categories.json：台灣產地 origins、品種 cultivars、茶類 tea-types、特色製法／茶款 specialties、製作風格 styles、沖泡 brewing。
- 白話口語，專有名詞初次出現先解釋再舉例。保留正確名詞；比喻不能當定義或查證證據。教學情境要說明是示例，不編造商品或經歷。
- 每次工作回報改動、實際檢查及限制。新增內容只改來源、Wiki、索引和紀錄。

## 2. 手動操作邊界

- 使用者明確要求搜尋、查找新來源或更新茶內容時才連外研究；不自動排程、不因開站或資料變舊而重查。
- 建置、檔案檢查、排版、既有資料遷移不觸發社群研究。
- 使用者提供資料並要求整理，可匯入該資料；不擴張成搜尋其他來源的授權。
- 問答先用 Wiki；缺資料時說明缺口，等使用者授權才對外查找。

## 3. 三層與唯一主檔

- raw/：收錄來源的版本。原件、使用者訊息、擷取與僅連結紀錄分清楚；一經封存不改寫。新增版本另建檔並追加 raw/manifest.json 的 SHA-256，不重算舊檔 hash 掩蓋修改。
- 不再使用的原件可退役：manifest 該筆保留路徑與 SHA-256，加上 retired（date、reason），不刪除紀錄。對應來源頁 originalAvailable 改 false 並移除原件連結；log 舊紀錄的連結保留不改寫，另追加退役紀錄。未標記退役的原件遺失仍是錯誤。
- wiki/：AI 維護的 Markdown，是知識唯一主檔。修改概念時整合已有頁面，不一直堆同義摘要；內容須能追到來源及相關頁。
- AGENTS.md、templates/*.md、docs/content-guide.md：規則與格式。
- config/ 與圖片出處仍可用 JSON；搜尋資料及網站由 Wiki 生成，不人工維護第二份內容。
- content/、sources/registry.json、templates/*.json 為 JSON v1 歷史資料，不再修改或輸入網站。docs/legacy/json-v1/ 有舊規則及原檔 hashes。
- research/ 為歷史搜尋與查證紀錄，可引用但不能冒充原始文章。raw/references/ 本輪只有定位資訊，沒有外部全文；不得把舊摘要當作新 ingest。

## 4. 檔案與格式

wiki/ 下放 index.md、overview.md、log.md，以及 sources/、六個分類資料夾、tea-names/、syntheses/。檔名用小寫英文數字連字號，id 等於檔名並全站唯一，發布後保留穩定 ID。

使用 templates/*.md。每頁包含 YAML frontmatter；目前採每行「key: JSON值」的 YAML 子集，字串、陣列、物件使用 JSON 寫法，不用多行 YAML 或自訂標籤。細節見內容指南。

- 共用：id、kind、title、summary、status、updated、sources、related、provenance。
- kind：concept、tea-name、source、synthesis、overview、index、log。
- status：draft、review、published。published 僅為可供公開建置，不代表已部署、人工背書或商品鑑定。
- AI 核對引用、範圍、例子與格式後可完成複核，記錄結果；不另加使用者逐篇批准關卡。
- sources 是 wiki/sources/ 的來源 ID；related 是已存在 Wiki ID。公開頁只指向公開 Wiki 頁，不自我引用或重複。使用標準相對 Markdown 連結，不靠只有某一編輯器支援的語法。
- 段落後以相對連結指明支持來源，文末列知識來源。不要只填 metadata 而看不出哪段依據何處。
- source 頁保存外部網址、作者、查閱時間、來源性質、支持範圍、限制及 rawRefs；摘要不放 raw 冒充原件。使用者上傳的文件 sourceType 為 user-document，url 可為 null。
- 概念至少三節、至少一個具體例子；無法確認的結論留待查證，不為湊篇數補寫。
- 舊資料遷移保留原查閱日期，標示 legacy-migration；不把轉檔日期當成重新查證日期。

## 5. ingest：匯入與整合

1. 確認任務授權，讀索引並找既有相關條目，列出本來源要處理的問題。
2. 保存可合法保存的來源版本與來源資訊。未取得全文就只存 reference-only，明示限制；沒有重讀原文不能宣稱新完成茶知識查證。
3. 加入 raw manifest，建立或更新 wiki/sources/ 的來源摘要，區分原文事實、業者經驗與 AI 推論。
4. 修改相關概念／茶名／比較頁，整合新舊內容；必要時更新 overview。只改受影響頁面，不刻意湊檔案數。
5. 新資料與舊說法不一致時，保留各自出處、條件與日期，增加「差異與待查問題」，不靜默覆蓋成唯一答案。
6. 更新 index：所有 Wiki 頁各有一個連結和一句摘要，依類別排列；檢查來回可走的關聯。
7. 在 log 追加 ingest 條目，列來源、修改頁、主要結論、衝突與限制。失敗也記錄已完成及未完成部分，不留半套索引。
8. 執行 npm run check；內容複核與結構檢查分開回報。不因單次命令成功就宣稱外部知識正確。

管理介面上傳只建立原件、來源草稿與待整理工作，不等於 ingest 完成；須閱讀原件後依上列步驟整合，不捏造摘要或查證結果。

## 6. query：問答與回存

先讀 index，再讀相關 Wiki 頁，回答時引用具體知識頁及來源。明確區分 Wiki 已知、依據及缺口；不能只靠記憶新增沒有引用的茶知識。

一般回答不自動重寫概念頁。使用者要求存回時，將有價值的比較／解釋整理到 syntheses/ 或合併既有頁，補來源及雙向關聯、更新 index。每次已實際執行的 Wiki query 在 log 追加讀取頁、回答摘要、是否回存及限制；不要把示範問題寫成使用者真的問過。

## 7. lint：健康檢查

- 結構：跑 npm run check，查 ID、分類、frontmatter、來源、相對連結、索引漏頁、raw hashes；列出除 index 之外沒有入鏈的孤立頁。
- 知識：AI 閱讀受檢頁，查概念重複、術語混用、矛盾、過期說法及證據缺口，形成 docs/ 下的檢查紀錄。
- 工具不判定真偽，沒有發現矛盾不等於證明無矛盾；不能暗中連外複查。
- 修正可由現有資料支持的問題；需新研究者留問題清單。log 追加 lint 結果及未解決事項。
- log 本文只追加；若過去紀錄有誤，追加更正，不改寫原歷史。
- 索引與 log 是本地維護文件，可以連到草稿，公開網站不輸出這兩頁；其他可公開頁仍不能連草稿。追加 log 時可更新 frontmatter 的 updated。

## 8. 近七天社群與知識查證

此流程是手動研究任務的一種，不限制所有原始資料只能是七天內；基礎官方資料可較早。

- Threads／Instagram 的茶知識為選題線索，無指定帳號。保存平台、帳號、原貼文、發布時間及實際可見的互動，先核對帳號身分；不能只靠名稱稱官方。
- 同批 end 為研究截止時間，start=end 減七天，採 Asia/Taipei，保存 +08:00 時間。貼文必須在含首尾的區間內；只有日期者整日完全在區間內才納入。
- 記搜尋詞、排除原因及去重方法。知識相關回覆與不同帳號的討論才是比較依據，按讚分享僅補充；不同平台分開，缺值用 null，不填零。
- 僅在可比數據存在時比較；對外稱「本次可取得樣本中的近期討論焦點」，不宣稱全平台最熱門。
- 沒合格原貼文時只寫實際觀察限制，不虛構社群文章；有一則也不能說成大家共同焦點。
- 查證優先使用者指定的食農平台「逗陣來識茶」及茶及飲料作物改良場，補充農業知識入口網與研究／專業原始資料。外部網址收在 source 頁，不能只列機關首頁。
- 話題文末分社群討論來源（帳號、原貼文連結）及知識查證來源；基礎知識不強加無關社群出處。
- 搜尋摘要不等於讀完原文；業者說法註適用茶款，來源衝突留差異。不可讀者明示限制，不繞過登入或權限。
- readable 只表示當時已讀，不保證永久可用；沒有原件的舊來源不能宣稱已封存或新讀。來源失效留查閱歷史，已知核心錯誤先修正或暫撤並修復連結。
- 不宣稱茶能治病。自行摘要、少量必要引用，不大量搬運原文或把無使用依據圖片公開。

## 9. 茶名拆解

順序：完整茶名 → 原順序逐詞／角色／口語解釋 → 白話翻譯 → 相關知識 → 來源。

示例「杉林溪龍鳳峽・青心烏龍・清香型・冬茶」依序為產地、品種、製作風格、採收季節。季節作標籤，不增加第七個主分類。每個詞的依據要能追溯。

exampleType 為 illustrative 或 source-based，公開頁明示。verified 是詞語角色已具來源，不是整款茶品驗證；不從沒寫出的資訊猜海拔、茶類、製程、香氣、品質或沖泡數字。白話翻譯說「冬茶季」，不保證為曆法冬季。無真實同名商品資料時維持教學組合。
